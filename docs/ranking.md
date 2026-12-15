# Ranking and prefetching in GhostType 4.3

For `Peux-tu changer la photo de ton pr`, version 4.0 favors *problème* and 4.3 suggests *profil*. Both words were already in the dictionary. The difference comes from how the ranker weighs context.

## Choosing a word

1. The engine applies language and grammar rules and looks up [word associations introduced in 4.0](semantics.md). It keeps up to five candidates in stable order.
2. The [trained ranker](../extension/ranking.js) compares 13 features, including word and transition frequencies, grammatical fit, and semantic links. Additional weights account for French and prefixes of two letters or fewer. The extension includes [39 weights](../extension/weights.js).
3. A challenger needs contextual evidence to replace the leading word. It must respect the preferred language and strong grammatical cues. Elisions, empty prefixes, explicit constructions, corrections, and priority phrases retain their own rules. A reranked suggestion receives at most normal confidence.

Training runs on the development machine with Python and GJS using public corpus data. The first byte of each normalized clause’s SHA-256 digest determines the split. Values 0–9 go to evaluation and 10–47 to training. Prefixes matching evaluation prefixes are excluded from training. The generator retained 44,882 examples and 46,454 positions where the expected word made the shortlist. Logistic regression fits the weights over ten passes.

[Personal learning](usage.md#per-app-learning) works independently. In 4.3 it recalls phrases repeated in the same application during the session.

## Evaluation results

Both versions received the same 74,469 prefixes for 12,694 words with personal learning off and automatic language selection. Plausible alternatives count as errors. Acceptance costs one keystroke. Mean prefix length covers only matched words.

| Metric | 4.0 | 4.3 |
| --- | ---: | ---: |
| Simulated suggestions | 47,724 | 47,724 |
| Exact completion accuracy | 68.46% | 68.92% |
| Potential keystrokes saved | 23,128 | 23,272 |
| Letters before the first exact suggestion | 2.73 | 2.72 |
| Incorrect suggestions | 15,054 | 14,833 |
| Words matched at least once | 10,773 | 10,801 |

Of the changed responses, 332 became exact and 111 stopped matching. The older frequency tables in both versions had seen the full Tatoeba corpus. These results cannot establish performance on new conversations.

A second set of [60 fictional messages](../tests/messages.json) contains 40 French and 20 English examples written after training. Both versions produced 183 exact suggestions out of 265 across 415 positions and saved 136 potential keystrokes. This small sample showed no overall accuracy gain.

## Response time

Across five alternating runs of 2,040 distinct requests, median local round trips took 138 µs in 4.0 and 151 µs in 4.3. The respective 95th percentiles were 361 and 378 µs. Results vary with system load. This benchmark calls the engine directly and excludes prefetching, display delay, and rendering.

In a separate simulation, version 4.3 prepared the continuation for the first letter of each suggestion. Of 2,040 keystrokes, 799 reused one of 850 prefetched responses. All 2,040 results matched on-demand computation. The simulation assumes computation finishes between keystrokes. Missing responses or changed context require a fresh prediction, so prefetching adds work.

GTK 3 and GTK 4 tests verify that a confirmed continuation can appear in the same update without another timer. They do not measure when pixels become visible.

## Reproducing the comparison

Use a Git clone with the 4.0 and 4.3 tags. The first checks and latency comparison run offline with repository data.

```sh
mkdir -p .build
base=$(mktemp -d .build/ranking.XXXXXX)
for version in v4.0 v4.3; do
    mkdir "$base/$version"
    git archive "$version" | tar -xf - -C "$base/$version"
    gjs -m tests/quality.js "$base/$version/extension" tests/messages.json
done
(cd "$base/v4.3" && gjs -m tests/anticipation.js)
python3 tests/benchmark.py "$base/v4.0/extension" "$base/v4.3/extension" --runs 5
```

To evaluate all 12,694 targets and reproduce the original weights, use the [credited archive](../extension/TATOEBA.txt) at `.build/fra-eng.zip`. Continue in the same shell.

```sh
python3 tools/semantics.py --sample-only
for version in v4.0 v4.3; do
    gjs -m tests/quality.js "$base/$version/extension" .build/semantic-sample.json
done
mkdir -p "$base/v4.3/.build"
cp .build/fra-eng.zip "$base/v4.3/.build/"
(cd "$base/v4.3" && python3 tools/train.py --check)
```
