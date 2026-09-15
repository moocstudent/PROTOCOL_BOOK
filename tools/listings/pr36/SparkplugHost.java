package com.example.wh.host;

import org.eclipse.paho.client.mqttv3.*;
import org.eclipse.tahu.protobuf.SparkplugBProto.Payload;
import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Sparkplug B primary host application for the site. It owns the STATE topic:
 * edge nodes publish births and live data only while this host is online, and
 * buffer otherwise. It tracks seq per edge node and asks for a rebirth on any
 * gap — a missed DBIRTH or DDATA means its model of that node is wrong.
 */
@Service
public class SparkplugHost implements SmartLifecycle, MqttCallbackExtended {

    private static final String HOST_ID = "wh-sz01-host";
    private static final String STATE = "spBv1.0/STATE/" + HOST_ID;

    private final MetricStore store;                                             // site history (Timescale)
    private final long sessionTs = System.currentTimeMillis();                   // the online STATE repeats the will's timestamp
    private final Map<String, Long> lastSeq = new ConcurrentHashMap<>();         // "group/node" → seq
    private final Map<String, Long> birthBdSeq = new ConcurrentHashMap<>();      // "group/node" → bdSeq of the live birth
    private final Map<String, Map<Long, String>> aliases = new ConcurrentHashMap<>();  // "group/node/device" → alias → name
    private MqttClient mqtt;
    private volatile boolean running;

    public SparkplugHost(MetricStore store) {
        this.store = store;
    }

    @Override
    public void start() {
        try {
            mqtt = new MqttClient("tcp://broker:1883", HOST_ID, null);
            MqttConnectOptions o = new MqttConnectOptions();
            o.setCleanSession(true);
            o.setAutomaticReconnect(true);
            o.setKeepAliveInterval(30);
            o.setWill(STATE, stateJson(false), 1, true);          // retained "offline" if this host vanishes
            mqtt.setCallback(this);
            running = true;
            mqtt.connect(o);
        } catch (MqttException e) {
            running = false;
            throw new IllegalStateException(e);
        }
    }

    @Override
    public void connectComplete(boolean reconnect, String serverURI) {
        try {
            mqtt.subscribe(new String[]{STATE, "spBv1.0/+/+/+", "spBv1.0/+/+/+/+"}, new int[]{1, 0, 0});
            mqtt.publish(STATE, stateJson(true), 1, true);        // only now do edge nodes publish births
        } catch (MqttException e) {
            throw new IllegalStateException(e);
        }
    }

    private byte[] stateJson(boolean online) {
        return ("{\"online\":" + online + ",\"timestamp\":" + sessionTs + "}").getBytes(StandardCharsets.UTF_8);
    }

    @Override
    public void messageArrived(String topic, MqttMessage msg) throws Exception {
        if (topic.equals(STATE)) {                                // a will from an earlier session can land after our birth
            if (running && new String(msg.getPayload(), StandardCharsets.UTF_8).contains("\"online\":false"))
                mqtt.publish(STATE, stateJson(true), 1, true);
            return;
        }
        String[] t = topic.split("/");                            // spBv1.0/{group}/{TYPE}/{node}[/{device}]
        if (t.length < 4) return;
        String group = t[1], type = t[2], node = t[3], nodeKey = group + "/" + node;
        Payload p = Payload.parseFrom(msg.getPayload());

        switch (type) {
            case "NBIRTH" -> {
                lastSeq.put(nodeKey, p.getSeq());
                birthBdSeq.put(nodeKey, bdSeqOf(p));
                store.nodeOnline(nodeKey);
            }
            case "NDEATH" -> {
                if (bdSeqOf(p) == birthBdSeq.getOrDefault(nodeKey, -1L)) store.nodeOffline(nodeKey);  // ignore stale deaths
            }
            case "DBIRTH", "NDATA", "DDATA" -> {
                if (!inSequence(nodeKey, p.getSeq())) { rebirth(group, node); return; }
                String devKey = nodeKey + "/" + (t.length > 4 ? t[4] : "");
                Map<Long, String> names = aliases.computeIfAbsent(devKey, k -> new ConcurrentHashMap<>());
                for (Payload.Metric m : p.getMetricsList()) {
                    if (type.equals("DBIRTH") && m.hasAlias()) names.put(m.getAlias(), m.getName());
                    String name = m.hasName() ? m.getName() : names.get(m.getAlias());
                    if (name == null) { rebirth(group, node); return; }             // an alias never seen born
                    store.write(devKey, name, m.getTimestamp(), m.getFloatValue(), m.getIsHistorical());
                }
            }
            default -> { }                                         // NCMD/DCMD from other hosts, DDEATH …
        }
    }

    /** seq runs 0–255 per edge node across NBIRTH, DBIRTH, NDATA and DDATA. */
    private boolean inSequence(String nodeKey, long seq) {
        Long prev = lastSeq.put(nodeKey, seq);
        return prev != null && seq == (prev + 1) % 256;
    }

    private static long bdSeqOf(Payload p) {
        return p.getMetricsList().stream().filter(m -> "bdSeq".equals(m.getName()))
                .mapToLong(Payload.Metric::getLongValue).findFirst().orElse(-1L);
    }

    private void rebirth(String group, String node) throws MqttException {
        Payload cmd = Payload.newBuilder()
                .setTimestamp(System.currentTimeMillis())
                .addMetrics(Payload.Metric.newBuilder()
                        .setName("Node Control/Rebirth")
                        .setDatatype(11)                          // Boolean
                        .setBooleanValue(true))
                .build();
        mqtt.publish("spBv1.0/" + group + "/NCMD/" + node, cmd.toByteArray(), 0, false);
    }

    @Override public void connectionLost(Throwable cause) { /* automatic reconnect republishes STATE in connectComplete */ }
    @Override public void deliveryComplete(IMqttDeliveryToken token) { }

    @Override
    public void stop() {
        running = false;
        try {
            mqtt.publish(STATE, stateJson(false), 1, true);       // edge nodes start buffering now
            mqtt.disconnect();
        } catch (MqttException ignored) {
            // shutting down
        }
    }

    @Override
    public boolean isRunning() {
        return running;
    }
}
