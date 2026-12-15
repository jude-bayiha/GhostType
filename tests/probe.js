// Ce module est injecté uniquement dans la copie de test de l’extension.
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
const wait = ms=>new Promise(resolve=>GLib.timeout_add(GLib.PRIORITY_DEFAULT,ms,()=>{resolve();return GLib.SOURCE_REMOVE;}));
export async function probe(instance) {
    if (GLib.getenv('GT_TEST_SESSION') !== 'isolated') return;

    await wait(25); // Le test est injecté au début de enable().
    if (!instance.learn) throw Error('Apprentissage inactif par défaut');
    if (instance.fixedDelay!==null) throw Error('Le délai adaptatif devrait être actif');
    const measure={};
    const update=instance._update.bind(instance);
    instance._update=()=>{
        const previous=instance.pending?.latest;
        const start=GLib.get_monotonic_time();
        measure.duringUpdate=start;
        try { update(); } finally { measure.duringUpdate=0; }
        if (instance.pending?.latest && previous!==instance.pending.latest) measure.start=start;
    };
    const show=instance._show.bind(instance);
    let lagged=false;
    instance._show=(result,previousRect)=>{
        measure.synchronous=!!measure.duringUpdate;
        measure.elapsed=(GLib.get_monotonic_time()-(measure.duringUpdate || measure.start))/1000;
        measure.confidence=result.confidence;
        if (previousRect && instance.from.before==='je voulais te demander' && !lagged) {
            // Simuler une position de curseur transmise après le texte dans
            // la seule session de test. Le premier mot vient d’être validé.
            const latest=instance.im._cursorRect;
            instance.im._cursorRect=previousRect;
            try { show(result,previousRect); }
            finally { instance.im._cursorRect=latest; }
            lagged=true;
        } else show(result,previousRect);
    };
    const verify=(confidence,ms)=>{
        if (measure.confidence!==confidence || !(measure.elapsed>=ms-1))
            throw Error('Délai ou niveau incorrect '+JSON.stringify(measure));
        console.log('GT_DELAY',confidence,ms,measure.elapsed);
    };

    const keyboard=global.stage.context.get_backend().get_default_seat().create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
    await wait(4500);
    Main.overview.hide(); await wait(750);
    for(let i=0;i<50 && global.display.focus_window?.get_title() !== 'GhostType-Test';i++) { if(i%10===0)console.log("GT_WIN",global.get_window_actors().map(a=>a.meta_window.get_title()),Main.overview.visible,global.display.focus_window?.get_title(),Main.modalCount); const w=global.get_window_actors().find(a=>a.meta_window.get_title()==="GhostType-Test"); if(w)Main.activateWindow(w.meta_window); await wait(100); }
    await wait(550);
    if(global.display.focus_window?.get_title() !== 'GhostType-Test') throw Error('Champ de test introuvable');
    const key=async sym=>{ sym = ({"c":46,"j":36,"e":18," ":57,"v":47,"o":24,"u":22,"l":38,"a":30,"i":23,"s":31,"t":20,"d":32,"m":50})[String.fromCharCode(sym)]??106;
        keyboard.notify_key(GLib.get_monotonic_time(),sym,Clutter.KeyState.PRESSED);
        await wait(35);
        keyboard.notify_key(GLib.get_monotonic_time(),sym,Clutter.KeyState.RELEASED);
        await wait(60);
    };
    Main.overview.hide(); await wait(450);
    const report=()=>console.log('GT_TEST',instance.enabled,Main.modalCount,Main.overview.visible,Main.sessionMode.isLocked,global.display.focus_window?.get_gtk_application_id(),global.display.focus_window?.get_wm_class(),instance.im._currentSource?.type,instance.im.hasPreedit(),instance.ready,!!instance.context,!!instance.im._context,!!instance.im.currentFocus, instance._eligible(),instance.im.content_purpose,instance.im.content_hints,JSON.stringify(instance.im.getSurroundingText()),JSON.stringify(instance.im._cursorRect),instance.ghost,instance.label.visible);
    const webkit=GLib.getenv('GT_TOOLKIT')==='webkit';
    const echo=async c=>{
        if (webkit) GLib.file_set_contents(GLib.get_home_dir()+'/character',c);
        else instance.im.commit(c);
    };
    report();
    await key(106);
    await wait(150);
    if(!instance.im.getSurroundingText()[0]) {
        console.log('GT_TEST saisie simulée',webkit?'WebKit':'im.commit');
        for(const c of 'je voulais te dem') {
            await key(c.charCodeAt(0));
            await echo(c);
            await wait(50);
        }
    } else for(const c of 'e voulais te dem') await key(c.charCodeAt(0));
    await wait(420);
    report();
    if (webkit && !instance.im.getSurroundingText()[0] && !instance.label.visible) {
        GLib.file_set_contents(GLib.get_home_dir()+'/unsupported','WebKit ne transmet pas le texte');
        return;
    }
    if (!instance.label.visible || instance.ghost!=='ander si tu étais disponible demain') throw Error('Aperçu incorrect');
    const send = async (code, state) => {
        keyboard.notify_key(GLib.get_monotonic_time(),code,state);
        await wait(80);
    };
    await send(56,Clutter.KeyState.PRESSED);
    await key(Clutter.KEY_Right);
    await send(56,Clutter.KeyState.RELEASED);
    await wait(400);
    report();
    if (instance.im.getSurroundingText()[0]!=='je voulais te demander') throw Error('Validation du mot incorrecte');
    if (!instance.label.visible || !instance.ghost || instance.rect?.x!==instance.im._cursorRect?.x)
        throw Error('Suite perdue après changement tardif du rectangle');
    if (lagged) console.log('GT_CURSOR_OK');
    const tab = async () => {
        await send(15,Clutter.KeyState.PRESSED);
        await send(15,Clutter.KeyState.RELEASED);
    };
    await tab();
    await wait(320);
    report();
    if (instance.label.visible || instance.im.getSurroundingText()[0]!=='je voulais te demander si tu étais disponible demain') throw Error('Texte final incorrect');
    const typeEnd = async (start,last) => {
        instance.im.commit(start);
        await wait(120);
        const before=instance.im.getSurroundingText()[0];
        await key(last.charCodeAt(0));
        if(instance.im.getSurroundingText()[0]===before) await echo(last);
        await wait(300);
        report();
    };
    await typeEnd('. Peux-tu m’apprendre à jouer au foo','t');
    if (instance.ghost!=='ball') throw Error('Complétion du sport incorrecte');
    await key(Clutter.KEY_Right);
    await wait(300);
    report();
    if (!instance.im.getSurroundingText()[0].endsWith('football') || instance.label.visible) throw Error('Nouvelle proposition après validation');
    await typeEnd('. Un problem','e');
    if (!instance.im.getSurroundingText()[0].endsWith('probleme') || instance.replace!=='probleme') throw Error('Correction prématurée ou absente');
    await tab();
    await wait(300);
    report();
    // Qt peut conserver le cache GNOME si le remplacement garde le même nombre de caractères.
    // On vérifie le champ après la frappe suivante ainsi que sa valeur réelle dans session.sh.
    if (instance.label.visible) throw Error('Aperçu encore affiché');
    await typeEnd('. Un problem','e');
    await send(1,Clutter.KeyState.PRESSED);
    await send(1,Clutter.KeyState.RELEASED);
    await wait(200);
    if (!instance.im.getSurroundingText()[0].endsWith('Un problème. Un probleme') || instance.label.visible)
        throw Error('Échap a modifié le texte ou laissé un aperçu');
    console.log('GT_TEST correction ignorée');
    await typeEnd('. Je travaille a','c');
    if (instance.ghost!=='tuellement') throw Error('Aperçu trop tardif');
    verify('high',15);
    if (['gtk3','gtk4'].includes(GLib.getenv('GT_TOOLKIT'))) {
        const initial=instance.stats.shown;
        if (!instance.prepared?.expected.before.endsWith('Je travaille act'))
            throw Error('Suite non préparée');
        const old=instance.im.getSurroundingText()[0];
        await key('t'.charCodeAt(0));
        // Comme pour les autres frappes de ce scénario, le clavier
        // virtuel peut ne pas avoir inséré le caractère dans le champ.
        if (instance.im.getSurroundingText()[0]===old) await echo('t');
        for (let i=0;i<25 && !instance.from?.before.endsWith('Je travaille act');i++) await wait(10);
        if (instance.im.getSurroundingText()[0]!==old+'t') throw Error('Lettre t absente du champ');
        if (instance.ghost!=='uellement' || !measure.synchronous || instance.stats.shown!==initial)
            throw Error('Suite anticipée non réutilisée '+JSON.stringify({measure,initial,shown:instance.stats.shown,ghost:instance.ghost}));
        console.log('GT_PREPARED_OK',measure.elapsed);
    }
    await tab();
    await wait(250);
    if (!instance.im.getSurroundingText()[0].endsWith('Je travaille actuellement')) throw Error('Mauvaise suite après ac');
    console.log('GT_TEST préfixe ac validé');
    const toolkit=GLib.getenv('GT_TOOLKIT');
    if (toolkit!=='webkit') {
        // Le champ rend la nouvelle valeur disponible sans émettre un second
        // signal. Le client doit ignorer le cache ancien puis récupérer seul.
        instance.im.commit('. Je travaille a');
        await wait(200);
        const before=instance.im.getSurroundingText()[0];
        const original=instance._update;
        let silent=true;
        instance._update=()=>{ if (!silent) original(); };
        await key('c'.charCodeAt(0));
        if (instance.im.getSurroundingText()[0]===before) await echo('c');
        silent=false;
        await wait(300);
        instance._update=original;
        if (instance.ghost!=='tuellement') throw Error('Texte tardif oublié');
        console.log('GT_LATE_OK');
        instance._cancel();
    }
    if (['gtk3','gtk4'].includes(toolkit)) {
        const counts=instance.stats;
        if (counts.accepted!==5 || counts.escaped!==1 || counts.completed!==4 ||
            counts.shown<6 || counts.saved<=0) throw Error('Compteurs incorrects '+JSON.stringify(counts));
        console.log('GT_STATS',JSON.stringify(counts));
        await typeEnd('. Un billet de tr','a');
        if (instance.ghost!=='in') throw Error('Contexte de voyage perdu');
        await tab();
        await wait(250);
        if (!instance.im.getSurroundingText()[0].endsWith('Un billet de train'))
            throw Error('Erreur de validation sémantique');
        await typeEnd('. Je veux jouer au pi','a');
        if (instance.replace!=='au pia' || instance.ghost!=='du piano')
            throw Error('Correction de groupe absente');
        await send(1,Clutter.KeyState.PRESSED);
        await send(1,Clutter.KeyState.RELEASED);
        if (!instance.im.getSurroundingText()[0].endsWith('jouer au pia'))
            throw Error('Le refus a modifié le complément');
        await typeEnd('. Je veux jouer au pi','a');
        await tab();
        await wait(300);
        if (!instance.im.getSurroundingText()[0].endsWith('jouer du piano'))
            throw Error('Le groupe corrigé est incorrect');
        console.log('GT_SEMANTICS_OK');
        await typeEnd('. Le problème act','u');
        if (instance.ghost!=='el') throw Error('Aperçu standard absent');
        verify('normal',30);
        await typeEnd('. Je veux ac','t');
        if (instance.ghost!=='iver') throw Error('Aperçu ambigu absent');
        verify('low',60);
        instance.cfg.set_int('delay',750);
        instance.cfg.set_boolean('adaptive-delay',false);
        await typeEnd('. Je travaille a','c');
        if (instance.label.visible) throw Error('Délai fixe ignoré');
        await wait(550);
        if (instance.ghost!=='tuellement') throw Error('Délai fixe interrompu');
        verify('high',750);
        if (instance.prepared) throw Error('Anticipation malgré un délai fixe');
        await typeEnd('. Je travaille a','c');
        instance.cfg.set_boolean('adaptive-delay',true);
        await wait(550);
        if (instance.label.visible || instance.displayTimer) throw Error('Ancien aperçu non annulé');
        // L’observation doit passer par une vraie frappe suivie d’un retour
        // du champ, alors que le texte dépasse déjà 160 caractères.
        await typeEnd('. nous aimons les chats',' ');
        const scope=instance.applications.get('org.example.ghosttypetest');
        const learned=()=>new Promise(resolve=>instance.engine.predict('nous aimons les c',
            answer=>resolve(answer?.insert==='hats'),scope));
        if (!scope || await learned()) throw Error('Apprentissage prématuré');
        await typeEnd('. nous aimons les chats',' ');
        if (!await learned()) throw Error('Groupe répété absent');
        const menuItems=instance.indicator.menu._getMenuItems();
        const learning=menuItems.find(item=>item.label?.text==='Apprentissage local par application');
        if (!learning?.state) throw Error('Interrupteur inactif');
        learning.toggle();
        await wait(100);
        if (instance.learn || instance.prepared) throw Error('Désactivation incomplète');
        learning.toggle();
        await wait(100);
        if (!instance.learn || await learned()) throw Error('Habitude conservée après désactivation');
        console.log('GT_LEARN_OK');
        if (toolkit==='gtk4') {
            instance.cfg.set_boolean('persist',true);
            await wait(100);
            for (let i=0;i<2;i++) await typeEnd('. nous aimons les chats',' ');
            const stable=instance.applications.get('org.example.ghosttypetest');
            if (!/^[a-f0-9]{64}$/.test(stable)) throw Error('Empreinte absente');
            const path=GLib.get_user_state_dir()+'/ghosttype/habits.json';
            if (!GLib.file_test(path,GLib.FileTest.IS_REGULAR)) throw Error('Aucune sauvegarde');
            instance._start();
            await instance.loading;
            const restored=()=>new Promise(resolve=>instance.engine.predict('nous aimons les c',
                answer=>resolve(answer?.insert==='hats'),stable));
            if (!await restored()) throw Error('Échec de la restauration');
            instance._forget();
            if (await restored() || GLib.file_test(path,GLib.FileTest.EXISTS))
                throw Error('Effacement incomplet');
            instance.cfg.set_boolean('persist',false);
            console.log('GT_STORAGE_OK');
        }
        if (GLib.getenv('GT_ACCENT')==='yes') {
            const hold=Main.extensionManager.lookup('accent-hold@griffit.gmail.com').stateObj._pressHold;
            for (const [nav,confirm] of [[18,17],[106,30]]) {
                instance.im.commit('. test ');
                await wait(150);
                const old=instance.im.getSurroundingText()[0];
                await send(18,Clutter.KeyState.PRESSED);
                if (instance.im.getSurroundingText()[0]===old) await echo('e');
                await wait(270);
                await send(18,Clutter.KeyState.RELEASED);
                if (!hold._popup) throw Error('Menu des accents absent');
                await send(nav,Clutter.KeyState.PRESSED);
                await send(nav,Clutter.KeyState.RELEASED);
                const variant=hold._machine.candidates[1];
                if (hold._machine.index!==1) throw Error('Navigation incorrecte');
                await send(confirm,Clutter.KeyState.PRESSED);
                await send(confirm,Clutter.KeyState.RELEASED);
                await wait(150);
                if (hold._popup || instance.im.getSurroundingText()[0]!==old+variant)
                    throw Error('Variante non validée ou caractère de validation inséré');
                console.log('GT_ACCENT_OK',nav,confirm,variant);
            }
        }
        await typeEnd('. Je vais ','a');
        if (instance.ghost!=='à' || instance.replace!=='a') throw Error('Proposition accentuée absente');
        await tab();
        await wait(200);
        if (!instance.im.getSurroundingText()[0].endsWith('Je vais à')) throw Error('Validation de à');
        GLib.file_set_contents(GLib.get_home_dir()+'/middle','ok');
        await wait(250);
        const before=instance.im.getSurroundingText()[0];
        await key('c'.charCodeAt(0));
        if (instance.im.getSurroundingText()[0]===before) await echo('c');
        await wait(220);
        if (instance.ghost!=='tuellement' || instance.from.inline) throw Error('Aperçu avant la virgule incorrect');
        await tab();
        await wait(250);
        if (instance.im.getSurroundingText()[0]!=='Je travaille actuellement, ici.') throw Error('Texte à droite endommagé');
        console.log('GT_TEST texte après le curseur intact');
    }
    if (['gtk4','gtk3','qt'].includes(toolkit)) {
        GLib.file_set_contents(GLib.get_home_dir()+'/sensitive','ok');
        await wait(600);
        if (instance._eligible()) throw Error('Champ sensible accepté');
        console.log('GT_TEST champ sensible exclu');
    }
    const statsMenu=instance.indicator.menu._getMenuItems().find(
        item=>item.label?.text==='Statistiques de la session')?.menu;
    if (!statsMenu) throw Error('Menu de statistiques absent');
    statsMenu.open(false);
    const rows=statsMenu._getMenuItems();
    if (rows[0].label.text!==instance.stats.lines()[0]) throw Error('Compteurs non actualisés');
    rows.at(-1).activate(null);
    if (instance.stats.shown || instance.stats.saved) throw Error('Remise à zéro incomplète');
    console.log('GT_STATS reset OK');
    GLib.file_set_contents(GLib.get_home_dir()+'/done','ok');
}
