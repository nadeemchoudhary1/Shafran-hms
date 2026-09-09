#!/usr/bin/env node
// Lightweight i18n verification script (no new dependency — plain Node).
// Checks: EN/RU/TG key parity, empty translation values, and a static,
// best-effort scan for obviously-hardcoded English JSX text in
// src/pages and src/components (excludes src/demo — the intentionally
// untranslated mock store). Static detection is heuristic by nature; see
// the "heuristic scan" section below for what it deliberately ignores to
// avoid false positives on technical/legitimate strings.
//
// Usage: node scripts/i18nAudit.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const localesDir = path.join(root, 'src/locales');

function leaves(obj, prefix = '') {
  const out = [];
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...leaves(v, full));
    else out.push([full, v]);
  }
  return out;
}

console.log('=== EN/RU/TG Key Parity ===');
const en = JSON.parse(fs.readFileSync(path.join(localesDir, 'en.json'), 'utf8'));
const ru = JSON.parse(fs.readFileSync(path.join(localesDir, 'ru.json'), 'utf8'));
const tg = JSON.parse(fs.readFileSync(path.join(localesDir, 'tg.json'), 'utf8'));

const enLeaves = leaves(en);
const ruLeaves = leaves(ru);
const tgLeaves = leaves(tg);
const enMap = new Map(enLeaves);
const ruMap = new Map(ruLeaves);
const tgMap = new Map(tgLeaves);
const enKeys = new Set(enMap.keys());
const ruKeys = new Set(ruMap.keys());
const tgKeys = new Set(tgMap.keys());

const missingInRu = [...enKeys].filter((k) => !ruKeys.has(k));
const missingInTg = [...enKeys].filter((k) => !tgKeys.has(k));
const extraInRu = [...ruKeys].filter((k) => !enKeys.has(k));
const extraInTg = [...tgKeys].filter((k) => !enKeys.has(k));

console.log(`EN: ${enKeys.size} keys, RU: ${ruKeys.size} keys, TG: ${tgKeys.size} keys`);
console.log(`Missing in RU: ${missingInRu.length}`, missingInRu.slice(0, 10));
console.log(`Missing in TG: ${missingInTg.length}`, missingInTg.slice(0, 10));
console.log(`Extra in RU (not in EN): ${extraInRu.length}`, extraInRu.slice(0, 10));
console.log(`Extra in TG (not in EN): ${extraInTg.length}`, extraInTg.slice(0, 10));
const parityPass = missingInRu.length === 0 && missingInTg.length === 0 && extraInRu.length === 0 && extraInTg.length === 0;
console.log(`Parity: ${parityPass ? 'PASS' : 'FAIL'}`);

console.log('\n=== Empty / suspicious translation values ===');
let emptyCount = 0;
for (const [key, val] of enLeaves) {
  if (typeof val === 'string' && val.trim() === '') { console.log('EMPTY (en):', key); emptyCount++; }
}
for (const [key, val] of ruLeaves) {
  if (typeof val === 'string' && val.trim() === '') { console.log('EMPTY (ru):', key); emptyCount++; }
  else if (typeof val === 'string' && enMap.has(key) && val === enMap.get(key) && /[a-zA-Z]{4,}/.test(val) && !/^[\d\s.,:/-]+$/.test(val)) {
    // RU value identical to EN value — likely an untranslated English
    // placeholder left in the Russian file (heuristic — a handful of
    // short strings, e.g. numbers/proper nouns, legitimately match).
    console.log('RU == EN (possibly untranslated):', key, '=', JSON.stringify(val));
  }
}
for (const [key, val] of tgLeaves) {
  if (typeof val === 'string' && val.trim() === '') { console.log('EMPTY (tg):', key); emptyCount++; }
  else if (typeof val === 'string' && enMap.has(key) && val === enMap.get(key) && /[a-zA-Z]{4,}/.test(val) && !/^[\d\s.,:/-]+$/.test(val)) {
    console.log('TG == EN (possibly untranslated):', key, '=', JSON.stringify(val));
  }
}
console.log(`Empty translations: ${emptyCount}`);

console.log('\n=== Duplicate leaf values within EN (possible duplicate-meaning keys) ===');
const byValue = new Map();
for (const [key, val] of enLeaves) {
  if (typeof val !== 'string' || val.length < 3) continue;
  if (!byValue.has(val)) byValue.set(val, []);
  byValue.get(val).push(key);
}
let dupGroups = 0;
for (const [val, keys] of byValue) {
  if (keys.length > 1) { dupGroups++; if (dupGroups <= 15) console.log(JSON.stringify(val), '->', keys.join(', ')); }
}
console.log(`Duplicate-value groups (informational, not necessarily bugs): ${dupGroups}`);

console.log('\n=== Heuristic scan: possibly-hardcoded JSX text in src/pages & src/components ===');
// Deliberately excludes src/demo (mock store, not user-facing production
// data) and src/locales. Flags a JSX text child or a
// title=/placeholder=/aria-label= attribute containing a literal English
// word sequence NOT wrapped in {t(...)} or {`...${...}`} template
// interpolation of an already-translated value. This is a heuristic: it
// will surface some false positives (e.g. punctuation-only text, single
// technical words, JSX expressions containing an inline conditional whose
// branches are already translated) — those are reported, not silently
// hidden, so a human can triage.
const scanDirs = ['src/pages', 'src/components'].map((d) => path.join(root, d));
const skipPatterns = [/^[\s\d.,:/€$%()#—-]*$/, /^https?:\/\//, /^\{/, /^&/];
let jsxFindings = 0;
const jsxFindingsList = [];

function walk(dir, cb) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, cb);
    else if (entry.isFile() && /\.jsx?$/.test(entry.name)) cb(full);
  }
}

const attrRegex = /\b(title|placeholder|aria-label|alt)="([^"{]{3,})"/g;
const textRegex = />([A-Z][a-zA-Z0-9 ,'"!?.…:%()/-]{4,})</g;

for (const dir of scanDirs) {
  if (!fs.existsSync(dir)) continue;
  walk(dir, (file) => {
    const rel = path.relative(root, file);
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');
    lines.forEach((line, idx) => {
      let m;
      attrRegex.lastIndex = 0;
      while ((m = attrRegex.exec(line))) {
        const val = m[2];
        if (skipPatterns.some((p) => p.test(val))) continue;
        jsxFindings++;
        jsxFindingsList.push(`${rel}:${idx + 1} [attr:${m[1]}] "${val}"`);
      }
      textRegex.lastIndex = 0;
      while ((m = textRegex.exec(line))) {
        const val = m[1].trim();
        if (skipPatterns.some((p) => p.test(val))) continue;
        if (val.length < 4) continue;
        jsxFindings++;
        jsxFindingsList.push(`${rel}:${idx + 1} [text] "${val}"`);
      }
    });
  });
}

console.log(`Total heuristic findings: ${jsxFindings} (many will be legitimate exceptions — proper nouns, code fragments the regex misfires on, etc. — triage manually)`);
for (const f of jsxFindingsList.slice(0, 60)) console.log(' ', f);
if (jsxFindingsList.length > 60) console.log(`  ... and ${jsxFindingsList.length - 60} more (edit the slice() limit above to see all)`);


console.log('\n=== Summary ===');
console.log(`Key parity: ${parityPass ? 'PASS' : 'FAIL'}`);
console.log(`Empty translations: ${emptyCount}`);
console.log(`Heuristic hardcoded-string findings: ${jsxFindings}`);

process.exitCode = parityPass && emptyCount === 0 ? 0 : 1;
