import {model} from './model.js';
import {choose,features,shortlist} from '../extension/ranking.js';
import {weights} from '../extension/weights.js';

function check(ok,label) {
    if (!ok) throw Error(label);
}
const list=[4,7,6,1,9,9,7,3,8,2,7].map((score,i)=>({score,i}));
for (let n=1;n<=list.length;n++) {
    const values=list.slice(0,n);
    const actual=shortlist(values);
    const expected=values.sort((a,b)=>b.score-a.score).slice(0,5);
    check(expected.length===actual.length && expected.every((v,i)=>v===actual[i]),'Ordre instable');
}
const a={primary:true,frequency:2,syntax:4,n:0,logCount:0,bias:0,semantic:0,french:true};
const b={...a,frequency:6,n:3,logCount:7};
check(weights.length===features(a).length*3 && weights.every(Number.isFinite),'Coefficients');
check(choose([a,b],3,'')===b,'Indice contextuel inutilisé');
for (const delta of [{primary:false},{syntax:1},{strong:true},{n:0}])
    check(choose([a,{...b,...delta}],3,'')===a,'Priorité perdue');
check(choose([a,b],0,'')===a && choose([a,b],4,"l'")===a,'Début protégé');

const engine=await model('extension');
for (const [text,extra] of [
    ['Peux-tu changer la photo de ton pr','ofil'], ['Certaines personnes ne cro','ient'],
    ['Je travaille ac','tuellement'], ['Je veux act','iver'], ["l'actu",'alité'],
    ['Je veux apprendre à jouer au football',''], ['I am cu','rrently'],
]) check(engine.suggest(text)===extra,text);
check(engine.suggest('Peux-tu changer la photo de ton pr','fr',
    ['la photo de ton projet'])==='ojet','Expression personnelle ignorée');
print('Reclassement bilingue et priorités vérifiés');
