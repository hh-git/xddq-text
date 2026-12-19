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

// 技能 type → 原游戏 EAttributeEnum 映射（摘自 SkillMgr.skillTypeToAttributeEnum）
const SKILL_ATTR_MAP = {
  1001: 'Attack_Percentage', 1002: 'HP_Percentage', 1003: 'Defense_Percentage', 1004: 'Speed_Percentage',
  1005: 'Stun', 1006: 'CriticalHit', 1007: 'DoubleAttack', 1008: 'Dodge', 1009: 'AttackBack', 1010: 'LifeSteal',
  1011: 'ResistStun', 1012: 'ResistCriticalHit', 1013: 'ResistDoubleAttack', 1014: 'ResistDodge', 1015: 'ResistAttackBack', 1016: 'ResistLifeSteal',
  1017: 'FinalAddDamage', 1018: 'FinalReduceDamage', 1019: 'AddCriticalDamage', 1020: 'ReduceCriticalDamage',
  1021: 'AddTreatEffect', 1022: 'ReduceTreatEffect', 1023: 'AddPetEffect', 1024: 'ReducePetEffect',
  1025: 'AddAllEffect', 1026: 'ReduceAllEffect', 1027: 'AddAllResistEffect', 1028: 'ReduceAllResistEffect',
  1029: 'AddDowDamage', 1030: 'ReduceDowDamage', 1031: 'Parry', 1032: 'ReduceParry', 1033: 'BreakingArmor', 1034: 'ReduceBreakingArmor',
  2001: 'Attack', 2002: 'HP', 2003: 'Defense', 2004: 'Speed',
  1035: 'DevilHurt', 1036: 'Immortal', 1037: 'Shield', 1038: 'ReduceShield', 1039: 'DowDouble', 1040: 'ReduceDowDouble'
};
// skills (pet active + passive lookups)
const skillRows = loadTable('GameSkillDB');
const skillMap = new Map(skillRows.map(s => [s.id, s]));
const skills = {};
for (const p of petRows) {
  for (const sid of [p.activeSkill, p.gweActiveSkill]) {
    if (sid && skillMap.has(sid) && !skills[sid]) {
      const s = skillMap.get(sid);
      skills[sid] = { id: sid, name: res(s.name) === '0' ? '灵兽技能' : res(s.name), desc: res(s.desc), type: String(s.type || '').split('|')[0], params: String(s.params || '').split('|').map(Number) };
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
  if (active && !skills[s.activeSkill]) skills[s.activeSkill] = { id: s.activeSkill, name: res(active.name) === '0' ? '精怪技能' : res(active.name), desc: res(active.desc), type: String(active.type || '').split('|')[0], params: String(active.params || '').split('|').map(Number) };
  const passives = String(s.passiveSkillList || '').split('|').filter(x => x && x !== '0').map(pid => {
    const sk = skillMap.get(Number(pid)); if (!sk) return null;
    const pp = String(sk.params || '').split('|').map(Number);
    const up = String(sk.upgradeParams || '').split('|').map(Number);
    const st = String(sk.type || '').split('|')[0];
    return { id: Number(pid), name: res(sk.name), value: pp[0] || 0, upgrade: up[0] || 0, skillType: st, attrType: SKILL_ATTR_MAP[Number(st)] || 'None' };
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
  basicResist: Number(c.basicResist) || 0, towardsResist: Number(c.towardsResist) || 0,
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

// ===== 拓展玩法数据（第二批：由新缓存子包与更多静态 DB 驱动） =====

// 神通（MagicDB + MagicLevelupDB；名称取对应碎片道具名去掉“碎片”）
const magicRows = loadTable('MagicDB');
const magics = magicRows.map(m => {
  const it = itemMap.get(Number(m.itemId));
  const raw = res(it ? it.name : '') || '';
  return { id: m.id, name: raw.replace(/碎片$/, '') || ('神通#' + m.id), desc: res(it ? it.desc : '') || '', type: Number(m.type) || 1, quality: Number(m.quality) || 1, itemId: Number(m.itemId) || 0 };
});
const magicLevels = loadTable('MagicLevelupDB').map((r, i) => ({ level: Number(r.id) || i + 1, cost: parsePairs(r.cost), atk: Number(r.attack) || 0, hp: Number(r.hp) || 0, def: Number(r.defence) || 0 }));

// 法宝（MagicTreasureDB）
const magicTreasures = loadTable('MagicTreasureDB').map(m => ({ id: m.id, name: res(m.name), desc: res(m.desc) === '0' ? '' : res(m.desc), quality: Number(m.quality) || 1, type: Number(m.type) || 1 }));

// 灵兽内丹（PetsNeidanDB）
const neidans = loadTable('PetsNeidanDB').map(n => ({ id: n.id, name: res(n.name), type: Number(n.type) || 1, quality: Number(n.quality) || 1, weight: Number(n.weight) || 100 }));

// 天赋（TalentDB）
const talents = loadTable('TalentDB').map(t => ({ id: t.id, name: res(t.name), desc: res(t.desc), quality: Number(t.quality) || 1, type: Number(t.type) || 1, levelMax: Math.max(1, Number(String(t.level).split('|')[1]) || 10) }));

// 道玉（GemstoneDB）
const gemstones = loadTable('GemstoneDB').map(g => ({ id: g.id, name: res(g.name), type: Number(g.type) || 1, level: Number(g.level) || 1, attr: g.attr, attrType: Number(g.attrType) || 0 }));
const gemLevels = loadTable('GemstoneLevelDB').map(g => ({ id: g.id, type: Number(g.type) || 1, level: Number(g.level) || 1, mainStone: Number(g.mainStone) || 2, ancila: Number(g.ancila) || 1, prob: Number(g.prob) || 1000 }));

// 丹道（Elixir* 系列）
const elixirHerbs = loadTable('ElixirHerbDB').map(h => ({ id: h.id, name: res(h.name), quality: Number(h.quality) || 1, harvest: Number(h.harvestBaseReward) || 10, type: Number(h.type) || 1, grade: Number(h.grade) || 1 }));
const elixirSeeds = loadTable('ElixirSeedDB').map(s => ({ id: s.id, name: res(s.name), quality: Number(s.quality) || 1, herbId: Number(s.unlockHerb) || 0, growTime: Number(s.growTime) || 6 }));
const elixirRecipes = loadTable('ElixirRecipeDB').map(r => ({ id: r.id, name: res(r.name), quality: Number(r.quality) || 1, grade: Number(r.grade) || 1, herb: parsePairs(r.herb), pills: Number(r.baseTakePills) || 1 }));

// 垂钓（FishDB）
const fishes = loadTable('FishDB').map(f => ({ id: f.id, name: res(f.name), desc: res(f.desc) === '0' ? '' : res(f.desc), quality: Number(f.quality) || 1, type: Number(f.type) || 1, weight: Number(f.weight) || 100, reward: parsePairs(f.reward), attr: f.attr }));

// 庭院（YardBuildingDB + YardLevelDB）
const yardBuildings = loadTable('YardBuildingDB').filter(b => { const n = res(b.name); return n && !/杂物/.test(String(n)); }).map(b => ({ id: b.id, name: res(b.name), desc: res(b.desc) === '0' ? '' : res(b.desc), type: Number(b.type) || 1, quality: Number(b.quality) || 0, littleType: Number(b.littleType) || 0 }));
const yardLevels = loadTable('YardLevelDB').map(y => ({ id: Number(y.id) || 1, prosperity: Number(y.prosperity) || 0, effectAttr: String(y.effectAttr || '0|0|0|0') })).sort((a, b) => a.id - b.id);

// 命途 / 命牌（Destiny*）
const destinyCards = loadTable('DestinyCardDB').map(c => ({ id: c.id, name: res(c.name), desc: res(c.desc), quality: Number(c.quality) || 1, bookId: Number(c.bookId) || 0 }));
const destinyBooks = loadTable('DestinyCardBookDB').map(b => ({ id: b.id, name: res(b.name), destinyId: Number(b.destinyId) || 0 }));
const destinyChallenges = loadTable('DestinyChallengeDB').map(c => ({ id: c.id, name: res(c.name), unlockLevel: Number(c.unlockLevel) || 0, monsterId: Number(c.monsterId) || 0, rewards: rewardList(c.rewards) })).sort((a, b) => a.id - b.id);
const destinyQuests = loadTable('DestinyQuestDB').map(q => ({ id: q.id, name: res(q.name), desc: res(q.desc), reward: rewardList(q.reward), time: Number(q.time) || 0 }));

// 珍宝阁（TreasureAuction*）
function parseParts(str) {
  return String(str || '').split('|').map(seg => seg.split(/[;,]/).map(x => { const m = x.match(/^(\d+)=(\d+)(?:,(\d+))?$/); return m ? { id: Number(m[1]), count: Number(m[2]), prob: m[3] ? Number(m[3]) : 0 } : null; }).filter(Boolean)).filter(s => s.length);
}
const auctionEntries = loadTable('TreasureAuctionEntriesDB').map(e => ({ id: e.id, quality: Number(e.quality) || 0, type: Number(e.type) || 1, name: res(e.name), weight: String(e.weight || '').split('|').map(Number) }));
const auctionTreasures = loadTable('TreasureAuctionTreasureDB').map(t => ({ id: t.id, type: Number(t.type) || 1, weight: Number(t.weight) || 100, icon: t.icon, effect: Number(t.effect) || 0 }));
const auctionRewards = loadTable('TreasureAuctionRewardDB').map(r => ({ id: r.id, level: Number(r.level) || 1, type: Number(r.type) || 1, segments: parseParts(r.reward) }));

// 职业（CareerDB + CareerBossDB）
const careers = loadTable('CareerDB').map(c => ({ id: c.id, name: res(c.name), desc: res(c.desc), effect: c.effect }));
const careerBosses = loadTable('CareerBossDB').map(b => ({ id: b.id, sort: Number(b.sort) || 1, name: res(b.name), desc: res(b.desc), reward: rewardList(b.reward), repeatReward: rewardList(b.repeatReward), dayLimit: Number(b.dayLimit) || 1 })).sort((a, b) => a.sort - b.sort);

// 门徒（Pupil*）
const pupilJobs = loadTable('PupilJobDB').map(p => ({ id: p.id, name: res(p.name), sex: Number(p.sex) || 0 }));
const pupilQualities = loadTable('PupilQualityDB').map(p => ({ id: p.id, name: res(p.name), desc: res(p.desc) }));
const pupilLevels = loadTable('PupilLevelDB').map(p => ({ id: p.id, limit: Number(p.limit) || 2, levelLimit: Number(p.levelLimit) || 20, qualityWeight: String(p.qualityWeight || '').split('|').map(Number) }));

// 星图（StarAtlasLevelDB）
const starLevels = loadTable('StarAtlasLevelDB').map(s => ({ id: s.id, stage: Number(s.stage) || 1, type: Number(s.type) || 1, level: Number(s.level) || 1, cost: parsePairs(s.cost), attr: s.attr }));

// 灵脉（ReikiDB）
const reikiLevels = loadTable('ReikiDB').map(r => ({ id: r.id, condition: Number(r.condition) || 0, level: Number(r.level) || 1, effect: Number(r.effect) || 0, maxNum: Number(r.maxNum) || 0 }));

// 神器（ArtifactDB / ArtifactLevelDB）
const artifacts = loadTable('ArtifactDB').map(a => ({ id: a.id, name: res(a.name), desc: res(a.desc), slotType: String(a.slotType || '') }));
const artifactLevels = loadTable('ArtifactLevelDB').map(a => ({ id: a.id, quality: Number(a.quality) || 1, cost: Number(a.cost) || 100, slot: Number(a.slot) || 1 }));

// ===== 第三批：助手 / 钟馗 / 西游 / 轮回之地 =====
const assistantCharas = loadTable('AssistantCharaDB').map(a => ({ id: a.id, name: res(a.name), desc: res(a.desc), quality: Number(a.quality) || 1, getType: Number(a.getType) || 0 }));
const assistantPerks = loadTable('AssistantDB').map(a => ({ id: a.id, name: res(a.name), desc: res(a.desc), system: Number(a.system) || 0, sort: Number(a.sort) || 0 }));
const zhongkuiRoles = loadTable('ZhongKuiRoleDB').map(r => ({ id: r.id, name: res(r.name), type: Number(r.type) || 1 })).slice(0, 200);
const zhongkuiMonsters = loadTable('ZhongKuiMonsterDB').map(m => ({ id: m.id, type: Number(m.type) || 1, role: m.role, attack: Number(m.attack) || 10, hp: Number(m.hp) || 10, defense: Number(m.defense) || 0 }));
const xiyouRoles = loadTable('XiYouRoleDB').map(r => ({ id: r.id, name: res(r.name), type: Number(r.type) || 1 }));
const xiyouStages = loadTable('XiYouStageDB').map(s => ({ id: s.id, chapter: Number(s.chapter) || 1, stage: Number(s.stage) || 1, wave: Number(s.wave) || 1, reward: parsePairs(s.reward), nextStage: Number(s.nextStage) || 0 }));
const zombieRoles = loadTable('ZombieRoleDB').map(r => ({ id: r.id, name: res(r.name), type: Number(r.type) || 1 }));
const zombieStages = loadTable('ZombieStageDB').map(s => ({ id: s.id, name: res(s.name), money: s.money, exp: s.exp, combatPower: Number(s.combatPower) || 0 }));

// ===== 第四批：妖盟 / 洞府福地 =====
const unionLevels = loadTable('GameUnionDB').map(u => ({ id: Number(u.id) || 1, experience: Number(u.experience) || 0, maxPerson: Number(u.maxPerson) || 0 }));
const unionBuildings = loadTable('UnionBuildDB').map(b => ({ id: b.id, name: res(b.name), desc: res(b.desc), buildId: Number(b.buildId) || 1, level: Number(b.level) || 1, upNeed: Number(b.upNeed) || 0 }));
const unionFights = loadTable('UnionFightDB').map(f => ({ id: f.id, name: res(f.name) }));
// 妖盟宝库奖励：把 “100005=30|100000=100,420;...” 拆成可抽取的 token 列表
const unionTreasures = loadTable('UnionTreasureDB').map(t => {
  const tokens = String(t.reward || '').split(/[|;]/).map(seg => { const m = seg.match(/^(\d+)=(\d+)/); return m ? { id: Number(m[1]), count: Number(m[2]) } : null; }).filter(Boolean);
  return { id: Number(t.id) || 1, exp: Number(t.exp) || 0, tokens };
});
const unionBosses = loadTable('UnionTreasureBossDB').map(b => ({ id: b.id, name: res(b.name), desc: res(b.desc), level: Number(b.level) || 1, round: Number(b.round) || 20, attack: Number(b.attack) || 1 }));
const homelandRewards = loadTable('HomelandRewardDB').map(h => ({ id: h.id, level: Number(h.level) || 1, weight: Number(h.weight) || 10, timeParam: Number(h.timeParam) || 1500, reward: parsePairs(h.reward) }));
const homelandLevels = loadTable('HomelandLevelDB').map(h => ({ id: Number(h.id) || 1, cost: parsePairs(h.cost), weight: String(h.weight || '').split('|').map(Number) }));

const strings = {
  realmDesc: realmDescs,
  slots: slotNames,
  currencies: { 100000: '仙玉', 100003: '灵石', 100004: '仙桃', 100025: '净瓶水', 100009: '灵兽果', 100010: '御灵石', 100047: '昆仑铁', 100048: '紫灵金', 100054: '涤仙露', 100055: '不化岩', 100023: '召唤令', 100005: '庚金', 100006: '五色石', 100038: '道念', 100059: '神鸟灵液', 100099: '兽魂精魄', 100362: '曜玉·天乾', 100180: '道纹石' },
  ui: {}
};

const data = {
  meta: { game: '寻道大千·文字版', sourceAppId: 'wx09a75a3a7bb79b59', version: '4.3.00', generatedAt: new Date().toISOString() },
  strings, realmNames, realms, equipTemplates, pets, spirits, skills, items: itemsOut, monsters, monsterLevels, stages, secretTower, clouds, cloudLevels, shops, tasks, systems, gameConfig,
  magics, magicLevels, magicTreasures, neidans, talents, gemstones, gemLevels,
  elixir: { herbs: elixirHerbs, seeds: elixirSeeds, recipes: elixirRecipes },
  fishes, yard: { buildings: yardBuildings, levels: yardLevels },
  destiny: { cards: destinyCards, books: destinyBooks, challenges: destinyChallenges, quests: destinyQuests },
  auction: { entries: auctionEntries, treasures: auctionTreasures, rewards: auctionRewards },
  careers, careerBosses, pupilJobs, pupilQualities, pupilLevels,
  starLevels, reikiLevels, artifacts, artifactLevels,
  assistantCharas, assistantPerks,
  modes: { zhongkui: { roles: zhongkuiRoles, monsters: zhongkuiMonsters }, xiyou: { roles: xiyouRoles, stages: xiyouStages }, zombie: { roles: zombieRoles, stages: zombieStages } },
  union: { levels: unionLevels, buildings: unionBuildings, fights: unionFights, treasures: unionTreasures, bosses: unionBosses },
  homeland: { rewards: homelandRewards, levels: homelandLevels }
};
const js = 'window.TEXTGAME_DATA = ' + JSON.stringify(data) + ';\n';
fs.writeFileSync(outDir + '/data.js', js, 'utf8');
const kb = (Buffer.byteLength(js) / 1024).toFixed(0);
console.log('data.js', kb + 'KB', 'realms', realms.length, 'equips', equipTemplates.length, 'pets', pets.length, 'spirits', spirits.length, 'tower', secretTower.length, 'clouds', clouds.length, 'cloudLevels', cloudLevels.length, 'items', itemsOut.length, 'monsters', monsters.length, 'stage', stages.length, 'shops', shops.length, 'tasks', tasks.length, 'systems', systems.length, 'skills', Object.keys(skills).length,
  '| magics', magics.length, 'treasures', magicTreasures.length, 'neidans', neidans.length, 'talents', talents.length, 'gems', gemstones.length, 'elixirRecipes', elixirRecipes.length, 'fish', fishes.length, 'yard', yardBuildings.length, 'destinyCards', destinyCards.length, 'challenges', destinyChallenges.length, 'auctionT', auctionTreasures.length, 'careerBoss', careerBosses.length, 'star', starLevels.length);
