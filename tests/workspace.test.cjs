const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");

class Node{
 constructor(tag="div"){
  this.tagName=tag.toUpperCase();
  this.children=[];this.attrs={};this.listeners={};
  this.style={setProperty(){}};
  this.classList={classes:new Set(),add(c){this.classes.add(c);},toggle(c,on){if(on===undefined)on=!this.classes.has(c);on?this.classes.add(c):this.classes.delete(c);},contains(c){return this.classes.has(c);}};
  this.value="";this.textContent="";this.dataset={};this.hidden=false;this.disabled=false;this.open=false;this.src="";
 }
 append(...x){this.children.push(...x);}
 replaceChildren(...x){this.children=x;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 getAttribute(k){return this.attrs[k]||null;}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(t,fn){(this.listeners[t]=this.listeners[t]||[]).push(fn);}
 removeEventListener(){}
 querySelector(sel){
  if(sel.startsWith("#"))return collectNodes(this,n=>n.attrs.id===sel.slice(1))[0]||new Node();
  if(sel.startsWith("."))return collectNodes(this,n=>(n.className||"").split(/\s+/).includes(sel.slice(1)))[0]||new Node();
  return collectNodes(this,n=>n.tagName===sel.toUpperCase())[0]||new Node();
 }
 querySelectorAll(sel){
  if(sel.startsWith("."))return collectNodes(this,n=>(n.className||"").split(/\s+/).includes(sel.slice(1)));
  return collectNodes(this,n=>n.tagName===sel.toUpperCase());
 }
 closest(){return null;}
 click(){}
 remove(){}
}

function collectNodes(node,pred,out=[]){
 if(!node||typeof node==="string")return out;
 if(pred(node))out.push(node);
 for(const c of node.children||[])collectNodes(c,pred,out);
 return out;
}

function createHarness({items=[],visitsByUrl={},storage={},fetchImpl=null}={}){
 const ids=new Map(),store={...storage},openedTabs=[],deletedUrls=[],deletedRanges=[],blobs=[];
 const list=items.slice();
 const get=id=>{if(!ids.has(id))ids.set(id,new Node());return ids.get(id);};
 get("range").value="all";get("statsRange").value="month";
 for(const id of ["fTopic","fTime","fDayType","fFreq","fUrlKind","fSaved"])get(id).value="any";
 get("fSort").value="default";
 get("replaySpeed").value="1";
 const docEl={dataset:{},style:{fontSize:""}};
 const ctx=vm.createContext({
  document:{documentElement:docEl,getElementById:get,createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t),querySelectorAll:()=>[],addEventListener(){},activeElement:{}},
  window:{addEventListener(){},open(){}},
  chrome:{
   runtime:{getURL:p=>"chrome-extension://test"+p,getManifest:()=>({version:"4.5.0"})},
   tabs:{create:opts=>openedTabs.push(opts)},
   storage:{
    local:{
     get:async keys=>{
      if(typeof keys==="string")return {[keys]:store[keys]};
      if(Array.isArray(keys))return Object.fromEntries(keys.map(k=>[k,store[k]]));
      return {...store};
     },
     set:async obj=>Object.assign(store,obj),
     remove:async keys=>{for(const k of (Array.isArray(keys)?keys:[keys]))delete store[k];}
    }
   },
   history:{
    search:async({text="",startTime=0,endTime=Infinity})=>list.filter(i=>{
     if(i.lastVisitTime<startTime||i.lastVisitTime>=endTime)return false;
     return !text||((i.title||"")+" "+i.url).toLowerCase().includes(text.toLowerCase());
    }),
    getVisits:async({url})=>visitsByUrl[url]||[],
    deleteUrl:async({url})=>{
     deletedUrls.push(url);
     const idx=list.findIndex(i=>i.url===url);
     if(idx>=0)list.splice(idx,1);
    },
    deleteRange:async({startTime,endTime})=>{
     deletedRanges.push({startTime,endTime});
     for(let i=list.length-1;i>=0;i--){
      if(list[i].lastVisitTime>=startTime&&list[i].lastVisitTime<endTime)list.splice(i,1);
     }
    }
   }
  },
  fetch:fetchImpl||(()=>{throw new Error("Unexpected fetch");}),
  confirm:()=>true,
  Blob:class{constructor(parts){this.text=parts.join("");}},
  URL:class TestURL extends URL{
   static createObjectURL(b){blobs.push(b.text);return "blob:test";}
   static revokeObjectURL(){}
  },
  DOMException,Date,Set,Map,AbortController,setTimeout,clearTimeout,setInterval,clearInterval,console
 });
 for(const file of ["engine.js","app.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"..",file),"utf8"),ctx);
 return {ctx,get,store,openedTabs,deletedUrls,deletedRanges,blobs,list};
}

test("all literal element IDs referenced in app.js exist in history.html",()=>{
 const html=fs.readFileSync(path.join(__dirname,"..","history.html"),"utf8");
 const js=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
 const htmlIds=new Set([...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
 const missing=[...js.matchAll(/\$\("([^"]+)"\)/g)].map(m=>m[1]).filter(id=>!htmlIds.has(id));
 assert.deepEqual(missing,[]);
});

test("workspace initializes and renders history, filters, sites, saved, flow, replay, rabbit holes and stats compare",async()=>{
 const now=Date.now()-300000;
 const u1="https://github.com/org/repo",u2="https://stackoverflow.com/q/1",u3="https://docs.example/rust";
 const items=[
  {url:u1,title:"Rust repo - GitHub",lastVisitTime:now,visitCount:3},
  {url:u2,title:"Rust borrow error - Stack Overflow",lastVisitTime:now+60000,visitCount:1},
  {url:u3,title:"Rust docs",lastVisitTime:now+120000,visitCount:2},
  {url:"https://old.example/x",title:"Old page",lastVisitTime:now-15*86400000,visitCount:1},
  {url:"https://prior.example/p",title:"Prior period page",lastVisitTime:now-40*86400000,visitCount:1}
 ];
 const visitsByUrl={
  [u1]:[{visitId:"1",visitTime:now,referringVisitId:"0",transition:"typed"}],
  [u2]:[{visitId:"2",visitTime:now+60000,referringVisitId:"1",transition:"link"}],
  [u3]:[{visitId:"3",visitTime:now+120000,referringVisitId:"2",transition:"link"}],
  "https://old.example/x":[{visitId:"4",visitTime:now-15*86400000,referringVisitId:"0",transition:"typed"}],
  "https://prior.example/p":[{visitId:"5",visitTime:now-40*86400000,referringVisitId:"0",transition:"typed"}]
 };
 const {ctx,get,openedTabs}=createHarness({items,visitsByUrl,storage:{saved:{[u1]:items[0]}}});
 await new Promise(r=>setTimeout(r,20));
 const favicons=collectNodes(get("list"),n=>n.tagName==="IMG"&&n.className==="site-favicon");
 assert.ok(favicons.length>=3);
 assert.match(favicons[0].src,/^chrome-extension:\/\/test\/_favicon\/\?/);

 // GUI filter menu
 get("fSaved").value="only";
 get("fSaved").onchange();
 assert.equal(get("filterToggle").textContent,"Filter · 1");
 assert.equal(collectNodes(get("list"),n=>n.className==="page-row").length,1);
 get("filterReset").onclick();
 assert.equal(get("filterToggle").textContent,"Filter");

 // Flow + rabbit hole + replay + Open all
 vm.runInContext('navigate("flow")',ctx);await new Promise(setImmediate);
 assert.ok(get("flowList").children.length>0);
 get("rabbitFlow").onclick();
 assert.ok(get("rabbitStage").children.length>0);
 get("replayFlow").onclick();
 assert.ok(get("replayStage").children.length>0);
 get("replayNext").onclick();
 assert.equal(get("replayCounter").textContent,"2 / 3");
 get("replayClose").onclick();
 const openBtns=collectNodes(get("flowList"),n=>n.className==="flow-action-btn"&&/^Open all/.test(n.textContent));
 assert.ok(openBtns.length>=1);
 openBtns[0].onclick();
 assert.ok(openedTabs.length>=2);

 // Stats compare
 vm.runInContext('navigate("stats")',ctx);
 get("compareToggle").onclick();
 await get("calculate").onclick();
 assert.ok(collectNodes(get("statsContent"),n=>n.className==="compare-grid").length===1);
 assert.ok(collectNodes(get("statsContent"),n=>n.className==="network-layout").length===1);
 assert.ok(collectNodes(get("statsContent"),n=>n.className==="hourly-chart").length===1);
 assert.ok(collectNodes(get("statsContent"),n=>n.className==="ring-svg"||n.attrs?.class==="ring-svg").length===5);
});

test("Groq gpt-oss integration supports smart search, memory mode, roast caching, abort and 429",async()=>{
 const d=new Date();d.setHours(9,0,0,0);
 const now=d.getTime();
 const items=[
  {url:"https://youtube.com/watch?v=1",title:"Beginner telescope guide",lastVisitTime:now,visitCount:1},
  {url:"https://example.org/stars",title:"Night sky stargazing",lastVisitTime:now-120000,visitCount:1}
 ];
 const calls=[];
 let mode="ok";
 const {ctx,get,store}=createHarness({
  items,
  visitsByUrl:{[items[0].url]:[{visitId:"1",visitTime:now,transition:"link"}]},
  storage:{groqKey:"gsk_synthetic_test_only",groqModel:"openai/gpt-oss-20b"},
  fetchImpl:async(url,opts)=>{
   if(mode==="abort"){const err=new Error("aborted");err.name="AbortError";throw err;}
   if(mode==="429")return {ok:false,status:429,json:async()=>({})};
   const body=JSON.parse(opts.body);calls.push(body);
   if(/roast/i.test(body.messages[0].content)){
    return {ok:true,status:200,json:async()=>({choices:[{message:{content:'{"roast":"Started looking at stars, never really left YouTube."}'}}]})};
   }
   return {ok:true,status:200,json:async()=>({choices:[{message:{content:'{"terms":["telescope"],"sites":["youtube.com"]}'}}]})};
  }
 });
 await new Promise(setImmediate);
 get("smart").checked=true;get("query").value="stargazing";
 await vm.runInContext('S.smart=true;loadLibrary()',ctx);
 assert.equal(calls.length,1);
 assert.equal(calls[0].reasoning_effort,"low");
 assert.equal(calls[0].reasoning_format,"parsed");
 assert.deepEqual(calls[0].response_format,{type:"json_object"});
 assert.equal(store.groqUsage.count,1);

 // Memory mode parses date/time hints and uses domain boost
 get("memoryMode").checked=true;get("query").value="that video today morning";
 await vm.runInContext('S.memoryMode=true;loadLibrary()',ctx);
 assert.equal(calls.length,2);
 assert.equal(store.groqUsage.count,2);
 assert.equal(get("activeChips").hidden,false);

 // Abort does not consume daily quota
 mode="abort";
 get("query").value="astronomy";
 await vm.runInContext('loadLibrary()',ctx);
 assert.equal(store.groqUsage.count,2);

 // 429 reports rate limit message cleanly
 mode="429";
 get("query").value="galaxies";
 await vm.runInContext('loadLibrary()',ctx);
 assert.equal(store.groqUsage.count,3);
 assert.match(get("searchhint").textContent,/rate limit/i);

 // Flow roast works and caches per day
 mode="ok";
 vm.runInContext('navigate("flow")',ctx);await new Promise(setImmediate);
 await get("roastFlow").onclick();
 assert.equal(get("roastBanner").hidden,false);
 assert.match(get("roastText").textContent,/YouTube/);
 const beforeCount=calls.length;
 await get("roastFlow").onclick();
 assert.equal(calls.length,beforeCount);
});

test("flow AI handles >160 visits locally without singleton explosion and supports revert",async()=>{
 const d=new Date();d.setHours(9,0,0,0);
 const start=d.getTime();
 const items=[],visitsByUrl={};
 for(let i=0;i<180;i++){
  const u="https://docs.example/section/page-"+i;
  items.push({url:u,title:"Docs guide page "+i,lastVisitTime:start+i*30000,visitCount:1});
  visitsByUrl[u]=[{visitId:String(i+1),visitTime:start+i*30000,transition:"link"}];
 }
 let batchCall=0;
 const {ctx,get}=createHarness({
  items,visitsByUrl,
  storage:{groqKey:"gsk_synthetic_test_only",groqModel:"llama-3.1-8b-instant"},
  fetchImpl:async()=>{
   batchCall++;
   if(batchCall===2)return {ok:true,status:200,json:async()=>({choices:[{message:{content:"not valid json"}}]})};
   const ids=Array.from({length:40},(_,i)=>i);
   return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify({groups:[{ids,label:"Reading docs guide"}]})}}]})};
  }
 });
 await new Promise(setImmediate);
 vm.runInContext('navigate("flow")',ctx);await new Promise(setImmediate);
 await get("refineFlow").onclick();
 const cards=collectNodes(get("flowList"),n=>n.className==="flow-card");
 assert.ok(cards.length<=4,"expected coherent groups, got "+cards.length);
 assert.equal(get("resetFlow").hidden,false);
 assert.match(get("flowStatus").textContent,/latest 160 visits analyzed/);
 assert.match(get("flowStatus").textContent,/1 batch kept locally/);
 get("resetFlow").onclick();
 assert.equal(get("resetFlow").hidden,true);
});

