# Continuous integration

Pull-request updates cancel obsolete validation runs. Runs on integration branches
and release operations finish normally. Existing test commands and required check
names are preserved. Public repository jobs use standard GitHub-hosted runners;
private jobs keep their organization runner configuration.

Upstream version checks run weekly and remain available by manual dispatch.

The frontend ships only the fixed Simplified Chinese locale. The former English/Russian locale parity check is removed with those unused dictionaries. Type checking, design checks and browser tests validate the active interface. CodeMirror remains the active editor; the unused Monaco editor and its build integration are removed.

Frontend type checks reject unused local bindings and imports with `--noUnusedLocals`. Static dependency reports require manual review: Vite injects Sass files from configuration, CLI tests and product bundles have separate entries, and the style-import plugin requires the direct `consola` dependency when loading its configuration.
