package com.example.park.access;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.boot.availability.AvailabilityChangeEvent;
import org.springframework.boot.availability.ReadinessState;
import org.springframework.cloud.client.serviceregistry.Registration;
import org.springframework.cloud.client.serviceregistry.ServiceRegistry;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Component;

/**
 * Plugs the Netty access node into the Spring Boot lifecycle.
 *
 * start: bind 8883 once Redis, RocketMQ and Nacos clients are ready.
 * stop:  leave the load balancer and Nacos FIRST, then close connections at a
 *        controlled rate — never all at once (compare "graceful drain" with
 *        "process crash" on the GATE2 bench).
 */
@Component
public class AccessNodeLifecycle implements SmartLifecycle {

    private final MqttAccessServer server;
    private final ServiceRegistry<Registration> registry;
    private final Registration registration;
    private final ApplicationEventPublisher events;
    private final AccessProperties props;
    private volatile boolean running;

    public AccessNodeLifecycle(MqttAccessServer server, ServiceRegistry<Registration> registry,
                               Registration registration, ApplicationEventPublisher events,
                               AccessProperties props, MeterRegistry meters) {
        this.server = server;
        this.registry = registry;
        this.registration = registration;
        this.events = events;
        this.props = props;
        Gauge.builder("park.access.connections", server, MqttAccessServer::connectionCount)
             .tag("node", props.getNodeId())
             .register(meters);
    }

    @Override
    public void start() {
        try {
            server.start();
            running = true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("access node failed to bind", e);
        }
    }

    @Override
    public void stop(Runnable callback) {
        Thread drain = new Thread(() -> {
            try {
                // 1. readiness DOWN: the L4 balancer's health check stops sending new devices here
                AvailabilityChangeEvent.publish(events, this, ReadinessState.REFUSING_TRAFFIC);
                // 2. leave Nacos, so command-service and operators stop choosing this node
                registry.deregister(registration);
                Thread.sleep(props.getDeregisterGraceMillis());        // e.g. 10 s for both to notice
                // 3. stop accepting, then drain at a rate the rest of the fleet can absorb
                server.stopAccepting();
                server.drain(props.getDrainPerSecond());                // e.g. 2,000 connections a second
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } finally {
                running = false;
                callback.run();                                         // within timeout-per-shutdown-phase
            }
        }, "access-drain");
        drain.start();
    }

    @Override
    public void stop() {
        // SmartLifecycle beans are stopped through stop(Runnable)
    }

    @Override
    public boolean isRunning() {
        return running;
    }

    /** Highest phase: started last and stopped first, while Redis and RocketMQ clients still work. */
    @Override
    public int getPhase() {
        return Integer.MAX_VALUE;
    }
}
