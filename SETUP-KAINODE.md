# Getting Started — claude-skills

Gerald shared a private repo of Claude Code skills with you. Here's how to get them running.

## 1. Accept the GitHub invite

You should have a collaborator invite from `jelaludo/claude-skills`. Accept it:
- Check your email, or
- Go to https://github.com/notifications

## 2. Clone the repo

```bash
mkdir -p ~/Documents/Dev
cd ~/Documents/Dev
git clone https://github.com/jelaludo/claude-skills.git
```

## 3. Install the skills

Copy every skill folder into your Claude Code skills directory:

```bash
mkdir -p ~/.claude/skills
cp -r ~/Documents/Dev/claude-skills/*/ ~/.claude/skills/
```

This installs:
- **comfyui-workflow-mutator** — modify/analyze ComfyUI workflows
- **deban** — project decision logging in Obsidian
- **eng-review** — tech lead architecture review
- **founder-review** — challenge ideas before building
- **paranoid-review** — adversarial pre-merge code review
- **scc** — semantic color coding for documents
- **skill-creator** — create, edit, and benchmark skills

## 4. Restart Claude Code

Close and reopen Claude Code (or start a new session). The skills should now appear automatically.

## 5. Test

Try any of these in a conversation:
- `/eng-review` — review a technical design
- `/paranoid-review` — adversarial review of a diff
- `/scc` — analyze a document

## Pulling updates

When Gerald pushes new or updated skills:

```bash
cd ~/Documents/Dev/claude-skills && git pull
cp -r ./*/ ~/.claude/skills/
```

## Pushing your own skills

If you build something worth sharing:

```bash
cp -r ~/.claude/skills/your-skill ~/Documents/Dev/claude-skills/
cd ~/Documents/Dev/claude-skills
git add . && git commit -m "Add your-skill" && git push
```
