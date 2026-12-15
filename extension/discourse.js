// Le contexte distant est recalculé à chaque requête. Aucune phrase précédente
// n’est gardée en mémoire après le calcul, ni récupérée dans un autre champ.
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
    // Une seule phrase voisine sans franchir un changement de ligne.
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
