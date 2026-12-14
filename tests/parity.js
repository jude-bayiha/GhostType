import {inputs,samples} from './corpus.js';
import {model} from './model.js';

const before=await model(ARGV[0]??'.build/v3');
const after=await model('extension');
let calls=0,errors=0;
function compare(...args) {
    // Comparer les décisions linguistiques indépendamment du délai.
    const fields=['insert','replace'];
    const a=JSON.stringify(before.predict(...args),fields);
    const b=JSON.stringify(after.predict(...args),fields);
    calls++;
    if (a!==b && ++errors<=10) print(JSON.stringify(args),a,b);
}
for (const s of samples) compare(s);
for (const s of inputs(before.contexts,12000)) compare(s);
const custom=['je travaille avec toi','je voudrais acheter une maison','merci pour votre accueil'];
for (const engine of [before,after]) {
    for (let i=0;i<2;i++) engine.learn('nous aimons les chats ');
}
for (const lang of ['fr','en','auto']) {
    for (const s of ['nous aimons les c','merci pour votre a','Je voudrais ach','Je travaille a',
        'J’ai un problème','il faut que je','Je suis actuellement','ils mange ','Je suis en tra',
        'Dieu merci pour votre a','merci pour votre ','J’AI MANGER','je devrais écri',
        'Je\u202ftravaille ac','BONJOU','merci beaucopu','problème','problme','Je suis tr',
        'déjà vu ! Et l’actu','je vais à l’éco','a@bonjou','https://test.io/bonjou','',
        'À bientôt','😀 Je veux act','sa marche ','tu as fai','bonjou','de','le','we are wri',
        'je reçois le 2e','    ', 'hello\nplease let me kn','I have a ques','un jeune footb',
        'jouer au football','Peux-tu m’apprendre à jouer au foot','je dois prendre le tra']) {
        compare(s,lang,custom,true);
    }
    const words=[...before.ranks[lang==='en'?'en':'fr'].keys()];
    for (let i=0;i<1800;i++) {
        const word=words[(i*739)%words.length];
        const cut=i%word.length;
        const head=['Je voudrais ','le ','','You have ','Une ',''][i%6];
        compare(head+word.slice(0,cut),lang);
        compare(head+word.slice(0,cut)+word.slice(cut+1),lang);
        compare(head+word,lang);
    }
}
if (errors) throw Error(errors+' divergences sur '+calls);
print(calls,'prédictions identiques');
