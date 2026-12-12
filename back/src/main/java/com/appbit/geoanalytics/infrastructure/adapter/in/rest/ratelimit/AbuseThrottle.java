package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

/**
 * Adaptive per-client abuse detector built on top of rate limit rejections.
 *
 * <p>When an identity exceeds {@code rejectionsThreshold} rejected requests
 * within {@code window}, it enters a cooldown penalty. Every further rejection
 * while penalised doubles the penalty (base = window) up to {@code maxPenalty}.
 * A successful request clears the state immediately; entries expire lazily so
 * quiet identities are never penalised.</p>
 *
 * <p>This is the second line of defence after the token buckets: it blocks
 * repeat offenders across all scopes with a single short-circuit rejection.</p>
 */
public final class AbuseThrottle {

    private final Clock clock;
    private final int rejectionsThreshold;
    private final Duration window;
    private final Duration maxPenalty;
    private final Cache<String, ClientState> cache;

    public AbuseThrottle(Clock clock, int rejectionsThreshold, Duration window, Duration maxPenalty, int maxCacheEntries) {
        this.clock = clock;
        this.rejectionsThreshold = rejectionsThreshold;
        this.window = window;
        this.maxPenalty = maxPenalty;
        this.cache = Caffeine.newBuilder()
                .maximumSize(maxCacheEntries)
                .expireAfterAccess(window.multipliedBy(2))
                .build();
    }

    /**
     * Records a rejected request for the identity, possibly escalating a penalty.
     */
    public void recordRejection(String identity) {
        Instant now = clock.instant();
        ClientState state = cache.get(identity, key -> new ClientState(now));

        if (now.isAfter(state.windowUntil)) {
            state.count = 0;
            state.windowUntil = now.plus(window);
        }

        state.count++;
        if (state.count < rejectionsThreshold) {
            return;
        }

        if (state.penaltyNanos == 0) {
            state.penaltyNanos = window.toNanos();
        } else if (state.penaltyNanos < maxPenalty.toNanos()) {
            state.penaltyNanos = Math.min(maxPenalty.toNanos(), state.penaltyNanos * 2);
        }
        state.penaltyUntil = now.plusNanos(state.penaltyNanos);
    }

    /**
     * Clears any penalty and rejection history for the client (a legitimate
     * request cools the identity down immediately).
     */
    public void recordSuccess(String identity) {
        cache.invalidate(identity);
    }

    /**
     * @return remaining penalty for the identity, or empty when it is not penalised
     */
    public Duration penaltyRemaining(String identity) {
        ClientState state = cache.getIfPresent(identity);
        if (state == null || state.penaltyNanos == 0) {
            return null;
        }

        Instant now = clock.instant();
        if (!now.isBefore(state.penaltyUntil)) {
            cache.invalidate(identity);
            return null;
        }

        return Duration.between(now, state.penaltyUntil);
    }

    private static final class ClientState {

        private Instant windowUntil;
        private int count;
        private long penaltyNanos;
        private Instant penaltyUntil;

        private ClientState(Instant created) {
            this.windowUntil = created;
        }
    }
}