import {compatible,plainForm} from './diacritics.js';

// The slot order is shared with tools/inflections.py. A null cell means the
// form does not exist. An empty suffix is a valid form.
const present=6, subjunctive=30;
const stop=/^(?:alors|sauf|seul|mille|autre|avec|bien|bonsoir|car|ce|cela|comme|comment|contre|dans|de|déjà|demain|des|donc|du|elle|elles|en|encore|entre|est-ce|et|eux|ici|il|ils|je|jamais|jour|jusque|la|là|le|les|leur|leurs|lui|ma|mais|mal|me|mes|même|mieux|moi|moins|mon|ne|ni|non|nos|notre|nous|on|ou|où|par|pas|peu|plus|pour|pourquoi|puis|quand|que|qui|quoi|rien|sa|sans|se|ses|si|son|sous|souvent|sur|ta|te|tes|toi|ton|tous|tout|toujours|trop|très|tu|un|une|vers|vos|votre|vous)$/u;
const ambiguous=/^(?:faire|laisser|coûter|valoir|peser|durer|falloir|devoir|vouloir|pouvoir)$/u;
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
        if (slot>=present && slot<36 && !lemma.endsWith('er')) return null;
        if (frame.direct && !ambiguous.test(lemma))
            return agree(row,2,frame.direct,slot>=2 && slot<=5 ? slot:2);
        if (frame.object && slot>=2 && slot<=5) return row[slot];
        return row[2];
    }
    if (mode==='predicate' || (mode==='description' && slot>=2 && slot<=5)) {
        if (slot===1 && !movement.test(lemma)) return null;
        if (slot>=present && !lemma.endsWith('er')) return null;
        return agree(row,2,frame,slot>=2 && slot<=5 ? slot:2);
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
    matching(plain,visit,partial=false) {
        const {entries,buckets,patterns}=this.data;
        const k=plain.slice(0,this.data.width??3);
        if (!Object.hasOwn(buckets,k)) return;
        for (const id of buckets[k]) {
            const [stem,pattern,frequency]=entries[id];
            const base=this.stems[id]??=plainForm(stem);
            if (!plain.startsWith(base) && (!partial || !base.startsWith(plain))) continue;
            if (visit(stem,patterns[pattern],this.folded[pattern],frequency,plain.slice(base.length))) return;
        }
    }

    // Generate only the slots licensed by this construction. The frequency
    // lexicon need not contain "finissons" for the family "finir" to be useful.
    complete(word,f,ranks,rival,form) {
        if (!f || word.length<4 || f.mode==='nominal' || rival?.strong || rival?.n>=2) return null;
        if (f.mode==='description' && !f.person) return null;
        const tags=rival?.french ? form(rival.word) : '';
        const finiteMode=f.mode==='finite'||f.mode==='description';
        if (finiteMode && (tags.includes(String(f.person)) && !f.subjunctive ||
            tags.includes('R') && (rival.n || f.mode!=='finite'))) return null;
        if (f.mode==='description' && tags.includes('A') && !tags.includes('N')) return null;
        if (f.mode==='infinitive' && tags.includes('I')) return null;
        if (f.mode==='past' && !f.direct && (tags.includes('P') || tags.includes('R') || f.object)) return null;
        if (f.mode==='predicate') {
            if ((!f.number && !f.gender) || tags.includes('R')) return null;
            if ((tags.includes('A') || tags.includes('P')) && (!f.gender || tags.includes(f.gender)) &&
                (!f.number || tags.includes(f.number))) return null;
        }
        const plain=plainForm(word);
        let best,high=-Infinity,second=-Infinity;
        const consider=(stem,row,frequency,i,bonus)=>{
            const suffix=row[i];
            if (suffix==null) return;
            const next=stem+suffix;
            if (next.length<=word.length || !plainForm(next).startsWith(plain) || !compatible(word,next)) return;
            const rank=ranks.get(next);
            const score=(rank ? 9-Math.log10(rank)*1.65 : Math.max(0,frequency-5)*0.6)+bonus;
            if (score>high) {
                if (best!==next) second=high;
                high=score;
                best=next;
            } else if (next!==best && score>second) second=score;
        };
        this.matching(plain,(stem,row,folded,freq)=>{
            const kind=row[0];
            if (kind==='n') return;
            if (kind==='a' && f.mode==='description' && word.length>=5) {
                consider(stem,row,freq,1+(f.number==='p'?2:0)+(f.gender==='f'?1:0),4);
                return;
            }
            if (kind==='a' && f.mode!=='predicate') return;
            if (finiteMode) {
                if (f.subjunctive) consider(stem,row,freq,subjunctive+f.person-1,4);
                else for (let offset=0;offset<24;offset+=6)
                    consider(stem,row,freq,present+offset+f.person-1,offset===0?3:1);
            } else if (f.direct) {
                if (!ambiguous.test(stem+row[1]))
                    consider(stem,row,freq,2+(f.direct.number==='p'?2:0)+(f.direct.gender==='f'?1:0),3);
            } else if (f.mode==='predicate') {
                const base=(kind==='v' ? 2 : 1)+(f.number==='p'?2:0);
                consider(stem,row,freq,base+(f.gender==='f'?1:0),2);
            } else consider(stem,row,freq,f.mode==='infinitive'?1:2,3);
        },true);
        if (!best || (rival && high<2.5 && rival.syntax>=0) ||
            (rival?.n && rival.syntax>=2 && !f.subjunctive) ||
            (f.mode==='description' && !tags.includes('V') && rival?.frequency>=3)) return null;
        return {word:best,confidence:high-second>=1 && high>=3?'normal':'low'};
    }

    repair(word,f,tags) {
        if (!f || word.length<2 || stop.test(word)) return null;
        if (tags.includes('R') && !(f.mode==='predicate' && tags.includes('A') &&
            /^(?:forte?|fin|juste|haut|grave|pareil|dur|net)$/u.test(word))) return null;
        if (f.mode==='finite' && !f.subjunctive && tags.includes(String(f.person))) return null;
        if (f.mode==='infinitive' && tags.includes('I')) return null;
        if (word.length===2 && !f.direct && f.mode!=='finite' && f.mode!=='predicate') return null;
        if (f.mode==='nominal' && (word.length<3 || (word.length===3 && f.number!=='p') || (f.prenominal && word.length<=4))) return null;
        if (f.mode==='description' && !f.person && !tags.includes('A')) return null;
        if (f.mode==='infinitive' && tags.includes('N') && !tags.includes('P')) return null;
        // Bare nouns in common avoir constructions are not participles.
        if (f.mode==='past' && /^(?:envie|confiance|raison|tort|peur|faim|soif|chaud|froid|honte|besoin|hâte|lieu|mal|recours|chance|horreur|accès|rapport|affaire|charge)$/u.test(word))
            return null;
        if (f.mode==='past' && tags.includes('N') && !tags.includes('P') && !tags.includes('I') &&
            !tags.includes('V') && !word.endsWith('e')) return null;
        if (f.mode==='predicate' && tags.includes('N') && !tags.includes('V') && !tags.includes('I') && !tags.includes('A') && !tags.includes('P')) return null;
        if (f.mode==='past' && !/[éeisrutxyz]$/u.test(word)) return null;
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
                const past=kind==='v' && (f.mode==='predicate' || f.mode==='past') && slot>=2 && slot<=5;
                if (!literal && (!compatible(word,source) || (!past && tags && tags!=='-' && !tags.includes('V')))) continue;
                if (!literal && (word.length<4 || freq<5 || f.mode==='nominal' && word.endsWith('s'))) continue;
                if (kind==='v' && f.mode==='description' && slot===1) continue;
                if (kind==='v' && f.mode==='predicate' && slot>=present && (tags.includes('A') || !/es?$/u.test(word))) continue;
                if (kind==='v' && f.mode==='finite' && slot===1 && ![1,3,5].includes(f.person)) continue;
                const target=inflect(f,kind,row,slot,lemma);
                if (target===undefined || target===null) continue;
                const proposal=stem+target;
                if (!literal && (f.mode==='nominal' || f.mode==='description') && (proposal===source || word.length<5)) continue;
                if (kind==='n' && f.mode==='nominal' && !tags.includes('A') && (slot-1)%2===0 &&
                    f.gender==='f' && f.number==='s') continue;
                // A verb invariable with avoir can share its stem with an
                // adjective inflected after être ("elles sont demeurées").
                if (past && f.mode==='predicate' && tags.includes('A') && row[2]===row[5]) continue;
                if (proposal===word) {
                    best=word;
                    return true;
                }
                // Protect a frequent noun from a competing, unrelated verb
                // and avoid interpreting a grammatical prefix as an infinitive.
                if (kind==='v' && f.mode==='finite' && slot===1 && tags.includes('N')) continue;
                if (kind==='v' && f.mode==='description' && tags.includes('A') && slot>=present) continue;
                const nominal=kind==='n' && f.mode==='nominal';
                const score=freq+(f.passive && past ? 11 : 0)+(literal ? 8 : 0)+(nominal || kind==='a' ? 1 : 0)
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
