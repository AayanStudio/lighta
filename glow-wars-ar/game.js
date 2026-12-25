(() => {
const $ = id => document.getElementById(id);
const cfg = window.GLOW_WARS_CONFIG || {};
const configured = cfg.supabaseUrl && cfg.supabaseAnonKey &&
  !cfg.supabaseUrl.includes("PASTE_") && !cfg.supabaseAnonKey.includes("PASTE_");
let supabase = null, channel = null, room = "", playerId = crypto.randomUUID();
let player = null, roster = [], hostId = null, gameMode = "teams", phase = "lobby";
let cameraStream = null, firingTimer = null, clockTimer = null, seconds = 90;
let health = 100, energy = 100, score = 0, paused = false, lastShot = 0, matchToken = 0;

if (configured && window.supabase?.createClient) {
  supabase = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  $("connectionNotice").textContent = "Multiplayer service configured. Create a room or join a friend's room.";
  $("connectionNotice").classList.add("good");
}
function toast(text){ $("toast").textContent = text; }
function safeName(){ return ($("playerName").value.trim() || "Player").slice(0,16); }
function randomCode(){ return Math.random().toString(36).slice(2,8).toUpperCase(); }
function hash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function markerPosition(id){
  const h=hash(id); return {x:18+(h%6400)/100,y:27+((h>>>8)%4200)/100};
}
function myPlayer(){return roster.find(p=>p.id===playerId)}
function isTeammate(p){return gameMode==="teams" && player && p.team===player.team}
function setPhase(p){phase=p;$("phase").textContent=p.toUpperCase();$("statusTitle").textContent=p==="match"?"MATCH LIVE":p==="lobby"?"WAITING FOR MATCH":"MATCH COMPLETE"}
function updateHud(){
  $("myScore").textContent=score;$("clock").textContent=phase==="match"?seconds:"--";
  $("healthBar").style.height=(health/3*100)+"%";$("healthText").textContent=health;
  $("energyBar").style.height=energy+"%";
  $("teamChip").textContent=player?.team==="blue"?"BLUE TEAM":player?.team==="red"?"RED TEAM":"SPECTATOR";
  $("teamChip").style.color=player?.team==="blue"?"#75caff":player?.team==="red"?"#ff9bb0":"white";
}
async function cameraOn(){
  if(!navigator.mediaDevices?.getUserMedia)throw new Error("Camera requires HTTPS or localhost.");
  cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}},audio:false});
  $("camera").srcObject=cameraStream;await $("camera").play();$("camera").style.display="block";$("cameraFallback").style.display="none";
}
function stopCamera(){if(cameraStream){cameraStream.getTracks().forEach(t=>t.stop());cameraStream=null}$("camera").style.display="none";$("cameraFallback").style.display="grid"}
async function ensureCamera(){try{await cameraOn()}catch(e){toast(e.message+" You can still use demo camera background.");}}
function show(id){$(id).classList.remove("hidden")}
function hide(id){$(id).classList.add("hidden")}
function ensureConfigured(){if(!supabase){toast("Add Supabase URL and anon key to config.js first.");$("connectionNotice").textContent="Multiplayer is not connected yet. Follow SETUP.md to connect Supabase.";show("setup");return false}return true}
function updateRoster(){
  const el=$("roster");el.innerHTML="";
  roster.sort((a,b)=>a.name.localeCompare(b.name)).forEach(p=>{
    const row=document.createElement("div");row.className="rosterRow";
    const name=document.createElement("span");name.textContent=(p.id===hostId?"★ ":"")+p.name+(p.id===playerId?" (YOU)":"");
    const side=document.createElement("small");side.textContent=gameMode==="ffa"?"FREE FOR ALL":(p.team||"choose team").toUpperCase();
    row.append(name,side);el.append(row);
  });
  $("startMatch").disabled=playerId!==hostId||roster.length<2;
  $("startMatch").style.opacity=$("startMatch").disabled?".45":"1";
}
function publish(event,payload){if(channel)channel.send({type:"broadcast",event,payload:{...payload,from:playerId,room}})}
async function connectRoom(code,creating){
  if(!ensureConfigured())return;
  room=code;player={id:playerId,name:safeName(),team:"blue",x:50,y:48,health:3,score:0,online:true,host:creating};
  channel=supabase.channel("glow-wars-"+room,{config:{presence:{key:playerId},broadcast:{self:false}}});
  channel.on("presence",{event:"sync"},()=>{const state=channel.presenceState();roster=Object.values(state).flat().map(x=>x.player).filter(Boolean);if(!roster.length&&player)roster=[player];const host=roster.find(p=>p.host);if(host)hostId=host.id;updateRoster();renderPlayers()});
  channel.on("broadcast",{event:"state"},({payload})=>{if(payload.from===playerId)return;upsertPlayer(payload.player)});
  channel.on("broadcast",{event:"start"},({payload})=>{if(payload.from!==playerId)beginMatch(payload.mode,payload.seconds,false)});
  channel.on("broadcast",{event:"shot"},({payload})=>receiveShot(payload));
  channel.on("broadcast",{event:"hit"},({payload})=>{if(payload.target===playerId)takeHit(payload.from)});
  channel.on("broadcast",{event:"finish"},({payload})=>{if(payload.from!==playerId)finishMatch(payload.reason||"Match finished",false)});
  channel.on("broadcast",{event:"team"},({payload})=>{if(payload.from!==playerId){const p=roster.find(x=>x.id===payload.id);if(p){p.team=payload.team;updateRoster();renderPlayers()}}});
  const status=await channel.subscribe(async s=>{
    if(s==="SUBSCRIBED"){
      await channel.track({player});
      roster=[player];hostId=creating?playerId:(roster.find(p=>p.host)?.id||null);
      if(!creating)publish("state",{player});
      $("roomCodeLabel").textContent=room;
      $("statusSub").textContent="Room "+room+" · invite friends";
      hide("setup");show("lobby");updateRoster();
      if(creating){hostId=playerId;toast("Room created. Share the code!")}
      else{toast("Joined room "+room);publish("state",{player})}
    }
  });
}
function upsertPlayer(p){
  if(!p||!p.id)return;const i=roster.findIndex(x=>x.id===p.id);if(i<0)roster.push(p);else roster[i]={...roster[i],...p};
  updateRoster();renderPlayers();
}
async function leaveRoom(){
  stopFiring();if(channel){await channel.untrack();await supabase.removeChannel(channel);channel=null}
  roster=[];room="";player=null;hostId=null;hide("lobby");hide("pausePanel");hide("resultPanel");show("setup");setPhase("lobby");stopCamera();
}
function chooseTeam(team){
  if(!player)return;player.team=team;upsertPlayer(player);publish("team",{id:playerId,team});publish("state",{player});toast("You joined "+team.toUpperCase());
}
function renderPlayers(){
  const wrap=$("players");wrap.innerHTML="";
  if(phase!=="match")return;
  roster.filter(p=>p.id!==playerId).forEach(p=>{
    if(gameMode==="teams"&&isTeammate(p))return;
    const pos=markerPosition(p.id),el=document.createElement("div");el.className="playerMarker"+(p.health<=0?" out":"");
    el.style.left=pos.x+"%";el.style.top=pos.y+"%";el.style.setProperty("--team",p.team==="red"?"#ff557d":"#54caff");
    const hpLabel=document.createElement("span");hpLabel.className="healthLabel";hpLabel.textContent=p.health<=0?"OUT":`${p.health??3} HP`;
    const name=document.createElement("span");name.className="name";name.textContent=p.name;
    el.append(hpLabel,name);wrap.append(el);
  });
}
function beginMatch(mode,secs,announce=true){
  gameMode=mode||gameMode;seconds=secs||90;health=3;energy=100;score=0;if(player){player.health=3;player.online=true;publish("state",{player});}paused=false;matchToken++;
  setPhase("match");hide("lobby");hide("pausePanel");hide("resultPanel");$("pauseBtn").textContent="Ⅱ";
  $("statusSub").textContent=gameMode==="teams"?"Blue vs Red · tag opponents":"Everyone for themselves";
  updateHud();renderPlayers();toast("Match live — aim at a rival and hold TAG");
  clearInterval(clockTimer);clockTimer=setInterval(()=>{if(phase!=="match"||paused)return;seconds--;updateHud();if(seconds<=0)finishMatch("Time is up",true)},1000);
  if(announce)publish("start",{mode:gameMode,seconds});
}
function firePulse(){
  if(phase!=="match"||paused||health<=0||energy<8)return;
  const now=Date.now();if(now-lastShot<380)return;lastShot=now;energy=Math.max(0,energy-8);updateHud();
  $("blaster").classList.remove("recoil");void $("blaster").offsetWidth;$("blaster").classList.add("recoil");
  publish("shot",{x:50,y:48,at:now});
  const enemies=roster.filter(p=>p.id!==playerId&&p.health>0&&!(gameMode==="teams"&&p.team===player.team));
  const target=enemies.map(p=>({p,pos:markerPosition(p.id)}))
    .map(v=>({...v,d:Math.hypot(v.pos.x-50,v.pos.y-48)}))
    .sort((a,b)=>a.d-b.d)[0];
  // The prototype uses visible HUD markers as targets. A tag reduces target HP.
  const beam=$("beam"), startX=window.innerWidth*.72, startY=window.innerHeight*.83;
  const endX=target?window.innerWidth*target.pos.x/100:window.innerWidth*.5;
  const endY=target?window.innerHeight*target.pos.y/100:window.innerHeight*.48;
  const dx=endX-startX, dy=endY-startY, length=Math.hypot(dx,dy);
  beam.style.left=startX+"px";beam.style.top=startY+"px";beam.style.right="auto";beam.style.bottom="auto";
  beam.style.width=length+"px";beam.style.height="4px";beam.style.transformOrigin="0 50%";
  beam.style.transform=`rotate(${Math.atan2(dy,dx)}rad) scaleX(.02)`;
  beam.classList.remove("fire");void beam.offsetWidth;beam.classList.add("fire");
  if(target&&target.d<22){
    publish("hit",{target:target.p.id,from:playerId});
    score+=10;$("myScore").textContent=score;
    toast("COLOR TAG SENT!");
  } else toast("Aim the center reticle at an opponent marker");
}
function receiveShot(payload){
  if(phase!=="match"||!player||paused)return;
  const shooter=roster.find(p=>p.id===payload.from);
  if(gameMode==="teams"&&shooter&&shooter.team===player.team)return;
  $("hitFlash").classList.remove("hit");void $("hitFlash").offsetWidth;$("hitFlash").classList.add("hit");
}
function takeHit(from){
  if(phase!=="match"||health<=0)return;
  health=Math.max(0,health-1);
  if(player){player.health=health;player.online=health>0;publish("state",{player});}
  $("hitFlash").classList.remove("hit");void $("hitFlash").offsetWidth;$("hitFlash").classList.add("hit");
  updateHud();renderPlayers();
  if(health===0){stopFiring();toast("TAGGED OUT! You are eliminated.");}
}
function startFiring(){if(phase!=="match"||paused||health<=0||firingTimer)return;$("fireBtn").classList.add("firing");firePulse();firingTimer=setInterval(firePulse,380)}
function stopFiring(){if(firingTimer){clearInterval(firingTimer);firingTimer=null}$("fireBtn").classList.remove("firing")}
function finishMatch(reason,announce){
  if(phase!=="match")return;stopFiring();clearInterval(clockTimer);setPhase("done");renderPlayers();
  const blue=roster.filter(p=>p.team==="blue").length,red=roster.filter(p=>p.team==="red").length;
  $("resultTitle").textContent=gameMode==="teams"?(blue>=red?"BLUE TEAM":"RED TEAM")+" WINS":"ROUND COMPLETE";
  $("resultText").textContent=reason+". Your score: "+score+".";
  show("resultPanel");if(announce)publish("finish",{reason});
}
function backToLobby(){stopFiring();clearInterval(clockTimer);setPhase("lobby");show("lobby");hide("pausePanel");hide("resultPanel");renderPlayers()}
$("createBtn").onclick=async()=>{if(!ensureConfigured())return;try{await ensureCamera();await connectRoom(randomCode(),true)}catch(e){console.error(e);toast("Could not create room: "+(e.message||"Realtime connection failed"))}};
$("joinToggle").onclick=()=>{$("joinBox").classList.toggle("hidden")};
$("joinBtn").onclick=async()=>{if(!ensureConfigured())return;const code=$("roomCode").value.trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(code)){toast("Enter the six-character room code");return}try{await ensureCamera();await connectRoom(code,false)}catch(e){console.error(e);toast("Could not join room: "+(e.message||"Realtime connection failed"))}};
$("copyCode").onclick=async()=>{try{await navigator.clipboard.writeText(room);toast("Room code copied")}catch{toast("Room code: "+room)}};
$("blueTeam").onclick=()=>chooseTeam("blue");$("redTeam").onclick=()=>chooseTeam("red");
$("modeSelect").onchange=e=>{gameMode=e.target.value;updateRoster()};
$("startMatch").onclick=()=>{if(playerId!==hostId||roster.length<2)return;beginMatch(gameMode,90,true)};
$("leaveRoom").onclick=leaveRoom;
$("pauseBtn").onclick=()=>{if(phase!=="match")return;paused=!paused;stopFiring();if(paused)show("pausePanel");else hide("pausePanel");toast(paused?"Paused":"Match resumed")};
$("resumeBtn").onclick=()=>{paused=false;hide("pausePanel");toast("Match resumed")};
$("backLobby").onclick=backToLobby;$("resultLobby").onclick=backToLobby;
$("againBtn").onclick=()=>{hide("resultPanel");show("lobby");setPhase("lobby")};
$("reloadBtn").onclick=()=>{if(phase!=="match")return;energy=100;updateHud();toast("Color energy recharged")};
$("fireBtn").addEventListener("pointerdown",e=>{e.preventDefault();try{$("fireBtn").setPointerCapture(e.pointerId)}catch{}startFiring()});
["pointerup","pointercancel","lostpointercapture","contextmenu"].forEach(ev=>$("fireBtn").addEventListener(ev,e=>{e.preventDefault();stopFiring()}));
$("fireBtn").addEventListener("selectstart",e=>e.preventDefault());
document.addEventListener("contextmenu",e=>{if(e.target.closest("button"))e.preventDefault()});
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopFiring()});
updateHud();
})();