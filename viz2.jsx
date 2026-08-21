/* =========================================================
   viz2.jsx — benches for W3–W4 (pr7–pr12)
   ---------------------------------------------------------
   Uses the shared helpers declared in viz.jsx (same global
   lexical scope — do NOT redeclare them here).
   ========================================================= */

/* =========================================================
   FB1 · pr7 — modbusLab: one RTU transaction, byte by byte
   ========================================================= */
const FCODES = [
  { v: 3, zh: "03 读保持寄存器", en: "03 Read Holding Registers", table: "4x", rw: "r", unit: "reg" },
  { v: 4, zh: "04 读输入寄存器", en: "04 Read Input Registers", table: "3x", rw: "r", unit: "reg" },
  { v: 1, zh: "01 读线圈", en: "01 Read Coils", table: "0x", rw: "r", unit: "coil" },
  { v: 6, zh: "06 写单个寄存器", en: "06 Write Single Register", table: "4x", rw: "w", unit: "reg" },
  { v: 16, zh: "16 写多个寄存器", en: "16 Write Multiple Registers", table: "4x", rw: "w", unit: "reg" },
];
const ModbusLabViz = () => {
  const L = useL();
  const [slave, setSlave] = React.useState(1);
  const [fc, setFc] = React.useState(3);
  const [start, setStart] = React.useState(107);
  const [qty, setQty] = React.useState(3);
  const [baud, setBaud] = React.useState(9600);
  const [behave, setBehave] = React.useState("ok");

  const meta = FCODES.find((f) => f.v === fc) || FCODES[0];
  const isWrite = meta.rw === "w";
  const isCoil = fc === 1;

  // ---- request PDU -------------------------------------------------------
  const req = React.useMemo(() => {
    const b = [slave, fc, (start >> 8) & 0xFF, start & 0xFF];
    if (fc === 6) { b.push(0x00, 0x64); }                       // write value 100
    else if (fc === 16) {
      b.push((qty >> 8) & 0xFF, qty & 0xFF, qty * 2);
      for (let i = 0; i < qty; i++) b.push(0x00, 0x64 + i);
    } else { b.push((qty >> 8) & 0xFF, qty & 0xFF); }
    const c = crc16modbus(b);
    return { pdu: b, crc: c, bytes: b.concat([c & 0xFF, c >> 8]) };
  }, [slave, fc, start, qty]);

  // ---- response ----------------------------------------------------------
  const resp = React.useMemo(() => {
    if (behave === "timeout") return null;
    const sl = behave === "wrongslave" ? (slave % 247) + 1 : slave;
    if (behave === "exc02" || behave === "exc03") {
      const b = [sl, fc | 0x80, behave === "exc02" ? 0x02 : 0x03];
      const c = crc16modbus(b);
      return { pdu: b, crc: c, bytes: b.concat([c & 0xFF, c >> 8]), exception: true };
    }
    let b;
    if (fc === 6) b = req.pdu.slice(0, 6);
    else if (fc === 16) b = [sl, fc, (start >> 8) & 0xFF, start & 0xFF, (qty >> 8) & 0xFF, qty & 0xFF];
    else if (isCoil) {
      const nb = Math.ceil(qty / 8);
      b = [sl, fc, nb];
      for (let i = 0; i < nb; i++) b.push(0b10110101 & (0xFF >> Math.max(0, 8 * (i + 1) - qty)));
    } else {
      b = [sl, fc, qty * 2];
      for (let i = 0; i < qty; i++) { const v = 2350 + i * 17; b.push((v >> 8) & 0xFF, v & 0xFF); }
    }
    if (behave === "wrongslave") b[0] = sl;
    const c = crc16modbus(b);
    return { pdu: b, crc: c, bytes: b.concat([c & 0xFF, c >> 8]), exception: false };
  }, [behave, slave, fc, start, qty, req, isCoil]);

  // ---- timing ------------------------------------------------------------
  const charT = 11 * 1000 / baud;                 // ms per character (8N1 + start/stop)
  const t35 = 3.5 * charT;
  const turnaround = 5;                            // ms slave processing, typical
  const txT = req.bytes.length * charT;
  const rxT = resp ? resp.bytes.length * charT : 0;
  const total = resp ? txT + turnaround + rxT + t35 : txT + 1000;   // 1 s timeout
  const regs = [];
  if (resp && !resp.exception && !isWrite && !isCoil) {
    for (let i = 0; i < qty; i++) regs.push((resp.bytes[3 + i * 2] << 8) | resp.bytes[4 + i * 2]);
  }

  const BEHAVE = [
    { v: "ok", l: L("正常", "normal") },
    { v: "exc02", l: L("异常 02", "exc 02") },
    { v: "exc03", l: L("异常 03", "exc 03") },
    { v: "timeout", l: L("超时", "timeout") },
    { v: "wrongslave", l: L("串扰", "wrong slave") },
  ];

  return (
    <div>
      <VizHead idx="FB1" title={L("Modbus 台:一次事务的每一个字节", "Modbus bench: every byte of one transaction")} />
      <div className="viz-ctrl">
        <Slider label={L("从站地址", "Slave address")} min={1} max={30} value={slave} onChange={setSlave} fmt={(v) => `${v} (0x${hx(v)})`} />
        <Choice label={L("功能码", "Function code")} value={String(fc)} onChange={(v) => setFc(parseInt(v))}
          options={FCODES.map((f) => ({ v: String(f.v), l: L(f.zh, f.en) }))} />
        <Slider label={L("起始地址", "Start address")} min={0} max={300} value={start} onChange={setStart}
          fmt={(v) => `${v} → ${meta.table === "4x" ? 40001 + v : meta.table === "3x" ? 30001 + v : 1 + v}`} />
        <Slider label={L("数量", "Quantity")} min={1} max={12} value={qty} onChange={setQty} />
        <Choice label={L("波特率", "Baud rate")} value={String(baud)} onChange={(v) => setBaud(parseInt(v))}
          options={[1200, 9600, 19200, 38400, 115200].map((b) => ({ v: String(b), l: String(b) }))} />
        <label><span>{L("从站行为", "Slave behaviour")}</span><Seg value={behave} onChange={setBehave} options={BEHAVE} /></label>
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("请求", "Request")} value={req.bytes.length} unit=" B" hint={`${nf(txT, 1)} ms`} />
        <Kpi label={L("响应", "Response")} value={resp ? resp.bytes.length : "—"} unit={resp ? " B" : ""}
          tone={resp && resp.exception ? "acc" : ""} hint={resp ? `${nf(rxT, 1)} ms` : L("没有响应", "no reply")} />
        <Kpi label={L("一次事务", "One transaction")} value={nf(total, 1)} unit=" ms" tone={behave === "timeout" ? "acc" : ""}
          hint={behave === "timeout" ? L("等到超时为止", "you wait out the timeout") : L("含 3.5 字符静默", "incl. 3.5-char silence")} />
        <Kpi label={L("3.5 字符静默", "3.5-char silence")} value={nf(t35, 2)} unit=" ms"
          hint={L(`一个字符 ${nf(charT, 2)} ms`, `one char ${nf(charT, 2)} ms`)} />
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("请求帧", "Request frame")}</Label>
        <FrameView fields={fc === 16 ? [
          { name: L("地址", "addr"), bytes: [req.bytes[0]], tone: "p" },
          { name: L("功能码", "func"), bytes: [req.bytes[1]], tone: "a" },
          { name: L("起始地址", "start"), bytes: req.bytes.slice(2, 4), tone: "" },
          { name: L("数量", "qty"), bytes: req.bytes.slice(4, 6), tone: "" },
          { name: L("字节数", "bytes"), bytes: [req.bytes[6]], tone: "m" },
          { name: L("数据", "data"), bytes: req.bytes.slice(7, req.bytes.length - 2), tone: "" },
          { name: "CRC", bytes: req.bytes.slice(-2), tone: "p" },
        ] : [
          { name: L("地址", "addr"), bytes: [req.bytes[0]], tone: "p" },
          { name: L("功能码", "func"), bytes: [req.bytes[1]], tone: "a" },
          { name: L("起始地址", "start"), bytes: req.bytes.slice(2, 4), tone: "" },
          { name: fc === 6 ? L("写入值", "value") : L("数量", "qty"), bytes: req.bytes.slice(4, 6), tone: "" },
          { name: "CRC", bytes: req.bytes.slice(-2), tone: "p" },
        ]} note={L(
          `地址 ${start} 在报文里就是 0x${hx4(start)};手册上写的 ${meta.table === "4x" ? 40001 + start : meta.table === "3x" ? 30001 + start : 1 + start} 是「${meta.table} 编号」,两者相差 1(以及表前缀)。CRC-16/MODBUS = 0x${hx4(req.crc)},线上低字节在前。`,
          `Address ${start} goes on the wire as 0x${hx4(start)}; the ${meta.table === "4x" ? 40001 + start : meta.table === "3x" ? 30001 + start : 1 + start} in the manual is ${meta.table} numbering, off by one plus the table prefix. CRC-16/MODBUS = 0x${hx4(req.crc)}, low byte first on the wire.`)} />
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("响应帧", "Response frame")}</Label>
        {resp ? (
          <FrameView fields={resp.exception ? [
            { name: L("地址", "addr"), bytes: [resp.bytes[0]], tone: "p" },
            { name: L("功能码|0x80", "func|0x80"), bytes: [resp.bytes[1]], tone: "bad" },
            { name: L("异常码", "exception"), bytes: [resp.bytes[2]], tone: "bad" },
            { name: "CRC", bytes: resp.bytes.slice(-2), tone: "p" },
          ] : [
            { name: L("地址", "addr"), bytes: [resp.bytes[0]], tone: behave === "wrongslave" ? "bad" : "p" },
            { name: L("功能码", "func"), bytes: [resp.bytes[1]], tone: "a" },
            ...(isWrite ? [{ name: L("回显", "echo"), bytes: resp.bytes.slice(2, resp.bytes.length - 2), tone: "" }]
              : [{ name: L("字节数", "count"), bytes: [resp.bytes[2]], tone: "m" },
              { name: L("数据", "data"), bytes: resp.bytes.slice(3, resp.bytes.length - 2), tone: "" }]),
            { name: "CRC", bytes: resp.bytes.slice(-2), tone: "p" },
          ]} note={resp.exception
            ? L(`功能码最高位被置 1(0x${hx(fc)} → 0x${hx(fc | 0x80)}),后面跟异常码 0x0${behave === "exc02" ? 2 : 3}:${behave === "exc02" ? "地址非法——你要的寄存器这台设备没有" : "数据值非法——数量超出了它允许的范围"}。注意:这不是超时,设备在正确地回答你。`,
              `The high bit of the function code is set (0x${hx(fc)} → 0x${hx(fc | 0x80)}) and an exception code follows: 0x0${behave === "exc02" ? 2 : 3} — ${behave === "exc02" ? "illegal data address: this device has no such register" : "illegal data value: the quantity exceeds what it allows"}. Note that this is not a timeout; the device is answering you correctly.`)
            : behave === "wrongslave"
              ? L(`响应里的从站地址是 ${resp.bytes[0]},不是你问的 ${slave}。总线上有另一台设备在说话(地址重复,或者上一次事务的迟到响应)。主站必须校验地址,否则你会把别人的数据当成自己的。`,
                `The response carries slave address ${resp.bytes[0]}, not the ${slave} you asked. Another device is talking on the bus — a duplicate address, or a late reply from the previous transaction. A master must verify the address or it will read somebody else's data as its own.`)
              : regs.length
                ? L(`解出来的寄存器:${regs.map((v, i) => `${start + i}=${v}`).join(", ")}(每个 16 位,大端)。`,
                  `Decoded registers: ${regs.map((v, i) => `${start + i}=${v}`).join(", ")} — 16 bits each, big endian.`)
                : L("写操作的响应是把请求的前六个字节原样回显。", "A write response echoes the first six bytes of the request.")} />
        ) : (
          <div className="pr-note" style={{ color: C_BAD }}>{L(
            "没有响应。主站只能等到超时——通常 300 ms 到 1 s,而这段时间总线是空着的。超时是 Modbus 里最贵的失败:它不告诉你原因,还占满了你的轮询预算。",
            "No response. The master waits out its timeout — typically 300 ms to 1 s — with the bus idle. A timeout is the most expensive failure in Modbus: it tells you nothing and consumes your whole polling budget.")}</div>
        )}
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "改一下从站地址或起始地址,盯住 CRC 的两个字节:任何一个字节变化都会让 CRC 完全不同。这就是为什么手工构造 Modbus 帧几乎不可能——也是为什么调试时看到「CRC 一直不对」,先怀疑参数(初值 0xFFFF、反射、低字节在前)而不是数据。",
          "Change the slave or start address and watch the two CRC bytes: any change rewrites them completely. That is why hand-building Modbus frames is impractical — and why 'the CRC never matches' should send you to the parameters (init 0xFFFF, reflected, low byte first) before the data.")}</Note>
        <Note mark="②">{L(
          "把从站行为切到「异常 02」:设备明确告诉你「这个地址我没有」。绝大多数半成品主站实现会把异常响应当成失败重试三次然后报「设备离线」——于是你去查线路,而设备其实一直在正确回答。",
          "Switch the slave behaviour to 'exception 02': the device is telling you plainly that it has no such address. Most half-finished masters treat an exception as a failure, retry three times and report 'device offline' — so you go and check the cabling while the device answers correctly every time.")}</Note>
        <Note mark="③" tone="acc">{L(
          `把波特率降到 1200:3.5 字符静默变成 ${nf(3.5 * 11 * 1000 / 1200, 1)} ms,一次事务要 ${nf((req.bytes.length + (resp ? resp.bytes.length : 0)) * 11 * 1000 / 1200 + 5 + 3.5 * 11 * 1000 / 1200, 0)} ms。RTU 的帧边界靠静默判定,所以在一台跑 Linux 的网关上,内核调度抖动会直接变成帧错误——这是「用 USB 转串口跑 Modbus 主站」在高波特率下不稳的根本原因。`,
          `Drop to 1200 baud: the 3.5-character silence becomes ${nf(3.5 * 11 * 1000 / 1200, 1)} ms and one transaction costs ${nf((req.bytes.length + (resp ? resp.bytes.length : 0)) * 11 * 1000 / 1200 + 5 + 3.5 * 11 * 1000 / 1200, 0)} ms. RTU frames are delimited by silence, so on a Linux gateway the kernel's scheduling jitter becomes a framing error directly — the root reason a USB-serial Modbus master gets flaky at high baud rates.`)}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   FB2 · pr8 — pollLab: the polling budget nobody computes
   ========================================================= */
