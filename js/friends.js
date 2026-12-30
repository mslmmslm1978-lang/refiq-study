async function updatePresence() {
  if (!sbClient || !currentUser) return;
  const subject = data.subjects.find(x => x.id === data.selectedSubjectId);
  const { error } = await sbClient.from('study_presence').upsert({
    user_id: currentUser.id, is_studying: !!data.running,
    subject_name: data.running&&data.shareSubject?subject?.name||null:null, share_subject: !!data.shareSubject,
    last_seen: new Date().toISOString()
  }, { onConflict:'user_id' });
  if (error) console.warn('presence:', error.message);
  return error || null;
}
function startPresenceHeartbeat() {
  stopPresenceHeartbeat();
  presenceHeartbeat = setInterval(() => { updatePresence(); }, 30000);
}
function stopPresenceHeartbeat() {
  if (presenceHeartbeat) clearInterval(presenceHeartbeat);
  presenceHeartbeat = null;
}
function startFriendLiveUpdates(){
  if(!sbClient || !currentUser) return;
  if(presenceChannel) sbClient.removeChannel(presenceChannel);
  presenceChannel=sbClient.channel('rafiq-friend-presence-'+currentUser.id)
    .on('postgres_changes',{event:'*',schema:'public',table:'study_presence'},({new:row})=>{
      const friend=friendProfilesCache.find(f=>f.user_id===row?.user_id);
      if(friend){Object.assign(friend,row);renderFriendCards()}
    }).subscribe();


}
setInterval(()=>{
  if(!document.hidden&&currentUser && document.getElementById('friendsPage')?.classList.contains('active')) refreshFriends();
},60000);
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && currentUser){ updatePresence(); if(document.getElementById('friendsPage')?.classList.contains('active')) refreshFriends(); }
});
function isFriendOnline(friend) {
const age=Date.now()-Date.parse(friend.last_seen);return age>=-30000&&age<90000;
}
function renderFriendCards() {
  const host=document.getElementById('friendList');
  const count=document.getElementById('friendCount');
  const onlineCount=friendProfilesCache.filter(isFriendOnline).length;
  if(count) count.textContent=`${friendProfilesCache.length} صديق · ${onlineCount} متصل الآن`;
  let friends=friendProfilesCache;
  if(friendFilter==='online') friends=friends.filter(isFriendOnline);
  if(friendFilter==='studying') friends=friends.filter(f=>isFriendOnline(f)&&f.is_studying===true);
  host.className='friend-grid';
  host.innerHTML=friends.length ? friends.map(f=>{
    const originalIndex=friendProfilesCache.indexOf(f);
    const name=f.display_name || f.username || 'طالب';
    const online=isFriendOnline(f), studying=online&&f.is_studying===true;
    const status=studying?'يدرس الآن':online?'متصل الآن':'غير متصل';
    const statusClass=studying?'studying':online?'online':'';
    const studyType=f.study_type || f.studyType || 'التخصص غير محدد';
    const sharedSubject=f.share_subject && f.subject_name ? ` · ${escapeHtml(f.subject_name)}` : '';
    const avatar=avatarMarkup(f.avatar_choice||'',f.avatar_url||'',name.trim().charAt(0)||'ر');
    return `<article class="friend-card"><div class="friend-card-top"><div class="friend-avatar">${avatar}</div></div><div class="friend-card-info"><strong>${escapeHtml(name)}</strong><small>@${escapeHtml(f.username||'student')}</small><span class="friend-study-type">🎓 ${escapeHtml(studyType)}</span></div><div class="friend-card-footer"><span class="friend-status ${statusClass}">${status}</span><button class="btn-xs primary-xs" type="button" data-friend-profile="${originalIndex}">عرض الملف الشخصي ←</button><button class="btn-xs" data-remove="${f.user_id}">إزالة</button><button class="btn-xs" data-block="${f.user_id}">حظر</button></div></article>`;
  }).join('') : `<div class="empty" style="grid-column:1/-1">${friendProfilesCache.length?'لا يوجد أصدقاء ضمن هذا التصنيف.':'ما عندك أصدقاء بعد. ابحث عن زملائك وأضفهم.'}</div>`;
}
async function refreshFriends() {
  const searchBox = document.getElementById('friendSearchResults');
  if (!currentUser) {
    document.getElementById('friendList').textContent = 'سجّل الدخول لعرض أصدقائك.';
    document.getElementById('friendRequests').textContent = 'سجّل الدخول لعرض الطلبات.';
    searchBox.textContent = 'سجّل الدخول أولاً للبحث عن الطلاب.';
    return;
  }
  try {
    const [friendsRes, requestsRes] = await Promise.all([
      sbClient.rpc('get_friend_public_profiles'), sbClient.rpc('get_friend_requests')
    ]);
    if (friendsRes.error) throw friendsRes.error;
    if (requestsRes.error) throw requestsRes.error;
    let friends = Array.isArray(friendsRes.data) ? friendsRes.data : [];
    const friendIds = friends.map(f=>f.user_id).filter(validUuid);
    if (friendIds.length) {
      const {data:presenceRows,error:presenceReadError} = await sbClient.from('study_presence').select('user_id,is_studying,subject_name,share_subject,last_seen').in('user_id',friendIds);
      if(presenceReadError) console.warn('friend presence read:',presenceReadError.message);
      const presences = new Map((presenceRows || []).map(x=>[x.user_id,x]));
      friends = friends.map(f=>({...f,...(presences.get(f.user_id)||{}),user_id:f.user_id}));
    }
    friendProfilesCache = friends;
    renderFriendCards(); renderRelations();
    const requests = Array.isArray(requestsRes.data) ? requestsRes.data : [];
    byId("requestsCount").textContent=requests.length||"";
    const requestHost=document.getElementById('friendRequests');
    requestHost.className='friend-request-list';
    requestHost.innerHTML = requests.length ? requests.map(r=>{
      const name=r.display_name || r.username || 'طالب';
      return `<div class="friend-request-card"><div class="friend-avatar">${escapeHtml(name.trim().charAt(0)||'ر')}</div><div class="friend-card-info"><strong>${escapeHtml(name)}</strong><small>@${escapeHtml(r.username||'')}</small></div><div class="friend-request-actions"><button class="btn-xs primary-xs" data-friend-accept="${escapeHtml(r.request_id||r.id)}">قبول</button><button class="btn-xs" data-friend-reject="${escapeHtml(r.request_id||r.id)}">رفض</button></div></div>`;
    }).join('') : '<div class="empty" style="grid-column:1/-1">لا توجد طلبات واردة حالياً.</div>';
  } catch (e) {
    document.getElementById('friendList').textContent = 'تعذر تحميل الأصدقاء: ' + e.message;
    document.getElementById('friendRequests').textContent = 'تعذر تحميل الطلبات: ' + e.message;
  }
}
function openFriendProfile(index) {
  const f = friendProfilesCache[Number(index)]; if (!f) return;
  const name = f.display_name || f.username || 'طالب';
  const online = isFriendOnline(f);
  const studying = online && f.is_studying === true;
  const sharedSubject = studying && !!(f.share_subject && f.subject_name);
  const avatar=document.getElementById('friendProfileAvatar');
  avatar.innerHTML=avatarMarkup(f.avatar_choice||'',f.avatar_url||'',name.trim().charAt(0)||'ر');
  document.getElementById('friendProfileName').textContent = name;
  document.getElementById('friendProfileHandle').textContent = f.username ? '@'+f.username : 'لا يوجد اسم مستخدم';
  document.getElementById('friendProfileStudy').textContent = f.study_type || f.studyType || 'غير محدد';
  document.getElementById('friendProfileStatus').textContent = studying ? 'يدرس الآن' : online ? 'متصل' : 'غير متصل';
  document.getElementById('friendProfileSubjectRow').hidden = !sharedSubject;
  document.getElementById('friendProfileSubject').textContent = sharedSubject ? f.subject_name : '';
  document.getElementById('friendProfileModal').hidden = false;
}
function closeFriendProfile() { document.getElementById('friendProfileModal').hidden = true; }

