"""agv_adapter.py — the vehicle side of VDA 5050, reduced to what WH2 is about.

Subscribes  uagv/v2/AcmeRobotics/AMR-0137/order           (QoS 0)
Publishes   uagv/v2/AcmeRobotics/AMR-0137/state            on every relevant event and at least once a second
            uagv/v2/AcmeRobotics/AMR-0137/connection       ONLINE on connect, CONNECTIONBROKEN as the will (QoS 1, retained)
"""
import json
import threading
import time
from datetime import datetime, timezone

import paho.mqtt.client as mqtt

BROKER = "broker"
MANUFACTURER, SERIAL = "AcmeRobotics", "AMR-0137"
PREFIX = f"uagv/v2/{MANUFACTURER}/{SERIAL}"


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


class MotionController:
    """Stands in for the vendor's motion SDK."""
    def to(self, position):
        time.sleep(1.0)                       # drive one edge
    def battery(self):
        return 87.0


class Vehicle:
    def __init__(self, drive):
        self.drive = drive
        self.lock = threading.Lock()
        self.header_id = 0
        self.order_id, self.order_update_id = "", 0
        self.nodes = []                       # the current order's nodes, sorted by sequenceId
        self.last_node_id, self.last_node_seq = "", 0
        self.driving = False
        self.errors = []

    # ------------------------------------------------------------ orders
    def on_order(self, order):
        first = order["nodes"][0]
        with self.lock:
            same = order["orderId"] == self.order_id
            if same and order["orderUpdateId"] < self.order_update_id:
                self.errors = [error("orderUpdateError", "stale orderUpdateId")]   # an old update arrived late
            elif same and order["orderUpdateId"] == self.order_update_id:
                pass                                                              # a repeat: already applied
            elif same and (first["nodeId"], first["sequenceId"]) != self._base_end():
                self.errors = [error("orderUpdateError", "update does not start at the end of the base")]
            else:
                kept = [n for n in self.nodes if n["sequenceId"] < first["sequenceId"]] if same else []
                self.nodes = kept + sorted(order["nodes"], key=lambda n: n["sequenceId"])
                if not same:                                                      # a new order starts where the vehicle stands
                    self.last_node_id, self.last_node_seq = first["nodeId"], first["sequenceId"]
                self.order_id, self.order_update_id, self.errors = order["orderId"], order["orderUpdateId"], []
        self.publish_state()                  # with QoS 0, this state is how the fleet manager learns it arrived

    def _base_end(self):
        released = [n for n in self.nodes if n["released"]]
        if not released:
            return self.last_node_id, self.last_node_seq
        return released[-1]["nodeId"], released[-1]["sequenceId"]

    def _next_node(self):
        with self.lock:
            for n in self.nodes:
                if n["sequenceId"] > self.last_node_seq:
                    return n if n["released"] else None    # horizon: known, not allowed
            return None

    # ------------------------------------------------------------ driving
    def run(self):
        while True:
            node = self._next_node()
            if node is None:
                if self.driving:
                    self.driving = False
                    self.publish_state()                   # event: stopped at the end of the base
                time.sleep(0.02)
                continue
            if not self.driving:
                self.driving = True
                self.publish_state()                       # event: driving again
            self.drive.to(node.get("nodePosition"))
            with self.lock:
                self.last_node_id, self.last_node_seq = node["nodeId"], node["sequenceId"]
            self.publish_state()                           # event: node reached — do not wait for the timer

    # ------------------------------------------------------------ messages
    def state(self):
        with self.lock:
            self.header_id += 1
            return {
                "headerId": self.header_id, "timestamp": now_iso(), "version": "2.0.0",
                "manufacturer": MANUFACTURER, "serialNumber": SERIAL,
                "orderId": self.order_id, "orderUpdateId": self.order_update_id,
                "lastNodeId": self.last_node_id, "lastNodeSequenceId": self.last_node_seq,
                "driving": self.driving, "operatingMode": "AUTOMATIC",
                "nodeStates": [{"nodeId": n["nodeId"], "sequenceId": n["sequenceId"], "released": n["released"]}
                               for n in self.nodes if n["sequenceId"] > self.last_node_seq],
                "edgeStates": [], "actionStates": [], "errors": self.errors,
                "batteryState": {"batteryCharge": self.drive.battery(), "charging": False},
                "safetyState": {"eStop": "NONE", "fieldViolation": False},
            }

    def publish_state(self):
        client.publish(PREFIX + "/state", json.dumps(self.state()), qos=0)


def error(kind, text):
    return {"errorType": kind, "errorLevel": "WARNING", "errorDescription": text}


def connection(state):
    return json.dumps({"headerId": 0, "timestamp": now_iso(), "version": "2.0.0",
                       "manufacturer": MANUFACTURER, "serialNumber": SERIAL, "connectionState": state})


def on_connect(c, userdata, flags, reason_code, properties):
    c.publish(PREFIX + "/connection", connection("ONLINE"), qos=1, retain=True)
    c.subscribe(PREFIX + "/order", qos=0)


def on_message(c, userdata, msg):
    if msg.topic.endswith("/order"):
        vehicle.on_order(json.loads(msg.payload))


vehicle = Vehicle(MotionController())
client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=SERIAL, clean_session=False)
client.will_set(PREFIX + "/connection", connection("CONNECTIONBROKEN"), qos=1, retain=True)
client.on_connect, client.on_message = on_connect, on_message
client.reconnect_delay_set(min_delay=1, max_delay=10)
client.connect(BROKER, 1883, keepalive=10)
client.loop_start()


def timer():
    while True:                                    # the floor under event-driven state
        time.sleep(1.0)
        vehicle.publish_state()


threading.Thread(target=timer, daemon=True).start()
vehicle.run()
