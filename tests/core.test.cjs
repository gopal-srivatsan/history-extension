const {test}=require("node:test");
const assert=require("node:assert/strict");
const C=require("../engine.js");
const visit=(id,time,url,title,ref="0")=>({visitId:String(id),referringVisitId:ref,visitTime:time,url,title,transition:"link"});
const base=new Date(2025,2,8,10,0).getTime();

test("concept expansion connects intent to related sites",()=>{
 assert.ok(C.expand("learning programming").includes("github"));
 assert.ok(C.relevance({title:"Python tutorial",url:"https://example.org"},"coding")>0);
 assert.ok(C.relevance({title:"A telescope guide",url:"https://example.org"},"stargazing",["telescope"])>0);
 assert.equal(C.relevance({title:"A telescope guide",url:"https://example.org"},"bananas"),0);
 assert.ok(C.scoreCompiled({title:"Python tutorial",url:"https://example.org"},C.compileQuery("coding"))>0);
 assert.ok(C.scoreCompiled({title:"Demo",url:"https://github.com/org/repo"},C.compileQuery("demo",[],["github.com"]))>C.scoreCompiled({title:"Demo",url:"https://other.org/a"},C.compileQuery("demo",[],["github.com"])));
 assert.equal(C.matchesFallback({title:"The End",url:"https://example.org"},"the end"),true);
});

test("parseNaturalQuery extracts date ranges and time-of-day hints",()=>{
 const now=new Date(2026,11,24,23,0).getTime();
 const p1=C.parseNaturalQuery("pasta video yesterday morning",now);
 assert.equal(p1.timeOfDay,"morning");
 assert.equal(C.day(p1.startTime),"2026-12-23");
 assert.equal(C.day(p1.endTime),"2026-12-24");
 assert.match(p1.cleanedQuery,/pasta video/i);
 const p2=C.parseNaturalQuery("that dark CSS grid post from last week",now);
 assert.equal(p2.labels[0],"Last 7 days");
 assert.ok(p2.startTime<now);
 const p3=C.parseNaturalQuery("rust guide",now);
 assert.equal(p3.startTime,null);
 assert.equal(p3.timeOfDay,"");
 const p4=C.parseNaturalQuery("yesterday morning",now);
 assert.equal(p4.cleanedQuery,"");
 assert.equal(p4.timeOfDay,"morning");
 assert.equal(C.day(p4.startTime),"2026-12-23");
});

test("matchesFilters applies GUI filter criteria accurately",()=>{
 const morning=new Date(2026,11,23,9,0).getTime(); // Wednesday
 const item={url:"https://www.google.com/search?q=rust",title:"rust - Google Search",lastVisitTime:morning,visitCount:3};
 assert.equal(C.matchesFilters(item,{site:"google",urlKind:"search",frequency:"repeat",timeOfDay:"morning",dayType:"weekday",saved:"exclude"},{}),true);
 assert.equal(C.matchesFilters(item,{saved:"only"},{}),false);
 assert.equal(C.matchesFilters(item,{saved:"only"},{[item.url]:item}),true);
 assert.equal(C.matchesFilters(item,{urlKind:"nosearch"},{}),false);
 assert.equal(C.matchesFilters(item,{frequency:"single"},{}),false);
 assert.equal(C.matchesFilters(item,{dayType:"weekend"},{}),false);
 assert.equal(C.matchesFilters(item,{timeOfDay:"evening"},{}),false);
});

test("flow respects navigation links, gaps and unrelated searches",()=>{
 const a=visit(1,base,"https://example.org/a","First search");
 const b=visit(2,base+60000,"https://other.org/b","Related page","1");
 const c=visit(3,base+3600000,"https://other.org/c","Another page","2");
 const d=visit(4,base+3660000,"https://different.org/d","Unrelated search");
 const groups=C.flow([a,b,c,d]);
 assert.deepEqual(groups.map(g=>g.visits.length),[1,1,2]);
 assert.equal(groups[2].reasons[0],"Navigation link");
});

test("flow groups fan-out tabs referencing an earlier page in the same group",()=>{
 const hub=visit(1,base,"https://search.example/results","Search results");
 const tabA=visit(2,base+60000,"https://alpha.org/guide","Alpha guide","1");
 const tabB=visit(3,base+120000,"https://beta.org/docs","Beta docs","1");
 const groups=C.flow([hub,tabA,tabB]);
 assert.equal(groups.length,1);
 assert.equal(groups[0].visits.length,3);
 assert.deepEqual(groups[0].reasons,["Navigation link","Navigation link"]);
});

