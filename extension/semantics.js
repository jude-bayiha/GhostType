// Relations éditoriales pour les constructions rares ou ambiguës. Le mot
// indicateur peut être séparé de la construction par plusieurs mots.
// Chaque ligne associe des indices, une fin de contexte et des noms possibles.
const frames = {
    fr: [
        ['billet billets ticket tickets', 'de', 'train bus métro concert spectacle cinéma transport'],
        ['billet billets ticket tickets', "d'", 'avion entrée aller autobus'],
        ['faute fautes erreur erreurs', "d'", 'orthographe attention accord impression inattention appréciation'],
        ['faute fautes erreur erreurs', 'de', 'frappe grammaire syntaxe calcul traduction jugement'],
        ['jouer joue joues jouons jouez jouent joué', 'au', 'football tennis basket rugby golf volleyball baseball handball hockey badminton'],
        ['jouer joue joues jouons jouez jouent joué', 'du', 'piano violon saxophone violoncelle tambour'],
        ['jouer joue joues jouons jouez jouent joué', 'à la|de la', 'guitare flûte batterie trompette basse'],
        ['jouer joue joues jouons jouez jouent joué', 'aux', 'échecs cartes dames dés'],
        ['mécanicien mécanicienne garagiste garage', 'le|un|mon|son|ce', 'moteur véhicule frein pneu vélo camion carburateur'],
        ['mécanicien mécanicienne garagiste', 'la|une|ma|sa|cette', 'voiture moto roue batterie carrosserie courroie'],
        ['réparer répare répares réparé dépanner remplacer', 'le|un|mon|son|ce', 'moteur véhicule vélo téléphone clavier frein'],
        ['prescrit prescrire ordonnance', 'un|le|ce', 'médicament traitement antibiotique sirop comprimé'],
        ['ordonnance prescrit prescrire', 'une|la|cette', 'crème ordonnance pommade dose'],
        ['ligne lignes extrait extraits', 'de', 'code texte commande conduite'],
        ['langage langages', 'de', 'programmation modélisation requête'],
        ['panne', "d'", 'essence électricité alimentation'],
        ['train trains tgv', 'arrive en|arriver en|entre en|entrer en|arrivée en', 'gare'],
        ['station', 'de', 'métro ski radio bus recharge'],
        ['tranche morceau part', 'de', 'pain gâteau fromage pizza viande tarte chocolat'],
        ['tasse verre bouteille', 'de', 'café thé lait vin jus bière'],
        ['téléphone smartphone tablette ordinateur portable', 'de|la|ma|sa|une', 'batterie mémoire connexion charge'],
    ],
    en: [
        ['book booked booking reserve', 'a|the|my|your', 'flight ticket room hotel table seat train'],
        ['mechanic garage repair repaired', 'a|the|my|your|this', 'engine car vehicle motor bike tire'],
        ['play playing played plays', 'the', 'piano guitar violin drums flute saxophone trumpet'],
        ['line lines piece', 'of', 'code text music paper advice'],
        ['cup glass bottle', 'of', 'water tea coffee wine milk juice'],
        ['slice piece', 'of', 'bread cake cheese pizza pie'],
        ['train railway subway bus', 'the|a|at the', 'station stop platform terminal'],
        ['doctor prescribed prescribe', 'a|the', 'medicine drug treatment prescription pill'],
    ],
};

// Le corpus ne peut pas à lui seul lever les restrictions imposées aux
// amorces très courtes. Une construction précise peut le faire.
export const FRAME_BONUS=13;
const byCue = {};
for (const [lang,rows] of Object.entries(frames)) {
    const index=byCue[lang]=new Map();
    for (const [cues,endings,choices] of rows) {
        for (const cue of cues.split(' ')) {
            if (!index.has(cue)) index.set(cue,[]);
            index.get(cue).push({endings:endings.split('|'),choices:choices.split(' ')});
        }
    }
}

// Renforcer uniquement les candidats de la langue dominante. Les associations
// de corpus sont stockées en dixièmes de point et ne contiennent aucune phrase.
export function associations(data,lang,ctx,elision,prefix) {
    if (!data || !ctx.length || !prefix.length) return null;
    const index=byCue[lang];
    const last=elision || ctx.at(-1);
    const pair=elision ? '' : ctx.at(-2)+' '+last;
    let weights;
    let seen;
    for (let i=ctx.length-1;i>=0;i--) {
        const cue=lang==='fr' && ctx[i].includes("'") ? ctx[i].replace(/^(?:[cdjlmnst]|qu)'/u,'') : ctx[i];
        const rows=index.get(cue);
        const links=prefix.length>=2 && Object.hasOwn(data,cue) ? data[cue] : null;
        if (!rows && !links) continue;
        seen ??= new Set();
        if (seen.has(cue)) continue;
        seen.add(cue);
        const distance=ctx.length-i;
        if (rows && distance<=6) {
            for (const {endings,choices} of rows) {
                if (!endings.includes(last) && !endings.includes(pair)) continue;
                for (const word of choices) {
                    if (!word.startsWith(prefix)) continue;
                    weights ??= new Map();
                    // Le premier choix est la suite privilégiée de cette
                    // construction. Deux indices concordants ne se cumulent pas.
                    const bonus=FRAME_BONUS+(word===choices[0] ? 2 : 0);
                    weights.set(word,Math.max(weights.get(word)??0,bonus));
                }
            }
        }
        if (!links) continue;
        for (const [word,weight] of links) {
            if (!word.startsWith(prefix)) continue;
            const gain=weight/10 * (1-0.075*(distance-1));
            weights ??= new Map();
            const previous=weights.get(word)??0;
            if (previous<FRAME_BONUS) weights.set(word,Math.min(7,previous+gain));
        }
    }
    if (!weights || (prefix.length===1 && weights.size!==1)) return null;
    return weights;
}
