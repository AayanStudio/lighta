const $=id=>document.getElementById(id);
const video=$('camera'), fallback=$('cameraFallback'), modal=$('modal'), layer=$('targetLayer');
let stream=null, running=false, paused=false, score=0, timeLeft=60, wave=1, tagged=0, energy=100;
let spawnLoop=null, timerLoop=null, fireLoop=null, targetLoop=null, demo=false;
const rand=(a,b)=>Math.random()*(b-a)+a;
function say(msg){$('toast').textContent=msg;}
function updateHud(){
 $('score').textContent=String(score).padStart(4,'0');
 $('time').textContent=timeLeft;
 $('waveText').textContent=running?`WAVE ${wave}`:'READY';
 $('progressText').textContent=`${tagged} / ${10+(wave-1)*5}`;
 $('progressMeter').style.height=`${Math.min(100,tagged/(10+(wave-1)*5)*100)}%`;
 $('energyMeter').style.height=energy+'%';
}
async function enableCamera(){
 if(!navigator.mediaDevices?.getUserMedia) throw new Error('Camera requires HTTPS or localhost in a supported browser.');
 stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
 video.srcObject=stream; await video.play(); video.style.display='block'; fallback.style.display='none';
}
function startGame(useCamera){
 const begin=()=>{
  modal.classList.add('hidden'); running=true; paused=false; demo=!useCamera;
  score=0;timeLeft=60;wave=1;tagged=0;energy=100;layer.innerHTML='';updateHud();
  say('Find a glowing orb and HOLD TO TAG');
  spawnTarget();spawnLoop=setInterval(spawnTarget,1050);
  timerLoop=setInterval(()=>{if(!running||paused)return;timeLeft--;if(timeLeft<=0)finishGame();updateHud()},1000);
  targetLoop=setInterval(()=>{if(!running||paused)return; if(layer.children.length<3)spawnTarget()},1600);
 };
 if(useCamera){enableCamera().then(begin).catch(err=>{say(err.message);modal.classList.remove('hidden')})}
 else{fallback.style.display='grid';video.style.display='none';begin()}
}
function spawnTarget(){
 if(!running||paused||layer.children.length>=5)return;
 const el=document.createElement('button');el.className='target';el.type='button';el.setAttribute('aria-label','Glow target');
 el.style.left=rand(15,85)+'%';el.style.top=rand(19,77)+'%';el.style.animationDelay=rand(0,1)+'s';
 el.innerHTML='<span class="core"></span>';
 el.addEventListener('click',()=>tagTarget(el));
 layer.appendChild(el);
 setTimeout(()=>{if(el.isConnected)el.remove()},5200);
}
function nearestTarget(){
 const list=[...layer.querySelectorAll('.target:not(.tagged)')];if(!list.length)return null;
 const cx=innerWidth/2,cy=innerHeight*.49;
 list.sort((a,b)=>{const r=a.getBoundingClientRect(),s=b.getBoundingClientRect();return Math.hypot(r.x+r.width/2-cx,r.y+r.height/2-cy)-Math.hypot(s.x+s.width/2-cx,s.y+s.height/2-cy)});
 return list[0];
}
function tagTarget(el){
 if(!running||paused||el.classList.contains('tagged'))return;
 el.classList.add('tagged');score+=10;tagged++;energy=Math.max(0,energy-3);
 $('hitFlash').classList.remove('active');void $('hitFlash').offsetWidth;$('hitFlash').classList.add('active');
 say('+10 COLOR TAG');setTimeout(()=>el.remove(),230);
 const needed=10+(wave-1)*5;
 if(tagged>=needed){wave++;tagged=0;energy=100;say(`WAVE ${wave} — GREAT SCANNING!`);for(let i=0;i<2;i++)setTimeout(spawnTarget,i*200)}
 updateHud();
}
function startFiring(){
 if(!running||paused||fireLoop)return;
 $('fireBtn').classList.add('firing');say('COLOR PULSE ACTIVE');
 const pulse=()=>{if(!running||paused)return;const target=nearestTarget();if(target)tagTarget(target);else say('Pulse sent — aim at a glowing orb');};
 pulse();fireLoop=setInterval(pulse,360);
}
function stopFiring(){if(fireLoop){clearInterval(fireLoop);fireLoop=null}$('fireBtn').classList.remove('firing')}
function finishGame(){
 running=false;stopFiring();clearInterval(spawnLoop);clearInterval(timerLoop);clearInterval(targetLoop);layer.innerHTML='';
 if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
 video.style.display='none';fallback.style.display='grid';
 $('modalTitle').textContent='ROUND COMPLETE';$('modalDesc').innerHTML=`You collected <b>${score}</b> points across <b>${wave}</b> waves. Ready for another round?`;
 $('cameraStart').textContent='PLAY WITH CAMERA';$('demoStart').textContent='PLAY DEMO';modal.classList.remove('hidden');
}
$('cameraStart').addEventListener('click',()=>startGame(true));
$('demoStart').addEventListener('click',()=>startGame(false));
$('fireBtn').addEventListener('pointerdown',e=>{e.preventDefault();$('fireBtn').setPointerCapture?.(e.pointerId);startFiring()});
['pointerup','pointercancel','lostpointercapture','contextmenu'].forEach(evt=>$('fireBtn').addEventListener(evt,e=>{e.preventDefault();stopFiring()}));
$('fireBtn').addEventListener('selectstart',e=>e.preventDefault());
$('pauseBtn').addEventListener('click',()=>{
 if(!running)return;paused=!paused;stopFiring();$('pauseBtn').textContent=paused?'▶':'Ⅱ';say(paused?'PAUSED':'RESUMED');
});
$('reloadBtn').addEventListener('click',()=>{if(!running)return;energy=100;updateHud();say('ENERGY RECHARGED')});
$('modeBtn').addEventListener('click',()=>say(demo?'DEMO SCAN MODE':'CAMERA SCAN MODE'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopFiring()});
document.addEventListener('contextmenu',e=>{if(e.target.closest('button'))e.preventDefault()});
updateHud();
