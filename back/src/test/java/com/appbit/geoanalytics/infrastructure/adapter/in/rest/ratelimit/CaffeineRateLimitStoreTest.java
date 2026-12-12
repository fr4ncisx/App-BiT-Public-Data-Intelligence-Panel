package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties.RateLimitProperties;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CaffeineRateLimitStoreTest {

    private final CaffeineRateLimitStore store = new CaffeineRateLimitStore(properties());

    @Test
    void consumesTokensUntilExhausted() {
        var bucket = store.bucket(RateLimitScopes.READS, "client-1");

        assertThat(bucket.tryConsume().consumed()).isTrue();
        assertThat(bucket.tryConsume().consumed()).isTrue();
        assertThat(bucket.tryConsume().consumed()).isFalse();
        assertThat(bucket.remainingTokens()).isZero();
    }

    @Test
    void scopesAreIndependent() {
        var reads = store.bucket(RateLimitScopes.READS, "client-1");
        var ai = store.bucket(RateLimitScopes.AI, "client-1");

        reads.tryConsume();
        reads.tryConsume();

        assertThat(ai.tryConsume().consumed()).isTrue();
    }

    @Test
    void clientsAreIndependent() {
        var first = store.bucket(RateLimitScopes.READS, "client-1");
        var second = store.bucket(RateLimitScopes.READS, "client-2");

        first.tryConsume();
        first.tryConsume();

        assertThat(second.tryConsume().consumed()).isTrue();
    }

    @Test
    void globalRuleIsApplied() {
        var bucket = store.bucket(RateLimitScopes.GLOBAL, "client-1");

        assertThat(bucket.capacity()).isEqualTo(3);
    }

    @Test
    void rejectsUnknownScope() {
        assertThatThrownBy(() -> store.bucket("unknown", "client-1"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("No rate limit rule configured for scope: unknown");
    }

    @Test
    void reusesBucketInstanceWhileCached() {
        CaffeineRateLimitStore sizedStore = new CaffeineRateLimitStore(properties(2, 16, 10));

        var first = sizedStore.bucket(RateLimitScopes.READS, "client-1");
        first.tryConsume();

        assertThat(sizedStore.bucket(RateLimitScopes.READS, "client-1")).isSameAs(first);
        assertThat(sizedStore.bucket(RateLimitScopes.READS, "client-1").remainingTokens()).isEqualTo(1);
    }

    @Test
    void reportsWaitForNextTokenAfterExhaustion() {
        var bucket = store.bucket(RateLimitScopes.READS, "client-1");
        bucket.tryConsume();
        bucket.tryConsume();

        var exhausted = bucket.tryConsume();

        assertThat(exhausted.consumed()).isFalse();
        assertThat(exhausted.nanosToWaitForRefill()).isPositive();
    }

    @Test
    void rejectsBlankScopeOrClientKey() {
        assertThatThrownBy(() -> store.bucket("  ", "client-1"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> store.bucket(RateLimitScopes.READS, " "))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private static RateLimitProperties properties() {
        return properties(2, 16, 10);
    }

    private static RateLimitProperties properties(int readsCapacity, int cacheMaxSize, int cacheExpireMinutes) {
        return new RateLimitProperties(
                true,
                "CF-Connecting-IP",
                false,
                List.of(),
                new RateLimitProperties.Tiers(
                        new RateLimitProperties.RateLimit(2, 2, Duration.ofMinutes(1)),
                        new RateLimitProperties.RateLimit(readsCapacity, readsCapacity, Duration.ofMinutes(1))
                ),
                new RateLimitProperties.RateLimit(3, 3, Duration.ofSeconds(1)),
                cacheMaxSize,
                cacheExpireMinutes,
                null
        );
    }
}