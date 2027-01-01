function libraryTools(subject){
  const id=escapeHtml(subject.id);
  return `<button class="btn-xs" data-review="${id}">اختبار ومراجعة المادة</button>
    <label class="filePick">إضافة ملف PDF على هذا الجهاز
    <input type="file" accept="application/pdf" data-pdf="${id}"></label>
    <div class="files"></div>`;
}
const reviewFilter=byId('reviewFilter');
const flashSubject=byId('flashSubjectInput');
const cardForm=byId('cardForm');
let editingCardId=null;

function updateReviewSubjects(subjectOptions){
  for(const [select,placeholder] of [[reviewFilter,'كل المواد'],[flashSubject,'اختر المادة']]){
    const previous=select.value;
    select.innerHTML='<option value="">'+placeholder+'</option>'+subjectOptions;
    if(data.subjects.some(subject=>subject.id===previous))select.value=previous;
  }
}

function filteredReviewCards(){
  return data.planner.flashcards.filter(card=>!reviewFilter.value||card.subjectId===reviewFilter.value);
}

function updateReviewActions(cards){
  const due=dueCards(cards).length;
  const mistakes=cards.filter(card=>card.needsReview).length;
  const counts={all:cards.length,due,mistakes};
  const labels={all:'اختبر نفسك',due:'المستحقة',mistakes:'دفتر الأخطاء'};
  for(const button of document.querySelectorAll('[data-quiz]')){
    const mode=button.dataset.quiz;
    button.disabled=!counts[mode];
    button.textContent=labels[mode]+(counts[mode]?' · '+counts[mode]:'');
  }
}

function renderReviewCards(){
  const cards=filteredReviewCards();
  updateReviewActions(cards);
  byId('reviewHint').textContent=!data.subjects.length
    ? 'أضف مادة من قائمة «موادي الدراسية» حتى تنشئ لها بطاقات.'
    : 'اكتب أسئلة من محاضراتك، وجرّب تجاوب من الذاكرة.';
  byId('cardEditor').hidden=!data.subjects.length;
  byId('batchEditor').hidden=!data.subjects.length;
  byId('flashcardList').innerHTML=cards.length?cards.map(card=>{
    const subject=data.subjects.find(item=>item.id===card.subjectId)?.name||'بطاقة مراجعة';
    const id=escapeHtml(card.id);
    return `<article class="flashcard-item">
      <b dir="auto">${escapeHtml(card.question)}</b>
      <div class="flashcard-answer" dir="auto" hidden>${escapeHtml(card.answer)}</div>
      <div class="flashcard-actions">
        <small class="muted">${escapeHtml(subject)}${card.needsReview?' · تحتاج مراجعة':''}</small>
        <div class="review-actions">
          <button type="button" data-flash-reveal aria-expanded="false">إظهار الإجابة</button>
          <button type="button" data-flash-edit="${id}">تعديل</button>
          <button type="button" class="planner-delete" data-flash-delete="${id}" aria-label="حذف البطاقة">×</button>
        </div>
      </div>
    </article>`;
  }).join(''):'<div class="empty">ماكو بطاقات هنا بعد.</div>';
}

function resetCardEditor(){
  editingCardId=null;
  cardForm.reset();
  flashSubject.value=reviewFilter.value;
  byId('cardEditorTitle').textContent='إضافة بطاقة سؤال وجواب';
  byId('cancelCardEdit').hidden=true;
}

function newReviewCard(subjectId,question,answer){
  return {id:'flash_'+crypto.randomUUID(),subjectId,question,answer};
}

function saveReviewCards(){
  renderReviewCards();
  reviewCount();
  persistPlanner(true);
}

cardForm.onsubmit=e=>{
  e.preventDefault();
  const subjectId=flashSubject.value;
  const question=byId('flashQuestionInput').value.trim();
  const answer=byId('flashAnswerInput').value.trim();
  if(!data.subjects.some(subject=>subject.id===subjectId)||!question||!answer){
    return showToast('اختر المادة واكتب السؤال والإجابة.');
  }
  if(editingCardId){
    const card=data.planner.flashcards.find(item=>item.id===editingCardId);
    if(!card){resetCardEditor();return showToast('هذه البطاقة لم تعد موجودة.')}
    if(card.question!==question||card.answer!==answer){
      delete card.dueAt;
      delete card.intervalDays;
    }
    Object.assign(card,{subjectId,question,answer});
  }else{
    data.planner.flashcards.unshift(newReviewCard(subjectId,question,answer));
  }
  reviewFilter.value=subjectId;
  resetCardEditor();
  saveReviewCards();
};
byId('cancelCardEdit').onclick=resetCardEditor;
reviewFilter.onchange=()=>{
  if(!editingCardId)flashSubject.value=reviewFilter.value;
  byId('batchStatus').textContent='';
  renderReviewCards();
};

