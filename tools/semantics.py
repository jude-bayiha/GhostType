"""Préparer les associations hors ligne à partir du même corpus que context.py."""
import argparse
import hashlib
import json
import math
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / 'extension'
TOKEN = re.compile(r"[a-zà-öø-ÿœæ]+(?:['-][a-zà-öø-ÿœæ]+)*")
ELISION = re.compile(r"^(?:[cdjlmnst]|qu)'")
SKIP = set('tom mary john jane ken jim mike boston chicago alice paris mary france tokyo '
           'japan australia japanese canada english french japon français anglais australie '
           'kill dead suicide gun blood sex killed hate idiot drunk stupid die tuer mort morte '
           'mourir déteste idiot tuer tué mourir suicide fusil sexe saoul tue'.split())


def clauses(lines, col):
    """La ponctuation forte coupe la fenêtre, comme dans le moteur de saisie."""
    seen = set()
    for row in lines:
        text = row.split('\t')[col].lower().replace('’', "'")
        for part in re.split('[.!?;,:]', unicodedata.normalize('NFC', text)):
            tokens = TOKEN.findall(part)
            if len(tokens) < 2:
                continue
            phrase = ' '.join(tokens)
            if phrase in seen:
                continue
            seen.add(phrase)
            yield phrase, tokens


def prepare(lines, col, lang):
    lexicon = (EXT / f'{lang}.txt').read_text(encoding='utf-8').splitlines()
    vocab = set(lexicon)
    allowed = {w for w in lexicon[150:] if len(w) >= 3 and "'" not in w} - SKIP
    frequency, pairs = Counter(), Counter()
    sample = []
    total = 0

    for phrase, tokens in clauses(lines, col):
        # Séparer les clauses avant tout comptage, indépendamment de l’ordre
        # du fichier et du succès des prédictions. Une seule cible par clause.
        digest = hashlib.sha256(phrase.encode()).digest()
        if digest[0] < 10:
            options = [i for i in range(3, len(tokens))
                       if tokens[i] in vocab and tokens[i].isalpha() and len(tokens[i]) >= 4]
            if options:
                i = options[int.from_bytes(digest[1:5], 'big') % len(options)]
                sample.append(' '.join(tokens[:i]) + ' |' + tokens[i])
            continue
        if lang == 'fr':
            tokens = [ELISION.sub('', word) for word in tokens]
        content = [(i, w) for i, w in enumerate(tokens) if w in allowed]
        total += 1
        frequency.update({w for _, w in content})
        # Une phrase répétitive ne doit pas renforcer artificiellement un lien.
        pairs.update({(a, b) for i, a in content for j, b in content
                      if 0 < j - i <= 8 and a != b})

    links = defaultdict(list)
    for (cue, target), count in pairs.items():
        if count < 3:
            continue
        # Information mutuelle positive pondérée par le nombre d'observations.
        pmi = math.log2(total * count / (frequency[cue] * frequency[target]))
        score = round(10 * min(6.5, (pmi - 1.5) * count / (count + 4)))
        if score >= 16:
            links[cue].append([target, score])
    table = {cue: sorted(links[cue], key=lambda pair: (-pair[1], pair[0]))[:20]
             for cue in sorted(links)}
    return table, sorted(set(sample))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sample-only', action='store_true', help='Ne pas réécrire les tables')
    args = parser.parse_args()
    archive = ROOT / '.build/fra-eng.zip'
    notice = (EXT / 'TATOEBA.txt').read_text(encoding='utf-8')
    if hashlib.sha256(archive.read_bytes()).hexdigest() not in notice:
        raise SystemExit('Corpus différent de la version créditée dans extension/TATOEBA.txt')
    with ZipFile(archive) as z:
        lines = z.read('fra.txt').decode('utf-8').splitlines()
    sample = {}
    for col, lang in enumerate(('en', 'fr')):
        table, sample[lang] = prepare(lines, col, lang)
        print(lang, len(table), 'indices,', sum(map(len, table.values())), 'liens,',
              len(sample[lang]), 'cibles réservées')
        if not args.sample_only:
            data = json.dumps(table, ensure_ascii=False, separators=(',', ':'))
            (EXT / f'{lang}-semantic.json').write_text(data + '\n', encoding='utf-8')
    # Les phrases restent dans le répertoire de travail ignoré par Git.
    (ROOT / '.build/semantic-sample.json').write_text(
        json.dumps(sample, ensure_ascii=False) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
