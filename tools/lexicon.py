"""uv run --python 3.12 --with wordfreq==3.1.1 tools/lexicon.py"""
from pathlib import Path
import re
import wordfreq
import importlib.metadata as meta

root = Path(__file__).resolve().parents[1] / "extension"
for lang in ['fr', 'en']:
    words = [w for w in wordfreq.top_n_list(lang, 65000)
             if re.fullmatch("[a-zà-öø-ÿœæ'’-]{1,30}",w) and w[0].isalpha() and w[-1].isalpha()][:40000]
    assert len(words)==40000
    (root / (lang+'.txt')).write_text('\n'.join(words)+'\n',encoding='utf8')
note = meta.metadata('wordfreq').get_payload()
assert '## License' in note
(root/'SOURCES.txt').write_text('The fr.txt and en.txt lexicons come from wordfreq 3.1.1 (Robyn Speer and contributors), https://github.com/rspeer/wordfreq. Each contains 40,000 filtered entries in frequency order. The data is licensed under CC BY-SA 4.0.\n\n'+note[note.index('## License'):].rstrip()+'\n',encoding='utf8')
