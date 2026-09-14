/* =========================================================
   code.jsx — <CodeLab> + the listings for pr1–pr12
   ---------------------------------------------------------
   Every chapter ships the same job written two or three ways.
   Sources are String.raw so backslashes survive verbatim.
   code2.jsx extends the same CODE registry for pr13–pr24.
   ========================================================= */

const KW = {
  py: "def class return import from as if elif else for while in is not and or with try except finally raise lambda None True False global nonlocal pass break continue yield assert del async await self print len range int float str bytes bytearray open struct socket",
  c: "include define ifndef ifdef endif pragma int char short long unsigned signed void static const struct union enum typedef sizeof return if else for while do switch case break continue default goto extern volatile inline uint8_t uint16_t uint32_t uint64_t int8_t int16_t int32_t size_t ssize_t float double bool true false NULL",
  java: "public private protected class interface extends implements static final void int long short byte char boolean float double new return if else for while do switch case break continue try catch finally throw throws import package this super null true false instanceof synchronized var record",
  js: "const let var function return if else for while class new import export from async await try catch finally throw typeof null undefined true false",
  sh: "if then else fi for do done while case esac function echo export local return sudo",
  proto: "syntax package message repeated optional required reserved enum service rpc returns stream string int32 int64 uint32 uint64 sint32 float double bool bytes",
  go: "package import func var const type struct interface map chan go defer return if else for range switch case default break continue select fallthrough goto make new nil true false string int int8 int16 int32 int64 uint uint8 uint16 uint32 uint64 byte rune bool float32 float64 error len cap append panic recover",
};
const CODE_RE = {
  py: /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d[\w.]*)|([A-Za-z_][A-Za-z0-9_]*)/g,
  sh: /(#[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d[\w.]*)|([A-Za-z_][A-Za-z0-9_]*)/g,
  c: /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|<[a-z_0-9\/]+\.h>)|(\b\d[\w.]*)|([A-Za-z_][A-Za-z0-9_]*)/g,
  java: /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d[\w.]*)|(@?[A-Za-z_][A-Za-z0-9_]*)/g,
  js: /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(\b\d[\w.]*)|([A-Za-z_][A-Za-z0-9_]*)/g,
  proto: /(\/\/[^\n]*)|("(?:\\.|[^"\\\n])*")|(\b\d[\w.]*)|([A-Za-z_][A-Za-z0-9_]*)/g,
  go: /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|`(?:[^`])*`|'(?:\\.|[^'\\\n])*')|(\b\d[\w.]*)|([A-Za-z_][A-Za-z0-9_]*)/g,
};
const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Small, dependency-free highlighter: comments, strings, numbers, keywords.
function highlight(src, k) {
  const re = CODE_RE[k] || CODE_RE.c;
  const kws = new Set((KW[k] || "").split(/\s+/).filter(Boolean));
  re.lastIndex = 0;
  let out = "", last = 0, m;
  while ((m = re.exec(src)) !== null) {
    out += escHtml(src.slice(last, m.index));
    if (m[1]) out += `<span class="cm">${escHtml(m[1])}</span>`;
    else if (m[2]) out += `<span class="st">${escHtml(m[2])}</span>`;
    else if (m[3]) out += `<span class="nu">${escHtml(m[3])}</span>`;
    // "<tag" (vue/xml) and "@Annotation" (java/kotlin/swift) tokens are coloured like keywords
    else if (m[4]) out += (kws.has(m[4]) || m[4][0] === "<" || m[4][0] === "@") ? `<span class="kw">${escHtml(m[4])}</span>` : escHtml(m[4]);
    last = m.index + m[0].length;
  }
  out += escHtml(src.slice(last));
  return out;
}

const CodeLab = ({ id }) => {
  const t = useT();
  const lang = useLang();
  const entry = CODE[id];
  const [tab, setTab] = React.useState(0);
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => { setTab(0); }, [id]);
  if (!entry) return null;
  const cur = entry.tabs[Math.min(tab, entry.tabs.length - 1)];
  const copy = () => {
    try {
      navigator.clipboard.writeText(cur.src);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (e) { /* clipboard unavailable */ }
  };
  return (
    <div className="pr-code-lab">
      <div className="cl-head">
        {entry.tabs.map((x, i) => (
          <button key={i} className={`pr-tab ${i === tab ? "on" : ""}`} onClick={() => setTab(i)}>{x.lang}</button>
        ))}
        <span className="cl-file">{cur.file}</span>
        <button className={`cl-copy ${copied ? "done" : ""}`} onClick={copy}>{copied ? t("copied_btn") : t("copy_btn")}</button>
      </div>
      <pre><code dangerouslySetInnerHTML={{ __html: highlight(cur.src, cur.k) }} /></pre>
      {cur.run ? <div className="cl-run">{cur.run}</div> : null}
      {entry.note ? <div className="cl-note">{pick(lang, entry.note)}</div> : null}
    </div>
  );
};

const CODE = {};

/* ============ FR1 · pr1 — framing ============ */
CODE.pr1 = {
  note: {
    zh: "三段代码做同一件事:从一条不保证消息边界的字节流里,可靠地取出一帧。注意共同点——都先读固定长度的头、都校验长度上限、都能在遇到垃圾时重新同步。C 版本写成逐字节喂入的状态机,因为在单片机上你拿不到「阻塞读满 N 字节」这种奢侈品。",
    en: "Three listings doing one job: pulling a frame out of a stream that guarantees no message boundaries. Note what they share — read a fixed header first, validate the length against a ceiling, and resynchronise on garbage. The C version is a byte-at-a-time state machine because on an MCU you do not get the luxury of 'block until N bytes arrive'.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "framing.py",
      run: "python framing.py   # 需要一个写入 [len][payload] 的对端",
      src: String.raw`import socket, struct

MAX_FRAME = 512          # every length field needs a ceiling — this one

def recv_exact(sock, n):
    """Read exactly n bytes or raise. recv() may return fewer than asked."""
    buf = bytearray()
    while len(buf) < n:
        chunk = sock.recv(n - len(buf))
        if not chunk:
            raise ConnectionError("peer closed with %d/%d bytes read" % (len(buf), n))
        buf += chunk
    return bytes(buf)

def read_frame(sock):
    """Length-prefixed framing: [u16 length][payload]."""
    (length,) = struct.unpack(">H", recv_exact(sock, 2))
    if length == 0 or length > MAX_FRAME:
        # A corrupted length is the classic denial of service: without this
        # check the next line happily allocates whatever the wire asked for.
        raise ValueError("implausible length %d" % length)
    return recv_exact(sock, length)

def write_frame(sock, payload):
    if len(payload) > MAX_FRAME:
        raise ValueError("payload too large")
    sock.sendall(struct.pack(">H", len(payload)) + payload)

# --- delimiter framing (SLIP), for links with no length field -------------
END, ESC, ESC_END, ESC_ESC = 0xC0, 0xDB, 0xDC, 0xDD

def slip_encode(payload):
    out = bytearray([END])
    for b in payload:
        if b == END:   out += bytes([ESC, ESC_END])
        elif b == ESC: out += bytes([ESC, ESC_ESC])
        else:          out.append(b)
    out.append(END)
    return bytes(out)

def slip_decode(stream):
    """Yields frames; junk before the first END is discarded — this is the
    resynchronisation a delimiter framing gets for free."""
    frame, esc, started = bytearray(), False, False
    for b in stream:
        if b == END:
            if started and frame:
                yield bytes(frame)
            frame, esc, started = bytearray(), False, True
        elif not started:
            continue
        elif esc:
            frame.append(END if b == ESC_END else ESC if b == ESC_ESC else b)
            esc = False
        elif b == ESC:
            esc = True
        else:
            frame.append(b)

if __name__ == "__main__":
    wire = slip_encode(b"\x01\x03\xC0\xDB\x02")     # payload contains both markers
    print("on the wire:", wire.hex(" "))
    print("recovered  :", [f.hex(" ") for f in slip_decode(wire)])`,
    },
    {
      lang: "C", k: "c", file: "framing.c",
      run: "gcc -Wall framing.c -o framing && ./framing",
      src: String.raw`#include <stdint.h>
#include <string.h>
#include <stdio.h>

/* A receive state machine. Feed it one byte at a time from the UART ISR or
   from a poll loop; it calls on_frame() when a complete frame has arrived.
   No malloc, no blocking reads, no assumption about how bytes are chunked. */

#define MAX_FRAME 256

typedef enum { S_IDLE, S_LEN_HI, S_LEN_LO, S_BODY } state_t;

typedef struct {
    state_t  state;
    uint16_t need;
    uint16_t got;
    uint8_t  buf[MAX_FRAME];
    uint32_t resyncs;          /* count what you throw away — see EN2 */
} framer_t;

static void on_frame(const uint8_t *p, uint16_t n)
{
    printf("frame (%u B):", n);
    for (uint16_t i = 0; i < n; i++) printf(" %02X", p[i]);
    printf("\n");
}

void framer_feed(framer_t *f, uint8_t b)
{
    switch (f->state) {
    case S_IDLE:                       /* 0x7E marks a start of frame */
        if (b == 0x7E) f->state = S_LEN_HI;
        else f->resyncs++;             /* junk: discard and stay hunting */
        break;

    case S_LEN_HI:
        f->need = (uint16_t)b << 8;
        f->state = S_LEN_LO;
        break;

    case S_LEN_LO:
        f->need |= b;
        if (f->need == 0 || f->need > MAX_FRAME) {
            f->resyncs++;              /* implausible length: drop, resync */
            f->state = S_IDLE;
        } else {
            f->got = 0;
            f->state = S_BODY;
        }
        break;

    case S_BODY:
        f->buf[f->got++] = b;
        if (f->got == f->need) {
            on_frame(f->buf, f->need);
            f->state = S_IDLE;
        }
        break;
    }
}

int main(void)
{
    /* garbage, then a good frame, then a truncated one */
    static const uint8_t stream[] = {
        0xAA, 0x55,                            /* noise */
        0x7E, 0x00, 0x04, 0x01, 0x03, 0x00, 0x6B,
        0x7E, 0xFF, 0xFF                       /* length 65535 -> rejected */
    };
    framer_t f;
    memset(&f, 0, sizeof f);
    for (size_t i = 0; i < sizeof stream; i++) framer_feed(&f, stream[i]);
    printf("bytes discarded while resynchronising: %u\n", f.resyncs);
    return 0;
}`,
    },
    {
      lang: "Java", k: "java", file: "Framing.java",
      run: "javac Framing.java && java Framing",
      src: String.raw`import java.io.*;
import java.net.Socket;

/** Length-prefixed framing over a TCP stream. */
public class Framing {

    private static final int MAX_FRAME = 512;

    /** readFully() is the whole point: read() may return fewer bytes. */
    static byte[] readFrame(DataInputStream in) throws IOException {
        int length = in.readUnsignedShort();            // big endian, always
        if (length == 0 || length > MAX_FRAME) {
            throw new IOException("implausible length " + length);
        }
        byte[] payload = new byte[length];
        in.readFully(payload);
        return payload;
    }

    static void writeFrame(DataOutputStream out, byte[] payload) throws IOException {
        if (payload.length > MAX_FRAME) throw new IOException("payload too large");
        out.writeShort(payload.length);
        out.write(payload);
        out.flush();                                    // or it sits in the buffer
    }

    public static void main(String[] args) throws Exception {
        try (Socket s = new Socket("127.0.0.1", 5555)) {
            s.setTcpNoDelay(true);                      // see NW2: small writes
            DataInputStream  in  = new DataInputStream(new BufferedInputStream(s.getInputStream()));
            DataOutputStream out = new DataOutputStream(new BufferedOutputStream(s.getOutputStream()));

            writeFrame(out, new byte[]{0x01, 0x03, 0x00, 0x6B});
            byte[] reply = readFrame(in);

            StringBuilder sb = new StringBuilder("reply:");
            for (byte b : reply) sb.append(String.format(" %02X", b));
            System.out.println(sb);
        }
    }
}`,
    },
  ],
};

/* ============ FR2 · pr2 — endianness ============ */
CODE.pr2 = {
  note: {
    zh: "所有跨设备的数值都必须显式打包,绝不能把结构体指针直接指向缓冲区。第三段代码演示 Modbus 里最常见的坑:一个 32 位浮点跨两个寄存器,而字序有四种可能——设备手册通常只写「32-bit float」,你得自己试出来是哪一种。",
    en: "Every number crossing a device boundary must be packed explicitly; never cast a struct pointer onto a received buffer. The third listing shows the most common Modbus trap: a 32-bit float spanning two registers with four possible word orders — the manual usually says only '32-bit float' and you get to work out which one.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "endian.py",
      run: "python endian.py",
      src: String.raw`import struct

value = 0x12345678

print("big endian   :", struct.pack(">I", value).hex(" "))   # 12 34 56 78
print("little endian:", struct.pack("<I", value).hex(" "))   # 78 56 34 12

