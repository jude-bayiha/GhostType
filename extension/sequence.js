// Génération bornée aux transitions fréquentes après une frontière de mot.
// Une préférence calculée sur une liste tronquée ne vaut pas une probabilité.
export function continuation(table,context,lang) {
    if (!table || context.length<2) return null;
    const history=context.slice(-3), next=[];
    while (next.length<3) {
        let list;
        for (let n=history.length;n>=2;n--) {
            const key=history.slice(-n).join(' ');
            if (Object.hasOwn(table,key)) { list=table[key]; break; }
        }
        if (!list?.length) break;
        const [word,count]=list[0];
        if (count<(next.length ? 8 : 15) || !/^\p{L}+$/u.test(word) ||
            next.includes(word) || word===history.at(-1)) break;
        const total=list.reduce((sum,pair)=>sum+pair[1],0);
        if (count/total<(next.length ? .6 : .5) || count<2*(list[1]?.[1]??0)) break;
        next.push(lang==='en' && word==='i' ? 'I' : word);
        history.push(word);
        if (history.length>3) history.shift();
    }
    return next.length>=2 ? next.join(' ') : null;
}
