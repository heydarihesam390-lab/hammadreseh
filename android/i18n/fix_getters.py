"""Turns object/top-level `val X = <expr containing tr(>` into `val X get() = <expr>`
so labels follow the language setting at runtime instead of freezing at class load."""
import glob, os, re, sys
ROOT = os.path.join(os.path.dirname(__file__), '..', 'app', 'src', 'main', 'java', 'ir', 'hammadreseh', 'nativeapp')
DECL = re.compile(r'^( {0,4})((?:private |internal )?val [A-Za-z_][A-Za-z0-9_]*(?:: [^=\n]+?)?) = ', re.M)

def expr_end(src, start):
    depth = 0; i = start; instr = False
    while i < len(src):
        c = src[i]
        if instr:
            if c == '\\': i += 2; continue
            if c == '"': instr = False
        elif c == '"': instr = True
        elif c in '([{': depth += 1
        elif c in ')]}':
            depth -= 1
            if depth < 0: return i
        elif c == '\n' and depth == 0:
            return i
        i += 1
    return i

changed = []
for f in sorted(glob.glob(os.path.join(ROOT, '**', '*.kt'), recursive=True)):
    src = open(f, encoding='utf-8').read()
    out = []; pos = 0; touched = False
    for m in DECL.finditer(src):
        if m.start() < pos: continue
        start = m.end()
        end = expr_end(src, start)
        body = src[start:end]
        if 'tr(' in body and 'get()' not in m.group(2):
            # rewrite "val X[: T] = " -> "val X[: T] get() = "
            out.append(src[pos:m.start()])
            out.append(m.group(1) + m.group(2) + ' get() = ')
            pos = m.end(); touched = True
            changed.append((os.path.basename(f), m.group(2)))
    out.append(src[pos:])
    if touched and '--apply' in sys.argv:
        open(f, 'w', encoding='utf-8').write(''.join(out))
for c in changed: print(c)
print('getters:', len(changed))
