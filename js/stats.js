function isToday(date) {
  const d = new Date(date), n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}
function startOfWeek(date = new Date()) {
  const d = new Date(date); d.setHours(0,0,0,0);
  d.setDate(d.getDate() - d.getDay()); return d;
}
const STREAK_MIN_DURATION_MS = 5 * 60 * 1000;
function localDayKey(value) {
  const parts = new Intl.DateTimeFormat('en-CA', { year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(new Date(value));
  const get = type => parts.find(p => p.type === type)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
function shiftDayKey(key, amount) {
  const [y,m,d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y,m-1,d + amount,12));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`;
}
function getStreakInfo() {
  const qualifyingSessions = data.sessions.filter(s => Number(s.duration) >= STREAK_MIN_DURATION_MS);
  const days = new Set(qualifyingSessions.map(s => localDayKey(s.date)));
  const todayKey = localDayKey(new Date());
  const yesterdayKey = shiftDayKey(todayKey, -1);
  let cursor = days.has(todayKey) ? todayKey : yesterdayKey;
  let current = 0;
  while (days.has(cursor)) { current++; cursor = shiftDayKey(cursor, -1); }
  const sorted = [...days].sort(); let best = 0, run = 0, previous = null;
  sorted.forEach(key => {
    const [y,m,d] = key.split('-').map(Number);
    const ordinal = Date.UTC(y,m-1,d);
    run = previous !== null && ordinal - previous === 86400000 ? run + 1 : 1;
    best = Math.max(best, run); previous = ordinal;
  });
  return { current, best, studiedToday:days.has(todayKey), days, todayKey, minMinutes:STREAK_MIN_DURATION_MS/60000 };
}
function inThisWeek(date) { return new Date(date) >= startOfWeek(); }
function inThisMonth(date) {
  const d = new Date(date), n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
}
function sumSessions(filterFn) {
  return data.sessions.reduce((sum, s) => sum + (filterFn(s.date) ? Number(s.duration) || 0 : 0), 0);
}
function renderStats() {
  const day = sumSessions(isToday), week = sumSessions(inThisWeek), month = sumSessions(inThisMonth);
  document.getElementById('todayHours').textContent = duration(day);
  document.getElementById('weekHours').textContent = duration(week);
  document.getElementById('sumDay').textContent = duration(day);
  document.getElementById('sumWeek').textContent = duration(week);
  document.getElementById('sumMonth').textContent = duration(month);
  document.getElementById('sessionCount').textContent = data.sessions.length;
  const selected = data.subjects.find(s => s.id === data.selectedSubjectId);
  document.getElementById('selectedSubjectHome').textContent = selected ? selected.name : 'لا توجد';
  document.getElementById('myRank').textContent = '—';
  renderStreak(); renderAchievements(); renderWeeklyChart(); renderStudyCalendar();
  const list = document.getElementById('sessionList');
  const recent = [...data.sessions].sort((a,b) => new Date(b.date) - new Date(a.date)).slice(0,8);
  if (!recent.length) { list.className = 'empty'; list.textContent = 'ما عندك جلسات مسجلة بعد. ابدأ أول جلسة من الرئيسية!'; }
  else {
    list.className = 'rank-list';
    list.innerHTML = recent.map(s => `<div class="rank"><div class="rank-name"><strong>${escapeHtml(s.subjectName || 'جلسة دراسة')}</strong><div class="muted">${new Date(s.date).toLocaleString('ar-IQ')}</div></div><div class="rank-time">${escapeHtml(duration(s.duration || 0))}</div></div>`).join('');
  }
}
function renderStreak() {
  const info = getStreakInfo();
  const count = document.getElementById('streakCount');
  const best = document.getElementById('bestStreak');
  const message = document.getElementById('streakMessage');
  const timer = document.getElementById('timerStreak');
  if (count) count.textContent = info.current;
  if (best) best.textContent = `${info.best} ${info.best === 1 ? 'يوم' : 'أيام'}`;
  if (message) message.textContent = info.studiedToday ? 'تم تسجيل إنجاز اليوم. نراك غداً للحفاظ على السلسلة.' : info.current ? `أكمل جلسة ${info.minMinutes} دقائق قبل نهاية اليوم حتى تحافظ على الستريك.` : `أكمل جلسة ${info.minMinutes} دقائق لتبدأ سلسلة أيامك.`;
  if (timer) timer.textContent = `${info.current} ${info.current === 1 ? 'يوم' : 'أيام'}`;
  const card = document.getElementById('streakCard');
  if (card) card.classList.toggle('streak-active', info.current > 0);
}
function renderAchievements() {
  const host = document.getElementById('achievementList'); if (!host) return;
  const items=achievements();
  host.innerHTML = items.map(x=>`<div class="achievement-chip ${x.earned?'earned':''}"><span class="achievement-icon">${x.icon}</span><span><b>${x.title}</b><small>${x.earned?'تم فتح الشارة':x.hint}</small></span></div>`).join('');
}
function achievements(){
  const totalMs = data.sessions.reduce((sum,s) => sum + (Number(s.duration)||0),0);
  const info = getStreakInfo();
  const items = [
    {icon:'🌱',title:'أول جلسة',hint:'أكمل أول جلسة',earned:data.sessions.length>=1},
    {icon:'📚',title:'طالب ملتزم',hint:'5 جلسات مكتملة',earned:data.sessions.length>=5},
    {icon:'⏳',title:'عشر ساعات',hint:'10 ساعات دراسة',earned:totalMs>=10*3600000},
    {icon:'🔥',title:'أسبوع متواصل',hint:'7 أيام متتالية',earned:info.best>=7}
  ];
  return items;
}

function renderWeeklyChart() {
  const host = document.getElementById('weeklyChart'); if (!host) return;
  const names = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const start = startOfWeek();
  const values = names.map((name,i) => {
    const date = new Date(start); date.setDate(start.getDate()+i);
    const key = localDayKey(date);
    const ms = data.sessions.reduce((sum,s) => sum + (localDayKey(s.date) === key ? Number(s.duration)||0 : 0),0);
    return { name, date, ms, today:isToday(date) };
  });
  const max = Math.max(1,...values.map(x=>x.ms));
  host.innerHTML = values.map(x => `<div class="week-bar ${x.today?'today':''}" title="${x.name}: ${escapeHtml(duration(x.ms))}"><span class="week-bar-value">${x.ms ? escapeHtml(duration(x.ms)) : '—'}</span><div class="week-bar-track"><div class="week-bar-fill" style="height:${x.ms ? Math.max(5,Math.round(x.ms/max*100)) : 3}%"></div></div><span class="week-bar-label">${x.name}</span></div>`).join('');
}
function renderStudyCalendar() {
  const host = document.getElementById('studyCalendar'); if (!host) return;
  const now = new Date(), year = now.getFullYear(), month = now.getMonth();
  const monthName = now.toLocaleDateString('ar-IQ',{month:'long',year:'numeric'});
  document.getElementById('calendarMonth').textContent = monthName;
  const names = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const first = new Date(year,month,1).getDay(), total = new Date(year,month+1,0).getDate();
  const active = getStreakInfo().days;
  let html = names.map(n=>`<div class="calendar-weekday">${n}</div>`).join('');
  for (let i=0;i<first;i++) html += '<div class="calendar-day empty-day"></div>';
  for (let day=1;day<=total;day++) {
    const date = new Date(year,month,day), key = localDayKey(date);
    const classes = ['calendar-day'];
    if (active.has(key)) classes.push('active-day');
    if (isToday(date)) classes.push('today-day');
    html += `<div class="${classes.join(' ')}" title="${date.toLocaleDateString('ar-IQ')}">${day}</div>`;
  }
  host.innerHTML = html;
}

