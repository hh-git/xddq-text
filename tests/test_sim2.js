const vm=require('vm'),fs=require('fs');
const dir=require('path').join(__dirname,'..')+'/';
function mkEl(id){ return { id, innerHTML:'', value:'', scrollTop:0, scrollHeight:0, addEventListener(){}, dataset:{} }; }
const els={}; ['statusbar','tabs','content','log','savebox'].forEach(id=>els[id]=mkEl(id));
const store={}; const localStorage={ getItem:k=>store[k]===undefined?null:store[k], setItem:(k,v)=>{store[k]=String(v)}, removeItem:k=>{delete store[k]} };
const ctx={ console, Date, Math, JSON, Object, Array, Number, String, Set, Map, isNaN, parseInt, parseFloat, setTimeout, clearTimeout, setInterval:()=>0, clearInterval, localStorage, document:{ getElementById:id=>els[id]||mkEl(id), body:{innerHTML:''} }, alert:m=>console.log('ALERT',m), confirm:()=>true, location:{reload(){}}, addEventListener(){} };
ctx.window=ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(dir+'data.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(dir+'game.js','utf8'),ctx);
const X=ctx.__XDDQ,st=X.getState(),D=ctx.TEXTGAME_DATA;
const f=X.fmt;
const need=()=>Math.max(50,Math.round(D.realms[st.realm].hp*1.5+D.realms[st.realm].atk*8));
let claimed=0;
function claimAll(){ for(const t of X.TASK_LIST){ if(!st.tasksClaimed[t.id] && X.taskProgress(t)>=t.target){ X.claimTask(t.id); claimed++; } } }
for(let r=1;r<=80;r++){
  X.chopBatch(50);
  // upgrade tree / breakthrough / summon / battle
  let guard=0; while(st.items[100004]>=Math.floor(12+st.treeLv*7+Math.pow(st.treeLv,1.25))&&st.treeLv<160&&guard<50){ const b=st.treeLv; X.upgradeTree(); if(st.treeLv==b)break; guard++; }
  guard=0; while(st.cultivation>=need()&&guard<20){ const b=st.realm; X.breakthrough(); if(st.realm==b)break; guard++; }
  guard=0; while(st.items[100010]>=30&&guard<5){ X.summonPet(); guard++; }
  if(st.items[100009]>=100){ for(const id of Object.keys(st.pets)) for(let i=0;i<5;i++) X.levelPet(Number(id)); }
  let bw=0; for(let i=0;i<15;i++){ const res=X.doBattle(); if(res.win)bw++; else break; }
  claimAll();
  // shop: buy 仙桃 if affordable
  const peachShop=X.SHOP_LIST.find(s=>s.name==='仙桃');
  if(peachShop && st.items[100003]>=peachShop.price[0].count && !(peachShop.buyLimit>0 && (st.shopBought[peachShop.id]||0)>=peachShop.buyLimit)) X.buyShop(peachShop.id);
  if(r%10===0) console.log('round',r,'tree',st.treeLv,'realm',st.realm,D.realms[st.realm].name,'cult',f(st.cultivation),'stage',st.stage,'wins',st.stats.wins,'battles',st.stats.battles,'pets',Object.keys(st.pets).length,'power',f(X.getStats().power),'stones',f(st.items[100003]||0),'claimed',claimed);
}
console.log('FINAL',{tree:st.treeLv,realm:st.realm,realmName:D.realms[st.realm].name,stage:st.stage,wins:st.stats.wins,battles:st.stats.battles,pets:Object.keys(st.pets).length,power:f(X.getStats().power),tasksLeft:X.TASK_LIST.filter(t=>!st.tasksClaimed[t.id]).length, saveKB:Math.round(JSON.stringify(st).length/1024)});
console.log('recent battle vs current stage:', X.battleStage(st.stage,false).lines.slice(0,10).join('\n'));