# What the far end reads if it assumes the other order: no exception, just
# a plausible-looking wrong number.
print("misread as   :", struct.unpack("<I", struct.pack(">I", value))[0])

# --- Modbus: one float across two 16-bit registers, four orderings --------
def float_from_registers(regs, order="ABCD"):
    hi, lo = regs
    if order == "CDAB":                      # word swapped — the common trap
        hi, lo = lo, hi
    elif order == "BADC":                    # byte swapped inside each word
        hi = ((hi & 0xFF) << 8) | (hi >> 8)
        lo = ((lo & 0xFF) << 8) | (lo >> 8)
    elif order == "DCBA":                    # both
        hi, lo = (((lo & 0xFF) << 8) | (lo >> 8)), (((hi & 0xFF) << 8) | (hi >> 8))
    return struct.unpack(">f", struct.pack(">HH", hi, lo))[0]

regs = struct.unpack(">HH", struct.pack(">f", 25.6))
for order in ("ABCD", "CDAB", "BADC", "DCBA"):
    print(order, "->", round(float_from_registers(regs, order), 6))

# --- bit fields: mask and shift, never a C bit-field ---------------------
status = 0xA53C
mode    = (status >> 4) & 0x07      # bits 4..6
ready   = (status >> 3) & 0x01
print("mode=%d ready=%d  mask=0x%04X" % (mode, ready, 0x07 << 4))`,
    },
    {
      lang: "C", k: "c", file: "endian.c",
      run: "gcc -Wall endian.c -o endian && ./endian",
      src: String.raw`#include <stdint.h>
#include <stdio.h>
#include <string.h>

/* Explicit big-endian accessors. These are correct on every platform,
   every compiler and every alignment — unlike casting a pointer. */

static void put_u16_be(uint8_t *p, uint16_t v) { p[0] = v >> 8; p[1] = v & 0xFF; }
static void put_u32_be(uint8_t *p, uint32_t v) { p[0] = v >> 24; p[1] = v >> 16; p[2] = v >> 8; p[3] = v; }
static uint16_t get_u16_be(const uint8_t *p) { return ((uint16_t)p[0] << 8) | p[1]; }
static uint32_t get_u32_be(const uint8_t *p) {
    return ((uint32_t)p[0] << 24) | ((uint32_t)p[1] << 16) | ((uint32_t)p[2] << 8) | p[3];
}

/* A float is copied through memcpy, never through a pointer cast:
   type punning through a cast is undefined behaviour and unaligned
   access HardFaults on Cortex-M0. */
static float get_f32_be(const uint8_t *p) {
    uint32_t bits = get_u32_be(p);
    float f;
    memcpy(&f, &bits, sizeof f);
    return f;
}

struct sample { uint8_t id; uint32_t ts; uint16_t val; };   /* NOT wire format */

int main(void)
{
    uint8_t buf[8];
    put_u32_be(buf, 0x12345678u);
    printf("wire: %02X %02X %02X %02X\n", buf[0], buf[1], buf[2], buf[3]);
    printf("read back: 0x%08X\n", get_u32_be(buf));

    put_u32_be(buf, 0x41CCCCCDu);                       /* 25.6f */
    printf("float: %.3f\n", (double)get_f32_be(buf));

    /* Why you cannot send a struct: the compiler padded it. */
    printf("sizeof(struct sample) = %zu, sum of members = %zu\n",
           sizeof(struct sample), sizeof(uint8_t) + sizeof(uint32_t) + sizeof(uint16_t));

    /* Bit field: mask and shift, explicitly. */
    uint16_t status = 0xA53C;
    printf("mode=%u ready=%u\n", (unsigned)((status >> 4) & 0x07), (unsigned)((status >> 3) & 1));
    return 0;
}`,
    },
    {
      lang: "Java", k: "java", file: "Endian.java",
      run: "javac Endian.java && java Endian",
      src: String.raw`import java.nio.ByteBuffer;
import java.nio.ByteOrder;

public class Endian {
    public static void main(String[] args) {
        // Java is big endian by default, which happens to be network order.
        ByteBuffer be = ByteBuffer.allocate(4).order(ByteOrder.BIG_ENDIAN);
        be.putInt(0x12345678);
        System.out.println("big endian   : " + hex(be.array()));

        ByteBuffer le = ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN);
        le.putInt(0x12345678);
        System.out.println("little endian: " + hex(le.array()));

        // Reading big-endian bytes as little endian: no exception, wrong value.
        System.out.println("misread as   : " +
            ByteBuffer.wrap(be.array()).order(ByteOrder.LITTLE_ENDIAN).getInt());

        // Modbus: two registers -> one float, in all four word/byte orders.
        int[] regs = { 0x41CC, 0xCCCD };                 // 25.6f, ABCD order
        for (String order : new String[]{"ABCD", "CDAB", "BADC", "DCBA"}) {
            System.out.printf("%s -> %.4f%n", order, floatFromRegisters(regs, order));
        }

        int status = 0xA53C;
        System.out.printf("mode=%d ready=%d%n", (status >> 4) & 0x07, (status >> 3) & 1);
    }

    static float floatFromRegisters(int[] regs, String order) {
        int hi = regs[0], lo = regs[1];
        switch (order) {
            case "CDAB": { int t = hi; hi = lo; lo = t; break; }
            case "BADC": { hi = swap(hi); lo = swap(lo); break; }
            case "DCBA": { int t = swap(hi); hi = swap(lo); lo = t; break; }
            default: break;
        }
        return ByteBuffer.allocate(4).putShort((short) hi).putShort((short) lo).getFloat(0);
    }

    static int swap(int w) { return ((w & 0xFF) << 8) | ((w >> 8) & 0xFF); }

    static String hex(byte[] b) {
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02X ", x));
        return sb.toString().trim();
    }
}`,
    },
  ],
};

/* ============ FR3 · pr3 — CRC ============ */
CODE.pr3 = {
  note: {
    zh: "CRC-16/MODBUS 的四个参数必须和对端完全一致:多项式 0xA001(反射后的 0x8005)、初值 0xFFFF、输入输出反射、无异或输出。逐位版本适合内存紧张的单片机,查表版本快 8 倍但要 512 字节 ROM。最后一步永远是:把收到的整帧(含 CRC)一起算一遍,结果应为 0。",
    en: "The four parameters of CRC-16/MODBUS must match the far end exactly: polynomial 0xA001 (reflected 0x8005), initial value 0xFFFF, reflected in and out, no final XOR. The bitwise version suits a memory-constrained MCU; the table version is about eight times faster for 512 bytes of ROM. The last trick is universal: run the check over the whole received frame including its CRC and expect zero.",
  },
  tabs: [
    {
      lang: "C", k: "c", file: "crc16.c",
      run: "gcc -Wall crc16.c -o crc16 && ./crc16",
      src: String.raw`#include <stdint.h>
#include <stdio.h>

/* CRC-16/MODBUS — poly 0xA001 (reflected), init 0xFFFF, no final xor. */
uint16_t crc16_modbus(const uint8_t *data, uint16_t len)
{
    uint16_t crc = 0xFFFF;
    for (uint16_t i = 0; i < len; i++) {
        crc ^= data[i];
        for (uint8_t b = 0; b < 8; b++)
            crc = (crc & 1) ? (uint16_t)((crc >> 1) ^ 0xA001) : (uint16_t)(crc >> 1);
    }
    return crc;
}

/* Table-driven: ~8x faster, 512 bytes of ROM. Build it once at startup
   (or generate it at compile time) — do not compute it per frame. */
static uint16_t table[256];

void crc16_init(void)
{
    for (uint32_t n = 0; n < 256; n++) {
        uint16_t c = (uint16_t)n;
        for (uint8_t b = 0; b < 8; b++)
            c = (c & 1) ? (uint16_t)((c >> 1) ^ 0xA001) : (uint16_t)(c >> 1);
        table[n] = c;
    }
}

uint16_t crc16_fast(const uint8_t *data, uint16_t len)
{
    uint16_t crc = 0xFFFF;
    for (uint16_t i = 0; i < len; i++)
        crc = (uint16_t)((crc >> 8) ^ table[(crc ^ data[i]) & 0xFF]);
    return crc;
}

int main(void)
{
    /* A real Modbus request: read 3 holding registers from address 107. */
    uint8_t req[8] = { 0x01, 0x03, 0x00, 0x6B, 0x00, 0x03, 0, 0 };
    crc16_init();

    uint16_t crc = crc16_modbus(req, 6);
    req[6] = crc & 0xFF;        /* Modbus sends the LOW byte first */
    req[7] = crc >> 8;
    printf("crc = 0x%04X, frame:", crc);
    for (int i = 0; i < 8; i++) printf(" %02X", req[i]);
    printf("\n");

    /* Verification trick: run the CRC over the frame INCLUDING its own CRC
       and the result is zero. One comparison, no byte juggling. */
    printf("verify whole frame -> 0x%04X (expect 0x0000)\n", crc16_fast(req, 8));

    req[3] ^= 0x01;             /* flip one bit in the address */
    printf("after one flipped bit -> 0x%04X (non-zero = rejected)\n", crc16_fast(req, 8));
    return 0;
}`,
    },
    {
      lang: "Python", k: "py", file: "crc16.py",
      run: "python crc16.py",
      src: String.raw`def crc16_modbus(data: bytes) -> int:
    """poly 0xA001 reflected, init 0xFFFF, no final xor."""
    crc = 0xFFFF
    for byte in data:
        crc ^= byte
        for _ in range(8):
            crc = (crc >> 1) ^ 0xA001 if crc & 1 else crc >> 1
    return crc

def append_crc(pdu: bytes) -> bytes:
    crc = crc16_modbus(pdu)
    return pdu + bytes([crc & 0xFF, crc >> 8])       # low byte first

def check(frame: bytes) -> bool:
    """A frame is valid when the CRC over the whole thing (CRC included) is 0."""
    return len(frame) > 2 and crc16_modbus(frame) == 0

if __name__ == "__main__":
    frame = append_crc(bytes([0x01, 0x03, 0x00, 0x6B, 0x00, 0x03]))
    print("frame :", frame.hex(" "))                  # 01 03 00 6B 00 03 76 87
    print("valid :", check(frame))

    bad = bytearray(frame); bad[3] ^= 0x01            # flip one bit
    print("bad   :", check(bytes(bad)))

    # Swapping two bytes is invisible to a sum but not to a CRC — the whole
    # point of FR3. Try it both ways.
    swapped = bytearray(frame); swapped[2], swapped[3] = swapped[3], swapped[2]
    print("sum8 unchanged:", sum(frame[:6]) & 0xFF == sum(swapped[:6]) & 0xFF)
    print("crc  detects  :", not check(bytes(swapped)))`,
    },
    {
      lang: "Java", k: "java", file: "Crc16.java",
      run: "javac Crc16.java && java Crc16",
      src: String.raw`public class Crc16 {

    /** CRC-16/MODBUS. Note the int masking: Java has no unsigned short. */
    public static int modbus(byte[] data, int off, int len) {
        int crc = 0xFFFF;
        for (int i = off; i < off + len; i++) {
            crc ^= (data[i] & 0xFF);
            for (int b = 0; b < 8; b++) {
                crc = ((crc & 1) != 0) ? ((crc >> 1) ^ 0xA001) : (crc >> 1);
            }
        }
        return crc & 0xFFFF;
    }

    public static byte[] appendCrc(byte[] pdu) {
        int crc = modbus(pdu, 0, pdu.length);
        byte[] out = new byte[pdu.length + 2];
        System.arraycopy(pdu, 0, out, 0, pdu.length);
        out[pdu.length]     = (byte) (crc & 0xFF);      // low byte first
        out[pdu.length + 1] = (byte) (crc >> 8);
        return out;
    }

    public static boolean isValid(byte[] frame) {
        return frame.length > 2 && modbus(frame, 0, frame.length) == 0;
    }

    public static void main(String[] args) {
        byte[] frame = appendCrc(new byte[]{0x01, 0x03, 0x00, 0x6B, 0x00, 0x03});
        StringBuilder sb = new StringBuilder();
        for (byte b : frame) sb.append(String.format("%02X ", b));
        System.out.println("frame : " + sb.toString().trim());
        System.out.println("valid : " + isValid(frame));

        frame[3] ^= 0x01;
        System.out.println("flipped one bit, valid: " + isValid(frame));
    }
}`,
    },
  ],
};

/* ============ SR1 · pr4 — UART ============ */
CODE.pr4 = {
  note: {
    zh: "串口编程的两个坑都在这里:第一,read 返回的字节数是任意的,必须自己攒帧(FR1);第二,超时设置决定你的程序是「等一帧」还是「等到天荒地老」。C 版本用 termios 的 VMIN/VTIME,这两个值的组合语义是 POSIX 里最容易记错的一处,注释里写清楚了。",
    en: "Both classic serial pitfalls appear here. First, read returns an arbitrary number of bytes, so you assemble frames yourself (FR1). Second, the timeout settings decide whether your program waits for one frame or waits forever. The C version uses termios VMIN/VTIME, whose combined semantics are the most misremembered corner of POSIX — spelled out in the comments.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "uart_read.py",
      run: "pip install pyserial && python uart_read.py /dev/ttyUSB0",
      src: String.raw`import sys, time, serial          # pip install pyserial

