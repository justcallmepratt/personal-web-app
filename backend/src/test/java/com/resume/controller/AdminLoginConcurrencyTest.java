package com.resume.controller;

import com.resume.dto.LoginRequest;
import com.resume.repository.MessageRepository;
import com.resume.security.ClientAddressResolver;
import com.resume.security.JwtUtil;
import com.resume.security.LoginRateLimiter;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/** A parallel burst from one client must not get past the sign-in limit while bcrypt is running. */
class AdminLoginConcurrencyTest {

    private static final int THREADS = 50;
    private static final int MAX_PER_CLIENT = 5;

    /** An encoder that counts how many password checks start, and is slow enough for a burst to overlap. */
    private static final class CountingEncoder implements PasswordEncoder {
        final AtomicInteger checks = new AtomicInteger();
        final boolean accept;

        CountingEncoder(boolean accept) { this.accept = accept; }

        @Override public String encode(CharSequence raw) { return "hash"; }

        @Override public boolean matches(CharSequence raw, String encoded) {
            checks.incrementAndGet();
            try { Thread.sleep(100); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            return accept;
        }
    }

    private static AdminController controller(PasswordEncoder encoder, LoginRateLimiter limiter) {
        return new AdminController(
                new JwtUtil("test-secret-key-min-256-bits-long-aaaaaaaaaaaaaaaaaaa", 3_600_000L),
                encoder, Mockito.mock(MessageRepository.class), limiter, new ClientAddressResolver(1),
                "admin", "stored-hash");
    }

    private static List<Integer> burst(AdminController controller, String password) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(THREADS);
        CountDownLatch ready = new CountDownLatch(THREADS);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        for (int i = 0; i < THREADS; i++) {
            results.add(pool.submit(() -> {
                MockHttpServletRequest request = new MockHttpServletRequest();
                request.addHeader("X-Forwarded-For", "203.0.113.7");
                ready.countDown();
                go.await();
                ResponseEntity<?> response = controller.login(new LoginRequest("admin", password), request);
                return response.getStatusCode().value();
            }));
        }
        ready.await();
        go.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : results) statuses.add(f.get(30, TimeUnit.SECONDS));
        pool.shutdown();
        return statuses;
    }

    @Test
    void aParallelBurstFromOneClient_reachesPasswordCheckingNoMoreThanTheLimit() throws Exception {
        CountingEncoder encoder = new CountingEncoder(false);
        AdminController controller = controller(encoder, new LoginRateLimiter(MAX_PER_CLIENT, 1_000, 900, 10_000));

        List<Integer> statuses = burst(controller, "wrong");

        assertThat(encoder.checks.get()).isLessThanOrEqualTo(MAX_PER_CLIENT);
        assertThat(statuses.stream().filter(s -> s == 401).count()).isEqualTo(MAX_PER_CLIENT);
        assertThat(statuses.stream().filter(s -> s == 429).count()).isEqualTo(THREADS - MAX_PER_CLIENT);
    }

    @Test
    void aParallelBurstOfCorrectPasswords_isStillCappedButFreesItsSlots() throws Exception {
        CountingEncoder encoder = new CountingEncoder(true);
        LoginRateLimiter limiter = new LoginRateLimiter(MAX_PER_CLIENT, 1_000, 900, 10_000);
        AdminController controller = controller(encoder, limiter);

        List<Integer> statuses = burst(controller, "right");

        // In-flight attempts hold a slot while bcrypt runs, so the burst is cut off at the cap...
        assertThat(encoder.checks.get()).isLessThanOrEqualTo(MAX_PER_CLIENT);
        assertThat(statuses).allMatch(s -> s == 200 || s == 429);
        // ...but a success gives its slot back, so the client is not locked out afterwards.
        assertThat(limiter.isBlocked("203.0.113.7")).isFalse();
    }

    @Test
    void successfulSignInsDoNotUseUpTheOverallBudget() throws Exception {
        LoginRateLimiter limiter = new LoginRateLimiter(100, 3, 900, 10_000);
        AdminController controller = controller(new CountingEncoder(true), limiter);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("203.0.113.7");

        for (int i = 0; i < 10; i++) {
            assertThat(controller.login(new LoginRequest("admin", "right"), request).getStatusCode().value()).isEqualTo(200);
        }
    }
}
