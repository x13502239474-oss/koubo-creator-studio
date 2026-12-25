---
name: verify
description: Run and verify Koubo Creator Studio from a fresh build like a real user before opening a PR.
---

# Verify

Run these steps after any non-trivial change and include the actual command output in your final summary / PR description.

1. Run the deterministic check entrypoint:
   ```bash
   bash scripts/check.sh
   ```
2. Start the built app locally without a GUI screen:
   ```bash
   npx vite preview --host 127.0.0.1 --port 4173
   ```
3. Verify the real rendered entry and at least one negative/edge path:
   - Fetch `http://127.0.0.1:4173/koubo-creator-studio/` and confirm HTTP 200, `<title>口播大师 · Creator Studio</title>`, and valid `manifest.webmanifest` / `sw.js`.
   - Test an error/fallback path (e.g., invalid JSON backup import rejected with clear error message, or camera permission denied gracefully switching to pure teleprompter mode).
4. Stop the preview server cleanly and report the exact commands run and observed output.
