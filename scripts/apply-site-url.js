const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const PLACEHOLDER = 'https://YOUR-DOMAIN.com';
const siteUrl = (process.env.SITE_URL || process.env.URL || '').replace(/\/$/, '');

const textExt = new Set(['.html', '.xml', '.txt', '.json', '.webmanifest']);
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'api' || entry.name === 'scripts') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

if (!siteUrl) {
  console.log('SITE_URL not set. Leaving canonical/sitemap placeholders as-is.');
  console.log('Set SITE_URL (e.g. https://elora.vercel.app) in Vercel/Env to apply your real domain.');
  process.exit(0);
}

if (!/^https?:\/\//.test(siteUrl)) {
  console.error('SITE_URL must start with http:// or https://');
  process.exit(1);
}

let changed = 0;
for (const file of walk(root)) {
  const ext = path.extname(file).toLowerCase();
  if (!textExt.has(ext) && path.basename(file) !== 'robots.txt') continue;
  const src = fs.readFileSync(file, 'utf8');
  if (!src.includes(PLACEHOLDER)) continue;
  fs.writeFileSync(file, src.split(PLACEHOLDER).join(siteUrl));
  changed++;
  console.log('updated', path.relative(root, file));
}

console.log(`Done. Replaced placeholder with ${siteUrl} in ${changed} file(s).`);
