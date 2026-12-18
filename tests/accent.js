import {confirmAccent} from '../extension/accent.js';
function check(ok) { if (!ok) throw Error('Invalid accent confirmation'); }
let choices=0, committed=0;
const hold={
    _machine:{state:'open',index:1,held:18,candidates:['é','è','ê'],
        candidateClicked(i){choices++;return [['replace','e',this.candidates[i]]];}},
    _popup:{}, _pickMode:'same-key',
    _run(actions){check(actions[0][2]==='è'); committed++;},
    _key(value,code,state){return state;},
};
for (const letter of 'abcdfghijklmnopqrstuvwxyz') check(confirmAccent(hold,letter.charCodeAt(0),17,{}));
for (const shift of [0xffe1,0xffe2]) check(confirmAccent(hold,shift,42,{modifier:true}));
check(!confirmAccent(hold,101,18,{}));
for (const state of [{shortcut:true},{modifier:true},{release:true},
    ...['Escape','Left','Right','Up','Down','KP_Right'].map(name=>({name}))])
    check(!confirmAccent(hold,1,17,state));
for (const other of [null,{}, {...hold,_pickMode:'release'}, {...hold,_popup:null}])
    check(!confirmAccent(other,1,17,{}));
check(choices===27 && committed===choices);
print('Verified Accent Hold navigation, all 25 other letters, and Shift');

import {model} from './model.js';
const engine=await model('extension');
for (const [text,replace,insert] of [
    ['Elle est sur','sur','sûre'],['Elles sont sures','sures','sûres'],
    ['Ils sont surs','surs','sûrs'],['J’en suis sure','sure','sûre'],
    ['Tu es sur','sur','sûr'],['Nous en sommes sur','sur','sûrs'],
    ['Il etait la','la','là'],['Vous etes la','la','là'],
    ['J’ai du mal a','a','à'],['J’apprends a','a','à'],
    ['Je me rends a','a','à'],['Il est deja a','a','à'],
    ['a','a','à'],['A','A','À'],['Je vais a','a','à'],['Je travaille a ','a ','à '],
    ['Il est prêt a','a','à'],['Peux-tu m’aider a','a','à'],['Comment ca','ca','ça'],
    ['Ou','Ou','Où'],['Je dois ecri','ecri','écrire'],['Le telephone','telephone','téléphone'],
    ['Un elephant','elephant','éléphant'],['À l’ecol','ecol','école'],
    ['Rendez-vous a','a','à'],['Le coeur','coeur','cœur'],['Une oeuvre','oeuvre','œuvre'],
    ['La foret','foret','forêt'],['Une reponse','reponse','réponse'],
    ['MON TELEPHONE','TELEPHONE','TÉLÉPHONE'],['La securi','securi','sécurité'],
    ['L’evenement','evenement','événement'],['Elle arrive a','a','à'],
    ['a bientot','a bientot','à bientôt'],['Un proble','proble','problème'],
]) {
    const result=engine.predict(text);
    if (result?.insert!==insert || result?.replace!==replace)
        throw Error(text+' '+JSON.stringify(result));
}
for (const text of ['Il a','Elle a ','On a','Jean a','Il a fini','un ami ou','I have a','Je vais à','ça','mon@a','a/b'])
    if (engine.predict(text)?.replace) throw Error('Unexpected correction for '+text);
check(!engine.predict('a','en')?.replace);
check(engine.suggest('Je vais à l’écol')==='e');
check(engine.suggest('Je vais à l’e\u0301col')==='e');
print('Verified accents, elisions, case, ambiguous words, and decomposed input');
for (const [text,expected] of [['le mome','nt'],['je dois alle','r'],['une ca','rte']])
    check(engine.suggest(text)===expected && !engine.predict(text).replace);
check(engine.suggest('Un billet de trai')==='n');
check(engine.suggest('merci pour votr')==='e aide' || !engine.predict('merci pour votr')?.replace);
check(engine.suggest('de votr')==='e');

for (const text of ['un mur','le foret','la cote','une tache','ou bien','tu es la ','il a du ',
    'Elle est sur ','Elle est sur la table','La demande a','Il a','L’adresse a','Mon adresse a',
    'une recette','Je suis sur ','Un élève','une tâche','Un déjeuner','la nature'])
    if (engine.predict(text)?.replace) throw Error('Unexpected correction for '+text);
