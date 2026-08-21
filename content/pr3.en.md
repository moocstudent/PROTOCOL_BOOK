## Wires flip bits

At the moment a motor starts, at the far end of a few hundred metres of twisted pair, on an overhead line in a thunderstorm — the level on the wire flips, and rarely one bit at a time. Real-world corruption arrives in **bursts**. So the question is never "should we check" but "which errors does this check miss".

@fig pr3-burst

## Four levels of detection

**Parity.** A single bit recording whether the number of 1s is odd or even. It sees only an **odd number** of flipped bits — flip two and it goes blind (two inversions cancel). Used almost only in extremely constrained cases.

**Arithmetic checksum.** Add up the bytes. Cheap, with one fatal weakness: it is **entirely immune to reordering**. Swap two bytes and the sum is unchanged, so the frame passes. And one of the most common serial faults is exactly a dropped byte shifting everything after it — against which a checksum has no defence.

**CRC (cyclic redundancy check).** Polynomial division. Its difference from a checksum is **not "a bit stronger"** but this: for a burst shorter than the polynomial's width, a CRC gives a **deterministic detection guarantee** — it misses none. CRC-16 guarantees any burst up to 16 bits and only then degrades to a 1/65536 miss probability. That is a mathematical guarantee, not better odds.

@fig pr3-crcdiv

**Error correction (ECC).** Where the link forbids retransmission entirely (deep space, flash memory, a LoRa downlink), you need error correction, trading redundancy for recovery without a retry. This is beyond detection, but the principle is the same: the extra bits buy resistance to error.

## The CRC parameters must match exactly

A CRC is not one algorithm but a family. Both called "CRC-16", the one Modbus uses and the one CCITT uses are **two entirely different things**:

| | polynomial | init | reflected | final XOR |
|---|---|---|---|---|
| CRC-16/MODBUS | 0xA001 | 0xFFFF | yes | none |
| CRC-16/CCITT | 0x1021 | 0xFFFF | no | none |

The same frame produces completely different values under the two. So in the field, eight times out of ten, "the CRC never matches" is a **parameter mismatch** — polynomial, initial value, reflection, final XOR — rather than a broken implementation. The first step is always to confirm all four parameters agree on both ends.

## An engineering trick

To verify a CRC, you need not "compute the CRC, then compare it with the one in the frame". The elegant way: run the CRC over the **whole frame including its own CRC** and expect zero (or a fixed constant, depending on the algorithm). One comparison, no extracting the CRC field, and hard to get wrong.

## Exercises

1. By hand or in code, compute the CRC-16/MODBUS of `01 03 00 6B 00 03` and compare with the bench's `76 87`.
2. In the bench, switch the error class to "swap two bytes", record the miss rate for Sum-8 and CRC-16, and explain the gap.
3. Drag the burst length from 8 to 24, watch which bit CRC-16 begins missing at, and connect that number to "a 16-bit polynomial".
4. Take a protocol you have used, find the CRC parameters it uses, and say in one sentence what happens if the initial value is set wrong.
