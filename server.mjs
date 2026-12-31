import {randomUUID} from 'node:crypto'
import {openQueue} from './queue.mjs'
import http from 'node:http'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const assets=new Map()
for(const [route,file,mime] of [['/','index.html','text/html'],['/intro.mp4','intro.mp4','video/mp4'],['/vendor/anime.js','vendor/anime.js','text/javascript'],['/samples.js','samples.js','text/javascript'],['/ui.js','ui.js','text/javascript'],['/review','review.html','text/html'],['/review.js','review.js','text/javascript'],['/ui.css','ui.css','text/css']]){
 assets.set(route,[readFileSync(new URL(file,import.meta.url)),mime])
}
const headers={
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; media-src 'self'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; require-trusted-types-for 'script'",
 'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
 'Referrer-Policy':'no-referrer','Cache-Control':'no-store',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), display-capture=()',
 'Cross-Origin-Resource-Policy':'same-origin','Cross-Origin-Opener-Policy':'same-origin'
}
export function create(file,options){
 const queue=openQueue(file,options)
 const counts=new Map()
 const server=http.createServer({maxHeaderSize:8192,requestTimeout:10000,headersTimeout:5000},(req,res)=>{
  const reply=(code,data='',type='text/plain',extra={})=>{
   res.writeHead(code,{...headers,'Content-Type':type.startsWith('text/')?type+'; charset=utf-8':type,...extra})
   res.end(req.method==='HEAD'?undefined:data)
  }
  if(req.headers.host!=='127.0.0.1:'+server.address().port)return reply(403)
  if(req.headers['sec-fetch-site']==='cross-site')return reply(403)
  const key=req.socket.remoteAddress, now=Date.now()
  let window=counts.get(key)
  if(!window||now>=window.until){window={until:now+60000,count:0};counts.set(key,window)}
  if(++window.count>120)return reply(429,'','text/plain',{'Retry-After':String(Math.ceil((window.until-now)/1000))})
  if(req.url.startsWith('/api/'))return queue.handle(req,res,reply)
  if(!['GET','HEAD'].includes(req.method))return reply(405,'','text/plain',{Allow:'GET, HEAD'})
  const asset=assets.get(req.url)
  if(!asset)return reply(404)
  reply(200,...asset)
 })
 server.on('close',()=>queue.close())
 return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const moderatorKey=randomUUID()
 create('demo-v07.sqlite',{moderatorKey}).listen(4174,'127.0.0.1',()=>console.log('HerFlow demo at http://127.0.0.1:4174\nReview at http://127.0.0.1:4174/review • Local key (keep private): '+moderatorKey))
}