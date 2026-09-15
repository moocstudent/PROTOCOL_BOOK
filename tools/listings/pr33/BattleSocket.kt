package com.example.pk.net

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
        val request = Request.Builder().url(url).header("Authorization", "Bearer ${token()}").build()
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
}
