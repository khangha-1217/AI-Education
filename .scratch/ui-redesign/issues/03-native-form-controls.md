# 03: Migrate native form control styles

**What to build:** Give migrated screens labeled and keyboard-accessible input, select, textarea, checkbox, and file controls with the existing submission behavior.

**Blocked by:** [01 Add the token and theme bridge](01-token-theme-bridge.md)

**Status:** resolved

**Layer:** 2

- [x] Use opt-in styles that preserve native controls, label associations, defaults, focus, validation attributes, field names, and submitted values. Retain checkbox and file input behavior.
- [x] Verify keyboard use and focus for representative inputs and a textarea, label activation for a checkbox, and native validation and disabled behavior. Measure targets and rendered contrast against the Master.
- [x] Replace hardcoded control borders and the embedded select chevron color only in the opted-in styles. Check that global `select` and `.account` consumers retain their existing sizing, appearance, and behavior.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md)

## Verification

Commit `24e52c0` adds the opt-in control and checkbox styles plus a `Select` component that forwards native props and refs. Apply `control` to a native text input, textarea, or file input. Apply `checkbox` to the label wrapping its native input. Use `Select` for a token-colored dropdown chevron. [Control styles](../../../app/ui/form-controls.module.css) · [Select](../../../app/ui/select.tsx)

Chrome verified keyboard navigation, accessible labels, native validation, checkbox activation, file and form data, disabled fields, measured targets and contrast, forced colors, and reflow at 400% zoom. Tests at 320, 375, and 1280 CSS px matched the sampled legacy fields to their baseline. Select retained its native node and selected value when hidden and restored, and kept focus when its size changed. Both review axes passed after those checks and the addition of a dashed invalid marker.

Typecheck and production build passed. Four existing tests passed. The opt-in Google redirect test was skipped because `AUTH_TEST_ORIGIN` was unset.
