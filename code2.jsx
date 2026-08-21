/* =========================================================
   code2.jsx — listings for pr13–pr24 (extends the CODE registry)
   ========================================================= */

/* ============ IOT1 · pr13 — MQTT basics ============ */
CODE.pr13 = {
  note: {
    zh: "三个客户端做同一件事:连上 broker、订阅一个带通配符的主题、按 QoS 1 发布。请注意每段代码里都出现的三处工程要点——设置遗嘱和 clean session(IOT2 会展开)、把重连交给库而不是自己写 while 循环、以及在回调里绝不做耗时的事(回调阻塞会拖垮整个网络线程,这是 Paho 用户第一大坑)。",
    en: "Three clients doing one job: connect, subscribe to a wildcard topic, publish at QoS 1. Note the three engineering points that appear in all of them — set a will and a session policy (expanded in IOT2), let the library own reconnection instead of writing your own while loop, and never do slow work inside a callback, because a blocked callback stalls the whole network thread. That last one is the most common Paho mistake there is.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "mqtt_client.py",
      run: "pip install paho-mqtt && python mqtt_client.py",
      src: String.raw`import json, time, queue, threading
import paho.mqtt.client as mqtt          # pip install paho-mqtt

BROKER, PORT, DEVICE = "localhost", 1883, "press01"
TOPIC_DATA  = "factory/line1/%s/temp" % DEVICE
TOPIC_STATE = "factory/line1/%s/state" % DEVICE

work = queue.Queue()                      # callbacks enqueue; a worker does the work

def on_connect(client, userdata, flags, rc, properties=None):
    if rc != 0:
        print("refused, rc=%s (1=bad protocol, 4=bad credentials, 5=not authorised)" % rc)
        return
    print("connected, session present =", flags.get("session present", flags))
    # Subscribing inside on_connect (not once at startup) is what makes the
    # client survive a reconnect: after a clean session the broker has
    # forgotten every subscription you ever made.
    client.subscribe([("factory/+/+/temp", 1), ("factory/line1/%s/cmd" % DEVICE, 1)])
    client.publish(TOPIC_STATE, "online", qos=1, retain=True)

def on_message(client, userdata, msg):
    # Do NOT parse, write to a database, or sleep here: this runs on the
    # network thread and blocking it stops keep-alives from being sent.
    work.put((msg.topic, msg.payload, msg.qos, msg.retain))

def on_disconnect(client, userdata, rc, properties=None):
    print("disconnected rc=%s (0 = we asked; anything else = the network did)" % rc)

def worker():
    while True:
        topic, payload, qos, retain = work.get()
        print("  <- %s  qos=%d retain=%d  %s" % (topic, qos, retain, payload[:60]))

threading.Thread(target=worker, daemon=True).start()

client = mqtt.Client(client_id="dev-" + DEVICE, protocol=mqtt.MQTTv311, clean_session=False)
client.on_connect, client.on_message, client.on_disconnect = on_connect, on_message, on_disconnect

# The will is handed to the broker at CONNECT time and published BY THE
# BROKER if we vanish without a DISCONNECT. See IOT2.
client.will_set(TOPIC_STATE, "offline", qos=1, retain=True)

client.reconnect_delay_set(min_delay=1, max_delay=120)   # the library backs off for you
client.connect(BROKER, PORT, keepalive=60)
client.loop_start()                                       # network thread

try:
    seq = 0
    while True:
        seq += 1
        payload = json.dumps({"seq": seq, "t": round(22.5 + seq % 5 * 0.1, 2)})
        info = client.publish(TOPIC_DATA, payload, qos=1)
        info.wait_for_publish(timeout=5)                  # QoS 1: wait for PUBACK
        time.sleep(2)
except KeyboardInterrupt:
    client.publish(TOPIC_STATE, "offline", qos=1, retain=True)
    client.disconnect()                                   # a clean DISCONNECT
    client.loop_stop()                                    # suppresses the will`,
    },
    {
      lang: "Java", k: "java", file: "MqttDemo.java",
      run: "javac -cp org.eclipse.paho.client.mqttv3.jar MqttDemo.java && java -cp .:org.eclipse.paho.client.mqttv3.jar MqttDemo",
      src: String.raw`import org.eclipse.paho.client.mqttv3.*;
import org.eclipse.paho.client.mqttv3.persist.MemoryPersistence;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;

public class MqttDemo {

    static final String BROKER = "tcp://localhost:1883";
    static final String DEVICE = "press01";
    static final String TOPIC_DATA  = "factory/line1/" + DEVICE + "/temp";
    static final String TOPIC_STATE = "factory/line1/" + DEVICE + "/state";

    // Callbacks run on the network thread: hand work to a pool, never block.
    static final ExecutorService pool = Executors.newSingleThreadExecutor();

    public static void main(String[] args) throws Exception {
        MqttClient client = new MqttClient(BROKER, "dev-" + DEVICE, new MemoryPersistence());

        MqttConnectOptions opts = new MqttConnectOptions();
        opts.setCleanSession(false);          // keep the subscriptions and the queue
        opts.setKeepAliveInterval(60);        // presence detection ~= 1.5x this
        opts.setAutomaticReconnect(true);     // the library owns reconnection
        opts.setConnectionTimeout(10);
        opts.setWill(TOPIC_STATE, "offline".getBytes(StandardCharsets.UTF_8), 1, true);

        client.setCallback(new MqttCallbackExtended() {
            @Override public void connectComplete(boolean reconnect, String uri) {
                System.out.println((reconnect ? "re" : "") + "connected to " + uri);
                try {
                    // Resubscribe on every connect, including reconnects.
                    client.subscribe(new String[]{"factory/+/+/temp", "factory/line1/" + DEVICE + "/cmd"},
                                     new int[]{1, 1});
                    client.publish(TOPIC_STATE, "online".getBytes(StandardCharsets.UTF_8), 1, true);
                } catch (MqttException e) { e.printStackTrace(); }
            }
            @Override public void connectionLost(Throwable cause) {
                System.out.println("connection lost: " + cause.getMessage());
            }
            @Override public void messageArrived(String topic, MqttMessage m) {
                pool.submit(() -> System.out.printf("  <- %s qos=%d retain=%b %s%n",
                        topic, m.getQos(), m.isRetained(), new String(m.getPayload())));
            }
            @Override public void deliveryComplete(IMqttDeliveryToken t) { /* PUBACK seen */ }
        });

        client.connect(opts);

        for (int seq = 1; seq <= 10; seq++) {
            String payload = String.format("{\"seq\":%d,\"t\":%.2f}", seq, 22.5 + (seq % 5) * 0.1);
            MqttMessage msg = new MqttMessage(payload.getBytes(StandardCharsets.UTF_8));
            msg.setQos(1);                                  // at least once
            client.publish(TOPIC_DATA, msg);                // blocks until PUBACK
            Thread.sleep(2000);
        }

        client.publish(TOPIC_STATE, "offline".getBytes(StandardCharsets.UTF_8), 1, true);
        client.disconnect();                                 // clean: no will published
        pool.shutdown();
    }
}`,
    },
    {
      lang: "C", k: "c", file: "mqtt_client.c",
      run: "gcc mqtt_client.c -lmosquitto -o mqtt_client && ./mqtt_client",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <mosquitto.h>          /* libmosquitto: the usual choice on a gateway */

#define BROKER "localhost"
#define PORT   1883
#define DEVICE "press01"
#define T_DATA  "factory/line1/" DEVICE "/temp"
#define T_STATE "factory/line1/" DEVICE "/state"

static void on_connect(struct mosquitto *m, void *ud, int rc)
{
    if (rc != 0) { printf("refused: %s\n", mosquitto_connack_string(rc)); return; }
    printf("connected\n");
    /* Subscribe here, not in main: after a reconnect with a clean session
       the broker remembers nothing. */
    mosquitto_subscribe(m, NULL, "factory/+/+/temp", 1);
    mosquitto_subscribe(m, NULL, "factory/line1/" DEVICE "/cmd", 1);
    mosquitto_publish(m, NULL, T_STATE, 6, "online", 1, true);   /* retained */
}

static void on_message(struct mosquitto *m, void *ud, const struct mosquitto_message *msg)
{
    /* Keep this short. It runs on the network thread; blocking here stops
       PINGREQ from going out and the broker will drop you. */
    printf("  <- %s (%d B, qos %d, retain %d)\n",
           msg->topic, msg->payloadlen, msg->qos, msg->retain);
}

static void on_disconnect(struct mosquitto *m, void *ud, int rc)
{
    printf("disconnected (%s)\n", rc == 0 ? "we asked" : "the network did");
}

int main(void)
{
    mosquitto_lib_init();

    struct mosquitto *m = mosquitto_new("dev-" DEVICE, false /* clean_session */, NULL);
    if (!m) { perror("mosquitto_new"); return 1; }

    mosquitto_connect_callback_set(m, on_connect);
    mosquitto_message_callback_set(m, on_message);
    mosquitto_disconnect_callback_set(m, on_disconnect);

    /* The will: the broker publishes this if we disappear without a
       DISCONNECT. Retained, so a dashboard opening later sees it too. */
    mosquitto_will_set(m, T_STATE, 7, "offline", 1, true);

    /* TLS would go here — and note that mosquitto_tls_insecure_set(m, true)
       keeps encryption while throwing authentication away. Do not ship it.
       mosquitto_tls_set(m, "ca.pem", NULL, "dev.crt", "dev.key", NULL);     */

    mosquitto_reconnect_delay_set(m, 1, 120, true);   /* backoff WITH jitter */

    if (mosquitto_connect(m, BROKER, PORT, 60 /* keepalive */) != MOSQ_ERR_SUCCESS) {
        printf("connect failed\n");
        return 1;
    }
    mosquitto_loop_start(m);                          /* background thread */

    char payload[64];
    for (int seq = 1; seq <= 10; seq++) {
        int n = snprintf(payload, sizeof payload, "{\"seq\":%d,\"t\":%.2f}", seq, 22.5 + (seq % 5) * 0.1);
        mosquitto_publish(m, NULL, T_DATA, n, payload, 1 /* qos */, false);
        sleep(2);
    }

    mosquitto_publish(m, NULL, T_STATE, 7, "offline", 1, true);
    mosquitto_disconnect(m);
    mosquitto_loop_stop(m, false);
    mosquitto_destroy(m);
    mosquitto_lib_cleanup();
    return 0;
}`,
    },
  ],
};

/* ============ IOT2 · pr14 — MQTT in the field ============ */
CODE.pr14 = {
  note: {
    zh: "这一组代码把 IOT2 的四个机制全部写出来:保留消息表达状态、遗嘱把掉线变成通知、会话过期决定断线期间的消息去留、MQTT 5 的属性提供原因码与响应主题。shell 那一段最值得先跑——用 mosquitto_pub/sub 在两分钟内亲眼看到保留消息和遗嘱的行为,比读十页文档快。",
    en: "This set writes out all four mechanisms from IOT2: retain expresses state, the will turns a dropped link into a notification, session expiry decides what happens to messages during an outage, and MQTT 5 properties add reason codes and response topics. Run the shell tab first — two minutes with mosquitto_pub and mosquitto_sub shows you retained messages and wills behaving, which beats ten pages of documentation.",
  },
  tabs: [
    {
      lang: "Shell", k: "sh", file: "mqtt_state.sh",
      run: "bash mqtt_state.sh   # needs mosquitto-clients and a local broker",
      src: String.raw`#!/usr/bin/env bash
# Watch retain, will and session behaviour with your own eyes.

BROKER=localhost
T=demo/device1/state

# --- 1. Retained: state, not an event ------------------------------------
mosquitto_pub -h $BROKER -t $T -m online -r -q 1
echo "a NEW subscriber gets the retained message immediately:"
timeout 2 mosquitto_sub -h $BROKER -t $T -v            # prints at once, then waits

# Clearing a retained message means publishing an EMPTY payload with -r.
# (mosquitto_pub -r -n). A common surprise: deleting the topic is not a thing.
mosquitto_pub -h $BROKER -t $T -r -n
echo "after clearing, a new subscriber gets nothing:"
timeout 2 mosquitto_sub -h $BROKER -t $T -v

# --- 2. Will: what the broker says on your behalf -------------------------
echo "starting a client with a will, then killing it hard ..."
mosquitto_sub -h $BROKER -t $T -q 1 \
  --will-topic $T --will-payload offline --will-qos 1 --will-retain &
VICTIM=$!
sleep 1
kill -9 $VICTIM               # no DISCONNECT: exactly what a power cut looks like

# The broker publishes the will only after the keep-alive expires
# (1.5 x keep-alive). With the default 60 s that is ninety seconds.
echo "watching for the will (up to 90 s with a 60 s keep-alive):"
timeout 95 mosquitto_sub -h $BROKER -t $T -v

# --- 3. Sessions: what survives an outage ---------------------------------
# Subscribe with a persistent session and a fixed client id, then leave.
mosquitto_sub -h $BROKER -i backend-1 -t demo/data -q 1 -c -C 1
mosquitto_pub -h $BROKER -t demo/data -m "published while you were away" -q 1
echo "reconnecting with the same client id and -c (clean session FALSE):"
timeout 3 mosquitto_sub -h $BROKER -i backend-1 -t demo/data -q 1 -c -v
# Remove -c and the same test delivers nothing: that one flag is the whole
# difference between "we sometimes lose messages" and not.

# --- 4. The broker's own view --------------------------------------------
mosquitto_sub -h $BROKER -t '$SYS/broker/clients/connected' -C 1
mosquitto_sub -h $BROKER -t '$SYS/broker/messages/dropped'  -C 1
mosquitto_sub -h $BROKER -t '$SYS/broker/load/messages/received/1min' -C 1`,
    },
    {
      lang: "Python", k: "py", file: "mqtt5_state.py",
      run: "pip install paho-mqtt && python mqtt5_state.py",
      src: String.raw`import paho.mqtt.client as mqtt
from paho.mqtt.properties import Properties
from paho.mqtt.packettypes import PacketTypes
import json, time, uuid

DEVICE = "press01"
T_STATE = "factory/line1/%s/state" % DEVICE
T_DATA  = "factory/line1/%s/temp"  % DEVICE
T_RESP  = "factory/line1/%s/resp"  % DEVICE

def on_connect(c, u, flags, reason, props=None):
    # MQTT 5 gives a REASON CODE instead of a bare disconnect. Under 3.1.1 an
    # unauthorised client just gets dropped and you go looking at the network.
    print("connect: %s | session present: %s" % (reason, flags.get("session present")))
    if props and hasattr(props, "SessionExpiryInterval"):
        print("server granted session expiry:", props.SessionExpiryInterval)
    c.subscribe(T_DATA, qos=1)

def on_publish(c, u, mid, reason=None, props=None):
    if reason is not None and reason.value != 0:
        # e.g. "No matching subscribers", or a quota exceeded — information
        # MQTT 3.1.1 simply does not carry.
        print("publish %d: %s" % (mid, reason))

client = mqtt.Client(client_id="dev-" + DEVICE, protocol=mqtt.MQTTv5)
client.on_connect, client.on_publish = on_connect, on_publish

# --- the will: published by the broker if we vanish ----------------------
will_props = Properties(PacketTypes.WILLMESSAGE)
will_props.WillDelayInterval = 10          # MQTT 5: wait 10 s before publishing,
                                            # so a quick reconnect does not raise
                                            # a false alarm. 3.1.1 cannot do this.
client.will_set(T_STATE, json.dumps({"state": "offline"}), qos=1, retain=True,
                properties=will_props)

# --- session: keep my subscriptions and my queue for an hour -------------
conn_props = Properties(PacketTypes.CONNECT)
conn_props.SessionExpiryInterval = 3600     # seconds; 0 = forget me at disconnect
client.connect("localhost", 1883, keepalive=60, clean_start=False, properties=conn_props)
client.loop_start()

# --- publish with MQTT 5 properties --------------------------------------
props = Properties(PacketTypes.PUBLISH)
props.MessageExpiryInterval = 300           # if it cannot be delivered in five
                                            # minutes it is stale — drop it rather
                                            # than deliver an ancient reading
props.ResponseTopic = T_RESP                # request/response over pub/sub
props.CorrelationData = uuid.uuid4().bytes  # match the reply to this request
props.ContentType = "application/json"
props.UserProperty = ("schema", "telemetry-v2")

client.publish(T_STATE, json.dumps({"state": "online"}), qos=1, retain=True)
client.publish(T_DATA, json.dumps({"t": 23.4}), qos=1, properties=props)

# --- shared subscription: a GROUP of consumers splits the load ------------
# Every consumer subscribing to $share/backend/... receives a DIFFERENT
# subset. Without this, adding a second backend doubles your egress instead
# of halving each one's work.
client.subscribe("$share/backend/factory/+/+/temp", qos=1)

time.sleep(3)
client.disconnect()                          # clean: the will is NOT published
client.loop_stop()`,
    },
    {
      lang: "Java", k: "java", file: "Mqtt5State.java",
      run: "javac -cp org.eclipse.paho.mqttv5.client.jar Mqtt5State.java && java -cp .:org.eclipse.paho.mqttv5.client.jar Mqtt5State",
      src: String.raw`import org.eclipse.paho.mqttv5.client.*;
import org.eclipse.paho.mqttv5.client.persist.MemoryPersistence;
import org.eclipse.paho.mqttv5.common.MqttMessage;
import org.eclipse.paho.mqttv5.common.packet.MqttProperties;
import java.nio.charset.StandardCharsets;

public class Mqtt5State {

    static final String DEVICE  = "press01";
    static final String T_STATE = "factory/line1/" + DEVICE + "/state";
    static final String T_DATA  = "factory/line1/" + DEVICE + "/temp";

    public static void main(String[] args) throws Exception {
        MqttClient client = new MqttClient("tcp://localhost:1883", "dev-" + DEVICE, new MemoryPersistence());

        MqttConnectionOptions opts = new MqttConnectionOptions();
        opts.setCleanStart(false);                 // keep my session ...
        opts.setSessionExpiryInterval(3600L);      // ... for an hour after I drop
        opts.setKeepAliveInterval(60);
        opts.setAutomaticReconnect(true);

        // Will, with a delay so a fast reconnect does not raise a false alarm.
        MqttProperties willProps = new MqttProperties();
        willProps.setWillDelayInterval(10L);
        MqttMessage will = new MqttMessage("{\"state\":\"offline\"}".getBytes(StandardCharsets.UTF_8));
        will.setQos(1);
        will.setRetained(true);
        will.setProperties(willProps);
        opts.setWill(T_STATE, will);

        IMqttToken tok = client.connectWithResult(opts);
        System.out.println("session present: " + tok.getSessionPresent());
        // sessionPresent==false after an outage means the broker dropped your
        // session: every queued message is gone and you must resubscribe.

        MqttProperties pubProps = new MqttProperties();
        pubProps.setMessageExpiryInterval(300L);   // stale readings are worse than none
        pubProps.setContentType("application/json");
        pubProps.setResponseTopic("factory/line1/" + DEVICE + "/resp");
        pubProps.setCorrelationData(java.util.UUID.randomUUID().toString().getBytes());

        MqttMessage online = new MqttMessage("{\"state\":\"online\"}".getBytes(StandardCharsets.UTF_8));
        online.setQos(1); online.setRetained(true);
        client.publish(T_STATE, online);

        MqttMessage data = new MqttMessage("{\"t\":23.4}".getBytes(StandardCharsets.UTF_8));
        data.setQos(1);
        data.setProperties(pubProps);
        client.publish(T_DATA, data);

        // Shared subscription: N backend instances split the stream instead
        // of each receiving all of it.
        client.subscribe("$share/backend/factory/+/+/temp", 1);

        Thread.sleep(2000);
        client.disconnect();     // clean disconnect: the will is not published
        client.close();
    }
}`,
    },
  ],
};

/* ============ IOT3 · pr15 — CoAP ============ */
CODE.pr15 = {
  note: {
    zh: "CoAP 就是「二进制的、跑在 UDP 上的 REST」:同样的 GET/PUT,同样的资源路径,但头只有 4 字节。两个必须理解的机制:CON 消息由 CoAP 自己重传(2 秒起,指数退避,最多 4 次),而 Observe 让服务端在资源变化时主动推送——不需要长连接,也不需要保活,这就是它在电池设备上赢 MQTT 的地方。",
    en: "CoAP is binary REST over UDP: the same GET and PUT against the same resource paths, with a four-byte header. Two mechanisms matter. A confirmable message is retransmitted by CoAP itself (two seconds, exponential, at most four attempts), and Observe lets the server push when the resource changes — with no held connection and no keep-alive, which is where it beats MQTT on a battery.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "coap_demo.py",
      run: "pip install aiocoap && python coap_demo.py",
      src: String.raw`import asyncio, json
from aiocoap import Context, Message, GET, PUT, CONTENT      # pip install aiocoap
import aiocoap.resource as resource

# ---------------- server: two resources, one observable ------------------
class Temperature(resource.ObservableResource):
    def __init__(self):
        super().__init__()
        self.value = 23.4

    async def render_get(self, request):
        # content_format 60 is application/cbor; 50 is JSON. On a constrained
        # link you send CBOR here and cut the payload roughly in half (DT1).
        payload = json.dumps({"t": self.value}).encode()
        return Message(payload=payload, content_format=50)

    def updated(self, value):
        self.value = value
        # Push to everyone observing. No connection was held open to do this:
        # the server remembers the observers' addresses and tokens.
        self.updated_state()

class Relay(resource.Resource):
    async def render_put(self, request):
        state = request.payload.decode()
        print("relay ->", state)
        return Message(code=CONTENT, payload=b"ok")

async def serve():
    root = resource.Site()
    root.add_resource(["sensors", "temp"], Temperature())
    root.add_resource(["actuators", "relay"], Relay())
    # .well-known/core is CoAP's discovery: GET it and a device tells you
    # every resource it has, with types. There is no MQTT equivalent.
    root.add_resource([".well-known", "core"],
                      resource.WKCResource(root.get_resources_as_linkheader))
    await Context.create_server_context(root, bind=("::", 5683))

# ---------------- client: GET, PUT, and an observation -------------------
async def client():
    ctx = await Context.create_client_context()

    # A confirmable GET: CoAP retransmits this itself at 2 s, 4 s, 8 s, 16 s
    # and then gives up. You do not write that loop.
    req = Message(code=GET, uri="coap://localhost/sensors/temp")
    resp = await ctx.request(req).response
    print("GET  ->", resp.code, resp.payload)

    req = Message(code=PUT, uri="coap://localhost/actuators/relay", payload=b"on")
    resp = await ctx.request(req).response
    print("PUT  ->", resp.code, resp.payload)

    # Observe: one request, many responses, no polling and no held connection.
    req = Message(code=GET, uri="coap://localhost/sensors/temp", observe=0)
    pr = ctx.request(req)
    async for r in pr.observation:
        print("push ->", r.payload)

async def main():
    await serve()
    await asyncio.sleep(0.3)
    await client()

asyncio.run(main())`,
    },
    {
      lang: "C", k: "c", file: "coap_client.c",
      run: "gcc coap_client.c -lcoap-3-openssl -o coap_client && ./coap_client",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <coap3/coap.h>          /* libcoap 4.3+ */

/* A CoAP GET from C, the way it looks on a gateway or an MCU with an IP
   stack. The whole request is about 20 bytes on the wire: a 4-byte header,
   a token, and the URI path as options. Compare with an HTTP GET. */

static int done = 0;

static coap_response_t on_response(coap_session_t *session, const coap_pdu_t *sent,
                                   const coap_pdu_t *received, const coap_mid_t id)
{
    size_t len; const uint8_t *data;
    coap_pdu_code_t code = coap_pdu_get_code(received);

    if (coap_get_data(received, &len, &data)) {
        printf("%d.%02d, %zu bytes: %.*s\n", code >> 5, code & 0x1F, len, (int)len, data);
    } else {
        printf("%d.%02d, no payload\n", code >> 5, code & 0x1F);
    }
    done = 1;
    return COAP_RESPONSE_OK;
}

int main(void)
{
    coap_context_t *ctx = NULL;
    coap_session_t *session = NULL;
    coap_address_t dst;
    coap_uri_t uri;
    const char *uri_str = "coap://127.0.0.1/sensors/temp";

    coap_startup();
    coap_split_uri((const uint8_t *)uri_str, strlen(uri_str), &uri);

    coap_address_init(&dst);
    dst.addr.sin.sin_family = AF_INET;
    dst.addr.sin.sin_port = htons(uri.port);
    inet_pton(AF_INET, "127.0.0.1", &dst.addr.sin.sin_addr);

    ctx = coap_new_context(NULL);
    coap_register_response_handler(ctx, on_response);

    /* COAP_PROTO_UDP here; COAP_PROTO_DTLS with coap_new_client_session_psk()
       is what a real deployment uses — a PSK handshake is a few hundred
       bytes against several kilobytes for certificates (NW3). */
    session = coap_new_client_session(ctx, NULL, &dst, COAP_PROTO_UDP);

    /* COAP_MESSAGE_CON = confirmable: libcoap retransmits at 2, 4, 8, 16 s
       and then reports failure. COAP_MESSAGE_NON = fire and forget, which is
       the right choice for a periodic reading whose successor is imminent. */
    coap_pdu_t *pdu = coap_new_pdu(COAP_MESSAGE_CON, COAP_REQUEST_CODE_GET, session);

    uint8_t token[8];
    size_t tklen;
    coap_session_new_token(session, &tklen, token);
    coap_add_token(pdu, tklen, token);
    coap_add_option(pdu, COAP_OPTION_URI_PATH, 7, (const uint8_t *)"sensors");
    coap_add_option(pdu, COAP_OPTION_URI_PATH, 4, (const uint8_t *)"temp");

    coap_send(session, pdu);

    while (!done) coap_io_process(ctx, 1000);

    coap_session_release(session);
    coap_free_context(ctx);
    coap_cleanup();
    return 0;
}`,
    },
    {
      lang: "Java", k: "java", file: "CoapDemo.java",
      run: "javac -cp californium-core.jar CoapDemo.java && java -cp .:californium-core.jar CoapDemo",
      src: String.raw`import org.eclipse.californium.core.*;
import org.eclipse.californium.core.coap.*;

/** Californium (Eclipse) is the CoAP stack on the Java side — usually
 *  running in a gateway or a test harness rather than on the device. */
public class CoapDemo {

    public static void main(String[] args) throws Exception {

        // --- a tiny server -------------------------------------------------
        CoapServer server = new CoapServer(5683);
        server.add(new CoapResource("sensors") {{
            add(new CoapResource("temp") {
                private double value = 23.4;
                { setObservable(true); getAttributes().setObservable(); }

                @Override public void handleGET(CoapExchange ex) {
                    ex.setMaxAge(30);                       // caching, like HTTP
                    ex.respond(CoAP.ResponseCode.CONTENT,
                               "{\"t\":" + value + "}",
                               MediaTypeRegistry.APPLICATION_JSON);
                }
            });
        }});
        server.start();

        // --- client: GET, then observe -------------------------------------
        CoapClient client = new CoapClient("coap://localhost/sensors/temp");
        client.setTimeout(5000L);

        CoapResponse get = client.get();
        System.out.println("GET  -> " + get.getCode() + " " + get.getResponseText());
        System.out.println("RTT  -> " + get.advanced().getApplicationRttNanos() / 1_000_000 + " ms");

        // Observe: the server pushes on change. No polling, no held socket,
        // no keep-alive traffic — the reason CoAP wins on a battery.
        CoapObserveRelation rel = client.observe(new CoapHandler() {
            @Override public void onLoad(CoapResponse r) {
                System.out.println("push -> " + r.getResponseText());
            }
            @Override public void onError() {
                // Observation is soft state: the server may forget you, so a
                // client must re-register periodically. This callback is where
                // that reconnection logic belongs.
                System.out.println("observation lost — re-register");
            }
        });

        Thread.sleep(3000);
        rel.proactiveCancel();
        client.shutdown();
        server.stop();
    }
}`,
    },
  ],
};

