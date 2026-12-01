# Code review

## Rules

1. **Approve when the change improves the codebase's overall health,** even if it isn't
   perfect. Perfection is not the bar. Not making things worse is.
2. **Small changes get good reviews.** Large ones get rubber stamps.
3. **Review the design first, then correctness, then tests, then style.** Machines check
   style; don't spend human attention on it.
4. **Comments are about the code, never the person.** Mark the optional ones ("nit:").
5. **The author answers for the change,** including any part an AI wrote.
6. **Every AI review finding is verified by a person** before anyone acts on it.

## Google's engineering practices

Google's public *eng-practices* guide *(paraphrase; verify wording)*:
- **The standard:** a reviewer should favour approving a change once it definitely improves
  overall code health, even if it isn't perfect.
- **What to look for:** design, functionality, complexity, tests, naming, comments, style
  and documentation.
- **Small changes:** easier to review, to merge, to roll back, and to design well. About
  100 lines is reasonable; 1000 is usually too large.
- **Speed:** respond within one business day. Slow reviews push people toward bigger changes.

## Checklist

- [ ] **Does it do one thing?** Could it be split?
- [ ] **Is there a test that fails without it?**
- [ ] **Compatibility:** does the old version of every other service still work against it?
- [ ] **Does any migration only expand?**
- [ ] **Network calls:** do they have timeouts? Are retries limited to idempotent calls?
- [ ] **Config:** are new settings env vars? Do secrets have no defaults?
- [ ] **Errors:** are they handled or reported? Nothing swallowed
      (ECC's `silent-failure-hunter` looks for exactly this).
- [ ] **Security:** is input validated? Any user-influenced request target? Any secret in a log?
- [ ] **Docs:** do the README, `.env.example` and runbooks match?

## Reviewing AI-generated code and AI reviews

AI output arrives with the same confidence whether it is right or wrong. In this repository:
- **One specialist agent per area.** ECC's `typescript-reviewer`, `java-reviewer`,
  `database-reviewer`, `security-reviewer`, `silent-failure-hunter` and `a11y-architect` each
  read their own area, rather than one generalist reading everything.
- **Every finding checked by hand** against the code before it was acted on. Findings that
  didn't reproduce were dropped.
- **Findings recorded** in `docs/<NAME>_REVIEW_<date>.md` with a severity and a status
  (Fixed, Ask, Note), so later sessions don't re-report settled items.
- **"Ask" items wait for the owner,** because they change behaviour or need a decision.

More in [AI engineering](AI-Engineering.md).
