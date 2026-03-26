---
name: scc
description: Use when the user wants to analyze a document (contract, legal, policy, academic) for semantic color coding. Highlights obligations, deadlines, penalties, monetary amounts, rights, definitions, legal references, parties, conditions, and scope with a fixed color taxonomy.
argument-hint: [file-path] [your-party-name]
---

# SemanticColorCoding — Document Semantic Analyzer

Analyze a document and generate a self-contained, color-coded HTML file with hover tooltips. "IDE for documents" — syntax highlighting for meaning, not code.

## Usage

```
/scc path/to/contract.pdf "Acme Corp"
/scc path/to/lease.md
/scc path/to/agreement.docx "Jane Doe"
```

- `$1` = file path (required). Supports: `.txt`, `.md`, `.pdf`, `.docx`
- `$2` = your party name (optional). If omitted, identify all parties and list them.

## Process

1. **Read the document** using the Read tool (PDF, TXT, MD) or extract text via Bash for DOCX (`npx mammoth $1 --output-format=text` if mammoth is available, otherwise instruct user).

2. **Analyze the full document text** using the taxonomy below. For every semantically significant span, classify it into exactly ONE category and assign a party.

3. **Generate a self-contained HTML file** with all CSS/JS inline. Save to the same directory as the input file, named `<filename>-scc.html`.

4. **Report summary** to the user: document type, language, party breakdown, annotation counts per category.

## Fixed Taxonomy (10 Categories)

You MUST use only these categories. Do not invent new ones.

| ID | Category | Dark Color | Light BG | Look For |
|----|----------|-----------|----------|----------|
| `obligations` | Obligations / Duties | `#E74C3C` | `#FDEDEC` | shall, must, is required to, doit, devra, est tenu de |
| `deadlines` | Deadlines / Time-bound | `#E67E22` | `#FDF2E9` | dates, within X days, no later than, à compter du |
| `penalties` | Penalties / Consequences | `#C0392B` | `#F9EBEA` | breach, termination, indemnify, en cas de manquement |
| `monetary` | Monetary / Financial | `#F1C40F` | `#FEF9E7` | $, €, amounts, fees, payment terms, compensation |
| `rights` | Rights / Permissions | `#27AE60` | `#EAFAF1` | may, entitled to, has the right, peut, a le droit |
| `definitions` | Definitions / Terms | `#3498DB` | `#EBF5FB` | defined terms, "means", hereinafter referred to as |
| `legal_refs` | Legal References | `#5D6D7E` | `#EAECEE` | article, section, pursuant to, statute citations |
| `parties` | Parties / Entities | `#8E44AD` | `#F4ECF7` | named parties, roles (landlord, tenant, employer) |
| `conditions` | Conditions / Triggers | `#1ABC9C` | `#E8F8F5` | if, provided that, subject to, unless, in the event |
| `scope` | Scope / Limitations | `#7F8C8D` | `#EBEDEF` | excluding, does not apply, limited to, except |

### Color Theory

- **Warm (red/orange/gold):** Action, attention, risk — obligations, deadlines, penalties, money
- **Cool (blue/steel):** Informational, structural — definitions, legal references
- **Green:** Favorable — rights and permissions
- **Purple:** Identity — who's who
- **Teal/Grey:** Neutral logic and boundaries

### Party Decorations

- **Solid underline** = user's party ("my" obligations, rights, etc.)
- **Dotted overline** = counterparty ("their" obligations, rights, etc.)
- **No decoration** = neutral / both parties

### What NOT to Annotate

Do not annotate: section numbering alone, page headers/footers, purely transitional phrases, boilerplate document formatting.

## HTML Output Template

