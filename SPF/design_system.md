# Vedubox LMS Design System Specification (`DESIGN.md`)

## 1. Brand Identity & Overview
Vedubox is an enterprise-grade, all-in-one Learning Management System (LMS), Virtual Classroom, Assessment & Proctoring platform. The design aesthetic communicates **clarity, enterprise trustworthiness, modular scalability, and modern SaaS precision**.

- **Personality**: Professional, clean, accessible, modern European SaaS, reliable.
- **Visual Metaphor**: Modular building blocks ("Countless modules, one platform"), unified workspace, effortless collaboration, and high-performance cloud security.
- **Form Factor Context**: Dense web portals, responsive dashboards, enterprise admin consoles, virtual classroom video overlays, and student mobile interfaces.

---

## 2. Color Palette & Token Definitions

### Primary Brand & Interactive Colors
The signature Vedubox blue provides strong focal authority across action items, status badges, and interactive controls.

- **Primary Blue (`brand-primary`)**: `#0D6EFD` (Core brand primary, main CTA buttons, active tab indicators, link hovers)
- **Primary Dark / Hover (`brand-primary-hover`)**: `#0b5ed7` (Button hover states, pressed indicators)
- **Primary Deep (`brand-primary-dark`)**: `#0a48a3` (Dark accents, deep headers, active sidebar focus)
- **Primary Subtle / Light Tint (`brand-primary-subtle`)**: `#e7f1ff` (Badge backgrounds, soft active list items, pill filters)
- **Navy Accent / Dark Mode Neutral (`brand-navy`)**: `#0f172a` (Deep slate heading color, high-contrast dark elements)

### Supporting Accents & Module Categorization
Used for module badge tags, interactive status markers, and product section coding:
- **Purple / AI Lab (`module-ai`)**: `#6366f1` / Light: `#eef2ff` (AI tools, generative workflows, automated quizzes)
- **Teal / Live Classroom (`module-live`)**: `#0ea5e9` / Light: `#e0f2fe` (Virtual classrooms, webcams, streaming status)
- **Amber / Proctoring & Exams (`module-exam`)**: `#f59e0b` / Light: `#fef3c7` (Assessment modules, timer indicators, questions)
- **Emerald / Certifications (`module-cert`)**: `#10b981` / Light: `#ecfdf5` (Issued certificates, SCORM compliance verified, pass rate)
- **Cyan / Community (`module-community`)**: `#06b6d4` / Light: `#ecfeff` (Discussion forums, peer questions, social engagement)
- **Rose / Danger & Live Indicator (`status-danger`)**: `#ef4444` / Light: `#fef2f2` ("LIVE" stream badges, error toasts, critical alerts)

### Surfaces & Background Neutrals
- **Canvas / App Surface (`surface-bg`)**: `#faf8ff` (Warm soft neutral tinted white preventing eye fatigue)
- **Container Lowest (`surface-card`)**: `#ffffff` (Pure white cards, elevated modals, data tables)
- **Container Low / Striped (`surface-subtle`)**: `#f2f3ff` (Table zebra stripes, muted sidebar strips, card borders)
- **Border Default (`border-subtle`)**: `#e2e8f0` (Crisp 1px card separators, input borders, divider rules)
- **Border Focus / Glow (`border-focus`)**: `rgba(13, 110, 253, 0.4)` (Active inputs, focused interactive components)

### Typography & Ink Hierarchy
- **Text Headings / Highest Contrast (`text-primary`)**: `#0f172a` (Primary headings, high-importance labels, table headers)
- **Text Body (`text-secondary`)**: `#334155` (Long-form descriptions, standard content paragraphs, form labels)
- **Text Muted / Caption (`text-muted`)**: `#64748b` (Timestamps, metadata, secondary captions, placeholders)
- **Text Inverted (`text-white`)**: `#ffffff` (On primary buttons, dark toolbars, banner alerts)

---

## 3. Typography Scale & Fonts

