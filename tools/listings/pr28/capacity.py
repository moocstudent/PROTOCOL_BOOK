"""capacity.py — the GATE1 bench as a script for your capacity review.

Every constant here is an assumption. Replace each one with a measurement.
"""
from math import ceil

# (stage, (p50, p99) in ms) — a dict means the value depends on a design choice
STAGES = [
    ("payment confirmed",       {"notify": (900, 3000), "query": (250, 900)}),
    ("order update + command",  (8, 40)),
    ("route lookup (Redis)",    (1, 4)),
    ("hand-off to access node", {"mq": (6, 60), "rpc": (3, 25)}),
    ("MQTT downlink to gate",   {"4g": (90, 450), "wired": (20, 80)}),
    ("controller + barrier",    (300, 500)),
]


def plan(lots=80_000, lanes=4, devices_per_lane=2, passes_per_hour=40, msgs_per_pass=8,
         keepalive_s=60, per_node_ceiling=200_000, pay_share=0.35, spare_node=True,
         confirm="notify", handoff="mq", network="4g"):
    conns = lots * lanes * devices_per_lane
    business = lots * lanes * passes_per_hour * msgs_per_pass / 3600
    exits = lots * (lanes / 2) * passes_per_hour / 3600
    nodes = ceil(conns / per_node_ceiling) + (1 if spare_node else 0)
    uplink = business / 2

    choice = {"payment confirmed": confirm,
              "hand-off to access node": handoff,
              "MQTT downlink to gate": network}
    budget = []
    for name, value in STAGES:
        p50, p99 = value[choice[name]] if isinstance(value, dict) else value
        budget.append((name, p50, p99))

    return {
        "connections":            conns,
        "heartbeats_per_s":       round(conns / keepalive_s),
        "business_msgs_per_s":    round(business),
        "access_nodes":           nodes,
        "per_node_after_failure": round(conns / (nodes - 1)) if nodes > 1 else None,
        "route_table_mib":        round(conns * 120 / 2**20, 1),
        "uplink_partitions":      max(4, ceil(uplink / 1500 / 4) * 4),
        "h5_gateway_qps":         round(exits * pay_share * 6),
        "p50_ms":                 sum(b[1] for b in budget),
        "p99_ms_upper_bound":     sum(b[2] for b in budget),   # sum of P99s: conservative
        "budget":                 budget,
    }


if __name__ == "__main__":
    for confirm in ("notify", "query"):
        p = plan(confirm=confirm)
        print(f"\n== payment confirmed by {confirm} ==")
        for key, value in p.items():
            if key != "budget":
                print(f"  {key:24s} {value}")
        worst = max(p["budget"], key=lambda b: b[2])
        verdict = "meets" if p["p99_ms_upper_bound"] <= 3000 else "misses"
        print(f"  worst stage: {worst[0]} (P99 {worst[2]} ms) -> {verdict} the 3 s target")
