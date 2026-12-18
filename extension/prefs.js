import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gio from 'gi://Gio';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class GhostPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage({title:'GhostType', icon_name:'input-keyboard-symbolic'});
        window.add(page);
        function group(title,description) {
            const g = new Adw.PreferencesGroup({title,description});
            page.add(g);
            return g;
        }
        function toggle(g,title,name) {
            const row = new Adw.SwitchRow({title});
            g.add(row);
            settings.bind(name,row,'active',Gio.SettingsBindFlags.DEFAULT);
            return row;
        }
        function combo(g,title,name,labels,values) {
            const row = new Adw.ComboRow({title,model:Gtk.StringList.new(labels)});
            row.selected = Math.max(0,values.indexOf(settings.get_string(name)));
            row.connect('notify::selected',()=>settings.set_string(name,values[row.selected]));
            g.add(row);
        }
        function lines(g,name) {
            const box = new Gtk.TextView({wrap_mode:Gtk.WrapMode.WORD_CHAR, height_request:100,
                left_margin:12,right_margin:12,top_margin:10,bottom_margin:10});
            box.buffer.text = settings.get_strv(name).join('\n');
            box.buffer.connect('changed',b=>settings.set_strv(name,b.text.split('\n')
                .map(s=>s.trim().slice(0,150)).filter(Boolean).slice(0,200)));
            g.add(new Gtk.Frame({child:box}));
        }
        const core = group('Suggestions','Suggestions stay on this computer. Press Esc to dismiss a suggestion.');
        toggle(core,'Enable GhostType','enabled');
        combo(core,'Language','language',['Prefer French and switch to English based on context','French','English'],['auto','fr','en']);
        const generator=toggle(core,'Generate short continuations locally','local-generator');
        generator.subtitle='Use the bundled French and English models to suggest up to four words. Nothing is sent online. Suggestions still require your approval.';
        const paragraphs=toggle(core,'Use previous paragraphs','paragraph-context');
        paragraphs.subtitle='Suggest matching nouns from up to two previous paragraphs in the active field. The local engine receives at most 640 characters. The learning window stays unchanged.';
        const adaptive=toggle(core,'Adaptive delay','adaptive-delay');
        adaptive.subtitle='Confirmed continuations appear immediately. Other suggestions take 15, 30, or 60 ms depending on confidence.';
        const delay = new Adw.SpinRow({title:'Fixed delay (ms)',
            adjustment:new Gtk.Adjustment({lower:15,upper:1200,step_increment:5,page_increment:100})});
        core.add(delay);
        settings.bind('adaptive-delay',delay,'sensitive',
            Gio.SettingsBindFlags.GET | Gio.SettingsBindFlags.INVERT_BOOLEAN);
        // Let adaptive mode control whether the fixed delay field is editable.
        settings.bind('delay',delay,'value',Gio.SettingsBindFlags.NO_SENSITIVITY);
        const keys = group('Shortcuts','Shortcuts apply only while a suggestion is visible.');
        combo(keys,'Accept full suggestion','accept',['Right Arrow or Tab','Tab only','Ctrl + Space'],['Right','Tab','<Control>space']);
        combo(keys,'Accept one word','word',['Alt + →','Ctrl + →'],['<Alt>Right','<Control>Right']);
        const accent=toggle(group('Accent Hold','In same-key mode, press the original letter or the arrow keys to cycle through variants. Press Esc to cancel.'),
            'Confirm the selected variant with another key','accent-confirm');
        accent.subtitle='The confirmation key inserts no extra character. Shortcuts still work.';
        const memory = group('Learning','Learning is on by default. After two occurrences, GhostType can suggest groups of two to five known words in the same app. By default, learned phrases stay in memory for this session.');
        const learning=toggle(memory,'Learn locally for each app','learn');
        const save=toggle(memory,'Keep learned phrases after restart','persist');
        save.subtitle='Repeated phrases are stored as plain text in a private file in your account. Turning this off while GhostType is running deletes the file.';
        lines(group('My phrases','Enter one phrase per line with at least two words. These phrases are saved in your settings.'),'phrases');
        lines(group('Excluded apps','Enter one app ID per line, such as org.gnome.TextEditor. Fields marked as sensitive are always excluded.'),'excluded');
    }
}
