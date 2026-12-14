// Journey journal data, shared by the home page and journal.html.
// Each folder inside journal/ of your site's GitHub repo is one journal (for example journal/2027-gen-ai).
// Its journal.json gives: title, emoji, status (planned, active or finished), started, ended, goal (the end goal) and achieved.
// Each week is a .md file in that folder. goal_hit: yes / no builds the fire streak.
// Folders whose name starts with _ are skipped (templates).
window.Journal=(()=>{
  const REPO='thebedigupta/thebedigupta.github.io';   // your site's repository
  const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const front=txt=>{const m=txt.match(/^---\s*\n([\s\S]*?)\n---/);const o={};if(m) m[1].split('\n').forEach(l=>{const i=l.indexOf(':');if(i>0) o[l.slice(0,i).trim()]=l.slice(i+1).trim().replace(/^["']|["']$/g,'');});if(o.week) o.week=+o.week;
    // Weekly tasks: lines like "- [ ] Write tests for the login route" (not done) or "- [x] ..." (done), below the --- block
    o.tasks=[];txt.replace(/^---[\s\S]*?\n---/,'').split('\n').forEach(l=>{const t=l.match(/^\s*[-*]\s*\[( |x|X)\]\s*(.+)$/);if(t) o.tasks.push({done:t[1]!==' ',text:t[2].trim()});});
    return o;};
  const day=s=>{const d=new Date(s+'T00:00:00');return isNaN(d)?null:d;};
  const fmt=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short'});
  const fmtY=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  const DAY=864e5;
  // The start date of a week, counted from the journal's start date (one week = 7 days)
  const weekStart=(j,n)=>{const st=day(j.started);return st?new Date(st.getTime()+(n-1)*7*DAY):null;};
  // Which week of a journal is "now"
  const nowWeek=j=>{const st=day(j.started);if(!st) return null;const today=j.demoToday?day(j.demoToday):new Date();
    const n=Math.floor((today-st)/DAY/7)+1;if(n<1) return {before:true,start:st};
    const a=weekStart(j,n), b=new Date(a.getTime()+6*DAY);return {n,a,b};};
  const sorted=j=>j.weeks.slice().sort((a,b)=>b.week-a.week);
  const state=j=>{const w=j.weeks, nw=nowWeek(j);
    if(j.status==='finished') return {label:`✅ Finished · ${w.length} week${w.length===1?'':'s'}`,cls:'done'};
    if(j.status==='planned'||(nw&&nw.before)) return {label:`🗓️ Starts ${nw&&nw.start?fmtY(nw.start):'soon'}`,cls:'plan'};
    return {label:nw?`🔵 Now on week ${nw.n} · ${fmt(nw.a)} – ${fmt(nw.b)}`:`🔵 In progress · ${w.length} weeks`,cls:'live',nw};};
  // Fire streak: weeks in a row, counting back from the newest week, where the week file says goal_hit: yes.
  // A week with goal_hit: no, or a week with no file at all, ends the streak.
  const hit=w=>!/^(no|false|missed)$/i.test(String(w.goal_hit||'yes').trim());
  const streakOf=j=>{const w=sorted(j), nw=state(j).nw;if(!w.length) return {n:0};
    if(nw&&w[0].week<nw.n-1) return {n:0,paused:true};
    let n=0;for(let i=0;i<w.length;i++){if(i&&w[i-1].week-w[i].week!==1) break;if(!hit(w[i])) break;n++;}
    return {n,paused:n===0};};
  const fire=n=>n<=0?'':(n<=5?'🔥'.repeat(n):'🔥🔥🔥🔥🔥 +'+(n-5));
  // Task progress for one week: {done, total}
  const progress=w=>{const t=w.tasks||[];return {done:t.filter(x=>x.done).length,total:t.length};};
  const taskList=w=>{const t=w.tasks||[];if(!t.length) return '';const p=progress(w);
    return `<div class="jtasks"><div class="jtaskhead mono"><span>📋 This week's tasks</span><span class="${p.done===p.total?'jok':''}">${p.done}/${p.total} done</span></div>
      <span class="jbar" aria-hidden="true"><i style="width:${Math.round(100*p.done/p.total)}%"></i></span>
      <ul>${t.map(x=>`<li class="${x.done?'done':''}"><span aria-hidden="true">${x.done?'✅':'⬜'}</span> ${esc(x.text)}<span class="sr">${x.done?' (done)':' (not done yet)'}</span></li>`).join('')}</ul>
      ${p.done===p.total?'<p class="jallok">🎉 Bedi completed this week&rsquo;s tasks.</p>':''}</div>`;};
  const PAUSE="💛 It's completely fine to pause. Life happens. Let's keep moving.";
  const streakLine=j=>{if(j.status==='planned'||!j.weeks.length) return '';const k=streakOf(j);
    if(k.n>0) return `<span class="jfire" title="${k.n} weeks in a row with the goal hit">${fire(k.n)} <span class="mono">${k.n}-week streak${j.status==='finished'?' to finish':''}</span></span>`;
    return j.status==='finished'?'':`<span class="jpause">${PAUSE}</span>`;};
  const rank={active:0,planned:1,finished:2};
  const order=js=>js.sort((a,b)=>(rank[a.status]??0)-(rank[b.status]??0)||String(b.started||b.id).localeCompare(String(a.started||a.id)));
  // load(cb): reads your journals from GitHub and calls cb with them (an empty list if there are none yet).
  const load=cb=>{
    const get=u=>fetch(u).then(r=>r.ok?r:Promise.reject());
    get('https://api.github.com/repos/'+REPO+'/contents/journal').then(r=>r.json()).then(items=>Promise.all(items.filter(i=>i.type==='dir'&&!i.name.startsWith('_')).map(dir=>
      get(dir.url).then(r=>r.json()).then(files=>{
        const meta=files.find(f=>f.name==='journal.json');
        const mds=files.filter(f=>f.name.endsWith('.md')&&!f.name.startsWith('_'));
        return Promise.all([meta?get(meta.download_url).then(r=>r.json()).catch(()=>({})):{},...mds.map(f=>get(f.download_url).then(r=>r.text()).then(front))])
          .then(([m,...weeks])=>({id:dir.name,title:m.title||dir.name,emoji:m.emoji,status:m.status||'active',started:m.started,ended:m.ended,goal:m.goal,achieved:m.achieved,weeks:weeks.filter(w=>w.week)}));
      }))))
      .then(js=>{cb(order(js.filter(j=>j.weeks.length||j.status==='planned')),false);})
      .catch(()=>cb([],false));};
  return {load,esc,state,streakOf,streakLine,hit,sorted,weekStart,fmt,fmtY,PAUSE,progress,taskList};
})();
