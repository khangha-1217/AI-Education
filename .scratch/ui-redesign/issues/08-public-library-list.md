# 08: Retheme the public library list

**What to build:** Let visitors scan published resources and guides, see when the library is empty, and open an item in the current UI language.

**Blocked by:** [02 Migrate shared buttons, links, and navigation styles](02-buttons-links-navigation.md), [04 Migrate shared surfaces, labels, and ad preview styles](04-surfaces-labels-ad-preview.md)

**Status:** resolved

**Layer:** 3

**Audited styling targets.** `.cards` spacing and shared breakpoint, `.card` colors and surfaces, `.eyebrow` label styling, and hardcoded `.adPlacement` colors and dimensions inherited alongside `aside`.

- [x] Before UI changes, cover published-only results, current sort order, localized empty text, and cards that pass `lang` to the selected detail. Verify the VI/EN ad label with the feature flag enabled and absence when disabled.
- [x] Keep the current card fields and list reading order. Apply the Master to cards, labels, and the conditional ad preview within `/library`. Check wrapping of long titles and summaries at narrow widths and zoom.
- [x] Verify rendered contrast for the list ad preview and confirm that list scoping preserves legacy card and ad styles on other routes.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md)

## Verification

Commits `a534584` and `d3d3bca` retheme `/library` while leaving the detail route on its legacy selectors. The HTTP fixture passed published-only filtering, descending update order, VI/EN detail links and empty text, and the enabled/disabled ad flag. Headless Chrome passed populated and empty layouts in VI and EN at 320, 375, and 1280 CSS px; the 320 CSS px case checks reflow at the viewport width produced by 400% zoom on a 1280 px display. It also checked keyboard focus, reduced motion, 44px card links, semantic ad colors, ad text contrast at least 4.5:1, and the unmigrated detail ad/panel styling. Typecheck and production build passed. Run the fixture with `LIBRARY_FIXTURE_TEST=1 node --test --test-concurrency=1 tests/*.test.mjs`; it is opt-in because the auth fixture also starts Next dev and cannot run concurrently in the same worktree.
