import {Habits} from '../extension/habits.js';
import {snapshot,confirmedBoundary} from '../extension/guard.js';
import {model} from './model.js';

function check(value,label) {
    if (!value) throw Error(label);
}

const long='😀'.repeat(160)+' nous aimons les chats';
const state=n=>snapshot(n,Array.from(n).length,Array.from(n).length);
for (const ch of [' ','.',',','?','!'])
    check(confirmedBoundary(state(long),state(long+ch),ch),'Separator in a long document');
check(!confirmedBoundary(state(long),state(long+'!'),' '),'Different separator');
check(!confirmedBoundary(state(long),state(long+'x'),'x'),'Inside a word');
check(!confirmedBoundary(state('nous'),state('vous '),' '),'Modified text');
check(!confirmedBoundary(state('nous'),state('nous  '),' '),'Paste');

const store=new Habits(2);
store.add(1,'nous partons');
check(!store.matching(1,'nous '),'Single occurrence');
store.add(1,'nous partons');
store.add(2,'nous partons');
check(store.matching(1,'nous ')?.size===1 && !store.matching(2,'nous '),'Scope');
store.add(1,'nous partons');
store.add(3,'nous rentrons');
check(store.matching(1,'nous ')?.size===1,'Recency');
store.add(2,'nous partons');
check(!store.matching(1,'nous ') && !store.matching(2,'nous '),'Eviction');
check(store.recent.size===2 && !store.index.size,'Global limit');

const engine=await model('extension');
const suggest=(scope,learn=true,custom=[])=>engine.suggest('nous aimons les c','fr',custom,learn,scope);
for (const text of ['nom@exemple.fr nous aimons les chats ', 'nous aimons les chats 123 ',
    'mot de passe nous aimons les chats ', 'password nous aimons les chats ',
    'https://example.org nous aimons les chats ', 'nous aimons les zyxwvuts ',
    'nous aimons les chats','nous aimons les chats_foo '])
    check(!engine.learn(text,1),'Ineligible phrase');
check(engine.habits.recent.size===0,'Ignored text was retained');
check(engine.learn('nous aimons les chats ',1) && suggest(1)!=='hats','First occurrence');
check(engine.learn('Nous aimons les chats.',1) && suggest(1)==='hats','Punctuation');
check(suggest(2)!=='hats' && suggest(1,false)!=='hats','Isolation');
check(suggest(1,true,['nous aimons les chiens'])==='hiens','Custom phrase priority');
engine.habits.clear();
check(suggest(1)!=='hats' && !engine.habits.recent.size && !engine.habits.index.size,'Forgetting');
print('Verified local learning, exclusions, isolation, and capacity');

// A recognized spelling can be left intact after a space. The approvable
// accent is still available before that space and outside the learned scope.
for (let i=0;i<2;i++) engine.learn('un cout total ',21);
check(engine.predict('un cout','fr',[],true,21)?.insert==='coût','Missing accent before a separator');
check(engine.predict('un cout ','fr',[],true,21)?.insert==='total','Lost chosen spelling');
check(engine.predict('un cout ','fr',[],true,22)?.insert==='coût ','Scope leaked');
check(engine.predict('un cout ','fr',['un cout fixe'],true,21)?.insert==='fixe','Custom override');
for (let i=0;i<2;i++) engine.learn('un cout annuel ',21);
check(engine.predict('un cout ','fr',[],true,21)?.insert==='coût ','Ambiguous learned spelling');
