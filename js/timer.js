const STUDY_MODES = {
  pomodoro:{name:'بومودورو',focus:25,rest:5,description:'25 دقيقة تركيز، ثم 5 دقائق استراحة. مناسب للبدء وتقسيم المهام الكبيرة.'},
  '5217':{name:'52 / 17',focus:52,rest:17,description:'52 دقيقة تركيز متواصل، ثم 17 دقيقة راحة. مناسب للمحاضرات والقراءة المتعمقة.'},
  deep90:{name:'التركيز العميق',focus:90,rest:20,description:'90 دقيقة عمل عميق، ثم 20 دقيقة استراحة. للمهام الصعبة التي تحتاج اندماجاً.'},
  free:{name:'نظامي الخاص',focus:0,rest:0,description:'مؤقت مفتوح بلا عد تنازلي أو استراحة تلقائية. أنت تتحكم بوقت الجلسة.'}
};
function getStudyMode(){ return STUDY_MODES[data.studyMode] || null; }
function renderStudyModes(){
  document.querySelectorAll('[data-study-mode]').forEach(b=>b.classList.toggle('active',b.dataset.studyMode===data.studyMode));
  const mode=getStudyMode(), note=document.getElementById('modeSelectedNote'), label=document.getElementById('timerModeLabel');
  if(note) note.textContent=mode ? `${mode.name}: ${mode.description}` : 'اختر نظاماً حتى تظهر إعداداته هنا وتتمكن من بدء الدراسة.';
  if(label) label.textContent=mode ? `${mode.name}${mode.focus ? ` · ${mode.focus} دقيقة تركيز / ${mode.rest} دقيقة راحة` : ' · وقت مفتوح'}` : 'لم يتم اختيار نظام';
}
function selectStudyMode(key){
  if(data.running || data.breakRunning || data.elapsed>0){showToast('أنهِ الجلسة الحالية قبل تغيير نظام الدراسة.');return;}
  if(!STUDY_MODES[key]) return;
  data.studyMode=key; saveLocal(); renderStudyModes(); syncTimer();
  updateGuide();
}
function currentElapsed() {
  return (Number(data.elapsed) || 0) + ((data.running && data.startedAt) ? Math.max(0, Date.now() - data.startedAt) : 0);
}
function currentBreakElapsed(){
  return (Number(data.breakElapsed)||0)+((data.breakRunning&&data.breakStartedAt)?Math.max(0,Date.now()-data.breakStartedAt):0);
}
function startTimer() {
  if (data.running) return;
  if (data.breakRunning) { showToast('أكمل الاستراحة أو اضغط إنهاء الاستراحة.'); return; }
  if (!getStudyMode()) { showToast('اختَر نظام الدراسة أولاً.'); document.getElementById('studyModeTitle')?.scrollIntoView({behavior:'smooth',block:'center'}); return; }
  if (!data.selectedSubjectId || !data.subjects.some(s => s.id === data.selectedSubjectId)) {
    showToast('اختَر مادة من قائمة «موادي» أولاً.');
    if(!data.subjects.length)byId('quickSubject').showModal();else byId('pick').focus();
    return;
  }
if(!data.elapsed){data.firstStart=Date.now();data.sessionId=crypto.randomUUID()}
  byId('recap').hidden=true;
  effect('start');
  if(!data.elapsed)burst(byId('clock'),22);
  data.running = true; data.startedAt = Date.now();
  saveLocal(); syncTimer(); updatePresence();
}
function pauseTimer() {
  if (!data.running) return;
  effect('pause');
  data.elapsed = currentElapsed(); data.running = false; data.startedAt = null;
  saveLocal(); syncTimer(); updatePresence();
}
function endBreak(){
  data.breakRunning=false; data.breakStartedAt=null; data.breakElapsed=0;
  saveLocal(); syncTimer(); updatePresence(); showToast('انتهت الاستراحة. تقدر تبدأ جولة تركيز جديدة.');
}
async function finishTimer(autoBreak=false) {
const goal=(getStudyMode()?.focus||0)*60000;
 const elapsed=currentElapsed(), ms=goal?Math.min(goal,elapsed):elapsed;
 const end=Date.now()-Math.max(0,elapsed-ms);
  if (ms < 1000) { pauseTimer(); return; }
  const subject = data.subjects.find(s => s.id === data.selectedSubjectId);
  const sessionItem = {clientId:data.sessionId||crypto.randomUUID(),date:new Date(data.firstStart||end-ms).toISOString(),endedAt:new Date(end).toISOString(),duration:ms,subjectId:data.selectedSubjectId,subjectName:subject?subject.name:'مادة محذوفة',studyMode:data.studyMode||'free'};
  const before=milestones();
  const linked=data.focusTask;data.focusTask=null;
  data.sessions.push(sessionItem);
  if (subject) { subject.totalMs=(subject.totalMs||0)+ms; subject.sessionCount=(subject.sessionCount||0)+1; }
  const mode=getStudyMode();
  data.elapsed=0; data.running=false; data.startedAt=null; data.sessionId=null;data.firstStart=null;
  if(autoBreak && mode && mode.rest>0 && Date.now()-end<mode.rest*60000){data.breakRunning=true;data.breakStartedAt=end;data.breakElapsed=0;}
  saveLocal(); renderAll(); updatePresence();
  showToast(ms>=STREAK_MIN_DURATION_MS ? (data.breakRunning?'اكتملت جلسة التركيز! بدأت الاستراحة.':'تم حفظ الجلسة واحتساب يومك في الستريك.') : 'تم حفظ الجلسة، لكنها أقل من 5 دقائق ولا تحتسب للستريك.');
reviewSession(sessionItem,linked);
congratulate(before);
if(currentUser) await flushPending();






}


