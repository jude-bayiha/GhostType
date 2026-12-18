// GNOME reports offsets in code points. Copy only the text near the cursor even if the client
// sends the entire document.
const surrogate=/[\ud800-\udbff]/;
function tail(text,end,limit) {
    const start=Math.max(0,end-limit);
    const part=text.slice(start,end);
    if (start===0 || !surrogate.test(text.slice(start-1,end))) return part;
    return Array.from(text.slice(Math.max(0,end-limit*2),end)).slice(-limit).join('');
}

export function snapshot(text,cursor,anchor,extended=false) {
    if (typeof text!=='string' || !text || cursor!==anchor || !Number.isInteger(cursor) ||
        cursor<1 || cursor>text.length || text.length>262144) return null;
    let offset=cursor;
    if (surrogate.test(text)) {
        offset=0;
        for(let i=0;i<cursor;i++) {
            if (offset>=text.length) return null;
            offset+=text.codePointAt(offset)>0xffff ? 2 : 1;
        }
    }
    const right=text.slice(offset,offset+12);
    // Some contenteditable fields end lines with a sentinel. Preserve the original text and
    // offsets for validation.
    const visible=right.replace(/^[\u200b\ufeff]+/u,'');
    if ((!visible && right.length===12) || (visible && !/^[\s.,!?;:…»”"’)}\]]/u.test(visible))) return null;
    const before=tail(text,offset,160);
    if (!/\S/u.test(before)) return null;
    // Only predictions may use the longer window. Learning, votes and all
    // replacement offsets continue to use the original 160-character field.
    const passage=extended ? tail(text,offset,640) : undefined;
    return {before,passage,cursor,right,inline:!visible || /^[\r\n]/u.test(visible)};
}

export function contextTail(...values) {
    return snapshot(...values)?.before??null;
}

export function matches(a,b) {
    return !!a && !!b && a.cursor===b.cursor && a.before===b.before && a.right===b.right && a.passage===b.passage;
}

// Some clients initially report the state before the keystroke.
export function reflectsKey(state,expected) {
    if (!state) return false;
    if (!expected) return true;
    const typed=state.before.normalize('NFC').at(-1);
    if (expected===' ') return /[ \u00a0\u202f]/u.test(typed);
    return typed.toLowerCase()===expected.toLowerCase();
}

export function firstWord(text) {
    return text.match(/^\s*\S+/u)?.[0] ?? text;
}

export function sameRect(a,b) {
    return a?.x===b?.x && a?.y===b?.y && a?.width===b?.width && a?.height===b?.height;
}

export function shortcut(value, name, state) {
    const mods = state & (1 | 4 | 8 | 64 | (7 << 26));
    let mask = 0;
    if (value.startsWith('<Alt>')) mask = 8;
    else if (value.startsWith('<Control>')) mask = 4;
    return mods === mask && value.split('>').at(-1) === name;
}

// Predict one letter of the visible suggestion, excluding replacements and spaces. Match the
// 160-code-point window in snapshot().
export function nextState(state,result) {
    if (!state || !result?.insert || result.replace) return null;
    const first=String.fromCodePoint(result.insert.codePointAt(0));
    if (!/^\p{L}$/u.test(first) || result.insert.length===first.length) return null;
    const before=tail(state.before+first,state.before.length+first.length,160);
    const passage=state.passage && tail(state.passage+first,state.passage.length+first.length,640);
    return {...state,before,passage,cursor:state.cursor+1};
}

// Wait for the field to confirm the separator before learning. In long documents, the text window
// shifts by one character.
export function confirmedBoundary(previous,current,separator) {
    if (!previous || !current || !/^[ .,!?]$/u.test(separator) ||
        current.cursor!==previous.cursor+1 || current.right!==previous.right) return false;
    return tail(previous.before+separator,previous.before.length+1,160)===current.before;
}
