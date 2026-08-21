## Communication without a clock line

UART is the first real protocol most people meet and the one most often treated as "it just works". Its most counter-intuitive property: there is **no shared clock line** between sender and receiver. Each end counts time on its own crystal, and the whole thing works because of a single agreement — align once on the **falling edge of the start bit**, then sample the middle of each bit at the agreed baud rate.

@fig pr4-uart

The full waveform of one byte: the line idles high (1); the start bit is a falling edge (0) telling the receiver a frame has begun; then 8 data bits (**least significant first**, the opposite of network byte order); an optional parity bit; and one or two stop bits (high) that guarantee the next start edge is recognisable. "8N1" means 8 data bits, no parity, 1 stop bit.

## Where ±2% comes from

Because alignment happens only once, the sampling error **accumulates**. If the two ends differ by x%, by bit n the sampling instant has drifted n·x% of a bit width. Half a bit width (0.5) is the failure boundary — once the sample drifts into the neighbouring bit, it reads wrong.

@fig pr4-tolerance

From this the tolerance follows: a ten-bit frame drifts 10x% at the last bit, which must be under 0.5, so x is under 5%. Engineering practice demands ±2% for margin. This explains a common phenomenon: cheap MCUs running UART off an internal RC oscillator work fine at room temperature and start losing bytes when the room heats or cools and the crystal frequency drifts a few percent.

Two more corollaries: first, the **stop bit is not wasted** — it keeps the next start edge recognisable, and adding one sometimes rescues a marginal link; second, adding parity lengthens the frame (10 bits to 11), so the tolerance actually shrinks — a "safer" configuration has a hidden price.

## Three classic errors

- **Framing error**: the stop bit was not read as 1. Usually a baud mismatch, or the line held low.
- **Parity error**: the parity bit disagrees. A real bit flip, or the two ends set different parity types.
- **Overrun**: the hardware buffer filled before it was read and a new byte overwrote an old one. This is **your code being too slow**, not a line fault — and it often appears only after you add a `printf` for debugging, because printing slows the read loop.

## RS-232 levels

TTL serial uses 0V/3.3V for 0/1, while RS-232 uses ±3V to ±15V **with logic 1 as the negative voltage**. This means RS-232 and TTL serial **cannot be wired together directly** — do so and you destroy the pin; a level shifter (like a MAX232) is required. Flow control (RTS/CTS) is genuinely needed only at high speed with no buffering and a slow peer; most low-speed cases do without it.

## Exercises

1. In the bench, drag the clock error from 0 up to 5% and record which bit errors first, confirming that errors begin at the end of the frame.
2. Compute how many microseconds one byte takes at 115200 baud, then how many milliseconds the 3.5-character silence is at 9600 baud (preparing for Modbus in the next module).
3. Take a device and deliberately set the two ends to 9600 and 9615 baud (0.16% apart) — does it work? Then 9600 and 10000, and observe the shape of the garbage.
4. Explain in one sentence why an MCU running UART off an internal RC oscillator is usually recommended to run a clock calibration first.
