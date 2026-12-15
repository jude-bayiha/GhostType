# Word associations in GhostType 4.0

Given `le mécanicien doit réparer le mo`, a ranker that relies on common words following *le* favored *monde*. GhostType 4.0 also considers *mécanicien* and *réparer*, which favor *moteur*. These associations are computed before distribution.

## Building and using the tables

The [generator](../tools/semantics.py) uses the same French-English [Tatoeba corpus from ManyThings](../extension/TATOEBA.txt) as the word transition tables. It normalizes and deduplicates clauses, then sets some aside for evaluation before counting pairs. Very common words and selected names are excluded as cues.

A directed pair counts at most once per clause within an eight-word window. The score weights mutual information by the number of observations. Requiring at least three observations and limiting each cue to 20 continuations reduces chance matches and package size. The final tables contain 10,814 French and 6,793 English associations in 323,304 uncompressed bytes.

As you type, the [scorer](../extension/semantics.js) uses nearby words in the dominant language, discounts distant cues, and counts repeated cues only once. It scores candidates with bonuses before searching by frequency. Handwritten patterns cover rare constructions and prepositions such as *billet de* and *billet d’*. A specific pattern with only one match can trigger a suggestion after a single letter.

Custom phrases and existing corrections retain priority. For direct constructions with *jouer au* or *jouer du*, the engine can suggest a corrected preposition after three letters when exactly one incompatible complement matches. Every correction requires confirmation. The system works offline without a generative model or personal learning.

## Evaluation corpus

Both versions received 74,469 prefixes for 12,694 targets, including 6,895 French and 5,799 English words. Language selection was automatic. These examples were held out when building the new association tables. The older frequency tables in both versions had already seen the full corpus. These results measure the change on this corpus and cannot predict an individual acceptance rate.

| Metric | 3.2 | 4.0 |
| --- | ---: | ---: |
| Exact matches among displayed suggestions | 67.89% | 68.46% |
| Potential keystrokes saved | 22,769 | 23,128 |
| Mean letters before the first exact suggestion | 2.76 | 2.73 |
| Positions with an incorrect suggestion | 20.52% | 20.22% |
| Words matched at least once | 10,725 | 10,773 |

The simulation saved 359 additional keystrokes and produced 226 fewer incorrect suggestions. Exact accuracy rose from 67.97% to 68.54% in French and from 67.78% to 68.35% in English. Even plausible alternatives count as errors. Each first exact match costs one acceptance keystroke per word. Unmatched words are excluded from the mean prefix length.

### Development examples

On 48 development targets, accuracy rose from 79.20% to 87.72%. Potential savings rose from 172 to 203 out of 353 keystrokes. The first exact suggestion appeared after 2.13 letters on average, down from 2.62. Incorrect suggestions fell from 57 to 35 over 365 positions. Both versions stayed silent in all 12 negative cases. Some rules were designed around these examples, so the set primarily supports regression testing.

### Response time

Five alternating runs on 2,040 distinct requests gave median round trips of 0.131 ms for 3.2 and 0.138 ms for 4.0, including local communication. The 95th percentile increased from 0.316 to 0.338 ms. System load affects these results. The benchmark excludes adaptive delays of 15, 30, or 60 ms and screen rendering.

## Reproducing the comparison

From a Git clone with both tags, place the reference archive under `.build/fra-eng.zip`. The [corpus credits](../extension/TATOEBA.txt) include the URL and SHA-256 digest. Newer archives may differ. Ordinary `./pack.sh` checks need no external corpus.

```sh
mkdir -p .build
base=$(mktemp -d .build/semantics.XXXXXX)
python3 tools/semantics.py --sample-only
for version in v3.2 v4.0; do
    mkdir "$base/$version"
    git archive "$version:extension" | tar -xf - -C "$base/$version"
    gjs -m tests/quality.js "$base/$version"
    gjs -m tests/quality.js "$base/$version" .build/semantic-sample.json
done
python3 tests/benchmark.py "$base/v3.2" "$base/v4.0" --runs 5
```

The split uses the first byte of the SHA-256 digest of each normalized clause. Values below 10 reserve a clause for evaluation. Another segment chooses a known target of at least four letters preceded by at least three words. Duplicate prefix and target pairs are removed. Extracted fragments stay in `.build/` and are excluded from distribution archives.

Run `python3 tools/semantics.py` without options to rebuild both association tables. See the [contributing guide](../CONTRIBUTING.md) for other scenarios.
