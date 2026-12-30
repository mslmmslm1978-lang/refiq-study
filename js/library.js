function libraryTools(subject){
  const id=escapeHtml(subject.id);
  return `<button class="btn-xs" data-review="${id}">مراجعة بطاقات المادة</button>
    <label class="filePick">إضافة ملف PDF على هذا الجهاز
    <input type="file" accept="application/pdf" data-pdf="${id}"></label>
    <div class="files"></div>`;
}
byId('reviewFilter').onchange=renderPlanner;
const library=byId('subjectGrid');
library.addEventListener('click',e=>{
  const id=e.target.dataset.review;
  if(!id)return;
  byId('reviews').open=true;
  byId('reviewFilter').value=id;renderPlanner();
  byId('flashSubjectInput').value=id;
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
      const study=document.createElement('button');
      study.textContent='راجع';
      study.onclick=async()=>{
        const file=await fileStore(store=>store.get(key));
        if(!file)return listFiles(book);
        byId('assistantBox').open=true;
        byId('assistantBox').scrollIntoView({block:'start'});
        readLesson(file,book.dataset.book);
      };
      row.append(open,study,del);host.append(row);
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
