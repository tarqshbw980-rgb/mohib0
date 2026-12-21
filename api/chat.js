ةimport {gem,pick} from './_g.js';
export default async function handler(req,res){
 try{
  const {messages=[],tier='default'}=req.body||{};
  const bad=/tts|image|live|audio|embed|vision|learnlm|gemma|robotics|computer|exp/;
  const q=tier!=='complex';
  const ms=[process.env.CHAT_MODEL,...(q?await pick(/flash-lite/,bad):await pick(/pro/,bad)),...await pick(/flash/,bad)].filter(Boolean);
  const contents=messages.map(m=>({role:m.role==='user'?'user':'model',parts:[{text:String(m.content)}]}));
  const im=(req.body?.imgs||[]).slice(0,3);if(im.length&&contents.length)contents[contents.length-1].parts.push(...im.map(i=>({inlineData:{mimeType:i.m,data:i.d}})));
  let err='';
  for(const m of ms){
   try{
    const body={contents,generationConfig:{maxOutputTokens:2048}};
    if(q)body.generationConfig.thinkingConfig={thinkingBudget:0};
    const j=await gem(m,body);
    const t=(j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('');
    if(!t)throw new Error('empty');
    return res.json({text:t});
   }catch(e){err+=m+': '+String(e.message).slice(0,80)+' | '}
  }
  throw new Error(err||'no model');
 }catch(e){res.status(500).json({error:String(e.message)})}}
