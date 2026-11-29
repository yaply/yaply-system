<div align="center">
  <a href="https://yaply.net"><img src="docs/assets/yaply-wordmark.svg" alt="Yaply — The commenting platform" width="860" /></a>
  <h3>everything you need to bring conversations to your website.</h3>
  <p>
  <a href="https://github.com/Shikiiii/disqus-alternative/actions/workflows/ci.yml"><img alt="CI and tests" src="https://img.shields.io/github/actions/workflow/status/Shikiiii/disqus-alternative/ci.yml?branch=main&style=flat-square&logo=githubactions&logoColor=white&label=CI%20%2F%20tests" /></a>
  <a href="https://github.com/Shikiiii/disqus-alternative/commits/main/"><img alt="Last update" src="https://img.shields.io/github/last-commit/Shikiiii/disqus-alternative/main?style=flat-square&color=8b5cf6&label=last%20update" /></a>
  <a href="https://github.com/Shikiiii/disqus-alternative/issues"><img alt="Open issues" src="https://img.shields.io/github/issues/Shikiiii/disqus-alternative?style=flat-square&color=64748b" /></a>
  <a href="https://github.com/Shikiiii/disqus-alternative/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/Shikiiii/disqus-alternative?style=flat-square&color=eab308" /></a>
  <a href="https://github.com/Shikiiii/disqus-alternative/graphs/contributors"><img alt="Contributors" src="https://img.shields.io/github/contributors/Shikiiii/disqus-alternative?style=flat-square&color=64748b" /></a>
  <a href="https://github.com/Shikiiii/disqus-alternative/blob/main/LICENSE"><img alt="License" src="https://img.shields.io/github/license/Shikiiii/disqus-alternative?style=flat-square&color=64748b" /></a>
  </p>
  <p>
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-087ea4?style=flat-square&logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind%20CSS-0891b2?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-43853d?style=flat-square&logo=nodedotjs&logoColor=white" />
  <img alt="Express" src="https://img.shields.io/badge/Express-333333?style=flat-square&logo=express&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169e1?style=flat-square&logo=postgresql&logoColor=white" />
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-2d3748?style=flat-square&logo=prisma&logoColor=white" />
  </p>
  <p><a href="https://yaply.net"><strong>Visit Yaply</strong></a> &nbsp;·&nbsp; <a href="#features">Features</a> &nbsp;·&nbsp; <a href="#getting-started">Quick start</a> &nbsp;·&nbsp; <a href="#development">Development</a></p>
</div>

---

## about :::

Yaply is an embeddable commenting system designed to make discussions fast, easy to integrate and enjoyable to use. It gives publishers a dedicated discussion space without having to build their own comment infrastructure.

This repository contains the embedded comment interface and the shared backend for the entire Yaply platform. The public website and publisher dashboard are maintained in the companion [`yaply-website`](https://github.com/yaply/yaply-website) repository.

> **In active development.** Integration and browser-level validation are still required before release.

## Features

| **For readers** | **For publishers** |
| :--- | :--- |
| Threaded conversations & nested replies | Website and discussion management |
| Votes, comment sharing & rich attachments | Reports, bans & moderation history |
| Spoiler handling & theme-aware UI | Automated word filters & spam rules |
| Standalone login & social sign-in | Analytics & configurable rules |

<!-- Add product screenshots here when ready.
![Embedded discussion](docs/screenshots/comments.png)
![Dark theme](docs/screenshots/comments-dark.png)
![Standalone authentication](docs/screenshots/authentication.png)
-->

## getting started :::

**Prerequisites:** Node.js 22, npm, PostgreSQL and a shell supporting the repository's build commands (Linux, macOS or WSL). Obtain the companion website repository if you want to run the full platform.

### 1. start the api :::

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

### 2. start the comment frontend :::

In a second terminal, from the repository root:

```bash
cd frontend
npm ci --legacy-peer-deps
cp .env.example .env.local
npm run dev
```

The frontend is available at `http://localhost:3000`. To exercise a discussion, supply a valid comment-section identifier or integrate a registered website through the companion dashboard.

<details>
<summary><strong>Environment & integration configuration</strong></summary>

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

</details>

## authentication & security :::

Credential entry takes place in a top-level Yaply tab, rather than in the third-party iframe. The iframe starts a short-lived authentication transaction, retains a private verifier, polls the API and redeems the approved transaction once. Embedded tokens are scoped separately from dashboard sessions. Comment submissions use visible Turnstile verification with server-side validation.

The implementation also includes anti-framing headers on authentication pages, validated OAuth state, and origin/source checks for embed messages. These controls reduce risk but do not eliminate phishing or replace a security review.

Read [AUTH_BRIDGE.md](AUTH_BRIDGE.md) for the transaction lifecycle, deployment requirements and known limitations.

## development :::

The embedded interface and shared API live here. The companion website provides the dashboard and embed loader.

<details>
<summary><strong>Repository structure & technology stack</strong></summary>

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

### technology stack :::

| Layer | Technologies |
| --- | --- |
| Embedded UI | Next.js 15, React 19, TypeScript, Tailwind CSS 4 |
| API | Express 4, TypeScript, Node.js |
| Persistence | PostgreSQL, Prisma 6 |
| Authentication | JWT, bcrypt, Google / Discord / Facebook OAuth |
| External services | Cloudflare Turnstile, R2, SMTP, Stripe |
| Quality | Node.js test runner, JSDOM, GitHub Actions |

</details>

### testing :::

Run these commands separately in `backend/` and `frontend/`:

```bash
npm test                    # Unit and regression tests
npm run test:coverage       # Native Node coverage report
npm run test:integration    # Integration tests
```

Backend integration tests require an isolated PostgreSQL database named `yaply_test` and explicit opt-in. Never run them against production. The frontend integration suite uses React and JSDOM with a stub verification widget. CI runs coverage, integration checks and builds; real cross-origin browser testing remains a release requirement.

See [TESTING.md](TESTING.md) for exact database setup, scope and release checks.

<details>
<summary><strong>Deployment</strong></summary>

Build the backend with `npm run build` and start it with `npm start` from `backend/`. Apply migrations and regenerate Prisma before building. Build and start the frontend with the same commands from `frontend/`. Deploy the companion website and embed script together with compatible API/frontend versions; purge cached embed scripts after changes. Use HTTPS and production secrets.

</details>

## contributing ❤️ :::

Keep changes focused, add regression tests for bug fixes, run the relevant test suites and review security-sensitive changes across both repositories before merging. See [TESTING.md](TESTING.md) for conventions.

## license :::

Released under the [MIT License](LICENSE).

---

<div align="center"><sub>Made for better conversations. &nbsp;·&nbsp; <a href="https://yaply.net">yaply.net</a></sub></div>

<div align="center"><sub>created by <a href="https://github.com/Shikiiii">ceco</a> & <a href="https://github.com/artixi-a">marko</a> with ❤️💕
