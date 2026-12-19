const vm=require('vm'),fs=require('fs');
const dir=require('path').join(__dirname,'..')+'/';
function mkEl(id){ return { id, innerHTML:'', value:'', scrollTop:0, scrollHeight:0, addEventListener(){}, dataset:{} }; }
const els={}; ['statusbar','tabs','content','log','savebox'].forEach(id=>els[id]=mkEl(id));
const store={}; const localStorage={ getItem:k=>store[k]===undefined?null:store[k], setItem:(k,v)=>{store[k]=String(v)}, removeItem:k=>{delete store[k]} };
const ctx={ console, Date, Math, JSON, Object, Array, Number, String, Set, Map, isNaN, parseInt, parseFloat, setTimeout, clearTimeout, setInterval:()=>0, clearInterval, localStorage, document:{ getElementById:id=>els[id]||mkEl(id), body:{innerHTML:''} }, alert:m=>console.log('ALERT',m), confirm:()=>true, location:{reload(){}}, addEventListener(){} };
ctx.window=ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(dir+'data.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(dir+'game.js','utf8'),ctx);
const X=ctx.__XDDQ,st=X.getState();
Object.assign(st.items,{100000:100000000,100003:1000000000,100004:10000000,100009:1000000,100010:1000000,100023:500,100005:1000000,100006:1000000,100025:1000,100362:1000000});
st.realm=500;
const power0=X.getStats().power; const results=[]; const step=(n,f)=>{ try{ const r=f(); results.push([n,'OK',typeof r==='undefined'?'':String(r).slice(0,70)]); }catch(e){ results.push([n,'FAIL',e.message]); console.log('FAIL',n,e.stack.split('\n').slice(0,4).join('\n')); } };
step('unionCreate',()=>X.unionCreate());
step('unionDonate',()=>{ for(let i=0;i<3;i++) X.unionDonate(); return st.union.exp+'/'+st.union.contrib+' lv'; });
st.union.exp=100000; st.union.contrib=10000;
step('unionBuild',()=>{ X.unionBuildUp(1); X.unionBuildUp(1); X.unionBuildUp(2); return JSON.stringify(st.union.build); });
step('unionTreasure',()=>{ for(let i=0;i<4;i++) X.unionTreasure(); return 'lv'+st.union.treasureLv+' opens'+st.union.treasureOpens; });
step('unionChallenge',()=>{ const r=X.unionChallenge(); return (r.win?'win':'lose')+' wins '+st.union.wins; });
step('caveExplore',()=>{ for(let i=0;i<3;i++) X.caveExplore(); return st.cave.plots.length+' plots'; });
step('caveCollect',()=>{ st.cave.plots[0].readyAt=0; X.caveCollect(0); return st.cave.plots.length+' left'; });
step('caveUpgrade',()=>{ X.caveUpgrade(); return 'lv'+st.cave.level; });
console.log('tabs',X.TABS.length,'power',X.fmt(power0),'->',X.fmt(X.getStats().power));
for(const r of results) console.log(r.join(' | '));
let bad=0; for(const [k] of X.TABS){ try{ const html=X.setTab(k); if(!html||html.length<50){ console.log('SHORT',k,html&&html.length); bad++; } }catch(e){ console.log('RENDER FAIL',k,e.message); bad++; } }
console.log('tabs checked',X.TABS.length,'bad',bad);
console.log('log tail',st.log.slice(-6).map(l=>l.t));
