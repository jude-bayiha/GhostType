#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
base="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions"
HOME=$(mktemp -d)
export HOME
cleanup_test_home() {
    # The portal and Mesa cache may still be writing.
    for i in {1..30}; do
        if ! mountpoint -q "$HOME/run/doc" &&
            rm -rf --one-file-system -- "$HOME" 2>/dev/null; then return 0; fi
        sleep 0.1
    done
    echo "Could not remove temporary profile $HOME" >&2
    return 1
}
trap cleanup_test_home EXIT
export XDG_RUNTIME_DIR="$HOME/run" XDG_DATA_HOME="$HOME/data" XDG_CONFIG_HOME="$HOME/config" XDG_CACHE_HOME="$HOME/cache" XDG_STATE_HOME="$HOME/state" XDG_SESSION_TYPE=wayland
unset WAYLAND_DISPLAY DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS GNOME_SHELL_SESSION_MODE SESSION_MANAGER IBUS_ADDRESS
export LIBGL_ALWAYS_SOFTWARE=1 GSETTINGS_BACKEND=keyfile GTK_A11Y=none
mkdir -m 700 "$XDG_RUNTIME_DIR"
extensions="$XDG_DATA_HOME/gnome-shell/extensions"
mkdir -p "$extensions/demo@local"
mkdir "$HOME/ghosttype@local"
export GT_UPGRADE="${1:-60}"
if [[ $GT_UPGRADE == 60 ]]; then
    git archive v6.0:extension | tar -xf - -C "$HOME/ghosttype@local"
elif [[ $GT_UPGRADE == 43 ]]; then
    git archive v4.3:extension | tar -xf - -C "$HOME/ghosttype@local"
elif [[ $GT_UPGRADE == 40 ]]; then
    git archive v4.0:extension | tar -xf - -C "$HOME/ghosttype@local"
elif [[ $GT_UPGRADE == 32 ]]; then
    git archive v3.2:extension | tar -xf - -C "$HOME/ghosttype@local"
else
    unzip -q .build/v1.zip -d "$HOME/ghosttype@local"
