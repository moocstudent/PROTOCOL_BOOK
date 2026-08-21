/* =========================================================
   viz3.jsx — benches for W5–W6 (pr13–pr18)
   ---------------------------------------------------------
   Uses the shared helpers declared in viz.jsx.
   ========================================================= */

/* ---------------- MQTT topic matching (the real rules) ---------------- */
function mqttMatch(filter, topic) {
  const f = filter.split("/"), t = topic.split("/");
  // a wildcard filter must not match a topic starting with $
  if (t[0].startsWith("$") && (f[0] === "#" || f[0] === "+")) return false;
  let i = 0;
  for (; i < f.length; i++) {
    if (f[i] === "#") return i === f.length - 1;
    if (i >= t.length) return false;
    if (f[i] === "+") continue;
    if (f[i] !== t[i]) return false;
  }
  return i === t.length;
}
// MQTT 3.1.1 PUBLISH size, without properties
function publishBytes(topic, payload, qos) {
  const varHeader = 2 + topic.length + (qos > 0 ? 2 : 0);
  const remaining = varHeader + payload;
  const lenBytes = remaining < 128 ? 1 : remaining < 16384 ? 2 : 3;
  return 1 + lenBytes + remaining;
}

/* =========================================================
   IOT1 · pr13 — mqttLab: topics, wildcards, QoS packet flows
   ========================================================= */
