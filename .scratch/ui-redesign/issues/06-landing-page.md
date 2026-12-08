# 06: Retheme the landing page

**What to build:** Let visitors reach the existing tools, sign-in, and library from a readable bilingual landing page.

**Blocked by:** [02 Migrate shared buttons, links, and navigation styles](02-buttons-links-navigation.md), [03 Migrate native form control styles](03-native-form-controls.md), [04 Migrate shared surfaces, labels, and ad preview styles](04-surfaces-labels-ad-preview.md)

**Status:** resolved

**Layer:** 3

**Audited styling targets.** Hero and preview typography, `.visual` gradient, brand and tool glyphs, hardcoded tool icon colors, card spacing, and the global `select` and `footer` rules that affect this route.

- [x] Cover language selection, default VI, document language, meta description, `lang` on auth and library links, and the existing `#top` and `#tools` destinations.
- [x] Retheme only `/` with the approved token mapping and shared styles. Preserve the reading order of header, hero, preview, tool cards, and footer. Check VI and EN reflow around the relevant breakpoints.
- [x] Verify changes to cards, controls, anchors, and footer styles leave other consumers at their existing layout and behavior.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md)

## Verification

Commits `51bbc0c` and `4eac119` retheme the landing route using shared action, surface, and Select styles. The committed browser regression test verifies default VI, keyboard VI/EN switching, document language, meta description, auth/library links, anchors, semantic nav hover, and no horizontal overflow at 320, 375, and 1280 CSS px. Typecheck, production build, and four existing tests passed. Google OAuth was skipped without `AUTH_TEST_ORIGIN`.

Chrome also verified the language switcher's keyboard focus, accessible label, visible focus outline, and ArrowDown selection at each width. Auth, workspace, and library computed layout snapshots matched their pre-migration baseline at 375 and 1280 CSS px. Browser coverage was performed after the markup change.
