package com.example.park.access.route;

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
}
