#!/usr/bin/env node
// Scan ~/Documents/Dev/*/.deban/roles/*.md for mentions of skill names.
// Output: docs/data/auto.json (gitignored).
// Local-only — keeps your private deban content out of the repo.
// Promote interesting matches by hand into docs/data/usage.yml.

const fs = require('fs');
const path = require('path');
const os = require('os');

const REPO_ROOT = path.resolve(__dirname, '..');
const DEV_ROOT = path.join(os.homedir(), 'Documents', 'Dev');

const skillNames = fs.readdirSync(REPO_ROOT, { withFileTypes: true })
  .filter(d => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'docs' && d.name !== 'scripts' && d.name !== 'node_modules')
  .map(d => d.name)
  .filter(name => fs.existsSync(path.join(REPO_ROOT, name, 'SKILL.md')));

if (skillNames.length === 0) {
  console.error('No skills found at repo root.');
  process.exit(1);
}

console.error(`Scanning for ${skillNames.length} skills: ${skillNames.join(', ')}`);

const escapeRe = (s) => s.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
const skillRegexes = skillNames.map(s => ({
  name: s,
  re: new RegExp(`\\b${escapeRe(s)}\\b`, 'i'),
}));

const projects = fs.existsSync(DEV_ROOT)
  ? fs.readdirSync(DEV_ROOT, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)
  : [];

const results = Object.fromEntries(skillNames.map(s => [s, []]));

for (const proj of projects) {
  const debanRoles = path.join(DEV_ROOT, proj, '.deban', 'roles');
  if (!fs.existsSync(debanRoles)) continue;

  const roleFiles = fs.readdirSync(debanRoles).filter(f => f.endsWith('.md'));
  for (const rf of roleFiles) {
    const filePath = path.join(debanRoles, rf);
    let content;
    try {
      content = fs.readFileSync(filePath, 'utf8');
    } catch (err) {
      console.error(`  skip ${filePath}: ${err.message}`);
      continue;
    }
    const lines = content.split('\n');
    for (const { name, re } of skillRegexes) {
      const matchedLines = lines
        .map((line, idx) => ({ line, idx }))
        .filter(({ line }) => re.test(line));
      if (matchedLines.length === 0) continue;
      results[name].push({
        project: proj,
        role: rf.replace(/\.md$/, ''),
        path: path.relative(os.homedir(), filePath),
        contexts: matchedLines.slice(0, 3).map(({ line, idx }) => ({
          line: idx + 1,
          text: line.trim().slice(0, 280),
        })),
      });
    }
  }
}

const outPath = path.join(REPO_ROOT, 'docs', 'data', 'auto.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(results, null, 2));

const total = Object.values(results).reduce((sum, arr) => sum + arr.length, 0);
const bySkill = Object.entries(results)
  .filter(([, arr]) => arr.length)
  .map(([k, arr]) => `  ${k}: ${arr.length}`)
  .join('\n');

console.error(`\nWrote ${path.relative(REPO_ROOT, outPath)}`);
console.error(`${total} matches across ${projects.filter(p => fs.existsSync(path.join(DEV_ROOT, p, '.deban'))).length} deban projects:`);
console.error(bySkill || '  (none)');
