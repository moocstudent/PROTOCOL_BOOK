/* =========================================================
   viz5.jsx — benches for Project I, the national parking-gate
   platform (GATE1–GATE3 · pr28–pr30)
   ---------------------------------------------------------
   Uses the shared helpers from viz.jsx and registers into the
   VIZ object created by viz4.jsx, so it must load after viz4.
   Each simulation is a plain, seeded function above its
   component so it can be run and checked outside React.
   Project II (PK1–PK3) lives in viz6.jsx.
   ========================================================= */

const pctlOf = (arr, p) => {
  if (!arr.length) return 0;
  const a = Float64Array.from(arr).sort();
  return a[Math.min(a.length - 1, Math.floor(p * a.length))];
};

/* =========================================================
   GATE1 · pr28 — parkCapLab: the capacity bill for a national estate
   ========================================================= */
const PARK_STAGE_NAMES = {
  pay:   { zh: "支付确认到达平台", en: "payment confirmed" },
  cas:   { zh: "订单条件更新+生成指令", en: "order update + command" },
  route: { zh: "查路由表(Redis)", en: "route lookup (Redis)" },
  hop:   { zh: "投递到接入节点", en: "hand-off to node" },
  mqtt:  { zh: "MQTT 下行到道闸", en: "MQTT to the gate" },
  lift:  { zh: "控制器执行+抬杆", en: "controller + barrier" },
};
function parkPlan(o) {
  const conns = o.lots * o.lanes * o.dev;
  const heartbeat = conns / o.keep;
  const business = (o.lots * o.lanes * o.passes * o.msgs) / 3600;
  const exits = (o.lots * (o.lanes / 2) * o.passes) / 3600;
  const paySessions = exits * o.payShare;
  const gatewayQps = paySessions * 6;
  const needNodes = Math.max(1, Math.ceil(conns / o.perNode));
  const nodes = needNodes + (o.spare ? 1 : 0);
  const perNode = conns / nodes;
  const perNodeAfter = nodes > 1 ? conns / (nodes - 1) : Infinity;
  const routeMiB = (conns * 120) / 1048576;
  const uplink = business / 2;
  const partitions = Math.max(4, Math.ceil(uplink / 1500 / 4) * 4);
  const stages = [
    { k: "pay", p50: o.activeQuery ? 250 : 900, p99: o.activeQuery ? 900 : 3000 },
    { k: "cas", p50: 8, p99: 40 },
    { k: "route", p50: 1, p99: 4 },
    { k: "hop", p50: o.rpc ? 3 : 6, p99: o.rpc ? 25 : 60 },
    { k: "mqtt", p50: o.wired ? 20 : 90, p99: o.wired ? 80 : 450 },
    { k: "lift", p50: 300, p99: 500 },
  ];
  const p50 = stages.reduce((s, x) => s + x.p50, 0);
  const p99 = stages.reduce((s, x) => s + x.p99, 0);
  return { conns, heartbeat, business, exits, paySessions, gatewayQps, needNodes, nodes, perNode, perNodeAfter, routeMiB, uplink, partitions, stages, p50, p99 };
}

