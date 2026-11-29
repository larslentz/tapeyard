# Tapeyard

**Make new sound found.**

A private, browser-based cassette-aging studio. Upload your own audio, choose a
tape and deck, adjust wear, compare the result, and export WAV or MP3. Audio never
leaves your device. No account, server or paid API is needed.

See [the application README](artifacts/tapeyard/README.md) for the full controls,
architecture, DSP approximations and module extension guide.

## Update the live site from Replit

1. Edit and check your changes in Replit.
2. Open the **Git** pane, review your changes, and **commit** them.
3. **Push** the `main` branch to GitHub.
4. GitHub automatically runs **Publish Tapeyard to GitHub Pages** under the
   repository's **Actions** tab. The live site updates after that run succeeds.

There is no manual publish step for normal updates. If a check fails, the previous
successful site stays live. You can also rerun publishing with **Actions →
Publish Tapeyard to GitHub Pages → Run workflow**.

### One-time GitHub Pages setup

In this repository's **Settings → Pages → Build and deployment**, select
**GitHub Actions** as the source. The workflow must already be present on `main`.
If there is an environment approval requirement under **Settings →
Environments → github-pages**, GitHub waits for that approval before publishing.

The workflow uses GitHub's temporary built-in `GITHUB_TOKEN`. **Do not add a
personal access token to the workflow or to the app.** A short-lived token may
be needed once to push the workflow file from Replit; after the successful push,
remove it from Replit Secrets and revoke it on GitHub.

## Build locally or in CI

Use Node.js 24 and pnpm 10.26.1, from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm run typecheck:libs
pnpm --filter @workspace/tapeyard run typecheck
BASE_PATH=/tapeyard/ NODE_ENV=production pnpm --filter @workspace/tapeyard run build
BASE_PATH=/tapeyard/ node artifacts/tapeyard/scripts/verify-pages-build.mjs
```

The deployable site is **`artifacts/tapeyard/dist/public`**, not the repository
root. GitHub Pages serves only that directory; the API server and database are
not built or deployed. The workflow reads the site's actual base path from GitHub
Pages settings, including custom domains. The service worker precaches the app,
fonts, audio worklet and MP3 encoder for offline use after the first online visit.

In Replit, use the existing Tapeyard preview workflow; its development path stays
separate from the GitHub Pages build path.
