// Optional autoregressive language model. It predicts a distribution over
// 1,533 words, start, unknown and stop. It has no user-specific weights.
import {denseScorer} from './scorer.js';
import {unpack} from './neural.js';

const width=24, windowSize=5, hidden=64, size=1536;
const dangling={
    fr:/^(?:à|au|aux|car|ce|ces|cet|cette|comme|dans|de|des|du|d'un|d'une|en|et|je|la|le|les|leur|leurs|lui|ma|mais|me|mes|mon|ne|nos|notre|ou|par|pour|qu'il|qu'elle|que|qui|sa|se|ses|son|sur|ta|te|tes|ton|tu|un|une|vos|votre|avec|sans|quand|il|elle|ils|elles|on)$/u,
    en:/^(?:a|an|and|as|at|because|but|by|for|from|he|her|his|i|if|in|it|my|of|on|or|our|she|that|the|their|they|this|to|we|when|which|with|your)$/u,
};
const privateText=/[\d@#/:=_\\<>{}\x60]|\b(?:s[eé]cret|token|pin|api key|password|passphrase|mot de passe|confidentiel|confidential)\b/iu;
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
        this.all=Uint16Array.from({length:size},(_,i)=>i);
        this.starts=new Map();
        for (let i=0;i<words.length;i++) {
            for (let n=1;n<=2 && n<words[i].length;n++) {
                const prefix=words[i].slice(0,n);
                if (!this.starts.has(prefix)) this.starts.set(prefix,[1]);
                this.starts.get(prefix).push(i+3);
            }
        }
        this.embedding=unpack(embedding,size*width);
        this.projection=unpack(projection,width*windowSize*hidden);
        this.bias=unpack(bias,hidden);
        this.output=unpack(output,size*hidden);
        this.prior=unpack(prior,size);
        this.dense=denseScorer(this.output,this.prior);
    }

    step(ctx,prefix='') {
        const allowed=prefix ? this.starts.get(prefix) : this.all;
        if (!allowed || allowed.length<2) return null;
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
        const scores=!prefix && this.dense?.(state);
        const logits=new Float32Array(allowed.length);
        let high=-Infinity,second=-Infinity,id=0;
        for (let j=0;j<allowed.length;j++) {
            const i=allowed[j];
            let score;
            if (scores) score=scores[i];
            else {
                score=this.prior[i];
                const offset=i*hidden;
                for (let k=0;k<hidden;k++) score+=this.output[offset+k]*state[k];
            }
            // Keep an unknown-word alternative even after filtering the lexicon.
            // A matching prefix alone is insufficient evidence for a rare word.
            if (i===1 && prefix) score-=prefix.length===1 ? 2.3 : 3.7;
            logits[j]=score;
            if (score>high) {
                second=high;
                high=score;
                id=i;
            } else if (score>second) second=score;
        }
        if (scores) scores.fill(0);
        if (id<3) return null;
        let total=0;
        for (let i=0;i<logits.length;i++) total+=Math.exp(logits[i]-high);
        return {word:this.words[id-3],probability:1/total,gap:high-second};
    }

    generate(context,prefix='',text='') {
        if (context.length<2 || prefix.length>2 || privateText.test(text) ||
            !this.ids.has(context.at(-1))) return null;
        const history=context.slice(-windowSize);
        const output=[];
        let joint=1,usable=0;
        for (let i=0;i<4;i++) {
            const token=this.step(history,i===0?prefix:'');
            if (!token) break;
            const {word,probability,gap}=token;
            if ((i===0 && (!word.startsWith(prefix) || word===prefix)) ||
                probability<(i ? .58 : prefix ? .59 : .47) || gap<.9 ||
                word===history.at(-1) || output.includes(word)) break;
            joint*=probability;
            if (joint<.4) break;
            output.push(word);
            history.push(word);
            const linked=i>0 && probability>=.83 && /^(?:de|to|of)$/u.test(word);
            if ((linked || !dangling[this.lang].test(word)) &&
                (i>0 || (joint>=(prefix ? .68 : .63) && word.length>=4))) usable=i+1;
        }
        if (!usable) return null;
        const phrase=output.slice(0,usable).map(w=>spell(w,this.lang)).join(' ');
        const rest=phrase.slice(prefix.length);
        if (rest.length<(prefix ? 3 : 4)) return null;
        return text.includes('’') ? rest.replaceAll("'",'’') : rest;
    }
}
