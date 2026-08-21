/* =========================================================
   viz4.jsx — benches for W7–W8 (pr19–pr24) + the VIZ registry
   ---------------------------------------------------------
   Uses the shared helpers declared in viz.jsx.
   ========================================================= */

/* ---------------- real encoders (CBOR / MessagePack / Protobuf) ---------- */
function cborEncode(v, out) {
  out = out || [];
  const head = (major, n) => {
    if (n < 24) out.push((major << 5) | n);
    else if (n < 256) out.push((major << 5) | 24, n);
    else if (n < 65536) out.push((major << 5) | 25, n >> 8, n & 0xFF);
    else out.push((major << 5) | 26, (n >>> 24) & 0xFF, (n >>> 16) & 0xFF, (n >>> 8) & 0xFF, n & 0xFF);
  };
  if (v === null) out.push(0xF6);
  else if (typeof v === "boolean") out.push(v ? 0xF5 : 0xF4);
  else if (typeof v === "number") {
    if (Number.isInteger(v)) { if (v >= 0) head(0, v); else head(1, -v - 1); }
    else {
      // float32 is enough for sensor data and half the size of float64
      const dv = new DataView(new ArrayBuffer(4)); dv.setFloat32(0, v, false);
      out.push(0xFA, dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    }
  } else if (typeof v === "string") {
    const b = Array.from(new TextEncoder().encode(v));
    head(3, b.length); b.forEach((x) => out.push(x));
  } else if (Array.isArray(v)) { head(4, v.length); v.forEach((x) => cborEncode(x, out)); }
  else { const k = Object.keys(v); head(5, k.length); k.forEach((kk) => { cborEncode(kk, out); cborEncode(v[kk], out); }); }
  return out;
}
function msgpackEncode(v, out) {
  out = out || [];
  if (v === null) out.push(0xC0);
  else if (typeof v === "boolean") out.push(v ? 0xC3 : 0xC2);
  else if (typeof v === "number") {
    if (Number.isInteger(v) && v >= 0 && v < 128) out.push(v);
    else if (Number.isInteger(v) && v >= 0 && v < 256) out.push(0xCC, v);
    else if (Number.isInteger(v) && v >= 0 && v < 65536) out.push(0xCD, v >> 8, v & 0xFF);
    else if (Number.isInteger(v) && v >= 0) out.push(0xCE, (v >>> 24) & 0xFF, (v >>> 16) & 0xFF, (v >>> 8) & 0xFF, v & 0xFF);
    else {
      const dv = new DataView(new ArrayBuffer(4)); dv.setFloat32(0, v, false);
      out.push(0xCA, dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    }
  } else if (typeof v === "string") {
    const b = Array.from(new TextEncoder().encode(v));
    if (b.length < 32) out.push(0xA0 | b.length); else out.push(0xD9, b.length);
    b.forEach((x) => out.push(x));
  } else if (Array.isArray(v)) { out.push(0x90 | v.length); v.forEach((x) => msgpackEncode(x, out)); }
  else { const k = Object.keys(v); out.push(0x80 | k.length); k.forEach((kk) => { msgpackEncode(kk, out); msgpackEncode(v[kk], out); }); }
  return out;
}
const varint = (n, out) => { let v = n >>> 0; do { let b = v & 0x7F; v >>>= 7; if (v) b |= 0x80; out.push(b); } while (v); return out; };
const zigzag = (n) => (n << 1) ^ (n >> 31);
// A fixed schema, the way a real .proto would define it.
function protobufEncode(obj) {
  const out = [];
  const field = (num, wire) => varint((num << 3) | wire, out);
  if (obj.id !== undefined) { field(1, 2); const b = Array.from(new TextEncoder().encode(String(obj.id))); varint(b.length, out); b.forEach((x) => out.push(x)); }
  if (obj.ts !== undefined) { field(2, 0); varint(Math.round(obj.ts), out); }
  if (obj.temp !== undefined) { field(3, 0); varint(zigzag(Math.round(obj.temp * 100)), out); }
  if (obj.hum !== undefined) { field(4, 0); varint(Math.round(obj.hum * 10), out); }
  if (obj.batt !== undefined) { field(5, 0); varint(Math.round(obj.batt), out); }
  if (obj.ok !== undefined) { field(6, 0); varint(obj.ok ? 1 : 0, out); }
  return out;
}

/* =========================================================
   DT1 · pr19 — encodeLab: one reading, four byte counts
   ========================================================= */
const EncodeLabViz = () => {
  const L = useL();
  const [src, setSrc] = React.useState('{"id":"dev-00417","ts":1787232000,"temp":23.45,"hum":61.2,"batt":87,"ok":true}');
  const [devices, setDevices] = React.useState(5000);
  const [perDay, setPerDay] = React.useState(288);
  const [shortKeys, setShortKeys] = React.useState(false);
  const [fixedPoint, setFixedPoint] = React.useState(false);

  const obj = React.useMemo(() => {
    try { return JSON.parse(src); } catch (e) { return { id: "dev-00417", ts: 1787232000, temp: 23.45, hum: 61.2, batt: 87, ok: true }; }
  }, [src]);
  const tuned = React.useMemo(() => {
    const o = { ...obj };
    if (fixedPoint) {
      if (typeof o.temp === "number") o.temp = Math.round(o.temp * 100);
      if (typeof o.hum === "number") o.hum = Math.round(o.hum * 10);
      if (typeof o.ts === "number") o.ts = o.ts % 86400;          // seconds since midnight
    }
    if (shortKeys) {
      const map = { id: "i", ts: "t", temp: "c", hum: "h", batt: "b", ok: "k" };
      const n = {};
      Object.keys(o).forEach((k) => { n[map[k] || k[0]] = o[k]; });
      return n;
    }
    return o;
  }, [obj, shortKeys, fixedPoint]);

  const jsonB = new TextEncoder().encode(JSON.stringify(tuned)).length;
  const cbor = cborEncode(tuned);
  const mp = msgpackEncode(tuned);
  const pb = protobufEncode(obj);
  const rows = [
    { k: "json", n: "JSON", b: jsonB, schema: false, human: true, parse: 3.0, bytes: null },
    { k: "cbor", n: "CBOR", b: cbor.length, schema: false, human: false, parse: 1.0, bytes: cbor },
    { k: "mp", n: "MessagePack", b: mp.length, schema: false, human: false, parse: 1.0, bytes: mp },
    { k: "pb", n: "Protobuf", b: pb.length, schema: true, human: false, parse: 0.8, bytes: pb },
  ];
  const smallest = Math.min(...rows.map((r) => r.b));
  const fleetDay = (b) => b * devices * perDay;
  const loraToaOf = (b) => loraToA(9, 125, 1, Math.min(51, b)).toa;

  return (
    <div>
      <VizHead idx="DT1" title={L("编码台:同一条遥测,四种字节数", "Encoding bench: one reading, four byte counts")} />
      <div className="viz-ctrl">
        <label style={{ gridColumn: "1 / -1" }}><span>{L("一条遥测(JSON)", "One reading (JSON)")}</span>
          <textarea className="pr-input" rows={2} value={src} onChange={(e) => setSrc(e.target.value)} />
        </label>
        <Toggle label={L("缩短键名", "Shorten keys")} value={shortKeys} onChange={setShortKeys} />
        <Toggle label={L("定点数 + 相对时间", "Fixed point + relative time")} value={fixedPoint} onChange={setFixedPoint} />
        <Slider label={L("设备数", "Devices")} min={100} max={100000} step={100} value={devices} onChange={setDevices} fmt={(v) => big(v)} />
        <Slider label={L("每天上报", "Reports per day")} min={1} max={1440} value={perDay} onChange={setPerDay} fmt={(v) => big(v)} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label="JSON" value={jsonB} unit=" B" tone={jsonB > smallest * 3 ? "acc" : ""} />
        <Kpi label="CBOR" value={cbor.length} unit=" B" hint={`${pct(1 - cbor.length / jsonB)} ${L("小于 JSON", "smaller than JSON")}`} />
        <Kpi label="MessagePack" value={mp.length} unit=" B" hint={`${pct(1 - mp.length / jsonB)} ${L("小于 JSON", "smaller than JSON")}`} />
        <Kpi label="Protobuf" value={pb.length} unit=" B" tone="ok" hint={`${nf(jsonB / pb.length, 1)}× ${L("小于 JSON", "smaller than JSON")}`} />
        <Kpi label={L("机群每天(JSON)", "Fleet per day, JSON")} value={big(fleetDay(jsonB))} unit=" B" tone="acc" />
        <Kpi label={L("换成 Protobuf 可省", "Saved by Protobuf")} value={big(fleetDay(jsonB) - fleetDay(pb.length))} unit=" B/d"
          hint={L(`每月约 ¥${nf((fleetDay(jsonB) - fleetDay(pb.length)) * 30 / 1e9 * 5, 0)}(按 5 元/GB)`, `about ¥${nf((fleetDay(jsonB) - fleetDay(pb.length)) * 30 / 1e9 * 5, 0)}/month at ¥5/GB`)} />
      </div>

      <div style={{ marginTop: 14 }}>
        <table className="pr-table">
          <thead><tr><th>{L("编码", "Encoding")}</th><th>{L("字节", "Bytes")}</th><th>{L("相对 JSON", "vs JSON")}</th><th>{L("自描述", "Self-describing")}</th><th>{L("需要 schema", "Needs schema")}</th><th>{L("LoRa SF9 空中时间", "LoRa SF9 airtime")}</th><th>{L("机群每天", "Fleet/day")}</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k} className={r.b === smallest ? "hl" : ""}>
                <td className="pr-mono" style={{ textAlign: "left" }}>{r.n}</td>
                <td>{r.b}</td>
                <td className={r.b === smallest ? "pos" : r.b > smallest * 2 ? "neg" : ""}>{nf(r.b / smallest, 2)}×</td>
                <td>{r.schema ? "—" : "✓"}</td>
                <td>{r.schema ? "✓" : "—"}</td>
                <td>{nf(loraToaOf(r.b), 0)} ms</td>
                <td>{big(fleetDay(r.b))} B</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("CBOR 的字节(可以逐字节读懂)", "The CBOR bytes (readable one at a time)")}</Label>
          <HexDump bytes={cbor} />
          <div className="pr-note">{L(
            `第一个字节 0x${hx(cbor[0])} 说明这是一个有 ${Object.keys(tuned).length} 对键值的 map(主类型 5)。CBOR 的结构和 JSON 完全同构——同样的数据模型,只是把「{」和「:」换成了长度前缀,所以不需要 schema 就能解析。`,
            `The first byte 0x${hx(cbor[0])} says this is a map (major type 5) with ${Object.keys(tuned).length} pairs. CBOR is structurally isomorphic to JSON — the same data model with braces and colons replaced by length prefixes, which is why it parses without a schema.`)}</div>
        </div>
        <div>
          <Label>{L("Protobuf 的字节(没有 .proto 就读不懂)", "The Protobuf bytes (meaningless without the .proto)")}</Label>
          <HexDump bytes={pb} />
          <div className="pr-note">{L(
            `第一个字节 0x${hx(pb[0])} = 字段号 1、线型 2(长度分隔)。键名一个字节都没传——这是 Protobuf 最省字节的原因,也是它必须配 schema 的原因。字段号一旦发布就永远不能改用途,这条纪律换来的是十年内的双向兼容。`,
            `The first byte 0x${hx(pb[0])} is field number 1, wire type 2 (length-delimited). Not one byte of key name is transmitted — that is why Protobuf is smallest and why it needs the schema. A field number, once released, may never be reused for another purpose, and that discipline is what buys a decade of two-way compatibility.`)}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "打开「缩短键名」:JSON 立刻掉一大截,CBOR 和 MessagePack 也跟着掉,而 Protobuf 一动不动——因为它本来就不传键名。这是判断一个编码是否自描述最直观的实验。",
          "Turn on 'shorten keys': JSON drops sharply, CBOR and MessagePack follow, and Protobuf does not move at all — it never transmitted the names. That is the most direct experiment for telling a self-describing encoding from a schema-driven one.")}</Note>
        <Note mark="②">{L(
          "打开「定点数 + 相对时间」:把 23.45 °C 存成整数 2345、把绝对时间戳换成当天秒数。浮点数在每种编码里都要 4 到 8 字节,而一个小整数只要 1 到 2 字节——在 LoRa 上,这一步常常比换协议省得多。",
          "Turn on 'fixed point + relative time': 23.45 °C becomes the integer 2345 and the absolute timestamp becomes seconds since midnight. A float costs four to eight bytes in every encoding while a small integer costs one or two — on LoRa this single step often saves more than changing protocol.")}</Note>
        <Note mark="③" tone="acc">{L(
          "看「LoRa SF9 空中时间」那一列:JSON 与 Protobuf 的差别不是几十毫秒,是你每天能发多少条。占空比是按时间算的,所以在 LPWAN 上,编码选择直接换算成产品功能——这是本章最重要的一句话。",
          "Read the LoRa SF9 airtime column: the gap between JSON and Protobuf is not milliseconds, it is how many messages a day you are allowed. Duty cycle is measured in time, so on LPWAN the encoding choice converts directly into product features. That is the most important sentence in this chapter.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   DT2 · pr20 — rpcLab: the shape of an interface
   ========================================================= */
const RpcLabViz = () => {
  const L = useL();
  const [pattern, setPattern] = React.useState("push");
  const [rate, setRate] = React.useState(2);        // events per minute
  const [payload, setPayload] = React.useState(200);
  const [clients, setClients] = React.useState(500);
  const [rtt, setRtt] = React.useState(60);
  const [pollInt, setPollInt] = React.useState(10); // seconds
  const [tls, setTls] = React.useState(true);

  const evPerMin = rate;
  const opts = [
    {
      k: "rest", n: "REST / HTTP1.1", conn: clients, setupB: tls ? 5200 : 300,
      perEvent: payload + 420, extra: 0, latency: rtt * 1.5, browser: true, stream: false,
      why: L("最容易被任何客户端调用,缓存和中间件生态最好", "Callable by anything, with the best caching and middleware ecosystem"),
    },
    {
      k: "poll", n: L("轮询 (REST)", "Polling (REST)"), conn: clients, setupB: tls ? 5200 : 300,
      perEvent: (payload + 420) * (60 / pollInt) / Math.max(0.01, evPerMin), extra: 0,
      latency: pollInt * 1000 / 2 + rtt, browser: true, stream: false,
      why: L("实现最简单,代价是绝大多数请求返回空,而延迟是轮询间隔的一半", "The simplest to build, at the price of mostly empty responses and half the interval in latency"),
    },
    {
      k: "sse", n: "SSE (HTTP/2)", conn: clients, setupB: tls ? 5400 : 400,
      perEvent: payload + 30, extra: 0, latency: rtt / 2, browser: true, stream: "down",
      why: L("服务端单向推送,浏览器原生支持、自动重连,没有上行通道", "One-way server push with native browser support and automatic reconnect, but no uplink"),
    },
    {
      k: "ws", n: "WebSocket", conn: clients, setupB: tls ? 5400 : 500,
      perEvent: payload + 14, extra: 0, latency: rtt / 2, browser: true, stream: "both",
      why: L("双向、开销最小;但心跳、重连、背压都要你自己写", "Bidirectional and cheapest per message — heartbeats, reconnection and backpressure are yours to write"),
    },
    {
      k: "grpc", n: "gRPC (HTTP/2)", conn: Math.ceil(clients / 8), setupB: tls ? 5600 : 600,
      perEvent: Math.round(payload * 0.55) + 20, extra: 0, latency: rtt / 2, browser: false, stream: "both",
      why: L("契约由 .proto 生成两端代码,多路复用一条连接;浏览器要经 grpc-web", "One .proto generates both sides and multiplexes one connection; browsers need grpc-web"),
    },
  ];

  const rows = opts.map((o) => {
    const eventsDay = evPerMin * 60 * 24 * clients;
    const bytes = eventsDay * o.perEvent + o.conn * o.setupB * (o.stream ? 1 : evPerMin * 60 * 24 / 50);
    const fails = [];
    if (pattern === "push" && !o.stream) fails.push(L("无法服务端推送", "cannot push"));
    if (pattern === "bidi" && o.stream !== "both") fails.push(L("不支持双向", "not bidirectional"));
    if (pattern === "reqresp" && o.k === "sse") fails.push(L("没有上行", "no uplink"));
    return { ...o, bytes, eventsDay, fails };
  });
  const ok = rows.filter((r) => !r.fails.length);
  const best = (ok.length ? ok : rows).slice().sort((a, b) => a.bytes - b.bytes)[0];

  return (
    <div>
      <VizHead idx="DT2" title={L("接口台:请求模式决定形状,不是偏好", "Interface bench: the request pattern decides the shape, not taste")} />
      <div className="viz-ctrl">
        <label><span>{L("请求模式", "Request pattern")}</span>
          <Seg value={pattern} onChange={setPattern} options={[
            { v: "reqresp", l: L("一问一答", "request/response") },
            { v: "push", l: L("服务端推送", "server push") },
            { v: "bidi", l: L("双向实时", "bidirectional") },
          ]} />
        </label>
        <Slider label={L("每分钟事件数", "Events per minute")} min={0.1} max={60} step={0.1} value={rate} onChange={setRate} />
        <Slider label={L("消息大小", "Message size")} min={20} max={4000} step={20} value={payload} onChange={setPayload} unit=" B" />
        <Slider label={L("客户端数", "Clients")} min={1} max={50000} step={50} value={clients} onChange={setClients} fmt={(v) => big(v)} />
        <Slider label={L("RTT", "RTT")} min={5} max={400} value={rtt} onChange={setRtt} unit=" ms" />
        <Slider label={L("轮询间隔", "Poll interval")} min={1} max={120} value={pollInt} onChange={setPollInt} unit=" s" />
        <Toggle label="TLS" value={tls} onChange={setTls} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("推荐", "Recommended")} value={best.n} tone={best.fails.length ? "acc" : "ok"} />
        <Kpi label={L("每天字节", "Bytes per day")} value={big(best.bytes)} unit=" B" />
        <Kpi label={L("事件到达延迟", "Event latency")} value={nf(best.latency, 0)} unit=" ms" tone={best.latency > 2000 ? "acc" : ""} />
        <Kpi label={L("并发连接", "Concurrent connections")} value={big(best.conn)} tone={best.conn > 10000 ? "warn" : "ok"}
          hint={L("每条连接在服务端都有内存与文件描述符成本", "each costs memory and a file descriptor on the server")} />
      </div>

      <div style={{ marginTop: 14 }}>
        <table className="pr-table">
          <thead><tr><th>{L("方案", "Option")}</th><th>{L("每事件", "Per event")}</th><th>{L("每天字节", "Bytes/day")}</th><th>{L("延迟", "Latency")}</th><th>{L("连接数", "Connections")}</th><th>{L("浏览器", "Browser")}</th><th>{L("限制", "Blockers")}</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k} className={r.k === best.k ? "hl" : ""}>
                <td className="pr-mono" style={{ textAlign: "left" }}>{r.n}</td>
                <td>{nf(r.perEvent, 0)} B</td>
                <td className={r.bytes === Math.min(...rows.map((x) => x.bytes)) ? "pos" : ""}>{big(r.bytes)}</td>
                <td className={r.latency > 2000 ? "neg" : ""}>{nf(r.latency, 0)} ms</td>
                <td>{big(r.conn)}</td>
                <td>{r.browser ? "✓" : "grpc-web"}</td>
                <td className="neg" style={{ whiteSpace: "normal", textAlign: "left" }}>{r.fails.length ? r.fails.join(" · ") : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pr-note">{best.why}</div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把请求模式设成「服务端推送」、事件频率设成 2 条/分、轮询间隔 10 秒:轮询方案每天要发几十倍的字节,而且平均延迟还有 5 秒。轮询的成本与事件频率无关,只与轮询频率有关——这是它在低频事件上极其昂贵的原因。",
          "Set the pattern to server push, two events a minute, a ten-second poll: polling spends dozens of times the bytes and still averages five seconds of latency. Polling's cost is independent of the event rate and proportional to the poll rate, which is why it is so expensive for infrequent events.")}</Note>
        <Note mark="②">{L(
          "把客户端数拉到 50000:连接数变成服务端的主要成本。gRPC 因为多路复用能把连接数压下来,而 WebSocket 每个客户端一条。当你的服务端内存被连接吃满时,问题往往不在协议本身,而在你选了「每客户端一条长连接」的形状。",
          "Take the client count to 50 000 and connections become the dominant server cost. gRPC multiplexes and reduces them; WebSocket keeps one per client. When server memory is eaten by connections the problem is usually not the protocol but the shape you chose — one long-lived connection per client.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把消息大小拉到 4000 字节:REST 的头部开销占比掉下去了,四种方案的差距明显缩小。协议开销只在小消息上重要——如果你的每条消息都是几 KB,把 REST 换成 gRPC 省下的可能不到 5%,而付出的是调试便利性。",
          "Take the message to 4000 bytes: REST's header share falls and the four options converge. Protocol overhead only matters for small messages — if every message is a few kilobytes, moving from REST to gRPC may save under 5% and costs you the ease of debugging with curl.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   DT3 · pr21 — timeLab: drift, discipline, and event order
   ========================================================= */
const TimeLabViz = () => {
  const L = useL();
  const [drift, setDrift] = React.useState(20);        // ppm
  const [strategy, setStrategy] = React.useState("daily");
  const [jitter, setJitter] = React.useState(30);      // network asymmetry, ms
  const [devices, setDevices] = React.useState(6);
  const [events, setEvents] = React.useState(200);
  const [days, setDays] = React.useState(7);

  const STRAT = {
    none: { syncH: Infinity, resid: 0, l: L("从不校时", "never sync") },
    daily: { syncH: 24, resid: jitter, l: L("每天 NTP 一次", "NTP once a day") },
    hourly: { syncH: 1, resid: jitter, l: L("每小时 NTP", "NTP hourly") },
    chrony: { syncH: 0.05, resid: jitter / 3, l: L("chrony 持续校准", "chrony, continuous") },
    ptp: { syncH: 0.002, resid: 0.05, l: L("PTP 硬件时间戳", "PTP, hardware stamped") },
  };
  const st = STRAT[strategy];

  const sim = React.useMemo(() => {
    const r = rng(9931);
    // each device has its own drift sign and magnitude
    const devs = Array.from({ length: devices }, (_, i) => ({
      ppm: drift * (0.5 + r()) * (r() < 0.5 ? -1 : 1),
      off: (r() - 0.5) * 200,     // initial offset, ms
    }));
    const T = days * 24 * 3600;
    const errAt = (d, t) => {
      const sinceSync = st.syncH === Infinity ? t : t % (st.syncH * 3600);
      const base = st.syncH === Infinity ? d.off : (r ? 0 : 0);
      return base + d.ppm * sinceSync / 1000 * 1 + (st.syncH === Infinity ? 0 : (Math.sin(t / 997 + d.ppm) * st.resid));
    };
    // generate events with true times, then record them with each device's clock
    const evs = [];
    for (let i = 0; i < events; i++) {
      const d = Math.floor(r() * devices);
      const t = r() * T;
      evs.push({ d, t, rec: t + errAt(devs[d], t) / 1000 });
    }
    // count order inversions between devices
    const byTrue = evs.slice().sort((a, b) => a.t - b.t);
    let inv = 0, pairs = 0;
    for (let i = 0; i < byTrue.length - 1; i++) {
      const a = byTrue[i], b = byTrue[i + 1];
      if (a.d === b.d) continue;
      pairs++;
      if (a.rec > b.rec) inv++;
    }
    const maxErr = Math.max(...devs.map((d) => Math.abs(errAt(d, T))));
    const spread = Math.max(...evs.map((e) => e.rec - e.t)) - Math.min(...evs.map((e) => e.rec - e.t));
    return { devs, inv, pairs, maxErr, spread, evs };
  }, [drift, strategy, jitter, devices, events, days, st]);

  const curve = React.useMemo(() => Array.from({ length: 40 }, (_, i) => {
    const t = (i / 39) * days * 24 * 3600;
    const sinceSync = st.syncH === Infinity ? t : t % (st.syncH * 3600);
    return Math.abs(drift * sinceSync / 1000) + (st.syncH === Infinity ? 0 : st.resid);
  }), [drift, st, days]);

  return (
    <div>
      <VizHead idx="DT3" title={L("时间台:两台设备的时间戳能不能比", "Time bench: can two devices' timestamps be compared")} />
      <div className="viz-ctrl">
        <Slider label={L("时钟漂移", "Clock drift")} min={1} max={100} value={drift} onChange={setDrift} unit=" ppm"
          fmt={(v) => `${v} ppm ≈ ${nf(v * 86400 / 1000, 1)} s/${L("天", "day")}`} />
        <label><span>{L("校时策略", "Discipline")}</span>
          <Seg value={strategy} onChange={setStrategy} options={Object.keys(STRAT).map((k) => ({ v: k, l: STRAT[k].l }))} />
        </label>
        <Slider label={L("网络不对称", "Path asymmetry")} min={1} max={200} value={jitter} onChange={setJitter} unit=" ms" />
        <Slider label={L("设备数", "Devices")} min={2} max={20} value={devices} onChange={setDevices} />
        <Slider label={L("事件数", "Events")} min={20} max={2000} step={20} value={events} onChange={setEvents} />
        <Slider label={L("观察天数", "Days observed")} min={1} max={30} value={days} onChange={setDays} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("最坏时钟误差", "Worst clock error")} value={sim.maxErr > 1000 ? nf(sim.maxErr / 1000, 1) : nf(sim.maxErr, 1)}
          unit={sim.maxErr > 1000 ? " s" : " ms"} tone={sim.maxErr > 1000 ? "acc" : sim.maxErr > 50 ? "warn" : "ok"} />
        <Kpi label={L("设备间时间散布", "Spread across devices")} value={sim.spread > 1 ? nf(sim.spread, 2) : nf(sim.spread * 1000, 0)}
          unit={sim.spread > 1 ? " s" : " ms"} hint={L("同一时刻,两台设备记录的时间差", "how far apart two devices stamp the same instant")} />
        <Kpi label={L("事件顺序错乱", "Order inversions")} value={`${sim.inv} / ${sim.pairs}`} tone={sim.inv / Math.max(1, sim.pairs) > 0.1 ? "acc" : sim.inv ? "warn" : "ok"}
          hint={L("跨设备相邻事件被记反的比例", "adjacent cross-device pairs recorded in the wrong order")} />
        <Kpi label={L("错乱率", "Inversion rate")} value={pct1(sim.inv / Math.max(1, sim.pairs))} tone={sim.inv / Math.max(1, sim.pairs) > 0.1 ? "acc" : "ok"} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("时间误差随时间的走势(锯齿 = 每次校时拉回)", "Clock error over time (each tooth is one sync)")}</Label>
          <LinePlot w={430} h={190} yMin={0}
            series={[{ pts: curve, color: C_ACC }]}
            xTicks={[{ i: 0, l: "0" }, { i: 20, l: `${nf(days / 2, 1)}${L("天", "d")}` }, { i: 39, l: `${days}${L("天", "d")}` }]}
            xLabel={L("时间", "time")} yLabel="ms" fmtY={(v) => (v > 1000 ? `${nf(v / 1000, 1)}s` : nf(v, 0))} />
          <div className="pr-note">{L(
            `${drift} ppm 意味着每天漂 ${nf(drift * 86400 / 1000, 1)} 秒。廉价 RTC 的典型值是 20 到 50 ppm,而温度每变化 20 °C 还会再加几十 ppm——「设备时间不准」几乎从来不是软件 bug,它是晶振的物理属性。`,
            `${drift} ppm is ${nf(drift * 86400 / 1000, 1)} seconds a day. A cheap RTC is typically 20 to 50 ppm and a 20 °C temperature swing adds tens more — 'the device clock is wrong' is almost never a software bug, it is a property of the crystal.`)}</div>
        </div>
        <div>
          <Label>{L("三种精度的适用场景", "What each precision is for")}</Label>
          <table className="pr-table" style={{ marginTop: 6 }}>
            <thead><tr><th>{L("精度", "Precision")}</th><th>{L("手段", "Mechanism")}</th><th>{L("够用于", "Good enough for")}</th></tr></thead>
            <tbody>
              <tr><td>~1 s</td><td style={{ textAlign: "left" }}>{L("每天一次 NTP", "daily NTP")}</td><td style={{ textAlign: "left", whiteSpace: "normal" }}>{L("趋势曲线、日报、告警时间戳", "trend curves, daily reports, alarm stamps")}</td></tr>
              <tr><td>~10 ms</td><td style={{ textAlign: "left" }}>{L("chrony 持续校准", "chrony, continuous")}</td><td style={{ textAlign: "left", whiteSpace: "normal" }}>{L("跨设备事件排序、日志关联", "ordering events across devices, correlating logs")}</td></tr>
              <tr className="hl"><td>&lt;1 µs</td><td style={{ textAlign: "left" }}>{L("PTP + 硬件打戳", "PTP with hardware stamps")}</td><td style={{ textAlign: "left", whiteSpace: "normal" }}>{L("运动控制、电力录波、时分复用采样", "motion control, power system recording, TDM sampling")}</td></tr>
            </tbody>
          </table>
          <div className="pr-note">{L(
            "NTP 用四个时间戳同时解出偏移和往返延迟,但它假设去程和回程一样长。在 4G、Wi-Fi 或者有排队的链路上这个假设不成立,残余误差大致就是不对称量的一半——所以把 NTP 精度当成毫秒级承诺,是在没有测量的情况下相信一个假设。",
            "NTP solves for offset and round-trip delay from four timestamps, assuming the two directions take equally long. On 4G, Wi-Fi or any queued link that assumption fails and the residual error is roughly half the asymmetry — so treating NTP as a millisecond guarantee is believing an assumption you never measured.")}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "选「从不校时」、漂移 50 ppm、观察 30 天:误差累积到两分钟以上,而事件顺序错乱率会非常难看。这就是「用设备上报的时间戳直接入库」的后果——数据看起来完整,但任何跨设备的因果分析都是错的。",
          "Choose 'never sync' with 50 ppm over 30 days: the error passes two minutes and the inversion rate becomes ugly. That is the consequence of storing device-reported timestamps as they arrive — the data looks complete while every cross-device causal analysis built on it is wrong.")}</Note>
        <Note mark="②">{L(
          "切到「每天 NTP 一次」:锯齿出现了。注意锯齿的峰值——在下一次校时之前,误差已经涨到接近一天的漂移量。如果你的业务需要毫秒级排序,「每天校一次」是不够的,而这一点只有画出这条曲线才看得见。",
          "Switch to daily NTP and the sawtooth appears. Note its peak: just before the next sync the error has grown to nearly a full day of drift. If your business needs millisecond ordering, once a day is not enough — and only this curve makes that visible.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把网络不对称拉到 200 ms:即使每小时校时,残余误差也下不去。NTP 的精度上限由网络对称性决定,而不是由校时频率决定——这是为什么工业上需要微秒级时必须上 PTP(在交换机和网卡里打时间戳,把协议栈的抖动排除在外)。",
          "Push the path asymmetry to 200 ms: hourly syncing no longer helps. NTP's ceiling is set by path symmetry, not by sync frequency — which is why microsecond requirements force PTP, stamping packets in the switch and the NIC to exclude the stack's jitter entirely.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   EN1 · pr22 — retryLab: three hours into an outage
   ========================================================= */
const RetryLabViz = () => {
  const L = useL();
  const [devices, setDevices] = React.useState(5000);
  const [outage, setOutage] = React.useState(20);      // minutes
  const [policy, setPolicy] = React.useState("jitter");
  const [base, setBase] = React.useState(5);           // seconds
  const [cap, setCap] = React.useState(300);           // seconds
  const [rate, setRate] = React.useState(2);           // messages per minute per device
  const [buffer, setBuffer] = React.useState(200);     // messages held on device
  const [dropNewest, setDropNewest] = React.useState(false);
  const [replayCap, setReplayCap] = React.useState(20); // replayed messages per second per device ×1000
  const [capacity, setCapacity] = React.useState(800); // broker connections per second

  const sim = React.useMemo(() => {
    const r = rng(4242);
    const hist = new Array(600).fill(0);               // reconnect attempts per second after restore
    for (let i = 0; i < Math.min(devices, 20000); i++) {
      // each device has been retrying through the outage; where is it in its schedule?
      let t = 0, n = 0;
      const outageS = outage * 60;
      while (t < outageS && n < 60) {
        let d;
        if (policy === "fixed") d = base;
        else if (policy === "exp") d = Math.min(cap, base * 2 ** n);
        else d = Math.min(cap, base * 2 ** n) * (0.5 + r());     // full-ish jitter
        t += d; n++;
      }
      // the moment the network returns, the device retries at its next scheduled instant
      const nextIn = Math.max(0, t - outageS);
      const slot = Math.min(599, Math.floor(nextIn));
      hist[slot] += devices / Math.min(devices, 20000);
    }
    const peak = Math.max(...hist);
    const peakAt = hist.indexOf(peak);
    let acc = 0, t95 = 0;
    for (let i = 0; i < hist.length; i++) { acc += hist[i]; if (acc >= devices * 0.95) { t95 = i; break; } }
    const rejected = hist.reduce((s, v) => s + Math.max(0, v - capacity), 0);
    return { hist, peak, peakAt, t95, rejected };
  }, [devices, outage, policy, base, cap, capacity]);

  const produced = Math.round(outage * rate);
  const kept = Math.min(buffer, produced);
  const lost = Math.max(0, produced - buffer);
  const replaySeconds = kept / Math.max(0.1, replayCap);
  const replayBurst = devices * replayCap;
  const dupRate = policy === "fixed" ? 0.04 : 0.02;

  return (
    <div>
      <VizHead idx="EN1" title={L("恢复台:一万台设备同时回来", "Recovery bench: ten thousand devices returning at once")} />
      <div className="viz-ctrl">
        <Slider label={L("设备数", "Devices")} min={100} max={50000} step={100} value={devices} onChange={setDevices} fmt={(v) => big(v)} />
        <Slider label={L("断网时长", "Outage")} min={1} max={180} value={outage} onChange={setOutage} unit={L(" 分钟", " min")} />
        <label><span>{L("重试策略", "Retry policy")}</span>
          <Seg value={policy} onChange={setPolicy} options={[
            { v: "fixed", l: L("固定间隔", "fixed") }, { v: "exp", l: L("指数退避", "exponential") }, { v: "jitter", l: L("退避+抖动", "backoff + jitter") },
          ]} />
        </label>
        <Slider label={L("基础间隔", "Base delay")} min={1} max={60} value={base} onChange={setBase} unit=" s" />
        <Slider label={L("退避上限", "Backoff cap")} min={10} max={900} step={10} value={cap} onChange={setCap} unit=" s" />
        <Slider label={L("broker 每秒可接受连接", "Broker accepts per second")} min={50} max={5000} step={50} value={capacity} onChange={setCapacity} fmt={(v) => big(v)} />
        <Slider label={L("每台每分钟消息", "Messages per minute")} min={1} max={60} value={rate} onChange={setRate} />
        <Slider label={L("设备缓冲条数", "Device buffer")} min={0} max={2000} step={10} value={buffer} onChange={setBuffer} />
        <Toggle label={L("缓冲满时丢最新", "Drop newest when full")} value={dropNewest} onChange={setDropNewest} />
        <Slider label={L("回放限速", "Replay rate limit")} min={1} max={100} value={replayCap} onChange={setReplayCap} unit={L(" 条/秒", "/s")} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("重连峰值", "Reconnect peak")} value={big(sim.peak)} unit={L(" 台/秒", "/s")} tone={sim.peak > capacity ? "acc" : "ok"}
          hint={L(`出现在恢复后第 ${sim.peakAt} 秒`, `at second ${sim.peakAt} after restore`)} />
        <Kpi label={L("超出 broker 能力", "Beyond broker capacity")} value={big(sim.rejected)} unit={L(" 次", "")} tone={sim.rejected > 0 ? "acc" : "ok"}
          hint={L(`上限 ${big(capacity)} 台/秒`, `limit ${big(capacity)}/s`)} />
        <Kpi label={L("95% 设备恢复用时", "95% reconnected in")} value={sim.t95} unit=" s" tone={sim.t95 > 300 ? "warn" : "ok"} />
        <Kpi label={L("断网期间产生", "Produced during outage")} value={produced} unit={L(" 条/台", "/device")} />
        <Kpi label={L("缓冲保住", "Buffered")} value={kept} unit={L(" 条", "")} tone={lost ? "warn" : "ok"}
          hint={lost ? L(`丢了 ${lost} 条(${dropNewest ? "最新的" : "最旧的"})`, `${lost} dropped (${dropNewest ? "newest" : "oldest"})`) : L("全部保住", "all kept")} />
        <Kpi label={L("回放冲击", "Replay burst")} value={big(replayBurst)} unit={L(" 条/秒", "/s")} tone={replayBurst > 50000 ? "acc" : "warn"}
          hint={L(`每台回放 ${nf(replaySeconds, 0)} 秒`, `${nf(replaySeconds, 0)} s of replay per device`)} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("网络恢复后每秒重连数", "Reconnections per second after the network returns")}</Label>
          <LinePlot w={430} h={200} yMin={0}
            series={[
              { pts: sim.hist.slice(0, 180), color: C_ACC },
              { pts: sim.hist.slice(0, 180).map(() => capacity), color: C_MUT, dash: "4 3", width: 1.5 },
            ]}
            xTicks={[{ i: 0, l: "0s" }, { i: 90, l: "90s" }, { i: 179, l: "180s" }]}
            xLabel={L("恢复后的秒数", "seconds after restore")} yLabel={L("台/秒", "devices/s")} fmtY={(v) => big(v)} />
          <Legend items={[{ color: C_ACC, label: L("重连尝试", "reconnect attempts") }, { color: C_MUT, label: L("broker 接受能力", "broker capacity") }]} />
          <div className="pr-note">{policy === "fixed"
            ? L(`固定间隔 ${base} 秒:所有设备的重试时刻在断网期间被同步到了同一个节拍上,于是恢复瞬间出现一个尖峰 ${big(sim.peak)} 台/秒。一次网络故障就这样被放大成一次服务故障。`,
              `A fixed ${base}-second interval synchronises every device onto the same beat during the outage, so the moment the network returns you get a ${big(sim.peak)}/s spike. That is how one network fault is amplified into one service outage.`)
            : policy === "exp"
              ? L("纯指数退避:峰值被推后了,但没有被抹平——所有设备仍然在同一时刻醒来,只是更晚。退避解决的是「重试太频繁」,不是「大家一起重试」。",
                "Pure exponential backoff moves the spike later without flattening it — every device still wakes at the same instant, just further out. Backoff fixes retrying too often, not retrying together.")
              : L("退避 + 随机抖动:峰值被摊开成一条平缓的曲线。抖动才是解决惊群的那一半,而它常常被省略,因为「加个随机数」看起来不像一个重要的设计决策。",
                "Backoff with random jitter spreads the spike into a gentle curve. Jitter is the half that actually solves the thundering herd, and it is the half most often omitted because 'add a random number' does not look like an important design decision.")}</div>
        </div>
        <div>
          <Label>{L("设备侧缓冲的三个必答问题", "The three questions a device buffer must answer")}</Label>
          <div style={{ marginTop: 8 }}>
            <Note mark="1">{L(
              `存多少:断网 ${outage} 分钟会产生 ${produced} 条,缓冲 ${buffer} 条 → ${lost ? `丢 ${lost} 条` : "全部保住"}。缓冲容量应该按「你打算撑过多长的断网」来定,而不是按 RAM 剩多少。`,
              `How much: a ${outage}-minute outage produces ${produced} messages against a ${buffer}-message buffer → ${lost ? `${lost} lost` : "all kept"}. Size the buffer by the outage you intend to survive, not by the RAM you happen to have left.`)}</Note>
            <Note mark="2" tone={dropNewest ? "bad" : ""}>{dropNewest
              ? L("丢最新:新数据进不来,缓冲里全是旧的。对报警来说这是最坏的选择——最重要的那条永远进不去。",
                "Dropping the newest keeps a buffer full of stale data. For alarms this is the worst possible choice: the message that matters most never gets in.")
              : L("丢最旧:保住最近的状态,适合温度、水位这类「当前值最重要」的量。但对计费、事件流这类不能有缺口的数据,丢最旧同样是数据丢失——那就必须扩大缓冲或者降低采样率。",
                "Dropping the oldest keeps recent state, which suits temperature or level readings where the current value matters most. For billing or event streams that must have no gaps it is still data loss, so either the buffer grows or the sampling rate falls.")}</Note>
            <Note mark="3" tone="acc">{L(
              `回放多快:不限速时,${big(devices)} 台设备同时回放会产生 ${big(replayBurst)} 条/秒的冲击——这是「网络恢复后系统第二次崩溃」的原因。限速 + 抖动同样适用于回放,而且历史数据应该走与实时数据不同的主题或队列。`,
              `How fast to replay: unthrottled, ${big(devices)} devices replaying together produce ${big(replayBurst)} messages a second — the reason a system crashes a second time right after the network returns. Rate limiting and jitter apply to replay too, and historical data should travel on a different topic or queue from live data.`)}</Note>
          </div>
        </div>
      </div>

      <div className="pr-note" style={{ marginTop: 10 }}>
        {L(
          `重复投递率约 ${pct1(dupRate)}:任何「至少一次」的传输都会产生重复,而重试越激进重复越多。接收端必须幂等——最实用的做法是发送端带一个稳定的消息 ID(设备 ID + 单调序号,重试时必须是同一个,不能每次生成新 UUID),接收端在一个时间窗口内按 ID 去重。`,
          `Duplicate rate about ${pct1(dupRate)}: any at-least-once transport produces duplicates and aggressive retries produce more. The receiver must be idempotent, and the practical way is a stable message id from the sender — device id plus a monotonic sequence, identical across retries, never a fresh UUID — deduplicated by id inside a time window on arrival.`)}
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "在「固定间隔」和「退避+抖动」之间来回切换,盯住峰值那一格。同样的设备数、同样的断网时长,峰值能差十倍以上——而两种实现的代码差别只有一行。",
          "Toggle between fixed interval and backoff-with-jitter while watching the peak tile. Same devices, same outage, an order of magnitude apart in peak — and the two implementations differ by one line of code.")}</Note>
        <Note mark="②">{L(
          "把断网时长从 5 分钟拉到 120 分钟:注意 95% 恢复用时怎么变。长断网之后所有设备的退避都已经到了上限,于是它们的重试间隔重新变成同步的——退避上限设得太小,长断网时会重新制造惊群。",
          "Take the outage from five minutes to two hours and watch 'time to 95% reconnected'. After a long outage every device has reached its backoff cap, so their intervals synchronise again — a cap set too low recreates the thundering herd on long outages.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把 broker 接受能力调到 200 台/秒,看「超出能力」那一格。被拒绝的连接会立刻再次重试,于是形成正反馈——这就是为什么服务端也必须有防护:连接限速、随机拒绝、以及给重连请求返回一个「稍后再试」的退避提示(MQTT 5 的 Server Busy 原因码正是为此而生)。",
          "Set the broker to 200 accepts per second and read the 'beyond capacity' tile. Refused connections retry immediately, forming a positive feedback loop — which is why the server needs defences too: connection rate limiting, random refusal, and telling the client how long to wait (MQTT 5's Server Busy reason code exists exactly for this).")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   EN2 · pr23 — debugLab: pick the layer, pay the time
   ========================================================= */
const FAULTS = [
  {
    k: "baud", zh: "波特率不匹配", en: "baud rate mismatch", layer: 2,
    obs: {
      meter: { zh: "线上有活动,电平正常(±2.5 V 差分)", en: "activity present, levels normal (±2.5 V differential)", useful: false },
      logic: { zh: "波形规整,但位宽是接收端设定的 1.92 倍", en: "clean waveform, bit width is 1.92× what the receiver expects", useful: true },
      sniff: { zh: "收到固定形态的乱码:FE FE FC F8 反复出现", en: "a repeating garbage pattern: FE FE FC F8 over and over", useful: true },
      tcpdump: { zh: "串口链路上没有 IP 报文可抓", en: "nothing to capture — this link carries no IP", useful: false },
      sys: { zh: "broker 上这台网关根本没连上", en: "the gateway never connected to the broker", useful: false },
      counters: { zh: "帧错误计数每秒增加数十", en: "framing-error counter climbing by tens per second", useful: true },
    },
  },
  {
    k: "ab", zh: "RS-485 的 A/B 接反", en: "RS-485 A and B swapped", layer: 1,
    obs: {
      meter: { zh: "空闲时 A-B 电压为 −0.2 V(应为正)", en: "idle A−B measures −0.2 V (should be positive)", useful: true },
      logic: { zh: "整条线看起来一直是起始位:全 0", en: "the line looks like a permanent start bit: all zeros", useful: true },
      sniff: { zh: "只收到 0x00,或者什么也收不到", en: "only 0x00 arrives, or nothing at all", useful: true },
      tcpdump: { zh: "抓不到,这不是 IP 链路", en: "nothing — not an IP link", useful: false },
      sys: { zh: "无信息", en: "no information", useful: false },
      counters: { zh: "接收计数为 0,发送计数正常", en: "receive counter zero, transmit counter normal", useful: false },
    },
  },
  {
    k: "crc", zh: "CRC 参数选错", en: "wrong CRC parameters", layer: 2,
    obs: {
      meter: { zh: "电气一切正常", en: "electrically fine", useful: false },
      logic: { zh: "波形正常,字节清晰可读", en: "clean waveform, bytes legible", useful: false },
      sniff: { zh: "帧结构完整、数据合理,只有最后两个字节对不上", en: "frames are well formed and plausible; only the last two bytes disagree", useful: true },
      tcpdump: { zh: "不适用", en: "not applicable", useful: false },
      sys: { zh: "无信息", en: "no information", useful: false },
      counters: { zh: "CRC 错误计数等于收帧数——每一帧都错", en: "CRC error count equals frame count — every frame fails", useful: true },
    },
  },
  {
    k: "mtu", zh: "MTU 黑洞", en: "MTU black hole", layer: 3,
    obs: {
      meter: { zh: "不适用", en: "not applicable", useful: false },
      logic: { zh: "不适用", en: "not applicable", useful: false },
      sniff: { zh: "不适用", en: "not applicable", useful: false },
      tcpdump: { zh: "小包一切正常;大于 1400 字节的包发出后无任何响应,重传三次后连接挂起", en: "small packets fine; anything over 1400 bytes gets no response, retransmits three times, then the connection hangs", useful: true },
      sys: { zh: "客户端连上了,但订阅大主题时卡住", en: "the client connects but stalls when subscribing to a large topic", useful: true },
      counters: { zh: "重传计数上升,超时计数上升", en: "retransmit and timeout counters both climbing", useful: false },
    },
  },
  {
    k: "cert", zh: "证书过期或时钟不对", en: "expired certificate or wrong clock", layer: 4,
    obs: {
      meter: { zh: "不适用", en: "not applicable", useful: false },
      logic: { zh: "不适用", en: "not applicable", useful: false },
      sniff: { zh: "不适用", en: "not applicable", useful: false },
      tcpdump: { zh: "TCP 握手成功,ClientHello 发出,服务端回 Alert(bad certificate)后关闭", en: "TCP connects, ClientHello goes out, the server replies with an Alert (bad certificate) and closes", useful: true },
      sys: { zh: "broker 上有连接尝试记录但没有 CONNACK", en: "the broker logs a connection attempt with no CONNACK", useful: true },
      counters: { zh: "TLS 握手失败计数上升;设备时间是 1970 年", en: "TLS handshake failures rising; the device clock reads 1970", useful: true },
    },
  },
  {
    k: "acl", zh: "主题没有授权", en: "topic not authorised", layer: 5,
    obs: {
      meter: { zh: "不适用", en: "not applicable", useful: false },
      logic: { zh: "不适用", en: "not applicable", useful: false },
      sniff: { zh: "不适用", en: "not applicable", useful: false },
      tcpdump: { zh: "连接正常,PUBLISH 发出去了,没有任何错误返回(MQTT 3.1.1 不回原因码)", en: "the connection is fine and the PUBLISH goes out with no error returned (MQTT 3.1.1 has no reason code)", useful: true },
      sys: { zh: "$SYS 里 messages/dropped 在稳定增长,而订阅端收不到", en: "$SYS shows messages/dropped climbing steadily while the subscriber receives nothing", useful: true },
      counters: { zh: "设备侧一切正常——它以为发成功了", en: "everything looks fine on the device: it believes the publish succeeded", useful: false },
    },
  },
  {
    k: "nat", zh: "NAT 超时吃掉长连接", en: "NAT timeout eating the connection", layer: 4,
    obs: {
      meter: { zh: "不适用", en: "not applicable", useful: false },
      logic: { zh: "不适用", en: "not applicable", useful: false },
      sniff: { zh: "不适用", en: "not applicable", useful: false },
      tcpdump: { zh: "空闲 5 到 10 分钟后,设备发出的包再也没有回应,而没有 FIN 也没有 RST", en: "after five to ten idle minutes the device's packets get no reply, with neither FIN nor RST", useful: true },
      sys: { zh: "broker 认为客户端仍然在线,直到保活超时才标记断开", en: "the broker still lists the client as connected until the keep-alive expires", useful: true },
      counters: { zh: "断线总是发生在空闲之后,重连即恢复", en: "drops always follow an idle period and reconnecting always works", useful: true },
    },
  },
];
const TOOLS = [
  { k: "meter", zh: "万用表", en: "multimeter", cost: 5, layer: 1 },
  { k: "logic", zh: "逻辑分析仪", en: "logic analyser", cost: 20, layer: 2 },
  { k: "sniff", zh: "串口嗅探", en: "serial sniffer", cost: 10, layer: 2 },
  { k: "tcpdump", zh: "tcpdump / Wireshark", en: "tcpdump / Wireshark", cost: 15, layer: 3 },
  { k: "sys", zh: "broker $SYS 主题", en: "broker $SYS topics", cost: 8, layer: 5 },
  { k: "counters", zh: "设备固件计数器", en: "firmware counters", cost: 3, layer: 5 },
];
const DebugLabViz = () => {
  const L = useL();
  const [caseIdx, setCaseIdx] = React.useState(0);
  const [used, setUsed] = React.useState([]);
  const [guess, setGuess] = React.useState(null);
  const fault = FAULTS[caseIdx];
  const spent = used.reduce((s, k) => s + (TOOLS.find((t) => t.k === k) || { cost: 0 }).cost, 0);
  const usefulUsed = used.filter((k) => fault.obs[k].useful).length;
  const correct = guess === fault.k;

  const reset = (i) => { setCaseIdx(i); setUsed([]); setGuess(null); };

  return (
    <div>
      <VizHead idx="EN2" title={L("排查台:选对层,还是浪费三天", "Diagnosis bench: pick the right layer, or lose three days")} />
      <div className="viz-ctrl">
        <label style={{ gridColumn: "1 / -1" }}><span>{L("故障案例(先别看名字,直接开始查)", "Case (try not to read the name — just start)")}</span>
          <Seg value={String(caseIdx)} onChange={(v) => reset(parseInt(v))}
            options={FAULTS.map((f, i) => ({ v: String(i), l: `#${i + 1}` }))} />
        </label>
      </div>

      <div className="pr-note" style={{ marginTop: 8 }}>
        {L("现场报告:「这台设备连不上 / 数据不对。」这是你拿到的全部信息。选一个工具去看一眼,每个工具花掉一些时间。",
          "The report from site: 'this device will not connect / the data is wrong.' That is everything you have. Pick a tool and look; each costs you time.")}
      </div>

      <div className="pr-btnrow" style={{ marginTop: 10 }}>
        {TOOLS.map((t) => (
          <button key={t.k} className={`btn ${used.includes(t.k) ? "" : "btn-primary"}`}
            onClick={() => setUsed((u) => (u.includes(t.k) ? u : u.concat(t.k)))}>
            {L(t.zh, t.en)} · {t.cost}{L(" 分", " min")}
          </button>
        ))}
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("已花时间", "Time spent")} value={spent} unit={L(" 分钟", " min")} tone={spent > 40 ? "acc" : spent > 25 ? "warn" : "ok"} />
        <Kpi label={L("用过的工具", "Tools used")} value={`${used.length} / ${TOOLS.length}`} />
        <Kpi label={L("有信息量的观察", "Informative observations")} value={usefulUsed} tone={usefulUsed ? "ok" : ""} />
        <Kpi label={L("结论", "Verdict")} value={guess ? (correct ? L("正确", "correct") : L("错误", "wrong")) : L("未判定", "not yet")}
          tone={guess ? (correct ? "ok" : "acc") : ""} />
      </div>

      {used.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <Label>{L("观察记录", "Observations")}</Label>
          <div style={{ marginTop: 6 }}>
            {used.map((k) => {
              const t = TOOLS.find((x) => x.k === k);
              const o = fault.obs[k];
              return (
                <Note key={k} mark={`L${t.layer}`} tone={o.useful ? "" : "bad"}>
                  <strong>{L(t.zh, t.en)}:</strong> {L(o.zh, o.en)}
                  {!o.useful && <span style={{ color: C_MUT }}> — {L("这一层看不到问题", "nothing to see at this layer")}</span>}
                </Note>
              );
            })}
          </div>
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        <Label>{L("你的判断是什么", "What is your diagnosis")}</Label>
        <div className="pr-btnrow">
          {FAULTS.map((f) => (
            <button key={f.k} className={`btn ${guess === f.k ? "btn-accent" : ""}`} onClick={() => setGuess(f.k)}>{L(f.zh, f.en)}</button>
          ))}
        </div>
      </div>

      {guess && (
        <div className="pr-note" style={{ marginTop: 10, color: correct ? C_OK : C_BAD }}>
          {correct
            ? L(`正确:${L(fault.zh, fault.en)}。你花了 ${spent} 分钟。最快的路径是先用最便宜的工具确认物理层,再按层往上——本例的关键观察出现在第 ${Math.min(...Object.keys(fault.obs).filter((k) => fault.obs[k].useful).map((k) => TOOLS.find((t) => t.k === k).layer))} 层。`,
              `Correct: ${L(fault.zh, fault.en)}. You spent ${spent} minutes. The fastest route is the cheapest tool at the physical layer first, then upward — the decisive observation in this case lives at layer ${Math.min(...Object.keys(fault.obs).filter((k) => fault.obs[k].useful).map((k) => TOOLS.find((t) => t.k === k).layer))}.`)
            : L("不对。回到观察记录:哪一条是「有信息量」的?没有信息量的观察不代表工具坏了,它代表这一层是好的——把它排除掉,再往上一层。",
              "Not this one. Go back to the observations: which carried information? An uninformative observation does not mean the tool failed, it means that layer is healthy — eliminate it and move up one.")}
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "注意每个工具的时间成本:万用表 5 分钟、固件计数器 3 分钟,而抓包要 15 分钟。按层从下往上排除之所以更快,不只是因为逻辑清晰,更因为低层工具通常更便宜——先花 5 分钟量个电压,好过先花 15 分钟抓包。",
          "Note the cost of each tool: five minutes with a multimeter, three to read firmware counters, fifteen to capture packets. Eliminating upward from the bottom is faster not only because it is logical but because the low-layer tools are cheaper — five minutes on a voltmeter beats fifteen on a capture.")}</Note>
        <Note mark="②">{L(
          "案例 #6(主题没有授权)是最阴险的一类:设备侧一切正常,它以为发送成功了,而消息在 broker 里被静静丢掉。MQTT 3.1.1 的 PUBLISH 没有原因码——这正是 MQTT 5 加原因码的动机,也是「升级到 MQTT 5」最实际的收益之一。",
          "Case 6, an unauthorised topic, is the nastiest kind: everything on the device looks fine, it believes the publish succeeded, and the broker discards the message silently. MQTT 3.1.1 has no reason code on PUBLISH — which is precisely why MQTT 5 added them, and one of the most practical reasons to upgrade.")}</Note>
        <Note mark="③" tone="acc">{L(
          "最后一行工具是「设备固件计数器」,而它常常是最便宜、信息量最大的一个。现场故障往往是间歇性的,你不可能一直挂着抓包——但你可以让固件一直数着:重连次数、CRC 错误、丢弃条数、最后一次错误码,然后定期上报。这一条改动能把大部分远程排障从「去现场」变成「看数据」。",
          "The last tool is firmware counters, and it is often the cheapest and most informative of all. Field faults are intermittent and you cannot leave a capture running — but firmware can always be counting: reconnects, CRC errors, drops, last error code, reported periodically. That one change converts most remote diagnosis from a site visit into a query.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   EN3 · pr24 — designLab: 24 decisions before the first byte
   ========================================================= */
const DESIGN_KEY = "proto_book_design";
const DECISIONS = [
  { g: "F", zh: "帧边界是怎么定的(长度/分隔符/固定/静默)", en: "How a frame is delimited (length, delimiter, fixed, silence)" },
  { g: "F", zh: "最大帧长有明确上限,并且接收端会检查", en: "A maximum frame length exists and the receiver enforces it" },
  { g: "F", zh: "接收方能从任意字节流中间重新同步", en: "The receiver can resynchronise from the middle of any stream" },
  { g: "F", zh: "解析器对长度为 0 / 负数 / 超长的输入有定义行为", en: "The parser has defined behaviour for zero, negative and oversized lengths" },
  { g: "R", zh: "字节序写进了规范,而不是「跟平台一样」", en: "Byte order is written in the spec, not inherited from a platform" },
  { g: "R", zh: "所有数值类型的位宽和符号性是明确的", en: "Every numeric type has an explicit width and signedness" },
  { g: "R", zh: "字符串有明确的编码与长度上限", en: "Strings have a stated encoding and a length bound" },
  { g: "R", zh: "时间基准明确(UTC / 单调 / 相对起点)", en: "The time base is stated (UTC, monotonic, relative epoch)" },
  { g: "R", zh: "浮点/定点的选择有理由,而不是默认 double", en: "Float versus fixed point is a decision, not a default double" },
  { g: "I", zh: "有校验,且强度与链路错误模式匹配", en: "There is a check, and its strength matches the link's error modes" },
  { g: "I", zh: "校验参数(多项式/初值/反射)写进了规范", en: "The check's parameters (polynomial, init, reflection) are in the spec" },
  { g: "I", zh: "机密性与完整性的需求被分别回答过", en: "Confidentiality and integrity were answered as separate questions" },
  { g: "I", zh: "密钥怎么分发、怎么轮换有具体方案", en: "There is a concrete plan for distributing and rotating keys" },
  { g: "S", zh: "命令空间有预留区间,不是从 0 开始密排", en: "The command space reserves room instead of packing from zero" },
  { g: "S", zh: "错误码空间独立且可扩展,能表达「我不认识」", en: "The error space is separate, extensible, and can say 'unknown to me'" },
  { g: "S", zh: "谁先说话、谁能主动发起是明确的", en: "Who speaks first and who may initiate is unambiguous" },
  { g: "S", zh: "超时、重试次数与退避规则由规范规定", en: "Timeouts, retry counts and backoff are specified, not per-implementation" },
  { g: "S", zh: "重复消息的语义定义了(幂等 / 序号 / 去重窗口)", en: "Duplicate semantics are defined (idempotent, sequence, dedup window)" },
  { g: "S", zh: "流控/背压有机制,而不是靠对端够快", en: "There is a flow-control mechanism rather than a fast-enough assumption" },
  { g: "E", zh: "第一版就有版本字段", en: "Version one has a version field" },
  { g: "E", zh: "未知字段/未知类型的规则是「跳过」而不是「报错」", en: "Unknown fields and types are skipped, not rejected" },
  { g: "E", zh: "有保留位/保留字段留给未来", en: "Reserved bits and fields exist for the future" },
  { g: "E", zh: "双方能协商能力集(而不是靠固件版本猜)", en: "The two ends can negotiate capabilities instead of guessing from a firmware version" },
  { g: "E", zh: "有一份可执行的一致性测试(报文样本 + 期望结果)", en: "An executable conformance suite exists (sample frames, expected results)" },
];
const GROUPS = {
  F: { zh: "成帧与边界", en: "Framing & boundaries" },
  R: { zh: "表示", en: "Representation" },
  I: { zh: "完整性与安全", en: "Integrity & security" },
  S: { zh: "语义", en: "Semantics" },
  E: { zh: "演进", en: "Evolution" },
};
const DesignLabViz = () => {
  const L = useL();
  const [scores, setScores] = React.useState(() => {
    try { return JSON.parse(localStorage.getItem(DESIGN_KEY)) || {}; } catch (e) { return {}; }
  });
  const set = (i, v) => setScores((s) => {
    const n = { ...s, [i]: v };
    try { localStorage.setItem(DESIGN_KEY, JSON.stringify(n)); } catch (e) { }
    return n;
  });
  const answered = DECISIONS.filter((_, i) => scores[i] !== undefined).length;
  const total = DECISIONS.reduce((s, _, i) => s + (scores[i] || 0), 0);
  const maxTotal = DECISIONS.length * 3;
  const byGroup = Object.keys(GROUPS).map((g) => {
    const idx = DECISIONS.map((d, i) => (d.g === g ? i : -1)).filter((i) => i >= 0);
    const sc = idx.reduce((s, i) => s + (scores[i] || 0), 0);
    return { g, sc, max: idx.length * 3, idx };
  });
  const weakest = byGroup.slice().sort((a, b) => a.sc / a.max - b.sc / b.max)[0];
  const risky = DECISIONS.map((d, i) => ({ d, i, s: scores[i] || 0 })).filter((x) => x.s <= 1);

  return (
    <div>
      <VizHead idx="EN3" title={L("设计自评台:24 个必须先答完的问题", "Design self-assessment: 24 questions to answer first")} />
      <div className="pr-note">{L(
        "对着你自己正在用或者正在设计的一个私有协议逐项打分:0 = 没考虑过,1 = 想过但没写下来,2 = 写在文档里,3 = 写在规范里并且有测试覆盖。分数保存在你自己的浏览器里。",
        "Score a private protocol you are building or maintaining, item by item: 0 = never considered, 1 = considered but never written down, 2 = documented, 3 = specified and covered by a test. Scores persist in your own browser.")}</div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("已评", "Answered")} value={`${answered} / ${DECISIONS.length}`} />
        <Kpi label={L("总分", "Total")} value={`${total} / ${maxTotal}`} tone={total / maxTotal > 0.66 ? "ok" : total / maxTotal > 0.4 ? "warn" : "acc"} />
        <Kpi label={L("最薄弱的一组", "Weakest group")} value={L(GROUPS[weakest.g].zh, GROUPS[weakest.g].en)} tone="acc"
          hint={`${weakest.sc} / ${weakest.max}`} />
        <Kpi label={L("高风险项", "High-risk items")} value={risky.length} tone={risky.length > 6 ? "acc" : risky.length ? "warn" : "ok"}
          hint={L("评分 ≤1 的条目", "items scored 1 or below")} />
      </div>

      <div style={{ marginTop: 14 }}>
        {byGroup.map((g) => (
          <div key={g.g} style={{ marginTop: 12 }}>
            <Label>{L(GROUPS[g.g].zh, GROUPS[g.g].en)} · {g.sc} / {g.max}</Label>
            <div className="pr-meter" style={{ marginTop: 4 }}>
              <div className="fill" style={{ width: `${(g.sc / g.max) * 100}%`, background: g.sc / g.max > 0.66 ? C_PRI : g.sc / g.max > 0.4 ? C_WARN : C_ACC }} />
            </div>
            <div style={{ marginTop: 8 }}>
              {g.idx.map((i) => (
                <div key={i} className={`pr-scorerow ${(scores[i] || 0) <= 1 ? "weak" : ""}`} style={{ marginTop: 6 }}>
                  <span>{L(DECISIONS[i].zh, DECISIONS[i].en)}</span>
                  <Seg value={String(scores[i] === undefined ? "" : scores[i])} onChange={(v) => set(i, parseInt(v))}
                    options={[{ v: "0", l: "0" }, { v: "1", l: "1" }, { v: "2", l: "2" }, { v: "3", l: "3" }]} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {risky.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <Label>{L("最可能在第二年爆掉的条目", "The items most likely to detonate in year two")}</Label>
          <div style={{ marginTop: 6 }}>
            {risky.slice(0, 6).map((x) => (
              <Note key={x.i} mark="!" tone="bad">{L(x.d.zh, x.d.en)}</Note>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "先看「演进」这一组的分数。绝大多数自有协议在第一年都工作良好,在第二年因为无法在不停机的情况下升级而失败——而这一组的四项就是升级能力的全部来源:版本字段、未知项跳过规则、保留字段、能力协商。",
          "Look at the Evolution group first. Most private protocols work well in year one and fail in year two because they cannot be upgraded without downtime — and these four items are the entire source of upgradability: a version field, a skip-unknown rule, reserved fields, capability negotiation.")}</Note>
        <Note mark="②">{L(
          "「谁先说话」和「超时归谁管」这两项经常没人回答,于是两端各自实现了一套超时,在正常网络下相安无事,在链路变慢时互相重发——这类问题只在生产环境的坏日子里出现,而且极难复现。",
          "'Who speaks first' and 'who owns the timeout' often go unanswered, so each end implements its own, they coexist happily on a good network and retransmit into each other when the link slows. Faults like this appear only on production's bad days and are nearly impossible to reproduce.")}</Note>
        <Note mark="③" tone="acc">{L(
          "最后一项——可执行的一致性测试——是唯一能让规范保持诚实的东西:一组报文样本加上期望的解析结果。有了它,「我们的实现和文档不一致」变成一个能在 CI 里失败的断言,而不是一次需要两个团队开会的争论。",
          "The last item — an executable conformance suite — is the only thing that keeps a specification honest: a set of sample frames with expected parse results. With it, 'our implementation disagrees with the document' becomes an assertion that fails in CI rather than an argument requiring two teams and a meeting.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   Registry + <Viz>
   ========================================================= */
const VIZ = {
  ...(window.__PR_VIZ_1 || {}),
  ...(window.__PR_VIZ_2 || {}),
  ...(window.__PR_VIZ_3 || {}),
  encodeLab: EncodeLabViz,
  rpcLab: RpcLabViz,
  timeLab: TimeLabViz,
  retryLab: RetryLabViz,
  debugLab: DebugLabViz,
  designLab: DesignLabViz,
};

const Viz = ({ name }) => {
  const C = VIZ[name];
  if (!C) return null;
  return <div className="pr-viz"><C /></div>;
};

window.VIZ = VIZ;
window.Viz = Viz;