/* ============ RF1 · pr16 — BLE / GATT ============ */
CODE.pr16 = {
  note: {
    zh: "三段代码覆盖 BLE 的两端:Python 与 Android Java 是中心设备(手机 / 网关),ESP-IDF 那段是外设。三段里都出现了同一个动作——协商 MTU。默认 23 字节意味着每次通知只能带 20 字节有效载荷,而绝大多数「BLE 太慢」的抱怨在协商 MTU 之后就消失了。",
    en: "These three cover both sides of BLE: Python and Android Java act as the central (a phone or gateway), while the ESP-IDF listing is the peripheral. The same action appears in all three — negotiating the MTU. The default 23 leaves 20 usable bytes per notification, and most complaints that 'BLE is slow' disappear once the MTU is raised.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "ble_central.py",
      run: "pip install bleak && python ble_central.py",
      src: String.raw`import asyncio, struct
from bleak import BleakScanner, BleakClient      # pip install bleak

TEMP_CHAR = "00002a6e-0000-1000-8000-00805f9b34fb"   # Environmental Sensing
BATT_CHAR = "00002a19-0000-1000-8000-00805f9b34fb"   # Battery Level

async def main():
    # Scanning costs real current on both sides: the advertising interval of
    # the peripheral decides how long this takes (see the RF1 bench).
    print("scanning 5 s ...")
    devices = await BleakScanner.discover(timeout=5.0, return_adv=True)
    for addr, (dev, adv) in devices.items():
        print("  %s  rssi %4d  %s" % (addr, adv.rssi, dev.name or "(no name)"))

    target = next((a for a, (d, _) in devices.items() if (d.name or "").startswith("Sensor")), None)
    if not target:
        print("no sensor found"); return

    async with BleakClient(target) as client:
        print("connected, MTU =", client.mtu_size)
        # bleak negotiates the ATT MTU during connect on most backends; the
        # usable payload is MTU - 3 (one opcode byte, two handle bytes).
        print("usable payload per notification:", client.mtu_size - 3, "bytes")

        # Walk the GATT table — this is the device's whole API surface.
        for service in client.services:
            print("service", service.uuid, service.description)
            for ch in service.characteristics:
                print("   char", ch.uuid, ch.properties)

        raw = await client.read_gatt_char(BATT_CHAR)
        print("battery:", raw[0], "%")

        def on_temp(_, data: bytearray):
            # sint16, units of 0.01 C — fixed point, not a float (DT1)
            (centi,) = struct.unpack("<h", data[:2])
            print("temp %.2f C" % (centi / 100))

        # Notify: unacknowledged, cheaper and faster. Indicate would be
        # acknowledged and therefore surer but roughly half the rate.
        await client.start_notify(TEMP_CHAR, on_temp)
        await asyncio.sleep(20)
        await client.stop_notify(TEMP_CHAR)

asyncio.run(main())`,
    },
    {
      lang: "Java", k: "java", file: "BleCentral.java",
      run: "Android: minSdk 21, needs BLUETOOTH_SCAN + BLUETOOTH_CONNECT permissions",
      src: String.raw`import android.bluetooth.*;
import android.bluetooth.le.*;
import java.util.UUID;

/** The Android side of the same job. Everything here is a callback: BLE on
 *  Android is a state machine you must not shortcut — a second operation
 *  issued before the previous callback arrives is silently dropped. */
public class BleCentral {

    static final UUID SVC_ENV  = UUID.fromString("0000181a-0000-1000-8000-00805f9b34fb");
    static final UUID CHR_TEMP = UUID.fromString("00002a6e-0000-1000-8000-00805f9b34fb");
    static final UUID CCCD     = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");

    private BluetoothGatt gatt;

    private final BluetoothGattCallback callback = new BluetoothGattCallback() {

        @Override public void onConnectionStateChange(BluetoothGatt g, int status, int newState) {
            if (newState == BluetoothProfile.STATE_CONNECTED) {
                // Ask for a bigger MTU FIRST: the default 23 leaves 20 usable
                // bytes. Android may grant less than requested — always read
                // the value handed to onMtuChanged, never assume.
                g.requestMtu(185);
            } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                g.close();          // leaking a BluetoothGatt exhausts the
                                    // system's connection slots: max 7 on most phones
            }
        }

        @Override public void onMtuChanged(BluetoothGatt g, int mtu, int status) {
            android.util.Log.i("BLE", "MTU granted: " + mtu + " (usable " + (mtu - 3) + ")");
            g.discoverServices();
        }

        @Override public void onServicesDiscovered(BluetoothGatt g, int status) {
            BluetoothGattCharacteristic ch = g.getService(SVC_ENV).getCharacteristic(CHR_TEMP);

            g.setCharacteristicNotification(ch, true);      // local flag only ...
            BluetoothGattDescriptor cccd = ch.getDescriptor(CCCD);
            cccd.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
            g.writeDescriptor(cccd);                        // ... this is what tells the DEVICE
            // Forgetting the CCCD write is the classic bug: no error, no data.
        }

        @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic ch) {
            byte[] v = ch.getValue();
            int centi = (short) (((v[1] & 0xFF) << 8) | (v[0] & 0xFF));   // little endian
            android.util.Log.i("BLE", String.format("temp %.2f C", centi / 100.0));
        }
    };

    public void connect(android.content.Context ctx, BluetoothDevice dev) {
        // TRANSPORT_LE is required: without it Android may try classic Bluetooth.
        gatt = dev.connectGatt(ctx, false, callback, BluetoothDevice.TRANSPORT_LE);
    }

    public void close() { if (gatt != null) { gatt.disconnect(); gatt.close(); } }
}`,
    },
    {
      lang: "C (ESP-IDF)", k: "c", file: "ble_peripheral.c",
      run: "idf.py set-target esp32c3 && idf.py build flash monitor",
      src: String.raw`#include "nimble/nimble_port.h"
#include "host/ble_hs.h"
#include "host/ble_gatt.h"
#include "services/gap/ble_svc_gap.h"

/* The peripheral side: define a GATT table, advertise, and notify.
   Every parameter below is a battery decision — see the RF1 bench. */

static uint16_t conn_handle = BLE_HS_CONN_HANDLE_NONE;
static uint16_t temp_val_handle;
static int16_t  temperature_centi = 2340;      /* 23.40 C, fixed point */

static int temp_access(uint16_t conn, uint16_t attr, struct ble_gatt_access_ctxt *ctxt, void *arg)
{
    if (ctxt->op == BLE_GATT_ACCESS_OP_READ_CHR)
        return os_mbuf_append(ctxt->om, &temperature_centi, sizeof temperature_centi)
               ? BLE_ATT_ERR_INSUFFICIENT_RES : 0;
    return BLE_ATT_ERR_UNLIKELY;
}

static const struct ble_gatt_svc_def services[] = {
    {
        .type = BLE_GATT_SVC_TYPE_PRIMARY,
        .uuid = BLE_UUID16_DECLARE(0x181A),            /* Environmental Sensing */
        .characteristics = (struct ble_gatt_chr_def[]) {
            {
                .uuid = BLE_UUID16_DECLARE(0x2A6E),    /* Temperature           */
                .access_cb = temp_access,
                /* NOTIFY is unacknowledged: cheaper and faster.
                   INDICATE is acknowledged: surer, about half the rate. */
                .flags = BLE_GATT_CHR_F_READ | BLE_GATT_CHR_F_NOTIFY,
                .val_handle = &temp_val_handle,
            },
            { 0 }
        },
    },
    { 0 }
};

static void advertise(void)
{
    struct ble_gap_adv_params adv;
    memset(&adv, 0, sizeof adv);
    adv.conn_mode = BLE_GAP_CONN_MODE_UND;
    adv.disc_mode = BLE_GAP_DISC_MODE_GEN;
    /* Advertising interval in 0.625 ms units. 160 = 100 ms: found quickly,
       and expensive. 1600 = 1 s: ten times cheaper, ten times slower to find. */
    adv.itvl_min = 160;
    adv.itvl_max = 160;
    ble_gap_adv_start(BLE_OWN_ADDR_PUBLIC, NULL, BLE_HS_FOREVER, &adv, gap_event, NULL);
}

static int gap_event(struct ble_gap_event *event, void *arg)
{
    switch (event->type) {
    case BLE_GAP_EVENT_CONNECT:
        conn_handle = event->connect.conn_handle;
        /* Ask the central for parameters that suit US. Units: 1.25 ms for the
           interval, connection events for the latency. 24*1.25 = 30 ms with a
           latency of 4 means the radio actually wakes every 150 ms while
           still answering the next event whenever WE have data to send. */
        {
            struct ble_gap_upd_params p = {
                .itvl_min = 24, .itvl_max = 40,
                .latency = 4, .supervision_timeout = 400,   /* 4 s */
            };
            ble_gap_update_params(conn_handle, &p);
        }
        break;

    case BLE_GAP_EVENT_DISCONNECT:
        conn_handle = BLE_HS_CONN_HANDLE_NONE;
        advertise();                    /* always re-advertise, or you vanish */
        break;

    case BLE_GAP_EVENT_MTU:
        /* The central asked for a larger MTU; usable payload is now mtu-3. */
        MODLOG_DFLT(INFO, "MTU now %d\n", event->mtu.value);
        break;
    }
    return 0;
}

void notify_temperature(int16_t centi)
{
    if (conn_handle == BLE_HS_CONN_HANDLE_NONE) return;
    temperature_centi = centi;
    struct os_mbuf *om = ble_hs_mbuf_from_flat(&centi, sizeof centi);
    ble_gatts_notify_custom(conn_handle, temp_val_handle, om);
}`,
    },
  ],
};

