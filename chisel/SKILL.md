---
name: chisel
description: Compress text to its minimum load-bearing form — remove all content whose absence changes no downstream inference while preserving every proposition that carries signal. Use when the user asks to condense, tighten, trim, shorten, compress, edit for brevity, or remove fluff; when they say "make this shorter", "cut the fluff", "tighten this up", "too wordy", "too verbose", or paste text asking for a leaner version. Also triggers on /chisel.
argument-hint: [text or file-path]
---

# Chisel — Text Condensation

Compress text to its minimum load-bearing form. Slightly staccato is acceptable; loss of meaning is not.

## Input

- `$1` = inline text, or a file path to read
- If no argument, ask the user what to condense

## Process

### 1. Apply the Core Test

For every element (sentence, clause, phrase, word), ask:

> **If I remove this, does any downstream inference change?**

- No → cut.
- Yes → keep. Then: can it be said in fewer words without changing that inference?

Apply recursively until no further cuts pass.

### 2. Cut by Category

These account for most recoverable redundancy:

**Throat-clearing** — preamble that announces what's about to happen instead of doing it.
- "In this article, we will explore..." → cut entirely if the title covers it.

**False subjects / nominalizations** — buried verbs requiring dummy subjects.
- "There is a significant amount of variation in the outcomes." → "Outcomes vary significantly."

**Empty intensifiers** — *very, quite, extremely, incredibly, really, notably, particularly, remarkably*. Cut unless they change truth value.
- "This is an extremely important distinction." → "This distinction matters."

**Meta-commentary / apophasis** — statements about the text rather than in it.
- "It's worth pausing to consider what this actually means." → just say what it means.

**Symmetrical elaboration** — lists repeating the same proposition in different dress.
- "beginners, newcomers to the game, and players who are just starting out" → "beginners"

**Redundant scope statements** — declaring coverage the content already demonstrates.

**Decorative framing** — language whose function is to make text feel more substantial without adding information. "Here's what the math actually says." → cut.

**Hedge stacking** — multiple hedges on one claim. Pick one or zero.
- "might possibly suggest that perhaps..." → "suggests..."

### 3. Scope-Specific Rules

**Titles** — strip subtitles that restate the title. Remove genre markers ("A Study of...", "A Deep Dive into..."). Keep proper nouns and domain terms.

**Subheadings / ledes** — must advance beyond the title, not overlap with it.

**Sentences** — one proposition per sentence. If a sentence contains a claim and its own explanation, cut the explanation when the claim is self-evident to the target reader.

**Paragraphs** — if a paragraph can be replaced by its first sentence, replace it. Remaining sentences earn their place only by adding new sub-propositions or necessary evidence.

**Full documents** — identify the core claim. Every section traces to it or gets cut/merged. Intro/conclusion symmetry is often redundant.

### 4. Preserve Load-Bearing Content

Do NOT cut:

- **Precision terms** — domain language carrying more information than plain substitutes
- **Necessary hedges** — a single qualifier on a genuinely uncertain claim ("typically", "in most cases")
- **Structural connectives** — *however, therefore, because, although* encode logical relationships
- **Contrast markers** — "X is common; Y is rare" needs the contrast structure
- **Reader orientation in long text** — signposting ("Three factors drive this:") is justified above ~1500 words

### 5. Quality Checks

Before delivering:

1. **Inference test** — does the condensed version support every inference the original did?
2. **Ambiguity test** — laconic is fine, ambiguous is not.
3. **Reader test** — compress relative to what the target reader already knows.
4. **No-synonyms test** — did you swap a short word for a longer one to smooth rhythm? Undo it.
5. **Voice preservation** — if the source has a deliberate register (casual, formal, technical), maintain it. Casual compressed into bureaucratic is a failure.

## Output

Return the condensed text directly. If the input was long (>300 words), prepend a one-line summary of what was cut and approximate compression ratio.

## Failure Modes

- **Over-compression** — cutting hedges, contrast markers, or precision terms. Result becomes false or ambiguous.
- **Voice erasure** — flattening deliberate style into generic terseness.
- **Synonym substitution** — replacing cut words with longer alternatives defeats the purpose.
- **Restructuring** — this is extraction, not rewriting. Preserve the source's structure; remove what doesn't carry weight.
