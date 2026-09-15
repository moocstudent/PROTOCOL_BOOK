package com.example.wh.fleet;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.eclipse.paho.client.mqttv3.*;
import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * VDA 5050 master control, reduced to what WH2 is about: extend each vehicle's
 * released base as it advances, and only into nodes it has reserved.
 *
 *   subscribes  uagv/v2/+/+/state        QoS 0
 *               uagv/v2/+/+/connection   QoS 1 (retained; the vehicle's will is CONNECTIONBROKEN)
 *   publishes   uagv/v2/{manufacturer}/{serialNumber}/order   QoS 0
 *
 * Every mutation runs on one worker thread, so the reservation table needs no locks.
 */
@Service
public class FleetManager implements SmartLifecycle, MqttCallback {

    private static final int BASE_AHEAD = 3;      // the bench's best on a 1 Hz timer; vehicles that report on reaching a node do best with 2
    private static final int HORIZON = 3;         // unreleased preview nodes after the base

    private final SiteGraph graph;                // node positions from the site map (SITE_GRAPH in site-edge.yml)
    private final ObjectMapper json = new ObjectMapper();
    private final Map<String, String> reservedBy = new HashMap<>();   // nodeId → vehicle key
    private final Map<String, Vehicle> vehicles = new HashMap<>();
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private MqttClient mqtt;
    private volatile boolean running;

    static final class Vehicle {
        String key, manufacturer, serial, orderId;
        long orderUpdateId, headerId;
        List<String> route = List.of();           // node ids of the current order, in driving order
        int reached = 0;                          // route index of lastNodeId
        int releasedTo = 0;                       // route index of the last released node
        int stitch = 0;                           // route index where the latest update starts
        boolean online;
    }

    public FleetManager(SiteGraph graph) {
        this.graph = graph;
    }

    @Override
    public void start() {
        try {
            mqtt = new MqttClient("tcp://broker:1883", "fleet-manager-sz01", null);
            MqttConnectOptions o = new MqttConnectOptions();
            o.setCleanSession(false);
            o.setAutomaticReconnect(true);
            o.setKeepAliveInterval(10);
            mqtt.setCallback(this);
            mqtt.connect(o);
            mqtt.subscribe(new String[]{"uagv/v2/+/+/state", "uagv/v2/+/+/connection"}, new int[]{0, 1});
            running = true;
        } catch (MqttException e) {
            throw new IllegalStateException(e);
        }
    }

    @Override
    public void messageArrived(String topic, MqttMessage msg) {
        String[] t = topic.split("/");                          // uagv/v2/{manufacturer}/{serialNumber}/{topic}
        byte[] body = msg.getPayload();
        worker.execute(() -> handle(t[2], t[3], t[4], body));  // never block Paho's callback thread
    }

    private void handle(String manufacturer, String serial, String kind, byte[] body) {
        try {
            JsonNode m = json.readTree(body);
            Vehicle v = vehicles.computeIfAbsent(manufacturer + "/" + serial, k -> {
                Vehicle nv = new Vehicle();
                nv.key = k; nv.manufacturer = manufacturer; nv.serial = serial;
                return nv;
            });
            if (kind.equals("connection")) {
                v.online = "ONLINE".equals(m.path("connectionState").asText());
                return;   // CONNECTIONBROKEN: it may still be driving its base, so every reservation stays
            }
            if (!m.path("orderId").asText().equals(v.orderId)) return;        // state about an older order
            int reached = m.path("lastNodeSequenceId").asInt() / 2;           // node sequenceIds are 0, 2, 4 …
            for (int i = v.reached; i < reached; i++) reservedBy.remove(v.route.get(i), v.key);  // free what is behind
            v.reached = reached;
            if (m.path("orderUpdateId").asLong() < v.orderUpdateId) {         // our latest update was lost (QoS 0):
                publishOrder(v, v.stitch);                                    // repeat it; a vehicle that has it ignores the repeat
                return;
            }
            extendBase(v);
        } catch (Exception e) {
            // malformed message: drop it — the vehicle publishes state again within a second
        }
    }

    /** Reserve up to BASE_AHEAD nodes past the vehicle; stop at the first node somebody else holds. */
    private boolean reserveAhead(Vehicle v) {
        int target = Math.min(v.route.size() - 1, v.reached + BASE_AHEAD);
        int end = v.releasedTo;
        for (int i = v.releasedTo + 1; i <= target; i++) {
            String holder = reservedBy.putIfAbsent(v.route.get(i), v.key);
            if (holder != null && !holder.equals(v.key)) break;              // intersection taken: go no further
            end = i;
        }
        boolean extended = end > v.releasedTo;
        v.releasedTo = end;
        return extended;
    }

    private void extendBase(Vehicle v) throws Exception {
        int stitch = v.releasedTo;                    // an update starts at the end of the previous base
        if (!reserveAhead(v)) return;                 // nothing new to release: send nothing
        v.stitch = stitch;
        v.orderUpdateId++;                            // same orderId, higher orderUpdateId
        publishOrder(v, stitch);
    }

    /** A new job: orderUpdateId 0, the first base, the rest as horizon. */
    public void assign(String manufacturer, String serial, String orderId, List<String> route) {
        worker.execute(() -> {
            Vehicle v = vehicles.get(manufacturer + "/" + serial);
            if (v == null || !v.online) return;
            reservedBy.values().removeIf(v.key::equals);
            v.orderId = orderId; v.orderUpdateId = 0; v.route = route;
            v.reached = 0; v.releasedTo = 0; v.stitch = 0;
            reservedBy.putIfAbsent(route.get(0), v.key);
            reserveAhead(v);
            try { publishOrder(v, 0); } catch (Exception ignored) { }
        });
    }

    private void publishOrder(Vehicle v, int from) throws Exception {
        ObjectNode o = json.createObjectNode()
                .put("headerId", ++v.headerId).put("timestamp", Instant.now().toString()).put("version", "2.0.0")
                .put("manufacturer", v.manufacturer).put("serialNumber", v.serial)
                .put("orderId", v.orderId).put("orderUpdateId", v.orderUpdateId);
        ArrayNode nodes = o.putArray("nodes"), edges = o.putArray("edges");
        int last = Math.min(v.route.size() - 1, v.releasedTo + HORIZON);
        for (int i = from; i <= last; i++) {
            ObjectNode node = nodes.addObject().put("nodeId", v.route.get(i)).put("sequenceId", 2 * i).put("released", i <= v.releasedTo);
            node.set("nodePosition", graph.position(v.route.get(i)));   // x, y, mapId: a free-navigating AMR needs them
            node.putArray("actions");
            if (i < last) {
                edges.addObject().put("edgeId", v.route.get(i) + "-" + v.route.get(i + 1)).put("sequenceId", 2 * i + 1)
                     .put("released", i + 1 <= v.releasedTo)
                     .put("startNodeId", v.route.get(i)).put("endNodeId", v.route.get(i + 1)).putArray("actions");
            }
        }
        mqtt.publish("uagv/v2/" + v.manufacturer + "/" + v.serial + "/order", json.writeValueAsBytes(o), 0, false);
    }

    @Override public void connectionLost(Throwable cause) { /* Paho reconnects; cleanSession=false keeps subscriptions */ }
    @Override public void deliveryComplete(IMqttDeliveryToken token) { }

    @Override
    public void stop() {
        running = false;
        worker.shutdown();
        try { mqtt.disconnect(); } catch (MqttException ignored) { }
    }

    @Override public boolean isRunning() { return running; }
}
