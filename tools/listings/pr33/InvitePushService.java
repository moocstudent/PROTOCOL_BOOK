package com.example.pk.push;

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
// per vendor (or behind one aggregator) and pick it by the platform the app registered with.
