// À lancer une seule fois dans Looking Glass pour passer à la version 5.2.
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export async function activer() {
    const e = Main.extensionManager.lookup('ghosttype@local');
    if (!e?.stateObj || e.state !== 1) throw Error('Active d’abord GhostType.');
    const previous = e.stateObj;
    if (previous.revision === 11 && previous.ready) return 'GhostType 5.2 déjà actif';
    const module = await import(e.dir.get_child('extension.js').get_uri()+'?v=11');
    const current = new module.default({...e.metadata, version:11,dir:e.dir,path:e.path});
    previous.disable();
    try {
        e.stateObj = current;
        current.enable();
        await current.loading;
        if (!current.ready) throw Error('Chargement interrompu');
        return 'GhostType 5.2 actif';
    } catch (error) {
        try { current.disable(); } catch {}
        e.stateObj = previous;
        previous.enable();
        throw error;
    }
}
