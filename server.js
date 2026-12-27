const http = require('node:http');
const {timingSafeEqual}=require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const root = __dirname;
const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || '0.0.0.0';
const installsFile = process.env.SOUNDERS_INSTALLS_FILE || path.join(os.homedir(), '.sounders-app', 'installations.json');
const pushSubscriptionsFile=process.env.SOUNDERS_PUSH_FILE||path.join(os.homedir(),'.sounders-app','push-subscriptions.json');
let installWriteQueue = Promise.resolve();
let galleryCache=null;
let galleryCacheTime=0;
const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.webmanifest':'application/manifest+json',
  '.png':'image/png', '.jpg':'image/jpeg', '.json':'application/json; charset=utf-8',
  '.txt':'text/plain; charset=utf-8',
};

function sendJson(res,status,body) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(body===undefined?'':JSON.stringify(body));
}

function hasValidNotifySecret(req,secret){
  const authorization=req.headers.authorization;
  if(typeof authorization!=='string'||!authorization.startsWith('Bearer '))return false;
  const provided=Buffer.from(authorization.slice(7));
  const expected=Buffer.from(secret);
  return provided.length===expected.length&&timingSafeEqual(provided,expected);
}

async function readInstallations() {
  try {
    const content=await fs.readFile(installsFile,'utf8');
    const ids=JSON.parse(content);
    if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string')) throw new Error('Invalid installation counter data.');
    return ids;
  } catch(err) {
    if(err.code==='ENOENT') return [];
    throw err;
  }
}

async function readPushSubscriptions(){
  try{
    const subscriptions=JSON.parse(await fs.readFile(pushSubscriptionsFile,'utf8'));
    return Array.isArray(subscriptions)?subscriptions:[];
  }catch(error){
    if(error.code==='ENOENT')return[];
    throw error;
  }
}

async function writePushSubscriptions(subscriptions){
  await fs.mkdir(path.dirname(pushSubscriptionsFile),{recursive:true});
  const temporary=pushSubscriptionsFile+'.tmp-'+process.pid;
  await fs.writeFile(temporary,JSON.stringify(subscriptions),'utf8');
  await fs.rename(temporary,pushSubscriptionsFile);
}

function addInstallation(id) {
  const write=async()=>{
    const ids=await readInstallations();
    if(ids.includes(id)) return false;
    await fs.mkdir(path.dirname(installsFile),{recursive:true});
    const temporary=installsFile+'.tmp-'+process.pid;
    await fs.writeFile(temporary,JSON.stringify([...ids,id]),'utf8');
    await fs.rename(temporary,installsFile);
    return true;
  };
  const operation=installWriteQueue.then(write,write);
  installWriteQueue=operation.catch(()=>{});
  return operation;
}

async function readJsonBody(req) {
  let body='';
  for await (const chunk of req) {
    body+=chunk;
    if(body.length>1024) throw Object.assign(new Error('Request body is too large.'),{statusCode:413});
  }
  try {
    return JSON.parse(body);
  } catch {
    throw Object.assign(new Error('Invalid JSON.'),{statusCode:400});
  }
}

async function sendDiscordInstallNotification() {
  const webhookUrl=process.env.DISCORD_WEBHOOK_URL;
  if(!webhookUrl) return;
  const ids=await readInstallations();
  try {
    await fetch(webhookUrl,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        content:'Nedladdning nr **'+ids.length+'**: en ny person har installerat Sounders-appen.',
        allowed_mentions:{parse:[]},
      }),
    });
  } catch(err) {
    console.error('Could not send Discord installation notification:',err);
  }
}

