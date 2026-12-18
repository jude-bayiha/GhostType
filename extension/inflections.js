import {compatible,plainForm} from './diacritics.js';

// The slot order is shared with tools/inflections.py. A null cell means the
// form does not exist. An empty suffix is a valid form.
const present=6, subjunctive=30;
const stop=/^(?:alors|sauf|seul|mille|autre|avec|bien|bonsoir|car|ce|cela|comme|comment|contre|dans|de|déjà|demain|des|donc|du|elle|elles|en|encore|entre|est-ce|et|eux|ici|il|ils|je|jamais|jour|jusque|la|là|le|les|leur|leurs|lui|ma|mais|mal|me|mes|même|mieux|moi|moins|mon|ne|ni|non|nos|notre|nous|on|ou|où|par|pas|peu|plus|pour|pourquoi|puis|quand|que|qui|quoi|rien|sa|sans|se|ses|si|son|sous|souvent|sur|ta|te|tes|toi|ton|tous|tout|toujours|trop|très|tu|un|une|vers|vos|votre|vous)$/u;
const movement=/^(?:aller|venir|partir|arriver|sortir|entrer|rester|monter|descendre|tomber|naître|mourir|passer|rentrer|retourner|revenir|devenir|paraître|intervenir|parvenir|repartir)$/u;

function agree(row,offset,f,source) {
    const index=source-offset;
    const plural=f.number ? f.number==='p' : index>=2;
    const female=f.gender ? f.gender==='f' : index%2===1;
    const base=offset+Number(plural)*2;
    return row[base+Number(female)] ?? row[base+Number(!female)];
}

function finite(row,slot,person,subj) {
    const base=subj ? subjunctive : present+6*Math.floor((slot-present)/6);
    // The common affirmative first person differs from the inversion "puis-je".
    if (base===present && person===1 && row[1]==='ouvoir') return 'eux';
    return row[base+person-1];
}

function inflect(frame,kind,row,slot,lemma) {
    const {mode,person,subjunctive:subj}=frame;
    if (mode==='nominal')
        return kind==='v' ? null : agree(row,1,frame,slot);
    if (kind==='n') return null;
    if (kind==='a') return mode==='description'||mode==='predicate' ? agree(row,1,frame,slot) : null;
    if (mode==='past') {
        if (frame.object && slot!==1) return slot>=2 && slot<=5 ? row[slot] : null;
        if (slot>=present && slot<36 && !lemma.endsWith('er'))
            return null;
        return row[2];
    }
    if (mode==='predicate' || (mode==='description' && slot>=2 && slot<=5)) {
        if (slot===1 && !movement.test(lemma)) return null;
        if (slot>=present && !lemma.endsWith('er')) return null;
        return agree(row,2,frame,Math.max(2,Math.min(slot,5)));
    }
    if (mode==='infinitive')
        return slot<6 || lemma.endsWith('er') ? row[1] : null;
    if (!person) return null;
    if (slot>=present) return finite(row,slot,person,subj);
    if (slot===1 && mode==='finite' && lemma.endsWith('er'))
        return finite(row,present,person,subj);
    return null;
}

export class Inflections {
    constructor(data) {
        this.data=data;
        this.folded=data.patterns.map(row=>row.map(s=>s===null ? null:plainForm(s)));
        this.stems=[];
    }

    // Search one compact shard. Do not retain user tokens in an LRU or expand
    // hundreds of thousands of inflected forms in the GNOME process.
    matching(plain,visit) {
        const {entries,buckets,patterns}=this.data;
        const k=plain.slice(0,3);
        if (!Object.hasOwn(buckets,k)) return;
        for (const id of buckets[k]) {
            const [stem,pattern,frequency]=entries[id];
            const base=this.stems[id]??=plainForm(stem);
            if (!plain.startsWith(base)) continue;
            if (visit(stem,patterns[pattern],this.folded[pattern],frequency,plain.slice(base.length))) return;
        }
    }

    repair(word,f,tags) {
        if (!f || word.length<2 || stop.test(word) || tags.includes('R')) return null;
        if (f.mode==='finite' && !f.subjunctive && tags.includes(String(f.person))) return null;
        if (f.mode==='infinitive' && tags.includes('I')) return null;
        if (word.length===2 && f.mode!=='finite') return null;
        if (f.mode==='nominal' && (word.length<4 || (f.prenominal && word.length<=4))) return null;
        if (f.mode==='description' && !f.person && !tags.includes('A')) return null;
        if (f.mode==='infinitive' && tags.includes('N') && !tags.includes('P')) return null;
        if (f.mode==='past' && tags.includes('N') && !tags.includes('P') && !tags.includes('I')) return null;
        if (f.mode==='predicate' && tags.includes('N') && !tags.includes('I') && !tags.includes('A') && !tags.includes('P')) return null;
        if ((f.mode==='past'||f.mode==='predicate') && !/[éeisrutxyz]$/u.test(word)) {
            if (f.mode==='past' || !tags.includes('A')) return null;
        }
        if (f.mode==='description' && tags.includes('N') && !tags.includes('A') &&
            (tags.includes('p') || word.length<=3 || tags.endsWith('m') || !tags.includes('V'))) return null;
        const plain=plainForm(word);
        let best, high=-Infinity;
        this.matching(plain,(stem,row,folded,freq,rest)=>{
            const kind=row[0];
            if (kind==='n' && f.mode!=='nominal') return false;
            if (f.mode==='nominal' && kind==='v') return false;
            if (f.mode==='finite' && kind!=='v') return false;
            const lemma=stem+row[1];
            for (let slot=folded.indexOf(rest,1);slot>0;slot=folded.indexOf(rest,slot+1)) {
                const source=stem+row[slot];
                const literal=word===source;
                if (!literal && (!compatible(word,source) || (tags && tags!=='-' && !tags.includes('V')))) continue;
                if (!literal && (word.length<4 || freq<5 || f.mode==='nominal' && word.endsWith('s'))) continue;
                if (kind==='v' && f.mode==='description' && slot===1) continue;
                if (kind==='v' && f.mode==='predicate' && slot>=present && (tags.includes('A') || !/e$/u.test(word))) continue;
                if (kind==='v' && f.mode==='finite' && slot===1 && ![1,3,5].includes(f.person)) continue;
                const target=inflect(f,kind,row,slot,lemma);
                if (target===undefined || target===null) continue;
                const proposal=stem+target;
                if (!literal && (f.mode==='nominal' || f.mode==='description') && (proposal===source || word.length<5)) continue;
                if (kind==='n' && f.mode==='nominal' && !tags.includes('A') && (slot-1)%2===0 &&
                    f.gender==='f' && f.number==='s') continue;
                if (proposal===word) {
                    best=null;
                    return true;
                }
                // Protect a frequent noun from a competing, unrelated verb
                // and avoid interpreting a grammatical prefix as an infinitive.
                if (kind==='v' && f.mode==='finite' && slot===1 && tags.includes('N')) continue;
                if (kind==='v' && f.mode==='description' && tags.includes('A') && slot>=present) continue;
                const nominal=kind==='n' && f.mode==='nominal';
                const score=freq+(literal ? 8 : 0)+(nominal || kind==='a' ? 1 : 0)
                    +(source===proposal ? 4 : 0)-(slot>=30 ? 0.5 : 0);
                if (score>high) {
                    high=score;
                    best=proposal;
                }
            }
            return false;
        });
        return best??null;
    }
}
