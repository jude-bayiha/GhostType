// Replay whole unseen clauses and keep the conventional engine identical on
// both passes. Evaluate each offer against all the words it would insert.
import GLib from 'gi://GLib';
import {model} from './model.js';

const dir=ARGV[0]??'extension';
const e=await model(dir);
const data=JSON.parse(new TextDecoder().decode(GLib.file_get_contents(ARGV[1]??'.build/generation-test.json')[1]));
const examples=ARGV.includes('--examples');
const length=Number(ARGV.find(s=>s.startsWith('--prefix='))?.split('=')[1]??0);
e.prepareGenerator(true);
if (e.generatorFailed) throw Error('Generator unavailable');
const normalized=s=>s.toLowerCase().replaceAll('’',"'").normalize('NFC');
function result(answer,expect) {
    if (!answer) return 'silent';
    const value=normalized(answer.insert);
    if (!answer.replace && (expect===value || expect.startsWith(value+' '))) return 'correct';
    return 'other';
}
for (const [lang,lines] of Object.entries(data)) {
    const metrics={lang,length,clauses:lines.length,positions:0,changed:0,full:0,multiple:0,matchedMultiple:0,
        first:0,added:0,addedMatches:0,regressions:0,stops:0,overruns:0};
    const times=[];
    let seen=0,missed=0;
    for (const tokens of lines) {
        for (let n=2;n<=tokens.length;n++) {
            if (length && (!tokens[n] || tokens[n].length<=length)) continue;
            const head=tokens.slice(0,n).join(' ')+' '+(tokens[n]??'').slice(0,length);
            const rest=tokens.slice(n).join(' ').slice(length);
            metrics.positions++;
            if (!rest) metrics.stops++;
            const base=e.predict(head,lang);
            const start=GLib.get_monotonic_time();
            const answer=e.predict(head,lang,[],false,0,{generate:true});
            times.push(GLib.get_monotonic_time()-start);
            if (base?.insert===answer?.insert && base?.replace===answer?.replace) continue;
            if (base || !answer || answer.replace) throw Error('Generation must be additive');
            const label=result(answer,rest);
            metrics.changed++;
            if (label==='correct') metrics.full++;
            if (!rest) metrics.overruns++;
            if (answer.insert.includes(' ')) {
                metrics.multiple++;
                if (label==='correct') metrics.matchedMultiple++;
            }
            if (normalized(answer.insert).split(' ')[0]===tokens[n]?.slice(length)) metrics.first++;
            const prior=result(base,rest);
            if (prior==='silent') metrics.added++;
            if (label==='correct' && prior!=='correct') metrics.addedMatches++;
            if (prior==='correct' && label!=='correct') metrics.regressions++;
            if (examples && (label==='correct' ? seen++<16 : missed++<12))
                print(JSON.stringify({lang,head,rest,prior,now:answer.insert,label}));
        }
    }
    times.sort((a,b)=>a-b);
    for (const n of [50,95,99]) metrics['p'+n+'us']=times[Math.floor(times.length*n/100)];
    print(JSON.stringify(metrics));
}
