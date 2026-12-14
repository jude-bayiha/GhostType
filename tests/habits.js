import {Habits} from '../extension/habits.js';
import {snapshot,confirmedBoundary} from '../extension/guard.js';
import {model} from './model.js';

function check(value,label) {
    if (!value) throw Error(label);
}

const long='😀'.repeat(160)+' nous aimons les chats';
const state=n=>snapshot(n,Array.from(n).length,Array.from(n).length);
for (const ch of [' ','.',',','?','!'])
    check(confirmedBoundary(state(long),state(long+ch),ch),'Séparateur dans un document long');
check(!confirmedBoundary(state(long),state(long+'!'),' '),'Séparateur différent');
check(!confirmedBoundary(state(long),state(long+'x'),'x'),'Milieu de mot');
check(!confirmedBoundary(state('nous'),state('vous '),' '),'Texte modifié');
check(!confirmedBoundary(state('nous'),state('nous  '),' '),'Collage');

const store=new Habits(2);
store.add(1,'nous partons');
check(!store.matching(1,'nous '),'Une seule occurrence');
store.add(1,'nous partons');
store.add(2,'nous partons');
check(store.matching(1,'nous ')?.size===1 && !store.matching(2,'nous '),'Portée');
store.add(1,'nous partons');
store.add(3,'nous rentrons');
check(store.matching(1,'nous ')?.size===1,'Récence');
store.add(2,'nous partons');
check(!store.matching(1,'nous ') && !store.matching(2,'nous '),'Éviction');
check(store.recent.size===2 && !store.index.size,'Limite globale');

const engine=await model('extension');
const suggest=(scope,learn=true,custom=[])=>engine.suggest('nous aimons les c','fr',custom,learn,scope);
for (const text of ['nom@exemple.fr nous aimons les chats ', 'nous aimons les chats 123 ',
    'mot de passe nous aimons les chats ', 'password nous aimons les chats ',
    'https://example.org nous aimons les chats ', 'nous aimons les zyxwvuts ',
    'nous aimons les chats','nous aimons les chats_foo '])
    check(!engine.learn(text,1),'Groupe non admissible');
check(engine.habits.recent.size===0,'Un texte ignoré a été retenu');
check(engine.learn('nous aimons les chats ',1) && suggest(1)!=='hats','Première occurrence');
check(engine.learn('Nous aimons les chats.',1) && suggest(1)==='hats','Ponctuation');
check(suggest(2)!=='hats' && suggest(1,false)!=='hats','Séparation');
check(suggest(1,true,['nous aimons les chiens'])==='hiens','Priorité manuelle');
engine.habits.clear();
check(suggest(1)!=='hats' && !engine.habits.recent.size && !engine.habits.index.size,'Oubli');
print('Habitudes locales, exclusions, séparation et plafond vérifiés');
