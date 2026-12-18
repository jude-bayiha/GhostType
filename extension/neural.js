import GLib from 'gi://GLib';

const width=16, windowSize=4, hidden=32;
export function unpack([scale,encoded],size) {
    const bytes=GLib.base64_decode(encoded);
    if (!(scale>0) || !Number.isFinite(scale) || bytes.length!==size) throw Error('Incomplete prediction network');
    const values=new Float32Array(size);
    for (let i=0;i<size;i++) values[i]=((bytes[i]<<24)>>24)*scale;
    return values;
}

// Score only the shortlisted candidates to avoid scanning the vocabulary on each keystroke.
export class Network {
    constructor([vocabulary,embed,proj,out]) {
        const size=vocabulary.length+2;
        this.ids=new Map(vocabulary.map((word,i)=>[word,i+2]));
        this.embed=unpack(embed,size*width);
        this.proj=unpack(proj,width*windowSize*hidden);
        this.out=unpack(out,size*hidden);
    }

    context(ctx) {
        const state=new Float32Array(hidden);
        for (let i=0;i<windowSize;i++) {
            const index=ctx.length-windowSize+i;
            const id=index<0 ? 0 : this.ids.get(ctx[index])??1;
            for (let j=0;j<width;j++) {
                const v=this.embed[id*width+j];
                const offset=(i*width+j)*hidden;
                for (let k=0;k<hidden;k++) state[k]+=v*this.proj[offset+k];
            }
        }
        for (let k=0;k<hidden;k++) state[k]=Math.tanh(state[k]);
        return state;
    }

    score(state,word) {
        const id=this.ids.get(word);
        if (id===undefined) return null;
        let score=0;
        for (let k=0;k<hidden;k++) score+=state[k]*this.out[id*hidden+k];
        return score;
    }

    rank(top,base,ctx) {
        if (!ctx.length || !base.primary || !this.ids.has(base.word)) return base;
        let winner=base, threshold=1.5, state, baseline;
        for (const item of top) {
            if (item===base || !item.primary || !this.ids.has(item.word) ||
                (base.syntax>1 && base.syntax>item.syntax) || item.syntax<Math.min(0,base.syntax) ||
                (ctx.at(-1)==='de' && item.word===base.word+'s' && !item.n && !item.semantic) ||
                item.n<base.n || item.semantic<base.semantic) continue;
            if (!state) {
                state=this.context(ctx);
                baseline=this.score(state,base.word);
            }
            const value=this.score(state,item.word)-baseline+
                .5*Math.min(0,item.score-base.score);
            if (value>threshold) { threshold=value; winner=item; }
        }
        return winner;
    }
}