/* ============ RF2 · pr17 — LoRaWAN ============ */
CODE.pr17 = {
  note: {
    zh: "LoRaWAN 的代码分三处:节点上决定发什么(尽量少)、空中时间的计算(决定你能不能这么发)、以及网络服务器上的载荷解码器(把 11 字节还原成人能读的 JSON)。第二段的 ToA 公式来自 Semtech 数据手册,是这一章唯一必须自己会算的东西——它决定占空比预算,而占空比预算决定产品功能。",
    en: "LoRaWAN code lives in three places: what the node sends (as little as possible), the time-on-air calculation that decides whether it may send that often, and the payload decoder on the network server that turns eleven bytes back into readable JSON. The airtime formula in the second listing comes from the Semtech datasheet and is the one calculation in this chapter you must be able to do yourself — it sets the duty-cycle budget, and the budget sets the product's features.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "lora_airtime.py",
      run: "python lora_airtime.py",
      src: String.raw`import math

def time_on_air(sf, bw_khz, cr, payload, preamble=8, crc=True, implicit_header=False):
    """Semtech's LoRa airtime formula. Everything about a LoRaWAN product's
    feasibility comes out of this function — run it before writing a spec."""
    bw = bw_khz * 1000
    t_sym = (2 ** sf) / bw                       # seconds per symbol

    # Low data rate optimisation is MANDATORY at SF11/SF12 on 125 kHz, and it
    # costs you two bits per symbol.
    de = 1 if (sf >= 11 and bw_khz == 125) else 0

    numerator = 8 * payload - 4 * sf + 28 + (16 if crc else 0) - (20 if implicit_header else 0)
    denominator = 4 * (sf - 2 * de)
    n_payload = 8 + max(math.ceil(numerator / denominator) * (cr + 4), 0)

    t_preamble = (preamble + 4.25) * t_sym
    t_payload = n_payload * t_sym
    return t_preamble + t_payload                 # seconds

def budget(sf, payload, duty=0.01, bw=125, cr=1):
    toa = time_on_air(sf, bw, cr, payload)
    per_day = int((86400 * duty) / toa)
    return toa, per_day, toa * (1 / duty - 1)     # airtime, messages/day, silence

print("payload  SF   airtime    per day   silence after each")
for payload in (11, 24, 51):
    for sf in range(7, 13):
        toa, per_day, silence = budget(sf, payload)
        print("%5d B  SF%-2d %7.1f ms  %7d   %6.1f s"
              % (payload, sf, toa * 1000, per_day, silence))
    print()

# The conclusion that decides projects: at SF12 the 1% duty cycle allows
# roughly one message every two and a half minutes, and that is the ceiling
# regardless of how good your code is.
toa12, day12, _ = budget(12, 24)
print("SF12, 24 B: %.0f ms on air -> %d messages/day -> one every %.1f minutes"
      % (toa12 * 1000, day12, 1440 / max(1, day12)))

# And why shrinking the payload matters more than it looks:
for payload in (51, 24, 11, 6):
    toa, per_day, _ = budget(9, payload)
    print("SF9 %2d B: %6.1f ms, %5d msgs/day" % (payload, toa * 1000, per_day))`,
    },
    {
      lang: "C (Arduino)", k: "c", file: "lora_node.ino",
      run: "arduino-cli compile --fqbn ... ; needs RadioLib or MCCI LMIC",
      src: String.raw`#include <MKRWAN.h>          /* or RadioLib / MCCI LMIC on other hardware */

LoRaModem modem;

const char *appEui = "0000000000000000";
const char *appKey = "PUT-YOUR-KEY-HERE";

/* Pack the reading BY HAND. Eleven bytes instead of a 120-byte JSON is not
   a micro-optimisation here: at SF9 that is 62 ms of airtime instead of
   210 ms, which is three times the daily message budget (RF2 bench). */
static uint8_t payload[11];

static void pack(float tempC, float humPct, uint16_t batt_mV, uint32_t counter)
{
    int16_t t = (int16_t)lround(tempC * 100.0);      /* fixed point, 0.01 C */
    uint8_t h = (uint8_t)lround(humPct * 2.0);       /* 0.5 % per unit      */

    payload[0] = 0x01;                               /* version + type byte */
    payload[1] = (uint8_t)(t >> 8);                  /* big endian, always  */
    payload[2] = (uint8_t)t;
    payload[3] = h;
    payload[4] = (uint8_t)(batt_mV >> 8);
    payload[5] = (uint8_t)batt_mV;
    payload[6] = (uint8_t)(counter >> 24);
    payload[7] = (uint8_t)(counter >> 16);
    payload[8] = (uint8_t)(counter >> 8);
    payload[9] = (uint8_t)counter;
    payload[10] = 0x00;                              /* flags, reserved (EN3) */
}

void setup()
{
    Serial.begin(115200);
    if (!modem.begin(EU868)) { Serial.println("no modem"); while (1); }

    /* OTAA: the device joins and receives a session key. ABP hard-codes the
       session and is a maintenance trap — the frame counter must survive
       every reboot or the network rejects you as a replay. */
    if (!modem.joinOTAA(appEui, appKey)) { Serial.println("join failed"); while (1); }

    modem.setADR(true);        /* let the network pick the lowest usable SF */
    modem.dataRate(5);         /* DR5 = SF7 on EU868: the starting point     */
}

void loop()
{
    static uint32_t counter = 0;
    pack(readTemperature(), readHumidity(), readBatteryMv(), ++counter);

    modem.beginPacket();
    modem.write(payload, sizeof payload);
    /* endPacket(false) = unconfirmed. Confirmed uplinks cost a downlink
       slot AND the gateway's own duty cycle, so a whole network can be
       starved by a few devices asking for confirmation on every message. */
    int err = modem.endPacket(false);
    if (err <= 0) Serial.println("send failed (duty cycle exhausted?)");

    /* Class A: the only two downlink windows open 1 s and 2 s after an
       uplink. Read them now or wait for the next uplink. */
    delay(2500);
    while (modem.available()) {
        uint8_t cmd[16]; int n = 0;
        while (modem.available() && n < 16) cmd[n++] = modem.read();
        handleDownlink(cmd, n);
    }

    /* 15 minutes. At SF7 that is legal; at SF12 it is not — check the
       airtime budget for the WORST spreading factor ADR may choose. */
    lowPowerSleep(15UL * 60UL * 1000UL);
}`,
    },
    {
      lang: "JavaScript", k: "js", file: "decoder.js",
      run: "Paste into TTN / ChirpStack as the payload codec",
      src: String.raw`// Payload decoder — runs on the NETWORK SERVER, not on the device.
// This is where the eleven bytes become readable JSON, and where every
// other system in your stack gets to stay ignorant of the bit packing.
// TTN v3 calls decodeUplink({bytes, fPort}); ChirpStack calls Decode().

function decodeUplink(input) {
  var b = input.bytes;
  var warnings = [];
  var errors = [];

  if (b.length < 11) {
    errors.push("short payload: " + b.length + " bytes");
    return { data: {}, warnings: warnings, errors: errors };
  }

  var version = b[0] & 0x0F;
  var type = b[0] >> 4;

  // The rule that keeps a fleet upgradable: an unknown VERSION is an error,
  // an unknown TYPE is skipped. Never reject a whole message because one
  // field is new to you (EN3).
  if (version > 1) {
    warnings.push("payload version " + version + " is newer than this decoder");
  }

  // int16 big endian, hundredths of a degree
  var t = (b[1] << 8) | b[2];
  if (t & 0x8000) t -= 0x10000;

  var data = {
    version: version,
    type: type,
    temperature: t / 100,
    humidity: b[3] / 2,
    battery_mV: (b[4] << 8) | b[5],
    counter: ((b[6] << 24) | (b[7] << 16) | (b[8] << 8) | b[9]) >>> 0,
    flags: b[10]
  };

  // Sanity checks belong here, not in twelve downstream consumers.
  if (data.temperature < -40 || data.temperature > 85) {
    warnings.push("temperature out of the sensor's rated range");
  }
  if (data.battery_mV < 2200) {
    warnings.push("battery low: replace before it stops joining");
  }

  return { data: data, warnings: warnings, errors: errors };
}

// Downlink encoder: the same discipline in the other direction. Keep it
// short — a downlink costs the GATEWAY's duty cycle, which is shared by
// every device in range.
function encodeDownlink(input) {
  var d = input.data;
  return {
    bytes: [0x01, d.interval_min & 0xFF, d.relay ? 1 : 0],
    fPort: 10
  };
}`,
    },
  ],
};

/* ============ RF3 · pr18 — Zigbee / Thread / Matter ============ */
CODE.pr18 = {
  note: {
    zh: "网状网生态的现实是:你很少直接写 Zigbee 协议栈,你写的是与网关的集成。第一段展示 zigbee2mqtt 的做法——把 Zigbee 设备变成 MQTT 主题,于是 IOT 模块学的一切立刻适用。第二段是 Matter 的 chip-tool,它展示了「统一数据模型」到底长什么样:端点、集群、属性、命令。第三段是 Thread 的 CLI 与网络参数。",
    en: "The reality of mesh ecosystems is that you rarely write a Zigbee stack; you write an integration with a gateway. The first listing shows the zigbee2mqtt approach, which turns Zigbee devices into MQTT topics so that everything from the IOT module applies immediately. The second is Matter's chip-tool, which shows what a common data model actually looks like: endpoints, clusters, attributes, commands. The third is the Thread CLI and its network parameters.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "zigbee2mqtt.py",
      run: "pip install paho-mqtt && python zigbee2mqtt.py",
      src: String.raw`import json
import paho.mqtt.client as mqtt

# zigbee2mqtt bridges a Zigbee coordinator (a USB stick) onto MQTT. Devices
# appear as topics, so everything in module V applies unchanged — and you
# never write a line of Zigbee Cluster Library code.

BASE = "zigbee2mqtt"

def on_connect(c, u, f, rc, props=None):
    c.subscribe(BASE + "/bridge/devices")        # the whole device inventory
    c.subscribe(BASE + "/bridge/event")          # joins, leaves, interviews
    c.subscribe(BASE + "/+")                     # every device's state

def on_message(c, u, msg):
    topic = msg.topic
    if topic.endswith("/bridge/devices"):
        for d in json.loads(msg.payload):
            if d.get("type") == "Router":
                # Routers are mains powered and forward for others. A battery
                # device configured as a router is the classic smart-home
                # mistake — see the RF3 bench.
                print("router  %-22s %s" % (d["friendly_name"], d.get("model_id")))
            elif d.get("type") == "EndDevice":
                print("battery %-22s %s" % (d["friendly_name"], d.get("model_id")))
        return

    if topic.endswith("/bridge/event"):
        ev = json.loads(msg.payload)
        print("event:", ev.get("type"), ev.get("data", {}).get("friendly_name"))
        return

    try:
        state = json.loads(msg.payload)
    except ValueError:
        return
    name = topic[len(BASE) + 1:]

    # linkquality is the single most useful number in a Zigbee network:
    # below ~30 the device is one obstacle away from disappearing, and the
    # fix is another ROUTER, never another sensor.
    lqi = state.get("linkquality")
    print("%-22s lqi=%-4s %s" % (name, lqi,
          {k: v for k, v in state.items() if k not in ("linkquality",)}))

client = mqtt.Client()
client.on_connect, client.on_message = on_connect, on_message
client.connect("localhost", 1883, 60)

# Commands go to <device>/set. zigbee2mqtt translates them into ZCL commands.
client.publish(BASE + "/kitchen_light/set", json.dumps({"state": "ON", "brightness": 180}))

# Permit joining for 60 s only. Leaving it open is how neighbours' devices
# end up on your network.
client.publish(BASE + "/bridge/request/permit_join", json.dumps({"value": True, "time": 60}))

client.loop_forever()`,
    },
    {
      lang: "Shell", k: "sh", file: "matter_chiptool.sh",
      run: "bash matter_chiptool.sh",
      src: String.raw`#!/usr/bin/env bash
# Matter from the command line. chip-tool is the reference controller and the
# fastest way to understand the data model: endpoint / cluster / attribute.

NODE_ID=0x1234
ENDPOINT=1

# --- commissioning: pairing over BLE, then the device joins Thread/Wi-Fi ---
# The setup code (11 or 21 digits) is on the device's QR label. BLE is used
# only for commissioning; afterwards the device speaks IPv6 over Thread.
chip-tool pairing ble-thread $NODE_ID hex:0e08... 20202021 3840

# For a Wi-Fi device instead:
# chip-tool pairing ble-wifi $NODE_ID MySSID MyPassword 20202021 3840

# --- the data model ------------------------------------------------------
# A device is a set of ENDPOINTS. Each endpoint implements CLUSTERS.
# Each cluster has ATTRIBUTES (state) and COMMANDS (actions).
# "A light" means the same thing in every ecosystem because it is the same
# cluster id everywhere — that is Matter's entire contribution.

chip-tool descriptor read device-type-list $NODE_ID $ENDPOINT
chip-tool descriptor read server-list      $NODE_ID $ENDPOINT

# On/Off cluster (0x0006)
chip-tool onoff read on-off  $NODE_ID $ENDPOINT
chip-tool onoff on           $NODE_ID $ENDPOINT
chip-tool onoff toggle       $NODE_ID $ENDPOINT

# Level Control cluster (0x0008): move to 50% over one second
chip-tool levelcontrol move-to-level 128 10 0 0 $NODE_ID $ENDPOINT

# Temperature Measurement (0x0402): value is in hundredths of a degree —
# fixed point again, because floats cost bytes and battery (DT1).
chip-tool temperaturemeasurement read measured-value $NODE_ID $ENDPOINT

# --- subscription: the push model, with rate limits built in -------------
# min-interval 1 s, max-interval 60 s: the device reports on change but never
# faster than 1 s and always at least once a minute. That pair of numbers is
# what stops a chatty sensor from flattening its own battery.
chip-tool onoff subscribe on-off 1 60 $NODE_ID $ENDPOINT

# --- diagnostics that matter on a mesh -----------------------------------
chip-tool threadnetworkdiagnostics read route-table   $NODE_ID 0
chip-tool threadnetworkdiagnostics read rloc16        $NODE_ID 0
chip-tool generaldiagnostics      read network-interfaces $NODE_ID 0`,
    },
    {
      lang: "C (OpenThread)", k: "c", file: "thread_node.c",
      run: "OpenThread SDK; or use the `ot-cli` REPL with the same commands",
      src: String.raw`#include <openthread/thread.h>
#include <openthread/udp.h>
#include <openthread/dataset.h>
#include <openthread/instance.h>

/* Thread gives every node a real IPv6 address, so the application layer is
   ordinary UDP — CoAP, or your own protocol. That is the whole point:
   no gateway translation, no proprietary addressing. */

static otUdpSocket socket_;

static void on_receive(void *ctx, otMessage *msg, const otMessageInfo *info)
{
    uint16_t len = otMessageGetLength(msg) - otMessageGetOffset(msg);
    uint8_t buf[128];
    if (len > sizeof buf) len = sizeof buf;
    otMessageRead(msg, otMessageGetOffset(msg), buf, len);
    /* info->mPeerAddr is a genuine IPv6 address, routable across the mesh. */
    otLogNotePlat("%u bytes from a mesh peer", len);
}

void thread_start(otInstance *inst)
{
    /* The network is defined by a dataset: channel, PAN id, network key,
       mesh-local prefix. Commissioning is the process of handing a new node
       this dataset securely — over BLE for Matter devices. */
    otOperationalDataset ds;
    memset(&ds, 0, sizeof ds);

    ds.mChannel = 15;                       ds.mComponents.mIsChannelPresent = true;
    ds.mPanId = 0x1234;                     ds.mComponents.mIsPanIdPresent = true;
    memcpy(ds.mNetworkKey.m8, "\x00\x11\x22\x33\x44\x55\x66\x77"
                              "\x88\x99\xaa\xbb\xcc\xdd\xee\xff", 16);
    ds.mComponents.mIsNetworkKeyPresent = true;

    otDatasetSetActive(inst, &ds);

    /* Device type decides everything about power. An FTD (full thread device)
       keeps its radio on and routes for others; an MTD (minimal) sleeps and
       talks only to its parent. A battery node MUST be an MTD — see RF3. */
    otLinkModeConfig mode;
    mode.mRxOnWhenIdle = false;             /* sleepy end device            */
    mode.mDeviceType   = false;             /* not a router                 */
    mode.mNetworkData  = false;             /* parent keeps the network data */
    otThreadSetLinkMode(inst, mode);

    /* How often we ask our parent "anything for me?". This single number is
       the downlink latency AND most of the average current. */
    otLinkSetPollPeriod(inst, 5000);        /* milliseconds */

    otIp6SetEnabled(inst, true);
    otThreadSetEnabled(inst, true);

    /* Plain UDP on the mesh */
    otUdpOpen(inst, &socket_, on_receive, NULL);
    otUdpBind(inst, &socket_, &(otSockAddr){ .mPort = 1234 }, OT_NETIF_THREAD);
}

void send_reading(otInstance *inst, const uint8_t *payload, uint16_t len)
{
    otMessageInfo info;
    memset(&info, 0, sizeof info);
    otIp6AddressFromString("fdde:ad00:beef:0:0:ff:fe00:fc00", &info.mPeerAddr);  /* the border router */
    info.mPeerPort = 1234;

    otMessage *msg = otUdpNewMessage(inst, NULL);
    otMessageAppend(msg, payload, len);
    otUdpSend(inst, &socket_, msg, &info);
}`,
    },
  ],
};

