# CSS Contracts by Slot

Lookup reference. Read when applying Step 4 of the workflow.

## Baseline (apply to every reading interface)

```css
html { font-size: 17px; }
body {
  line-height: 1.65;
  text-wrap: pretty;
  hyphens: auto;
  text-rendering: optimizeLegibility;
  font-feature-settings: "kern" 1, "liga" 1;
  font-optical-sizing: auto;
}
.content-column { max-width: 65ch; }
h1, h2, h3, h4 { text-wrap: balance; letter-spacing: -0.01em; }
```

## Constants

```css
:root {
  --measure: 65ch;
  --body-size: 17px;
  --body-lh: 1.65;
  --rhythm-xs: 0.25rem;   /* within a component */
  --rhythm-sm: 0.5rem;    /* bonded pairs */
  --rhythm-md: 1rem;      /* between paragraphs */
  --rhythm-lg: 2rem;      /* between sections */
  --rhythm-xl: 4rem;      /* major page regions */
}
```

## Eyebrow
```css
font-family: var(--font-sans);
font-size: 11px;
letter-spacing: 0.14em;
text-transform: uppercase;
color: var(--color-text-tertiary);
margin-bottom: 0.5rem;
```

## Headline + Subhead
```css
/* Headline */
margin-bottom: 0.15rem;
letter-spacing: -0.01em;

/* Subhead */
font-size: 0.78x headline;
color: var(--color-text-secondary);
font-style: italic;
margin-bottom: 2.5rem;
```
Tight above, open below = compound unit.

## Section Number (margin)
```css
font-family: var(--font-sans);
font-size: clamp(3rem, 6vw, 5.5rem);
font-weight: 300;
color: var(--color-text-tertiary);
line-height: 1;
position: absolute;
left: -5rem;
top: 0.1rem;
```
Large because its role is spatial location. Muted because it is structure.

## Section Head (H2, H3)
```css
font-family: var(--font-sans);
font-size: 1.15rem;
font-weight: 500;
letter-spacing: 0.01em;
margin-top: 2.5rem;
margin-bottom: 0.6rem;
color: var(--color-text-primary);
```
Closer to paragraph below than paragraph above. Head belongs to what follows.

## Drop Cap
```css
p.has-dropcap::first-letter {
  font-size: 3.6em;
  line-height: 0.85;
  float: left;
  margin-right: 0.07em;
  margin-top: 0.04em;
  font-weight: 500;
}
```
One per major section. Cap-height aligns with line 1 top; baseline aligns 2-3 lines down.

## Epigraph (block quote)
```css
border-left: 2px solid var(--color-border-secondary);
padding-left: 1.25rem;
font-style: italic;
color: var(--color-text-secondary);
font-size: 0.94rem;
line-height: 1.55;
margin: 0 0 2rem 0;
```
Three signals required: left border + secondary color + italic. Two alone is insufficient.

## Sidenote (Pattern B only)
```css
.sidenote {
  font-family: var(--font-sans);
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--color-text-secondary);
  max-width: 24ch;
}
.sidenote-anchor {
  font-size: 0.7em;
  vertical-align: super;
  color: var(--color-text-tertiary);
}
```
Never taller than adjacent body text. Shorten or split if it overflows.

## Pull Quote
```css
font-size: 1.25rem;
font-style: italic;
border-top: 1px solid var(--color-border-primary);
border-bottom: 1px solid var(--color-border-primary);
padding: 1rem 0;
margin: 2.5rem 0;
text-align: left;  /* never center -- orphaned last lines */
```

## List
```css
/* block */
margin: 0.25rem 0 1.5rem 0;
padding-left: 1.5rem;
/* item */
margin-bottom: 0.4rem;
line-height: 1.55;
```

## Caption
```css
font-family: var(--font-sans);
font-size: 0.8rem;
line-height: 1.4;
color: var(--color-text-secondary);
margin-top: 0.4rem;
max-width: 50ch;
```

## Coda
```css
border-top: 0.5px solid var(--color-border-tertiary);
padding-top: 1.25rem;
margin-top: 2.5rem;
font-style: italic;
font-size: 0.9rem;
color: var(--color-text-secondary);
```
Three signals: top rule + reduced size + secondary color. All required.

## Metadata
```css
font-family: var(--font-sans);
font-size: 0.75rem;
color: var(--color-text-tertiary);
letter-spacing: 0.02em;
```
Position: below headline cluster (byline) or end of piece (dateline). Never between sections.

## Tufte Margin Grid (Pattern B)
```css
.page {
  display: grid;
  grid-template-columns: 1fr minmax(0, 65ch) 4rem minmax(0, 26ch) 1fr;
}
.body-content { grid-column: 2; }
.sidenote     { grid-column: 4; font-size: 0.8rem; color: var(--color-text-secondary); }
```
Collapse to Pattern A below 900px. Sidenotes move below their anchor paragraph.
