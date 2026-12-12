package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties.RateLimitProperties;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RateLimitPropertiesTest {

    @Test
    void defaultsCacheSizeAndExpiryWhenMissing() {
        var properties = baseProperties();

        assertThat(properties.clientCacheMaxSize()).isEqualTo(10_000);
        assertThat(properties.clientCacheExpireMinutes()).isEqualTo(1440);
    }

    @Test
    void normalizesTrustedProxyCidrs() {
        var properties = new RateLimitProperties(
                true,
                "CF-Connecting-IP",
                false,
                List.of(" 10.0.0.0/8 ", "", "192.168.1.0/24"),
                defaultTiers(),
                defaultGlobal(),
                null,
                null,
                null
        );

        assertThat(properties.trustedProxyCidrs()).containsExactly("10.0.0.0/8", "192.168.1.0/24");
    }

    @Test
    void rejectsRefillAboveCapacity() {
        assertThatThrownBy(() -> new RateLimitProperties(
                true,
                "CF-Connecting-IP",
                false,
                List.of(),
                new RateLimitProperties.Tiers(
                        new RateLimitProperties.RateLimit(5, 10, Duration.ofMinutes(1)),
                        defaultReads()
                ),
                defaultGlobal(),
                16,
                10,
                null
        )).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsNonPositiveRefillPeriod() {
        assertThatThrownBy(() -> new RateLimitProperties(
                true,
                "CF-Connecting-IP",
                false,
                List.of(),
                new RateLimitProperties.Tiers(
                        new RateLimitProperties.RateLimit(5, 5, Duration.ofSeconds(-1)),
                        defaultReads()
                ),
                defaultGlobal(),
                16,
                10,
                null
        )).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsMissingTiers() {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

        var violations = validator.validate(new RateLimitProperties(
                true, "CF-Connecting-IP", false, List.of(), null, defaultGlobal(), 16, 10, null
        ));

        assertThat(violations).isNotEmpty();
    }

    @Test
    void defaultsAbuseWhenMissing() {
        var properties = new RateLimitProperties(
                true, "CF-Connecting-IP", false, List.of(), defaultTiers(), defaultGlobal(), 16, 10, null
        );

        assertThat(properties.abuse()).isEqualTo(RateLimitProperties.Abuse.DEFAULT);
    }

    @Test
    void rejectsNonPositiveAbuseWindow() {
        assertThatThrownBy(() -> new RateLimitProperties.Abuse(5, Duration.ZERO, Duration.ofMinutes(8)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsAbuseMaxPenaltyShorterThanWindow() {
        assertThatThrownBy(() -> new RateLimitProperties.Abuse(5, Duration.ofMinutes(2), Duration.ofMinutes(1)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsMissingAbuseFields() {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

        var violations = validator.validate(
                new RateLimitProperties.Abuse(null, Duration.ofMinutes(1), Duration.ofMinutes(8))
        );

        assertThat(violations).isNotEmpty();
    }

    private static RateLimitProperties baseProperties() {
        return new RateLimitProperties(
                true, "CF-Connecting-IP", false, List.of(), defaultTiers(), defaultGlobal(), null, null, null
        );
    }

    static RateLimitProperties.RateLimit defaultGlobal() {
        return new RateLimitProperties.RateLimit(300, 100, Duration.ofSeconds(1));
    }

    static RateLimitProperties.RateLimit defaultReads() {
        return new RateLimitProperties.RateLimit(60, 60, Duration.ofMinutes(1));
    }

    static RateLimitProperties.Tiers defaultTiers() {
        return new RateLimitProperties.Tiers(
                new RateLimitProperties.RateLimit(20, 20, Duration.ofMinutes(1)),
                defaultReads()
        );
    }
}