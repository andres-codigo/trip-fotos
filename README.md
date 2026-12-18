# Trip Fotos

[![Cypress - Run Component Tests](https://github.com/andres-codigo/trip-fotos/actions/workflows/cypress-component.yml/badge.svg)](https://github.com/andres-codigo/trip-fotos/actions/workflows/cypress-component.yml)
[![Cypress - Run E2E Page Tests](https://github.com/andres-codigo/trip-fotos/actions/workflows/cypress-e2e.yml/badge.svg)](https://github.com/andres-codigo/trip-fotos/actions/workflows/cypress-e2e.yml)
[![Vitest - Run Unit Tests](https://github.com/andres-codigo/trip-fotos/actions/workflows/vitest-unit-tests.yml/badge.svg)](https://github.com/andres-codigo/trip-fotos/actions/workflows/vitest-unit-tests.yml)

## Contents

- [📘 About This Project](#about-this-project)
- [✨ Features](#features)
- [🚧 Status](#status)
- [🧱 Stack](#stack)
- [⚡ Quick Start](#quick-start)
- [🎯 Scripts](#scripts)
- [⚙️ Setup](#setup)
- [🤖 AI Assistance](#ai-assistance)
- [🧪 Testing and CI](#testing-and-ci)
- [📦 Build and Deployment](#build-and-deployment)
- [📁 Folder Structure](#folder-structure)
- [🧯 Troubleshooting](#troubleshooting)
- [📄 Licence](#licence)

<a id="about-this-project"></a>

## 📘 About This Project

Trip Fotos is a place to share and find popular travel destinations: travellers register a trip with a title, its dates, cities and photos, browse each other's trips and message one another. It began as a UI and functional conversion of the "Find a coach" project from the Udemy course _Vue - The Complete Guide (incl. Router & Composition API)_, and has since been rebuilt and extended well beyond it.

**Live:** [trip-fotos.vercel.app](https://trip-fotos.vercel.app)

<p>
  <img src="docs/screenshots/travellers-desktop.png" alt="The Travellers page on desktop: a row of filter pills for city, who with, trip kind and budget above two trip cards, each with the traveller, trip dates and where they are from and what they speak above the trip title, then a description, city and trip tags and a grid of photos" width="560">
  <img src="docs/screenshots/travellers-phone.png" alt="The Travellers page on a phone: a Filter button above one trip card per row, headed by the traveller and trip dates above its trip title, description, city and trip tags and photos, and the tab bar at the bottom" width="275">
</p>

Worth highlighting:

- **Rules as the security boundary** — the database and Storage rules, versioned in the repo, enforce ownership, verified email and limits on the server, whatever the app sends ([details](docs/firebase.md#security-rules)).
- **Tested at three layers** — Vitest, Cypress component tests and Cypress E2E specs against the local Firebase emulators, run in CI on pull requests.
- **AI-assisted development** — GitHub Copilot and Claude Code share one set of instructions, with hooks, skills and CI enforcing the quality gates ([the story](docs/ai-assisted-dev-story/README.md)).

<a id="features"></a>

## ✨ Features

- **Account** — email and password sign-up, email verification, password reset, and deleting the account with its trip, photos and inbox.
- **Trip registration** — title, dates, description, cities from a type-ahead search, optional tags, home country and languages, and up to 12 photos.
- **Photos** — drag-and-drop upload with compression and progress, alt text, a city per photo and a chosen order, the first being the cover.
- **Travellers** — a card grid filtered by city and trip tag, and a page per traveller with a full-screen, swipeable photo viewer.
- **Editing your trip** — change anything, undo a removed photo, and a prompt before unsaved changes are lost.
- **Messaging** — conversation threads with unread counts and delete with Undo; no email is shared.
- **Public preview** — logged-out visitors see a summary of every trip; full trips and messaging need sign-in, and posting needs a verified email.
- **Phones** — a bottom tab bar, pull to refresh and sheets that close on a swipe.
- **Accessibility** — skip link, landmarks and per-page titles, following [The Website Specification](https://specification.website), with WCAG 2.2 AA checks in the tests.
- **Privacy and security** — a public privacy policy, an enforced Content Security Policy and App Check.

<a id="status"></a>

## 🚧 Status

The app is live, and feature parity with the original Vue app is complete (epic [#274](https://github.com/andres-codigo/trip-fotos/issues/274)). Current work is polish, consistency and tooling rather than new features.

**Recently shipped** (full history in the [changelog](CHANGELOG.md))

- A quicker start for developers: the app runs from a fresh clone with no Firebase account, and this README is now a short summary
- A shorter address and a matching name: the app lives at trip-fotos.vercel.app, the code at github.com/andres-codigo/trip-fotos, and old links redirect
- Steadier city search: when its usual service is down, Register and Edit trip search a second one, and the same city is never added to a trip twice

**Blocked**

- [#321](https://github.com/andres-codigo/trip-fotos/issues/321) — ESLint 10, waiting on `eslint-plugin-react` support

<a id="stack"></a>

## 🧱 Stack

- **App:** [React](https://react.dev/) and [React Router](https://reactrouter.com/), built with [Vite](https://vite.dev/).
- **State:** [Redux Toolkit](https://redux-toolkit.js.org/), with [Redux Persist](https://github.com/rt2zz/redux-persist) keeping the travellers list between visits; the Firebase Auth SDK keeps the session.
- **Styling:** [Tailwind CSS](https://tailwindcss.com/) v4 (theme and utilities only, no preflight) with semantic tokens in `src/styles/tailwind.css`, `class-variance-authority` for variants, and [shadcn/ui](https://ui.shadcn.com/) components added with `npx shadcn@latest add`, then moved into the folder-per-component layout. There are no SCSS or CSS modules.
- **Back end:** Firebase [Realtime Database](https://firebase.google.com/docs/database), [Authentication](https://firebase.google.com/docs/auth), [Cloud Storage](https://firebase.google.com/docs/storage) and [App Check](https://firebase.google.com/docs/app-check) with reCAPTCHA Enterprise.
- **City search:** [Photon](https://photon.komoot.io) (OpenStreetMap data), falling back to [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) (GeoNames data).
- **Quality:** [Vitest](https://vitest.dev/), [Cypress](https://www.cypress.io/), [ESLint](https://eslint.org/), [knip](https://knip.dev/) for unused code, and [Prettier](https://prettier.io/) with `prettier-plugin-tailwindcss`.
- **Hosting:** [Vercel](https://vercel.com/), with cookieless Web Analytics and Speed Insights.

<a id="quick-start"></a>

## ⚡ Quick Start

Requires [Node.js](https://nodejs.org/) 24 (24.15 or later; see `.nvmrc`), npm and Java 21. This runs the app against local Firebase emulators, with no Firebase account or `.env` file:

```bash
git clone https://github.com/andres-codigo/trip-fotos
cd trip-fotos
npm install               # also installs Cypress and Vitest
npm run emulators         # keep this running
```

Then, in a second terminal in the same folder, load the sample data and start the app:

```bash
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000
export FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199
npm run emulators:seed
npm run dev -- --mode emulators    # http://localhost:3000
```

Log in as `one@example.com` (a traveller with a trip) or `standard@example.com` (no trip yet), both with the password `seed-password-1`. More on the [emulators and their data](docs/firebase.md#firebase-emulators).

To use your own Firebase project instead, follow [Setup](#setup).

A [VS Code Dev Container](.devcontainer/devcontainer.json) with Node, Java and the GitHub CLI is included, and also works from a terminal. Read [docs/dev-container.md](docs/dev-container.md) before the first start, as it mounts folders from your computer.

<a id="scripts"></a>

## 🎯 Scripts

```bash
# Start the development server
npm run dev

# Build for production, preview that build, or open a bundle-size report (https://localhost:3001/stats.html)
npm run build
npm run build:preview
npm run analyse

# Check with ESLint, fix and format, or only format with Prettier
npm run lint
npm run lint:fix
npm run format

# Find unused files, exports and dependencies (knip)
npm run knip

# Vitest: run once, watch, or with coverage
npm run vitest:run
npm run vitest:watch
npm run vitest:coverage

# Cypress component tests: headless or interactive
npm run cy:run:ct
npm run cy:open:ct

# Cypress E2E: headless against the emulators, or interactive
npm run cy:run:e2e:emulators
npm run cy:open:e2e

# Run one spec, as a component or E2E test depending on its path
npm run cy:run:auto [file-path]

# Start the Firebase emulators, then load the sample data from a second terminal (see Quick Start)
npm run emulators
npm run emulators:seed
```

The scripts that touch a live Firebase project (rules deploy, account deletion, the public trip backfill and the live smoke test) are in [docs/firebase.md](docs/firebase.md#live-project-scripts).

<a id="setup"></a>

## ⚙️ Setup

Only needed to run the app on your own Firebase project; [Quick Start](#quick-start) needs none of it.

1. **Create a project** in the [Firebase Console](https://console.firebase.google.com). Cloud Storage needs the [Blaze plan](https://firebase.google.com/pricing).
2. **Enable the products** under "Build": Realtime Database, Cloud Storage, and Authentication with the **Email/Password** sign-in method (leave **Email link (passwordless sign-in)** off).
3. **Register a web app** in the project, copy `.env.example` to `.env` and fill it in from the app's `firebaseConfig` ([variables](#environment-variables)).
4. **Deploy the security rules.** Copy `.firebaserc.example` to `.firebaserc`, replace `your-project-id` with your project's ID, then:

    ```bash
    npx firebase-tools login      # once
    npm run firebase:rules
    ```

5. **Start the app** with `npm run dev`.

[docs/firebase.md](docs/firebase.md) covers the rest: what the rules enforce, the email links, App Check and the service-account key.

<a id="environment-variables"></a>

### Environment Variables

| Variable                                      | Used for                                                                                                  |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `VITE_FIREBASE_*`, `VITE_DATABASE_URL`        | Firebase SDK (Auth, Realtime Database, Storage)                                                           |
| `VITE_BACKEND_BASE_URL`                       | Realtime Database REST calls                                                                              |
| `VITE_APP_CHECK_SITE_KEY`                     | App Check with reCAPTCHA Enterprise; App Check is off when it is empty                                    |
| `VITE_APP_CHECK_DEBUG_TOKEN` (development)    | Lets localhost and the live smoke test pass App Check; never in Vercel                                    |
| `VITE_API_URL`, `VITE_API_KEY`                | Firebase Auth REST API — profile updates, and the E2E sign-in intercepts                                  |
| `VITE_ROOT_URL`                               | Cypress `baseUrl`                                                                                         |
| `CYPRESS_USER_EMAIL`, `CYPRESS_USER_PASSWORD` | An existing test account the live smoke spec signs in with                                                |
| `VITE_OPEN` (optional)                        | `true` opens the browser when the dev server starts (not in the dev container, which sets `BROWSER=none`) |

`.env` is gitignored: never commit it. [`.env.emulators`](.env.emulators) is committed (no secrets) and holds the emulator values. When you add, rename or remove a variable, update `.env.example` and this table together.

### HTTPS for Local Development

Optional: with a self-signed certificate in `certs/`, `npm run dev` serves over HTTPS. See [docs/local-https.md](docs/local-https.md).

<a id="ai-assistance"></a>

## 🤖 AI Assistance

GitHub Copilot and Claude Code share one set of guidance: workspace rules in `.github/copilot-instructions.md` and `CLAUDE.md`, and one file per area in `.github/instructions/`. Scaffolding agents create components, pages, hooks and slices; hooks block a change without an issue and a commit without passing checks; and skills take an issue from the board to a merged pull request.

Details: [docs/ai-assistance.md](docs/ai-assistance.md). How it works in practice: the [AI-Assisted Development Story](docs/ai-assisted-dev-story/README.md).

<a id="testing-and-ci"></a>

## 🧪 Testing and CI

Vitest and Cypress component tests sit beside the code in `__tests__/` folders (store tests sit next to their slice), and E2E specs live in `cypress/e2e/`. GitHub Actions runs all three on pull requests that touch code; `main` runs the whole E2E suite after every merge, plus one read-only smoke test on the live project. Every change to `main` goes through a pull request.

Details: [docs/testing.md](docs/testing.md) (test layout and utilities) and [docs/ci-cd.md](docs/ci-cd.md) (workflows, project board, labels, releases and branch protection).

<a id="build-and-deployment"></a>

## 📦 Build and Deployment

`npm run build` writes the production build to `dist/`. Vercel deploys `main` from GitHub, with the environment variables set in its dashboard.

`vercel.json` holds the route allow-list, security headers and caching. A new route or third-party service must be added there, or it fails in production: see [Hosting on Vercel](docs/ci-cd.md#hosting-on-vercel).

<a id="folder-structure"></a>

## 📁 Folder Structure

```
./
├── .claude/            # Claude Code agents, hooks, rules, skills and shared settings
├── .devcontainer/      # VS Code Dev Container
├── .github/            # Workflows and their scripts, labels, rulesets, AI instructions and agents
├── .vscode/            # Shared VS Code editor settings
├── config/             # ESLint and release-please configuration
├── cypress/            # E2E specs, fixtures, support code and the screenshot check
├── docs/               # Detailed guides and README screenshots
├── firebase/           # Realtime Database and Cloud Storage security rules
├── public/             # Static assets, app icons, 404 page, robots.txt, sitemap and manifest
├── scripts/            # Emulator seed, live-project and repo maintenance scripts
└── src/
    ├── app/            # Main application component
    ├── assets/         # Fonts, SVGs and other static assets
    ├── components/     # Reusable React components
    ├── constants/      # Paths, copy, API, Firebase and other constants
    ├── pages/          # Page components for routing
    ├── services/       # Firebase and other external services
    ├── store/          # Redux store and slices
    ├── styles/         # Tailwind theme, tokens and global styles
    ├── testUtils/      # Vitest and Cypress test utilities
    └── utils/          # General utility functions
```

The `@/` alias for `src/` is set in `vite.config.js`; `jsconfig.json` repeats it for editor IntelliSense.

<a id="troubleshooting"></a>

## 🧯 Troubleshooting

- **`npm install` fails:** use Node.js 24 (24.15 or later; see `.nvmrc`).
- **Every page shows "Something went wrong":** the app has no Firebase backend. Follow [Quick Start](#quick-start), or fill in `.env` and restart `npm run dev` (Vite reads `.env` only at start-up).
- **The emulators do not start:** they need Java 21 and Node 24; the emulator tools refuse a newer Node.
- **`http://` rather than `https://`, or a certificate warning:** see [docs/local-https.md](docs/local-https.md#troubleshooting).

<a id="licence"></a>

## 📄 Licence

Released under the [MIT Licence](LICENSE).
