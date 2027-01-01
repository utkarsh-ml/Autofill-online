// Isolated-world checker. No AI-generated selectors, keyboard shortcuts or arbitrary commands are accepted.
// Progression is limited to verified practice completion controls.
(() => {
  if(globalThis.__AutoFillAICheckV5) return;
  let current=null;
  const tidy=s=>String(s||"").replace(/\s+/g," ").trim();
  const redact=s=>String(s||"").replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,"[email omitted]").replace(/\bgsk_[A-Za-z0-9_-]+\b/g,"[key omitted]");
  const visible=el=>{
    if(!el?.isConnected||!el.getClientRects().length||el.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
    const s=getComputedStyle(el);
    return s.display!=="none"&&s.visibility!=="hidden"&&s.opacity!=="0";
  };
  const name=el=>tidy(el.getAttribute?.("aria-label")||el.innerText||el.value||el.textContent);
  const baseName=s=>tidy(s).replace(/\s*(?:\(|\[)?(?:ctrl|control|cmd|command|⌘)\s*(?:\+\s*)?(?:enter|return)(?:\)|\])?$/i,"").trim();
  const labels=el=>[el.getAttribute("aria-label"),el.innerText,el.value,el.textContent].filter(Boolean).map(baseName);
  const learnPage=()=>location.protocol==="https:"&&["www.freecodecamp.org","freecodecamp.org"].includes(location.hostname)&&/^\/learn\/.+/.test(location.pathname);
  const reviewPage=()=>learnPage()&&/\/review-[^/]+/i.test(location.pathname);
  const completionName=s=>/^(?:submit (?:and|&) (?:continue|go to next (?:challenge|step|lesson))|(?:continue|go) to (?:the )?next (?:challenge|step|lesson)|next (?:challenge|lesson))$/i.test(baseName(s));
  const quizName=s=>/^(?:finish|submit) (?:the )?quiz$/i.test(baseName(s));
  const quizConfirmName=s=>/^(?:yes,?\s*i\s+am\s+finished|yes,?\s*(?:finish|submit)(?: the)? quiz|finish(?: the)? quiz|confirm)$/i.test(baseName(s));
  const isCompletion=el=>labels(el).some(completionName);
  const isContinue=el=>labels(el).some(s=>/^continue$/i.test(s));
  const enabledButton=el=>!el.disabled&&!el.matches?.('[aria-disabled="true"],:disabled')&&!el.closest?.('a[href]');
  const buttons=()=>Array.from(document.querySelectorAll('button,input[type="button"],[role="button"]')).filter(visible);
  // Exact labels only, with an optional displayed keyboard shortcut.
  const checkName=s=>/^(?:check (?:your )?(?:code|answer|answers|solution)|run (?:unit )?tests|check test results)$/i.test(baseName(s));
  const forbidden=s=>/\b(?:submit|next|continue|finish|purchase|payment|buy|pay|send|publish|delete|confirm|sign|checkout|register|deposit|withdraw|bet|order)\b/i.test(s);
  const restricted=/\b(?:online casino|sportsbook|place (?:a |your )?bet|bet slip|buy (?:vapes?|alcohol|cigarettes|firearms?|ammunition)|age verification required|confirm you are (?:18|21))\b/i;
  const contextAllowed=()=>{
    const text=tidy(document.body?.innerText).slice(0,35000);
    if(restricted.test(text))return false;
    if(learnPage())return true;
    return /\b(?:practice|exercise|coding challenge|learning challenge|unit tests|test cases|quiz)\b/i.test(text);
  };
  function begin(runId, opts={}) {
    current={runId,url:location.href,sequence:0,baseline:null,verifiedPass:false,advanced:false,quiz:!!opts?.quiz};
    return {ok:true};
  }
  function guard(runId) {return current&&current.runId===runId&&current.url===location.href;}
  function candidate() {
    if(!contextAllowed())return {error:"Automatic checking is limited to recognized practice pages."};
    const choices=buttons().filter(el=>{
      const n=name(el);
      if(!checkName(n)||forbidden(n)||!enabledButton(el))return false;
      // A submit/reset button is not an answer-check action.
      if(el.tagName==="BUTTON"&&el.type!=="button"&&(el.form||el.getAttribute("type")))return false;
      if(el.tagName==="INPUT"&&el.type!=="button")return false;
      if(el.getAttribute("type")==="submit"||el.getAttribute("type")==="reset"||el.getAttribute("formaction"))return false;
      return true;
    });
    if(choices.length===1)return {el:choices[0]};
    if(choices.length>1){
      if(learnPage()&&choices.every(c=>name(c)===name(choices[0])))return {el:choices[0],all:choices};
      return {error:"Multiple check buttons found; stopped to avoid guessing."};
    }
    if(current?.quiz&&learnPage()){
      const quizBtns=buttons().filter(el=>quizName(name(el))&&enabledButton(el));
      if(quizBtns.length===1)return {el:quizBtns[0],isQuiz:true};
    }
    if(reviewPage()){
      const subBtns=buttons().filter(el=>/^submit$/i.test(baseName(name(el)))&&enabledButton(el));
      if(subBtns.length===1)return {el:subBtns[0],isReview:true};
    }
    return {error:"No supported Check Answer or Run Tests button found."};
  }
  const failed=/\b(?:sorry,? your code does not pass|your code does not pass|(?:tests?|test cases?)\s*(?:have\s+)?failed|[1-9]\d*\s+(?:tests?|test cases?)\s+failing|incorrect answer|answer is incorrect|wrong answer|assertionerror|syntaxerror|there should (?:be|not be)|you should (?:have|add|use|target|set|give|create|include|nest|assign)|your [a-z0-9`'" .-]+ should (?:have|be|contain|include|use|match|not)|the [a-z0-9`'" .-]+ elements? should (?:have|be|contain|use)|don't forget)\b|^failed:\s*\d+\./im;
  const passed=/\b(?:your code passes(?: the tests)?|your code (?:has )?passed|all (?:the )?(?:tests?|test cases?)\s+(?:have\s+)?passed|answer is correct|tests? successful|quiz (?:passed|completed)|you passed the quiz|you scored \d+)\b/i;
  // Specific status elements and visible, recognized test-result lines only.
  // Never read or act on hidden tests, storage or network traffic.
  function feedback() {
    const nodes=Array.from(document.querySelectorAll('[role="alert"],[role="status"],[aria-live],.test-output,.test-results,.test-feedback,.challenge-feedback,.test-status,[data-testid*="test-result"],[data-testid*="test-feedback"]')).filter(visible);
    const parts=nodes.map(n=>tidy(n.innerText)).filter(Boolean);
    const lines=String(document.body?.innerText||"").split(/\n/).map(tidy);
    for(let i=0;i<lines.length;i++) {
      if(/^failed:\s*\d+\./i.test(lines[i])){parts.push(lines[i]);continue;}
      if(!failed.test(lines[i])&&!passed.test(lines[i]))continue;
      parts.push(lines.slice(i,i+4).join(" "));
    }
    const text=redact([...new Set(parts)].join("\n").slice(0,4500));
    const completion=buttons().some(b=>(isCompletion(b)||isContinue(b))&&enabledButton(b));
    if(completion&&learnPage())return {status:"pass",feedback:"Practice check passed; completion button is visible."};
    if(failed.test(text))return {status:"fail",feedback:text};
    if(passed.test(text))return {status:"pass",feedback:text};
    return {status:"pending",feedback:text};
  }
  function click(runId) {
    if(!guard(runId))return {error:"The page changed; checking stopped."};
    const choice=candidate();
    if(choice.error)return choice;
    const baseline=feedback();
    if(baseline.status==="pass"&&baseline.feedback==="Practice check passed; completion button is visible."){
      current.verifiedPass=true;
      return {alreadyPassed:true,feedback:baseline.feedback};
    }
    current.baseline=baseline;current.sequence++;current.verifiedPass=false;
    current.isQuiz=!!choice.isQuiz;current.quizConfirmed=false;
    const seq=current.sequence;
    if(Array.isArray(choice.all))choice.all.forEach(b=>b.click());
    else choice.el.click();
    return {ok:true,sequence:seq,label:name(choice.el)};
  }
  function probe(runId,sequence) {
    if(!guard(runId)||current.sequence!==sequence)return {status:"changed",feedback:"Page changed or checking was cancelled."};
    if(current.isQuiz&&!current.quizConfirmed){
      const confirmBtn=Array.from(document.querySelectorAll('[role="dialog"] button,[aria-modal="true"] button,button')).filter(visible).find(el=>enabledButton(el)&&quizConfirmName(name(el)));
      if(confirmBtn){current.quizConfirmed=true;confirmBtn.click();return {status:"pending",feedback:""};}
    }
    const fresh=feedback(), old=current.baseline;
    // Ignore pre-existing status from an earlier check. If detection is
    // uncertain, the background loop times out and asks the user to inspect.
    if(fresh.status!=="pending"&&(fresh.status!==old?.status||fresh.feedback!==old?.feedback)){
      if(fresh.status==="pass")current.verifiedPass=true;
      return fresh;
    }
    return {status:"pending",feedback:""};
  }
  function advance(runId) {
    if(!guard(runId)||!current.verifiedPass||current.advanced)return {error:"No fresh verified passing result. Advance manually."};
    if(!learnPage())return {error:"Automatic progression is unavailable on this page."};
    const ready=buttons().filter(enabledButton);
    let choices=ready.filter(isCompletion);
    if(!choices.length)choices=ready.filter(isContinue);
    if(!choices.length&&current.isQuiz)choices=ready.filter(el=>labels(el).some(s=>/^next$/i.test(s)));
    if(choices.length!==1)return {error:choices.length?"Multiple completion buttons found. Advance manually.":"Verified pass; waiting for completion button.",retry:choices.length===0};
    current.advanced=true;
    choices[0].click();
    return {ok:true,label:name(choices[0])};
  }
  function dismissModal() {
    if(!learnPage())return {ok:false};
    const controls=Array.from(document.querySelectorAll('button,a,[role="button"]')).filter(visible);
    const askLater=controls.find(el=>/^ask me later$/i.test(name(el)));
    if(askLater){askLater.click();return {ok:true,dismissed:true,label:name(askLater)};}
    if(current?.quiz&&/\/quiz-/i.test(location.pathname)){
      const finishConfirm=controls.find(el=>enabledButton(el)&&quizConfirmName(name(el)));
      if(finishConfirm){finishConfirm.click();return {ok:true,dismissed:true,quizConfirmed:true,label:name(finishConfirm)};}
    }
    return {ok:false};
  }
  function isCompletedNode(el) {
    const row=el.closest('li,tr,[class*="step"],[class*="challenge"],[class*="block"]')||el.parentElement||el;
    const check=row.querySelector('[class*="passed"],[class*="complete"],[data-testid*="passed"],[data-testid*="check"],svg[data-icon="check"]');
    if(check)return true;
    const txt=tidy(row.getAttribute?.("aria-label")||"");
    return /\b(?:completed|passed)\b/i.test(txt);
  }
  function openNextUpcoming() {
    if(!learnPage())return {error:"Next-upcoming navigation is limited to freeCodeCamp learning pages."};
    dismissModal();
    const links=Array.from(document.querySelectorAll('a[href*="/learn/"]')).filter(el=>{
      if(!visible(el)||el.closest('header,nav'))return false;
      const href=el.getAttribute("href")||"";
      if(!href||href.startsWith("#"))return false;
      const path=href.replace(/^https?:\/\/[^/]+/i,"").split("#")[0].split("?")[0];
      const parts=path.replace(/^\/|\/$/g,"").split("/");
      return parts.length>=3&&path!==location.pathname;
    });
    const nextLink=links.find(el=>!isCompletedNode(el));
    if(nextLink){
      nextLink.click();
      return {ok:true,label:name(nextLink)};
    }
    // If all visible links are completed or hidden inside collapsed sections, expand the first uncompleted section.
    const expanders=Array.from(document.querySelectorAll('button[aria-expanded="false"],[role="button"][aria-expanded="false"]')).filter(visible);
    const nextSection=expanders.find(btn=>!/\b(\d+)\s+of\s+\1\b/i.test(tidy(btn.innerText))&&!isCompletedNode(btn));
    if(nextSection){
      nextSection.click();
      return {ok:false,expanded:true};
    }
    return {error:"No upcoming uncompleted challenge link found on this page."};
  }
  function openEditorTab(tabName) {
    if(!learnPage())return {ok:false};
    const btn=buttons().find(el=>name(el).toLowerCase()===String(tabName||"").toLowerCase());
    if(!btn)return {ok:false};
    const active=btn.getAttribute("aria-selected")==="true"||btn.getAttribute("aria-pressed")==="true"||btn.classList?.contains("active");
    if(active)return {ok:true,opened:false};
    btn.click();
    return {ok:true,opened:true,label:name(btn)};
  }
  globalThis.__AutoFillAICheckV5={begin,click,probe,advance,dismissModal,openNextUpcoming,openEditorTab,valid:id=>!!guard(id)};
})();
