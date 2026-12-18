#!/usr/bin/env python3
# Empaqueta Rotten Empire en un único index.html autocontenido:
# concatena los módulos ES (quitando import/export) en orden de dependencia.
# Detecta colisiones de identificadores top-level antes de escribir el bundle.
import re, pathlib, sys, collections

SRC = pathlib.Path('/home/z/my-project/scripts/rotten-empire')
OUT = pathlib.Path('/home/z/my-project/download/rotten-empire')
OUT.mkdir(parents=True, exist_ok=True)

ORDER = ['utils.js', 'data.js', 'biomas.js', 'critters.js', 'historia.js', 'world.js', 'entities.js', 'boss.js', 'rpg.js', 'systems.js', 'input.js', 'render.js', 'main.js']

DECL = re.compile(r"^(?:export\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)")

js_parts = []
top_level = collections.defaultdict(list)   # nombre → [módulo, ...]
for name in ORDER:
    code = (SRC / name).read_text(encoding='utf-8')
    lines = []
    for ln in code.splitlines():
        if re.match(r"^\s*import\s", ln):
            continue
        m = DECL.match(ln)
        if m:
            top_level[m.group(1)].append(name)
        ln = re.sub(r"^(\s*)export\s+(async\s+)?", r"\1\2", ln)
        lines.append(ln)
    js_parts.append(f"// ====== {name} ======\n" + "\n".join(lines))

# colisiones: el mismo nombre declarado en 2+ módulos (rompería el scope único del bundle)
clashes = {k: v for k, v in top_level.items() if len(set(v)) > 1}
if clashes:
    for k, v in clashes.items():
        print(f'COLISIÓN: {k} declarado en {v}', file=sys.stderr)
    sys.exit(1)

bundle = "\n\n".join(js_parts)

html = (SRC / 'index.html').read_text(encoding='utf-8')
html = html.replace(
    '<script type="module" src="main.js"></script>',
    '<script type="module">\n' + bundle + '\n</script>'
)
assert 'src="main.js"' not in html, 'no se sustituyó el script'
(OUT / 'index.html').write_text(html, encoding='utf-8')
print('OK →', OUT / 'index.html', f'({len(html)//1024} KB)')
