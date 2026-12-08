# Coding Standards

## UI & Design System Migration Standards

Use [MASTER.md](design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) as the UI source of truth. Apply any relevant [page overrides](design-system/ho-tro-giao-duc-tich-hop-ai/pages/) for the layout rules they explicitly override.

Apply these standards to new and migrated UI code.

- Use semantic design tokens. Keep new raw hex colors, hardcoded utility colors, and inline styles out of UI code.
- Keep normal text contrast at least 4.5:1 and touch targets at least 44 × 44 px.
- Keep keyboard focus rings visible, give icon-only buttons an explicit `aria-label`, and honor `prefers-reduced-motion`.
- Handle loading, empty, and error states consistently. Prevent text clipping on narrow viewports and at zoom. Convey status with text or another cue that works without color.

**Ratchet rule for `code-review` (Standards axis).** Enforce this file and `MASTER.md` strictly on newly added diff lines and components within the active ticket scope. Untouched legacy UI debt outside the ticket is non-blocking.

Check UX acceptance criteria and behavior invariants independently on the Spec axis. Cite the exact file, line number, and violated rule for each finding. See [AGENTS.md §§ 5–6](AGENTS.md#5-ui-quality-baseline) for the UI quality baseline and review rules.