function syncTimer() {
  timerControls();
  const mode=getStudyMode(), breaking=!!data.breakRunning;
  const focusMs=currentElapsed();
  const focusGoal=(mode?.focus||0)*60000;
  const breakGoal=(mode?.rest||0)*60000;
  updateGuide();
  const shownMs=breaking?Math.max(0,breakGoal-currentBreakElapsed()):(mode?.focus?Math.max(0,focusGoal-focusMs):focusMs);
  document.getElementById('clock').textContent=fmt(shownMs);
  const st=document.getElementById('timerStatus');
  st.textContent=breaking?'☕ وقت الاستراحة':data.running?'● قيد الدراسة':'● متوقف';
  st.classList.toggle('running',data.running); st.classList.toggle('break-status',breaking);
  document.getElementById('timerHint').textContent=breaking?'ابتعد قليلاً عن الشاشة، وخذ استراحتك.':data.running?(mode?.focus?'ركز حتى يكتمل الوقت المحدد.':'أحسنت، استمر بالتركيز.'):data.elapsed?'الجلسة متوقفة مؤقتاً.':mode?.focus?`جلسة ${mode.focus} دقيقة. عند اكتمالها تبدأ الاستراحة تلقائياً.`:'مؤقت مفتوح؛ أنهِ الجلسة عندما تنتهي.';
  const selected=data.subjects.find(s=>s.id===data.selectedSubjectId);
  document.getElementById('timerSubject').textContent='المادة: '+(selected?selected.name:'لم يتم اختيار مادة');
  document.getElementById('startBtn').hidden=data.running||breaking;
  document.getElementById('pauseBtn').hidden=!data.running;
  document.getElementById('finishBtn').hidden=(!data.running&&!data.elapsed)||breaking;
  const skip=document.getElementById('breakSkipBtn'); if(skip) skip.hidden=!breaking;
  document.getElementById('startBtn').textContent=data.elapsed?'استئناف الدراسة':'ابدأ الدراسة';
  document.querySelector('.timer-card')?.classList.toggle('break-mode',breaking);
  renderStudyModes();
}


const THEME_KEY = 'rafiq_theme_v1';
const NAV_SOUND_KEY = 'rafiq_nav_sound_v1';
let navAudioContext = null;

