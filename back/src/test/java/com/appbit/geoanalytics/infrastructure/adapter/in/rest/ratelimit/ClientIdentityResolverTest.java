package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties.RateLimitProperties;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.time.Duration;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ClientIdentityResolverTest {

    @Test
    void usesRemoteAddressWhenHeaderDisabled() {
        ClientIdentityResolver resolver = resolver(properties(false, List.of()));
        var request = request("1.2.3.4");
        request.addHeader("CF-Connecting-IP", "9.9.9.9");

        assertThat(resolver.resolve(request)).isEqualTo("1.2.3.4");
    }

    @Test
    void usesEdgeHeaderWhenEnabled() {
        ClientIdentityResolver resolver = resolver(properties(true, List.of()));
        var request = request("10.0.0.1");
        request.addHeader("CF-Connecting-IP", "9.9.9.9");

        assertThat(resolver.resolve(request)).isEqualTo("9.9.9.9");
    }

    @Test
    void ignoresInvalidEdgeHeaderAndFallsBack() {
        ClientIdentityResolver resolver = resolver(properties(true, List.of()));
        var request = request("4.4.4.4");
        request.addHeader("CF-Connecting-IP", "google.com");

        assertThat(resolver.resolve(request)).isEqualTo("4.4.4.4");
    }

    @Test
    void ignoresForwardedForWithoutTrustedProxy() {
        ClientIdentityResolver resolver = resolver(properties(false, List.of()));
        var request = request("10.0.0.1");
        request.addHeader("X-Forwarded-For", "203.0.113.7, 10.0.0.2");

        assertThat(resolver.resolve(request)).isEqualTo("10.0.0.1");
    }

    @Test
    void honorsFirstForwardedHopWhenPeerIsTrusted() {
        ClientIdentityResolver resolver = resolver(properties(false, List.of("10.0.0.0/8")));
        var request = request("10.0.0.1");
        request.addHeader("X-Forwarded-For", "203.0.113.7, 10.0.0.2");

        assertThat(resolver.resolve(request)).isEqualTo("203.0.113.7");
    }

    @Test
    void ignoresForwardedWhenPeerNotTrusted() {
        ClientIdentityResolver resolver = resolver(properties(false, List.of("192.168.0.0/16")));
        var request = request("10.0.0.1");
        request.addHeader("X-Forwarded-For", "203.0.113.7");

        assertThat(resolver.resolve(request)).isEqualTo("10.0.0.1");
    }

    private static ClientIdentityResolver resolver(RateLimitProperties properties) {
        return new ClientIdentityResolver(properties, TrustedProxies.of(properties.trustedProxyCidrs()));
    }

    private static RateLimitProperties properties(boolean useHeader, List<String> cidrs) {
        return new RateLimitProperties(
                true,
                "CF-Connecting-IP",
                useHeader,
                cidrs,
                new RateLimitProperties.Tiers(
                        new RateLimitProperties.RateLimit(20, 20, Duration.ofMinutes(1)),
                        new RateLimitProperties.RateLimit(60, 60, Duration.ofMinutes(1))
                ),
                new RateLimitProperties.RateLimit(300, 100, Duration.ofSeconds(1)),
                16,
                10,
                null
        );
    }

    private static MockHttpServletRequest request(String remoteAddr) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr(remoteAddr);
        return request;
    }
}