---
name: typo
description: Apply research-grounded typography rules for web, PDF, email. Covers line length, font sizing, contrast, dark mode, mobile, and Japanese. Use when writing CSS or reviewing readability.
---

# Typography

Research-grounded decisions for every surface where humans read text. The
philosophy: the browser renders semantic HTML correctly; every typographic
decision on top of that is a bet. This skill records the bets worth making —
each grounded in research — and the ones to skip.

The iA Writer principle applies: fewer decisions, made well, applied consistently.

---

## Modes

### Generative — New Project

When starting a new page, component, or document:

1. **Establish tokens first.** Generate a typography token file (section 6) before writing any component CSS. Every size, color, and spacing value should reference a token.
2. **Detect language.** If the project serves Japanese content, apply the Japanese overrides (section 3) from the start — not as a retrofit.
3. **Set the reading container.** Every text-bearing surface gets a `max-width` constraint. No exceptions.
4. **Ship both color schemes.** Default to `prefers-color-scheme`. Never force one mode.
5. **Verify mobile.** Viewport meta tag, fluid font sizes via `clamp()`, touch targets ≥ 44px.
6. **Reader controls.** For reading-focused interfaces, provide user-facing font size control (e.g., 3 steps: small/default/large via a `--fs-scale` CSS variable multiplier). For Japanese content, offer horizontal/vertical mode toggle with per-content persistence.
7. **Write the project ledger.** Create `TYPOGRAPHY.md` in the project root (see section 7).

### Review — Existing Project

When auditing existing CSS, HTML, or rendered output:

1. **Line length** — is body text constrained to 45–80 CPL (Latin) or 30–40 CPL (Japanese)?
2. **Font size** — is body ≥ 16px on mobile, ≥ 18px on desktop?
3. **Line height** — is body ≥ 1.5 (Latin) or ≥ 1.65 (Japanese)?
4. **Contrast** — does body text meet 4.5:1 minimum? Compute from actual hex values.
5. **Dark mode** — is `#000` background or `#fff` text present? Both are violations.
6. **Japanese** — is `lang="ja"` declared? Is `line-break: strict` set? Is `font-style: italic` absent?
7. **Type scale** — are there more than 6 distinct sizes? Is the ratio consistent?
8. **Mobile** — viewport meta present? Touch targets ≥ 44px?
9. **Prohibitions** — scan for every item in section 4.
10. **Vertical text** — if Japanese content uses `writing-mode: vertical-rl`: is `text-align` set to `start` (not `justify`)? Is column height capped (~22em)? Is `width: max-content` set? Is `overflow-x: hidden` absent from body?
11. **Reader controls** — for reading interfaces: is font size adjustable? For Japanese: is writing mode toggleable with persistence?
12. **Write the project ledger.** Create or update `TYPOGRAPHY.md` in the project root (see section 7).

Report each finding with: **property**, **current value**, **correct value**, **why**.

---

## 1. Core Decisions (Latin / General)

Apply these unless the project brief specifies otherwise.

### 1.1 Line Length
```css
.text-container {
  max-width: min(90vw, 65ch);
  margin-inline: auto;
}
```
- Target: 60–65 CPL for reading. Hard limits: 45 min, 80 max.
- Use `ch` for Latin — scales with font size and zoom.
- Bringhurst: 45–75 CPL. Baymard: sweet spot ~65. Ruder: 50–60 for max speed.
- The tension (Dyson & Haselgrove 2001): speed peaks wider, comprehension peaks narrower. For retention, bias toward 60–65.

### 1.2 Font Size
```css
:root {
  --size-body: clamp(16px, 1.1vw + 14px, 18px);
}
body { font-size: var(--size-body); }
```
- Desktop body: 18px target.
- Mobile minimum: 16px absolute floor.
- Text-heavy surfaces (articles): 18–24px. Interaction-heavy (UI): 14–20px.
- Minimum for any readable text anywhere: 12px.

### 1.3 Line Height
```css
body          { line-height: 1.5; }  /* at 65ch column */
h1, h2        { line-height: 1.1; }
h3, h4        { line-height: 1.2; }
caption, label { line-height: 1.3; }
```
Line height couples to column width — wider columns need more vertical space for accurate return sweeps:
- 45ch → 1.4
- 65ch → 1.5
- 80ch → 1.6

Mobile body: 1.55–1.6 (screens held closer, read in varied conditions).

