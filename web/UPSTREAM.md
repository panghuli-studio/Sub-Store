# Frontend source

This directory contains Sub-Store-Front-End 2.34.4, commit `4d94748b80c2bb946569636a9abc22016f8dcb05`, from https://github.com/sub-store-org/Sub-Store-Front-End, under GPL-3.0 (`LICENSE`).

The existing API clients, stores, editors, processing actions and settings remain the functional implementation. The approved visual reference is `../docs/design/mockups/`; its demonstration data layer is not used here.

## Build

`pnpm install --frozen-lockfile && pnpm build` produces `dist/`. The shared `.github/panghuli/build-frontend.sh` copies this build to the image's `frontend/` directory. CI and release use the same build script.

`.github/panghuli/prepare-release-assets.sh` packages that directory as `frontend.zip` and creates checksums for the frontend archive and backend bundle. CI verifies the same attachments before the release workflow can publish them. The frontend output directory and archive are recreated on each build so removed chunks are not retained.

The packaged frontend defaults to its own serving origin rather than a public third-party API. Explicit `VITE_API_URL`, saved backends and URL `api`/`magicpath` configuration retain precedence. Set the backend's `SUB_STORE_CORS_ALLOWED_ORIGINS` to the actual serving origin when serving the merged application.

Initialization waits for the environment API request before loading subscriptions and settings. The API client's existing request timeout also governs this request; there is no separate three-second initialization deadline. Successful responses after three seconds continue initialization, while failed requests and invalid environment responses retain the existing error handling. `tests/backend-initialization.spec.ts` covers slow success, failed responses and the request timeout.

## Updating upstream

Update the vendored source and lockfile together with `FRONTEND_VERSION`. The shared build script rejects a version mismatch, so an archive-only update from the upstream watcher cannot silently package the previous source. Reapply the reviewed UI changes and run the design and functional checks before accepting an update.

## Offline navigation and updates

The generated service worker excludes `/cdn-cgi/` from the application-shell navigation fallback. Authentication callbacks must reach the authentication provider's network handler, not the Vue router. API, download and share exclusions remain in place.

Navigations go to the network first and fall back to the precached shell only when the request fails (offline). An authentication proxy in front of the app can therefore redirect an expired session to its login page. A server error page is shown as it is.

When an open page's API request fails without a response, `src/utils/loginRedirect.ts` probes the same-origin API with `redirect: "manual"`. A redirect reloads the page once; it does not retry until the API has answered again. Custom remote backends and editor routes (which may hold unsaved input) are never reloaded.

Browsers still running an earlier worker can keep serving its cached application shell after the authentication session expires. The old application cannot execute the new login recovery code, and fetching the replacement worker or assets also requires a valid session. Deploying a new image alone does not migrate these clients.

### Recovering a cached client after session expiry

Check the failed environment request before changing backend configuration. A redirect from the same-origin `/api/utils/env` to the authentication provider, followed by a browser CORS error, indicates a login problem. It does not indicate a missing backend address.

If the client still runs an older worker, run the following in that application's browser console. It removes only the application's static asset caches and service worker registrations. It preserves local storage, saved backend preferences and server data.

```js
(async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith('workbox-precache-') || ['js-cache', 'asset-cache'].includes(name)) {
      await caches.delete(name);
    }
  }
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map(registration => registration.unregister()));
  location.reload();
})();
```

Complete authentication when redirected, then reopen the application. Verify that `/api/utils/env` returns successful JSON and that the loaded application chunk contains `loginRedirectReloaded`. A cached shell displaying successfully is not proof of a valid authentication session. If the browser reports a different API origin, check the saved backend selection separately.

`registerType: autoUpdate` activates updated workers without waiting for old tabs to close. The application does not force-reload open editors; the next page load uses the updated cached assets. Backend settings and saved backend preferences are not removed.

`tests/pwa.spec.ts` serves the production build and uses native service workers to check authentication callback routing, activation with an existing client, and offline application navigation. `tests/login-expiry.spec.ts` does the same for expired sessions. Neither stubs browser cache APIs or intercepts page requests. Run them after `pnpm build`.

References: [Workbox navigation routing](https://developer.chrome.com/docs/workbox/modules/workbox-routing), [Vite PWA update behavior](https://vite-pwa-org.netlify.app/guide/auto-update).


### Updating open clients

`registerType: autoUpdate` activates the new worker and updates caches, but does not reload an already-open application by itself. `src/utils/appUpdates.ts` uses the existing Workbox Window 7.4.1 lifecycle integration to reload list pages when an updated worker takes control. Resource editors and settings routes defer the reload until navigation leaves the draft-bearing route. First installation does not reload the page. The generated registration script is disabled so that Workbox owns registration.

An already-open client from before this integration has no update listener. Reload it once to receive the integration; clearing its saved backend settings or caches is unnecessary when the current same-origin API is healthy.

`tests/pwa.spec.ts` checks both worker activation and the actual application build loaded after an update, including preservation of a settings draft. Worker activation alone does not prove that the visible application changed.

References: [Vite PWA automatic reload](https://vite-pwa-org.netlify.app/guide/auto-update), [Workbox Window lifecycle events](https://developer.chrome.com/docs/workbox/modules/workbox-window).
