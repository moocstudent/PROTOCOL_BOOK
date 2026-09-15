package com.example.pk.gateway;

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
}
