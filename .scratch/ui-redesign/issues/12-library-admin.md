# 12: Restructure library administration

**What to build:** Help administrators identify the selected publication and its attachment, and distinguish saving a draft, publishing, and unpublishing.

**Blocked by:** [02 Migrate shared buttons, links, and navigation styles](02-buttons-links-navigation.md), [03 Migrate native form control styles](03-native-form-controls.md), [04 Migrate shared surfaces, labels, and ad preview styles](04-surfaces-labels-ad-preview.md), [05 Migrate shared status and error notice styles](05-status-error-notices.md)

**Status:** resolved

**Layer:** 3

**Audited styling targets.** `.workspaceGrid`, `.adminItem`, `.panel`, and `.account` styles, hardcoded form spacing and borders, checkbox and file input sizing, and status/alert styling.

- [x] Before UI changes, cover admin gating and non-admin redirect, edit defaults, draft/publish/unpublish and public visibility, the resource-only file rule, attachment retention/replacement and guide behavior, and existing invalid, missing, and error outcomes. The advertised 10 MiB limit is unreachable because of the existing Next Server Action body cap; logged separately in `../legacy-bugs.md`.
- [x] Apply the Library admin override. Identify the selected row and state in text, distinguish Edit and Unpublish, and verify narrow-layout list/editor shortcuts and editor heading focus. Keep filenames wrap-friendly, upload guidance visible, and list empty and action feedback in their designated regions.
- [x] Preserve the existing query and redirect behavior flagged in the audit. Verify the existing publication actions and attachment behavior through the current admin and public entry points.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) · [Page override](../../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/library-admin.md)
