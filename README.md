# 通信协议 · wires & words

A bilingual (中文 / English) self-study course on the wire protocols used across programming languages and hardware — from one UART start bit to one MQTT QoS 2 handshake. Every chapter opens with an **interactive wire bench** (报文台) where every number is computed live, then explains the mechanism, and closes with the **same job written in Python, Java and C** (with JavaScript, Arduino C++ and shell where the chapter calls for it).

Built in the MATH_BOOK / PM_BOOK design system: React 18 UMD + Babel standalone + marked, **no build step**. Light/dark theme, progress saved in localStorage, no login.

## Coverage

**8 modules · 27 chapters · 27 live benches · 54 lecture SVGs · 81 code listings**

| Module | Code | Chapters |
|---|---|---|
| I · Protocol Foundations | FR | framing & message boundaries · endianness/bit fields/alignment · checksums & CRC |
| II · Serial Links & the Electrical Layer | SR | UART/RS-232 timing · RS-485 differential & half duplex · I²C/SPI/1-Wire |
| III · Fieldbus & Industrial | FB | Modbus RTU · Modbus TCP & the polling budget · CAN & CANopen |
| IV · The Network Stack | NW | encapsulation & MTU · TCP/UDP · TLS/DTLS & certificates · WebRTC & NAT traversal · QUIC & HTTP/3 |
| V · IoT Application Protocols | IOT | MQTT basics (pub/sub, QoS) · retain/will/session/MQTT 5 · CoAP/HTTP/WebSocket |
| VI · Radio & LPWAN | RF | BLE & GATT · LoRaWAN & NB-IoT · Zigbee/Thread/Matter · Bluetooth Mesh (managed flooding) |
| VII · Data Formats & RPC | DT | JSON/CBOR/Protobuf · REST/gRPC/HTTP2 · time (NTP/PTP) |
| VIII · Engineering the Protocol | EN | retry/idempotency/backpressure · debugging by layer · designing your own protocol |

## The benches run real algorithms

Nothing is a canned figure. The CRC bench runs real CRC-16/MODBUS, CRC-16/CCITT, CRC-8/MAXIM, Fletcher-16 and CRC-32 and Monte-Carlos thousands of corruptions of each class; the UART bench computes actual mid-bit sampling instants against a mismatched clock; the LoRa bench uses the Semtech time-on-air formula; the Modbus bench assembles frames byte by byte and recomputes the CRC live; the MQTT bench implements the real topic-matching rules and QoS packet flows; the encoding bench encodes JSON/CBOR/MessagePack/Protobuf with real encoders and counts the bytes. All randomness is seeded and reproducible.

## Run it

```bash
python -m http.server 5810 --directory D:/webcode/PROTOCOL_BOOK
```

Then open http://localhost:5810. Launch config name: `protocol-book`.

## Files

- `index.html` — loads everything, `?v=` busts the Babel cache on release
- `i18n.jsx` — bilingual UI strings + language state
- `data.jsx` — curriculum metadata (8 modules / 24 chapters)
- `viz.jsx` … `viz4.jsx` — the 24 interactive benches + shared helpers + `<Viz>` registry
- `figures.jsx` … `figures3.jsx` — 48 theme-aware lecture SVGs + `<Figure>`
- `code.jsx`, `code2.jsx` — the Python/Java/C listings + `<CodeLab>` with syntax highlighting and copy
- `pages.jsx` — Home / Module / Chapter / About
- `app.jsx` — router, theme, language, progress
- `content/pr<N>.<lang>.md` — the "解释 / explanation" notes for each chapter
- `styles.css`, `proto.css` — design system

MIT · v1.0 · 2026
