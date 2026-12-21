const keys=()=>(process.env.GEMINI_KEYS||process.env.GEMINI_API_KEY||'').split(',').map(s=>s.trim()).filter(Boolean);
let CACHE=null;
export async function models(){
 if(CACHE)return CACHE;
 const k=keys()[0];if(!k)return [];
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',{headers:{'x-goog-api-key':k}});
 const j=await r.json();
 CACHE=(j.models||[]).map(m=>m.name.replace('models/',''));return CACHE;
}
export async function pick(re,avoid){
 const l=await models();
 return l.filter(n=>re.test(n)&&!(avoid&&avoid.test(n))).sort().reverse();
}
export async function gem(model,body){
 const ks=keys();if(!ks.length)throw new Error('no key');
 let last='';
 for(const k of ks){
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':k},body:JSON.stringify(body)});
  if(r.ok)return r.json();
  const t=await r.text();last='gemini '+r.status+' '+t.slice(0,200);
  if(![429,403,500,503].includes(r.status))break;
 }
 throw new Error(last);
}
