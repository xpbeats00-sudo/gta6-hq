"""Check the interface language tables in ui/lang/ (see ui/i18n.js).

Each table maps English interface text to its translation. This checks that every table is valid,
that each translation keeps the same {0}, {1}... blanks as its English, that no translation is
empty, that every language listed in ui/i18n.js has a table, and that the tables cover the same
English text. Prints a summary and exits 1 on a problem.

    python scripts/i18n_check.py
"""
import glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLANK = re.compile(r'\{\d+\}')


def load(path):
    text = open(path, encoding='utf-8').read()
    m = re.search(r'\.([a-z]{2})\s*=\s*(\{.*\});\s*$', text, re.S)
    if not m:
        raise ValueError('not in the form (window.HQ_LANGS = ...).<code> = {...};')
    return m.group(1), json.loads(m.group(2))


def main():
    problems = []
    listed = re.findall(r"\['([a-z]{2})', '", open(os.path.join(ROOT, 'ui', 'i18n.js'), encoding='utf-8').read())
    tables = {}
    for path in sorted(glob.glob(os.path.join(ROOT, 'ui', 'lang', '*.js'))):
        name = os.path.basename(path)
        try:
            code, table = load(path)
        except ValueError as e:
            problems.append(f'{name}: {e}')
            continue
        if f'{code}.js' != name:
            problems.append(f'{name}: sets the table for "{code}"')
        tables[code] = table
        for english, said in table.items():
            if not isinstance(said, str) or not said.strip():
                problems.append(f'{name}: empty translation for {english!r}')
            elif sorted(BLANK.findall(english)) != sorted(BLANK.findall(said)):
                problems.append(f'{name}: blanks differ for {english!r} -> {said!r}')
    for code in listed:
        if code != 'en' and code not in tables:
            problems.append(f'no table for "{code}", which ui/i18n.js offers')
    if tables:
        every = set().union(*(set(t) for t in tables.values()))
        for code, table in tables.items():
            gap = every - set(table)
            if gap:
                problems.append(f'{code}.js: {len(gap)} English texts the other tables have, e.g. {sorted(gap)[:3]}')
    sizes = ', '.join(f'{c} {len(t)}' for c, t in sorted(tables.items()))
    print(f'{len(tables)} language tables ({sizes}); {len(problems)} problems')
    for p in problems[:50]:
        print(' ', p)
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
