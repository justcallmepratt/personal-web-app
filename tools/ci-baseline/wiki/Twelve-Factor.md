# Twelve-Factor

*The Twelve-Factor App* (Adam Wiggins and colleagues at Heroku, 2011) describes apps that
deploy cleanly to modern platforms and scale by adding processes. Each factor below has
the rule, what violating it looks like, and how the baseline checks it.

| # | Factor | Rule | Violation looks like | Baseline |
|---|---|---|---|---|
| I | Codebase | One codebase, many deploys | Copies of the app per customer | Review |
| II | Dependencies | Declare and isolate all of them | `npm install` without a lockfile; relying on a system `curl` | `check`: `no-lockfile` |
| III | Config | Store it in the environment | `password: ${DB_PASSWORD:-password}`; a real host as a code default | `check`: `compose-secret-default`, `example-env-secret`, `env-not-ignored`, `public-secret` |
| IV | Backing services | Treat them as attached resources | Code that assumes "the" database on localhost | Review |
| V | Build, release, run | Separate the stages strictly | Rebuilding per environment; editing code on the server | Build once, deploy by digest |
| VI | Processes | Stateless, share nothing | Sessions or rate limits in process memory | Review, PR template |
| VII | Port binding | Export services by port | Needing an external web server injected at runtime | Review |
| VIII | Concurrency | Scale out with the process model | A cron job that runs twice when you add a replica | Review, `PRODUCTION_READINESS.md` |
| IX | Disposability | Fast start, graceful stop | Shell-form `CMD`, so SIGTERM never arrives; no shutdown hook | `check`: `docker-shell-form` |
| X | Dev/prod parity | Keep environments alike | H2 in tests, Postgres in production; an unpinned `:latest` | Testcontainers; `check`: `docker-unpinned-base` |
| XI | Logs | Treat them as event streams | Writing `app.log` files inside the container | Review |
| XII | Admin processes | Run them as one-off processes | Pasting migration SQL into a console | `make migrate` in the pipeline |

## Examples

**III, config.** A required secret fails loudly, with no fallback:
```yaml
# docker-compose.yml
environment:
  DB_PASSWORD: ${DB_PASSWORD:?set DB_PASSWORD in .env}   # not ${DB_PASSWORD:-password}
```
```ts
// Read config once at startup and fail fast.
const required = (name: string) => {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is required`)
  return value
}
export const config = {
  databaseUrl: required('DATABASE_URL'),
  port: Number(process.env.PORT ?? 8080),
  llmModel: required('LLM_MODEL'),
}
```

**VI, processes.** A limiter that works with any number of instances keeps its count in
the shared store:
```sql
-- One row per key per window; any instance can increment it.
INSERT INTO rate_limit (key, window_start, hits)
VALUES ($1, date_trunc('hour', now()), 1)
ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limit.hits + 1
RETURNING hits;
```

**IX, disposability.** The JSON form makes the app PID 1, so it receives SIGTERM:
```dockerfile
ENTRYPOINT ["java", "-jar", "app.jar"]   # not: ENTRYPOINT java -jar app.jar
```
Then handle the signal: stop accepting work, finish in-flight requests, close pools.
In Spring that's `server.shutdown: graceful`. In Node, close the server on `SIGTERM`.

**XI, logs.** One JSON object per line to stdout. The platform collects it:
```json
{"ts":"2026-12-01T22:04:00Z","level":"info","msg":"order created","order_id":"o_123","request_id":"r_9f2"}
```

## Beyond the twelve

Kevin Hoffman's *Beyond the Twelve-Factor App* (O'Reilly, 2016) adds three factors:
API first, telemetry, and authentication and authorization *(verify the exact list)*. The
baseline covers them in [APIs](APIs-and-Compatibility.md), [Reliability](Reliability-and-Operations.md)
and [Security](Security.md).

## Lessons from this repository

[Lessons](Lessons-From-This-Repo.md) has the details. In short:
- **III:** the compose file fell back to the password `password`.
- **III:** placeholder secrets in `.env.example`.
- **III:** a real database host as a code default.
- **VI:** rate limits in memory.
- **VIII:** a weekly job with no lock.
- **XII:** migrations pasted by hand.
