// Extraction hors ligne sur le corpus de développement fourni par train.py.
import GLib from 'gi://GLib';
import {Engine} from '../extension/engine.js';
import {features} from '../extension/ranking.js';

const read=path=>new TextDecoder().decode(GLib.file_get_contents(path)[1]);
const engine=Engine.load(name=>read('extension/'+name));
const goals=JSON.parse(read(ARGV[0]));
let expected;
engine.choose=(top,length)=>{
    const index=top.findIndex(item=>item.word===expected);
    if (top.length>=2 && index>=0 && !top.some(item=>item.strong)) {
        const rows=top.map(item=>{
            const base=features(item);
            return [...base,...base.map(x=>item.french ? x : 0),...base.map(x=>length<=2 ? x : 0)];
        });
        print(JSON.stringify([rows,index]));
    }
    return top[0];
};
for (const lang of ['fr','en']) {
    for (const line of goals[lang]) {
        const [head,word]=line.split('|');
        expected=word;
        for (let n=0;n<word.length;n++) engine.predict(head+word.slice(0,n));
    }
}