- **Font Family**: 
  - Primary: `'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
  - Monospace (Code/IDs/Tokens): `'JetBrains Mono', 'Fira Code', monospace`
- **Heading Styles**:
  - `Display / Hero`: `font-size: 2.75rem (44px)` to `3.25rem (52px)`, `line-height: 1.15`, `font-weight: 800`, tracking: `-0.025em`
  - `H1 / Section Titles`: `font-size: 2.25rem (36px)`, `line-height: 1.25`, `font-weight: 700`, tracking: `-0.02em`
  - `H2 / Subsection Titles`: `font-size: 1.5rem (24px)`, `line-height: 1.3`, `font-weight: 700`, tracking: `-0.015em`
  - `H3 / Card Headings`: `font-size: 1.125rem (18px)`, `line-height: 1.4`, `font-weight: 600`
  - `H4 / Module Titles`: `font-size: 1rem (16px)`, `line-height: 1.5`, `font-weight: 600`
- **Body Styles**:
  - `Body Large (Lead)`: `font-size: 1.125rem (18px)`, `line-height: 1.6`, `font-weight: 400`
  - `Body Regular`: `font-size: 0.9375rem (15px)`, `line-height: 1.55`, `font-weight: 400`
  - `Body Small / Caption`: `font-size: 0.8125rem (13px)`, `line-height: 1.45`, `font-weight: 500`
  - `Overline / Kicker / Eyebrow`: `font-size: 0.75rem (12px)`, `line-height: 1`, `font-weight: 700`, `letter-spacing: 0.08em`, `text-transform: uppercase`

---

## 4. Spacing, Elevation & Corner Radii

### Spacing Scale
- `2xs`: `4px` (Badge paddings, icon margins)
- `xs`: `8px` (Button gap, tag inner spacing)
- `sm`: `12px` (Dense card padding, input vertical padding)
- `md`: `16px` (Standard card padding, component gutter)
- `lg`: `24px` (Content grid spacing, modal padding)
- `xl`: `32px` (Section sub-gap, dashboard widget margins)
- `2xl`: `48px` (Section vertical rhythms)
- `3xl`: `64px` (Major viewport break & hero spacing)

### Corner Radii (Roundness: `ROUND_EIGHT`)
- `Control Radii`: `8px` (`rounded-lg` for buttons, text fields, dropdowns)
- `Card Radii`: `12px` (`rounded-xl` for module cards, feature widgets)
- `Container / Shell Radii`: `16px` to `20px` (`rounded-2xl` for modals, hero live-training mockups)
- `Pill Radii`: `9999px` (`rounded-full` for chips, status badges, avatars)

### Elevation & Depth
- **Level 1 (Subtle / Card)**: `box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)`
- **Level 2 (Hover / Elevated Card)**: `box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.08), 0 2px 4px -2px rgba(0, 0, 0, 0.05)`
- **Level 3 (Modal / Live Screen Overlay)**: `box-shadow: 0 20px 25px -5px rgba(13, 110, 253, 0.07), 0 8px 10px -6px rgba(0, 0, 0, 0.05)`
- **Glassmorphic Surface**: `background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(12px); border: 1px solid rgba(255, 255, 255, 0.5)`

---

## 5. Reusable Component Patterns

### 1. Primary & Secondary Action Buttons
- **Primary CTA**: Background `#0D6EFD`, text `#ffffff`, border radius `8px`, horizontal padding `20px`, vertical `10px`, font-weight `600`, with smooth hover transform `translateY(-1px)` and background transition to `#0b5ed7`.
- **Secondary / Outline**: Background transparent / white, border `1px solid #cbd5e1`, text `#0f172a`, hover background `#f8fafc`.
- **Ghost / Text CTA**: Transparent with text color `#0D6EFD`, font-weight `600`, arrow icon translation on hover.

### 2. Module Feature Cards ("One Platform" Grid)
- Clean card with `1px solid #e2e8f0` border, `12px` border radius, pure white background `#ffffff`.
- Top row: Module icon inside a soft pastel rounded square (e.g. 40x40px, `#e7f1ff` background with `#0D6EFD` icon).
- Body: 16px bold title, 14px muted description (2-3 lines).
- Bottom: Feature chip tags (e.g. `SCORM & xAPI Supported`, `Auto Cloud-Recording`) in 11px uppercase pill tags.

### 3. Live Video / Virtual Classroom Badges
- Floating pills inside interactive previews:
  - `Live Status`: Solid `#ef4444` dot with pulse animation, followed by bold white uppercase text `LIVE`.
  - `Participant Counter`: Translucent dark glass (`rgba(15, 23, 42, 0.75)`), white text, attendee icon.

### 4. Enterprise Trust & Proof Badges
- Client logo carousels rendered in crisp monochrome slate (`#64748b`) with hover transition to full brand tone.
- Verified review snippets pairing 5-star golden badge clusters with quotation text and enterprise stakeholder credentials.

---

## 6. Implementation & CSS Tokens

```css
:root {
  /* Brand Primitives */
  --vd-primary: #0d6efd;
  --vd-primary-hover: #0b5ed7;
  --vd-primary-dark: #0a48a3;
  --vd-primary-subtle: #e7f1ff;
  
  /* Module Accents */
  --vd-accent-ai: #6366f1;
  --vd-accent-live: #0ea5e9;
  --vd-accent-exam: #f59e0b;
  --vd-accent-cert: #10b981;
  
  /* Neutrals & Surfaces */
  --vd-bg-page: #faf8ff;
  --vd-surface-card: #ffffff;
  --vd-surface-subtle: #f2f3ff;
  --vd-border-subtle: #e2e8f0;
  
  /* Text */
  --vd-text-heading: #0f172a;
  --vd-text-body: #334155;
  --vd-text-muted: #64748b;
  
  /* Geometry */
  --vd-radius-control: 8px;
  --vd-radius-card: 12px;
  --vd-radius-frame: 16px;
  --vd-radius-pill: 9999px;
  
  /* Elevation */
  --vd-shadow-card: 0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05);
  --vd-shadow-hover: 0 10px 15px -3px rgba(13, 110, 253, 0.08), 0 4px 6px -4px rgba(0, 0, 0, 0.05);
}
```
