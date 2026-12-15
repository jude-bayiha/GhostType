import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import IBus from 'gi://IBus';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {displayDelay,remainingDelay,SessionStats} from './feedback.js?v=12';
import {Client} from './client.js?v=12';
import {snapshot, matches, nextState, confirmedBoundary, reflectsKey, firstWord, sameRect, shortcut} from './guard.js?v=12';

import {confirmAccent} from './accent.js?v=12';

const blocked = Clutter.InputContentHintFlags.SENSITIVE_DATA | Clutter.InputContentHintFlags.HIDDEN_TEXT;
const plain = [Clutter.InputContentPurpose.NORMAL, Clutter.InputContentPurpose.ALPHA];
function applicationId(win) {
    return (win.get_gtk_application_id() || win.get_wm_class() || win.get_wm_class_instance?.() || '').toLowerCase();
}
const take = new Set(['Right', 'Tab', '<Alt>Right', '<Control>Right', '<Control>space']);

export default class GhostType extends Extension {
    enable() {
        this.revision = 12;
        this.cfg = this.getSettings();
        this.engine = null;
        this.timer = 0;
        this.displayTimer = 0;
        this.stats = new SessionStats();
        this.ready = false;
        this.swallowed = new Set();
        this.applications = new Map();
        this.im = Main.inputMethod;
        this.indicator = new PanelMenu.Button(0, 'GhostType');
        this.icon = new St.Icon({style_class:'system-status-icon'});
        this.indicator.add_child(this.icon);
        const menu = this.indicator.menu;
        const toggle = new PopupMenu.PopupSwitchMenuItem('GhostType', false);
        menu.addMenuItem(toggle);
        this.status = new PopupMenu.PopupMenuItem('GhostType 6.0 · En attente de saisie', {reactive:false});
        menu.addMenuItem(this.status);
        toggle.connect('toggled', (_,v) => this.cfg.set_boolean('enabled', v));
        const session=new PopupMenu.PopupSubMenuMenuItem('Statistiques de la session');
        menu.addMenuItem(session);
        const rows=this.stats.lines().map(text=>{
            const item=new PopupMenu.PopupMenuItem(text,{reactive:false});
            session.menu.addMenuItem(item);
            return item;
        });
        const updateStats=()=>this.stats.lines().forEach((text,i)=>rows[i].label.text=text);
        session.menu.connect('open-state-changed',updateStats);
        session.menu.addAction('Remettre à zéro',()=>{
            this._cancel();
            this.stats=new SessionStats();
            updateStats();
        });
        menu.addAction('Préférences…', () => this.openPreferences());
        const learning=new PopupMenu.PopupSwitchMenuItem('Apprentissage local par application',false);
        learning.connect('toggled',(_,v)=>{
            if (v!==this.learn) this.cfg.set_boolean('learn',v);
        });
        menu.addMenuItem(learning);
        menu.addAction('Effacer les habitudes apprises', () => this._forget());
        menu.addAction('Recharger le moteur', () => this._start());
        Main.panel.addToStatusArea(this.uuid, this.indicator);
        this.label = new St.Label({reactive:false, visible:false, can_focus:false});
        Main.layoutManager.uiGroup.add_child(this.label);
        this.label.clutter_text.single_line_mode = true;
        const sync = () => {
            this._cancel();
            this.enabled = this.cfg.get_boolean('enabled');
            this.confirmAccent = this.cfg.get_boolean('accent-confirm');
            this.learn = this.cfg.get_boolean('learn');
            const persist=this.cfg.get_boolean('persist');
            if (this.persist!==persist) this.applications.clear();
            this.persist=persist;
            this.excluded = this.cfg.get_strv('excluded').map(id=>id.toLowerCase());
            this.lang = this.cfg.get_string('language');
            this.phrases = this.cfg.get_strv('phrases');
            this.accept = this.cfg.get_string('accept');
            this.word = this.cfg.get_string('word');
            this.fixedDelay = this.cfg.get_boolean('adaptive-delay') ? null : this.cfg.get_int('delay');
            this.icon.icon_name = this.enabled ? 'input-keyboard-symbolic' : 'media-playback-pause-symbolic';
            toggle.setToggleState(this.enabled);
            learning.setToggleState(this.learn);
            this._configure();
        };
        sync();
        this.cfg.connectObject('changed', sync, this);
        this.im.connectObject('surrounding-text-set', () => this._update(),
            'cursor-location-changed', () => this._followCursor(),
            'notify::content-hints', () => this._cancel(),
            'notify::content-purpose', () => this._cancel(), this);
        global.display.connectObject('notify::focus-window', () => {
            this._cancel();
            this.swallowed.clear();
            this._attach();
        }, this);
        Main.overview.connectObject('showing', () => this._cancel(), this);
        this._attach();
        // Un moteur IBus peut recréer le contexte sans changement de fenêtre.
        // Ce contrôle ne lit aucun texte et ne surveille aucune touche.
        this.reattach=GLib.timeout_add_seconds(GLib.PRIORITY_LOW,1,()=>{
            this._attach();
            return GLib.SOURCE_CONTINUE;
        });
        this._start();
    }

