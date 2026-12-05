package com.resume.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Limits failed admin sign-in attempts so the password cannot be guessed at speed.
 *
 * Two counters, both over the same sliding window:
 *  - per client address, so one source is cut off quickly;
 *  - across all clients, because the forwarded client address can be forged
 *    and an attacker could otherwise rotate it to dodge the per-client limit.
 *
 * Only failures are counted, and a successful sign-in clears that client's
 * count. State is in memory, so it resets on restart and is per instance.
 *
 * At most {@code admin.login-rate-limit.max-tracked-clients} clients are remembered. When
 * the map is full after sweeping expired entries, a client not yet tracked is treated as
 * blocked instead of growing the map; the first time that happens is logged at WARN,
 * without the client address.
 */
@Component
public class LoginRateLimiter {

    private static final Logger log = LoggerFactory.getLogger(LoginRateLimiter.class);

    static final String ALL_CLIENTS = "*";
    static final int DEFAULT_MAX_CLIENTS = 10_000;

    /** Map size at which clients with no recent failures are swept on the next failure. */
    static final int SWEEP_THRESHOLD = 1_000;

    private final int maxPerClient;
    private final int maxOverall;
    private final long windowSeconds;
    private final int maxClients;
    private boolean fullWarned;
    private final ConcurrentHashMap<String, Deque<Long>> failures = new ConcurrentHashMap<>();
    /** Second of the last sweep; sweeps run at most once a second. */
    private final AtomicLong lastSweep = new AtomicLong(Long.MIN_VALUE);

    @Autowired
    public LoginRateLimiter(
            @Value("${admin.login-rate-limit.max-attempts:5}") int maxPerClient,
            @Value("${admin.login-rate-limit.max-attempts-overall:30}") int maxOverall,
            @Value("${admin.login-rate-limit.window-seconds:900}") long windowSeconds,
            @Value("${admin.login-rate-limit.max-tracked-clients:10000}") int maxClients) {
        this.maxPerClient = maxPerClient;
        this.maxOverall = maxOverall;
        this.windowSeconds = windowSeconds;
        this.maxClients = Math.max(2, maxClients);   // room for the overall bucket and one client
    }

    LoginRateLimiter(int maxPerClient, int maxOverall, long windowSeconds) {
        this(maxPerClient, maxOverall, windowSeconds, DEFAULT_MAX_CLIENTS);
    }

    /** True when this client, or sign-in as a whole, has used up its failed attempts. */
    public synchronized boolean isBlocked(String client) {
        long now = Instant.now().getEpochSecond();
        if (mapFullFor(key(client), now)) return true;
        return recent(key(client), now) >= maxPerClient || recent(ALL_CLIENTS, now) >= maxOverall;
    }

    public synchronized void recordFailure(String client) {
        long now = Instant.now().getEpochSecond();
        add(key(client), now);
        add(ALL_CLIENTS, now);
    }

    /**
     * Checks the limits and, if the client may try, counts the attempt at once. The check and
     * the count are one step under one lock, so a parallel burst cannot all pass the check
     * before any of it is counted. The caller verifies the password after this returns true
     * and calls {@link #releaseReservation} if it was right; a wrong password just leaves
     * the attempt counted.
     *
     * @return false when the client, or sign-in as a whole, is out of attempts
     */
    public synchronized boolean tryReserve(String client) {
        if (isBlocked(client)) return false;
        recordFailure(client);
        return true;
    }

    /** The reserved attempt turned out to be a correct sign-in: clear the client's count and give back its overall slot. */
    public synchronized void releaseReservation(String client) {
        recordSuccess(client);
        Deque<Long> overall = failures.get(ALL_CLIENTS);
        if (overall != null) {
            synchronized (overall) {
                overall.pollLast();
            }
        }
    }

    /** Clears the client's own count after a successful sign-in. The overall count is left to expire. */
    public synchronized void recordSuccess(String client) {
        failures.remove(key(client));
    }

    public long windowSeconds() {
        return windowSeconds;
    }

    private static String key(String client) {
        return client == null || client.isBlank() ? "unknown" : client;
    }

    private int recent(String key, long now) {
        Deque<Long> times = failures.get(key);
        if (times == null) return 0;
        synchronized (times) {
            prune(times, now);
            return times.size();
        }
    }

    /** True when the map is at its bound and does not track this key, after sweeping expired entries. */
    private boolean mapFullFor(String key, long now) {
        if (ALL_CLIENTS.equals(key) || failures.containsKey(key)) return false;   // the overall bucket always fits
        sweepIfLarge(now);
        if (failures.size() < maxClients) {
            fullWarned = false;
            return false;
        }
        if (!fullWarned) {
            fullWarned = true;
            log.warn("Login rate limiter is tracking its maximum of {} clients; new clients are refused until entries expire",
                    maxClients);
        }
        return true;
    }

    private void sweepIfLarge(long now) {
        if (failures.size() >= Math.min(SWEEP_THRESHOLD, maxClients) && lastSweep.getAndUpdate(t -> t < now ? now : t) < now) {
            sweep(now);
        }
    }

    private void add(String key, long now) {
        if (mapFullFor(key, now)) return;   // the overall bucket still counts the failure
        failures.compute(key, (k, times) -> {
            Deque<Long> d = times == null ? new ArrayDeque<>() : times;
            synchronized (d) {
                prune(d, now);
                d.addLast(now);
            }
            return d;
        });
    }

    /** Drops clients whose failures have all left the window, so memory stays bounded. */
    private void sweep(long now) {
        // computeIfPresent locks the key, so a concurrent add cannot land in a removed deque.
        for (String key : failures.keySet()) {
            failures.computeIfPresent(key, (k, times) -> {
                synchronized (times) {
                    prune(times, now);
                    return times.isEmpty() ? null : times;
                }
            });
        }
    }

    int trackedClients() { return failures.size(); }

    private void prune(Deque<Long> times, long now) {
        long cutoff = now - windowSeconds;
        while (!times.isEmpty() && times.peekFirst() <= cutoff) {
            times.pollFirst();
        }
    }
}
