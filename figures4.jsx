/* =========================================================
   figures4.jsx — lecture figures for the two projects
   (GATE1–GATE3 · pr28–pr30, PK1–PK3 · pr31–pr33)
   ---------------------------------------------------------
   Shares FIGN and the primitives (FigFrame, FT, FB, FA, FAP,
   FBytes) declared in figures.jsx; <Figure> in figures3.jsx
   looks names up at render time. pr28-arch and pr31-arch are
   also shown on the module pages (data.jsx `arch`).
   Same layout rule as the other figure files: short labels in
   the SVG, long bilingual sentences in the caption.
   ========================================================= */

// A compact sequence diagram built from the figure primitives.
// rows: [from, to, label, tone] — tone "" | "p" | "a", add "d" for dashed.
const FSeq = ({ y0, actors, rows, x0 = 20, w = 620, rowH = 22 }) => {
  const step = w / actors.length;
  const cx = (i) => x0 + step * i + step / 2;
  const yEnd = y0 + 16 + rows.length * rowH;
  const cls = (k) => (k === "a" ? "ta" : k === "p" ? "tp" : "tn");
  return (
    <g>
      {actors.map((a, i) => (
        <g key={i}>
          <FT x={cx(i)} y={y0} c="tk" a="middle">{a}</FT>
          <line x1={cx(i)} x2={cx(i)} y1={y0 + 8} y2={yEnd} className="ln f d" />
        </g>
      ))}
      {rows.map(([f, t, label, tone], i) => {
        const y = y0 + 28 + i * rowH;
        const k = (tone || "").replace("d", "");
        const dashed = (tone || "").indexOf("d") >= 0;
        if (f === t) {
          const right = cx(f) > x0 + w * 0.7;
          return (
            <g key={i}>
              <FAP d={right ? `M${cx(f) - 2},${y - 8} q -24,6 -2,13` : `M${cx(f) + 2},${y - 8} q 24,6 2,13`} k={k} dash={dashed} />
              <FT x={right ? cx(f) - 30 : cx(f) + 30} y={y + 2} c={cls(k)} a={right ? "end" : "start"}>{label}</FT>
            </g>
          );
        }
        const dir = t > f ? 1 : -1;
        return (
          <g key={i}>
            <FA x1={cx(f) + dir * 3} y1={y} x2={cx(t) - dir * 4} y2={y} k={k} d={dashed} />
            <FT x={(cx(f) + cx(t)) / 2} y={y - 4} c={cls(k)} a="middle">{label}</FT>
          </g>
        );
      })}
    </g>
  );
};

/* =========================================================
   GATE1 · pr28 — the four tiers; topics, ACL and the route table
   ========================================================= */
FIGN["pr28-arch"] = ({ idx }) => {
  const L = useL();
  const svcs = [["device-svc", "m", 78], ["order-svc", "m", 106], ["command-svc", "a", 134], ["payment-svc", "m", 162], ["notify-svc", "m", 190]];
  return (
    <FigFrame h={290} idx={idx}
      cap={L("全国道闸平台的四层架构。64 万台设备经 L4 负载均衡连到 Netty MQTT 接入集群——接入层只做连接、鉴权、编解码与路由登记;每台设备连在哪个节点,记在 Redis 路由表里;上行事件桥接进 RocketMQ,由 Spring Cloud 的业务服务消费;车主的 H5 页面静态资源走 CDN,接口走 Spring Cloud Gateway,支付走微信或支付宝。橙色虚线是开闸指令的下行路径:command-svc 查到这台道闸连在 node-3,按节点标签投递到队列,node-3 把 PUBLISH 写进那条连接。",
        "The four tiers of the national barrier platform. 640,000 devices reach the Netty MQTT access cluster through an L4 load balancer — the access tier only handles connections, authentication, codecs and route registration; which node holds each device is recorded in the Redis route table; uplink events are bridged into RocketMQ and consumed by Spring Cloud business services; the driver's H5 page loads static assets from a CDN, calls APIs through Spring Cloud Gateway, and pays through WeChat or Alipay. The dashed orange line is the downlink path of an open-gate command: command-svc finds that the barrier is connected to node-3, delivers to the queue under that node's tag, and node-3 writes the PUBLISH into that connection.")}>
      <FT x={16} y={24} c="tt">{L("四层架构:接入 · 路由 · 业务 · 入口", "Four tiers: access · routing · business · entry")}</FT>
      <FT x={16} y={46} c="tn">{L("设备", "devices")}</FT>
      <FT x={150} y={46} c="tn">{L("负载均衡", "balancer")}</FT>
      <FT x={256} y={46} c="tn">{L("接入层", "access tier")}</FT>
      <FT x={400} y={46} c="tn">{L("路由 / 消息", "routing / queue")}</FT>
      <FT x={530} y={46} c="tn">{L("业务层", "business tier")}</FT>

      <FB x={16} y={60} w={110} h={30} k="m" t={L("道闸控制器", "barrier controller")} tc="tn" />
      <FB x={16} y={98} w={110} h={30} k="m" t={L("车牌相机", "plate camera")} tc="tn" />
      <FT x={16} y={146} c="tn">{L("64 万条 · 4G / 有线", "640K · 4G / wired")}</FT>
      <line x1={126} y1={75} x2={150} y2={88} className="ln" />
      <line x1={126} y1={113} x2={150} y2={100} className="ln" />
      <FB x={150} y={74} w={84} h={40} k="" t="L4 LB" s="TCP 8883" tc="tk" />
      <line x1={234} y1={94} x2={256} y2={94} className="ln" />

      <FB x={256} y={52} w={120} h={112} k="g" t="Netty MQTT" tc="tk" />
      <FB x={268} y={80} w={96} h={22} k="p" t="node-1" tc="tn" />
      <FB x={268} y={106} w={96} h={22} k="p" t="node-2" tc="tn" />
      <FB x={268} y={132} w={96} h={22} k="a" t="node-3" tc="tn" />
      <FT x={316} y={178} c="tn" a="middle">… node-5</FT>

      <FB x={400} y={52} w={112} h={42} k="m" t="Redis" s={L("设备 → 节点", "device → node")} tc="tk" />
      <FA x1={376} y1={72} x2={398} y2={72} k="p" />
      <FB x={400} y={112} w={112} h={42} k="" t="RocketMQ" s={L("上行事件 / 下行指令", "uplink / downlink")} tc="tk" />
      <FA x1={376} y1={120} x2={398} y2={124} k="p" />
      <FA x1={398} y1={146} x2={366} y2={143} k="a" d />
      <FT x={456} y={168} c="ta" a="middle">tag = node-3</FT>

      <FB x={530} y={52} w={120} h={196} k="g" t="Spring Cloud" tc="tk" />
      {svcs.map(([n, k, y]) => <FB key={n} x={540} y={y} w={100} h={22} k={k} t={n} tc="tn" />)}
      <FT x={590} y={238} c="tn" a="middle">Nacos</FT>
      <FA x1={514} y1={124} x2={538} y2={117} k="p" />
      <FA x1={538} y1={145} x2={514} y2={140} k="a" d />

      <FB x={16} y={196} w={110} h={42} k="p" t={L("车主 H5", "driver H5")} s="Vue 3" tc="tk" />
      <FB x={150} y={180} w={96} h={24} k="m" t="CDN" tc="tn" />
      <FB x={150} y={214} w={96} h={34} k="" t="Gateway" s="Spring Cloud" tc="tk" />
      <FA x1={126} y1={208} x2={148} y2={194} />
      <FA x1={126} y1={228} x2={148} y2={231} k="p" />
      <FA x1={246} y1={240} x2={528} y2={240} k="p" />
      <FT x={330} y={234} c="tn" a="middle">HTTPS API</FT>
      <FB x={400} y={180} w={112} h={40} k="" t={L("微信 / 支付宝", "WeChat / Alipay")} s={L("下单 · 回调 · 查单", "order · notify · query")} tc="tk" />
      <FA x1={514} y1={196} x2={538} y2={175} />

      <line x1={16} y1={270} x2={40} y2={270} className="ln p" />
      <FT x={46} y={274} c="tn">{L("上行事件 / 请求", "uplink / requests")}</FT>
      <line x1={190} y1={270} x2={214} y2={270} className="ln a d" />
      <FT x={220} y={274} c="tn">{L("开闸指令下行", "open-gate downlink")}</FT>
    </FigFrame>
  );
};

