const { spawn } = require('child_process'); const http=require('http'); const fs=require('fs');
const URLT=process.argv[2]; const PORT=9811;
function get(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(JSON.parse(d)))}).on('error',rej)})}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const chrome=spawn('chromium',['--headless=new','--disable-gpu','--no-sandbox','--remote-debugging-port='+PORT,'--user-data-dir=/tmp/cdp/dl'+PORT,'about:blank'],{stdio:'ignore'});
let l=null;for(let i=0;i<50;i++){try{l=await get('/json/list');if(l.find(t=>t.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(l.find(t=>t.type==='page').webSocketDebuggerUrl);let id=0;const pend=new Map();
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}))});
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(new Error(JSON.stringify(m.error))):p.res(m.result)}};
await new Promise(r=>ws.onopen=r);
await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:'/tmp/lz/dl',eventsEnabled:true});
await send('Page.enable');
await send('Page.navigate',{url:URLT});
for(let i=0;i<26;i++){
  await sleep(1500);
  const files=fs.readdirSync('/tmp/lz/dl').filter(f=>!f.endsWith('.crdownload'));
  if(files.length){console.log('GOT',files.join(','),files.map(f=>fs.statSync('/tmp/lz/dl/'+f).size).join(','));break;}
}
console.log('DIR', fs.readdirSync('/tmp/lz/dl').join(','));
chrome.kill();process.exit(0)})();
