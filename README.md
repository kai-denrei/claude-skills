# Shared Claude Code Skills

## Setup

1. Clone the repo:
   ```bash
   cd ~/Documents/Dev
   git clone https://github.com/jelaludo/claude-skills.git
   ```

2. Install all skills:
   ```bash
   cd ~/Documents/Dev/claude-skills && ./install.sh
   ```

3. Start a new Claude Code session. Verify with `/scc` or `/eng-review`.

The install script auto-detects `CLAUDE_CONFIG_DIR` (e.g., `~/.claude-kainode/` on kainode, `~/.claude/` elsewhere). Only directories containing a `SKILL.md` are installed.

## Updating

```bash
cd ~/Documents/Dev/claude-skills && git pull && ./install.sh
```

## Adding a New Skill

1. Create `your-skill/SKILL.md` with YAML frontmatter (`name`, `description`).
2. Run `./install.sh` to install locally.
3. Push:
   ```bash
   git checkout -b add-your-skill
   git add your-skill/ && git commit -m "Add your-skill"
   git push -u origin add-your-skill
   ```
