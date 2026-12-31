
const Leaderboard=(()=>{
 const API=EitaaGame.api;

 async function request(path,options={}){
   const response=await fetch(API+path,{
     ...options,
     headers:{
       "Content-Type":"application/json",
       "Authorization":"Bearer "+EitaaGame.getToken(),
       ...(options.headers||{})
     }
   });

   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"API error");
   return data;
 }

 async function load(){
   const list=document.getElementById("rankList");
   const myRank=document.getElementById("myRank");

   list.innerHTML="در حال بارگذاری...";
   try{
     const data=await request("/api/leaderboard");
     list.innerHTML="";

     if(!data.players.length){
       list.textContent="هنوز رکوردی ثبت نشده است.";
     }

     data.players.forEach((p,i)=>{
       const row=document.createElement("div");
       row.className="rankRow";

       const name=document.createElement("span");
       name.textContent=(i+1)+". "+p.name;

       const points=document.createElement("b");
       points.textContent=Number(p.score).toLocaleString("fa-IR");

       row.append(name,points);
       list.appendChild(row);
     });

     myRank.textContent=
       data.myRank
       ? "رتبه تو: "+data.myRank
       : "هنوز رتبه‌ای نداری";

   }catch(error){
     list.textContent="دریافت جدول ناموفق بود.";
     myRank.textContent="اتصال سرور برقرار نشد.";
   }
 }

 async function submit(score){
   if(!EitaaGame.getToken()){
     return {ok:false,guest:true};
   }

   try{
     await request("/api/score",{
       method:"POST",
       body:JSON.stringify({score})
     });
     return {ok:true};
   }catch(e){
     return {ok:false};
   }
 }

 return {load,submit};
})();
