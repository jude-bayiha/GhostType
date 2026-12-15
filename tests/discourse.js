import {model} from './model.js';
const e=await model('extension');
function check(ok,detail) {if (!ok) throw Error(detail);}
const sample='Je rencontre un problème avec ';
for (const [text,expected] of [
    ['Mon clavier est en panne. '+sample,'mon clavier'],
    ['Ma connexion est lente. '+sample,'ma connexion'],
    ['Ma souris est cassée. '+sample+'ma s','ouris'],
    ['Mon chargeur est introuvable. Je cherche mon ch','argeur'],
    ['We lost our luggage. Please check the lu','ggage'],
    ['Le clavier est cassé. Je ne trouve pas mon cla','vier'],
    ['La connexion est mauvaise. Je dois vérifier la con','nexion'],
    ['My keyboard is not working. I have a problem with ','my keyboard'],
    ['La voiture est éloignée. La mienne est en pa','nne'],
]) check(e.suggest(text)===expected,text+' → '+e.suggest(text));
for (const previous of ['Le clavier.\n','Le clavier. Autre sujet. ','Le clavier 123. ',
    'Le clavier. '+' '.repeat(162),'Mon clavier secret. ','Le clavier de moi@example.net. '])
    check(e.suggest(previous+sample)===e.suggest(sample),'Fuite de contexte '+previous);
check(e.suggest('Mon clavier est cassé. '+sample,'fr',[sample+'mon écran'])==='mon écran','Priorité');
check(e.suggest('Le clavier. Je veux jouer au football')==='','Limite du mot');
check(e.suggest('Le clavier. Un billet de tr')==='ain','Contexte immédiat');
print('Contexte de la phrase précédente, bornes et priorités vérifiés');
