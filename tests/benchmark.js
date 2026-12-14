// Chaque lancement repart d’un nouveau moteur et rejoue le test de client.js.
// Temps en microsecondes, hors démarrage, réglages GNOME et rendu de l’aperçu.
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
const settings={lang:'auto',learn:false,phrases:[]};
const stats={};
function summarize(name,values) {
    values.sort((a,b)=>a-b);
    stats[name]=[values[Math.floor(values.length/2)],values[Math.floor(values.length*0.95)]];
}
function direct(name,batch) {
    const times=[];
    for (const text of batch) {
        const start=now();
        engine.predict(text);
        times.push(now()-start);
    }
    summarize(name,times);
}

const start=now();
const client=new Client(dir,()=>{throw Error('Moteur arrêté');});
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
    if (!client.ready) throw Error('Démarrage impossible');
    stats.startup=[now()-start];
    await predict('je travaille ac');
    for (const text of ['Je travaille ac','Je travaille act','Je travaille actu']) {
        client.predict(text,()=>{throw Error('Réponse obsolète');});
        client.discard();
    }
    await predict('La situation act');
    client.configure({...settings,lang:'fr',phrases:['je voudrais savoir combien de temps']});
    await predict('je voudrais sav');
    client.configure(settings);
    await roundtrip('client510',original);
    await roundtrip('client2040',distinct);
    // Dans les deux versions du processus, le texte vide court-circuite predict.
    await roundtrip('empty510',Array(510).fill(''));
} finally {
    client.close();
}
direct('direct510',original);
direct('direct2040',distinct);
direct('warm510',original);
print(JSON.stringify(stats));
