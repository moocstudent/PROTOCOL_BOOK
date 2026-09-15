package com.example.pk.match;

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
}
