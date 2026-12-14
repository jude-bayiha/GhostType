#!/bin/bash
set -eu
base="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions"
export HOME=$(mktemp -d)
trap 'rm -rf -- "$HOME"' EXIT
export XDG_RUNTIME_DIR="$HOME/run" XDG_DATA_HOME="$HOME/data" XDG_CONFIG_HOME="$HOME/config" XDG_CACHE_HOME="$HOME/cache" XDG_STATE_HOME="$HOME/state" XDG_SESSION_TYPE=wayland
unset WAYLAND_DISPLAY DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS GNOME_SHELL_SESSION_MODE SESSION_MANAGER IBUS_ADDRESS
export LIBGL_ALWAYS_SOFTWARE=1 GSETTINGS_BACKEND=keyfile GTK_A11Y=none
mkdir -m 700 "$XDG_RUNTIME_DIR"
extensions="$XDG_DATA_HOME/gnome-shell/extensions"
mkdir -p "$extensions/demo@local"
cp -r "$base/ghosttype@local" "$HOME/"
cp -r "$base/accent-hold@griffit.gmail.com" "$extensions/"
cd "$extensions/demo@local"
echo '{"name":"Essai","description":"Essai local","uuid":"demo@local","shell-version":["51"]}' > metadata.json
cat > extension.js <<'JS'
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
const wait = ms => new Promise(resolve=>GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, ()=>{resolve();return GLib.SOURCE_REMOVE;}));
export default class Demo extends Extension {
    enable(){this.run().catch(logError);}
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
        await wait(1800);
        const gt=Main.extensionManager.lookup('ghosttype@local').stateObj;
        console.log("GT_LOAD result", gt.ready, gt.learn, JSON.stringify(Main.extensionManager._extensionOrder));
        if(gt.ready && !gt.learn && Main.extensionManager._extensionOrder.filter(x=>x==='ghosttype@local').length===1)
            GLib.file_set_contents(GLib.get_home_dir()+'/done','ok');
    }
}
JS
dbus-run-session -- bash -eu <<'SESSION'
gsettings set org.gnome.shell welcome-dialog-last-shown-version "99.0"
gsettings set org.gnome.shell enabled-extensions "['accent-hold@griffit.gmail.com','demo@local']"
gsettings set org.gnome.desktop.input-sources sources "[('xkb','us')]"
ibus-daemon --daemonize --panel disable --config disable --emoji-extension disable 2>/dev/null || true
gnome-shell --wayland --headless --no-x11 --virtual-monitor 1280x800 --wayland-display gt-test >"$HOME/log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" || true; grep -E "GT_LOAD|CRITICAL|JS ERROR|TypeError|@file:" "$HOME/log" || true' EXIT
for i in {1..125}; do
  if ! kill -0 "$pid" 2>/dev/null; then exit 1; fi
  if test -f "$HOME/done"; then break; fi
  sleep 0.12
done
gnome-extensions info ghosttype@local | grep "State: ACTIVE"
test -f "$HOME/done" && echo "GT_LOAD file OK" || exit 2
SESSION
