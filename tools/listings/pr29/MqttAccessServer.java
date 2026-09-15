package com.example.park.access;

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
}
