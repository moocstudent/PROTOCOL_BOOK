import Foundation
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

        monitor.pathUpdateHandler = { [weak self] path in            // delivered on `queue`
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
}
