/* =========================================================
   Curriculum data — 10 modules / 33 chapters
   (modules IX–X are two end-to-end projects; a module may set
   `arch` to show one of its figures on the module page)
   ---------------------------------------------------------
   Metadata only (bilingual). The teaching content ("解释")
   for each chapter lives in content/<id>.<lang>.md and is
   fetched on demand by the chapter page. `viz` names an
   interactive bench ("报文台") from viz.jsx / viz2.jsx /
   viz3.jsx; the code listings live in code.jsx / code2.jsx.
   `props` lists the key concepts the chapter leans on.
   ========================================================= */

const MODULES = [
  {
    id: "w1", code: "FR", accent: "primary", level: 1,
    zh: "协议基础", en: "Protocol Foundations",
    tagline: { zh: "线上只有字节。协议就是双方对这串字节达成的全部约定。", en: "There are only bytes on the wire. A protocol is the whole agreement about them." },
    description: {
      zh: "所有协议——不管跑在一根双绞线上还是跑在一条 TLS 连接里——都要回答同样的三个问题,而这个模块把它们讲透。第一个是边界:字节是连续流进来的,接收方怎么知道一帧从哪开始、到哪结束?长度前缀、分隔符加转义、固定长度、自描述,四种做法各有各的失败方式,而「粘包」这个词之所以在中文技术圈这么常见,恰恰是因为很多人以为 TCP 会替他们划分消息。第二个是表示:同一个 32 位整数在两台机器上可以是完全不同的四个字节,大小端、位域、对齐、填充,这些看起来像是 C 语言细节的东西,其实是跨设备通信里最稳定的一类 bug 来源。第三个是完整性:线上会翻位,校验和能抓住一部分,CRC 能抓住突发错误,而两者的差别不是「更强一点」,是「有一整类错误它根本看不见」。把这三章弄明白,后面二十一章都是它们的变体。",
      en: "Every protocol — on a twisted pair or inside a TLS connection — answers the same three questions, and this module answers them properly. First, boundaries: bytes arrive as a stream, so how does the receiver know where a frame starts and ends? Length prefix, delimiter with escaping, fixed length, self-describing — four techniques, each with its own way of failing, and the reason 'sticky packets' is a permanent topic in embedded forums is that people expect TCP to delimit messages for them. Second, representation: the same 32-bit integer can be four entirely different bytes on two machines. Endianness, bit fields, alignment and padding look like C trivia and are in fact the most reliable source of cross-device bugs there is. Third, integrity: wires flip bits, a checksum catches some of it, a CRC catches bursts — and the difference between them is not 'a bit stronger', it is 'there is a whole class of corruption one of them cannot see'. Understand these three chapters and the remaining twenty-one are variations on them.",
    },
  },
  {
    id: "w2", code: "SR", accent: "accent", level: 2,
    zh: "串行链路与电气层", en: "Serial Links & the Electrical Layer",
    tagline: { zh: "在软件看到字节之前,它先是一段电压——而电压会说谎。", en: "Before software sees a byte it is a voltage, and voltages lie." },
    description: {
      zh: "这个模块处理协议栈最底下那一层,也是唯一一层「你的代码写得再对也救不回来」的地方。第一章讲 UART:异步串口没有时钟线,两端各自用本地晶振数时间,所以整件事能成立只依赖一个约定——在起始位下降沿之后,按约定的波特率在每一位的中点采样。由此可以直接算出容错上限:两端时钟差多少个百分点开始出错(答案大约是 ±2%,而不是很多人以为的「差不多就行」)。第二章讲 RS-485,工业现场最常见的物理层:差分传输为什么能在几百米的电机噪声里活下来、终端电阻不接会发生什么、为什么它是半双工因而必须有人规定谁先说话、以及那个几乎每个新手都踩过的坑——DE 引脚翻转得太早会把自己发的最后一个字节砍掉。第三章回到板子内部:I²C、SPI 和 1-Wire 各自用几根线、能挂几个设备、能跑多快、以及为什么 I²C 的地址冲突会在你焊上第二块同型号传感器的那天出现。",
      en: "This module handles the bottom layer of the stack — the only one where correct code cannot save you. Chapter one covers UART: an async serial link has no clock line, both ends count time on their own crystal, and the whole thing works because of a single agreement — after the start bit's falling edge, sample the middle of each bit at the agreed baud rate. From that you can compute the tolerance directly: how many percent of clock mismatch before it breaks (about ±2%, not the 'near enough' most people assume). Chapter two covers RS-485, the physical layer you will meet in every factory: why differential signalling survives motor noise over hundreds of metres, what happens without termination, why it is half duplex and therefore needs somebody to decide who talks first, and the trap every newcomer hits — flipping the DE pin too early truncates the last byte you sent. Chapter three returns to the board: I²C, SPI and 1-Wire, how many wires each takes, how many devices they carry, how fast they run, and why an I²C address collision shows up on the day you solder the second identical sensor.",
    },
  },
  {
    id: "w3", code: "FB", accent: "primary", level: 2,
    zh: "现场总线与工业协议", en: "Fieldbus & Industrial Protocols",
    tagline: { zh: "工厂里的协议不追求优雅,它们追求四十年后还能对得上。", en: "Factory protocols do not chase elegance. They chase still working in forty years." },
    description: {
      zh: "工业协议是这本书里最容易被软件工程师轻视、又最容易让他们栽跟头的一块。Modbus 1979 年发布,设计得极其朴素——一个从站地址、一个功能码、几个 16 位寄存器、一个 CRC——正是这种朴素让它活到了今天,并且几乎是你能在任何一台变频器、电表、PLC 上找到的最大公约数。第一章把 Modbus RTU 一个字节一个字节地拆开,包括那个软件工程师最不习惯的部分:帧边界不是靠字符定义的,是靠 3.5 个字符时间的总线静默定义的,所以在一个跑着操作系统的机器上做 Modbus 主站,难点从来不是协议本身,而是时序。第二章讲 Modbus TCP 与网关,以及真正决定工程成败的一件事:轮询预算——一百台设备、每台四十个寄存器、9600 波特,一轮扫描要多久?这个数字算不对,后面所有的「实时监控」都是幻觉。第三章讲 CAN:它用位仲裁让多个节点同时发送而不冲突,用 ID 直接编码优先级,是理解「确定性实时总线」最好的例子,也是 CANopen、J1939 和整个车载电子的地基。",
      en: "Industrial protocols are the part of this book software engineers most often dismiss and most often trip over. Modbus was published in 1979 and is stubbornly plain — a slave address, a function code, some 16-bit registers, a CRC — and that plainness is why it is still the greatest common divisor of every drive, meter and PLC you will meet. Chapter one takes a Modbus RTU frame apart byte by byte, including the part software engineers find alien: frame boundaries are not defined by characters but by 3.5 character-times of silence on the bus, which is why writing a Modbus master on a machine with an operating system is never a protocol problem, it is a timing problem. Chapter two covers Modbus TCP, gateways, and the thing that actually decides whether the project works: the polling budget. One hundred devices, forty registers each, 9600 baud — how long is one scan? Get that number wrong and every 'real-time dashboard' above it is a fiction. Chapter three covers CAN, which uses bitwise arbitration to let several nodes transmit at once without collision and encodes priority directly in the identifier — the best example there is of a deterministic real-time bus, and the foundation under CANopen, J1939 and the whole of automotive electronics.",
    },
  },
  {
    id: "w4", code: "NW", accent: "accent", level: 2,
    zh: "网络与传输", en: "The Network Stack",
    tagline: { zh: "TCP 给你的不是可靠,是「把丢包换成延迟」的权利。", en: "TCP does not give you reliability. It gives you the right to trade loss for latency." },
    description: {
      zh: "这个模块讲的是每天都在你脚下运行、但很少被真正看清的那一层。第一章把封装讲成一件具体的事:一个 12 字节的传感器读数,套上 UDP 头、IP 头、以太网头之后,线上是 66 字节——有效载荷占 18%。这个比例决定了为什么在蜂窝和 LPWAN 上「多发几次没关系」是一句昂贵的话,也解释了 MTU、分片和为什么分片是运维里最难查的一类故障。第二章处理那个几乎所有人都答错的问题:TCP 和 UDP 该选哪个。TCP 的可靠性是靠重传实现的,而重传意味着延迟——在丢包率 2%、RTT 200ms 的链路上,单条 TCP 流的吞吐有一个上限公式;更隐蔽的是队头阻塞和 Nagle 与延迟确认相遇时那个经典的 40 毫秒停顿,它每年都会以「我们的接口莫名其妙慢」的形式重新出现一次。第三章讲信任:TLS 握手到底交换了什么、证书链验证的是什么、PSK 与证书在一块只有 64KB RAM 的板子上意味着什么、以及 DTLS 为什么存在——加密不是给协议加的一个开关,它是一笔要在字节数、RTT 和内存上分期付款的账。第四章把前三章连成一个问题:既然设备都在 NAT 后面,两个对等端怎么才能不经过服务器直接相连?WebRTC 用 STUN 发现公网映射、用 ICE 编排候选地址、在无法打洞时退回 TURN 中继——这一章画出四种 NAT 的兼容矩阵,让你看清为什么对称型 NAT 会逼你付中继带宽。第五章回到传输层本身:TCP 的队头阻塞无法在 TCP 内部修复,于是 QUIC 在 UDP 之上重造了一个传输层——把握手压到一个往返、把多路复用做进传输、用连接 ID 支持网络切换,这就是 HTTP/3 的地基。",
      en: "This module covers the layer running under your feet every day and rarely looked at directly. Chapter one makes encapsulation concrete: a 12-byte sensor reading, wrapped in UDP, IP and Ethernet headers, is 66 bytes on the wire — the payload is 18% of it. That ratio is why 'just send it a few times' is an expensive sentence on cellular and LPWAN, and it leads into MTU, fragmentation, and why fragmentation is among the hardest faults to diagnose in production. Chapter two takes the question nearly everyone answers wrongly: TCP or UDP. TCP's reliability is built out of retransmission, and retransmission means latency — on a link with 2% loss and 200 ms RTT a single TCP stream has a computable throughput ceiling. Subtler still are head-of-line blocking and the classic 40 ms stall that appears when Nagle's algorithm meets delayed ACK, which resurfaces every year as 'our API is mysteriously slow'. Chapter three covers trust: what a TLS handshake actually exchanges, what certificate chain validation proves, what PSK versus certificates means on a board with 64 KB of RAM, and why DTLS exists — encryption is not a switch you add to a protocol, it is a bill paid in bytes, round trips and memory. Chapter four ties the first three into one question: if every device is behind NAT, how do two peers reach each other without going through a server? WebRTC discovers the public mapping with STUN, orchestrates candidates with ICE, and falls back to a TURN relay when hole punching fails — and this chapter draws the compatibility matrix of the four NAT types so you can see exactly why a symmetric NAT forces you to pay for relayed bandwidth. Chapter five returns to the transport itself: TCP's head-of-line blocking cannot be fixed inside TCP, so QUIC rebuilds a transport on top of UDP — collapsing the handshake to one round trip, folding multiplexing into the transport, and using connection IDs to survive a network switch, which is the foundation of HTTP/3.",
    },
  },
  {
    id: "w5", code: "IOT", accent: "primary", level: 2,
    zh: "IoT 应用层协议", en: "IoT Application Protocols",
    tagline: { zh: "MQTT 把「谁连谁」这个问题解决了,剩下的问题它一个也没解决。", en: "MQTT solves 'who connects to whom'. It solves nothing else, and that is the point." },
    description: {
      zh: "这是本书的重心。MQTT 之所以成为 IoT 事实标准,不是因为它性能最好,而是因为它把一个部署难题变成了不难:设备在 NAT 后面、IP 会变、可能一天只醒三次,而 MQTT 让它们只需要主动连出去一次,之后双向都能通。第一章讲清发布订阅的三个角色、主题的层级与通配符匹配规则(+ 与 # 的区别在实际系统里会决定你是否会订阅到全公司的数据)、以及 QoS 0/1/2 各自到底发了几个包、保证了什么、没保证什么——最关键的一句是:QoS 保证的是「到 broker」,不是「到对端设备」,把它当成端到端确认是生产事故的常见起点。第二章讲那些让 MQTT 真正能用于现场的机制:保留消息让新订阅者立刻拿到最后已知状态、遗嘱消息让掉线变成一条别人能收到的通知、会话与 clean start 决定断线期间的消息是被存下来还是被丢掉、MQTT 5 的原因码、共享订阅和属性又补上了哪些洞。第三章反过来问:什么时候不该用 MQTT——CoAP 在 UDP 上做 REST、HTTP 在偶发上报时反而更省、WebSocket 在浏览器一侧是唯一选择,以及一个用字节数和电池寿命说话的选型表。",
      en: "This is the centre of the book. MQTT became the de facto IoT standard not by being fastest but by turning a deployment problem into a non-problem: devices sit behind NAT, change address, and may wake three times a day — MQTT asks them only to dial out once, after which traffic flows both ways. Chapter one covers the three roles of publish/subscribe, topic hierarchies and wildcard matching (the difference between + and # decides, in a real system, whether you accidentally subscribe to the entire company), and exactly how many packets QoS 0, 1 and 2 cost, what each guarantees and what it does not — the crucial sentence being that QoS is a guarantee to the broker, not to the far device, and treating it as end-to-end acknowledgement is a well-trodden route to an outage. Chapter two covers the mechanisms that make MQTT usable in the field: retained messages hand a new subscriber the last known state immediately, the will turns a dropped connection into a notice somebody receives, sessions and clean start decide whether messages during an outage are stored or discarded, and MQTT 5 adds reason codes, shared subscriptions and properties that close real holes. Chapter three asks the opposite question — when not to use MQTT: CoAP does REST over UDP, plain HTTP wins for occasional reports, WebSocket is the only option in a browser, and a selection table argued in bytes per day and battery years.",
    },
  },
  {
    id: "w6", code: "RF", accent: "accent", level: 3,
    zh: "无线与低功耗广域", en: "Radio & Low-Power Wide Area",
    tagline: { zh: "无线协议的所有设计,最后都是在跟同一件事谈判:电池。", en: "Every wireless design ends up negotiating with the same thing: the battery." },
    description: {
      zh: "有线协议的约束是带宽和距离,无线协议的约束是能量和法规。这个模块的三章都围绕这一点。BLE 的核心机制是「绝大多数时间关着收音机」:广播间隔、连接间隔、从机延迟这三个参数决定了平均电流,也决定了延迟——把连接间隔从 30ms 调到 1s,电流掉一个数量级,而你的按钮响应会慢到用户以为坏了;GATT 的服务/特征/描述符模型则是理解几乎所有蓝牙设备 API 的钥匙。LoRaWAN 讲的是另一个极端:一条消息可能要在空中飞一秒钟,而欧洲 868MHz 频段的占空比限制是 1%,于是「一天能发多少条」是一个可以精确算出来的、常常令人沮丧的数字——扩频因子从 7 到 12,空中时间涨二十倍,覆盖翻倍,可发送量掉到十分之一,这条曲线是整个 LPWAN 工程的核心取舍。第三章讲网状网:Zigbee 与 Thread 怎么靠路由节点扩展覆盖、为什么电池设备不能当路由器、以及 Matter 试图用一个数据模型统一「智能家居里每家一个协议」的混乱。第四章讲蓝牙 Mesh——它偏偏不用路由,而用受控泛洪:每个中继把消息再广播一遍,靠 TTL 和消息缓存把泛洪管住,换来零路由状态和天生的自愈,这是它能铺满一整栋楼照明的原因。",
      en: "Wired protocols are constrained by bandwidth and distance; wireless ones by energy and regulation. All three chapters here circle that. BLE's core mechanism is keeping the radio off nearly all the time: advertising interval, connection interval and slave latency set the average current and therefore the responsiveness — move the connection interval from 30 ms to 1 s and current drops an order of magnitude while your button feels broken to the user. The GATT model of services, characteristics and descriptors is the key to almost every Bluetooth API you will ever call. LoRaWAN is the other extreme: one message may fly for a second, and the European 868 MHz duty cycle limit is 1%, so 'how many messages a day' is an exactly computable and frequently depressing number — spreading factor 7 to 12 multiplies time on air twentyfold, doubles range and cuts your budget to a tenth, and that curve is the central trade of all LPWAN engineering. Chapter three covers mesh: how Zigbee and Thread extend coverage through routing nodes, why a battery device cannot be a router, and how Matter tries to end the one-protocol-per-vendor chaos of the smart home with a single data model. Chapter four covers Bluetooth Mesh, which pointedly uses no routing at all but managed flooding: every relay rebroadcasts the message, held in check by TTL and a message cache, buying zero routing state and self-healing by construction — the reason it can carpet an entire building's lighting.",
    },
  },
  {
    id: "w7", code: "DT", accent: "primary", level: 2,
    zh: "数据表示与 RPC", en: "Data Formats & RPC",
    tagline: { zh: "同一条数据,JSON 要 180 字节,Protobuf 要 24——在电池上这是三年和十个月的差别。", en: "The same reading is 180 bytes in JSON and 24 in Protobuf. On a battery that is three years versus ten months." },
    description: {
      zh: "协议决定字节怎么走,编码决定字节有多少。第一章把同一条遥测数据分别编成 JSON、CBOR、MessagePack 和 Protobuf,数出字节、算出解析开销,并给出一个很多团队没意识到的结论:在 LPWAN 上,换编码往往比换协议省得多,而且改动更小。这一章也讲清楚各自的代价——JSON 可读且能自我描述所以永远不会消失,Protobuf 需要 schema 因而带来版本管理问题,CBOR 是 JSON 的二进制同构因而在 CoAP 世界里成了默认。第二章讲接口的形状:REST 用资源和状态码、gRPC 用方法和流、HTTP/2 用多路复用解决了队头阻塞的一半——选哪个不是品味问题,是请求模式(一问一答、长轮询、服务端推流、双向流)与网络条件共同决定的。第三章讲一个所有分布式系统都会翻车的话题:时间。设备本地时钟每天漂几秒、NTP 能把它拉到毫秒、PTP 靠硬件打时间戳能到微秒;而如果你只是把设备上报的时间戳直接入库,那么你的数据在做任何跨设备关联时都是不可信的。",
      en: "The protocol decides how bytes travel; the encoding decides how many there are. Chapter one encodes the same telemetry object as JSON, CBOR, MessagePack and Protobuf, counts the bytes and the parse cost, and lands on a conclusion many teams miss: on LPWAN, changing the encoding usually saves more than changing the protocol, and changes less code. It is also honest about the prices — JSON is readable and self-describing so it will never die, Protobuf needs a schema and therefore a versioning discipline, CBOR is the binary isomorph of JSON and therefore the default in the CoAP world. Chapter two covers the shape of interfaces: REST speaks in resources and status codes, gRPC in methods and streams, HTTP/2 solves half of head-of-line blocking with multiplexing — and the choice is not taste, it follows from the request pattern (request/response, long poll, server stream, bidirectional) and the network. Chapter three takes the subject every distributed system eventually crashes into: time. A device clock drifts seconds a day, NTP pulls it to milliseconds, PTP with hardware timestamping reaches microseconds — and if you store the timestamp a device reports without discipline, your data cannot be correlated across devices at all.",
    },
  },
  {
    id: "w8", code: "EN", accent: "accent", level: 3,
    zh: "工程实践", en: "Engineering the Protocol",
    tagline: { zh: "协议在实验室里都能跑通;区别在于断网三小时之后会发生什么。", en: "Every protocol works in the lab. The difference is what happens three hours into an outage." },
    description: {
      zh: "最后一个模块讲的是把协议变成系统时才会出现的问题。第一章讲可靠性的真实形状:重试听起来是最简单的补救,但固定间隔重试会在网络恢复的那一秒钟制造惊群、无退避重试会把一次故障放大成一次雪崩、而没有幂等键的重试会让「一次转账」变成三次;设备侧还要处理存储转发——断网期间存多少、恢复后以多快的速度回放、缓冲满了丢新的还是丢旧的。第二章讲调试,这是本书最实用的一章:同一句「设备连不上」,在物理层要看波形、在链路层要看帧、在网络层要抓包、在应用层要看 broker 的 $SYS 主题,而选错层能让你浪费三天。这一章给出一套按层排除的顺序,以及每层最小的工具集——万用表、逻辑分析仪、串口嗅探、tcpdump/Wireshark 过滤表达式、mosquitto_sub。第三章收口:自己设计一个协议。什么时候不该自己设计(大多数时候)、必须先定下来的十来个决定(字节序、版本字段、长度上限、错误码空间、时间基准)、以及那条最贵的经验——协议里唯一不能改的东西,就是你没有为「以后要改」留下的位置。",
      en: "The last module covers what appears only when a protocol becomes a system. Chapter one gives reliability its real shape: retry sounds like the simplest remedy, but fixed-interval retry creates a thundering herd the second the network returns, retry without backoff amplifies one fault into an avalanche, and retry without an idempotency key turns one transfer into three. On the device side there is store-and-forward — how much to keep during an outage, how fast to replay afterwards, and whether a full buffer drops the newest or the oldest. Chapter two covers debugging and is the most immediately useful chapter here: the same sentence, 'the device will not connect', is a waveform question at the physical layer, a framing question at the link layer, a capture question at the network layer and a $SYS topic question at the application layer — and picking the wrong layer costs three days. It gives a layer-by-layer elimination order and the minimum toolset at each: multimeter, logic analyser, serial sniffer, tcpdump and Wireshark filters, mosquitto_sub. Chapter three closes the book by designing a protocol of your own: when not to (usually), the dozen decisions that must be fixed before the first byte (endianness, a version field, maximum length, the error code space, the time base), and the most expensive lesson available — the only thing you cannot change later is the room you did not leave for changing it.",
    },
  },
  {
    id: "w9", code: "GATE", accent: "primary", level: 3, arch: "pr28-arch",
    zh: "实战一:全国停车道闸", en: "Project I: A National Parking-Gate Platform",
    tagline: { zh: "六十四万台设备挂在 Netty 上并不难,难的是付完钱三秒内把那一根杆抬起来。", en: "Hanging 640,000 devices off Netty is the easy part. The hard part is lifting one barrier within three seconds of payment." },
    description: {
      zh: "前八个模块讲的是协议本身,最后两个模块把它们放进真实系统。第一个项目是一个全国性的停车场 SaaS 平台:接入 8 万个停车场、每个车场平均 4 条车道、每条车道 2 台保持长连接的设备(道闸控制器与车牌识别相机),合计 64 万条 MQTT 长连接;晚高峰每秒 2.8 万条业务消息,叠加每秒 1 万多条心跳;车主在出口扫描车道上的二维码,在微信或支付宝里打开一个用 Vue 写的 H5 页面付款,付完之后要在 3 秒内抬杆。后端用 Spring Boot 与 Spring Cloud 搭建,接入层是一个用 Netty 自研的 MQTT 接入网关——自研并不是因为 EMQX 不好,而是因为这里要的不是一个通用 broker:设备之间从不互相订阅,上行消息全部桥接进消息队列,下行指令按设备 ID 精确投递,需要实现的只是 MQTT 的一个子集,换来的是对连接、鉴权与路由的完全控制。第一章算容量账,并画出接入层、路由层、业务层与 H5 入口的四层架构;第二章深入 Netty 接入层:线程模型与 pipeline、每条连接的内存、内核参数,以及一个节点宕机时 12.8 万台设备同时重连的那一分钟;第三章走完开闸指令的全链路——支付回调的幂等、为什么 QoS 1 的 PUBACK 不等于杆已经抬起、业务回执与指令过期、设备侧去重,以及网络彻底断掉时仍能出场的离线放行码。",
      en: "The first eight modules are about protocols; the last two put them inside real systems. The first project is a national parking SaaS platform: 80,000 car parks, four lanes each on average, two devices per lane holding a long-lived connection (the barrier controller and the licence-plate camera) — 640,000 MQTT connections in all. At the evening peak that is 28,000 business messages a second on top of more than 10,000 heartbeats a second. A driver at the exit scans the QR code on the lane, pays inside WeChat or Alipay on an H5 page written in Vue, and expects the barrier to lift within three seconds. The backend is Spring Boot and Spring Cloud, and the access tier is an MQTT gateway built on Netty — not because EMQX is bad, but because what is needed here is not a general broker: devices never subscribe to one another, every uplink message is bridged into a message queue, and every downlink command is addressed to exactly one device id. Only a subset of MQTT has to be implemented, and in exchange you own connections, authentication and routing outright. Chapter one does the capacity arithmetic and draws the four-tier architecture — access, routing, business services and the H5 entry. Chapter two goes inside the Netty tier: threading model and pipeline, memory per connection, kernel parameters, and the minute in which one node dies and 128,000 devices reconnect at once. Chapter three walks the open-gate command end to end — idempotent payment callbacks, why a QoS 1 PUBACK does not mean the barrier has lifted, business acknowledgements and command expiry, de-duplication on the device, and the offline release code that still lets a car out when the network is gone entirely.",
    },
  },
  {
    id: "w10", code: "PK", accent: "accent", level: 3, arch: "pr31-arch",
    zh: "实战二:百万用户单词 PK", en: "Project II: Real-Time Word Battles for a Million Players",
    tagline: { zh: "两个人抢答同一个单词,300 毫秒的网络差距不应该决定谁赢。", en: "Two players race for the same word. Three hundred milliseconds of network should not decide who wins." },
    description: {
      zh: "第二个项目是一个英语学习 App 里的实时单词 PK:两名玩家按词书与段位匹配,同时看到同一道题——一个单词和四个释义——每题限时 10 秒,答对且更快的一方拿到更多分数,10 道题决出胜负。客户端是 Android(Kotlin)与 iOS(Swift),后端依然是 Spring Boot 与 Spring Cloud。规模按晚高峰 100 万人同时在线、其中 40% 正在对局来算:20 万个房间同时进行,对战消息每秒 20 万条,再加上 100 万条长连接各自的心跳。和停车项目相比,这里的难点从「连接数」转移到了「时间」:匹配要在等待时长与水平差距之间取舍,判题要在网络延迟不同的两个人之间做到公平,移动端要在运营商 NAT、电池与 iOS/Android 的后台限制之间保住一条长连接。第一章给出架构与容量:Netty WebSocket 长连接网关、按房间亲和的对战服务、Redis 匹配池与排行榜、RocketMQ 结算,以及一个会随时段变化的匹配模拟;第二章设计对战协议:WebSocket 二进制帧里的 Protobuf 信封、服务器权威的判题、用 RTT 补偿抹平网络差距的计时方法与它的作弊边界,以及断线之后按序号续局;第三章写客户端:心跳间隔与 NAT 空闲超时的赛跑、蜂窝网络下一次心跳的真实耗电、App 退到后台之后连接的命运与离线推送,以及 WiFi 与 4G 切换时的快速重连。",
      en: "The second project is the real-time word battle inside an English-learning app: two players matched by word list and rank see the same question at the same moment — one word and four definitions — with ten seconds per question; a correct answer scores more the faster it arrives, and ten questions decide the match. The clients are Android (Kotlin) and iOS (Swift); the backend is again Spring Boot and Spring Cloud. Size it for an evening peak of one million players online with 40% of them mid-match: 200,000 rooms running at once, 200,000 battle messages a second, plus a heartbeat on each of the million long-lived connections. Compared with the parking project the difficulty moves from the number of connections to time: matchmaking trades waiting against skill gap, judging must be fair between two people on very different networks, and the mobile client must keep one connection alive between carrier NAT, the battery and the background limits of iOS and Android. Chapter one lays out architecture and capacity — a Netty WebSocket connection gateway, a battle service with room affinity, Redis matchmaking pools and leaderboards, RocketMQ settlement — plus a matchmaking simulation that changes with the time of day. Chapter two designs the battle protocol: a Protobuf envelope inside binary WebSocket frames, server-authoritative judging, RTT compensation that takes the network out of the stopwatch and the cheating margin it opens, and resuming a match by sequence number after a drop. Chapter three writes the clients: the race between heartbeat interval and NAT idle timeout, what one heartbeat really costs on a cellular radio, what happens to the connection when the app goes to the background and how offline push fills the gap, and fast reconnection when the phone switches between Wi-Fi and 4G.",
    },
  },
  {
    id: "w11", code: "WH", accent: "primary", level: 3, arch: "pr34-arch",
    zh: "实战三:智能仓储 IoT 系统", en: "Project III: A Smart-Warehouse IoT System",
    tagline: { zh: "三百台机器人、一条分拣线、四千个数据点——断网那一刻,它们一个都不能停。", en: "Three hundred robots, a sortation line and four thousand data points — and not one of them may stop when the internet does." },
    description: {
      zh: "第三个项目是一座六万平方米的电商履约仓:300 台 AMR 在 Wi-Fi 6 下搬运货架,一条分拣线每小时处理 12,000 个包裹、由 12 台扫码器决定 240 个格口,24 个月台门装着 RFID 通道,三间冷库里有 400 个 LoRaWAN 温度传感器,输送线和 PLC 上还有 4,000 个数据点经 6 台边缘网关上送。和前两个项目不同,这里没有一个协议能包打天下:AMR 与调度系统说 VDA 5050(跑在 MQTT 上的行业调度标准),PLC 说 OPC UA 或 Modbus TCP,传感器说 LoRaWAN 和 BLE,月台读写器说 LLRP,边缘到平台说 Sparkplug B,而云上的仓库管理系统依然是 Spring Boot 与 Spring Cloud。这一模块真正的主题是「断网也不能停」:广域网每月 99.5% 可用听起来不错,折算下来是每月 216 分钟——如果分拣决策、交通管制或月台核验放在云上,这 216 分钟里整座仓库就停摆。第一章画出协议地图,并逐条决定每个控制回路该在设备、PLC、现场边缘还是云上闭环;第二章深入 VDA 5050:话题与 QoS、由节点和边组成的 order、已放行的 base 与未放行的 horizon,以及 Wi-Fi 漫游盲区与节点预约如何一起决定放行多长最合适;第三章讲边缘网关:Sparkplug B 的出生与死亡证书和序号、按变化上报的死区为什么必须大于传感器噪声、别名如何把一条消息压到几十个字节,以及断网几个小时之后数据怎样一条不丢地补回去。",
      en: "The third project is a 60,000 m² e-commerce fulfilment centre: 300 AMRs moving shelves over Wi-Fi 6, a sortation line handling 12,000 parcels an hour where 12 barcode scanners choose between 240 chutes, RFID portals on 24 dock doors, 400 LoRaWAN temperature sensors in three cold rooms, and 4,000 data points on conveyors and PLCs reaching the platform through six edge gateways. Unlike the first two projects, no single protocol carries the site: AMRs and the fleet manager speak VDA 5050 (the industry's dispatch standard, running over MQTT), PLCs speak OPC UA or Modbus TCP, sensors speak LoRaWAN and BLE, dock readers speak LLRP, the edge speaks Sparkplug B to the platform, and the warehouse management system in the cloud is again Spring Boot and Spring Cloud. The real theme of the module is that the site must not stop when the WAN does: 99.5% monthly availability sounds good until it becomes 216 minutes a month — and if sortation decisions, traffic control or dock verification live in the cloud, the whole building stops for those 216 minutes. Chapter one draws the protocol map and decides, loop by loop, whether each loop closes on the device, in the PLC, on the site edge or in the cloud. Chapter two goes inside VDA 5050: topics and QoS, orders made of nodes and edges, the released base versus the unreleased horizon, and how Wi-Fi roaming blackouts and node reservations together decide how far ahead to release. Chapter three covers the edge gateway: Sparkplug B birth and death certificates and sequence numbers, why a report-by-exception deadband must sit above the sensor's noise, how aliases shrink a message to a few dozen bytes, and how hours of data come back without a gap after an outage.",
    },
  },
];