    _configure() {
        const learn=this.learn && this.enabled;
        if (!learn) this.applications.clear();
        this.engine?.configure({lang:this.lang,learn,persist:this.persist,phrases:this.phrases});
    }

    _start() {
        this._cancel();
        this.engine?.close();
        this.ready=false;
        this._status('Chargement');
        const failed=()=>{
            this._cancel();
            this.ready=false;
            this._status('Moteur arrêté, recharge-le dans ce menu');
        };
        try {
            const engine=new Client(this.dir,failed);
            this.engine=engine;
            this.storageFailed=false;
            engine.onStorage=failed=>{
                if (this.engine!==engine || this.storageFailed===failed) return;
                this.storageFailed=failed;
                this._status('Prêt');
            };
            this._configure();
            this.loading=engine.loading.then(()=>{
                if (this.engine!==engine || !engine.ready) return;
                this.ready=true;
                this._status('Prêt');
            });
        } catch { failed(); }
    }

    _status(message) {
        if (this.storageFailed && this.ready) message='Sauvegarde locale indisponible';
        const title = 'GhostType 6.0 · ' + message;
        if (this.status.label.text !== title) this.status.label.text = title;
    }

    _forget() {
        this._cancel();
        this.applications.clear();
        this.engine?.clear();
    }

    _eligible() {
        const im = this.im;
        const win = global.display.focus_window;
        if (!this.enabled || !this.ready || !win || !im.currentFocus || Main.overview.visible ||
            Main.sessionMode.isLocked || im._currentSource?.type !== 'xkb' ||
            !plain.includes(im.content_purpose) || (im.content_hints & blocked) ||
            im.hasPreedit() || im._hints & (IBus.InputHints.PRIVATE | IBus.InputHints.HIDDEN_TEXT)) return false;
        const id = applicationId(win);
        if (!id || this.excluded.includes(id) ||
            /terminal|ptyxis|alacritty|wezterm|kitty|keepass|bitwarden|1password|\bghostty\b/i.test(id)) return false;
        const accent = Main.extensionManager.lookup('accent-hold@griffit.gmail.com')?.stateObj;
        return !accent?._pressHold?._popup && !accent?._picker?._actor;
    }

    // Le contexte de saisie de GNOME est le seul objet modifié. L’appel
    // délégué consulte le prototype courant, y compris le filtre Accent Hold.
    _attach() {
        const context = this.im._context;
        if (this.context===context && (!context ||
            (context.process_key_event_async===this.process &&
             context.process_key_event_async_finish===this.finish))) return;
        if (this.context) this._cancel();
        if (!context) { this._detach(); return; }
        this._detach();
        if (Object.hasOwn(context,'process_key_event_async') ||
            Object.hasOwn(context,'process_key_event_async_finish')) return;
        const owner = this;
        const handled = {};
        this.process = function (...args) {
            const done = args.at(-1);
            if (typeof done === 'function') {
                try {
                    if (owner._key(args[0],args[1],args[2])) {
                        done(this,handled);
                        return;
                    }
                } catch (_) { owner._cancel(); }
            }
            return Object.getPrototypeOf(this).process_key_event_async.apply(this,args);
        };
        this.finish = function (r) {
            if (r === handled) return true;
            return Object.getPrototypeOf(this).process_key_event_async_finish.call(this,r);
        };
        this.context = context;
        context.process_key_event_async_finish = this.finish;
        context.process_key_event_async = this.process;
    }

