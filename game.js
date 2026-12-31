
const canvas=document.getElementById("game");
const ctx=canvas.getContext("2d");

let W,H,dpr;
let running=false;
let score=0,energy=100,wave=1;
let player,objects=[],particles=[];
let last=0,elapsed=0,spawn=0;
let direction=0;
let keys={};

const $=id=>document.getElementById(id);
const random=(a,b)=>a+Math.random()*(b-a);
const fa=n=>Math.floor(n).toLocaleString("fa-IR");

function resize(){
 dpr=Math.min(devicePixelRatio||1,2);
 W=innerWidth;H=innerHeight;
 canvas.width=W*dpr;
 canvas.height=H*dpr;
 canvas.style.width=W+"px";
 canvas.style.height=H+"px";
 ctx.setTransform(dpr,0,0,dpr,0,0);
}
addEventListener("resize",resize);
resize();

function showToast(text){
 $("toast").textContent=text;
 $("toast").classList.add("show");
 setTimeout(()=>$("toast").classList.remove("show"),1500);
}

function showPage(id){
 ["home","leaderboard","gameOver"].forEach(x=>
   $(x).classList.add("hidden")
 );
 $(id).classList.remove("hidden");
}

function updateHUD(){
 $("score").textContent=fa(score);
 $("energy").textContent=fa(energy);
 $("wave").textContent=fa(wave);
}

function startGame(){
 score=0;
 energy=100;
 wave=1;
 elapsed=0;
 spawn=0;
 objects=[];
 particles=[];
 direction=0;

 player={
   x:W/2,
   y:H*.72,
   r:14,
   speed:290,
   shield:0
 };

 running=true;

 $("hud").classList.remove("hidden");
 $("touchControls").classList.remove("hidden");
 showPage("home");
 $("home").classList.add("hidden");
 updateHUD();

 last=performance.now();
 requestAnimationFrame(loop);
}

function addObject(){
 const isEnergy=Math.random()<.66;

 objects.push({
   x:random(20,W-20),
   y:-25,
   r:isEnergy?9:random(13,20),
   type:isEnergy?"energy":"obstacle",
   speed:random(125,190)+wave*13,
   angle:0
 });
}

function burst(x,y,color){
 for(let i=0;i<9;i++){
   let a=random(0,Math.PI*2);
   let v=random(40,150);
   particles.push({
     x,y,
     vx:Math.cos(a)*v,
     vy:Math.sin(a)*v,
     life:.5,
     color
   });
 }
}

function endGame(){
 if(!running)return;
 running=false;

 $("hud").classList.add("hidden");
 $("touchControls").classList.add("hidden");

 $("finalScore").textContent=fa(score);
 showPage("gameOver");

 $("saveStatus").textContent="در حال ثبت رکورد...";
 Leaderboard.submit(score)
 .then(result=>{
   $("saveStatus").textContent=
     result.ok?"رکورد ثبت شد!":"ثبت آنلاین انجام نشد.";
 })
 .catch(()=>{
   $("saveStatus").textContent=
     "اتصال برقرار نشد؛ نتیجه ثبت نشد.";
 });
}

function update(dt){
 elapsed+=dt;
 wave=1+Math.floor(elapsed/22);

 let dx=direction;
 if(keys.ArrowLeft||keys.a)dx=-1;
 if(keys.ArrowRight||keys.d)dx=1;

 player.x=Math.max(
   player.r,
   Math.min(W-player.r,player.x+dx*player.speed*dt)
 );

 spawn-=dt;
 if(spawn<=0){
   addObject();
   spawn=Math.max(.24,.75-wave*.035);
 }

 objects.forEach(o=>{
   o.y+=o.speed*dt;
   o.angle+=dt*2;

   const distance=Math.hypot(
     o.x-player.x,o.y-player.y
   );

   if(distance<o.r+player.r){
     if(o.type==="energy"){
       score+=10;
       energy=Math.min(100,energy+5);
       burst(o.x,o.y,"#55f5ff");
       o.dead=true;
     }else{
       energy-=20;
       burst(o.x,o.y,"#ff64d9");
       o.dead=true;
       if(energy<=0){
         energy=0;
         endGame();
       }
     }
   }

   if(o.y>H+30)o.dead=true;
 });

 objects=objects.filter(o=>!o.dead);

 particles.forEach(p=>{
   p.x+=p.vx*dt;
   p.y+=p.vy*dt;
   p.life-=dt;
 });
 particles=particles.filter(p=>p.life>0);

 if(Math.floor(elapsed)%5===0){
   score+=0;
 }

 updateHUD();
}

