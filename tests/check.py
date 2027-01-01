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
 assert ev('document.querySelectorAll(".tabs .tab").length===4')
 assert t.is_visible('#startBtn')
 t.click('#nextDate')
 t.fill('#taskText','مهمة الغد')
 t.click('#taskForm button')
 t.click('#prevDate')
 assert 'مهمة الغد' not in t.inner_text('#tasks')
 t.click('[data-page="account"]')
 t.fill('#nameInput','طالب')
 t.select_option('#studyTypeInput',label='طب أسنان')
 t.click('#saveProfileBtn')
 assert ev("data.studyType==='طب أسنان'")
 t.select_option('#studyTypeInput',label='أخرى')
 t.fill('#customType','علوم الحياة')
 t.click('#saveProfileBtn')
 t.reload()
 assert ev("data.studyType==='علوم الحياة'&&!byId('customType').hidden")
 assert ev("()=>{effect('tap');return !navAudioContext}")
 ev("byId('navSoundInput').click()")
 assert ev("!!navAudioContext")
 t.click('[data-page="account"]')
 t.click('[data-account-tab="settings"]')
 t.click('[data-theme-choice="aurora"]')
 for style in ['wood','bubble','glass']:
  t.select_option('#tone',style)
  t.click('#testSound')
  t.wait_for_function("navAudioContext.state==='running'")
 assert ev("document.body.dataset.theme==='aurora'")
 ev("byId('navSoundInput').click()")
 t.click('[data-page="home"]')
 t.click('#changeGoal')
 t.fill('#goalMinutes','90')
 t.click('#goalForm .primary')
 t.fill('#taskText','مراجعة الفصل')
 t.click('#taskForm button')
 t.check('#tasks input')
 t.reload()
 assert ev("dailyTasks()[0].done&&planData().goal===90")
 t.fill('#taskText','درس اليوم')
 t.click('#taskForm button')
 t.select_option('#sessionTask',label='درس اليوم')
 for mode in ['5217','deep90','free','pomodoro']:
  t.click('[data-study-mode="'+mode+'"]')
  assert ev("data.studyMode") == mode
 t.click('#openPlan')
 assert ev('byId("plan").open')
 t.click('[data-page="friendsPage"]')
 t.click('[data-pane="leaders"]')
 assert t.is_visible('#leaderList')
 t.click('#bell')
 assert t.is_visible('#friendRequests')
 t.click('[data-page="account"]')
 t.click('.account-tab[data-account-tab="activity"]')
 assert t.is_visible('#sumWeek')
 for w in [320,390,768,1366]:
  t.set_viewport_size(dict(width=w,height=800))
  assert ev('''()=>[...document.querySelectorAll(".page[id]")].every(el=>{showPage(el.id);return document.documentElement.scrollWidth<=innerWidth})'''),w
 ev("""async()=>{byId('newSubjectInput').value='رياضيات';await addSubject();data.planner.flashcards.push({id:'test',subjectId:data.selectedSubjectId,question:'Question',answer:'Answer'});selectStudyMode('pomodoro');startTimer();data.startedAt-=5000;byId('finishBtn').click()}""")
 assert t.is_visible('.reward')
 ev('showPage("home")')
 assert t.is_visible('#recap')
 assert t.inner_text('#recall')=='Question' and not t.is_visible('#solution')
 t.click('#reveal')
 assert t.inner_text('#solution')=='Answer'
 t.click('#recapRating button:last-child')
 assert ev("!dueCards().length && data.planner.flashcards[0].intervalDays===2")
 ev("data.planner.flashcards[0].dueAt=Date.now()-1;reviewCount()")
 t.click('#dueButton')
 t.fill('#practiceDraft','محاولة جواب')
 assert not t.is_visible('#practiceSolution')
 t.click('#practiceReveal')
 assert t.inner_text('#practiceAnswer')=='Answer'
 t.click('#practiceChoices button:first-child')
 assert ev("!dueCards().length && data.planner.flashcards[0].needsReview")
 t.click('#closePractice')
 t.click('#completeTask')
 assert ev("dailyTasks()[1].done")
 t.click('[data-page="subjectsPage"]')
 t.click('[data-book] summary')
 t.set_input_files('[data-pdf]',dict(name='lesson.pdf',mimeType='application/pdf',buffer=b'%PDF-1.4'))
 t.wait_for_selector('.files button',timeout=3000)
 t.click('[data-review]')
 assert ev('byId("flashSubjectInput").value===data.subjects[0].id')
 t.click('#batchEditor summary')
 t.fill('#batchCards','معادلة | جواب\nسطر غير مكتمل')
 t.click('#batchForm button')
 assert ev('data.planner.flashcards.length===1')
 t.fill('#batchCards','معادلة | جواب\nمعادلة | جواب\nالقانون | الجواب')
 t.click('#batchForm button')
 assert ev('data.planner.flashcards.length===3')
 t.click('[data-quiz="mistakes"]')
 assert t.inner_text('#practiceQuestion')=='Question'
 t.click('#practiceReveal')
 t.click('#practiceChoices button:last-child')
 assert ev("data.planner.flashcards.every(card=>!card.needsReview)")
 t.click('#closePractice')
 t.reload()
 t.click('[data-page="subjectsPage"]')
 t.click('#reviews > summary')
 assert t.is_disabled('[data-quiz="mistakes"]')
 t.click('[data-quiz="all"]')
 t.click('#practiceSkip')
 assert t.inner_text('#practicePosition')=='2 / 3'
 t.click('#closePractice')
 assert not ev('data.running')
 t.click('[data-study-subject]')
 assert t.is_visible('#clock')
 ev("byId('invite').click();byId('join').click()")
 assert ev("byId('join').disabled && byId('pairLink').value.includes('mode=pomodoro')")
 ev("byId('leave').click()")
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
 window.plannerWrites=[];
 window.plannerResolvers=[];
 const client={
 auth:{getSession:async()=>({data:{session:{user:{id:account,email:'test@example.org'}}}}),onAuthStateChange:()=>{}},
 rpc:async()=>({data:[]}),channel:()=>({on(){return this},subscribe(){}}),
 from(table){return {
   select(){return this},eq(){return this},order(){return this},range(){return {data:[]}},
   maybeSingle(){return {data:null}},data:[],
   upsert(row){
     if(table==='study_sessions'){writes.push(row);return {error:writes.length===1}}
     if(table==='study_planner'){
       plannerWrites.push(JSON.parse(JSON.stringify(row)));
       return new Promise(resolve=>plannerResolvers.push(()=>resolve({})));
     }
     return {}
   }
 }}
 };
 window.supabase={createClient:()=>client};
 """)
 t.reload()
 t.wait_for_function("currentUser?.id==='a'")
 assert ev("data.sessions.length===0&&data.subjects.length===0")
 ev("""async()=>{byId('newSubjectInput').value='علوم';await addSubject();selectStudyMode('free');startTimer();data.startedAt-=5000;data.firstStart-=5000;await finishTimer();await flushPending();await flushPending()}""")
 assert ev("writes.length===2&&writes[0].id===writes[1].id&&!!data.sessions[0].cloudId")
 ev("""()=>{
   data.planner.flashcards.push({id:'signed-in-card',subjectId:data.selectedSubjectId,question:'سؤال',answer:'جواب'});
   persistPlanner();
   data.planner.flashcards[0].needsReview=true;
   persistPlanner();
 }""")
 assert ev("plannerWrites.length===1&&data.plannerDirty")
 ev("plannerResolvers.shift()()")
 t.wait_for_function("plannerWrites.length===2")
 assert ev("plannerWrites[1].flashcards[0].needsReview")
 ev("plannerResolvers.shift()()")
 t.wait_for_function("!data.plannerDirty")

 ev("localStorage.setItem('account','b')")
 t.reload()
 t.wait_for_function("currentUser?.id==='b'")
 assert ev("!data.sessions.length&&!data.subjects.length&&!data.planner.flashcards.length")
 assert not errors
 print('PASS account isolation and retry')
