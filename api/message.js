const {randomUUID,timingSafeEqual}=require('node:crypto');

const MESSAGE_KEY='sounders:app-message';
let redisClient;
let redisConnectPromise;

function respond(res,status,body){
  res.statusCode=status;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.end(JSON.stringify(body));
}

async function runCommand(command,key,value){
  if(process.env.REDIS_URL){
    if(!redisClient){
      const {createClient}=require('redis');
      redisClient=createClient({url:process.env.REDIS_URL});
      redisClient.on('error',error=>console.error('Redis connection error:',error));
    }
    if(!redisConnectPromise){
      redisConnectPromise=redisClient.connect().catch(error=>{
        redisConnectPromise=null;
        throw error;
      });
    }
    await redisConnectPromise;
    if(command==='GET')return redisClient.get(key);
    if(command==='SET')return redisClient.set(key,value);
    throw new Error('Unsupported app message storage command.');
  }
  const baseUrl=process.env.KV_REST_API_URL;
  const token=process.env.KV_REST_API_TOKEN;
  if(!baseUrl||!token)throw new Error('App message storage is not configured.');
  const commands=command==='GET'?[['GET',key]]:[['SET',key,value]];
  const response=await fetch(baseUrl.replace(/\/+$/,'')+'/pipeline',{
    method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(commands),
  });
  if(!response.ok)throw new Error('App message storage returned '+response.status+'.');
  const result=await response.json();
  if(!Array.isArray(result)||result.length!==1||result[0].error)throw new Error('App message storage returned an invalid response.');
  return result[0].result;
}

function hasValidSecret(req,secret){
  const authorization=req.headers?.authorization;
  if(typeof authorization!=='string'||!authorization.startsWith('Bearer '))return false;
  const provided=Buffer.from(authorization.slice(7));
  const expected=Buffer.from(secret);
  return provided.length===expected.length&&timingSafeEqual(provided,expected);
}

function parseAnnouncement(value){
  if(!value)return null;
  const announcement=JSON.parse(value);
  if(typeof announcement.id!=='string'||typeof announcement.title!=='string'||typeof announcement.message!=='string'){
    throw new Error('Stored app message is invalid.');
  }
  return announcement;
}

module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  try{
    if(req.method==='GET'){
      const value=await runCommand('GET',MESSAGE_KEY);
      return respond(res,200,{announcement:parseAnnouncement(value)});
    }
    if(req.method!=='POST'){
      res.setHeader('Allow','GET, POST');
      return respond(res,405,{error:'Metoden stöds inte.'});
    }
    const secret=process.env.NOTIFY_API_SECRET;
    if(!secret)return respond(res,503,{error:'NOTIFY_API_SECRET saknas i serverns miljövariabler.'});
    if(!hasValidSecret(req,secret))return respond(res,401,{error:'Otillåten begäran.'});
    let body=req.body;
    if(typeof body==='string'){
      try{body=JSON.parse(body)}catch{return respond(res,400,{error:'Ogiltig JSON.'})}
    }
    const message=typeof body?.message==='string'?body.message.trim():'';
    const title=typeof body?.title==='string'?body.title.trim():'';
    if(!message||message.length>1500)return respond(res,400,{error:'Meddelandet måste innehålla 1–1500 tecken.'});
    if(title.length>100)return respond(res,400,{error:'Rubriken får innehålla högst 100 tecken.'});
    const announcement={
      id:randomUUID(),
      title:title||'Meddelande från Sounders',
      message,
      createdAt:new Date().toISOString(),
    };
    await runCommand('SET',MESSAGE_KEY,JSON.stringify(announcement));
    return respond(res,200,{announcement});
  }catch(error){
    console.error('App message API error:',error);
    return respond(res,500,{error:'Appmeddelandet kunde inte behandlas.'});
  }
};
