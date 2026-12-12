package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

/**
 * Source of rate limit buckets.
 *
 * <p>This is the single seam between the REST rate limiter and the state
 * holder. The in-memory implementation is backed by a bounded Caffeine cache;
 * a distributed implementation (e.g. Bucket4j Redis proxy manager) can replace
 * it without touching the filter.</p>
 */
public interface RateLimitStore {

    /**
     * Returns the bucket for the given scope and client.
     *
     * <p>Buckets are shared between concurrent requests and must be thread-safe.</p>
     *
     * @param scope one of {@link RateLimitScopes} values backed by a configured rule
     * @param clientKey identity of the rate limited client
     * @return the bucket enforcing the scope rule for the client
     * @throws IllegalArgumentException when the scope has no configured rule
     */
    RateLimitBucket bucket(String scope, String clientKey);
}