test("AI settings clear removes stored key and model cleanly",async()=>{
 const {ctx,get,store}=createHarness({storage:{groqKey:"gsk_synthetic_test_only",groqModel:"openai/gpt-oss-20b"}});
 await new Promise(setImmediate);
 await vm.runInContext('openAISettings()',ctx);
 assert.match(get("aiMeta").textContent,/openai\/gpt-oss-20b/);
 assert.equal(get("aiClear").hidden,false);
 await get("aiClear").onclick();
 assert.equal(store.groqKey,undefined);
 assert.equal(store.groqModel,undefined);
 assert.match(get("aiStatus").textContent,/removed/i);
});

test("settings persist changes, reset section, and reset all without wiping key or saved pages",async()=>{
 const savedPage={url:"https://example.org",title:"Example",lastVisitTime:Date.now()-1000};
 const {ctx,get,store}=createHarness({
  items:[savedPage],
  storage:{
   groqKey:"gsk_synthetic_keep",
   groqModel:"openai/gpt-oss-20b",
   saved:{[savedPage.url]:savedPage},
   settings:{accent:"lavender",density:"compact",pageSize:50,dailyCloudLimit:75}
  }
 });
 await new Promise(r=>setTimeout(r,20));
 assert.equal(vm.runInContext("S.settings.accent",ctx),"lavender");
 assert.equal(vm.runInContext("S.settings.pageSize",ctx),50);
 vm.runInContext('setSettingsTab("general")',ctx);
 await get("resetSectionBtn").onclick();
 assert.equal(store.settings.pageSize,200);
 assert.equal(store.settings.accent,"lavender");
 assert.equal(store.settings.dailyCloudLimit,75);

 await get("resetAllBtn").onclick();
 assert.equal(store.settings.accent,"mint");
 assert.equal(store.settings.density,"compact");
 assert.equal(store.settings.dailyCloudLimit,50);
 assert.equal(store.groqKey,"gsk_synthetic_keep");
 assert.ok(store.saved[savedPage.url]);
});

