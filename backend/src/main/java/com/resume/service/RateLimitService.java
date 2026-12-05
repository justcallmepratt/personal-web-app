package com.resume.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Rate limit for contact form submissions: at most {@code contact.rate-limit.max-submissions}
 * per client address per window, at most {@code contact.rate-limit.global-max-submissions}
 * across all clients (so a flood from many addresses cannot fill the inbox), and at most
 * {@code contact.rate-limit.max-tracked-addresses} addresses remembered.
 *
 * Designed for low-traffic use (a portfolio contact form). For high traffic, or for more
 * than one API instance, replace with Redis or Postgres counts.
 */
@Service
public class RateLimitService extends KeyedRateLimiter {

    @Autowired
    public RateLimitService(
            @Value("${contact.rate-limit.max-submissions:3}") int maxSubmissions,
            @Value("${contact.rate-limit.window-seconds:3600}") int windowSeconds,
            @Value("${contact.rate-limit.max-tracked-addresses:10000}") int maxTrackedAddresses,
            @Value("${contact.rate-limit.global-max-submissions:30}") int globalMaxSubmissions) {
        super("contact", maxSubmissions, windowSeconds, maxTrackedAddresses, globalMaxSubmissions);
    }

    /** No overall cap and the default address bound; for tests of the per-address behaviour. */
    RateLimitService(int maxSubmissions, int windowSeconds) {
        this(maxSubmissions, windowSeconds, DEFAULT_MAX_KEYS, 0);
    }

    int trackedAddresses() { return trackedKeys(); }
}