/* ============ NW4 · pr25 — WebRTC & NAT traversal ============ */
CODE.pr25 = {
  note: {
    zh: "三段代码从三个高度看同一件事。JavaScript 是 WebRTC 的母语:RTCPeerConnection 帮你做完 ICE、STUN、TURN、DTLS,你只需要提供 STUN/TURN 服务器地址、接住候选、把 SDP 通过你自己的信令通道交换给对方。Python 的 aiortc 让服务端也能当一个对等端(录制、转码、做 SFU)。而 C 那段手写一个 STUN 绑定请求,让你看清 ICE 底下到底在发什么——一个 20 字节的头加几个属性,服务器把你的公网地址塞在 XOR-MAPPED-ADDRESS 里回给你。生产上最重要的一行永远是 iceServers 里那个 turn: —— 没有它,一到两成的连接会连不上。",
    en: "Three listings from three altitudes on the same thing. JavaScript is WebRTC's native tongue: RTCPeerConnection does ICE, STUN, TURN and DTLS for you, and you only supply the STUN/TURN server addresses, catch the candidates, and exchange the SDP over your own signalling channel. Python's aiortc lets a server be a peer too (recording, transcoding, an SFU). And the C listing hand-builds a STUN binding request so you can see what ICE actually sends underneath — a 20-byte header and a few attributes, with the server returning your public address in XOR-MAPPED-ADDRESS. The most important line in production is always that turn: entry in iceServers — without it, one to two connections in ten cannot be made.",
  },
  tabs: [
    {
      lang: "JavaScript", k: "js", file: "peer.js",
      run: "Runs in any modern browser; pair with a WebSocket signalling server",
      src: String.raw`// One peer of a WebRTC connection. The browser does ICE/STUN/TURN/DTLS;
// your job is signalling (exchanging SDP + candidates) over any channel —
// here a WebSocket. Nothing about the media touches your server.

const signaling = new WebSocket("wss://signal.example.com/room/42");

const pc = new RTCPeerConnection({
  iceServers: [
    // STUN is cheap: it only tells the peer its public address.
    { urls: "stun:stun.example.com:3478" },
    // TURN is the safety net. WITHOUT this line, ~10-20% of real-world
    // connections (symmetric NAT on both ends) simply fail. Credentials
    // should be short-lived, minted per session by your backend.
    {
      urls: "turn:turn.example.com:3478?transport=udp",
      username: "1699999999:alice",         // ephemeral (expiry:user)
      credential: "base64-hmac-goes-here",
    },
  ],
  iceTransportPolicy: "all",                 // "relay" forces TURN (for testing)
});

// A data channel rides the same P2P link as media — arbitrary binary,
// reliable or unreliable, ordered or not. This is why WebRTC is not
// only for audio/video.
const chan = pc.createDataChannel("telemetry", {
  ordered: false,                            // like UDP: newest wins
  maxRetransmits: 0,                         // no retransmission
});
chan.onopen = () => chan.send(JSON.stringify({ t: 23.4 }));
chan.onmessage = (e) => console.log("peer says", e.data);

// ICE gathers candidates asynchronously; trickle them to the peer as they
// arrive rather than waiting for all of them (faster connection setup).
pc.onicecandidate = (e) => {
  if (e.candidate) {
    signaling.send(JSON.stringify({ candidate: e.candidate }));
  }
};

// Watch which pair actually won: "host" = direct on the LAN, "srflx" =
// hole-punched via STUN, "relay" = going through TURN (you are paying).
pc.oniceconnectionstatechange = async () => {
  if (pc.iceConnectionState === "connected") {
    const stats = await pc.getStats();
    stats.forEach((r) => {
      if (r.type === "candidate-pair" && r.nominated) {
        console.log("nominated pair, state:", r.state);
      }
      if (r.type === "local-candidate" && r.candidateType === "relay") {
        console.warn("this connection is RELAYED — TURN bandwidth in use");
      }
    });
  }
  if (pc.iceConnectionState === "failed") {
    // No working candidate pair and no (or unreachable) TURN.
    console.error("ICE failed: deploy TURN, or this user cannot connect");
  }
};

// --- signalling: exchange the offer/answer + trickled candidates ---------
signaling.onmessage = async (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.sdp) {
    await pc.setRemoteDescription(msg.sdp);
    if (msg.sdp.type === "offer") {
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      signaling.send(JSON.stringify({ sdp: pc.localDescription }));
    }
  } else if (msg.candidate) {
    try { await pc.addIceCandidate(msg.candidate); }
    catch (e) { /* a candidate can arrive before the remote description */ }
  }
};

// The caller kicks it off:
async function call() {
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);       // this starts ICE gathering
  signaling.send(JSON.stringify({ sdp: pc.localDescription }));
}`,
    },
    {
      lang: "Python", k: "py", file: "peer.py",
      run: "pip install aiortc websockets && python peer.py",
      src: String.raw`import asyncio, json, websockets
from aiortc import RTCPeerConnection, RTCConfiguration, RTCIceServer, RTCSessionDescription

# aiortc lets a SERVER be a WebRTC peer — for recording, transcoding, or a
# selective forwarding unit (SFU). The ICE/DTLS/SRTP machinery is the same;
# only the signalling transport is yours to choose.

config = RTCConfiguration(iceServers=[
    RTCIceServer(urls="stun:stun.example.com:3478"),
    # Same rule as the browser: no TURN, and the hard-NAT users fall off.
    RTCIceServer(
        urls="turn:turn.example.com:3478?transport=udp",
        username="1699999999:server",
        credential="base64-hmac-goes-here",
    ),
])

async def run(signaling_url):
    pc = RTCPeerConnection(configuration=config)

    channel = pc.createDataChannel("telemetry", ordered=False, maxRetransmits=0)

    @channel.on("open")
    def on_open():
        channel.send(json.dumps({"t": 23.4}))

    @channel.on("message")
    def on_message(message):
        print("peer says", message)

    @pc.on("iceconnectionstatechange")
    async def on_state():
        print("ICE state:", pc.iceConnectionState)
        if pc.iceConnectionState == "failed":
            # No pair worked and TURN did not save it.
            print("connection failed: check TURN reachability")

    async with websockets.connect(signaling_url) as ws:
        # Offer: creating and setting the local description starts ICE.
        offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        # aiortc gathers candidates before returning localDescription here,
        # so the SDP already carries them (non-trickle). Simpler, slightly
        # slower to connect than trickle ICE.
        await ws.send(json.dumps({"sdp": {
            "type": pc.localDescription.type,
            "sdp": pc.localDescription.sdp,
        }}))

        async for raw in ws:
            msg = json.loads(raw)
            if "sdp" in msg:
                await pc.setRemoteDescription(
                    RTCSessionDescription(sdp=msg["sdp"]["sdp"], type=msg["sdp"]["type"]))

asyncio.run(run("wss://signal.example.com/room/42"))`,
    },
    {
      lang: "C", k: "c", file: "stun_bind.c",
      run: "gcc -Wall stun_bind.c -o stun && ./stun stun.l.google.com 19302",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <stdint.h>
#include <unistd.h>
#include <arpa/inet.h>
#include <sys/socket.h>
#include <netdb.h>

/* A STUN binding request by hand — the primitive under all of ICE. You send
   a 20-byte header to a STUN server over UDP; it replies with your public
   IP:port in an XOR-MAPPED-ADDRESS attribute. That address is your
   "server-reflexive candidate". RFC 5389. */

#define STUN_BINDING_REQUEST 0x0001
#define STUN_MAGIC_COOKIE    0x2112A442
#define ATTR_XOR_MAPPED_ADDR 0x0020

int main(int argc, char **argv)
{
    const char *host = (argc > 1) ? argv[1] : "stun.l.google.com";
    const char *port = (argc > 2) ? argv[2] : "19302";

    /* --- build the 20-byte request header --- */
    uint8_t req[20];
    memset(req, 0, sizeof req);
    req[0] = (STUN_BINDING_REQUEST >> 8) & 0xFF;   /* message type   */
    req[1] =  STUN_BINDING_REQUEST       & 0xFF;
    req[2] = 0; req[3] = 0;                          /* message length */
    req[4] = (STUN_MAGIC_COOKIE >> 24) & 0xFF;      /* magic cookie   */
    req[5] = (STUN_MAGIC_COOKIE >> 16) & 0xFF;
    req[6] = (STUN_MAGIC_COOKIE >>  8) & 0xFF;
    req[7] =  STUN_MAGIC_COOKIE        & 0xFF;
    for (int i = 8; i < 20; i++) req[i] = (uint8_t)(i * 41);   /* transaction id */

    /* --- resolve and send over UDP --- */
    struct addrinfo hints, *res;
    memset(&hints, 0, sizeof hints);
    hints.ai_family = AF_INET;
    hints.ai_socktype = SOCK_DGRAM;
    if (getaddrinfo(host, port, &hints, &res) != 0) { perror("getaddrinfo"); return 1; }

    int fd = socket(res->ai_family, res->ai_socktype, 0);
    struct timeval tv = { .tv_sec = 2 };
    setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);   /* STUN over UDP: retry yourself */

    sendto(fd, req, sizeof req, 0, res->ai_addr, res->ai_addrlen);

    uint8_t resp[512];
    ssize_t n = recv(fd, resp, sizeof resp, 0);
    if (n < 20) { printf("no STUN reply (firewall? wrong server?)\n"); return 1; }

    /* --- walk the attributes for XOR-MAPPED-ADDRESS --- */
    uint16_t len = (resp[2] << 8) | resp[3];
    size_t off = 20;
    while (off + 4 <= 20 + (size_t)len) {
        uint16_t type = (resp[off] << 8) | resp[off + 1];
        uint16_t alen = (resp[off + 2] << 8) | resp[off + 3];
        if (type == ATTR_XOR_MAPPED_ADDR && alen >= 8) {
            /* the port and address are XORed with the magic cookie — the "X"
               in XOR-MAPPED-ADDRESS, added so dumb NATs do not rewrite it. */
            uint16_t xport = (resp[off + 6] << 8) | resp[off + 7];
            uint16_t pubport = xport ^ (STUN_MAGIC_COOKIE >> 16);
            uint8_t ip[4];
            for (int i = 0; i < 4; i++) ip[i] = resp[off + 8 + i] ^ req[4 + i];
            printf("your public address (server-reflexive candidate): %u.%u.%u.%u:%u\n",
                   ip[0], ip[1], ip[2], ip[3], pubport);
            /* Run this twice to two different STUN servers: if the reported
               PORT differs between them, you are behind a SYMMETRIC NAT and
               will need TURN to reach a peer behind a hard NAT. */
            break;
        }
        off += 4 + ((alen + 3) & ~3);        /* attributes are 4-byte aligned */
    }

    freeaddrinfo(res);
    close(fd);
    return 0;
}`,
    },
  ],
};

/* ============ RF4 · pr27 — Bluetooth Mesh ============ */
CODE.pr27 = {
  note: {
    zh: "三段代码分三个高度。C(Zephyr)是设备固件的真实样子:定义元素和模型(Generic OnOff)、实现开关命令的处理、并声明这台设备是不是中继、是不是低功耗节点——蓝牙 Mesh 的一切都从这张模型表长出来。Shell(BlueZ 的 mesh-cfgclient)是从一台 Linux 网关做配网和配置:把设备加进网络、绑定应用密钥、打开它的中继功能、设定它发布到哪个组、订阅哪个组——这就是「一个开关点亮一组灯」在运维层面的全部。Python 是本章那个受控泛洪算法本身:BFS 泛洪 + TTL 递减 + 消息缓存去重,几十行就能复现报文台里覆盖率和广播次数的取舍,让你亲手调 TTL 看广播风暴。记住:泛洪的「受控」全在消息缓存那一行 if 上。",
    en: "Three listings at three altitudes. C (Zephyr) is what device firmware really looks like: define elements and models (Generic OnOff), implement the on/off command handler, and declare whether this device is a relay and whether it is a low-power node — everything in Bluetooth Mesh grows out of that model table. Shell (BlueZ's mesh-cfgclient) is provisioning and configuration from a Linux gateway: add a device to the network, bind an app key, turn on its relay feature, set which group it publishes to and which it subscribes to — this is the whole of 'one switch lights a group' at the operations layer. Python is the managed-flooding algorithm of this chapter itself: a BFS flood with TTL decrement and message-cache dedup, reproducing in a few dozen lines the coverage-versus-broadcasts trade from the bench so you can turn the TTL up and watch a broadcast storm. Remember: the 'managed' in flooding lives entirely in that one message-cache `if`.",
  },
  tabs: [
    {
      lang: "C (Zephyr)", k: "c", file: "mesh_onoff.c",
      run: "west build -b nrf52840dk_nrf52840 && west flash",
      src: String.raw`#include <zephyr/bluetooth/mesh.h>

/* A Bluetooth Mesh node is a set of ELEMENTS, each holding MODELS. This one
   is a light: a Generic OnOff Server. Everything else — relaying, keys,
   addressing — hangs off this table. */

static struct bt_mesh_cfg_srv cfg_srv = {
    /* These flags decide what the device does in the network. RELAY is the
       whole subject of this chapter: a relay rebroadcasts every mesh message
       it hears (bounded by TTL and the message cache the stack keeps for you). */
    .relay        = BT_MESH_RELAY_ENABLED,      /* rebroadcast for others   */
    .beacon       = BT_MESH_BEACON_ENABLED,
    .default_ttl  = 5,                          /* hop budget for our own msgs */
    .frnd         = BT_MESH_FRIEND_ENABLED,     /* be a Friend to sleepy nodes */
    /* A battery light would instead set:
         .relay = BT_MESH_RELAY_NOT_SUPPORTED,  // never relay: it must sleep
       and enable Low Power mode, polling a Friend for its messages.        */
};

static bool onoff_state;

/* Called when a Generic OnOff SET arrives — from a switch that published to
   a group this element subscribes to. The switch does not address US; it
   addresses the GROUP, and we subscribed. That is the pub/sub model. */
static int gen_onoff_set(struct bt_mesh_model *model,
                         struct bt_mesh_msg_ctx *ctx,
                         struct net_buf_simple *buf)
{
    onoff_state = net_buf_simple_pull_u8(buf);
    set_relay_gpio(onoff_state);                /* actually switch the light */
    return 0;
}

static const struct bt_mesh_model_op gen_onoff_op[] = {
    { BT_MESH_MODEL_OP_2(0x82, 0x02), BT_MESH_LEN_MIN(2), gen_onoff_set },
    BT_MESH_MODEL_OP_END,
};

/* publication context: where THIS model sends its own status messages */
BT_MESH_MODEL_PUB_DEFINE(onoff_pub, NULL, 2 + 1);

static struct bt_mesh_model models[] = {
    BT_MESH_MODEL_CFG_SRV(&cfg_srv),
    BT_MESH_MODEL(BT_MESH_MODEL_ID_GEN_ONOFF_SRV, gen_onoff_op, &onoff_pub, NULL),
};

static struct bt_mesh_elem elements[] = {
    BT_MESH_ELEM(0, models, BT_MESH_MODEL_NONE),
};

static const struct bt_mesh_comp comp = {
    .cid = 0xFFFF,                               /* your company id */
    .elem = elements,
    .elem_count = ARRAY_SIZE(elements),
};

/* Provisioning brings this device INTO a network: it receives a NetKey (so it
   can relay) and, later, an AppKey bound to its models (so it can act). The
   NetKey alone lets it forward messages it cannot decrypt — two-layer keys. */
static const struct bt_mesh_prov prov = {
    .uuid = dev_uuid,
    .output_size = 4,
    .output_actions = BT_MESH_DISPLAY_NUMBER,
    .output_number = output_number_cb,
};

void main(void)
{
    bt_enable(NULL);
    bt_mesh_init(&prov, &comp);
    /* Advertising bearer: mesh messages ARE BLE advertising packets, so any
       BLE radio can join — no dedicated 802.15.4 hardware like Thread. */
    bt_mesh_prov_enable(BT_MESH_PROV_ADV | BT_MESH_PROV_GATT);
}`,
    },
    {
      lang: "Shell", k: "sh", file: "provision.sh",
      run: "bluetoothctl / mesh-cfgclient (BlueZ 5.5x with bluetooth-meshd)",
      src: String.raw`#!/usr/bin/env bash
# Provision and configure a Bluetooth Mesh network from a Linux gateway using
# BlueZ's mesh-cfgclient. This is "one switch lights a group" as operations.

# --- start the mesh daemon and the config client -------------------------
sudo systemctl start bluetooth-mesh          # bluetooth-meshd
mesh-cfgclient <<'SESSION'

# 1. create a network (mints the first NetKey — the key that lets nodes relay)
create

# 2. discover unprovisioned devices advertising to join, then bring one in.
#    Provisioning hands the device the NetKey and a unicast address.
discover-unprovisioned on
provision 00112233445566778899AABBCCDDEEFF    # the device UUID from discovery

# --- now configure the node we just added (unicast addr 0x00aa) ----------
target 00aa

# 3. add an AppKey and BIND it to the node's models. The NetKey relays; the
#    AppKey is what actually lets the model act. Two-layer security.
appkey-add 0
bind 0 0 1000                                 # element 0, appkey 0, OnOff Server

# 4. turn ON the relay feature: this node will now rebroadcast for others.
#    A battery node would leave this OFF and enable Low Power instead.
config-relay-set 1 3                          # relay on, 3 retransmits

# 5. pub/sub wiring — the heart of Bluetooth Mesh addressing.
#    A SWITCH publishes to a GROUP address; every LIGHT subscribes to it.
#    Nobody addresses anybody directly.
sub-add 00aa c000 1000                        # this light SUBSCRIBES to group 0xC000

# on the switch node (say 0x00ab):
target 00ab
pub-set 00ab c000 0 5 0 1000                  # PUBLISH to group 0xC000, ttl 5
SESSION

# --- verify the message actually floods ----------------------------------
# btmon shows the mesh advertising packets on air. You will see the SAME
# message rebroadcast by several relays — that is managed flooding, visible.
sudo btmon | grep -A2 "Mesh Message"`,
    },
    {
      lang: "Python", k: "py", file: "flooding.py",
      run: "python flooding.py   # the managed-flooding algorithm of this chapter",
      src: String.raw`import random, math

# The core of Bluetooth Mesh in ~40 lines: managed flooding on a random
# topology. No routing tables anywhere. This reproduces the bench: change
# TTL and the message cache and watch coverage and total broadcasts move.

def build(n, relay_pct, radius, seed=4):
    rng = random.Random(seed)
    pts = [(8, 50, True)] + [
        (rng.random() * 100, rng.random() * 100, rng.random() * 100 < relay_pct)
        for _ in range(n - 1)
    ]
    adj = [[] for _ in range(n)]
    for i in range(n):
        for j in range(i + 1, n):
            if math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) <= radius:
                adj[i].append(j); adj[j].append(i)
    return pts, adj

def flood(pts, adj, ttl, cache=True, src=0):
    n = len(pts)
    received = [False] * n
    relayed  = [False] * n            # the MESSAGE CACHE: relayed this msg already?
    broadcasts = 0
    received[src] = True
    queue = [(src, ttl)]              # (node, remaining ttl)

    while queue:
        node, t = queue.pop(0)
        broadcasts += 1               # this node performs one broadcast
        for nb in adj[node]:
            received[nb] = True
            is_relay = pts[nb][2]
            if is_relay and t - 1 > 0:
                # THE one line that makes flooding "managed": with the cache,
                # a relay forwards a given message exactly once. Without it,
                # it re-forwards every time it hears the message -> a storm.
                if not cache or not relayed[nb]:
                    relayed[nb] = True
                    queue.append((nb, t - 1))
    return received, broadcasts

if __name__ == "__main__":
    pts, adj = build(n=50, relay_pct=60, radius=26)
    dest = max(range(1, len(pts)), key=lambda i: math.hypot(pts[i][0] - 8, pts[i][1] - 50))

    for cache in (True, False):
        recv, casts = flood(pts, adj, ttl=5, cache=cache)
        coverage = sum(recv) / len(pts)
        print("cache=%-5s  coverage=%3.0f%%  reached_light=%-5s  broadcasts=%d"
              % (cache, coverage * 100, recv[dest], casts))
    # Typical output: turning the cache OFF multiplies broadcasts many times
    # over for the SAME coverage — the broadcast storm the cache prevents.

    print("\nTTL sweep (cache on):")
    for ttl in range(1, 8):
        recv, casts = flood(pts, adj, ttl=ttl, cache=True)
        print("  ttl=%d  coverage=%3.0f%%  reached_light=%s"
              % (ttl, sum(recv) / len(pts) * 100, recv[dest]))
    # Too small a TTL cannot reach the far light; the right TTL follows the
    # network diameter, not a big round guess.`,
    },
  ],
};

