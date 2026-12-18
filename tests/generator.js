import {model} from './model.js';
import {Generator} from '../extension/generator.js';

function check(value,detail) {
    if (!value) throw Error(detail);
}
const engine=await model('extension');
const predict=(text,lang='auto',phrases=[])=>engine.predict(text,lang,phrases,false,0,{generate:true});
const samples=[
    ['Cet ordinateur ne f','onctionne pas'],
    ['Il était malade la se','maine dernière'],
    ['Je dois faire mieux la p','rochaine fois'],
    ['Je n’avais au','cune idée'],
    ['You never listen ','to me'],
    ['What are we supposed ','to do'],
];
check(!engine.generators,'Optional weights loaded by default');
for (const [text,expected] of samples) {
    const base=engine.predict(text);
    check(!base,'This example must exercise a gap in ordinary completion');
    const answer=predict(text);
    check(answer?.insert===expected && !answer.replace && answer.insert.split(' ').length<=4,
        JSON.stringify({text,expected,answer}));
    check(!engine.predict(text),'Generator leaked into a request where it is off');
}
check(!predict('Cet ordinateur ne f','en')?.insert?.includes('onctionne'),'Forced language');
check(predict('Cet ordinateur ne f','fr',['cet ordinateur ne fait aucun bruit'])?.insert==='ait aucun bruit',
    'Generator overrode an explicit preference');
for (const text of ['Je vais a','Je travaille ac','Les enfants joue','Une idee interes',
    'Vous avez envoyer','Je veux jouer au football','un mot de passe. Cet ordinateur ne f',
    'https://example.com/ab','private@example.org','PIN. Cet ordinateur ne f','T3. Cet ordinateur ne f']) {
    check(JSON.stringify(predict(text))===JSON.stringify(engine.predict(text)),text);
}
const fr=engine.generators.fr;
check(!fr.generate(['mot-inconnu','autre-mot-inconnu']),'Unrecognized context');
check(!fr.generate(['je']),'Not enough context');
check(!fr.generate(['cet','ordinateur','ne'],'f','token'),'Private marker');
check(!fr.generate(['cet','ordinateur','ne'],'zx'),'Unknown prefix');
const weights=engine.readGenerator();
for (const data of [{}, {...weights,format:99}, {...weights,fr:[[],[],[],[],[],[]]}]) {
    let failed=false;
    try { new Generator(data,'fr'); } catch { failed=true; }
    check(failed,'Invalid weights accepted');
}
engine.prepareGenerator(false);
check(!engine.generators,'Weights still referenced after disable');
const load=engine.readGenerator;
let tries=0;
engine.readGenerator=()=>{tries++;throw Error('Missing generator');};
for (let i=0;i<3;i++) check(predict('Je travaille ac')?.insert==='tuellement','No base fallback');
check(tries===1 && engine.generatorFailed,'Repeatedly attempted a broken resource');
engine.prepareGenerator(false);
engine.readGenerator=load;
check(predict(samples[0][0])?.insert===samples[0][1],'Generator recovery');
print('Verified optional generation, spelling priority, field guards and resource failure handling');