    _detach() {
        if (!this.context) return;
        if (this.context.process_key_event_async === this.process) delete this.context.process_key_event_async;
        if (this.context.process_key_event_async_finish === this.finish) delete this.context.process_key_event_async_finish;
        this.context = null;
        this.process = this.finish = null;
    }

    _key(v,c,state) {
        const release = Boolean(state & IBus.ModifierType.RELEASE_MASK);
        if (this.swallowed.has(c)) {
            if (release) this.swallowed.delete(c);
            return true;
        }
        if (release) return false;
        if (this.enabled && this.confirmAccent && !Main.sessionMode.isLocked && !Main.overview.visible) {
            const hold=Main.extensionManager.lookup('accent-hold@griffit.gmail.com')?.stateObj?._pressHold;
            if (hold?._popup) {
                this._cancel();
                if (!confirmAccent(hold,v,c,state)) return false;
                this.swallowed.add(c);
                return true;
            }
        }
        if (!this._eligible()) {
            if (this.enabled && this.ready && global.display.focus_window && IBus.keyval_to_unicode(v))
                this._status('Champ exclu ou incompatible');
            this._cancel();
            return false;
        }
        const name = IBus.keyval_name(v);
        if (['Alt_L','Alt_R','Control_L','Control_R'].includes(name)) return false;
        const stateNow = snapshot(...this.im.getSurroundingText());
        const before = stateNow?.before;
        if (this.ghost && this._current(stateNow) && sameRect(this.rect,this.im._cursorRect)) {
            const full = (take.has(this.accept) && shortcut(this.accept,name,state)) ||
                (this.accept === 'Right' && shortcut('Tab',name,state));
            const part = take.has(this.word) && shortcut(this.word,name,state);
            if (full || part || shortcut('Escape',name,state)) {
                const replace = this.replace;
                const extra = full || (part && replace) ? this.ghost : part ? firstWord(this.ghost) : '';
                const more = !replace && extra && extra !== this.ghost;
                this._cancel();
                if (extra) {
                    if (replace) {
                        if (!before.endsWith(replace)) return false;
                        const count = Array.from(replace).length;
                        this.im.delete_surrounding(-count,count);
                    } else if (more) {
                        this._expect(stateNow,null,null,extra.at(-1));
                    }
                    this.im.commit(extra);
                    this.stats.accept(extra,!!replace,full ? this.accept : this.word);
                } else this.stats.escaped++;
                this.swallowed.add(c);
                return true;
            }
        }
        const character=IBus.keyval_to_unicode(v);
        const continuation=this.ghost && !this.replace && this._current(stateNow) &&
            character && this.ghost.startsWith(character) ? this.ghost.slice(character.length) : null;
        const prepared=continuation ? this.prepared : null;
        this._cancel();
        if (!(state & (4|8|64|128|(7<<26))) && (character.codePointAt(0)>=32 || name==='BackSpace')) {
            const expected=/^[\p{L} ]$/u.test(character) ? character : '';
            this._expect(stateNow,character,continuation,expected,prepared);
        }
        return false;
    }

    _current(now=snapshot(...this.im.getSurroundingText())) {
        return this.win===global.display.focus_window && this.focus===this.im.currentFocus &&
            matches(this.from,now);
    }

