"""Wraps Persian string literals in Kotlin sources as tr("fa", "en").

Usage: python3 translate.py [--apply]
Without --apply it only reports what would change and which segments are missing.
"""
import glob, os, re, sys

ROOT = os.path.join(os.path.dirname(__file__), '..', 'app', 'src', 'main', 'java', 'ir', 'hammadreseh', 'nativeapp')
ARABIC = re.compile(r'[\u0600-\u06FF]')
ZWNJ = '\u200c'

def load_dict():
    d = {}
    for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), 'dict*.txt'))):
        for line in open(f, encoding='utf-8'):
            line = line.rstrip('\n')
            if '@@' not in line:
                continue
            k, v = line.split('@@', 1)
            d[k.replace(ZWNJ, '')] = v
    return d

DICT = load_dict()
MISSING = set()
COUNT = {'literals': 0}

def lookup(text):
    key = text.replace(ZWNJ, '')
    if key in DICT:
        return DICT[key]
    MISSING.add(text)
    return None

def scan_code(src, j):
    """Scan Kotlin code starting at j until the matching '}' (depth 0). Returns (end_index_after_brace, transformed_code)."""
    out = []
    depth = 0
    while j < len(src):
        c = src[j]
        if c == '"':
            end, code = parse_string(src, j)
            out.append(code); j = end; continue
        if c == "'":
            k = j + 1
            if k < len(src) and src[k] == '\\':
                k += 2
            else:
                k += 1
            # closing quote
            k = src.find("'", k)
            if k == -1: k = j
            out.append(src[j:k + 1]); j = k + 1; continue
        if c == '{':
            depth += 1
        elif c == '}':
            if depth == 0:
                return j + 1, ''.join(out)
            depth -= 1
        out.append(c); j += 1
    return j, ''.join(out)

def parse_string(src, start):
    """Parse a "..." literal starting at start. Returns (index after closing quote, transformed code)."""
    j = start + 1
    segs = []  # ('t', raw_text) or ('e', full_expr_code_including_delimiters)
    buf = ''
    while j < len(src):
        c = src[j]
        if c == '\\':
            buf += src[j:j + 2]; j += 2; continue
        if c == '"':
            j += 1
            break
        if c == '$' and j + 1 < len(src) and src[j + 1] == '{':
            end, inner = scan_code(src, j + 2)
            segs.append(('t', buf)); buf = ''
            segs.append(('e', '${' + inner + '}'))
            j = end; continue
        if c == '$' and j + 1 < len(src) and (src[j + 1].isalpha() or src[j + 1] == '_'):
            k = j + 1
            while k < len(src) and (src[k].isalnum() or src[k] == '_'):
                k += 1
            segs.append(('t', buf)); buf = ''
            segs.append(('e', src[j:k]))
            j = k; continue
        buf += c; j += 1
    segs.append(('t', buf))
    original = src[start:j]
    has_fa_text = any(k == 't' and ARABIC.search(s) for k, s in segs)
    if not has_fa_text:
        return j, ''.join(s if k == 't' else s for k, s in segs).join(['"', '"'])
    fa_parts, en_parts = [], []
    ok = True
    for k, s in segs:
        if k == 'e':
            fa_parts.append(s); en_parts.append(s); continue
        fa_parts.append(s)
        if ARABIC.search(s):
            en = lookup(s)
            if en is None:
                ok = False
            en_parts.append(en if en is not None else s)
        else:
            en_parts.append(s)
    if not ok:
        return j, original
    COUNT['literals'] += 1
    fa_code = '"' + ''.join(fa_parts) + '"'
    en_code = '"' + ''.join(en_parts) + '"'
    return j, 'tr(' + fa_code + ', ' + en_code + ')'

def transform(src):
    out = []
    i = 0
    n = len(src)
    while i < n:
        c = src[i]
        if src.startswith('//', i):
            e = src.find('\n', i)
            e = n if e == -1 else e
            out.append(src[i:e]); i = e; continue
        if src.startswith('/*', i):
            e = src.find('*/', i + 2)
            e = n if e == -1 else e + 2
            out.append(src[i:e]); i = e; continue
        if c == "'":
            k = i + 1
            if k < n and src[k] == '\\':
                k += 2
            else:
                k += 1
            k = src.find("'", k)
            k = i if k == -1 else k
            out.append(src[i:k + 1]); i = k + 1; continue
        if c == '"':
            if src.startswith('"""', i):
                e = src.find('"""', i + 3)
                e = n if e == -1 else e + 3
                out.append(src[i:e]); i = e; continue
            end, code = parse_string(src, i)
            out.append(code); i = end; continue
        out.append(c); i += 1
    return ''.join(out)

if __name__ == '__main__':
    apply = '--apply' in sys.argv
    files = sorted(glob.glob(os.path.join(ROOT, '**', '*.kt'), recursive=True))
    changed = 0
    for f in files:
        src = open(f, encoding='utf-8').read()
        new = transform(src)
        if new != src:
            changed += 1
            if apply:
                open(f, 'w', encoding='utf-8').write(new)
    print('files changed:', changed, 'literals wrapped:', COUNT['literals'])
    print('missing segments:', len(MISSING))
    for m in sorted(MISSING):
        print('  MISSING:', m)
