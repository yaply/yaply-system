<div align="center">
  <a href="https://yaply.net"><img src="docs/assets/yaply-wordmark.svg" width="320" alt="Yaply logo" /></a>
  <h1>Yaply · Comment Platform</h1>
  <p><strong>Better conversations, anywhere on the web.</strong></p>
  <p><img src="https://img.shields.io/badge/Next.js-15-191825?style=flat-square" alt="Next.js 15" /> <img src="https://img.shields.io/badge/React-19-087EA4?style=flat-square" alt="React 19" /> <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square" alt="TypeScript" /> <img src="https://img.shields.io/badge/Express-4-191825?style=flat-square" alt="Express" /> <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square" alt="PostgreSQL" /> <img src="https://img.shields.io/badge/License-MIT-2E8555?style=flat-square" alt="MIT license" /></p>
  <p><a href="#features">Features</a> · <a href="#architecture">Architecture</a> · <a href="#getting-started">Getting started</a> · <a href="#testing">Testing</a></p>
</div>

---

Yaply is an embeddable commenting system designed to make discussions fast, easy to integrate and enjoyable to use. It gives publishers a dedicated discussion space without having to build their own comment infrastructure.

This repository (historically named `disqus-alternative`) contains the embedded comment interface and the shared backend for the entire Yaply platform. The public website and publisher dashboard are maintained in the companion `yaply-website` repository.

> **Project status:** In active development. The repository includes automated tests and security controls, but production readiness still depends on integration and browser-level validation.

## Features

| Discussion experience | Publisher controls |
| --- | --- |
| Threaded comments and nested replies | Website and comment-section management |
| Voting, reactions and comment sharing | Reports, bans and moderation history |
| Attachments and spoiler handling | Automated flagging, word filters and spam rules |
| Theme-aware embedded interface | Configurable participation and attachment rules |
| Email/password and social authentication | Analytics and activity tracking |

## Architecture

```mermaid
flowchart LR
    P[Publisher website] --> S[Embed script]
    S --> F[Comment iframe / Next.js]
    F --> A[Shared Express API]
    W[Yaply website and dashboard] --> A
    F --> T[Standalone authentication tab]
    T --> A
    A --> D[(PostgreSQL / Prisma)]
    A --> C[Cloudflare Turnstile]
    A --> R[Cloudflare R2]
```

| Application | Responsibility | Local port |
| --- | --- | --- |
| `frontend/` | Embedded discussions and standalone authentication | 3000 |
| `backend/` | API, persistence, authentication and moderation | 4000 |
| `yaply-website` | Companion landing page, dashboard and embed loader | 3001 |

### Repository layout

```text
.
├── backend/
│   ├── prisma/                  # Schema and database migrations
│   ├── src/
│   │   ├── api/                 # Auth, comments, reactions, users, websites, admin
│   │   ├── middleware/          # Request authentication and middleware
│   │   ├── cron/                # Scheduled jobs
│   │   └── templates/           # Server-side templates
│   └── tests/                   # Unit and integration tests
├── frontend/
│   ├── src/app/embed/comments/  # Embedded discussion interface
│   ├── src/app/auth/            # Standalone authentication pages
│   └── tests/                   # Session and DOM regression tests
├── .github/workflows/           # Continuous integration
├── AUTH_BRIDGE.md               # Authentication design and deployment
└── TESTING.md                   # Testing guide
```

### Technology stack

| Layer | Technologies |
| --- | --- |
| Embedded UI | Next.js 15, React 19, TypeScript, Tailwind CSS 4 |
| API | Express 4, TypeScript, Node.js |
| Persistence | PostgreSQL, Prisma 6 |
| Authentication | JWT, bcrypt, Google / Discord / Facebook OAuth |
| External services | Cloudflare Turnstile, R2, SMTP, Stripe |
| Quality | Node.js test runner, JSDOM, GitHub Actions |

## Getting started

**Prerequisites:** Node.js 22, npm, PostgreSQL and a shell supporting the repository's build commands (Linux, macOS or WSL). Obtain the companion website repository if you want to run the full platform.