port = sys.argv[1] if len(sys.argv) > 1 else "/dev/ttyUSB0"

ser = serial.Serial(
    port=port,
    baudrate=9600,
    bytesize=serial.EIGHTBITS,
    parity=serial.PARITY_NONE,     # 8N1 — the "N" here
    stopbits=serial.STOPBITS_ONE,
    timeout=0.2,                   # read() returns after this even if empty
    inter_byte_timeout=None,
)

bit_time   = 1.0 / ser.baudrate
char_time  = 11 * bit_time         # 1 start + 8 data + 1 stop, plus margin
silence_35 = 3.5 * char_time       # Modbus RTU frame boundary (FB1)
print("bit %.1f us | char %.2f ms | 3.5 chars %.2f ms"
      % (bit_time * 1e6, char_time * 1e3, silence_35 * 1e3))

def read_frame_by_silence(ser, max_len=256):
    """RTU-style framing: a frame ends when the bus has been quiet for
    3.5 character times. Workable on a PC only at low baud rates — at
    115200 that gap is 300 us and the OS scheduler cannot promise it."""
    buf = bytearray()
    last = time.monotonic()
    while True:
        chunk = ser.read(max_len - len(buf) or 1)
        now = time.monotonic()
        if chunk:
            buf += chunk
            last = now
        elif buf and (now - last) >= silence_35:
            return bytes(buf)
        elif not buf and (now - last) > 1.0:
            return b""                     # nothing at all: caller decides

ser.reset_input_buffer()                   # drop whatever arrived while idle
ser.write(bytes([0x01, 0x03, 0x00, 0x6B, 0x00, 0x03, 0x76, 0x87]))
frame = read_frame_by_silence(ser)
print("got:", frame.hex(" ") if frame else "(timeout)")
ser.close()`,
    },
    {
      lang: "C", k: "c", file: "uart_read.c",
      run: "gcc -Wall uart_read.c -o uart_read && ./uart_read /dev/ttyUSB0",
      src: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <fcntl.h>
#include <termios.h>

/* Open a serial port as 9600 8N1 raw. Every line that follows exists to
   undo a default that made sense for teletypes in 1975. */
static int open_serial(const char *dev, speed_t baud)
{
    int fd = open(dev, O_RDWR | O_NOCTTY);
    if (fd < 0) { perror("open"); return -1; }

    struct termios tty;
    if (tcgetattr(fd, &tty) != 0) { perror("tcgetattr"); close(fd); return -1; }

    cfsetispeed(&tty, baud);
    cfsetospeed(&tty, baud);

    tty.c_cflag &= ~PARENB;            /* no parity            (the N)  */
    tty.c_cflag &= ~CSTOPB;            /* one stop bit         (the 1)  */
    tty.c_cflag &= ~CSIZE;
    tty.c_cflag |=  CS8;               /* eight data bits      (the 8)  */
    tty.c_cflag &= ~CRTSCTS;           /* no hardware flow control      */
    tty.c_cflag |=  CREAD | CLOCAL;    /* enable receiver, ignore modem */

    tty.c_lflag &= ~(ICANON | ECHO | ECHOE | ISIG);   /* raw, not line mode */
    tty.c_iflag &= ~(IXON | IXOFF | IXANY);           /* no software flow   */
    tty.c_iflag &= ~(INLCR | ICRNL);                  /* do not mangle CR/LF */
    tty.c_oflag &= ~OPOST;                            /* raw output          */

    /* VMIN = 0, VTIME = 2 -> read() returns as soon as any byte arrives,
       or after 200 ms with nothing. VMIN > 0 with VTIME > 0 would instead
       start an INTER-BYTE timer, which is what you want for RTU framing. */
    tty.c_cc[VMIN]  = 0;
    tty.c_cc[VTIME] = 2;

    if (tcsetattr(fd, TCSANOW, &tty) != 0) { perror("tcsetattr"); close(fd); return -1; }
    tcflush(fd, TCIFLUSH);
    return fd;
}

int main(int argc, char **argv)
{
    const char *dev = (argc > 1) ? argv[1] : "/dev/ttyUSB0";
    int fd = open_serial(dev, B9600);
    if (fd < 0) return 1;

    const uint8_t req[] = { 0x01, 0x03, 0x00, 0x6B, 0x00, 0x03, 0x76, 0x87 };
    write(fd, req, sizeof req);
    tcdrain(fd);                        /* block until the last bit is out */

    uint8_t buf[256];
    size_t got = 0;
    /* Keep reading until a read() comes back empty: that empty read IS the
       inter-frame gap. Never assume one read() returns one frame. */
    for (;;) {
        ssize_t n = read(fd, buf + got, sizeof buf - got);
        if (n > 0) { got += (size_t)n; if (got == sizeof buf) break; }
        else break;
    }

    printf("got %zu bytes:", got);
    for (size_t i = 0; i < got; i++) printf(" %02X", buf[i]);
    printf("\n");
    close(fd);
    return 0;
}`,
    },
    {
      lang: "Java", k: "java", file: "UartRead.java",
      run: "javac -cp jSerialComm.jar UartRead.java && java -cp .:jSerialComm.jar UartRead",
      src: String.raw`import com.fazecast.jSerialComm.SerialPort;   // jSerialComm 2.x

public class UartRead {
    public static void main(String[] args) throws Exception {
        String name = args.length > 0 ? args[0] : "/dev/ttyUSB0";

        SerialPort port = SerialPort.getCommPort(name);
        port.setComPortParameters(9600, 8, SerialPort.ONE_STOP_BIT, SerialPort.NO_PARITY);
        // TIMED_READ + an inter-byte timeout is the closest Java gets to the
        // silence-delimited framing RTU expects.
        port.setComPortTimeouts(SerialPort.TIMEOUT_READ_SEMI_BLOCKING, 200, 0);

        if (!port.openPort()) { System.err.println("cannot open " + name); return; }

        double charMs = 11_000.0 / 9600;                 // one 8N1 character
        System.out.printf("char %.2f ms, 3.5 chars %.2f ms%n", charMs, 3.5 * charMs);

        byte[] req = {0x01, 0x03, 0x00, 0x6B, 0x00, 0x03, 0x76, (byte) 0x87};
        port.writeBytes(req, req.length);

        byte[] buf = new byte[256];
        int got = 0;
        while (true) {
            int n = port.readBytes(buf, buf.length - got, got);
            if (n <= 0) break;                            // the gap between frames
            got += n;
            if (got >= buf.length) break;
        }

        StringBuilder sb = new StringBuilder("got " + got + " bytes:");
        for (int i = 0; i < got; i++) sb.append(String.format(" %02X", buf[i]));
        System.out.println(sb);
        port.closePort();
    }
}`,
    },
  ],
};

