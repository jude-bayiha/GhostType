# Contributing to GhostType

[Overview](README.md) · [User guide](docs/usage.md) · [Issues](https://github.com/jude-bayiha/GhostType/issues)

## Build the packages

Install Bash, GJS with GLibUnix and GioUnix, `glib-compile-schemas`, `timeout`, `zip`, and `unzip`. The development environment uses Fedora 45 and GNOME Shell 51. The repository includes all language data needed at runtime.

```sh
git clone https://github.com/jude-bayiha/GhostType.git
cd GhostType
./pack.sh
```

The script checks the schemas, runs prediction and communication tests, and builds two archives.

- `ghosttype@local.shell-extension.zip` is the installable extension. Run `gnome-extensions install ./ghosttype@local.shell-extension.zip` for a fresh installation. Add `--force` after `install` to replace an existing copy. Sign out and back in, then enable GhostType. Published releases use the filename `ghosttype.shell-extension.zip`.
- `GhostType-sources.zip` contains the source, documentation, and tests. Local backups and development logs stay in `.build/`.

## Language and commit conventions

Use English for commit messages, pull requests, issue descriptions, code comments, interface text, and documentation. Keep language samples, linguistic data, and quoted input in their original language. Preserve upstream attribution and license terms.

Keep microcommits focused on **one intent** so each can be reviewed independently. Include focused regression tests with the change they cover. Split unrelated edits even when they touch the same file. Avoid bundling broad formatting changes with features.

Follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) with a lowercase type and a concise imperative subject. A plural agreement change might involve these commits.

1. `feat: recognize plural nouns after determiners`
2. `test: cover ambiguous nouns in context`
3. `docs: show a plural agreement correction`

Check the staged changes with `git diff --cached` and `git diff --cached --check`. List the tests you ran in the pull request. Use synthetic examples without personal text or identifiers.

## Code map

| Component | Responsibility |
| --- | --- |
| [extension.js](extension/extension.js) | GNOME integration, previews, and acceptance |
| [guard.js](extension/guard.js) | Word boundaries, selection checks, and shortcuts |
| [engine.js](extension/engine.js), [french.js](extension/french.js), [diacritics.js](extension/diacritics.js) | Prefix indexes, contextual scoring, inflection, and spelling |
| [semantics.js](extension/semantics.js), [discourse.js](extension/discourse.js) | Word associations, uncommon constructions, and the previous sentence |
| [ranking.js](extension/ranking.js), [weights.js](extension/weights.js), [neural.js](extension/neural.js) | Shortlisting and reranking with offline-trained parameters |
| [syntax.js](extension/syntax.js), [inflections.js](extension/inflections.js) | French constructions and indexed inflection families |
| [sequence.js](extension/sequence.js) | Frequent multiword continuations |
| [generator.js](extension/generator.js), [scorer.wat](extension/scorer.wat) | Optional local generation and accelerated vocabulary scoring |
| [choices.js](extension/choices.js) | Per-app and context-specific feedback from acceptance and dismissal |
| [habits.js](extension/habits.js), [storage.js](extension/storage.js) | Per-app memory, prefix lookup, eviction, and optional storage |
| [client.js](extension/client.js), [worker.js](extension/worker.js) | Asynchronous communication with the local GJS worker |
| [feedback.js](extension/feedback.js) | Adaptive timing and session counters |
| [prefs.js](extension/prefs.js), [GSettings schema](extension/schemas/org.gnome.shell.extensions.ghosttype.gschema.xml) | Preferences and defaults |

Multiword predictions come from corpus transitions and built-in, custom, or learned phrases. Optional generation can fill remaining gaps. Ranking uses frequency, up to three context words for transitions, and grammatical rules. [Semantic associations](docs/semantics.md) cover the last eight words of the clause. Language detection examines up to five preceding words. The client discards stale responses.

## Check a change

Run `./pack.sh` for the full package checks or run individual tests from the repository root.

