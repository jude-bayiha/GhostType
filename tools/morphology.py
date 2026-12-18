"""Build inflection tables for GhostType from Grammalecte 7.7."""
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile
import hashlib
import json
import re

src = Path('.build/lexique.zip')
root = Path('extension')
words = set((root/'fr.txt').read_text().splitlines())
forms = defaultdict(set)
domains = defaultdict(set)
verbs = defaultdict(lambda: [''] * 7)
present = {}
known = set()
people = ('1sg', '2sg', '3sg', '1pl', '2pl', '3pl')
with ZipFile(src) as archive, archive.open('lexique-grammalecte-fr-v7.7.txt') as data:
    for line in data:
        fields = line.decode().strip('\n').split('\t')
        if len(fields) != 20 or not fields[1].isdecimal():
            continue
        word, lemma, raw = fields[2:5]
        if not re.fullmatch(r"[a-zà-öø-ÿœæ’-]+", word):
            continue
        word = word.replace('’', "'")
        tags = set(raw.split())
        # Entries are sorted by decreasing frequency. Keep the most common form.
        if fields[19].strip().isdigit() and int(fields[19]) >= 4:
            known.add(word)
        if raw.startswith('v') and lemma in words:
            if 'ipre' in tags:
                for i, person in enumerate(people):
                    if any(t.rstrip('!') == person for t in tags):
                        verbs[lemma][i] = verbs[lemma][i] or word
                        present.setdefault(word, lemma)
            if {'ppas', 'mas', 'sg'} <= tags:
                verbs[lemma][6] = verbs[lemma][6] or word
        if word not in words:
            continue
        if word in forms and fields[19].strip() in ('0','1','2','3','4'):
            continue
        flags = forms[word]
        if 'nom' in tags: flags.add('N')
        if 'adj' in tags: flags.add('A')
        if tags & {'det','detpos','detdem'}: flags.add('D')
        if 'adv' in tags: flags.add('R')
        if 'infi' in tags: flags.add('I')
        if 'ppas' in tags: flags.add('P')
        if tags & {'ipre','ifut','cond','iimp','spre','ipsi'}:
            flags.add('V')
            for i, person in enumerate(people, 1):
                if any(t.rstrip('!') == person for t in tags):
                    flags.add(str(i))
        if tags & {'nom', 'adj', 'det','detpos','detdem'}:
            for gender, code in [('mas','m'),('fem','f'),('sg','s'),('pl','p')]:
                if gender in tags: flags.add(code)
        domains[word].update(t for t in fields[8].split() if t.isalpha())

result = {
    'forms': {w: ''.join(sorted(tags)) or '-' for w,tags in forms.items()},
    'topics': {w: sorted(ts) for w,ts in domains.items() if ts},
    'present': present, 'verbs': verbs,
    'known': sorted(known - words),
}
(root/'fr-morph.json').write_text(json.dumps(result, ensure_ascii=False, separators=(',',':')))
print({name:len(entries) for name,entries in result.items()})
(root/'GRAMMALECTE.txt').write_text("""GhostType adapts the Grammalecte 7.7 French inflection lexicon by Olivier R.
(Dicollecte) in fr-morph.json and fr-inflections.json under MPL 2.0.
Source https://www.grammalecte.net/dic/lexique-grammalecte-fr-v7.7.zip
tools/morphology.py selects and simplifies grammatical tags, domain labels,
and conjugations. tools/inflections.py groups forms by lemma and shares
suffix patterns across families. The modified data is readable JSON.
This Source Code Form is subject to the terms of the Mozilla Public
License, v. 2.0. If a copy of the MPL was not distributed with this
file, You can obtain one at https://mozilla.org/MPL/2.0/.
Archive SHA-256 """ + hashlib.sha256(src.read_bytes()).hexdigest() + '\n')