/* ============ SR2 · pr5 — RS-485 ============ */
CODE.pr5 = {
  note: {
    zh: "半双工的全部难点是那一个引脚:发送前拉高 DE,发完之后——注意是「最后一位真的出去之后」——再拉低。tcdrain() 只保证内核缓冲清空,不保证 UART 移位寄存器空了,所以要么用内核的 RS485 支持(TIOCSRS485,由驱动精确控制),要么在 tcdrain 之后再等一到两个字符时间。这一段代码是本书最容易在示波器上验证的一段。",
    en: "The entire difficulty of half duplex is that one pin: raise DE before transmitting, lower it after — and 'after' means after the last bit has physically left, not after the write call returned. tcdrain() empties the kernel buffer without emptying the UART shift register, so either use the kernel's RS-485 support (TIOCSRS485, where the driver times it exactly) or wait one to two character times after tcdrain. This listing is the easiest one in the book to verify on an oscilloscope.",
  },
  tabs: [
    {
      lang: "C", k: "c", file: "rs485.c",
      run: "gcc -Wall rs485.c -o rs485 && sudo ./rs485 /dev/ttyS1",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <fcntl.h>
#include <termios.h>
#include <sys/ioctl.h>
#include <linux/serial.h>       /* struct serial_rs485, TIOCSRS485 */

/* Preferred: let the driver drive DE. The UART hardware knows exactly when
   the last stop bit leaves the shift register; your process does not. */
static int enable_kernel_rs485(int fd, int delay_before_us, int delay_after_us)
{
    struct serial_rs485 conf;
    memset(&conf, 0, sizeof conf);
    conf.flags = SER_RS485_ENABLED | SER_RS485_RTS_ON_SEND;
    /* SER_RS485_RTS_AFTER_SEND left clear: RTS goes low after the frame. */
    conf.delay_rts_before_send = delay_before_us / 1000;   /* milliseconds */
    conf.delay_rts_after_send  = delay_after_us  / 1000;
    if (ioctl(fd, TIOCSRS485, &conf) < 0) {
        perror("TIOCSRS485 (driver has no RS-485 support?)");
        return -1;
    }
    return 0;
}

/* Fallback: toggle DE from userspace. Works, but the turnaround is at the
   mercy of the scheduler — measure it before trusting it above 19200. */
static void write_half_duplex(int fd, const unsigned char *buf, size_t n, double bit_us)
{
    int flag = TIOCM_RTS;
    ioctl(fd, TIOCMBIS, &flag);          /* DE high: we are the driver now */

    write(fd, buf, n);
    tcdrain(fd);                          /* kernel buffer is empty ...     */
    usleep((useconds_t)(bit_us * 11 * 2));/* ... the shift register is not  */

    ioctl(fd, TIOCMBIC, &flag);          /* DE low: release the bus        */
}

int main(int argc, char **argv)
{
    const char *dev = (argc > 1) ? argv[1] : "/dev/ttyS1";
    int fd = open(dev, O_RDWR | O_NOCTTY);
    if (fd < 0) { perror("open"); return 1; }

    struct termios tty;
    tcgetattr(fd, &tty);
    cfsetispeed(&tty, B19200); cfsetospeed(&tty, B19200);
    tty.c_cflag &= ~(PARENB | CSTOPB | CSIZE | CRTSCTS);
    tty.c_cflag |= CS8 | CREAD | CLOCAL;
    tty.c_lflag &= ~(ICANON | ECHO | ISIG);
    tty.c_iflag &= ~(IXON | IXOFF | INLCR | ICRNL);
    tty.c_oflag &= ~OPOST;
    tty.c_cc[VMIN] = 0; tty.c_cc[VTIME] = 3;
    tcsetattr(fd, TCSANOW, &tty);

    double bit_us = 1e6 / 19200.0;                 /* 52 us per bit */
    printf("bit %.1f us, one char %.1f us\n", bit_us, bit_us * 11);

    unsigned char req[] = { 0x01, 0x03, 0x00, 0x6B, 0x00, 0x03, 0x76, 0x87 };

    if (enable_kernel_rs485(fd, 100, 100) == 0) {
        write(fd, req, sizeof req);                /* driver handles DE */
        tcdrain(fd);
    } else {
        write_half_duplex(fd, req, sizeof req, bit_us);
    }

    /* The slave must not answer before 3.5 character times of silence. */
    usleep((useconds_t)(bit_us * 11 * 3.5));

    unsigned char buf[256];
    ssize_t n = read(fd, buf, sizeof buf);
    printf("reply %zd bytes:", n);
    for (ssize_t i = 0; i < n; i++) printf(" %02X", buf[i]);
    printf("\n");
    close(fd);
    return 0;
}`,
    },
    {
      lang: "Python", k: "py", file: "rs485.py",
      run: "pip install pyserial && python rs485.py /dev/ttyUSB0",
      src: String.raw`import sys, time, serial
import serial.rs485                    # pyserial's RS-485 helper

port = sys.argv[1] if len(sys.argv) > 1 else "/dev/ttyUSB0"
BAUD = 19200

ser = serial.Serial(port, BAUD, timeout=0.2)

bit    = 1.0 / BAUD
char_t = 11 * bit
print("bit %.1f us | char %.2f ms | 3.5 chars %.2f ms"
      % (bit * 1e6, char_t * 1e3, 3.5 * char_t * 1e3))

# Option A — hand it to the driver (Linux only, needs a UART that supports it)
try:
    ser.rs485_mode = serial.rs485.RS485Settings(
        rts_level_for_tx=True,
        rts_level_for_rx=False,
        delay_before_tx=0.0001,        # 100 us for the transceiver to enable
        delay_before_rx=0.0001,        # release only after the last bit is out
    )
    driver_mode = True
except Exception as exc:               # not supported: fall back to Option B
    print("kernel RS-485 unavailable (%s), toggling RTS by hand" % exc)
    driver_mode = False

def send(frame):
    if driver_mode:
        ser.write(frame)
        ser.flush()
        return
    ser.rts = True                     # DE high
    ser.write(frame)
    ser.flush()                        # kernel buffer drained ...
    time.sleep(char_t * 2)             # ... shift register needs this much more
    ser.rts = False                    # DE low, release the bus

ser.reset_input_buffer()
send(bytes([0x01, 0x03, 0x00, 0x6B, 0x00, 0x03, 0x76, 0x87]))

time.sleep(3.5 * char_t)               # mandatory inter-frame silence
reply = ser.read(256)
print("reply:", reply.hex(" ") if reply else "(nothing — check A/B, "
      "termination, bias, and whether DE was released in time)")
ser.close()`,
    },
    {
      lang: "Java", k: "java", file: "Rs485.java",
      run: "javac -cp jSerialComm.jar Rs485.java && java -cp .:jSerialComm.jar Rs485",
      src: String.raw`import com.fazecast.jSerialComm.SerialPort;

/** Half-duplex RS-485 from Java. jSerialComm can ask the driver to drive
 *  DE via RTS; where the platform will not, we toggle RTS ourselves and
 *  pay for it with a hand-computed guard time. */
public class Rs485 {

    static final int BAUD = 19200;
    static final double CHAR_MS = 11_000.0 / BAUD;

    public static void main(String[] args) throws Exception {
        SerialPort p = SerialPort.getCommPort(args.length > 0 ? args[0] : "/dev/ttyUSB0");
        p.setComPortParameters(BAUD, 8, SerialPort.ONE_STOP_BIT, SerialPort.NO_PARITY);
        p.setComPortTimeouts(SerialPort.TIMEOUT_READ_SEMI_BLOCKING, 200, 0);
        if (!p.openPort()) { System.err.println("cannot open port"); return; }

        boolean driverMode = p.setRs485ModeParameters(
                true,      // enable RS-485 mode
                true,      // RTS high while transmitting
                true,      // let the driver release RTS after the last bit
                false,     // no RX-during-TX
                100, 100); // microseconds before / after

        byte[] req = {0x01, 0x03, 0x00, 0x6B, 0x00, 0x03, 0x76, (byte) 0x87};

        if (driverMode) {
            p.writeBytes(req, req.length);
        } else {
            p.setRTS();
            p.writeBytes(req, req.length);
            Thread.sleep((long) Math.ceil(CHAR_MS * 2));   // guard time
            p.clearRTS();
        }

        Thread.sleep((long) Math.ceil(CHAR_MS * 3.5));     // inter-frame silence

        byte[] buf = new byte[256];
        int n = Math.max(0, p.readBytes(buf, buf.length));
        StringBuilder sb = new StringBuilder("reply " + n + " bytes:");
        for (int i = 0; i < n; i++) sb.append(String.format(" %02X", buf[i]));
        System.out.println(sb);
        p.closePort();
    }
}`,
    },
  ],
};

/* ============ SR3 · pr6 — I²C / SPI ============ */
CODE.pr6 = {
  note: {
    zh: "同一颗传感器,三种总线视角。注意 I²C 版本里那个「写寄存器地址、重复起始、再读」的组合——这是几乎所有 I²C 器件的通用读法;而 SPI 版本没有任何应答机制,所以第一件事永远是读一个已知常量的 ID 寄存器,确认芯片真的在那儿。",
    en: "One sensor from three bus perspectives. Note the write-register-address, repeated-start, then-read pattern in the I²C listing — it is how nearly every I²C device is read. The SPI listing has no acknowledgement at all, which is why the first thing it does is read an ID register with a known constant to prove the chip is actually there.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "i2c_spi.py",
      run: "pip install smbus2 spidev && python i2c_spi.py",
      src: String.raw`from smbus2 import SMBus, i2c_msg      # pip install smbus2
import spidev                            # pip install spidev
import time

# ---------------- I2C: read a temperature from an LM75-style part --------
I2C_BUS, ADDR, REG_TEMP = 1, 0x48, 0x00

with SMBus(I2C_BUS) as bus:
    # write the register pointer, then a REPEATED START and read two bytes.
    # Doing it as one transaction matters: a STOP in between lets another
    # master interleave and move the pointer under you.
    write = i2c_msg.write(ADDR, [REG_TEMP])
    read  = i2c_msg.read(ADDR, 2)
    bus.i2c_rdwr(write, read)

    hi, lo = list(read)
    raw = (hi << 8 | lo) >> 5             # 11-bit, left aligned
    if raw & 0x400:                        # sign extend
        raw -= 0x800
    print("temperature: %.3f C" % (raw * 0.125))

# ---------------- scan the bus: which addresses answer? ------------------
with SMBus(I2C_BUS) as bus:
    found = []
    for addr in range(0x08, 0x78):
        try:
            bus.write_quick(addr)          # an address byte and nothing else
            found.append(hex(addr))
        except OSError:
            pass                           # NACK: nobody at that address
    print("devices:", found or "(none — check pull-ups and wiring)")

# ---------------- SPI: no ACK, so verify with a known ID -----------------
spi = spidev.SpiDev()
spi.open(0, 0)                             # bus 0, chip select 0
spi.max_speed_hz = 8_000_000
spi.mode = 0b00                            # CPOL=0, CPHA=0  (mode 0)

def spi_read(reg, n=1):
    # bit 7 set = read, for this family of parts
    resp = spi.xfer2([reg | 0x80] + [0x00] * n)
    return resp[1:]

who_am_i = spi_read(0x0F)[0]
print("WHO_AM_I = 0x%02X" % who_am_i)
if who_am_i in (0x00, 0xFF):
    # All zeros or all ones is what a floating MISO reads as — and both are
    # perfectly legal values, which is exactly the SPI trap.
    print("suspicious: chip may be absent, unpowered or on another CS")
spi.close()`,
    },
    {
      lang: "C", k: "c", file: "i2c_spi.c",
      run: "gcc -Wall i2c_spi.c -o i2c_spi && ./i2c_spi",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <fcntl.h>
#include <unistd.h>
#include <stdint.h>
#include <sys/ioctl.h>
#include <linux/i2c-dev.h>
#include <linux/i2c.h>
#include <linux/spi/spidev.h>

/* ---- I2C: one combined transaction (write pointer, repeated start, read) */
static int i2c_read_reg(const char *dev, uint8_t addr, uint8_t reg,
                        uint8_t *out, uint16_t len)
{
    int fd = open(dev, O_RDWR);
    if (fd < 0) { perror("open i2c"); return -1; }

    struct i2c_msg msgs[2] = {
        { .addr = addr, .flags = 0,        .len = 1,   .buf = &reg },
        { .addr = addr, .flags = I2C_M_RD, .len = len, .buf = out  },
    };
    struct i2c_rdwr_ioctl_data xfer = { .msgs = msgs, .nmsgs = 2 };

    int rc = ioctl(fd, I2C_RDWR, &xfer);
    close(fd);
    if (rc < 0) { perror("I2C_RDWR (NACK? nobody at that address?)"); return -1; }
    return 0;
}

/* ---- SPI: full duplex, one transfer, chip select handled by the driver */
static int spi_read_reg(const char *dev, uint8_t reg, uint8_t *out, uint16_t len)
{
    int fd = open(dev, O_RDWR);
    if (fd < 0) { perror("open spidev"); return -1; }

    uint8_t mode = SPI_MODE_0, bits = 8;
    uint32_t speed = 8000000;
    ioctl(fd, SPI_IOC_WR_MODE, &mode);
    ioctl(fd, SPI_IOC_WR_BITS_PER_WORD, &bits);
    ioctl(fd, SPI_IOC_WR_MAX_SPEED_HZ, &speed);

    uint8_t tx[16] = { (uint8_t)(reg | 0x80) }, rx[16] = { 0 };
    struct spi_ioc_transfer tr;
    memset(&tr, 0, sizeof tr);
    tr.tx_buf = (unsigned long)tx;
    tr.rx_buf = (unsigned long)rx;
    tr.len = (uint32_t)(len + 1);
    tr.speed_hz = speed;
    tr.bits_per_word = bits;

    int rc = ioctl(fd, SPI_IOC_MESSAGE(1), &tr);
    close(fd);
    if (rc < 1) { perror("SPI_IOC_MESSAGE"); return -1; }
    memcpy(out, rx + 1, len);            /* first byte is shifted out during the command */
    return 0;
}

int main(void)
{
    uint8_t t[2];
    if (i2c_read_reg("/dev/i2c-1", 0x48, 0x00, t, 2) == 0) {
        int raw = ((t[0] << 8) | t[1]) >> 5;
        if (raw & 0x400) raw -= 0x800;
        printf("i2c temperature: %.3f C\n", raw * 0.125);
    }

    uint8_t id = 0;
    if (spi_read_reg("/dev/spidev0.0", 0x0F, &id, 1) == 0) {
        printf("spi WHO_AM_I = 0x%02X%s\n", id,
               (id == 0x00 || id == 0xFF) ? "  <- floating MISO? no device?" : "");
    }
    return 0;
}`,
    },
    {
      lang: "Arduino C++", k: "c", file: "sensor.ino",
      run: "Arduino IDE / arduino-cli compile --fqbn esp32:esp32:esp32",
      src: String.raw`#include <Wire.h>
#include <SPI.h>

const uint8_t I2C_ADDR = 0x48;
const int     SPI_CS   = 5;

void setup() {
  Serial.begin(115200);

  Wire.begin();
  Wire.setClock(400000);          // 400 kHz: only legal if the rise time
                                  // stays under 300 ns — see the SR3 bench

  SPI.begin();
  pinMode(SPI_CS, OUTPUT);
  digitalWrite(SPI_CS, HIGH);     // chip select is active LOW: idle high
}

int16_t i2cReadTemp() {
  Wire.beginTransmission(I2C_ADDR);
  Wire.write(0x00);                       // register pointer
  // endTransmission(false) sends a REPEATED START instead of a STOP, so no
  // other master can slip in between the pointer write and the read.
  if (Wire.endTransmission(false) != 0) {
    Serial.println("no ACK — wrong address, or no pull-ups");
    return INT16_MIN;
  }
  Wire.requestFrom((int)I2C_ADDR, 2);
  if (Wire.available() < 2) return INT16_MIN;
  uint8_t hi = Wire.read(), lo = Wire.read();
  int16_t raw = ((hi << 8) | lo) >> 5;
  if (raw & 0x400) raw -= 0x800;
  return raw;                              // units of 0.125 C
}

uint8_t spiReadReg(uint8_t reg) {
  SPI.beginTransaction(SPISettings(8000000, MSBFIRST, SPI_MODE0));
  digitalWrite(SPI_CS, LOW);
  SPI.transfer(reg | 0x80);                // bit 7 = read
  uint8_t v = SPI.transfer(0x00);          // clock out a dummy byte to clock in data
  digitalWrite(SPI_CS, HIGH);
  SPI.endTransaction();
  return v;
}

void loop() {
  int16_t raw = i2cReadTemp();
  if (raw != INT16_MIN) Serial.printf("temp %.3f C\n", raw * 0.125);

  uint8_t id = spiReadReg(0x0F);
  Serial.printf("WHO_AM_I 0x%02X%s\n", id,
                (id == 0x00 || id == 0xFF) ? "  (nothing there?)" : "");
  delay(1000);
}`,
    },
  ],
};