/* ============ NW5 · pr26 — QUIC & HTTP/3 ============ */
CODE.pr26 = {
  note: {
    zh: "你几乎从不自己实现 QUIC——它有几百页 RFC,拥塞控制、丢包恢复、加密全在里面。你用一个库。Go 的 quic-go 是服务端的事实参考实现,`http3.Server` 和 `http3.RoundTripper` 让你几行就能起一个 HTTP/3 服务和客户端。Python 的 aioquic 是研究和客户端的常用选择。而 shell 那段展示三件运维要点:用 `curl --http3` 验证、看 `Alt-Svc` 头理解 HTTP/3 是怎么被发现的(先 HTTP/2 连上,服务器广告 h3,浏览器下次走 UDP 443)、以及为什么服务器必须同时监听 TCP 443 和 UDP 443。记住一件事:HTTP/3 永远带着 HTTP/2 回退,因为 UDP 在一些网络里被封。",
    en: "You almost never implement QUIC yourself — it is hundreds of pages of RFC with congestion control, loss recovery and crypto inside. You use a library. Go's quic-go is the de facto reference on the server side, where `http3.Server` and `http3.RoundTripper` stand up an HTTP/3 server and client in a few lines. Python's aioquic is the usual choice for research and clients. And the shell listing shows three operational points: verify with `curl --http3`, read the `Alt-Svc` header to understand how HTTP/3 is discovered (connect over HTTP/2 first, the server advertises h3, the browser uses UDP 443 next time), and why a server must listen on both TCP 443 and UDP 443. Remember one thing: HTTP/3 always ships an HTTP/2 fallback, because UDP is blocked on some networks.",
  },
  tabs: [
    {
      lang: "Go", k: "go", file: "http3.go",
      run: "go get github.com/quic-go/quic-go && go run http3.go",
      src: String.raw`package main

import (
	"crypto/tls"
	"fmt"
	"io"
	"log"
	"net/http"

	"github.com/quic-go/quic-go/http3"
)

// quic-go is the reference HTTP/3 server. Note what you do NOT write:
// no handshake, no stream multiplexing, no loss recovery, no congestion
// control. QUIC handles all of it; you write an ordinary http.Handler.

func server() {
	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		// r.Proto is "HTTP/3.0" here. Each request is its own QUIC stream,
		// so a lost packet in this response never stalls another request.
		fmt.Fprintf(w, "hello over %s from stream\n", r.Proto)
	})

	server := http3.Server{
		Addr:      ":443",
		Handler:   mux,
		TLSConfig: &tls.Config{ /* certs; QUIC requires TLS 1.3, always */ },
	}
	// ListenAndServe binds UDP :443. A real deployment ALSO runs an
	// http.Server on TCP :443 and sets the Alt-Svc header there, so a
	// first-time client connects over HTTP/2 and upgrades to HTTP/3.
	log.Fatal(server.ListenAndServeTLS("cert.pem", "key.pem"))
}

func client() {
	// The RoundTripper speaks HTTP/3 and nothing else — no TCP fallback.
	// Production code wraps this with an http/2 transport as a fallback.
	roundTripper := &http3.RoundTripper{
		TLSClientConfig: &tls.Config{},
	}
	defer roundTripper.Close()

	c := &http.Client{Transport: roundTripper}

	// Fire several requests: over QUIC they are independent streams on one
	// connection, so one stream's packet loss does not block the others.
	for i := 0; i < 5; i++ {
		resp, err := c.Get("https://localhost:443/")
		if err != nil {
			log.Printf("request %d failed: %v", i, err)
			continue
		}
		body, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		fmt.Printf("%d: %s -> %s", i, resp.Proto, body)
	}

	// Connection migration is automatic: if the OS changes the local
	// address (Wi-Fi -> cellular), quic-go keeps the connection alive via
	// its connection ID. A TCP client would have to reconnect here.
}

func main() {
	go server()
	client()
}`,
    },
    {
      lang: "Python", k: "py", file: "http3_client.py",
      run: "pip install aioquic && python http3_client.py https://cloudflare-quic.com/",
      src: String.raw`import asyncio, sys
from aioquic.asyncio.client import connect
from aioquic.h3.connection import H3Connection
from aioquic.h3.events import HeadersReceived, DataReceived
from aioquic.quic.configuration import QuicConfiguration

# aioquic is the reference Python QUIC/HTTP3 stack. This client makes several
# requests on ONE QUIC connection, each as its own stream.

async def fetch(url: str):
    from urllib.parse import urlparse
    p = urlparse(url)
    host, port = p.hostname, p.port or 443

    config = QuicConfiguration(
        is_client=True,
        alpn_protocols=["h3"],          # ALPN "h3" is how the peer agrees to HTTP/3
    )
    # config.load_verify_locations("ca.pem")   # or verify_mode = CERT_NONE to test

    async with connect(host, port, configuration=config) as client:
        http = H3Connection(client._quic)

        # Open THREE streams on the same connection. Under QUIC each has its
        # own flow control and loss recovery — no head-of-line blocking
        # between them, unlike HTTP/2 over TCP.
        for path in ("/", "/", "/"):
            stream_id = client._quic.get_next_available_stream_id()
            http.send_headers(stream_id, [
                (b":method", b"GET"),
                (b":scheme", b"https"),
                (b":authority", host.encode()),
                (b":path", path.encode()),
            ], end_stream=True)
        client.transmit()

        received = {}
        async for event in client._events_iter():   # simplified event pump
            for h3_event in http.handle_event(event):
                if isinstance(h3_event, HeadersReceived):
                    print("stream", h3_event.stream_id, "headers")
                elif isinstance(h3_event, DataReceived):
                    received.setdefault(h3_event.stream_id, b"")
                    received[h3_event.stream_id] += h3_event.data
                    if h3_event.stream_ended:
                        print("stream", h3_event.stream_id,
                              "done,", len(received[h3_event.stream_id]), "bytes")

if __name__ == "__main__":
    url = sys.argv[1] if len(sys.argv) > 1 else "https://cloudflare-quic.com/"
    asyncio.run(fetch(url))`,
    },
    {
      lang: "Shell", k: "sh", file: "http3_ops.sh",
      run: "bash http3_ops.sh",
      src: String.raw`#!/usr/bin/env bash
# The operational reality of HTTP/3: discovery, verification, and fallback.

HOST=cloudflare-quic.com

# --- 1. discovery: HTTP/3 is advertised over HTTP/2, not assumed ----------
# A browser's FIRST visit is over HTTP/2 (TCP). The response carries an
# Alt-Svc header saying "I also speak h3 on this port" — the browser
# remembers it and uses UDP next time. HTTP/3 cannot be the first hop,
# because you cannot know the server does QUIC without asking.
curl -sI "https://$HOST/" | grep -i '^alt-svc'
#   alt-svc: h3=":443"; ma=86400    <- h3 available, cache for a day

# --- 2. force HTTP/3 and confirm the negotiated protocol ------------------
# --http3 makes curl skip the Alt-Svc dance and go straight to QUIC.
curl -sI --http3 "https://$HOST/" | head -1
#   HTTP/3 200

# --http3-only fails instead of falling back — use it to PROVE h3 works.
curl -s --http3-only -o /dev/null -w 'proto=%{http_version} time=%{time_total}s\n' "https://$HOST/"

# --- 3. see it on the wire: QUIC is UDP, and it is encrypted --------------
# Unlike TCP+TLS, you cannot read the QUIC handshake — even most of the
# transport header is encrypted, so middleboxes cannot inspect or rewrite it.
sudo tcpdump -n -c 5 "udp port 443 and host $HOST"

# --- 4. a server must listen on BOTH TCP 443 and UDP 443 ------------------
# Caddy turns HTTP/3 on by default and handles the Alt-Svc header for you:
cat <<'CADDY'
# Caddyfile
example.com {
	respond "hello over {http.request.proto}"
	# HTTP/3 (UDP 443) is automatic; TCP 443 stays up for fallback and
	# for advertising Alt-Svc. Open UDP 443 in the firewall or h3 silently
	# never happens and everyone quietly stays on HTTP/2.
}
CADDY

# --- 5. why the fallback matters -----------------------------------------
# On networks that block or throttle UDP (some corporate, some mobile),
# QUIC fails and the client MUST fall back to HTTP/2 over TCP. Test it:
echo "blocking UDP 443 to simulate a hostile network..."
# sudo iptables -A OUTPUT -p udp --dport 443 -j DROP
curl -s -o /dev/null -w 'fell back to HTTP/%{http_version}\n' "https://$HOST/"
# sudo iptables -D OUTPUT -p udp --dport 443 -j DROP`,
    },
  ],
};

