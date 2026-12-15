// Aucun essai ne doit toucher le vrai répertoire d’état de la session.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import {Client} from '../extension/client.js';
import {Storage} from '../extension/storage.js';

if (!GLib.getenv('GT_STATE_TEST') || GLib.get_user_state_dir()!==GLib.getenv('GT_STATE_TEST'))
    throw Error('Utiliser tests/storage.sh avec un profil jetable');
function check(ok,label) { if (!ok) throw Error(label); }
const storage=new Storage();
const file=storage.file;
const scope='a'.repeat(64), other='b'.repeat(64);
const text='nous aimons les chats ';
const settings={lang:'fr',learn:true,phrases:[],persist:true};
let client,failed;
async function start(config=settings) {
    client?.close();
    client=new Client(Gio.File.new_for_commandline_arg('extension'),()=>{throw Error('Arrêt imprévu');});
    client.onStorage=value=>failed=value;
    await client.loading;
    client.configure(config);
}
const predict=(id=scope)=>new Promise(resolve=>client.predict('nous aimons les c',r=>resolve(r?.insert==='hats'),id));
try {
    await start({...settings,persist:false});
    for (let i=0;i<2;i++) { client.learn(text,1); await predict(1); }
    check(!file.query_exists(null),'Fichier sans consentement');
    await start();
    client.learn(text,scope);
    check(!await predict() && !file.query_exists(null),'Une seule occurrence');
    for (const raw of ['test@example.org '+text,'password '+text,'1234 '+text]) {
        client.learn(raw,scope);
        check(!await predict(),'Groupe sensible');
    }
    client.learn(text,scope);
    check(await predict() && !failed,'Sauvegarde refusée');
    const read=()=>new TextDecoder().decode(file.load_contents(null)[1]);
    const rows=JSON.parse(read()).rows;
    check(rows.length===3 && rows.every(([id,,n])=>id===scope && n===2),'Groupes ou compteurs');
    for (const item of [file,storage.dir])
        check(!(item.query_info('unix::mode',0,null).get_attribute_uint32('unix::mode')&0o077),'Permissions');
    await start();
    check(await predict() && !await predict(other) && !await predict(1),'Restauration par application');
    client.configure({...settings,learn:false});
    check(!await predict() && file.query_exists(null),'Suspension');
    client.configure(settings);
    check(await predict(),'Reprise');
    client.clear();
    check(!await predict() && !file.query_exists(null),'Effacement');
    for (let i=0;i<2;i++) { client.learn(text,scope); await predict(); }
    client.configure({...settings,persist:false});
    check(!await predict() && !file.query_exists(null),'Désactivation de la persistance');
    const malformed=JSON.stringify({version:1,rows:[[scope,'nous aimons les chats',2],[other,'@',1]]});
    file.replace_contents(new TextEncoder().encode(malformed),null,false,Gio.FileCreateFlags.PRIVATE,null);
    await start();
    check(!await predict() && failed && read()===malformed,'Fichier invalide ou chargé partiellement');
    client.clear();
    check(!await predict() && !failed && !file.query_exists(null),'Réinitialisation après erreur');
    print('Persistance facultative, permissions, refus, reprise, effacement et isolation vérifiés');
} finally { client?.close(); }
