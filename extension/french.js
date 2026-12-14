// Les codes courts sont produits par tools/morphology.py à partir du lexique.
const people = new Map([['je',1],['tu',2],['il',3],['elle',3],['on',3],['ça',3],['cela',3],
    ['nous',4],['vous',5],['ils',6],['elles',6]]);
const be = new Set('suis es est sommes êtes sont étais était étions étiez étaient serai seras sera serons serez seront être'.split(' '));
const have = new Set('ai as a avons avez ont avais avait avions aviez avaient aurai auras aura aurons aurez auront avoir'.split(' '));
const prenominal = new Set('dernier dernière derniers dernières premier première premiers premières bon bonne bons bonnes nouveau nouvelle nouveaux nouvelles grand grande grands grandes petit petite petits petites'.split(' '));
const modal = new Set('vouloir pouvoir devoir savoir aller falloir souhaiter aimer préférer espérer essayer venir'.split(' '));
const adverb = new Set('bien déjà encore maintenant ici là aussi souvent toujours actuellement parfois vraiment très trop tout beaucoup récemment'.split(' '));
const endings = new Set('avoir être faire dire voir savoir pouvoir vouloir devoir aller partir'.split(' '));
const get = (table,word) => table && Object.hasOwn(table,word) ? table[word] : undefined;
function opposite(a,b,x,y) {
    return a.includes(x) && !a.includes(y) && b.includes(y) && !b.includes(x);
}
const conflict = (a,b) => opposite(a,b,'m','f') || opposite(a,b,'f','m') ||
    opposite(a,b,'s','p') || opposite(a,b,'p','s');

export function analyse(data, ctx, elision) {
    const {forms,topics,verbs,present} = data;
    const form = word => get(forms,word) ?? '';
    const last = ctx.at(-1)?.replace(/^(?:[jlnstmd]|qu)'/u,'');
    const prev = ctx.at(-2);
    const tags = form(last), prevTags = form(prev);
    const hasArticle = prevTags.includes('D') || /^(?:l'|d')/u.test(ctx.at(-1)??'');
    const afterNoun = tags.includes('N') && !tags.includes('D') && !people.has(last) &&
        (hasArticle || (!tags.includes('V') && !tags.includes('R') && !tags.includes('I')));
    const adjectiveFirst = hasArticle && prenominal.has(last);
    const article = elision==="l'" || (!elision && (adjectiveFirst || (tags.includes('D') && !people.has(prev))));
    const afterVerb = !afterNoun && !article && !elision && !people.has(last) &&
        (tags.includes('V') || tags.includes('P') || tags.includes('I'));
    const infinitive = (last==='de' && /^(?:train|envie|besoin|temps|essayer|essaye|essaie)$/u.test(prev)) ||
        (afterVerb && (modal.has(get(present,last)) ||
        /^(voudrais|voudrait|pourrais|pourrait|devrais|devrait|faut|vais|va|allons|allez|vont)$/u.test(last)));
    const auxiliary = afterVerb && have.has(last);
    const subject = elision==="j'" ? 1 : !elision && people.get(last);
    let domains;
    for (let i=Math.max(ctx.length-6,0);i<ctx.length;i++) {
        const items=get(topics,ctx[i]);
        if (!items) continue;
        domains ??= new Set();
        for (const item of items) domains.add(item);
    }
    const descriptive = afterNoun && (hasArticle || !prev || prev==='de');
    const plural = afterNoun && tags.includes('p') && !tags.includes('s') && prevTags.includes('p');

    function score(word,entry) {
        const f = entry ? entry.form : form(word);
        if (!f) return -1.4;
        const noun = f.includes('N'), adj = f.includes('A'), adv = f.includes('R');
        const domainsHere = entry ? entry.topics : get(topics,word);
        let value = domains && domainsHere?.some(t=>domains.has(t)) ? 1.8 : 0;
        if (article) {
            value += noun ? (adj ? 1.7 : 2.6) : adj ? 1.2 : -2.5;
            if (adjectiveFirst && adj) value -= 2.5;
            if (elision==="l'" && !/^[aàâeéèêëiîïoôuûühœy]/u.test(word)) value-=5;
            if (!elision && conflict(tags,f)) value -= 5;
        } else if (subject) {
            value += f.includes(String(subject)) ? 3 : adv ? 0.4 : -2.2;
        } else if (infinitive) {
            value += f.includes('I') ? 4.2 : adv ? 0.6 : -2;
        } else if (afterVerb) {
            if (adv) value += domainsHere?.includes('temps') ? 4.7 : 3.2;
            else if (auxiliary && f.includes('P')) value += 3.8;
            else if (be.has(last) && adj) value += 2.2;
            else if (noun || f.includes('V')) value -= 2;
        } else if (descriptive) {
            if (adj) value += conflict(tags,f) ? -3.5 : 3.5;
            else if (f.includes(plural ? '6' : '3')) value += 0.8;
            else if (noun || adv) value -= 1;
        }
        return value;
    }

    // Limiter les accords aux constructions courtes dont le sujet est explicite.
    function agreement(word) {
        const f = form(word);
        if (auxiliary && f.includes('I') && !endings.has(word) && word.endsWith('er') &&
            (ctx.at(-1)==="j'ai" || people.has(prev) || prevTags.includes('N'))) {
            const past = get(verbs,word)?.[6];
            if (past) return past;
        }
        const person = subject || (plural && ctx.length===2 ? 6 : 0);
        if (person && f.includes('I') && /er$/u.test(word) && !f.includes('N') && !plural &&
            (ctx.length===1 || ['que','et','car','mais'].includes(prev))) {
            const conjugated=get(verbs,word)?.[person-1];
            if (conjugated && (conjugated.endsWith('ez') || word.slice(0,-1)===conjugated)) return conjugated;
        }
        if (!person || !f.includes('V') || f.includes(String(person)) || adverb.has(word)) return null;
        if (plural && f.includes('A')) return null;
        if ((last==='nous' || last==='vous') && prev && !['et','mais','que','car'].includes(prev)) return null;
        const lemma = get(present,word);
        const conjugation = get(verbs,lemma);
        if (!conjugation || !conjugation.includes(word)) return null;
        return conjugation[person-1] || null;
    }
    // Borne supérieure de score(), bonus de domaine compris. Elle permet
    // d’arrêter un parcours ordonné sans écarter de candidat compétitif.
    const maximum = article ? 2.6 : subject ? 3 : infinitive ? 4.2 :
        afterVerb ? 4.7 : descriptive ? 3.5 : 0;
    return {score,agreement,form,ceiling:maximum+(domains ? 1.8 : 0)};
}
