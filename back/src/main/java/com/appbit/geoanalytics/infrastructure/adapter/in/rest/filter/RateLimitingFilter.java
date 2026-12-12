package com.appbit.geoanalytics.infrastructure.adapter.in.rest.filter;

import com.appbit.geoanalytics.infrastructure.adapter.in.rest.code.ApiResponseCode;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.correlation.RequestCorrelationConstants;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.factory.ApiResponseFactory;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties.RateLimitProperties;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit.AbuseThrottle;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit.ClientIdentityResolver;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit.ConcurrencyGate;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit.Consumption;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit.RateLimitBucket;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit.RateLimitScopes;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit.RateLimitStore;
import com.appbit.geoanalytics.infrastructure.adapter.in.rest.response.ApiResponse;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.Nullable;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Per-edge rate limiter for the public HTTP API.
 *
 * <p>Every request handled by {@code /api/v1/**} consumes a token from the
 * scope-specific bucket (strict for the LLM endpoint, generous for read
 * endpoints) and from a per-client global safety-net bucket. The LLM path is
 * additionally guarded by a concurrency gate that caps in-flight model
 * calls.</p>
 *
 * <p>When a limit is hit the filter writes {@code 429 (Too Many Requests)} or
 * {@code 503 (Service Unavailable)} directly with the standard
 * {@code ApiResponse} envelope plus {@code Retry-After} and {@code X-RateLimit-*}
 * headers. Exceptions thrown in servlet filters do not reach the
 * {@code RestControllerAdvice}, so the rejection body cannot be delegated to
 * the exception handler.</p>
 *
 * <p>This class belongs to the REST input adapter and must not be referenced
 * by domain or application code.</p>
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class RateLimitingFilter extends OncePerRequestFilter {

    private static final String API_BASE_PATH = "/api/v1";
    private static final String QUERIES_ENDPOINT = "/api/v1/data/queries";
    private static final String RATE_LIMIT_LIMIT_HEADER = "X-RateLimit-Limit";
    private static final String RATE_LIMIT_REMAINING_HEADER = "X-RateLimit-Remaining";
    private static final String RATE_LIMIT_RESET_HEADER = "X-RateLimit-Reset";
    private static final String RETRY_AFTER_HEADER = "Retry-After";
    private static final long CONCURRENCY_RETRY_AFTER_SECONDS = 5;
    private static final long NANOS_PER_SECOND = 1_000_000_000L;

    private final RateLimitProperties rateLimitProperties;
    private final RateLimitStore rateLimitStore;
    private final ClientIdentityResolver clientIdentityResolver;
    private final ConcurrencyGate concurrencyGate;
    private final ApiResponseFactory apiResponseFactory;
    private final ObjectMapper objectMapper;
    private final MeterRegistry meterRegistry;
    private final Clock clock;
    private final AbuseThrottle abuseThrottle;

    public RateLimitingFilter(
            RateLimitProperties rateLimitProperties,
            RateLimitStore rateLimitStore,
            ClientIdentityResolver clientIdentityResolver,
            ConcurrencyGate concurrencyGate,
            ApiResponseFactory apiResponseFactory,
            ObjectMapper objectMapper,
            MeterRegistry meterRegistry,
            Clock clock
    ) {
        this.rateLimitProperties = rateLimitProperties;
        this.rateLimitStore = rateLimitStore;
        this.clientIdentityResolver = clientIdentityResolver;
        this.concurrencyGate = concurrencyGate;
        this.apiResponseFactory = apiResponseFactory;
        this.objectMapper = objectMapper;
        this.meterRegistry = meterRegistry;
        this.clock = clock;
        RateLimitProperties.Abuse abuse = rateLimitProperties.abuse();
        this.abuseThrottle = new AbuseThrottle(
                clock,
                abuse.rejectionsThreshold(),
                abuse.window(),
                abuse.maxPenalty(),
                rateLimitProperties.clientCacheMaxSize()
        );
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!Boolean.TRUE.equals(rateLimitProperties.enabled())) {
            return true;
        }

        String method = request.getMethod();
        if (!HttpMethod.GET.name().equals(method) && !HttpMethod.POST.name().equals(method)) {
            return true;
        }

        return !requestPath(request).startsWith(API_BASE_PATH);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String clientKey = clientIdentityResolver.resolve(request);
        String scope = locateScope(request);

        Duration penalty = abuseThrottle.penaltyRemaining(clientKey);
        if (penalty != null) {
            rejectPenalized(request, response, clientKey, penalty);
            return;
        }

        RateLimitBucket globalBucket = rateLimitStore.bucket(RateLimitScopes.GLOBAL, clientKey);
        RateLimitBucket tierBucket = rateLimitStore.bucket(scope, clientKey);

        if (RateLimitScopes.AI.equals(scope)) {
            enforceWithConcurrencyGate(request, response, filterChain, scope, globalBucket, tierBucket, clientKey);
            return;
        }

        enforceTokenBuckets(request, response, filterChain, scope, globalBucket, tierBucket, clientKey);
    }

    private void enforceWithConcurrencyGate(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain,
            String scope,
            RateLimitBucket globalBucket,
            RateLimitBucket tierBucket,
            String clientKey
    ) throws ServletException, IOException {
        if (!concurrencyGate.tryAcquire()) {
            reject(
                    request,
                    response,
                    HttpStatus.SERVICE_UNAVAILABLE,
                    ApiResponseCode.AI_CAPACITY_EXHAUSTED,
                    "The AI service is at capacity. Retry shortly.",
                    List.of(detail("ai", "The AI service is processing the maximum number of concurrent requests.", null)),
                    tierBucket,
                    CONCURRENCY_RETRY_AFTER_SECONDS,
                    RateLimitScopes.AI_CONCURRENCY
            );
            return;
        }

        try {
            enforceTokenBuckets(request, response, filterChain, scope, globalBucket, tierBucket, clientKey);
        } finally {
            concurrencyGate.release();
        }
    }

    private void enforceTokenBuckets(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain,
            String scope,
            RateLimitBucket globalBucket,
            RateLimitBucket tierBucket,
            String clientKey
    ) throws ServletException, IOException {
        Consumption globalConsumption = globalBucket.tryConsume();
        Consumption tierConsumption = tierBucket.tryConsume();

        if (globalConsumption.consumed() && tierConsumption.consumed()) {
            abuseThrottle.recordSuccess(clientKey);
            writeSuccessHeaders(response, viewBucket(globalBucket, tierBucket, globalConsumption, tierConsumption));
            filterChain.doFilter(request, response);
            return;
        }

        boolean globalRejected = !globalConsumption.consumed();
        boolean tierRejected = !tierConsumption.consumed();

        RateLimitBucket rejectedBucket = tierBucket;
        Consumption rejectedConsumption = tierConsumption;
        String rejectionScope = scope;

        if (globalRejected && tierRejected) {
            if (globalConsumption.nanosToWaitForRefill() >= tierConsumption.nanosToWaitForRefill()) {
                rejectedBucket = globalBucket;
                rejectedConsumption = globalConsumption;
                rejectionScope = RateLimitScopes.GLOBAL;
            }
        } else if (globalRejected) {
            rejectedBucket = globalBucket;
            rejectedConsumption = globalConsumption;
            rejectionScope = RateLimitScopes.GLOBAL;
        }

        abuseThrottle.recordRejection(clientKey);
        reject(
                request,
                response,
                HttpStatus.TOO_MANY_REQUESTS,
                ApiResponseCode.RATE_LIMIT_EXCEEDED,
                "Rate limit exceeded. Retry shortly after the suggested delay.",
                List.of(detail("rate-limit", "The client exceeded the allowed request rate.", null)),
                rejectedBucket,
                retryAfterSeconds(rejectedConsumption.nanosToWaitForRefill()),
                rejectionScope
        );
    }

    private void rejectPenalized(
            HttpServletRequest request,
            HttpServletResponse response,
            String clientKey,
            Duration remainingPenalty
    ) throws IOException {
        String requestId = requestIdOf(request);
        long retryAfterSeconds = retryAfterSeconds(remainingPenalty.toNanos());

        log.info(
                "Abuse penalty [{}] client={} retryAfterSeconds={}",
                requestId,
                clientKey,
                retryAfterSeconds
        );

        meterRegistry.counter("api.ratelimit.penalties").increment();
        meterRegistry.counter("api.ratelimit.rejections", "scope", "abuse").increment();

        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setContentType("application/json");
        response.setHeader("Cache-Control", "no-store");
        response.setHeader(RETRY_AFTER_HEADER, String.valueOf(retryAfterSeconds));

        ApiResponse<Void> body = apiResponseFactory.error(
                HttpStatus.TOO_MANY_REQUESTS,
                ApiResponseCode.RATE_LIMIT_EXCEEDED,
                "Rate limit exceeded. Retry after the suggested delay.",
                List.of(detail("abuse", "The client was temporarily blocked for repeated rate limit violations.", null)),
                requestId
        ).getBody();
        objectMapper.writeValue(response.getOutputStream(), body);
    }

    private void reject(
            HttpServletRequest request,
            HttpServletResponse response,
            HttpStatus status,
            ApiResponseCode code,
            String message,
            List<ApiResponse.ApiErrorDetail> errors,
            RateLimitBucket bucket,
            long retryAfterSeconds,
            String scope
    ) throws IOException {
        String requestId = requestIdOf(request);

        log.warn(
                "Rate limiting rejection [{}] scope={} status={} retryAfterSeconds={}",
                requestId,
                scope,
                status.value(),
                retryAfterSeconds
        );

        meterRegistry.counter("api.ratelimit.rejections", "scope", scope).increment();

        response.setStatus(status.value());
        response.setContentType("application/json");
        response.setHeader("Cache-Control", "no-store");
        writeLimitHeaders(response, bucket, retryAfterSeconds);

        ApiResponse<Void> body = apiResponseFactory.error(status, code, message, errors, requestId).getBody();
        objectMapper.writeValue(response.getOutputStream(), body);
    }

    private void writeSuccessHeaders(HttpServletResponse response, RateLimitBucket bucket) {
        response.setHeader(RATE_LIMIT_LIMIT_HEADER, String.valueOf(bucket.capacity()));
        response.setHeader(RATE_LIMIT_REMAINING_HEADER, String.valueOf(bucket.remainingTokens()));
    }

    private void writeLimitHeaders(HttpServletResponse response, RateLimitBucket bucket, long retryAfterSeconds) {
        response.setHeader(RATE_LIMIT_LIMIT_HEADER, String.valueOf(bucket.capacity()));
        response.setHeader(RATE_LIMIT_REMAINING_HEADER, String.valueOf(bucket.remainingTokens()));
        response.setHeader(RATE_LIMIT_RESET_HEADER, String.valueOf(Instant.now(clock).getEpochSecond() + retryAfterSeconds));
        response.setHeader(RETRY_AFTER_HEADER, String.valueOf(retryAfterSeconds));
    }

    private static long retryAfterSeconds(long nanosToWaitForRefill) {
        return Math.max(1, (nanosToWaitForRefill + NANOS_PER_SECOND - 1) / NANOS_PER_SECOND);
    }

    private static RateLimitBucket viewBucket(
            RateLimitBucket globalBucket,
            RateLimitBucket tierBucket,
            Consumption globalConsumption,
            Consumption tierConsumption
    ) {
        if (tierConsumption.remainingTokens() <= globalConsumption.remainingTokens()) {
            return tierBucket;
        }

        return globalBucket;
    }

    private static String locateScope(HttpServletRequest request) {
        String path = requestPath(request);
        if (HttpMethod.POST.name().equals(request.getMethod()) && QUERIES_ENDPOINT.equals(path)) {
            return RateLimitScopes.AI;
        }

        return RateLimitScopes.READS;
    }

    private static String requestIdOf(HttpServletRequest request) {
        Object value = request.getAttribute(RequestCorrelationConstants.REQUEST_ID_ATTRIBUTE);
        if (value instanceof String requestId && !requestId.isBlank()) {
            return requestId.strip();
        }

        return UUID.randomUUID().toString();
    }

    private static ApiResponse.ApiErrorDetail detail(
            String field,
            String reason,
            @Nullable String rejectedValue
    ) {
        return new ApiResponse.ApiErrorDetail(field, reason, rejectedValue);
    }

    private static String requestPath(HttpServletRequest request) {
        String contextPath = request.getContextPath();
        String uri = request.getRequestURI();

        if (contextPath == null || contextPath.isBlank() || "/".equals(contextPath)) {
            return uri;
        }

        return uri.substring(contextPath.length());
    }
}