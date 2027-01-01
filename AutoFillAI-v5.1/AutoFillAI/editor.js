// Runs in the page's main JS world to access editor APIs. No credentials or
// extension APIs are passed here. AI text is treated as literal editor content.
(() => {
  if (globalThis.__AutoFillAIEditorsV4) return;
  let generation = null, owned=new Map(), activeRun=null;
  const rootSelector = ".monaco-editor,.CodeMirror,.cm-editor,.ace_editor";
  const label = el => [el?.getAttribute?.("aria-label"),el?.getAttribute?.("title"),el?.id].filter(Boolean).join(" ").slice(0,250);
  const sensitive = /\b(?:password|passcode|otp|api key|secret|credential|bank account|card number|cvv|signature|consent)\b/i;
  const credentialText = /(?:\bgsk_[A-Za-z0-9_-]{12,}\b|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:api[_-]?key|secret[_-]?key|access[_-]?token|password)\s*[:=]\s*["'][^"']{8,}["'])/i;
  const visible = el => {
    if (!el?.isConnected || !el.getClientRects?.().length || el.closest?.('[hidden],[inert],[aria-hidden="true"]')) return false;
    const s=getComputedStyle(el);
    return s.visibility!=="hidden"&&s.display!=="none"&&s.opacity!=="0";
  };
  const isReadOnly = el => el?.matches?.('[aria-readonly="true"],[aria-disabled="true"],[readonly],[disabled]') ||
    el?.closest?.('[aria-readonly="true"],[aria-disabled="true"],[inert]') ||
    sensitive.test(label(el || {}));
  const norm = s => String(s??"").replace(/\r\n/g,"\n");
  const editorLabel = (el,kind,lang) => [kind,label(el),lang].filter(Boolean).join(" | ");
  function scan(token,repair=false,runId=null) {
    if(!repair){owned=new Map();activeRun=runId;}
    else if(activeRun!==runId)return {fields:[],unsupported:[],error:"Editor correction session changed."};
    const records = new Map(), fields=[], visited=new Set(), unsupported=[];
    let bytes=0;
    function add(root,kind,get,write,language="", identity=()=>true, editor=true) {
      if(!visible(root)||isReadOnly(root)||visited.has(root)||fields.length>=12) return;
      let existing;
      try {existing=get();} catch {return;}
      if(typeof existing!=="string"||existing.length>24000||bytes+existing.length>40000||credentialText.test(existing)) return;
      if(repair&&owned.get(root)!==existing)return;
      const id="e"+fields.length;
      visited.add(root);bytes+=existing.length;
      records.set(id,{root,kind,get,write,existing,identity,editor});
      fields.push({id,type:editor?"editor":"editable",question:editorLabel(root,kind,language),language,existing});
    }
    // Monaco standalone/AMD: enumerate instantiated editors, not unrelated models.
    const monaco=globalThis.monaco;
    let editors=[];
    try {editors=monaco?.editor?.getEditors?.()||[];}catch{}
    // Sites bundling Monaco as an ES module may not expose window.monaco.
    // On React-based editors, look only at nearby component refs/hooks for
    // an editor instance whose DOM root exactly matches the visible editor.
    // This fallback is version-dependent; never inspect other app data.
    const findReactEditor = root => {
      const isEditor = x => {
        try {return x && typeof x.getDomNode==="function" && x.getDomNode()===root &&
          typeof x.getModel==="function" && typeof x.executeEdits==="function";}
        catch {return false;}
      };
      for(let dom=root,depth=0;dom&&depth<5;dom=dom.parentElement,depth++) {
        const key=Object.keys(dom).find(k=>k.startsWith("__reactFiber$"));
        let f=key&&dom[key];
        for(let n=0;f&&n<20;f=f.return,n++) {
          const candidates=[f.ref?.current,f.stateNode?.editor,f.stateNode?.editorRef?.current,f.alternate?.ref?.current];
          let hook=f.memoizedState;
          for(let h=0;hook&&typeof hook==="object"&&h<40;hook=hook.next,h++) candidates.push(hook.memoizedState?.current);
          const editor=candidates.find(isEditor);
          if(editor)return editor;
        }
      }
      return null;
    };
    for(const root of document.querySelectorAll(".monaco-editor")) {
      if(!visible(root)||editors.some(e=>{try{return e.getDomNode()===root;}catch{return false;}}))continue;
      const e=findReactEditor(root);if(e)editors=[...editors,e];
    }
    for (const e of editors) {
      try {
        const root=e.getDomNode(),model=e.getModel();
        if(!root||!model||!visible(root)||isReadOnly(root)) continue;
        const option=monaco?.editor?.EditorOption?.readOnly;
        if(e.getRawOptions?.()?.readOnly||(option!==undefined&&e.getOption?.(option)===true)||root.classList.contains("readonly")) continue;
        add(root,"Monaco",()=>model.getValue(),v=>{
          e.pushUndoStop?.();
          const ok=e.executeEdits("AutoFillAI",[editFor(model,v)]);
          e.pushUndoStop?.();return ok!==false;
        },[model.getLanguageId?.(),model.uri?.path?.split("/").pop()].filter(Boolean).join(" "),()=>e.getModel()===model&&!e.getRawOptions?.()?.readOnly&&!root.classList.contains("readonly"));
      } catch {}
    }
    // Older Monaco: only use a model when there is exactly one visible editor
    // and one model, so we never guess at an inactive file.
    const roots=Array.from(document.querySelectorAll(".monaco-editor")).filter(visible);
    if(roots.length===1&&!visited.has(roots[0])&&!editors.length) {
      try {
        const models=monaco?.editor?.getModels?.()||[];
        const root=roots[0], input=root.querySelector("textarea,[contenteditable=true]");
        if(models.length===1&&input&&!isReadOnly(input)&&!root.classList.contains("readonly")) {
          const model=models[0];const current=()=>monaco.editor.getModels().length===1&&monaco.editor.getModels()[0]===model;
          add(root,"Monaco",()=>model.getValue(),v=>{
            model.pushStackElement?.();
            model.pushEditOperations([], [editFor(model,v)],()=>null);
            model.pushStackElement?.();return true;
          },model.getLanguageId?.()||"",current);
        }
      } catch {}
    }
    // CodeMirror 5 and 6: use actual editor APIs; don't overwrite display DOM.
    for(const root of document.querySelectorAll(".CodeMirror,.cm-editor")) {
      if(!visible(root)||isReadOnly(root)) continue;
      try {
        const cm=root.CodeMirror;
        if(cm?.getValue&&cm?.replaceRange&&!cm.getOption?.("readOnly")) {
          add(root,"CodeMirror 5",()=>cm.getValue(),v=>{
            const last=cm.lastLine(),line=cm.getLine(last);
            cm.replaceRange(v,{line:cm.firstLine(),ch:0},{line:last,ch:line.length},"+AutoFillAI");return true;
          },String(cm.getOption?.("mode")?.name||cm.getOption?.("mode")||""),()=>root.CodeMirror===cm&&!cm.getOption?.("readOnly"));
          continue;
        }
        const node=root.querySelector(".cm-content");
        const view=globalThis.EditorView?.findFromDOM?.(root) || node?.cmView?.view;
        if(view?.state?.doc&&view?.dispatch&&!view.state.readOnly&&node?.isContentEditable) {
          add(root,"CodeMirror 6",()=>view.state.doc.toString(),v=>{
            view.dispatch({changes:{from:0,to:view.state.doc.length,insert:v}});return true;
          },"",()=>!view.state.readOnly&&node.isConnected);
        }
      } catch {}
    }
    // Ace editor instances commonly expose env.editor.
    for(const root of document.querySelectorAll(".ace_editor")) {
      if(!visible(root)||isReadOnly(root)) continue;
      try {
        const e=root.env?.editor;
        if(!e?.getValue||!e?.setValue||e.getReadOnly?.()) continue;
        const session=e.session;
        add(root,"Ace",()=>e.getValue(),v=>{e.setValue(v,-1);return true;},String(session?.getMode?.()?.$id||""),()=>e.session===session&&!e.getReadOnly?.());
      } catch {}
    }
    // Code-labelled textareas (including existing starter code) and general
    // contenteditable fields. Leave ordinary textareas to the existing form scanner.
    for(const el of document.querySelectorAll("textarea,[contenteditable=true],[contenteditable=plaintext-only], [contenteditable='']")) {
      if(el.closest(rootSelector)||!visible(el)||isReadOnly(el)||el.parentElement?.isContentEditable) continue;
      if(el.tagName==="TEXTAREA") {
        const hint=[label(el),el.name,el.className,el.placeholder,Array.from(el.labels||[],l=>l.innerText).join(" ")].join(" ");
        if(!/\b(?:code|editor|html|css|javascript|python|source|script)\b/i.test(hint)) continue;
        add(el,"Code textarea",()=>el.value,v=>{
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(el,v);
          el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));return true;
        });
      } else if(el.isContentEditable) {
        add(el,"Editable text",()=>el.innerText,v=>{
          el.focus();
          const selection=window.getSelection(),range=document.createRange();
          range.selectNodeContents(el);selection.removeAllRanges();selection.addRange(range);
          // Native insertion not innerHTML: preserves plain-text semantics and undo.
          const ok=document.execCommand("insertText",false,v);
          if(!ok) selection.removeAllRanges();
          return ok;
        },"",()=>el.isContentEditable,false);
      }
    }
    for(const root of document.querySelectorAll(rootSelector)) {
      if(!repair&&visible(root)&&!visited.has(root)&&!isReadOnly(root)) unsupported.push(label(root)||root.className||"editor");
    }
    generation={token,url:location.href,records,repair,runId};
    return {fields,unsupported:unsupported.slice(0,8)};
  }
  function preservesRegions(before,after) {
    const pattern=/^.*User Editable Region.*$/gmi;
    const old=[...norm(before).matchAll(pattern)], next=[...norm(after).matchAll(pattern)];
    if(old.length===0)return true;
    if(old.length!==2||next.length!==2)return false;
    const a=norm(before),b=norm(after);
    return a.slice(0,old[0].index+old[0][0].length)===b.slice(0,next[0].index+next[0][0].length)&&
      a.slice(old[1].index)===b.slice(next[1].index);
  }
  // Use only the changed range for Monaco instead of replacing the whole model.
  function editFor(model,value) {
    const before=model.getValue();
    if(before.includes("\r\n"))value=norm(value).replace(/\n/g,"\r\n");
    if(typeof model.getPositionAt!=="function")return {range:model.getFullModelRange(),text:value,forceMoveMarkers:true};
    let start=0,end=before.length,nextEnd=value.length;
    while(start<end&&start<nextEnd&&before[start]===value[start])start++;
    while(end>start&&nextEnd>start&&before[end-1]===value[nextEnd-1]){end--;nextEnd--;}
    const a=model.getPositionAt(start),b=model.getPositionAt(end);
    return {range:{startLineNumber:a.lineNumber,startColumn:a.column,endLineNumber:b.lineNumber,endColumn:b.column},text:value.slice(start,nextEnd),forceMoveMarkers:true};
  }
  function fill(token,answers) {
    if(!generation||generation.token!==token||generation.url!==location.href) return {count:0,error:"Editor page changed; scan again."};
    const {records}=generation;generation=null;
    let count=0,skipped=0;const seen=new Set();
    for(const item of Array.isArray(answers)?answers:[]) {
      if(!item||seen.has(item.id)||typeof item.value!=="string")continue;
      seen.add(item.id);
      const r=records.get(item.id);
      if(!r)continue;
      let value=norm(item.value);
      if(!value.trim()||value.length>36000||credentialText.test(value)){skipped++;continue;}
      // A complete code replacement should be literal code, not a Markdown fence.
      if(r.editor) value=value.replace(/^\s*```[^\n]*\n([\s\S]*?)\n```\s*$/,"$1");
      try {
        if(!visible(r.root)||isReadOnly(r.root)||!r.identity()||r.get()!==r.existing){skipped++;continue;}
        if(norm(r.existing)===value)continue;
        if(r.editor&&!preservesRegions(r.existing,value)){skipped++;continue;}
        if(r.write(value)!==false&&norm(r.get())===value){count++;owned.set(r.root,r.get());}
        else skipped++;
      }catch{skipped++;}
    }
    return {count,skipped};
  }
  globalThis.__AutoFillAIEditorsV4={scan,fill};
})();
