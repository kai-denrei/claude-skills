# SKILL: Text Condensation (Signal Extraction)

## What This Skill Does

This skill compresses text to its minimum load-bearing form. It removes all content whose absence changes no downstream inference — throat-clearing, redundant framing, decorative language, false scaffolding — while preserving every proposition that carries signal. The output is laconic but complete: slightly staccato is acceptable, loss of meaning is not.

---

## Theoretical Grounding

Three frameworks jointly define the target:

**Grice's Maxim of Quantity + Manner**
Say no more than is required. Be brief. Avoid obscurity and unnecessary prolixity. These are not style preferences — they are cooperative communication norms. Text that violates them imposes processing cost without cognitive return.

**Shannon Redundancy**
Natural language is massively redundant relative to its information content. Compression is the correct mental model. The task is to find the minimum encoding that preserves all bits of signal.

**Relevance Theory (Sperber & Wilson)**
Every utterance carries an implicit promise: the processing effort required is worth the cognitive effect delivered. Fluff breaks this contract. A condensed text renegotiates the contract in the reader's favor.

---

## The Core Operation

For any unit of text (title, subtitle, sentence, paragraph, section, full document), apply the following test to each element:

> **"If I remove this, does any downstream inference change?"**

- If **no** → cut.
- If **yes** → keep. Then ask: can it be expressed in fewer words without changing that inference?

This is the decision function. Apply it recursively until no further cuts pass the test.

---

## Taxonomy of Cuttable Content

These categories account for the majority of recoverable signal loss:

### 1. Throat-Clearing
Preamble that announces what is about to happen instead of just doing it.
- *Before:* "In this article, we will explore the statistical properties of Settlers of Catan in depth."
- *After:* cut entirely — the article title already carries this.

### 2. False Subjects and Nominalizations
Constructions that bury the verb in a noun phrase, requiring a dummy subject.
- *Before:* "There is a significant amount of variation in the outcomes."
- *After:* "Outcomes vary significantly."

### 3. Intensifiers Without Content
Words that claim emphasis without adding information.
- Targets: *very, quite, extremely, incredibly, really, notably, particularly, especially, remarkably*
- *Before:* "This is an extremely important distinction."
- *After:* "This distinction matters." (or cut if the distinction itself makes this clear)

### 4. Apophasis and Meta-Commentary
Statements about the text rather than statements in the text.
- *Before:* "It's worth pausing to consider what this actually means."
- *After:* just say what it means.

### 5. Redundant Scope Statements
Declaring what the text covers when the content itself demonstrates coverage.
- *Before:* "Every number on the board, every card you buy, and every roll you're waiting on has an exact probability."
- *After:* "Every dice roll and purchase has an exact probability."

### 6. Decorative Framing
Language whose function is to make the text feel more substantial, interesting, or authoritative — without adding information.
- *Before:* "Here's what the math actually says."
- *After:* cut — "actually" signals nothing; the math will speak.

### 7. Symmetrical Elaboration
Lists that repeat the same proposition in slightly different dress to create the impression of depth.
- *Before:* "This affects beginners, newcomers to the game, and players who are just starting out."
- *After:* "This affects beginners."

### 8. Hedge Stacking
Multiple hedges on the same claim, where one suffices.
- *Before:* "This might possibly suggest that perhaps..."
- *After:* "This suggests..." or pick one hedge if genuinely warranted.

---

## Scope-Specific Rules

Different text units require slightly different application of the core operation:

### Titles
- Strip subtitles that merely restate the title in longer form.
- Remove genre markers when obvious from context ("A Study of..." "An Analysis of..." "A Deep Dive into...")
- Preserve proper nouns, domain terms, and any word that constrains the search space for the reader.
- *Example:* "A Statistical Anatomy of Settlers of Catan" → "Settlers of Catan: Statistics" or "Settlers of Catan by the Numbers"

### Subheadings / Ledes
- Must earn their place against the title — no overlap.
- Should advance the reader's model of what they're about to read, not describe it.
- *Example:* "Every number on the board, every card you buy, and every roll you're waiting on has an exact probability. Here's what the math actually says." → "Every roll, purchase, and board position has an exact probability."

### Body Sentences
- One proposition per sentence is the target.
- If a sentence contains a proposition and its own explanation, consider whether the explanation is load-bearing. If the proposition is self-evident to the target reader, cut the explanation.

