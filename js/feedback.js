// Short interface effects share the navigation sound setting and audio context.
function effect(kind){
  if(!byId('navSoundInput').checked)return;
  const profiles={tap:[540,380,.045],start:[360,960,.22],award:[560,1480,.38],pause:[540,260,.12]};
  const [from,to,length]=profiles[kind];
  try{
    const ctx=navAudioContext??=new (window.AudioContext||window.webkitAudioContext)();
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    const t=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.frequency.setValueAtTime(from,t);
    osc.frequency.exponentialRampToValueAtTime(to,t+length);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(kind==='tap'?.022:.055,t+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);osc.stop(t+length);
  }catch{}
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button,summary');
  if(button&&!button.matches('.tab,[data-page-jump],#startBtn,#pauseBtn'))effect('tap');
},true);
document.addEventListener('change',event=>{
  if(event.target.matches('select,input[type=checkbox]:not(#navSoundInput)'))effect('tap');
});
function burst(origin,count){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate)return;
  const rect=origin.getBoundingClientRect();
  for(let i=0;i<count;i++){
    const spark=document.createElement('i');
    spark.className='spark';
    spark.setAttribute('aria-hidden','true');
    const angle=Math.PI*2*i/count,r=55+Math.random()*80;
    Object.assign(spark.style,{left:rect.left+rect.width/2+'px',top:rect.top+rect.height/2+'px',
      background:['var(--gold)','var(--blue)','var(--green)','#fff'][i%4]});
    (document.fullscreenElement||document.body).append(spark);
    const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
    spark.animate([{transform:'scale(.5)'},{transform:'translate('+x+'px,'+y+'px) rotate(170deg)',offset:.6},
      {transform:'translate('+x*1.25+'px,'+(y+65)+'px) rotate(310deg)',opacity:0}],700+Math.random()*400).onfinish=()=>spark.remove();
  }
}
function milestones(){
  const titles=achievements().filter(a=>a.earned).map(a=>a.title);
  if(sumSessions(isToday)>=(planData().goal||120)*60000)titles.push('هدف اليوم');
  return titles;
}
function congratulate(before){
  const added=milestones().filter(title=>!before.includes(title));
  if(!added.length)return;
  document.querySelector('.reward')?.remove();
  const reward=document.createElement('div');
  reward.className='reward';reward.role='status';
  const title=document.createElement('strong');title.textContent='أحسنت، مبارك الإنجاز!';
  reward.append(title,added.join(' · '));
  (document.fullscreenElement||document.body).append(reward);
  effect('award');burst(reward,36);
  setTimeout(()=>reward.remove(),4800);
}
