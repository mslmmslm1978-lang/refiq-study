async function loadCloudData() {
  if (!sbClient || !currentUser) return;
  setSyncStatus('جاري المزامنة…');
  try {
    const [profileRes, subjectsRes, sessionsRes] = await Promise.all([
      sbClient.from('profiles').select('display_name,study_type,username,avatar_choice,avatar_url').eq('id', currentUser.id).maybeSingle(),
      sbClient.from('subjects').select('id,name,cover_url,cover_source,cover_credit,notes,tasks').eq('user_id', currentUser.id).order('name'),
      historyPages()
    ]);
    if (profileRes.error) throw profileRes.error;
    if (subjectsRes.error) throw subjectsRes.error;
    if (sessionsRes.error) throw sessionsRes.error;
    if (profileRes.data) {
      data.name = profileRes.data.display_name || data.name;
      data.studyType = profileRes.data.study_type || data.studyType;
      data.avatarChoice = profileRes.data.avatar_choice || data.avatarChoice || '';
      if(profileRes.data.avatar_url && currentUser?.user_metadata) currentUser.user_metadata.avatar_url = profileRes.data.avatar_url;
      currentUsername = profileRes.data.username || '';
    }
    const ownPresenceRes = await sbClient.from('study_presence').select('share_subject').eq('user_id', currentUser.id).maybeSingle();
    if (!ownPresenceRes.error && ownPresenceRes.data) data.shareSubject = !!ownPresenceRes.data.share_subject;
    if (subjectsRes.data) {
      const localById = new Map(data.subjects.map(s => [s.id, s]));
      const cloudSubjects = subjectsRes.data.map(s => {
        const old = localById.get(s.id);
        return { id:s.id, name:s.name, coverUrl:s.cover_url || old?.coverUrl || '', coverSource:s.cover_source || old?.coverSource || '', coverCredit:s.cover_credit || old?.coverCredit || '', coverOptions:old?.coverOptions || [], dirty:old?.dirty,notes:old?.dirty?old.notes:s.notes ?? old?.notes ?? '', tasks:old?.dirty?old.tasks:Array.isArray(s.tasks)?s.tasks:(old?.tasks||[]), totalMs:old?.totalMs || 0, sessionCount:old?.sessionCount || 0, elapsed:0, running:false, startedAt:null };
      });
      const localOnly = data.subjects.filter(s => s.pending&&!cloudSubjects.some(x=>x.id===s.id));
      data.subjects = [...cloudSubjects, ...localOnly];
    }
    if (sessionsRes.data) {
      const cloudSessions = sessionsRes.data.map(s => {
        const subject = data.subjects.find(x => x.id === s.subject_id);
        return { date:s.started_at, duration:(Number(s.duration_seconds) || 0) * 1000, subjectId:s.subject_id, subjectName:subject?.name || 'جلسة دراسة', cloudId:s.id };
      });
      const cloudIds = new Set(cloudSessions.map(s => String(s.cloudId)));
      const localOnly = data.sessions.filter(s => !s.cloudId&&!cloudIds.has(s.clientId));
data.sessions=[...cloudSessions,...localOnly];
      data.subjects.forEach(sub => {
        const related = data.sessions.filter(s => s.subjectId === sub.id);
         { sub.totalMs = related.reduce((a,s) => a + s.duration, 0); sub.sessionCount = related.length; }
      });
    }
    await loadPlannerFromCloud();
    if (!data.running&&!data.elapsed&&!data.subjects.some(s => s.id === data.selectedSubjectId)) data.selectedSubjectId = data.subjects[0]?.id || null;
    saveLocal(); renderAll(); renderProfileFields(); setSyncStatus('متصل ومتزامن'); await updatePresence(); startPresenceHeartbeat(); startFriendLiveUpdates(); await flushPending();
  } catch (error) {
    setSyncStatus('تعذرت المزامنة', false); showToast('خطأ في تحميل بيانات الحساب: ' + (error.message || error));
  }
}

async function handleAuth(mode) {
  if (!sbClient) { showToast('اتصال Supabase غير جاهز. تحقق من رابط المشروع والمفتاح.'); return; }
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  if (!email || !password) { showToast('أدخل البريد الإلكتروني وكلمة المرور.'); return; }
  if (password.length < 6) { showToast('كلمة المرور يجب أن تكون 6 أحرف على الأقل.'); return; }
  const button = document.getElementById(mode === 'login' ? 'loginBtn' : 'signupBtn');
  button.disabled = true; const oldText = button.textContent; button.textContent = 'يرجى الانتظار…';
  try {
    const result = mode === 'login'
      ? await sbClient.auth.signInWithPassword({ email, password })
      : await sbClient.auth.signUp({ email, password });
    if (result.error) throw result.error;
    if (result.data.session) {
       showToast(mode === 'login' ? 'تم تسجيل الدخول بنجاح.' : 'تم إنشاء الحساب بنجاح.');
    } else {
      showToast('تم إرسال رسالة تأكيد إلى بريدك الإلكتروني. أكّد الحساب ثم سجّل الدخول.');
    }
  } catch (error) { showToast('تعذر إكمال العملية: ' + (error.message || error)); }
  finally { button.disabled = false; button.textContent = oldText; }
}

function updateAuthUI() {
  const signed = !!currentUser;
  document.getElementById('authSection').style.display = signed ? 'none' : 'grid';
  document.getElementById('signedInInfo').style.display = signed ? 'block' : 'none';
  document.getElementById('authUserEmail').textContent = signed ? currentUser.email : '';
  document.getElementById('logoutBtn').hidden = !signed;
  renderAccountAvatar();
  setSyncStatus(signed ? 'حساب متصل' : 'وضع محلي', true);
}
async function logout() {
  if (sbClient && currentUser) {
    await sbClient.from('study_presence').upsert({user_id:currentUser.id,is_studying:false,subject_name:null,last_seen:new Date(Date.now()-120000).toISOString(),share_subject:!!data.shareSubject},{onConflict:'user_id'});
    if(presenceChannel){ await sbClient.removeChannel(presenceChannel); presenceChannel=null; }
    const { error } = await sbClient.auth.signOut();
    if (error) { showToast('تعذر تسجيل الخروج: ' + error.message); return; }
  }
  stopPresenceHeartbeat();
location.reload();
}

