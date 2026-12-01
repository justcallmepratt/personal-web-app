# APIs and compatibility

> "We do not break userspace!" Linus Torvalds, Linux kernel mailing list, 2012.

Torvalds rejected a change that broke an existing program, even though the program relied
on behaviour the kernel never promised. The rule *(paraphrase)*: if a change breaks something
that worked for users, the change is the bug, whoever is technically right.

## Rules

1. **Never break a running client.** Clients and servers deploy separately, so for a while
   old and new versions talk to each other.
2. **Add, don't change.** New fields are optional. New behaviour is opt-in.
3. **Remove in two releases:** stop using it, then delete it once nothing reads it.
4. **Accept unknown fields and enum values.** Send only what you documented.
5. **Version only when you must break,** and run both versions until the old one has no traffic.
6. **Design APIs for retries:** idempotent `PUT` and `DELETE`, and idempotency keys on `POST`.

## Hyrum's law

> "With a sufficient number of users of an API, it does not matter what you promise in the
> contract: all observable behaviors of your system will be depended on by somebody."
> Hyrum Wright.

Error message text, ordering, timing and default values all become contract. Change them
with the same care as a field.

## The robustness principle: Jon Postel

> "Be conservative in what you do, be liberal in what you accept from others." RFC 761 (1980).

Read it with care. Tolerating unknown fields helps compatibility. Tolerating malformed or
ambiguous input causes security bugs. Be liberal about *additions*, strict about *validity*.

## Semantic Versioning (Tom Preston-Werner)

`MAJOR.MINOR.PATCH`:
- **MAJOR:** breaking changes.
- **MINOR:** compatible features.
- **PATCH:** compatible fixes.

Only useful if you mean it. A "minor" release that breaks a client teaches everyone to
pin exact versions.

## Example: changing a semantics safely

In this repository, `PATCH /api/admin/messages/{id}/read` used to *toggle* the flag, so a
retry or double click flipped it back (ECC review #10). The fix made it *set* the flag with
`?read=true|false`. Done compatibly, that takes three steps:
1. **Server:** accept `?read=`. Without it, keep the old behaviour, and log the call.
2. **Clients:** move to `?read=`.
3. **Server:** once the logs show no calls without the parameter, remove the old behaviour.

## Deprecation

- Announce in the changelog and the docs.
- Send a `Deprecation` header and a `Sunset` header with a date *(verify current RFC status)*.
- Log who still calls the old path, and talk to them.

## Contracts in CI

A schema (OpenAPI, JSON Schema, protobuf) checked into the repo, with a CI step that
fails on a breaking diff, catches compatibility bugs before review. Breaking-change
checkers exist for OpenAPI and protobuf (for example `buf breaking`).
