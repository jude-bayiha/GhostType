// Les 17 amorces du premier test de latence.
export const samples=['Je travaille ac','Je travaille actuellement','Je veux act','je dois prendre le tra',
    'les enfants joue','J’ai un problme','I have a ques','bonjour','Je me souviens de',
    "I'm working on a proj",'je veux me conne','je voulais te dem','Je travaille sur mon ord',
    'Je voudrais comprendre ','elle est très int','mer','je suis en train de '];

// Un second parcours, sans répétitions ni texte personnel. Simuler des frappes
// successives et des corrections à partir d’amorces du corpus livré.
export function inputs(contexts, size) {
    const pool=[];
    for (const lang of ['fr','en']) {
        for (const [context,list] of Object.entries(contexts[lang])) {
            if (!context.includes(' ')) continue;
            const hit=list.find(([word])=>word.length>=4);
            if (hit) pool.push([context,hit[0]]);
        }
    }
    let seed=793;
    function random(n) {
        seed=(Math.imul(1664525,seed)+1013904223)>>>0;
        return seed%n;
    }
    const result=new Set();
    for (let i=pool.length;i>0 && result.size<size;) {
        const j=random(i--);
        const [before,word]=pool[j];
        pool[j]=pool[i];
        const typo=random(word.length-1);
        const variants=[word.slice(0,typo)+word[typo+1]+word[typo]+word.slice(typo+2),
            word.slice(0,typo)+word.slice(typo+1), word.normalize('NFD').replace(/\p{M}/gu,''),word+' '];
        for (let n=1;n<=word.length;n++) result.add(before+' '+word.slice(0,n));
        result.add(before+' '+variants[random(4)]);
    }
    if (result.size<size) throw Error('Corpus trop petit');
    return [...result].slice(0,size);
}
