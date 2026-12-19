// 从解码后的 DB / 语言文件生成文字版游戏数据 textgame/data.js
const fs = require('fs'), path = require('path');
const base = process.env.XDDQ_ROOT || path.resolve(__dirname, '..');
const dbDir = base + '/decoded/db/';
const jsonDir = base + '/decoded/json/';
const outDir = process.env.XDDQ_OUT || path.resolve(__dirname, '..');
fs.mkdirSync(outDir, { recursive: true });

function loadTable(name) {
  const j = JSON.parse(fs.readFileSync(dbDir + name + '.json', 'utf8'));
  const t = j[name]; const cols = t[1].slice();
  return t.slice(2).map(r => { const o = {}; cols.forEach((c, i) => o[c] = r[i]); return o; });
}
const L = JSON.parse(fs.readFileSync(jsonDir + 'LanguageWordDB.txt', 'utf8')).LanguageWordDB;
const LANG = new Map(); for (const r of L.slice(2)) if (r && r[0]) LANG.set(r[0], r[1]);
const ZH = JSON.parse(fs.readFileSync(jsonDir + 'zh_cn.txt', 'utf8'));
const res = s => (typeof s === 'string' && LANG.has(s)) ? LANG.get(s) : s;

function parsePairs(str) {
  if (!str || str === '0' || typeof str !== 'string') return [];
  const out = [];
  for (const part of str.split('|')) {
    const [a, b] = part.split('=');
    if (a === undefined || a === '') continue;
    const id = Number(a), cnt = b === undefined ? 1 : Number(b);
    if (Number.isFinite(id) && id > 0) out.push({ id, count: Number.isFinite(cnt) ? cnt : 1 });
  }
  return out;
}
const items = loadTable('GameItemsDB');
const itemMap = new Map(items.map(x => [x.id, x]));
const equipRows = loadTable('EquipmentDB');
const equipMap = new Map(equipRows.map(x => [x.id, x]));
const petRows = loadTable('PetsDB');
const petMap = new Map(petRows.map(x => [x.id, x]));
function rewardName(id) {
  if (itemMap.has(id)) return res(itemMap.get(id).name);
  if (equipMap.has(id)) return res(equipMap.get(id).name);
  if (petMap.has(id)) return res(petMap.get(id).name);
  return '物品' + id;
}
function rewardList(str) {
  return parsePairs(str).map(p => ({ id: p.id, count: p.count, name: rewardName(p.id), kind: itemMap.has(p.id) ? 'item' : equipMap.has(p.id) ? 'equip' : petMap.has(p.id) ? 'pet' : 'other' }));
}

// realms
const realmRows = loadTable('RealmsDB');
const realmDescs = {};
for (const r of realmRows) { const d = res(r.desc); if (d && !realmDescs[r.bigType]) realmDescs[r.bigType] = d; }
const realms = realmRows.map(r => ({ name: res(r.name), atk: Number(r.attackBase), hp: Number(r.hpBase), def: Number(r.attackDef), spd: Number(r.speedBase), demonic: Number(r.demonicMax), bigType: r.bigType, type: r.type, littleType: r.littleType }));
const realmNames = [...new Set(realmRows.map(r => res(r.name)))];

// equipment templates
const slotNames = ['武器', '头部', '衣服', '鞋履', '项圈', '腰带', '护腕', '宝珠', '法器', '秘宝', '信物', '傀儡'];
const equipTemplates = equipRows.map(r => ({ id: r.id, name: res(r.name), type: r.type, tier: Number(r.quality), icon: r.icon }));

// skills (pet active + passive lookups)
const skillRows = loadTable('GameSkillDB');
const skillMap = new Map(skillRows.map(s => [s.id, s]));
const skills = {};
for (const p of petRows) {
  for (const sid of [p.activeSkill, p.gweActiveSkill]) {
    if (sid && skillMap.has(sid) && !skills[sid]) {
      const s = skillMap.get(sid);
      skills[sid] = { id: sid, name: res(s.name) === '0' ? '灵兽技能' : res(s.name), desc: res(s.desc), params: String(s.params || '').split('|').map(Number) };
    }
  }
}

