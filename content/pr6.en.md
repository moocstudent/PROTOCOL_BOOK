## A board needs no kilometre

Inside a board the design goals differ completely from crossing devices: distance is irrelevant, but you must save pins, save power and carry several chips. Three mainstream answers represent three trades, and the difference comes down to a triangle of pins against speed against device count.

@fig pr6-buses

## I²C: the price of two wires

I²C uses two wires: clock SCL and data SDA. It addresses devices with **7 bits**, follows every byte with an **ACK bit** (the slave pulls it low to confirm), and is **open-drain with pull-ups** — which is what makes multi-master possible and what limits speed to the pull-up resistance and bus capacitance.

@fig pr6-i2c

Nearly every I²C device is read the same way: write the register pointer, issue a **repeated start** rather than a stop, then read. The repeated start matters because it never releases the bus — put a STOP in the middle and another master may slip in and move the pointer.

I²C's famous practical problem is **address collision**: many sensors offer one or two selectable addresses (via an ADDR pin). Put a third identical part on the board and you need an I²C multiplexer such as a TCA9548A — one of the most common causes of a board respin. Its speed ceiling is also bound by the **rise time**: larger pull-ups and larger bus capacitance make the signal rise slower, and past about 300 ns you cannot run 400 kHz.

## SPI: pins bought with speed

SPI spends four wires to buy speed: a separate clock SCK, separate data lines MOSI/MISO, and a chip select CS. It reaches tens of megahertz and is the default for displays, flash and ADCs. Two prices: first, one more select line per slave (eight devices needs 3+8 wires); second, **it has no acknowledgement** — the master cannot tell a dead slave from a live one, and the all-zeros or all-ones it reads (depending on the MISO pulls) is frequently valid data. So with SPI the protocol layer must add its own check, such as reading an ID register with a known constant.

## 1-Wire: the limit of a single wire

1-Wire goes to the other extreme: one wire carries both power and data (parasitic power), encoding 0 and 1 by **time-slot length**. Slow (about 16 kbps), extremely cheap to wire, and able to run tens of metres. Through the DS18B20 it became the first project of a generation — a string of temperature sensors on a single wire is many people's first image of "a bus".

## Exercises

1. In the bench set "4 devices, 20 cm, 200 kbps, needs acknowledgement" and see which bus it recommends; then turn "needs acknowledgement" off and see if the conclusion changes.
2. Push the I²C bus capacitance from 100 pF to 350 pF, watch the rise time cross 300 ns, and explain why 400 kHz is then impossible.
3. Take an I²C device datasheet and draw the full timing of "read one register" (start, address, ACK, repeated start, read, NACK, stop).
4. Explain in one sentence why, when reading a sensor over SPI, the first thing to do is read its WHO_AM_I register.
