package com.resume.security;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;

class ClientAddressResolverTest {

    private static MockHttpServletRequest request(String remote, String... forwarded) {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr(remote);
        for (String value : forwarded) req.addHeader("X-Forwarded-For", value);
        return req;
    }

    @Test
    void usesTheEntryTheTrustedProxyAppended_notTheOneTheCallerSent() {
        ClientAddressResolver resolver = new ClientAddressResolver(1);

        assertThat(resolver.resolve(request("10.0.0.1", "198.51.100.99, 203.0.113.7"))).isEqualTo("203.0.113.7");
    }

    @Test
    void aForgedFirstEntryDoesNotChangeTheKey() {
        ClientAddressResolver resolver = new ClientAddressResolver(1);

        String a = resolver.resolve(request("10.0.0.1", "192.0.2.1, 203.0.113.7"));
        String b = resolver.resolve(request("10.0.0.1", "192.0.2.2, 203.0.113.7"));

        assertThat(a).isEqualTo(b).isEqualTo("203.0.113.7");
    }

    @Test
    void fallsBackToTheSocketAddressWithoutTheHeader() {
        assertThat(new ClientAddressResolver(1).resolve(request("203.0.113.9"))).isEqualTo("203.0.113.9");
    }

    @Test
    void zeroHopsIgnoresTheHeader() {
        assertThat(new ClientAddressResolver(0).resolve(request("203.0.113.9", "198.51.100.1")))
                .isEqualTo("203.0.113.9");
    }

    @Test
    void twoHopsTakeTheSecondEntryFromTheRight() {
        ClientAddressResolver resolver = new ClientAddressResolver(2);

        assertThat(resolver.resolve(request("10.0.0.1", "1.1.1.1, 203.0.113.7, 10.0.0.2"))).isEqualTo("203.0.113.7");
    }

    @Test
    void fewerEntriesThanHopsFallsBackToTheSocketAddress() {
        assertThat(new ClientAddressResolver(2).resolve(request("10.0.0.1", "203.0.113.7"))).isEqualTo("10.0.0.1");
    }

    @Test
    void joinsRepeatedHeaderLines() {
        ClientAddressResolver resolver = new ClientAddressResolver(1);

        assertThat(resolver.resolve(request("10.0.0.1", "198.51.100.1", "203.0.113.7"))).isEqualTo("203.0.113.7");
    }

    @Test
    void anEntryThatIsNotAnIpAddressFallsBackToTheSocketAddress() {
        ClientAddressResolver resolver = new ClientAddressResolver(1);

        for (String junk : new String[] {"not-an-ip", "example.test", "999.1.1.1", "1.2.3", "<script>", "deadbeef",
                "203.0.113.7:8080", "fe80::1%eth0", "a".repeat(46), "1".repeat(300)}) {
            assertThat(resolver.resolve(request("10.0.0.5", junk))).as(junk).isEqualTo("10.0.0.5");
        }
    }

    @Test
    void blankEntriesAreSkipped() {
        assertThat(new ClientAddressResolver(1).resolve(request("10.0.0.5", "203.0.113.7, , "))).isEqualTo("203.0.113.7");
        assertThat(new ClientAddressResolver(1).resolve(request("10.0.0.5", " "))).isEqualTo("10.0.0.5");
    }

    @Test
    void normalisesIpv6SoOneClientHasOneKey() {
        ClientAddressResolver resolver = new ClientAddressResolver(1);

        String compressed = resolver.resolve(request("10.0.0.1", "2001:db8::1"));
        String full = resolver.resolve(request("10.0.0.1", "2001:0DB8:0000:0000:0000:0000:0000:0001"));

        assertThat(compressed).isEqualTo(full).isEqualTo("2001:db8:0:0:0:0:0:1");
    }

    @Test
    void aNegativeHopCountIsTreatedAsZero() {
        assertThat(new ClientAddressResolver(-3).resolve(request("203.0.113.9", "198.51.100.1")))
                .isEqualTo("203.0.113.9");
    }

    private static MockHttpServletRequest withRealIp(String remote, String forwarded, String... realIp) {
        MockHttpServletRequest req = request(remote, forwarded);
        for (String value : realIp) req.addHeader("X-Real-IP", value);
        return req;
    }

    private final ClientAddressResolver withHeader = new ClientAddressResolver(1, "X-Real-IP");

    @Test
    void xRealIpWinsOverAForgedForwardedFor() {
        assertThat(withHeader.resolve(withRealIp("10.0.0.1", "192.0.2.9, 198.51.100.4", "203.0.113.7")))
                .isEqualTo("203.0.113.7");
    }

    @Test
    void anInvalidMultipleOrOverLongXRealIpFallsThroughToForwardedFor() {
        for (String[] bad : new String[][] {{"not-an-ip"}, {"203.0.113.7, 198.51.100.1"}, {"1".repeat(60)},
                {"203.0.113.7", "203.0.113.8"}, {""}}) {
            assertThat(withHeader.resolve(withRealIp("10.0.0.1", "192.0.2.9, 198.51.100.4", bad)))
                    .as(String.join("|", bad)).isEqualTo("198.51.100.4");
        }
    }

    @Test
    void withNoXRealIpTheForwardedForLogicApplies() {
        assertThat(withHeader.resolve(request("10.0.0.1", "192.0.2.9, 198.51.100.4"))).isEqualTo("198.51.100.4");
        assertThat(withHeader.resolve(request("10.0.0.1"))).isEqualTo("10.0.0.1");
    }

    @Test
    void anEmptyHeaderNameDisablesXRealIp() {
        ClientAddressResolver disabled = new ClientAddressResolver(1, "");

        assertThat(disabled.resolve(withRealIp("10.0.0.1", "192.0.2.9, 198.51.100.4", "203.0.113.7")))
                .isEqualTo("198.51.100.4");
    }

    @Test
    void theHeaderNameIsConfigurable_andXRealIpIsNormalisedForIpv6() {
        MockHttpServletRequest req = request("10.0.0.1", "192.0.2.9");
        req.addHeader("CF-Connecting-IP", "2001:DB8::1");

        assertThat(new ClientAddressResolver(1, "CF-Connecting-IP").resolve(req)).isEqualTo("2001:db8:0:0:0:0:0:1");
    }

    @Test
    void xRealIpAloneIsEnoughEvenWithZeroHops() {
        assertThat(new ClientAddressResolver(0, "X-Real-IP").resolve(withRealIp("10.0.0.1", "192.0.2.9", "203.0.113.7")))
                .isEqualTo("203.0.113.7");
    }
}
