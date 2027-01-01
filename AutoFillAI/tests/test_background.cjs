const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const calls=[];
let responseCode=200,editorFields=[],fields=[{id:"f0",type:"text",question:"Capital of France?"}];
let answers=[{id:"f0",value:"Paris"}], outcomes=[], currentOutcome=null, checkClicks=0, fillCalls=0, pageValid=true, raw=null;
let stopDuringFetch=null, step=2, advanceClicks=0, wrongRoute=false;
const base="https://www.freecodecamp.org/learn/responsive-web-design-v9/workshop-example/step-";
const tabUrl=()=>wrongRoute?"https://example.com/other":base+step;
let storageData={provider:"groq",groqKey:"gsk_test",model:"llama-3.3-70b-versatile",apiUrl:"https://api.groq.com/openai/v1/chat/completions"};
const chrome={
 storage:{local:{setAccessLevel:async()=>{},get:async keys=>{
  if(Array.isArray(keys)){const out={};for(const k of keys)if(k in storageData)out[k]=storageData[k];return out;}
  return {...storageData};
 },set:async obj=>Object.assign(storageData,obj),remove:async keys=>{for(const k of (Array.isArray(keys)?keys:[keys]))delete storageData[k];}}},
 tabs:{get:async()=>({url:tabUrl(),status:"complete"})},
 runtime:{onMessage:{addListener(){}},getURL:s=>"chrome-extension://test/"+s,id:"test",getPlatformInfo:async()=>({})},
 scripting:{executeScript:async request=>{
  calls.push(request);
  if(request.files)return [{result:null,documentId:"doc"}];
  const fn=request.func.toString();
  if(fn.includes(".begin("))return [{result:{ok:true}}];
  if(fn.includes(".dismissModal("))return [{result:{ok:false,dismissed:false}}];
  if(fn.includes(".openNextUpcoming("))return [{result:{ok:true,label:"Next Challenge"}}];
  if(fn.includes(".openEditorTab("))return [{result:{ok:false,opened:false}}];
  if(fn.includes(".valid("))return [{result:pageValid}];
  if(fn.includes(".advance(")){advanceClicks++;step++;return [{result:{ok:true}}];}
  if(fn.includes(".click(")){checkClicks++;currentOutcome=outcomes.shift()||{status:"pass",feedback:"All tests passed"};return [{result:{ok:true,sequence:checkClicks}}];}
  if(fn.includes(".probe("))return [{result:currentOutcome}];
  if(fn.includes(".scan(")&&request.world==="MAIN")return [{result:{fields:editorFields,unsupported:[]}}];
  if(fn.includes(".scan("))return [{result:{token:"test-token",pageText:"practice question",fields}}];
  if(fn.includes(".fill(")){fillCalls++;return [{result:{count:request.args[1].length}}];}
  throw Error("Unexpected script "+fn);
 }},
 action:{setBadgeText:async()=>{}}
};
const ctx=vm.createContext({chrome,AbortController,clearTimeout,clearInterval,setInterval,URL,setTimeout:(fn,ms)=>setTimeout(fn,ms===500||ms===1000?1:ms),
 fetch:async(url,opts)=>{
  calls.push({url,opts});
  if(stopDuringFetch)stopDuringFetch();
  return {ok:responseCode===200,status:responseCode,json:async()=>({choices:[{message:{content:raw||JSON.stringify({answers})}}]})};
 }});
