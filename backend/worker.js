
const encoder = new TextEncoder();

function json(data,status=200){
 return new Response(JSON.stringify(data),{
   status,
   headers:{
     "Content-Type":"application/json",
     "Access-Control-Allow-Origin":"*",
     "Access-Control-Allow-Headers":"Content-Type,Authorization",
     "Access-Control-Allow-Methods":"GET,POST,OPTIONS"
   }
 });
}

function base64url(bytes){
 return btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}

function fromBase64url(value){
 value=value.replace(/-/g,"+").replace(/_/g,"/");
 return Uint8Array.from(atob(value),c=>c.charCodeAt(0));
}

async function hmac(key,data){
 const cryptoKey=await crypto.subtle.importKey(
  "raw",key,{name:"HMAC",hash:"SHA-256"},false,["sign"]
 );
 return new Uint8Array(
  await crypto.subtle.sign("HMAC",cryptoKey,encoder.encode(data))
 );
}

async function signToken(payload,secret){
 const body=base64url(encoder.encode(JSON.stringify(payload)));
 const signature=await hmac(encoder.encode(secret),body);
 return body+"."+base64url(signature);
}

async function verifyToken(token,secret){
 try{
  const parts=token.split(".");
  if(parts.length!==2)return null;

  const expected=await hmac(
   encoder.encode(secret),parts[0]
  );

  const actual=fromBase64url(parts[1]);

  if(expected.length!==actual.length)return null;

  let diff=0;
  for(let i=0;i<expected.length;i++){
   diff|=expected[i]^actual[i];
  }
  if(diff!==0)return null;

  const payload=JSON.parse(
   new TextDecoder().decode(fromBase64url(parts[0]))
  );

  if(payload.exp<Date.now()/1000)return null;
  return payload;
 }catch(e){
  return null;
 }
}

async function verifyInitData(initData,botToken,maxAge){
 if(typeof initData!=="string"||initData.length>8192)return null;

 try{
  const params=new URLSearchParams(initData);
  const hash=params.get("hash");
  if(!hash)return null;

  params.delete("hash");

  const entries=[...params.entries()].sort(
   (a,b)=>a[0].localeCompare(b[0])
  );

  const checkString=entries.map(
   ([key,value])=>key+"="+value
  ).join("\n");

  const secret=await hmac(
   encoder.encode("WebAppData"),botToken
  );

  const expected=await hmac(secret,checkString);
  const actual=fromHex(hash);

  if(!actual||actual.length!==expected.length)return null;

  let diff=0;
  for(let i=0;i<expected.length;i++){
   diff|=expected[i]^actual[i];
  }
  if(diff!==0)return null;

  const authDate=Number(params.get("auth_date"));
  const now=Math.floor(Date.now()/1000);

  if(!Number.isFinite(authDate))return null;
  if(authDate>now+60)return null;
  if(now-authDate>maxAge)return null;

  const user=JSON.parse(params.get("user")||"null");
  if(!user?.id)return null;

  return user;
 }catch(e){
  return null;
 }
}

function fromHex(hex){
 if(!/^[a-f0-9]{64}$/i.test(hex))return null;
 const out=new Uint8Array(32);
 for(let i=0;i<32;i++){
  out[i]=parseInt(hex.slice(i*2,i*2+2),16);
 }
 return out;
}

function seasonId(){
 const now=new Date();
 const date=new Date(Date.UTC(
  now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()
 ));
 const day=date.getUTCDay()||7;
 date.setUTCDate(date.getUTCDate()+4-day);

 const yearStart=new Date(Date.UTC(date.getUTCFullYear(),0,1));
 const week=Math.ceil(
  (((date-yearStart)/86400000)+1)/7
 );
 return date.getUTCFullYear()+"-W"+String(week).padStart(2,"0");
}

async function getPlayer(request,env){
 const auth=request.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return null;

 return await verifyToken(
  auth.slice(7),env.SESSION_SECRET
 );
}

