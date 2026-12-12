package com.appbit.geoanalytics.infrastructure.adapter.in.rest.filter;import com.appbit.geoanalytics.infrastructure.adapter.in.rest.correlation.RequestCorrelationConstants;import com.appbit.geoanalytics.infrastructure.adapter.in.rest.factory.ApiResponseFactory;import com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties.AiLimitsProperties;import com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties.RateLimitProperties;import com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit.CaffeineRateLimitStore;import com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit.ClientIdentityResolver;import com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit.ConcurrencyGate;import io.micrometer.core.instrument.simple.SimpleMeterRegistry;import jakarta.servlet.FilterChain;import org.junit.jupiter.api.Test;import org.springframework.mock.web.MockHttpServletRequest;import org.springframework.mock.web.MockHttpServletResponse;import tools.jackson.databind.JsonNode;import tools.jackson.databind.json.JsonMapper;import java.time.Clock;import java.time.Duration;import java.time.Instant;import java.time.ZoneOffset;import java.util.List;import static org.assertj.core.api.Assertions.assertThat;import static org.mockito.ArgumentMatchers.any;import static org.mockito.ArgumentMatchers.same;import static org.mockito.Mockito.mock;import static org.mockito.Mockito.verify;import static org.mockito.Mockito.verifyNoInteractions;class RateLimitingFilterTest {    private static final String REQUEST_ID = "123e4567-e89b-12d3-a456-426614174000";    private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-01-01T00:00:00Z"), ZoneOffset.UTC);    private final JsonMapper jsonMapper = JsonMapper.builder().build();    @Test    void passesRequestThroughWhenUnderLimit() throws Exception {        Harness harness = harness(readsCapacity(2), globalCapacity(8));        FilterChain chain = mock(FilterChain.class);        var request = get("/api/v1/data/catalog");        var response = new MockHttpServletResponse();        harness.filter().doFilter(request, response, chain);        verify(chain).doFilter(same(request), any(MockHttpServletResponse.class));        assertThat(response.getHeader("X-RateLimit-Limit")).isEqualTo("2");        assertThat(response.getHeader("X-RateLimit-Remaining")).isEqualTo("1");        assertThat(response.getHeader("Retry-After")).isNull();    }    @Test    void rejectsWith429AndEnvelopeWhenReadsExhausted() throws Exception {        Harness harness = harness(readsCapacity(2), globalCapacity(8));        FilterChain chain = mock(FilterChain.class);        harness.filter().doFilter(get("/api/v1/data/catalog"), new MockHttpServletResponse(), chain);        harness.filter().doFilter(get("/api/v1/data/catalog"), new MockHttpServletResponse(), chain);        FilterChain rejectionChain = mock(FilterChain.class);        var response = new MockHttpServletResponse();        harness.filter().doFilter(get("/api/v1/data/catalog"), response, rejectionChain);        assertThat(response.getStatus()).isEqualTo(429);        assertThat(response.getHeader("Cache-Control")).isEqualTo("no-store");        assertThat(response.getHeader("Retry-After")).isNotNull().isNotEqualTo("0");        assertThat(response.getHeader("X-RateLimit-Reset")).isNotBlank();        JsonNode body = jsonMapper.readTree(response.getContentAsString());        assertThat(body.get("success").asBoolean()).isFalse();        assertThat(body.get("code").asText()).isEqualTo("RATE_LIMIT_EXCEEDED");        assertThat(body.get("meta").get("requestId").asText()).isEqualTo(REQUEST_ID);        assertThat(body.get("errors").get(0).get("reason").asText()).isNotBlank();        verifyNoInteractions(rejectionChain);    }    @Test    void rejectsWith429WhenGlobalBucketExhausted() throws Exception {        Harness harness = harness(readsCapacity(8), globalCapacity(3));        FilterChain chain = mock(FilterChain.class);        harness.filter().doFilter(get("/api/v1/data/catalog"), new MockHttpServletResponse(), chain);        harness.filter().doFilter(get("/api/v1/data/catalog"), new MockHttpServletResponse(), chain);        harness.filter().doFilter(get("/api/v1/data/catalog"), new MockHttpServletResponse(), chain);        var response = new MockHttpServletResponse();        harness.filter().doFilter(get("/api/v1/data/catalog"), response, chain);        assertThat(response.getStatus()).isEqualTo(429);        assertThat(response.getHeader("X-RateLimit-Remaining")).isEqualTo("0");    }    @Test    void rejectsAiQueryWith503WhenConcurrencyGateSaturated() throws Exception {        Harness harness = harness(readsCapacity(8), globalCapacity(8), 8, 1);        FilterChain chain = mock(FilterChain.class);        assertThat(harness.gate().tryAcquire()).isTrue();        try {            var response = new MockHttpServletResponse();            harness.filter().doFilter(post("/api/v1/data/queries"), response, chain);            assertThat(response.getStatus()).isEqualTo(503);            assertThat(response.getHeader("Retry-After")).isEqualTo("5");            JsonNode body = jsonMapper.readTree(response.getContentAsString());            assertThat(body.get("code").asText()).isEqualTo("AI_CAPACITY_EXHAUSTED");        } finally {            harness.gate().release();        }        verifyNoInteractions(chain);    }    @Test    void forwardsAiQueryWhenGateFreeAndTokensAvailable() throws Exception {        Harness harness = harness(readsCapacity(8), globalCapacity(8), 2, 2);        FilterChain chain = mock(FilterChain.class);        var request = post("/api/v1/data/queries");        harness.filter().doFilter(request, new MockHttpServletResponse(), chain);        verify(chain).doFilter(same(request), any(MockHttpServletResponse.class));    }    @Test    void skipsRequestsOutsideApiBasePath() throws Exception {        Harness harness = harness(readsCapacity(1), globalCapacity(8));        FilterChain chain = mock(FilterChain.class);        var request = get("/actuator/health");        harness.filter().doFilter(request, new MockHttpServletResponse(), chain);        verify(chain).doFilter(same(request), any(MockHttpServletResponse.class));    }    @Test    void skipsNonGetPostMethods() throws Exception {        Harness harness = harness(readsCapacity(1), globalCapacity(8));        FilterChain chain = mock(FilterChain.class);        var request = request("/api/v1/data/queries", "DELETE");        harness.filter().doFilter(request, new MockHttpServletResponse(), chain);        verify(chain).doFilter(same(request), any(MockHttpServletResponse.class));    }    @Test    void disabledSwitchBypassesLimiting() throws Exception {        RateLimitProperties properties = new RateLimitProperties(                false,                "CF-Connecting-IP",                false,                List.of(),                new RateLimitProperties.Tiers(                        new RateLimitProperties.RateLimit(0, 0, Duration.ofMinutes(1)),                        new RateLimitProperties.RateLimit(0, 0, Duration.ofMinutes(1))                ),                new RateLimitProperties.RateLimit(0, 0, Duration.ofSeconds(1)),                16,                10,                null        );        Harness harness = new Harness(properties, 0, 2);        FilterChain chain = mock(FilterChain.class);        var request = get("/api/v1/data/catalog");        harness.filter().doFilter(request, new MockHttpServletResponse(), chain);        verify(chain).doFilter(same(request), any(MockHttpServletResponse.class));    }    @Test
    void countsRejectionsAsMetrics() throws Exception {
        Harness harness = harness(readsCapacity(1), globalCapacity(8));
        FilterChain chain = mock(FilterChain.class);

        harness.filter().doFilter(get("/api/v1/data/catalog"), new MockHttpServletResponse(), chain);
        harness.filter().doFilter(get("/api/v1/data/catalog"), new MockHttpServletResponse(), chain);

        assertThat(harness.meterRegistry().get("api.ratelimit.rejections").tag("scope", "reads").counter().count())
                .isEqualTo(1.0);
    }

    @Test
    void writesGlobalBucketHeadersWhenGlobalIsTighter() throws Exception {
        Harness harness = harness(readsCapacity(3), globalCapacity(2));
        FilterChain chain = mock(FilterChain.class);

        var firstResponse = new MockHttpServletResponse();
        harness.filter().doFilter(get("/api/v1/data/catalog"), firstResponse, chain);
        assertThat(firstResponse.getHeader("X-RateLimit-Limit")).isEqualTo("2");
        assertThat(firstResponse.getHeader("X-RateLimit-Remaining")).isEqualTo("1");

        var secondResponse = new MockHttpServletResponse();
        harness.filter().doFilter(get("/api/v1/data/catalog"), secondResponse, chain);
        assertThat(secondResponse.getHeader("X-RateLimit-Limit")).isEqualTo("2");
        assertThat(secondResponse.getHeader("X-RateLimit-Remaining")).isEqualTo("0");

        FilterChain rejectionChain = mock(FilterChain.class);
        var thirdResponse = new MockHttpServletResponse();
        harness.filter().doFilter(get("/api/v1/data/catalog"), thirdResponse, rejectionChain);

        assertThat(thirdResponse.getStatus()).isEqualTo(429);
        assertThat(thirdResponse.getHeader("X-RateLimit-Remaining")).isEqualTo("0");
        verifyNoInteractions(rejectionChain);
    }

    @Test
    void selectsTierBucketForRetryWhenBothExhaustedAndTierWaitsLonger() throws Exception {
        Harness harness = new Harness(properties(
                true,
                new RateLimitProperties.Tiers(
                        new RateLimitProperties.RateLimit(4, 4, Duration.ofMinutes(4)),
                        new RateLimitProperties.RateLimit(4, 4, Duration.ofMinutes(4))
                ),
                new RateLimitProperties.RateLimit(2, 2, Duration.ofMinutes(1))
        ), 8, 2);
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 4; i++) {
            harness.filter().doFilter(get("/api/v1/data/catalog"), new MockHttpServletResponse(), chain);
        }

        var response = new MockHttpServletResponse();
        harness.filter().doFilter(get("/api/v1/data/catalog"), response, chain);

        assertThat(response.getStatus()).isEqualTo(429);
        assertThat(response.getHeader("Retry-After")).isEqualTo("60");
        assertThat(response.getHeader("X-RateLimit-Limit")).isEqualTo("4");
        assertThat(response.getHeader("X-RateLimit-Remaining")).isEqualTo("0");
    }

    @Test
    void ignoresForgeableClientIpHeaderWhenDisabled() throws Exception {
        Harness harness = harness(readsCapacity(1), globalCapacity(8));

        var first = get("/api/v1/data/catalog");
        first.addHeader("CF-Connecting-IP", "9.9.9.9");
        harness.filter().doFilter(first, new MockHttpServletResponse(), mock(FilterChain.class));

        var second = get("/api/v1/data/catalog");
        second.addHeader("CF-Connecting-IP", "8.8.8.8");
        FilterChain rejectionChain = mock(FilterChain.class);
        var response = new MockHttpServletResponse();
        harness.filter().doFilter(second, response, rejectionChain);

        assertThat(response.getStatus()).isEqualTo(429);
        assertThat(response.getHeader("X-RateLimit-Remaining")).isEqualTo("0");
        verifyNoInteractions(rejectionChain);
    }

    @Test
    void penalizesIdentityAfterThresholdRejections() throws Exception {
        Harness harness = harness(readsCapacity(1), globalCapacity(8));
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 6; i++) {
            harness.filter().doFilter(get("/api/v1/data/catalog"), new MockHttpServletResponse(), mock(FilterChain.class));
        }

        FilterChain rejectionChain = mock(FilterChain.class);
        var response = new MockHttpServletResponse();
        harness.filter().doFilter(get("/api/v1/data/catalog"), response, rejectionChain);

        assertThat(response.getStatus()).isEqualTo(429);
        assertThat(response.getHeader("Retry-After")).isEqualTo("60");
        assertThat(harness.meterRegistry().get("api.ratelimit.penalties").counter().count()).isEqualTo(1.0);
        verifyNoInteractions(rejectionChain);
    }

    @Test
    void successfulTrafficNeverTriggersPenalty() throws Exception {
        Harness harness = harness(readsCapacity(8), globalCapacity(8));
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 10; i++) {
            harness.filter().doFilter(get("/api/v1/data/catalog"), new MockHttpServletResponse(), mock(FilterChain.class));
        }

        assertThat(harness.meterRegistry().counter("api.ratelimit.penalties").count()).isZero();
    }    private Harness harness(RateLimitProperties.Tiers tiers, RateLimitProperties.RateLimit global) {        return new Harness(properties(true, tiers, global), 8, 2);    }    private Harness harness(RateLimitProperties.Tiers tiers, RateLimitProperties.RateLimit global, int aiCapacity, int aiConcurrency) {        return new Harness(properties(true, tiers, global), aiCapacity, aiConcurrency);    }    private static RateLimitProperties.Tiers readsCapacity(int capacity) {        return new RateLimitProperties.Tiers(                new RateLimitProperties.RateLimit(20, 20, Duration.ofMinutes(1)),                new RateLimitProperties.RateLimit(capacity, capacity, Duration.ofMinutes(1))        );    }    private static RateLimitProperties.RateLimit globalCapacity(int capacity) {        return new RateLimitProperties.RateLimit(capacity, capacity, Duration.ofSeconds(1));    }    private static RateLimitProperties properties(boolean enabled, RateLimitProperties.Tiers tiers, RateLimitProperties.RateLimit global) {        return new RateLimitProperties(                enabled,                "CF-Connecting-IP",                false,                List.of(),                tiers,
                global,
                16,
                10,
                null
        );    }    private static MockHttpServletRequest get(String uri) {        return request(uri, "GET");    }    private static MockHttpServletRequest post(String uri) {        return request(uri, "POST");    }    private static MockHttpServletRequest request(String uri, String method) {        var request = new MockHttpServletRequest(method, uri);        request.setRemoteAddr("1.2.3.4");        request.setAttribute(RequestCorrelationConstants.REQUEST_ID_ATTRIBUTE, REQUEST_ID);        return request;    }    private static final class Harness {        private final RateLimitingFilter filter;        private final ConcurrencyGate gate;        private final SimpleMeterRegistry meterRegistry;        Harness(RateLimitProperties properties, int aiCapacity, int aiConcurrency) {            this.meterRegistry = new SimpleMeterRegistry();            this.gate = new ConcurrencyGate(new AiLimitsProperties(aiConcurrency), meterRegistry);            this.filter = new RateLimitingFilter(                    properties,                    new CaffeineRateLimitStore(properties),                    new ClientIdentityResolver(properties),                    gate,                    new ApiResponseFactory(FIXED_CLOCK),                    JsonMapper.builder().build(),                    meterRegistry,                    FIXED_CLOCK            );        }        RateLimitingFilter filter() {            return filter;        }        ConcurrencyGate gate() {            return gate;        }        SimpleMeterRegistry meterRegistry() {            return meterRegistry;        }    }}