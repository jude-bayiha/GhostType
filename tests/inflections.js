import {model} from './model.js';
import {compatible,plainForm} from '../extension/diacritics.js';
const engine=await model('extension');

function assert(condition,context) {
    if (!condition) throw Error(context);
}
function verify(text,expected) {
    const result=engine.predict(text);
    assert(result && text.endsWith(result.replace),'Missing or stale edit for '+text);
    const actual=text.slice(0,text.length-result.replace.length)+result.insert;
    assert(actual===expected,JSON.stringify({text,actual,expected}));
}
for (const pair of [
    ['Les fenetres sont ouvert','Les fenetres sont ouvertes'],
    ['La decision est important','La decision est importante'],
    ['Une idee interes','Une idee intéressante'],
    ['Une idee interessant','Une idee intéressante'],
    ['Les etudiantes sont venu','Les etudiantes sont venues'],
    ['Les eleves sont motive','Les eleves sont motivés'],
    ['Ils etaient pret','Ils etaient prêts'],
    ['Elle a ete choisi','Elle a ete choisie'],
    ['Les maisons ont été vendu','Les maisons ont été vendues'],
    ['Nous avons ete informe','Nous avons ete informés'],
    ['Elles ont ete bien informe','Elles ont ete bien informées'],
    ['Nous voudrions reserv','Nous voudrions réserver'],
    ['J’ai beaucoup aime','J’ai beaucoup aimé'],
    ['Etes-vous','Êtes-vous'],['Etait-il','Était-il'],['Ecrivons-nous','Écrivons-nous'],
    ["C'etait","C'était"],['J’etais','J’étais'],['Je ne vous comprend','Je ne vous comprends'],
    ['Il faut qu’ils vient','Il faut qu’ils viennent'],['Tu nous répond','Tu nous réponds'],
    ['Les enfants vien','Les enfants viennent'],['Nous ecrivo','Nous écrivons'],
    ['Nous avions commence','Nous avions commencé'],['Je lui ai demande','Je lui ai demandé'],
    ['Elles sont fatigue','Elles sont fatiguées'],['Les élèves sont arrives','Les élèves sont arrivés'],
    ['Les fenêtres sont ouvert ','Les fenêtres sont ouvertes '],['Les chats noir','Les chats noirs'],
    ['Mes amies sont venu','Mes amies sont venues'],['Ils ont bien mange','Ils ont bien mangé'],
    ['Vous ecrivez ','Vous écrivez '],['Vous étes','Vous êtes'],['Nous avanc\u0327ons','Nous avançons'],
    ['Une idée est presente','Une idée est présente'],['Ils sont parti ','Ils sont partis '],
    ['Vous avez envoyer','Vous avez envoyé'],['Elle est arrive','Elle est arrivée'],
    ['Il faut que nous fass','Il faut que nous fassions'],['J’ai lu les livr','J’ai lu les livres'],
]) {
    // A decomposed, correctly spelled form must stay byte-for-byte intact.
    if (pair[0].normalize('NFC')===pair[1]) assert(!engine.predict(pair[0])?.replace,pair[0]);
    else verify(...pair);
}
for (const text of [
    'Nous vous remercions','Il vous parle','Nous nous demandons','Il a envie','Ils ont besoin',
    'Les lettres que nous avons écrites','Les idées que je vous ai données','Je ne vous ai pas vues',
    'Tu nous vois','Je veux vous parler','Je te remercie','Le bateau de mes amis arrive',
    'Nous avons été','Tu es partie','Je suis sûre','Vous êtes arrivée','Je suis allé au cinéma',
    'Un mur','Un foret','La cote','Une tache','Il a raison','Ils ont confiance',
    'Vous cliquiez','Nous durions','Vous dépendrez','Tu dessers','Je ne suis pas en retard',
    'Vous avez fini','Nous avons été informés','Elles ont été informées','Je pars cet été','Un cadeau pour vous','Vous êtes à','Je suis sûr','API','CamelCase',
    'Je dois trouver src/fenetre','olivia@exemple.com','x_y','https://example.net/etre',
]) assert(!engine.predict(text)?.replace,'Unexpected correction for '+text+' '+JSON.stringify(engine.predict(text)));
assert(!engine.predict('Nous avons manger','en')?.replace,'French repair in English mode');
assert(plainForm('œuf')==='oeuf' && !compatible('élè','élégant'),'Accent compatibility');
assert(engine.predict('Vous avez envoyer','fr',['vous avez envoyer mon fichier'])?.insert===' mon fichier',
    'The explicit custom phrase must take precedence');
print('Verified French inflections, accents, preservation, verb tense and ambiguity');
