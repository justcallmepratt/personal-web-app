package com.resume.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Works out which client a request came from, for the rate limiters. In order:
 *
 * <ol>
 *   <li>The header named by {@code security.client-address-header} (default {@code X-Real-IP}),
 *       when it appears once and holds exactly one valid IP literal. Railway's "Specs &amp;
 *       Limits" page documents {@code X-Real-IP} as the header for the client's remote IP;
 *       its edge sets it, so a caller's own copy should not survive. An empty property
 *       disables this step.</li>
 *   <li>{@code X-Forwarded-For}, the Nth entry from the right
 *       ({@code security.trusted-proxy-hops}, default 1): the entry the last trusted proxy
 *       appended. Entries further left are whatever the caller sent and are never trusted.
 *       {@code 0} skips this step.</li>
 *   <li>The socket address.</li>
 * </ol>
 *
 * <p><b>Unverified against production:</b> that Railway's edge really overwrites
 * {@code X-Real-IP}, and how it fills {@code X-Forwarded-For} (public reports conflict:
 * overwrite, append, or an extra Railway hop that would make the right-most entry shared by
 * every client). Confirm before relying on the limits.
 *
 * <p>Requests relayed by the frontend or admin app are keyed on the Vercel egress address the
 * API sees, not on the visitor.
 *
 * <p>A value that is not an IP literal (or is over 45 characters) is never used. IPv6
 * addresses are normalised so one client has one key.
 */
@Component
public class ClientAddressResolver {

    static final int MAX_ADDRESS_LENGTH = 45;
    private static final Pattern IPV4 = Pattern.compile("\\d{1,3}(\\.\\d{1,3}){3}");
    private static final Pattern IPV6_CHARS = Pattern.compile("[0-9A-Fa-f:.]+");

    private final int trustedProxyHops;
    private final String clientAddressHeader;

    @Autowired
    public ClientAddressResolver(@Value("${security.trusted-proxy-hops:1}") int trustedProxyHops,
                                 @Value("${security.client-address-header:X-Real-IP}") String clientAddressHeader) {
        this.trustedProxyHops = Math.max(0, trustedProxyHops);
        this.clientAddressHeader = clientAddressHeader == null ? "" : clientAddressHeader.trim();
    }

    /** Without the dedicated header: forwarded-for logic only. */
    public ClientAddressResolver(int trustedProxyHops) {
        this(trustedProxyHops, "");
    }

    public String resolve(HttpServletRequest request) {
        if (!clientAddressHeader.isEmpty()) {
            Enumeration<String> values = request.getHeaders(clientAddressHeader);
            if (values != null && values.hasMoreElements()) {
                String only = values.nextElement();
                if (!values.hasMoreElements()) {   // repeated headers are ignored
                    String address = normalise(only == null ? null : only.trim());   // a list fails the IP check
                    if (address != null) return address;
                }
            }
        }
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
