const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { createHash, timingSafeEqual, randomBytes } = require('node:crypto');
const root = __dirname;
const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || '0.0.0.0';
const installsFile = process.env.SOUNDERS_INSTALLS_FILE || path.join(os.homedir(), '.sounders-app', 'installations.json');
const adminPasswordFile = path.join(os.homedir(), '.sounders-app', 'admin-password');
let adminPassword = process.env.ADMIN_PASSWORD;
let installWriteQueue = Promise.resolve();
const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.webmanifest':'application/manifest+json',
  '.png':'image/png', '.jpg':'image/jpeg', '.json':'application/json; charset=utf-8',
};

function sendJson(res,status,body) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(body===undefined?'':JSON.stringify(body));
}

async function loadOrCreateAdminPassword() {
  await fs.mkdir(path.dirname(adminPasswordFile),{recursive:true});
  try {
    const password=(await fs.readFile(adminPasswordFile,'utf8')).trim();
    if(!password) throw new Error('Local admin password file is empty.');
    return password;
  } catch(err) {
    if(err.code!=='ENOENT') throw err;
  }
  const password=randomBytes(24).toString('hex');
  try {
    await fs.writeFile(adminPasswordFile,password,{encoding:'utf8',flag:'wx',mode:0o600});
    console.log('Lokalt adminlösenord (spara det): '+password);
    console.log('Lösenordet sparas i: '+adminPasswordFile);
    return password;
  } catch(err) {
    if(err.code!=='EEXIST') throw err;
    const existing=(await fs.readFile(adminPasswordFile,'utf8')).trim();
    if(!existing) throw new Error('Local admin password file is empty.');
    return existing;
  }
}

function authorized(req) {
  const authorization=req.headers.authorization||'';
  if(!adminPassword||!authorization.startsWith('Bearer ')) return false;
  const supplied=authorization.slice(7);
  return timingSafeEqual(createHash('sha256').update(supplied).digest(),createHash('sha256').update(adminPassword).digest());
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

function addInstallation(id) {
  const write=async()=>{
    const ids=await readInstallations();
    if(ids.includes(id)) return;
    await fs.mkdir(path.dirname(installsFile),{recursive:true});
    const temporary=installsFile+'.tmp-'+process.pid;
    await fs.writeFile(temporary,JSON.stringify([...ids,id]),'utf8');
    await fs.rename(temporary,installsFile);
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

async function handleInstallApi(req,res) {
  if(req.method==='GET') {
    if(!adminPassword) return sendJson(res,503,{error:'Adminlösenord saknas i serverkonfigurationen.'});
    if(!authorized(req)) return sendJson(res,401,{error:'Fel lösenord.'});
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
  if(!adminPassword) adminPassword=await loadOrCreateAdminPassword();
  server.listen(port,host,()=>console.log('Sounders: http://'+host+':'+port));
}

start().catch(err=>{
  console.error('Could not initialize the local admin password:',err);
  process.exitCode=1;
});
