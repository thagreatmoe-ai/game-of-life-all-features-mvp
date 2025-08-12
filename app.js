
// ===== Storage =====
const storage={key:'gol_state_v5',get(){try{return JSON.parse(localStorage.getItem(this.key))||null}catch{return null}},set(v){localStorage.setItem(this.key,JSON.stringify(v))}};

// ===== Helpers =====
const defaultLevels=[
  {level:1, req:200},{level:2, req:300},{level:3, req:400},{level:4, req:500},{level:5, req:600},
  {level:6, req:800},{level:7, req:1000},{level:8, req:1200},{level:9, req:1400},{level:10, req:1600},
  {level:11, req:1900},{level:12, req:2200},{level:13, req:2500},{level:14, req:2800},{level:15, req:3100},
  {level:16, req:3500},{level:17, req:3900},{level:18, req:4300},{level:19, req:4700},{level:20, req:5100}
];
function cumulative(th){let s=0;return th.map(x=>(s+=x.req,{level:x.level,total:s}))}
function todayStr(){const d=new Date();return d.toISOString().slice(0,10)}
function weekOf(d){const date=new Date(d);const onejan=new Date(date.getFullYear(),0,1);return Math.ceil((((date-onejan)/86400000)+onejan.getDay()+1)/7)}
function monthKey(d){const dt=new Date(d);return `${dt.getFullYear()}-${('0'+(dt.getMonth()+1)).slice(-2)}`;}

// ===== State =====
const initial=()=>({user:{xp:0,level:1,tokens:0,dayStreak:0,weekStreak:0,monthStreak:0,lastDay:null,lastWeek:null,lastMonth:null,forgivenessUsedIn:null},
levels:defaultLevels,
skills:[
  {id:'studying',name:'Studying',perk:0.00,xp:0,level:1},
  {id:'working',name:'Working',perk:0.00,xp:0,level:1},
  {id:'fitness',name:'Fitness',perk:0.00,xp:0,level:1},
  {id:'selfcare',name:'Self-care',perk:0.00,xp:0,level:1},
  {id:'routine',name:'Routine',perk:0.00,xp:0,level:1}
],
titles:[{id:'stylish_hair',name:'Stylish Hair',boost:0.05,active:false},{id:'clean_space',name:'Clean Space',boost:0.10,active:false}],
tasks:[
  {id:'study',name:'Focused Study',skill:'studying',cadence:'daily',base:100,levels:true,mandatory:true,dayStreak:0,lastDone:null},
  {id:'work',name:'Deep Work',skill:'working',cadence:'daily',base:100,levels:true,mandatory:true,dayStreak:0,lastDone:null},
  {id:'haircut',name:'Weekly Haircut',skill:'selfcare',cadence:'weekly',base:50,levels:false,mandatory:false,dayStreak:0,lastDone:null}
],
rewards:[],
settings:{streakDay:5,streakWeek:10,streakMonth:20,resistHr:0.15,rDaily:0.2,rWeekly:0.5,rMonthly:1.0, autoFinalizeWeek:false, autoFinalizeMonth:false},
log:{days:[],weeks:[],months:[]}, meta:{lastAutoWeek:null,lastAutoMonth:null}});

let state=storage.get()||initial();

// ===== DOM helpers =====
const $=id=>document.getElementById(id);function setText(id,val){$(id).textContent=val}
function titleBoostSum(){return state.titles.filter(t=>t.active).reduce((a,t)=>a+t.boost,0)}
function skillById(id){return state.skills.find(s=>s.id===id)}
function levelsCum(){return cumulative(state.levels)}

// ===== Header =====
function refreshHeader(){
  const levels=levelsCum();let lvl=1,next=levels[0].total;
  for(let i=0;i<levels.length;i++){if(state.user.xp>=levels[i].total){lvl=levels[i].level;next=(levels[i+1]?.total||levels[i].total)}else{next=levels[i].total;break}}
  state.user.level=lvl;setText('charLevel',`Lvl ${lvl}`);setText('charXP',`${state.user.xp} / ${next} XP`);
  setText('tokens',`Tokens: ${state.user.tokens}`);setText('streaks',`Streaks: ${state.user.dayStreak}d / ${state.user.weekStreak}w / ${state.user.monthStreak}m`);
  $('todayDate').textContent=todayStr();
}
function save(){storage.set(state);refreshHeader();renderToday();renderTasks();renderSkills();renderTitles();renderRewards();renderInsights();loadSettingsUI();}

