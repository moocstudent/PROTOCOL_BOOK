// edge_gateway.go — one Sparkplug B edge node for a conveyor zone.
//
// Polls Modbus TCP holding registers once a second, publishes DDATA only on
// change (per-point deadband plus a heartbeat), sends births and data only while
// the primary host's STATE says online, and queues locally otherwise. Queue is a
// bounded, drop-oldest disk queue defined in queue.go.
package main

import (
	"encoding/json"
	"fmt"
	"log"
	"math"
	"sync"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
	"github.com/goburrow/modbus"
	"google.golang.org/protobuf/proto"

	spb "example.com/wh/sparkplug_b" // generated from Eclipse Tahu's sparkplug_b.proto
)

const (
	group     = "WH-SZ01"
	edgeNode  = "edge-03"
	device    = "conveyor-07"
	hostID    = "wh-sz01-host"
	heartbeat = 5 * time.Minute
)

// Sparkplug B data types used here
const (
	typeInt64   = 4
	typeFloat   = 9
	typeBoolean = 11
)

type point struct {
	name     string
	alias    uint64
	register uint16  // holding register address
	scale    float64 // raw → engineering units
	deadband float64 // in engineering units
	last     float64
	lastSent time.Time
}

var (
	points = []*point{
		{name: "Motor1/CurrentA", alias: 1, register: 100, scale: 0.01, deadband: 0.5, last: math.NaN()},
		{name: "Motor2/CurrentA", alias: 2, register: 101, scale: 0.01, deadband: 0.5, last: math.NaN()},
		{name: "Belt/SpeedMps", alias: 3, register: 110, scale: 0.001, deadband: 0.05, last: math.NaN()},
	}
	mu         sync.Mutex // guards points, seq, hostOnline and the publish order
	seq        uint64     // 0–255 across NBIRTH, DBIRTH, NDATA, DDATA of this edge node
	bdSeq      uint64     // pairs a birth with its death certificate, 0–255
	hostOnline bool
	queue      = NewQueue("/var/lib/edge/queue", 256<<20)
)

func topic(kind, dev string) string {
	if dev == "" {
		return fmt.Sprintf("spBv1.0/%s/%s/%s", group, kind, edgeNode)
	}
	return fmt.Sprintf("spBv1.0/%s/%s/%s/%s", group, kind, edgeNode, dev)
}

func nextSeq() *uint64 { s := seq; seq = (seq + 1) % 256; return &s }
func now() *uint64     { return proto.Uint64(uint64(time.Now().UnixMilli())) }

func main() {
	mb := modbus.TCPClient("conveyor-plc-07:502")
	for ; ; bdSeq = (bdSeq + 1) % 256 { // every CONNECT gets the next bdSeq
		death, _ := proto.Marshal(&spb.Payload{Timestamp: now(), Metrics: []*spb.Payload_Metric{
			{Name: proto.String("bdSeq"), Datatype: proto.Uint32(typeInt64), Value: &spb.Payload_Metric_LongValue{LongValue: bdSeq}},
		}})
		opts := mqtt.NewClientOptions().AddBroker("tcp://broker:1883").SetClientID(edgeNode).
			SetCleanSession(true).SetKeepAlive(30 * time.Second).SetAutoReconnect(false).
			SetBinaryWill(topic("NDEATH", ""), death, 1, false) // the broker publishes this if we vanish

		c := mqtt.NewClient(opts)
		if t := c.Connect(); t.Wait() && t.Error() != nil {
			log.Printf("broker unreachable: %v", t.Error())
			sample(mb, nil, 30*time.Second) // keep sampling into the queue, then retry
			continue
		}
		c.Subscribe("spBv1.0/STATE/"+hostID, 1, onState) // retained: says at once whether the host is up
		c.Subscribe(topic("NCMD", ""), 0, onCommand)
		sample(mb, c, 0) // returns when the connection drops
		mu.Lock()
		hostOnline = false
		mu.Unlock()
		c.Disconnect(250)
	}
}