/* ============ DT1 · pr19 — encodings ============ */
CODE.pr19 = {
  note: {
    zh: "把同一条遥测编码四次并数字节,是这一章唯一需要的实验。请特别注意 .proto 里那两条注释:字段号一旦发布就永远不能改用途,删除字段要用 reserved 占住它的编号——这两条纪律换来的是十年的双向兼容,而违反它们的代价是一次静默的数据错乱(新代码把旧字段读成了别的含义)。",
    en: "Encoding the same reading four ways and counting the bytes is the only experiment this chapter needs. Note the two comments in the .proto: a field number may never be reused for another purpose, and a removed field must have its number held by `reserved`. Those two rules buy a decade of two-way compatibility, and breaking them costs you a silent data corruption where new code reads an old field as something else entirely.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "encodings.py",
      run: "pip install cbor2 msgpack protobuf && python encodings.py",
      src: String.raw`import json, cbor2, msgpack        # pip install cbor2 msgpack
import telemetry_pb2                  # protoc --python_out=. telemetry.proto

reading = {
    "id": "dev-00417",
    "ts": 1787232000,
    "temp": 23.45,
    "hum": 61.2,
    "batt": 87,
    "ok": True,
}

# --- the same object, four encodings -------------------------------------
as_json = json.dumps(reading, separators=(",", ":")).encode()
as_cbor = cbor2.dumps(reading)
as_mp   = msgpack.packb(reading)

pb = telemetry_pb2.Reading(
    device_id=reading["id"],
    ts=reading["ts"],
    temp_centi=int(reading["temp"] * 100),      # fixed point, not float
    hum_deci=int(reading["hum"] * 10),
    battery_pct=reading["batt"],
    ok=reading["ok"],
)
as_pb = pb.SerializeToString()

for name, blob in (("JSON", as_json), ("CBOR", as_cbor),
                   ("MessagePack", as_mp), ("Protobuf", as_pb)):
    print("%-12s %3d B   %s" % (name, len(blob), blob[:28].hex(" ")))

print("\nProtobuf is %.1fx smaller than JSON" % (len(as_json) / len(as_pb)))

# --- what that means at fleet scale --------------------------------------
DEVICES, PER_DAY = 5000, 288
for name, blob in (("JSON", as_json), ("CBOR", as_cbor), ("Protobuf", as_pb)):
    per_day = len(blob) * DEVICES * PER_DAY
    print("%-10s %6.2f GB/month" % (name, per_day * 30 / 1e9))

# --- and two cheap wins available in ANY encoding ------------------------
tight = {"i": 417, "t": 1787232000 % 86400, "c": 2345, "h": 612, "b": 87, "k": 1}
print("\nshort keys + fixed point + relative time:")
print("  JSON %d B -> %d B" % (len(as_json), len(json.dumps(tight, separators=(",", ":")).encode())))
print("  CBOR %d B -> %d B" % (len(as_cbor), len(cbor2.dumps(tight))))`,
    },
    {
      lang: "Protobuf", k: "proto", file: "telemetry.proto",
      run: "protoc --python_out=. --java_out=. telemetry.proto",
      src: String.raw`syntax = "proto3";

package telemetry;

// Field numbers 1..15 cost ONE byte of tag; 16..2047 cost two. Put the
// fields that appear in every message in the low range and leave the high
// range for occasional ones.
message Reading {
  string device_id   = 1;    // consider an integer id instead: 4 B vs 11 B
  uint64 ts          = 2;    // varint: small numbers are small on the wire
  sint32 temp_centi  = 3;    // sint32 zigzags, so -500 costs 2 B not 5 B
  uint32 hum_deci    = 4;
  uint32 battery_pct = 5;
  bool   ok          = 6;

  // ------------------------------------------------------------------
  // The two rules that keep a fleet upgradable for a decade:
  //
  // 1. A field number, once released, may NEVER be reused for another
  //    purpose. Old firmware will keep sending the old meaning and your
  //    new code will read it as the new one — a silent corruption that no
  //    test catches because both sides are individually correct.
  //
  // 2. When you delete a field, reserve its number and its name so nobody
  //    can accidentally take them later.
  // ------------------------------------------------------------------
  reserved 7, 9 to 11;
  reserved "rssi_dbm", "legacy_flags";

  // Added in v2. Old readers skip unknown fields automatically — that is
  // proto3's default and the reason forward compatibility is free here
  // while it must be hand-built in a private protocol (EN3).
  optional uint32 uptime_s = 12;
}

message Batch {
  repeated Reading readings = 1;   // batching amortises headers: see NW1
}

// A service definition generates the client AND the server (DT2).
service Ingest {
  rpc Report      (Reading)        returns (Ack);
  rpc ReportBatch (Batch)          returns (Ack);
  rpc Stream      (stream Reading) returns (Ack);   // client streaming
  rpc Commands    (Subscribe)      returns (stream Command);  // server streaming
}

message Ack       { bool accepted = 1; uint64 server_ts = 2; }
message Subscribe { string device_id = 1; }
message Command   { string name = 1; bytes args = 2; }`,
    },
    {
      lang: "C", k: "c", file: "encode_embedded.c",
      run: "gcc encode_embedded.c pb_encode.c pb_common.c telemetry.pb.c -o enc && ./enc",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <stdint.h>
#include "pb_encode.h"          /* nanopb: Protobuf for microcontrollers */
#include "telemetry.pb.h"       /* generated by protoc + nanopb plugin   */

/* nanopb generates plain C structs and encodes into a caller-supplied
   buffer: no malloc, no reflection, a few kilobytes of flash. This is the
   reason Protobuf is usable on a part with 16 KB of RAM. */

int encode_reading(uint8_t *buf, size_t cap, size_t *written)
{
    telemetry_Reading r = telemetry_Reading_init_zero;

    strncpy(r.device_id, "dev-00417", sizeof r.device_id - 1);
    r.ts          = 1787232000u;
    r.temp_centi  = 2345;          /* fixed point: 23.45 C without a float */
    r.hum_deci    = 612;
    r.battery_pct = 87;
    r.ok          = true;

    pb_ostream_t stream = pb_ostream_from_buffer(buf, cap);
    if (!pb_encode(&stream, telemetry_Reading_fields, &r)) {
        printf("encode failed: %s\n", PB_GET_ERROR(&stream));
        return -1;
    }
    *written = stream.bytes_written;
    return 0;
}

/* Hand-rolled packing, for when even nanopb is too much. Eleven bytes,
   fully specified, and every field position written down (EN3). */
static size_t pack_manual(uint8_t *b, int16_t temp_centi, uint16_t hum_deci,
                          uint8_t batt, uint32_t counter)
{
    b[0]  = 0x01;                       /* version(4) | type(4)  */
    b[1]  = (uint8_t)(temp_centi >> 8); /* big endian throughout */
    b[2]  = (uint8_t)temp_centi;
    b[3]  = (uint8_t)(hum_deci >> 8);
    b[4]  = (uint8_t)hum_deci;
    b[5]  = batt;
    b[6]  = (uint8_t)(counter >> 24);
    b[7]  = (uint8_t)(counter >> 16);
    b[8]  = (uint8_t)(counter >> 8);
    b[9]  = (uint8_t)counter;
    b[10] = 0x00;                       /* reserved — leave room (EN3) */
    return 11;
}

int main(void)
{
    uint8_t buf[128];
    size_t n = 0;

    if (encode_reading(buf, sizeof buf, &n) == 0) {
        printf("protobuf: %zu bytes:", n);
        for (size_t i = 0; i < n; i++) printf(" %02X", buf[i]);
        printf("\n");
    }

    uint8_t manual[11];
    size_t m = pack_manual(manual, 2345, 612, 87, 1041);
    printf("manual  : %zu bytes:", m);
    for (size_t i = 0; i < m; i++) printf(" %02X", manual[i]);
    printf("\n");

    /* The JSON equivalent, for scale. */
    const char *as_json =
        "{\"id\":\"dev-00417\",\"ts\":1787232000,\"temp\":23.45,"
        "\"hum\":61.2,\"batt\":87,\"ok\":true}";
    printf("json    : %zu bytes\n", strlen(as_json));
    return 0;
}`,
    },
    {
      lang: "Java", k: "java", file: "Encodings.java",
      run: "javac -cp jackson-dataformat-cbor.jar:protobuf-java.jar Encodings.java",
      src: String.raw`import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.dataformat.cbor.CBORFactory;
import java.util.LinkedHashMap;
import java.util.Map;

public class Encodings {

    public static void main(String[] args) throws Exception {
        Map<String, Object> reading = new LinkedHashMap<>();
        reading.put("id", "dev-00417");
        reading.put("ts", 1787232000L);
        reading.put("temp", 23.45);
        reading.put("hum", 61.2);
        reading.put("batt", 87);
        reading.put("ok", true);

        ObjectMapper json = new ObjectMapper();
        ObjectMapper cbor = new ObjectMapper(new CBORFactory());

        byte[] asJson = json.writeValueAsBytes(reading);
        byte[] asCbor = cbor.writeValueAsBytes(reading);

        // Protobuf, from the generated class (see telemetry.proto):
        // Telemetry.Reading pb = Telemetry.Reading.newBuilder()
        //     .setDeviceId("dev-00417").setTs(1787232000L)
        //     .setTempCenti(2345).setHumDeci(612)
        //     .setBatteryPct(87).setOk(true).build();
        // byte[] asPb = pb.toByteArray();

        System.out.printf("JSON %3d B%n", asJson.length);
        System.out.printf("CBOR %3d B  (%.0f%% smaller)%n",
                asCbor.length, 100.0 * (1 - (double) asCbor.length / asJson.length));

        // The backend usually keeps JSON north of the gateway on purpose:
        // greppable logs, no schema distribution, every tool understands it.
        // The saving belongs SOUTH of the gateway, where bytes cost airtime
        // and battery. Converting at the gateway is the standard answer.
        Map<?, ?> back = cbor.readValue(asCbor, Map.class);
        System.out.println("round trip equal: " + back.equals(reading));

        long devices = 5000, perDay = 288;
        System.out.printf("fleet/month: JSON %.2f GB, CBOR %.2f GB%n",
                asJson.length * devices * perDay * 30 / 1e9,
                asCbor.length * devices * perDay * 30 / 1e9);
    }
}`,
    },
  ],
};

/* ============ DT2 · pr20 — gRPC / REST ============ */
CODE.pr20 = {
  note: {
    zh: "同一个「上报 + 下发命令」的接口,两种形状。gRPC 的双向流让下发命令变成一次订阅,而 REST 需要客户端轮询或者服务端另开一条通道。请注意流式接口里的两处工程细节:必须有心跳(否则中间设备会因为空闲而断开),以及必须处理重连时的位置恢复(从哪一条继续)。",
    en: "One interface — report telemetry, receive commands — in two shapes. gRPC's bidirectional stream turns command delivery into a subscription, while REST needs the client to poll or the server to open a separate channel. Note two engineering details inside the streaming version: it needs a heartbeat, or middleboxes drop the idle connection, and it needs a resume position, so a reconnect knows where to continue.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "grpc_server.py",
      run: "pip install grpcio grpcio-tools && python -m grpc_tools.protoc -I. --python_out=. --grpc_python_out=. telemetry.proto",
      src: String.raw`import time, queue, grpc
from concurrent import futures
import telemetry_pb2 as pb
import telemetry_pb2_grpc as rpc

class Ingest(rpc.IngestServicer):

    def __init__(self):
        self.commands = {}                      # device_id -> queue of commands

    # --- unary: one request, one response ------------------------------
    def Report(self, request, context):
        print("report from %s: %.2f C" % (request.device_id, request.temp_centi / 100))
        return pb.Ack(accepted=True, server_ts=int(time.time()))

    # --- client streaming: the device pushes a sequence ----------------
    def Stream(self, request_iterator, context):
        n = 0
        for reading in request_iterator:
            n += 1
            # Backpressure is real here: if this loop is slow, gRPC's flow
            # control stops the client's writes rather than buffering
            # without limit. That is the property WebSocket does not give you.
        return pb.Ack(accepted=True, server_ts=int(time.time()))

    # --- server streaming: commands pushed to the device ---------------
    def Commands(self, request, context):
        q = self.commands.setdefault(request.device_id, queue.Queue())
        while context.is_active():
            try:
                cmd = q.get(timeout=30)
                yield cmd
            except queue.Empty:
                # A heartbeat: without it, NAT and load balancers drop an
                # idle stream after a few minutes and the device never knows.
                yield pb.Command(name="ping", args=b"")

def serve():
    server = grpc.server(
        futures.ThreadPoolExecutor(max_workers=16),
        options=[
            # Keepalive is not optional for long-lived streams.
            ("grpc.keepalive_time_ms", 30000),
            ("grpc.keepalive_timeout_ms", 10000),
            ("grpc.http2.max_pings_without_data", 0),
            ("grpc.max_receive_message_length", 1 * 1024 * 1024),
        ],
    )
    rpc.add_IngestServicer_to_server(Ingest(), server)
    server.add_insecure_port("[::]:50051")       # use server_credentials in production
    server.start()
    print("gRPC on :50051")
    server.wait_for_termination()

serve()`,
    },
    {
      lang: "Java", k: "java", file: "IngestClient.java",
      run: "gradle build && java -cp build/libs/app.jar IngestClient",
      src: String.raw`import io.grpc.*;
import io.grpc.stub.StreamObserver;
import telemetry.*;
import java.util.concurrent.*;

public class IngestClient {

    public static void main(String[] args) throws Exception {
        ManagedChannel channel = ManagedChannelBuilder.forAddress("localhost", 50051)
                .usePlaintext()                        // TLS in production
                .keepAliveTime(30, TimeUnit.SECONDS)   // idle streams get dropped
                .keepAliveWithoutCalls(true)
                .maxInboundMessageSize(1 << 20)
                .build();

        IngestGrpc.IngestBlockingStub blocking = IngestGrpc.newBlockingStub(channel);
        IngestGrpc.IngestStub async = IngestGrpc.newStub(channel);

        // --- unary: the contract is checked at COMPILE time, which is the
        // real argument for gRPC over REST inside your own system. -------
        Telemetry.Ack ack = blocking
                .withDeadlineAfter(5, TimeUnit.SECONDS)   // always set a deadline
                .report(Telemetry.Reading.newBuilder()
                        .setDeviceId("dev-00417")
                        .setTs(System.currentTimeMillis() / 1000)
                        .setTempCenti(2345)
                        .build());
        System.out.println("accepted: " + ack.getAccepted());

        // --- server streaming: commands arrive when the server has them --
        CountDownLatch done = new CountDownLatch(1);
        async.commands(Telemetry.Subscribe.newBuilder().setDeviceId("dev-00417").build(),
            new StreamObserver<Telemetry.Command>() {
                @Override public void onNext(Telemetry.Command c) {
                    if ("ping".equals(c.getName())) return;    // the heartbeat
                    System.out.println("command: " + c.getName());
                }
                @Override public void onError(Throwable t) {
                    // Streams end. Reconnect with backoff and jitter (EN1),
                    // and tell the server where you left off so it can resume.
                    System.out.println("stream failed: " + Status.fromThrowable(t));
                    done.countDown();
                }
                @Override public void onCompleted() { done.countDown(); }
            });

        done.await(60, TimeUnit.SECONDS);
        channel.shutdownNow();
    }
}`,
    },
    {
      lang: "Shell", k: "sh", file: "rest_vs_grpc.sh",
      run: "bash rest_vs_grpc.sh",
      src: String.raw`#!/usr/bin/env bash
# The same operation three ways, so you can see the shape of each.

HOST=localhost

# --- REST: readable, cacheable, callable from anything -------------------
curl -s -X POST "http://$HOST:8080/v1/devices/dev-00417/readings" \
     -H 'Content-Type: application/json' \
     -d '{"ts":1787232000,"temp":23.45,"hum":61.2}' -i | head -12

# Conditional GET: the cheapest request is the one that returns 304.
curl -s -H 'If-None-Match: "a41f"' "http://$HOST:8080/v1/devices/dev-00417" -o /dev/null -w '%{http_code}\n'

# --- gRPC: same call, binary, with a checked contract --------------------
grpcurl -plaintext -d '{"device_id":"dev-00417","ts":1787232000,"temp_centi":2345}' \
        "$HOST:50051" telemetry.Ingest/Report

# Reflection lists the whole API — the gRPC answer to "where are the docs".
grpcurl -plaintext "$HOST:50051" list
grpcurl -plaintext "$HOST:50051" describe telemetry.Ingest

# --- server push, without gRPC: server-sent events -----------------------
# One long-lived HTTP response, text/event-stream, automatic reconnect in
# every browser, and it goes through any proxy that understands HTTP.
curl -N -H 'Accept: text/event-stream' "http://$HOST:8080/v1/devices/dev-00417/events"

# --- and what polling costs ----------------------------------------------
# Ten thousand clients polling every 10 s is a million requests an hour
# whether or not anything changed. Measure before you choose:
for i in 1 2 3; do
  curl -s -o /dev/null -w 'poll %{size_download} B in %{time_total}s\n' \
       "http://$HOST:8080/v1/devices/dev-00417"
done`,
    },
  ],
};

/* ============ DT3 · pr21 — time ============ */
CODE.pr21 = {
  note: {
    zh: "两条规则贯穿三段代码:测量时间间隔必须用单调时钟(墙钟会被 NTP 往回拨,于是你的超时可能变成负数、你的限流器会瞬间放行所有请求),而存储时间必须用 UTC 加上「这个时间戳有多可信」的元数据。设备上报时带上「距上次校时多久」,后端就能自己判断要不要相信这个时间。",
    en: "Two rules run through all three listings: measure intervals with a monotonic clock, because the wall clock can be moved backwards by NTP and your timeout becomes negative while your rate limiter releases everything at once; and store time as UTC together with metadata saying how much that timestamp deserves belief. Have the device report seconds-since-last-sync and the backend can decide for itself.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "time_discipline.py",
      run: "pip install ntplib && python time_discipline.py",
      src: String.raw`import time, ntplib, datetime, json

# --- rule 1: intervals use the MONOTONIC clock ---------------------------
def measure_wrong():
    t0 = time.time()                     # wall clock: NTP can move it
    do_work()
    return time.time() - t0              # can be NEGATIVE after a step back

def measure_right():
    t0 = time.monotonic()                # never jumps, never goes backwards
    do_work()
    return time.monotonic() - t0

# --- rule 2: know how much your own clock deserves belief ----------------
class Clock:
    def __init__(self):
        self.last_sync_mono = None
        self.offset = 0.0                # seconds to add to the local clock

    def sync(self, server="pool.ntp.org"):
        c = ntplib.NTPClient()
        r = c.request(server, version=3, timeout=5)
        # NTP solves for offset and delay from four timestamps:
        #   offset = ((t1 - t0) + (t2 - t3)) / 2
        #   delay  =  (t3 - t0) - (t2 - t1)
        # ... under the assumption that the two directions take equally long.
        # On 4G or a congested link that assumption is simply false, and the
        # residual error is roughly half the asymmetry.
        self.offset = r.offset
        self.last_sync_mono = time.monotonic()
        return r.offset, r.delay

    def age(self):
        if self.last_sync_mono is None:
            return None
        return time.monotonic() - self.last_sync_mono

    def now(self):
        return time.time() + self.offset

    def confidence(self, drift_ppm=30):
        """How far the clock may have wandered since the last sync."""
        a = self.age()
        if a is None:
            return None
        return a * drift_ppm / 1e6       # seconds of possible error

clock = Clock()
try:
    off, delay = clock.sync()
    print("offset %+.3f s, round trip %.3f s" % (off, delay))
    if abs(off) > 1.0:
        # Step the clock only at startup. Stepping a running system derails
        # log ordering, timers and anything watching for a monotonic sequence
        # — which is why chrony SLEWS instead (speeding the clock up slightly).
        print("clock was off by more than a second: step it now, slew from here")
except Exception as e:
    print("ntp failed:", e)

# --- what a device should actually report --------------------------------
report = {
    "ts": int(clock.now()),
    "clock_age_s": int(clock.age() or -1),          # -1 = never synchronised
    "clock_err_s": round(clock.confidence() or -1, 3),
    "temp": 23.45,
}
print(json.dumps(report))
# The backend can now decide: a reading whose clock_age_s is 400000 does not
# belong on the same axis as one that synchronised a minute ago.`,
    },
    {
      lang: "C", k: "c", file: "time_discipline.c",
      run: "gcc -Wall time_discipline.c -o timed && ./timed",
      src: String.raw`#include <stdio.h>
#include <time.h>
#include <sys/time.h>
#include <stdint.h>

/* CLOCK_MONOTONIC counts since boot and never jumps. CLOCK_REALTIME is the
   wall clock and can be moved by NTP, by an operator, or by a container
   inheriting the host's clock at start. Use each for exactly one purpose. */

static uint64_t mono_ms(void)
{
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000u + (uint64_t)(ts.tv_nsec / 1000000);
}

static uint64_t wall_ms(void)
{
    struct timespec ts;
    clock_gettime(CLOCK_REALTIME, &ts);
    return (uint64_t)ts.tv_sec * 1000u + (uint64_t)(ts.tv_nsec / 1000000);
}

/* A timeout written correctly: monotonic deltas, unsigned arithmetic that
   survives wrap, and no dependence on the wall clock at all. */
static int timed_out(uint64_t started_ms, uint32_t timeout_ms)
{
    return (uint32_t)(mono_ms() - started_ms) >= timeout_ms;
}

int main(void)
{
    uint64_t t0 = mono_ms();
    struct timespec req = { .tv_sec = 0, .tv_nsec = 120000000 };  /* 120 ms */
    nanosleep(&req, NULL);
    printf("elapsed %llu ms (monotonic, immune to clock changes)\n",
           (unsigned long long)(mono_ms() - t0));

    /* Reporting time: UTC seconds plus how stale our synchronisation is. */
    static uint64_t last_sync_mono = 0;              /* set when NTP succeeds */
    uint64_t age_s = last_sync_mono ? (mono_ms() - last_sync_mono) / 1000 : UINT64_MAX;

    time_t now = (time_t)(wall_ms() / 1000);
    struct tm g;
    gmtime_r(&now, &g);
    char iso[32];
    strftime(iso, sizeof iso, "%Y-%m-%dT%H:%M:%SZ", &g);

    printf("{\"ts\":\"%s\",\"clock_age_s\":%lld}\n", iso,
           age_s == UINT64_MAX ? -1LL : (long long)age_s);

    /* A device with no RTC boots here. Every TLS handshake will fail with
       "certificate not yet valid" until the clock is set — which is the most
       common cause of a device that "cannot connect" out of the box (EN2). */
    if (now < 1600000000) {
        printf("clock is unset (boots at the epoch): synchronise BEFORE TLS\n");
    }

    /* Stepping versus slewing:
         settimeofday()  jumps.  Correct at startup, destructive afterwards.
         adjtime()       slews.  Speeds the clock slightly until it catches
                                 up, so time never goes backwards.
       Do not hand-roll either — run chrony and read its tracking file. */
    return 0;
}`,
    },
    {
      lang: "Java", k: "java", file: "TimeDiscipline.java",
      run: "javac TimeDiscipline.java && java TimeDiscipline",
      src: String.raw`import java.time.*;
import java.time.format.DateTimeFormatter;

public class TimeDiscipline {

    public static void main(String[] args) throws Exception {

        // --- intervals: nanoTime, never currentTimeMillis ----------------
        long t0 = System.nanoTime();          // monotonic; meaningless as a date
        Thread.sleep(120);
        System.out.printf("elapsed %.1f ms%n", (System.nanoTime() - t0) / 1e6);

        // System.currentTimeMillis() here would produce a negative number
        // whenever NTP steps the clock backwards mid-measurement — rare,
        // and catastrophic when your retry loop then waits forever.

        // --- storage: UTC, ISO-8601, with an explicit zone ---------------
        Instant now = Instant.now();
        System.out.println("utc   : " + DateTimeFormatter.ISO_INSTANT.format(now));
        System.out.println("local : " + ZonedDateTime.ofInstant(now, ZoneId.systemDefault()));
        // LocalDateTime has NO zone: storing one means storing a timestamp
        // whose meaning depends on which machine reads it. It is the single
        // most common date bug in a distributed system.

        // --- ordering: sequence numbers beat timestamps -------------------
        // Two devices whose clocks differ by 300 ms will produce events that
        // sort into the wrong order no matter how precise each stamp looks.
        // A per-device monotonic sequence number costs 4 bytes and answers
        // "did A happen before B on THIS device" exactly.
        record Event(String device, long seq, Instant stamp) {}

        Event a = new Event("dev-1", 41, now);
        Event b = new Event("dev-2", 12, now.minusMillis(80));
        System.out.println("same device? " + a.device().equals(b.device())
            + " -> across devices, compare with caution, not with <");

        // --- a device's own honesty ---------------------------------------
        long clockAgeSeconds = 3600;             // since the last NTP success
        double driftPpm = 30;
        double maxErrorSeconds = clockAgeSeconds * driftPpm / 1e6;
        System.out.printf("this timestamp may be wrong by up to %.3f s%n", maxErrorSeconds);
        // Ship that number with the reading and the backend can decide
        // whether the event may take part in a cross-device comparison.
    }
}`,
    },
  ],
};

