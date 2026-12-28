const G=require('./game'), X=require('./extra');
// كل نوع يغلب التالي له في القائمة ويخسر أمام السابق
const TYPES=[['دبابة','factory'],['راجمة','factory'],['طائرة','air'],['مدمرة','factory'],['مدفعية','factory']];
const U=TYPES.flatMap(([n,b],k)=>[1,2].map(t=>({id:k*2+t-1,k,b,n:n+(t>1?' ثقيلة':' خفيفة'),need:t>1?5:1,pow:t>1?16:10,cost:[20,40,15].map(c=>c*(t>1?2:1))})));
const T={eco:['بحث الاقتصاد','hq'],def:['بحث الدفاع','wall'],land:['بحث البر','factory'],sky:['بحث الجو','air']};
const day=n=>Math.floor(n/864e5), week=n=>Math.floor((n/864e5+3)/7);
function tick(p,now){ p.u??={}; p.t??={}; p.mail??=[]; X.init(p);
  if(p.d?.day!==day(now)) p.d={day:day(now),attack:0,train:0,build:0,got:{}};
  if(p.wk?.w!==week(now)) p.wk={w:week(now),pts:0};
  if(p.train&&p.train.end<=now){p.u[p.train.id]=(p.u[p.train.id]||0)+p.train.n;p.train=null;}
  return G.settle(p,now); }
const pay=(p,c)=>{ if(c.some((v,i)=>p.res[i]<v)) return false; c.forEach((v,i)=>p.res[i]-=v); return true; };
function train(p,id,n,now){ const u=U[id]; if(!u||!Number.isInteger(n)||n<1||n>50) return 'طلب غير صالح';
  if((p.lv[u.b]||0)<u.need) return u.b==='air'?'تحتاج مهبط الصقور بالمستوى المطلوب':'تحتاج مصنع الآليات بالمستوى المطلوب';
  if(p.train) return 'خط الإنتاج مشغول'; if(!pay(p,u.cost.map(c=>c*n))) return 'الموارد لا تكفي';
  p.train={id,n,end:now+n*3000}; X.bump(p,'train',n); return ''; }
const tcost=l=>[150,200,100].map(c=>Math.round(c*1.7**l));
function tech(p,id){ if(!Object.hasOwn(T,id)) return 'غير معروف'; const l=p.t[id]||0;
  if(l>=10) return 'أقصى مستوى'; if((p.lv[T[id][1]]||0)<=Math.floor(l/2)) return 'طوّر المبنى المرتبط أولاً';
  if(!pay(p,tcost(l))) return 'الموارد لا تكفي'; p.t[id]=l+1; return ''; }
const power=p=>Object.entries(p.u||{}).reduce((s,[i,n])=>s+U[i].pow*n,0);
function side(p,home){ const t=k=>p.t[k]||0;
  return {u:{...p.u}, atk:id=>U[id].pow*(1+X.mods.atk(p,U[id].b==='air')+.03*t(U[id].b==='air'?'sky':'land')),
    hp:id=>U[id].pow*5*(1+X.mods.hp(p,home)+(home?.03*t('def')+.02*(p.lv.wall||0)+.02*(p.lv.turret||0):0))}; }
function hit(a,b){ const loss={}, total=Object.values(b.u).reduce((s,n)=>s+n,0); if(!total) return loss;
  for(const [i,n] of Object.entries(a.u)) for(const [j,m] of Object.entries(b.u)){
    const d=(U[i].k-U[j].k+5)%5, x=d===4?1.5:d===1?.7:1;
    loss[j]=(loss[j]||0)+a.atk(i)*n*x*(m/total)/b.hp(j); }
  return loss; }
function battle(a,d,now){ if(!power(a)) return 'ليس لديك جيش'; if(d.shield>now) return 'قاعدته محمية بدرع';
  const A=side(a),D=side(d,true), alive=s=>Object.values(s.u).some(n=>n>0);
  for(let r=0;r<8&&alive(A)&&alive(D);r++){ const x=hit(A,D),y=hit(D,A);
    for(const [s,l] of [[D,x],[A,y]]) for(const j in l) s.u[j]=Math.max(0,s.u[j]-l[j]*.6); }
  const end=(p,s)=>{ let lost=0; const back=Math.min(.6,.2+.03*(p.lv.repair||0)+X.mods.repair(p));
    for(const j in p.u){ const dead=p.u[j]-Math.ceil(s.u[j]); lost+=dead*U[j].pow; p.u[j]-=dead-Math.floor(dead*back); } return lost; };
  const left=s=>Object.entries(s.u).reduce((t,[i,n])=>t+U[i].pow*n,0)/(power(s===A?a:d)||1);
  const win=left(A)>left(D), la=end(a,A), ld=end(d,D); delete a.shield;
  const loot=win?d.res.map(v=>Math.floor(v*.2)):[0,0,0];
  loot.forEach((v,i)=>{d.res[i]-=v; a.res[i]+=v;});
  d.shield=now+4*36e5; X.bump(a,'attack'); a.wk.pts+=ld; d.wk.pts+=la; return {win,la,ld,loot}; }
const MIS={attack:['هاجم لاعباً',1],train:['أنتج 10 آليات',10],build:['ابدأ ترقية مبنى',1]};
function claim(p,id){ const m=Object.hasOwn(MIS,id)&&MIS[id]; if(!m||p.d.got[id]||p.d[id]<m[1]) return 'غير متاحة';
  p.d.got[id]=1; p.medals++; p.res=p.res.map(v=>v+200); return ''; }
const view=p=>({...X.view(p),u:p.u,train:p.train,power:power(p),mail:p.mail,ally:p.ally||'',flag:p.flag||0,
  units:U.map(u=>({id:u.id,n:u.n,cost:u.cost})),
  tech:Object.entries(T).map(([id,[n]])=>({id,n,l:p.t[id]||0,cost:tcost(p.t[id]||0)})),
  mis:Object.entries(MIS).map(([id,[n,g]])=>({id,n,g,v:Math.min(g,p.d[id]),got:!!p.d.got[id]}))});
module.exports={tick,train,tech,battle,claim,view,power};
