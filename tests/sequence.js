import {model} from './model.js';
import {continuation} from '../extension/sequence.js';
import {firstWord} from '../extension/guard.js';

const engine=await model('extension');
function check(ok,detail) {if (!ok) throw Error(detail);}
for (const [text,answer] of [
    ['Si tu as ','besoin de'],['Il est en ','train de'],['Il est en tr','ain de'],
    ['Il est en train',' de'],['La plupart ','des gens'],['At the end ','of the'],
    ['Je suis actuellement en train de ','travailler sur'],
    ["Est-ce que tu pourrais m'",'expliquer comment'],['Est-ce que tu pourrais m’','expliquer comment'],
    ['Il faudrait qu’on puisse ','mettre en place'],['What if we could ','use a different approach'],
]) {
    const result=engine.predict(text);
    check(result?.insert===answer && !result.replace,text+' '+JSON.stringify(result));
}
check(firstWord(engine.suggest('Si tu as '))==='besoin','Partial acceptance');
check(engine.suggest('Si tu as ','fr',['si tu as encore faim'])==='encore faim','Priority');
check(engine.suggest("une faute d'")==='','Isolated apostrophe');
check(!engine.suggest('https://exemple.org/la-plupart'),'URL');
const table={'une phrase':[['sans',30]],'une phrase sans':[['fin',22]],'phrase sans fin':[['sans',50]]};
check(continuation(table,['une','phrase'],'fr')==='sans fin','Loop');
table['une phrase'].push(['courte',22]);
check(!continuation(table,['une','phrase'],'fr'),'Ambiguity');
print('Verified multiword suggestions and suppression of ambiguous continuations');
