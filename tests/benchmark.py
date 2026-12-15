"""Compare two extension directories, alternating their order on each run."""
import argparse
import json
import statistics
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('before', type=Path, nargs='?', default=Path('.build/v3'))
parser.add_argument('after', type=Path, nargs='?', default=Path('extension'))
parser.add_argument('--runs', type=int, default=5)
parser.add_argument('--output', type=Path)
args = parser.parse_args()
if args.runs < 1:
    parser.error('At least one run is required')
groups = {'before': [], 'after': []}
versions = [('before', args.before), ('after', args.after)]
for iteration in range(args.runs):
    for name, path in versions:
        data = subprocess.check_output(['gjs', '-m', 'tests/benchmark.js', path], timeout=45)
        groups[name].append(json.loads(data))
    versions.reverse()
if args.output:
    args.output.write_text(json.dumps(groups, indent=2) + '\n')
print(f'Medians over {args.runs} runs in µs. P50 and P95 for all metrics except startup.')
for test in groups['before'][0]:
    old, new = ([statistics.median(col) for col in zip(*(run[test] for run in runs))]
                for runs in groups.values())
    print(f'{test:14s} {str(old):18s} → {str(new):18s}  ×{old[0]/new[0]:.2f}')
