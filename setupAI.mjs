import { pipeline } from '@huggingface/transformers';
import { resolve } from 'node:path';

console.log('Setting up FinanceGuru local AI. First download is about 795 MB.');
const bot = await pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{
  cache_dir:resolve('node_modules/.cache/financeguru'),dtype:'q4',device:'cpu',
  session_options:{intraOpNumThreads:4,interOpNumThreads:1}
});
await bot.dispose();
console.log('Ready. Refresh FinanceGuru to start chatting.');
