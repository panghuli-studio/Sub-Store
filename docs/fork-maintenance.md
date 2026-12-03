# Fork maintenance

## Permanent deletion

This fork does not provide archive storage, routes, sorting, restore operations, frontend navigation, or archive capability advertising. Deleting subscriptions, collections, files, and share tokens is permanent. The confirmation dialog states that deletion cannot be undone.

Delete requests without `mode`, with an empty `mode`, or with `mode=permanent` retain their existing permanent-delete behavior. Other values, including `mode=archive` sent by older clients, return HTTP 400 with `INVALID_DELETE_MODE` before modifying data or remote files.

Existing data under the `archives` storage key is left untouched. There is no automatic migration or cleanup. Operators who want to discard it should first export a backup, stop the backend, remove only the `archives` key from its persisted data using their normal storage tools, and restart. This branch does not perform that cleanup. Old `manualSubs` entries also remain until normal subscription operations replace or remove them; creating a subscription at a different URL cannot inherit another subscription’s saved nodes.

## Merging upstream

When upstream changes deletion or resource registration, preserve this fork’s permanent-delete contract in `backend/src/restful/{subscriptions,collections,file,artifacts,token}.js` and `delete-mode.js`. Do not restore archive route registration in `backend/src/restful/index.js` or `backend/src/products/sub-store-0.js`, archive sorting, capability flags, frontend routes, stores, or locale entries. Keep backup/import behavior for unrelated stored keys unchanged.

Run backend tests, the frontend checks, browser tests, and isolated-backend tests after resolving these conflicts. In particular, verify that older clients requesting archive mode cannot permanently delete anything.

## Settings and cloud synchronization

Artifact synchronization and Gist/GitLab backup are removed from this fork, including artifact CRUD/sort/sync endpoints, the cloud backup endpoint, scheduled uploads/downloads, and the scripting `Gist` helper. Do not reintroduce these when merging upstream. Subscription and file production lives in `backend/src/utils/produce-artifact.js`; downloads, previews, age encryption and `SUB_STORE_PRODUCE_CRON` remain supported.

The module pre-generation entry is `cron-produce.min.js` and only produces explicitly named subscriptions/collections. The former sync cron bundle and QX cloud-sync task are no longer shipped. Module definitions remove sync schedules while retaining pre-generation where already supported.

Settings have four groups: appearance/language, local backup, logs, advanced. Shared GitHub download acceleration, request limits, cache lifetimes and backend connections remain available under advanced settings. Legacy request/cache/frontend/backend links open advanced settings; the language link opens appearance. About remains a separate footer link.

Local JSON backup/import remains available through `/api/storage`. Exports and imports exclude retired cloud credentials and artifact tasks, while preserving subscription/file data and shared settings, including age decryption keys. Settings responses and patches exclude retired cloud fields. Existing remote Gist/Snippet files are untouched; older on-disk data is not purged merely by reading settings.
