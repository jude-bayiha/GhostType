import {snapshot,nextState,matches} from '../extension/guard.js';
import {model} from './model.js';
import {inputs} from './corpus.js';

function check(ok) {
    if (!ok) throw Error('Incorrect predicted state');
}
const prior=snapshot('😀 été, ici',5,5);
const next=nextState(prior,{insert:'sion'});
check(matches(next,snapshot('😀 étés, ici',6,6)));
check(!matches(next,snapshot('😀 étés. ici',6,6)));
check(!matches(next,snapshot('😀 étés, ici',6,7)));
check(!matches(next,{...next,cursor:7}));
check(!matches(next,{...next,before:'autre'}));
for (const result of [null,{insert:'un',replace:'une'},{insert:' mot'},{insert:'a'},{insert:''}])
    check(!nextState(prior,result));
const long='😀'.repeat(161);
check(matches(nextState(snapshot(long,161,161),{insert:'école'}),snapshot(long+'é',162,162)));

const engine=await model('extension');
let prepared,used=0,requests=0;
for (const text of inputs(engine.contexts,2040)) {
    const current=snapshot(text,text.length,text.length);
    const hit=matches(prepared?.expected,current);
    const answer=hit ? prepared.answer : engine.predict(current.before);
    check(JSON.stringify(answer)===JSON.stringify(engine.predict(text)));
    if (hit) used++;
    const expected=nextState(current,answer);
    prepared=null;
    if (expected) {
        requests++;
        prepared={expected,answer:engine.predict(expected.before)};
    }
}
check(used>0 && used<requests);
print('2,040 identical responses,',used,'prefetch hits out of',requests);

for (const prefix of ['x'.repeat(900),'🙂'.repeat(900),'x'.repeat(900)+'🙂'.repeat(80)]) {
    const contents=prefix+'\nLa réponse est u';
    const cursor=Array.from(contents).length;
    const narrow=snapshot(contents,cursor,cursor);
    const wide=snapshot(contents,cursor,cursor,true);
    check(narrow.passage===undefined && narrow.before===wide.before);
    check(wide.before===Array.from(contents).slice(-160).join(''));
    check(wide.passage===Array.from(contents).slice(-640).join(''));
    check(!matches(wide,{...wide,passage:'A'+wide.passage.slice(1)}));
    check(matches(nextState(wide,{insert:'ne'}),snapshot(contents+'n',cursor+1,cursor+1,true)));
}
print('Verified separate prediction and learning windows across Unicode boundaries');
