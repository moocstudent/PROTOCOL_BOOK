## Why a 1979 protocol is still everywhere

Modbus was published in 1979, designed to be stubbornly plain, and that plainness is exactly why it is still with us. It is nearly the greatest common divisor of every drive, meter and PLC you will meet — an MCU with a few kilobytes can implement it, and any two vendors' implementations interoperate.

Its data model is just **four tables**:

@fig pr7-tables

- **Coils (0x)**: writable bits, e.g. "relay on/off". Function codes 01 (read), 05/15 (write).
- **Discrete inputs (1x)**: read-only bits, e.g. "limit switch state". Function code 02.
- **Input registers (3x)**: read-only 16-bit words, e.g. "temperature reading". Function code 04.
- **Holding registers (4x)**: writable 16-bit words, e.g. "setpoint". Function codes 03 (read), 06/16 (write).

The thing most often got wrong is the **address offset**: register 40108 in the manual is address 107 on the wire. The "4x" numbering convention has made countless people read the neighbouring register, and being one out usually lands on another quantity that looks perfectly plausible. Remember this: **wire address = manual number − table base − 1**.

## The eight bytes of one request

A read request is eight bytes: slave address, function code, start address, quantity, CRC.

@fig pr7-frame

Two details deserve attention. First, the **CRC goes low byte first**, while every other multi-byte value in the frame is big endian — a historical quirk of Modbus, worth memorising. Second, the **frame boundary is defined not by any character** but by 3.5 character-times of silence on the bus — about 4 ms at 9600 baud. This is the only real difficulty in running a Modbus master on a machine with an operating system: on a Linux gateway, kernel scheduling jitter becomes a framing error directly, and this shows most at high baud rates.

## Exception responses: the device is answering, not silent

If a slave cannot fulfil a request it does not go quiet, it returns an **exception response**: the high bit of the function code is set (0x03 becomes 0x83), followed by an exception code:

- **0x02 illegal data address**: this device has no such register.
- **0x03 illegal data value**: the quantity exceeds what it allows.

Here is the most common field misdiagnosis: most half-finished masters treat an exception response as a failure, **retry three times and report "device offline"**. So you go and check the cabling while the device has been answering you correctly all along, saying "you asked wrong". When writing a Modbus master, always separate an exception response from a timeout.

## Exercises

1. In the bench, switch the slave behaviour to "exception 02", observe the response frame, and explain why it is not a timeout.
2. Change the start address, watch the two CRC bytes, and confirm that any change rewrites them completely.
3. Drop the baud rate to 1200, compute what the 3.5-character silence becomes in milliseconds, and explain why a USB-serial Modbus master gets flaky at high baud rates.
4. Take a real Modbus device manual and convert one of its register numbers to a wire address.
