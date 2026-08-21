/* =========================================================
   figures3.jsx — lecture figures (W6–W8, pr17–pr24)
                   + the <Figure> component + window exports
   ---------------------------------------------------------
   Uses the primitives from figures.jsx / figures2.jsx.
   ========================================================= */

/* =========================================================
   RF2 · pr17 — LoRa: spreading factor is the whole trade
   ========================================================= */
FIGN["pr17-sf"] = ({ idx }) => {
  const L = useL();
  const { X, Y } = faxes(80, 56, 480, 110, 5, 1600);
  // time on air (ms) at each SF for a 24 B payload, roughly doubling
  const toa = [62, 113, 205, 371, 823, 1483];
  return (
    <FigFrame h={236} idx={idx}
      cap={L("扩频因子每加一档,空中时间大约翻倍。SF7 发一条 24 字节消息约 60 ms,SF12 接近 1.5 秒——足足二十多倍。而欧洲 868MHz 频段有 1% 占空比限制:发 1.5 秒之后必须静默 150 秒。把这两件事乘起来,「一天能发多少条」就是一个可以精确算出来的、常常令人沮丧的数字。这就是整个 LPWAN 工程的核心取舍。",
        "Each step of the spreading factor roughly doubles time on air. A 24-byte message takes about 60 ms at SF7 and close to 1.5 seconds at SF12 — more than twenty times. And the European 868 MHz band imposes a 1% duty cycle: transmit for 1.5 seconds and you must stay silent for 150. Multiply those together and 'messages per day' is an exactly computable and frequently depressing number. This is the central trade of all LPWAN engineering.")}>
      <FT x={16} y={24} c="tt">{L("空中时间随扩频因子翻倍(24 字节)", "time on air doubles with spreading factor (24 bytes)")}</FT>
      <line x1={X(0)} y1={Y(0)} x2={X(5)} y2={Y(0)} className="axis" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(1600)} className="axis" />
      {toa.map((t, i) => (
        <g key={i}>
          <rect x={X(i) + 20} y={Y(t)} width={44} height={Y(0) - Y(t)} className={i >= 4 ? "fa" : "fp"} fillOpacity={0.85} />
          <FT x={X(i) + 42} y={Y(t) - 5} c="tn" a="middle">{t}ms</FT>
          <FT x={X(i) + 42} y={Y(0) + 16} c="tk" a="middle">SF{7 + i}</FT>
        </g>
      ))}
      <FT x={X(0) - 6} y={Y(1500)} c="tn" a="end">1.5s</FT>
      <FT x={40} y={Y(0) + 40} c="ts" w={580}>{L("SF 每加一档:覆盖变远约 2.5 dB,空中时间约翻倍,每天能发的条数约减半。ADR 让每台设备用它能用的最小 SF,而不是全网统一。",
        "Each SF step buys about 2.5 dB of link budget, roughly doubles airtime and roughly halves the daily budget. Adaptive data rate puts every device on the lowest SF it can use, never one setting for the whole network.")}</FT>
    </FigFrame>
  );
};

