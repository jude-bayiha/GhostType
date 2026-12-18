// Run once in Looking Glass to switch to GhostType 6.3.
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export async function activate() {
    const e = Main.extensionManager.lookup('ghosttype@local');
    if (!e?.stateObj || e.state !== 1) throw Error('Enable GhostType first.');
    const previous = e.stateObj;
    if (previous.revision === 15 && previous.ready) return 'GhostType 6.3 is already active';
    const module = await import(e.dir.get_child('extension.js').get_uri()+'?v=15');
    const current = new module.default({...e.metadata, version:15,dir:e.dir,path:e.path});
    previous.disable();
    try {
        e.stateObj = current;
        current.enable();
        await current.loading;
        if (!current.ready) throw Error('Loading interrupted');
        return 'GhostType 6.3 is active';
    } catch (error) {
        try { current.disable(); } catch {}
        e.stateObj = previous;
        previous.enable();
        throw error;
    }
}
