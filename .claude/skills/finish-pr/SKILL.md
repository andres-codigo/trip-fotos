---
name: finish-pr
description: Finish a change end to end (README Status and Project README, ready for review, poll CI, merge, prune, release PR, status update). Use when the work is done and passes /verify, or on "finish", "merge" or "ship" for the current PR.
argument-hint: '[PR number]'
---

# Finish PR

Finish the PR for the current branch (or `$ARGUMENTS`), yourself and without asking. Stop and report only when a check fails or a visual question is open.

## Before marking ready

1. `/verify` has passed on the current code, and a UI-affecting change has had `/ui-check`.
1. Nothing is left for the user to settle: compare the issue's Scope and Done when with what was built, and list every choice the issue did not settle, any conflict between them, and every finding of the change, including those already raised ([Raise findings as they are found](../../../.github/copilot-instructions.md)). If there is one, ask (AskUserQuestion) and hold the merge until it is answered. The post-merge report holds outcomes only, never "decisions for you".
1. Nothing the diff removes, renames or replaces is left with no users: run the search in [Remove what a change leaves unused](../../../.github/copilot-instructions.md) for each old name and delete what it orphaned (then `/verify` again).
1. README Status refreshed (Dependabot PRs excepted): add what shipped to Recently shipped as one user-facing line (5–7 lines in all, no issue numbers, no test or process detail; developer tooling stays one line; replace the oldest, never append), drop closed issues from Next up. Version bumps are automatic: never edit `version`.
1. Project README's Recently shipped matches, via `gh project edit` ([how](../../../docs/ci-cd.md#project-readme-and-status-updates)). It is outside git, so no diff shows it missing.
1. The PR title is a conventional-commit title: `feat:`/`feature:` bumps minor; `enhancement:`, `fix:`, `perf:` bump patch; `chore`, `docs`, `test`, `refactor` do not release.

## Merge

Before the merge, when `git diff --name-only main...HEAD` lists `firebase/database.rules.json` or `firebase/storage.rules`, or the diff changes the data's shape (new or renamed database fields, a backfill or migration script): deploy the rules with `npm run firebase:rules` (when the Firebase CLI is not signed in, give the user the `!` login line and wait), confirm it printed "Deploy complete", run the PR's backfill or migration dry, check its counts, run it with `-- --write`, and only then merge. Order and reason: [Deploy order](../../../docs/ci-cd.md#finishing-an-issue).

Follow [Finishing an issue](../../../docs/ci-cd.md#finishing-an-issue): after the last push, wait until `gh run list --commit $(git rev-parse HEAD)` lists the push's runs as completed, then mark ready, wait for the runs the ready event starts (the draft-time "skipping" rows are not a pass: run `node scripts/wait-for-ci.mjs <branch>` with `run_in_background` straight after marking ready and wait for its one-line result, never polling by hand), check every check is green, merge, delete the head and merged local branches, re-read the Status.

- A rebase that needs a force-push: auto mode blocks it, so give the user `! git push --force-with-lease origin <branch>` straight away (or merge `main` in instead, which needs none), and check CI with one-off `gh pr checks <N>`, not `--watch`.
- **Squash-merge** by default; **rebase-merge** multi-commit PRs whose commits are individually meaningful. Merge commits are disabled.

## After merging

- Run `node .claude/skills/verify/reset-checks.mjs cache`: a squash merge leaves `main` with the verified tree, so the old `/verify` and `/ui-check` ticks would still match.
- With `main` pulled, run `node .claude/skills/ui-check/promote.mjs`: it moves the `/ui-check` branch shots nothing has changed since into `main`, so the next check need not retake them.
- A releasing PR (a `feat`, `feature`, `enhancement`, `fix` or `perf` title): merge the open release-please PR once its checks are green, or it has none ([details](../../../docs/ci-cd.md#8-release-please)). Release PRs skip the test jobs, so check them with one `gh pr checks <N>` and merge when every row is pass or skipping; do not run `wait-for-ci.mjs` for them.
- Asked how CI is going: run `gh pr checks <N>` and answer from it, never from a background wait that has not returned.
- A PR that shipped user-visible work or changed Next up: post a Project status update.
- The merged issue has `Due #N` chips in the design system: flip them to `Agreed #N`, mark its row Done in the Review Status artifact with the issue's close date (`gh issue view <N> --json closedAt`), move the row to the top of the Done rows, and run the review check, all as [/design-change](../design-change/SKILL.md) says.
- The merged issue lists [Trip Fotos showcase](https://claude.ai/artifact/1SoJQeivwXpHnf4J5LMimT) shots: with `main` pulled, retake them from a local dev server (`npm run dev`, on the live project) at the showcase's widths, never from the live site or a production build: an automated browser cannot pass reCAPTCHA, and only the dev server reads the App Check debug token in `.env`, so once App Check is enforced any other capture comes out empty. The capture scripts in the gitignored `__tmp/_for-claude/showcase-tools/` point at `https://localhost:3000`. Then republish the showcase (it is public: pass `shared_live` "public"), then tick its Showcase scope item.
    - Sign in from the gitignored `__tmp/_for-claude/shot.env` (`SHOT_ENV`), never `.env`; if it is gone, ask the user to run `bash __tmp/_for-claude/make-shot-env.sh`. The test account's real email never appears in a shot: before each screenshot the capture swaps it on the page for `bohumil@example.com`. Never change the account, and never blur.
    - Show the user the shots before republishing.
    - Then re-render the social media images in the gitignored `__tmp/_for-claude/social-media/` from the same shots, leaving its `.txt` alone. The slides' copy follows the showcase's, and they are numbered in the showcase's section order: renumber when a section is added. The card doubles as the showcase's `thumb.png`.
- Prune Claude's memory: remove the merged issue from the queue note and delete any progress note for it, keeping only a lesson or standing decision it produced.
- Refresh the next-issues list in all three places: the queue note, README Status "Next up" and the Project README "Next up" line (drop closed issues). Check blocked-by links, the `Do after` line and the whole body before naming an item next.
- The last child of an epic ends with [Closing an epic](../../../docs/ci-cd.md#closing-an-epic).

## Then stop

Tell the user it is merged, with the refreshed next-issues list, and stop: the next issue starts in a new session, even inside an epic. Do not run `/start-issue` for it.