export default {
 async fetch(request,env){
  const url=new URL(request.url);
  const path=url.pathname;

  if(request.method==="OPTIONS"){
   return new Response(null,{
    headers:{
     "Access-Control-Allow-Origin":"*",
     "Access-Control-Allow-Headers":"Content-Type,Authorization",
     "Access-Control-Allow-Methods":"GET,POST,OPTIONS"
    }
   });
  }

  if(!env.DB||!env.BOT_TOKEN||!env.SESSION_SECRET){
   return json({error:"Server configuration missing"},500);
  }

  try{

   // ورود با Init Data
   if(path==="/api/auth"&&request.method==="POST"){
    const body=await request.json();
    const user=await verifyInitData(
     body.initData,
     env.BOT_TOKEN,
     Number(env.MAX_INIT_AGE||3600)
    );

    if(!user)return json({error:"Invalid Init Data"},401);

    const id=String(user.id);
    const name=String(user.first_name||"بازیکن").slice(0,40);
    const now=Math.floor(Date.now()/1000);

    await env.DB.prepare(`
      INSERT INTO players(id,name,created_at,last_seen)
      VALUES(?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET
      name=excluded.name,
      last_seen=excluded.last_seen
    `).bind(id,name,now,now).run();

    const token=await signToken({
      sub:id,
      exp:Math.floor(Date.now()/1000)+86400
    },env.SESSION_SECRET);

    return json({
      token,
      user:{id,first_name:name}
    });
   }

   // رتبه‌بندی
   if(path==="/api/leaderboard"&&request.method==="GET"){
    const season=seasonId();
    const auth=await getPlayer(request,env);

    const result=await env.DB.prepare(`
      SELECT p.id,p.name,MAX(s.score) AS score
      FROM scores s
      JOIN players p ON p.id=s.player_id
      WHERE s.season=?
      GROUP BY p.id,p.name
      ORDER BY score DESC
      LIMIT 100
    `).bind(season).all();

    let myRank=null;

    if(auth){
     const mine=await env.DB.prepare(`
       SELECT COUNT(*)+1 AS rank FROM (
         SELECT player_id,MAX(score) AS best
         FROM scores WHERE season=?
         GROUP BY player_id
       ) WHERE best>(
         SELECT COALESCE(MAX(score),0)
         FROM scores WHERE season=? AND player_id=?
       )
     `).bind(season,season,auth.sub).first();

     const exists=await env.DB.prepare(`
       SELECT COUNT(*) AS n FROM scores
       WHERE season=? AND player_id=?
     `).bind(season,auth.sub).first();

     if(exists.n)myRank=mine.rank;
    }

    return json({
     season,
     myRank,
     players:result.results||[]
    });
   }

   // ثبت رکورد
   if(path==="/api/score"&&request.method==="POST"){
    const auth=await getPlayer(request,env);
    if(!auth)return json({error:"Unauthorized"},401);

    const body=await request.json();
    const score=Number(body.score);

    if(!Number.isSafeInteger(score)||score<0||score>1000000){
     return json({error:"Invalid score"},400);
    }

    const id=String(auth.sub);
    const now=Math.floor(Date.now()/1000);
    const season=seasonId();

    // محدودیت ارسال نتایج برای کاهش اسپم
    const recent=await env.DB.prepare(`
      SELECT created_at FROM scores
      WHERE player_id=?
      ORDER BY created_at DESC LIMIT 1
    `).bind(id).first();

    if(recent&&now-recent.created_at<8){
     return json({error:"Please wait before submitting"},429);
    }

    await env.DB.batch([
     env.DB.prepare(`
       INSERT INTO scores(player_id,score,season,created_at)
       VALUES(?,?,?,?)
     `).bind(id,score,season,now),

     env.DB.prepare(`
       UPDATE players SET
       best_score=MAX(best_score,?),
       total_games=total_games+1,
       last_seen=?
       WHERE id=?
     `).bind(score,now,id)
    ]);

    return json({
     ok:true,
     score,
     season
    });
   }

   if(path==="/api/health"){
    return json({ok:true,app:"NEON RIFT"});
   }

   return json({error:"Not found"},404);

  }catch(error){
   console.error(error);
   return json({error:"Internal server error"},500);
  }
 }
};