FIGN["pr17-duty"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={196} idx={idx}
      cap={L("占空比不是建议,是法规。欧洲 868MHz 常见子频段限制 1%:每发一段,接下来必须静默这段时间的 99 倍。所以在 SF12 上发一条 1.5 秒的消息之后,你必须闭嘴 150 秒——「每 5 分钟上报一次」在 SF12 上是违法的,不是「性能不好」。压缩载荷(用 CBOR 或手工位打包)在 LoRa 上省下的不是带宽,是法规允许你占用的时间。",
        "The duty cycle is not advice, it is regulation. A common 868 MHz sub-band in Europe limits you to 1%: after each transmission you must stay silent for ninety-nine times as long. So after a 1.5-second message at SF12 you must be quiet for 150 seconds — 'report every five minutes' at SF12 is not slow, it is illegal. Shrinking the payload (with CBOR or hand-rolled bit packing) on LoRa saves not bandwidth but the time the regulator lets you occupy.")}>
      <FT x={16} y={24} c="tt">{L("1% 占空比:发 1 静默 99", "the 1% duty cycle: transmit 1, stay silent 99")}</FT>
      <rect x={60} y={56} width={12} height={30} className="fa" />
      <FT x={66} y={100} c="ta" a="middle">TX</FT>
      <rect x={72} y={62} width={520} height={18} className="fm" fillOpacity={0.4} />
      <FT x={332} y={75} textAnchor="middle" className="tn" a="middle">{L("强制静默(99 ×)", "mandatory silence (99 ×)")}</FT>
      <FT x={40} y={132} c="ts" w={580}>{L("由此,「一天能发多少条」= 86400 × 占空比 ÷ 空中时间。SF12、24 字节、1% 下大约是每天几十条,而产品经理往往设想每分钟一条。",
        "From this, 'messages per day' = 86400 × duty cycle ÷ time on air. At SF12, 24 bytes, 1%, that is a few dozen a day, while the product plan often assumed once a minute.")}</FT>
      <FT x={40} y={172} c="tp" w={580}>{L("NB-IoT 走授权频谱和运营商网络,没有占空比限制、下行更自由,代价是资费与入网时延。",
        "NB-IoT runs on licensed spectrum and a carrier network with no duty cycle and freer downlink, paid for in subscription fees and attach latency.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   RF3 · pr18 — mesh: who forwards, and per-hop loss
   ========================================================= */
FIGN["pr18-mesh"] = ({ idx }) => {
  const L = useL();
  const nodes = [
    { x: 60, y: 90, t: "gw" }, { x: 150, y: 60, t: "r" }, { x: 150, y: 120, t: "r" },
    { x: 240, y: 50, t: "e" }, { x: 240, y: 95, t: "r" }, { x: 240, y: 140, t: "e" },
    { x: 330, y: 80, t: "e" }, { x: 330, y: 130, t: "e" }, { x: 430, y: 110, t: "e" },
  ];
  const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [2, 5], [4, 6], [4, 7]];
  return (
    <FigFrame h={214} idx={idx}
      cap={L("网状网用中继换覆盖:每个常供电节点(实心)都可以帮别人转发,于是一栋楼里的传感器不需要都能听见网关。第一条硬约束是能量——转发意味着收音机必须常开,所以电池设备只能当终端节点(空心),不能当路由器。一个「全网状、全电池」的方案在物理上就不成立,而这是很多智能家居项目在第二年电池集体报废时才学到的。",
        "A mesh trades relaying for coverage: every mains-powered node (filled) can forward for others, so sensors across a building need not all hear the gateway. The first hard constraint is energy — forwarding means the radio stays on, so battery devices can only be end nodes (hollow), never routers. An all-mesh, all-battery design is physically impossible, which many smart-home projects learn in year two when the batteries die together.")}>
      <FT x={16} y={24} c="tt">{L("谁在转发,谁在耗电", "who forwards, who pays")}</FT>
      {edges.map(([a, b], i) => (
        <line key={i} x1={nodes[a].x} y1={nodes[a].y} x2={nodes[b].x} y2={nodes[b].y} className="ln f" />
      ))}
      {nodes.map((n, i) => (
        n.t === "gw"
          ? <rect key={i} x={n.x - 7} y={n.y - 7} width={14} height={14} className="fa" />
          : <circle key={i} cx={n.x} cy={n.y} r={n.t === "r" ? 7 : 6}
            fill={n.t === "r" ? "var(--primary)" : "var(--bg)"} stroke={n.t === "r" ? "var(--primary)" : "var(--muted)"} strokeWidth="1.5" />
      ))}
      <rect x={480} y={52} width={12} height={12} className="fa" />
      <FT x={498} y={62} c="tn">{L("网关", "gateway")}</FT>
      <circle cx={486} cy={82} r="6" className="fp" />
      <FT x={498} y={86} c="tn">{L("路由(常供电)", "router (mains)")}</FT>
      <circle cx={486} cy={104} r="6" fill="var(--bg)" stroke="var(--muted)" strokeWidth="1.5" />
      <FT x={498} y={108} c="tn">{L("终端(电池)", "end (battery)")}</FT>
      <FT x={40} y={190} c="ts" w={580}>{L("网状网的部署规划本质上是「常供电节点的选址问题」,和传感器放哪儿关系不大。路由节点太少,边缘节点先成为孤儿。",
        "Planning a mesh is in essence choosing where the mains-powered nodes go; where the sensors go barely enters into it. Too few routers and the edge nodes orphan first.")}</FT>
    </FigFrame>
  );
};

FIGN["pr18-hops"] = ({ idx }) => {
  const L = useL();
  const { X, Y } = faxes(80, 56, 480, 110, 6, 100);
  const pdr = (q) => Array.from({ length: 7 }, (_, h) => Math.pow(q, h) * 100);
  return (
    <FigFrame h={224} idx={idx}
      cap={L("端到端送达率是单跳成功率的跳数次方——每跳都是乘法。单跳 99% 时五跳还有 95%,单跳 92% 时五跳只剩 66%。这就是为什么网状网的直径必须被控制住:Zigbee 与 Thread 都有跳数上限,不是设计缺陷,是数学。同理,每多一跳延迟也增加一次。",
        "End-to-end delivery is the per-hop success rate raised to the hop count — every hop multiplies. At 99% per hop, five hops still deliver 95%; at 92% per hop, five hops leave only 66%. This is why the diameter of a mesh must be bounded: the hop limits in Zigbee and Thread are not a design flaw, they are arithmetic. Latency, likewise, adds one hop at a time.")}>
      <FT x={16} y={24} c="tt">{L("端到端送达率 vs 跳数", "end-to-end delivery versus hop count")}</FT>
      <line x1={X(0)} y1={Y(0)} x2={X(6)} y2={Y(0)} className="axis" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(100)} className="axis" />
      {[0.99, 0.95, 0.92].map((q, i) => (
        <g key={i}>
          <polyline className={`cv ${q < 0.95 ? "a" : q < 0.99 ? "" : "cv"}`}
            points={fpath(7, (h) => X(h), (h) => Y(pdr(q)[h]))}
            stroke={q < 0.95 ? "var(--accent)" : q < 0.99 ? "var(--muted)" : "var(--primary)"} />
          <FT x={X(6) + 4} y={Y(pdr(q)[6]) + 4} c={q < 0.95 ? "ta" : "tm"}>{Math.round(q * 100)}%</FT>
        </g>
      ))}
      <FT x={X(0)} y={Y(0) + 18} c="tn">0</FT>
      <FT x={X(6)} y={Y(0) + 18} c="tn" a="end">6 {L("跳", "hops")}</FT>
      <FT x={40} y={Y(0) + 44} c="ts" w={580}>{L("Thread 把 IPv6/6LoWPAN 带进网状网,让每个设备有真正的 IP 地址;Matter 站在其上统一数据模型——把设备描述成端点、集群、属性,于是「一个开关」在所有生态里是同一件事。",
        "Thread brings IPv6 and 6LoWPAN into the mesh so every device has a real IP address; Matter sits above it and unifies the data model — describing devices as endpoints, clusters and attributes, so 'a switch' means the same thing in every ecosystem.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   DT1 · pr19 — one reading, four byte counts
   ========================================================= */
FIGN["pr19-sizes"] = ({ idx }) => {
  const L = useL();
  const rows = [
    { n: "JSON", b: 92, k: "fa" },
    { n: "MessagePack", b: 58, k: "fp" },
    { n: "CBOR", b: 56, k: "fp" },
    { n: "Protobuf", b: 24, k: "fp" },
  ];
  const mx = 92;
  return (
    <FigFrame h={210} idx={idx}
      cap={L("同一条遥测——设备 ID、时间戳、温度、湿度、电量——用 JSON 写出来约 92 字节,CBOR 约 56,Protobuf 带 schema 只要 24。在以太网服务器上这个差别可以忽略;在按空中时间收费的 LoRa 或者按字节计费的蜂窝上,它直接乘上你的设备数和上报频率,变成一个能上财务报表的数。",
        "The same telemetry — device id, timestamp, temperature, humidity, battery — is about 92 bytes as JSON, 56 as CBOR, and 24 as Protobuf with a schema. On an Ethernet server the difference is noise; on LoRa billed in airtime or cellular billed per byte, it multiplies by your fleet size and reporting rate into a number that reaches the finance report.")}>
      <FT x={16} y={24} c="tt">{L("同一条数据,四种字节数", "one reading, four byte counts")}</FT>
      {rows.map((r, i) => {
        const y = 54 + i * 34;
        const w = (r.b / mx) * 420;
        return (
          <g key={i}>
            <FT x={40} y={y + 17} c="tk">{r.n}</FT>
            <rect x={170} y={y} width={w} height={24} rx="2" className={r.k} fillOpacity={0.85} />
            <FT x={170 + w + 8} y={y + 17} c="tm">{r.b} B</FT>
          </g>
        );
      })}
      <FT x={40} y={198} c="ts" w={580}>{L("结论不是「二进制更好」:JSON 在网关以北几乎总是对的(可读、可 grep、零依赖);CBOR 无需 schema 就省一半;Protobuf 最省但字段号一旦发布不能改用途。",
        "The conclusion is not 'binary is better': JSON is almost always right north of the gateway (readable, greppable, zero dependencies); CBOR halves the size with no schema; Protobuf is smallest but a field number, once released, may never be reused.")}</FT>
    </FigFrame>
  );
};

FIGN["pr19-varint"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={210} idx={idx}
      cap={L("Protobuf 的 varint 用每个字节的最高位表示「还有下一个字节」:小数字只占 1 字节,大数字才多花。而 zigzag 编码把有符号数映射成无符号——0→0、-1→1、1→2、-2→3——于是绝对值小的负数也小。这两个技巧是「同样的字段,小值省字节」的来源,也是为什么在设备侧把浮点换成定点、把绝对时间换成相对秒能进一步压缩。",
        "Protobuf's varint uses the top bit of each byte to mean 'another byte follows': small numbers take one byte, large ones cost more. Zigzag encoding maps signed to unsigned — 0→0, -1→1, 1→2, -2→3 — so small-magnitude negatives are small too. These two tricks are why the same field costs fewer bytes for small values, and why converting float to fixed point and absolute time to relative seconds compresses further on the device.")}>
      <FT x={16} y={24} c="tt">varint + zigzag</FT>
      <FT x={40} y={58} c="tm">300 = 0x012C:</FT>
      <FBytes x={170} y={44} w={110} h={26} bytes={["1010 1100", "0000 0010"]} k={(i) => i === 0 ? "p" : "a"} />
      <FT x={396} y={62} c="tn">{L("最高位 1 = 续,0 = 末尾", "top bit 1 = more, 0 = last")}</FT>

      <FT x={40} y={106} c="tm">zigzag:</FT>
      {[[0, 0], [-1, 1], [1, 2], [-2, 3], [2, 4]].map(([s, z], i) => (
        <g key={i}>
          <FT x={130 + i * 90} y={106} c="tp" a="middle">{s}</FT>
          <FT x={130 + i * 90} y={122} c="tn" a="middle">→ {z}</FT>
        </g>
      ))}
      <FT x={40} y={158} c="ts" w={580}>{L("所以在设备侧值得做两件小事:把 23.45 °C 存成整数 2345(定点),把绝对时间戳换成当天秒数(相对时间)。浮点每种编码都要 4–8 字节,小整数只要 1–2 字节。",
        "So two small wins are worth taking on the device: store 23.45 °C as the integer 2345 (fixed point) and the timestamp as seconds since midnight (relative time). A float costs four to eight bytes in every encoding; a small integer costs one or two.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   DT2 · pr20 — the shape of an interface
   ========================================================= */
FIGN["pr20-patterns"] = ({ idx }) => {
  const L = useL();
  const rows = [
    { p: L("一问一答", "request/response"), impl: "REST · gRPC unary", k: "p" },
    { p: L("客户端上报", "client reporting"), impl: "gRPC client stream · MQTT", k: "p" },
    { p: L("服务端推送", "server push"), impl: "gRPC server stream · SSE · WebSocket", k: "a" },
    { p: L("双向实时", "bidirectional"), impl: "gRPC bidi · WebSocket", k: "a" },
  ];
  return (
    <FigFrame h={214} idx={idx}
      cap={L("接口的形状应该由请求模式决定,不是由团队偏好决定。四种模式各有其恰当的实现,而选错形状的代价常常被误当成协议的问题:服务端内存被连接吃满,往往不是因为协议慢,而是因为选了「每客户端一条长连接」的形状。轮询是最贵的伪装——它的成本与事件频率无关,只与轮询频率有关。",
        "The shape of an interface should follow the request pattern, not team preference. Each of four patterns has its right implementation, and the cost of the wrong shape is often mistaken for a protocol problem: server memory eaten by connections is usually not a slow protocol but the choice of one long-lived connection per client. Polling is the most expensive disguise — its cost is independent of the event rate and proportional to the poll rate.")}>
      <FT x={16} y={24} c="tt">{L("请求模式决定实现", "the request pattern decides the implementation")}</FT>
      <FT x={40} y={54} c="tm">{L("模式", "pattern")}</FT>
      <FT x={230} y={54} c="tm">{L("恰当的实现", "the right implementation")}</FT>
      <line x1={40} x2={620} y1={60} y2={60} className="ln f" />
      {rows.map((r, i) => {
        const y = 74 + i * 34;
        return (
          <g key={i}>
            <rect x={40} y={y} width={170} height={26} rx="3" className={`bx ${r.k}`} />
            <text x={125} y={y + 17} textAnchor="middle" className="tk">{r.p}</text>
            <FT x={230} y={y + 17} c="tm" w={380}>{r.impl}</FT>
          </g>
        );
      })}
      <FT x={40} y={202} c="ts" w={580}>{L("HTTP/2 的多路复用消除了应用层队头阻塞(TCP 层的仍在,这正是 HTTP/3 走向 QUIC 的原因);gRPC 的价值不只在性能,更在 .proto 生成两端代码、类型不匹配在编译期暴露。",
        "HTTP/2 multiplexing removes application-level head-of-line blocking (the TCP-level kind remains, which is why HTTP/3 moved to QUIC); gRPC's value is not only speed but that one .proto generates both sides and type mismatches fail at build time.")}</FT>
    </FigFrame>
  );
};

FIGN["pr20-http"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={200} idx={idx}
      cap={L("HTTP 的三次修补,每一次都在解决前一版的队头阻塞。HTTP/1.1:一条连接一次一个请求,慢的请求挡住后面的。HTTP/2:一条连接多路复用许多请求,消除应用层队头阻塞——但一个 TCP 丢包仍然阻塞所有流。HTTP/3:改用 QUIC(UDP 上的多路复用),连 TCP 层的队头阻塞也消除了。",
        "Three rounds of repair to HTTP, each solving the previous version's head-of-line blocking. HTTP/1.1: one request at a time on a connection, and a slow one blocks those behind it. HTTP/2: many requests multiplexed on one connection, removing application-level blocking — but one TCP loss still stalls every stream. HTTP/3: QUIC (multiplexing over UDP), which removes even the TCP-level blocking.")}>
      <FT x={16} y={24} c="tt">HTTP/1.1 → 2 → 3</FT>
      <FB x={40} y={56} w={170} h={44} k="m" t="HTTP/1.1" s={L("一次一个请求", "one request at a time")} tc="tk" />
      <FA x1={214} y1={78} x2={250} y2={78} />
      <FB x={254} y={56} w={170} h={44} k="p" t="HTTP/2" s={L("多路复用(应用层)", "multiplexed (app layer)")} tc="tk" />
      <FA x1={428} y1={78} x2={464} y2={78} k="p" />
      <FB x={468} y={56} w={150} h={44} k="a" t="HTTP/3 · QUIC" s={L("UDP 上多路复用", "multiplexed over UDP")} tc="tk" />
      <FT x={40} y={140} c="ts" w={580}>{L("头部压缩(HPACK/QPACK)把重复的头压掉;对一个每秒几十个小请求的网关,多路复用 + 头压缩往往比换编码更管用。",
        "Header compression (HPACK/QPACK) removes repeated headers; for a gateway making dozens of small requests a second, multiplexing plus header compression often beats changing the encoding.")}</FT>
      <FT x={40} y={180} c="tp" w={580}>{L("gRPC 跑在 HTTP/2 上,浏览器不能直接调(需 grpc-web 或网关),调试没有 curl 顺手——这是它的代价。",
        "gRPC runs on HTTP/2; browsers cannot call it directly (grpc-web or a gateway is required) and it lacks curl's immediacy — that is its price.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   DT3 · pr21 — time: drift and the sawtooth
   ========================================================= */
FIGN["pr21-drift"] = ({ idx }) => {
  const L = useL();
  const { X, Y } = faxes(80, 56, 480, 110, 7, 60);
  // sawtooth: daily sync resets, drift 30 ppm ~ 2.6 s/day
  const err = [];
  for (let d = 0; d <= 70; d++) {
    const day = d / 10;
    err.push((day % 1) * 2.6);
  }
  const nofix = Array.from({ length: 71 }, (_, i) => (i / 10) * 2.6);
  return (
    <FigFrame h={230} idx={idx}
      cap={L("时钟误差随时间累积,而校时是一次次把它拉回。廉价 RTC 每天漂几秒(30 ppm ≈ 2.6 秒/天),从不校时的话一周就是半分钟。每天校一次形成锯齿——但注意锯齿的峰值:在下一次校时之前,误差已经涨到接近一天的漂移量。如果你的业务需要毫秒级排序,「每天校一次」远远不够。",
        "Clock error accumulates over time, and each sync pulls it back. A cheap RTC drifts seconds a day (30 ppm ≈ 2.6 s/day), and never syncing makes that half a minute in a week. Daily syncing produces the sawtooth — but note its peak: just before the next sync, the error has grown to nearly a full day of drift. If your business needs millisecond ordering, once a day is nowhere near enough.")}>
      <FT x={16} y={24} c="tt">{L("时钟误差:漂移 vs 每日校时", "clock error: drift versus daily sync")}</FT>
      <line x1={X(0)} y1={Y(0)} x2={X(7)} y2={Y(0)} className="axis" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(60)} className="axis" />
      <polyline className="cv m" points={fpath(71, (i) => X(i / 10), (i) => Y(Math.min(60, nofix[i])))} />
      <polyline className="cv a" points={err.map((e, i) => `${X(i / 10)},${Y(e)}`).join(" ")} />
      <FT x={X(7) + 2} y={Y(52)} c="tm" a="end">{L("不校时", "no sync")}</FT>
      <FT x={X(3.5)} y={Y(6)} c="ta">{L("每天校时", "daily sync")}</FT>
      <FT x={X(0)} y={Y(0) + 18} c="tn">0</FT>
      <FT x={X(7)} y={Y(0) + 18} c="tn" a="end">7 {L("天", "d")}</FT>
      <FT x={40} y={Y(0) + 44} c="ts" w={580}>{L("三档精度:秒级用每天 NTP;毫秒级用 chrony 持续校准;微秒级用 PTP 硬件打时间戳。而设备上报时应带上「距上次校时多久」,让后端自己判断可信度。",
        "Three precisions: seconds from daily NTP, milliseconds from continuous chrony, microseconds from PTP with hardware timestamps. And a device should report seconds-since-last-sync so the backend can judge the timestamp's credibility itself.")}</FT>
    </FigFrame>
  );
};

FIGN["pr21-ntp"] = ({ idx }) => {
  const L = useL();
  const A = 100, B = 540, mid = (A + B) / 2;
  return (
    <FigFrame h={222} idx={idx}
      cap={L("NTP 用四个时间戳同时解出时钟偏移和往返延迟:t0 客户端发出、t1 服务端收到、t2 服务端回复、t3 客户端收到。偏移 = ((t1−t0)+(t2−t3))/2。这个公式假设去程和回程一样长——在 4G、Wi-Fi 或者有排队的链路上这个假设不成立,残余误差大致就是不对称量的一半。所以把 NTP 精度当成毫秒级承诺,是在没有测量的情况下相信一个假设。",
        "NTP solves for clock offset and round-trip delay from four timestamps: t0 client sends, t1 server receives, t2 server replies, t3 client receives. Offset = ((t1−t0)+(t2−t3))/2. The formula assumes the two directions take equally long — false on 4G, Wi-Fi or any queued link, where the residual error is roughly half the asymmetry. So treating NTP as a millisecond guarantee is believing an assumption you never measured.")}>
      <FT x={16} y={24} c="tt">{L("NTP 的四个时间戳", "NTP's four timestamps")}</FT>
      <FT x={A} y={52} c="tk" a="middle">{L("客户端", "client")}</FT>
      <FT x={B} y={52} c="tk" a="middle">{L("服务端", "server")}</FT>
      <line x1={A} x2={A} y1={58} y2={180} className="ln f d" />
      <line x1={B} x2={B} y1={58} y2={180} className="ln f d" />
      <line x1={A} x2={B} y1={74} y2={104} className="ln p" />
      <FT x={A - 6} y={78} c="tp" a="end">t0</FT>
      <FT x={B + 6} y={108} c="ta">t1</FT>
      <line x1={B} x2={A} y1={130} y2={160} className="ln a" />
      <FT x={B + 6} y={134} c="ta">t2</FT>
      <FT x={A - 6} y={164} c="tp" a="end">t3</FT>
      <FT x={mid} y={92} c="tn" a="middle">{L("请求", "request")}</FT>
      <FT x={mid} y={150} c="tn" a="middle">{L("响应", "response")}</FT>
      <FT x={40} y={204} c="ts" w={580}>{L("测量时间间隔必须用单调时钟(墙钟会被 NTP 往回拨,超时会变成负数);存储必须用 UTC;而分布式因果顺序,序号和向量时钟往往比时间戳更可靠。",
        "Measure intervals with a monotonic clock (the wall clock can be moved backwards by NTP, making a timeout negative); store UTC; and for causal order in a distributed system, sequence numbers and vector clocks are often more trustworthy than timestamps.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   EN1 · pr22 — the thundering herd; jitter
   ========================================================= */
FIGN["pr22-herd"] = ({ idx }) => {
  const L = useL();
  const { X, Y } = faxes(80, 56, 480, 100, 60, 100);
  const spike = Array.from({ length: 61 }, (_, i) => i === 2 ? 95 : i === 3 ? 40 : i < 6 ? 8 : 1);
  const jittered = Array.from({ length: 61 }, (_, i) => 22 * Math.exp(-Math.pow((i - 12) / 10, 2)) + 3);
  return (
    <FigFrame h={228} idx={idx}
      cap={L("一万台设备在同一次网络中断后同时恢复。如果都用固定间隔重试,它们会在同一秒钟撞向 broker,把一次网络故障放大成一次服务故障(尖峰)。指数退避加随机抖动把这个尖峰摊开成一条平缓的曲线——而抖动才是关键的那一半:纯指数退避只是把撞击推迟到同一个更晚的时刻。",
        "Ten thousand devices recovering from one outage. On a fixed retry interval they hit the broker in the same second, amplifying one network fault into one service outage (the spike). Exponential backoff with random jitter spreads that spike into a gentle curve — and the jitter is the essential half: pure exponential backoff merely reschedules the collision for a later instant.")}>
      <FT x={16} y={24} c="tt">{L("网络恢复后的重连尖峰", "the reconnect spike after the network returns")}</FT>
      <line x1={X(0)} y1={Y(0)} x2={X(60)} y2={Y(0)} className="axis" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(100)} className="axis" />
      <polyline className="cv a" points={fpath(61, (i) => X(i), (i) => Y(spike[i]))} />
      <polyline className="cv" points={fpath(61, (i) => X(i), (i) => Y(jittered[i]))} />
      <FT x={X(4)} y={Y(92)} c="ta">{L("固定间隔", "fixed interval")}</FT>
      <FT x={X(20)} y={Y(28)} c="tp">{L("退避 + 抖动", "backoff + jitter")}</FT>
      <FT x={X(0)} y={Y(0) + 18} c="tn">0</FT>
      <FT x={X(60)} y={Y(0) + 18} c="tn" a="end">60 s</FT>
      <FT x={40} y={Y(0) + 44} c="ts" w={580}>{L("同样的设备数、同样的断网时长,峰值能差十倍以上,而两种实现的代码差别只有一行(加一个随机数)。退避上限设得太小,长断网时会重新制造惊群。",
        "Same devices, same outage, an order of magnitude apart in peak — and the two implementations differ by one line (add a random number). A backoff cap set too low recreates the thundering herd on a long outage.")}</FT>
    </FigFrame>
  );
};

FIGN["pr22-idem"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={200} idx={idx}
      cap={L("任何「至少一次」的机制都会产生重复:MQTT 的 QoS 1 会,你的 HTTP 重试也会。接收端必须幂等,而最实用的做法是让发送端带一个稳定的消息 ID(设备 ID + 单调序号,重试时必须是同一个,不能每次生成新 UUID),接收端在一个时间窗口内按 ID 去重。更彻底的做法是把操作本身设计成天然幂等——「把继电器设为 ON」可以重放无数次,「翻转继电器」不行。",
        "Any at-least-once mechanism produces duplicates: MQTT QoS 1 does, and so does your HTTP retry. The receiver must be idempotent, and the practical way is a stable message id from the sender — device id plus a monotonic sequence, identical across retries, never a fresh UUID — deduplicated by id within a time window. Better still, design the operation to be naturally idempotent: 'set the relay to ON' can be replayed forever; 'toggle the relay' cannot.")}>
      <FT x={16} y={24} c="tt">{L("稳定的消息 ID = 端到端幂等", "a stable message id = end-to-end idempotency")}</FT>
      <FBytes x={60} y={56} w={130} h={30} bytes={["dev-00417", "seq=41", "temp=2345"]} k={(i) => ["p", "a", ""][i]} />
      <FT x={60} y={110} c="ta">{L("↑ 重试时这一段必须完全一样", "↑ this must be identical on every retry")}</FT>
      <FA x1={460} y1={71} x2={500} y2={71} />
      <FB x={504} y={54} w={116} h={34} k="p" t={L("按 ID 去重", "dedup by id")} tc="tk" />
      <FT x={40} y={150} c="ts" w={580}>{L("去重窗口必须大于最长可能的重试链:太小,长断网后重复会漏过去;太大,它就变成一个有好听名字的内存泄漏。",
        "The dedup window must outlive the longest possible retry chain: too small and duplicates slip through after a long outage; too large and it becomes a memory leak with a nice name.")}</FT>
      <FT x={40} y={184} c="tp" w={580}>{L("存储转发的三个必答问题:存多少(按断网时长定)、丢哪个(报警丢最新几乎总是错的)、回放多快(不限速会造成第二次雪崩)。",
        "The three questions for store-and-forward: how much (size it by the outage), which to drop (dropping newest is almost always wrong for alarms), how fast to replay (unthrottled causes a second avalanche).")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   EN2 · pr23 — debugging by elimination, down the layers
   ========================================================= */
FIGN["pr23-layers"] = ({ idx }) => {
  const L = useL();
  const layers = [
    { n: L("物理层", "physical"), tool: L("万用表 · 逻辑分析仪", "multimeter · logic analyser"), q: L("有电?共地?A/B 接反?", "power? common ground? A/B swapped?"), k: "p" },
    { n: L("链路层", "link"), tool: L("串口嗅探 · 逻辑分析仪", "serial sniffer · logic analyser"), q: L("波特率错→固定乱码;噪声→随机乱码", "wrong baud → fixed garbage; noise → random"), k: "p" },
    { n: L("网络层", "network"), tool: "tcpdump · Wireshark", q: L("SYN 出去了吗?TLS 在第几步断?", "did the SYN leave? which TLS step failed?"), k: "a" },
    { n: L("应用层", "application"), tool: L("$SYS · 异常码 · 状态码", "$SYS · exception codes · status codes"), q: L("broker 丢了吗?ACL 拒了吗?", "did the broker drop it? did the ACL deny it?"), k: "a" },
  ];
  return (
    <FigFrame h={244} idx={idx}
      cap={L("「设备连不上」是本行业信息量最低的一句话。调试效率的差别几乎全在一件事上:有没有一套固定的顺序,从物理层往上一层层排除,而不是凭直觉在应用层反复试。每一层用最便宜的工具确认它是好的,再往上一层——选错层能让你浪费三天。而波特率错会表现为固定的乱码模式,不是随机乱码,这个特征能直接定位问题。",
        "'The device will not connect' is the least informative sentence in this industry. The difference in debugging speed comes almost entirely from one thing: whether you work a fixed order upward from the physical layer or keep guessing at the application layer. Confirm each layer healthy with its cheapest tool, then move up — picking the wrong layer costs three days. And a wrong baud rate produces a fixed garbage pattern, not random garbage, which alone identifies it.")}>
      <FT x={16} y={24} c="tt">{L("按层排除,从下往上", "eliminate by layer, from the bottom up")}</FT>
      {layers.map((l, i) => {
        const y = 50 + i * 44;
        return (
          <g key={i}>
            <FB x={40} y={y} w={100} h={34} k={l.k} t={l.n} tc="tk" />
            <FT x={152} y={y + 14} c="tm" w={200}>{l.tool}</FT>
            <FT x={152} y={y + 30} c="ts" w={460}>{l.q}</FT>
            {i < 3 && <FAP d={`M90,${y + 34} L90,${y + 44}`} k="p" />}
          </g>
        );
      })}
      <FT x={40} y={236} c="ts" w={580}>{L("最有用的工具常常是最便宜的:固件里留计数器(重连次数、CRC 错误、丢弃条数、最后错误码)并定期上报,比事后抓包管用——现场故障往往是间歇性的。",
        "The most useful tool is often the cheapest: counters in firmware (reconnects, CRC errors, drops, last error code) reported periodically beat a capture after the fact — field faults are usually intermittent.")}</FT>
    </FigFrame>
  );
};

FIGN["pr23-garbage"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={196} idx={idx}
      cap={L("同一句「收到乱码」,两种截然不同的形态指向两种截然不同的故障。波特率不匹配产生的是固定的、可重复的乱码模式(同样的输入总是变成同样的错误字节),因为采样点系统性地偏移;而线路噪声产生的是随机乱码。仅凭这个区别就能把「查波特率设置」和「查接地与屏蔽」分开——这是逻辑分析仪最省时间的一次观察。",
        "The same complaint, 'I'm getting garbage', takes two entirely different shapes pointing at two entirely different faults. A baud-rate mismatch produces a fixed, repeatable garbage pattern (the same input always becomes the same wrong bytes) because the sampling instant is systematically offset; line noise produces random garbage. That distinction alone separates 'check the baud setting' from 'check grounding and shielding' — the most time-saving observation a logic analyser offers.")}>
      <FT x={16} y={24} c="tt">{L("乱码的两种形态", "two shapes of garbage")}</FT>
      <FT x={40} y={58} c="tp">{L("波特率错:", "wrong baud:")}</FT>
      <FBytes x={150} y={44} w={44} h={26} bytes={["FE", "FE", "FC", "F8", "FE"]} k="a" />
      <FT x={382} y={62} c="tn">{L("固定模式,可重复", "fixed pattern, repeatable")}</FT>
      <FT x={40} y={106} c="tp">{L("线路噪声:", "line noise:")}</FT>
      <FBytes x={150} y={92} w={44} h={26} bytes={["3A", "91", "07", "C4", "6E"]} k="m" />
      <FT x={382} y={110} c="tn">{L("随机,不可重复", "random, not repeatable")}</FT>
      <FT x={40} y={158} c="ts" w={580}>{L("固定乱码 → 查两端波特率、时钟源、分频设置。随机乱码 → 查接地、屏蔽、终端电阻、共模噪声。",
        "Fixed garbage → check both ends' baud rate, clock source and divider. Random garbage → check grounding, shielding, termination and common-mode noise.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   EN3 · pr24 — designing a frame that can evolve
   ========================================================= */
FIGN["pr24-frame"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={228} idx={idx}
      cap={L("一个能演进的报文格式,四件事必须在第一版就做对(高亮的字段):版本号(否则第二版无法与第一版共存)、明确的长度上限(否则一个坏长度就是一次拒绝服务)、稳定的序号(作为幂等键)、以及保留字节(留给未来的能力)。最贵的经验是:协议里唯一改不了的东西,就是你没有为「以后要改」留下的位置。",
        "A frame format that can evolve gets four things right in version one (the highlighted fields): a version number (or version two cannot coexist with version one), an explicit length ceiling (or one bad length is a denial of service), a stable sequence number (as the idempotency key), and reserved bytes (for future capability). The most expensive lesson: the only thing you cannot change later is the room you did not leave for changing it.")}>
      <FT x={16} y={24} c="tt">TinyProto v1 {L("的帧结构", "frame layout")}</FT>
      <FBytes x={40} y={60} w={62} h={34}
        bytes={["7E", L("版本|类型", "ver|typ"), L("标志", "flags"), L("长度", "length"), "SEQ", L("载荷…", "payload…"), "CRC16"]}
        k={(i) => ["", "a", "", "a", "a", "", ""][i]} />
      <FT x={40} y={122} c="ta">{L("↑ 版本、长度上限、序号:第一版就要有", "↑ version, length ceiling, sequence: needed in v1")}</FT>
      <FT x={40} y={158} c="ts" w={580}>{L("演进规则:未知的类型按长度跳过而不是报错;标志里的保留位发送时置 0、接收时忽略;字段号一旦发布不能改用途。这几条加起来约二十行代码,却决定这个协议明年还能不能升级。",
        "Evolution rules: an unknown type is skipped by its length rather than rejected; reserved flag bits are sent as 0 and ignored on receive; a field number, once released, never changes meaning. These add up to about twenty lines of code and decide whether the protocol can still be upgraded next year.")}</FT>
      <FT x={40} y={210} c="tp" w={580}>{L("最后一件事:一份可执行的一致性测试——一组报文样本加期望结果。三种语言的实现对同一段十六进制给出同样的结果,就是规范无歧义的最便宜证明。",
        "The last thing: an executable conformance suite — sample frames with expected results. Three implementations agreeing on the same hex is the cheapest proof that the specification is unambiguous.")}</FT>
    </FigFrame>
  );
};

FIGN["pr24-decisions"] = ({ idx }) => {
  const L = useL();
  const groups = [
    { g: L("成帧与边界", "framing & boundaries"), n: 4, k: "p" },
    { g: L("表示", "representation"), n: 5, k: "p" },
    { g: L("完整性与安全", "integrity & security"), n: 4, k: "a" },
    { g: L("语义", "semantics"), n: 6, k: "a" },
    { g: L("演进", "evolution"), n: 5, k: "p" },
  ];
  return (
    <FigFrame h={214} idx={idx}
      cap={L("在写第一个字节之前必须答完的 24 个决定,分成五组。大多数自有协议在第一年工作良好,在第二年因为无法在不停机的情况下升级而失败——而「演进」这一组的五项就是升级能力的全部来源。「谁先说话」「超时归谁管」这类语义问题经常没人回答,于是两端各自实现,在链路变慢时互相重发,只在生产环境的坏日子里出现。",
        "The 24 decisions to finish before the first byte, in five groups. Most private protocols work well in year one and fail in year two because they cannot be upgraded without downtime — and the five items in Evolution are the entire source of upgradability. Semantic questions like 'who speaks first' and 'who owns the timeout' often go unanswered, so each end implements its own and they retransmit into each other when the link slows, appearing only on production's bad days.")}>
      <FT x={16} y={24} c="tt">{L("24 个决定,五组", "24 decisions, five groups")}</FT>
      {groups.map((g, i) => {
        const y = 54 + i * 30;
        return (
          <g key={i}>
            <FT x={40} y={y + 16} c="tk">{g.g}</FT>
            {Array.from({ length: g.n }, (_, k) => (
              <rect key={k} x={260 + k * 26} y={y} width={22} height={22} rx="3" className={`bx ${g.k}`} />
            ))}
            <FT x={260 + g.n * 26 + 8} y={y + 16} c="tm">{g.n}</FT>
          </g>
        );
      })}
      <FT x={40} y={200} c="ts" w={580}>{L("先说最重要的一句:大多数时候你不该自己设计协议——已有协议携带的不只是格式,还有别人踩过的坑、现成的工具链、以及能招到会用它的人。",
        "The most important sentence first: most of the time you should not design a protocol — an existing one carries more than a format, it carries other people's mistakes already made, a toolchain that exists, and the possibility of hiring someone who knows it.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   <Figure> — resolves a @fig name to its component
   ========================================================= */
const Figure = ({ name, idx }) => {
  const C = FIGN[name];
  if (!C) return null;
  return <C idx={idx} />;
};

window.FIGN = FIGN;
window.Figure = Figure;
