"""uv run --python 3.12 --with wordfreq==3.1.1 tools/lexique.py"""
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
(root/'SOURCES.txt').write_text('Lexiques fr.txt et en.txt issus de wordfreq 3.1.1 (Robyn Speer et contributeurs), https://github.com/rspeer/wordfreq. Sélection de 40 000 entrées par langue, filtrées et classées par fréquence. Données sous licence CC BY-SA 4.0.\n\n'+note[note.index('## License'):].rstrip()+'\n',encoding='utf8')
