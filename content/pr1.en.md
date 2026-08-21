## There are only bytes on the wire

Connect two devices with a cable or a serial port and you think you are sending *messages*. You are sending a **stream of bytes**. You call `send` once with 20 bytes; the other side calls `read` once and may get 8, or 47 containing two and a half messages. TCP guarantees the **order** and the **integrity** of the bytes and never their boundaries: it is a hose, not a letterbox. A serial port even more so.

So the first job of every protocol is to redraw the boundaries on that stream. Embedded forums call the problem "sticky packets", and the name is the source of the confusion — people take it for a TCP bug when in fact they simply did no framing. TCP does not delimit messages because it has no idea where your message ends.

@fig pr1-stream

## Four framings, and how each one dies

**Fixed length.** Every frame is N bytes, zero-padded if short. The simplest to implement, wasteful for small payloads, and utterly unable to express a payload larger than N. Its one virtue is that errors do not spread — only that frame is lost.

**Delimiter with escaping.** A special byte (a newline `\n`, or `0x7E`) marks the end of a frame. It reads naturally, with one fatal detail: what if the delimiter *appears inside the data*? You must escape it. SLIP uses `0xC0` as the delimiter and rewrites any `0xC0` in the data as `0xDB 0xDC`. Forgetting to escape is the most classic bug in embedded code.

**Length prefix.** The frame begins with "how many bytes follow". This is the common choice: constant overhead (one to four bytes) and the simplest reader. It has one trap that must be defended: the length field itself can be corrupted. Receive a `0xFFFF` length without checking it and the program allocates 65535 bytes and waits — in a protocol with a 32-bit length, that becomes a four-gigabyte allocation.

**TLV (type-length-value).** Each field carries its own type and length, giving the best extensibility: an unknown type can be skipped using its length. The price is two to four bytes per frame, and the parser must guard against the classic infinite loop where a zero length never advances.

@fig pr1-framings

## The receive state machine

A real receiver is almost never written as "read a whole frame, then process it", because you do not get the luxury of "block until N bytes arrive" — bytes trickle in. The correct shape is a **state machine** fed one byte at a time:

```
IDLE  --start byte / length--> LEN
LEN   --length plausible-----> BODY
LEN   --length implausible---> IDLE (discard, resync++)
BODY  --len bytes received---> CHECK
CHECK --check passes---------> deliver, back to IDLE
CHECK --check fails----------> IDLE (discard)
```

The honest way to compare framings is not "how much overhead" but **resynchronisation cost**: after an error, how many bytes must the receiver discard before it locks on again? The delimiter is the cheapest — discard until the next delimiter. The length prefix is the most expensive — one bad length drags several good frames down with it. Which is why many industrial protocols use all three: a start byte to resynchronise, a length to locate quickly, and a CRC to confirm.

## Two ceilings you must check

Any length field, before it is trusted, must be checked against two ceilings:

1. **The protocol's maximum frame length.** Beyond it the data is certainly wrong; discard and resynchronise.
2. **The remaining room in your buffer.** Even a plausible-looking length must not be allowed to write out of bounds.

Those two missing lines are the whole story behind "received a malformed length, program hung or crashed", and the root cause behind IoT devices that a carefully crafted packet can take down remotely.

## Exercises

1. Capture the TCP traffic of one of your own services and count how many bytes a `read()` returns on average, against your message size.
2. Pick a framing for a private protocol you have, and write out its behaviour when the delimiter appears inside the data and when one bit of the length field is flipped.
3. In the bench, move the corruption onto a length byte and record how far "discarded to resync" jumps; then turn the length sanity check off and repeat.
4. Answer in one sentence: HTTP/1.1 delimits headers with `\r\n\r\n` and bounds the body with `Content-Length` — it uses both a delimiter and a length prefix; what is each one responsible for?