### 1. Start the API

From the repository root:

```bash
cd backend
npm ci
cp .env.example .env
```

Create a local PostgreSQL database and update `DATABASE_URL` in `.env`. Replace example credentials and secrets before use. Then run:

```bash
npx prisma generate
npx prisma migrate deploy
npm run dev
```

The API defaults to `http://localhost:4000` with the supplied example configuration.

### 2. Start the comment frontend

In a second terminal, from the repository root:

```bash
cd frontend
npm ci --legacy-peer-deps
cp .env.example .env.local
npm run dev
```

The frontend is available at `http://localhost:3000`. To exercise a discussion, supply a valid comment-section identifier or integrate a registered website through the companion dashboard.

### 3. Configure integrations

Use the checked-in [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example) as the complete starting point.

| Configuration | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection |
| `PORT`, `FRONTEND_URL`, `LANDING_PAGE_URL` | API port and trusted application origins |
| `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET` | Private token signing secrets |
| `GOOGLE_*`, `DISCORD_*`, `FACEBOOK_*` | OAuth credentials and callback URLs |
| `TURNSTILE_SECRET_KEY`, `ADD_COMMENTS_TURNSTILE_SECRET_KEY` | Server verification keys |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_ADD_COMMENT_TURNSTILE_SITE_KEY` | Public widget keys |
| `NEXT_PUBLIC_BACKEND_URL`, `NEXT_PUBLIC_LANDING_PAGE_URL` | Frontend service URLs |
| `R2_*`, SMTP settings, `STRIPE_*`, `ADMIN_KEY` | Storage, email, billing and admin configuration |

OAuth redirect URIs must point to the API's `/api/auth/oauth/{provider}/callback` routes (port 4000 for the default local API), not the comment frontend. Configure the comment Turnstile widget in Managed mode. Never commit real secrets or put private keys in `NEXT_PUBLIC_*` variables.

## Authentication & security

Credential entry takes place in a top-level Yaply tab, rather than in the third-party iframe. The iframe starts a short-lived authentication transaction, retains a private verifier, polls the API and redeems the approved transaction once. Embedded tokens are scoped separately from dashboard sessions. Comment submissions use visible Turnstile verification with server-side validation.

The implementation also includes anti-framing headers on authentication pages, validated OAuth state, and origin/source checks for embed messages. These controls reduce risk but do not eliminate phishing or replace a security review.

Read [AUTH_BRIDGE.md](AUTH_BRIDGE.md) for the transaction lifecycle, deployment requirements and known limitations.

## Testing

Run these commands separately in `backend/` and `frontend/`:

```bash
npm test                    # Unit and regression tests
npm run test:coverage       # Native Node coverage report
npm run test:integration    # Integration tests
```

Backend integration tests require an isolated PostgreSQL database named `yaply_test` and explicit opt-in. Never run them against production. The frontend integration suite uses React and JSDOM with a stub verification widget. CI runs coverage, integration checks and builds; real cross-origin browser testing remains a release requirement.

See [TESTING.md](TESTING.md) for exact database setup, scope and release checks.

## Deployment

Build the backend with `npm run build` and start it with `npm start` from `backend/`. Apply migrations and regenerate Prisma before building. Build and start the frontend with the same commands from `frontend/`. Deploy the companion website and embed script together with compatible API/frontend versions; purge cached embed scripts after changes. Use HTTPS and production secrets.

## Screenshots

<!-- Optional: uncomment after adding real screenshots.
![Embedded discussion](docs/screenshots/comments.png)
![Dark theme](docs/screenshots/comments-dark.png)
![Standalone authentication](docs/screenshots/authentication.png)
-->

Screenshots will be added as the interface evolves.

## Contributing

Keep changes focused, add regression tests for bug fixes, run the relevant test suites and review security-sensitive changes across both repositories before merging. See [TESTING.md](TESTING.md) for conventions.

## License

Released under the [MIT License](LICENSE).

---

<div align="center"><sub>Yaply · Built for better conversations.</sub></div>
