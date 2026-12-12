package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

/**
 * A token bucket used to enforce one rate limit policy.
 *
 * <p>Implementations must be thread-safe. The granularity of the limit
 * (per client, per scope, global) is decided by the store that creates the
 * bucket.</p>
 */
public interface RateLimitBucket {

    /**
     * Attempts to consume a single token.
     *
     * @return consumption outcome with remaining tokens and refill wait time
     */
    Consumption tryConsume();

    /**
     * @return the maximum number of tokens the bucket can hold (burst capacity)
     */
    long capacity();

    /**
     * @return tokens currently available without consuming one
     */
    long remainingTokens();
}