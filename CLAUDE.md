# Project Rules

Run `bash scripts/check.sh` to verify changes. CI runs the exact same script on every PR.

## What you cannot see from the code

- This app is deployed to GitHub Pages under a repository subpath via `VITE_BASE` (default `./`, production `/<repo-name>/`) and uses hash routing (`#/...`) so secondary routes never 404 on refresh. Keep all asset references relative or base-aware; root-absolute `/assets/...` URLs break production.
- All user data lives exclusively in browser IndexedDB (`koubo-creator-studio-db`) with zero backend server. Keep IndexedDB stores and `BackupPayload` (`schemaVersion`) backwards-compatible so existing users never lose scripts.
- Do not modify `scripts/check.sh`, `.claude/hooks/`, `.claude/settings.json`, or `tests/acceptance/` to make a failing check pass; if a check appears wrong, stop and report why.
- Do not push directly to `main` or merge PRs autonomously, because pushes to `main` trigger automatic GitHub Pages deployment.
