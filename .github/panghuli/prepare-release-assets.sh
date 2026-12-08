#!/bin/sh
set -eu

test -s backend/dist/sub-store.bundle.js
test -s frontend/index.html
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
const html = readFileSync('frontend/index.html', 'utf8');
const entry = html.match(/src="\/(index-[a-zA-Z0-9_-]+\.js)"/);
assert.ok(entry, 'Frontend entry must use a content-hashed filename');
assert.ok(statSync(`frontend/${entry[1]}`).size > 0);
JS

cp backend/dist/sub-store.bundle.js sub-store.bundle.js
rm -f frontend.zip
(cd frontend && zip -qr ../frontend.zip .)
unzip -tqq frontend.zip
sha256sum sub-store.bundle.js frontend.zip > checksums.txt
sha256sum -c checksums.txt
