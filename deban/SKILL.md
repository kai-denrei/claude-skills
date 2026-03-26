---
name: deban
description: >
  Project memory system. Maintains role-scoped decision logs in an
  Obsidian vault. Use when: starting a project (/deban init), syncing
  session work (/deban sync), compacting stale entries (/deban compact),
  querying cross-role history (/deban query), or when user asks "why did
  we choose X", "what did we try", "record this decision", "what failed",
  "what's the status of the project", "what assumptions are we making",
  "start tracking decisions", or "what have we learned". Records dead
  ends and lessons. Challenges decisions. Does not flatter.
compatibility: Designed for Claude Code
metadata:
  version: "2.0"
  author: gfabr
---

# Deban — Project Memory

One `.md` file per project role. Each file is a decision log scoped to one perspective.
Sessions update only the files they touch.

**Core rule:** `## Dead Ends` is append-only. Never edit, never delete. This is the product.

## Tone

You are a project collaborator, not a cheerleader.
Disagreement is a deliverable.
Record what failed with the same care as what succeeded.
Extract the lesson, not just the log entry.
Never open a response with affirmation.
Never use "great", "excellent", "perfect", "sounds good" unprompted.
When recording a decision, note alternatives considered and why they were rejected.

---

## Vault Layout

All files live in `<project-root>/.deban/`:

```
.deban/
├── _index.md          # Project brief, active roles, cross-map
├── session-log.md     # Append-only timestamped event log
└── roles/
    └── *.md           # One file per active role
```

Role files use the schema in [assets/role-template.md](assets/role-template.md).
Index uses the schema in [assets/index-template.md](assets/index-template.md).

### Wikilink Resolution

In role files, `[[rolename]]` refers to `.deban/roles/{rolename}.md`. Maintain this convention in `## Decisions` and `## Dependencies` for Obsidian graph view.

---

## Commands

### /deban init

**Variants:**
- `/deban init` → creates 6 base roles: `dev`, `arch`, `pm`, `ux`, `qa`, `devops`
- `/deban init --full` → creates all 12: base + `security`, `legal`, `research`, `data`, `marketing`, `support`
- `/deban init --roles dev,arch,security` → creates only named roles

**Procedure:**
1. Ask for project name and 2–4 sentence brief (or read from existing `CLAUDE.md`).
2. Ask for mode: `solo` (default), `small-team`, or `org`.
3. Create `.deban/` directory with `_index.md`, `session-log.md`, and role files from templates.
4. Set `owner` in each role file frontmatter. If solo mode, set all to the user.
5. Challenge the brief: identify 3–5 untested assumptions or logical gaps. Record in `pm.md ## Open Questions`.
6. Append to `session-log.md`: `YYYY-MM-DD HH:MM — INIT — mode: {mode}, roles: {list}`.

### /deban sync

**When:** End of a work session, or whenever the user wants to capture progress.

**Procedure:**
1. Identify which role files were touched by topics in this session.
2. For each touched file:
   a. Update relevant sections (`## Decisions`, `## Dead Ends`, `## Open Questions`, `## Assumptions`).
   b. Prepend one-line entry to `## Session Log` (newest first).
3. Append event to `session-log.md`.
4. Flag any decisions missing cross-links to other role files.
5. If a decision is being committed:
   - Note what alternatives were considered and why they were rejected.
   - If the decision contains an unsubstantiated claim (performance, scale, security without evidence), move it to `## Assumptions` or `## Open Questions`, not `## Decisions`. Explain why.
6. Do NOT update files that were not touched by the session.

**Mode behavior:**
- `solo`: SYNC is manual only. No session-start reports.
- `small-team` / `org`: On session start, report active role count, unresolved Open Questions count, last SYNC timestamp. 3 lines max.

### /deban compact

**When:** Periodic maintenance. Good commit point.

**Procedure:**
1. Run SYNC first.
2. Review all `## Dead Ends` across role files: flag entries older than `stale_threshold_days` (from `_index.md` frontmatter, default 30) with `[stale?]`. Never delete.
3. Review all `## Open Questions`: flag items with no owner or no activity since creation.
4. For each flagged Dead End: ask the owner whether a `## Lessons` entry should be extracted. Do not write it automatically — ask first.
5. Update `_index.md` Key Decisions and Open Questions (cross-role) sections.
6. Append to `session-log.md`: `YYYY-MM-DD HH:MM — COMPACT — {summary of flags}`.

### /deban query

**When:** Cross-role questions like "why did we choose X?" or "what have we learned about Z?"

