# 01: Add the token and theme bridge

**What to build:** Make the approved Light Mode tokens available to migrated UI while existing routes continue rendering and behaving as before.

**Blocked by:** None (can start immediately)

**Status:** resolved

**Layer:** 1

- [x] Introduce the Master’s primitive → semantic → component token layers. Check representative aliases across color, type, layout, controls, notices, and reduced motion against the approved mapping.
- [x] Keep the existing `--vd-*` and `--gutter` values, stylesheet order, base selectors, and legacy breakpoints effective for unmigrated UI. Existing consumers keep their current values.
- [x] Verify a representative public page, a form, and a two-column work screen before and after the bridge at narrow and wide widths, including a legacy `select` and ad preview. Run typecheck and the existing tests.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) · [Approved token mapping](../../../docs/superpowers/specs/2026-12-05-ui-redesign-design.md#token-mapping)

## Verification

Commit `fdf8e16` loads the token stylesheet after the legacy stylesheet. All 141 token names match the Master and all alias references resolve.

Headless Chrome matched representative computed styles and layout measurements before and after the bridge for the landing page, auth form, signed-in workspace, and public library with ads at 375px and 1280px. The workspace and library used local fixtures. Chrome resolved representative aliases, the body font shorthand, and both reduced-motion durations.

Typecheck passed. The existing suite passed four tests and skipped the opt-in Google redirect test because `AUTH_TEST_ORIGIN` was unset. Standards and Spec reviews passed.
