package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

/**
 * Outcome of a single token consumption attempt.
 *
 * @param consumed {@code true} when the request consumed a token and may proceed
 * @param remainingTokens tokens available after the attempt
 * @param nanosToWaitForRefill estimated time until the bucket refills a token,
 *                            always non-negative
 */
public record Consumption(
        boolean consumed,
        long remainingTokens,
        long nanosToWaitForRefill
) {
}