test("4.5.0 deletion, bulk select, exact-host deleteSite, backup export safety and clear range",async()=>{
 const now=Date.now()-60000;
 const items=[
  {url:"https://x.com/post/1",title:"X Post 1",lastVisitTime:now,visitCount:1},
  {url:"https://x.com/post/2",title:"X Post 2",lastVisitTime:now-1000,visitCount:1},
  {url:"https://notx.com/keep",title:"Keep NotX",lastVisitTime:now-2000,visitCount:1},
  {url:"https://docs.example/guide",title:"Docs Guide",lastVisitTime:now-3000,visitCount:2}
 ];
 const {ctx,get,store,deletedUrls,deletedRanges,blobs}=createHarness({
  items,
  storage:{
   groqKey:"gsk_secret_do_not_export",
   groqModel:"openai/gpt-oss-20b",
   groqUsage:{day:"2026-12-29",count:3},
   saved:{"https://x.com/post/1":items[0],"https://docs.example/guide":items[3]}
  }
 });
 await new Promise(r=>setTimeout(r,20));

 // Backup export excludes Groq key/model/usage
 get("backupExport").onclick();
 assert.equal(blobs.length,1);
 const exported=JSON.parse(blobs[0]);
 assert.equal("groqKey" in exported,false);
 assert.equal("groqModel" in exported,false);
 assert.equal("groqUsage" in exported,false);
 assert.ok(exported.saved["https://docs.example/guide"]);
 assert.equal(exported.settings.density,"compact");

 // Exact-host deleteSite must NOT delete notx.com when deleting x.com
 await vm.runInContext('deleteSite("x.com")',ctx);
 assert.deepEqual(deletedUrls.sort(),["https://x.com/post/1","https://x.com/post/2"]);
 assert.ok(!deletedUrls.includes("https://notx.com/keep"));

 // Bulk select mode
 get("selectToggle").onclick();
 assert.equal(get("bulkBar").hidden,false);
 get("bulkSelectAll").onclick();
 assert.equal(get("bulkCount").textContent,"2 selected");
 assert.equal(get("bulkDelete").disabled,false);
 await get("bulkDelete").onclick();
 assert.equal(deletedUrls.includes("https://notx.com/keep"),true);
 assert.equal(deletedUrls.includes("https://docs.example/guide"),true);
 assert.equal(get("bulkBar").hidden,true);

 // Clear range removes history range & optionally matching Saved entries
 store.saved={"https://docs.example/guide":{url:"https://docs.example/guide",title:"Docs",lastVisitTime:Date.now()-1000}};
 vm.runInContext('S.saved=JSON.parse('+JSON.stringify(JSON.stringify(store.saved))+')',ctx);
 get("deleteRangeBtn").onclick();
 get("clearRangeSelect").value="hour";
 get("clearAlsoSaved").checked=true;
 await get("clearRangeConfirm").onclick();
 assert.equal(deletedRanges.length,1);
 assert.equal(Object.keys(store.saved).length,0);
});

