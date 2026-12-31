function planData(){
  ensurePlanner();
  return data.planner.weeklyPlan;
}
let dayOffset=0;
function plannedDay(){
  const d=new Date();d.setDate(d.getDate()+dayOffset);return d;
}
function dailyTasks(){
  const plan=planData(),key=localDayKey(plannedDay());
  plan.days??={};
  return plan.days[key]??=[];
}
function dashboard(){
  renderMiniWeek();
  const plan=planData(), goal=Number(plan.goal)||120;
  const percent=Math.min(100,Math.floor(sumSessions(isToday)/60000/goal*100));
  byId('target').textContent=duration(goal*60000);
  byId('ring').style.setProperty('--progress',percent+'%');
  byId('percent').textContent=percent+'٪';
  const day=plannedDay();
  const previous=plan[day.getDay()]||'';
  byId('legacy').hidden=!previous;
  byId('dayPlan').value=previous;
  byId('planDate').textContent=(dayOffset===0?'اليوم':dayOffset===1?'غداً':WEEKDAY_NAMES[day.getDay()])+' · '+day.toLocaleDateString('ar-IQ',{day:'numeric',month:'long'});
  byId('prevDate').disabled=dayOffset<=-6;
  byId('nextDate').disabled=dayOffset>=6;
  const tasks=dailyTasks();
  reviewCount();
  byId('taskCount').textContent=tasks.length?tasks.filter(t=>t.done).length+' من '+tasks.length:'';
  byId('tasks').innerHTML=tasks.map((t,i)=>`<div><label><input type="checkbox" data-index="${i}" ${t.done?'checked':''}><span>${escapeHtml(t.text)}</span></label>${!t.done&&!dayOffset?'<button class="playTask" data-work="'+i+'" title="ابدأ جلسة لهذه المهمة" aria-label="ابدأ جلسة لهذه المهمة">▶</button>':''}<button aria-label="حذف المهمة" data-drop="${i}">×</button></div>`).join('')||'<p class="muted">اكتب أول مهمة، ثم اضغط ▶ لبدء جلسة لها.</p>';
  const pick=byId('pick');
  pick.replaceChildren(new Option('اختر المادة',''),...data.subjects.map(s=>new Option(s.name,s.id)));
  pick.add(new Option('＋ إضافة مادة','new'));
  pick.value=data.selectedSubjectId||'';
  taskOptions();
  timerControls();
}
function timerControls(){
  byId('pick').disabled=!!(data.running||data.elapsed||data.breakRunning);
  byId('sessionTask').disabled=byId('pick').disabled;
  byId('studyModeTitle').hidden=byId('pick').disabled;
}
byId('studyTypeInput').onchange=e=>{
  byId('customType').hidden=e.target.value!=='__other';
  if(!byId('customType').hidden)byId('customType').focus();
};
byId('prevDate').onclick=()=>{dayOffset--;dashboard()};
byId('nextDate').onclick=()=>{dayOffset++;dashboard()};
byId('planDate').onclick=()=>{dayOffset=0;dashboard()};
function saveDashboard(){persistPlanner();dashboard()}
byId('taskForm').onsubmit=e=>{
  e.preventDefault();
  const text=byId('taskText').value.trim();
  if(!text)return;
  dailyTasks().push({id:crypto.randomUUID(),text,done:false});e.target.reset();saveDashboard();
};
byId('tasks').onchange=e=>{dailyTasks()[e.target.dataset.index].done=e.target.checked;saveDashboard()};
byId('tasks').onclick=e=>{
  if(e.target.dataset.work!==undefined)return focusTask(Number(e.target.dataset.work));
  if(e.target.dataset.drop!==undefined){dailyTasks().splice(Number(e.target.dataset.drop),1);saveDashboard()}
};
byId('changeGoal').onclick=()=>{
  byId('goalMinutes').value=planData().goal||120;byId('goalDialog').showModal();
};
byId('cancelGoal').onclick=()=>byId('goalDialog').close();
byId('goalForm').onsubmit=e=>{
  e.preventDefault();planData().goal=byId('goalMinutes').valueAsNumber;
  byId('goalDialog').close();saveDashboard();
};
byId('openPlan').onclick=()=>{
  byId('plan').open=true;byId('plan').scrollIntoView({block:'start'});
};
byId('pick').onchange=e=>{if(e.target.value==='new'){e.target.value=data.selectedSubjectId||'';byId('quickSubject').showModal();return}data.selectedSubjectId=e.target.value||null;saveLocal();syncTimer();renderStats()};
const timerCard=document.querySelector('.timer-card');
function focusMode(active){
  timerCard.classList.toggle('immersive',active);
  byId('focus').textContent=active?'خروج':'ملء الشاشة';
}
byId('focus').onclick=async()=>{
  if(document.fullscreenElement)return document.exitFullscreen();
  if(timerCard.classList.contains('immersive'))return focusMode(false);
  focusMode(true);
  try{await timerCard.requestFullscreen()}catch{}
};
document.addEventListener('fullscreenchange',()=>focusMode(!!document.fullscreenElement));
document.addEventListener('keydown',e=>{if(e.key==='Escape')focusMode(false)});
function openPane(id){
  document.querySelectorAll('.pane').forEach(el=>el.hidden=el.id!==id);
  document.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===id)));
  if(id==='leaders')renderLeaders();
  if(id==='challenge')weeklyChallenge();
}
async function weeklyChallenge(){
  const host=byId('contest');
  let rows=[{display_name:data.name,total_ms:sumSessions(inThisWeek)}];
  if(currentUser){
    host.textContent='جارٍ تحميل التقدم…';
    const res=await sbClient.rpc('friend_totals',{p_period:'week',p_zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});
    if(res.error){host.textContent='تعذر تحميل التقدم';return}
    rows=res.data;
  }
  host.innerHTML=rows.map(r=>`<p>${escapeHtml(r.display_name||'طالب')} · ${duration(Number(r.total_ms))}</p><progress value="${Number(r.total_ms)}" max="18000000"></progress>`).join('');
}
byId('bell').onclick=()=>openPane('requests');
document.querySelectorAll('[data-pane]').forEach(b=>b.onclick=()=>openPane(b.dataset.pane));
openPane('people');
byId('studyTogether').onclick=()=>{
  showPage('friendsPage');openPane('people');
  document.querySelector('[data-friend-filter="studying"]').click();
};

