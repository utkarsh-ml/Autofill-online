(() => {
  if (globalThis.__AutoFillAIV4) return;
  let current = null, owned = new Map(), activeRun = null;
  const clean = (s,n=600) => String(s||"").replace(/\s+/g," ").trim().slice(0,n);
  const redact = s => String(s||"").replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,"[email omitted]").replace(/\bgsk_[A-Za-z0-9_-]+\b/g,"[key omitted]").replace(/\b(?:\+?\d[\s-]?){10,16}\b/g,"[number omitted]");
  const sensitive = /\b(?:password|passcode|otp|verification code|security code|api key|secret key|credit card|debit card|card number|cvv|bank account|account number|routing number|aadhaar|aadhar|passport|social security|date of birth|birth date|age verification|email(?: address)?|phone(?: number)?|mobile number|home address|street address|full name|first name|last name|student id|admission (?:no|number)|signature|consent|agree to|terms(?: and conditions)?|attestation|certify|confirm that|declare that|parental control)\b/i;
  const privateAutocomplete = /(?:password|one-time-code|cc-|tel|email|name|address|bday|postal-code)/i;
  const visible = el => {
    if (!el?.isConnected || !el.getClientRects().length || el.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
    const s=getComputedStyle(el);
    return s.visibility!=="hidden" && s.visibility!=="collapse" && s.display!=="none" && s.opacity!=="0";
  };
  const controlVisible = el => {
    if (visible(el)) return true;
    if (el?.tagName === "INPUT" && (el.type === "radio" || el.type === "checkbox") && !el.closest('[hidden],[inert],[aria-hidden="true"]')) {
      return Array.from(el.labels || []).some(visible) || visible(el.closest("label"));
    }
    return false;
  };
  const usable = el => controlVisible(el) && !el.disabled && !el.readOnly && !el.matches(':disabled,[aria-disabled="true"],[aria-readonly="true"]');
  function refs(el,attr) {
    return (el.getAttribute(attr)||"").split(/\s+/).filter(Boolean).map(id=>document.getElementById(id)?.innerText||"").join(" ");
  }
  function label(el) {
    return clean([refs(el,"aria-labelledby"),el.getAttribute("aria-label"),...Array.from(el.labels||[],l=>l.innerText),el.getAttribute("placeholder"),el.getAttribute("title")].filter(Boolean).join(" ")||el.getAttribute("name")||el.innerText);
  }
  function context(el) {
    const fieldset=el.closest("fieldset");
    const legend=fieldset?.querySelector("legend");
    const group=el.closest('[role="radiogroup"],[role="group"],[role="listitem"]');
    const groupLabel=group ? refs(group,"aria-labelledby")||group.getAttribute("aria-label") : "";
    const parts=[legend?.innerText,groupLabel,refs(el,"aria-describedby")];
    for (let p=el.parentElement,i=0;p&&i<4;p=p.parentElement,i++) {
      if(p.matches("body,main,form")) break;
      const heading=Array.from(p.querySelectorAll("legend,h1,h2,h3,h4,[role=heading]")).find(visible);
      if(heading) parts.push(heading.innerText);
      const txt=clean(p.innerText,900);
      if(txt && txt.length<600){parts.push(txt);break;}
    }
    return clean(parts.filter(Boolean).join(" | "),1000);
  }
  function safe(el) {
    const ident=clean([label(el),el.name,el.id,el.getAttribute("aria-label")].join(" "));
    return usable(el) && !sensitive.test(ident) && !privateAutocomplete.test(el.autocomplete||"");
  }
  function optionLabel(el) {return clean(label(el)||el.innerText||el.value,300);}
  function pageText() {
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    const parts=[];let size=0,node;
    while ((node=walker.nextNode()) && size<22000) {
      const el=node.parentElement;
      if(!el || el.closest("script,style,noscript,textarea,input,select,[contenteditable],svg,iframe,.monaco-editor,.CodeMirror,.cm-editor,.ace_editor") || !visible(el)) continue;
      const t=clean(node.nodeValue,2500);
      if(t){parts.push(t);size+=t.length+1;}
    }
    return redact(parts.join("\n").slice(0,22000));
  }
  function scan(repair=false,runId=null,compact=false) {
    if(!document.body) return {error:"This page has no readable content."};
    const fullText=pageText();
    // On workshop practice steps avoid sending unrelated navigation/branding.
    const description=compact?Array.from(document.querySelectorAll('[data-cy="challenge-description"],[data-testid="challenge-description"],.challenge-description,.challenge-description-container')).find(visible):null;
    const text=compact?(description?redact(description.innerText).slice(0,8000):fullText.slice(0,8000)):fullText;
    if(/\b(?:online casino|sportsbook|place (?:a |your )?bet|bet slip|buy (?:vapes?|alcohol|cigarettes|firearms?|ammunition)|age verification required|confirm you are (?:18|21))\b/i.test(fullText)) return {error:"This page appears to involve a restricted transaction. AutoFill is not available here."};
    const records=new Map(), fields=[], used=new Set();
    const token=crypto.randomUUID ? crypto.randomUUID() : String(Date.now())+Math.random();
    if(repair) {
      if(runId!==activeRun)return {error:"The correction session changed."};
      for(const [el,entry] of owned) {
        const r=entry.record;
        if(r.members.some(x=>!safe(x))||JSON.stringify(read(r))!==JSON.stringify(entry.value))continue;
        const id="f"+fields.length;
        const descriptor={...r.descriptor,id,existing:entry.value};
        fields.push(descriptor);records.set(id,{...r,descriptor,expected:entry.value});
      }
      current={token,url:location.href,records,repair:true,runId};
      return {token,pageText:text,fields:fields.map(f=>({...f,type:f.type.replace(/^aria-/,"")}))};
    }
    activeRun=runId;owned=new Map();
    const entries=Array.from(document.querySelectorAll('input,textarea,select,[role="radio"],[role="checkbox"]')).filter(el=>!el.closest(".monaco-editor,.CodeMirror,.cm-editor,.ace_editor"));
    function add(el,type,question,options=[],members=[el]) {
      if (fields.length>=100 || sensitive.test(question)) return;
      const id="f"+fields.length;
      const descriptor={id,type,question:redact(clean(question,1200))};
      if(options.length) descriptor.options=options.map((o,i)=>({id:"o"+i,label:redact(clean(o.label,300))}));
      if (type==="text" && el.maxLength>0) descriptor.maxLength=el.maxLength;
      fields.push(descriptor);
      records.set(id,{type,el,members,options,descriptor});
    }
    for(const el of entries) {
      if(used.has(el)||!safe(el)||fields.length>=100) continue;
      const tag=el.tagName, type=el.type, role=el.getAttribute("role");
      if(tag==="INPUT" && type==="radio") {
        const group=el.name ? entries.filter(x=>x.tagName==="INPUT"&&x.type==="radio"&&x.name===el.name&&x.form===el.form) : [el];
        group.forEach(x=>used.add(x));
        if(group.some(x=>x.checked)||group.some(x=>!safe(x))) continue;
        add(el,"radio",context(el)||label(el),group.map(x=>({el:x,label:optionLabel(x)})),group);
      } else if(role==="radio" && tag!=="INPUT") {
        const parent=el.closest('[role="radiogroup"],fieldset')||el.parentElement;
        if(!parent) continue;
        const group=Array.from(parent.querySelectorAll('[role="radio"]')).filter(controlVisible);
        group.forEach(x=>used.add(x));
        if(!group.length||group.some(x=>x.getAttribute("aria-checked")==="true"||!safe(x))) continue;
        add(el,"aria-radio",context(parent)||label(parent),group.map(x=>({el:x,label:optionLabel(x)})),group);
      } else if(tag==="INPUT"&&type==="checkbox") {
        const group=el.name ? entries.filter(x=>x.tagName==="INPUT"&&x.type==="checkbox"&&x.name===el.name&&x.form===el.form) : [el];
        group.forEach(x=>used.add(x));
        if(group.some(x=>x.checked||!safe(x))) continue;
        if(group.length>1) add(el,"checkbox-group",context(el)||label(el),group.map(x=>({el:x,label:optionLabel(x)})),group);
        else add(el,"checkbox",label(el)+" | "+context(el));
      } else if(role==="checkbox" && tag!=="INPUT") {
        if(el.getAttribute("aria-checked")!=="false") continue;
        add(el,"aria-checkbox",label(el)+" | "+context(el));
      } else if(tag==="SELECT") {
        if(el.multiple) continue;
        const selected=el.options[el.selectedIndex];
        if(selected && selected.value!=="" && !selected.disabled && !/^(?:--|please select|select (?:an?|one)|choose (?:an?|one)|select$|choose$)/i.test(selected.text.trim())) continue;
        const options=Array.from(el.options).filter(x=>!x.disabled&&!x.hidden&&x.value!=="").map(x=>({el:x,label:x.text,index:x.index}));
        if(options.length) add(el,"select",label(el)+" | "+context(el),options);
      } else if(tag==="TEXTAREA" || (tag==="INPUT" && ["text","number","url"].includes(type))) {
        if(el.value.trim()) continue;
        add(el,"text",label(el)+" | "+context(el));
      }
    }
    current={token,url:location.href,records,repair:false,runId};
    return {token,pageText:text,fields:fields.map(f=>({...f,type:f.type.replace(/^aria-/,"")}))};
  }
  function setNative(el,prop,value) {
    const proto=el.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:el.tagName==="SELECT"?HTMLSelectElement.prototype:HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto,prop).set.call(el,value);
    el.dispatchEvent(new Event("input",{bubbles:true,composed:true}));
    el.dispatchEvent(new Event("change",{bubbles:true}));
  }
  function checked(el,type){return type.startsWith("aria-")?el.getAttribute("aria-checked")==="true":el.checked;}
  function read(r) {
    const {el,type,options,members}=r;
    if(type==="text")return el.value;
    if(type==="select"){const i=options.findIndex(o=>o.index===el.selectedIndex);return i<0?null:"o"+i;}
    if(type==="radio"||type==="aria-radio"){const i=options.findIndex(o=>checked(o.el,type));return i<0?null:"o"+i;}
    if(type==="checkbox-group")return options.flatMap((o,i)=>checked(o.el,type)?["o"+i]:[]);
    return checked(el,type);
  }
  function fill(token,answers) {
    if(!current||token!==current.token||location.href!==current.url) return {error:"The page changed. Scan it again."};
    const snapshot=current;current=null;
    let count=0;const seen=new Set();
    for(const answer of Array.isArray(answers)?answers:[]) {
      if(!answer||typeof answer.id!=="string"||seen.has(answer.id)) continue;
      seen.add(answer.id);
      const r=snapshot.records.get(answer.id);
      if(!r||r.members.some(x=>!safe(x))) continue;
      const {el,type,options,members}=r,value=answer.value;
      const getOption=id=>{
        if(typeof id==="number"&&Number.isInteger(id))return options[id];
        if(typeof id!=="string")return undefined;
        const t=id.trim();
        if(/^o\d+$/i.test(t))return options[Number(t.slice(1))];
        if(/^\d+$/.test(t))return options[Number(t)];
        const low=t.toLowerCase();
        return options.find(o=>clean(o.label,300).toLowerCase()===low);
      };
      const before=read(r), repair=snapshot.repair;
      if(repair&&JSON.stringify(before)!==JSON.stringify(r.expected))continue;
      let acted=false;
      try {
        if(type==="text") {
          if(typeof value!=="string"||!value.trim()||(!repair&&el.value.trim())) continue;
          const v=value.trim().slice(0,el.maxLength>0?Math.min(5000,el.maxLength):5000);
          if(el.type==="number"&&!Number.isFinite(Number(v)))continue;
          if(el.value!==v)setNative(el,"value",v);
        } else if(type==="select") {
          const selected=el.options[el.selectedIndex],option=getOption(value);
          if(!option||!option.el.isConnected||option.el.disabled||el.options[option.index]!==option.el)continue;
          if(!repair&&selected&&selected.value!==""&&!selected.disabled&&!/^(?:--|please select|select (?:an?|one)|choose (?:an?|one)|select$|choose$)/i.test(selected.text.trim()))continue;
          if(el.selectedIndex!==option.index)setNative(el,"selectedIndex",option.index);
        } else if(type==="radio"||type==="aria-radio") {
          const option=getOption(value);
          if(!option||(!repair&&members.some(x=>checked(x,type))))continue;
          if(!checked(option.el,type)){
            const target=visible(option.el)?option.el:(Array.from(option.el.labels||[]).find(visible)||option.el.closest("label")||option.el);
            target.click();
            acted=true;
          }
        } else if(type==="checkbox-group") {
          if(!Array.isArray(value)||(!repair&&members.some(x=>x.checked)))continue;
          const chosen=[...new Set(value)].map(getOption);
          if(chosen.some(o=>!o)||(!repair&&!chosen.length))continue;
          const set=new Set(chosen.map(o=>o.el));
          for(const o of options)if(safe(o.el)&&o.el.checked!==set.has(o.el)){o.el.click();acted=true;}
        } else if(type==="checkbox"||type==="aria-checkbox") {
          if(typeof value!=="boolean"||(!repair&&value!==true)||(!repair&&checked(el,type)))continue;
          if(checked(el,type)!==value){el.click();acted=true;}
        }
        const after=read(r);
        if(JSON.stringify(after)!==JSON.stringify(before)||acted) {
          count++;
          owned.set(el,{record:r,value:JSON.stringify(after)!==JSON.stringify(before)?after:value});
        }
      } catch { /* skip incompatible widget */ }
    }
    return {count};
  }
  globalThis.__AutoFillAIV4={scan,fill};
})();
