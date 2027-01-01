const $=id=>document.getElementById(id);
const status=(message,type="")=>{$("status").textContent=message;$("status").className=type;};
const PRESETS={
  local:{url:"http://127.0.0.1:18181",model:"autofill-local",placeholder:"No key required",local:true},
  groq:{url:"https://api.groq.com/openai/v1/chat/completions",model:"openai/gpt-oss-120b",placeholder:"gsk_...",local:false},
  openrouter:{url:"https://openrouter.ai/api/v1/chat/completions",model:"openrouter/free",placeholder:"sk-or-...",local:false},
  cloudflare:{url:"https://api.cloudflare.com/client/v4/accounts/YOUR_ACCOUNT_ID/ai/v1/chat/completions",model:"@cf/meta/llama-3.3-70b-instruct-fp8",placeholder:"Cloudflare API Token",local:false},
  sambanova:{url:"https://api.sambanova.ai/v1/chat/completions",model:"gpt-oss-120b",placeholder:"SambaNova API key",local:false},
  nvidia:{url:"https://integrate.api.nvidia.com/v1/chat/completions",model:"nvidia/nemotron-3.5-super-vl-120b-a12b",placeholder:"nvapi-...",local:false},
  openai:{url:"https://api.openai.com/openai/v1/chat/completions",model:"gpt-4o-mini",placeholder:"sk-...",local:false},
  gemini:{url:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",model:"gemini-2.5-flash",placeholder:"AIza...",local:false},
  custom:{url:"",model:"",placeholder:"API key",local:false}
};
let tabId,busy=false,hasKey=false,isLocal=true,tracking=false,polling=false,savedKeys={},savedUrls={};
function controls(){
  $("run").disabled=busy||(!isLocal&&!hasKey);
  $("stop").hidden=!busy;
  $("check").disabled=busy;
  $("repair").disabled=busy||!$("check").checked;
  $("advance").disabled=busy||!$("check").checked;
  $("quiz").disabled=busy||!$("check").checked;
  $("fallback").disabled=busy;
  $("max-steps").disabled=busy||!$("check").checked||!$("advance").checked;
  $("run").textContent=$("advance").checked&&$("check").checked?"Start automation":"Scan & Fill";
  $("instruction").disabled=busy;
  $("provider").disabled=busy;$("key").disabled=busy;$("api-url").disabled=busy;$("model").disabled=busy;$("clear").disabled=busy;
  $("test").disabled=busy;
  $("few-shot").disabled=busy;$("export-training").disabled=busy;$("clear-training").disabled=busy;
  $("settings-form").querySelector('[type="submit"]').disabled=busy;
  $("local-box").hidden=!isLocal;
  $("key-wrap").hidden=isLocal;
  $("clear").hidden=isLocal||!hasKey;
}
function showState(state){
  if(!state)return;
  busy=!!state.running;
  $("progress").hidden=state.stage==="Ready";
  $("stage").textContent=state.stage||"Ready";
  if(state.step!=null){
    const stepText=state.maxSteps>0?`${state.advanced||0}/${state.maxSteps} steps`:`${state.advanced||0} steps`;
    $("stats").textContent=`${stepText} · ${state.corrections||0}/4 fixes`;
  }else{
    $("stats").textContent=`${state.checks||0} check(s) · ${state.corrections||0}/4 fixes`;
  }
  status(state.message||"Ready to scan.",state.error?"error":state.running?"":"success");
  controls();
}
async function poll(){
  if(!tracking||polling||tabId==null)return;
  polling=true;
  try{
    const state=await chrome.runtime.sendMessage({type:"GET_STATE",tabId});
    if(state){showState(state);tracking=state.running;}
  }catch{}finally{polling=false;}
}
async function refreshTraining(){
  try{
    const res=await chrome.runtime.sendMessage({type:"GET_TRAINING_STATS"});
    $("training-count").textContent=`Saved verified examples: ${res?.count||0}`;
  }catch{}
}
async function testLocal(show=true){
  if(!isLocal)return;
  $("test").disabled=true;$("connection").textContent="Checking…";
  try{
    const result=await chrome.runtime.sendMessage({type:"LOCAL_HEALTH",apiUrl:$("api-url").value.trim()});
    $("connection").textContent=result?.ok?"Connected":"Offline";
    $("connection").className=result?.ok?"connection online":"connection";
    if(show&&!busy)status(result?.ok?result.message:result?.error||"Local server not ready.",result?.ok?"success":"error");
  }catch(e){$("connection").textContent="Offline";if(show&&!busy)status(e.message,"error");}
  finally{$("test").disabled=busy;}
}
async function refresh(){
  const {apiKey,groqKey,providerKeys,providerUrls,apiUrl,provider,model,autoCheck,autoRepair,autoAdvance,autoQuiz,autoFallback,maxSteps,fewShotEnabled}=await chrome.storage.local.get(["apiKey","groqKey","providerKeys","providerUrls","apiUrl","provider","model","autoCheck","autoRepair","autoAdvance","autoQuiz","autoFallback","maxSteps","fewShotEnabled"]);
  savedKeys={...(providerKeys||{})};
  if(groqKey&&!savedKeys.groq)savedKeys.groq=groqKey;
  savedUrls={...(providerUrls||{})};
  const p=PRESETS[provider]?provider:(apiKey||groqKey?"groq":"local");
  isLocal=p==="local"||/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(apiUrl||"");
  hasKey=isLocal?false:!!(savedKeys[p]||apiKey||groqKey);
  $("provider").value=p;
  $("key").placeholder=hasKey?"Key saved • leave blank to keep":PRESETS[p].placeholder;
  $("api-url").value=apiUrl||savedUrls[p]||PRESETS[p].url;
  $("model").value=model||PRESETS[p].model;
  $("check").checked=autoCheck!==false;$("repair").checked=autoRepair!==false;$("advance").checked=autoAdvance!==false;
  $("quiz").checked=autoQuiz!==false;
  $("fallback").checked=autoFallback!==false;
  $("few-shot").checked=fewShotEnabled!==false;
  $("max-steps").value=String(Number.isInteger(maxSteps)?maxSteps:0);
  if(!isLocal&&!hasKey){$("settings").open=true;status("Set your API key or switch to Local AI.");}
  else if(isLocal)status("Start the local model server, then click Start.");
  else status("Ready to scan the active webpage.");
  controls();
  await refreshTraining();
  if(isLocal&&!busy)await testLocal(false);
}
async function init(){
  [{id:tabId}={}]=await chrome.tabs.query({active:true,currentWindow:true});
  await refresh();
  if(tabId!=null){
    const state=await chrome.runtime.sendMessage({type:"GET_STATE",tabId});
    if(state?.stage!=="Ready"&&state){showState(state);tracking=state.running;}
  }
  setInterval(poll,500);
}
for(const id of ["check","repair","advance","quiz","fallback","max-steps","few-shot"]){
  $(id).addEventListener("change",async()=>{
    controls();
    await chrome.storage.local.set({
      autoCheck:$("check").checked,
      autoRepair:$("repair").checked,
      autoAdvance:$("advance").checked,
      autoQuiz:$("quiz").checked,
      autoFallback:$("fallback").checked,
      maxSteps:Number($("max-steps").value)||0,
      fewShotEnabled:$("few-shot").checked
    });
  });
}
$("provider").addEventListener("change",()=>{
  const prov=$("provider").value, p=PRESETS[prov];
  if(!p)return;
  isLocal=!!p.local;
  hasKey=isLocal?false:!!savedKeys[prov];
  $("api-url").value=savedUrls[prov]||p.url||"";
  if(p.model)$("model").value=p.model;
  $("key").value="";
  $("key").placeholder=hasKey?"Key saved • leave blank to keep":p.placeholder;
  controls();
});
$("settings-form").addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;
  const key=$("key").value.trim(),model=$("model").value.trim(),apiUrl=$("api-url").value.trim(),provider=$("provider").value;
  if(key&&/\s/.test(key))return status("API key cannot contain spaces.","error");
  let parsedUrl;
  try{parsedUrl=new URL(apiUrl);}catch{return status("Enter a valid API endpoint URL.","error");
  }
  const local=provider==="local"||(parsedUrl.protocol==="http:"&&(parsedUrl.hostname==="127.0.0.1"||parsedUrl.hostname==="localhost"));
  if(!local&&parsedUrl.protocol!=="https:")return status("Cloud API endpoint URL must use HTTPS.","error");
  if(provider==="cloudflare"&&apiUrl.includes("YOUR_ACCOUNT_ID"))return status("Replace YOUR_ACCOUNT_ID in the Cloudflare endpoint URL.","error");
  if(!model||!/^[A-Za-z0-9@._:/-]+$/.test(model))return status("Enter a valid model ID.","error");
  if(key){
    savedKeys[provider]=key;
    await chrome.storage.local.set({apiKey:key,providerKeys:savedKeys,...(provider==="groq"?{groqKey:key}:{})});
  }else if(savedKeys[provider]){
    await chrome.storage.local.set({apiKey:savedKeys[provider]});
  }
  savedUrls[provider]=apiUrl;
  await chrome.storage.local.set({model,apiUrl,provider,providerUrls:savedUrls});
  $("key").value="";await refresh();
  if(local||hasKey){$("settings").open=false;status("Settings saved. Ready to scan.","success");}
});
$("clear").addEventListener("click",async()=>{
  if(busy)return;
  const prov=$("provider").value;
  delete savedKeys[prov];
  await chrome.storage.local.set({providerKeys:savedKeys});
  await chrome.storage.local.remove(prov==="groq"?["apiKey","groqKey"]:["apiKey"]);
  $("key").value="";await refresh();
});
$("test").addEventListener("click",()=>testLocal(true));
$("export-training").addEventListener("click",async()=>{
  const res=await chrome.runtime.sendMessage({type:"EXPORT_TRAINING"});
  if(!res?.count)return status("No verified examples saved yet. Pass some steps first!","error");
  const blob=new Blob([res.jsonl],{type:"application/jsonl"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download="autofill_training.jsonl";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  status(`Exported ${res.count} verified example(s) to autofill_training.jsonl.`,"success");
});
$("clear-training").addEventListener("click",async()=>{
  await chrome.runtime.sendMessage({type:"CLEAR_TRAINING"});
  await refreshTraining();
  status("Cleared saved training examples.","success");
});
$("stop").addEventListener("click",async()=>{
  if(!busy)return;
  $("stop").disabled=true;
  try{await chrome.runtime.sendMessage({type:"STOP",tabId});status("Stopping before the next action…");}
  catch(e){status(e.message,"error");}
  finally{$("stop").disabled=false;}
});
$("run").addEventListener("click",async()=>{
  if(busy||tabId==null)return;
  busy=true;tracking=true;controls();$("progress").hidden=false;
  $("stage").textContent="Starting";$("stats").textContent="0 steps · 0/4 fixes";
  status("Starting practice automation…");
  try{
    const maxSteps=Number($("max-steps").value)||0;
    const result=await chrome.runtime.sendMessage({type:"SCAN_FILL",tabId,instruction:$("instruction").value.trim().slice(0,2000),settings:{check:$("check").checked,repair:$("repair").checked,advance:$("advance").checked,quiz:$("quiz").checked,maxSteps}});
    if(!result?.ok)throw new Error(result?.error||"Could not complete the request.");
    status(result.message,"success");
    await refreshTraining();
  }catch(e){status(e.message||"An error occurred.","error");}
  finally{
    busy=false;controls();
    await poll();tracking=false;
  }
});
init().catch(e=>status(e.message,"error"));
