/* =========================================================
   figures.jsx — static lecture figures (W1–W3, pr1–pr8)
   ---------------------------------------------------------
   Every chapter's notes (content/pr<N>.<lang>.md) carry two
   lines of the form

       @fig pr1-stream

   which pages.jsx replaces with <Figure name="pr1-stream" />.
   Each figure is a dependency-free, theme-aware SVG whose
   labels follow the site language (useL() from viz.jsx).

   LAYOUT RULE, learned the expensive way: keep in-SVG text to
   SHORT labels, and put every long bilingual sentence either in
   the `cap` (an HTML figcaption the browser sizes) or in ONE
   wrapped <FT> at the very bottom, below all other content.
   English wraps to roughly twice the lines of Chinese, so any
   long text sitting above other elements collides in one of the
   two languages.

   Load order: viz.jsx (defines useL) → figures*.jsx →
   pages.jsx. figures3.jsx holds the <Figure> component and
   the window exports.
   ========================================================= */

/* ---------------- shared primitives ---------------- */
const FIGN = {};                       // figure key -> component
const FMK = React.createContext("");   // per-figure arrow-marker id suffix

function FigFrame({ w = 660, h = 240, cap, idx, children }) {
  const L = useL();
  const lang = useLang();
  const gRef = React.useRef(null);
  const [vh, setVh] = React.useState(h);
  React.useLayoutEffect(() => {
    const g = gRef.current;
    if (!g || !g.getBBox) return;
    try {
      const bb = g.getBBox();
      setVh(Math.max(h, Math.ceil(bb.y + bb.height + 12)));
    } catch (e) { /* not laid out yet */ }
  });
  React.useEffect(() => { setVh(h); }, [h, lang]);
  const raw = React.useId();
  const uid = raw.replace(/[^a-zA-Z0-9]/g, "");
  return (
    <figure className="pr-fig">
      <svg className="pr-fig-svg" viewBox={`0 0 ${w} ${vh}`} width="100%"
        preserveAspectRatio="xMidYMid meet" role="img">
        <defs>
          {[["am", "var(--muted)"], ["aa", "var(--accent)"], ["ap", "var(--primary)"]].map(([k, c]) => (
            <marker key={k} id={`${k}${uid}`} viewBox="0 0 10 10" refX="9.2" refY="5"
              markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 Z" fill={c} />
            </marker>
          ))}
        </defs>
        <g ref={gRef}><FMK.Provider value={uid}>{children}</FMK.Provider></g>
      </svg>
      {cap ? (
        <figcaption>
          {idx ? <span className="fno">{L(`图 ${idx}`, `Fig. ${idx}`)}</span> : null}
          {cap}
        </figcaption>
      ) : null}
    </figure>
  );
}

// Advance width per glyph [latin, CJK] by text class.
const FW = { tn: [6.3, 10.5], tm: [6.9, 12.2], tk: [6.9, 13.1], ta: [6.9, 13.1], tp: [6.9, 13.1], t: [6.2, 12.7], ts: [5.6, 11.7], tt: [6.8, 13.8] };
const fwide = (ch) => /[⺀-鿿　-〿＀-｠]/.test(ch);
function fwrap(s, maxW, c) {
  const [aw, cw] = FW[c] || FW.tn;
  const wOf = (t) => Array.from(t).reduce((a, ch) => a + (fwide(ch) ? cw : aw), 0);
  const toks = [];
  let buf = "";
  for (const ch of s) {
    if (fwide(ch)) { if (buf) toks.push(buf); toks.push(ch); buf = ""; }
    else if (ch === " ") { toks.push(buf + ch); buf = ""; }
    else buf += ch;
  }
  if (buf) toks.push(buf);
  const lines = [];
  let cur = "", curW = 0;
  for (const t of toks) {
    const tw = wOf(t);
    if (curW + tw > maxW && cur.trim()) { lines.push(cur.replace(/\s+$/, "")); cur = ""; curW = 0; }
    cur += t; curW += tw;
  }
  if (cur.trim()) lines.push(cur.replace(/\s+$/, ""));
  return lines;
}

// Text. c = class (t / ts / tn / tm / tk / ta / tp / tt), a = anchor.
const FT = ({ x, y, c = "t", a = "start", w, children, ...r }) => {
  const flat = Array.isArray(children)
    ? (children.every((k) => typeof k === "string" || typeof k === "number") ? children.join("") : null)
    : (typeof children === "string" ? children : null);
  if (w && flat) {
    const lines = fwrap(flat, w, c);
    if (lines.length > 1) {
      return (
        <text x={x} y={y} textAnchor={a} className={c} {...r}>
          {lines.map((ln, i) => <tspan key={i} x={x} dy={i ? 14 : 0}>{ln}</tspan>)}
        </text>
      );
    }
  }
  return <text x={x} y={y} textAnchor={a} className={c} {...r}>{children}</text>;
};

// Labelled box. k = tone ("" | p | a | m | g); t = label, s = sub-label.
const FB = ({ x, y, w, h, k = "", t, s, tc = "t", r = 3 }) => {
  const cx = x + w / 2;
  const tl = typeof t === "string" ? fwrap(t, w - 12, tc) : (t !== undefined ? [t] : []);
  const sl = typeof s === "string" ? fwrap(s, w - 12, "tn") : (s !== undefined ? [s] : []);
  const total = tl.length * 14 + sl.length * 13;
  const header = sl.length === 0 && h >= 48;
  let cy = header ? y + 19 : y + h / 2 - total / 2 + 11;
  const rows = [];
  tl.forEach((ln, i) => { rows.push({ y: cy + i * 14, t: ln, c: tc }); });
  cy += tl.length * 14;
  sl.forEach((ln, i) => { rows.push({ y: cy + i * 13 - 1, t: ln, c: "tn" }); });
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={r} className={`bx ${k}`} />
      {rows.map((row, i) => (
        <text key={i} x={cx} y={row.y} textAnchor="middle" className={row.c}>{row.t}</text>
      ))}
    </g>
  );
};

const FA = ({ x1, y1, x2, y2, k = "", d }) => {
  const uid = React.useContext(FMK);
  const mk = k === "a" ? "aa" : k === "p" ? "ap" : "am";
  return <line x1={x1} y1={y1} x2={x2} y2={y2} className={`ln ${k} ${d ? "d" : ""}`}
    markerEnd={`url(#${mk}${uid})`} />;
};

