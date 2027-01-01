import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { isIP } from 'node:net';

const model = 'onnx-community/Qwen2.5-0.5B-Instruct';
const cache = resolve('node_modules/.cache/financeguru');
const installed = () => ['config.json','tokenizer.json','tokenizer_config.json','onnx/model_q4.onnx']
  .every(file=>existsSync(resolve(cache,model,file)) && statSync(resolve(cache,model,file)).size>0);
let loading;
let busy=false;

async function loadModel() {
  const { pipeline } = await import('@huggingface/transformers');
  return pipeline('text-generation',model,{
    device:'cpu', dtype:'q4', cache_dir:cache, local_files_only:true,
    session_options:{intraOpNumThreads:4,interOpNumThreads:1}
  });
}

export async function generate(messages) {
  loading ??= loadModel().catch(error=>{loading=undefined;throw error;});
  const bot=await loading;
  const output=await bot(messages,{max_new_tokens:84,do_sample:false,repetition_penalty:1.12});
  const answer=output[0].generated_text.at(-1).content.trim();
  if (!answer || /<\||(?:^|\n)(user|assistant|system):/i.test(answer)) throw Error('Invalid response');
  const complete = answer.match(/^[\s\S]*[.!?।](?=\s|$)/)?.[0];
  return complete || answer;
}

// Same machine only. Never relay chat content to a hosted model.
export async function localChat(req,res) {
  const reply=(status,body)=>{
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify(body));
  };
  const ip=req.socket.remoteAddress;
  if (!isIP(ip || '') || !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(ip) ||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host||'') ||
      (req.headers.origin && !['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))) {
    return reply(403,{available:false});
  }
  if(req.method==='GET') return reply(200,{available:installed()});
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')) return reply(400,{});
  if(!installed()) return reply(503,{available:false});
  if(busy) return reply(429,{});
  busy=true;
  try {
    let data='';
    req.setEncoding('utf8');
    for await(const chunk of req){
      data+=chunk;
      if(data.length>10000) return reply(413,{});
    }
    const {messages}=JSON.parse(data);
    if(!Array.isArray(messages)||messages.length>7||messages.at(-1)?.role!=='user'||
      messages.some(m=>!['user','assistant','system'].includes(m?.role)||typeof m.content!=='string'||m.content.length>1700))
      return reply(400,{});
    const answer=await generate(messages);
    return reply(200,{reply:answer});
  } catch {
    return reply(503,{error:'Local model unavailable'});
  } finally { busy=false; }
}
