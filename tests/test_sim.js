const vm=require('vm'),fs=require('fs'),path=require('path');
const dir=require('path').join(__dirname,'..')+'/';
function mkEl(id){ return { id, innerHTML:'', value:'', scrollTop:0, scrollHeight:0, addEventListener(){}, dataset:{} }; }
const els={}; ['statusbar','tabs','content','log','savebox'].forEach(id=>els[id]=mkEl(id));
const store={}; const localStorage={ getItem:k=>store[k]===undefined?null:store[k], setItem:(k,v)=>{store[k]=String(v)}, removeItem:k=>{delete store[k]} };
const ctx={ console, Date, Math, JSON, Object, Array, Number, String, Set, Map, isNaN, parseInt, parseFloat, setTimeout, clearTimeout, setInterval:()=>0, clearInterval, localStorage, document:{ getElementById:id=>els[id]||mkEl(id), body:{innerHTML:''} }, alert:m=>console.log('ALERT',m), confirm:()=>true, location:{reload(){}}, addEventListener(){} };
ctx.window=ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(dir+'data.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(dir+'game.js','utf8'),ctx);
const X=ctx.__XDDQ, st=X.getState();
const f=n=>X.fmt(n);
console.log('init realm',st.realm,'stats',X.getStats(),'equipments',st.equipments.length,'equipped',Object.keys(st.equipped));
// 1) 砍 200 斧
for(let i=0;i<200;i++) X.chopOnce({silent:true});
console.log('after 200 chops: cult',st.cultivation,'need',Math.round(ctx.TEXTGAME_DATA.realms[st.realm].hp*1.5+ctx.TEXTGAME_DATA.realms[st.realm].atk*8),'tree',st.treeLv,'eqs',st.equipments.length,'st items',st.items[100003],st.items[100004]);
console.log('stats after chops',X.getStats());
// 2) 升级仙树并突破
X.upgradeTree(); X.upgradeTree();
let b=0; while(st.cultivation>=Math.round(ctx.TEXTGAME_DATA.realms[st.realm].hp*1.5+ctx.TEXTGAME_DATA.realms[st.realm].atk*8)&&b<50){ const before=st.realm; X.breakthrough(); if(st.realm===before)break; b++; }
console.log('breakthroughs',b,'realm now',st.realm,ctx.TEXTGAME_DATA.realms[st.realm].name,'cult',st.cultivation,'tree',st.treeLv);
// 3) 战斗
let wins=0,losses=0,firstLossAt=null;
for(let i=0;i<80;i++){ const r=X.doBattle(); if(r.win)wins++; else {losses++; if(firstLossAt===null)firstLossAt=st.stage;} }
console.log('battles 80: wins',wins,'losses',losses,'stage now',st.stage,'firstLossAt stage',firstLossAt,'stats',X.getStats());
console.log('last battle lines sample:\n'+ctx.__XDDQ.battleStage(st.stage,false).lines.slice(0,8).join('\n'));
// 4) 灵兽
st.items[100010]=1000; for(let i=0;i<20;i++) X.summonPet();
console.log('pets owned',Object.keys(st.pets).length,'active',st.activePets.length);
for(const id of st.activePets){ const tm=ctx.TEXTGAME_DATA.pets.find(p=>p.id==id); console.log('pet',tm.name,tm.quality,st.pets[id]); }
st.items[100009]=100000; for(const id of Object.keys(st.pets)) for(let i=0;i<10;i++) X.levelPet(Number(id));
console.log('after pet levels stats',X.getStats());
// 5) 任务
let claimable=0; for(const t of X.TASK_LIST){ if(!st.tasksClaimed[t.id] && X.taskProgress(t)>=t.target){ X.claimTask(t.id); claimable++; } }
console.log('claimed tasks',claimable,'sample log tail', st.log.slice(-5).map(l=>l.t));
// 6) 商店
const s=X.SHOP_LIST[0]; console.log('shop first',s.name,s.price,s.reward); st.items[100000]=100000; X.buyShop(s.id); console.log('bought shop, jade=',st.items[100000]);
// 7) 导出存档大小
console.log('save JSON bytes', JSON.stringify(st).length);
