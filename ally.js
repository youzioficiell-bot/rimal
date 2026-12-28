module.exports=(db,load,put)=>{
  db.exec('CREATE TABLE IF NOT EXISTS allies(name TEXT PRIMARY KEY, data TEXT)');
  const q=db.prepare('SELECT data FROM allies WHERE name=?'), up=db.prepare('INSERT OR REPLACE INTO allies VALUES(?,?)'), rm=db.prepare('DELETE FROM allies WHERE name=?');
  const get=n=>{const r=n&&q.get(n); return r?JSON.parse(r.data):null;}, set=(n,a)=>up.run(n,JSON.stringify(a));
  function act(me,p,m){ const t=String(m.to||''), name=String(m.text||'').trim(), A=get(p.ally), role=A?.roles[me];
    if(m.type==='create'){ if(A) return 'غادر تحالفك أولاً'; if(!/^[\p{L}\p{N}_ ]{3,16}$/u.test(name)) return 'اسم التحالف 3 إلى 16 حرفاً'; if(name in {}) return 'الاسم محجوز'; if(get(name)) return 'الاسم محجوز'; p.ally=name; set(name,{roles:{[me]:'leader'}}); }
    else if(m.type==='accept'){ const B=get(t); if(A) return 'غادر تحالفك أولاً'; if(!p.inv.includes(t)||!B) return 'لا توجد دعوة'; if(Object.keys(B.roles).length>=30) return 'التحالف ممتلئ'; B.roles[me]='member'; set(t,B); p.ally=t; p.inv=[]; }
    else if(!A) return 'لست في تحالف';
    else if(m.type==='leave'){ delete A.roles[me]; const rest=Object.keys(A.roles); if(!rest.length) rm.run(p.ally); else { if(role==='leader') A.roles[rest[0]]='leader'; set(p.ally,A); } delete p.ally; }
    else if(m.type==='invite'){ if(role==='member') return 'للقائد والضباط فقط'; const o=t!==me&&load(t); if(!o) return 'لاعب غير موجود'; if(!o.inv.includes(p.ally)) o.inv=[p.ally,...o.inv].slice(0,10); put(t,o); }
    else if(role!=='leader') return 'للقائد فقط';
    else if(m.type==='promote'){ if(t===me||!Object.hasOwn(A.roles,t)) return 'عضو غير موجود'; A.roles[t]=A.roles[t]==='officer'?'member':'officer'; set(p.ally,A); }
    else if(m.type==='kick'){ if(t===me||!Object.hasOwn(A.roles,t)) return 'عضو غير موجود'; delete A.roles[t]; set(p.ally,A); const o=load(t); delete o.ally; put(t,o); }
    else if(m.type==='war'){ const B=get(t); if(!B||t===p.ally) return 'تحالف غير صالح'; if(A.war||B.war) return 'أحد التحالفين في حرب'; const end=Date.now()+864e5; A.war={vs:t,end,score:0}; B.war={vs:p.ally,end,score:0}; set(p.ally,A); set(t,B); }
    return ''; }
  function score(n,vs,pts){ const A=get(n); if(A?.war?.vs===vs&&A.war.end>Date.now()){ A.war.score+=pts; set(n,A); } }
  function finish(){ for(const r of db.prepare('SELECT name FROM allies').all()){ const A=get(r.name), w=A.war; if(!w||w.end>Date.now()) continue;
    const o=get(w.vs), theirs=o?.war?.vs===r.name?o.war.score:o?.last||0;
      delete A.war; A.last=w.score; set(r.name,A); // تبقى النتيجة ليُحسم دور الخصم
      for(const n in A.roles){ const p=load(n); const won=w.score>theirs; if(won) p.medals+=10; p.mail=[`انتهت حرب ${w.vs}: ${won?'انتصرتم، +10 أوسمة':'لم تنتصروا'} (${Math.round(w.score)} مقابل ${Math.round(theirs)})`,...p.mail].slice(0,30); put(n,p); } } }
  return {get,act,score,finish};
};