async function searchStudents() {
  const q = document.getElementById('friendSearchInput').value.trim().toLowerCase();
  const out = document.getElementById('friendSearchResults');
  if (!currentUser) { out.textContent = 'سجّل الدخول أولاً.'; return; }
  if (!/^[a-z0-9_]{3,24}$/.test(q)) { out.textContent = 'اكتب اسم مستخدم صحيحاً (3 أحرف على الأقل).'; return; }
  out.textContent = 'جاري البحث…';
  const { data: rows, error } = await sbClient.rpc('search_students', { p_username:q });
  if (error) { out.textContent = 'تعذر البحث: ' + error.message; return; }
  const results = Array.isArray(rows) ? rows : [];
  out.innerHTML = results.length ? results.map(x => `<div class="friend-search-result"><div class="friend-avatar">${escapeHtml((x.display_name||x.username||'ط').trim().charAt(0))}</div><div class="friend-card-info"><strong>${escapeHtml(x.display_name || x.username)}</strong><small>@${escapeHtml(x.username)}</small></div><button class="btn-xs primary-xs" data-friend-add="${escapeHtml(x.user_id || x.id)}">إضافة</button><button class="btn-xs" data-block="${escapeHtml(x.user_id)}">حظر</button></div>`).join('') : '<div class="empty">ما لقينا طالب بهذا الاسم.</div>';
}
async function sendFriendRequest(userId) {
  if (!validUuid(userId) || !currentUser) return;
  await sbClient.from('friendships').delete().eq('status','rejected').or('requester_id.eq.'+userId+',addressee_id.eq.'+userId);
  const { error } = await sbClient.from('friendships').insert({ requester_id:currentUser.id, addressee_id:userId, status:'pending' });
  if (error) showToast('تعذر إرسال الطلب: ' + error.message);
  else { showToast('تم إرسال طلب الصداقة.'); searchStudents();renderRelations(); }
}
async function respondFriendRequest(requestId, accept) {
  const { error } = await sbClient.from('friendships').update({ status:accept?'accepted':'rejected' }).eq('id',requestId).eq('addressee_id',currentUser.id);
  if (error) showToast('تعذر تحديث الطلب: ' + error.message);
  else { showToast(accept?'تم قبول طلب الصداقة.':'تم رفض الطلب.'); refreshFriends(); }
}


