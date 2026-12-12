package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

/**
 * Logical scope names used to distinguish rate limit policies and metrics.
 *
 * <p>Each scope maps to one {@code appbit.api.rate-limit.tiers.*} or
 * {@code appbit.api.rate-limit.global} configuration rule.</p>
 */
public final class RateLimitScopes {

    public static final String AI = "ai";
    public static final String READS = "reads";
    public static final String GLOBAL = "global";
    public static final String AI_CONCURRENCY = "ai-concurrency";
    public static final String MAX = "max";

    private RateLimitScopes() {
    }
}