/* ============ FB1 · pr7 — Modbus RTU ============ */
CODE.pr7 = {
  note: {
    zh: "先手写一遍再用库,是理解 Modbus 最快的路。三段代码都做同一件事:拼请求、算 CRC、发出去、按 3.5 字符静默收帧、校验从站地址与功能码、区分正常响应与异常响应。请特别注意异常处理那几行——把异常码当成失败重试,是现场最常见的误诊。",
    en: "Writing it by hand once before reaching for a library is the fastest way to understand Modbus. All three listings do the same job: build the request, compute the CRC, transmit, receive by the 3.5-character silence, verify the slave address and function code, and separate a normal response from an exception. Watch the exception branch — treating an exception code as a failure to retry is the most common misdiagnosis in the field.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "modbus_rtu.py",
      run: "pip install pyserial && python modbus_rtu.py /dev/ttyUSB0",
      src: String.raw`import sys, time, struct, serial

EXCEPTIONS = {
    0x01: "illegal function",
    0x02: "illegal data address",      # the register does not exist here
    0x03: "illegal data value",        # quantity out of range
    0x04: "slave device failure",
    0x06: "slave device busy",
}

def crc16(data: bytes) -> int:
    crc = 0xFFFF
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = (crc >> 1) ^ 0xA001 if crc & 1 else crc >> 1
    return crc

def build_read_holding(slave: int, start: int, qty: int) -> bytes:
    pdu = struct.pack(">BBHH", slave, 0x03, start, qty)
    c = crc16(pdu)
    return pdu + bytes([c & 0xFF, c >> 8])       # low byte first

def read_holding(ser, slave, start, qty, retries=2):
    """start is the WIRE address: register 40108 in the manual is 107 here."""
    req = build_read_holding(slave, start, qty)
    char_t = 11.0 / ser.baudrate
    for attempt in range(retries + 1):
        ser.reset_input_buffer()
        ser.write(req)
        ser.flush()
        time.sleep(3.5 * char_t)                 # mandatory inter-frame gap

        head = ser.read(3)
        if len(head) < 3:
            continue                             # timeout: retry
        addr, func = head[0], head[1]

        if func & 0x80:                          # exception response
            rest = ser.read(2)
            code = head[2]
            raise IOError("slave %d: exception 0x%02X (%s)"
                          % (addr, code, EXCEPTIONS.get(code, "unknown")))

        body = ser.read(head[2] + 2)             # data + CRC
        frame = head + body
        if crc16(frame) != 0:
            continue                             # bad CRC: retry, do not raise
        if addr != slave or func != 0x03:
            continue                             # somebody else's reply
        return list(struct.unpack(">%dH" % qty, frame[3:3 + qty * 2]))
    raise IOError("no valid reply from slave %d after %d attempts" % (slave, retries + 1))

if __name__ == "__main__":
    port = sys.argv[1] if len(sys.argv) > 1 else "/dev/ttyUSB0"
    ser = serial.Serial(port, 9600, timeout=0.3)
    print("request:", build_read_holding(1, 107, 3).hex(" "))
    try:
        print("registers:", read_holding(ser, slave=1, start=107, qty=3))
    except IOError as e:
        print("error:", e)      # an exception code is an ANSWER, not a timeout
    ser.close()`,
    },
    {
      lang: "C", k: "c", file: "modbus_rtu.c",
      run: "gcc -Wall modbus_rtu.c -o modbus_rtu && ./modbus_rtu",
      src: String.raw`#include <stdint.h>
#include <stdio.h>
#include <string.h>

/* Building and validating an RTU frame, with no serial port in sight so it
   can be unit tested. This is how protocol code should be structured:
   the parser must not need hardware to run. */

uint16_t crc16_modbus(const uint8_t *d, uint16_t n)
{
    uint16_t crc = 0xFFFF;
    for (uint16_t i = 0; i < n; i++) {
        crc ^= d[i];
        for (uint8_t b = 0; b < 8; b++)
            crc = (crc & 1) ? (uint16_t)((crc >> 1) ^ 0xA001) : (uint16_t)(crc >> 1);
    }
    return crc;
}

uint16_t mb_build_read_holding(uint8_t *out, uint8_t slave, uint16_t start, uint16_t qty)
{
    out[0] = slave;
    out[1] = 0x03;
    out[2] = start >> 8;  out[3] = start & 0xFF;
    out[4] = qty   >> 8;  out[5] = qty   & 0xFF;
    uint16_t crc = crc16_modbus(out, 6);
    out[6] = crc & 0xFF;                 /* low byte first, unlike everything
                                            else in Modbus, which is big endian */
    out[7] = crc >> 8;
    return 8;
}

typedef enum { MB_OK, MB_CRC, MB_ADDR, MB_EXCEPTION, MB_SHORT } mb_status_t;

mb_status_t mb_parse_read_holding(const uint8_t *f, uint16_t n, uint8_t slave,
                                  uint16_t *regs, uint16_t max, uint16_t *count,
                                  uint8_t *exception)
{
    if (n < 5) return MB_SHORT;
    if (crc16_modbus(f, n) != 0) return MB_CRC;      /* whole frame must sum to 0 */
    if (f[0] != slave) return MB_ADDR;               /* somebody else answered */

    if (f[1] & 0x80) { *exception = f[2]; return MB_EXCEPTION; }

    uint16_t bytes = f[2];
    if (bytes / 2 > max || n < bytes + 5) return MB_SHORT;
    for (uint16_t i = 0; i < bytes / 2; i++)
        regs[i] = (uint16_t)(f[3 + i * 2] << 8) | f[4 + i * 2];
    *count = bytes / 2;
    return MB_OK;
}

int main(void)
{
    uint8_t req[8];
    mb_build_read_holding(req, 1, 107, 3);
    printf("request:");
    for (int i = 0; i < 8; i++) printf(" %02X", req[i]);
    printf("\n");

    /* A normal response carrying 2350, 2367, 2384 */
    uint8_t resp[11] = { 0x01, 0x03, 0x06, 0x09, 0x2E, 0x09, 0x3F, 0x09, 0x50, 0, 0 };
    uint16_t c = crc16_modbus(resp, 9);
    resp[9] = c & 0xFF; resp[10] = c >> 8;

    uint16_t regs[8], count = 0; uint8_t exc = 0;
    switch (mb_parse_read_holding(resp, 11, 1, regs, 8, &count, &exc)) {
    case MB_OK:
        for (uint16_t i = 0; i < count; i++) printf("reg[%u] = %u\n", i, regs[i]);
        break;
    case MB_EXCEPTION: printf("exception 0x%02X\n", exc); break;
    case MB_CRC:       printf("bad CRC\n"); break;
    case MB_ADDR:      printf("reply from the wrong slave\n"); break;
    default:           printf("short frame\n"); break;
    }
    return 0;
}`,
    },
    {
      lang: "Java", k: "java", file: "ModbusRtu.java",
      run: "javac -cp jSerialComm.jar ModbusRtu.java && java -cp .:jSerialComm.jar ModbusRtu",
      src: String.raw`import com.fazecast.jSerialComm.SerialPort;

public class ModbusRtu {

    static int crc16(byte[] d, int len) {
        int crc = 0xFFFF;
        for (int i = 0; i < len; i++) {
            crc ^= (d[i] & 0xFF);
            for (int b = 0; b < 8; b++)
                crc = ((crc & 1) != 0) ? ((crc >> 1) ^ 0xA001) : (crc >> 1);
        }
        return crc & 0xFFFF;
    }

    static byte[] buildReadHolding(int slave, int start, int qty) {
        byte[] f = new byte[8];
        f[0] = (byte) slave;
        f[1] = 0x03;
        f[2] = (byte) (start >> 8); f[3] = (byte) start;
        f[4] = (byte) (qty >> 8);   f[5] = (byte) qty;
        int crc = crc16(f, 6);
        f[6] = (byte) (crc & 0xFF); f[7] = (byte) (crc >> 8);
        return f;
    }

    static int[] readHolding(SerialPort p, int slave, int start, int qty) throws Exception {
        double charMs = 11_000.0 / 9600;
        p.writeBytes(buildReadHolding(slave, start, qty), 8);
        Thread.sleep((long) Math.ceil(3.5 * charMs));

        byte[] buf = new byte[256];
        int n = 0, r;
        while ((r = p.readBytes(buf, buf.length - n, n)) > 0) n += r;
        if (n < 5) throw new java.io.IOException("timeout: no reply from slave " + slave);

        byte[] frame = java.util.Arrays.copyOf(buf, n);
        if (crc16(frame, n) != 0) throw new java.io.IOException("CRC mismatch");
        if ((frame[0] & 0xFF) != slave) throw new java.io.IOException("reply from slave " + (frame[0] & 0xFF));

        if ((frame[1] & 0x80) != 0) {
            // This is the device ANSWERING, not failing. Do not retry blindly.
            throw new java.io.IOException("exception code 0x" + Integer.toHexString(frame[2] & 0xFF));
        }

        int bytes = frame[2] & 0xFF;
        int[] regs = new int[bytes / 2];
        for (int i = 0; i < regs.length; i++)
            regs[i] = ((frame[3 + i * 2] & 0xFF) << 8) | (frame[4 + i * 2] & 0xFF);
        return regs;
    }

    public static void main(String[] args) throws Exception {
        SerialPort p = SerialPort.getCommPort(args.length > 0 ? args[0] : "/dev/ttyUSB0");
        p.setComPortParameters(9600, 8, SerialPort.ONE_STOP_BIT, SerialPort.NO_PARITY);
        p.setComPortTimeouts(SerialPort.TIMEOUT_READ_SEMI_BLOCKING, 300, 0);
        if (!p.openPort()) { System.err.println("cannot open port"); return; }
        try {
            int[] regs = readHolding(p, 1, 107, 3);
            for (int i = 0; i < regs.length; i++) System.out.println("reg[" + i + "] = " + regs[i]);
        } catch (Exception e) {
            System.out.println("error: " + e.getMessage());
        } finally {
            p.closePort();
        }
    }
}`,
    },
  ],
};

