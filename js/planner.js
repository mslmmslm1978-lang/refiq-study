const WEEKDAY_NAMES=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
function ensurePlanner(){if(!data.planner)data.planner={exams:[],flashcards:[],weeklyPlan:{}};if(!Array.isArray(data.planner.exams))data.planner.exams=[];if(!Array.isArray(data.planner.flashcards))data.planner.flashcards=[];if(!data.planner.weeklyPlan)data.planner.weeklyPlan={};}
let plannerRevision=0;
let plannerUpload=null;

async function uploadPlanner(){
  while(data.plannerDirty){
    const revision=plannerRevision;
    const payload={
      user_id:currentUser.id,
      exams:data.planner.exams,
      flashcards:data.planner.flashcards,
      weekly_plan:data.planner.weeklyPlan,
      updated_at:new Date().toISOString()
    };
    try{
      const {error}=await sbClient.from('study_planner').upsert(payload,{onConflict:'user_id'});
      if(error)throw error;
    }catch(error){
      console.warn('planner sync:',error.message);
      return false;
    }
    if(revision===plannerRevision){
      data.plannerDirty=false;
      saveLocal();
    }
  }
  return true;
}

async function persistPlanner(showMessage=false){
  ensurePlanner();
  plannerRevision++;
  data.plannerDirty=!!(currentUser&&sbClient);
  const savedLocally=saveLocal();
  if(!data.plannerDirty){
    if(showMessage&&savedLocally)showToast('تم حفظ التغييرات.');
    return savedLocally;
  }
  if(!plannerUpload){
    plannerUpload=uploadPlanner().finally(()=>{plannerUpload=null});
  }
  const uploaded=await plannerUpload;
  if(showMessage&&uploaded)showToast('تم حفظ التغييرات.');
  if(showMessage&&!uploaded&&savedLocally)showToast('حُفظت التغييرات محلياً. سنحاول مزامنتها عند الاتصال.');
  return uploaded;
}
function renderPlanner(){
  ensurePlanner();
  const subjectOptions=data.subjects.map(s=>`<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('');
  const examSelect=byId('examSubjectInput');
  const previous=examSelect.value;
  examSelect.innerHTML='<option value="">بدون مادة محددة</option>'+subjectOptions;
  if(data.subjects.some(subject=>subject.id===previous))examSelect.value=previous;
  updateReviewSubjects(subjectOptions);
  const examHost=document.getElementById('examList');
  if(examHost){const exams=[...data.planner.exams].sort((a,b)=>String(a.date).localeCompare(String(b.date)));examHost.innerHTML=exams.length?exams.map(x=>{const days=daysUntil(x.date);const status=days<0?'انتهى الموعد':days===0?'اليوم':`باقي ${days} يوم`;const subject=data.subjects.find(s=>s.id===x.subjectId);return `<div class="exam-item"><div class="exam-count">${days<0?'✓':Math.max(0,days)}<small>${days===0?'اليوم':'يوم'}</small></div><div class="exam-copy"><b>${escapeHtml(x.title)}</b><small>${escapeHtml(subject?.name||'بدون مادة')} · ${escapeHtml(x.date)} · ${status}</small></div><button class="planner-delete" type="button" data-exam-delete="${escapeHtml(x.id)}" aria-label="حذف الامتحان">×</button></div>`;}).join(''):'<div class="empty">لا توجد مواعيد امتحانات. أضف أول موعد حتى يظهر عداده هنا.</div>';}
  renderReviewCards();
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
function saveWeeklyPlan(){
  planData()[plannedDay().getDay()]=byId('dayPlan').value.trim();
  persistPlanner(true);dashboard();
}
async function loadPlannerFromCloud(){
  if(!sbClient||!currentUser||data.plannerDirty)return;
  const revision=plannerRevision;
  const {data:row,error}=await sbClient.from('study_planner').select('exams,flashcards,weekly_plan').eq('user_id',currentUser.id).maybeSingle();
  if(revision!==plannerRevision||data.plannerDirty)return;
  if(error){console.warn('study planner table:',error.message);return;}
  if(row){data.planner={exams:Array.isArray(row.exams)?row.exams:[],flashcards:Array.isArray(row.flashcards)?row.flashcards:[],weeklyPlan:row.weekly_plan&&typeof row.weekly_plan==='object'?row.weekly_plan:{}};saveLocal();renderPlanner();}
}

function daysUntil(date){
  return Math.round((Date.parse(date)-Date.parse(localDayKey(new Date())))/86400000);
}
