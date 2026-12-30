const WEEKDAY_NAMES=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
function ensurePlanner(){if(!data.planner)data.planner={exams:[],flashcards:[],weeklyPlan:{}};if(!Array.isArray(data.planner.exams))data.planner.exams=[];if(!Array.isArray(data.planner.flashcards))data.planner.flashcards=[];if(!data.planner.weeklyPlan)data.planner.weeklyPlan={};}
async function persistPlanner(showMessage=false){
ensurePlanner();data.plannerDirty=!!currentUser;saveLocal();
  if(sbClient&&currentUser){const payload={user_id:currentUser.id,exams:data.planner.exams,flashcards:data.planner.flashcards,weekly_plan:data.planner.weeklyPlan,updated_at:new Date().toISOString()};const {error}=await sbClient.from('study_planner').upsert(payload,{onConflict:'user_id'});if(error){console.warn('planner sync:',error.message);if(showMessage)showToast('حُفظت الخطة محلياً، لكن تعذرت مزامنتها. سنحاول مجدداً عند الاتصال.');return false;}}
data.plannerDirty=false;saveLocal();  if(showMessage)showToast('تم حفظ التغييرات.');return true;
}
function renderPlanner(){
  ensurePlanner();
  const subjectOptions=data.subjects.map(s=>`<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('');
  ['examSubjectInput','flashSubjectInput'].forEach(id=>{const el=document.getElementById(id);if(!el)return;const old=el.value;el.innerHTML=(id==='examSubjectInput'?'<option value="">بدون مادة محددة</option>':'<option value="">اختر المادة</option>')+subjectOptions;if(data.subjects.some(s=>s.id===old))el.value=old;});
  const examHost=document.getElementById('examList');
  if(examHost){const exams=[...data.planner.exams].sort((a,b)=>String(a.date).localeCompare(String(b.date)));examHost.innerHTML=exams.length?exams.map(x=>{const days=daysUntil(x.date);const status=days<0?'انتهى الموعد':days===0?'اليوم':`باقي ${days} يوم`;const subject=data.subjects.find(s=>s.id===x.subjectId);return `<div class="exam-item"><div class="exam-count">${days<0?'✓':Math.max(0,days)}<small>${days===0?'اليوم':'يوم'}</small></div><div class="exam-copy"><b>${escapeHtml(x.title)}</b><small>${escapeHtml(subject?.name||'بدون مادة')} · ${escapeHtml(x.date)} · ${status}</small></div><button class="planner-delete" type="button" data-exam-delete="${escapeHtml(x.id)}" aria-label="حذف الامتحان">×</button></div>`;}).join(''):'<div class="empty">لا توجد مواعيد امتحانات. أضف أول موعد حتى يظهر عداده هنا.</div>';}
  const filter=byId('reviewFilter'), previous=filter.value;
  filter.innerHTML='<option value="">كل المواد</option>'+subjectOptions;
  filter.value=data.subjects.some(s=>s.id===previous)?previous:'';
  const cards=data.planner.flashcards.filter(f=>!filter.value||f.subjectId===filter.value);
  const flashHost=document.getElementById('flashcardList');
  if(flashHost){flashHost.innerHTML=cards.length?cards.map(f=>{const sub=data.subjects.find(s=>s.id===f.subjectId);return `<article class="flashcard-item"><b>${escapeHtml(f.question)}</b><div class="flashcard-answer" data-flash-answer="${escapeHtml(f.id)}" hidden>${escapeHtml(f.answer)}</div><div class="flashcard-actions"><small class="muted">${escapeHtml(sub?.name||'مادة')}</small><div><button type="button" data-flash-reveal="${escapeHtml(f.id)}">إظهار الإجابة</button> <button type="button" class="planner-delete" data-flash-delete="${escapeHtml(f.id)}">×</button></div></div></article>`;}).join(''):'<div class="empty">أنشئ بطاقات سؤال وجواب لمراجعة محاضراتك.</div>';}
  const weekHost=document.getElementById('weeklyPlanGrid');
  if(weekHost){weekHost.innerHTML=WEEKDAY_NAMES.map((day,i)=>`<div class="weekly-day"><label>${day}</label><textarea data-weekday-plan="${i}" maxlength="180" placeholder="هدفك لهذا اليوم…">${escapeHtml(data.planner.weeklyPlan[i]||'')}</textarea></div>`).join('');}
  renderUpcomingExam();
  dashboard();
}
function renderUpcomingExam(){
  const host=document.getElementById('upcomingExamHome');if(!host)return;ensurePlanner();
  const now=new Date();const upcoming=data.planner.exams.filter(x=>new Date(x.date+'T23:59:59').getTime()>=now.getTime()).sort((a,b)=>a.date.localeCompare(b.date))[0];
  if(!upcoming){host.innerHTML='<p class="muted">ما عندك امتحانات قادمة مسجلة.</p>';return;}
  const days=Math.max(0,daysUntil(upcoming.date));const subject=data.subjects.find(s=>s.id===upcoming.subjectId);
  host.innerHTML=`<div class="home-exam-count">${days} <small>يوم متبقي</small></div><b>${escapeHtml(upcoming.title)}</b><div class="home-exam-meta">${escapeHtml(subject?.name||'بدون مادة')} · ${escapeHtml(upcoming.date)}</div>`;
}
function addExam(){
  ensurePlanner();const title=document.getElementById('examTitleInput').value.trim(),date=document.getElementById('examDateInput').value,subjectId=document.getElementById('examSubjectInput').value;
  if(!title||!date){showToast('اكتب اسم الامتحان وحدد تاريخه.');return;}
  data.planner.exams.push({id:'exam_'+Date.now(),title,date,subjectId});document.getElementById('examTitleInput').value='';persistPlanner();renderPlanner();showToast('تمت إضافة موعد الامتحان.');
}
function addFlashcard(){
  ensurePlanner();const subjectId=document.getElementById('flashSubjectInput').value,question=document.getElementById('flashQuestionInput').value.trim(),answer=document.getElementById('flashAnswerInput').value.trim();
  if(!subjectId||!question||!answer){showToast('اختر المادة واكتب السؤال والإجابة.');return;}
  byId("reviewFilter").value=subjectId;data.planner.flashcards.unshift({id:'flash_'+Date.now(),subjectId,question,answer});document.getElementById('flashQuestionInput').value='';document.getElementById('flashAnswerInput').value='';persistPlanner();renderPlanner();showToast('تم إنشاء بطاقة المراجعة.');
}
function saveWeeklyPlan(){ensurePlanner();document.querySelectorAll('[data-weekday-plan]').forEach(el=>data.planner.weeklyPlan[el.dataset.weekdayPlan]=el.value.trim());persistPlanner(true);dashboard();}
async function loadPlannerFromCloud(){
if(data.plannerDirty)return;  if(!sbClient||!currentUser)return;const {data:row,error}=await sbClient.from('study_planner').select('exams,flashcards,weekly_plan').eq('user_id',currentUser.id).maybeSingle();
  if(error){console.warn('study planner table:',error.message);return;}
  if(row){data.planner={exams:Array.isArray(row.exams)?row.exams:[],flashcards:Array.isArray(row.flashcards)?row.flashcards:[],weeklyPlan:row.weekly_plan&&typeof row.weekly_plan==='object'?row.weekly_plan:{}};saveLocal();renderPlanner();}
}

function daysUntil(date){
  return Math.round((Date.parse(date)-Date.parse(localDayKey(new Date())))/86400000);
}
