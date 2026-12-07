const fs=require('fs'),path=require('path');
require(path.join(__dirname,'..','src','engine.js')); require(path.join(__dirname,'..','src','criteria.js'));
const E=globalThis.GHEngine,K=globalThis.GHCriteria; E.init(JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','reference.json'))));
let fails=0;
function facts(o){ const dob=E.parseDate(o.dob),d2=E.parseDate(o.d2),d1=o.d1?E.parseDate(o.d1):null,app=E.parseDate(o.app||'2026-12-02');
  const ca=E.ageYears(dob,d2), m=E.ageMonths(dob,d2); const h=E.sds('HGH',o.sex,m,o.h2);
  const baDate=o.baDate?E.parseDate(o.baDate):(o.ba!=null?d2:null);
  const ba=o.ba==null?null:o.ba+(o.adjust&&baDate?E.daysBetween(baDate,d2)/365.25:0); let gv=null,g=null; if(d1){gv=E.growthVelocity(o.h1,d1,o.h2,d2).gv; if(ba!=null) g=E.gvpba(o.sex,ba,gv,'literal');}
  let pIBW=null; if(o.wt){const i=E.ibw(o.sex,o.h2,m,true); pIBW=o.wt/i.ibw*100;}
  return {sex:o.sex,ca,ageM:m,h1:o.h1,wt:o.wt,sdRule:'literal',ibwKg:o.wt?E.ibw(o.sex,o.h2,m,true).ibw:null,ba,baDate,h:o.h2,d1,d2,app,hPct:Math.round(h.probability*10000)/100,gvPct:g&&!g.error?Math.round(g.probability*10000)/100:null,gvPctError:g&&g.error?g.error:null,gv,pIBW};}
function t(name,cond,o,want,clin={}){ const P=facts(o); const A=K.assess(cond,P,{clin,mcd:o.mcd||'',emh:o.emh??null});
  const ok=A.measured===want; if(!ok)fails++; console.log((ok?'PASS ':'FAIL ')+name+': measured='+A.measured+' status='+A.status+' (hPct '+P.hPct+', gvPct '+P.gvPct+', gv '+(P.gv&&P.gv.toFixed(2))+')');
  if(!ok) console.log(JSON.stringify(A.nodes,null,1).slice(0,3000)); }
const cri={sex:'F',dob:'2014-05-21',d2:'2026-09-29',h2:137.9,d1:'2026-03-17',h1:134,ba:11};
t('CRI workbook example','cri',cri,false);
t('CRI same child, slower growth','cri',{...cri,h1:136.2},true);
const boy={sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:124,d1:'2025-11-03',h1:120.5,ba:8.5};
t('SSSG 11.9 months data (not older child) fails interval','sssg',boy,false);
t('SSSG 12 months data','sssg',{...boy,d1:'2025-10-30'},true);
t('SSSG MCD with EMH 162 fails','sssg',{...boy,d1:'2025-10-30',mcd:'yes',emh:162},false);
t('SSSG MCD with EMH 158 passes','sssg',{...boy,d1:'2025-10-30',mcd:'yes',emh:158},true);
t('BGHD height <=1st, no earlier data','bghd',{sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:124,ba:8.5},true);
t('BGHD height 10th, GV fast fails','bghd',{sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:136,d1:'2025-10-30',h1:129,ba:10.5},false);
t('BGHD height 10th, GV slow passes','bghd',{sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:136,d1:'2025-10-30',h1:132.5,ba:10.5},true);
t('ICL height 50th with slow GV passes (no upper limit)','icl',{sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:142,d1:'2025-10-30',h1:139,ba:10.5},true);
t('SSSG toddler 2.2y, GV 7, no bone age','sssg',{sex:'F',dob:'2024-08-01',d2:'2026-10-15',h2:78,d1:'2025-10-10',h1:71},true);
t('TS 145cm BA 12','ts',{sex:'F',dob:'2014-01-01',d2:'2026-11-01',h2:145,d1:'2026-04-20',h1:143,ba:12},true);
t('TS 156cm fails','ts',{sex:'F',dob:'2014-01-01',d2:'2026-11-01',h2:156,d1:'2026-04-20',h1:154,ba:12},false);
t('Hyp obesity GV preserved','hyp',{sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:140,d1:'2025-10-30',h1:133,ba:10.5},true);
t('PWS 250% IBW fails','pws',{sex:'F',dob:'2018-01-01',d2:'2026-11-01',h2:120,d1:'2026-04-20',h1:117,wt:58},false);
t('PWS 120% IBW passes','pws',{sex:'F',dob:'2018-01-01',d2:'2026-11-01',h2:120,d1:'2026-04-20',h1:117,wt:27},true);
t('Stale data (>3 months) fails','bghd',{sex:'M',dob:'2016-01-10',d2:'2026-06-01',h2:122,ba:8.5},false);
t('Neonate 6 months','neo',{sex:'M',dob:'2026-05-01',d2:'2026-11-01',h2:66},true);
// Bone age adjustment and X-ray recency
t('BA 12.9 on X-ray 8 months before, adjusts to 13.57: exceeds TS limit','ts',{sex:'F',dob:'2013-06-01',d2:'2026-11-01',h2:145,d1:'2026-04-20',h1:143,ba:12.9,baDate:'2026-03-05',adjust:true},false);
t('BA 13.4 on X-ray 8 months before, unadjusted (PBS method): within TS limit','ts',{sex:'F',dob:'2013-06-01',d2:'2026-11-01',h2:145,d1:'2026-04-20',h1:143,ba:13.4,baDate:'2026-03-05'},true);
t('BA 12.0 on X-ray 8 months before: within TS limit','ts',{sex:'F',dob:'2013-06-01',d2:'2026-11-01',h2:145,d1:'2026-04-20',h1:143,ba:12.0,baDate:'2026-03-05'},true);
t('X-ray 13 months before application fails','bghd',{sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:124,ba:8.5,baDate:'2025-11-01'},false);
t('X-ray exactly 12 calendar months before application passes','bghd',{sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:124,ba:8.5,baDate:'2025-12-02'},true);
t('X-ray one day over 12 months fails','bghd',{sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:124,ba:8.5,baDate:'2025-12-01'},false);
// Gap boundaries: plug reported values back in
function gaps(n){ return n.op? n.kids.flatMap(gaps) : (n.gap?[[n.label,n.gap]]:[]); }
function show(name,cond,o){ const P=facts(o); const A=K.assess(cond,P,{clin:{},mcd:o.mcd||'',emh:o.emh??null}); console.log('GAPS '+name); A.nodes.flatMap(gaps).forEach(g=>console.log('   ',g[0],'=>',g[1])); return P; }
const pH=(P,h)=>Math.round(E.sds('HGH',P.sex,P.ageM,h).probability*10000)/100;
const pG=(P,g)=>Math.round(E.gvpba(P.sex,P.ba,g,'literal').probability*10000)/100;
let P1=show('CRI workbook','cri',cri);
// expected boundary values from the gap text
let A1=K.assess('cri',P1,{clin:{}}); let txt=A1.nodes.flatMap(gaps).map(g=>g[1]).join(' ');
const hb=parseFloat(txt.match(/Height of ([0-9.]+) cm or less/)[1]); const gb=parseFloat(txt.match(/GV of ([0-9.]+) cm\/y or less/)[1]);
const chk=(n,c)=>{ if(!c) fails++; console.log((c?'PASS ':'FAIL ')+n); };
chk(`height ${hb} gives pct ${pH(P1,hb)} <=1 and ${(hb+0.1).toFixed(1)} gives ${pH(P1,hb+0.1)} >1`, pH(P1,hb)<=1 && pH(P1,hb+0.1)>1);
chk(`GV ${gb} gives pct ${pG(P1,gb)} <=25 and ${(gb+0.01).toFixed(2)} gives ${pG(P1,gb+0.01)} >25`, pG(P1,gb)<=25 && pG(P1,gb+0.01)>25);
show('SSSG 11.9 months','sssg',boy);
show('BGHD fast GV','bghd',{sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:136,d1:'2025-10-30',h1:129,ba:10.5});
show('SSSG height 3rd percentile','sssg',{...boy,d1:'2025-10-30',h2:128});
show('Hyp slow GV','hyp',{sex:'M',dob:'2016-01-10',d2:'2026-11-01',h2:140,d1:'2025-10-30',h1:138,ba:10.5});
show('TS too tall, stale','ts',{sex:'F',dob:'2014-01-01',d2:'2026-07-01',h2:156,d1:'2026-01-01',h1:153,ba:12});
show('PWS 250% IBW','pws',{sex:'F',dob:'2018-01-01',d2:'2026-11-01',h2:120,d1:'2026-04-20',h1:117,wt:58});
show('Toddler GV 9','sssg',{sex:'F',dob:'2024-08-01',d2:'2026-10-15',h2:78,d1:'2025-10-10',h1:69});
console.log(fails?fails+' FAILED':'ALL PASS');