/* ============ FB2 · pr8 — Modbus TCP ============ */
CODE.pr8 = {
  note: {
    zh: "Modbus TCP 与 RTU 的差别只有两处:去掉 CRC(TCP 已经保证完整性),前面加七字节 MBAP 头。真正需要注意的是事务 ID——它是你区分「这条响应对应哪条请求」的唯一依据,在有并发或网关排队时必须校验,否则你会把 A 设备的数据写进 B 设备的记录里。",
    en: "Modbus TCP differs from RTU in exactly two ways: the CRC is gone (TCP already guarantees integrity) and a seven-byte MBAP header is prefixed. The part that deserves attention is the transaction id — the only way to tell which response belongs to which request. Verify it whenever there is concurrency or a queueing gateway, or you will file device A's data under device B.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "modbus_tcp.py",
      run: "python modbus_tcp.py 192.168.1.50",
      src: String.raw`import socket, struct, sys, itertools

class ModbusTcp:
    """MBAP header: transaction id | protocol id | length | unit id."""

    def __init__(self, host, port=502, timeout=2.0):
        self.sock = socket.create_connection((host, port), timeout)
        self.sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)   # NW2
        self.tid = itertools.count(1)

    def _txn(self, unit, pdu):
        tid = next(self.tid) & 0xFFFF
        header = struct.pack(">HHHB", tid, 0, len(pdu) + 1, unit)
        self.sock.sendall(header + pdu)

        head = self._recv_exact(7)
        rtid, proto, length, runit = struct.unpack(">HHHB", head)
        body = self._recv_exact(length - 1)

        if rtid != tid:
            # A late reply to a previous request, or a gateway mixing streams.
            raise IOError("transaction id %d, expected %d" % (rtid, tid))
        if proto != 0:
            raise IOError("not Modbus (protocol id %d)" % proto)
        if body[0] & 0x80:
            raise IOError("exception 0x%02X" % body[1])
        return body

    def _recv_exact(self, n):
        buf = b""
        while len(buf) < n:
            chunk = self.sock.recv(n - len(buf))
            if not chunk:
                raise ConnectionError("closed by peer")
            buf += chunk
        return buf

    def read_holding(self, unit, start, qty):
        body = self._txn(unit, struct.pack(">BHH", 0x03, start, qty))
        count = body[1]
        return list(struct.unpack(">%dH" % (count // 2), body[2:2 + count]))

    def write_register(self, unit, addr, value):
        self._txn(unit, struct.pack(">BHH", 0x06, addr, value))

    def close(self):
        self.sock.close()

if __name__ == "__main__":
    host = sys.argv[1] if len(sys.argv) > 1 else "127.0.0.1"
    mb = ModbusTcp(host)
    try:
        # Merge scattered registers into ONE contiguous read: the fixed cost
        # of a transaction dwarfs the per-register cost. See the FB2 bench.
        print("40108..40110:", mb.read_holding(unit=1, start=107, qty=3))
    except IOError as e:
        print("error:", e)
    finally:
        mb.close()`,
    },
    {
      lang: "Java", k: "java", file: "ModbusTcp.java",
      run: "javac ModbusTcp.java && java ModbusTcp 192.168.1.50",
      src: String.raw`import java.io.*;
import java.net.Socket;

public class ModbusTcp implements AutoCloseable {

    private final Socket sock;
    private final DataInputStream in;
    private final DataOutputStream out;
    private int tid = 0;

    public ModbusTcp(String host, int port) throws IOException {
        sock = new Socket(host, port);
        sock.setTcpNoDelay(true);           // small request/response: mandatory
        sock.setSoTimeout(2000);            // never block forever on a device
        in  = new DataInputStream(new BufferedInputStream(sock.getInputStream()));
        out = new DataOutputStream(new BufferedOutputStream(sock.getOutputStream()));
    }

    private byte[] transact(int unit, byte[] pdu) throws IOException {
        int myTid = (++tid) & 0xFFFF;
        out.writeShort(myTid);              // transaction id
        out.writeShort(0);                  // protocol id: always 0 for Modbus
        out.writeShort(pdu.length + 1);     // length: unit id + PDU
        out.writeByte(unit);
        out.write(pdu);
        out.flush();

        int rtid = in.readUnsignedShort();
        int proto = in.readUnsignedShort();
        int len = in.readUnsignedShort();
        in.readUnsignedByte();              // unit id echoed back
        byte[] body = new byte[len - 1];
        in.readFully(body);

        if (rtid != myTid) throw new IOException("transaction id " + rtid + ", expected " + myTid);
        if (proto != 0) throw new IOException("protocol id " + proto);
        if ((body[0] & 0x80) != 0)
            throw new IOException("exception 0x" + Integer.toHexString(body[1] & 0xFF));
        return body;
    }

    public int[] readHolding(int unit, int start, int qty) throws IOException {
        ByteArrayOutputStream pdu = new ByteArrayOutputStream();
        DataOutputStream d = new DataOutputStream(pdu);
        d.writeByte(0x03); d.writeShort(start); d.writeShort(qty);

        byte[] body = transact(unit, pdu.toByteArray());
        int count = body[1] & 0xFF;
        int[] regs = new int[count / 2];
        for (int i = 0; i < regs.length; i++)
            regs[i] = ((body[2 + i * 2] & 0xFF) << 8) | (body[3 + i * 2] & 0xFF);
        return regs;
    }

    @Override public void close() throws IOException { sock.close(); }

    public static void main(String[] args) throws Exception {
        String host = args.length > 0 ? args[0] : "127.0.0.1";
        try (ModbusTcp mb = new ModbusTcp(host, 502)) {
            int[] regs = mb.readHolding(1, 107, 3);
            for (int i = 0; i < regs.length; i++) System.out.println("reg[" + i + "] = " + regs[i]);
        } catch (IOException e) {
            System.out.println("error: " + e.getMessage());
        }
    }
}`,
    },
    {
      lang: "C", k: "c", file: "modbus_tcp.c",
      run: "gcc -Wall modbus_tcp.c -o modbus_tcp && ./modbus_tcp 192.168.1.50",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <stdint.h>
#include <unistd.h>
#include <arpa/inet.h>
#include <sys/socket.h>
#include <netinet/tcp.h>

static int recv_exact(int fd, uint8_t *buf, size_t n)
{
    size_t got = 0;
    while (got < n) {
        ssize_t r = recv(fd, buf + got, n - got, 0);
        if (r <= 0) return -1;
        got += (size_t)r;
    }
    return 0;
}

int main(int argc, char **argv)
{
    const char *host = (argc > 1) ? argv[1] : "127.0.0.1";

    int fd = socket(AF_INET, SOCK_STREAM, 0);
    struct sockaddr_in a; memset(&a, 0, sizeof a);
    a.sin_family = AF_INET;
    a.sin_port = htons(502);
    inet_pton(AF_INET, host, &a.sin_addr);
    if (connect(fd, (struct sockaddr *)&a, sizeof a) < 0) { perror("connect"); return 1; }

    int one = 1;
    setsockopt(fd, IPPROTO_TCP, TCP_NODELAY, &one, sizeof one);   /* see NW2 */

    /* MBAP + PDU: read 3 holding registers from wire address 107 */
    uint16_t tid = 1;
    uint8_t req[12] = {
        (uint8_t)(tid >> 8), (uint8_t)tid,   /* transaction id */
        0x00, 0x00,                           /* protocol id (always 0)   */
        0x00, 0x06,                           /* length: unit + PDU       */
        0x01,                                 /* unit id                  */
        0x03, 0x00, 0x6B, 0x00, 0x03          /* PDU, no CRC on TCP       */
    };
    send(fd, req, sizeof req, 0);

    uint8_t head[7];
    if (recv_exact(fd, head, 7) < 0) { printf("no reply\n"); close(fd); return 1; }
    uint16_t rtid = (uint16_t)(head[0] << 8) | head[1];
    uint16_t len  = (uint16_t)(head[4] << 8) | head[5];

    uint8_t body[256];
    if (len < 2 || len - 1 > (int)sizeof body || recv_exact(fd, body, len - 1) < 0) {
        printf("truncated\n"); close(fd); return 1;
    }
    if (rtid != tid) { printf("stale reply (tid %u)\n", rtid); close(fd); return 1; }
    if (body[0] & 0x80) { printf("exception 0x%02X\n", body[1]); close(fd); return 1; }

    uint8_t count = body[1];
    for (uint8_t i = 0; i < count / 2; i++)
        printf("reg[%u] = %u\n", i, (unsigned)((body[2 + i * 2] << 8) | body[3 + i * 2]));

    close(fd);
    return 0;
}`,
    },
  ],
};

/* ============ FB3 · pr9 — CAN ============ */
CODE.pr9 = {
  note: {
    zh: "SocketCAN 把 CAN 变成了一个普通的 socket,这是 Linux 上最舒服的一处设计。注意两件事:第一,ID 就是优先级,所以给周期性控制报文分配小 ID;第二,发送成功只意味着「仲裁赢了并且没有节点报错」,不代表有人处理了它——CAN 没有应用层确认,这层语义要 CANopen 或者你自己来加。",
    en: "SocketCAN turns CAN into an ordinary socket, one of the more comfortable designs in Linux. Two things to note: the identifier is the priority, so periodic control frames get low ids; and a successful transmit means only that arbitration was won and no node flagged an error, never that anybody acted on it — CAN has no application-level acknowledgement, and that layer is CANopen's job, or yours.",
  },
  tabs: [
    {
      lang: "C", k: "c", file: "socketcan.c",
      run: "sudo ip link set can0 type can bitrate 500000 && sudo ip link set up can0 && gcc socketcan.c -o can && ./can can0",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <net/if.h>
#include <sys/ioctl.h>
#include <sys/socket.h>
#include <linux/can.h>
#include <linux/can/raw.h>

int main(int argc, char **argv)
{
    const char *ifname = (argc > 1) ? argv[1] : "can0";

    int s = socket(PF_CAN, SOCK_RAW, CAN_RAW);
    if (s < 0) { perror("socket"); return 1; }

    struct ifreq ifr;
    strncpy(ifr.ifr_name, ifname, IFNAMSIZ - 1);
    ifr.ifr_name[IFNAMSIZ - 1] = 0;
    if (ioctl(s, SIOCGIFINDEX, &ifr) < 0) { perror("SIOCGIFINDEX"); return 1; }

    struct sockaddr_can addr;
    memset(&addr, 0, sizeof addr);
    addr.can_family = AF_CAN;
    addr.can_ifindex = ifr.ifr_ifindex;
    if (bind(s, (struct sockaddr *)&addr, sizeof addr) < 0) { perror("bind"); return 1; }

    /* Receive only what we care about: the kernel filters, not our loop.
       mask 0x7F0 means "match 0x180..0x18F". Filtering in the kernel is what
       keeps a busy bus from waking your process thousands of times a second. */
    struct can_filter rf[1];
    rf[0].can_id   = 0x180;
    rf[0].can_mask = 0x7F0;
    setsockopt(s, SOL_CAN_RAW, CAN_RAW_FILTER, &rf, sizeof rf);

    /* Transmit: identifier 0x100 is HIGH priority — lower id wins arbitration. */
    struct can_frame tx;
    memset(&tx, 0, sizeof tx);
    tx.can_id  = 0x100;                    /* | CAN_EFF_FLAG for a 29-bit id */
    tx.can_dlc = 4;
    tx.data[0] = 0x12; tx.data[1] = 0x34;
    tx.data[2] = 0x56; tx.data[3] = 0x78;
    if (write(s, &tx, sizeof tx) != sizeof tx) perror("write");

    /* Receive loop */
    for (int i = 0; i < 10; i++) {
        struct can_frame rx;
        ssize_t n = read(s, &rx, sizeof rx);
        if (n < (ssize_t)sizeof rx) { perror("read"); break; }

        if (rx.can_id & CAN_ERR_FLAG) {    /* an error frame, not data */
            printf("bus error, flags 0x%08X\n", rx.can_id & CAN_ERR_MASK);
            continue;
        }
        printf("id 0x%03X dlc %u:", rx.can_id & CAN_SFF_MASK, rx.can_dlc);
        for (int k = 0; k < rx.can_dlc; k++) printf(" %02X", rx.data[k]);
        printf("\n");
    }
    close(s);
    return 0;
}`,
    },
    {
      lang: "Python", k: "py", file: "can_demo.py",
      run: "pip install python-can && python can_demo.py can0",
      src: String.raw`import sys, time, can          # pip install python-can

channel = sys.argv[1] if len(sys.argv) > 1 else "can0"
bus = can.interface.Bus(channel=channel, bustype="socketcan")

# --- send a periodic frame; the identifier IS the priority ---------------
torque = can.Message(arbitration_id=0x100, is_extended_id=False,
                     data=[0x12, 0x34, 0x56, 0x78])
task = bus.send_periodic(torque, period=0.010)      # every 10 ms, in the kernel

# --- receive with a kernel-side filter -----------------------------------
bus.set_filters([{"can_id": 0x180, "can_mask": 0x7F0, "extended": False}])

deadline = time.time() + 2.0
while time.time() < deadline:
    msg = bus.recv(timeout=0.5)
    if msg is None:
        print("no frame in 500 ms — is the bus terminated? is anyone else on it?")
        continue
    if msg.is_error_frame:
        print("error frame:", msg)
        continue
    print("0x%03X [%d] %s" % (msg.arbitration_id, msg.dlc, msg.data.hex(" ")))

task.stop()

# --- CANopen: an SDO upload (read object 0x1018:1, vendor id) ------------
# CANopen puts a request/response layer on top of raw CAN. Node 5 listens on
# 0x600+5 and answers on 0x580+5.
node = 5
sdo_req = can.Message(arbitration_id=0x600 + node, is_extended_id=False,
                      data=[0x40, 0x18, 0x10, 0x01, 0, 0, 0, 0])
bus.send(sdo_req)
reply = bus.recv(timeout=1.0)
if reply and reply.arbitration_id == 0x580 + node:
    if reply.data[0] == 0x80:
        print("SDO abort code 0x%08X" % int.from_bytes(reply.data[4:], "little"))
    else:
        print("vendor id = 0x%08X" % int.from_bytes(reply.data[4:], "little"))
bus.shutdown()`,
    },
    {
      lang: "Shell", k: "sh", file: "can_setup.sh",
      run: "bash can_setup.sh",
      src: String.raw`#!/usr/bin/env bash
# Bring up a CAN interface and look at the bus before writing any code.
# On a strange bus this is always the first five minutes.

IF=can0
BITRATE=500000

sudo ip link set $IF down 2>/dev/null
sudo ip link set $IF type can bitrate $BITRATE restart-ms 100
sudo ip link set $IF up

# What the controller thinks of the bus. error-warning / error-passive /
# bus-off here means the physical layer is wrong: termination, wiring, or a
# bitrate mismatch. No amount of application code fixes any of those.
ip -details -statistics link show $IF

# Watch everything, with timestamps, decoding nothing.
candump -ta $IF &
CAP=$!
sleep 3
kill $CAP

# Send one frame: id 0x100, four data bytes.
cansend $IF 100#12345678

# Bus load: how much of the 500 kbit/s is actually used?
canbusload $IF@$BITRATE -r -t -b -c

# A virtual bus for testing with no hardware at all — this is how you write
# and test CAN code on a laptop.
sudo modprobe vcan
sudo ip link add dev vcan0 type vcan 2>/dev/null
sudo ip link set up vcan0
echo "vcan0 is up: run your application against it with no transceiver"`,
    },
  ],
};

