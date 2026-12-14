# Project Automation Token Runbook

This repository uses the optional `PROJECT_AUTOMATION_TOKEN` secret for GitHub Project v2 write operations in `.github/workflows/project-item-lifecycle.yml`.

## When To Rotate

Rotate the token when any of the following happens:

- The token is close to expiry.
- The token has expired.
- You suspect token leakage.
- A maintainer with token ownership leaves the team.

## Recreate The Token

1. Open <https://github.com/settings/tokens>.
2. Create a new classic token.
3. Give it a clear name, for example `Trip Fotos project automation`.
4. Set an expiry date according to your policy.
5. Grant required scopes:

- `project`
- `repo` (`public_repo` is enough on a public repository) — also needed by the Release Please workflow to open and update its release PR

6. Generate the token and copy it immediately.

## Update The Repository Secret

1. Open repository settings for Actions secrets:

- <https://github.com/andres-codigo/trip-fotos/settings/secrets/actions>

2. Create or update the secret named `PROJECT_AUTOMATION_TOKEN`.
3. Paste the new token value.
4. Save.

## Validate After Rotation

1. Trigger a `pull_request_target` event (open, reopen, mark ready, or close a PR; a push does not run this workflow).
2. Confirm `GitHub - Project Item Lifecycle / sync-project-lifecycle` succeeds.
3. Confirm PR/issue items are added or updated in project `Trip Fotos`.

## Failure Signal

If the workflow logs `Resource not accessible by integration`, token permissions are missing or the secret is not available to the workflow run.

If the workflow does not run at all, or its run shows as blocked by a policy, the token is not the cause: the `pull_request_target` event policy is missing or no longer includes this workflow. See [`pull_request_target` event policy](../docs/ci-cd.md#pull-request-target-policy).
