function dueCards(cards=data.planner.flashcards){
  const now=Date.now();
  return cards.filter(card=>!card.dueAt||card.dueAt<=now)
    .sort((a,b)=>(a.dueAt||0)-(b.dueAt||0));
}

function reviewCount(){
  const count=dueCards().length;
  byId('dueButton').hidden=!count;
  byId('dueButton').textContent='راجع الآن · '+count;
  byId('reviewOverview').textContent=count
    ? 'عندك '+count+' بطاقة جاهزة للمراجعة.'
    : 'اختبار ذاتي وبطاقات مراجعة لموادك.';
}

function rateButtons(host,card,after){
  host.replaceChildren();
  const gap=Math.max(1,Number(card.intervalDays)||1);
  const ratings=[
    {title:'نسيت',days:0,remembered:false},
    {title:'صعبة',days:1,remembered:false},
    {title:'عرفتها',days:Math.min(90,gap*2),remembered:true}
  ];
  for(const {title,days,remembered} of ratings){
    const button=document.createElement('button');
    button.type='button';
    button.className='btn-xs';
    button.textContent=title;
    button.onclick=()=>{
      const live=data.planner.flashcards.find(item=>item.id===card.id);
      host.replaceChildren();
      if(live){
        // Extra practice before a due date doesn't lengthen the interval.
        if(!remembered||live.needsReview||!live.dueAt||live.dueAt<=Date.now()){
          const due=new Date();
          if(days)due.setDate(due.getDate()+days);
          else due.setMinutes(due.getMinutes()+10);
          live.dueAt=due.getTime();
          live.intervalDays=days;
        }
        live.needsReview=!remembered;
        persistPlanner();
        renderReviewCards();
        reviewCount();
      }
      after?.(!!live,remembered);
    };
    host.append(button);
  }
}

const practiceDialog=byId('practice');
let practiceRound=null;

function startPractice(cards,title){
  if(!cards.length)return;
  practiceRound={
    ids:cards.map(card=>card.id),index:0,remembered:0,missed:[],skipped:0
  };
  byId('practiceTitle').textContent=title;
  if(!practiceDialog.open)practiceDialog.showModal();
  showPracticeCard();
}

function showPracticeCard(){
  const round=practiceRound;
  let card;
  while(round.index<round.ids.length){
    card=data.planner.flashcards.find(item=>item.id===round.ids[round.index]);
    if(card)break;
    round.skipped++;
    round.index++;
  }
  byId('practiceCard').hidden=!card;
  byId('practiceSummary').hidden=!!card;
  if(!card){
    byId('practiceResult').textContent=
      'تذكّرت '+round.remembered+' من '+round.ids.length+' · للمراجعة '+round.missed.length+' · تخطّيت '+round.skipped;
    byId('practiceSaved').hidden=!round.missed.length;
    byId('repeatMissed').hidden=!round.missed.length;
    byId('practiceResult').focus();
    return;
  }

  byId('practiceSubject').textContent=data.subjects.find(subject=>subject.id===card.subjectId)?.name||'بطاقة مراجعة';
  byId('practicePosition').textContent=(round.index+1)+' / '+round.ids.length;
  byId('practiceProgress').max=round.ids.length;
  byId('practiceProgress').value=round.index+1;
  byId('practiceQuestion').textContent=card.question;
  byId('practiceDraft').value='';
  byId('practiceDraft').readOnly=false;
  byId('practiceSolution').hidden=true;
  byId('practiceAnswer').textContent='';
  byId('practiceRating').hidden=true;
  byId('practiceChoices').replaceChildren();
  const reveal=byId('practiceReveal');
  reveal.hidden=false;
  reveal.onclick=()=>{
    byId('practiceDraft').readOnly=true;
    byId('practiceAnswer').textContent=card.answer;
    byId('practiceSolution').hidden=false;
    reveal.hidden=true;
    byId('practiceRating').hidden=false;
    rateButtons(byId('practiceChoices'),card,(saved,remembered)=>{
      if(!saved)round.skipped++;
      else if(remembered)round.remembered++;
      else round.missed.push(card.id);
      round.index++;
      showPracticeCard();
    });
    byId('practiceChoices').firstElementChild.focus();
  };
  byId('practiceQuestion').focus();
}

byId('closePractice').onclick=()=>practiceDialog.close();
practiceDialog.addEventListener('close',()=>{
  practiceRound=null;
  byId('practiceDraft').value='';
  byId('practiceChoices').replaceChildren();
});
byId('practiceSkip').onclick=()=>{
  if(!practiceRound)return;
  practiceRound.skipped++;
  practiceRound.index++;
  showPracticeCard();
};
byId('repeatMissed').onclick=()=>{
  const missed=new Set(practiceRound.missed);
  startPractice(data.planner.flashcards.filter(card=>missed.has(card.id)),'إعادة الأسئلة الصعبة');
};
byId('dueButton').onclick=()=>startPractice(dueCards(),'المراجعة المستحقة');
for(const button of document.querySelectorAll('[data-quiz]')){
  button.onclick=()=>{
    const cards=filteredReviewCards();
    const mode=button.dataset.quiz;
    if(mode==='due')startPractice(dueCards(cards),'المراجعة المستحقة');
    else if(mode==='mistakes')startPractice(cards.filter(card=>card.needsReview),'دفتر الأخطاء');
    else startPractice(cards,'اختبر نفسك');
  };
}
setInterval(()=>{
  if(data&&!document.hidden){
    reviewCount();
    updateReviewActions(filteredReviewCards());
  }
},30000);
