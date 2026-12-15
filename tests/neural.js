import {model} from './model.js';
import {Network} from '../extension/neural.js';

const engine=await model('extension');
function check(ok,info) { if(!ok) throw Error(info); }
for (const lang of ['fr','en']) {
    const net=engine.network[lang];
    const state=net.context(['mot-inconnu']);
    check(state.length===32 && state.every(Number.isFinite),lang);
    check(net.score(state,'mot-inconnu')===null,'Missing word');
    check(net.ids.size>4000,'Truncated vocabulary');
}
let corrupt=false;
try { new Network([[],[1,'AA==']]); } catch { corrupt=true; }
check(corrupt,'Truncated matrix');
const networks=engine.network;
for (const [text,extra] of [
    ['Ce magasin est-il ouvert le di','manche'],
    ['Ce ne fut pas fac','ile'],
    ['Je change de fen','être'],
]) {
    const actual=engine.suggest(text);
    check(actual===extra,text+' → '+actual);
}
engine.network=null;
check(engine.suggest('Ce magasin est-il ouvert le di')!=='manche','Test failed to exercise neural ranking');
engine.network=networks;
check(engine.suggest('Je veux apprendre à jouer au football')==='','Word boundary');
print('Verified quantized networks, context, and ranking limits');
