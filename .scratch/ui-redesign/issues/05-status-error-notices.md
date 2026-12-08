# 05: Migrate shared status and error notice styles

**What to build:** Make information, success, and error notices readable and consistently announced in migrated UI.

**Blocked by:** [01 Add the token and theme bridge](01-token-theme-bridge.md)

**Status:** resolved

**Layer:** 2

- [x] Provide opt-in notice styles with text that identifies the status. Keep the existing `role="status"` and `role="alert"` semantics appropriate to each caller without introducing duplicate announcements.
- [x] Verify representative status and error semantics, rendered contrast, and long bilingual text at narrow widths. Retain feedback when reduced motion is active.
- [x] Confirm legacy `.account` notices and alerts retain their cascade, placement, and announcement behavior until their screens adopt the styles.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md)

## Verification

Commit `2506f38` adds opt-in notice styles. Apply `notice` plus `info`, `success`, or `error` to an element containing a text message and the caller's appropriate `role="status"` or `role="alert"`. Chrome verified 4.5:1 text contrast and wrapping for VI/EN messages at 320, 375, and 1280 CSS px. A legacy account notice retained its computed colors. The styles have no animation, so feedback remains visible with reduced motion. Typecheck, production build, and four existing tests passed. Google OAuth remained skipped without `AUTH_TEST_ORIGIN`.
