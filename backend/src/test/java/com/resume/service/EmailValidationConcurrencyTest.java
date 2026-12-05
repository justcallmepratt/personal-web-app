package com.resume.service;

import org.junit.jupiter.api.Test;

import javax.naming.NameNotFoundException;
import javax.naming.NamingException;
import javax.naming.directory.Attributes;
import javax.naming.directory.BasicAttribute;
import javax.naming.directory.BasicAttributes;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class EmailValidationConcurrencyTest {

    private static final String ADDRESS = "someone@mail.partner.test";

    /** A service whose DNS lookups block until released, so the number in flight can be controlled. */
    private static final class BlockingLookups extends EmailValidationService {
        final CountDownLatch entered;
        final CountDownLatch release = new CountDownLatch(1);
        final AtomicInteger started = new AtomicInteger();

        BlockingLookups(int max, int expectedInFlight) {
            super(max);
            this.entered = new CountDownLatch(expectedInFlight);
        }

        @Override Attributes lookupMx(String domain) {
            started.incrementAndGet();
            entered.countDown();
            try { release.await(10, TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            BasicAttributes attrs = new BasicAttributes();
            attrs.put(new BasicAttribute("MX", "10 mail.partner.test."));
            return attrs;
        }
    }

    @Test
    void whenEveryLookupSlotIsBusy_aNewRequestAnswersAtOnceWithoutALookup() throws Exception {
        BlockingLookups service = new BlockingLookups(2, 2);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Future<EmailValidationService.ValidationResult>> inFlight = new ArrayList<>();
        for (int i = 0; i < 2; i++) inFlight.add(pool.submit(() -> service.validate(ADDRESS)));
        assertThat(service.entered.await(10, TimeUnit.SECONDS)).isTrue();

        long begin = System.nanoTime();
        EmailValidationService.ValidationResult saturated = service.validate(ADDRESS);
        long tookMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - begin);

        // The existing fail-open answer, given immediately and without starting a third lookup.
        assertThat(saturated.valid()).isTrue();
        assertThat(tookMs).isLessThan(1_000);
        assertThat(service.started).hasValue(2);

        service.release.countDown();
        for (Future<EmailValidationService.ValidationResult> f : inFlight) assertThat(f.get(10, TimeUnit.SECONDS).valid()).isTrue();
        pool.shutdown();
    }

    @Test
    void theSlotsComeBackWhenLookupsFinish() {
        EmailValidationService service = new EmailValidationService(1) {
            @Override Attributes lookupMx(String domain) throws NamingException {
                throw new NameNotFoundException("no such domain");
            }
        };

        // With one slot, each of these only works if the previous call gave its slot back.
        for (int i = 0; i < 5; i++) {
            EmailValidationService.ValidationResult result = service.validate(ADDRESS);
            assertThat(result.valid()).isFalse();
            assertThat(result.reason()).contains("does not exist");
        }
    }

    @Test
    void theSlotComesBackWhenALookupFailsUnexpectedly() {
        AtomicInteger calls = new AtomicInteger();
        EmailValidationService service = new EmailValidationService(1) {
            @Override Attributes lookupMx(String domain) {
                calls.incrementAndGet();
                throw new IllegalStateException("resolver broke");
            }
        };

        for (int i = 0; i < 3; i++) assertThat(service.validate(ADDRESS).valid()).isTrue();   // fails open
        assertThat(calls).hasValue(3);
    }

    @Test
    void aMissingMxRecordIsStillRejected() {
        EmailValidationService service = new EmailValidationService(1) {
            @Override Attributes lookupMx(String domain) { return new BasicAttributes(); }
        };

        assertThat(service.validate(ADDRESS).valid()).isFalse();
    }
}
