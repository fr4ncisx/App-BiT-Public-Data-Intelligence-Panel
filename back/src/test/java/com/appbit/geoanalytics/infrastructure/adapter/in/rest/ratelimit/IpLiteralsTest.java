package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class IpLiteralsTest {

    @Test
    void parsesIpv4Octets() {
        assertThat(IpLiterals.parse("10.0.0.1")).containsExactly(10, 0, 0, 1);
    }

    @Test
    void parsesBoundaryIpv4Addresses() {
        assertThat(IpLiterals.parse("0.0.0.0")).containsExactly(0, 0, 0, 0);
        assertThat(IpLiterals.parse("255.255.255.255")).containsExactly(255, 255, 255, 255);
    }

    @Test
    void stripsSurroundingWhitespace() {
        assertThat(IpLiterals.parse(" 1.2.3.4 ")).containsExactly(1, 2, 3, 4);
    }

    @Test
    void rejectsLeadingZeroOctets() {
        assertThatThrownBy(() -> IpLiterals.parse("01.2.3.4")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> IpLiterals.parse("1.2.03.4")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsTooManyOrTooFewParts() {
        assertThatThrownBy(() -> IpLiterals.parse("1.2.3")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> IpLiterals.parse("1.2.3.4.5")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> IpLiterals.parse("1.2.3.4.5.6")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsOutOfRangeOctets() {
        assertThatThrownBy(() -> IpLiterals.parse("256.1.1.1")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> IpLiterals.parse("1.2.3.999")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsNonNumericOctets() {
        assertThatThrownBy(() -> IpLiterals.parse("1.a.3.4")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> IpLiterals.parse("1.-2.3.4")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void parsesCompressedIpv6() {
        assertThat(IpLiterals.parse("2001:db8::1")).hasSize(16);
    }

    @Test
    void parsesLoopbackAndUnspecifiedIpv6() {
        assertThat(IpLiterals.parse("::1")).hasSize(16);
        assertThat(IpLiterals.parse("::")).hasSize(16);
    }

    @Test
    void parsesIpv4MappedIpv6() {
        byte[] parsed = IpLiterals.parse("::ffff:10.0.0.1");

        assertThat(parsed).hasSize(16);
        assertThat(java.util.Arrays.copyOfRange(parsed, 12, 16)).containsExactly(10, 0, 0, 1);
    }

    @Test
    void parsesIpv6WithZoneId() {
        assertThat(IpLiterals.parse("fe80::1%eth0")).hasSize(16);
    }

    @Test
    void rejectsMalformedIpv6() {
        assertThatThrownBy(() -> IpLiterals.parse("2001:db8::1::2")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> IpLiterals.parse("2001:db8::zz")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> IpLiterals.parse("gggg::1")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> IpLiterals.parse(":")).isInstanceOf(IllegalArgumentException.class);
    }
}
