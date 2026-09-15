package com.example.park.exit;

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
}
