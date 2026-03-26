# Shared Claude Code Skills

## For kai-denrei: Setup Instructions

1. **Accept the collaborator invite** — check GitHub notifications or email.

2. **Clone the repo:**
   ```bash
   cd ~/Documents/Dev
   git clone https://github.com/jelaludo/claude-skills.git
   ```

3. **Install skills** — copy each skill folder into your Claude Code skills directory:
   ```bash
   mkdir -p ~/.claude/skills
   cp -r ~/Documents/Dev/claude-skills/*/ ~/.claude/skills/
   ```

4. **Verify** — restart Claude Code and check that skills appear. You can test with `/scc` or `/eng-review`.

## Updating

Pull new skills anytime:
```bash
cd ~/Documents/Dev/claude-skills && git pull
cp -r ./*/ ~/.claude/skills/
```

## Contributing

Add or improve skills, then push:
```bash
cp -r ~/.claude/skills/your-new-skill ~/Documents/Dev/claude-skills/
cd ~/Documents/Dev/claude-skills
git add . && git commit -m "Add your-new-skill" && git push
```
