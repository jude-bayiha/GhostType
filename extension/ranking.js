import {weights} from './weights.js';

// Maintenir cinq places, sans trier les grandes listes de préfixes.
// Une égalité conserve la priorité du dictionnaire.
export function shortlist(candidates) {
    const top=[];
    for (const candidate of candidates.values()) {
        let i=top.length;
        if (i===5 && candidate.score<=top[4].score) continue;
        while (i>0 && candidate.score>top[i-1].score) {
            if (i<5) top[i]=top[i-1];
            i--;
        }
        top[i]=candidate;
    }
    return top;
}

// Le générateur d’exemples et le moteur utilisent les mêmes treize indices.
export function features({frequency,syntax,n,logCount,semantic,bias,primary}) {
    const f=(frequency-4)/4, a=syntax/4, order=n/3, c=logCount/6;
    const context=n>0 ? 1 : 0, s=semantic/4;
    return [f,a,Math.max(a,0),order,context,c,order*c,s,bias/4,Number(primary),
        context*a,s*context,context*f];
}

// Additionner les coefficients généraux, ceux du français et ceux des
// amorces courtes une seule fois au chargement du module.
const profiles=Array.from({length:4},(_,mode)=>weights.slice(0,13).map((v,i)=>
    v+((mode&1) ? weights[i+13] : 0)+((mode&2) ? weights[i+26] : 0)));

export function choose(top,length,elision) {
    const first=top[0];
    if (top.length<2 || !length || elision || top.some(item=>item.strong)) return first;
    let best=first, high=-Infinity;
    for (const item of top) {
        // Un autre candidat doit avoir un indice de contexte, respecter la langue
        // dominante et préserver une indication grammaticale forte.
        if (item!==first && ((!item.n && !item.semantic) ||
            (first.syntax>1 && item.syntax<first.syntax) ||
            (first.primary && !item.primary))) continue;
        const row=features(item);
        const profile=profiles[(item.french ? 1 : 0)+(length<=2 ? 2 : 0)];
        let value=0;
        for (let i=0;i<row.length;i++) value+=profile[i]*row[i];
        if (value>high) {
            high=value;
            best=item;
        }
    }
    return best;
}
