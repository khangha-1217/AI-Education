# 10: Restructure the workspace

**What to build:** Help new teachers complete their profile and returning teachers get straight to Documents and the question bank.

**Blocked by:** [02 Migrate shared buttons, links, and navigation styles](02-buttons-links-navigation.md), [03 Migrate native form control styles](03-native-form-controls.md), [04 Migrate shared surfaces, labels, and ad preview styles](04-surfaces-labels-ad-preview.md), [05 Migrate shared status and error notice styles](05-status-error-notices.md)

**Status:** resolved

**Layer:** 3

**Audited styling targets.** `.workspaceGrid` and its shared breakpoint, `.account` headings and form rules, `.workspace > form`, panel spacing, control borders, and hardcoded alert colors.

- [x] Before UI changes, cover localized guest redirects, first profile save, profile language precedence and updates, visibility of the admin-only link, and sign-out and profile save failure paths.
- [x] Apply the Workspace override at its relevant widths. Make the profile form primary before setup. After setup, make Documents and the question-bank entry primary. Keep `#documents`, the current navigation and destinations, and feedback near the relevant form or action.
- [x] Verify focus order, wrapping, and targets in both languages and confirm scoped grid and account styles preserve the behavior and layout of unmigrated screens.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) · [Page override](../../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/workspace.md)

## Verification

Commit `4df5734` restructures the workspace with Documents before Profile after setup and keeps the setup form primary before profile creation. The pre-edit fixture covers localized guest redirects, first save, language precedence and updates, admin gating, and save/logout failures. Chrome verified both states in VI and EN at 320, 375, 1023, 1024, and 1280 CSS px, including the 64rem layout transition, complete Tab order, focus indicators, 44px targets, reduced motion, and error placement. Typecheck and production build passed. `npm.cmd run test:ui` runs the fixture suite sequentially; its latest run passed 8 tests with 3 unrelated opt-in checks skipped.