// ===== Tabs =====
document.querySelectorAll('.tab').forEach(tab=>{
  tab.addEventListener('click',()=>{
    document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));tab.classList.add('active');
    const target=tab.dataset.tab;document.querySelectorAll('section').forEach(s=>s.style.display='none');$(target).style.display='';
  });
});

// ===== Points =====
function computePoints(task,minutes,resistHours){
  const s=state.settings;let base=task.base;
  base+=s.streakDay+s.streakWeek+s.streakMonth;
  let mult=1+titleBoostSum();
  if(minutes&&minutes>120)mult*=2.0;
  if(resistHours&&resistHours>0)mult*=(1+s.resistHr*resistHours);
  return base*mult;
}
function applyXP(task,pts){const sk=skillById(task.skill);const total=Math.round(pts*(1+(sk?.perk||0)));state.user.xp+=total;if(sk){sk.xp=(sk.xp||0)+total}return total;}

// ===== Today =====
function renderToday(){
  const wrap=$('todayCards');wrap.innerHTML='';
  state.tasks.forEach(t=>{
    const c=document.createElement('div');c.className='card task';
    const last=t.lastDone?` • last: ${t.lastDone}`:'';
    // Task Quick URL for Shortcuts
    const quick=`${location.href.split('#')[0]}#quick?task=${encodeURIComponent(t.id)}&min=60`;
    c.innerHTML=`<div class="name">${t.name}</div>
      <div class="small">Skill: ${skillById(t.skill)?.name||''} • Cadence: ${t.cadence} • Base: ${t.base} • Streak: ${t.dayStreak}${last}</div>
      <div class="row">
        <label class="small">Done <input type="checkbox" class="done"/></label>
        <label class="small">Minutes <input type="number" class="mins input" placeholder="60"/></label>
        <label class="small">Resistance hrs <input type="number" class="rhrs input" placeholder="0"/></label>
        <span class="badge est">~0 XP</span>
      </div>
      <div class="small">Shortcut URL: <span class="link">${quick}</span> <button class="button copyBtn">Copy</button></div>`;
    const done=c.querySelector('.done');const mins=c.querySelector('.mins');const rhrs=c.querySelector('.rhrs');const est=c.querySelector('.est');
    function recalc(){const m=parseInt(mins.value||0,10);const r=parseFloat(rhrs.value||0);const p=computePoints(t,m,r);est.textContent=`~${Math.round(p)} XP`}
    mins.addEventListener('input',recalc);rhrs.addEventListener('input',recalc);done.addEventListener('change',recalc);
    c.querySelector('.copyBtn').addEventListener('click',()=>{navigator.clipboard?.writeText(quick); alert('Shortcut URL copied');});
    wrap.appendChild(c);
  });
}

