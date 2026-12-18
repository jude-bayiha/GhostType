"""Prepare fresh evaluation clauses without writing any private field text."""
from argparse import ArgumentParser
import json

from generator import ROOT, TEST, DEV, corpus, split


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--development', action='store_true', help='Use the checkpoint selection split')
    args = parser.parse_args()
    path = ROOT / '.build' / ('generation-dev.json' if args.development else 'generation-test.json')
    lines = corpus()
    sample = {}
    for col, lang in [(1, 'fr'), (0, 'en')]:
        sample[lang] = [tokens for code, tokens in split(lines, col)
                        if (TEST <= code < DEV if args.development else code < TEST)]
        print(lang, len(sample[lang]), 'clauses')
    path.write_text(json.dumps(sample, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')


if __name__ == '__main__':
    main()
