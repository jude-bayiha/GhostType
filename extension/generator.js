// Optional autoregressive language model. It predicts a distribution over
// 1,533 words, start, unknown and stop. It has no user-specific weights.
import {unpack} from './neural.js';

const width=24, windowSize=5, hidden=64, size=1536;
const dangling={
    fr:/^(?:à|au|aux|car|ce|ces|cet|cette|comme|dans|de|des|du|d'un|d'une|en|et|je|la|le|les|leur|leurs|lui|ma|mais|me|mes|mon|ne|nos|notre|ou|par|pour|qu'il|qu'elle|que|qui|sa|se|ses|son|sur|ta|te|tes|ton|tu|un|une|vos|votre|avec|sans|quand|il|elle|ils|elles|on)$/u,
    en:/^(?:a|an|and|as|at|because|but|by|for|from|he|her|his|i|if|in|it|my|of|on|or|our|she|that|the|their|they|this|to|we|when|which|with|your)$/u,
};
const privateText=/[\d@#/:=_\\<>{}\x60]|\b(?:secret|s[eé]cret|token|pin|api key|password|passphrase|mot de passe|confidentiel|confidential)\b/iu;
const spell=(w,lang)=>lang==='en' && /^i(?:'|$)/u.test(w) ? 'I'+w.slice(1) : w;

export class Generator {
    constructor(data,lang) {
        if (data.format!==1 || data.window!==windowSize || data.width!==width || data.hidden!==hidden)
            throw Error('Unsupported generator format');
        const [words,embedding,projection,bias,output,prior]=data[lang];
        if (words.length!==size-3 || new Set(words).size!==words.length ||
            !words.every(w=>w.length<=20 && /^\p{L}+(?:['-]\p{L}+)*$/u.test(w)))
            throw Error('Invalid generator vocabulary');
        this.lang=lang;
        this.words=words;
        this.ids=new Map(words.map((word,i)=>[word,i+3]));
        this.embedding=unpack(embedding,size*width);
        this.projection=unpack(projection,width*windowSize*hidden);
        this.bias=unpack(bias,hidden);
        this.output=unpack(output,size*hidden);
        this.prior=unpack(prior,size);
    }

    step(ctx) {
        const state=new Float32Array(this.bias);
        for (let i=0;i<windowSize;i++) {
            const pos=ctx.length-windowSize+i;
            const id=pos<0 ? 0 : this.ids.get(ctx[pos])??1;
            for (let j=0;j<width;j++) {
                const value=this.embedding[id*width+j];
                const offset=(i*width+j)*hidden;
                for (let k=0;k<hidden;k++) state[k]+=value*this.projection[offset+k];
            }
        }
        for (let i=0;i<hidden;i++) state[i]=Math.tanh(state[i]);
        const logits=new Float32Array(size);
        let high=-Infinity,second=-Infinity,id=0;
        for (let i=0;i<size;i++) {
            let score=this.prior[i];
            const offset=i*hidden;
            for (let j=0;j<hidden;j++) score+=this.output[offset+j]*state[j];
            logits[i]=score;
            if (score>high) {
                second=high;
                high=score;
                id=i;
            } else if (score>second) second=score;
        }
        if (id<3) return null;
        let total=0;
        for (let i=0;i<size;i++) total+=Math.exp(logits[i]-high);
        return {word:this.words[id-3],probability:1/total,gap:high-second};
    }

    generate(context,prefix='',text='') {
        if (context.length<2 || prefix.length>2 || privateText.test(text) ||
            !this.ids.has(context.at(-1))) return null;
        const history=context.slice(-windowSize);
        const output=[];
        let joint=1,usable=0;
        for (let i=0;i<4;i++) {
            const token=this.step(history);
            if (!token) break;
            const {word,probability,gap}=token;
            if ((i===0 && (!word.startsWith(prefix) || word===prefix)) ||
                probability<(i ? .48 : prefix ? .23 : .40) || gap<.68 ||
                word===history.at(-1) || output.includes(word)) break;
            joint*=probability;
            if (joint<(prefix ? .16 : .28)) break;
            output.push(word);
            history.push(word);
            if (!dangling[this.lang].test(word) && (i>0 || (joint>=.65 && word.length>=5))) usable=i+1;
        }
        if (!usable) return null;
        const phrase=output.slice(0,usable).map(w=>spell(w,this.lang)).join(' ');
        const rest=phrase.slice(prefix.length);
        if (rest.length<4) return null;
        return text.includes('’') ? rest.replaceAll("'",'’') : rest;
    }
}