// pets
const pets = petRows.map(p => ({
  id: p.id, name: res(p.name), desc: res(p.desc), quality: Number(p.quality), rare: Number(p.rare), type: Number(p.type),
  atk: Number(p.attackBasic), hp: Number(p.hpBasic), def: Number(p.defenseBasic),
  atkAdd: Number(p.attackAdd), hpAdd: Number(p.hpAdd), defAdd: Number(p.defenseAdd),
  atkStar: Number(p.attackStarAdd), hpStar: Number(p.hpStarAdd), defStar: Number(p.defenseStarAdd),
  activeSkill: Number(p.activeSkill) || 0, passiveSkill: Number(p.passiveSkill) || 0,
  levelLimit: Number(p.levelLimit) || 200, starLimit: Number(p.starLimit) || 40,
  createCost: parsePairs(p.createCost), levelCost: parsePairs(p.levelCost), weight: Number(p.weight) || 100
}));

// 精怪（SpiritsDB）：主动技能 + 4 个候选被动（GameSkillDB）
const spiritRows = loadTable('SpiritsDB');
const spirits = spiritRows.map(s => {
  const active = skillMap.get(s.activeSkill);
  if (active && !skills[s.activeSkill]) skills[s.activeSkill] = { id: s.activeSkill, name: res(active.name) === '0' ? '精怪技能' : res(active.name), desc: res(active.desc), params: String(active.params || '').split('|').map(Number) };
  const passives = String(s.passiveSkillList || '').split('|').filter(x => x && x !== '0').map(pid => {
    const sk = skillMap.get(Number(pid)); if (!sk) return null;
    const pp = String(sk.params || '').split('|').map(Number);
    return { id: Number(pid), name: res(sk.name), value: pp[0] || 0 };
  }).filter(Boolean);
  return { id: s.id, name: res(s.name), desc: res(s.desc) === '0' ? '' : res(s.desc), quality: Number(s.quality) || 1, weight: Number(s.weight) || 0, activeSkill: Number(s.activeSkill) || 0, passives, compoundItemId: Number(s.compoundItemId) || 0, compoundNum: Number(s.compoundNum) || 30 };
});

// items (all, compact)
const itemsOut = items.map(it => ({ id: it.id, name: res(it.name), desc: res(it.desc), type: it.type, quality: it.quality, params: it.params, getWay: it.getWay }));

// monsters + levels + stages
const monsterRows = loadTable('MonstersDB');
const monsterLevels = loadTable('MonstersLevelDB').map(m => ({ a: Number(m.attackBase), h: Number(m.hpBase), d: Number(m.defBase), s: Number(m.speedBase) }));
const monsters = monsterRows.map(m => ({ id: m.id, name: res(m.name), isBoss: Number(m.isBoss) || 0, atkEmp: Number(m.attackEmp), hpEmp: Number(m.hpEmp), defEmp: Number(m.defEmp), pet: m.pet }));

// stages: [id, chapter, [monsterIds], [levels], rewardStr, background]
const stageRows = loadTable('GameStageDB');
function splitList(v) { return String(v).split(/[|;,]/).map(x => Number(x)).filter(x => x > 0); }
const stages = stageRows.map(s => ({
  id: s.id, chapter: s.chapter,
  monsters: splitList(s.mosterList), levels: splitList(s.mosterLevelList),
  rewards: parsePairs(s.rewards).map(p => ({ id: p.id, count: p.count, name: rewardName(p.id) }))
}));

// 镇妖塔（SecretTowerDB，1800 层）
const secretTower = loadTable('SecretTowerDB').map(t => ({
  id: t.id, floor: Number(t.floor), monsterId: Number(String(t.mosterList).split(/[|;,]/)[0]) || 0,
  level: Number(String(t.mosterLevelList).split(/[|;,]/)[0]) || 1,
  reward: rewardList(t.challengeReward), bigReward: rewardList(t.bigReward), bigRewardRaw: t.bigReward
})).sort((a, b) => a.floor - b.floor);

