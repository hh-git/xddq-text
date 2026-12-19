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
const results=[]; function step(name,fn){ const before=JSON.stringify(st).length; try{ const r=fn(); results.push([name,'OK',typeof r==='undefined'?'':String(r).slice(0,40)]); }catch(e){ results.push([name,'FAIL',e.message]); console.log('FAIL',name,e.stack.split('\n').slice(0,4).join('\n')); } }
console.log('tabs',X.TABS.length,'initial power',X.fmt(X.getStats().power),'extra',X.getExtraMods());
// 充足资源
Object.assign(st.items,{100000:100000000,100003:1000000000,100004:10000000,100009:1000000,100010:1000000,100023:500,100005:1000000,100006:1000000,100025:1000,100362:1000000,100047:100000,100048:100000});
st.realm=500;
const power0=X.getStats().power;
step('spirit',()=>{ for(let i=0;i<50;i++) X.summonSpirit(); const id=Object.keys(st.spirits)[0]; if(id){ st.spiritShards[id]=1000; X.starSpirit(Number(id)); X.toggleSpirit(Number(id)); } return Object.keys(st.spirits).length; });
step('mount',()=>{ for(let i=0;i<200;i++) X.mountTrain(); X.mountAdvance(); const locked=D.clouds.find(c=>!st.mount.owned.includes(c.id)); X.toggleMountSkin(locked.id); return st.mount.stage+'/'+st.mount.owned.length; });
step('tower',()=>{ const r=X.towerChallenge(); X.towerAuto(); return (r&&r.win?'win':'lose')+' floor '+st.tower.floor; });
step('elixir',()=>{ X.elixirPlant(); X.elixirForce(0); X.elixirHarvest(0); st.elixir.herbs[860001]=100; st.elixir.herbs[860002]=100; st.elixir.herbs[860003]=100; X.elixirCraft(890001); X.elixirLevelUp(); return st.elixir.level+' crafted '+st.elixir.crafted; });
step('fishing',()=>X.fishCast(10));
step('yard',()=>{ for(let i=0;i<10;i++) X.yardUpgrade(1001); return st.yard.prosperity+' lv'+X.yardLevel(); });
step('destiny',()=>{ for(let i=0;i<20;i++) X.destinyDraw(); const r=X.destinyChallenge(); return (r&&r.win?'win':'lose')+' stage '+st.destiny.stage; });
step('auction',()=>X.auctionDraw(10));
step('gem',()=>{ for(let i=0;i<20;i++) X.gemDraw(); const ids=Object.keys(st.gems.owned); if(ids[0]){ X.gemEquip(Number(ids[0])); } for(const id of ids.slice(0,5)) X.gemMerge(Number(id)); return Object.keys(st.gems.owned).length+' eq'+Object.keys(st.gems.equipped).length; });
step('talent',()=>{ for(let i=0;i<10;i++) X.talentDraw(); return Object.keys(st.talents.owned).length; });
step('magic',()=>{ for(let i=0;i<5;i++) X.magicLearn(); const id=Object.keys(st.magics.levels)[0]; X.magicUpgrade(Number(id)); return Object.keys(st.magics.levels).length; });
step('treasure',()=>{ for(let i=0;i<10;i++) X.treasureDraw(); return Object.keys(st.treasures.owned).length; });
step('neidan',()=>{ for(let i=0;i<8;i++) X.neidanDraw(); const id=Object.keys(st.neidan.owned)[0]; X.neidanUpgrade(Number(id)); return Object.keys(st.neidan.owned).length; });
step('pupil',()=>{ X.pupilRecruit(); X.pupilRecruit(); X.pupilTrain(0); return st.pupils.list.length; });
step('career',()=>{ X.careerSet(2); const r=X.careerChallenge(); return (r&&r.win?'win':'lose')+' wins '+st.career.wins; });
step('star',()=>{ X.starUp(); X.buyStarItem(); X.reikiUp(); X.artifactDraw(); return st.star.level+'/'+st.reiki.level+'/'+Object.keys(st.artifacts.owned).length; });
step('activity',()=>{ X.activitySign(); X.activityFund(); X.activityRecall(); X.activityHaoDraw(2); X.activityArena(); return st.activity.signDays+'/'+st.activity.fundClaimed+'/'+st.activity.haoDraws; });
const power1=X.getStats().power;
console.log('power',X.fmt(power0),'->',X.fmt(power1),'final extra',X.getExtraMods());
for(const r of results) console.log(r.join(' | '));
console.log('--- UI tab render check ---');
let bad=0;
for(const [k,label] of X.TABS){ try{ const html=X.setTab(k); if(!html||html.length<120){ console.log('SHORT',k,html&&html.length); bad++; } }catch(e){ console.log('RENDER FAIL',k,e.message); bad++; } }
console.log('tabs checked',X.TABS.length,'bad',bad);
console.log('log tail:',st.log.slice(-6).map(l=>l.t));
console.log('saveKB',Math.round(JSON.stringify(st).length/1024));
