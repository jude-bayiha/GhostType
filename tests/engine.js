import {model as loadModel} from './model.js';
import {firstWord} from '../extension/engine.js';
import {contextTail,snapshot,matches,reflectsKey,shortcut} from '../extension/guard.js';
const model=await loadModel('extension');
function check(value, expected) {
    if(value!==expected) throw Error(JSON.stringify([value, expected]));
}
for(const s of ['bonjou','je voulais te dem','thank you for y','je suis disp','je vous rem','deman','écri','how are y','hel','mer','merci bou','je suis en tr']) print(s,'→',model.suggest(s));
check(model.suggest('je voulais te dem'),'ander si tu étais disponible demain');
check(model.suggest('thank you for y'),'our help');
check(firstWord('ander si tu étais'),'ander');
check(firstWord(' ton aide'),' ton');
check(contextTail('👋 salut',7,7),'👋 salut');
check(contextTail('salut',3,3),null);
check(contextTail('salut',5,1),null);
check(shortcut('<Alt>Right','Right',8),true);
check(shortcut('Right','Right',4),false);
check(model.suggest('ab'),'');
check(model.suggest('a@bonjou'),'');
check(model.suggest('merci pour votre a','fr',['merci pour votre accueil']),'ccueil');
for(let i=0;i<2;i++) model.learn('nous aimons les chats ');
check(model.suggest('nous aimons les c','fr',[],true),'hats');
check(model.learn('mon mot 123 '),false);
check(model.learn('personne@exemple.fr '),false);
for (const [text,expected] of [
    ["Peux-tu m'apprendre à jouer au foot",'ball'],
    ["Peux-tu m’apprendre à jouer au football",''],
    ['jouer au tennis',''],['un jeune footb','alleur'],['le footballeur',''],
    ["je vais t'env",'oyer'], ['je dois prendre le tra','in'],['je pars la semaine pro','chaine'],
    ['je suis allé au cinéma',''],['il faut que je',''],["je vais à l'écol",'e'],
    ['je vais au cin','éma'],['il a perdu son téléph','one'],
    ['I have a ques','tion'],['I will call you tom','orrow'],['I have a problem',''],
    ['je voulais\u00a0te dem','ander si tu étais disponible demain'],
    ['https://test.io/bonjou',''],['nom@exemple.bonjou',''],
]) check(model.suggest(text),expected);
for (const [text,wrong,right] of [
    ["C'est un probleme",'probleme','problème'],['Probleme','Probleme','Problème'],
    ['un probleme ','probleme ','problème '],['Un problme','problme','problème'],
    ['merci beaucopu','beaucopu','beaucoup'],['je suis tres','tres','très'],
    ['bonjor','bonjor','bonjour'],['He can recieve','recieve','receive'],
]) {
    const result = model.predict(text);
    check(result?.replace,wrong);
    check(result?.insert,right);
}
check(contextTail('texte\n',5,5),'texte');
check(contextTail('👋 texte\n',7,7),'👋 texte');
check(contextTail('texte',6,6),null);
check(shortcut('Tab','Tab',0),true);
check(shortcut('Tab','Tab',1),false);
check(shortcut('Tab','Tab',4),false);
// Keep the adverb preview across the complete words “actu”, “actuel”, and “actuelle” when the
// syntax favors it.
for (const start of ['Je travaille ','Cela fonctionne ','Je suis ','Nous sommes ','Ça marche ']) {
    const word='actuellement';
    for (let n=2;n<word.length;n++)
        check(model.suggest(start+word.slice(0,n)),word.slice(n));
    check(model.predict(start+word),null);
}
for (const [start,extra] of [
    ['Je travaille a','à'],['actu','ellement'],['La situation ac','tuelle'],
    ['La version act','uelle'],['Le problème act','uel'],['Les problèmes actu','els'],
    ['les dernières actu','alités'],["l'actu",'alité'],['je veux act','iver'],
    ['Je voudrais actu','aliser'],['Je suis à la mai','son'],['Nous avons un probl','ème'],
    ['I am curr','ently'],['I am work','ing'],['Je pars dem','ain'],['Ce document est imp','ortant'],
    ['Je suis déjà',''],['un bon',''],['Je suis',''],['les enfants jouent',''],
]) check(model.suggest(start),extra);
for (const [input,replace,insert] of [
    ['J’ai manger','manger','mangé'],['Ils mange','mange','mangent'],['Tu mange','mange','manges'],
    ['les enfants joue','joue','jouent'],['vous manger','manger','mangez'],
    ['Sa fonctionne','Sa fonctionne','Ça fonctionne'],['sa marche ','sa marche ','ça marche '],
    ['obnjour','obnjour','bonjour'],['bpnjour','bpnjour','bonjour'],['beacuoup','beacuoup','beaucoup'],
    ['I am writting','writting','writing'],
]) {
    const result=model.predict(input);
    check(result?.replace,replace);
    check(result?.insert,insert);
}
for (const sentence of ['sa maison','Je suis','tu manges','il a mangé','les enfants jouent','nous sommes','J’ai été','Vous avez'])
    check(Boolean(model.predict(sentence)?.replace),false);
const inline=snapshot('👋 Je travaille ac ce matin',17,17);
check(inline.before,'👋 Je travaille ac');
check(inline.inline,false);
check(snapshot('👋 Je travaille ac ce matin',17,18),null);
check(contextTail('👋 Je travaille actuel',17,17),null);
check(contextTail('mot, puis la suite',3,3),'mot');
check(contextTail('A'.repeat(24000),24000,24000).length,160);
check(matches(inline,snapshot('👋 Je travaille ac ce soir',17,17)),false);
check(reflectsKey(inline,'c'),true);
check(reflectsKey(inline,'t'),false);
check(reflectsKey(snapshot('👋 ac ',5,5),' '),true);
print('OK');

for (const start of ['Dans src/extension ', 'Après user_name ', 'Sur https://exemple.net/t3 ',
    'Après moi@exemple.fr ', 'Dans la variable a=b ']) {
    check(model.suggest(start+'je travaille ac'),'tuellement');
    check(model.learn(start+'nous aimons les chats '),false);
}
check(snapshot('Je travaille ac\u200b',15,15).inline,true);
check(snapshot('Je travaille ac\u200bencore',15,15),null);
check(snapshot('Je travaille ac\u200b, ici',15,15).inline,false);
check(snapshot('Je travaille ac'+'\u200b'.repeat(12)+'mot',15,15),null);
check(model.suggest('src/extension'), '');
check(model.suggest('moi@exemple.fr'), '');
print('Verified recovery after paths and editable field sentinels');

// A space should not commit us to a guess that the corpus barely supports.
for (const input of ['Je suis ','Vous êtes ','Je dois ','J’ai envie de '])
    check(model.predict(input), null);
check(model.predict('Je dois fa')?.insert,'ire');
check(model.predict('Je me ')?.insert,'suis');
check(model.predict('I think we ')?.insert,'should');
check(model.predict('Je dois ','fr',['je dois lire ce rapport'])?.insert,'lire ce rapport');
