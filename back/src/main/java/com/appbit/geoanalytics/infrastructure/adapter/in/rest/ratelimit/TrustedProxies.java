package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import java.util.Arrays;
import java.util.List;

/**
 * Set of trusted proxy networks used to decide whether the client-supplied
 * {@code X-Forwarded-For} header may be honored.
 *
 * <p>Trusting a hop means the immediate peer of the application is known to
 * append only trustworthy client addresses. An empty set disables forwarded
 * header handling entirely, which is the safe default.</p>
 */
public final class TrustedProxies {

    private final List<CidrNetwork> networks;

    private TrustedProxies(List<CidrNetwork> networks) {
        this.networks = networks;
    }

    public static TrustedProxies none() {
        return new TrustedProxies(List.of());
    }

    public static TrustedProxies of(List<String> cidrs) {
        List<CidrNetwork> parsed = cidrs == null
                ? List.of()
                : cidrs.stream().filter(v -> v != null && !v.isBlank()).map(CidrNetwork::parse).toList();
        return new TrustedProxies(parsed);
    }

    public boolean isEmpty() {
        return networks.isEmpty();
    }

    public boolean contains(String ipAddress) {
        if (ipAddress == null || ipAddress.isBlank()) {
            return false;
        }

        byte[] candidate;
        try {
            candidate = IpLiterals.parse(ipAddress);
        } catch (IllegalArgumentException _) {
            return false;
        }

        return networks.stream().anyMatch(network -> matches(network, candidate));
    }

    private static boolean matches(CidrNetwork network, byte[] candidate) {
        if (candidate.length == network.address().length) {
            return network.contains(candidate);
        }

        if (network.address().length == 4 && isIpv4Mapped(candidate)) {
            byte[] mapped = Arrays.copyOfRange(candidate, 12, 16);
            return network.contains(mapped);
        }

        return false;
    }

    private static boolean isIpv4Mapped(byte[] address) {
        if (address.length != 16) {
            return false;
        }
        for (int i = 0; i < 10; i++) {
            if (address[i] != 0) {
                return false;
            }
        }
        return address[10] == (byte) 0xFF && address[11] == (byte) 0xFF;
    }

    private record CidrNetwork(byte[] address, int prefix) {

        private static CidrNetwork parse(String cidr) {
            String[] parts = cidr.split("/", 2);
            byte[] address = IpLiterals.parse(parts[0]);
            int maxBits = address.length * 8;
            int prefix = parts.length == 2
                    ? parsePrefix(parts[1], maxBits)
                    : maxBits;
            return new CidrNetwork(address, prefix);
        }

        private static int parsePrefix(String value, int maxBits) {
            try {
                int prefix = Integer.parseInt(value.strip());
                if (prefix < 0 || prefix > maxBits) {
                    throw new IllegalArgumentException("Prefix out of range: /" + value);
                }
                return prefix;
            } catch (NumberFormatException _) {
                throw new IllegalArgumentException("Invalid prefix in trusted-proxy-cidrs: " + value);
            }
        }

        private boolean contains(byte[] candidate) {
            if (candidate.length != address.length) {
                return false;
            }

            int fullBytes = prefix / 8;
            for (int i = 0; i < fullBytes; i++) {
                if (address[i] != candidate[i]) {
                    return false;
                }
            }

            int remainderBits = prefix % 8;
            if (remainderBits == 0) {
                return true;
            }

            byte mask = (byte) (0xFF << (8 - remainderBits));
            return (address[fullBytes] & mask) == (candidate[fullBytes] & mask);
        }
    }
}