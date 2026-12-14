"""Apprendre le classement sur les exemples Tatoeba, en dehors de GNOME."""
import argparse
import hashlib
import json
import math
import random
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZipFile

from semantics import EXT, ROOT, clauses


def examples(lines):
    reserved = set()
    train = {}
    for column, lang in enumerate(('en', 'fr')):
        vocab = set((EXT / f'{lang}.txt').read_text(encoding='utf-8').splitlines())
        train[lang] = set()
        for phrase, tokens in clauses(lines, column):
            digest = hashlib.sha256(phrase.encode()).digest()
            if digest[0] >= 48:
                continue
            control = digest[0] < 10
            minimum = 4 if control else 2
            choices = [i for i in range(3, len(tokens))
                       if tokens[i] in vocab and tokens[i].isalpha() and len(tokens[i]) >= minimum]
            if not choices:
                continue
            i = choices[int.from_bytes(digest[1:5], 'big') % len(choices)]
            head = ' '.join(tokens[:i]) + ' '
            if control:
                reserved.add(head)
            else:
                train[lang].add(head + '|' + tokens[i])
    return {lang: sorted(g for g in group if g.split('|')[0] not in reserved)
            for lang, group in train.items()}


def extract():
    source = ROOT / '.build/fra-eng.zip'
    if hashlib.sha256(source.read_bytes()).hexdigest() not in (EXT / 'TATOEBA.txt').read_text(encoding='utf-8'):
        raise SystemExit('Corpus différent de la version créditée dans extension/TATOEBA.txt')
    with ZipFile(source) as archive:
        goals = examples(archive.read('fra.txt').decode('utf-8').splitlines())
    print(sum(map(len, goals.values())), 'cibles', flush=True)
    with tempfile.TemporaryDirectory() as directory:
        sample = Path(directory) / 'cibles.json'
        sample.write_text(json.dumps(goals, ensure_ascii=False), encoding='utf-8')
        with tempfile.TemporaryFile() as output:
            subprocess.run(['gjs', '-m', 'tools/candidates.js', str(sample)],
                           cwd=ROOT, stdout=output, check=True)
            output.seek(0)
            return [json.loads(line) for line in output]


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def train(rows):
    # Régression logistique sur des groupes de deux à cinq candidats.
    # AdaGrad ajuste le pas séparément pour chaque coefficient.
    rng = random.Random(41)
    width = len(rows[0][0][0])
    weights = [0.] * width
    acc = [1.] * width
    for _ in range(10):
        rng.shuffle(rows)
        for group, goal in rows:
            logits = [dot(weights, x) for x in group]
            peak = max(logits)
            terms = [math.exp(x - peak) for x in logits]
            total = sum(terms)
            residual = [-u / total for u in terms]
            residual[goal] += 1
            for j, column in enumerate(zip(*group)):
                grad = dot(residual, column) - 0.0001 * weights[j]
                acc[j] += grad * grad
                weights[j] += 0.14 * grad / math.sqrt(acc[j])
    return weights


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Comparer sans modifier les coefficients')
    args = parser.parse_args()
    rows = extract()
    print(len(rows), 'classements', flush=True)
    weights = train(rows)
    block = len(weights) // 3
    data = '// Généré par tools/train.py sur le corpus crédité dans TATOEBA.txt.\nexport const weights = [\n'
    for i in range(0, len(weights), block):
        data += '    ' + ', '.join(f'{v:.8f}' for v in weights[i:i + block]) + ',\n'
    data += '];\n'
    path = EXT / 'weights.js'
    if args.check:
        if path.read_text(encoding='utf-8') != data:
            raise SystemExit('Les coefficients sont différents')
        print('Coefficients vérifiés')
    else:
        path.write_text(data, encoding='utf-8')


if __name__ == '__main__':
    main()
