import gi
import os
from pathlib import Path
toolkit=os.getenv('GT_TOOLKIT','gtk4')
gi.require_version('Gtk','3.0' if toolkit=='gtk3' else '4.0')
from gi.repository import Gtk, GLib
app=Gtk.Application(application_id='org.example.GhostTypeTest')
def activate(app):
    window=Gtk.ApplicationWindow(application=app,title='GhostType-Test')
    window.set_default_size(820,180)
    if toolkit=='webkit':
        gi.require_version('WebKit','6.0')
        from gi.repository import WebKit
        view=WebKit.WebView()
        window.set_child(view)
        view.connect('notify::title',lambda view,_:print('GT_FIELD',view.get_title(),flush=True))
        view.load_html('<div contenteditable="true" id="input" style="height:150px;"></div><script>input.addEventListener("input",()=>document.title=input.innerText);input.focus()</script>',None)
        window.present()
        view.grab_focus()
        def simulate():
            import json
            path=Path.home()/'character'
            if path.exists():
                char=path.read_text()
                path.unlink()
                view.evaluate_javascript('document.execCommand("insertText",false,'+json.dumps(char)+')',-1,None,None,None,None,None)
            return True
        GLib.timeout_add(10,simulate)
        return
    entry=Gtk.Entry()
    entry.set_valign(Gtk.Align.CENTER)
    entry.connect('changed',lambda e:print('GT_FIELD',e.get_text(),flush=True))
    if toolkit=='gtk3':
        window.add(entry)
        window.show_all()
    else:
        window.set_child(entry)
    window.present()
    entry.grab_focus()
    def sensitive():
        request=Path.home()/'middle'
        if request.exists():
            request.unlink()
            entry.set_text('Je travaille a, ici.')
            entry.set_position(len('Je travaille a'))
        if not (Path.home()/'sensitive').exists(): return True
        entry.set_input_purpose(Gtk.InputPurpose.PASSWORD)
        entry.set_visibility(False)
        return False
    GLib.timeout_add(80,sensitive)
app.connect('activate',activate)
app.run()
