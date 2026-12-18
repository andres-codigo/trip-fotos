# Dev Container

The [Dev Container](../.devcontainer/devcontainer.json) has Node 24, Java 21 (for the Firebase emulators), the GitHub CLI and Claude Code, and installs the project's dependencies when it is created.

## Before the first start

It bind-mounts `~/.gitconfig`, `~/.config/gh` and `~/.claude` from the host, so set those up first: a missing one becomes an empty placeholder, and that tool is unauthenticated inside the container. Claude Code keeps its config inside `~/.claude` through `CLAUDE_CONFIG_DIR`, as a single-file mount breaks when it saves.

It also mounts `~/.config/trip-fotos/keys` read-only at `/home/vscode/keys` for the [service-account key](firebase.md#service-account-key), creating the host folder if it is missing.

## Outside VS Code

It also works from a terminal:

```bash
devcontainer exec --workspace-folder . bash
```

The ports are published, and the emulators listen on `0.0.0.0` in `firebase.json` so a published port reaches them. Git authenticates through `gh`.

## Browser

It sets `BROWSER=none`, so `npm run dev` does not try to open a browser the container lacks. Open <http://localhost:3000> on the host.