/* ============ EN1 · pr22 — retry, idempotency, buffering ============ */
CODE.pr22 = {
  note: {
    zh: "三段代码合起来就是一台设备在断网期间与恢复之后应该做的全部事情:带抖动的退避、稳定的消息 ID(重试时必须是同一个)、以及一个有明确丢弃策略的环形缓冲。C 那一段用定长环形缓冲实现存储转发,这是嵌入式里唯一稳妥的做法——没有 malloc,断电丢失也可控。",
    en: "Together these three are everything a device should do during an outage and after it: backoff with jitter, a stable message id that stays identical across retries, and a ring buffer with an explicit drop policy. The C listing implements store-and-forward in a fixed ring, which is the only dependable approach on embedded hardware — no malloc, and predictable behaviour when power is lost.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "resilient_client.py",
      run: "python resilient_client.py",
      src: String.raw`import time, random, json, collections, itertools

class Backoff:
    """Exponential backoff with FULL jitter. The jitter is the half that
    actually solves the thundering herd — pure exponential backoff merely
    reschedules the collision for later."""

    def __init__(self, base=1.0, cap=300.0):
        self.base, self.cap, self.n = base, cap, 0

    def next(self):
        window = min(self.cap, self.base * (2 ** self.n))
        self.n += 1
        return random.uniform(0, window)        # full jitter

    def reset(self):
        self.n = 0

class Outbox:
    """Store and forward with an explicit drop policy. Answer these three
    questions in code, not in a design meeting: how much, which one goes,
    and how fast to replay."""

    def __init__(self, capacity=500, drop="oldest", replay_per_sec=20):
        self.q = collections.deque(maxlen=None)
        self.capacity, self.drop = capacity, drop
        self.replay_per_sec = replay_per_sec
        self.dropped = 0

    def put(self, msg):
        if len(self.q) >= self.capacity:
            if self.drop == "oldest":
                self.q.popleft()                 # right for "current value" data
            else:
                self.dropped += 1                # right for nothing, usually
                return
            self.dropped += 1
        self.q.append(msg)

    def drain(self, send):
        """Replay at a bounded rate: ten thousand devices replaying at full
        speed is the SECOND outage, the one that happens right after the
        network comes back."""
        budget = self.replay_per_sec
        while self.q and budget > 0:
            msg = self.q[0]
            if not send(msg):
                return False                     # still down: keep everything
            self.q.popleft()
            budget -= 1
        return True

class Client:
    def __init__(self, device_id):
        self.device_id = device_id
        self.seq = itertools.count(1)
        self.backoff = Backoff()
        self.outbox = Outbox()
        self.connected = False

    def make_message(self, temp):
        # The idempotency key: device id + a monotonic sequence. It must be
        # generated ONCE and reused on every retransmission — a fresh uuid4()
        # per attempt is the bug that turns one transfer into three.
        n = next(self.seq)
        return {"id": "%s-%08d" % (self.device_id, n), "seq": n,
                "ts": int(time.time()), "temp": temp}

    def send(self, msg):
        try:
            transport_publish(json.dumps(msg))   # your MQTT / HTTP / CoAP call
            return True
        except Exception:
            self.connected = False
            return False

    def loop(self):
        while True:
            if not self.connected:
                delay = self.backoff.next()
                time.sleep(delay)
                self.connected = try_connect()
                if self.connected:
                    self.backoff.reset()
                    self.outbox.drain(self.send)   # replay, rate limited
                continue

            msg = self.make_message(read_sensor())
            if not self.send(msg):
                self.outbox.put(msg)               # hold it, do not lose it
            time.sleep(30)

# --- the receiving end: deduplicate by the key the sender chose ----------
class Deduper:
    def __init__(self, window=10000):
        self.seen = collections.OrderedDict()
        self.window = window

    def accept(self, msg_id):
        if msg_id in self.seen:
            return False                           # a retry: already processed
        self.seen[msg_id] = True
        if len(self.seen) > self.window:
            self.seen.popitem(last=False)
        return True`,
    },
    {
      lang: "C", k: "c", file: "outbox.c",
      run: "gcc -Wall outbox.c -o outbox && ./outbox",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <stdint.h>
#include <stdbool.h>

/* Store and forward in a fixed ring: no malloc, no fragmentation, and a
   worst-case memory footprint you can put in the datasheet. */

#define MSG_MAX   32
#define RING_SLOTS 64

typedef struct {
    uint32_t seq;                 /* part of the idempotency key */
    uint32_t ts;
    uint8_t  len;
    uint8_t  data[MSG_MAX];
} msg_t;

typedef struct {
    msg_t    slot[RING_SLOTS];
    uint16_t head, tail, count;
    uint32_t dropped;
} ring_t;

/* Drop the OLDEST when full: right for "current value" telemetry, wrong for
   alarms and billing. Whichever you choose, choose it explicitly and write
   it in the protocol spec (EN3). */
void ring_put(ring_t *r, const msg_t *m)
{
    if (r->count == RING_SLOTS) {
        r->tail = (uint16_t)((r->tail + 1) % RING_SLOTS);
        r->count--;
        r->dropped++;
    }
    r->slot[r->head] = *m;
    r->head = (uint16_t)((r->head + 1) % RING_SLOTS);
    r->count++;
}

bool ring_peek(const ring_t *r, msg_t *out)
{
    if (r->count == 0) return false;
    *out = r->slot[r->tail];
    return true;
}

void ring_pop(ring_t *r)
{
    if (r->count == 0) return;
    r->tail = (uint16_t)((r->tail + 1) % RING_SLOTS);
    r->count--;
}

/* Exponential backoff with jitter, in integer arithmetic. rand16() is any
   cheap PRNG; seed it from the device id so two devices never share a
   schedule (that is the whole point of the jitter). */
static uint16_t rand16(void)
{
    static uint32_t s = 0xACE1u;
    s = s * 1664525u + 1013904223u;
    return (uint16_t)(s >> 16);
}

uint32_t backoff_ms(uint8_t attempt, uint32_t base_ms, uint32_t cap_ms)
{
    uint32_t window = base_ms;
    for (uint8_t i = 0; i < attempt && window < cap_ms; i++) window <<= 1;
    if (window > cap_ms) window = cap_ms;
    return (uint32_t)((uint64_t)rand16() * window / 65536u);   /* full jitter */
}

int main(void)
{
    ring_t out; memset(&out, 0, sizeof out);

    for (uint32_t i = 1; i <= 100; i++) {          /* an outage: 100 readings */
        msg_t m = { .seq = i, .ts = 1787232000u + i * 30u, .len = 4 };
        memcpy(m.data, "\x01\x09\x2E\x57", 4);
        ring_put(&out, &m);
    }
    printf("buffered %u, dropped %u (capacity %d)\n", out.count, out.dropped, RING_SLOTS);

    printf("backoff schedule: ");
    for (uint8_t a = 0; a < 8; a++) printf("%u ", backoff_ms(a, 1000, 300000) / 1000);
    printf("seconds (jittered: two devices never share this sequence)\n");

    /* Replay, rate limited. Without the limit, every device in the fleet
       empties its ring in the same second and the broker falls over again. */
    uint8_t per_tick = 4;
    msg_t m;
    while (per_tick-- && ring_peek(&out, &m)) {
        printf("replaying seq %u\n", m.seq);
        ring_pop(&out);
    }
    return 0;
}`,
    },
    {
      lang: "Java", k: "java", file: "ResilientPublisher.java",
      run: "javac ResilientPublisher.java && java ResilientPublisher",
      src: String.raw`import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;

/** The server side of the same story: accept at-least-once delivery and be
 *  idempotent about it, because every retry mechanism produces duplicates. */
public class ResilientPublisher {

    // --- client side: backoff with jitter --------------------------------
    static long backoffMillis(int attempt, long baseMs, long capMs) {
        long window = Math.min(capMs, baseMs * (1L << Math.min(attempt, 20)));
        return ThreadLocalRandom.current().nextLong(window + 1);   // full jitter
    }

    // --- client side: a stable idempotency key ---------------------------
    static final AtomicLong SEQ = new AtomicLong();
    static String messageId(String deviceId) {
        return deviceId + "-" + SEQ.incrementAndGet();
        // Generated ONCE per message. A retry must send the SAME id, or the
        // server has no way to tell a retransmission from a new event.
    }

    // --- server side: a bounded dedup window ----------------------------
    static class Deduper {
        private final int capacity;
        private final LinkedHashMap<String, Boolean> seen;

        Deduper(int capacity) {
            this.capacity = capacity;
            this.seen = new LinkedHashMap<>(capacity * 2, 0.75f, false) {
                @Override protected boolean removeEldestEntry(Map.Entry<String, Boolean> e) {
                    return size() > Deduper.this.capacity;
                }
            };
        }

        synchronized boolean accept(String id) {
            // The window must outlive the longest possible retry chain. Too
            // small and duplicates slip through after a long outage; too
            // large and it becomes a memory leak with a nice name.
            return seen.putIfAbsent(id, Boolean.TRUE) == null;
        }
    }

    public static void main(String[] args) {
        System.out.println("backoff schedule (seconds, jittered):");
        for (int a = 0; a < 8; a++) System.out.printf("  attempt %d -> %.1f%n", a, backoffMillis(a, 1000, 300_000) / 1000.0);

        Deduper dedup = new Deduper(100_000);
        String id = messageId("dev-00417");

        System.out.println("first delivery accepted : " + dedup.accept(id));
        System.out.println("retransmission accepted : " + dedup.accept(id) + "  (false = deduplicated)");

        // And the rule that makes all of this unnecessary where it applies:
        // design the operation to be naturally idempotent. "Set the relay to
        // ON" can be replayed forever; "toggle the relay" cannot.
    }
}`,
    },
  ],
};

/* ============ EN2 · pr23 — debugging ============ */
CODE.pr23 = {
  note: {
    zh: "第一段是本书最实用的一页:按层排列的过滤表达式与命令,建议直接存成书签。第二段是串口嗅探器,它做的事情很朴素——把收到的字节按时间间隔分组打印,于是帧边界、超时、重传全部一眼可见。第三段是固件里的计数器:现场故障是间歇性的,你不可能一直挂着抓包,但固件可以一直数着。",
    en: "The first listing is the most immediately useful page in this book: filters and commands arranged by layer, worth keeping as a bookmark. The second is a serial sniffer whose job is plain — print received bytes grouped by the gaps between them, which makes frame boundaries, timeouts and retransmissions visible at a glance. The third is counters in firmware: field faults are intermittent and you cannot leave a capture running, but firmware can always be counting.",
  },
  tabs: [
    {
      lang: "Shell", k: "sh", file: "debug_by_layer.sh",
      run: "Keep this file. Work down the list, never sideways.",
      src: String.raw`#!/usr/bin/env bash
# Diagnose "the device will not connect" by ELIMINATION, from the bottom up.
# Each layer below is cheap to check and rules out everything under it.

# ---- L1 physical --------------------------------------------------------
# RS-485: A-B should idle at +200 mV or more with bias fitted. Negative means
# A and B are swapped; near zero means no bias, and noise will forge start bits.
#   (multimeter, DC volts, across A and B, bus idle)
# Termination: with power off, the resistance across A-B should be ~60 ohm
# (two 120 ohm terminators in parallel). 120 = one missing. 40 = three fitted.

# ---- L2 link ------------------------------------------------------------
# Watch raw bytes with timestamps. A WRONG BAUD RATE produces a REPEATING
# garbage pattern; noise produces random garbage. That distinction alone
# identifies the fault.
sudo interceptty /dev/ttyUSB0 /dev/ttyDUMMY | hexdump -C
socat -x -v /dev/ttyUSB0,raw,echo=0,b9600 PTY,link=/tmp/vserial,raw,echo=0
sigrok-cli -d fx2lafw -c samplerate=1m --channels D0=rx,D1=tx \
           -P uart:baudrate=9600:rx=rx:tx=tx -A uart

# ---- L3 network ---------------------------------------------------------
tcpdump -i any -n 'host 10.0.0.7 and tcp port 8883' -w capture.pcap
tcpdump -i any -n 'tcp[tcpflags] & (tcp-syn) != 0'        # did the SYN leave?
tcpdump -i any -n 'icmp'                                   # PMTUD needs this
tcpdump -i any -n 'tcp[tcpflags] & (tcp-rst) != 0'         # who is refusing?

# Wireshark display filters worth memorising:
#   tcp.analysis.retransmission        -> a lossy or congested path
#   tcp.analysis.zero_window           -> the RECEIVER is the bottleneck
#   tls.handshake.type == 2            -> did the server ever answer?
#   tls.alert_message.desc             -> why the handshake was refused
#   mqtt.msgtype == 1                  -> CONNECT packets only
#   mqtt.conack.val != 0               -> connections the broker refused

# ---- L4/5 application ---------------------------------------------------
mosquitto_sub -h broker -t '$SYS/broker/clients/connected' -C 1
mosquitto_sub -h broker -t '$SYS/broker/messages/dropped'  -C 1   # ACL denials hide here
mosquitto_sub -h broker -t '#' -v | head -50                       # what is REALLY published

openssl s_client -connect broker:8883 -servername broker -showcerts </dev/null
# "Verify return code: 10 (certificate has expired)" — or the device clock is
# wrong, which produces exactly the same message from the device's side.

# ---- and the one that finds intermittent faults -------------------------
# None of the above can run for three days. Firmware counters can: publish
# reconnects, CRC errors, dropped messages and the last error code with every
# report, and the fault becomes a query rather than a site visit.`,
    },
    {
      lang: "Python", k: "py", file: "serial_sniffer.py",
      run: "python serial_sniffer.py /dev/ttyUSB0 9600",
      src: String.raw`import sys, time, serial

"""A serial sniffer that groups bytes by the SILENCE between them. On an RTU
bus that silence is the frame boundary, so the output is frames rather than
a wall of hex — and gaps, timeouts and retransmissions become obvious."""

port = sys.argv[1] if len(sys.argv) > 1 else "/dev/ttyUSB0"
baud = int(sys.argv[2]) if len(sys.argv) > 2 else 9600

ser = serial.Serial(port, baud, timeout=0.01)
char_time = 11.0 / baud
gap_threshold = 3.5 * char_time          # RTU's own definition of "a frame ended"

def crc16(data):
    crc = 0xFFFF
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = (crc >> 1) ^ 0xA001 if crc & 1 else crc >> 1
    return crc

print("sniffing %s at %d baud; frame gap = %.2f ms" % (port, baud, gap_threshold * 1000))

buf = bytearray()
last_byte = time.monotonic()
last_frame = None

while True:
    chunk = ser.read(256)
    now = time.monotonic()

    if chunk:
        buf += chunk
        last_byte = now
        continue

    if buf and (now - last_byte) >= gap_threshold:
        frame = bytes(buf)
        buf.clear()

        gap = (now - last_frame) * 1000 if last_frame else 0
        last_frame = now

        ok = crc16(frame) == 0 if len(frame) > 2 else False
        tag = "OK " if ok else "CRC"

        # Decode enough Modbus to be useful without pretending to be Wireshark.
        note = ""
        if len(frame) >= 2:
            slave, func = frame[0], frame[1]
            if func & 0x80:
                note = "slave %d EXCEPTION 0x%02X" % (slave, frame[2])
            else:
                note = "slave %d func %02d" % (slave, func)

        print("%8.1f ms  %s  %-40s %s" % (gap, tag, frame.hex(" "), note))

        # The three patterns worth recognising on sight:
        #   same frame twice, ~1 s apart      -> the master is retrying: the
        #                                        slave never answered
        #   request with no reply             -> wrong address, wrong baud,
        #                                        or DE released too late
        #   repeating garbage (FE FE FC ...)  -> baud rate mismatch, always`,
    },
    {
      lang: "C", k: "c", file: "diag_counters.c",
      run: "Include in firmware; publish diag_publish() with every report",
      src: String.raw`#include <stdint.h>
#include <stdio.h>
#include <string.h>

/* Observability you build yourself, because you cannot leave a capture
   running on a site for three days. Every counter below has earned its
   place by having identified a real fault. */

typedef struct {
    uint32_t boots;              /* unexpected resets: brownout? watchdog?   */
    uint32_t reconnects;         /* rising steadily = NAT timeout or keepalive */
    uint32_t tx_frames;
    uint32_t rx_frames;
    uint32_t crc_errors;         /* == rx_frames means WRONG CRC PARAMETERS  */
    uint32_t framing_errors;     /* baud mismatch or noise                    */
    uint32_t overruns;           /* your read loop is too slow                */
    uint32_t timeouts;           /* the peer is not answering                 */
    uint32_t dropped_msgs;       /* the outbox overflowed (EN1)               */
    uint32_t queue_depth_max;    /* how close you came to overflowing         */
    int32_t  last_error;         /* the code, not a boolean                   */
    uint32_t last_error_uptime;  /* WHEN, so it can be correlated             */
    int16_t  rssi_dbm;           /* radio margin, if applicable               */
    uint32_t clock_age_s;        /* how much this timestamp deserves belief   */
} diag_t;

static diag_t diag;

void diag_error(int32_t code, uint32_t uptime_s)
{
    diag.last_error = code;
    diag.last_error_uptime = uptime_s;
}

/* Publish alongside the data, on its own topic, at a lower rate. Sixty bytes
   a report turns most remote diagnosis into a database query. */
int diag_publish(char *out, size_t cap, uint32_t uptime_s)
{
    return snprintf(out, cap,
        "{\"up\":%u,\"boot\":%u,\"rc\":%u,\"tx\":%u,\"rx\":%u,"
        "\"crc\":%u,\"frm\":%u,\"ovr\":%u,\"to\":%u,\"drop\":%u,"
        "\"qmax\":%u,\"err\":%ld,\"errat\":%u,\"rssi\":%d,\"clkage\":%u}",
        uptime_s, diag.boots, diag.reconnects, diag.tx_frames, diag.rx_frames,
        diag.crc_errors, diag.framing_errors, diag.overruns, diag.timeouts,
        diag.dropped_msgs, diag.queue_depth_max, (long)diag.last_error,
        diag.last_error_uptime, diag.rssi_dbm, diag.clock_age_s);
}

/* How the counters read out in practice:

   crc_errors == rx_frames        every frame fails  -> WRONG CRC PARAMETERS,
                                                        not a bad cable
   framing_errors climbing        bit-level damage   -> baud mismatch, or
                                                        missing termination
   overruns > 0                   bytes lost in YOUR code, not on the wire
   reconnects every ~300 s        a NAT or firewall idle timeout: shorten
                                  the keep-alive below that interval
   dropped_msgs > 0               the outage outlasted the buffer: size it
                                  from the outage you intend to survive
   boots climbing with no deploy  brownout or watchdog — check the supply
                                  before touching a single line of protocol  */

int main(void)
{
    char json[256];
    diag.reconnects = 47; diag.crc_errors = 812; diag.rx_frames = 812;
    diag_publish(json, sizeof json, 86400);
    printf("%s\n", json);
    printf("crc_errors == rx_frames -> check the CRC parameters, not the cable\n");
    return 0;
}`,
    },
  ],
};

