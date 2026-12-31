// Desktop rail and mobile sheet use the same destinations.
const quick=byId('quickMenu');
const groups=[...document.querySelectorAll('.navGroup')];
for(const group of groups){
  const tab=group.querySelector('.tab'),fold=group.querySelector('.fold');
  const heading=document.createElement('h4');
  heading.textContent=tab.textContent;
  byId('branches').append(heading,group.querySelector('.subnav>div').cloneNode(true));
  fold.onclick=()=>fold.setAttribute('aria-expanded',String(fold.getAttribute('aria-expanded')!=='true'));
}
function syncRail(page){
  for(const group of groups){
    const tab=group.querySelector('.tab'),active=tab.dataset.page===page;
    group.querySelector('.fold').setAttribute('aria-expanded',String(active));
    if(active)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
  }
}
byId('moreMenu').onclick=()=>{
  byId('moreMenu').setAttribute('aria-expanded','true');
  quick.showModal();
};
quick.onclose=()=>byId('moreMenu').setAttribute('aria-expanded','false');
byId('closeQuick').onclick=()=>quick.close();
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-go]')?.dataset.go;
  if(!target)return;
  quick.close();
  const group=groups.find(g=>g.querySelector('[data-go="'+target+'"]'));
  const page=group.querySelector('.tab').dataset.page;
  showPage(page);
  let el=byId(target);
  if(page==='account'){
    document.querySelector('.account-tab[data-account-tab="'+target+'"]').click();
    el=document.querySelector('.account-card');
  }
  if(page==='friendsPage'){openPane(target);return}
  if(el?.tagName==='DETAILS')el.open=true;
  if(el?.tagName==='INPUT')el.focus({preventScroll:true});
  el?.scrollIntoView({block:'start'});
});
byId('cancelSubject').onclick=()=>byId('quickSubject').close();
byId('quickAdd').onsubmit=e=>{
  e.preventDefault();
  const name=byId('subjectTitle').value.trim();
  if(!name)return;
  const found=data.subjects.find(s=>s.name.toLowerCase()===name.toLowerCase());
  if(found){data.selectedSubjectId=found.id;saveLocal();renderAll()}
  else{
    const input=byId('newSubjectInput'),draft=input.value;
    input.value=name;addSubject();input.value=draft;
  }
  e.target.reset();byId('quickSubject').close();
};
function focusTask(index){
  if(data.running||data.elapsed||data.breakRunning)return showToast('أنهِ الجلسة الحالية أولاً');
  const task=dailyTasks()[index];
  if(!task||task.done||dayOffset!==0)return;
  taskOptions();
  byId('sessionTask').value=task.id;
  byId('sessionTask').onchange();
  byId('study').scrollIntoView({block:'start'});
  if(!getStudyMode())selectStudyMode('pomodoro');
  if(!data.selectedSubjectId){
    if(!data.subjects.length)byId('quickSubject').showModal();
    else{byId('pick').focus({preventScroll:true});showToast('اختر المادة ثم ابدأ الجلسة')}
    return;
  }
  startTimer();
}
function renderMiniWeek(){
  const dates=Array.from({length:7},(_,i)=>{
    const day=new Date();day.setDate(day.getDate()+i-6);
    return {day,key:localDayKey(day),ms:0};
  });
  const week=new Map(dates.map(d=>[d.key,d]));
  for(const session of data.sessions){
    const d=week.get(localDayKey(session.date));
    if(d)d.ms+=Number(session.duration)||0;
  }
  const max=Math.max(60000,...dates.map(d=>d.ms));
  byId('miniWeek').innerHTML=dates.map(({day,ms})=>`<div title="${duration(ms)}"><span>${ms?Math.round(ms/60000)+' د':''}</span><i style="height:${Math.max(4,Math.round(ms/max*46))}px"></i><small>${WEEKDAY_NAMES[day.getDay()]}</small></div>`).join('');
}
