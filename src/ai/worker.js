import {env, pipeline} from './transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL('./', import.meta.url).href;
let bot;
self.onmessage = async ({data}) => {
  try {
    if (data.type === 'load') {
      bot = await pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{
        device:'wasm', dtype:'q4',
        progress_callback(event) {
          if (!event.file?.endsWith('.onnx')) return;
          if (event.status === 'progress') {
            const pct = Math.floor(event.loaded / (event.total || 786156820) * 100);
            self.postMessage({progress: 'Downloading AI · ' + Math.min(100,pct) + '%'});
          } else if(event.status === 'done') self.postMessage({progress:'Starting AI on this device…'});
        }
      });
      self.postMessage({ready:true});
      return;
    }
    const result=await bot(data.messages,{max_new_tokens:84,do_sample:false,repetition_penalty:1.12});
    const text=result[0].generated_text.at(-1).content.trim();
    if(!text || /<\||(?:^|\n)(user|assistant|system):/i.test(text)) throw Error();
    self.postMessage({reply:text.match(/^[\s\S]*[.!?।](?=\s|$)/)?.[0] || text});
  } catch {self.postMessage({error:true});}
};
