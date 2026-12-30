async function renderLeaders() {
  const labels = { day: 'اليوم', week: 'الأسبوع', month: 'الشهر' };
  document.querySelectorAll('[data-period]').forEach(b => b.classList.toggle('active', b.dataset.period === period));
  document.getElementById('leaderPeriodLabel').textContent = 'ترتيب ' + labels[period];
  const list = document.getElementById('leaderList');
  if (sbClient && currentUser) {
    list.innerHTML = '<div class="empty">جاري تحميل ترتيب الأصدقاء…</div>';
    const {data:rows,error}=await sbClient.rpc('friend_totals',{p_period:period,p_zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});
    if (!error && Array.isArray(rows)) {
      list.innerHTML = rows.length ? rows.map((r,i) => {
        const name = r.display_name || r.username || (r.user_id === currentUser.id ? data.name : 'طالب');
        const ms = Number(r.total_ms ?? r.study_ms ?? r.duration_ms ?? 0);
        const rank = r.rank_position || r.rank || (i+1);
        return `<div class="rank"><div class="rank-num">${rank}</div><div class="rank-name">${escapeHtml(name)}${r.user_id === currentUser.id ? ' (أنت)' : ''}</div><div class="rank-time">${duration(ms)}</div></div>`;
      }).join('') : '<div class="empty">ابدأ بإضافة أصدقائك لتظهر المنافسة هنا.</div>';
      return;
    }
    list.innerHTML = `<div class="empty">تعذر تحميل الترتيب: ${escapeHtml(error?.message || 'استجابة غير متوقعة')}</div>`;
    return;
  }
  const filter = period === 'day' ? isToday : period === 'week' ? inThisWeek : inThisMonth;
  list.innerHTML = `<div class="rank"><div class="rank-num">👤</div><div class="rank-name">${escapeHtml(data.name || 'أنت')}</div><div class="rank-time">${duration(sumSessions(filter))}</div></div><div class="muted">سجّل الدخول لعرض ترتيبك مع الأصدقاء.</div>`;
}

function renderProfileFields() {
  document.getElementById('nameInput').value = data.name === 'صديقي' ? '' : data.name;
  const types=byId('studyTypeInput'),custom=byId('customType');
  types.value=data.studyType||'';
  custom.hidden=!data.studyType||!!types.value;
  custom.value=custom.hidden?'':data.studyType;
  if(!custom.hidden)types.value='__other';
  document.getElementById('usernameInput').value = currentUsername || '';
  document.getElementById('shareSubjectInput').checked = !!data.shareSubject;
  const display = document.getElementById('profileDisplayName'); if (display) display.textContent = data.name || 'صديقي';
  const study = document.getElementById('profileStudyLabel'); if (study) study.textContent = data.studyType || 'أضف تخصصك الدراسي';
  const handle = document.getElementById('profileHandle'); if (handle) handle.textContent = currentUsername ? '@' + currentUsername : 'لم تضف اسم مستخدم بعد';
  renderAccountAvatar();
}
function getGoogleAvatarUrl(){
  const meta = currentUser?.user_metadata || {};
  const candidate = meta.avatar_url || meta.picture || meta.photo_url || '';
  return /^https:\/\//i.test(candidate) ? candidate : '';
}
const LEGACY_AVATARS = ['📘','🎓','🧠','🚀','🌙','⚡','🦊','🐼'];
function getAvatarImageUrl(choice, googleUrl='') {
  if(choice === 'google') return googleUrl || '';
  if(!choice || LEGACY_AVATARS.includes(choice)) return '';
  const allowedSeeds=['Felix','Aneka','Jasper','Mimi','Oliver','Luna','Kai','Nala'];
  if(!allowedSeeds.includes(choice)) return '';
  const backgrounds={Felix:'b6e3f4',Aneka:'c0aede',Jasper:'d1d4f9',Mimi:'ffd5dc',Oliver:'ffdfbf',Luna:'c0f0d8',Kai:'ffe6a8',Nala:'d8d7ff'};
  return `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(choice)}&backgroundColor=${backgrounds[choice]}`;
}
function avatarMarkup(choice, googleUrl, fallback='ر', className='') {
  const url=getAvatarImageUrl(choice,googleUrl);
  if(url) return `<img class="${className}" src="${escapeHtml(url)}" alt="الصورة الشخصية" referrerpolicy="no-referrer" onerror="this.replaceWith(document.createTextNode('${escapeHtml(fallback)}'))">`;
  const emoji=LEGACY_AVATARS.includes(choice) ? choice : fallback;
  return `<span class="avatar-emoji">${escapeHtml(emoji)}</span>`;
}
function renderAccountAvatar(){
  const googlePhoto = getGoogleAvatarUrl();
  const chosenAvatar = data.avatarChoice || currentUser?.user_metadata?.avatar_choice || '';
  const effectiveChoice = chosenAvatar || (googlePhoto ? 'google' : '');
  ['profileAvatar','topAvatar'].forEach(id=>{
    const el=document.getElementById(id); if(!el) return;
    el.innerHTML = avatarMarkup(effectiveChoice,googlePhoto,data.name?.trim()?.charAt(0)||'ر');
    el.classList.toggle('has-photo',!!getAvatarImageUrl(effectiveChoice,googlePhoto));
  });
  document.querySelectorAll('[data-avatar-choice]').forEach(btn=>btn.classList.toggle('active',btn.dataset.avatarChoice===chosenAvatar));
  const googleBtn=document.querySelector('[data-avatar-google]');
  if(googleBtn){
    googleBtn.hidden=!googlePhoto;
    googleBtn.classList.toggle('active',effectiveChoice==='google');
    const preview=document.getElementById('googleAvatarPreview');
    if(preview && googlePhoto) preview.innerHTML=`<img src="${escapeHtml(googlePhoto)}" alt="صورة Google" referrerpolicy="no-referrer" onerror="this.remove()">`;
  }
  const note=document.getElementById('avatarSourceNote');
  if(note) note.textContent=googlePhoto ? 'اختر شخصية كرتونية أو استخدم صورة Google. اختيارك يظهر في حسابك.' : 'اختر شخصية كرتونية تظهر في ملفك والشريط العلوي.';
}
function renderAll() {
  document.getElementById('welcomeName').textContent = data.name || 'صديقي';
  const brandName=document.getElementById('topBrandName'); if(brandName) brandName.textContent=data.name || 'صديقي';
  const topUser=document.getElementById('topUser'); if(topUser) topUser.textContent='👤 حسابي';
  renderAccountAvatar();
  renderPlanner();
  document.getElementById('todayLabel').textContent = new Date().toLocaleDateString('ar-IQ', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  syncTimer(); renderStats(); renderSubjects(); renderLeaders();
}
function setSyncStatus(message, ok = true) {
  const el = document.getElementById('syncStatus'); el.textContent = message;
  el.style.borderColor = ok ? '#2c4968' : '#713b43';
  el.style.color = ok ? '#b9d5f4' : '#ffb3b3';
}
function validUuid(value) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || '')); }

