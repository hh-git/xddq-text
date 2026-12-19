const {spawn}=require('child_process'),fs=require('fs'),http=require('http');
const exe=process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const path=require('path'),dir=path.join(__dirname,'..');
const url=require('url').pathToFileURL(path.join(dir,'index.html')).href;
const port=9333;
const profile=dir+'/.edge-test-profile';
fs.rmSync(profile,{recursive:true,force:true});
const proc=spawn(exe,['--headless=new','--disable-gpu','--no-sandbox','--remote-debugging-port='+port,'--user-data-dir='+profile,'--window-size=1440,1050',url],{stdio:'ignore'});
function getJson(u){return new Promise((res,rej)=>{http.get(u,r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej);});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 let targets=null; for(let i=0;i<40;i++){ try{ targets=await getJson('http://127.0.0.1:'+port+'/json'); if(targets&&targets.some(t=>t.type==='page'&&t.url.includes('index.html'))) break; }catch(e){} await sleep(300); }
 if(!targets) throw new Error('no targets');
 const t=targets.find(t=>t.type==='page'&&t.url.includes('index.html'));
 const ws=new WebSocket(t.webSocketDebuggerUrl);
 await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
 let id=0; const pend=new Map();
 ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
 const cmd=(method,params={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
 const ev=async(expr)=>{const r=await cmd('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.result&&r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result&&r.result.result&&r.result.result.value;};
 await cmd('Page.enable'); await cmd('Runtime.enable');
 const out={};
 await sleep(600);
 out.initLog=await ev("document.querySelector('#log').innerText.slice(0,60)");
 out.chops0=await ev("__XDDQ.getState().stats.chops");
 await ev("for(let i=0;i<6;i++) document.querySelector('[data-act=\"chop\"]').click(); 1");
 out.chops1=await ev("__XDDQ.getState().stats.chops");
 out.afterChopLog=await ev("document.querySelector('#log').innerText.slice(-160)");
 // tabs
 const tabs=['equip','pet','adv','realm','shop','tasks','codex','save','tree'];
 out.tabs={};
 for(const tb of tabs){ await ev(`document.querySelector('[data-tab="${tb}"]').click(); 1`); await sleep(80); out.tabs[tb]=await ev("(()=>{const t=document.querySelector('#content').innerText; return {len:t.length, head:t.replace(/\\s+/g,' ').slice(0,70)}})()"); }
 // pet summon
 await ev("__XDDQ.getState().items[100010]=100; document.querySelector('[data-tab=\"pet\"]').click(); 1");
 await sleep(80);
 await ev("document.querySelector('[data-act=\"summonPet\"]').click(); 1"); await sleep(60);
 await ev("document.querySelector('[data-act=\"summonPet\"]').click(); 1"); await sleep(60);
 out.pets=await ev("Object.keys(__XDDQ.getState().pets).length");
 out.petTabText=await ev("document.querySelector('#content').innerText.replace(/\\s+/g,' ').slice(0,180)");
 // battle on adventure tab
 await ev("document.querySelector('[data-tab=\"adv\"]').click(); 1"); await sleep(60);
 await ev("document.querySelector('[data-act=\"battle\"]').click(); 1"); await sleep(80);
 out.battleExists=await ev("!!window.__XDDQ && document.querySelector('#content').innerText.includes('最近一战')");
 out.battleText=await ev("document.querySelector('#content').innerText.replace(/\\s+/g,' ').slice(-220)");
 // export save
 await ev("document.querySelector('[data-tab=\"save\"]').click(); 1"); await sleep(60);
 await ev("document.querySelector('[data-act=\"exportSave\"]').click(); 1"); await sleep(60);
 out.exportLen=await ev("document.querySelector('#savebox').value.length");
 // screenshot tree tab with some progress
 await ev("document.querySelector('[data-tab=\"tree\"]').click(); 1"); await sleep(150);
 const shot=await cmd('Page.captureScreenshot',{format:'png'});
 fs.writeFileSync(dir+'/screenshots/shot_tree2.png',Buffer.from(shot.result.data,'base64'));
 await ev("document.querySelector('[data-tab=\"pet\"]').click(); 1"); await sleep(150);
 const shot2=await cmd('Page.captureScreenshot',{format:'png'});
 fs.writeFileSync(dir+'/screenshots/shot_pet.png',Buffer.from(shot2.result.data,'base64'));
 console.log(JSON.stringify(out,null,1));
 ws.close(); proc.kill();
})().catch(e=>{console.error('ERR',e); try{proc.kill()}catch(_){} process.exit(1);});
