const {timingSafeEqual}=require('node:crypto');
const SUBSCRIPTIONS_KEY='sounders:push-subscriptions';
let redisClient;
let redisConnectPromise;

function respond(res,status,body){
  res.statusCode=status;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.end(body===undefined?'':JSON.stringify(body));
}

async function runCommands(commands){
  if(process.env.REDIS_URL){
    if(!redisClient){
      const {createClient}=require('redis');
      redisClient=createClient({url:process.env.REDIS_URL});
      redisClient.on('error',err=>console.error('Redis connection error:',err));
    }
    if(!redisConnectPromise){
      redisConnectPromise=redisClient.connect().catch(err=>{
        redisConnectPromise=null;
        throw err;
      });
    }
    await redisConnectPromise;
    return Promise.all(commands.map(([command,key,value])=>{
      if(command==='SADD') return redisClient.sAdd(key,value);
      if(command==='SREM') return redisClient.sRem(key,value);
      if(command==='SMEMBERS') return redisClient.sMembers(key);
      throw new Error('Unsupported push Redis command.');
    }));
  }
  const baseUrl=process.env.KV_REST_API_URL;
  const token=process.env.KV_REST_API_TOKEN;
  if(!baseUrl||!token) throw new Error('Push storage is not configured.');
  const response=await fetch(baseUrl.replace(/\/+$/,'')+'/pipeline',{
    method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(commands),
  });
  if(!response.ok) throw new Error('Push storage returned '+response.status+'.');
  const result=await response.json();
  if(!Array.isArray(result)||result.some(item=>item.error)) throw new Error('Push storage returned an invalid response.');
  return result.map(item=>item.result);
}

async function configurePush(){
  const module=await import('web-push');
  const webPush=module.default||module;
  const publicKey=process.env.VAPID_PUBLIC_KEY;
  const privateKey=process.env.VAPID_PRIVATE_KEY;
  if(!publicKey||!privateKey) throw new Error('VAPID_PUBLIC_KEY och VAPID_PRIVATE_KEY saknas.');
  webPush.setVapidDetails(process.env.VAPID_SUBJECT||'mailto:info@sounders.se',publicKey,privateKey);
  return {publicKey,webPush};
}

function hasValidNotifySecret(req,secret){
  const authorization=req.headers?.authorization;
  if(typeof authorization!=='string'||!authorization.startsWith('Bearer '))return false;
  const provided=Buffer.from(authorization.slice(7));
  const expected=Buffer.from(secret);
  return provided.length===expected.length&&timingSafeEqual(provided,expected);
}

module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  try{
    let body=req.body;
    if(typeof body==='string'){
      try{body=JSON.parse(body)}catch{return respond(res,400,{error:'Ogiltig JSON.'})}
    }
    if(req.method==='POST'&&body?.action==='notify'){
      const secret=process.env.NOTIFY_API_SECRET;
      if(!secret)return respond(res,503,{error:'NOTIFY_API_SECRET saknas i serverns miljövariabler.'});
      if(!hasValidNotifySecret(req,secret))return respond(res,401,{error:'Otillåten notifieringsbegäran.'});
    }
    let publicKey=process.env.VAPID_PUBLIC_KEY;
    let webPush;
    if(req.method==='POST'&&(body?.action==='notify'||body?.action==='subscribe')){
      const configured=await configurePush();
      publicKey=configured.publicKey;
      webPush=configured.webPush;
    }
    if(req.method==='GET') return respond(res,200,{publicKey});
    if(req.method==='POST'&&body?.action==='subscribe'){
      if(!body.subscription||typeof body.subscription.endpoint!=='string'||!body.subscription.keys)return respond(res,400,{error:'Ogiltig push-prenumeration.'});
      await runCommands([['SADD',SUBSCRIPTIONS_KEY,JSON.stringify(body.subscription)]]);
      return respond(res,204);
    }
    if(req.method==='POST'&&body?.action==='notify'){
      const title=typeof body.title==='string'?body.title.trim():'';
      const text=typeof body.body==='string'?body.body.trim():'';
      if(!title||!text)return respond(res,400,{error:'Titel och meddelande krävs.'});
      const [subscriptions]=await runCommands([['SMEMBERS',SUBSCRIPTIONS_KEY]]);
      const payload=JSON.stringify({title,body:text,url:body.url||'https://www.soundersapp.se/'});
      let sent=0;
      let removed=0;
      let failed=0;
      await Promise.all((subscriptions||[]).map(async value=>{
        let subscription;
        try{subscription=JSON.parse(value)}catch(error){
          failed++;
          console.error('Could not parse stored push subscription:',error);
          return;
        }
        try{
          await webPush.sendNotification(subscription,payload);
          sent++;
        }catch(error){
          if(error.statusCode===410||error.statusCode===404){
            removed++;
            await runCommands([['SREM',SUBSCRIPTIONS_KEY,value]]);
          }else{
            failed++;
            console.error('Could not send push notification:',error);
          }
        }
      }));
      return respond(res,200,{sent,total:(subscriptions||[]).length,failed,removed});
    }
    res.setHeader('Allow','GET, POST');
    return respond(res,405,{error:'Metoden stöds inte.'});
  }catch(error){
    console.error('Push API error:',error);
    return respond(res,500,{error:error.message||'Pushnotiser kunde inte behandlas.'});
  }
};
