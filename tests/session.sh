#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
accent="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/accent-hold@griffit.gmail.com"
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
export LIBGL_ALWAYS_SOFTWARE=1 GSETTINGS_BACKEND=keyfile
mkdir -m 700 "$XDG_RUNTIME_DIR"
dest="$XDG_DATA_HOME/gnome-shell/extensions/ghosttype@local"
mkdir -p "$dest"
cp -R extension/. "$dest"
if [ -f "$dest/metadata.json" ]; then glib-compile-schemas "$dest/schemas"; fi
cp tests/probe.js "$dest"
sed -i '1i import {probe} from "./probe.js";' "$dest/extension.js"
sed -i '/^    enable() {/a\        probe(this).catch(error=>{logError(error); GLib.file_set_contents(GLib.get_home_dir()+"/failed","probe");});' "$dest/extension.js"
# Check the actual preferences panel in the temporary profile.
sed -i '1i import GLib from "gi://GLib";' "$dest/prefs.js"
sed -i '/^        const save=toggle(memory/r tests/prefs-check.js' "$dest/prefs.js"
if test -d "$accent"; then
    cp -r "$accent" "$XDG_DATA_HOME/gnome-shell/extensions/"
    export GT_ACCENT=yes
    if [[ -n ${GT_LEGACY_HOLD:-} ]]; then
        cp "$GT_LEGACY_HOLD" "$XDG_DATA_HOME/gnome-shell/extensions/accent-hold@griffit.gmail.com/holdMachine.js"
    fi
fi
export GT_TEST_SESSION=isolated GT_TOOLKIT="${1:-gtk4}" GTK_A11Y=none
unset ELECTRON_RUN_AS_NODE NODE_OPTIONS
dbus-run-session -- bash -eu <<'SESSION'
gsettings set org.gnome.shell welcome-dialog-last-shown-version "99.0"
if [[ ${GT_ACCENT:-} == yes ]]; then
  gsettings --schemadir "$XDG_DATA_HOME/gnome-shell/extensions/accent-hold@griffit.gmail.com/schemas" set org.gnome.shell.extensions.accent-hold pick-mode same-key
  gsettings --schemadir "$XDG_DATA_HOME/gnome-shell/extensions/accent-hold@griffit.gmail.com/schemas" set org.gnome.shell.extensions.accent-hold hold-ms 200
  gsettings --schemadir "$XDG_DATA_HOME/gnome-shell/extensions/ghosttype@local/schemas" set org.gnome.shell.extensions.ghosttype accent-confirm true
  gsettings set org.gnome.shell enabled-extensions "['accent-hold@griffit.gmail.com','ghosttype@local']"
else
  gsettings set org.gnome.shell enabled-extensions "['ghosttype@local']"
fi
gsettings set org.gnome.desktop.input-sources sources "[('xkb','us')]"
ibus-daemon --daemonize --panel disable --config disable --emoji-extension disable 2>/dev/null || true
gnome-shell --wayland --headless --no-x11 --virtual-monitor 1280x800 --wayland-display gt-test >"$HOME/log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" || true; cat "$HOME/log"' EXIT
for i in {1..80}; do
  if ! kill -0 "$pid" 2>/dev/null; then exit 1; fi
  if gnome-extensions info ghosttype@local 2>/dev/null | grep -q ACTIVE; then break; fi
  sleep 0.15
done
gnome-extensions info ghosttype@local
export WAYLAND_DISPLAY=gt-test GDK_BACKEND=wayland GTK_IM_MODULE=wayland
case "$GT_TOOLKIT" in
    gtk4|gtk3|webkit) app=(python3 tests/field.py) ;;
    qt) app=(.build/qt/bin/python tests/qt.py) ;;
    electron) app=(.build/electron/gt-test --ozone-platform=wayland --disable-gpu) ;;
    *) exit 1 ;;
esac
WAYLAND_DEBUG="${GT_TRACE:-}" "${app[@]}" >"$HOME/field" 2>&1 &
field=$!
for i in {1..760}; do [[ -f "$HOME/done" || -f "$HOME/unsupported" || -f "$HOME/failed" ]] && break; sleep 0.1; done
cat "$HOME/field"
if [[ -f "$HOME/unsupported" ]]; then
    grep -F 'GT_FIELD je voulais te dem' "$HOME/field"
    cat "$HOME/unsupported"
    exit 77
fi
test -f "$HOME/done"
if [[ $GT_TOOLKIT != webkit ]]; then
    grep -F 'Un problème. Un probleme. Je travaille actuellement' "$HOME/field" >/dev/null
    grep -F 'Vous avez envoyé. Les fenêtres sont ouvertes. Les lettres que nous avons écrites. Cet ordinateur ne fonctionne pas' "$HOME/field" >/dev/null
fi
if [[ $GT_TOOLKIT == gtk3 || $GT_TOOLKIT == gtk4 ]]; then
    grep -F 'Un billet de train. Je veux jouer au pia. Je veux jouer du piano' "$HOME/field" >/dev/null
fi
kill "$field" || true
if [[ ${GT_ACCENT:-} == yes ]]; then gnome-extensions info accent-hold@griffit.gmail.com | grep ACTIVE; fi
gnome-extensions prefs ghosttype@local
for i in {1..40}; do [[ -f "$HOME/prefs-ok" ]] && break; sleep 0.1; done
test -f "$HOME/prefs-ok"
echo GT_PREFS_OK
gnome-extensions disable ghosttype@local
sleep 0.3
echo GT_OK
SESSION
