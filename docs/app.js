// Skills index — fetches usage.yml + each SKILL.md, renders cards + modal.
// On GitHub Pages, SKILL.md is fetched from raw.githubusercontent.com (main branch).
// Locally (any other host), uses relative paths to sibling skill directories.

const GH_OWNER = 'kai-denrei';
const GH_REPO = 'claude-skills';
const GH_BRANCH = 'main';

const isProd = location.hostname.endsWith('github.io');
const RAW_BASE = isProd
  ? `https://raw.githubusercontent.com/${GH_OWNER}/${GH_REPO}/${GH_BRANCH}`
  : '..';

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

async function fetchYaml(path) {
  return jsyaml.load(await fetchText(path));
}

function parseFrontmatter(md) {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return { frontmatter: {}, body: md };
  let fm = {};
  try { fm = jsyaml.load(m[1]) || {}; } catch (_) { fm = {}; }
  return { frontmatter: fm, body: m[2] };
}

async function loadSkill(name) {
  try {
    const md = await fetchText(`${RAW_BASE}/${name}/SKILL.md`);
    return { name, ok: true, ...parseFrontmatter(md) };
  } catch (err) {
    return { name, ok: false, error: err.message, frontmatter: {}, body: '' };
  }
}

function flat(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function renderCard(skill, projects) {
  const card = document.createElement('article');
  card.className = 'card';
  card.tabIndex = 0;
  card.dataset.skill = skill.name;

  const desc = flat(skill.frontmatter.description) || (skill.ok ? '' : `(unavailable: ${skill.error})`);

  const usedHtml = projects.length
    ? `<ul class="card-projects">${projects.map(p => `<li>${escapeHtml(p.project)}</li>`).join('')}</ul>`
    : `<p class="card-empty">No entries yet.</p>`;

  card.innerHTML = `
    <h2>${escapeHtml(skill.name)}</h2>
    <p class="card-desc">${escapeHtml(desc)}</p>
    <div class="card-used">
      <span class="label">Used in</span>
      ${usedHtml}
    </div>
  `;

  const open = () => openModal(skill, projects);
  card.addEventListener('click', open);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
  });
  return card;
}

function renderProjectEntry(p) {
  const repoLink = p.repo
    ? ` <a href="https://github.com/${escapeHtml(p.repo)}" target="_blank" rel="noopener">[repo]</a>`
    : '';
  const meta = p.date ? `<p class="meta">${escapeHtml(p.date)}</p>` : '';
  const notes = p.notes ? `<p>${escapeHtml(p.notes)}</p>` : '';
  let evidence = '';
  if (p.evidence) {
    const text = flat(p.evidence);
    const sourceMatch = text.match(/\[from ([^\]]+)\]\s*$/);
    const body = sourceMatch ? text.slice(0, sourceMatch.index).trim() : text;
    const source = sourceMatch ? `<span class="source">${escapeHtml(sourceMatch[1])}</span>` : '';
    evidence = `<blockquote>${escapeHtml(body)}${source}</blockquote>`;
  }
  return `
    <div class="project">
      <h4>${escapeHtml(p.project)}${repoLink}</h4>
      ${meta}
      ${notes}
      ${evidence}
    </div>
  `;
}

function openModal(skill, projects) {
  const modal = document.getElementById('modal');
  const doc = modal.querySelector('.skill-doc');
  const aside = modal.querySelector('.skill-projects');

  if (skill.ok) {
    doc.innerHTML = marked.parse(`# ${skill.name}\n\n${skill.body}`);
  } else {
    doc.innerHTML = `<h1>${escapeHtml(skill.name)}</h1><p class="error">SKILL.md unavailable: ${escapeHtml(skill.error)}.</p>`;
  }

  aside.innerHTML = projects.length
    ? `<h3>Projects</h3>${projects.map(renderProjectEntry).join('')}`
    : `<h3>Projects</h3><p class="empty">No entries logged yet.</p>`;

  doc.scrollTop = 0;
  aside.scrollTop = 0;
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  modal.querySelector('.modal-close').focus();
}

function closeModal() {
  document.getElementById('modal').hidden = true;
  document.body.style.overflow = '';
}

async function main() {
  const cardsEl = document.getElementById('cards');
  let usage;
  try {
    usage = await fetchYaml('data/usage.yml');
  } catch (err) {
    cardsEl.innerHTML = `<p class="error">Failed to load data/usage.yml: ${escapeHtml(err.message)}</p>`;
    return;
  }

  const names = Object.keys(usage).sort();
  const skills = await Promise.all(names.map(loadSkill));

  cardsEl.innerHTML = '';
  cardsEl.removeAttribute('aria-busy');
  skills.forEach(s => cardsEl.appendChild(renderCard(s, usage[s.name] || [])));
}

document.querySelector('.modal-close').addEventListener('click', closeModal);
document.querySelector('.modal-backdrop').addEventListener('click', closeModal);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.getElementById('modal').hidden) closeModal();
});

main();
