import GLib from 'gi://GLib';
import {Generator} from '../extension/generator.js';

const bytes=GLib.file_get_contents('extension/scorer.wasm')[1];
const available=typeof WebAssembly==='object' && WebAssembly.validate(bytes);
const data=JSON.parse(new TextDecoder().decode(GLib.file_get_contents('extension/generator.json')[1]));
let seed=7619,checked=0;
const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/0x80000000)-1;
for (const lang of ['fr','en']) {
    const net=new Generator(data,lang);
    if (!!net.dense!==available) throw Error('Unexpected scoring backend');
    if (available) {
        for (let n=0;n<128;n++) {
            const state=Float32Array.from({length:64},random);
            const scores=net.dense(state);
            for (let row=0;row<net.prior.length;row++) {
                let value=net.prior[row];
                for (let j=0;j<64;j++) value+=net.output[row*64+j]*state[j];
                if (!Object.is(value,scores[row])) throw Error('Inconsistent score at row '+row);
                checked++;
            }
        }
    }
    const ctx=lang==='fr' ? ['cet','ordinateur','ne'] : ['what','are','we','supposed'];
    const prefix=lang==='fr' ? 'f' : '';
    const expected=lang==='fr' ? 'onctionne pas' : 'to do';
    if (net.generate(ctx,prefix)!==expected) throw Error('Bad generated phrase');
    net.dense=null;
    if (net.generate(ctx,prefix)!==expected) throw Error('Bad JS fallback');
}
print('Verified JS generation and '+checked+' identical accelerated scores');
