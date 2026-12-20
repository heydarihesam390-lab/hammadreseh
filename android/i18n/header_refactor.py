"""Replace staff page headers (back IconButton + title Column) with StaffHeader(...).

Scans Kotlin source with a small lexer (strings, templates, comments, char literals) so braces
and parentheses inside strings do not confuse the matching. Only Row blocks that contain exactly
one ArrowBack IconButton and text-only content are rewritten. Run with --apply to write.
"""
import pathlib, re, sys

APPLY = "--apply" in sys.argv
ROOT = pathlib.Path("/home/user/hammadreseh/android-native/app/src/main/java/ir/hammadreseh/nativeapp/ui")

def skip_string(s, i):
    """s[i] == '"'. Returns index after the closing quote (handles ${...} templates)."""
    assert s[i] == '"'
    if s.startswith('"""', i):
        j = s.index('"""', i + 3)
        return j + 3
    i += 1
    while i < len(s):
        c = s[i]
        if c == '\\':
            i += 2; continue
        if c == '"':
            return i + 1
        if c == '$' and i + 1 < len(s) and s[i + 1] == '{':
            i = skip_code_until_close(s, i + 2)
            continue
        i += 1
    raise ValueError("unterminated string")

def skip_code_until_close(s, i):
    """Skip code starting after '{' until its matching '}'. Returns index after '}'."""
    depth = 1
    while i < len(s):
        c = s[i]
        if c == '"':
            i = skip_string(s, i); continue
        if s.startswith('//', i):
            i = s.index('\n', i); continue
        if s.startswith('/*', i):
            i = s.index('*/', i) + 2; continue
        if c == "'" :
            # char literal like '{' or '\n'
            if i + 2 < len(s) and s[i + 1] == '\\':
                j = s.index("'", i + 2); i = j + 1; continue
            if i + 2 < len(s) and s[i + 2] == "'":
                i += 3; continue
        if c == '{': depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0: return i + 1
        i += 1
    raise ValueError("unbalanced braces")

def match_paren(s, i):
    """s[i] == '('. Returns index after the matching ')'."""
    depth = 0
    while i < len(s):
        c = s[i]
        if c == '"':
            i = skip_string(s, i); continue
        if s.startswith('//', i):
            i = s.index('\n', i); continue
        if c == '(':
            depth += 1
        elif c == ')':
            depth -= 1
            if depth == 0: return i + 1
        elif c == '{':
            i = skip_code_until_close(s, i + 1); continue
        i += 1
    raise ValueError("unbalanced parens")

def match_brace(s, i):
    """s[i] == '{'. Returns index after matching '}'."""
    return skip_code_until_close(s, i + 1)

def top_level_args(text):
    """Split call arguments at top-level commas."""
    args, depth, start, i = [], 0, 0, 0
    while i < len(text):
        c = text[i]
        if c == '"':
            i = skip_string(text, i); continue
        if c in '({[': depth += 1
        elif c in ')}]': depth -= 1
        elif c == ',' and depth == 0:
            args.append(text[start:i].strip()); start = i + 1
        i += 1
    tail = text[start:].strip()
    if tail: args.append(tail)
    return args

def find_calls(block, name):
    """All (start, end, argsText) for calls `name(` inside block (non-nested within each other)."""
    out, i = [], 0
    while True:
        k = block.find(name + '(', i)
        if k < 0: break
        # ensure word boundary
        if k > 0 and (block[k - 1].isalnum() or block[k - 1] == '_'):
            i = k + 1; continue
        p = k + len(name)
        end = match_paren(block, p)
        args_text = block[p + 1:end - 1]
        # include a trailing lambda, e.g. IconButton(...) { Icon(...) }
        q = end
        while q < len(block) and block[q] in ' \n\t': q += 1
        if q < len(block) and block[q] == '{':
            end = match_brace(block, q)
        out.append((k, end, args_text + ' ' + block[p + 1 + len(args_text) + 1:end] if False else (args_text if end == match_paren(block, p) else args_text + block[match_paren(block, p):end])))
        i = end
    return out

def process(src):
    s = src
    changed = 0
    pos = 0
    pat = re.compile(r'Row\((?:[^()]|\([^()]*\))*\)\s*\{')
    while True:
        m = pat.search(s, pos)
        if not m: break
        brace = m.end() - 1
        end = match_brace(s, brace)
        block = s[brace + 1:end - 1]
        if 'ArrowBack' not in block or block.count('ArrowBack') != 1 or 'IconButton(' not in block:
            pos = m.end(); continue
        icons = find_calls(block, 'IconButton')
        if len(icons) != 1 or 'ArrowBack' not in icons[0][2]:
            pos = m.end(); continue
        # Allowed content: IconButton, Column/Text wrappers only.
        rest = block[:icons[0][0]] + block[icons[0][1]:]
        if re.search(r'\b(Button|OutlinedButton|TextButton|Switch|Checkbox|DropdownMenu|IconButton|FilterChip)\(', rest):
            pos = m.end(); continue
        # onClick expression
        args = top_level_args(icons[0][2])
        if not args or not args[0].startswith('onClick'):
            pos = m.end(); continue
        on_click = args[0].split('=', 1)[1].strip()
        texts = find_calls(rest, 'Text')
        if not texts:
            pos = m.end(); continue
        title = top_level_args(texts[0][2])[0]
        subtitle = top_level_args(texts[1][2])[0] if len(texts) > 1 else '""'
        if len(texts) > 2:
            pos = m.end(); continue
        new = f'StaffHeader(title = {title}, subtitle = {subtitle}, onBack = {on_click})'
        # keep the original line's indentation for the replacement
        line_start = s.rfind('\n', 0, m.start()) + 1
        indent = s[line_start:m.start()]
        s = s[:m.start()] + new + s[end:]
        pos = m.start() + len(new)
        changed += 1
    return s, changed

total = 0
STAFF_ONLY = re.compile(r'^(Staff\w+|StudentStatusScreen|StudyMonitorScreen|ScheduleEditorScreen|ClassReportScreen)\.kt$')
for p in sorted(ROOT.glob('*.kt')):
    if not STAFF_ONLY.match(p.name):
        continue
    src = p.read_text(encoding='utf-8')
    new, n = process(src)
    if n:
        total += n
        print(f"{p.name}: {n} header(s)")
        if APPLY:
            p.write_text(new, encoding='utf-8')
print("TOTAL", total, "APPLY" if APPLY else "DRY")
