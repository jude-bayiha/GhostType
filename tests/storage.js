// Never access the active session state directory from a test.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import {Client} from '../extension/client.js';
import {Storage} from '../extension/storage.js';

if (!GLib.getenv('GT_STATE_TEST') || GLib.get_user_state_dir()!==GLib.getenv('GT_STATE_TEST'))
    throw Error('Run tests/storage.sh with a disposable profile');
function check(ok,label) { if (!ok) throw Error(label); }
const storage=new Storage();
const file=storage.file;
const scope='a'.repeat(64), other='b'.repeat(64);
const text='nous aimons les chats ';
const settings={lang:'fr',learn:true,phrases:[],persist:true};
let client,failed;
async function start(config=settings) {
    client?.close();
    client=new Client(Gio.File.new_for_commandline_arg('extension'),()=>{throw Error('Unexpected shutdown');});
    client.onStorage=value=>failed=value;
    await client.loading;
    client.configure(config);
}
const predict=(id=scope)=>new Promise(resolve=>client.predict('nous aimons les c',r=>resolve(r?.insert==='hats'),id));
try {
    await start({...settings,persist:false});
    for (let i=0;i<2;i++) { client.learn(text,1); await predict(1); }
    check(!file.query_exists(null),'File created without consent');
    await start();
    client.learn(text,scope);
    check(!await predict() && !file.query_exists(null),'Single occurrence');
    for (const raw of ['test@example.org '+text,'password '+text,'1234 '+text]) {
        client.learn(raw,scope);
        check(!await predict(),'Sensitive phrase');
    }
    client.learn(text,scope);
    check(await predict() && !failed,'Write refused');
    const read=()=>new TextDecoder().decode(file.load_contents(null)[1]);
    const rows=JSON.parse(read()).rows;
    check(rows.length===3 && rows.every(([id,,n])=>id===scope && n===2),'Phrases or counters');
    for (const item of [file,storage.dir])
        check(!(item.query_info('unix::mode',0,null).get_attribute_uint32('unix::mode')&0o077),'Permissions');
    const saved=read();
    const dismissed='Je prépare la réu';
    for (let i=0;i<2;i++) client.record(dismissed,'nion',false,scope);
    check(!await new Promise(resolve=>client.predict(dismissed,resolve,scope)) &&
        read()===saved,'Votes must stay in memory');
    await start();
    check((await new Promise(resolve=>client.predict(dismissed,resolve,scope)))?.insert==='nion',
        'Restart resets explicit feedback');
    check(await predict() && !await predict(other) && !await predict(1),'Per-app restore');
    client.configure({...settings,learn:false});
    check(!await predict() && file.query_exists(null),'Pause');
    client.configure(settings);
    check(await predict(),'Resume');
    client.clear();
    check(!await predict() && !file.query_exists(null),'Clear');
    for (let i=0;i<2;i++) { client.learn(text,scope); await predict(); }
    client.configure({...settings,persist:false});
    check(!await predict() && !file.query_exists(null),'Disabling persistence');
    const malformed=JSON.stringify({version:1,rows:[[scope,'nous aimons les chats',2],[other,'@',1]]});
    file.replace_contents(new TextEncoder().encode(malformed),null,false,Gio.FileCreateFlags.PRIVATE,null);
    await start();
    check(!await predict() && failed && read()===malformed,'Invalid or partially loaded file');
    client.clear();
    check(!await predict() && !failed && !file.query_exists(null),'Reset after error');
    print('Verified optional storage, permissions, opt-out, recovery, deletion, and isolation');
} finally { client?.close(); }
