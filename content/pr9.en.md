## Make the collision do no damage

Ethernet handles a collision by detecting it and backing off. CAN does something entirely different: it makes the collision **do no damage at all**.

Every node begins transmitting its identifier at once, and the bus is **wired-AND** — if any node sends a 0 (dominant) the bus is 0, overriding a node sending 1 (recessive). Each node reads back every bit it sends, and the moment it sends a 1 but reads a 0 it knows someone outranks it and **withdraws immediately**. The frame with the lowest identifier continues undamaged, everyone else becomes a receiver and retransmits once the bus is idle.

@fig pr9-arb

This gives CAN two properties rarely found together: **multi-master** operation with no polling master, and **determinism**, because the worst-case latency of a high-priority message can be computed. From this comes a central design principle: **the identifier is the priority**, so periodic control frames get low identifiers.

## Deriving the rest from arbitration

- **The data field is only 8 bytes**: short frames are what keep latency bounded. A high-priority message is blocked at most by one in-progress longest frame, and the shorter that frame, the smaller the block.
- **Bit stuffing**: after five identical bits in a row, an opposite bit is inserted to keep the receiver's clock synchronised. The price is a variable frame length.
- **Error counters and bus-off**: a node that keeps erring accumulates its error counter, and past a threshold it enters the "bus-off" state and disconnects from the bus itself. **A faulty node isolates itself first**, one reason CAN is trusted in vehicles.

## Worst-case response, and starvation

CAN's determinism holds only below a threshold.

@fig pr9-response

A message's worst-case response = blocking by an in-progress longest frame + every higher-priority message that pre-empts during the window + its own transmission. The worst case for a high-priority message barely moves with load — exactly why CAN suits real-time control. But a **low-priority message on the same bus diverges first** as load rises: it always queues behind, and when higher-priority messages fill the bandwidth it may never transmit at all — **starvation**. CAN does not report this; it simply makes the low-priority frame wait. Keeping bus load under 50% is not conservatism but a response to response time being nonlinear in load.

## CANopen: from "a pile of identifiers" to a device model

Raw CAN defines only how to send a frame, not what the frame means. CANopen adds: an **object dictionary** (a unified address space for all a device's parameters), **PDOs** (cyclic process data, real-time values), **SDOs** (configuration, request/response), and a **heartbeat** (is the node still alive). It turns "a pile of identifiers" into an interoperable device model, and J1939 for trucks and the whole of automotive electronics are built on this.

## Exercises

1. In the bench adjust the three nodes' identifiers, confirm the winner is always the lowest, and explain why its frame is undamaged.
2. Drop the bit rate from 500k to 125k, watch bus load and the lowest-priority worst-case response, and explain starvation.
3. Turn on extended frames (29-bit ids), watch each frame lengthen and load rise, and explain what J1939 buys with a 29-bit id.
4. Explain in one sentence why assigning a diagnostics message a very low id is a dangerous real-time design error.
