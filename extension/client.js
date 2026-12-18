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
        if (!gjs) throw Error('GJS not found');
        this.child=Gio.Subprocess.new([gjs,'-m',dir.get_child('worker.js').get_path()],
            Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDOUT_PIPE);
        try {
            const fd=this.child.get_stdout_pipe().get_fd();
            this.output=this.child.get_stdin_pipe();
            GLibUnix.set_fd_nonblocking(fd,true);
            GLibUnix.set_fd_nonblocking(this.output.get_fd(),true);
            // The process owns the descriptor. Keep one listener for its lifetime, even when a
            // line arrives in chunks.
            this.input=GLib.IOChannel.unix_new(fd);
            this.input.set_line_term('\n',1);
            const conditions=GLib.IOCondition.IN | GLib.IOCondition.HUP | GLib.IOCondition.ERR;
            this.watch=GLibUnix.fd_add_full(GLib.PRIORITY_DEFAULT,fd,conditions,()=>{
                try { this._receive(); } catch { this._fail(); }
                return this.watch ? GLib.SOURCE_CONTINUE : GLib.SOURCE_REMOVE;
            });
        } catch {
            this.close();
            throw Error('Cannot connect to the engine');
        }
    }

    _receive() {
        const [status,line]=this.input.read_line();
        if (status===GLib.IOStatus.AGAIN) return;
        if (status!==GLib.IOStatus.NORMAL || !line.endsWith('\n')) throw Error('Engine stopped');
        const result=JSON.parse(line);
        if (!this.ready) {
            if (!result.ready) throw Error('Startup interrupted');
            this.ready=true;
            this.loaded();
        } else {
            if (!this.busy || !Object.hasOwn(result,'answer')) throw Error('Unexpected response');
            const finish=this.inFlight;
            this.inFlight=null;
            this.busy=false;
            this.onStorage?.(result.storageFailed===true);
            this.onGenerator?.(result.generatorFailed===true);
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
            delete this.queue.votes;
            this.queue.reset=true;
        }
        this.persist=settings.persist;
        this._flush();
    }

    clear() {
        delete this.queue.learn;
        delete this.queue.learnScope;
        delete this.queue.votes;
        this.queue.clear=true;
        if (this.persist) this.queue.erase=true;
        this._flush();
    }

    learn(text,scope) {
        this.queue.learn=text;
        this.queue.learnScope=scope;
        this._flush();
    }

    record(text,insert,accepted,scope) {
        const votes=this.queue.votes??=[];
        if (votes.length>=8) votes.shift();
        votes.push({text,insert,accepted,scope});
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

    // Allow one request in flight. During rapid typing, keep only the latest pending prediction
    // and preserve all settings changes.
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
            // Custom phrases can exceed the pipe capacity.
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
