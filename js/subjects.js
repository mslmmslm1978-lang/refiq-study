function subjectSearchTerm(name) {
  const n = String(name || '').toLowerCase();
  if (/نفط|بترول|حفر|petroleum|drilling/.test(n)) return 'petroleum engineering oil drilling rig';
  if (/كيمياء|chemistry/.test(n)) return 'chemistry laboratory glassware experiment';
  if (/فيزياء|physics/.test(n)) return 'physics laboratory experiment apparatus';
  if (/رياضيات|math|mathematics/.test(n)) return 'mathematics equations blackboard';
  if (/أحياء|احياء|بايولوج|biology/.test(n)) return 'biology microscope cells laboratory';
  if (/حاسوب|برمج|computer|programming/.test(n)) return 'computer science programming computer';
  if (/جيولوج|geology/.test(n)) return 'geology rock strata field';
  if (/ميكانيك|mechanical/.test(n)) return 'mechanical engineering machinery';
  if (/إنجليزي|انجليزي|english/.test(n)) return 'English language books study';
  return `${name} education science`; 
}
function subjectFallbackIcon(name) {
  const n=String(name||'').toLowerCase();
  if(/نفط|بترول|حفر|petroleum|drilling/.test(n)) return '🛢️';
  if(/كيمياء|chemistry/.test(n)) return '🧪';
  if(/فيزياء|physics/.test(n)) return '⚛️';
  if(/رياضيات|math/.test(n)) return '📐';
  if(/أحياء|احياء|biology/.test(n)) return '🧬';
  if(/حاسوب|برمج|computer/.test(n)) return '💻';
  if(/جيولوج|geology/.test(n)) return '🪨';
  return '📚';
}
const subjectCoverPending = new Set();
let subjectCoverQueueRunning = false;
const subjectCoverAttempted = new Set();
async function findSubjectCovers(name) {
  const semantic=subjectSearchTerm(name);
  const queries=[...new Set([String(name||'').trim(),semantic].filter(Boolean))];
  const requests=[];
  // Openverse aggregates openly licensed imagery from multiple image libraries.
  queries.forEach(query=>requests.push((async()=>{
    const url=`https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=20&license=cc0,by,by-sa`;
    const r=await fetch(url,{headers:{'Accept':'application/json'},signal:AbortSignal.timeout(12000)});
    if(!r.ok) throw new Error('Openverse '+r.status);
    const j=await r.json();
    return (j.results||[]).map(x=>({url:x.url||x.thumbnail,source:x.foreign_landing_url||x.detail_url||'https://openverse.org/',credit:[x.creator,x.license].filter(Boolean).join(' · ')||'Openverse',provider:'Openverse',width:Number(x.width)||0,height:Number(x.height)||0}));
  })()));
  // Wikimedia Commons offers source and per-file license metadata.
  queries.forEach(query=>requests.push((async()=>{
    const params=new URLSearchParams({action:'query',generator:'search',gsrsearch:query,gsrnamespace:'6',gsrlimit:'25',prop:'imageinfo',iiprop:'url|size|mime|extmetadata',iiurlwidth:'1400',format:'json',origin:'*'});
    const r=await fetch('https://commons.wikimedia.org/w/api.php?'+params.toString(),{signal:AbortSignal.timeout(12000)});
    if(!r.ok) throw new Error('Commons '+r.status);
    const j=await r.json();
    return Object.values(j.query?.pages||{}).map(page=>{const i=page.imageinfo?.[0]||{},m=i.extmetadata||{};const plain=v=>String(v||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();return {url:i.thumburl||i.url,source:page.canonicalurl||page.fullurl||'https://commons.wikimedia.org/',credit:[plain(m.Artist?.value),plain(m.LicenseShortName?.value)].filter(Boolean).join(' · ')||'Wikimedia Commons',provider:'Wikimedia Commons',width:Number(i.width)||0,height:Number(i.height)||0,mime:i.mime};});
  })()));
  const results=await Promise.allSettled(requests);
  let all=results.filter(x=>x.status==='fulfilled').flatMap(x=>x.value);
  const seen=new Set();
  all=all.filter(x=>x.url && /^https:\/\//i.test(x.url) && !seen.has(x.url) && seen.add(x.url))
    .filter(x=>!x.mime || /^image\/(jpeg|png|webp)$/i.test(x.mime))
    .filter(x=>(!x.width||x.width>=500)&&(!x.height||x.height>=280)&&(!x.width||!x.height||x.width/x.height>=1.05));
  // Prefer wide, large images; shuffle close matches so subjects do not all get the same first result.
  all.sort((a,b)=>((b.width*b.height)-(a.width*a.height)));
  return all.slice(0,30);
}
async function persistSubjectCover(subject){
  saveLocal();
  if(sbClient&&currentUser&&validUuid(subject.id)){
    const {error}=await sbClient.from('subjects').update({cover_url:subject.coverUrl||null,cover_source:subject.coverSource||null,cover_credit:subject.coverCredit||null}).eq('id',subject.id).eq('user_id',currentUser.id);
    if(error) console.warn('cover sync:',error.message);
  }
}
async function persistSubjectDetails(subject){
subject.dirty=!!currentUser;saveLocal();if(currentUser)await flushPending();




}
async function chooseSubjectCover(id,randomize=false){
  const subject=data.subjects.find(s=>s.id===id); if(!subject)return;
 if(!confirm('هل تسمح بإرسال اسم هذه المادة إلى خدمات البحث عن الصور؟'))return;
  showToast('أبحث عن أغلفة مناسبة من أكثر من مكتبة صور…');
  if(!Array.isArray(subject.coverOptions)||subject.coverOptions.length<2){subject.coverOptions=await findSubjectCovers(subject.name);}
  const options=subject.coverOptions||[];
  if(!options.length){showToast('ما حصلت صورة مناسبة حالياً. جرّب تغيير اسم المادة أو أعد المحاولة.');return;}
  let candidates=options.filter(x=>x.url!==subject.coverUrl);
  if(!candidates.length)candidates=options;
  const chosen=randomize?candidates[Math.floor(Math.random()*candidates.length)]:options[0];
  subject.coverUrl=chosen.url;subject.coverSource=chosen.source||'';subject.coverCredit=[chosen.provider,chosen.credit].filter(Boolean).join(' · ');
  await persistSubjectCover(subject);renderSubjects();showToast('تم تحديث غلاف '+subject.name+'.');
}
async function ensureSubjectCover(subject){
  if(!subject||subject.coverUrl||subjectCoverPending.has(subject.id))return;
  subjectCoverPending.add(subject.id);
  try{await chooseSubjectCover(subject.id,false);}finally{subjectCoverPending.delete(subject.id);}
}
function renderSubjects() {
  const grid=document.getElementById('subjectGrid');
  const expanded=new Set([...grid.querySelectorAll('details[open]')].map(d=>d.dataset.book));
  if(!data.subjects.length){grid.innerHTML='<div class="empty" style="grid-column:1/-1">ما أضفت أي مادة بعد. اكتب اسم مادة واضغط «إضافة مادة».</div>';return;}
  grid.innerHTML=data.subjects.map(s=>{
    const tasks=Array.isArray(s.tasks)?s.tasks:[],done=tasks.filter(t=>t.done).length;
    return `<article class="subject"><div class="subject-cover"><span class="subject-cover-fallback">${subjectFallbackIcon(s.name)}</span>${s.coverUrl?`<img loading="lazy" src="${escapeHtml(s.coverUrl)}" alt="غلاف ${escapeHtml(s.name)}" onerror="this.remove()">`:''}<span class="subject-cover-label">${escapeHtml(s.name)}</span><div class="subject-cover-tools"><button class="subject-cover-action" type="button" data-random-cover="${escapeHtml(s.id)}">⤨ غلاف عشوائي</button></div>${s.coverSource?`<a class="subject-cover-credit" href="${escapeHtml(s.coverSource)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(s.coverCredit||'مصدر الصورة')}">المصدر ↗</a>`:''}</div><div class="subject-body"><div class="subject-top"><div><b>${escapeHtml(s.name)}</b><span>${duration(s.totalMs)} دراسة · ${s.sessionCount} جلسة</span></div>${s.id===data.selectedSubjectId?'<span style="color:var(--green)">✓ مختارة</span>':''}</div><div class="subject-actions"><button class="btn-xs ${s.id===data.selectedSubjectId?'active-subj':'primary-xs'}" type="button" data-select-subject="${escapeHtml(s.id)}">${s.id===data.selectedSubjectId?'المادة الحالية':'اختيار المادة'}</button><button class="btn-xs" type="button" data-study-subject="${escapeHtml(s.id)}">ابدأ الدراسة</button><button class="btn-del" type="button" data-delete-subject="${escapeHtml(s.id)}">حذف</button></div><progress max="100" value="${tasks.length?Math.round(100*done/tasks.length):0}"></progress><details class="subject-tools" data-book="${escapeHtml(s.id)}" ${expanded.has(s.id)?'open':''}><summary>المحاضرات والمهام <span class="subject-task-progress">${tasks.length?Math.round(100*done/tasks.length):0}٪</span></summary><div class="subject-tools-body"><label class="muted">ملاحظات ومحاور المحاضرات</label><textarea class="subject-note" data-subject-note="${escapeHtml(s.id)}" placeholder="اكتب ملخصاً أو قوانين أو ملاحظات مهمة…">${escapeHtml(s.notes||'')}</textarea><div class="muted">المحاضرات والمهام · ${done} من ${tasks.length}</div><div class="subject-task-row"><input type="text" maxlength="100" data-task-entry="${escapeHtml(s.id)}" placeholder="مثلاً: مراجعة المحاضرة الثالثة"><button type="button" data-add-task="${escapeHtml(s.id)}">إضافة</button></div><div class="subject-task-list">${tasks.length?tasks.map(t=>`<label class="subject-task ${t.done?'done':''}"><input type="checkbox" data-task-toggle="${escapeHtml(s.id)}" data-task-id="${escapeHtml(t.id)}" ${t.done?'checked':''}><span>${escapeHtml(t.text)}</span><button type="button" class="subject-task-del" data-task-delete="${escapeHtml(s.id)}" data-task-id="${escapeHtml(t.id)}" aria-label="حذف المهمة">×</button></label>`).join(''):'<small class="muted">ما أضفت مهام لهذه المادة بعد.</small>'}</div>${libraryTools(s)}</div></details></div></article>`;
  }).join('');
  grid.querySelectorAll('details[open]').forEach(listFiles);
}
async function queueSubjectCovers(){
  if(subjectCoverQueueRunning)return;subjectCoverQueueRunning=true;
  try{for(const subject of data.subjects){if(!subject.coverUrl)await ensureSubjectCover(subject);}}finally{subjectCoverQueueRunning=false;}
}
function addSubjectTask(subjectId){
  const subject=data.subjects.find(s=>s.id===subjectId),input=document.querySelector(`[data-task-entry="${CSS.escape(subjectId)}"]`);
  const text=input?.value.trim();if(!subject||!text)return;
  subject.tasks=Array.isArray(subject.tasks)?subject.tasks:[];subject.tasks.push({id:'task_'+Date.now()+'_'+Math.random().toString(36).slice(2,6),text,done:false});persistSubjectDetails(subject);renderSubjects();
}
function handleSubjectToolsClick(e){
  const add=e.target.closest('[data-add-task]'),random=e.target.closest('[data-random-cover]'),del=e.target.closest('[data-task-delete]');
  if(add){addSubjectTask(add.dataset.addTask);return;}
  if(random){chooseSubjectCover(random.dataset.randomCover,true);return;}
  if(del){const sub=data.subjects.find(s=>s.id===del.dataset.taskDelete);if(sub){sub.tasks=(sub.tasks||[]).filter(t=>t.id!==del.dataset.taskId);persistSubjectDetails(sub);renderSubjects();}return;}
  const toggle=e.target.closest('[data-task-toggle]');if(toggle){const sub=data.subjects.find(s=>s.id===toggle.dataset.taskToggle),task=sub?.tasks?.find(t=>t.id===toggle.dataset.taskId);if(task){task.done=toggle.checked;persistSubjectDetails(sub);renderSubjects();}}
}


