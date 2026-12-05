package com.resume.service;

import org.junit.jupiter.api.Test;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class KeyedRateLimiterTest {

    @Test
    void refusesNewKeysOnceTheMapIsFull_insteadOfGrowing() {
        KeyedRateLimiter limiter = new KeyedRateLimiter("t", 3, 3600, 5, 0);
        for (int i = 0; i < 5; i++) assertThat(limiter.isAllowed("10.0.0." + i)).isTrue();

        // A sixth distinct client is refused; nothing is added.
        assertThat(limiter.isAllowed("10.0.0.99")).isFalse();
        assertThat(limiter.trackedKeys()).isEqualTo(5);
        // A client already tracked is unaffected.
        assertThat(limiter.isAllowed("10.0.0.0")).isTrue();
    }

    @Test
    void aFullMapSweepsExpiredEntriesBeforeRefusing() {
        // A negative window expires every earlier call, so the sweep frees the map.
        KeyedRateLimiter limiter = new KeyedRateLimiter("t", 3, -1, 5, 0);
        for (int i = 0; i < 5; i++) limiter.isAllowed("10.0.0." + i);

        assertThat(limiter.isAllowed("10.0.0.99")).isTrue();
        assertThat(limiter.trackedKeys()).isEqualTo(1);
    }

    @Test
    void manyDistinctKeysNeverExceedTheBound() {
        KeyedRateLimiter limiter = new KeyedRateLimiter("t", 3, 3600, 100, 0);
        for (int i = 0; i < 5_000; i++) limiter.isAllowed("10." + (i / 65536) + "." + ((i / 256) % 256) + "." + (i % 256));

        assertThat(limiter.trackedKeys()).isEqualTo(100);
    }

    @Test
    void theBoundHoldsUnderConcurrentNewKeys() throws Exception {
        KeyedRateLimiter limiter = new KeyedRateLimiter("t", 3, 3600, 50, 0);
        ExecutorService pool = Executors.newFixedThreadPool(16);
        List<Future<?>> done = new ArrayList<>();
        for (int t = 0; t < 16; t++) {
            int base = t * 1000;
            done.add(pool.submit(() -> { for (int i = 0; i < 500; i++) limiter.isAllowed("k" + (base + i)); }));
        }
        for (Future<?> f : done) f.get();
        pool.shutdown();

        assertThat(limiter.trackedKeys()).isEqualTo(50);
    }

    @Test
    void theOverallCapStopsAFloodSpreadOverManyClients() {
        KeyedRateLimiter limiter = new KeyedRateLimiter("t", 3, 3600, 1000, 4);
        AtomicInteger accepted = new AtomicInteger();
        for (int i = 0; i < 50; i++) if (limiter.isAllowed("10.1.0." + i)) accepted.incrementAndGet();

        assertThat(accepted).hasValue(4);
    }

    @Test
    void aRefusedCallDoesNotUseUpTheOverallCap() {
        KeyedRateLimiter limiter = new KeyedRateLimiter("t", 1, 3600, 1000, 2);
        assertThat(limiter.isAllowed("10.1.0.1")).isTrue();
        for (int i = 0; i < 10; i++) assertThat(limiter.isAllowed("10.1.0.1")).isFalse();   // per-client limit

        assertThat(limiter.isAllowed("10.1.0.2")).isTrue();   // the second overall slot is still free
        assertThat(limiter.isAllowed("10.1.0.3")).isFalse();
    }

    @Test
    void releaseGivesBackTheOverallSlotToo() {
        KeyedRateLimiter limiter = new KeyedRateLimiter("t", 3, 3600, 1000, 1);
        assertThat(limiter.isAllowed("10.1.0.1")).isTrue();
        assertThat(limiter.isAllowed("10.1.0.2")).isFalse();

        limiter.release("10.1.0.1");

        assertThat(limiter.isAllowed("10.1.0.2")).isTrue();
    }

    @Test
    void theOverallCapClearsWhenTheWindowPasses() {
        KeyedRateLimiter limiter = new KeyedRateLimiter("t", 3, -1, 1000, 1);   // entries expire at once
        assertThat(limiter.isAllowed("10.1.0.1")).isTrue();
        assertThat(limiter.isAllowed("10.1.0.2")).isTrue();
    }

    @Test
    void theMapBoundIsLoggedOnceWithoutTheKey() {
        ch.qos.logback.classic.Logger logger =
                (ch.qos.logback.classic.Logger) org.slf4j.LoggerFactory.getLogger(KeyedRateLimiter.class);
        ch.qos.logback.core.read.ListAppender<ch.qos.logback.classic.spi.ILoggingEvent> appender =
                new ch.qos.logback.core.read.ListAppender<>();
        appender.start();
        logger.addAppender(appender);
        try {
            KeyedRateLimiter limiter = new KeyedRateLimiter("t", 3, 3600, 2, 0);
            limiter.isAllowed("10.0.0.1");
            limiter.isAllowed("10.0.0.2");
            for (int i = 0; i < 20; i++) limiter.isAllowed("203.0.113." + i);

            List<String> warnings = appender.list.stream()
                    .filter(e -> e.getLevel() == ch.qos.logback.classic.Level.WARN)
                    .map(e -> e.getFormattedMessage()).toList();
            assertThat(warnings).hasSize(1);
            assertThat(warnings.get(0)).doesNotContain("203.0.113");
        } finally {
            logger.detachAppender(appender);
        }
    }
}
