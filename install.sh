#!/bin/bash
# Install all skills from this repo to the active Claude Code config directory.
# Handles CLAUDE_CONFIG_DIR override (e.g., kainode uses ~/.claude-kainode/).
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")" && pwd)"
SKILLS_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills"

mkdir -p "$SKILLS_DIR"

installed=0
skipped=0

for skill_dir in "$REPO_DIR"/*/; do
    skill_name="$(basename "$skill_dir")"

    # Skip non-skill directories (no SKILL.md)
    [ -f "$skill_dir/SKILL.md" ] || { skipped=$((skipped + 1)); continue; }

    # Copy skill (overwrite existing)
    cp -r "$skill_dir" "$SKILLS_DIR/$skill_name"
    installed=$((installed + 1))
    echo "  installed: $skill_name"
done

echo ""
echo "Done. $installed skill(s) installed to $SKILLS_DIR"
[ "$skipped" -gt 0 ] && echo "($skipped directories skipped — no SKILL.md)"
echo ""
echo "Start a new Claude Code session to use them."