const FAP = ({ d, k = "", dash }) => {
  const uid = React.useContext(FMK);
  const mk = k === "a" ? "aa" : k === "p" ? "ap" : "am";
  return <path d={d} className={`ln ${k} ${dash ? "d" : ""}`} markerEnd={`url(#${mk}${uid})`} />;
};

const FBars = ({ x, base, bw, gap, vals, hmax, k = "fp", labels, op }) => (
  <g>
    {vals.map((v, i) => {
      const bh = Math.max(1, v * hmax);
      const bx = x + i * (bw + gap);
      return (
        <g key={i}>
          <rect x={bx} y={base - bh} width={bw} height={bh} className={k}
            fillOpacity={op ? op(v, i) : 1} />
          {labels && <text x={bx + bw / 2} y={base + 13} textAnchor="middle" className="tn">{labels[i]}</text>}
        </g>
      );
    })}
  </g>
);

// A row of bytes drawn as boxes — the signature visual of this book.
const FBytes = ({ x, y, bytes, w = 26, h = 22, k = "", label, sub }) => (
  <g>
    {label && <FT x={x} y={y - 6} c="tn">{label}</FT>}
    {bytes.map((b, i) => (
      <g key={i}>
        <rect x={x + i * w} y={y} width={w - 2} height={h} rx="2" className={`bx ${typeof k === "function" ? k(i) : k}`} />
        <text x={x + i * w + (w - 2) / 2} y={y + h / 2 + 4} textAnchor="middle" className="tk">{b}</text>
      </g>
    ))}
    {sub && <FT x={x} y={y + h + 13} c="tn">{sub}</FT>}
  </g>
);

const fpath = (n, fx, fy) => Array.from({ length: n }, (_, i) => `${fx(i)},${fy(i)}`).join(" ");
const faxes = (x0, y0, w, h, xmax, ymax) => ({
  X: (v) => x0 + (v / xmax) * w,
  Y: (v) => y0 + h - (v / ymax) * h,
});

/* =========================================================
   FR1 · pr1 — the stream has no edges; four ways to draw them
   ========================================================= */
FIGN["pr1-stream"] = ({ idx }) => {
  const L = useL();
  const Y0 = 52, BW = 15;
  const msg = [4, 6, 5];                     // three messages, in bytes
  const chunks = [3, 8, 2, 2];               // how read() actually returns them
  let cx = 40;
  return (
    <FigFrame h={214} idx={idx}
      cap={L("上面是发送方眼里的三条消息,下面是接收方四次 read() 实际拿到的东西。两者没有任何对应关系——TCP 和串口都只保证字节的顺序,不保证边界。所以「粘包」不是 bug,是你没有成帧。",
        "Above: three messages as the sender sees them. Below: what four calls to read() actually returned. The two have no correspondence — TCP and a serial port preserve the order of bytes and nothing else. 'Sticky packets' is not a bug, it is the absence of framing.")}>
      <FT x={16} y={24} c="tt">{L("发送方的消息 vs 接收方的 read()", "messages as sent versus read() as returned")}</FT>

      <FT x={16} y={Y0 + 15} c="tm">{L("发送", "sent")}</FT>
      {msg.map((n, mi) => {
        const x = 70 + msg.slice(0, mi).reduce((s, k) => s + k, 0) * BW + mi * 10;
        return (
          <g key={mi}>
            <rect x={x} y={Y0} width={n * BW} height={22} rx="2" className={`bx ${mi === 1 ? "a" : "p"}`} />
            <text x={x + n * BW / 2} y={Y0 + 15} textAnchor="middle" className="tk">msg{mi + 1}</text>
          </g>
        );
      })}

      <FT x={16} y={Y0 + 75} c="tm">read()</FT>
      {chunks.map((n, ci) => {
        const x = 70 + chunks.slice(0, ci).reduce((s, k) => s + k, 0) * BW + ci * 10;
        return (
          <g key={ci}>
            <rect x={x} y={Y0 + 60} width={n * BW} height={22} rx="2" className="bx m" />
            <text x={x + n * BW / 2} y={Y0 + 75} textAnchor="middle" className="tn">{n} B</text>
          </g>
        );
      })}

      <FT x={70} y={Y0 + 108} c="ta">{L("第 2 次 read 里装着 msg1 的尾巴 + 整个 msg2 + msg3 的头", "read #2 holds the tail of msg1, all of msg2 and the head of msg3")}</FT>

      <line x1={40} x2={620} y1={Y0 + 122} y2={Y0 + 122} className="ln f" />
      <FT x={16} y={Y0 + 146} c="tm">{L("修好", "fix")}</FT>
      <FB x={70} y={Y0 + 130} w={160} h={30} k="p" t={L("长度前缀", "length prefix")} tc="tk" />
      <FB x={244} y={Y0 + 130} w={160} h={30} k="a" t={L("分隔符 + 转义", "delimiter + escape")} tc="tk" />
      <FB x={418} y={Y0 + 130} w={160} h={30} k="m" t={L("固定长度 / TLV", "fixed length / TLV")} tc="tk" />
    </FigFrame>
  );
};

FIGN["pr1-framings"] = ({ idx }) => {
  const L = useL();
  const rows = [
    { n: L("固定长度", "fixed"), ov: L("每帧浪费未用字节", "wastes every unused byte"), re: L("靠计数,错位后全错", "counts only — one lost byte breaks everything"), k: "m" },
    { n: L("分隔符", "delimiter"), ov: L("载荷含保留字节时翻倍", "doubles when the payload holds the marker"), re: L("最便宜:找下一个分隔符", "cheapest: hunt the next delimiter"), k: "a" },
    { n: L("长度前缀", "length"), ov: L("恒定 1–2 字节", "a constant 1–2 bytes"), re: L("坏长度会吞掉后面的帧", "a bad length eats what follows"), k: "p" },
    { n: "TLV", ov: L("恒定 2–4 字节", "a constant 2–4 bytes"), re: L("可跳过未知项(可扩展)", "unknown items skipped — extensible"), k: "" },
  ];
  return (
    <FigFrame h={228} idx={idx}
      cap={L("四种成帧方式的两个代价:开销(每帧多花多少字节)和重同步(出错之后要丢掉多少字节才能重新对齐)。长度前缀开销最小但重同步最贵,分隔符正好相反——工程上常见的组合是「分隔符 + 长度 + 校验」,三样都要一点。",
        "Two costs for each framing: overhead (extra bytes per frame) and resynchronisation (bytes discarded before the receiver locks on again after an error). The length prefix has the smallest overhead and the most expensive resync; the delimiter is the exact opposite — which is why production protocols often carry all three: a delimiter, a length and a check.")}>
      <FT x={16} y={24} c="tt">{L("开销 vs 重同步代价", "overhead versus the cost of resynchronising")}</FT>
      <FT x={40} y={54} c="tm">{L("方式", "framing")}</FT>
      <FT x={190} y={54} c="tm">{L("开销", "overhead")}</FT>
      <FT x={410} y={54} c="tm">{L("出错之后", "after an error")}</FT>
      <line x1={40} x2={620} y1={60} y2={60} className="ln f" />
      {rows.map((r, i) => {
        const y = 72 + i * 36;
        return (
          <g key={i}>
            <rect x={40} y={y} width={140} height={28} rx="3" className={`bx ${r.k}`} />
            <text x={110} y={y + 18} textAnchor="middle" className="tk">{r.n}</text>
            <FT x={190} y={y + 18} c="ts" w={200}>{r.ov}</FT>
            <FT x={410} y={y + 18} c="ts" w={210}>{r.re}</FT>
          </g>
        );
      })}
    </FigFrame>
  );
};