fi
if [[ $GT_UPGRADE == 2 ]]; then unzip -q .build/v2.zip -d "$HOME/v2"; fi
if [[ $GT_UPGRADE == 31 ]]; then unzip -q .build/v31.zip -d "$HOME/v31"; fi
if [[ $GT_UPGRADE == 3 ]]; then unzip -q .build/v3.zip -d "$HOME/v3"; fi
glib-compile-schemas "$HOME/ghosttype@local/schemas"
cp -r extension "$HOME/next"
glib-compile-schemas --strict "$HOME/next/schemas"
if test -d "$base/accent-hold@griffit.gmail.com"; then cp -r "$base/accent-hold@griffit.gmail.com" "$extensions/"; fi
cd "$extensions/demo@local"
echo '{"name":"Test","description":"Local test","uuid":"demo@local","shell-version":["51"]}' > metadata.json
cat > extension.js <<'JS'
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
const wait = ms => new Promise(resolve=>GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, ()=>{resolve();return GLib.SOURCE_REMOVE;}));
export default class Demo extends Extension {
    enable(){this.run().catch(error=>console.error('GT_LOAD failed',error));}
    disable(){}
    async run(){
        await wait(4200);
        Gio.File.new_for_path(GLib.get_home_dir()+'/ghosttype@local').move(Gio.File.new_for_path(global.userdatadir+'/extensions/ghosttype@local'),0,null,null);
        global.settings.set_strv('enabled-extensions',[...global.settings.get_strv('enabled-extensions'),'ghosttype@local']);
        await wait(600);
        const code="const m=Main.extensionManager,u='ghosttype@local'; if(!m.lookup(u)) await m.loadExtension(m.createExtensionObject(u,Gio.File.new_for_path(global.userdatadir+'/extensions/'+u),2)); m.lookup(u).state===1";
        const parts=code.split(';');
        parts.push('return '+parts.pop());
        const run=new (async function(){}).constructor('Main','Gio','global',parts.join(';'));
        for(let i=0;i<2;i++)console.log('GT_LOAD',await run(Main,Gio,global));
        const e=Main.extensionManager.lookup('ghosttype@local');
        const previous={'32':5,'40':6,'43':7,'60':12}[GLib.getenv('GT_UPGRADE')];
        if (previous) await e.stateObj.loading;
        else await wait(1800);
        if (!e.stateObj.ready || (previous ? e.stateObj.revision!==previous : !!e.stateObj.revision))
            throw Error('Wrong starting version');
        const upgrade=async (dir,query)=>{
            const next=Gio.File.new_for_path(GLib.get_home_dir()+'/'+dir);
            const files=next.enumerate_children('standard::name',0,null);
            let file;
            while ((file=files.next_file(null))) {
                const name=file.get_name();
                if (name!=='schemas') next.get_child(name).copy(e.dir.get_child(name),Gio.FileCopyFlags.OVERWRITE,null,null);
            }
            files.close(null);
            if (dir==='next') {
                const target=e.dir.get_child('schemas');
                for (const name of ['org.gnome.shell.extensions.ghosttype.gschema.xml','gschemas.compiled']) {
                    const temp=target.get_child(name+'.new');
                    next.get_child('schemas').get_child(name).copy(temp,0,null,null);
                    temp.move(target.get_child(name),Gio.FileCopyFlags.OVERWRITE,null,null);
                }
            }
            if (dir==='next' && previous) {
                // Restart the worker while keeping the client already loaded by GNOME.
                const home=GLib.get_home_dir();
                GLib.file_set_contents(home+'/installed','ok');
                for (let i=0;i<100 && !GLib.file_test(home+'/restarted',GLib.FileTest.EXISTS);i++)
                    await wait(100);
                const cached=Main.extensionManager.lookup('ghosttype@local').stateObj;
                await cached.loading;
                const oldUI=await new Promise(resolve=>cached.engine.predict('Peux-tu changer la photo de ton pr',resolve));
                if (oldUI?.insert!=='ofil') throw Error('New worker failed to start');
                const check=text=>new Promise(resolve=>cached.engine.predict(text,resolve));
                const correction=await check('Il faut que tu fait');
                const topic=await check('Le clavier est cassé.\nJe vais changer mon cla');
                if (correction?.insert!=='fasses' || topic?.insert!=='vier')
                    throw Error('Cached client did not pick up the new worker or local paragraph setting');
                const generated=await check('Cet ordinateur ne f');
                if (generated?.insert!=='onctionne pas') throw Error('Cached client missed generator preference');
                console.log('GT_LOAD cached',cached.revision,oldUI.insert);
            }
            const loader=dir==='next' ? 'activate' : 'activer';
            const reload="await (await import(Main.extensionManager.lookup('ghosttype@local').dir.get_uri()+'/"+loader+".js"+query+"'))."+loader+"()";
            const change=new (async function(){}).constructor('Main','return '+reload);
            for(let i=0;i<2;i++)console.log('GT_LOAD',await change(Main));
        };
        if (GLib.getenv('GT_UPGRADE')==='2') await upgrade('v2','');
        if (GLib.getenv('GT_UPGRADE')==='3') await upgrade('v3','?v=3');
        if (GLib.getenv('GT_UPGRADE')==='31') await upgrade('v31','?v=4');
        await upgrade('next','?v=17');
        const gt=Main.extensionManager.lookup('ghosttype@local').stateObj;
        console.log("GT_LOAD result", gt.ready, gt.learn, JSON.stringify(Main.extensionManager._extensionOrder));
        const prediction=await new Promise(resolve=>gt.engine.predict('Je travaille ac',resolve));
        const train=await new Promise(resolve=>gt.engine.predict('Un billet de tr',resolve));
        if (!gt.generate || !gt.paragraphs) throw Error('Opted-in settings lost during upgrade');
        const expectedLearn=GLib.getenv('GT_OPT_OUT')!=='yes';
        if(gt.revision===17 && train?.insert==='ain' && gt.fixedDelay===null && prediction?.confidence==='high' && prediction?.insert==='tuellement' && gt.ready && gt.learn===expectedLearn && Main.extensionManager._extensionOrder.filter(x=>x==='ghosttype@local').length===1)
            GLib.file_set_contents(GLib.get_home_dir()+'/done','ok');
    }
}
JS
dbus-run-session -- bash -eu <<'SESSION'
if [[ ${GT_OPT_OUT:-} == yes ]]; then
    gsettings --schemadir "$HOME/ghosttype@local/schemas" set org.gnome.shell.extensions.ghosttype learn false
fi
gsettings --schemadir "$HOME/next/schemas" set org.gnome.shell.extensions.ghosttype paragraph-context true
gsettings --schemadir "$HOME/next/schemas" set org.gnome.shell.extensions.ghosttype local-generator true
gsettings set org.gnome.shell welcome-dialog-last-shown-version "99.0"
gsettings set org.gnome.shell enabled-extensions "['accent-hold@griffit.gmail.com','demo@local']"
gsettings set org.gnome.desktop.input-sources sources "[('xkb','us')]"
ibus-daemon --daemonize --panel disable --config disable --emoji-extension disable 2>/dev/null || true
gnome-shell --wayland --headless --no-x11 --virtual-monitor 1280x800 --wayland-display gt-test >"$HOME/log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" || true; grep -E "GT_LOAD|CRITICAL|JS ERROR|TypeError|@file:" "$HOME/log" || true' EXIT
for i in {1..350}; do
  if ! kill -0 "$pid" 2>/dev/null; then exit 1; fi
  if test -f "$HOME/installed" && ! test -f "$HOME/restarted"; then
    gnome-extensions disable ghosttype@local
    sleep 0.4
    gnome-extensions enable ghosttype@local
    sleep 0.4
    touch "$HOME/restarted"
  fi
  if test -f "$HOME/done"; then break; fi
  sleep 0.12
done
gnome-extensions info ghosttype@local | grep "State: ACTIVE"
test -f "$HOME/done" && echo "GT_LOAD file OK" || exit 2
SESSION