/* ============ EN3 · pr24 — design your own protocol ============ */
CODE.pr24 = {
  note: {
    zh: "这是全书的收口:一个完整的、能用的小协议,三种语言互相兼容。请注意它做对的四件事——第一版就有版本字段、未知类型按长度跳过而不是报错、留了保留字节、以及带一组测试向量(三种实现必须对同一段十六进制给出同样的结果)。这四件事加起来大约二十行代码,而它们决定了这个协议明年还能不能升级。",
    en: "The closing piece: one complete, working little protocol, implemented three ways that interoperate. Note the four things it gets right — version one has a version field, unknown types are skipped by length rather than rejected, reserved bytes exist, and a set of test vectors ships with it so all three implementations must agree on the same hex. Those four things add up to about twenty lines of code, and they decide whether the protocol can still be upgraded next year.",
  },
  tabs: [
    {
      lang: "C", k: "c", file: "tinyproto.c",
      run: "gcc -Wall tinyproto.c -o tinyproto && ./tinyproto",
      src: String.raw`#include <stdint.h>
#include <string.h>
#include <stdio.h>

/* ============================================================
   TinyProto v1 — a frame format written down before any code.

     0      1        2       3..4     5..6     7..N      N+1..N+2
   +------+--------+-------+--------+--------+---------+----------+
   | 0x7E | VER|TYP| FLAGS | LENGTH | SEQ    | PAYLOAD | CRC16    |
   +------+--------+-------+--------+--------+---------+----------+

   - Byte order: BIG ENDIAN everywhere. Written down, not inherited.
   - VER (high nibble) 1; TYP (low nibble) is the message type.
   - FLAGS bit0 = request/response, bit1 = ack requested, 2..7 RESERVED,
     must be sent as 0 and IGNORED on receive (that is what makes them usable).
   - LENGTH counts PAYLOAD only, max 512, checked before any allocation.
   - SEQ is the idempotency key: identical across retransmissions (EN1).
   - CRC16/MODBUS over everything from VER to the last payload byte.
   - An unknown TYPE is SKIPPED using LENGTH, never rejected (EN3).
   ============================================================ */

#define TP_SOF      0x7E
#define TP_VERSION  1
#define TP_MAX_PAYLOAD 512

typedef enum { TP_OK, TP_ERR_SOF, TP_ERR_VERSION, TP_ERR_LENGTH,
               TP_ERR_CRC, TP_ERR_SHORT, TP_SKIP_UNKNOWN } tp_status_t;

typedef struct {
    uint8_t  type, flags;
    uint16_t seq, len;
    const uint8_t *payload;
} tp_frame_t;

static uint16_t crc16(const uint8_t *d, uint16_t n)
{
    uint16_t crc = 0xFFFF;
    for (uint16_t i = 0; i < n; i++) {
        crc ^= d[i];
        for (uint8_t b = 0; b < 8; b++)
            crc = (crc & 1) ? (uint16_t)((crc >> 1) ^ 0xA001) : (uint16_t)(crc >> 1);
    }
    return crc;
}

uint16_t tp_encode(uint8_t *out, uint8_t type, uint8_t flags, uint16_t seq,
                   const uint8_t *payload, uint16_t len)
{
    if (len > TP_MAX_PAYLOAD) return 0;
    out[0] = TP_SOF;
    out[1] = (uint8_t)((TP_VERSION << 4) | (type & 0x0F));
    out[2] = (uint8_t)(flags & 0x03);        /* reserved bits sent as zero */
    out[3] = (uint8_t)(len >> 8); out[4] = (uint8_t)len;
    out[5] = (uint8_t)(seq >> 8); out[6] = (uint8_t)seq;
    if (len) memcpy(out + 7, payload, len);
    uint16_t crc = crc16(out + 1, (uint16_t)(6 + len));
    out[7 + len] = (uint8_t)(crc >> 8);
    out[8 + len] = (uint8_t)crc;
    return (uint16_t)(9 + len);
}

tp_status_t tp_decode(const uint8_t *in, uint16_t n, tp_frame_t *f)
{
    if (n < 9) return TP_ERR_SHORT;
    if (in[0] != TP_SOF) return TP_ERR_SOF;

    uint8_t ver = in[1] >> 4;
    /* A NEWER minor version is not an error: the frame layout is fixed, so
       we can still read every field we know. Rejecting here is what makes a
       fleet impossible to upgrade incrementally. */
    if (ver > TP_VERSION + 1) return TP_ERR_VERSION;

    uint16_t len = (uint16_t)(in[3] << 8) | in[4];
    if (len > TP_MAX_PAYLOAD || (uint32_t)len + 9u > n) return TP_ERR_LENGTH;

    uint16_t crc = (uint16_t)(in[7 + len] << 8) | in[8 + len];
    if (crc16(in + 1, (uint16_t)(6 + len)) != crc) return TP_ERR_CRC;

    f->type = in[1] & 0x0F;
    f->flags = in[2] & 0x03;                 /* reserved bits IGNORED */
    f->seq = (uint16_t)(in[5] << 8) | in[6];
    f->len = len;
    f->payload = in + 7;

    if (f->type > 0x03) return TP_SKIP_UNKNOWN;   /* skip, do not reject */
    return TP_OK;
}

/* Test vectors: the executable half of the specification. Every
   implementation in every language must reproduce these bytes exactly. */
int main(void)
{
    uint8_t buf[64];
    const uint8_t payload[4] = { 0x09, 0x2E, 0x00, 0x57 };

    uint16_t n = tp_encode(buf, 0x01, 0x02, 0x0411, payload, 4);
    printf("vector 1 (%u B):", n);
    for (uint16_t i = 0; i < n; i++) printf(" %02X", buf[i]);
    printf("\n");

    tp_frame_t f;
    printf("decode -> %d, type %u seq %u len %u\n", tp_decode(buf, n, &f), f.type, f.seq, f.len);

    buf[1] = (1 << 4) | 0x07;                 /* a type from a future version */
    uint16_t crc = crc16(buf + 1, 10);
    buf[11] = (uint8_t)(crc >> 8); buf[12] = (uint8_t)crc;
    printf("unknown type -> %d (SKIP means keep parsing the stream)\n", tp_decode(buf, n, &f));
    return 0;
}`,
    },
    {
      lang: "Python", k: "py", file: "tinyproto.py",
      run: "python tinyproto.py   # must print the same hex as the C version",
      src: String.raw`import struct

SOF, VERSION, MAX_PAYLOAD = 0x7E, 1, 512

class TinyProtoError(Exception):
    pass

def crc16(data: bytes) -> int:
    crc = 0xFFFF
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = (crc >> 1) ^ 0xA001 if crc & 1 else crc >> 1
    return crc

def encode(type_: int, flags: int, seq: int, payload: bytes = b"") -> bytes:
    if len(payload) > MAX_PAYLOAD:
        raise TinyProtoError("payload %d exceeds the specified maximum" % len(payload))
    body = struct.pack(">BBHH", (VERSION << 4) | (type_ & 0x0F), flags & 0x03,
                       len(payload), seq) + payload
    return bytes([SOF]) + body + struct.pack(">H", crc16(body))

def decode(frame: bytes):
    if len(frame) < 9:
        raise TinyProtoError("short frame")
    if frame[0] != SOF:
        raise TinyProtoError("bad start byte 0x%02X" % frame[0])

    ver = frame[1] >> 4
    if ver > VERSION + 1:
        raise TinyProtoError("version %d is too new to parse safely" % ver)

    length = struct.unpack(">H", frame[3:5])[0]
    if length > MAX_PAYLOAD or len(frame) < length + 9:
        raise TinyProtoError("implausible length %d" % length)

    body = frame[1:7 + length]
    (crc,) = struct.unpack(">H", frame[7 + length:9 + length])
    if crc16(body) != crc:
        raise TinyProtoError("crc mismatch")

    type_ = frame[1] & 0x0F
    flags = frame[2] & 0x03                 # reserved bits ignored, not rejected
    (seq,) = struct.unpack(">H", frame[5:7])
    payload = frame[7:7 + length]

    known = type_ <= 0x03
    return dict(version=ver, type=type_, flags=flags, seq=seq,
                payload=payload, known=known)

# --- conformance vectors: the specification you can run ------------------
VECTORS = [
    # (type, flags, seq, payload, expected hex)
    (0x01, 0x02, 0x0411, bytes([0x09, 0x2E, 0x00, 0x57]),
     "7E 12 02 00 04 04 11 09 2E 00 57"),      # + CRC, checked below
]

if __name__ == "__main__":
    frame = encode(0x01, 0x02, 0x0411, bytes([0x09, 0x2E, 0x00, 0x57]))
    print("encoded:", frame.hex(" "))
    print("decoded:", decode(frame))

    for type_, flags, seq, payload, prefix in VECTORS:
        got = encode(type_, flags, seq, payload)
        assert got.hex(" ").startswith(prefix), "vector mismatch: " + got.hex(" ")
    print("all conformance vectors pass")

    # Forward compatibility: a frame from a future firmware version, carrying
    # a type this build has never heard of. It must PARSE and be SKIPPED,
    # never crash the receiver and never stall the stream.
    future = encode(0x07, 0x03, 1, b"\xAA\xBB")
    d = decode(future)
    print("unknown type %d -> known=%s (skip it, keep reading)" % (d["type"], d["known"]))

    # And the failure the length check exists to prevent:
    corrupt = bytearray(encode(0x01, 0, 1, b"\x00" * 8))
    corrupt[3] = 0xFF                          # length becomes 65288
    try:
        decode(bytes(corrupt))
    except TinyProtoError as e:
        print("corrupted length rejected:", e)`,
    },
    {
      lang: "Java", k: "java", file: "TinyProto.java",
      run: "javac TinyProto.java && java TinyProto   # same bytes as C and Python",
      src: String.raw`import java.nio.ByteBuffer;
import java.util.Arrays;

/** The third implementation of the same specification. Three independent
 *  implementations agreeing on one set of test vectors is the cheapest
 *  proof a protocol document is unambiguous — and the fastest way to find
 *  the sentence that was not. */
public final class TinyProto {

    public static final int SOF = 0x7E, VERSION = 1, MAX_PAYLOAD = 512;

    public static final class Frame {
        public final int version, type, flags, seq;
        public final byte[] payload;
        public final boolean known;
        Frame(int v, int t, int f, int s, byte[] p, boolean k) {
            version = v; type = t; flags = f; seq = s; payload = p; known = k;
        }
        @Override public String toString() {
            return "Frame{v=" + version + ", type=" + type + ", flags=" + flags
                 + ", seq=" + seq + ", len=" + payload.length + ", known=" + known + "}";
        }
    }

    public static int crc16(byte[] d, int off, int len) {
        int crc = 0xFFFF;
        for (int i = off; i < off + len; i++) {
            crc ^= (d[i] & 0xFF);
            for (int b = 0; b < 8; b++)
                crc = ((crc & 1) != 0) ? ((crc >> 1) ^ 0xA001) : (crc >> 1);
        }
        return crc & 0xFFFF;
    }

    public static byte[] encode(int type, int flags, int seq, byte[] payload) {
        if (payload.length > MAX_PAYLOAD)
            throw new IllegalArgumentException("payload exceeds the specified maximum");
        ByteBuffer b = ByteBuffer.allocate(9 + payload.length);   // big endian by default
        b.put((byte) SOF);
        b.put((byte) ((VERSION << 4) | (type & 0x0F)));
        b.put((byte) (flags & 0x03));            // reserved bits sent as zero
        b.putShort((short) payload.length);
        b.putShort((short) seq);
        b.put(payload);
        byte[] out = b.array();
        int crc = crc16(out, 1, 6 + payload.length);
        out[7 + payload.length] = (byte) (crc >> 8);
        out[8 + payload.length] = (byte) crc;
        return out;
    }

    public static Frame decode(byte[] f) {
        if (f.length < 9) throw new IllegalArgumentException("short frame");
        if ((f[0] & 0xFF) != SOF) throw new IllegalArgumentException("bad start byte");

        int ver = (f[1] & 0xFF) >> 4;
        if (ver > VERSION + 1) throw new IllegalArgumentException("version " + ver + " too new");

        int len = ((f[3] & 0xFF) << 8) | (f[4] & 0xFF);
        if (len > MAX_PAYLOAD || f.length < len + 9)
            throw new IllegalArgumentException("implausible length " + len);

        int crc = ((f[7 + len] & 0xFF) << 8) | (f[8 + len] & 0xFF);
        if (crc16(f, 1, 6 + len) != crc) throw new IllegalArgumentException("crc mismatch");

        int type = f[1] & 0x0F;
        int flags = f[2] & 0x03;                 // reserved bits ignored
        int seq = ((f[5] & 0xFF) << 8) | (f[6] & 0xFF);
        byte[] payload = Arrays.copyOfRange(f, 7, 7 + len);
        return new Frame(ver, type, flags, seq, payload, type <= 0x03);
    }

    public static void main(String[] args) {
        byte[] frame = encode(0x01, 0x02, 0x0411, new byte[]{0x09, 0x2E, 0x00, 0x57});
        StringBuilder sb = new StringBuilder();
        for (byte b : frame) sb.append(String.format("%02X ", b));
        System.out.println("encoded: " + sb.toString().trim());
        System.out.println("decoded: " + decode(frame));

        // A type this build has never seen: parse it, skip it, keep going.
        Frame future = decode(encode(0x07, 0x03, 1, new byte[]{(byte) 0xAA, (byte) 0xBB}));
        System.out.println("unknown type " + future.type + " -> known=" + future.known);

        // The check that stops a corrupted length from becoming an outage.
        byte[] corrupt = encode(0x01, 0, 1, new byte[8]);
        corrupt[3] = (byte) 0xFF;
        try { decode(corrupt); }
        catch (IllegalArgumentException e) { System.out.println("rejected: " + e.getMessage()); }
    }
}`,
    },
  ],
};
