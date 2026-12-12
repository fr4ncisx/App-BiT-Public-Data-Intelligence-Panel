package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TrustedProxiesTest {

    @Test
    void noneIsEmptyAndMatchesNothing() {
        TrustedProxies proxies = TrustedProxies.none();

        assertThat(proxies.isEmpty()).isTrue();
        assertThat(proxies.contains("10.1.2.3")).isFalse();
    }

    @Test
    void matchesIpv4WithinCidr() {
        TrustedProxies proxies = TrustedProxies.of(List.of("10.0.0.0/8", "192.168.1.0/24"));

        assertThat(proxies.contains("10.255.255.1")).isTrue();
        assertThat(proxies.contains("11.0.0.1")).isFalse();
        assertThat(proxies.contains("192.168.1.200")).isTrue();
        assertThat(proxies.contains("192.168.2.1")).isFalse();
    }

    @Test
    void matchesIpv6Cidr() {
        TrustedProxies proxies = TrustedProxies.of(List.of("2001:db8::/32"));

        assertThat(proxies.contains("2001:db8:0:1::1")).isTrue();
        assertThat(proxies.contains("2001:db9::1")).isFalse();
    }

    @Test
    void singleAddressCidrMatchesExactly() {
        TrustedProxies proxies = TrustedProxies.of(List.of("203.0.113.5/32"));

        assertThat(proxies.contains("203.0.113.5")).isTrue();
        assertThat(proxies.contains("203.0.113.6")).isFalse();
    }

    @Test
    void defaultRouteMatchesEverything() {
        TrustedProxies v4Proxies = TrustedProxies.of(List.of("0.0.0.0/0"));
        TrustedProxies v6Proxies = TrustedProxies.of(List.of("::/0"));

        assertThat(v4Proxies.contains("8.8.8.8")).isTrue();
        assertThat(v4Proxies.contains("255.255.255.255")).isTrue();
        assertThat(v6Proxies.contains("2001:db8::1")).isTrue();
    }

    @Test
    void matchesExactIpv6HostPrefix() {
        TrustedProxies proxies = TrustedProxies.of(List.of("2001:db8::1/128"));

        assertThat(proxies.contains("2001:db8::1")).isTrue();
        assertThat(proxies.contains("2001:db8::2")).isFalse();
    }

    @Test
    void matchesIpv4MappedCandidateAgainstIpv4Cidr() {
        TrustedProxies proxies = TrustedProxies.of(List.of("10.0.0.0/8"));

        assertThat(proxies.contains("::ffff:10.0.0.77")).isTrue();
        assertThat(proxies.contains("::ffff:11.1.2.3")).isFalse();
    }

    @Test
    void rejectsMalformedEntry() {
        assertThatThrownBy(() -> TrustedProxies.of(List.of("10.0.0.0/999")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> TrustedProxies.of(List.of("not-an-ip/8")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void ignoresNullAndBlankEntries() {
        TrustedProxies proxies = TrustedProxies.of(addresses(null, "  ", "10.0.0.0/8"));

        assertThat(proxies.contains("10.0.0.1")).isTrue();
    }

    private static List<String> addresses(String first, String second, String third) {
        List<String> entries = new ArrayList<>();
        entries.add(first);
        entries.add(second);
        entries.add(third);
        return entries;
    }

    @Test
    void containsReturnsFalseForJunkAddress() {
        TrustedProxies proxies = TrustedProxies.of(List.of("10.0.0.0/8"));

        assertThat(proxies.contains("not-an-ip")).isFalse();
        assertThat(proxies.contains("")).isFalse();
        assertThat(proxies.contains(null)).isFalse();
    }
}