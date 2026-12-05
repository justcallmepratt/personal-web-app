# 0006. Client address for rate limiting: X-Real-IP, then Nth-from-right X-Forwarded-For, then the socket

- **Status:** Accepted, 2026-12-05 (PR #169). Railway's header behaviour is not verified; see Consequences.
- **Deciders:** the owner

## Context

The contact and admin sign-in limiters keyed on the first `X-Forwarded-For` entry, which a
direct caller chooses, so every request could get a fresh key (SECURITY_REVIEW.md, items 2
and 3, and the 2026-12-05 follow-up).

## Decision

One shared component, `ClientAddressResolver`, picks the client address, in order:

1. The header named by `CLIENT_ADDRESS_HEADER` (default `X-Real-IP`), when it appears
   once and holds exactly one valid IP literal. Railway documents `X-Real-IP` as the
   header for the client's remote IP.
2. The Nth `X-Forwarded-For` entry from the right (`TRUSTED_PROXY_HOPS`, default 1).
   Entries further left are never trusted. `0` skips this step.
3. The socket address.

Values must be IP literals of at most 45 characters. The same PR caps both limiter maps
at 10,000 keys and adds an overall contact cap (`CONTACT_RATE_LIMIT_GLOBAL_MAX`, default 30).

## Consequences

Good:

- A forged first `X-Forwarded-For` entry no longer changes the key.
- Both settings can be changed on Railway without a code change.

Bad:

- **Not verified:** that Railway's edge overwrites `X-Real-IP`, and how it fills
  `X-Forwarded-For`. Public reports conflict, and an extra Railway hop would make the
  right-most entry the same for every client. The PR and SECURITY_REVIEW.md say to
  confirm with a request log before relying on the limits. This is an open owner check
  in the docs index.
- Requests relayed by `frontend` or `admin` are keyed on the Vercel egress address, not the
  visitor. The API's contact limit (3 an hour) is therefore shared by visitors on the same
  egress address, and all `/admin` sign-ins share one bucket, so anyone can lock out the
  owner. A relay secret that lets the API trust a forwarded visitor address would fix it
  and needs an owner step (SECURITY_REVIEW.md, items 2 and 3).

## Alternatives considered

- **Trust the first `X-Forwarded-For` entry.** The earlier behaviour, replaced because the
  caller controls it.
- **A relay secret with the visitor address forwarded.** Proposed in SECURITY_REVIEW.md
  item 2, not done; it needs an owner step.

## Links

- [PR #169](https://github.com/justcallmepratt/personal-web-app/pull/169)
- [SECURITY_REVIEW.md](../SECURITY_REVIEW.md): items 2 and 3, and "2026-12-05 follow-up"
- [`ClientAddressResolver.java`](../../backend/src/main/java/com/resume/security/ClientAddressResolver.java) and
  [`ClientAddressResolverTest.java`](../../backend/src/test/java/com/resume/security/ClientAddressResolverTest.java)
