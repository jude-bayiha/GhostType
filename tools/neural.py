"""Train two small word prediction networks with Python and NumPy outside GNOME."""
import argparse
import base64
import hashlib
import json
import os
from collections import Counter
from zipfile import ZipFile

os.environ['OPENBLAS_NUM_THREADS'] = '1'
import numpy as np

from semantics import EXT, ROOT, clauses

BATCH, DIM, HIDDEN, WINDOW = 128, 16, 32, 4


def data(lines, col):
    sequences, counts = [], Counter()
    for phrase, tokens in clauses(lines, col):
        # Exclude all evaluation clauses reserved by semantics.py.
        if hashlib.sha256(phrase.encode()).digest()[0] < 10:
            continue
        sequences.append(tokens)
        counts.update(tokens)
    # Reserve IDs 0 and 1 for sentence starts and rare words.
    vocab = [word for word, n in counts.most_common(8000) if n >= 9]
    ids = {word: i + 2 for i, word in enumerate(vocab)}
    rows = np.empty((counts.total(), WINDOW + 1), np.int32)
    count = 0
    for seq in sequences:
        context = [0] * WINDOW
        for i, word in enumerate(seq):
            idx = ids.get(word, 1)
            if i and idx > 1:
                rows[count] = context + [idx]
                count += 1
            context = context[1:] + [idx]
    return vocab, rows[:count]


def train(rows, size):
    rng = np.random.default_rng(50)
    def matrix(a, b, scale):
        return rng.standard_normal((a, b), dtype=np.float32) * scale
    embed = matrix(size, DIM, .1)
    proj = matrix(WINDOW * DIM, HIDDEN, .12)
    out = matrix(size, HIDDEN, .1)
    # Apply AdaGrad only to rows present in this batch.
    acc = [np.full_like(x, .1) for x in (embed, proj, out)]

    def step(param, state, keys, grads):
        unique, indices = np.unique(keys, return_inverse=True)
        gradient = np.zeros((len(unique), param.shape[1]), np.float32)
        np.add.at(gradient, indices, grads)
        state[unique] += gradient * gradient
        param[unique] -= .16 * gradient / np.sqrt(state[unique])

    for epoch in range(3):
        rng.shuffle(rows, axis=0)
        total = 0.
        for start in range(0, len(rows) - BATCH + 1, BATCH):
            batch = rows[start:start+BATCH]
            x, y = batch[:, :-1].ravel(), batch[:, -1]
            vectors = embed[x].reshape(BATCH, -1)
            hidden = np.tanh(vectors @ proj)
            # Use other examples in the batch as negatives so the score captures contextual
            # association beyond raw frequency.
            pred = hidden @ out[y].T
            pred -= pred.max(axis=1, keepdims=True)
            np.exp(pred, out=pred)
            pred /= pred.sum(axis=1, keepdims=True)
            total -= float(np.log(pred.diagonal()).sum())
            pred[np.diag_indices(BATCH)] -= 1
            grad = (pred @ out[y]) * (1 - hidden * hidden)
            step(out, acc[2], y, pred.T @ hidden)
            step(embed, acc[0], x, (grad @ proj.T).reshape(-1, DIM))
            delta = vectors.T @ grad
            acc[1] += delta * delta
            proj -= .04 * delta / np.sqrt(acc[1])
        print('Epoch', epoch + 1, 'mean loss', round(total / len(rows), 4), flush=True)
    return embed, proj, out


def encode(matrix):
    scale = float(np.max(np.abs(matrix))) / 127
    encoded = np.rint(matrix / scale).astype(np.int8).tobytes()
    return [scale, base64.b64encode(encoded).decode('ascii')]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    source = ROOT / '.build/fra-eng.zip'
    if hashlib.sha256(source.read_bytes()).hexdigest() not in (EXT / 'TATOEBA.txt').read_text():
        raise SystemExit('Corpus does not match the credited release')
    with ZipFile(source) as z:
        lines = z.read('fra.txt').decode().splitlines()
    model = {}
    for col, lang in enumerate(('en', 'fr')):
        vocab, rows = data(lines, col)
        print(lang, len(rows), 'positions,', len(vocab), 'words', flush=True)
        matrices = train(rows, len(vocab) + 2)
        model[lang] = [vocab, *map(encode, matrices)]
    payload = json.dumps(model, ensure_ascii=False, separators=(',', ':')) + '\n'
    path = EXT / 'network.json'
    if args.check:
        if payload != path.read_text(encoding='utf-8'):
            raise SystemExit('Network mismatch. Check NumPy, BLAS, and CPU compatibility.')
    else:
        path.write_text(payload, encoding='utf-8')


if __name__ == '__main__':
    main()
