const { spawn } = require('child_process'); const http=require('http');
const URLT=process.argv[2]; const PORT=9400+Math.floor(Math.random()*50);
function get(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(JSON.parse(d)))}).on('error',rej)})}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const chrome=spawn('chromium',['--headless=new','--disable-gpu','--no-sandbox','--remote-debugging-port='+PORT,'--user-data-dir=/tmp/cdp/tp'+PORT,URLT],{stdio:'ignore'});
let l=null;for(let i=0;i<50;i++){try{l=await get('/json/list');if(l.find(t=>t.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(l.find(t=>t.type==='page').webSocketDebuggerUrl);let id=0;const pend=new Map();
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}))});
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(new Error(JSON.stringify(m.error))):p.res(m.result)}};
await new Promise(r=>ws.onopen=r);await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:3,mobile:true});
await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
const ev=async e=>{try{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'EXC';return r.result.value}catch(e){return 'ERR'}};
const C=()=>ev("document.querySelector('#counter')?document.querySelector('#counter').textContent.replace(/[^0-9/]/g,''):''");
for(let i=0;i<40;i++){ if((await C())==='1/7') break; await sleep(300); }
await sleep(1500);
const tap=async(x,y)=>{await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await sleep(35);await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})};
console.log('start', await C());
for(let i=0;i<3;i++){ await tap(200,430); await sleep(500); console.log(' tap'+(i+1), await C()); }
await tap(20,430); await sleep(600); console.log('back ', await C());
const nb=JSON.parse(await ev("(()=>{const r=document.querySelector('#btnNext').getBoundingClientRect();return JSON.stringify([r.left+r.width/2,r.top+r.height/2])})()"));
await ev("document.getElementById('controls').classList.add('show')");
await tap(nb[0],nb[1]); await sleep(700); console.log('btn  ', await C());
chrome.kill();process.exit(0)})();
