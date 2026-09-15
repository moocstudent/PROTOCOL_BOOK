/* =========================================================
   i18n — Chinese / English switching
   ---------------------------------------------------------
   UI            : dictionary of interface strings { key: {zh, en} }
   LangContext   : current language ("zh" | "en")
   useLangState(): App-level state hook (persists to localStorage)
   useLang()     : read current language inside any component
   useT()        : returns t(key) -> localized UI string
   pick(lang,obj): localize a content object { zh, en } (or a plain string)
   ========================================================= */

const LANG_KEY = "proto_book_lang";

const LangContext = React.createContext("zh");

function useLangState() {
  const [lang, setLangRaw] = React.useState(() => {
    try { return localStorage.getItem(LANG_KEY) || "zh"; } catch (e) { return "zh"; }
  });
  React.useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : "en";
    document.documentElement.setAttribute("data-lang", lang);
  }, [lang]);
  const setLang = (l) => {
    try { localStorage.setItem(LANG_KEY, l); } catch (e) {}
    setLangRaw(l);
  };
  const toggle = () => setLang(lang === "zh" ? "en" : "zh");
  return [lang, setLang, toggle];
}

function useLang() { return React.useContext(LangContext); }

function useT() {
  const lang = React.useContext(LangContext);
  return (key) => {
    const e = UI[key];
    if (e === undefined) return key;
    if (typeof e === "object") return e[lang] !== undefined ? e[lang] : e.zh;
    return e;
  };
}

// Localize a { zh, en } object; a bare string is returned as-is.
function pick(lang, obj) {
  if (obj == null) return "";
  if (typeof obj === "string") return obj;
  return obj[lang] !== undefined ? obj[lang] : (obj.zh !== undefined ? obj.zh : obj.en);
}
// The "other" language for a content object (used for the sub-title lines).
function other(lang, obj) { return pick(lang === "zh" ? "en" : "zh", obj); }

// "{n} 章" -> fmt("{n} 章", {n: 3})
function fmt(str, map) {
  return String(str).replace(/\{(\w+)\}/g, (_, k) => (map[k] !== undefined ? map[k] : `{${k}}`));
}

