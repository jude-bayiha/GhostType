import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export async function model(path) {
    const dir=Gio.File.new_for_commandline_arg(path);
    const {Engine}=await import(dir.get_uri()+'/engine.js');
    const read=name=>new TextDecoder().decode(GLib.file_get_contents(dir.get_child(name).get_path())[1]);
    if (Engine.load) return Engine.load(read);
    // Les versions jusqu’à la 3.2 utilisent trois ressources distinctes.
    const lists={},contexts={};
    for (const lang of ['fr','en']) {
        lists[lang]=read(lang+'.txt').trim().split('\n');
        contexts[lang]=JSON.parse(read(lang+'-context.json'));
    }
    return new Engine(lists,contexts,JSON.parse(read('fr-morph.json')));
}