const TOPICS = [
  "factory/line1/press01/temp",
  "factory/line1/press01/state",
  "factory/line1/weld02/temp",
  "factory/line2/press07/temp",
  "factory/line2/press07/alarm",
  "building/floor3/room12/co2",
  "$SYS/broker/clients/connected",
];
const MqttLabViz = () => {
  const L = useL();
  const [filter, setFilter] = React.useState("factory/+/+/temp");
  const [qos, setQos] = React.useState(1);
  const [pubs, setPubs] = React.useState(500);
  const [rate, setRate] = React.useState(1);        // messages per device per minute
  const [payload, setPayload] = React.useState(24);
  const [subs, setSubs] = React.useState(3);
  const [keep, setKeep] = React.useState(60);

  const matches = TOPICS.map((t) => ({ t, m: mqttMatch(filter.trim(), t) }));
  const sample = TOPICS[0];
  const oneMsg = publishBytes(sample, payload, qos);
  const packets = qos === 0 ? 1 : qos === 1 ? 2 : 4;
  const ackBytes = qos === 0 ? 0 : qos === 1 ? 4 : 4 + 4 + 4;
  const upBytes = oneMsg + (qos > 0 ? ackBytes / 2 : 0);
  const perMin = pubs * rate;
  const brokerIn = perMin * (oneMsg + ackBytes) / 60;                 // bytes/s
  const brokerOut = perMin * subs * (publishBytes(sample, payload, qos) + ackBytes) / 60;
  const pingBytes = pubs * (2 + 2) * 2 / keep;                        // PINGREQ+PINGRESP per second
  const dayBytes = (brokerIn + brokerOut + pingBytes) * 86400;

  const flows = {
    0: [{ from: 0, to: 1, label: "PUBLISH (QoS 0)", tone: "p" }, { from: 1, to: 2, label: "PUBLISH", tone: "ok" }],
    1: [{ from: 0, to: 1, label: "PUBLISH (QoS 1, id=42)", tone: "p" }, { from: 1, to: 0, label: "PUBACK id=42", tone: "a" },
    { from: 1, to: 2, label: "PUBLISH", tone: "ok" }, { from: 2, to: 1, label: "PUBACK", tone: "a" }],
    2: [{ from: 0, to: 1, label: "PUBLISH (QoS 2, id=42)", tone: "p" }, { from: 1, to: 0, label: "PUBREC id=42", tone: "a" },
    { from: 0, to: 1, label: "PUBREL id=42", tone: "p" }, { from: 1, to: 0, label: "PUBCOMP id=42", tone: "a" },
    { from: 1, to: 2, label: "PUBLISH …", tone: "ok" }],
  };

  return (
    <div>
      <VizHead idx="IOT1" title={L("MQTT 台:主题匹配与三种 QoS 的真实包序", "MQTT bench: topic matching and what each QoS really sends")} />
      <div className="viz-ctrl">
        <label><span>{L("订阅过滤器", "Subscription filter")}</span>
          <input className="pr-input mini" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
        <label><span>QoS</span><Seg value={String(qos)} onChange={(v) => setQos(parseInt(v))}
          options={[{ v: "0", l: "0 " + L("最多一次", "at most once") }, { v: "1", l: "1 " + L("至少一次", "at least once") }, { v: "2", l: "2 " + L("恰好一次", "exactly once") }]} /></label>
        <Slider label={L("发布设备数", "Publishing devices")} min={1} max={20000} step={10} value={pubs} onChange={setPubs} fmt={(v) => big(v)} />
        <Slider label={L("每台每分钟消息数", "Messages per device per minute")} min={1} max={60} value={rate} onChange={setRate} />
        <Slider label={L("载荷大小", "Payload size")} min={2} max={512} value={payload} onChange={setPayload} unit=" B" />
        <Slider label={L("订阅者数", "Subscribers per topic")} min={1} max={20} value={subs} onChange={setSubs} />
        <Slider label={L("保活间隔", "Keep-alive")} min={10} max={600} step={10} value={keep} onChange={setKeep} unit=" s" />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("一条消息的包数", "Packets per message")} value={packets} tone={qos === 2 ? "acc" : qos === 1 ? "warn" : "ok"}
          hint={L("客户端到 broker 这一跳", "on the client-to-broker hop alone")} />
        <Kpi label={L("一条 PUBLISH 字节", "One PUBLISH")} value={oneMsg} unit=" B"
          hint={L(`固定头 2 + 主题 ${sample.length + 2}${qos > 0 ? " + 报文 ID 2" : ""} + 载荷 ${payload}`, `2 fixed + ${sample.length + 2} topic${qos > 0 ? " + 2 packet id" : ""} + ${payload} payload`)} />
        <Kpi label={L("broker 入向", "Broker ingress")} value={big(brokerIn)} unit=" B/s" />
        <Kpi label={L("broker 出向", "Broker egress")} value={big(brokerOut)} unit=" B/s" tone={brokerOut > brokerIn * 4 ? "acc" : ""}
          hint={L(`${subs} 个订阅者 → 扇出 ${subs}×`, `${subs} subscribers → ${subs}× fan-out`)} />
        <Kpi label={L("保活开销", "Keep-alive traffic")} value={big(pingBytes)} unit=" B/s"
          hint={L(`${big(pubs)} 台设备每 ${keep} 秒一次心跳`, `${big(pubs)} devices pinging every ${keep} s`)} />
        <Kpi label={L("每天总流量", "Total per day")} value={big(dayBytes)} unit=" B" tone={dayBytes > 1e10 ? "acc" : ""} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("过滤器匹配到哪些主题", "Which topics this filter matches")}</Label>
          <table className="pr-table" style={{ marginTop: 6 }}>
            <tbody>
              {matches.map((m) => (
                <tr key={m.t} className={m.m ? "hl" : ""}>
                  <td style={{ textAlign: "left" }} className="pr-mono">{m.t}</td>
                  <td className={m.m ? "pos" : "lbl"}>{m.m ? L("匹配", "match") : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pr-note">{L(
            `匹配 ${matches.filter((m) => m.m).length} / ${TOPICS.length} 个主题。+ 只匹配一层,# 匹配剩下的全部层且只能出现在末尾;注意最后一行:通配符不会匹配以 $ 开头的系统主题,这是规范里专门规定的一条。`,
            `Matching ${matches.filter((m) => m.m).length} of ${TOPICS.length} topics. A + matches exactly one level; a # matches all remaining levels and may only appear last. Note the final row: wildcards never match topics beginning with $, a rule written into the specification.`)}</div>
          <div className="pr-btnrow">
            {["factory/#", "factory/+/+/temp", "factory/line1/#", "+/+/+/temp", "#"].map((f) => (
              <button key={f} className="btn pr-minibtn" onClick={() => setFilter(f)}>{f}</button>
            ))}
          </div>
        </div>
        <div>
          <Label>{L(`QoS ${qos} 的完整包序`, `The full packet flow at QoS ${qos}`)}</Label>
          <SeqDiagram w={420} actors={[L("发布者", "publisher"), "broker", L("订阅者", "subscriber")]} msgs={flows[qos]} />
          <div className="pr-note">{qos === 0
            ? L("QoS 0:一个包,发出即忘。broker 没收到你也不会知道——适合高频、可丢的遥测(下一条马上就来),不适合命令。",
              "QoS 0: one packet, fire and forget. You never learn that the broker missed it — right for high-rate telemetry where the next sample is a second away, wrong for commands.")
            : qos === 1
              ? L("QoS 1:发布 + PUBACK。如果 PUBACK 丢了,客户端会重发同一条(DUP 标志置位),于是订阅端可能收到两次。这就是「至少一次」的字面含义,而应用层必须能容忍重复。",
                "QoS 1: PUBLISH plus PUBACK. If the PUBACK is lost the client resends the same message with the DUP flag, so the subscriber may see it twice. That is what 'at least once' literally means, and the application must tolerate duplicates.")
              : L("QoS 2:四步握手保证不重复,代价是两个往返和 broker 侧的状态。它保证的仍然只是「到 broker」——订阅者那一跳是另一套独立的 QoS。",
                "QoS 2: a four-step handshake that removes duplicates at the cost of two round trips and state in the broker. It still guarantees only the hop to the broker — the subscriber hop runs its own, independent QoS.")}</div>
        </div>
      </div>

      <div className="pr-note" style={{ marginTop: 10 }}>
        {L(
          `注意「broker 出向」这一格:${subs} 个订阅者意味着每条消息被复制 ${subs} 份发出去。发布订阅的扇出是免费的错觉——它对发布者免费,对 broker 不是。一万台设备每分钟一条、五个订阅者,就是 ${big(brokerOut)} B/s 的出向流量,这决定了你需要几台 broker 以及是否需要共享订阅。`,
          `Read the egress tile: ${subs} subscribers means every message is copied ${subs} times on the way out. Fan-out in pub/sub is free only from the publisher's point of view, never from the broker's. Ten thousand devices at one message a minute with five subscribers is ${big(brokerOut)} B/s of egress, and that number decides how many brokers you run and whether you need shared subscriptions.`)}
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把过滤器改成 factory/# 再改成 #:匹配的主题数从三条跳到全部。生产环境里一个手滑的 # 会让一个调试用的客户端订阅到全公司的数据流,而 broker 会老老实实地全部发给它——所以 ACL 应该按主题前缀授权,不能只靠客户端自觉。",
          "Change the filter to factory/# and then to #: the match count jumps from three to everything. In production one careless # subscribes a debugging client to the entire company's traffic and the broker dutifully sends all of it — which is why ACLs must authorise by topic prefix rather than trusting the client.")}</Note>
        <Note mark="②">{L(
          "把 QoS 从 0 调到 2,看「一条消息的包数」从 1 变成 4。在按包计费的蜂窝网络上,这是四倍的账单;在电池设备上,这是四次收音机唤醒。QoS 2 应该用在「重复会造成实际损害」的地方(计费、开闸、转账),而不是默认打开。",
          "Take QoS from 0 to 2 and watch packets per message go from one to four. On a per-packet cellular plan that is four times the bill; on a battery device it is four radio wake-ups. QoS 2 belongs where a duplicate does real damage — billing, opening a gate, moving money — not switched on by default.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把保活间隔从 600 秒调到 10 秒,看保活开销那一格。心跳是唯一在设备完全空闲时仍然持续耗电的流量,而它的作用只有一个:让 broker 知道你还在。真实工程里保活值是「掉线检测延迟」与「电池」之间的直接交易——detection ≈ 1.5 × keepalive。",
          "Drag keep-alive from 600 s down to 10 s and watch the keep-alive tile. Heartbeats are the only traffic that continues while a device is completely idle, and they buy exactly one thing: the broker knowing you are alive. In practice the keep-alive value is a direct trade between detection delay and battery — detection ≈ 1.5 × keep-alive.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   IOT2 · pr14 — mqttStateLab: what survives an outage
   ========================================================= */
const MqttStateLabViz = () => {
  const L = useL();
  const [outage, setOutage] = React.useState(30);       // minutes the consumer is away
  const [rate, setRate] = React.useState(2);            // publishes per minute
  const [qos, setQos] = React.useState(1);
  const [clean, setClean] = React.useState(false);
  const [expiry, setExpiry] = React.useState(60);       // session expiry, minutes
  const [queueMax, setQueueMax] = React.useState(100);
  const [retained, setRetained] = React.useState(true);
  const [lwt, setLwt] = React.useState(true);
  const [keep, setKeep] = React.useState(60);           // device keep-alive, seconds
  const [devOut, setDevOut] = React.useState(10);       // device offline, minutes

  const produced = Math.round(outage * rate);
  const sessionKept = !clean && expiry >= outage;
  const queued = sessionKept && qos > 0 ? Math.min(queueMax, produced) : 0;
  const dropped = sessionKept && qos > 0 ? Math.max(0, produced - queueMax) : produced;
  const detect = lwt ? keep * 1.5 : null;
  const coldStart = retained ? 0 : 60 / rate;           // seconds a fresh dashboard waits

  // timeline: 0..T minutes
  const T = Math.max(outage + devOut + 20, 60);
  const evs = [
    { t: 5, l: L("消费端断开", "consumer drops"), c: C_ACC },
    { t: 5 + outage, l: L("消费端重连", "consumer returns"), c: C_OK },
    { t: 12, l: L("设备掉线", "device drops"), c: C_BAD },
    { t: 12 + (detect ? detect / 60 : 0), l: lwt ? L("遗嘱发布", "will published") : L("无人知道", "nobody knows"), c: lwt ? C_WARN : C_MUT },
    { t: 12 + devOut, l: L("设备回来", "device returns"), c: C_OK },
  ];

  return (
    <div>
      <VizHead idx="IOT2" title={L("断线台:保留、遗嘱、会话各自救回了什么", "Outage bench: what retain, will and session each rescue")} />
      <div className="viz-ctrl">
        <Slider label={L("消费端断线时长", "Consumer offline")} min={1} max={180} value={outage} onChange={setOutage} unit={L(" 分钟", " min")} />
        <Slider label={L("发布频率", "Publish rate")} min={1} max={60} value={rate} onChange={setRate} unit={L(" 条/分", "/min")} />
        <label><span>QoS</span><Seg value={String(qos)} onChange={(v) => setQos(parseInt(v))} options={[{ v: "0", l: "0" }, { v: "1", l: "1" }, { v: "2", l: "2" }]} /></label>
        <Toggle label={L("clean start(每次从零开始)", "clean start")} value={clean} onChange={setClean} />
        <Slider label={L("会话过期", "Session expiry")} min={0} max={240} step={5} value={expiry} onChange={setExpiry} unit={L(" 分钟", " min")} />
        <Slider label={L("broker 排队上限", "Broker queue limit")} min={0} max={1000} step={10} value={queueMax} onChange={setQueueMax} />
        <Toggle label={L("保留消息(retain)", "Retained messages")} value={retained} onChange={setRetained} />
        <Toggle label={L("遗嘱消息(LWT)", "Last will (LWT)")} value={lwt} onChange={setLwt} />
        <Slider label={L("设备保活", "Device keep-alive")} min={5} max={600} step={5} value={keep} onChange={setKeep} unit=" s" />
        <Slider label={L("设备掉线时长", "Device offline")} min={1} max={60} value={devOut} onChange={setDevOut} unit={L(" 分钟", " min")} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("断线期间产生", "Published during outage")} value={produced} unit={L(" 条", " msgs")} />
        <Kpi label={L("重连后补发", "Replayed on reconnect")} value={queued} unit={L(" 条", " msgs")} tone={queued ? "ok" : "acc"}
          hint={sessionKept ? (qos > 0 ? L("会话保留 + QoS≥1", "session kept, QoS ≥ 1") : L("QoS 0 不排队", "QoS 0 is never queued")) : L("会话已丢失", "session gone")} />
        <Kpi label={L("永久丢失", "Lost for good")} value={dropped} unit={L(" 条", " msgs")} tone={dropped ? "acc" : "ok"}
          hint={dropped && sessionKept ? L("队列上限溢出", "queue limit overflowed") : dropped ? L("没有会话可存", "no session to store them") : ""} />
        <Kpi label={L("掉线检测延迟", "Presence detection")} value={detect ? nf(detect, 0) : "∞"} unit={detect ? " s" : ""}
          tone={detect ? (detect > 120 ? "warn" : "ok") : "acc"} hint={lwt ? L("1.5 × 保活", "1.5 × keep-alive") : L("没有遗嘱:没人会被通知", "no will: nobody is told")} />
        <Kpi label={L("新看板的首屏等待", "New dashboard's first data")} value={retained ? L("立即", "instant") : nf(coldStart, 0)} unit={retained ? "" : " s"}
          tone={retained ? "ok" : "warn"} hint={retained ? L("保留消息直接给出最后状态", "the retained message hands over last state") : L("要等下一条发布", "it must wait for the next publish")} />
        <Kpi label={L("重复投递风险", "Duplicate risk")} value={qos === 1 ? L("有", "yes") : L("无", "no")} tone={qos === 1 ? "warn" : "ok"}
          hint={qos === 1 ? L("PUBACK 丢失会导致重发", "a lost PUBACK causes a resend") : qos === 2 ? L("四步握手去重", "the four-step handshake dedupes") : L("不重发", "never resent")} />
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("时间线", "Timeline")}</Label>
        <svg className="pr-svg" viewBox={`0 0 640 150`} width="100%">
          <line x1="40" x2="620" y1="40" y2="40" stroke="var(--hairline-strong)" />
          <text x="40" y="20" className="lab">{L("消费端(后端 / 看板)", "consumer (backend / dashboard)")}</text>
          <rect x={40 + (5 / T) * 580} y="30" width={(outage / T) * 580} height="20" fill={TONE_BG.bad} stroke={C_BAD} />
          <text x={40 + ((5 + outage / 2) / T) * 580} y="45" textAnchor="middle" className="lab" fill={C_BAD}>{L(`断线 ${outage} 分`, `offline ${outage} min`)}</text>
          <line x1="40" x2="620" y1="100" y2="100" stroke="var(--hairline-strong)" />
          <text x="40" y="80" className="lab">{L("设备(发布者)", "device (publisher)")}</text>
          <rect x={40 + (12 / T) * 580} y="90" width={(devOut / T) * 580} height="20" fill={TONE_BG.bad} stroke={C_BAD} />
          <text x={40 + ((12 + devOut / 2) / T) * 580} y="105" textAnchor="middle" className="lab" fill={C_BAD}>{L(`掉线 ${devOut} 分`, `offline ${devOut} min`)}</text>
          {lwt && (
            <g>
              <line x1={40 + ((12 + detect / 60) / T) * 580} x2={40 + ((12 + detect / 60) / T) * 580} y1="60" y2="120" stroke={C_WARN} strokeDasharray="3 3" />
              <text x={40 + ((12 + detect / 60) / T) * 580 + 4} y="130" className="lab" fill={C_WARN}>{L(`遗嘱 +${nf(detect, 0)}s`, `will +${nf(detect, 0)}s`)}</text>
            </g>
          )}
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <text key={f} x={40 + f * 580} y="145" textAnchor="middle" className="lab">{nf(f * T, 0)}′</text>
          ))}
        </svg>
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div className="pr-cell">
          <Label>{L("消费端重连后看到什么", "What the consumer sees on reconnect")}</Label>
          <div style={{ marginTop: 8 }}>
            <Note mark="→" tone={sessionKept ? "" : "bad"}>{clean
              ? L("clean start = true:broker 丢掉了订阅关系和队列。重连后必须重新订阅,而断线期间的消息一条都没有——包括那条报警。",
                "clean start = true: the broker discarded both the subscriptions and the queue. You must resubscribe, and not one message from the outage survives — including the alarm.")
              : expiry < outage
                ? L(`会话过期设为 ${expiry} 分钟,而断线 ${outage} 分钟:会话在你回来之前就被清掉了。会话过期必须大于你能容忍的最长断线时间。`,
                  `Session expiry is ${expiry} minutes and the outage is ${outage}: the session was cleaned up before you returned. Expiry must exceed the longest outage you intend to survive.`)
                : qos === 0
                  ? L("会话还在,但 QoS 0 的消息 broker 从不排队——「至多一次」意味着你不在的时候它就是丢了。要补发,发布端和订阅端都必须至少 QoS 1。",
                    "The session survives, but QoS 0 messages are never queued — 'at most once' means that while you were away they were simply dropped. Replay requires QoS 1 or higher on both the publish and the subscribe.")
                  : L(`会话保留、QoS ${qos}:broker 排了 ${queued} 条,重连后一次性推给你。注意这会造成一个突发流量峰值——一万个消费端同时回来时,这个峰值就是雪崩。`,
                    `Session kept at QoS ${qos}: the broker queued ${queued} messages and pushes them all at once on reconnect. Note the burst that creates — with ten thousand consumers returning together, that burst is the avalanche.`)}</Note>
            {dropped > 0 && sessionKept && (
              <Note mark="!" tone="bad">{L(
                `队列上限 ${queueMax} 条,而断线期间产生了 ${produced} 条:${dropped} 条被丢弃。丢的是最旧的还是最新的?不同 broker 行为不同,而这一点必须实测——对温度曲线丢最旧的可以接受,对报警丢最新的几乎总是错的。`,
                `The queue holds ${queueMax} while ${produced} were published: ${dropped} discarded. Oldest or newest? Brokers differ, and this must be measured rather than assumed — dropping the oldest is acceptable for a temperature curve and almost always wrong for alarms.`)}</Note>
            )}
          </div>
        </div>
        <div className="pr-cell">
          <Label>{L("设备掉线时,别人怎么知道", "How anyone learns the device dropped")}</Label>
          <div style={{ marginTop: 8 }}>
            <Note mark="→" tone={lwt ? "" : "bad"}>{lwt
              ? L(`遗嘱已注册:broker 在 ${nf(detect, 0)} 秒后(1.5 × 保活)以设备的名义发出 status=offline。配合保留消息,任何时候连上来的客户端都能立刻知道这台设备的真实状态。`,
                `A will is registered: after ${nf(detect, 0)} seconds (1.5 × keep-alive) the broker publishes status=offline on the device's behalf. Combined with retain, any client connecting at any moment learns the device's true state immediately.`)
              : L("没有遗嘱:设备就这么消失了,没有任何消息标记它离线。看板上它的最后一条数据会一直停在那里,而运维人员会在几个小时后才通过「这个值怎么没变过」发现问题。",
                "No will: the device simply vanishes with no message marking it offline. Its last reading sits on the dashboard indefinitely, and somebody notices hours later by wondering why a number never changes.")}</Note>
            <Note mark="→" tone={retained ? "" : "bad"}>{retained
              ? L("保留消息开着:新订阅者一订阅就拿到最后已知状态。但注意配套陷阱——如果设备发布 status=online 时带了 retain,而它异常掉线,那条「在线」会一直留在 broker 上骗人,除非遗嘱同样带 retain 覆盖它。",
                "Retain is on: a new subscriber receives the last known state the moment it subscribes. Note the paired trap — if the device published status=online with retain and then dropped, that 'online' sits on the broker lying to everyone unless the will also carries retain and overwrites it.")
              : L(`保留消息关着:一个刚打开的看板要等到下一次发布才有数据,平均 ${nf(coldStart, 0)} 秒。对一天上报四次的设备,这个等待是六个小时。`,
                `Retain is off: a freshly opened dashboard waits for the next publish, on average ${nf(coldStart, 0)} seconds. For a device that reports four times a day, that wait is six hours.`)}</Note>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把 clean start 打开:补发立刻变成 0。绝大多数教程示例代码里都是 clean_session=True,而绝大多数生产系统需要的是 False + 一个合适的会话过期——这个默认值的不匹配,是 IoT 后端「消息偶尔丢失」最常见的根因。",
          "Turn clean start on: replay drops to zero instantly. Nearly every tutorial's sample code sets clean_session=True while nearly every production system needs False with a sensible expiry. That mismatch in defaults is the most common root cause of 'we sometimes lose messages' in IoT backends.")}</Note>
        <Note mark="②">{L(
          "把队列上限调到 10、断线调到 60 分钟:大部分消息在 broker 里就被丢掉了,而客户端不会收到任何提示。要在设计阶段就回答:断多久算「可恢复」,超过之后的数据从哪里补(通常是设备侧的存储转发,见 EN1)。",
          "Set the queue to 10 and the outage to 60 minutes: most messages are dropped inside the broker and the client is never told. Answer this at design time: how long an outage counts as recoverable, and where the rest comes from afterwards — usually store-and-forward on the device, which is EN1.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把保活从 60 秒调到 600 秒:掉线检测延迟变成 15 分钟。对一台电池设备这是必要的省电,对一个门禁控制器这是不可接受的——保活值是按设备类别定的,不是全局一个值。",
          "Move keep-alive from 60 s to 600 s: presence detection becomes fifteen minutes. Necessary power saving on a battery sensor, unacceptable on a door controller — the keep-alive belongs to the device class, not to one global setting.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   IOT3 · pr15 — appPickLab: when not to use MQTT
   ========================================================= */
const AppPickLabViz = () => {
  const L = useL();
  const [payload, setPayload] = React.useState(20);
  const [perDay, setPerDay] = React.useState(96);
  const [battery, setBattery] = React.useState(true);
  const [downlink, setDownlink] = React.useState(false);
  const [browser, setBrowser] = React.useState(false);
  const [secure, setSecure] = React.useState(true);
  const [mAh, setMAh] = React.useState(2400);

  // per-report byte budget for each option, including its share of setup
  const opts = [
    {
      k: "mqtt", n: "MQTT" + (secure ? " / TLS" : ""), keepOpen: true, downlink: true, browserOk: false,
      setup: secure ? 4200 : 120, perMsg: payload + 30, keepPerDay: 86400 / 60 * 4,
      why: L("长连接、双向、生态最大;代价是必须维持连接与保活", "Long-lived, bidirectional, the largest ecosystem — at the price of holding a connection and paying keep-alive"),
    },
    {
      k: "coap", n: "CoAP" + (secure ? " / DTLS" : ""), keepOpen: false, downlink: false, browserOk: false,
      setup: secure ? 900 : 0, perMsg: payload + 24, keepPerDay: 0,
      why: L("UDP 上的 REST,4 字节头,无需保活;下行只能在上行之后的窗口里", "REST over UDP, a four-byte header, no keep-alive — downlink only in the window after an uplink"),
    },
    {
      k: "https", n: "HTTPS", keepOpen: false, downlink: false, browserOk: true,
      setup: secure ? 5200 : 300, perMsg: payload + 420, keepPerDay: 0,
      why: L("到处都能用、可缓存、可断点续传;头部巨大,不适合高频小报文", "Works everywhere, cacheable, resumable — enormous headers, wrong for frequent small reports"),
    },
    {
      k: "ws", n: "WebSocket" + (secure ? " / TLS" : ""), keepOpen: true, downlink: true, browserOk: true,
      setup: secure ? 5400 : 500, perMsg: payload + 14, keepPerDay: 86400 / 30 * 4,
      why: L("浏览器里唯一的长连接选择;设备侧没有 MQTT 的会话与 QoS 语义", "The only long-lived option in a browser; on the device side it lacks MQTT's session and QoS semantics"),
    },
  ];

  // a connection is set up once per day if the link is held open, else per report
  const rows = opts.map((o) => {
    const setups = o.keepOpen ? 1 : perDay;
    const bytes = setups * o.setup + perDay * o.perMsg + (o.keepOpen ? o.keepPerDay : 0);
    // radio energy: LTE-M ~0.15 mJ/byte, plus 20 mJ per wake-up
    const wakeups = o.keepOpen ? perDay + 86400 / 60 : perDay;
    const mJ = bytes * 0.15 + wakeups * 20;
    const years = (mAh * 3.6 * 3.7) / Math.max(0.001, mJ / 1000) / 365;
    const fails = [];
    if (downlink && !o.downlink) fails.push(L("无法随时下行", "no downlink on demand"));
    if (browser && !o.browserOk) fails.push(L("浏览器里用不了", "not available in a browser"));
    if (battery && years < 1) fails.push(L("电池撑不到一年", "under one year of battery"));
    return { ...o, bytes, mJ, years, fails };
  });
  const ok = rows.filter((r) => !r.fails.length);
  const best = (ok.length ? ok : rows).slice().sort((a, b) => (battery ? b.years - a.years : a.bytes - b.bytes))[0];

  return (
    <div>
      <VizHead idx="IOT3" title={L("选型台:用每天字节数和电池年限说话", "Selection bench: argued in bytes per day and battery years")} />
      <div className="viz-ctrl">
        <Slider label={L("每次上报载荷", "Payload per report")} min={2} max={512} value={payload} onChange={setPayload} unit=" B" />
        <Slider label={L("每天上报次数", "Reports per day")} min={1} max={2880} value={perDay} onChange={setPerDay} fmt={(v) => big(v)} />
        <Toggle label={L("电池供电", "Battery powered")} value={battery} onChange={setBattery} />
        <Toggle label={L("需要随时下行", "Needs downlink at any time")} value={downlink} onChange={setDownlink} />
        <Toggle label={L("需要在浏览器里用", "Must run in a browser")} value={browser} onChange={setBrowser} />
        <Toggle label={L("加密", "Encrypted")} value={secure} onChange={setSecure} />
        <Slider label={L("电池容量", "Battery")} min={220} max={19000} step={20} value={mAh} onChange={setMAh} unit=" mAh" />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("推荐", "Recommended")} value={best.n} tone={best.fails.length ? "acc" : "ok"} />
        <Kpi label={L("每天字节", "Bytes per day")} value={big(best.bytes)} unit=" B" />
        <Kpi label={L("估算电池寿命", "Battery life")} value={nf(best.years, 2)} unit={L(" 年", " yr")} tone={best.years < 1 ? "acc" : best.years < 2 ? "warn" : "ok"} />
        <Kpi label={L("与最差方案之比", "Versus the worst option")} value={`${nf(Math.max(...rows.map((r) => r.bytes)) / best.bytes, 1)}×`}
          hint={L("同样的数据,不同的账单", "same data, different bill")} />
      </div>

      <div style={{ marginTop: 14 }}>
        <table className="pr-table">
          <thead><tr><th>{L("协议", "Protocol")}</th><th>{L("每次建连", "Setup")}</th><th>{L("每条消息", "Per message")}</th><th>{L("每天字节", "Bytes/day")}</th><th>{L("每天能耗", "Energy/day")}</th><th>{L("电池", "Battery")}</th><th>{L("限制", "Blockers")}</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k} className={r.k === best.k ? "hl" : ""}>
                <td className="pr-mono" style={{ textAlign: "left" }}>{r.n}</td>
                <td>{big(r.setup)} B</td>
                <td>{r.perMsg} B</td>
                <td className={r.bytes === Math.min(...rows.map((x) => x.bytes)) ? "pos" : ""}>{big(r.bytes)}</td>
                <td>{nf(r.mJ / 1000, 2)} J</td>
                <td className={r.years < 1 ? "neg" : "pos"}>{nf(r.years, 2)} {L("年", "yr")}</td>
                <td className="neg" style={{ whiteSpace: "normal", textAlign: "left" }}>{r.fails.length ? r.fails.join(" · ") : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pr-note">{best.why}</div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把上报次数设成 4(一天四次)、载荷 20 字节:MQTT 的保活流量比数据本身大得多,而 CoAP 因为不需要维持连接,每天字节数只有 MQTT 的几分之一。这就是水表、气表几乎都用 CoAP 或 NB-IoT 私有协议的原因。",
          "Set four reports a day with a 20-byte payload: MQTT's keep-alive traffic dwarfs the data, while CoAP, needing no held connection, spends a fraction of the bytes. That is why water and gas meters run CoAP or a carrier's NB-IoT protocol rather than MQTT.")}</Note>
        <Note mark="②">{L(
          "把上报次数拉到 1440(每分钟一次)并打开「需要随时下行」:结论反过来了——MQTT 的一次建连摊薄到一千多条消息上,每条只要三十几字节,而 HTTPS 每条都要重新握手。频率决定一切。",
          "Take it to 1440 reports (once a minute) and require downlink: the conclusion inverts. MQTT amortises one setup across a thousand messages at thirty-odd bytes each, while HTTPS handshakes every time. Frequency decides everything.")}</Note>
        <Note mark="③" tone="acc">{L(
          "打开「需要在浏览器里用」:MQTT 和 CoAP 直接出局——浏览器里没有原生 MQTT,也没有 UDP。这就是 MQTT over WebSocket 存在的全部原因,而它并不改变设备侧的选择:设备走 MQTT,浏览器走 WebSocket,broker 在中间转。",
          "Require a browser and both MQTT and CoAP are disqualified — a browser offers neither native MQTT nor UDP. That is the entire reason MQTT over WebSocket exists, and it does not change the device-side choice: devices speak MQTT, browsers speak WebSocket, the broker bridges.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   RF1 · pr16 — bleLab: keeping the radio off
   ========================================================= */
const BleLabViz = () => {
  const L = useL();
  const [advInt, setAdvInt] = React.useState(200);      // ms
  const [connInt, setConnInt] = React.useState(50);     // ms
  const [latency, setLatency] = React.useState(0);      // slave latency (events skipped)
  const [mtu, setMtu] = React.useState(23);
  const [notifPerS, setNotifPerS] = React.useState(2);
  const [connected, setConnected] = React.useState(true);
  const [txPower, setTxPower] = React.useState(0);      // dBm

  // current model: a radio event costs ~ (0.6 ms on-air + 0.4 ms overhead) at 7 mA
  const evtMs = 1.1 + (mtu > 23 ? 0.4 : 0);
  const iRadio = 7 + txPower * 0.35;                    // mA while on
  const iSleep = 0.0025;                                // mA
  const effInterval = connInt * (latency + 1);
  const dutyConn = evtMs / effInterval;
  const dutyAdv = (evtMs * 3) / advInt;                 // 3 advertising channels
  const iAvg = connected ? iSleep + iRadio * dutyConn : iSleep + iRadio * dutyAdv;
  const cr2032 = 225;                                   // mAh usable
  const days = cr2032 / iAvg / 24;

  const payloadPerEvt = Math.max(0, mtu - 3);
  const maxThroughput = (payloadPerEvt * 4) / (connInt / 1000);   // ~4 packets per event
  const needThroughput = notifPerS * payloadPerEvt;
  const downlinkLatency = effInterval;
  const discovery = advInt * 1.6;

  const curve = React.useMemo(() => Array.from({ length: 26 }, (_, i) => {
    const ci = 7.5 + i * 40;
    return iSleep + iRadio * (evtMs / (ci * (latency + 1)));
  }), [evtMs, iRadio, latency]);

  const GATT = [
    { s: "Battery Service 0x180F", c: "Battery Level 0x2A19", p: "Read, Notify", v: "1 B" },
    { s: "Environmental 0x181A", c: "Temperature 0x2A6E", p: "Read, Notify", v: "2 B (0.01 °C)" },
    { s: "Environmental 0x181A", c: "Humidity 0x2A6F", p: "Read, Notify", v: "2 B" },
    { s: "Custom 0xFFF0", c: "Command 0xFFF1", p: "Write, Write No Rsp", v: "≤ " + payloadPerEvt + " B" },
    { s: "Custom 0xFFF0", c: "Stream 0xFFF2", p: "Notify", v: "≤ " + payloadPerEvt + " B" },
  ];

  return (
    <div>
      <VizHead idx="RF1" title={L("BLE 台:间隔、延迟、电流三者是同一个旋钮", "BLE bench: interval, latency and current are one knob")} />
      <div className="viz-ctrl">
        <Toggle label={L("已连接(否则在广播)", "Connected (otherwise advertising)")} value={connected} onChange={setConnected} />
        <Slider label={L("广播间隔", "Advertising interval")} min={20} max={2000} step={20} value={advInt} onChange={setAdvInt} unit=" ms" />
        <Slider label={L("连接间隔", "Connection interval")} min={7.5} max={1000} step={7.5} value={connInt} onChange={setConnInt} unit=" ms" />
        <Slider label={L("从机延迟(可跳过的事件数)", "Slave latency (events skipped)")} min={0} max={30} value={latency} onChange={setLatency} />
        <Slider label={L("ATT MTU", "ATT MTU")} min={23} max={247} value={mtu} onChange={setMtu} unit=" B" />
        <Slider label={L("每秒通知条数", "Notifications per second")} min={0} max={50} value={notifPerS} onChange={setNotifPerS} />
        <Slider label={L("发射功率", "TX power")} min={-20} max={8} step={4} value={txPower} onChange={setTxPower} unit=" dBm" />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("平均电流", "Average current")} value={nf(iAvg * 1000, 1)} unit=" µA" tone={iAvg > 0.1 ? "acc" : iAvg > 0.03 ? "warn" : "ok"} />
        <Kpi label={L("CR2032 能撑", "CR2032 lasts")} value={days > 365 ? nf(days / 365, 2) : nf(days, 0)} unit={days > 365 ? L(" 年", " yr") : L(" 天", " d")}
          tone={days < 90 ? "acc" : days < 365 ? "warn" : "ok"} hint="225 mAh" />
        <Kpi label={L("有效连接间隔", "Effective interval")} value={nf(effInterval, 0)} unit=" ms"
          hint={L(`连接间隔 × (从机延迟+1)`, `interval × (latency + 1)`)} />
        <Kpi label={L("下行延迟", "Downlink latency")} value={nf(downlinkLatency, 0)} unit=" ms" tone={downlinkLatency > 400 ? "acc" : downlinkLatency > 150 ? "warn" : "ok"}
          hint={L("按一下按钮到设备响应", "press a button, wait this long")} />
        <Kpi label={L("理论吞吐", "Theoretical throughput")} value={nf(maxThroughput / 1024, 1)} unit=" KB/s"
          hint={L(`MTU ${mtu} → 每包 ${payloadPerEvt} B`, `MTU ${mtu} → ${payloadPerEvt} B per packet`)} />
        <Kpi label={L("需求 vs 能力", "Demand vs capacity")} value={needThroughput <= maxThroughput ? L("够", "fits") : L("不够", "over")}
          tone={needThroughput <= maxThroughput ? "ok" : "acc"} hint={L(`需要 ${nf(needThroughput, 0)} B/s`, `needs ${nf(needThroughput, 0)} B/s`)} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("连接间隔 → 平均电流(µA)", "Connection interval → average current (µA)")}</Label>
          <LinePlot w={430} h={190} yMin={0}
            series={[{ pts: curve.map((v) => v * 1000), color: C_ACC }]}
            marker={clamp(Math.round((connInt - 7.5) / 40), 0, 25)}
            xTicks={[{ i: 0, l: "7.5ms" }, { i: 12, l: "488ms" }, { i: 25, l: "1s" }]}
            xLabel={L("连接间隔", "interval")} yLabel="µA" fmtY={(v) => nf(v, 0)} />
          <div className="pr-note">{L(
            "这条曲线是双曲线:间隔翻倍,电流减半,而下行延迟同样翻倍。BLE 的省电从来不是「优化」,它是把响应速度卖掉换来的,而卖多少是产品决策,不是工程决策。",
            "The curve is a hyperbola: double the interval, halve the current, double the downlink latency. Saving power in BLE is never an optimisation — it is responsiveness sold for current, and how much to sell is a product decision, not an engineering one.")}</div>
        </div>
        <div>
          <Label>{L("一张真实的 GATT 表", "A real GATT table")}</Label>
          <table className="pr-table" style={{ marginTop: 6 }}>
            <thead><tr><th>{L("服务", "Service")}</th><th>{L("特征", "Characteristic")}</th><th>{L("属性", "Properties")}</th><th>{L("值", "Value")}</th></tr></thead>
            <tbody>
              {GATT.map((g, i) => (
                <tr key={i}>
                  <td className="pr-mono" style={{ textAlign: "left", fontSize: 11 }}>{g.s}</td>
                  <td className="pr-mono" style={{ textAlign: "left", fontSize: 11 }}>{g.c}</td>
                  <td className="lbl" style={{ fontSize: 11 }}>{g.p}</td>
                  <td style={{ fontSize: 11 }}>{g.v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pr-note">{mtu === 23
            ? L("MTU 还是默认的 23:每个通知只能带 20 字节有效载荷。绝大多数「BLE 太慢」的抱怨都止于这一行——连接后第一件事应该是协商 MTU(以及数据长度扩展)。",
              "MTU is still the default 23, leaving 20 usable bytes per notification. Most complaints that 'BLE is slow' end at this line — the first thing to do after connecting is negotiate the MTU (and data length extension).")
            : L(`MTU 已协商到 ${mtu}:每个通知能带 ${payloadPerEvt} 字节,吞吐提高了 ${nf((mtu - 3) / 20, 1)} 倍。注意手机端未必答应你要的值,协商结果要以回调里的实际值为准。`,
              `MTU negotiated to ${mtu}: ${payloadPerEvt} bytes per notification, ${nf((mtu - 3) / 20, 1)}× the throughput. Note the phone may not grant what you asked — always use the value returned in the callback.`)}</div>
        </div>
      </div>

      <div className="pr-note" style={{ marginTop: 10 }}>
        {!connected && L(`未连接状态:每 ${advInt} ms 在三个广播信道上各发一次,平均发现时间约 ${nf(discovery, 0)} ms。广播间隔既决定被发现的快慢,也决定待机电流——一个常年在货架上等着被扫到的标签,和一个一天被连一次的传感器,应该用完全不同的广播间隔。`,
          `Not connected: three advertising channels every ${advInt} ms, mean discovery about ${nf(discovery, 0)} ms. The advertising interval sets both how fast you are found and your standby current — a tag waiting on a shelf and a sensor connected once a day should not use the same value.`)}
        {connected && latency > 0 && L(`从机延迟 = ${latency}:外设可以连续跳过 ${latency} 个连接事件不应答,于是平均电流按 (延迟+1) 分之一下降,而主机发下来的命令最多要等 ${nf(effInterval, 0)} ms。注意:外设自己有数据要发时可以立刻在下一个事件醒来,所以上行不受影响——这就是从机延迟比直接放大连接间隔更聪明的地方。`,
          `Slave latency = ${latency}: the peripheral may skip that many connection events, dividing average current by (latency + 1), while a command from the central waits up to ${nf(effInterval, 0)} ms. Crucially the peripheral may wake at the very next event when it has something to send, so uplink is unaffected — which is why slave latency beats simply enlarging the connection interval.`)}
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把连接间隔从 50 ms 拉到 500 ms:电流掉了十倍,而按钮响应从 50 ms 变成半秒——用户会觉得设备坏了。这是 BLE 产品里最常见的争论,而它有一个漂亮的解法:平时用大间隔 + 从机延迟,有交互时临时申请连接参数更新。",
          "Take the connection interval from 50 ms to 500 ms: ten times less current, and a button that responds in half a second — users will call it broken. This is the most common argument in a BLE product, and it has an elegant answer: run a long interval with slave latency, and request a connection parameter update while the user is interacting.")}</Note>
        <Note mark="②">{L(
          "把 MTU 从 23 调到 185:理论吞吐提高约九倍,而平均电流几乎没变——因为电流花在「唤醒收音机」上,不在「多传几十字节」上。这是 BLE 优化的第一原则:减少事件数,而不是减少字节数。",
          "Raise the MTU from 23 to 185: about nine times the throughput at almost unchanged current, because the current is spent waking the radio rather than moving a few dozen more bytes. That is the first principle of BLE optimisation — reduce the number of events, not the number of bytes.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把发射功率从 0 dBm 调到 +8 dBm:覆盖变远,平均电流上升。但注意曲线的形状——在低占空比下,发射功率对电池的影响远小于连接间隔。先调间隔,再调功率,这个顺序能省下大量无效的功耗优化工作。",
          "Raise TX power from 0 to +8 dBm: more range, more average current. But note the shape — at a low duty cycle, TX power matters far less to the battery than the connection interval. Tune the interval first and the power second, and you will skip a great deal of futile power optimisation.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   RF2 · pr17 — loraLab: time on air is the whole budget
   ========================================================= */
function loraToA(sf, bwKhz, cr, pl, preamble = 8, crc = true, ih = false) {
  const bw = bwKhz * 1000;
  const tSym = (2 ** sf) / bw;                                  // seconds
  const de = (sf >= 11 && bwKhz === 125) ? 1 : 0;
  const num = 8 * pl - 4 * sf + 28 + (crc ? 16 : 0) - (ih ? 20 : 0);
  const den = 4 * (sf - 2 * de);
  const nPayload = 8 + Math.max(Math.ceil(num / den) * (cr + 4), 0);
  const tPre = (preamble + 4.25) * tSym;
  const tPay = nPayload * tSym;
  return { tSym, nPayload, toa: (tPre + tPay) * 1000 };          // ms
}
const LoraLabViz = () => {
  const L = useL();
  const [sf, setSf] = React.useState(7);
  const [bw, setBw] = React.useState(125);
  const [cr, setCr] = React.useState(1);
  const [pl, setPl] = React.useState(20);
  const [duty, setDuty] = React.useState(1);
  const [wanted, setWanted] = React.useState(96);
  const [mAh, setMAh] = React.useState(2600);
  const [tx, setTx] = React.useState(14);

  const r = loraToA(sf, bw, cr, pl);
  const toaS = r.toa / 1000;
  const maxPerDay = Math.floor((86400 * duty / 100) / toaS);
  const bitrate = sf * (bw * 1000) / (2 ** sf) * (4 / (4 + cr));
  const feasible = wanted <= maxPerDay;
  const silence = toaS * (100 / duty - 1);
  // link budget: sensitivity ≈ -174 + 10log10(BW) + NF + SNRlimit
  const snrLimit = [-7.5, -10, -12.5, -15, -17.5, -20][sf - 7];
  const sens = -174 + 10 * Math.log10(bw * 1000) + 6 + snrLimit;
  const budget = tx - sens;                                      // dB path loss allowed
  // free-space-ish urban model: PL = 128.1 + 37.6 log10(km)
  const rangeKm = 10 ** ((budget - 128.1) / 37.6);
  // energy: TX at ~120 mA for the airtime, plus 25 mJ wake
  const mJPerMsg = 120 * 3.3 * toaS + 25;
  const years = (mAh * 3.6 * 3.7) / Math.max(0.001, (mJPerMsg * Math.min(wanted, maxPerDay)) / 1000) / 365;

  const sweep = React.useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const s = 7 + i;
    const rr = loraToA(s, bw, cr, pl);
    return { sf: s, toa: rr.toa, perDay: Math.floor((86400 * duty / 100) / (rr.toa / 1000)) };
  }), [bw, cr, pl, duty]);

  return (
    <div>
      <VizHead idx="RF2" title={L("LoRa 台:空中时间就是全部预算", "LoRa bench: time on air is the entire budget")} />
      <div className="viz-ctrl">
        <Slider label={L("扩频因子 SF", "Spreading factor")} min={7} max={12} value={sf} onChange={setSf} fmt={(v) => `SF${v}`} />
        <Choice label={L("带宽", "Bandwidth")} value={String(bw)} onChange={(v) => setBw(parseInt(v))}
          options={[125, 250, 500].map((b) => ({ v: String(b), l: `${b} kHz` }))} />
        <Choice label={L("编码率", "Coding rate")} value={String(cr)} onChange={(v) => setCr(parseInt(v))}
          options={[1, 2, 3, 4].map((c) => ({ v: String(c), l: `4/${4 + c}` }))} />
        <Slider label={L("载荷", "Payload")} min={1} max={51} value={pl} onChange={setPl} unit=" B" />
        <Slider label={L("占空比限制", "Duty cycle limit")} min={0.1} max={10} step={0.1} value={duty} onChange={setDuty} unit="%" />
        <Slider label={L("想要的每日上报数", "Reports you want per day")} min={1} max={2000} value={wanted} onChange={setWanted} fmt={(v) => big(v)} />
        <Slider label={L("发射功率", "TX power")} min={2} max={20} value={tx} onChange={setTx} unit=" dBm" />
        <Slider label={L("电池容量", "Battery")} min={220} max={19000} step={20} value={mAh} onChange={setMAh} unit=" mAh" />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("空中时间", "Time on air")} value={nf(r.toa, 1)} unit=" ms" tone={r.toa > 400 ? "acc" : r.toa > 150 ? "warn" : "ok"}
          hint={L(`${r.nPayload} 个符号 · 每符号 ${nf(r.tSym * 1000, 2)} ms`, `${r.nPayload} symbols · ${nf(r.tSym * 1000, 2)} ms each`)} />
        <Kpi label={L("每天最多能发", "Max messages per day")} value={big(maxPerDay)} tone={feasible ? "ok" : "acc"}
          hint={L(`占空比 ${duty}%`, `${duty}% duty cycle`)} />
        <Kpi label={L("发一条要静默", "Silence after each")} value={nf(silence, 1)} unit=" s"
          hint={L("法规强制,不是建议", "mandated by regulation, not advice")} />
        <Kpi label={L("等效比特率", "Effective bit rate")} value={nf(bitrate, 0)} unit=" bit/s" />
        <Kpi label={L("接收灵敏度", "Sensitivity")} value={nf(sens, 1)} unit=" dBm"
          hint={L(`链路预算 ${nf(budget, 0)} dB`, `link budget ${nf(budget, 0)} dB`)} />
        <Kpi label={L("城区估算距离", "Urban range estimate")} value={nf(rangeKm, 2)} unit=" km" tone="ok" />
        <Kpi label={L("电池寿命", "Battery life")} value={nf(years, 1)} unit={L(" 年", " yr")} tone={years < 2 ? "warn" : "ok"} />
        <Kpi label={L("目标可行吗", "Is your target feasible")} value={feasible ? L("可行", "yes") : L("不可行", "no")} tone={feasible ? "ok" : "acc"}
          hint={feasible ? L(`余量 ${big(maxPerDay - wanted)} 条`, `${big(maxPerDay - wanted)} to spare`) : L(`超出 ${big(wanted - maxPerDay)} 条`, `${big(wanted - maxPerDay)} over`)} />
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("同一条消息,六种扩频因子", "The same message at six spreading factors")}</Label>
        <table className="pr-table" style={{ marginTop: 6 }}>
          <thead><tr><th>SF</th><th>{L("空中时间", "Time on air")}</th><th>{L("相对 SF7", "vs SF7")}</th><th>{L("每天可发", "Per day")}</th><th>{L("灵敏度", "Sensitivity")}</th><th>{L("覆盖", "Range")}</th></tr></thead>
          <tbody>
            {sweep.map((s, i) => {
              const sn = [-7.5, -10, -12.5, -15, -17.5, -20][i];
              const se = -174 + 10 * Math.log10(bw * 1000) + 6 + sn;
              const rk = 10 ** ((tx - se - 128.1) / 37.6);
              return (
                <tr key={s.sf} className={s.sf === sf ? "hl" : ""}>
                  <td className="pr-mono">SF{s.sf}</td>
                  <td>{nf(s.toa, 1)} ms</td>
                  <td className={s.sf > 10 ? "neg" : ""}>{nf(s.toa / sweep[0].toa, 1)}×</td>
                  <td>{big(s.perDay)}</td>
                  <td>{nf(se, 1)} dBm</td>
                  <td className="pos">{nf(rk, 2)} km</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="pr-note">{L(
          "这张表就是整个 LPWAN 工程的核心取舍:SF 每加一档,覆盖变远约 2.5 dB,空中时间大约翻倍,每天能发的条数大约减半。ADR(自适应速率)做的就是让每台设备用它能用的最小 SF——离网关近的设备用 SF7,远的用 SF12,而不是全网统一。",
          "This table is the central trade of all LPWAN engineering: each step of SF buys about 2.5 dB of link budget, roughly doubles the airtime and roughly halves the daily message budget. Adaptive data rate exists to put every device on the lowest SF it can use — SF7 near the gateway, SF12 at the edge, never one setting for the whole network.")}</div>
      </div>

      <div className="pr-note" style={{ marginTop: 10 }}>
        {!feasible && L(
          `你要的 ${big(wanted)} 条/天在 SF${sf} 下做不到:上限是 ${big(maxPerDay)} 条。三条出路,按优先级排:先压载荷(${pl} → ${Math.max(1, Math.round(pl / 2))} 字节能省约 ${pct(1 - loraToA(sf, bw, cr, Math.max(1, Math.round(pl / 2))).toa / r.toa)} 空中时间),再考虑降 SF(需要网关更近或天线更好),最后才是改上报频率。`,
          `Your ${big(wanted)} messages a day are impossible at SF${sf}: the ceiling is ${big(maxPerDay)}. Three ways out, in order: shrink the payload (${pl} → ${Math.max(1, Math.round(pl / 2))} bytes saves about ${pct(1 - loraToA(sf, bw, cr, Math.max(1, Math.round(pl / 2))).toa / r.toa)} of airtime), then lower the SF (which needs a closer gateway or a better antenna), and only then reduce the reporting rate.`)}
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把 SF 从 7 拉到 12:空中时间从几十毫秒涨到一秒多,每天能发的条数掉到个位数。任何 LoRaWAN 方案在写需求文档之前必须先做这一步算术——「每 5 分钟上报一次」在 SF12 上是违法的(超占空比),不是「性能不好」。",
          "Drag SF from 7 to 12: airtime goes from tens of milliseconds to over a second and the daily budget falls to single digits. Every LoRaWAN design must do this arithmetic before the requirements document — 'report every five minutes' at SF12 is not slow, it is illegal (over duty cycle).")}</Note>
        <Note mark="②">{L(
          "把载荷从 50 字节压到 10 字节:空中时间几乎减半。这就是为什么 CBOR 或者手工位打包在 LoRaWAN 上的收益远大于在以太网上——你省下的不是带宽,是法规允许你占用的时间。",
          "Squeeze the payload from 50 bytes to 10 and airtime nearly halves. This is why CBOR or hand-rolled bit packing pays far better on LoRaWAN than on Ethernet — what you save is not bandwidth, it is the time the regulator lets you occupy.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把占空比从 1% 调到 10%(某些频段/地区允许):每天能发的条数涨十倍。这提醒一件事:占空比是法规参数,不是设备参数——同一个硬件在不同频段、不同国家能发的条数完全不同,而这必须在产品定义阶段就查清楚。",
          "Move the duty cycle from 1% to 10% (allowed in some bands and regions) and the budget multiplies by ten. Which is the reminder: duty cycle is a regulatory parameter, not a device one — the same hardware is allowed a completely different number of messages in another band or country, and that must be checked while the product is still being defined.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   RF3 · pr18 — meshLab: hops, batteries and who forwards
   ========================================================= */
const MeshLabViz = () => {
  const L = useL();
  const [nodes, setNodes] = React.useState(40);
  const [routerPct, setRouterPct] = React.useState(40);
  const [radius, setRadius] = React.useState(26);      // % of the field
  const [linkQ, setLinkQ] = React.useState(92);        // per-hop delivery, %
  const [hopMs, setHopMs] = React.useState(18);
  const [seed, setSeed] = React.useState(4);

  const graph = React.useMemo(() => {
    const r = rng(seed * 9176 + 13);
    const pts = Array.from({ length: nodes }, (_, i) => ({
      x: i === 0 ? 50 : r() * 100, y: i === 0 ? 50 : r() * 100,
      router: i === 0 ? true : r() * 100 < routerPct,
    }));
    // adjacency: two nodes connect if within radius AND at least one can forward
    const adj = pts.map(() => []);
    for (let i = 0; i < nodes; i++) {
      for (let j = i + 1; j < nodes; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d <= radius && (pts[i].router || pts[j].router)) { adj[i].push(j); adj[j].push(i); }
      }
    }
    // BFS from the gateway (node 0), but only routers relay
    const hops = new Array(nodes).fill(-1);
    hops[0] = 0;
    const q = [0];
    while (q.length) {
      const u = q.shift();
      if (u !== 0 && !pts[u].router) continue;                    // end devices do not forward
      adj[u].forEach((v) => { if (hops[v] < 0) { hops[v] = hops[u] + 1; q.push(v); } });
    }
    return { pts, adj, hops };
  }, [nodes, routerPct, radius, seed]);

  const reachable = graph.hops.filter((h) => h >= 0).length;
  const orphans = nodes - reachable;
  const maxHop = Math.max(...graph.hops);
  const avgHop = graph.hops.filter((h) => h > 0).reduce((s, h) => s + h, 0) / Math.max(1, reachable - 1);
  const q = linkQ / 100;
  const pdrOf = (h) => (h < 0 ? 0 : q ** h);
  const avgPdr = graph.hops.filter((h) => h > 0).reduce((s, h) => s + pdrOf(h), 0) / Math.max(1, reachable - 1);
  const latency = avgHop * hopMs;
  const worstLatency = maxHop * hopMs;
  const routers = graph.pts.filter((p) => p.router).length;

  // battery: a router keeps its radio on; an end device wakes to report
  const routerDays = 2400 / 22 / 24;                              // 22 mA always-on
  const endDays = 2400 / 0.02 / 24;
  const hist = React.useMemo(() => {
    const h = new Array(Math.max(1, maxHop + 1)).fill(0);
    graph.hops.forEach((x) => { if (x >= 0) h[x]++; });
    return h;
  }, [graph, maxHop]);

  return (
    <div>
      <VizHead idx="RF3" title={L("网状台:每多一跳,延迟加一次,可靠性乘一次", "Mesh bench: each hop adds latency and multiplies loss")} />
      <div className="viz-ctrl">
        <Slider label={L("节点数", "Nodes")} min={8} max={120} value={nodes} onChange={setNodes} />
        <Slider label={L("常供电路由节点比例", "Mains-powered routers")} min={5} max={100} value={routerPct} onChange={setRouterPct} unit="%" />
        <Slider label={L("单跳覆盖半径", "Per-hop radio range")} min={12} max={60} value={radius} onChange={setRadius} unit="%" />
        <Slider label={L("单跳成功率", "Per-hop delivery")} min={70} max={100} value={linkQ} onChange={setLinkQ} unit="%" />
        <Slider label={L("单跳延迟", "Per-hop latency")} min={4} max={120} value={hopMs} onChange={setHopMs} unit=" ms" />
        <Slider label={L("拓扑随机种子", "Topology seed")} min={1} max={12} value={seed} onChange={setSeed} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("接入网络", "Joined the network")} value={`${reachable} / ${nodes}`} tone={orphans ? "acc" : "ok"}
          hint={orphans ? L(`${orphans} 个孤儿节点`, `${orphans} orphaned`) : L("全部可达", "all reachable")} />
        <Kpi label={L("平均跳数", "Average hops")} value={nf(avgHop, 2)} hint={L(`最深 ${maxHop} 跳`, `deepest ${maxHop} hops`)} />
        <Kpi label={L("端到端送达率", "End-to-end delivery")} value={pct1(avgPdr)} tone={avgPdr < 0.8 ? "acc" : avgPdr < 0.95 ? "warn" : "ok"}
          hint={L(`单跳 ${linkQ}% 的 ${nf(avgHop, 1)} 次方`, `${linkQ}% raised to ${nf(avgHop, 1)}`)} />
        <Kpi label={L("平均延迟", "Average latency")} value={nf(latency, 0)} unit=" ms" hint={L(`最坏 ${nf(worstLatency, 0)} ms`, `worst ${nf(worstLatency, 0)} ms`)} />
        <Kpi label={L("路由节点", "Routers")} value={routers} hint={L("必须常供电", "must be mains powered")} />
        <Kpi label={L("如果路由节点用电池", "If a router ran on battery")} value={nf(routerDays, 1)} unit={L(" 天", " d")} tone="acc"
          hint={L(`终端节点能撑 ${nf(endDays / 365, 1)} 年`, `an end device lasts ${nf(endDays / 365, 1)} years`)} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("拓扑(方块 = 网关,实心 = 路由节点,空心 = 终端)", "Topology (square = gateway, filled = router, hollow = end device)")}</Label>
          <div className="pr-topo-wrap" style={{ marginTop: 6 }}>
            <svg className="pr-topo-svg" viewBox="0 0 220 160">
              {graph.pts.map((p, i) => graph.adj[i].filter((j) => j > i).map((j) => (
                <line key={`${i}-${j}`} x1={10 + p.x * 2} y1={10 + p.y * 1.4} x2={10 + graph.pts[j].x * 2} y2={10 + graph.pts[j].y * 1.4}
                  stroke="var(--hairline)" strokeWidth="0.6" />
              )))}
              {graph.pts.map((p, i) => {
                const h = graph.hops[i];
                const col = h < 0 ? C_BAD : h === 0 ? C_ACC : p.router ? C_PRI : C_MUT;
                return i === 0
                  ? <rect key={i} x={10 + p.x * 2 - 4} y={10 + p.y * 1.4 - 4} width="8" height="8" fill={C_ACC} />
                  : <circle key={i} cx={10 + p.x * 2} cy={10 + p.y * 1.4} r={p.router ? 3.2 : 2.4}
                    fill={p.router ? col : "var(--bg)"} stroke={col} strokeWidth="1.2" />;
              })}
            </svg>
          </div>
          {orphans > 0 && (
            <div className="pr-note" style={{ color: C_BAD }}>{L(
              `${orphans} 个节点接不进来(红色):它们周围没有任何路由节点。网状网的覆盖不取决于节点总数,取决于常供电节点的分布——这是「多买几个传感器就能覆盖全楼」这个想法失败的原因。`,
              `${orphans} nodes cannot join (red): there is no router near them. Mesh coverage does not follow the node count, it follows the distribution of mains-powered nodes — which is why 'buy more sensors and the building is covered' fails.`)}</div>
          )}
        </div>
        <div>
          <Label>{L("跳数分布与每跳的送达率", "Hop distribution and delivery per hop")}</Label>
          <BarChart w={430} h={190} vals={hist} labels={hist.map((_, i) => `${i}`)} hi={Math.round(avgHop)}
            fmtV={(v) => nf(v, 0)} yLabel={L("节点数", "nodes")} />
          <table className="pr-table" style={{ marginTop: 8 }}>
            <thead><tr><th>{L("跳数", "Hops")}</th><th>{L("节点", "Nodes")}</th><th>{L("送达率", "Delivery")}</th><th>{L("延迟", "Latency")}</th></tr></thead>
            <tbody>
              {hist.map((c, h) => c > 0 && (
                <tr key={h}>
                  <td>{h}</td><td>{c}</td>
                  <td className={pdrOf(h) < 0.85 ? "neg" : "pos"}>{pct1(pdrOf(h))}</td>
                  <td>{nf(h * hopMs, 0)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把路由节点比例调到 10%:孤儿节点立刻出现,而且不是均匀出现——是边缘先掉。网状网的部署规划本质上是「常供电节点的选址问题」,和传感器放哪儿关系不大。",
          "Set the router share to 10% and orphans appear immediately — and not uniformly, the edge goes first. Planning a mesh deployment is in essence choosing where the mains-powered nodes go; where the sensors go barely enters into it.")}</Note>
        <Note mark="②">{L(
          "把单跳成功率从 99% 调到 92%:五跳之后端到端送达率从 95% 掉到 66%。每跳都是乘法,这就是为什么网状网的直径必须被控制住——Zigbee 与 Thread 都有跳数上限,不是设计缺陷,是数学。",
          "Drop the per-hop delivery from 99% to 92%: after five hops the end-to-end rate falls from 95% to 66%. Every hop multiplies, which is why the diameter of a mesh must be bounded — the hop limits in Zigbee and Thread are not a design flaw, they are arithmetic.")}</Note>
        <Note mark="③" tone="acc">{L(
          "看最后一格:一个电池路由节点大约能撑几天,而终端节点能撑几年。这就是「全网状、全电池」在物理上不成立的原因,也是智能家居里第二年电池集体报废的成因——有人把电池设备配置成了路由器。",
          "Read the last tile: a battery-powered router lasts days, an end device lasts years. That is why an all-mesh, all-battery design is physically impossible — and why smart-home batteries die together in year two, when somebody configured battery devices as routers.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   RF4 · pr27 — btMeshLab: managed flooding vs routing
   ========================================================= */
const BtMeshLabViz = () => {
  const L = useL();
  const [nodes, setNodes] = React.useState(50);
  const [relayPct, setRelayPct] = React.useState(60);
  const [ttl, setTtl] = React.useState(5);
  const [range, setRange] = React.useState(26);
  const [cache, setCache] = React.useState(true);
  const [seed, setSeed] = React.useState(4);

  const sim = React.useMemo(() => {
    const r = rng(seed * 7919 + 17);
    const pts = Array.from({ length: nodes }, (_, i) => ({
      x: i === 0 ? 8 : r() * 100, y: i === 0 ? 50 : r() * 100,
      relay: i === 0 ? true : r() * 100 < relayPct,
    }));
    // destination = the node farthest from the source (a light across the building)
    let dest = 1, dmax = -1;
    for (let i = 1; i < nodes; i++) {
      const d = Math.hypot(pts[i].x - pts[0].x, pts[i].y - pts[0].y);
      if (d > dmax) { dmax = d; dest = i; }
    }
    const adj = pts.map(() => []);
    for (let i = 0; i < nodes; i++)
      for (let j = i + 1; j < nodes; j++)
        if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) <= range) { adj[i].push(j); adj[j].push(i); }

    // managed flooding: source broadcasts with TTL; a relay rebroadcasts what
    // it receives (once if cache on, otherwise every time) until TTL hits 0.
    const received = new Array(nodes).fill(false);
    const recvCount = new Array(nodes).fill(0);
    const relayed = new Array(nodes).fill(0);
    const hopOf = new Array(nodes).fill(-1);
    let transmissions = 0, guard = 0;
    // queue of broadcasts: {node, ttl}
    const q = [{ node: 0, ttl }];
    received[0] = true; hopOf[0] = 0;
    while (q.length && guard++ < 200000) {
      const { node, ttl: t } = q.shift();
      // this node performs a broadcast
      transmissions++;
      relayed[node]++;
      for (const nb of adj[node]) {
        recvCount[nb]++;
        if (!received[nb]) { received[nb] = true; hopOf[nb] = (hopOf[node] >= 0 ? hopOf[node] : 0) + 1; }
        // neighbour relays onward if it is a relay, ttl allows, and (cache) it
        // has not already relayed this message
        if (pts[nb].relay && t - 1 > 0) {
          if (!cache || relayed[nb] === 0) {
            // avoid enqueuing the same node many times under cache
            q.push({ node: nb, ttl: t - 1 });
            if (cache) relayed[nb] = -1;   // reserve; will be set to 1 when it broadcasts
          }
        }
      }
    }
    // fix reserved marks
    for (let i = 0; i < nodes; i++) if (relayed[i] < 0) relayed[i] = 0;

    const covered = received.filter(Boolean).length;
    const redundancy = recvCount.reduce((s, v) => s + v, 0) / Math.max(1, covered);

    // routing comparison: shortest path (BFS) source->dest, cost = hop count
    const dist = new Array(nodes).fill(-1); dist[0] = 0;
    const bq = [0];
    while (bq.length) { const u = bq.shift(); for (const v of adj[u]) if (dist[v] < 0) { dist[v] = dist[u] + 1; bq.push(v); } }
    const routeHops = dist[dest];

    return { pts, adj, dest, received, recvCount, transmissions, covered, redundancy, hopToDest: hopOf[dest], routeHops };
  }, [nodes, relayPct, ttl, range, cache, seed]);

  const coverage = sim.covered / nodes;
  const destReached = sim.received[sim.dest];
  const perNode = sim.transmissions / nodes;
  const storm = !cache || sim.transmissions > nodes * 4;

  return (
    <div>
      <VizHead idx="RF4" title={L("蓝牙 Mesh 台:受控泛洪,而不是路由", "Bluetooth Mesh bench: managed flooding, not routing")} />
      <div className="viz-ctrl">
        <Slider label={L("节点数", "Nodes")} min={12} max={120} value={nodes} onChange={setNodes} />
        <Slider label={L("中继节点比例", "Relay nodes")} min={10} max={100} value={relayPct} onChange={setRelayPct} unit="%" />
        <Slider label={L("TTL(生存跳数)", "TTL (hop budget)")} min={1} max={10} value={ttl} onChange={setTtl} />
        <Slider label={L("单跳覆盖半径", "Radio range")} min={12} max={50} value={range} onChange={setRange} unit="%" />
        <Toggle label={L("消息缓存(防重复转发)", "Message cache (no re-relay)")} value={cache} onChange={setCache} />
        <Slider label={L("拓扑随机种子", "Topology seed")} min={1} max={12} value={seed} onChange={setSeed} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("覆盖率", "Coverage")} value={pct1(coverage)} tone={coverage < 0.9 ? "acc" : "ok"}
          hint={L(`${sim.covered} / ${nodes} 个节点收到`, `${sim.covered} / ${nodes} nodes received`)} />
        <Kpi label={L("到达那盏灯", "Reached the light")} value={destReached ? L("是", "yes") : L("否", "NO")} tone={destReached ? "ok" : "acc"}
          hint={destReached ? L(`${sim.hopToDest} 跳`, `${sim.hopToDest} hops`) : L("TTL 太小或网络分裂", "TTL too small or partitioned")} />
        <Kpi label={L("总广播次数", "Total broadcasts")} value={big(sim.transmissions)} tone={storm ? "acc" : ""}
          hint={L(`每节点 ${nf(perNode, 1)} 次`, `${nf(perNode, 1)} per node`)} />
        <Kpi label={L("冗余(平均听到几次)", "Redundancy (heard on average)")} value={nf(sim.redundancy, 1)} unit="×"
          tone={sim.redundancy > 6 ? "acc" : sim.redundancy > 3 ? "warn" : "ok"} hint={L("泛洪的代价 = 惊动多少收音机", "the cost of flooding = radios woken")} />
        <Kpi label={L("换成路由需要", "Routing would cost")} value={sim.routeHops > 0 ? `${sim.routeHops}` : "—"} unit={sim.routeHops > 0 ? L(" 次转发", " hops") : ""}
          tone="" hint={L(`但要维护 ${nodes} 条路由表项`, `but needs ${nodes} routing-table entries`)} />
        <Kpi label={L("广播风暴", "Broadcast storm")} value={storm ? L("有风险", "at risk") : L("受控", "controlled")} tone={storm ? "acc" : "ok"}
          hint={cache ? L("缓存已开", "cache on") : L("缓存关闭 → 无限重转", "cache off → endless re-relay")} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("泛洪拓扑(方块=开关,星=目标灯,实心=中继)", "Flood topology (square = switch, star = target light, filled = relay)")}</Label>
          <div className="pr-topo-wrap" style={{ marginTop: 6 }}>
            <svg className="pr-topo-svg" viewBox="0 0 220 160">
              {sim.pts.map((p, i) => sim.adj[i].filter((j) => j > i).map((j) => {
                const both = sim.received[i] && sim.received[j];
                return <line key={`${i}-${j}`} x1={10 + p.x * 2} y1={10 + p.y * 1.4} x2={10 + sim.pts[j].x * 2} y2={10 + sim.pts[j].y * 1.4}
                  stroke={both ? "var(--accent)" : "var(--hairline)"} strokeWidth={both ? 0.5 : 0.4} strokeOpacity={both ? 0.5 : 1} />;
              }))}
              {sim.pts.map((p, i) => {
                const rec = sim.received[i];
                const col = i === 0 ? C_ACC : i === sim.dest ? C_PURP : !rec ? C_BAD : p.relay ? C_PRI : C_MUT;
                if (i === 0) return <rect key={i} x={10 + p.x * 2 - 4} y={10 + p.y * 1.4 - 4} width="8" height="8" fill={C_ACC} />;
                if (i === sim.dest) return <polygon key={i} points={`${10 + p.x * 2},${10 + p.y * 1.4 - 5} ${10 + p.x * 2 + 2},${10 + p.y * 1.4 + 4} ${10 + p.x * 2 - 4},${10 + p.y * 1.4 - 1} ${10 + p.x * 2 + 4},${10 + p.y * 1.4 - 1} ${10 + p.x * 2 - 2},${10 + p.y * 1.4 + 4}`} fill={rec ? C_PURP : C_BAD} />;
                return <circle key={i} cx={10 + p.x * 2} cy={10 + p.y * 1.4} r={p.relay ? 3 : 2.2}
                  fill={p.relay ? col : "var(--bg)"} stroke={col} strokeWidth="1.1" />;
              })}
            </svg>
          </div>
          <div className="pr-note">{!destReached
            ? L("那盏灯没收到:要么 TTL 太小(消息在到达它之前跳数耗尽),要么它周围没有中继(网络分裂)。泛洪不需要路由表,但需要足够密的中继和足够大的 TTL。",
              "The light did not receive: either the TTL is too small (the message ran out of hops before reaching it) or there is no relay near it (a partition). Flooding needs no routing table, but it needs relays dense enough and a TTL large enough.")
            : L(`消息泛洪了 ${sim.covered} 个节点、共 ${sim.transmissions} 次广播才到达那盏灯。注意:没有任何节点知道「灯在哪」或「该往哪转」——它们只是把收到的消息再广播一遍。`,
              `The message flooded ${sim.covered} nodes over ${sim.transmissions} broadcasts to reach the light. Note: no node knows where the light is or which way to forward — each simply rebroadcasts what it received.`)}</div>
        </div>
        <div>
          <Label>{L("泛洪 vs 路由:同一件事的两种代价", "Flooding vs routing: two costs for one job")}</Label>
          <table className="pr-table" style={{ marginTop: 6 }}>
            <thead><tr><th></th><th>{L("受控泛洪(蓝牙 Mesh)", "Managed flooding (BT Mesh)")}</th><th>{L("路由(Zigbee/Thread)", "Routing (Zigbee/Thread)")}</th></tr></thead>
            <tbody>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("每条消息广播", "broadcasts / message")}</td><td className="neg">{big(sim.transmissions)}</td><td className="pos">{sim.routeHops > 0 ? sim.routeHops : "—"}</td></tr>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("每节点状态", "state per node")}</td><td className="pos" style={{ textAlign: "left" }}>{L("一个小缓存", "a small cache")}</td><td className="neg" style={{ textAlign: "left" }}>{L("一张路由表", "a routing table")}</td></tr>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("一个节点挂掉", "a node dies")}</td><td className="pos" style={{ textAlign: "left" }}>{L("自动绕过,无需收敛", "routed around, no reconverge")}</td><td style={{ textAlign: "left" }}>{L("要重新收敛路由", "routes must reconverge")}</td></tr>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("新节点加入", "a node joins")}</td><td className="pos" style={{ textAlign: "left" }}>{L("直接开始转发", "just starts relaying")}</td><td style={{ textAlign: "left" }}>{L("要更新路由", "routes must update")}</td></tr>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("承载", "bearer")}</td><td className="pos" style={{ textAlign: "left" }}>{L("BLE 广播,任何 BLE 芯片", "BLE advertising, any BLE chip")}</td><td style={{ textAlign: "left" }}>{L("专用 802.15.4 无线", "dedicated 802.15.4 radio")}</td></tr>
            </tbody>
          </table>
          <div className="pr-note">{L(
            "这就是蓝牙 Mesh 的取舍:它用广播次数(功耗、空口占用)换来了零路由状态、天生自愈、和「任何 BLE 芯片都能加入」。对一栋楼里几千盏灯——它们都插着电、不在乎多广播几次、但你绝不想维护几千张路由表——这个取舍非常划算。",
            "This is the Bluetooth Mesh trade: it spends broadcasts (power, airtime) to buy zero routing state, self-healing by construction, and 'any BLE chip can join'. For thousands of lights in a building — all mains-powered, indifferent to a few extra broadcasts, and where you never want to maintain thousands of routing tables — the trade is a bargain.")}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把 TTL 从 5 调到 2:远处的灯收不到了(覆盖率掉下来)。TTL 是「消息最多能跳几次」,它防止消息在网里永远飘荡,但设太小就够不到网络的远端。设太大又浪费——所以 TTL 要按网络直径来定,而不是拍脑袋给个大数。",
          "Drop the TTL from 5 to 2: the distant light stops receiving (coverage falls). The TTL is 'how many hops a message may take', preventing it from drifting forever — but set too small it cannot reach the far end of the network. Set too large it wastes — so the TTL is chosen from the network diameter, not picked as a big round number.")}</Note>
        <Note mark="②">{L(
          "关掉消息缓存:总广播次数暴涨,广播风暴出现。没有缓存,一个中继每次收到同一条消息都会再转发一遍,消息在网里反复回荡,直到 TTL 耗尽——而这期间它惊动了成百上千次收音机。消息缓存(每个节点记住最近转发过什么、不重复转发)是受控泛洪能用的前提,「受控」二字全在这里。",
          "Turn the message cache off: total broadcasts explode and a broadcast storm appears. Without the cache, a relay re-forwards the same message every time it hears it, the message echoes around the network until the TTL runs out — waking hundreds or thousands of radios in the meantime. The message cache (each node remembering what it recently relayed and not repeating it) is the precondition for managed flooding to be usable; the 'managed' lives entirely here.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把中继比例调到 20%:覆盖率掉下来,甚至那盏灯收不到——网络分裂了。这看起来和 RF3 的路由网状网结论一样(节点太少覆盖不到),但原因不同:这里不是「没有路径」,而是「泛洪的涟漪断了」。而低功耗节点(LPN)从不当中继、只靠一个常供电的友节点替它缓存消息,所以电池设备在蓝牙 Mesh 里也是终端而非中继——这一点和 RF3 是一致的:能转发的,必须常供电。",
          "Set the relay ratio to 20%: coverage falls and even the light may not receive — the network partitions. This looks like the RF3 routing-mesh conclusion (too few nodes, no coverage), but the cause differs: here it is not 'no path' but 'the flood's ripple broke'. And a low-power node never relays, relying on a mains-powered friend to cache its messages — so a battery device in Bluetooth Mesh is an endpoint, not a relay, exactly as in RF3: whatever forwards must be mains-powered.")}</Note>
      </div>
    </div>
  );
};

window.__PR_VIZ_3 = {
  mqttLab: MqttLabViz,
  mqttStateLab: MqttStateLabViz,
  appPickLab: AppPickLabViz,
  bleLab: BleLabViz,
  loraLab: LoraLabViz,
  meshLab: MeshLabViz,
  btMeshLab: BtMeshLabViz,
};
