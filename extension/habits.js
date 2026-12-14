// Un seul plafond pour toutes les applications. Seuls les groupes répétés
// rejoignent l’index utilisé pendant la frappe.
export class Habits {
    constructor(limit=1500) {
        this.limit=limit;
        this.recent=new Map();
        this.index=new Map();
    }

    clear() {
        this.recent.clear();
        this.index.clear();
    }

    add(scope,phrase) {
        const application=scope+'\n';
        const key=application+phrase;
        const group=application+phrase.slice(0,4);
        const entry=this.recent.get(key) ?? {phrase,count:0,group};
        entry.count=Math.min(999,entry.count+1);
        this.recent.delete(key);
        this.recent.set(key,entry);
        if (entry.count>=2) {
            const bucket=this.index.get(group) ?? new Set();
            bucket.delete(entry);
            bucket.add(entry);
            this.index.set(group,bucket);
        }
        if (this.recent.size>this.limit) {
            const [oldest,item]=this.recent.entries().next().value;
            this.recent.delete(oldest);
            const bucket=this.index.get(item.group);
            if (bucket) {
                bucket.delete(item);
                if (!bucket.size) this.index.delete(item.group);
            }
        }
    }

    matching(scope,tail) {
        return this.index.get(scope+'\n'+tail.slice(0,4));
    }
}