test("4.5.0 Groq first-run labels, inline retry, flow error bar and stats jumpToHistory",async()=>{
 const d=new Date();d.setHours(10,0,0,0);
 const now=d.getTime();
 const items=[{url:"https://github.com/a/b",title:"Repo A",lastVisitTime:now,visitCount:1}];
 const hNoKey=createHarness({items});
 await new Promise(setImmediate);
 hNoKey.get("smart").checked=true;
 await vm.runInContext('S.smart=true;loadLibrary()',hNoKey.ctx);
 assert.equal(hNoKey.get("aiEnable").textContent,"Set up Groq");
 vm.runInContext('navigate("flow")',hNoKey.ctx);await new Promise(setImmediate);
 assert.equal(hNoKey.get("flowMenuNoKey").hidden,false);

 // With key + 429 error -> inline retry in search & flow error banner with retry
 const hErr=createHarness({
  items,
  visitsByUrl:{[items[0].url]:[{visitId:"1",visitTime:now,transition:"link"}]},
  storage:{groqKey:"gsk_synthetic_test",groqModel:"openai/gpt-oss-20b"},
  fetchImpl:async()=>({ok:false,status:429,json:async()=>({})})
 });
 await new Promise(setImmediate);
 hErr.get("query").value="repo";
 await vm.runInContext('S.smart=true;loadLibrary()',hErr.ctx);
 assert.equal(hErr.get("aiEnable").textContent,"AI settings");
 assert.equal(hErr.get("aiRetry").hidden,false);

 vm.runInContext('navigate("flow")',hErr.ctx);await new Promise(setImmediate);
 await hErr.get("refineFlow").onclick();
 assert.equal(hErr.get("flowErrorBar").hidden,false);
 assert.equal(hErr.get("flowRetryBtn").hidden,false);
 assert.equal(hErr.get("flowMenuNoKey").hidden,true);

 // jumpToHistory applies site/topic/day filters
 vm.runInContext('jumpToHistory({site:"github.com",topic:"Development",day:"2026-12-29"})',hErr.ctx);
 assert.equal(vm.runInContext("S.view",hErr.ctx),"history");
 assert.equal(vm.runInContext("S.filters.site",hErr.ctx),"github.com");
 assert.equal(vm.runInContext("S.filters.topic",hErr.ctx),"Development");
 assert.equal(hErr.get("range").value,"custom");
 assert.equal(hErr.get("from").value,"2026-12-29");
 assert.equal(hErr.get("through").value,"2026-12-29");
});
