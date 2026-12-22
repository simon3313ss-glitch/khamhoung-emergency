// node check.js: run before every push. Exit 1 = do not publish.
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const vcf = fs.readFileSync(__dirname + '/Khamhoung-emergency.vcf', 'utf8');
const sw = fs.readFileSync(__dirname + '/sw.js', 'utf8');
const bad = [];
const digits = s => s.replace(/\D/g, '');
const local = t => t.startsWith('+856') ? '0' + t.slice(4) : t; // +85620… → 020…

// 1. every tel: link shows the same number it dials
const links = [...html.matchAll(/<a[^>]*href="tel:([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
for (const [, tel, inner] of links) {
  if (!/^(\+856\d{8,10}|1\d{3})$/.test(tel)) bad.push('bad tel: ' + tel);
  const shown = inner.replace(/<[^>]+>/g, ' ');
  if (!digits(shown).includes(local(tel))) bad.push(`tel:${tel} shows "${shown.trim()}"`);
}
const tels = new Set(links.map(l => local(l[1])));

// 2. the contacts file and the copy text hold every number on the page, and nothing else
const vtels = new Set([...vcf.matchAll(/^TEL[^:]*:(.+)$/gm)].map(m => local(m[1].trim())));
const all = digits((html.match(/const ALL = `([\s\S]*?)`/) || [])[1] || '');
for (const t of tels) {
  if (!vtels.has(t)) bad.push('not in vcf: ' + t);
  if (!all.includes(t)) bad.push('not in copy text: ' + t);
}
for (const t of vtels) if (!tels.has(t)) bad.push('in vcf but not on page: ' + t);
if ((vcf.match(/BEGIN:VCARD/g) || []).length !== (vcf.match(/END:VCARD/g) || []).length) bad.push('vcf BEGIN/END mismatch');

// 3. every file the worker precaches exists, and the worker parses
const files = JSON.parse((sw.match(/const FILES = (\[[^\]]+\])/) || [])[1].replace(/'/g, '"'));
for (const f of files) if (f !== './' && !fs.existsSync(__dirname + '/' + f)) bad.push('sw precaches missing file: ' + f);
try { new Function(sw); } catch (e) { bad.push('sw.js does not parse: ' + e.message); }

console.log(`${links.length} call links, ${tels.size} numbers, ${vtels.size} in vcf`);
if (bad.length) { console.log('FAIL\n' + bad.join('\n')); process.exit(1); }
console.log('OK');
