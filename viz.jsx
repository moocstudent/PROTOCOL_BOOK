/* =========================================================
   viz.jsx — interactive benches ("报文台") for W1–W2 (pr1–pr6)
   ---------------------------------------------------------
   Dependency-free. Each chapter sets `viz: "<name>"` in
   data.jsx; the chapter page renders <Viz name={...} />.
   Every bench computes its numbers live — real CRCs, real
   sampling instants, real byte counts. No canned figures.
   W3–W5 live in viz2.jsx, W6–W8 + the registry + <Viz> live
   in viz3.jsx; index.html loads all three in that order.
   ========================================================= */

/* ---------------- shared helpers ---------------- */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const nf = (n, d = 2) => {
  if (!isFinite(n)) return "∞";
  const r = Math.abs(n) >= 1000 ? Math.round(n) : Math.round(n * 10 ** d) / 10 ** d;
  return r.toLocaleString("en-US", { maximumFractionDigits: d });
};
const pct = (x) => `${Math.round(x * 100)}%`;
const pct1 = (x) => `${nf(x * 100, 1)}%`;
const pct2 = (x) => `${nf(x * 100, 2)}%`;
const big = (n) => {
  if (Math.abs(n) >= 1e9) return `${nf(n / 1e9, 2)}G`;
  if (Math.abs(n) >= 1e6) return `${nf(n / 1e6, 2)}M`;
  if (Math.abs(n) >= 1e3) return `${nf(n / 1e3, 1)}K`;
  return nf(n, 0);
};
// hex helpers — the currency of this book
const hx = (b) => b.toString(16).toUpperCase().padStart(2, "0");
const hx4 = (w) => w.toString(16).toUpperCase().padStart(4, "0");
const hexs = (arr) => Array.from(arr).map(hx).join(" ");
const bin8 = (b) => b.toString(2).padStart(8, "0");
// Deterministic PRNG so every run is reproducible across renders.
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
function gauss(r) {
  const u = Math.max(1e-9, r()), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/* ---------------- checksums & CRCs (real implementations) ---------------- */
// CRC-16/MODBUS: poly 0xA001 reflected, init 0xFFFF, no final xor.
function crc16modbus(bytes) {
  let crc = 0xFFFF;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let b = 0; b < 8; b++) crc = (crc & 1) ? ((crc >> 1) ^ 0xA001) : (crc >> 1);
  }
  return crc & 0xFFFF;
}
// CRC-16/CCITT-FALSE: poly 0x1021, init 0xFFFF, not reflected.
function crc16ccitt(bytes) {
  let crc = 0xFFFF;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let b = 0; b < 8; b++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc & 0xFFFF;
}
// CRC-8/MAXIM (Dallas 1-Wire): poly 0x8C reflected, init 0x00.
function crc8dallas(bytes) {
  let crc = 0;
  for (let i = 0; i < bytes.length; i++) {
    let inb = bytes[i];
    for (let b = 0; b < 8; b++) {
      const mix = (crc ^ inb) & 1;
      crc >>= 1;
      if (mix) crc ^= 0x8C;
      inb >>= 1;
    }
  }
  return crc & 0xFF;
}
let CRC32T = null;
function crc32(bytes) {
  if (!CRC32T) {
    CRC32T = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      CRC32T[n] = c >>> 0;
    }
  }
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC32T[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
const sum8 = (bytes) => bytes.reduce((a, b) => (a + b) & 0xFF, 0);
const xor8 = (bytes) => bytes.reduce((a, b) => a ^ b, 0);
const parityBit = (bytes) => bytes.reduce((a, b) => a ^ popcount(b), 0) & 1;
const popcount = (b) => { let c = 0; while (b) { c += b & 1; b >>= 1; } return c; };
// Fletcher-16: two running sums — catches reordering that sum8 cannot.
function fletcher16(bytes) {
  let s1 = 0, s2 = 0;
  for (let i = 0; i < bytes.length; i++) { s1 = (s1 + bytes[i]) % 255; s2 = (s2 + s1) % 255; }
  return ((s2 << 8) | s1) & 0xFFFF;
}

/* ---------------- shared controls ---------------- */
function Slider({ label, min, max, step, value, onChange, unit, fmt }) {
  return (
    <label>
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step || 1} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))} />
      <span className="val">{fmt ? fmt(value) : value}{unit || ""}</span>
    </label>
  );
}
function Choice({ label, value, onChange, options }) {
  return (
    <label>
      <span>{label}</span>
      <select className="pr-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => {
          const v = typeof o === "object" ? o.v : o;
          const l = typeof o === "object" ? o.l : o;
          return <option key={v} value={v}>{l}</option>;
        })}
      </select>
    </label>
  );
}
function Seg({ value, onChange, options }) {
  return (
    <div className="pr-seg">
      {options.map((o) => (
        <button key={o.v} className={value === o.v ? "on" : ""} onClick={() => onChange(o.v)}>{o.l}</button>
      ))}
    </div>
  );
}
function Toggle({ label, value, onChange }) {
  return (
    <label style={{ cursor: "pointer" }} onClick={() => onChange(!value)}>
      <span>{label}</span>
      <span className={`pr-pill click ${value ? "on" : ""}`} style={{ justifySelf: "start" }}>{value ? "ON" : "OFF"}</span>
    </label>
  );
}
function Kpi({ label, value, unit, hint, tone, sel, onClick }) {
  return (
    <div className={`pr-kpi ${tone || ""} ${sel ? "sel" : ""}`} onClick={onClick}>
      <div className="k-label">{label}</div>
      <div className="k-val">{value}{unit ? <span className="k-unit">{unit}</span> : null}</div>
      {hint ? <div className="k-hint">{hint}</div> : null}
    </div>
  );
}
function Bar({ label, value, max, tone, valText }) {
  const w = clamp((value / (max || 1)) * 100, 0, 100);
  return (
    <div className="pr-bar-row">
      <span>{label}</span>
      <div className="b-track"><div className={`b-fill ${tone || ""}`} style={{ width: `${w}%` }} /></div>
      <span className="b-val">{valText !== undefined ? valText : nf(value, 1)}</span>
    </div>
  );
}
function VizHead({ idx, title }) {
  return <div className="viz-title"><span className="viz-title-idx">{idx}</span><span>{title}</span></div>;
}
function Note({ mark, children, tone }) {
  return <div className={`pr-step ${tone || ""}`}><span className="sn">{mark}</span><div>{children}</div></div>;
}
function Label({ children }) { return <span className="pr-label">{children}</span>; }

// site language → inline bilingual label helper
function useL() {
  const lang = useLang();
  return (zh, en) => (lang === "zh" ? zh : en);
}

