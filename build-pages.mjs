import {build} from 'vite';
import {mkdir,copyFile,writeFile} from 'node:fs/promises';
await build({mode:'pages',base:'/FinanceGuru/'});
await mkdir('dist/ai',{recursive:true});
for(const name of ['transformers.min.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm']){
  await copyFile('node_modules/@huggingface/transformers/dist/'+name,'dist/ai/'+name);
}
await copyFile('node_modules/@huggingface/transformers/LICENSE','dist/ai/LICENSE.txt');
await copyFile('src/ai/worker.js','dist/ai/worker.js');
await writeFile('dist/.nojekyll','');
