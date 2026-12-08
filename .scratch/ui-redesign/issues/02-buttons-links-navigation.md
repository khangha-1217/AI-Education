# 02: Migrate shared buttons, links, and navigation styles

**What to build:** Give migrated screens consistent actions and navigation with native semantics and visible keyboard focus.

**Blocked by:** [01 Add the token and theme bridge](01-token-theme-bridge.md)

**Status:** resolved

**Layer:** 2

- [x] Provide opt-in styles for primary, secondary, and text actions and shared navigation. Preserve real buttons for submissions and real links for navigation, with existing link destinations and submitter attributes available to callers.
- [x] Verify keyboard activation, focus visibility, disabled and pending behavior, and localized `aria-label` values where an icon-only action is used. Disabled actions have no hover activation treatment.
- [x] Verify target sizes, wrap, and contrast against the Master. Keep existing `.button`, `.account button`, and navigation behavior effective for legacy consumers.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md)

## Verification

Commit `3fa39d2` adds an opt-in CSS Module for native actions and navigation. Apply `primary`, `secondary`, or `text` to a native button or link. Apply `navigation` to a `nav` and `navLink` to its links. Use `aria-current` on the current link. Keep form attributes, disabled and pending state, and localized icon labels on the native controls. [Action styles](../../../app/ui/actions.module.css)

Headless Chrome verified native validation and submitter values, keyboard activation and focus, the accessible icon label, disabled and pending behavior, contrast, target sizes, wrapping, and reduced motion at 320, 375, and 1280 CSS px. Chrome also verified wrapping and target sizes at 400% browser zoom. Legacy controls matched the baseline. Both review axes passed after restricting `navLink` styles to links with an `href`.

Typecheck and production build passed. The existing suite passed four tests. The opt-in Google redirect test was skipped because `AUTH_TEST_ORIGIN` was unset.
