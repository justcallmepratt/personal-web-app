# frontend — Next.js 16 portfolio site

The public site at https://justcallmepratt.dev. Next.js App Router, React 19,
TypeScript, Tailwind 4, tested with Vitest. Note `AGENTS.md`: this Next.js version
differs from older ones, so check `node_modules/next/dist/docs/` before using an API.

```bash
pnpm install
pnpm dev              # http://localhost:3000
pnpm test:coverage    # Vitest with the coverage thresholds
```

The checks to run before a pull request are in [../AGENTS.md](../AGENTS.md#checks).

## Content

Pages get their data through `src/lib/api.ts`.

- **`BACKEND_URL` unset (the default):** content comes from `src/content/index.ts`. No
  backend is needed to develop or build.
- **`BACKEND_URL` set** (server-only, e.g. `http://localhost:8080`): pages fetch from the
  Spring Boot API and fall back to `src/content/index.ts` if it is down or slow.

`src/content/index.ts` is the owner's real profile and the site is public: add only
confirmed facts. There is no `public/cv.pdf`; the "Download CV" button always points at the
PDF generated from the site content and ignores `profile.cvUrl`. Certifications live
in the same file and are served by `api.getCertifications()`, which has no API
endpoint and always reads the repo content.

The contact form posts to this app's own `POST /api/contact` (`src/app/api/contact/route.ts`),
which relays to the API when `BACKEND_URL` is set and otherwise sends mail over SMTP
(`MAIL_*`, `CONTACT_NOTIFY_TO`); the order of attempts is in
[Contact delivery](../docs/DEPLOYMENT.md#contact-delivery). Variables are documented in the
root `.env.example`.

## More

- Project overview: [../README.md](../README.md)
- Deployment and environment variables: [../docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md)
- Code layout: [../docs/CODEBASE_STRUCTURE.md](../docs/CODEBASE_STRUCTURE.md)