const ParkCapLabViz = () => {
  const L = useL();
  const [lots, setLots] = React.useState(80000);
  const [lanes, setLanes] = React.useState(4);
  const [dev, setDev] = React.useState(2);
  const [passes, setPasses] = React.useState(40);
  const [msgs, setMsgs] = React.useState(8);
  const [keep, setKeep] = React.useState(60);
  const [perNodeCap, setPerNodeCap] = React.useState(200000);
  const [payShare, setPayShare] = React.useState(0.35);
  const [spare, setSpare] = React.useState(true);
  const [activeQuery, setActiveQuery] = React.useState(false);
  const [rpc, setRpc] = React.useState(false);
  const [wired, setWired] = React.useState(false);

  const o = { lots, lanes, dev, passes, msgs, keep, perNode: perNodeCap, payShare, spare, activeQuery, rpc, wired };
  const P = parkPlan(o);
  const flip = parkPlan({ ...o, activeQuery: !activeQuery });
  const TARGET = 3000;
  const scale = Math.max(P.p99, TARGET) * 1.06;
  const overCeiling = P.perNodeAfter > perNodeCap;
  let offset = 0;

  return (
    <div>
      <VizHead idx="GATE1" title={L("容量台:一个全国道闸平台的账", "Capacity bench: the bill for a national barrier platform")} />
      <div className="viz-ctrl">
        <Slider label={L("接入车场数", "Car parks")} min={1000} max={300000} step={1000} value={lots} onChange={setLots} fmt={(v) => big(v)} />
        <Slider label={L("每场车道数", "Lanes per park")} min={1} max={16} value={lanes} onChange={setLanes} />
        <Slider label={L("每车道长连接设备", "Devices per lane")} min={1} max={4} value={dev} onChange={setDev} />
        <Slider label={L("高峰每车道每小时过车", "Peak passes per lane per hour")} min={5} max={300} step={5} value={passes} onChange={setPasses} />
        <Slider label={L("每次过车消息数", "Messages per pass")} min={4} max={16} value={msgs} onChange={setMsgs} />
        <Slider label={L("保活间隔", "Keep-alive")} min={10} max={300} step={10} value={keep} onChange={setKeep} unit=" s" />
        <Slider label={L("单节点连接上限", "Per-node connection ceiling")} min={50000} max={500000} step={10000} value={perNodeCap} onChange={setPerNodeCap} fmt={(v) => big(v)} />
        <Slider label={L("扫码支付占比", "Exits paying by H5")} min={0} max={1} step={0.05} value={payShare} onChange={setPayShare} fmt={(v) => pct(v)} />
        <Toggle label={L("N+1 备用节点", "N+1 spare node")} value={spare} onChange={setSpare} />
        <Toggle label={L("支付后主动查单", "Actively query payment")} value={activeQuery} onChange={setActiveQuery} />
        <Toggle label={L("下行直连 RPC(不走 MQ)", "Downlink by direct RPC")} value={rpc} onChange={setRpc} />
        <Toggle label={L("车场走有线(非 4G)", "Wired lot (not 4G)")} value={wired} onChange={setWired} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("MQTT 长连接", "MQTT connections")} value={big(P.conns)}
          hint={L(`${big(lots)} 场 × ${lanes} 道 × ${dev} 台`, `${big(lots)} × ${lanes} × ${dev}`)} />
        <Kpi label={L("心跳", "Heartbeats")} value={big(P.heartbeat)} unit="/s"
          hint={L("没有一辆车时也在跑", "running even with no cars")} />
        <Kpi label={L("高峰业务消息", "Peak business messages")} value={big(P.business)} unit="/s" tone="acc"
          hint={L(`出场 ${big(P.exits)} 次/秒`, `${big(P.exits)} exits a second`)} />
        <Kpi label={L("接入节点", "Access nodes")} value={P.nodes} tone={overCeiling ? "acc" : "ok"}
          hint={L(`平时每台 ${big(P.perNode)},坏一台后 ${isFinite(P.perNodeAfter) ? big(P.perNodeAfter) : "—"}`, `${big(P.perNode)} each; ${isFinite(P.perNodeAfter) ? big(P.perNodeAfter) : "—"} after one fails`)} />
        <Kpi label={L("路由表内存", "Route table")} value={nf(P.routeMiB, 0)} unit=" MiB"
          hint={L("每条约 120 字节", "≈120 bytes an entry")} />
        <Kpi label={L("上行队列分区", "Uplink partitions")} value={P.partitions}
          hint={L(`上行 ${big(P.uplink)} 条/秒 ÷ 1.5K`, `${big(P.uplink)}/s ÷ 1.5K per partition`)} />
        <Kpi label={L("H5 网关 QPS", "H5 gateway QPS")} value={big(P.gatewayQps)}
          hint={L(`支付会话 ${big(P.paySessions)}/秒 × 6 次调用`, `${big(P.paySessions)} sessions/s × 6 calls`)} />
        <Kpi label={L("付款→抬杆 P99", "Payment → barrier P99")} value={nf(P.p99, 0)} unit=" ms" tone={P.p99 > TARGET ? "acc" : "ok"}
          hint={L(`P50 ${nf(P.p50, 0)} ms · 目标 3 秒`, `P50 ${nf(P.p50, 0)} ms · target 3 s`)} />
      </div>

      <div style={{ marginTop: 16 }}>
        <Label>{L("延迟瀑布:付款之后到杆开始动(实心 P50,浅色延伸到 P99,虚线是 3 秒目标)", "Latency waterfall from payment to a moving barrier (solid P50, light to P99, dashed line = 3 s target)")}</Label>
        <div className="pr-wf">
          {P.stages.map((s) => {
            const left = (offset / scale) * 100;
            offset += s.p50;
            return (
              <div key={s.k} className="pr-wf-row">
                <span>{L(PARK_STAGE_NAMES[s.k].zh, PARK_STAGE_NAMES[s.k].en)}</span>
                <div className="pr-wf-track">
                  <div className="pr-wf-seg" style={{ left: `${left}%`, width: `${(s.p99 / scale) * 100}%`, background: "color-mix(in srgb, var(--accent) 24%, transparent)" }} />
                  <div className="pr-wf-seg" style={{ left: `${left}%`, width: `${Math.max(0.5, (s.p50 / scale) * 100)}%`, background: "var(--primary)" }} />
                  <div style={{ position: "absolute", top: 0, bottom: 0, left: `${(TARGET / scale) * 100}%`, borderLeft: "1.5px dashed var(--accent)" }} />
                </div>
                <span className="pr-mono" style={{ textAlign: "right", fontSize: 11.5 }}>{s.p50} / {s.p99}</span>
              </div>
            );
          })}
          <div className="pr-wf-row" style={{ fontWeight: 600 }}>
            <span>{L("合计", "total")}</span>
            <div className="pr-wf-track">
              <div className="pr-wf-seg" style={{ left: 0, width: `${(P.p99 / scale) * 100}%`, background: P.p99 > TARGET ? "color-mix(in srgb, var(--accent) 40%, transparent)" : "color-mix(in srgb, var(--primary) 30%, transparent)" }} />
              <div className="pr-wf-seg" style={{ left: 0, width: `${(P.p50 / scale) * 100}%`, background: "var(--primary)" }} />
              <div style={{ position: "absolute", top: 0, bottom: 0, left: `${(TARGET / scale) * 100}%`, borderLeft: "1.5px dashed var(--accent)" }} />
            </div>
            <span className="pr-mono" style={{ textAlign: "right", fontSize: 11.5 }}>{nf(P.p50, 0)} / {nf(P.p99, 0)}</span>
          </div>
        </div>
        <div className="pr-note">{L(
          "把每一段的 P99 直接相加是一个保守的上界(各段同时落在 P99 的概率很小),但它回答了真正的问题:最坏的那一段是谁。",
          "Adding every stage's P99 is a conservative upper bound (all stages rarely hit their P99 together), but it answers the real question: which stage is the worst.")}</div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          `四层分工:${big(P.conns)} 条连接只压在接入层(${P.nodes} 个 Netty 节点),业务服务看到的是队列里 ${big(P.uplink)} 条/秒的上行事件,H5 网关只有 ${big(P.gatewayQps)} QPS。车场数翻倍时去看哪几格翻倍——接入节点与心跳翻倍,路由表也只是 ${nf(P.routeMiB * 2, 0)} MiB。扩容的对象是接入层,不是 Redis,也不是网关。`,
          `Four tiers, four loads: the ${big(P.conns)} connections land only on the access tier (${P.nodes} Netty nodes), the business services see ${big(P.uplink)} uplink events a second on the queue, and the H5 gateway sees ${big(P.gatewayQps)} QPS. Double the car parks and watch which tiles double — access nodes and heartbeats do, and the route table is still only ${nf(P.routeMiB * 2, 0)} MiB. Growth is an access-tier problem, not a Redis or gateway problem.`)}</Note>
        <Note mark="②" tone={overCeiling ? "bad" : ""}>{overCeiling
          ? L(`现在坏一台节点,剩下每台要扛 ${isFinite(P.perNodeAfter) ? big(P.perNodeAfter) : "全部"} 条连接,超过了你定的 ${big(perNodeCap)} 上限。单节点上限不是机器能扛的最大值,而是「坏一台时别的节点还能接住」的值——打开 N+1,或者降低上限。`,
            `Lose one node now and each survivor must carry ${isFinite(P.perNodeAfter) ? big(P.perNodeAfter) : "everything"}, above your ${big(perNodeCap)} ceiling. A per-node ceiling is not what a machine can hold; it is what the others can absorb when one dies — switch on N+1 or lower the ceiling.`)
          : L(`单节点上限定为 ${big(perNodeCap)},而且有备用节点:坏一台后每台 ${big(P.perNodeAfter)} 条,仍在上限以内。这个上限应该按「爆炸半径」来定——一台节点宕机,就有这么多设备同时重连(GATE2 专门模拟这一分钟)。`,
            `A ${big(perNodeCap)} ceiling with a spare: after one failure each node carries ${big(P.perNodeAfter)}, still inside the ceiling. Set the ceiling by blast radius — when a node dies, that many devices reconnect at once (GATE2 simulates exactly that minute).`)}</Note>
        <Note mark="③" tone="acc">{L(
          `切换「支付后主动查单」:P99 从 ${nf(activeQuery ? flip.p99 : P.p99, 0)} ms 变成 ${nf(activeQuery ? P.p99 : flip.p99, 0)} ms。整条链路里最大的一块在支付渠道,不在 Netty——等异步通知意味着把你的 P99 交给别人。H5 拿到支付成功就让后端去查单,通知到了再做一次幂等确认。`,
          `Toggle 'actively query payment': P99 goes from ${nf(activeQuery ? flip.p99 : P.p99, 0)} ms to ${nf(activeQuery ? P.p99 : flip.p99, 0)} ms. The biggest slice of the chain is the payment channel, not Netty — waiting for the async notification hands your P99 to somebody else. When the H5 page reports success, have the backend query the order; when the notification arrives, confirm idempotently.`)}</Note>
        <Note mark="④">{L(
          `把保活从 60 秒改成 20 秒:心跳从 ${big(P.conns / 60)} 变成 ${big(P.conns / 20)} 条/秒,全部落在接入层的 CPU 上,而换来的只是「更快发现掉线」。道闸场景不需要靠短保活来发现半开连接——车来的时候主动探活一次更便宜,见 GATE3。`,
          `Change keep-alive from 60 s to 20 s: heartbeats go from ${big(P.conns / 60)} to ${big(P.conns / 20)} a second, all on access-tier CPU, bought only to notice drops sooner. A barrier does not need a short keep-alive to catch half-open links — probing once when a car arrives is far cheaper, see GATE3.`)}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   GATE2 · pr29 — nettyLab: one access node dies
   ========================================================= */
