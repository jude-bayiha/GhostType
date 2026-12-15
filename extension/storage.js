// L’accès au disque reste dans le processus linguistique. Les identifiants
// persistants ne contiennent pas le nom de la fenêtre ou celui du document.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

export const stableScope=id=>typeof id==='string' && /^[a-f0-9]{64}$/.test(id);
const flags=Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS;
const info='standard::type,standard::size,unix::mode';

export class Storage {
    constructor() {
        const root=Gio.File.new_for_path(GLib.get_user_state_dir());
        this.dir=root.get_child('ghosttype');
        this.file=this.dir.get_child('habits.json');
    }

    _check(create) {
        if (!this.dir.query_exists(null)) {
            if (!create) return false;
            if (GLib.mkdir_with_parents(this.dir.get_path(),0o700)!==0) throw Error('Dossier indisponible');
        }
        const metadata=this.dir.query_info(info,flags,null);
        if (metadata.get_file_type()!==Gio.FileType.DIRECTORY ||
            (metadata.get_attribute_uint32('unix::mode')&0o077)) throw Error('Dossier non privé');
        return true;
    }

    remove() {
        if (this._check(false) && this.file.query_exists(null)) this.file.delete(null);
    }

    save(habits) {
        const rows=[];
        for (const {scope,phrase,count} of habits.recent.values())
            if (stableScope(scope) && count>=2) rows.push([scope,phrase,count]);
        if (!rows.length) { this.remove(); return; }
        this._check(true);
        const bytes=new TextEncoder().encode(JSON.stringify({version:1,rows}));
        this.file.replace_contents(bytes,null,false,
            Gio.FileCreateFlags.PRIVATE | Gio.FileCreateFlags.REPLACE_DESTINATION,null);
    }

    load(engine) {
        if (!this._check(false) || !this.file.query_exists(null)) return;
        const metadata=this.file.query_info(info,flags,null);
        if (metadata.get_file_type()!==Gio.FileType.REGULAR || metadata.get_size()>1024*1024 ||
            (metadata.get_attribute_uint32('unix::mode')&0o077)) throw Error('Fichier incompatible');
        const [,bytes]=this.file.load_contents(null);
        const data=JSON.parse(new TextDecoder().decode(bytes));
        if (data?.version!==1 || !Array.isArray(data.rows) || data.rows.length>engine.habits.limit)
            throw Error('Mémoire incompatible');
        const seen=new Set();
        for (const row of data.rows) {
            if (!Array.isArray(row) || row.length!==3) throw Error('Ligne incompatible');
            const [scope,phrase,count]=row;
            if (!stableScope(scope) || !Number.isInteger(count) || count<2 || count>999 ||
                typeof phrase!=='string' || !engine.canRemember(phrase) || seen.has(scope+phrase))
                throw Error('Groupe incompatible');
            seen.add(scope+phrase);
        }
        for (const [scope,phrase,count] of data.rows) engine.habits.add(scope,phrase,count);
    }
}
