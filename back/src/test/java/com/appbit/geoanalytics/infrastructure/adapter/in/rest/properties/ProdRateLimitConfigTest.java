package com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties;

import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.io.ClassPathResource;

import java.io.IOException;

import static org.assertj.core.api.Assertions.assertThat;

class ProdRateLimitConfigTest {

    @Test
    void prodProfileNeverEnablesClientForgeableHeader() throws IOException {
        var sources = new YamlPropertySourceLoader()
                .load("prod-config", new ClassPathResource("application-prod.yaml"));

        Object value = sources.stream()
                .map(source -> source.getProperty("appbit.api.rate-limit.use-client-ip-header"))
                .filter(java.util.Objects::nonNull)
                .findFirst()
                .orElseThrow(() -> new AssertionError(
                        "application-prod.yaml must keep appbit.api.rate-limit.use-client-ip-header disabled"));

        assertThat(String.valueOf(value)).isEqualTo(Boolean.FALSE.toString());
    }
}