// 座驾（CloudDB 皮肤 + NewCloudLevelDB 阶数）
const clouds = loadTable('CloudDB').map(c => ({
  id: c.id, name: res(c.name), desc: res(c.desc) === '0' ? '' : res(c.desc), icon: c.icon,
  cost: parsePairs(c.cost), primAttack: Number(c.primAttack) || 0, type: Number(c.type) || 1
}));
const cloudLevels = loadTable('NewCloudLevelDB').map(c => ({
  stage: Number(c.stage), level: Number(c.level), attack: Number(c.attack), hp: Number(c.hp), defence: Number(c.defence),
  liftCost: parsePairs(c.liftCost), advanceCost: parsePairs(c.advanceCost), upExp: Number(c.upExp) || 10
})).sort((a, b) => a.stage - b.stage);

// config table (key -> value)
const gameConfig = {};
for (const r of loadTable('GameConfigDB')) gameConfig[r.param] = r.value;

// shops
const shopRows = loadTable('GameShopDB');
const shops = shopRows.filter(s => Number(s.category) === 0 && String(s.price).includes('=') && s.reward && s.reward !== '0').map(s => ({
  id: s.id, name: res(s.name), price: parsePairs(s.price), reward: parsePairs(s.reward).map(p => ({ id: p.id, count: p.count, name: rewardName(p.id) })),
  buyLimit: Number(s.buyLimit), shopType: s.shopType, sort: Number(s.sort) || 0
}));

// tasks / milestones: 选用可实现的 completeType（2 锤炼次数, 3 通关, 36 召唤灵兽, 44 穿戴装备, 45 分解装备得灵石, 46 仙树等级）
const taskRows = loadTable('GameTaskDB');
const TASK_KIND = { 2: 'chop', 3: 'stage', 36: 'petDraw', 44: 'equipWear', 45: 'dismantleStones', 46: 'treeLv', 34: 'spiritDraw', 31: 'towerFloor' };
const tasks = [];
const seenTask = new Set();
for (const t of taskRows) {
  const kind = TASK_KIND[t.completeType]; if (!kind) continue;
  const p = String(t.completeParams).split('|'); const v = p[0];
  if (v === undefined || v === '') continue;
  const rewards = rewardList(t.rewards); if (!rewards.length) continue;
  const dedupeKey = kind + ':' + Number(v) + ':' + res(t.desc);
  if (seenTask.has(dedupeKey)) continue; seenTask.add(dedupeKey);
  tasks.push({ id: t.id, kind, target: Number(v), desc: res(t.desc), rewards, type: t.type });
}

// systems list
const sysRows = loadTable('SystemInfoDB');
const systems = sysRows.map(s => ({ id: s.id, name: res(s.name), cond: res(s.condition) === '0' ? '' : res(s.condition), sort: Number(s.sort) || 0 }));

const strings = {
  realmDesc: realmDescs,
  slots: slotNames,
  currencies: { 100000: '仙玉', 100003: '灵石', 100004: '仙桃', 100025: '净瓶水', 100009: '灵兽果', 100010: '御灵石', 100047: '昆仑铁', 100048: '紫灵金', 100054: '涤仙露', 100055: '不化岩', 100023: '召唤令', 100005: '庚金', 100006: '五色石' },
  ui: {}
};

const data = {
  meta: { game: '寻道大千·文字版', sourceAppId: 'wx09a75a3a7bb79b59', version: '4.3.00', generatedAt: new Date().toISOString() },
  strings, realmNames, realms, equipTemplates, pets, spirits, skills, items: itemsOut, monsters, monsterLevels, stages, secretTower, clouds, cloudLevels, shops, tasks, systems, gameConfig
};
const js = 'window.TEXTGAME_DATA = ' + JSON.stringify(data) + ';\n';
fs.writeFileSync(outDir + '/data.js', js, 'utf8');
const kb = (Buffer.byteLength(js) / 1024).toFixed(0);
console.log('data.js', kb + 'KB', 'realms', realms.length, 'equips', equipTemplates.length, 'pets', pets.length, 'spirits', spirits.length, 'tower', secretTower.length, 'clouds', clouds.length, 'cloudLevels', cloudLevels.length, 'items', itemsOut.length, 'monsters', monsters.length, 'stage', stages.length, 'shops', shops.length, 'tasks', tasks.length, 'systems', systems.length, 'skills', Object.keys(skills).length);