### 1.4 Type Scale (1.25 major third from 16px)
```css
:root {
  --size-xs:   0.75rem;    /* 12px — captions, fine print */
  --size-sm:   0.875rem;   /* 14px — labels, metadata */
  --size-base: 1rem;       /* 16px — body, inputs, nav */
  --size-md:   1.25rem;    /* 20px — lead, section intro */
  --size-lg:   1.5625rem;  /* 25px — H3, card titles */
  --size-xl:   1.953rem;   /* 31px — H2 */
  --size-2xl:  2.441rem;   /* 39px — H1 */
  --size-3xl:  3.052rem;   /* 49px — hero/display */
}
```
- 1.25 for standard web UI. 1.333 for editorial/reading layouts. 1.125 for dense dashboards.
- Maximum 5–6 distinct sizes per interface. More signals a missing design system.

### 1.5 Color and Contrast
```css
:root {
  color-scheme: light dark;
  --color-text:           #1a1a1a;
  --color-text-secondary: #595959;
  --color-text-disabled:  #8a8a8a;
  --color-bg:             #f5f5f5;
  --color-surface:        #ffffff;
}
@media (prefers-color-scheme: dark) {
  :root {
    --color-text:           #e8e8e8;
    --color-text-secondary: #a0a0a0;
    --color-text-disabled:  #606060;
    --color-bg:             #121212;
    --color-surface:        #1e1e1e;
  }
}
```
- Light: target 7:1–10:1. Dark: target ~14:1.
- WCAG AA body text minimum: 4.5:1. Never drop below.
- Dark mode surfaces: `#121212` (base), `#1e1e1e` (+1), `#252525` (+2), `#2c2c2c` (+3).
- Dark mode accents: desaturate 20–40%. Never mechanically invert light-mode colors.

### 1.6 Font Weight as Hierarchy
| Weight | Value | Use for |
|--------|-------|---------|
| Regular | 400 | Body, most UI text |
| Medium | 500 | Active nav states |
| Semi-bold | 600 | Nav labels, buttons, subheadings |
| Bold | 700 | H1–H2, critical alerts only |
| Heavy | 800+ | Display/hero only |

Reserve bold for the top of hierarchy. Bold everywhere flattens the signal.

### 1.7 Spacing
```css
p + p { margin-block-start: 1.1em; }
h2    { margin-block-start: 2em; margin-block-end: 0.5em; }
h3    { margin-block-start: 1.75em; margin-block-end: 0.4em; }
```
Space above heading ≈ 2x space below — binds heading to its content.

### 1.8 Mobile
```css
/* Always include: <meta name="viewport" content="width=device-width, initial-scale=1"> */
:root {
  --size-h1: clamp(28px, 4vw + 16px, 48px);
  --size-h2: clamp(22px, 2.5vw + 16px, 32px);
  --size-h3: clamp(18px, 1.5vw + 14px, 25px);
}
a { padding-block: 0.25em; } /* Expand touch target without visual shift */
```
- Portrait: line length resolves naturally. Landscape: `min(90vw, 65ch)` caps it.
- Touch targets: 44x44px minimum (Apple HIG, WCAG 2.5.5).
- Use `rem` for font sizes, `em` for spacing, `px` only for borders.

### 1.9 Font Selection and Loading

**Selection quick picks:**

| Context | Top pick | Runner-up |
|---------|----------|-----------|
| Web UI | Inter | Source Sans 3 |
| Long-form reading | Literata | Charter |
| Code | JetBrains Mono | Fira Code |
| Display headings | Fraunces (serif) / Space Grotesk (sans) | Playfair Display |
| Japanese sans | Noto Sans JP | M PLUS 1 |
| Japanese serif | Shippori Mincho | Zen Old Mincho |
| "Just pick a system" | Source superfamily (Sans + Serif + Code) | IBM Plex superfamily |

**System font stacks** (zero loading cost):
```css
/* Sans-serif (UI) */
font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", sans-serif;

/* Serif (reading/editorial) */
font-family: Georgia, "Times New Roman", serif;
```

**Loading defaults:**
- Self-host fonts. Cache partitioning killed the CDN advantage.
- woff2 only. Drop all other formats.
- `font-display: optional` as default. Use `swap` only for brand-critical display text.
- Variable fonts when using 2+ weights of the same family.
- Font budget: < 100KB total per page.
- Subset aggressively. Use `unicode-range` or `glyphhanger`.
- Enable `font-optical-sizing: auto` when using variable fonts.

