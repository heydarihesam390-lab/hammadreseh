import fs from 'fs'; import path from 'path';
const files = []; (function walk(d){ for (const f of fs.readdirSync(d)) { const p = path.join(d,f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(tsx?|mjs)$/.test(f)) files.push(p); } })('/home/user/hammadreseh/src');
const all = new Map();
for (const f of files) { const s = fs.readFileSync(f,'utf8'); for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s*'lucide-react'/gs)) for (let n of m[1].split(',')) { n = n.trim(); if (!n || n.startsWith('type ')) continue; const [orig] = n.split(/\s+as\s+/); if (orig === 'LucideIcon') continue; if (!all.has(orig)) all.set(orig, new Set()); all.get(orig).add(path.relative('/home/user/hammadreseh/src', f)); } }
console.log(JSON.stringify(Object.fromEntries([...all].sort().map(([k,v]) => [k, [...v]]))));
console.error(all.size);
