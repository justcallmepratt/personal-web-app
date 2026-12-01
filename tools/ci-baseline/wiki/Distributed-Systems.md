# Distributed systems

Any app that calls a database, an API or a model over a network is a distributed system.

> "A distributed system is one in which the failure of a computer you didn't even know
> existed can render your own computer unusable." Leslie Lamport, 1987.

> "Everything fails, all the time." Werner Vogels, CTO of Amazon.

## Rules

1. **Every network call has a timeout.** Many clients default to waiting forever.
2. **Retry only idempotent operations,** with exponential backoff, jitter, a cap and a
   total budget.
3. **Make writes idempotent:** an idempotency key, an upsert, or a dedupe table. Assume
   at-least-once delivery.
4. **Anything that must happen once takes a lock** or runs as a single one-off process.
5. **Don't trust clocks across machines.** Use UTC, `timestamptz`, and ordering from the database.
6. **Protect yourself from slow dependencies:** circuit breakers, bulkheads and load shedding.
7. **Know your numbers:** what a call costs in latency, and what happens when it doesn't come back.

## The fallacies of distributed computing

L. Peter Deutsch and others at Sun Microsystems (1994, with the eighth added by James
Gosling) listed what newcomers assume:
1. The network is reliable.
2. Latency is zero.
3. Bandwidth is infinite.
4. The network is secure.
5. Topology doesn't change.
6. There is one administrator.
7. Transport cost is zero.
8. The network is homogeneous.

Each item on the production-readiness checklist answers one of these.

## Timeouts, retries and backoff with jitter

Marc Brooker (AWS) showed that plain exponential backoff still makes clients retry in
synchronised waves, and that adding randomness ("jitter") spreads them out. His
"full jitter" variant picks a random wait between zero and the exponential cap
*(see the AWS Architecture Blog, 2015, and the Amazon Builders' Library)*.

```ts
// Retry an idempotent call with a per-try timeout, full jitter and a total budget.
async function withRetry<T>(
  call: (signal: AbortSignal) => Promise<T>,
  { tries = 4, baseMs = 100, capMs = 2_000, perTryMs = 3_000, budgetMs = 8_000,
    retryable = (e: unknown) => true } = {},
): Promise<T> {
  const deadline = Date.now() + budgetMs
  for (let attempt = 0; ; attempt++) {
    const remaining = deadline - Date.now()
    try {
      return await call(AbortSignal.timeout(Math.min(perTryMs, remaining)))
    } catch (error) {
      const last = attempt + 1 >= tries || !retryable(error)
      const wait = Math.random() * Math.min(capMs, baseMs * 2 ** attempt)   // full jitter
      if (last || Date.now() + wait >= deadline) throw error
      await new Promise((r) => setTimeout(r, wait))
    }
  }
}
```

- **Retry on:** connection errors, timeouts, 429, 502, 503 and 504. **Never retry:** 400,
  401, 403, 404 or 422, which fail the same way every time.
- **Honour `Retry-After`** when the server sends it.
- **Retry at one layer only.** Retries at three layers multiply into 4 × 4 × 4 = 64 calls
  against a struggling service.

## Idempotency

Pat Helland's *Life beyond Distributed Transactions* (2007) argues that at scale,
messages are retried, so every handler must tolerate seeing the same message twice.

```ts
// POST /orders with an Idempotency-Key header: the second identical request returns the first result.
app.post('/orders', async (req, res) => {
  const key = req.header('Idempotency-Key')
  if (!key) return res.status(400).json({ error: 'Idempotency-Key required' })
  const order = await db.tx(async (t) => {
    const existing = await t.oneOrNone('SELECT response FROM idempotency WHERE key = $1', [key])
    if (existing) return existing.response
    const created = await createOrder(t, req.body)
    await t.none('INSERT INTO idempotency (key, response) VALUES ($1, $2)', [key, created])
    return created
  })
  res.status(201).json(order)
})
```

## Run once: locks

A scheduled job on two replicas runs twice. Take a database lock:

```sql
-- Postgres: only one session holds this lock; others skip the run.
SELECT pg_try_advisory_lock(hashtext('weekly-market-research'));   -- true = you run it
-- ... do the work ...
SELECT pg_advisory_unlock(hashtext('weekly-market-research'));
```

In Spring, ShedLock does this with an annotation. Or run the job as its own scheduled
one-off process, such as a platform cron or a Kubernetes CronJob, so only one copy exists.

## Stability patterns: Michael Nygard, *Release It!*

| Pattern | What it does |
|---|---|
| **Timeouts** | Stop waiting. The first pattern, and the most often missing |
| **Circuit breaker** | After repeated failures, fail fast for a while instead of piling on |
| **Bulkheads** | Separate pools per dependency, so one slow service can't take every thread |
| **Steady state** | Everything that grows is purged: logs, caches, tables, maps |
| **Fail fast** | Check preconditions (config, dependencies) before taking work |
| **Shed load / back pressure** | Refuse work you can't finish, early and cheaply (429, 503) |

"Steady state" is the one this repository missed: the in-memory rate-limit maps grew
until restart (SECURITY_REVIEW).

## Time and order

- **Clocks drift and jump.** Never compare timestamps from two machines to decide order.
  Use a database sequence, a version column or a log offset.
- **Store instants:** `timestamptz` and `Instant`, in UTC. Convert at the edges.
- **Leases and TTLs** need a safety margin for clock skew.

## Consistency trade-offs

- **CAP** (Eric Brewer): during a network partition, choose consistency or availability.
- **PACELC** (Daniel Abadi): even without a partition, choose between latency and consistency.
- In practice: know which data needs strong consistency (money, inventory, auth) and which
  can be eventually consistent (counters, feeds, caches). Design each accordingly.

## Latency, roughly

Jeff Dean's "numbers every programmer should know", as orders of magnitude *(approximate)*:

| Operation | Time |
|---|---|
| Main memory reference | ~100 ns |
| Round trip within a datacentre | ~0.5 ms |
| SSD random read | ~0.1 ms |
| Round trip across a continent | ~50–150 ms |
| A large-model API call | ~1–30 s |

A loop that makes one network call per item is a latency bug. Batch it.

## Further reading

- Martin Kleppmann, *Designing Data-Intensive Applications*.
- The Amazon Builders' Library.
- Google, *Site Reliability Engineering*.
- Nygard, *Release It!*

See [Sources](Sources.md).
