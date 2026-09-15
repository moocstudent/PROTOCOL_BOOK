/* =========================================================
   viz7.jsx — benches for Project III, the smart-warehouse
   IoT system (WH1–WH3 · pr34–pr36)
   ---------------------------------------------------------
   Shared helpers from viz.jsx, `pctlOf` from viz5.jsx; the
   benches register into the VIZ object from viz4.jsx, so this
   file loads after viz6.jsx. Every simulation is a seeded,
   plain function above its component.
   ========================================================= */

/* =========================================================
   WH1 · pr34 — whLoopLab: where does each control loop close?
   ========================================================= */
const WH_FUNCS = [
  { k: "safety", zh: "AMR 急停与避障", en: "AMR emergency stop", deadline: 50, places: ["device"] },
  { k: "traffic", zh: "AMR 交通管制(VDA 5050)", en: "AMR traffic control (VDA 5050)", deadline: 500, places: ["edge", "cloud"], ops: true },
  { k: "divert", zh: "分拣格口决策", en: "Sortation divert", deadline: 150, places: ["plc", "edge", "cloud"], ops: true },
  { k: "dock", zh: "月台 RFID 核验", en: "Dock-door RFID check", deadline: 2000, places: ["edge", "cloud"], ops: true },
  { k: "cold", zh: "冷库超温告警", en: "Cold-room alarm", deadline: 60000, places: ["edge", "cloud"], alarm: true },
  { k: "wave", zh: "波次与任务下发", en: "Wave & task release", deadline: 60000, places: ["edge", "cloud"], ops: true },
  { k: "telemetry", zh: "遥测历史与看板", en: "Telemetry & dashboards", deadline: 900000, places: ["edge", "cloud"] },
];
const WH_PLACE_NAMES = {
  device: { zh: "车载", en: "on-board" }, plc: { zh: "PLC", en: "PLC" },
  edge: { zh: "边缘", en: "edge" }, cloud: { zh: "云", en: "cloud" },
};
const WH_PRESETS = {
  cloud: { safety: "device", traffic: "cloud", divert: "cloud", dock: "cloud", cold: "cloud", wave: "cloud", telemetry: "cloud" },
  edge: { safety: "device", traffic: "edge", divert: "plc", dock: "edge", cold: "edge", wave: "edge", telemetry: "edge" },
};
const whLN = (m, q) => ({ m, s: Math.log(q / m) / 2.326 });   // lognormal leg from median and P99

// Each loop's latency is sampled leg by leg and summed, so its P99 is the P99
// of the sum rather than a sum of P99s. Every leg of every loop draws from its
// own random stream: a leg takes the same values wherever its loop is placed,
// so moving a loop to the cloud only ever adds legs, and moving one loop never
// reshuffles another. Outage minutes come from monthly WAN availability;
// uplink from what each placement has to ship off site.
const WH_LEGS = {                                                        // [median ms, P99 ms or the option that sets it]
  wifi: [12, "wifiP99"], lan: [1, 5], wan: [25, "wanP99"],
  onboard: [3, 10], trafEdge: [8, 30], trafCloud: [15, 60],
  lookEdge: [3, 15], lookCloud: [15, 60], llrp: [150, 400], dockEdge: [20, 80], dockCloud: [30, 120],
  lora: [1500, 4000], lns: [200, 800], alarm: [20, 100], waveProc: [500, 3000], tele: [2000, 30000],
};
function loopPlan(o) {
  let S = null;                                                          // this loop's streams, set per row below
  const draw = (k) => S[k].m * Math.exp(S[k].s * gauss(S[k].r));
  const U = (hi) => S.scan() * hi;
  const path = {
    safety: { device: () => draw("onboard") },
    traffic: {
      edge: () => draw("wifi") + draw("trafEdge") + draw("wifi"),
      cloud: () => draw("wifi") + draw("lan") + draw("wan") + draw("trafCloud") + draw("wan") + draw("lan") + draw("wifi"),
    },
    divert: {
      plc: () => U(10),                                                    // one PLC scan cycle
      edge: () => U(20) + draw("lan") + draw("lookEdge") + draw("lan"),    // OPC UA sampling + LAN + local sort plan
      cloud: () => U(20) + draw("lan") + draw("wan") + draw("lookCloud") + draw("wan") + draw("lan"),
    },
    dock: {
      edge: () => draw("llrp") + draw("lan") + draw("dockEdge"),
      cloud: () => draw("llrp") + draw("lan") + draw("wan") + draw("dockCloud") + draw("wan"),
    },
    cold: {
      edge: () => draw("lora") + draw("lns") + draw("alarm"),
      cloud: () => draw("lora") + draw("lns") + draw("wan") + draw("alarm") + draw("wan"),
    },
    wave: { edge: () => draw("waveProc"), cloud: () => draw("wan") + draw("waveProc") + draw("wan") },
    telemetry: { edge: () => draw("tele"), cloud: () => draw("wan") + draw("tele") },
  };
  const kbps = {
    safety: { device: 0 },
    traffic: { edge: o.amrs * 0.1 * 0.5 * 8, cloud: o.amrs * 1 * 2 * 8 },          // summaries vs every 2 KB state at 1 Hz
    divert: { plc: 1, edge: 1, cloud: (12000 / 3600) * 0.4 * 8 },
    dock: { edge: 24 * 0.6 * 0.2 * 8, cloud: 24 * 30 * 0.12 * 8 },                  // de-duplicated events vs raw tag reads
    cold: { edge: 0.5, cloud: 0.5 },
    wave: { edge: 2, cloud: 2 },
    telemetry: { edge: 4000 * (73 / 3600) * 0.07 * 8, cloud: 4000 * 1 * 0.07 * 8 },  // report by exception vs 1 Hz polling
  };
  const downMin = (1 - o.avail) * 43200;
  const events = downMin / o.eventMin;
  let met = 0, uplink = 0, anyOpsCloud = false;
  const rows = WH_FUNCS.map((f, fi) => {
    const place = o.place[f.k];
    S = { scan: rng((fi + 1) * 2654435761) };
    Object.entries(WH_LEGS).forEach(([k, [m, q]], li) => {
      S[k] = { ...whLN(m, typeof q === "string" ? o[q] : q), r: rng((fi * 31 + li + 1) * 2246822519) };
    });
    const xs = [];
    for (let i = 0; i < 4000; i++) xs.push(path[f.k][place]());
    const p99 = pctlOf(xs, 0.99);
    const ok = p99 <= f.deadline;
    if (ok) met++;
    uplink += kbps[f.k][place];
    if (f.ops && place === "cloud") anyOpsCloud = true;
    return { ...f, place, p99, ok, kbps: kbps[f.k][place] };
  });
  // the edge work queue pre-fetches two hours of tasks from the cloud WMS
  const waveEdgeStop = o.place.wave === "edge" ? events * Math.max(0, o.eventMin - 120) : 0;
  const opsStop = anyOpsCloud ? downMin : waveEdgeStop;
  const alarmBlind = o.place.cold === "cloud" ? downMin : 0;
  return { rows, met, uplink, opsStop, alarmBlind, downMin, events };
}
const whMs = (ms) => (ms >= 60000 ? `${nf(ms / 60000, 1)} min` : ms >= 1000 ? `${nf(ms / 1000, 1)} s` : `${nf(ms, 0)} ms`);
const whKbps = (k) => (k >= 1000 ? `${nf(k / 1000, 1)} Mbps` : `${nf(k, k < 10 ? 1 : 0)} kbps`);

