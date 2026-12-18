// Start with a fresh engine and replay the client.js test. Report microseconds excluding startup,
// GNOME settings, and preview rendering.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {model} from './model.js';
import {inputs,samples} from './corpus.js';

const path=ARGV[0]??'extension';
const dir=Gio.File.new_for_commandline_arg(path);
const {Client}=await import(dir.get_uri()+'/client.js');
const now=GLib.get_monotonic_time;
const engine=await model(path);
const original=Array.from({length:510},(_,i)=>samples[i%samples.length]);
const distinct=inputs(engine.contexts,2040);
const generate=ARGV.includes('--generate');
const settings={lang:'auto',learn:false,phrases:[],generate,paragraphs:generate};
const stats={};
function summarize(name,values) {
    values.sort((a,b)=>a-b);
    stats[name]=[values[Math.floor(values.length/2)],values[Math.floor(values.length*0.95)]];
}
function direct(name,batch) {
    const times=[];
    for (const text of batch) {
        const start=now();
        engine.predict(text,settings.lang,settings.phrases,false,0,settings);
        times.push(now()-start);
    }
    summarize(name,times);
}

const start=now();
const client=new Client(dir,()=>{throw Error('Engine stopped');});
let generatorFailed=false;
client.onGenerator=failed=>{generatorFailed=failed;};
const predict=text=>new Promise(resolve=>client.predict(text,resolve));
async function roundtrip(name,batch) {
    const times=[];
    for (const text of batch) {
        const start=now();
        await predict(text);
        times.push(now()-start);
    }
    summarize(name,times);
}
try {
    client.configure(settings);
    await client.loading;
    if (!client.ready) throw Error('Startup failed');
    stats.startup=[now()-start];
    await predict('je travaille ac');
    stats.firstResponse=[now()-start];
    if (generate && generatorFailed) throw Error('Worker could not load optional weights');
    for (const text of ['Je travaille ac','Je travaille act','Je travaille actu']) {
        client.predict(text,()=>{throw Error('Stale response');});
        client.discard();
    }
    await predict('La situation act');
    client.configure({...settings,lang:'fr',phrases:['je voudrais savoir combien de temps']});
    await predict('je voudrais sav');
    client.configure(settings);
    await roundtrip('client510',original);
    await roundtrip('client2040',distinct);
    // Both worker versions skip predict for empty input.
    await roundtrip('empty510',Array(510).fill(''));
} finally {
    client.close();
}
engine.prepareGenerator?.(generate);
if (generate && engine.generatorFailed) throw Error('Engine could not load optional weights');
direct('direct510',original);
direct('direct2040',distinct);
direct('warm510',original);
print(JSON.stringify(stats));
