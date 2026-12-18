import {Generator} from './generator.js';
import {Inflections} from './inflections.js';
import {construction,inverted} from './syntax.js';
import {Choices} from './choices.js';
import {earlier, devicePhrase, topicLinks, paragraphNoun} from './discourse.js';
import {continuation} from './sequence.js';
import {Network} from './neural.js';
import {Accents, accentWord, plainForm, occurrences} from './diacritics.js';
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
// At a word boundary, dictionary frequency alone can make "le" seem
// compelling even when the context points to many different words. Lists
// are ordered by count. Require both concentration and a clear lead before
// showing a corpus suggestion without any typed prefix.
function dominant(list) {
    const [word,count]=list[0];
    if (count<10 || count*2<3*(list[1]?.[1]??0)) return null;
    let budget=count*2;
    for (let i=1;i<list.length;i++) {
        budget-=list[i][1];
        if (budget<0) return null;
    }
    return word;
}

// Index large corpus lists on first use. Keys come exclusively from the dictionaries.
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
    facon:'façon', peutetre:'peut-être', 'peut-etre':'peut-être', voila:'voilà', meme:'même', etre:'être',
    étes:'êtes', étre:'être', etiez:'étiez', debut:'début', plutot:'plutôt', surment:'sûrement', interressant:'intéressant',
    rendezvous:'rendez-vous',
}));
const englishMistakes = new Map(Object.entries({
    recieve:'receive', seperate:'separate', definately:'definitely', occured:'occurred',
    teh:'the', tommorow:'tomorrow', accomodate:'accommodate', adress:'address',
}));
// Allow one insertion, substitution, or adjacent transposition. The strings differ and their
// lengths differ by at most one.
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

// Built-in phrases stay constant during input.
const phrases={fr:new Map(),en:new Map()};
for (const lang of ['fr','en']) {
    for (const [order,phrase] of examples[lang].entries()) {
        const flat=key(phrase);
        append(phrases[lang],flat.slice(0,4),{flat,phrase,order});
    }
}

