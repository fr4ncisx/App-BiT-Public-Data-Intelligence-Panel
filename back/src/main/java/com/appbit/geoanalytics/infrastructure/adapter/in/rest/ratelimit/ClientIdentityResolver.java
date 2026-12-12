package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import com.appbit.geoanalytics.infrastructure.adapter.in.rest.properties.RateLimitProperties;
import jakarta.servlet.http.HttpServletRequest;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Resolves the stable client identity used as rate limit key.
 *
 * <p>Resolution order (anti-spoofing by design):</p>
 * <ol>
 *   <li>a configured upstream header (default {@code CF-Connecting-IP}, set by
 *       Cloudflare at the edge and therefore not client-forgeable) when
 *       {@code use-client-ip-header} is enabled;</li>
 *   <li>the first hop of {@code X-Forwarded-For}, but only when the immediate
 *       peer address is listed in {@code trusted-proxy-cidrs};</li>
 *   <li>the socket peer address {@code getRemoteAddr()} otherwise.</li>
 * </ol>
 *
 * <p>Never trust {@code X-Forwarded-For} blindly: proxies that only append to
 * the header (Render, plain nginx) allow clients to spoof their identity.</p>
 */
@Component
public class ClientIdentityResolver {

    private static final String FORWARDED_FOR_HEADER = "X-Forwarded-For";
    private static final String UNKNOWN_CLIENT = "unknown";

    private final RateLimitProperties properties;
    private final TrustedProxies trustedProxies;

    @Autowired
    public ClientIdentityResolver(RateLimitProperties properties) {
        this(properties, TrustedProxies.of(properties.trustedProxyCidrs()));
    }

    ClientIdentityResolver(RateLimitProperties properties, TrustedProxies trustedProxies) {
        this.properties = properties;
        this.trustedProxies = trustedProxies;
    }

    /**
     * @return a non-blank identity for the current request
     */
    public String resolve(HttpServletRequest request) {
        if (Boolean.TRUE.equals(properties.useClientIpHeader())) {
            String edgeIp = normalizeIp(request.getHeader(properties.clientIpHeader()));
            if (edgeIp != null) {
                return edgeIp;
            }
        }

        if (!trustedProxies.isEmpty() && trustedProxies.contains(request.getRemoteAddr())) {
            String forwardedIp = firstForwardedIp(request.getHeader(FORWARDED_FOR_HEADER));
            if (forwardedIp != null) {
                return forwardedIp;
            }
        }

        String remote = normalizeIp(request.getRemoteAddr());
        return remote != null ? remote : UNKNOWN_CLIENT;
    }

    private static @Nullable String firstForwardedIp(@Nullable String header) {
        if (header == null || header.isBlank()) {
            return null;
        }

        String candidate = header.split(",", 2)[0];
        return normalizeIp(candidate);
    }

    private static @Nullable String normalizeIp(@Nullable String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        try {
            IpLiterals.parse(value);
            return value.strip();
        } catch (IllegalArgumentException _) {
            return null;
        }
    }
}