// ===== Sessions with multiple chimes =====
let timer=null,remaining=0;
$('sessionLen').addEventListener('change',()=>{$('customSession').style.display=$('sessionLen').value==='custom'?'inline-block':'none'});
function playChime(kind='beep'){
  try{
    const ctx=new (window.AudioContext||window.webkitAudioContext)();
    const o=ctx.createOscillator();const g=ctx.createGain();o.connect(g);g.connect(ctx.destination);
    if(kind==='beep'){o.type='sine';o.frequency.value=880}
    else if(kind==='bell'){o.type='triangle';o.frequency.value=660}
    else {o.type='square';o.frequency.value=520}
    g.gain.setValueAtTime(0.001,ctx.currentTime);g.gain.exponentialRampToValueAtTime(0.2,ctx.currentTime+0.03);
    o.start();setTimeout(()=>{g.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+0.25);o.stop(ctx.currentTime+0.26)},250);
  }catch(e){}
}
$('startSessionBtn').addEventListener('click',()=>{
  if(timer){clearInterval(timer);timer=null}
  let mins=parseInt($('sessionLen').value,10);
  if(isNaN(mins)){mins=parseInt($('customSession').value||0,10);if(!mins||mins<=0)return alert('Enter custom minutes')}
  remaining=mins*60;$('sessionTimer').textContent=`${String(mins).padStart(2,'0')}:00`;
  timer=setInterval(()=>{
    remaining--;const m=String(Math.floor(remaining/60)).padStart(2,'0');const s=String(remaining%60).padStart(2,'0');$('sessionTimer').textContent=`${m}:${s}`;
    if(remaining<=0){clearInterval(timer);timer=null;$('sessionTimer').textContent='Done!';playChime($('chime').value);state.user.tokens+=1;save();}
  },1000);
});

// ===== Finalize Day =====
function finalizeDay(){
  const cards=Array.from($('todayCards').children);let dayXP=0,entries=[],anyDone=false,anyMandatoryMiss=false;
  cards.forEach((card,idx)=>{
    const t=state.tasks[idx];const done=card.querySelector('.done').checked;
    const mins=parseInt(card.querySelector('.mins').value||0,10);const rhrs=parseFloat(card.querySelector('.rhrs').value||0);
    if(done){anyDone=true;const pts=computePoints(t,mins,rhrs);const gained=applyXP(t,pts);dayXP+=gained;
      const y=new Date();y.setDate(y.getDate()-1);const yStr=y.toISOString().slice(0,10);
      if(!t.lastDone)t.dayStreak=1;else t.dayStreak=(t.lastDone===yStr)?t.dayStreak+1:1;t.lastDone=todayStr();
      entries.push({taskId:t.id,mins,rhrs,pts:gained});
    }else{ if(t.mandatory) anyMandatoryMiss=true; const y=new Date();y.setDate(y.getDate()-1);const yStr=y.toISOString().slice(0,10); if(t.lastDone!==yStr) t.dayStreak=0; }
  });
  if($('perfectDay').checked){dayXP=Math.round(dayXP*(1+state.settings.rDaily));state.user.tokens+=1}
  const protect=$('protectStreak').checked;const mk=monthKey(new Date());const canProtect=(!state.user.forgivenessUsedIn||state.user.forgivenessUsedIn!==mk);
  if(anyMandatoryMiss && !(protect && canProtect)){state.user.xp=Math.max(0,state.user.xp-50)}
  const today=todayStr();const week=weekOf(new Date());const month=monthKey(new Date());const success=anyDone||(protect&&canProtect);
  if(success){
    if(state.user.lastDay===null){state.user.dayStreak=1}else{const y=new Date();y.setDate(y.getDate()-1);const yStr=y.toISOString().slice(0,10);state.user.dayStreak=(state.user.lastDay===yStr)?state.user.dayStreak+1:1} state.user.lastDay=today;
    if(state.user.lastWeek===null){state.user.weekStreak=1}else{state.user.weekStreak=(state.user.lastWeek===week)?state.user.weekStreak:state.user.weekStreak+1} state.user.lastWeek=week;
    if(state.user.lastMonth===null){state.user.monthStreak=1}else{state.user.monthStreak=(state.user.lastMonth===month)?state.user.monthStreak:state.user.monthStreak+1} state.user.lastMonth=month;
  }else{state.user.dayStreak=0;state.user.lastDay=today}
  if(protect&&canProtect) state.user.forgivenessUsedIn=mk;
  state.log.days.push({date:today,entries,dayXP,perfect:$('perfectDay').checked,protected:protect&&canProtect});
  save();showRecap(dayXP,entries,success,protect&&canProtect);
}
$('finalizeDayBtn').addEventListener('click',finalizeDay);