function drawBackground(){
 ctx.fillStyle="#050817";
 ctx.fillRect(0,0,W,H);

 const g=ctx.createRadialGradient(
   W/2,H/2,10,W/2,H/2,Math.max(W,H)
 );
 g.addColorStop(0,"#17264f");
 g.addColorStop(1,"#030612");
 ctx.fillStyle=g;
 ctx.fillRect(0,0,W,H);

 ctx.strokeStyle="#3d83bb22";
 for(let y=0;y<H;y+=55){
   ctx.beginPath();
   ctx.moveTo(0,(y+elapsed*30)%H);
   ctx.lineTo(W,(y+elapsed*30)%H);
   ctx.stroke();
 }
}

function drawPlayer(){
 ctx.save();
 ctx.translate(player.x,player.y);
 ctx.shadowBlur=25;
 ctx.shadowColor="#51f5ff";
 ctx.fillStyle="#c7ffff";

 ctx.beginPath();
 ctx.moveTo(0,-20);
 ctx.lineTo(15,13);
 ctx.lineTo(0,8);
 ctx.lineTo(-15,13);
 ctx.closePath();
 ctx.fill();

 ctx.fillStyle="#4a8dff";
 ctx.beginPath();
 ctx.arc(0,0,5,0,Math.PI*2);
 ctx.fill();

 ctx.restore();
}

function render(){
 drawBackground();

 objects.forEach(o=>{
   ctx.save();
   ctx.translate(o.x,o.y);
   ctx.rotate(o.angle);

   if(o.type==="energy"){
     ctx.shadowBlur=20;
     ctx.shadowColor="#51f5ff";
     ctx.fillStyle="#a5ffff";
     ctx.beginPath();
     ctx.moveTo(0,-o.r);
     ctx.lineTo(o.r,0);
     ctx.lineTo(0,o.r);
     ctx.lineTo(-o.r,0);
     ctx.closePath();
     ctx.fill();
   }else{
     ctx.shadowBlur=15;
     ctx.shadowColor="#ff4fd8";
     ctx.fillStyle="#bd4caa";
     ctx.beginPath();
     ctx.arc(0,0,o.r,0,Math.PI*2);
     ctx.fill();
   }
   ctx.restore();
 });

 particles.forEach(p=>{
   ctx.globalAlpha=Math.max(0,p.life*2);
   ctx.fillStyle=p.color;
   ctx.fillRect(p.x,p.y,3,3);
 });
 ctx.globalAlpha=1;

 if(player&&running)drawPlayer();
}

function loop(now){
 if(!running)return;
 const dt=Math.min((now-last)/1000,.035);
 last=now;

 update(dt);
 render();

 if(running)requestAnimationFrame(loop);
}

$("playBtn").onclick=startGame;
$("retryBtn").onclick=startGame;
$("homeBtn").onclick=()=>{
 showPage("home");
 $("hud").classList.add("hidden");
};

$("leftBtn").onpointerdown=()=>direction=-1;
$("rightBtn").onpointerdown=()=>direction=1;
["leftBtn","rightBtn"].forEach(id=>{
 $(id).onpointerup=()=>direction=0;
 $(id).onpointerleave=()=>direction=0;
 $(id).onpointercancel=()=>direction=0;
});

addEventListener("keydown",e=>{
 keys[e.key]=true;
});
addEventListener("keyup",e=>{
 keys[e.key]=false;
});

$("helpBtn").onclick=()=>{
 EitaaGame.alertUser(
 "با کلیدهای چپ و راست یا دکمه‌های لمسی حرکت کن. انرژی‌های آبی را جمع کن و از موانع صورتی دوری کن."
 );
};

$("rankBtn").onclick=async()=>{
 EitaaGame.navigate("leaderboard");
 showPage("leaderboard");
 await Leaderboard.load();
};

$("backRank").onclick=()=>{
 EitaaGame.back();
 showPage("home");
};

window.addEventListener("neon:back",()=>{
 showPage("home");
});
