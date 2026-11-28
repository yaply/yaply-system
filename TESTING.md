# Testing Yaply

Use Node.js 22 and the checked-in npm lockfiles. The suite uses Node's built-in test runner and TypeScript already present in the project; no new dependencies or production code changes are required. Tests compile and execute actual source files. Unit tests isolate external services using explicit doubles, not production credentials.

## Commands

Run in `backend` or `frontend`:

```sh
npm ci # frontend: npm ci --legacy-peer-deps
npm test
npm run test:coverage
npm run test:integration
```

Backend integration requires an isolated PostgreSQL 16 database named `yaply_test`. **Never use production data or credentials.** Start a disposable instance (for example `docker run --rm --name yaply-test-db -e POSTGRES_USER=yaply -e POSTGRES_PASSWORD=test-only -e POSTGRES_DB=yaply_test -p 5432:5432 postgres:16`), then in the backend shell set:

```sh
export DATABASE_URL=postgresql://yaply:test-only@localhost:5432/yaply_test
export YAPLY_TEST_DATABASE=1
npx prisma generate
npx prisma migrate deploy
npm run test:integration
```

The integration test starts a local ephemeral HTTP server, creates an isolated user and transaction, exercises real Express, Prisma and JWT signing, races five exchanges, and removes its fixtures. It rejects databases not named `yaply_test` and requires explicit opt-in. The database must be disposable because application transaction startup cleans expired records. Frontend integration uses real React and JSDOM, with a stub Turnstile widget; it does not contact Cloudflare.

## Scope

- Backend: authentication bridge, OAuth state and approval, scoped authorization, comment Siteverify failure/timeout paths, moderation and spam rules.
- Frontend: browser-storage fallback, token handling, anti-framing headers; integration adds HTML sanitization and React verification lifecycle.
- Website (separate repository): embed origin/source validation, theme and link sharing, localization and credential-page security headers; integration verifies iframe construction.

CI runs independent jobs on pushes and pull requests, reports unit coverage, runs integration suites, checks frontend types and builds. Backend CI provisions PostgreSQL and applies checked-in migrations. No arbitrary coverage threshold is set yet; the native coverage output is for loaded files and transpiled code, not a whole-application coverage percentage. The VM embed test is not reliably represented in native coverage.

## Before release: real browser end-to-end checks

Use a staging publisher on a different origin, with staging OAuth accounts and Turnstile keys. Verify Chrome, Firefox and Safari (including mobile): login, registration, OAuth success/cancellation, blocked popups, denied third-party storage, concurrent embeds, comment/reply submission with Turnstile, token expiry, logout and dashboard sign-in. Verify that a forged parent message cannot inject a session. JSDOM is not a browser security test; these checks remain manual until a browser automation environment is provisioned.

## Test conventions

Use descriptive behavior-oriented names, assert observable outcomes and rejection paths, isolate time and network dependencies, and add a regression case for each bug. Run `npm test` locally before committing and keep CI green. Integration tests should use disposable resources and always clean up fixtures.
