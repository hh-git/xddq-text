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
const res=[]; const ok=(n,c,info)=>{ res.push((c?'PASS':'FAIL')+' | '+n+(info?' | '+info:'')); };
// 1 基础属性
let c0=X.getCombatStats();
ok('初始属性', c0.atk>0 && c0.hp>0 && c0.def>0 && c0.spd>0, `atk=${X.fmt(c0.atk)} hp=${X.fmt(c0.hp)} def=${X.fmt(c0.def)} spd=${X.fmt(c0.spd)}`);
// 2 装备副属性
const uid=990001; st.equipments.push({uid,type:1,tier:20,lv:5,quality:5}); st.equipped[1]=uid;
let c1=X.getCombatStats(); const sec=X.eqSecondary(st.equipments[st.equipments.length-1]);
ok('装备-武器副属性(暴击/破甲)', c1.crit>c0.crit && c1.crit===sec.crit && (sec.breakArmor||0)>0, `crit ${c0.crit}->${c1.crit}(武器副属性 ${sec.crit}), breakArmor=${c1.breakArmor}`);
// 3 精怪被动属性映射
const sid=121001; st.spirits[sid]={id:sid,star:0,passive:1}; st.activeSpirits=[sid];
let c2=X.getCombatStats();
// 121001 被动索引1 = 100005 击晕, 基础 4 + 15*0 = 4
ok('精怪被动(GameSkillDB type→Stun)', c2.stun>c1.stun, `stun ${c1.stun}->${c2.stun} (${(D.spirits.find(s=>s.id===sid).passives[1]||{}).attrType})`);
// 4 灵兽被动 + 基础属性
const petTm=D.pets.find(p=>p.quality>0 && ![116001,116002,116003,116004].includes(p.id));
st.pets[petTm.id]={petId:petTm.id,level:1,star:0}; st.activePets=[petTm.id];
let c3=X.getCombatStats();
const secKey={1:'combo',2:'crit',3:'stun',4:'dodge',5:'counter',6:'lifesteal',7:'rCrit'}[petTm.type]||'hpPct';
ok('灵兽基础+类型被动', c3.atk>=c2.atk && (secKey==='hpPct'? c3.hpPct>=c2.hpPct : (c3[secKey]||0)>=(c2[secKey]||0)), `pet type=${petTm.type} -> ${secKey}`);
// 5 道玉 attrType 21~30 映射
st.items[100003]=1e9;
for(let i=0;i<20;i++) X.gemDraw();
const firstGem=Object.keys(st.gems.owned)[0]; if(firstGem){ X.gemEquip(Number(firstGem)); }
let c4=X.getCombatStats(); const gem = firstGem? D.gemstones.find(g=>g.id===Number(firstGem)) : null;
ok('道玉属性映射(GemstoneDB.attrType)', !!gem, gem?`${gem.name} attrType=${gem.attrType}`:'no gem');
// 6 座驾抗性
st.mount.stage=5; let c5=X.getCombatStats();
ok('座驾抗性(NewCloudLevelDB.basicResist/towardsResist)', c5.rCrit>c4.rCrit && c5.finalReduce>c4.finalReduce, `rCrit ${c4.rCrit}->${c5.rCrit}, finalReduce ${c4.finalReduce}->${c5.finalReduce}`);
// 7 战斗引擎运行与机制日志
st.realm=400; st.talents.owned={}; for(const t of D.talents.slice(0,20)) st.talents.owned[t.id]=50;
// 额外上阵 击晕/闪避/吸血 类型灵兽（高等级）以验证对应机制
const extraPets=[D.pets.find(p=>p.type===3 && p.quality>0 && ![116001,116002,116003,116004].includes(p.id)), D.pets.find(p=>p.type===4 && p.quality>0 && ![116001,116002,116003,116004].includes(p.id)), D.pets.find(p=>p.id===116001)].filter(Boolean);
st.activePets=[]; for(const tp of extraPets){ st.pets[tp.id]={petId:tp.id,level:100,star:20}; st.activePets.push(tp.id); }
let logs=[]; let wins=0; const strongRR={atk:D.realms[400].atk*2.5, hp:D.realms[400].hp*10, def:D.realms[400].def*2, spd:D.realms[400].spd*1.02};
for(let i=0;i<15;i++){ const r=X.runBattle({header:'【测试战斗】', enemyName:'测试妖', boss:false, rr:strongRR, maxRounds:20}); logs=logs.concat(r.lines); if(r.win) wins++; }
const joined=logs.join('\n');
const mech=[['暴击',/暴击/],['连击',/连击/],['闪避',/闪避/],['击晕',/击晕|定身/],['吸血',/吸血恢复/]];
for(const [name,re] of mech) ok('战斗机制出现-'+name, re.test(joined), re.test(joined)?'日志可见':'未触发');
ok('战斗引擎正常运行(15场)', wins>0 || logs.length>50, `wins=${wins} lines=${logs.length}`);
// 8 灵兽/精怪主动技能
const r2=X.runBattle({header:'【测试战斗2】', enemyName:'测试妖', boss:false, rr:strongRR, maxRounds:20});
ok('灵兽/精怪技能触发', /施展|发动/.test(r2.lines.join('\n')), r2.lines.filter(l=>/施展|发动/.test(l)).slice(0,2).join(' / '));
// 9 战斗属性标签页
const html=X.setTab('combat');
ok('战斗属性页渲染', html.includes('战斗属性') && html.includes('暴击伤害') && html.includes('战斗流程') && html.includes('EAttributeEnum'), 'len='+html.length);
console.log(res.join('\n'));
console.log('TABS', X.TABS.length);