// Use one pass with the same tie order as a stable sort.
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
        engine.inflections=new Inflections(JSON.parse(read('fr-inflections.json')));
        const data=JSON.parse(read('network.json'));
        engine.network={fr:new Network(data.fr),en:new Network(data.en)};
        engine.readGenerator=()=>JSON.parse(read('generator.json'));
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
        this.choices=new Choices();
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
                const plain=lang==='fr' ? plainForm(word) : (rank<=18000 ? word : null);
                const entry={word,plain,rank,frequency:9-Math.log10(rank)*1.65};
                if (lang==='fr') {
                    const {forms,topics}=morphology;
                    this.accents.add(entry);
                    entry.form=forms && Object.hasOwn(forms,word) ? forms[word] : '';
                    entry.topics=topics && Object.hasOwn(topics,word) ? topics[word] : undefined;
                }
                // Break ties by dictionary frequency.
                if (rank<=6000) append(buckets,word.slice(0,2),entry);
                if (word.length>3) append(buckets,word.slice(0,3),entry);
                if (rank<=18000) {
                    // Beyond six letters, even a transposition leaves the first or last three
                    // letters intact.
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
            // Split large buckets without creating thousands of small arrays for rare prefixes.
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

    // Keep only sequences of known words. Discard raw lines and keystrokes.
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

    // The optional model is separate from the ranker. A missing or invalid
    // resource must never disable ordinary completion, spelling or learning.
    prepareGenerator(enabled) {
        if (!enabled) {
            this.generators=null;
            this.generatorFailed=false;
        } else if (!this.generators && !this.generatorFailed) {
            try {
                const data=this.readGenerator();
                this.generators={fr:new Generator(data,'fr'),en:new Generator(data,'en')};
                this.generatorFailed=false;
            } catch {
                this.generatorFailed=true;
            }
        }
    }

    suggest(...args) {
        return this.predict(...args)?.insert ?? '';
    }

    // Include the original word so the client can check it again on acceptance.
    predict(text, language='auto', custom=[], learn=false, scope=0, options={}) {
        if (options.generate && !this.generators) this.prepareGenerator(true);
        const result=this._predict(text,language,custom,learn,false,scope,options);
        if (!learn || !this.choices.recent.size) return result;
        if (custom.length && result?.confidence==='high' &&
            custom.some(phrase=>key(phrase).endsWith(key(result.insert)))) return result;
        return this.choices.apply(this,scope,text.slice(-160),result,language);
    }

    _predict(text,language,custom,learn,correctionOnly,scope,options) {
        // At a word boundary, an explicit phrase or a repeated local one can
        // disambiguate a spelling the writer has chosen to keep.
        let boundary;
        if (/\p{L} $/u.test(text)) {
            const previous = this._predict(text.slice(0,-1),language,custom,learn,true,scope,options);
            if (previous?.replace) {
                boundary={...previous,insert:previous.insert+' ',replace:previous.replace+' '};
                if (!custom.length && !(learn && this.habits.index.size)) return boundary;
            }
        }
        let tail = text.slice(-160).replace(/[\u00a0\u202f]/gu,' ');
        // Treat addresses and paths as context boundaries even when they contain periods. Resume
        // on subsequent words without learning the technical fragment.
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
        const elision = phrasePrefix.slice(0,phrasePrefix.length-prefix.length);
        const caseSafe = !caps && !/\p{Lu}/u.test(raw.slice(1));
        const fr=primary==='fr' ? analyse(this.morph,ctx,elision) : null;
        const frame=fr && caseSafe && prefix.length>=2 && this.inflections ?
            construction(ctx,elision,word=>fr.form(word)||this.accents.nounFeatures(word)) : null;
        if (tails.length) {
            for (const phrase of custom) {
                const flat=key(phrase);
                for (const tail of tails) phraseMatch(phrase,flat,tail,100);
            }
        }
        const play=fr && this.semantic.fr && !elision ? playContext(ctx,raw,line) : null;
        if (play?.correction && !best) return play.correction;
        if (fr && this.inflections && !best && caseSafe && prefix.includes('-')) {
            const pair=inverted(prefix);
            if (pair) {
                const {verb,person,ending}=pair;
                const corrected=this.inflections.repair(verb,{mode:'finite',person},fr.form(verb));
                // Preserve the inversion and its euphonic consonant. A change of
                // ending could require adding or removing a hyphen as well.
                if (corrected && corrected!==verb && plainForm(corrected)===plainForm(verb)) {
                    offer(corrected+ending,100,'normal',raw);
                    return best;
                }
            }
        }
        let repair,validated=false;
        if (frame && !best) {
            const tags=fr.form(prefix);
            const changed=this.inflections.repair(prefix,frame,tags);
            if (changed===prefix) validated=true;
            else if (changed && !(frame.mode==='predicate' && /^sure?s?$/u.test(prefix))) {
                const extend=!correctionOnly && changed.startsWith(prefix) &&
                    (frame.mode!=='finite' && !(frame.person && tags.includes('V')));
                if (extend) offer(changed.slice(prefix.length),100,'normal');
                else offer(changed,100,changed===mistakes.get(prefix)?'high':'normal',raw);
                // A short correct form can also be the start of a longer word.
                // Let contextual phrases and a strong completion compete until a space.
                if (correctionOnly || frame.mode==='past' || frame.mode==='infinitive' ||
                    (frame.mode==='finite' && (frame.subjunctive || prefix.length>=3 && !tags.includes('I'))))
                    return best;
                repair=best;
                best=null;
                high=runner=-Infinity;
            }
        }
        if (tails.length) {
            const explicit=!!best;
            if (learn) for (const tail of tails) {
                const group=this.habits.matching(scope,tail);
                if (group) for (const {phrase,count} of group)
                    phraseMatch(phrase,phrase,tail,70+Math.log2(count));
            }
            if (learn && !explicit && prefix && best?.insert.startsWith(' ')) {
                const spelling=this._predict(text,language,[],false,true,scope,options);
                if (spelling?.replace) return spelling;
            }
            if (boundary) {
                if (best && (explicit || (boundary.confidence!=='high' && high-runner>=.75))) return best;
                return boundary;
            }
            // A resolved relative determines the participle completely. Do not
            // extend "la lettre que tu as lue" to "lues" on dictionary rank.
            if (validated && frame?.direct) return best;
            const extra=devicePhrase(topic,primary,lower);
            if (extra!==null && !best) {
                if (!extra) return null;
                offer(extra,120,'normal');
                return best;
            }
            const personalized=!!best;
            for (const tail of tails) {
                const group=phrases[primary].get(tail.slice(0,4));
                if (!group) continue;
                for (const {flat,phrase,order} of group)
                    phraseMatch(phrase,flat,tail,38,order);
            }
            // Finish the current noun before a generic expression starts
            // another word. Explicit phrases and learned habits keep priority.
            if (!personalized && repair && frame.mode==='nominal' && best?.insert.startsWith(' ')) return repair;
        }
        if (boundary) return boundary;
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
        const local=associations(this.semantic[primary],primary,ctx,elision,prefix,play?.blocked);
        let links=exact && (frequent || prefix.length>3 || knownFrench) ? local : topicLinks(topic,this.semantic[primary],primary,
            elision||ctx.at(-1),prefix,local,play?.blocked);
        let remembered;
        if (options.paragraphs && !correctionOnly && caseSafe && prefix.length>=2 &&
            !frequent && !(exact && prefix.length>3) && !links?.size) {
            remembered=paragraphNoun(text,primary,this.ranks[primary],this.morph.forms,
                elision||ctx.at(-1),prefix);
            if (remembered && !play?.blocked?.has(remembered.word))
                links=new Map([[remembered.word,remembered.weight]]);
            else remembered=null;
        }
        // A specific construction can identify a candidate after just one letter.
        if (primary==='fr' && prefix.length<=5 && !caps &&
            !(correctionOnly && /^(?:la|du|sur)$/u.test(prefix))) {
            const accent=accentWord(prefix,ctx,elision,frame);
            if (accent) {
                offer(accent,100,'normal',raw);
                return best;
            }
        }
        if (frequent && prefix.length<2 && !links) return null;
        const traditional=/^(?:cout|gout|aout|couts|gouts|connaitre|paraitre|reconnaitre|naitre|ile|iles|boites?|chaines?|diner|bruler|maitrise|huitres?|traitre|plait|parait|disparaitre|couter|renaitre)$/u.test(prefix);
        // Recognized rare spellings may also be prefixes of familiar accented
        // words. Preserve ordinary words, especially ambiguous short ones.
        const rare=knownFrench && rank===Infinity && prefix.length>=4;
        const canAccent=fr && (caseSafe || (caps && prefix.length>=4)) && prefix.length>=3 &&
            (!exact || (!fr.form(prefix) && !knownFrench) || rare || traditional);
        const fixes = primary==='fr' ? mistakes : englishMistakes;
        if (!repair && caseSafe && fixes.has(prefix)) {
            offer(fixes.get(prefix),100,'high',raw);
            return best;
        }
        if (caseSafe && fr) {
            const confusion = line.match(/(?:^|\s)([Ss]a +(?:fonctionne|marche|dépend|suffit|arrive|semble|devient|coûte|commence))$/u);
            if (confusion) {
                const original=confusion[1];
                return {insert:(original[0]==='S'?'Ç':'ç')+original.slice(1),replace:original,confidence:'normal'};
            }
        }
        const safeToFix = caseSafe && !validated && !exact && prefix.length>=4 && prefix.length<=24;
        if (correctionOnly && !safeToFix && !canAccent) return null;
        // Do not extend a complete target into a derivative (football → footballeur).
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
                // One context word is insufficient to predict the next word from zero or one
                // letter.
                if (prefix.length<2 && n===1) continue;
                if (!prefix.length) {
                    if (!list.length || list[0][1]<10) continue;
                    const winner=dominant(list);
                    if (winner) related.set(winner,{n,count:list[0][1]});
                    break;
                }
                const matches=matching(list,prefix);
                for (let i=0;i<matches.length;i++) {
                    const [w,count]=matches[i];
                    if (w.startsWith(prefix) && !related.has(w)) related.set(w,{n,count});
                }
            }

            // Rank corpus and dictionary candidates together. A short, complete word may begin an
            // adverb or an inflected form.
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
                    // Short prefixes need a grammatical or contextual cue in addition to
                    // frequency.
                    supported=strong || n>=2 || syntax>=3.2 || prefix.length>=4;
                }
            }
            // Score all candidates with bonuses before the bounded prefix scan, including those
            // outside the top 6,000.
            if (boosts) for (const w of boosts.keys()) {
                if (ranks.has(w)) consider(w,ranks.get(w));
            }
            for (const w of related.keys()) if (!boosts?.has(w)) consider(w,ranks.get(w)??40000);
            if (frequent || prefix.length<2 || (prefix.length===2 && !ctx.length)) continue;
            // Corpus candidates already have scores. The remaining words follow descending
            // frequency with no context bonus. Keep contenders that can affect confidence even
            // when they cannot win.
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
        if (remembered && !remembered.word.startsWith(prefix) && !repair && !exact &&
            prefix.length>=3 && !candidates.get(leader)?.strong && !(candidates.get(leader)?.n>=2)) {
            offer(remembered.word,100,'normal',raw);
            return best;
        }
        if (repair) {
            const rival=candidates.get(leader);
            const target=repair.replace ? repair.insert.toLowerCase() : prefix+repair.insert;
            const better=rival && (rival.strong || rival.n>=2 ||
                (frame.mode!=='predicate' && rival.syntax>=2.5 && rival.frequency>=3 && !this.ranks.fr.has(target)) ||
                (rival.syntax>=2.5 && rival.frequency>=3 && frame.mode==='predicate' && !frame.gender && fr.form(leader).includes('R')));
            if (!better || target===leader) return repair;
        }
        if (!correctionOnly && !validated && frame?.direct && prefix.length>=3 && candidates.get(leader)?.french) {
            // An n-gram ending in "tu as demandé" cannot see the object that
            // controls the agreement in "la chose que tu as demandée".
            const agreed=this.inflections.repair(leader,frame,fr.form(leader));
            if (agreed && agreed!==leader && agreed.startsWith(prefix) && agreed.length>prefix.length) {
                offer(agreed.slice(prefix.length),100,'normal');
                return best;
            }
        }
        if (!correctionOnly && !validated && frame && prefix.length>=4 &&
            (!exact || (!fr.form(prefix) && !knownFrench))) {
            const generated=this.inflections.complete(prefix,frame,this.ranks.fr,candidates.get(leader),fr.form);
            if (generated) {
                const {word,confidence}=generated;
                if (word.startsWith(prefix)) offer(word.slice(prefix.length),100,confidence);
                else offer(word,100,confidence,raw);
                return best;
            }
        }
        if ((!validated || traditional || rare) && canAccent && (correctionOnly || !leader || !candidates.get(leader).strong)) {
            const accent=this.accents.find(prefix,plainForm(prefix),fr,this.contexts.fr,stems,correctionOnly,frame);
            // Compare both spellings in context. Keep a strong unaccented continuation
            // (for example “moment” after “le mome”) when a rare spelling competes.
            const rival=candidates.get(leader);
            const last=ctx.at(-1);
            const preferVerb=rival?.french && fr.form(leader).includes('I') &&
                (rival.syntax>=3 || /^(?:de|à|se|me|te|ne|pas|encore)$/u.test(last));
            const penalty=prefix.length===3 && !/^(?:ete|cle|age)$/u.test(prefix) ? 6 :
                rival?.french && rival.syntax>=0 ? (accent?.exact ? 1.8 : 2.5) : 0;
            const plausible=!rare || traditional || (accent && (accent.exact ?
                frame?.mode==='nominal' && fr.form(accent.word).includes('N') : accent.rank<=10000));
            if (accent && plausible && (correctionOnly || !leader ||
                (!preferVerb && accent.score>leading+penalty))) {
                offer(accent.word,100,accent.exact ? 'normal' : 'low',raw);
                return best;
            }
        }
        // Generate only when the ordinary engine has no confident answer. In
        // particular, do not turn a correct short word into a speculative phrase.
        const generate=options.generate && this.generators && !correctionOnly && !elision && !caps &&
            ctx.length>=2 && prefix.length<=2 && !links?.size && !play && !repair;
        const supplement=()=>{
            if (!generate) return null;
            const extra=this.generators[primary].generate(ctx,prefix,text.slice(-160));
            if (!extra) return null;
            const proposed=key(prefix+extra).split(' ');
            if (fr) {
                const history=ctx.slice();
                for (const part of proposed) {
                    if (!part.includes("'")) {
                        const role=construction(history,'',fr.form);
                        const edit=this.inflections.repair(part,role,fr.form(part));
                        if (edit && edit!==part) return null;
                    }
                    history.push(part);
                }
            }
            return {insert:extra,replace:'',confidence:'normal'};
        };
        if (candidates.size) {
            if (correctionOnly) return null;
            const top=shortlist(candidates);
            const score=top[0].score;
            const margin=score-(top[1]?.score??-Infinity);
            if (!prefix.length && margin<0.65) return supplement();
            if (prefix.length===1 && (score<10 || margin<1)) return supplement();
            if (prefix.length===2 && (score<6.4 || margin<0.6)) return supplement();
            if (prefix.length===3 && score<1.5) return null;
            // Do not transfer high confidence from the original margin to a different winner
            // after reranking.
            const winner=this.choose(top,prefix.length,elision,ctx,primary);
            const confidence=prefix.length<2 || margin<0.75 || score<2 ? 'low' :
                winner===top[0] && margin>=1.8 && supported && (score>=7.5 || prefix.length>=5) ? 'high' : 'normal';
            offer(winner.word.slice(prefix.length),score,confidence);
            return best;
        }

        // Check spelling only when no completion is available.
        if (!searches.length) return supplement();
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
            // A single typo usually leaves either the prefix or the suffix intact.
            const suffix=this.ends[lang].get(normalized.slice(-width))??[];
            for (const group of [bucket,suffix]) {
                for (let i=0;i<group.length;i++) {
                    const {word,plain,rank:pos}=group[i];
                    if (Math.abs(plain.length-normalized.length)>1 || word.startsWith(prefix)) continue;
                    const accent=plain===normalized;
                    if (!accent && (prefix.length<5 || !editOne(normalized,plain))) continue;
                    const context=lists.find(({list})=>occurrences(list,word)>0);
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
