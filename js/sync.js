async function historyPages(){
  const rows=[];
  for(let start=0;;start+=500){
    const page=await sbClient.from('study_sessions').select('id,subject_id,duration_seconds,started_at,ended_at')
      .eq('user_id',currentUser.id).order('started_at',{ascending:false}).order('id').range(start,start+499);
    if(page.error)return page;
    rows.push(...page.data);
    if(page.data.length<500)return {data:rows};
  }
}

let syncing=false,again=false;
async function flushPending(){
  if(!currentUser||!sbClient)return;
  if(syncing){again=true;return}
  syncing=true;
  const user_id=currentUser.id;
  let failed=false;
  try{
    for(const sub of data.subjects.filter(s=>s.pending||s.dirty)){
      const {id,name,notes,tasks}=sub;
      const snapshot=JSON.stringify([notes,tasks]);
      const result=sub.pending?
        await sbClient.from('subjects').upsert({id,user_id,name,notes,tasks,cover_url:sub.coverUrl||null},{onConflict:'id'}):
        await sbClient.from('subjects').update({notes,tasks}).eq('user_id',user_id).eq('id',id).select('id').single();
      if(result.error){failed=true;continue}
      sub.pending=false;
      sub.dirty=snapshot!==JSON.stringify([sub.notes,sub.tasks]);
      saveLocal();
    }
    for(const x of data.sessions.filter(x=>!x.cloudId&&x.clientId)){
      const sub=data.subjects.find(s=>s.id===x.subjectId);
      if(sub?.pending){failed=true;continue}
      const row={id:x.clientId,user_id,started_at:x.date,ended_at:x.endedAt,
        duration_seconds:Math.max(1,Math.round(x.duration/1000)),subject_id:sub?.id||null};
      const {error}=await sbClient.from('study_sessions').upsert(row,{onConflict:'id',ignoreDuplicates:true});
      if(error){failed=true;continue}
      x.cloudId=x.clientId;
      saveLocal();
    }
    if(data.plannerDirty&&!await persistPlanner())failed=true;
  }catch{failed=true}
  finally{
    syncing=false;
    if(!saveLocal())failed=true;
    setSyncStatus(failed?'بيانات بانتظار المزامنة':'متصل ومتزامن',!failed);
    if(again){again=false;queueMicrotask(flushPending)}
  }
}
async function bootstrap(){
  document.body.inert=true;
  let recover=location.hash.includes('type=recovery');
  if(sbClient){
    const result=await sbClient.auth.getSession().catch(()=>null);
    currentUser=result?.data?.session?.user||null;
    sbClient.auth.onAuthStateChange((event,session)=>{
      if(event==='PASSWORD_RECOVERY')recover=true;
      if((session?.user?.id||null)!==(currentUser?.id||null)){
        document.body.hidden=true;
        if(recover)sessionStorage.setItem('recover','1');
        location.reload();
      }else if(recover&&session&&data)byId('recovery').showModal();
    });
  }
  if(currentUser)KEY='rafiq_v2_'+currentUser.id;
  data=loadLocalData();
  renderStudyModes();renderAll();renderProfileFields();updateAuthUI();
  document.body.inert=false;
  checkInvite();
  if(currentUser){
    if(recover||sessionStorage.getItem('recover')){
      sessionStorage.removeItem('recover');byId('recovery').showModal();recover=false;
    }
    await loadCloudData();
  }
}
byId('forgotBtn').onclick=async()=>{
  const email=byId('authEmail').value.trim();
  if(!email||!sbClient)return showToast('أدخل البريد وتأكد من الاتصال');
  const {error}=await sbClient.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
  showToast(error?'تعذر إرسال الرسالة. حاول لاحقاً':'تحقق من بريدك لفتح رابط استعادة الحساب');
};
byId('cancelRecovery').onclick=()=>byId('recovery').close();
byId('passwordForm').onsubmit=async e=>{
  e.preventDefault();
  const {error}=await sbClient.auth.updateUser({password:byId('newPassword').value});
  if(error){byId('resetStatus').textContent='تعذر تحديث كلمة المرور، جرّب كلمة أقوى أو رابطاً جديداً';return}
  e.target.reset();byId('recovery').close();showToast('تم تغيير كلمة المرور');
};
window.addEventListener('online',async()=>{await flushPending();if(currentUser)await loadCloudData()});
setInterval(()=>{if(currentUser&&data&&(data.plannerDirty||data.sessions.some(x=>!x.cloudId)||data.subjects.some(x=>x.pending||x.dirty)))flushPending()},60000);
