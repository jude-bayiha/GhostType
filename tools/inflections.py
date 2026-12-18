"""Compile indexed French inflection families from the credited Grammalecte archive."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import unicodedata
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / 'extension'
TENSES = ('ipre', 'iimp', 'ifut', 'cond', 'spre', 'ipsi')
PERSONS = ('1sg', '2sg', '3sg', '1pl', '2pl', '3pl')


def plain(word):
    return ''.join(c for c in unicodedata.normalize('NFD', word.replace('œ', 'oe').replace('æ', 'ae'))
                   if not unicodedata.combining(c))


def slots(kind, tags):
    # Nominal slots are masculine singular, feminine singular, masculine plural,
    # and feminine plural. Participles use slots 1–4 after the infinitive.
    if kind != 'v' or 'ppas' in tags:
        for i, (number, gender) in enumerate((('sg', 'mas'), ('sg', 'fem'), ('pl', 'mas'), ('pl', 'fem'))):
            if (number in tags or 'inv' in tags) and (gender in tags or 'epi' in tags):
                yield i + int(kind == 'v')
    elif 'infi' in tags:
        yield 0
    else:
        for tense, label in enumerate(TENSES):
            if label in tags:
                for person, pronoun in enumerate(PERSONS):
                    if pronoun in tags:
                        yield 5 + 6 * tense + person


def build(source):
    words = set((EXT / 'fr.txt').read_text(encoding='utf-8').splitlines())
    with ZipFile(source) as archive, archive.open('lexique-grammalecte-fr-v7.7.txt') as data:
        families = {}
        frequency = Counter()
        included = set()
        for row in data:
            fields = row.decode().rstrip('\n').split('\t')
            if len(fields) != 20 or not fields[1].isdecimal():
                continue
            word, lemma, raw = fields[2:5]
            if not re.fullmatch('[a-zà-öø-ÿœæ-]+', word) or not lemma.islower():
                continue
            tags = {tag.rstrip('!') for tag in raw.split()}
            kinds = ['v'] if raw.startswith('v') else [k for k, t in [('n', 'nom'), ('a', 'adj')] if t in tags]
            rank = int(fields[19]) if fields[19].isdigit() else 0
            for kind in kinds:
                key = (kind, lemma)
                if rank >= 5 or word in words or lemma in words:
                    included.add(key)
                if rank >= 3 or word in words:
                    frequency[key] = max(frequency[key], rank)
                if key not in families:
                    families[key] = [None] * (41 if kind == 'v' else 4)
                cells = families[key]
                for i in slots(kind, tags):
                    # The archive lists the most frequent variant first.
                    if cells[i] is None:
                        cells[i] = word

    templates, entries, buckets = {}, [], defaultdict(list)
    counts = Counter()
    for kind, lemma in sorted(included, key=lambda k: (-frequency[k], k)):
        forms = families[kind, lemma]
        if kind == 'v' and not forms[0]:
            continue
        variants = sorted(set(filter(None, forms)))
        if not variants:
            continue
        # The first and last sorted forms determine the common stem.
        lo, hi = variants[0], variants[-1]
        cutoff = next((i for i, (a, b) in enumerate(zip(lo, hi)) if a != b), len(lo))
        stem = lo[:cutoff]
        suffixes = (kind,) + tuple(w[len(stem):] if w else None for w in forms)
        template = templates.setdefault(suffixes, len(templates))
        for prefix in sorted({plain(w)[:4] for w in variants}):
            buckets[prefix].append(len(entries))
        entries.append([stem, template, frequency[kind, lemma]])
        counts[kind] += 1
    print('Families', dict(counts), 'templates', len(templates), 'buckets', len(buckets))
    return dict(width=4, patterns=list(templates), entries=entries, buckets=buckets)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Verify the installed table without overwriting it')
    args = parser.parse_args()
    source = ROOT / '.build/lexique.zip'
    if sha256(source.read_bytes()).hexdigest() not in (EXT / 'GRAMMALECTE.txt').read_text():
        raise SystemExit('Archive does not match the credited version of Grammalecte')
    result = json.dumps(build(source), ensure_ascii=False, separators=(',', ':')) + '\n'
    path = EXT / 'fr-inflections.json'
    if args.check:
        if path.read_text(encoding='utf-8') != result:
            raise SystemExit('Inflection table differs')
    else:
        path.write_text(result, encoding='utf-8')


if __name__ == '__main__':
    main()
