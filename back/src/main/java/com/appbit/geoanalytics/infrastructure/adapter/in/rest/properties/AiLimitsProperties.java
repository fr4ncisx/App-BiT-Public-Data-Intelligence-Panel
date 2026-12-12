package com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@ConfigurationProperties(prefix = "appbit.ai")
@Validated
public record AiLimitsProperties(
        @NotNull(message = "appbit.ai.max-concurrent must not be null")
        @Min(value = 1, message = "appbit.ai.max-concurrent must be at least 1")
        Integer maxConcurrent
) {

    public AiLimitsProperties {
        if (maxConcurrent == null || maxConcurrent < 1) {
            throw new IllegalArgumentException("appbit.ai.max-concurrent must be at least 1");
        }
    }
}