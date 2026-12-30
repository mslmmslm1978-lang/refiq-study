const tone=byId('tone'),volume=byId('volume');
try{
  tone.value=localStorage.getItem('rafiqTone')||'glass';
  volume.value=localStorage.getItem('rafiqVolume')||'60';
}catch{}
function audioContext(){
  if(!navAudioContext||navAudioContext.state==='closed'){
    navAudioContext=new (window.AudioContext||window.webkitAudioContext)();
  }
  return navAudioContext;
}
function unlockAudio(){
  if(!byId('navSoundInput').checked)return;
  try{
    const ctx=audioContext();
    if(ctx.state!=='running')ctx.resume().catch(()=>{});
  }catch{}
}
for(const event of ['pointerdown','keydown','touchend'])document.addEventListener(event,unlockAudio,true);
async function effect(kind,preview=false){
  if(!preview&&!byId('navSoundInput').checked)return;
  const info=byId('soundInfo');
  try{
    const ctx=audioContext();
    if(ctx.state!=='running')await ctx.resume();
    if(!preview&&!byId('navSoundInput').checked)return;
    const [a,b,d]=({tap:[660,440,.09],nav:[760,520,.16],start:[340,960,.27],award:[520,1420,.46],pause:[520,260,.17]})[kind];
    const [wave,pitch,stretch]=({glass:['sine',1,1],wood:['triangle',.57,.7],bubble:['sine',1.25,1.35]})[tone.value];
    const t=ctx.currentTime+.01,end=t+d*stretch;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type=wave;
    osc.frequency.setValueAtTime(a*pitch,t);
    if(tone.value==='bubble')osc.frequency.exponentialRampToValueAtTime(a*.48,t+d*.35);
    osc.frequency.exponentialRampToValueAtTime(b*pitch,end);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime((kind==='tap'?.12:.21)*volume.value/100,t+.009);
    gain.gain.exponentialRampToValueAtTime(.0001,end);
    osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(end+.02);
    if(preview)info.textContent='إذا ما سمعت العيّنة، تأكد من صوت الجهاز وأن التبويب غير مكتوم.';
  }catch{info.textContent='تعذر تشغيل الصوت. تحقق من إذن الصوت في المتصفح.'}
}
byId('testSound').onclick=()=>effect('start',true);
for(const input of [tone,volume])input.onchange=()=>{
  try{localStorage.setItem('rafiqTone',tone.value);localStorage.setItem('rafiqVolume',volume.value)}catch{}
  effect('nav');
};
document.addEventListener('click',event=>{
  const button=event.target.closest('button,summary');
  if(button&&!button.matches('.tab,[data-page-jump],#startBtn,#pauseBtn,#testSound'))effect('tap');
},true);
document.addEventListener('change',event=>{
  if(event.target.matches('select:not(#tone),input[type=checkbox]:not(#navSoundInput)'))effect('tap');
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