Generate a COMPLETE, self-contained HTML file. Use this structure:

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>FILENAME — SemanticColorCoding</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Consolas', 'Fira Code', monospace; line-height: 1.8; transition: all 0.3s; }
  body.dark { background: #1e1e1e; color: #d4d4d4; }
  body.light { background: #fff; color: #1a1a1a; }

  .container { display: flex; height: 100vh; }
  .doc { flex: 1; padding: 32px 40px; overflow-y: auto; white-space: pre-wrap; word-wrap: break-word; }
  .doc-inner { max-width: 900px; margin: 0 auto; }
  .plain { }
  body.dark .plain { opacity: 0.7; }

  .sidebar { width: 260px; min-width: 260px; padding: 16px; overflow-y: auto; border-left: 1px solid #333; }
  body.dark .sidebar { background: #161625; color: #ccc; }
  body.light .sidebar { background: #f5f5f5; color: #333; border-left-color: #ddd; }
  .sidebar h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; opacity: 0.6; margin: 0 0 8px 0; }
  .sidebar-section { margin-bottom: 20px; }
  .cat-toggle { display: flex; align-items: center; gap: 8px; padding: 4px 8px; border: none; background: none; color: inherit; cursor: pointer; font-size: 12px; width: 100%; text-align: left; border-radius: 4px; }
  .cat-toggle:hover { background: rgba(128,128,128,0.1); }
  .cat-toggle.off { opacity: 0.3; }
  .swatch { width: 12px; height: 12px; border-radius: 2px; flex-shrink: 0; }
  .count { font-size: 10px; opacity: 0.6; margin-left: auto; }

  .mode-btn, .party-btn { padding: 5px 10px; font-size: 12px; border: 1px solid #444; border-radius: 4px; cursor: pointer; background: rgba(128,128,128,0.1); color: inherit; }
  .party-btn.active { background: rgba(52,152,219,0.3); border-color: #3498db; }
  .party-buttons { display: flex; gap: 4px; }

  /* Annotation spans */
  .ann { cursor: help; padding: 0 1px; border-radius: 2px; position: relative; }
  .ann:hover { filter: brightness(1.2); }
  .party-user { text-decoration: underline; text-decoration-thickness: 2px; }
  .party-counterparty { text-decoration: overline dotted; text-decoration-thickness: 2px; }

  /* Dark mode: colored text */
  body.dark .cat-obligations { color: #E74C3C; }
  body.dark .cat-deadlines { color: #E67E22; }
  body.dark .cat-penalties { color: #C0392B; }
  body.dark .cat-monetary { color: #F1C40F; }
  body.dark .cat-rights { color: #27AE60; }
  body.dark .cat-definitions { color: #3498DB; }
  body.dark .cat-legal_refs { color: #5D6D7E; }
  body.dark .cat-parties { color: #8E44AD; }
  body.dark .cat-conditions { color: #1ABC9C; }
  body.dark .cat-scope { color: #7F8C8D; }

  /* Light mode: background highlights */
  body.light .cat-obligations { background: #FDEDEC; }
  body.light .cat-deadlines { background: #FDF2E9; }
  body.light .cat-penalties { background: #F9EBEA; }
  body.light .cat-monetary { background: #FEF9E7; }
  body.light .cat-rights { background: #EAFAF1; }
  body.light .cat-definitions { background: #EBF5FB; }
  body.light .cat-legal_refs { background: #EAECEE; }
  body.light .cat-parties { background: #F4ECF7; }
  body.light .cat-conditions { background: #E8F8F5; }
  body.light .cat-scope { background: #EBEDEF; }

  /* Tooltip */
  .tooltip { display: none; position: fixed; z-index: 1000; background: #1a1a2e; color: #e0e0e0; padding: 10px 14px; border-radius: 6px; border-left: 3px solid; max-width: 320px; font-size: 13px; box-shadow: 0 4px 20px rgba(0,0,0,0.5); pointer-events: none; font-family: sans-serif; line-height: 1.4; }
  .tooltip-cat { font-weight: 700; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; }
  .tooltip-party { font-size: 11px; margin-bottom: 6px; }
  .tooltip-party span { padding: 2px 6px; border-radius: 3px; }
  .tooltip-reasoning { font-style: italic; color: #a0a0a0; }

  @media print { .sidebar { display: none; } body { background: #fff !important; color: #1a1a1a !important; } }
</style>
</head>
<body class="dark">
<div class="container">
  <div class="doc"><div class="doc-inner">
    <!-- ANNOTATED DOCUMENT CONTENT HERE -->
    <!-- Use: <span class="ann cat-CATEGORY party-PARTY" data-cat="CATEGORY" data-party="PARTY" data-reason="REASONING">text</span> -->
    <!-- Use: <span class="plain">unannotated text</span> -->
  </div></div>
  <div class="sidebar">
    <div class="sidebar-section">
      <h3>Categories</h3>
      <!-- One toggle per category with count -->
    </div>
    <div class="sidebar-section">
      <h3>Party Filter</h3>
      <div class="party-buttons">
        <button class="party-btn active" onclick="filterParty('all')">All</button>
        <button class="party-btn" onclick="filterParty('user')">Mine</button>
        <button class="party-btn" onclick="filterParty('counterparty')">Theirs</button>
      </div>
    </div>
    <div class="sidebar-section">
      <h3>Display</h3>
      <button class="mode-btn" onclick="toggleMode()">Light Mode</button>
    </div>
    <div class="sidebar-section">
      <h3>Summary</h3>
      <div style="font-size:12px;opacity:0.7;">
        <!-- Document type, language, total annotations -->
      </div>
    </div>
  </div>
</div>
<div class="tooltip" id="tip"></div>
<script>
// Tooltip
const tip = document.getElementById('tip');
document.querySelectorAll('.ann').forEach(el => {
  el.addEventListener('mouseenter', e => {
    const r = e.target.closest('.ann');
    const cat = r.dataset.cat, party = r.dataset.party, reason = r.dataset.reason;
    const colors = {obligations:'#E74C3C',deadlines:'#E67E22',penalties:'#C0392B',monetary:'#F1C40F',rights:'#27AE60',definitions:'#3498DB',legal_refs:'#5D6D7E',parties:'#8E44AD',conditions:'#1ABC9C',scope:'#7F8C8D'};
    const labels = {obligations:'Obligations',deadlines:'Deadlines',penalties:'Penalties',monetary:'Monetary',rights:'Rights',definitions:'Definitions',legal_refs:'Legal Refs',parties:'Parties',conditions:'Conditions',scope:'Scope'};
    const partyLabel = party === 'user' ? 'Your party' : party === 'counterparty' ? 'Counterparty' : 'Neutral';
    const partyColor = party === 'user' ? 'rgba(39,174,96,0.2)' : party === 'counterparty' ? 'rgba(231,76,60,0.2)' : 'rgba(127,140,141,0.2)';
    tip.style.borderLeftColor = colors[cat] || '#888';
    tip.innerHTML = `<div class="tooltip-cat" style="color:${colors[cat]}">${labels[cat]||cat}</div><div class="tooltip-party"><span style="background:${partyColor}">${partyLabel}</span></div><div class="tooltip-reasoning">${reason}</div>`;
    tip.style.display = 'block';
  });
  el.addEventListener('mousemove', e => {
    tip.style.left = e.clientX + 'px';
    tip.style.top = (e.clientY - tip.offsetHeight - 8) + 'px';
  });
  el.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
});

// Category toggles
function toggleCat(id) {
  const btn = document.querySelector(`[data-toggle="${id}"]`);
  btn.classList.toggle('off');
  const hide = btn.classList.contains('off');
  document.querySelectorAll(`.cat-${id}`).forEach(el => { el.style.display = hide ? 'none' : ''; });
}

// Party filter
let currentParty = 'all';
function filterParty(p) {
  currentParty = p;
  document.querySelectorAll('.party-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  document.querySelectorAll('.ann').forEach(el => {
    if (p === 'all') { el.style.display = ''; }
    else { el.style.display = el.dataset.party === p ? '' : 'none'; }
  });
}

// Mode toggle
function toggleMode() {
  const body = document.body;
  const btn = document.querySelector('.mode-btn');
  if (body.classList.contains('dark')) { body.classList.replace('dark','light'); btn.textContent = 'Dark Mode'; }
  else { body.classList.replace('light','dark'); btn.textContent = 'Light Mode'; }
}

// Keyboard shortcuts
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  const cats = ['obligations','deadlines','penalties','monetary','rights','definitions','legal_refs','parties','conditions','scope'];
  if (e.key >= '1' && e.key <= '9') toggleCat(cats[parseInt(e.key)-1]);
  else if (e.key === '0') toggleCat(cats[9]);
  else if (e.key.toLowerCase() === 'd') toggleMode();
  else if (e.key.toLowerCase() === 'm') filterParty(currentParty === 'user' ? 'all' : 'user');
  else if (e.key.toLowerCase() === 't') filterParty(currentParty === 'counterparty' ? 'all' : 'counterparty');
});
</script>
</body>
</html>
```

## Progress Messaging (CRITICAL)

You MUST output clear progress messages to the user at every stage. The user needs to see that work is happening. Use short, informative status lines. Never go silent for long stretches.

## Step-by-Step Instructions

Given input file `$1` and optional party `$2`:

### Step 1: Read the Document

- For `.txt`, `.md`, `.pdf`: use the Read tool directly
- For `.docx`: use Bash to extract text: `npx -y mammoth "$1" --output-format=text 2>/dev/null || echo "Install mammoth: npm i -g mammoth"`
- For large PDFs (>10 pages): read in page ranges

**After reading, immediately report to the user:**
- "Document read: ~X lines / ~X pages"
- "Language detected: [language]"
- "Document type: [contract/lease/policy/etc.]"
- "Parties identified: [list parties found]"
- "User party: [name] | Counterparty: [name(s)]"
- "Starting semantic analysis..."

### Step 2: Analyze

Go through the ENTIRE document text. For every semantically significant span:
- Classify into exactly ONE category from the taxonomy
- Assign party: `user` (if `$2` provided and it matches), `counterparty`, or `neutral`
- Write a brief reasoning (5-15 words)
- If `$2` not provided, identify all parties and list them in the summary

Be thorough — this is the core value. Don't skip sections.

**Progress updates during analysis — output these as you work:**
- Process the document in logical sections (e.g., by article/clause/heading). After each major section, report:
  - "Analyzing section [N]/[total]: [section title]... ([X] annotations so far)"
- If the document has no clear sections, report progress by approximate percentage:
  - "Analysis progress: ~25% — [X] annotations found so far"
  - "Analysis progress: ~50% — [X] annotations found so far"
  - "Analysis progress: ~75% — [X] annotations found so far"
- When analysis is complete, report:
  - "Analysis complete: [total] annotations across [N] categories"
  - Brief category breakdown: "Obligations: X | Deadlines: X | Monetary: X | ..."

### Step 3: Generate HTML

Using the template above, generate the complete HTML file:
- Replace annotated spans with `<span class="ann cat-CATEGORY party-PARTY" data-cat="CATEGORY" data-party="PARTY" data-reason="REASONING">exact text</span>`
- Wrap unannotated text in `<span class="plain">text</span>`
- Fill in the sidebar category toggles with counts
- Fill in the summary section
- HTML-escape all text content (`&`, `<`, `>`, `"`)

**Report to the user:**
- "Generating HTML output..."
- "Embedding [X] annotations into HTML template..."

### Step 4: Save and Report

- Save to: `<input-directory>/<filename>-scc.html`

**Report to the user:**
- "HTML file saved: [full path]"
- "File size: ~X KB"

**Final summary:**
- Document type, language, total annotations
- Annotation counts per category (table or list)
- Party breakdown: X annotations for user, X for counterparty, X neutral
- "Open the HTML file in your browser. Use keyboard shortcuts 1-0 to toggle categories, D for dark/light, M/T for party filter."