test("findRabbitHoles extracts branching referrer trees and deepest chain",()=>{
 const vs=[
  visit(1,base,"https://google.com/search?q=optics","optics - Google Search","0"),
  visit(2,base+60000,"https://en.wikipedia.org/wiki/Telescope","Telescope - Wikipedia","1"),
  visit(3,base+120000,"https://en.wikipedia.org/wiki/Refractor","Refractor - Wikipedia","2"),
  visit(4,base+180000,"https://shop.example/lens","Apochromatic lens","3"),
  visit(5,base+150000,"https://notes.example/mirror","Mirror notes","2"),
  visit(6,base+900000,"https://solo.example/x","Standalone","0")
 ];
 const holes=C.findRabbitHoles(vs,2);
 assert.equal(holes.length,1);
 assert.equal(holes[0].depth,3);
 assert.equal(holes[0].visitCount,5);
 assert.deepEqual(holes[0].longestPath,["1","2","3","4"]);
 // 1-hop fan-out (depth 1, 3 nodes) must NOT be returned when minDepth >= 2
 const fanout=[
  visit(10,base,"https://hub.example","Hub","0"),
  visit(11,base+1000,"https://a.example","A","10"),
  visit(12,base+2000,"https://b.example","B","10")
 ];
 assert.equal(C.findRabbitHoles(fanout,2).length,0);
 assert.equal(C.findRabbitHoles(fanout,1).length,1);
});

test("siteCooccurrence captures shared sessions and transition counts",()=>{
 const vs=[
  visit(1,base,"https://github.com/a/b","Repo"),
  visit(2,base+60000,"https://stackoverflow.com/q/1","Question"),
  visit(3,base+120000,"https://github.com/a/b/issues","Issues"),
  visit(4,base+7200000,"https://github.com/c/d","Later repo"),
  visit(5,base+7260000,"https://docs.example/api","API docs")
 ];
 const co=C.siteCooccurrence(vs,10);
 assert.equal(co.nodes.length,3);
 const pair=co.edges.find(e=>e.source==="github.com"&&e.target==="stackoverflow.com");
 assert.ok(pair);
 assert.equal(pair.weight,1);
 assert.equal(pair.transitions,2);
});

test("previousPeriod and comparePeriods compute accurate deltas",()=>{
 const [lo,hi]=[C.dayStart("2026-12-18"),C.dayStart("2026-12-25")];
 const prev=C.previousPeriod("week",lo,hi);
 assert.equal(prev[2],"Previous 7 days");
 assert.equal(C.day(prev[0]),"2026-12-11");
 assert.equal(C.previousPeriod("all",0,Date.now()),null);
 const a1=C.analyze([visit(1,lo+1000,"https://a.org","A"),visit(2,lo+60000,"https://b.org","B")]);
 const a0=C.analyze([visit(3,prev[0]+1000,"https://a.org","A")]);
 const cmp=C.comparePeriods(a1,a0);
 assert.equal(cmp.visits.diff,1);
 assert.equal(cmp.visits.pct,100);
 assert.equal(cmp.visits.dir,"up");
});

test("related distinguishes same site with shared terms and avoids over-grouping hub sites",()=>{
 const a=visit(1,base,"https://example.org/a","Rust ownership guide");
 const b=visit(2,base+60000,"https://example.org/b","Rust borrowing guide");
 assert.equal(C.related(a,b,60000),"Same site and title terms");
 const y1=visit(3,base,"https://www.youtube.com/watch?v=1","Piano tutorial - YouTube");
 const y2=visit(4,base+12*60000,"https://www.youtube.com/watch?v=2","Space telescope news - YouTube");
 assert.equal(C.related(y1,y2,12*60000),"");
 assert.equal(C.related(y1,y2,3*60000),"Same site");
});

test("AI grouping only applies to close visits",()=>{
 const a=visit(1,base,"https://one.org","Mountain maps"),b=visit(2,base+120000,"https://two.org","Trail routes");
 assert.equal(C.flow([a,b]).length,2);
 assert.equal(C.flow([a,b],new Set([C.pairKey(a,b)])).length,1);
 b.visitTime=base+900000;
 assert.equal(C.flow([a,b],new Set([C.pairKey(a,b)])).length,2);
});

test("cleanTitle and labelGroup produce concise human-readable activity labels",()=>{
 const tweetTitle='(3) Alice (@alice) on X: "This is a super long tweet headline about launching something cool today with lots of extra details" / X';
 const cleaned=C.cleanTitle(tweetTitle,"https://x.com/alice/status/123");
 assert.ok(cleaned.split(/\s+/).length<=6);
 assert.ok(!/super long tweet headline/i.test(cleaned));
 assert.equal(C.searchQueryFromUrl("https://www.google.com/search?q=mechanical+keyboards"),"mechanical keyboards");
 const g1=C.labelGroup([
  visit(1,base,"https://www.google.com/search?q=mechanical+keyboards","mechanical keyboards - Google Search"),
  visit(2,base+60000,"https://store.example/kb","Mechanical keyboards comparison","1")
 ]);
 assert.ok(g1.split(/\s+/).length<=5);
 assert.ok(!C.isGenericLabel(g1));
 const ytGroup=C.labelGroup([
  visit(3,base,"https://www.youtube.com/watch?v=1","Cooking pasta basics - YouTube"),
  visit(4,base+60000,"https://www.youtube.com/watch?v=2","Pasta sauce secrets - YouTube")
 ]);
 assert.ok(ytGroup.split(/\s+/).length<=5);
 assert.match(ytGroup,/YouTube/i);
 assert.match(ytGroup,/Pasta/i);
 assert.equal(C.displaySite("http://127.0.0.1:8080/docs"),"Localhost");
 assert.equal(C.displaySite("http://192.168.1.5/admin"),"192.168.1.5");
});