byId('flashcardList').onclick=e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.hasAttribute('data-flash-reveal')){
    const answer=button.closest('article').querySelector('.flashcard-answer');
    answer.hidden=!answer.hidden;
    button.setAttribute('aria-expanded',String(!answer.hidden));
    button.textContent=answer.hidden?'إظهار الإجابة':'إخفاء الإجابة';
    return;
  }
  if(button.dataset.flashEdit){
    const card=data.planner.flashcards.find(item=>item.id===button.dataset.flashEdit);
    if(!card)return;
    editingCardId=card.id;
    flashSubject.value=data.subjects.some(subject=>subject.id===card.subjectId)?card.subjectId:'';
    byId('flashQuestionInput').value=card.question;
    byId('flashAnswerInput').value=card.answer;
    byId('cardEditorTitle').textContent='تعديل البطاقة';
    byId('cancelCardEdit').hidden=false;
    byId('cardEditor').open=true;
    byId('flashQuestionInput').focus();
  }
  if(button.dataset.flashDelete&&confirm('تحذف بطاقة المراجعة؟')){
    data.planner.flashcards=data.planner.flashcards.filter(card=>card.id!==button.dataset.flashDelete);
    if(editingCardId===button.dataset.flashDelete)resetCardEditor();
    saveReviewCards();
  }
};

byId('batchForm').onsubmit=e=>{
  e.preventDefault();
  const status=byId('batchStatus');
  const subjectId=reviewFilter.value;
  if(!data.subjects.some(subject=>subject.id===subjectId)){
    status.textContent='اختر مادة من القائمة أولاً.';
    reviewFilter.focus();
    return;
  }
  const lines=byId('batchCards').value.split(/\r?\n/);
  const existing=new Set(filteredReviewCards().map(card=>JSON.stringify([card.question,card.answer])));
  const cards=[];
  let duplicates=0;
  let count=0;
  for(const [index,line] of lines.entries()){
    if(!line.trim())continue;
    if(++count>50){status.textContent='أضف حتى 50 بطاقة في كل دفعة.';return}
    const separator=line.indexOf('|');
    const question=separator<0?'':line.slice(0,separator).trim();
    const answer=separator<0?'':line.slice(separator+1).trim();
    if(!question||!answer||question.length>180||answer.length>500){
      status.textContent='راجع السطر '+(index+1)+'. اكتب سؤالاً (حتى 180 حرفاً) | جواباً (حتى 500 حرف).';
      return;
    }
    const key=JSON.stringify([question,answer]);
    if(existing.has(key)){duplicates++;continue}
    existing.add(key);
    cards.push(newReviewCard(subjectId,question,answer));
  }
  if(!cards.length){
    status.textContent=duplicates?'كل البطاقات موجودة في هذه المادة.':'اكتب سؤالاً وجوابه أولاً.';
    return;
  }
  data.planner.flashcards.unshift(...cards);
  e.target.reset();
  status.textContent='أضيفت '+cards.length+' بطاقة'+(duplicates?'، وتجاوزنا '+duplicates+' مكررة.':'.');
  saveReviewCards();
};
const library=byId('subjectGrid');
library.addEventListener('click',e=>{
  const id=e.target.dataset.review;
  if(!id)return;
  byId('reviews').open=true;
  reviewFilter.value=id;
  reviewFilter.onchange();
  byId('reviews').scrollIntoView({block:'start'});
});
function fileStore(action){
  return new Promise((resolve,reject)=>{
    const db=indexedDB.open('rafiq-documents',1);
    db.onupgradeneeded=()=>db.result.createObjectStore('files');
    db.onerror=()=>reject(db.error);
    db.onsuccess=()=>{
      const tx=db.result.transaction('files','readwrite');
      const req=action(tx.objectStore('files'));
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
      db.result.close();
    };
  });
}
async function listFiles(book){
  const host=book.querySelector('.files');
  if(!host)return;
  const prefix=KEY+'/'+book.dataset.book+'/';
  try{
    const keys=await fileStore(store=>store.getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff')));
    host.replaceChildren();
    for(const key of keys){
      const row=document.createElement('div');
      const open=document.createElement('button'),del=document.createElement('button');
      open.textContent=key.slice(prefix.length+37);del.textContent='حذف';
      open.onclick=async()=>{
        const file=await fileStore(store=>store.get(key));
        if(!file)return listFiles(book);
        const link=document.createElement('a');
        link.href=URL.createObjectURL(file);link.target='_blank';link.rel='noopener';
        link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      };
      del.onclick=async()=>{
        if(!confirm('حذف هذا الملف من الجهاز؟'))return;
        await fileStore(store=>store.delete(key));listFiles(book);
      };
      row.append(open,del);host.append(row);
    }
  }catch{host.textContent='تخزين الملفات غير متاح في هذا المتصفح'}
}
library.addEventListener('toggle',e=>{if(e.target.open)listFiles(e.target)},true);
library.addEventListener('change',async e=>{
  const input=e.target,file=input.files?.[0];
  if(!input.dataset.pdf||!file)return;
  if(file.type!=='application/pdf'||!(await file.slice(0,5).text()).startsWith('%PDF-'))return showToast('اختر ملف PDF صالحاً');
  try{
    await fileStore(store=>store.put(file,KEY+'/'+input.dataset.pdf+'/'+crypto.randomUUID()+'/'+file.name));
    input.value='';listFiles(input.closest('details'));
  }catch{showToast('تعذر حفظ الملف. تحقق من مساحة الجهاز')}
});
