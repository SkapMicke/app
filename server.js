const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = __dirname;
const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || '0.0.0.0';
const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.webmanifest':'application/manifest+json',
  '.png':'image/png', '.jpg':'image/jpeg', '.json':'application/json; charset=utf-8',
};
http.createServer(async (req,res) => {
  try {
    if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405);res.end();return;}
    const url = new URL(req.url,'http://localhost');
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
}).listen(port,host,()=>console.log('Sounders: http://'+host+':'+port));