FIGN["pr28-topics"] = ({ idx }) => {
  const L = useL();
  const topics = [
    ["up/event", L("过车 · 车牌", "pass · plate"), "tp"],
    ["up/status", L("抬杆 · 落杆 · 故障", "up · down · fault"), "tp"],
    ["up/ack", L("指令回执", "command ack"), "tp"],
    ["down/cmd", L("开闸 · 屏显 · 语音", "open · display · voice"), "ta"],
  ];
  return (
    <FigFrame h={250} idx={idx}
      cap={L("左边是主题命名与 ACL:每台设备以自己的设备 ID 作为 clientId,只能发布自己的 up/ 下的主题、只能订阅自己的 down/cmd——越权订阅与冒充发布在接入层就被拒绝。右边是路由表与下行寻址的三步:查到设备连在哪个节点,投递给那个节点,再由它写进连接。断开时的清理必须「比较后删除」:只有路由里记录的仍是本节点、本连接代(epoch),才删除——否则设备已经重连到 node-5,node-3 迟到的清理会把新路由删掉,指令就再也找不到这台道闸。",
        "Left: topic naming and ACLs. Each device uses its device id as clientId, may publish only under its own up/ and may subscribe only to its own down/cmd — over-reaching subscriptions and spoofed publishes are refused at the access tier. Right: the route table and the three steps of downlink addressing — find the node holding the device, deliver to that node, let it write to the connection. Cleanup on disconnect must compare before deleting: remove the entry only if it still names this node and this connection epoch, otherwise a device that has already reconnected to node-5 loses its fresh route to node-3's late cleanup, and no command will ever find that barrier again.")}>
      <FT x={16} y={24} c="tt">{L("主题、ACL 与路由表", "Topics, ACLs and the route table")}</FT>
      <FT x={16} y={52} c="tk">park/{"{lotId}"}/{"{laneId}"}/{"{deviceId}"}/</FT>
      {topics.map(([tp, d, c], i) => (
        <g key={tp}>
          <FT x={36} y={76 + i * 20} c={c}>{tp}</FT>
          <FT x={130} y={76 + i * 20} c="tn">{d}</FT>
        </g>
      ))}
      <FB x={16} y={164} w={300} h={48} k="m" t="ACL: clientId = deviceId" s={L("只发布自己的 up/#,只订阅自己的 down/cmd", "publish only own up/#, subscribe only own down/cmd")} tc="tk" />

      <FT x={350} y={52} c="tm">{L("Redis 路由表", "Redis route table")}</FT>
      <FB x={350} y={60} w={296} h={30} k="a" t="route:dev:G-0317 → node-3 | epoch 17" tc="tk" />
      <FT x={350} y={106} c="tn">{L("TTL = 3 × 保活,按批续期", "TTL = 3 × keep-alive, refreshed in batches")}</FT>
      <FB x={350} y={118} w={90} h={40} k="" t={L("① 查路由", "① lookup")} s="GET" tc="tk" />
      <FA x1={440} y1={138} x2={452} y2={138} k="p" />
      <FB x={453} y={118} w={90} h={40} k="" t={L("② 投递", "② deliver")} s="tag=node-3" tc="tk" />
      <FA x1={543} y1={138} x2={555} y2={138} k="p" />
      <FB x={556} y={118} w={90} h={40} k="p" t={L("③ 写连接", "③ write")} s="PUBLISH" tc="tk" />
      <FB x={350} y={172} w={296} h={40} k="m" t={L("断开时:epoch 相同才删除", "on disconnect: delete only if epoch matches")} s={L("设备已在 node-5 重新登记 → 不许删", "device re-registered on node-5 → keep it")} tc="tk" />
    </FigFrame>
  );
};

/* =========================================================
   GATE2 · pr29 — threads & pipeline; the reconnect storm
   ========================================================= */
