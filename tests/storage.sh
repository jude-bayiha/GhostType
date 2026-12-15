#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
dir=$(mktemp -d)
trap 'rm -rf -- "$dir"' EXIT
GT_STATE_TEST="$dir" XDG_STATE_HOME="$dir" timeout 35 gjs -m tests/storage.js