// Each participant opts in. Only the mode and start timestamp travel in the URL.
let meetingTick;
function scheduleStudy(at,mode){
  clearInterval(meetingTick);
  const link=new URL(location.pathname,location.origin);
  link.searchParams.set('meet',at);
  link.searchParams.set('mode',mode);
  byId('pairLink').value=link.href;
  byId('pair').open=true;
  byId('meeting').hidden=false;
  byId('invite').hidden=true;
  const join=byId('join');
  join.disabled=false;
  let subject=null;
  join.onclick=()=>{
    if(!data.selectedSubjectId)return showToast('اختر مادة أولاً');
    if(data.running||data.breakRunning||data.elapsed)return showToast('أنهِ الجلسة الحالية أولاً');
    selectStudyMode(mode);
    subject=data.selectedSubjectId;
    join.disabled=true;
  };
  function reset(message){
    clearInterval(meetingTick);
    byId('invite').hidden=false;byId('meeting').hidden=true;
    byId('pairInfo').textContent=message;
  }
  byId('leave').onclick=()=>reset('ألغيت مشاركتك فقط. يمكن لصديقك متابعة جلسته.');
  function tick(){
    const left=at-Date.now();
    if(left>0){
      byId('pairInfo').textContent=STUDY_MODES[mode].name+' · '+fmt(left+999)+(subject?' · أبقِ الصفحة مفتوحة حتى تبدأ الجلسة.':' · اختر المادة وأكّد مشاركتك قبل الموعد.');
      return;
    }
    if(!subject||left< -10000||data.running||data.elapsed||data.breakRunning||data.studyMode!==mode||subject!==data.selectedSubjectId){
      reset('انتهى الموعد أو تغيّرت إعداداتك. يمكنك إنشاء رابط جديد.');return;
    }
    reset('بدأ موعد الدراسة. لكل مشارك مؤقته الخاص.');
    startTimer();
  }
  meetingTick=setInterval(tick,500);tick();
}
byId('invite').onclick=()=>{
  if(!getStudyMode()||!data.selectedSubjectId)return showToast('اختر المادة ونظام الدراسة أولاً');
  if(data.running||data.elapsed||data.breakRunning)return showToast('أنهِ الجلسة الحالية أولاً');
  scheduleStudy(Date.now()+120000,data.studyMode);
};
byId('copyLink').onclick=async()=>{
  try{await navigator.clipboard.writeText(byId('pairLink').value);showToast('نُسخ رابط الموعد')}
  catch{byId('pairLink').select();showToast('انسخ الرابط المحدد')}
};
function checkInvite(){
  const params=new URLSearchParams(location.search);
  if(!params.has('meet'))return;
  const at=Number(params.get('meet')),mode=params.get('mode');
  if(!Object.hasOwn(STUDY_MODES,mode)||!Number.isSafeInteger(at)||at<Date.now()||at>Date.now()+180000){
    showToast('انتهى الموعد أو الرابط غير صالح');return;
  }
  showPage('study');scheduleStudy(at,mode);
}