    _expect(before,separator,continuation,expected,prepared=null) {
        // Un numéro temporaire en mémoire ou, sur demande, une empreinte
        // stable pour retrouver les groupes après redémarrage.
        const win=global.display.focus_window;
        const id=this.learn && applicationId(win);
        if (id && !this.applications.has(id)) {
            this.applications.set(id,this.persist ?
                GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256,id,-1) : this.applications.size+1);
        }
        const scope=id ? this.applications.get(id) : undefined;
        this.pending={win,scope,focus:this.im.currentFocus,
            rect:this.im._cursorRect,before,separator,continuation,expected,prepared,until:GLib.get_monotonic_time()+650000};
        // Certains champs Electron mettent à jour le cache de GNOME avant
        // le signal ou ne répètent pas ce signal. Relire seulement après une
        // vraie frappe, dans le même champ, sans extrapoler le texte envoyé.
        const request=this.pending;
        let attempts=0;
        this.refresh=GLib.timeout_add(GLib.PRIORITY_DEFAULT,45,()=>{
            if (this.pending!==request || !this._eligible() ||
                request.focus!==this.im.currentFocus || request.win!==global.display.focus_window) {
                this.refresh=0;
                this._cancel();
                return GLib.SOURCE_REMOVE;
            }
            this.im.request_surrounding?.();
            if (this.pending===request && !request.latest) this._update();
            if (this.pending!==request || request.latest) return GLib.SOURCE_REMOVE;
            if (++attempts<4) return GLib.SOURCE_CONTINUE;
            this.refresh=0;
            return GLib.SOURCE_REMOVE;
        });
        this.timer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,650,()=>{
            this.timer=0;
            this._status(this.pending?.invalid ? 'Curseur ou sélection incompatible' : 'Texte non actualisé par l’application');
            this._cancel();
            return GLib.SOURCE_REMOVE;
        });
    }

    _update() {
        this._attach();
        if (!this._eligible()) { this._cancel(); return; }
        const p=this.pending;
        const values=this.im.getSurroundingText();
        const current=snapshot(...values);
        if (!p) {
            if (this.from && !this._current(current)) this._cancel();
            return;
        }
        if (p.win!==global.display.focus_window || p.focus!==this.im.currentFocus ||
            GLib.get_monotonic_time()>p.until) { this._cancel(); return; }
        p.invalid=!!values[0] && !current;
        if (!reflectsKey(current,p.expected) || matches(current,p.before) || matches(current,p.latest)) return;
        p.latest=current;
        const received=GLib.get_monotonic_time();
        // Le champ peut évoluer plusieurs fois par frappe. Ne conserver que
        // la dernière prédiction et sa minuterie, y compris pendant le calcul.
        this._discardPreview();
        if (this.learn && p.scope && confirmedBoundary(p.before,current,p.separator)) {
            p.separator=null;
            this.engine.learn(current.before,p.scope);
        }
        if (this.refresh) GLib.source_remove(this.refresh);
        this.refresh=0;
        if (this.timer) GLib.source_remove(this.timer);
        this.timer=0;
        const latest=()=>this.pending===p && p.latest===current;
        // Ne jamais garder un aperçu en attente d’un moteur bloqué.
        this.timer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,650,()=>{
            this.timer=0;
            if (latest()) this._cancel();
            return GLib.SOURCE_REMOVE;
        });
        const receive=result=>{
            if (!latest()) return;
            if (result && /^\s/u.test(current.right) && !result.replace)
                result.insert=result.insert.trimEnd();
            const continued=!!p.continuation && !result?.replace && p.continuation===result?.insert;
            // Le calcul et la communication sont inclus dans le délai cible.
            const target=displayDelay(result?.confidence,continued,this.fixedDelay);
            const present=()=>{
                this.displayTimer=0;
                if (!latest()) return GLib.SOURCE_REMOVE;
                if (!this._eligible() || p.focus!==this.im.currentFocus ||
                    p.win!==global.display.focus_window ||
                    !matches(current,snapshot(...this.im.getSurroundingText()))) {
                    this._cancel();
                    return GLib.SOURCE_REMOVE;
                }
                if (!result?.insert) {
                    this._status('Texte reçu, aucune proposition');
                    this._cancel();
                    return GLib.SOURCE_REMOVE;
                }
                this.pending=null;
                this.from=current;
                this.win=p.win;
                this.focus=p.focus;
                this._show(result,p.rect);
                // Anticiper seulement après affichage. Le processus utilise
                // la même prédiction sans apprendre la lettre supposée.
                const expected=this.fixedDelay===null ? nextState(current,result) : null;
                if (expected) this.engine.predict(expected.before,answer=>{
                    if (this.from===current) this.prepared={expected,answer,scope:p.scope};
                },p.scope);
                this.stats.display(current.before,continued,/^\s/u.test(result.insert));
                return GLib.SOURCE_REMOVE;
            };
            // La réponse est arrivée. Un éventuel délai fixe peut dépasser 650 ms.
            if (this.timer) GLib.source_remove(this.timer);
            this.timer=0;
            const wait=remainingDelay(target,GLib.get_monotonic_time()-received);
            if (wait) this.displayTimer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,wait,present);
            else present();
        };
        // Une seule utilisation, même si le champ change deux fois par frappe.
        const prepared=p.prepared;
        p.prepared=null;
        if (matches(prepared?.expected,current) && prepared.scope===p.scope) receive(prepared.answer);
        else this.engine.predict(current.before,receive,p.scope);
    }

    _discardPreview() {
        this.prepared=null;
        this.engine?.discard();
        if (this.displayTimer) GLib.source_remove(this.displayTimer);
        this.displayTimer=0;
    }

    // GTK peut transmettre le texte avant les nouvelles coordonnées. Suivre
    // une seule mise à jour tardive, tant que le même texte reste au même index.
    _followCursor() {
        if (this.context!==this.im._context) this._attach();
        if (!this.awaitingRect || sameRect(this.rect,this.im._cursorRect)) return;
        this.awaitingRect=false;
        if (!this._eligible() || !this._current()) { this._cancel(); return; }
        this._position();
    }

    _position() {
        const insert=this.ghost, replace=this.replace;
        const r = this.im._cursorRect;
        const frame = this.win.get_frame_rect();
        const anchored = r && r.x >= frame.x && r.x < frame.x+frame.width &&
            r.y >= frame.y && r.y+r.height <= frame.y+frame.height && (r.x || r.y || r.height);
        const h = anchored && r.height>=5 ? r.height : 18;
        const size = Math.max(11,Math.min(18,Math.round(h*0.73)));
        const label = this.label;
        label.text = replace ? '↦ '+insert : insert;
        label.style = 'color: #90959b; font-size: '+size+'px;';
        label.set_width(-1);
        const right = frame.x + frame.width - 10;
        const width = label.get_preferred_width(-1)[1];
        const height = label.get_preferred_height(-1)[1];
        // Qt peut signaler la largeur d’une lettre entière pour le curseur.
        let x = anchored ? r.x + Math.min(3,Math.max(2,r.width)) : frame.x + 12;
        let y = anchored ? r.y + (h-height)/2 : frame.y+frame.height-height-28;
        if (replace || !this.from.inline || !anchored || x+width > right) {
            label.style += ' background-color: #24262b; color: #d1d5db; border-radius: 6px; padding: 4px 8px;';
            label.set_width(Math.max(1,Math.min(width+22,frame.width-20)));
            x = Math.max(frame.x+6,Math.min(x,right-label.width));
            if (anchored) {
                y = r.y+h+4;
                if (y+height+12 > frame.y+frame.height) y = r.y-height-14;
            }
        }
        label.set_position(Math.round(x),Math.round(y));
        this._status(anchored ? 'Aperçu au curseur' : 'Aperçu en bas de fenêtre');
        this.rect = r && {x:r.x,y:r.y,width:r.width,height:r.height};
    }

    _show({insert,replace},previousRect) {
        this.ghost = insert;
        this.replace = replace;
        this._position();
        this.awaitingRect=sameRect(previousRect,this.rect);
        this.label.show();
        this.timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT,100,()=>{
            // Fin de la courte fenêtre de repositionnement. Un mouvement
            // ultérieur du curseur doit toujours fermer l’aperçu.
            if (this.awaitingRect && !sameRect(this.rect,this.im._cursorRect) &&
                this._eligible() && this._current()) this._position();
            this.awaitingRect=false;
            if (!this._eligible() || !sameRect(this.rect,this.im._cursorRect) || !this._current()) {
                this.timer = 0;
                this._cancel();
                return GLib.SOURCE_REMOVE;
            }
            return GLib.SOURCE_CONTINUE;
        });
    }

    _cancel() {
        this._discardPreview();
        if (this.refresh) GLib.source_remove(this.refresh);
        this.refresh = 0;
        if (this.timer) GLib.source_remove(this.timer);
        this.timer = 0;
        this.awaitingRect=false;
        this.label?.hide();
        if (this.label) this.label.text = '';
        this.from = this.replace = this.ghost = this.win = this.focus = this.rect = this.pending = null;
    }

    disable() {
        this._cancel();
        if (this.reattach) GLib.source_remove(this.reattach);
        this.reattach=0;
        this._detach();
        this.engine?.close();
        this.im.disconnectObject(this);
        this.cfg.disconnectObject(this);
        global.display.disconnectObject(this);
        Main.overview.disconnectObject(this);
        this.label.destroy();
        this.indicator.destroy();
        this.ready = false;
        this.swallowed.clear();
        this.applications.clear();
        this.stats = this.label = this.indicator = this.icon = this.engine = this.cfg = this.im = null;
    }
}
