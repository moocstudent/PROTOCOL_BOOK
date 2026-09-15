#!/usr/bin/env bash
# tune.sh — one access node that must survive ~160,000 connections after a failover.
set -euo pipefail

# --- kernel ---------------------------------------------------------------
cat >/etc/sysctl.d/90-mqtt-access.conf <<'EOF'
fs.file-max = 2097152
fs.nr_open = 2097152
net.core.somaxconn = 65535
net.ipv4.tcp_max_syn_backlog = 65535
net.core.netdev_max_backlog = 16384
# idle MQTT connections: small default buffers, autotuning grows the busy ones
net.ipv4.tcp_rmem = 4096 16384 4194304
net.ipv4.tcp_wmem = 4096 16384 4194304
# total TCP memory in pages (4 KB): pressure at 4 GB, hard limit at 6 GB
net.ipv4.tcp_mem = 786432 1048576 1572864
EOF
sysctl --system

# --- file descriptors: systemd services ignore limits.conf, set it on the unit -----
mkdir -p /etc/systemd/system/park-access.service.d
printf '[Service]\nLimitNOFILE=1048576\n' >/etc/systemd/system/park-access.service.d/limits.conf
systemctl daemon-reload

# --- JVM ------------------------------------------------------------------------
# Netty's pooled buffers live in direct memory: size it explicitly, it is not the heap.
cat >/etc/park-access/jvm.options <<'EOF'
-Xms8g
-Xmx8g
-XX:MaxDirectMemorySize=8g
-XX:+UseZGC
-XX:+ZGenerational
-Dio.netty.allocator.type=pooled
-Dio.netty.leakDetection.level=simple
EOF

# --- checks ----------------------------------------------------------------------
ss -s                              # established connections
cat /proc/sys/fs/file-nr           # allocated / free / max file handles

# --- load test from separate machines ------------------------------------------
# One client IP has only ~64K ephemeral ports towards one server ip:port,
# so a million-connection test needs many source addresses.
for ip in 10.0.8.11 10.0.8.12 10.0.8.13; do
  emqtt_bench conn -h access-lb.internal -p 8883 -S \
    -c 60000 -i 2 -k 60 --ifaddr "$ip" &
done
wait