const WhLoopLabViz = () => {
  const L = useL();
  const [place, setPlace] = React.useState(WH_PRESETS.cloud);
  const [amrs, setAmrs] = React.useState(300);
  const [wifiP99, setWifiP99] = React.useState(80);
  const [wanP99, setWanP99] = React.useState(120);
  const [availPct, setAvailPct] = React.useState(99.5);
  const [eventMin, setEventMin] = React.useState(60);

  const base = { amrs, wifiP99, wanP99, avail: availPct / 100, eventMin };
  const P = React.useMemo(() => loopPlan({ ...base, place }), [place, amrs, wifiP99, wanP99, availPct, eventMin]);
  const presets = React.useMemo(() => ({ cloud: loopPlan({ ...base, place: WH_PRESETS.cloud }), edge: loopPlan({ ...base, place: WH_PRESETS.edge }) }),
    [amrs, wifiP99, wanP99, availPct, eventMin]);
  const setOne = (k, v) => setPlace((p) => ({ ...p, [k]: v }));
  const divertCloud = presets.cloud.rows.find((x) => x.k === "divert");

  const outage = (row) => {
    if (row.place === "device" || row.place === "plc") return [L("照常运行", "keeps running"), "pos"];
    if (row.place === "edge") {
      if (row.k === "wave") return eventMin > 120 ? [L(`队列 2 小时后停`, `stops after the 2 h queue`), "neg"] : [L("靠 2 小时本地队列", "rides on a 2 h queue"), "pos"];
      if (row.k === "telemetry") return [L("本地缓存,事后补传", "buffered, sent later"), "pos"];
      return [L("照常运行", "keeps running"), "pos"];
    }
    if (row.ops) return [L("停摆", "stops"), "neg"];
    if (row.alarm) return [L("告警失明", "alarms blind"), "neg"];
    return [L("断档丢数据", "gap, data lost"), "neg"];
  };

  return (
    <div>
      <VizHead idx="WH1" title={L("回路台:每个控制回路该在哪里闭环", "Loop bench: where each control loop should close")} />
      <div className="viz-ctrl">
        <Slider label={L("AMR 数量", "AMRs")} min={100} max={600} step={50} value={amrs} onChange={setAmrs} />
        <Slider label={L("Wi-Fi 单程 P99", "Wi-Fi one-way P99")} min={20} max={300} step={10} value={wifiP99} onChange={setWifiP99} unit=" ms" />
        <Slider label={L("广域网单程 P99", "WAN one-way P99")} min={40} max={400} step={10} value={wanP99} onChange={setWanP99} unit=" ms" />
        <Slider label={L("广域网月可用性", "WAN monthly availability")} min={99} max={99.99} step={0.01} value={availPct} onChange={setAvailPct} fmt={(v) => `${v.toFixed(2)}%`} />
        <Slider label={L("单次断网时长", "One outage lasts")} min={15} max={480} step={15} value={eventMin} onChange={setEventMin} unit={L(" 分钟", " min")} />
      </div>
      <div className="pr-btnrow">
        <button className="btn pr-minibtn" onClick={() => setPlace(WH_PRESETS.cloud)}>{L("预设:云优先", "Preset: cloud first")}</button>
        <button className="btn pr-minibtn" onClick={() => setPlace(WH_PRESETS.edge)}>{L("预设:边缘优先", "Preset: edge first")}</button>
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("满足时限的回路", "Loops meeting their deadline")} value={`${P.met} / ${WH_FUNCS.length}`} tone={P.met === WH_FUNCS.length ? "ok" : "acc"}
          hint={L("按 P99 判断", "judged at P99")} />
        <Kpi label={L("作业停摆", "Operations stopped")} value={nf(P.opsStop, 0)} unit={L(" 分钟/月", " min/month")} tone={P.opsStop > 0 ? "acc" : "ok"}
          hint={L(`广域网每月断 ${nf(P.downMin, 0)} 分钟,约 ${nf(P.events, 1)} 次`, `WAN down ${nf(P.downMin, 0)} min a month, ~${nf(P.events, 1)} outages`)} />
        <Kpi label={L("告警失明", "Alarms blind")} value={nf(P.alarmBlind, 0)} unit={L(" 分钟/月", " min/month")} tone={P.alarmBlind > 0 ? "acc" : "ok"}
          hint={L("冷库超温没人知道", "cold-room excursions nobody sees")} />
        <Kpi label={L("上行带宽", "Uplink")} value={whKbps(P.uplink)} tone={P.uplink > 2000 ? "warn" : "ok"}
          hint={L(`云优先 ${whKbps(presets.cloud.uplink)} · 边缘优先 ${whKbps(presets.edge.uplink)}`, `cloud first ${whKbps(presets.cloud.uplink)} · edge first ${whKbps(presets.edge.uplink)}`)} />
      </div>

      <div style={{ marginTop: 14, overflowX: "auto" }}>
        <table className="pr-table" style={{ minWidth: 640 }}>
          <thead>
            <tr>
              <th>{L("回路", "loop")}</th><th>{L("时限", "deadline")}</th><th>{L("在哪里闭环", "closes on")}</th>
              <th>P99</th><th>{L("断网时", "during an outage")}</th><th>{L("上行", "uplink")}</th>
            </tr>
          </thead>
          <tbody>
            {P.rows.map((row) => {
              const [oText, oCls] = outage(row);
              return (
                <tr key={row.k} className={!row.ok || oCls === "neg" ? "hl" : ""}>
                  <td style={{ textAlign: "left" }}>{L(row.zh, row.en)}</td>
                  <td>{whMs(row.deadline)}</td>
                  <td>
                    <Seg value={row.place} onChange={(v) => setOne(row.k, v)}
                      options={row.places.map((v) => ({ v, l: L(WH_PLACE_NAMES[v].zh, WH_PLACE_NAMES[v].en) }))} />
                  </td>
                  <td className={row.ok ? "pos" : "neg"}>{whMs(row.p99)}</td>
                  <td className={oCls}>{oText}</td>
                  <td>{whKbps(row.kbps)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①" tone={place.divert === "cloud" ? "bad" : ""}>{L(
          `分拣格口放在云上,P99 是 ${whMs(divertCloud.p99)}——包裹在到达分拣口之前就要知道去哪,预算只有 150 ms,两次广域网往返就把它吃光了。放到边缘只剩几十毫秒;把分拣表下发到 PLC,一个扫描周期就能决定,而且断网也照常分拣。`,
          `With the divert in the cloud, its P99 is ${whMs(divertCloud.p99)} — the parcel must know its chute before it reaches the diverter, a 150 ms budget that two WAN round trips use up. On the edge it drops to tens of milliseconds; with the sort plan downloaded to the PLC the decision takes one scan cycle and survives an outage.`)}</Note>
        <Note mark="②">{L(
          `时延不是全部。交通管制、月台核验放在云上 P99 其实都在时限以内,但广域网 ${availPct.toFixed(2)}% 的可用性等于每月 ${nf(P.downMin, 0)} 分钟断网——只要有一个作业回路在云上,整座仓库就跟着停这么久。点「边缘优先」,停摆变成 ${nf(presets.edge.opsStop, 0)} 分钟。`,
          `Latency is not the whole story. Traffic control and dock checks meet their deadlines from the cloud, but ${availPct.toFixed(2)}% availability is ${nf(P.downMin, 0)} minutes a month without the WAN — and as long as one operational loop lives in the cloud, the whole building stops that long. Press 'edge first' and stoppage becomes ${nf(presets.edge.opsStop, 0)} minutes.`)}</Note>
        <Note mark="③">{L(
          "边缘自治也有预算。波次放在边缘时,本地工作队列只预取 2 小时的任务:把单次断网拉到 180 分钟,即使全部边缘优先,每次断网的最后一个小时也没有新任务可做。队列该预取多久,取决于你愿意为多长的断网付存储与数据陈旧的代价。",
          "Edge autonomy has a budget too. With waves on the edge, the local work queue pre-fetches only two hours of tasks: stretch a single outage to 180 minutes and, even fully edge-first, the last hour of each outage has no new work. How far ahead to fetch depends on how long an outage you will pay for in storage and staleness.")}</Note>
        <Note mark="④" tone="acc">{L(
          `上行带宽:云优先 ${whKbps(presets.cloud.uplink)},边缘优先 ${whKbps(presets.edge.uplink)}。大头是 ${amrs} 台 AMR 每秒一条的 state 和每秒轮询一次的 4,000 个数据点——在边缘闭环、只上送汇总和按变化上报的数据,带宽能降两个数量级,WH3 讲后者怎么做。`,
          `Uplink: ${whKbps(presets.cloud.uplink)} cloud-first against ${whKbps(presets.edge.uplink)} edge-first. The bulk is ${amrs} AMRs sending a state message every second and 4,000 data points polled once a second — close the loops on the edge, ship summaries and report-by-exception data, and bandwidth falls by two orders of magnitude; WH3 shows how to do the latter.`)}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   WH2 · pr35 — vdaLab: released base vs Wi-Fi vs reservations
   ========================================================= */
// One AMR drives a long route node by node (1 s an edge). Node k may be entered
// only once the fleet manager has released it; it releases node k after a state
// message shows the AMR at node k−H, then sends an order update back. Both legs
// cross Wi-Fi: lognormal delay, TCP retransmission (+0.3 s) with probability p,
// and a roaming blackout of b seconds every 20 s. If node k is reserved by
// another AMR (probability grows with fleet × base length) the release waits
// for it to clear. A release later than the arrival at node k−1 means a stop.
function vdaSim({ F, H, rate, p, blackout, eventState, steps = 3000, seed = 9 }) {
  const r = rng(seed);
  const Te = 1.0, penalty = 2.0, roam = 20, kappa = 0.25, lane = 2400;
  const q = Math.min(0.85, (kappa * F * (H + 1)) / lane);
  const w = ((H + 3) / 2) * Te;
  const phiRoam = r() * roam, phiState = r() / rate;
  const leg = (t) => {
    let d = 0.01 * Math.exp(0.5 * gauss(r));
    const m = (((t - phiRoam) % roam) + roam) % roam;
    if (m < blackout) d += blackout - m;
    if (r() < p) d += 0.3;
    return d;
  };
  const a = new Float64Array(steps + 1);
  let stops = 0, commStops = 0, confStops = 0, lostComm = 0, lostConf = 0;
  for (let k = 1; k <= steps; k++) {
    const tp = a[Math.max(0, k - H)];
    let s;
    if (eventState) s = tp;
    else { const per = 1 / rate; s = phiState + Math.ceil((tp - phiState) / per - 1e-12) * per; }
    const decided = s + leg(s) + 0.02;
    const commR = decided + leg(decided);
    let R = commR;
    const confl = r() < q;
    const waitDraw = -Math.log(Math.max(1e-9, r())) * w;
    if (confl) R += waitDraw;
    const need = a[k - 1];
    if (R <= need) a[k] = need + Te;
    else {
      a[k] = R + Te + penalty; stops++;
      if (commR > need) { commStops++; lostComm += R - need + penalty; } else { confStops++; lostConf += R - need + penalty; }
    }
  }
  const T = a[steps];
  const nodeTime = T / steps;
  const tasksPerAmr = 3600 / (60 * nodeTime + 20);      // a task = 60 nodes of driving + 20 s at the station
  return {
    H, q, w, eff: (steps * Te) / T, stopsPerHour: stops / (T / 3600), commStops, confStops,
    lostComm: lostComm / steps, lostConf: lostConf / steps, nodeTime, tasksPerAmr, fleetTasks: F * tasksPerAmr,
  };
}

const VdaLabViz = () => {
  const L = useL();
  const [F, setF] = React.useState(300);
  const [H, setH] = React.useState(2);
  const [rate, setRate] = React.useState("1");
  const [eventState, setEventState] = React.useState(false);
  const [p, setP] = React.useState(0.02);
  const [blackout, setBlackout] = React.useState(1.0);

  const hz = parseFloat(rate);
  const curve = React.useMemo(() => Array.from({ length: 12 }, (_, i) => vdaSim({ F, H: i + 1, rate: hz, p, blackout, eventState })),
    [F, hz, p, blackout, eventState]);
  const S = curve[H - 1];
  const best = curve.reduce((b, x) => (x.fleetTasks > b.fleetTasks ? x : b), curve[0]);
  const ideal = F * (3600 / (60 + 20));
  const statesPerSec = F * hz + (eventState ? F / S.nodeTime : 0);
  const updatesPerSec = F / S.nodeTime;
  const brokerKbps = (statesPerSec * 1.8 + updatesPerSec * 1.2) * 8;
  const lostMax = Math.max(S.lostComm, S.lostConf, 0.05);
  const chips = Array.from({ length: H + 5 }, (_, i) => i);

  return (
    <div>
      <VizHead idx="WH2" title={L("调度台:放多长的 base,才不停车也不堵路口", "Dispatch bench: how long a base stops neither the robot nor the intersection")} />
      <div className="viz-ctrl">
        <Slider label={L("车队规模", "Fleet size")} min={50} max={600} step={25} value={F} onChange={setF} unit={L(" 台", " AMRs")} />
        <Slider label={L("放行 base 长度", "Released base length")} min={1} max={12} value={H} onChange={setH} unit={L(" 个节点", " nodes")} />
        <label><span>{L("state 上报频率", "State rate")}</span>
          <Seg value={rate} onChange={setRate} options={[{ v: "0.5", l: "0.5 Hz" }, { v: "1", l: "1 Hz" }, { v: "2", l: "2 Hz" }, { v: "5", l: "5 Hz" }]} /></label>
        <Toggle label={L("到达节点即时上报 state", "State on reaching a node")} value={eventState} onChange={setEventState} />
        <Slider label={L("Wi-Fi 重传概率", "Wi-Fi retransmission")} min={0} max={0.1} step={0.005} value={p} onChange={setP} fmt={(v) => `${(v * 100).toFixed(1)}%`} />
        <Slider label={L("漫游中断时长", "Roaming blackout")} min={0} max={3} step={0.05} value={blackout} onChange={setBlackout} unit=" s" fmt={(v) => v.toFixed(2)} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("车队任务/小时", "Fleet tasks per hour")} value={big(S.fleetTasks)} tone={S.fleetTasks >= best.fleetTasks * 0.98 ? "ok" : "warn"}
          hint={L(`理想 ${big(ideal)} · 效率 ${pct1(S.eff)}`, `ideal ${big(ideal)} · efficiency ${pct1(S.eff)}`)} />
        <Kpi label={L("每车每小时停车", "Stops per AMR-hour")} value={nf(S.stopsPerHour, 0)} tone={S.stopsPerHour > 250 ? "acc" : S.stopsPerHour > 150 ? "warn" : "ok"}
          hint={L(`通信 ${S.commStops} 次 · 预约 ${S.confStops} 次(每 3,000 节点)`, `comms ${S.commStops} · reservations ${S.confStops} (per 3,000 nodes)`)} />
        <Kpi label={L("当前设置下最优 base", "Best base at these settings")} value={best.H} unit={L(" 个节点", " nodes")} tone={best.H === H ? "ok" : "warn"}
          hint={L(`${big(best.fleetTasks)} 任务/小时`, `${big(best.fleetTasks)} tasks/h`)} />
        <Kpi label={L("broker 流量", "Broker traffic")} value={big(statesPerSec + updatesPerSec)} unit={L(" 条/秒", " msg/s")}
          hint={L(`约 ${whKbps(brokerKbps)} · 预约冲突率 ${pct(S.q)}`, `≈${whKbps(brokerKbps)} · conflict rate ${pct(S.q)}`)} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("车队每小时任务数 vs 放行 base 长度(竖线为当前值)", "Fleet tasks per hour vs released base length (current value marked)")}</Label>
          <LinePlot w={430} h={200} yMin={0} marker={H - 1}
            series={[{ pts: curve.map((x) => x.fleetTasks), color: C_PRI }]}
            xTicks={[{ i: 0, l: "1" }, { i: 3, l: "4" }, { i: 7, l: "8" }, { i: 11, l: "12" }]}
            xLabel={L("base 节点数", "base nodes")} yLabel={L("任务/小时", "tasks/h")} fmtY={(v) => big(v)} />
        </div>
        <div>
          <Label>{L("每个节点平均损失的时间", "Time lost per node, on average")}</Label>
          <div className="pr-bars" style={{ marginTop: 8 }}>
            <Bar label={L("通信迟到", "late releases")} value={S.lostComm} max={lostMax} tone="acc" valText={`${nf(S.lostComm * 1000, 0)} ms`} />
            <Bar label={L("预约冲突", "reservations")} value={S.lostConf} max={lostMax} tone="warn" valText={`${nf(S.lostConf * 1000, 0)} ms`} />
          </div>
          <Label>{L("这台车收到的 order(节点序号为偶数)", "The order this AMR holds (nodes carry even sequence ids)")}</Label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center", marginTop: 6 }}>
            {chips.map((i) => {
              const released = i <= H;
              return (
                <React.Fragment key={i}>
                  {i > 0 && <span className="pr-mono" style={{ fontSize: 10, color: released ? "var(--primary)" : "var(--muted)" }}>—</span>}
                  <span className="pr-mono" style={{
                    fontSize: 11, padding: "3px 6px", borderRadius: 3,
                    border: `1px ${released ? "solid" : "dashed"} ${released ? "var(--primary)" : "var(--hairline-strong)"}`,
                    background: released ? "color-mix(in srgb, var(--primary) 14%, var(--bg))" : "transparent",
                  }}>n{i * 2}</span>
                </React.Fragment>
              );
            })}
          </div>
          <div className="pr-note">{L(`实线是 base(released: true,共 ${H} 个节点在车前方),虚线是 horizon——只是预告,不许开过去。`, `Solid is the base (released: true, ${H} nodes ahead of the AMR); dashed is the horizon — a preview the AMR may not drive into.`)}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①" tone={H === 1 ? "bad" : ""}>{L(
          `base 只放 1 个节点,车每开到一个节点都要等下一次放行:效率 ${pct1(curve[0].eff)},车队每小时 ${big(curve[0].fleetTasks)} 个任务。放行永远比车慢半拍——它要等一条 state 过 Wi-Fi、调度系统决定、再等 order 更新回来。`,
          `A base of one node means waiting for a release at every node: efficiency ${pct1(curve[0].eff)}, ${big(curve[0].fleetTasks)} fleet tasks an hour. The release is always a beat behind the robot — it waits for a state message to cross Wi-Fi, a decision, and an order update to come back.`)}</Note>
        <Note mark="②">{L(
          `当前设置下最优是 ${best.H} 个节点(${big(best.fleetTasks)} 任务/小时);再往长放,每台车提前锁住的节点越多,别人在路口等得越久——base 12 个节点时只剩 ${big(curve[11].fleetTasks)}。拖动车队规模,看冲突率怎么跟着涨。`,
          `At these settings the best base is ${best.H} nodes (${big(best.fleetTasks)} tasks an hour); release further and every robot locks more nodes ahead, so others wait longer at intersections — a 12-node base leaves ${big(curve[11].fleetTasks)}. Drag the fleet size and watch the conflict rate rise.`)}</Note>
        <Note mark="③">{L(
          "把漫游中断拉到 3 秒,或把 state 降到 0.5 Hz:通信迟到变多,最优 base 往长处移——弱网要用更长的 base 来吸收迟到。反过来,802.11r/k/v 快速漫游(中断几十毫秒)能去掉大部分迟到,但只靠 1 Hz 定时上报,默认参数下最优 base 仍是 3——剩下的迟到来自上报周期本身;再打开④里的即时上报,base 才能放短到 2。",
          "Stretch the roaming blackout to 3 s or drop state to 0.5 Hz: late releases multiply and the best base moves longer — a weak network needs a longer base to absorb lateness. Fast roaming with 802.11r/k/v (blackouts of tens of milliseconds) removes most late releases, yet on a 1 Hz timer the best base at the defaults stays at 3 — the lateness that remains is the reporting period itself; add the event-driven state in ④ and the base shrinks to 2.")}</Note>
        <Note mark="④" tone="acc">{L(
          "打开「到达节点即时上报 state」:VDA 5050 本来就要求在关键事件(比如经过节点)时发布 state,而不只是定时上报。只靠定时上报,调度系统最多晚一个周期才知道车走到哪——这一个周期直接决定了 base 要多放几个节点。",
          "Switch on 'state on reaching a node': VDA 5050 expects state to be published on relevant events such as passing a node, not only on a timer. With a timer alone the fleet manager learns where the robot is up to one period late — and that period decides how many extra nodes the base must carry.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   WH3 · pr36 — edgeLab: report by exception + store-and-forward
   ========================================================= */
// A cold-room temperature: a compressor cycle (slow warm-up, fast pull-down,
// 18 min), a slow random-walk drift, Gaussian measurement noise and 0.01 °C
// resolution, sampled once a second at the edge. A report goes out when the
// reading moves at least `deadband` from the last reported value or when the
// heartbeat is due. Error = |truth − last reported value| at every second.
function rbeSim({ noise, deadband, heartbeat, points = 40, seconds = 3600, res = 0.01, seed = 21 }) {
  const r = rng(seed);
  let reports = 0, errSum = 0, errMax = 0, n = 0;
  const trace = [];
  for (let i = 0; i < points; i++) {
    const period = 1080, amp = 0.8, phase = r() * period;
    let drift = 0, last = null, lastT = -1e9;
    for (let t = 0; t < seconds; t++) {
      drift += 0.002 * gauss(r);
      const frac = ((t + phase) % period) / period;
      const saw = frac < 0.8 ? amp * (-1 + 2 * (frac / 0.8)) : amp * (1 - 2 * ((frac - 0.8) / 0.2));
      const truth = 3.5 + saw + drift;
      const meas = Math.round((truth + noise * gauss(r)) / res) * res;
      if (last === null || Math.abs(meas - last) >= deadband - 1e-9 || t - lastT >= heartbeat) { last = meas; lastT = t; reports++; }
      const e = Math.abs(truth - last);
      errSum += e; n++; if (e > errMax) errMax = e;
      if (i === 0 && t < 1800 && t % 5 === 0) trace.push([truth, last]);
    }
  }
  return { perHour: (reports / points) * (3600 / seconds), meanErr: errSum / n, maxErr: errMax, trace };
}
// A real Sparkplug B DDATA for one float metric, byte by byte (protobuf wire format).
function spbVarint(n, out) { do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; out.push(b); } while (n > 0); return out; }
const SPB_TOPIC = "spBv1.0/WH-SZ01/DDATA/edge-03/coldroom-2";
function spbDdata(alias) {
  const ts = 1757822400123, name = "coldroom2/T07/temp";
  const tsBytes = spbVarint(ts, []);
  const ident = alias ? [0x10, ...spbVarint(1234, [])] : [0x0a, name.length, ...Array.from(name, (c) => c.charCodeAt(0))];
  const mts = [0x18, ...tsBytes];
  const mval = [0x65, 0x00, 0x00, 0x60, 0x40];                       // float_value (field 12, fixed32) = 3.5
  const metricLen = ident.length + mts.length + mval.length;
  const fields = [
    { name: "timestamp", bytes: [0x08, ...tsBytes], tone: "p" },
    { name: "metrics", bytes: [0x12, metricLen], tone: "m" },
    { name: alias ? "alias=1234" : "name", bytes: ident, tone: "a" },
    { name: "m.timestamp", bytes: mts, tone: "" },
    { name: "float 3.5", bytes: mval, tone: "" },
    { name: "seq=77", bytes: [0x18, 77], tone: "p" },
  ];
  const payload = fields.reduce((s, f) => s + f.bytes.length, 0);
  const remaining = 2 + SPB_TOPIC.length + payload;
  return { fields, payload, mqtt: 1 + (remaining < 128 ? 1 : 2) + remaining };
}

const EdgeLabViz = () => {
  const L = useL();
  const [noise, setNoise] = React.useState(0.05);
  const [deadband, setDeadband] = React.useState(0.1);
  const [heartbeat, setHeartbeat] = React.useState(300);
  const [points, setPoints] = React.useState(4000);
  const [alias, setAlias] = React.useState(true);
  const [outageH, setOutageH] = React.useState(4);
  const [bufferMB, setBufferMB] = React.useState(256);
  const [replay, setReplay] = React.useState(500);

  const R = React.useMemo(() => rbeSim({ noise, deadband, heartbeat }), [noise, deadband, heartbeat]);
  const msg = spbDdata(alias);
  const other = spbDdata(!alias);
  const msgsPerSec = (points * R.perHour) / 3600;
  const bytesPerSec = msgsPerSec * msg.mqtt;
  const pollBytesPerSec = points * msg.mqtt;
  const outageBytes = bytesPerSec * outageH * 3600;
  const capacity = bufferMB * 1048576;
  const fill = outageBytes / capacity;
  const lostH = Math.max(0, outageBytes - capacity) / Math.max(1e-9, bytesPerSec) / 3600;
  const bufferedMsgs = Math.min(outageBytes, capacity) / msg.mqtt;
  const catchUp = replay > msgsPerSec ? bufferedMsgs / (replay - msgsPerSec) : Infinity;
  const lastsH = capacity / Math.max(1e-9, bytesPerSec) / 3600;
  const dur = (s) => (!isFinite(s) ? L("追不上", "never") : s >= 3600 ? `${nf(s / 3600, 1)} h` : `${nf(s / 60, 0)} min`);

  return (
    <div>
      <VizHead idx="WH3" title={L("边缘台:死区、字节与断网缓冲", "Edge bench: deadband, bytes and the outage buffer")} />
      <div className="viz-ctrl">
        <Slider label={L("测量噪声 σ", "Measurement noise σ")} min={0} max={0.3} step={0.01} value={noise} onChange={setNoise} unit=" °C" fmt={(v) => v.toFixed(2)} />
        <Slider label={L("上报死区", "Report deadband")} min={0} max={1} step={0.05} value={deadband} onChange={setDeadband} unit=" °C" fmt={(v) => v.toFixed(2)} />
        <Slider label={L("心跳最长间隔", "Heartbeat interval")} min={10} max={900} step={10} value={heartbeat} onChange={setHeartbeat} unit=" s" />
        <Slider label={L("数据点数量", "Data points")} min={500} max={20000} step={500} value={points} onChange={setPoints} fmt={(v) => big(v)} />
        <Toggle label={L("用别名代替指标名", "Aliases instead of names")} value={alias} onChange={setAlias} />
        <Slider label={L("断网时长", "WAN outage")} min={0} max={48} step={0.5} value={outageH} onChange={setOutageH} unit=" h" />
        <Slider label={L("本地缓冲", "Local buffer")} min={16} max={4096} step={16} value={bufferMB} onChange={setBufferMB} unit=" MB" />
        <Slider label={L("回放限速", "Replay limit")} min={50} max={5000} step={50} value={replay} onChange={setReplay} unit={L(" 条/秒", " msg/s")} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("每点每小时上报", "Reports per point-hour")} value={nf(R.perHour, R.perHour < 100 ? 1 : 0)} tone={R.perHour > 1000 ? "acc" : R.perHour > 200 ? "warn" : "ok"}
          hint={L(`每秒轮询是 3,600 次 · 少 ${nf(3600 / R.perHour, 1)} 倍`, `polling is 3,600 · ${nf(3600 / R.perHour, 1)}× fewer`)} />
        <Kpi label={L("平均 / 最大误差", "Mean / max error")} value={`${nf(R.meanErr, 3)} / ${nf(R.maxErr, 2)}`} unit=" °C" tone={R.meanErr > 0.15 ? "warn" : "ok"}
          hint={L("真实温度与最后一次上报值之差", "truth versus the last reported value")} />
        <Kpi label={L("上行带宽", "Uplink")} value={whKbps((bytesPerSec * 8) / 1000)} tone={bytesPerSec * 8 > 1e6 ? "acc" : "ok"}
          hint={L(`每条 ${msg.mqtt} 字节 · 轮询需 ${whKbps((pollBytesPerSec * 8) / 1000)}`, `${msg.mqtt} bytes a message · polling needs ${whKbps((pollBytesPerSec * 8) / 1000)}`)} />
        <Kpi label={L("缓冲能撑", "Buffer lasts")} value={dur(lastsH * 3600)} tone={lastsH < outageH ? "acc" : "ok"}
          hint={L(`断网 ${nf(outageH, 1)} h 占用 ${pct(Math.min(fill, 9.99))}`, `a ${nf(outageH, 1)} h outage uses ${pct(Math.min(fill, 9.99))}`)} />
        <Kpi label={L("断网丢失", "Data lost")} value={nf(lostH, 1)} unit=" h" tone={lostH > 0 ? "acc" : "ok"}
          hint={L("缓冲满后按最旧丢弃", "oldest dropped once full")} />
        <Kpi label={L("回放追平", "Replay catches up in")} value={dur(catchUp)} tone={!isFinite(catchUp) ? "acc" : catchUp > 3600 ? "warn" : "ok"}
          hint={L(`实时流量 ${nf(msgsPerSec, 0)} 条/秒`, `live traffic ${nf(msgsPerSec, 0)} msg/s`)} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("一个冷库测点的前 30 分钟:真实温度(灰)与主机看到的值(橙)", "One cold-room point, first 30 min: true temperature (grey) and what the host sees (orange)")}</Label>
          <LinePlot w={430} h={200}
            series={[{ pts: R.trace.map((x) => x[0]), color: C_MUT, width: 1.5 }, { pts: R.trace.map((x) => x[1]), color: C_ACC }]}
            xTicks={[{ i: 0, l: "0" }, { i: 180, l: "15 min" }, { i: 359, l: "30 min" }]}
            xLabel={L("时间", "time")} yLabel="°C" fmtY={(v) => nf(v, 1)} />
        </div>
        <div>
          <Label>{L(`一条 DDATA 的载荷:${msg.payload} 字节(换成${alias ? "指标名" : "别名"}是 ${other.payload})`, `One DDATA payload: ${msg.payload} bytes (${other.payload} with ${alias ? "a name" : "an alias"})`)}</Label>
          <FrameView fields={msg.fields} />
          <div className="pr-note">{L(
            `加上 MQTT 固定头与主题「${SPB_TOPIC}」,整条消息 ${msg.mqtt} 字节。时间戳是 6 字节的 varint,浮点数是 5 字节,真正随别名变化的只有标识那一段。`,
            `With the MQTT fixed header and the topic "${SPB_TOPIC}", the whole message is ${msg.mqtt} bytes. Timestamps are 6-byte varints and the float takes 5 bytes; only the identifier changes with the alias.`)}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①" tone={deadband < noise * 3 ? "bad" : ""}>{L(
          `死区 ${deadband.toFixed(2)} °C、噪声 ${noise.toFixed(2)} °C:每个点每小时上报 ${nf(R.perHour, R.perHour < 100 ? 1 : 0)} 次。死区只有噪声的两三倍时,触发上报的大多是噪声本身——按变化上报退化成对噪声的轮询。把死区拉到噪声的 4 倍左右再看上报次数和误差怎么变。`,
          `Deadband ${deadband.toFixed(2)} °C with ${noise.toFixed(2)} °C of noise: ${nf(R.perHour, R.perHour < 100 ? 1 : 0)} reports per point per hour. When the deadband is only two or three times the noise, most reports are triggered by the noise itself — report-by-exception degrades into polling the noise. Take the deadband to about four times the noise and watch reports and error.`)}</Note>
        <Note mark="②">{L(
          `心跳是另一条腿:死区再大,也要每 ${heartbeat} 秒至少报一次,主机才能区分「值没变」和「传感器死了」。Sparkplug 用 NDEATH 遗嘱报告边缘节点掉线,但单个设备或测点卡死只有心跳能发现。`,
          `The heartbeat is the other leg: however wide the deadband, report at least every ${heartbeat} s so the host can tell 'unchanged' from 'dead sensor'. Sparkplug reports a lost edge node through the NDEATH will, but only a heartbeat reveals a single stuck device or point.`)}</Note>
        <Note mark="③" tone={lostH > 0 ? "bad" : ""}>{L(
          `断网 ${nf(outageH, 1)} 小时,${bufferMB} MB 缓冲${lostH > 0 ? `会丢掉最早的 ${nf(lostH, 1)} 小时` : "装得下"}。死区同时决定缓冲能撑多久——当前设置能撑 ${dur(lastsH * 3600)}。恢复时先等主机 STATE 变为在线,重新发 NBIRTH/DBIRTH,再把历史数据标记 is_historical 按限速回放,避免把刚恢复的主机再次压垮。`,
          `A ${nf(outageH, 1)} h outage ${lostH > 0 ? `overflows ${bufferMB} MB and loses the oldest ${nf(lostH, 1)} h` : `fits in ${bufferMB} MB`}. The deadband also decides how long the buffer lasts — ${dur(lastsH * 3600)} at these settings. On recovery, wait for the host's STATE to go online, re-publish NBIRTH/DBIRTH, then replay the history flagged is_historical at a limited rate so the freshly recovered host is not flattened again.`)}</Note>
        <Note mark="④" tone="acc">{L(
          "别名省下的是每条消息十几个字节;更大的一刀是批量——同一设备同一秒里的多个变化装进一条 DDATA,每多一个指标只加十几个字节,而不是再付一次 MQTT 头和主题。别名在 NBIRTH/DBIRTH 里声明,之后的数据消息只带别名。",
          "Aliases save about seventeen bytes a message; the bigger cut is batching — several changes on one device in the same second go into one DDATA, and each extra metric costs about fifteen bytes instead of another MQTT header and topic. Aliases are declared in NBIRTH/DBIRTH, and data messages carry only the alias afterwards.")}</Note>
      </div>
    </div>
  );
};

Object.assign(VIZ, {
  whLoopLab: WhLoopLabViz,
  vdaLab: VdaLabViz,
  edgeLab: EdgeLabViz,
});