// Cohort model of a reconnect storm, 0.5 s steps over 15 minutes.
// A failed attempt k schedules attempt k+1 by the retry policy; the survivors
// serve attempts FIFO at K per second; a client that waits longer than its
// connect timeout gives up and retries, but the server still burns WASTE of a
// handshake on it later ("ghost" handshakes). Deadline-aware admission refuses
// attempts up front once the predicted wait would exceed 80% of the timeout.
function stormSim(o) {
  const C = Math.round(o.N / o.nodes);
  const survivors = Math.max(1, o.nodes - 1);
  const hsBase = o.tls === "none" ? 0.15 : o.tls === "jdk" ? 2.0 : 1.0;   // ms CPU per accept + handshake + CONNECT
  const hsMs = hsBase * (o.resume && o.tls !== "none" ? 0.3 : 1);
  const cpuCap = (survivors * o.vcpu * 0.6 * 1000) / hsMs;
  const authCap = o.auth === "local" ? Infinity : o.authQps;
  const K = Math.min(cpuCap, authCap);
  const dt = 0.5, STEPS = 1800, MAXK = 14, BACKOFF_CAP = 60, WASTE = 0.6;
  const due = [];
  for (let i = 0; i < STEPS + 240; i++) due.push(new Float64Array(MAXK));
  const delayBase = (k) => (o.policy === "fixed" ? 1 : Math.min(BACKOFF_CAP, 2 ** k));
  const schedule = (step, k, count) => {
    if (count <= 1e-9) return;
    const kk = Math.min(MAXK - 1, k);
    if (o.policy === "jitter") {
      const span = Math.max(1, Math.round(delayBase(kk) / dt));
      const each = count / span;
      for (let s = 1; s <= span; s++) { const at = step + s; if (at < due.length) due[at][kk] += each; }
    } else {
      const at = step + Math.max(1, Math.round(delayBase(kk) / dt));
      if (at < due.length) due[at][kk] += count;
    }
  };
  if (o.failure === "crash") schedule(0, 0, C);
  else {
    const span = o.failure === "host"
      ? Math.max(1, Math.round((1.5 * o.keepalive) / dt))
      : Math.max(1, Math.round(C / o.drainRate / dt));
    for (let s = 0; s < span; s++) schedule(s, 0, C / span);
  }
  const qStep = [], qK = [], qLive = [], qGhost = [];
  let head = 0, toPtr = 0, liveQ = 0;
  let connected = 0, peak = 0, wasted = 0, rejected = 0, timedOut = 0, secAttempts = 0;
  let t50 = null, t99 = null;
  const attempts = [], frac = [];
  const timeoutSteps = Math.max(1, Math.round(o.timeout / dt));
  for (let step = 0; step < STEPS; step++) {
    let arrivals = 0;
    let room = o.admission ? Math.max(0, K * o.timeout * 0.8 - liveQ) : Infinity;
    const row = due[step];
    for (let k = 0; k < MAXK; k++) {
      const n = row[k];
      if (n <= 1e-9) continue;
      arrivals += n;
      const acc = Math.min(n, room);
      room -= acc;
      if (acc > 1e-9) { qStep.push(step); qK.push(k); qLive.push(acc); qGhost.push(0); liveQ += acc; }
      if (n - acc > 1e-9) { rejected += n - acc; schedule(step, k + 1, n - acc); }
    }
    if (toPtr < head) toPtr = head;
    while (toPtr < qStep.length && step - qStep[toPtr] >= timeoutSteps) {
      const lv = qLive[toPtr];
      if (lv > 1e-9) { timedOut += lv; schedule(step, qK[toPtr] + 1, lv); qGhost[toPtr] += lv; qLive[toPtr] = 0; liveQ -= lv; }
      toPtr++;
    }
    let budget = K * dt;
    while (head < qStep.length && budget > 1e-9) {
      if (qGhost[head] > 1e-9) {
        const g = Math.min(qGhost[head], budget / WASTE);
        qGhost[head] -= g; wasted += g; budget -= g * WASTE;
      }
      if (budget > 1e-9 && qLive[head] > 1e-9) {
        const take = Math.min(qLive[head], budget);
        qLive[head] -= take; liveQ -= take; connected += take; budget -= take;
      }
      if (qLive[head] <= 1e-9 && qGhost[head] <= 1e-9) head++; else break;
    }
    secAttempts += arrivals;
    peak = Math.max(peak, arrivals / dt);
    if (step % 2 === 1) { attempts.push(secAttempts); frac.push(Math.min(1, connected / C)); secAttempts = 0; }
    if (t50 === null && connected >= C * 0.5) t50 = step * dt;
    if (t99 === null && connected >= C * 0.99) t99 = step * dt;
  }
  return { C, K, cpuCap, authCap, t50, t99, peak, wasted, rejected, timedOut, attempts, frac, connected: Math.min(C, connected) };
}

