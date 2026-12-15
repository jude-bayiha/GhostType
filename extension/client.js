import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GLibUnix from 'gi://GLibUnix';

const encoder=new TextEncoder();

export class Client {
    constructor(dir,onError) {
        this.onError=onError;
        this.cancel=new Gio.Cancellable();
        this.queue={};
        this.loading=new Promise(resolve=>this.loaded=resolve);
        const gjs=GLib.find_program_in_path('gjs');
        if (!gjs) throw Error('GJS introuvable');
        this.child=Gio.Subprocess.new([gjs,'-m',dir.get_child('worker.js').get_path()],
            Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDOUT_PIPE);
        try {
            const fd=this.child.get_stdout_pipe().get_fd();
            this.output=this.child.get_stdin_pipe();
            GLibUnix.set_fd_nonblocking(fd,true);
            GLibUnix.set_fd_nonblocking(this.output.get_fd(),true);
            // Le processus reste propriétaire du descripteur. Un seul écouteur
            // pour sa durée de vie, même si une ligne arrive en plusieurs fois.
            this.input=GLib.IOChannel.unix_new(fd);
            this.input.set_line_term('\n',1);
            const conditions=GLib.IOCondition.IN | GLib.IOCondition.HUP | GLib.IOCondition.ERR;
            this.watch=GLibUnix.fd_add_full(GLib.PRIORITY_DEFAULT,fd,conditions,()=>{
                try { this._receive(); } catch { this._fail(); }
                return this.watch ? GLib.SOURCE_CONTINUE : GLib.SOURCE_REMOVE;
            });
        } catch {
            this.close();
            throw Error('Connexion au moteur impossible');
        }
    }

    _receive() {
        const [status,line]=this.input.read_line();
        if (status===GLib.IOStatus.AGAIN) return;
        if (status!==GLib.IOStatus.NORMAL || !line.endsWith('\n')) throw Error('Moteur arrêté');
        const result=JSON.parse(line);
        if (!this.ready) {
            if (!result.ready) throw Error('Démarrage interrompu');
            this.ready=true;
            this.loaded();
        } else {
            if (!this.busy || !Object.hasOwn(result,'answer')) throw Error('Réponse inattendue');
            const finish=this.inFlight;
            this.inFlight=null;
            this.busy=false;
            this.onStorage?.(result.storageFailed===true);
            finish?.(result.answer);
        }
        this._flush();
    }

    configure(settings) {
        this.queue.settings=settings;
        if (this.persist && settings.persist===false) this.queue.erase=true;
        if (this.persist!==settings.persist || !settings.learn) {
            delete this.queue.learn;
            delete this.queue.learnScope;
            this.queue.reset=true;
        }
        this.persist=settings.persist;
        this._flush();
    }

    clear() {
        delete this.queue.learn;
        delete this.queue.learnScope;
        this.queue.clear=true;
        if (this.persist) this.queue.erase=true;
        this._flush();
    }

    learn(text,scope) {
        this.queue.learn=text;
        this.queue.learnScope=scope;
        this._flush();
    }

    predict(text,callback,scope) {
        this.queue.text=text;
        this.queue.scope=scope;
        this.callback=callback;
        this._flush();
    }

    discard() {
        delete this.queue.text;
        delete this.queue.scope;
        this.callback=null;
        this.inFlight=null;
    }

    // Une seule requête en vol. Pendant un pic de saisie, seule la dernière
    // prédiction en attente reste utile. Les changements de réglages sont conservés.
    _flush() {
        if (!this.ready || this.busy || this.writing || !Object.keys(this.queue).length) return;
        this.busy=true;
        const request=this.queue;
        this.queue={};
        this.inFlight=this.callback;
        this.callback=null;
        try {
            const bytes=encoder.encode(JSON.stringify(request)+'\n');
            let sent=0;
            try {
                sent=this.output.write_nonblocking(bytes,null);
            } catch (e) {
                if (!e.matches(Gio.IOErrorEnum,Gio.IOErrorEnum.WOULD_BLOCK)) throw e;
            }
            if (sent===bytes.length) return;
            // Les expressions personnalisées peuvent dépasser la taille du tube.
            this.writing=true;
            this.output.write_all_async(bytes.subarray(sent),GLib.PRIORITY_DEFAULT,this.cancel,(stream,res)=>{
                try {
                    stream.write_all_finish(res);
                    this.writing=false;
                    this._flush();
                } catch { this._fail(); }
            });
        } catch { this._fail(); }
    }

    _fail() {
        if (this.cancel.is_cancelled()) return;
        this.close();
        this.onError();
    }

    close() {
        if (this.cancel.is_cancelled()) return;
        this.ready=false;
        this.discard();
        this.queue={};
        if (this.watch) GLib.source_remove(this.watch);
        this.watch=0;
        this.cancel.cancel();
        this.child.force_exit();
        this.loaded();
    }
}
