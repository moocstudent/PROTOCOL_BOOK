## One number, two byte orders

A 32-bit integer `0x12345678` on the wire: is it `12 34 56 78` or `78 56 34 12`? Both are correct, depending on the agreement. **Big endian** puts the most significant byte first and is also called network byte order; **little endian** puts the least significant first and is the memory layout of x86 and most MCUs.

This would be a mere convention were it not for the danger: when the two ends disagree you **get no error**, you get a value that looks like a random number — `0x12345678` read as `2018915346`. Nothing crashes, no log complains, it quietly returns the wrong answer. That is what makes an endianness bug the hardest to find.

@fig pr2-endian

## The Modbus 32-bit trap

The most common endianness trap in the field comes from "a 32-bit value spanning two 16-bit registers". Because Modbus registers are 16 bits, a 32-bit float or integer must be split across two registers, and four orderings become possible:

| Order | Meaning |
|---|---|
| ABCD | big word, big byte (the standard) |
| CDAB | word swapped (the common trap) |
| BADC | byte swapped |
| DCBA | fully reversed |

And the manual usually says only "32-bit float", never which one. The right move is to read a register whose true value you know (set some parameter to 25.6, say), decode it under all four orders, and see which matches. The table in the bench does exactly that.

## Bit fields: mask and shift, never a C bit-field

In a 16-bit status word, bit 0 might be alarm, bits 1–2 the mode, bit 3 ready. To extract the "mode" field, the correct code is a mask and a shift:

```c
uint8_t mode = (status >> 1) & 0x03;   // bits 1..2
```

**Do not** use C's bit-field syntax (`struct { unsigned mode : 2; }`): the layout of bit-fields in memory is **left to the compiler**, differs between big and little endian, and can differ between versions of the same compiler. It works on one machine and is a disaster the moment it crosses a device boundary.

## Alignment: do not cast a struct onto a buffer

For performance, a C compiler inserts **padding bytes** in a struct so each member lands on the boundary it needs. The `sizeof` of `struct { uint8_t a; uint32_t b; uint16_t c; }` is not 7 but 12 — three bytes of padding in the middle and two at the end.

@fig pr2-padding

Two consequences follow. First, you **cannot** `memcpy` that struct onto the wire — a different compiler or architecture on the far side computes different offsets. Second, you **cannot** cast a `struct*` onto a received buffer and dereference it: unaligned access is merely slow on x86 and a HardFault on an ARM Cortex-M0. The right move is always explicit `get_u32_be()` accessors, field by field.

## A special case: IEEE 754 floats

Floats face byte order on the wire too, and they carry internal structure: a 32-bit float is 1 sign bit, 8 exponent bits and 23 mantissa bits. Understanding that structure has a practical payoff — pull a float apart in the bench and you see its byte representation is sensitive to fractional error, which is exactly why on constrained devices people prefer fixed point (store 23.45 as the integer 2345) over float: fixed point saves bytes and carries no interpretation ambiguity beyond byte order.

## Exercises

1. Write one line in your language that packs `0x12345678` big endian and little endian, print the hex, and confirm the byte order with your own eyes.
2. Find a real Modbus device (or its manual) and determine which word/byte order its 32-bit floats use.
3. In the bench, switch the type to float32, enter 25.6, record the value under all four orders and explain why CDAB and ABCD differ so much.
4. Find a place in your code where a `struct` is sent or received directly as a frame, and assess whether it stays correct after a change of platform.
