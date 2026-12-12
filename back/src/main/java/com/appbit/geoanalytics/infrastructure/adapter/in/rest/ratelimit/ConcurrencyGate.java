package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties.AiLimitsProperties;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.stereotype.Component;

import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

/**
 * Bulkhead for the Generative AI path.
 *
 * <p>Limits how many LLM requests may be in flight at the same time (default
 * {@code appbit.ai.max-concurrent}=4). This protects the AI provider quota and
 * downstream latency from out-of-order bursts that a token bucket alone cannot
 * control: a client with a large burst budget could otherwise stack many slow
 * model calls concurrently.</p>
 */
@Component
public class ConcurrencyGate {

    private static final long ACQUIRE_WAIT_MILLIS = 50;

    private final int maxConcurrent;
    private final Semaphore semaphore;

    public ConcurrencyGate(AiLimitsProperties properties, MeterRegistry meterRegistry) {
        this.maxConcurrent = properties.maxConcurrent();
        this.semaphore = new Semaphore(maxConcurrent, true);
        Gauge.builder("api.ai.concurrency.inflight", this, ConcurrencyGate::inFlight)
                .description("LLM requests currently in flight")
                .register(meterRegistry);
    }

    /**
     * Attempts to reserve one in-flight slot, waiting briefly for a release.
     *
     * @return {@code true} when a slot (now or after a short wait) was acquired
     */
    public boolean tryAcquire() {
        try {
            return semaphore.tryAcquire(ACQUIRE_WAIT_MILLIS, TimeUnit.MILLISECONDS);
        } catch (InterruptedException _) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    /**
     * Releases a previously acquired slot. Must be paired with a matching
     * {@link #tryAcquire()} in a {@code finally} block.
     */
    public void release() {
        semaphore.release();
    }

    /**
     * @return number of in-flight requests, for observability
     */
    public long inFlight() {
        return (long) maxConcurrent - semaphore.availablePermits();
    }
}