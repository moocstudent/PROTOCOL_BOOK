## TCP does one thing

Modbus TCP differs from RTU in exactly two ways: the CRC is dropped (TCP already guarantees integrity), a seven-byte **MBAP header** is prefixed (transaction id, protocol id, length, unit id), and the whole thing goes into a TCP connection.

@fig pr8-mbap

Once that is clear a common misconception dissolves: **Modbus TCP is not "faster Modbus"**, it is a different link. The real bottleneck usually remains the 9600-baud serial line behind the gateway.

The one part of the MBAP header to take seriously is the **transaction id**: it is the only way to match a response to its request. Verify it whenever there is concurrency or a queueing gateway — or you will file device A's data under device B, an error that surfaces only after the data is in the database.

## The polling budget: the number computed at acceptance

The heart of this chapter is a number most projects compute for the first time at acceptance: the **polling budget**.

Reading 40 registers from one slave is an 8-byte request and an 85-byte response, 93 bytes; at 9600 baud a byte is about 1.04 ms, and with slave turnaround and 3.5-character silence a transaction is roughly 110 ms. One hundred devices on one line is **eleven seconds per round** — under a dashboard labelled "real-time monitoring". Get that number wrong and every alarm, trend and interlock above it is a fiction, because they all run on data that may be tens of seconds old.

## Block reads: buying scan speed directly

@fig pr8-budget

The good news is that the **fixed cost** of a transaction (8-byte request header, 5-byte response header, slave turnaround, 3.5-character silence) is independent of how many registers it carries. So merging 40 scattered registers into **one contiguous block read** cuts the scan cycle sharply — you compress the request headers and silence gaps from "40 times" to "once".

This means the **register map design converts directly into scan speed**: put values that are read together at contiguous addresses rather than scattered. On a site with 100 devices at 9600 baud this is routinely the difference between eleven seconds and four, with no new hardware and no higher baud rate.

## Gateway queueing: add a client, slow everyone

Finally, what a gateway really does. When several TCP clients hit one serial slave at once, the gateway queues internally — it has only one serial line behind it. So adding a client is not adding a channel; it multiplies everyone's cycle by the client count. This is the complete explanation of "everything slowed down after we added a dashboard".

## Exercises

1. In the bench set 100 devices, 40 registers, 9600 baud, record the scan cycle, then turn on "merge into block reads" and see how far it falls.
2. Move "concurrent clients" from 1 to 4 and watch "worst data age" change, explaining gateway queueing.
3. For a real scenario (say 20 meters, 30 registers each), compute the lowest baud rate that keeps the scan cycle under 5 seconds.
4. Explain in one sentence why "Modbus TCP is faster" is wrong when a serial line sits behind the gateway.
