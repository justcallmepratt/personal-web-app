# Reliability and operations

> "Hope is not a strategy." Traditional SRE saying, used as the motto of Google's *Site
> Reliability Engineering* book.

## Rules

1. **Define reliability from the user's side:** an SLO on the thing users notice
   (availability, latency) for the main journey.
2. **Spend the error budget deliberately.** Within budget, ship. Out of budget, stabilise.
3. **Alert on symptoms, not causes:** "users see errors", not "CPU is at 80%".
4. **Every incident gets a blameless postmortem,** and its action items get done.
5. **Observability is designed in:** structured logs, metrics and traces, with a request ID
   that crosses services.
6. **Runbooks for every alert:** what it means and the first three things to check.

## SLIs, SLOs and error budgets: Google SRE

- **SLI:** a measured indicator, for example the share of requests answered successfully
  within 300 ms.
- **SLO:** the target for the SLI over a window, for example 99.5% over 28 days.
- **Error budget:** 100% minus the SLO. At 99.5%, about 3.4 hours of "bad" per 28 days.
  - While the budget lasts, releases go out normally.
  - When it runs out, the team works on reliability until it recovers.

The budget turns "is it reliable enough?" from an argument into a number.

## What to measure

| Method | Signals | Use for |
|---|---|---|
| **Four golden signals** (Google SRE) | Latency, traffic, errors, saturation | Any service |
| **RED** (Tom Wilkie) | Rate, errors, duration | Request-driven services |
| **USE** (Brendan Gregg) | Utilisation, saturation, errors | Resources: CPU, pools, queues, disks |

## Observability: Charity Majors and others

Monitoring answers the questions you predicted. Observability lets you ask new ones of a
running system *(paraphrase)*. In practice:
- **Wide, structured events:** one event per request with many fields (user, route, status,
  duration, dependency timings, feature flags, build version).
- **A request ID** generated at the edge and passed in a header to every service and log line.
- **Traces** (OpenTelemetry) for where time goes across services.
- **High-cardinality fields are fine,** and they're where answers usually are (user ID, order ID).

## Health checks

| Endpoint | Answers | The platform uses it to |
|---|---|---|
| Liveness | Is the process alive? Keep it cheap, with no dependencies | Restart a stuck process |
| Readiness | Can it serve? Checks the dependencies it needs | Route traffic only to ready instances |

Don't let an optional dependency fail readiness. This repository turns off the mail health
check, so an unconfigured SMTP server can't mark the API down.

## Postmortems

Blameless means asking how the system allowed the mistake, not who made it. A useful
postmortem has:
- a timeline
- the impact in user terms
- contributing factors (plural)
- what went well
- action items, each with an owner and a date

Publish it where the team reads it.

## Graceful degradation

Decide in advance what the product does when a dependency is down. In this repository, a
contact message is saved even when email fails, and the frontend falls back to direct SMTP
when the API is unreachable.

## On-call hygiene

- Every page is actionable and urgent. Anything else is a ticket.
- Few pages per shift. Too many alerts and people start ignoring them.
- Review alerts after each incident: delete the noisy ones, add the ones that were missing.
