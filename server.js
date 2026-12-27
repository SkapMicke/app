const http = require('node:http');
const {randomUUID,timingSafeEqual}=require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const root = __dirname;
const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || '0.0.0.0';
const installsFile = process.env.SOUNDERS_INSTALLS_FILE || path.join(os.homedir(), '.sounders-app', 'installations.json');
const announcementFile=process.env.SOUNDERS_MESSAGE_FILE||path.join(os.homedir(),'.sounders-app','announcement.json');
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

function hasValidMessageSecret(req,secret){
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

async function readAnnouncement(){
  try{
    const announcement=JSON.parse(await fs.readFile(announcementFile,'utf8'));
    if(typeof announcement.id!=='string'||typeof announcement.title!=='string'||typeof announcement.message!=='string'){
      throw new Error('Stored app message is invalid.');
    }
    return announcement;
  }catch(error){
    if(error.code==='ENOENT')return null;
    throw error;
  }
}

async function writeAnnouncement(announcement){
  await fs.mkdir(path.dirname(announcementFile),{recursive:true});
  const temporary=announcementFile+'.tmp-'+process.pid;
  await fs.writeFile(temporary,JSON.stringify(announcement),'utf8');
  await fs.rename(temporary,announcementFile);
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

async function readJsonBody(req,maxLength=1024) {
  let body='';
  for await (const chunk of req) {
    body+=chunk;
    if(body.length>maxLength) throw Object.assign(new Error('Request body is too large.'),{statusCode:413});
  }
  try {
    return JSON.parse(body);
  } catch {
    throw Object.assign(new Error('Invalid JSON.'),{statusCode:400});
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

async function handleMessageApi(req,res){
  try{
    if(req.method==='GET')return sendJson(res,200,{announcement:await readAnnouncement()});
    if(req.method!=='POST'){
      res.setHeader('Allow','GET, POST');
      return sendJson(res,405,{error:'Metoden stöds inte.'});
    }
    const secret=process.env.NOTIFY_API_SECRET;
    if(!secret)return sendJson(res,503,{error:'NOTIFY_API_SECRET saknas i serverns miljövariabler.'});
    if(!hasValidMessageSecret(req,secret))return sendJson(res,401,{error:'Otillåten begäran.'});
    const body=await readJsonBody(req,4096);
    const message=typeof body?.message==='string'?body.message.trim():'';
    const title=typeof body?.title==='string'?body.title.trim():'';
    if(!message||message.length>1500)return sendJson(res,400,{error:'Meddelandet måste innehålla 1–1500 tecken.'});
    if(title.length>100)return sendJson(res,400,{error:'Rubriken får innehålla högst 100 tecken.'});
    const announcement={
      id:randomUUID(),
      title:title||'Meddelande från Sounders',
      message,
      createdAt:new Date().toISOString(),
    };
    await writeAnnouncement(announcement);
    return sendJson(res,200,{announcement});
  }catch(error){
    const status=error.statusCode||500;
    if(status===500)console.error('App message API error:',error);
    return sendJson(res,status,{error:status===500?'Appmeddelandet kunde inte behandlas.':error.message});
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
      await addInstallation(body.id.toLowerCase());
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
    if(url.pathname==='/api/message') {await handleMessageApi(req,res);return;}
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