test("statistics count visits, pages, sessions, calendar days and behavior metrics",()=>{
 const a=visit(1,base,"https://one.org","Python tutorial");
 const b=visit(2,base+60000,"https://one.org","Python tutorial");
 const c=visit(3,base+3600000,"https://two.org","Music playlist");
 const s=C.analyze([c,b,a]);
 assert.equal(s.count,3);assert.equal(s.uniqueUrls,2);assert.equal(s.sites.length,2);
 assert.equal(s.sessions.length,2);assert.equal(s.days.size,1);
 assert.equal(s.heat.flat().reduce((x,y)=>x+y,0),3);
 assert.equal(s.topics.reduce((n,x)=>n+x[1],0),3);
 assert.equal(s.totalSpan,60000);
 assert.equal(s.behavior.stays,1);
 assert.equal(s.behavior.switches,0);
 assert.equal(s.behavior.revisits,1);
 assert.equal(s.behavior.newPages,2);
 assert.equal(s.behavior.single,1);
 assert.equal(s.behavior.focused,1);
 assert.equal(s.behavior.mixed,0);
 assert.equal(s.behavior.avgDepth,1.5);
});

test("calendar shifts use local dates",()=>{
 assert.equal(C.shiftDay("2025-03-08",2),"2025-03-10");
 assert.equal(C.day(C.dayStart("2025-03-08")),"2025-03-08");
});

test("DEFAULT_SETTINGS and sanitizeSettings clamp invalid values cleanly",()=>{
 assert.equal(C.DEFAULT_SETTINGS.defaultRange,"all");
 assert.equal(C.DEFAULT_SETTINGS.dailyCloudLimit,50);
 assert.equal(C.DEFAULT_SETTINGS.sessionGapMinutes,30);
 assert.equal(C.DEFAULT_SETTINGS.accent,"mint");
 assert.equal(C.DEFAULT_SETTINGS.timePosition,"left");
 const s=C.sanitizeSettings({
  defaultView:"invalid",
  pageSize:9999,
  sessionGapMinutes:2,
  dailyCloudLimit:500,
  accent:"lavender",
  density:"compact",
  timePosition:"right",
  sidebarWidth:999,
  showFavicons:"yes"
 });
 assert.equal(s.defaultView,"history");
 assert.equal(s.pageSize,500);
 assert.equal(s.sessionGapMinutes,10);
 assert.equal(s.dailyCloudLimit,100);
 assert.equal(s.accent,"lavender");
 assert.equal(s.density,"compact");
 assert.equal(s.timePosition,"right");
 assert.equal(s.sidebarWidth,300);
 assert.equal(s.showFavicons,true);
});

test("sanitizeSaved drops unsafe URLs and clamps titles and timestamps",()=>{
 const out=C.sanitizeSaved({
  "https://example.org/ok":{url:"https://example.org/ok",title:"A".repeat(700),lastVisitTime:12345},
  "javascript:alert(1)":{url:"javascript:alert(1)",title:"Bad",lastVisitTime:12345},
  "chrome://settings":{url:"chrome://settings",title:"Internal",lastVisitTime:12345},
  "https://example.org/badtime":{url:"https://example.org/badtime",title:"",lastVisitTime:-5},
  "not-a-url":{url:"not-a-url",title:"Invalid",lastVisitTime:100}
 });
 assert.deepEqual(Object.keys(out).sort(),["https://example.org/badtime","https://example.org/ok"]);
 assert.equal(out["https://example.org/ok"].title.length,500);
 assert.equal(out["https://example.org/ok"].lastVisitTime,12345);
 assert.equal(out["https://example.org/badtime"].title,"https://example.org/badtime");
 assert.ok(out["https://example.org/badtime"].lastVisitTime>0);
});

test("parseBackupPayload validates shape, sanitizes data and drops unexpected secret fields",()=>{
 assert.throws(()=>C.parseBackupPayload(null));
 assert.throws(()=>C.parseBackupPayload([]));
 assert.throws(()=>C.parseBackupPayload({version:"4.5.0"}));
 const p=C.parseBackupPayload({
  version:"4.5.0",
  groqKey:"gsk_should_be_ignored",
  saved:{"https://example.org":{url:"https://example.org",title:"Example",lastVisitTime:5000},"javascript:x":{url:"javascript:x",title:"X",lastVisitTime:1}},
  settings:{density:"spacious",pageSize:99999,groqKey:"ignored"}
 });
 assert.equal(p.hasSaved,true);
 assert.equal(p.hasSettings,true);
 assert.deepEqual(Object.keys(p.saved),["https://example.org"]);
 assert.equal(p.settings.density,"spacious");
 assert.equal(p.settings.pageSize,500);
 assert.equal("groqKey" in p,false);
 assert.equal("groqKey" in p.settings,false);
});
