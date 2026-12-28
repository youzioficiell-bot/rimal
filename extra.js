// ضباط، معدات، فعاليات، زينة
const OFF={saqr:['صقر الرمال (قتال)','c','هجوم البر +4% لكل مستوى'],najm:['نجمة الأفق (قتال)','c','هجوم الجو +6% لكل مستوى'],
 waha:['حكيمة الواحة (إسناد)','s','إصلاح الخسائر +3% لكل مستوى'],hares:['حارس السور (إسناد)','s','متانة الدفاع +5% لكل مستوى']};
const GEAR={w1:['سبطانة نحاسية','w',.05,1],w2:['سبطانة مسقية','w',.12,5],a1:['درع رملي','a',.05,1],a2:['درع مقسّى','a',.12,5]};
const EV=[['أسبوع الحصاد: ابدأ 5 ترقيات','build',5],['أسبوع المصانع: أنتج 60 آلية','train',60],['أسبوع المعارك: 5 هجمات','attack',5]];
const DECO=[['نافورة الواحة',3],['رايات القوافل',6],['تمثال الصقر',10],['فوانيس نحاسية',15]];
const ocost=l=>[200,250,120].map(c=>Math.round(c*1.6**l)), gcost=id=>[150,300,150].map(c=>c*(GEAR[id][3]>1?4:1));
function init(p){ p.off??={}; p.act??={}; p.gear??={}; p.eq??={}; p.medals??=0; p.deco??=[]; p.inv??=[]; }
const bump=(p,k,n=1)=>{p.d[k]=(p.d[k]||0)+n; p.wk[k]=(p.wk[k]||0)+n;};
const ol=(p,id)=>p.act[OFF[id][1]]===id?p.off[id]||0:0, gv=(p,s)=>GEAR[p.eq[s]]?.[2]||0;
const mods={atk:(p,air)=>(air?.06*ol(p,'najm'):.04*ol(p,'saqr'))+gv(p,'w'), hp:(p,home)=>gv(p,'a')+(home?.05*ol(p,'hares'):0), repair:p=>.03*ol(p,'waha')};
const pay=(p,c)=>!c.some((v,i)=>p.res[i]<v)&&(c.forEach((v,i)=>p.res[i]-=v),true);
function act(p,m){ const id=String(m.id), has=o=>Object.hasOwn(o,id);
  if(m.type==='officer'&&has(OFF)){ const l=p.off[id]||0; if(l>=10) return 'أقصى مستوى'; if(!pay(p,ocost(l))) return 'الموارد لا تكفي'; p.off[id]=l+1; p.act[OFF[id][1]]??=id; }
  else if(m.type==='assign'&&has(OFF)){ if(!p.off[id]) return 'درّب الضابط أولاً'; p.act[OFF[id][1]]=id; }
  else if(m.type==='craft'&&has(GEAR)){ if((p.lv.gear||0)<GEAR[id][3]) return 'تحتاج مصنع المعدات مستوى '+GEAR[id][3]; if(!pay(p,gcost(id))) return 'الموارد لا تكفي'; p.gear[id]=(p.gear[id]||0)+1; }
  else if(m.type==='equip'&&has(GEAR)){ if(!p.gear[id]) return 'اصنع القطعة أولاً'; p.eq[GEAR[id][1]]=id; }
  else if(m.type==='event'){ const [,k,g]=EV[p.wk.w%3]; if(p.wk.got||(p.wk[k]||0)<g) return 'غير متاحة'; p.wk.got=1; p.medals+=5; }
  else if(m.type==='deco'&&Number.isInteger(m.id)&&DECO[m.id]){ if(p.deco.includes(m.id)) return ''; if(p.medals<DECO[m.id][1]) return 'الأوسمة لا تكفي'; p.medals-=DECO[m.id][1]; p.deco.push(m.id); }
  else return 'طلب غير صالح';
  return ''; }
function view(p){ const [n,k,g]=EV[p.wk.w%3]; return {medals:p.medals,deco:p.deco,inv:p.inv,
  off:Object.entries(OFF).map(([id,o])=>({id,n:o[0],d:o[2],l:p.off[id]||0,on:p.act[o[1]]===id,cost:ocost(p.off[id]||0)})),
  gear:Object.entries(GEAR).map(([id,o])=>({id,n:o[0],b:Math.round(o[2]*100),c:p.gear[id]||0,on:p.eq[o[1]]===id,cost:gcost(id),slot:o[1]})),
  event:{n,v:Math.min(g,p.wk[k]||0),g,got:!!p.wk.got},shop:DECO}; }
module.exports={init,bump,mods,act,view};
