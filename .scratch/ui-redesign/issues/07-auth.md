# 07: Retheme auth and verify the OAuth callback

**What to build:** Keep email sign-in, registration, and Google available from one accessible VI/EN form, with clear verification and failure feedback.

**Blocked by:** [02 Migrate shared buttons, links, and navigation styles](02-buttons-links-navigation.md), [03 Migrate native form control styles](03-native-form-controls.md), [04 Migrate shared surfaces, labels, and ad preview styles](04-surfaces-labels-ad-preview.md), [05 Migrate shared status and error notice styles](05-status-error-notices.md)

**Status:** resolved

**Layer:** 3

**Audited styling targets.** Hardcoded `.account` form widths and spacing, label and button styles, input borders, `.googleButton`, and status/alert colors.

- [x] Before UI changes, cover the three submitters and their method values with pointer and keyboard, native email/password validation, Google’s `formNoValidate`, existing login/registration redirects, and VI/EN switching that keeps `status`.
- [x] Keep `/auth` as one panel with the same fields and Server Action. Verify accessible labels, keyboard focus, and the existing verification and error notices in both languages.
- [x] Check the existing `GET /auth/callback` entry point over HTTP for successful session exchange and failure. Verify the workspace/auth redirects carry `lang`. Use the opt-in Google redirect check where configured and record any skip.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md)

## Verification

Commits `c6f4140` and `6c439ad` retheme only `/auth` and add focused Chrome and HTTP regression tests. Chrome passed pointer and keyboard submission for all three methods, native validation and Google bypass, Tab order and visible focus, VI/EN status preservation, both notices, labels, 44px targets, and no horizontal overflow at 320, 375, and 1280 CSS px. HTTP fixture tests passed sign-in success/error, registration verification, and callback success/failure with `lang` redirects. The configured Google OAuth redirect test passed. Production build, typecheck, and the existing tests passed; opt-in browser and Google tests skip in the default test run when their origin variables are absent. The baseline test existed before UI edits; review prompted additional keyboard and focus assertions afterward.
