/* =========================================================
   code3.jsx — listings for the two projects (pr28–pr33)
   ---------------------------------------------------------
   Teaches the highlighter the languages these chapters need
   (YAML, Vue, Kotlin, Swift, Lua) and extends the shared CODE
   registry from code.jsx. Sources use the `listing` tag below:
   String.raw plus two restorations, so a listing may contain
   JS template literals and ${…} placeholders. Inside a source,
   write $\{ for a literal dollar-brace and \` for a backtick.
   ========================================================= */

Object.assign(KW, {
  yaml: "true false null yes no on off",
  vue: "template script setup import from export default const let var function return if else for while async await try catch finally throw new typeof null undefined true false ref reactive computed watch onMounted onBeforeUnmount",
  kotlin: "package import class interface object fun val var return if else when for while do try catch finally throw null true false this super is as in out override private public internal protected open abstract sealed data companion suspend inline lateinit init const enum typealias by",
  swift: "import class struct enum protocol extension func let var return if else guard switch case default for in while repeat do try catch throw throws async await actor nil true false self Self init deinit private public internal fileprivate open static final override weak lazy mutating defer where some any inout break continue",
  lua: "local function end if then else elseif for in do while repeat until return nil true false and or not break",
});
KW.java += " enum default abstract";
KW.sh += " cat printf mkdir sysctl systemctl ss wait set";
Object.assign(CODE_RE, {
  yaml: /(#[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:[^'\n])*')|(\b\d[\w.]*)|([A-Za-z_][A-Za-z0-9_.-]*)/g,
  vue: /(<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(\b\d[\w.]*)|(<\/?[A-Za-z][A-Za-z0-9-]*|[A-Za-z_$][A-Za-z0-9_$]*)/g,
  kotlin: /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d[\w.]*)|(@?[A-Za-z_][A-Za-z0-9_]*)/g,
  swift: /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("""[\s\S]*?"""|"(?:\\.|[^"\\\n])*")|(\b\d[\w.]*)|(@?[A-Za-z_][A-Za-z0-9_]*)/g,
  lua: /(--\[\[[\s\S]*?\]\]|--[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d[\w.]*)|([A-Za-z_][A-Za-z0-9_]*)/g,
});

// String.raw, then restore the two sequences a template literal cannot hold verbatim
const listing = (strings, ...values) =>
  String.raw(strings, ...values).replace(/\$\\\{/g, "${").replace(/\\`/g, "`");

/* ============ GATE1 · pr28 — capacity plan, gateway config and the route table ============ */
CODE.pr28 = {
  note: {
    zh: "三段代码对应本章的三块:application.yml 是入口与接入节点的配置——H5 只经过网关,设备只经过接入节点,两者在配置层面就分开;DeviceRouteRegistry 是「设备 → 节点」路由表,注意它的 epoch 与「比较后删除」,这是设备跨节点重连时不删错路由的关键,TTL 也按批续期而不是每个 PINGREQ 一次;capacity.py 把报文台的算式写成脚本,方便放进你自己的容量评审。",
    en: "Three listings for the chapter's three parts. application.yml configures the entry and an access node — the H5 page only ever reaches the gateway and devices only ever reach access nodes, a separation made in configuration before any code. DeviceRouteRegistry is the device-to-node route table: watch the epoch and the compare-and-delete, which keep a cross-node reconnect from deleting the wrong route, and the TTLs refreshed in batches rather than once per PINGREQ. capacity.py is the bench's arithmetic as a script, ready for your own capacity review.",
  },
  tabs: [
    {
      lang: "YAML", k: "yaml", file: "application.yml",
      run: "放在 park-gateway 与 park-access 的 src/main/resources 下;接入节点以 --spring.profiles.active=access 启动",
      src: listing`# ---------------------------------------------------------------
# park-gateway — the only door for the driver's H5 page.
# The Vue build is served by the CDN; only /api/** reaches here.
# ---------------------------------------------------------------
server:
  port: 8080

spring:
  application:
    name: park-gateway
  cloud:
    nacos:
      discovery:
        server-addr: nacos.internal:8848
        namespace: park-prod
    gateway:
      httpclient:
        connect-timeout: 1000          # ms: fail fast, a driver is waiting at the barrier
        response-timeout: 3s
      routes:
        - id: exit-events              # SSE stream first: it would also match /exits/**
          uri: lb://notify-service
          predicates:
            - Path=/api/v1/exits/*/events
          metadata:
            response-timeout: -1       # a negative per-route value disables the global timeout
        - id: exit-orders
          uri: lb://order-service
          predicates:
            - Path=/api/v1/exits/**
          filters:
            - name: RequestRateLimiter # per lane: one broken scanner cannot flood the platform
              args:
                redis-rate-limiter.replenishRate: 5
                redis-rate-limiter.burstCapacity: 20
                key-resolver: "#{@laneKeyResolver}"
        - id: payments
          uri: lb://payment-service
          predicates:
            - Path=/api/v1/pay/**

---
# ---------------------------------------------------------------
# park-access — one Netty MQTT access node (profile "access").
# Devices reach it through the L4 balancer on 8883.
# ---------------------------------------------------------------
spring:
  config:
    activate:
      on-profile: access
  application:
    name: park-access
  cloud:
    nacos:
      discovery:
        server-addr: nacos.internal:8848
        metadata:
          node-id: $\{ACCESS_NODE_ID}   # e.g. node-3: also the RocketMQ tag this node consumes
          mqtt-port: "8883"
  data:
    redis:
      cluster:
        nodes: redis-0.internal:6379,redis-1.internal:6379,redis-2.internal:6379
  lifecycle:
    timeout-per-shutdown-phase: 120s   # room for a rate-limited drain (128K ÷ 2K/s ≈ 64 s)

rocketmq:
  name-server: rocketmq-ns.internal:9876
  producer:
    group: park-access-producer
    send-message-timeout: 1000

park:
  access:
    node-id: $\{ACCESS_NODE_ID}
    port: 8883
    keepalive-seconds: 60
    max-connections: 200000            # the per-node ceiling from the capacity plan
    max-message-bytes: 4096            # MqttDecoder limit: a bad length is refused, not allocated
    uplink-topic: park-uplink          # ordered per lane: hash key = laneId
    downlink-topic: park-downlink      # consumed with tag = node-id
    control-topic: park-control        # "kick" a stale channel on another node
    drain-per-second: 2000
    deregister-grace-millis: 10000`,
    },
    {
      lang: "Java", k: "java", file: "DeviceRouteRegistry.java",
      run: "Spring Boot 3 + spring-boot-starter-data-redis(Lettuce · Redis Cluster)",
      src: listing`package com.example.park.access.route;

import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * The route table "device id -> access node".
 *
 * Written by the access node that accepted the CONNECT; read by command-service
 * before every downlink. The value is "nodeId|epoch": the epoch is a
 * per-connection generation, so cleaning up an old connection can never delete
 * the route of a newer one the device has already opened on another node.
 */
@Component
public class DeviceRouteRegistry {

    private static final String PREFIX = "route:dev:";
    private static final long TTL_SECONDS = 180;              // 3 x keep-alive

    /** Take ownership atomically and hand back the previous owner. */
    private static final DefaultRedisScript<String> CLAIM = new DefaultRedisScript<>(
            "local old = redis.call('GET', KEYS[1]) " +
            "redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2]) " +
            "return old", String.class);

    /** Compare-and-delete: remove the entry only if it is still exactly ours. */
    private static final DefaultRedisScript<Long> RELEASE = new DefaultRedisScript<>(
            "if redis.call('GET', KEYS[1]) == ARGV[1] then " +
            "  return redis.call('DEL', KEYS[1]) " +
            "end " +
            "return 0", Long.class);

    private final StringRedisTemplate redis;
    private final String nodeId;
    private final AtomicLong epoch = new AtomicLong(System.currentTimeMillis());
    private final ConcurrentHashMap<String, String> owned = new ConcurrentHashMap<>();

    public DeviceRouteRegistry(StringRedisTemplate redis, AccessProperties props) {
        this.redis = redis;
        this.nodeId = props.getNodeId();
    }

    /**
     * Called after CONNACK, off the event loop. If another node held the device,
     * returns that node: the caller sends it a "kick" so it closes its stale,
     * half-open channel — whose cleanup the epoch then makes harmless.
     */
    public Optional<String> claim(String deviceId) {
        String value = nodeId + "|" + epoch.incrementAndGet();
        String previous = redis.execute(CLAIM, List.of(PREFIX + deviceId), value, String.valueOf(TTL_SECONDS));
        owned.put(deviceId, value);
        if (previous == null) return Optional.empty();
        String previousNode = previous.substring(0, previous.indexOf('|'));
        return previousNode.equals(nodeId) ? Optional.empty() : Optional.of(previousNode);
    }

    /** Called from channelInactive, whatever the reason the channel closed. */
    public void release(String deviceId) {
        String mine = owned.remove(deviceId);
        if (mine != null) {
            redis.execute(RELEASE, List.of(PREFIX + deviceId), mine);
        }
    }

    /** command-service: which node holds this device right now? */
    public Optional<String> lookup(String deviceId) {
        String v = redis.opsForValue().get(PREFIX + deviceId);
        return v == null ? Optional.empty() : Optional.of(v.substring(0, v.indexOf('|')));
    }

    /**
     * Refresh TTLs in pipelined batches once a minute — not one EXPIRE per
     * PINGREQ, which for 128,000 devices at a 60 s keep-alive would be more
     * than 2,000 extra Redis commands every second.
     */
    @Scheduled(fixedDelay = 60_000)
    public void refresh() {
        List<String> ids = List.copyOf(owned.keySet());
        for (int from = 0; from < ids.size(); from += 5_000) {
            List<String> batch = ids.subList(from, Math.min(ids.size(), from + 5_000));
            redis.executePipelined((RedisCallback<Object>) (RedisConnection conn) -> {
                for (String id : batch) {
                    conn.keyCommands().expire((PREFIX + id).getBytes(StandardCharsets.UTF_8), TTL_SECONDS);
                }
                return null;
            });
        }
    }

    public int ownedCount() {
        return owned.size();
    }
}`,
    },
    {
      lang: "Python", k: "py", file: "capacity.py",
      run: "python capacity.py",
      src: listing`"""capacity.py — the GATE1 bench as a script for your capacity review.

Every constant here is an assumption. Replace each one with a measurement.
"""
from math import ceil

# (stage, (p50, p99) in ms) — a dict means the value depends on a design choice
STAGES = [
    ("payment confirmed",       {"notify": (900, 3000), "query": (250, 900)}),
    ("order update + command",  (8, 40)),
    ("route lookup (Redis)",    (1, 4)),
    ("hand-off to access node", {"mq": (6, 60), "rpc": (3, 25)}),
    ("MQTT downlink to gate",   {"4g": (90, 450), "wired": (20, 80)}),
    ("controller + barrier",    (300, 500)),
]


def plan(lots=80_000, lanes=4, devices_per_lane=2, passes_per_hour=40, msgs_per_pass=8,
         keepalive_s=60, per_node_ceiling=200_000, pay_share=0.35, spare_node=True,
         confirm="notify", handoff="mq", network="4g"):
    conns = lots * lanes * devices_per_lane
    business = lots * lanes * passes_per_hour * msgs_per_pass / 3600
    exits = lots * (lanes / 2) * passes_per_hour / 3600
    nodes = ceil(conns / per_node_ceiling) + (1 if spare_node else 0)
    uplink = business / 2

    choice = {"payment confirmed": confirm,
              "hand-off to access node": handoff,
              "MQTT downlink to gate": network}
    budget = []
    for name, value in STAGES:
        p50, p99 = value[choice[name]] if isinstance(value, dict) else value
        budget.append((name, p50, p99))

    return {
        "connections":            conns,
        "heartbeats_per_s":       round(conns / keepalive_s),
        "business_msgs_per_s":    round(business),
        "access_nodes":           nodes,
        "per_node_after_failure": round(conns / (nodes - 1)) if nodes > 1 else None,
        "route_table_mib":        round(conns * 120 / 2**20, 1),
        "uplink_partitions":      max(4, ceil(uplink / 1500 / 4) * 4),
        "h5_gateway_qps":         round(exits * pay_share * 6),
        "p50_ms":                 sum(b[1] for b in budget),
        "p99_ms_upper_bound":     sum(b[2] for b in budget),   # sum of P99s: conservative
        "budget":                 budget,
    }


if __name__ == "__main__":
    for confirm in ("notify", "query"):
        p = plan(confirm=confirm)
        print(f"\n== payment confirmed by {confirm} ==")
        for key, value in p.items():
            if key != "budget":
                print(f"  {key:24s} {value}")
        worst = max(p["budget"], key=lambda b: b[2])
        verdict = "meets" if p["p99_ms_upper_bound"] <= 3000 else "misses"
        print(f"  worst stage: {worst[0]} (P99 {worst[2]} ms) -> {verdict} the 3 s target")`,
    },
  ],
};

/* ============ GATE2 · pr29 — the Netty access node, its lifecycle and the machine ============ */
CODE.pr29 = {
  note: {
    zh: "MqttAccessServer 是一个只实现 MQTT 子集的接入网关:准入控制放在 pipeline 最前面,在 TLS 握手之前就能拒绝;CONNECT 在进程内用 HMAC 验签,不做任何远程调用;PUBLISH 按车道哈希异步交给 RocketMQ,回调里才回 PUBACK;所有 Redis 调用都在独立线程池里,事件循环只做非阻塞的事。AccessNodeLifecycle 把它挂进 Spring Boot 的生命周期:先把就绪状态置为拒绝流量、从 Nacos 摘掉,再按速率断开连接。tune.sh 是这台机器需要的内核、句柄与 JVM 参数,以及一个用多个源 IP 做连接压测的写法。",
    en: "MqttAccessServer is an access gateway implementing only a subset of MQTT: admission control sits first in the pipeline so it can refuse before the TLS handshake; CONNECT is verified in-process with an HMAC and no remote call; PUBLISH goes to RocketMQ asynchronously, hashed by lane, with the PUBACK sent from the callback; every Redis call runs on a separate pool so the event loop only does non-blocking work. AccessNodeLifecycle hooks it into the Spring Boot lifecycle: mark readiness as refusing traffic and leave Nacos first, then close connections at a rate. tune.sh holds the kernel, file-descriptor and JVM settings the machine needs, plus a connection load test spread over several source IPs.",
  },
  tabs: [
    {
      lang: "Netty", k: "java", file: "MqttAccessServer.java",
      run: "netty-all 4.1 + netty-tcnative-boringssl-static + rocketmq-spring-boot-starter",
      src: listing`package com.example.park.access;

import io.netty.bootstrap.ServerBootstrap;
import io.netty.buffer.ByteBufUtil;
import io.netty.buffer.PooledByteBufAllocator;
import io.netty.buffer.Unpooled;
import io.netty.channel.*;
import io.netty.channel.epoll.Epoll;
import io.netty.channel.epoll.EpollEventLoopGroup;
import io.netty.channel.epoll.EpollServerSocketChannel;
import io.netty.channel.nio.NioEventLoopGroup;
import io.netty.channel.socket.SocketChannel;
import io.netty.channel.socket.nio.NioServerSocketChannel;
import io.netty.handler.codec.mqtt.*;
import io.netty.handler.ssl.SslContext;
import io.netty.handler.timeout.IdleStateEvent;
import io.netty.handler.timeout.IdleStateHandler;
import io.netty.util.AttributeKey;
import org.apache.rocketmq.client.producer.SendCallback;
import org.apache.rocketmq.client.producer.SendResult;
import org.apache.rocketmq.spring.core.RocketMQTemplate;
import org.springframework.messaging.support.MessageBuilder;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Pattern;

/**
 * A Netty access node speaking the subset of MQTT 3.1.1 a barrier needs:
 * CONNECT/CONNACK, PUBLISH QoS 0/1 + PUBACK, SUBSCRIBE (its own topic),
 * PINGREQ, DISCONNECT. No retained messages and no fan-out between devices:
 * uplink goes to RocketMQ, downlink arrives addressed to one device id.
 */
public final class MqttAccessServer {

    static final AttributeKey<String> DEVICE = AttributeKey.valueOf("deviceId");
    static final AttributeKey<Boolean> PENDING = AttributeKey.valueOf("admissionPending");

    private final AccessProperties props;
    private final SslContext ssl;                   // SslContextBuilder.forServer(...).sslProvider(SslProvider.OPENSSL)
    private final DeviceRouteRegistry routes;
    private final RocketMQTemplate mq;
    private final byte[] masterKey;                 // loaded from KMS at startup
    private final Map<String, Channel> channels = new ConcurrentHashMap<>();
    private final ExecutorService blocking = Executors.newFixedThreadPool(16);   // Redis calls live here
    private final Admission admission;
    private EventLoopGroup boss, workers;
    private Channel listener;

    public MqttAccessServer(AccessProperties props, SslContext ssl, DeviceRouteRegistry routes,
                            RocketMQTemplate mq, byte[] masterKey) {
        this.props = props; this.ssl = ssl; this.routes = routes; this.mq = mq; this.masterKey = masterKey;
        // handshakes/s this node can afford (≈ cores × 60% × 1000 / ms-per-handshake), queued at most 8 s
        this.admission = new Admission(Runtime.getRuntime().availableProcessors() * 600, 8);
    }

    public void start() throws InterruptedException {
        boolean epoll = Epoll.isAvailable();
        boss = epoll ? new EpollEventLoopGroup(1) : new NioEventLoopGroup(1);
        workers = epoll ? new EpollEventLoopGroup() : new NioEventLoopGroup();   // default 2 × cores
        ServerBootstrap b = new ServerBootstrap()
                .group(boss, workers)
                .channel(epoll ? EpollServerSocketChannel.class : NioServerSocketChannel.class)
                .option(ChannelOption.SO_BACKLOG, 65535)
                .childOption(ChannelOption.TCP_NODELAY, true)
                .childOption(ChannelOption.ALLOCATOR, PooledByteBufAllocator.DEFAULT)
                .childOption(ChannelOption.WRITE_BUFFER_WATER_MARK, new WriteBufferWaterMark(8 * 1024, 32 * 1024))
                .childHandler(new ChannelInitializer<SocketChannel>() {
                    @Override
                    protected void initChannel(SocketChannel ch) {
                        int keep = props.getKeepaliveSeconds();
                        ch.pipeline()
                          .addLast("admission", admission)                  // before TLS: refusing is cheap
                          .addLast("tls", ssl.newHandler(ch.alloc()))
                          .addLast("idle", new IdleStateHandler(keep * 3 / 2, 0, 0, TimeUnit.SECONDS))
                          .addLast("decoder", new MqttDecoder(props.getMaxMessageBytes()))
                          .addLast("encoder", MqttEncoder.INSTANCE)
                          .addLast("access", new AccessHandler());
                    }
                });
        listener = b.bind(props.getPort()).sync().channel();
    }

    /** Admit a new connection only while the handshake queue stays under the budget. */
    @ChannelHandler.Sharable
    static final class Admission extends ChannelInboundHandlerAdapter {
        private final long limit;
        private final AtomicLong pending = new AtomicLong();

        Admission(int handshakesPerSecond, int maxQueueSeconds) {
            this.limit = (long) handshakesPerSecond * maxQueueSeconds;
        }

        @Override
        public void channelActive(ChannelHandlerContext ctx) {
            if (pending.incrementAndGet() > limit) {
                pending.decrementAndGet();
                ctx.close();                        // refused before any TLS work: the client backs off
                return;
            }
            ctx.channel().attr(PENDING).set(Boolean.TRUE);
            ctx.channel().closeFuture().addListener(f -> finish(ctx.channel()));
            ctx.fireChannelActive();
            ctx.pipeline().remove(this);
        }

        void finish(Channel ch) {                   // CONNACK sent, or the channel died first
            if (Boolean.TRUE.equals(ch.attr(PENDING).getAndSet(Boolean.FALSE))) pending.decrementAndGet();
        }
    }

    final class AccessHandler extends SimpleChannelInboundHandler<MqttMessage> {

        @Override
        protected void channelRead0(ChannelHandlerContext ctx, MqttMessage msg) {
            if (msg.decoderResult().isFailure()) { ctx.close(); return; }       // too long or malformed
            switch (msg.fixedHeader().messageType()) {
                case CONNECT    -> onConnect(ctx, (MqttConnectMessage) msg);
                case PUBLISH    -> onPublish(ctx, (MqttPublishMessage) msg);
                case SUBSCRIBE  -> onSubscribe(ctx, (MqttSubscribeMessage) msg);
                case PUBACK     -> { }                                           // the business ack comes on up/ack
                case PINGREQ    -> ctx.writeAndFlush(new MqttMessage(
                                       new MqttFixedHeader(MqttMessageType.PINGRESP, false, MqttQoS.AT_MOST_ONCE, false, 0)));
                default         -> ctx.close();                                  // DISCONNECT and anything unexpected
            }
        }

        private void onConnect(ChannelHandlerContext ctx, MqttConnectMessage m) {
            String deviceId = m.payload().clientIdentifier();
            String user = m.payload().userName();                               // "deviceId|unixSeconds"
            byte[] pass = m.payload().passwordInBytes();
            boolean ok = user != null && pass != null && user.startsWith(deviceId + "|") && verify(deviceId, user, pass);
            ctx.writeAndFlush(MqttMessageBuilders.connAck()
                    .returnCode(ok ? MqttConnectReturnCode.CONNECTION_ACCEPTED
                                   : MqttConnectReturnCode.CONNECTION_REFUSED_BAD_USER_NAME_OR_PASSWORD)
                    .sessionPresent(false).build());
            admission.finish(ctx.channel());
            if (!ok) { ctx.close(); return; }

            ctx.channel().attr(DEVICE).set(deviceId);
            Channel old = channels.put(deviceId, ctx.channel());
            if (old != null && old != ctx.channel()) old.close();              // same node: the newest wins
            blocking.execute(() -> routes.claim(deviceId).ifPresent(previousNode ->
                    mq.convertAndSend(props.getControlTopic() + ":" + previousNode, "KICK|" + deviceId)));
        }

        /** password = hex(HMAC-SHA256(deviceSecret, userName)); deviceSecret = HMAC-SHA256(masterKey, deviceId). */
        private boolean verify(String deviceId, String user, byte[] password) {
            try {
                long ts = Long.parseLong(user.substring(user.indexOf('|') + 1));
                if (Math.abs(System.currentTimeMillis() / 1000 - ts) > 600) return false;      // replay window
                byte[] secret = hmac(masterKey, deviceId.getBytes(StandardCharsets.UTF_8));
                byte[] expected = HexFormat.of().formatHex(hmac(secret, user.getBytes(StandardCharsets.UTF_8)))
                                           .getBytes(StandardCharsets.US_ASCII);
                return MessageDigest.isEqual(expected, password);                               // constant time
            } catch (NumberFormatException e) {
                return false;
            }
        }

        private void onPublish(ChannelHandlerContext ctx, MqttPublishMessage m) {
            String device = ctx.channel().attr(DEVICE).get();
            String topic = m.variableHeader().topicName();
            String[] t = topic.split("/");                                     // park/{lot}/{lane}/{device}/up/{type}
            if (device == null || t.length != 6 || !"park".equals(t[0]) || !device.equals(t[3]) || !"up".equals(t[4])) {
                ctx.close();                                                    // ACL: only your own up/ topics
                return;
            }
            byte[] body = ByteBufUtil.getBytes(m.payload());                   // copy: the message is released on return
            int packetId = m.variableHeader().packetId();
            boolean qos1 = m.fixedHeader().qosLevel() == MqttQoS.AT_LEAST_ONCE;
            mq.asyncSendOrderly(props.getUplinkTopic() + ":" + t[5],
                    MessageBuilder.withPayload(body).setHeader("deviceId", device).setHeader("topic", topic).build(),
                    t[2],                                                       // hash key = laneId keeps lane order
                    new SendCallback() {
                        @Override public void onSuccess(SendResult r) { if (qos1) ctx.writeAndFlush(pubAck(packetId)); }
                        @Override public void onException(Throwable e) { }   // no PUBACK: the device resends it
                    });
        }

        private void onSubscribe(ChannelHandlerContext ctx, MqttSubscribeMessage m) {
            String device = ctx.channel().attr(DEVICE).get();
            if (device == null) { ctx.close(); return; }
            Pattern own = Pattern.compile("park/[^/]+/[^/]+/" + Pattern.quote(device) + "/down/cmd");
            int[] granted = m.payload().topicSubscriptions().stream()
                    .mapToInt(s -> own.matcher(s.topicName()).matches() ? Math.min(1, s.qualityOfService().value()) : 0x80)
                    .toArray();                                                 // 0x80 = refused
            ctx.writeAndFlush(new MqttSubAckMessage(
                    new MqttFixedHeader(MqttMessageType.SUBACK, false, MqttQoS.AT_MOST_ONCE, false, 0),
                    MqttMessageIdVariableHeader.from(m.variableHeader().messageId()),
                    new MqttSubAckPayload(granted)));
        }

        @Override
        public void userEventTriggered(ChannelHandlerContext ctx, Object evt) {
            if (evt instanceof IdleStateEvent) ctx.close();                    // nothing for 1.5 × keep-alive
        }

        @Override
        public void channelInactive(ChannelHandlerContext ctx) {
            String device = ctx.channel().attr(DEVICE).get();
            if (device != null && channels.remove(device, ctx.channel())) {
                blocking.execute(() -> routes.release(device));               // compare-and-delete in Redis
            }
        }

        @Override
        public void exceptionCaught(ChannelHandlerContext ctx, Throwable cause) {
            ctx.close();
        }
    }

    /** Called by this node's RocketMQ listener (tag = node id). False: the device is not here. */
    public boolean deliver(String deviceId, String topic, byte[] payload, int packetId) {
        Channel ch = channels.get(deviceId);
        if (ch == null || !ch.isActive() || !ch.isWritable()) return false;   // never buffer without bound
        ch.writeAndFlush(MqttMessageBuilders.publish()
                .topicName(topic).qos(MqttQoS.AT_LEAST_ONCE).retained(false).messageId(packetId)
                .payload(Unpooled.wrappedBuffer(payload)).build());
        return true;
    }

    public int connectionCount() { return channels.size(); }

    public void stopAccepting() { if (listener != null) listener.close().syncUninterruptibly(); }

    /** Close existing connections at a rate the rest of the fleet can absorb. */
    public void drain(int perSecond) throws InterruptedException {
        int batch = Math.max(1, perSecond / 10), n = 0;
        for (Channel ch : List.copyOf(channels.values())) {
            ch.close();
            if (++n % batch == 0) Thread.sleep(100);
        }
        workers.shutdownGracefully();
        boss.shutdownGracefully();
        blocking.shutdown();
    }

    static MqttMessage pubAck(int packetId) {
        return new MqttMessage(new MqttFixedHeader(MqttMessageType.PUBACK, false, MqttQoS.AT_MOST_ONCE, false, 2),
                               MqttMessageIdVariableHeader.from(packetId));
    }

    static byte[] hmac(byte[] key, byte[] data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(data);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}`,
    },
    {
      lang: "Spring Boot", k: "java", file: "AccessNodeLifecycle.java",
      run: "spring-cloud-starter-alibaba-nacos-discovery + spring-boot-starter-actuator",
      src: listing`package com.example.park.access;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.boot.availability.AvailabilityChangeEvent;
import org.springframework.boot.availability.ReadinessState;
import org.springframework.cloud.client.serviceregistry.Registration;
import org.springframework.cloud.client.serviceregistry.ServiceRegistry;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Component;

/**
 * Plugs the Netty access node into the Spring Boot lifecycle.
 *
 * start: bind 8883 once Redis, RocketMQ and Nacos clients are ready.
 * stop:  leave the load balancer and Nacos FIRST, then close connections at a
 *        controlled rate — never all at once (compare "graceful drain" with
 *        "process crash" on the GATE2 bench).
 */
@Component
public class AccessNodeLifecycle implements SmartLifecycle {

    private final MqttAccessServer server;
    private final ServiceRegistry<Registration> registry;
    private final Registration registration;
    private final ApplicationEventPublisher events;
    private final AccessProperties props;
    private volatile boolean running;

    public AccessNodeLifecycle(MqttAccessServer server, ServiceRegistry<Registration> registry,
                               Registration registration, ApplicationEventPublisher events,
                               AccessProperties props, MeterRegistry meters) {
        this.server = server;
        this.registry = registry;
        this.registration = registration;
        this.events = events;
        this.props = props;
        Gauge.builder("park.access.connections", server, MqttAccessServer::connectionCount)
             .tag("node", props.getNodeId())
             .register(meters);
    }

    @Override
    public void start() {
        try {
            server.start();
            running = true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("access node failed to bind", e);
        }
    }

    @Override
    public void stop(Runnable callback) {
        Thread drain = new Thread(() -> {
            try {
                // 1. readiness DOWN: the L4 balancer's health check stops sending new devices here
                AvailabilityChangeEvent.publish(events, this, ReadinessState.REFUSING_TRAFFIC);
                // 2. leave Nacos, so command-service and operators stop choosing this node
                registry.deregister(registration);
                Thread.sleep(props.getDeregisterGraceMillis());        // e.g. 10 s for both to notice
                // 3. stop accepting, then drain at a rate the rest of the fleet can absorb
                server.stopAccepting();
                server.drain(props.getDrainPerSecond());                // e.g. 2,000 connections a second
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } finally {
                running = false;
                callback.run();                                         // within timeout-per-shutdown-phase
            }
        }, "access-drain");
        drain.start();
    }

    @Override
    public void stop() {
        // SmartLifecycle beans are stopped through stop(Runnable)
    }

    @Override
    public boolean isRunning() {
        return running;
    }

    /** Highest phase: started last and stopped first, while Redis and RocketMQ clients still work. */
    @Override
    public int getPhase() {
        return Integer.MAX_VALUE;
    }
}`,
    },
    {
      lang: "Shell", k: "sh", file: "tune.sh",
      run: "sudo bash tune.sh   # 然后用 ss -s 与 /proc/sys/fs/file-nr 看连接和句柄",
      src: listing`#!/usr/bin/env bash
# tune.sh — one access node that must survive ~160,000 connections after a failover.
set -euo pipefail

# --- kernel ---------------------------------------------------------------
cat >/etc/sysctl.d/90-mqtt-access.conf <<'EOF'
fs.file-max = 2097152
fs.nr_open = 2097152
net.core.somaxconn = 65535
net.ipv4.tcp_max_syn_backlog = 65535
net.core.netdev_max_backlog = 16384
# idle MQTT connections: small default buffers, autotuning grows the busy ones
net.ipv4.tcp_rmem = 4096 16384 4194304
net.ipv4.tcp_wmem = 4096 16384 4194304
# total TCP memory in pages (4 KB): pressure at 4 GB, hard limit at 6 GB
net.ipv4.tcp_mem = 786432 1048576 1572864
EOF
sysctl --system

# --- file descriptors: systemd services ignore limits.conf, set it on the unit -----
mkdir -p /etc/systemd/system/park-access.service.d
printf '[Service]\nLimitNOFILE=1048576\n' >/etc/systemd/system/park-access.service.d/limits.conf
systemctl daemon-reload

# --- JVM ------------------------------------------------------------------------
# Netty's pooled buffers live in direct memory: size it explicitly, it is not the heap.
cat >/etc/park-access/jvm.options <<'EOF'
-Xms8g
-Xmx8g
-XX:MaxDirectMemorySize=8g
-XX:+UseZGC
-XX:+ZGenerational
-Dio.netty.allocator.type=pooled
-Dio.netty.leakDetection.level=simple
EOF

# --- checks ----------------------------------------------------------------------
ss -s                              # established connections
cat /proc/sys/fs/file-nr           # allocated / free / max file handles

# --- load test from separate machines ------------------------------------------
# One client IP has only ~64K ephemeral ports towards one server ip:port,
# so a million-connection test needs many source addresses.
for ip in 10.0.8.11 10.0.8.12 10.0.8.13; do
  emqtt_bench conn -h access-lb.internal -p 8883 -S \
    -c 60000 -i 2 -k 60 --ifaddr "$ip" &
done
wait`,
    },
  ],
};

/* ============ GATE3 · pr30 — the H5 page, the release service and the controller ============ */
CODE.pr30 = {
  note: {
    zh: "三段代码分别跑在车主的手机、平台和道闸上。ExitPay.vue 的重点是状态机:支付、等待、抬杆、求助——支付成功后先让后端主动查单,等待阶段 SSE 优先、断了退回带退避的轮询,5 秒没有结果就展示放行码;ExitReleaseService 用条件更新保证一次付款只生成一条指令,指令 ID 稳定、带 15 秒过期,2 秒没回执重发一次,再没有就转入求助并通知值班员;gate_cmd.c 在道闸上先查过期、再按指令 ID 去重、最后才动继电器,车来时主动探活,断网时本地验签放行码。",
    en: "The three listings run on the driver's phone, the platform and the barrier. ExitPay.vue is a state machine — pay, wait, lifted, help: after payment it has the backend query the order at once, prefers SSE while waiting and falls back to polling with backoff when the stream breaks, and shows the release code after five seconds without a result. ExitReleaseService turns one payment into exactly one command with a conditional update; the command id is stable and expires after 15 seconds, one resend follows two seconds of silence, and after that the order moves to help and the attendant is alerted. gate_cmd.c on the controller checks expiry, then de-duplicates by command id, and only then drives the relay; it probes the link when a car arrives and verifies a release code locally when the network is down.",
  },
  tabs: [
    {
      lang: "Vue 3", k: "vue", file: "ExitPay.vue",
      run: "npm i qrcode && npx vite build   # 产物放 CDN,/api 走网关",
      src: listing`<template>
  <main class="exit">
    <section v-if="state === 'loading'">正在查询这条车道上的车辆…</section>

    <section v-else-if="state === 'pay'">
      <h1>{{ order.plate }}</h1>
      <p>停车 {{ order.minutes }} 分钟,应付 <b>{{ (order.feeCents / 100).toFixed(2) }}</b> 元</p>
      <button :disabled="paying" @click="pay">{{ paying ? '支付中…' : '确认支付' }}</button>
    </section>

    <section v-else-if="state === 'waiting'">
      <p>支付成功,正在抬杆…</p>
      <progress :value="elapsed" max="5" />
    </section>

    <section v-else-if="state === 'opened'">
      <h1>已抬杆,一路顺风</h1>
    </section>

    <section v-else-if="state === 'help'">
      <h1>道闸没有响应</h1>
      <p>请把放行码对准出口扫码器;值班员也已收到通知。</p>
      <img v-if="releaseQr" :src="releaseQr" alt="release code" />
    </section>

    <section v-else>{{ error }}</section>
  </main>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import QRCode from 'qrcode'

// the QR code printed on the lane: https://pay.example.com/exit?lot=GZ0001&lane=L03
const query = new URLSearchParams(location.search)
const lot = query.get('lot')
const lane = query.get('lane')

const state = ref('loading')          // loading → pay → waiting → opened | help
const order = ref(null)
const paying = ref(false)
const elapsed = ref(0)
const releaseQr = ref('')
const error = ref('')
let source = null
let ticker = null
let releaseCode = ''                  // fetched right after payment, shown only if help is needed

async function api(path, init = {}) {
  const res = await fetch('/api/v1' + path, { headers: { 'Content-Type': 'application/json' }, ...init })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.json()
}

onMounted(async () => {
  try {
    order.value = await api(\`/exits/pending?lot=$\{lot}&lane=$\{lane}\`)
    state.value = 'pay'
  } catch (e) {
    error.value = '没有找到这条车道上的车辆,请稍后再扫一次'
    state.value = 'error'
  }
})

function invokeWechatPay(args) {
  return new Promise((resolve, reject) => {
    const call = () => WeixinJSBridge.invoke('getBrandWCPayRequest', args, (r) =>
      r.err_msg === 'get_brand_wcpay_request:ok' ? resolve() : reject(new Error(r.err_msg)))
    if (typeof WeixinJSBridge === 'undefined') {
      document.addEventListener('WeixinJSBridgeReady', call, { once: true })
    } else {
      call()
    }
  })
}

async function pay() {
  paying.value = true
  try {
    const args = await api(\`/pay/wechat/$\{order.value.id}\`, { method: 'POST' })  // appId, timeStamp, package, paySign…
    await invokeWechatPay(args)
    // don't wait for the channel's notification: ask the backend to query the order now.
    // The reply already carries the offline release code, while the phone still has signal.
    const confirmed = await api(\`/exits/$\{order.value.id}/confirm\`, { method: 'POST' })
    releaseCode = confirmed.releaseCode
    waitForBarrier(order.value.id)
  } catch (e) {
    paying.value = false              // cancelled or failed: stay on the pay screen
  }
}

function waitForBarrier(id) {
  state.value = 'waiting'
  const started = Date.now()
  ticker = setInterval(() => {
    elapsed.value = (Date.now() - started) / 1000
    if (elapsed.value >= 5 && state.value === 'waiting') showHelp(id)   // the server says HELP at ~4 s too
  }, 200)

  if ('EventSource' in window) {
    source = new EventSource(\`/api/v1/exits/$\{id}/events\`)
    source.addEventListener('released', done)
    source.addEventListener('help', () => showHelp(id))
    source.onerror = () => { source.close(); source = null; poll(id, 500) }   // proxy cut the stream
  } else {
    poll(id, 500)
  }
}

async function poll(id, delay) {
  if (state.value !== 'waiting') return
  try {
    const { status } = await api(\`/exits/$\{id}\`)
    if (status === 'RELEASED') return done()
    if (status === 'HELP') return showHelp(id)
  } catch (e) {
    // the phone's own network blinked: keep trying
  }
  setTimeout(() => poll(id, Math.min(delay * 1.5, 3000)), delay)
}

async function showHelp(id) {
  if (state.value === 'help' || state.value === 'opened') return
  state.value = 'help'
  // "lane|order|expiry|hmac", verified offline by the lane scanner — a basement may have no signal now
  const code = releaseCode || (await api(\`/exits/$\{id}/release-code\`)).code
  releaseQr.value = await QRCode.toDataURL(code)            // rendered locally, no network needed
}

function done() {
  state.value = 'opened'
  cleanup()
}

function cleanup() {
  clearInterval(ticker)
  if (source) source.close()
}

// the WeChat in-app browser pauses pages in the background: re-check on return
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.value === 'waiting') poll(order.value.id, 0)
})

onBeforeUnmount(cleanup)
</script>`,
    },
    {
      lang: "Spring Boot", k: "java", file: "ExitReleaseService.java",
      run: "Spring Boot 3 + spring-jdbc + rocketmq-spring-boot-starter",
      src: listing`package com.example.park.exit;

import org.apache.rocketmq.client.producer.SendCallback;
import org.apache.rocketmq.client.producer.SendResult;
import org.apache.rocketmq.spring.core.RocketMQTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Payment → exactly one command → a lifted barrier, or a way out when it does not lift.
 *
 *   exit_order.status    UNPAID → PAID → RELEASED        (PAID → HELP → RELEASED)
 *   gate_command.status  CREATED → SENT → ACKED           (past expire_at: EXPIRED)
 */
@Service
public class ExitReleaseService {

    private static final long EXPIRY_MS = 15_000;
    private static final long ACK_WAIT_MS = 2_000;

    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final PayChannel pay;                  // WeChat Pay / Alipay: query by out_trade_no
    private final DeviceRouteRegistry routes;
    private final RocketMQTemplate mq;
    private final ExitEvents events;               // SSE emitters keyed by order id
    private final byte[] laneRootKey;              // from KMS; per-lane keys are derived from it
    // in-memory timers are lost on restart: a sweeper job moves SENT commands past expire_at to EXPIRED
    private final ScheduledExecutorService timers = Executors.newScheduledThreadPool(2);

    public ExitReleaseService(JdbcTemplate jdbc, TransactionTemplate tx, PayChannel pay, DeviceRouteRegistry routes,
                              RocketMQTemplate mq, ExitEvents events, byte[] laneRootKey) {
        this.jdbc = jdbc; this.tx = tx; this.pay = pay; this.routes = routes;
        this.mq = mq; this.events = events; this.laneRootKey = laneRootKey;
    }

    /** The H5 page reports success: ask the channel instead of waiting for its notification. */
    public void confirmFromPage(long orderId) {
        ExitOrder o = ExitOrder.load(jdbc, orderId);
        pay.query(o.outTradeNo())
           .filter(PayResult::success)
           .ifPresent(r -> markPaid(o, r.transactionId()));
    }

    /** The channel's asynchronous notification. It WILL arrive more than once. */
    public void onPayNotify(String outTradeNo, String transactionId) {
        markPaid(ExitOrder.loadByTradeNo(jdbc, outTradeNo), transactionId);
        // the controller replies SUCCESS whether or not this call changed anything
    }

    private void markPaid(ExitOrder o, String transactionId) {
        tx.executeWithoutResult(status -> {
            int changed = jdbc.update(
                    "UPDATE exit_order SET status = 'PAID', pay_tx_id = ?, paid_at = NOW(3) " +
                    "WHERE id = ? AND status = 'UNPAID'", transactionId, o.id());
            if (changed == 0) return;                          // page query and notify raced: one of them won
            String commandId = "c" + o.id();                   // stable: every resend carries the same id
            long expireAt = System.currentTimeMillis() + EXPIRY_MS;
            jdbc.update("INSERT INTO gate_command (id, order_id, device_id, status, expire_at_ms) " +
                        "VALUES (?, ?, ?, 'CREATED', ?)", commandId, o.id(), o.gateDeviceId(), expireAt);
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() { send(o, commandId, expireAt, 1); }
            });
        });
    }

    private void send(ExitOrder o, String commandId, long expireAt, int attempt) {
        String node = routes.lookup(o.gateDeviceId()).orElse(null);
        if (node == null) { toHelp(o, "device-offline"); return; }
        String payload = commandId + "|OPEN|" + expireAt;                   // parsed by gate_cmd.c
        mq.asyncSend("park-downlink:" + node,                               // tag = the node holding the device
                MessageBuilder.withPayload(payload).setHeader("deviceId", o.gateDeviceId()).build(),
                new SendCallback() {
                    @Override public void onSuccess(SendResult r) { }
                    @Override public void onException(Throwable e) { toHelp(o, "queue-unavailable"); }
                });
        jdbc.update("UPDATE gate_command SET status = 'SENT', attempts = ? " +
                    "WHERE id = ? AND status IN ('CREATED', 'SENT')", attempt, commandId);
        timers.schedule(() -> checkAck(o, commandId, expireAt, attempt), ACK_WAIT_MS, TimeUnit.MILLISECONDS);
    }

    private void checkAck(ExitOrder o, String commandId, long expireAt, int attempt) {
        String s = jdbc.queryForObject("SELECT status FROM gate_command WHERE id = ?", String.class, commandId);
        if ("ACKED".equals(s)) return;
        if (attempt == 1 && System.currentTimeMillis() + ACK_WAIT_MS < expireAt) {
            send(o, commandId, expireAt, 2);            // once more: the controller de-duplicates by id
        } else {
            toHelp(o, "no-ack");                        // the command itself simply expires at 15 s
        }
    }

    /** up/ack bridged in from the access tier: "c81|OPENED". */
    public void onGateAck(String commandId, String result) {
        int changed = jdbc.update("UPDATE gate_command SET status = 'ACKED', result = ? " +
                                  "WHERE id = ? AND status = 'SENT'", result, commandId);
        if (changed == 1 && "OPENED".equals(result)) {
            long orderId = Long.parseLong(commandId.substring(1));
            jdbc.update("UPDATE exit_order SET status = 'RELEASED' " +
                        "WHERE id = ? AND status IN ('PAID', 'HELP')", orderId);
            events.send(orderId, "released");
        }
    }

    private void toHelp(ExitOrder o, String reason) {
        if (jdbc.update("UPDATE exit_order SET status = 'HELP' WHERE id = ? AND status = 'PAID'", o.id()) == 1) {
            events.send(o.id(), "help");
            mq.convertAndSend("park-attendant:" + o.lotId(), o.laneId() + "|" + o.id() + "|" + reason);
        }
    }

    /** "lane|order|expiry|hmac" — the lane scanner verifies it offline with the same per-lane key. */
    public String releaseCode(long orderId) {
        ExitOrder o = ExitOrder.load(jdbc, orderId);
        if (!"PAID".equals(o.status()) && !"HELP".equals(o.status())) {
            throw new IllegalStateException("order " + orderId + " is not paid");
        }
        long expiry = Instant.now().plusSeconds(120).getEpochSecond();
        String body = o.laneId() + "|" + o.id() + "|" + expiry;
        byte[] laneKey = hmac(laneRootKey, o.laneId().getBytes(StandardCharsets.UTF_8));   // provisioned on the lane
        return body + "|" + HexFormat.of().formatHex(hmac(laneKey, body.getBytes(StandardCharsets.UTF_8)));
    }

    private static byte[] hmac(byte[] key, byte[] data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(data);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}`,
    },
    {
      lang: "C", k: "c", file: "gate_cmd.c",
      run: "arm-linux-gnueabihf-gcc -O2 gate_cmd.c board.c -lmbedcrypto -o gate_cmd",
      src: listing`/* gate_cmd.c — the barrier controller's side of GATE3.
 *
 * Three promises: never execute a command late, never execute one twice, and
 * still let a paid car out when the network is gone. Only the callbacks are
 * shown; the MQTT client is whatever the board ships with (Paho Embedded C,
 * lwIP's MQTT app, libmosquitto on embedded Linux).
 */
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "mbedtls/md.h"

#define DEDUP_N  32
#define ID_LEN   24

static const char *LANE_ID   = "GZ0001-L03";
static const char *TOPIC_ACK = "park/GZ0001/L03/G-0317/up/ack";

static char    recent[DEDUP_N][ID_LEN];     /* ring of ids already executed */
static int     recent_pos;
static uint8_t lane_key[32];                /* per-lane key, written at installation */

/* provided by the board support package */
extern int64_t now_ms(void);                /* NTP-disciplined wall clock; 0 until synced */
extern int     relay_open_pulse(void);      /* 0 = the barrier started moving */
extern void    mqtt_publish(const char *topic, const char *payload, int qos);
extern void    mqtt_ping_now(void);         /* PINGREQ now; the client reconnects if no PINGRESP */
extern void    log_offline_release(const char *order_id);

static int seen(const char *id)
{
    for (int i = 0; i < DEDUP_N; i++)
        if (recent[i][0] && strncmp(recent[i], id, ID_LEN) == 0) return 1;
    return 0;
}

static void remember(const char *id)
{
    strncpy(recent[recent_pos], id, ID_LEN - 1);
    recent[recent_pos][ID_LEN - 1] = '\0';
    recent_pos = (recent_pos + 1) % DEDUP_N;
}

/* park/{lot}/{lane}/{device}/down/cmd — payload "c81|OPEN|1757822400123" (id|action|expire_at_ms) */
void on_command(const char *payload, int len)
{
    char buf[96], id[ID_LEN], action[8], ack[64];
    long long expire_at;

    if (len <= 0 || len >= (int)sizeof buf) return;
    memcpy(buf, payload, (size_t)len);
    buf[len] = '\0';
    if (sscanf(buf, "%23[^|]|%7[^|]|%lld", id, action, &expire_at) != 3) return;

    int64_t now = now_ms();
    if (now == 0 || now > expire_at) {                  /* 1. never late — and never on an unsynced clock */
        snprintf(ack, sizeof ack, "%s|EXPIRED", id);
    } else if (seen(id)) {                              /* 2. QoS 1 redelivery or a server resend: */
        snprintf(ack, sizeof ack, "%s|OPENED", id);     /*    answer again, do not move the barrier again */
    } else if (strcmp(action, "OPEN") == 0 && relay_open_pulse() == 0) {
        remember(id);
        snprintf(ack, sizeof ack, "%s|OPENED", id);
    } else {
        snprintf(ack, sizeof ack, "%s|FAILED", id);
    }
    mqtt_publish(TOPIC_ACK, ack, 1);                    /* 3. the business ack the platform waits for */
}

/* The plate camera or the ground loop saw a car at the exit. Prove the link is
 * alive NOW — while the driver is still paying — instead of discovering a
 * half-open socket when the open command disappears into it. */
void on_vehicle_detected(void)
{
    mqtt_ping_now();
}

static int equal_ct(const char *a, const char *b, size_t n)   /* constant-time compare */
{
    unsigned char d = 0;
    for (size_t i = 0; i < n; i++) d |= (unsigned char)(a[i] ^ b[i]);
    return d == 0;
}

/* The driver's H5 page shows "GZ0001-L03|8812345|1757822520|<64 hex>" as a QR
 * code and the lane scanner hands the text here. No network is needed. */
int on_release_code(const char *code)
{
    char lane[ID_LEN], order[ID_LEN], mac_hex[65], body[80], calc[65];
    long long expiry;
    unsigned char mac[32];

    if (sscanf(code, "%23[^|]|%23[^|]|%lld|%64s", lane, order, &expiry, mac_hex) != 4) return 0;
    if (strcmp(lane, LANE_ID) != 0) return 0;                      /* issued for another lane */
    int64_t now = now_ms();
    if (now == 0 || now / 1000 > expiry) return 0;                 /* expired, or clock unknown */
    if (seen(order)) return 0;                                     /* one code, one exit */

    int n = snprintf(body, sizeof body, "%s|%s|%lld", lane, order, expiry);
    const mbedtls_md_info_t *md = mbedtls_md_info_from_type(MBEDTLS_MD_SHA256);
    if (mbedtls_md_hmac(md, lane_key, sizeof lane_key, (const unsigned char *)body, (size_t)n, mac) != 0) return 0;
    for (int i = 0; i < 32; i++) sprintf(calc + 2 * i, "%02x", mac[i]);
    if (strlen(mac_hex) != 64 || !equal_ct(calc, mac_hex, 64)) return 0;

    if (relay_open_pulse() != 0) return 0;
    remember(order);
    log_offline_release(order);            /* uploaded later so billing can reconcile */
    return 1;
}`,
    },
  ],
};

/* ============ PK1 · pr31 — matchmaking service, atomic pairing and configuration ============ */
CODE.pr31 = {
  note: {
    zh: "匹配的三块:MatchService 每 200 毫秒按等待时长从老到新扫一遍每个词书池,窗口随等待变宽,超过 8 秒给机器人对手;真正「取出一对」的动作在 match_pair.lua 里原子执行——多个匹配实例同时跑也不会把同一个人配进两个房间,两个键用 {book} 哈希标签落在同一个 Redis Cluster 槽里。application.yml 里,HTTP 接口走 Spring Cloud Gateway 并由 Sentinel 限流,而一百万条 WebSocket 由 L4 负载均衡直接送到 conn-gateway,网关里那条 ws 路由只留给测试环境。",
    en: "Matchmaking in three pieces. MatchService sweeps each word-list pool every 200 ms from the longest wait down, widening the window with time and serving a bot opponent after eight seconds; the actual 'take two players out' runs atomically in match_pair.lua, so several matcher instances never put one player into two rooms, and the {book} hash tag keeps both keys in one Redis Cluster slot. In application.yml the HTTP APIs go through Spring Cloud Gateway with Sentinel flow control, while the million WebSockets travel from the L4 balancer straight to conn-gateway — the gateway's ws route is kept for staging only.",
  },
  tabs: [
    {
      lang: "Spring Boot", k: "java", file: "MatchService.java",
      run: "Spring Boot 3 + spring-boot-starter-data-redis;Lua 脚本放在 resources/lua/",
      src: listing`package com.example.pk.match;

import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations.TypedTuple;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;

/**
 * Matchmaking for word battles — one pool per word list (junior, cet4, ielts …).
 *
 *   match:{book}:pool    sorted set: member = userId, score = rating
 *   match:{book}:since   sorted set: member = userId, score = enqueue time (ms)
 *
 * The {book} hash tag keeps both keys in one Redis Cluster slot, so the Lua
 * script can change them atomically. Several match-service instances may run
 * this loop at once: a player can only ever be taken out of a pool once.
 */
@Service
public class MatchService {

    private final StringRedisTemplate redis;
    private final RoomClient rooms;              // battle-service: node chosen by consistent hash on roomId
    private final GatewayNotifier gateway;       // MatchFound over the player's long connection
    private final MatchProperties props;         // books, initial-window, widen-per-second, bot-after-ms
    private final DefaultRedisScript<List> pair = new DefaultRedisScript<>();

    public MatchService(StringRedisTemplate redis, RoomClient rooms, GatewayNotifier gateway, MatchProperties props) {
        this.redis = redis;
        this.rooms = rooms;
        this.gateway = gateway;
        this.props = props;
        pair.setLocation(new ClassPathResource("lua/match_pair.lua"));
        pair.setResultType(List.class);
    }

    private static String pool(String book)  { return "match:{" + book + "}:pool"; }
    private static String since(String book) { return "match:{" + book + "}:since"; }

    /** POST /api/v1/match — the player taps "开始 PK". */
    public void enqueue(String userId, String book, int rating) {
        redis.opsForZSet().add(pool(book), userId, rating);
        redis.opsForZSet().addIfAbsent(since(book), userId, System.currentTimeMillis());  // tapping twice keeps your place
    }

    public void cancel(String userId, String book) {
        redis.opsForZSet().remove(pool(book), userId);
        redis.opsForZSet().remove(since(book), userId);
    }

    /** Every 200 ms, longest wait first: window = initial + widening × seconds waited. */
    @Scheduled(fixedDelay = 200)
    public void tick() {
        long now = System.currentTimeMillis();
        for (String book : props.getBooks()) {
            Set<TypedTuple<String>> oldest = redis.opsForZSet().rangeWithScores(since(book), 0, 49);
            if (oldest == null) continue;
            for (TypedTuple<String> waiting : oldest) {
                String userId = waiting.getValue();
                long waitedMs = now - waiting.getScore().longValue();
                // the longer-waiting player's window decides, as on the bench
                double window = props.getInitialWindow() + props.getWidenPerSecond() * waitedMs / 1000.0;
                List<?> found = redis.execute(pair, List.of(pool(book), since(book)), userId, String.valueOf(window));
                if (found != null && found.size() == 4) {
                    startRoom(book, (String) found.get(0), (String) found.get(2));
                } else if (waitedMs >= props.getBotAfterMs() && takeAlone(book, userId)) {
                    startRoom(book, userId, null);                       // a bot: the real rating will not move
                }
            }
        }
    }

    private boolean takeAlone(String book, String userId) {
        Long removed = redis.opsForZSet().remove(pool(book), userId);    // 0: another instance just paired them
        redis.opsForZSet().remove(since(book), userId);
        return removed != null && removed > 0;
    }

    private void startRoom(String book, String a, String b) {
        boolean bot = b == null;
        String roomId = rooms.create(book, a, b);                         // picks 10 questions for both levels
        gateway.push(a, MatchFound.of(roomId, b, bot));
        if (!bot) gateway.push(b, MatchFound.of(roomId, a, false));
    }
}`,
    },
    {
      lang: "Lua", k: "lua", file: "match_pair.lua",
      run: "redis-cli -c --eval match_pair.lua match:{cet4}:pool match:{cet4}:since , u1001 150",
      src: listing`-- match_pair.lua — atomically pair one waiting player with the nearest rating.
--
-- KEYS[1] = match:{book}:pool    (score = rating)
-- KEYS[2] = match:{book}:since   (score = enqueue time)
-- ARGV[1] = userId of the longest-waiting player
-- ARGV[2] = that player's current window, in rating points
--
-- Returns { me, myRating, other, otherRating } with both removed from the pool,
-- or an empty table when nobody fits yet (or "me" was already taken).

local me = ARGV[1]
local window = tonumber(ARGV[2])

local score = redis.call('ZSCORE', KEYS[1], me)
if not score then
  return {}                                   -- another matcher instance got here first
end
local rating = tonumber(score)

-- first member that is not me, from a WITHSCORES reply { member, score, member, score, ... }
local function firstOther(reply)
  for i = 1, #reply, 2 do
    if reply[i] ~= me then
      return reply[i], tonumber(reply[i + 1])
    end
  end
  return nil, nil
end

local upId, upScore = firstOther(redis.call('ZRANGEBYSCORE', KEYS[1],
  tostring(rating), tostring(rating + window), 'WITHSCORES', 'LIMIT', 0, 2))
local downId, downScore = firstOther(redis.call('ZREVRANGEBYSCORE', KEYS[1],
  tostring(rating), tostring(rating - window), 'WITHSCORES', 'LIMIT', 0, 2))

local other, otherScore = upId, upScore
if downId and (not upId or (rating - downScore) < (upScore - rating)) then
  other, otherScore = downId, downScore
end
if not other then
  return {}
end

redis.call('ZREM', KEYS[1], me, other)
redis.call('ZREM', KEYS[2], me, other)
return { me, tostring(rating), other, tostring(otherScore) }`,
    },
    {
      lang: "YAML", k: "yaml", file: "application.yml",
      run: "pk-gateway、match-service、settle-service 共用;按 --spring.profiles.active 选择",
      src: listing`# ---------------------------------------------------------------
# pk-gateway — HTTP APIs for the apps (login, word lists, match,
# leaderboards). NOT the million WebSockets: in production the L4
# balancer sends wss:// straight to conn-gateway, so this service
# never holds a long-lived socket.
# ---------------------------------------------------------------
server:
  port: 8080

spring:
  application:
    name: pk-gateway
  cloud:
    nacos:
      discovery:
        server-addr: nacos.internal:8848
        namespace: pk-prod
    sentinel:
      transport:
        dashboard: sentinel.internal:8858
      datasource:
        gw-flow:
          nacos:
            server-addr: nacos.internal:8848
            data-id: pk-gateway-flow-rules   # e.g. /api/v1/match at 6,000 QPS: peak is 5,000 players a second
            rule-type: gw-flow
    gateway:
      routes:
        - id: match
          uri: lb://match-service
          predicates:
            - Path=/api/v1/match/**
        - id: books
          uri: lb://word-service
          predicates:
            - Path=/api/v1/books/**
        - id: rank
          uri: lb://rank-service
          predicates:
            - Path=/api/v1/rank/**
        # Staging only. A WebSocket through the gateway is convenient for a few
        # hundred testers and wrong for a million players: every socket would be
        # held twice and every battle frame would take one more hop.
        # - id: battle-ws
        #   uri: lb:ws://conn-gateway
        #   predicates:
        #     - Path=/ws

---
spring:
  config:
    activate:
      on-profile: match
  application:
    name: match-service
  data:
    redis:
      cluster:
        nodes: redis-0.internal:6379,redis-1.internal:6379,redis-2.internal:6379

pk:
  match:
    books: [junior, senior, cet4, cet6, kaoyan, ielts]   # six pools, as on the bench
    initial-window: 50
    widen-per-second: 50
    bot-after-ms: 8000

---
spring:
  config:
    activate:
      on-profile: settle
  application:
    name: settle-service

rocketmq:
  name-server: rocketmq-ns.internal:9876
  # consumed with @RocketMQMessageListener(topic = "pk-settle", consumerGroup = "pk-settle");
  # the room id is the idempotency key — a redelivered result must not add points twice`,
    },
  ],
};

/* ============ PK2 · pr32 — the envelope, the gateway handler and the room actor ============ */
CODE.pr32 = {
  note: {
    zh: "三段代码对应协议的三层:battle.proto 定义信封与消息——题目里没有正确答案,字段号永不复用,老客户端会跳过不认识的字段;BattleWsHandler 是长连接网关,只做鉴权、编解码、读取内核 RTT,并在同一台机器的时钟上记下题目下发与作答到达的时刻;RoomActor 在房间自己的单线程执行器里判题:用「补偿 + 区间校验」算出用时,记事件日志以便续局,缺口大就发快照,结束后把结局交给 RocketMQ。",
    en: "The three listings match the protocol's three layers. battle.proto defines the envelope and the messages — a question never carries the correct answer, field numbers are never reused, and old clients skip fields they do not know. BattleWsHandler is the connection gateway: it authenticates, encodes, reads the kernel RTT, and records on one machine's clock when a question was flushed and when the answer arrived. RoomActor judges on the room's own single-threaded executor: compensation plus a range check gives the answer time, an event log makes resuming possible with a snapshot for large gaps, and the result goes to RocketMQ at the end.",
  },
  tabs: [
    {
      lang: "Protobuf", k: "proto", file: "battle.proto",
      run: "protoc --java_out=src/main/java --kotlin_out=src/main/kotlin --swift_out=Sources battle.proto",
      src: listing`syntax = "proto3";

package pk.battle.v1;

option java_package = "com.example.pk.proto";
option java_multiple_files = true;

// Every binary WebSocket frame carries exactly one Envelope.
message Envelope {
  uint32 seq = 1;              // server → client: room sequence, starts at 1
  uint32 ack = 2;              // highest seq the sender has processed
  MsgType type = 3;
  int64 server_ts = 4;         // server clock in ms, set only on server → client frames

  oneof body {
    Question question = 10;
    Answer answer = 11;
    RoundResult round_result = 12;
    Resume resume = 13;
    Snapshot snapshot = 14;
    MatchFound match_found = 15;
    Ping ping = 16;
  }
  // Field numbers are forever: never reuse one. New messages take 17, 18 …
  // and old clients simply skip fields they do not know.
}

enum MsgType {
  MSG_TYPE_UNSPECIFIED = 0;
  QUESTION = 1;
  ANSWER = 2;
  ROUND_RESULT = 3;
  RESUME = 4;
  SNAPSHOT = 5;
  MATCH_FOUND = 6;
  PING = 7;
}

message Question {
  string room_id = 1;
  uint32 q_index = 2;            // 1 … 10
  string word = 3;
  repeated string choices = 4;   // four definitions, shuffled per room
  uint32 deadline_ms = 5;        // relative to this envelope's server_ts, normally 10000
  string audio_url = 6;          // on the CDN, preloaded during the countdown
  // no correct_choice here: the answer leaves the server only in RoundResult
}

message Answer {
  uint32 q_index = 1;
  uint32 choice = 2;             // 0 … 3
  uint32 client_elapsed_ms = 3;  // a claim, checked against the server's own observation
}

message RoundResult {
  uint32 q_index = 1;
  uint32 correct_choice = 2;     // revealed only now
  repeated PlayerScore scores = 3;
}

message PlayerScore {
  string user_id = 1;
  bool correct = 2;
  uint32 judged_elapsed_ms = 3;
  uint32 points = 4;
  uint32 total = 5;
}

message Resume {
  string room_id = 1;
  uint32 last_seq = 2;           // the last server seq this client processed
}

message Snapshot {
  string room_id = 1;
  uint32 q_index = 2;
  uint32 remaining_ms = 3;
  repeated PlayerScore scores = 4;
  Question current = 5;
}

message MatchFound {
  string room_id = 1;
  string opponent_name = 2;
  uint32 opponent_rating = 3;
  bool bot = 4;
}

message Ping {
  int64 client_ts = 1;
}`,
    },
    {
      lang: "Netty", k: "java", file: "BattleWsHandler.java",
      run: "netty-all 4.1(epoll 传输)+ protobuf-java",
      src: listing`package com.example.pk.gateway;

import com.example.pk.proto.Envelope;
import io.netty.buffer.ByteBufUtil;
import io.netty.buffer.Unpooled;
import io.netty.channel.*;
import io.netty.channel.epoll.EpollSocketChannel;
import io.netty.channel.socket.SocketChannel;
import io.netty.handler.codec.http.*;
import io.netty.handler.codec.http.websocketx.*;
import io.netty.handler.ssl.SslContext;
import io.netty.handler.timeout.IdleStateEvent;
import io.netty.handler.timeout.IdleStateHandler;
import io.netty.util.AttributeKey;

import java.util.concurrent.TimeUnit;

/**
 * conn-gateway: TLS → HTTP upgrade → WebSocket → Protobuf envelopes.
 *
 * The gateway knows nothing about the game. It authenticates the upgrade,
 * answers pings, reads the kernel's RTT, and stamps two times on ONE clock —
 * this machine's: when a question was flushed to the player and when the
 * answer arrived. The battle node judges with those two numbers.
 */
public final class BattleWsHandler extends SimpleChannelInboundHandler<WebSocketFrame> {

    static final AttributeKey<String> USER = AttributeKey.valueOf("userId");
    static final AttributeKey<long[]> QUESTION_SENT = AttributeKey.valueOf("questionSent");   // {qIndex, nanoTime}

    public static void install(SocketChannel ch, SslContext ssl, TokenVerifier tokens, RoomRouter rooms, UserRoutes routes) {
        ch.pipeline()
          .addLast(ssl.newHandler(ch.alloc()))
          .addLast(new HttpServerCodec())
          .addLast(new HttpObjectAggregator(8192))
          .addLast(new AuthOnUpgrade(tokens))
          .addLast(new WebSocketServerProtocolHandler(WebSocketServerProtocolConfig.newBuilder()
                  .websocketPath("/ws")
                  .maxFramePayloadLength(16 * 1024)       // an answer is ~21 bytes: refuse anything absurd
                  .build()))                               // also answers WebSocket PING control frames
          .addLast(new WebSocketFrameAggregator(16 * 1024))
          .addLast(new IdleStateHandler(90, 0, 0, TimeUnit.SECONDS))
          .addLast(new BattleWsHandler(rooms, routes));
    }

    /** Verify the app's token from the Authorization header before any WebSocket exists. */
    static final class AuthOnUpgrade extends ChannelInboundHandlerAdapter {
        private final TokenVerifier tokens;

        AuthOnUpgrade(TokenVerifier tokens) {
            this.tokens = tokens;
        }

        @Override
        public void channelRead(ChannelHandlerContext ctx, Object msg) {
            if (msg instanceof FullHttpRequest req) {
                String auth = req.headers().get(HttpHeaderNames.AUTHORIZATION, "");
                String userId = auth.startsWith("Bearer ") ? tokens.verify(auth.substring(7)) : null;   // local JWT check
                if (userId == null) {
                    req.release();
                    ctx.writeAndFlush(new DefaultFullHttpResponse(HttpVersion.HTTP_1_1, HttpResponseStatus.UNAUTHORIZED))
                       .addListener(ChannelFutureListener.CLOSE);
                    return;
                }
                ctx.channel().attr(USER).set(userId);
                ctx.fireChannelRead(msg);
                ctx.pipeline().remove(this);
                return;
            }
            ctx.fireChannelRead(msg);
        }
    }

    private final RoomRouter rooms;     // roomId → battle node: consistent hash over the Nacos instance list
    private final UserRoutes routes;    // Redis: userId → this gateway node

    BattleWsHandler(RoomRouter rooms, UserRoutes routes) {
        this.rooms = rooms;
        this.routes = routes;
    }

    @Override
    public void userEventTriggered(ChannelHandlerContext ctx, Object evt) {
        if (evt instanceof WebSocketServerProtocolHandler.HandshakeComplete) {
            routes.bind(ctx.channel().attr(USER).get(), ctx.channel());   // local map + async Redis write
        } else if (evt instanceof IdleStateEvent) {
            ctx.close();                                                   // 90 s without a byte: gone
        }
    }

    @Override
    protected void channelRead0(ChannelHandlerContext ctx, WebSocketFrame frame) throws Exception {
        if (!(frame instanceof BinaryWebSocketFrame)) { ctx.close(); return; }    // text frames are not the protocol
        Envelope env = Envelope.parseFrom(ByteBufUtil.getBytes(frame.content()));
        String userId = ctx.channel().attr(USER).get();
        switch (env.getBodyCase()) {
            case PING -> ctx.writeAndFlush(frame(env.toBuilder()
                    .setServerTs(System.currentTimeMillis()).build()));           // the echo is the pong
            case ANSWER -> {
                long[] sent = ctx.channel().attr(QUESTION_SENT).get();
                if (sent == null || sent[0] != env.getAnswer().getQIndex()) return;   // stale or forged index
                int observedMs = (int) ((System.nanoTime() - sent[1]) / 1_000_000);   // both stamps on this clock
                rooms.forwardAnswer(userId, env.getAnswer(), observedMs, kernelRttMillis(ctx.channel()));
            }
            case RESUME -> rooms.forwardResume(userId, env.getResume());
            default -> ctx.close();               // clients never send questions, results or snapshots
        }
    }

    /** The battle node sends this player an envelope. */
    public static void deliver(Channel ch, Envelope env) {
        if (!ch.isWritable()) { ch.close(); return; }      // this far behind, a phone cannot play in real time
        ChannelFuture flushed = ch.writeAndFlush(frame(env));
        if (env.getBodyCase() == Envelope.BodyCase.QUESTION) {
            int q = env.getQuestion().getQIndex();
            flushed.addListener(f -> ch.attr(QUESTION_SENT).set(new long[]{q, System.nanoTime()}));   // handed to the kernel
        }
    }

    /**
     * Smoothed RTT from the kernel (TCP_INFO tcpi_rtt, in microseconds). It is computed
     * from TCP's own ACKs, which application code on the phone cannot delay. Only
     * meaningful when the L4 balancer passes TCP through rather than terminating it.
     */
    static int kernelRttMillis(Channel ch) {
        if (ch instanceof EpollSocketChannel epoll) {
            return (int) (epoll.tcpInfo().rtt() / 1000);
        }
        return -1;                                // NIO transport: the battle node falls back to ping estimates
    }

    static BinaryWebSocketFrame frame(Envelope env) {
        return new BinaryWebSocketFrame(Unpooled.wrappedBuffer(env.toByteArray()));
    }

    @Override
    public void channelInactive(ChannelHandlerContext ctx) {
        routes.unbind(ctx.channel().attr(USER).get(), ctx.channel());    // compare-and-delete, as in GATE1
    }
}`,
    },
    {
      lang: "Java", k: "java", file: "RoomActor.java",
      run: "battle-service:每个节点一组 DefaultEventExecutor,roomId 哈希到其中一个",
      src: listing`package com.example.pk.battle;

import com.example.pk.proto.*;
import io.netty.util.concurrent.EventExecutor;
import io.netty.util.concurrent.ScheduledFuture;
import org.apache.rocketmq.client.producer.SendCallback;
import org.apache.rocketmq.client.producer.SendResult;
import org.apache.rocketmq.spring.core.RocketMQTemplate;
import org.springframework.messaging.support.MessageBuilder;

import java.util.*;
import java.util.concurrent.TimeUnit;

/**
 * One room = one actor bound to one single-threaded executor. Answers, timers
 * and resumes for this room all run on that thread, in order, so nothing here
 * needs a lock. The executor is picked by hashing the roomId — the same hash
 * that routed the room to this battle node.
 */
public final class RoomActor {

    static final int QUESTIONS = 10, DEADLINE_MS = 10_000, CAP_MS = 300, MIN_HUMAN_MS = 250, REPLAY_MAX = 8;

    record Judged(int choice, int elapsedMs, boolean suspicious) { }

    private final String roomId;
    private final List<Player> players;            // two; a bot Player answers from its own schedule
    private final List<QuestionItem> items;        // picked by word-service for both players' levels
    private final EventExecutor loop;
    private final Outbox out;                      // → each player's gateway node, via the route table
    private final RocketMQTemplate mq;
    private final List<Envelope> log = new ArrayList<>();
    private final Map<String, Judged> answers = new HashMap<>();
    private int q, seq;
    private ScheduledFuture<?> deadline;

    RoomActor(String roomId, List<Player> players, List<QuestionItem> items,
              EventExecutor loop, Outbox out, RocketMQTemplate mq) {
        this.roomId = roomId; this.players = players; this.items = items;
        this.loop = loop; this.out = out; this.mq = mq;
    }

    public void start() {
        loop.schedule(this::nextQuestion, 3, TimeUnit.SECONDS);           // "VS" screen; clients preload audio
    }

    private void nextQuestion() {
        if (++q > QUESTIONS) { finish(); return; }
        answers.clear();
        QuestionItem item = items.get(q - 1);
        broadcast(Envelope.newBuilder().setType(MsgType.QUESTION).setQuestion(Question.newBuilder()
                .setRoomId(roomId).setQIndex(q).setWord(item.word())
                .addAllChoices(item.shuffledChoices())                    // the correct index stays here
                .setDeadlineMs(DEADLINE_MS).setAudioUrl(item.audioUrl())));
        deadline = loop.schedule(this::closeRound, DEADLINE_MS + CAP_MS, TimeUnit.MILLISECONDS);
    }

    /** From the gateway: observedMs = answer arrival − question flush, both on the gateway's clock. */
    public void onAnswer(String userId, Answer answer, int observedMs, int kernelRttMs) {
        loop.execute(() -> {
            if (answer.getQIndex() != q || answers.containsKey(userId) || answer.getChoice() > 3) return;  // stale, repeat, forged
            int compensation = Math.min(Math.max(kernelRttMs, 0), CAP_MS);
            int floor = Math.max(0, observedMs - compensation);
            // compensation + range check: the client's claim is believed only inside [floor, observed]
            int judged = Math.min(observedMs, Math.max(floor, answer.getClientElapsedMs()));
            answers.put(userId, new Judged(answer.getChoice(), judged, judged < MIN_HUMAN_MS));
            if (answers.size() == players.size()) {
                deadline.cancel(false);
                closeRound();
            }
        });
    }

    private void closeRound() {
        QuestionItem item = items.get(q - 1);
        RoundResult.Builder result = RoundResult.newBuilder().setQIndex(q).setCorrectChoice(item.correctIndex());
        for (Player p : players) {
            Judged j = answers.get(p.userId());
            boolean correct = j != null && j.choice() == item.correctIndex() && j.elapsedMs() <= DEADLINE_MS;
            // example scoring: 100 for a correct answer + up to 100 for speed; the last question counts double
            int points = correct ? 100 + 100 * (DEADLINE_MS - j.elapsedMs()) / DEADLINE_MS : 0;
            if (q == QUESTIONS) points *= 2;
            p.add(points);
            if (j != null && j.suspicious()) p.flagFastAnswer();          // statistics for anti-cheat review
            result.addScores(PlayerScore.newBuilder().setUserId(p.userId()).setCorrect(correct)
                    .setJudgedElapsedMs(j == null ? DEADLINE_MS : j.elapsedMs())
                    .setPoints(points).setTotal(p.total()));
        }
        broadcast(Envelope.newBuilder().setType(MsgType.ROUND_RESULT).setRoundResult(result));
        loop.schedule(this::nextQuestion, 2, TimeUnit.SECONDS);           // time to show the right answer
    }

    /** A player came back after a drop with the last server seq it processed. */
    public void onResume(String userId, int lastSeq) {
        loop.execute(() -> {
            if (lastSeq >= seq) return;
            if (seq - lastSeq <= REPLAY_MAX) {
                log.subList(lastSeq, seq).forEach(env -> out.send(userId, env));   // replay the gap in order
            } else {
                out.send(userId, snapshot());                                   // too far behind: one snapshot
            }
        });
    }

    private Envelope snapshot() {
        Snapshot.Builder s = Snapshot.newBuilder().setRoomId(roomId).setQIndex(q)
                .setRemainingMs(deadline == null ? 0 : (int) Math.max(0, deadline.getDelay(TimeUnit.MILLISECONDS)));
        players.forEach(p -> s.addScores(PlayerScore.newBuilder().setUserId(p.userId()).setTotal(p.total())));
        for (int i = log.size() - 1; i >= 0; i--) {
            if (log.get(i).getBodyCase() == Envelope.BodyCase.QUESTION) { s.setCurrent(log.get(i).getQuestion()); break; }
        }
        return Envelope.newBuilder().setSeq(seq).setType(MsgType.SNAPSHOT)
                .setServerTs(System.currentTimeMillis()).setSnapshot(s).build();
    }

    private void broadcast(Envelope.Builder builder) {
        Envelope env = builder.setSeq(++seq).setServerTs(System.currentTimeMillis()).build();
        log.add(env);                                                      // seq n lives at log index n − 1
        players.forEach(p -> out.send(p.userId(), env));
    }

    private void finish() {
        Player a = players.get(0), b = players.get(1);
        // settle-service de-duplicates by roomId: a redelivered result must not add points twice
        mq.asyncSend("pk-settle", MessageBuilder.withPayload(
                new MatchFinished(roomId, a.userId(), a.total(), b.userId(), b.total(), b.isBot())).build(),
                new SendCallback() {
                    @Override public void onSuccess(SendResult r) { }
                    @Override public void onException(Throwable e) { SettleOutbox.retryLater(roomId); }
                });
        out.roomClosed(roomId);
    }
}`,
    },
  ],
};

/* ============ PK3 · pr33 — the Android client, the iOS client and the push service ============ */
CODE.pr33 = {
  note: {
    zh: "两个客户端做同一件事:只在前台保持长连接,切到后台主动关闭、邀请交给推送;监听网络变化立即重连,而不是等旧 socket 超时;按网络类型学习心跳间隔(成功加 30 秒,第一次失败退回并锁定);重连后带着最后收到的序号续局。Kotlin 版用 OkHttp 与协议里的 PING 信封,Swift 版用 URLSessionWebSocketTask 自带的 sendPing。InvitePushService 是服务端:玩家在线就走长连接,不在线就按设备平台发 APNs、FCM 或厂商通道,每条邀请 60 秒过期。",
    en: "Both clients do the same job: keep the long-lived connection only in the foreground and close it deliberately in the background, leaving invitations to push; reconnect the moment the network changes instead of waiting for the old socket to time out; learn the heartbeat interval per network type (+30 s per success, back one step and lock on the first failure); and resume the match with the last sequence received. The Kotlin version uses OkHttp and the protocol's PING envelope, the Swift version URLSessionWebSocketTask's own sendPing. InvitePushService is the server side: over the long connection when the player is online, otherwise APNs, FCM or a vendor channel by device platform, with every invitation expiring after 60 seconds.",
  },
  tabs: [
    {
      lang: "Kotlin", k: "kotlin", file: "BattleSocket.kt",
      run: "OkHttp 4 + androidx.lifecycle:lifecycle-process + protobuf-kotlin-lite",
      src: listing`package com.example.pk.net

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner
import com.example.pk.proto.Envelope
import com.example.pk.proto.MsgType
import com.example.pk.proto.Ping
import com.example.pk.proto.Resume
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import okio.ByteString.Companion.toByteString
import java.util.concurrent.TimeUnit
import kotlin.math.min
import kotlin.random.Random

/**
 * The app's single battle connection. Foreground only: closed when the app goes
 * to the background (invitations then arrive by push), reopened on return, and
 * re-dialled the moment the network changes instead of waiting for a dead socket.
 */
class BattleSocket(
    private val context: Context,
    private val url: String,                               // wss://pk.example.com/ws
    private val token: () -> String,
    private val onEnvelope: (Envelope) -> Unit,
) : DefaultLifecycleObserver {

    private val client = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)             // long-lived: liveness is the heartbeat's job
        .build()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val prefs = context.getSharedPreferences("pk_heartbeat", Context.MODE_PRIVATE)

    @Volatile private var ws: WebSocket? = null
    @Volatile private var foreground = false
    @Volatile private var pendingPong: CompletableDeferred<Unit>? = null
    @Volatile private var lastSeq = 0
    @Volatile var roomId: String? = null
    private var attempt = 0
    private var networkKey = "unknown"
    private var heartbeat: Job? = null

    fun install() {
        ProcessLifecycleOwner.get().lifecycle.addObserver(this)
        context.getSystemService(ConnectivityManager::class.java)
            .registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
                override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) {
                    val key = if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) "wifi" else "cell"
                    val changed = networkKey != "unknown" && key != networkKey
                    networkKey = key                       // a finer key (carrier code, hashed BSSID) learns better
                    if (changed) reconnectNow()
                }

                override fun onLost(network: Network) = reconnectNow()
            })
    }

    override fun onStart(owner: LifecycleOwner) {
        foreground = true
        connect()
    }

    override fun onStop(owner: LifecycleOwner) {
        foreground = false
        scope.launch {
            delay(if (roomId != null) 10_000L else 0L)     // mid-match: hold on for the server's resume grace
            if (!foreground) {
                heartbeat?.cancel()
                ws?.close(1000, "background")
                ws = null
            }
        }
    }

    private fun connect() {
        if (!foreground || ws != null) return
        val request = Request.Builder().url(url).header("Authorization", "Bearer $\{token()}").build()
        ws = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                attempt = 0
                roomId?.let { room ->
                    send(Envelope.newBuilder().setType(MsgType.RESUME)
                        .setResume(Resume.newBuilder().setRoomId(room).setLastSeq(lastSeq)))
                }
                startHeartbeat(webSocket)
            }

            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                val env = Envelope.parseFrom(bytes.toByteArray())
                if (env.seq != 0) lastSeq = env.seq
                if (env.bodyCase == Envelope.BodyCase.PING) pendingPong?.complete(Unit) else onEnvelope(env)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (ws === webSocket) scheduleReconnect()
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (ws === webSocket) scheduleReconnect()
            }
        })
    }

    /** Adaptive heartbeat, remembered per network: +30 s after each success, one step back and lock on failure. */
    private fun startHeartbeat(socket: WebSocket) {
        heartbeat?.cancel()
        heartbeat = scope.launch {
            val key = "hb_$networkKey"
            val lockKey = "hb_locked_$networkKey"
            var interval = prefs.getInt(key, 60)
            while (isActive && ws === socket) {
                val learning = !prefs.getBoolean(lockKey, false) && roomId == null
                delay(if (roomId != null) 5_000L else interval * 1_000L)     // mid-match the socket is busy anyway
                val pong = CompletableDeferred<Unit>().also { pendingPong = it }
                send(Envelope.newBuilder().setType(MsgType.PING)
                    .setPing(Ping.newBuilder().setClientTs(System.currentTimeMillis())))
                if (withTimeoutOrNull(10_000) { pong.await() } == null) {    // no pong: the NAT mapping is gone
                    if (learning) prefs.edit().putInt(key, maxOf(30, interval - 30)).putBoolean(lockKey, true).apply()
                    socket.cancel()
                    return@launch
                }
                if (learning && interval < 600) {
                    interval += 30
                    prefs.edit().putInt(key, interval).apply()
                }
            }
        }
    }

    private fun scheduleReconnect() {
        ws = null
        heartbeat?.cancel()
        if (!foreground) return
        val capMs = min(30_000L, 1_000L shl min(attempt, 5))                 // 1, 2, 4 … 30 s
        attempt++
        scope.launch {
            delay(Random.nextLong(capMs / 2, capMs + 1))                      // backoff with jitter
            connect()
        }
    }

    private fun reconnectNow() {
        val old = ws
        ws = null
        old?.cancel()                                                         // never wait for a dead socket to time out
        attempt = 0
        scope.launch {
            delay(Random.nextLong(0, 500))                                    // a whole train of phones switches together
            connect()
        }
    }

    fun send(builder: Envelope.Builder): Boolean =
        ws?.send(builder.build().toByteArray().toByteString()) ?: false
}`,
    },
    {
      lang: "Swift", k: "swift", file: "BattleSocket.swift",
      run: "iOS 15+ · SwiftProtobuf · Network.framework",
      src: listing`import Foundation
import Network
import SwiftProtobuf
import UIKit

/// The app's battle connection on iOS. iOS suspends an app soon after it leaves
/// the screen, so the socket is closed on purpose in the background and
/// invitations arrive through APNs; on return the app reconnects and resumes
/// the match by sequence number.
final class BattleSocket: NSObject, URLSessionWebSocketDelegate {

    var roomId: String?
    private let url: URL                                         // wss://pk.example.com/ws
    private let token: () -> String
    private let onEnvelope: (Pk_Battle_V1_Envelope) -> Void
    private let queue = DispatchQueue(label: "pk.battle.socket")
    private let monitor = NWPathMonitor()
    private lazy var session = URLSession(configuration: .default, delegate: self, delegateQueue: nil)
    private var task: URLSessionWebSocketTask?
    private var heartbeat: DispatchWorkItem?
    private var foreground = false
    private var pathUp = true
    private var attempt = 0
    private var networkKey = "unknown"
    private var lastSeq: UInt32 = 0

    init(url: URL, token: @escaping () -> String, onEnvelope: @escaping (Pk_Battle_V1_Envelope) -> Void) {
        self.url = url
        self.token = token
        self.onEnvelope = onEnvelope
        super.init()

        monitor.pathUpdateHandler = { [weak self] path in            // delivered on \`queue\`
            guard let self else { return }
            let key = path.usesInterfaceType(.wifi) ? "wifi" : path.usesInterfaceType(.cellular) ? "cell" : "other"
            let up = path.status == .satisfied
            let changed = self.networkKey != "unknown" && (key != self.networkKey || up != self.pathUp)
            self.networkKey = key
            self.pathUp = up
            if changed { up ? self.reconnectNow() : self.dropSocket() }   // never wait for a dead socket
        }
        monitor.start(queue: queue)

        let center = NotificationCenter.default
        center.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: nil) { [weak self] _ in
            self?.queue.async { self?.foreground = true; self?.connect() }
        }
        center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: nil) { [weak self] _ in
            self?.queue.async { self?.foreground = false; self?.close() }   // suspension is coming anyway
        }
    }

    private func connect() {
        guard foreground, pathUp, task == nil else { return }
        var request = URLRequest(url: url)
        request.setValue("Bearer \(token())", forHTTPHeaderField: "Authorization")
        let t = session.webSocketTask(with: request)
        task = t
        t.resume()                              // URLSession resumes the TLS session with this host when it can
        receive(on: t)
    }

    func urlSession(_ session: URLSession, webSocketTask: URLSessionWebSocketTask, didOpenWithProtocol protocol: String?) {
        queue.async {
            guard self.task === webSocketTask else { return }
            self.attempt = 0
            if let room = self.roomId {
                var env = Pk_Battle_V1_Envelope()
                env.type = .resume
                env.resume = .with { $0.roomID = room; $0.lastSeq = self.lastSeq }
                self.send(env)
            }
            self.scheduleHeartbeat(on: webSocketTask)
        }
    }

    private func receive(on t: URLSessionWebSocketTask) {
        t.receive { [weak self] result in
            guard let self else { return }
            self.queue.async {
                guard self.task === t else { return }                    // replaced by a newer connection
                switch result {
                case .success(.data(let data)):
                    if let env = try? Pk_Battle_V1_Envelope(serializedData: data) {
                        if env.seq != 0 { self.lastSeq = env.seq }
                        DispatchQueue.main.async { self.onEnvelope(env) }
                    }
                    self.receive(on: t)
                case .success:                                            // text frames are not part of the protocol
                    self.receive(on: t)
                case .failure:
                    self.scheduleReconnect()
                }
            }
        }
    }

    /// Adaptive heartbeat per network with WebSocket PING control frames (Netty answers them):
    /// +30 s after each success; on the first failure step back 30 s and lock.
    private func scheduleHeartbeat(on t: URLSessionWebSocketTask, after seconds: Int? = nil) {
        heartbeat?.cancel()
        let defaults = UserDefaults.standard
        let key = "pk.hb.\(networkKey)", lockKey = "pk.hb.locked.\(networkKey)"
        let interval = defaults.object(forKey: key) as? Int ?? 60
        let learning = !defaults.bool(forKey: lockKey) && roomId == nil
        let item = DispatchWorkItem { [weak self] in
            guard let self, self.task === t else { return }
            var ponged = false
            t.sendPing { error in self.queue.async { if error == nil { ponged = true } } }
            self.queue.asyncAfter(deadline: .now() + 10) {
                guard self.task === t else { return }
                if ponged {
                    let next = learning && interval < 600 ? interval + 30 : interval
                    if learning { defaults.set(next, forKey: key) }
                    self.scheduleHeartbeat(on: t, after: max(0, (self.roomId != nil ? 5 : next) - 10))
                } else {                                                  // no pong in 10 s: the NAT mapping is gone
                    if learning {
                        defaults.set(max(30, interval - 30), forKey: key)
                        defaults.set(true, forKey: lockKey)
                    }
                    self.reconnectNow()
                }
            }
        }
        heartbeat = item
        queue.asyncAfter(deadline: .now() + .seconds(seconds ?? (roomId != nil ? 5 : interval)), execute: item)
    }

    private func scheduleReconnect() {
        task = nil
        heartbeat?.cancel()
        guard foreground, pathUp else { return }
        let cap = min(30.0, pow(2.0, Double(min(attempt, 5))))           // 1, 2, 4 … 30 s
        attempt += 1
        queue.asyncAfter(deadline: .now() + Double.random(in: cap / 2 ... cap)) { self.connect() }   // with jitter
    }

    private func reconnectNow() {
        dropSocket()
        attempt = 0
        queue.asyncAfter(deadline: .now() + Double.random(in: 0 ... 0.5)) { self.connect() }
    }

    private func dropSocket() {
        heartbeat?.cancel()
        task?.cancel(with: .goingAway, reason: nil)
        task = nil
    }

    private func close() {
        heartbeat?.cancel()
        task?.cancel(with: .normalClosure, reason: nil)
        task = nil
    }

    func send(_ env: Pk_Battle_V1_Envelope) {
        guard let t = task, let data = try? env.serializedData() else { return }
        t.send(.data(data)) { [weak self] error in
            guard error != nil else { return }
            self?.queue.async { if self?.task === t { self?.scheduleReconnect() } }
        }
    }
}`,
    },
    {
      lang: "Spring Boot", k: "java", file: "InvitePushService.java",
      run: "java.net.http(HTTP/2)· APNs .p8 令牌 · FCM 服务账号",
      src: listing`package com.example.pk.push;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Friend invitations. The invitee has a live foreground connection → send it over
 * the long connection. Otherwise → the push channel of every device they own.
 * An invitation is worth something for about a minute, so every channel gets a
 * short expiry: a phone that comes back online tomorrow must not ring.
 */
@Service
public class InvitePushService {

    static final Duration INVITE_TTL = Duration.ofSeconds(60);

    private final UserRoutes routes;                      // Redis: userId → gateway node
    private final GatewayClient gateway;
    private final DeviceTokens tokens;                    // registered by the apps after login
    private final Map<Platform, PushChannel> channels;    // APNS, FCM, HUAWEI, HONOR, XIAOMI, OPPO, VIVO

    public InvitePushService(UserRoutes routes, GatewayClient gateway, DeviceTokens tokens,
                             Map<Platform, PushChannel> channels) {
        this.routes = routes;
        this.gateway = gateway;
        this.tokens = tokens;
        this.channels = channels;
    }

    public void invite(User from, String toUserId, String book) {
        Invite invite = new Invite(UUID.randomUUID().toString(), from.name(), toUserId, book,
                                   Instant.now().plus(INVITE_TTL));
        boolean live = routes.lookup(toUserId)
                .map(node -> gateway.push(node, toUserId, invite.toEnvelope()))   // false if that socket just died
                .orElse(false);
        if (live) return;
        for (DeviceToken device : tokens.of(toUserId)) {
            channels.get(device.platform()).send(device.token(), invite);
        }
    }
}

interface PushChannel {
    void send(String deviceToken, Invite invite);

    ObjectMapper JSON = new ObjectMapper();               // user names go through a JSON encoder, never string glue

    static String json(Object value) {
        try {
            return JSON.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException(e);
        }
    }
}

/** APNs over HTTP/2 with token-based auth (an ES256 JWT signed with the .p8 key, reused for up to an hour). */
final class ApnsChannel implements PushChannel {
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_2).build();
    private final ApnsJwt jwt;
    private final String bundleId;
    private final DeviceTokens tokens;

    ApnsChannel(ApnsJwt jwt, String bundleId, DeviceTokens tokens) {
        this.jwt = jwt;
        this.bundleId = bundleId;
        this.tokens = tokens;
    }

    @Override
    public void send(String deviceToken, Invite invite) {
        String body = PushChannel.json(Map.of(
                "aps", Map.of("alert", Map.of("title", invite.fromName() + " 邀请你单词 PK", "body", "60 秒内有效"),
                              "sound", "default"),
                "inviteId", invite.id(),
                "book", invite.book()));
        HttpRequest request = HttpRequest.newBuilder(URI.create("https://api.push.apple.com/3/device/" + deviceToken))
                .header("authorization", "bearer " + jwt.current())
                .header("apns-topic", bundleId)
                .header("apns-push-type", "alert")
                .header("apns-priority", "10")
                .header("apns-expiration", String.valueOf(invite.expiresAt().getEpochSecond()))  // stale: don't deliver
                .header("apns-collapse-id", "invite-" + invite.toUserId())                        // newest replaces older
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        http.sendAsync(request, HttpResponse.BodyHandlers.ofString()).thenAccept(response -> {
            if (response.statusCode() == 410) tokens.remove(deviceToken);    // the token is no longer active
        });
    }
}

/** FCM HTTP v1 — Android outside mainland China. */
final class FcmChannel implements PushChannel {
    private final HttpClient http = HttpClient.newHttpClient();
    private final GoogleAccessToken oauth;                // OAuth 2.0 token for a service account
    private final String projectId;

    FcmChannel(GoogleAccessToken oauth, String projectId) {
        this.oauth = oauth;
        this.projectId = projectId;
    }

    @Override
    public void send(String deviceToken, Invite invite) {
        String body = PushChannel.json(Map.of("message", Map.of(
                "token", deviceToken,
                "notification", Map.of("title", invite.fromName() + " 邀请你单词 PK", "body", "60 秒内有效"),
                "data", Map.of("inviteId", invite.id(), "book", invite.book()),
                "android", Map.of("ttl", "60s", "priority", "HIGH", "collapse_key", "invite"))));
        http.sendAsync(HttpRequest.newBuilder(URI.create("https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send"))
                .header("Authorization", "Bearer " + oauth.current())
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build(), HttpResponse.BodyHandlers.ofString());
    }
}

// On Android in mainland China FCM is generally unreachable. Each vendor — Huawei Push Kit,
// Honor, Xiaomi, OPPO, vivo — has its own channel, token and API: implement PushChannel once
// per vendor (or behind one aggregator) and pick it by the platform the app registered with.`,
    },
  ],
};