FIGN["pr29-pipeline"] = ({ idx }) => {
  const L = useL();
  const stages = [
    ["SslHandler", "OpenSSL"], ["IdleState", L("1.5×保活", "1.5×keep-alive")], ["MqttDecoder", "maxBytes"],
    ["MqttEncoder", "INSTANCE"], ["ConnectAuth", L("本地验签", "local verify")], ["AccessHandler", L("路由·转发", "route · forward")],
  ];
  const mem = [{ n: "OpenSSL", v: [6, 4, 14] }, { n: "JDK", v: [6, 4, 38] }, { n: L("明文", "plain"), v: [6, 4, 0] }];
  const PX = 5.2;
  return (
    <FigFrame h={284} idx={idx}
      cap={L("上半部分是一个接入节点里的线程与 pipeline:boss 线程只 accept,worker 事件循环用 epoll 服务成千上万条连接,每条连接的入站数据依次经过 TLS、空闲检测、MQTT 编解码、CONNECT 鉴权和转发处理器。因为一个事件循环线程同时服务几千条连接,任何阻塞调用(同步查库、同步发 MQ、同步远程鉴权)都会让它们一起卡住,所以耗时的事交给业务线程池或异步客户端。下半部分是每条连接的内存估算:TLS 状态是最大的变量——同一台机器上,用 JDK SSLEngine 能扛的连接数只有 OpenSSL 的一半左右。数字是估算,必须用自己的压测替换。",
        "Top: threads and the pipeline inside one access node. The boss thread only accepts; worker event loops serve tens of thousands of connections with epoll; every inbound byte passes TLS, idle detection, the MQTT codec, CONNECT authentication and the forwarding handler in order. Because one event-loop thread serves thousands of connections at once, any blocking call — a synchronous database query, a synchronous MQ send, a synchronous remote auth — stalls all of them, so slow work goes to a business pool or an async client. Bottom: estimated memory per connection. TLS state is the biggest variable — the same machine carries only about half as many connections on the JDK SSLEngine as on OpenSSL. The numbers are estimates to be replaced by your own load test.")}>
      <FT x={16} y={24} c="tt">{L("线程模型、pipeline 与每连接内存", "Threads, pipeline and memory per connection")}</FT>
      <FB x={16} y={40} w={110} h={40} k="m" t="boss × 1" s="accept()" tc="tk" />
      <FA x1={126} y1={60} x2={152} y2={60} />
      <FB x={154} y={40} w={170} h={40} k="p" t="worker EventLoop" s={L("epoll · 2 × 核数", "epoll · 2 × cores")} tc="tk" />
      <FT x={340} y={56} c="ta">{L("一个线程服务几千条连接", "one thread serves thousands")}</FT>
      <FT x={340} y={72} c="tn">{L("→ 任何阻塞都会卡住它们全部", "→ one blocking call stalls them all")}</FT>
      <line x1={239} y1={80} x2={239} y2={98} className="ln f d" />
      <FT x={250} y={94} c="tn">ChannelPipeline</FT>
      {stages.map(([t, s], i) => {
        const x = 16 + i * 104;
        return (
          <g key={i}>
            <FB x={x} y={102} w={92} h={40} k={i === 4 ? "a" : "p"} t={t} s={s} tc="tn" />
            {i < 5 ? <FA x1={x + 92} y1={122} x2={x + 103} y2={122} k="p" /> : null}
          </g>
        );
      })}
      <FA x1={582} y1={144} x2={582} y2={168} k="a" />
      <FB x={430} y={170} w={214} h={42} k="a" t={L("业务线程池 / 异步 MQ", "business pool / async MQ")} s={L("事件循环里只做非阻塞的事", "only non-blocking work on the loop")} tc="tk" />

      <FT x={16} y={178} c="tm">{L("每连接内存(KB,估算)", "memory per connection (KB, estimate)")}</FT>
      {mem.map((m, i) => {
        const y = 188 + i * 22;
        let x = 84;
        const parts = m.v.map((v, j) => {
          const rx = x;
          x += v * PX;
          return v > 0 ? <rect key={j} x={rx} y={y} width={v * PX} height={15} className={["fp", "fm", "fa"][j]} /> : null;
        });
        return (
          <g key={i}>
            <FT x={16} y={y + 12} c="tn">{m.n}</FT>
            {parts}
            <FT x={x + 6} y={y + 12} c="tk">{m.v[0] + m.v[1] + m.v[2]}</FT>
          </g>
        );
      })}
      <rect x={16} y={260} width={10} height={9} className="fp" />
      <FT x={30} y={268} c="tn">{L("应用对象 6", "app objects 6")}</FT>
      <rect x={130} y={260} width={10} height={9} className="fm" />
      <FT x={144} y={268} c="tn">{L("内核 socket 4", "kernel socket 4")}</FT>
      <rect x={250} y={260} width={10} height={9} className="fa" />
      <FT x={264} y={268} c="tn">{L("TLS 状态 14 / 38", "TLS state 14 / 38")}</FT>
    </FigFrame>
  );
};