// sample polls once a second; with a live client it runs until the connection drops.
func sample(mb modbus.Client, c mqtt.Client, limit time.Duration) {
	end := time.Now().Add(limit)
	for tick := time.NewTicker(time.Second); ; <-tick.C {
		if c == nil && time.Now().After(end) || c != nil && !c.IsConnectionOpen() {
			tick.Stop()
			return
		}
		reg, err := mb.ReadHoldingRegisters(100, 11) // registers 100–110, two bytes each
		if err != nil {
			log.Printf("modbus: %v", err)
			continue
		}
		mu.Lock()
		switch changed := changes(reg, time.Now()); {
		case len(changed) == 0:
		case c != nil && hostOnline:
			publish(c, topic("DDATA", device), &spb.Payload{Timestamp: now(), Seq: nextSeq(), Metrics: changed})
		default:
			queue.Push(changed) // host offline or no broker: store, never publish into the void
		}
		mu.Unlock()
	}
}

// changes applies deadband and heartbeat; all changes of one second share one DDATA.
func changes(reg []byte, t time.Time) []*spb.Payload_Metric {
	var out []*spb.Payload_Metric
	for _, p := range points {
		i := int(p.register-100) * 2
		v := float64(uint16(reg[i])<<8|uint16(reg[i+1])) * p.scale
		if !math.IsNaN(p.last) && math.Abs(v-p.last) < p.deadband && t.Sub(p.lastSent) < heartbeat {
			continue
		}
		p.last, p.lastSent = v, t
		out = append(out, &spb.Payload_Metric{
			Alias:     proto.Uint64(p.alias), // after DBIRTH the alias alone names the metric
			Timestamp: proto.Uint64(uint64(t.UnixMilli())),
			Value:     &spb.Payload_Metric_FloatValue{FloatValue: float32(v)},
		})
	}
	return out
}

// onState follows the primary host: births and history only after it comes online.
func onState(c mqtt.Client, m mqtt.Message) {
	var s struct {
		Online    bool  `json:"online"`
		Timestamp int64 `json:"timestamp"`
	}
	if json.Unmarshal(m.Payload(), &s) != nil {
		return
	}
	mu.Lock()
	defer mu.Unlock()
	was := hostOnline
	hostOnline = s.Online
	if s.Online && !was {
		publishBirths(c) // the host must know every metric and alias before any data
		go replay(c, 500)
	}
}

func publishBirths(c mqtt.Client) {
	seq = 0
	publish(c, topic("NBIRTH", ""), &spb.Payload{Timestamp: now(), Seq: nextSeq(), Metrics: []*spb.Payload_Metric{
		{Name: proto.String("bdSeq"), Datatype: proto.Uint32(typeInt64), Value: &spb.Payload_Metric_LongValue{LongValue: bdSeq}},
		{Name: proto.String("Node Control/Rebirth"), Datatype: proto.Uint32(typeBoolean), Value: &spb.Payload_Metric_BooleanValue{BooleanValue: false}},
	}})
	birth := &spb.Payload{Timestamp: now(), Seq: nextSeq()}
	for _, p := range points {
		m := &spb.Payload_Metric{Name: proto.String(p.name), Alias: proto.Uint64(p.alias), Datatype: proto.Uint32(typeFloat)}
		if math.IsNaN(p.last) {
			m.IsNull = proto.Bool(true) // not sampled yet
		} else {
			m.Value = &spb.Payload_Metric_FloatValue{FloatValue: float32(p.last)}
		}
		birth.Metrics = append(birth.Metrics, m)
	}
	publish(c, topic("DBIRTH", device), birth)
}

// replay sends the stored history, flagged is_historical, without drowning the host.
func replay(c mqtt.Client, perSecond int) {
	gap := time.Second / time.Duration(perSecond)
	for {
		batch, ok := queue.Pop()
		if !ok {
			return
		}
		for _, m := range batch {
			m.IsHistorical = proto.Bool(true)
		}
		mu.Lock()
		if !hostOnline {
			queue.PushFront(batch) // the host left again: keep it for next time
			mu.Unlock()
			return
		}
		publish(c, topic("DDATA", device), &spb.Payload{Timestamp: now(), Seq: nextSeq(), Metrics: batch})
		mu.Unlock()
		time.Sleep(gap)
	}
}

func onCommand(c mqtt.Client, m mqtt.Message) {
	var p spb.Payload
	if proto.Unmarshal(m.Payload(), &p) != nil {
		return
	}
	for _, metric := range p.Metrics {
		if metric.GetName() == "Node Control/Rebirth" && metric.GetBooleanValue() {
			mu.Lock()
			publishBirths(c)
			mu.Unlock()
		}
	}
}

func publish(c mqtt.Client, t string, p *spb.Payload) {
	if b, err := proto.Marshal(p); err == nil {
		c.Publish(t, 0, false, b) // data at QoS 0: seq tells the host if anything went missing
	}
}
