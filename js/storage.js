const SUPABASE_URL = 'https://geoaongoycllkdtilqzg.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_cvAAdsTcx81sKSkOBcNGOw_YpYkgT2f';

const sbClient = (window.supabase && SUPABASE_PUBLISHABLE_KEY && !SUPABASE_PUBLISHABLE_KEY.startsWith('PUT_YOUR'))
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
  : null;

let KEY = 'rafiq_v2_guest';
let period = 'day';
let toastTimer = null;
let currentUser = null;
let currentUsername = '';
let friendProfilesCache = [];
let friendFilter = 'all';
let presenceChannel = null;
let presenceHeartbeat = null;

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function normalizeSubjects(list) {
  if (!Array.isArray(list)) return [];
  return list.map((item, idx) => ({
    id: String(item.id || ('sub_' + Date.now() + '_' + idx)),
pending:!!item.pending,dirty:!!item.dirty,    name: String(item.name || 'مادة'),
    coverUrl: String(item.coverUrl || item.cover_url || ''),
    coverSource: String(item.coverSource || item.cover_source || ''),
    coverCredit: String(item.coverCredit || item.cover_credit || ''),
    coverOptions: Array.isArray(item.coverOptions) ? item.coverOptions : [],
    notes: String(item.notes || ''),
    tasks: Array.isArray(item.tasks) ? item.tasks.map(t => ({id:String(t.id || ('task_'+Math.random().toString(36).slice(2))),text:String(t.text || ''),done:!!t.done})) : [],
    totalMs: Number(item.totalMs) || 0,
    sessionCount: Number(item.sessionCount) || 0,
    elapsed: Number(item.elapsed) || 0,
    running: Boolean(item.running),
    startedAt: item.startedAt ? Number(item.startedAt) : null
  }));
}

function loadLocalData() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const now = Date.now();
      const d = {
        name: parsed.name || 'صديقي',
        studyType: parsed.studyType || '',
        shareSubject: Boolean(parsed.shareSubject),
        avatarChoice: parsed.avatarChoice || '',
        selectedSubjectId: parsed.selectedSubjectId || null,
        planner: parsed.planner && typeof parsed.planner==='object' ? {exams:Array.isArray(parsed.planner.exams)?parsed.planner.exams:[],flashcards:Array.isArray(parsed.planner.flashcards)?parsed.planner.flashcards:[],weeklyPlan:parsed.planner.weeklyPlan||{}} : {exams:[],flashcards:[],weeklyPlan:{}},
        studyMode: parsed.studyMode || 'pomodoro',
        breakRunning: Boolean(parsed.breakRunning),
        breakStartedAt: parsed.breakStartedAt ? Number(parsed.breakStartedAt) : null,
        breakElapsed: Number(parsed.breakElapsed) || 0,
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        subjects: normalizeSubjects(parsed.subjects),
        elapsed: Number(parsed.elapsed) || 0,
focusTask:parsed.focusTask||null,sessionId:parsed.sessionId, firstStart:parsed.firstStart, plannerDirty:!!parsed.plannerDirty,        running: Boolean(parsed.running),
        startedAt: parsed.startedAt ? Number(parsed.startedAt) : null
      };
      if (d.running && d.startedAt) { d.elapsed += Math.max(0, now - d.startedAt); d.startedAt = now; }
      if (d.breakRunning && d.breakStartedAt) { d.breakElapsed += Math.max(0, now - d.breakStartedAt); d.breakStartedAt = now; }
      return d;
    }
  } catch (e) {}
  return { name: 'صديقي', studyType: '', shareSubject: false, avatarChoice: '', selectedSubjectId: null, planner:{exams:[],flashcards:[],weeklyPlan:{}}, studyMode:'pomodoro', breakRunning:false, breakStartedAt:null, breakElapsed:0, sessions: [], subjects: [], elapsed: 0, running: false, startedAt: null };
}

let data;
function saveLocal() {
 try {localStorage.setItem(KEY,JSON.stringify(data));return true}
 catch {setSyncStatus('تعذر الحفظ على الجهاز',false); showToast('تعذر الحفظ المحلي. تحقق من مساحة التخزين.');return false}
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function fmt(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(x => String(x).padStart(2, '0')).join(':');
}

function duration(ms) {
  const m = Math.floor(Math.max(0, ms) / 60000);
  const h = Math.floor(m / 60);
  return h ? `${h} س ${m % 60} د` : `${m} د`;
}

const byId=id=>document.getElementById(id);
