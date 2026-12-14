import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Client} from '../extension/client.js';

function check(value) {
    if (!value) throw Error('Échec du test de communication');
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
    // Une observation et une requête peuvent partager un message tout
    // en provenant de deux applications différentes.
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
print('Communication non bloquante et arrêt du moteur vérifiés');
