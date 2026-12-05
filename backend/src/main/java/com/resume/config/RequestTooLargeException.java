package com.resume.config;

import java.io.IOException;

/** Thrown while reading a request body that went past the configured limit. */
public class RequestTooLargeException extends IOException {

    public RequestTooLargeException(long limit) {
        super("Request body is larger than " + limit + " bytes");
    }

    /** True if this exception, or anything it was wrapped in, is a {@code RequestTooLargeException}. */
    public static boolean isCauseOf(Throwable error) {
        for (Throwable t = error; t != null; t = t.getCause() == t ? null : t.getCause()) {
            if (t instanceof RequestTooLargeException) return true;
        }
        return false;
    }
}
