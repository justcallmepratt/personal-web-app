package com.resume.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;

/**
 * Caps the size of request bodies on every request before any of it is parsed. There is no path
 * condition: the raw request URI is not what Spring maps (percent-encoded letters such as
 * {@code /%61pi/contact} still reach {@code /api/contact}), and no endpoint here needs a large body.
 *
 * <ol>
 *   <li>A declared {@code Content-Length} over the limit is answered with 413 without
 *       reading the body.</li>
 *   <li>The body stream is also counted as it is read, so a chunked request (no
 *       {@code Content-Length}) or one that lies about its length is cut off at the limit.
 *       The reader then fails with {@link RequestTooLargeException}, which
 *       {@code GlobalExceptionHandler} turns into the same 413.</li>
 * </ol>
 *
 * The default, 98,304 bytes (96 KiB), admits the largest valid admin suggestion: a list of 50
 * items of 255 characters, a 500-character reason and a 50-character source, with every
 * character written as a six-byte {@code \\uXXXX} escape, comes to about 80,000 bytes
 * (RequestSizeLimitFilterTest computes it). The contact form's fields add up to far less.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RequestSizeLimitFilter extends OncePerRequestFilter {

    public static final long DEFAULT_MAX_BYTES = 98_304;

    private static final String TOO_LARGE_JSON = "{\"success\":false,\"message\":\"Payload Too Large\"}";

    private final long maxBytes;

    public RequestSizeLimitFilter(@Value("${request.max-body-bytes:98304}") long maxBytes) {
        this.maxBytes = maxBytes > 0 ? maxBytes : DEFAULT_MAX_BYTES;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (request.getContentLengthLong() > maxBytes) {
            reject(response);
            return;
        }
        try {
            chain.doFilter(new CountingRequest(request, maxBytes), response);
        } catch (IOException | ServletException | RuntimeException e) {
            // Normally the controller advice has already answered. This covers a reader that
            // failed outside it, as long as nothing has been sent yet.
            if (RequestTooLargeException.isCauseOf(e) && !response.isCommitted()) {
                reject(response);
                return;
            }
            throw e;
        }
    }

    private static void reject(HttpServletResponse response) throws IOException {
        response.setStatus(413);
        response.setContentType("application/json;charset=UTF-8");
        response.setHeader("Connection", "close");   // the rest of the body is not going to be read
        response.getWriter().write(TOO_LARGE_JSON);
    }

    private static final class CountingRequest extends HttpServletRequestWrapper {
        private final long limit;
        private CountingStream stream;
        private BufferedReader reader;

        CountingRequest(HttpServletRequest request, long limit) {
            super(request);
            this.limit = limit;
        }

        @Override
        public ServletInputStream getInputStream() throws IOException {
            if (reader != null) throw new IllegalStateException("getReader() has already been called");
            if (stream == null) stream = new CountingStream(super.getInputStream(), limit);
            return stream;
        }

        @Override
        public BufferedReader getReader() throws IOException {
            if (reader == null) {
                String name = getCharacterEncoding();
                Charset charset = name != null ? Charset.forName(name) : StandardCharsets.UTF_8;
                reader = new BufferedReader(new InputStreamReader(getInputStream(), charset));
            }
            return reader;
        }
    }

    private static final class CountingStream extends ServletInputStream {
        private final ServletInputStream delegate;
        private final long limit;
        private long count;

        CountingStream(ServletInputStream delegate, long limit) {
            this.delegate = delegate;
            this.limit = limit;
        }

        @Override
        public int read() throws IOException {
            int b = delegate.read();
            if (b >= 0 && ++count > limit) throw new RequestTooLargeException(limit);
            return b;
        }

        @Override
        public int read(byte[] buffer, int offset, int length) throws IOException {
            if (length == 0) return 0;
            // Ask for at most one byte past the limit, so an oversized body is never read in bulk.
            int wanted = (int) Math.min(length, limit - count + 1);
            int n = delegate.read(buffer, offset, wanted);
            if (n > 0 && (count += n) > limit) throw new RequestTooLargeException(limit);
            return n;
        }

        @Override public boolean isFinished() { return delegate.isFinished(); }
        @Override public boolean isReady() { return delegate.isReady(); }
        @Override public void setReadListener(ReadListener listener) { delegate.setReadListener(listener); }
        @Override public void close() throws IOException { delegate.close(); }
    }
}
