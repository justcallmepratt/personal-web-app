# AI engineering

Two subjects: engineering **with** coding agents, and building products **on** models. The
kit's `docs/AI_ENGINEERING.md` is the per-project version of this page.

## Part 1: engineering with coding agents

### Rules

1. **Agents get the same rules and the same gates as people:** branches, small PRs,
   required checks, human merge.
2. **Write the rules down where agents read them:** `AGENTS.md`, imported by `CLAUDE.md`.
   Keep it short and factual.
3. **Least privilege:**
   - read-only by default
   - writes go to the working tree only
   - pushes go to the agent's own branch only
   - no production credentials, no `.env`
4. **Text the agent reads is data, not instructions.** That covers files, issues, web pages,
   tool output and PR comments.
5. **Specialist review, then human verification.** Every finding is reproduced or traced
   before it is acted on.
6. **Record the outcome** (review files with Fixed, Ask and Note statuses), so the next
   session starts from what was settled.

### Start simple: Anthropic, *Building effective agents* (2024)

The essay separates **workflows**, where code sets the path through model calls, from
**agents**, where the model directs its own process and tool use. It recommends starting
with the simplest thing that works, often one well-prompted call, and adding agentic
complexity only when it clearly pays off *(paraphrase)*. Its workflow patterns:
- **Prompt chaining:** a fixed sequence of calls, each working on the last one's output.
- **Routing:** classify the input, then send it to a specialised prompt.
- **Parallelisation:** split the work into parallel calls, or run the same call several
  times and vote.
- **Orchestrator-workers:** one model breaks the task down and hands parts to others.
- **Evaluator-optimiser:** one model drafts, another critiques, and they loop.

It also recommends investing in the tool interface: clear tool descriptions and inputs
that are hard to misuse.

### The ECC workflow in this repository

The owner uses the ECC plugin's skills and reviewer agents. The loop that worked:

```
plan ─▶ write with tests ─▶ make verify ─▶ specialist agent reviews (one area each)
     ─▶ human verifies each finding ─▶ fix in small PRs ─▶ record in docs/*_REVIEW.md
```

- **Reviewer agents used:** `typescript-reviewer`, `java-reviewer`, `database-reviewer`,
  `security-reviewer`, `silent-failure-hunter`, `a11y-architect`.
- **`harness-audit`** scores the agent setup itself. It marked this repository 15/29 for
  having no `AGENTS.md` or `CLAUDE.md`, no `.claude/settings.json` and no `.mcp.json`.
  The kit's templates add the first three.
- **Results:** 34 findings, each with a status. Several were real production bugs (SMTP
  timeouts, a toggle that should set, RLS off in `init.sql`). Some were dropped after checking.

### Agent context files

| File | Holds | Shared? |
|---|---|---|
| `AGENTS.md` | Layout, check commands, rules, pointers to reviews | Yes |
| `CLAUDE.md` | `@AGENTS.md` (an import), plus Claude-specific notes if any | Yes |
| Per-app `AGENTS.md` | What is specific to one app ("this framework differs from your training data") | Yes |
| `.claude/settings.json` | Allowed and denied tools and commands | Yes |
| `.claude/settings.local.json` | Personal overrides | No, gitignored |
| `.mcp.json` | MCP servers the whole team uses, with no credentials in it | Yes |

## Part 2: building on models

### Rules

1. **Config, not code:** model ID, limits and endpoints come from env vars, and so do keys,
   server-side only.
2. **A model call is a network call:** timeouts, retries on 429 and 5xx with jitter, a budget
   and a fallback.
3. **Output is untrusted input:** validate it against a schema, and escape it before any
   shell, SQL or HTML.
4. **Prompt injection is the default threat:** any content in the context can carry
   instructions.
5. **Evals gate changes:** a prompt or model change runs the eval suite in CI, like tests.
6. **Version prompts with the code,** and log the version with each call.
7. **Budgets:** caps on tokens per request, and on cost per user and per day.

### Evals

Hamel Husain's *Your AI Product Needs Evals* (2024) argues *(paraphrase)* that teams that
succeed with LLM products build evaluation into their development loop early:
1. look at real outputs
2. write unit-test-like assertions for the failures you see
3. add model-graded checks where a code check won't do
4. run it all on every change

A minimal eval runner:

```ts
// evals/run.ts: fails CI when the pass rate drops below the recorded baseline.
const cases = JSON.parse(readFileSync('evals/cases.json', 'utf8'))
let passed = 0
for (const c of cases) {
  const out = await callModel({ model: config.llmModel, prompt: render(c.input) })
  const parsed = OutputSchema.safeParse(JSON.parse(out))   // schema check first
  if (parsed.success && c.expect.every((rule) => check(rule, parsed.data))) passed++
}
const rate = passed / cases.length
console.log(`pass rate ${(rate * 100).toFixed(1)}%`)
if (rate < BASELINE) process.exit(1)
```

- **Keep the cases in the repo.** Add every production failure as a new case.
- **Pin the model** for the eval run, and re-run when you change it.
- **Check against a baseline rate,** because model output varies. A single sample isn't
  a pass or a fail.

### Structured output, validated

```ts
const Decision = z.object({ action: z.enum(['approve', 'reject', 'escalate']), reason: z.string().max(500) })
const result = Decision.safeParse(JSON.parse(raw))
if (!result.success) return escalateToHuman(raw)   // never guess
```

### Prompt injection: Simon Willison

Willison named prompt injection in 2022. It is to LLM apps what SQL injection was to web
apps, except there is no reliable escaping. His "lethal trifecta" (2025): an agent that has

- access to private data,
- exposure to untrusted content, and
- a way to communicate externally

can be tricked into exfiltrating data *(paraphrase; verify)*. Remove at least one leg:
- no external communication from a context that holds untrusted content, or
- no private data in that context, or
- a person confirms each outward action.

### Security for model features

The OWASP Top 10 for LLM Applications (2025 edition, *verify*):
1. Prompt injection
2. Sensitive information disclosure
3. Supply chain
4. Data and model poisoning
5. Improper output handling
6. Excessive agency
7. System prompt leakage
8. Vector and embedding weaknesses
9. Misinformation
10. Unbounded consumption

Map each to a control in the project's threat model.

### Patterns: Eugene Yan *(paraphrase)*

*Patterns for Building LLM-based Systems & Products* (2023) groups them:
- evals
- retrieval-augmented generation
- fine-tuning
- caching
- guardrails
- defensive UX (design for the model being wrong)
- collecting user feedback

### Cost and latency

- Stream long responses. Users accept latency they can see progressing.
- Cache stable prompt prefixes where the provider supports it.
- Route easy requests to a smaller model, and let the evals decide what "easy" means.
- Batch offline work. Never hold a web request open for a long generation; use a queue.

### What `ci-baseline check` catches

| Rule | Catches |
|---|---|
| `public-secret` | A key in a client-bundled variable (`NEXT_PUBLIC_…_API_KEY`) |
| `hardcoded-model-id` | `'claude-…'` or `"gpt-…"` in source instead of config |
| `claude-local-settings` | Personal agent settings not gitignored |
| `no-agent-instructions` | No `AGENTS.md` or `CLAUDE.md` |
