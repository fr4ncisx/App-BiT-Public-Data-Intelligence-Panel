package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.regex.Pattern;

/**
 * Strict IPv4/IPv6 literal parser that never performs DNS resolution.
 *
 * <p>Only syntactically numeric addresses are accepted, so user or proxy
 * supplied strings can never trigger a hostname lookup on the request path
 * (a slow or wildcard DNS would turn parser errors into network calls).</p>
 */
final class IpLiterals {

    private static final Pattern IPV6_LITERAL = Pattern.compile("^[0-9A-Fa-f:.]+(?:%[0-9A-Za-z._~-]+)?$");

    private IpLiterals() {
    }

    /**
     * Parses an IP literal into raw address bytes.
     *
     * @param value non-blank IP literal
     * @return address bytes (4 for IPv4, 16 for IPv6)
     * @throws IllegalArgumentException when the value is not a numeric IP literal
     */
    static byte[] parse(String value) {
        String stripped = value.strip();
        if (stripped.contains(":")) {
            return parseIpv6(stripped);
        }
        return parseIpv4(stripped);
    }

    private static byte[] parseIpv4(String value) {
        String[] parts = value.split("\\.", -1);
        if (parts.length != 4) {
            throw new IllegalArgumentException("Invalid IPv4 address: " + value);
        }

        byte[] bytes = new byte[4];
        for (int i = 0; i < 4; i++) {
            bytes[i] = (byte) parseOctet(parts[i], value);
        }
        return bytes;
    }

    private static int parseOctet(String part, String fullValue) {
        if (part.isEmpty() || part.length() > 3) {
            throw new IllegalArgumentException("Invalid IPv4 address: " + fullValue);
        }

        if (part.length() > 1 && part.charAt(0) == '0') {
            throw new IllegalArgumentException("Invalid IPv4 address: " + fullValue);
        }

        int value = 0;
        for (int i = 0; i < part.length(); i++) {
            char c = part.charAt(i);
            if (c < '0' || c > '9') {
                throw new IllegalArgumentException("Invalid IPv4 address: " + fullValue);
            }
            value = value * 10 + (c - '0');
        }

        if (value > 255) {
            throw new IllegalArgumentException("Invalid IPv4 address: " + fullValue);
        }

        return value;
    }

    private static byte[] parseIpv6(String value) {
        String address = value;
        int zoneIndex = value.indexOf('%');
        if (zoneIndex >= 0) {
            address = value.substring(0, zoneIndex);
        }

        if (!IPV6_LITERAL.matcher(address).matches()) {
            throw new IllegalArgumentException("Invalid IPv6 address: " + value);
        }

        try {
            InetAddress inet = InetAddress.getByName(address);
            if (inet instanceof Inet6Address) {
                return inet.getAddress();
            }
            if (inet instanceof Inet4Address) {
                byte[] ipv4 = inet.getAddress();
                byte[] mapped = new byte[16];
                mapped[10] = (byte) 0xFF;
                mapped[11] = (byte) 0xFF;
                System.arraycopy(ipv4, 0, mapped, 12, 4);
                return mapped;
            }
            throw new IllegalArgumentException("Invalid IPv6 address: " + value);
        } catch (UnknownHostException _) {
            throw new IllegalArgumentException("Invalid IPv6 address: " + value);
        }
    }
}