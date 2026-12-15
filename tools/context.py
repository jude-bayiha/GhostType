"""Compile des fréquences de mots consécutifs. Exécuter depuis GhostType."""
import collections, re, zipfile, pathlib, json, unicodedata, hashlib
from pathlib import Path
src=Path('.build/fra-eng.zip')
root=Path('extension')
credit=set()
word=re.compile(r"[a-zà-öø-ÿœæ]+(?:['-][a-zà-öø-ÿœæ]+)*")
excluded=set('tom mary john boston chicago alice france anglais london peter professeur japon américain australie paris ken jim new-york mike jackson boston usa japanese french american australia england canada kill dead suicide gun blood sex killed hate idiot drunk stupid die tuer mort morte mourir déteste idiot stupide idiot idiot tuer tué mourir suicide fusil sexe saoul tue'.split())
with zipfile.ZipFile(src) as z:
    data=z.read('fra.txt').decode('utf8').splitlines()
print(len(data),'paires')
for col, lang in enumerate(['en','fr']):
    lex=set((root/(lang+'.txt')).read_text().strip().splitlines()) - excluded
    counts=collections.Counter()
    seen=set()
    for row in data:
        fields=row.split('\t')
        if len(fields)<3:continue
        credit.update(re.findall(r'#\d+ \(([^)]+)\)', fields[2]))
        sentence=unicodedata.normalize('NFC',fields[col].lower()).replace('’',"'")
        if sentence in seen: continue
        seen.add(sentence)
        for part in re.split(r"[^ a-zà-öø-ÿœæ'-]",sentence):
            prev=[]
            for w in word.findall(part):
                if w not in lex:
                    prev=[]
                    continue
                for n in range(1,len(prev)+1):
                    counts[(' '.join(prev[-n:]),w)]+=1
                prev=(prev+[w])[-3:]
    entries=collections.defaultdict(list)
    for (ctx,w),n in counts.items():
        if n>=3: entries[ctx].append([w,n])
    table={}
    for ctx,pairs in entries.items():
        pairs.sort(key=lambda x:(-x[1],x[0]))
        if pairs[0][1]>=4:
            table[ctx]=pairs[:(64 if ' ' not in ctx else 15)]
    print(lang,len(seen),len(table),sum(map(len,table.values())))
    (root/(lang+'-context.json')).write_text(json.dumps(table,ensure_ascii=False,separators=(',',':')))
(root/'TATOEBA.txt').write_text('Fréquences, associations et coefficients de classement de GhostType (*-context.json, *-semantic.json, weights.js et network.json), calculés sur les paires français-anglais de Tatoeba, sélection de ManyThings.org du 13 février 2026. Aucune phrase brute incluse dans ces tables.\nhttps://www.manythings.org/anki/fra-eng.zip\nhttps://tatoeba.org/\nCC BY 2.0 France — https://creativecommons.org/licenses/by/2.0/fr/\nSources et attribution : www.manythings.org/anki et tatoeba.org.\nSHA-256 : '+hashlib.sha256(src.read_bytes()).hexdigest()+'\nContributeurs mentionnés dans la sélection :\n'+', '.join(sorted(credit))+'\n')
