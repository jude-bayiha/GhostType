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
    const predict=text=>new Promise(resolve=>client.predict(text,resolve));
    const phrases=Array(5000).fill('autre expression très longue');
    phrases.push('une expression très précise');
    client.configure({lang:'fr',learn:false,phrases});
    check((await predict('une expression très pr')).insert==='écise');
    client.configure({lang:'fr',learn:true,phrases:[]});
    client.learn('nous aimons les chats ');
    await predict('nous aimons les c');
    client.learn('nous aimons les chats ');
    check((await predict('nous aimons les c')).insert==='hats');
    client.clear();
    check((await predict('nous aimons les c'))?.insert!=='hats');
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
