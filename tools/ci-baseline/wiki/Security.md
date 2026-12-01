# Security

## Rules

1. **Least privilege everywhere:** database roles, tokens, CI permissions, containers and agents.
2. **Secrets live in the platform's secret store** and nowhere else: not in code, examples,
   images, logs or prompts.
3. **Validate input at the edge,** with allowlists rather than blocklists.
4. **Anything that makes a request to a destination influenced by user input needs an
   allowlist** (SSRF).
5. **Dependencies:** update them on a schedule, scan them, and pin them with lockfiles.
6. **Defaults are secure:** no sample passwords, no fallback secrets, RLS on, HSTS on.
7. **The public repo rule:** no email addresses, phone numbers or home addresses in content,
   code or commits.

## Principles: Saltzer and Schroeder (1975)

*The Protection of Information in Computer Systems* listed design principles that still
hold *(paraphrase)*:
- **Economy of mechanism:** keep it small and simple.
- **Fail-safe defaults:** deny unless allowed.
- **Complete mediation:** check every access.
- **Open design:** don't rely on the design being secret.
- **Separation of privilege.**
- **Least privilege.**
- **Least common mechanism.**
- **Psychological acceptability:** security people will actually use.

## In CI

```yaml
permissions:
  contents: read          # default for the workflow; widen per job only where needed
```

- **User-controlled values go through `env:`** and never straight into a `run:` script.
  PR titles and branch names are attacker-controlled:
  ```yaml
  env:
    TITLE: ${{ github.event.pull_request.title }}
  run: printf '%s\n' "$TITLE" | ...
  ```
- **Pin third-party actions** to a version you have reviewed, or a commit SHA. Prefer plain
  `docker` and `git` commands to an extra action.
- **Deploy secrets are environment-scoped,** so a PR job can't read production credentials.

## The OWASP Top 10

The usual web risks: broken access control, cryptographic failures, injection, insecure
design, security misconfiguration, vulnerable components, authentication failures,
integrity failures, logging failures and SSRF (2021 list, *verify the current edition*).
Read the list once per project and record which items apply.

For model-backed features, see the OWASP Top 10 for LLM Applications in
[AI engineering](AI-Engineering.md#security-for-model-features).

## Lessons from this repository

The details are in SECURITY_REVIEW.
- **SSRF:** an email-validation helper did an MX lookup with `"dns:/" + user text`, which
  let a caller choose the DNS server. Fix: accept only a plain hostname, converted to punycode.
- **Fallback secrets:** compose had a fallback JWT secret and a sample admin hash. A
  well-known sample hash is a well-known password.
- **RLS:** `init.sql` left RLS off on four tables. The live database was fine, but a database
  rebuilt from the file would have exposed `messages` to the public key.
- **Headers:** HSTS and Referrer-Policy were missing because TLS ends at the platform's proxy.
- **Email header injection:** line breaks in the contact subject. Fix: flatten them.
