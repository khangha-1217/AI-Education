# 11: Restructure the personal question bank

**What to build:** Let teachers identify the question they are editing, move between the list and editor, and recover drafts after a failed save.

**Blocked by:** [02 Migrate shared buttons, links, and navigation styles](02-buttons-links-navigation.md), [03 Migrate native form control styles](03-native-form-controls.md), [04 Migrate shared surfaces, labels, and ad preview styles](04-surfaces-labels-ad-preview.md), [05 Migrate shared status and error notice styles](05-status-error-notices.md)

**Status:** resolved

**Layer:** 3

**Audited styling targets.** `.workspaceGrid` and `.adminItem` shared styles, hardcoded field and notice colors, `.questionOptions` spacing and hidden rule, and disabled Save hover under `.account button`.

- [x] Before UI changes, cover profile and ownership gates, create and edit deep links, switching selection and language, both question types, inactive fields excluded from tab order, validation and submission, draft and answer retention on failed save, and pending and deletion outcomes.
- [x] Apply the Question bank override at wide and narrow widths. Use text to identify the editing row, distinguish Edit and Delete, and provide narrow-layout links between list and editor. Selecting an item or returning to create mode focuses the editor heading at narrow widths.
- [x] Verify the existing empty, pending, save failure, and delete or missing-item feedback stays visible and announced in the appropriate regions. Keep route parameters, `QuestionForm` props, and Server Action contracts intact.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) · [Page override](../../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/question-bank.md)

## Verification

Commits `bedc19d` and `9605be9` implement the list-first question bank with narrow in-page links and editor-heading focus. The pre-edit fixture covered gates, deep links, language switching, question type fieldsets, failed-save draft retention, and pending behavior. Review added create/edit submission, validation, empty state, and all delete outcomes. Chrome passed VI/EN layout, focus and targets at 320, 375, 1023, 1024, and 1280 CSS px. Typecheck, production build, and `npm.cmd run test:ui` passed before the review-only test addition; the ticket fixture passed again afterward.
