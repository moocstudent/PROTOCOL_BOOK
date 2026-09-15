package com.example.pk.battle;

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
}
