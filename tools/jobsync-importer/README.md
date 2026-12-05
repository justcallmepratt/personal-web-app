# jobsync-importer

Reads a [JobSync](https://github.com/Gsync/jobsync) backup, works out which skills your
tracked jobs ask for that are not in your profile tech stack, and proposes them through
the site's suggestion queue. Dry run by default; nothing is public until you accept a
suggestion in the admin app.

The guide (setup, weekly use, scheduling, limits, and the JobSync research) is
[docs/JOBSYNC_IMPORTER.md](../../docs/JOBSYNC_IMPORTER.md).

```bash
node bin/jobsync-importer.mjs --help
```

```bash
npm test
```

Node 22 or newer. No dependencies, so there is nothing to install.

Layout: [docs/CODEBASE_STRUCTURE.md](../../docs/CODEBASE_STRUCTURE.md#tools--toolsjobsync-importer).
The data files `data/target-titles.json` and `data/skills-dictionary.json` are yours to edit;
`data/companies-allowlist.json` is a fallback that ships empty on purpose (when it is used:
[the allow-list](../../docs/JOBSYNC_IMPORTER.md#the-company-allow-list)).

The rules the code keeps, each with tests (one kind of proposal, one company list, one
sign-in request per run, nothing stored), are listed under "Rules" in the same section of
`CODEBASE_STRUCTURE.md`; what the tool will not do is in the guide's
[Limits](../../docs/JOBSYNC_IMPORTER.md#2-limits).
