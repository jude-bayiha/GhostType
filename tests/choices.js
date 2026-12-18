import {Choices} from '../extension/choices.js';
import {model} from './model.js';

function check(ok,label) {
    if (!ok) throw Error(label);
}
const engine=await model('extension');
const choices=engine.choices;
const early='Je prépare la ré';
const later=early+'u';
const predict=(text,scope=1,learn=true,custom=[])=>engine.predict(text,'auto',custom,learn,scope);
const vote=(text,accepted,scope=1)=>choices.record(engine,scope,text,predict(text,scope)?.insert,accepted);

check(predict(later)?.insert==='nion','Baseline completion');
const before=predict(early)?.insert;
vote(later,true);
check(predict(early)?.insert===before,'A single decision should have no effect');
vote(later,true);
check(predict(early)?.insert==='union','Earlier completion after two matching decisions');
check(predict(early,2)?.insert===before && predict(early,1,false)?.insert===before,'App isolation and opt-out');
check(!predict('Je prépare la r') && predict('Je regarde la ré')?.insert!=='union','Insufficient context');
check(predict(early,1,true,['je prépare la réponse'])?.insert==='ponse','Manual phrase priority');
check(engine.predict(early,'en',[],true,1)?.insert!=='union','Forced language');
choices.clear();
for (let i=0;i<5;i++) predict(later);
check(!choices.recent.size,'Speculation is not feedback');
vote(later,false);
check(predict(later)?.insert==='nion','A single dismissal should have no effect');
vote(later,false);
check(!predict(later) && !predict(later+'n'),'Repeated dismissal');
check(predict(later,2)?.insert==='nion' && predict(later,1,false)?.insert==='nion','Isolated dismissal');
check(predict(later+'ni')?.insert==='on','More input restores the suggestion');
vote(later+'ni',true);
check(predict(later)?.insert==='nion','Reversible decisions');
choices.clear();

for (const text of ['password '+later,'@ '+later,'src/main '+later,'unknownwordzz réu','réu','42 '+later])
    choices.record(engine,1,text,'nion',true);
check(!choices.recent.size,'Private, unknown, or context-free text');
const short=new Choices(2);
for (const id of [1,2,3]) short.record(engine,id,later,'nion',true);
check(short.recent.size===2 && short.byContext.size===2 && !short.byContext.has('1\nprépare la'),'Bounded memory');
for (const word of ['réunion','réponse']) {
    for (let i=0;i<2;i++) choices.record(engine,1,early+word[2],word.slice(3),true);
}
check(predict(early)?.insert===before,'Ambiguous preference');
print('Verified contextual acceptance, dismissal, isolation, reversibility, and eviction');
