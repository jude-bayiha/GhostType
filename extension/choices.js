// Explicit decisions are short-lived and scoped to one application and context.
// Entries contain dictionary words only. No input strings, timestamps, or key history.
const privateInput=/[\d@:/_=\\#]|\b(?:mot de passe|code secret|password|passphrase|secret|token|pin|api key)\b/iu;

function context(scope,text) {
    if (!scope || !text || privateInput.test(text)) return null;
    const clause=text.split(/[.!?;,:|\r\n]/u).at(-1);
    const tokens=clause.trimStart().toLowerCase().normalize('NFC').replaceAll('’',"'").split(/\s+/u);
    if (tokens.length<2) return null;
    const prefix=tokens.pop();
    const previous=tokens.slice(-2).join(' ');
    return {id:scope+'\n'+previous,previous,prefix,strong:tokens.length>=2};
}

function target(prefix,insert) {
    const word=insert?.match(/^\p{L}+/u)?.[0];
    return word ? prefix+word.toLowerCase() : null;
}

export class Choices {
    constructor(limit=512) {
        this.limit=limit;
        this.clear();
    }

    clear() {
        this.recent=new Map();
        this.byContext=new Map();
    }

    record(engine,scope,text,insert,accepted) {
        const state=context(scope,text);
        if (!state || typeof accepted!=='boolean' || typeof insert!=='string') return;
        const word=target(state.prefix,insert);
        if (!word || word.length<3 || !engine.canRemember(state.previous+' '+word)) return;
        const id=state.id+'\n'+word;
        const prior=this.recent.get(id);
        const direction=accepted ? 1 : -1;
        // A change of mind breaks a streak instead of creating a permanent penalty.
        const streak=Math.min(4,1+Math.max(0,(prior?.score??0)*direction));
        const score=direction*streak;
        const entry={word,score,length:state.prefix.length,context:state.id};
        this.recent.delete(id);
        this.recent.set(id,entry);
        let bucket=this.byContext.get(state.id);
        if (!bucket) this.byContext.set(state.id,bucket=new Map());
        bucket.set(word,entry);
        if (this.recent.size>this.limit) {
            const [old,item]=this.recent.entries().next().value;
            this.recent.delete(old);
            const group=this.byContext.get(item.context);
            group.delete(item.word);
            if (!group.size) this.byContext.delete(item.context);
        }
    }

    apply(engine,scope,text,answer,language) {
        if (!this.recent.size || answer?.replace) return answer;
        const state=context(scope,text);
        if (!state) return answer;
        const bucket=this.byContext.get(state.id);
        if (!bucket) return answer;
        const {prefix}=state;
        const current=target(prefix,answer?.insert);
        const vote=bucket.get(current);
        // Two explicit dismissals suppress the same offer until the user types further.
        if (vote?.score<=-2 && prefix.length<=vote.length+1) return null;
        if (answer?.confidence==='high' || !state.strong || prefix.length<2 ||
            !/^\p{Ll}+$/u.test(prefix) || !text.endsWith(prefix) ||
            (engine.ranks.fr.get(prefix)??Infinity)<500 || (engine.ranks.en.get(prefix)??Infinity)<100 ||
            (prefix.length>=4 && (engine.known.has(prefix) || engine.ranks.fr.has(prefix) || engine.ranks.en.has(prefix))))
            return answer;
        let selected;
        for (const entry of bucket.values()) {
            if (entry.score<2 || entry.word.length<=prefix.length+1 ||
                !entry.word.startsWith(prefix) || entry.length<=prefix.length ||
                (language!=='auto' && !engine.ranks[language]?.has(entry.word))) continue;
            // Competing learned words need another letter to disambiguate them.
            if (selected) return answer;
            selected=entry.word;
        }
        if (!selected || selected===current) return answer;
        return {insert:selected.slice(prefix.length),replace:'',confidence:'normal'};
    }
}
