# Review instructions

Failure in this repo means a broken GitHub Pages subpath (`/repo/` assets 404 or blank page), lost local user data (IndexedDB schema or backup import/export regression), broken PWA offline caching (`manifest.webmanifest` / `sw.js`), broken delta-time teleprompter scrolling/mirroring, or weakened verification checks. Those are always Important.

- Every claim about behavior must cite a file and line number as evidence.
- If a bug is part of a repeated pattern, call out the pattern so every instance gets fixed.
- When `vite.config.ts`, `manifest.webmanifest`, `sw.js`, or asset URLs change, verify that subpath hosting (`VITE_BASE=/koubo-creator-studio/`) resolves all assets and icons cleanly.
- Skip lockfiles and anything `scripts/check.sh` / CI already verifies.
- Style and naming suggestions are a Nit. Report at most 5 Nits per review.