const PollLabViz = () => {
  const L = useL();
  const [devs, setDevs] = React.useState(40);
  const [regs, setRegs] = React.useState(40);
  const [spread, setSpread] = React.useState(3);     // scattered blocks per device
  const [baud, setBaud] = React.useState(9600);
  const [transport, setTransport] = React.useState("rtu");
  const [merge, setMerge] = React.useState(false);
  const [deadPct, setDeadPct] = React.useState(5);
  const [timeout_, setTimeout_] = React.useState(500);
  const [clients, setClients] = React.useState(1);

  const charT = 11 * 1000 / baud;      // ms
  const t35 = 3.5 * charT;
  const proc = 5;                       // slave processing, ms

  // one read of `n` registers
  const txnRtu = (n) => {
    const reqB = 8, respB = 5 + n * 2;
    return (reqB + respB) * charT + proc + t35;
  };
  const txnTcp = (n) => {
    const reqB = 12, respB = 9 + n * 2;
    return (reqB + respB) * 8 / (100 * 1000) + 1.5 + 0.4;   // 100 Mbit + stack + slave
  };
  const txn = transport === "rtu" ? txnRtu : txnTcp;

  // reads per device: merged = one block covering everything; unmerged = one per block
  const readsPerDev = merge ? 1 : spread;
  const regsPerRead = merge ? regs : Math.ceil(regs / spread);
  const perDev = readsPerDev * txn(Math.min(125, regsPerRead));
  const deadDevs = Math.round(devs * deadPct / 100);
  const liveDevs = devs - deadDevs;
  const cycle = liveDevs * perDev + deadDevs * (timeout_ + t35);
  const cycleS = cycle / 1000;
  const queued = transport === "rtu" ? cycleS * clients : cycleS * Math.max(1, clients * 0.35);

  // sweep over device count for the plot
  const pts = React.useMemo(() => Array.from({ length: 24 }, (_, i) => {
    const d = (i + 1) * 10;
    const dead = Math.round(d * deadPct / 100);
    return ((d - dead) * perDev + dead * (timeout_ + t35)) / 1000;
  }), [perDev, deadPct, timeout_, t35]);
  const ptsMerged = React.useMemo(() => Array.from({ length: 24 }, (_, i) => {
    const d = (i + 1) * 10;
    const dead = Math.round(d * deadPct / 100);
    return ((d - dead) * txn(Math.min(125, regs)) + dead * (timeout_ + t35)) / 1000;
  }), [regs, deadPct, timeout_, t35, transport, baud]);

  const budgetOk = cycleS <= 5;

  return (
    <div>
      <VizHead idx="FB2" title={L("轮询预算台:一轮扫描到底要多久", "Polling-budget bench: how long is one scan, really")} />
      <div className="viz-ctrl">
        <Slider label={L("设备数", "Devices")} min={1} max={240} value={devs} onChange={setDevs} />
        <Slider label={L("每台寄存器数", "Registers per device")} min={2} max={120} value={regs} onChange={setRegs} />
        <Slider label={L("寄存器分成几段", "Scattered into blocks")} min={1} max={8} value={spread} onChange={setSpread} />
        <label><span>{L("链路", "Transport")}</span>
          <Seg value={transport} onChange={setTransport} options={[{ v: "rtu", l: "RTU 串口" }, { v: "tcp", l: "TCP" }]} />
        </label>
        <Choice label={L("波特率", "Baud rate")} value={String(baud)} onChange={(v) => setBaud(parseInt(v))}
          options={[9600, 19200, 38400, 115200].map((b) => ({ v: String(b), l: String(b) }))} />
        <Toggle label={L("合并为块读", "Merge into block reads")} value={merge} onChange={setMerge} />
        <Slider label={L("离线设备比例", "Dead devices")} min={0} max={30} value={deadPct} onChange={setDeadPct} unit="%" />
        <Slider label={L("超时设置", "Timeout")} min={100} max={2000} step={50} value={timeout_} onChange={setTimeout_} unit=" ms" />
        <Slider label={L("并发上位机", "Concurrent clients")} min={1} max={8} value={clients} onChange={setClients} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("一次读", "One read")} value={nf(txn(Math.min(125, regsPerRead)), 1)} unit=" ms"
          hint={L(`${regsPerRead} 个寄存器`, `${regsPerRead} registers`)} />
        <Kpi label={L("每台设备", "Per device")} value={nf(perDev, 1)} unit=" ms" hint={L(`${readsPerDev} 次读`, `${readsPerDev} reads`)} />
        <Kpi label={L("一轮扫描", "One scan cycle")} value={nf(cycleS, 2)} unit=" s" tone={budgetOk ? "ok" : cycleS > 15 ? "acc" : "warn"}
          hint={L(`${liveDevs} 在线 + ${deadDevs} 超时`, `${liveDevs} live + ${deadDevs} timing out`)} />
        <Kpi label={L("数据最大年龄", "Worst data age")} value={nf(cycleS * (transport === "rtu" ? clients : 1), 2)} unit=" s" tone={cycleS * clients > 10 ? "acc" : ""}
          hint={L("上位机看到的「实时」", "what the dashboard calls real-time")} />
        <Kpi label={L("离线设备的代价", "Cost of the dead")} value={pct(deadDevs * (timeout_ + t35) / Math.max(1, cycle))} tone={deadDevs * (timeout_ + t35) / Math.max(1, cycle) > 0.3 ? "acc" : ""}
          hint={L("超时吃掉的扫描时间", "share of the scan spent timing out")} />
        <Kpi label={L("合并块读可省", "Saved by merging")} value={merge ? L("已启用", "already on") : pct1(1 - txn(Math.min(125, regs)) / perDev)} tone="ok"
          hint={merge ? L(`比分段读省 ${pct1(1 - txn(Math.min(125, regs)) / (spread * txn(Math.ceil(regs / spread))))}`, `${pct1(1 - txn(Math.min(125, regs)) / (spread * txn(Math.ceil(regs / spread))))} vs scattered`) : L("把分散寄存器合成一次读", "merge scattered registers into one read")} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("设备数 → 扫描周期(秒)", "Devices → scan cycle (s)")}</Label>
          <LinePlot w={430} h={200} yMin={0}
            series={[
              { pts, color: C_ACC },
              { pts: ptsMerged, color: C_PRI, dash: "5 4" },
              { pts: pts.map(() => 5), color: C_MUT, dash: "2 3", width: 1 },
            ]}
            marker={clamp(Math.round(devs / 10) - 1, 0, 23)}
            xTicks={[{ i: 0, l: "10" }, { i: 9, l: "100" }, { i: 23, l: "240" }]}
            xLabel={L("设备数", "devices")} yLabel={L("秒", "s")} fmtY={(v) => nf(v, 0)} />
          <Legend items={[
            { color: C_ACC, label: L("当前配置", "current setup") },
            { color: C_PRI, label: L("全部合并为块读", "everything block-read") },
            { color: C_MUT, label: L("5 秒线", "5-second line") },
          ]} />
        </div>
        <div>
          <Label>{L("一轮扫描时间去哪了", "Where the scan time goes")}</Label>
          <div style={{ marginTop: 8 }}>
            <Bar label={L("请求字节", "request bytes")} value={liveDevs * readsPerDev * 8 * charT} max={cycle} tone="ok" valText={`${nf(liveDevs * readsPerDev * 8 * charT / 1000, 2)}s`} />
            <Bar label={L("响应字节", "response bytes")} value={liveDevs * readsPerDev * (5 + regsPerRead * 2) * charT} max={cycle} tone="" valText={`${nf(liveDevs * readsPerDev * (5 + regsPerRead * 2) * charT / 1000, 2)}s`} />
            <Bar label={L("从站处理", "slave turnaround")} value={liveDevs * readsPerDev * proc} max={cycle} tone="mut" valText={`${nf(liveDevs * readsPerDev * proc / 1000, 2)}s`} />
            <Bar label={L("3.5 字符静默", "3.5-char silence")} value={liveDevs * readsPerDev * t35} max={cycle} tone="mut" valText={`${nf(liveDevs * readsPerDev * t35 / 1000, 2)}s`} />
            <Bar label={L("离线设备超时", "dead-device timeouts")} value={deadDevs * (timeout_ + t35)} max={cycle} tone="acc" valText={`${nf(deadDevs * (timeout_ + t35) / 1000, 2)}s`} />
          </div>
          <div className="pr-note">{transport === "tcp"
            ? L("走 TCP 时,链路时间几乎消失,瓶颈变成从站处理和网关排队。注意这不代表「Modbus TCP 更快」——如果网关后面还是一条 9600 的串行线,那条线才是真正的预算。",
              "Over TCP the link time nearly vanishes and the bottleneck becomes slave turnaround and gateway queueing. That does not make Modbus TCP faster: if a 9600-baud serial line still sits behind the gateway, that line is the real budget.")
            : L("串口上,字节传输时间占了绝大部分——这也是为什么把分散的寄存器合并成一次连续块读,收益会那么大:请求头和静默间隔是按「次」付费的。",
              "On serial, byte time dominates — which is why merging scattered registers into one contiguous read pays so well: request headers and silence gaps are charged per transaction, not per register.")}</div>
        </div>
      </div>

      <div className="pr-note" style={{ marginTop: 10 }}>
        {clients > 1 && L(
          `${clients} 个上位机同时访问同一条串行总线:网关内部串行排队,每个客户端看到的数据年龄变成 ${nf(cycleS * clients, 1)} 秒。加一个客户端不是加一条通道,是把所有人的周期乘以客户端数——这是「加了一个看板之后所有人都变慢」的完整解释。`,
          `With ${clients} clients on one serial bus the gateway queues internally and every client's data age becomes ${nf(cycleS * clients, 1)} s. Adding a client does not add a channel; it multiplies everyone's cycle by the client count — the complete explanation of 'everything slowed down after we added a dashboard'.`)}
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把设备数拉到 100、寄存器 40、9600 波特:扫描周期十几秒。上位机上写着「实时监控」,而一台设备的数据最长可能是十几秒之前的——如果你的报警逻辑基于这些数据,报警延迟就是这个数。",
          "Set 100 devices, 40 registers, 9600 baud: the scan takes tens of seconds. The dashboard says 'real-time monitoring' while a device's reading may be tens of seconds old — and if your alarm logic runs on that data, that number is your alarm delay.")}</Note>
        <Note mark="②">{L(
          "打开「合并为块读」:同样的数据量,扫描周期掉了一大截。原因是每次事务的固定成本(8 字节请求 + 5 字节响应头 + 处理时间 + 3.5 字符静默)与读多少个寄存器无关。所以寄存器地图的设计——把要一起读的量放在连续地址上——是能直接换成扫描速度的。",
          "Turn on block-read merging: the same data, a much shorter cycle. The reason is that the fixed cost of a transaction (8-byte request, 5-byte response header, turnaround, 3.5-character silence) is independent of how many registers it carries. So designing the register map — putting values that are read together at contiguous addresses — converts directly into scan speed.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把离线设备比例调到 10%、超时设为 1000 ms:看「离线设备的代价」这一格。十台掉线的设备能吃掉一半的扫描时间,而它们一个字节的数据都没提供。正确做法是给连续失败的设备降级轮询频率(退避),而不是每一轮都在它们身上等满一个超时。",
          "Set 10% dead devices with a 1000 ms timeout and read the 'cost of the dead' tile. Ten missing devices can eat half the scan while contributing not one byte. The fix is to back off the polling rate for repeatedly failing devices rather than waiting out a full timeout on each of them every round.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   FB3 · pr9 — canLab: arbitration, priority, worst-case response
   ========================================================= */
const CAN_SET = [
  { id: 0x080, zh: "转矩指令", en: "torque cmd", period: 10, dlc: 8, dl: 10 },
  { id: 0x100, zh: "轮速", en: "wheel speed", period: 10, dlc: 8, dl: 10 },
  { id: 0x180, zh: "电机状态", en: "motor status", period: 20, dlc: 8, dl: 20 },
  { id: 0x200, zh: "电池电压", en: "pack voltage", period: 50, dlc: 6, dl: 50 },
  { id: 0x300, zh: "温度组", en: "temperatures", period: 100, dlc: 8, dl: 100 },
  { id: 0x400, zh: "诊断响应", en: "diag reply", period: 100, dlc: 8, dl: 200 },
  { id: 0x600, zh: "里程统计", en: "odometer", period: 200, dlc: 8, dl: 500 },
  { id: 0x700, zh: "心跳", en: "heartbeat", period: 500, dlc: 1, dl: 1000 },
];
const CanLabViz = () => {
  const L = useL();
  const [bitrate, setBitrate] = React.useState(500);   // kbit/s
  const [count, setCount] = React.useState(6);
  const [extra, setExtra] = React.useState(0);         // extra load, %
  const [ext, setExt] = React.useState(false);         // 29-bit identifiers
  const [stuff, setStuff] = React.useState(true);

  const msgs = CAN_SET.slice(0, count);
  // frame bits: standard 47 + 8·DLC (+ up to 19 stuff bits); extended adds 20
  const frameBits = (dlc) => {
    const base = (ext ? 67 : 47) + 8 * dlc;
    return stuff ? base + Math.floor((base - 13) / 4) * 0.35 : base;   // average stuffing
  };
  const bitT = 1 / (bitrate * 1000) * 1e6;             // µs
  const tx = (dlc) => frameBits(dlc) * bitT / 1000;    // ms

  const load = msgs.reduce((s, m) => s + tx(m.dlc) / m.period, 0) + extra / 100;
  const maxTx = Math.max(...msgs.map((m) => tx(m.dlc)));

  // classic CAN worst-case response time: R = B + sum over higher priority of
  // ceil((w + jitter)/Tj)·Cj , solved by fixed point iteration.
  const analysis = msgs.map((m, i) => {
    const C = tx(m.dlc);
    const B = maxTx;                                    // blocking by any in-progress frame
    let w = B, prev = -1, iter = 0;
    while (Math.abs(w - prev) > 1e-4 && iter++ < 200) {
      prev = w;
      let sum = B;
      for (let j = 0; j < i; j++) sum += Math.ceil((prev + 0.1) / msgs[j].period) * tx(msgs[j].dlc);
      w = sum;
      if (w > 1000) break;
    }
    const R = w + C;
    return { ...m, C, R, miss: R > m.dl, util: tx(m.dlc) / m.period };
  });
  const missed = analysis.filter((a) => a.miss).length;

  // bitwise arbitration between three transmitters
  const [ids, setIds] = React.useState([0x123, 0x0A5, 0x143]);
  const arb = React.useMemo(() => {
    const n = ext ? 29 : 11;
    const alive = [0, 1, 2];
    const rows = [];
    let live = alive.slice();
    for (let b = n - 1; b >= 0; b--) {
      const bits = live.map((k) => (ids[k] >> b) & 1);
      const busLevel = bits.includes(0) ? 0 : 1;        // dominant 0 wins
      const dropped = live.filter((k) => ((ids[k] >> b) & 1) === 1 && busLevel === 0);
      rows.push({ b, bus: busLevel, bits: [0, 1, 2].map((k) => (live.includes(k) ? (ids[k] >> b) & 1 : null)), dropped });
      live = live.filter((k) => !dropped.includes(k));
      if (live.length === 1) break;
    }
    return { rows, winner: live[0] };
  }, [ids, ext]);

  return (
    <div>
      <VizHead idx="FB3" title={L("CAN 台:同时发送,谁活下来", "CAN bench: everybody transmits, who survives")} />
      <div className="viz-ctrl">
        <Choice label={L("比特率", "Bit rate")} value={String(bitrate)} onChange={(v) => setBitrate(parseInt(v))}
          options={[125, 250, 500, 1000].map((b) => ({ v: String(b), l: `${b} kbit/s` }))} />
        <Slider label={L("周期消息条数", "Periodic messages")} min={2} max={8} value={count} onChange={setCount} />
        <Slider label={L("额外总线负载", "Extra bus load")} min={0} max={60} value={extra} onChange={setExtra} unit="%" />
        <Toggle label={L("扩展帧(29 位 ID)", "Extended (29-bit) IDs")} value={ext} onChange={setExt} />
        <Toggle label={L("计入位填充", "Count bit stuffing")} value={stuff} onChange={setStuff} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("总线负载", "Bus load")} value={pct1(load)} tone={load > 0.8 ? "acc" : load > 0.5 ? "warn" : "ok"}
          hint={L("工程上通常控制在 50% 以内", "engineering practice keeps this under 50%")} />
        <Kpi label={L("一位的时间", "Bit time")} value={nf(bitT, 2)} unit=" µs" hint={`${bitrate} kbit/s`} />
        <Kpi label={L("最长帧", "Longest frame")} value={nf(maxTx * 1000, 0)} unit=" µs"
          hint={L("低优先级帧对高优先级的阻塞上限", "the blocking a low-priority frame can inflict")} />
        <Kpi label={L("超期消息", "Deadline misses")} value={missed} tone={missed ? "acc" : "ok"}
          hint={L("最坏响应时间 > 截止期", "worst-case response beyond deadline")} />
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("最坏响应时间分析(ID 越小优先级越高)", "Worst-case response analysis (lower ID = higher priority)")}</Label>
        <table className="pr-table" style={{ marginTop: 6 }}>
          <thead><tr><th>ID</th><th>{L("消息", "Message")}</th><th>{L("周期", "Period")}</th><th>DLC</th><th>{L("传输时间", "Tx time")}</th><th>{L("最坏响应", "Worst-case")}</th><th>{L("截止期", "Deadline")}</th><th>{L("占用", "Util")}</th></tr></thead>
          <tbody>
            {analysis.map((a) => (
              <tr key={a.id} className={a.miss ? "hl" : ""}>
                <td className="pr-mono">0x{a.id.toString(16).toUpperCase().padStart(3, "0")}</td>
                <td style={{ textAlign: "left" }}>{L(a.zh, a.en)}</td>
                <td>{a.period} ms</td>
                <td>{a.dlc}</td>
                <td>{nf(a.C * 1000, 0)} µs</td>
                <td className={a.miss ? "neg" : "pos"}>{a.R > 900 ? "∞" : `${nf(a.R, 2)} ms`}</td>
                <td className="lbl">{a.dl} ms</td>
                <td>{pct1(a.util)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pr-note">{L(
          "最坏响应时间 = 被一个已经在发的最长帧阻塞 + 所有更高优先级消息在这段时间里的抢占 + 自己的传输时间。注意最低优先级那一行:当负载升高时它会先发散——这就是「饥饿」,而 CAN 不会告诉你,它只是永远排在后面。",
          "Worst case = blocking by whichever longest frame is already in progress, plus every higher-priority message that pre-empts during the window, plus your own transmission. Watch the lowest-priority row: it diverges first as load rises. That is starvation, and CAN never reports it — the frame simply always queues behind.")}</div>
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("位仲裁:三个节点同时开始发送", "Bitwise arbitration: three nodes start at once")}</Label>
        <div className="viz-ctrl" style={{ marginTop: 6 }}>
          {[0, 1, 2].map((k) => (
            <Slider key={k} label={`${L("节点", "Node")} ${String.fromCharCode(65 + k)} ID`} min={0} max={ext ? 2047 : 2047} value={ids[k]}
              onChange={(v) => setIds((a) => a.map((x, i) => (i === k ? v : x)))} fmt={(v) => `0x${v.toString(16).toUpperCase().padStart(3, "0")}`} />
          ))}
        </div>
        <table className="pr-matrix">
          <thead><tr><th>{L("位", "bit")}</th><th>A</th><th>B</th><th>C</th><th>{L("总线", "bus")}</th><th>{L("结果", "result")}</th></tr></thead>
          <tbody>
            {arb.rows.map((r) => (
              <tr key={r.b}>
                <td className="rowh">{r.b}</td>
                {r.bits.map((v, k) => (
                  <td key={k} className={v === null ? "" : (r.dropped.includes(k) ? "on" : "")} style={{ color: v === null ? "var(--hairline-strong)" : undefined }}>
                    {v === null ? "·" : v}
                  </td>
                ))}
                <td style={{ fontWeight: 700 }}>{r.bus}</td>
                <td style={{ textAlign: "left", color: r.dropped.length ? "var(--accent)" : "var(--muted)" }}>
                  {r.dropped.length ? L(`${r.dropped.map((k) => String.fromCharCode(65 + k)).join("/")} 发 1 读回 0 → 退出`, `${r.dropped.map((k) => String.fromCharCode(65 + k)).join("/")} sent 1, read 0 → withdraws`) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pr-note">{L(
          `节点 ${String.fromCharCode(65 + arb.winner)}(ID 0x${ids[arb.winner].toString(16).toUpperCase()})赢得仲裁,而且它的帧一个位都没有被破坏——其他节点自动变成接收者,并在总线空闲后重发。这就是 CAN 与以太网的根本差别:冲突不是被检测后重来,而是被无损地解决掉。`,
          `Node ${String.fromCharCode(65 + arb.winner)} (ID 0x${ids[arb.winner].toString(16).toUpperCase()}) wins arbitration and not one bit of its frame is damaged — the others become receivers and retransmit once the bus is idle. This is the fundamental difference from Ethernet: the collision is not detected and retried, it is resolved without loss.`)}</div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把比特率从 500k 降到 125k:总线负载翻两番,而最低优先级消息的最坏响应时间可能直接发散成 ∞。CAN 的确定性只在负载低于某个门槛时成立——工程上留 50% 余量不是保守,是因为响应时间对负载是非线性的。",
          "Drop the bit rate from 500k to 125k: bus load quadruples and the lowest-priority worst case may diverge to infinity. CAN's determinism holds only below a load threshold — keeping 50% headroom is not conservatism, it is because response time is nonlinear in load.")}</Note>
        <Note mark="②">{L(
          "打开扩展帧:每帧多 20 位,总线负载立刻上升。29 位 ID 买到的是巨大的标识空间(J1939 用它编码源地址与参数组),代价是每一帧都变长——在 125k 的老总线上这个代价是致命的。",
          "Turn extended frames on: twenty more bits per frame and the load jumps. A 29-bit identifier buys a huge address space (J1939 encodes source address and parameter group in it) at the price of lengthening every frame — which is fatal on an old 125k bus.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把节点 B 的 ID 调到比 A 小:仲裁表里胜者立刻换人。ID 就是优先级,这意味着 ID 分配是一个实时设计决策,不是一个编号习惯——把诊断报文分配到 0x100 会让它抢在电机控制前面,而这种事故在装车之后才会暴露。",
          "Give node B a lower ID than A and the winner changes immediately. The identifier is the priority, which makes ID allocation a real-time design decision rather than a numbering convention — assigning diagnostics to 0x100 lets them pre-empt motor control, and that mistake only surfaces once the vehicle is assembled.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   NW1 · pr10 — encapLab: the journey of one byte
   ========================================================= */
const EncapLabViz = () => {
  const L = useL();
  const [payload, setPayload] = React.useState(12);
  const [l4, setL4] = React.useState("udp");
  const [ipv, setIpv] = React.useState(4);
  const [vlan, setVlan] = React.useState(false);
  const [tunnel, setTunnel] = React.useState("none");
  const [mtu, setMtu] = React.useState(1500);
  const [devices, setDevices] = React.useState(1000);
  const [perMin, setPerMin] = React.useState(1);

  const L4H = l4 === "udp" ? 8 : l4 === "tcp" ? 20 : 0;
  const IPH = ipv === 4 ? 20 : 40;
  const TUN = tunnel === "none" ? 0 : tunnel === "vpn" ? 60 : 24;   // WireGuard-ish / GRE
  const ETH = 14 + (vlan ? 4 : 0);
  const FCS = 4, PRE = 8, IFG = 12;

  const l3 = payload + L4H + IPH + TUN;
  const frame = l3 + ETH + FCS;
  const wire = frame + PRE + IFG;
  const ratio = payload / wire;
  const effMtu = mtu - TUN;
  const frags = l3 > mtu ? Math.ceil((payload + L4H) / (mtu - IPH)) : 1;

  const perMsgDay = wire * perMin * 60 * 24;
  const fleetDay = perMsgDay * devices;

  const layers = [
    { n: L("前导码", "preamble"), s: PRE, c: "var(--hairline-strong)" },
    { n: L("以太网头", "Ethernet"), s: ETH, c: C_MUT },
    { n: `IPv${ipv}`, s: IPH, c: C_BLUE },
    ...(TUN ? [{ n: tunnel === "vpn" ? "VPN" : "GRE", s: TUN, c: C_PURP }] : []),
    { n: l4 === "udp" ? "UDP" : l4 === "tcp" ? "TCP" : "raw", s: L4H, c: C_PRI },
    { n: L("载荷", "payload"), s: payload, c: C_ACC },
    { n: "FCS", s: FCS, c: C_MUT },
    { n: L("帧间隙", "IFG"), s: IFG, c: "var(--hairline-strong)" },
  ];

  const ratios = React.useMemo(() => Array.from({ length: 30 }, (_, i) => {
    const p = 4 + i * 50;
    return p / (p + L4H + IPH + TUN + ETH + FCS + PRE + IFG);
  }), [L4H, IPH, TUN, ETH]);

  return (
    <div>
      <VizHead idx="NW1" title={L("封装台:12 字节的读数,线上有多大", "Encapsulation bench: how big is a 12-byte reading on the wire")} />
      <div className="viz-ctrl">
        <Slider label={L("应用载荷", "Application payload")} min={1} max={1600} value={payload} onChange={setPayload} unit=" B" />
        <label><span>{L("传输层", "Transport")}</span>
          <Seg value={l4} onChange={setL4} options={[{ v: "udp", l: "UDP" }, { v: "tcp", l: "TCP" }, { v: "raw", l: L("无", "none") }]} />
        </label>
        <label><span>{L("网络层", "Network")}</span>
          <Seg value={String(ipv)} onChange={(v) => setIpv(parseInt(v))} options={[{ v: "4", l: "IPv4" }, { v: "6", l: "IPv6" }]} />
        </label>
        <Toggle label={L("VLAN 标签", "VLAN tag")} value={vlan} onChange={setVlan} />
        <label><span>{L("隧道", "Tunnel")}</span>
          <Seg value={tunnel} onChange={setTunnel} options={[{ v: "none", l: L("无", "none") }, { v: "gre", l: "GRE" }, { v: "vpn", l: "VPN" }]} />
        </label>
        <Slider label={L("路径 MTU", "Path MTU")} min={576} max={1500} step={4} value={mtu} onChange={setMtu} unit=" B" />
        <Slider label={L("设备数", "Devices")} min={1} max={20000} step={100} value={devices} onChange={setDevices} fmt={(v) => big(v)} />
        <Slider label={L("每分钟上报", "Reports per minute")} min={1} max={60} value={perMin} onChange={setPerMin} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("线上字节", "On the wire")} value={wire} unit=" B" hint={L(`帧本体 ${frame} B`, `frame itself ${frame} B`)} />
        <Kpi label={L("有效载荷占比", "Payload ratio")} value={pct1(ratio)} tone={ratio < 0.3 ? "acc" : ratio < 0.6 ? "warn" : "ok"}
          hint={L(`开销 ${wire - payload} B`, `${wire - payload} B of overhead`)} />
        <Kpi label={L("分片数", "Fragments")} value={frags} tone={frags > 1 ? "acc" : "ok"}
          hint={frags > 1 ? L("丢一片,整包重来", "lose one, resend all") : L(`还差 ${effMtu - l3} B 到 MTU`, `${effMtu - l3} B below the MTU`)} />
        <Kpi label={L("单台每天", "Per device per day")} value={big(perMsgDay)} unit=" B" hint={L(`${perMin * 60 * 24} 条`, `${perMin * 60 * 24} messages`)} />
        <Kpi label={L("整个机群每天", "Fleet per day")} value={big(fleetDay)} unit=" B" tone={fleetDay > 1e9 ? "acc" : ""}
          hint={L(`其中开销 ${big(fleetDay * (1 - ratio))} B`, `${big(fleetDay * (1 - ratio))} B of it overhead`)} />
        <Kpi label={L("每月流量费(按 5 元/GB)", "Monthly bill (at ¥5/GB)")} value={`¥${nf(fleetDay * 30 / 1e9 * 5, 0)}`}
          hint={L(`只算开销就 ¥${nf(fleetDay * (1 - ratio) * 30 / 1e9 * 5, 0)}`, `¥${nf(fleetDay * (1 - ratio) * 30 / 1e9 * 5, 0)} of that is overhead`)} />
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("一层一层套上去", "Layer by layer")}</Label>
        <div className="pr-stack" style={{ height: 32 }}>
          {layers.map((l, i) => (
            <div key={i} style={{ width: `${(l.s / wire) * 100}%`, background: l.c }} title={`${l.n} ${l.s}B`}>
              {(l.s / wire) > 0.07 ? `${l.n} ${l.s}` : ""}
            </div>
          ))}
        </div>
        <Legend items={layers.filter((l) => l.s > 0).map((l) => ({ color: l.c, label: `${l.n} · ${l.s} B` }))} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("载荷大小 → 有效载荷占比", "Payload size → payload ratio")}</Label>
          <LinePlot w={430} h={190} yMin={0} yMax={1}
            series={[{ pts: ratios, color: C_ACC }]}
            marker={clamp(Math.round((payload - 4) / 50), 0, 29)}
            xTicks={[{ i: 0, l: "4 B" }, { i: 14, l: "704 B" }, { i: 29, l: "1454 B" }]}
            xLabel={L("载荷", "payload")} yLabel={L("占比", "ratio")} fmtY={(v) => pct(v)} />
          <div className="pr-note">{L(
            "这条曲线是所有「合批上报」优化的理论依据:把十条 12 字节的读数攒成一条 120 字节的消息,开销从 82% 掉到 40% 左右,而代价只是延迟增加了攒批的时间。",
            "This curve is the theoretical basis of every batching optimisation: pack ten 12-byte readings into one 120-byte message and overhead falls from about 82% to about 40%, paid for only by the latency of collecting the batch.")}</div>
        </div>
        <div>
          <Label>{L("MTU 与分片", "MTU and fragmentation")}</Label>
          <div style={{ marginTop: 8 }}>
            <Bar label={L("IP 包大小", "IP packet")} value={l3} max={Math.max(mtu, l3) * 1.05} tone={l3 > effMtu ? "acc" : "ok"} valText={`${l3} B`} />
            <Bar label={L("路径 MTU", "path MTU")} value={mtu} max={Math.max(mtu, l3) * 1.05} tone="mut" valText={`${mtu} B`} />
            <Bar label={L("隧道后可用", "usable after tunnel")} value={effMtu} max={Math.max(mtu, l3) * 1.05} tone="warn" valText={`${effMtu} B`} />
          </div>
          <div className="pr-note">{l3 > effMtu
            ? L(`这个包必须分成 ${frags} 片。分片的三个坏处:任何一片丢了整包都要重传;很多防火墙直接丢弃分片;而路径 MTU 发现依赖 ICMP,偏偏很多网络把 ICMP 全禁了——于是表现为「小请求都正常,某个大响应永远超时」。`,
              `This packet must be split into ${frags} fragments. Three problems follow: losing any fragment costs the whole packet; many firewalls drop fragments outright; and path MTU discovery relies on ICMP, which plenty of networks block — producing the ghost fault where small requests work and one large response hangs forever.`)
            : L("包在 MTU 之内。注意隧道会吃掉可用空间:在 VPN 里,1500 的物理 MTU 只剩 1440 左右,而应用层往往还按 1500 计算——这是隧道场景下最常见的分片来源。",
              "The packet fits. Note that a tunnel eats the budget: inside a VPN a physical 1500 leaves about 1440, while the application still assumes 1500 — the most common source of fragmentation in tunnelled deployments.")}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把载荷设成 12 字节(一个温度读数):线上 84 字节,有效载荷 14%。在千兆局域网里这无所谓,在按流量计费的 4G 上,你付的钱里有 86% 是头部。",
          "Set the payload to 12 bytes (one temperature reading): 84 bytes on the wire, 14% of it useful. Irrelevant on a gigabit LAN; on metered 4G, 86% of your bill is headers.")}</Note>
        <Note mark="②">{L(
          "把传输层从 UDP 换成 TCP:每包多 12 字节,而且这还没算三次握手和 ACK 包。对一天上报四次的设备来说,握手的开销可能比数据本身还大——这就是 CoAP 存在的理由。",
          "Switch from UDP to TCP: twelve more bytes per packet, and that is before the handshake and the ACKs. For a device reporting four times a day the handshake can outweigh the data — which is the reason CoAP exists.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把设备数拉到 10000、每分钟上报一次:看每月流量费那一格,再看括号里「只算开销」的那个数。合批和换编码能动的正是这个数,而它通常比工程师预期的大一个数量级。",
          "Set 10 000 devices reporting once a minute and read the monthly bill, then the bracketed 'overhead only' figure beside it. Batching and a smaller encoding move exactly that number — and it is usually an order of magnitude larger than engineers expect.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   NW2 · pr11 — tcpLab: reliability turns loss into latency
   ========================================================= */
const TcpLabViz = () => {
  const L = useL();
  const [rtt, setRtt] = React.useState(80);
  const [loss, setLoss] = React.useState(1.0);
  const [mss, setMss] = React.useState(1460);
  const [reqSize, setReqSize] = React.useState(120);
  const [nodelay, setNodelay] = React.useState(false);
  const [dack, setDack] = React.useState(true);
  const [tls, setTls] = React.useState(true);
  const [reqs, setReqs] = React.useState(20);

  // Mathis: BW ≈ MSS/(RTT·sqrt(p)) · C, C ≈ 1.22 for a single stream
  const mathis = loss > 0 ? (mss * 1.22) / ((rtt / 1000) * Math.sqrt(loss / 100)) : Infinity;
  const bdpLimited = 65535 / (rtt / 1000);            // default window, no scaling
  const eff = Math.min(mathis, bdpLimited);

  const handshake = rtt + (tls ? rtt * 2 : 0);        // TCP + TLS1.2-ish
  // request/response latency: Nagle holds a small write until the previous ACK
  const nagleStall = (!nodelay && dack && reqSize < mss) ? 40 : 0;
  const perReq = rtt + nagleStall;
  const totalMs = handshake + reqs * perReq;
  // retransmission: expected extra RTTs for a burst of n packets at loss p
  const pkts = Math.max(1, Math.ceil((reqSize * reqs) / mss));
  const lostPkts = pkts * loss / 100;
  const rtoDelay = lostPkts * Math.max(200, rtt * 3);   // RTO floor ~200ms

  const udpLatency = rtt / 2 + (loss / 100) * 0;        // one-way, no retry
  const holBlocked = loss > 0 ? (loss / 100) * Math.max(rtt, 200) : 0;

  const lossPts = React.useMemo(() => Array.from({ length: 26 }, (_, i) => {
    const p = i * 0.4 + 0.01;
    return Math.min((mss * 1.22) / ((rtt / 1000) * Math.sqrt(p / 100)), bdpLimited) / 1e6 * 8;
  }), [mss, rtt, bdpLimited]);

  return (
    <div>
      <VizHead idx="NW2" title={L("TCP 台:丢包不会变成错误,它会变成延迟", "TCP bench: loss does not become an error, it becomes latency")} />
      <div className="viz-ctrl">
        <Slider label={L("往返时延 RTT", "Round-trip time")} min={2} max={600} value={rtt} onChange={setRtt} unit=" ms" />
        <Slider label={L("丢包率", "Packet loss")} min={0} max={10} step={0.1} value={loss} onChange={setLoss} unit="%" />
        <Slider label={L("MSS", "MSS")} min={256} max={1460} step={4} value={mss} onChange={setMss} unit=" B" />
        <Slider label={L("每个请求大小", "Request size")} min={20} max={4000} step={20} value={reqSize} onChange={setReqSize} unit=" B" />
        <Slider label={L("请求个数", "Requests")} min={1} max={200} value={reqs} onChange={setReqs} />
        <Toggle label="TCP_NODELAY" value={nodelay} onChange={setNodelay} />
        <Toggle label={L("对端延迟确认", "Peer delayed ACK")} value={dack} onChange={setDack} />
        <Toggle label={L("加 TLS", "With TLS")} value={tls} onChange={setTls} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("单流吞吐上限", "Single-stream ceiling")} value={eff === Infinity ? "∞" : big(eff * 8)} unit=" bit/s"
          tone={eff * 8 < 1e6 ? "acc" : "ok"} hint={L("Mathis 公式,与 √丢包率 成反比", "Mathis: inversely proportional to √loss")} />
        <Kpi label={L("建连成本", "Connection setup")} value={handshake} unit=" ms" tone={tls ? "warn" : ""}
          hint={tls ? L("TCP 1 个 RTT + TLS 2 个", "1 RTT for TCP + 2 for TLS") : L("TCP 三次握手", "TCP three-way handshake")} />
        <Kpi label={L("每个请求", "Per request")} value={perReq} unit=" ms" tone={nagleStall ? "acc" : "ok"}
          hint={nagleStall ? L("含 Nagle × 延迟确认的 40 ms", "including the 40 ms Nagle × delayed-ACK stall") : L("纯往返", "pure round trip")} />
        <Kpi label={L("全部完成", "All requests")} value={nf(totalMs / 1000, 2)} unit=" s" />
        <Kpi label={L("重传引入的延迟", "Latency added by retransmission")} value={nf(rtoDelay, 0)} unit=" ms" tone={rtoDelay > rtt ? "acc" : ""}
          hint={L(`约 ${nf(lostPkts, 1)} 个包要重发`, `about ${nf(lostPkts, 1)} packets to resend`)} />
        <Kpi label={L("队头阻塞的期望代价", "Expected head-of-line cost")} value={nf(holBlocked, 0)} unit=" ms"
          hint={L("已到达但不能交付的数据", "data that arrived but cannot be delivered")} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("丢包率 → 单流吞吐(Mbit/s)", "Loss → single-stream throughput (Mbit/s)")}</Label>
          <LinePlot w={430} h={190} yMin={0}
            series={[{ pts: lossPts, color: C_ACC }]}
            marker={clamp(Math.round((loss - 0.01) / 0.4), 0, 25)}
            xTicks={[{ i: 0, l: "0%" }, { i: 12, l: "5%" }, { i: 25, l: "10%" }]}
            xLabel={L("丢包率", "loss")} yLabel="Mbit/s" fmtY={(v) => nf(v, 1)} />
          <div className="pr-note">{L(
            `曲线在 1% 附近就掉到平地。这就是「带宽够却传不快」的答案:在 ${rtt} ms RTT、${nf(loss, 1)}% 丢包下,一条 TCP 流最多 ${big(eff * 8)} bit/s,和你买了多少带宽无关。解决办法是多条并行流、更大的窗口,或者换成 QUIC。`,
            `The curve flattens near 1%. That is the answer to 'we have bandwidth but no speed': at ${rtt} ms RTT and ${nf(loss, 1)}% loss one TCP stream tops out at ${big(eff * 8)} bit/s regardless of the bandwidth you bought. The fixes are parallel streams, a larger window, or QUIC.`)}</div>
        </div>
        <div>
          <Label>{L("一次请求-响应的时间构成", "Where one request/response goes")}</Label>
          <SeqDiagram w={420} actors={[L("客户端", "client"), L("服务端", "server")]} msgs={[
            { from: 0, to: 1, label: "SYN", tone: "" },
            { from: 1, to: 0, label: "SYN+ACK", tone: "" },
            { from: 0, to: 1, label: "ACK + " + L("请求", "request"), tone: "p" },
            ...(tls ? [
              { from: 0, to: 1, label: "ClientHello", tone: "a" },
              { from: 1, to: 0, label: "ServerHello + " + L("证书", "cert"), tone: "a" },
              { from: 0, to: 1, label: "Finished", tone: "a" },
            ] : []),
            ...(nagleStall ? [{ from: 0, to: 0, label: L("Nagle 等待 ACK … 40 ms", "Nagle waits for the ACK … 40 ms"), tone: "bad", dashed: true }] : []),
            { from: 1, to: 0, label: L("响应", "response"), tone: "ok" },
          ]} />
          <div className="pr-note">{nagleStall
            ? L("Nagle 算法在等前一个 ACK 才发出这个小包,而对端的延迟确认又在等更多数据才回 ACK。两个各自合理的优化互相等待,直到延迟确认的 40 ms 定时器超时——这个停顿每年都会以「我们的接口莫名其妙慢」重新出现一次。",
              "Nagle holds this small write until the previous ACK arrives, while the peer's delayed ACK waits for more data before acknowledging. Two individually sensible optimisations wait for each other until the 40 ms delayed-ACK timer fires — a stall rediscovered every year as 'our API is mysteriously slow'.")
            : L("请求-响应型的小报文必须显式打开 TCP_NODELAY。这不是微优化:关掉它的代价是每个请求固定多 40 ms,而这在一个每秒几十次调用的网关上就是全部的延迟预算。",
              "Small request/response traffic must set TCP_NODELAY explicitly. This is not a micro-optimisation: without it every request costs a fixed extra 40 ms, which on a gateway making dozens of calls a second is the entire latency budget.")}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把丢包率从 0 调到 2%、RTT 调到 200 ms:吞吐上限掉到几百 kbit/s。注意 TCP 并没有报错——数据最终都会到,只是慢。对文件传输这是对的行为;对一个实时控制回路,一条迟到 3 秒的正确指令比一条丢失的指令危险得多。",
          "Take loss to 2% and RTT to 200 ms: the ceiling falls to a few hundred kbit/s. TCP raises no error — everything arrives eventually, just late. For a file transfer that is the right behaviour; for a real-time control loop, a correct command three seconds late is far more dangerous than one that never arrives.")}</Note>
        <Note mark="②">{L(
          "把请求大小设成 120 字节、关掉 TCP_NODELAY、保持对端延迟确认:每个请求多 40 ms。打开 NODELAY,它立刻消失。这是本章最值钱的一行代码。",
          "Set the request to 120 bytes, leave TCP_NODELAY off and delayed ACK on: every request costs 40 ms extra. Turn NODELAY on and it vanishes. That is the most valuable single line in this chapter.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把「加 TLS」打开再看建连成本:在 200 ms RTT 上,一次完整握手要 600 ms。对一台每天连四次的电池设备,这个成本比它一天的数据还贵——所以要么保持长连接,要么用会话复用,要么换成 DTLS + CoAP。",
          "Turn TLS on and read the setup cost: at 200 ms RTT a full handshake is 600 ms. For a battery device that connects four times a day, that costs more than its entire day of data — so either hold the connection open, resume the session, or move to CoAP over DTLS.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   NW3 · pr12 — tlsLab: what a handshake costs a small device
   ========================================================= */
const TlsLabViz = () => {
  const L = useL();
  const [ver, setVer] = React.useState("13");
  const [auth, setAuth] = React.useState("cert");
  const [resume, setResume] = React.useState(false);
  const [rtt, setRtt] = React.useState(120);
  const [chain, setChain] = React.useState(2);
  const [conns, setConns] = React.useState(24);      // reconnects per day
  const [dataMsg, setDataMsg] = React.useState(20);  // bytes per report
  const [msgs, setMsgs] = React.useState(96);        // reports per day
  const [dtls, setDtls] = React.useState(false);

  // handshake byte budget
  const certBytes = chain * 900;
  const hs = React.useMemo(() => {
    if (resume) return { rtts: ver === "13" ? 0 : 1, bytes: 320, ram: 6 };
    if (auth === "psk") return { rtts: ver === "13" ? 1 : 2, bytes: 420, ram: 8 };
    if (auth === "mtls") return { rtts: ver === "13" ? 1 : 2, bytes: 900 + certBytes * 2, ram: 32 };
    return { rtts: ver === "13" ? 1 : 2, bytes: 900 + certBytes, ram: 24 };
  }, [ver, auth, resume, certBytes]);

  const tcpRtt = dtls ? 0 : 1;
  const setupMs = (tcpRtt + hs.rtts) * rtt;
  const dayHsBytes = hs.bytes * conns;
  const dayDataBytes = dataMsg * msgs;
  const overhead = dayHsBytes / Math.max(1, dayHsBytes + dayDataBytes);
  // energy: a rough 0.12 mJ/byte on LTE-M radio plus 25 mJ per connection wake
  const mJ = dayHsBytes * 0.12 + conns * 25 + dayDataBytes * 0.12;
  const batteryDays = 3000 * 3.6 * 3.7 / Math.max(0.001, mJ / 1000) / 1;   // 3000 mAh @3.7V in J / daily J

  const steps = ver === "13"
    ? [
      { from: 0, to: 1, label: "ClientHello + key_share", tone: "p" },
      { from: 1, to: 0, label: "ServerHello + " + (auth === "psk" ? "PSK id" : L("证书链", "cert chain")) + " + Finished", tone: "a" },
      { from: 0, to: 1, label: "Finished + " + L("应用数据", "app data"), tone: "ok" },
    ]
    : [
      { from: 0, to: 1, label: "ClientHello", tone: "p" },
      { from: 1, to: 0, label: "ServerHello + " + (auth === "psk" ? "PSK hint" : L("证书链", "cert chain")), tone: "a" },
      { from: 0, to: 1, label: (auth === "mtls" ? L("客户端证书 + ", "client cert + ") : "") + "KeyExchange + Finished", tone: "p" },
      { from: 1, to: 0, label: "ChangeCipherSpec + Finished", tone: "a" },
      { from: 0, to: 1, label: L("应用数据", "app data"), tone: "ok" },
    ];
  const shown = resume ? [
    { from: 0, to: 1, label: L("带票据的 ClientHello + 应用数据", "ClientHello with ticket + app data"), tone: "ok" },
    { from: 1, to: 0, label: L("ServerHello + 确认", "ServerHello + ack"), tone: "a" },
  ] : steps;

  return (
    <div>
      <VizHead idx="NW3" title={L("TLS 台:一次握手在小设备上要多少钱", "TLS bench: what one handshake costs a small device")} />
      <div className="viz-ctrl">
        <label><span>{L("版本", "Version")}</span>
          <Seg value={ver} onChange={setVer} options={[{ v: "12", l: "TLS 1.2" }, { v: "13", l: "TLS 1.3" }]} />
        </label>
        <label><span>{L("认证方式", "Authentication")}</span>
          <Seg value={auth} onChange={setAuth} options={[{ v: "cert", l: L("服务端证书", "server cert") }, { v: "mtls", l: "mTLS" }, { v: "psk", l: "PSK" }]} />
        </label>
        <Toggle label={L("会话复用", "Session resumption")} value={resume} onChange={setResume} />
        <Toggle label={L("DTLS(跑在 UDP 上)", "DTLS (over UDP)")} value={dtls} onChange={setDtls} />
        <Slider label={L("RTT", "RTT")} min={10} max={600} value={rtt} onChange={setRtt} unit=" ms" />
        <Slider label={L("证书链长度", "Chain length")} min={1} max={4} value={chain} onChange={setChain} unit={L(" 级", "")} />
        <Slider label={L("每天重连次数", "Reconnects per day")} min={1} max={288} value={conns} onChange={setConns} />
        <Slider label={L("每次上报字节", "Bytes per report")} min={4} max={400} value={dataMsg} onChange={setDataMsg} unit=" B" />
        <Slider label={L("每天上报次数", "Reports per day")} min={1} max={1440} value={msgs} onChange={setMsgs} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("握手往返", "Handshake round trips")} value={tcpRtt + hs.rtts} unit=" RTT" tone={tcpRtt + hs.rtts >= 3 ? "acc" : "ok"}
          hint={dtls ? L("UDP 上没有 TCP 握手", "no TCP handshake on UDP") : L("含 TCP 三次握手", "including the TCP handshake")} />
        <Kpi label={L("握手字节", "Handshake bytes")} value={big(hs.bytes)} unit=" B" tone={hs.bytes > 3000 ? "acc" : hs.bytes > 1200 ? "warn" : "ok"}
          hint={auth === "cert" || auth === "mtls" ? L(`证书链 ${big(certBytes)} B`, `${big(certBytes)} B of certificates`) : L("对称密钥,无证书", "symmetric, no certificates")} />
        <Kpi label={L("建连耗时", "Setup latency")} value={setupMs} unit=" ms" />
        <Kpi label={L("每天握手字节", "Handshake bytes per day")} value={big(dayHsBytes)} unit=" B"
          hint={L(`数据只有 ${big(dayDataBytes)} B`, `data is only ${big(dayDataBytes)} B`)} />
        <Kpi label={L("握手占总流量", "Handshake share of traffic")} value={pct1(overhead)} tone={overhead > 0.5 ? "acc" : overhead > 0.2 ? "warn" : "ok"} />
        <Kpi label={L("估算电池寿命", "Estimated battery life")} value={nf(batteryDays / 365, 2)} unit={L(" 年", " yr")}
          tone={batteryDays / 365 < 1 ? "acc" : batteryDays / 365 < 3 ? "warn" : "ok"} hint={L("3000 mAh · 只算通信", "3000 mAh, radio only")} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("握手序列", "Handshake sequence")}</Label>
          <SeqDiagram w={420} actors={[L("设备", "device"), L("服务端", "server")]} msgs={shown} />
          <div className="pr-note">{resume
            ? L("会话复用:设备带着上次的票据回来,TLS 1.3 下可以在第一个包里就带上应用数据(0-RTT)。代价是 0-RTT 数据可被重放,所以只能用于幂等操作。",
              "Resumption: the device returns with its ticket and, under TLS 1.3, may carry application data in the first flight (0-RTT). The price is that 0-RTT data is replayable, so it may only carry idempotent operations.")
            : auth === "psk"
              ? L("预共享密钥:没有证书链,握手只有几百字节,适合 RAM 只有几十 KB 的设备。代价是密钥分发与轮换成了你自己的工程问题——每台设备一把密钥,不要用同一把。",
                "Pre-shared key: no chain, a few hundred bytes, right for a device with tens of kilobytes of RAM. The price is that key distribution and rotation become your engineering problem — one key per device, never a shared one.")
              : L("证书方式:安全模型最标准,但要传输整条链、要做时间校验(设备没有 RTC 时这一步会失败)、要在固件里存根证书并且能更新它。",
                "Certificates: the standard security model, but the whole chain is transmitted, validity must be checked against a clock (which fails on a device with no RTC), and a root must live in firmware with a way to update it.")}</div>
        </div>
        <div>
          <Label>{L("每天的字节去哪了", "Where the day's bytes go")}</Label>
          <div style={{ marginTop: 8 }}>
            <Bar label={L("握手", "handshakes")} value={dayHsBytes} max={dayHsBytes + dayDataBytes} tone="acc" valText={big(dayHsBytes)} />
            <Bar label={L("应用数据", "application data")} value={dayDataBytes} max={dayHsBytes + dayDataBytes} tone="ok" valText={big(dayDataBytes)} />
          </div>
          <Label>{L("同样条件下三种方案对比", "Three options under the same conditions")}</Label>
          <table className="pr-table" style={{ marginTop: 6 }}>
            <thead><tr><th>{L("方案", "Option")}</th><th>RTT</th><th>{L("握手字节", "HS bytes")}</th><th>{L("每天", "Per day")}</th></tr></thead>
            <tbody>
              {[
                { n: L("TLS1.2 + 证书", "TLS1.2 + cert"), r: 3, b: 900 + certBytes },
                { n: L("TLS1.3 + 证书", "TLS1.3 + cert"), r: 2, b: 800 + certBytes },
                { n: L("TLS1.3 + PSK", "TLS1.3 + PSK"), r: 2, b: 420 },
                { n: L("DTLS1.2 + PSK", "DTLS1.2 + PSK"), r: 2, b: 480 },
                { n: L("复用票据", "resumed"), r: 1, b: 320 },
              ].map((o, i) => (
                <tr key={i} className={o.b === hs.bytes ? "hl" : ""}>
                  <td style={{ textAlign: "left" }}>{o.n}</td>
                  <td>{o.r}</td>
                  <td>{big(o.b)}</td>
                  <td className={o.b * conns > dayDataBytes ? "neg" : "pos"}>{big(o.b * conns)} B</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把每天重连次数拉到 96(每 15 分钟一次)、认证方式保持证书:握手字节远超数据字节。这就是为什么 IoT 的第一条省电准则是「别断开」——保活的成本通常远低于重新握手。",
          "Set 96 reconnects a day (every fifteen minutes) with certificate authentication: handshake bytes dwarf data bytes. This is why the first rule of IoT power saving is 'do not disconnect' — keep-alive almost always costs less than handshaking again.")}</Note>
        <Note mark="②">{L(
          "把认证方式换成 PSK:握手字节掉一个数量级,RAM 需求从 ~24 KB 掉到 ~8 KB。对一块 64 KB RAM 的 MCU,这往往是「能不能加密」的分界线。但请记住 PSK 把密钥管理搬到了你身上,而共享同一把密钥的机群等于没有加密。",
          "Switch to PSK: handshake bytes fall by an order of magnitude and the RAM requirement from about 24 KB to about 8 KB. On a 64 KB MCU that is often the line between 'can encrypt' and 'cannot'. But PSK moves key management onto you, and a fleet sharing one key is not encrypted in any meaningful sense.")}</Note>
        <Note mark="③" tone="acc">{L(
          "打开会话复用:往返次数掉到 1 甚至 0。这也是最容易被忽略的优化——很多 IoT 客户端库默认不缓存票据,于是每次重连都在做完整握手,而代码里看不出任何异常。",
          "Turn resumption on: round trips fall to one, or zero. It is also the most commonly missed optimisation — many IoT client libraries do not cache tickets by default, so every reconnect performs a full handshake and nothing in the code looks wrong.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   NW4 · pr25 — iceLab: NAT traversal, STUN/TURN/ICE
   ========================================================= */
const NAT_TYPES = [
  { v: 0, zh: "公网", en: "Public", note: { zh: "无 NAT,直接可达", en: "no NAT, directly reachable" } },
  { v: 1, zh: "全锥型", en: "Full cone", note: { zh: "映射固定,任何人可回连", en: "fixed mapping, anyone may reply" } },
  { v: 2, zh: "限制锥型", en: "Restricted", note: { zh: "映射固定,但只收先发过的 IP", en: "fixed mapping, only IPs you first contacted" } },
  { v: 3, zh: "端口限制锥", en: "Port-restr.", note: { zh: "映射固定,只收先发过的 IP:端口", en: "fixed mapping, only the IP:port you first contacted" } },
  { v: 4, zh: "对称型", en: "Symmetric", note: { zh: "每个目标一个新端口——打洞的克星", en: "a new port per destination — the killer of hole punching" } },
];
// Direct hole-punch feasibility by NAT-type pair.
// returns "direct" | "hard" | "relay"
function holePunch(a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  if (lo <= 1) return "direct";        // public or full-cone on either side always works
  if (hi <= 3) return "direct";        // any two cone types hole-punch: each opens its own mapping
  if (lo === 4) return "relay";        // symmetric × symmetric
  if (lo === 3) return "relay";        // symmetric × port-restricted: port prediction fails
  return "hard";                       // symmetric × restricted-cone: possible, unreliable
}
const IceLabViz = () => {
  const L = useL();
  const [natA, setNatA] = React.useState(3);
  const [natB, setNatB] = React.useState(4);
  const [stun, setStun] = React.useState(true);
  const [turn, setTurn] = React.useState(true);
  const [directRtt, setDirectRtt] = React.useState(28);
  const [turnRtt, setTurnRtt] = React.useState(70);
  const [mediaKbps, setMediaKbps] = React.useState(1500);

  const punch = holePunch(natA, natB);
  const needsRelay = punch === "relay";
  const unreliable = punch === "hard";
  // resolve the outcome given what infrastructure is available
  let outcome, path, latency, egress;
  if (!needsRelay && (natA <= 0 || natB <= 0 || stun)) {
    outcome = unreliable ? "direct-hard" : "direct";
    path = L("对等端直连(P2P)", "peer-to-peer, direct");
    latency = directRtt;
    egress = 0;
  } else if (turn) {
    outcome = "relay";
    path = L("经 TURN 中继", "via the TURN relay");
    latency = turnRtt;
    egress = mediaKbps;
  } else {
    outcome = "failed";
    path = L("连接失败", "connection failed");
    latency = 0;
    egress = 0;
  }

  // candidate lists ICE would gather for each peer
  const candidates = (nat) => {
    const c = [{ t: "host", d: L("本地地址", "local address"), k: "" }];
    if (stun && nat > 0) c.push({ t: "srflx", d: L("STUN 反射地址", "STUN-reflexive"), k: "p" });
    if (turn) c.push({ t: "relay", d: L("TURN 中继地址", "TURN-relayed"), k: "a" });
    return c;
  };
  const candA = candidates(natA), candB = candidates(natB);
  const pairsTried = candA.length * candB.length;

  // matrix: fraction of the 25 combinations that force a relay
  let relayCount = 0, hardCount = 0;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const p = holePunch(i, j);
    if (p === "relay") relayCount++; else if (p === "hard") hardCount++;
  }

  // ICE gathering + checks time estimate
  const gatherMs = (stun ? 40 : 0) + (turn ? 60 : 0) + 10;
  const checkMs = pairsTried * Math.max(directRtt, turnRtt) * 0.5;

  const nominated = outcome === "relay"
    ? L("relay ↔ relay", "relay ↔ relay")
    : outcome === "failed" ? L("(无)", "(none)")
      : (candA[candA.length - (turn ? 2 : 1)] ? (stun && natA > 0 ? "srflx" : "host") : "host") + " ↔ " + (stun && natB > 0 ? "srflx" : "host");

  return (
    <div>
      <VizHead idx="NW4" title={L("NAT 穿透台:两个对等端能不能不经过服务器直连", "NAT-traversal bench: can two peers connect without a server")} />
      <div className="viz-ctrl">
        <Choice label={L("对等端 A 的 NAT", "Peer A NAT")} value={String(natA)} onChange={(v) => setNatA(parseInt(v))}
          options={NAT_TYPES.map((n) => ({ v: String(n.v), l: L(n.zh, n.en) }))} />
        <Choice label={L("对等端 B 的 NAT", "Peer B NAT")} value={String(natB)} onChange={(v) => setNatB(parseInt(v))}
          options={NAT_TYPES.map((n) => ({ v: String(n.v), l: L(n.zh, n.en) }))} />
        <Toggle label={L("STUN 服务器可用", "STUN server available")} value={stun} onChange={setStun} />
        <Toggle label={L("TURN 中继可用", "TURN relay available")} value={turn} onChange={setTurn} />
        <Slider label={L("直连往返时延", "Direct RTT")} min={5} max={200} value={directRtt} onChange={setDirectRtt} unit=" ms" />
        <Slider label={L("经 TURN 往返时延", "Relayed RTT")} min={20} max={400} value={turnRtt} onChange={setTurnRtt} unit=" ms" />
        <Slider label={L("媒体码率", "Media bitrate")} min={100} max={8000} step={100} value={mediaKbps} onChange={setMediaKbps} unit=" kbps" />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("连接结果", "Connection")} value={outcome === "failed" ? L("失败", "FAILED") : outcome === "relay" ? L("中继", "relayed") : L("直连", "direct")}
          tone={outcome === "failed" ? "acc" : outcome === "relay" ? "warn" : "ok"} hint={outcome === "direct-hard" ? L("可行但不稳定", "works but unreliable") : path} />
        <Kpi label={L("链路往返时延", "Path RTT")} value={outcome === "failed" ? "—" : latency} unit={outcome === "failed" ? "" : " ms"}
          tone={outcome === "relay" ? "warn" : ""} hint={outcome === "relay" ? L("中继绕路更慢", "the detour adds latency") : L("最短路径", "shortest path")} />
        <Kpi label={L("你付的 TURN 出向带宽", "TURN egress you pay for")} value={egress ? big(egress * 1000 / 8) : "0"} unit={egress ? " B/s" : ""}
          tone={egress ? "acc" : "ok"} hint={egress ? L("每条中继连接全程走你的服务器", "every relayed call runs through your server") : L("直连不花服务器带宽", "direct costs no server bandwidth")} />
        <Kpi label={L("尝试的候选对", "Candidate pairs tried")} value={pairsTried} hint={L(`A ${candA.length} × B ${candB.length}`, `A ${candA.length} × B ${candB.length}`)} />
        <Kpi label={L("被选中的候选对", "Nominated pair")} value={nominated} tone={outcome === "relay" ? "warn" : outcome === "failed" ? "acc" : "ok"} />
        <Kpi label={L("需中继的 NAT 组合", "Combos needing relay")} value={`${relayCount} / 25`} tone={relayCount > 4 ? "warn" : ""}
          hint={L(`另有 ${hardCount} 组不稳定;现实中约一到两成连接要中继`, `plus ${hardCount} unreliable; ~10–20% of real connections relay`)} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("NAT 兼容矩阵(点格子设定双方类型)", "NAT compatibility matrix (click a cell to set both types)")}</Label>
          <table className="pr-matrix" style={{ marginTop: 6 }}>
            <thead><tr><th>A ＼ B</th>{NAT_TYPES.map((n) => <th key={n.v}>{L(n.zh, n.en)}</th>)}</tr></thead>
            <tbody>
              {NAT_TYPES.map((ra) => (
                <tr key={ra.v}>
                  <td className="rowh">{L(ra.zh, ra.en)}</td>
                  {NAT_TYPES.map((cb) => {
                    const p = holePunch(ra.v, cb.v);
                    const sel = ra.v === natA && cb.v === natB;
                    return (
                      <td key={cb.v} className={`click ${sel ? "on" : ""}`} onClick={() => { setNatA(ra.v); setNatB(cb.v); }}
                        style={{ color: p === "relay" ? "var(--accent)" : p === "hard" ? "var(--warn)" : "var(--primary)", fontWeight: sel ? 700 : 500 }}
                        title={p === "relay" ? L("必须中继", "must relay") : p === "hard" ? L("不稳定", "unreliable") : L("可直连", "direct")}>
                        {p === "relay" ? "R" : p === "hard" ? "~" : "•"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pr-legend">
            <span><span className="sw" style={{ background: "var(--primary)" }} />{L("• 可直连", "• direct")}</span>
            <span><span className="sw" style={{ background: "var(--warn)" }} />{L("~ 不稳定", "~ unreliable")}</span>
            <span><span className="sw" style={{ background: "var(--accent)" }} />{L("R 必须中继", "R must relay")}</span>
          </div>
        </div>
        <div>
          <Label>{L("ICE 收集的候选地址", "The candidates ICE gathered")}</Label>
          <div className="pr-grid2" style={{ marginTop: 6, gridTemplateColumns: "1fr 1fr" }}>
            {[["A", candA, natA], ["B", candB, natB]].map(([who, cand, nat]) => (
              <div key={who} className="pr-cell">
                <FrameView fields={cand.map((c) => ({ name: c.t, bytes: [who], tone: c.k }))} />
                <div className="pr-note" style={{ marginTop: 6 }}>{L(`${who} 在`, `${who} behind `)}<strong>{L(NAT_TYPES[nat].zh, NAT_TYPES[nat].en)}</strong>{L("后面:", ": ")}{L(NAT_TYPES[nat].note.zh, NAT_TYPES[nat].note.en)}</div>
              </div>
            ))}
          </div>
          <Label>{L("ICE 建立过程", "The ICE establishment flow")}</Label>
          <SeqDiagram w={420} actors={["A", L("信令", "signal"), "B"]} msgs={[
            { from: 0, to: 1, label: "SDP offer + " + L("候选", "candidates"), tone: "p" },
            { from: 1, to: 2, label: L("转发", "forward"), tone: "" },
            { from: 2, to: 1, label: "SDP answer + " + L("候选", "candidates"), tone: "a" },
            { from: 1, to: 0, label: L("转发", "forward"), tone: "" },
            { from: 0, to: 2, label: L("连通性检查(STUN)", "connectivity checks (STUN)"), tone: "p", dashed: true },
            ...(outcome === "relay" ? [{ from: 0, to: 2, label: L("经 TURN 中继媒体", "media via TURN"), tone: "bad" }]
              : outcome === "failed" ? [{ from: 0, to: 2, label: L("无可用对 → 失败", "no working pair → fail"), tone: "bad", dashed: true }]
                : [{ from: 0, to: 2, label: "DTLS + SRTP " + L("直连", "direct"), tone: "ok" }]),
          ]} />
        </div>
      </div>

      <div className="pr-note" style={{ marginTop: 10 }}>
        {outcome === "failed"
          ? L("双方 NAT 无法打洞,而 TURN 又不可用——连接彻底失败。这说明一个生产事实:没有 TURN 的 WebRTC 部署,在真实网络里会有一到两成的连接直接连不上,而且你无法预测是哪些用户。TURN 不是可选项,是保底。",
            "The two NATs cannot be hole-punched and no TURN is available — the connection fails outright. This is a production fact: a WebRTC deployment without TURN loses one to two connections in ten on real networks, and you cannot predict which users. TURN is not optional, it is the safety net.")
          : outcome === "relay"
            ? L(`对称型 NAT 逼你走 TURN:所有媒体绕经你的中继服务器,你为每条连接付 ${big(egress * 1000 / 8)} B/s 的出向带宽。这就是为什么 TURN 服务器的带宽账单是 WebRTC 规模化时最大的意外成本——而它恰恰发生在你最无法控制的那部分用户身上。`,
              `A symmetric NAT forces TURN: all media detours through your relay and you pay ${big(egress * 1000 / 8)} B/s of egress per connection. This is why the TURN bandwidth bill is the biggest surprise cost when WebRTC scales — and it lands on exactly the users you can least control.`)
            : unreliable
              ? L("对称型 × 限制锥:理论上能通过端口预测打洞,但成功率不稳定,取决于 NAT 的端口分配是否可预测。生产上通常直接当成需要中继来处理,不赌这个概率。",
                "Symmetric × restricted-cone: hole punching is theoretically possible via port prediction but its success depends on whether the NAT's port allocation is predictable. In production you usually treat it as needing relay rather than betting on the odds.")
              : L("双方都能打洞,ICE 选中了直连的候选对,媒体点对点直达,不经过你的服务器。这是 WebRTC 最省钱的路径——绝大多数连接都走这条,前提是 STUN 可用。",
                "Both sides can hole-punch, ICE nominated a direct pair, and the media flows peer to peer without touching your server. This is WebRTC's cheapest path — most connections take it, provided STUN is available.")}
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把双方都设成「对称型」:矩阵右下角是 R,连接必须走 TURN。对称型 NAT 对每个目标分配一个新的外部端口,于是 B 从 STUN 学到的 A 的地址,和 A 真正用来连 B 的地址不是同一个——打洞的前提被破坏了。企业网络和部分运营商 NAT 就是对称型,这也是为什么 TURN 在企业场景里几乎必需。",
          "Set both to Symmetric: the bottom-right cell is R and the connection must use TURN. A symmetric NAT assigns a new external port per destination, so the address B learned for A from STUN is not the one A actually uses to reach B — the premise of hole punching is broken. Corporate networks and some carrier NATs are symmetric, which is why TURN is near-mandatory in enterprise scenarios.")}</Note>
        <Note mark="②">{L(
          "关掉 TURN,再把双方设成对称型:连接结果变成「失败」。这一步展示了一个反直觉的现实——WebRTC 不是「总能连上,只是有时慢」,而是「有一部分连接在没有中继时根本连不上」。所以任何要上线的 WebRTC 产品都必须部署 TURN,并为它的带宽做预算。",
          "Turn TURN off and set both to symmetric: the result becomes FAILED. This shows a counter-intuitive reality — WebRTC is not 'always connects, sometimes slowly' but 'a fraction of connections simply cannot be made without a relay'. So any WebRTC product going live must deploy TURN and budget for its bandwidth.")}</Note>
        <Note mark="③" tone="acc">{L(
          "关掉 STUN(保留 TURN):即使双方本可以直连,也退化成了中继。STUN 只是一台告诉你「你的公网地址是多少」的小服务器,几乎不耗资源,但少了它,ICE 就收集不到反射候选,只能用本地地址(对方够不到)或 TURN 中继。STUN 便宜、TURN 贵——所以永远先部署 STUN,把 TURN 留给真正需要的那一小部分。",
          "Turn STUN off (keep TURN): even a pair that could connect directly now degrades to relay. STUN is a tiny server that just tells you your public address, costing almost nothing, but without it ICE gathers no reflexive candidate and is left with host addresses (unreachable) or the TURN relay. STUN is cheap and TURN is expensive — so always deploy STUN first and save TURN for the small fraction that truly needs it.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   NW5 · pr26 — quicLab: QUIC vs TCP+TLS, head-of-line blocking
   ========================================================= */
const QuicLabViz = () => {
  const L = useL();
  const [rtt, setRtt] = React.useState(60);
  const [loss, setLoss] = React.useState(2.0);
  const [streams, setStreams] = React.useState(10);
  const [objKB, setObjKB] = React.useState(12);
  const [resume, setResume] = React.useState(false);
  const [migrate, setMigrate] = React.useState(false);
  const [tls12, setTls12] = React.useState(false);

  const MSS = 1200;                                   // QUIC/UDP payload
  const pktsPerStream = Math.max(1, Math.ceil(objKB * 1024 / MSS));
  const totalPkts = streams * pktsPerStream;
  const recovery = 1.3 * rtt;                         // ms to detect+retransmit a loss

  // --- setup latency (ms) -------------------------------------------------
  // TCP handshake (1 RTT) + TLS (1.3 = 1 RTT, 1.2 = 2 RTT); resume shaves TLS.
  const tcpSetup = resume ? 1 * rtt : (tls12 ? 3 : 2) * rtt;
  // QUIC folds transport + TLS 1.3 into one flight; 0-RTT on resume.
  const quicSetup = resume ? 0 : 1 * rtt;

  // --- base transfer (equal for both: same UDP/TCP bandwidth) -------------
  const cwnd = 10;                                    // packets per RTT (simplified)
  const baseTransfer = Math.ceil(totalPkts / cwnd) * rtt;

  // --- loss / head-of-line blocking --------------------------------------
  const lossTotal = totalPkts * loss / 100;          // expected loss events, whole connection
  const lossPerStream = pktsPerStream * loss / 100;  // expected loss events per stream
  // TCP: in-order byte stream → EVERY loss stalls ALL streams (HoL).
  const tcpHoL = lossTotal * recovery;
  // QUIC: independent streams → only the worst stream's losses matter, and
  // streams recover in parallel; worst stream ~ mean + a margin.
  const quicHoL = (lossPerStream + (streams > 1 && loss > 0 ? 0.6 : 0)) * recovery;

  // --- migration ----------------------------------------------------------
  const migrateTcp = migrate ? tcpSetup + 1000 : 0;  // 4-tuple changes → drop + reconnect + ~1s detect
  const migrateQuic = migrate ? 0.2 * rtt : 0;       // connection ID survives → path validation only

  const loadTcp = tcpSetup + baseTransfer + tcpHoL + migrateTcp;
  const loadQuic = quicSetup + baseTransfer + quicHoL + migrateQuic;
  const speedup = loadQuic > 0 ? loadTcp / loadQuic : 1;
  const ttfbTcp = tcpSetup + migrateTcp;
  const ttfbQuic = quicSetup;

  // sweep page-load vs loss for the plot
  const sweep = React.useMemo(() => {
    const tcp = [], quic = [];
    for (let i = 0; i <= 24; i++) {
      const p = i * 0.4;                              // 0 .. ~9.6 %
      const lt = totalPkts * p / 100, lps = pktsPerStream * p / 100;
      tcp.push(tcpSetup + baseTransfer + lt * recovery + migrateTcp);
      quic.push(quicSetup + baseTransfer + (lps + (streams > 1 && p > 0 ? 0.6 : 0)) * recovery + migrateQuic);
    }
    return { tcp, quic };
  }, [totalPkts, pktsPerStream, tcpSetup, quicSetup, baseTransfer, recovery, migrateTcp, migrateQuic, streams]);

  return (
    <div>
      <VizHead idx="NW5" title={L("QUIC 台:同一批请求,TCP+TLS 与 QUIC 各跑一遍", "QUIC bench: the same requests over TCP+TLS and over QUIC")} />
      <div className="viz-ctrl">
        <Slider label={L("往返时延 RTT", "Round-trip time")} min={10} max={400} value={rtt} onChange={setRtt} unit=" ms" />
        <Slider label={L("丢包率", "Packet loss")} min={0} max={10} step={0.2} value={loss} onChange={setLoss} unit="%" />
        <Slider label={L("并行请求(多路复用流)", "Parallel requests (streams)")} min={1} max={30} value={streams} onChange={setStreams} />
        <Slider label={L("每个对象大小", "Object size")} min={2} max={200} value={objKB} onChange={setObjKB} unit=" KB" />
        <Toggle label={L("会话复用(0-RTT)", "Resumption (0-RTT)")} value={resume} onChange={setResume} />
        <Toggle label={L("传输中切换网络", "Switch networks mid-transfer")} value={migrate} onChange={setMigrate} />
        <Toggle label={L("TCP 侧用 TLS 1.2", "TLS 1.2 on the TCP side")} value={tls12} onChange={setTls12} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("建连延迟", "Setup latency")} value={`${nf(tcpSetup, 0)} → ${nf(quicSetup, 0)}`} unit=" ms"
          tone={quicSetup < tcpSetup ? "ok" : ""} hint={L(`TCP+TLS ${resume ? "复用" : tls12 ? "1.2" : "1.3"} vs QUIC${resume ? " 0-RTT" : ""}`, `TCP+TLS ${resume ? "resumed" : tls12 ? "1.2" : "1.3"} vs QUIC${resume ? " 0-RTT" : ""}`)} />
        <Kpi label={L("首字节时间", "Time to first byte")} value={`${nf(ttfbTcp, 0)} → ${nf(ttfbQuic, 0)}`} unit=" ms" tone={ttfbQuic < ttfbTcp ? "ok" : ""} />
        <Kpi label={L("队头阻塞代价", "Head-of-line cost")} value={`${nf(tcpHoL, 0)} → ${nf(quicHoL, 0)}`} unit=" ms"
          tone={tcpHoL > quicHoL * 2 ? "acc" : ""} hint={L(`TCP 每个丢包阻塞全部流`, "TCP: each loss blocks every stream")} />
        <Kpi label={L("整页加载 · TCP", "Whole page · TCP")} value={nf(loadTcp, 0)} unit=" ms" tone="warn" />
        <Kpi label={L("整页加载 · QUIC", "Whole page · QUIC")} value={nf(loadQuic, 0)} unit=" ms" tone="ok"
          hint={L(`快 ${nf(speedup, 2)}×`, `${nf(speedup, 2)}× faster`)} />
        <Kpi label={L("切换网络", "Network switch")} value={migrate ? (L("TCP 断连", "TCP drops")) : "—"} tone={migrate ? "acc" : ""}
          hint={migrate ? L(`QUIC 存活(+${nf(migrateQuic, 0)} ms)`, `QUIC survives (+${nf(migrateQuic, 0)} ms)`) : L("打开开关看迁移", "toggle it to see migration")} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("丢包率 → 整页加载时间(ms)", "Loss → whole-page load time (ms)")}</Label>
          <LinePlot w={430} h={200} yMin={0}
            series={[
              { pts: sweep.tcp, color: C_ACC },
              { pts: sweep.quic, color: C_PRI },
            ]}
            marker={clamp(Math.round(loss / 0.4), 0, 24)}
            xTicks={[{ i: 0, l: "0%" }, { i: 12, l: "4.8%" }, { i: 24, l: "9.6%" }]}
            xLabel={L("丢包率", "loss")} yLabel="ms" fmtY={(v) => nf(v, 0)} />
          <Legend items={[{ color: C_ACC, label: "TCP + TLS / HTTP2" }, { color: C_PRI, label: "QUIC / HTTP3" }]} />
          <div className="pr-note">{L(
            "两条曲线的分叉就是队头阻塞。TCP 是一条按序字节流,所以整条连接上的每一个丢包都会拖住全部流——丢包率一上去,整页加载时间暴涨。QUIC 的流互相独立,一条流丢包只拖它自己,曲线几乎是平的。",
            "The fork between the curves is head-of-line blocking. TCP is one in-order byte stream, so every loss on the whole connection drags all streams — raise the loss and page load explodes. QUIC's streams are independent, so one stream's loss drags only itself and the curve stays nearly flat.")}</div>
        </div>
        <div>
          <Label>{L("QUIC 把哪几件事合并进了一个协议", "What QUIC folds into one protocol")}</Label>
          <table className="pr-table" style={{ marginTop: 6 }}>
            <thead><tr><th></th><th>TCP + TLS + HTTP/2</th><th>QUIC + HTTP/3</th></tr></thead>
            <tbody>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("建连往返", "handshake RTTs")}</td><td className="neg">{tls12 ? 3 : 2}</td><td className="pos">{resume ? 0 : 1}</td></tr>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("多路复用", "multiplexing")}</td><td style={{ textAlign: "left" }}>{L("应用层,受 TCP 阻塞", "app layer, blocked by TCP")}</td><td className="pos" style={{ textAlign: "left" }}>{L("传输层,流独立", "in transport, streams independent")}</td></tr>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("队头阻塞", "head-of-line")}</td><td className="neg" style={{ textAlign: "left" }}>{L("全连接", "whole connection")}</td><td className="pos" style={{ textAlign: "left" }}>{L("仅单条流", "one stream only")}</td></tr>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("连接标识", "connection id")}</td><td style={{ textAlign: "left" }}>{L("IP:端口四元组", "IP:port four-tuple")}</td><td className="pos" style={{ textAlign: "left" }}>{L("与地址无关的 ID", "address-independent ID")}</td></tr>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("加密", "encryption")}</td><td style={{ textAlign: "left" }}>{L("可选(明文亦可)", "optional (cleartext exists)")}</td><td className="pos" style={{ textAlign: "left" }}>{L("强制、内建", "mandatory, built in")}</td></tr>
              <tr><td className="lbl" style={{ textAlign: "left" }}>{L("运行位置", "runs in")}</td><td className="pos" style={{ textAlign: "left" }}>{L("内核(成熟、省 CPU)", "kernel (mature, cheap)")}</td><td style={{ textAlign: "left" }}>{L("用户态(灵活、费 CPU)", "userspace (flexible, costlier)")}</td></tr>
            </tbody>
          </table>
          <div className="pr-note">{L(
            "注意最后一行:QUIC 不是全面胜过 TCP。它跑在用户态,CPU 开销更高;UDP 在部分企业网络被限速或封禁。所以 HTTP/3 总是带着 HTTP/2 回退——先用 TCP 连上,再通过 Alt-Svc 头升级到 QUIC。",
            "Note the last row: QUIC is not a clean win over TCP. It runs in userspace at higher CPU cost, and UDP is throttled or blocked on some enterprise networks. So HTTP/3 always ships an HTTP/2 fallback — connect over TCP first, then upgrade to QUIC via the Alt-Svc header.")}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把并行请求调到 15、丢包率调到 3%:看 TCP 的整页加载时间怎么甩开 QUIC。这是真实网页的场景——一个页面要拉几十个资源,而移动网络有几个百分点的丢包。队头阻塞不是理论问题,它就是「网速明明不慢,页面却半天打不开」的成因。",
          "Set 15 parallel requests and 3% loss and watch TCP's page load pull away from QUIC. This is the real web: a page fetches dozens of resources over a mobile link with a few percent loss. Head-of-line blocking is not theoretical — it is the cause of 'the connection isn't slow but the page takes forever'.")}</Note>
        <Note mark="②">{L(
          "打开「会话复用」:QUIC 的建连延迟掉到 0(0-RTT——数据就在第一个包里),而 TCP 即使复用 TLS 也还要一个 TCP 握手的往返。0-RTT 是 QUIC 最亮眼的一手,但有代价:0-RTT 数据可被重放,所以只能用于幂等请求(见 EN1),否则一次「下单」可能被重放成两次。",
          "Turn on resumption: QUIC's setup drops to 0 (0-RTT — the data is in the first packet), while TCP still needs a TCP-handshake round trip even with TLS resumption. 0-RTT is QUIC's flashiest trick, at a price: 0-RTT data is replayable, so it may only carry idempotent requests (EN1), or one 'place order' could be replayed into two.")}</Note>
        <Note mark="③" tone="acc">{L(
          "打开「传输中切换网络」:TCP 连接直接断掉,要重新建连(还得先等它检测到断了);QUIC 连接靠连接 ID 存活,几乎无感。这就是为什么手机从 Wi-Fi 走到街上切到蜂窝时,基于 QUIC 的视频通话不卡而基于 TCP 的会重连——连接的身份从「地址」变成了「一个 ID」。",
          "Turn on 'switch networks mid-transfer': the TCP connection simply drops and must reconnect (after first waiting to detect the drop), while the QUIC connection survives on its connection ID almost imperceptibly. This is why a QUIC-based video call does not stall when a phone walks from Wi-Fi onto cellular while a TCP-based one reconnects — the connection's identity moved from an address to an id.")}</Note>
      </div>
    </div>
  );
};

window.__PR_VIZ_2 = {
  modbusLab: ModbusLabViz,
  pollLab: PollLabViz,
  canLab: CanLabViz,
  encapLab: EncapLabViz,
  tcpLab: TcpLabViz,
  tlsLab: TlsLabViz,
  iceLab: IceLabViz,
  quicLab: QuicLabViz,
};
