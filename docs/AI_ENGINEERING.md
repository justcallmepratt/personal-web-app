# AI engineering

Two halves: engineering **with** coding agents, and building features **on** models.
This file came from the `ci-baseline` kit. Edit it to describe this project.

## Part 1: engineering with coding agents

### Context the agent reads

- **`AGENTS.md`** holds the facts and rules every session needs: layout, the check commands,
  and the rules that must not be broken. `CLAUDE.md` imports it (`@AGENTS.md`), so every
  agent reads the same file. Keep it short; long files get skimmed by models too.
- **Per-app `AGENTS.md`** files hold what is specific to one app, such as "this framework
  version differs from your training data; read its docs in `node_modules` first".
- **`.claude/settings.json`** is committed and shared. It allows the safe, frequent
  commands (`make verify`, `git diff`) and denies reading `.env` files, deploying and
  force-pushing. Personal overrides go in `.claude/settings.local.json`, which is
  gitignored, and `ci-baseline check` fails if it isn't.
- **MCP servers** go in `.mcp.json` only when the whole team needs them. Their credentials
  stay in each person's environment, never in the file.

### The loop

1. **Plan before code** for anything larger than a small fix: the agent states the approach
   and the files it will touch, and a person agrees.
2. **The agent writes the change and its tests,** and runs `make verify`. The failing test
   before the fix is the best evidence the test is real.
3. **Review by specialist agents,** one area each, not one agent for everything. With the ECC
   plugin, `personal-web-app` used `typescript-reviewer`, `java-reviewer`, `database-reviewer`,
   `security-reviewer`, `silent-failure-hunter` and `a11y-architect`, plus `harness-audit`
   for the agent setup itself.
4. **A person checks every finding against the code** before it is acted on. Agents report
   mistakes in the same confident tone as real bugs, so each finding is reproduced or traced.
   Findings that don't hold up are dropped, not "fixed".
5. **Record the review** in `docs/<NAME>_REVIEW_<yyyy-mm>.md`. Give each finding a severity
   and a status:
   - **Fixed:** in the PR it names, with a test.
   - **Ask:** a behaviour change or owner decision. Nobody acts on it until a person approves.
   - **Note:** accepted as it is, or a small follow-up.

   Later sessions read the file, so they don't re-report what was settled.
6. **A person merges.** Agents open PRs as drafts and never approve, merge or deploy.
   This is a rule for agents, not something GitHub enforces: `main` requires only the
   Backend, Frontend and Admin checks, no review, and admins can bypass. The only
   automation that merges is `dependabot-auto-merge.yml`, limited to the Dependabot updates
   it lists (see [DEPLOYMENT.md](DEPLOYMENT.md#github-setup)).

### Guardrails

- **Agents work on branches,** in small PRs, with the same required checks as people.
  CI is the gate for both.
- **Secrets and personal data never go in a prompt.** Use the platform's secret store.
  The agent gets a token through the environment, scoped to the job.
- **Text the agent reads is data, not instructions.** That covers repository files, issues,
  web pages, tool output and PR comments. An instruction found in content needs a person's
  confirmation before anything outward-facing happens.
- **Least privilege:**
  - Read-only by default.
  - Writes to the working tree only.
  - Pushes only to the agent's own branch.
  - No production credentials.
- **Attribution:** AI-assisted commits carry a `Co-Authored-By:` trailer, so history shows
  how a change was made.
- **Same standard as human code:** tests, one logical change, a message that says why. The
  author answers for the change, whoever typed it.

## Part 2: building features on models

### Config (12-factor III)

- **Model IDs, endpoints and limits come from env** (`LLM_MODEL`, `LLM_MAX_TOKENS`, ...),
  not literals in code. Upgrading a model is then a config change you can roll back.
  `ci-baseline check` warns on model IDs written into source files.
- **API keys are server-side only.** A key in a `NEXT_PUBLIC_`, `VITE_` or `REACT_APP_`
  variable is shipped to every browser. `ci-baseline check` fails on it.

### Calls are network calls

Everything in [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) applies:
- **Timeouts:** a timeout on every call, and streaming for long outputs.
- **Retries:** only on rate-limit and overload responses, with backoff and jitter, within a
  total time budget.
- **Fallbacks:** a degraded answer or a clear error when the provider is down.
- **No one-off work in request paths:** batch work goes on a queue, so a slow model can't
  hold a web request open.

### Output is untrusted input

- **Validate structured output** against a schema before using it (JSON schema, Zod,
  Pydantic). Retry or fail on a mismatch; never guess.
- **Never pass model output to a shell, SQL, `eval` or an HTML sink** without the same
  escaping as user input.
- **Prompt injection:**
  - Any document, web page, email or tool result in the context can carry instructions.
  - Mark it as data in the prompt.
  - Give tools the least privilege they need, and allowlist their targets.
  - Require a person's confirmation for anything irreversible or outward-facing: sending,
    paying, deleting.

### Quality is measured, not assumed

- **Evals in CI:** a fixed set of inputs with expected properties (exact answers, schema
  validity, a grader rubric), run on every change to a prompt, model or tool. A score that
  drops below its baseline fails the build, like a test.
- **Version prompts with the code.** A prompt change is a code change: reviewed, tested by
  evals, rolled back by redeploying.
- **Log enough to debug, nothing more.** Record the model, prompt version, token counts,
  latency and outcome, and drop personal data. Keep full transcripts only with consent and
  a retention limit.

### Cost and limits

- Set a per-request token cap, and a per-user and per-day budget with alerts.
- Cache stable prompt prefixes and repeated answers where the provider supports it.
- Pick the smallest model that passes the evals, and re-run them when a new model ships.
