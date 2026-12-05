package com.resume.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Per-client limit on {@code GET /api/contact/validate-email}, which is unauthenticated and
 * does a DNS lookup. The default, 30 a minute, is far more than a person correcting an
 * address in the form needs.
 */
@Component
public class EmailValidationRateLimiter extends KeyedRateLimiter {

    public EmailValidationRateLimiter(
            @Value("${contact.validate-email-rate-limit.max-requests:30}") int maxRequests,
            @Value("${contact.validate-email-rate-limit.window-seconds:60}") int windowSeconds,
            @Value("${contact.validate-email-rate-limit.max-tracked-addresses:10000}") int maxTrackedAddresses) {
        super("validate-email", maxRequests, windowSeconds, maxTrackedAddresses, 0);
    }
}