const UI = {
  /* nav */
  nav_home:    { zh: "首页", en: "Home" },
  nav_about:   { zh: "关于", en: "About" },
  nav_modules: { zh: "模块", en: "Modules" },
  lang_title:  { zh: "切换语言", en: "Switch language" },
  theme_title: { zh: "切换主题", en: "Toggle theme" },

  /* hero */
  hero_badge:  { zh: "通信协议 · 中英双语 · 从一根双绞线到一个 MQTT 主题", en: "Protocols · bilingual · from one twisted pair to one MQTT topic" },
  hero_l1:     { zh: "先把报文拆到字节,", en: "First take the frame apart," },
  hero_l2a:    { zh: "再讲清它为什么", en: "then explain why it is" },
  hero_l2b:    { zh: "长这样。", en: "shaped that way." },
  hero_sub:    {
    zh: "两台设备之间只有一串字节,协议就是双方对这串字节达成的全部约定:哪里是一帧的开头、多字节整数谁在前、坏了怎么发现、丢了要不要重发、谁先说话、说完等多久。本课程从 UART 的一个起始位讲到 MQTT 的一次 QoS 2 握手,把 RS-485、Modbus、CAN、TCP/TLS、MQTT、CoAP、BLE、LoRaWAN、CBOR/Protobuf、gRPC 放在同一套框架里比较。共 {M} 个模块、{C} 章,每章开头是一个可交互的报文台,结尾是 Python / Java / C 三种语言的可读实现——所有数字现算,所有代码可抄。最后三个模块是完整项目:用 Netty MQTT 与 Spring Cloud 撑起全国停车道闸的六十多万条长连接、Android 与 iOS 上百万用户同时在线的实时单词 PK,以及一座断网也不能停的智能仓库——机器人说 VDA 5050、分拣线说 OPC UA、传感器说 LoRaWAN、边缘说 Sparkplug B。",
    en: "Between two devices there is only a stream of bytes. A protocol is the entire agreement about that stream: where a frame starts, which end of an integer goes first, how corruption is detected, whether loss is retried, who speaks first and how long the other waits. This course runs from one UART start bit to one MQTT QoS 2 handshake, comparing RS-485, Modbus, CAN, TCP/TLS, MQTT, CoAP, BLE, LoRaWAN, CBOR/Protobuf and gRPC inside one frame of reference. {M} modules, {C} chapters — each opening with an interactive wire bench and closing with a readable implementation in Python, Java and C. Every number is computed live; every listing is meant to be copied. The last three modules are complete projects: a national parking-gate platform holding 640,000 connections on Netty MQTT and Spring Cloud, real-time word battles for a million players online on Android and iOS, and a smart warehouse that must not stop when the WAN does — VDA 5050 for its robots, OPC UA for its sorter, LoRaWAN for its sensors and Sparkplug B at the edge.",
  },
  cta_start:   { zh: "从第一章开始 →", en: "Start chapter 1 →" },
  cta_howto:   { zh: "如何使用", en: "How it works" },
  cta_roadmap: { zh: "查看路线图", en: "See the roadmap" },

  meta_modules:  { zh: "模块", en: "Modules" },
  meta_chapters: { zh: "章", en: "Chapters" },
  meta_demos:    { zh: "报文台", en: "Wire benches" },
  meta_hours:    { zh: "小时", en: "Hours" },

  your_progress: { zh: "你的进度", en: "Your progress" },
  synced:        { zh: "本地保存 · 无需登录", en: "Saved locally · no login" },

  /* sections */
  sec01:       { zh: "学习路线图", en: "Learning roadmap" },
  sec01_aside: { zh: "从一根线上的电平走到一朵云上的主题", en: "From a voltage on a wire to a topic in the cloud" },
  sec02:       { zh: "课程模块", en: "Course modules" },
  sec02_aside: { zh: "点击进入任意模块", en: "Click any module to enter" },
  sec03:       { zh: "学习方法", en: "The method" },
  sec03_aside: { zh: "先拆报文,再读解释,最后自己写一遍", en: "Take the frame apart, read why, then write it yourself" },

  rm_notstarted: { zh: "未开始", en: "Not started" },
  rm_done:       { zh: "已完成", en: "Done" },

  hours_unit:    { zh: "小时", en: "h" },
  modules_count: { zh: "章", en: "chapters" },
  done_word:     { zh: "完成", en: "done" },
  enter_word:    { zh: "进入 →", en: "Enter →" },

  phil1_zh: { zh: "先拆一遍报文", en: "Take the frame apart" },
  phil1_b:  {
    zh: "每一章开头是一个可交互报文台:把一个 Modbus 请求逐字节拼出来,改一位就看 CRC 变成什么;把波特率两端差 3%,看第几位开始采错;给 RS-485 加十个节点再撤掉终端电阻,看误码率怎么跳;把 MQTT 从 QoS 0 换到 QoS 2,数一数一条消息到底走了几个包;把 LoRa 的扩频因子从 7 调到 12,看空中时间乘上二十倍、每天能发的条数掉到个位数。协议的直觉不是背 RFC 背出来的,是被自己改出来的字节和数字打服的。",
    en: "Every chapter opens with an interactive wire bench: assemble a Modbus request byte by byte and watch one flipped bit rewrite the CRC; put a 3% baud mismatch between two ends and find the bit where sampling goes wrong; hang ten nodes on an RS-485 line and pull the termination off to watch the error rate jump; switch MQTT from QoS 0 to QoS 2 and count how many packets one message really costs; drag LoRa's spreading factor from 7 to 12 and watch time-on-air multiply twentyfold until the daily message budget falls to single digits. Intuition about protocols is not memorised from RFCs — it is beaten into you by bytes you moved yourself.",
  },
  phil2_zh: { zh: "再读解释", en: "Read the explanation" },
  phil2_b:  {
    zh: "报文台背后是机制:为什么长度前缀比分隔符更难写错、为什么 CRC 抓得住突发错误而校验和抓不住、为什么 RS-485 是半双工而 CAN 能让多个节点同时发、为什么 TCP 的可靠性在丢包链路上会变成延迟、为什么 MQTT 的 QoS 只保证到 broker 而不保证到对端、为什么 CoAP 在 NB-IoT 上比 MQTT 省电、为什么时间戳不加时钟纪律就是一堆不可比的数字。「解释」把每个设计选择的代价和适用边界讲清楚。",
    en: "Behind each bench sits a mechanism: why a length prefix is harder to get wrong than a delimiter, why a CRC catches burst errors that a checksum waves through, why RS-485 must be half duplex while CAN lets several nodes transmit at once, why TCP's reliability turns into latency on a lossy link, why MQTT's QoS is a guarantee to the broker and not to the far device, why CoAP outlasts MQTT on an NB-IoT battery, and why timestamps without clock discipline are just numbers that cannot be compared. The explanation gives every design choice its price and its boundary.",
  },
  phil3_zh: { zh: "最后自己写一遍", en: "Then write it yourself" },
  phil3_b:  {
    zh: "每章结尾是同一件事的三种语言实现:Python 用来最快跑通、C 用来贴着硬件和内存、Java 用来放进后端服务。代码都是可读长度的完整片段,不是伪代码——串口收帧、CRC-16、Modbus 请求、SocketCAN、TCP_NODELAY、Paho 的遗嘱与保留消息、CBOR 编码、指数退避与幂等键。练习会把你赶到真设备或者本地 broker 上:抓一次包、看一次波形、写一个能自己重连的客户端。",
    en: "Every chapter closes with the same job written three ways: Python to get it running fastest, C to sit against the hardware and the memory, Java to drop into a backend service. The listings are complete, readable fragments rather than pseudocode — reading a framed message off a serial port, CRC-16, a Modbus request, SocketCAN, TCP_NODELAY, Paho with a will and a retained message, CBOR encoding, exponential backoff with idempotency keys. The exercises push you onto real hardware or a local broker: capture one packet, look at one waveform, write one client that reconnects by itself.",
  },

  footer_tag:  { zh: "wires & words · 通信协议 · 2026", en: "wires & words · protocols · 2026" },
  footer_sync: { zh: "进度本地保存", en: "progress saved locally" },

  /* module page */
  bc_home:    { zh: "首页", en: "Home" },
  bc_modules: { zh: "模块", en: "Modules" },
  module_word:{ zh: "模块", en: "Module" },
  of_word:    { zh: "共", en: "of" },
  m_meta_chapters: { zh: "章数", en: "Chapters" },
  m_meta_hours:    { zh: "预计小时", en: "Est. hours" },
  m_meta_level:    { zh: "难度", en: "Level" },
  m_meta_progress: { zh: "进度", en: "Progress" },
  chapter_list: { zh: "本模块章节", en: "Chapters in this module" },
  arch_title:   { zh: "项目总体架构", en: "The project architecture" },
  arch_aside:   { zh: "三章都在这张图的某一段上展开", en: "Each chapter zooms into one part of this picture" },
  click_enter:  { zh: "点击任意章节进入", en: "Click a chapter to enter" },
  no_prereq:    { zh: "无先修", en: "No prereq" },
  prereq_n:     { zh: "{n} 项先修", en: "{n} prereq" },
  not_found_m:  { zh: "未找到该模块。", en: "Module not found." },

  diff_1: { zh: "入门", en: "Intro" },
  diff_2: { zh: "进阶", en: "Core" },
  diff_3: { zh: "挑战", en: "Advanced" },

  /* chapter page */
  ch_sec_intro:   { zh: "本章导读", en: "Overview" },
  ch_sec_obj:     { zh: "学习目标", en: "Objectives" },
  ch_sec_outline: { zh: "内容大纲", en: "Outline" },
  ch_sec_viz:     { zh: "报文台 · 可交互模拟", en: "The wire bench · live model" },
  ch_sec_notes:   { zh: "解释 · 核心讲义", en: "The explanation · core notes" },
  ch_sec_code:    { zh: "代码 · 三种语言的同一件事", en: "Code · one job, three languages" },
  viz_hint:     { zh: "改动参数,亲眼看字节、时序、误码率和吞吐如何联动;这里的每一个数字都是现算的,大胆试。", en: "Change the parameters and watch bytes, timing, error rates and throughput move together; every number here is computed live — experiment freely." },
  code_hint:    { zh: "切换标签看同一个任务在 Python / Java / C 里的样子;点右上角复制。代码为可读而写,去掉了与协议无关的样板,但关键调用与常量都是真的。", en: "Switch tabs to see the same task in Python, Java and C; copy from the corner button. The listings are written to be read — boilerplate unrelated to the protocol is trimmed — but every call and constant that matters is real." },
  key_badge:    { zh: "重点", en: "Key" },
  code_badge:   { zh: "动手", en: "Hands-on" },
  copy_btn:     { zh: "复制", en: "Copy" },
  copied_btn:   { zh: "已复制", en: "Copied" },
  langs_word:   { zh: "代码", en: "Code" },
  loading_notes:{ zh: "正在加载讲义……", en: "Loading notes…" },
  notes_soon:   { zh: "本章深度讲义正在编写中。以上目标与大纲即为本章脉络,先把上面的报文台玩透。", en: "The deep-dive notes for this chapter are being written. Use the objectives and outline above as your map — and play with the bench first." },
  back_to:      { zh: "返回", en: "Back to" },
  est_word:     { zh: "预计", en: "Est." },
  level_word:   { zh: "难度", en: "Level" },
  props_word:   { zh: "关键概念", en: "Key concepts" },
  mark_done_btn:{ zh: "标记为已完成", en: "Mark as complete" },
  marked_done:  { zh: "已完成", en: "Completed" },
  not_found_c:  { zh: "未找到该章节。", en: "Chapter not found." },

  /* about */
  about_kicker: { zh: "关于本站", en: "About" },
  about_q:      { zh: "为什么写这门课?", en: "Why this course?" },
  about_sub:    { zh: "把协议讲成「报文 + 解释 + 代码」,而不是一张七层模型的图。", en: "Teach protocols as frame, explanation and code — not as a picture of seven layers." },
  about_h1: { zh: "这是什么", en: "What this is" },
  about_p1: {
    zh: "一门通信协议的自学课程,共 {M} 个模块、{C} 章,面向写代码的人和碰硬件的人。前三个模块打地基:一帧从哪里开始到哪里结束(成帧)、多字节数怎么排(字节序与对齐)、坏了怎么发现(校验和与 CRC);然后是串行链路的电气层——UART/RS-232 的时序、RS-485 的差分与半双工、板内的 I²C/SPI/1-Wire;再上到工业现场——Modbus RTU 与 TCP、CAN 与 CANopen。中段是网络栈:以太网与 IP 的封装、TCP 与 UDP 的取舍、TLS/DTLS 与证书。之后是本书的重心——IoT 应用层:MQTT 的发布订阅与 QoS、保留消息与遗嘱与会话与 MQTT 5、以及什么时候该改用 CoAP/HTTP/WebSocket;再加上无线一侧的 BLE/GATT、LoRaWAN 与 NB-IoT、Zigbee/Thread/Matter。再往后两个模块讲数据表示与 RPC(JSON/CBOR/Protobuf、gRPC、时间同步)和工程实践(重试与幂等、抓包与调试、以及怎么设计一个还能升级的自有协议)。最后三个模块是端到端的项目实战:全国停车道闸平台(Netty MQTT 接入层、Spring Cloud 业务层、Vue 写的 H5 扫码支付入口)、百万用户实时单词 PK(Netty WebSocket 长连接网关、服务器权威的对战协议、Android 与 iOS 客户端),以及智能仓储 IoT 系统(VDA 5050 调度 AMR、OPC UA 分拣线、LoRaWAN 冷库传感器、Sparkplug B 边缘网关与云上的 Spring Cloud WMS)。",
    en: "A self-study course on communication protocols — {M} modules, {C} chapters — for people who write code and people who touch hardware. The first three modules lay foundations: where a frame begins and ends (framing), how a multi-byte number is laid out (endianness and alignment), how corruption is detected (checksums and CRC); then the electrical layer of serial links — UART/RS-232 timing, the differential half-duplex world of RS-485, and I²C/SPI/1-Wire on a board; then the factory floor — Modbus RTU and TCP, CAN and CANopen. The middle is the network stack: Ethernet and IP encapsulation, the TCP/UDP trade, TLS/DTLS and certificates. Then the centre of gravity, the IoT application layer: MQTT's publish/subscribe and QoS, retained messages, wills, sessions and MQTT 5, and when to reach for CoAP, HTTP or WebSocket instead — plus the radio side, BLE/GATT, LoRaWAN and NB-IoT, Zigbee/Thread/Matter. The next two modules cover data representation and RPC (JSON/CBOR/Protobuf, gRPC, time synchronisation) and the engineering practice around all of it: retries and idempotency, capture and debugging, and how to design a protocol of your own that can still be upgraded next year. The final three modules are end-to-end projects: a national parking-gate platform (a Netty MQTT access tier, Spring Cloud business services, an H5 payment entry written in Vue), real-time word battles for a million players (a Netty WebSocket connection gateway, a server-authoritative battle protocol, Android and iOS clients), and a smart-warehouse IoT system (VDA 5050 AMR dispatch, an OPC UA sortation line, LoRaWAN cold-room sensors, Sparkplug B edge gateways and a Spring Cloud WMS in the cloud).",
  },
  about_p1b: { zh: "全部内容中英双语,代码为 Python / Java / C(部分章节含 JavaScript、Arduino C++ 与 shell),支持浅色/深色主题,进度保存在你自己的浏览器里,无需注册。", en: "Everything is bilingual (Chinese/English); code is Python, Java and C, with JavaScript, Arduino C++ and shell where the chapter calls for it. Light and dark themes, progress kept in your own browser, no signup." },
  about_h2: { zh: "「报文台与解释」是什么意思", en: "What 'the wire bench & the explanation' means" },
  about_p2: {
    zh: "协议的材料通常走两个极端:要么是规范原文(准确、完备、并且在你需要一个直觉的时候毫无帮助),要么是「三分钟看懂 MQTT」(看懂了,然后在第一次断线重连时全线崩溃)。本站每章拆成三块:「报文台」是可交互模拟器,CRC、UART 采样、总线仲裁、QoS 包序、空中时间、退避重试全部在你的浏览器里现算,改一个参数就看到后果;「解释」讲清机制、代价和边界;「代码」给出 Python / Java / C 三种实现,让你能立刻在自己的板子或服务器上跑一遍。",
    en: "Material on protocols runs to two extremes: the specification itself (accurate, complete, and no help at all when what you need is an intuition), or 'MQTT in three minutes' (understood, then comprehensively wrong the first time a device reconnects). Every chapter here splits into three. The wire bench is a live model — CRC, UART sampling, bus arbitration, QoS packet order, time on air, backoff and retry, all computed in your browser — where one changed parameter shows the consequence. The explanation covers the mechanism, its price and its boundary. The code gives the same thing in Python, Java and C so you can run it on your own board or server today.",
  },
  about_h3: { zh: "硬件的协议和软件的协议是同一门学问", en: "Hardware protocols and software protocols are one subject" },
  about_p3: {
    zh: "很多人把「串口/RS-485/Modbus」和「TCP/MQTT/gRPC」当成两个世界:前者属于电气工程师,后者属于后端工程师。但它们回答的是同一组问题——怎么划分一帧、谁先说话、坏了怎么办、慢的一方怎么让快的一方等一等。差别只在代价的量级:在 RS-485 上重发一帧是毫秒,在 LoRaWAN 上重发一帧可能是你今天剩下的全部占空比。本书刻意把两边放在一起讲,因为真实的 IoT 系统就是从一根双绞线开始、经过网关、走到一个云上的主题,而绝大多数故障恰好发生在两个世界的接缝处。",
    en: "Many people treat 'serial, RS-485, Modbus' and 'TCP, MQTT, gRPC' as two worlds, one belonging to electrical engineers and the other to backend engineers. They answer the same questions: where does a frame end, who speaks first, what happens when it is corrupted, how does the slow side make the fast side wait. Only the scale of the price differs — retransmitting a frame on RS-485 costs milliseconds, retransmitting on LoRaWAN can cost the rest of today's duty cycle. This book deliberately teaches both together, because a real IoT system starts on a twisted pair, passes through a gateway and ends at a topic in the cloud — and most failures happen exactly at the seam between the two worlds.",
  },
  about_h4: { zh: "如何使用", en: "How to use it" },
  about_p4: {
    zh: "按路线图学:协议基础 → 串行与电气层 → 现场总线 → 网络与传输 → IoT 应用层 → 无线与 LPWAN → 数据表示与 RPC → 工程实践 → 三个项目实战。后端工程师读完模块 V(MQTT)与模块 VIII(工程实践),就可以直接进入模块 IX 与 X,看这些协议在百万规模下怎样被组装成系统;做自动化与嵌入式的读者读完模块 III(现场总线)与 VI(无线),可以直接看模块 XI 的智能仓库。如果你只想尽快把 MQTT 用对,可以直接跳到模块 V,但请至少读完 FR1(成帧)和 FR3(CRC)——「消息边界」和「坏了怎么发现」这两件事,MQTT 帮你做了,而你自己的私有协议不会。如果你是嵌入式方向,模块 II、III、VI 是主线,模块 VII 的 CBOR 与 Protobuf 能直接省下你一半的空中时间。每章的练习都要求你离开本站动手:接一次 RS-485、抓一次包、写一个断线能自己回来的客户端。",
    en: "Follow the roadmap: foundations → serial and the electrical layer → fieldbus → network and transport → IoT application protocols → radio and LPWAN → data formats and RPC → engineering practice → the three projects. A backend engineer who has read module V (MQTT) and module VIII (engineering practice) can go straight to modules IX and X to see how these protocols are assembled into systems at a scale of millions; readers from automation and embedded work who have read module III (fieldbus) and module VI (radio) can go straight to the smart warehouse in module XI. If all you want is to use MQTT correctly, jump to module V — but do read FR1 (framing) and FR3 (CRC) first, because 'where does the message end' and 'how do I know it is intact' are two things MQTT does for you and your own private protocol will not. If you work on embedded, modules II, III and VI are the spine, and the CBOR/Protobuf chapter in module VII will hand back half your airtime. Every chapter's exercises send you away from this site: wire an RS-485 pair, capture a packet, write a client that comes back on its own after the link drops.",
  },
};

window.LangContext = LangContext;
window.useLangState = useLangState;
window.useLang = useLang;
window.useT = useT;
window.pick = pick;
window.other = other;
window.fmt = fmt;
window.UI = UI;
