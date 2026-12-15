import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {samples} from './corpus.js';

const dir=Gio.File.new_for_commandline_arg(ARGV[0]??'extension');
const {Client}=await import(dir.get_uri()+'/client.js');
const client=new Client(dir,()=>{throw Error('Engine stopped');});
const predict = text=>new Promise(resolve=>client.predict(text,resolve));
const assert = yes=>{if (!yes) throw Error('Unexpected response');};
const settings={lang:'auto',learn:false,phrases:[]};
try {
    client.configure(settings);
    await client.loading;
    assert(client.ready);
    assert((await predict('je travaille ac')).insert==='tuellement');
    let obsolete=0;
    for (const text of ['Je travaille ac','Je travaille act','Je travaille actu']) {
        client.predict(text,()=>obsolete++);
        client.discard();
    }
    assert((await predict('La situation act')).insert==='uelle' && !obsolete);
    client.configure({...settings,lang:'fr',phrases:['je voudrais savoir combien de temps']});
    assert((await predict('je voudrais sav')).insert==='oir combien de temps');
    client.configure(settings);
    const timings=[];
    for(let i=0;i<510;i++) {
        const start=GLib.get_monotonic_time();
        await predict(samples[i%samples.length]);
        timings.push((GLib.get_monotonic_time()-start)/1000);
    }
    timings.sort((a,b)=>a-b);
    print('Local engine, 510 round trips in ms, median',timings[255],'p95',timings[484],'max',timings.at(-1));
} finally {
    client.close();
}
