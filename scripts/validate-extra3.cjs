const fs=require('fs'), path=require('path'); const base='C:/Users/mFct1/OneDrive/Projects/huiyuan-radar/';
const CATS=['ai','video','sports','music','reading','tools','design','growth','health','life','shopping','travel','social','gaming','parenting','finance'];
const BATCHES=['extra3-video-sports','extra3-music-reading','extra3-tools-design','extra3-study-parenting','extra3-health','extra3-ai-finance','extra3-shopping-travel','extra3-social-gaming','extra3-gaps-a','extra3-gaps-b'];
let baseCat; try{ baseCat=JSON.parse(require('child_process').execSync('git show fb0351a:src/data/catalog.json',{cwd:base,encoding:'utf8',maxBuffer:20e6})); }catch{ baseCat=JSON.parse(fs.readFileSync(base+'src/data/catalog.json','utf8')); }
const existingIds=new Set(baseCat.services.map(s=>s.id)); const existingPlans=new Set(baseCat.services.flatMap(s=>s.plans.map(p=>p.id)));
const existingNames=new Map(baseCat.services.map(s=>[s.name,s.id])); const existingStore=new Map(); for(const s of baseCat.services){ const m=/id(\d+)/.exec(s.appStoreUrl||''); if(m) existingStore.set(m[1],s.id); }
const seenIds=new Map(), seenPlans=new Map(), seenNames=new Map(), seenStore=new Map();
let totalApps=0, totalPlans=0; const fatal=[]; const warn=[]; const perBatch=[];
for(const b of BATCHES){
  const f=base+`research/${b}.json`; if(!fs.existsSync(f)){ warn.push(`缺少批次文件 ${b}`); continue; }
  let j; try{ j=JSON.parse(fs.readFileSync(f,'utf8')); }catch(e){ fatal.push(`${b}: JSON 解析失败 ${e.message}`); continue; }
  const svcs=j.services||[]; let apps=0, plans=0; const catCount={};
  for(const s of svcs){
    apps++; const id=String(s.id||'').trim(); if(!id){ fatal.push(`${b}: service 缺 id (${s.name})`); continue; }
    if(existingIds.has(id)) fatal.push(`${b}: id 与已有应用重复 ${id} (${s.name})`); if(seenIds.has(id)) fatal.push(`${b}: id 跨批次重复 ${id} (${s.name}) <- ${seenIds.get(id)}`); seenIds.set(id,b);
    if(!CATS.includes(s.category)) fatal.push(`${b}/${id}: 非法 category ${s.category}`);
    catCount[s.category]=(catCount[s.category]||0)+1;
    const nm=String(s.name||'').trim(); const key=nm.replace(/\s+/g,'').toLowerCase(); if(existingNames.has(nm)) fatal.push(`${b}/${id}: 名称与已有应用重复 ${nm}（已有 ${existingNames.get(nm)}）`); if(seenNames.has(key)) warn.push(`${b}/${id}: 名称疑似重复 ${nm} <- ${seenNames.get(key)}`); seenNames.set(key,id);
    const am=/\/id(\d+)/.exec(String(s.appStoreUrl||'')); if(!am) warn.push(`${b}/${id}: 缺 App Store ID/appStoreUrl`); else { const sid=am[1]; if(existingStore.has(sid)) fatal.push(`${b}/${id}: App Store ID ${sid} 与已有应用 ${existingStore.get(sid)} 重复`); if(seenStore.has(sid)) fatal.push(`${b}/${id}: App Store ID ${sid} 跨批次重复 <- ${seenStore.get(sid)}`); seenStore.set(sid,id); }
    if(!s.developer || s.developer==='未知开发者') warn.push(`${b}/${id}: 缺 developer`);
    if(!Array.isArray(s.sources)||!s.sources.length) fatal.push(`${b}/${id}: 缺 sources`);
    if(!Array.isArray(s.plans)||!s.plans.length){ warn.push(`${b}/${id}: 没有 plan`); continue; }
    if(s.plans.length<2) warn.push(`${b}/${id}: 仅 ${s.plans.length} 个方案`);
    const srcUrls=new Set((s.sources||[]).map(x=>x.url));
    for(const p of s.plans){
      plans++; const pid=String(p.id||'').trim(); if(!pid) fatal.push(`${b}/${id}: plan 缺 id (${p.name})`); if(seenPlans.has(pid)) fatal.push(`${b}/${pid}: plan id 重复 <- ${seenPlans.get(pid)}`); if(existingPlans.has(pid)) fatal.push(`${b}/${pid}: plan id 与已有方案重复`); seenPlans.set(pid,`${b}/${id}`);
      if(!(Number(p.price)>0)) fatal.push(`${b}/${pid}: price 非法 ${p.price}`);
      if(!['month','quarter','year'].includes(p.cycle)) fatal.push(`${b}/${pid}: cycle 非法 ${p.cycle}`);
      if(!['personal','student','family','tv','bundle','promo','other'].includes(p.kind)) fatal.push(`${b}/${pid}: kind 非法 ${p.kind}`);
      if(!p.sourceUrl) fatal.push(`${b}/${pid}: 缺 sourceUrl`); else if(!srcUrls.has(p.sourceUrl) && !/^https?:\/\//.test(p.sourceUrl)) warn.push(`${b}/${pid}: sourceUrl 不在 sources`);
      if(p.confidence && !['high','medium','low'].includes(p.confidence)) fatal.push(`${b}/${pid}: confidence 非法 ${p.confidence}`);
    }
  }
  perBatch.push({batch:b, apps, plans, cats:catCount}); totalApps+=apps; totalPlans+=plans;
}
console.log('=== 汇总 ==='); console.log(perBatch); console.log({newApps:totalApps,newPlans:totalPlans,totalApps:baseCat.services.length+totalApps,totalPlans:baseCat.services.reduce((n,s)=>n+s.plans.length,0)+totalPlans});
console.log('FATAL', fatal.length); fatal.forEach(x=>console.log(' ! '+x)); console.log('WARN', warn.length); warn.slice(0,60).forEach(x=>console.log(' ~ '+x)); if(warn.length>60) console.log(` ... 其余 ${warn.length-60} 条`);
process.exit(fatal.length?1:0);