// ===== Recap Modal =====
function showRecap(dayXP,entries,success,prot){
  const rec=$('recapBody');rec.innerHTML='';
  const head=document.createElement('div');head.className='row';
  head.innerHTML=`<span class="badge">XP Today: ${dayXP}</span><span class="badge">Tasks: ${entries.length}</span><span class="badge">Perfect: ${$('perfectDay').checked?'Yes':'No'}</span><span class="badge">Protected: ${prot?'Yes':'No'}</span>`;rec.appendChild(head);
  entries.forEach(e=>{const t=state.tasks.find(x=>x.id===e.taskId);const r=document.createElement('div');r.className='notice small';r.textContent=`${t?.name||'Task'} • ${e.mins||0}m • +${e.pts} XP`;rec.appendChild(r)});
  const tip=document.createElement('div');tip.className='small';tip.textContent=success?'👏 ممتاز!':'💡 فاتت مهام إلزامية. جرّب حماية السلسلة أو قسم المهام.';rec.appendChild(tip);
  $('recapModal').style.display='flex';
}
$('closeRecap').addEventListener('click',()=>$('recapModal').style.display='none');

// ===== Templates =====
const templates={student:[
  {name:'Study Session',skill:'studying',cadence:'daily',base:100,levels:true,mandatory:true,dayStreak:0,lastDone:null},
  {name:'Review Notes',skill:'studying',cadence:'daily',base:50,levels:false,mandatory:false,dayStreak:0,lastDone:null},
  {name:'Plan Tomorrow',skill:'routine',cadence:'daily',base:50,levels:false,mandatory:true,dayStreak:0,lastDone:null}
],business:[
  {name:'Deep Work',skill:'working',cadence:'daily',base:100,levels:true,mandatory:true,dayStreak:0,lastDone:null},
  {name:'Inbox Zero',skill:'working',cadence:'daily',base:30,levels:false,mandatory:false,dayStreak:0,lastDone:null},
  {name:'Expense Tracking',skill:'routine',cadence:'daily',base:10,levels:false,mandatory:false,dayStreak:0,lastDone:null}
],fitness:[
  {name:'Workout 20m',skill:'fitness',cadence:'daily',base:20,levels:false,mandatory:true,dayStreak:0,lastDone:null},
  {name:'Skincare',skill:'selfcare',cadence:'weekly',base:15,levels:false,mandatory:false,dayStreak:0,lastDone:null},
  {name:'Clean Room',skill:'routine',cadence:'weekly',base:20,levels:false,mandatory:false,dayStreak:0,lastDone:null}
]};
document.querySelectorAll('#templates .button').forEach(btn=>btn.addEventListener('click',()=>{
  const key=btn.dataset.tpl;const arr=templates[key]||[];arr.forEach(t=>state.tasks.push({id:'t_'+Date.now()+Math.random(),...t}));save();alert(`Added ${arr.length} tasks from ${key} template.`);
}));

// ===== Tasks =====
function renderTasks(){
  const wrap=$('taskList');wrap.innerHTML='';
  state.tasks.forEach((t,i)=>{
    const quick=`${location.href.split('#')[0]}#quick?task=${encodeURIComponent(t.id)}&min=60`;
    const card=document.createElement('div');card.className='card';
    card.innerHTML=`<div class="name">${t.name}</div>
      <div class="small">Skill: ${skillById(t.skill)?.name||''} • Cadence: ${t.cadence} • Base: ${t.base} • Levels: ${t.levels?'Yes':'No'} • Mandatory: ${t.mandatory?'Yes':'No'} • Streak: ${t.dayStreak}</div>
      <div class="small">Shortcut URL: <span class="link">${quick}</span> <button class="button copyBtn" data-i="${i}">Copy</button></div>
      <div class="row"><button class="button del" data-i="${i}">Delete</button></div>`;
    wrap.appendChild(card);
  });
  wrap.querySelectorAll('.del').forEach(b=>b.addEventListener('click',e=>{const i=parseInt(e.target.dataset.i,10);state.tasks.splice(i,1);save()}));
  wrap.querySelectorAll('.copyBtn').forEach(b=>b.addEventListener('click',e=>{
    const i=parseInt(e.target.dataset.i,10);const t=state.tasks[i];const quick=`${location.href.split('#')[0]}#quick?task=${encodeURIComponent(t.id)}&min=60`;
    navigator.clipboard?.writeText(quick); alert('Shortcut URL copied');
  }));
}
function populateSkillSelect(){const sel=$('tSkill');sel.innerHTML='';state.skills.forEach(s=>{const o=document.createElement('option');o.value=s.id;o.textContent=s.name;sel.appendChild(o)});}
$('addTaskBtn').addEventListener('click',()=>{
  const name=$('tName').value.trim();const skill=$('tSkill').value;const cadence=$('tCadence').value;
  const base=parseInt($('tBase').value||0,10);const levels=$('tLevels').checked;const mandatory=$('tMandatory').checked;
  if(!name||!base)return alert('Task name and base required');
  state.tasks.push({id:'t_'+Date.now(),name,skill,cadence,base,levels,mandatory,dayStreak:0,lastDone:null});
  $('tName').value='';$('tBase').value='';$('tLevels').checked=false;$('tMandatory').checked=false;save();
});

