// Keep showing a continuation confirmed by the next keystroke. Reevaluate different suggestions
// that start with the same letter.
export function displayDelay(confidence,continued,fixed=null) {
    if (fixed!==null) return fixed;
    if (continued) return 0;
    if (confidence==='high') return 15;
    return confidence==='low' ? 60 : 30;
}

export function remainingDelay(target,elapsedUs) {
    return Math.max(0,Math.ceil(target-elapsedUs/1000));
}

// Session counters contain no text, application list, or history.
export class SessionStats {
    unavailable=0;
    recovered=0;
    noMatch=0;
    shown=0;
    accepted=0;
    escaped=0;
    saved=0;
    completed=0;
    letters=0;
    firstPrefix=0;

    display(before,continued,nextWord=false) {
        if (continued) return;
        this.shown++;
        const prefix=nextWord ? '' : before.match(/[\p{L}\p{M}]+$/u)?.[0] ?? '';
        this.firstPrefix=Array.from(prefix.normalize('NFC')).length;
    }

    accept(extra,correction,shortcut) {
        this.accepted++;
        if (correction) return;
        this.completed++;
        this.letters+=this.firstPrefix;
        const cost=shortcut.startsWith('<') ? 2 : 1;
        this.saved+=Math.max(0,Array.from(extra).length-cost);
    }

    lines() {
        const percent=n=>this.shown ? Math.round(100*n/this.shown)+'%' : '—';
        const early=this.completed ? (this.letters/this.completed).toFixed(1) : '—';
        return [
            'Accepted · '+this.accepted+' of '+this.shown+' ('+percent(this.accepted)+')',
            'Estimated keystrokes saved · '+this.saved,
            'No matching suggestion · '+this.noMatch,
            'Late text updates recovered · '+this.recovered,
            'Unavailable field updates · '+this.unavailable,
            'Letters typed before an accepted suggestion · '+early,
            'Dismissed with Esc · '+this.escaped+' ('+percent(this.escaped)+')',
        ];
    }
}
