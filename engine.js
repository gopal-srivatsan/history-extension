"use strict";
// Pure analysis helpers. All times are local when grouped into calendar days.
const HistoryEngine = (() => {
 const topics = [
  ["Development",/\b(code|coding|programming|javascript|typescript|python|github|gitlab|stackoverflow|developer|software|rust|react|node|api|programmer|linux|docker|sql|git)\b/i],
  ["Learning",/\b(tutorial|course|learn|learning|lecture|lesson|documentation|wikipedia|research|study|education|guide|docs|handbook|mdn)\b/i],
  ["Video",/\b(youtube|vimeo|twitch|video|videos|stream|streaming|watch|netflix|hulu|primevideo)\b/i],
  ["Music",/\b(music|spotify|song|songs|album|playlist|audio|soundcloud|bandcamp)\b/i],
  ["Communication",/\b(mail|email|gmail|outlook|slack|discord|messages|chat|teams|meeting|whatsapp|telegram)\b/i],
  ["Shopping",/\b(shop|shopping|buy|store|amazon|product|price|ebay|etsy|cart|checkout|flipkart)\b/i],
  ["News",/\b(news|headlines|politics|journalism|reuters|bbc|article|articles|apnews|theguardian|nytimes)\b/i],
  ["Design",/\b(design|figma|illustration|typography|ux|ui|creative|art|dribbble|behance)\b/i],
  ["Games",/\b(game|games|gaming|steam|minecraft|roblox|playstation|xbox|itch\.io|nintendo)\b/i],
  ["Productivity",/\b(calendar|notion|drive|sheets|documents|office|tasks|notes|workspace|trello|linear|jira)\b/i],
  ["Health",/\b(health|fitness|workout|nutrition|medical|exercise|sleep)\b/i],
  ["Finance",/\b(finance|bank|budget|investing|stocks|portfolio|tax|invoice)\b/i]
 ];
 const topicNames = [...topics.map(([name]) => name), "Other"];
 const concepts = [
  ["coding","programming","developer","software","github","python","javascript","typescript","code","stackoverflow"],
  ["learning","tutorial","course","lecture","guide","documentation","learn","study","education","docs"],
  ["videos","video","watch","youtube","vimeo","twitch","stream","netflix"],
  ["music","songs","spotify","playlist","album","audio","soundcloud"],
  ["messages","email","mail","gmail","outlook","slack","discord","chat"],
  ["shopping","buy","store","amazon","product","price","cart"],
  ["news","headlines","article","reuters","bbc","journalism"],
  ["design","figma","ui","ux","illustration","typography"],
  ["games","gaming","steam","minecraft","roblox"],
  ["work","meeting","calendar","office","tasks","notes","notion"]
 ];
 const hubHosts = new Set([
  "youtube.com","m.youtube.com","youtu.be","reddit.com","old.reddit.com","x.com","twitter.com",
  "mobile.twitter.com","google.com","bing.com","duckduckgo.com","search.brave.com",
  "news.ycombinator.com","github.com","stackoverflow.com","en.wikipedia.org","amazon.com","amazon.in",
  "instagram.com","facebook.com","tiktok.com","threads.net","linkedin.com","pinterest.com","twitch.tv"
 ]);
 const siteLabels = {
  "youtube.com":"YouTube","m.youtube.com":"YouTube","youtu.be":"YouTube",
  "github.com":"GitHub","gitlab.com":"GitLab","stackoverflow.com":"Stack Overflow",
  "reddit.com":"Reddit","old.reddit.com":"Reddit","x.com":"X","twitter.com":"X","mobile.twitter.com":"X",
  "google.com":"Google","bing.com":"Bing","duckduckgo.com":"DuckDuckGo","search.brave.com":"Brave Search",
  "en.wikipedia.org":"Wikipedia","wikipedia.org":"Wikipedia","news.ycombinator.com":"Hacker News",
  "mail.google.com":"Gmail","docs.google.com":"Google Docs","drive.google.com":"Google Drive",
  "sheets.google.com":"Google Sheets","calendar.google.com":"Google Calendar",
  "developer.mozilla.org":"MDN","figma.com":"Figma","notion.so":"Notion","amazon.com":"Amazon",
  "amazon.in":"Amazon","spotify.com":"Spotify","open.spotify.com":"Spotify","discord.com":"Discord",
  "slack.com":"Slack","linkedin.com":"LinkedIn","twitch.tv":"Twitch","netflix.com":"Netflix"
 };
 const stop = new Set((
  "the a an and or to of for in on with from my me i is it that this about where what when how " +
  "find looking page website site visited visit history some something last yesterday today was were " +
  "can you show please your our their at by as be are has have had not but if into more than over " +
  "new all via out up just here there home index watch post posts video videos thread status"
 ).split(" "));
 const genericLabels = new Set(["other","general","browsing","activity","misc","miscellaneous","web","page","pages","history","website","websites","internet","online"]);
 const monthIndex = {january:0,jan:0,february:1,feb:1,march:2,mar:2,april:3,apr:3,may:4,june:5,jun:5,july:6,jul:6,august:7,aug:7,september:8,sep:8,sept:8,october:9,oct:9,november:10,nov:10,december:11,dec:11};

 const normalize = s => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
 const tokens = s => (normalize(s).match(/[\p{L}\p{N}]+/gu) || []).filter(w => w.length > 1 && !stop.has(w));
 const host = url => {
  try {
   const u = new URL(url);
   return u.hostname.replace(/^www\./, "") || u.protocol;
  } catch { return "Unknown"; }
 };
 const titleCaseWord = w => !w ? "" : (w.length <= 3 && /^[a-z]+$/.test(w) && ["api","css","sql","pdf","ios","cli","svg","url","aws","dns"].includes(w))
  ? w.toUpperCase()
  : w.charAt(0).toUpperCase() + w.slice(1);
 const displaySite = url => {
  const h = host(url);
  if (siteLabels[h]) return siteLabels[h];
  if (h === "Unknown" || h.endsWith(":")) return h;
  if (h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h === "::1") return "Localhost";
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(h) || h.includes(":")) return h;
  const parts = h.split(".");
  if (parts.length >= 2) {
   const base = parts[parts.length - 2];
   if (["co","com","org","net","ac","gov"].includes(base) && parts.length >= 3) return titleCaseWord(parts[parts.length - 3]);
   return titleCaseWord(base);
  }
  return titleCaseWord(h);
 };
 const text = x => {
  let u = x.url || "";
  try { u = decodeURIComponent(u); } catch {}
  return (x.title || "") + " " + u;
 };
 const topic = x => {
  const s = text(x);
  return topics.find(([, re]) => re.test(s))?.[0] || "Other";
 };
 const day = t => {
  const d = new Date(t);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
 };
 const dayStart = s => {
  const [y, m, d] = s.split("-").map(Number);
  return +new Date(y, m - 1, d);
 };
 const shiftDay = (s, n) => {
  const d = new Date(dayStart(s));
  d.setDate(d.getDate() + n);
  return day(d);
 };
 const dateLabel = t => new Date(t).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
 const time = (t, fmt = "auto") => {
  const opts = { hour: "numeric", minute: "2-digit", second: "2-digit" };
  if (fmt === "12h") opts.hour12 = true;
  else if (fmt === "24h") opts.hour12 = false;
  return new Date(t).toLocaleTimeString(undefined, opts);
 };
 const shortTime = (t, fmt = "auto") => {
  const opts = { hour: "2-digit", minute: "2-digit" };
  if (fmt === "12h") opts.hour12 = true;
  else opts.hour12 = false;
  return new Date(t).toLocaleTimeString(undefined, opts);
 };

 // Central defaults matching the current extension configuration.
 // Keep this in sync whenever default behavior changes.
 const DEFAULT_SETTINGS = Object.freeze({
  // General & History
  defaultView: "history",
  defaultRange: "all",
  pageSize: 200,
  smartSearchDefault: false,
  memoryModeDefault: false,
  timeFormat: "auto",
  timePosition: "left",
  showFavicons: true,
  openLinksInNewTab: true,
  searchDebounceMs: 200,
  smartDebounceMs: 650,
  // Browsing flow
  sessionGapMinutes: 30,
  hubGapMinutes: 8,
  maxGroupLabelWords: 5,
  linksPerCard: 4,
  maxOpenTabs: 10,
  confirmOpenTabsOver: 6,
  rabbitMinDepth: 2,
  replaySpeed: "1",
  showFlowGroupActions: true,
  // Statistics
  defaultStatsRange: "month",
  compareDefault: false,
  topSitesLimit: 12,
  cooccurrenceNodes: 12,
  transitionsLimit: 10,
  expandDetailsDefault: false,
  // AI & Groq (key/model stored separately in chrome.storage.local)
  preferredModel: "auto",
  dailyCloudLimit: 50,
  aiFlowMaxVisits: 160,
  aiFlowBatchSize: 40,
  aiRoastMaxVisits: 120,
  confirmBeforeCloud: true,
  // Appearance
  density: "compact",
  accent: "mint",
  fontScale: "100",
  sidebarWidth: 232,
  reduceMotion: false
 });

 function sanitizeSettings(raw = {}) {
  const out = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== "object") return out;
  const pick = (k, allowed) => { if (allowed.includes(raw[k])) out[k] = raw[k]; };
  const bool = k => { if (typeof raw[k] === "boolean") out[k] = raw[k]; };
  const clampNum = (k, min, max) => {
   const n = Number(raw[k]);
   if (Number.isFinite(n)) out[k] = Math.min(max, Math.max(min, Math.round(n)));
  };
  pick("defaultView", ["history", "flow", "stats", "sites", "saved"]);
  pick("defaultRange", ["all", "today", "week", "month"]);
  clampNum("pageSize", 50, 500);
  bool("smartSearchDefault");
  bool("memoryModeDefault");
  pick("timeFormat", ["auto", "12h", "24h"]);
  pick("timePosition", ["right", "left"]);
  bool("showFavicons");
  bool("openLinksInNewTab");
  clampNum("searchDebounceMs", 100, 600);
  clampNum("smartDebounceMs", 250, 1500);
  clampNum("sessionGapMinutes", 10, 60);
  clampNum("hubGapMinutes", 2, 20);
  clampNum("maxGroupLabelWords", 3, 6);
  clampNum("linksPerCard", 2, 8);
  clampNum("maxOpenTabs", 3, 15);
  clampNum("confirmOpenTabsOver", 2, 10);
  clampNum("rabbitMinDepth", 2, 4);
  pick("replaySpeed", ["1", "2", "4"]);
  bool("showFlowGroupActions");
  pick("defaultStatsRange", ["week", "month", "year", "all"]);
  bool("compareDefault");
  clampNum("topSitesLimit", 5, 30);
  clampNum("cooccurrenceNodes", 6, 16);
  clampNum("transitionsLimit", 5, 20);
  bool("expandDetailsDefault");
  pick("preferredModel", ["auto", "openai/gpt-oss-20b", "openai/gpt-oss-120b", "llama-3.1-8b-instant", "llama-3.3-70b-versatile"]);
  clampNum("dailyCloudLimit", 10, 100);
  clampNum("aiFlowMaxVisits", 40, 240);
  clampNum("aiFlowBatchSize", 20, 50);
  clampNum("aiRoastMaxVisits", 40, 160);
  bool("confirmBeforeCloud");
  pick("density", ["compact", "comfortable", "spacious"]);
  pick("accent", ["mint", "lavender", "sky", "amber", "mono"]);
  pick("fontScale", ["90", "95", "100", "105", "110"]);
  clampNum("sidebarWidth", 170, 300);
  bool("reduceMotion");
  return out;
 }

 function sanitizeSaved(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
   if (count >= 10000) break;
   const item = v && typeof v === "object" ? v : null;
   if (!item) continue;
   const url = typeof item.url === "string" ? item.url.trim() : k.trim();
   try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) continue;
   } catch { continue; }
   const ts = Number(item.lastVisitTime);
   out[url] = {
    url,
    title: typeof item.title === "string" && item.title.trim() ? item.title.slice(0, 500) : url,
    lastVisitTime: Number.isFinite(ts) && ts >= 0 ? ts : Date.now()
   };
   count++;
  }
  return out;
 }

 function parseBackupPayload(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
   throw new Error("Backup file must be a JSON object.");
  }
  const hasSaved = "saved" in raw && raw.saved && typeof raw.saved === "object" && !Array.isArray(raw.saved);
  const hasSettings = "settings" in raw && raw.settings && typeof raw.settings === "object" && !Array.isArray(raw.settings);
  if (!hasSaved && !hasSettings) {
   throw new Error("No valid saved pages or settings found in this backup.");
  }
  return {
   hasSaved,
   saved: hasSaved ? sanitizeSaved(raw.saved) : {},
   hasSettings,
   settings: hasSettings ? sanitizeSettings(raw.settings) : null
  };
 }

 function timeOfDayBucket(ts) {
  const h = new Date(ts).getHours();
  if (h < 6) return "night";
  if (h < 12) return "morning";
  if (h < 18) return "afternoon";
  return "evening";
 }

 function clampWords(s, max = 5) {
  const words = String(s || "")
   .replace(/[\r\n\t]+/g, " ")
   .replace(/^["'“”‘’]+|["'“”‘’.,:;!?\s]+$/g, "")
   .replace(/\s+/g, " ")
   .trim()
   .split(" ")
   .filter(Boolean);
  if (!words.length) return "";
  return words.slice(0, max).join(" ").replace(/[,:;!?\-–—]+$/g, "").trim();
 }

 function searchQueryFromUrl(url) {
  try {
   const u = new URL(url), h = u.hostname.replace(/^www\./, ""), p = u.pathname;
   if (/(^|\.)google\./.test(h) && p === "/search") return (u.searchParams.get("q") || "").trim();
   if (h === "bing.com" && p === "/search") return (u.searchParams.get("q") || "").trim();
   if (h === "duckduckgo.com" && u.searchParams.get("q")) return u.searchParams.get("q").trim();
   if (h === "search.brave.com" && p === "/search") return (u.searchParams.get("q") || "").trim();
   if (h.endsWith("youtube.com") && p === "/results") return (u.searchParams.get("search_query") || "").trim();
   if (h === "github.com" && p === "/search") return (u.searchParams.get("q") || "").trim();
   if (h.endsWith("reddit.com") && p.includes("/search")) return (u.searchParams.get("q") || "").trim();
   if (h === "stackoverflow.com" && p === "/search") return (u.searchParams.get("q") || "").trim();
   if (h.includes("wikipedia.org") && u.searchParams.get("search")) return u.searchParams.get("search").trim();
   if (/(^|\.)amazon\./.test(h) && u.searchParams.get("k")) return u.searchParams.get("k").trim();
  } catch {}
  return "";
 }

 function cleanTitle(rawTitle, url = "") {
  let s = String(rawTitle || "").trim();
  if (!s) {
   const q = searchQueryFromUrl(url);
   return q ? "Search " + q : displaySite(url);
  }
  s = s.replace(/^\(\d+\+?\)\s*/, "");
  const tweet = s.match(/^(.+?)\s+on\s+(?:X|Twitter)\s*:\s*["“]?(.+)/i);
  if (tweet) {
   const author = tweet[1].replace(/\s*\(@[^)]+\)\s*$/, "").trim();
   const body = tweet[2].replace(/\s*\/\s*(?:X|Twitter)\s*$/i, "").replace(/["”]\s*$/, "").trim();
   const words = tokens(body).slice(0, 3);
   return words.length ? "X post on " + words.join(" ") : (author ? "X post by " + clampWords(author, 2) : "Posts on X");
  }
  s = s.replace(/\s+(?:[|–—]|-\s|\s\/)\s*(?:YouTube|GitHub|Reddit|X|Twitter|Wikipedia|Stack Overflow|Google Search|Bing|DuckDuckGo|Brave Search|Medium|Substack|MDN.*|Amazon.*)$/i, "");
  s = s.replace(/\s+-\s+(?:Google Search|YouTube|Wikipedia|Reddit|GitHub|Stack Overflow)$/i, "");
  const parts = s.split(/\s+[|–—-]\s+/);
  if (parts.length > 1 && parts[0].trim().split(/\s+/).length >= 2) s = parts[0].trim();
  s = s.replace(/https?:\/\/\S+/g, "").replace(/\s*\[[^\]]*\]\s*/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();
  if (/^(home|explore|notifications|messages|bookmarks|feed|new tab)$/i.test(s)) return displaySite(url);
  return s || displaySite(url);
 }

 function isGenericLabel(label) {
  const n = normalize(label).trim();
  if (!n) return true;
  if (genericLabels.has(n)) return true;
  const ws = n.split(/\s+/).filter(Boolean);
  return ws.length > 0 && ws.every(w => genericLabels.has(w));
 }

 function sharedTerms(visits, max = 3) {
  const counts = new Map();
  const display = new Map();
  const totalDocs = visits.length;
  for (const v of visits) {
   const q = searchQueryFromUrl(v.url);
   const src = q || cleanTitle(v.title, v.url);
   const seenInDoc = new Set();
   const rawWords = normalize(src).match(/[\p{L}\p{N}]+/gu) || [];
   const origWords = src.match(/[\p{L}\p{N}]+/gu) || [];
   for (let i = 0; i < rawWords.length; i++) {
    const w = rawWords[i];
    if (w.length < 3 || stop.has(w) || /^\d+$/.test(w) || seenInDoc.has(w)) continue;
    seenInDoc.add(w);
    counts.set(w, (counts.get(w) || 0) + 1);
    if (!display.has(w)) display.set(w, origWords[i] || w);
   }
  }
  const minCount = totalDocs >= 3 ? 2 : totalDocs === 2 ? 2 : 1;
  return [...counts.entries()]
   .filter(([, c]) => c >= minCount)
   .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
   .slice(0, max)
   .map(([w]) => {
    const raw = display.get(w) || w;
    return /^[a-z]/.test(raw) ? titleCaseWord(raw) : raw;
   });
 }

 function labelGroup(visits) {
  if (!visits || !visits.length) return "Browsing activity";
  const last = visits[visits.length - 1];
  const sites = [...new Set(visits.map(v => host(v.url)))];
  const siteName = displaySite(last.url);
  if (visits.length === 1) {
   const q = searchQueryFromUrl(last.url);
   if (q) return clampWords("Search " + q, 5);
   const ct = cleanTitle(last.title, last.url);
   const clamped = clampWords(ct, 5);
   if (!clamped || isGenericLabel(clamped) || normalize(clamped) === normalize(siteName)) {
    return clampWords("Visited " + siteName, 5);
   }
   return clamped;
  }
  const queries = visits.map(v => searchQueryFromUrl(v.url)).filter(Boolean);
  if (queries.length) {
   const leadQ = queries[queries.length - 1];
   const qWords = tokens(leadQ);
   if (sites.length === 1 && qWords.length) return clampWords("Searching " + qWords.slice(0, 3).join(" "), 5);
   if (qWords.length) return clampWords("Researching " + qWords.slice(0, 3).join(" "), 5);
  }
  const common = sharedTerms(visits, 3).filter(t => normalize(t) !== normalize(siteName));
  if (sites.length === 1) {
   const h = sites[0];
   if (common.length) return clampWords(siteName + ": " + common.join(" "), 5);
   if (/youtube\.com|youtu\.be|vimeo\.com|twitch\.tv|netflix\.com/.test(h)) return clampWords("Watching on " + siteName, 5);
   if (/github\.com|gitlab\.com/.test(h)) return clampWords("Checking " + siteName + " projects", 5);
   if (/mail\.google|outlook|gmail|slack|discord/.test(h)) return clampWords("Checking " + siteName, 5);
   if (/x\.com|twitter\.com|reddit\.com|threads\.net|instagram\.com/.test(h)) return clampWords("Reading " + siteName + " feed", 5);
   if (/amazon\.|ebay\.|etsy\.|flipkart\./.test(h)) return clampWords("Browsing " + siteName + " listings", 5);
   return clampWords("Browsing " + siteName, 5);
  }
  if (common.length >= 2) return clampWords(common.slice(0, 3).join(" ") + " research", 5);
  if (common.length === 1) {
   const firstVerb = topics.find(([, re]) => re.test(text(last)))?.[0];
   if (firstVerb === "Shopping") return clampWords("Comparing " + common[0] + " options", 5);
   if (firstVerb === "Development") return clampWords(common[0] + " development reading", 5);
   if (firstVerb === "Video") return clampWords(common[0] + " videos and links", 5);
   return clampWords(common[0] + " across sites", 5);
  }
  const primary = displaySite(visits[0].url);
  if (sites.length === 2 && primary !== siteName) return clampWords(primary + " and " + siteName, 5);
  return clampWords("Browsing " + sites.length + " sites", 5);
 }

 // Parse natural-language date/time hints for "What was I looking for?" mode.
 function parseNaturalQuery(q, nowMs = Date.now()) {
  let cleaned = String(q || "").trim();
  const labels = [];
  let startTime = null, endTime = null, timeOfDay = "";
  const todayStr = day(nowMs);
  const todayStart = dayStart(todayStr);

  const stripMatch = (re, fn) => {
   const m = cleaned.match(re);
   if (!m) return false;
   const applied = fn(m);
   if (!applied) return false;
   cleaned = cleaned.replace(m[0], " ").replace(/\s+/g, " ").trim();
   return true;
  };

  if (stripMatch(/\b(?:from\s+|on\s+|in\s+)?yesterday\b/i, () => {
   const d = shiftDay(todayStr, -1);
   startTime = dayStart(d); endTime = dayStart(todayStr);
   labels.push("Yesterday"); return true;
  })) {}
  else if (stripMatch(/\b(?:from\s+|earlier\s+)?today\b/i, () => {
   startTime = todayStart; endTime = nowMs + 1;
   labels.push("Today"); return true;
  })) {}
  else if (stripMatch(/\b(?:from\s+|in\s+)?(?:the\s+)?(?:last|past)\s+(\d{1,3})\s+days?\b/i, m => {
   const n = Math.min(365, Math.max(1, Number(m[1])));
   startTime = dayStart(shiftDay(todayStr, -(n - 1))); endTime = nowMs + 1;
   labels.push("Last " + n + (n === 1 ? " day" : " days")); return true;
  })) {}
  else if (stripMatch(/\b(?:from\s+|in\s+)?(?:the\s+)?(\d{1,2})\s+days?\s+ago\b/i, m => {
   const n = Math.min(365, Math.max(1, Number(m[1])));
   const target = shiftDay(todayStr, -n);
   startTime = dayStart(shiftDay(target, -1)); endTime = dayStart(shiftDay(target, 2));
   labels.push("Around " + n + (n === 1 ? " day" : " days") + " ago"); return true;
  })) {}
  else if (stripMatch(/\b(?:from\s+|in\s+)?(?:the\s+)?(\d{1,2})\s+weeks?\s+ago\b/i, m => {
   const n = Math.min(52, Math.max(1, Number(m[1])));
   const center = shiftDay(todayStr, -n * 7);
   startTime = dayStart(shiftDay(center, -3)); endTime = dayStart(shiftDay(center, 4));
   labels.push("Around " + n + (n === 1 ? " week" : " weeks") + " ago"); return true;
  })) {}
  else if (stripMatch(/\b(?:from\s+|in\s+)?(?:the\s+)?(?:last|past)\s+week\b/i, () => {
   startTime = dayStart(shiftDay(todayStr, -6)); endTime = nowMs + 1;
   labels.push("Last 7 days"); return true;
  })) {}
  else if (stripMatch(/\b(?:from\s+|in\s+)?this\s+week\b/i, () => {
   const dow = (new Date(todayStart).getDay() + 6) % 7;
   startTime = dayStart(shiftDay(todayStr, -dow)); endTime = nowMs + 1;
   labels.push("This week"); return true;
  })) {}
  else if (stripMatch(/\b(?:from\s+|in\s+)?(?:the\s+)?(?:last|past)\s+month\b/i, () => {
   startTime = dayStart(shiftDay(todayStr, -29)); endTime = nowMs + 1;
   labels.push("Last 30 days"); return true;
  })) {}
  else if (stripMatch(/\b(?:from\s+|in\s+)?this\s+month\b/i, () => {
   startTime = dayStart(todayStr.slice(0, 7) + "-01"); endTime = nowMs + 1;
   labels.push("This month"); return true;
  })) {}
  else if (stripMatch(/\b(?:from\s+|in\s+)?(this|last)\s+year\b/i, m => {
   const y = new Date(todayStart).getFullYear() - (m[1].toLowerCase() === "last" ? 1 : 0);
   startTime = +new Date(y, 0, 1);
   endTime = m[1].toLowerCase() === "last" ? +new Date(y + 1, 0, 1) : nowMs + 1;
   labels.push(String(y)); return true;
  })) {}
  else {
   stripMatch(/\b(?:in|from|during)\s+(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)(?:\s+(\d{4}))?\b/i, m => {
    const mi = monthIndex[m[1].toLowerCase()];
    if (mi === undefined) return false;
    const now = new Date(nowMs);
    const y = m[2] ? Number(m[2]) : (mi > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear());
    startTime = +new Date(y, mi, 1);
    endTime = +new Date(y, mi + 1, 1);
    labels.push(titleCaseWord(m[1].toLowerCase()) + " " + y);
    return true;
   });
  }

  if (stripMatch(/\b(?:late\s+at\s+night|late\s+night|at\s+night|night)\b/i, () => { timeOfDay = "night"; labels.push("Night"); return true; })) {}
  else if (stripMatch(/\b(?:in\s+the\s+)?morning\b/i, () => { timeOfDay = "morning"; labels.push("Morning"); return true; })) {}
  else if (stripMatch(/\b(?:in\s+the\s+)?afternoon\b/i, () => { timeOfDay = "afternoon"; labels.push("Afternoon"); return true; })) {}
  else if (stripMatch(/\b(?:in\s+the\s+)?evening\b/i, () => { timeOfDay = "evening"; labels.push("Evening"); return true; })) {}

  // Remove dangling filler words left behind by phrase stripping
  cleaned = cleaned.replace(/^\b(?:that|the|a|an|about|from|on|in|for|of)\b\s+/i, "").replace(/\s+\b(?:from|on|in|during|around)\b$/i, "").trim();
  const hasHints = startTime !== null || !!timeOfDay;
  return { cleanedQuery: hasHints ? cleaned : (cleaned || String(q || "").trim()), startTime, endTime, timeOfDay, labels };
 }

 function matchesFilters(item, filters, savedMap = {}) {
  if (!filters) return true;
  if (filters.site) {
   const needle = normalize(filters.site).trim();
   if (needle && !normalize(host(item.url) + " " + displaySite(item.url)).includes(needle)) return false;
  }
  if (filters.topic && filters.topic !== "any" && topic(item) !== filters.topic) return false;
  if (filters.timeOfDay && filters.timeOfDay !== "any" && timeOfDayBucket(item.lastVisitTime) !== filters.timeOfDay) return false;
  if (filters.dayType && filters.dayType !== "any") {
   const dow = new Date(item.lastVisitTime).getDay();
   const isWeekend = dow === 0 || dow === 6;
   if (filters.dayType === "weekend" && !isWeekend) return false;
   if (filters.dayType === "weekday" && isWeekend) return false;
  }
  if (filters.frequency && filters.frequency !== "any") {
   const vc = Number(item.visitCount) || 1;
   if (filters.frequency === "repeat" && vc < 2) return false;
   if (filters.frequency === "single" && vc >= 2) return false;
  }
  if (filters.urlKind && filters.urlKind !== "any") {
   const isSearch = !!searchQueryFromUrl(item.url);
   if (filters.urlKind === "search" && !isSearch) return false;
   if (filters.urlKind === "nosearch" && isSearch) return false;
  }
  if (filters.saved && filters.saved !== "any") {
   const isSaved = !!savedMap[item.url];
   if (filters.saved === "only" && !isSaved) return false;
   if (filters.saved === "exclude" && isSaved) return false;
  }
  return true;
 }

 function expand(q) {
  const ts = tokens(q), out = new Set(ts);
  for (const c of concepts) if (c.some(w => ts.includes(w))) for (const w of c) out.add(w);
  return [...out].slice(0, 20);
 }

 function compileQuery(q, extra = [], extraSites = []) {
  const ts = tokens(q);
  const expanded = expand(q).filter(t => !ts.includes(t));
  const ai = [...new Set(extra.flatMap(tokens))].filter(t => !ts.includes(t));
  const sites = [...new Set(extraSites.map(s => normalize(s).replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0]).filter(s => s.length >= 3))];
  return { raw: normalize(q).trim(), ts, expanded, ai, sites };
 }

 function scoreCompiled(x, compiled) {
  const { ts, expanded, ai, sites } = compiled;
  if (!ts.length && !ai.length && !(sites && sites.length)) return 0;
  const title = new Set(tokens(x.title)), url = new Set(tokens(x.url));
  const own = new Set([...title, ...url]);
  const h = normalize(host(x.url));
  let score = 0, hits = 0;
  for (const t of ts) {
   if (title.has(t)) { score += 8; hits++; }
   else if (url.has(t)) { score += 5; hits++; }
   else if (t.length >= 3 && [...own].some(w => w.startsWith(t))) { score += 3; hits++; }
  }
  if (ts.length && hits === ts.length) score += 5;
  for (const t of expanded) if (own.has(t)) score += 2;
  for (const t of ai) if (own.has(t)) score += 2;
  if (sites && sites.length && sites.some(s => h === s || h.endsWith("." + s) || h.includes(s))) score += 4;
  return score;
 }

 function relevance(x, q, extra = []) {
  return scoreCompiled(x, compileQuery(q, extra));
 }

 function matchesFallback(x, q) {
  const needle = normalize(q).trim();
  if (!needle) return false;
  return normalize((x.title || "") + " " + (x.url || "")).includes(needle);
 }

 function pathPrefix(url) {
  try {
   const u = new URL(url);
   const h = u.hostname.replace(/^www\./, "");
   const parts = u.pathname.split("/").filter(Boolean);
   if (!parts.length) return "";
   const genericFirst = new Set(["watch","results","search","home","explore","feed","shorts","reel","reels","posts","post","status","video","videos","items","item","dp","gp","products","product","p","s","tag","tags","category","categories","notifications","messages","bookmarks"]);
   if (hubHosts.has(h)) {
    if (genericFirst.has(parts[0].toLowerCase())) return "";
    return parts.length >= 2 ? parts.slice(0, 2).join("/").toLowerCase() : "";
   }
   return parts.slice(0, 2).join("/").toLowerCase();
  } catch { return ""; }
 }

 function related(a, b, gapMs = 0, opts = {}) {
  const hubGapMs = (opts.hubGapMinutes ?? 8) * 60000;
  if (b.referringVisitId && b.referringVisitId !== "0" && b.referringVisitId === a.visitId) return "Navigation link";
  if (a.url === b.url) return "Same page";
  const ha = host(a.url), hb = host(b.url);
  const aa = new Set(tokens(cleanTitle(a.title, a.url))), bb = tokens(cleanTitle(b.title, b.url));
  const overlap = [...new Set(bb)].filter(w => aa.has(w) && w.length >= 4).length;
  if (ha === hb && overlap >= 1) return "Same site and title terms";
  if (ha === hb) {
   const pa = pathPrefix(a.url), pb = pathPrefix(b.url);
   if (pa && pb && pa === pb) return "Same section";
   if (hubHosts.has(ha) && gapMs > hubGapMs) return "";
   return "Same site";
  }
  if (topic(a) !== "Other" && topic(a) === topic(b) && overlap >= 1) return "Related topic";
  if (overlap >= 2) return "Shared title terms";
  return "";
 }

 const pairKey = (a, b) => String(a.visitId) + "/" + String(b.visitId);

 function flow(visits, aiPairs = new Set(), opts = {}) {
  const sessionGapMs = (opts.sessionGapMinutes ?? 30) * 60000;
  const softGapMs = Math.min(sessionGapMs, 20 * 60000);
  const sorted = [...visits].sort((a, b) => a.visitTime - b.visitTime), groups = [];
  for (const v of sorted) {
   const g = groups[groups.length - 1];
   const prev = g?.visits[g.visits.length - 1];
   const gap = prev ? v.visitTime - prev.visitTime : Infinity;
   let relation = "";
   if (prev && day(prev.visitTime) === day(v.visitTime) && gap <= sessionGapMs) {
    if (v.referringVisitId && v.referringVisitId !== "0" && g.ids.has(String(v.referringVisitId))) {
     relation = "Navigation link";
    } else {
     relation = related(prev, v, gap, opts) || (gap <= 8 * 60000 && aiPairs.has(pairKey(prev, v)) ? "AI topic estimate" : "");
    }
   }
   if (!g || day(prev.visitTime) !== day(v.visitTime) || gap > sessionGapMs || !relation || (gap > softGapMs && relation !== "Navigation link")) {
    const ids = new Set();
    if (v.visitId && v.visitId !== "0") ids.add(String(v.visitId));
    groups.push({ visits: [v], reasons: [], ids });
   } else {
    g.visits.push(v);
    g.reasons.push(relation);
    if (v.visitId && v.visitId !== "0") g.ids.add(String(v.visitId));
   }
  }
  return groups.reverse().map(({ visits: vs, reasons }) => ({ visits: vs, reasons, label: labelGroup(vs) }));
 }

 // Detect branching referrer trees ("rabbit holes") from recorded visitId/referringVisitId links.
 function findRabbitHoles(visits, minDepth = 2) {
  const sorted = [...visits].filter(v => v && v.visitId && v.visitId !== "0").sort((a, b) => a.visitTime - b.visitTime);
  const byId = new Map();
  for (const v of sorted) byId.set(String(v.visitId), v);
  const children = new Map();
  const roots = [];
  const hasParent = new Set();
  for (const v of sorted) {
   const id = String(v.visitId);
   const ref = v.referringVisitId && v.referringVisitId !== "0" ? String(v.referringVisitId) : "";
   if (ref && ref !== id && byId.has(ref)) {
    if (!children.has(ref)) children.set(ref, []);
    children.get(ref).push(id);
    hasParent.add(id);
   }
  }
  for (const v of sorted) {
   const id = String(v.visitId);
   if (!hasParent.has(id) && (children.get(id)?.length || 0) > 0) roots.push(id);
  }
  const holes = [];
  for (const rootId of roots) {
   const nodes = [], edges = [], seen = new Set();
   let bestPath = [];
   const walk = (id, parentId, pathIds) => {
    if (seen.has(id) || nodes.length >= 60) return;
    seen.add(id);
    const v = byId.get(id);
    const nextPath = [...pathIds, id];
    if (nextPath.length > bestPath.length) bestPath = nextPath;
    nodes.push({
     id,
     parentId,
     depth: pathIds.length,
     url: v.url,
     title: v.title || v.url,
     label: clampWords(cleanTitle(v.title, v.url), 4) || displaySite(v.url),
     site: displaySite(v.url),
     host: host(v.url),
     visitTime: v.visitTime
    });
    if (parentId) edges.push({ from: parentId, to: id });
    for (const cid of (children.get(id) || [])) walk(cid, id, nextPath);
   };
   walk(rootId, null, []);
   const maxDepth = bestPath.length - 1;
   if (maxDepth < minDepth) continue;
   const times = nodes.map(n => n.visitTime);
   holes.push({
    rootId,
    label: labelGroup(nodes.map(n => byId.get(n.id))),
    nodes,
    edges,
    longestPath: bestPath,
    depth: maxDepth,
    visitCount: nodes.length,
    rootTime: Math.min(...times),
    lastTime: Math.max(...times),
    uniqueSites: new Set(nodes.map(n => n.host)).size
   });
  }
  return holes.sort((a, b) => b.depth - a.depth || b.visitCount - a.visitCount || b.lastTime - a.lastTime);
 }

 function siteCooccurrence(visits, maxNodes = 12, sessionGapMinutes = 30) {
  const gapMs = sessionGapMinutes * 60000;
  const sorted = [...visits].sort((a, b) => a.visitTime - b.visitTime);
  const siteCounts = new Map(), siteSessions = new Map(), pairSessions = new Map(), dirPairs = new Map();
  let sessionSites = new Set(), prev = null;

  const flushSession = () => {
   const arr = [...sessionSites];
   for (const h of arr) siteSessions.set(h, (siteSessions.get(h) || 0) + 1);
   for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
     const k = arr[i] < arr[j] ? arr[i] + "\0" + arr[j] : arr[j] + "\0" + arr[i];
     pairSessions.set(k, (pairSessions.get(k) || 0) + 1);
    }
   }
   sessionSites = new Set();
  };

  for (const v of sorted) {
   const h = host(v.url);
   siteCounts.set(h, (siteCounts.get(h) || 0) + 1);
   if (!prev || v.visitTime - prev.visitTime > gapMs || day(v.visitTime) !== day(prev.visitTime)) {
    if (sessionSites.size) flushSession();
   } else {
    const ph = host(prev.url);
    if (ph !== h) {
     const dk = ph + "\0" + h;
     dirPairs.set(dk, (dirPairs.get(dk) || 0) + 1);
    }
   }
   sessionSites.add(h);
   prev = v;
  }
  if (sessionSites.size) flushSession();

  const topHosts = [...siteCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, maxNodes).map(([h]) => h);
  const topSet = new Set(topHosts);
  const degree = new Map(topHosts.map(h => [h, 0]));
  const edges = [];

  for (const [k, weight] of pairSessions) {
   const [a, b] = k.split("\0");
   if (!topSet.has(a) || !topSet.has(b)) continue;
   const forward = dirPairs.get(a + "\0" + b) || 0;
   const backward = dirPairs.get(b + "\0" + a) || 0;
   edges.push({ source: a, target: b, weight, transitions: forward + backward, forward, backward });
   degree.set(a, degree.get(a) + weight);
   degree.set(b, degree.get(b) + weight);
  }
  edges.sort((a, b) => b.weight - a.weight || b.transitions - a.transitions);
  const nodes = topHosts.map(h => ({
   id: h,
   label: siteLabels[h] || h,
   visits: siteCounts.get(h) || 0,
   sessions: siteSessions.get(h) || 0,
   degree: degree.get(h) || 0
  }));
  return { nodes, edges };
 }

 function previousPeriod(kind, lo, hi) {
  if (kind === "all") return null;
  if (kind === "week") return [dayStart(shiftDay(day(lo), -7)), lo, "Previous 7 days"];
  if (kind === "month") return [dayStart(shiftDay(day(lo), -30)), lo, "Previous 30 days"];
  if (kind === "year") {
   const s = new Date(lo), e = new Date(hi);
   const ps = new Date(s.getFullYear() - 1, s.getMonth(), Math.min(s.getDate(), new Date(s.getFullYear() - 1, s.getMonth() + 1, 0).getDate()));
   const pe = new Date(e.getFullYear() - 1, e.getMonth(), Math.min(e.getDate(), new Date(e.getFullYear() - 1, e.getMonth() + 1, 0).getDate()));
   return [+ps, +pe, "Previous year"];
  }
  const daysCount = Math.max(1, Math.round((hi - lo) / 86400000));
  const prevLo = dayStart(shiftDay(day(lo), -daysCount));
  return [prevLo, lo, "Previous " + daysCount + (daysCount === 1 ? " day" : " days")];
 }

 function comparePeriods(curr, prev) {
  const numDelta = (c, p) => {
   const diff = c - p;
   const pct = p > 0 ? (100 * diff) / p : (c > 0 ? null : 0);
   return { curr: c, prev: p, diff, pct, unit: "num", dir: diff > 0 ? "up" : diff < 0 ? "down" : "flat" };
  };
  const pctPointDelta = (c, p) => {
   const diff = c - p;
   return { curr: c, prev: p, diff, pct: diff, unit: "pp", dir: Math.abs(diff) < 0.05 ? "flat" : diff > 0 ? "up" : "down" };
  };
  const ratio = (a, b) => b ? (100 * a) / b : 0;
  const cTrans = curr.behavior.stays + curr.behavior.switches;
  const pTrans = prev.behavior.stays + prev.behavior.switches;
  return {
   visits: numDelta(curr.count, prev.count),
   uniqueUrls: numDelta(curr.uniqueUrls, prev.uniqueUrls),
   sites: numDelta(curr.sites.length, prev.sites.length),
   activeDays: numDelta(curr.days.size, prev.days.size),
   sessions: numDelta(curr.sessions.length, prev.sessions.length),
   avgDepth: numDelta(curr.behavior.avgDepth, prev.behavior.avgDepth),
   avgSitesPerSession: numDelta(curr.behavior.avgSitesPerSession, prev.behavior.avgSitesPerSession),
   continuity: pctPointDelta(ratio(curr.behavior.stays, cTrans), ratio(prev.behavior.stays, pTrans)),
   revisits: pctPointDelta(ratio(curr.behavior.revisits, curr.count), ratio(prev.behavior.revisits, prev.count)),
   discovery: pctPointDelta(ratio(curr.behavior.newPages, curr.count), ratio(prev.behavior.newPages, prev.count))
  };
 }

 function analyze(visits, opts = {}) {
  const sessionGapMinutes = opts.sessionGapMinutes ?? 30;
  const sessionGapMs = sessionGapMinutes * 60000;
  const cooccurrenceNodes = opts.cooccurrenceNodes ?? 12;
  const a = [...visits].sort((x, y) => x.visitTime - y.visitTime);
  const days = new Map(), sites = new Map(), cats = new Map(), transitions = new Map();
  const months = new Map(), siteDays = new Map(), sitePairs = new Map();
  const hours = Array(24).fill(0);
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  const sessions = [];
  const hostCache = new Map(), topicCache = new Map();
  const seenUrls = new Set();
  let session = null, prev = null;
  let switches = 0, stays = 0, revisits = 0, newPages = 0;
  const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);

  for (const v of a) {
   const url = v.url || "";
   let h = hostCache.get(url);
   if (h === undefined) { h = host(url); hostCache.set(url, h); }
   const tKey = url + "\0" + (v.title || "");
   let cat = topicCache.get(tKey);
   if (cat === undefined) { cat = topic(v); topicCache.set(tKey, cat); }

   const d = new Date(v.visitTime), key = day(v.visitTime);
   if (!days.has(key)) days.set(key, { count: 0, sites: new Set() });
   const item = days.get(key); item.count++; item.sites.add(h);
   inc(sites, h); inc(cats, cat); inc(transitions, v.transition || "unknown");
   heat[(d.getDay() + 6) % 7][d.getHours()]++;
   inc(months, key.slice(0, 7)); hours[d.getHours()]++;
   if (!siteDays.has(h)) siteDays.set(h, new Set());
   siteDays.get(h).add(key);

   if (!prev || v.visitTime - prev.visitTime > sessionGapMs || day(v.visitTime) !== day(prev.visitTime)) {
    session = { start: v.visitTime, end: v.visitTime, count: 0, sites: new Set(), pages: new Set() };
    sessions.push(session);
   } else {
    const prevHost = hostCache.get(prev.url || "") || host(prev.url || "");
    if (prevHost === h) stays++;
    else { switches++; inc(sitePairs, prevHost + " → " + h); }
   }
   if (session.pages.has(url)) revisits++;
   if (!seenUrls.has(url)) { newPages++; seenUrls.add(url); }
   session.pages.add(url); session.sites.add(h);
   session.end = v.visitTime; session.count++; prev = v;
  }

  const ordered = [...days.keys()].sort();
  const busiest = [...days].sort((x, y) => y[1].count - x[1].count)[0];
  const peak = heat.flatMap((row, d) => row.map((count, h) => ({ d, h, count }))).sort((x, y) => y.count - x.count)[0];
  let longest = 0, streak = 0, last = "";
  for (const d of ordered) {
   streak = last && shiftDay(last, 1) === d ? streak + 1 : 1;
   longest = Math.max(longest, streak);
   last = d;
  }
  const top = m => [...m].sort((x, y) => y[1] - x[1]);
  const spans = sessions.map(s => s.end - s.start).sort((x, y) => x - y);
  const totalSpan = spans.reduce((x, y) => x + y, 0);
  const single = sessions.filter(s => s.count === 1).length;
  const focused = sessions.filter(s => s.count > 1 && s.sites.size === 1).length;
  const mixed = sessions.length - single - focused;
  const spread = [["1 site", 0], ["2 sites", 0], ["3–5 sites", 0], ["6+ sites", 0]];
  const depth = [["1 visit", 0], ["2–5 visits", 0], ["6–15 visits", 0], ["16+ visits", 0]];
  for (const s of sessions) {
   spread[s.sites.size === 1 ? 0 : s.sites.size === 2 ? 1 : s.sites.size <= 5 ? 2 : 3][1]++;
   depth[s.count === 1 ? 0 : s.count <= 5 ? 1 : s.count <= 15 ? 2 : 3][1]++;
  }
  const behavior = {
   switches, stays, revisits, newPages,
   single, focused, mixed,
   sitePairs: top(sitePairs),
   spread, depth,
   avgSitesPerSession: sessions.length ? sessions.reduce((k, s) => k + s.sites.size, 0) / sessions.length : 0,
   avgDepth: sessions.length ? a.length / sessions.length : 0
  };
  return {
   count: a.length, days, sites: top(sites), topics: top(cats), transitions: top(transitions),
   months: [...months].sort(), siteDays, hours, heat, sessions, ordered, busiest, peak, longest,
   uniqueUrls: seenUrls.size, totalSpan,
   medianSpan: spans.length ? spans[Math.floor(spans.length / 2)] : 0,
   firstTime: a[0]?.visitTime, lastTime: a[a.length - 1]?.visitTime,
   behavior,
   cooccurrence: a.length ? siteCooccurrence(a, cooccurrenceNodes, sessionGapMinutes) : { nodes: [], edges: [] }
  };
 }

 return {
  DEFAULT_SETTINGS, sanitizeSettings, sanitizeSaved, parseBackupPayload,
  topicNames, normalize, tokens, host, displaySite, topic, day, dayStart, shiftDay, dateLabel, time, shortTime,
  timeOfDayBucket, clampWords, searchQueryFromUrl, cleanTitle, isGenericLabel, labelGroup,
  parseNaturalQuery, matchesFilters, expand, compileQuery, scoreCompiled, relevance, matchesFallback,
  related, pairKey, flow, findRabbitHoles, siteCooccurrence, previousPeriod, comparePeriods, analyze
 };
})();
if (typeof module !== "undefined" && module.exports) module.exports = HistoryEngine;
