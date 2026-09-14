/* =========================================================
   viz6.jsx — benches for Project II, real-time word battles
   for a million players (PK1–PK3 · pr31–pr33)
   ---------------------------------------------------------
   Shared helpers from viz.jsx; registers into the VIZ object
   from viz4.jsx; uses pctlOf from viz5.jsx. Load after viz5.
   ========================================================= */

/* =========================================================
   PK1 · pr31 — matchLab: capacity + a matchmaking pool that runs
   ========================================================= */
const PK_TIMES = [
  { v: "peak", f: 1, zh: "晚高峰", en: "evening peak" },
  { v: "noon", f: 0.25, zh: "午休", en: "lunch break" },
  { v: "night", f: 0.02, zh: "深夜", en: "late night" },
  { v: "3am", f: 0.002, zh: "凌晨 3 点", en: "3 a.m." },
];
const PK_MATCH_SECONDS = 80;          // 10 questions × 8 s
function pkCapacity(o) {
  const inBattle = o.online * o.share;
  const rooms = inBattle / 2;
  const lambdaTotal = inBattle / PK_MATCH_SECONDS;     // players entering matchmaking per second
  const battleMsgs = (rooms * 8) / 8;                 // 8 messages per question, 8 s per question
  const idleHeartbeats = (o.online - inBattle) / 60;
  const gwNodes = Math.ceil(o.online / 100000) + 1;   // 100K WebSocket connections a gateway node, +1 spare
  const battleNodes = Math.ceil(rooms / 25000) + 1;   // 25K rooms a battle node, +1 spare
  const routeMiB = (o.online * 100) / 1048576;
  const settles = rooms / PK_MATCH_SECONDS;
  return { inBattle, rooms, lambdaTotal, battleMsgs, idleHeartbeats, gwNodes, battleNodes, routeMiB, settles };
}

// One pool, Poisson arrivals, ratings ~ N(1500, 300). Every 0.1 s the oldest
// waiting players look for the nearest unmatched rating; a pair is accepted when
// the gap fits the LARGER of the two windows (w0 + widen × seconds waited).
// Past botAfter seconds a player gets a bot. The first arrivals are warm-up.
function matchSim({ lambda, w0, widen, botAfter, sd = 300, seed = 11 }) {
  const r = rng(seed);
  const dt = lambda < 0.5 ? 0.5 : 0.1;
  const players = lambda < 0.5 ? 1000 : 3000;
  const expo = () => -Math.log(Math.max(1e-12, r())) / lambda;
  let t = 0, nextArr = expo(), arrivals = 0;
  let pool = [];
  const waits = [], gaps = [];
  let bots = 0, humans = 0, poolAcc = 0, ticks = 0;
  const warm = Math.min(players * 0.1, 300);
  while (arrivals < players + warm && t < 20000) {
    t += dt;
    while (nextArr <= t) { pool.push({ rating: 1500 + sd * gauss(r), t0: nextArr, idx: arrivals }); arrivals++; nextArr += expo(); }
    pool.sort((a, b) => a.rating - b.rating);
    const used = new Uint8Array(pool.length);
    const order = pool.map((_, i) => i).sort((a, b) => pool[a].t0 - pool[b].t0);
    for (const i of order) {
      if (used[i]) continue;
      const p = pool[i];
      const wi = w0 + widen * (t - p.t0);
      let best = -1, bestGap = Infinity;
      for (const dir of [-1, 1]) {
        let seen = 0;
        for (let j = i + dir; j >= 0 && j < pool.length && seen < 6; j += dir) {
          if (used[j]) continue;
          seen++;
          const g = Math.abs(p.rating - pool[j].rating);
          if (g >= bestGap) break;
          const wj = w0 + widen * (t - pool[j].t0);
          if (g <= Math.max(wi, wj)) { best = j; bestGap = g; break; }
        }
      }
      if (best >= 0) {
        used[i] = 1; used[best] = 1;
        for (const q of [p, pool[best]]) if (q.idx >= warm) { waits.push(t - q.t0); humans++; }
        if (p.idx >= warm || pool[best].idx >= warm) gaps.push(bestGap);
      } else if (t - p.t0 >= botAfter) {
        used[i] = 1;
        if (p.idx >= warm) { waits.push(t - p.t0); bots++; }
      }
    }
    pool = pool.filter((_, i) => !used[i]);
    poolAcc += pool.length; ticks++;
  }
  const meanW = waits.reduce((s, x) => s + x, 0) / Math.max(1, waits.length);
  const meanGap = gaps.reduce((s, x) => s + x, 0) / Math.max(1, gaps.length);
  const fav = gaps.reduce((s, g) => s + 1 / (1 + 10 ** (-g / 400)), 0) / Math.max(1, gaps.length);
  return { meanW, p95: pctlOf(waits, 0.95), meanGap, fav, botShare: bots / Math.max(1, bots + humans), pool: poolAcc / Math.max(1, ticks), waits, gaps };
}

