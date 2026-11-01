# AGENTS.md

## Project overview

This repository contains an interactive 3D seating-plan viewer for Hong Kong and
Macau concert venues. It uses Astro 5, Three.js, and native JavaScript ES modules.
Keep changes focused and preserve the existing lightweight setup.

The site is viewer-focused: `/` is a venue picker with one card per registered
venue linking to `/viewer/<venue>/<layout>/`. The former concert portal (guides, listings, venue pages) lives on the
`portal` branch; do not reintroduce it on `master`. Check phone-width layouts
(≤560px bottom sheet) when changing viewer UI.

## Important paths

- `src/pages/` — Astro file-based routes
- `src/layouts/BaseLayout.astro` — shared document shell and metadata
- `src/components/` — reusable Astro components (`Viewer.astro` holds the viewer markup)
- `src/scripts/viewer.js` — client-side 3D viewer controller
- `src/scene.js` — shared Three.js scene and geometry helpers
- `src/lib/router.js` — legacy hash-route compatibility helpers
- `src/lib/redirects.js` — redirects from retired portal URLs into the viewer
- `src/venues/` — venue metadata and 3D model builders
- `test/` — unit tests using Node.js's built-in test runner
- `.github/workflows/` — GitHub Actions workflows

## Development commands

```bash
npm install       # install dependencies for local development
npm run dev       # start the Vite development server
npm test          # run all unit tests with node --test
npm run build     # create the production build
npm run preview   # serve the production build locally
```

Use `npm ci` rather than `npm install` in CI.

Use the npm version pinned in `package.json` (`packageManager`, currently
`npm@11.21.0`) whenever `package-lock.json` changes. Older npm releases drop
the `libc` fields from the lockfile. Install it with
`npm install -g npm@11.21.0`, or prefix commands with `npx npm@11.21.0`.

## Coding conventions

- Use JavaScript ES modules and preserve the repository's semicolon style.
- Prefer static Astro components and server-rendered markup.
- Use framework-free client scripts for browser interaction; load Three.js only
  on viewer routes.
- Keep reusable Three.js geometry and scene behavior in `src/scene.js`.
- Keep venue-specific dimensions, seat rules, labels, and model construction in
  the relevant module under `src/venues/`.
- Register new venues in `src/venues/index.js`.
- Preserve redirects from legacy `#/<venue>/<layout>` links.
- Use `/viewer/<venue>/<layout>/` for canonical viewer routes.
- Avoid introducing a framework, dependency, or abstraction when the native
  platform or an existing project helper is sufficient.
- Do not edit generated files under `dist/` directly.

## Testing expectations

- Add or update tests for behavior changes and bug fixes.
- Use `node:test` and `node:assert/strict`; do not add another test runner.
- Put tests in `test/` and name them `*.test.js`.
- Keep geometry and seat-plan tests deterministic; do not require WebGL, a
  browser, network access, or external venue documents.
- Mock the smallest required browser globals when testing browser-oriented
  modules such as the hash router.
- For seat-plan changes, cover relevant boundaries, wheelchair-platform rules,
  and aggregate totals where applicable.
- Do not use computer-use tools or the CUA driver for end-to-end testing unless
  the user explicitly asks for it.
- Run the unit tests after changes to ensure they are correct.

## Git workflow

- Always commit completed changes.

## Verification

Run the narrowest relevant check while iterating. Before completing changes
that affect application behavior, run:

```bash
npm test
npm run build
```

The production build currently reports a bundle-size advisory; do not treat
that existing warning as a build failure.

## Cursor Cloud specific instructions

- Install with `npm ci`. Node.js 22 is already the expected runtime. `npm ci` may warn that `undici` wants Node >= 22.19; that warning does not fail install, `npm test`, `npm run check`, or `npm run build` on Node 22.14.
- Start the dev server bound for Cloud Agent use with `npm run dev -- --host 0.0.0.0 --port 4321`. It serves http://localhost:4321/. `/` renders the venue picker; `/viewer/hkc/center-stage/` opens the default Hong Kong Coliseum viewer. Seat search uses section, row, and seat (for example section `40`, row `21`, seat `87` on the Hong Kong Coliseum centre-stage plan).
- `npm run check` is part of CI. Existing TypeScript hints are not errors.