async function addSubject() {
  const input = document.getElementById('newSubjectInput');
  const name = input.value.trim();
  if (!name) { showToast('اكتب اسم المادة أولاً.'); input.focus(); return; }
  if (data.subjects.some(s => s.name.toLowerCase() === name.toLowerCase())) { showToast('هذه المادة موجودة بالفعل.'); return; }
  const item = { id: crypto.randomUUID(),pending:!!currentUser, name, coverUrl:'', coverOptions:[], notes:'', tasks:[], totalMs:0, sessionCount:0, elapsed:0, running:false, startedAt:null };
  data.subjects.push(item);
  if(!data.running&&!data.elapsed)data.selectedSubjectId=item.id;
  saveLocal();input.value='';renderAll();showToast('أضيفت المادة.');if(currentUser)await flushPending();





}

async function deleteSubject(id) {
if(id===data.selectedSubjectId&&(data.running||data.elapsed))return showToast('أنهِ الجلسة قبل حذف المادة');  const subject = data.subjects.find(s => s.id === id); if (!subject) return;
  if (!confirm('تحذف مادة «' + subject.name + '»؟')) return;
  if (sbClient && currentUser && validUuid(id)) {
    const { error } = await sbClient.from('subjects').delete().eq('id', id).eq('user_id', currentUser.id);
    if (error) { showToast('تعذر حذف المادة من السحابة: ' + error.message); return; }
  }
data.sessions.forEach(x=>{if(!x.cloudId&&x.subjectId===id)x.subjectId=null});  data.subjects = data.subjects.filter(s => s.id !== id);
  if (data.selectedSubjectId === id) data.selectedSubjectId = null;
  saveLocal(); renderAll(); showToast('تم حذف المادة.');
}

async function saveProfile() {
  const name = document.getElementById('nameInput').value.trim();
  const choice=byId('studyTypeInput').value;
  const studyType=choice==='__other'?byId('customType').value.trim():choice;
  if(choice==='__other'&&!studyType){byId('customType').focus();return showToast('اكتب تخصصك')}
  const username = document.getElementById('usernameInput').value.trim().toLowerCase();
  const shareSubject = document.getElementById('shareSubjectInput').checked;
  if (username && !/^[a-z0-9_]{3,24}$/.test(username)) { showToast('اسم المستخدم: 3-24 حرفاً إنجليزياً أو رقماً أو _.'); return; }
  if (!name) { showToast('اكتب اسمك أولاً.'); return; }
  data.name = name; data.studyType = studyType; data.shareSubject = shareSubject; saveLocal(); renderAll(); renderProfileFields();
  if (sbClient && currentUser) {
    const profilePayload = { id: currentUser.id, display_name: name, study_type: studyType, avatar_choice: data.avatarChoice || (getGoogleAvatarUrl() ? 'google' : null), avatar_url: (data.avatarChoice === 'google' || (!data.avatarChoice && getGoogleAvatarUrl())) ? getGoogleAvatarUrl() : null };
    if (username) profilePayload.username = username;
    const { error } = await sbClient.from('profiles').upsert(profilePayload, { onConflict:'id' });
    if (error) { showToast('تعذر حفظ الملف الشخصي: ' + error.message); return; }
    currentUsername = username; renderProfileFields();
  }
  if (sbClient && currentUser) {
    const presenceError = await updatePresence();
    if (presenceError) { showToast('حُفظ الملف، لكن تعذر حفظ مشاركة المادة: ' + presenceError.message); return; }
  }
  showToast('تم حفظ بياناتك ومشاركة المادة بنجاح.');
}

