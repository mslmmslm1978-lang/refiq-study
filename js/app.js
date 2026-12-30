// ربط جميع الأزرار والقوائم بعد تحميل عناصر الصفحة.
document.querySelectorAll('.tab[data-page]').forEach(tab => tab.addEventListener('click', () => showPage(tab.dataset.page, tab)));
document.getElementById('startBtn').addEventListener('click', startTimer);
document.querySelectorAll('[data-study-mode]').forEach(b=>b.addEventListener('click',()=>selectStudyMode(b.dataset.studyMode)));
document.getElementById('breakSkipBtn').addEventListener('click',endBreak);
document.getElementById('pauseBtn').addEventListener('click', pauseTimer);
document.getElementById('finishBtn').addEventListener('click', ()=>finishTimer(false));
document.getElementById('addExamBtn').addEventListener('click',addExam);
document.getElementById('addFlashcardBtn').addEventListener('click',addFlashcard);
document.getElementById('saveWeeklyPlanBtn').addEventListener('click',saveWeeklyPlan);
document.getElementById('examList').addEventListener('click',e=>{const b=e.target.closest('[data-exam-delete]');if(b){data.planner.exams=data.planner.exams.filter(x=>x.id!==b.dataset.examDelete);persistPlanner();renderPlanner();}});
document.getElementById('flashcardList').addEventListener('click',e=>{const reveal=e.target.closest('[data-flash-reveal]'),del=e.target.closest('[data-flash-delete]');if(reveal){const answer=document.querySelector(`[data-flash-answer="${CSS.escape(reveal.dataset.flashReveal)}"]`);if(answer){answer.hidden=!answer.hidden;reveal.textContent=answer.hidden?'إظهار الإجابة':'إخفاء الإجابة';}}if(del){data.planner.flashcards=data.planner.flashcards.filter(x=>x.id!==del.dataset.flashDelete);persistPlanner();renderPlanner();}});
document.getElementById('addSubjectBtn').addEventListener('click', addSubject);
document.getElementById('newSubjectInput').addEventListener('keydown', e => { if (e.key === 'Enter') addSubject(); });
document.getElementById('subjectGrid').addEventListener('click', e => {
  handleSubjectToolsClick(e);
  const select = e.target.closest('[data-select-subject]');
  const study = e.target.closest('[data-study-subject]');
  const del = e.target.closest('[data-delete-subject]');
if((select||study)&&(data.running||data.elapsed))return showToast('أنهِ الجلسة قبل تغيير المادة');  if (select) { data.selectedSubjectId = select.dataset.selectSubject; saveLocal(); renderAll(); showToast('تم اختيار المادة.'); }
  if (study) { data.selectedSubjectId = study.dataset.studySubject; saveLocal(); renderAll(); showPage('home'); showToast('تم اختيار المادة. ابدأ جلستك من الرئيسية.'); }
  if (del) deleteSubject(del.dataset.deleteSubject);
});
document.getElementById('subjectGrid').addEventListener('input',e=>{const note=e.target.closest('[data-subject-note]');if(note){const subject=data.subjects.find(s=>s.id===note.dataset.subjectNote);if(subject){subject.notes=note.value;saveLocal();}}});
document.getElementById('subjectGrid').addEventListener('change',e=>{const note=e.target.closest('[data-subject-note]');if(note){const subject=data.subjects.find(s=>s.id===note.dataset.subjectNote);if(subject)persistSubjectDetails(subject);}});
document.getElementById('subjectGrid').addEventListener('keydown',e=>{const input=e.target.closest('[data-task-entry]');if(input&&e.key==='Enter'){e.preventDefault();addSubjectTask(input.dataset.taskEntry);}});
document.querySelectorAll('[data-period]').forEach(b => b.addEventListener('click', () => { period = b.dataset.period; renderLeaders(); }));
document.getElementById('saveProfileBtn').addEventListener('click', saveProfile);
document.getElementById('avatarPicker').addEventListener('click',async e=>{const b=e.target.closest('[data-avatar-choice]');if(!b)return;data.avatarChoice=b.dataset.avatarChoice;saveLocal();renderAccountAvatar();if(sbClient&&currentUser){const {data:userData,error}=await sbClient.auth.updateUser({data:{avatar_choice:data.avatarChoice}});if(error)showToast('تم تغيير الصورة على هذا الجهاز، لكن تعذرت مزامنتها.');else if(userData?.user)currentUser=userData.user;}if(sbClient&&currentUser){const {error}=await sbClient.from('profiles').upsert({id:currentUser.id,display_name:data.name,study_type:data.studyType,avatar_choice:data.avatarChoice,avatar_url:null},{onConflict:'id'});if(error)console.warn('avatar profile sync:',error.message);}showToast('تم تطبيق الشخصية الرمزية على حسابك.');});
document.querySelector('[data-avatar-google]').addEventListener('click',async()=>{data.avatarChoice='google';saveLocal();renderAccountAvatar();if(sbClient&&currentUser){await sbClient.auth.updateUser({data:{avatar_choice:'google'}});const {error}=await sbClient.from('profiles').upsert({id:currentUser.id,display_name:data.name,study_type:data.studyType,avatar_choice:'google',avatar_url:getGoogleAvatarUrl()||null},{onConflict:'id'});if(error)console.warn('Google avatar sync:',error.message);}showToast('تم اختيار صورة Google.');});
document.querySelectorAll('[data-friend-filter]').forEach(btn=>btn.addEventListener('click',()=>{friendFilter=btn.dataset.friendFilter;document.querySelectorAll('[data-friend-filter]').forEach(x=>x.classList.toggle('active',x===btn));renderFriendCards();}));
document.getElementById('refreshFriendsBtn').addEventListener('click',()=>refreshFriends());
document.getElementById('topUser').addEventListener('click',()=>showPage('account'));
document.getElementById('topAvatar').addEventListener('click',()=>showPage('account'));
document.getElementById('topAvatar').style.cursor='pointer';
document.getElementById('loginBtn').addEventListener('click', () => handleAuth('login'));
document.getElementById('signupBtn').addEventListener('click', () => handleAuth('signup'));
document.getElementById('googleLoginBtn').addEventListener('click', handleGoogleLogin);
document.getElementById('logoutBtn').addEventListener('click', logout);
document.getElementById('friendSearchBtn').addEventListener('click', searchStudents);
document.getElementById('friendSearchInput').addEventListener('keydown', e => { if (e.key === 'Enter') searchStudents(); });
document.getElementById('friendSearchResults').addEventListener('click', e => { const b=e.target.closest('[data-friend-add]'); if (b) sendFriendRequest(b.dataset.friendAdd); });
document.getElementById('friendRequests').addEventListener('click', e => { const a=e.target.closest('[data-friend-accept]'); const r=e.target.closest('[data-friend-reject]'); if (a) respondFriendRequest(a.dataset.friendAccept,true); if (r) respondFriendRequest(r.dataset.friendReject,false); });
document.getElementById('friendList').addEventListener('click', e => { const b=e.target.closest('[data-friend-profile]'); if (b) openFriendProfile(b.dataset.friendProfile); });
document.getElementById('friendProfileModal').addEventListener('click', e => { if (e.target.closest('[data-close-friend-profile]')) closeFriendProfile(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeFriendProfile(); });
document.getElementById('authPassword').addEventListener('keydown', e => { if (e.key === 'Enter') handleAuth('login'); });

initAppearanceSettings();
initAccountNavigation();


setInterval(() => {
  if(!data)return; if(data.running){const mode=getStudyMode();if(mode?.focus&&currentElapsed()>=mode.focus*60000)finishTimer(true);else syncTimer();}
  else if(data.breakRunning){const mode=getStudyMode();if(mode?.rest&&currentBreakElapsed()>=mode.rest*60000)endBreak();else syncTimer();}
}, 1000);
bootstrap();