/* ============ NW1 · pr10 — encapsulation ============ */
CODE.pr10 = {
  note: {
    zh: "第一段代码抓真实的包并把每一层的头拆开——这是把「分层」从图变成字节的最快方法。第二段用纯 Java 解析一段十六进制,不需要 root 也不需要抓包权限,适合放进单元测试。注意两段代码都在算「有效载荷占比」:这个数字决定了合批和换编码能给你省多少钱。",
    en: "The first listing captures real packets and takes each layer's header apart — the fastest way to turn 'layering' from a diagram into bytes. The second parses a hex string in pure Java, needing neither root nor capture permission, which makes it unit-testable. Both compute the payload ratio, the number that decides how much batching and a smaller encoding are worth.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "sniff.py",
      run: "sudo python sniff.py    # Linux, needs CAP_NET_RAW",
      src: String.raw`import socket, struct

# AF_PACKET gives us the frame exactly as it appears on the wire, headers
# and all. This is what tcpdump does, minus thirty years of polish.
s = socket.socket(socket.AF_PACKET, socket.SOCK_RAW, socket.ntohs(0x0003))

def parse(frame):
    # --- Ethernet: 14 bytes ---------------------------------------------
    dst, src, ethertype = struct.unpack("!6s6sH", frame[:14])
    if ethertype == 0x8100:                        # VLAN tag: 4 more bytes
        ethertype = struct.unpack("!H", frame[16:18])[0]
        off = 18
    else:
        off = 14
    if ethertype != 0x0800:                        # not IPv4
        return None

    # --- IPv4: 20 bytes unless options are present -----------------------
    ver_ihl, tos, total_len, ident, flags_frag, ttl, proto, csum, sip, dip = \
        struct.unpack("!BBHHHBBH4s4s", frame[off:off + 20])
    ihl = (ver_ihl & 0x0F) * 4
    frag_off = flags_frag & 0x1FFF
    more_frags = bool(flags_frag & 0x2000)
    dont_frag = bool(flags_frag & 0x4000)
    l4 = off + ihl

    # --- UDP / TCP -------------------------------------------------------
    if proto == 17:
        sport, dport, ulen, _ = struct.unpack("!HHHH", frame[l4:l4 + 8])
        payload = ulen - 8
        l4name, hlen = "UDP", 8
    elif proto == 6:
        sport, dport = struct.unpack("!HH", frame[l4:l4 + 4])
        data_off = (frame[l4 + 12] >> 4) * 4
        payload = total_len - ihl - data_off
        l4name, hlen = "TCP", data_off
    else:
        return None

    wire = len(frame) + 8 + 12          # preamble + interframe gap
    return dict(src=socket.inet_ntoa(sip), dst=socket.inet_ntoa(dip),
                sport=sport, dport=dport, proto=l4name,
                payload=payload, headers=off + ihl + hlen,
                wire=wire, ratio=payload / wire if wire else 0,
                frag=(frag_off or more_frags), df=dont_frag)

for _ in range(20):
    frame = s.recvfrom(65535)[0]
    p = parse(frame)
    if not p:
        continue
    print("%s:%d -> %s:%d  %s  payload %d B, headers %d B, wire %d B (%.0f%% useful)%s"
          % (p["src"], p["sport"], p["dst"], p["dport"], p["proto"],
             p["payload"], p["headers"], p["wire"], p["ratio"] * 100,
             "  [FRAGMENT]" if p["frag"] else ""))`,
    },
    {
      lang: "Java", k: "java", file: "PacketParse.java",
      run: "javac PacketParse.java && java PacketParse",
      src: String.raw`import java.nio.ByteBuffer;

/** Parse a captured frame from a hex string: no root, no libpcap, and it
 *  runs in a unit test. Paste bytes out of Wireshark and assert on them. */
public class PacketParse {

    public static void main(String[] args) {
        // Ethernet + IPv4 + UDP carrying 12 bytes of payload.
        String hex =
            "aabbccddeeff112233445566 0800" +                       // Ethernet
            "4500 0028 1c46 4000 4011 0000 c0a80164 c0a801c8" +     // IPv4
            "1f90 1f91 0014 0000" +                                 // UDP
            "0102030405060708090a0b0c";                             // payload

        byte[] frame = fromHex(hex);
        ByteBuffer b = ByteBuffer.wrap(frame);                      // big endian

        b.position(12);
        int ethertype = b.getShort() & 0xFFFF;
        int off = 14;
        if (ethertype == 0x8100) { b.position(16); ethertype = b.getShort() & 0xFFFF; off = 18; }
        if (ethertype != 0x0800) { System.out.println("not IPv4"); return; }

        int verIhl = frame[off] & 0xFF;
        int ihl = (verIhl & 0x0F) * 4;
        int totalLen = ((frame[off + 2] & 0xFF) << 8) | (frame[off + 3] & 0xFF);
        int flagsFrag = ((frame[off + 6] & 0xFF) << 8) | (frame[off + 7] & 0xFF);
        boolean dontFragment = (flagsFrag & 0x4000) != 0;
        boolean moreFragments = (flagsFrag & 0x2000) != 0;
        int proto = frame[off + 9] & 0xFF;

        int l4 = off + ihl;
        int payload, headers;
        if (proto == 17) {                       // UDP
            int ulen = ((frame[l4 + 4] & 0xFF) << 8) | (frame[l4 + 5] & 0xFF);
            payload = ulen - 8;
            headers = off + ihl + 8;
        } else if (proto == 6) {                 // TCP
            int dataOff = ((frame[l4 + 12] & 0xFF) >> 4) * 4;
            payload = totalLen - ihl - dataOff;
            headers = off + ihl + dataOff;
        } else { System.out.println("protocol " + proto); return; }

        int wire = frame.length + 4 + 8 + 12;    // FCS + preamble + gap
        System.out.printf("payload %d B, headers %d B, on the wire %d B -> %.1f%% useful%n",
                payload, headers, wire, 100.0 * payload / wire);
        System.out.println("DF=" + dontFragment + " MF=" + moreFragments);

        // What a 1500-byte MTU leaves you after a 60-byte VPN header:
        int mtu = 1500, tunnel = 60;
        System.out.println("usable app payload inside a VPN: " + (mtu - tunnel - ihl - 8) + " B");
    }

    static byte[] fromHex(String s) {
        String h = s.replaceAll("[^0-9a-fA-F]", "");
        byte[] out = new byte[h.length() / 2];
        for (int i = 0; i < out.length; i++)
            out[i] = (byte) Integer.parseInt(h.substring(i * 2, i * 2 + 2), 16);
        return out;
    }
}`,
    },
    {
      lang: "Shell", k: "sh", file: "mtu_probe.sh",
      run: "bash mtu_probe.sh 8.8.8.8",
      src: String.raw`#!/usr/bin/env bash
# Find the real path MTU by sending DF-marked packets of decreasing size.
# This is the manual version of what path MTU discovery does — and the one
# you fall back to when the network silently drops the ICMP that PMTUD needs.

HOST="$1"
[ -z "$HOST" ] && HOST=8.8.8.8
LO=1200
HI=1500

echo "probing path MTU to $HOST (payload sizes exclude 28 B of IP+ICMP header)"

while [ $LO -lt $HI ]; do
  MID=$(( (LO + HI + 1) / 2 ))
  # -M do sets the Don't Fragment bit: routers must drop rather than fragment
  if ping -c 1 -W 1 -M do -s $((MID - 28)) "$HOST" >/dev/null 2>&1; then
    LO=$MID
  else
    HI=$((MID - 1))
  fi
done

echo "path MTU is about $LO bytes"
[ "$LO" -lt 1500 ] && echo "something in the path (VPN? PPPoE? tunnel?) is eating $((1500 - LO)) bytes"

# The classic black hole: small requests fine, one large response hangs.
echo
echo "--- symptom check ---"
ping -c 2 -M do -s 100  "$HOST" >/dev/null 2>&1 && echo "small packets: OK"
ping -c 2 -M do -s 1472 "$HOST" >/dev/null 2>&1 \
  && echo "1500-byte packets: OK" \
  || echo "1500-byte packets: DROPPED — this is what an MTU black hole looks like"`,
    },
  ],
};

/* ============ NW2 · pr11 — TCP / UDP ============ */
CODE.pr11 = {
  note: {
    zh: "三行 setsockopt 决定了一个请求-响应型服务的延迟表现:TCP_NODELAY 关掉 Nagle(否则每个小请求可能多 40 ms)、SO_KEEPALIVE 让你能发现死掉的对端、SO_SNDTIMEO/RCVTIMEO 让你永远不会无限期挂起。UDP 那一段展示的是另一半:自己实现超时重试和序号,这就是 CoAP 在做的事。",
    en: "Three setsockopt calls decide the latency of any request/response service: TCP_NODELAY switches off Nagle (without it every small request may cost 40 ms extra), SO_KEEPALIVE lets you discover a dead peer, and the send/receive timeouts guarantee you never hang indefinitely. The UDP listing shows the other half — implementing your own timeout, retry and sequence numbers, which is exactly what CoAP does for you.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "sockets.py",
      run: "python sockets.py",
      src: String.raw`import socket, struct, time, random

# ---------------- TCP: the four options that actually matter -------------
def tcp_client(host, port):
    s = socket.create_connection((host, port), timeout=5)

    # 1. Nagle off. Without this, a small write waits for the previous ACK,
    #    which the peer delays by up to 40 ms. Two sensible optimisations
    #    waiting for each other: the classic 40 ms stall.
    s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)

    # 2. Keepalive, so a peer that vanished (NAT timeout, power cut) is
    #    detected instead of leaving a socket that is open forever.
    s.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)
    if hasattr(socket, "TCP_KEEPIDLE"):            # Linux
        s.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPIDLE, 60)   # idle before probing
        s.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPINTVL, 10)  # between probes
        s.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPCNT, 3)     # probes before giving up

    # 3. A read timeout: any blocking call must have a deadline.
    s.settimeout(2.0)

    t0 = time.perf_counter()
    s.sendall(struct.pack(">H", 4) + b"ping")
    (n,) = struct.unpack(">H", s.recv(2))
    body = s.recv(n)
    print("round trip %.1f ms, reply %r" % ((time.perf_counter() - t0) * 1e3, body))
    s.close()

# ---------------- UDP: you own reliability now ---------------------------
def udp_request(host, port, payload, timeout=0.5, retries=3):
    """A minimal confirmable exchange: sequence number, timeout, backoff.
    This is the smallest useful subset of what CoAP formalises."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    seq = random.randint(0, 0xFFFF)

    for attempt in range(retries):
        s.settimeout(timeout * (2 ** attempt))     # exponential backoff
        s.sendto(struct.pack(">H", seq) + payload, (host, port))
        try:
            data, _ = s.recvfrom(1500)
        except socket.timeout:
            continue                               # lost: retransmit the SAME seq
        rseq = struct.unpack(">H", data[:2])[0]
        if rseq != seq:
            continue                               # a late reply to an older try
        s.close()
        return data[2:]
    s.close()
    raise TimeoutError("no reply after %d attempts" % retries)

if __name__ == "__main__":
    # Anything you retransmit must carry the SAME sequence number, or the
    # server cannot tell a retry from a new request — see EN1 on idempotency.
    try:
        print(udp_request("127.0.0.1", 9999, b"status?"))
    except (TimeoutError, OSError) as e:
        print("udp:", e)`,
    },
    {
      lang: "C", k: "c", file: "sockets.c",
      run: "gcc -Wall sockets.c -o sockets && ./sockets",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <errno.h>
#include <arpa/inet.h>
#include <sys/socket.h>
#include <netinet/tcp.h>
#include <netinet/in.h>

int tcp_connect(const char *host, uint16_t port)
{
    int fd = socket(AF_INET, SOCK_STREAM, 0);
    struct sockaddr_in a; memset(&a, 0, sizeof a);
    a.sin_family = AF_INET;
    a.sin_port = htons(port);
    inet_pton(AF_INET, host, &a.sin_addr);
    if (connect(fd, (struct sockaddr *)&a, sizeof a) < 0) { perror("connect"); close(fd); return -1; }

    int one = 1;
    /* Nagle off: without it a small write waits for the previous ACK while
       the peer delays that ACK. The two timers meet at 40 ms. */
    setsockopt(fd, IPPROTO_TCP, TCP_NODELAY, &one, sizeof one);

    /* Keepalive with explicit timings — the defaults are two hours, which
       is useless for detecting a device that vanished behind NAT. */
    setsockopt(fd, SOL_SOCKET, SO_KEEPALIVE, &one, sizeof one);
    int idle = 60, intvl = 10, cnt = 3;
    setsockopt(fd, IPPROTO_TCP, TCP_KEEPIDLE,  &idle,  sizeof idle);
    setsockopt(fd, IPPROTO_TCP, TCP_KEEPINTVL, &intvl, sizeof intvl);
    setsockopt(fd, IPPROTO_TCP, TCP_KEEPCNT,   &cnt,   sizeof cnt);

    /* Deadlines on both directions: a blocking call with no timeout is a
       hang waiting for a bad day. */
    struct timeval tv = { .tv_sec = 2, .tv_usec = 0 };
    setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);
    setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof tv);
    return fd;
}

/* UDP request with retry. Note the sequence number is generated ONCE and
   reused across retransmissions — that is what makes the server able to
   deduplicate (EN1). */
int udp_request(const char *host, uint16_t port, const uint8_t *req, size_t n,
                uint8_t *resp, size_t cap)
{
    int fd = socket(AF_INET, SOCK_DGRAM, 0);
    struct sockaddr_in a; memset(&a, 0, sizeof a);
    a.sin_family = AF_INET; a.sin_port = htons(port);
    inet_pton(AF_INET, host, &a.sin_addr);

    static uint16_t seq = 0x1234;
    uint8_t buf[1500];
    buf[0] = seq >> 8; buf[1] = seq & 0xFF;
    memcpy(buf + 2, req, n);

    for (int attempt = 0; attempt < 3; attempt++) {
        struct timeval tv = { .tv_sec = 0, .tv_usec = 500000 << attempt };
        if (tv.tv_usec >= 1000000) { tv.tv_sec = tv.tv_usec / 1000000; tv.tv_usec %= 1000000; }
        setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);

        sendto(fd, buf, n + 2, 0, (struct sockaddr *)&a, sizeof a);

        ssize_t r = recv(fd, resp, cap, 0);
        if (r >= 2) {
            uint16_t rseq = (uint16_t)(resp[0] << 8) | resp[1];
            if (rseq == seq) { close(fd); seq++; return (int)(r - 2); }
            continue;                     /* a late reply to an older attempt */
        }
        if (errno != EAGAIN && errno != EWOULDBLOCK) break;
    }
    close(fd);
    return -1;
}

int main(void)
{
    int fd = tcp_connect("127.0.0.1", 5555);
    if (fd >= 0) { printf("connected with NODELAY and keepalive set\n"); close(fd); }

    uint8_t resp[256];
    int n = udp_request("127.0.0.1", 9999, (const uint8_t *)"status?", 7, resp, sizeof resp);
    printf(n < 0 ? "udp: no reply\n" : "udp: %d bytes\n", n);
    return 0;
}`,
    },
    {
      lang: "Java", k: "java", file: "Sockets.java",
      run: "javac Sockets.java && java Sockets",
      src: String.raw`import java.io.*;
