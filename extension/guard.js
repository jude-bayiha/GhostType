// GNOME indique des positions en points de code. Limiter la copie au voisinage
// du curseur, même si le client fournit un document entier.
export function snapshot(text,cursor,anchor) {
    if (typeof text!=='string' || !text || cursor!==anchor || !Number.isInteger(cursor) ||
        cursor<1 || cursor>text.length || text.length>262144) return null;
    let offset=cursor;
    if (/[\ud800-\udbff]/.test(text)) {
        offset=0;
        for(let i=0;i<cursor;i++) {
            if (offset>=text.length) return null;
            offset+=text.codePointAt(offset)>0xffff ? 2 : 1;
        }
    }
    const right=text.slice(offset,offset+12);
    // Certains champs contenteditable terminent une ligne par une sentinelle.
    // Conserver les positions et le texte exacts pour la validation.
    const visible=right.replace(/^[\u200b\ufeff]+/u,'');
    if ((!visible && right.length===12) || (visible && !/^[\s.,!?;:…»”"’)}\]]/u.test(visible))) return null;
    const before=Array.from(text.slice(Math.max(0,offset-320),offset)).slice(-160).join('');
    if (!/\S/u.test(before)) return null;
    return {before,cursor,right,inline:!visible || /^[\r\n]/u.test(visible)};
}

export function contextTail(...values) {
    return snapshot(...values)?.before??null;
}

export function matches(a,b) {
    return !!a && !!b && a.cursor===b.cursor && a.before===b.before && a.right===b.right;
}

// Certaines interfaces renvoient d’abord l’état qui précède la frappe.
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

// Une lettre de la proposition visible, jamais un remplacement ou une espace.
// Reproduire exactement la fenêtre de 160 points de code de snapshot().
export function nextState(state,result) {
    if (!state || !result?.insert || result.replace) return null;
    const first=String.fromCodePoint(result.insert.codePointAt(0));
    if (!/^\p{L}$/u.test(first) || result.insert.length===first.length) return null;
    const before=Array.from(state.before+first).slice(-160).join('');
    return {...state,before,cursor:state.cursor+1};
}

// L’apprentissage attend la confirmation du séparateur par le champ. Un
// document long fait glisser d’un caractère la fenêtre de texte reçue.
export function confirmedBoundary(previous,current,separator) {
    if (!previous || !current || !/^[ .,!?]$/u.test(separator) ||
        current.cursor!==previous.cursor+1 || current.right!==previous.right) return false;
    return Array.from(previous.before+separator).slice(-160).join('')===current.before;
}