async function handleGalleryApi(res) {
  const now=Date.now();
  if(galleryCache&&now-galleryCacheTime<30*60*1000) return sendJson(res,200,{images:galleryCache});
  try {
    const response=await fetch('https://www.sounders.se/galleri/',{headers:{'User-Agent':'SoundersApp/1.0'}});
    if(!response.ok) throw new Error('Official gallery returned '+response.status+'.');
    const html=await response.text();
    const matches=[...html.matchAll(/https:\/\/www\.sounders\.se\/wp-content\/uploads\/[^"'<> ]+\.(?:jpg|jpeg|png)/gi)].map(match=>match[0].replaceAll('&amp;','&'));
    const images=[...new Set(matches)].map(src=>src.replace(/-\d+x\d+(?=\.(?:jpg|jpeg|png)$)/i,''));
    if(!images.length) throw new Error('No images found.');
    galleryCache=[...new Set(images)];
    galleryCacheTime=now;
    return sendJson(res,200,{images:galleryCache});
  } catch(err) {
    console.error('Could not fetch official gallery:',err);
    return sendJson(res,502,{error:'Kunde inte hämta bildgalleriet från Sounders.'});
  }
}

let historyCache=null;
let historyCacheTime=0;
async function handleHistoryApi(res) {
  const now=Date.now();
  if(historyCache&&now-historyCacheTime<30*60*1000) return sendJson(res,200,{sections:historyCache});
  try {
    const response=await fetch('https://www.sounders.se/historia/',{headers:{'User-Agent':'SoundersApp/1.0'}});
    if(!response.ok) throw new Error('Official history returned '+response.status+'.');
    const html=await response.text();
    const content=html.match(/<main[\s\S]*?<footer/is)?.[0]||html.match(/<article[\s\S]*?<\/article>/is)?.[0]||html;
    const blocks=[...content.matchAll(/<(h[1-6]|p)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(match=>{
      const type=match[1].toLowerCase();
      const text=match[2].replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&#8211;/g,'–').replace(/&#8217;/g,'’').replace(/\s+/g,' ').trim();
      return text?{type,text}:null;
    }).filter(Boolean).filter(block=>block.text.length>20&&!/cookie|integrity policy/i.test(block.text));
    if(!blocks.length) throw new Error('No history text found.');
    historyCache=blocks;
    historyCacheTime=now;
    return sendJson(res,200,{sections:historyCache});
  } catch(err) {
    console.error('Could not fetch official history:',err);
    return sendJson(res,502,{error:'Kunde inte hämta historien från Sounders.'});
  }
}

async function handlePushApi(req,res){
  try{
    const publicKey=process.env.VAPID_PUBLIC_KEY;
    const privateKey=process.env.VAPID_PRIVATE_KEY;
    if(req.method==='POST'&&(!publicKey||!privateKey))return sendJson(res,503,{error:'VAPID_PUBLIC_KEY och VAPID_PRIVATE_KEY saknas.'});
    if(req.method==='GET')return sendJson(res,200,{publicKey});
    if(req.method==='POST'){
      const body=await readJsonBody(req);
      if(body?.action==='notify'){
        const secret=process.env.NOTIFY_API_SECRET;
        if(!secret)return sendJson(res,503,{error:'NOTIFY_API_SECRET saknas i serverns miljövariabler.'});
        if(!hasValidNotifySecret(req,secret))return sendJson(res,401,{error:'Otillåten notifieringsbegäran.'});
      }
      let webPush;
      if(body?.action==='notify'||body?.action==='subscribe'){
        const module=await import('web-push');
        webPush=module.default||module;
      }
      if(body?.action==='notify'||body?.action==='subscribe'){
        if(!publicKey||!privateKey)return sendJson(res,503,{error:'VAPID_PUBLIC_KEY och VAPID_PRIVATE_KEY saknas.'});
        webPush.setVapidDetails(process.env.VAPID_SUBJECT||'mailto:info@sounders.se',publicKey,privateKey);
      }
    if(body?.action==='subscribe'){
      if(!body.subscription?.endpoint||!body.subscription?.keys)return sendJson(res,400,{error:'Ogiltig push-prenumeration.'});
      const subscriptions=await readPushSubscriptions();
      const endpoint=body.subscription.endpoint;
      const updated=subscriptions.filter(item=>item.endpoint!==endpoint);
      updated.push(body.subscription);
      await writePushSubscriptions(updated);
      return sendJson(res,204);
    }
    if(body?.action==='notify'){
      const title=typeof body.title==='string'?body.title.trim():'';
      const text=typeof body.body==='string'?body.body.trim():'';
      if(!title||!text)return sendJson(res,400,{error:'Titel och meddelande krävs.'});
      const subscriptions=await readPushSubscriptions();
      const payload=JSON.stringify({title,body:text,url:body.url||'https://www.soundersapp.se/'});
      let sent=0;
      let removed=0;
      let failed=0;
      const active=[];
      for(const subscription of subscriptions){
        try{
          await webPush.sendNotification(subscription,payload);
          sent++;
          active.push(subscription);
        }catch(error){
          if(error.statusCode===410||error.statusCode===404)removed++;
          else{
            failed++;
            active.push(subscription);
            console.error('Could not send push notification:',error);
          }
        }
      }
      await writePushSubscriptions(active);
      return sendJson(res,200,{sent,total:subscriptions.length,failed,removed});
    }
    }
    res.setHeader('Allow','GET, POST');
    return sendJson(res,405,{error:'Metoden stöds inte.'});
  }catch(error){
    console.error('Push API error:',error);
    return sendJson(res,500,{error:error.message||'Pushnotiser kunde inte behandlas.'});
  }
}

async function handleInstallApi(req,res) {
  if(req.method==='GET') {
    try {
      const ids=await readInstallations();
      return sendJson(res,200,{count:ids.length});
    } catch(err) {
      console.error('Could not read installation counter:',err);
      return sendJson(res,500,{error:'Kunde inte läsa installationsräknaren.'});
    }
  }
  if(req.method==='POST') {
    try {
      const body=await readJsonBody(req);
      if(!body||typeof body.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.id)) {
        return sendJson(res,400,{error:'Ogiltigt installations-id.'});
      }
      const isNew=await addInstallation(body.id.toLowerCase());
      if(isNew) await sendDiscordInstallNotification(body.id.toLowerCase());
      return sendJson(res,204);
    } catch(err) {
      const status=err.statusCode||500;
      if(status===500) console.error('Could not record app installation:',err);
      return sendJson(res,status,{error:status===500?'Kunde inte spara installationen.':err.message});
    }
  }
  res.setHeader('Allow','GET, POST');
  return sendJson(res,405,{error:'Metoden stöds inte.'});
}

const server=http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    if(url.pathname==='/api/installs') {await handleInstallApi(req,res);return;}
    if(url.pathname==='/api/push') {await handlePushApi(req,res);return;}
    if(url.pathname==='/api/gallery') {if(req.method==='GET'){await handleGalleryApi(res)}else{res.setHeader('Allow','GET');sendJson(res,405,{error:'Metoden stöds inte.'})}return;}
    if(url.pathname==='/api/history') {if(req.method==='GET'){await handleHistoryApi(res)}else{res.setHeader('Allow','GET');sendJson(res,405,{error:'Metoden stöds inte.'})}return;}
    if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405);res.end();return;}
    let reqPath = decodeURIComponent(url.pathname);
    if(reqPath === '/') reqPath='/index.html';
    const target=path.resolve(root,'.'+reqPath);
    if(!target.startsWith(root+path.sep) || !mime[path.extname(target)] || target===path.join(root,'server.js')) {
      res.writeHead(404);res.end('Not found');return;
    }
    const content=await fs.readFile(target);
    res.writeHead(200,{'Content-Type':mime[path.extname(target)], 'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:content);
  } catch(err) {res.writeHead(404);res.end('Not found');}
});

async function start() {
  server.listen(port,host,()=>console.log('Sounders: http://'+host+':'+port));
}

start().catch(err=>{
  console.error('Could not start the local server:',err);
  process.exitCode=1;
});