### Paragraphs
- First sentence should carry the full load of the paragraph's claim.
- Remaining sentences add only if they introduce new sub-propositions or necessary evidence.
- A paragraph that could be replaced by its first sentence should be replaced by its first sentence.

### Full Documents / Articles
- Identify the core claim. Every section should be traceable to it.
- Sections that are not traceable are structural throat-clearing — cut or merge.
- Introduction/conclusion symmetry is often redundant: if the intro is strong, the conclusion may add nothing.

---

## What NOT to Cut

These categories are load-bearing even when they look like candidates:

**Precision terms** — domain-specific language that carries more information than its plain substitute. "Hexadecimal probability distribution" is not replaceable by "the numbers" without loss.

**Necessary hedges** — a single qualifier on a genuinely uncertain claim ("typically," "in most cases") is load-bearing. The claim without it becomes false.

**Structural connectives** — *however, therefore, because, although* — these encode logical relationships. Removing them forces the reader to infer the relationship, which may introduce ambiguity.

**Contrast markers** — "X is common; Y is rare" should not become "X is common. Y is rare." The semicolon carries the contrast.

**Reader orientation in long text** — in documents exceeding ~1500 words, brief signposting sentences ("Three factors drive this:") reduce cognitive load enough to justify their cost. Below that threshold, cut them.

---

## Quality Tests

Before delivering condensed output, apply:

1. **The Inference Test** — does the condensed version support every inference the original supported? If not, something load-bearing was cut.
2. **The Staccato Tolerance Test** — is the output intelligible even if slightly abrupt? Acceptable. Is it ambiguous? Not acceptable.
3. **The Target Reader Test** — who is the intended reader? What can they be assumed to already know? Compression is always relative to a reader model.
4. **The No-Synonyms Test** — did you replace a short word with a long one in the service of "sounding better"? Undo it.

---

## Compression Ratio Expectations

These are rough benchmarks, not targets. Signal density varies by source material.

| Source type | Typical recoverable redundancy |
|---|---|
| Marketing / landing page copy | 50–70% |
| Blog post / article lede | 40–60% |
| Academic abstract | 20–35% |
| News lede (AP style) | 10–20% |
| Technical specification | 5–15% |
| Already-condensed prose (Hemingway, Strunk) | near 0% |

---

## Failure Modes to Avoid

**Over-compression** — cutting load-bearing hedges, contrast markers, or precision terms. The result is false, ambiguous, or loses domain specificity.

**Voice erasure** — if the source text has a deliberate stylistic register, compression should preserve register at sentence level even while cutting content. A casual register compressed into bureaucratic terseness is a failure mode.

**Staccato past intelligibility** — laconic is acceptable; telegraphic to the point of ambiguity is not. The target is *clear* compression, not maximum compression.

**Synonym substitution** — replacing cut words with longer alternatives to smooth the rhythm. This negates the compression.

**Restructuring instead of cutting** — rewriting the text as a different text, rather than extracting the signal from the existing one. This skill is extraction, not rewriting.

---

## Example: End-to-End Application

**Input (article lede):**
> "Every number on the board, every card you buy, and every roll you're waiting on has an exact probability. Here's what the math actually says."

**Step 1 — Identify propositions:**
- P1: All game elements (board numbers, cards, rolls) have exact probabilities.
- P2: This article will show you those probabilities. (Meta — cut; the article itself does this.)

**Step 2 — Apply taxonomy:**
- "Every number on the board, every card you buy, and every roll you're waiting on" — symmetrical elaboration. All three items reduce to "every game element" or can be sampled: "every roll, card, and board number."
- "has an exact probability" — keep, this is the claim.
- "Here's what the math actually says." — apophasis + empty intensifier ("actually"). Cut.

**Step 3 — Reconstruct:**
> "Every roll, card, and board number has an exact probability."

**Compression:** 34 words → 10 words. No inference lost.

---

## References (Theoretical Anchors)

- Grice, H.P. (1975). "Logic and Conversation." — Quantity and Manner maxims.
- Sperber, D. & Wilson, D. (1986). *Relevance: Communication and Cognition.* — Processing effort vs. cognitive effect.
- Shannon, C. (1948). "A Mathematical Theory of Communication." — Redundancy as a formal concept.
- Strunk, W. & White, E.B. *The Elements of Style.* — "Omit needless words."
- Williams, J.M. *Style: Lessons in Clarity and Grace.* — Nominalizations, false subjects, clutter taxonomy.
- Zinsser, W. *On Writing Well.* — Abstraction cutting, journalism lineage.
