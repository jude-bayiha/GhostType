// Moteur factice pour vérifier les lectures partielles et l’arrêt inattendu.
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';

const stdin=new Gio.DataInputStream({base_stream:new GioUnix.InputStream({fd:0})});
const stdout=new GioUnix.OutputStream({fd:1});
const send=bytes=>stdout.write_all(bytes,null);
const encode=s=>new TextEncoder().encode(s);
send(encode('{"ready":true}\n'));
stdin.read_line_utf8(null);
const data=encode('{"answer":{"insert":"école","replace":""}}\n');
const cut=data.indexOf(0xc3)+1;
send(data.slice(0,cut));
GLib.usleep(40000);
send(data.slice(cut));
stdin.read_line_utf8(null);
send(encode('{"answer":'));