const MatchLabViz = () => {
  const L = useL();
  const [online, setOnline] = React.useState(1000000);
  const [share, setShare] = React.useState(0.4);
  const [when, setWhen] = React.useState("3am");
  const [pools, setPools] = React.useState(6);
  const [w0, setW0] = React.useState(50);
  const [widen, setWiden] = React.useState(50);
  const [botAfter, setBotAfter] = React.useState(8);

  const cap = pkCapacity({ online, share });
  const tf = PK_TIMES.find((x) => x.v === when);
  const lambda = (cap.lambdaTotal / pools) * tf.f;
  const M = React.useMemo(() => matchSim({ lambda, w0, widen, botAfter }), [lambda, w0, widen, botAfter]);

  const waitBins = new Array(20).fill(0);
  M.waits.forEach((w) => { waitBins[Math.min(19, Math.floor(w / 0.5))] += 1; });
  const gapBins = new Array(13).fill(0);
  M.gaps.forEach((g) => { gapBins[Math.min(12, Math.floor(g / 25))] += 1; });

  return (
    <div>
      <VizHead idx="PK1" title={L("匹配台:百万在线的容量与一个真实运行的匹配池", "Matchmaking bench: capacity for a million players and a pool that actually runs")} />
      <div className="viz-ctrl">
        <Slider label={L("峰值在线", "Peak online")} min={100000} max={3000000} step={50000} value={online} onChange={setOnline} fmt={(v) => big(v)} />
        <Slider label={L("对局中占比", "Share in a match")} min={0.1} max={0.8} step={0.05} value={share} onChange={setShare} fmt={(v) => pct(v)} />
        <label><span>{L("时段", "Time of day")}</span>
          <Seg value={when} onChange={setWhen} options={PK_TIMES.map((x) => ({ v: x.v, l: L(x.zh, x.en) }))} /></label>
        <Slider label={L("词书分池数", "Word-list pools")} min={1} max={12} value={pools} onChange={setPools} />
        <Slider label={L("初始分差窗口", "Initial rating window")} min={0} max={300} step={10} value={w0} onChange={setW0} unit={L(" 分", " pts")} />
        <Slider label={L("每秒扩窗", "Widening per second")} min={0} max={200} step={5} value={widen} onChange={setWiden} unit={L(" 分/秒", " pts/s")} />
        <Slider label={L("机器人兜底", "Bot after")} min={2} max={30} value={botAfter} onChange={setBotAfter} unit=" s" />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("同时进行的房间", "Rooms in play")} value={big(cap.rooms)}
          hint={L(`${big(cap.inBattle)} 人在对局`, `${big(cap.inBattle)} players mid-match`)} />
        <Kpi label={L("对战消息", "Battle messages")} value={big(cap.battleMsgs)} unit="/s" tone="acc"
          hint={L(`另有空闲心跳 ${big(cap.idleHeartbeats)}/秒`, `plus ${big(cap.idleHeartbeats)} idle heartbeats/s`)} />
        <Kpi label={L("进入匹配", "Entering matchmaking")} value={big(cap.lambdaTotal)} unit={L(" 人/秒", "/s")}
          hint={L(`${tf.zh}每池 ${nf(lambda, lambda < 10 ? 2 : 0)} 人/秒`, `${nf(lambda, lambda < 10 ? 2 : 0)}/s per pool at ${tf.en}`)} />
        <Kpi label={L("网关 / 对战节点", "Gateway / battle nodes")} value={`${cap.gwNodes} / ${cap.battleNodes}`}
          hint={L(`结算 ${big(cap.settles)} 局/秒 · 路由 ${nf(cap.routeMiB, 0)} MiB`, `${big(cap.settles)} settlements/s · route ${nf(cap.routeMiB, 0)} MiB`)} />
        <Kpi label={L("平均 / P95 等待", "Mean / P95 wait")} value={`${nf(M.meanW, 2)} / ${nf(M.p95, 1)}`} unit=" s" tone={M.p95 > 6 ? "acc" : M.p95 > 2 ? "warn" : "ok"}
          hint={L(`池里平均 ${nf(M.pool, 1)} 人在等`, `${nf(M.pool, 1)} waiting on average`)} />
        <Kpi label={L("平均分差", "Mean rating gap")} value={nf(M.meanGap, 0)} unit={L(" 分", " pts")} tone={M.meanGap > 120 ? "acc" : M.meanGap > 60 ? "warn" : "ok"} />
        <Kpi label={L("强者预期胜率", "Favourite's expected win")} value={pct1(M.fav)} tone={M.fav > 0.62 ? "acc" : M.fav > 0.56 ? "warn" : "ok"}
          hint={L("Elo:1 / (1 + 10^(−分差/400))", "Elo: 1 / (1 + 10^(−gap/400))")} />
        <Kpi label={L("机器人对局", "Matches against bots")} value={pct1(M.botShare)} tone={M.botShare > 0.05 ? "acc" : M.botShare > 0.01 ? "warn" : "ok"} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("等待时长分布(每格 0.5 秒)", "Wait distribution (0.5 s bins)")}</Label>
          <BarChart w={430} h={190} vals={waitBins} labels={waitBins.map((_, i) => (i === 19 ? "10s+" : `${i / 2}`))}
            hi={Math.min(19, Math.floor(botAfter / 0.5))} fmtV={(v) => big(v)} yLabel={L("人", "players")} />
          <div className="pr-note">{L(`高亮的那一格是机器人兜底时刻(${botAfter} 秒):堆在这里的人都没等到真人。`, `The highlighted bin is the bot timeout (${botAfter} s): everyone piled there never found a human.`)}</div>
        </div>
        <div>
          <Label>{L("对局分差分布(每格 25 分)", "Rating-gap distribution (25-point bins)")}</Label>
          <BarChart w={430} h={190} vals={gapBins} labels={gapBins.map((_, i) => (i === 12 ? "300+" : `${i * 25}`))}
            fmtV={(v) => big(v)} color="var(--accent)" yLabel={L("局", "matches")} />
          <div className="pr-note">{L("分差 100 意味着强者预期胜率约 64%,分差 200 约 76%——对新手来说,连输几局就会卸载。", "A 100-point gap gives the favourite about 64%, a 200-point gap about 76% — for a beginner, a few of those in a row and the app gets uninstalled.")}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          `在「晚高峰」和「凌晨 3 点」之间切换:同一套参数,每池入池速率从 ${nf((cap.lambdaTotal / pools) * 1, 0)} 人/秒掉到 ${nf((cap.lambdaTotal / pools) * 0.002, 2)} 人/秒。高峰时池子厚,扩窗形同虚设;凌晨时同样的规则会让人多等几秒、分差变大。匹配参数应该随时段(其实是随池子深度)变化,而不是一个常量。`,
          `Switch between 'evening peak' and '3 a.m.': with the same parameters the per-pool arrival rate falls from ${nf((cap.lambdaTotal / pools) * 1, 0)} to ${nf((cap.lambdaTotal / pools) * 0.002, 2)} players a second. At peak the pool is deep and widening hardly matters; at 3 a.m. the same rule means seconds of waiting and bigger gaps. Matchmaking parameters should follow the time of day — really, the depth of the pool — rather than being constants.`)}</Note>
        <Note mark="②">{L(
          "把「每秒扩窗」从 50 拉到 10,再拉到 150:扩得慢,分差小但等得久、机器人多;扩得快,几乎不用等但强者胜率飙升。没有免费的一端——你在选择让玩家付出时间还是付出公平。",
          "Drag 'widening per second' from 50 to 10, then to 150: slow widening gives small gaps but long waits and more bots; fast widening means almost no wait but the favourite's win rate soars. Neither end is free — you are choosing whether players pay in time or in fairness.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把词书分池从 6 调到 12:每个池子的流动性减半,凌晨的等待与分差一起变差。分池是产品需求(小学词汇不能配雅思),但每多一个池子都要付流动性的代价——冷门词书在低峰时段合并到相邻难度,是比加机器人更好的办法。机器人对局不应改变真实段位。",
          "Take word-list pools from 6 to 12: each pool's liquidity halves and the 3 a.m. wait and gap both get worse. Pooling is a product requirement (primary-school words cannot meet IELTS), but every extra pool costs liquidity — merging a niche word list into its neighbouring level off-peak beats adding bots. A match against a bot should never move a real rating.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   PK2 · pr32 — battleLab: who was faster?
   ========================================================= */
// Two players of equal skill answer the same questions. Reaction times are
// lognormal (median 2.2 s); each network leg is RTT/2 with lognormal jitter.
// Player A (low RTT) may cheat: report 600 ms less, and delay pongs so an
// application-level RTT estimate is inflated past the cap.
const PK_STRATS = [
  { k: "arrival", zh: "按到达顺序", en: "arrival order" },
  { k: "client", zh: "信客户端用时", en: "client-reported time" },
  { k: "comp", zh: "RTT 补偿", en: "RTT compensation" },
  { k: "hybrid", zh: "补偿 + 区间校验", en: "compensation + range check" },
];
function duelSim({ rttA, rttB, jit, cap, cheat, rttSrc, n = 4000, seed = 5 }) {
  const r = rng(seed);
  const res = { arrival: [0, 0, 0], client: [0, 0, 0], comp: [0, 0, 0], hybrid: [0, 0, 0] };
  let fairA = 0;
  for (let i = 0; i < n; i++) {
    const reactA = 2.2 * Math.exp(0.35 * gauss(r)), reactB = 2.2 * Math.exp(0.35 * gauss(r));
    const leg = (rtt) => (rtt / 2) * Math.exp(jit * gauss(r) - (jit * jit) / 2);
    const dA = leg(rttA), uA = leg(rttA), dB = leg(rttB), uB = leg(rttB);
    const recvA = dA + reactA + uA, recvB = dB + reactB + uB;
    const noise = () => 0.005 * gauss(r);
    const estA = rttA * Math.exp(0.1 * gauss(r)), estB = rttB * Math.exp(0.1 * gauss(r));
    const claimA = cheat ? Math.max(0.15, reactA - 0.6) : reactA + noise();
    const claimB = reactB + noise();
    const estAeff = cheat && rttSrc === "app" ? Math.max(estA, cap + 0.5) : estA;
    const truthA = reactA < reactB;
    if (truthA) fairA++;
    const judge = (name, eA, eB) => {
      const aWins = eA < eB;
      if (aWins !== truthA) res[name][0]++;
      if (aWins) res[name][1]++;
      res[name][2] += Math.abs(eA - reactA) + Math.abs(eB - reactB);
    };
    judge("arrival", recvA, recvB);
    judge("client", claimA, claimB);
    const compA = Math.max(0, recvA - Math.min(estAeff, cap)), compB = Math.max(0, recvB - Math.min(estB, cap));
    judge("comp", compA, compB);
    const hyb = (claim, recv, est) => Math.min(recv, Math.max(recv - Math.min(est, cap), claim));
    judge("hybrid", hyb(claimA, recvA, estAeff), hyb(claimB, recvB, estB));
  }
  const out = { fairA: fairA / n };
  for (const k of Object.keys(res)) out[k] = { wrong: res[k][0] / n, aWin: res[k][1] / n, errMs: (res[k][2] / (2 * n)) * 1000 };
  return out;
}

const BattleLabViz = () => {
  const L = useL();
  const [rttA, setRttA] = React.useState(40);
  const [rttB, setRttB] = React.useState(300);
  const [jit, setJit] = React.useState(0.3);
  const [capMs, setCapMs] = React.useState(200);
  const [rttSrc, setRttSrc] = React.useState("app");
  const [cheat, setCheat] = React.useState(false);
  const [strat, setStrat] = React.useState("comp");

  const D = React.useMemo(() => duelSim({ rttA: rttA / 1000, rttB: rttB / 1000, jit, cap: capMs / 1000, cheat, rttSrc }),
    [rttA, rttB, jit, capMs, cheat, rttSrc]);
  const S = D[strat];
  const edge = S.aWin - D.fairA;

  // one worked question in whole milliseconds (so a tie is a real tie, not a float artefact):
  // B is truly 100 ms faster — A reacts in 2,100 ms, B in 2,000 ms — with no jitter
  const cap = capMs / 1000;
  const recvA = 2100 + rttA, recvB = 2000 + rttB;
  const estA = cheat && rttSrc === "app" ? capMs + 500 : rttA;
  const cA = recvA - Math.min(estA, capMs), cB = recvB - Math.min(rttB, capMs);
  const ms = (x) => nf(x, 0);
  const flow = [
    { from: 1, to: 0, label: `Question q7 · +${nf(rttA / 2, 0)} ms`, tone: "p" },
    { from: 1, to: 2, label: `Question q7 · +${nf(rttB / 2, 0)} ms`, tone: "p" },
    { from: 0, to: 1, label: L(`A 作答,服务器 ${ms(recvA)} ms 收到`, `A answers, server gets it at ${ms(recvA)} ms`), tone: recvA < recvB ? "a" : "p" },
    { from: 2, to: 1, label: L(`B 作答,服务器 ${ms(recvB)} ms 收到`, `B answers, server gets it at ${ms(recvB)} ms`), tone: recvB < recvA ? "a" : "p" },
    { from: 1, to: 1, label: L(`补偿后 A ${ms(cA)} · B ${ms(cB)}`, `compensated A ${ms(cA)} · B ${ms(cB)}`), tone: cB < cA ? "ok" : cB === cA ? "a" : "bad" },
  ];

  return (
    <div>
      <VizHead idx="PK2" title={L("判题台:四千道对抢题,谁更快?", "Judging bench: four thousand head-to-head questions — who was faster?")} />
      <div className="viz-ctrl">
        <Slider label={L("玩家 A 的 RTT(WiFi)", "Player A RTT (Wi-Fi)")} min={10} max={300} step={5} value={rttA} onChange={setRttA} unit=" ms" />
        <Slider label={L("玩家 B 的 RTT(4G)", "Player B RTT (4G)")} min={10} max={800} step={10} value={rttB} onChange={setRttB} unit=" ms" />
        <Slider label={L("网络抖动 σ", "Network jitter σ")} min={0} max={0.8} step={0.05} value={jit} onChange={setJit} fmt={(v) => nf(v, 2)} />
        <Slider label={L("补偿上限", "Compensation cap")} min={0} max={600} step={10} value={capMs} onChange={setCapMs} unit=" ms" />
        <label><span>{L("RTT 从哪里来", "RTT source")}</span>
          <Seg value={rttSrc} onChange={setRttSrc} options={[{ v: "app", l: L("应用层 ping/pong", "app ping/pong") }, { v: "kernel", l: L("内核 TCP_INFO", "kernel TCP_INFO") }]} /></label>
        <Toggle label={L("A 作弊(少报 600 ms + 拖慢 pong)", "A cheats (−600 ms + slow pongs)")} value={cheat} onChange={setCheat} />
        <label><span>{L("判题策略", "Judging strategy")}</span>
          <Seg value={strat} onChange={setStrat} options={PK_STRATS.map((x) => ({ v: x.k, l: L(x.zh, x.en) }))} /></label>
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("判错谁更快", "Wrong winner")} value={pct1(S.wrong)} tone={S.wrong > 0.06 ? "acc" : S.wrong > 0.02 ? "warn" : "ok"}
          hint={L("每道题的抢答判定", "per head-to-head question")} />
        <Kpi label={L("A 的抢答胜率", "A's win rate")} value={pct1(S.aWin)} tone={Math.abs(edge) > 0.05 ? "acc" : Math.abs(edge) > 0.02 ? "warn" : "ok"}
          hint={L(`公平值 ${pct1(D.fairA)}`, `fair value ${pct1(D.fairA)}`)} />
        <Kpi label={L("偏向 A 的幅度", "Tilt towards A")} value={`${edge >= 0 ? "+" : ""}${nf(edge * 100, 1)}`} unit={L(" 个百分点", " pts")} tone={Math.abs(edge) > 0.05 ? "acc" : "ok"}
          hint={cheat ? L("包含作弊收益", "includes the cheat's gain") : L("来自网络差距", "from the network gap")} />
        <Kpi label={L("平均计时误差", "Mean timing error")} value={nf(S.errMs, 0)} unit=" ms" />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("四种判题策略,同一批题", "Four strategies on the same questions")}</Label>
          <table className="pr-table" style={{ marginTop: 6 }}>
            <thead>
              <tr><th>{L("策略", "strategy")}</th><th>{L("判错", "wrong")}</th><th>{L("A 胜率", "A wins")}</th><th>{L("误差 ms", "error ms")}</th></tr>
            </thead>
            <tbody>
              {PK_STRATS.map((x) => (
                <tr key={x.k} className={x.k === strat ? "hl" : ""} style={{ cursor: "pointer" }} onClick={() => setStrat(x.k)}>
                  <td style={{ textAlign: "left" }}>{L(x.zh, x.en)}</td>
                  <td className={D[x.k].wrong > 0.06 ? "neg" : ""}>{pct1(D[x.k].wrong)}</td>
                  <td className={Math.abs(D[x.k].aWin - D.fairA) > 0.05 ? "neg" : ""}>{pct1(D[x.k].aWin)}</td>
                  <td>{nf(D[x.k].errMs, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pr-note">{L(
            "「补偿 + 区间校验」:客户端上报的用时只在 [服务器观测 − min(RTT 估计, 上限), 服务器观测] 之间被采纳,超出就截到边界。诚实玩家得到客户端时钟的精度,作弊者最多只能少报一个上限。",
            "'Compensation + range check': a client-reported time is accepted only inside [server observation − min(RTT estimate, cap), server observation] and clipped to that range otherwise. Honest players get the precision of the client clock; a cheater can shave off at most one cap.")}</div>
        </div>
        <div>
          <Label>{L("一道题的时间线:B 其实快 100 ms", "One question's timeline: B is really 100 ms faster")}</Label>
          <SeqDiagram w={440} rowH={32} actors={["A · WiFi", L("服务器", "server"), "B · 4G"]} msgs={flow} />
          <div className="pr-note">{cB < cA
            ? L("补偿之后 B 胜出——判对了。", "After compensation B wins — correctly.")
            : cB === cA
              ? L("补偿之后两人打平:上限小于 B 的 RTT,B 仍然被罚掉了一部分网络时间。", "After compensation it is a tie: the cap is below B's RTT, so B still pays part of the network.")
              : L("补偿之后仍判 A 胜——上限太小,或 A 抬高了自己的 RTT 估计。", "Even after compensation A wins — the cap is too small, or A inflated its own RTT estimate.")}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          `按到达顺序判:A 的胜率 ${pct1(D.arrival.aWin)},而公平值只有 ${pct1(D.fairA)}——每道题平均有 ${pct1(D.arrival.wrong)} 判错。它把网络差距原封不动地算进了成绩,弱网玩家永远吃亏。把 B 的 RTT 拉到和 A 一样,这一列立刻变干净,说明错判完全来自网络。`,
          `Judging by arrival: A wins ${pct1(D.arrival.aWin)} of questions where fairness says ${pct1(D.fairA)} — ${pct1(D.arrival.wrong)} of questions go to the wrong player. It books the network gap straight into the score, and the player on the weaker network always loses. Set B's RTT equal to A's and the column cleans up at once — the errors come entirely from the network.`)}</Note>
        <Note mark="②" tone={cheat ? "bad" : ""}>{L(
          `信客户端用时最准(误差 ${nf(D.client.errMs, 0)} ms),但打开「A 作弊」:A 的胜率变成 ${pct1(duelSim({ rttA: rttA / 1000, rttB: rttB / 1000, jit, cap, cheat: true, rttSrc }).client.aWin)}。客户端的任何数字都只是一个声明,不是一个观测。`,
          `Trusting client time is the most precise (${nf(D.client.errMs, 0)} ms error) — but switch on 'A cheats' and A's win rate becomes ${pct1(duelSim({ rttA: rttA / 1000, rttB: rttB / 1000, jit, cap, cheat: true, rttSrc }).client.aWin)}. Every number from a client is a claim, not an observation.`)}</Note>
        <Note mark="③">{L(
          "补偿上限是一个取舍:上限低于弱网玩家的 RTT,他仍然被罚;上限越高,作弊者能「白拿」的时间越多。打开作弊后把上限从 200 拖到 350 ms,看 RTT 补偿那一行变好还是变坏——取决于 RTT 从哪里来。",
          "The cap is a trade: below the weak player's RTT he is still penalised; the higher it goes, the more time a cheater can take for free. With the cheat on, drag the cap from 200 to 350 ms and watch whether the compensation rows improve or worsen — it depends on where the RTT comes from.")}</Note>
        <Note mark="④" tone="acc">{L(
          "把 RTT 来源切到「内核 TCP_INFO」:应用层的 ping/pong 可以被客户端故意拖慢,内核的平滑 RTT 却是由 TCP 自己的 ACK 算出来的,客户端代码无法直接改写(Netty 在 epoll 传输下可以读到 tcpi_rtt)。高上限 + 内核 RTT + 区间校验,是弱网公平与防作弊同时成立的组合。",
          "Switch the RTT source to the kernel's TCP_INFO: application pings and pongs can be delayed on purpose, but the kernel's smoothed RTT is computed from TCP's own ACKs and client code cannot rewrite it directly (Netty exposes tcpi_rtt on the epoll transport). A generous cap + kernel RTT + range check is the combination where weak-network fairness and cheat resistance hold at the same time.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   PK3 · pr33 — mobileLab: heartbeat vs NAT vs battery
   ========================================================= */
// Example network mix — measure your own users. A NAT mapping idle longer than
// T is silently dropped; a heartbeat interval h ≥ T means the link dies between
// beats. On cellular a wake costs ≈ 0.8 W × min(h, 10 s) of radio tail + 0.5 J;
// on Wi-Fi ≈ 0.2 J. Adaptive: probe 60, 90, 120 … s; first failure locks one
// step back.
const PK_NETS = [
  { k: "home", zh: "家用 WiFi", en: "home Wi-Fi", share: 0.40, T: 600, cell: false },
  { k: "loose", zh: "运营商·宽松", en: "carrier · lenient", share: 0.30, T: 300, cell: true },
  { k: "strict", zh: "运营商·严格", en: "carrier · strict", share: 0.15, T: 180, cell: true },
  { k: "public", zh: "公共/企业 WiFi", en: "public / office Wi-Fi", share: 0.10, T: 90, cell: false },
  { k: "legacy", zh: "老旧 NAT / 弱网", en: "legacy NAT / weak", share: 0.05, T: 45, cell: true },
];
function heartbeatWakeJ(cell, h) { return cell ? 0.8 * Math.min(h, 10) + 0.5 : 0.2; }
function adaptiveInterval(T) {
  let x = 60, learnS = 0;
  const steps = [];
  while (x < T && x <= 600) { steps.push(x); learnS += x; x += 30; }
  steps.push(x);
  learnS += x;
  return { lock: Math.max(30, x - 30), steps, learnS };
}
function mobileBudget({ h, timeout, adaptive, battJ }) {
  let silent = 0, blind = 0, energyH = 0, reconnectsH = 0, learnS = 0;
  const per = PK_NETS.map((n) => {
    let hh = h, learn = null;
    if (adaptive) { learn = adaptiveInterval(n.T); hh = learn.lock; learnS += n.share * learn.learnS; }
    const dead = !adaptive && hh >= n.T;
    if (dead) { silent += n.share; blind += n.share * (hh + timeout - n.T); reconnectsH += (n.share * 3600) / (hh + timeout + 1); }
    const eH = (3600 / hh) * heartbeatWakeJ(n.cell, hh);
    energyH += n.share * eH;
    return { ...n, hh, dead, eH, learn };
  });
  const meanRate = per.reduce((s, x) => s + x.share / x.hh, 0);
  return { per, silent, blindS: silent ? blind / silent : 0, energyH, battPct: energyH / battJ, mAhH: energyH / 3.85 / 3.6, reconnectsAffected: silent ? reconnectsH / silent : 0, meanRate, learnS };
}

const MobileLabViz = () => {
  const L = useL();
  const [mode, setMode] = React.useState("fixed");
  const [h, setH] = React.useState(240);
  const [timeout, setTimeoutS] = React.useState(10);
  const [online, setOnline] = React.useState(1000000);
  const [mAh, setMAh] = React.useState(4000);
  const [net, setNet] = React.useState("strict");

  const adaptive = mode === "adaptive";
  const battJ = mAh * 3.85 * 3.6;
  const B = mobileBudget({ h, timeout, adaptive, battJ });
  const curve = [];
  for (let x = 15; x <= 900; x += 15) curve.push(mobileBudget({ h: x, timeout, adaptive: false, battJ }).battPct * 100);
  const marker = Math.round(h / 15) - 1;
  const sel = PK_NETS.find((x) => x.k === net);
  const probe = adaptiveInterval(sel.T);
  const probePts = [...probe.steps, probe.lock];
  const fixed30 = mobileBudget({ h: 30, timeout, adaptive: false, battJ });

  return (
    <div>
      <VizHead idx="PK3" title={L("心跳台:NAT 超时、电池与服务端的三方谈判", "Heartbeat bench: a three-way negotiation between NAT, battery and server")} />
      <div className="viz-ctrl">
        <label><span>{L("心跳策略", "Heartbeat policy")}</span>
          <Seg value={mode} onChange={setMode} options={[{ v: "fixed", l: L("固定间隔", "fixed interval") }, { v: "adaptive", l: L("自适应(按网络记忆)", "adaptive (per network)") }]} /></label>
        {!adaptive && <Slider label={L("心跳间隔", "Heartbeat interval")} min={15} max={900} step={15} value={h} onChange={setH} unit=" s" />}
        <Slider label={L("pong 超时", "Pong timeout")} min={5} max={30} value={timeout} onChange={setTimeoutS} unit=" s" />
        <Slider label={L("在线人数", "Players online")} min={100000} max={3000000} step={50000} value={online} onChange={setOnline} fmt={(v) => big(v)} />
        <Slider label={L("电池容量", "Battery")} min={2000} max={6000} step={100} value={mAh} onChange={setMAh} unit=" mAh" />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("静默断连的用户", "Users silently dropped")} value={pct(B.silent)} tone={B.silent > 0.1 ? "acc" : B.silent > 0 ? "warn" : "ok"}
          hint={adaptive ? L("学习完成之后", "once learning is done") : L("心跳间隔 ≥ NAT 超时", "interval ≥ NAT timeout")} />
        <Kpi label={L("平均盲区", "Mean blind window")} value={nf(B.blindS, 0)} unit=" s" tone={B.blindS > 60 ? "acc" : B.blindS > 0 ? "warn" : "ok"}
          hint={B.silent ? L(`受影响用户每小时重连 ${nf(B.reconnectsAffected, 1)} 次`, `affected users reconnect ${nf(B.reconnectsAffected, 1)}×/h`) : L("消息不会发进黑洞", "nothing sent into the void")} />
        <Kpi label={L("心跳耗电", "Heartbeat battery")} value={pct2(B.battPct)} unit="/h" tone={B.battPct > 0.005 ? "acc" : B.battPct > 0.002 ? "warn" : "ok"}
          hint={L(`${nf(B.mAhH, 1)} mAh/小时`, `${nf(B.mAhH, 1)} mAh an hour`)} />
        <Kpi label={L("服务端心跳", "Server heartbeats")} value={big(online * B.meanRate)} unit="/s"
          hint={adaptive ? L(`学习期每个网络失败 1 次,加权约 ${nf(B.learnS / 60, 0)} 分钟`, `one failed probe per network, ≈${nf(B.learnS / 60, 0)} min weighted`) : L(`${big(online)} 在线 ÷ ${h} 秒`, `${big(online)} online ÷ ${h} s`)} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("示例网络分布与每种网络的结果", "Example network mix and the result on each")}</Label>
          <table className="pr-table" style={{ marginTop: 6 }}>
            <thead>
              <tr><th>{L("网络", "network")}</th><th>{L("占比", "share")}</th><th>{L("NAT 超时", "NAT timeout")}</th><th>{L("心跳", "interval")}</th><th>{L("状态", "state")}</th><th>J/h</th></tr>
            </thead>
            <tbody>
              {B.per.map((x) => (
                <tr key={x.k} className={x.k === net ? "hl" : ""} style={{ cursor: "pointer" }} onClick={() => setNet(x.k)}>
                  <td style={{ textAlign: "left" }}>{L(x.zh, x.en)}</td>
                  <td>{pct(x.share)}</td>
                  <td>{x.T} s</td>
                  <td>{x.hh} s</td>
                  <td className={x.dead ? "neg" : "pos"}>{x.dead ? L("静默断连", "silent drop") : L("存活", "alive")}</td>
                  <td>{nf(x.eH, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pr-note">{L(
            "这是一组示例分布,不是测量值:NAT 超时因运营商、地区、路由器固件而异,必须在自己的用户群里用自适应心跳的学习结果去统计。点击一行,在右下看这种网络上的自适应探测过程。",
            "This mix is an example, not a measurement: NAT timeouts vary by carrier, region and router firmware, and you must learn them from your own users — the adaptive heartbeat's results are exactly that data. Click a row to see the adaptive probe on that network below right.")}</div>
        </div>
        <div>
          <Label>{L("固定间隔下每小时耗电(当前值为竖线)", "Battery per hour at fixed intervals (current value marked)")}</Label>
          <LinePlot w={430} h={170} yMin={0} marker={adaptive ? null : clamp(marker, 0, curve.length - 1)}
            series={[{ pts: curve, color: C_ACC }]}
            xTicks={[{ i: 0, l: "15s" }, { i: 19, l: "300s" }, { i: 39, l: "600s" }, { i: 59, l: "900s" }]}
            xLabel={L("心跳间隔", "interval")} yLabel="%/h" fmtY={(v) => `${nf(v, 2)}`} />
          <Label>{L(`自适应探测:${sel.zh}(NAT ${sel.T} 秒)`, `Adaptive probe: ${sel.en} (NAT ${sel.T} s)`)}</Label>
          <LinePlot w={430} h={150} yMin={0} yMax={Math.max(660, sel.T * 1.1)}
            series={[
              { pts: probePts, color: C_PRI },
              { pts: probePts.map(() => sel.T), color: C_ACC, dash: "4 3", width: 1.5 },
            ]}
            xTicks={[{ i: 0, l: "#1" }, { i: probePts.length - 1, l: L("锁定", "lock") }]}
            xLabel={L("探测次序", "probe")} yLabel="s" fmtY={(v) => nf(v, 0)} />
          <div className="pr-note">{L(
            `从 60 秒起每次成功加 30 秒;在 ${probe.steps[probe.steps.length - 1]} 秒那次失败(≥ NAT 超时),退回并锁定 ${probe.lock} 秒。学习期代价是一次断连和约 ${nf(probe.learnS / 60, 0)} 分钟。`,
            `Start at 60 s and add 30 s after each success; the probe at ${probe.steps[probe.steps.length - 1]} s fails (≥ the NAT timeout), so it falls back and locks at ${probe.lock} s. The learning cost is one drop and about ${nf(probe.learnS / 60, 0)} minutes.`)}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①" tone={B.silent > 0 ? "bad" : ""}>{L(
          `静默断连是最坏的故障形态:NAT 设备回收了映射,但不会通知任何一端——服务端的路由表里你还「在线」,好友邀请发出去却没有人收到,直到下一次心跳失败才发现。${adaptive ? "自适应心跳学习完成后,每种网络都用各自能活下来的最长间隔。" : `现在 ${pct(B.silent)} 的用户处在这种状态,平均盲区 ${nf(B.blindS, 0)} 秒。`}`,
          `A silent drop is the worst failure shape: the NAT reclaims the mapping and tells neither end — the server's route table still shows you online, a friend's invitation goes out and nobody receives it, and nobody knows until the next heartbeat fails. ${adaptive ? "Once the adaptive heartbeat has learned, each network runs at the longest interval that survives on it." : `Right now ${pct(B.silent)} of users are in that state with an average blind window of ${nf(B.blindS, 0)} s.`}`)}</Note>
        <Note mark="②">{L(
          `心跳的代价按焦耳算,不按字节算:蜂窝网络上几个字节的心跳也要把射频唤醒,再在拖尾状态里多耗约 10 秒的电,每次约 8.5 J。间隔从 240 秒降到 30 秒,耗电从 ${pct2(mobileBudget({ h: 240, timeout, adaptive: false, battJ }).battPct)}/h 变成 ${pct2(fixed30.battPct)}/h,服务端心跳也从 ${big(online / 240)} 变成 ${big(online / 30)} 条/秒——为了照顾 5% 的老旧网络,让 100% 的用户和服务器一起买单。`,
          `A heartbeat costs joules, not bytes: on cellular a few bytes still wake the radio and hold it in a high-power tail for about 10 s, roughly 8.5 J a time. Going from 240 s to 30 s moves the battery cost from ${pct2(mobileBudget({ h: 240, timeout, adaptive: false, battJ }).battPct)}/h to ${pct2(fixed30.battPct)}/h and the server load from ${big(online / 240)} to ${big(online / 30)} heartbeats a second — 100% of users and the server paying for the 5% on legacy networks.`)}</Note>
        <Note mark="③" tone="acc">{L(
          "切到「自适应」:静默断连归零,耗电和服务端心跳都远低于固定 30 秒。但心跳只管前台:iOS 在 App 退到后台几秒后挂起进程,连接随之断开;Android 有 Doze 和厂商后台限制。所以邀请与提醒必须走 APNs、FCM 或国内安卓厂商推送通道,长连接只负责前台的实时对战——回到前台时用 TLS 会话恢复和续局序号快速接上。",
          "Switch to adaptive: silent drops go to zero, and battery and server heartbeats sit far below the fixed 30-second setting. But heartbeats only cover the foreground: iOS suspends an app a few seconds after it leaves the screen and the connection dies with it; Android has Doze and vendor background limits. So invitations and reminders must travel through APNs, FCM or the Android vendor push channels in mainland China, and the long-lived connection handles only live foreground battles — reconnecting quickly on return with TLS session resumption and the resume sequence.")}</Note>
      </div>
    </div>
  );
};

Object.assign(VIZ, {
  matchLab: MatchLabViz,
  battleLab: BattleLabViz,
  mobileLab: MobileLabViz,
});
