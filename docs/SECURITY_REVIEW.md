# Security review — 2026-11-24

Scope: <https://justcallmepratt.dev> (public site, `/admin`, `/projects/kafka`), the API at
<https://personal-web-app-api-production.up.railway.app>, the Athlink demo at
<https://athllinkmvp-demo.vercel.app/>, and the code in `justcallmepratt/personal-web-app`.
Testing was light and non-destructive: no load, no login guessing, no writes to the
production database and no contact-form submissions.

Method:
- A code review of the route handlers, admin auth, Spring config and controllers, using the ECC `security-reviewer` agent plus a manual check of each finding.
- Live `curl`/`openssl` probes of headers, cookies, CORS, error pages, auth and TLS.
- `pnpm audit --prod` for all three Next.js apps, GitHub Dependabot alerts, and a pattern scan of git history that printed counts only, never values.

Status key: **Fixed** means fixed in the PR that added this file, with tests. **Owner** means it needs an owner action or approval. **Open** means it is a code follow-up.

## Summary

| # | Severity | Finding | Status |
|---|----------|---------|--------|
| 1 | High | `GET /api/contact/validate-email` let anyone send DNS queries to a host and port they chose (SSRF) | Fixed |
| 2 | Medium | Admin sign-in limiter: the per-client key is forgeable, and the shared bucket can lock out the owner | Key: Fixed (see #2); lockout lever: Owner + Open |
| 3 | Medium | Contact rate limit trusts the forwarded client address, and limiter memory never shrank | Fixed in code; Railway header behaviour unverified; relay secret: Owner + Open |
| 4 | Medium | No Content-Security-Policy on any app | Owner |
| 5 | Medium | Swagger UI and the OpenAPI spec are public | Owner |
| 6 | Low | A line break in the contact subject reached `setSubject` on the API's mail path | Fixed |
| 7 | Low | The API sent no HSTS or Referrer-Policy | Fixed |
| 8 | Low | Unknown paths and bad input returned 500, and unexpected exceptions were never logged | Fixed |
| 9 | Low | `docker-compose.yml` fell back to a sample JWT secret and a published admin password hash | Fixed |
| 10 | Low | Body-size limits on `/api/contact` and `/api/kafka/produce` only check `Content-Length` | API: Fixed; Next.js routes: Open |
| 11 | Low | JWT hardening: 24 h tokens, no revocation, a username timing difference | Open |
| 12 | Low | CORS origin list isn't trimmed, and `allowedHeaders=*` is broader than needed | Open |
| 13 | Info | Old secrets and stale variables | Owner |
| 14 | Info | Things that were checked and are fine | — |

---

## 1. DNS SSRF in `validate-email` (High) — Fixed

**What:**
- `EmailValidationService.checkMxRecord` built the lookup name as `"dns:/" + domain`. The domain is everything after the last `@` in an unauthenticated query parameter.
- `x@/192.0.2.1:53/example.com` therefore became the JNDI URL `dns://192.0.2.1:53/example.com`, so the API queried a DNS server chosen by the caller.
- The answers differ: "no MX", "does not exist", or a timeout that fails open to "Email looks good". That let a caller probe hosts and UDP ports the API can reach.

**Reproduce (before the fix):**

```bash
A=https://personal-web-app-api-production.up.railway.app/api/contact/validate-email
curl -G --data-urlencode 'email=x@no-such-domain-zz9q.example' $A   # 422 in ~0.2 s
curl -G --data-urlencode 'email=x@/192.0.2.1:53/example.com' $A     # 200 "Email looks good" after ~3 s
```

The 3-second timeout shows the API tried to reach `192.0.2.1:53`. `192.0.2.1` is a reserved test address.

**Fix:**
- Before any lookup, the domain must be a plain RFC 1123 hostname: LDH labels, at least two of them, at most 253 characters. Anything else gets "Invalid email format."
- Tests: `EmailValidationEdgeCaseTest` (`rejects_domains_that_are_not_plain_hostnames`, `accepts_plain_hostnames`).
- After deploy, the second command above returns 422 at once.

## 2. Admin sign-in limiter (Medium) — Key fixed; lockout lever Owner + Open

**Update 2026-12-05:** `AdminController` and `ContactController` now share `ClientAddressResolver`, which takes the client address from `X-Real-IP` (`CLIENT_ADDRESS_HEADER`; Railway documents it as its client-address header and its edge sets it), falling back to the right-most `X-Forwarded-For` entry (`security.trusted-proxy-hops`, default 1), then the socket address; never the first `X-Forwarded-For` entry. A forged first entry no longer changes the key. **Still open:** the admin app does not forward the visitor's address, so all `/admin` sign-ins still share the address of the Vercel egress and the lockout lever below remains; the relay secret is the fix. See the follow-up section for what the code assumes about Railway.

**What:**
- `AdminController.clientAddress` keys the limiter on the first `X-Forwarded-For` entry, which the caller controls.
- The admin app (`apps/admin/src/lib/backend.ts`) does not forward the visitor's address, so every sign-in through `/admin` shares one per-client bucket.
- The overall cap, 30 failures per 15 minutes, still limits guessing. A strong password makes guessing impractical.
- Even so, failed attempts from anyone can block sign-in for everyone, including the owner, until the window passes.

**Reproduce:** not run live, because it would block real sign-in and the task rules out guessing. See the code paths above and `LoginRateLimiterTest.blocksEveryoneOnceTheOverallLimitIsReached`.

**Proposed fix** (needs a shared secret, so an owner step):
1. Generate a random `RELAY_SECRET` and set it on Railway and on the `admin` and `frontend` Vercel projects.
2. The relays send the visitor address (Vercel's `x-real-ip`) with the secret in a header.
3. The API trusts that address only when the secret matches. Otherwise it uses the address Railway's proxy adds, which is the right-most `X-Forwarded-For` entry and not the first.

With real per-client buckets, the overall cap can be raised so that it stops being a lockout lever.

## 3. Contact rate limit and limiter memory (Medium) — Fixed in code; Railway behaviour unverified

**Update 2026-12-05:** same resolver as #2, so the 3-per-hour limit keys on an address the caller should not be able to choose (`X-Real-IP` set by Railway's edge, per its docs and forum reports, not verified against production). Both limiter maps are now capped (10,000 keys, then new keys are refused with one WARN) and the contact form has an overall cap (30 accepted per window). **Caveat:** the `frontend` relay sends the visitor's address in `X-Forwarded-For` and Railway's proxy adds the relay's own address after it, so the API now sees the Vercel egress address, not the visitor. The per-visitor limit therefore lives only in the relay, and the API's 3-per-hour applies per egress address. See the follow-up section.

**What:**
- `ContactController.extractIp` also trusts the first `X-Forwarded-For` entry, so the 3-per-hour limit is only as strong as that header.
- On Vercel the `frontend` relay's own view is safe, because Vercel overwrites `x-forwarded-for`.
- Separately, `RateLimitService.evictStale()` was never called and `LoginRateLimiter` never dropped old clients, so every address seen stayed in memory until a restart.

**Fixed:**
- Both limiters now sweep expired entries once they track 1,000 addresses.
- Tests: `RateLimitEdgeCaseTest.sweepsExpiredAddressesSoTheMapStaysBounded` and `LoginRateLimiterTest.forgetsClientsWhoseFailuresHaveExpired`.

**Open:** trust the forwarded address only with the relay secret from #2, which would restore a per-visitor key at the API.

## 4. No Content-Security-Policy (Medium) — Owner

**What:** none of `frontend`, `apps/admin`, `apps/kafka` or the Athlink demo sends `Content-Security-Policy`. All of them send `X-Frame-Options: DENY`, `nosniff`, HSTS (2 years, preload) and a Referrer-Policy.

**Reproduce:**

```bash
curl -sI https://justcallmepratt.dev/ | grep -i content-security
```

This prints nothing.

**Proposal:**
1. Start with `Content-Security-Policy-Report-Only` in each `vercel.json`, for a week, and watch the browser console:

   ```text
   default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
   img-src 'self' data:; font-src 'self'; connect-src 'self' https://*.amplitude.com;
   frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'
   ```

2. Then enforce it.
3. `/admin` can be strict from day one. It embeds nothing and is the most valuable target.

This needs approval because an enforced policy that misses a source breaks pages for visitors.

## 5. Swagger and OpenAPI are public (Medium) — Owner

**What:**
- `/swagger-ui/index.html` and `/v3/api-docs` return 200 to anyone. They list every route, including `/api/admin/**`. The routes themselves still require auth (see #14).
- The spec also advertises `http://` as the server URL.

**Reproduce:**

```bash
curl -s https://personal-web-app-api-production.up.railway.app/v3/api-docs | head -c 200
```

**Proposal:** set `SPRINGDOC_APIDOCS_ENABLED=false` and `SPRINGDOC_SWAGGERUI_ENABLED=false` (`springdoc.api-docs.enabled` and `springdoc.swagger-ui.enabled`) on Railway. Springdoc reads these through relaxed binding, so no code change is needed. Local dev keeps the docs.

## 6. Line break in the contact subject (Low) — Fixed

**What:** the API's `ContactService` passed `req.subject()` straight to `SimpleMailMessage.setSubject`. The frontend SMTP path already stripped line breaks, so the two paths disagreed.

**Fix:**
- CR, LF and Unicode line separators are replaced with a space.
- Test: `ContactServiceTest.handle_flattensLineBreaksInTheSubject_soNoHeaderCanBeAdded`.

## 7. API had no HSTS or Referrer-Policy (Low) — Fixed

**What:**
- TLS ends at Railway's proxy, so Spring sees plain HTTP and Spring Security skips HSTS.
- Railway already redirects `http://` to `https://` with a 301, so the risk was small.

**Reproduce:**

```bash
curl -sI https://personal-web-app-api-production.up.railway.app/api/profile | grep -iE 'strict|referrer'
```

This printed nothing before the fix.

**Fix:**
- `SecurityConfig` always sends `Strict-Transport-Security: max-age=63072000 ; includeSubDomains` and `Referrer-Policy: no-referrer`.
- Test: `SecurityHeadersTest`.

## 8. Wrong 500s and unlogged exceptions (Low) — Fixed

**What:**
- `GlobalExceptionHandler`'s catch-all turned Spring's own request errors into 500 "Internal server error": unknown path, wrong type, bad JSON, missing parameter.
- It also logged nothing, so real faults were invisible in the Railway logs.

**Reproduce (before the fix):**

```bash
A=https://personal-web-app-api-production.up.railway.app
curl -s $A/api/does-not-exist   # 500
curl -s $A/api/projects/abc     # 500
curl -s $A/actuator/env         # 500
```

**Fix:**
- Spring `ErrorResponse` exceptions keep their status, with only a reason phrase.
- Bad JSON and type mismatches return 400 "Invalid request".
- Anything else is logged at ERROR and still returns a generic 500.
- Tests: `GlobalExceptionHandlerTest` and `SecurityHeadersTest`.

## 9. Compose defaults (Low) — Fixed

**What:** `docker-compose.yml` defaulted `JWT_SECRET` to a placeholder and `ADMIN_PASSWORD_HASH` to the well-known sample bcrypt hash. A compose deploy without `.env` therefore had a published admin password.

**Fix:** both now use `${VAR:?…}`, so compose refuses to start without them. README updated. This doesn't affect production, which runs on Railway.

## 10. Body-size checks trust `Content-Length` (Low) — API fixed; Next.js routes open

**Update 2026-12-05:** the Spring API had no limit at all (a 15 MB JSON body was parsed before validation). `RequestSizeLimitFilter` (applied to every request, not by path) now answers 413 for a declared `Content-Length` over 96 KiB and counts bytes while reading, so a chunked body is cut off too; `LoginRequest` fields have `@Size`. **Still open:** the `frontend` contact route and both `kafka/produce` routes below.

**What:** `frontend/src/app/api/contact/route.ts` and both `kafka/produce` routes reject large bodies by header only. A chunked request skips that check before `request.json()`.

**Impact:** Vercel caps bodies at 4.5 MB, so this only matters for the Docker standalone build.

**Fix:** reuse the byte-counting reader in `apps/admin/src/lib/http.ts`.

## 11. JWT hardening (Low) — Open

- Tokens last 24 hours (`JWT_EXPIRY_MS`). Signing out only clears the cookie, so a stolen token stays valid until it expires. Suggest 2 hours, or a token version for revocation.
- `AdminController.login` compares the username before running bcrypt, so a wrong username answers faster. Always run `encoder.matches` and compare the username with `MessageDigest.isEqual`.
- The secret only needs to meet jjwt's 32-byte minimum. Use at least 32 random bytes, which is an owner check of the current value.

## 12. CORS details (Low) — Open

- `CorsConfig` splits `CORS_ORIGIN` on commas without trimming, so `a, b` silently drops `b`.
- `allowedHeaders=*` with `allowCredentials=true` is looser than needed. The API uses Bearer tokens, not cookies, so the impact is nil today.

Live check: preflight from `https://evil.example` gets 403, and from `https://justcallmepratt.dev` it gets 200 with that exact origin echoed.

## 13. Secrets and variables (Info) — Owner

- **Railway token:** it was pasted into a chat earlier. Rotate it in Railway → Account → Tokens.
- **Amplitude key:**
  - My pattern scan of history didn't match it, but it is known to be there.
  - Amplitude browser keys ship in the page by design, so the risk is junk events, not data access.
  - Rotating it is optional.
  - Rewriting git history is not recommended.
- **Other history hits:** every `JWT_SECRET=`/`MAIL_PASS=` hit in history is a placeholder in an example or doc file. I found no AWS, GitHub, Stripe, private-key, JWT or Postgres-URL secrets.
- **Stale Vercel variables:** remove `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_AMPLITUDE_API_KEY` from the `frontend` Vercel project.
- **Dependabot:** it is off for `justcallmepratt/Athllinkmvp-DEMO`. Turn it on (Settings → Code security). `personal-web-app` has 0 open alerts.

## 14. Checked and fine

- **Admin API:**
  - `/api/admin/**` without a token returns 403. Every admin controller sits under that matcher.
  - `/admin/api/messages` and `/admin/api/suggestions` without the cookie return 401.
  - Cross-origin `POST /admin/api/session` returns 403.
- **Admin pages:** `/admin` pages without a cookie stream a redirect to `/admin/login` and render no data. They send `Cache-Control: private, no-store` and `X-Robots-Tag: noindex`.
- **Cookie:** `admin_session` is `HttpOnly; Secure; SameSite=Strict; Path=/admin`. Its lifetime is taken from the token's `exp`.
- **JWT:** signed with HS256 and verified by jjwt, so `alg=none` is rejected.
- **Actuator:** only `health` and `info` are exposed. `health` hides details.
- **Open redirects:** none found. `?next=` on `/admin/login` is ignored, and `/kafka` returns a 308 to a fixed local path.
- **TLS:**
  - TLS 1.2 and 1.3 work on both hosts, with ECDHE-GCM ciphers.
  - TLS 1.0 and 1.1 could not be tested from this machine, because its OpenSSL is built without them. Vercel and Railway both document a TLS 1.2 minimum.
  - HTTP to HTTPS redirects are in place.
- **Dependencies:** `pnpm audit --prod` finds no known vulnerabilities in `frontend`, `apps/admin` or `apps/kafka`. I did not run the Maven OWASP dependency-check, because it needs a large NVD download. Dependabot covers `pom.xml`.
- **Server-side fetch:** no user-controlled URL anywhere. The Adzuna, `BACKEND_URL` and `KAFKA_DEMO_URL` targets all come from the environment.
- **Wildcard CORS:** `Access-Control-Allow-Origin: *` appears on public HTML from Vercel's CDN, on the site root and on the Athlink demo. It has no credentials and the content is public, so there is no impact.

## 2026-12-05 follow-up

- **Dependabot auto-merge (Medium):** patch and minor PRs merged to `main`, which deploys, with no cooldown and no filter. Fixed: 7-day cooldown on every ecosystem, grouped PRs limited to minor and patch, and auto-merge only for npm and Maven dev/indirect patch and minor, and production patch. Actions and Docker never auto-merge. Untested until it runs on GitHub.
- **Actions pinned to tags (Medium):** every action used a movable tag. Fixed: all `uses:` are pinned to a commit SHA.
- **Docker base images unwatched, Node 20 image (Low):** Fixed: Dependabot watches the Dockerfiles and `docker-compose.yml`; `frontend/Dockerfile` is on `node:22-alpine`.
- **Release workflow permissions (Low):** `contents: write` and `packages: write` applied to every job. Fixed: read-only default, write only where needed. `summary.yml` no longer checks out the repo.
- **Owner (settings, not in the repo):** make Kafka, Baseline and CodeQL required checks, and set the default workflow token to read-only.
- **Admin inbox `mailto:` injection:** a sender address like `a?bcc=x@evil.example` became a link that added a Bcc or prefilled body. `apps/admin/src/lib/mailto.ts` now links only strict addresses (percent-encoded) and shows anything else as plain text.
- **Forced admin sign-out:** any page could link to `/admin/api/session/expired` and clear the owner's cookie. The route now clears it only when `Sec-Fetch-Site` is `same-origin`, `none` or absent; a cross-site request is redirected to the login page with the cookie untouched.
- **`X-XSS-Protection: 1; mode=block`:** deprecated and a side-channel risk in old browsers. `frontend/vercel.json` now sends `0`, with a test. `apps/admin` and `apps/kafka` never set the header.
- **Contact form email pattern (frontend SMTP path):** accepted `?`, `&`, `=`, `#`, `%` and double quotes. `frontend/src/lib/contact.ts` now rejects them with the existing "Invalid email format." error. The backend validator is tracked separately.
- **Database: `anon` and `authenticated` held ALL privileges on every `public` table** (Supabase's default grants), so row level security was the only barrier, including for `messages`. Fixed in `supabase/migrations/2026-12-05_revoke_api_roles.sql` and `init.sql`: revoke on tables, sequences and routines, and no default grants for new objects. Applied to the live database on 2026-12-05: table grants went from 112 to 0 and neither role can execute a function in `public`; the default privileges of `supabase_admin` are unchanged, because `postgres` is not a member of that role. It also revokes `EXECUTE` on routines in `public` from `PUBLIC` (PostgreSQL's default grant, which `anon` and `authenticated` inherit); a function added later needs its own `REVOKE EXECUTE ... FROM PUBLIC`, and `PostgresPersistenceTest` checks it. Not covered: the `kafka_demo` schema, and default privileges of `supabase_admin` when the migration is not run as a member of that role.
- **Database: unused `uuid-ossp` extension created by `init.sql`.** Nothing calls `uuid_generate_*`, so the `CREATE EXTENSION` was removed from `init.sql` and the Flyway baseline. Supabase's own copy in the `extensions` schema is left alone.
- **Test profile in the JAR:** `application-test.yml` (sample JWT secret and admin hash) sat in `src/main/resources`, so it shipped in the production JAR. Moved to `src/test/resources`; `TestProfileNotPackagedTest` guards it. The `test` profile is only used by tests and by CI's `SPRING_PROFILES_ACTIVE: test` on `mvn verify`; no Dockerfile, Makefile or deploy path uses it.
- **Forgeable limiter key (#2, #3):** both limiters used the first `X-Forwarded-For` entry, which a direct caller picks, so every request could get a fresh key. Now one shared `ClientAddressResolver` uses, in order: `X-Real-IP` (`CLIENT_ADDRESS_HEADER`) when it holds exactly one valid IP; else the right-most `X-Forwarded-For` entry (`TRUSTED_PROXY_HOPS`, default 1); else the socket address. Values must be IP literals of at most 45 characters. **Not verified:** that Railway's edge overwrites `X-Real-IP`, and how it fills `X-Forwarded-For` (reports conflict, and an extra Railway hop would make the right-most entry shared by all clients); check with a request log before relying on the limits. Requests relayed by the frontend are keyed on the Vercel egress address, not the visitor.
- **Unbounded limiter maps:** the contact limiter tracks at most 10,000 addresses and the login limiter 10,000 clients; when full after sweeping, new keys are refused and one WARN is logged without the key.
- **Contact flood from many addresses:** added an overall cap, `CONTACT_RATE_LIMIT_GLOBAL_MAX` (default 30 accepted per window).
- **Login limiter race (#2):** `isBlocked` ran before bcrypt and `recordFailure` after, so a parallel burst all passed the check. `LoginRateLimiter.tryReserve` now checks and counts in one step before the password is verified; a correct password releases its slot. `AdminLoginConcurrencyTest` fires 50 parallel attempts and sees at most the cap (5) reach `matches`.
- **`validate-email` had no limit:** an unauthenticated DNS lookup per request. Now limited to 30 a minute per client (`VALIDATE_EMAIL_RATE_LIMIT_MAX`, 429 beyond that), and at most 8 lookups run at once (`EMAIL_VALIDATION_MAX_CONCURRENT_LOOKUPS`); when all are busy the MX check is skipped and the endpoint gives its usual fail-open answer. The same bound applies to the MX check on `POST /api/contact`, which is already rate-limited. The 3 s lookup timeout is unchanged.
- **No request-body limit on the API (#10):** a 15 MB JSON body was fully parsed before validation. `RequestSizeLimitFilter` (before Spring Security) returns 413 in the API's JSON shape for a declared length over `MAX_REQUEST_BODY_BYTES` (default 98,304 = 96 KiB) and counts bytes as they are read, which also stops chunked bodies. 96 KiB admits the largest valid suggestion (50 items of 255 characters, all written as `\uXXXX`, is about 80 KB; `RequestSizeLimitIntegrationTest` computes it). `LoginRequest` now has `@Size` limits (100 and 256).
- **Default-open routes:** `SecurityConfig` ended in `anyRequest().permitAll()`, so any new controller was public until someone remembered a matcher. It now ends in `denyAll()` with every public route listed (public reads and HEAD, `POST /api/contact`, `POST /api/admin/auth/login`, `/actuator/health` and `/info`, `/error`, springdoc, OPTIONS). `SecurityRoutesTest` enumerates the request mappings and fails on any that is neither under `/api/admin/` nor in its allowlist. Behaviour change: an unknown path or wrong method now answers 403 to anonymous callers (it was 404 or 405, a Spring 404 body still shows behind a token); `/actuator` itself (the link index) is now 403.
