"""Train the optional autoregressive word models shipped with GhostType."""
import argparse
import hashlib
import json
import os
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

os.environ['OPENBLAS_NUM_THREADS'] = '1'
import numpy as np

from neural import encode
from semantics import EXT, ROOT, SKIP, clauses

WINDOW, WIDTH, HIDDEN = 5, 24, 64
START, UNKNOWN, END = 0, 1, 2
SIZE, BATCH = 1536, 768
# The first ten hash buckets are reserved for final evaluation. The next
# eight are only used for checkpoint selection and threshold development.
TEST, DEV = 10, 18
DROP = SKIP | set('london new-york jackson america england peter smith tokyo jim tommy marie '
                  'jones berlin italien americain américain murder murderer died '
                  'police prison soldat tuer tuée tuerais sexe couteau arme idiotie'.split())


def split(lines, col):
    for phrase, tokens in clauses(lines, col):
        code = hashlib.sha256(phrase.encode()).digest()[0]
        yield code, tokens


def prepare(lines, col):
    counts, train, dev = Counter(), [], []
    for code, tokens in split(lines, col):
        if code < TEST:
            continue
        if code < DEV:
            dev.append(tokens)
            continue
        counts.update(tokens)
        train.append(tokens)
    words = [w for w, _ in counts.most_common() if w not in DROP and len(w) <= 20][:SIZE-3]
    ids = {word: i for i, word in enumerate(words, 3)}

    def rows(parts):
        out = np.empty((sum(map(len, parts)), WINDOW+1), np.int32)
        i = 0
        for tokens in parts:
            context = [START] * (WINDOW-1) + [ids.get(tokens[0], UNKNOWN)]
            for word in tokens[1:] + [None]:
                target = END if word is None else ids.get(word, UNKNOWN)
                out[i] = context + [target]
                context = context[1:] + [target]
                i += 1
        return out

    return words, rows(train), rows(dev)


def probability(x, params):
    embed, project, bias, out, prior = params
    vectors = embed[x].reshape(len(x), -1)
    hidden = np.tanh(vectors @ project + bias)
    scores = hidden @ out.T
    scores += prior
    scores -= scores.max(axis=1, keepdims=True)
    np.exp(scores, out=scores)
    scores /= scores.sum(axis=1, keepdims=True)
    return vectors, hidden, scores


def evaluate(data, params):
    loss, hits = 0., 0
    for i in range(0, len(data), BATCH):
        rows = data[i:i+BATCH]
        _, _, scores = probability(rows[:, :-1], params)
        y = rows[:, -1]
        loss -= float(np.log(scores[np.arange(len(rows)), y]+1e-10).sum())
        hits += np.count_nonzero(scores.argmax(axis=1) == y)
    return loss / len(data), hits / len(data)


def train(data, dev):
    rng = np.random.default_rng(70)
    def matrix(a, b, scale):
        return rng.standard_normal((a, b), dtype=np.float32)*scale
    prior = np.bincount(data[:, -1], minlength=SIZE).astype(np.float32)+1
    params = [matrix(SIZE, WIDTH, .13), matrix(WINDOW*WIDTH, HIDDEN, .11),
              np.zeros(HIDDEN, np.float32), matrix(SIZE, HIDDEN, .11), np.log(prior/prior.sum())]
    first = [np.zeros_like(p) for p in params]
    second = [np.zeros_like(p) for p in params]
    best, best_loss = None, float('inf')
    step = 0
    for epoch, rate in enumerate([.007, .006, .005, .004, .003, .002, .001, .0006], 1):
        rng.shuffle(data, axis=0)
        for i in range(0, len(data)-BATCH+1, BATCH):
            rows = data[i:i+BATCH]
            x, y = rows[:, :-1], rows[:, -1]
            vectors, hidden, errors = probability(x, params)
            errors[np.arange(BATCH), y] -= 1
            errors /= BATCH
            grad = (errors @ params[3]) * (1-hidden*hidden)
            lookup = np.zeros_like(params[0])
            np.add.at(lookup, x.ravel(), (grad @ params[1].T).reshape(-1, WIDTH))
            gradients = [lookup, vectors.T @ grad, grad.sum(axis=0), errors.T @ hidden, errors.sum(axis=0)]
            step += 1
            alpha = rate * (1-.99**step)**.5 / (1-.9**step)
            for p, m, v, g in zip(params, first, second, gradients):
                m *= .9
                m += .1*g
                v *= .99
                v += .01*g*g
                p -= alpha * m / (np.sqrt(v)+1e-8)
        loss, acc = evaluate(dev, params)
        print('Epoch', epoch, 'development loss', round(loss, 5), 'top-1 including stop and unknown',
              round(acc, 4), flush=True)
        if loss < best_loss:
            best_loss, best = loss, [p.copy() for p in params]
    return best


def corpus():
    archive = ROOT / '.build/fra-eng.zip'
    if hashlib.sha256(archive.read_bytes()).hexdigest() not in (EXT / 'TATOEBA.txt').read_text():
        raise SystemExit('Corpus does not match the credited archive')
    with ZipFile(archive) as f:
        return f.read('fra.txt').decode('utf-8').splitlines()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--output', type=Path, default=EXT / 'generator.json')
    args = parser.parse_args()
    lines = corpus()
    result = dict(format=1, window=WINDOW, width=WIDTH, hidden=HIDDEN)
    for col, lang in [(1, 'fr'), (0, 'en')]:
        words, data, dev = prepare(lines, col)
        print(lang, 'training positions', len(data), 'development positions', len(dev), flush=True)
        params = train(data, dev)
        result[lang] = [words, *map(encode, params)]
    payload = json.dumps(result, ensure_ascii=False, separators=(',', ':'))+'\n'
    if args.check:
        if payload != args.output.read_text(encoding='utf-8'):
            raise SystemExit('Model differs. Use the recorded NumPy and BLAS versions on a compatible CPU.')
    else:
        args.output.write_text(payload, encoding='utf-8')


if __name__ == '__main__':
    main()
