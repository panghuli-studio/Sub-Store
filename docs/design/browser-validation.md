# Browser validation runtime

Browser tests pin `@playwright/test` to `1.66.0-alpha-2026-12-03`. This affects development and CI tooling only; application dependencies and markup are unchanged.

The latest stable version available when validating this interface, `1.65.2`, includes Firefox build 1572. That browser can crash with a native null-pointer access when ARIA element references are read from both the page and automation worlds. The application failure was reproduced without Vue, axe, screenshots or a backend: read a section's `ariaLabelledByElements` from the page, then resolve its label from automation. See [Playwright #44135](https://github.com/microsoft/playwright/issues/44135) and [Mozilla bug 2090055](https://bugzilla.mozilla.org/show_bug.cgi?id=2090055).

The pinned runtime contains Firefox build 1584. The minimal reproduction and complete WCAG scans pass with the original `aria-labelledby` associations and all rules enabled. `web/tests/aria-reflection.spec.ts` preserves the cross-world reproduction as a regression check.

This is an exact prerelease tooling pin. Replace it with a stable release containing the Firefox fix after running the ARIA regression, full browser suite, prototype comparison and isolated-backend tests; do not loosen rules or alter production accessibility attributes to accommodate a broken browser build.