// Link a session to a specific task even if the planner changes days.
function taskOptions(){
  const select=byId('sessionTask'), day=localDayKey(new Date());
  const pending=(planData().days?.[day]||[]).filter(t=>!t.done);
  select.replaceChildren(new Option('بدون مهمة',''));
  for(const task of pending){
    task.id ||= crypto.randomUUID();
    select.add(new Option(task.text,task.id));
  }
  const link=data.focusTask;
  if(link&&!pending.some(t=>t.id===link.id)){
    if(data.running||data.elapsed)select.add(new Option(link.text,link.id));
    else data.focusTask=null;
  }
  select.value=data.focusTask?.id||'';
  select.onchange=()=>{
    const task=pending.find(t=>t.id===select.value);
    data.focusTask=task?{id:task.id,day,text:task.text}:null;
    saveLocal();updateGuide();
  };
}
const coaching={
  pomodoro:['راجع من ذاكرتك أولاً، ثم افتح ملاحظاتك.','اختبر نفسك في النقاط اللي نسيتها.','سمّع أهم ثلاث أفكار بدون ما تنظر للملزمة.'],
  '5217':['حدّد سؤالاً تريد تجاوب عليه من المحاضرة.','توقف لحظة واشرح اللي فهمته بأسلوبك.','لخّص المحاضرة بثلاث جمل.'],
  deep90:['قسّم المسألة إلى خطوات صغيرة.','جرّب الحل بدون الرجوع للمثال.','راجع أخطاءك وجرّب أصعب خطوة مرة ثانية.'],
  free:['اختَر فكرة واحدة واشرحها كأنك تدرّس صديقك.']
};
function updateGuide(){
  const mode=getStudyMode(),busy=data.running||data.elapsed;
  const length=(data.breakRunning?mode?.rest:mode?.focus)*60000;
  const ratio=length?Math.min(1,(data.breakRunning?currentBreakElapsed():currentElapsed())/length):0;
  const bar=byId('sessionTrack');
  bar.hidden=!length||(!busy&&!data.breakRunning);
  bar.firstElementChild.style.transform='scaleX('+ratio+')';
  document.querySelectorAll('[data-study-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.studyMode===data.studyMode)));
  let text='شنو تحب تدرس هسّه؟ اختَر طريقة تناسبك.';
  if(data.breakRunning)text='استراحة قصيرة · مدّد جسمك وأرح عيونك.';
  else if(mode){
    const hint=coaching[data.studyMode][ratio>=.88?2:ratio>=.5?1:0];
    const lead=busy?(data.focusTask?.text||mode.name):mode.focus?mode.focus+' د تركيز و'+mode.rest+' د راحة':'بدون عدّ تنازلي';
    text=lead+' · '+hint;
  }
  if(byId('guide').textContent!==text)byId('guide').textContent=text;
}
function reviewSession(item,link){
  const recap=byId('recap');
  const cards=data.planner.flashcards.filter(c=>c.subjectId===item.subjectId);
  const card=dueCards(cards)[0];
  const rating=byId("recapRating");rating.replaceChildren();
  byId('recall').textContent=card?.question||({
    pomodoro:'شنو أهم فكرتين تتذكّرهن؟', '5217':'شلون تشرح المحاضرة بجملتين؟',
    deep90:'شنو أصعب خطوة، وشلون حلّيتها؟',free:'شنو تعلّمت وشنو بعده يحتاج مراجعة؟'
  })[item.studyMode];
  byId('solution').hidden=true;
  byId('solution').textContent=card?.answer||'';
  byId('reveal').hidden=!card;
  byId('reveal').onclick=()=>{byId('solution').hidden=false;byId('reveal').hidden=true;rateButtons(rating,card,()=>{byId("practice").hidden=true})};
  const complete=byId('completeTask');
  const linked=()=>link&&planData().days?.[link.day]?.find(t=>t.id===link.id);
  complete.hidden=!link||!linked()||linked().done;
  if(link)complete.textContent='أنجزت «'+link.text+'» ✓';
  complete.onclick=()=>{
    const task=linked();
    if(task){task.done=true;saveDashboard();showToast('أحسنت! اكتملت المهمة في خطتك.')}
    complete.hidden=true;
  };
  byId('closeRecap').onclick=()=>recap.hidden=true;
  recap.hidden=false;
}
