package com.resume.security;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class LoginRateLimiterTest {

    @Test
    void blocksAClientAfterItsFailedAttemptsAreUsedUp() {
        LoginRateLimiter limiter = new LoginRateLimiter(3, 100, 900);

        assertThat(limiter.isBlocked("203.0.113.7")).isFalse();
        limiter.recordFailure("203.0.113.7");
        limiter.recordFailure("203.0.113.7");
        assertThat(limiter.isBlocked("203.0.113.7")).isFalse();
        limiter.recordFailure("203.0.113.7");

        assertThat(limiter.isBlocked("203.0.113.7")).isTrue();
        assertThat(limiter.isBlocked("198.51.100.9")).isFalse();
    }

    @Test
    void aSuccessfulSignInClearsThatClientsCount() {
        LoginRateLimiter limiter = new LoginRateLimiter(2, 100, 900);
        limiter.recordFailure("203.0.113.7");
        limiter.recordFailure("203.0.113.7");
        assertThat(limiter.isBlocked("203.0.113.7")).isTrue();

        limiter.recordSuccess("203.0.113.7");

        assertThat(limiter.isBlocked("203.0.113.7")).isFalse();
    }

    @Test
    void blocksEveryoneOnceTheOverallLimitIsReached() {
        LoginRateLimiter limiter = new LoginRateLimiter(100, 3, 900);
        limiter.recordFailure("203.0.113.1");
        limiter.recordFailure("203.0.113.2");
        assertThat(limiter.isBlocked("198.51.100.9")).isFalse();
        limiter.recordFailure("203.0.113.3");

        assertThat(limiter.isBlocked("198.51.100.9")).isTrue();
    }

    @Test
    void aSuccessfulSignInDoesNotClearTheOverallCount() {
        LoginRateLimiter limiter = new LoginRateLimiter(100, 2, 900);
        limiter.recordFailure("203.0.113.1");
        limiter.recordFailure("203.0.113.2");

        limiter.recordSuccess("203.0.113.1");

        assertThat(limiter.isBlocked("203.0.113.1")).isTrue();
    }

    @Test
    void attemptsOutsideTheWindowNoLongerCount() {
        // A zero-second window means every earlier attempt has already expired.
        LoginRateLimiter limiter = new LoginRateLimiter(1, 1, 0);
        limiter.recordFailure("203.0.113.7");

        assertThat(limiter.isBlocked("203.0.113.7")).isFalse();
    }

    @Test
    void missingOrBlankClientAddressesShareOneCount() {
        LoginRateLimiter limiter = new LoginRateLimiter(2, 100, 900);
        limiter.recordFailure(null);
        limiter.recordFailure("  ");

        assertThat(limiter.isBlocked("")).isTrue();
        assertThat(limiter.isBlocked("203.0.113.7")).isFalse();
    }

    @Test
    void exposesItsWindowForTheRetryAfterHeader() {
        assertThat(new LoginRateLimiter(5, 30, 900).windowSeconds()).isEqualTo(900);
    }

    @Test
    void forgetsClientsWhoseFailuresHaveExpired() {
        // A zero-second window: every failure has expired by the next call.
        LoginRateLimiter limiter = new LoginRateLimiter(5, 1_000_000, 0);
        for (int i = 0; i < LoginRateLimiter.SWEEP_THRESHOLD; i++) {
            limiter.recordFailure("10.0." + (i / 256) + "." + (i % 256));
        }
        // The failure that found the map full swept it: only that client and the overall key remain.
        assertThat(limiter.trackedClients()).isEqualTo(2);
    }

    @Test
    void refusesNewClientsOnceTheMapIsFull_insteadOfGrowing() {
        LoginRateLimiter limiter = new LoginRateLimiter(5, 1_000, 900, 4);   // overall bucket + 3 clients
        for (int i = 1; i <= 3; i++) limiter.recordFailure("203.0.113." + i);
        assertThat(limiter.trackedClients()).isEqualTo(4);

        assertThat(limiter.isBlocked("198.51.100.1")).isTrue();
        limiter.recordFailure("198.51.100.1");

        assertThat(limiter.trackedClients()).isEqualTo(4);
        // A client that is already tracked is judged on its own count.
        assertThat(limiter.isBlocked("203.0.113.1")).isFalse();
    }

    @Test
    void aFullMapSweepsExpiredClientsBeforeRefusing() {
        LoginRateLimiter limiter = new LoginRateLimiter(5, 1_000, 0, 4);   // a zero window expires everything
        for (int i = 1; i <= 3; i++) limiter.recordFailure("203.0.113." + i);

        assertThat(limiter.isBlocked("198.51.100.1")).isFalse();
    }

    @Test
    void theOverallBucketKeepsCountingWhenTheMapIsFull() {
        LoginRateLimiter limiter = new LoginRateLimiter(5, 5, 900, 2);   // overall bucket + 1 client
        limiter.recordFailure("203.0.113.1");
        for (int i = 0; i < 4; i++) limiter.recordFailure("198.51.100." + i);   // refused clients still count overall

        assertThat(limiter.isBlocked("203.0.113.1")).isTrue();
        assertThat(limiter.trackedClients()).isEqualTo(2);
    }

    @Test
    void tryReserveCountsTheAttemptAtOnce_soTheCapHoldsWithoutAnyRecordFailure() {
        LoginRateLimiter limiter = new LoginRateLimiter(3, 100, 900);

        assertThat(limiter.tryReserve("203.0.113.7")).isTrue();
        assertThat(limiter.tryReserve("203.0.113.7")).isTrue();
        assertThat(limiter.tryReserve("203.0.113.7")).isTrue();
        assertThat(limiter.tryReserve("203.0.113.7")).isFalse();
        assertThat(limiter.tryReserve("198.51.100.9")).isTrue();
    }

    @Test
    void tryReserveRefusesOnceTheOverallLimitIsReached() {
        LoginRateLimiter limiter = new LoginRateLimiter(100, 2, 900);

        assertThat(limiter.tryReserve("203.0.113.1")).isTrue();
        assertThat(limiter.tryReserve("203.0.113.2")).isTrue();
        assertThat(limiter.tryReserve("203.0.113.3")).isFalse();
    }

    @Test
    void releasingAReservationClearsTheClientAndGivesBackTheOverallSlot() {
        LoginRateLimiter limiter = new LoginRateLimiter(3, 2, 900);
        limiter.recordFailure("203.0.113.7");           // an earlier wrong password
        assertThat(limiter.tryReserve("203.0.113.7")).isTrue();   // overall is now 2 of 2

        limiter.releaseReservation("203.0.113.7");

        assertThat(limiter.isBlocked("203.0.113.7")).isFalse();   // own count cleared, overall 1 of 2
        assertThat(limiter.tryReserve("198.51.100.9")).isTrue();
    }

    @Test
    void releasingWithNothingTrackedIsHarmless() {
        new LoginRateLimiter(3, 2, 900).releaseReservation("203.0.113.7");
    }

    @Test
    void aFullMapRefusesToReserveForANewClient() {
        LoginRateLimiter limiter = new LoginRateLimiter(5, 1_000, 900, 3);   // overall bucket + 2 clients
        assertThat(limiter.tryReserve("203.0.113.1")).isTrue();
        assertThat(limiter.tryReserve("203.0.113.2")).isTrue();

        assertThat(limiter.tryReserve("203.0.113.3")).isFalse();
        assertThat(limiter.trackedClients()).isEqualTo(3);
    }
}
