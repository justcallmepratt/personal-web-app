package com.resume.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

/**
 * In-memory sliding-window limiter: at most {@code maxPerKey} accepted calls per key within
 * {@code windowSeconds}, with two bounds that do not depend on who the callers say they are.
 *
 * <ul>
 *   <li>At most {@code maxKeys} keys are tracked. Expired keys are swept first; if the map is
 *       still full, a new key is refused (treated as limited) instead of growing the map.
 *       The first refusal is logged at WARN, without the key.</li>
 *   <li>With {@code globalMax > 0}, at most that many calls are accepted across all keys in
 *       the window, so a flood spread over many addresses still ends.</li>
 * </ul>
 *
 * State is per instance and resets on restart (docs/PRACTICES_REVIEW_2026-12.md, P4).
 * Methods are synchronized: the work is a few map operations and the callers are low-traffic
 * endpoints, so one lock keeps the caps exact.
 */
public class KeyedRateLimiter {

    private static final Logger log = LoggerFactory.getLogger(KeyedRateLimiter.class);

    /** Map size at which expired entries are swept on the next call. */
    static final int SWEEP_THRESHOLD = 1_000;
    public static final int DEFAULT_MAX_KEYS = 10_000;

    private final String name;
    private final int maxPerKey;
    private final int windowSeconds;
    private final int maxKeys;
    private final int globalMax;

    private final Map<String, Deque<Long>> hits = new HashMap<>();
    private final Deque<Long> accepted = new ArrayDeque<>();
    /** Second of the last sweep; sweeps run at most once a second. */
    private long lastSweep = Long.MIN_VALUE;
    private boolean fullWarned;
    private boolean globalWarned;

    public KeyedRateLimiter(String name, int maxPerKey, int windowSeconds, int maxKeys, int globalMax) {
        this.name = name;
        this.maxPerKey = maxPerKey;
        this.windowSeconds = windowSeconds;
        this.maxKeys = Math.max(1, maxKeys);
        this.globalMax = globalMax;
    }

    /** True if the call is accepted and counted; false if the key, the map or the whole limiter is full. */
    public synchronized boolean isAllowed(String key) {
        if (key == null || key.isBlank()) return true;   // nothing to key on

        long now = Instant.now().getEpochSecond();
        long cutoff = now - windowSeconds;

        // Each new key adds an entry; drop expired ones before the map grows large.
        // Throttled to once a second, so a flood of live keys can't make every call scan the map.
        if (hits.size() >= Math.min(SWEEP_THRESHOLD, maxKeys) && lastSweep < now) {
            lastSweep = now;
            sweep(cutoff);
        }

        Deque<Long> times = hits.get(key);
        if (times == null) {
            if (hits.size() >= maxKeys) {
                if (!fullWarned) {
                    fullWarned = true;
                    log.warn("Rate limiter '{}' is tracking its maximum of {} keys; new clients are refused until entries expire",
                            name, maxKeys);
                }
                return false;
            }
            times = new ArrayDeque<>();
        } else {
            prune(times, cutoff);
        }
        if (hits.size() < maxKeys) fullWarned = false;

        if (times.size() >= maxPerKey) {
            log.warn("Rate limit '{}' exceeded: {} calls in the {}s window for one client", name, times.size(), windowSeconds);
            if (times.isEmpty()) hits.remove(key);
            return false;
        }

        if (globalMax > 0) {
            prune(accepted, cutoff);
            if (accepted.size() >= globalMax) {
                if (!globalWarned) {
                    globalWarned = true;
                    log.warn("Rate limit '{}' reached its overall cap of {} per {}s window; refusing all clients until it clears",
                            name, globalMax, windowSeconds);
                }
                return false;
            }
            globalWarned = false;
            accepted.addLast(now);
        }

        times.addLast(now);
        hits.put(key, times);
        return true;
    }

    /** Gives back the slot the latest {@link #isAllowed} call for this key took. */
    public synchronized void release(String key) {
        if (key == null || key.isBlank()) return;
        Deque<Long> times = hits.get(key);
        if (times == null) return;
        times.pollLast();
        if (globalMax > 0) accepted.pollLast();
        if (times.isEmpty()) hits.remove(key);
    }

    public synchronized int trackedKeys() { return hits.size(); }

    /** Removes keys with no calls inside the window. */
    public synchronized void evictStale() {
        sweep(Instant.now().getEpochSecond() - windowSeconds);
    }

    private void sweep(long cutoff) {
        for (Iterator<Deque<Long>> it = hits.values().iterator(); it.hasNext(); ) {
            Deque<Long> times = it.next();
            prune(times, cutoff);
            if (times.isEmpty()) it.remove();
        }
    }

    private static void prune(Deque<Long> times, long cutoff) {
        while (!times.isEmpty() && times.peekFirst() < cutoff) times.pollFirst();
    }
}
