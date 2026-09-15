/* coldroom_node.c — a LoRaWAN Class A temperature sensor in a cold room.
 *
 * Report by exception on the device itself: the radio is the battery's biggest
 * cost, so an uplink goes out only when the reading leaves the deadband, when the
 * heartbeat is due, or at once — as a confirmed frame — when it crosses the alarm
 * line. Everything else is a 10-second sleep.
 */
#include <stdint.h>
#include <stdbool.h>
#include <math.h>

#define SAMPLE_PERIOD_S  10          /* read every 10 s, sleep in between */
#define DEADBAND_C       0.20f       /* about 4 × this sensor's noise (σ ≈ 0.05 °C) */
#define HEARTBEAT_S      900         /* one uplink at least every 15 min: "alive and unchanged" */
#define ALARM_HIGH_C     5.0f        /* cold-chain limit for this room */
#define ALARM_HYST_C     0.3f        /* leave the alarm only at 4.7 °C or below, so it cannot chatter */
#define PORT_DATA        1
#define PORT_ALARM       2

/* provided by the board support package and the LoRaWAN stack (LoRaMac-node, LMIC …) */
extern float    sensor_read_celsius(void);
extern uint16_t battery_mv(void);
extern bool     lorawan_send(uint8_t port, const uint8_t *buf, uint8_t len, bool confirmed);
extern void     sleep_seconds(uint32_t s);
extern uint32_t uptime_seconds(void);

static float    last_sent = NAN;
static uint32_t last_sent_at;
static bool     in_alarm;
static uint8_t  seq;

/* 6 bytes, big endian: int16 centi-°C, uint16 battery mV, uint8 flags, uint8 seq */
static uint8_t encode(float t, uint8_t *out)
{
    int16_t  centi = (int16_t)lroundf(t * 100.0f);
    uint16_t mv = battery_mv();
    out[0] = (uint8_t)(centi >> 8);  out[1] = (uint8_t)centi;
    out[2] = (uint8_t)(mv >> 8);     out[3] = (uint8_t)mv;
    out[4] = in_alarm ? 0x01 : 0x00;
    out[5] = seq++;                  /* lets the server count lost uplinks */
    return 6;
}

int main(void)
{
    uint8_t buf[6];

    for (;;) {
        float    t = sensor_read_celsius();
        uint32_t now = uptime_seconds();
        bool     alarm = in_alarm ? (t > ALARM_HIGH_C - ALARM_HYST_C) : (t >= ALARM_HIGH_C);

        if (alarm != in_alarm) {                             /* crossing the line: now, confirmed */
            in_alarm = alarm;
            lorawan_send(PORT_ALARM, buf, encode(t, buf), true);
            last_sent = t;
            last_sent_at = now;
        } else if (isnan(last_sent)
                   || fabsf(t - last_sent) >= DEADBAND_C     /* report by exception … */
                   || now - last_sent_at >= HEARTBEAT_S) {   /* … plus a heartbeat */
            lorawan_send(PORT_DATA, buf, encode(t, buf), false);
            last_sent = t;
            last_sent_at = now;
        }
        sleep_seconds(SAMPLE_PERIOD_S);
    }
}
