const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"..","editor.js"),"utf8");
function setup({globalMonaco=true,react=false,readOnly=false,initial="<h1>Starter</h1>"}={}) {
  const root={id:"editor",isConnected:true,getClientRects:()=>[{}],closest:()=>null,matches:()=>false,getAttribute:()=>null,classList:{contains:()=>false},className:"monaco-editor",querySelector:()=>null};
  let value=initial,edits=0,undos=0;
  const model={getValue:()=>value,getFullModelRange:()=>({startLineNumber:1,endLineNumber:1}),getLanguageId:()=>"html",uri:{path:"/index.html"}};
  const editor={getDomNode:()=>root,getModel:()=>model,getRawOptions:()=>({readOnly}),pushUndoStop:()=>undos++,executeEdits:(source,ops)=>{assert.equal(source,"AutoFillAI");assert.equal(ops.length,1);value=ops[0].text;edits++;return true;}};
  if(react) root.__reactFiber$test={memoizedState:{memoizedState:{current:editor},next:null}};
  const document={querySelectorAll:selector=>selector===".monaco-editor"||selector===".monaco-editor,.CodeMirror,.cm-editor,.ace_editor"?[root]:[]};
  const ctx=vm.createContext({document,location:{href:"https://example.test/editor"},getComputedStyle:()=>({display:"block",visibility:"visible",opacity:"1"}),
    monaco:globalMonaco?{editor:{getEditors:()=>[editor],getModels:()=>[model],EditorOption:{readOnly:1}}}:undefined});
  vm.runInContext(src,ctx);
  const api=ctx.__AutoFillAIEditorsV4;
  return {api,value:()=>value,edits:()=>edits,undos:()=>undos,change:v=>value=v,ctx};
}
for (const options of [{},{globalMonaco:false,react:true}]) {
  const fixture=setup(options);
  const scan=fixture.api.scan("token");
  assert.equal(scan.fields.length,1);
  assert.equal(scan.fields[0].existing,"<h1>Starter</h1>");
  assert.match(scan.fields[0].language,/index\.html/);
  const result=fixture.api.fill("token",[{id:"e0",value:"<h1>Starter</h1>\n<p>New</p>"}]);
  assert.equal(result.count,1);
  assert.equal(fixture.edits(),1);
  assert.equal(fixture.undos(),2);
  assert.equal(fixture.value(),"<h1>Starter</h1>\n<p>New</p>");
  assert.ok(fixture.api.fill("token",[]).error);
}
const stale=setup();
stale.api.scan("old");stale.change("User edit");
assert.equal(stale.api.fill("old",[{id:"e0",value:"Overwrite"}]).count,0);
assert.equal(stale.value(),"User edit");
const unknown=setup({globalMonaco:false});
assert.equal(unknown.api.scan("t").fields.length,0);
assert.equal(unknown.api.scan("t").unsupported.length,1);
assert.equal(setup({readOnly:true}).api.scan("t").fields.length,0);
assert.equal(setup({initial:'const password = "longsecret123"'}).api.scan("t").fields.length,0);
const navigation=setup();
navigation.api.scan("t");navigation.ctx.location.href="https://example.test/next";
assert.ok(navigation.api.fill("t",[{id:"e0",value:"Wrong page"}]).error);
console.log("PASS: Monaco public API, React ref fallback, undo stops, stale content, navigation, read-only, credential and inaccessible editor handling.");

const repair=setup();
repair.api.scan("initial",false,"session");
assert.equal(repair.api.fill("initial",[{id:"e0",value:"<h1>Generated</h1>"}]).count,1);
assert.equal(repair.api.scan("repair",true,"session").fields.length,1);
assert.equal(repair.api.fill("repair",[{id:"e0",value:"<h1>Corrected</h1>"}]).count,1);
repair.change("User changed it");
assert.equal(repair.api.scan("repair2",true,"session").fields.length,0);
const protectedRegion=setup({initial:"<header>Fixed</header>\n<!-- User Editable Region -->\nOld\n<!-- User Editable Region -->\n<footer>Fixed</footer>"});
protectedRegion.api.scan("t");
assert.equal(protectedRegion.api.fill("t",[{id:"e0",value:"<header>Tampered</header>\n<!-- User Editable Region -->\nNew\n<!-- User Editable Region -->\n<footer>Fixed</footer>"}]).count,0);
assert.match(protectedRegion.value(),/Old/);
protectedRegion.api.scan("t2");
assert.equal(protectedRegion.api.fill("t2",[{id:"e0",value:"<header>Fixed</header>\n<!-- User Editable Region -->\nNew\n<!-- User Editable Region -->\n<footer>Fixed</footer>"}]).count,1);
console.log("PASS: editor correction ownership and protected region boundaries.");
