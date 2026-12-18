import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Client} from '../extension/client.js';

function check(value) {
    if (!value) throw Error('Communication test failed');
}
const real=Gio.File.new_for_commandline_arg('extension');
let errors=0;
const early=new Client(real,()=>errors++);
early.close();
await early.loading;
check(!early.ready && !errors);

const client=new Client(real,()=>errors++);
try {
    await client.loading;
    check(client.ready);
    const predict=(text,scope)=>new Promise(resolve=>client.predict(text,resolve,scope));
    const message='Le clavier est cassé.\n'+'Prenons le temps de réfléchir. '.repeat(7)+'\nJe vais changer mon cla';
    for (const paragraphs of [false,true,false]) {
        client.configure({lang:'fr',learn:false,phrases:[],paragraphs});
        check(((await predict(message))?.insert==='vier')===paragraphs);
    }
    for (const generate of [false,true,false]) {
        client.configure({lang:'auto',learn:false,phrases:[],paragraphs:false,generate});
        check(((await predict('Cet ordinateur ne f'))?.insert==='onctionne pas')===generate);
    }
    const phrases=Array(5000).fill('autre expression très longue');
    phrases.push('une expression très précise');
    client.configure({lang:'fr',learn:false,phrases});
    check((await predict('une expression très pr')).insert==='écise');
    client.configure({lang:'fr',learn:true,phrases:[]});
    const cats=async scope=>(await predict('nous aimons les c',scope))?.insert==='hats';
    for (let i=0;i<2;i++) {
        client.learn('nous aimons les chats ');
        check(!await cats());
    }
    // One message can carry an observation and a request from two different applications.
    for (let i=0;i<2;i++) {
        client.predict('Je travaille ac',()=>{});
        client.learn('nous aimons les chats ',1);
        check(!await cats(2));
    }
    check(await cats(1) && !await cats(2) && !await cats());
    client.clear();
    check(!await cats(1));
    for (let i=0;i<2;i++) {
        client.learn('nous aimons les chats ',2);
        await cats(2);
    }
    check(await cats(2));
    client.configure({lang:'fr',learn:false,phrases:[]});
    client.configure({lang:'fr',learn:true,phrases:[]});
    check(!await cats(2));
    const again={lang:'auto',learn:true,phrases:[]};
    client.configure(again);
    const early='Je prépare la ré';
    const later=early+'u';
    const before=(await predict(early,1))?.insert;
    for (let n=0;n<2;n++) client.record(later,'nion',true,1);
    check((await predict(early,1))?.insert==='union' && (await predict(early,2))?.insert===before);
    client.clear();
    check((await predict(early,1))?.insert===before);
    for (let n=0;n<2;n++) client.record(later,'nion',false,1);
    check(!await predict(later,1) && (await predict(later,2))?.insert==='nion');
    client.configure({...again,learn:false});
    client.configure(again);
    check((await predict(later,1))?.insert==='nion');
    check(!errors);
} finally {
    client.close();
}

let stopped;
const done=new Promise(resolve=>stopped=resolve);
const fake=new Client(Gio.File.new_for_commandline_arg('tests/pipe'),()=>stopped());
try {
    await fake.loading;
    let ran=false;
    GLib.timeout_add(GLib.PRIORITY_DEFAULT,5,()=>{ran=true;return GLib.SOURCE_REMOVE;});
    const result=await new Promise(resolve=>fake.predict('é',resolve));
    check(ran && result.insert==='école');
    let stale=false;
    fake.predict('fin',()=>stale=true);
    await done;
    check(!fake.ready && !stale && !fake.watch);
} finally {
    fake.close();
}
print('Verified nonblocking communication and engine shutdown');
