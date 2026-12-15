// À lancer une seule fois dans Looking Glass pour passer à la version 6.0.
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export async function activer() {
    const e = Main.extensionManager.lookup('ghosttype@local');
    if (!e?.stateObj || e.state !== 1) throw Error('Active d’abord GhostType.');
    const previous = e.stateObj;
    if (previous.revision === 12 && previous.ready) return 'GhostType 6.0 déjà actif';
    const module = await import(e.dir.get_child('extension.js').get_uri()+'?v=12');
    const current = new module.default({...e.metadata, version:12,dir:e.dir,path:e.path});
    previous.disable();
    try {
        e.stateObj = current;
        current.enable();
        await current.loading;
        if (!current.ready) throw Error('Chargement interrompu');
        return 'GhostType 6.0 actif';
    } catch (error) {
        try { current.disable(); } catch {}
        e.stateObj = previous;
        previous.enable();
        throw error;
    }
}
