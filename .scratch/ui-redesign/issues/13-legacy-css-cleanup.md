# 13: Remove obsolete legacy UI styles

**What to build:** Finish the migration with one active token system and remove obsolete styling after all seven screens and shared consumers have adopted it.

**Blocked by:** [06 Retheme the landing page](06-landing-page.md), [07 Retheme auth and verify the OAuth callback](07-auth.md), [08 Retheme the public library list](08-public-library-list.md), [09 Retheme public library detail and verify downloads](09-public-library-detail.md), [10 Restructure the workspace](10-workspace.md), [11 Restructure the personal question bank](11-question-bank.md), [12 Restructure library administration](12-library-admin.md)

**Status:** resolved

**Layer:** 4

- [x] Audit surviving CSS and markup references before deleting unused `--vd-*` aliases, superseded breakpoints, and redundant legacy selectors or classes. Landing preview and brand styles moved to its module before deletion.
- [x] Remove obsolete global `select`, `aside`, `footer`, card, `.account`, and focus rules. Retain only semantic token based reset and focus styling. Inactive question fields remain hidden and disabled in the question fixture.
- [x] Build and full interaction, HTTP, and Chrome regression suite passed (12 pass, 1 external provider skip), covering both languages, keyboard focus, narrow layouts, reduced motion, and supported states. A 320 CSS px viewport with DPR 4 checks 400% zoom equivalent reflow; native browser zoom was not separately verified.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md)
