// Une catégorie unique par position du jeu d’essai. Ne jamais afficher le texte.
import GLib from 'gi://GLib';
import {model} from '../tests/model.js';

const engine=await model(ARGV[0]??'extension');
const sample=JSON.parse(new TextDecoder().decode(GLib.file_get_contents(ARGV[1]??'tests/messages.json')[1]));
const choose=engine.choose;
let selected, retained;
engine.choose=(top,...args)=>{
    retained=top;
    selected=choose(top,...args);
    return selected;
};
for (const lang of ['fr','en']) {
    const counts={positions:0,exact:0,missing:0,filtered:0,ranking:0,other:0};
    for (const line of sample[lang]) {
        const [head,word]=line.split('|');
        const goal=Array.from(word);
        for (let n=0;n<goal.length;n++) {
            counts.positions++;
            selected=retained=null;
            const prefix=goal.slice(0,n).join('');
            const result=engine.predict(head+prefix);
            if (result && !result.replace && prefix+result.insert===word) counts.exact++;
            else if (!engine.ranks[lang].has(word.toLowerCase())) counts.missing++;
            else if (retained?.some(x=>x.word===word) && selected?.word!==word) counts.ranking++;
            else if (retained || !result) counts.filtered++;
            else counts.other++; // Expression ou correction prioritaire.
        }
    }
    const {positions,...groups}=counts;
    if (positions!==Object.values(groups).reduce((a,b)=>a+b,0)) throw Error('Total incohérent');
    print(JSON.stringify({lang,...counts}));
}
