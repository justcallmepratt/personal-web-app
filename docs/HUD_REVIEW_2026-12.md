# HUD review — 2026-12-04

**Scope**
- The immersion work on `frontend/` opened as PRs #143, #144, #145, #147, #149 and #151: route view transitions, the keyboard controls overlay, per-record panels, opt-in UI sound and the journal layout on `/experience` and `/projects`.
- Not covered: the three changes merged earlier the same day (#140 to #142).

**Method**
1. Each change was written by a coding agent with tests, then checked with `tsc`, lint, the unit suite and a production build in headless Chromium.
2. Two reviewer agents read each diff, one for accessibility (WCAG 2.2 AA) and one for correctness and silent failures.
3. Every finding was checked against the code before it was acted on. Findings that did not hold are listed as Notes with the reason.

**Status key**: the same as in [ECC_REVIEW_2026-11.md](ECC_REVIEW_2026-11.md).
- **Fixed:** fixed in the PR named.
- **Ask:** needs a decision from the owner.
- **Note:** known and acceptable, or a small follow-up.

No finding was rated high.

## Route view transitions (#143)

| Finding | Status |
|---|---|
| Browser back and forward played no wipe: the fallback was switched off wherever the selector parsed, but no view transition runs on those navigations. | Fixed (#143). The wrapper always wipes in; the view transition only fades the old page out. Measured in Chromium on first load, reload, click, back and forward. |
| The template test passed with `<ViewTransition>` removed. | Fixed (#143). It now asserts the props. |
| A browser with view transitions but without class selectors would keep the default crossfade with FX off. | Fixed (#143) with an `@supports not selector(...)` guard. Covered by a text-level test only; no such browser was available. |
| `/projects` has two nested wipe wrappers (the root template and `projects/template.tsx`), so it plays two wipes close together. This predates #143. | Ask. Wipe only the inner wrapper, or keep both. |

## Keyboard controls overlay (#144)

| Finding | Status |
|---|---|
| The switch's accessible name contained its state ("Single-key shortcut: on"). | Fixed (#144). Stable name; `aria-checked` carries the state. |
| Key caps read as a run of tokens ("Ctrl K ⌘ K"). | Fixed (#144). Hidden "plus" and "or", spoken names for ⌘ and the arrows. |
| `bg-cp-bg` is not a token. | Fixed (#144). `bg-cp-dark`. |
| A failed `localStorage.setItem` left the switch stuck on, so the shortcut could not be turned off (WCAG 2.1.4). | Fixed (#144). The in-page choice wins once set. |
| No cross-tab sync of the switch. | Fixed (#144). |
| Ctrl+K opened the palette on top of the overlay. | Fixed (#144). |
| "?" did not work on layouts that type it with AltGr; IME composition was not ignored. | Fixed (#144). |
| Custom `role="textbox"` widgets and shadow DOM are not treated as typing targets. | Note. The site has none. |

## Per-record panels (#145)

| Finding | Status |
|---|---|
| The certificate's issuer came before its heading in the DOM. | Fixed (#145). Heading first, same visual order. |
| The `VERIFIED` tag was a bare word to screen readers. | Fixed (#145). Hidden text adds "credential link available". |
| `VERIFIED` claims more than the code knows: it shows whenever a credential link exists. | Note. The owner chose the word. |
| The tag is not rendered by the fallback content, so it has only unit-test coverage. | Note. |
| Teal text has no print override outside `/resume`. | Note. Unchanged by #145. |

## Opt-in UI sound (#147)

| Finding | Status |
|---|---|
| The switch could read "on" while nothing could play, because sound also followed reduced motion. | Fixed (#147). By the owner's decision sound follows the FX switch only, and the switch reads "SFX: muted" while FX is off. |
| A closed or interrupted `AudioContext` was never recovered. | Fixed (#147). |
| No cross-tab sync of the switch. | Fixed (#147). |
| Modified clicks (new tab) played the blip. | Fixed (#147). |
| Nobody has heard the sounds: headless Chromium only counts audio node starts. | Ask. The sounds were re-voiced to a house palette (hat ticks, sub thumps, stepped square ticks) in this change and still need the owner's ear. Listen on the preview before merging. |

## Journal layout on `/experience` (#149)

| Finding | Status |
|---|---|
| Selecting an entry was not announced to screen readers. | Fixed (#149). A polite status says "Showing ..." after a change; focus stays on the link. |
| Arrow, Home and End were swallowed at the ends of the list, blocking page scrolling. | Fixed (#149). |
| The selected marker was hidden with a transparent colour, which forced-colors mode overrides. | Fixed (#149). `invisible`. |
| Every stacked entry was a region landmark. | Fixed (#149). `article`. |
| Focus might be lost if the loading fallback replaced the page on selection. | Note. Not reproduced: in Chromium focus stayed on the link. |
| A bookmarked `?entry=` silently falls back to the first entry when a slug changes (a rename, or a second entry with the same company and role). | Note. |
| The page renders per request instead of statically, so the links work without JavaScript. | Fixed. `/experience` is static again (`○` in the build). It no longer reads `searchParams`; the browser picks the `?entry=` role with `useSearchParams`, and the list links update the URL with `history.pushState`. |

## Journal layout on `/projects` (#151)

| Finding | Status |
|---|---|
| With JavaScript off, `/projects`, `/experience` and `/skills` show only the loading skeleton. | Fixed. Two causes. The journal pages read `searchParams`, so they were dynamic: they are static now, and the browser picks the `?entry=` entry. And every `loading.tsx` (the root one and the seven route ones) makes Next prerender its page with the skeleton in the HTML and the real content in a hidden element that a script reveals; `/skills` was already static and had only this cause, and `/`, `/credits` and the other pages had it too. All `loading.tsx` files are deleted, and `src/test/app/no-loading-boundary.test.ts` fails if one comes back. Without JavaScript a visitor now gets the real content on every page. On `/projects` and `/experience` the entry list is hidden (it needs scripting, `@media (scripting: enabled)`) and every entry is shown as a stack. Cost: a deep link `/projects?entry=x` serves HTML with the first entry selected and switches to `x` after hydration. Checked in Chromium with JavaScript off on 10 pages, and with JavaScript on for deep links, clicks, back and forward. |
| `/projects?entry=` URLs were reported to inherit the home page canonical. | Note. Not reproduced: `projects/layout.tsx` sets the canonical to `/projects`, and the served HTML has it. |
| `/projects` now renders per request, so a slow or failed API call costs each visitor up to the fetch timeout instead of one revalidation. | Fixed. `/projects` is static again; the fetch is revalidated, not per visitor. |
| With JavaScript off, the "Jump [Ctrl K]", FX and SFX buttons in the status bar render but do nothing, and at phone width the page links sit behind a "Menu" button that cannot open (the mobile menu is not in the HTML), so there is no site navigation. Seen in Chromium with JavaScript off: at 375px one header link is visible; at 1280px the desktop links are fine. | Fixed. With scripting off, the Jump, FX and SFX buttons, the menu button and the skills filter are hidden (`noscript:` variant, `@media (scripting: none)`). The page links are in the HTML inside a `<noscript>` list under the logo below 64rem, and the header stops sticking there because the list is tall (`.site-header:has(noscript > ul)`, which matches only while the list is parsed, so it needs no `@media (scripting)`); with a script the browser does not parse it, so the links exist once. The contact form and the Kafka demo panels, which cannot send or read without a script, are replaced by a one-line note; on `/contact` it points to the email link when one is configured, otherwise to the profile link the home page shows. Checked in Chromium with JavaScript off at 375px and 1280px on `/`, `/projects`, `/contact`: every page is reachable from the header and no visible button remains. A browser without `@media (scripting)` keeps every control (correct, it runs the script); if it has scripting turned off it still gets the `<noscript>` links and a header that does not stick, but also the dead buttons. |
| Without JavaScript the boot overlay covers every page for about 1.5 s on each load, because the script that skips it never runs. Seen: visible at load and at 300 ms, gone by 2.8 s, at both 375px and 1280px. | Fixed. `@media (scripting: none)` hides `.boot-screen` after the rule that shows it, so no-JS visitors never see it (checked at load, 300 ms and 2.5 s, 375px and 1280px). With JavaScript the first-visit, reduced-motion and FX-off behaviour is unchanged. It hides rather than gating on `scripting: enabled`, so a browser without the query (Chrome < 120, Firefox < 113, Safari < 17) still shows the boot screen on a first visit, as before. |
| Keyboard users must Tab through the whole entry list to reach the selected entry: 12 presses on `/projects`. Seen in Chromium. It was already so before the static change. | Fixed. The list is one Tab stop (roving tabindex): only the selected link, or the one arrow keys last moved to while focus is in the list, is tabbable. One Tab reaches the selected entry's first control (or the next control after the journal, where the entry has none), and one Shift+Tab returns to the list. Arrow keys, Home and End still move through the links. A hint above the list, "↑ ↓ browse · Enter open", shows while focus is inside it, and the keyboard help lists the keys. Checked in Chromium on the production build: `/projects` 12 presses before, 1 now. Trade-off: in the two-pane view a user whose input device sends only Tab and Enter (some switch and scanning setups) can no longer reach list entries other than the selected one; the stacked view (a narrower window or zoom) and the no-script view still expose every entry. |
| After Back or Forward, focus stays on the last list link that was activated while the selection moves. The live region announces the change. | Note. |
| Browsers without `@media (scripting)` (Chrome before 120, Firefox before 113, Safari before 17) always get the stacked journal, with the list hidden. | Note. |
| A deep link `/projects?entry=x` serves the first entry in the HTML and shows `x` only after hydration. | Note. Part of the static design. |
| The two-pane journal was hidden by the wrong rule when printing a page wider than 64rem (`journal:` came after `print:` in the CSS), so only the first entry and the list printed. | Fixed. `journal:` is `screen`-only; checked at 1400px with print media. |
| Clicking an entry dropped other query parameters and the hash. | Fixed. Only the entry parameter changes. |
| Titles with no ASCII letters or digits all get the slug `entry-<id>`. | Note. Unique, but not readable. |
| `resolveEntry` edge values, the empty projects page and `aria-labelledby` targets had no tests. | Fixed (#151). |

## Not verified anywhere

- Firefox and Safari.
- Screen-reader output and Windows forced-colors rendering.
- Real paper output for the journal pages; print was checked by media emulation.
