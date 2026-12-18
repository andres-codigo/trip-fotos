# CI/CD Workflows

This project uses GitHub Actions to automate key development and monitoring tasks.

Every `uses:` in `.github/workflows` is pinned to a full commit SHA with the release tag as a trailing comment (`uses: actions/checkout@<sha> # v4.4.0`), because a tag can be moved. When adding or updating an action, resolve the SHA from the intended repository (not a fork) and keep the comment in step.

## 1. Vitest Unit Tests

- **Workflow File:** `.github/workflows/vitest-unit-tests.yml`
- **Triggers:**
    - On **pull requests** to `main` that change `src/**`, `scripts/**`, `.github/scripts/**`, `.claude/**/*.mjs`, `cypress/**`, `cypress.config.js`, `config/**`, `knip.json`, `.github/labels.json`, `.github/actions/**`, `package.json`, `package-lock.json`, `vite.config.js`, `vercel.json`, `firebase/**`, `.env.example` or this workflow file. Draft pull requests and release-please pull requests are skipped; a draft runs once, when it is marked ready for review.
    - Manually via **Actions → "Run workflow"**
- **Purpose:** Runs the full Vitest unit/integration test suite to ensure code quality.
- **Install scripts check:** Fails if `npm install-scripts ls` reports a package whose install script isn't covered by `package.json` `allowScripts`. Entries are pinned to a version, so a dependency bump (including a Dependabot PR) makes its entry stale and `npm ci` skips the script — e.g. the Cypress binary download. Fix it with `npm install-scripts approve <pkg>` and commit `package.json`.
- **Unused code:** `npm run knip` fails on a file, export or dependency nothing uses (config in `knip.json`); it runs before the suite, so the job also triggers on `cypress/**`, `config/**` and `knip.json`.
- **Merge Blocking:** Not a required check — see [Branch Protection](#-branch-protection). Don't merge a pull request whose run failed.

Runs `npm run vitest:coverage -- --run`, which executes the suite once with coverage — see [Scripts](../README.md#scripts) for other Vitest commands. The coverage report is uploaded only when the run fails, and kept for 7 days.

It also runs the drift checks in `.github/scripts/__tests__/drift.test.mjs`, which fail when a route in `PATHS` is missing from the `vercel.json` rewrites, a collection the store requests has no rule in `firebase/database.rules.json`, an npm script is missing from both the README Scripts section and [firebase.md](firebase.md#live-project-scripts) (or one they list is gone), or the README Environment Variables table drifts from `.env.example`. The last three trigger paths exist because the drift test reads those files. A README-only change does not trigger the job (Markdown is excluded), so a script entry deleted from the README alone is caught on the next code change; field-level rules still need the manual check below.

---

## 2. Cypress E2E Tests

- **Workflow File:** `.github/workflows/cypress-e2e.yml`
- **Triggers:**
    - On **push** to `main` and on **pull requests** to `main` that change `src/**`, `cypress/**`, `cypress.config.js`, `scripts/**`, `firebase/**`, `firebase.json`, `.env.emulators`, `index.html`, `public/**`, `package.json`, `package-lock.json`, `vite.config.js`, `.github/actions/**`, this workflow file, or the E2E runner (`.claude/skills/verify/run-e2e.mjs`, `spec-results.mjs`); one YAML anchor holds the list for both. Draft pull requests are skipped; a draft runs once, when it is marked ready for review.
    - Manually via **Actions → "Run workflow"**
- **Purpose:** Runs the Cypress end-to-end (E2E) specs against the local Firebase emulators, to verify user flows and integration with the backend services. Runs `npm run cy:run:e2e:emulators` — see [Scripts](../README.md#scripts).
- **Which specs run:** `Plan the E2E groups` ([`scripts/e2e-groups.mjs`](../scripts/e2e-groups.mjs)) picks them and writes its choice and the groups to the run summary.
    - **Pull requests** run only the specs the changed files can affect, with the same mapping `/verify` uses ([`cypress/impact.js`](../cypress/impact.js)): a change to one page runs that page's specs, plus the shared ones that cover it (such as `Navigation.cy.js`), and a changed spec runs itself. A `src/` file no area claims (the store, shared layout and UI, routing, Firebase services, constants) runs every spec, and so does any other watched file except the specs themselves, the live smoke spec, the `/ui-check` captures, `__tests__/` folders and the scripts no E2E run uses (`start-issue.mjs`): the Cypress support code, fixtures and config, the seed data and this planner, the emulator rules and config, the build and this workflow. A change that affects no spec (only tests, say) runs no group, and the check still passes.
    - **Pushes to `main`** and manual runs run every spec, so a scoped PR never leaves a spec unrun before release. A push run is not cancelled by a later merge. When it fails, the check on the `main` commit fails with an error naming the merge, and the run summary says to fix `main` before the next release PR merges.
    - **Release-please pull requests** are skipped: they change only the version and changelog, and every merge they release has already had its full run on `main`.
- **Emulator jobs:** up to three parallel jobs, `E2E group 1 of N` to `E2E group N of N`, each running its share of the specs against its own emulators; `Run Cypress E2E Tests (Firebase emulators)` waits for them and fails if the plan or any group failed, so the check name stays the same however many groups run. The planner uses one group per 40 recorded seconds of specs (a one-page change usually runs in one job), and splits the specs by the seconds each one took on the runner (longest first, each to the lightest group); its Vitest test fails until a new or removed spec's time is recorded there. A failure in one group lets the others finish; its screenshots and videos upload as `cypress-emulator-screenshots-group-N` and `cypress-emulator-videos-group-N`. The jobs need no secrets, so they run on every PR, Dependabot's included. Each installs Java (`actions/setup-java`, Temurin 21), caches `~/.cache/firebase/emulators` and the `npx` download of the pinned Firebase CLI (`~/.npm/_npx`) and sets the Firebase CLI to non-interactive (`CI`, no update check). Expect 20 to 40 seconds of emulator start-up on top of the run.
- **Live smoke job:** `Run Cypress Live Smoke Test` runs on pushes to `main` (and manual runs) only, never on a PR. It runs the one read-only spec in `cypress/e2e-live/` (sign in, read the travellers list) with the Firebase and `CYPRESS_USER_*` secrets, to catch drift the emulators cannot: keys, console settings, deployed rules and real token signing. The dev server is awaited with a `curl` retry loop (up to 60 seconds) rather than the Cypress action's URL ping, which gave up on the first unexpected connection error. The smoke test needs a dedicated account holding no real data, and no Storage lifecycle rule is set on its `images/<uid>/` prefix: the spec writes nothing, and an earlier 1-day rule deleted a real account's photos.

---

## 3. Cypress Component Tests

- **Workflow File:** `.github/workflows/cypress-component.yml`
- **Triggers:**
    - On **pull requests** to `main` that change `src/**`, `cypress.config.js`, `cypress/support/**`, `scripts/seed-emulators.mjs`, `package.json`, `package-lock.json`, `vite.config.js` or this workflow file. Draft pull requests and release-please pull requests are skipped; a draft runs once, when it is marked ready for review.
    - Manually via **Actions → "Run workflow"**
- **Purpose:** Runs Cypress component tests to verify individual React components in isolation. Runs `npm run cy:run:ct` — see [Scripts](../README.md#scripts).
- **Not scoped:** every PR runs the whole component suite. A component spec mounts its component with everything it imports (shared UI, hooks, the store, constants), so a folder mapping like `cypress/impact.js` would skip a spec whose child changed; scoping it safely needs an import graph, and the whole run takes about two and a half minutes.

---

## 4. GitHub Auto Label Pull Requests

- **Workflow File:** `.github/workflows/github-auto-label-prs.yml`
- **Triggers:**
    - On **pull_request_target** events (`opened`, `synchronize`, `reopened`, `edited`), so Dependabot PRs can be labelled too; only the base branch is checked out. Allowed by the [event policy](#pull-request-target-policy)
- **Purpose:** Gives each pull request one **type** label from its conventional-commit title (or branch prefix), e.g. `chore`, `fix`, `feature`, and the **area** labels whose paths its changed files match, e.g. `ui`, `testing`, `config`. Labels it no longer matches are removed; status labels and Dependabot's `javascript` are left alone. The rules live in [`.github/labels.json`](../.github/labels.json) — see [Labels](#labels).

---

## 5. GitHub Issue Intake

- **Workflow File:** `.github/workflows/github-issue-intake.yml`
- **Triggers:**
    - On **issue** events (`opened`, `reopened`, `edited`, `labeled`, `unlabeled`)
    - Manually via **Actions → "Run workflow"** (takes an issue number)
- **Purpose:** Adds new issues to the `Trip Fotos` GitHub Project in **Triage**, gives them the **type** label for their title prefix (`chore:` → `chore`; none without a prefix) and assigns the default assignee. Area labels arrive later from the PR that closes the issue. Editing an issue never changes its status. Runs queue per issue, so the `opened` and `labeled` events from creating a labelled issue do not race. Labels you add (`ready`, `in-progress`, `blocked`) move it across the board (see [Project Board Statuses](#project-board-statuses)). Label events sent by a bot are skipped by a job-level `if`, before a runner starts.

---

## 6. GitHub Project Item Lifecycle

- **Workflow File:** `.github/workflows/project-item-lifecycle.yml`
- **Triggers:**
    - On **pull_request_target** events (`opened`, `reopened`, `edited`, `ready_for_review`, `converted_to_draft`, `closed`). An `edited` event runs only when the PR body changed (a job-level `if`, so no runner starts for a title edit). Not `synchronize`: a push does not change the status, which `opened`, `ready_for_review` and `converted_to_draft` already set, and every run is billed a full minute. Allowed by the [event policy](#pull-request-target-policy)
- **Purpose:** Keeps the issues a pull request closes (`Closes #N`, one or more) in sync with the `Trip Fotos` GitHub Project lifecycle. The board has one card per piece of work: the issue, with its PRs under **Linked pull requests**. A PR with no linked issue gets a tracking issue; Dependabot PRs get none and appear as their own card instead. Merging removes the `in-progress` label from the issues it closes and, when it closes exactly one issue (a tracking issue included), copies the PR's type and area labels to it; a PR closing several issues leaves their labels alone.
- **Shared code:** the project and status-field IDs, the Status option IDs and the card helpers (find, add, set Status) live in `.github/scripts/project.mjs`, shared with Issue Intake and covered by Vitest. The Issue Intake logic itself lives in `.github/scripts/intake.mjs` (`run({ github, context, core, getOctokit })`); the workflow only wires the trigger and calls it, and `intake.test.mjs` pins every label-event path. The Project Item Lifecycle logic lives in `.github/scripts/lifecycle.mjs` the same way, with `lifecycle.test.mjs` pinning the PR open, ready, draft, merge, close and tracking-issue paths. A card is found through the issue's own project items, not by paging the whole board.
- **Secret (Optional but Recommended):** `PROJECT_AUTOMATION_TOKEN`
    - Used for Project v2 write operations when `github.token` does not have enough access.

### Token Rotation / Recovery Guide

If the workflow logs `Resource not accessible by integration`, check the runbook:

- `.github/project-automation-token.md`

The runbook includes expiry handling, recreation steps, secret update instructions, and post-rotation validation.

<a id="pull-request-target-policy"></a>

### `pull_request_target` event policy

From 2 December 2026 GitHub blocks `pull_request_target` in public repositories that have no Actions event policy of their own ([GitHub docs](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target#default-policy-for-pull_request_target)). The repository policy in [`.github/rulesets/allow-pull-request-target.json`](../.github/rulesets/allow-pull-request-target.json) allows it for the Auto Label and Project Item Lifecycle workflows only. Without it neither runs: PRs get no labels and their issues no longer move on the board.

They stay on `pull_request_target` because `pull_request` gives Dependabot PRs a read-only token and no secrets, so those PRs would get no labels or card. It is safe because both check out only the default branch's `.github` folder, run no PR code, use no cache, and read the PR title and branch as data inside `github-script`, never in a shell. Keep it that way: a step that checks out the PR head or runs its scripts would hand fork code a write token.

Prefer `pull_request` for a new workflow unless it needs a write token or secrets on Dependabot PRs. A new or renamed `pull_request_target` workflow must be added to the policy's `include` list, or it silently never runs. Applying the edit changes a repository setting, so ask the maintainer first. The existing policy's id is `15204`. To recreate the policy, or apply an edit, run as a repository admin (**Settings → Actions → Policies** shows it, and **Policy insights** lists blocked runs):

```bash
gh api -X POST repos/{owner}/{repo}/actions/policies --input .github/rulesets/allow-pull-request-target.json
# or, to update the existing policy:
gh api -X PUT repos/{owner}/{repo}/actions/policies/<id> --input .github/rulesets/allow-pull-request-target.json
```

---

<a id="project-board-statuses"></a>

### Project Board Statuses

Every Status is set by the two workflows above. Items also carry **Kind** (Epic / Feature / Bug / Chore / Deps / Test / Docs) and **Workstream** (Vue parity / Tooling & AI / Maintenance / Lean repo / Design system / E2E emulators) fields, set by hand.

| Status      | Meaning                                         | Moved there when                                                                                                                |
| ----------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Triage      | New, not yet assessed                           | An issue is opened                                                                                                              |
| Backlog     | Accepted, not scheduled                         | You add any label to a Triage issue whose Kind and Workstream are set, or reopen a Done issue                                   |
| Ready       | Queued, dependencies met                        | You add the `ready` label to a Backlog issue with no open blocker, or a linked PR is closed without merging                     |
| In progress | Being built                                     | You add the `in-progress` label to a Ready issue (an epic may come from Backlog), or a draft PR that closes the issue is opened |
| Blocked     | Waiting on a decision or an external dependency | You add the `blocked` label; removing it restores the status                                                                    |
| In review   | PR open for review                              | The PR is opened (not as a draft) or marked ready for review                                                                    |
| Done        | Merged                                          | The PR is merged; for an epic, you set it by hand when closing it ([Closing an epic](#closing-an-epic))                         |

While an issue has the `blocked` label its PR events leave it in Blocked; only a merge moves it on.

**Work is pulled in order: Triage → Backlog → Ready → In progress.** Triage is an inbox, not a work queue.

- **Assess (Triage → Backlog):** set **Kind** and **Workstream** on the board item, then add any label. A label on an issue missing either field leaves it in Triage and the workflow comments with what is missing.
- **Queue (Backlog → Ready):** add `ready`. Refused if the issue is still in Triage or has an open blocked-by link.
- **Start (Ready → In progress):** add `in-progress` before any PR exists. Refused from Triage, and from Backlog unless the issue is an epic.

A refused label is removed again with a comment saying why. The Issue Intake workflow enforces all of this. Removing `in-progress` restores the status. An issue that keeps the label returns to In progress, not Ready, when its PR is closed without merging, and a merge removes the label. A draft PR that closes the issue also moves it to In progress; that path is not guarded.

Epics (Kind = Epic, titled `Epic: ...`) group sub-issues in order. They are the one exception to Ready: they stay in Backlog until you add `in-progress` when the first sub-issue starts. An epic has no tracking PR or branch of its own; its work lands through its children. Older epics that carry an empty draft tracking PR close it unmerged as part of [Closing an epic](#closing-an-epic).

Order within an epic:

- Hard dependencies are **blocked-by** links on the issue (`POST /repos/{owner}/{repo}/issues/{n}/dependencies/blocked_by`). They show a marker on the issue and board but never change Status, so Blocked keeps its meaning above. Start the body of a dependent issue with `Do after #N.`
- Keep one `ready` issue per workstream. The workflow already refuses `ready` on an issue with an open blocker.

### Writing an issue

An issue body has a **Scope** checklist and a **Done when** list. When the work removes, renames or replaces something (a component, constant, selector, action type, persisted key, helper or doc), its Scope also lists every reference to the old thing, found by searching `src`, `cypress`, `scripts`, `config`, `.github` and `docs` (following aliases and destructures of the object it sits in), and its Done when gains a line that searching for the old names finds nothing. The same sweep runs again before review (`/finish-pr`). Its checks line reads "`/verify` passes": `/verify` already picks the gates the diff can affect, E2E included for routing, pages, the store, Firebase services and the E2E specs. Add `all` or `e2e` only when the change needs a gate that plan would skip, and say why.

### Findings batches

A finding met while working (see "Raise findings as they are found" in `.github/copilot-instructions.md`) that the user files for later goes into one of two batches, never an issue of its own:

- **Visual batch**: anything that changes how the app looks. One `fix/` or `enhancement/` issue and PR, with `/ui-check`; the issue links the design system and lists any redraw as a step, as filing never edits it.
- **Refactor batch**: code, docs and tooling with no visible change. One `refactor/` issue and PR, no `/ui-check`.

Filing writes no code and opens no branch. While a batch issue is open and not started, a new finding is appended to its Scope and the issue is retitled in the same edit so the title covers every item. Once it is started or merged, the next finding starts a new batch. Triage a new batch issue as any other (Kind and Workstream, then an area label after the first 60 seconds), unless the user asks to leave it in Triage. Its last Scope item is "Human review of all the changes; the PR will not be merged until the user approves", and it is never merged without that approval.

### Starting an issue

`node scripts/start-issue.mjs N` (the `/start-issue` skill) runs this sequence end to end, without asking, and prints one summary line. It applies to an issue just created for the work in hand too. This section is for the hard-blocker cases and manual recovery.

The script stops (exit 1) when the issue is Done, In review or In progress, has an open blocked-by link or `Do after` line, or Issue Intake refused a label (the label is gone and a comment says why; fix the cause and re-run, never move Status by hand). It exits 2 when Kind, Workstream or an area label must be chosen (`--kind`, `--workstream`, `--label`), or when `--model` (the session's model, for the first commit's Co-Authored-By trailer; left out, the commit has none) is not a name like "Claude Opus 5.5"; 3 when another issue in the workstream is already Ready, and 4 when an open `#N` follows "before" on the `Do after` line (it is probably what the issue unblocks; read the line, then re-run with `--ignore N` or treat it as a blocker). Every other `#N` on that line is a blocker.

The steps, for doing it by hand:

1. **Triage → Backlog:** set **Kind** and **Workstream** on the board item, then add an area label (any label triggers the move). Fields first, label second, because field edits fire no event.
2. **Backlog → Ready:** with no open blockers (`gh api repos/{owner}/{repo}/issues/N/dependencies/blocked_by --jq '[.[]|select(.state=="open")|.number]'`) and none named on the `Do after` line, add `ready`. Never add `ready` while the item is in Triage, and keep one Ready issue per workstream.
3. **Ready → In progress:** add `in-progress`, branch off `main` with the type prefix, make the first commit (`--allow-empty` if needed), push and open a draft PR with `Closes #N`.
4. **Confirm:** re-read the Status (`gh issue view N --json projectItems -q '.projectItems[].status.name'`).

For a just-created issue, the `opened` Issue Intake run takes 10 to 30 seconds to give the item its Triage Status. Only if the Status is still empty after about a minute, run `gh workflow run github-issue-intake.yml -f issue_number=N`. Labels given to `gh issue create --label` arrive inside the first 60 seconds and are ignored by design, so add an area label afterwards that is not already on the issue.

Epics skip step 3 and go from Backlog straight to In progress. Never run `start-issue.mjs` on an epic, because it would open a branch and draft PR. Set Kind, Workstream and an area label so the epic is in Backlog, add `in-progress`, then start its first child.

### Finishing an issue

Once the change passes `/verify` and the PR is ready for review:

**Deploy order:** merging deploys the app (Vercel builds `main`), so a PR that changes `firebase/database.rules.json`, `firebase/storage.rules` or the data's shape gets its rules and data in first. Before step 2, deploy the rules with `npm run firebase:rules` (when the Firebase CLI is not signed in, give the user the `!` login line from [Deploying](firebase.md#deploying)) and confirm it printed "Deploy complete", then run the PR's migration or backfill dry, check its counts and run it with `-- --write` (as `npm run public-trips:backfill` did for public trips), then merge. Rules go before the backfill: the new rules have to accept the old shape anyway, as the live app keeps writing it until the merge; the backfill runs through the Admin SDK, which the rules never block; and once it has written the new fields, the rules that know them are already live, so no client write to a backfilled record is refused (the old rules' `$other: false` refused the new fields when #895 (travel-style tags) merged before its deploy). The one exception is a rule that closes a path the live app still reads, such as the rule that closed `/travellers` to logged-out visitors: that deploy waits until the backfill has filled its replacement (see [Rebuilding the public trips](firebase.md#public-trips)).

1. Wait for the runs that marking it ready starts: for a few seconds `gh pr checks` still shows the draft-time runs as "skipping", which is not a pass. Run `node scripts/wait-for-ci.mjs <branch>` in the background straight after `gh pr ready` (Claude Code: `run_in_background`, so the session wakes once instead of polling turn by turn): it polls `gh run list` every 30s until every run created (or re-run) since a minute before it started is complete, then reads one run per workflow: the newest that ran outranks a skipped one the ready event started beside it, and a cancelled run a newer one replaced does not count, waits at least a minute so the ready event's runs are listed, prints one line naming any skipped workflows and exits 0 (all passed), 1 (a run failed, named with its run id) or 2 (no run started within 3 minutes, or 45 minutes passed). Pass `--since <ISO time>` when the ready event was longer ago. A push made just before `gh pr ready` starts draft-time runs that cancel the ready event's (shared concurrency group) and then skip, so after the last push wait until `gh run list --commit $(git rev-parse HEAD)` lists its runs as completed before marking ready. If the summary still names the test workflows as skipped, re-run the cancelled runs (`gh run rerun <id>`) and wait again: the script follows a re-run that started after `--since`, though its run was created before. Then check that every check passed (a skipped Dependabot job is fine; a test job that skips although the change touches its trigger paths is not). If a check fails, stop and report it.
2. Squash-merge (or rebase-merge a multi-commit PR whose commits are individually meaningful) and delete the head branch, then delete the merged local branch.
3. Run `node .claude/skills/verify/reset-checks.mjs cache`: a squash merge leaves `main` with the verified tree, so the old `/verify` and `/ui-check` ticks would still match.
4. Re-read the Status; the merge sets Done.

Two traps while a PR is open:

- **Close keywords:** `project-item-lifecycle.yml` matches `close`, `fix` or `resolve` (any tense) followed by `#N` anywhere in a PR body or commit message, not only a `Closes #N` line. A slice of a parent or epic writes "part of #N"; only the final slice carries a real `Closes #N`. Never put those words next to a parent or epic number in prose, or merging closes it and sets it Done.
- **Conflicts:** a conflicting PR runs no Vitest or Cypress checks, so a green list missing them means "conflict", not "passed".

### Closing an epic

When the last child issue is closed, and only then:

1. Tick every box in the epic's checklist.
2. Close the epic's draft tracking PR, if it has one, unmerged (`gh pr close <PR> --delete-branch`), with a note that the work landed through the children.
3. Close the epic as completed (`gh issue close <N> --reason completed`).
4. Set its Status to Done by hand. Closing a PR unmerged or an issue never sets Done, so no workflow does it (`gh project item-edit` on the Status field).

Field edit commands:

```bash
gh project field-list 2 --owner andres-codigo --format json
gh project item-list 2 --owner andres-codigo --limit 200 --format json -q '.items[]|select(.content.number==N)|.id'
gh project item-edit --project-id PVT_kwHOAybMeM4BCojE --id <item> --field-id <Kind or Workstream field id> --single-select-option-id <option id>
```

### Project README and status updates

The project's short description and README (Project > Settings) and its status updates are written by hand — no workflow touches them. Keep them current:

- **Status update** — post one after a PR merges that ships user-visible work, closes a backlog item or changes the "Next up" list, and when the overall status changes (On track / At risk / Off track). Keep it to one or two sentences: what shipped and what is next.
- **Project README** — edit it when the repo README's About, Features, Stack or Status sections change. Every PR refreshes the repo Status, so every PR also updates the Project README's **Recently shipped** line to match. Both carry the same latest two or three one-line, user-facing items, with no issue numbers, no test or process detail and no per-fix detail; replace the oldest when adding one, never append, as `CHANGELOG.md` has the history. It is edited with `gh`, outside git, so no PR diff shows it as missing: check it before marking the PR ready.
- **Short description** — edit it only if the app's purpose changes.

```bash
gh project edit 2 --owner andres-codigo --description "<text>" --readme "<markdown>"
gh api graphql -f query='mutation($p:ID!,$b:String!){createProjectV2StatusUpdate(input:{projectId:$p,status:ON_TRACK,body:$b}){statusUpdate{id}}}' -f p=PVT_kwHOAybMeM4BCojE -f b="<markdown>"
```

Fetch the current README first with `gh project view 2 --owner andres-codigo --format json`. Skip a status update for dependency bumps, test-only and docs-only merges.

---

## 7. GitHub Label Sync

- **Workflow File:** `.github/workflows/github-label-sync.yml`
- **Triggers:**
    - On **push** to `main` that changes `.github/labels.json` or `.github/scripts/labels.mjs`
    - Manually via **Actions → "Run workflow"** (a dry run by default, which only logs the plan)
- **Purpose:** Makes the repository's labels match `.github/labels.json`: creates and updates them, renames or merges retired ones listed under `replaced` (so issues and PRs keep the meaning), and deletes labels the file does not define.

<a id="labels"></a>

### Labels

[`.github/labels.json`](../.github/labels.json) is the single source of truth for labels. Every workflow above reads it through `.github/scripts/labels.mjs`, and none hard-codes a label name. To add, rename or recolour a label, or change which files map to an area, edit that file only; the sync workflow applies it when merged.

| Group  | Labels                                                                                                                                                   | Set by                                                      |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Type   | `feature`, `fix`, `enhancement`, `refactor`, `docs`, `test`, `chore` (the [branch prefixes](../CLAUDE.md#branches-and-issues))                           | Title or branch prefix — PR labeller and issue intake       |
| Area   | `ui`, `styling`, `redux/state`, `constants`, `utilities`, `firebase`, `assets`, `testing`, `documentation`, `dependencies`, `config`, `build/deployment` | Changed files — PR labeller; copied to the issue on merge   |
| Status | `ready`, `in-progress`, `blocked`                                                                                                                        | You — see [Project Board Statuses](#project-board-statuses) |
| Other  | `javascript`, `duplicate`, `script-reviewed`                                                                                                             | Dependabot / you                                            |

---

## 8. Release Please

- **Workflow File:** `.github/workflows/release-please.yml` (config in `config/release-please-config.json`, current version in `config/release-please-manifest.json`)
- **Triggers:** On **push** to `main`
- **Purpose:** Works out the version from the conventional-commit titles of the squash-merged PRs and keeps one release PR open. The release PR bumps `version` in `package.json` and `package-lock.json` and updates `CHANGELOG.md`; merging it tags the release and publishes a GitHub Release. While the app is 0.x, `feat:` and `feature:` bump the minor version; `enhancement:`, `fix:` and `perf:` bump the patch. `chore`, `docs`, `test` and `refactor` PRs are hidden from the changelog and do not release on their own. The type list is `changelog-sections` in `release-please-config.json`; a type missing from it is ignored.
- **History:** `bootstrap-sha` in the config starts the changelog at the commit tagged `v0.20.0`; earlier commits are ignored. Releases after that follow the tags.
- **Token:** The release PR is opened with `PROJECT_AUTOMATION_TOKEN` (see [Token Rotation](#token-rotation--recovery-guide)), because PRs opened with the default token do not trigger workflows. The test workflows skip release PRs (a version bump and changelog only; the code was tested on its own PR), so a release PR shows no test checks. Project Item Lifecycle skips branches starting `release-please--`, so a release PR gets no tracking issue.
- **Never edit `version` by hand.** After merging a `feat` or `fix` PR, merge the open release PR once its checks are green (a release PR has no test checks, so merge it when its other checks pass).

---

### Start-issue script guard

- **Workflow File:** `.github/workflows/start-issue-guard.yml`
- **Triggers:** pull request events that change `scripts/start-issue.mjs` or `scripts/__tests__/start-issue.test.js`
- **Purpose:** `/start-issue` runs that script with no permission prompt, and the test pins the commands it may run. A change to either fails this check until a person reviews the diff and adds the `script-reviewed` label; a new push removes the label again. The check is advisory (not a required status check), so do not merge while it is red.

## 🔒 Branch Protection

The **Protect main** repository ruleset (**Settings → Rules → Rulesets**) applies to `main`, with no bypass list:

- Changes must arrive through a pull request, merged by squash or rebase (no approvals required)
- Force-pushes and deleting the branch are blocked
- **No required status checks.** The test workflows skip pull requests that touch none of their files with `paths` filters, and skip drafts and release-please pull requests, and a required check that never runs would block those pull requests from merging

The ruleset is kept in [`.github/rulesets/protect-main.json`](../.github/rulesets/protect-main.json). To recreate it, or apply an edit, run as a repository admin:

```bash
gh api -X POST repos/{owner}/{repo}/rulesets --input .github/rulesets/protect-main.json
# or, to update the existing ruleset:
gh api -X PUT repos/{owner}/{repo}/rulesets/<id> --input .github/rulesets/protect-main.json
```

<a id="hosting-on-vercel"></a>

## Hosting on Vercel

Vercel deploys `main` from the GitHub repository, with the environment variables set in its dashboard. `vercel.json` controls how the production deployment responds:

- **Route allow-list** — only the app's known routes (`/authentication`, `/auth/action`, `/travellers`, `/travellers/:id`, `/travellers/:id/contact` (redirects to the thread), `/travellers/:id/edit`, `/register`, `/messages`, `/messages/:conversationId`, `/account`, `/privacy`, `/404`) are rewritten to the single-page app. Any other path falls through to `public/404.html` with a real `404` status, so crawlers do not see soft 404s. **When you add a route to `PATHS`, add it to the `rewrites` source in `vercel.json` too**, or it will 404 on a hard refresh in production.
- **Security headers** — `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` and `Cross-Origin-Opener-Policy` are set on every response. An enforced `Content-Security-Policy` limits scripts to the site itself and network requests to Firebase and the Photon and Open-Meteo city search. If you add a new third-party service (a CDN, an analytics provider or another Firebase product), add its origin to the matching directive in `vercel.json`, or the browser will block it. To trial a change safely, rename the header to `Content-Security-Policy-Report-Only` on a preview: violations are then logged to the console without blocking.
- **Caching** — fingerprinted build output in `/assets/` is cached for a year as `immutable`; fonts are cached for a week.

`public/` also holds `robots.txt`, `sitemap.xml`, `llms.txt`, `site.webmanifest` and `.well-known/security.txt`. These contain the production URL, so update them if the domain changes. `security.txt` has an `Expires` date that must be renewed before it passes.

## 🛠 Manual Triggers

Some workflows, like the **Vitest test runner**, can be manually executed from the GitHub UI:

1. Navigate to the **Actions** tab of the repository
2. Select the desired workflow (e.g., **"Run Unit Tests (Vitest)"**, **"E2E - Run Cypress Page Tests"**, or **"Component - Run Cypress Component Tests"**).
3. Click the **"Run workflow"** button on the right side
4. The workflow will be executed immediately (no input needed)

> This is useful for manually re-running workflows after configuration changes or failed automated runs.

---

## 📝 Summary Table

| Workflow Name                     | File                                           | Tests Type       | Triggered On        |
| --------------------------------- | ---------------------------------------------- | ---------------- | ------------------- |
| Vitest - Run Unit Tests           | `.github/workflows/vitest-unit-tests.yml`      | Unit/Integration | PR/Manual           |
| Cypress - Run E2E Page Tests      | `.github/workflows/cypress-e2e.yml`            | E2E              | Push/PR/Manual      |
| Cypress - Run Component Tests     | `.github/workflows/cypress-component.yml`      | Component        | PR/Manual           |
| GitHub - Auto Label Pull Requests | `.github/workflows/github-auto-label-prs.yml`  | Automation       | PR Target Events    |
| GitHub - Issue Intake             | `.github/workflows/github-issue-intake.yml`    | Automation       | Issue Events/Manual |
| GitHub - Project Item Lifecycle   | `.github/workflows/project-item-lifecycle.yml` | Automation       | PR Target Events    |
| GitHub - Label Sync               | `.github/workflows/github-label-sync.yml`      | Automation       | Push/Manual         |
| Release - Release Please          | `.github/workflows/release-please.yml`         | Automation       | Push                |
| Guard - start-issue script        | `.github/workflows/start-issue-guard.yml`      | Automation       | PR Events           |

---

> **Minutes:** Every job is billed in whole minutes, so the test workflows run only on ready pull requests that touch their files (see each trigger above), the Cypress jobs cache `~/.cache/Cypress` by lockfile, the shared `.github/actions/setup-node` action (Node, npm cache, Cypress binary cache, `npm ci`) does the setup for Vitest and the E2E jobs, with Vitest skipping the Cypress binary download (`CYPRESS_INSTALL_BINARY=0`), the component job leaves the install and caching to the Cypress action, and every job has a `timeout-minutes` so a hung run cannot use the 6-hour default.

> **Note:** Ensure all required environment variables and secrets are set in your repository settings for CI to work correctly. The Vitest, component and emulator jobs use no secrets (the first two set placeholder `VITE_FIREBASE_*` values, since neither suite reaches Firebase); only the live smoke job needs the `VITE_FIREBASE_*` and `VITE_DATABASE_URL` secrets plus `VITE_API_URL`, `VITE_API_KEY`, `VITE_BACKEND_BASE_URL` and `CYPRESS_USER_*`, and, once App Check is enforced, `VITE_APP_CHECK_SITE_KEY` and `VITE_APP_CHECK_DEBUG_TOKEN` (a debug token registered in Firebase Console > App Check > Manage debug tokens; the smoke job runs the dev server, which is the only build that reads it).