vm.runInContext(fs.readFileSync(path.join(__dirname,"..","background.js"),"utf8"),ctx);
const run=(settings='{}')=>vm.runInContext(`run(42,"Write the answer",${settings})`,ctx);
async function main(){
 let r=await run();assert.match(r.message,/Updated 1 of 1/);
 let api=calls.find(x=>x.url);assert.equal(api.url,"https://api.groq.com/openai/v1/chat/completions");
 assert.equal(api.opts.headers.Authorization,"Bearer gsk_test");
 const body=JSON.parse(api.opts.body);assert.equal(body.response_format.type,"json_object");
 assert.ok(!api.opts.body.includes("gsk_test"));
 assert.equal(checkClicks,0);
 calls.length=0;editorFields=[{id:"e0",type:"editor",question:"Monaco",existing:"<h1>Starter</h1>"}];
 answers=[{id:"e0",value:"<h1>Starter</h1>\n<p>New</p>"}];
 outcomes=[{status:"fail",feedback:"Tests failed: paragraph missing."},{status:"pass",feedback:"All tests passed."}];
 r=await run("{check:true,repair:true}");
 assert.match(r.message,/passed.*1 correction/i);
 const payloads=calls.filter(x=>x.url).map(x=>JSON.parse(JSON.parse(x.opts.body).messages[1].content));
 assert.equal(payloads.length,2);assert.equal(payloads[0].fields.length,1);
 assert.equal(payloads[1].mode,"correction");assert.match(payloads[1].feedback,/paragraph missing/);
 assert.equal(checkClicks,2);
 // Failure limit: 5 checks for the initial write and at most four fixes.
 outcomes=Array.from({length:5},()=>({status:"fail",feedback:"Tests failed."}));
 const before=checkClicks;
 r=await run("{check:true,repair:true}");
 assert.match(r.message,/4 correction/);assert.equal(checkClicks-before,5);
 // No check when the user did not enable it or the AI wrote nothing.
 answers=[];const c=checkClicks;r=await run("{check:true,repair:true}");
 assert.match(r.message,/no check was clicked/i);assert.equal(checkClicks,c);
 // No subsequent DOM action after cancellation during the API call.
 answers=[{id:"e0",value:"test"}];
 const job=vm.runInContext("createJob(42)",ctx);ctx.testJob=job;
 stopDuringFetch=()=>job.controller.abort();const beforeFill=fillCalls;
 await assert.rejects(vm.runInContext('run(42,"",{check:true,repair:true},testJob)',ctx),/Stopped/);
 assert.equal(fillCalls,beforeFill);stopDuringFetch=null;
 pageValid=false;await assert.rejects(run(),/original page changed/);pageValid=true;
 storageData.autoFallback=false;
 responseCode=429;await assert.rejects(run(),/rate limit/);
 storageData.autoFallback=true;
 responseCode=401;await assert.rejects(run(),/API key/);
 responseCode=200;raw="{bad";await assert.rejects(run(),/invalid JSON/);raw=null;
 fields=[];editorFields=[];assert.match((await run()).message,/No supported/);
 // One user start spans five passing workshop steps when maxSteps=5; no AI request is used for navigation.
 editorFields=[{id:"e0",type:"editor",question:"Monaco",existing:"Hello"}];answers=[{id:"e0",value:"Hello world"}];outcomes=[];
 const oldAdv=advanceClicks,oldStep=step;
 calls.length=0;
 const series=await vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:true,maxSteps:5},createJob(42))',ctx);
 assert.match(series.message,/Completed 5 practice steps/);assert.equal(advanceClicks-oldAdv,5);assert.equal(step-oldStep,5);
 assert.equal(calls.filter(x=>x.url).length,5);
 // Continuous mode (maxSteps=0) runs past 5 steps until failure or stop.
 outcomes=[
  {status:"pass",feedback:"All tests passed"},
  {status:"pass",feedback:"All tests passed"},
  {status:"pass",feedback:"All tests passed"},
  {status:"pass",feedback:"All tests passed"},
  {status:"pass",feedback:"All tests passed"},
  {status:"pass",feedback:"All tests passed"},
  {status:"pass",feedback:"All tests passed"},
  {status:"fail",feedback:"Tests failed"}
 ];
 const advBeforeCont=advanceClicks;
 const cont=await vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:false,maxSteps:0},createJob(42))',ctx);
 assert.equal(advanceClicks-advBeforeCont,7);
 assert.match(cont.message,/Completed 7 previous step/);
 outcomes=[];
 // Failed check with repair disabled must never advance.
 outcomes=[{status:"fail",feedback:"Tests failed"}];const a=advanceClicks;
 const failed=await vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:false},createJob(42))',ctx);
 assert.match(failed.message,/did not pass/);assert.equal(advanceClicks,a);
 wrongRoute=true;await assert.rejects(vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:true},createJob(42))',ctx),/limited to freeCodeCamp/);
 wrongRoute=false;
 // Local AI mode (127.0.0.1:18181) works without any cloud API key and saves training examples on pass.
 storageData={provider:"local",apiUrl:"http://127.0.0.1:18181",model:"autofill-local",fewShotEnabled:true};
 calls.length=0;outcomes=[{status:"pass",feedback:"All tests passed"}];
 const localRes=await vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:true,maxSteps:1},createJob(42))',ctx);
 assert.match(localRes.message,/Completed 1 practice step/);
 const localCall=calls.find(x=>x.url);
 assert.equal(localCall.url,"http://127.0.0.1:18181/v1/chat/completions");
 assert.equal(localCall.opts.headers.Authorization,undefined);
 assert.ok(Array.isArray(storageData.trainingExamples)&&storageData.trainingExamples.length>=1);
 // Auto-fallback chain: Local AI (error) -> NVIDIA Nemotron (429) -> Groq (200)
 storageData={
  provider:"local",model:"autofill-local",apiUrl:"http://127.0.0.1:18181",
  providerKeys:{nvidia:"nvapi_test",groq:"gsk_test"},
  autoFallback:true
 };
 calls.length=0;outcomes=[{status:"pass",feedback:"All tests passed"}];
 ctx.fetch=async(url,opts)=>{
  calls.push({url,opts});
  if(url.startsWith("http://127.0.0.1:18181"))return {ok:false,status:503,json:async()=>({})};
  if(url.includes("integrate.api.nvidia.com"))return {ok:false,status:429,json:async()=>({})};
  return {ok:true,status:200,json:async()=>({choices:[{message:{content:"<think>reasoning</think>\n```json\n"+JSON.stringify({answers})+"\n```"}}]})};
 };
 const fbRes=await vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:true,maxSteps:1},createJob(42))',ctx);
 assert.match(fbRes.message,/Completed 1 practice step/);
 const triedUrls=calls.filter(x=>x.url).map(x=>x.url);
 assert.equal(triedUrls[0],"http://127.0.0.1:18181/v1/chat/completions");
 assert.equal(triedUrls[1],"https://integrate.api.nvidia.com/v1/chat/completions");
 assert.equal(triedUrls[2],"https://api.groq.com/openai/v1/chat/completions");
 console.log("PASS: auto-switch fallback chain (Local AI -> NVIDIA Nemotron -> Groq at last).");
 // If Local AI returns empty answers (0 written), it shifts to Nemotron automatically
 storageData={
  provider:"local",model:"autofill-local",apiUrl:"http://127.0.0.1:18181",
  providerKeys:{nvidia:"nvapi_test",groq:"gsk_test"},
  autoFallback:true
 };
 calls.length=0;outcomes=[{status:"pass",feedback:"All tests passed"}];
 ctx.fetch=async(url,opts)=>{
  calls.push({url,opts});
  if(url.startsWith("http://127.0.0.1:18181"))return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify({answers:[]})}}]})};
  return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify({answers})}}]})};
 };
 const emptyShift=await vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:true,maxSteps:1},createJob(42))',ctx);
 assert.match(emptyShift.message,/Completed 1 practice step/);
 const emptyUrls=calls.filter(x=>x.url).map(x=>x.url);
 assert.equal(emptyUrls[0],"http://127.0.0.1:18181/v1/chat/completions");
 assert.equal(emptyUrls[1],"https://integrate.api.nvidia.com/v1/chat/completions");
 console.log("PASS: empty/no-op response from Local AI automatically shifts to Nemotron.");
 // NVIDIA NIM request omits response_format (prevents HTTP 400) and parses prose-wrapped JSON
 storageData={provider:"nvidia",apiKey:"nvapi_test",model:"nvidia/nemotron-3.5-super-vl-120b-a12b",apiUrl:"https://integrate.api.nvidia.com/v1/chat/completions",autoFallback:true};
 calls.length=0;outcomes=[{status:"pass",feedback:"All tests passed"}];
 ctx.fetch=async(url,opts)=>{
  calls.push({url,opts});
  const body=JSON.parse(opts.body);
  assert.equal(body.response_format,undefined);
  assert.equal(body.max_tokens,4096);
  return {ok:true,status:200,json:async()=>({choices:[{message:{content:"Here is the JSON:\n"+JSON.stringify({answers})}}]})};
 };
 const nvRes=await vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:true,maxSteps:1},createJob(42))',ctx);
 assert.match(nvRes.message,/Completed 1 practice step/);
 console.log("PASS: NVIDIA NIM omits response_format and parses Nemotron output cleanly.");
 // Trailing space preservation test (e.g. "Student Grade: . Don't forget the space after the colon.")
 storageData={provider:"groq",groqKey:"gsk_test",model:"openai/gpt-oss-120b",apiUrl:"https://api.groq.com/openai/v1/chat/completions"};
 editorFields=[{id:"e0",type:"editor",question:"Monaco",existing:"<label>Name: </label><label></label>"}];
 const filledDocs=[];
 ctx.chrome.scripting.executeScript=async request=>{
  calls.push(request);
  if(request.files)return [{result:null,documentId:"doc"}];
  const fn=request.func.toString();
  if(fn.includes(".begin("))return [{result:{ok:true}}];
  if(fn.includes(".dismissModal("))return [{result:{ok:false,dismissed:false}}];
  if(fn.includes(".openNextUpcoming("))return [{result:{ok:true,label:"Next Challenge"}}];
  if(fn.includes(".openEditorTab("))return [{result:{ok:false,opened:false}}];
  if(fn.includes(".valid("))return [{result:pageValid}];
  if(fn.includes(".advance(")){advanceClicks++;step++;return [{result:{ok:true}}];}
  if(fn.includes(".click(")){checkClicks++;currentOutcome=outcomes.shift()||{status:"pass",feedback:"All tests passed"};return [{result:{ok:true,sequence:checkClicks}}];}
  if(fn.includes(".probe("))return [{result:currentOutcome}];
  if(fn.includes(".scan(")&&request.world==="MAIN")return [{result:{fields:editorFields,unsupported:[]}}];
  if(fn.includes(".scan("))return [{result:{token:"test-token",pageText:"Your second label element should have the text Student Grade: . Don't forget the space after the colon.",fields:[]}}];
  if(fn.includes(".fill(")){fillCalls++;filledDocs.push(request.args[1][0]?.value);return [{result:{count:request.args[1].length}}];}
  throw Error("Unexpected script "+fn);
 };
 let turn=0;
 ctx.fetch=async(url,opts)=>{
  calls.push({url,opts});
  turn++;
  const val=turn===1?"<label>Name: </label><label>Student Grade:</label>":"<label>Name: </label><label>Student Grade: </label>";
  return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify({answers:[{id:"e0",value:val}]})}}]})};
 };
 outcomes=[{status:"fail",feedback:"Your second label element should have the text Student Grade: . Don't forget the space after the colon."},{status:"pass",feedback:"All tests passed."}];
 const spaceRes=await vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:true,maxSteps:1},createJob(42))',ctx);
 assert.match(spaceRes.message,/Completed 1 practice step/);
 assert.equal(filledDocs[1],"<label>Name: </label><label>Student Grade: </label>");
 console.log("PASS: trailing space preservation & correction (e.g. 'Student Grade: ').");
 // CSS list selector order & 3rd-correction recovery test
 turn=0;
 filledDocs.length=0;
 editorFields=[{id:"e0",type:"editor",question:"Monaco | styles.css | css",existing:"/* add invalid rule */\n"}];
 ctx.fetch=async(url,opts)=>{
  calls.push({url,opts});
  turn++;
  const css=turn<4
   ?"input, select, textarea:invalid { border: 1px solid red; }"
   :"input:invalid, select:invalid, textarea:invalid {\n  border-color: red;\n}";
  return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify({answers:[{id:"e0",value:css}]})}}]})};
 };
 outcomes=[
  {status:"fail",feedback:"Sorry, your code does not pass. The input, select and textarea elements should have an :invalid pseudo-class that changes the border color to red when invalid input is detected. Use a list selector in the given order."},
  {status:"fail",feedback:"Sorry, your code does not pass. The input, select and textarea elements should have an :invalid pseudo-class that changes the border color to red when invalid input is detected. Use a list selector in the given order."},
  {status:"fail",feedback:"Sorry, your code does not pass. Use border-color: red; and a list selector in the given order."},
  {status:"pass",feedback:"All tests passed."}
 ];
 const cssRes=await vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:true,maxSteps:1},createJob(42))',ctx);
 assert.match(cssRes.message,/Completed 1 practice step/);
 assert.match(filledDocs[filledDocs.length-1],/input:invalid,\s*select:invalid,\s*textarea:invalid/);
 assert.match(filledDocs[filledDocs.length-1],/border-color:\s*red;/);
 console.log("PASS: CSS list selector order & :invalid border-color correction (recovers within 4-fix limit).");
 // Already-answered quiz page: should still click Finish the quiz and advance to next page
 step=1;
 let quizAdvanceClicks=0;
 ctx.chrome.tabs.get=async()=>({url:"https://www.freecodecamp.org/learn/responsive-web-design-v9/quiz-css-relative-and-absolute-units/quiz-css-relative-and-absolute-units"+(quizAdvanceClicks?"-next":""),status:"complete"});
 ctx.chrome.scripting.executeScript=async request=>{
  calls.push(request);
  if(request.files)return [{result:null,documentId:"doc"}];
  const fn=request.func.toString();
  if(fn.includes(".begin("))return [{result:{ok:true}}];
  if(fn.includes(".dismissModal("))return [{result:{ok:false,dismissed:false}}];
  if(fn.includes(".valid("))return [{result:true}];
  if(fn.includes(".click(")){checkClicks++;return [{result:{ok:true,sequence:checkClicks}}];}
  if(fn.includes(".probe("))return [{result:{status:"pass",feedback:"You scored 20 out of 20."}}];
  if(fn.includes(".advance(")){quizAdvanceClicks++;return [{result:{ok:true,label:"Go to next challenge"}}];}
  if(fn.includes(".scan(")&&request.world==="MAIN")return [{result:{fields:[],unsupported:[]}}];
  if(fn.includes(".scan("))return [{result:{token:"test-token",pageText:"Quiz",fields:[]}}];
  throw Error("Unexpected script "+fn);
 };
 const quizDone=await vm.runInContext('runSeries(42,"",{advance:true,check:true,repair:true,quiz:true,maxSteps:1},createJob(42))',ctx);
 assert.match(quizDone.message,/Completed 1 practice step/);
 assert.equal(quizAdvanceClicks,1);
 console.log("PASS: already-answered quiz finishes quiz and advances to next page.");
 console.log("PASS: local llama.cpp mode (no API key), training example capture, continuous multi-step run (>5 steps), 5-step bounded run, fail-stop and route restriction.");
 console.log("PASS: API flow, initial fill, editor priority, fail → fix → pass, two-fix limit, cancellation, navigation, auth/rate-limit errors.");
}
main().catch(e=>{console.error(e);process.exitCode=1;});
