/* gate_cmd.c — the barrier controller's side of GATE3.
 *
 * Three promises: never execute a command late, never execute one twice, and
 * still let a paid car out when the network is gone. Only the callbacks are
 * shown; the MQTT client is whatever the board ships with (Paho Embedded C,
 * lwIP's MQTT app, libmosquitto on embedded Linux).
 */
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "mbedtls/md.h"

#define DEDUP_N  32
#define ID_LEN   24

static const char *LANE_ID   = "GZ0001-L03";
static const char *TOPIC_ACK = "park/GZ0001/L03/G-0317/up/ack";

static char    recent[DEDUP_N][ID_LEN];     /* ring of ids already executed */
static int     recent_pos;
static uint8_t lane_key[32];                /* per-lane key, written at installation */

/* provided by the board support package */
extern int64_t now_ms(void);                /* NTP-disciplined wall clock; 0 until synced */
extern int     relay_open_pulse(void);      /* 0 = the barrier started moving */
extern void    mqtt_publish(const char *topic, const char *payload, int qos);
extern void    mqtt_ping_now(void);         /* PINGREQ now; the client reconnects if no PINGRESP */
extern void    log_offline_release(const char *order_id);

static int seen(const char *id)
{
    for (int i = 0; i < DEDUP_N; i++)
        if (recent[i][0] && strncmp(recent[i], id, ID_LEN) == 0) return 1;
    return 0;
}

static void remember(const char *id)
{
    strncpy(recent[recent_pos], id, ID_LEN - 1);
    recent[recent_pos][ID_LEN - 1] = '\0';
    recent_pos = (recent_pos + 1) % DEDUP_N;
}

/* park/{lot}/{lane}/{device}/down/cmd — payload "c81|OPEN|1757822400123" (id|action|expire_at_ms) */
void on_command(const char *payload, int len)
{
    char buf[96], id[ID_LEN], action[8], ack[64];
    long long expire_at;

    if (len <= 0 || len >= (int)sizeof buf) return;
    memcpy(buf, payload, (size_t)len);
    buf[len] = '\0';
    if (sscanf(buf, "%23[^|]|%7[^|]|%lld", id, action, &expire_at) != 3) return;

    int64_t now = now_ms();
    if (now == 0 || now > expire_at) {                  /* 1. never late — and never on an unsynced clock */
        snprintf(ack, sizeof ack, "%s|EXPIRED", id);
    } else if (seen(id)) {                              /* 2. QoS 1 redelivery or a server resend: */
        snprintf(ack, sizeof ack, "%s|OPENED", id);     /*    answer again, do not move the barrier again */
    } else if (strcmp(action, "OPEN") == 0 && relay_open_pulse() == 0) {
        remember(id);
        snprintf(ack, sizeof ack, "%s|OPENED", id);
    } else {
        snprintf(ack, sizeof ack, "%s|FAILED", id);
    }
    mqtt_publish(TOPIC_ACK, ack, 1);                    /* 3. the business ack the platform waits for */
}

/* The plate camera or the ground loop saw a car at the exit. Prove the link is
 * alive NOW — while the driver is still paying — instead of discovering a
 * half-open socket when the open command disappears into it. */
void on_vehicle_detected(void)
{
    mqtt_ping_now();
}

static int equal_ct(const char *a, const char *b, size_t n)   /* constant-time compare */
{
    unsigned char d = 0;
    for (size_t i = 0; i < n; i++) d |= (unsigned char)(a[i] ^ b[i]);
    return d == 0;
}

/* The driver's H5 page shows "GZ0001-L03|8812345|1757822520|<64 hex>" as a QR
 * code and the lane scanner hands the text here. No network is needed. */
int on_release_code(const char *code)
{
    char lane[ID_LEN], order[ID_LEN], mac_hex[65], body[80], calc[65];
    long long expiry;
    unsigned char mac[32];

    if (sscanf(code, "%23[^|]|%23[^|]|%lld|%64s", lane, order, &expiry, mac_hex) != 4) return 0;
    if (strcmp(lane, LANE_ID) != 0) return 0;                      /* issued for another lane */
    int64_t now = now_ms();
    if (now == 0 || now / 1000 > expiry) return 0;                 /* expired, or clock unknown */
    if (seen(order)) return 0;                                     /* one code, one exit */

    int n = snprintf(body, sizeof body, "%s|%s|%lld", lane, order, expiry);
    const mbedtls_md_info_t *md = mbedtls_md_info_from_type(MBEDTLS_MD_SHA256);
    if (mbedtls_md_hmac(md, lane_key, sizeof lane_key, (const unsigned char *)body, (size_t)n, mac) != 0) return 0;
    for (int i = 0; i < 32; i++) sprintf(calc + 2 * i, "%02x", mac[i]);
    if (strlen(mac_hex) != 64 || !equal_ct(calc, mac_hex, 64)) return 0;

    if (relay_open_pulse() != 0) return 0;
    remember(order);
    log_offline_release(order);            /* uploaded later so billing can reconcile */
    return 1;
}
