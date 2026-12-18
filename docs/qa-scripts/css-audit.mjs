// Crude CSS audit for one stylesheet: (1) same selector + same property declared in more than one
// rule in the same @media context (later silently wins → dead/conflicting code);
// (2) physical left/right properties; (3) border-radius / transition literal values.
import fs from 'fs';
const file = process.argv[2];
let src = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
const rules = []; const stack = []; let i = 0, buf = '', line = 1, startLine = 1;
for (; i < src.length; i++) {
  const c = src[i]; if (c === '\n') line++;
  if (c === '{') { const sel = buf.trim(); buf = '';
    if (sel.startsWith('@')) { stack.push(sel); continue; }
    const end = src.indexOf('}', i); const body = src.slice(i + 1, end);
    rules.push({ sel: sel.replace(/\s+/g, ' '), ctx: stack.filter((s) => !s.startsWith('@keyframes')).join(' | '), body, line });
    line += (body.match(/\n/g) || []).length; i = end; continue; }
  if (c === '}') { stack.pop(); buf = ''; continue; }
  if (c === ';' && !stack.length) { buf = ''; continue; }
  buf += c;
}
const seen = new Map(); const dups = [];
for (const r of rules) {
  if (r.ctx.includes('@keyframes')) continue;
  for (const sel of r.sel.split(/,(?![^(]*\))/).map((s) => s.trim())) {
    for (const decl of r.body.split(';')) { const m = decl.match(/^\s*([-\w]+)\s*:\s*([\s\S]+)$/); if (!m) continue;
      const k = r.ctx + '§' + sel + '§' + m[1];
      if (seen.has(k) && seen.get(k).line !== r.line) dups.push({ sel, prop: m[1], first: seen.get(k).line, again: r.line, a: seen.get(k).val.trim().slice(0, 50), b: m[2].trim().slice(0, 50), ctx: r.ctx });
      seen.set(k, { line: r.line, val: m[2] }); } } }
const phys = []; const radii = {}; 
for (const r of rules) for (const decl of r.body.split(';')) { const m = decl.match(/^\s*([-\w]+)\s*:\s*([\s\S]+)$/); if (!m) continue;
  if (/^(left|right|margin-left|margin-right|padding-left|padding-right|border-left|border-right|text-align)$/.test(m[1]) && !/^(text-align)$/.test(m[1]) || (m[1] === 'text-align' && /left|right/.test(m[2]))) phys.push(`${r.line}: ${r.sel.slice(0, 60)} { ${m[1]}: ${m[2].trim()} }`);
  if (m[1] === 'border-radius') { const v = m[2].trim(); radii[v] = (radii[v] || 0) + 1; } }
console.log(JSON.stringify({ rules: rules.length, dups, phys, radii }, null, 1));
