# Working in this repository

- Any change to the interface or to user-facing behaviour starts in the prototype (`docs/design/mockups/`). Have it reviewed and approved first, then implement it. Implementation and prototype must not drift apart.
- After approval, update `docs/design/approved-baseline.json`; `pnpm design:check` in `web/` enforces it.