```sh
gjs -m tests/engine.js
gjs -m tests/accent.js
gjs -m tests/inflections.js
gjs -m tests/french-quality.js extension --strict
gjs -m tests/french-quality.js extension --strict --generate
gjs -m tests/generator.js
gjs -m tests/scorer.js
gjs -m tests/choices.js
gjs -m tests/semantics.js
gjs -m tests/ranking.js
gjs -m tests/neural.js
gjs -m tests/sequence.js
gjs -m tests/discourse.js
gjs -m tests/anticipation.js
gjs -m tests/habits.js
bash tests/storage.sh
gjs -m tests/feedback.js
gjs -m tests/quality.js
gjs -m tests/quality.js extension tests/messages.json
gjs -m tests/client.js
gjs -m tests/transport.js
```

For language changes, add a positive case to [the engine tests](tests/engine.js) and a nearby case where a different result or silence is correct. The [quality suite](tests/quality.js) has 48 targets and 12 silence cases. Read the [metric definitions](docs/usage.md#session-statistics-and-quality) before comparing results.

### GNOME interface

```sh
./tests/session.sh gtk4
./tests/session.sh gtk3
```

These scenarios launch GNOME Shell in isolated Wayland sessions with temporary home directories and private D-Bus sessions. They need Python 3, PyGObject, GTK, IBus, and GNOME Shell tools. They exercise a real input field, partial acceptance, Tab, Esc, timing, preferences, and sensitive fields. If virtual keys fail to insert text, the test uses the isolated desktop input method.

The optional `qt` scenario needs PySide6 in `.build/qt`. The `electron` scenario expects a demo executable at `.build/electron/gt-test` with [tests/electron.js](tests/electron.js) as its entry point. The `webkit` scenario returns 77 when the field does not expose text.

With the corresponding tags available, `bash tests/reload.sh 60` checks migration from 6.0, including restarting the worker through the old client. `GT_OPT_OUT=yes bash tests/reload.sh 32` starts from 3.2 with learning explicitly disabled. Earlier scenarios require local development archives.

### Performance

Run `gjs -m tests/benchmark.js extension` for a single version. To compare the working tree with the last commit, run the commands below from a Git clone. The Python script alternates execution order and reports microseconds. Parity should hold when predictions are expected to stay unchanged.

```sh
mkdir -p .build
base=$(mktemp -d .build/reference.XXXXXX)
git archive HEAD extension | tar -x -C "$base"
gjs -m tests/parity.js "$base/extension"
python3 tests/benchmark.py "$base/extension" extension --runs 7 --output .build/benchmarks.json
```

Use `--generate` to enable both optional features on supported engines. Results separate startup, first response, empty round trips and predictions on 510 or 2,040 inputs. They exclude preview delays and rendering. [Historical benchmarks](BENCHMARKS.md) cover versions before the first GitHub release.

## Rebuild language data

This step is optional. Generators rewrite extension tables and attribution files. Check sources, licenses, and checksums before updating data.

| Generator | Input |
| --- | --- |
| [tools/lexicon.py](tools/lexicon.py) | Python and wordfreq 3.1.1. Run `uv run --python 3.12 --with wordfreq==3.1.1 tools/lexicon.py`. |
| [tools/context.py](tools/context.py) | [ManyThings corpus](https://www.manythings.org/anki/fra-eng.zip) at `.build/fra-eng.zip` |
| [tools/semantics.py](tools/semantics.py) | The same archive matching the SHA-256 in [TATOEBA.txt](extension/TATOEBA.txt) |
| [tools/morphology.py](tools/morphology.py), [tools/inflections.py](tools/inflections.py) | [Grammalecte 7.7 lexicon](https://www.grammalecte.net/dic/lexique-grammalecte-fr-v7.7.zip) at `.build/lexique.zip` |
| [tools/neural.py](tools/neural.py) | The same ManyThings archive, Python 3, and NumPy |
| [tools/generator.py](tools/generator.py), [tools/generation_sample.py](tools/generation_sample.py) | The same archive, Python 3.13 and NumPy 2.5.5 for local generation and split evaluation |
| [tools/train.py](tools/train.py), [tools/candidates.js](tools/candidates.js) | The same archive, GJS, and Python 3. Run `python3 tools/train.py --check` to compare weights without overwriting them. |

Run `python3 tools/inflections.py --check` to verify the indexed French paradigms against the credited source archive. The generated file shares suffix lists across stems. Its two nominal singular and two plural slots cover both genders. A verb has one infinitive, four participle slots, and six persons each for the present, imperfect, future, conditional, present subjunctive, and simple past. Missing forms stay empty.

Start with the lexicons. Run the Python scripts from the repository root, generating context tables before associations. Once all tables are ready, run `python3 tools/neural.py` followed by `python3 tools/train.py`. Keep working corpora in the ignored `.build/` directory. Corpora change independently of the code. Review the [licenses and credits](README.md#licenses) when changing sources.

### Diagnose suggestions

Run `gjs -m tools/diagnose.js extension tests/messages.json` or supply `.build/semantic-sample.json`. Each position belongs to one category.

| Category | Meaning |
| --- | --- |
| `exact` | The entire completion matches the target. |
| `missing` | The target is absent from the language lexicon. |
| `ranking` | The target made the top five but lost to another word. |
| `filtered` | The target was filtered out or no suggestion was made. |
| `other` | A correction or another higher-priority response took precedence. |

The large Tatoeba set contains only known targets, so it cannot measure coverage on unrestricted text.

### Neural networks introduced in 5.0

The two networks in `extension/network.json` use four preceding words, 16 values per word, and 32 hidden units with tanh activation. Each language has its own vocabulary. Training uses other targets in the batch as negative examples. Scores measure contextual association and are not calibrated probabilities. Matrices use 8-bit quantization and are decoded on load. The networks compare only eligible shortlisted words in their vocabulary.

To rebuild the file, use the credited archive in `.build/fra-eng.zip` and an isolated Python environment with NumPy (tested with 2.5.5 on x86-64). Run `python3 tools/neural.py`. The `--check` option compares bytes without writing the file and assumes an identical computing environment. Typing in GNOME requires neither Python nor NumPy.

### French regression tests

`syntax.js` identifies a local construction. `inflections.js` searches one folded prefix bucket in the shared suffix table and checks compatible person, tense, gender and number. It can also generate a missing completion outside the base frequency list. The spelling fallback must respect a validated inflection.

```sh
gjs -m tests/french-quality.js extension .build/semantic-sample.json --verbose
gjs -m tests/inflection-quality.js extension
```

The first test scores the final text including replacements. The corpus variants remove accents from the last word, optionally drop two final letters, and check for unwanted replacements on the original text. The second test generates controlled changes from a deterministic sample of the same lexicon used by the engine. Use it for coverage, not an estimate of acceptance in real conversations.


### Rebuild optional generation

The release contains both trained models. Installing GhostType or using `./pack.sh` needs no Python packages or WebAssembly compiler. To reproduce the model from the credited ManyThings archive, run the following in an isolated Python 3.13 environment with NumPy 2.5.5. Training uses a single OpenBLAS thread. Other numerical libraries may change rounding.

```sh
python3 tools/generator.py --check
python3 tools/generation_sample.py --development
gjs -m tests/generation-quality.js extension .build/generation-dev.json --prefix=1
```

Use the development split to select thresholds. Reserve the [final split](docs/7.0.md#optional-generator) for evaluation. Running the trainer without `--check` overwrites `extension/generator.json`.

The optional SIMD scorer multiplies a fixed matrix of public weights by the current hidden vector. The module has no imports and uses seven fixed memory pages per language. Unsupported systems use scalar JavaScript. To rebuild with WABT (tested with 1.0.41), run the same check as CI.

```sh
mkdir -p .build
wat2wasm extension/scorer.wat -o .build/scorer.wasm
cmp .build/scorer.wasm extension/scorer.wasm
gjs -m tests/scorer.js
```
