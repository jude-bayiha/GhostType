import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import IBus from 'gi://IBus';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {displayDelay,remainingDelay,SessionStats} from './feedback.js?v=17';
import {Client} from './client.js?v=17';
import {snapshot, matches, nextState, confirmedBoundary, reflectsKey, firstWord, sameRect, shortcut} from './guard.js?v=17';

import {confirmAccent} from './accent.js?v=17';

// Retry at about 16, 46, 96, 176, 306 and 496 ms. The field, window,
// selection and latest real keystroke must still match on every attempt.
const retries=[16,30,50,80,130,190];
const blocked = Clutter.InputContentHintFlags.SENSITIVE_DATA | Clutter.InputContentHintFlags.HIDDEN_TEXT;
const plain = [Clutter.InputContentPurpose.NORMAL, Clutter.InputContentPurpose.ALPHA];
function applicationId(win) {
    return (win.get_gtk_application_id() || win.get_wm_class() || win.get_wm_class_instance?.() || '').toLowerCase();
}
const take = new Set(['Right', 'Tab', '<Alt>Right', '<Control>Right', '<Control>space']);

export default class GhostType extends Extension {
    enable() {
        this.revision = 17;
        this.cfg = this.getSettings();
        this.engine = null;
        this.recovery=0;
        this.lastRecovery=0;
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
        this.status = new PopupMenu.PopupMenuItem('GhostType 7.0 · Waiting for input', {reactive:false});
        menu.addMenuItem(this.status);
        toggle.connect('toggled', (_,v) => this.cfg.set_boolean('enabled', v));
        const session=new PopupMenu.PopupSubMenuMenuItem('Session statistics');
        menu.addMenuItem(session);
        const rows=this.stats.lines().map(text=>{
            const item=new PopupMenu.PopupMenuItem(text,{reactive:false});
            session.menu.addMenuItem(item);
            return item;
        });
        const updateStats=()=>this.stats.lines().forEach((text,i)=>rows[i].label.text=text);
        session.menu.connect('open-state-changed',updateStats);
        session.menu.addAction('Reset statistics',()=>{
            this._cancel();
            this.stats=new SessionStats();
            updateStats();
        });
        menu.addAction('Preferences…', () => this.openPreferences());
        const learning=new PopupMenu.PopupSwitchMenuItem('Learn locally for each app',false);
        learning.connect('toggled',(_,v)=>{
            if (v!==this.learn) this.cfg.set_boolean('learn',v);
        });
        menu.addMenuItem(learning);
        menu.addAction('Clear learned phrases', () => this._forget());
        menu.addAction('Reload engine', () => this._start());
        Main.panel.addToStatusArea(this.uuid, this.indicator);
        this.label = new St.Label({reactive:false, visible:false, can_focus:false});
        Main.layoutManager.uiGroup.add_child(this.label);
        this.label.clutter_text.single_line_mode = true;
        const sync = () => {
            this._cancel();
            this.enabled = this.cfg.get_boolean('enabled');
            this.confirmAccent = this.cfg.get_boolean('accent-confirm');
            this.generate=this.cfg.get_boolean('local-generator');
            this.paragraphs=this.cfg.get_boolean('paragraph-context');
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
        // IBus can recreate the input context without a window change. This check reads no text
        // or keystrokes.
        this.reattach=GLib.timeout_add_seconds(GLib.PRIORITY_LOW,1,()=>{
            this._attach();
            return GLib.SOURCE_CONTINUE;
        });
        this._start();
    }

    _configure() {
        const learn=this.learn && this.enabled;
        if (!learn) this.applications.clear();
        this.engine?.configure({lang:this.lang,learn,persist:this.persist,phrases:this.phrases,
            paragraphs:this.paragraphs,generate:this.enabled && this.generate});
    }

    _start() {
        if (this.recovery) GLib.source_remove(this.recovery);
        this.recovery=0;
        this._cancel();
        this.engine?.close();
        this.ready=false;
        this._status('Loading');
        const failed=()=>{
            const running=this.ready;
            this._cancel();
            this.ready=false;
            const now=GLib.get_monotonic_time();
            // Restart an interrupted worker once. Never replay the old request,
            // loop on a startup error or keep retrying a broken installation.
            if (running && this.enabled && (!this.lastRecovery || now-this.lastRecovery>=30000000)) {
                this.lastRecovery=now;
                this._status('Restarting engine');
                this.recovery=GLib.timeout_add(GLib.PRIORITY_DEFAULT,150,()=>{
                    this.recovery=0;
                    this._start();
                    return GLib.SOURCE_REMOVE;
                });
            } else this._status('Engine stopped. Choose Reload engine.');
        };
        try {
            const engine=new Client(this.dir,failed);
            this.engine=engine;
            this.storageFailed=false;
            this.generatorFailed=false;
            engine.onGenerator=failed=>{
                if (this.engine!==engine || this.generatorFailed===failed) return;
                this.generatorFailed=failed;
                this._status('Ready');
            };
            engine.onStorage=failed=>{
                if (this.engine!==engine || this.storageFailed===failed) return;
                this.storageFailed=failed;
                this._status('Ready');
            };
            this._configure();
            this.loading=engine.loading.then(()=>{
                if (this.engine!==engine || !engine.ready) return;
                this.ready=true;
                this._status('Ready');
            });
        } catch { failed(); }
    }

    _status(message) {
        if (this.generatorFailed && this.ready) message='Optional generator unavailable';
        if (this.storageFailed && this.ready) message='Local storage unavailable';
        const title = 'GhostType 7.0 · ' + message;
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

    // Modify only the GNOME input context. Delegate through the current prototype so the Accent
    // Hold filter still runs.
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
                this._status('Excluded or unsupported field');
            this._cancel();
            return false;
        }
        const name = IBus.keyval_name(v);
        if (['Alt_L','Alt_R','Control_L','Control_R'].includes(name)) return false;
        const stateNow = this._snapshot();
        const before = stateNow?.before;
        if (this.ghost && this._current(stateNow) && sameRect(this.rect,this.im._cursorRect)) {
            const full = (take.has(this.accept) && shortcut(this.accept,name,state)) ||
                (this.accept === 'Right' && shortcut('Tab',name,state));
            const part = take.has(this.word) && shortcut(this.word,name,state);
            if (full || part || shortcut('Escape',name,state)) {
                const replace = this.replace;
                const extra = full || (part && replace) ? this.ghost : part ? firstWord(this.ghost) : '';
                const more = !replace && extra && extra !== this.ghost;
                const scope=this.scope;
                const offered=this.ghost;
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
                // Only the explicit shortcut for a current, visible offer counts as a vote.
                if (!replace && scope && this.learn) this.engine.record(before,offered,!!extra,scope);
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

    _snapshot([text,cursor,anchor]=this.im.getSurroundingText()) {
        return snapshot(text,cursor,anchor,this.paragraphs);
    }

    _current(now=this._snapshot()) {
        return this.win===global.display.focus_window && this.focus===this.im.currentFocus &&
            matches(this.from,now);
    }

    _expect(before,separator,continuation,expected,prepared=null) {
        // Use a temporary in-memory ID or, if requested, a stable hash to restore phrases after a
        // restart.
        const win=global.display.focus_window;
        const id=this.learn && applicationId(win);
        if (id && !this.applications.has(id)) {
            this.applications.set(id,this.persist ?
                GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256,id,-1) : this.applications.size+1);
        }
        const scope=id ? this.applications.get(id) : undefined;
        const started=GLib.get_monotonic_time();
        this.pending={win,scope,focus:this.im.currentFocus,started,retries:0,
            rect:this.im._cursorRect,before,separator,continuation,expected,prepared,until:started+650000};
        // Some Electron fields update the GNOME cache before the signal or skip the second
        // signal. Retry only after a real keystroke in the same field. Never infer the text.
        const request=this.pending;
        const retry=()=>{
            this.refresh=0;
            if (this.pending!==request || request.latest) return GLib.SOURCE_REMOVE;
            if (!this._eligible() || request.focus!==this.im.currentFocus ||
                request.win!==global.display.focus_window || GLib.get_monotonic_time()>request.until) {
                this._cancel();
                return GLib.SOURCE_REMOVE;
            }
            request.retries++;
            this.im.request_surrounding?.();
            if (this.pending===request && !request.latest) this._update();
            if (this.pending===request && !request.latest && request.retries<retries.length)
                this.refresh=GLib.timeout_add(GLib.PRIORITY_DEFAULT,retries[request.retries],retry);
            return GLib.SOURCE_REMOVE;
        };
        this.refresh=GLib.timeout_add(GLib.PRIORITY_DEFAULT,retries[0],retry);
        this.timer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,650,()=>{
            this.timer=0;
            if (this.pending!==request) return GLib.SOURCE_REMOVE;
            this.stats.unavailable++;
            this._status(this.pending?.invalid ? 'Unsupported cursor position or selection' : 'The app has not updated the text');
            this._cancel();
            return GLib.SOURCE_REMOVE;
        });
    }

    _update() {
        this._attach();
        if (!this._eligible()) { this._cancel(); return; }
        const p=this.pending;
        const values=this.im.getSurroundingText();
        const current=this._snapshot(values);
        if (!p) {
            if (this.from && !this._current(current)) this._cancel();
            return;
        }
        if (p.win!==global.display.focus_window || p.focus!==this.im.currentFocus ||
            GLib.get_monotonic_time()>p.until) { this._cancel(); return; }
        p.invalid=!!values[0] && !current;
        if (!reflectsKey(current,p.expected) || matches(current,p.before) || matches(current,p.latest)) return;
        if (!p.latest && p.retries) this.stats.recovered++;
        p.latest=current;
        // After four retries the field has already exceeded the adaptive delay.
        // A manually chosen delay always starts on receipt of the field text.
        const received=this.fixedDelay===null && p.retries>=4 ? p.started : GLib.get_monotonic_time();
        // A field may update several times per keystroke. Keep only the latest prediction and
        // timer, even during computation.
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
        // Clear the preview if the engine stalls.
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
            // The target delay includes computation and transport.
            const target=displayDelay(result?.confidence,continued,this.fixedDelay);
            const present=()=>{
                this.displayTimer=0;
                if (!latest()) return GLib.SOURCE_REMOVE;
                if (!this._eligible() || p.focus!==this.im.currentFocus ||
                    p.win!==global.display.focus_window ||
                    !matches(current,this._snapshot())) {
                    this._cancel();
                    return GLib.SOURCE_REMOVE;
                }
                if (!result?.insert) {
                    this.stats.noMatch++;
                    this._status('Text received, no suggestion');
                    this._cancel();
                    return GLib.SOURCE_REMOVE;
                }
                this.pending=null;
                this.from=current;
                this.scope=p.scope;
                this.win=p.win;
                this.focus=p.focus;
                this._show(result,p.rect);
                // Prefetch only after display. The worker predicts without learning the
                // hypothetical letter.
                const expected=this.fixedDelay===null ? nextState(current,result) : null;
                if (expected) this.engine.predict(expected.passage??expected.before,answer=>{
                    if (this.from===current) this.prepared={expected,answer,scope:p.scope};
                },p.scope);
                this.stats.display(current.before,continued,/^\s/u.test(result.insert));
                return GLib.SOURCE_REMOVE;
            };
            // The response has arrived. A fixed delay can exceed 650 ms.
            if (this.timer) GLib.source_remove(this.timer);
            this.timer=0;
            const wait=remainingDelay(target,GLib.get_monotonic_time()-received);
            if (wait) this.displayTimer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,wait,present);
            else present();
        };
        // Consume once, even if the field updates twice per keystroke.
        const prepared=p.prepared;
        p.prepared=null;
        if (matches(prepared?.expected,current) && prepared.scope===p.scope) receive(prepared.answer);
        else this.engine.predict(current.passage??current.before,receive,p.scope);
    }

    _discardPreview() {
        this.prepared=null;
        this.engine?.discard();
        if (this.displayTimer) GLib.source_remove(this.displayTimer);
        this.displayTimer=0;
    }

    // GTK may send text before coordinates. Follow one late update while the same text remains at
    // the same offset.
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
        // Qt may report a cursor as wide as a full character.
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
        this._status(anchored ? 'Preview at the cursor' : 'Preview at the bottom of the window');
        this.rect = r && {x:r.x,y:r.y,width:r.width,height:r.height};
    }

    _show({insert,replace},previousRect) {
        this.ghost = insert;
        this.replace = replace;
        this._position();
        this.awaitingRect=sameRect(previousRect,this.rect);
        this.label.show();
        this.timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT,100,()=>{
            // After the brief repositioning window, cursor movement must dismiss the preview.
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
        this.scope = this.from = this.replace = this.ghost = this.win = this.focus = this.rect = this.pending = null;
    }

    disable() {
        if (this.recovery) GLib.source_remove(this.recovery);
        this.recovery=0;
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
