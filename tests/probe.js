// Inject this module only into the test copy of the extension.
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
const wait = ms=>new Promise(resolve=>GLib.timeout_add(GLib.PRIORITY_DEFAULT,ms,()=>{resolve();return GLib.SOURCE_REMOVE;}));
export async function probe(instance) {
    if (GLib.getenv('GT_TEST_SESSION') !== 'isolated') return;

    await wait(25); // The test runs at the start of enable().
    if (!instance.learn) throw Error('Learning disabled by default');
    if (instance.fixedDelay!==null) throw Error('Adaptive delay should be enabled');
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
            // Simulate a cursor position arriving after the text in the isolated test session.
            // The first word was just accepted.
            const latest=instance.im._cursorRect;
            instance.im._cursorRect=previousRect;
            try { show(result,previousRect); }
            finally { instance.im._cursorRect=latest; }
            lagged=true;
        } else show(result,previousRect);
    };
    const verify=(confidence,ms)=>{
        if (measure.confidence!==confidence || !(measure.elapsed>=ms-1))
            throw Error('Wrong delay or confidence level '+JSON.stringify(measure));
        console.log('GT_DELAY',confidence,ms,measure.elapsed);
    };

    const keyboard=global.stage.context.get_backend().get_default_seat().create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
    await wait(4500);
    Main.overview.hide(); await wait(750);
    for(let i=0;i<50 && global.display.focus_window?.get_title() !== 'GhostType-Test';i++) { if(i%10===0)console.log("GT_WIN",global.get_window_actors().map(a=>a.meta_window.get_title()),Main.overview.visible,global.display.focus_window?.get_title(),Main.modalCount); const w=global.get_window_actors().find(a=>a.meta_window.get_title()==="GhostType-Test"); if(w)Main.activateWindow(w.meta_window); await wait(100); }
    await wait(550);
    if(global.display.focus_window?.get_title() !== 'GhostType-Test') throw Error('Test field not found');
    const key=async sym=>{ sym = ({"f":33,"r":19,"c":46,"j":36,"e":18," ":57,"v":47,"o":24,"u":22,"l":38,"a":30,"i":23,"s":31,"t":20,"d":32,"m":50})[String.fromCharCode(sym)]??106;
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
        console.log('GT_TEST simulated input',webkit?'WebKit':'im.commit');
        for(const c of 'je voulais te dem') {
            await key(c.charCodeAt(0));
            await echo(c);
            await wait(50);
        }
    } else for(const c of 'e voulais te dem') await key(c.charCodeAt(0));
    await wait(420);
    report();
    if (webkit && !instance.im.getSurroundingText()[0] && !instance.label.visible) {
        GLib.file_set_contents(GLib.get_home_dir()+'/unsupported','WebKit did not supply text');
        return;
    }
    if (!instance.label.visible || instance.ghost!=='ander si tu étais disponible demain') throw Error('Incorrect preview');
    const send = async (code, state) => {
        keyboard.notify_key(GLib.get_monotonic_time(),code,state);
        await wait(80);
    };
    await send(56,Clutter.KeyState.PRESSED);
    await key(Clutter.KEY_Right);
    await send(56,Clutter.KeyState.RELEASED);
    await wait(400);
    report();
    if (instance.im.getSurroundingText()[0]!=='je voulais te demander') throw Error('Incorrect word acceptance');
    if (!instance.label.visible || !instance.ghost || instance.rect?.x!==instance.im._cursorRect?.x)
        throw Error('Continuation lost after late cursor update');
    if (lagged) console.log('GT_CURSOR_OK');
    const tab = async () => {
        await send(15,Clutter.KeyState.PRESSED);
        await send(15,Clutter.KeyState.RELEASED);
    };
    await tab();
    await wait(320);
    report();
    if (instance.label.visible || instance.im.getSurroundingText()[0]!=='je voulais te demander si tu étais disponible demain') throw Error('Incorrect final text');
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
    if (instance.ghost!=='ball') throw Error('Incorrect sport completion');
    await key(Clutter.KEY_Right);
    await wait(300);
    report();
    if (!instance.im.getSurroundingText()[0].endsWith('football') || instance.label.visible) throw Error('Unexpected suggestion after acceptance');
    await typeEnd('. Un problem','e');
    if (!instance.im.getSurroundingText()[0].endsWith('probleme') || instance.replace!=='probleme') throw Error('Premature or missing correction');
    await tab();
    await wait(300);
    report();
    // Qt can leave the GNOME cache unchanged after a replacement. Check the field after
    // the next keystroke and verify its actual value in session.sh.
    if (instance.label.visible) throw Error('Preview still visible');
    await typeEnd('. Un problem','e');
    await send(1,Clutter.KeyState.PRESSED);
    await send(1,Clutter.KeyState.RELEASED);
    await wait(200);
    if (!instance.im.getSurroundingText()[0].endsWith('Un problème. Un probleme') || instance.label.visible)
        throw Error('Esc changed the text or left a preview visible');
    console.log('GT_TEST correction dismissed');
    await typeEnd('. Je travaille a','c');
    if (instance.ghost!=='tuellement') throw Error('Late preview');
    verify('high',15);
    if (['gtk3','gtk4'].includes(GLib.getenv('GT_TOOLKIT'))) {
        const initial=instance.stats.shown;
        if (!instance.prepared?.expected.before.endsWith('Je travaille act'))
            throw Error('Continuation not prefetched');
        const old=instance.im.getSurroundingText()[0];
        await key('t'.charCodeAt(0));
        // The virtual keyboard may have failed to insert this character, as with other keys in
        // this scenario.
        if (instance.im.getSurroundingText()[0]===old) await echo('t');
        for (let i=0;i<25 && !instance.from?.before.endsWith('Je travaille act');i++) await wait(10);
        if (instance.im.getSurroundingText()[0]!==old+'t') throw Error('Field is missing the letter t');
        if (instance.ghost!=='uellement' || !measure.synchronous || instance.stats.shown!==initial)
            throw Error('Prefetched continuation not reused '+JSON.stringify({measure,initial,shown:instance.stats.shown,ghost:instance.ghost}));
        console.log('GT_PREPARED_OK',measure.elapsed);
    }
    await tab();
    await wait(250);
    if (!instance.im.getSurroundingText()[0].endsWith('Je travaille actuellement')) throw Error('Incorrect continuation after ac');
    console.log('GT_TEST accepted prefix ac');
    const toolkit=GLib.getenv('GT_TOOLKIT');
    if (toolkit!=='webkit') {
        // The field exposes its new value without a second signal. The client must ignore stale
        // data and recover on its own.
        instance.im.commit('. Je travaille a');
        await wait(200);
        const before=instance.im.getSurroundingText()[0];
        const original=instance._update;
        const recovered=instance.stats.recovered;
        let silent=true;
        instance._update=()=>{ if (!silent) original(); };
        await key('c'.charCodeAt(0));
        if (instance.im.getSurroundingText()[0]===before) await echo('c');
        // The first accepted field snapshot arrives outside the old 180 ms budget.
        await wait(170);
        if (instance.ghost) throw Error('Preview appeared without a field update');
        silent=false;
        await wait(340);
        instance._update=original;
        if (instance.ghost!=='tuellement' || instance.stats.recovered!==recovered+1)
            throw Error('Late text update missed');
        console.log('GT_LATE_OK');
        instance._cancel();
        const unavailable=instance.stats.unavailable;
        instance._expect(instance._snapshot(),null,null,'x');
        await wait(740);
        if (instance.pending || instance.ghost || instance.refresh || instance.stats.unavailable!==unavailable+1)
            throw Error('A missing update must expire without guessing the field');
        console.log('GT_TIMEOUT_OK');
    }
    if (['gtk3','gtk4'].includes(toolkit)) {
        const counts=instance.stats;
        if (counts.accepted!==5 || counts.escaped!==1 || counts.completed!==4 ||
            counts.shown<6 || counts.saved<=0) throw Error('Incorrect counters '+JSON.stringify(counts));
        console.log('GT_STATS',JSON.stringify(counts));
        await typeEnd('. Un billet de tr','a');
        if (instance.ghost!=='in') throw Error('Lost travel context');
        await tab();
        await wait(250);
        if (!instance.im.getSurroundingText()[0].endsWith('Un billet de train'))
            throw Error('Failed to accept semantic suggestion');
        await typeEnd('. Je veux jouer au pi','a');
        if (instance.replace!=='au pia' || instance.ghost!=='du piano')
            throw Error('Missing phrase correction');
        await send(1,Clutter.KeyState.PRESSED);
        await send(1,Clutter.KeyState.RELEASED);
        if (!instance.im.getSurroundingText()[0].endsWith('jouer au pia'))
            throw Error('Dismissing the correction changed the complement');
        await typeEnd('. Je veux jouer au pi','a');
        await tab();
        await wait(300);
        if (!instance.im.getSurroundingText()[0].endsWith('jouer du piano'))
            throw Error('Incorrect phrase correction');
        console.log('GT_SEMANTICS_OK');
    }
    if (['gtk3','gtk4','qt','electron'].includes(toolkit)) {
        await typeEnd('. Vous avez envoye','r');
        if (instance.replace!=='envoyer' || instance.ghost!=='envoyé' ||
            !instance.im.getSurroundingText()[0].endsWith('Vous avez envoyer'))
            throw Error('The participle must remain a suggestion until accepted');
        await tab();
        await wait(250);
        // On Qt a replacement may reach the editor before its next
        // surrounding-text update. Check that next snapshot below and the
        // editor's actual textChanged signal independently in session.sh.
        const replaced=(original,corrected)=>{
            const after=instance.im.getSurroundingText()[0];
            if (instance.label.visible || !(after.endsWith(corrected) ||
                toolkit==='qt' && after.endsWith(original)))
                throw Error('Unexpected field or visible preview after Tab');
        };
        replaced('Vous avez envoyer','Vous avez envoyé');
        await typeEnd('. Les fenêtres sont ouver','t');
        if (!instance.im.getSurroundingText()[0].endsWith('Vous avez envoyé. Les fenêtres sont ouvert'))
            throw Error('Participle missing after the next editor update');
        if (instance.ghost!=='es' || instance.replace)
            throw Error('Missing feminine plural suffix');
        await key(Clutter.KEY_Right);
        await wait(250);
        if (!instance.im.getSurroundingText()[0].endsWith('Les fenêtres sont ouvertes'))
            throw Error('Incorrect adjective after Right');
        await typeEnd('. Les lettres que nous avons ecr','i');
        if (instance.replace!=='ecri' || instance.ghost!=='écrites' ||
            !instance.im.getSurroundingText()[0].endsWith('Les lettres que nous avons ecri'))
            throw Error('Expected an uncommitted accent and agreement correction');
        await tab();
        await wait(250);
        replaced('Les lettres que nous avons ecri','Les lettres que nous avons écrites');
        console.log('GT_FRENCH_OK');
        // Some fields only accept one line. Feed a multiline snapshot to
        // the real shell settings and worker, without creating learning events.
        const paragraph='Le clavier est cassé.\n'+'On reprend les documents. '.repeat(8)+'\nJe vais changer mon cla';
        for (const enabled of [true,false]) {
            instance.cfg.set_boolean('paragraph-context',enabled);
            await wait(100);
            const state=instance._snapshot([paragraph,paragraph.length,paragraph.length]);
            const value=await new Promise(resolve=>instance.engine.predict(state.passage??state.before,resolve));
            if (state.before.length!==160 || (value?.insert==='vier')!==enabled)
                throw Error('Unexpected paragraph context');
        }
        console.log('GT_CONTEXT_OK');
        instance.cfg.set_boolean('local-generator',true);
        await wait(150);
        await typeEnd('. Cet ordinateur ne ','f');
        if (!instance.im.getSurroundingText()[0].endsWith('Les lettres que nous avons écrites. Cet ordinateur ne f'))
            throw Error('Incorrect participle agreement after the next editor update');
        if (instance.ghost!=='onctionne pas' || instance.replace)
            throw Error('No generated suffix in the editor');
        await tab();
        await wait(250);
        if (!instance.im.getSurroundingText()[0].endsWith('Cet ordinateur ne fonctionne pas'))
            throw Error('Generated suffix was not committed correctly');
        instance.cfg.set_boolean('local-generator',false);
        console.log('GT_GENERATOR_OK');
    }
    if (['gtk3','gtk4'].includes(toolkit)) {
        await typeEnd('. Le problème act','u');
        if (instance.ghost!=='el') throw Error('Missing standard preview');
        verify('normal',30);
        await typeEnd('. Je veux ac','t');
        if (instance.ghost!=='iver') throw Error('Missing ambiguous preview');
        verify('low',60);
        instance.cfg.set_int('delay',750);
        instance.cfg.set_boolean('adaptive-delay',false);
        await typeEnd('. Je travaille a','c');
        if (instance.label.visible) throw Error('Fixed delay ignored');
        await wait(550);
        if (instance.ghost!=='tuellement') throw Error('Fixed delay interrupted');
        verify('high',750);
        if (instance.prepared) throw Error('Prefetch active with a fixed delay');
        await typeEnd('. Je travaille a','c');
        instance.cfg.set_boolean('adaptive-delay',true);
        await wait(550);
        if (instance.label.visible || instance.displayTimer) throw Error('Stale preview still visible');
        // Learn only after a real keystroke and field feedback, with more than 160 characters
        // already in the buffer.
        await typeEnd('. nous aimons les chats',' ');
        const scope=instance.applications.get('org.example.ghosttypetest');
        const learned=()=>new Promise(resolve=>instance.engine.predict('nous aimons les c',
            answer=>resolve(answer?.insert==='hats'),scope));
        if (!scope || await learned()) throw Error('Premature learning');
        await typeEnd('. nous aimons les chats',' ');
        if (!await learned()) throw Error('Missing repeated phrase');
        const menuItems=instance.indicator.menu._getMenuItems();
        const learning=menuItems.find(item=>item.label?.text==='Learn locally for each app');
        if (!learning?.state) throw Error('Inactive toggle');
        learning.toggle();
        await wait(100);
        if (instance.learn || instance.prepared) throw Error('Incomplete shutdown');
        learning.toggle();
        await wait(100);
        if (!instance.learn || await learned()) throw Error('Learned phrase retained after disabling learning');
        console.log('GT_LEARN_OK');
        if (toolkit==='gtk4') {
            const probe=word=>new Promise(resolve=>instance.engine.predict('Je prépare la '+word,
                answer=>resolve(answer?.insert),instance.applications.get('org.example.ghosttypetest')));
            for (let n=0;n<2;n++) {
                await typeEnd('. Je prépare la ré','u');
                if (instance.ghost!=='nion') throw Error('Missing contextual completion');
                await tab();
            }
            if (await probe('ré')!=='union') throw Error('No benefit from explicit acceptance');
            for (let n=0;n<2;n++) {
                await typeEnd('. Je prépare la ré','u');
                if (instance.ghost!=='nion') throw Error('Vote suppressed too early');
                await send(1,Clutter.KeyState.PRESSED);
                await send(1,Clutter.KeyState.RELEASED);
            }
            if (await probe('réu')) throw Error('Repeated dismissal ignored');
            instance._forget();
            if (await probe('réu')!=='nion') throw Error('Temporary decision survived reset');
            console.log('GT_VOTES_OK');
        }
        if (toolkit==='gtk4') {
            instance.cfg.set_boolean('persist',true);
            await wait(100);
            for (let i=0;i<2;i++) await typeEnd('. nous aimons les chats',' ');
            const stable=instance.applications.get('org.example.ghosttypetest');
            if (!/^[a-f0-9]{64}$/.test(stable)) throw Error('Missing application hash');
            const path=GLib.get_user_state_dir()+'/ghosttype/habits.json';
            if (!GLib.file_test(path,GLib.FileTest.IS_REGULAR)) throw Error('No saved phrases');
            // Only terminate the worker of this isolated test session.
            const priorWorker=instance.engine;
            priorWorker.child.force_exit();
            for (let i=0;i<60 && instance.engine===priorWorker;i++) await wait(50);
            if (instance.engine===priorWorker) throw Error('Worker was not replaced');
            await instance.loading;
            if (!instance.ready || instance.ghost || instance.pending)
                throw Error('Recovery did not discard pending input');
            console.log('GT_RECOVERY_OK');
            const restored=()=>new Promise(resolve=>instance.engine.predict('nous aimons les c',
                answer=>resolve(answer?.insert==='hats'),stable));
            if (!await restored()) throw Error('Restore failed');
            instance._forget();
            if (await restored() || GLib.file_test(path,GLib.FileTest.EXISTS))
                throw Error('Incomplete deletion');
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
                if (!hold._popup) throw Error('Missing accent menu');
                await send(nav,Clutter.KeyState.PRESSED);
                await send(nav,Clutter.KeyState.RELEASED);
                const variant=hold._machine.candidates[1];
                if (hold._machine.index!==1) throw Error('Incorrect navigation');
                await send(confirm,Clutter.KeyState.PRESSED);
                await send(confirm,Clutter.KeyState.RELEASED);
                await wait(150);
                if (hold._popup || instance.im.getSurroundingText()[0]!==old+variant)
                    throw Error('Variant not confirmed or confirmation key inserted');
                console.log('GT_ACCENT_OK',nav,confirm,variant);
            }
        }
        await typeEnd('. Je vais ','a');
        if (instance.ghost!=='à' || instance.replace!=='a') throw Error('Missing accented suggestion');
        await tab();
        await wait(200);
        if (!instance.im.getSurroundingText()[0].endsWith('Je vais à')) throw Error('Accepting à');
        GLib.file_set_contents(GLib.get_home_dir()+'/middle','ok');
        await wait(250);
        const before=instance.im.getSurroundingText()[0];
        await key('c'.charCodeAt(0));
        if (instance.im.getSurroundingText()[0]===before) await echo('c');
        await wait(220);
        if (instance.ghost!=='tuellement' || instance.from.inline) throw Error('Incorrect preview before the comma');
        await tab();
        await wait(250);
        if (instance.im.getSurroundingText()[0]!=='Je travaille actuellement, ici.') throw Error('Text after the cursor was modified');
        console.log('GT_TEST text after cursor preserved');
    }
    if (['gtk4','gtk3','qt'].includes(toolkit)) {
        GLib.file_set_contents(GLib.get_home_dir()+'/sensitive','ok');
        await wait(600);
        if (instance._eligible()) throw Error('Sensitive field accepted');
        console.log('GT_TEST sensitive field excluded');
    }
    const statsMenu=instance.indicator.menu._getMenuItems().find(
        item=>item.label?.text==='Session statistics')?.menu;
    if (!statsMenu) throw Error('Missing statistics menu');
    statsMenu.open(false);
    const rows=statsMenu._getMenuItems();
    if (rows[0].label.text!==instance.stats.lines()[0]) throw Error('Counters not updated');
    rows.at(-1).activate(null);
    if (instance.stats.shown || instance.stats.saved) throw Error('Incomplete reset');
    console.log('GT_STATS reset OK');
    GLib.file_set_contents(GLib.get_home_dir()+'/done','ok');
}