/* =========================================================
   FR2 · pr2 — byte order and struct padding
   ========================================================= */
FIGN["pr2-endian"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={228} idx={idx}
      cap={L("同一个 32 位整数 0x12345678,两种排列都是「对的」,取决于约定。危险之处在于最后一行:两端约定不一致时不会报错,只会安静地得到 2018915346——一个看起来完全像真实数据的数。",
        "The same 32-bit integer 0x12345678 laid out two ways, both correct, depending on the agreement. The danger is the last line: when the two ends disagree nothing raises an error, you simply get 2018915346 — a number that looks exactly like plausible data.")}>
      <FT x={16} y={24} c="tt">0x12345678 {L("在线上的两种样子", "on the wire, two ways")}</FT>

      <FBytes x={70} y={48} bytes={["12", "34", "56", "78"]} k="p"
        label={L("大端(网络字节序):高位在前", "big endian (network order): most significant first")} />
      <FT x={190} y={92} c="tn">{L("Modbus / IP / TLS / Protobuf 的 fixed32 之外的一切", "Modbus, IP, TLS — and everything except Protobuf's fixed32")}</FT>

      <FBytes x={70} y={112} bytes={["78", "56", "34", "12"]} k="a"
        label={L("小端:低位在前", "little endian: least significant first")} />
      <FT x={190} y={156} c="tn">{L("x86 / ARM 默认 / 大多数 MCU 的内存布局", "x86, ARM by default, and most MCU memory")}</FT>

      <line x1={40} x2={620} y1={172} y2={172} className="ln f" />
      <FT x={40} y={194} c="ta">{L("两端不一致时:0x12345678 被读成 2018915346,没有任何错误", "when the ends disagree: 0x12345678 is read as 2018915346, with no error at all")}</FT>
    </FigFrame>
  );
};

