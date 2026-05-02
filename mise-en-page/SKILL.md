---
name: mise-en-page
description: >
  Spatial layout for reading interfaces — articles, essays, documentation, knowledge tools.
  Apply whenever laying out text-heavy content in HTML/CSS: "make this readable",
  "lay this out properly", "article layout", "document layout", "page composition",
  "make this beautiful", "typeset this", or any request to transform flat text into
  a polished reading experience. Also apply proactively when generating HTML/CSS for
  prose-heavy interfaces, even without explicit ask. The goal: layouts with the
  precision of classic typeset books, not web defaults.
---

# Mise en Page

Spatial organization of reading content: classify by semantic role, assign to zones, space to encode meaning, compose paragraphs as units. The standard: Knuth's TAOCP, Tufte's books, the Addison-Wesley CS series — authoritative, calm, inevitable.

---

## Principles

**Visual distance encodes semantic distance.** Elements sharing a thought cluster. Different thoughts separate. Layout is argument made in space.

**Name before position.** If you cannot name the slot an element belongs to, stop. Define the slot, then position. You cannot style what is not organized.

**Optimize the paragraph, not the line.** TeX evaluates entire paragraphs for break points. After laying out a section, evaluate the whole column. A line that looks fine alone may cause problems three paragraphs later.

**Default CSS spacing is not a layout. It is the absence of one.**

---

## Semantic Slots

Classify every element before writing CSS.

| Slot | Role |
|---|---|
| **Eyebrow** | Pre-title classifier (category, series, section label) |
| **Headline** | Primary entry point; the claim |
| **Subhead** | Qualification of headline |
| **Section number** | Numeric locator; belongs in margin, not column |
| **Section head** | Body-level heading; re-anchors mid-document |
| **Lead** | First body paragraph; orients the reader |
| **Drop cap** | Visual entry signal, first paragraph of major section |
| **Body** | Main prose |
| **Epigraph** | Sourced/framed quote, set apart from body |
| **Sidenote** | Margin annotation anchored to a body span |
| **Pull quote** | Extracted body text, amplified |
| **List** | Parallel itemization |
| **Caption** | Subordinate description of figure/table |
| **Coda** | Terminal element; closes the piece |
| **Metadata** | Structural info (date, author, tags) — not content |
| **Divider** | Explicit section break |

If an element resists classification, it is ambiguous. Restructure until the slot is obvious.

---

## Spatial Constants

**Measure** — the single highest-leverage variable in reading comfort:
- Long-form prose: 60-66ch
- Dense reference: 50-60ch
- Sidenotes/captions: 28-36ch

Set via `max-width` on the content column wrapper, not padding.

**Rhythm** — one base unit, all spacing derived:
```
xs: 0.25rem  — within a component
sm: 0.5rem   — bonded pairs (headline->subhead)
md: 1rem     — between paragraphs
lg: 2rem     — between sections
xl: 4rem     — major page regions
```
Gap between elements = tier matching their semantic distance. Mismatched tiers are structural lies.

**Scale contrast** — adjacent hierarchy levels need minimum 1.5x size ratio. Include at least one 3x+ contrast moment per composition (large section number, drop cap). Layouts without a weight moment are correct but flat.

**Elastic spacing** (from TeX's glue model) — use `clamp()`, `gap`, and relative units. Never hardcode pixel values for adaptive spacing.

---

## Zone Architectures

Choose one per document.

### Pattern A — Single Column
Default for articles, essays, pieces under ~1500 words.

```
   left margin     COLUMN (60-66ch)     right pad
   [§ number]      body text flows
   [eyebrow]       here
```

Column centered or left-anchored. Section numbers/eyebrows hang into left margin. Right side is whitespace, not wasted space.

### Pattern B — Tufte Margin
For long documents, technical writing with heavy annotation (>15% annotation content).

```
   pad    COLUMN (55%)    gutter    MARGIN (30%)    pad
          body text                 [sidenote]
          flows here                [figure]
```

Collapse to Pattern A below 900px.

---

## Reading Path

**Entry:** Eye enters top-left of content column. First element answers: *what am I reading?* Eyebrow + Headline answers completely.

**Cascade** — design the first three anchors:
1. Headline — what is this
2. Lead/epigraph — key claim or source
3. First paragraph — why it matters, what's the voice

If the composition feels directionless, fix anchors 1-3 before touching anything else.

**Section openers** — the most important moment after headline:
- Pre-section whitespace: xl gap (4-6rem)
- Section number in large muted type (4-6x body) in margin
- Section head in contrasting weight
- First paragraph with drop cap

This sequence — large number, head, drop cap, body — is the visual grammar of the typeset book.

**Exits:** End sections on a complete thought. Never on a bullet list (signals continuation) or a loose short paragraph (reads as orphan).

---

## Whitespace as Structure

Whitespace is the primary non-typographic hierarchy signal.

| Relationship | Gap |
|---|---|
| Same unit | < 1 line-height |
| Adjacent, independent | 1.5-2 line-heights |
| New section | 3+ line-heights or divider |

**Anti-pattern:** uniform spacing. When every element has the same margin-bottom, whitespace signals nothing.

---

## Typographic Color

Even gray value across text blocks. Squint to evaluate — disruptions locate problems.

Essential CSS:
- `text-wrap: pretty` — paragraph-level optimization, prevents word orphans
- `text-wrap: balance` — for headings/captions only
- `hyphens: auto` + `lang` attr — prevents rivers in justified text
- `font-optical-sizing: auto` — variable font optical size
- `letter-spacing: -0.01em` on headlines — large type needs tighter tracking

Justified text without `hyphens: auto` creates rivers. If hyphenation unavailable: ragged right, no exceptions.

---

## Widow/Orphan Control

| Failure | Fix |
|---|---|
| Single word on last line | `text-wrap: pretty` or `&nbsp;` before last word |
| Section head with no body below | Ensure head + first paragraph enter viewport together |
| Short final list item | Rephrase or extend |
| Coda cut from piece | Increase margin-top to attach to preceding text |

---

## Workflow

Execute in order.

1. **Classify** — assign every element to a slot. Write classification before touching CSS.
2. **Choose zone** — Pattern A or B.
3. **Set constants** — measure, rhythm, scale. See `references/css-contracts.md` for values.
4. **Apply slot contracts** — CSS per slot from `references/css-contracts.md`.
5. **Add weight moments** — 2-3 dramatic scale contrasts: section number + drop cap, epigraph pause, terminal coda.
6. **Check typographic color** — render, squint, fix rivers/loose lines.
7. **Check widows/orphans** — every last line, every section head proximity, every coda attachment.
8. **Diagnostics** — run checklist below.
9. **Aesthetics** — font choice, color, motion. Only after structure is correct.

---

## Diagnostics

| Failure | Fix |
|---|---|
| Measure too wide | `max-width: 62-66ch` on column wrapper |
| Uniform spacing | Tier-based rhythm; semantic distance = spatial distance |
| Epigraph looks like body | Needs all three: left border + secondary color + italic |
| Coda looks like body | Needs all three: top rule + reduced size + secondary color |
| Headline-subhead gap too large | `margin-bottom: 0.15rem` on headline |
| Section head floating | More top margin, less bottom — head belongs to what follows |
| Rivers | `hyphens: auto` or switch to ragged right |
| No weight moment | Add large section number, drop cap, or significant rule |
| Drop cap overuse | One per major section only |
| Sidenote overflow | Shorten or split across two anchors |
| Multiple alignment axes | One column = one alignment axis |
| Aesthetics before structure | Strip aesthetics, fix structure first |
