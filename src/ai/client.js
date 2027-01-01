// This module only runs in the static public build. No user content goes to a remote API.
let worker;
let ready = false;
let current;
export const aiReady = () => ready;
export function releaseAI() {
  worker?.terminate();
  worker = undefined;
  ready = false;
  current?.fail();
}

function run(data, signal, progress) {
  return new Promise((resolve,reject)=>{
    if (!worker || current || signal.aborted) return reject(Error('AI unavailable'));
    const finish=(error,value)=>{
      clearTimeout(timer);
      signal.removeEventListener('abort',releaseAI);
      current=undefined;
      if(error) reject(Error('AI unavailable'));
      else resolve(value);
    };
    const timer=setTimeout(releaseAI,data.type==='load'?900000:240000);
    signal.addEventListener('abort',releaseAI,{once:true});
    current={fail:()=>finish(true)};
    worker.onerror=releaseAI;
    worker.onmessage=({data:message})=>{
      if(message.progress) return progress?.(message.progress);
      if(message.error) return releaseAI();
      if(message.ready) ready=true;
      finish(false,message);
    };
    worker.postMessage(data);
  });
}

export async function startAI(signal,progress) {
  if (ready) return;
  worker = new Worker(import.meta.env.BASE_URL+'ai/worker.js?v=2',{type:'module'});
  await run({type:'load'},signal,progress);
}

export const browserReply = (messages,signal)=>run({type:'chat',messages},signal);
