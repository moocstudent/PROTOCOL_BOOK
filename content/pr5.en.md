## RS-232 will not survive one drive

RS-232 is fine in an office and will not survive one variable-frequency drive starting up. It signals as "voltage against ground", and the ground on a factory floor is itself jumping; a motor starting fifty metres away couples common-mode noise that swamps the signal. RS-485 changes the approach: the signal is the **voltage difference between two wires** (differential), not against ground.

@fig pr5-diff

Coupled noise appears identically on both wires (common mode), the receiver looks only at the **difference** between A and B, and the common part cancels in the subtraction. This is **common-mode rejection**, and the entire reason RS-485 runs 1200 metres through motor noise.

## Three electrical details that must be right

Differential signalling buys noise immunity at the price of a set of engineering constraints that between them account for nearly every field problem:

1. **The topology must be a daisy chain, never a star.** The bus is a trunk with devices tapped onto it; stubs and star wiring cause reflections.
2. **A 120Ω terminator at each end.** The signal reflects off the cable ends; the terminators absorb it. None and you get ringing; too many (say three) and the driver collapses. With power off, measure A-B and expect about 60Ω (two 120Ω in parallel).
3. **Bias resistors.** When the idle bus is undriven the level is undefined and a little noise looks like a start-bit falling edge to a receiver. Bias resistors pull the idle level to a definite positive (recessive) state, or you see a stream of 0x00/0xFF with nobody transmitting.

## Half duplex: who speaks first, and the DE pin

RS-485 is usually **half duplex**: one pair both sends and receives, so exactly one device may transmit at a time. Two consequences follow.

First, a layer above must decide **who speaks first** — usually Modbus: the master asks, the slave answers, and two slaves never speak at once.

Second, each device switches direction with a **DE (driver enable) pin**: raise DE before transmitting, lower it after. And "after" means **after the last bit has physically left the wire**, not "after the write call returned".

@fig pr5-turnaround

Release DE too early and your own last byte is truncated, so the far end reports a CRC error; too late and the slave has already begun replying, with two drivers fighting for the bus. Those two together are most of what newcomers hit. And it hides at low baud rates and appears reliably at 115200, because a bit time is 8.7 µs while a GPIO toggle through the kernel can take tens of microseconds. The right move is the kernel's RS-485 support (Linux's `TIOCSRS485`), where the UART hardware times this exactly.

## Exercises

1. In the bench, take the bus to 1000 m and 115200 baud, record the error rate, and check it against the `baud × metres ≤ 1e8` rule of thumb.
2. Change the terminators from "both" to "none" and observe the error rate on a short bus and a long one, explaining why the short one barely notices.
3. Drag the DE release delay to 0 and watch your own last byte get cut off; then explain why this bug is invisible at 9600 baud.
4. Draw a three-device RS-485 topology, marking the terminators, the bias resistors and each device's DE pin.