FIGN["pr29-storm"] = ({ idx }) => {
  const L = useL();
  const W = 250, H = 118, Y0 = 62;
  const pts = (x0, arr) => arr.map(([t, v]) => `${x0 + (t / 40) * W},${Y0 + H - v * H}`).join(" ");
  const panels = [
    {
      x0: 44, cap: 0.16, title: L("崩溃 · 远程鉴权 · 固定重试", "crash · remote auth · fixed retry"),
      att: [[0, 0.02], [0.5, 1], [1.5, 0.55], [3, 0.36], [6, 0.3], [10, 0.3], [10.5, 0.82], [12, 0.5], [16, 0.34], [20.5, 0.3], [21, 0.64], [23, 0.4], [28, 0.3], [31, 0.46], [34, 0.2], [36, 0.08], [40, 0.03]],
      con: [[0, 0], [5, 0.12], [10, 0.27], [18, 0.5], [26, 0.76], [34, 0.99], [40, 1]],
      note: L("99% @ 34 s · 白做 11 万次握手", "99% @ 34 s · 113K wasted handshakes"), k: "ta",
    },
    {
      x0: 378, cap: 0.5, title: L("本地验签 · 准入控制 · 抖动", "local verify · admission · jitter"),
      att: [[0, 0.02], [0.5, 1], [1, 0.5], [2, 0.5], [3, 0.5], [3.5, 0.1], [4, 0.03], [40, 0.02]],
      con: [[0, 0], [1, 0.3], [2, 0.62], [3, 0.92], [3.5, 0.99], [40, 1]],
      note: L("99% @ 3.5 s · 白做 0", "99% @ 3.5 s · nothing wasted"), k: "tp",
    },
  ];
  return (
    <FigFrame h={256} idx={idx}
      cap={L("同一个节点崩溃、同样 12.8 万台设备,两种结局。左:进程崩溃让所有设备在同一秒重连,CONNECT 鉴权每秒只放行 6 千次(远低于握手 CPU 能力),排不上号的设备 10 秒后超时重试,尝试曲线一波接一波,服务端还在为已放弃的客户端做握手——99% 恢复要 34 秒。右:鉴权改成本地验签,能力提升到每秒 3.8 万次;按预计排队时间准入,多出来的尝试在 TLS 之前被廉价拒绝;客户端退避加抖动——3.5 秒恢复,没有一次握手白做。",
        "The same node crash, the same 128,000 devices, two endings. Left: a crashed process makes every device reconnect in the same second, CONNECT authentication admits only 6,000 a second (far below handshake CPU), devices that cannot be served time out after 10 s and retry in wave after wave, and the server keeps handshaking for clients that already gave up — 99% recovery takes 34 s. Right: authentication becomes local signature verification, raising capacity to 38,400 a second; admission by predicted wait refuses the excess cheaply before TLS; clients back off with jitter — recovered in 3.5 s with no handshake wasted.")}>
      <FT x={16} y={24} c="tt">{L("节点宕机后的重连风暴,两种结局", "The reconnect storm after a node dies, two endings")}</FT>
      {panels.map((p, i) => (
        <g key={i}>
          <FT x={p.x0} y={50} c="tk">{p.title}</FT>
          <line x1={p.x0} y1={Y0 + H} x2={p.x0 + W} y2={Y0 + H} className="axis" />
          <line x1={p.x0} y1={Y0} x2={p.x0} y2={Y0 + H} className="axis" />
          <line x1={p.x0} y1={Y0 + H - p.cap * H} x2={p.x0 + W} y2={Y0 + H - p.cap * H} className="ln d" />
          <polyline points={pts(p.x0, p.att)} className="cv a" />
          <polyline points={pts(p.x0, p.con)} className="cv" />
          <FT x={p.x0} y={Y0 + H + 14} c="tn">0</FT>
          <FT x={p.x0 + W / 2} y={Y0 + H + 14} c="tn" a="middle">20 s</FT>
          <FT x={p.x0 + W} y={Y0 + H + 14} c="tn" a="end">40 s</FT>
          <FT x={p.x0} y={Y0 + H + 34} c={p.k}>{p.note}</FT>
        </g>
      ))}
      <line x1={44} y1={236} x2={66} y2={236} className="cv a" />
      <FT x={72} y={240} c="tn">{L("重连尝试", "attempts")}</FT>
      <line x1={170} y1={236} x2={192} y2={236} className="cv" />
      <FT x={198} y={240} c="tn">{L("已连回占比", "share reconnected")}</FT>
      <line x1={320} y1={236} x2={342} y2={236} className="ln d" />
      <FT x={348} y={240} c="tn">{L("接受能力", "capacity")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   GATE3 · pr30 — one exit end to end; the state machines
   ========================================================= */
FIGN["pr30-chain"] = ({ idx }) => {
  const L = useL();
  const rows = [
    [0, 1, "GET /fee", ""],
    [1, 2, L("查在场订单", "load order"), ""],
    [0, 0, L("微信 JSAPI 支付", "WeChat JSAPI pay"), "p"],
    [0, 2, L("支付成功 → 主动查单", "paid → query order"), "p"],
    [2, 2, "UPDATE … WHERE UNPAID", "p"],
    [2, 3, L("建指令 c81 exp+15s", "command c81 exp+15s"), "p"],
    [3, 4, L("查路由 → node-3", "route → node-3"), "a"],
    [4, 5, "PUBLISH QoS 1", "a"],
    [5, 4, "PUBACK", "ad"],
    [5, 5, L("继电器 → 抬杆", "relay → lift"), "a"],
    [5, 3, "up/ack c81 OPENED", "p"],
    [3, 0, L("SSE:已抬杆", "SSE: lifted"), "p"],
  ];
  return (
    <FigFrame h={330} idx={idx}
      cap={L("一次出场的全链路。H5 通过网关查费并调起微信支付;拿到支付成功后,后端主动向支付渠道查单,再用条件更新把订单从「未支付」改为「已支付」——重复的回调只会更新 0 行。指令服务生成带过期时间的指令 c81,查路由表得知道闸连在 node-3,投递过去;node-3 以 QoS 1 发布,PUBACK 只说明控制器的 MQTT 库收到了报文,真正的结果是道闸执行之后发回的业务回执 up/ack,指令服务收到它才通过 SSE 告诉 H5「已抬杆」。",
        "One exit end to end. The H5 page fetches the fee through the gateway and invokes WeChat Pay; on success the backend actively queries the payment channel, then moves the order from unpaid to paid with a conditional update — a duplicate callback updates zero rows. The command service creates command c81 with an expiry, learns from the route table that the barrier is on node-3 and delivers it there; node-3 publishes at QoS 1. The PUBACK only proves the controller's MQTT library received the packet; the real result is the business acknowledgement up/ack sent after the barrier acts, and only when the command service receives it does SSE tell the H5 page that the barrier has lifted.")}>
      <FT x={16} y={24} c="tt">{L("一次出场:七个组件、三种协议", "One exit: seven components, three protocols")}</FT>
      <FSeq y0={52} rowH={21} actors={["H5", "Gateway", L("订单/支付", "order/pay"), L("指令服务", "command"), "Netty", L("道闸", "gate")]} rows={rows} />
      <FT x={20} y={322} c="ts">{L("付款 → 抬杆:主动查单时 P50 ≈ 0.7 s,各段 P99 相加 ≈ 2 s", "payment → barrier: with active query P50 ≈ 0.7 s, summed P99 ≈ 2 s")}</FT>
    </FigFrame>
  );
};

FIGN["pr30-states"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={320} idx={idx}
      cap={L("三台状态机。订单:只有「未支付」能变成「已支付」,这条条件更新就是支付回调的幂等;已支付之后 5 秒没有业务回执,页面转入「求助」,由离线放行码或值班员完成放行。指令:发出之后要么收到回执,要么在 15 秒时过期——过期的指令宁可丢弃,也不能在车主离开后迟到执行。道闸控制器:先查过期,再按指令 ID 在最近 32 条里去重(QoS 1 补发与服务端重发都可能带来重复),最后才驱动继电器并回执;网络断掉时,用每车道密钥对放行码做 HMAC 验签。",
        "Three state machines. The order: only unpaid can become paid, and that conditional update is what makes payment callbacks idempotent; five seconds after payment without a business ack the page moves to 'help', and the offline release code or the attendant completes the exit. The command: once sent it is either acknowledged or expires at 15 seconds — an expired command is discarded rather than executed late, after the driver has gone. The controller: check expiry first, then de-duplicate by command id against the last 32 (QoS 1 redelivery and server resends can both repeat a command), only then fire the relay and acknowledge; when the network is gone, verify the release code with an HMAC under the per-lane key.")}>
      <FT x={16} y={24} c="tt">{L("订单、指令与道闸的状态机", "State machines: order, command, controller")}</FT>
      <FT x={16} y={48} c="tm">{L("订单(平台)", "order (platform)")}</FT>
      <FB x={16} y={58} w={100} h={32} k="m" t="UNPAID" tc="tk" />
      <FB x={196} y={58} w={100} h={32} k="p" t="PAID" tc="tk" />
      <FB x={520} y={58} w={124} h={32} k="p" t="RELEASED" tc="tk" />
      <FB x={358} y={112} w={100} h={32} k="a" t="HELP" tc="tk" />
      <FA x1={116} y1={74} x2={194} y2={74} k="p" />
      <FT x={155} y={104} c="tn" a="middle">{L("条件更新", "conditional UPDATE")}</FT>
      <FA x1={296} y1={74} x2={518} y2={74} k="p" />
      <FT x={407} y={68} c="tn" a="middle">up/ack OPENED</FT>
      <FA x1={270} y1={90} x2={356} y2={124} k="a" />
      <FT x={300} y={132} c="ta" a="end">{L("5 s 无回执", "no ack in 5 s")}</FT>
      <FA x1={458} y1={124} x2={560} y2={92} k="a" />
      <FT x={520} y={128} c="ta">{L("放行码 / 人工", "code / attendant")}</FT>

      <FT x={16} y={170} c="tm">{L("指令(command-svc)", "command (command-svc)")}</FT>
      <FB x={16} y={180} w={100} h={30} k="m" t="CREATED" tc="tk" />
      <FB x={196} y={180} w={100} h={30} k="p" t="SENT" tc="tk" />
      <FB x={376} y={180} w={100} h={30} k="p" t="ACKED" tc="tk" />
      <FB x={544} y={180} w={100} h={30} k="a" t="EXPIRED" tc="tk" />
      <FA x1={116} y1={195} x2={194} y2={195} k="p" />
      <FA x1={296} y1={195} x2={374} y2={195} k="p" />
      <FAP d="M296,206 C 380,236 470,236 544,206" k="a" />
      <FT x={420} y={242} c="ta" a="middle">{L("15 s 仍无回执 → 过期", "no ack by 15 s → expired")}</FT>

      <FT x={16} y={264} c="tm">{L("道闸控制器", "barrier controller")}</FT>
      <FB x={16} y={272} w={196} h={32} k="m" t={L("① 已过期 → 丢弃", "① expired → drop")} tc="tn" />
      <FA x1={212} y1={288} x2={224} y2={288} k="p" />
      <FB x={226} y={272} w={206} h={32} k="m" t={L("② 最近 32 条里有 → 只回执", "② seen in last 32 → ack only")} tc="tn" />
      <FA x1={432} y1={288} x2={444} y2={288} k="p" />
      <FB x={446} y={272} w={198} h={32} k="p" t={L("③ 继电器 → up/ack", "③ relay → up/ack")} tc="tn" />
      <FT x={16} y={322} c="tp">{L("离线:HMAC-SHA256(车道密钥, 车道 | 订单 | 过期时间) 本地验签后放行", "offline: HMAC-SHA256(lane key, lane | order | expiry) verified locally, then lift")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   PK1 · pr31 — the battle architecture; the widening window
   ========================================================= */
FIGN["pr31-arch"] = ({ idx }) => {
  const L = useL();
  const svcs = [["user-svc", "m", 78], ["word-svc", "m", 106], ["match-svc", "a", 134], ["rank-svc", "m", 162], ["settle-svc", "m", 190], ["push-svc", "m", 218]];
  return (
    <FigFrame h={300} idx={idx}
      cap={L("单词 PK 的架构。Android 与 iOS 用 HTTPDNS 解析后经 L4 负载均衡连到 Netty WebSocket 长连接网关(conn-gateway),网关只做鉴权、编解码,并在 Redis 里登记「用户 → 网关节点」;对局状态在有状态的 battle-svc 里,一个房间一个单线程 actor,按 roomId 一致性哈希放到某个节点,快照写 Redis 以便迁移。匹配、词库、排行、结算、推送都是无状态的 Spring Cloud 服务:match-svc 配好对后在 battle-svc 建房,结局事件经 RocketMQ 交给 settle-svc 落 MySQL 分库;玩家不在线时,push-svc 通过 APNs、FCM 或厂商通道把邀请送到手机上。HTTP 接口走 Spring Cloud Gateway,音频与图片走 CDN。",
        "The word-battle architecture. Android and iOS resolve through HTTPDNS and reach the Netty WebSocket connection gateway through an L4 load balancer; the gateway only authenticates, encodes and decodes, and registers 'user → gateway node' in Redis. Match state lives in the stateful battle-svc: one single-threaded actor per room, placed on a node by consistent hashing on roomId, with snapshots in Redis for migration. Matchmaking, word lists, leaderboards, settlement and push are stateless Spring Cloud services: match-svc pairs players and creates the room on battle-svc, the result event travels over RocketMQ to settle-svc and into sharded MySQL, and when a player is offline push-svc delivers the invitation through APNs, FCM or a vendor channel. HTTP APIs go through Spring Cloud Gateway; audio and images come from a CDN.")}>
      <FT x={16} y={24} c="tt">{L("单词 PK:长连接网关 · 房间服务 · 无状态服务", "Word battles: connection gateway · room service · stateless services")}</FT>
      <FT x={16} y={46} c="tn">{L("客户端", "clients")}</FT>
      <FT x={150} y={46} c="tn">{L("接入", "entry")}</FT>
      <FT x={256} y={46} c="tn">{L("长连接网关", "connection gateway")}</FT>
      <FT x={400} y={46} c="tn">{L("状态", "state")}</FT>
      <FT x={530} y={46} c="tn">{L("无状态服务", "stateless services")}</FT>

      <FB x={16} y={58} w={110} h={30} k="m" t="Android · Kotlin" tc="tn" />
      <FB x={16} y={96} w={110} h={30} k="m" t="iOS · Swift" tc="tn" />
      <FT x={16} y={144} c="tn">HTTPDNS</FT>
      <line x1={126} y1={73} x2={150} y2={84} className="ln" />
      <line x1={126} y1={111} x2={150} y2={98} className="ln" />
      <FB x={150} y={70} w={84} h={40} k="" t="L4 LB" s="443 · wss" tc="tk" />
      <line x1={234} y1={90} x2={256} y2={90} className="ln" />

      <FB x={256} y={52} w={120} h={112} k="g" t="conn-gateway" tc="tk" />
      <FB x={268} y={80} w={96} h={22} k="p" t="gw-1" tc="tn" />
      <FB x={268} y={106} w={96} h={22} k="p" t="gw-2" tc="tn" />
      <FT x={316} y={148} c="tn" a="middle">… gw-11</FT>
      <FT x={316} y={178} c="tn" a="middle">Netty WebSocket</FT>

      <FB x={400} y={52} w={112} h={40} k="m" t="Redis" s={L("用户 → 网关节点", "user → gateway")} tc="tk" />
      <FA x1={376} y1={70} x2={398} y2={70} k="p" />
      <FB x={400} y={106} w={112} h={58} k="a" t="battle-svc" s={L("房间 actor ×9 · 按 roomId 哈希", "room actors ×9 · hash on roomId")} tc="tk" />
      <FA x1={376} y1={124} x2={398} y2={126} k="a" />
      <FA x1={398} y1={146} x2={376} y2={144} k="a" />
      <FB x={400} y={180} w={112} h={34} k="m" t="RocketMQ" s={L("结算事件", "settlement events")} tc="tk" />
      <FA x1={456} y1={165} x2={456} y2={178} k="p" />

      <FB x={530} y={52} w={120} h={196} k="g" t="Spring Cloud" tc="tk" />
      {svcs.map(([n, k, y]) => <FB key={n} x={540} y={y} w={100} h={22} k={k} t={n} tc="tn" />)}
      <FT x={590} y={262} c="tn" a="middle">Nacos</FT>
      <FA x1={538} y1={145} x2={514} y2={140} k="a" />
      <FA x1={514} y1={197} x2={538} y2={201} k="p" />

      <FB x={256} y={192} w={120} h={28} k="m" t={L("CDN:音频 / 图片", "CDN: audio / images")} tc="tn" />
      <FB x={150} y={206} w={96} h={34} k="" t="Gateway" s="HTTP API" tc="tk" />
      <FA x1={70} y1={128} x2={150} y2={214} k="p" />
      <FA x1={246} y1={236} x2={528} y2={236} k="p" />
      <FB x={400} y={262} w={112} h={30} k="a" t="APNs · FCM" s={L("厂商通道", "vendor channels")} tc="tn" />
      <FA x1={540} y1={250} x2={514} y2={268} k="a" d />
      <FAP d="M400,286 L60,286 L60,130" k="a" dash />
      <FT x={230} y={282} c="ta" a="middle">{L("离线邀请", "offline invite")}</FT>
    </FigFrame>
  );
};

FIGN["pr31-match"] = ({ idx }) => {
  const L = useL();
  const X = (r) => 90 + ((r - 1300) / 550) * 500;
  const rows = [{ t: 0, w: 50 }, { t: 1, w: 100 }, { t: 2, w: 150 }];
  return (
    <FigFrame h={262} idx={idx}
      cap={L("扩窗是匹配规则的核心。玩家 A(1500 分)与 B(1640 分)同时入池,分差 140。第 0 秒两人都只接受 ±50 的对手,配不上;每多等一秒窗口扩大 50,第 2 秒窗口到 ±150,分差落进窗口,配对成功。窗口按「两人中较大的那个」判断,等得久的人说了算。等到第 8 秒仍无人,就给一个机器人对手——但机器人对局不应改变真实段位。所有这些都发生在同一个词书池内:小学词汇与雅思词汇永远不在一个池里。",
        "The widening window is the heart of the matching rule. Players A (1500) and B (1640) enter the pool together, 140 points apart. At second 0 both accept only ±50 and there is no match; each second of waiting widens the window by 50, at second 2 the window is ±150, the gap fits, and they are paired. The test uses the larger of the two windows, so whoever has waited longer decides. If nobody fits by second 8, a bot is served — and a bot match must never move a real rating. All of this happens inside one word-list pool: primary-school vocabulary and IELTS never share a pool.")}>
      <FT x={16} y={24} c="tt">{L("扩窗:等得越久,接受的分差越大", "The widening window: the longer you wait, the bigger the gap you accept")}</FT>
      <FT x={440} y={44} c="tn">{L("同一个词书池内", "inside one word-list pool")}</FT>
      {rows.map((row, i) => {
        const y = 60 + i * 44;
        const ok = 140 <= row.w;
        return (
          <g key={i}>
            <FT x={16} y={y + 16} c="tm">t = {row.t} s</FT>
            <rect x={X(1500 - row.w)} y={y} width={X(1500 + row.w) - X(1500 - row.w)} height={11} className="areap" />
            <rect x={X(1640 - row.w)} y={y + 13} width={X(1640 + row.w) - X(1640 - row.w)} height={11} className="areaa" />
            <circle cx={X(1500)} cy={y + 5.5} r={4} className="fp" />
            <circle cx={X(1640)} cy={y + 18.5} r={4} className="fa" />
            <FT x={556} y={y + 16} c={ok ? "tp" : "tn"}>{ok ? L(`✓ ±${row.w} 配对`, `✓ ±${row.w} match`) : `✗ ±${row.w}`}</FT>
          </g>
        );
      })}
      <line x1={X(1300)} y1={200} x2={X(1850)} y2={200} className="axis" />
      {[1300, 1400, 1500, 1600, 1700, 1800].map((v) => (
        <g key={v}>
          <line x1={X(v)} y1={197} x2={X(v)} y2={203} className="axis" />
          <FT x={X(v)} y={215} c="tn" a="middle">{v}</FT>
        </g>
      ))}
      <FT x={X(1500)} y={232} c="tp" a="middle">A 1500</FT>
      <FT x={X(1640)} y={232} c="ta" a="middle">B 1640</FT>
      <FT x={16} y={254} c="ts">{L("t = 8 s 仍无人 → 机器人对手(不改真实段位)", "still nobody at t = 8 s → bot opponent (real rating untouched)")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   PK2 · pr32 — the frame on the wire; one question's timeline
   ========================================================= */
FIGN["pr32-frame"] = ({ idx }) => {
  const L = useL();
  const pb = ["08", "2A", "10", "11", "18", "02", "5A", "07", "08", "07", "10", "02", "18", "B4", "10"];
  const groups = [
    [0, 2, "seq=42", 0], [2, 4, "ack=17", 1], [4, 6, "type=ANSWER", 0], [6, 8, L("#11 长 7", "#11 len 7"), 1],
    [8, 10, "q=7", 0], [10, 12, "choice=2", 1], [12, 15, "elapsed=2100", 0],
  ];
  const BX = 206, BW = 28;
  return (
    <FigFrame h={272} idx={idx}
      cap={L("客户端提交一次作答在线上的样子(TLS 之内)。前 6 个字节是 WebSocket 帧头:0x82 表示最后一帧、二进制;0x8F 表示有掩码、长度 15——客户端发往服务端的帧必须掩码。后面 15 个字节是 Protobuf 信封:序号 42、确认号 17、类型 ANSWER,以及字段 11 里嵌套的作答(第 7 题、选项 2、客户端用时 2100 ms,varint 编码为 B4 10)。同样的内容写成 JSON 要六七十个字节。右边是断线续局:客户端带着最后收到的序号回来,服务端从房间事件日志里按序补发缺口;缺口太大或日志已被截断,就发一份快照。",
        "What one submitted answer looks like on the wire, inside TLS. The first 6 bytes are the WebSocket header: 0x82 means final frame, binary; 0x8F means masked, length 15 — frames from client to server must be masked. The next 15 bytes are the Protobuf envelope: sequence 42, ack 17, type ANSWER, and the answer nested in field 11 (question 7, choice 2, client time 2,100 ms, varint-encoded as B4 10). The same content as JSON would take sixty or seventy bytes. Right: resuming after a drop — the client returns with the last sequence it received, the server replays the gap in order from the room's event log, and if the gap is too large or the log has been trimmed it sends a snapshot instead.")}>
      <FT x={16} y={24} c="tt">{L("一次作答:WebSocket 帧头 + Protobuf 信封", "One answer: WebSocket header + Protobuf envelope")}</FT>
      <FBytes x={16} y={52} w={30} h={22} bytes={["82", "8F", "m1", "m2", "m3", "m4"]} k={(i) => (i < 2 ? "p" : "m")} label={L("WS 帧头 · 6 B", "WS header · 6 B")} />
      <FT x={16} y={90} c="tn">FIN·bin</FT>
      <FT x={76} y={90} c="tn">MASK·15</FT>
      <FBytes x={BX} y={52} w={BW} h={22} bytes={pb} k={(i) => (i < 6 ? "p" : i < 8 ? "a" : "")} label={L("Protobuf Envelope · 15 B", "Protobuf Envelope · 15 B")} />
      {groups.map(([a, b, t, row], i) => (
        <FT key={i} x={BX + ((a + b) / 2) * BW - 1} y={90 + row * 12} c={a >= 6 && a < 8 ? "ta" : "tn"} a="middle">{t}</FT>
      ))}

      <FB x={16} y={124} w={300} h={100} k="g" t="message Envelope" tc="tk" />
      <FT x={30} y={164} c="tn">1 seq · 2 ack · 3 type · 4 server_ts</FT>
      <FT x={30} y={182} c="tn">oneof body {"{"} 10 Question · 11 Answer ·</FT>
      <FT x={30} y={200} c="tn">12 RoundResult · 13 Resume · 14 Snapshot {"}"}</FT>
      <FT x={30} y={216} c="ta">{L("Question 里没有正确答案", "Question never carries the answer")}</FT>

      <FSeq y0={132} x0={340} w={300} rowH={24} actors={["App", "battle-svc"]} rows={[
        [0, 1, "Resume{last_seq=41}", "p"],
        [1, 1, L("日志里有 42…47", "log holds 42…47"), ""],
        [1, 0, L("按序补发 42…47", "replay 42…47"), "p"],
        [1, 0, L("缺口太大 → Snapshot", "gap too big → Snapshot"), "ad"],
      ]} />
    </FigFrame>
  );
};

FIGN["pr32-round"] = ({ idx }) => {
  const L = useL();
  const X = (t) => 120 + (t / 2.5) * 500;
  const S = 62, A = 116, B = 170;
  return (
    <FigFrame h={300} idx={idx}
      cap={L("一道题的时间线,B 其实比 A 快 100 毫秒(反应时间 2.00 秒对 2.10 秒)。服务器在 0 时刻下发题目;A 在 WiFi 上 20 毫秒后看到,B 在 4G 上 150 毫秒后才看到;两人的作答分别在 2.14 秒和 2.30 秒到达服务器。按到达顺序判,A 更快——错了。用 RTT 补偿:减去各自的往返时延,但补偿有上限;上限 200 毫秒时 B 仍被罚掉 100 毫秒,两人打平;上限 300 毫秒时 B 被完整补偿,判对。上限越高,弱网玩家越公平,作弊者能伪造的空间也越大。",
        "One question's timeline, in which B is really 100 ms faster than A (reaction times 2.00 s against 2.10 s). The server sends the question at time 0; A on Wi-Fi sees it 20 ms later, B on 4G only after 150 ms; the answers reach the server at 2.14 s and 2.30 s. Judged by arrival, A was faster — wrong. With RTT compensation each round trip is subtracted, up to a cap: at a 200 ms cap B still pays 100 ms and the two tie; at a 300 ms cap B is fully compensated and the verdict is right. The higher the cap, the fairer to the weak network, and the more room a cheater has to forge.")}>
      <FT x={16} y={24} c="tt">{L("一道题:到达顺序 vs RTT 补偿", "One question: arrival order versus RTT compensation")}</FT>
      <FT x={16} y={S + 4} c="tk">{L("服务器", "server")}</FT>
      <FT x={16} y={A + 4} c="tp">A · WiFi 40 ms</FT>
      <FT x={16} y={B + 4} c="ta">B · 4G 300 ms</FT>
      {[S, A, B].map((y) => <line key={y} x1={X(0)} x2={X(2.5)} y1={y} y2={y} className="ln f" />)}
      <FA x1={X(0)} y1={S} x2={X(0.02)} y2={A - 3} k="p" />
      <FA x1={X(0)} y1={S} x2={X(0.15)} y2={B - 3} k="a" />
      <rect x={X(0.02)} y={A - 6} width={X(2.12) - X(0.02)} height={12} className="areap" />
      <rect x={X(0.15)} y={B - 6} width={X(2.15) - X(0.15)} height={12} className="areaa" />
      <FT x={X(1.07)} y={A - 10} c="tp" a="middle">{L("反应 2.10 s", "reacts in 2.10 s")}</FT>
      <FT x={X(1.15)} y={B - 10} c="ta" a="middle">{L("反应 2.00 s", "reacts in 2.00 s")}</FT>
      <FA x1={X(2.12)} y1={A} x2={X(2.14)} y2={S + 3} k="p" />
      <FA x1={X(2.15)} y1={B} x2={X(2.30)} y2={S + 3} k="a" />
      <FT x={X(2.14) - 4} y={S - 8} c="tp" a="end">A 2.14</FT>
      <FT x={X(2.30) + 4} y={S - 8} c="ta">B 2.30</FT>
      {[0, 0.5, 1, 1.5, 2, 2.5].map((t) => <FT key={t} x={X(t)} y={B + 24} c="tn" a="middle">{t} s</FT>)}
      <FT x={16} y={228} c="ts" w={620}>{L("按到达顺序:A 2.14 < B 2.30 → 判 A 快 ✗", "arrival order: A 2.14 < B 2.30 → A judged faster ✗")}</FT>
      <FT x={16} y={250} c="ta" w={620}>{L("补偿 · 上限 200 ms:A 2.14 − 0.04 = 2.10,B 2.30 − 0.20 = 2.10 → 打平", "compensation, cap 200 ms: A 2.14 − 0.04 = 2.10, B 2.30 − 0.20 = 2.10 → tie")}</FT>
      <FT x={16} y={272} c="tp" w={620}>{L("补偿 · 上限 300 ms:B 2.30 − 0.30 = 2.00 < A 2.10 → 判 B 快 ✓", "compensation, cap 300 ms: B 2.30 − 0.30 = 2.00 < A 2.10 → B judged faster ✓")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   PK3 · pr33 — heartbeat vs NAT; the app lifecycle and push
   ========================================================= */
FIGN["pr33-heartbeat"] = ({ idx }) => {
  const L = useL();
  const X = (t) => 60 + (t / 270) * 570;
  const y1 = 76;
  const bars = [60, 90, 120, 150, 180, 150];
  const base = 290, K = 0.45;
  return (
    <FigFrame h={316} idx={idx}
      cap={L("上:心跳每 240 秒一次,而这张网络的 NAT 在空闲 180 秒后回收映射。第 180 秒映射已经没了,两端都不知道;第 240 秒的心跳收不到 pong,再等 10 秒超时,第 250 秒才发现断连——中间 70 秒里发给这台手机的邀请全部消失。下:自适应心跳从 60 秒开始,每次成功加 30 秒,180 秒那次失败(不小于 NAT 超时),于是退回并锁定在 150 秒。学习的代价是一次断连,换来的是这张网络上能活下来的最长间隔。",
        "Top: a heartbeat every 240 s on a network whose NAT reclaims idle mappings after 180 s. At 180 s the mapping is gone and neither end knows; the heartbeat at 240 s gets no pong, the 10 s timeout expires, and the drop is noticed only at 250 s — every invitation sent to this phone during those 70 s vanishes. Bottom: an adaptive heartbeat starts at 60 s and adds 30 s after each success; the probe at 180 s fails (not below the NAT timeout), so it falls back and locks at 150 s. Learning costs one drop and buys the longest interval that survives on that network.")}>
      <FT x={16} y={24} c="tt">{L("心跳间隔 vs NAT 空闲超时", "Heartbeat interval versus NAT idle timeout")}</FT>
      <FT x={16} y={48} c="tm">{L("固定 240 s · 这张网络的 NAT 超时 180 s", "fixed 240 s · this network's NAT timeout 180 s")}</FT>
      <rect x={X(0)} y={y1} width={X(180) - X(0)} height={12} className="areap" />
      <rect x={X(180)} y={y1} width={X(250) - X(180)} height={12} className="areaa" />
      <FT x={X(90)} y={y1 + 28} c="tp" a="middle">{L("NAT 映射存在", "mapping alive")}</FT>
      <FT x={X(215)} y={y1 + 28} c="ta" a="middle">{L("盲区 70 s", "blind 70 s")}</FT>
      <line x1={X(0)} x2={X(0)} y1={y1 - 8} y2={y1 + 16} className="ln p" />
      <line x1={X(180)} x2={X(180)} y1={y1 - 8} y2={y1 + 16} className="ln a d" />
      <line x1={X(240)} x2={X(240)} y1={y1 - 8} y2={y1 + 16} className="ln a" />
      <FT x={X(0)} y={y1 - 12} c="tn" a="middle">{L("心跳 0", "beat 0")}</FT>
      <FT x={X(180)} y={y1 - 12} c="ta" a="middle">{L("180 映射被回收", "180 reclaimed")}</FT>
      <FT x={X(240)} y={y1 - 12} c="ta" a="middle">{L("240 无 pong", "240 no pong")}</FT>
      <FT x={X(250)} y={y1 + 46} c="tn" a="middle">{L("250 s 才发现", "noticed at 250 s")}</FT>
      <line x1={X(0)} x2={X(270)} y1={y1 + 58} y2={y1 + 58} className="axis" />
      {[0, 60, 120, 180, 240].map((t) => <FT key={t} x={X(t)} y={y1 + 72} c="tn" a="middle">{t} s</FT>)}

      <FT x={16} y={178} c="tm">{L("自适应:每次成功 +30 s,第一次失败退回并锁定", "adaptive: +30 s per success, first failure falls back and locks")}</FT>
      <line x1={70} x2={500} y1={base - 180 * K} y2={base - 180 * K} className="ln a d" />
      <FT x={506} y={base - 180 * K + 4} c="ta">NAT 180 s</FT>
      {bars.map((v, i) => {
        const x = 84 + i * 70, hh = v * K;
        const fail = i === 4, lock = i === 5;
        return (
          <g key={i}>
            <rect x={x} y={base - hh} width={40} height={hh} className={fail ? "fa" : "fp"} fillOpacity={lock || fail ? 1 : 0.55} />
            <FT x={x + 20} y={base - hh - 4} c={fail ? "ta" : "tn"} a="middle">{fail ? `${v} ✗` : `${v}`}</FT>
            <FT x={x + 20} y={base + 14} c={lock ? "tp" : "tn"} a="middle">{lock ? L("锁定", "lock") : `#${i + 1}`}</FT>
          </g>
        );
      })}
    </FigFrame>
  );
};

FIGN["pr33-lifecycle"] = ({ idx }) => {
  const L = useL();
  const rows = [
    [[L("前台", "foreground"), L("WebSocket 在线 · 对战", "WebSocket live · battles"), "p"], [L("退到后台", "to background"), L("iOS 几秒内挂起 · Doze", "iOS suspends · Doze"), "m"], [L("长连接断开", "connection gone"), L("路由表条目过期", "route entry expires"), "a"]],
    [[L("好友发来邀请", "friend invites"), L("邀请 60 s 过期", "invite expires in 60 s"), "m"], [L("没有在线路由", "no live route"), L("改走离线推送", "fall back to push"), "a"], ["APNs · FCM", L("华为 荣耀 小米 OPPO vivo", "Huawei Honor Xiaomi OPPO vivo"), "a"]],
    [[L("用户点通知", "user taps"), L("App 回到前台", "app returns"), "m"], [L("重连", "reconnect"), L("HTTPDNS · TLS 会话恢复", "HTTPDNS · TLS resumption"), "p"], ["Resume(last_seq)", L("回到大厅 / 房间", "back to lobby / room"), "p"]],
  ];
  const BW = 190, BH = 46, XS = [16, 238, 460], YS = [48, 132, 216];
  return (
    <FigFrame h={276} idx={idx}
      cap={L("长连接只负责前台。App 退到后台后,iOS 会在几秒内挂起进程,Android 有 Doze 与各厂商的后台限制,连接随之断开,服务端路由表里的条目也会过期。这时好友发来的邀请找不到在线路由,只能改走离线推送:iOS 用 APNs,海外安卓用 FCM,国内安卓必须接入华为、荣耀、小米、OPPO、vivo 等厂商通道。用户点开通知回到前台,客户端用 HTTPDNS 解析、TLS 会话恢复快速重连,再带着最后收到的序号 Resume,回到大厅或者房间。",
        "The long-lived connection covers only the foreground. Once the app is in the background, iOS suspends it within seconds and Android applies Doze plus each vendor's own background limits, so the connection dies and the server's route entry expires. A friend's invitation then finds no live route and must fall back to offline push: APNs on iOS, FCM on Android outside mainland China, and on Android in mainland China the vendor channels — Huawei, Honor, Xiaomi, OPPO, vivo. When the user taps the notification and the app returns, the client resolves through HTTPDNS, reconnects quickly with TLS session resumption, and sends Resume with the last sequence it received to land back in the lobby or the room.")}>
      <FT x={16} y={24} c="tt">{L("前台、后台与离线推送", "Foreground, background and offline push")}</FT>
      {rows.map((row, ri) => row.map(([t, s, k], ci) => (
        <g key={`${ri}-${ci}`}>
          <FB x={XS[ci]} y={YS[ri]} w={BW} h={BH} k={k} t={t} s={s} tc="tk" />
          {ci < 2 ? <FA x1={XS[ci] + BW} y1={YS[ri] + BH / 2} x2={XS[ci + 1] - 2} y2={YS[ri] + BH / 2} k={k === "a" || row[ci + 1][2] === "a" ? "a" : "p"} /> : null}
        </g>
      )))}
      <FAP d={`M${XS[2] + BW / 2},${YS[0] + BH} C ${XS[2] + BW / 2},${YS[0] + BH + 26} ${XS[1] + BW / 2},${YS[1] - 26} ${XS[1] + BW / 2},${YS[1] - 2}`} k="a" dash />
      <FAP d={`M${XS[2] + BW / 2},${YS[1] + BH} C ${XS[2] + BW / 2},${YS[1] + BH + 26} ${XS[0] + BW / 2},${YS[2] - 26} ${XS[0] + BW / 2},${YS[2] - 2}`} k="a" dash />
    </FigFrame>
  );
};
