import {create} from './server.mjs'
import assert from 'node:assert/strict'
import http from 'node:http'
const server=create()
await new Promise(r=>server.listen(0,'127.0.0.1',r))
function call(path,method='GET',headers={}){
 return new Promise((resolve,reject)=>http.request({host:'127.0.0.1',port:server.address().port,path,method,headers},res=>{
 let body='';res.on('data',d=>body+=d);res.on('end',()=>resolve({body,code:res.statusCode,h:res.headers}))
 }).on('error',reject).end())
}
try{
let n=0
for(const [path,method,status] of [['/','GET',200],['/ui.js','GET',200],['/ui.css','GET',200],['/','HEAD',200],['/','POST',405],['/server.mjs','GET',404],['/?private=sample','GET',404],['/api','GET',404]]){
 const {code,h,body}=await call(path,method);n++
 assert.equal(code,status);assert.equal(h['cache-control'],'no-store');assert.equal(h['x-frame-options'],'DENY')
 assert.match(h['content-security-policy'],/connect-src 'self'/);assert.equal(h['set-cookie'],undefined)
 assert.doesNotMatch(body,/innerHTML|localStorage|sessionStorage|indexedDB/)
 if(method==='HEAD')assert.equal(body,'')
}
assert.equal((await call('/','GET',{Host:'other.invalid'})).code,403)
assert.equal((await call('/','GET',{'Sec-Fetch-Site':'cross-site'})).code,403)
while(n++<120)assert.equal((await call('/','HEAD')).code,200)
assert.equal((await call('/')).code,429)
console.log('PASS routes, headers, storage checks, host, cross-site and rate limit')
}finally{server.close()}
