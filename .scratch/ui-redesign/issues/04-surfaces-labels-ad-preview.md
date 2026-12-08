# 04: Migrate shared surfaces, labels, and ad preview styles

**What to build:** Give migrated screens consistent cards, panels, list rows, and status labels. Make the public library ad preview usable in the new theme.

**Blocked by:** [01 Add the token and theme bridge](01-token-theme-bridge.md)

**Status:** resolved

**Layer:** 2

- [x] Provide opt-in styles for cards, panels, previews, list rows, and labels. Handle long labels and titles without clipping. Preserve the native semantics of links and other content placed in these surfaces.
- [x] Provide a migrated treatment for `AdPlacement` that keeps its public `language` prop, conditional rendering, and localized accessible name. Verify enabled and disabled cases and rendered contrast in the migrated treatment.
- [x] Keep the legacy `.preview`, `.card`, `.panel`, `.adminItem`, and `aside` rules effective for consumers that have yet to opt in. Verify one legacy consumer alongside the new styles.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md)

## Verification

Commit `ee96089` adds opt-in surface styles and an optional `migrated` prop for `AdPlacement`. The existing language prop and flag behavior are preserved. A temporary Next route rendered both localized ad labels with the flag enabled, no ads with it disabled, and a legacy card. Chrome measured the migrated ad text at 7.27:1 contrast. Typecheck, production build, and the existing test suite passed, with the opt-in Google test skipped because `AUTH_TEST_ORIGIN` was unset.
