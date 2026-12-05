## What and why

<!-- One logical change. If this description needs "and also", split the PR. -->

## Checklist

- [ ] The title reads as a commit subject: `type(scope): do the thing`, 72 characters or fewer.
- [ ] `make verify` passes locally. New behaviour has tests.
- [ ] **Compatibility:** the old version of every other service still works against this one
      (they deploy separately). Anything removed was unused for at least one release.
- [ ] **Database:** migrations only expand (add a column or table, backfill). Dropping or
      renaming waits for a later PR, once no running code reads the old shape.
- [ ] **Config:** new settings are env vars, listed in `.env.example`. Secrets have no default.
- [ ] **Network calls:** each has a timeout. Retries only on idempotent operations, with
      backoff and jitter.
- [ ] **AI-assisted:** if an agent wrote or reviewed part of this, I checked each change and
      finding against the code myself, and the commit has a `Co-Authored-By:` trailer.
- [ ] **Model calls:** the model ID comes from config, output is validated before use, and
      evals cover any prompt change (docs/AI_ENGINEERING.md).
- [ ] **README updated to match what shipped:** quick start, architecture, run it locally,
      performance and limitations are current, and every link and command works.
- [ ] **Rollback:** redeploying the previous image is safe after this merges.
