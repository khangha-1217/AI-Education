# UI redesign migration spec

Status: `ready-for-agent`

## Problem Statement

Teachers need a clearer next step in the workspace, a reliable way to identify the question they are editing, and visible feedback after saving. Visitors need to browse and read published học liệu and switch between Vietnamese (VI) and English (EN). Administrators need to distinguish the selected item, its attached file, and its publication state. The audit also found that existing global CSS couples unrelated pages and that automated coverage misses several interactions the redesign touches. [UI audit](../../docs/ui-audit.md)

## Solution

Apply the approved Light Mode design to the seven existing screens. Retheme the four public and auth screens in place. Restructure the three work screens to make the current tasks easier to find and complete. Ship the changes incrementally while keeping existing entry points and behavior available throughout the migration. [Approved redesign](../../docs/superpowers/specs/2026-12-05-ui-redesign-design.md)

Use the Master as the source of truth for UI decisions. Each page override governs its documented layout and inherits the rest from the Master. [MASTER.md](../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) · [Workspace](../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/workspace.md) · [Question bank](../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/question-bank.md) · [Library admin](../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/library-admin.md)

## User Stories

1. As a visitor, I want to switch the landing page between VI and EN so that I can follow its links in my chosen language.
2. As a visitor, I want to reach the featured tools and sign-in from the landing page so that I can find my next step.
3. As a teacher, I want to sign in, register, or continue with Google from the same form so that I can open my workspace with my preferred method.
4. As a teacher awaiting email verification, I want to read the sign-in feedback in either language so that I know what to do next.
5. As a visitor, I want to distinguish learning resources from guides and see their content language so that I can choose what to read.
6. As a reader, I want to open a published item, download its file when available, and return to the list in the same UI language so that I can keep browsing.
7. As a visitor to an empty library, I want an explicit empty message so that I can tell that no content has been published yet.
8. As a new teacher, I want to find the profile form immediately so that I can finish setting up my workspace.
9. As a returning teacher, I want to see Documents and the question bank before profile settings so that I can get straight to my work.
10. As a teacher updating my profile or signing out, I want feedback near the relevant action so that I can tell where to retry.
11. As a teacher in the question bank, I want to identify the selected question and distinguish Edit from Delete so that I can act on the intended item.
12. As a teacher using a narrow screen, I want to move between the saved questions and the editor so that I can work without losing my place.
13. As a teacher writing a multiple-choice or essay question, I want to see the fields for that type so that I can enter the right answer or grading guide.
14. As a teacher correcting a failed save, I want my draft and answer to remain available so that I can retry without re-entering them.
15. As a teacher saving or deleting a question, I want visible feedback so that I know whether the action completed.
16. As an administrator, I want to find the selected publication and its current file so that I can edit the right item.
17. As an administrator, I want to distinguish draft, published, and unpublish actions so that I can control what readers see.
18. As a keyboard or assistive technology user, I want visible focus, named controls, and readable status updates so that I can complete the same tasks.
19. As a user reading at high zoom, I want long titles, labels, and filenames to wrap so that I can read them and reach the controls.

## Implementation Decisions

- Keep Next.js App Router, native HTML controls, the existing font, and the current Server Action and client-state boundaries. Introduce presentational primitives only for patterns shared by the audited screens.
- Use separate native button and link semantics. Pass through existing form control attributes, submitter names and values, disabled state, and label associations. Keep notice semantics specific to the flow. Reuse the audited patterns for controls, navigation, surfaces, list rows, labels, notices, and the ad preview. Keep business state in the existing forms and routes.

### Coexistence Strategy

