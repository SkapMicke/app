const { createHash, timingSafeEqual } = require('node:crypto');

const KEY='sounders:installations';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let redisClient;
let redisConnectPromise;

function respond(res,status,body) {
  res.statusCode=status;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(body===undefined) return res.end();
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function authorized(req) {
  const password=process.env.ADMIN_PASSWORD;
  const authorization=req.headers.authorization||'';
  if(!password||!authorization.startsWith('Bearer ')) return false;
  const supplied=authorization.slice(7);
  return timingSafeEqual(createHash('sha256').update(supplied).digest(),createHash('sha256').update(password).digest());
}

async function runCommands(commands) {
  if(process.env.REDIS_URL) {
    if(!redisClient) {
      const { createClient }=require('redis');
      redisClient=createClient({url:process.env.REDIS_URL});
      redisClient.on('error',err=>console.error('Redis connection error:',err));
    }
    if(!redisConnectPromise) {
      redisConnectPromise=redisClient.connect().catch(err=>{
        redisConnectPromise=null;
        throw err;
      });
    }
    await redisConnectPromise;
    return Promise.all(commands.map(([command,key,value])=>{
      if(command==='SCARD') return redisClient.sCard(key);
      if(command==='SADD') return redisClient.sAdd(key,value);
      throw new Error('Unsupported installation counter Redis command.');
    }));
  }
  const baseUrl=process.env.KV_REST_API_URL;
  const token=process.env.KV_REST_API_TOKEN;
  if(!baseUrl||!token) throw new Error('Installation counter storage is not configured.');
  const response=await fetch(baseUrl.replace(/\/+$/,'')+'/pipeline',{
    method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(commands),
  });
  if(!response.ok) throw new Error('Installation counter storage returned '+response.status+'.');
  const result=await response.json();
  if(!Array.isArray(result)||result.some(item=>item.error)) throw new Error('Installation counter storage returned an invalid response.');
  return result.map(item=>item.result);
}

function hasStorageConfig() {
  return Boolean(process.env.REDIS_URL||(process.env.KV_REST_API_URL&&process.env.KV_REST_API_TOKEN));
}

module.exports=async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method==='GET') {
    if(!process.env.ADMIN_PASSWORD) return respond(res,503,{error:'Vercel saknar ADMIN_PASSWORD. Lägg till den under projektets miljövariabler och publicera om.'});
    if(!authorized(req)) return respond(res,401,{error:'Fel lösenord.'});
    if(!hasStorageConfig()) {
      return respond(res,503,{error:'Sätt REDIS_URL eller både KV_REST_API_URL och KV_REST_API_TOKEN i projektets miljövariabler.'});
    }
    try {
      const [count]=await runCommands([['SCARD',KEY]]);
      const parsed=Number(count);
      if(!Number.isSafeInteger(parsed)||parsed<0) throw new Error('Installation counter returned an invalid count.');
      return respond(res,200,{count:parsed});
    } catch(err) {
      console.error('Could not read installation counter:',err);
      return respond(res,502,{error:'Kunde inte läsa installationsräknaren.'});
    }
  }
  if(req.method==='POST') {
    let body=req.body;
    if(typeof body==='string') {
      try {
        body=JSON.parse(body);
      } catch {
        return respond(res,400,{error:'Ogiltig JSON.'});
      }
    }
    const id=body&&body.id;
    if(typeof id!=='string'||!UUID.test(id)) return respond(res,400,{error:'Ogiltigt installations-id.'});
    if(!hasStorageConfig()) {
      return respond(res,503,{error:'Sätt REDIS_URL eller både KV_REST_API_URL och KV_REST_API_TOKEN i projektets miljövariabler.'});
    }
    try {
      await runCommands([['SADD',KEY,id.toLowerCase()]]);
      return respond(res,204);
    } catch(err) {
      console.error('Could not record app installation:',err);
      return respond(res,502,{error:'Kunde inte spara installationen.'});
    }
  }
  res.setHeader('Allow','GET, POST');
  return respond(res,405,{error:'Metoden stöds inte.'});
};
