package com.resume.config;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RequestSizeLimitFilterTest {

    /** A request that says nothing about its length, as a chunked one does. */
    private static MockHttpServletRequest chunked(String uri, byte[] body) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", uri) {
            @Override public long getContentLengthLong() { return -1; }
            @Override public int getContentLength() { return -1; }
        };
        request.setRequestURI(uri);
        request.setContent(body);
        return request;
    }

    private static MockHttpServletRequest declared(String uri, byte[] body) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", uri);
        request.setRequestURI(uri);
        request.setContent(body);
        return request;
    }

    @Test
    void aDeclaredLengthOverTheLimitIsRefusedWithoutReadingTheBody() throws Exception {
        RequestSizeLimitFilter filter = new RequestSizeLimitFilter(100);
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicInteger reached = new AtomicInteger();

        filter.doFilter(declared("/api/contact", new byte[101]), response, (req, res) -> reached.incrementAndGet());

        assertThat(reached).hasValue(0);
        assertThat(response.getStatus()).isEqualTo(413);
        assertThat(response.getContentType()).startsWith("application/json");
        assertThat(response.getContentAsString()).isEqualTo("{\"success\":false,\"message\":\"Payload Too Large\"}");
    }

    @Test
    void aBodyExactlyAtTheLimitPasses() throws Exception {
        RequestSizeLimitFilter filter = new RequestSizeLimitFilter(100);
        MockHttpServletResponse response = new MockHttpServletResponse();
        byte[][] read = new byte[1][];

        filter.doFilter(declared("/api/contact", new byte[100]), response,
                (req, res) -> read[0] = req.getInputStream().readAllBytes());

        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(read[0]).hasSize(100);
    }

    @Test
    void aChunkedBodyOverTheLimitIsCutOffWhileReading() throws Exception {
        RequestSizeLimitFilter filter = new RequestSizeLimitFilter(100);
        MockHttpServletResponse response = new MockHttpServletResponse();
        long[] seen = {0};

        filter.doFilter(chunked("/api/contact", new byte[10_000]), response, (req, res) -> {
            byte[] buffer = new byte[64];
            int n;
            while ((n = req.getInputStream().read(buffer)) > 0) seen[0] += n;
        });

        // The reader failed with the size error, and the filter answered 413 since nothing was sent yet.
        assertThat(response.getStatus()).isEqualTo(413);
        assertThat(response.getContentAsString()).contains("Payload Too Large");
        assertThat(seen[0]).isLessThanOrEqualTo(101);
    }

    @Test
    void theReaderIsCountedToo() throws Exception {
        RequestSizeLimitFilter filter = new RequestSizeLimitFilter(100);
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(chunked("/api/contact", "x".repeat(500).getBytes(StandardCharsets.UTF_8)), response,
                (req, res) -> req.getReader().readLine());

        assertThat(response.getStatus()).isEqualTo(413);
    }

    @Test
    void anExceptionFromTheChainThatIsNotAboutSizeIsNotHidden() {
        RequestSizeLimitFilter filter = new RequestSizeLimitFilter(100);
        FilterChain failing = (req, res) -> { throw new IOException("disk on fire"); };

        assertThatThrownBy(() -> filter.doFilter(declared("/api/contact", new byte[1]), new MockHttpServletResponse(), failing))
                .hasMessage("disk on fire");
    }

    @Test
    void aSizeErrorAfterTheResponseWasSentIsRethrown() {
        RequestSizeLimitFilter filter = new RequestSizeLimitFilter(10);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = (req, res) -> {
            res.getWriter().write("partial");
            res.flushBuffer();
            req.getInputStream().readAllBytes();
        };

        assertThatThrownBy(() -> filter.doFilter(chunked("/api/contact", new byte[50]), response, chain))
                .isInstanceOf(RequestTooLargeException.class);
    }

    @Test
    void theLimitAppliesToEveryPath_notOnlyApiPaths() throws Exception {
        RequestSizeLimitFilter filter = new RequestSizeLimitFilter(10);

        for (String path : new String[] {"/actuator/health", "/%61pi/contact", "/anything"}) {
            MockHttpServletResponse response = new MockHttpServletResponse();
            AtomicInteger reached = new AtomicInteger();

            filter.doFilter(declared(path, new byte[1_000]), response, (req, res) -> reached.incrementAndGet());

            assertThat(reached).as(path).hasValue(0);
            assertThat(response.getStatus()).as(path).isEqualTo(413);
        }
    }

    @Test
    void aNonPositiveLimitFallsBackToTheDefault() throws Exception {
        RequestSizeLimitFilter filter = new RequestSizeLimitFilter(0);
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicInteger reached = new AtomicInteger();

        filter.doFilter(declared("/api/contact", new byte[(int) RequestSizeLimitFilter.DEFAULT_MAX_BYTES]), response,
                (req, res) -> reached.incrementAndGet());
        assertThat(reached).hasValue(1);

        filter.doFilter(declared("/api/contact", new byte[(int) RequestSizeLimitFilter.DEFAULT_MAX_BYTES + 1]), response,
                (req, res) -> reached.incrementAndGet());
        assertThat(reached).hasValue(1);
    }

    @Test
    void requestTooLargeIsFoundInsideWrappers() {
        RequestTooLargeException inner = new RequestTooLargeException(5);

        assertThat(RequestTooLargeException.isCauseOf(new RuntimeException("outer", new IllegalStateException(inner)))).isTrue();
        assertThat(RequestTooLargeException.isCauseOf(new RuntimeException("outer"))).isFalse();
        assertThat(RequestTooLargeException.isCauseOf(null)).isFalse();
    }
}