**Pairing rule:** Two typefaces maximum. Superfamilies eliminate pairing risk entirely. When pairing across families, match x-height and proportions; contrast by category (serif + sans).

**Anti-patterns to flag in review mode:**
- Montserrat + Roboto without a stated reason
- Display faces used for body text
- More than 2 weight files loaded but only 1-2 used
- Faux italic (no true italic in the font)
- Two fonts from the same category
- Full Japanese font loaded without subsetting (2MB+)

---

## 2. Heading Line Length

| Level | Max CPL |
|-------|---------|
| Hero / H1 | 30-40 |
| H2 | 40-60 |
| H3 | 50-65 |
| Microcopy (CTAs) | 20-35 |

Long H1s dilute the message. Cap hero text at ~35 characters.

---

## 3. Japanese Typography Overrides

**Activate when:** `lang="ja"` is present, Japanese characters appear in content, or the project brief mentions Japanese.

**First action:** verify `lang="ja"` is set on `<html>` or the containing element.

### 3.1 Block Defaults (Horizontal)
```css
:lang(ja) {
  max-width: min(90vw, 38em);    /* em, not ch */
  line-height: 1.7;
  letter-spacing: 0.05em;
  text-align: justify;
  text-align-last: left;
  line-break: strict;
  word-break: keep-all;
  overflow-wrap: break-word;
}
```

### 3.2 Headings
```css
:lang(ja) h1, :lang(ja) h2, :lang(ja) h3 {
  line-height: 1.25;
  letter-spacing: 0;
  word-break: auto-phrase;
}
```

### 3.3 Font Stacks
```css
/* Gothic (sans-serif) */
:lang(ja) {
  font-family:
    'Hiragino Kaku Gothic ProN',
    'Yu Gothic', YuGothic,
    'Meiryo',
    'Noto Sans JP', sans-serif;
}

/* Mincho (serif) */
.reading-content:lang(ja) {
  font-family:
    'Hiragino Mincho ProN',
    'Yu Mincho', YuMincho,
    'Noto Serif JP', serif;
}
```

### 3.4 Mixed Content
```css
:lang(ja) .latin-inline { font-size: 1.1em; }
:lang(ja) span.ja-inline { font-size: 0.9em; }

@supports (text-autospace: ideograph-alpha) {
  :lang(ja) { text-autospace: ideograph-alpha ideograph-numeric; }
}
```

### 3.5 Punctuation Spacing
```css
:lang(ja) { text-spacing-trim: trim-start; }
```

### 3.6 Emphasis (not italics)
```css
.emphasis-ja {
  text-emphasis: filled circle;
  text-emphasis-position: over right;
}
```

### 3.7 Font Subsetting
```css
@font-face {
  font-family: 'Noto Sans JP';
  src: url('...') format('woff2');
  unicode-range: U+3000-9FFF, U+F900-FAFF, U+FF00-FFEF;
}
```

### 3.8 Vertical Text
```css
.vertical-content {
  writing-mode: vertical-rl;
  max-width: none;
  width: max-content;
  height: min(calc(100dvh - 7rem), 22em);
  text-align: start;
  line-height: 1.7;
  letter-spacing: 0.05em;
}

.vertical-scroll {
  overflow-y: hidden;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  display: flex;
  justify-content: center;
  align-items: center;
}
```

**Critical traps:** `height` controls column length (not `max-width`). Use `width: max-content` (not `auto`). Avoid `display: flex` on parent without `flex-shrink: 0`. Never `overflow-x: hidden` on body. Use `text-align: start` (not `justify`).

### 3.9 Rule Inversions Summary

| Property | Latin | Japanese (horizontal) | Japanese (vertical) |
|----------|-------|-----------------------|---------------------|
| CPL target | 60-65 | 30-40 | 20 chars/column |
| Column constraint | `max-width` | `max-width: 38em` | `height: 22em` |
| Width unit | `ch` | `em` | `em` |
| Line-height | 1.5 | 1.7 | 1.7 |
| Letter-spacing | 0 | 0.05em | 0.05em |
| Text alignment | left | justify | start |
| Italics | available | never | never |

---

## 4. Absolute Prohibitions