1. **Token and theme bridge.** Add the Master’s primitive → semantic → component layers alongside the existing stylesheet. Keep existing `--vd-*` values, base rules, cascade order, and legacy breakpoints effective for unmigrated regions. Bridge acceptance requires equivalent rendering and interactions on those routes before any consumers opt in.
2. **Shared primitives.** Make new styles opt-in through component-owned selectors or a migrated region boundary. Consumers still on legacy markup retain their existing styles, including where a shared component serves both generations. Do not remap legacy aliases globally as a shortcut to adopting the new theme.
3. **Per-screen migration.** Adopt the primitives and replace hardcoded styles one screen or region at a time. Check the audited coupling around global `select`, `aside`, and `footer` selectors, `.account` form and notice rules, shared card and grid groups, and the question form’s hidden fieldset. Verify the affected legacy consumers at their existing breakpoints whenever a shared stylesheet rule or component changes. [Audit and selector inventory](../../docs/ui-audit.md#3-nợ-styling-và-rủi-ro-cascade) · [Approved token mapping](../../docs/superpowers/specs/2026-12-05-ui-redesign-design.md#token-mapping)
4. **Legacy cleanup.** After all seven screens and shared consumers have migrated, check for remaining references, remove obsolete rules and aliases, and rerun regression checks across all seven screens.

## UX Acceptance Criteria

- All seven screens use the approved Light Mode theme and follow the Master’s semantic tokens. Verify rendered text contrast of at least 4.5:1, including the ad preview, and at least 3:1 for meaningful control boundaries, focus indicators, and icons. Verify target areas of at least 44 × 44 CSS px, including navigation links and checkbox labels.
- Verify both languages at 320 CSS px, at 400% zoom, and on both sides of the relevant layout breakpoints. Long titles, filenames, labels, and actions wrap without clipping or hiding controls. The reading and keyboard tab orders agree, focus stays visible, and icon-only actions have localized `aria-label` values.
- Loading or pending, empty, error, and success states already supported by each screen remain identifiable in text near the relevant task or in its designated status region. Preserve status and alert announcements. With reduced motion enabled, suppress motion effects while feedback remains visible. [MASTER.md](../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md)

| Screen | Mode | Observable acceptance criteria |
| --- | --- | --- |
| `/` | Retheme | Header, hero, preview, tool cards, and footer retain their reading order. The keyboard-operable language picker and existing CTA destinations remain easy to find. |
| `/auth` | Retheme | One panel contains labeled inputs and three distinguishable submitters. Verification and failure messages are visible within the sign-in flow in VI and EN. |
| `/library` | Retheme | Published cards show the title, summary, kind, and content language. The empty message appears in the list region. The conditional ad preview stays in its existing placement. |
| `/library/[id]` | Retheme | The title and body remain readable in a single reading column. The return link and conditional download remain clear, and the conditional ad preview stays in its existing placement. |
| `/workspace` | Restructure | The setup state makes the profile form the primary task. After setup, Documents and the question-bank entry take precedence over profile settings. Profile save and sign-out failures appear by their respective controls. [Workspace](../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/workspace.md) |
| `/workspace/questions` | Restructure | The list and editor follow the override at wide and narrow widths. An editing row is marked in text. Edit and Delete are distinct, and narrow layouts provide in-page links between list and editor. Selecting an item or returning to create mode on a narrow screen moves focus to the editor heading. Empty, save pending, save error, and deletion or missing-item feedback appear in their designated regions. [Question bank](../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/question-bank.md) |
| `/library/admin` | Restructure | The list identifies the item being edited and its Draft or Published state in text. Edit and Unpublish are distinct. In the narrow layout, in-page links connect list and editor, and selecting an item focuses the editor heading. The existing filename wraps, the upload guidance is visible, and empty and action feedback appear in their designated regions. [Library admin](../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/library-admin.md) |

## Behavior Invariants

- **Contracts.** Preserve all existing public prop signatures, Server Action bindings, submitted field names and payloads, defaults, native and server validation, route paths, query semantics, access checks, and supported interaction states. UI language, publication language, and the content itself remain independent.
- **Landing.** VI remains the default. Switching VI/EN updates the content, document language, meta description, and `lang` on auth and library links. Preserve `#top`, `#tools`, and existing CTA targets.
- **Auth and callback.** Keep the email sign-in, email sign-up, and Google methods in one form. Native email/password validation applies to email methods, and Google keeps `formNoValidate`. Switching the UI language preserves `status`. Keep verification and error feedback and existing login redirects. `GET /auth/callback` exchanges the code for a session and redirects to workspace on success or auth with error on failure, carrying `lang` in both branches.
- **Workspace.** Guests redirect to auth with the current language. The saved profile language takes precedence over the query. A successful first save reveals Documents and the question bank. Keep `#documents`, profile updates, the admin-only management link, sign-out, and existing failure paths.
- **Question bank.** Preserve profile and ownership checks, deep links through `id`, `lang`, and `status`, and the selected ID when switching language. Editing a different record loads that record’s values. Switching between multiple choice and essay keeps the inactive fields hidden and disabled, excluding them from tab order, validation, and submission. Failed saves retain the draft and answer or grading guide for retry. Keep the pending label and disabled Save, as well as existing saved, deleted, missing-item, and failure results.
- **Public library and download.** Preserve published-only results, existing list ordering, language propagation through list → detail → back, and body line breaks. Keep the empty list and current detail 404 behavior. `GET /library/[id]/download` keeps the existing attachment response for a published resource with an available file and returns 404 when the publication or file is unavailable. `AdPlacement` keeps its language prop and renders the localized preview on public library list and detail only when `AD_PREVIEW_ENABLED` is `true`.
- **Library admin.** Preserve the admin-only view and actions and the non-admin redirect to the public library. Keep edit selection, existing field defaults, Draft and Published states, and the Publish now checkbox behavior. Preserve the resource-only file rule and the existing 10 MiB limit. A resource edit without a replacement file retains its current attachment. Replacing the file or changing the item to a guide follows the current rules. Save, publish, and unpublish keep their existing responses and public visibility effects. Preserve the current admin link and redirect query behavior.

## Testing Decisions

- Use the existing routes and forms as the primary test boundary. Exercise observable behavior through navigation, keyboard and pointer input, native validation, form submission, feedback, focus, and the resulting URL or public content. For the callback and download handler, assert the HTTP redirect or attachment response and failure status. Reuse existing contracts and fixtures where available. Control auth, data, or storage responses at the existing service boundary when a deterministic failure is needed.
- Add focused regression coverage before changing each untested interaction identified in the audit. Prioritize auth submitter and callback branches, profile setup and admin gating, question type changes and draft retention, and publication and file transitions. Cover landing language and anchors, public library navigation and empty/404 cases, and the ad preview flag in both languages. Avoid assertions on CSS classes or exact layout in behavior tests. [Audit coverage and hotspots](../../docs/ui-audit.md#4-hành-vi-còn-thiếu-kiểm-thử-tự-động)
- Retain the `node:test` coverage for question validation and PGlite policies, and use the opt-in Google redirect test as HTTP prior art. Run typecheck and applicable tests after each migration batch. Record the Google check as skipped when `AUTH_TEST_ORIGIN` is absent.
- Check rendered layout and accessibility in a browser for VI and EN, populated and empty data, the specified widths and zoom, and reduced motion. At each phase, compare legacy consumers impacted by changed shared styles against the audited baseline. Inspect keyboard and assistive technology behavior alongside the measured contrast and target sizes.

## Out of Scope

- New business features, including AI generation or streaming, document import or export, exam generation, and new authoring workflows. The Master’s future AI UI patterns remain reference material.
- Dark mode, framework or UI library replacement, and changes to authentication, permissions, APIs, schema, or storage policy.
- Legacy behavior fixes identified in the audit. Track admin language or edit context loss and the public detail query-error/404 behavior separately if pursued. [UI audit](../../docs/ui-audit.md)

## Further Notes

The audit records the pre-redesign baseline at `c778396`. Use its styling risks and untested interactions when splitting this spec into migration tickets. [UI audit](../../docs/ui-audit.md) · [Local tracker conventions](../../docs/agents/issue-tracker.md)
