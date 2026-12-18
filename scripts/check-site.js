const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

let errors = 0;
let warnings = 0;
const err = (m) => { console.error('ERROR:', m); errors++; };
const warn = (m) => { console.warn('WARN:', m); warnings++; };
const ok = (m) => console.log('OK:', m);

const mustExist = [
  'index.html','about.html','privacy.html','terms.html','404.html','500.html',
  'robots.txt','sitemap.xml','site.webmanifest','favicon.ico',
  'assets/favicon.png','assets/apple-touch-icon.png','assets/logo.png','assets/og-image.png',
  'css/styles.css','js/main.js','api/contact.js','api/_lib/validate.js','vercel.json','.env.example'
];
for (const f of mustExist) {
  if (fs.existsSync(path.join(root, f))) ok(`exists ${f}`);
  else err(`missing ${f}`);
}

const index = fs.readFileSync(path.join(root,'index.html'),'utf8');
const checks = [
  [/<link rel="canonical" href="https:\/\//, 'index has absolute canonical'],
  [/"@type":\s*"Organization"/, 'Organization schema present'],
  [/"@type":\s*"ContactPoint"/, 'ContactPoint schema present'],
  [/https:\/\/x\.com\/elora_hq/, 'X profile linked'],
  [/https:\/\/www\.instagram\.com\/elora_hq/, 'Instagram linked'],
  [/https:\/\/www\.tiktok\.com\/@elora_/, 'TikTok linked'],
  [/mailto:elora\.hq25@gmail\.com/, 'Official email mailto present'],
  [/https:\/\/wa\.me\/2349036540045/, 'WhatsApp link present'],
  [/id="enquiry-form"/, 'Enquiry form present'],
  [/name="enquiryType"/, 'Enquiry type field present'],
  [/name="website"/, 'Honeypot field present'],
  [/action=|method="post"/i.test(index) ? false : true, 'Form uses JS/API submission (no plain HTML form post)']
];
for (const [cond, msg] of checks) {
  if (cond) ok(msg); else err(msg);
}

// canonical sanity
const htmlFiles = ['index.html','about.html','privacy.html','terms.html','404.html'];
for (const f of htmlFiles) {
  const s = fs.readFileSync(path.join(root,f),'utf8');
  const cans = [...s.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m=>m[1]);
  if (cans.length === 0 && f !== '404.html') err(`${f} missing canonical`);
  else if (cans.length > 1) err(`${f} has multiple canonicals`);
  else if (cans[0] && !/^https?:\/\//.test(cans[0])) err(`${f} canonical is not absolute`);
  else ok(`${f} canonical OK (${cans[0] || 'none for 404'})`);
  if (s.includes('http://YOUR-DOMAIN.com')) err(`${f} uses insecure placeholder URL`);
}

// sitemap only real pages
const sitemap = fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
for (const bad of ['products.html','services.html','contact.html']) {
  if (sitemap.includes(bad)) err(`sitemap references non-existent ${bad}`);
}
ok('sitemap does not reference missing pages');

// secrets / credential exposure
const js = fs.readFileSync(path.join(root,'js/main.js'),'utf8');
for (const pat of [/RESEND_API_KEY/, /Bearer\s+[A-Za-z0-9_\-]{10,}/]) {
  if (pat.test(js)) err('Possible secret exposed in frontend JS');
}
ok('No obvious secrets in frontend JS');

// JSON-LD parse
const jsonLd = index.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
if (jsonLd) {
  try { JSON.parse(jsonLd[1]); ok('index JSON-LD parses'); }
  catch (e) { err('index JSON-LD invalid: ' + e.message); }
}

// manifest parse
try {
  const m = JSON.parse(fs.readFileSync(path.join(root,'site.webmanifest'),'utf8'));
  if (m.name && m.short_name && m.start_url && m.icons && m.icons.length) ok('manifest has required fields');
  else err('manifest missing required fields');
  for (const icon of m.icons) {
    const p = path.join(root, icon.src.replace(/^\//,''));
    if (!fs.existsSync(p)) err(`manifest icon missing: ${icon.src}`);
  }
  ok('manifest icon files exist');
} catch (e) { err('manifest invalid JSON: ' + e.message); }

// vercel headers
try {
  const v = JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8'));
  const headerStr = JSON.stringify(v);
  for (const h of ['X-Content-Type-Options','Referrer-Policy','Content-Security-Policy']) {
    if (headerStr.includes(h)) ok(`vercel header configured: ${h}`);
    else warn(`vercel header missing: ${h}`);
  }
  if (headerStr.includes('Strict-Transport-Security')) warn('HSTS header present in vercel.json; enable only after confirming HTTPS in production (see report).');
  else ok('HSTS not pre-enabled (safe until production HTTPS confirmed)');
} catch (e) { err('vercel.json invalid: ' + e.message); }

// env placeholders
const env = fs.readFileSync(path.join(root,'.env.example'),'utf8');
if (env.includes('RESEND_API_KEY=')) ok('.env.example documents RESEND_API_KEY');
if (env.includes('SITE_URL=')) ok('.env.example documents SITE_URL');

console.log(`
Result: ${errors} error(s), ${warnings} warning(s).`);
process.exit(errors ? 1 : 0);
