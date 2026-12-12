package com.appbit.geoanalytics.infrastructure.adapter.in.rest.ratelimit;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

class AbuseThrottleTest {

    private static final ZoneOffset UTC = ZoneOffset.UTC;

    private Instant virtualNow;

    private AbuseThrottle throttle(int threshold, Duration window, Duration maxPenalty) {
        virtualNow = Instant.parse("2026-01-01T00:00:00Z");
        Clock mutable = new Clock() {
            @Override
            public ZoneId getZone() {
                return UTC;
            }

            @Override
            public Clock withZone(ZoneId zone) {
                return this;
            }

            @Override
            public Instant instant() {
                return virtualNow;
            }
        };
        return new AbuseThrottle(mutable, threshold, window, maxPenalty, 1000);
    }

    private void advance(Duration amount) {
        virtualNow = virtualNow.plus(amount);
    }

    @Test
    void noPenaltyBelowThreshold() {
        var throttle = throttle(5, Duration.ofMinutes(1), Duration.ofMinutes(8));

        throttle.recordRejection("client-1");
        throttle.recordRejection("client-1");
        throttle.recordRejection("client-1");
        throttle.recordRejection("client-1");

        assertThat(throttle.penaltyRemaining("client-1")).isNull();
    }

    @Test
    void penaltyAppliesWhenThresholdReached() {
        var throttle = throttle(3, Duration.ofMinutes(1), Duration.ofMinutes(8));

        throttle.recordRejection("client-1");
        throttle.recordRejection("client-1");
        throttle.recordRejection("client-1");

        assertThat(throttle.penaltyRemaining("client-1")).isNotNull();
    }

    @Test
    void penaltyStartsAtBaseAndDecaysAfterQuiet() {
        var throttle = throttle(3, Duration.ofMinutes(1), Duration.ofMinutes(8));
        triggerPenalty(throttle, "client-1", 3);

        assertThat(throttle.penaltyRemaining("client-1"))
                .isNotNull()
                .satisfies(p -> assertThat(p).isLessThanOrEqualTo(Duration.ofMinutes(1)));

        advance(Duration.ofMinutes(10));

        assertThat(throttle.penaltyRemaining("client-1")).isNull();
    }

    @Test
    void escalatesBeyondBaseWhileStillPenalised() {
        var throttle = throttle(3, Duration.ofMinutes(1), Duration.ofMinutes(8));
        triggerPenalty(throttle, "client-1", 3);

        throttle.recordRejection("client-1");
        throttle.recordRejection("client-1");

        assertThat(throttle.penaltyRemaining("client-1"))
                .isNotNull()
                .satisfies(l -> assertThat(l).isGreaterThan(Duration.ofMinutes(1)));
    }

    @Test
    void successResetsPenaltyAndCounter() {
        var throttle = throttle(3, Duration.ofMinutes(1), Duration.ofMinutes(8));
        triggerPenalty(throttle, "client-1", 3);

        throttle.recordSuccess("client-1");

        assertThat(throttle.penaltyRemaining("client-1")).isNull();
    }

    @Test
    void rejectionsOutsideWindowDoNotAccumulate() {
        var throttle = throttle(3, Duration.ofMinutes(1), Duration.ofMinutes(8));

        throttle.recordRejection("client-1");
        throttle.recordRejection("client-1");
        advance(Duration.ofMinutes(2));
        throttle.recordRejection("client-1");

        assertThat(throttle.penaltyRemaining("client-1")).isNull();
    }

    private static void triggerPenalty(AbuseThrottle throttle, String client, int rejections) {
        for (int i = 0; i < rejections; i++) {
            throttle.recordRejection(client);
        }
    }
}