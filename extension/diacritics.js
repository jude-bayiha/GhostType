// Preserve real homographs unless the surrounding words disambiguate them.
const beforeA=/^(?:vais|vas|va|allons|allez|vont|suis|es|est|sommes|êtes|sont|été|aller|allé[es]*|arriv(?:e|er|é[es]*)|retourne|pense|penser|reste|rester|partir|jusqu|grâce|face|quant|accès|apprendre|appris|commence|commencer|réussir|prêt[e]?s?|disponible|jouer|parler|travailler|travaille|travaillez|écrire|demande|répondre|aider|rendez-vous|rentr(?:e|er|é[es]*)|habite|participe|merci|bienvenue|adresse|réponds|destiné[es]*|situé[es]*|tendance|réussi|invite|suite|passe|penses)$/u;

const locative=/^(?:suis|es|est|sommes|[êe]tes|sont|[ée]tais|[ée]tait|[ée]tions|[ée]tiez|[ée]taient|serai|seras|sera|serons|serez|seront)$/u;
const link=/^(?:rends?|rendons|rendez|rendent|int[ée]ress(?:e|es|ons|ez|ent)|habitu(?:e|es|ons|ez|ent)|habit(?:es|ons|ez|ent)|particip(?:es|ons|ez|ent)|apprend(?:s|re)?|appren(?:ons|ez|nent))$/u;

