/* =========================================================
   figures5.jsx — lecture figures for Project III, the smart
   warehouse (WH1–WH3 · pr34–pr36)
   ---------------------------------------------------------
   Shares FIGN and the primitives from figures.jsx and FSeq from
   figures4.jsx. pr34-arch is also the module page's figure.
   ========================================================= */

/* =========================================================
   WH1 · pr34 — the site; where the loops close
   ========================================================= */
FIGN["pr34-arch"] = ({ idx }) => {
  const L = useL();
  const dev = [
    [L("AMR ×300", "AMRs ×300"), 58], [L("分拣线 PLC", "sorter PLCs"), 96], [L("月台 RFID ×24", "dock RFID ×24"), 134],
    [L("冷库传感器 ×400", "cold sensors ×400"), 172], [L("输送线 4,000 点", "conveyor 4,000 pts"), 210],
  ];
  const left = [["MQTT broker", 80, "p"], ["WCS", 116, "p"], [L("LoRaWAN 网络服务器", "LoRaWAN server"), 152, "m"], [L("边缘网关 ×6", "edge gateways ×6"), 188, "m"]];
  const right = [[L("AMR 调度系统", "fleet manager"), 80, "a"], [L("本地任务队列", "local work queue"), 116, "m"], [L("告警服务", "alarm service"), 152, "m"], [L("Sparkplug 主机", "Sparkplug host"), 188, "p"]];
  return (
    <FigFrame h={296} idx={idx}
      cap={L("智能仓库的三层。左边是现场设备,各说各的协议:AMR 用 VDA 5050(跑在 MQTT 上)、分拣线 PLC 用 OPC UA、月台读写器用 LLRP、冷库传感器用 LoRaWAN、输送线点位经 Modbus TCP 进边缘网关。中间是仓库机房里的边缘集群:MQTT broker、AMR 调度系统、WCS、LoRaWAN 网络服务器、告警服务、Sparkplug 主机和一个预取任务的本地队列——凡是断网时不能停的回路,都在这里闭环。右边是云:Spring Cloud 写的 WMS、分析看板和 OTA。橙色虚线就是广域网:99.5% 的月可用性意味着每月 216 分钟断开,虚线左边的一切都必须在这段时间里照常运转。",
        "The three layers of the smart warehouse. On the left, field devices each speak their own protocol: AMRs use VDA 5050 over MQTT, sorter PLCs use OPC UA, dock readers use LLRP, cold-room sensors use LoRaWAN, and conveyor points reach the edge gateways over Modbus TCP. In the middle, the edge cluster in the building's server room: the MQTT broker, the AMR fleet manager, the WCS, the LoRaWAN network server, the alarm service, the Sparkplug host and a local queue of pre-fetched work — every loop that must not stop during an outage closes here. On the right, the cloud: the WMS written in Spring Cloud, analytics and OTA. The dashed orange line is the WAN: 99.5% monthly availability means 216 minutes a month cut off, and everything left of the line must keep running through them.")}>
      <FT x={16} y={24} c="tt">{L("智能仓库:现场设备、仓库机房里的边缘、云", "The smart warehouse: field devices, the on-site edge, the cloud")}</FT>
      <FT x={16} y={46} c="tn">{L("现场设备", "field devices")}</FT>
      <FT x={236} y={46} c="tn">{L("仓库机房 · 边缘集群", "server room · edge cluster")}</FT>
      <FT x={510} y={46} c="tn">{L("云", "cloud")}</FT>

      {dev.map(([t, y]) => <FB key={y} x={16} y={y} w={140} h={28} k="m" t={t} tc="tn" />)}
      <FB x={236} y={56} w={250} h={172} k="g" t="" />
      {left.map(([t, y, k]) => <FB key={y} x={246} y={y} w={112} h={26} k={k} t={t} tc="tn" />)}
      {right.map(([t, y, k]) => <FB key={y} x={366} y={y} w={112} h={26} k={k} t={t} tc="tn" />)}
      <line x1={358} y1={93} x2={366} y2={93} className="ln a" />
      <line x1={358} y1={129} x2={366} y2={129} className="ln" />
      <line x1={358} y1={165} x2={366} y2={165} className="ln" />
      <line x1={358} y1={201} x2={366} y2={201} className="ln p" />

      <FA x1={156} y1={72} x2={244} y2={90} k="a" />
      <FT x={162} y={66} c="ta">VDA 5050</FT>
      <FA x1={156} y1={110} x2={244} y2={126} k="p" />
      <FT x={162} y={104} c="tp">OPC UA</FT>
      <FA x1={156} y1={148} x2={244} y2={133} k="p" />
      <FT x={162} y={160} c="tp">LLRP</FT>
      <FA x1={156} y1={186} x2={244} y2={168} />
      <FT x={162} y={198} c="tn">LoRaWAN</FT>
      <FA x1={156} y1={224} x2={244} y2={204} />
      <FT x={162} y={236} c="tn">Modbus TCP</FT>
      <FT x={372} y={244} c="tp">Sparkplug B</FT>

      <line x1={496} y1={52} x2={496} y2={252} className="ln a d" />
      <FB x={510} y={60} w={140} h={42} k="p" t="WMS" s="Spring Cloud" tc="tk" />
      <FB x={510} y={118} w={140} h={30} k="m" t={L("分析 / 看板", "analytics")} tc="tn" />
      <FB x={510} y={164} w={140} h={30} k="m" t={L("OTA / 配置", "OTA / config")} tc="tn" />
      <line x1={486} y1={100} x2={508} y2={82} className="ln a d" />
      <line x1={486} y1={140} x2={508} y2={133} className="ln a d" />
      <line x1={486} y1={180} x2={508} y2={179} className="ln a d" />
      <FT x={510} y={220} c="ta" w={144}>{L("WAN 99.5% = 每月断 216 分钟", "WAN 99.5% = 216 min down a month")}</FT>
      <FT x={16} y={272} c="ts" w={470}>{L("断网时,虚线左边的一切必须照常运转。", "When the WAN drops, everything left of the dashed line must keep running.")}</FT>
    </FigFrame>
  );
};

