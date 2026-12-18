// This local worker communicates only through two private pipes opened by GNOME. It can compute
// synchronously outside the Shell.
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';
import {Storage,stableScope} from './storage.js';
import {Engine} from './engine.js';

const dir=Gio.File.new_for_uri(import.meta.url).get_parent();
const read=name=>new TextDecoder().decode(GLib.file_get_contents(dir.get_child(name).get_path())[1]);
const engine=Engine.load(read);
const input=new Gio.DataInputStream({base_stream:new GioUnix.InputStream({fd:0})});
const output=new GioUnix.OutputStream({fd:1});
const encoder=new TextEncoder();
const send=value=>output.write_all(encoder.encode(JSON.stringify(value)+'\n'),null);
let settings = {lang:'auto',learn:false,phrases:[]};
// Older clients omit application IDs. Serve general predictions without sharing learned phrases
// across windows.
const scoped=id=>settings.persist ? stableScope(id) : Number.isSafeInteger(id) && id>0;
const storage=new Storage();
let failed=false, active=false;
function access(operation) {
    try { operation(); failed=false; } catch { failed=true; }
}
send({ready:true});
while (true) {
    const [line]=input.read_line_utf8(null);
    if (line===null) break;
    try {
        const req=JSON.parse(line);
        if (req.settings) settings=req.settings;
        const enabled=settings.persist===true && settings.learn===true;
        if (req.clear || req.reset || enabled!==active || !settings.learn) {
            engine.habits.clear();
            engine.choices.clear();
        }
        if (req.erase) access(()=>storage.remove());
        if (enabled && !req.erase && (enabled!==active || req.reset)) access(()=>storage.load(engine));
        active=enabled;
        const revision=engine.habits.revision;
        if (req.learn && settings.learn && scoped(req.learnScope) &&
            engine.learn(req.learn,req.learnScope) && active && !failed && revision!==engine.habits.revision)
            access(()=>storage.save(engine.habits));
        if (settings.learn && Array.isArray(req.votes)) {
            for (const {scope,text,insert,accepted} of req.votes)
                if (scoped(scope)) engine.choices.record(engine,scope,text,insert,accepted);
        }
        const answer=req.text ? engine.predict(req.text,settings.lang,settings.phrases,
            settings.learn && scoped(req.scope),req.scope,settings) : null;
        send({answer,storageFailed:failed});
    } catch {
        // Keep request contents out of error messages.
        send({answer:null});
    }
}
