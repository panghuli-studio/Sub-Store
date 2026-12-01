# Frontend source

This directory contains Sub-Store-Front-End 2.34.4, commit `4d94748b80c2bb946569636a9abc22016f8dcb05`, from https://github.com/sub-store-org/Sub-Store-Front-End, under GPL-3.0 (`LICENSE`).

The existing API clients, stores, editors, processing actions and settings remain the functional implementation. The approved visual reference is `../docs/design/mockups/`; its demonstration data layer is not used here.

## Build

`pnpm install --frozen-lockfile && pnpm build` produces `dist/`. The shared `.github/panghuli/build-frontend.sh` copies this build to the image's `frontend/` directory. CI and release use the same build script.

`.github/panghuli/prepare-release-assets.sh` packages that directory as `frontend.zip` and creates checksums for the frontend archive and backend bundle. CI verifies the same attachments before the release workflow can publish them. The frontend output directory and archive are recreated on each build so removed chunks are not retained.

The packaged frontend defaults to its own serving origin rather than a public third-party API. Explicit `VITE_API_URL`, saved backends and URL `api`/`magicpath` configuration retain precedence. Set the backend's `SUB_STORE_CORS_ALLOWED_ORIGINS` to the actual serving origin when serving the merged application.

## Updating upstream

Update the vendored source and lockfile together with `FRONTEND_VERSION`. The shared build script rejects a version mismatch, so an archive-only update from the upstream watcher cannot silently package the previous source. Reapply the reviewed UI changes and run the design and functional checks before accepting an update.

## Offline navigation and updates

The generated service worker excludes `/cdn-cgi/` from the application-shell navigation fallback. Authentication callbacks must reach the authentication provider's network handler, not the Vue router. API, download and share exclusions remain in place.

Navigations go to the network first and fall back to the precached shell only when the request fails (offline). An authentication proxy in front of the app can therefore redirect an expired session to its login page. A server error page is shown as it is.

When an open page's API request fails without a response, `src/utils/loginRedirect.ts` probes the same-origin API with `redirect: "manual"`. A redirect reloads the page once; it does not retry until the API has answered again. Custom remote backends and editor routes (which may hold unsaved input) are never reloaded.

Browsers still running a worker from an earlier build need one page load while signed in (or a hard reload) to pick this up.

`registerType: autoUpdate` activates updated workers without waiting for old tabs to close. The application does not force-reload open editors; the next page load uses the updated cached assets. Backend settings and saved backend preferences are not removed.

`tests/pwa.spec.ts` serves the production build and uses native service workers to check authentication callback routing, activation with an existing client, and offline application navigation. `tests/login-expiry.spec.ts` does the same for expired sessions. Neither stubs browser cache APIs or intercepts page requests. Run them after `pnpm build`.

References: [Workbox navigation routing](https://developer.chrome.com/docs/workbox/modules/workbox-routing), [Vite PWA update behavior](https://vite-pwa-org.netlify.app/guide/auto-update).
