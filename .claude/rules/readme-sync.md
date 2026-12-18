---
paths:
    - 'package.json'
    - '.env.example'
    - '.env.emulators'
    - '.github/**'
    - '.claude/**'
    - 'docs/**'
    - 'README.md'
---

# Keeping README.md in sync

`README.md` is a summary for visitors and new developers, about 2,000 to 2,500 words. It holds what someone needs to understand the app and get it running; everything else goes in `docs/`, with a link. When adding to the README, add one line, and cut or move something if it grows past that size.

**In the README:** what the app is, one short line per feature, the latest two or three shipped items, the stack, Quick Start on the emulators, the everyday scripts, basic Firebase setup, the `.env` table, folders (not files).

**In `docs/`:** `firebase.md` (rules, emulators, live-project scripts, service-account key, email links, App Check), `dev-container.md`, `ci-cd.md` (workflows, board, releases, hosting on Vercel), `testing.md`, `ai-assistance.md`, `local-https.md`.

Update them in the same change whenever you:

- Add, remove or rename an `npm run` script (README Scripts section, or `docs/firebase.md` for one that touches a live project)
- Add, remove or rename a `.env` variable (`.env.example` and the README Environment Variables table)
- Add, remove or rename a top-level folder, or a `src/` subfolder (README Folder Structure tree)
- Add or change a GitHub Actions workflow (`docs/ci-cd.md`)
- Add, remove or materially change a user-facing feature (README Features section)
- Add or restructure `.claude/` or `.github/` guidance files (`docs/ai-assistance.md`)
- Rename or move a section: update every link to it in the README, `docs/`, `.claude/` and `.github/`
- Change the README's About, Features, Stack or Status sections (the GitHub Project README too)

The Status refresh, Project README and status update at the end of a change are in `/finish-pr`.