const NettyLabViz = () => {
  const L = useL();
  const [N, setN] = React.useState(640000);
  const [nodes, setNodes] = React.useState(5);
  const [vcpu, setVcpu] = React.useState("16");
  const [tls, setTls] = React.useState("openssl");
  const [resume, setResume] = React.useState(false);
  const [auth, setAuth] = React.useState("remote");
  const [authQps, setAuthQps] = React.useState(6000);
  const [failure, setFailure] = React.useState("crash");
  const [policy, setPolicy] = React.useState("fixed");
  const [admission, setAdmission] = React.useState(false);
  const [timeout, setTimeoutS] = React.useState(10);
  const [keepalive, setKeepalive] = React.useState(60);
  const [drainRate, setDrainRate] = React.useState(2000);

  const cpus = parseInt(vcpu, 10);
  const S = React.useMemo(() => stormSim({ N, nodes, vcpu: cpus, tls, resume, auth, authQps, failure, policy, admission, timeout, keepalive, drainRate }),
    [N, nodes, cpus, tls, resume, auth, authQps, failure, policy, admission, timeout, keepalive, drainRate]);

  const memKB = 6 + 4 + (tls === "none" ? 0 : tls === "jdk" ? 38 : 14);
  const usableGB = cpus * 4 * 0.7;
  const needGB = 2 + (S.C * memKB) / 1048576;
  const afterGB = 2 + ((N / Math.max(1, nodes - 1)) * memKB) / 1048576;
  const cascade = afterGB > usableGB;
  const authBottleneck = S.authCap < S.cpuCap;
  const win = S.t99 !== null ? clamp(Math.ceil(S.t99 * 1.6 + 6), 30, 900) : 300;
  const attemptsWin = S.attempts.slice(0, win);
  const tone99 = S.t99 === null ? "acc" : S.t99 > 30 ? "warn" : "ok";

  return (
    <div>
      <VizHead idx="GATE2" title={L("接入台:一台 Netty 节点宕机的那一分钟", "Access bench: the minute one Netty node dies")} />
      <div className="viz-ctrl">
        <Slider label={L("总连接数", "Total connections")} min={100000} max={3000000} step={10000} value={N} onChange={setN} fmt={(v) => big(v)} />
        <Slider label={L("接入节点数", "Access nodes")} min={2} max={20} value={nodes} onChange={setNodes} />
        <label><span>{L("节点规格", "Node size")}</span>
          <Seg value={vcpu} onChange={setVcpu} options={[{ v: "8", l: "8C32G" }, { v: "16", l: "16C64G" }, { v: "32", l: "32C128G" }]} /></label>
        <label><span>TLS</span>
          <Seg value={tls} onChange={setTls} options={[{ v: "none", l: L("明文", "plain") }, { v: "jdk", l: "JDK SSLEngine" }, { v: "openssl", l: "OpenSSL (tcnative)" }]} /></label>
        <Toggle label={L("TLS 会话复用", "TLS session resumption")} value={resume} onChange={setResume} />
        <label><span>{L("CONNECT 鉴权", "CONNECT auth")}</span>
          <Seg value={auth} onChange={setAuth} options={[{ v: "remote", l: L("远程调设备服务", "remote device service") }, { v: "local", l: L("本地验签", "local signature") }]} /></label>
        {auth === "remote" && (
          <Slider label={L("远程鉴权上限", "Remote auth capacity")} min={1000} max={50000} step={500} value={authQps} onChange={setAuthQps} fmt={(v) => big(v)} unit="/s" />
        )}
        <label><span>{L("故障类型", "Failure")}</span>
          <Seg value={failure} onChange={setFailure} options={[{ v: "crash", l: L("进程崩溃 RST", "process crash (RST)") }, { v: "host", l: L("主机宕机", "host down") }, { v: "drain", l: L("优雅下线", "graceful drain") }]} /></label>
        {failure === "drain" && (
          <Slider label={L("摘除速率", "Drain rate")} min={500} max={20000} step={500} value={drainRate} onChange={setDrainRate} fmt={(v) => big(v)} unit="/s" />
        )}
        <label><span>{L("客户端重连", "Client retry")}</span>
          <Seg value={policy} onChange={setPolicy} options={[{ v: "fixed", l: L("固定 1 秒", "fixed 1 s") }, { v: "exp", l: L("指数退避", "exponential") }, { v: "jitter", l: L("退避+抖动", "backoff + jitter") }]} /></label>
        <Toggle label={L("准入控制(按预计排队时间)", "Admission control (by predicted wait)")} value={admission} onChange={setAdmission} />
        <Slider label={L("客户端连接超时", "Client connect timeout")} min={3} max={30} value={timeout} onChange={setTimeoutS} unit=" s" />
        <Slider label={L("保活间隔", "Keep-alive")} min={10} max={300} step={10} value={keepalive} onChange={setKeepalive} unit=" s" />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("宕机节点上的设备", "Devices on the dead node")} value={big(S.C)}
          hint={L(`${big(N)} ÷ ${nodes} 台`, `${big(N)} ÷ ${nodes} nodes`)} />
        <Kpi label={L("恢复 50% / 99%", "50% / 99% back")} value={S.t99 === null ? L("未恢复", "never") : `${nf(S.t50, 1)} / ${nf(S.t99, 1)}`} unit={S.t99 === null ? "" : " s"} tone={tone99}
          hint={S.t99 === null ? L(`15 分钟后只连回 ${pct(S.connected / S.C)}`, `only ${pct(S.connected / S.C)} back after 15 min`) : L("从故障发生算起", "from the moment of failure")} />
        <Kpi label={L("重连尝试峰值", "Peak reconnect attempts")} value={big(S.peak)} unit="/s" tone={S.peak > S.K * 3 ? "acc" : ""}
          hint={L(`幸存节点能接 ${big(S.K)}/秒`, `survivors accept ${big(S.K)}/s`)} />
        <Kpi label={L("白做的握手", "Wasted handshakes")} value={big(S.wasted)} tone={S.wasted > 0 ? "acc" : "ok"}
          hint={L("为已放弃的客户端做的 TLS 握手", "TLS work for clients that already gave up")} />
        <Kpi label={L("鉴权与握手能力", "Auth vs handshake capacity")} value={big(S.K)} unit="/s" tone={authBottleneck ? "warn" : "ok"}
          hint={authBottleneck ? L(`瓶颈是远程鉴权(CPU 能做 ${big(S.cpuCap)}/秒)`, `bottleneck is remote auth (CPU could do ${big(S.cpuCap)}/s)`) : L("瓶颈是 CPU 上的握手", "bottleneck is handshake CPU")} />
        <Kpi label={L("快速拒绝", "Fast refusals")} value={big(S.rejected)} tone={S.rejected > 0 ? "warn" : ""}
          hint={L("TLS 之前就关掉,很便宜", "closed before TLS — cheap")} />
        <Kpi label={L("每连接内存", "Memory per connection")} value={memKB} unit=" KB"
          hint={L(`平时单节点约 ${nf(needGB, 1)} GB / 可用 ${nf(usableGB, 1)} GB`, `≈${nf(needGB, 1)} GB a node / ${nf(usableGB, 1)} GB usable`)} />
        <Kpi label={L("故障转移后单节点", "Per node after failover")} value={nf(afterGB, 1)} unit=" GB" tone={cascade ? "acc" : "ok"}
          hint={cascade ? L("超过可用内存 → 级联宕机", "exceeds usable RAM → cascade") : L(`心跳 ${big(S.C / keepalive)}/秒/节点`, `${big(S.C / keepalive)} heartbeats/s per node`)} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("每秒重连尝试(对数轴)与幸存节点接受能力", "Reconnect attempts per second (log axis) against survivor capacity")}</Label>
          <LinePlot w={430} h={210} yMin={0} logY
            series={[
              { pts: attemptsWin.map((v) => Math.max(v, 1)), color: C_ACC },
              { pts: attemptsWin.map(() => S.K), color: C_MUT, dash: "4 3", width: 1.5 },
            ]}
            xTicks={[{ i: 0, l: "0s" }, { i: Math.floor((win - 1) / 2), l: `${Math.floor((win - 1) / 2)}s` }, { i: win - 1, l: `${win - 1}s` }]}
            xLabel={L("故障后秒数", "seconds after failure")} yLabel={L("次/秒", "per s")} fmtY={(v) => big(v)} />
          <Legend items={[{ color: C_ACC, label: L("重连尝试", "attempts") }, { color: C_MUT, label: L("接受能力", "capacity") }]} />
        </div>
        <div>
          <Label>{L("已重连设备占比", "Share of devices reconnected")}</Label>
          <LinePlot w={430} h={210} yMin={0} yMax={1}
            series={[{ pts: S.frac.slice(0, win), color: C_PRI }]}
            xTicks={[{ i: 0, l: "0s" }, { i: Math.floor((win - 1) / 2), l: `${Math.floor((win - 1) / 2)}s` }, { i: win - 1, l: `${win - 1}s` }]}
            xLabel={L("故障后秒数", "seconds after failure")} yLabel="%" fmtY={(v) => pct(v)} />
          <div className="pr-note">{S.t99 === null
            ? L("曲线停在半空:服务端一直在为已经超时离开的客户端做握手,真正连上的越来越少——这是「亚稳态故障」,负载降下来之前它不会自己好。",
              "The curve stalls mid-air: the server keeps handshaking for clients that already timed out and left, so fewer and fewer real connections complete — a metastable failure that does not heal until the load is taken away.")
            : L(`${nf(S.t99, 1)} 秒内 99% 的设备回来了。${S.wasted > 0 ? `其间有 ${big(S.wasted)} 次握手白做——那些 CPU 本来可以接住真正在等的设备。` : "没有一次握手是白做的。"}`,
              `99% of devices were back within ${nf(S.t99, 1)} s. ${S.wasted > 0 ? `Along the way ${big(S.wasted)} handshakes were wasted — CPU that could have served devices still waiting.` : "Not one handshake was wasted."}`)}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①" tone={authBottleneck ? "bad" : ""}>{authBottleneck
          ? L(`现在的瓶颈不是 Netty,是 CONNECT 鉴权:CPU 每秒能做 ${big(S.cpuCap)} 次握手,远程设备服务却只接 ${big(authQps)} 次。把鉴权切成「本地验签」(设备证书或 HMAC 令牌在接入节点进程内校验,不调任何远程服务),能力立刻变成 ${big(S.cpuCap)}/秒。`,
            `The bottleneck right now is not Netty but CONNECT authentication: CPU could handshake ${big(S.cpuCap)} a second, the remote device service accepts ${big(authQps)}. Switch to local signature verification (device certificate or HMAC token checked in-process, no remote call) and capacity becomes ${big(S.cpuCap)} a second.`)
          : L(`鉴权已经不依赖远程调用,能力由握手 CPU 决定:${big(S.K)}/秒。再往上走的办法是 TLS 会话复用(握手成本约三分之一)和 OpenSSL 替代 JDK SSLEngine(约一半)。`,
            `Authentication no longer needs a remote call, so handshake CPU sets the capacity: ${big(S.K)} a second. Beyond that, TLS session resumption cuts a handshake to about a third and OpenSSL instead of the JDK SSLEngine to about half.`)}</Note>
        <Note mark="②">{L(
          "准入控制把「昂贵的超时」换成「便宜的拒绝」:预计排队时间会超过客户端超时,就在 TLS 之前直接关掉连接,让客户端去退避。没有它,排不上号的客户端超时离开,服务端却还在为它们做握手——打开开关看「白做的握手」归零。拒绝要尽量早:CONNACK 在 TLS 握手之后才发得出去,所以最便宜的拒绝是握手之前直接关连接;真到了 CONNACK,MQTT 5 能用 0x89(服务器忙)或 0x9F(连接速率超限)告诉客户端原因,3.1.1 只有一个笼统的 0x03(服务不可用)。",
          "Admission control swaps expensive time-outs for cheap refusals: when the predicted wait would exceed the client's timeout, close the connection before TLS and let the client back off. Without it, clients that cannot be served time out and leave while the server still handshakes for them — flip the switch and watch 'wasted handshakes' drop to zero. Refuse as early as possible: a CONNACK can only be sent after the TLS handshake, so the cheapest refusal is closing the connection before it; once you are at CONNACK, MQTT 5 can say why with 0x89 (server busy) or 0x9F (connection rate exceeded), while 3.1.1 has only a generic 0x03 (server unavailable).")}</Note>
        <Note mark="③">{L(
          "切换故障类型:进程崩溃时所有设备在同一秒收到 RST,重连被完美同步;主机宕机时设备要靠保活超时才发现,自然被摊开;滚动发布由你决定摘除速率——同样是断掉这么多连接,峰值能差两个数量级。发布时永远按速率摘除,先从 Nacos 与负载均衡上摘流量。",
          "Switch the failure type: a crashed process sends every device an RST in the same second and synchronises the reconnect perfectly; a dead host is noticed only through keep-alive timeouts, which spreads it naturally; a rolling release lets you choose the drain rate. The same number of dropped connections, peaks two orders of magnitude apart — so always drain at a rate, and take the node out of Nacos and the load balancer first.")}</Note>
        <Note mark="④" tone="acc">{L(
          "把节点数调到 2、TLS 选 JDK、鉴权选本地验签:32 万台设备压向一台每秒只能握手 4800 次的节点,十五分钟都恢复不了——白做的握手吃掉了几乎全部 CPU。再打开准入控制,它就能爬出来。这就是为什么单节点连接上限要按爆炸半径定,而准入控制不是优化,是保险丝。",
          "Set nodes to 2, TLS to JDK, auth to local: 320,000 devices pile onto one node that can handshake 4,800 a second, and fifteen minutes later it still has not recovered — wasted handshakes eat almost all the CPU. Turn on admission control and it climbs out. That is why a per-node ceiling is set by blast radius, and why admission control is a fuse rather than an optimisation.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   GATE3 · pr30 — gateCmdLab: 10,000 exits through four levels
   ========================================================= */
// Every exit draws the same random numbers at every level, so the four levels
// are compared on identical traffic. Times are seconds after the payment.
function gateSim({ exits = 10000, pDup, pHalf, pOff, keepalive, level, seed = 7 }) {
  const r = rng(seed);
  let open3 = 0, stuck = 0, late = 0, dbl = 0, never = 0;
  const firsts = [];
  for (let i = 0; i < exits; i++) {
    const rtt = 0.08 * Math.exp(0.6 * gauss(r));
    const lift = 0.3 + 0.2 * r();
    const u = r();
    let state = u < pOff ? "off" : u < pOff + pHalf ? "half" : "ok";
    const dup = r() < pDup;
    const dupAt = 1 + 9 * r();
    const probe = r();
    const halfRe = r() * 1.5 * keepalive;
    const offRe = 30 + r() * 570;
    const redeliver = r();
    const codeAt = 10 + 10 * r();
    const redeliverAt = 5 + 60 * r();
    if (level >= 2 && state === "half" && probe < 0.9) state = "ok";      // probe on arrival
    const reconnectAt = state === "half" ? halfRe : state === "off" ? offRe : 0;
    const opens = [];
    if (level === 0) {
      if (state === "ok") opens.push(rtt + lift);
      if (dup && state === "ok") opens.push(dupAt + rtt + lift);
    } else if (level === 1) {
      const t1 = reconnectAt + rtt + lift;                                 // session redelivery on reconnect
      opens.push(t1);
      if (state === "ok" && redeliver < 0.003) opens.push(t1 + redeliverAt); // PUBACK lost → redelivered, no dedup
      if (dup) opens.push(Math.max(dupAt, reconnectAt) + rtt + lift);
    } else {
      const t1 = reconnectAt + rtt + lift;
      if (t1 <= 15) opens.push(t1);                                          // expired commands are discarded
      else if (level === 3) opens.push(codeAt);                              // offline release code
    }
    const first = opens.length ? Math.min(...opens) : Infinity;
    if (first <= 3) open3++;
    if (first > 30) stuck++;
    if (first > 30 && first < Infinity) late++;
    if (first === Infinity) never++;
    if (opens.length >= 2) dbl++;
    firsts.push(Math.min(first, 120));
  }
  return { exits, open3, stuck, late, never, dbl, p99: pctlOf(firsts, 0.99) };
}

const GATE_LEVELS = [
  { v: "0", zh: "L0 · QoS 0 裸发", en: "L0 · QoS 0, fire and forget" },
  { v: "1", zh: "L1 · QoS 1 + 持久会话", en: "L1 · QoS 1 + persistent session" },
  { v: "2", zh: "L2 · +回执/过期/幂等/探活", en: "L2 · + ack/expiry/idempotency/probe" },
  { v: "3", zh: "L3 · +离线放行码", en: "L3 · + offline release code" },
];

function gateFlow(level, kase, L) {
  const pay = L("支付成功", "paid");
  if (kase === "ok") {
    if (level === 0) return [
      { from: 0, to: 1, label: pay, tone: "p" },
      { from: 1, to: 2, label: "open", tone: "p" },
      { from: 2, to: 3, label: "PUBLISH QoS 0", tone: "p" },
      { from: 3, to: 3, label: L("抬杆", "lift"), tone: "ok" },
    ];
    if (level === 1) return [
      { from: 0, to: 1, label: pay, tone: "p" },
      { from: 1, to: 2, label: "open", tone: "p" },
      { from: 2, to: 3, label: "PUBLISH QoS 1", tone: "p" },
      { from: 3, to: 2, label: "PUBACK", tone: "a" },
      { from: 3, to: 3, label: L("抬杆", "lift"), tone: "ok" },
    ];
    return [
      { from: 0, to: 1, label: L("支付成功 → 主动查单", "paid → query order"), tone: "p" },
      { from: 1, to: 2, label: "cmd c81 exp+15s", tone: "p" },
      { from: 2, to: 3, label: "PUBLISH QoS 1", tone: "p" },
      { from: 3, to: 2, label: "PUBACK", tone: "a" },
      { from: 3, to: 3, label: L("查重 → 抬杆", "dedup → lift"), tone: "ok" },
      { from: 3, to: 1, label: "up/ack c81 OPENED", tone: "ok" },
      { from: 1, to: 0, label: L("SSE:已抬杆", "SSE: lifted"), tone: "ok" },
    ];
  }
  if (kase === "dup") {
    if (level <= 1) return [
      { from: 0, to: 1, label: "notify #1", tone: "p" },
      { from: 1, to: 2, label: "open", tone: "p" },
      { from: 2, to: 3, label: "PUBLISH", tone: "p" },
      { from: 3, to: 3, label: L("抬杆", "lift"), tone: "ok" },
      { from: 0, to: 1, label: L("notify #2(渠道重试)", "notify #2 (channel retry)"), tone: "a" },
      { from: 1, to: 2, label: L("又一条 open", "another open"), tone: "bad" },
      { from: 2, to: 3, label: "PUBLISH", tone: "bad" },
      { from: 3, to: 3, label: L("再次抬杆 → 后车跟出", "lifts again → tailgater"), tone: "bad" },
    ];
    return [
      { from: 0, to: 1, label: "notify #1", tone: "p" },
      { from: 1, to: 1, label: "UPDATE…WHERE UNPAID → 1", tone: "p" },
      { from: 1, to: 2, label: "cmd c81", tone: "p" },
      { from: 2, to: 3, label: "PUBLISH", tone: "p" },
      { from: 3, to: 3, label: L("抬杆", "lift"), tone: "ok" },
      { from: 0, to: 1, label: "notify #2", tone: "a" },
      { from: 1, to: 1, label: L("0 行 → 只回 SUCCESS", "0 rows → reply SUCCESS"), tone: "ok" },
    ];
  }
  if (kase === "half") {
    if (level === 0) return [
      { from: 0, to: 1, label: pay, tone: "p" },
      { from: 1, to: 2, label: "open", tone: "p" },
      { from: 2, to: 3, label: L("PUBLISH → 死 socket", "PUBLISH → dead socket"), tone: "bad", dashed: true },
      { from: 3, to: 3, label: L("什么也没发生", "nothing happens"), tone: "bad" },
      { from: 0, to: 1, label: L("车主呼叫值班员", "driver calls attendant"), tone: "bad" },
    ];
    if (level === 1) return [
      { from: 0, to: 1, label: pay, tone: "p" },
      { from: 1, to: 2, label: "open", tone: "p" },
      { from: 2, to: 3, label: L("PUBLISH → 死 socket", "PUBLISH → dead socket"), tone: "bad", dashed: true },
      { from: 3, to: 2, label: L("几十秒后发现并重连", "reconnects tens of s later"), tone: "a" },
      { from: 2, to: 3, label: L("会话补发 PUBLISH", "session redelivery"), tone: "a" },
      { from: 3, to: 3, label: L("迟到抬杆 → 危险", "late lift → danger"), tone: "bad" },
    ];
    return [
      { from: 3, to: 2, label: L("车到出口:PINGREQ 探活", "car arrives: PINGREQ probe"), tone: "a" },
      { from: 3, to: 2, label: L("无 PINGRESP → 立刻重连", "no PINGRESP → reconnect now"), tone: "a" },
      { from: 0, to: 1, label: pay, tone: "p" },
      { from: 1, to: 2, label: "cmd c81 exp+15s", tone: "p" },
      { from: 2, to: 3, label: "PUBLISH QoS 1", tone: "p" },
      { from: 3, to: 1, label: "up/ack c81 OPENED", tone: "ok" },
    ];
  }
  // device offline
  if (level === 0) return [
    { from: 0, to: 1, label: pay, tone: "p" },
    { from: 1, to: 1, label: L("路由表里没有这台设备", "no route for the device"), tone: "bad" },
    { from: 1, to: 0, label: L("……页面一直转圈", "…page spins forever"), tone: "bad", dashed: true },
  ];
  if (level === 1) return [
    { from: 0, to: 1, label: pay, tone: "p" },
    { from: 1, to: 1, label: L("存进会话队列", "queued in the session"), tone: "a" },
    { from: 3, to: 2, label: L("5 分钟后恢复连接", "back online 5 min later"), tone: "a" },
    { from: 2, to: 3, label: L("补发 → 迟到抬杆", "redelivered → late lift"), tone: "bad" },
  ];
  if (level === 2) return [
    { from: 0, to: 1, label: pay, tone: "p" },
    { from: 1, to: 1, label: L("路由缺失,5 秒无回执", "no route, no ack in 5 s"), tone: "a" },
    { from: 1, to: 0, label: L("求助页:请联系值班员", "help page: call attendant"), tone: "a" },
    { from: 1, to: 1, label: L("指令 15 秒后过期丢弃", "command expires at 15 s"), tone: "ok" },
  ];
  return [
    { from: 0, to: 1, label: pay, tone: "p" },
    { from: 1, to: 0, label: L("签名放行码(车道+订单+过期)", "signed code (lane+order+expiry)"), tone: "a" },
    { from: 0, to: 3, label: L("车主对扫码器出示", "driver shows it to scanner"), tone: "ok" },
    { from: 3, to: 3, label: L("本地验签 → 抬杆", "verify locally → lift"), tone: "ok" },
  ];
}

const GateCmdLabViz = () => {
  const L = useL();
  const [level, setLevel] = React.useState("0");
  const [pDup, setPDup] = React.useState(0.05);
  const [pHalf, setPHalf] = React.useState(0.02);
  const [pOff, setPOff] = React.useState(0.005);
  const [keepalive, setKeepalive] = React.useState(60);
  const [kase, setKase] = React.useState("half");

  const all = React.useMemo(() => [0, 1, 2, 3].map((lv) => gateSim({ pDup, pHalf, pOff, keepalive, level: lv })),
    [pDup, pHalf, pOff, keepalive]);
  const lv = parseInt(level, 10);
  const R = all[lv];
  const flow = gateFlow(lv, kase, L);

  return (
    <div>
      <VizHead idx="GATE3" title={L("指令台:一万次出场,四个可靠性级别", "Command bench: ten thousand exits, four levels of reliability")} />
      <div className="viz-ctrl">
        <label><span>{L("可靠性级别", "Reliability level")}</span>
          <Seg value={level} onChange={setLevel} options={GATE_LEVELS.map((g) => ({ v: g.v, l: L(g.zh, g.en) }))} /></label>
        <Slider label={L("支付回调重复", "Duplicate payment callbacks")} min={0} max={0.2} step={0.005} value={pDup} onChange={setPDup} fmt={(v) => pct1(v)} />
        <Slider label={L("下发时连接半开", "Half-open at command time")} min={0} max={0.1} step={0.005} value={pHalf} onChange={setPHalf} fmt={(v) => pct1(v)} />
        <Slider label={L("设备离线", "Device offline")} min={0} max={0.05} step={0.001} value={pOff} onChange={setPOff} fmt={(v) => pct1(v)} />
        <Slider label={L("设备保活间隔", "Device keep-alive")} min={10} max={300} step={10} value={keepalive} onChange={setKeepalive} unit=" s" />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("3 秒内抬杆", "Lifted within 3 s")} value={pct2(R.open3 / R.exits)} tone={R.open3 / R.exits > 0.99 ? "ok" : "warn"}
          hint={L(`${big(R.exits)} 次出场`, `${big(R.exits)} exits`)} />
        <Kpi label={L("被卡住超过 30 秒", "Stranded over 30 s")} value={R.stuck} unit={L(" 辆", " cars")} tone={R.stuck ? "acc" : "ok"}
          hint={L("需要值班员介入", "the attendant is needed")} />
        <Kpi label={L("迟到开闸", "Late openings")} value={R.late} tone={R.late ? "acc" : "ok"}
          hint={L("车主已离开后杆才抬起", "barrier lifts after the driver gave up")} />
        <Kpi label={L("重复开闸", "Double openings")} value={R.dbl} tone={R.dbl ? "acc" : "ok"}
          hint={L("一次付款开两次闸 → 跟车逃费", "one payment, two openings → tailgating")} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("同一批出场,四个级别并排", "The same exits at all four levels")}</Label>
          <table className="pr-table" style={{ marginTop: 6 }}>
            <thead>
              <tr>
                <th>{L("级别", "level")}</th>
                <th>{L("3 秒抬杆", "≤3 s")}</th>
                <th>{L("卡住", "stranded")}</th>
                <th>{L("迟到", "late")}</th>
                <th>{L("重复", "double")}</th>
                <th>P99 s</th>
              </tr>
            </thead>
            <tbody>
              {all.map((x, i) => (
                <tr key={i} className={i === lv ? "hl" : ""} style={{ cursor: "pointer" }} onClick={() => setLevel(String(i))}>
                  <td style={{ textAlign: "left" }}>L{i}</td>
                  <td>{pct1(x.open3 / x.exits)}</td>
                  <td className={x.stuck ? "neg" : "pos"}>{x.stuck}</td>
                  <td className={x.late ? "neg" : "pos"}>{x.late}</td>
                  <td className={x.dbl ? "neg" : "pos"}>{x.dbl}</td>
                  <td>{x.p99 >= 120 ? "≥120" : nf(x.p99, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pr-note">{L(
            "每一行用的是完全相同的一万次随机出场(同一个种子),差别只来自协议与业务设计。P99 等待把从未抬杆的车记为 120 秒。",
            "Every row uses the identical ten thousand random exits (one seed); the differences come only from protocol and business design. P99 wait counts a barrier that never lifts as 120 s.")}</div>
        </div>
        <div>
          <Label>{L("看一次出场", "Follow one exit")}</Label>
          <Seg value={kase} onChange={setKase} options={[
            { v: "ok", l: L("正常", "normal") }, { v: "dup", l: L("重复回调", "duplicate callback") },
            { v: "half", l: L("半开连接", "half-open") }, { v: "off", l: L("设备离线", "offline") },
          ]} />
          <div style={{ marginTop: 8 }}>
            <SeqDiagram w={440} rowH={30} actors={[L("H5·支付", "H5 · pay"), L("平台", "platform"), "Netty", L("道闸", "gate")]} msgs={flow} />
          </div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①" tone={lv === 0 ? "bad" : ""}>{L(
          `L0 → L1:QoS 1 让丢失的指令在重连后补发,于是「永远不抬杆」变成了「迟到抬杆」——${all[1].late} 辆车在车主叫来值班员之后杆才自己抬起来,这比不抬更危险,因为后面那辆车正好跟出去。QoS 1 解决的是传输,不是业务。`,
          `L0 → L1: QoS 1 redelivers a lost command after reconnection, so 'never lifts' becomes 'lifts late' — ${all[1].late} barriers rise on their own after the driver has fetched the attendant, which is worse than not lifting, because the car behind drives straight out. QoS 1 fixes transport, not business.`)}</Note>
        <Note mark="②">{L(
          `L1 → L2:重复开闸从 ${all[1].dbl} 次变成 ${all[2].dbl}(订单条件更新 + 设备按指令 ID 去重),迟到开闸从 ${all[1].late} 变成 ${all[2].late}(指令带 15 秒过期,过期宁可丢弃),而 3 秒抬杆率从 ${pct1(all[1].open3 / all[1].exits)} 升到 ${pct1(all[2].open3 / all[2].exits)}——主要来自「车到出口先探活」:车牌相机看到车就发一次 PINGREQ,大部分半开连接在车主付款之前就被修好了。`,
          `L1 → L2: double openings go from ${all[1].dbl} to ${all[2].dbl} (conditional order update + device de-duplication by command id), late openings from ${all[1].late} to ${all[2].late} (a 15-second expiry — better discarded than late), and the three-second rate climbs from ${pct1(all[1].open3 / all[1].exits)} to ${pct1(all[2].open3 / all[2].exits)}, mostly from probing on arrival: when the camera sees a car the device sends a PINGREQ, and most half-open links are repaired before the driver has paid.`)}</Note>
        <Note mark="③" tone="acc">{L(
          `L2 → L3:剩下的 ${all[2].stuck} 辆是设备真的离线或者重连不及时的车。离线放行码是一条完全独立的第二通道——车主手机有网就行,车道扫码器本地验签(车道、订单、过期时间用每车道密钥做 HMAC),于是被卡住的车变成 ${all[3].stuck} 辆。把「设备离线」拖到 5%,看 L2 与 L3 的差距怎么拉开。`,
          `L2 → L3: the remaining ${all[2].stuck} are cars whose device really is offline or reconnected too slowly. The offline release code is an entirely independent second path — it only needs the driver's phone to have signal, and the lane scanner verifies it locally (lane, order and expiry, HMAC under a per-lane key), so stranded cars fall to ${all[3].stuck}. Drag 'device offline' to 5% and watch the gap between L2 and L3 widen.`)}</Note>
      </div>
    </div>
  );
};

Object.assign(VIZ, {
  parkCapLab: ParkCapLabViz,
  nettyLab: NettyLabViz,
  gateCmdLab: GateCmdLabViz,
});
