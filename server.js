const http=require('http'), fs=require('fs'), path=require('path'), crypto=require('crypto');
const {DatabaseSync}=require('node:sqlite'); const {Server}=require('socket.io'); const G=require('./game'), W=require('./war'), PWA=require('./pwa'), X=require('./extra');
const db=new DatabaseSync(process.env.DB_PATH||path.join(__dirname,'game.db'));
db.exec('CREATE TABLE IF NOT EXISTS players(name TEXT PRIMARY KEY, salt TEXT, hash TEXT, token TEXT, state TEXT)');
const get=db.prepare('SELECT * FROM players WHERE name=?');
const byToken=db.prepare('SELECT * FROM players WHERE token=?');
const add=db.prepare('INSERT INTO players VALUES(?,?,?,?,?)');
const save=db.prepare('UPDATE players SET state=? WHERE name=?');
const sha=t=>crypto.createHash('sha256').update(t).digest('hex');
const setToken=db.prepare('UPDATE players SET token=? WHERE name=?');
const server=http.createServer((q,r)=>{
  const u=q.url.split('?')[0];
  if(Object.hasOwn(PWA,u)){r.writeHead(200,{'content-type':PWA[u][0]});return r.end(PWA[u][1]);}
  if(u!=='/'){r.writeHead(404);return r.end();}
  r.writeHead(200,{'content-type':'text/html; charset=utf-8'}); fs.createReadStream(path.join(__dirname,'public/index.html')).pipe(r);
});
const io=new Server(server,{maxHttpBufferSize:2000});
const all=db.prepare("SELECT name,state FROM players");
const load=n=>{const r=get.get(n); return r&&W.tick(JSON.parse(r.state),Date.now());};
const put=(n,p)=>save.run(JSON.stringify(p),n);
db.exec('CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, sender TEXT, text TEXT, ally TEXT)');
const chat=db.prepare('SELECT sender "from",text,ally FROM chat ORDER BY id DESC LIMIT 200').all().reverse();
const keep=db.prepare('INSERT INTO chat(sender,text,ally) VALUES(?,?,?)');
const AL=require('./ally')(db,load,put);
function world(){ const list=all.all().map(r=>{const p=JSON.parse(r.state);return {name:r.name,power:W.power(p),ally:p.ally||'',pts:p.wk?.w===Math.floor((Date.now()/864e5+3)/7)?p.wk.pts:0,flag:p.flag||0};}).sort((a,b)=>b.power-a.power);
  const al=Object.create(null); for(const p of list) if(p.ally){al[p.ally]??={name:p.ally,n:0,pts:0};al[p.ally].n++;al[p.ally].pts+=p.pts;}
  return {list:list.slice(0,50),allies:Object.values(al).sort((a,b)=>b.pts-a.pts)}; }
function push(s,w){ const n=s.data.name,p=load(n); put(n,p); const A=AL.get(p.ally);
  s.emit('state',{roles:A?.roles||{},war:A?.war||null,...G.view(p,n,Date.now()),...W.view(p),...w||world(),chat:chat.filter(c=>!c.ally||c.ally===p.ally).slice(-30)}); }
const pushAll=()=>{AL.finish(); const w=world(); for(const s of io.sockets.sockets.values()) if(s.data.name) push(s,w);};
function act(me,m){ const p=load(me), now=Date.now(), text=String(m.text||'').trim().slice(0,200), to=String(m.to||''); let e='';
  if(m.type==='train') e=W.train(p,m.id,m.n,now);
  else if(m.type==='tech') e=W.tech(p,m.id);
  else if(m.type==='claim') e=W.claim(p,m.id);
  else if(m.type==='flag') p.flag=[0,1,2,3].includes(m.id)?m.id:0;
  else if(m.type==='chat'){ if(text) {chat.push({from:me,text,ally:m.private?p.ally||'':''}); if(!m.private||p.ally) keep.run(me,text,m.private?p.ally:'');} if(chat.length>200) chat.shift(); if(m.private&&!p.ally){chat.pop();e='لست في تحالف';} }
  else if(['create','accept','leave','invite','promote','kick','war'].includes(m.type)) e=AL.act(me,p,m);
  else if(['officer','assign','craft','equip','event','deco'].includes(m.type)) e=X.act(p,m);
  else if(m.type==='attack'||m.type==='mail'){ const q=to!==me&&load(to);
    if(!q) e='لاعب غير موجود';
    else if(m.type==='mail'){ if(text) q.mail=[`من ${me}: ${text}`,...q.mail].slice(0,30); }
    else if(p.ally&&p.ally===q.ally) e='لا تهاجم حليفك';
    else { const r=W.battle(p,q,now); if(typeof r==='string') e=r; else {
      const rep=`${me} هاجم ${to}: انتصر ${r.win?me:to}. خسائر المهاجم ${r.la}، المدافع ${r.ld}. الغنيمة ${r.loot.join(' / ')}`;
      p.mail=[rep,...p.mail].slice(0,30); q.mail=[rep,...q.mail].slice(0,30); AL.score(p.ally,q.ally,r.ld); AL.score(q.ally,p.ally,r.la); } }
    if(!e) put(to,q); }
  put(me,p); return e; }
io.on('connection',s=>{
  const on=(ev,fn)=>s.on(ev,v=>{ try{ fn(v); }catch(e){ console.error(e); s.emit('err','طلب غير صالح'); } });
  let last=0;
  const enter=name=>{ const token=crypto.randomBytes(24).toString('hex'); setToken.run(sha(token),name);
    s.data.name=name; s.emit('token',token); push(s); };
  on('auth',(m)=>{
    if(Date.now()-last<1000) return s.emit('err','انتظر لحظة'); last=Date.now();
    if(m&&typeof m.token==='string'){ const row=byToken.get(sha(m.token)); if(!row) return s.emit('logout');
      s.data.name=row.name; return push(s); }
    const name=String(m?.name||'').trim(), pass=String(m?.pass||'');
    if(!/^[\p{L}\p{N}_ ]{3,16}$/u.test(name)||pass.length<6||pass.length>64||name in {}) return s.emit('err','الاسم 3 إلى 16 حرفاً، وكلمة السر 6 على الأقل');
    const row=get.get(name), salt=row?row.salt:crypto.randomBytes(16).toString('hex');
    const hash=crypto.scryptSync(pass,salt,32).toString('hex');
    if(m.create){ if(row) return s.emit('err','الاسم محجوز'); add.run(name,salt,hash,'',JSON.stringify(G.fresh(Date.now()))); }
    else if(!row||row.hash!==hash) return s.emit('err','الاسم أو كلمة السر غير صحيحة');
    enter(name);
  });
  on('upgrade',id=>{ if(!s.data.name||typeof id!=='string') return;
    const row=get.get(s.data.name), p=load(row.name), e=G.upgrade(p,id,Date.now()); if(!e) X.bump(p,'build');
    save.run(JSON.stringify(p),row.name); if(e) s.emit('err',e);
    for(const o of io.sockets.sockets.values()) if(o.data.name===row.name) push(o); });
  let t=0;
  on('act',m=>{ if(!s.data.name||!m||typeof m!=='object'||Date.now()-t<300) return; t=Date.now();
    const e=act(s.data.name,m); if(e) s.emit('err',e); pushAll(); });
});
setInterval(pushAll,2000);
server.listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