// CSV Import (name,skill,cadence,base,levels,mandatory)
$('importCsvBtn').addEventListener('click',()=>{
  const file=$('csvTasks').files[0]; if(!file) return alert('Choose a CSV first');
  const reader=new FileReader(); reader.onload=()=>{
    const lines=reader.result.split(/\\r?\\n/).filter(x=>x.trim().length);
    const header=lines.shift().split(',').map(h=>h.trim().toLowerCase());
    const idx={name:header.indexOf('name'),skill:header.indexOf('skill'),cadence:header.indexOf('cadence'),
      base:header.indexOf('base'),levels:header.indexOf('levels'),mandatory:header.indexOf('mandatory')};
    if(idx.name<0 || idx.base<0){alert('CSV must include at least name, base');return}
    lines.forEach(line=>{
      const parts=line.split(',');const get=i=> (i>=0?parts[i].trim():'');
      const name=get(idx.name); if(!name) return;
      const base=parseInt(get(idx.base)||'0',10); if(!base) return;
      const skill=get(idx.skill)||'routine'; const cadence=get(idx.cadence)||'daily';
      const levelsStr=(get(idx.levels)||'').toLowerCase(); const levels=(levelsStr==='true'||levelsStr==='yes'||levelsStr==='1');
      const mandStr=(get(idx.mandatory)||'').toLowerCase(); const mandatory=(mandStr==='true'||mandStr==='yes'||mandStr==='1');
      state.tasks.push({id:'t_'+Date.now()+Math.random(),name,skill,cadence,base,levels,mandatory,dayStreak:0,lastDone:null});
    });
    save(); alert('Tasks imported.');
  };
  reader.readAsText(file);
});

// ===== Skills =====
function renderSkills(){
  const wrap=$('skillList');wrap.innerHTML='';
  state.skills.forEach((s,i)=>{
    const c=document.createElement('div');c.className='card';
    c.innerHTML=`<div class="name">${s.name}</div><div class="small">Perk: ${s.perk} • Level: ${s.level||1} • XP: ${s.xp||0}</div>
    <div class="row"><button class="button delS" data-i="${i}">Delete</button></div>`;
    wrap.appendChild(c);
  });
  wrap.querySelectorAll('.delS').forEach(b=>b.addEventListener('click',e=>{const i=parseInt(e.target.dataset.i,10);state.skills.splice(i,1);save();populateSkillSelect()}));
}
$('addSkillBtn').addEventListener('click',()=>{
  const name=$('sName').value.trim();const perk=parseFloat($('sPerk').value||0);
  if(!name) return alert('Skill name required');
  const id=name.toLowerCase().replace(/\\s+/g,'_');state.skills.push({id,name,perk:isNaN(perk)?0:perk,xp:0,level:1});
  $('sName').value='';$('sPerk').value='';save();populateSkillSelect();
});

