// Speed up only full-vocabulary scoring. Small prefix lists stay in JS.
// The optional WebAssembly module has no imports, system calls or dynamic
// allocation. Its fixed layout is documented in scorer.wat.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

let compiled;
function kernel() {
    if (compiled!==undefined) return compiled;
    compiled=null;
    if (typeof WebAssembly!=='object') return null;
    const dir=Gio.File.new_for_uri(import.meta.url).get_parent();
    const bytes=GLib.file_get_contents(dir.get_child('scorer.wasm').get_path())[1];
    compiled=new WebAssembly.Module(bytes);
    return compiled;
}

export function denseScorer(output,prior) {
    try {
        const module=kernel();
        if (!module || output.length!==1536*64 || prior.length!==1536) return null;
        const {memory,score}=new WebAssembly.Instance(module).exports;
        const hidden=new Float32Array(memory.buffer,0,64);
        const weights=new Float32Array(memory.buffer,6400,1536*64);
        const scores=new Float64Array(memory.buffer,399616,1536);
        new Float32Array(memory.buffer,256,1536).set(prior);
        // Interleave eight words per block. Summation order within each
        // word is exactly the one used in the scalar JS implementation.
        for (let i=0;i<1536;i+=8) {
            for (let j=0;j<64;j++) {
                for (let k=0;k<8;k++) weights[i*64+j*8+k]=output[(i+k)*64+j];
            }
        }
        return state=>{
            hidden.set(state);
            score();
            hidden.fill(0);
            return scores;
        };
    } catch {
        // Missing file, unsupported SIMD or a runtime policy blocking Wasm.
        return null;
    }
}
