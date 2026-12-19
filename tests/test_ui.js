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
 // 检查全部标签页渲染
 const tabs=await ev("__XDDQ.TABS.map(x=>x[0])");
 out.tabs={}; let badTabs=[];
 for(const tb of tabs){
   await ev(`document.querySelector('[data-tab="${tb}"]').click(); 1`); await sleep(60);
   const info=await ev("(()=>{const t=document.querySelector('#content').innerText; return {len:t.length, head:t.replace(/\\s+/g,' ').slice(0,50)}})()");
   out.tabs[tb]=info; if(!info || info.len<50) badTabs.push(tb);
 }
 out.tabCount=tabs.length; out.badTabs=badTabs;
 // 给予充足资源后实际点击拓展玩法按钮
 await ev("(()=>{const s=__XDDQ.getState(); Object.assign(s.items,{100000:1e8,100003:1e9,100004:1e7,100009:1e6,100010:1e6,100023:200,100005:1e6,100006:1e6,100025:100,100362:1000}); s.realm=500; return 1;})()");
 async function clickTab(tb){ await ev(`document.querySelector('[data-tab="${tb}"]').click(); 1`); await sleep(60); }
 async function clickAct(act, times=1, selector=''){ for(let i=0;i<times;i++){ await ev(`(()=>{const el=document.querySelector('${selector||'[data-act="'+act+'"]'}'); if(!el) throw new Error('missing [data-act="${act}"]'); el.click(); return 1;})()`); await sleep(50); } }
 async function clickActBy(act,selector){ await ev(`(()=>{const el=document.querySelector('${selector}'); if(!el) throw new Error('missing ${selector}'); el.click(); return 1;})()`); await sleep(50); }
 // 精怪
 await clickTab('spirit'); await clickAct('summonSpirit',2); out.spirits=await ev("Object.keys(__XDDQ.getState().spirits).length");
 // 座驾
 await clickTab('mount'); await clickAct('mountTrain',2); out.mountProgress=await ev("__XDDQ.getState().mount.progress");
 // 丹道
 await clickTab('elixir'); await clickAct('elixirPlant'); await clickActBy('elixirForce','[data-act="elixirForce"]'); await clickActBy('elixirHarvest','[data-act="elixirHarvest"]');
 out.elixirHarbs=await ev("Object.keys(__XDDQ.getState().elixir.herbs).length");
 // 垂钓
 await clickTab('fishing'); await clickAct('fishCast'); out.fishCasts=await ev("__XDDQ.getState().fish.casts");
 // 庭院
 await clickTab('yard'); await clickAct('yardUpgrade',2); out.yardProsperity=await ev("__XDDQ.getState().yard.prosperity");
 // 命途
 await clickTab('destiny'); await clickAct('destinyDraw'); await clickAct('destinyChallenge'); out.destinyCards=await ev("Object.keys(__XDDQ.getState().destiny.cards).length");
 // 珍宝阁
 await clickTab('auction'); await clickAct('auctionDraw'); out.auctionDraws=await ev("__XDDQ.getState().auction.draws");
 // 道玉
 await clickTab('gem'); await clickAct('gemDraw',2); out.gems=await ev("Object.keys(__XDDQ.getState().gems.owned).length");
 // 天赋 / 神通 / 法宝 / 内丹 / 门徒 / 职业 / 星图
 await clickTab('talent'); await clickAct('talentDraw'); out.talents=await ev("Object.keys(__XDDQ.getState().talents.owned).length");
 await clickTab('magic'); await clickAct('magicLearn',2); out.magics=await ev("Object.keys(__XDDQ.getState().magics.levels).length");
 await clickTab('treasure'); await clickAct('treasureDraw'); out.treasures=await ev("Object.keys(__XDDQ.getState().treasures.owned).length");
 await clickTab('neidan'); await clickAct('neidanDraw'); out.neidans=await ev("Object.keys(__XDDQ.getState().neidan.owned).length");
 await clickTab('pupil'); await clickAct('pupilRecruit'); out.pupils=await ev("__XDDQ.getState().pupils.list.length");
 await clickTab('career'); await clickAct('careerChallenge'); out.careerWins=await ev("__XDDQ.getState().career.wins");
 await clickTab('star'); await clickAct('starUp'); await clickAct('buyStarItem'); await clickAct('reikiUp'); await clickAct('artifactDraw'); out.star=await ev("__XDDQ.getState().star.level");
 // 活动
 await clickTab('activity'); await clickAct('activitySign'); await clickAct('activityFund'); await clickAct('activityRecall'); await clickAct('activityHaoDraw'); await clickAct('activityArena'); await clickAct('frogBless'); await clickAct('linkageInvite'); out.signDays=await ev("__XDDQ.getState().activity.signDays");
 // 第四批：太古灵兽 / 助手 / 三界试炼 / 命牌雀戏
 await clickTab('ancient'); await clickAct('ancientAwaken'); out.ancientPets=await ev("Object.keys(__XDDQ.getState().pets).filter(id=>Number(id)>=116001&&Number(id)<=116004).length");
 await clickTab('assistant'); await clickAct('assistantDraw'); out.assistants=await ev("Object.keys(__XDDQ.getState().assistant.owned).length");
 await clickTab('zhongkui'); await clickAct('modeChallenge'); out.zhongkuiWins=await ev("__XDDQ.getState().modes.zhongkui.wins");
 await clickTab('xiyou'); await clickAct('modeChallenge'); out.xiyouWins=await ev("__XDDQ.getState().modes.xiyou.wins");
 await clickTab('zombie'); await clickAct('modeChallenge'); out.zombieWins=await ev("__XDDQ.getState().modes.zombie.wins");
 await clickTab('destiny'); await clickAct('mahjongPlay'); out.mahjong=await ev("__XDDQ.getState().destiny.mahjong");
 // 第五批：妖盟 / 洞府
 await clickTab('union'); await clickAct('unionCreate'); await clickAct('unionDonate'); out.unionExp=await ev("__XDDQ.getState().union.exp");
 await clickTab('cave'); await clickAct('caveExplore'); out.cavePlots=await ev("__XDDQ.getState().cave.plots.length");
 // 导出存档
 await clickTab('save'); await clickAct('exportSave'); out.exportLen=await ev("document.querySelector('#savebox').value.length");
 // 截图
 await clickTab('tree'); await sleep(150);
 const shot=await cmd('Page.captureScreenshot',{format:'png'});
 fs.writeFileSync(dir+'/screenshots/shot_tree2.png',Buffer.from(shot.result.data,'base64'));
 await clickTab('pet'); await sleep(150);
 const shot2=await cmd('Page.captureScreenshot',{format:'png'});
 fs.writeFileSync(dir+'/screenshots/shot_pet.png',Buffer.from(shot2.result.data,'base64'));
 await clickTab('elixir'); await sleep(150);
 const shot3=await cmd('Page.captureScreenshot',{format:'png'});
 fs.writeFileSync(dir+'/screenshots/shot_elixir.png',Buffer.from(shot3.result.data,'base64'));
 console.log(JSON.stringify(out,null,1));
 ws.close(); proc.kill();
})().catch(e=>{console.error('ERR',e); try{proc.kill()}catch(_){} process.exit(1);});