// ===== Titles =====
function renderTitles(){
  const wrap=$('titleList');wrap.innerHTML='';
  state.titles.forEach((t,i)=>{
    const c=document.createElement('div');c.className='card';
    c.innerHTML=`<div class="name">${t.name}</div><div class="small">Boost: ${t.boost}</div>
    <div class="row"><label class="small">Active <input type="checkbox" class="toggle" ${t.active?'checked':''}/></label><button class="button delT" data-i="${i}">Delete</button></div>`;
    wrap.appendChild(c); c.querySelector('.toggle').addEventListener('change',e=>{t.active=e.target.checked;save()});
  });
  wrap.querySelectorAll('.delT').forEach(b=>b.addEventListener('click',e=>{const i=parseInt(e.target.dataset.i,10);state.titles.splice(i,1);save()}));
}
$('addTitleBtn').addEventListener('click',()=>{
  const name=$('titleName').value.trim();const boost=parseFloat($('titleBoost').value||0);
  if(!name||isNaN(boost))return alert('Title and boost required');
  state.titles.push({id:'ttl_'+Date.now(),name,boost,active:false});$('titleName').value='';$('titleBoost').value='';save();
});

// ===== Rewards =====
function renderRewards(){
  const wrap=$('rewardList');wrap.innerHTML='';
  state.rewards.forEach((r,i)=>{
    const c=document.createElement('div');c.className='card';
    c.innerHTML=`<div class="name">${r.name}</div><div class="small">Cost: ${r.cost} tokens</div>
    <div class="row"><button class="button buy" data-i="${i}">Buy</button></div>`;wrap.appendChild(c);
  });
  wrap.querySelectorAll('.buy').forEach(b=>b.addEventListener('click',e=>{const i=parseInt(e.target.dataset.i,10);const r=state.rewards[i];
    if(state.user.tokens>=r.cost){state.user.tokens-=r.cost;save();alert('Purchased '+r.name)}else alert('Not enough tokens');
  }));
}
$('addRewardBtn').addEventListener('click',()=>{
  const name=$('rewardName').value.trim();const cost=parseInt($('rewardCost').value||0,10);
  if(!name||!cost)return alert('Reward and cost required');
  state.rewards.push({name,cost});$('rewardName').value='';$('rewardCost').value='';save();
});

// ===== Insights =====
function renderInsights(){
  const div=$('insightsContent');div.innerHTML='';
  const last7=state.log.days.slice(-7);const total=last7.reduce((a,d)=>a+(d.dayXP||0),0);const avg=Math.round(total/(last7.length||1));const best=Math.max(0,...last7.map(d=>d.dayXP||0));
  const k=document.createElement('div');k.className='row';k.innerHTML=`<span class="badge">7-day XP: ${total}</span><span class="badge">Avg/day: ${avg}</span><span class="badge">Best day: ${best}</span>`;div.appendChild(k);
  const top=[...state.skills].sort((a,b)=>(b.xp||0)-(a.xp||0))[0];const t=document.createElement('div');t.className='notice small';t.textContent=top?`Top skill: ${top.name} (${top.xp} XP)`:'Log something to see insights.';div.appendChild(t);
}

// ===== Weekly/Monthly Finalize (manual) =====
$('finalizeWeekBtn').addEventListener('click',()=>{
  const last7=state.log.days.slice(-7);const sum=last7.reduce((a,d)=>a+(d.dayXP||0),0);
  const bonus=Math.round(sum*state.settings.rWeekly);state.user.xp+=bonus;state.user.tokens+=1;
  state.log.weeks.push({week:weekOf(new Date()),bonus,from:last7[0]?.date,to:last7[last7.length-1]?.date});save();
  $('finalizeMsg').textContent=`Week finalized: +${bonus} XP, +1 token`;
});
$('finalizeMonthBtn').addEventListener('click',()=>{
  const last30=state.log.days.slice(-30);const sum=last30.reduce((a,d)=>a+(d.dayXP||0),0);
  const bonus=Math.round(sum*state.settings.rMonthly);state.user.xp+=bonus;state.user.tokens+=2;
  state.log.months.push({month:monthKey(new Date()),bonus});save();
  $('finalizeMsg').textContent=`Month finalized: +${bonus} XP, +2 tokens`;
});

