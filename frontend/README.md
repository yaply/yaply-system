# Yaply · Embedded frontend

The Next.js application that renders Yaply discussions and hosts standalone authentication pages. It communicates with the shared Express API in `../backend`.

See the [main repository README](../README.md) for the architecture, service configuration and deployment instructions.

## Local development

Use Node.js 22. From this directory:

```bash
npm ci --legacy-peer-deps
cp .env.example .env.local
npm run dev
```

Start the backend separately and configure its URL and public Turnstile keys in `.env.local`.

## Key paths

- `src/app/embed/comments/` — comment interface, replies, verification and session handling.
- `src/app/auth/` — standalone authentication routes.
- `tests/` — session and DOM tests.

## Quality checks

```bash
npm test
npm run test:coverage
npm run test:integration
npx tsc --noEmit
npm run build
```

See [TESTING.md](../TESTING.md) and [AUTH_BRIDGE.md](../AUTH_BRIDGE.md) for details.
