# Git and commits

## Rules

1. **One logical change per commit.** A fix and a refactor are two commits. With squash
   merges, that means one change per PR.
2. **Every commit builds and passes the tests,** so `git bisect` can trust any point in history.
3. **The subject says what, in the imperative,** in 72 characters or fewer. **The body says why.**
4. **Never rewrite shared history.** Rebase your own branch; never force-push `main` or
   someone else's branch.
5. **Line endings and file modes are the repository's decision** (`.gitattributes`), not
   each machine's.

`ci-baseline lint-commit` enforces rule 3 in the commit-msg hook and on PR titles. Branch
protection enforces rule 2.

## The Linux kernel's rules

The kernel's *Submitting patches* guide is the strictest public standard. In short
*(paraphrase)*:
- **Separate each logical change into its own patch.** A bug fix and a performance
  improvement are two patches, even if they touch the same file.
- **Each patch must build and work on its own,** because bisect lands on any of them.
- **Describe the problem first,** then what the patch does about it, in the imperative
  mood, as if giving orders to the codebase: "make xyzzy do frotz", not "this patch makes
  xyzzy do frotz" or "I changed xyzzy".
- **Reference earlier commits** by their 12-character SHA plus subject, and use `Fixes:`
  tags for regressions.

## Chris Beams: seven rules

From *How to Write a Git Commit Message* (2014):
1. Separate the subject from the body with a blank line.
2. Limit the subject line to 50 characters.
3. Capitalize the subject line.
4. Do not end the subject line with a period.
5. Use the imperative mood in the subject line.
6. Wrap the body at 72 characters.
7. Use the body to explain what and why, not how.

The baseline keeps rules 1, 4, 5, 6 and 7. It differs on two:
- **Subject length: 72, not 50.** A Conventional Commits prefix takes room.
- **Lowercase after the prefix,** so `fix: close the pool`, not `Fix: Close the pool`.

A useful test for rule 5: the subject should complete the sentence "If applied, this
commit will …".

## Examples

Bad:
```
Fixed stuff and updated some things.
```

Bad: three changes, and a subject that is a list:
```
fix(api): log failures; contact slot; SMTP timeouts and email cap (#122)
```

Good:
```
fix(api): set SMTP timeouts so a stalled server cannot pin a DB connection

Jakarta Mail waits forever by default. The send runs inside the contact
request's transaction, so a stalled SMTP server held a pooled connection
until the pool ran dry and every request failed.

Set connect, read and write timeouts to 10 s. The message is still saved
when the send fails, so nothing is lost.

Fixes: 0e13348 ("fix(api): SMTP timeouts and a length cap ...")
```

## Bisect

```bash
git bisect start
git bisect bad                 # current commit is broken
git bisect good v1.4.0         # this one worked
git bisect run make verify     # git finds the first bad commit by itself
```

This only works if every commit passes `make verify`, which is why rule 2 matters. It is
also why a 16-file "fix several things" commit hurts: bisect finds the commit, but not
which of its changes broke things.

## Merge strategy

| Strategy | When |
|---|---|
| **Squash** (the baseline default) | Most PRs: one logical change, and the PR title becomes the commit |
| **Rebase and merge** | A PR that holds several deliberate, atomic commits, each passing on its own |
| **Merge commit** | Long-lived release branches, where the merge itself is meaningful |

## Line endings: a lesson from this repository

`backend/.gitattributes` said `*.cmd text eol=crlf`, but the file was stored in the index
with CRLF. Git normalises `text` files to LF in the index, so `mvnw.cmd` showed as modified
on every checkout for months. One `git add --renormalize` fixed it. The baseline ships a
root `.gitattributes`, so the problem can't start.

## Sources

Linux kernel *Submitting patches*; Chris Beams, *How to Write a Git Commit Message*;
Tim Pope, *A Note About Git Commit Messages* (2008); Conventional Commits 1.0.0;
the Pro Git book (`git bisect`, `gitattributes`). See [Sources](Sources.md).
