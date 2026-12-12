package com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimitPropertiesBindingTest {

    private final ApplicationContextRunner contextRunner =
            new ApplicationContextRunner()
                    .withUserConfiguration(PropertiesConfig.class);

    @EnableConfigurationProperties(RateLimitProperties.class)
    @Configuration(proxyBeanMethods = false)
    static class PropertiesConfig {
    }

    @Test
    void bindsAbuseValues() {
        contextRunner
                .withPropertyValues(
                        "appbit.api.rate-limit.enabled=true",
                        "appbit.api.rate-limit.client-ip-header=CF-Connecting-IP",
                        "appbit.api.rate-limit.use-client-ip-header=false",
                        "appbit.api.rate-limit.tiers.ai.capacity=10",
                        "appbit.api.rate-limit.tiers.ai.refill=10",
                        "appbit.api.rate-limit.tiers.ai.refill-period=1m",
                        "appbit.api.rate-limit.tiers.reads.capacity=30",
                        "appbit.api.rate-limit.tiers.reads.refill=30",
                        "appbit.api.rate-limit.tiers.reads.refill-period=1m",
                        "appbit.api.rate-limit.global.capacity=100",
                        "appbit.api.rate-limit.global.refill=50",
                        "appbit.api.rate-limit.global.refill-period=1s",
                        "appbit.api.rate-limit.abuse.rejections-threshold=10",
                        "appbit.api.rate-limit.abuse.window=2m",
                        "appbit.api.rate-limit.abuse.max-penalty=16m")
                .run(context -> {
                    var properties = context.getBean(RateLimitProperties.class);

                    assertThat(properties.abuse().rejectionsThreshold()).isEqualTo(10);
                    assertThat(properties.abuse().window()).isEqualTo(Duration.ofMinutes(2));
                    assertThat(properties.abuse().maxPenalty()).isEqualTo(Duration.ofMinutes(16));
                });
    }

    @Test
    void appliesAbuseDefaultsWhenNotConfigured() {
        contextRunner
                .withPropertyValues(
                        "appbit.api.rate-limit.enabled=true",
                        "appbit.api.rate-limit.client-ip-header=CF-Connecting-IP",
                        "appbit.api.rate-limit.use-client-ip-header=false",
                        "appbit.api.rate-limit.tiers.ai.capacity=20",
                        "appbit.api.rate-limit.tiers.ai.refill=20",
                        "appbit.api.rate-limit.tiers.ai.refill-period=1m",
                        "appbit.api.rate-limit.tiers.reads.capacity=60",
                        "appbit.api.rate-limit.tiers.reads.refill=60",
                        "appbit.api.rate-limit.tiers.reads.refill-period=1m",
                        "appbit.api.rate-limit.global.capacity=300",
                        "appbit.api.rate-limit.global.refill=100",
                        "appbit.api.rate-limit.global.refill-period=1s")
                .run(context -> {
                    var properties = context.getBean(RateLimitProperties.class);

                    assertThat(properties.abuse()).isEqualTo(RateLimitProperties.Abuse.DEFAULT);
                });
    }
}