FIGN["pr2-padding"] = ({ idx }) => {
  const L = useL();
  const U = 42;
  const fields = [
    { n: "a", s: 1, k: "p" }, { n: "pad", s: 3, k: "m" }, { n: "b", s: 4, k: "a" },
    { n: "c", s: 2, k: "p" }, { n: "pad", s: 2, k: "m" },
  ];
  let x = 70;
  return (
    <FigFrame h={214} idx={idx}
      cap={L("上面是编译器在内存里排的结构体:为了让 4 字节的 b 对齐,插入了 3 字节填充,末尾再补 2 字节,sizeof 是 12 而不是 7。下面是应该发出去的样子——显式打包,没有填充。把结构体指针直接指到收到的缓冲区上,在 x86 上侥幸能跑,在 Cortex-M0 上直接 HardFault。",
        "Above: how the compiler lays the struct out in memory — three bytes of padding so the four-byte b is aligned, two more at the end, and sizeof is 12 rather than 7. Below: what should actually go on the wire, packed explicitly with no padding. Casting a struct pointer onto a received buffer gets away with it on x86 and raises a HardFault on a Cortex-M0.")}>
      <FT x={16} y={24} c="tt">struct {"{"} uint8 a; uint32 b; uint16 c; {"}"}</FT>

      <FT x={16} y={64} c="tm">{L("内存", "memory")}</FT>
      {fields.map((f, i) => {
        const w = f.s * U / 2;
        const el = <g key={i}>
          <rect x={x} y={50} width={w - 2} height={26} rx="2" className={`bx ${f.k}`} />
          <text x={x + (w - 2) / 2} y={67} textAnchor="middle" className={f.n === "pad" ? "tn" : "tk"}>{f.n}</text>
          <text x={x + (w - 2) / 2} y={90} textAnchor="middle" className="tn">{f.s}</text>
        </g>;
        x += w;
        return el;
      })}
      <FT x={x + 12} y={67} c="ta">sizeof = 12</FT>

      <FT x={16} y={132} c="tm">{L("线上", "wire")}</FT>
      <FBytes x={70} y={118} bytes={["a", "b3", "b2", "b1", "b0", "c1", "c0"]} k="p" />
      <FT x={272} y={135} c="tp">{L("7 字节,顺序写进规范", "7 bytes, written into the spec")}</FT>

      <FT x={40} y={178} c="ts" w={580}>{L("规则:每个字段用显式的 put_u32_be() / struct.pack() / ByteBuffer 写,永远不要 memcpy 一个 struct 到线上。",
        "The rule: write every field with an explicit put_u32_be(), struct.pack() or ByteBuffer, and never memcpy a struct onto the wire.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   FR3 · pr3 — what each check can and cannot see
   ========================================================= */
FIGN["pr3-burst"] = ({ idx }) => {
  const L = useL();
  const cols = [L("1 位翻转", "1 bit"), L("2 位翻转", "2 bits"), L("交换字节", "swap bytes"), L("突发 ≤16 位", "burst ≤16"), L("突发 >16 位", "burst >16")];
  const rows = [
    { n: L("奇偶位", "parity"), v: [1, 0, 0, 0, 0] },
    { n: L("算术校验和", "sum-8"), v: [1, 1, 0, 1, 1] },
    { n: "Fletcher-16", v: [1, 1, 1, 1, 1] },
    { n: "CRC-16", v: [1, 1, 1, 2, 1] },
  ];
  return (
    <FigFrame h={244} idx={idx}
      cap={L("● = 抓得住,◐ = 有保证地全部抓住(确定性),空 = 这一整类错误对它透明。注意「交换字节」那一列:算术校验和漏检率 100%,因为交换不改变和。而 CRC-16 对不超过 16 位的突发有确定性保证,这才是它与校验和的本质差别——不是概率上更好,是对一整类错误有保证。",
        "● = usually caught, ◐ = guaranteed to be caught (deterministic), blank = the whole class is invisible. Look at the swap column: an arithmetic checksum misses 100% of it, because swapping does not change a sum. And CRC-16 guarantees detection of any burst up to 16 bits — the real difference from a checksum is not better odds, it is a guarantee over a whole class of errors.")}>
      <FT x={16} y={24} c="tt">{L("哪一类错误能被看见", "which errors can be seen")}</FT>
      {cols.map((c, i) => (
        <FT key={i} x={200 + i * 90} y={54} c="tn" a="middle" w={84}>{c}</FT>
      ))}
      <line x1={40} x2={620} y1={62} y2={62} className="ln f" />
      {rows.map((r, ri) => {
        const y = 78 + ri * 34;
        return (
          <g key={ri}>
            <FT x={40} y={y + 14} c="tk">{r.n}</FT>
            {r.v.map((v, ci) => (
              <g key={ci}>
                <circle cx={200 + ci * 90} cy={y + 9} r={v ? 8 : 6}
                  className={v === 2 ? "fa" : v === 1 ? "fp" : "fm"}
                  fillOpacity={v ? 1 : 0.25} />
                {v === 2 && <text x={200 + ci * 90} y={y + 13} textAnchor="middle" className="tn" fill="var(--bg)">✓</text>}
              </g>
            ))}
          </g>
        );
      })}
      <FT x={40} y={224} c="ts" w={580}>{L("现场经验:「CRC 一直不对」十次里有八次是参数不一致(多项式、初值、是否反射、异或输出),不是实现写错。",
        "Field experience: eight times out of ten, 'the CRC never matches' is a parameter mismatch — polynomial, initial value, reflection, final XOR — rather than a broken implementation.")}</FT>
    </FigFrame>
  );
};

FIGN["pr3-crcdiv"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={216} idx={idx}
      cap={L("CRC 就是一个移位寄存器:每进来一位,寄存器左移,若移出的是 1 就异或多项式。这个结构解释了它的能力——每一位都参与了后续所有位的运算,所以位置变化(交换、错位)一定改变结果;而多项式的位宽正是「突发错误可被确定性检测」的上限。",
        "A CRC is a shift register: each incoming bit shifts it, and when a 1 shifts out the polynomial is XORed in. That structure explains its power — every bit participates in the arithmetic of every bit after it, so any change of position (a swap, a shift) must change the result. And the polynomial's width is exactly the ceiling on bursts that are deterministically detected.")}>
      <FT x={16} y={24} c="tt">{L("CRC-16 的移位寄存器", "the CRC-16 shift register")}</FT>
      {Array.from({ length: 16 }, (_, i) => (
        <g key={i}>
          <rect x={70 + i * 30} y={60} width={28} height={26} rx="2" className={`bx ${i === 0 || i === 5 || i === 12 ? "a" : ""}`} />
          <text x={84 + i * 30} y={77} textAnchor="middle" className="tn">{15 - i}</text>
        </g>
      ))}
      <FA x1={40} y1={73} x2={66} y2={73} k="p" />
      <FT x={40} y={54} c="tp">{L("数据位", "data bit")}</FT>
      <FA x1={550} y1={73} x2={594} y2={73} />
      <FT x={556} y={54} c="tm">{L("移出", "out")}</FT>
      <FAP d="M600,73 L616,73 L616,116 L84,116 L84,92" k="a" />
      <FT x={300} y={132} c="ta" a="middle">{L("移出为 1 → 异或多项式 0xA001 的抽头位", "shifted-out 1 → XOR the taps of polynomial 0xA001")}</FT>
      <FT x={40} y={166} c="ts" w={580}>{L("Modbus 用 0xA001(反射的 0x8005)、初值 0xFFFF、无异或输出;CCITT 用 0x1021、不反射。同一帧在两者下的结果完全不同。",
        "Modbus uses 0xA001 (the reflected 0x8005) with an initial value of 0xFFFF and no final XOR; CCITT uses 0x1021 unreflected. The same frame produces entirely different values under the two.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   SR1 · pr4 — UART timing
   ========================================================= */
FIGN["pr4-uart"] = ({ idx }) => {
  const L = useL();
  const bits = [0, 1, 0, 0, 0, 0, 0, 1, 0, 1];   // start, 0x41 LSB first, stop
  const names = [L("起始", "start"), "D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7", L("停止", "stop")];
  const X0 = 70, BW = 52, HI = 62, LO = 104;
  const pts = [];
  pts.push([X0 - 30, HI], [X0, HI]);
  bits.forEach((b, i) => { const y = b ? HI : LO; pts.push([X0 + i * BW, y], [X0 + (i + 1) * BW, y]); });
  pts.push([X0 + bits.length * BW, HI], [X0 + bits.length * BW + 24, HI]);
  return (
    <FigFrame h={214} idx={idx}
      cap={L("一个字节(0x41 = 'A')在 UART 上的完整波形。两端没有共享时钟,唯一的对齐发生在起始位的下降沿;之后接收方按约定的波特率在每一位的中点采样(下方的点)。数据位是低位在先,这与网络字节序相反,是初学者第一个反直觉的地方。",
        "One byte (0x41, 'A') on a UART. The two ends share no clock and align exactly once, on the falling edge of the start bit; after that the receiver samples the middle of each bit at the agreed rate (the dots below). Data bits go least significant first — the opposite of network byte order, and the first counter-intuitive fact a beginner meets.")}>
      <FT x={16} y={24} c="tt">0x41 = 'A' {L("在 9600 8N1 上", "at 9600 8N1")}</FT>
      <line x1={X0 - 30} x2={X0 + bits.length * BW + 24} y1={LO + 1} y2={LO + 1} className="grid" />
      <polyline points={pts.map((p) => p.join(",")).join(" ")} className="cv" />
      {bits.map((b, i) => (
        <g key={i}>
          <line x1={X0 + i * BW} x2={X0 + i * BW} y1={HI - 10} y2={LO + 24} className="ln f d" />
          <circle cx={X0 + i * BW + BW / 2} cy={b ? HI : LO} r="3.5" className="fa" />
          <FT x={X0 + i * BW + BW / 2} y={LO + 38} c="tn" a="middle">{names[i]}</FT>
          <FT x={X0 + i * BW + BW / 2} y={LO + 52} c="tk" a="middle">{b}</FT>
        </g>
      ))}
      <FT x={16} y={HI + 5} c="tm">1</FT>
      <FT x={16} y={LO + 5} c="tm">0</FT>
      <FT x={X0 + bits.length * BW + 30} y={HI + 5} c="tn">{L("空闲", "idle")}</FT>
      <FT x={40} y={LO + 76} c="ts" w={580}>{L("采样点在位中央(●)。9600 波特下一位是 104 µs,一帧 10 位约 1.04 ms,即每秒最多 960 字节。",
        "Sampling happens mid-bit (●). At 9600 baud one bit is 104 µs and a ten-bit frame is about 1.04 ms — at most 960 bytes per second.")}</FT>
    </FigFrame>
  );
};

FIGN["pr4-tolerance"] = ({ idx }) => {
  const L = useL();
  const { X, Y } = faxes(80, 56, 480, 110, 10, 0.7);
  const series = [1, 2, 3, 5].map((e) => ({ e, pts: Array.from({ length: 11 }, (_, i) => (i + 0.5) * e / 100) }));
  return (
    <FigFrame h={232} idx={idx}
      cap={L("累计采样偏差随位序号线性增长:两端波特率差 x%,到第 n 位就偏了 n·x% 个位宽。半个位宽(0.5)是失败边界,所以能容忍的最大误差约为 ±5%,而工程上要求 ±2% 以内以留余量。加校验位或第二个停止位会让帧更长,于是容差更小——这就是「更安全的配置」需要付的隐性代价。",
        "Sampling drift accumulates linearly with the bit index: an x% baud mismatch is n·x% of a bit width by bit n. Half a bit (0.5) is the failure boundary, so the ceiling is about ±5% and engineering practice demands ±2% for margin. Adding parity or a second stop bit lengthens the frame and therefore shrinks the tolerance — the hidden price of a 'safer' configuration.")}>
      <FT x={16} y={24} c="tt">{L("累计偏差 vs 位序号", "accumulated drift versus bit index")}</FT>
      <line x1={X(0)} y1={Y(0)} x2={X(10)} y2={Y(0)} className="axis" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(0.7)} className="axis" />
      <line x1={X(0)} y1={Y(0.5)} x2={X(10)} y2={Y(0.5)} className="cv m" />
      <FT x={X(10) + 6} y={Y(0.5) + 4} c="ta">0.5</FT>
      <FT x={X(10) + 6} y={Y(0.5) + 18} c="tn">{L("采错", "wrong bit")}</FT>
      {series.map((s, i) => (
        <g key={i}>
          <polyline className={`cv ${s.e >= 5 ? "a" : ""}`} points={fpath(11, (k) => X(k), (k) => Y(Math.min(0.7, s.pts[k])))} />
          <FT x={X(10) - 4} y={Y(Math.min(0.66, s.pts[10])) - 5} c={s.e >= 5 ? "ta" : "tp"} a="end">{s.e}%</FT>
        </g>
      ))}
      <FT x={X(0)} y={Y(0) + 18} c="tn">{L("起始位", "start")}</FT>
      <FT x={X(9)} y={Y(0) + 18} c="tn" a="middle">{L("停止位", "stop")}</FT>
      <FT x={40} y={Y(0) + 44} c="ts" w={580}>{L("5% 的误差在第 9 位越线;2% 一直安全。这也是为什么错误总是从帧的末尾开始出现,而不是均匀分布。",
        "A 5% mismatch crosses the line at bit 9; 2% stays safe throughout. It is also why errors always begin at the end of a frame rather than appearing uniformly.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   SR2 · pr5 — differential signalling and the DE pin
   ========================================================= */
FIGN["pr5-diff"] = ({ idx }) => {
  const L = useL();
  const X0 = 90, W = 200;
  const wave = (amp, off, phase, n = 40) =>
    fpath(n, (i) => X0 + (i / (n - 1)) * W, (i) => off - amp * Math.sin(i / 3 + phase) - (i % 8 < 4 ? 8 : -8));
  return (
    <FigFrame h={236} idx={idx}
      cap={L("噪声耦合进双绞线时,两根线上出现的是同一个干扰(共模)。接收器只看 A 与 B 的差值,于是共模部分在相减中消失——这就是 RS-485 能在电机噪声里跑一千二百米的全部原因。代价是:必须是一对线、必须有终端电阻抑制反射、必须有偏置电阻定义空闲电平。",
        "Noise coupling into a twisted pair appears identically on both wires — that is the common mode. The receiver looks only at the difference between A and B, so the common part cancels in the subtraction. That is the entire reason RS-485 runs 1200 metres through motor noise. The price: it must be a pair, it needs termination to kill reflections, and it needs bias to define the idle level.")}>
      <FT x={16} y={24} c="tt">{L("共模噪声在相减中消失", "common-mode noise cancels in the subtraction")}</FT>
      <FT x={16} y={70} c="tp">A</FT>
      <polyline className="cv" points={wave(9, 70, 0)} />
      <FT x={16} y={124} c="tp">B</FT>
      <polyline className="cv" points={wave(9, 124, Math.PI)} />
      <FT x={X0 + W + 14} y={70} c="tn">{L("信号 + 噪声", "signal + noise")}</FT>
      <FT x={X0 + W + 14} y={124} c="tn">{L("反相信号 + 同一个噪声", "inverted signal + the same noise")}</FT>

      <FA x1={X0 + W + 120} y1={97} x2={X0 + W + 150} y2={97} k="a" />
      <FT x={X0 + W + 100} y={90} c="ta" a="middle">A − B</FT>
      <FB x={X0 + W + 156} y={78} w={80} h={38} k="a" t={L("干净", "clean")} tc="tk" />

      <line x1={40} x2={620} y1={168} y2={168} className="ln f" />
      <FT x={40} y={190} c="ts" w={580}>{L("三个必须做对的电气细节:总线是一条链不是星形;两端各一个 120Ω 终端电阻;空闲时用偏置电阻把差值拉到确定的正电平,否则噪声会被当成起始位。",
        "Three electrical details that must be right: the bus is a daisy chain and never a star; one 120 Ω terminator at each end; and bias resistors holding the idle difference at a definite positive level, or noise gets read as a start bit.")}</FT>
    </FigFrame>
  );
};

FIGN["pr5-turnaround"] = ({ idx }) => {
  const L = useL();
  const rows = [
    { l: L("太早", "too early"), de: 0.72, k: "a", note: L("砍掉自己发的最后一位", "truncates your own last bit") },
    { l: L("正确", "correct"), de: 1.0, k: "p", note: L("最后一位出去之后 1–2 个位时间", "1–2 bit times after the last bit leaves") },
    { l: L("太晚", "too late"), de: 1.62, k: "m", note: L("与从站的应答撞车", "collides with the slave's reply") },
  ];
  const X0 = 110, W = 300;
  return (
    <FigFrame h={244} idx={idx}
      cap={L("半双工的全部难点就是这一张图。DE 拉低得太早,自己发出去的最后一个字节被砍掉,对端看到 CRC 错误;太晚,从站已经开始应答,两个驱动器同时驱动总线。tcdrain() 只保证内核缓冲空了,不保证 UART 移位寄存器空了——这就是为什么应该用内核的 RS485 支持,由驱动精确控制这个时刻。",
        "This picture is the entire difficulty of half duplex. Release DE too early and your own last byte is truncated, so the far end reports a CRC error; too late and the slave has already begun replying, with two drivers fighting for the bus. tcdrain() empties the kernel buffer, not the UART shift register — which is why the kernel's RS-485 support, where the driver times this exactly, is the right answer.")}>
      <FT x={16} y={24} c="tt">{L("DE 引脚翻转的三种时刻", "three moments to release the DE pin")}</FT>
      {rows.map((r, i) => {
        const y = 56 + i * 56;
        return (
          <g key={i}>
            <FT x={16} y={y + 18} c="tk">{r.l}</FT>
            <rect x={X0} y={y} width={W * 0.62} height={24} rx="2" className="bx p" />
            <text x={X0 + W * 0.31} y={y + 16} textAnchor="middle" className="tk">{L("发送 8 个字节", "transmitting 8 bytes")}</text>
            <line x1={X0 + W * r.de} x2={X0 + W * r.de} y1={y - 8} y2={y + 34} className={`ln ${r.k === "p" ? "p" : "a"}`} />
            <FT x={X0 + W * r.de + 5} y={y - 10} c={r.k === "p" ? "tp" : "ta"}>DE ↓</FT>
            <rect x={X0 + W * 1.28} y={y} width={W * 0.5} height={24} rx="2" className="bx m" />
            <text x={X0 + W * 1.53} y={y + 16} textAnchor="middle" className="tn">{L("从站应答", "slave replies")}</text>
            <FT x={X0} y={y + 42} c="tn">{r.note}</FT>
          </g>
        );
      })}
      <FT x={40} y={230} c="ts" w={580}>{L("经验值:在最后一位结束后再等 1 到 2 个位时间;9600 波特下是 100–200 µs,115200 下只有 9–17 µs,而一次经过内核的 GPIO 翻转可能就要几十微秒。",
        "Rule of thumb: wait one to two bit times after the final bit — 100–200 µs at 9600 baud, but only 9–17 µs at 115200, while a single GPIO toggle through the kernel can take tens of microseconds.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   SR3 · pr6 — the three board-level buses
   ========================================================= */
FIGN["pr6-buses"] = ({ idx }) => {
  const L = useL();
  const buses = [
    { n: "I²C", wires: ["SCL", "SDA"], k: "p", d: L("2 线 · 地址寻址 · 有 ACK · ≤400 kHz 常见", "2 wires · addressed · acknowledged · 400 kHz typical") },
    { n: "SPI", wires: ["SCK", "MOSI", "MISO", "CS×n"], k: "a", d: L("4+ 线 · 片选寻址 · 无 ACK · 数十 MHz", "4+ wires · selected by CS · no ACK · tens of MHz") },
    { n: "1-Wire", wires: ["DQ"], k: "m", d: L("1 线(可寄生供电)· 时隙编码 · 约 16 kbps", "1 wire (parasitic power) · time-slot coded · ~16 kbps") },
  ];
  return (
    <FigFrame h={250} idx={idx}
      cap={L("三种板内总线的取舍就是「引脚 × 速度 × 设备数」的三角。I²C 用两根线挂很多设备,速度受上拉电阻与总线电容限制;SPI 用引脚换速度,但每多一个从设备就多一根片选线,而且没有应答——从设备是死是活主设备一无所知;1-Wire 用一根线换到极低成本,代价是慢。",
        "The trade among board buses is pins against speed against device count. I²C carries many devices on two wires, with speed limited by the pull-ups and the bus capacitance. SPI spends pins to buy speed but needs one more select line per slave and has no acknowledgement at all, so the master cannot distinguish a working slave from a dead one. 1-Wire spends a single wire for very low cost, and pays in speed.")}>
      <FT x={16} y={24} c="tt">{L("引脚 × 速度 × 设备数", "pins × speed × device count")}</FT>
      {buses.map((b, i) => {
        const y = 50 + i * 62;
        return (
          <g key={i}>
            <FB x={40} y={y} w={90} h={44} k={b.k} t={b.n} tc="tk" />
            {b.wires.map((w, wi) => (
              <g key={wi}>
                <line x1={136} x2={330} y1={y + 10 + wi * 9} y2={y + 10 + wi * 9} className={`ln ${b.k === "p" ? "p" : b.k === "a" ? "a" : ""}`} />
                <FT x={336} y={y + 14 + wi * 9} c="tn">{w}</FT>
              </g>
            ))}
            <FT x={396} y={y + 26} c="ts" w={230}>{b.d}</FT>
          </g>
        );
      })}
      <FT x={40} y={236} c="ts" w={580}>{L("三者都不是为出板设计的:距离超过几十厘米就该换 RS-485 或以太网,而不是「给 I²C 加个缓冲器试试」。",
        "None of the three was designed to leave the board: past a few tens of centimetres the answer is RS-485 or Ethernet, not 'let us try a buffer on the I²C'.")}</FT>
    </FigFrame>
  );
};

FIGN["pr6-i2c"] = ({ idx }) => {
  const L = useL();
  const steps = [
    { l: "S", d: L("起始", "start"), k: "a", w: 34 },
    { l: "0x48 W", d: L("地址+写", "address + W"), k: "p", w: 78 },
    { l: "A", d: "ACK", k: "", w: 30 },
    { l: "0x00", d: L("寄存器", "register"), k: "p", w: 58 },
    { l: "A", d: "ACK", k: "", w: 30 },
    { l: "Sr", d: L("重复起始", "repeated start"), k: "a", w: 40 },
    { l: "0x48 R", d: L("地址+读", "address + R"), k: "p", w: 78 },
    { l: "A", d: "ACK", k: "", w: 30 },
    { l: "hi", d: L("数据", "data"), k: "m", w: 44 },
    { l: "A", d: "ACK", k: "", w: 30 },
    { l: "lo", d: L("数据", "data"), k: "m", w: 44 },
    { l: "N", d: "NACK", k: "a", w: 30 },
    { l: "P", d: L("停止", "stop"), k: "a", w: 30 },
  ];
  let x = 40;
  return (
    <FigFrame h={202} idx={idx}
      cap={L("几乎所有 I²C 器件都用这个模式读寄存器:写入寄存器指针,发一个重复起始(而不是停止),再读数据。用重复起始的原因是它不释放总线——中间放一个 STOP,另一个主设备就可能插进来把指针改掉。最后一个字节由主设备回 NACK,告诉从设备「不用再给了」。",
        "Nearly every I²C device is read this way: write the register pointer, issue a repeated start rather than a stop, then read. The repeated start matters because it never releases the bus — put a STOP in the middle and another master may slip in and move the pointer. The master NACKs the final byte to tell the slave to stop sending.")}>
      <FT x={16} y={24} c="tt">{L("一次典型的 I²C 寄存器读", "one typical I²C register read")}</FT>
      {steps.map((s, i) => {
        const el = (
          <g key={i}>
            <rect x={x} y={56} width={s.w - 3} height={30} rx="2" className={`bx ${s.k}`} />
            <text x={x + (s.w - 3) / 2} y={76} textAnchor="middle" className="tk">{s.l}</text>
            <FT x={x + (s.w - 3) / 2} y={100} c="tn" a="middle" w={s.w + 16}>{s.d}</FT>
          </g>
        );
        x += s.w + 3;
        return el;
      })}
      <FT x={40} y={140} c="ts" w={580}>{L("每个字节后面那一位 ACK 是 I²C 与 SPI 的关键差别:从设备不在或没准备好,主设备立刻知道。SPI 没有这个位,读到的全 0 或全 1 常常是合法数据,所以必须自己读一个已知常量的 ID 寄存器来验证。",
        "The ACK bit after every byte is the crucial difference from SPI: if the slave is absent or not ready, the master learns immediately. SPI has no such bit, and its all-zeros or all-ones reads are frequently valid values — so you must verify by reading an ID register with a known constant.")}</FT>
      <FT x={40} y={182} c="ta" w={580}>{L("地址冲突:同型号器件通常只有一两个可选地址,第三个必须上多路复用器(TCA9548A)。",
        "Address collisions: identical parts usually offer one or two selectable addresses, and the third needs a multiplexer such as a TCA9548A.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   FB1 · pr7 — a Modbus RTU frame, and the four tables
   ========================================================= */
FIGN["pr7-frame"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={240} idx={idx}
      cap={L("一帧 Modbus RTU 请求,八个字节。注意两个细节:CRC 是低字节在前(而报文里其他所有多字节量都是大端),以及帧的边界不是靠字符定义的,而是靠总线静默 3.5 个字符时间——9600 波特下约 4 ms。后者是把 Modbus 主站放到带操作系统的机器上时唯一真正的难点。",
        "One Modbus RTU request: eight bytes. Two details matter. The CRC goes low byte first, while every other multi-byte value in the frame is big endian. And the frame boundary is defined not by any character but by 3.5 character-times of silence on the bus — about 4 ms at 9600 baud. That second detail is the only real difficulty in running a Modbus master on a machine with an operating system.")}>
      <FT x={16} y={24} c="tt">{L("读 3 个保持寄存器,从地址 107 开始", "read 3 holding registers starting at address 107")}</FT>
      <FBytes x={60} y={56} w={64} h={30} bytes={["01", "03", "00 6B", "00 03", "76 87"]}
        k={(i) => ["p", "a", "", "", "p"][i]} />
      {[L("从站", "slave"), L("功能码", "function"), L("起始地址", "start addr"), L("数量", "quantity"), "CRC16"].map((n, i) => (
        <FT key={i} x={60 + i * 64 + 31} y={104} c="tn" a="middle" w={70}>{n}</FT>
      ))}
      <FT x={60} y={140} c="ta">{L("↑ 低字节在前", "↑ low byte first")}</FT>
      <FT x={400} y={140} c="tp">{L("手册上的 40108 = 报文里的 107", "40108 in the manual = 107 on the wire")}</FT>

      <line x1={40} x2={620} y1={158} y2={158} className="ln f" />
      <rect x={60} y={174} width={120} height={22} rx="2" className="bx m" />
      <text x={120} y={189} textAnchor="middle" className="tn">{L("静默 3.5 字符", "3.5 chars silent")}</text>
      <rect x={188} y={174} width={150} height={22} rx="2" className="bx p" />
      <text x={263} y={189} textAnchor="middle" className="tk">{L("请求 8 字节", "request, 8 B")}</text>
      <rect x={346} y={174} width={90} height={22} rx="2" className="bx m" />
      <text x={391} y={189} textAnchor="middle" className="tn">{L("从站处理", "turnaround")}</text>
      <rect x={444} y={174} width={150} height={22} rx="2" className="bx a" />
      <text x={519} y={189} textAnchor="middle" className="tk">{L("响应 11 字节", "response, 11 B")}</text>
      <FT x={60} y={218} c="ts" w={560}>{L("在 9600 波特下,这一整轮约 27 ms;一百台设备就是 2.7 秒一轮,而上位机上写着「实时」。",
        "At 9600 baud the whole exchange is about 27 ms — one hundred devices is 2.7 seconds per round, under a dashboard labelled 'real time'.")}</FT>
    </FigFrame>
  );
};

FIGN["pr7-tables"] = ({ idx }) => {
  const L = useL();
  const tables = [
    { n: L("线圈", "coils"), t: "0x", w: L("1 位 · 读写", "1 bit · read/write"), fc: "01 / 05 / 15", num: "1…9999" },
    { n: L("离散输入", "discrete inputs"), t: "1x", w: L("1 位 · 只读", "1 bit · read only"), fc: "02", num: "10001…" },
    { n: L("输入寄存器", "input registers"), t: "3x", w: L("16 位 · 只读", "16 bit · read only"), fc: "04", num: "30001…" },
    { n: L("保持寄存器", "holding registers"), t: "4x", w: L("16 位 · 读写", "16 bit · read/write"), fc: "03 / 06 / 16", num: "40001…" },
  ];
  return (
    <FigFrame h={248} idx={idx}
      cap={L("Modbus 的全部数据模型:四张表,两种宽度,读写各半。最常见的错误来自最后一列——手册上的 40108 是「4x 编号」,报文里的地址是 107(减 1,并去掉表前缀)。差一个寄存器读到的往往是另一个物理量,而且看起来完全合理。",
        "The whole Modbus data model: four tables, two widths, half of them writable. The most common mistake comes from the last column — 40108 in a manual is 4x numbering, while the address on the wire is 107 (subtract one and drop the table prefix). Being one register out usually lands on another physical quantity that looks perfectly plausible.")}>
      <FT x={16} y={24} c="tt">{L("四张表与地址编号", "four tables and their numbering")}</FT>
      <FT x={60} y={54} c="tm">{L("表", "table")}</FT>
      <FT x={230} y={54} c="tm">{L("宽度 / 权限", "width / access")}</FT>
      <FT x={400} y={54} c="tm">{L("功能码", "function codes")}</FT>
      <FT x={520} y={54} c="tm">{L("手册编号", "manual numbering")}</FT>
      <line x1={40} x2={620} y1={60} y2={60} className="ln f" />
      {tables.map((t, i) => {
        const y = 74 + i * 40;
        return (
          <g key={i}>
            <rect x={40} y={y} width={26} height={26} rx="2" className={`bx ${i === 3 ? "a" : "p"}`} />
            <text x={53} y={y + 17} textAnchor="middle" className="tk">{t.t}</text>
            <FT x={76} y={y + 17} c="t" w={150}>{t.n}</FT>
            <FT x={230} y={y + 17} c="ts" w={160}>{t.w}</FT>
            <FT x={400} y={y + 17} c="tm">{t.fc}</FT>
            <FT x={520} y={y + 17} c="tn">{t.num}</FT>
          </g>
        );
      })}
      <FT x={40} y={238} c="ta" w={580}>{L("线上地址 = 手册编号 − 表基址 − 1。40108 → 107。这一条值得贴在显示器上。",
        "Wire address = manual number − table base − 1. So 40108 → 107. Worth taping to the monitor.")}</FT>
    </FigFrame>
  );
};

/* =========================================================
   FB2 · pr8 — RTU vs TCP, and where the scan time goes
   ========================================================= */
FIGN["pr8-mbap"] = ({ idx }) => {
  const L = useL();
  return (
    <FigFrame h={218} idx={idx}
      cap={L("同一个 PDU,两种封装。TCP 去掉了 CRC(TCP 自己保证完整性),换上七字节的 MBAP 头,其中事务 ID 是你唯一能用来把响应对上请求的东西——在有并发或者网关排队时必须校验它,否则会把 A 设备的数据记到 B 设备名下。",
        "The same PDU in two envelopes. TCP drops the CRC — TCP already guarantees integrity — and prefixes a seven-byte MBAP header, whose transaction id is the only way to match a response to its request. Verify it whenever there is concurrency or a queueing gateway, or device A's data ends up filed under device B.")}>
      <FT x={16} y={24} c="tt">Modbus RTU vs Modbus TCP</FT>
      <FT x={16} y={72} c="tm">RTU</FT>
      <FBytes x={70} y={56} w={72} h={30} bytes={[L("地址", "addr"), "PDU", "CRC16"]} k={(i) => ["p", "", "a"][i]} />
      <FT x={70} y={104} c="tn">{L("边界靠 3.5 字符静默", "delimited by 3.5 characters of silence")}</FT>

      <FT x={16} y={152} c="tm">TCP</FT>
      <FBytes x={70} y={136} w={66} h={30} bytes={[L("事务", "txn"), L("协议", "proto"), L("长度", "len"), L("单元", "unit"), "PDU"]}
        k={(i) => ["a", "m", "m", "p", ""][i]} />
      <FT x={70} y={184} c="tn">{L("边界靠长度字段;没有 CRC", "delimited by the length field; no CRC")}</FT>
      <FT x={70} y={200} c="ta">{L("事务 ID:必须校验,否则响应会张冠李戴", "transaction id: verify it, or replies get attributed to the wrong request")}</FT>
    </FigFrame>
  );
};

FIGN["pr8-budget"] = ({ idx }) => {
  const L = useL();
  const scattered = [{ n: L("请求头", "request"), v: 0.18, k: "fp" }, { n: L("响应", "response"), v: 0.34, k: "fa" },
  { n: L("处理", "turnaround"), v: 0.22, k: "fm" }, { n: L("静默", "silence"), v: 0.26, k: "fm" }];
  const merged = [{ n: L("请求头", "request"), v: 0.06, k: "fp" }, { n: L("响应", "response"), v: 0.30, k: "fa" },
  { n: L("处理", "turnaround"), v: 0.07, k: "fm" }, { n: L("静默", "silence"), v: 0.09, k: "fm" }];
  const bar = (rows, y, label) => {
    let x = 130;
    return (
      <g>
        <FT x={16} y={y + 18} c="tk">{label}</FT>
        {rows.map((r, i) => {
          const w = r.v * 460;
          const el = (
            <g key={i}>
              <rect x={x} y={y} width={w - 2} height={28} className={r.k} fillOpacity={r.k === "fm" ? 0.4 : 0.85} />
              {w > 54 && <text x={x + w / 2} y={y + 18} textAnchor="middle" className="tn">{r.n}</text>}
            </g>
          );
          x += w;
          return el;
        })}
        <FT x={x + 8} y={y + 18} c="tm">{Math.round(rows.reduce((s, r) => s + r.v, 0) * 100)}%</FT>
      </g>
    );
  };
  return (
    <FigFrame h={214} idx={idx}
      cap={L("同样读 40 个寄存器,分成 3 段读 vs 合并成 1 次连续块读。差别不在数据本身——数据量一模一样——而在每次事务的固定成本:请求头、从站处理时间、3.5 字符静默,这三样是按「次」付费的。把寄存器地图设计成连续的,就是在直接买扫描速度。",
        "The same forty registers, read as three scattered blocks versus one contiguous block. The difference is not the data — that is identical — it is the fixed cost of a transaction: the request header, the slave's turnaround and the 3.5 characters of silence, all charged per transaction rather than per register. Designing a contiguous register map buys scan speed directly.")}>
      <FT x={16} y={24} c="tt">{L("一轮扫描的时间去哪了", "where one scan cycle goes")}</FT>
      {bar(scattered, 52, L("分段读", "scattered"))}
      {bar(merged, 108, L("块读", "block read"))}
      <FT x={40} y={176} c="ts" w={580}>{L("在 9600 波特、100 台设备的现场,这个差别常常是 11 秒与 4 秒的差别,而它不需要换硬件、不需要提速率,只需要改寄存器地图。",
        "On a site with a hundred devices at 9600 baud this is routinely the difference between eleven seconds and four — with no new hardware and no higher baud rate, only a different register map.")}</FT>
    </FigFrame>
  );
};
