// كل الأرقام والحسابات هنا، والعميل لا يحسب شيئاً مؤثراً
const B = { // need = مستوى المقر المطلوب ، cost = [غذاء, نحاس, طاقة]
  hq:     {n:'دار القيادة',      need:1, cost:[200,200,80], t:30},
  farm:   {n:'بساتين النخيل',    need:1, cost:[50,80,20],   t:10, res:0, rate:30},
  mine:   {n:'منجم النحاس',      need:1, cost:[80,50,20],   t:12, res:1, rate:25},
  power:  {n:'مرايا الشمس',      need:1, cost:[60,90,0],    t:15, res:2, rate:15},
  store:  {n:'المخازن',          need:2, cost:[120,120,30], t:25},
  wall:   {n:'السور',            need:2, cost:[100,200,30], t:40},
  repair: {n:'ورشة الإصلاح',     need:3, cost:[200,250,80], t:60},
  factory:{n:'مصنع الآليات',     need:3, cost:[250,350,120],t:90},
  turret: {n:'أبراج الدفاع',     need:4, cost:[200,400,150],t:90},
  gear:   {n:'مصنع المعدات',     need:5, cost:[300,500,200],t:120},
  air:    {n:'مهبط الصقور',      need:6, cost:[500,700,300],t:180},
};
const MAX = 20, START = [600,600,200];
const fresh = now => ({lv:{hq:1,farm:1,mine:1,power:1}, res:[...START], at:now, job:null});
const lv = (p,id) => p.lv[id]||0;
const cap = p => Math.round(1500*1.5**(lv(p,'hq')-1) + 1200*lv(p,'store')**1.6);
const rates = p => { const r=[0,0,0]; for (const id in B) { const d=B[id], l=lv(p,id);
  if (d.res!==undefined && l) r[d.res]+=Math.round(d.rate*l*1.15**(l-1)*(1+.05*(p.t?.eco||0))); } return r; }; // لكل دقيقة
const cost = (id,to) => B[id].cost.map(c=>Math.round(c*1.6**(to-1)));
const secs = (id,to) => Math.round(B[id].t*1.55**(to-1));
function accrue(p,until){ const m=(until-p.at)/60000; if(m<=0) return; const c=cap(p);
  rates(p).forEach((r,i)=>{ if(p.res[i]<c) p.res[i]=Math.min(c,p.res[i]+r*m); }); p.at=until; }
function settle(p,now){ if(p.job && p.job.end<=now){ accrue(p,p.job.end); p.lv[p.job.id]=p.job.to; p.job=null; } accrue(p,now); return p; }
function blocked(p,id){ const to=lv(p,id)+1;
  if(to>MAX) return 'وصل إلى أقصى مستوى';
  if(lv(p,'hq')<B[id].need) return 'يُفتح عند دار القيادة مستوى '+B[id].need;
  if(id!=='hq' && to>lv(p,'hq')) return 'طوّر دار القيادة أولاً';
  return ''; }
function upgrade(p,id,now){ if(!Object.hasOwn(B,id)) return 'مبنى غير معروف'; settle(p,now);
  if(p.job) return 'البنّاؤون مشغولون'; const why=blocked(p,id); if(why) return why;
  const to=lv(p,id)+1, c=cost(id,to); if(c.some((v,i)=>p.res[i]<v)) return 'الموارد لا تكفي';
  c.forEach((v,i)=>p.res[i]-=v); p.job={id,to,start:now,end:now+secs(id,to)*1000}; return ''; }
function view(p,name,now){ return { name, now, res:p.res.map(Math.floor), cap:cap(p), rates:rates(p), job:p.job,
  b:Object.keys(B).map(id=>{const l=lv(p,id), to=Math.min(l+1,MAX);
    return {id,n:B[id].n,l,cost:cost(id,to),secs:secs(id,to),why:blocked(p,id)};}) }; }
module.exports={fresh,settle,upgrade,view,cap};
