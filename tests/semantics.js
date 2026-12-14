import {model} from './model.js';
import {associations} from '../extension/semantics.js';

const engine=await model('extension');
function check(value,expected,text) {
    if (value!==expected) throw Error(JSON.stringify({text,value,expected}));
}

for (const [phrase,suffix] of [
    ['Je voudrais réserver un billet de tr','ain'],
    ['Acheter un billet de bu','s'],
    ['Il faut un billet d’av','ion'],
    ["En gare je réserve un billet d'av",'ion'],
    ['Le mécanicien doit réparer le mo','teur'],
    ['La mécanicienne répare le véh','icule'],
    ['Une faute d’o','rthographe'],
    ["C’est une faute d'at",'tention'],
    ['Apprendre à jouer au fo','otball'],
    ['J’aimerais jouer au te','nnis'],
    ['Peux-tu m’apprendre à jouer du pi','ano'],
    ['Mon frère adore jouer de la gui','tare'],
    ['Ils jouent aux éch','ecs'],
    ['Le train entre en ga','re'],
    ['I need to book a fl','ight'],
    ['I will play the pi','ano'],
    // Ces deux relations viennent du corpus, sans règle éditoriale.
    ['La voiture est en pa','nne'],
    ['The phone keeps rin','ging'],
]) {
    const result=engine.predict(phrase);
    check(result?.insert,suffix,phrase);
    check(result?.replace,'',phrase);
}
for (const [head,word,start] of [
    ['Le mécanicien répare le ','moteur',1],
    ['Un billet de ','train',2],
    ['Une faute d’','orthographe',1],
    ['Il veut jouer au ','football',1],
]) {
    for (let n=start;n<word.length;n++) {
        const text=head+word.slice(0,n);
        check(engine.suggest(text),word.slice(n),text);
    }
    check(engine.predict(head+word),null,head+word);
}
check(engine.suggest('IL FAUT UN BILLET DE TR'),'AIN','majuscules');
check(engine.suggest('Une faute d’o','en'),engine.suggest('o','en'),'langue forcée');
check(engine.suggest('Un billet de tr','auto',['un billet de transport spécial']),
    'ansport spécial','expression personnelle prioritaire');
check(engine.suggest('Le mécanicien. Notre mo'),engine.suggest('Notre mo'),'limite de phrase');
check(engine.predict('https://exemple.org/billet/tr'),null,'adresse');
check(engine.predict('Un probleme')?.replace,'probleme','validation de correction');

// Pas de données apprises à une lettre, pas de bonus doublé en cas de répétition.
const links={voiture:[['panne',35]]};
check(associations(links,'fr',['voiture'],'','p'),null,'indice faible');
check(associations(links,'fr',['voiture','voiture'],'','pa').get('panne'),3.5,'répétition');
check(associations(links,'fr',['billet','de'],'','t'),null,'plusieurs suites possibles');
for (const [text,replace,insert] of [
    ['Je veux apprendre à jouer au pia','au pia','du piano'],
    ['Elle joue du football','du football','au football'],
    ['Il joue au guitare ','au guitare ','de la guitare '],
    ['Nous jouons au échecs','au échecs','aux échecs'],
]) {
    const change=engine.predict(text);
    check(change?.replace,replace,text);
    check(change?.insert,insert,text);
}
check(engine.suggest('Il veut jouer au pi')==='ano',false,'instrument');
check(engine.suggest('Il joue du fo')==='otball',false,'sport');
check(!!engine.predict('Le club du football')?.replace,false,'hors construction');
check(!!engine.predict('Il joue du vio')?.replace,false,'plusieurs instruments');

for (const lang of ['fr','en']) {
    const data=engine.semantic[lang];
    if (!Object.keys(data).length) throw Error('Table vide');
    for (const [cue,list] of Object.entries(data)) {
        if (!engine.ranks[lang].has(cue) || list.length>20) throw Error(cue);
        for (const [word,weight] of list) {
            if (!engine.ranks[lang].has(word) || !Number.isInteger(weight) || weight<16 || weight>65)
                throw Error('Association invalide '+word);
        }
    }
}
print('Associations, choix de la langue et stabilité des suites vérifiés');
