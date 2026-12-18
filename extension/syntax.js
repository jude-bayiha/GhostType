// Only infer features in a local, explicit construction. An unknown feature stays
// unknown, especially for "je", "tu", the polite "vous" and collective "on".
const persons=new Map([['je',1],['tu',2],['il',3],['elle',3],['on',3],['ça',3],['cela',3],
    ['nous',4],['vous',5],['ils',6],['elles',6]]);
const pronouns=/^(?:me|te|se|le|la|les|lui|leur|y|en|ne|nous|vous)$/u;
const modifiers=/^(?:plus|si|très|tres|beaucoup|volontiers|tellement|vraiment|complètement|completement|simplement|mal|assez|désormais|souvent|ainsi|même|rien|déjà|deja|bien|trop|encore|toujours|presque|pas|jamais|aussi|enfin|absolument|particulièrement|parfois|plutôt|récemment)$/u;
const restoredAuxiliary=new Map([['etes','êtes'],['etais','étais'],['etait','était'],['etions','étions'],
    ['etiez','étiez'],['etaient','étaient'],['ete','été'],['etre','être']]);
const etre=/^(?:suis|es|est|fus|fut|furent|sommes|êtes|sont|étais|était|étions|étiez|étaient|serai|seras|sera|serons|serez|seront|serais|serait|serions|seriez|seraient|sois|soit|soyons|soyez|soient|été|être)$/u;
const avoir=/^(?:ai|as|a|avons|avez|ont|avais|avait|avions|aviez|avaient|aurai|auras|aura|aurons|aurez|auront|aurais|aurait|aurions|auriez|auraient|aie|aies|ait|ayons|ayez|aient|avoir)$/u;
const detPlural=/^(?:les|des|ces|mes|tes|ses|nos|vos|leurs|aux|plusieurs|quelques|certains|certaines|quels|quelles|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)$/u;
const detMale=/^(?:le|un|ce|cet|mon|ton|son|du|au|quel|aucun|chaque|notre|votre|leur)$/u;
const detFemale=/^(?:la|une|cette|ma|ta|sa|quelle|aucune)$/u;
const prenominal=/^(?:petit|grand|bon|mauvais|nouveau|nouvel|nouvelle|ancien|ancienne|jeune|vieux|vieil|vieille|beau|bel|belle|dernier|dernière|premier|première|autre|joli|long|longue|gros|grosse|meilleur|seul|futur|même)(?:e?s?)$/u;
const modal=/^(?:voudrions|voudrez|voulais|voulait|devrions|devraient|pourrions|pourraient|pourrons|souhaiterais|souhaiterions|faudra|peux|peut|pouvons|pouvez|peuvent|pourrais|pourriez|pourrait|dois|doit|devons|devez|doivent|devrais|devrait|devriez|veux|veut|voulons|voulez|veulent|voudrais|voudrait|voudriez|faut|faudrait|vais|vas|va|allons|allez|vont|souhaite|souhaitons|souhaitez|aimerais|aimerait|aimerions|aimeriez)$/u;
const bare=w=>w?.replace(/^(?:[cjlnstmd]|qu)'/u,'');
const subjectOf=w=>persons.get(bare(w));
const gender=f=>f.includes('f')!==f.includes('m') ? (f.includes('f')?'f':'m') : '';

function determiner(w) {
    if (!w) return null;
    if (detPlural.test(w)) return {number:'p',gender:''};
    if (detFemale.test(w)) return {number:'s',gender:'f'};
    if (detMale.test(w)) return {number:'s',gender:/^(?:chaque|notre|votre|leur|ton|mon|son)$/u.test(w)?'':'m'};
    return null;
}

function subject(ctx,i,form) {
    const w=ctx[i];
    if (!w) return null;
    const word=bare(w);
    const person=persons.get(word);
    if (person) {
        const number=word==='vous'||word==='on' ? '' : person>3 ? 'p':'s';
        const g=/^elles?$/u.test(word) ? 'f' : /^ils?$/u.test(word) ? 'm':'';
        return {person,number,gender:g,pronoun:true};
    }
    if (word==='qui' && i>0) return subject(ctx,i-1,form);
    const tags=form(word);
    if (!tags.includes('N') || tags.includes('D') || modifiers.test(word)) return null;
    let k=i-1;
    if (prenominal.test(ctx[k])) k--;
    const d=w.startsWith("l'") ? {number:'s',gender:''} : determiner(ctx[k]);
    if (!d || (d.number==='p' && tags.includes('s') && !tags.includes('p'))) return null;
    // An object introduced by a preposition does not control the following verb.
    const prior=w.startsWith("l'") ? ctx[i-1]:ctx[k-1];
    const object=/^(?:au|aux|du)$/u.test(ctx[k]) || /^(?:de|à|avec|dans|sur|pour|par|sans|chez|sous|devant|entre|vers|et|ou|un|une)$/u.test(prior);
    return {number:d.number,gender:gender(tags)||d.gender,person:object ? 0 : d.number==='p'?6:3,
        pronoun:false,prenominal:prenominal.test(word)};
}

function controller(ctx,i,form) {
    // Prefer the outer subject in "je vous", "nous nous" and "il ne nous ...".
    const origin=i;
    for (let n=0;n<4 && i>=0;n++,i--) {
        const w=ctx[i];
        if (subjectOf(w) && (w!=='nous' && w!=='vous' || !subjectOf(ctx[i-1]) && ctx[i-1]!=='ne')) break;
        if (!pronouns.test(w) && !modifiers.test(w)) break;
    }
    if (/^(?:nous|vous)$/u.test(ctx[i]) && i>0 &&
        !/^(?:mais|quand|si|puisque|tant|lorsque|comme|que|pourquoi|alors|et|car|donc|parfois|aujourd'hui|maintenant)$/u.test(ctx[i-1]))
        return null;
    const s=subject(ctx,i,form);
    if (!s || (!s.pronoun && i!==origin && ctx[i+1]!=='ne')) return null;
    return {...s,index:i};
}

// Agreement with avoir requires a direct object before the participle. Only
// trust a nearby relative with a determined noun and an explicit subject.
// Mere "que", an indirect clitic or a measure of time is not enough.
const measure=/^(?:fois|jours?|nuits?|ans?|années?|mois|semaines?|minutes?|heures?|temps|durées?|mètres?|kilomètres?|kilos?|euros?|francs?|prix|poids|sommes?|preuves?|faits?|impressions?|raisons?|certitudes?|chances?)$/u;
function relativeObject(ctx,i,form) {
    let k=i;
    if (/^[ls]'/u.test(ctx[i])) return null;
    if (ctx[i].startsWith("j'")) k--;
    else {
        k--;
        while (k>=1 && /^(?:lui|leur|me|te|nous|vous|ne)$/u.test(ctx[k]) &&
            ctx[k-1]!=='que') k--;
        if (!persons.has(bare(ctx[k]))) return null;
        if (!ctx[k].startsWith("qu'")) k--;
    }
    if (k<1 || (ctx[k]!=='que' && !ctx[k].startsWith("qu'"))) return null;
    const noun=ctx[k-1];
    if (measure.test(bare(noun)) || noun==='qui') return null;
    const ant=subject(ctx,k-1,form);
    if (!ant || ant.pronoun || !ant.gender || !ant.number) return null;
    return {gender:ant.gender,number:ant.number};
}

export function inverted(word) {
    const parts=word.match(/^([a-zà-ÿœ]{3,})(-(?:t-)?(il|elle|tu|ils|elles|nous|vous|on|je))$/u);
    if (!parts) return null;
    return {verb:parts[1],ending:parts[2],person:persons.get(parts[3])};
}

export function construction(ctx,elision,form) {
    if (elision==="j'") return {mode:'finite',person:1,pronoun:true};
    if (elision==="l'" && !subjectOf(ctx.at(-1))) return {mode:'nominal',number:'s',gender:''};
    if (elision && !/^[mtlsn]'$/u.test(elision)) return null;
    let i=ctx.length-1;
    if (i<0) return null;
    const last=ctx[i];
    const det=determiner(last) || (prenominal.test(last) && determiner(ctx[i-1]));
    if (det && !subjectOf(ctx[i-1]) && (prenominal.test(last) || !pronouns.test(ctx[i-1])) && ctx[i-1]!=='qui' && !elision)
        return {...det,mode:'nominal',prenominal:prenominal.test(last)};
    while (i>0 && modifiers.test(ctx[i])) i--;
    if (ctx[i]==='fait' && /^(?:à|a)$/u.test(ctx[i-1]) && ctx[i-2]==='tout' && i>=3) i-=3;
    if (i>0 && /^(?:le|la|les)$/u.test(ctx[i]) && ctx[i+1]==='plus' && etre.test(bare(ctx[i-1]))) i--;
    let head=bare(ctx[i]);
    const inversion=head.match(/^(.+?)-(?:t-)?(?:il|elle|tu|ils|elles|nous|vous|on|je)$/u);
    if (inversion) head=inversion[1];
    head=restoredAuxiliary.get(head)??head;
    if (avoir.test(head) || etre.test(head)) {
        if (head==='a' && (i===0 || ctx[i-1]==='y')) return null;
        if (avoir.test(head)) {
            const direct=!inversion && relativeObject(ctx,i,form);
            if (direct) return {mode:'past',object:true,direct};
            // Unresolved objects can change agreement. Preserve the typed ending.
            const object=!!inversion || ctx.slice(0,i).some(w=>w==='que'||/^qu'/u.test(w)) ||
                /^(?:[lmt]'|s')/u.test(ctx[i]) || /^(?:me|te|le|la|les|nous|vous|[tlm]'y)$/u.test(ctx[i-1]) && (i>=2 || ctx[i-1]==='les');
            return {mode:'past',object};
        }
        let prior=i-1;
        if (head==='été') {
            while (prior>0 && modifiers.test(ctx[prior])) prior--;
            if (avoir.test(bare(ctx[prior]))) prior--;
            else return null;
        }
        const s=controller(ctx,prior,form);
        if (ctx[i].startsWith("c'")) return null;
        const valid=s?.person && (head==='été' || s.pronoun || !ctx[i].startsWith("s'") &&
            (s.person===6 ? /^(?:sont|étaient|seront|seraient|soient)$/u : /^(?:est|était|sera|serait|soit)$/u).test(head));
        return {mode:'predicate',passive:head==='été',gender:valid?s.gender:'',number:valid?s.number:''};
    }
    let k=i;
    while (k>0 && (pronouns.test(ctx[k]) || modifiers.test(ctx[k]))) k--;
    if (modal.test(bare(ctx[k])) || (bare(ctx[k])==='de' && /^(?:train|envie|besoin|temps|essayer|essaie|essaye|permet|afin|décidé)$/u.test(ctx[k-1])))
        return {mode:'infinitive'};
    if (elision==="s'" && !subjectOf(last)) return null;
    if (last==="l'air" && ctx.slice(-4).some(w=>avoir.test(bare(w)))) return null;
    const s=controller(ctx,ctx.length-1,form);
    if (!s) return null;
    if (!s.pronoun && !s.person && s.index!==ctx.length-1) return null;
    const before=ctx[s.index-1], mod=ctx[s.index-2];
    const subjunctive=(before==='que' || ctx[s.index].startsWith("qu'")) &&
        /^(?:faut|fallait|faudrait|faudra|veut|veux|voulons|souhaite|souhaitons|pour|afin|bien|avant|sans|possible|nécessaire|important)$/u
            .test(before==='que'?mod:before);
    if (!s.pronoun && ctx[s.index]===last && s.prenominal && ctx.length>1)
        return {mode:'nominal',number:s.number,gender:s.gender,prenominal:true};
    if (!s.pronoun && i!==s.index && last!=='ne') return {mode:'predicate',number:s.number,gender:s.gender};
    return {...s,mode:s.pronoun?'finite':'description',subjunctive:subjunctive &&
        !(mod==='bien' && ![undefined,'mais','et'].includes(ctx[s.index-3]))};
}
