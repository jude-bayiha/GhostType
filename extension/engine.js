import {earlier, devicePhrase, topicLinks} from './discourse.js';
import {continuation} from './sequence.js';
import {Network} from './neural.js';
import {Accents, accentWord} from './diacritics.js';
import {Habits} from './habits.js';
import {associations, FRAME_BONUS, playContext} from './semantics.js';
import {analyse} from './french.js';
import {shortlist, choose} from './ranking.js';

const words = /[\p{L}]+(?:['’-][\p{L}]+)*/gu;
const key = s => {
    const lower=s.toLowerCase();
    return /[^\x00-\x7f]/u.test(lower) ? lower.normalize('NFC').replaceAll('’', "'") : lower;
};
const fold = s => /[^\x00-\x7f]/u.test(s) ? s.normalize('NFD').replace(/\p{M}/gu, '') : s;
// Indexer uniquement les grandes listes du corpus, à leur première utilisation.
// Les clés proviennent des dictionnaires, jamais du texte saisi.
const initials = new WeakMap();
function matching(list,prefix) {
    if (!prefix || list.length<12) return list;
    let groups=initials.get(list);
    if (!groups) {
        groups=new Map();
        for (const pair of list) append(groups,pair[0][0],pair);
        initials.set(list,groups);
    }
    return groups.get(prefix[0]) ?? [];
}

const both = ['fr','en'];
const mistakes = new Map(Object.entries({
    deja:'déjà', tres:'très', probleme:'problème', problemes:'problèmes', desole:'désolé',
    desolee:'désolée', ecole:'école', interessant:'intéressant', necessaire:'nécessaire',
    francais:'français', apres:'après', beaucoups:'beaucoup',
    acceuil:'accueil', developpement:'développement',
    reponse:'réponse', disponibilite:'disponibilité',
    facon:'façon', peutetre:'peut-être', voila:'voilà', meme:'même', etre:'être',
    debut:'début', plutot:'plutôt', surment:'sûrement', interressant:'intéressant',
    rendezvous:'rendez-vous',
}));
const englishMistakes = new Map(Object.entries({
    recieve:'receive', seperate:'separate', definately:'definitely', occured:'occurred',
    teh:'the', tommorow:'tomorrow', accomodate:'accommodate', adress:'address',
}));
// Une insertion, une substitution ou une transposition de voisines.
// Les deux chaînes sont déjà distinctes et leurs tailles diffèrent d’au plus un.
function editOne(a,b) {
    if (a.length>b.length) [a,b]=[b,a];
    const shift=b.length-a.length;
    let i=0;
    while (i<a.length && a[i]===b[i]) i++;
    if (!shift) {
        if (a[i+1]!==b[i+1]) {
            if (a[i]!==b[i+1] || a[i+1]!==b[i]) return false;
            i++;
        }
        i++;
    }
    for (;i<a.length;i++) if (a[i]!==b[i+shift]) return false;
    return true;
}
const examples = {
    fr: [
        'en train de travailler sur', 'est-ce que tu pourrais m’expliquer comment',
        'je rencontre un problème avec mon ordinateur', 'il faudrait qu’on puisse mettre en place',
        'pourrais-tu me dire comment', 'je viens de recevoir votre message',
        'tiens-moi au courant', 'il y a quelques jours',
        'je ne sais pas comment', 'je te souhaite une bonne journée',
        'besoin de ton aide', 'je vais t’envoyer', 'je vais vous envoyer',
        'je vous remercie pour votre aide',
        'envoyé le document','envoyer le document','prendre un rendez-vous','prendre le train',
        'il faut que tu viennes', 'me connecter',
        'un jeune footballeur', 'un bon footballeur', 'une jeune footballeuse',
        'je voudrais savoir si', 'je voudrais prendre rendez-vous',
        'je suis en retard', 'je suis en réunion', 'je suis en route',
        'je suis en train de travailler sur', 'je ne suis pas sûr',
        'je voulais savoir si', 'je me demandais si', 'je ne comprends pas',
        'je vais essayer de', 'je vais te montrer comment', 'tu peux m’aider à',
        "peux-tu m'aider à", "peux-tu m'expliquer comment", 'je vais bien merci',
        'je vous envoie le document', 'je reste à votre disposition',
        'bonne fin de journée', 'à tout de suite', 'merci de me tenir au courant',
        'merci pour ton message', 'merci pour votre message', 'merci pour votre patience',
        'je voulais te demander si tu étais disponible demain',
        'je voulais te dire que', 'je voulais vous remercier pour votre aide',
        'je suis en train de', 'je suis disponible demain matin',
        'je suis désolé pour le retard', 'je ne sais pas si',
        'je vous remercie pour votre retour', 'je vous en prie',
        'je te tiens au courant', 'je te remercie pour ton aide',
        'est-ce que tu peux', 'est-ce que vous pouvez', 'est-ce que tu es disponible',
        'je pense que', 'je vais regarder ça', 'je reviens vers vous',
        'je vais bien merci', 'je vous souhaite une bonne journée',
        'tu peux me dire', 'tu peux me rappeler', 'tu as raison',
        'merci beaucoup pour ton aide', 'merci pour votre réponse',
        'merci pour ton retour', 'merci pour votre aide', 'merci pour votre disponibilité',
        'bonne journée', 'bonne soirée', 'à tout à l’heure', 'à demain',
        'bonjour tout le monde', 'comment ça va', 'comment vas-tu',
        'pas de problème', 'pour le moment', 'dans la journée',
        'dans tous les cas', 's’il vous plaît', 's’il te plaît',
        'en pièce jointe', 'bien cordialement', 'ça fonctionne très bien',
        'ça marche pour moi', 'il faut que', 'il y a',
    ],
    en: [
        'what if we could use a different approach', 'could you tell me how to',
        'please feel free to contact me', 'i will let you know', 'i am trying to understand',
        'thank you for your help', 'thank you very much', 'thanks for letting me know',
        'thanks for your feedback', 'how are you doing', 'how can I help you',
        'please let me know if you have any questions', 'I hope you are doing well',
        'I wanted to ask you', 'I would like to', 'I will get back to you',
        'I look forward to hearing from you', 'I am available tomorrow',
        'let me know what you think', 'have a great day', 'have a nice weekend',
        'looking forward to your reply', 'see you tomorrow', 'good morning',
        'good evening', 'sounds good to me', 'as soon as possible',
        'could you please', 'would you like to', 'no problem', 'best regards',
    ],
};

export {firstWord} from './guard.js';

function append(map,k,item) {
    const list=map.get(k);
    if (list) list.push(item);
    else map.set(k,[item]);
}

// Les expressions prédéfinies ne changent pas pendant la saisie.
const phrases={fr:new Map(),en:new Map()};
for (const lang of ['fr','en']) {
    for (const [order,phrase] of examples[lang].entries()) {
        const flat=key(phrase);
        append(phrases[lang],flat.slice(0,4),{flat,phrase,order});
    }
}

// Un seul parcours, même ordre en cas d’égalité que le tri stable.
function topTwo(scores) {
    let word, high=-Infinity, second=-Infinity;
    for (const [w,score] of scores) {
        if (score>high) {
            second=high;
            high=score;
            word=w;
        } else if (score>second) second=score;
    }
    return [word,high,high-second];
}

export class Engine {
    static load(read) {
        const lists={}, contexts={}, semantic={};
        for (const lang of both) {
            lists[lang]=read(lang+'.txt').trim().split('\n');
            contexts[lang]=JSON.parse(read(lang+'-context.json'));
            semantic[lang]=JSON.parse(read(lang+'-semantic.json'));
        }
        const engine=new Engine(lists,contexts,JSON.parse(read('fr-morph.json')),semantic);
        const data=JSON.parse(read('network.json'));
        engine.network={fr:new Network(data.fr),en:new Network(data.en)};
        return engine;
    }

    constructor(lists, contexts={}, morphology={}, semantic={}) {
        this.choose=(top,length,elision,ctx,lang)=>{
            const base=choose(top,length,elision);
            if (!this.network || top.length<2 || length<2 || elision || top.some(c=>c.strong)) return base;
            return this.network[lang].rank(top,base,ctx);
        };
        this.semantic=semantic;
        this.morph=morphology;
        this.known=new Set(morphology.known);
        this.contexts=contexts;
        this.ranks={};
        this.buckets={};
        this.starts={};
        this.ends={};
        this.habits=new Habits();
        this.accents=new Accents();
        for (const [lang,list] of Object.entries(lists)) {
            const ranks=this.ranks[lang]=new Map();
            const buckets=this.buckets[lang]=new Map();
            const starts=this.starts[lang]=new Map();
            const ends=this.ends[lang]=new Map();
            for (const w of list) {
                const word=key(w);
                ranks.set(word,ranks.size+1);
                const rank=ranks.size;
                const plain=rank<=18000 ? fold(word) : null;
                const entry={word,plain,rank,frequency:9-Math.log10(rank)*1.65};
                if (lang==='fr') {
                    const {forms,topics}=morphology;
                    if (plain) this.accents.add(entry);
                    entry.form=forms && Object.hasOwn(forms,word) ? forms[word] : '';
                    entry.topics=topics && Object.hasOwn(topics,word) ? topics[word] : undefined;
                }
                // L’ordre de fréquence du dictionnaire départage les égalités.
                if (rank<=6000) append(buckets,word.slice(0,2),entry);
                if (word.length>3) append(buckets,word.slice(0,3),entry);
                if (rank<=18000) {
                    // Au-delà de six lettres, même une transposition laisse
                    // intactes les trois premières ou les trois dernières.
                    if (plain.length<=7) {
                        append(starts,plain.slice(0,2),entry);
                        if (plain.length>=4) append(ends,plain.slice(-2),entry);
                    }
                    if (plain.length>=6) {
                        append(starts,plain.slice(0,3),entry);
                        append(ends,plain.slice(-3),entry);
                    }
                }
            }
            // Subdiviser les groupes très fournis, sans créer des milliers
            // de petits tableaux supplémentaires pour les préfixes rares.
            for (const [prefix,group] of buckets) {
                if (prefix.length!==3 || group.length<32) continue;
                for (const entry of group)
                    if (entry.word.length>4) append(buckets,entry.word.slice(0,4),entry);
            }
        }
    }

    canRemember(phrase) {
        if (phrase.length>100 || !/^[\p{L}'-]+(?: [\p{L}'-]+){1,4}$/u.test(phrase) ||
            /\b(?:mot de passe|code secret|password|passphrase|secret|token|pin|api key)\b/u.test(phrase))
            return false;
        return phrase.split(' ').every(w=>this.ranks.fr.has(w) || this.ranks.en.has(w));
    }

    // Seulement des suites de mots connus, jamais la ligne ou les frappes brutes.
    learn(text,scope=0) {
        if (/[\d@:/_=\\#]/u.test(text)) return false;
        const lower=key(text);
        if (/\b(?:mot de passe|code secret|password|passphrase|secret|token|pin|api key)\b/u.test(lower)) return false;
        const end=lower.match(/[\p{L}' -]{3,160}[ .,!?]$/u)?.[0];
        if (!end) return false;
        const seq=(end.match(words) ?? []).slice(-5);
        let changed=false;
        for (let n=2;n<=seq.length;n++) {
            const phrase=seq.slice(-n).join(' ');
            if (!this.canRemember(phrase)) break;
            this.habits.add(scope,phrase);
            changed=true;
        }
        return changed;
    }

    suggest(...args) {
        return this.predict(...args)?.insert ?? '';
    }

    // La correction contient le mot à vérifier de nouveau au moment de valider.
    predict(text, language='auto', custom=[], learn=false, scope=0) {
        return this._predict(text,language,custom,learn,false,scope);
    }

    _predict(text,language,custom,learn,correctionOnly,scope) {
        // Une seule espace laisse encore la possibilité de valider la correction.
        if (/\p{L} $/u.test(text)) {
            const previous = this._predict(text.slice(0,-1),language,custom,learn,true,scope);
            if (previous?.replace)
                return {...previous,insert:previous.insert+' ',replace:previous.replace+' '};
        }
        let tail = text.slice(-160).replace(/[\u00a0\u202f]/gu,' ');
        // Une adresse ou un chemin coupe le contexte, même avec des points.
        // Reprendre sur les mots suivants sans apprendre le fragment technique.
        const separator=Math.max(tail.lastIndexOf('@'),tail.lastIndexOf('/'),
            tail.lastIndexOf('_'),tail.lastIndexOf('='),tail.lastIndexOf('\\'));
        if (separator>=0) {
            const end=tail.slice(separator).search(/\s/u);
            if (end<0) return null;
            tail=tail.slice(separator+end+1);
        }
        const line = /[\n.!?;,:]/u.test(tail) ? tail.split(/[\n.!?;,:]/u).at(-1) : tail;
        const apostrophe=/(?:^| )(?:[cdjlmnst]|qu)['’]$/iu.test(line);
        if (!line || /[@/_=]/u.test(line) || (!apostrophe && !/[\p{L}\p{M} ]$/u.test(line))) return null;
        const token = line.match(/[\p{L}\p{M}'’-]+$/u)?.[0] ?? '';
        const raw = /['’]/u.test(token) ? token.replace(/^(?:[cdjlmnst]|qu)['’]/iu,'') : token;
        const prefix = key(raw);
        if (token.length > 36 || /\d$/u.test(line.slice(0,line.length-raw.length))) return null;
        const lower = key(line.includes('  ') ? line.replace(/ +/g,' ') : line);
        const phrasePrefix = raw===token ? prefix : key(token);
        const clause=lower.slice(0,lower.length-phrasePrefix.length).match(words) ?? [];
        const ctx=clause.slice(-8);
        const langs = language === 'auto' ? both : [language];
        const weights = {fr:0,en:0};
        if (langs===both) for (const lang of langs) {
            const ranks=this.ranks[lang];
            let weight=0;
            for (let i=Math.max(0,ctx.length-5);i<ctx.length;i++) {
                const pos=ranks.get(ctx[i]);
                if (pos) weight+=Math.max(0,4.9-Math.log10(pos));
            }
            weights[lang]=weight+(lang==='fr' ? 1.25 : 0);
        }
        const primary = langs.length===1 ? language : weights.en>weights.fr ? 'en' : 'fr';
        const topic=earlier(tail,line,clause,primary,this.ranks[primary],this.morph.forms);
        const caps = raw.length>=2 && raw===raw.toUpperCase();
        const rank = this.ranks[primary].get(prefix) ?? Infinity;
        const knownFrench = primary==='fr' && this.known.has(prefix);
        const exact = rank < Infinity || knownFrench;
        const frequent = prefix.length<=3 && rank<350;
        const salutation=primary==='fr' && line.match(/(?:^| )(a (?:demain|bient[oô]t|tout à l’heure|plus tard))$/iu);
        if (salutation) {
            const replace=salutation[1];
            const insert=(replace[0]==='A'?'À':'à')+replace.slice(1).replace(/bientot$/u,'bientôt');
            return {replace,insert,confidence:'normal'};
        }
        let best = null, high = -Infinity, bestOrder=Infinity, runner=-Infinity;
        function offer(insert,score,confidence,replace='',order=Infinity) {
            if (!insert || insert.includes('\n')) return;
            if (caps) insert=insert.toUpperCase();
            else if (replace && /^\p{Lu}/u.test(raw)) insert=insert[0].toUpperCase()+insert.slice(1);
            insert=insert.slice(0,100);
            const distinct=best?.insert!==insert;
            if (score<high || (score===high && order>=bestOrder)) {
                if (distinct) runner=Math.max(runner,score);
                return;
            }
            if (distinct) runner=high;
            bestOrder=order;
            high=score;
            best={insert,replace,confidence};
        }
        const tails=[], stems=[];
        let preceding='';
        for (let n=0;n<=ctx.length;n++) {
            if (n) preceding=ctx[ctx.length-n]+' '+preceding;
            const tail=preceding+phrasePrefix;
            if (tail.length>=(n?4:5) && lower.endsWith(tail)) tails.push(tail);
            if (n && n<=3 && lower.endsWith(preceding+prefix))
                stems.unshift({phrase:preceding.slice(0,-1),n});
        }
        function phraseMatch(phrase,flat,tail,priority,order=Infinity) {
            if (!flat.startsWith(tail) || flat.length<=tail.length) return;
            const extra=phrase.slice(tail.length);
            if (!tail.includes(' ') && !extra.startsWith(' ')) return;
            if (priority<60) {
                if (extra.startsWith(' ') && tail.split(' ').length===2 && extra.length>6) return;
                if (!prefix && tail.split(' ').length<4 && extra.length>5) return;
                if (tail.length<6 && extra.length>14) return;
            }
            const confidence=priority>=60 ? 'high' :
                prefix.length<2 || tail.length<6 ? 'low' :
                tail.length>=10 && prefix.length>=3 ? 'high' : 'normal';
            offer(extra,priority+tail.length*1.5-extra.length*0.06,confidence,'',order);
        }
        if (tails.length) {
            for (const phrase of custom) {
                const flat=key(phrase);
                for (const tail of tails) phraseMatch(phrase,flat,tail,100);
            }
            if (learn) for (const tail of tails) {
                const group=this.habits.matching(scope,tail);
                if (group) for (const {phrase,count} of group)
                    phraseMatch(phrase,phrase,tail,70+Math.log2(count));
            }
            const extra=devicePhrase(topic,primary,lower);
            if (extra!==null && !best) {
                if (!extra) return null;
                offer(extra,120,'normal');
                return best;
            }
            for (const tail of tails) {
                const group=phrases[primary].get(tail.slice(0,4));
                if (!group) continue;
                for (const {flat,phrase,order} of group)
                    phraseMatch(phrase,flat,tail,38,order);
            }
        }
        if (best) {
            if (high-runner<0.75) best.confidence='low';
            return best;
        }
        if (apostrophe) return null;
        if (!correctionOnly && token===raw && !caps && ctx.length>=2) {
            const sequence=continuation(this.contexts[primary],ctx,primary);
            if (sequence && sequence.startsWith(prefix))
                return {insert:sequence.slice(prefix.length),replace:'',confidence:'normal'};
        }
        const elision = phrasePrefix.slice(0,phrasePrefix.length-prefix.length);
        const play=primary==='fr' && this.semantic.fr && !elision ? playContext(ctx,raw,line) : null;
        if (play?.correction) return play.correction;
        const local=associations(this.semantic[primary],primary,ctx,elision,prefix,play?.blocked);
        const links=exact && (frequent || prefix.length>3 || knownFrench) ? local : topicLinks(topic,this.semantic[primary],primary,
            elision||ctx.at(-1),prefix,local,play?.blocked);
        // Une construction précise peut déjà distinguer un candidat à une lettre.
        if (primary==='fr' && prefix.length<=2 && !caps) {
            const accent=accentWord(prefix,ctx,elision);
            if (accent) {
                offer(accent,100,'normal',raw);
                return best;
            }
        }
        if (frequent && prefix.length<2 && !links) return null;
        const fr = primary==='fr' ? analyse(this.morph,ctx,elision) : null;
        const caseSafe = !caps && !/\p{Lu}/u.test(raw.slice(1));
        const fixes = primary==='fr' ? mistakes : englishMistakes;
        if (caseSafe && fixes.has(prefix)) {
            offer(fixes.get(prefix),100,'high',raw);
            return best;
        }
        if (caseSafe && fr) {
            const agreement = fr.agreement(prefix);
            if (agreement && agreement!==prefix) {
                offer(agreement,100,'normal',raw);
                return best;
            }
            const confusion = line.match(/(?:^|\s)([Ss]a +(?:fonctionne|marche|dépend|suffit|arrive|semble|devient|coûte|commence))$/u);
            if (confusion) {
                const original=confusion[1];
                return {insert:(original[0]==='S'?'Ç':'ç')+original.slice(1),replace:original,confidence:'normal'};
            }
        }
        const safeToFix = caseSafe && !exact && prefix.length>=4 && prefix.length<=24;
        if (correctionOnly && !safeToFix) return null;
        // Une cible complète ne doit pas se prolonger en un dérivé (football → footballeur).
        if ((links?.get(prefix)??0)>=FRAME_BONUS) return null;
        const candidates = new Map();
        let leader;
        const searches=[];
        let leading=-Infinity, supported=false;
        for (const lang of langs) {
            const bias = weights[lang]-weights[primary];
            if (bias<=-5 || (lang!==primary && (exact || prefix.length<3))) continue;
            const ranks=this.ranks[lang];
            const grammar=lang==='fr' ? fr : null;
            const contexts=this.contexts[lang] ?? {};
            const boosts=lang===primary ? links : null;
            const related = new Map();
            const lists=safeToFix ? [] : null;
            for (const {phrase,n} of stems) {
                const list=contexts[phrase];
                if (!Array.isArray(list)) continue;
                lists?.push({list,n});
                // Un seul mot de contexte ne suffit pas pour proposer
                // le prochain mot à partir de zéro ou d’une lettre.
                if (prefix.length<2 && n===1) continue;
                const matches=matching(list,prefix);
                for (let i=0;i<matches.length;i++) {
                    const [w,count]=matches[i];
                    if (w.startsWith(prefix) && !related.has(w)) related.set(w,{n,count});
                }
            }

            // Les candidats du corpus et du lexique partagent le même classement.
            // Un mot court déjà connu peut être l’amorce d’un adverbe ou d’une flexion.
            const evidence = related.get(prefix);
            const englishContinuous=lang==='en' && /^(?:am|is|are|was|were|i'm|we're|they're)$/u.test(ctx.at(-1));
            const prefixScore=exact && prefix.length>=4 ? grammar?.score(prefix) : 0;
            function consider(word,position,entry) {
                if (word.length<=prefix.length || !word.startsWith(prefix) || play?.blocked.has(word)) return;
                const hit=related.get(word);
                const n=hit?.n??0, count=hit?.count??0;
                if (!prefix && (n<2 || count<10)) return;
                const gain=boosts?.get(word)??0;
                const strong=gain>=FRAME_BONUS;
                if (!strong) {
                    if (prefix.length===1 && (n<2 || count<6)) return;
                    if (frequent && (!hit || (n===1 && rank<80))) return;
                    if (evidence && prefix.length>=2 && (n<evidence.n ||
                        (n===evidence.n && count<=evidence.count))) return;
                }
                const syntax=grammar?.score(word,entry)??(englishContinuous && /(?:ing|ly)$/u.test(word) ? 2.9 : 0);
                if (!strong && exact) {
                    if (rank<1500 && !hit && syntax<2.5 && prefix.length>=4) return;
                    if (prefix.length>=4 && n<2 && position>=rank &&
                        (syntax<2.5 || (grammar && syntax<=prefixScore))) return;
                    if (prefix.length>=4 && !hit && syntax<2 && rank<10000) return;
                    if (knownFrench && !hit && syntax<2.5) return;
                }
                const logCount=hit ? Math.log2(count+1) : 0;
                const context=2.6*n+logCount*0.7;
                const frequency = entry?.frequency ?? 9 - Math.log10(position)*1.65;
                const saving = Math.min(8,word.length-prefix.length)*0.035;
                const semantic=syntax<0 && !strong ? 0 : gain;
                const score=bias+frequency+syntax+context+saving+semantic;
                if (score>(candidates.get(word)?.score??-Infinity))
                    candidates.set(word,{word,score,frequency,syntax,n,logCount,semantic,bias,
                        primary:lang===primary,french:lang==='fr',strong});
                if (score>leading) {
                    leading=score;
                    leader=word;
                    // Sur une amorce courte, la fréquence à elle seule est
                    // insuffisante. Chercher un indice grammatical ou contextuel.
                    supported=strong || n>=2 || syntax>=3.2 || prefix.length>=4;
                }
            }
            // Évaluer tous les candidats bonifiés avant le parcours borné des
            // préfixes, même si leur rang dépasse les 6 000 premiers mots.
            if (boosts) for (const w of boosts.keys()) {
                if (ranks.has(w)) consider(w,ranks.get(w));
            }
            for (const w of related.keys()) if (!boosts?.has(w)) consider(w,ranks.get(w)??40000);
            if (frequent || prefix.length<2 || (prefix.length===2 && !ctx.length)) continue;
            // Les mots du corpus ont déjà été évalués. Les autres sont
            // classés par fréquence décroissante et ne reçoivent aucun bonus
            // de contexte. Conserver les concurrents qui peuvent changer le
            // degré de confiance même s’ils ne peuvent plus arriver premiers.
            const buckets=this.buckets[lang];
            if (safeToFix && !candidates.size && (lang===primary || bias>=-2))
                searches.push({lang,bias,grammar,lists});
            if (evidence) continue;
            const bucket=buckets.get(prefix.slice(0,4)) ??
                (prefix.length>3 && buckets.get(prefix.slice(0,3)));
            const ceiling=grammar?.ceiling ?? (englishContinuous ? 2.9 : 0);
            if (bucket) for (let i=0;i<bucket.length;i++) {
                const entry=bucket[i];
                const limit=bias+entry.frequency+ceiling+8*0.035;
                if (leading-limit>1.8) break;
                if (!related.has(entry.word) && !boosts?.has(entry.word)) consider(entry.word,entry.rank,entry);
            }
        }
        if (primary==='fr' && caseSafe && (!exact || (!knownFrench && rank>5000)) && prefix.length>=3 &&
            (correctionOnly || !leader || !candidates.get(leader).strong)) {
            const accent=this.accents.find(prefix,fold(prefix),fr,this.contexts.fr,stems);
            // « mome » → moment et « alle » → aller gardent la priorité
            // sur une correction en « môme » ou « allé » au milieu du mot.
            const compatible=!leader || correctionOnly || (accent && fold(accent).startsWith(leader) &&
                !this.known.has(leader) && (this.ranks.fr.get(leader)??Infinity)>3000);
            if (accent && compatible && (accent.length===prefix.length || (!exact && !correctionOnly))) {
                offer(accent,100,accent.length===prefix.length ? 'normal' : 'low',raw);
                return best;
            }
        }
        if (candidates.size) {
            if (correctionOnly) return null;
            const top=shortlist(candidates);
            const score=top[0].score;
            const margin=score-(top[1]?.score??-Infinity);
            if (!prefix.length && margin<0.65) return null;
            if (prefix.length===1 && (score<10 || margin<1)) return null;
            if (prefix.length===2 && (score<6.4 || margin<0.6)) return null;
            if (prefix.length===3 && score<1.5) return null;
            // La marge initiale ne doit pas attribuer une confiance élevée
            // à un autre mot après reclassement.
            const winner=this.choose(top,prefix.length,elision,ctx,primary);
            const confidence=prefix.length<2 || margin<0.75 || score<2 ? 'low' :
                winner===top[0] && margin>=1.8 && supported && (score>=7.5 || prefix.length>=5) ? 'high' : 'normal';
            offer(winner.word.slice(prefix.length),score,confidence);
            return best;
        }

        // L’orthographe n’intervient qu’en l’absence de toute complétion.
        if (!searches.length) return null;
        const word=this._correct(prefix,searches);
        if (word) offer(word,100,'low',raw);
        return best;
    }

    _correct(prefix,searches) {
        const normalized=fold(prefix);
        const width=normalized.length>=7 ? 3 : 2;
        const corrections=new Map();
        for (const {lang,bias,grammar,lists} of searches) {
            const bucket=this.starts[lang].get(normalized.slice(0,width))??[];
            // Pour une faute unique, le début ou la fin reste normalement intact.
            const suffix=this.ends[lang].get(normalized.slice(-width))??[];
            for (const group of [bucket,suffix]) {
                for (let i=0;i<group.length;i++) {
                    const {word,plain,rank:pos}=group[i];
                    if (Math.abs(plain.length-normalized.length)>1 || word.startsWith(prefix)) continue;
                    const accent=plain===normalized;
                    if (!accent && (prefix.length<5 || !editOne(normalized,plain))) continue;
                    const context=lists.find(({list})=>list.some(pair=>pair[0]===word));
                    if (prefix.length===5 && !accent && pos>4500 && !context) continue;
                    const score=bias + (accent?7:0) + (context ? context.n*3 : 0) +
                        (grammar?.score(word)??0)*0.55 - Math.log10(pos);
                    if (score>(corrections.get(word)??-Infinity)) corrections.set(word,score);
                }
            }
        }
        if (!corrections.size) return null;
        const [word,,margin]=topTwo(corrections);
        return margin>0.24 ? word : null;
    }
}