import java.net.*;

public class Sockets {

    static void tcpClient(String host, int port) throws IOException {
        Socket s = new Socket();
        s.connect(new InetSocketAddress(host, port), 5000);   // connect timeout

        s.setTcpNoDelay(true);      // Nagle off: request/response traffic
        s.setKeepAlive(true);       // detect a peer that silently vanished
        s.setSoTimeout(2000);       // every read has a deadline

        DataOutputStream out = new DataOutputStream(new BufferedOutputStream(s.getOutputStream()));
        DataInputStream  in  = new DataInputStream(new BufferedInputStream(s.getInputStream()));

        long t0 = System.nanoTime();
        byte[] body = "ping".getBytes("UTF-8");
        out.writeShort(body.length);
        out.write(body);
        out.flush();                // BufferedOutputStream will not send without this

        int n = in.readUnsignedShort();
        byte[] reply = new byte[n];
        in.readFully(reply);
        System.out.printf("round trip %.1f ms, reply %s%n",
                (System.nanoTime() - t0) / 1e6, new String(reply, "UTF-8"));
        s.close();
    }

    /** UDP with retry. The sequence number is created once and reused on
     *  every retransmission, so the server can deduplicate. */
    static byte[] udpRequest(String host, int port, byte[] payload) throws IOException {
        DatagramSocket sock = new DatagramSocket();
        int seq = (int) (System.nanoTime() & 0xFFFF);
        byte[] buf = new byte[payload.length + 2];
        buf[0] = (byte) (seq >> 8); buf[1] = (byte) seq;
        System.arraycopy(payload, 0, buf, 2, payload.length);

        InetSocketAddress dst = new InetSocketAddress(host, port);
        for (int attempt = 0; attempt < 3; attempt++) {
            sock.setSoTimeout(500 << attempt);                 // exponential backoff
            sock.send(new DatagramPacket(buf, buf.length, dst));
            try {
                byte[] in = new byte[1500];
                DatagramPacket p = new DatagramPacket(in, in.length);
                sock.receive(p);
                int rseq = ((in[0] & 0xFF) << 8) | (in[1] & 0xFF);
                if (rseq != seq) continue;                     // stale reply
                byte[] out = new byte[p.getLength() - 2];
                System.arraycopy(in, 2, out, 0, out.length);
                sock.close();
                return out;
            } catch (SocketTimeoutException ignored) { /* retransmit */ }
        }
        sock.close();
        throw new SocketTimeoutException("no reply after 3 attempts");
    }

    public static void main(String[] args) {
        try { tcpClient("127.0.0.1", 5555); } catch (IOException e) { System.out.println("tcp: " + e); }
        try { System.out.println(new String(udpRequest("127.0.0.1", 9999, "status?".getBytes()))); }
        catch (IOException e) { System.out.println("udp: " + e); }
    }
}`,
    },
  ],
};

/* ============ NW3 · pr12 — TLS ============ */
CODE.pr12 = {
  note: {
    zh: "三段代码里最重要的是那些「没有被关掉」的东西:证书校验、主机名校验、最低版本。把 verify_mode 设成 CERT_NONE 或者 setEnabledProtocols 里留着 TLSv1.0,加密还在,认证没了——中间人可以完整地接管连接而你毫无察觉。设备侧还有一个额外的坑:没有 RTC 的板子开机时间是 1970 年,证书有效期校验必然失败,所以必须先校时再建连。",
    en: "The most important parts of these three listings are the things that are not switched off: certificate validation, hostname verification, and a minimum version. Set verify_mode to CERT_NONE, or leave TLSv1.0 enabled, and encryption survives while authentication does not — anyone in the middle can take the connection over completely and nothing looks wrong. Devices carry an extra trap: a board with no RTC boots in 1970, certificate validity fails by construction, and so the clock must be set before the connection is attempted.",
  },
  tabs: [
    {
      lang: "Python", k: "py", file: "tls_client.py",
      run: "python tls_client.py mqtt.example.com 8883",
      src: String.raw`import socket, ssl, sys, datetime

host = sys.argv[1] if len(sys.argv) > 1 else "example.com"
port = int(sys.argv[2]) if len(sys.argv) > 2 else 443

# create_default_context() already does the right things: verify the chain,
# check the hostname, refuse anything below TLS 1.2. Every line you add to
# "make it work" usually removes one of those.
ctx = ssl.create_default_context(cafile="ca-root.pem" if len(sys.argv) > 3 else None)
ctx.minimum_version = ssl.TLSVersion.TLSv1_2
ctx.check_hostname = True
ctx.verify_mode = ssl.CERT_REQUIRED

# Mutual TLS: the device proves who it is with its own certificate.
# ctx.load_cert_chain(certfile="device.crt", keyfile="device.key")

with socket.create_connection((host, port), timeout=5) as raw:
    with ctx.wrap_socket(raw, server_hostname=host) as tls:
        print("protocol :", tls.version())
        print("cipher   :", tls.cipher()[0])

        cert = tls.getpeercert()
        not_after = datetime.datetime.strptime(cert["notAfter"], "%b %d %H:%M:%S %Y %Z")
        days = (not_after - datetime.datetime.utcnow()).days
        print("subject  :", dict(x[0] for x in cert["subject"]).get("commonName"))
        print("expires  :", cert["notAfter"], "(%d days)" % days)
        if days < 30:
            print("WARNING: rotate before this expires, or every device drops off at once")

        tls.sendall(b"GET / HTTP/1.0\r\nHost: " + host.encode() + b"\r\n\r\n")
        print(tls.recv(120).decode(errors="replace").splitlines()[0])

# --- what a device must do BEFORE any of the above -----------------------
# 1. Set the clock. Without an RTC the board boots in 1970 and certificate
#    validity checks fail with a confusing "certificate is not yet valid".
# 2. Keep the connection open, or cache the session ticket. A full handshake
#    can cost more energy than a whole day of telemetry (see the NW3 bench).
# 3. Have a way to update the trust store. A root pinned into firmware with
#    no update path is a fleet-wide outage scheduled for the day it rotates.`,
    },
    {
      lang: "Java", k: "java", file: "TlsClient.java",
      run: "javac TlsClient.java && java TlsClient example.com 443",
      src: String.raw`import javax.net.ssl.*;
import java.io.*;
import java.security.KeyStore;
import java.security.cert.X509Certificate;

public class TlsClient {

    public static void main(String[] args) throws Exception {
        String host = args.length > 0 ? args[0] : "example.com";
        int port = args.length > 1 ? Integer.parseInt(args[1]) : 443;

        // A trust store holding only YOUR CA — much tighter than the ~140
        // public roots the JRE trusts by default, and the right choice when
        // the device only ever talks to your own backend.
        SSLContext ctx = SSLContext.getInstance("TLSv1.3");
        if (new File("truststore.jks").exists()) {
            KeyStore ts = KeyStore.getInstance("JKS");
            try (InputStream in = new FileInputStream("truststore.jks")) {
                ts.load(in, "changeit".toCharArray());
            }
            TrustManagerFactory tmf =
                TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
            tmf.init(ts);
            ctx.init(null, tmf.getTrustManagers(), null);
        } else {
            ctx.init(null, null, null);        // platform trust store
        }

        SSLSocket s = (SSLSocket) ctx.getSocketFactory().createSocket();
        s.connect(new java.net.InetSocketAddress(host, port), 5000);
        s.setSoTimeout(5000);
        s.setEnabledProtocols(new String[]{"TLSv1.3", "TLSv1.2"});   // nothing older

        // Hostname verification is NOT automatic on a raw SSLSocket in Java:
        // without these two lines you get encryption without authentication.
        SSLParameters p = s.getSSLParameters();
        p.setEndpointIdentificationAlgorithm("HTTPS");
        s.setSSLParameters(p);

        s.startHandshake();
        SSLSession session = s.getSession();
        System.out.println("protocol : " + session.getProtocol());
        System.out.println("cipher   : " + session.getCipherSuite());

        X509Certificate peer = (X509Certificate) session.getPeerCertificates()[0];
        System.out.println("subject  : " + peer.getSubjectX500Principal());
        System.out.println("expires  : " + peer.getNotAfter());

        PrintWriter out = new PrintWriter(s.getOutputStream());
        out.print("GET / HTTP/1.0\r\nHost: " + host + "\r\n\r\n");
        out.flush();
        BufferedReader in = new BufferedReader(new InputStreamReader(s.getInputStream()));
        System.out.println(in.readLine());
        s.close();
    }
}`,
    },
    {
      lang: "C", k: "c", file: "tls_mbedtls.c",
      run: "gcc tls_mbedtls.c -lmbedtls -lmbedx509 -lmbedcrypto -o tls && ./tls",
      src: String.raw`#include <stdio.h>
#include <string.h>
#include <mbedtls/net_sockets.h>
#include <mbedtls/ssl.h>
#include <mbedtls/entropy.h>
#include <mbedtls/ctr_drbg.h>
#include <mbedtls/x509_crt.h>

/* mbedTLS is what runs on the MCU side. The RAM footprint is dominated by
   two things: the certificate chain being parsed, and the record buffers
   (MBEDTLS_SSL_MAX_CONTENT_LEN). Shrinking the second to 2 KB is the single
   most effective change on a small part — but the SERVER must also respect
   the max_fragment_length extension, so test it, do not assume it. */

extern const char ca_pem[];     /* your CA, baked in — with an update path! */

int main(void)
{
    mbedtls_net_context      server;
    mbedtls_ssl_context      ssl;
    mbedtls_ssl_config       conf;
    mbedtls_x509_crt         cacert;
    mbedtls_entropy_context  entropy;
    mbedtls_ctr_drbg_context ctr_drbg;
    int ret;

    mbedtls_net_init(&server);
    mbedtls_ssl_init(&ssl);
    mbedtls_ssl_config_init(&conf);
    mbedtls_x509_crt_init(&cacert);
    mbedtls_entropy_init(&entropy);
    mbedtls_ctr_drbg_init(&ctr_drbg);

    mbedtls_ctr_drbg_seed(&ctr_drbg, mbedtls_entropy_func, &entropy,
                          (const unsigned char *)"proto-book", 10);

    mbedtls_x509_crt_parse(&cacert, (const unsigned char *)ca_pem, strlen(ca_pem) + 1);

    if ((ret = mbedtls_net_connect(&server, "mqtt.example.com", "8883",
                                   MBEDTLS_NET_PROTO_TCP)) != 0) {
        printf("connect failed: -0x%04X\n", -ret);
        return 1;
    }

    mbedtls_ssl_config_defaults(&conf, MBEDTLS_SSL_IS_CLIENT,
                                MBEDTLS_SSL_TRANSPORT_STREAM,     /* DTLS: _DATAGRAM */
                                MBEDTLS_SSL_PRESET_DEFAULT);

    /* REQUIRED, not OPTIONAL. With OPTIONAL the handshake completes even
       when the chain is bad and you have to remember to check the result
       afterwards — which nobody does. */
    mbedtls_ssl_conf_authmode(&conf, MBEDTLS_SSL_VERIFY_REQUIRED);
    mbedtls_ssl_conf_ca_chain(&conf, &cacert, NULL);
    mbedtls_ssl_conf_rng(&conf, mbedtls_ctr_drbg_random, &ctr_drbg);

    /* PSK instead of certificates: a few hundred bytes of handshake instead
       of several kilobytes, and ~8 KB of RAM instead of ~24 KB.
       mbedtls_ssl_conf_psk(&conf, psk, psk_len, psk_id, id_len);            */

    mbedtls_ssl_setup(&ssl, &conf);
    mbedtls_ssl_set_hostname(&ssl, "mqtt.example.com");   /* SNI + name check */
    mbedtls_ssl_set_bio(&ssl, &server, mbedtls_net_send, mbedtls_net_recv, NULL);

    while ((ret = mbedtls_ssl_handshake(&ssl)) != 0) {
        if (ret != MBEDTLS_ERR_SSL_WANT_READ && ret != MBEDTLS_ERR_SSL_WANT_WRITE) {
            printf("handshake failed: -0x%04X\n", -ret);
            /* -0x2700 is X509_CERT_VERIFY_FAILED: nine times out of ten on a
               device this is the clock, not the certificate. Set time first. */
            return 1;
        }
    }

    uint32_t flags = mbedtls_ssl_get_verify_result(&ssl);
    printf("cipher: %s, verify flags: 0x%08X\n",
           mbedtls_ssl_get_ciphersuite(&ssl), flags);

    mbedtls_ssl_close_notify(&ssl);
    mbedtls_net_free(&server);
    mbedtls_ssl_free(&ssl);
    mbedtls_ssl_config_free(&conf);
    mbedtls_x509_crt_free(&cacert);
    return 0;
}`,
    },
  ],
};

window.CODE = CODE;
window.CodeLab = CodeLab;
window.highlightCode = highlight;
