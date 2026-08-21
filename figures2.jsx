/* =========================================================
   figures2.jsx — lecture figures (W3–W6, pr9–pr16)
   ---------------------------------------------------------
   Uses the primitives declared in figures.jsx (FIGN, FigFrame,
   FT, FB, FA, FAP, FBars, FBytes, fwrap, fpath, faxes) — same
   global lexical scope, do NOT redeclare them.
   ========================================================= */

/* =========================================================
   FB3 · pr9 — CAN arbitration and priority
   ========================================================= */
FIGN["pr9-arb"] = ({ idx }) => {
  const L = useL();
  // three nodes: 0x123, 0x0A5, 0x143 — bit by bit, 11 bits
  const ids = [0x123, 0x0A5, 0x143];
  const bits = (id) => Array.from({ length: 11 }, (_, i) => (id >> (10 - i)) & 1);
  const rows = ids.map(bits);
  // determine bus level + who drops out at each bit
  let live = [0, 1, 2];
  const bus = [];
  const dropped = [[], [], []];
  for (let b = 0; b < 11; b++) {
    const lvl = live.some((k) => rows[k][b] === 0) ? 0 : 1;
    bus.push(lvl);
    const drop = live.filter((k) => rows[k][b] === 1 && lvl === 0);
    drop.forEach((k) => { for (let bb = b; bb < 11; bb++) dropped[k][bb] = true; });
    live = live.filter((k) => !drop.includes(k));
  }
  const X0 = 130, BW = 40;
  return (
    <FigFrame h={244} idx={idx}
      cap={L("三个节点同时开始发送 ID。总线是线与的:任何一个节点发 0,总线就是 0(显性压过隐性)。节点每发一位就读回一位,一旦发的是 1 却读回 0,就知道有人优先级更高,立刻退出仲裁——它的帧一个位都没被破坏,只是变成了接收者。于是 ID 数值最小的赢,而且冲突被无损地解决,不需要像以太网那样退避重发。",
        "Three nodes begin transmitting their identifiers at once. The bus is wired-AND: if any node sends a 0 the bus is 0, dominant overriding recessive. Each node reads back every bit it sends, and the moment it sends a 1 but reads a 0 it knows someone outranks it and withdraws — its frame undamaged, now merely a receiver. The lowest identifier wins, and the collision is resolved without loss, with none of Ethernet's back-off and retry.")}>
      <FT x={16} y={24} c="tt">{L("位仲裁:同时发送,无损裁决", "bitwise arbitration: transmit together, decide without loss")}</FT>
      {["0x123", "0x0A5", "0x143"].map((lab, k) => (
        <FT key={k} x={16} y={72 + k * 34} c={k === 1 ? "tp" : "tm"}>{lab}</FT>
      ))}
      <FT x={16} y={72 + 3 * 34 + 4} c="ta">{L("总线", "bus")}</FT>
      {Array.from({ length: 11 }, (_, b) => (
        <g key={b}>
          {rows.map((r, k) => {
            const y = 56 + k * 34;
            const out = dropped[k][b];
            return (
              <g key={k}>
                <rect x={X0 + b * BW} y={y} width={BW - 3} height={24} rx="2"
                  className={`bx ${out ? "m" : r[b] === 0 ? "a" : ""}`} fillOpacity={out ? 0.3 : 1} />
                <text x={X0 + b * BW + (BW - 3) / 2} y={y + 16} textAnchor="middle"
                  className="tk" opacity={out ? 0.3 : 1}>{r[b]}</text>
              </g>
            );
          })}
          <rect x={X0 + b * BW} y={56 + 3 * 34} width={BW - 3} height={24} rx="2"
            className={`bx ${bus[b] === 0 ? "a" : "p"}`} />
          <text x={X0 + b * BW + (BW - 3) / 2} y={56 + 3 * 34 + 16} textAnchor="middle" className="tk">{bus[b]}</text>
        </g>
      ))}
      <FT x={X0} y={56 + 4 * 34 + 20} c="ts" w={480}>{L("0x0A5 在第 4 位赢下仲裁(它发 0,另两个发 1 而读回 0,退出)。ID 就是优先级,所以给周期性控制报文分配小 ID。",
        "0x0A5 wins at bit 4 — it sends 0 while the others send 1, read 0, and withdraw. The identifier is the priority, so periodic control frames get low identifiers.")}</FT>
    </FigFrame>
  );
};

