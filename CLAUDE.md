# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is
"Mój Czas": an Android time tracker. All UI and docs are in Polish. It has no build tooling, no package.json and no linter. The only tests cover the pure functions in the `// <stats-core>`, `// <categories-core>` and `// <backup-core>` blocks of `app/index.html` (backup-core is tested in `tests/backup.test.mjs`, together with categories-core): `TZ=Europe/Warsaw node --test tests/*.test.mjs` (Node 22+, no dependencies). The whole app lives in `app/index.html` (inline CSS + JS), plus PWA files (`manifest.json`, `sw.js`, icons).

## Local preview
```bash
python3 -m http.server 8000 -d app          # real app (persists to localStorage)
# demo exactly as Pages builds it (writes _site/):
.github/scripts/assemble-site.sh && python3 -m http.server 8000 -d _site
```
The walkthrough screenshots in `site/img/` were captured with Playwright from `/demo/` at a 390×780 viewport. Regenerate them when the UI changes. Headless Chromium needs an emoji font (Noto Color Emoji) or the icons render as boxes.

## Architecture: one source, three outputs
On every push to `main`, `app/` is turned into:
1. **APK** (`.github/workflows/build-apk.yml`). CI generates the Capacitor project from scratch (`npm init`, install `@capacitor/{core,cli,android,app,filesystem,share}@9` on Node 24, `cap init --web-dir=app`, `cap add android`). `android/` and `package.json` are never committed. CI computes the version as the highest existing release tag `v<SERIES>.<n>` plus 1 (`.0` if there is none). The version goes into the app, the APK `versionName` and the release tag. `versionCode` is `run_number`, so it always increases. CI then publishes a GitHub Release with `MojCzas.apk`. The stable download URL is `releases/latest/download/MojCzas.apk`. To start a new series, edit `SERIES:` in the workflow. Builds are serialized (`concurrency`). The build runs the tests first; red tests mean no release. Only pushes touching `app/**` build an APK. A manual `workflow_dispatch` from a branch other than `main` builds the artifact `MojCzas-test` (version suffix `-test`, no release or tag).
2. **GitHub Pages**, served from the `gh-pages` branch. `.github/scripts/assemble-site.sh` builds `_site/`: `site/` (landing page with walkthrough) plus a copy of `app/` at `/demo` with `DEMO = true`. `pages.yml` publishes it to the branch root on push to `main`, keeping `pr-preview/`.
   - **PR previews** (`pr-preview.yml`): every PR gets `pr-preview/pr-<n>/` and a sticky comment with the link; it is removed when the PR closes.
Tests (`.github/workflows/tests.yml`, check `tests`) run on every PR and on push to `main`; the check is required for merging.
3. **PWA**: `sw.js` is network-first with a cache fallback for offline use.

## Load-bearing strings: CI seds them and fails via `grep -q` if they change
- `const DEMO = false;` in `app/index.html`. With `DEMO` on, `store` is an in-memory shim instead of `localStorage`, sample data is seeded, the "Załaduj przykładowe dane" button is shown, and no SW or install prompt is registered. The real app starts empty.
- `const APP_VERSION = 'dev';` in `app/index.html`
- `versionCode N` / `versionName "..."` in the generated `android/app/build.gradle`

## Never break user data on phones
- Data lives in `localStorage` (keys `moj_czas_entries_v1`, `moj_czas_active_v1`, `moj_czas_theme_v1` (`light`/`dark`/`system`; missing = system), `moj_czas_categories_v1`). Renaming the keys or changing the entry shape (`{id, category, date, startTs, durationSec, note}`) or the category shape (`{id, name, icon, color, archived?}`) without a migration silently drops history.
- Entries point to their category by `id`. Never change or reuse a category `id`; deleting a category that has entries only sets `archived: true`. The 5 default ids (`dziecko`, `budowa`, `dom`, `praca`, `inne`) are what pre-v0.1.7 entries use.
- Updates install over the old APK only if the signature and app id match. Do not change the app id `pl.mojczas.tracker` or the signing setup. The secret `ANDROID_DEBUG_KEYSTORE` (base64 PKCS12, alias `androiddebugkey`, password `android`) is installed as the Gradle debug keystore via `ANDROID_USER_HOME`. If the key changes, users must uninstall, and uninstalling erases their data.
- Always access storage through `store`, never `localStorage` directly, so demo mode stays non-persistent.

## Git workflow (GitHub Flow)
- `main` is the only permanent branch and must always be deployable to production.
- Every task or fix gets its own branch (`feature/*`, `fix/*`) and a PR to `main`. Never push to `main` directly. Do not merge without the owner's approval.
- Every merge that touches `app/` publishes the next `v<SERIES>.<n>` APK release, so land each milestone (e.g. `v0.2.0`) as a single squash-merged PR.