async function renderRelations(){
  if(!currentUser)return;
  const {data:rows,error}=await sbClient.rpc('my_relations');
  const host=byId('relations');host.replaceChildren();
  if(error){host.textContent='تعذر تحميل الطلبات المرسلة والمحظورين';return}
  for(const row of rows||[]){
    const sent=row.kind==='sent';
    relationButton(host,(sent?'إلغاء طلب · ':'إلغاء الحظر · ')+row.label,sent?'cancel':'unblock',row.item_id);
  }
}
function relationButton(host,label,action,id){
  const b=document.createElement('button');b.className='btn-xs';b.dataset[action]=id;b.textContent=label;host.append(b);
}
byId('friendsPage').addEventListener('click',async e=>{
  const b=e.target.closest('[data-remove],[data-block],[data-cancel],[data-unblock]');
  if(!b||!currentUser)return;
  const {remove,block,cancel,unblock}=b.dataset;
  if(!confirm(block?'الحظر ينهي الصداقة ويمنع الطلبات. متابعة؟':'تأكيد الإجراء؟'))return;
  b.disabled=true;
  const {error}=await (block?sbClient.from('student_blocks').insert({target_id:block}):
    unblock?sbClient.from('student_blocks').delete().eq('target_id',unblock):
    cancel?sbClient.from('friendships').delete().eq('id',cancel).eq('status','pending'):
    sbClient.from('friendships').delete().eq('status','accepted').or('requester_id.eq.'+remove+',addressee_id.eq.'+remove));
  b.disabled=false;
  if(error)return showToast('تعذر إكمال الإجراء');
  byId('friendSearchResults').replaceChildren();closeFriendProfile();refreshFriends();renderLeaders();
});