export function accentWord(word,ctx,elision,frame) {
    if (elision) return null;
    const last=ctx.at(-1)??'';
    if (word==='a') {
        const previous=ctx.at(-2);
        const verb=last.replace(/^[jmnltcs]'/u,'');
        if (last==='mal' && previous==='du') return 'à';
        if ((last.startsWith("l'") || /^(?:le|la|une?|cette|cet|sa|ma|ta|mon|ton|son|notre|votre|leur)$/u.test(previous)) &&
            /^(?:demande|adresse|face|suite|passe|tendance|accès|grâce|rendez-vous)$/u.test(verb)) return null;
        if (!last || beforeA.test(verb) || locative.test(verb) || link.test(verb)) return 'à';
        if (/^(?:d[ée]j[àa]|encore|souvent|toujours)$/u.test(last) && locative.test(previous)) return 'à';
    }
    if (word==='ca' && (!last || /^(?:comment|que|pour|si|de|tout|comme|mais|et|avec|sans|faire|veux|aime|est)$/u.test(last))) return 'ça';
    if (word==='ou' && (!last || /^(?:là|endroit|moment|jour|fois|cas|ville|pays|sais|sait|savez|savons|sav(ent|ais)|ignor[es]|demande|dire|vois|voit|lieu|partout|importe|savoir)$/u.test(last))) return 'où';
    if (word==='la' && (locative.test(last) || /^(?:ici|juste|reste|restez|encore|toujours)$/u.test(last))) return 'là';
    if (word==='du' && /^(?:j'ai|as|a|avons|avez|ont|avait|avais|avaient)$/u.test(last)) return 'dû';
    if (/^sure?s?$/u.test(word) && frame?.mode==='predicate') {
        const female=frame.gender ? frame.gender==='f' : word.includes('e');
        const plural=frame.number ? frame.number==='p' : word.endsWith('s');
        return 'sûr'+(female?'e':'')+(plural?'s':'');
    }
    if (word==='sur' && /^(?:suis|es|pas|certain|absolument)$/u.test(last)) return 'sûr';
    if (word==='foret' && /^(?:la|une|cette|ma|sa|notre)$/u.test(last)) return 'forêt';
    if (word==='cote' && /^(?:à|du|au|un|quel|ce|mon|son|notre|votre)$/u.test(last)) return 'côté';
    return null;
}

export function plainForm(word) {
    if (!/[^\x00-\x7f]/u.test(word)) return word;
    return word.normalize('NFD').replace(/\p{M}/gu,'').replaceAll('œ','oe').replaceAll('æ','ae');
}

// Never remove a diacritic the writer supplied, including in partially accented input.
export function compatible(prefix,word) {
    if (!/[^\x00-\x7f]/u.test(prefix)) return true;
    const expanded=prefix.replaceAll('œ','oe').replaceAll('æ','ae');
    const candidate=word.replaceAll('œ','oe').replaceAll('æ','ae');
    for (let i=0;i<expanded.length;i++)
        if (expanded.charCodeAt(i)>127 && expanded[i]!==candidate[i]) return false;
    return true;
}

// Index only public corpus entries. User input is never a cache key.
const counts=new WeakMap();
export function occurrences(list,word) {
    if (!Array.isArray(list)) return 0;
    if (list.length<24) {
        for (let i=0;i<list.length;i++)
            if (list[i][0]===word) return list[i][1];
        return 0;
    }
    let index=counts.get(list);
    if (!index) counts.set(list,index=new Map(list));
    return index.get(word)??0;
}

// Score an accent candidate against the same local construction as the
// inflector. A shorter homograph should not automatically beat a noun after
// a determiner or a plural adjective after a plural subject.
function fit(frame,tags) {
    if (!frame || !tags) return 0;
    const {mode,person}=frame;
    if (mode==='infinitive') return tags.includes('I') ? 3 : -1;
    if (mode==='finite') return tags.includes(String(person)) ? 2 : 0;
    if (mode==='past') return tags.includes('P') ? 2 : 0;
    const nominal=mode==='nominal';
    if (nominal && !tags.includes('N')) return 0;
    if (!nominal && !tags.includes('A') && !tags.includes('P')) return 0;
    const {gender,number}=frame;
    if (gender && !tags.includes(gender) && (tags.includes('m') || tags.includes('f'))) return -3;
    if (number && !tags.includes(number) && (tags.includes('s') || tags.includes('p'))) return -3;
    return nominal ? 1.25 : 2.5;
}

export class Accents {
    constructor() {
        this.index=new Map();
        this.narrow=new Map();
    }

    add(entry) {
        if (entry.word===entry.plain || entry.plain.length<3) return;
        const k=entry.plain.slice(0,3);
        if (!this.index.has(k)) this.index.set(k,[]);
        this.index.get(k).push(entry);
    }

    group(plain) {
        const key=plain.slice(0,3);
        let bucket=this.index.get(key);
        if (!bucket) return null;
        if (plain.length>=4 && bucket.length>=32) {
            let group=this.narrow.get(key);
            if (!group) {
                this.narrow.set(key,group=new Map());
                for (const entry of bucket) {
                    const fourth=entry.plain[3];
                    if (!group.has(fourth)) group.set(fourth,[]);
                    group.get(fourth).push(entry);
                }
            }
            bucket=group.get(plain[3]);
            if (!bucket) return null;
        }
        return bucket;
    }

    // Resolve an unaccented antecedent for agreement only. Never rewrite it.
    nounFeatures(word) {
        if (!word || word.length<3) return '';
        const plain=plainForm(word);
        let tags='';
        for (const entry of this.group(plain)??[]) {
            if (entry.plain!==plain || !entry.form.includes('N') || !compatible(word,entry.word)) continue;
            if (tags && tags!==entry.form) return '';
            tags=entry.form;
        }
        return tags;
    }

    find(prefix,plain,grammar,contexts,stems,completeOnly,frame) {
        let best;
        for (const entry of this.group(plain)??[]) {
            const {word,frequency}=entry;
            if (!entry.plain.startsWith(plain) || word.startsWith(prefix) || !compatible(prefix,word)) continue;
            const exact=plain===entry.plain;
            if (!exact && completeOnly) continue;
            const syntax=grammar.score(word,entry);
            let score=frequency+syntax+fit(frame,entry.form);
            for (const {phrase,n} of stems) {
                const count=occurrences(contexts[phrase],word);
                if (count) { score+=2.6*n+Math.log2(count+1)*0.7; break; }
            }
            if (exact) score+=5;
            if (!best || score>best.score) best={word,score,syntax,exact,rank:entry.rank};
        }
        return best;
    }
}
