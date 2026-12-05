# Architecture decision records

An architecture decision record (ADR) is a short file that records one decision a
newcomer would find surprising: the context, what was decided, and the consequences. The
format follows Michael Nygard's "Documenting Architecture Decisions", with sections for
the status, the alternatives and the links that the baseline kit's README standard
expects. Records here only restate decisions that the repository already documents, and
cite where.

A record is not the place to argue for a change. Review findings stay in the dated
reviews, and open work stays in [the docs index](../README.md#open-items).

## Records

| # | Decision | Status |
|---|---|---|
| [0001](0001-fall-back-to-repo-content-when-the-api-is-down.md) | The public site falls back to repo content when the API is down or unset | Accepted, 2026-11-20 |
| [0002](0002-serve-apps-on-one-domain-with-vercel-microfrontends.md) | Apps share one domain through Vercel microfrontends, `frontend` as default | Accepted, 2026-11-20 |
| [0003](0003-build-from-source-on-push-instead-of-promoting-an-artifact.md) | Vercel and Railway build from source on push, not build once and promote | Accepted, 2026-11-20 |
| [0004](0004-apply-schema-changes-by-hand-with-flyway-off.md) | Schema changes applied by hand; Flyway added but off | Accepted (current state), 2026-12-04 |
| [0005](0005-api-connects-as-database-owner-with-rls-on-every-table.md) | The API connects as the database owner; RLS on every table; `anon` and `authenticated` get nothing | Accepted, 2026-11-24 and 2026-12-05 |
| [0006](0006-client-address-for-rate-limiting.md) | Client address for rate limiting: `X-Real-IP`, then `X-Forwarded-For`, then the socket | Accepted, 2026-12-05 |

## Add a record

1. Copy the newest record and replace its content. Name it `NNNN-short-title.md`, with the
   next number, four digits, and a lowercase hyphenated title. Never reuse or renumber a
   number: other documents link to them.
2. Fill in the sections: Status, Context, Decision, Consequences (good and bad),
   Alternatives considered, Links. Use the date the decision was made, from git history
   or the docs. If you cannot find it, write the date it was first documented and say so.
3. Cite sources for every claim: a document, a commit, a PR or code. Do not add rationale
   the repository does not record.
4. Add a row to the table above. If the decision is one of the two or three the README
   lists under "Key decisions", link the record there.
5. Keep the title and commit message in the form `docs(decisions): <summary>`, 72
   characters or fewer.

## Status values

- **Proposed:** written down and not yet agreed.
- **Accepted:** in force. Add the date, and say what is still open if part of it is.
- **Superseded by NNNN:** replaced by a later record. Keep the old file and link the new one.
- **Deprecated:** no longer applies, and nothing replaces it.

Do not edit an accepted record to change the decision. Write a new record that supersedes
it, and change only the old record's status line.
