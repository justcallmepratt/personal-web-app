# Night City Dev

Personal portfolio: Next.js micro-frontends on Vercel in front of a Spring Boot API on Railway

[![CI](https://github.com/justcallmepratt/personal-web-app/actions/workflows/ci.yml/badge.svg)](https://github.com/justcallmepratt/personal-web-app/actions/workflows/ci.yml)

**Live demo:** <https://justcallmepratt.dev>

![The home page, rendered locally from this repository](docs/images/home.jpg)

*The home page, from `pnpm dev` in `frontend/` with no backend (content from `frontend/src/content/index.ts`).*

## Contents

- [What and why](#what-and-why)
- [Quick start](#quick-start)
- [Architecture](#architecture)
- [Key decisions](#key-decisions)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Testing and quality](#testing-and-quality)
- [Performance](#performance)
- [Data sources and terms](#data-sources-and-terms)
- [Where to look](#where-to-look)
- [Limitations, what I learned, what's next](#limitations-what-i-learned-whats-next)
- [Licence](#licence)

## What and why

The personal portfolio of Pratham Sachan, a backend developer, in a **CP2077 Neo
Militarism** visual style (unofficial fan styling; see `/credits` on the site). It is
also a working example of the stack the owner uses: a public site, an owner inbox, and a
small API with a real database behind them.

**Status:** live in production and maintained. Nothing in the repository is marked
experimental, but several parts are not switched on; each is named below.

The repository holds three Next.js apps and a Spring Boot API:

| Part | Path | State |
|---|---|---|
| Public site | `frontend/` | Live on Vercel at <https://justcallmepratt.dev>. Home, projects (with an "In the works" list), experience, skills, certifications, research, resume (page and generated PDF), contact and credits pages, and a GitHub activity section. |
| REST API | `backend/` | Deployed on Railway and used by the production site for profile, projects and experience (the database holds the real content). Contact messages relayed to it are stored; email needs mail variables on Railway. See [Outstanding work](docs/DEPLOYMENT.md#outstanding-work). |
| Admin app | `apps/admin/` | Sign-in and contact-message inbox, deployed as the Vercel project `admin` and served at `/admin` through the microfrontends group. Sign-in waits on an admin password reset (failed sign-ins limited to 5 per client and 30 overall per 15 minutes). See [Turn on admin](docs/DEPLOYMENT.md#turn-on-admin). |
| Kafka demo page | `apps/kafka/` | A copy of the demo built as a micro-frontend, kept for later; not deployed and not planned. The demo runs from `frontend/` at `/projects/kafka`, and `/kafka` redirects there. |

In production `frontend` reads the API on the server (`BACKEND_URL`) and falls back to
`frontend/src/content/index.ts` if it is unavailable. Certifications, the "In the works"
list, education and research come only from that file. The research papers' PDFs are
static files in `frontend/public/research/`. Previews and local runs use the file alone.

Two projects on the site are not in this repository:

- **Kafka demo** at <https://justcallmepratt.dev/projects/kafka>: a visitor sends a
  record, it goes through a real broker and a Spring Boot consumer on Railway, is stored
  in Supabase, and shows up on the page. The service is the separate repo
  [Kafka-Producer-Consumer-Demo](https://github.com/justcallmepratt/Kafka-Producer-Consumer-Demo);
  this repo holds the page and the relay routes.
- **Athlink** recruiting prototype: its own repo,
  [Athllinkmvp-DEMO](https://github.com/justcallmepratt/Athllinkmvp-DEMO), deployed as a
  separate Vercel project at <https://athllinkmvp-demo.vercel.app/> with sample data only.
  It is not a micro-frontend; see [Athlink demo](docs/DEPLOYMENT.md#athlink-demo).

The Ledger + Payments Core demo is likewise hosted from its own repository; the project
card links to it.

## Quick start

The public site needs no backend, database or credentials. You need Node 22 and pnpm 9
(see [Run it locally](#run-it-locally)).

```bash
git clone https://github.com/justcallmepratt/personal-web-app.git
cd personal-web-app/frontend
pnpm install --frozen-lockfile
pnpm dev
```

Expected output: `pnpm dev` prints `Ready` and `Local: http://localhost:3000`. In a
second terminal:

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/   # 200
```

Open <http://localhost:3000> to see the home page shown above.

## Architecture

```mermaid
flowchart LR
  browser[Browser] --> vercel
  subgraph vercel["Vercel: justcallmepratt.dev"]
    fe["frontend (frontend/): public site, API routes"]
    admin["admin (apps/admin): /admin"]
  end
  fe -->|"BACKEND_URL, server-side"| api["Railway: personal-web-app-api (backend/)"]
  admin -->|"BACKEND_URL, server-side"| api
  api --> db[("Supabase Postgres: real profile, projects, experience, messages")]
  fe -.->|"if API is down or unset"| seed[("Seeded: frontend/src/content/index.ts")]
  fe -->|"KAFKA_DEMO_URL, server-side"| kafka["Railway: kafka-demo-api (separate repo)"]
  kafka --> broker[("Real Kafka broker; records typed by visitors")]
  fe --> github["GitHub public API: activity section"]
  fe -.->|"SMTP, only if mail variables are set"| smtp["SMTP server (default smtp.gmail.com)"]
  api -.->|"SMTP, only if mail variables are set"| smtp
```

Solid lines are live in production. Dashed lines are fallbacks or switched-off paths.
`apps/kafka` is not drawn because it is not deployed. The Athlink and Ledger demos are
separate repositories and Vercel projects with sample or fictional data.

The browser only talks to Vercel: pages fetch content from the API on the server, and
the contact form posts to the site's own `/api/contact`, which relays to the API.

Deep dives: [docs/CODEBASE_STRUCTURE.md](docs/CODEBASE_STRUCTURE.md) (what is in each
app) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (hosting, configuration, schema). There
is no `docs/architecture.md`.

## Key decisions

No decision records exist in this repository (there is no `docs/decisions/`). These
decisions are documented where they were made:

- **The site survives an API outage by falling back to repo content.** Pages render from
  `frontend/src/content/index.ts` when the API is unreachable, slow or erroring. See
  [DEPLOYMENT.md, Where things stand](docs/DEPLOYMENT.md#where-things-stand).
- **Apps share one domain through Vercel microfrontends, with `frontend` as the default
  application.** `/admin` is served by a separate project. See
  [DEPLOYMENT.md, Microfrontends](docs/DEPLOYMENT.md#microfrontends-kafka-and-admin).
- **Vercel and Railway build from source on every push to `main`, instead of the
  baseline kit's build-once, promote-by-digest pipeline.** The trade-off is recorded in
  [CI_CD.md, The pipeline here](docs/CI_CD.md#the-pipeline-here) and the practices
  review (P9).

## Tech stack

Versions are from the manifests (`frontend/package.json`, `apps/*/package.json`,
`backend/pom.xml`) and the CI workflow.

| Choice | Version | Why |
|---|---|---|
| Java | 21 (LTS; Amazon Corretto in `backend/Dockerfile`) | Backend runtime |
| Spring Boot | 4.2.0 | API framework; Spring Data JPA with Hibernate for persistence |
| PostgreSQL on Supabase | 15 in local compose and tests | Managed database; the API connects through the session pooler |
| jjwt | 0.13.0 | Admin JWTs |
| springdoc-openapi | 3.2.1 | Swagger UI and OpenAPI spec |
| Next.js (App Router) | 16.4.6 | The three apps |
| React | 19.3.1 | UI |
| TypeScript | `^5.9.3` in `frontend`, `^6` in `apps/*` | Type checking |
| Tailwind CSS | `^4.3.5` in `frontend`, `^4` in `apps/*` | Styling |
| Framer Motion | `^14.14.0` | Animation in `frontend` |
| Node.js | 22 (LTS; CI and `frontend/Dockerfile`) | Build and tests |
| pnpm | 9.15.4 (`packageManager`) | Package manager for the Next.js apps |
| Vitest + React Testing Library | Vitest `^5.1.2` | Frontend tests |
| JUnit, Mockito, JaCoCo 0.8.16, Testcontainers | via Spring Boot | Backend tests and the coverage gate |
| Docker | multi-stage images | `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml` |
| Vercel, Railway | n/a | Frontend and admin hosting; API hosting |

## Run it locally

Prerequisites: Node 22 and pnpm 9 for the Next.js apps; JDK 21 and Maven for the API
(Docker for the PostgreSQL tests and for `docker compose`).

Configuration is in `.env.example` at the root and in `backend/.env.example`. Copy to
`.env` and fill in the blanks; secrets have no defaults and live only in Railway and
Vercel.

```bash
make help              # list every target
make verify            # every check CI runs (the backend part needs Docker)
make verify-frontend   # one area; also verify-admin, verify-kafka, verify-backend,
                       # verify-importer, verify-scout, verify-baseline
make smoke             # the deployed API answers its health check
```

There is no `make build`, `make migrate` or `make deploy`:

- **Build:** each `verify-*` target ends with the app's build; Docker images are built
  by `docker compose up --build` and by the `docker-build` workflow.
- **Deploy:** Vercel and Railway deploy on every push to `main`; CI does not deploy.
  See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/CI_CD.md](docs/CI_CD.md).
- **Migrate:** schema scripts are applied by hand. See
  [DEPLOYMENT.md, Schema and migrations](docs/DEPLOYMENT.md#schema-and-migrations) and
  [MIGRATIONS_PLAN.md](docs/MIGRATIONS_PLAN.md).

Run the other apps from their own directories: `apps/admin`
(`BACKEND_URL=http://localhost:8080 pnpm dev`, <http://localhost:3001/admin>) and
`apps/kafka` (`KAFKA_DEMO_URL=http://localhost:<port> pnpm dev`,
<http://localhost:3002/kafka>).

Full stack (Postgres + API + frontend reading from the API). Set `JWT_SECRET`,
`ADMIN_PASSWORD_HASH` and `SUPABASE_DB_PASSWORD` in `.env` first (see `.env.example`);
compose refuses to start without them rather than fall back to a known default:

```bash
docker compose up --build
```

Running the API outside Docker:

```bash
cp backend/.env.example backend/.env   # fill in SPRING_DATASOURCE_URL, SUPABASE_DB_PASSWORD, JWT_SECRET
cd backend && ./run-dev.sh             # Spring Boot on :8080
```

`run-dev.sh` sources `backend/.env` but does not set `SPRING_PROFILES_ACTIVE`, so the
application's default profile (`dev`, Supabase Postgres) applies. It also hard-codes an
x86_64 Corretto 21 path, which fails on Apple Silicon ("Bad CPU type in executable");
there, use an arm64 JDK 21 and run `./mvnw spring-boot:run` yourself, or use Docker.

## Testing and quality

The checks to run before a PR, and what each area runs, are in
[AGENTS.md, Checks](AGENTS.md#checks); `make verify` wraps them. In short:

- **Frontend, admin, Kafka app:** type check, lint, Vitest tests and a build.
  Coverage thresholds (95% lines, functions and statements, 90% branches) are set in
  `frontend/vitest.config.ts` and apply only to `pnpm test:coverage`; CI runs `pnpm test`.
- **Backend:** Mockito unit tests, `@WebMvcTest` slices and PostgreSQL tests with
  Testcontainers (they create the schema from `supabase/init.sql` and run Hibernate in
  `validate` mode). `mvn -B verify` fails below 95% instruction coverage. The PostgreSQL
  tests need Docker; without it they are skipped, and CI fails the build if they are
  skipped there. The `test` profile's H2 database cannot create the `JSONB` tables, so
  the real schema is covered only by the PostgreSQL tests.
- **Repository hygiene:** `node .ci-baseline/bin/ci-baseline.mjs check .` (config,
  Docker and CI files). CodeQL runs as its own workflow.
- **Required to merge:** Backend, Frontend and Admin. Branch protection settings are in
  [CI_CD.md](docs/CI_CD.md#branch-protection-repository-settings).
- There are no browser end-to-end tests (practices review P10).

Report security issues as described in [SECURITY.md](SECURITY.md), not in public issues.
Open findings are in [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md).

## Performance

No load tests or latency measurements have been run on this project, so there are no
targets or results to report.

## Data sources and terms

The site calls these external services. For limits and terms, see each provider's terms;
this repository does not restate them.

| Provider | Used for | Notes from this repository |
|---|---|---|
| GitHub public API | Home page activity section | One request an hour; an optional read-only token raises GitHub's per-IP limit ([DEPLOYMENT.md](docs/DEPLOYMENT.md)) |
| SMTP server (default `smtp.gmail.com`) | Contact email, only when mail variables are set | Configured by `MAIL_HOST` and `MAIL_PORT` |
| Adzuna search API | Weekly market research of job listings, admin only | Off by default; stores counts only, no listing text ([CODEBASE_STRUCTURE.md](docs/CODEBASE_STRUCTURE.md#market-research-weekly-suggestions-only)) |

This project is not affiliated with or endorsed by any of the providers above.

## Where to look

| Feature | Source |
|---|---|
| Public pages | `frontend/src/app/` |
| Content shown on the site (and the fallback) | `frontend/src/content/index.ts` |
| Content source, API fetch and fallback | `frontend/src/lib/api.ts` |
| Contact form and relay | `frontend/src/app/api/contact/`, `frontend/src/lib/contact.ts` |
| Kafka demo page and relay routes | `frontend/src/app/projects/kafka/`, `frontend/src/app/api/kafka/`, `frontend/src/lib/kafka.ts` |
| Generated resume PDF | `frontend/src/app/resume.pdf/route.ts`, `frontend/src/lib/pdf/` |
| Microfrontends routing | `frontend/microfrontends.json` |
| Admin sign-in and inbox | `apps/admin/` |
| API controllers, security and services | `backend/src/main/java/com/resume/` |
| Weekly market research | `backend/src/main/java/com/resume/market/` |
| Database schema and migrations | `supabase/init.sql`, `supabase/migrations/` |
| Local stack | `docker-compose.yml`, `.env.example` |
| Workflows | `.github/workflows/` |
| Importer and job scout | `tools/jobsync-importer/`, `tools/job-scout/` |

The full file-by-file layout is in [docs/CODEBASE_STRUCTURE.md](docs/CODEBASE_STRUCTURE.md);
the index of all documents and open review items is [docs/README.md](docs/README.md).
Also: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/RESUME_GUIDE.md](docs/RESUME_GUIDE.md)
and [docs/JOBSYNC_IMPORTER.md](docs/JOBSYNC_IMPORTER.md).

### API reference

No other document lists the endpoints, so the table stays here. It is served by the
Spring Boot backend. Interactive docs are at `/swagger-ui/index.html` on a running
instance; health is at `/actuator/health`.

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/profile` | public | Developer profile + skills |
| `GET` | `/api/projects` | public | All projects (`?featured=true` to filter) |
| `GET` | `/api/projects/{id}` | public | Single project |
| `GET` | `/api/experience` | public | Work history |
| `POST` | `/api/contact` | public | Send contact message |
| `GET` | `/api/contact/validate-email` | public | Check an email address |
| `POST` | `/api/admin/auth/login` | none | Returns JWT; 503 until `ADMIN_PASSWORD_HASH` is set; 429 after too many failures |
| `GET` | `/api/admin/messages` | JWT | Contact message inbox |
| `PATCH` | `/api/admin/messages/{id}/read` | JWT | Set read status (`?read=`, default true) |
| `GET`, `POST` | `/api/admin/suggestions` (and `/targets`, `/{id}`, `/{id}/accept`, `/{id}/reject`) | JWT | Content suggestions |
| `GET`, `POST` | `/api/admin/market-research/latest`, `/api/admin/market-research/run` | JWT | Weekly market research (off by default) |

The frontend also has its own `POST /api/contact` route handler, which relays to the API
when `BACKEND_URL` is set and otherwise sends mail itself. Two more route handlers relay
to the Kafka demo service when `KAFKA_DEMO_URL` is set (503 otherwise):
`POST /api/kafka/produce` (`sid`, optional `key`, `message`) and
`GET /api/kafka/messages?sid=...` (records stored for that browser session).

## Limitations, what I learned, what's next

- **Limitations:** admin sign-in is waiting on a password reset, and contact email is off
  until mail variables are set on Railway. The API has no custom domain yet. Schema
  changes are applied by hand; Flyway is added but off. Open items are tabled in
  [docs/README.md](docs/README.md#open-items).
- **Learned:** recorded in the planning archive below (the May 2026 build narrative).
- **Next:** [Outstanding work](docs/DEPLOYMENT.md#outstanding-work).

### Planning docs

Planning and history docs moved to Notion on 2026-11-24, under
[Night City Dev: Planning archive](https://app.notion.com/p/4225bf59b8cc810b8729ec796f9b2c73),
so they don't drift next to the code. They are kept as history and not updated; the last
repo versions are at commit
[`176f030`](https://github.com/justcallmepratt/personal-web-app/tree/176f030/docs).

| Was in the repo | Notion page |
|---|---|
| `docs/ROADMAP.md` | [Roadmap](https://app.notion.com/p/4225bf59b8cc81c2a80cd113cd9d99d8): phase status, the owner's decisions, security follow-ups |
| `docs/RESEARCH.md` | [Research notes](https://app.notion.com/p/4225bf59b8cc813c91bdcc6d5fca7af4): the findings behind the roadmap |
| `docs/HOW_IT_WAS_BUILT.md` | [How This Project Was Built](https://app.notion.com/p/4225bf59b8cc8147abb9f348eaa0eed0): the May 2026 build narrative |
| `docs/agents/ORCHESTRATOR.md` | [Agent Orchestrator](https://app.notion.com/p/4225bf59b8cc81048b5ed761aa03ceaf): the phase index and each phase's status |
| `docs/agents/phase-*.md` | Phase briefs [7 — Visual polish](https://app.notion.com/p/4225bf59b8cc81b2aad9fc179d0d7d36), [8 — Analytics](https://app.notion.com/p/4225bf59b8cc81e28b8bdfdac38e6587), [9 — Spotify player](https://app.notion.com/p/4225bf59b8cc81f785bcf5ef7a6ee370), [10 — Credits page](https://app.notion.com/p/4225bf59b8cc81e3a553ee5d7c7d7344), [11 — Job application tracker](https://app.notion.com/p/4225bf59b8cc8162a492c59a3c29992f), [12 — Market research engine](https://app.notion.com/p/4225bf59b8cc81bfaa5edb942251b2b5), [13 — Resume auto-updater](https://app.notion.com/p/4225bf59b8cc81d480b0f9be6c67241a), [14 — LinkedIn sync](https://app.notion.com/p/4225bf59b8cc81b8be94ff0ea1668971), [15 — GitHub benchmarking](https://app.notion.com/p/4225bf59b8cc81b8a91aeee2df0e38ab), [16 — Pro dev dashboard](https://app.notion.com/p/4225bf59b8cc81f7be8cd220a6a65984), [17 — Cloud production deploy](https://app.notion.com/p/4225bf59b8cc81a7b78bf1184b4afdef) |

## Licence

This repository has no `LICENSE` file, and GitHub shows no licence, so no licence is
granted for reuse of the code or content. Ask the owner before reusing any of it.
