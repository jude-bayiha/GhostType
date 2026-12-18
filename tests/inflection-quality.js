// Reproducible synthetic stress test. This measures productive morphology, not
// the accuracy of a proofreader on natural prose. The reference lexicon is
// always taken from the current checkout, even when comparing old engines.
import GLib from 'gi://GLib';
import {model} from './model.js';

const engine=await model(ARGV[0]??'extension');
const {entries,patterns}=JSON.parse(new TextDecoder().decode(GLib.file_get_contents('extension/fr-inflections.json')[1]));
const results=new Map();
const show=ARGV.includes('--verbose');
function measure(group,head,input,target) {
    let row=results.get(group);
    if (!row) results.set(group,row={group,total:0,correct:0,wrong:0,missing:0});
    const text=head+input;
    const answer=engine.predict(text,'fr');
    if (answer && !text.endsWith(answer.replace)) throw Error('Unexpected source span');
    const output=answer ? text.slice(0,text.length-answer.replace.length)+answer.insert : text;
    row.total++;
    if (input===target ? !answer?.replace : output===head+target) row.correct++;
    else {
        if (answer) row.wrong++;
        else row.missing++;
        if (show && row.wrong+row.missing<=8)
            print(JSON.stringify({group,text,target,output}));
    }
}

const subjects=['je ','tu ','il ','nous ','vous ','elles '];
const counts={v:0,n:0,a:0};
let seed=7129;
const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
for (const [stem,pattern,freq] of entries) {
    const row=patterns[pattern],kind=row[0];
    if (freq<5 || next()%5!==0 || counts[kind]>=640) continue;
    counts[kind]++;
    const form=i=>row[i]===null ? '' : stem+row[i];
    if (kind==='v') {
        for (const [offset,name] of [[6,'present'],[12,'imperfect'],[18,'future'],[24,'conditional']]) {
            const person=Math.floor((next()/2**32)*6);
            const word=form(offset+person);
            const source=form(offset+(person+2)%6);
            if (word.length<3 || source.length<3 || source===word) continue;
            const head=person===0 && /^[aeiouàâéèêîôùûh]/u.test(word) ? 'j’' : subjects[person];
            measure('valid-verb',head,word,word);
            if (![6,12,18,24,30,36].some(base=>form(base+person)===source))
                measure(name,head,source,word);
            const prefix=word.slice(0,-2);
            if (offset===6 && prefix.length>=4) measure('present-prefix',head,prefix,word);
        }
        if (form(2) && form(1)!==form(2)) measure('participle','nous avons ',form(1),form(2));
        if (form(1) && form(9) && form(33) && form(9)!==form(33))
            measure('subjunctive','il faut que nous ',form(9),form(33));
    } else if (kind==='a') {
        if (!form(1) || !form(4) || form(1)===form(4)) continue;
        measure('adjective','elles sont ',form(1),form(4));
        measure('valid-adjective','elles sont ',form(4),form(4));
    } else {
        const sg=form(1)||form(2),pl=form(3)||form(4);
        if (!sg || !pl || sg===pl) continue;
        measure('noun','les ',sg,pl);
        measure('valid-noun','les ',pl,pl);
    }
}
for (const stats of results.values()) print(JSON.stringify(stats));
