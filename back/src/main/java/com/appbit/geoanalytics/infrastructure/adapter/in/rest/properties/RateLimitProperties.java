package com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;
import java.util.List;

@ConfigurationProperties(prefix = "appbit.api.rate-limit")
@Validated
public record RateLimitProperties(
        @NotNull(message = "appbit.api.rate-limit.enabled must not be null")
        Boolean enabled,
        @NotBlank(message = "appbit.api.rate-limit.client-ip-header must not be blank")
        String clientIpHeader,
        @NotNull(message = "appbit.api.rate-limit.use-client-ip-header must not be null")
        Boolean useClientIpHeader,
        List<String> trustedProxyCidrs,
        @Valid @NotNull(message = "appbit.api.rate-limit.tiers must not be null")
        Tiers tiers,
        @Valid @NotNull(message = "appbit.api.rate-limit.global must not be null")
        RateLimit global,
        @Min(value = 16, message = "appbit.api.rate-limit.client-cache-max-size must be at least 16")
        Integer clientCacheMaxSize,
        @Min(value = 10, message = "appbit.api.rate-limit.client-cache-expire-minutes must be at least 10")
        Integer clientCacheExpireMinutes,
        @Valid Abuse abuse
) {

    public RateLimitProperties {
        enabled = enabled == null ? null : enabled;
        clientIpHeader = clientIpHeader == null ? null : clientIpHeader.strip();
        trustedProxyCidrs = trustedProxyCidrs == null
                ? List.of()
                : trustedProxyCidrs.stream().filter(v -> v != null && !v.isBlank()).map(String::strip).toList();
        clientCacheMaxSize = clientCacheMaxSize == null ? 10_000 : clientCacheMaxSize;
        clientCacheExpireMinutes = clientCacheExpireMinutes == null ? 1440 : clientCacheExpireMinutes;
        abuse = abuse == null ? Abuse.DEFAULT : abuse;
    }

    public record Tiers(
            @Valid @NotNull RateLimit ai,
            @Valid @NotNull RateLimit reads
    ) {
    }

    /**
     * Adaptive anti-abuse settings: after {@code rejectionsThreshold} rejected
     * requests within {@code window} an identity is penalised with a growing
     * cooldown (base = window, doubling up to {@code maxPenalty}).
     */
    public record Abuse(
            @NotNull(message = "appbit.api.rate-limit.abuse.rejections-threshold must not be null")
            @Min(value = 1, message = "appbit.api.rate-limit.abuse.rejections-threshold must be at least 1")
            Integer rejectionsThreshold,
            @NotNull(message = "appbit.api.rate-limit.abuse.window must not be null")
            Duration window,
            @NotNull(message = "appbit.api.rate-limit.abuse.max-penalty must not be null")
            Duration maxPenalty
    ) {

        public static final Abuse DEFAULT = new Abuse(5, Duration.ofMinutes(1), Duration.ofMinutes(8));

        public Abuse {
            if (window != null && window.compareTo(Duration.ZERO) <= 0) {
                throw new IllegalArgumentException("abuse.window must be a positive duration");
            }

            if (maxPenalty != null && maxPenalty.compareTo(window) < 0) {
                throw new IllegalArgumentException("abuse.max-penalty must not be shorter than abuse.window");
            }
        }
    }

    public record RateLimit(
            @NotNull @Min(1) Integer capacity,
            @NotNull @Min(1) Integer refill,
            @NotNull Duration refillPeriod
    ) {

        public RateLimit {
            if (refillPeriod != null && refillPeriod.compareTo(Duration.ZERO) <= 0) {
                throw new IllegalArgumentException("refill-period must be a positive duration");
            }

            if (capacity != null && refill != null && refill > capacity) {
                throw new IllegalArgumentException("refill must not exceed capacity");
            }
        }
    }
}