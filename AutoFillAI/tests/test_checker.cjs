const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"..","automation.js"),"utf8");
function fixture({checkLabel="Check Your Code (Ctrl + Enter)",checkType="button",submitLabel="Submit and go to next challenge",multiple=false,practice=true,host="www.freecodecamp.org",pathname=null}={}) {
 let feedback="",checks=0,submits=0,next=0;
 const button=(text,type,click)=>({tagName:"BUTTON",innerText:text,type,isConnected:true,disabled:false,
  getClientRects:()=>[{}],closest:()=>null,matches:()=>false,getAttribute:k=>k==="type"?type:null,click});
 const check=button(checkLabel,checkType,()=>{checks++;feedback="Sorry, your code does not pass. Use a paragraph."});
 const submit=button(submitLabel,"submit",()=>submits++);
 const nextButton=button("Next","button",()=>next++);
 const list=[check,nextButton];if(multiple)list.push(button("Run Tests","button",()=>checks++));
 const status={get innerText(){return feedback;},isConnected:true,getClientRects:()=>[{}],closest:()=>null};
 const resolvedPath=pathname||(practice?"/learn/responsive-web-design-v9/workshop-example/step-2":"/checkout");
 const location={protocol:"https:",hostname:host,pathname:resolvedPath,href:"https://"+host+resolvedPath};
 const document={body:{get innerText(){return (practice?"Coding practice exercise":"Shopping checkout")+"\n"+feedback;}},querySelectorAll:selector=>selector.startsWith("button,")?((feedback.startsWith("All tests passed")||feedback.startsWith("You scored"))?[...list,submit]:list):[status]};
 const ctx=vm.createContext({document,location,getComputedStyle:()=>({display:"block",visibility:"visible",opacity:"1"})});
 vm.runInContext(src,ctx);
 return {api:ctx.__AutoFillAICheckV5,location,stats:()=>({checks,submits,next}),setFeedback:s=>feedback=s};
}
const f=fixture();f.api.begin("run");
const c=f.api.click("run");assert.equal(c.ok,true);
assert.equal(f.api.probe("run",c.sequence).status,"fail");
assert.equal(f.stats().checks,1);
f.setFeedback("All tests passed.");assert.equal(f.api.probe("run",c.sequence).status,"pass");assert.equal(f.stats().submits,0);assert.equal(f.stats().next,0);
const old=fixture();old.setFeedback("Sorry, your code does not pass. Use a paragraph.");old.api.begin("r");
const c2=old.api.click("r");assert.equal(old.api.probe("r",c2.sequence).status,"pending");
for(const opt of [{checkLabel:"Submit"},{checkLabel:"Next"},{checkType:"submit"},{multiple:true},{practice:false,host:"shop.example"}]){
 const x=fixture(opt);x.api.begin("r");assert.ok(x.api.click("r").error);assert.equal(x.stats().checks,0);
}
const n=fixture();n.api.begin("r");n.location.href+="?other";assert.ok(n.api.click("r").error);assert.equal(n.stats().checks,0);
console.log("PASS: exact check labels, fresh feedback, pass/fail, no Submit or Next, ambiguity and navigation safeguards.");