### Latin
1. `text-align: justify` on Latin text
2. `font-size` below 12px for any readable text
3. `#000` on `#fff` for body text
4. `#000` as dark mode background
5. More than 6 distinct font sizes without documented reason
6. Letter-spacing on mixed-case body text
7. Full-width liquid layout for long-form reading
8. Mechanical dark mode inversion
9. ALL-CAPS for text longer than 4-5 words
10. Omitting viewport meta tag

### Japanese
1. `word-break: break-all` on Japanese text
2. `font-style: italic` on Japanese text
3. `ch` units for Japanese column width
4. Omitting `lang="ja"`
5. Full Japanese font without subsetting (2MB+)
6. Default browser font for Japanese
7. `text-align: justify` without `text-align-last: left` (horizontal only)
8. Ignoring punctuation spacing
9. `text-align: justify` on vertical Japanese text
10. `overflow-x: hidden` on body with vertical text
11. `width: auto` on vertical-rl containers in flex contexts

---

## 5. Non-Web Surfaces

### PDF Generation
- Line length: 60-65 CPL. Font size: 11-12pt body. Line height: 1.4-1.5.
- Japanese: 30-40 CPL, 1.6-1.7 line height.

### Email Templates
- Body font size: 16px minimum. Line length: 550-600px max-width.
- Use inline styles. Test dark mode auto-inversion. System font stacks only.

### Document Generation
- Same CPL and line-height targets as web.
- DOCX: 11pt body, 1.5 line spacing, 6pt paragraph spacing.

---

## 6. CSS Token File

When starting a new web project, generate this token file as the typography foundation:

```css
/* typography-tokens.css */
:root {
  --size-xs:   0.75rem;
  --size-sm:   0.875rem;
  --size-base: 1rem;
  --size-md:   1.25rem;
  --size-lg:   1.5625rem;
  --size-xl:   1.953rem;
  --size-2xl:  2.441rem;
  --size-3xl:  3.052rem;

  --lh-body:     1.5;
  --lh-heading:  1.1;
  --lh-subhead:  1.2;
  --lh-label:    1.3;
  --lh-body-ja:  1.7;

  --font-ja: 'Hiragino Kaku Gothic ProN', 'Yu Gothic', YuGothic, 'Meiryo', 'Noto Sans JP', sans-serif;

  --color-text:           #1a1a1a;
  --color-text-secondary: #595959;
  --color-text-disabled:  #8a8a8a;
  --color-bg:             #f5f5f5;
  --color-surface:        #ffffff;

  --fs-scale: 1;
  --column-height-ja: 22em;
  --paragraph-gap: 1.1em;

  color-scheme: light dark;
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-text:           #e8e8e8;
    --color-text-secondary: #a0a0a0;
    --color-text-disabled:  #606060;
    --color-bg:             #121212;
    --color-surface:        #1e1e1e;
  }
}

body {
  font-size: calc(clamp(16px, 1.1vw + 14px, 18px) * var(--fs-scale));
  line-height: var(--lh-body);
  color: var(--color-text);
  background-color: var(--color-bg);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", sans-serif;
  font-optical-sizing: auto;
}

.reading-content {
  max-width: min(90vw, 65ch);
  margin-inline: auto;
}

h1 { font-size: clamp(28px, 4vw + 16px, 48px); line-height: var(--lh-heading); }
h2 { font-size: clamp(22px, 2.5vw + 16px, 32px); line-height: var(--lh-heading);
     margin-block-start: 2em; margin-block-end: 0.5em; }
h3 { font-size: clamp(18px, 1.5vw + 14px, 25px); line-height: var(--lh-subhead);
     margin-block-start: 1.75em; margin-block-end: 0.4em; }

:lang(ja) {
  max-width: min(90vw, 38em);
  line-height: var(--lh-body-ja);
  letter-spacing: 0.05em;
  text-align: justify;
  text-align-last: left;
  line-break: strict;
  word-break: keep-all;
  overflow-wrap: break-word;
  font-family: var(--font-ja);
}
```

---

## 7. Project Ledger

Every project this skill touches gets a `TYPOGRAPHY.md` file in the project root. This is the typography decision record. Create it at the end of every generative or review session.

**Current State table:** overwrite each session. **Session Log entries:** append-only, newest first.

Be specific — write actual hex values, pixel sizes, `clamp()` expressions. Cite skill section numbers.