FIGN["pr9-response"] = ({ idx }) => {
  const L = useL();
  const { X, Y } = faxes(80, 56, 480, 110, 100, 100);
  // worst-case response time rising with bus load, low-priority diverging
  const hi = Array.from({ length: 21 }, (_, i) => 5 + i * 0.4);
  const mid = Array.from({ length: 21 }, (_, i) => 8 + Math.pow(i / 20, 1.6) * 30);
  const lo = Array.from({ length: 21 }, (_, i) => 12 + Math.pow(i / 18, 3) * 88);
  return (
    <FigFrame h={228} idx={idx}
      cap={L("最坏响应时间随总线负载上升,而低优先级消息先发散。CAN 的确定性只在负载低于某个门槛时成立——这就是工程上把总线负载控制在 50% 以内的原因:不是保守,是因为响应时间对负载是非线性的,过了拐点低优先级消息会饿死。",
        "Worst-case response time rises with bus load, and the low-priority message diverges first. CAN's determinism holds only below a threshold — which is why practice keeps bus load under 50%: not conservatism, but because response time is nonlinear in load, and past the knee low-priority frames starve.")}>
      <FT x={16} y={24} c="tt">{L("最坏响应时间 vs 总线负载", "worst-case response time versus bus load")}</FT>
      <line x1={X(0)} y1={Y(0)} x2={X(100)} y2={Y(0)} className="axis" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(100)} className="axis" />
      <line x1={X(50)} y1={Y(0)} x2={X(50)} y2={Y(100)} className="cv m" />
      <FT x={X(50)} y={Y(100) - 4} c="ta" a="middle">50%</FT>
      <polyline className="cv" points={fpath(21, (i) => X(i * 5), (i) => Y(Math.min(100, hi[i])))} />
      <polyline className="cv" points={fpath(21, (i) => X(i * 5), (i) => Y(Math.min(100, mid[i])))} />
      <polyline className="cv a" points={fpath(21, (i) => X(i * 5), (i) => Y(Math.min(100, lo[i])))} />
      <FT x={X(100) + 4} y={Y(hi[20]) + 4} c="tp">{L("高优先级", "high pri")}</FT>
      <FT x={X(88)} y={Y(96)} c="ta">{L("低优先级", "low pri")}</FT>
      <FT x={X(0)} y={Y(0) + 18} c="tn">0%</FT>
      <FT x={X(100)} y={Y(0) + 18} c="tn" a="end">100%</FT>
      <FT x={40} y={Y(0) + 44} c="ts" w={580}>{L("高优先级消息的最坏响应几乎不随负载变化——这正是 CAN 能用于实时控制的原因;而同一条总线上的低优先级消息在负载升高时会先失去时限保证。",
        "The worst case for a high-priority message barely moves with load — exactly why CAN suits real-time control — while a low-priority message on the same bus loses its deadline guarantee first as load climbs.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   NW1 · pr10 — encapsulation and the payload ratio
   ========================================================= */
FIGN["pr10-encap"] = ({ idx }) => {
  const L = useL();
  const layers = [
    { n: L("前导+IFG", "preamble+IFG"), s: 20, k: "m" },
    { n: L("以太网", "Ethernet"), s: 18, k: "m" },
    { n: "IPv4", s: 20, k: "p" },
    { n: "UDP", s: 8, k: "p" },
    { n: L("载荷", "payload"), s: 12, k: "a" },
  ];
  const total = layers.reduce((s, l) => s + l.s, 0);
  let x = 60;
  const W = 540;
  return (
    <FigFrame h={196} idx={idx}
      cap={L("一个 12 字节的温度读数,套上 UDP、IP、以太网头之后,线上实际占用 84 字节——有效载荷只有 14%。在千兆局域网里这无所谓;在按流量计费的蜂窝或者按空中时间计费的 LPWAN 上,你付的钱里 86% 是头部。这条比例就是所有「合批上报」优化的理论依据。",
        "A 12-byte temperature reading, wrapped in UDP, IP and Ethernet headers, occupies 84 bytes on the wire — the payload is 14% of it. Irrelevant on a gigabit LAN; on metered cellular or airtime-billed LPWAN, 86% of your bill is headers. That ratio is the theoretical basis of every batching optimisation.")}>
      <FT x={16} y={24} c="tt">{L("12 字节载荷 = 84 字节线上", "12 bytes of payload = 84 bytes on the wire")}</FT>
      {layers.map((l, i) => {
        const w = (l.s / total) * W;
        const el = (
          <g key={i}>
            <rect x={x} y={54} width={w - 2} height={40} rx="2" className={`bx ${l.k}`} fillOpacity={l.k === "m" ? 0.5 : 1} />
            {w > 46 && <text x={x + w / 2} y={72} textAnchor="middle" className="tk">{l.n}</text>}
            <text x={x + w / 2} y={110} textAnchor="middle" className="tn">{l.s}</text>
          </g>
        );
        x += w;
        return el;
      })}
      <FT x={60} y={140} c="ta">{L("有效载荷 14%", "payload: 14%")}</FT>
      <FT x={200} y={140} c="tm">{L("开销 72 字节", "overhead: 72 bytes")}</FT>
      <FT x={60} y={168} c="ts" w={560}>{L("换编码(JSON→CBOR)缩小的是那 14%,合批缩小的是那 86%——在小报文场景,合批往往比换编码省得多。",
        "Changing the encoding (JSON→CBOR) shrinks the 14%; batching shrinks the 86% — and for small messages, batching usually saves more than a smaller encoding does.")}</FT>
    </FigFrame>
  );
};

FIGN["pr10-mtu"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={214} idx={idx}
      cap={L("一个 1500 字节的包遇到一条 MTU 1400 的隧道:要么分片(而任何一片丢了整包都要重传,很多防火墙还直接丢弃分片),要么依赖路径 MTU 发现(而它依赖 ICMP,偏偏很多网络把 ICMP 全禁了)。结果就是那类幽灵故障——小请求全都正常,某个大响应永远超时。",
        "A 1500-byte packet meets a tunnel with an MTU of 1400: either fragment (and losing any fragment costs the whole packet, while many firewalls drop fragments outright) or rely on path MTU discovery (which relies on ICMP, blocked by plenty of networks). The result is the ghost fault where small requests are all fine and one large response hangs forever.")}>
      <FT x={16} y={24} c="tt">{L("MTU 黑洞", "the MTU black hole")}</FT>
      <rect x={60} y={54} width={200} height={26} rx="2" className="bx a" />
      <text x={160} y={71} textAnchor="middle" className="tk">{L("1500 字节的包", "1500-byte packet")}</text>
      <FA x1={264} y1={67} x2={310} y2={67} k="a" />
      <FB x={314} y={52} w={100} h={30} k="m" t={L("隧道 MTU 1400", "tunnel MTU 1400")} tc="tk" />
      <FA x1={418} y1={67} x2={464} y2={67} />
      <FB x={468} y={52} w={140} h={30} k="g" t={L("丢弃或分片", "dropped or fragmented")} tc="tk" />

      <FT x={60} y={116} c="tp">{L("分片:任何一片丢失 → 整包重传;防火墙常丢分片", "fragment: any fragment lost → whole packet resent; firewalls drop fragments")}</FT>
      <FT x={60} y={140} c="ta">{L("PMTUD 依赖 ICMP,而很多网络禁了 ICMP → 静默黑洞", "PMTUD relies on ICMP, which many networks block → a silent black hole")}</FT>
      <line x1={40} x2={620} y1={158} y2={158} className="ln f" />
      <FT x={40} y={182} c="ts" w={580}>{L("症状:ping 小包正常、大包超时;curl 小请求正常、下载大文件卡死。第一步永远是手动探测路径 MTU(带 DF 位的递减 ping)。",
        "The symptom: small pings fine, large ones time out; small curls fine, a large download hangs. The first step is always to probe the path MTU by hand — DF-bit pings of decreasing size.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   NW2 · pr11 — loss becomes latency; the 40 ms stall
   ========================================================= */
FIGN["pr11-mathis"] = ({ idx }) => {
  const L = useL();
  const { X, Y } = faxes(80, 56, 480, 110, 10, 10);
  const bw = (p) => Math.min(10, 1.4 / Math.sqrt(Math.max(0.02, p) / 100));
  return (
    <FigFrame h={224} idx={idx}
      cap={L("单条 TCP 流的吞吐大致与丢包率的平方根成反比(Mathis 公式)。曲线在 1% 附近就掉到平地:200ms RTT、2% 丢包的链路上,一条流最多几百 kbps,和你买了多少带宽无关。这就是「带宽够却传不快」的答案——TCP 没有报错,它只是把丢包变成了延迟。",
        "A single TCP stream's throughput is roughly inversely proportional to the square root of the loss rate (the Mathis formula). The curve flattens near 1%: on a 200 ms, 2%-loss link one stream tops out in the hundreds of kilobits regardless of the bandwidth you bought. That is the answer to 'we have bandwidth but no speed' — TCP raised no error, it turned loss into latency.")}>
      <FT x={16} y={24} c="tt">{L("单流吞吐 vs 丢包率", "single-stream throughput versus loss")}</FT>
      <line x1={X(0)} y1={Y(0)} x2={X(10)} y2={Y(0)} className="axis" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(10)} className="axis" />
      <polyline className="cv a" points={fpath(50, (i) => X(i / 5 + 0.02), (i) => Y(bw(i / 5 + 0.02)))} />
      <circle cx={X(2)} cy={Y(bw(2))} r="4" className="fp" />
      <FT x={X(2) + 8} y={Y(bw(2)) - 6} c="tp">2% {L("丢包", "loss")}</FT>
      <FT x={X(0)} y={Y(0) + 18} c="tn">0%</FT>
      <FT x={X(10)} y={Y(0) + 18} c="tn" a="end">10%</FT>
      <FT x={X(0) - 6} y={Y(10)} c="tn" a="end">{L("满", "max")}</FT>
      <FT x={40} y={Y(0) + 44} c="ts" w={580}>{L("解决办法是并行多条流、放大接收窗口、或者换成 QUIC(它在丢包时不阻塞其他流)。对实时控制回路,一条迟到 3 秒的正确指令比一条丢失的指令更危险。",
        "The fixes are parallel streams, a larger receive window, or QUIC (which does not block other streams on loss). For a real-time control loop, a correct command three seconds late is more dangerous than one that never arrives.")}</FT>
    </FigFrame>
  );
};

FIGN["pr11-nagle"] = ({ idx }) => {
  const L = useL();
  const A = 90, B = 560, mid = (A + B) / 2;
  return (
    <FigFrame h={230} idx={idx}
      cap={L("Nagle 算法(攒够一个满包再发)遇上延迟确认(等一会儿再回 ACK)。客户端发了一个小请求,Nagle 在等前一个 ACK 才肯发下一段;而对端的延迟确认在等更多数据才肯回 ACK。两个各自合理的优化互相等待,直到延迟确认的 40 毫秒定时器超时。这就是 TCP_NODELAY 存在的理由。",
        "Nagle's algorithm (wait for a full segment) meets delayed ACK (wait before acknowledging). The client sends a small request; Nagle holds the next segment until the previous ACK arrives, while the peer's delayed ACK waits for more data before acknowledging. Two individually sensible optimisations wait for each other until the 40 ms delayed-ACK timer fires. That is the reason TCP_NODELAY exists.")}>
      <FT x={16} y={24} c="tt">Nagle × {L("延迟确认", "delayed ACK")} = 40 ms</FT>
      <FT x={A} y={50} c="tk" a="middle">{L("客户端", "client")}</FT>
      <FT x={B} y={50} c="tk" a="middle">{L("服务端", "server")}</FT>
      <line x1={A} x2={A} y1={58} y2={210} className="ln f d" />
      <line x1={B} x2={B} y1={58} y2={210} className="ln f d" />
      <line x1={A} x2={B} y1={78} y2={92} className="ln p" markerEnd="" />
      <FT x={mid} y={78} c="tp" a="middle">{L("小请求段 1", "small request, seg 1")}</FT>
      <line x1={A} x2={A + 90} y1={110} y2={124} className="ln a d" />
      <FT x={A + 100} y={118} c="ta">{L("Nagle:等 ACK 才发段 2", "Nagle waits for the ACK before seg 2")}</FT>
      <line x1={B} x2={B - 90} y1={130} y2={144} className="ln a d" />
      <FT x={B - 100} y={138} c="ta" a="end">{L("延迟确认:等数据才回 ACK", "delayed ACK waits for data")}</FT>
      <rect x={mid - 60} y={156} width={120} height={22} rx="2" className="bx a" />
      <text x={mid} y={171} textAnchor="middle" className="tk">{L("僵持 40 ms", "40 ms stalemate")}</text>
      <line x1={B} x2={A} y1={196} y2={205} className="ln" />
      <FT x={mid} y={196} c="tm" a="middle">{L("定时器超时,ACK 发出", "timer fires, ACK sent")}</FT>
      <FT x={40} y={224} c="ts" w={580}>{L("请求-响应型的小报文必须显式打开 TCP_NODELAY。这不是微优化——它是每个请求固定省下 40 ms。",
        "Small request/response traffic must set TCP_NODELAY explicitly. Not a micro-optimisation — a fixed 40 ms saved per request.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   NW3 · pr12 — the TLS handshake as a byte/RTT budget
   ========================================================= */
FIGN["pr12-handshake"] = ({ idx }) => {
  const L = useL();
  const A = 90, B = 560, mid = (A + B) / 2;
  const flows = [
    { y: 68, l: "ClientHello", dir: 1, k: "tp" },
    { y: 92, l: L("ServerHello + 证书链 (≈3 KB)", "ServerHello + cert chain (≈3 KB)"), dir: -1, k: "ta" },
    { y: 116, l: L("密钥交换 + Finished", "key exchange + Finished"), dir: 1, k: "tp" },
    { y: 140, l: "Finished", dir: -1, k: "ta" },
    { y: 164, l: L("应用数据", "application data"), dir: 1, k: "" },
  ];
  return (
    <FigFrame h={244} idx={idx}
      cap={L("TLS 1.2 的握手要两个往返,1.3 压到一个,会话复用可以到零。而证书链本身就有几千字节——对一台每次上报只发 20 字节、一天连四次的电池设备,握手的能耗可能是数据的一百倍。于是「保持长连接」和「会话复用」从优化变成了必需,而受限设备上 PSK 能把握手压到几百字节。",
        "A TLS 1.2 handshake costs two round trips, 1.3 one, and resumption zero. The certificate chain alone is several kilobytes — so for a battery device that reports twenty bytes and connects four times a day, the handshake can cost a hundred times the data. That turns keeping the connection open and resuming the session from optimisations into requirements, while on constrained hardware a PSK shrinks the handshake to a few hundred bytes.")}>
      <FT x={16} y={24} c="tt">TLS 1.2 {L("握手 = 2 个 RTT + 几 KB 证书", "handshake = 2 RTT + kilobytes of certificates")}</FT>
      <FT x={A} y={52} c="tk" a="middle">{L("设备", "device")}</FT>
      <FT x={B} y={52} c="tk" a="middle">{L("服务端", "server")}</FT>
      <line x1={A} x2={A} y1={58} y2={178} className="ln f d" />
      <line x1={B} x2={B} y1={58} y2={178} className="ln f d" />
      {flows.map((f, i) => (
        <g key={i}>
          <line x1={f.dir > 0 ? A : B} x2={f.dir > 0 ? B : A} y1={f.y} y2={f.y}
            className={`ln ${f.k === "ta" ? "a" : f.k === "tp" ? "p" : ""}`} />
          <FT x={mid} y={f.y - 5} c={f.k || "tm"} a="middle">{f.l}</FT>
        </g>
      ))}
      <FT x={40} y={204} c="ta" w={580}>{L("在 200 ms RTT 上,一次完整握手要 600 ms;每天连 96 次的话,握手字节远超数据字节。",
        "At 200 ms RTT a full handshake is 600 ms; connecting 96 times a day, the handshake bytes far exceed the data bytes.")}</FT>
      <FT x={40} y={232} c="ts" w={580}>{L("设备侧的三个陷阱:关掉证书校验(加密还在,认证没了)、把根证书硬编码进固件而无更新机制、以及没有 RTC 导致有效期校验失败(设备时间是 1970 年)。",
        "Three device-side traps: disabling certificate verification (encryption survives, authentication does not), burning a root into firmware with no update path, and no RTC so validity checks fail because the clock reads 1970.")}</FT>
    </FigFrame>
  );
};

FIGN["pr12-trust"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={196} idx={idx}
      cap={L("证书链证明的是「这个公钥属于这个域名」,而不是「这个服务是善意的」。根 CA 签名给中间 CA,中间 CA 签名给服务器证书,你的设备只信任根。这条链上任何一环过期或者被撤销,连接就断——而 CA 轮换的那一天,如果根证书是硬编码进固件的,你的整个机群会同时掉线。",
        "A certificate chain proves that this public key belongs to this name, not that the service behind it means well. A root CA signs an intermediate, the intermediate signs the server certificate, and your device trusts only the root. Any link expiring or being revoked breaks the connection — and on the day the CA rotates, if the root is hardcoded into firmware, your entire fleet drops off at once.")}>
      <FT x={16} y={24} c="tt">{L("证书链:信任从哪里来", "the chain: where trust comes from")}</FT>
      <FB x={60} y={56} w={150} h={44} k="p" t={L("根 CA", "root CA")} s={L("设备唯一信任的", "the device's only trust anchor")} />
      <FA x1={214} y1={78} x2={250} y2={78} k="p" />
      <FB x={254} y={56} w={150} h={44} k="" t={L("中间 CA", "intermediate CA")} s={L("由根签名", "signed by root")} />
      <FA x1={408} y1={78} x2={444} y2={78} />
      <FB x={448} y={56} w={160} h={44} k="a" t={L("服务器证书", "server cert")} s={L("含域名 + 有效期", "carries the name + validity")} />
      <FT x={40} y={132} c="ta" w={580}>{L("关掉证书校验(insecure=true)是最常见也最危险的「让它先跑起来」——加密还在,但任何中间人都能接管连接,而代码里看不出任何异常。",
        "Disabling verification (insecure=true) is the most common and most dangerous 'just get it working' — encryption survives, but anyone in the middle can take over the connection, and nothing in the code looks wrong.")}</FT>
      <FT x={40} y={172} c="ts" w={580}>{L("受限设备可用 PSK 替代证书:预共享密钥把握手压到几百字节、RAM 需求砍到三分之一,代价是密钥分发与轮换成了你的工程问题。",
        "Constrained devices can replace certificates with PSK: a pre-shared key shrinks the handshake to hundreds of bytes and the RAM to a third, at the price of making key distribution and rotation your problem.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   IOT1 · pr13 — publish/subscribe and QoS
   ========================================================= */
FIGN["pr13-pubsub"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={214} idx={idx}
      cap={L("发布订阅的三个角色完全解耦:发布者不知道谁在收,订阅者不知道谁在发,它们只通过 broker 上的主题相遇。这是 MQTT 容易扩展的原因(加一个消费者不影响生产者),也是它难以调试的原因(没有对端,只有主题)。而 MQTT 真正解决的是方向问题:设备在 NAT 后面,只需要主动连出去一次。",
        "The three roles of publish/subscribe are fully decoupled: the publisher does not know who receives, the subscriber does not know who sent, and they meet only through a topic on the broker. This is why MQTT scales easily (a new consumer does not touch the producer) and why it is hard to debug (there is no peer, only a topic). What MQTT really solves is direction: a device behind NAT need only dial out once.")}>
      <FT x={16} y={24} c="tt">{L("发布 / 订阅:通过主题解耦", "publish / subscribe: decoupled through a topic")}</FT>
      <FB x={40} y={64} w={130} h={40} k="p" t={L("发布者(设备)", "publisher (device)")} tc="tk" />
      <FB x={40} y={116} w={130} h={40} k="p" t={L("发布者(设备)", "publisher (device)")} tc="tk" />
      <FA x1={174} y1={84} x2={252} y2={100} k="p" />
      <FA x1={174} y1={136} x2={252} y2={116} k="p" />
      <FB x={256} y={80} w={150} h={56} k="a" t="broker" s={L("按主题路由 + 扇出", "routes by topic, fans out")} />
      <FA x1={410} y1={92} x2={488} y2={80} k="a" />
      <FA x1={410} y1={116} x2={488} y2={130} k="a" />
      <FB x={492} y={64} w={130} h={40} k="" t={L("订阅者(后端)", "subscriber (backend)")} tc="tk" />
      <FB x={492} y={116} w={130} h={40} k="" t={L("订阅者(看板)", "subscriber (dashboard)")} tc="tk" />
      <FT x={256} y={166} c="tn" a="start">factory/line1/press01/temp</FT>
      <FT x={40} y={192} c="ts" w={580}>{L("扇出对发布者免费,对 broker 不免费:5 个订阅者意味着每条消息被复制 5 份发出去,这决定了你需要几台 broker。",
        "Fan-out is free for the publisher and not for the broker: five subscribers means every message is copied five times on the way out, which decides how many brokers you run.")}</FT>
    </FigFrame>
  );
};

FIGN["pr13-qos"] = ({ idx }) => {
  const L = useL();
  const A = 90, B = 400;
  const cols = [
    { title: L("QoS 0:1 个包", "QoS 0: 1 packet"), x: 90, msgs: [["PUBLISH", 1]] },
    { title: L("QoS 1:2 个包", "QoS 1: 2 packets"), x: 300, msgs: [["PUBLISH", 1], ["PUBACK", -1]] },
    { title: L("QoS 2:4 个包", "QoS 2: 4 packets"), x: 470, msgs: [["PUBLISH", 1], ["PUBREC", -1], ["PUBREL", 1], ["PUBCOMP", -1]] },
  ];
  return (
    <FigFrame h={244} idx={idx}
      cap={L("三种 QoS 各自到底发了几个包。QoS 0 发出即忘,QoS 1 至少一次(PUBACK 丢失会导致重发,于是可能重复),QoS 2 恰好一次(四步握手,代价最高)。最关键的一句必须反复说:这三个级别保证的都是「客户端到 broker 这一跳」,不是端到端——把它当成对端设备的确认,是生产事故的常见起点。",
        "How many packets each QoS actually sends. QoS 0 is fire and forget, QoS 1 is at least once (a lost PUBACK causes a resend, hence possible duplicates), QoS 2 is exactly once (a four-step handshake, the highest cost). One sentence deserves repeating: all three guarantee the client-to-broker hop only, never end to end — treating it as acknowledgement from the far device is a well-trodden route to an outage.")}>
      <FT x={16} y={24} c="tt">{L("三种 QoS 的包序", "the packet flow of each QoS")}</FT>
      {cols.map((c, ci) => {
        const w = ci === 0 ? 120 : ci === 1 ? 130 : 130;
        return (
          <g key={ci}>
            <FT x={c.x} y={54} c={ci === 2 ? "ta" : ci === 1 ? "tk" : "tp"}>{c.title}</FT>
            <FT x={c.x} y={72} c="tn">{L("客户端", "client")}</FT>
            <FT x={c.x + w} y={72} c="tn" a="end">broker</FT>
            <line x1={c.x + 6} x2={c.x + 6} y1={78} y2={78 + c.msgs.length * 26 + 8} className="ln f d" />
            <line x1={c.x + w} x2={c.x + w} y1={78} y2={78 + c.msgs.length * 26 + 8} className="ln f d" />
            {c.msgs.map((m, mi) => {
              const y = 92 + mi * 26;
              return (
                <g key={mi}>
                  <line x1={m[1] > 0 ? c.x + 6 : c.x + w} x2={m[1] > 0 ? c.x + w : c.x + 6} y1={y} y2={y}
                    className={`ln ${mi % 2 === 0 ? "p" : "a"}`} />
                  <FT x={c.x + w / 2 + 4} y={y - 4} c="tn" a="middle">{m[0]}</FT>
                </g>
              );
            })}
          </g>
        );
      })}
      <FT x={40} y={210} c="ta" w={580}>{L("QoS 保证「到 broker」,不保证「到订阅端设备」。订阅端能不能收到,取决于订阅端自己的 QoS 与会话设置。",
        "QoS guarantees delivery to the broker, not to the subscribing device. Whether the subscriber receives anything depends on its own QoS and session settings.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   IOT2 · pr14 — retain, will, session
   ========================================================= */
FIGN["pr14-retain"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={210} idx={idx}
      cap={L("保留消息让 MQTT 表达「状态」而不只是「事件」:broker 为每个主题保存最后一条标了 retain 的消息,新订阅者一订阅就立刻收到最后已知状态。配套的陷阱是——设备发布 status=online 时若带 retain,而它异常掉线,那条「在线」会一直留在 broker 上骗人,除非遗嘱同样带 retain 覆盖它。",
        "Retained messages let MQTT express state rather than only events: the broker keeps the last message flagged retain on each topic and hands it to a new subscriber the instant it subscribes. The paired trap: if the device published status=online with retain and then dropped, that 'online' sits on the broker lying to everyone unless the will also carries retain and overwrites it.")}>
      <FT x={16} y={24} c="tt">{L("保留消息 + 遗嘱 = 可靠的在线状态", "retain + will = a trustworthy presence signal")}</FT>
      <FB x={40} y={56} w={130} h={40} k="p" t={L("设备连接时", "on connect")} tc="tk" />
      <FA x1={174} y1={76} x2={230} y2={76} k="p" />
      <FB x={234} y={52} w={170} h={48} k="a" t={L("发布 online(retain)", "publish online (retain)")} s={L("并把遗嘱交给 broker", "and hand the will to the broker")} tc="tk" />
      <FA x1={408} y1={76} x2={464} y2={76} />
      <FB x={468} y={56} w={150} h={40} k="" t={L("新订阅者立即收到", "new subscriber gets it now")} tc="tk" />

      <FB x={40} y={124} w={170} h={40} k="a" t={L("设备异常掉线", "device drops abnormally")} tc="tk" />
      <FA x1={214} y1={144} x2={270} y2={144} k="a" />
      <FB x={274} y={120} w={190} h={48} k="a" t={L("broker 代发 offline(retain)", "broker publishes offline (retain)")} s={L("1.5 × 保活之后", "after 1.5 × keep-alive")} tc="tk" />
      <FA x1={468} y1={144} x2={510} y2={144} />
      <FB x={514} y={124} w={104} h={40} k="" t={L("状态被纠正", "state corrected")} tc="tk" />
    </FigFrame>
  );
};

FIGN["pr14-session"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={222} idx={idx}
      cap={L("会话决定断线期间发生了什么。clean start = true:每次连接从零开始,断线期间发来的 QoS 1/2 消息全部丢失。clean start = false:broker 保留订阅关系并排队消息——但队列有上限,超过之后是丢最新的还是最旧的因 broker 而异,必须实测。绝大多数教程示例用的是前者,而绝大多数生产系统需要的是后者。",
        "Sessions decide what happens during an outage. clean start = true means every connection begins empty and every QoS 1/2 message sent meanwhile is lost. clean start = false means the broker keeps the subscriptions and queues messages — but the queue has a limit, past which whether the newest or oldest is dropped differs by broker and must be measured. Nearly every tutorial uses the former; nearly every production system needs the latter.")}>
      <FT x={16} y={24} c="tt">clean start {L("与断线期间的消息", "and messages during an outage")}</FT>
      <FT x={40} y={62} c="tp">clean start = true</FT>
      <rect x={40} y={72} width={230} height={30} rx="2" className="bx g" />
      <text x={155} y={91} textAnchor="middle" className="tn">{L("断线期间的消息 → 全部丢失", "messages during outage → all lost")}</text>

      <FT x={330} y={62} c="ta">clean start = false</FT>
      <rect x={330} y={72} width={230} height={30} rx="2" className="bx a" />
      <text x={445} y={91} textAnchor="middle" className="tk">{L("broker 排队,重连后补发", "broker queues, replays on reconnect")}</text>

      <FT x={330} y={130} c="tn">{L("但队列有上限:", "but the queue has a limit:")}</FT>
      <FBytes x={330} y={140} w={30} h={22} bytes={["1", "2", "3", "…", "N"]} k="p" />
      <FA x1={490} y1={151} x2={526} y2={151} k="a" />
      <FT x={530} y={155} c="ta">{L("溢出", "overflow")}</FT>
      <FT x={40} y={200} c="ts" w={580}>{L("溢出时丢最旧还是最新?对温度曲线丢最旧可接受,对报警丢最新几乎总是错的。会话过期必须大于你能容忍的最长断线。",
        "On overflow, drop oldest or newest? Dropping oldest is acceptable for a temperature curve and almost always wrong for alarms. And session expiry must exceed the longest outage you intend to survive.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   IOT3 · pr15 — CoAP as REST over UDP; when not MQTT
   ========================================================= */
FIGN["pr15-coap"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={202} idx={idx}
      cap={L("CoAP 本质上是「二进制的、跑在 UDP 上的 REST」:同样的 GET/PUT/POST/DELETE、同样的资源路径,但头只有 4 字节。CON(确认)消息由 CoAP 自己重传,NON(非确认)发出即忘,Observe 扩展提供订阅能力。对一台一天上报四次的电池设备,不需要维持长连接的 CoAP 每次上报的字节数只有 MQTT 的几分之一。",
        "CoAP is essentially binary REST over UDP: the same GET/PUT/POST/DELETE against resource paths, with a four-byte header. Confirmable messages are retransmitted by CoAP itself, non-confirmable are fire and forget, and the Observe extension provides subscription. For a battery device reporting four times a day, CoAP — needing no held connection — spends a fraction of MQTT's bytes per report.")}>
      <FT x={16} y={24} c="tt">CoAP = REST over UDP</FT>
      <FT x={40} y={62} c="tm">HTTP:</FT>
      <FBytes x={100} y={48} w={90} h={26} bytes={["GET /...", L("头 ≈ 400 B", "hdr ≈ 400 B")]} k="m" />
      <FT x={40} y={110} c="tm">CoAP:</FT>
      <FBytes x={100} y={96} w={68} h={26} bytes={["Ver|T", "Code", "MID", "Token", "Options"]} k={(i) => ["a", "p", "p", "", ""][i]} />
      <FT x={452} y={113} c="ta">{L("头 4 字节", "4-byte header")}</FT>
      <FT x={40} y={152} c="ts" w={580}>{L("CON 由 CoAP 在 2、4、8、16 秒重传(你不用写这个循环);Observe 让服务端在资源变化时推送,无需长连接与保活。",
        "Confirmable messages are retransmitted by CoAP at 2, 4, 8 and 16 seconds (you write no such loop); Observe pushes on change with no held connection and no keep-alive.")}</FT>
      <FT x={40} y={186} c="tp" w={580}>{L("选型:极低功耗 + 极少上报 → CoAP;浏览器 → WebSocket;偶发大块(固件、日志)→ HTTP。MQTT 是好默认值,不是唯一答案。",
        "Selection: very low power with rare reports → CoAP; a browser → WebSocket; occasional bulk (firmware, logs) → HTTP. MQTT is a good default, not the only answer.")}</FT>
    </FigFrame>
  );
};

FIGN["pr15-select"] = ({ idx }) => {
  const L = useL();
  const rows = [
    { p: "MQTT", freq: L("高频、需下行", "frequent, needs downlink"), best: 3 },
    { p: "CoAP", freq: L("极少上报、省电优先", "rare reports, power first"), best: 3 },
    { p: "HTTP", freq: L("偶发、大块、可缓存", "occasional, bulk, cacheable"), best: 2 },
    { p: "WebSocket", freq: L("浏览器、双向实时", "browser, bidirectional"), best: 3 },
  ];
  return (
    <FigFrame h={210} idx={idx}
      cap={L("四种应用层协议的适用区间由「上报频率 × 是否电池 × 是否需要下行 × 是否在浏览器」共同决定,而不是由品味决定。频率是最强的一个变量:一天四次时 MQTT 的保活流量比数据还大,一分钟一次时 MQTT 的一次建连摊薄到上千条消息、每条只要三十几字节。",
        "The niche of each application protocol is decided jointly by report frequency, battery or mains, downlink need and whether it runs in a browser — not by taste. Frequency is the strongest variable: at four reports a day MQTT's keep-alive outweighs the data, while at once a minute MQTT amortises one setup across a thousand messages at thirty-odd bytes each.")}>
      <FT x={16} y={24} c="tt">{L("应用层协议选型", "choosing an application protocol")}</FT>
      <FT x={40} y={54} c="tm">{L("协议", "protocol")}</FT>
      <FT x={200} y={54} c="tm">{L("最适合", "best when")}</FT>
      <FT x={540} y={54} c="tm">{L("契合", "fit")}</FT>
      <line x1={40} x2={620} y1={60} y2={60} className="ln f" />
      {rows.map((r, i) => {
        const y = 74 + i * 34;
        return (
          <g key={i}>
            <rect x={40} y={y} width={140} height={26} rx="3" className={`bx ${i === 3 ? "" : i === 1 ? "a" : "p"}`} />
            <text x={110} y={y + 17} textAnchor="middle" className="tk">{r.p}</text>
            <FT x={200} y={y + 17} c="ts" w={320}>{r.freq}</FT>
            {Array.from({ length: 3 }, (_, k) => (
              <circle key={k} cx={548 + k * 16} cy={y + 9} r="5" className={k < r.best ? "fp" : "fm"} fillOpacity={k < r.best ? 1 : 0.3} />
            ))}
          </g>
        );
      })}
    </FigFrame>
  );
};

/* =========================================================
   RF1 · pr16 — BLE: keeping the radio off; GATT
   ========================================================= */
FIGN["pr16-current"] = ({ idx }) => {
  const L = useL();
  const { X, Y } = faxes(80, 56, 480, 110, 500, 250);
  const cur = (ci) => 2 + 7000 * (1.1 / (ci * 1));    // µA, hyperbola
  return (
    <FigFrame h={230} idx={idx}
      cap={L("平均电流对连接间隔是一条双曲线:间隔翻倍,电流减半,而下行延迟同样翻倍。BLE 的省电从来不是「优化」,它是把响应速度卖掉换来的。漂亮的解法是平时用大间隔加从机延迟,有交互时临时申请一个更短的连接参数——两全其美,而不是二选一。",
        "Average current against the connection interval is a hyperbola: double the interval, halve the current, double the downlink latency. Saving power in BLE is never an optimisation — it is responsiveness sold for current. The elegant answer is a long interval with slave latency by default, and a temporary request for shorter parameters while the user interacts — both, rather than either.")}>
      <FT x={16} y={24} c="tt">{L("平均电流 vs 连接间隔", "average current versus connection interval")}</FT>
      <line x1={X(0)} y1={Y(0)} x2={X(500)} y2={Y(0)} className="axis" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(250)} className="axis" />
      <polyline className="cv a" points={fpath(48, (i) => X(15 + i * 10), (i) => Y(Math.min(250, cur(15 + i * 10))))} />
      <circle cx={X(50)} cy={Y(cur(50))} r="4" className="fp" />
      <FT x={X(50) + 6} y={Y(cur(50)) - 4} c="tp">50 ms</FT>
      <circle cx={X(300)} cy={Y(cur(300))} r="4" className="fp" />
      <FT x={X(300) + 6} y={Y(cur(300)) - 4} c="tp">300 ms</FT>
      <FT x={X(0)} y={Y(0) + 18} c="tn">0</FT>
      <FT x={X(500)} y={Y(0) + 18} c="tn" a="end">1 s</FT>
      <FT x={X(0) - 6} y={Y(240)} c="tn" a="end">µA</FT>
      <FT x={40} y={Y(0) + 44} c="ts" w={580}>{L("从机延迟让外设跳过若干连接事件不应答,平均电流再降一个量级,而外设自己有数据要发时可以立刻在下一个事件醒来——所以上行不受影响,这比直接放大连接间隔更聪明。",
        "Slave latency lets the peripheral skip connection events, dropping average current another order of magnitude, while it may still wake at the very next event when it has data — so uplink is unaffected, which beats simply enlarging the interval.")}</FT>
    </FigFrame>
  );
};

FIGN["pr16-gatt"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={222} idx={idx}
      cap={L("GATT 是你在任何平台上调 BLE API 时实际面对的模型:服务下面挂特征,每个特征有值、属性(读/写/通知/指示)和描述符。通知不需要确认因而更快更省电,指示需要确认因而更可靠。而 ATT MTU 决定一次能传多少字节——默认 23 字节里只有 20 可用,不协商 MTU 是 BLE 吞吐上不去的最常见原因。",
        "GATT is the model you actually face in every BLE API: services containing characteristics, each with a value, properties (read, write, notify, indicate) and descriptors. Notifications are unacknowledged and therefore faster and cheaper; indications are acknowledged and therefore surer. And the ATT MTU decides how much fits in one exchange — the default 23 leaves 20 usable, and failing to negotiate it is the most common reason BLE throughput disappoints.")}>
      <FT x={16} y={24} c="tt">{L("GATT:服务 → 特征 → 属性", "GATT: service → characteristic → properties")}</FT>
      <FB x={40} y={56} w={180} h={40} k="p" t="Environmental Sensing 0x181A" tc="tk" />
      <FAP d="M130,98 L130,120" k="p" />
      <FB x={40} y={122} w={180} h={44} k="a" t="Temperature 0x2A6E" s="Read, Notify · 2 B" tc="tk" />
      <FB x={250} y={122} w={160} h={44} k="a" t="Humidity 0x2A6F" s="Read, Notify · 2 B" tc="tk" />
      <FB x={430} y={122} w={180} h={44} k="" t="Command 0xFFF1" s="Write · ≤ MTU−3 B" tc="tk" />
      <FT x={40} y={196} c="ts" w={580}>{L("连接后第一件事:协商 MTU(以及数据长度扩展)。把 MTU 从 23 提到 185,理论吞吐提高约九倍,而平均电流几乎不变——因为电流花在唤醒收音机上,不在多传几十字节上。",
        "The first thing to do after connecting: negotiate the MTU (and data length extension). Raising it from 23 to 185 gives about nine times the throughput at almost unchanged current — the current is spent waking the radio, not moving a few dozen more bytes.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   NW4 · pr25 — NAT types and the ICE flow
   ========================================================= */
FIGN["pr25-nat"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={252} idx={idx}
      cap={L("为什么对称型 NAT 是打洞的克星。锥型 NAT(上)对同一个内部端口,无论目标是谁,都用同一个外部端口——所以 A 从 STUN 学到的外部地址,B 直接往那里发就能到。对称型 NAT(下)对每个不同的目标分配一个新的外部端口——于是 A 通过 STUN 服务器学到的外部端口(5001),和 A 真正用来连 B 时会用的外部端口(5002)不是同一个,B 往 5001 发根本到不了 A。打洞的前提被破坏了。",
        "Why a symmetric NAT is the killer of hole punching. A cone NAT (top) maps one internal port to the same external port regardless of the destination — so the external address A learned from STUN is one B can send to directly. A symmetric NAT (bottom) assigns a new external port per destination — so the external port A learned via the STUN server (5001) is not the one A will actually use to reach B (5002), and B sending to 5001 never reaches A. The premise of hole punching is broken.")}>
      <FT x={16} y={24} c="tt">{L("锥型 vs 对称型 NAT", "cone versus symmetric NAT")}</FT>

      <FT x={16} y={58} c="tp">{L("锥型:目标不同,外部端口不变", "cone: same external port for every destination")}</FT>
      <FB x={40} y={68} w={70} h={30} k="" t="A :3000" tc="tk" />
      <FB x={150} y={68} w={80} h={30} k="p" t="NAT :5001" tc="tk" />
      <FA x1={112} y1={83} x2={148} y2={83} k="p" />
      <FA x1={232} y1={76} x2={300} y2={70} />
      <FT x={306} y={73} c="tn">STUN</FT>
      <FA x1={232} y1={90} x2={300} y2={98} />
      <FT x={306} y={101} c="tn">B</FT>
      <FT x={150} y={112} c="ta">{L("两个目标,同一个 5001 → B 可回连", "two destinations, one 5001 → B can reply")}</FT>

      <line x1={40} x2={620} y1={128} y2={128} className="ln f" />
      <FT x={16} y={152} c="ta">{L("对称型:每个目标一个新端口", "symmetric: a new port per destination")}</FT>
      <FB x={40} y={162} w={70} h={30} k="" t="A :3000" tc="tk" />
      <FB x={150} y={148} w={90} h={26} k="a" t="NAT :5001" tc="tk" />
      <FB x={150} y={182} w={90} h={26} k="a" t="NAT :5002" tc="tk" />
      <FA x1={112} y1={172} x2={148} y2={161} />
      <FA x1={112} y1={180} x2={148} y2={191} />
      <FA x1={242} y1={161} x2={310} y2={158} />
      <FT x={316} y={161} c="tn">STUN → {L("学到 5001", "learns 5001")}</FT>
      <FA x1={242} y1={195} x2={310} y2={198} k="a" />
      <FT x={316} y={201} c="ta">B → {L("其实要 5002", "actually 5002")}</FT>
      <FT x={40} y={232} c="ts" w={580}>{L("B 从信令拿到的是 5001,往那里发被 NAT 丢弃(A 从没经 5001 连过 B)。这就是为什么对称型 × 对称型 / 对称型 × 端口限制 必须走 TURN 中继。",
        "B receives 5001 from signalling and sends there, where the NAT drops it (A never contacted B via 5001). This is why symmetric × symmetric and symmetric × port-restricted must use a TURN relay.")}</FT>
    </FigFrame>
  );
};

FIGN["pr25-ice"] = ({ idx }) => {
  const L = useL();
  const rows = [
    { s: "1", t: L("收集候选:本地 / STUN 反射 / TURN 中继", "gather candidates: host / STUN-reflexive / TURN-relay"), k: "p" },
    { s: "2", t: L("经信令交换 SDP offer/answer + 候选", "exchange SDP offer/answer + candidates over signalling"), k: "" },
    { s: "3", t: L("逐对做连通性检查(STUN 绑定请求)", "connectivity checks pair by pair (STUN binding)"), k: "p" },
    { s: "4", t: L("提名能通的候选对(优先直连)", "nominate a working pair (direct preferred)"), k: "a" },
    { s: "5", t: L("DTLS 握手 → SRTP 加密媒体 / 数据通道", "DTLS handshake → SRTP media / data channel"), k: "a" },
  ];
  return (
    <FigFrame h={236} idx={idx}
      cap={L("ICE 把三种候选地址编排成一次连接。信令服务器只负责交换 SDP(能力描述 + 候选列表),不碰媒体;真正的连通性检查是双方直接互发 STUN 绑定请求,能收到回应的那一对就可用。ICE 优先选直连,只有全都不通时才落到 TURN 中继。建连之后,DTLS 在 UDP 上握出密钥,SRTP 加密媒体,而数据通道让你在同一条 P2P 链路上传任意二进制——这就是 WebRTC 不止能传音视频的原因。",
        "ICE orchestrates the three kinds of candidate into one connection. The signalling server only exchanges SDP (a capability description plus the candidate list) and never touches the media; the real connectivity checks are STUN binding requests the peers send each other directly, and the pair that gets a reply is usable. ICE prefers a direct pair and drops to a TURN relay only when none work. Once connected, DTLS handshakes keys over UDP, SRTP encrypts the media, and the data channel carries arbitrary binary over the same P2P link — which is why WebRTC is not only for audio and video.")}>
      <FT x={16} y={24} c="tt">{L("ICE:从候选到连接的五步", "ICE: five steps from candidate to connection")}</FT>
      {rows.map((r, i) => {
        const y = 52 + i * 34;
        return (
          <g key={i}>
            <FB x={40} y={y} w={26} h={26} k={r.k} t={r.s} tc="tk" />
            <FT x={80} y={y + 17} c="t" w={520}>{r.t}</FT>
            {i < rows.length - 1 && <FAP d={`M53,${y + 26} L53,${y + 34}`} k="p" />}
          </g>
        );
      })}
      <FT x={40} y={228} c="ts" w={580}>{L("信令通道由你自己实现(WebSocket、HTTP 皆可),它只传 SDP,不传媒体。STUN 便宜、几乎不耗资源;TURN 贵、要为全程媒体带宽买单——所以先 STUN,后 TURN 保底。",
        "You implement the signalling channel yourself (WebSocket, HTTP, anything); it carries only SDP, never media. STUN is cheap and nearly free; TURN is expensive and pays for the full media bandwidth — so STUN first, TURN as the safety net.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   NW5 · pr26 — QUIC handshake and head-of-line blocking
   ========================================================= */
FIGN["pr26-handshake"] = ({ idx }) => {
  const L = useL();
  const rows = [
    { n: "TCP + TLS 1.2", rtt: 3, k: "m" },
    { n: "TCP + TLS 1.3", rtt: 2, k: "m" },
    { n: "QUIC (1-RTT)", rtt: 1, k: "p" },
    { n: "QUIC 0-RTT " + L("(复用)", "(resumed)"), rtt: 0, k: "a" },
  ];
  const X0 = 170, U = 120;
  return (
    <FigFrame h={220} idx={idx}
      cap={L("QUIC 把 TCP 三次握手和 TLS 1.3 握手合并成一次往返。TCP + TLS 1.3 要两个往返才能发出第一个字节(一个给 TCP 握手,一个给 TLS);TLS 1.2 要三个。QUIC 把传输和加密的握手叠在一起,1-RTT;会话复用时甚至能在第一个数据包里带上应用数据,0-RTT。在高延迟链路上(移动网络、跨国),这一到两个往返的差别直接是用户能感觉到的打开速度。",
        "QUIC merges the TCP three-way handshake and the TLS 1.3 handshake into one round trip. TCP + TLS 1.3 needs two round trips before the first byte (one for the TCP handshake, one for TLS); TLS 1.2 needs three. QUIC overlaps the transport and crypto handshakes into 1-RTT, and on resumption can carry application data in the very first packet — 0-RTT. On a high-latency link (mobile, intercontinental) that one-to-two round-trip difference is load speed the user can feel.")}>
      <FT x={16} y={24} c="tt">{L("建连往返数", "round trips before first byte")}</FT>
      {rows.map((r, i) => {
        const y = 52 + i * 38;
        return (
          <g key={i}>
            <FT x={16} y={y + 20} c="tk">{r.n}</FT>
            {r.rtt === 0
              ? <g><rect x={X0} y={y + 4} width={20} height={24} rx="2" className="bx a" /><FT x={X0 + 30} y={y + 20} c="ta">0-RTT · {L("数据即刻发出", "data sent at once")}</FT></g>
              : Array.from({ length: r.rtt }, (_, k) => (
                <g key={k}>
                  <rect x={X0 + k * U} y={y + 4} width={U - 10} height={24} rx="2" className={`bx ${r.k}`} />
                  <text x={X0 + k * U + (U - 10) / 2} y={y + 20} textAnchor="middle" className="tn">RTT {k + 1}</text>
                </g>
              ))}
            {r.rtt > 0 && <FT x={X0 + r.rtt * U + 6} y={y + 20} c="tm">{r.rtt} ×</FT>}
          </g>
        );
      })}
      <FT x={16} y={214} c="ts" w={600}>{L("0-RTT 的代价:第一个包里的数据可被重放,所以只能承载幂等请求(见 EN1),否则「下单」可能被重放成两单。",
        "The price of 0-RTT: the data in the first packet is replayable, so it may carry only idempotent requests (EN1), or 'place order' could be replayed into two.")}</FT>
    </FigFrame>
  );
};

FIGN["pr26-hol"] = ({ idx }) => {
  const L = useL();
  const S = 26, GAP = 4;
  // three streams, one packet lost in stream B
  const streams = [
    { name: "A", pkts: [1, 1, 1, 1], lost: -1, k: "p" },
    { name: "B", pkts: [1, 1, 0, 1], lost: 2, k: "a" },
    { name: "C", pkts: [1, 1, 1, 1], lost: -1, k: "p" },
  ];
  const X0 = 120;
  return (
    <FigFrame h={248} idx={idx}
      cap={L("队头阻塞,一图看清。三条多路复用的流,B 的第 3 个包丢了。上半:TCP 只有一条按序字节流,所以在 B 的丢包被重传补上之前,连 A 和 C 后面已经到达的数据也不能交付——一个丢包冻结了全部三条流。下半:QUIC 的每条流独立确认、独立重传,B 停下等重传,而 A、C 照常前进。这就是 HTTP/3 相对 HTTP/2 在有丢包的网络上更快的全部原因——不是带宽更大,是一条流的意外不再连累其他流。",
        "Head-of-line blocking in one picture. Three multiplexed streams; the third packet of B is lost. Top: TCP is a single in-order byte stream, so until B's loss is retransmitted, even A's and C's later packets that already arrived cannot be delivered — one loss freezes all three streams. Bottom: QUIC acknowledges and retransmits each stream independently, so B stops to wait while A and C carry on. This is the entire reason HTTP/3 beats HTTP/2 on a lossy network — not more bandwidth, but one stream's mishap no longer dragging the others.")}>
      <FT x={16} y={24} c="tt">{L("一个丢包,两种后果", "one lost packet, two outcomes")}</FT>

      <FT x={16} y={54} c="tm">TCP / HTTP2</FT>
      {streams.map((s, si) => (
        <g key={si}>
          <FT x={X0 - 14} y={64 + si * (S + GAP) + 17} c="tk" a="end">{s.name}</FT>
          {s.pkts.map((p, pi) => (
            <g key={pi}>
              <rect x={X0 + pi * (S + GAP)} y={64 + si * (S + GAP)} width={S} height={S} rx="2"
                className={`bx ${p === 0 ? "" : s.k}`} fillOpacity={p === 0 ? 0.15 : (pi >= 2 ? 0.35 : 1)}
                stroke={p === 0 ? "var(--accent)" : undefined} strokeDasharray={p === 0 ? "3 2" : undefined} />
              {p === 0 && <text x={X0 + pi * (S + GAP) + S / 2} y={64 + si * (S + GAP) + 17} textAnchor="middle" className="ta">✕</text>}
            </g>
          ))}
        </g>
      ))}
      <FT x={X0 + 2 * (S + GAP) - 2} y={64 + 3 * (S + GAP) + 8} c="ta">{L("↑ 丢包后所有流的数据都被冻结,等重传", "↑ after the loss, every stream's data is frozen, waiting")}</FT>

      <line x1={40} x2={620} y1={168} y2={168} className="ln f" />
      <FT x={16} y={190} c="tp">QUIC / HTTP3</FT>
      {streams.map((s, si) => (
        <g key={si}>
          <FT x={X0 - 14} y={196 + si * (S + GAP) + 17} c="tk" a="end">{s.name}</FT>
          {s.pkts.map((p, pi) => (
            <g key={pi}>
              <rect x={X0 + pi * (S + GAP)} y={196 + si * (S + GAP)} width={S} height={S} rx="2"
                className={`bx ${p === 0 ? "" : s.k}`} fillOpacity={p === 0 ? 0.15 : 1}
                stroke={p === 0 ? "var(--accent)" : undefined} strokeDasharray={p === 0 ? "3 2" : undefined} />
              {p === 0 && <text x={X0 + pi * (S + GAP) + S / 2} y={196 + si * (S + GAP) + 17} textAnchor="middle" className="ta">✕</text>}
            </g>
          ))}
        </g>
      ))}
      <FT x={X0 + 4 * (S + GAP) + 6} y={196 + (S + GAP) + 17} c="tp">{L("只有 B 停下,A/C 照常前进", "only B waits; A and C proceed")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   RF4 · pr27 — managed flooding vs routing; roles & keys
   ========================================================= */
FIGN["pr27-flood"] = ({ idx }) => {
  const L = useL();
  // left: routing picks one path; right: flooding ripples everywhere
  const nodesL = [[40, 60], [80, 40], [80, 90], [120, 55], [160, 75], [200, 55]];
  const path = [[40, 60], [80, 40], [120, 55], [160, 75], [200, 55]];
  const nodesR = [[350, 60], [390, 40], [390, 90], [430, 55], [470, 75], [510, 55], [470, 35], [430, 100]];
  return (
    <FigFrame h={218} idx={idx}
      cap={L("同一件事,两种做法。左:路由(Zigbee/Thread)——每个节点查路由表,消息沿一条选定的路径走,省广播,但每个节点要维护一张表,节点变化时还要重新收敛。右:受控泛洪(蓝牙 Mesh)——没有路由表,每个中继收到就再广播一遍,消息像涟漪铺满全网。多花了广播次数,换来零路由状态、天生自愈、和「任何 BLE 芯片都能加入」。",
        "One job, two ways. Left: routing (Zigbee/Thread) — each node consults a routing table and the message follows a chosen path, sparing broadcasts but requiring every node to keep a table and to reconverge when nodes change. Right: managed flooding (Bluetooth Mesh) — no routing table, every relay rebroadcasts what it receives, and the message spreads like a ripple. It spends broadcasts to buy zero routing state, self-healing by construction, and 'any BLE chip can join'.")}>
      <FT x={16} y={24} c="tt">{L("路由 vs 受控泛洪", "routing versus managed flooding")}</FT>
      <FT x={40} y={48} c="tp">{L("路由:一条选定的路径", "routing: one chosen path")}</FT>
      {nodesL.map((n, i) => <circle key={i} cx={n[0]} cy={n[1] + 20} r="5" className="fp" fillOpacity={path.some((p) => p[0] === n[0] && p[1] === n[1]) ? 1 : 0.3} />)}
      {path.slice(0, -1).map((p, i) => <line key={i} x1={p[0]} y1={p[1] + 20} x2={path[i + 1][0]} y2={path[i + 1][1] + 20} className="ln p" />)}
      <FT x={40} y={175} c="tn">{L("每节点一张路由表;节点挂了要重新收敛", "a routing table per node; a dead node forces reconvergence")}</FT>

      <line x1={320} x2={320} y1={40} y2={180} className="ln f" />
      <FT x={350} y={48} c="ta">{L("泛洪:每个中继都再广播", "flooding: every relay rebroadcasts")}</FT>
      {nodesR.map((n, i) => nodesR.filter((m, j) => j !== i && Math.hypot(m[0] - n[0], m[1] - n[1]) < 55).map((m, j) => (
        <line key={`${i}-${j}`} x1={n[0]} y1={n[1] + 20} x2={m[0]} y2={m[1] + 20} className="ln a d" strokeOpacity="0.4" />
      )))}
      {nodesR.map((n, i) => i === 0
        ? <rect key={i} x={n[0] - 4} y={n[1] + 16} width="8" height="8" className="fa" />
        : <circle key={i} cx={n[0]} cy={n[1] + 20} r="4" className="fa" fillOpacity="0.85" />)}
      <FT x={350} y={175} c="tn">{L("每节点一个小缓存;节点挂了自动绕过", "a small cache per node; a dead node is routed around")}</FT>
    </FigFrame>
  );
};

FIGN["pr27-roles"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={244} idx={idx}
      cap={L("蓝牙 Mesh 的两件独特设计。上:节点角色。中继节点负责再广播;低功耗节点(LPN)从不转发、大部分时间睡觉,靠一个常供电的友节点(Friend)替它缓存消息、等它醒来一次性取走——这是电池设备在泛洪网里活下去的办法;代理节点用 GATT 连接给手机开一扇门。下:两层密钥。网络密钥(NetKey)让中继能验证并转发消息、却读不懂内容;应用密钥(AppKey)才能解出真正的负载。于是「转发」和「读懂」被彻底分开——一盏灯能帮忙转发一条它无权执行的调光命令。",
        "Two designs unique to Bluetooth Mesh. Top: node roles. A relay rebroadcasts; a low-power node (LPN) never forwards and sleeps most of the time, relying on a mains-powered friend to cache its messages and hand them over when it briefly wakes — how a battery device survives in a flooding network; a proxy node opens a GATT door for a phone. Bottom: two-layer keys. The network key (NetKey) lets a relay authenticate and forward a message without being able to read its content; only the application key (AppKey) decrypts the real payload. So 'forwarding' and 'understanding' are cleanly separated — a light can relay a dimming command it has no right to execute.")}>
      <FT x={16} y={24} c="tt">{L("节点角色 与 两层密钥", "node roles and two-layer keys")}</FT>
      <FB x={40} y={48} w={120} h={40} k="p" t={L("中继节点", "relay node")} s={L("再广播", "rebroadcasts")} tc="tk" />
      <FB x={172} y={48} w={120} h={40} k="" t={L("低功耗节点 LPN", "low-power node")} s={L("睡觉,不转发", "sleeps, no relay")} tc="tk" />
      <FB x={304} y={48} w={120} h={40} k="a" t={L("友节点 Friend", "friend node")} s={L("替 LPN 缓存", "caches for the LPN")} tc="tk" />
      <FB x={436} y={48} w={120} h={40} k="" t={L("代理节点", "proxy node")} s={L("给手机开 GATT", "GATT door for a phone")} tc="tk" />
      <FAP d="M232,90 L360,90" k="a" dash />
      <FT x={296} y={104} c="ta" a="middle">{L("LPN 醒来时向友节点取消息", "LPN wakes and polls its friend")}</FT>

      <line x1={40} x2={620} y1={124} y2={124} className="ln f" />
      <FBytes x={60} y={150} w={90} h={30} bytes={[L("网络头", "net hdr"), L("应用负载", "app payload")]} k={(i) => i === 0 ? "p" : "a"} />
      <FT x={60} y={200} c="tp">{L("↑ NetKey:中继能验证+转发,读不懂", "↑ NetKey: a relay authenticates + forwards, cannot read")}</FT>
      <FT x={60} y={220} c="ta">{L("↑ AppKey:只有目标设备能解出真正的命令", "↑ AppKey: only the target device decrypts the real command")}</FT>
      <FT x={360} y={165} c="ts" w={260}>{L("发布订阅寻址:单播(一台设备)、组(一批灯)、虚拟地址(标签)。开关发布到一个组,订阅这个组的灯全亮。",
        "Publish/subscribe addressing: unicast (one device), group (a set of lights), virtual (a label). A switch publishes to a group and every light subscribed to it turns on.")}</FT>
    </FigFrame>
  );
};