const auto=fixture();auto.api.begin("auto");
assert.ok(auto.api.advance("auto").error);
const run=auto.api.click("auto");assert.equal(auto.api.probe("auto",run.sequence).status,"fail");
assert.ok(auto.api.advance("auto").error);
auto.setFeedback("All tests passed.");
assert.equal(auto.api.probe("auto",run.sequence).status,"pass");
assert.equal(auto.api.advance("auto").ok,true);
assert.equal(auto.stats().submits,1);
assert.ok(auto.api.advance("auto").error);
assert.equal(auto.stats().submits,1);
const external=fixture({host:"example.com"});external.api.begin("r");
const ce=external.api.click("r");external.setFeedback("All tests passed.");
assert.equal(external.api.probe("r",ce.sequence).status,"pass");
assert.ok(external.api.advance("r").error);assert.equal(external.stats().submits,0);
// v5: "Submit and continue" button on freeCodeCamp learning pages
const cont=fixture({submitLabel:"Submit and continue",pathname:"/learn/full-stack-developer/lab-example/step-3"});
cont.api.begin("c");
const cc=cont.api.click("c");
cont.setFeedback("All tests passed.");
assert.equal(cont.api.probe("c",cc.sequence).status,"pass");
assert.equal(cont.api.advance("c").ok,true);
assert.equal(cont.stats().submits,1);
// Already passed before click() should still allow advance()
const pre=fixture({submitLabel:"Submit & continue (Ctrl + Enter)"});
pre.setFeedback("All tests passed.");
pre.api.begin("p");
const cp=pre.api.click("p");
assert.equal(cp.alreadyPassed,true);
assert.equal(pre.api.advance("p").ok,true);
assert.equal(pre.stats().submits,1);
// Numbered lab failure lines ("Failed:11. ...") must be detected as fail with full hint text
const lab=fixture({pathname:"/learn/responsive-web-design-v9/lab-job-application-form"});
lab.api.begin("lab");
const cl=lab.api.click("lab");
lab.setFeedback("Passed:1. ok\nFailed:11. The input, select and textarea elements should have an :invalid pseudo-class.\nFailed:12. The input, select and textarea elements should have a :valid pseudo-class.");
const labProbe=lab.api.probe("lab",cl.sequence);
assert.equal(labProbe.status,"fail");
assert.match(labProbe.feedback,/Failed:11\./);
assert.match(labProbe.feedback,/Failed:12\./);
// Hint-box failure without "Sorry, your code does not pass" (e.g. "You should target the element with the class container.")
const hintBox=fixture({pathname:"/learn/responsive-web-design-v9/workshop-parent-teacher-conference-form/step-17"});
hintBox.api.begin("hb");
const ch=hintBox.api.click("hb");
hintBox.setFeedback("You should target the element with the class container.");
const hbProbe=hintBox.api.probe("hb",ch.sequence);
assert.equal(hbProbe.status,"fail");
assert.match(hbProbe.feedback,/class container/);
// Ask me later modal dismissal & next upcoming uncompleted curriculum link
let askClicks=0, nextLinkClicks=0;
const askBtn={tagName:"BUTTON",innerText:"Ask me later",isConnected:true,getClientRects:()=>[{}],closest:()=>null,matches:()=>false,getAttribute:()=>null,click:()=>askClicks++};
const doneRow={querySelector:s=>s.includes("passed")?{}:null,getAttribute:()=>""};
const todoRow={querySelector:()=>null,getAttribute:()=>""};
const doneLink={tagName:"A",innerText:"Completed Theory",isConnected:true,getClientRects:()=>[{}],closest:s=>s.includes("li")?doneRow:null,getAttribute:k=>k==="href"?"/learn/responsive-web-design-v9/lecture-1/step-1":null,click:()=>{throw Error("Should not click completed link");}};
const todoLink={tagName:"A",innerText:"Bonus Project: Design a Blog Post Card",isConnected:true,getClientRects:()=>[{}],closest:s=>s.includes("li")?todoRow:null,getAttribute:k=>k==="href"?"/learn/responsive-web-design-v9/lab-blog-post-card/lab-blog-post-card":null,click:()=>nextLinkClicks++};
const mapCtx=vm.createContext({
  document:{
    body:{innerText:"Working with Backgrounds and Borders"},
    querySelectorAll:s=>s.includes('a[href*="/learn/"]')?[doneLink,todoLink]:[askBtn]
  },
  location:{protocol:"https:",hostname:"www.freecodecamp.org",pathname:"/learn/responsive-web-design-v9/",href:"https://www.freecodecamp.org/learn/responsive-web-design-v9/#lecture"},
  getComputedStyle:()=>({display:"block",visibility:"visible",opacity:"1"})
});
vm.runInContext(src,mapCtx);
const dRes=mapCtx.__AutoFillAICheckV5.dismissModal();
assert.equal(dRes.dismissed,true);assert.equal(askClicks,1);
const nRes=mapCtx.__AutoFillAICheckV5.openNextUpcoming();
assert.equal(nRes.ok,true);assert.match(nRes.label,/Blog Post Card/);assert.equal(nextLinkClicks,1);
console.log("PASS: Ask me later modal dismissal and next-upcoming uncompleted challenge navigation.");
// Finish quiz option: refused when quiz:false, allowed when quiz:true
const qOff=fixture({checkLabel:"Finish the quiz",submitLabel:"Go to next challenge",pathname:"/learn/responsive-web-design-v9/quiz-css-backgrounds-and-borders"});
qOff.api.begin("q0",{quiz:false});
assert.ok(qOff.api.click("q0").error);
const qOn=fixture({checkLabel:"Finish the quiz",submitLabel:"Go to next challenge",pathname:"/learn/responsive-web-design-v9/quiz-css-backgrounds-and-borders"});
qOn.api.begin("q1",{quiz:true});
const qc=qOn.api.click("q1");
assert.equal(qc.ok,true);
qOn.setFeedback("All tests passed.");
assert.equal(qOn.api.probe("q1",qc.sequence).status,"pass");
assert.equal(qOn.api.advance("q1").ok,true);
assert.equal(qOn.stats().submits,1);
// Submit quiz + Next challenge variant
const qSub=fixture({checkLabel:"Submit quiz",submitLabel:"Next challenge",pathname:"/learn/responsive-web-design-v9/quiz-css-backgrounds-and-borders"});
qSub.api.begin("q2",{quiz:true});
const qsc=qSub.api.click("q2");
assert.equal(qsc.ok,true);
qSub.setFeedback("You scored 18 out of 20.");
assert.equal(qSub.api.probe("q2",qsc.sequence).status,"pass");
assert.equal(qSub.api.advance("q2").ok,true);
assert.equal(qSub.stats().submits,1);
// openEditorTab switches to styles.css when closed
let cssTabClicks=0;
const cssTab={tagName:"BUTTON",innerText:"styles.css",isConnected:true,getClientRects:()=>[{}],closest:()=>null,matches:()=>false,getAttribute:k=>k==="aria-pressed"?"false":null,classList:{contains:()=>false},click:()=>cssTabClicks++};
const tabCtx=vm.createContext({
  document:{body:{innerText:"Build a Job Application Form"},querySelectorAll:()=>[cssTab]},
  location:{protocol:"https:",hostname:"www.freecodecamp.org",pathname:"/learn/responsive-web-design-v9/lab-job-application-form/lab-job-application-form",href:"https://www.freecodecamp.org/learn/responsive-web-design-v9/lab-job-application-form/lab-job-application-form"},
  getComputedStyle:()=>({display:"block",visibility:"visible",opacity:"1"})
});
vm.runInContext(src,tabCtx);
assert.equal(tabCtx.__AutoFillAICheckV5.openEditorTab("styles.css").opened,true);
assert.equal(cssTabClicks,1);
// "Yes, I am finished" quiz dialog confirmation & Review page "Submit" button
let yesClicks=0;
const yesBtn={tagName:"BUTTON",innerText:"Yes, I am finished",isConnected:true,getClientRects:()=>[{}],closest:()=>null,matches:()=>false,getAttribute:()=>null,click:()=>yesClicks++};
const quizConfirmCtx=vm.createContext({
  document:{body:{innerText:"Finish Quiz Are you sure you want to finish the quiz?"},querySelectorAll:()=>[yesBtn]},
  location:{protocol:"https:",hostname:"www.freecodecamp.org",pathname:"/learn/responsive-web-design-v9/quiz-css-pseudo-classes/quiz-css-pseudo-classes",href:"https://www.freecodecamp.org/learn/responsive-web-design-v9/quiz-css-pseudo-classes/quiz-css-pseudo-classes"},
  getComputedStyle:()=>({display:"block",visibility:"visible",opacity:"1"})
});
vm.runInContext(src,quizConfirmCtx);
quizConfirmCtx.__AutoFillAICheckV5.begin("qc",{quiz:true});
assert.equal(quizConfirmCtx.__AutoFillAICheckV5.dismissModal().quizConfirmed,true);
assert.equal(yesClicks,1);
const rev=fixture({checkLabel:"Submit",submitLabel:"Go to next challenge",pathname:"/learn/responsive-web-design-v9/review-css-pseudo-classes/review-css-pseudo-classes"});
rev.api.begin("rev",{quiz:true});
const rc=rev.api.click("rev");
assert.equal(rc.ok,true);
rev.setFeedback("All tests passed.");
assert.equal(rev.api.probe("rev",rc.sequence).status,"pass");
assert.equal(rev.api.advance("rev").ok,true);
assert.equal(rev.stats().submits,1);
console.log("PASS: Finish the quiz option and Go to next challenge progression.");
console.log("PASS: only fresh passing results permit exactly one completion click (Submit and continue / next challenge).");
