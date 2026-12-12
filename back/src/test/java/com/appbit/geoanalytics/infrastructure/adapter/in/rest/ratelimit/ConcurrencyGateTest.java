package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties.AiLimitsProperties;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class ConcurrencyGateTest {

    @Test
    void allowsUpToMaxConcurrentAndRejectsBeyond() {
        ConcurrencyGate gate = gate(2);

        assertThat(gate.tryAcquire()).isTrue();
        assertThat(gate.tryAcquire()).isTrue();
        assertThat(gate.inFlight()).isEqualTo(2);
        assertThat(gate.tryAcquire()).isFalse();

        gate.release();
        gate.release();

        assertThat(gate.inFlight()).isZero();
        assertThat(gate.tryAcquire()).isTrue();
    }

    @Test
    void releasesSlotAfterConcurrentUse() throws Exception {
        ConcurrencyGate gate = gate(1);
        ExecutorService executor = Executors.newSingleThreadExecutor();
        AtomicInteger served = new AtomicInteger();

        try {
            for (int i = 0; i < 3; i++) {
                assertThat(executor.submit(() -> {
                    if (!gate.tryAcquire()) {
                        return false;
                    }
                    try {
                        served.incrementAndGet();
                        return true;
                    } finally {
                        gate.release();
                    }
                }).get(5, TimeUnit.SECONDS)).isTrue();
            }
        } finally {
            executor.shutdownNow();
        }

        assertThat(served.get()).isEqualTo(3);
    }

    @Test
    void exposesInFlightGauge() {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        gate(1, registry);

        assertThat(registry.get("api.ai.concurrency.inflight").gauge().value()).isEqualTo(0.0);
    }

    private static ConcurrencyGate gate(int maxConcurrent) {
        return new ConcurrencyGate(new AiLimitsProperties(maxConcurrent), new SimpleMeterRegistry());
    }

    private static ConcurrencyGate gate(int maxConcurrent, SimpleMeterRegistry registry) {
        return new ConcurrencyGate(new AiLimitsProperties(maxConcurrent), registry);
    }
}