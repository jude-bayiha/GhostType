import {compatible,plainForm} from './diacritics.js';

// Recompute the wider context for each request. Never retain the previous sentence or reuse text
// from another field.
const privateText=/[\d@#/:=_\\]|\b(?:secret|token|pin|api key|password|passphrase|mot de passe)\b/iu;
const determiner={
    fr:/^(?:le|la|les|un|une|des|du|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|leur|leurs|ce|cette|ces|l')$/u,
    en:/^(?:a|an|the|my|your|his|her|our|their|this|that|these|those)$/u,
};
const equipment=new Set(('ordinateur téléphone clavier souris application connexion voiture imprimante écran '+
    'batterie serveur réseau navigateur logiciel fichier compte carte appareil chargeur caméra casque '+
    'keyboard phone laptop computer mouse monitor printer connection browser account charger screen camera').split(' '));

export function earlier(tail,line,clause,lang,ranks,forms) {
    const distant=clause.slice(0,-8);
    const before=tail.slice(0,tail.length-line.length);
    if ((!before && !distant.length) || privateText.test(tail)) return null;
    // Check only the adjacent sentence on the same line.
    const prior=before.split(/[\r\n]/u).at(-1).replace(/[.!?;,: ]+$/u,'').split(/[.!?;,:]/u).at(-1);
    const priorWords=prior.toLowerCase().normalize('NFC').replaceAll('’',"'").match(/[\p{L}'-]+/gu)??[];
    const context=priorWords.concat(distant).slice(-14);
    if (context.length<2) return null;
    const terms=new Map();
    let device;
    for (let i=context.length-1;i>=0;i--) {
        let word=context[i], article=context[i-1];
        if (lang==='fr' && word.startsWith("l'")) {
            word=word.slice(2);
            article="l'";
        }
        const rank=ranks.get(word);
        if (word.length<4 || !rank || rank<80 || terms.has(word)) continue;
        const noun=determiner[lang].test(article) &&
            (lang==='en' || (Object.hasOwn(forms,word) && forms[word].includes('N')));
        if (!device && noun && equipment.has(word)) {
            const poss=lang==='en' ? 'my' :
                forms[word].includes('f') && !/^[aàâeéèêëiîïoôuûüyœh]/u.test(word) ? 'ma' : 'mon';
            device=poss+' '+word;
        }
        terms.set(word,{noun,distance:context.length-i});
    }
    return terms.size ? {terms,device} : null;
}

export function devicePhrase(topic,lang,line) {
    if (!topic?.device) return null;
    const pattern=lang==='fr' ? /(?:^| )problème avec (.*)$/u : /(?:^| )(?:problem|issue) with (.*)$/u;
    const typed=line.match(pattern)?.[1];
    if (typed===undefined || !topic.device.startsWith(typed)) return null;
    return topic.device.slice(typed.length);
}

export function topicLinks(topic,table,lang,article,prefix,local,blocked) {
    if (!topic || prefix.length<2 || !table) return local;
    let links=local;
    function add(word,value) {
        if (word.length<=prefix.length || !word.startsWith(prefix) || blocked?.has(word)) return;
        links??=new Map();
        links.set(word,Math.max(links.get(word)??0,value));
    }
    for (const [word,{noun,distance}] of topic.terms) {
        if (noun && determiner[lang].test(article)) add(word,10-distance*.2);
        if (!Object.hasOwn(table,word)) continue;
        for (const [other,weight] of table[word])
            if (weight>=25) add(other,weight/10*(1-distance/25));
    }
    return links;
}

// A conservative vocabulary hint from up to two preceding paragraphs.
// Nothing from this scan is cached. Only dictionary nouns with an explicit
// determiner and an already typed prefix are eligible for reuse.
const technical=/[<>{}\x60]|(?:^|\s)\p{L}+\p{Lu}\p{Ll}+|\b(?:credentials?|s[eé]cret|private key|confidentiel|confidential)\b/u;
const paragraphBreak=/\r?\n(?:[ \t]*\r?\n)*/u;
const plural=/^(?:les|des|mes|tes|ses|nos|vos|leurs|ces)$/u;
const feminine=/^(?:la|ma|ta|sa|cette|une)$/u;
const masculine=/^(?:le|un|du|ce)$/u;

export function paragraphNoun(text,lang,ranks,forms,article,prefix) {
    if (prefix.length<2 || !determiner[lang].test(article) || !text.includes('\n')) return null;
    const window=text.length>640 ? Array.from(text.slice(-1280)).slice(-640).join('') : text;
    if (privateText.test(window) || technical.test(window)) return null;
    const paragraphs=window.split(paragraphBreak).slice(-3,-1);
    if (!paragraphs.length) return null;
    const plain=plainForm(prefix);
    const candidates=new Map();
    for (let i=paragraphs.length-1;i>=0;i--) {
        const words=paragraphs[i].toLowerCase().normalize('NFC').replaceAll('’',"'").match(/[\p{L}'-]+|[.?!,;]/gu)??[];
        for (let k=words.length-1;k>=0;k--) {
            let w=words[k],det=words[k-1];
            if (lang==='fr' && w.startsWith("l'")) {
                w=w.slice(2);
                det="l'";
            }
            if (!determiner[lang].test(det) || w.length<5 || w.length<=prefix.length || w.length>28) continue;
            const rank=ranks.get(w);
            if (!rank || rank<90 || !plainForm(w).startsWith(plain) || !compatible(prefix,w)) continue;
            if (lang==='fr') {
                const tags=Object.hasOwn(forms,w) ? forms[w] : '';
                if (!tags.includes('N') || tags.includes('D') ||
                    (plural.test(article) ? tags.includes('s') && !tags.includes('p') : tags.includes('p') && !tags.includes('s')) ||
                    (feminine.test(article) && tags.includes('m') && !tags.includes('f')) ||
                    (masculine.test(article) && tags.includes('f') && !tags.includes('m'))) continue;
            }
            const weight=(i===paragraphs.length-1 ? 3 : 2)+(det===article ? 1 : 0);
            candidates.set(w,(candidates.get(w)??0)+weight);
        }
    }
    let word,high=0,second=0;
    for (const [w,score] of candidates) {
        if (score>high) {
            second=high;
            high=score;
            word=w;
        } else second=Math.max(second,score);
    }
    if (!word || high===second || (second && prefix.length<3 && high-second<2)) return null;
    return {word,weight:Math.min(12,6+high)};
}
