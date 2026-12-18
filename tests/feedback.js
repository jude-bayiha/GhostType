import {model} from './model.js';
import {displayDelay,remainingDelay,SessionStats} from '../extension/feedback.js';

function check(actual,expected) {
    if (actual!==expected) throw Error(JSON.stringify({actual,expected}));
}
const engine=await model('extension');
for (const [text,delay] of [
    ['Je travaille ac',15],['Le problème actu',30],['Je veux act',60],
    ['Je vais prendre le ',60],['Les enfants joue',30],['Un probleme ',15],
    ['J’ai un problme',60],['I have a ques',15],['je voulais te dem',15],
]) {
    const result=engine.predict(text);
    check(displayDelay(result.confidence,false),delay);
    check(displayDelay(result.confidence,false,950),950);
}
check(displayDelay('low',true),0);
check(displayDelay('high',true,90),90);
check(displayDelay(undefined,false),30);
check(remainingDelay(15,16000),0);
check(remainingDelay(30,2350),28);
check(remainingDelay(60,0),60);
const stats=new SessionStats();
stats.display('Je travaille ac',false);
stats.display('Je travaille act',true);
stats.accept('uellement',false,'Right');
stats.display('Un probleme',false);
stats.accept('problème',true,'Tab');
stats.display('texte é',false);
stats.escaped++;
stats.display('merci',false,true);
stats.accept('beaucoup',false,'<Alt>Right');
check(stats.shown,4);
check(stats.accepted,3);
check(stats.escaped,1);
check(stats.letters,2);
check(stats.completed,2);
check(stats.saved,14);
check(Object.values(stats).every(Number.isInteger),true);
check(stats.lines().length,7);
check(stats.recovered+stats.noMatch+stats.unavailable,0);
check(!stats.lines().join(' ').includes('probleme'),true);
print('Verified adaptive delays and session counters');