FIGN["pr34-loops"] = ({ idx }) => {
  const L = useL();
  const X = (ms) => 150 + (Math.log10(ms) / Math.log10(900000)) * 480;
  const rows = [
    // [loop, deadline, P99 on the edge side, P99 in the cloud] in ms — loopPlan at the bench's defaults
    [L("AMR 急停", "AMR e-stop"), 50, 10, null],
    [L("交通管制", "traffic control"), 500, 131, 247],
    [L("分拣格口", "sort divert"), 150, 31, 223],
    [L("月台 RFID", "dock RFID"), 2000, 426, 520],
    [L("冷库告警", "cold alarm"), 60000, 4203, 4252],
    [L("波次下发", "wave release"), 60000, 3168, 3213],
    [L("遥测看板", "telemetry"), 900000, 31938, 31951],
  ];
  const ticks = [[1, "1 ms"], [10, "10 ms"], [100, "100 ms"], [1000, "1 s"], [10000, "10 s"], [60000, "1 min"], [900000, "15 min"]];
  const axisY = 64 + rows.length * 26;
  return (
    <FigFrame h={300} idx={idx}
      cap={L("七个回路的时限(竖线)与报文台默认参数下的 P99:实心点是在边缘(或车上、PLC 里)闭环,空心点是放在云上。横轴是对数刻度——从 AMR 急停的 50 毫秒到遥测看板的 15 分钟,差了四个数量级。只有分拣格口一项在云上越过了自己的时限:两次广域网往返加上云端查询,就把 150 毫秒的预算用完了。其余几项时延都够,但时延只是一半;另一半是断网时它们是否还能工作,那由图上看不到的广域网可用性决定。",
        "The deadlines of seven loops (ticks) and their P99 at the bench's default settings: a solid dot closes on the edge (or on the robot, or in the PLC), a hollow dot in the cloud. The axis is logarithmic — from the AMR's 50 ms emergency stop to 15 minutes for dashboards is four orders of magnitude. Only the sortation divert crosses its own deadline from the cloud: two WAN round trips plus a cloud lookup use up the 150 ms budget. The others are fast enough, but latency is only half the question; the other half is whether they still work during an outage, which depends on the WAN availability this picture cannot show.")}>
      <FT x={16} y={24} c="tt">{L("时限与 P99:边缘(实心)vs 云(空心)", "Deadline and P99: edge (solid) vs cloud (hollow)")}</FT>
      {rows.map(([name, dl, edge, cloud], i) => {
        const y = 64 + i * 26;
        const miss = cloud !== null && cloud > dl;
        return (
          <g key={i}>
            <FT x={16} y={y + 4} c="tk">{name}</FT>
            <line x1={150} y1={y} x2={630} y2={y} className="ln f" />
            <line x1={X(dl)} y1={y - 9} x2={X(dl)} y2={y + 9} className="ln a" />
            {cloud !== null && <line x1={X(edge)} y1={y} x2={X(cloud)} y2={y} className="ln d" />}
            <circle cx={X(edge)} cy={y} r={4.5} className="fp" />
            {cloud !== null && <circle cx={X(cloud)} cy={y} r={4.5} className="fb" stroke={miss ? "var(--accent)" : "var(--ink-soft)"} strokeWidth="1.6" />}
            {miss && <FT x={X(cloud) + 8} y={y + 4} c="ta">{L("超时", "late")}</FT>}
          </g>
        );
      })}
      <line x1={150} y1={axisY} x2={630} y2={axisY} className="axis" />
      {ticks.map(([ms, l]) => (
        <g key={ms}>
          <line x1={X(ms)} y1={axisY - 3} x2={X(ms)} y2={axisY + 3} className="axis" />
          <FT x={X(ms)} y={axisY + 16} c="tn" a="middle">{l}</FT>
        </g>
      ))}
      <circle cx={24} cy={axisY + 36} r={4.5} className="fp" />
      <FT x={34} y={axisY + 40} c="tn">{L("边缘 / 车载 / PLC", "edge / on-board / PLC")}</FT>
      <circle cx={194} cy={axisY + 36} r={4.5} className="fb" stroke="var(--ink-soft)" strokeWidth="1.6" />
      <FT x={204} y={axisY + 40} c="tn">{L("云", "cloud")}</FT>
      <line x1={258} y1={axisY + 28} x2={258} y2={axisY + 44} className="ln a" />
      <FT x={266} y={axisY + 40} c="tn">{L("时限", "deadline")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   WH2 · pr35 — VDA 5050 topics and an order; base vs horizon
   ========================================================= */
FIGN["pr35-vda"] = ({ idx }) => {
  const L = useL();
  const topics = [
    ["order", "FM → AGV · QoS 0"], ["instantActions", "FM → AGV · QoS 0"], ["state", "AGV → FM · QoS 0"],
    ["visualization", "AGV → FM · QoS 0"], ["connection", L("AGV → FM · QoS 1 · 保留", "AGV → FM · QoS 1 · retained")], ["factsheet", "AGV → FM · QoS 0"],
  ];
  const chain = [["n0", 0, true, true], ["e1", 1, true, false], ["n2", 2, true, true], ["e3", 3, true, false], ["n4", 4, true, true],
    ["e5", 5, false, false], ["n6", 6, false, true], ["e7", 7, false, false], ["n8", 8, false, true]];
  let cx = 16;
  const placed = chain.map(([id, seq, rel, node]) => {
    const w = node ? 46 : 36, x = cx;
    cx += w + 6;
    return { id, seq, rel, node, x, w };
  });
  return (
    <FigFrame h={288} idx={idx}
      cap={L("VDA 5050 的主题是「接口名/主版本/厂商/序列号/话题」,话题只有六个。order 与 instantActions 从调度系统(FM)发往车;state、visualization、connection、factsheet 从车发往调度系统。数据话题都用 QoS 0——订单是否送达,由车在 state 里回报的 orderId 与 orderUpdateId 来确认;只有 connection 用 QoS 1 并保留,离线状态靠遗嘱发布。下面是一份 order:节点序号为偶数、边为奇数;released 为 true 的前半段是 base,车可以开过去,后半段是 horizon,只是预告路线。调度系统用更大的 orderUpdateId 发送更新:更新必须从当前 base 的最后一个节点 n4 接起,再把 e5、n6 改为 released,base 就向前延长。",
        "VDA 5050 topics follow interfaceName/majorVersion/manufacturer/serialNumber/topic, and there are only six topics. order and instantActions go from the fleet manager (FM) to the vehicle; state, visualization, connection and factsheet go from the vehicle to the FM. The data topics use QoS 0 — whether an order arrived is confirmed by the orderId and orderUpdateId the vehicle reports in its state; only connection uses QoS 1 with retain, and offline status is published by the last will. Below is one order: nodes carry even sequence ids and edges odd; the first part, with released true, is the base the vehicle may drive; the second part is the horizon, only a preview of the route. The FM sends an update with a higher orderUpdateId; it must start at n4, the last node of the current base, and it marks e5 and n6 released, so the base moves forward.")}>
      <FT x={16} y={24} c="tt">{L("VDA 5050:主题、六个话题与一份 order", "VDA 5050: the topic, six topics and one order")}</FT>
      <FBytes x={16} y={40} w={112} h={24} bytes={["uagv", "v2", "manufacturer", "serialNumber", "{topic}"]} k={(i) => (i === 4 ? "a" : "p")} />
      {topics.map(([t, s], i) => (
        <FB key={t} x={16 + (i % 3) * 214} y={80 + Math.floor(i / 3) * 52} w={202} h={44} k={t === "connection" ? "a" : ""} t={t} s={s} tc="tk" />
      ))}
      <FT x={16} y={202} c="tm">{L("order 的 nodes 与 edges(数字为 sequenceId)", "an order's nodes and edges (numbers are sequenceIds)")}</FT>
      {placed.map((c) => (
        <g key={c.id}>
          <rect x={c.x} y={c.node ? 212 : 216} width={c.w} height={c.node ? 28 : 20} rx="3" className={`bx ${c.rel ? "p" : "g"}`} />
          <text x={c.x + c.w / 2} y={c.node ? 230 : 230} textAnchor="middle" className={c.rel ? "tk" : "tn"}>{c.id}·{c.seq}</text>
        </g>
      ))}
      <FT x={16} y={258} c="tp">base · released: true</FT>
      <FT x={placed[5].x} y={258} c="tn">horizon · released: false</FT>
      <FB x={456} y={206} w={194} h={40} k="a" t="orderUpdateId 0 → 1" s={L("从 n4 接起 · e5、n6 放行", "starts at n4 · e5, n6 released")} tc="tk" />
    </FigFrame>
  );
};

FIGN["pr35-base"] = ({ idx }) => {
  const L = useL();
  const X = (t) => 360 + t * 70;
  const agvY = 150, fmY = 80;
  return (
    <FigFrame h={288} idx={idx}
      cap={L("左:两台车在一个路口相遇。A 的 base 覆盖到路口 X 并已在预约表里锁住它,虚线是 A 的 horizon;B 下一步也要经过 X,只能在前一个节点等待。base 越长,每台车提前锁住的节点越多,这种等待越常见。右:一次放行怎样迟到。A 经过触发节点后,要等下一个 1 Hz 的 state 周期才上报,这条 state 又撞上一次漫游中断;等调度系统决定、order 更新回到车上,车早已开到 base 尽头停下。放长 base 能吸收这种迟到,到达节点即时上报与快速漫游则直接消除它。",
        "Left: two robots meet at an intersection. A's base reaches intersection X and has locked it in the reservation table; the dashed part is A's horizon. B must also pass X and can only wait at the node before it. The longer the base, the more nodes each robot locks ahead and the more often this happens. Right: how one release arrives late. After A passes the trigger node, its state waits for the next 1 Hz period, and that message then runs into a roaming blackout; by the time the fleet manager decides and the order update gets back, the robot has reached the end of its base and stopped. A longer base absorbs such lateness; state on reaching a node and fast roaming remove it.")}>
      <FT x={16} y={24} c="tt">{L("base、预约与一次迟到的放行", "The base, reservations and one late release")}</FT>
      <line x1={30} y1={150} x2={300} y2={150} className="ln f" />
      <line x1={210} y1={50} x2={210} y2={250} className="ln f" />
      <line x1={70} y1={150} x2={210} y2={150} className="ln p" strokeWidth="3" />
      <line x1={210} y1={150} x2={280} y2={150} className="ln d" />
      {[30, 70, 110, 150, 250, 290].map((x) => <circle key={x} cx={x} cy={150} r={5} className="fs" stroke="var(--hairline-strong)" />)}
      {[70, 110, 190, 230].map((y) => <circle key={y} cx={210} cy={y} r={5} className="fs" stroke="var(--hairline-strong)" />)}
      <circle cx={210} cy={150} r={8} className="fa" />
      <rect x={52} y={138} width={24} height={24} rx="4" className="fp" />
      <FT x={64} y={154} c="tk" a="middle" fill="var(--bg)">A</FT>
      <rect x={198} y={218} width={24} height={24} rx="4" className="fm" />
      <FT x={210} y={234} c="tk" a="middle">B</FT>
      <FT x={100} y={134} c="tp">{L("A 的 base", "A's base")}</FT>
      <FT x={230} y={140} c="tn">horizon</FT>
      <FT x={222} y={170} c="ta">{L("X 已被 A 预约", "X locked by A")}</FT>
      <FT x={222} y={196} c="ta">{L("B 在此等待", "B waits here")}</FT>

      <FT x={330} y={fmY + 4} c="tk" a="end">FM</FT>
      <FT x={330} y={agvY + 4} c="tk" a="end">AGV</FT>
      <line x1={X(0)} y1={fmY} x2={X(4)} y2={fmY} className="ln f" />
      <line x1={X(0)} y1={agvY} x2={X(4)} y2={agvY} className="ln f" />
      <rect x={X(0.6)} y={fmY - 12} width={X(1.6) - X(0.6)} height={agvY - fmY + 24} className="areaa" />
      <FT x={X(1.1)} y={fmY - 16} c="ta" a="middle">{L("漫游中断 1 s", "roaming blackout 1 s")}</FT>
      <line x1={X(0)} y1={agvY - 10} x2={X(0)} y2={agvY + 10} className="ln p" />
      <FT x={X(0)} y={agvY + 26} c="tn" a="middle">{L("经过触发节点", "passes trigger")}</FT>
      <FA x1={X(0.6)} y1={agvY - 3} x2={X(1.65)} y2={fmY + 3} k="a" d />
      <FT x={X(0.6) - 4} y={agvY - 16} c="ta" a="end">state</FT>
      <FA x1={X(1.7)} y1={fmY + 3} x2={X(1.78)} y2={agvY - 3} k="p" />
      <FT x={X(1.9)} y={fmY + 30} c="tp">{L("order 更新", "order update")}</FT>
      <rect x={X(1.0)} y={agvY + 4} width={X(1.78) - X(1.0)} height={10} className="fa" fillOpacity="0.55" />
      <FT x={X(1.0)} y={agvY + 42} c="ta">{L("开到 base 尽头 → 停车", "end of base → stop")}</FT>
      {[0, 1, 2, 3, 4].map((t) => <FT key={t} x={X(t)} y={agvY + 60} c="tn" a="middle">{t} s</FT>)}
      <FT x={16} y={276} c="ts" w={630}>{L("base 越长越能吸收迟到,但提前锁住的节点也越多——报文台的曲线就是这两股力量的平衡点。", "A longer base absorbs lateness but locks more nodes ahead — the bench's curve is the balance point between the two.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   WH3 · pr36 — the Sparkplug session; report by exception
   ========================================================= */
FIGN["pr36-sparkplug"] = ({ idx }) => {
  const L = useL();
  const rows = [
    [2, 1, "STATE online (QoS 1 · retain)", "p"],
    [0, 1, L("CONNECT · 遗嘱 NDEATH bdSeq=4", "CONNECT · will NDEATH bdSeq=4"), ""],
    [0, 1, "NBIRTH bdSeq=4 · seq=0", "p"],
    [1, 2, "NBIRTH", "p"],
    [0, 1, "DBIRTH · seq=1", "p"],
    [0, 1, "DDATA seq=2 … 255, 0 …", ""],
    [2, 2, L("seq 17 → 19:跳号", "seq 17 → 19: gap"), "a"],
    [2, 1, "NCMD Rebirth", "a"],
    [1, 0, "NCMD Rebirth", "a"],
    [0, 1, "NBIRTH · seq=0", "p"],
    [1, 2, L("掉线 → NDEATH bdSeq=4", "dropped → NDEATH bdSeq=4"), "ad"],
  ];
  return (
    <FigFrame h={330} idx={idx}
      cap={L("Sparkplug B 的一次会话。主机应用先在 spBv1.0/STATE/{host_id} 上发布保留的在线状态。边缘节点连接时把死亡证书 NDEATH 作为遗嘱交给 broker,随后发出生证书 NBIRTH——其中的 bdSeq 与遗嘱里的 bdSeq 相同,主机据此判断死亡证书属于哪一次出生;NBIRTH 列出全部指标、数据类型与别名,seq 从 0 开始。之后每条 DBIRTH、NDATA、DDATA 的 seq 加一,到 255 回到 0。主机发现跳号,就通过 NCMD 下发 Node Control/Rebirth,要求边缘节点重新出生,把状态重新对齐。连接异常断开时,broker 代发 NDEATH。",
        "One Sparkplug B session. The host application first publishes a retained online state on spBv1.0/STATE/{host_id}. When an edge node connects it hands its death certificate, NDEATH, to the broker as its last will, then publishes its birth certificate, NBIRTH — the bdSeq in both is the same, which tells the host which birth a death belongs to. NBIRTH lists every metric with its data type and alias, and seq starts at 0; every DBIRTH, NDATA and DDATA after that increments seq, wrapping from 255 to 0. When the host sees a gap it sends Node Control/Rebirth in an NCMD, and the edge node re-births to realign state. If the connection drops abnormally, the broker publishes NDEATH on its behalf.")}>
      <FT x={16} y={24} c="tt">{L("Sparkplug B:出生、数据、跳号与重新出生", "Sparkplug B: birth, data, a gap and a rebirth")}</FT>
      <FT x={16} y={46} c="tk">spBv1.0/{"{group_id}"}/{"{NBIRTH|NDATA|DDATA|NCMD|…}"}/{"{edge_node_id}"}/{"{device_id}"}</FT>
      <FSeq y0={74} rowH={22} actors={[L("边缘节点", "edge node"), "broker", L("主机应用", "host application")]} rows={rows} />
    </FigFrame>
  );
};

FIGN["pr36-rbe"] = ({ idx }) => {
  const L = useL();
  const N = 600, PW = 290, PH = 96, Y0 = 60;
  const r = rng(77);
  const truth = [], meas = [];
  let drift = 0;
  for (let t = 0; t < N; t++) {
    drift += 0.002 * gauss(r);
    const frac = (t % 1080) / 1080;
    const v = 3.5 + 0.8 * (-1 + 2 * (frac / 0.8)) + drift;
    truth.push(v);
    meas.push(Math.round((v + 0.05 * gauss(r)) / 0.01) * 0.01);
  }
  const panel = (x0, db) => {
    let last = null;
    const held = [], dots = [];
    meas.forEach((m, t) => {
      if (last === null || Math.abs(m - last) >= db - 1e-9) { last = m; dots.push([t, m]); }
      held.push(last);
    });
    const lo = Math.min(...meas) - 0.05, hi = Math.max(...meas) + 0.05;
    const px = (t) => x0 + (t / (N - 1)) * PW;
    const py = (v) => Y0 + PH - ((v - lo) / (hi - lo)) * PH;
    return { dots, pm: meas.map((v, t) => `${px(t)},${py(v)}`).join(" "), ph: held.map((v, t) => `${px(t)},${py(v)}`).join(" "), pxd: dots.map(([t, v]) => [px(t), py(v)]) };
  };
  const a = panel(40, 0.1), b = panel(360, 0.2);
  const bars = [[L("每秒轮询", "1 s polling"), 3600], [L("死区 0.1 °C", "deadband 0.1 °C"), 665], [L("死区 0.2 °C", "deadband 0.2 °C"), 73]];
  const BX = (v) => (Math.log10(v) / Math.log10(3600)) * 360;
  return (
    <FigFrame h={296} idx={idx}
      cap={L("同一段冷库温度(10 分钟,测量噪声 0.05 °C),两种死区。灰线是测量值,橙线是主机看到的值,圆点是一次上报。左边死区 0.1 °C 只有噪声的两倍,大量上报是被噪声触发的;右边死区 0.2 °C,上报只跟着真实的升温走。下方是报文台整小时统计的每点每小时上报次数(对数刻度):每秒轮询 3,600 次,死区 0.1 °C 仍有 665 次,0.2 °C 降到 73 次,平均误差只从 0.04 °C 升到 0.06 °C。",
        "The same ten minutes of cold-room temperature (0.05 °C of measurement noise) under two deadbands. The grey line is the measurement, the orange line what the host sees, and each dot one report. On the left the 0.1 °C deadband is only twice the noise, and many reports are triggered by noise; on the right, at 0.2 °C, reports follow only the real warming. Below, the bench's full-hour count of reports per point per hour (log scale): 3,600 for one-second polling, still 665 at a 0.1 °C deadband, 73 at 0.2 °C — while the mean error rises only from 0.04 °C to 0.06 °C.")}>
      <FT x={16} y={24} c="tt">{L("按变化上报:死区必须高过噪声", "Report by exception: the deadband must clear the noise")}</FT>
      {[[a, 40, L(`死区 0.1 °C · ${a.dots.length} 次上报`, `deadband 0.1 °C · ${a.dots.length} reports`)], [b, 360, L(`死区 0.2 °C · ${b.dots.length} 次上报`, `deadband 0.2 °C · ${b.dots.length} reports`)]].map(([p, x0, label], i) => (
        <g key={i}>
          <FT x={x0} y={50} c={i === 0 ? "ta" : "tp"}>{label}</FT>
          <rect x={x0} y={Y0} width={PW} height={PH} className="bx m" />
          <polyline points={p.pm} className="cv m" />
          <polyline points={p.ph} className="cv a" />
          {p.pxd.map(([x, y], j) => <circle key={j} cx={x} cy={y} r={1.8} className="fa" />)}
        </g>
      ))}
      <FT x={40} y={184} c="tm">{L("每点每小时上报(对数刻度)", "reports per point-hour (log scale)")}</FT>
      {bars.map(([name, v], i) => {
        const y = 196 + i * 24;
        return (
          <g key={i}>
            <FT x={40} y={y + 13} c="tn">{name}</FT>
            <rect x={180} y={y} width={Math.max(2, BX(v))} height={16} className={i === 0 ? "fm" : i === 1 ? "fa" : "fp"} />
            <FT x={186 + BX(v)} y={y + 13} c="tk">{v.toLocaleString("en-US")}</FT>
          </g>
        );
      })}
    </FigFrame>
  );
};
