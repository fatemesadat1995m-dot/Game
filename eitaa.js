
const EitaaGame = (() => {
 const sdk = window.Eitaa?.WebApp || null;
 const API = "https://YOUR-WORKER.workers.dev";

 let page = "home";
 let history = [];
 let auth = null;

 function init(){
   if(!sdk) {
     document.getElementById("playerName").textContent =
       "حالت مرورگر آزمایشی";
     return;
   }

   sdk.ready();
   sdk.expand();

   sdk.BackButton.onClick(back);
   updateBack();
 }

 function navigate(next){
   if(next===page)return;
   history.push(page);
   page=next;
   updateBack();
 }

 function back(){
   page=history.pop() || "home";
   updateBack();
   window.dispatchEvent(
     new CustomEvent("neon:back",{detail:{page}})
   );
 }

 function updateBack(){
   if(!sdk)return;
   if(page==="home")sdk.BackButton.hide();
   else sdk.BackButton.show();
 }

 async function login(){
   if(!sdk?.initData) {
     return {
       guest:true,
       user:{id:"guest",first_name:"بازیکن مهمان"}
     };
   }

   const response=await fetch(API+"/api/auth",{
     method:"POST",
     headers:{"Content-Type":"application/json"},
     body:JSON.stringify({initData:sdk.initData})
   });

   if(!response.ok)throw new Error("ورود تأیید نشد");

   auth=await response.json();
   return auth;
 }

 function getToken(){
   return auth?.token || "";
 }

 function isEitaa(){
   return !!sdk;
 }

 function alertUser(text){
   if(sdk)sdk.showAlert(text);
   else alert(text);
 }

 init();

 return {
   login,navigate,back,isEitaa,getToken,alertUser,
   get api(){return API}
 };
})();

window.EitaaGame=EitaaGame;

window.addEventListener("DOMContentLoaded",async()=>{
 try{
   const result=await EitaaGame.login();
   const user=result.user;
   document.getElementById("playerName").textContent=
     "خوش آمدی "+(user.first_name || "بازیکن");
 }catch(error){
   document.getElementById("playerName").textContent=
     "ورود به حساب ایتا ناموفق بود";
 }
});