const CHAPTERS = [
  /* ============ W1 · FR 协议基础 ============ */
  {
    id: "pr1", code: "FR1", moduleId: "w1", difficulty: 1, hours: 4, prereq: [], viz: "framingLab",
    props: ["消息边界", "长度前缀", "分隔符与转义", "COBS / SLIP", "重同步"],
    title: { zh: "什么是协议:成帧与消息边界", en: "What a Protocol Is: Framing & Message Boundaries" },
    summary: {
      zh: "把两台设备接起来,你得到的不是「消息」,是一条字节流:你调用一次 send 发出 20 字节,对面可能一次 read 只拿到 8 字节,也可能一次拿到 47 字节——里面装着两条半消息。所有协议的第一个任务,就是在这条流上重新划出边界。本章给出四种做法并逐一拆开它们的失败方式:固定长度最简单但浪费且不可扩展;分隔符(比如换行、0x7E)读起来直观,但数据里出现分隔符时必须转义,而忘记转义是嵌入式代码里最经典的一类 bug;长度前缀最常用,代价是必须先知道长度,而且必须校验长度上限——否则一个损坏的长度字段会让接收方申请 4GB 内存;自描述格式(TLV)最灵活,也最容易写出无限循环的解析器。报文台让你选一种成帧方式,发一串消息,在中间注入噪声或截断,然后观察接收方要丢掉多少字节才能重新对齐——这就是「重同步代价」,也是评价一种成帧方式的真正标准。",
      en: "Connect two devices and what you get is not messages but a stream of bytes: you call send once with 20 bytes and the other side may read 8, or 47 containing two and a half messages. The first job of every protocol is to redraw the boundaries. This chapter gives four techniques and dissects how each fails. Fixed length is the simplest, wasteful and unextendable. A delimiter (newline, 0x7E) reads naturally until the data contains the delimiter, at which point you must escape — and forgetting to escape is the most classic bug in embedded code. A length prefix is the common choice, at the price of knowing the length in advance and of validating a maximum — otherwise one corrupted length field has the receiver allocating four gigabytes. Self-describing TLV is the most flexible and the easiest to turn into a parser that loops forever. The bench lets you pick a framing, send a burst, inject noise or truncation, and watch how many bytes the receiver must discard before it locks on again — resynchronisation cost, which is the honest way to compare framings.",
    },
    objectives: [
      { zh: "解释为什么 TCP 与串口都不保留消息边界", en: "Explain why neither TCP nor a serial port preserves message boundaries" },
      { zh: "在长度前缀、分隔符、固定长度、TLV 之间做出有理由的选择", en: "Choose between length prefix, delimiter, fixed length and TLV with reasons" },
      { zh: "写一个能从噪声中重新同步的接收状态机", en: "Write a receiver state machine that resynchronises after noise" },
      { zh: "指出长度字段必须校验的两个上限", en: "Name the two bounds a length field must always be checked against" },
    ],
    outline: [
      { zh: "字节流不是消息流:粘包与半包", en: "A byte stream is not a message stream" },
      { zh: "四种成帧方式与各自的失败模式", en: "Four framings and how each one fails" },
      { zh: "转义、COBS 与 SLIP:让分隔符永不出现在数据里", en: "Escaping, COBS and SLIP: keeping the delimiter out of the data" },
      { zh: "接收状态机:IDLE → LEN → BODY → CHECK", en: "The receive state machine: IDLE → LEN → BODY → CHECK" },
    ],
  },
  {
    id: "pr2", code: "FR2", moduleId: "w1", difficulty: 1, hours: 5, prereq: ["pr1"], viz: "byteLab",
    props: ["大端与小端", "网络字节序", "结构体对齐", "位域与掩码", "IEEE 754"],
    title: { zh: "字节序、位域与对齐:同一段字节的两种读法", en: "Endianness, Bit Fields & Alignment" },
    summary: {
      zh: "0x12345678 这个 32 位整数写到线上是 12 34 56 78 还是 78 56 34 12?两种都对,取决于约定;而当两端约定不一致时,你不会得到错误,你会得到一个看起来很像随机数的值——2018103328。这就是字节序 bug 的特点:它不崩溃,它只是安静地给出错误答案。本章把这件事讲到能自己动手排查的程度:大端(网络字节序)与小端的物理含义、htons/ntohl 系列到底在做什么、为什么 Modbus 是大端而 Intel 平台是小端、以及那些「混合端」的现实设备(有些电表把 32 位浮点拆成两个 16 位寄存器,而且顺序是反的)。第二部分讲位域:一个状态字里的第 3 到第 6 位表示什么,怎么用掩码和移位取出来,以及为什么 C 语言的 bit-field 语法在跨平台协议里不能用。第三部分讲对齐与填充:直接把 struct 指针指向收到的缓冲区并解引用,在 x86 上侥幸能跑,在 ARM Cortex-M0 上会直接 HardFault。报文台让你输入一个数值,同时看到它在两种字节序、几种类型下的字节表示,并把 IEEE 754 浮点的符号位、指数、尾数拆给你看。",
      en: "Does the 32-bit integer 0x12345678 go on the wire as 12 34 56 78 or 78 56 34 12? Both are correct; it depends on the agreement. And when the two ends disagree you do not get an error, you get something that looks like a random number: 2018103328. That is the signature of an endianness bug — it does not crash, it quietly returns the wrong answer. This chapter takes it far enough that you can debug one: what big endian (network byte order) and little endian physically mean, what the htons/ntohl family actually does, why Modbus is big endian while your Intel machine is little endian, and the real 'mixed endian' devices out there (meters that split a 32-bit float across two 16-bit registers, in the other order). The second part covers bit fields: what bits 3 to 6 of a status word mean, how to mask and shift them out, and why C's bit-field syntax must not be used in a cross-platform protocol. The third covers alignment and padding: casting a struct pointer onto a received buffer and dereferencing it gets away with it on x86 and raises a HardFault on a Cortex-M0. The bench takes a value and shows its bytes in both orders across several types, and pulls an IEEE 754 float apart into sign, exponent and mantissa.",
    },
    objectives: [
      { zh: "在十六进制转储中一眼认出字节序错误", en: "Recognise an endianness bug on sight in a hex dump" },
      { zh: "正确使用 htons/ntohl 与显式的打包函数", en: "Use htons/ntohl and explicit packing functions correctly" },
      { zh: "用掩码与移位安全地读写位域", en: "Read and write bit fields safely with masks and shifts" },
      { zh: "说明未对齐访问在哪些平台上会崩溃", en: "State where unaligned access crashes and where it merely slows down" },
    ],
    outline: [
      { zh: "同一个数,两种字节:大端、小端与网络字节序", en: "One number, two byte orders — and 'network' order" },
      { zh: "Modbus 的 32 位陷阱:寄存器对与字序", en: "The Modbus 32-bit trap: register pairs and word order" },
      { zh: "位域:掩码、移位,以及为什么别用 C 的 bit-field", en: "Bit fields: mask, shift, and why not to use C bit-fields" },
      { zh: "对齐、填充与 packed:别把 struct 直接指到缓冲区上", en: "Alignment, padding and packed: do not cast a struct onto a buffer" },
    ],
  },
  {
    id: "pr3", code: "FR3", moduleId: "w1", difficulty: 2, hours: 5, prereq: ["pr2"], viz: "crcLab",
    props: ["奇偶校验", "校验和", "CRC 多项式", "突发错误", "汉明距离"],
    title: { zh: "错误检测:校验和、CRC 与它们抓不住的东西", en: "Error Detection: Checksums, CRC & What They Miss" },
    summary: {
      zh: "线上会翻位。电机启动的瞬间、几百米双绞线的末端、雷雨天的架空线,翻的还不止一位——真实世界的错误是成串出现的(突发错误)。所以问题不是「要不要校验」,而是「这种校验漏掉哪一类错误」。本章按强度排开四种手段:奇偶位只能发现奇数个位翻转,两位一起翻它就瞎了;算术校验和便宜,但对调换字节顺序完全免疫——把两个字节交换位置,和不变,校验通过;CRC 用多项式除法,对小于多项式位宽的突发错误提供确定性的检测保证,这是它和校验和的本质差别,不是「更强一点」;而当链路不允许重发时(深空、闪存、LoRa),就必须上纠错码,用冗余换取无需重传的恢复能力。报文台让你选一种校验、发一帧、翻任意几位,直接看结果:哪些被抓到、哪些悄悄通过。你会亲眼看到校验和放过一整类错误而 CRC-16 全部抓住。本章也给出工程上最实用的一句话:CRC 的多项式必须和对端完全一致,包括初值、反射和异或输出,而 Modbus 的 CRC-16 与 CCITT 的 CRC-16 是两个不同的东西。",
      en: "Wires flip bits. At the moment a motor starts, at the far end of a few hundred metres of twisted pair, on an overhead line in a thunderstorm — and they rarely flip one at a time. Real-world corruption arrives in bursts. So the question is never 'should we check' but 'which errors does this check miss'. The chapter lines up four techniques by strength. A parity bit sees an odd number of flipped bits and is blind to two. An arithmetic checksum is cheap and entirely immune to reordering — swap two bytes and the sum is unchanged, so the frame passes. A CRC is polynomial division and gives a deterministic guarantee for bursts shorter than its width, which is the real difference from a checksum rather than 'a bit stronger'. And where retransmission is impossible — deep space, flash memory, LoRa — you need error correction, trading redundancy for recovery without a retry. The bench lets you pick a check, send a frame, flip any bits and see exactly what happens: what gets caught and what passes silently. You will watch a checksum wave through a whole class of corruption that CRC-16 catches every time. It also gives the most practical sentence in the chapter: the polynomial must match the far end exactly — initial value, reflection and final XOR included — and Modbus CRC-16 and CCITT CRC-16 are different animals.",
    },
    objectives: [
      { zh: "说明校验和与 CRC 在错误检测能力上的本质差别", en: "State the real difference in detection power between checksum and CRC" },
      { zh: "手工与查表两种方式实现 CRC-16/Modbus", en: "Implement CRC-16/Modbus both bitwise and by table" },
      { zh: "根据链路特性选择检错强度或纠错码", en: "Choose detection strength — or error correction — from the link's behaviour" },
      { zh: "指出 CRC 参数(初值/反射/异或)不一致的排查方法", en: "Diagnose a CRC parameter mismatch (init, reflection, final XOR)" },
    ],
    outline: [
      { zh: "错误长什么样:单点翻转与突发错误", en: "What errors look like: single flips and bursts" },
      { zh: "奇偶、校验和、CRC:三级检错能力", en: "Parity, checksum, CRC: three levels of detection" },
      { zh: "CRC 就是多项式除法(以及为什么它抓得住突发)", en: "CRC is polynomial division — and why bursts cannot hide" },
      { zh: "不能重传时:纠错码与冗余的代价", en: "When you cannot retransmit: error correction and its overhead" },
    ],
  },

  /* ============ W2 · SR 串行链路与电气层 ============ */
  {
    id: "pr4", code: "SR1", moduleId: "w2", difficulty: 2, hours: 5, prereq: ["pr1"], viz: "uartLab",
    props: ["波特率", "起始位与停止位", "中点采样", "时钟容差", "帧错误"],
    title: { zh: "UART 与 RS-232:异步串口的时序", en: "UART & RS-232: The Timing of an Async Link" },
    summary: {
      zh: "UART 是几乎每个人接触的第一个真实协议,也是最容易被当成「插上就有」的协议。它的全部魔法在于一件事:两端没有共享时钟,靠各自的晶振数时间,而对齐只发生一次——在起始位的下降沿。之后接收方按约定的波特率,在每一位的中点采样,一直数到停止位。这个机制立刻给出了两个可以计算的结论。第一,时钟容差是有限的:如果两端波特率差 x%,到第 10 位时累计偏差是 10x% 个位宽,超过半个位宽就采错,所以容差上限约 ±5%,工程上要求 ±2% 以内——这解释了为什么很多低成本 MCU 用内部 RC 振荡器跑串口会在温度变化时莫名其妙丢数据。第二,停止位不是浪费:它保证下一个起始位的下降沿一定能被识别出来。本章还讲清 RS-232 的电平(±3V 到 ±15V,而且逻辑 1 是负电压)、为什么它和 TTL 串口直接对接会烧片、流控(RTS/CTS)在什么情况下真的需要,以及那个永恒的问题:接收缓冲区溢出为什么在你加了一句打印之后才出现。报文台把一个字节画成波形,让你调波特率、校验位、停止位和两端时钟偏差,看第几位开始采错。",
      en: "UART is the first real protocol most people meet and the one most often treated as 'it just works'. Its entire magic is that the two ends share no clock: each counts time on its own crystal and they align exactly once, on the falling edge of the start bit. After that the receiver samples the middle of each bit at the agreed rate until the stop bit. Two computable consequences follow immediately. First, clock tolerance is finite: if the ends differ by x%, by the tenth bit the drift is 10x% of a bit width, and half a bit width is the failure point — so the ceiling is about ±5% and engineering practice demands ±2%. That is why cheap MCUs running UART off an internal RC oscillator lose bytes when the room warms up. Second, the stop bit is not wasted: it guarantees the next start edge is recognisable. The chapter also covers RS-232 levels (±3 V to ±15 V, with logic 1 as the negative one), why wiring it straight to a TTL pin destroys the pin, when RTS/CTS flow control genuinely matters, and the eternal question of why the receive buffer only overflows after you add a print statement. The bench draws one byte as a waveform and lets you move baud rate, parity, stop bits and clock mismatch to find the bit where sampling goes wrong.",
    },
    objectives: [
      { zh: "画出一个字节在 UART 上的完整波形", en: "Draw the complete waveform of one byte on a UART" },
      { zh: "由波特率与时钟误差算出可容忍的偏差上限", en: "Compute the tolerable clock mismatch from baud rate and bit count" },
      { zh: "区分帧错误、校验错误与溢出错误的成因", en: "Distinguish framing, parity and overrun errors by cause" },
      { zh: "在 Python / C / Java 中正确地按帧读串口", en: "Read framed messages from a serial port in Python, C and Java" },
    ],
    outline: [
      { zh: "没有时钟线的通信:起始位与中点采样", en: "Communication without a clock line: start bit and mid-bit sampling" },
      { zh: "8N1 是什么意思,以及每一位的代价", en: "What 8N1 means, and the cost of each bit" },
      { zh: "时钟容差:±2% 从哪来", en: "Clock tolerance: where ±2% comes from" },
      { zh: "RS-232 电平、流控与三种典型错误", en: "RS-232 levels, flow control and three classic errors" },
    ],
  },
  {
    id: "pr5", code: "SR2", moduleId: "w2", difficulty: 2, hours: 6, prereq: ["pr4"], viz: "rs485Lab",
    props: ["差分信号", "共模抑制", "半双工与 DE", "终端电阻", "菊花链拓扑"],
    title: { zh: "RS-485:差分、半双工与一条线上的三十二个设备", en: "RS-485: Differential, Half Duplex, Thirty-Two Devices on One Pair" },
    summary: {
      zh: "RS-232 在办公室里够用,在车间里活不过一个变频器启动。RS-485 把信号从「对地电压」换成「两根线之间的电压差」,于是耦合进来的噪声同时出现在两根线上、相减之后抵消——这就是共模抑制,也是它能在电机噪声里跑一千二百米的原因。代价是一整套新的工程约束,而它们几乎构成了现场调试问题的全部:总线必须是一条链(不能是星形),两端各接一个 120Ω 终端电阻(不接会反射,接多了会拉垮驱动能力);空闲时总线电平不确定,所以需要偏置电阻把它拉到确定的隐性状态,否则第一个起始位会被噪声伪造出来;它是半双工的,所以任何时刻只能有一个设备发送,必须有一层协议(通常是 Modbus)规定谁先说话;而收发切换靠 DE 引脚,翻转早了会截断自己发出的最后一个字节,翻转晚了会把对方的第一个字节吃掉——这两件事加起来占了 RS-485 新手问题的一大半。报文台让你搭一条总线:调节点数、线长、波特率、终端与偏置的开关,看误码率和最大可用速率怎么变,并让你在 DE 翻转时刻上前后各挪几微秒,看数据怎么被自己砍掉。",
      en: "RS-232 is fine in an office and will not survive one variable-frequency drive starting up. RS-485 changes the signal from 'voltage against ground' to 'the difference between two wires', so noise coupled into both appears identically on each and cancels in the subtraction — common-mode rejection, and the reason it runs 1200 metres through motor noise. The price is a set of engineering constraints that between them account for nearly every field problem: the bus must be a daisy chain, never a star; both ends need a 120 Ω terminator (none and you get reflections, too many and the driver collapses); the idle level is undefined, so bias resistors must pull it to a definite recessive state or noise will forge the first start bit; it is half duplex, so exactly one device may transmit at a time and a layer above (usually Modbus) must decide who; and the direction is switched by a DE pin, where flipping too early truncates the last byte you sent and too late swallows the first byte of the reply. Those two together are most of what newcomers hit. The bench builds a bus: node count, cable length, baud rate, termination and bias switches, showing error rate and the usable speed ceiling — and lets you move the DE turnaround by microseconds to watch your own data being cut off.",
    },
    objectives: [
      { zh: "解释差分传输如何抵消共模噪声", en: "Explain how differential signalling cancels common-mode noise" },
      { zh: "为一条现场总线正确布置终端与偏置", en: "Terminate and bias a field bus correctly" },
      { zh: "计算 DE 引脚的安全翻转时刻", en: "Compute a safe turnaround instant for the DE pin" },
      { zh: "由线长与波特率判断一条总线是否可行", en: "Judge whether a bus is feasible from length and baud rate" },
    ],
    outline: [
      { zh: "为什么差分能跑一千二百米", en: "Why differential runs 1200 metres" },
      { zh: "拓扑、终端电阻与反射", en: "Topology, termination and reflections" },
      { zh: "偏置电阻:空闲时总线该是什么电平", en: "Bias: what the idle bus level must be" },
      { zh: "半双工的时序:DE 翻转、静默间隔与谁先说话", en: "Half-duplex timing: DE turnaround, silence gaps, who speaks first" },
    ],
  },
  {
    id: "pr6", code: "SR3", moduleId: "w2", difficulty: 2, hours: 5, prereq: ["pr4"], viz: "busPickLab",
    props: ["I²C 地址与 ACK", "SPI 模式与片选", "1-Wire 时隙", "总线仲裁", "上拉与速率"],
    title: { zh: "I²C、SPI 与 1-Wire:板子内部的三种总线", en: "I²C, SPI & 1-Wire: Three Buses Inside One Board" },
    summary: {
      zh: "板子内部的通信不需要跑一千米,于是设计目标完全变了:省引脚、省功耗、能挂多个芯片。三种主流方案代表三种取舍。I²C 只用两根线(SCL/SDA),靠 7 位地址寻址,每个字节后面跟一个 ACK 位,总线是开漏加上拉——这既让多主成为可能,也让速度受限于上拉电阻和总线电容(这就是为什么把 I²C 拉长到半米以上通常就不工作了)。它最著名的实际问题是地址冲突:很多传感器只有一两个可选地址,你想在一块板上挂三个同型号器件时就得上多路复用器。SPI 用四根线换速度:有独立时钟、独立收发线和片选,可以跑到几十 MHz,是屏幕、Flash、ADC 的默认选择,代价是每多一个从设备就多一根片选线,而且它没有应答机制——从设备是死是活,主设备一无所知。1-Wire 走到另一个极端:一根线既供电又通信,靠时隙长度编码 0 和 1,速度慢但布线便宜,DS18B20 温度传感器让它成为一代人的入门项目。报文台把三者放在一起,用引脚数、速率、设备数、距离和是否需要应答这五个维度打分,并模拟 I²C 的地址应答与 SPI 的移位过程。",
      en: "Inside a board nothing needs to travel a kilometre, so the design goals change completely: save pins, save power, carry several chips. Three mainstream answers represent three trades. I²C uses two wires (SCL/SDA), addresses devices with 7 bits, follows every byte with an ACK bit, and is open-drain with pull-ups — which is what makes multi-master possible and what limits speed to the pull-up resistance and bus capacitance (and why stretching I²C past half a metre usually stops working). Its famous practical problem is address collision: many sensors offer one or two addresses, so the third identical part on a board needs a multiplexer. SPI spends four wires to buy speed: separate clock, separate data lines each way and a chip select, tens of megahertz, the default for displays, flash and ADCs — at the price of one more select line per device and of having no acknowledgement at all, so the master cannot tell a working slave from a dead one. 1-Wire goes to the other extreme: a single wire carries both power and data, encoding bits as time slots — slow, cheap to wire, and through the DS18B20 the first project of a generation. The bench scores all three across pins, rate, device count, distance and whether you need an acknowledgement, and animates I²C address acknowledgement and SPI shifting.",
    },
    objectives: [
      { zh: "为一个具体器件在 I²C / SPI / 1-Wire 中做出选择", en: "Choose between I²C, SPI and 1-Wire for a specific part" },
      { zh: "读懂 I²C 的起始、地址、ACK、停止时序", en: "Read an I²C start, address, ACK and stop sequence" },
      { zh: "说清 SPI 的四种模式与片选的作用", en: "Explain SPI's four modes and what chip select does" },
      { zh: "排查地址冲突、上拉不足与时钟拉伸问题", en: "Diagnose address collisions, weak pull-ups and clock stretching" },
    ],
    outline: [
      { zh: "两线、四线、一线:引脚预算决定一切", en: "Two wires, four wires, one wire: the pin budget decides" },
      { zh: "I²C:地址、ACK、开漏与时钟拉伸", en: "I²C: addressing, ACK, open drain and clock stretching" },
      { zh: "SPI:模式、片选与没有应答的后果", en: "SPI: modes, chip select and the cost of no acknowledgement" },
      { zh: "1-Wire:用时间编码比特,以及寄生供电", en: "1-Wire: encoding bits in time, and parasitic power" },
    ],
  },

  /* ============ W3 · FB 现场总线与工业协议 ============ */
  {
    id: "pr7", code: "FB1", moduleId: "w3", difficulty: 2, hours: 6, prereq: ["pr3", "pr5"], viz: "modbusLab",
    props: ["功能码", "寄存器模型", "CRC-16", "异常码", "3.5 字符静默"],
    title: { zh: "Modbus RTU:一个 1979 年的协议为什么还活着", en: "Modbus RTU: Why a 1979 Protocol Is Still Everywhere" },
    summary: {
      zh: "Modbus 的数据模型只有四张表:线圈(可读写的位)、离散输入(只读的位)、保持寄存器(可读写的 16 位)、输入寄存器(只读的 16 位)。一次请求就是「从站地址 + 功能码 + 起始地址 + 数量 + CRC」,一共八个字节。就这么简单——而这正是它统治工业现场四十多年的原因:任何一个只有几 KB 内存的单片机都能实现它,任何两个厂家的实现都能对上。本章把一帧请求和一帧响应逐字节拆开,包括最容易搞错的三件事。第一,地址偏移:文档里的 40001 号寄存器在报文里是地址 0,而 4x/3x 这套编号习惯让无数人读错了一个寄存器。第二,异常响应:功能码最高位置 1 表示出错,后面跟一个异常码(0x02 是地址非法,0x03 是数据值非法),而大多数半成品实现遇到异常直接超时,让你以为是线路问题。第三,帧边界:RTU 模式没有起始符和结束符,一帧的结束是靠总线静默 3.5 个字符时间来判定的——在 9600 波特下大约是 4 毫秒,而在一台跑 Linux 的网关上,你的用户态程序未必能保证这个时序。报文台让你逐字段拼出一个请求,改任意一个字节看 CRC 怎么变,并模拟从站的正常响应、异常响应与超时。",
      en: "Modbus has four tables: coils (writable bits), discrete inputs (read-only bits), holding registers (writable 16-bit words) and input registers (read-only words). A request is slave address, function code, start address, quantity and CRC — eight bytes. That is all, and it is exactly why the protocol has ruled the factory floor for forty years: an MCU with a few kilobytes can implement it and any two vendors' implementations interoperate. This chapter takes a request and a response apart byte by byte, including the three things most often got wrong. First, address offset: register 40001 in the manual is address 0 in the frame, and the 4x/3x numbering convention has made countless people read the neighbouring register. Second, exception responses: the high bit of the function code set means failure, followed by an exception code (0x02 illegal address, 0x03 illegal value) — and most half-finished implementations simply time out instead, so you go looking at the cabling. Third, frame boundaries: RTU has no start or end character; a frame ends when the bus has been silent for 3.5 character times, about 4 ms at 9600 baud — a timing a userspace program on a Linux gateway cannot always guarantee. The bench assembles a request field by field, recomputing the CRC as you change any byte, and simulates a normal response, an exception and a timeout.",
    },
    objectives: [
      { zh: "手工拼出并校验一帧 Modbus RTU 请求", en: "Assemble and verify a Modbus RTU request by hand" },
      { zh: "在四种寄存器表与地址偏移之间不出错", en: "Navigate the four tables and the address offset without error" },
      { zh: "正确处理异常响应而不是让它超时", en: "Handle exception responses instead of letting them time out" },
      { zh: "解释 3.5 字符静默对实现方式的约束", en: "Explain what 3.5-character silence demands of an implementation" },
    ],
    outline: [
      { zh: "四张表与功能码:整个数据模型", en: "Four tables and the function codes: the whole data model" },
      { zh: "一帧请求的八个字节", en: "The eight bytes of one request" },
      { zh: "异常码:设备想告诉你什么", en: "Exception codes: what the device is trying to tell you" },
      { zh: "RTU 与 ASCII、静默间隔与超时设置", en: "RTU versus ASCII, silence gaps and timeout tuning" },
    ],
  },
  {
    id: "pr8", code: "FB2", moduleId: "w3", difficulty: 2, hours: 5, prereq: ["pr7"], viz: "pollLab",
    props: ["MBAP 报文头", "轮询周期", "块读合并", "网关与串并转换", "扫描预算"],
    title: { zh: "Modbus TCP、网关与轮询预算", en: "Modbus TCP, Gateways & the Polling Budget" },
    summary: {
      zh: "Modbus TCP 只做了一件事:把 RTU 帧里的 CRC 去掉(因为 TCP 已经保证完整性),前面加上一个七字节的 MBAP 头(事务 ID、协议 ID、长度、单元 ID),然后塞进一个 TCP 连接。理解这一点之后,一个常见误解也就自然消解了:Modbus TCP 不是「更快的 Modbus」,它只是换了一条链路;真正的瓶颈往往还在网关后面那条 9600 波特的串行线上。本章的核心是一个很多项目直到验收才算的数:轮询预算。一台从站读 40 个寄存器,请求 8 字节、响应 85 字节,一共 93 字节;9600 波特下一个字节约 1.04 毫秒,加上从站处理时间和 3.5 字符静默,一次事务约 110 毫秒;一百台设备串在一条线上就是 11 秒一轮——而上位机上写着「实时」。报文台把这个预算做成可调的:设备数、每台寄存器数、波特率、RTU 或 TCP、是否合并块读,直接算出扫描周期,并显示合并读取(把 40 个分散寄存器合并成 2 次连续块读)能带来多大的改善。本章也讲网关的真实行为:多个 TCP 客户端同时访问同一台串行从站时,网关内部是排队的,而排队意味着延迟叠加——这是「加一个客户端之后所有人都变慢了」的答案。",
      en: "Modbus TCP does one thing: it removes the CRC from an RTU frame (TCP already guarantees integrity), prefixes a seven-byte MBAP header (transaction id, protocol id, length, unit id) and puts it in a TCP connection. Once that is clear a common misconception dissolves: Modbus TCP is not 'faster Modbus', it is a different link — and the bottleneck usually remains the 9600-baud serial line behind the gateway. The heart of this chapter is a number most projects compute for the first time at acceptance: the polling budget. Reading 40 registers is an 8-byte request and an 85-byte response, 93 bytes; at 9600 baud a byte is about 1.04 ms, and with slave turnaround and 3.5-character silence a transaction is roughly 110 ms. One hundred devices on one line is eleven seconds per round — under a dashboard labelled 'real time'. The bench makes that budget adjustable: device count, registers each, baud rate, RTU or TCP, block-read merging on or off, and shows what merging 40 scattered registers into two contiguous reads is worth. The chapter also covers what a gateway really does when several TCP clients hit one serial slave: it queues internally, and queueing means latency stacks — which is the answer to 'everything got slower when we added one client'.",
    },
    objectives: [
      { zh: "读懂并构造一帧 Modbus TCP(MBAP + PDU)", en: "Read and build a Modbus TCP frame (MBAP + PDU)" },
      { zh: "为一个现场规模算出真实的扫描周期", en: "Compute the real scan cycle for a site" },
      { zh: "用块读合并把轮询时间压下来", en: "Cut polling time by merging registers into block reads" },
      { zh: "解释网关排队为什么让所有客户端都变慢", en: "Explain why gateway queueing slows every client at once" },
    ],
    outline: [
      { zh: "MBAP 头:七个字节买到了什么", en: "The MBAP header: what seven bytes buy" },
      { zh: "轮询预算:字节 → 毫秒 → 扫描周期", en: "The polling budget: bytes → milliseconds → scan cycle" },
      { zh: "块读合并与寄存器布局设计", en: "Block reads and designing the register map" },
      { zh: "网关、并发客户端与超时/重试的相互作用", en: "Gateways, concurrent clients, and how timeout meets retry" },
    ],
  },
  {
    id: "pr9", code: "FB3", moduleId: "w3", difficulty: 3, hours: 6, prereq: ["pr3"], viz: "canLab",
    props: ["位仲裁", "ID 即优先级", "位填充", "错误帧与总线关闭", "CANopen PDO"],
    title: { zh: "CAN 与 CANopen:让多个节点同时说话", en: "CAN & CANopen: Letting Several Nodes Talk at Once" },
    summary: {
      zh: "以太网遇到冲突的办法是「检测到冲突就退避重发」,CAN 的办法是让冲突根本不产生破坏:所有节点同时发送 ID,总线是线与的(显性 0 压过隐性 1),任何一个节点在发出 1 却读回 0 时立刻退出仲裁——于是 ID 数值最小的那一帧毫发无损地继续发下去,其他节点自动变成接收者,并在总线空闲时重试。这个机制让 CAN 同时获得了两个别的总线很难兼得的性质:多主(不需要一个主站轮询)和确定性(高优先级消息的最坏延迟可以算出来)。本章从这个仲裁机制出发,讲清 ID 就是优先级、为什么 CAN 的数据段只有 8 字节(短帧才能保证低延迟)、位填充如何维持同步又如何让帧长变得不固定、以及错误计数器与总线关闭状态——一个坏节点会先被自己隔离,这是 CAN 在汽车上被信任的原因之一。后半章讲 CANopen:它在 CAN 之上定义了对象字典、PDO(周期性过程数据)、SDO(参数配置)和心跳,把「一堆 ID」变成一个可互操作的设备模型。报文台让你在一条总线上放几组周期消息,调节比特率与负载,看仲裁的结果、每条消息的最坏响应时间,以及总线负载超过某个点之后低优先级消息开始饿死。",
      en: "Ethernet handles collisions by detecting them and backing off. CAN prevents them from doing damage at all: every node transmits its identifier simultaneously, the bus is wired-AND (a dominant 0 overrides a recessive 1), and any node that sends a 1 but reads back a 0 immediately withdraws. The frame with the lowest identifier continues undamaged, everyone else becomes a receiver and retries when the bus is idle. That mechanism gives CAN two properties rarely found together: multi-master operation with no polling master, and determinism, because the worst-case latency of a high-priority message can be computed. From arbitration the chapter derives the rest: the identifier is the priority, the data field is only 8 bytes because short frames are what keep latency bounded, bit stuffing maintains synchronisation while making the frame length variable, and the error counters with the bus-off state mean a faulty node isolates itself — one reason CAN is trusted in vehicles. The second half covers CANopen, which adds an object dictionary, PDOs for cyclic process data, SDOs for configuration and a heartbeat, turning 'a pile of identifiers' into an interoperable device model. The bench puts several periodic message sets on one bus, varies bit rate and load, and shows arbitration outcomes, worst-case response times, and the load level past which low-priority messages begin to starve.",
    },
    objectives: [
      { zh: "解释位仲裁如何做到无损冲突解决", en: "Explain how bitwise arbitration resolves contention without loss" },
      { zh: "由 ID 分配推出各消息的最坏响应时间", en: "Derive worst-case response times from an identifier assignment" },
      { zh: "读懂错误计数器与总线关闭的含义", en: "Read the error counters and understand bus-off" },
      { zh: "用 CANopen 的 PDO/SDO/心跳描述一个设备", en: "Describe a device with CANopen PDOs, SDOs and heartbeat" },
    ],
    outline: [
      { zh: "线与总线与显性位:仲裁的物理基础", en: "Wired-AND and dominant bits: the physics of arbitration" },
      { zh: "ID 即优先级,以及饥饿问题", en: "The identifier is the priority — and starvation" },
      { zh: "位填充、CRC 与错误帧", en: "Bit stuffing, CRC and error frames" },
      { zh: "CANopen:对象字典、PDO、SDO、心跳", en: "CANopen: object dictionary, PDO, SDO, heartbeat" },
    ],
  },

  /* ============ W4 · NW 网络与传输 ============ */
  {
    id: "pr10", code: "NW1", moduleId: "w4", difficulty: 2, hours: 5, prereq: ["pr2"], viz: "encapLab",
    props: ["分层与封装", "以太网帧", "IP 头与 MTU", "分片", "头部开销比"],
    title: { zh: "分层、以太网与 IP:一个字节的旅程", en: "Layering, Ethernet & IP: The Journey of One Byte" },
    summary: {
      zh: "分层模型常常被当成一张要背的图,但它其实是一件可以直接观察的事:每往下一层,就在你的数据前面多套一个头。本章把这件事变成算术。一个 12 字节的温度读数,加 8 字节 UDP 头是 20,加 20 字节 IPv4 头是 40,加 14 字节以太网头和 4 字节 FCS 是 58,再加前导码和帧间隙,线上实际占用 84 字节——有效载荷 14%。这个比例在千兆局域网里无所谓,在按字节计费的蜂窝网络或者按空中时间计费的 LPWAN 上,它就是账单本身。理解开销之后,MTU 和分片就有了意义:以太网 1500 字节的 MTU 是一个历史遗留的折中,而当一个 1500 字节的包遇到一条 MTU 1400 的隧道时,要么分片(而分片包只要丢一片就整包重传,还常常被防火墙丢弃),要么依赖路径 MTU 发现(而它依赖 ICMP,而很多网络把 ICMP 全禁了)——这就是「大部分请求正常、偶尔某个大响应永远超时」这类幽灵故障的成因。报文台让你选一层一层地封装一个载荷,实时显示每层的头、总字节数与有效载荷占比,并把包大小推过 MTU,看分片怎么发生、丢一片的代价是多少。",
      en: "The layering model is usually taught as a diagram to memorise; it is in fact something you can watch happen: every layer down adds a header in front of your data. This chapter turns that into arithmetic. A 12-byte temperature reading plus an 8-byte UDP header is 20, plus a 20-byte IPv4 header is 40, plus 14 bytes of Ethernet header and a 4-byte FCS is 58, and with preamble and interframe gap the wire actually carries 84 — the payload is 14% of it. On a gigabit LAN that does not matter; on a cellular plan billed per byte or an LPWAN billed in airtime it is the bill. Once overhead is concrete, MTU and fragmentation acquire meaning: Ethernet's 1500 bytes is a historical compromise, and when a 1500-byte packet meets a tunnel with an MTU of 1400 you either fragment (losing one fragment costs the whole packet, and firewalls often drop fragments) or rely on path MTU discovery (which relies on ICMP, which many networks block entirely). That is the origin of the ghost fault where most requests are fine and one large response hangs forever. The bench encapsulates a payload layer by layer, showing each header, the running total and the payload ratio, then pushes the packet past the MTU to show fragmentation and what losing one fragment costs.",
    },
    objectives: [
      { zh: "算出一个小载荷在以太网上的真实开销比", en: "Compute the true overhead ratio of a small payload on Ethernet" },
      { zh: "读懂以太网 / IP / UDP 头的关键字段", en: "Read the fields that matter in Ethernet, IP and UDP headers" },
      { zh: "解释 MTU、分片与路径 MTU 发现的失效方式", en: "Explain MTU, fragmentation and how path MTU discovery fails" },
      { zh: "判断何时该把多个小消息合并成一个包", en: "Judge when several small messages should become one packet" },
    ],
    outline: [
      { zh: "封装:每一层加一个头", en: "Encapsulation: one header per layer" },
      { zh: "开销的算术:12 字节载荷 = 84 字节线上", en: "The arithmetic of overhead: 12 bytes of payload, 84 on the wire" },
      { zh: "MTU、分片与那个只在大包时出现的故障", en: "MTU, fragmentation and the fault that only large packets see" },
      { zh: "IPv4 / IPv6、地址、NAT 与 IoT 的连接方向", en: "IPv4/IPv6, addressing, NAT and which way an IoT device dials" },
    ],
  },
  {
    id: "pr11", code: "NW2", moduleId: "w4", difficulty: 2, hours: 6, prereq: ["pr10"], viz: "tcpLab",
    props: ["三次握手", "重传与 RTO", "队头阻塞", "Nagle 与延迟确认", "UDP 的取舍"],
    title: { zh: "TCP 与 UDP:可靠性的真实价格", en: "TCP & UDP: What Reliability Actually Costs" },
    summary: {
      zh: "「要可靠就用 TCP」是一句正确但危险的话,因为它掩盖了 TCP 提供可靠性的方式:重传。重传意味着,在一条会丢包的链路上,TCP 不会把丢包变成错误,而是把它变成延迟——而对一个实时控制回路来说,一个迟到 3 秒的正确指令比一个丢失的指令更危险。本章把这件事量化:握手要一个 RTT(加 TLS 就是两到三个);单流吞吐大致受 Mathis 公式约束,与 RTT 成反比、与丢包率的平方根成反比,所以 200ms RTT、2% 丢包的链路上,一条 TCP 流的上限只有几百 kbps,和带宽多大无关;队头阻塞让一个丢失的段挡住它后面所有已经到达的数据。还有那个每年都要被重新发现一次的 40 毫秒:Nagle 算法(攒够一个满包再发)遇上延迟确认(等一会儿再回 ACK),两个各自合理的优化叠在一起,变成一次可预测的停顿——这就是 TCP_NODELAY 存在的理由,也是为什么请求-响应型的小报文必须显式关掉 Nagle。最后讲 UDP 的正确用法:它不是「不可靠的 TCP」,它是「把可靠性的定义权交还给你」,而 QUIC、DTLS、CoAP、大多数实时音视频都建立在这个选择上。报文台让你调 RTT、丢包率、包大小和算法开关,看吞吐、延迟分布与重传次数怎么变。",
      en: "'Use TCP if you need reliability' is true and dangerous, because it hides how TCP delivers reliability: retransmission. On a lossy link TCP does not turn loss into an error, it turns loss into latency — and for a real-time control loop a correct command arriving three seconds late is worse than one that never arrives. This chapter quantifies it. The handshake costs one round trip (two or three with TLS). Single-stream throughput is bounded roughly by the Mathis formula, inversely proportional to RTT and to the square root of loss, so on a 200 ms, 2%-loss link one TCP stream tops out in the hundreds of kilobits regardless of the bandwidth you paid for. Head-of-line blocking lets one missing segment hold back everything behind it that already arrived. And then the 40 milliseconds rediscovered every year: Nagle's algorithm (wait for a full segment) meeting delayed ACK (wait before acknowledging), two individually sensible optimisations composing into a predictable stall — the reason TCP_NODELAY exists and why small request/response traffic must switch Nagle off explicitly. Finally, the honest case for UDP: it is not 'unreliable TCP', it is TCP handing back the right to define reliability yourself, and QUIC, DTLS, CoAP and most real-time media are built on that choice. The bench moves RTT, loss, packet size and the algorithm switches, and shows throughput, the latency distribution and the retransmission count.",
    },
    objectives: [
      { zh: "用丢包率与 RTT 估算一条 TCP 流的吞吐上限", en: "Estimate a TCP stream's ceiling from loss and RTT" },
      { zh: "识别队头阻塞造成的延迟尖峰", en: "Recognise latency spikes caused by head-of-line blocking" },
      { zh: "说明何时必须设置 TCP_NODELAY 与 keepalive", en: "Say when TCP_NODELAY and keepalive are mandatory" },
      { zh: "在 UDP 之上自己定义所需的可靠性级别", en: "Define exactly the reliability you need on top of UDP" },
    ],
    outline: [
      { zh: "握手、序号、确认与重传超时", en: "Handshake, sequence numbers, ACKs and the retransmission timeout" },
      { zh: "丢包变延迟:Mathis 公式与队头阻塞", en: "Loss becomes latency: the Mathis formula and head-of-line blocking" },
      { zh: "Nagle × 延迟确认 = 40 毫秒", en: "Nagle × delayed ACK = 40 milliseconds" },
      { zh: "UDP:什么时候自己实现可靠性更便宜", en: "UDP: when implementing your own reliability is cheaper" },
    ],
  },
  {
    id: "pr12", code: "NW3", moduleId: "w4", difficulty: 3, hours: 6, prereq: ["pr11"], viz: "tlsLab",
    props: ["TLS 握手", "证书链与 CA", "PSK 与 mTLS", "DTLS", "握手成本"],
    title: { zh: "TLS、DTLS 与证书:在不可信的网络上建立信任", en: "TLS, DTLS & Certificates: Trust on an Untrusted Network" },
    summary: {
      zh: "加密不是给协议加的一个开关,它是一笔要在字节、往返和内存上分期付款的账,而在 IoT 上这笔账常常大到能决定架构。本章先把 TLS 握手讲成一个可以数清楚的过程:客户端问候、服务端证书、密钥交换、完成——TLS 1.2 要两个 RTT,TLS 1.3 压到一个,会话复用可以到零;证书链传输本身就是几千字节,对一块靠电池、每次上报只发 20 字节的设备来说,这意味着握手的能耗是数据的一百倍,于是「保持长连接」和「会话复用」从优化变成了必需。接着讲证书到底证明了什么:CA 签名保证的是「这个公钥属于这个域名」,而不是「这个服务是善意的」;设备侧最常见的两种错误是关掉证书校验(那么加密还在,认证没了,中间人可以随便接管)和把根证书硬编码进固件而没有更新机制(那么 CA 轮换的那天你的设备全部掉线)。然后是 mTLS 与 PSK 的取舍:在受限设备上,预共享密钥能把握手压到几百字节,代价是密钥分发与轮换成了你的问题。最后讲 DTLS——UDP 上的 TLS,CoAP 的安全层,它必须自己处理重传、重排与防重放。报文台让你选版本、认证方式与网络条件,数出握手字节数、RTT 数与在电池上的代价。",
      en: "Encryption is not a switch you add to a protocol; it is a bill paid in bytes, round trips and memory, and on IoT that bill is often large enough to decide the architecture. The chapter first makes the TLS handshake countable: client hello, certificate, key exchange, finished — two round trips in TLS 1.2, one in TLS 1.3, zero on resumption. The certificate chain alone is several kilobytes, so for a battery device that reports twenty bytes at a time the handshake costs a hundred times the data, which turns 'keep the connection open' and 'resume the session' from optimisations into requirements. Then, what a certificate actually proves: a CA signature attests that this public key belongs to this name, not that the service behind it means well. The two most common device-side mistakes are disabling verification (encryption survives, authentication does not, and anyone in the middle may take over) and burning a root certificate into firmware with no update path (so every device drops off on the day the CA rotates). Then the mTLS versus PSK trade: on constrained hardware a pre-shared key shrinks the handshake to a few hundred bytes, at the price of making key distribution and rotation your problem. Finally DTLS — TLS over UDP, the security layer under CoAP, which has to handle retransmission, reordering and replay itself. The bench picks a version, an authentication mode and network conditions, then counts handshake bytes, round trips and the cost in battery.",
    },
    objectives: [
      { zh: "数清一次 TLS 握手的 RTT 与字节数", en: "Count the round trips and bytes of one TLS handshake" },
      { zh: "说明证书校验证明了什么、不证明什么", en: "State what certificate validation proves and what it does not" },
      { zh: "在受限设备上于证书与 PSK 之间做出选择", en: "Choose between certificates and PSK on constrained hardware" },
      { zh: "解释 DTLS 为何存在及其额外职责", en: "Explain why DTLS exists and what it must handle itself" },
    ],
    outline: [
      { zh: "握手的四步与 1.2/1.3 的区别", en: "The four steps, and what 1.3 changed" },
      { zh: "证书链、CA、有效期与设备上的更新问题", en: "Chains, CAs, expiry and the update problem on devices" },
      { zh: "mTLS、PSK 与密钥轮换", en: "mTLS, PSK and key rotation" },
      { zh: "DTLS:UDP 上的 TLS 与防重放窗口", en: "DTLS: TLS over UDP and the anti-replay window" },
    ],
  },
  {
    id: "pr25", code: "NW4", moduleId: "w4", difficulty: 3, hours: 6, prereq: ["pr10", "pr11", "pr12"], viz: "iceLab",
    props: ["NAT 四种类型", "STUN 反射地址", "TURN 中继", "ICE 候选与连通性检查", "SDP 与 DTLS-SRTP"],
    title: { zh: "WebRTC 与 NAT 穿透:让两个对等端直接相连", en: "WebRTC & NAT Traversal: Connecting Two Peers Directly" },
    summary: {
      zh: "MQTT 用一个 broker 解决了「谁连谁」的问题,代价是所有流量都得经过服务器。WebRTC 走的是相反的路:让两个对等端**直接**相连,媒体和数据不经过你的服务器——这在实时音视频、屏幕共享、远程摄像头、P2P 文件传输里能省下巨额带宽。但它撞上了 NW1 就埋下的那个难题:双方都在 NAT 后面,谁也无法主动连对方。解决它需要一套三段式机制。STUN 是一台只做一件事的服务器:告诉你「从我这里看,你的公网地址和端口是多少」——这就是你的反射候选地址。ICE 把所有可能的候选地址(本地地址、STUN 反射地址、TURN 中继地址)收集起来,通过信令通道(SDP offer/answer)交换给对方,然后逐对做连通性检查,选出能通的那一对。而当双方的 NAT 类型无法打洞时——最典型的是**对称型 × 对称型**,因为对称型 NAT 对每个目标分配不同的外部端口,让对方从 STUN 学到的地址失效——ICE 就退回到 **TURN 中继**:所有流量绕经一台你付费的中继服务器。TURN 不是失败,是必要时的保底,现实中大约一到两成的连接需要它。本章的报文台是一张 5×5 的 NAT 兼容矩阵:选定双方的 NAT 类型,看 ICE 收集了哪些候选、哪一对被选中、是直连还是中继、以及中继时你要为多少带宽买单。最后讲清 WebRTC 把这一切封装成什么:SDP 描述能力与候选,DTLS 握手在 UDP 上建立密钥,SRTP 加密媒体,而数据通道让你在同一条 P2P 链路上跑任意二进制。",
      en: "MQTT solves 'who connects to whom' with a broker, at the price of every byte passing through the server. WebRTC takes the opposite road: it connects two peers **directly**, with media and data never touching your server — which saves enormous bandwidth in real-time media, screen sharing, remote cameras and peer-to-peer transfer. But it runs straight into the problem NW1 planted: both peers are behind NAT and neither can dial the other. Solving it takes a three-part mechanism. STUN is a server that does exactly one thing: it tells you 'from where I sit, your public address and port are these' — your server-reflexive candidate. ICE gathers every possible candidate (host addresses, the STUN-reflexive address, a TURN-relayed address), exchanges them with the peer over a signalling channel (the SDP offer/answer), then runs connectivity checks pair by pair and nominates the one that works. And when the two NAT types cannot be hole-punched — most typically **symmetric × symmetric**, because a symmetric NAT assigns a different external port per destination, invalidating the address the peer learned from STUN — ICE falls back to a **TURN relay**: all traffic detours through a server you pay for. TURN is not a failure but a safety net for when it is needed, and in the real world roughly one connection in five requires it. The bench here is a 5×5 NAT compatibility matrix: pick each peer's NAT type and watch which candidates ICE gathered, which pair was nominated, whether it is direct or relayed, and how much bandwidth you pay for when it relays. It closes on what WebRTC wraps around all of this: SDP describes capabilities and candidates, a DTLS handshake establishes keys over UDP, SRTP encrypts the media, and the data channel lets you run arbitrary binary over the same peer-to-peer link.",
    },
    objectives: [
      { zh: "区分四种 NAT 类型,并说明哪一种让打洞失败", en: "Distinguish the four NAT types and name which one defeats hole punching" },
      { zh: "说清 STUN、TURN、ICE 各自解决什么问题", en: "State what STUN, TURN and ICE each solve" },
      { zh: "判断一对 NAT 类型能否直连,不能时代价是什么", en: "Judge whether a NAT-type pair can connect directly, and the cost when it cannot" },
      { zh: "读懂 SDP offer/answer 与 DTLS-SRTP 在 WebRTC 中的角色", en: "Read the role of SDP offer/answer and DTLS-SRTP in WebRTC" },
    ],
    outline: [
      { zh: "为什么两个 NAT 后面的对等端无法直接相连", en: "Why two peers behind NAT cannot connect directly" },
      { zh: "四种 NAT:全锥、限制锥、端口限制锥、对称", en: "Four NATs: full-cone, restricted, port-restricted, symmetric" },
      { zh: "STUN 发现映射,TURN 中继,ICE 把它们编排起来", en: "STUN discovers the mapping, TURN relays, ICE orchestrates both" },
      { zh: "SDP、DTLS-SRTP 与数据通道", en: "SDP, DTLS-SRTP and the data channel" },
    ],
  },
  {
    id: "pr26", code: "NW5", moduleId: "w4", difficulty: 3, hours: 6, prereq: ["pr11", "pr12"], viz: "quicLab",
    props: ["0-RTT 与 1-RTT 建连", "流级别多路复用", "队头阻塞的根治", "连接迁移", "HTTP/3 与 Alt-Svc"],
    title: { zh: "QUIC 与 HTTP/3:在 UDP 上重建传输层", en: "QUIC & HTTP/3: Rebuilding Transport on UDP" },
    summary: {
      zh: "NW2 里那个「一个丢包阻塞所有多路复用流」的队头阻塞,是 TCP 的结构性缺陷:TCP 只提供一条按序字节流,HTTP/2 在上面并行跑很多请求,可只要一个 TCP 段丢了,它后面所有已经到达的数据都得等着——哪怕它们属于别的请求。这个缺陷无法在 TCP 内部修复,因为它就是 TCP 的定义。QUIC 的答案是釜底抽薪:不改 TCP,而是在 **UDP 之上重新造一个传输层**,把多路复用做进传输层本身,于是每条流独立确认、独立重传,一条流丢包只阻塞它自己。这是 HTTP/3 存在的全部理由。但 QUIC 顺手还解决了另外三件事。第一,**建连快**:它把 TCP 三次握手和 TLS 1.3 握手**合并成一次往返**(1-RTT),会话复用时甚至可以在第一个数据包里就带上应用数据(0-RTT)——而 TCP + TLS 至少要两个往返。第二,**连接迁移**:TCP 用「源 IP:端口 + 目的 IP:端口」这个四元组标识连接,你从 Wi-Fi 切到蜂窝,IP 一变连接就死了;QUIC 用一个与地址无关的**连接 ID**,切换网络时连接不断,视频不卡。第三,**加密是强制的、且内建的**:QUIC 没有「明文版本」,TLS 1.3 是它的一部分,连大部分传输头都加密了,中间设备再也无法窥探和篡改。代价是:QUIC 跑在用户态(通常在应用里,不在内核),CPU 开销比 TCP 高;UDP 在一些企业网络里被限速或封禁,所以 HTTP/3 总是带着一个 HTTP/2 的回退。本章的报文台让你在一条有丢包的链路上把 N 个并行请求分别用 TCP+TLS 和 QUIC 跑一遍,亲眼看队头阻塞如何让 TCP 的整页加载时间随丢包率暴涨,而 QUIC 几乎不受影响;再打开「切换网络」,看 TCP 连接断掉重连、而 QUIC 连接存活。最后讲清 HTTP/3 怎么被发现(Alt-Svc 头:先用 HTTP/2 连上,服务器告诉你「我也支持 h3,下次走 UDP 443」)以及浏览器里那个基于 QUIC 的新 API:WebTransport。",
      en: "The head-of-line blocking from NW2 — one lost packet stalling every multiplexed stream — is a structural flaw in TCP. TCP offers a single in-order byte stream, HTTP/2 runs many requests in parallel over it, but the moment one TCP segment is lost, everything behind it that has already arrived must wait — even data belonging to other requests. The flaw cannot be fixed inside TCP, because it *is* the definition of TCP. QUIC's answer is radical: leave TCP alone and **build a new transport on top of UDP**, folding multiplexing into the transport itself, so each stream is acknowledged and retransmitted independently and one stream's loss blocks only that stream. This is the entire reason HTTP/3 exists. But QUIC solves three more things along the way. First, **fast setup**: it merges the TCP three-way handshake and the TLS 1.3 handshake into **one round trip** (1-RTT), and on resumption can even carry application data in the very first packet (0-RTT) — where TCP plus TLS needs at least two round trips. Second, **connection migration**: TCP identifies a connection by the four-tuple of source and destination IP:port, so switching from Wi-Fi to cellular changes the IP and kills the connection; QUIC uses an address-independent **connection ID**, so the connection survives the switch and the video does not stall. Third, **encryption is mandatory and built in**: QUIC has no cleartext version, TLS 1.3 is part of it, most of even the transport header is encrypted, and middleboxes can no longer inspect or rewrite it. The price: QUIC runs in userspace (usually in the application, not the kernel), costing more CPU than TCP; and UDP is throttled or blocked on some enterprise networks, so HTTP/3 always ships with an HTTP/2 fallback. The bench here runs N parallel requests over a lossy link, once over TCP+TLS and once over QUIC, so you watch head-of-line blocking make TCP's whole-page load time explode with loss while QUIC stays nearly flat; then you flip 'switch networks' and watch the TCP connection drop and reconnect while the QUIC connection survives. It closes on how HTTP/3 is discovered (the Alt-Svc header: connect over HTTP/2 first, and the server tells you 'I also speak h3, use UDP 443 next time') and the QUIC-based browser API, WebTransport.",
    },
    objectives: [
      { zh: "解释 TCP 的队头阻塞为什么无法在 TCP 内部修复", en: "Explain why TCP's head-of-line blocking cannot be fixed inside TCP" },
      { zh: "说清 QUIC 把哪几件事合并进了一个协议", en: "State what QUIC folds together into one protocol" },
      { zh: "由丢包率估算 QUIC 相对 TCP 的整页加载优势", en: "Estimate QUIC's whole-page advantage over TCP from the loss rate" },
      { zh: "描述连接迁移与 0-RTT 各自的收益和风险", en: "Describe the benefit and the risk of connection migration and 0-RTT" },
    ],
    outline: [
      { zh: "队头阻塞:TCP 的结构性缺陷,以及为什么改不动", en: "Head-of-line blocking: a structural flaw in TCP, and why it is unfixable" },
      { zh: "QUIC = UDP + 流级多路复用 + TLS 1.3 + 连接 ID", en: "QUIC = UDP + per-stream multiplexing + TLS 1.3 + connection IDs" },
      { zh: "0-RTT、连接迁移与强制加密", en: "0-RTT, connection migration and mandatory encryption" },
      { zh: "HTTP/3、Alt-Svc 发现、回退与 WebTransport", en: "HTTP/3, Alt-Svc discovery, fallback and WebTransport" },
    ],
  },

  /* ============ W5 · IOT · IoT 应用层协议 ============ */
  {
    id: "pr13", code: "IOT1", moduleId: "w5", difficulty: 2, hours: 6, prereq: ["pr11"], viz: "mqttLab",
    props: ["发布订阅", "主题与通配符", "QoS 0/1/2", "CONNECT 与保活", "broker 的角色"],
    title: { zh: "MQTT 基础:发布订阅、主题与 QoS", en: "MQTT Fundamentals: Publish/Subscribe, Topics & QoS" },
    summary: {
      zh: "MQTT 解决的第一个问题不是效率,是方向:设备在 NAT 和防火墙后面,没有固定 IP,可能一天只醒三次——所以任何要求「服务器主动连设备」的方案在现场都行不通。MQTT 让设备主动连出去一次并保持这条连接,之后双向都能通,这一个决定就解释了它为什么成了 IoT 的默认选择。本章讲清三件事。第一是模型:发布者、订阅者、broker 三个角色完全解耦——发布者不知道谁在收,订阅者不知道谁在发,这是它容易扩展的原因,也是它难以调试的原因(没有对端,只有主题)。第二是主题:斜杠分层的字符串,+ 匹配一层、# 匹配剩余所有层,而 `sensor/#` 和 `sensor/+/temp` 的差别在生产环境里可能是订阅到十条数据还是订阅到全公司的数据;本章给出主题设计的实用规则,包括为什么不要把可变的设备 ID 放在最后一级。第三是 QoS,也是最容易被误解的部分:QoS 0 发出即忘(一个包),QoS 1 至少一次(两个包,可能重复),QoS 2 恰好一次(四个包,代价最高)。最关键的一句必须反复说:这三个级别保证的都是「客户端到 broker 这一跳」,不是端到端;订阅端能不能收到,取决于订阅端自己的 QoS 和会话设置。报文台让你摆几个发布者和订阅者,写主题过滤器看匹配结果,并逐包播放三种 QoS 的握手序列。",
      en: "The first problem MQTT solves is not efficiency but direction: devices sit behind NAT and firewalls, have no stable address, and may wake three times a day — so any design requiring the server to dial the device fails in the field. MQTT has the device dial out once and hold the connection, after which traffic flows both ways, and that single decision explains its default status in IoT. The chapter covers three things. First the model: publisher, subscriber and broker are fully decoupled — the publisher does not know who receives, the subscriber does not know who sent — which is why it scales easily and why it is hard to debug, since there is no peer, only a topic. Second, topics: slash-separated strings where + matches one level and # matches the rest, and the difference between `sensor/#` and `sensor/+/temp` in production can be ten readings or the entire company's data. Practical naming rules follow, including why a volatile device id should not be the last level. Third, QoS, the most misunderstood part: QoS 0 is fire and forget (one packet), QoS 1 is at least once (two packets, duplicates possible), QoS 2 is exactly once (four packets, the highest price). One sentence deserves repeating: all three guarantee the client-to-broker hop only, never end to end — whether the subscriber receives anything depends on the subscriber's own QoS and session settings. The bench arranges publishers and subscribers, tests topic filters against live matching, and plays each QoS handshake packet by packet.",
    },
    objectives: [
      { zh: "解释发布订阅相对于请求响应的架构收益与代价", en: "Explain what pub/sub buys and costs against request/response" },
      { zh: "设计一套可扩展、可授权的主题命名", en: "Design a topic namespace that scales and can be authorised" },
      { zh: "为一类数据选择正确的 QoS 并说出理由", en: "Pick the right QoS for a data class and defend it" },
      { zh: "用 Python / Java / C 写出一个可用的客户端", en: "Write a working client in Python, Java and C" },
    ],
    outline: [
      { zh: "为什么设备必须主动连出去", en: "Why the device must dial out" },
      { zh: "主题、通配符与命名设计", en: "Topics, wildcards and naming design" },
      { zh: "QoS 0/1/2 的包序与真实保证", en: "The packet flows of QoS 0/1/2 and what each really guarantees" },
      { zh: "CONNECT、保活与断线检测", en: "CONNECT, keep-alive and how a drop is detected" },
    ],
  },
  {
    id: "pr14", code: "IOT2", moduleId: "w5", difficulty: 3, hours: 6, prereq: ["pr13"], viz: "mqttStateLab",
    props: ["保留消息", "遗嘱消息", "会话与 clean start", "MQTT 5 属性", "共享订阅"],
    title: { zh: "MQTT 进阶:保留、遗嘱、会话与 MQTT 5", en: "MQTT in the Field: Retained, Wills, Sessions & MQTT 5" },
    summary: {
      zh: "基础的 MQTT 能让消息跑通,让它在现场活下来的是本章这四个机制。保留消息(retained)解决「新订阅者进来时看到一片空白」:broker 为每个主题保存最后一条标了 retain 的消息,新订阅者一订阅就立刻收到——这让 MQTT 能表达「状态」而不只是「事件」,但也带来一个经典陷阱:设备下线后,那条保留的「在线」状态会永远留在那里骗人。遗嘱消息(LWT)正是解药:客户端在连接时就把「如果我异常断开,请以我的名义发这条消息」交给 broker,于是掉线变成一条别人能订阅到的通知;和保留消息配合,就得到了工业上标准的在线状态方案。会话决定断线期间发生了什么:clean start 为真表示每次连接都从零开始(简单,但断线期间发给它的 QoS 1/2 消息全部丢失),为假则 broker 保留订阅关系并排队消息——而队列有上限,上限之后是丢新的还是丢旧的,不同 broker 行为不同,这是必须实测的一件事。最后讲 MQTT 5 补上的洞:原因码(终于能知道被拒绝的原因,而不是只看到断开)、会话/消息过期、主题别名(省带宽)、响应主题与关联数据(在发布订阅上做请求响应)、以及共享订阅(让一组后端消费者负载均衡,而不是每个都收到全量)。报文台模拟一台设备掉线,让你打开或关闭这些开关,看订阅端到底看到了什么。",
      en: "Basic MQTT gets messages flowing; these four mechanisms are what keep it alive in the field. Retained messages solve the blank screen a new subscriber sees: the broker keeps the last message flagged retain on each topic and hands it over the instant someone subscribes, which lets MQTT express state rather than only events — and brings the classic trap, where a retained 'online' status outlives the device and lies to everyone. The will (LWT) is the antidote: at connect time the client hands the broker a message to publish on its behalf if it disconnects abnormally, so a dropped link becomes a notification others can subscribe to; combined with retain it is the standard presence pattern in industry. Sessions decide what happened during the outage: clean start true means every connection begins empty (simple, and every QoS 1/2 message sent meanwhile is gone), false means the broker keeps the subscriptions and queues messages — with a limit, past which brokers differ on whether the newest or oldest is dropped, which is a thing you must measure rather than assume. Finally the holes MQTT 5 closed: reason codes (you can finally learn why you were refused instead of just seeing a disconnect), session and message expiry, topic aliases to save bandwidth, response topic and correlation data for request/response over pub/sub, and shared subscriptions so a group of backend consumers can load balance rather than each receiving everything. The bench drops a device offline and lets you toggle each switch to see exactly what the subscriber ends up with.",
    },
    objectives: [
      { zh: "用保留消息与遗嘱实现可靠的在线状态", en: "Build a trustworthy presence signal from retain plus will" },
      { zh: "根据业务选择 clean start 与会话过期", en: "Choose clean start and session expiry from the business need" },
      { zh: "说清 broker 队列上限溢出时的行为并实测它", en: "Describe and measure what your broker does when the queue overflows" },
      { zh: "用 MQTT 5 的属性做请求响应与负载均衡", en: "Use MQTT 5 properties for request/response and load balancing" },
    ],
    outline: [
      { zh: "保留消息:让 MQTT 表达状态", en: "Retained messages: making MQTT express state" },
      { zh: "遗嘱:把掉线变成一条消息", en: "The will: turning a dropped link into a message" },
      { zh: "会话、clean start、过期与队列上限", en: "Sessions, clean start, expiry and queue limits" },
      { zh: "MQTT 5:原因码、别名、响应主题、共享订阅", en: "MQTT 5: reason codes, aliases, response topics, shared subscriptions" },
    ],
  },
  {
    id: "pr15", code: "IOT3", moduleId: "w5", difficulty: 2, hours: 5, prereq: ["pr13"], viz: "appPickLab",
    props: ["CoAP 与 REST", "观察者模式", "HTTP 的开销", "WebSocket", "选型表"],
    title: { zh: "CoAP、HTTP 与 WebSocket:什么时候不该用 MQTT", en: "CoAP, HTTP & WebSocket: When Not to Use MQTT" },
    summary: {
      zh: "MQTT 是个好默认值,不是个好答案。本章给出三个它不合适的场景以及对应的替代品。第一,极低功耗、极少上报的设备:MQTT 要求维持一条 TCP 长连接,而保活本身就在耗电;一台一天上报四次的 NB-IoT 水表,用 CoAP over UDP + DTLS 会话复用,能把每次上报的总字节数压到 MQTT 的几分之一,电池寿命的差别以年计。CoAP 本质上是「二进制的、跑在 UDP 上的 REST」:同样的 GET/PUT/POST/DELETE、同样的资源路径,但头只有 4 字节,可选的确认机制(CON/NON)让你按消息决定要不要可靠,而 Observe 扩展提供了订阅能力。第二,浏览器:浏览器里没有原生 MQTT,只有 WebSocket(MQTT over WebSocket 正是为此存在),而如果你的数据本来就是请求响应型的,直接用 HTTP 更简单。第三,偶发的大块数据:固件升级、日志上传、图片——这类数据走 HTTP(可断点续传、可走 CDN、可被缓存)几乎总是比在 MQTT 上分片重传更明智。报文台是一张会算账的选型表:输入载荷大小、上报频率、是否电池供电、是否需要服务端下行、是否在浏览器里,输出每种协议的每日字节数、电池年限与一句取舍说明。",
      en: "MQTT is a good default, not a good answer. This chapter gives three situations where it is the wrong one, and what to use instead. First, very low power devices that report rarely: MQTT wants a TCP connection held open and keep-alive itself costs energy, whereas an NB-IoT water meter reporting four times a day, using CoAP over UDP with DTLS session resumption, sends a fraction of the bytes — a difference measured in battery years. CoAP is essentially binary REST over UDP: the same GET/PUT/POST/DELETE against resource paths, a four-byte header, per-message choice of confirmable or not, and an Observe extension that provides subscription. Second, browsers: there is no native MQTT in a browser, only WebSocket (which is exactly why MQTT over WebSocket exists) — and if your traffic is request/response anyway, plain HTTP is simpler. Third, occasional bulk transfers: firmware images, log uploads, pictures. Sending those over HTTP, with resumable ranges, CDNs and caching, beats chunking them across MQTT almost every time. The bench is a selection table that does the arithmetic: enter payload size, report interval, battery or mains, whether you need downlink, whether it runs in a browser, and it returns bytes per day, battery years and one sentence on the trade for each protocol.",
    },
    objectives: [
      { zh: "用 CoAP 的 CON/NON 与 Observe 表达一个设备接口", en: "Express a device interface with CoAP CON/NON and Observe" },
      { zh: "按载荷、频率、供电与方向选出应用层协议", en: "Select an application protocol from payload, rate, power and direction" },
      { zh: "解释为什么浏览器端要走 WebSocket", en: "Explain why the browser side goes through WebSocket" },
      { zh: "为固件升级这类大块传输选择合适的通道", en: "Choose the right channel for bulk transfers such as firmware" },
    ],
    outline: [
      { zh: "CoAP:UDP 上的 REST 与 4 字节头", en: "CoAP: REST over UDP with a four-byte header" },
      { zh: "CON/NON、重传与 Observe", en: "CON/NON, retransmission and Observe" },
      { zh: "HTTP 与 WebSocket 各自的位置", en: "Where HTTP and WebSocket each belong" },
      { zh: "选型表:用字节数和电池年限说话", en: "The selection table, argued in bytes and battery years" },
    ],
  },

  /* ============ W6 · RF 无线与低功耗广域 ============ */
  {
    id: "pr16", code: "RF1", moduleId: "w6", difficulty: 3, hours: 6, prereq: ["pr2"], viz: "bleLab",
    props: ["广播与连接间隔", "从机延迟", "GATT 服务与特征", "MTU 与吞吐", "平均电流"],
    title: { zh: "BLE 与 GATT:把收音机关掉的艺术", en: "BLE & GATT: The Art of Keeping the Radio Off" },
    summary: {
      zh: "低功耗蓝牙的省电不来自某个巧妙的编码,而来自一个简单事实:它绝大部分时间把收音机关着。所有关键参数都是在决定「多久开一次、开多久」。广播间隔决定未连接时被发现的快慢与耗电;连接间隔决定连接后每次交换数据的周期(iOS 与 Android 对这个值有各自的限制,这是跨平台 BLE 项目第一个撞墙的地方);从机延迟允许外设跳过若干个连接事件不响应,从而在保持连接的同时把平均电流再降一个量级——代价是下行延迟变大。本章把这三者放进一个可以算的模型:给定间隔与每次收发的时长,算出平均电流与一颗 CR2032 能撑多久,并让你亲眼看到把连接间隔从 30ms 调到 500ms,电流掉了多少、按钮响应慢了多少。后半章讲 GATT,也就是你在任何平台上调 BLE API 时实际面对的模型:服务(Service)下面挂特征(Characteristic),每个特征有值、属性(读/写/通知/指示)和描述符;通知(Notify)不需要确认因而更快更省电,指示(Indicate)需要确认因而更可靠;而 ATT MTU 决定一次能传多少字节——默认 23 字节里只有 20 字节可用,不协商 MTU 是 BLE 吞吐上不去的最常见原因。报文台让你调参数看电流与延迟,并展示一张真实设备的 GATT 表。",
      en: "Bluetooth Low Energy does not save power through clever coding; it saves power by keeping the radio off nearly all the time. Every parameter that matters is deciding how often to switch on and for how long. The advertising interval sets how fast an unconnected device is discovered and what that costs. The connection interval sets the period at which a connected pair exchanges data (iOS and Android each impose their own limits, which is the first wall a cross-platform BLE project hits). Slave latency lets a peripheral skip a number of connection events entirely, dropping average current another order of magnitude while staying connected — at the price of downlink latency. The chapter puts all three into a computable model: from the intervals and the on-time per event, average current and how long a CR2032 lasts, so you can watch the connection interval move from 30 ms to 500 ms and see both the current fall and the button feel sluggish. The second half covers GATT, the model you actually face in every BLE API: services containing characteristics, each with a value, properties (read, write, notify, indicate) and descriptors; notifications are unacknowledged and therefore faster and cheaper, indications are acknowledged and therefore surer; and the ATT MTU decides how much fits in one exchange — the default 23 bytes leaves 20 usable, and failing to negotiate a larger MTU is the most common reason BLE throughput disappoints. The bench moves the parameters against current and latency, and shows a real device's GATT table.",
    },
    objectives: [
      { zh: "由间隔参数估算 BLE 设备的平均电流与寿命", en: "Estimate average current and battery life from BLE intervals" },
      { zh: "在延迟与功耗之间选择连接参数", en: "Choose connection parameters between latency and power" },
      { zh: "读懂并设计一张 GATT 服务/特征表", en: "Read and design a GATT service and characteristic table" },
      { zh: "解释 MTU 协商对吞吐的决定性影响", en: "Explain why MTU negotiation decides throughput" },
    ],
    outline: [
      { zh: "广播、扫描、连接:三种状态的电流", en: "Advertising, scanning, connected: the current in each state" },
      { zh: "连接间隔与从机延迟的取舍", en: "The connection interval / slave latency trade" },
      { zh: "GATT:服务、特征、通知与指示", en: "GATT: services, characteristics, notify and indicate" },
      { zh: "MTU、数据长度扩展与真实吞吐", en: "MTU, data length extension and real throughput" },
    ],
  },
  {
    id: "pr17", code: "RF2", moduleId: "w6", difficulty: 3, hours: 6, prereq: ["pr15"], viz: "loraLab",
    props: ["扩频因子", "空中时间", "占空比限制", "ADR", "NB-IoT 的取舍"],
    title: { zh: "LoRaWAN 与 NB-IoT:公里级覆盖与年级电池", en: "LoRaWAN & NB-IoT: Kilometres of Range, Years of Battery" },
    summary: {
      zh: "LPWAN 是一整类为了「远 + 省电」而牺牲带宽的协议,而 LoRaWAN 把这个取舍暴露得最彻底。核心变量是扩频因子(SF):SF 越大,每个符号铺得越长,接收灵敏度越高、覆盖越远,但空中时间成倍增加——SF7 发一条 20 字节的消息约 60 毫秒,SF12 同样的消息接近 1.5 秒,足足二十多倍。而欧洲 868MHz 频段有 1% 占空比限制:发 1.5 秒之后必须静默 150 秒。把这两件事乘起来,「一天能发多少条」就是一个可以精确算出来的数字,而它常常比产品经理设想的少一个数量级——这就是为什么 LoRaWAN 项目必须先算空中时间预算,再谈功能。本章还讲清 LoRaWAN 的三类设备:Class A(只有上行之后才有两个短暂的下行窗口,最省电,也意味着你不能随时给设备下指令)、Class B(靠信标同步的周期下行)、Class C(常开接收,基本只用于有市电的设备);以及 ADR 自适应速率、join 的两种方式(OTAA/ABP)、以及为什么载荷编解码器要写在网络服务器上。后半章对比 NB-IoT:它跑在授权频谱和运营商网络上,不用自建网关、覆盖更可控、下行更自由,代价是资费、入网时延和 PSM/eDRX 这套省电机制带来的复杂度。报文台让你调 SF、带宽、载荷与频率,直接看空中时间、每天可发条数、电池年限与理论距离。",
      en: "LPWAN is a family of protocols that trade bandwidth for range and battery, and LoRaWAN exposes the trade most nakedly. The core variable is the spreading factor: higher SF spreads each symbol over more time, raising receiver sensitivity and range while multiplying time on air — a 20-byte message takes about 60 ms at SF7 and close to 1.5 seconds at SF12, more than twenty times. And the European 868 MHz band imposes a 1% duty cycle: transmit for 1.5 seconds and you must stay silent for 150. Multiply those together and 'messages per day' becomes an exactly computable number, usually an order of magnitude below what the product plan assumed — which is why a LoRaWAN project must budget airtime before it discusses features. The chapter also covers the three device classes: Class A opens two brief downlink windows only after an uplink (cheapest, and it means you cannot command a device whenever you like), Class B adds beacon-scheduled downlinks, Class C listens continuously and is essentially for mains-powered devices; plus adaptive data rate, the two join procedures (OTAA and ABP), and why the payload codec belongs on the network server. The second half contrasts NB-IoT: licensed spectrum on a carrier network, no gateways to build, more predictable coverage and freer downlink, paid for in subscription fees, attach latency and the complexity of PSM and eDRX. The bench moves SF, bandwidth, payload and interval, and returns time on air, messages per day, battery years and theoretical range.",
    },
    objectives: [
      { zh: "计算一条 LoRa 消息的空中时间与每日可发次数", en: "Compute time on air and the daily message budget for LoRa" },
      { zh: "解释占空比限制如何决定产品功能", en: "Explain how the duty cycle limit decides product features" },
      { zh: "在 Class A/B/C 与 ADR 之间做出选择", en: "Choose among Class A/B/C and decide on ADR" },
      { zh: "在 LoRaWAN 与 NB-IoT 之间按场景取舍", en: "Choose between LoRaWAN and NB-IoT by situation" },
    ],
    outline: [
      { zh: "扩频因子:覆盖与空中时间的乘法关系", en: "Spreading factor: range multiplied by airtime" },
      { zh: "占空比与每日预算", en: "Duty cycle and the daily budget" },
      { zh: "Class A/B/C、OTAA 与载荷编解码器", en: "Classes A/B/C, OTAA and the payload codec" },
      { zh: "NB-IoT:授权频谱、PSM/eDRX 与资费", en: "NB-IoT: licensed spectrum, PSM/eDRX and the bill" },
    ],
  },
  {
    id: "pr18", code: "RF3", moduleId: "w6", difficulty: 3, hours: 5, prereq: ["pr16"], viz: "meshLab",
    props: ["网状路由", "路由器与终端设备", "跳数与延迟", "Thread / 6LoWPAN", "Matter 数据模型"],
    title: { zh: "Zigbee、Thread 与 Matter:网状网与互操作", en: "Zigbee, Thread & Matter: Mesh Networks & Interoperability" },
    summary: {
      zh: "星型网络的覆盖由最远的那个设备决定,网状网络则用中继换覆盖:每个常供电的节点都可以帮别人转发,于是一个大楼里的传感器不需要都能听见网关。这个思路带来的第一条硬约束是能量——转发意味着收音机必须常开,所以电池设备只能当终端节点,不能当路由器;一个「全网状、全电池」的方案在物理上就不成立,而这是很多智能家居项目在第二年电池集体报废时才学到的事。第二条约束是延迟与可靠性:每多一跳,延迟增加、丢包概率相乘,而网状网的自愈重路由虽然优雅,收敛期间的表现往往是「灯在三秒后才亮」。本章比较三代技术:Zigbee 成熟、生态大、但历史上各家 profile 互不兼容;Thread 把 IPv6/6LoWPAN 带进网状网,让每个设备有真正的 IP 地址,从而能直接被云端和本地网络一致地寻址;Matter 则站在 Thread 与 Wi-Fi 之上,统一的不是链路,而是数据模型——设备被描述成端点、集群、属性和命令,于是「一个开关」在所有生态里是同一件事。报文台生成一张网状拓扑,让你调节点数、路由器比例、链路质量,看跳数分布、端到端延迟、丢包率与电池设备的寿命。",
      en: "A star network's coverage is set by its most distant device; a mesh trades relaying for coverage, letting every mains-powered node forward for others so that sensors across a building need not all hear the gateway. The first hard constraint that follows is energy: forwarding means the radio stays on, so battery devices can only be end nodes, never routers — an all-mesh, all-battery design is physically impossible, which many smart-home projects learn in year two when the batteries die together. The second is latency and reliability: each extra hop adds delay and multiplies loss probability, and while self-healing rerouting is elegant, its behaviour during convergence is usually 'the light comes on three seconds later'. The chapter compares three generations. Zigbee is mature with a large ecosystem and a history of profiles that did not interoperate. Thread brings IPv6 and 6LoWPAN into the mesh so every device holds a real IP address and can be addressed identically from the local network and the cloud. Matter sits above Thread and Wi-Fi and unifies not the link but the data model — devices are described as endpoints, clusters, attributes and commands, so 'a switch' means the same thing in every ecosystem. The bench generates a mesh topology and moves node count, router ratio and link quality against hop distribution, end-to-end latency, loss and the life of the battery devices.",
    },
    objectives: [
      { zh: "说明为什么电池设备不能承担路由职责", en: "Explain why a battery device cannot carry routing duty" },
      { zh: "由跳数估算网状网的延迟与可靠性", en: "Estimate mesh latency and reliability from hop count" },
      { zh: "区分 Zigbee、Thread 与 Matter 各自解决的问题", en: "Separate what Zigbee, Thread and Matter each solve" },
      { zh: "用端点/集群/属性描述一个 Matter 设备", en: "Describe a Matter device with endpoints, clusters and attributes" },
    ],
    outline: [
      { zh: "网状网的代价:谁在转发,谁在耗电", en: "The price of mesh: who forwards, who pays" },
      { zh: "跳数、延迟、丢包与自愈收敛", en: "Hops, latency, loss and healing convergence" },
      { zh: "Thread 与 6LoWPAN:把 IPv6 塞进 127 字节", en: "Thread and 6LoWPAN: fitting IPv6 into 127 bytes" },
      { zh: "Matter:统一的数据模型而不是统一的链路", en: "Matter: a common data model, not a common link" },
    ],
  },
  {
    id: "pr27", code: "RF4", moduleId: "w6", difficulty: 3, hours: 5, prereq: ["pr16", "pr18"], viz: "btMeshLab",
    props: ["受控泛洪", "TTL 与消息缓存", "低功耗节点与友节点", "发布订阅与地址", "网络密钥与应用密钥"],
    title: { zh: "蓝牙 Mesh:用泛洪代替路由", en: "Bluetooth Mesh: Flooding Instead of Routing" },
    summary: {
      zh: "RF3 的 Zigbee 和 Thread 用路由表转发:每个中继节点维护一张「去哪要往哪转」的表,消息沿一条选定的路径走。蓝牙 Mesh 走的是完全相反的一条路——**受控泛洪(managed flooding)**:没有路由表,没有路径,每个中继节点收到消息就**原样再广播一遍**,让消息像涟漪一样铺满全网。这听起来浪费,但换来了三样东西:零路由状态(节点不需要维护任何拓扑信息)、天生的自愈(一个节点挂了,泛洪自动绕过它,没有「重新收敛」这回事)、以及极简的加入(新节点不需要被编进任何路由表)。它能扩展到几千个节点,而这正是它为智能楼宇照明设计的原因。代价是每条消息要惊动很多台收音机,所以受控泛洪的「受控」二字全在两个机制上:**TTL**(生存跳数,每转发一次减一,到 0 就不再转发,防止消息永远飘荡)和**消息缓存**(每个节点记住最近转发过的消息,不重复转发,防止广播风暴)。蓝牙 Mesh 还有一个和 RF3 不同的地方:它跑在 **BLE 广播承载**上——消息就是一个个 BLE 广播包,无连接,所以任何一颗 BLE 芯片都能加入,不需要像 Thread 那样的专用路由硬件。本章的报文台是一个受控泛洪模拟器:在一张随机拓扑上放一个开关和一盏灯,看消息怎么泛洪、TTL 太小时够不到远处、中继太少时网络分裂、以及关掉消息缓存时广播风暴如何让传输次数爆炸。后半章讲清蓝牙 Mesh 独特的几件事:节点角色(中继、低功耗节点 LPN、友节点 Friend、代理节点),其中 LPN 靠一个常供电的友节点替它缓存消息、自己睡觉——这是它的电池故事;发布订阅的寻址模型(单播、组、虚拟地址,一个开关发布到一个组、一批灯订阅这个组);以及两层密钥——网络密钥让中继能转发而无需解密应用内容,应用密钥做端到端加密,于是「转发」和「读懂」被彻底分开。",
      en: "Zigbee and Thread in RF3 forward with routing tables: every relay keeps a table of 'to go there, send this way', and a message follows a chosen path. Bluetooth Mesh takes the opposite road — **managed flooding**: no routing tables, no paths, every relay that receives a message simply **rebroadcasts it verbatim**, so the message spreads across the whole network like a ripple. This sounds wasteful, but it buys three things: zero routing state (a node keeps no topology information), self-healing by construction (a node dies and the flood routes around it automatically, with no 'reconvergence'), and trivial joining (a new node need not be written into any routing table). It scales to thousands of nodes, which is exactly why it was designed for lighting in commercial buildings. The price is that every message wakes many radios, so the 'managed' in managed flooding lives in two mechanisms: **TTL** (a hop budget, decremented on each relay and dropped at zero, so a message cannot drift forever) and a **message cache** (each node remembers what it recently relayed and does not relay it again, preventing a broadcast storm). Bluetooth Mesh also differs from RF3 in its bearer: it rides the **BLE advertising bearer** — a message is a sequence of connectionless BLE advertising packets, so any BLE chip can join, with none of the dedicated routing hardware Thread needs. The bench here is a managed-flooding simulator: place a switch and a light on a random topology and watch the message flood, watch it fail to reach distant nodes when the TTL is too small, watch the network partition when there are too few relays, and watch a broadcast storm explode the transmission count when the message cache is off. The second half covers what is distinctive about Bluetooth Mesh: the node roles (relay, low-power node, friend, proxy), where a low-power node sleeps while a mains-powered friend caches its messages — its battery story; the publish/subscribe addressing model (unicast, group and virtual addresses, a switch publishing to a group that a set of lights subscribes to); and the two-layer keys — a network key lets a relay forward without decrypting the application content while an application key does the end-to-end encryption, so 'forwarding' and 'understanding' are cleanly separated.",
    },
    objectives: [
      { zh: "对比受控泛洪与路由,说清各自的状态与代价", en: "Contrast managed flooding with routing in state kept and cost paid" },
      { zh: "解释 TTL 与消息缓存如何防止广播风暴", en: "Explain how TTL and the message cache prevent a broadcast storm" },
      { zh: "说清低功耗节点与友节点的关系及电池含义", en: "State the low-power-node / friend relationship and its battery meaning" },
      { zh: "读懂两层密钥为什么让中继无需解密即可转发", en: "See why two-layer keys let a relay forward without decrypting" },
    ],
    outline: [
      { zh: "受控泛洪:没有路由表,每个中继都再广播一遍", en: "Managed flooding: no routing table, every relay rebroadcasts" },
      { zh: "TTL 与消息缓存:把泛洪「管」起来", en: "TTL and the message cache: the 'managed' in flooding" },
      { zh: "节点角色:中继、低功耗、友节点、代理", en: "Node roles: relay, low-power, friend, proxy" },
      { zh: "发布订阅寻址与网络/应用两层密钥", en: "Publish/subscribe addressing and the network/application keys" },
    ],
  },

  /* ============ W7 · DT 数据表示与 RPC ============ */
  {
    id: "pr19", code: "DT1", moduleId: "w7", difficulty: 2, hours: 5, prereq: ["pr2"], viz: "encodeLab",
    props: ["JSON 的代价", "CBOR", "MessagePack", "Protobuf varint", "schema 演进"],
    title: { zh: "JSON、CBOR、Protobuf:同一条数据的四种字节", en: "JSON, CBOR, Protobuf: One Reading, Four Byte Counts" },
    summary: {
      zh: "同一条遥测——设备 ID、时间戳、温度、湿度、电量——用 JSON 写出来大约 120 到 180 字节,用 CBOR 约 60,用 MessagePack 差不多,用 Protobuf 带 schema 只要 20 多。在一台以太网服务器上这个差别可以忽略;在按空中时间收费的 LoRa 或者按字节计费的蜂窝上,它直接乘上你的设备数和上报频率,变成一个能上财务报表的数。本章把四种编码放在一起量化:字节数、编解码 CPU 开销、是否自描述、是否需要 schema、以及升级时的兼容性。结论不是「二进制更好」,而是一组条件判断——JSON 在网关以北几乎总是对的选择(可读、可 grep、任何语言零依赖);CBOR 是 JSON 的二进制同构,不需要 schema 就能省一半以上,是受限设备上最省事的一步;Protobuf 最省字节也最快,但引入了 .proto 文件的分发与版本管理问题,而字段编号一旦发布就不能改用途——这条纪律是 Protobuf 能平滑演进的全部秘密,也是团队最常违反的一条。本章还讲 varint 与 zigzag 的编码技巧(为什么小数字省、为什么负数要 zigzag)、以及在设备侧值得做的两件小事:定点数代替浮点、把时间戳换成相对秒。报文台让你编辑一条 JSON,实时看到四种编码的字节数与十六进制,并按你的设备规模换算成每天的流量和每年的电量。",
      en: "The same telemetry — device id, timestamp, temperature, humidity, battery — is roughly 120 to 180 bytes as JSON, about 60 as CBOR, similar as MessagePack, and a little over 20 as Protobuf with a schema. On an Ethernet server that difference is noise; on LoRa billed in airtime or cellular billed per byte it multiplies by your fleet size and reporting rate into a number that reaches the finance report. This chapter quantifies all four: bytes, encode/decode cost, self-describing or not, schema required or not, and what upgrades do to compatibility. The conclusion is not 'binary is better' but a set of conditions. JSON is almost always right north of the gateway — readable, greppable, zero dependencies in any language. CBOR is the binary isomorph of JSON, halving the size with no schema, and is the least disruptive step on a constrained device. Protobuf is smallest and fastest but introduces distributing .proto files and versioning them, and a field number, once released, may never be reused for another purpose — that discipline is the entire secret of Protobuf's smooth evolution and the rule teams break most often. The chapter also covers varint and zigzag encoding (why small numbers are cheap, why negatives need zigzag) and two small wins worth taking on the device: fixed point instead of float, and relative seconds instead of absolute timestamps. The bench edits a JSON object and shows all four encodings live in bytes and hex, then scales them to your fleet's traffic per day and energy per year.",
    },
    objectives: [
      { zh: "按字节数、CPU 与运维成本比较四种编码", en: "Compare four encodings by bytes, CPU and operational cost" },
      { zh: "解释 varint 与 zigzag 为什么能省字节", en: "Explain why varint and zigzag save bytes" },
      { zh: "制定一套不会破坏兼容性的 schema 演进规则", en: "Write schema evolution rules that never break compatibility" },
      { zh: "在设备侧用定点与相对时间进一步压缩", en: "Shrink payloads further with fixed point and relative time" },
    ],
    outline: [
      { zh: "同一条数据,四种字节数", en: "One object, four byte counts" },
      { zh: "自描述 vs 需要 schema:代价在哪一端", en: "Self-describing versus schema: which end pays" },
      { zh: "varint、zigzag 与字段编号纪律", en: "Varint, zigzag and field-number discipline" },
      { zh: "把编码选择换算成流量、电量与钱", en: "Turning the encoding choice into traffic, energy and money" },
    ],
  },
  {
    id: "pr20", code: "DT2", moduleId: "w7", difficulty: 2, hours: 6, prereq: ["pr19"], viz: "rpcLab",
    props: ["REST 的资源模型", "gRPC 四种调用", "HTTP/2 多路复用", "流式与背压", "接口版本"],
    title: { zh: "REST、gRPC 与 HTTP/2:接口的形状", en: "REST, gRPC & HTTP/2: The Shape of an Interface" },
    summary: {
      zh: "在网关以北,协议问题变成了接口问题,而接口的形状应该由请求模式决定,不是由团队偏好决定。本章给出四种模式并把它们和实现对上:一问一答(REST 与 gRPC 一元调用都合适,REST 更容易被任何客户端调用)、客户端持续上报(gRPC 客户端流,或者在设备侧仍然用 MQTT)、服务端持续推送(gRPC 服务端流、SSE、WebSocket,而轮询是最贵的伪装)、双向实时(gRPC 双向流或 WebSocket)。中间要讲清 HTTP/1.1 到 HTTP/2 的关键变化:多路复用让一条连接上可以同时跑很多请求,消除了应用层的队头阻塞(TCP 层的仍在,这正是 HTTP/3 走向 QUIC 的原因),头部压缩把重复的头压掉——对一个每秒几十个小请求的网关来说,这两项加起来可能比换编码更管用。gRPC 的价值不只在性能,更在契约:.proto 同时生成客户端和服务端代码,类型不匹配在编译期就暴露;代价是浏览器不能直接调(需要 grpc-web 或网关)、调试没有 curl 那么顺手。本章也讲版本化:URL 版本、字段可选化、以及那条比技术更重要的规则——先加后删,中间留足一个发布周期。报文台让你选一种请求模式和并发量,比较连接数、字节数、延迟分布与实现复杂度。",
      en: "North of the gateway the protocol question becomes an interface question, and the shape of an interface should follow the request pattern rather than team preference. The chapter lays out four patterns and maps them onto implementations: request/response (REST or a gRPC unary call, with REST easier for any client to call), continuous client reporting (a gRPC client stream, or still MQTT on the device side), continuous server push (gRPC server streaming, SSE or WebSocket — polling is the expensive disguise), and bidirectional real time (gRPC bidi streams or WebSocket). Along the way it explains what HTTP/2 changed: multiplexing lets many requests share one connection and removes application-level head-of-line blocking (the TCP-level kind remains, which is exactly why HTTP/3 moved to QUIC), and header compression removes repeated headers — for a gateway making dozens of small requests per second, those two together may beat changing the encoding. gRPC's value is not only speed but contract: one .proto generates both sides, and a type mismatch fails at build time. The price is that browsers cannot call it directly (grpc-web or a gateway is required) and debugging lacks the immediacy of curl. Versioning follows: URL versions, making fields optional, and the rule that matters more than the technique — add before you remove, with a full release cycle in between. The bench takes a request pattern and a concurrency level and compares connections, bytes, latency distribution and implementation complexity.",
    },
    objectives: [
      { zh: "按请求模式选择 REST、gRPC、SSE 或 WebSocket", en: "Choose REST, gRPC, SSE or WebSocket from the request pattern" },
      { zh: "说明 HTTP/2 多路复用消除了哪一层队头阻塞", en: "Say which layer of head-of-line blocking HTTP/2 removes" },
      { zh: "用 .proto 定义一个可演进的服务契约", en: "Define an evolvable service contract in .proto" },
      { zh: "为流式接口设计背压与重连策略", en: "Design backpressure and reconnection for a streaming interface" },
    ],
    outline: [
      { zh: "四种请求模式与它们的实现", en: "Four request patterns and their implementations" },
      { zh: "HTTP/1.1 → HTTP/2 → HTTP/3 的三次修补", en: "Three rounds of repair: HTTP/1.1 → 2 → 3" },
      { zh: "gRPC:契约、四种调用与浏览器问题", en: "gRPC: contracts, four call types, and the browser problem" },
      { zh: "版本化:先加后删与兼容窗口", en: "Versioning: add before remove, and the compatibility window" },
    ],
  },
  {
    id: "pr21", code: "DT3", moduleId: "w7", difficulty: 3, hours: 5, prereq: ["pr10"], viz: "timeLab",
    props: ["时钟漂移", "NTP 与 offset", "PTP 硬件时间戳", "单调时钟", "事件顺序"],
    title: { zh: "时间:时间戳、NTP、PTP 与顺序", en: "Time: Timestamps, NTP, PTP & Ordering" },
    summary: {
      zh: "每个采集系统最后都会撞上同一个问题:两台设备报上来的时间戳没法比。原因不神秘——廉价 RTC 的漂移在每天几秒的量级,一周就是半分钟;设备断电后时钟归零,重启后上报的时间可能是 1970 年;而如果你的后端用「收到的时刻」作为时间,那么网络抖动和重传就变成了数据里的噪声。本章按精度分三档给出解决方案。秒级:让设备定期用 NTP 校时,并且——这一条更重要——同时上报本地时间与自上次同步以来的秒数,让后端能判断这个时间戳可不可信。毫秒级:理解 NTP 的四时间戳算法怎么同时解出偏移和往返延迟、为什么对称路径假设在 4G 上不成立、以及为什么应该用 chrony 而不是手写 settimeofday(阶跃改时间会让日志和定时器错乱,而 slew 是渐进的)。微秒级:PTP 用硬件在网卡上打时间戳,把协议栈的抖动排除在外,这是工业运动控制和电力系统需要的量级。最后一节讲编程纪律:测量时间间隔必须用单调时钟(墙钟会被 NTP 往回拨,于是你的超时可能变成负数),存储必须用 UTC 加时区元数据,而在分布式的因果关系上,序号和向量时钟往往比时间戳更可靠。报文台模拟多台设备的漂移与校时,让你看事件顺序在不同策略下的错乱程度。",
      en: "Every data collection system eventually hits the same wall: timestamps from two devices cannot be compared. The reasons are unmysterious — a cheap RTC drifts seconds a day, half a minute in a week; a device that loses power comes back reporting 1970; and if your backend stamps arrival time instead, network jitter and retransmission become noise inside your data. The chapter gives solutions at three precisions. Seconds: have devices discipline themselves with NTP and — more important — report both local time and the seconds since last synchronisation, so the backend can judge whether a timestamp deserves belief. Milliseconds: understand how NTP's four timestamps solve for offset and round-trip delay simultaneously, why the symmetric-path assumption fails on 4G, and why you run chrony rather than calling settimeofday yourself (stepping the clock derails logs and timers, while slewing is gradual). Microseconds: PTP stamps packets in hardware on the NIC, excluding the stack's jitter, which is the scale industrial motion control and power systems require. The last section is programming discipline: measure intervals with a monotonic clock (the wall clock can be moved backwards by NTP, making your timeout negative), store UTC with timezone metadata, and remember that for causal order in a distributed system, sequence numbers and vector clocks are often more trustworthy than timestamps. The bench simulates several drifting devices with different disciplines and shows how badly the event order scrambles under each.",
    },
    objectives: [
      { zh: "判断一个设备上报的时间戳是否可信", en: "Judge whether a device-reported timestamp deserves belief" },
      { zh: "解释 NTP 如何同时解出偏移与延迟", en: "Explain how NTP solves for offset and delay at once" },
      { zh: "说明何时需要 PTP 而 NTP 不够", en: "Say when PTP is required and NTP is not enough" },
      { zh: "在代码中正确区分单调时钟与墙钟", en: "Use monotonic and wall clocks correctly in code" },
    ],
    outline: [
      { zh: "时钟为什么会漂,漂多少", en: "Why clocks drift, and by how much" },
      { zh: "NTP 的四个时间戳与它的假设", en: "NTP's four timestamps and its assumption" },
      { zh: "PTP、硬件时间戳与微秒级同步", en: "PTP, hardware timestamps and microseconds" },
      { zh: "单调时钟、UTC 存储与因果顺序", en: "Monotonic clocks, UTC storage and causal order" },
    ],
  },

  /* ============ W8 · EN 工程实践 ============ */
  {
    id: "pr22", code: "EN1", moduleId: "w8", difficulty: 3, hours: 6, prereq: ["pr13"], viz: "retryLab",
    props: ["指数退避与抖动", "幂等键", "存储转发", "背压", "惊群效应"],
    title: { zh: "重试、幂等与背压:断网三小时之后", en: "Retry, Idempotency & Backpressure: Three Hours Into an Outage" },
    summary: {
      zh: "协议在实验室里都能跑通,系统的差别出现在故障之后。本章处理三件必然会发生的事。第一,重连风暴:一万台设备在同一次网络中断后同时恢复,如果都用固定间隔重试,它们会在同一秒钟撞向你的 broker,把一次网络故障变成一次服务故障——解决办法是指数退避加随机抖动,而抖动才是关键(纯指数退避只是把撞击推迟到同一个更晚的时刻)。第二,重复投递:任何「至少一次」的机制都会产生重复,MQTT 的 QoS 1 会,你的 HTTP 重试也会;所以接收端必须幂等,而实现幂等最实用的方式是让发送端带一个稳定的消息 ID(设备 ID + 序号,而不是随机 UUID——重试时必须是同一个),接收端按 ID 去重。第三,背压与存储转发:设备在断网期间产生的数据放哪儿、放多少、恢复后以多快速度回放。这里有一组必须显式回答的问题——缓冲满了丢最旧的还是最新的(对温度曲线丢最旧,对报警丢最新几乎总是错的)、回放时是不是要限速(否则一万台设备的回放会造成第二次雪崩)、以及历史数据和实时数据要不要分开通道。报文台模拟一次断网:调设备数、断网时长、重试策略、缓冲策略,看恢复曲线、broker 峰值负载、重复率与数据丢失量。",
      en: "Every protocol works in the lab; systems differ after the failure. This chapter handles three inevitabilities. First, the reconnect storm: ten thousand devices recovering from one outage will, on a fixed retry interval, hit your broker in the same second and turn a network fault into a service fault. The remedy is exponential backoff with random jitter — and the jitter is the essential half, since pure exponential backoff merely reschedules the collision for later. Second, duplicate delivery: any at-least-once mechanism produces duplicates, MQTT QoS 1 included and your HTTP retry too, so the receiver must be idempotent. The most practical way is a stable message id from the sender (device id plus sequence, not a fresh UUID — a retry must carry the same one) with deduplication on arrival. Third, backpressure and store-and-forward: where the data generated during an outage goes, how much of it, and how fast it replays afterwards. A set of questions must be answered explicitly — when the buffer fills, does the oldest or the newest go (oldest for a temperature curve; newest is almost always wrong for alarms), is the replay rate limited (or ten thousand devices replaying cause a second avalanche), and should historical and live data share a channel at all. The bench simulates an outage across device count, duration, retry policy and buffer policy, and shows the recovery curve, peak broker load, duplicate rate and data lost.",
    },
    objectives: [
      { zh: "设计一条带抖动的退避曲线并说明参数来源", en: "Design a jittered backoff curve and justify its parameters" },
      { zh: "用稳定的消息 ID 实现端到端幂等", en: "Achieve end-to-end idempotency with stable message ids" },
      { zh: "为设备侧缓冲选择丢弃策略与回放限速", en: "Choose a drop policy and replay rate for the device buffer" },
      { zh: "估算一次群体重连对服务端的峰值冲击", en: "Estimate the peak load of a fleet reconnecting at once" },
    ],
    outline: [
      { zh: "重试:固定间隔、指数退避、抖动", en: "Retry: fixed interval, exponential backoff, jitter" },
      { zh: "至少一次必然重复:幂等键与去重窗口", en: "At-least-once means duplicates: idempotency keys and dedup windows" },
      { zh: "存储转发:存多少、丢哪个、回放多快", en: "Store and forward: how much, which to drop, how fast to replay" },
      { zh: "背压:让慢的一端能说「等一下」", en: "Backpressure: letting the slow side say wait" },
    ],
  },
  {
    id: "pr23", code: "EN2", moduleId: "w8", difficulty: 2, hours: 5, prereq: ["pr7", "pr13"], viz: "debugLab",
    props: ["按层排查", "逻辑分析仪", "tcpdump 与 Wireshark", "$SYS 主题", "可观测性"],
    title: { zh: "调试:抓包、逻辑分析仪与按层排除", en: "Debugging: Capture, Logic Analysers & Working Down the Layers" },
    summary: {
      zh: "「设备连不上」是本行业信息量最低的一句话,而调试效率的差别几乎全在一件事上:你有没有一套固定的顺序,从物理层往上一层层排除,而不是凭直觉在应用层反复试。本章给出这套顺序,以及每一层最小的工具集与最有效的一个判据。物理层:有没有电、地是否共、A/B 有没有接反(万用表两秒钟能测出来的事,常常被猜三小时);链路层:用逻辑分析仪或串口嗅探看波形与字节,波特率错会表现为固定的乱码模式,而不是随机乱码——这个特征能直接定位问题;网络层:tcpdump 抓包,先确认 SYN 有没有出去、有没有回来,再看 TLS 握手在第几步断,几条过滤表达式能覆盖大部分场景;应用层:MQTT 有 $SYS 主题可以看连接数与丢弃计数,Modbus 看异常码,HTTP 看状态码——大多数协议都会告诉你原因,前提是你没有把异常吞掉。本章还讲主动可观测性:在设备固件里留下计数器(重连次数、丢弃条数、最后一次错误码)并定期上报,比事后抓包有用得多,因为现场故障往往是间歇性的、而你不可能一直挂着抓包。报文台给你一个坏掉的通信场景,让你选择在哪一层用哪个工具去看,看错层会浪费模拟时间,最后给出诊断评分。",
      en: "'The device will not connect' is the least informative sentence in this industry, and the difference in debugging speed comes almost entirely from one thing: whether you work a fixed order upward from the physical layer or keep guessing at the application layer. This chapter gives that order, with the minimum toolset and the single most decisive test at each level. Physical: is there power, is ground common, are A and B swapped — two seconds with a multimeter, routinely guessed at for three hours. Link: a logic analyser or serial sniffer on the waveform and the bytes, where a wrong baud rate produces a fixed garbage pattern rather than random garbage, and that signature alone identifies it. Network: tcpdump, first confirming whether the SYN left and whether anything came back, then finding which step of the TLS handshake fails; a handful of filter expressions covers most cases. Application: MQTT publishes connection counts and drop counters under $SYS, Modbus returns exception codes, HTTP returns status codes — most protocols will tell you why, provided you did not swallow the error. The chapter also argues for active observability: counters in the firmware (reconnect count, dropped messages, last error code) reported periodically beat a capture after the fact, because field faults are intermittent and you cannot leave a capture running forever. The bench hands you a broken exchange and asks which tool at which layer to use; choosing the wrong layer costs simulated hours, and it scores the diagnosis at the end.",
    },
    objectives: [
      { zh: "按物理→链路→网络→应用的顺序排除故障", en: "Eliminate faults in physical → link → network → application order" },
      { zh: "从乱码的形态判断是波特率还是电平问题", en: "Tell a baud-rate fault from a level fault by the shape of the garbage" },
      { zh: "写出定位问题所需的 tcpdump/Wireshark 过滤表达式", en: "Write the tcpdump and Wireshark filters that isolate a problem" },
      { zh: "在固件与服务端留下可观测的计数器", en: "Leave observable counters in firmware and on the server" },
    ],
    outline: [
      { zh: "一套固定的排查顺序,以及为什么顺序重要", en: "A fixed elimination order, and why order matters" },
      { zh: "物理与链路:万用表、逻辑分析仪、串口嗅探", en: "Physical and link: multimeter, logic analyser, serial sniffer" },
      { zh: "网络:tcpdump 与 Wireshark 的几条过滤表达式", en: "Network: the few tcpdump and Wireshark filters worth memorising" },
      { zh: "应用:$SYS、异常码与自建可观测性", en: "Application: $SYS, exception codes and building your own observability" },
    ],
  },
  {
    id: "pr24", code: "EN3", moduleId: "w8", difficulty: 3, hours: 6, prereq: ["pr1", "pr3", "pr22"], viz: "designLab",
    props: ["何时不要自造", "版本字段", "扩展位与保留字段", "错误码空间", "24 项设计自评"],
    title: { zh: "设计你自己的协议:24 个必须先定下来的决定", en: "Designing Your Own Protocol: 24 Decisions to Make First" },
    summary: {
      zh: "先说最重要的一句:大多数时候你不该自己设计协议。已有协议携带的不只是格式,还有别人踩过的坑、现成的工具链、以及能招到会用它的人。但有些时候你别无选择——载荷只有 12 字节而 MQTT 的头就要 20;设备只有 8KB RAM;或者对端是一台你无法修改的老设备。本章讲这种时候怎么做才不至于三年后无法升级。核心是一张必须在写第一个字节之前答完的清单,本章把它整理成 24 个决定,分成五组:成帧与边界(定界方式、最大长度、如何重同步)、表示(字节序、数值类型、字符串编码、时间基准)、完整性与安全(校验方式、是否加密、密钥怎么换)、语义(命令空间、错误码空间、是否需要确认、超时与重试归谁管)、演进(版本字段放哪、未知字段怎么处理、保留位、能力协商)。其中最贵的一条经验是:协议里唯一改不了的东西,是你没有为「以后要改」留下的位置——第一版就要有版本号、要有明确的「遇到不认识的类型时跳过而不是报错」规则,以及至少几个保留字段。报文台是一张 24 项设计自评表:你按自己的协议逐项打分,它给出风险画像,指出最可能在第二年爆掉的那几项,分数保存在浏览器里。",
      en: "The most important sentence first: most of the time you should not design a protocol. An existing one carries more than a format — it carries other people's mistakes already made, a toolchain that exists, and the possibility of hiring someone who knows it. But sometimes there is no choice: the payload is 12 bytes and an MQTT header is 20; the device has 8 KB of RAM; the far end is an old machine you cannot modify. This chapter is about doing it in a way that survives three years. At its centre is a checklist to finish before the first byte is written, organised here as 24 decisions in five groups: framing and boundaries (delimitation, maximum length, resynchronisation), representation (byte order, numeric types, string encoding, time base), integrity and security (which check, whether encrypted, how keys rotate), semantics (the command space, the error code space, whether acknowledgements exist, who owns timeouts and retries) and evolution (where the version field lives, what happens to unknown fields, reserved bits, capability negotiation). The most expensive lesson available is that the only thing you cannot change later is the room you did not leave for changing it — version one needs a version number, an explicit rule that unknown types are skipped rather than rejected, and a few reserved fields. The bench is a 24-item design self-assessment: score your own protocol item by item and it returns a risk profile, naming the entries most likely to detonate in year two. Scores persist in your browser.",
    },
    objectives: [
      { zh: "判断一个场景该复用协议还是自己设计", en: "Decide whether a situation calls for an existing protocol or a new one" },
      { zh: "在写第一个字节前答完 24 项设计决定", en: "Answer 24 design decisions before writing the first byte" },
      { zh: "设计一个能向前兼容地演进的报文格式", en: "Design a frame format that can evolve without breaking peers" },
      { zh: "用自评表找出自有协议中风险最高的部分", en: "Use the self-assessment to find the riskiest part of your protocol" },
    ],
    outline: [
      { zh: "什么时候不该自造(以及几种真的该造的情况)", en: "When not to invent one — and the cases where you must" },
      { zh: "五组决定:成帧、表示、完整性、语义、演进", en: "Five groups: framing, representation, integrity, semantics, evolution" },
      { zh: "为未来留位置:版本、保留字段与未知项规则", en: "Leaving room: version fields, reserved bits, unknown-item rules" },
      { zh: "24 项设计自评与你的风险画像", en: "The 24-item self-assessment and your risk profile" },
    ],
  },

  /* ============ W9 · GATE · 实战一:全国停车道闸 ============ */
  {
    id: "pr28", code: "GATE1", moduleId: "w9", difficulty: 3, hours: 6, prereq: ["pr13", "pr14", "pr22"], viz: "parkCapLab",
    props: ["容量规划", "接入/路由/业务分层", "主题与 ACL", "设备→节点路由表", "延迟预算"],
    title: { zh: "全国停车道闸:百万连接的架构与容量账", en: "A National Parking-Gate Platform: Architecture and the Capacity Bill" },
    summary: {
      zh: "一个全国级的道闸平台,第一件事不是写代码,而是算账——而这笔账会直接决定架构。8 万个车场 × 4 条车道 × 2 台设备 = 64 万条长连接;保活 60 秒意味着即便没有一辆车经过,每秒也有 1 万多个心跳包;晚高峰每条车道每小时 40 辆车、每次过车 8 条消息,又是每秒 2.8 万条业务消息。这些数字告诉你三件事。第一,连接要和业务分开:接入层只做连接、鉴权、编解码和路由,是一组可以横向扩的 Netty 节点;业务逻辑全部放在 Spring Cloud 的服务里,中间用消息队列隔开——车场数翻倍时你扩的是接入节点,计费规则改了你发布的是业务服务。第二,下行需要一张路由表:64 万台设备分散在几个接入节点上,开闸指令必须先查 Redis 里「设备 ID → 节点」这张表,再投递到持有那条连接的节点;这张表本身只有几十 MB,难的是它在节点宕机、设备重连、旧连接未断时的一致性。第三,延迟预算里最大的一块往往不在你的系统里:车主付完钱到平台知道「已支付」,如果干等支付渠道的异步通知,这一步的 P99 就可能要 3 秒,Netty 再快也来不及;改成 H5 拿到支付成功后由后端主动查单,整条链路的 P99 才能回到 2 秒以内。本章的报文台是一张会算账的容量规划表:改车场数、车道数、过车频率、保活间隔、单节点连接上限,看连接数、心跳与业务消息速率、接入节点数、路由表内存、消息队列分区数,以及一条从付款到抬杆的延迟瀑布。",
      en: "The first task on a national barrier platform is not code but arithmetic — and the arithmetic decides the architecture. 80,000 car parks × 4 lanes × 2 devices is 640,000 long-lived connections. A 60-second keep-alive means more than ten thousand heartbeats a second even when no car moves; at the evening peak, 40 cars an hour per lane at 8 messages per pass adds 28,000 business messages a second. Those numbers say three things. First, connections must be separated from business logic: the access tier does connections, authentication, codecs and routing and nothing else, as a horizontally scalable set of Netty nodes, while the business lives in Spring Cloud services with a message queue between the two — doubling the number of car parks means adding access nodes, and changing a tariff means deploying a service. Second, downlink needs a route table: with 640,000 devices spread across several access nodes, an open-gate command must first look up 'device id → node' in Redis and then be delivered to the node holding that connection. The table itself is a few tens of megabytes; the hard part is keeping it consistent while nodes die, devices reconnect and stale connections linger. Third, the largest slice of the latency budget is often outside your system: if the platform waits for the payment channel's asynchronous notification to learn that the driver has paid, the P99 of that step alone can be three seconds and no amount of Netty tuning will save you — have the backend query the order actively as soon as the H5 page reports success, and the P99 of the whole chain drops back under two seconds. The bench is a capacity plan that does the sums: change the number of car parks, lanes, passes per hour, the keep-alive and the per-node connection ceiling, and read connections, heartbeat and business message rates, access nodes, route-table memory, queue partitions and a latency waterfall from payment to lifted barrier.",
    },
    objectives: [
      { zh: "从车场规模推算连接数、心跳与业务消息速率", en: "Derive connections, heartbeat and business message rates from the size of the estate" },
      { zh: "画出接入层、路由层、业务层与 H5 入口的职责边界", en: "Draw the boundaries between access tier, routing tier, business services and the H5 entry" },
      { zh: "设计上下行主题、ACL 与「设备 ID → 节点」路由表", en: "Design uplink and downlink topics, ACLs and the device-to-node route table" },
      { zh: "给「付款到抬杆」做一份延迟预算并找出最大的那一块", en: "Build a latency budget from payment to barrier and find its largest slice" },
    ],
    outline: [
      { zh: "场景与规模:64 万条连接从哪来", en: "The scenario and its size: where 640,000 connections come from" },
      { zh: "四层架构:接入、路由、业务、入口", en: "Four tiers: access, routing, business, entry" },
      { zh: "主题命名、ACL 与路由表", en: "Topic names, ACLs and the route table" },
      { zh: "延迟预算:付款到抬杆的每一毫秒", en: "The latency budget: every millisecond from payment to barrier" },
    ],
  },
  {
    id: "pr29", code: "GATE2", moduleId: "w9", difficulty: 3, hours: 7, prereq: ["pr11", "pr12", "pr28"], viz: "nettyLab",
    props: ["EventLoop 与 pipeline", "每连接内存", "内核与句柄", "CONNECT 鉴权瓶颈", "重连风暴与准入控制"],
    title: { zh: "Netty MQTT 接入层:单节点十几万连接与一次节点宕机", en: "The Netty MQTT Access Tier: 128,000 Connections a Node and the Day One Dies" },
    summary: {
      zh: "接入层是整个平台里唯一一个「连接数就是负载」的地方。本章从一个 Netty 节点的内部讲起,再讲它和兄弟节点一起挨过一次故障。线程模型:1 个 boss 线程只负责 accept,worker 事件循环线程(通常是 CPU 核数的两倍)负责所有连接的读写,而第一条铁律是永远不要在事件循环里做阻塞调用——一次同步的数据库查询,会让这个线程上的几千条连接同时卡住。pipeline 的顺序是 SslHandler → IdleStateHandler → MqttDecoder/MqttEncoder → 鉴权 → 业务处理器,解码器必须设置最大报文长度,否则一个坏长度就是一次拒绝服务。每条连接的内存是容量的另一半:明文大约 10 KB,用 JDK 的 SSLEngine 做 TLS 会涨到 48 KB 左右,换成 netty-tcnative 的 OpenSSL 大约 24 KB——同样一台机器能扛的连接数因此差出一倍。再往下是内核:文件句柄上限、somaxconn、TCP 缓冲区默认值,以及压测时客户端那一侧的源端口耗尽。然后是本章的重点:一个节点宕机的那一分钟。进程崩溃时,12.8 万台设备几乎在同一秒收到 RST 并同时重连;如果 CONNECT 鉴权要远程调用设备服务、而它每秒只能处理 6 千次,那么大多数设备会在 10 秒超时之前排不到号,超时后又立刻重试,服务端还在为已经放弃的连接做 TLS 握手——这就是「重连风暴」把一次单点故障放大成全面瘫痪的方式。解法是三件事的组合:本地验签让鉴权不再依赖远程调用,按预计排队时间做准入控制,把昂贵的超时变成廉价的拒绝,以及客户端的退避加抖动。报文台模拟这一分钟,并同时给出单节点内存与故障转移后的容量检查;Spring Boot 一侧负责节点的生命周期——先从 Nacos 摘掉流量,再按速率优雅地断开连接。",
      en: "The access tier is the one place in the platform where the number of connections is the load. This chapter starts inside a single Netty node and then follows it through a failure alongside its siblings. The threading model: one boss thread only accepts, worker event loops — usually twice the CPU count — do every read and write for every connection, and the first iron rule is never to block an event loop, because one synchronous database call stalls thousands of connections on that thread at once. The pipeline runs SslHandler → IdleStateHandler → MqttDecoder/MqttEncoder → authentication → the business handler, and the decoder must be given a maximum message size or one bad length becomes a denial of service. Memory per connection is the other half of capacity: about 10 KB in plaintext, around 48 KB when TLS runs on the JDK's SSLEngine, about 24 KB with OpenSSL through netty-tcnative — so the same machine carries twice as many connections with one choice as with the other. Below that is the kernel: file-descriptor limits, somaxconn, TCP buffer defaults, and source-port exhaustion on the load-generator side of a test. Then the heart of the chapter: the minute a node dies. When a process crashes, 128,000 devices receive an RST in the same second and all reconnect at once; if CONNECT authentication makes a remote call to a device service that handles 6,000 requests a second, most of them cannot be served before their 10-second timeout, they retry immediately, and the server is still doing TLS handshakes for connections whose clients have already given up — that is how a reconnect storm turns one failed node into a platform-wide outage. The cure combines three things: local signature verification so authentication needs no remote call, admission control by predicted queueing time so expensive timeouts become cheap refusals, and client backoff with jitter. The bench simulates that minute alongside a memory check for one node and a capacity check after failover; on the Spring Boot side the node's lifecycle does the rest — deregister from Nacos first, then close connections gracefully at a controlled rate.",
    },
    objectives: [
      { zh: "说清 boss/worker 事件循环与「不阻塞事件循环」这条铁律", en: "Explain boss and worker event loops and the rule never to block one" },
      { zh: "按 TLS 实现估算每连接内存并定出单节点连接上限", en: "Estimate memory per connection by TLS implementation and set a per-node ceiling" },
      { zh: "调好支撑几十万连接所需的内核与 JVM 参数", en: "Tune the kernel and JVM for hundreds of thousands of connections" },
      { zh: "用本地验签、准入控制与抖动化解节点宕机后的重连风暴", en: "Defuse the reconnect storm after a node failure with local verification, admission control and jitter" },
    ],
    outline: [
      { zh: "线程模型与 pipeline:谁在哪个线程上做什么", en: "Threads and pipeline: who does what on which thread" },
      { zh: "每条连接的内存、句柄与内核参数", en: "Memory, file descriptors and kernel parameters per connection" },
      { zh: "节点宕机的那一分钟:重连风暴与鉴权瓶颈", en: "The minute a node dies: the reconnect storm and the authentication bottleneck" },
      { zh: "Spring Boot 集成:生命周期、摘流量与优雅下线", en: "Spring Boot integration: lifecycle, draining and graceful shutdown" },
    ],
  },
  {
    id: "pr30", code: "GATE3", moduleId: "w9", difficulty: 3, hours: 6, prereq: ["pr14", "pr22", "pr28"], viz: "gateCmdLab",
    props: ["支付回调幂等", "PUBACK ≠ 已抬杆", "业务回执与过期", "指令去重", "离线放行码", "Vue H5 状态机"],
    title: { zh: "开闸指令全链路:从 H5 扫码支付到抬杆", en: "The Open-Gate Command End to End: From an H5 Payment to a Lifted Barrier" },
    summary: {
      zh: "车主在出口扫码、付款、等杆——在他看来这是一个动作,在系统里这是一条跨越七个组件、三种协议的链路:H5 页面经网关调订单服务查费,调起微信或支付宝付款,支付服务确认到账,指令服务查路由表,把开闸指令投递到持有这台道闸连接的 Netty 节点,节点用 MQTT 发给道闸控制器,控制器驱动继电器抬杆,再把结果一路回传给那张 H5 页面。本章把这条链路上每一个会出错的地方都走一遍。支付回调会重复——支付渠道在没收到你的确认时会反复通知,所以订单状态必须用条件更新(只有「未支付」才能变成「已支付」)来保证只生成一条开闸指令,否则一次付款会开两次闸,而第二次正好放走后面那辆没付钱的车。QoS 1 不够——PUBACK 只说明控制器上的 MQTT 库收到了报文,不说明杆抬起来了;更糟的是移动网络上的「半开连接」:服务端以为连接还活着,指令写进一个已经死掉的 socket,等设备在几十秒后发现断线、重连、会话补发时杆才抬起来,而车主早就叫了值班员。所以指令需要业务回执,需要过期时间(过期的指令宁可丢弃也不能迟到执行),需要设备侧按指令 ID 去重;车辆驶入出口时主动探活一次,能在车主付款之前就把大多数半开连接修好。最后一道保险是离线放行码:H5 页面展示一个服务端签名、带过期时间的码,车道扫码器在本地验签后放行——即便整条网络链路都断了,车也出得去。报文台对一万次出场做蒙特卡洛:切换四个可靠性级别,看 3 秒抬杆率、被卡住的车辆、迟到开闸和重复开闸各是多少。",
      en: "At the exit a driver scans, pays and waits for the barrier. To the driver that is one action; inside the system it is a chain across seven components and three protocols: the H5 page asks the order service for the fee through the gateway and invokes WeChat or Alipay, the payment service confirms the money arrived, the command service looks up the route table and hands an open-gate command to the Netty node holding that barrier's connection, the node sends it over MQTT to the controller, the controller fires a relay, and the result travels all the way back to the H5 page. This chapter walks every place on that chain that can fail. Payment callbacks repeat — a channel that has not seen your acknowledgement notifies again and again — so the order must move with a conditional update, to paid and only from unpaid, to guarantee a single command; otherwise one payment opens the barrier twice and the second opening lets the unpaid car behind slip out. QoS 1 is not enough: a PUBACK proves the controller's MQTT library received the packet, not that the barrier lifted. Worse is the half-open connection on a mobile network: the server believes the link is alive and writes the command into a dead socket, and the barrier lifts tens of seconds later when the device notices, reconnects and receives the session redelivery — long after the driver has called the attendant. So commands need a business acknowledgement, an expiry (an expired command is discarded rather than executed late) and de-duplication by command id on the device, and probing the connection when a car arrives at the exit repairs most half-open links before the driver has even paid. The last line of defence is the offline release code: the H5 page shows a code signed by the server with an expiry, the lane scanner verifies it locally and lets the car out — even when the whole network path is down. The bench runs a Monte Carlo over ten thousand exits: switch between four reliability levels and read the three-second lift rate, stranded cars, late openings and double openings.",
    },
    objectives: [
      { zh: "用条件更新让重复的支付回调只产生一条指令", en: "Make duplicate payment callbacks produce exactly one command with a conditional update" },
      { zh: "解释为什么 PUBACK 不等于执行成功,并设计业务回执与过期", en: "Explain why a PUBACK is not execution, and design business acks with expiry" },
      { zh: "在设备侧实现指令去重与离线放行码验签", en: "Implement command de-duplication and offline release-code verification on the device" },
      { zh: "用 Vue 写出一个能处理超时与求助的 H5 支付页状态机", en: "Write a Vue H5 payment page whose state machine handles timeouts and asking for help" },
    ],
    outline: [
      { zh: "一次出场的全链路:七个组件、三种协议", en: "One exit end to end: seven components, three protocols" },
      { zh: "支付回调的幂等与订单状态机", en: "Idempotent payment callbacks and the order state machine" },
      { zh: "QoS 1 之后:半开连接、业务回执、过期与去重", en: "Beyond QoS 1: half-open connections, business acks, expiry and de-duplication" },
      { zh: "H5 页面与离线放行码", en: "The H5 page and the offline release code" },
    ],
  },

  /* ============ W10 · PK · 实战二:百万用户单词 PK ============ */
  {
    id: "pr31", code: "PK1", moduleId: "w10", difficulty: 3, hours: 6, prereq: ["pr15", "pr20", "pr28"], viz: "matchLab",
    props: ["峰值在线与房间数", "长连接网关", "房间亲和与快照", "匹配池与扩窗", "机器人兜底"],
    title: { zh: "百万用户单词 PK:架构、容量与匹配", en: "Word Battles for a Million Players: Architecture, Capacity and Matchmaking" },
    summary: {
      zh: "单词 PK 的规模感和停车项目完全不同:连接数一样是百万级,但每条连接上的节奏快得多——一局 10 道题、每题平均 8 秒,两名玩家之间每秒都有消息往返。按晚高峰 100 万在线、40% 在对局中计算,就是 20 万个房间、每秒 20 万条对战消息,外加每秒 5000 名玩家进入匹配池。本章先把系统切开。长连接网关(conn-gateway)用 Netty 承载 WebSocket,只做鉴权、编解码和「用户 ID → 网关节点」的路由登记,不懂任何游戏规则;对战服务(battle-service)是有状态的,一个房间的全部状态——题目、计时器、双方得分——都在一个节点的一个单线程执行器里,所以房间必须按 roomId 做一致性哈希亲和,节点宕机时靠 Redis 里的快照迁移;匹配、词库、排行榜和结算则是普通的无状态 Spring Cloud 服务,结算通过 RocketMQ 异步完成,排行榜用 Redis 有序集合按词书与周分榜。然后是本章的第二个主题:匹配。玩家必须按词书分池(小学词汇和雅思词汇不能配到一起),池内按段位就近配对;配对规则的核心是「扩窗」——初始只接受分差 50 以内的对手,每多等一秒窗口扩大一些,等得越久越愿意接受更大的分差,超过一定时间还没人,就给一个机器人对手。这个取舍在晚高峰几乎不存在(池子厚,零点几秒就能配到势均力敌的人),在凌晨三点却非常尖锐。报文台左边是容量表,右边是一个真实运行的匹配池模拟:切换时段、分池数、初始窗口、扩窗速度和机器人兜底时间,看平均等待、P95 等待、平均分差、强者预期胜率和机器人对局占比。",
      en: "Scale feels different in the word battle than in the parking project: again a million connections, but a much faster rhythm on each — ten questions a match, eight seconds a question on average, and traffic between two players every second. At an evening peak of a million players online with 40% mid-match that is 200,000 rooms, 200,000 battle messages a second, and 5,000 players a second entering matchmaking. The chapter first cuts the system apart. The connection gateway carries WebSocket on Netty and does authentication, codecs and 'user id → gateway node' route registration, knowing nothing about the game. The battle service is stateful: everything about a room — its questions, its timers, both scores — lives on one node inside one single-threaded executor, so rooms need consistent-hash affinity on roomId and a snapshot in Redis to migrate when a node dies. Matchmaking, word lists, leaderboards and settlement are ordinary stateless Spring Cloud services; settlement runs asynchronously over RocketMQ, and leaderboards are Redis sorted sets partitioned by word list and week. The second theme is matchmaking itself. Players must be pooled by word list — a primary-school vocabulary cannot be matched against IELTS — and paired by nearest rating inside a pool. The heart of the rule is the widening window: at first accept only an opponent within 50 points, widen a little for every second of waiting so that the longer you wait the bigger the gap you accept, and past a limit hand over a bot. At the evening peak that trade barely exists — pools are deep and an even opponent turns up in a fraction of a second — and at three in the morning it is sharp. The bench puts a capacity table beside a matchmaking pool that actually runs: change the time of day, the number of pools, the initial window, the widening rate and the bot timeout, and read the mean and P95 wait, the mean rating gap, the favourite's expected win rate and the share of matches against bots.",
    },
    objectives: [
      { zh: "从在线人数推算房间数、消息速率与各层节点数", en: "Derive rooms, message rates and node counts per tier from players online" },
      { zh: "区分无状态服务与有状态的房间服务,并为后者设计亲和与迁移", en: "Separate stateless services from the stateful room service, and give the latter affinity and failover" },
      { zh: "实现按词书分池、就近配对、扩窗与机器人兜底的匹配", en: "Implement matchmaking with per-word-list pools, nearest pairing, a widening window and a bot fallback" },
      { zh: "解释匹配参数在高峰与凌晨为什么需要不同的取值", en: "Explain why matchmaking parameters need different values at peak and at 3 a.m." },
    ],
    outline: [
      { zh: "规模:100 万在线变成多少房间与消息", en: "Scale: what a million players online turns into" },
      { zh: "服务切分:长连接网关、房间服务与无状态服务", en: "The split: connection gateway, room service and stateless services" },
      { zh: "房间亲和、快照与节点故障", en: "Room affinity, snapshots and node failure" },
      { zh: "匹配池:分池、扩窗与机器人兜底", en: "The matchmaking pool: pools, widening windows and bots" },
    ],
  },
  {
    id: "pr32", code: "PK2", moduleId: "w10", difficulty: 3, hours: 7, prereq: ["pr19", "pr20", "pr31"], viz: "battleLab",
    props: ["WebSocket + Protobuf 帧", "服务器权威", "RTT 补偿计时", "作弊边界", "断线续局"],
    title: { zh: "实时对战协议:Protobuf 帧、服务器权威与公平计时", en: "The Battle Protocol: Protobuf Frames, Server Authority and Fair Timing" },
    summary: {
      zh: "对战协议要同时满足三件事:快、公平、断线能续。帧设计先行:客户端与网关之间是 WebSocket 二进制帧,每一帧里是一个 Protobuf 信封——序号、确认号、消息类型、服务器时间戳,再用 oneof 装载具体消息(题目、作答、本题结果、续局、快照)。序号让断线重连有了依据:客户端带着最后收到的序号回来,服务端从房间的事件日志里补发缺口,缺口太大就直接发一份快照。判题必须由服务器做:正确答案不下发给客户端,题目的下发时刻、截止时间和计分全部以服务器为准,否则抓包改一个字节就能百分之百答对。最难的是「谁更快」:如果按服务器收到作答的先后判断,WiFi 上 40 毫秒 RTT 的玩家天然领先 4G 上 300 毫秒 RTT 的玩家,在两人反应时间接近时,大约每十道题就有一道判错谁更快;如果相信客户端自己上报的用时,判断最准,但作弊者只需要把这个数改小。折中的做法是 RTT 补偿:服务器用「收到时间 − 下发时间 − 估计的往返时延」作为用时,并给补偿设一个上限;客户端上报的用时只在与服务器观测一致的区间内被采纳。上限越高,弱网玩家越公平,作弊者能伪造的空间也越大;而如果 RTT 是用应用层 ping 测的,作弊者故意拖慢 pong 就能把自己的估计值抬到上限,改用内核 TCP_INFO 里的 RTT 则难以伪造。报文台对四千道对抢题做蒙特卡洛:调两名玩家的 RTT、抖动、补偿上限、RTT 来源,打开或关闭作弊者,四种判题策略的错判率、低延迟一方的胜率与平均计时误差并排给出。",
      en: "A battle protocol has to be fast, fair and resumable at once. Framing comes first: between client and gateway run binary WebSocket frames, each carrying one Protobuf envelope — sequence number, acknowledgement number, message type, server timestamp — with a oneof holding the actual message (question, answer, round result, resume, snapshot). The sequence number is what makes reconnection possible: the client comes back with the last sequence it saw, the server replays the gap from the room's event log, and if the gap is too large it sends a snapshot instead. Judging must happen on the server: the correct answer is never sent to the client, and the moment a question is sent, its deadline and the scoring all belong to the server — otherwise one edited byte in a capture wins every question. The hard part is 'who was faster'. Judge by the order answers reach the server and a player on Wi-Fi with a 40 ms RTT beats a player on 4G with a 300 ms RTT by default; when two reaction times are close, roughly one question in ten is awarded to the wrong player. Trust the time the client reports and judging becomes nearly exact — until a cheater simply reports a smaller number. The compromise is RTT compensation: the server takes received time minus sent time minus the estimated round trip, with a cap on the compensation, and accepts a client-reported time only inside the range the server's own observation allows. A higher cap is fairer to players on weak networks and gives cheaters more room to forge; and if the RTT is measured with application-level pings, a cheater who delays pongs can raise the estimate to the cap, whereas the RTT in the kernel's TCP_INFO is hard to fake. The bench runs a Monte Carlo over four thousand head-to-head questions: set both players' RTT and jitter, the compensation cap and the RTT source, switch a cheater on or off, and compare four judging strategies side by side on wrong-winner rate, the low-latency player's win rate and mean timing error.",
    },
    objectives: [
      { zh: "设计带序号与确认号的 Protobuf 信封及其消息类型", en: "Design a Protobuf envelope with sequence and acknowledgement numbers and its message types" },
      { zh: "说明服务器权威判题需要把哪些东西留在服务端", en: "State what server-authoritative judging must keep on the server" },
      { zh: "用 RTT 补偿与区间校验计算公平的作答用时", en: "Compute a fair answer time with RTT compensation and range checks" },
      { zh: "实现按序号补发或快照恢复的断线续局", en: "Implement resuming a match by replaying from a sequence number or restoring a snapshot" },
    ],
    outline: [
      { zh: "帧设计:WebSocket 二进制帧里的 Protobuf 信封", en: "Framing: a Protobuf envelope in binary WebSocket frames" },
      { zh: "服务器权威:答案、计时与计分都不下发", en: "Server authority: answers, timers and scores stay on the server" },
      { zh: "公平计时:到达顺序、客户端用时与 RTT 补偿", en: "Fair timing: arrival order, client time and RTT compensation" },
      { zh: "断线续局:事件日志、补发与快照", en: "Resuming after a drop: event log, replay and snapshot" },
    ],
  },
  {
    id: "pr33", code: "PK3", moduleId: "w10", difficulty: 3, hours: 6, prereq: ["pr25", "pr22", "pr32"], viz: "mobileLab",
    props: ["NAT 空闲超时", "自适应心跳", "蜂窝射频耗电", "前后台与推送", "网络切换重连"],
    title: { zh: "Android 与 iOS 客户端:心跳、耗电、前后台与推送", en: "The Android and iOS Clients: Heartbeats, Battery, Background and Push" },
    summary: {
      zh: "服务端能扛住一百万条连接,不代表手机能把一条连接保持住。移动端的长连接活在三股力量之间。第一是运营商和路由器的 NAT:一条 TCP 连接在 NAT 设备上占一条映射,一段时间没有流量映射就会被回收,而两端都不会收到任何通知——服务端以为你在线,你以为自己在线,邀请消息却发进了黑洞。不同网络的 NAT 空闲超时差别很大,家用 WiFi 可能十分钟,严格的运营商网络三分钟,一些老旧设备不到一分钟,所以固定心跳间隔只能迁就最严格的那种网络。第二是电池:在蜂窝网络上,一次心跳哪怕只有几个字节,也会把射频从空闲唤醒到连接态,再在「拖尾」状态里多耗十秒左右的电,每次心跳的真实代价是焦耳而不是字节;心跳间隔从 240 秒降到 30 秒,耗电大约涨到八倍,服务端每秒要处理的心跳也从四千多个变成三万多个。解法是自适应心跳:按网络类型记住一个能活下来的最大间隔,逐步试探,失败一次就退回并锁定。第三是操作系统:iOS 在 App 退到后台几秒后就会挂起进程,连接随之断开;Android 有 Doze 与各家厂商的后台限制;所以好友邀请、对局提醒必须走离线推送——APNs、FCM,以及在国内安卓上必须接入的各厂商推送通道——长连接只在前台负责实时对战。最后是网络切换:WiFi 与 4G 之间切换时旧连接不会优雅地关闭,客户端要监听网络变化主动重连,并用 TLS 会话恢复与续局序号把重连做到用户无感。报文台用一组示例网络分布,计算固定心跳与自适应心跳的静默断连比例、盲区时长、每小时耗电和服务端心跳量。",
      en: "A server that holds a million connections does not mean a phone can keep one. A mobile long-lived connection lives between three forces. First, carrier and router NAT: a TCP connection occupies a mapping on the NAT device, a mapping without traffic is reclaimed after a while, and neither end is told — the server thinks you are online, you think you are online, and the invitation goes into a black hole. NAT idle timeouts differ widely: a home router may allow ten minutes, a strict carrier three, some legacy equipment less than one, so a fixed heartbeat interval can only accommodate the strictest network. Second, the battery: on cellular a heartbeat of a few bytes still wakes the radio from idle into the connected state and then holds it in a high-power tail for about ten seconds, so the real price of a heartbeat is measured in joules rather than bytes; going from 240 seconds to 30 multiplies the energy roughly eightfold and the server's heartbeat load from about four thousand a second to more than thirty thousand. The fix is an adaptive heartbeat: remember, per network type, the longest interval that survives, probe upwards step by step, and on the first failure fall back and lock. Third, the operating system: iOS suspends an app a few seconds after it goes to the background and its connection goes with it, and Android has Doze plus every vendor's own background limits — so friend invitations and match reminders must travel by offline push (APNs, FCM, and on Android in mainland China the vendor push channels you must integrate), while the long-lived connection handles only live battles in the foreground. Last, network switches: moving between Wi-Fi and 4G never closes the old connection politely, so the client must watch for network changes, reconnect proactively, and use TLS session resumption plus the resume sequence to make reconnection invisible. The bench computes, for an example mix of networks, the silent-drop share, blind-window length, battery per hour and server heartbeat load for fixed and adaptive heartbeats.",
    },
    objectives: [
      { zh: "解释 NAT 空闲超时如何造成两端都不知情的静默断连", en: "Explain how NAT idle timeouts cause a silent drop neither end notices" },
      { zh: "计算心跳间隔对电池与服务端的双重代价", en: "Compute the double cost of a heartbeat interval, on the battery and on the server" },
      { zh: "实现按网络类型记忆的自适应心跳", en: "Implement an adaptive heartbeat remembered per network type" },
      { zh: "为 iOS 与 Android 设计前后台切换、离线推送与网络切换后的重连", en: "Design foreground/background handling, offline push and post-switch reconnection for iOS and Android" },
    ],
    outline: [
      { zh: "NAT 空闲超时:连接为什么会悄悄死掉", en: "NAT idle timeouts: why connections die quietly" },
      { zh: "心跳的真实代价:射频拖尾与服务端负载", en: "The real price of a heartbeat: radio tails and server load" },
      { zh: "自适应心跳与网络切换", en: "Adaptive heartbeats and network switches" },
      { zh: "后台与推送:APNs、FCM 与厂商通道", en: "Background and push: APNs, FCM and vendor channels" },
    ],
  },

  /* ============ W11 · WH · 实战三:智能仓储 IoT 系统 ============ */
  {
    id: "pr34", code: "WH1", moduleId: "w11", difficulty: 3, hours: 6, prereq: ["pr7", "pr13", "pr17"], viz: "whLoopLab",
    props: ["协议地图", "控制回路放在哪", "边缘自治", "WAN 可用性", "上行带宽"],
    title: { zh: "智能仓储 IoT:协议地图与断网也不停的边缘架构", en: "A Smart-Warehouse IoT System: The Protocol Map and an Edge That Outlives the WAN" },
    summary: {
      zh: "一座智能仓库里同时跑着五六种协议,但架构上最重要的决定不是选哪个协议,而是每个控制回路在哪里闭环。本章先画出协议地图:AMR 到调度系统是 VDA 5050 over MQTT,分拣线 PLC 到仓库控制系统(WCS)是 OPC UA,冷库传感器经 LoRaWAN 网关进网络服务器,月台 RFID 读写器用 LLRP 上报,输送线数据点经边缘网关以 Sparkplug B 上送,云上的仓库管理系统(WMS)是 Spring Cloud 服务。然后逐个回路算账。AMR 的急停永远在车上,50 毫秒;分拣格口必须在包裹到达分拣口之前决定,预算约 150 毫秒——放在云上要跨两次广域网往返,P99 会超时,放在现场边缘、或者干脆把分拣表下发到 PLC 才稳;交通管制、月台核验、冷库告警放在云上,时延其实都够用,真正的问题是可用性:广域网每月 99.5% 可用,等于每月 216 分钟断网,放在云上的回路就跟着停 216 分钟。最后是带宽:300 台 AMR 每秒各发一条约 2 KB 的状态消息,全部上云光这一项就是 4.8 Mbps 的上行;在边缘闭环、只把汇总和按变化上报的数据送上云,上行能降两个数量级。本章的报文台是一张可以逐行调整的回路布置表:为七个功能选择设备、PLC、边缘或云,调广域网与 Wi-Fi 的 P99、可用性和单次断网时长,看每个回路的 P99 是否满足时限、每月作业停摆和告警失明各多少分钟、上行要多少带宽。",
      en: "A smart warehouse runs five or six protocols at once, yet the most important architectural decision is not which protocol to use but where each control loop closes. The chapter first draws the protocol map: AMR to fleet manager is VDA 5050 over MQTT, sortation PLC to the warehouse control system (WCS) is OPC UA, cold-room sensors reach a network server through LoRaWAN gateways, dock-door RFID readers report over LLRP, conveyor data points reach the platform through edge gateways speaking Sparkplug B, and the warehouse management system (WMS) in the cloud is a set of Spring Cloud services. Then it does the sums loop by loop. An AMR's emergency stop lives on the robot, 50 ms. A sortation divert must be decided before the parcel reaches the chute, a budget of about 150 ms — from the cloud that is two WAN round trips and the P99 misses, so it belongs on the site edge or, better still, in a sort plan downloaded to the PLC. Traffic control, dock verification and cold-room alarms are fast enough from the cloud; the real problem is availability: a WAN that is 99.5% available is down 216 minutes a month, and every loop placed in the cloud stops for those minutes. Finally, bandwidth: 300 AMRs each sending a state message of about 2 KB a second add up to 4.8 Mbps of uplink on their own if everything goes to the cloud; close the loops at the edge and send only summaries and report-by-exception data, and the uplink falls by two orders of magnitude. The bench is a loop-placement table you can change row by row: put seven functions on the device, the PLC, the edge or the cloud, set the WAN and Wi-Fi P99, availability and the length of a single outage, and read whether each loop's P99 meets its deadline, how many minutes a month operations stop and alarms go blind, and how much uplink the site needs.",
    },
    objectives: [
      { zh: "为 AMR、PLC、传感器、RFID 与云端系统画出协议地图", en: "Draw the protocol map linking AMRs, PLCs, sensors, RFID readers and cloud systems" },
      { zh: "按时限与断网影响决定每个控制回路在哪里闭环", en: "Decide where each control loop closes from its deadline and its outage impact" },
      { zh: "把广域网可用性换算成每月停摆分钟,并据此设计边缘自治", en: "Turn WAN availability into minutes of stopped operations a month and design edge autonomy from it" },
      { zh: "估算边缘闭环前后的上行带宽差距", en: "Estimate the uplink before and after closing loops at the edge" },
    ],
    outline: [
      { zh: "场景:一座六万平方米的履约仓里有哪些设备与协议", en: "The site: which devices and protocols a 60,000 m² fulfilment centre runs" },
      { zh: "协议地图:VDA 5050、OPC UA、LoRaWAN、LLRP、Sparkplug B", en: "The protocol map: VDA 5050, OPC UA, LoRaWAN, LLRP, Sparkplug B" },
      { zh: "控制回路的时限与闭环位置", en: "Loop deadlines and where each loop closes" },
      { zh: "断网预算:可用性、边缘自治与上行带宽", en: "The outage budget: availability, edge autonomy and uplink" },
    ],
  },
  {
    id: "pr35", code: "WH2", moduleId: "w11", difficulty: 3, hours: 7, prereq: ["pr11", "pr14", "pr34"], viz: "vdaLab",
    props: ["VDA 5050 话题与 QoS", "order / state / connection", "base 与 horizon", "节点预约", "Wi-Fi 漫游盲区"],
    title: { zh: "AMR 调度:VDA 5050 over MQTT、放行 base 与交通管制", en: "Dispatching AMRs: VDA 5050 over MQTT, the Released Base and Traffic Control" },
    summary: {
      zh: "300 台 AMR 的调度,在协议层面几乎都走同一条路:VDA 5050——由德国汽车工业协会(VDA)与德国机械设备制造业联合会(VDMA)共同制定、跑在 MQTT 上的调度接口,让不同厂商的机器人听同一个调度系统指挥。本章把它拆开。主题是「接口名/主版本/厂商/序列号/话题」,话题只有六个:order(调度系统下发任务)、instantActions(立即动作,比如暂停与恢复)、state(机器人上报状态)、visualization(高频位置,给看板用)、connection(在线状态,带遗嘱与保留消息)和 factsheet(能力说明)。order 由节点和边串成,节点的序号是偶数、边是奇数;最关键的字段是 released:已放行的部分叫 base,机器人可以开过去,未放行的部分叫 horizon,只是让机器人提前知道大概会往哪走。机器人前进时,调度系统用递增的 orderUpdateId 一段一段地延长 base,延长之前先在预约表里锁住节点,保证两台车不会同时进入同一个路口。于是出现了本章的核心取舍:base 放得太短,车开到 base 尽头时下一次放行还没到——而每一次放行都依赖一条 state 穿过 Wi-Fi 到达调度系统、再有一条 order 更新穿回来,漫游盲区、TCP 重传和 1 Hz 的上报周期都会让它迟到,车就停下;base 放得太长,每台车提前锁住太多节点,别的车在路口等得更久。报文台对一台机器人的数千次节点通过做蒙特卡洛,并把车队规模折算成预约冲突概率:调整放行长度、state 上报频率、是否到达节点即时上报、Wi-Fi 重传率与漫游中断时长,看车队每小时任务数、效率、每车每小时停车次数,以及损失的时间里有多少来自通信、多少来自预约冲突。",
      en: "Dispatching 300 AMRs follows almost one path at the protocol level: VDA 5050 — the dispatch interface defined by the German automotive industry association (VDA) together with the German machinery association (VDMA), running over MQTT so that robots from different vendors take orders from one fleet manager. The chapter takes it apart. Topics follow interfaceName/majorVersion/manufacturer/serialNumber/topic, and there are only six: order (the fleet manager assigns work), instantActions (immediate actions such as pause and resume), state (the robot reports), visualization (high-rate position for dashboards), connection (online status, with a last will and a retained message) and factsheet (capabilities). An order is a chain of nodes and edges — nodes carry even sequence ids, edges odd — and the decisive field is released: the released part is the base, which the robot may drive; the unreleased part is the horizon, which only tells the robot where it is likely to go. As the robot advances, the fleet manager extends the base piece by piece with an increasing orderUpdateId, and before each extension it locks the nodes in a reservation table so that two robots never enter the same intersection. That creates the chapter's central trade. Release too short a base and the robot reaches its end before the next release arrives — every release depends on a state message crossing Wi-Fi to the fleet manager and an order update crossing back, and roaming blackouts, TCP retransmissions and a 1 Hz state period all make it late — so the robot stops. Release too long a base and every robot locks too many nodes ahead, so others wait longer at intersections. The bench runs a Monte Carlo over thousands of node passes by one robot and turns the fleet size into a reservation-conflict probability: change the release length, the state rate, whether state is sent on reaching a node, the Wi-Fi retransmission rate and the roaming blackout, and read fleet tasks per hour, efficiency, stops per robot-hour, and how much of the lost time comes from communication and how much from reservation conflicts.",
    },
    objectives: [
      { zh: "说清 VDA 5050 的六个话题、主题结构与各自的 QoS", en: "Explain VDA 5050's six topics, its topic structure and the QoS of each" },
      { zh: "读写一个同时包含 base 与 horizon 的 order,并正确使用 orderUpdateId", en: "Read and write an order with both a base and a horizon, and use orderUpdateId correctly" },
      { zh: "用节点预约实现交通管制,并解释放行长度的取舍", en: "Implement traffic control with node reservations and explain the release-length trade" },
      { zh: "定位 Wi-Fi 漫游、TCP 重传与上报周期对停车次数的影响", en: "Trace how Wi-Fi roaming, TCP retransmission and the state period cause stops" },
    ],
    outline: [
      { zh: "VDA 5050:为什么需要一个跨厂商的调度接口", en: "VDA 5050: why a vendor-neutral dispatch interface exists" },
      { zh: "六个话题、QoS 与 connection 的遗嘱", en: "Six topics, QoS and the connection topic's last will" },
      { zh: "order 的节点与边:base、horizon 与 orderUpdateId", en: "Orders as nodes and edges: base, horizon and orderUpdateId" },
      { zh: "交通管制:节点预约、放行长度与 Wi-Fi", en: "Traffic control: node reservations, release length and Wi-Fi" },
    ],
  },
  {
    id: "pr36", code: "WH3", moduleId: "w11", difficulty: 3, hours: 6, prereq: ["pr19", "pr22", "pr34"], viz: "edgeLab",
    props: ["Sparkplug B 会话", "NBIRTH / NDEATH 与 bdSeq", "seq 与 Rebirth", "死区与噪声", "存储转发与回放"],
    title: { zh: "边缘网关与传感:Sparkplug B、按变化上报与断网存储转发", en: "Edge Gateways and Sensors: Sparkplug B, Report by Exception and Store-and-Forward" },
    summary: {
      zh: "边缘网关是智能仓库里最不起眼、却最决定数据质量的一层。输送线 PLC 和冷库里有 4,000 个数据点,如果每秒轮询一次、每次都上报,就是每秒 4,000 条消息;真实系统用的是 Sparkplug B——Eclipse 基金会在 MQTT 之上定义的工业数据规范。本章讲它的三件事。第一是会话:主题统一为「spBv1.0/组/消息类型/边缘节点/设备」,边缘节点上线先发出生证书 NBIRTH,列出全部指标、类型和别名,同时把死亡证书 NDEATH 作为遗嘱交给 broker,两者用 bdSeq 配对;之后的每条 NDATA、DDATA 都带一个在 0–255 之间循环的 seq,主机应用发现跳号就下发 Rebirth,要求边缘节点重新出生——这就是 Sparkplug 能在 QoS 0 上保持状态一致的原因。第二是按变化上报:值的变化超过死区才发,再加一个最长间隔的心跳;但死区如果小于传感器噪声,按变化上报就退化成对噪声的轮询——报文台里噪声 0.05 °C、死区 0.1 °C 时,每个点每小时仍要报 665 次,死区提到 0.2 °C 就降到 73 次,而平均误差只从 0.04 °C 升到 0.06 °C;用别名代替指标名,每条 MQTT 消息从 87 字节降到 70 字节。第三是断网:主机应用在 STATE 主题上宣布自己是否在线,边缘节点发现主机离线就把数据写进本地缓冲,恢复后先重新出生,再把标记为 is_historical 的数据限速回放。死区同时决定了缓冲能撑多久:同样 256 MB,死区 0.2 °C 能扛过半天以上的断网,每秒轮询一次则十几分钟就满。报文台用接近真实的信号(压缩机周期、漂移与测量噪声)跑出上报次数和误差,再按点位数折算上行带宽、缓冲占用、丢失时长与回放追平时间。",
      en: "The edge gateway is the least glamorous layer of a smart warehouse and the one that most decides data quality. The conveyor PLCs and cold rooms hold 4,000 data points; poll each once a second and publish every reading and that is 4,000 messages a second. Real systems use Sparkplug B, the Eclipse Foundation's specification for industrial data on MQTT, and the chapter covers three things about it. First, the session: topics follow spBv1.0/group/messageType/edgeNode/device; an edge node coming online first publishes a birth certificate, NBIRTH, listing every metric with its type and alias, and hands its death certificate, NDEATH, to the broker as its last will, the two paired by bdSeq; every NDATA or DDATA after that carries a seq cycling from 0 to 255, and when the host application sees a gap it sends a Rebirth command — which is how Sparkplug keeps state consistent over QoS 0. Second, report by exception: publish only when a value moves more than the deadband, plus a heartbeat at a maximum interval. But a deadband below the sensor's noise turns report-by-exception into polling of the noise: on the bench, with 0.05 °C of noise and a 0.1 °C deadband each point still reports 665 times an hour, while a 0.2 °C deadband brings it to 73 and the mean error rises only from 0.04 °C to 0.06 °C; aliases instead of metric names shrink each MQTT message from 87 bytes to 70. Third, outages: the host application announces on its STATE topic whether it is online; when an edge node sees the host offline it writes data to a local buffer, and on recovery it re-births first and then replays the history, flagged is_historical, at a limited rate. The deadband also decides how long the buffer lasts: with the same 256 MB, a 0.2 °C deadband rides out more than half a day without the WAN, while one-second polling fills it in about a quarter of an hour. The bench generates realistic signals (a compressor cycle, drift and measurement noise) to count reports and error, then scales by the number of points to uplink, buffer use, lost time and replay catch-up.",
    },
    objectives: [
      { zh: "描述 Sparkplug B 的主题、出生与死亡证书,以及 seq 与 bdSeq 的作用", en: "Describe Sparkplug B's topics, birth and death certificates, and what seq and bdSeq do" },
      { zh: "按传感器噪声选择死区与心跳间隔,并量化误差代价", en: "Choose a deadband and heartbeat from the sensor's noise and quantify the error they cost" },
      { zh: "用别名与批量把每条上报压到几十个字节", en: "Shrink each report to a few dozen bytes with aliases and batching" },
      { zh: "设计由 STATE 驱动的存储转发与限速回放", en: "Design STATE-driven store-and-forward with rate-limited replay" },
    ],
    outline: [
      { zh: "Sparkplug B:MQTT 上的工业数据约定", en: "Sparkplug B: an industrial data convention on MQTT" },
      { zh: "会话:NBIRTH、NDEATH、bdSeq、seq 与 Rebirth", en: "The session: NBIRTH, NDEATH, bdSeq, seq and Rebirth" },
      { zh: "按变化上报:死区、噪声与载荷字节", en: "Report by exception: deadband, noise and payload bytes" },
      { zh: "断网:主机 STATE、本地缓冲与历史回放", en: "Outages: host STATE, the local buffer and historical replay" },
    ],
  },
];

const DEMO_COUNT = CHAPTERS.filter((c) => c.viz).length;
const TOTAL_HOURS = CHAPTERS.reduce((s, c) => s + c.hours, 0);

window.MODULES = MODULES;
window.CHAPTERS = CHAPTERS;
window.DEMO_COUNT = DEMO_COUNT;
window.TOTAL_HOURS = TOTAL_HOURS;
