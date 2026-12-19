const keys=()=>(process.env.GEMINI_KEYS||process.env.GEMINI_API_KEY||'').split(',').map(s=>s.trim()).filter(Boolean);
export async function gem(model,body){
 const ks=keys();if(!ks.length)throw new Error('no key');
 let last;
 for(const k of ks){
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':k},body:JSON.stringify(body)});
  if(r.ok)return r.json();
  last=r.status;if(![429,403,500,503].includes(r.status))break;
 }
 throw new Error('gemini '+last);
}