// ===== Auto finalize on load (if toggled) =====
function autoFinalizeIfNeeded(){
  const now=new Date();
  if(state.settings.autoFinalizeWeek){
    const wk=weekOf(now);
    if(state.meta.lastAutoWeek!==wk){
      const last7=state.log.days.slice(-7);const sum=last7.reduce((a,d)=>a+(d.dayXP||0),0);
      const bonus=Math.round(sum*state.settings.rWeekly);state.user.xp+=bonus;state.user.tokens+=1;
      state.log.weeks.push({week:wk,bonus,auto:true});state.meta.lastAutoWeek=wk;
    }
  }
  if(state.settings.autoFinalizeMonth){
    const mk=monthKey(now);
    if(state.meta.lastAutoMonth!==mk){
      const last30=state.log.days.slice(-30);const sum=last30.reduce((a,d)=>a+(d.dayXP||0),0);
      const bonus=Math.round(sum*state.settings.rMonthly);state.user.xp+=bonus;state.user.tokens+=2;
      state.log.months.push({month:mk,bonus,auto:true});state.meta.lastAutoMonth=mk;
    }
  }
}

// ===== Backup =====
$('exportBtn').addEventListener('click',()=>{
  const data=JSON.stringify(state,null,2);const blob=new Blob([data],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='game_of_life_backup.json';a.click();
});
$('importFile').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{state=JSON.parse(r.result);storage.set(state);init();alert('Imported.')}catch{alert('Invalid JSON')}};r.readAsText(f);
});

// ===== Settings wiring =====
function loadSettingsUI(){
  $('streakDay').value=state.settings.streakDay;$('streakWeek').value=state.settings.streakWeek;$('streakMonth').value=state.settings.streakMonth;
  $('resistHr').value=state.settings.resistHr;$('rDaily').value=state.settings.rDaily;$('rWeekly').value=state.settings.rWeekly;$('rMonthly').value=state.settings.rMonthly;
  $('lvlJson').value=JSON.stringify(state.levels,null,2);
  $('autoFinalizeWeek').checked=!!state.settings.autoFinalizeWeek;
  $('autoFinalizeMonth').checked=!!state.settings.autoFinalizeMonth;
}
['streakDay','streakWeek','streakMonth','resistHr','rDaily','rWeekly','rMonthly'].forEach(id=>{
  $(id).addEventListener('input',()=>{const v=parseFloat($(id).value);const s=state.settings; if(id in s) s[id]=v; save();});
});
$('autoFinalizeWeek').addEventListener('change',e=>{state.settings.autoFinalizeWeek=e.target.checked;save();});
$('autoFinalizeMonth').addEventListener('change',e=>{state.settings.autoFinalizeMonth=e.target.checked;save();});
$('saveLevels').addEventListener('click',()=>{try{state.levels=JSON.parse($('lvlJson').value);save();alert('Levels saved')}catch{alert('Invalid JSON')}});

// ===== Quick URL handler =====
(function handleQuick(){
  const hash=location.hash||'';
  if(hash.startsWith('#quick')){
    const q=new URLSearchParams(hash.split('?')[1]||'');const taskId=q.get('task');const min=parseInt(q.get('min')||0,10);
    if(taskId&&min){const t=state.tasks.find(x=>x.id===taskId);if(t){const pts=computePoints(t,min,0);const gained=applyXP(t,pts);alert(`Quick logged ${t.name}: +${Math.round(gained)} XP`);save();}}
  }
})();

// ===== Init =====
function populateSkillSelect(){const sel=$('tSkill');sel.innerHTML='';state.skills.forEach(s=>{const o=document.createElement('option');o.value=s.id;o.textContent=s.name;sel.appendChild(o)});}
function init(){autoFinalizeIfNeeded();refreshHeader();populateSkillSelect();renderToday();renderTasks();renderSkills();renderTitles();renderRewards();renderInsights();loadSettingsUI();}
init();
