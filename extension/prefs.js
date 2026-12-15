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
        const core = group('Suggestions','Les propositions restent sur cet ordinateur. Échap ferme la suggestion.');
        toggle(core,'Activer GhostType','enabled');
        combo(core,'Langue','language',['Français prioritaire, anglais selon le contexte','Français','Anglais'],['auto','fr','en']);
        const adaptive=toggle(core,'Délai adaptatif','adaptive-delay');
        adaptive.subtitle='Suite confirmée sans attente supplémentaire. Sinon, 15, 30 ou 60 ms selon la confiance.';
        const delay = new Adw.SpinRow({title:'Délai fixe (ms)',
            adjustment:new Gtk.Adjustment({lower:15,upper:1200,step_increment:5,page_increment:100})});
        core.add(delay);
        settings.bind('adaptive-delay',delay,'sensitive',
            Gio.SettingsBindFlags.GET | Gio.SettingsBindFlags.INVERT_BOOLEAN);
        // Let adaptive mode control whether the fixed delay field is editable.
        settings.bind('delay',delay,'value',Gio.SettingsBindFlags.NO_SENSITIVITY);
        const keys = group('Raccourcis','Ils agissent uniquement quand une proposition est visible.');
        combo(keys,'Accepter la suite','accept',['Flèche droite ou Tab','Tabulation seule','Ctrl + Espace'],['Right','Tab','<Control>space']);
        combo(keys,'Accepter un mot','word',['Alt + →','Ctrl + →'],['<Alt>Right','<Control>Right']);
        const accent=toggle(group('Accent Hold','En mode « même touche », la lettre maintenue et les flèches parcourent les variantes. Échap annule.'),
            'Valider la variante avec une autre touche','accent-confirm');
        accent.subtitle='La touche de validation ne sera pas écrite. Les raccourcis restent disponibles.';
        const memory = group('Habitudes','Activé par défaut. Après deux occurrences, des groupes de deux à cinq mots connus peuvent être proposés dans la même application. Par défaut, ces habitudes restent en mémoire pendant la session.');
        const learning=toggle(memory,'Apprentissage local par application','learn');
        const save=toggle(memory,'Retenir les habitudes après redémarrage','persist');
        save.subtitle='Enregistre en clair les expressions répétées dans un fichier privé du compte. Désactiver cette option supprime le fichier lorsque GhostType est actif.';
        lines(group('Mes expressions','Une expression par ligne, à partir de deux mots. Ces expressions sont enregistrées dans tes réglages.'),'phrases');
        lines(group('Applications exclues','Un identifiant par ligne, par exemple org.gnome.TextEditor. Les champs signalés comme sensibles restent exclus.'),'excluded');
    }
}
