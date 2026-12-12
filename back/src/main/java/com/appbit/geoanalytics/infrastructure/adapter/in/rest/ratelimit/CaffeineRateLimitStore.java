package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties.RateLimitProperties;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory rate limit store backed by a bounded Caffeine cache.
 *
 * <p>One token bucket is created per scope and client key. The cache is
 * bounded by {@code appbit.api.rate-limit.client-cache-max-size} entries and
 * evicts idle entries after {@code client-cache-expire-minutes}, preventing
 * unbounded memory growth from a flood of unique client addresses (DoS
 * hardening).</p>
 *
 * <p>Limits are enforced per application instance. Replace this store with a
 * distributed implementation when the service runs more than one instance.</p>
 */
@Component
public class CaffeineRateLimitStore implements RateLimitStore {

    private static final String KEY_SEPARATOR = "|";

    private final Map<String, RateLimitProperties.RateLimit> rules = new ConcurrentHashMap<>();
    private final Cache<String, RateLimitBucket> buckets;

    public CaffeineRateLimitStore(RateLimitProperties properties) {
        this.buckets = Caffeine.newBuilder()
                .maximumSize(properties.clientCacheMaxSize())
                .expireAfterAccess(Duration.ofMinutes(properties.clientCacheExpireMinutes()))
                .build();
        this.rules.put(RateLimitScopes.AI, properties.tiers().ai());
        this.rules.put(RateLimitScopes.READS, properties.tiers().reads());
        this.rules.put(RateLimitScopes.GLOBAL, properties.global());
    }

    @Override
    public RateLimitBucket bucket(String scope, String clientKey) {
        if (scope == null || scope.isBlank()) {
            throw new IllegalArgumentException("Rate limit scope must not be blank");
        }

        if (clientKey == null || clientKey.isBlank()) {
            throw new IllegalArgumentException("Rate limit client key must not be blank");
        }

        RateLimitProperties.RateLimit rule = rules.get(scope);
        if (rule == null) {
            throw new IllegalArgumentException("No rate limit rule configured for scope: " + scope);
        }

        String cacheKey = scope + KEY_SEPARATOR + clientKey;
        return buckets.get(cacheKey, _ -> new Bucket4jBucket(buildBucket(rule), rule.capacity()));
    }

    private static Bucket buildBucket(RateLimitProperties.RateLimit rule) {
        Bandwidth bandwidth = Bandwidth.builder()
                .capacity(rule.capacity())
                .refillGreedy(rule.refill(), rule.refillPeriod())
                .build();
        return Bucket.builder().addLimit(bandwidth).build();
    }

    private record Bucket4jBucket(Bucket bucket, long capacity) implements RateLimitBucket {

        @Override
        public Consumption tryConsume() {
            var probe = bucket.tryConsumeAndReturnRemaining(1);
            return new Consumption(
                    probe.isConsumed(),
                    probe.getRemainingTokens(),
                    probe.getNanosToWaitForRefill()
            );
        }

        @Override
        public long capacity() {
            return capacity;
        }

        @Override
        public long remainingTokens() {
            return bucket.getAvailableTokens();
        }
    }
}