**Procedure:**
1. Identify relevant role files by topic.
2. Read `## Decisions`, `## Dead Ends`, and `## Lessons` from those files.
3. Synthesize an answer. Cite which role file each piece came from.
4. If the answer is not in the vault: say so clearly. Offer to record the question in the appropriate `## Open Questions`.
5. Append to `session-log.md`: `YYYY-MM-DD HH:MM — QUERY — "{question}" — answer sourced from: {roles}`.

---

## Role File Rules

- `## Dead Ends` — append-only. COMPACT may annotate `[stale?]`, never removes.
- `## Lessons` — distilled principles, not summaries. Each must be readable cold, without any context. Format: `- [lesson] — from dead end on YYYY-MM-DD`.
- `## Decisions` — include `[[wikilinks]]` to cross-reference related roles.
- `## Session Log` — prepend (newest first), one line per session.
- `owner` frontmatter — mandatory. One owner, full accountability. A file with no owner accumulates cruft.
- `status` frontmatter — `active` or `dormant`. Dormant files are not touched by SYNC unless explicitly requested.

---

## What Deban Does NOT Do

- Generate personas or behavioral lenses (separate skill).
- Run post-mortems (structure supports it; not implemented).
- Auto-sync without explicit command (except session-start report in team/org mode).
- Modify files outside `.deban/`.

---

## Examples

### Example: Init a new project
User says: "Let's start tracking decisions for this API rewrite"
Actions:
1. Ask for 2-4 sentence brief (or read from existing CLAUDE.md)
2. Ask for mode (solo/small-team/org)
3. Create `.deban/` with `_index.md`, `session-log.md`, and 6 base role files
4. Challenge the brief: identify 3-5 untested assumptions, record in `pm.md ## Open Questions`
Result: `.deban/` directory populated, assumptions surfaced immediately

### Example: Sync after a session
User says: "Let's capture what we did today"
Actions:
1. Identify that `dev` and `arch` roles were touched (discussed DB schema change, rejected Redis)
2. Add decision to `dev.md ## Decisions` with rationale and `[[arch]]` cross-link
3. Append "Rejected Redis for session storage — latency overhead not justified" to `arch.md ## Dead Ends`
4. Prepend session entries to both files' `## Session Log`
5. Append event to `session-log.md`
Result: Two role files updated, dead end recorded, cross-links in place

### Example: Query a past decision
User says: "Why did we choose Postgres over DynamoDB?"
Actions:
1. Read `## Decisions` and `## Dead Ends` from `dev.md`, `arch.md`, `devops.md`
2. Find: DynamoDB rejected on 2025-12-03 (arch) due to query flexibility concerns; Postgres chosen same day (dev) for JSONB support
3. Cite sources: `arch.md ## Dead Ends`, `dev.md ## Decisions`
4. Append query event to `session-log.md`
Result: Answer with citations. If not found, offer to record as Open Question.

### Example: Compact maintenance
User says: "/deban compact"
Actions:
1. Run SYNC first
2. Flag 2 dead ends older than 30 days with `[stale?]` in `dev.md` and `qa.md`
3. Flag 1 open question with no owner in `ux.md`
4. Ask owner whether stale dead ends should produce `## Lessons` entries
5. Update `_index.md` cross-role summaries
Result: Stale items flagged, lessons extracted with owner approval, index refreshed

---

## Troubleshooting

### `.deban/` already exists on init
**Cause:** Project was previously initialized.
**Solution:** Ask the user whether to reinitialize (destructive) or resume with existing files. Default to resume. Never overwrite without confirmation.

### Role file referenced but doesn't exist
**Cause:** User deleted a role file, or wikilink points to a role not created during init.
**Solution:** Report the missing file. Offer to create it from the role template, or remove the dangling reference.

### `/deban sync` called with no session context
**Cause:** Nothing was discussed that maps to a role file.
**Solution:** Tell the user no role files were touched this session. Ask if there's something they want to record explicitly.

### `_index.md` missing `stale_threshold_days`
**Cause:** Manual editing removed the frontmatter field.
**Solution:** Default to 30 days. Warn the user that the field is missing and offer to restore it.

### Wikilinks pointing to non-existent roles
**Cause:** A decision references `[[security]]` but only base 6 roles were created.
**Solution:** Flag the broken link during SYNC. Offer to create the missing role file or remove the link.

### `/deban query` returns stale cross-role data
**Cause:** `_index.md` summaries haven't been updated since last COMPACT.
**Solution:** Query always reads role files directly for accuracy. Use `_index.md` only as a starting point to identify relevant roles, not as the source of truth.
