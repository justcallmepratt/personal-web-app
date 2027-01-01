# Upgrade plan, 2027-01

Quarterly check run on **2027-01-01**. Report only: nothing was upgraded. Policy: LTS where one exists; libraries without LTS get a new major only after about 3 months and some patch releases, otherwise "watch, not yet". Patch and minor drift is left to Dependabot.

## Top priority: Node 22 leaves support on 2027-04-30

Node 22 ("Jod") is in Maintenance LTS and reaches end of life in under 4 months. We run it in CI (`ci.yml`, six jobs), `frontend/Dockerfile` (`node:22-alpine`, two stages) and `tools/jobsync-importer` (`engines: >=22`). The current Active LTS is **Node 26 ("Lithium")**, which became LTS on 2026-10-28. Under the owner policy it is the target. Node 24 is already in Maintenance, so it is not a stop on the way.

Nothing else we run is out of support today, but there is one open high-severity advisory (next section).

## Open security alerts (Dependabot, checked 2027-01-01)

These outrank everything below because they are advisories, not schedule.
- **High: `io.jsonwebtoken:jjwt-impl` (backend).** Memory exhaustion through unbounded JWE decompression. GitHub lists **no patched version**, and 0.13.0 is the latest release, so there is no upgrade to take. Check whether the backend ever parses encrypted (JWE) tokens. If it only verifies signed JWTs, the exposure is likely small, but confirm in code and record it in `docs/SECURITY_REVIEW.md`. Otherwise cap token size at the edge. Watch the [jjwt releases](https://github.com/jwtk/jjwt/releases) for a fix. Effort: S.
- **Medium and low: `minimatch` (frontend, admin, kafka lockfiles).** Fixed in 11.0.25 (CPU use while compiling patterns, and two cache-key issues). It is a transitive build and lint dependency, not shipped to users. Dependabot security updates are exempt from the wait, so expect a PR, or refresh the lockfiles. Effort: S.

## Outstanding major upgrades

"Eligible" means the new major is at least about 3 months old, per policy.

| Package | Where | Current | Latest | Recommended target | Status |
|---|---|---|---|---|---|
| Node.js runtime | CI, frontend Docker, importer | 22 | 26 (LTS) | **26** | Do now (EOL 2027-04-30) |
| eslint | frontend, admin, kafka | 9.x | 10.17.0 (Feb 2026) | 10 | Eligible. `eslint-config-next` 16.5.3 accepts `>=9`. |
| typescript | frontend | ^5.9.3 | 7.1.2 | **6.0.x** first | 7 blocked, see plan 4 |
| typescript | admin, kafka | ^6 | 7.1.2 (7.0 Jul 2026) | stay on 6 | `eslint-config-next` 16.5.3 requires `<6.1.0` |
| framer-motion | frontend | ^14.14 | 15.1.0 (Dec 4 2026) | stay on 14 | Watch, not yet (4 weeks old) |
| nodemailer | frontend | ^10.6.3 | 11.4.1 (Dec 22 2026) | stay on 10 | Watch, not yet (10 days old) |
| @testing-library/jest-dom | frontend, admin, kafka | ^7.0.1 | 8.0.0 (Nov 19 2026) | stay on 7 | Watch, not yet (6 weeks, one release) |
| react, react-dom | Athlink demo | ^18.3.1 | 19.3.1 | 19 | Eligible (out since Dec 2024) |
| vite | Athlink demo | 6.3.5 (pinned) | 8.4.6 (Mar 2026) | 8 | Eligible. Needs Node `^20.19 \|\| >=22.12`. |
| @vitejs/plugin-react-swc | Athlink demo | ^3.10.2 | 4.3.3 | 4 | Eligible. Move with vite. |
| recharts | Athlink demo | ^2.15.2 | 3.11.3 | 3 | Eligible (Jun 2025) |
| react-resizable-panels | Athlink demo | ^2.1.7 | 4.28.2 | 4 | Eligible (Dec 2025) |
| react-day-picker | Athlink demo | ^8.10.1 | 10.0.3 (May 2026) | 10 | Eligible. Skips v9. |
| lucide-react | Athlink demo | ^0.487.0 | 1.98.0 (Mar 2026) | 1 | Eligible. Icon renames possible. |
| @types/node | Athlink demo | ^20.10 | 26.6.12 | match runtime (26) | Node 20 is already EOL |

No major is outstanding in `backend/` (Spring Boot 4.2.1, jjwt 0.13.0 and JaCoCo 0.8.16 are the latest) or in `tools/jobsync-importer/` (no dependencies). Next.js 16.4.6, React 19.3.1, Tailwind 4.3.5, Vite 8 and Vitest 5 in the three Next apps are on the newest major.

Limits of this check: `./mvnw versions:display-*` could not run because the sandbox blocks the Maven wrapper download, so backend versions were read from Maven Central metadata for the declared dependencies only. Boot-managed libraries move with Spring Boot.

## Open Dependabot PRs (personal-web-app)

All five are minor/patch and none is a major, so none conflicts with the LTS policy. The Dependabot config keeps majors in their own PRs and auto-merge never takes them, so no major is waiting.

| PR | Change | Fits policy |
|---|---|---|
| #202 | springdoc-openapi 3.2.1 to 3.3.0 | Yes (minor) |
| #203 | GitHub Actions group (codeql-action 4.39.5 to 4.39.7, action-gh-release 3.0.5 to 3.1.0) | Yes |
| #205, #206, #207 | Next 16.4.6 to 16.5.1 plus minor/patch in frontend, admin, kafka | Yes (same Next line) |
| #208 | supabase/postgres 17.12.0.005 to .012 | Yes (patch) |

**Athllinkmvp-DEMO has no `.github/` directory, so no `dependabot.yml`.** Recommend adding one for `npm` (weekly, same cooldown as this repo) and `github-actions`. It also has no CI. This was not done here because the repo is read-only for this job.

## Runtime support

Dates from the [Node.js release schedule](https://github.com/nodejs/Release/blob/main/schedule.json) and [endoflife.date](https://endoflife.date) product data (mirrors Spring, Vercel and vendor pages). endoflife.date and nextjs.org were not reachable from the sandbox, so its GitHub source files were read instead.

| Runtime | We use | Status | End of support | Within 12 months? |
|---|---|---|---|---|
| Node.js 22 | CI, Docker, importer | Maintenance LTS | **2027-04-30** | **Yes, top priority** |
| Node.js 24 | not used | Maintenance LTS | 2028-04-30 | No |
| Node.js 26 | not used | **Active LTS** (from 2026-10-28) | 2029-04-30 | No |
| Java 21 (Corretto; CI uses Temurin) | backend | LTS | Corretto 2030-10-31, Temurin 2031-09-30 | No |
| Java 25 | not used | LTS | Corretto 2032-10-31, Temurin 2033-09-30 | No |
| Spring Boot 4.2 | backend | Supported | **2027-12-31** (OSS) | Borderline, exactly 12 months |
| Spring Framework 7.1 (via Boot) | backend | Supported | 2027-12-31 | Borderline |
| Next.js 16 | all three apps | Supported | 2027-10-22 | **Yes** (plan a move to 17 in late 2027) |
| React 19 | all three apps | No EOL announced | n/a | No |

Note: Spring Boot 4.0 ended on 2026-12-31, yesterday. We are on 4.2, so it does not affect us.

## Ranked plan

### 1. Node 22 to Node 26 (Effort: M)
Urgency: end of life 2027-04-30. Files: `.github/workflows/ci.yml` (six `node-version: '22'`), `frontend/Dockerfile` (two `FROM node:22-alpine`), `tools/*/package.json` engines, Vercel project Node setting for the three apps, and the Dockerfile Dependabot entries.
- Before starting, confirm Vercel and the `node:26-alpine` image support 26. It has been LTS for about 2 months. If either does not, fall back to Node 24 as a temporary stop (it is in Maintenance, so it buys only until 2028-04) and note the exception here.
- Likely breakage: removed deprecated APIs, native-module rebuilds and changed defaults. I did not read the 24 and 26 changelogs line by line, so check them before starting: [Node 24](https://nodejs.org/en/blog/release/v24.0.0) and the [Node 26 notes](https://nodejs.org/en/blog).
- `@types/node` is already `^26` in all three Next apps, so types are ahead of the runtime; expect a few type-only surprises to disappear.
- The importer and job-scout tests (`npm test`) give a quick signal.
- One small PR per area, per AGENTS.md. CI first, then Docker, then Vercel.

### 2. Spring Boot 4.2 to 4.3 when it ships (Effort: S, schedule by Q3 2027)
4.2 support ends 2027-12-31. Boot ships minors every six months, so 4.3 should appear around mid-2027 (estimate from the release cadence, not an announcement). Stay on 4.2.x patches until then and apply 4.3 after its first patch releases, per the 3-month rule. Guide: [Spring Boot 4.x release notes and migration](https://github.com/spring-projects/spring-boot/wiki). Add a calendar reminder for 2027-07.

### 3. ESLint 9 to 10 (Effort: S, all three Next apps)
Eligible and compatible with `eslint-config-next` 16.5.3 (`eslint >=9`). Expect flat-config-only behaviour (already used via `eslint.config.mjs`), removed legacy rule APIs in third-party plugins, and a higher Node floor (`^20.19 || ^22.13 || >=24`, satisfied by Node 22.13+). Guide: [ESLint v10 migration](https://eslint.org/docs/latest/use/migrate-to-10.0.0). Land it after the Node move or together with it, and do one app first.

### 4. TypeScript: frontend 5.9 to 6.0 (Effort: S), then 7 (blocked)
Frontend is a major behind admin and kafka, which are already on 6. Bring it to 6.0.x to match. TypeScript 7 is eligible by age (July 2026) but `eslint-config-next` 16.5.3 declares `typescript <6.1.0`, so moving now would break `pnpm lint`. Wait for a Next release that lifts that range. Guide: [TypeScript 6.0 release notes](https://devblogs.microsoft.com/typescript/).

### 5. Athlink demo catch-up (Effort: M-L, separate repo, nice-to-have)
It is a public demo on React 18 and Vite 6.3.5, with no CI or Dependabot. Suggested order, each its own PR:
1. Add `.github/dependabot.yml` and a minimal build workflow (S).
2. Vite 6 to 8 plus plugin-react-swc 4 (S-M). Needs Node `^20.19 || >=22.12`: set `engines` and the Vercel Node version first. Guide: [Vite migration](https://vite.dev/guide/migration).
3. React 18 to 19 (M). Removed legacy APIs (`propTypes`, `defaultProps` on function components, string refs, `ReactDOM.render`), and `ref` now works as a prop. Many Radix packages need current minors for React 19. Guide: [React 19 upgrade guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide).
4. recharts 3 (M), react-resizable-panels 4 (S-M), react-day-picker 10 (M, v9 and v10 API changes), lucide-react 1 (S, icon renames). Guides: [recharts 3.0 migration](https://github.com/recharts/recharts/wiki/3.0-migration-guide), [react-day-picker upgrading](https://daypicker.dev/upgrading), [lucide releases](https://github.com/lucide-icons/lucide/releases).
5. `@types/node` to match the runtime.
Nothing here is urgent; it has no server-side exposure.

### 6. Watch list, revisit next quarter
- framer-motion 15 (4 weeks old), nodemailer 11 (10 days), jest-dom 8 (one release). Re-check after about 2027-03, which is the 3-month mark for all three.
- Java 21 to 25: optional. Boot 4.2 supports 25, and 21 is supported into 2030, so do it only with a reason (new language features or a base-image refresh).
- Next.js 17: expected around Oct 2027 if the yearly cadence holds. Next 16 support ends 2027-10-22 per endoflife.date.
- Mismatch to tidy: CI builds on Temurin 21 but the production image runs Corretto 21. Both are fine under policy, but pick one for parity.

## Sources
- Node.js: https://github.com/nodejs/Release/blob/main/schedule.json and https://nodejs.org/en/about/previous-releases
- Spring Boot: https://github.com/spring-projects/spring-boot/wiki/Supported-Versions
- endoflife.date data for Spring Boot, Spring Framework, Next.js, React, Corretto, Temurin: https://github.com/endoflife-date/endoflife.date/tree/master/products
- Package versions and release dates: npm registry (`npm view`) and Maven Central metadata, read on 2027-01-01.
