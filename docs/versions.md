# GhostType benchmarks from 4.3 to 6.0

See [the 7.0 evaluation](7.0.md) for French corrections, optional generation and the 6.x milestones.

Try `Mon clavier est en panne. Je rencontre un problème avec` followed by a space. Version 6.0 suggests `mon clavier`. Change the first sentence to `Ma connexion est lente.` and the suggestion becomes `ma connexion`. Both examples are covered by the [context tests](../tests/discourse.js).

## Changes by version

- **4.4** adds shortlist diagnostics, accent corrections, broader confirmation keys for Accent Hold, and recovery from late editor updates.
- **5.0** uses two neural networks to compare candidate words using the four preceding words. Training covered 1,026,032 French and 815,913 English positions. The quantized matrices and vocabularies occupy 864,053 bytes in JSON.
- **5.1** uses corpus frequencies to suggest up to three words after a space. Built-in phrases cover common requests.
- **5.2** adds optional per-app storage for repeated phrases.
- **6.0** can use nouns and associations from earlier in the line to break ties. The engine recognizes constructions such as *problème avec* and adapts the possessive to an item mentioned earlier. A newline ends this context. The model and rules use the current field, without contacting a remote service. The linear ranker was retrained on 46,201 positions.

For earlier changes, see [semantic associations in 4.0](semantics.md) and [ranking in 4.3](ranking.md).

## Evaluation on 12,694 words

All versions received the same 74,469 prefixes from the Tatoeba evaluation set with personal learning disabled. In 4.3, the target made the top five but lost the ranking in 6,220 cases. This finding motivated the 5.0 networks.

| Version | Suggestions | Exact completion | Correct first word | Potential keystrokes saved |
| --- | ---: | ---: | ---: | ---: |
| 4.3 | 47,724 | 68.92% | 69.13% | 23,272 |
| 4.4 | 47,788 | 68.82% | 69.03% | 23,272 |
| 5.0 | 47,788 | 71.29% | 71.49% | 24,527 |
| 5.1 | 47,853 | 70.61% | 71.51% | 24,298 |
| 5.2 | 47,853 | 70.61% | 71.51% | 24,298 |
| 6.0 | 47,853 | 70.60% | 71.51% | 24,296 |

An exact completion must finish only the target word. First-word accuracy also credits a longer suggestion if it begins with the right word. The savings estimate charges one keystroke per target at the first exact offer. These definitions partly explain why exact accuracy fell after 5.0. Neither metric assesses the quality of subsequent words.

All targets are in the lexicon. The older frequency tables used the full corpus. Isolated clauses do not test previous-sentence context, missing accents, or personalization. On [60 fictional messages](../tests/messages.json), exact matches rose from 183 in 4.3 to 186 in 6.0 out of 265 suggestions. These messages were also used during development. Measuring generalization requires a fresh independent sample.

## Response time and compatibility

Five alternating runs on the same machine with 2,040 requests per run and version gave median worker round trips of 128 µs in 4.3 and 151 µs in 6.0. The 95th percentiles were 278 and 339 µs. These measurements exclude display, prefetching, and disk writes. They show no tenfold speedup. In a separate simulation, 805 of 858 prefetched responses were reused. All 2,040 predictions matched on-demand results.

Integration tests run in temporary GNOME 51 profiles with GTK 3, GTK 4, Qt 6, and Electron fields. The Electron test uses a synthetic editor with the T3 Code runtime. Live conversations still need validation. An app that fails to report text or cursor position may receive no suggestions.

## Reproducing the results

Use a clone with the release tags and the [training archive and dependencies](../CONTRIBUTING.md#rebuild-language-data). Network checks require NumPy and a compatible computing environment. The same quality script evaluates every version.

```sh
python3 tools/semantics.py --sample-only
python3 tools/neural.py --check
python3 tools/train.py --check
base=$(mktemp -d .build/versions.XXXXXX)
for ver in 4.3 4.4 5.0 5.1 5.2 6.0; do
    mkdir "$base/$ver"
    git archive "v$ver:extension" | tar -xf - -C "$base/$ver"
    gjs -m tests/quality.js "$base/$ver" .build/semantic-sample.json
    gjs -m tests/quality.js "$base/$ver" tests/messages.json
done
gjs -m tools/diagnose.js "$base/4.3" .build/semantic-sample.json
python3 tests/benchmark.py "$base/4.3" "$base/6.0" --runs 5
```
