# Fork maintenance

## Permanent deletion

This fork does not provide archive storage, routes, sorting, restore operations, frontend navigation, or archive capability advertising. Deleting subscriptions, collections, files, and share tokens is permanent. The confirmation dialog states that deletion cannot be undone.

Delete requests without `mode`, with an empty `mode`, or with `mode=permanent` retain their existing permanent-delete behavior. Other values, including `mode=archive` sent by older clients, return HTTP 400 with `INVALID_DELETE_MODE` before modifying data or remote files.

Existing data under the `archives` storage key is left untouched. There is no automatic migration or cleanup. Operators who want to discard it should first take an operator-managed snapshot of persisted data, stop the backend, remove only the `archives` key from its persisted data using their normal storage tools, and restart. This branch does not perform that cleanup. Old `manualSubs` entries also remain until normal subscription operations replace or remove them; creating a subscription at a different URL cannot inherit another subscription’s saved nodes.

## Merging upstream

When upstream changes deletion or resource registration, preserve this fork’s permanent-delete contract in `backend/src/restful/{subscriptions,collections,file,token}.js` and `delete-mode.js`. Do not restore archive route registration in `backend/src/restful/index.js` or `backend/src/products/sub-store-0.js`, archive sorting, capability flags, frontend routes, stores, or locale entries. Preserve unrelated stored keys.

Run backend tests, the frontend checks, browser tests, and isolated-backend tests after resolving these conflicts. In particular, verify that older clients requesting archive mode cannot permanently delete anything.

## Reduced management interface

This fork retains subscription/collection management, file editing, processing, previews, downloads and age encryption. Artifact sync, Gist/GitLab backup, local whole-store backup and persisted application logs are removed, including their APIs and UI. Do not reintroduce them during upstream merges. The scripting `Gist` helper and sync schedules are also removed.

The producer lives in `backend/src/utils/produce-artifact.js`. `SUB_STORE_PRODUCE_CRON` remains supported; module pre-generation uses `cron-produce.min.js` with explicitly named subscriptions/collections. Console output remains available to service operators without application log capture or storage.

Settings expose exactly two preferences: theme (system/light/dark) and language. Only the approved light and dark palettes are loaded. Legacy global appearance preferences are ignored, including stored choices that hide file navigation or enable narrow navigation. The approved list toolbar still supports single/dual-column layout. Advanced request/cache mechanisms continue to use backend configuration/defaults and are not exposed in settings.

`/api/storage`, `/api/logs`, artifact and sync APIs, and `/api/utils/backup` are unavailable. The retired settings pages and standalone log route are not pages. Settings reads and writes omit retired cloud/log fields; appearance patches retain only the supported list layout and backend share-failure policy. Dormant on-disk data and remote Gist/Snippet files are not deleted merely by reading settings.

About describes the retained features, displays frontend base/backend versions and links this fork's source/releases alongside upstream acknowledgements. Upstream upgrade prompts, Telegram links and removed-feature descriptions are not part of that page.
