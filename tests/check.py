from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium')
 t=b.new_page()
 errors=[]
 t.on("pageerror",lambda e:(print(e),errors.append(e)))
 def route(r):
  u=urlparse(r.request.url)
  if u.hostname!='test.invalid':return r.abort()
  r.fulfill(path=root/(u.path.strip('/') or 'index.html'))
 t.route("**/*",route)
 t.goto('https://test.invalid/')
 ev=t.evaluate
 assert ev('!!data')
 for w in [320,390,768,1366]:
  t.set_viewport_size(dict(width=w,height=800))
  assert ev('''()=>[...document.querySelectorAll(".page[id]")].every(el=>{showPage(el.id);return document.documentElement.scrollWidth<=innerWidth})'''),w
 ev("""async()=>{byId('newSubjectInput').value='رياضيات';await addSubject();selectStudyMode('pomodoro');startTimer();data.startedAt-=5000;byId('finishBtn').click()}""")
 assert ev('!data.breakRunning&&data.sessions.length===1')
 ev("startTimer();data.startedAt-=1801000;saveLocal()")
 t.reload()
 t.wait_for_function("data.sessions.length===2&&!data.breakRunning")
 assert ev("data.sessions.length===2&&data.sessions[1].duration===1500000&&!data.breakRunning")
 assert ev("!isFriendOnline({is_studying:true,last_seen:new Date(Date.now()-92000).toISOString()})")
 assert not errors
 print('PASS')
 t.add_init_script("""
 const account=localStorage.getItem('account')||'a';
 window.writes=[];
 const client={
 auth:{getSession:async()=>({data:{session:{user:{id:account,email:'test@example.org'}}}}),onAuthStateChange:()=>{}},
 rpc:async()=>({data:[]}),channel:()=>({on(){return this},subscribe(){}}),
 from(table){return {
   select(){return this},eq(){return this},order(){return this},range(){return {data:[]}},
   maybeSingle(){return {data:null}},data:[],
   upsert(row){if(table==='study_sessions'){writes.push(row);return {error:writes.length===1}}return {}}
 }}
 };
 window.supabase={createClient:()=>client};
 """)
 t.reload()
 t.wait_for_function("currentUser?.id==='a'")
 assert ev("data.sessions.length===0&&data.subjects.length===0")
 ev("""async()=>{byId('newSubjectInput').value='علوم';await addSubject();selectStudyMode('free');startTimer();data.startedAt-=5000;data.firstStart-=5000;await finishTimer();await flushPending();await flushPending()}""")
 assert ev("writes.length===2&&writes[0].id===writes[1].id&&!!data.sessions[0].cloudId")
 ev("localStorage.setItem('account','b')")
 t.reload()
 t.wait_for_function("currentUser?.id==='b'")
 assert ev("!data.sessions.length&&!data.subjects.length")
 assert not errors
 print('PASS account isolation and retry')