/* ---------------- protocol-specific primitives ---------------- */
// A byte-level frame view: fields are {name, bytes:[..], tone}
// tone: "" | "p" (primary) | "a" (accent) | "m" (muted) | "bad"
const TONE_BG = {
  "": "var(--surface-2)",
  p: "color-mix(in srgb, var(--primary) 16%, var(--bg))",
  a: "color-mix(in srgb, var(--accent) 16%, var(--bg))",
  m: "var(--surface-2)",
  bad: "color-mix(in srgb, #c0453f 22%, var(--bg))",
  ok: "color-mix(in srgb, #2e9e6b 18%, var(--bg))",
};
function FrameView({ fields, onByte, note }) {
  let off = 0;
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "flex-end" }}>
        {fields.map((f, i) => {
          const start = off; off += f.bytes.length;
          return (
            <div key={i} style={{ minWidth: 0 }}>
              <div style={{ font: "600 9.5px var(--f-mono)", letterSpacing: "0.06em", color: "var(--muted)", marginBottom: 3, whiteSpace: "nowrap" }}>{f.name}</div>
              <div style={{ display: "flex", gap: 2 }}>
                {Array.from(f.bytes).map((b, j) => (
                  <span key={j}
                    onClick={onByte ? () => onByte(start + j) : undefined}
                    title={`+${start + j} · ${b} · ${bin8(b)}`}
                    style={{
                      font: "600 12px var(--f-mono)", padding: "5px 5px", minWidth: 22, textAlign: "center",
                      border: "1px solid var(--hairline-strong)", borderRadius: 2,
                      background: TONE_BG[f.tone || ""], cursor: onByte ? "pointer" : "default",
                    }}>{hx(b)}</span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {note ? <div className="pr-note">{note}</div> : null}
    </div>
  );
}
// A dense hex dump with per-index tones: tones is a map index -> tone key
function HexDump({ bytes, tones, width = 16, onByte }) {
  const rows = [];
  for (let i = 0; i < bytes.length; i += width) rows.push(i);
  return (
    <div className="pr-hashbox" style={{ lineHeight: 1.9, borderLeftColor: "var(--hairline-strong)" }}>
      {rows.map((r) => (
        <div key={r} style={{ whiteSpace: "nowrap", overflowX: "auto" }}>
          <span className="hx">{r.toString(16).padStart(4, "0")}&nbsp;&nbsp;</span>
          {Array.from(bytes.slice(r, r + width)).map((b, j) => {
            const t = tones && tones[r + j];
            return (
              <span key={j} onClick={onByte ? () => onByte(r + j) : undefined}
                style={{
                  padding: "1px 3px", marginRight: 2, borderRadius: 2, cursor: onByte ? "pointer" : "default",
                  background: t ? TONE_BG[t] : "transparent",
                  color: t === "bad" ? "#c0453f" : undefined, fontWeight: t ? 600 : 500,
                }}>{hx(b)}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
// Digital waveform. segs = [{v: 0|1, t0, t1}] in arbitrary time units.
function Wave({ segs, span, w = 620, h = 92, marks, labels, title }) {
  const padL = 8, padR = 8, hi = 26, lo = h - 34;
  const X = (t) => padL + (t / (span || 1)) * (w - padL - padR);
  const pts = [];
  segs.forEach((s) => {
    const y = s.v ? hi : lo;
    pts.push([X(s.t0), y], [X(s.t1), y]);
  });
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${nf(p[0], 1)},${nf(p[1], 1)}`).join(" ");
  return (
    <svg className="pr-svg" viewBox={`0 0 ${w} ${h}`} width="100%">
      {title && <text x={padL} y={12} className="lab">{title}</text>}
      <line x1={padL} x2={w - padR} y1={lo + 1} y2={lo + 1} className="grid" />
      <path d={d} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="miter" />
      {(labels || []).map((l, i) => (
        <text key={i} x={X(l.t)} y={h - 18} textAnchor="middle" className="lab" fill={l.color || "var(--muted)"}>{l.l}</text>
      ))}
      {(marks || []).map((m, i) => (
        <g key={i}>
          <line x1={X(m.t)} x2={X(m.t)} y1={hi - 8} y2={lo + 6} stroke={m.color || "var(--accent)"} strokeWidth="1" strokeDasharray="3 3" />
          <circle cx={X(m.t)} cy={m.v ? hi : lo} r="3" fill={m.color || "var(--accent)"} />
          {m.l ? <text x={X(m.t)} y={h - 4} textAnchor="middle" className="lab" fill={m.color || "var(--accent)"}>{m.l}</text> : null}
        </g>
      ))}
    </svg>
  );
}
// A packet-flow / sequence diagram. actors: [name]; msgs: [{from,to,label,tone,dashed}]
function SeqDiagram({ actors, msgs, w = 620, rowH = 34, note }) {
  const padT = 26, padB = 12;
  const h = padT + msgs.length * rowH + padB;
  const colW = w / (actors.length + 1);
  const X = (i) => colW * (i + 1) * (actors.length === 1 ? 1 : 1) - colW / 2 + colW / 2;
  const cx = (i) => (w / actors.length) * i + (w / actors.length) / 2;
  return (
    <svg className="pr-svg" viewBox={`0 0 ${w} ${h}`} width="100%">
      {actors.map((a, i) => (
        <g key={i}>
          <text x={cx(i)} y={12} textAnchor="middle" style={{ font: "600 11px var(--f-mono)", fill: "var(--ink)" }}>{a}</text>
          <line x1={cx(i)} x2={cx(i)} y1={padT - 8} y2={h - 6} stroke="var(--hairline-strong)" strokeDasharray="3 4" />
        </g>
      ))}
      {msgs.map((m, i) => {
        const y = padT + i * rowH + 10;
        const x1 = cx(m.from), x2 = cx(m.to);
        const dir = x2 > x1 ? 1 : -1;
        const col = m.tone === "a" ? "var(--accent)" : m.tone === "bad" ? "#c0453f" : m.tone === "ok" ? "#2e9e6b" : "var(--primary)";
        if (m.from === m.to) {
          return (
            <g key={i}>
              <path d={`M${x1},${y - 6} q 34,10 0,20`} fill="none" stroke={col} strokeWidth="1.5" strokeDasharray={m.dashed ? "4 3" : "none"} />
              <text x={x1 + 42} y={y + 8} className="lab" fill={col}>{m.label}</text>
            </g>
          );
        }
        return (
          <g key={i}>
            <line x1={x1 + dir * 6} x2={x2 - dir * 10} y1={y} y2={y} stroke={col} strokeWidth="1.6" strokeDasharray={m.dashed ? "4 3" : "none"} />
            <path d={`M${x2 - dir * 10},${y - 4} L${x2 - dir * 1},${y} L${x2 - dir * 10},${y + 4} Z`} fill={col} />
            <text x={(x1 + x2) / 2} y={y - 6} textAnchor="middle" className="lab" fill={col} style={{ font: "600 10.5px var(--f-mono)" }}>{m.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------------- shared plots ---------------- */
function LinePlot({ series, xLabel, yLabel, w = 560, h = 220, yMax, yMin, marker, xTicks, fmtY, logY }) {
  const padL = 54, padB = 26, padT = 12, padR = 12;
  const n = Math.max(...series.map((s) => s.pts.length));
  const all = series.flatMap((s) => s.pts);
  const hi = yMax !== undefined ? yMax : Math.max(...all) * 1.08 || 1;
  const lo = yMin !== undefined ? yMin : Math.min(0, Math.min(...all) * 1.08);
  const X = (i) => padL + (i / Math.max(1, n - 1)) * (w - padL - padR);
  const tr = (v) => (logY ? Math.log10(Math.max(v, hi / 1e6)) : v);
  const tlo = logY ? Math.log10(Math.max(lo, hi / 1e6)) : lo, thi = tr(hi);
  const Y = (v) => h - padB - ((clamp(tr(v), tlo, thi) - tlo) / (thi - tlo || 1)) * (h - padB - padT);
  const fy = fmtY || ((v) => nf(v, 2));
  return (
    <svg className="pr-svg" viewBox={`0 0 ${w} ${h}`} width="100%">
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const v = logY ? 10 ** (tlo + (thi - tlo) * f) : lo + (hi - lo) * f;
        return (
          <g key={f}>
            <line x1={padL} x2={w - padR} y1={Y(v)} y2={Y(v)} className="grid" />
            <text x={padL - 6} y={Y(v) + 4} textAnchor="end" className="lab">{fy(v)}</text>
          </g>
        );
      })}
      {marker !== undefined && marker !== null && (
        <line x1={X(marker)} x2={X(marker)} y1={padT} y2={h - padB} stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="4 3" />
      )}
      {series.map((s, si) => (
        <polyline key={si} fill="none" stroke={s.color} strokeWidth={s.width || 2}
          strokeDasharray={s.dash || "none"}
          points={s.pts.map((v, i) => `${X(i)},${Y(v)}`).join(" ")} />
      ))}
      {(xTicks || []).map((t, i) => (
        <text key={i} x={X(t.i)} y={h - 8} textAnchor="middle" className="lab">{t.l}</text>
      ))}
      <line x1={padL} x2={w - padR} y1={h - padB} y2={h - padB} stroke="var(--hairline)" />
      <text x={w - padR} y={h - 6} textAnchor="end" className="lab">{xLabel}</text>
      <text x={padL} y={padT + 2} className="lab">{yLabel}</text>
    </svg>
  );
}
function Legend({ items }) {
  return (
    <div className="pr-legend">
      {items.map((it, i) => (
        <span key={i}><span className="sw" style={{ background: it.color }} />{it.label}</span>
      ))}
    </div>
  );
}
function BarChart({ vals, labels, w = 560, h = 200, hi, color, fmtV, yLabel }) {
  const padL = 46, padB = 30, padT = 14, padR = 10;
  const mx = Math.max(...vals, 1e-9);
  const bw = (w - padL - padR) / vals.length;
  const Y = (v) => h - padB - (v / mx) * (h - padB - padT);
  return (
    <svg className="pr-svg" viewBox={`0 0 ${w} ${h}`} width="100%">
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={padL} x2={w - padR} y1={Y(mx * f)} y2={Y(mx * f)} className="grid" />
          <text x={padL - 6} y={Y(mx * f) + 4} textAnchor="end" className="lab">{(fmtV || nf)(mx * f, 0)}</text>
        </g>
      ))}
      {vals.map((v, i) => (
        <rect key={i} x={padL + i * bw + bw * 0.16} y={Y(v)} width={bw * 0.68} height={Math.max(1, h - padB - Y(v))}
          fill={i === hi ? "var(--accent)" : (color || "var(--primary)")} opacity={i === hi ? 1 : 0.75} />
      ))}
      {labels.map((l, i) => (i % Math.ceil(labels.length / 12) === 0 || i === hi) && (
        <text key={i} x={padL + i * bw + bw / 2} y={h - 10} textAnchor="middle" className="lab">{l}</text>
      ))}
      <line x1={padL} x2={w - padR} y1={h - padB} y2={h - padB} stroke="var(--hairline)" />
      {yLabel && <text x={padL} y={padT} className="lab">{yLabel}</text>}
    </svg>
  );
}

const C_INK = "var(--ink)";
const C_ACC = "var(--accent)";
const C_MUT = "var(--muted)";
const C_PRI = "var(--primary)";
const C_OK = "#2e9e6b";
const C_WARN = "#c9822b";
const C_BAD = "#c0453f";
const C_BLUE = "#3b6fd4";
const C_PURP = "#7a5bd0";

/* =========================================================
   FR1 · pr1 — framing: four ways to find the edge of a message
   ========================================================= */
const FLAG = 0x7E, ESC = 0x7D, XOR = 0x20;

// Build `count` payloads of `size` bytes from a seeded stream. Payloads
// deliberately contain FLAG/ESC bytes sometimes — that is the whole point.
function makePayloads(count, size, seed) {
  const r = rng(seed);
  const out = [];
  for (let i = 0; i < count; i++) {
    const p = [];
    for (let j = 0; j < size; j++) {
      const u = r();
      // ~9% of bytes land on the two reserved values
      p.push(u < 0.055 ? FLAG : u < 0.09 ? ESC : Math.floor(r() * 256));
    }
    out.push(p);
  }
  return out;
}
function encodeFrames(payloads, mode, fixedLen) {
  const out = [];
  const marks = [];   // per byte: which frame + role
  const push = (b, role, fi) => { marks.push({ role, fi }); out.push(b); };
  payloads.forEach((p, fi) => {
    if (mode === "fixed") {
      for (let i = 0; i < fixedLen; i++) push(i < p.length ? p[i] : 0x00, i < p.length ? "body" : "pad", fi);
    } else if (mode === "delim") {
      push(FLAG, "mark", fi);
      p.forEach((b) => {
        if (b === FLAG || b === ESC) { push(ESC, "esc", fi); push(b ^ XOR, "body", fi); }
        else push(b, "body", fi);
      });
      push(FLAG, "mark", fi);
    } else if (mode === "len") {
      push(p.length, "len", fi);
      p.forEach((b) => push(b, "body", fi));
    } else { // tlv
      push(0x41 + (fi % 3), "type", fi);
      push(p.length, "len", fi);
      p.forEach((b) => push(b, "body", fi));
    }
  });
  return { bytes: out, marks };
}
// A real receiver for each framing. Returns frames recovered, bytes discarded
// while resynchronising, and frames accepted with wrong content.
function decodeFrames(bytes, mode, fixedLen, expect, maxLen) {
  const frames = [];
  let discarded = 0, i = 0, guard = 0;
  const pushFrame = (arr) => frames.push(arr);
  while (i < bytes.length && guard++ < 40000) {
    if (mode === "fixed") {
      if (bytes.length - i < fixedLen) { discarded += bytes.length - i; break; }
      pushFrame(bytes.slice(i, i + fixedLen));
      i += fixedLen;
    } else if (mode === "delim") {
      if (bytes[i] !== FLAG) { discarded++; i++; continue; }
      let j = i + 1; const body = [];
      let esc = false, closed = false;
      while (j < bytes.length) {
        const b = bytes[j];
        if (b === FLAG) { closed = true; break; }
        if (esc) { body.push(b ^ XOR); esc = false; }
        else if (b === ESC) esc = true;
        else body.push(b);
        j++;
      }
      if (!closed) { discarded += bytes.length - i; break; }
      pushFrame(body); i = j + 1;
    } else if (mode === "len") {
      const len = bytes[i];
      if (len === 0 || len > maxLen || i + 1 + len > bytes.length) { discarded++; i++; continue; }
      pushFrame(bytes.slice(i + 1, i + 1 + len));
      i += 1 + len;
    } else { // tlv
      const t = bytes[i], len = bytes[i + 1];
      const known = t >= 0x41 && t <= 0x43;
      if (!known || len === undefined || len === 0 || len > maxLen || i + 2 + len > bytes.length) { discarded++; i++; continue; }
      pushFrame(bytes.slice(i + 2, i + 2 + len));
      i += 2 + len;
    }
  }
  // grade the frames against what was sent
  let good = 0, wrong = 0;
  frames.forEach((f) => {
    const hit = expect.find((p) => p.length === f.length && p.every((b, k) => b === f[k]));
    if (hit) good++; else wrong++;
  });
  return { frames, discarded, good, wrong };
}

const FramingLabViz = () => {
  const L = useL();
  const [mode, setMode] = React.useState("len");
  const [size, setSize] = React.useState(10);
  const [errs, setErrs] = React.useState(1);
  const [where, setWhere] = React.useState(6);
  const [sanity, setSanity] = React.useState(true);
  const FIXED = 16, COUNT = 5;

  const payloads = React.useMemo(() => makePayloads(COUNT, size, 20260820), [size]);
  const enc = React.useMemo(() => encodeFrames(payloads, mode, FIXED), [payloads, mode]);

  // corrupt: flip the byte at `where` (and the next errs-1 bytes) — a burst
  const corrupted = React.useMemo(() => {
    const b = enc.bytes.slice();
    const r = rng(7 + where * 31 + errs * 7);
    for (let k = 0; k < errs; k++) {
      const idx = clamp(where + k, 0, b.length - 1);
      b[idx] = b[idx] ^ (1 << Math.floor(r() * 8));
    }
    return b;
  }, [enc, where, errs]);

  const clean = React.useMemo(() => decodeFrames(enc.bytes, mode, FIXED, payloads, sanity ? size + 4 : 255), [enc, mode, payloads, sanity, size]);
  const dirty = React.useMemo(() => decodeFrames(corrupted, mode, FIXED, payloads, sanity ? size + 4 : 255), [corrupted, mode, payloads, sanity, size]);

  const payloadBytes = COUNT * size;
  const overhead = enc.bytes.length - payloadBytes;
  const escCount = enc.marks.filter((m) => m.role === "esc").length;

  const tones = {};
  enc.marks.forEach((m, i) => {
    tones[i] = m.role === "mark" ? "a" : m.role === "len" || m.role === "type" ? "p" : m.role === "esc" ? "ok" : m.role === "pad" ? "m" : "";
  });
  for (let k = 0; k < errs; k++) tones[clamp(where + k, 0, corrupted.length - 1)] = "bad";

  const MODES = [
    { v: "fixed", l: L("固定长度", "fixed") },
    { v: "delim", l: L("分隔符+转义", "delimiter") },
    { v: "len", l: L("长度前缀", "length") },
    { v: "tlv", l: L("TLV 自描述", "TLV") },
  ];

  return (
    <div>
      <VizHead idx="FR1" title={L("成帧台:同一批消息,四种划边界的方式", "Framing bench: one burst of messages, four ways to find the edges")} />
      <div className="viz-ctrl">
        <label><span>{L("成帧方式", "Framing")}</span><Seg value={mode} onChange={setMode} options={MODES} /></label>
        <Slider label={L("每条消息载荷(字节)", "Payload per message (B)")} min={4} max={14} value={size} onChange={setSize} />
        <Slider label={L("噪声位置(第几字节)", "Corruption at byte")} min={0} max={Math.max(0, enc.bytes.length - 1)} value={clamp(where, 0, enc.bytes.length - 1)} onChange={setWhere} />
        <Slider label={L("连续损坏字节数", "Corrupted bytes")} min={0} max={4} value={errs} onChange={setErrs} />
        <Toggle label={L("长度合理性检查", "Length sanity check")} value={sanity} onChange={setSanity} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("线上字节", "On the wire")} value={enc.bytes.length} unit=" B"
          hint={L(`载荷 ${payloadBytes} B`, `payload ${payloadBytes} B`)} />
        <Kpi label={L("成帧开销", "Framing overhead")} value={pct1(overhead / payloadBytes)} tone={overhead / payloadBytes > 0.3 ? "warn" : ""}
          hint={mode === "delim" ? L(`含 ${escCount} 个转义字节`, `${escCount} escape bytes`) : L(`${overhead} B`, `${overhead} B`)} />
        <Kpi label={L("正确收到", "Frames recovered")} value={`${dirty.good} / ${COUNT}`} tone={dirty.good === COUNT ? "ok" : dirty.good >= COUNT - 1 ? "warn" : "acc"} />
        <Kpi label={L("重同步丢弃", "Discarded to resync")} value={dirty.discarded} unit=" B" tone={dirty.discarded > size ? "acc" : ""}
          hint={L("找回边界前扔掉的字节", "bytes thrown away before lock-on")} />
        <Kpi label={L("错误接受的帧", "Wrong frames accepted")} value={dirty.wrong} tone={dirty.wrong > 0 ? "acc" : "ok"}
          hint={L("看起来合法、内容是错的", "looked legal, content wrong")} />
        <Kpi label={L("无噪声时", "With no noise")} value={`${clean.good} / ${COUNT}`} tone="ok"
          hint={L("先确认编码本身是对的", "the encoding itself checks out")} />
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("线上字节流(点一下可把噪声移到该字节)", "The byte stream (click a byte to move the corruption there)")}</Label>
        <HexDump bytes={corrupted} tones={tones} onByte={(i) => setWhere(i)} />
        <div className="pr-legend">
          <span><span className="sw" style={{ background: TONE_BG.a }} />{L("分隔符", "delimiter")}</span>
          <span><span className="sw" style={{ background: TONE_BG.p }} />{L("长度 / 类型", "length / type")}</span>
          <span><span className="sw" style={{ background: TONE_BG.ok }} />{L("转义字节", "escape")}</span>
          <span><span className="sw" style={{ background: TONE_BG.m }} />{L("填充", "padding")}</span>
          <span><span className="sw" style={{ background: TONE_BG.bad }} />{L("被损坏", "corrupted")}</span>
        </div>
      </div>

      <div className="pr-note" style={{ marginTop: 12 }}>
        {mode === "fixed" && L(
          `固定 ${FIXED} 字节:每条消息浪费 ${FIXED - size} 字节,而且载荷一旦超过 ${FIXED} 就完全无法表达。好处是位错不会传染——坏的只有那一帧。`,
          `Fixed ${FIXED} bytes: every message wastes ${FIXED - size}, and a payload over ${FIXED} simply cannot be expressed. The upside is that a bit error cannot spread — only that frame is lost.`)}
        {mode === "delim" && L(
          `分隔符 0x7E + 转义:载荷里每出现一个 0x7E 或 0x7D 就要多发一个字节(这里 ${escCount} 个),最坏情况下帧长翻倍。但重同步最便宜:丢弃到下一个 0x7E 即可。`,
          `Delimiter 0x7E with escaping: every 0x7E or 0x7D inside the payload costs one extra byte (${escCount} here), doubling the frame in the worst case. But resynchronisation is the cheapest of all — discard until the next 0x7E.`)}
        {mode === "len" && L(
          `长度前缀:开销恒定 1 字节,读起来最省事——但长度字段被损坏时,接收方会按错误的长度吞掉后面的数据。${sanity ? "合理性检查(长度不得超过约定上限)把损失限制住了。" : "关掉合理性检查之后,一个坏掉的长度字节能吃掉好几帧。"}`,
          `Length prefix: a constant one byte of overhead and the simplest reader — but a corrupted length makes the receiver swallow whatever follows. ${sanity ? "The sanity check (length must not exceed the agreed maximum) bounds the damage." : "With the sanity check off, one bad length byte eats several frames."}`)}
        {mode === "tlv" && L(
          "TLV:类型 + 长度 + 值,可扩展性最好(接收方遇到不认识的类型可以按长度跳过),代价是每帧两字节,而且解析器必须防住「长度为 0 导致原地打转」这个经典死循环。",
          "TLV: type, length, value. The best extensibility — an unknown type can be skipped using its length — at two bytes per frame, and the parser must guard against the classic infinite loop where a zero length never advances.")}
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "先把噪声数量调到 0,比较四种方式的「线上字节」和「成帧开销」。固定长度在载荷小的时候最浪费,分隔符在载荷里出现保留字节时最浪费,而长度前缀恒定 1 字节——这就是它最常见的原因。",
          "Set the corruption count to 0 first and compare 'on the wire' and 'framing overhead' across the four. Fixed length wastes most on small payloads, the delimiter wastes most when the payload contains reserved bytes, and the length prefix is a constant single byte — which is why it is the common choice.")}</Note>
        <Note mark="②">{L(
          "现在把噪声移到某一帧的长度字节上(点十六进制里高亮为蓝色的那个字节),看「重同步丢弃」跳起来。分隔符方式几乎不受影响,长度前缀方式会连累后面的帧——同样一个位翻转,代价差十倍。",
          "Now move the corruption onto a length byte (click the blue-highlighted byte in the dump) and watch 'discarded to resync' jump. The delimiter framing barely notices; the length framing drags the following frames down with it. The same single flipped bit, ten times the cost.")}</Note>
        <Note mark="③" tone="acc">{L(
          "关掉「长度合理性检查」再试一次。真实世界里,这一行缺失的检查就是「收到一个 0xFF 长度、程序申请 255 字节、然后卡死等待」的全部原因;在长度是 4 字节的协议里,它会变成申请 4GB。任何长度字段都必须有上限。",
          "Turn the length sanity check off and repeat. In the real world that one missing line is the whole story behind 'received length 0xFF, allocated 255 bytes, then hung waiting' — and in a protocol with a 32-bit length it becomes a four-gigabyte allocation. Every length field needs a ceiling.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   FR2 · pr2 — endianness, bit fields, alignment
   ========================================================= */
const ByteLabViz = () => {
  const L = useL();
  const [text, setText] = React.useState("305419896");     // 0x12345678
  const [type, setType] = React.useState("u32");
  const [bitOff, setBitOff] = React.useState(4);
  const [bitW, setBitW] = React.useState(3);
  const [status, setStatus] = React.useState("A53C");

  const val = parseFloat(text.replace(/[^0-9eE.+-]/g, "")) || 0;
  const info = React.useMemo(() => {
    const buf = new ArrayBuffer(8), dv = new DataView(buf);
    let n = 2;
    try {
      if (type === "u16") { dv.setUint16(0, val & 0xFFFF, false); n = 2; }
      else if (type === "i16") { dv.setInt16(0, ((val | 0) << 16) >> 16, false); n = 2; }
      else if (type === "u32") { dv.setUint32(0, val >>> 0, false); n = 4; }
      else if (type === "i32") { dv.setInt32(0, val | 0, false); n = 4; }
      else if (type === "f32") { dv.setFloat32(0, val, false); n = 4; }
      else { dv.setFloat64(0, val, false); n = 8; }
    } catch (e) { /* keep zeros */ }
    const be = [];
    for (let i = 0; i < n; i++) be.push(dv.getUint8(i));
    const le = be.slice().reverse();
    // what the far end reads if it assumes the other order
    const dv2 = new DataView(new ArrayBuffer(8));
    le.forEach((b, i) => dv2.setUint8(i, b));
    let misread = 0;
    if (type === "u16") misread = dv2.getUint16(0, false);
    else if (type === "i16") misread = dv2.getInt16(0, false);
    else if (type === "u32") misread = dv2.getUint32(0, false);
    else if (type === "i32") misread = dv2.getInt32(0, false);
    else if (type === "f32") misread = dv2.getFloat32(0, false);
    else misread = dv2.getFloat64(0, false);
    return { be, le, n, misread };
  }, [val, type]);

  // IEEE-754 single decomposition (only meaningful for f32)
  const ieee = React.useMemo(() => {
    const dv = new DataView(new ArrayBuffer(4));
    dv.setFloat32(0, val, false);
    const u = dv.getUint32(0, false);
    const s = u >>> 31, e = (u >>> 23) & 0xFF, m = u & 0x7FFFFF;
    return { s, e, m, exp: e - 127, bits: u.toString(2).padStart(32, "0") };
  }, [val]);

  const sw = parseInt(status.replace(/[^0-9a-fA-F]/g, ""), 16) || 0;
  const mask = ((1 << bitW) - 1) << bitOff;
  const field = (sw & mask) >>> bitOff;

  // Modbus 32-bit across two registers: four possible orderings
  const [hi, lo] = [(info.be[0] << 8) | info.be[1], (info.be[2] << 8) | info.be[3]];
  const orders = [
    { k: "ABCD", w: [hi, lo], d: L("大端字 + 大端字节(标准)", "big word, big byte (standard)") },
    { k: "CDAB", w: [lo, hi], d: L("字序交换(最常见的坑)", "word swapped — the common trap") },
    { k: "BADC", w: [((hi & 0xFF) << 8) | (hi >> 8), ((lo & 0xFF) << 8) | (lo >> 8)], d: L("字节序交换", "byte swapped") },
    { k: "DCBA", w: [((lo & 0xFF) << 8) | (lo >> 8), ((hi & 0xFF) << 8) | (hi >> 8)], d: L("全反", "fully reversed") },
  ];
  const decodeOrder = (w) => {
    const dv = new DataView(new ArrayBuffer(4));
    dv.setUint16(0, w[0], false); dv.setUint16(2, w[1], false);
    return type === "f32" ? dv.getFloat32(0, false) : dv.getUint32(0, false);
  };

  // struct padding: {uint8 a; uint32 b; uint16 c;}
  const padded = [{ n: "a", s: 1, o: 0 }, { n: "pad", s: 3, o: 1 }, { n: "b", s: 4, o: 4 }, { n: "c", s: 2, o: 8 }, { n: "pad", s: 2, o: 10 }];

  return (
    <div>
      <VizHead idx="FR2" title={L("字节台:同一个数,两端各读各的", "Byte bench: one number, two ways to read it")} />
      <div className="viz-ctrl">
        <label><span>{L("数值", "Value")}</span>
          <input className="pr-input mini" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <Choice label={L("类型", "Type")} value={type} onChange={setType}
          options={[{ v: "u16", l: "uint16" }, { v: "i16", l: "int16" }, { v: "u32", l: "uint32" }, { v: "i32", l: "int32" }, { v: "f32", l: "float32" }, { v: "f64", l: "float64" }]} />
        <label><span>{L("状态字(十六进制)", "Status word (hex)")}</span>
          <input className="pr-input mini" value={status} onChange={(e) => setStatus(e.target.value.slice(0, 4))} />
        </label>
        <Slider label={L("位域起始位", "Bit offset")} min={0} max={15} value={bitOff} onChange={(v) => { setBitOff(v); if (v + bitW > 16) setBitW(16 - v); }} />
        <Slider label={L("位域宽度", "Bit width")} min={1} max={8} value={clamp(bitW, 1, 16 - bitOff)} onChange={(v) => setBitW(clamp(v, 1, 16 - bitOff))} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div className="pr-cell">
          <Label>{L("大端(网络字节序)", "Big endian (network order)")}</Label>
          <FrameView fields={[{ name: L("高位在前", "MSB first"), bytes: info.be, tone: "p" }]} />
          <Label>{L("小端(x86 / 大多数 MCU)", "Little endian (x86 / most MCUs)")}</Label>
          <FrameView fields={[{ name: L("低位在前", "LSB first"), bytes: info.le, tone: "a" }]} />
          <div className="pr-note">{L(
            `如果对端按另一种顺序解释这 ${info.n} 个字节,它读到的是 `,
            `If the far end reads those ${info.n} bytes in the other order it sees `)}
            <strong className="pr-mono">{type === "f32" || type === "f64" ? nf(info.misread, 6) : String(info.misread)}</strong>
            {L(" —— 不报错,只是安静地错。", " — no error, just quietly wrong.")}
          </div>
        </div>
        <div className="pr-cell">
          <Label>{L("位域提取", "Bit field extraction")}</Label>
          <div className="pr-hashbox" style={{ marginTop: 6 }}>
            <div>{L("状态字", "status")} = 0x{hx4(sw)} = {sw.toString(2).padStart(16, "0").split("").map((c, i) => (
              <span key={i} style={{ color: (15 - i) >= bitOff && (15 - i) < bitOff + bitW ? "var(--accent)" : undefined, fontWeight: (15 - i) >= bitOff && (15 - i) < bitOff + bitW ? 700 : 500 }}>{c}</span>
            ))}</div>
            <div className="hx">{L("掩码", "mask")} = 0x{hx4(mask & 0xFFFF)} &nbsp; ({`(v & 0x${hx4(mask & 0xFFFF)}) >> ${bitOff}`})</div>
            <div className="hh">{L("取出的值", "field value")} = {field} &nbsp; (0x{field.toString(16).toUpperCase()}, {field.toString(2)}b)</div>
          </div>
          <Label>{L("结构体对齐:struct { uint8 a; uint32 b; uint16 c; }", "Alignment: struct { uint8 a; uint32 b; uint16 c; }")}</Label>
          <div className="pr-stack" style={{ height: 30 }}>
            {padded.map((f, i) => (
              <div key={i} style={{ width: `${(f.s / 12) * 100}%`, background: f.n === "pad" ? "var(--hairline-strong)" : i === 2 ? "var(--primary)" : "var(--accent)" }}>{f.n}</div>
            ))}
          </div>
          <div className="pr-note">{L(
            "编译器插入 5 字节填充,sizeof 是 12 而不是 7。把这个结构体直接当报文发出去,对端(不同编译器、不同架构)拿到的偏移量可能完全不同——这是「协议里禁止直接 memcpy 结构体」的原因。",
            "The compiler inserts 5 bytes of padding: sizeof is 12, not 7. Send that struct as a frame and a different compiler or architecture on the far side computes different offsets — which is why 'never memcpy a struct onto the wire' is a rule.")}</div>
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("Modbus 的 32 位陷阱:同样两个寄存器,四种字/字节顺序", "The Modbus 32-bit trap: two registers, four word/byte orders")}</Label>
        <table className="pr-table" style={{ marginTop: 6 }}>
          <thead><tr><th>{L("顺序", "Order")}</th><th>{L("寄存器 1", "Register 1")}</th><th>{L("寄存器 2", "Register 2")}</th><th>{L("解出来的值", "Decoded value")}</th><th>{L("说明", "Note")}</th></tr></thead>
          <tbody>
            {orders.map((o) => {
              const v = decodeOrder(o.w);
              const okRow = o.k === "ABCD";
              return (
                <tr key={o.k} className={okRow ? "hl" : ""}>
                  <td className="pr-mono">{o.k}</td>
                  <td className="pr-mono">0x{hx4(o.w[0])}</td>
                  <td className="pr-mono">0x{hx4(o.w[1])}</td>
                  <td className={okRow ? "pos" : "neg"}>{type === "f32" ? nf(v, 4) : String(v >>> 0)}</td>
                  <td className="lbl" style={{ whiteSpace: "normal", textAlign: "left" }}>{o.d}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {type === "f32" && (
        <div style={{ marginTop: 12 }} className="pr-hashbox">
          <div>IEEE 754 float32 = <span className="hh">{nf(val, 6)}</span></div>
          <div><span className="hx">{L("符号", "sign")}</span> {ieee.s} &nbsp;·&nbsp; <span className="hx">{L("指数", "exponent")}</span> {ieee.e} (2^{ieee.exp}) &nbsp;·&nbsp; <span className="hx">{L("尾数", "mantissa")}</span> 0x{ieee.m.toString(16).toUpperCase()}</div>
          <div className="hx" style={{ wordBreak: "break-all" }}>{ieee.bits.slice(0, 1)} {ieee.bits.slice(1, 9)} {ieee.bits.slice(9)}</div>
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "输入 305419896(0x12345678),看两行字节:12 34 56 78 与 78 56 34 12。两端不一致时读到的是 2018915346——一个看起来很像真实数据的数,这就是字节序 bug 最危险的地方:它不崩溃。",
          "Enter 305419896 (0x12345678) and read the two rows: 12 34 56 78 and 78 56 34 12. A mismatched reader gets 2018915346 — a number that looks like plausible data, which is what makes endianness bugs dangerous: nothing crashes.")}</Note>
        <Note mark="②">{L(
          "把类型换成 float32,输入 25.6。表格里 CDAB 行给出的值和 ABCD 行完全不同——现场的电表、变频器里 32 位浮点跨两个寄存器时,这四种顺序你都会遇到,而设备手册往往只写一句「32-bit float」。",
          "Switch the type to float32 and enter 25.6. The CDAB row is nothing like the ABCD row — in the field, 32-bit floats spanning two registers appear in all four orders, and the manual usually says only '32-bit float'.")}</Note>
        <Note mark="③" tone="acc">{L(
          "拖动位域起始位和宽度,看掩码和取值怎么变。真实设备的状态字就是这样定义的:第 0 位报警、第 1-2 位模式、第 3 位就绪……把它写成 (v >> 1) & 0x3 这样的显式表达式,而不是 C 的 bit-field 语法——后者的位排列顺序由编译器决定,换个平台就全乱了。",
          "Drag the offset and width and watch the mask and the extracted value. Real status words are defined exactly this way: bit 0 alarm, bits 1–2 mode, bit 3 ready. Write it as an explicit (v >> 1) & 0x3, never as a C bit-field — the bit ordering there is left to the compiler and shifts under you when the platform changes.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   FR3 · pr3 — checksums, CRCs, and the errors they miss
   ========================================================= */
const CHECKS = [
  { k: "parity", n: "Parity (1 bit)", bits: 1, f: (b) => parityBit(b) },
  { k: "sum8", n: "Sum-8", bits: 8, f: (b) => sum8(b) },
  { k: "xor8", n: "XOR-8 (LRC)", bits: 8, f: (b) => xor8(b) },
  { k: "fletch", n: "Fletcher-16", bits: 16, f: (b) => fletcher16(b) },
  { k: "crc8", n: "CRC-8/MAXIM", bits: 8, f: (b) => crc8dallas(b) },
  { k: "crc16", n: "CRC-16/MODBUS", bits: 16, f: (b) => crc16modbus(b) },
  { k: "ccitt", n: "CRC-16/CCITT", bits: 16, f: (b) => crc16ccitt(b) },
  { k: "crc32", n: "CRC-32", bits: 32, f: (b) => crc32(b) },
];
const ERRKINDS = [
  { v: "one", zh: "翻 1 位", en: "1 bit flip" },
  { v: "two", zh: "翻 2 位", en: "2 bit flips" },
  { v: "burst", zh: "突发错误", en: "burst" },
  { v: "swap", zh: "交换两个字节", en: "swap two bytes" },
  { v: "zero", zh: "整字节清零", en: "zero a byte" },
];

const CrcLabViz = () => {
  const L = useL();
  const [msg, setMsg] = React.useState("01 03 00 6B 00 03");
  const [kind, setKind] = React.useState("burst");
  const [burst, setBurst] = React.useState(12);
  const [trials, setTrials] = React.useState(4000);

  const bytes = React.useMemo(() => {
    const t = msg.trim().replace(/0x/g, "").split(/[\s,]+/).filter(Boolean)
      .map((s) => parseInt(s, 16)).filter((n) => !isNaN(n) && n >= 0 && n <= 255);
    return t.length ? t : [0x01, 0x03, 0x00, 0x6B, 0x00, 0x03];
  }, [msg]);

  const results = React.useMemo(() => {
    const r = rng(0x5EED);
    const nbits = bytes.length * 8;
    return CHECKS.map((c) => {
      const good = c.f(bytes);
      let miss = 0, valid = 0;
      for (let t = 0; t < trials; t++) {
        const b = bytes.slice();
        if (kind === "one") {
          const i = Math.floor(r() * nbits);
          b[i >> 3] ^= 1 << (i & 7);
        } else if (kind === "two") {
          const i = Math.floor(r() * nbits); let j = Math.floor(r() * nbits);
          if (j === i) j = (j + 1) % nbits;
          b[i >> 3] ^= 1 << (i & 7); b[j >> 3] ^= 1 << (j & 7);
        } else if (kind === "burst") {
          const start = Math.floor(r() * Math.max(1, nbits - burst));
          for (let k = 0; k < burst; k++) if (r() < 0.6) { const i = start + k; if (i < nbits) b[i >> 3] ^= 1 << (i & 7); }
          if (b.every((x, i) => x === bytes[i])) continue;    // no-op draw
        } else if (kind === "swap") {
          if (b.length < 2) continue;
          let i = Math.floor(r() * b.length), j = Math.floor(r() * b.length);
          if (i === j) j = (j + 1) % b.length;
          if (b[i] === b[j]) continue;
          const t2 = b[i]; b[i] = b[j]; b[j] = t2;
        } else {
          const i = Math.floor(r() * b.length);
          if (b[i] === 0) continue;
          b[i] = 0;
        }
        valid++;
        if (c.f(b) === good) miss++;
      }
      return { ...c, good, miss, valid, rate: valid ? miss / valid : 0 };
    });
  }, [bytes, kind, burst, trials]);

  const mb = crc16modbus(bytes);
  const frame = bytes.concat([mb & 0xFF, mb >> 8]);   // Modbus sends CRC low byte first

  return (
    <div>
      <VizHead idx="FR3" title={L("校验台:同一批错误,谁抓得住", "Check bench: the same corruption, and who catches it")} />
      <div className="viz-ctrl">
        <label><span>{L("报文(十六进制)", "Message (hex)")}</span>
          <input className="pr-input mini" value={msg} onChange={(e) => setMsg(e.target.value)} />
        </label>
        <label><span>{L("错误类型", "Error class")}</span>
          <Seg value={kind} onChange={setKind} options={ERRKINDS.map((e) => ({ v: e.v, l: L(e.zh, e.en) }))} />
        </label>
        <Slider label={L("突发长度(位)", "Burst length (bits)")} min={2} max={40} value={burst} onChange={setBurst} />
        <Slider label={L("试验次数", "Trials")} min={1000} max={12000} step={1000} value={trials} onChange={setTrials} fmt={(v) => big(v)} />
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("一帧真实的 Modbus 报文(CRC 低字节在前)", "A real Modbus frame (CRC low byte first)")}</Label>
        <FrameView fields={[
          { name: L("数据", "data"), bytes: bytes, tone: "" },
          { name: "CRC16", bytes: [mb & 0xFF, mb >> 8], tone: "p" },
        ]} note={L(`CRC-16/MODBUS = 0x${hx4(mb)},线上顺序 ${hx(mb & 0xFF)} ${hx(mb >> 8)};整帧 ${frame.length} 字节。`,
          `CRC-16/MODBUS = 0x${hx4(mb)}, on the wire as ${hx(mb & 0xFF)} ${hx(mb >> 8)}; the whole frame is ${frame.length} bytes.`)} />
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("漏检率:这一类错误中,有多少能骗过校验", "Miss rate: how much of this error class slips through")}</Label>
        <table className="pr-table" style={{ marginTop: 6 }}>
          <thead><tr><th>{L("校验方式", "Check")}</th><th>{L("位宽", "Bits")}</th><th>{L("本帧校验值", "Value")}</th><th>{L("漏检", "Missed")}</th><th>{L("漏检率", "Miss rate")}</th><th>{L("理论下限", "Theory")}</th></tr></thead>
          <tbody>
            {results.map((c) => (
              <tr key={c.k} className={c.k === "crc16" ? "hl" : ""}>
                <td className="pr-mono">{c.n}</td>
                <td>{c.bits}</td>
                <td className="pr-mono">0x{c.good.toString(16).toUpperCase().padStart(Math.ceil(c.bits / 4), "0")}</td>
                <td>{c.miss} / {c.valid}</td>
                <td className={c.rate > 0.01 ? "neg" : "pos"}>{c.rate === 0 ? "0" : pct2(c.rate)}</td>
                <td className="lbl">{pct2(1 / 2 ** c.bits)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pr-note" style={{ marginTop: 10 }}>
        {kind === "swap" && L(
          "看 Sum-8 和 XOR-8 这两行:漏检率 100%。交换两个字节不改变和,也不改变异或——这一整类错误对它们完全透明,而 CRC 与 Fletcher 因为把位置计入了运算,全部抓住。",
          "Read the Sum-8 and XOR-8 rows: a 100% miss rate. Swapping two bytes changes neither the sum nor the XOR, so this entire class is invisible to them — while CRC and Fletcher, which fold position into the arithmetic, catch all of it.")}
        {kind === "burst" && L(
          `突发长度 ${burst} 位:CRC-16 对不超过 16 位的突发提供确定性检测(理论漏检为 0),超过之后才退化到 1/65536。这就是「CRC 比校验和强」的准确含义——不是概率上强一点,是对一整类错误有保证。`,
          `A ${burst}-bit burst: CRC-16 guarantees detection of any burst up to 16 bits (theoretical miss zero) and only degrades to 1/65536 beyond that. That is the precise meaning of 'CRC is stronger' — not slightly better odds, but a guarantee over a whole class.`)}
        {kind === "one" && L(
          "单个位翻转是最容易的情况:连奇偶位都能抓住,所以别用这一档来判断校验强度。真实链路上的错误几乎从不是单点的。",
          "A single flipped bit is the easy case — even a parity bit catches it, so never judge a check by this row. Real links almost never fail one bit at a time.")}
        {kind === "two" && L(
          "两位翻转:奇偶位立刻瞎掉(两次取反等于没变),这就是「奇偶校验只能发现奇数个错误」的实际含义。",
          "Two flipped bits: parity goes blind instantly, since two inversions cancel. That is the practical meaning of 'parity only detects an odd number of errors'.")}
        {kind === "zero" && L(
          "整字节清零常见于接触不良和缓冲区未初始化。注意 XOR-8 在被清零的字节恰好为 0 时无法区分——这类「安静的错误」是现场最难查的。",
          "A zeroed byte is what a loose connector or an uninitialised buffer produces. Note that XOR-8 cannot distinguish it when the byte was already 0 — quiet errors like this are the hardest to find in the field.")}
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把错误类型切到「交换两个字节」:Sum-8 漏检 100%。任何用「把所有字节加起来」做校验的私有协议,都对字段顺序错乱毫无防御能力——而串口上最常见的故障之一恰恰是丢一个字节导致后面全部错位。",
          "Switch the error class to 'swap two bytes': Sum-8 misses 100%. Any private protocol that checks by adding up the bytes has no defence at all against reordering — and one of the most common serial faults is exactly a dropped byte shifting everything after it.")}</Note>
        <Note mark="②">{L(
          "把突发长度从 8 拉到 24,盯住 CRC-16 那一行:在 16 位以内它一个都不漏,超过之后开始出现漏检。多项式的位宽就是这个保证的边界,这也是为什么以太网用 CRC-32 而不是 CRC-8。",
          "Drag the burst length from 8 to 24 and watch the CRC-16 row: not one escapes below 16 bits, and misses begin above it. The polynomial width is exactly where the guarantee ends — which is why Ethernet uses CRC-32 rather than CRC-8.")}</Note>
        <Note mark="③" tone="acc">{L(
          "注意 CRC-16/MODBUS 与 CRC-16/CCITT 对同一帧给出完全不同的值。它们的多项式、初值、是否反射都不同,而现场调试里「CRC 总是不对」十次里有八次是参数选错,不是实现写错。",
          "Notice that CRC-16/MODBUS and CRC-16/CCITT give completely different values for the same frame. Different polynomial, different initial value, different reflection — and eight times out of ten, 'the CRC never matches' in the field is a parameter mismatch rather than a broken implementation.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   SR1 · pr4 — UART timing: no clock line, one alignment
   ========================================================= */
const UartLabViz = () => {
  const L = useL();
  const [baud, setBaud] = React.useState(9600);
  const [err, setErr] = React.useState(2.0);        // rx clock error, %
  const [data, setData] = React.useState(0x41);
  const [parity, setParity] = React.useState("none");
  const [stops, setStops] = React.useState(1);

  const bitsData = 8;
  const pbit = parity === "none" ? 0 : 1;
  const frameBits = 1 + bitsData + pbit + stops;
  const bitT = 1e6 / baud;                          // µs per bit at the transmitter

  // transmitted bit sequence: start(0), data LSB-first, parity, stop(1)
  const seq = React.useMemo(() => {
    const s = [0];
    for (let i = 0; i < bitsData; i++) s.push((data >> i) & 1);
    if (parity !== "none") {
      const ones = popcount(data & 0xFF);
      s.push(parity === "even" ? (ones & 1) : (1 - (ones & 1)));
    }
    for (let i = 0; i < stops; i++) s.push(1);
    return s;
  }, [data, parity, stops]);

  // receiver samples the middle of each bit using ITS OWN clock
  const ratio = 1 + err / 100;
  const samples = React.useMemo(() => seq.map((_, k) => {
    const t = (k + 0.5) * ratio;                    // in transmitter bit units
    const idx = Math.floor(t);                      // which transmitted bit is on the line
    const readAs = idx >= 0 && idx < seq.length ? seq[idx] : 1;   // idle is 1
    return { t, k, readAs, want: seq[k], bad: readAs !== seq[k] };
  }), [seq, ratio]);

  const firstBad = samples.find((s) => s.bad);
  const rxByte = React.useMemo(() => {
    let v = 0;
    for (let i = 0; i < bitsData; i++) if (samples[1 + i].readAs) v |= 1 << i;
    return v;
  }, [samples]);
  const stopOk = samples[1 + bitsData + pbit] ? samples[1 + bitsData + pbit].readAs === 1 : true;
  const parityOk = parity === "none" ? true : samples[1 + bitsData].readAs === seq[1 + bitsData];
  const tolerance = 50 / (frameBits - 0.5);         // % clock error that moves the last sample half a bit

  const segs = [];
  segs.push({ v: 1, t0: -1, t1: 0 });
  seq.forEach((b, i) => segs.push({ v: b, t0: i, t1: i + 1 }));
  segs.push({ v: 1, t0: seq.length, t1: seq.length + 1 });
  const shift = 1;
  const span = seq.length + 2;
  const labels = seq.map((b, i) => ({ t: i + 0.5 + shift, l: i === 0 ? L("起始", "start") : i <= bitsData ? `D${i - 1}` : (parity !== "none" && i === bitsData + 1) ? "P" : L("停止", "stop") }));

  return (
    <div>
      <VizHead idx="SR1" title={L("UART 台:没有时钟线,只有一次对齐", "UART bench: no clock line, one alignment")} />
      <div className="viz-ctrl">
        <Choice label={L("波特率", "Baud rate")} value={String(baud)} onChange={(v) => setBaud(parseInt(v))}
          options={[1200, 2400, 9600, 19200, 38400, 57600, 115200, 230400].map((b) => ({ v: String(b), l: String(b) }))} />
        <Slider label={L("接收端时钟误差", "Receiver clock error")} min={-8} max={8} step={0.25} value={err} onChange={setErr} unit="%" />
        <Slider label={L("发送的字节", "Byte sent")} min={0} max={255} value={data} onChange={setData} fmt={(v) => `0x${hx(v)}${v >= 32 && v < 127 ? ` '${String.fromCharCode(v)}'` : ""}`} />
        <label><span>{L("校验位", "Parity")}</span>
          <Seg value={parity} onChange={setParity} options={[{ v: "none", l: "N" }, { v: "even", l: "E" }, { v: "odd", l: "O" }]} />
        </label>
        <Slider label={L("停止位", "Stop bits")} min={1} max={2} value={stops} onChange={setStops} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("一位的时间", "Bit time")} value={nf(bitT, 2)} unit=" µs" hint={`${baud} baud`} />
        <Kpi label={L("一帧", "Frame")} value={frameBits} unit=" bit" hint={L(`${nf(frameBits * bitT, 1)} µs · ${nf(baud / frameBits, 0)} B/s`, `${nf(frameBits * bitT, 1)} µs · ${nf(baud / frameBits, 0)} B/s`)} />
        <Kpi label={L("容差上限", "Tolerance")} value={`±${nf(tolerance, 2)}`} unit="%" hint={L("最后一位仍能采对", "last bit still sampled correctly")} />
        <Kpi label={L("收到的字节", "Byte received")} value={`0x${hx(rxByte)}`} tone={rxByte === data ? "ok" : "acc"}
          hint={rxByte === data ? L("与发送一致", "matches") : L(`发的是 0x${hx(data)}`, `sent 0x${hx(data)}`)} />
        <Kpi label={L("帧错误", "Framing error")} value={stopOk ? L("无", "no") : L("有", "YES")} tone={stopOk ? "ok" : "acc"}
          hint={L("停止位是否读到 1", "stop bit read as 1?")} />
        <Kpi label={L("校验错误", "Parity error")} value={parity === "none" ? "—" : (parityOk ? L("无", "no") : L("有", "YES"))} tone={parity === "none" ? "" : parityOk ? "ok" : "acc"} />
      </div>

      <div style={{ marginTop: 14 }}>
        <Label>{L("发送端波形与接收端采样点(叉号 = 采错)", "Transmitted waveform and receiver sampling instants (× = wrong)")}</Label>
        <Wave segs={segs.map((s) => ({ ...s, t0: s.t0 + shift, t1: s.t1 + shift }))} span={span}
          labels={labels}
          marks={samples.map((s) => ({ t: s.t + shift, v: s.readAs, l: s.bad ? "×" : "", color: s.bad ? C_BAD : C_ACC }))} />
        <div className="pr-note">
          {firstBad
            ? L(`时钟差 ${nf(err, 2)}% 时,采样点在第 ${firstBad.k} 位已经漂进了相邻位:累计偏移 ${nf(Math.abs(firstBad.t - (firstBad.k + 0.5)), 2)} 个位宽,超过了半个位宽的边界。`,
              `At ${nf(err, 2)}% clock error the sampling instant has drifted into the neighbouring bit by bit ${firstBad.k}: accumulated offset ${nf(Math.abs(firstBad.t - (firstBad.k + 0.5)), 2)} bit widths, past the half-bit boundary.`)
            : L(`时钟差 ${nf(err, 2)}% 仍在容差内:最后一位的累计偏移是 ${nf(Math.abs(samples[samples.length - 1].t - (samples.length - 0.5)), 2)} 个位宽,还没到 0.5。`,
              `${nf(err, 2)}% is still inside tolerance: the accumulated offset at the last bit is ${nf(Math.abs(samples[samples.length - 1].t - (samples.length - 0.5)), 2)} bit widths, short of 0.5.`)}
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把时钟误差从 0 慢慢拉到 5%:注意错误总是从最后几位开始出现,因为偏差是累计的——起始位对齐了一次之后,每过一位就多漂一点。这解释了为什么加一个停止位有时能救回一条边缘链路。",
          "Drag the clock error from 0 up to 5% and notice that errors always begin at the last bits, because the drift accumulates — after the one alignment on the start bit, every bit adds a little more. It also explains why adding a stop bit sometimes rescues a marginal link.")}</Note>
        <Note mark="②">{L(
          "把停止位改成 2、再加上校验位:容差上限变小了(帧更长,漂得更远)。所以「加校验位更安全」这句话有代价——它同时降低了时钟容差,也降低了有效吞吐(每 10 位里只有 8 位是数据)。",
          "Set two stop bits and add parity: the tolerance ceiling falls, because a longer frame drifts further. So 'parity is safer' comes at a price — it lowers the clock tolerance and the useful throughput at once (only 8 of every 10 bits are data).")}</Note>
        <Note mark="③" tone="acc">{L(
          "波特率本身不影响容差(容差是比例问题),但它决定一切时间:115200 下一个字节只要 87 µs,而 1200 下要 8.3 ms。当上层协议规定「帧间静默 3.5 个字符」时,这个差别就是 0.3 ms 与 32 ms 的差别——足以决定你的实现能不能跑在带操作系统的机器上。",
          "Baud rate itself does not change the tolerance (that is a ratio), but it sets every duration: a byte takes 87 µs at 115200 and 8.3 ms at 1200. When a higher layer demands '3.5 characters of silence', that is the difference between 0.3 ms and 32 ms — enough to decide whether your implementation can run on a machine with an operating system.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   SR2 · pr5 — RS-485: differential, half duplex, thirty-two loads
   ========================================================= */
const Rs485LabViz = () => {
  const L = useL();
  const [nodes, setNodes] = React.useState(12);
  const [len, setLen] = React.useState(300);        // metres
  const [baud, setBaud] = React.useState(19200);
  const [term, setTerm] = React.useState(2);        // terminators fitted: 0,1,2
  const [bias, setBias] = React.useState(true);
  const [noise, setNoise] = React.useState(1.2);    // V of common-mode noise
  const [deDelay, setDeDelay] = React.useState(1.0); // bit times after last bit

  // --- signal model -------------------------------------------------------
  const bitT = 1e6 / baud;                                   // µs
  const vprop = 0.66 * 3e8;                                  // m/s in twisted pair
  const tprop = (len / vprop) * 1e6;                         // µs one way
  // reflection amplitude from mismatched termination
  const refl = term === 2 ? 0.06 : term === 1 ? 0.34 : 0.72;
  const settle = tprop * 2 * (refl > 0.3 ? 3 : 1.2);          // µs for ringing to die
  // driver loading: RS-485 spec guarantees 1.5 V across 32 unit loads + 60Ω
  const loadV = 5.0 * (54 / (54 + 3.5 * Math.max(1, nodes / 4))) * (term === 2 ? 0.86 : term === 1 ? 0.94 : 1.0);
  const margin = loadV - 0.2 - (bias ? 0 : 0.05);            // receiver threshold ±200 mV
  // bit error rate: ringing eating into the bit, plus noise beyond common-mode
  const ringPenalty = clamp(settle / bitT, 0, 4);
  const noisePenalty = clamp((noise - 7) / 5, 0, 1);         // ±7 V common mode range
  const idleFalseStart = bias ? 0 : clamp(noise / 6, 0, 1) * 0.4;
  const ber = clamp(0.5 * (ringPenalty > 0.5 ? (ringPenalty - 0.5) * 0.12 : 0) + noisePenalty * 0.3 + idleFalseStart * 0.25 + Math.max(0, (0.4 - margin)) * 0.5, 0, 0.95);
  // the classic engineering rule of thumb: baud × length ≤ 1e8
  const maxBaudForLen = 1e8 / Math.max(1, len);
  const maxLenForBaud = 1e8 / baud;

  // --- turnaround model ---------------------------------------------------
  const lastByteEnd = 10 * bitT;                              // one 8N1 char
  const deRelease = lastByteEnd + deDelay * bitT;
  const truncated = deDelay < 0.5;
  const contention = deDelay > 3.5;

  const bers = React.useMemo(() => {
    const out = [];
    for (let i = 0; i < 24; i++) {
      const l = 50 + i * 100;
      const tp = (l / vprop) * 1e6;
      const st = tp * 2 * (refl > 0.3 ? 3 : 1.2);
      const rp = clamp(st / bitT, 0, 4);
      out.push(clamp(0.5 * (rp > 0.5 ? (rp - 0.5) * 0.12 : 0) + noisePenalty * 0.3 + idleFalseStart * 0.25, 0, 1));
    }
    return out;
  }, [refl, bitT, noisePenalty, idleFalseStart]);

  return (
    <div>
      <VizHead idx="SR2" title={L("RS-485 台:一对双绞线上的三十二个设备", "RS-485 bench: thirty-two devices on one pair")} />
      <div className="viz-ctrl">
        <Slider label={L("节点数", "Nodes")} min={2} max={32} value={nodes} onChange={setNodes} />
        <Slider label={L("总线长度", "Bus length")} min={10} max={1200} step={10} value={len} onChange={setLen} unit=" m" />
        <Choice label={L("波特率", "Baud rate")} value={String(baud)} onChange={(v) => setBaud(parseInt(v))}
          options={[9600, 19200, 38400, 57600, 115200, 500000, 1000000].map((b) => ({ v: String(b), l: b >= 1000000 ? `${b / 1000000}M` : String(b) }))} />
        <label><span>{L("终端电阻(120Ω)", "Terminators (120Ω)")}</span>
          <Seg value={String(term)} onChange={(v) => setTerm(parseInt(v))} options={[{ v: "0", l: L("不接", "none") }, { v: "1", l: L("一端", "one end") }, { v: "2", l: L("两端", "both") }]} />
        </label>
        <Toggle label={L("偏置电阻(空闲拉高)", "Fail-safe bias")} value={bias} onChange={setBias} />
        <Slider label={L("共模噪声", "Common-mode noise")} min={0} max={14} step={0.2} value={noise} onChange={setNoise} unit=" V" />
        <Slider label={L("DE 释放延迟(位时间)", "DE release delay (bit times)")} min={0} max={6} step={0.25} value={deDelay} onChange={setDeDelay} />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("差分裕量", "Differential margin")} value={nf(margin * 1000, 0)} unit=" mV" tone={margin < 0.4 ? "acc" : margin < 0.8 ? "warn" : "ok"}
          hint={L("接收阈值 ±200 mV", "receiver threshold ±200 mV")} />
        <Kpi label={L("单程传播", "One-way propagation")} value={nf(tprop, 2)} unit=" µs" hint={L(`振铃约 ${nf(settle, 2)} µs`, `ringing ≈ ${nf(settle, 2)} µs`)} />
        <Kpi label={L("振铃 / 位宽", "Ringing / bit time")} value={nf(settle / bitT, 2)} tone={settle / bitT > 0.5 ? "acc" : "ok"}
          hint={L("超过 0.5 就开始吃采样点", "past 0.5 it eats the sample")} />
        <Kpi label={L("估计误码率", "Estimated error rate")} value={ber < 0.0005 ? "≈0" : pct1(ber)} tone={ber > 0.02 ? "acc" : ber > 0.002 ? "warn" : "ok"} />
        <Kpi label={L("此长度可用速率", "Max rate at this length")} value={big(maxBaudForLen)} unit=" baud" tone={baud > maxBaudForLen ? "acc" : "ok"}
          hint={L("经验式 baud × 米 ≤ 1e8", "rule of thumb: baud × m ≤ 1e8")} />
        <Kpi label={L("此速率可用长度", "Max length at this rate")} value={nf(maxLenForBaud, 0)} unit=" m" tone={len > maxLenForBaud ? "acc" : "ok"} />
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div>
          <Label>{L("总线长度 → 误码率(当前波特率)", "Bus length → error rate (at this baud)")}</Label>
          <LinePlot w={430} h={190} yMin={0} yMax={Math.max(0.05, Math.max(...bers) * 1.1)}
            series={[{ pts: bers, color: term === 2 ? C_PRI : C_ACC }]}
            marker={clamp(Math.round((len - 50) / 100), 0, 23)}
            xTicks={[{ i: 0, l: "50m" }, { i: 11, l: "1150m" }, { i: 23, l: "2350m" }]}
            xLabel={L("长度", "length")} yLabel={L("误码率", "error rate")} fmtY={(v) => pct(v)} />
          <Legend items={[{ color: term === 2 ? C_PRI : C_ACC, label: term === 2 ? L("两端都有终端电阻", "terminated at both ends") : L("终端电阻不完整 —— 反射放大", "under-terminated — reflections amplified") }]} />
        </div>
        <div>
          <Label>{L("半双工换向时序", "Half-duplex turnaround")}</Label>
          <div style={{ marginTop: 8 }}>
            <Bar label={L("最后一个字节", "last byte")} value={lastByteEnd} max={lastByteEnd + 6 * bitT} tone="ok" valText={`${nf(lastByteEnd, 0)}µs`} />
            <Bar label={L("DE 拉低时刻", "DE released at")} value={deRelease} max={lastByteEnd + 6 * bitT} tone={truncated ? "acc" : contention ? "warn" : "ok"} valText={`${nf(deRelease, 0)}µs`} />
            <Bar label={L("从站开始应答", "slave starts replying")} value={lastByteEnd + 3.5 * 10 * bitT / 10 * 3.5} max={lastByteEnd + 6 * bitT} tone="mut" valText={L("≥3.5 字符", "≥3.5 chars")} />
          </div>
          <div className="pr-note">
            {truncated
              ? L(`DE 在最后一位还没发完就拉低了:最后 ${nf((0.5 - deDelay) * bitT, 1)} µs 的数据被自己砍掉,对端看到的是一个短帧或校验错误。这是 RS-485 新手最常见的故障。`,
                `DE goes low before the last bit finished: you truncate your own data by ${nf((0.5 - deDelay) * bitT, 1)} µs and the far end sees a short frame or a bad CRC. This is the single most common RS-485 beginner fault.`)
              : contention
                ? L(`DE 拉低得太晚(${nf(deDelay, 2)} 个位时间):从站可能已经开始应答,两个驱动器同时驱动总线,轻则数据错乱,重则驱动器发热。`,
                  `DE is released too late (${nf(deDelay, 2)} bit times): the slave may already be replying, two drivers fight for the bus, and you get corrupted data at best and a hot driver at worst.`)
                : L(`DE 在最后一位结束后 ${nf(deDelay, 2)} 个位时间拉低:安全窗口内。经验值是 1 到 2 个位时间。`,
                  `DE released ${nf(deDelay, 2)} bit times after the last bit: inside the safe window. One to two bit times is the usual rule.`)}
          </div>
        </div>
      </div>

      <div className="pr-note" style={{ marginTop: 10 }}>
        {!bias && L("偏置电阻关闭:总线空闲时电平不确定,一点噪声就能被接收器当成起始位下降沿,于是你会看到「没人发数据但收到一堆 0x00 / 0xFF」——这是 fail-safe 偏置存在的唯一理由。",
          "Bias off: the idle bus floats, a little noise looks like a start-bit edge to a receiver, and you see a stream of 0x00 / 0xFF with nobody transmitting. That is the only reason fail-safe bias exists.")}
        {bias && term === 0 && L("两端都没有终端电阻:信号在线缆两端来回反射,长线加高速时振铃会盖住采样点。短线低速时你可能侥幸能跑——这正是「实验室好好的,现场就不行」的成因。",
          "No terminators at all: the signal reflects off both ends, and on a long fast line the ringing swamps the sampling instant. On a short slow line you may get away with it — which is precisely why it works on the bench and fails on site.")}
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把长度拉到 1000 米、波特率提到 115200:误码率跳起来,而「此长度可用速率」告诉你上限只有 10 万 baud 左右。baud × 米 ≤ 1e8 这条经验式不精确,但它在投标阶段能救你——先算这一步,再谈功能。",
          "Take the bus to 1000 m and the rate to 115200: the error rate jumps and 'max rate at this length' says the ceiling is around 100 k. The baud × metres ≤ 1e8 rule of thumb is not exact, but it saves projects at the quotation stage — do this arithmetic before discussing features.")}</Note>
        <Note mark="②">{L(
          "把终端电阻从「两端」改成「不接」:短线时误码率几乎不变,长线时立刻恶化。终端电阻不是玄学,它消掉的是反射;而反射的时间尺度是传播时间的两倍——线越长、波特率越高,它就越可能盖住采样点。",
          "Change the terminators from 'both' to 'none': on a short bus the error rate barely moves, on a long one it collapses. Termination is not folklore — it kills reflections, whose timescale is twice the propagation delay, so the longer the bus and the faster the rate, the more likely the ringing covers the sampling instant.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把 DE 释放延迟拉到 0:你会看到自己发出去的最后一个字节被砍掉。绝大多数 RS-485 库(包括很多商业网关)都在这里出过 bug,而它在低波特率下不出现、在 115200 下必现——因为位时间只有 8.7 µs,而你的 GPIO 翻转经过内核可能就要几十微秒。",
          "Drag the DE release delay to 0 and watch your own last byte get cut off. Most RS-485 libraries — commercial gateways included — have had a bug here, and it hides at low baud rates and appears reliably at 115200, because a bit time is 8.7 µs while a GPIO toggle through the kernel can take tens of microseconds.")}</Note>
      </div>
    </div>
  );
};

/* =========================================================
   SR3 · pr6 — I²C / SPI / 1-Wire: choosing a board-level bus
   ========================================================= */
const BusPickLabViz = () => {
  const L = useL();
  const [devs, setDevs] = React.useState(4);
  const [dist, setDist] = React.useState(20);       // cm
  const [rate, setRate] = React.useState(200);      // kbps needed
  const [needAck, setNeedAck] = React.useState(true);
  const [pins, setPins] = React.useState(4);
  const [cap, setCap] = React.useState(120);        // pF bus capacitance (I²C)
  const [pull, setPull] = React.useState(4.7);      // kΩ

  // I²C rise time: t_r = 0.8473 · R · C ; must stay under 300ns @400k, 1000ns @100k
  const tr = 0.8473 * pull * 1000 * cap * 1e-12 * 1e9;   // ns
  const i2cMax = tr <= 300 ? 400 : tr <= 1000 ? 100 : 100 * (1000 / tr);
  const maxPull = (300 / (0.8473 * cap * 1e-12 * 1e9)) / 1000;   // kΩ for 400 kHz

  const BUSES = [
    {
      k: "i2c", n: "I²C", pins: 2, maxDev: 112, maxDist: 100, maxRate: i2cMax, ack: true, multiMaster: true,
      why: L("两根线挂多个设备,有应答;速度受上拉与电容限制", "Two wires, many devices, acknowledged; speed limited by pull-ups and capacitance"),
    },
    {
      k: "spi", n: "SPI", pins: 3 + devs, maxDev: 8, maxDist: 30, maxRate: 50000, ack: false, multiMaster: false,
      why: L("最快,但每个从设备一根片选,而且没有应答", "Fastest, but one select line per slave and no acknowledgement"),
    },
    {
      k: "ow", n: "1-Wire", pins: 1, maxDev: 100, maxDist: 10000, maxRate: 16, ack: true, multiMaster: false,
      why: L("一根线走几十米,极慢,适合温度这类低频量", "One wire for tens of metres, very slow, right for temperature-like signals"),
    },
    {
      k: "uart", n: "UART / RS-485", pins: 2, maxDev: 32, maxDist: 120000, maxRate: 1000, ack: false, multiMaster: false,
      why: L("跨板、跨机柜的选择;板内用它是浪费", "The choice across boards and cabinets; wasteful inside one board"),
    },
  ];

  const scored = BUSES.map((b) => {
    const fails = [];
    if (devs > b.maxDev) fails.push(L(`最多 ${b.maxDev} 个设备`, `max ${b.maxDev} devices`));
    if (dist > b.maxDist) fails.push(L(`最远 ${b.maxDist >= 1000 ? b.maxDist / 100 + " m" : b.maxDist + " cm"}`, `max ${b.maxDist >= 1000 ? b.maxDist / 100 + " m" : b.maxDist + " cm"}`));
    if (rate > b.maxRate) fails.push(L(`最高 ${nf(b.maxRate, 0)} kbps`, `max ${nf(b.maxRate, 0)} kbps`));
    if (needAck && !b.ack) fails.push(L("没有应答机制", "no acknowledgement"));
    if (b.pins > pins) fails.push(L(`需要 ${b.pins} 个引脚`, `needs ${b.pins} pins`));
    const headroom = Math.min(b.maxRate / Math.max(1, rate), 20);
    const score = fails.length ? 0 : 40 + Math.min(30, Math.log2(headroom) * 8) + (pins - b.pins) * 3 + (b.ack ? 8 : 0);
    return { ...b, fails, score };
  });
  const best = scored.slice().sort((a, b) => b.score - a.score)[0];

  // I²C address collision demo
  const addr = [0x48, 0x48, 0x68, 0x76];
  const collide = devs >= 2;

  return (
    <div>
      <VizHead idx="SR3" title={L("板内总线台:引脚、速率、距离、应答", "Board-bus bench: pins, rate, distance, acknowledgement")} />
      <div className="viz-ctrl">
        <Slider label={L("从设备数量", "Slave devices")} min={1} max={16} value={devs} onChange={setDevs} />
        <Slider label={L("最远距离", "Longest run")} min={2} max={300} value={dist} onChange={setDist} unit=" cm" />
        <Slider label={L("需要的吞吐", "Throughput needed")} min={1} max={4000} step={10} value={rate} onChange={setRate} unit=" kbps" />
        <Slider label={L("可用引脚", "Pins available")} min={1} max={16} value={pins} onChange={setPins} />
        <Toggle label={L("需要应答确认", "Needs acknowledgement")} value={needAck} onChange={setNeedAck} />
        <Slider label={L("I²C 总线电容", "I²C bus capacitance")} min={20} max={400} step={10} value={cap} onChange={setCap} unit=" pF" />
        <Slider label={L("I²C 上拉电阻", "I²C pull-up")} min={1} max={10} step={0.1} value={pull} onChange={setPull} unit=" kΩ" />
      </div>

      <div className="pr-kpi-grid" style={{ marginTop: 14 }}>
        <Kpi label={L("推荐", "Recommended")} value={best.score > 0 ? best.n : L("都不满足", "none fit")} tone={best.score > 0 ? "ok" : "acc"} />
        <Kpi label={L("I²C 上升时间", "I²C rise time")} value={nf(tr, 0)} unit=" ns" tone={tr > 300 ? (tr > 1000 ? "acc" : "warn") : "ok"}
          hint={L("400 kHz 要求 ≤300 ns", "400 kHz needs ≤300 ns")} />
        <Kpi label={L("I²C 实际可用速率", "I²C usable rate")} value={nf(i2cMax, 0)} unit=" kHz" tone={i2cMax < 400 ? "warn" : "ok"} />
        <Kpi label={L("400 kHz 所需上拉上限", "Pull-up ceiling for 400 kHz")} value={nf(maxPull, 1)} unit=" kΩ" tone={pull > maxPull ? "acc" : "ok"}
          hint={L(`当前 ${pull} kΩ`, `now ${pull} kΩ`)} />
      </div>

      <div style={{ marginTop: 14 }}>
        <table className="pr-table">
          <thead><tr><th>{L("总线", "Bus")}</th><th>{L("引脚", "Pins")}</th><th>{L("设备上限", "Devices")}</th><th>{L("距离", "Distance")}</th><th>{L("速率上限", "Max rate")}</th><th>{L("应答", "ACK")}</th><th>{L("判定", "Verdict")}</th></tr></thead>
          <tbody>
            {scored.map((b) => (
              <tr key={b.k} className={b.k === best.k && best.score > 0 ? "hl" : ""}>
                <td className="pr-mono">{b.n}</td>
                <td>{b.pins}</td>
                <td>{b.maxDev}</td>
                <td>{b.maxDist >= 1000 ? `${nf(b.maxDist / 100, 0)} m` : `${b.maxDist} cm`}</td>
                <td>{nf(b.maxRate, 0)} kbps</td>
                <td>{b.ack ? "✓" : "—"}</td>
                <td className={b.fails.length ? "neg" : "pos"} style={{ whiteSpace: "normal", textAlign: "left" }}>
                  {b.fails.length ? b.fails.join(" · ") : L("可用", "fits")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pr-note">{best.score > 0 ? best.why : L("把引脚预算、距离或速率要求放宽一项,再看一次。板内没有万能总线,只有约束下的最优解。",
          "Relax one of pins, distance or throughput and look again. There is no universal board bus, only the best answer under your constraints.")}</div>
      </div>

      <div className="pr-grid2" style={{ marginTop: 14 }}>
        <div className="pr-cell">
          <Label>{L("I²C 一次读取的时序", "One I²C read, on the wire")}</Label>
          <SeqDiagram w={400} actors={[L("主机", "master"), L("传感器 0x48", "sensor 0x48")]} msgs={[
            { from: 0, to: 1, label: "START + 0x48 W", tone: "p" },
            { from: 1, to: 0, label: "ACK", tone: "ok" },
            { from: 0, to: 1, label: L("寄存器 0x00", "register 0x00"), tone: "p" },
            { from: 1, to: 0, label: "ACK", tone: "ok" },
            { from: 0, to: 1, label: "RESTART + 0x48 R", tone: "p" },
            { from: 1, to: 0, label: L("数据高字节 + ACK", "data hi + ACK"), tone: "a" },
            { from: 1, to: 0, label: L("数据低字节 + NACK", "data lo + NACK"), tone: "a" },
            { from: 0, to: 1, label: "STOP", tone: "" },
          ]} />
          {collide && (
            <div className="pr-note">{L(
              `注意地址:${devs} 个同型号传感器都是 0x48。I²C 用地址寻址,所以同型号器件只能靠 ADDR 引脚改出一两个变体,再多就必须上 I²C 多路复用器(如 TCA9548A)。这是板级设计里最常见的返工原因之一。`,
              `Look at the addresses: ${devs} identical sensors all answer to 0x48. I²C addresses devices, so identical parts offer one or two variants via an ADDR pin and beyond that you need a multiplexer such as a TCA9548A. This is one of the most common causes of a board respin.`)}</div>
          )}
        </div>
        <div className="pr-cell">
          <Label>{L("SPI:速度换引脚", "SPI: pins bought with speed")}</Label>
          <div style={{ marginTop: 8 }}>
            <Bar label={L("I²C 传 32 字节", "I²C, 32 bytes")} value={32 * 9 / (i2cMax * 1000) * 1e6} max={32 * 9 / (16 * 1000) * 1e6} tone="warn" valText={`${nf(32 * 9 / (i2cMax * 1000) * 1e6, 0)} µs`} />
            <Bar label={L("SPI 8 MHz 传 32 字节", "SPI @8 MHz, 32 bytes")} value={32 * 8 / 8e6 * 1e6} max={32 * 9 / (16 * 1000) * 1e6} tone="ok" valText={`${nf(32 * 8 / 8e6 * 1e6, 0)} µs`} />
            <Bar label={L("1-Wire 传 32 字节", "1-Wire, 32 bytes")} value={32 * 8 * 70} max={32 * 9 / (16 * 1000) * 1e6} tone="acc" valText={`${nf(32 * 8 * 70 / 1000, 1)} ms`} />
          </div>
          <div className="pr-note">{L(
            "SPI 没有应答:主机发完就认为成功,从设备掉线时读回来的是全 0 或全 1(取决于上下拉),而这两个值往往是合法数据。所以用 SPI 时,协议层必须自己加一个可验证的字段——比如读一个已知常量的 ID 寄存器。",
            "SPI has no acknowledgement: the master assumes success, and a dead slave reads back as all zeros or all ones depending on the pulls — both frequently valid values. So with SPI the protocol layer must add its own check, such as reading an ID register with a known constant.")}</div>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <Note mark="①">{L(
          "把总线电容从 100 pF 拉到 350 pF(相当于更长的走线、更多设备),看上升时间冲过 300 ns:此时 400 kHz 已经跑不了了。解决办法是减小上拉电阻——但太小会超过器件的灌电流能力,这就是 I²C 上拉选择的真实取舍。",
          "Push the bus capacitance from 100 pF to 350 pF (longer traces, more devices) and watch the rise time cross 300 ns: 400 kHz is no longer available. The fix is a smaller pull-up — but too small exceeds the parts' sink current, which is the real trade in choosing I²C pull-ups.")}</Note>
        <Note mark="②">{L(
          "把设备数拉到 10、引脚预算保持 4:SPI 立刻出局(它需要 13 个引脚),I²C 仍然只要两根。这就是传感器板几乎都用 I²C 的原因,尽管 SPI 快得多。",
          "Set the device count to 10 while keeping four pins: SPI is disqualified instantly (it wants 13), while I²C still needs two. That is why sensor boards are almost always I²C despite SPI being far faster.")}</Note>
        <Note mark="③" tone="acc">{L(
          "把距离拉到 100 cm 以上:I²C 和 SPI 都出局了。板内总线不是为跨设备设计的——一旦要出板,正确答案是 RS-485 或者以太网,而不是「给 I²C 加个缓冲器试试」。",
          "Take the distance past a metre: both I²C and SPI drop out. Board buses were never meant to leave the board — once you do, the answer is RS-485 or Ethernet, not 'let us try a buffer on the I²C'.")}</Note>
      </div>
    </div>
  );
};

/* ---------------- exports for viz2/viz3 ---------------- */
window.__PR_VIZ_1 = {
  framingLab: FramingLabViz,
  byteLab: ByteLabViz,
  crcLab: CrcLabViz,
  uartLab: UartLabViz,
  rs485Lab: Rs485LabViz,
  busPickLab: BusPickLabViz,
};
window.__PR_H = {
  clamp, nf, pct, pct1, pct2, big, hx, hx4, hexs, bin8, rng, gauss, popcount,
  crc16modbus, crc16ccitt, crc8dallas, crc32, sum8, xor8, fletcher16,
  Slider, Choice, Seg, Toggle, Kpi, Bar, VizHead, Note, Label, useL,
  FrameView, HexDump, Wave, SeqDiagram, LinePlot, Legend, BarChart, TONE_BG,
  C_INK, C_ACC, C_MUT, C_PRI, C_OK, C_WARN, C_BAD, C_BLUE, C_PURP,
};
