#!/bin/bash
set -eu
cd "$(dirname "$0")"
glib-compile-schemas --strict --dry-run extension/schemas
gjs -m tests/engine.js
gjs -m tests/accent.js
gjs -m tests/french-quality.js extension --strict
gjs -m tests/inflections.js
gjs -m tests/semantics.js
gjs -m tests/ranking.js
gjs -m tests/neural.js
gjs -m tests/generator.js
gjs -m tests/scorer.js
gjs -m tests/french-quality.js extension --generate --strict
gjs -m tests/sequence.js
gjs -m tests/discourse.js
gjs -m tests/anticipation.js
gjs -m tests/habits.js
gjs -m tests/choices.js
bash tests/storage.sh
gjs -m tests/feedback.js
gjs -m tests/quality.js
gjs -m tests/quality.js extension tests/messages.json
timeout 15 gjs -m tests/client.js
timeout 15 gjs -m tests/transport.js
out="$PWD/ghosttype@local.shell-extension.zip"
temp=$(mktemp -d)
trap 'rm -rf -- "$temp"' EXIT
(cd extension && zip -Xq "$temp/extension.zip" *.js *.json *.txt *.wasm *.wat schemas/*.xml)
zip -Xq "$temp/extension.zip" LICENSE
unzip -tq "$temp/extension.zip"
# Package sources without local backups, logs, or settings.
zip -Xq "$temp/sources.zip" .gitignore LICENSE README.md CONTRIBUTING.md BENCHMARKS.md pack.sh \
    docs/*.md docs/ghosttype.png .github/workflows/*.yml .github/ISSUE_TEMPLATE/*.md .github/PULL_REQUEST_TEMPLATE.md \
    extension/*.{js,json,txt,wat,wasm} extension/schemas/*.xml \
    tools/*.{py,js} tests/*.{js,sh,py,json} tests/pipe/*.js
unzip -tq "$temp/sources.zip"
mv "$temp/sources.zip" "$PWD/GhostType-sources.zip"
mv "$temp/extension.zip" "$out"
