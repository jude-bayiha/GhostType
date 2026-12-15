// Homographes courts, avant le filtre qui protège les mots fréquents.
// Toutes les transformations passent par l’aperçu de correction.
export function accentWord(word,ctx,elision) {
    if (elision) return null;
    const last=ctx.at(-1)??'';
    if (word==='a' && (!last || /^(?:vais|vas|va|allons|allez|vont|suis|es|sommes|êtes|sont|été|aller|allé[es]*|arriv(?:e|er|é[es]*)|retourne|pense|penser|reste|rester|partir|jusqu|grâce|face|quant|accès|apprendre|appris|commence|commencer|réussir|prêt[e]?s?|disponible|jouer|parler|travailler|travaille|travaillez|écrire|demande|répondre|[mtl]'aider)$/u.test(last)))
        return 'à';
    if (word==='ca' && (!last || /^(?:comment|que|pour|si|de|tout|comme|mais|et|avec|sans|faire|veux|aime|est)$/u.test(last))) return 'ça';
    if (word==='ou' && (!last || /^(?:là|endroit|moment|jour|fois|cas|ville|pays)$/u.test(last))) return 'où';
    return null;
}

// Retrouver un mot du dictionnaire même si une lettre déjà tapée manque
// d’accent. On garde les accents réellement saisis et la graphie des élisions.
export class Accents {
    constructor() {
        this.index=new Map();
    }

    add(entry) {
        if (entry.word===entry.plain || entry.word.length<3) return;
        const k=entry.plain.slice(0,3);
        if (!this.index.has(k)) this.index.set(k,[]);
        this.index.get(k).push(entry);
    }

    find(prefix,plain,grammar,contexts,stems) {
        let best, high=-Infinity;
        for (const entry of this.index.get(plain.slice(0,3))??[]) {
            const {word,frequency}=entry;
            if (!entry.plain.startsWith(plain) || word.startsWith(prefix)) continue;
            let compatible=true;
            for (let i=0;i<prefix.length;i++)
                if (prefix[i]!==word[i] && prefix[i]!==entry.plain[i]) compatible=false;
            if (!compatible) continue;
            let score=frequency+(grammar?.score(word,entry)??0);
            if (plain.length===word.length) score+=6;
            for (const {phrase,n} of stems) {
                const list=contexts?.[phrase];
                const hit=Array.isArray(list) && list.find(pair=>pair[0]===word);
                if (hit) { score+=2.6*n+Math.log2(hit[1]+1)*0.7; break; }
            }
            if (score>high) { best=word; high=score; }
        }
        return best;
    }
}
