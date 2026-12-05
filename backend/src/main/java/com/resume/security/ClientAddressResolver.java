package com.resume.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Works out which client a request came from, for the rate limiters.
 *
 * <p>The API sits behind Railway's proxy, which appends the address it saw to
 * {@code X-Forwarded-For}. Everything to the left of that entry is whatever the caller
 * sent, so it is never trusted: with {@code security.trusted-proxy-hops=N} the address
 * taken is the Nth entry from the right. The default, 1, is the entry the single proxy in
 * front of the API added. {@code 0} ignores the header and uses the socket address.
 *
 * <p><b>Unverified:</b> how Railway populates {@code X-Forwarded-For} (append, or replace)
 * has not been checked against production. If it replaces the header, one entry is all
 * there is and the result is the same. If the API is ever reached by another path, such as
 * a CDN in front of Railway, raise the hop count to match, or every client will share the
 * CDN's address.
 *
 * <p>An entry that is not an IP address literal (or is over 45 characters) is not used:
 * the socket address is the fallback. IPv6 addresses are normalised so one client has one
 * key.
 */
@Component
public class ClientAddressResolver {

    static final int MAX_ADDRESS_LENGTH = 45;
    private static final Pattern IPV4 = Pattern.compile("\\d{1,3}(\\.\\d{1,3}){3}");
    private static final Pattern IPV6_CHARS = Pattern.compile("[0-9A-Fa-f:.]+");

    private final int trustedProxyHops;

    public ClientAddressResolver(@Value("${security.trusted-proxy-hops:1}") int trustedProxyHops) {
        this.trustedProxyHops = Math.max(0, trustedProxyHops);
    }

    public String resolve(HttpServletRequest request) {
        if (trustedProxyHops > 0) {
            List<String> hops = forwardedEntries(request);
            if (hops.size() >= trustedProxyHops) {
                String address = normalise(hops.get(hops.size() - trustedProxyHops));
                if (address != null) return address;
            }
        }
        return request.getRemoteAddr();
    }

    private static List<String> forwardedEntries(HttpServletRequest request) {
        List<String> entries = new ArrayList<>();
        Enumeration<String> headers = request.getHeaders("X-Forwarded-For");
        while (headers != null && headers.hasMoreElements()) {
            for (String part : headers.nextElement().split(",")) {
                if (!part.isBlank()) entries.add(part.trim());
            }
        }
        return entries;
    }

    /** The address in canonical form, or null when the text is not an IPv4 or IPv6 literal. */
    static String normalise(String text) {
        if (text == null || text.isEmpty() || text.length() > MAX_ADDRESS_LENGTH) return null;
        boolean v4 = IPV4.matcher(text).matches();
        boolean v6 = text.indexOf(':') >= 0 && IPV6_CHARS.matcher(text).matches();
        if (!v4 && !v6) return null;   // also keeps getByName from ever doing a DNS lookup
        try {
            return InetAddress.getByName(text).getHostAddress();
        } catch (UnknownHostException e) {
            return null;
        }
    }
}
