/* 寻道大千 · 文字版 —— 由拆包数据驱动 */
(function () {
'use strict';
const D = window.TEXTGAME_DATA;
if (!D) { document.body.innerHTML = '<p style="padding:20px">缺少 data.js</p>'; return; }

// ---------- constants ----------
const SAVE_KEY = 'xddq_text_save_v2';
const C = { JADE: 100000, STONE: 100003, PEACH: 100004, PET_FRUIT: 100009, PET_JADE: 100010, IRON: 100047, GOLD: 100048, WATER: 100025, DEW: 100054, ROCK: 100055, SUMMON: 100023, GENG: 100005, WUSE: 100006 };
const CURR = D.strings.currencies;
const CURR_SET = new Set(Object.keys(CURR).map(Number));
const SLOT_NAMES = D.strings.slots; // 1..12
const ITEM_BY_ID = new Map(D.items.map(i => [i.id, i]));
const PET_BY_ID = new Map(D.pets.map(p => [p.id, p]));
const SPIRIT_BY_ID = new Map(D.spirits.map(p => [p.id, p]));
const CLOUD_BY_ID = new Map(D.clouds.map(c => [c.id, c]));
const TOWER_BY_FLOOR = new Map(D.secretTower.map(t => [t.floor, t]));
const MON_BY_ID = new Map(D.monsters.map(m => [m.id, m]));
const EQUIP_TPL = new Map(D.equipTemplates.map(e => [e.type + ':' + e.tier, e]));
const MAGIC_BY_ID = new Map(D.magics.map(x => [x.id, x]));
const TREASURE_BY_ID = new Map(D.magicTreasures.map(x => [x.id, x]));
const NEIDAN_BY_ID = new Map(D.neidans.map(x => [x.id, x]));
const TALENT_BY_ID = new Map(D.talents.map(x => [x.id, x]));
const GEM_BY_ID = new Map(D.gemstones.map(x => [x.id, x]));
const ELIXIR_SEED_BY_ID = new Map(D.elixir.seeds.map(x => [x.id, x]));
const ELIXIR_HERB_BY_ID = new Map(D.elixir.herbs.map(x => [x.id, x]));
const ELIXIR_RECIPE_BY_ID = new Map(D.elixir.recipes.map(x => [x.id, x]));
const FISH_BY_ID = new Map(D.fishes.map(x => [x.id, x]));
const YARD_BUILDING_BY_ID = new Map(D.yard.buildings.map(x => [x.id, x]));
const DESTINY_CARD_BY_ID = new Map(D.destiny.cards.map(x => [x.id, x]));
const CAREER_BY_ID = new Map(D.careers.map(x => [x.id, x]));
const PUPIL_JOB_BY_ID = new Map(D.pupilJobs.map(x => [x.id, x]));
const PUPIL_QUALITY_BY_ID = new Map(D.pupilQualities.map(x => [x.id, x]));
const ARTIFACT_BY_ID = new Map(D.artifacts.map(x => [x.id, x]));
const AUCTION_TREASURE_BY_ID = new Map(D.auction.treasures.map(x => [x.id, x]));
const ASSISTANT_CHARA_BY_ID = new Map(D.assistantCharas.map(x => [x.id, x]));
const ANCIENT_PET_IDS = [116001, 116002, 116003, 116004];
const ANCIENT_PET_SET = new Set(ANCIENT_PET_IDS);
const SHOP_LIST = D.shops.filter(s => s.price.length && s.price.every(p => CURR_SET.has(p.id)) && s.reward.length);
const TASK_LIST = D.tasks.slice().sort((a, b) => a.id - b.id);
const QUALITY_WEIGHTS = String(D.gameConfig.PET_QUALITY_WEIGHT || '500|280|160|58|2').split('|').map(Number);
const EQ_FACTORS = {
  1: [1.6, 0.3, 0.2, 0.2], 2: [0.5, 1.2, 0.8, 0.2], 3: [0.3, 1.5, 1.0, 0.1], 4: [0.3, 0.8, 0.4, 1.0],
  5: [1.1, 0.6, 0.5, 0.3], 6: [0.4, 1.1, 0.7, 0.1], 7: [1.2, 0.5, 0.5, 0.2], 8: [0.8, 0.8, 0.8, 0.4],
  9: [1.3, 0.4, 0.4, 0.3], 10: [0.9, 0.9, 0.9, 0.5], 11: [0.7, 1.0, 0.9, 0.4], 12: [1.0, 1.0, 1.0, 0.2]
};

// ---------- utils ----------
function ri(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }
function chance(p) { return Math.random() < p; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function fmt(n) {
  if (n == null || isNaN(n)) return '0';
  if (n < 0) return '-' + fmt(-n);
  if (n < 10000) return n >= 100 ? Math.round(n).toLocaleString('en-US') : (Math.round(n * 10) / 10).toString();
  const units = ['', '万', '亿', '兆', '京', '垓', '秭', '穰', '沟', '涧', '正', '载', '极'];
  let k = Math.floor(Math.log10(n) / 4); if (k >= units.length) k = units.length - 1;
  const v = n / Math.pow(10, 4 * k);
  return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.?0+$/, '') + units[k];
}
function nameOf(id) {
  if (ITEM_BY_ID.has(id)) return ITEM_BY_ID.get(id).name || ('物品' + id);
  if (CURR[id]) return CURR[id];
  const eq = D.equipTemplates.find(e => e.id === id); if (eq) return eq.name;
  const pet = PET_BY_ID.get(id); if (pet) return pet.name;
  return '物品' + id;
}
function pct(v, base) { return base <= 0 ? 0 : clamp(v / base * 100, 0, 100); }

// ---------- state ----------
let state = null;
let currentTab = 'tree';
let lastBattle = null; // { stageId, lines }

function newEquip(type, tier, lv) {
  const uid = state.nextUid++;
  const tpl = EQUIP_TPL.get(type + ':' + tier);
  return { uid, type, tier, lv: lv || 0, tplId: tpl ? tpl.id : 0, name: tpl ? tpl.name : (SLOT_NAMES[type - 1] + '·' + tier + '阶') };
}

function newState() {
  const st = {
    v: 2, createdAt: Date.now(), updatedAt: Date.now(), name: '无名散修',
    realm: 0, cultivation: 0,
    treeLv: 1, autoChop: false, chops: 0,
    items: { 100000: 80, 100003: 150, 100004: 20, 100009: 10, 100010: 30, 100025: 1, 100047: 5, 100048: 1, 100054: 1, 100055: 1, 100023: 2, 100005: 3, 100006: 1 },
    equipments: [], equipped: {}, nextUid: 1,
    pets: {}, activePets: [],
    spirits: {}, activeSpirits: [], spiritShards: {},
    tower: { floor: 1, maxFloor: 0, bigClaimed: {} },
    mount: { id: 10001, owned: [10001], stage: 1, progress: 0 },
    // ===== 拓展玩法状态 =====
    magics: { levels: {} },
    treasures: { owned: {} },
    neidan: { owned: {} },
    gems: { owned: {}, equipped: {} },
    talents: { owned: {} },
    elixir: { level: 1, herbs: {}, plots: [], crafted: 0 },
    fish: { owned: {}, casts: 0 },
    yard: { buildings: {}, prosperity: 0 },
    destiny: { cards: {}, stage: 0, lastQuest: '' },
    auction: { owned: {}, draws: 0 },
    career: { id: 1, bossIdx: 0, wins: 0 },
    star: { level: 0 },
    reiki: { level: 0 },
    artifacts: { owned: {} },
    pupils: { list: [] },
    activity: { lastSign: '', signDays: 0, fundClaimed: 0, recall: false, haoDraws: 0, arenaWins: 0, lastQuest: '', frogCount: 0, linkage: false },
    assistant: { owned: {} },
    rebirth: { count: 0 },
    modes: {
      zhongkui: { stage: 0, wins: 0, role: 1 },
      xiyou: { stage: 0, wins: 0, role: 1 },
      zombie: { stage: 0, wins: 0, role: 1001 }
    },
    union: { created: false, name: '寻道妖盟', exp: 0, contrib: 0, build: {}, treasureLv: 1, treasureOpens: 0, bossIdx: 0, wins: 0, donateCount: 0, lastDonateDay: '' },
    cave: { level: 1, plots: [], explores: 0 },
    stage: 1, maxStage: 1,
    stats: { chops: 0, battles: 0, wins: 0, petDraws: 0, spiritDraws: 0, towerCleared: 0, equipWear: 0, dismantleStones: 0, treeLvMax: 1, maxStageCleared: 0 },
    tasksClaimed: {}, shopBought: {}, log: []
  };
  state = st;
  const starter = newEquip(1, 1, 0);
  st.equipments.push(starter); st.equipped[1] = starter.uid; st.stats.equipWear = 1;
  return st;
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return newState();
    const p = JSON.parse(raw);
    const base = newState();
    const merged = Object.assign(base, p);
    merged.stats = Object.assign(base.stats, p.stats || {});
    merged.items = Object.assign({}, base.items, p.items || {});
    merged.equipped = p.equipped || {};
    merged.equipments = p.equipments || [];
    merged.pets = p.pets || {};
    merged.activePets = p.activePets || [];
    merged.spirits = p.spirits || {};
    merged.activeSpirits = p.activeSpirits || [];
    merged.spiritShards = p.spiritShards || {};
    merged.tower = Object.assign({ floor: 1, maxFloor: 0, bigClaimed: {} }, p.tower || {});
    merged.tower.bigClaimed = merged.tower.bigClaimed || {};
    merged.mount = Object.assign({ id: 10001, owned: [10001], stage: 1, progress: 0 }, p.mount || {});
    if (!Array.isArray(merged.mount.owned) || !merged.mount.owned.length) merged.mount.owned = [10001];
    // 拓展玩法：按子状态深合并，兼容旧存档
    const subState = ['magics', 'treasures', 'neidan', 'gems', 'talents', 'elixir', 'fish', 'yard', 'destiny', 'auction', 'career', 'star', 'reiki', 'artifacts', 'pupils', 'activity', 'assistant', 'rebirth', 'modes', 'union', 'cave'];
    for (const k of subState) merged[k] = Object.assign({}, base[k] || {}, p[k] || {});
    for (const mk of ['zhongkui', 'xiyou', 'zombie']) merged.modes[mk] = Object.assign({}, base.modes[mk], (p.modes && p.modes[mk]) || {});
    if (!merged.assistant.owned) merged.assistant.owned = {};
    if (typeof merged.rebirth.count !== 'number') merged.rebirth.count = 0;
    if (!merged.union.build) merged.union.build = {};
    if (!Array.isArray(merged.cave.plots)) merged.cave.plots = [];
    if (!merged.magics.levels) merged.magics.levels = {};
    if (!merged.treasures.owned) merged.treasures.owned = {};
    if (!merged.neidan.owned) merged.neidan.owned = {};
    if (!merged.gems.owned) merged.gems.owned = {}; if (!merged.gems.equipped) merged.gems.equipped = {};
    if (!merged.talents.owned) merged.talents.owned = {};
    if (!merged.elixir.herbs) merged.elixir.herbs = {}; if (!Array.isArray(merged.elixir.plots)) merged.elixir.plots = [];
    if (!merged.fish.owned) merged.fish.owned = {};
    if (!merged.yard.buildings) merged.yard.buildings = {};
    if (!merged.destiny.cards) merged.destiny.cards = {};
    if (!merged.auction.owned) merged.auction.owned = {};
    if (!merged.artifacts.owned) merged.artifacts.owned = {};
    if (!Array.isArray(merged.pupils.list)) merged.pupils.list = [];
    merged.tasksClaimed = p.tasksClaimed || {};
    merged.shopBought = p.shopBought || {};
    merged.log = Array.isArray(p.log) ? p.log : [];
    merged.nextUid = p.nextUid || (merged.equipments.reduce((m, e) => Math.max(m, e.uid || 0), 0) + 1);
    state = merged;
    return merged;
  } catch (e) { console.warn('存档读取失败', e); return newState(); }
}
let saveTimer = null;
function saveNow() {
  if (!state) return;
  state.updatedAt = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
}
function saveSoon() { if (saveTimer) return; saveTimer = setTimeout(() => { saveTimer = null; saveNow(); }, 800); }

// ---------- logs ----------
function addLog(text, cls, silent) {
  if (silent) return;
  state.log.push({ c: cls || 'sys', t: String(text) });
  if (state.log.length > 160) state.log.splice(0, state.log.length - 160);
}

// ---------- derived ----------
function eqStats(inst) {
  const b = D.realms[state.realm]; const f = EQ_FACTORS[inst.type] || EQ_FACTORS[1];
  const pf = 0.10 + inst.tier * 0.018; const m = 1 + 0.12 * (inst.lv || 0);
  return { atk: b.atk * pf * f[0] * m, hp: b.hp * pf * f[1] * m, def: b.def * pf * f[2] * m, spd: b.spd * pf * f[3] * m * 0.15 };
}
function petStats(inst) {
  const tm = PET_BY_ID.get(inst.petId); if (!tm) return { atk: 0, hp: 0, def: 0, spd: 0 };
  const b = D.realms[state.realm];
  const pf = (0.05 + tm.quality * 0.03) * (1 + (inst.level - 1) * 0.025) * (1 + inst.star * 0.12);
  return { atk: b.atk * pf * 1.15, hp: b.hp * pf * 1.2, def: b.def * pf, spd: b.spd * pf * 0.3 };
}
// ===== 战斗属性系统（对应原游戏 EAttributeEnum / SkillMgr / GameConfigDB 上限） =====
const ATTR_KEY = {
  Attack_Percentage: 'atkPct', HP_Percentage: 'hpPct', Defense_Percentage: 'defPct', Speed_Percentage: 'spdPct',
  Stun: 'stun', CriticalHit: 'crit', DoubleAttack: 'combo', Dodge: 'dodge', AttackBack: 'counter', LifeSteal: 'lifesteal',
  ResistStun: 'rStun', ResistCriticalHit: 'rCrit', ResistDoubleAttack: 'rCombo', ResistDodge: 'rDodge', ResistAttackBack: 'rCounter', ResistLifeSteal: 'rLifesteal',
  FinalAddDamage: 'finalAdd', FinalReduceDamage: 'finalReduce', AddCriticalDamage: 'critDmgAdd', ReduceCriticalDamage: 'critDmgReduce',
  AddTreatEffect: 'treatAdd', ReduceTreatEffect: 'treatReduce', AddPetEffect: 'petAdd', ReducePetEffect: 'petReduce',
  AddAllEffect: 'allAdd', ReduceAllEffect: 'allReduce', AddAllResistEffect: 'allResist', ReduceAllResistEffect: 'allResistReduce',
  AddDowDamage: 'dowAdd', ReduceDowDamage: 'dowReduce', Parry: 'parry', ReduceParry: 'parryReduce', BreakingArmor: 'breakArmor', ReduceBreakingArmor: 'breakArmorReduce',
  Shield: 'shield', ReduceShield: 'shieldReduce', DowDouble: 'dowDouble', ReduceDowDouble: 'dowDoubleReduce',
  PetStifle: 'petStifle', ReducePetStifle: 'petStifleReduce', PetInspire: 'petInspire', ReducePetInspire: 'petInspireReduce'
};
// 装备部位副属性（‰）：按原游戏属性枚举（暴击/破甲/抗暴/最终减伤/闪避/连击/反击/击晕/暴伤/吸血/最终增伤/附加效果）分配到 12 部位
const EQ_SECONDARY = {
  1: { crit: 1.2, breakArmor: 0.8 }, 2: { rCrit: 1.0, rStun: 0.8 }, 3: { finalReduce: 0.6, rCombo: 0.8 }, 4: { dodge: 1.0, rCounter: 0.6 },
  5: { combo: 1.0, rDodge: 0.6 }, 6: { counter: 1.0, rCrit: 0.4 }, 7: { combo: 1.0, crit: 0.8 }, 8: { stun: 0.8, rStun: 0.6 },
  9: { critDmgAdd: 2.0, lifesteal: 0.5 }, 10: { finalAdd: 0.6, finalReduce: 0.4 }, 11: { allAdd: 0.5, allResist: 0.5 }, 12: { petAdd: 0.8, petReduce: 0.5 }
};
const PET_SECONDARY = { 1: 'combo', 2: 'crit', 3: 'stun', 4: 'dodge', 5: 'counter', 6: 'lifesteal', 7: 'rCrit' };
function eqSecondary(inst) {
  const def = EQ_SECONDARY[inst.type] || {}; const mult = 1 + 0.12 * (inst.lv || 0); const out = {};
  for (const k of Object.keys(def)) out[k] = Math.round(def[k] * inst.tier * mult);
  return out;
}
function petSecondary(tm, inst) {
  const k = PET_SECONDARY[tm.type] || 'hpPct';
  const v = Math.round((tm.quality || 1) * 8 + (inst.level || 1) * 0.8 + (inst.star || 0) * 6);
  return { key: k, value: v };
}
function spPassive(tm, inst) {
  if (!tm.passives || !tm.passives.length) return { name: '攻击', value: 10, attrType: 'Attack_Percentage', key: 'atkPct' };
  const p = tm.passives[(inst.passive || 0) % tm.passives.length];
  const lv = 1 + Math.min(18, inst.star || 0);
  const raw = (p.value || 0) + ((p.upgrade || 0) * (lv - 1));
  const value = Math.round(raw * (1 + 0.15 * (inst.star || 0)) * 10) / 10;
  return { name: p.name, value, upgrade: p.upgrade || 0, attrType: p.attrType || 'Attack_Percentage', key: ATTR_KEY[p.attrType] || 'atkPct' };
}
function getSpiritMods() {
  const m = { atkPct: 0, hpPct: 0, defPct: 0, spdPct: 0 };
  const add = (k, v) => { if (m[k] === undefined) m[k] = 0; m[k] += v; };
  for (const id of state.activeSpirits) {
    const inst = state.spirits[id], tm = SPIRIT_BY_ID.get(id); if (!inst || !tm) continue;
    const p = spPassive(tm, inst); const k = p.key || 'atkPct'; const v = p.value;
    if (k.endsWith('Pct')) add(k, v / 10); else add(k, v);
  }
  return m;
}
function getMountMods() {
  const c = CLOUD_BY_ID.get(state.mount.id), st = state.mount.stage || 1;
  const cl = D.cloudLevels[clamp(st - 1, 0, D.cloudLevels.length - 1)] || {};
  const basic = Math.round((cl.basicResist || 0) / 10);
  return { atkPct: st * 5 + (c ? c.primAttack : 0), hpPct: st * 5, defPct: st * 4, spdPct: st * 1, finalReduce: Math.round((cl.towardsResist || 0) / 10), rStun: basic, rCrit: basic, rCombo: basic, rDodge: basic, rCounter: basic, rLifesteal: basic };
}
function cfgNum(key, def) { const v = Number(D.gameConfig[key]); return Number.isFinite(v) ? v : def; }
function baseCombatStats(b) {
  return {
    atk: b.atk, hp: b.hp, def: b.def, spd: b.spd, atkPct: 0, hpPct: 0, defPct: 0, spdPct: 0,
    stun: 0, crit: 0, combo: 0, dodge: 0, counter: 0, lifesteal: 0, rStun: 0, rCrit: 0, rCombo: 0, rDodge: 0, rCounter: 0, rLifesteal: 0,
    finalAdd: 0, finalReduce: 0, critDmgAdd: 0, critDmgReduce: 0, treatAdd: 0, treatReduce: 0, petAdd: 0, petReduce: 0, allAdd: 0, allResist: 0, allReduce: 0, allResistReduce: 0,
    breakArmor: 0, breakArmorReduce: 0, parry: 0, parryReduce: 0, shield: 0, shieldReduce: 0, dowAdd: 0, dowReduce: 0, dowDouble: 0, dowDoubleReduce: 0, petStifle: 0, petStifleReduce: 0, petInspire: 0, petInspireReduce: 0
  };
}
const COMBAT_MOD_KEYS = ['atkPct', 'hpPct', 'defPct', 'spdPct', 'stun', 'crit', 'combo', 'dodge', 'counter', 'lifesteal', 'rStun', 'rCrit', 'rCombo', 'rDodge', 'rCounter', 'rLifesteal', 'finalAdd', 'finalReduce', 'critDmgAdd', 'critDmgReduce', 'treatAdd', 'treatReduce', 'petAdd', 'petReduce', 'allAdd', 'allResist', 'allReduce', 'allResistReduce', 'breakArmor', 'breakArmorReduce', 'parry', 'parryReduce', 'shield', 'shieldReduce', 'dowAdd', 'dowReduce', 'dowDouble', 'dowDoubleReduce', 'petStifle', 'petStifleReduce', 'petInspire', 'petInspireReduce'];
function applyMods(out, mods) {
  for (const k of COMBAT_MOD_KEYS) { if (mods && mods[k]) out[k] = (out[k] || 0) + mods[k]; }
}
function getCombatStats() {
  const b = D.realms[state.realm]; const out = baseCombatStats(b);
  for (const k of Object.keys(state.equipped)) {
    const inst = state.equipments.find(e => e.uid === state.equipped[k]); if (!inst) continue;
    const s = eqStats(inst); out.atk += s.atk; out.hp += s.hp; out.def += s.def; out.spd += s.spd;
    applyMods(out, eqSecondary(inst));
  }
  for (const id of state.activePets) {
    const inst = state.pets[id]; if (!inst) continue;
    const tm = PET_BY_ID.get(inst.petId) || PET_BY_ID.get(Number(id)); if (!tm) continue;
    const s = petStats(inst); out.atk += s.atk; out.hp += s.hp; out.def += s.def; out.spd += s.spd;
    const ps = petSecondary(tm, inst); if (ps.key === 'hpPct') out.hpPct += ps.value / 10; else out[ps.key] = (out[ps.key] || 0) + ps.value;
  }
  applyMods(out, getSpiritMods());
  applyMods(out, getMountMods());
  applyMods(out, getExtraMods());
  out.atk *= 1 + out.atkPct / 100; out.hp *= 1 + out.hpPct / 100; out.def *= 1 + out.defPct / 100; out.spd *= 1 + out.spdPct / 100;
  out.finalAdd += out.allAdd || 0; out.finalReduce += (out.allResist || 0);
  out.finalReduce = Math.min(out.finalReduce, cfgNum('ATTRIBUTE_DAMAGE_PROTECT_LIMIT', 700));
  out.power = out.atk * 2 + out.hp * 0.6 + out.def * 4 + out.spd * 2;
  return out;
}
function getStats() { return getCombatStats(); }
function equipScore(inst) { const s = eqStats(inst); return s.atk * 2 + s.hp * 0.6 + s.def * 4 + s.spd * 2; }
function cultNeed() { const r = D.realms[state.realm]; return Math.max(50, Math.round(r.hp * 1.5 + r.atk * 8)); }
function realmTitle(i) { return D.realms[i] ? D.realms[i].name : '未知'; }

// ---------- items ----------
function addItem(id, n) { if (!n || n <= 0) return; state.items[id] = (state.items[id] || 0) + n; }
function takeItem(id, n) { if ((state.items[id] || 0) < n) return false; state.items[id] -= n; if (state.items[id] <= 0) delete state.items[id]; return true; }
function costText(pairs) { return pairs.map(p => (nameOf(p.id)) + '×' + fmt(p.count)).join(' + '); }
function canPay(pairs) { return pairs.every(p => (state.items[p.id] || 0) >= p.count); }
function pay(pairs) { if (!canPay(pairs)) return false; pairs.forEach(p => takeItem(p.id, p.count)); return true; }
function rewardLabel(rewards) { return rewards.map(r => (r.name || nameOf(r.id)) + '×' + fmt(r.count)).join('、'); }
function grantRewards(rewards) { rewards.forEach(r => addItem(r.id, r.count)); }

// ---------- equipment actions ----------
function dismantleYield(inst) {
  return { stone: Math.floor((10 + inst.tier * 6) * (1 + 0.5 * (inst.lv || 0))), iron: 1 + Math.floor(inst.tier / 15) };
}
function dismantleItem(inst, silent) {
  const y = dismantleYield(inst);
  addItem(C.STONE, y.stone); addItem(C.IRON, y.iron);
  state.stats.dismantleStones += y.stone;
  const idx = state.equipments.findIndex(e => e.uid === inst.uid);
  if (idx >= 0) state.equipments.splice(idx, 1);
  if (!silent) addLog(`分解 ${inst.name}[${inst.tier}阶]：灵石+${fmt(y.stone)}，昆仑铁+${fmt(y.iron)}`, 'gain');
  return y;
}
function equipFromBag(inst) {
  if (!inst) return;
  const oldUid = state.equipped[inst.type];
  state.equipped[inst.type] = inst.uid;
  state.stats.equipWear++;
  if (oldUid && oldUid !== inst.uid) {
    const old = state.equipments.find(e => e.uid === oldUid);
    if (old) addLog(`卸下 ${old.name}[${old.tier}阶] 放入行囊`, 'sys');
  }
  addLog(`穿戴 ${inst.name}[${inst.tier}阶]（${SLOT_NAMES[inst.type - 1]}）`, 'gain');
}
function autoHandleDrop(inst, silent) {
  state.equipments.push(inst);
  const curUid = state.equipped[inst.type];
  const cur = curUid ? state.equipments.find(e => e.uid === curUid) : null;
  let msg = null;
  if (!cur) {
    state.equipped[inst.type] = inst.uid; state.stats.equipWear++;
    msg = `掉落 ${inst.name}[${inst.tier}阶]（${SLOT_NAMES[inst.type - 1]}），已自动穿戴`;
  } else {
    const ns = equipScore(inst), os = equipScore(cur);
    if (ns > os) {
      state.equipped[inst.type] = inst.uid; state.stats.equipWear++;
      const y = dismantleYield(cur);
      state.equipments = state.equipments.filter(e => e.uid !== cur.uid);
      addItem(C.STONE, y.stone); addItem(C.IRON, y.iron); state.stats.dismantleStones += y.stone;
      msg = `掉落 ${inst.name}[${inst.tier}阶]，替换 ${cur.name}[${cur.tier}阶] 并自动分解（灵石+${fmt(y.stone)}）`;
    } else {
      msg = `掉落 ${inst.name}[${inst.tier}阶]，弱于当前装备，收入行囊`;
    }
  }
  // bag cap: auto dismantle worst unequipped
  while (state.equipments.length > 70) {
    let worst = null, ws = Infinity;
    for (const e of state.equipments) { if (Object.values(state.equipped).includes(e.uid)) continue; const s = equipScore(e) + e.tier * 1e-6; if (s < ws) { ws = s; worst = e; } }
    if (!worst) break; dismantleItem(worst, true);
  }
  if (!silent && msg) addLog(msg, 'drop');
  return msg;
}
function enhanceCost(inst) {
  return [
    { id: C.STONE, count: Math.floor((20 + inst.tier * 10) * Math.pow(1.12, inst.lv || 0)) },
    { id: C.IRON, count: 1 + Math.floor((inst.lv || 0) / 2) + Math.floor(inst.tier / 25) }
  ];
}
function enhanceItem(inst) {
  if ((inst.lv || 0) >= 15) { addLog('该装备已强化至上限（+15）', 'bad'); return; }
  const cost = enhanceCost(inst);
  if (!canPay(cost)) { addLog(`强化需要 ${costText(cost)}，材料不足`, 'bad'); return; }
  pay(cost); inst.lv = (inst.lv || 0) + 1;
  addLog(`强化 ${inst.name} → +${inst.lv}，属性提升`, 'gain');
}

// ---------- tree / chop ----------
function treeCost() { return Math.floor(12 + state.treeLv * 7 + Math.pow(state.treeLv, 1.25)); }
function upgradeTree() {
  if (state.treeLv >= 160) { addLog('仙树已生长至 160 级，抵达凡尘之巅。', 'bad'); return; }
  const cost = treeCost();
  if ((state.items[C.PEACH] || 0) < cost) { addLog(`升级仙树需要 仙桃×${fmt(cost)}`, 'bad'); return; }
  takeItem(C.PEACH, cost); state.treeLv++; state.stats.treeLvMax = Math.max(state.stats.treeLvMax || 1, state.treeLv);
  addLog(`仙树升至 ${state.treeLv} 级！掉落装备阶数上限提升。`, 'good');
  if (state.treeLv % 5 === 0) addLog(`（仙树 ${state.treeLv} 级：当前掉落约 ${Math.max(1, state.treeLv - 2)}~${Math.min(160, state.treeLv + 3)} 阶装备）`, 'sys');
}
function rollEquip() {
  const tier = clamp(state.treeLv + ri(-2, 3), 1, 160);
  const type = ri(1, 12);
  return newEquip(type, tier, 0);
}
function chopOnce(opts) {
  opts = opts || {};
  const silent = !!opts.silent;
  const realm = D.realms[state.realm];
  state.chops++; state.stats.chops++;
  const cult = Math.max(1, Math.round(realm.atk * 0.6 + realm.hp * 0.02 + state.treeLv * 2 + 3));
  state.cultivation += cult;
  const peach = ri(1, 2) + Math.floor(state.treeLv / 25);
  const stone = ri(2, 4) + Math.floor(state.treeLv / 5);
  addItem(C.PEACH, peach); addItem(C.STONE, stone);
  const gains = [`修为+${fmt(cult)}`, `灵石+${fmt(stone)}`, `仙桃+${fmt(peach)}`];
  if (chance(0.06)) { const j = ri(1, 3); addItem(C.JADE, j); gains.push('仙玉+' + j); }
  if (chance(0.12)) { addItem(C.IRON, 1); gains.push('昆仑铁+1'); }
  if (chance(0.05)) { addItem(C.PET_JADE, 1); gains.push('御灵石+1'); }
  if (chance(0.03)) { addItem(C.WATER, 1); gains.push('净瓶水+1'); }
  if (chance(0.02)) { addItem(C.PET_FRUIT, 2); gains.push('灵兽果+2'); }
  if (chance(0.015)) { addItem(C.SUMMON, 1); gains.push('召唤令+1'); }
  if (chance(0.025)) { addItem(C.GENG, 1); gains.push('庚金+1'); }
  if (chance(0.012)) { addItem(C.WUSE, 1); gains.push('五色石+1'); }
  if (chance(0.15)) { addItem(100362, 1); gains.push('曜玉·天乾+1'); }
  if (chance(0.55)) { autoHandleDrop(rollEquip(), silent); }
  if (!silent) addLog(`【伐木 #${state.stats.chops}】${gains.join('，')}`, 'gain');
  return gains;
}
function chopBatch(n) {
  const before = { items: Object.assign({}, state.items), cult: state.cultivation, chops: state.stats.chops, eq: state.equipments.length };
  for (let i = 0; i < n; i++) chopOnce({ silent: true });
  const diffs = [];
  for (const id of [C.PEACH, C.STONE, C.JADE, C.IRON, C.PET_JADE, C.WATER, C.PET_FRUIT, C.SUMMON, C.GENG, C.WUSE]) {
    const d = (state.items[id] || 0) - (before.items[id] || 0); if (d > 0) diffs.push(nameOf(id) + '+' + fmt(d));
  }
  addLog(`闭关归来，仙树自落 ${fmt(n)} 斧：修为+${fmt(state.cultivation - before.cult)}，${diffs.join('，')}。`, 'gain');
}

// ---------- pets ----------
function pickWeighted(list, wf) {
  let total = 0; for (const x of list) total += Math.max(0, wf(x));
  let r = Math.random() * total;
  for (const x of list) { r -= Math.max(0, wf(x)); if (r <= 0) return x; }
  return list[list.length - 1];
}
function summonPet() {
  const cost = 30;
  if ((state.items[C.PET_JADE] || 0) < cost) { addLog(`召唤灵兽需要 御灵石×${cost}`, 'bad'); return; }
  takeItem(C.PET_JADE, cost);
  const qw = QUALITY_WEIGHTS.slice(0, 5);
  let qi = 0; { let total = qw.reduce((a, b) => a + b, 0); let r = Math.random() * total; for (let i = 0; i < qw.length; i++) { if (r < qw[i]) { qi = i; break; } r -= qw[i]; } }
  const quality = qi + 1;
  let pool = D.pets.filter(p => p.quality === quality && !ANCIENT_PET_SET.has(p.id));
  if (!pool.length) pool = D.pets.filter(p => p.quality === quality);
  if (!pool.length) pool = D.pets.slice();
  const tm = pickWeighted(pool, p => p.weight || 100);
  state.stats.petDraws++;
  const old = state.pets[tm.id];
  if (old) {
    old.star = Math.min(tm.starLimit || 40, (old.star || 0) + 1);
    addLog(`再次召唤到 ${tm.name}（${tm.quality}阶），吞噬升星 → ${old.star} 星`, 'good');
  } else {
    state.pets[tm.id] = { petId: tm.id, level: 1, star: 0 };
    addLog(`召唤灵兽 ${tm.name}（${tm.quality}阶）！已收入灵兽栏。`, 'good');
    if (state.activePets.length < 3) { state.activePets.push(tm.id); addLog(`${tm.name} 自动上阵。`, 'sys'); }
  }
}
function petLevelCost(tm, lv) { return Math.floor(8 + lv * 3 + tm.quality * 4); }
function levelPet(petId) {
  const inst = state.pets[petId]; const tm = PET_BY_ID.get(petId); if (!inst || !tm) return;
  if (inst.level >= (tm.levelLimit || 200)) { addLog(`${tm.name} 已达等级上限`, 'bad'); return; }
  const cost = petLevelCost(tm, inst.level);
  if ((state.items[C.PET_FRUIT] || 0) < cost) { addLog(`提升 ${tm.name} 需要 灵兽果×${cost}`, 'bad'); return; }
  takeItem(C.PET_FRUIT, cost); inst.level++;
}
function togglePet(petId) {
  const i = state.activePets.indexOf(petId);
  if (i >= 0) { state.activePets.splice(i, 1); addLog(`灵兽 ${PET_BY_ID.get(petId).name} 下阵`, 'sys'); return; }
  if (state.activePets.length >= 3) { addLog('最多上阵 3 只灵兽', 'bad'); return; }
  state.activePets.push(petId); addLog(`灵兽 ${PET_BY_ID.get(petId).name} 上阵`, 'sys');
}
function skillText(sk) {
  if (!sk) return '';
  let d = sk.desc || '';
  const p = sk.params || [];
  d = d.replace(/\{0\}/g, p[0] != null ? p[0] + '%' : '?').replace(/\{1\}/g, p[1] != null ? p[1] : '?').replace(/\{2\}/g, p[2] != null ? p[2] : '?');
  return d;
}

// ---------- spirits (精怪) ----------
function summonSpirit() {
  if ((state.items[C.SUMMON] || 0) < 1) { addLog('吸引精怪需要 召唤令×1（坊市有售，伐木也有小概率拾得）', 'bad'); return; }
  takeItem(C.SUMMON, 1);
  const pool = D.spirits.filter(s => s.weight > 0);
  const tm = pickWeighted(pool, s => s.weight);
  state.stats.spiritDraws = (state.stats.spiritDraws || 0) + 1;
  const old = state.spirits[tm.id];
  if (old) {
    state.spiritShards[tm.id] = (state.spiritShards[tm.id] || 0) + 10;
    addLog(`再次引来 ${tm.name}，化作碎片×10（${state.spiritShards[tm.id]}/${tm.compoundNum}）`, 'drop');
  } else {
    state.spirits[tm.id] = { id: tm.id, star: 0, passive: ri(0, Math.max(0, (tm.passives.length || 1) - 1)) };
    const ps = spPassive(tm, state.spirits[tm.id]);
    addLog(`吸引精怪 ${tm.name}（${tm.quality}阶）！天生被动：${ps.name} +${ps.value}%`, 'good');
    if (state.activeSpirits.length < 3) { state.activeSpirits.push(tm.id); addLog(`${tm.name} 自动上阵。`, 'sys'); }
  }
}
function toggleSpirit(id) {
  const i = state.activeSpirits.indexOf(id);
  if (i >= 0) { state.activeSpirits.splice(i, 1); addLog(`精怪 ${SPIRIT_BY_ID.get(id).name} 下阵`, 'sys'); return; }
  if (state.activeSpirits.length >= 3) { addLog('最多上阵 3 只精怪', 'bad'); return; }
  if (!state.spirits[id]) return;
  state.activeSpirits.push(id); addLog(`精怪 ${SPIRIT_BY_ID.get(id).name} 上阵`, 'sys');
}
function starSpirit(id) {
  const tm = SPIRIT_BY_ID.get(id), inst = state.spirits[id]; if (!tm || !inst) return;
  const sh = state.spiritShards[id] || 0;
  if (sh < tm.compoundNum) { addLog(`${tm.name} 碎片不足（${sh}/${tm.compoundNum}）`, 'bad'); return; }
  if ((inst.star || 0) >= 10) { addLog(`${tm.name} 已满星`, 'bad'); return; }
  state.spiritShards[id] = sh - tm.compoundNum; inst.star = (inst.star || 0) + 1;
  addLog(`${tm.name} 吞噬 ${tm.compoundNum} 枚碎片升星 → ${inst.star} 星，被动效果增强！`, 'good');
}

// ---------- mount (座驾) ----------
function mountStageInfo() { return D.cloudLevels.find(c => c.stage === state.mount.stage) || D.cloudLevels[D.cloudLevels.length - 1]; }
function mountNeed() { return Math.max(1, Math.round(mountStageInfo().upExp * 10)); }
function mountTrain() {
  const info = mountStageInfo();
  if (state.mount.stage >= D.cloudLevels.length) { addLog('座驾已达最高阶。', 'sys'); return; }
  if (state.mount.progress >= mountNeed()) { addLog('座驾已可进阶，请先消耗五色石进阶。', 'bad'); return; }
  if (!pay(info.liftCost)) { addLog(`淬炼座驾需要 ${costText(info.liftCost)}`, 'bad'); return; }
  state.mount.progress++;
  addLog(`淬炼座驾：庚金化入云中，进度 ${state.mount.progress}/${mountNeed()}。`, 'gain');
}
function mountAdvance() {
  if (state.mount.stage >= D.cloudLevels.length) { addLog('座驾已达最高阶。', 'sys'); return; }
  if (state.mount.progress < mountNeed()) { addLog(`座驾淬炼进度不足（${state.mount.progress}/${mountNeed()}），先以庚金淬炼。`, 'bad'); return; }
  const info = mountStageInfo();
  if (!pay(info.advanceCost)) { addLog(`座驾进阶需要 ${costText(info.advanceCost)}`, 'bad'); return; }
  state.mount.stage++; state.mount.progress = 0;
  addLog(`座驾进阶至 ${state.mount.stage} 阶！威能提升。`, 'good');
}
function toggleMountSkin(id) {
  const c = CLOUD_BY_ID.get(id); if (!c) return;
  if (state.mount.owned.includes(id)) { state.mount.id = id; addLog(`座驾更换为「${c.name}」。`, 'sys'); return; }
  if (c.cost.length && !canPay(c.cost)) { addLog(`解锁座驾「${c.name}」需要 ${costText(c.cost)}`, 'bad'); return; }
  if (c.cost.length) pay(c.cost);
  state.mount.owned.push(id); state.mount.id = id;
  addLog(`获得座驾「${c.name}」并设为当前座驾。`, 'good');
}

// ---------- battle ----------
function dmgCalc(atk, def) {
  const red = def / (def + atk * 2 + 10);
  return Math.max(1, atk * (1 - red) * (0.9 + Math.random() * 0.2));
}
function legacyBattleStage(stageId, collect) {
  const stage = D.stages[stageId - 1];
  if (!stage) return { win: false, lines: ['已抵达冒险尽头。'], rounds: 0, rewards: null };
  const mon = MON_BY_ID.get(stage.monsters[0]) || { name: '无名妖兽', isBoss: 0 };
  const lvlId = stage.levels[0] || stageId;
  const rr = D.realms[clamp(lvlId - 1, 0, D.realms.length - 1)];
  const boss = !!mon.isBoss || stage.monsters.length > 1;
  const eAtk0 = rr.atk * (boss ? 1.85 : 1.08), eHp0 = rr.hp * (boss ? 5.5 : 3.0), eDef0 = rr.def * (boss ? 1.5 : 0.85), eSpd0 = rr.spd * (boss ? 1.12 : 1.0);
  const ps = getStats();
  let pHpMax = ps.hp, pHp = ps.hp, pAtk = ps.atk, pDef = ps.def, pSpd = ps.spd;
  let eHpMax = eHp0, eHp = eHp0, eDef = eDef0, eSpd = eSpd0, eAtk = eAtk0;
  let eStun = 0, pAtkNext = 1, pDefNext = 1, eDefNext = 1;
  const lines = [];
  lines.push(`【第 ${stageId} 关 · ${stage.chapter} 章】${mon.name}${boss ? '（妖王）' : ''} 现身！`);
  const pets = state.activePets.map(id => state.pets[id]).filter(Boolean).map(inst => {
    const tm = PET_BY_ID.get(inst.petId); const sk = tm ? D.skills[tm.activeSkill] : null;
    if (!sk) return null;
    const sp = sk.params || [];
    return { inst, tm, sk, cd: Math.max(1, sp[1] || 3), p0: sp[0] || 100, p2: sp[2] || 0, desc: sk.desc || '' };
  }).filter(Boolean);
  let win = false, rounds = 0;
  for (let round = 1; round <= 20; round++) {
    rounds = round;
    const curPAtk = pAtk * pAtkNext, curPDef = pDef * pDefNext, curEDef = eDef * eDefNext;
    pAtkNext = 1; pDefNext = 1; eDefNext = 1;
    const crit1 = Math.random() < 0.1;
    const playerAct = () => {
      let d = dmgCalc(curPAtk, curEDef); if (crit1) d *= 1.5; d = Math.round(d);
      eHp -= d;
      lines.push(`第${round}回合：你催动灵力出手${crit1 ? '（暴击）' : ''}，造成 ${fmt(d)} 伤害（${mon.name} 剩余 ${fmt(Math.max(0, eHp))}）。`);
    };
    const enemyAct = () => {
      if (eStun > 0) { eStun--; lines.push(`第${round}回合：${mon.name}被定身，无法出手。`); return; }
      let d = Math.round(dmgCalc(eAtk, curPDef));
      pHp -= d;
      lines.push(`第${round}回合：${mon.name}反扑，造成 ${fmt(d)} 伤害（你剩余 ${fmt(Math.max(0, pHp))}）。`);
    };
    if (pSpd >= eSpd) { playerAct(); if (eHp <= 0) { win = true; break; } enemyAct(); if (pHp <= 0) { win = false; break; } }
    else { enemyAct(); if (pHp <= 0) { win = false; break; } playerAct(); if (eHp <= 0) { win = true; break; } }
    // 灵兽技能
    for (const p of pets) {
      if (round % p.cd !== 0) continue;
      const isHeal = /治疗/.test(p.desc);
      const amount = Math.round(pAtk * p.p0 / 100);
      if (isHeal) {
        const real = Math.min(pHpMax - pHp, amount); pHp += real;
        lines.push(`第${round}回合：${p.tm.name}施展「${p.sk.name}」，为你恢复 ${fmt(real)} 生命。`);
      } else {
        eHp -= amount;
        lines.push(`第${round}回合：${p.tm.name}施展「${p.sk.name}」，造成 ${fmt(amount)} 伤害（${mon.name} 剩余 ${fmt(Math.max(0, eHp))}）。`);
      }
      if (/提升主角下回合/.test(p.desc) && /攻击/.test(p.desc)) { pAtkNext *= (1 + p.p2 / 100); lines.push(`　└ 你下一回合攻击提升 ${p.p2}%。`); }
      if (/提升主角下回合/.test(p.desc) && /防御/.test(p.desc)) { pDefNext *= (1 + p.p2 / 100); lines.push(`　└ 你下一回合防御提升 ${p.p2}%。`); }
      if (/降低目标下回合/.test(p.desc) && /防御/.test(p.desc)) { eDefNext *= Math.max(0.1, 1 - p.p2 / 100); lines.push(`　└ ${mon.name}下一回合防御降低 ${p.p2}%。`); }
      if (/击晕敌人/.test(p.desc)) { eStun = Math.max(eStun, Math.round(p.p2)); lines.push(`　└ ${mon.name}被击晕 ${Math.round(p.p2)} 回合！`); }
      if (eHp <= 0) { win = true; break; }
    }
    if (win) break;
  }
  if (!win && eHp <= 0) win = true;
  if (win) lines.push(`✦ 你击败了 ${mon.name}！耗时 ${rounds} 回合。`);
  else if (pHp <= 0) lines.push(`✧ 你被 ${mon.name} 击败，需提升实力后再来。`);
  else lines.push(`✧ 20 回合未能分胜负，暂退。`);
  return { win, lines, rounds, rewards: win ? stage.rewards : null, stage };
}
function doBattle() {
  const stageId = state.stage;
  const res = battleStage(stageId, false);
  lastBattle = { stageId, lines: res.lines, win: res.win };
  state.stats.battles++;
  if (res.win) {
    state.stats.wins++;
    const rewardStr = rewardLabel(res.rewards || []);
    (res.rewards || []).forEach(r => addItem(r.id, r.count));
    const r = D.realms[state.realm]; const cult = Math.max(10, Math.round(r.atk * 1.2 + r.hp * 0.05 + state.treeLv * 3));
    state.cultivation += cult;
    state.stats.maxStageCleared = Math.max(state.stats.maxStageCleared || 0, stageId);
    addLog(`【通关第 ${stageId} 关】获得 ${rewardStr || '无'}，修为+${fmt(cult)}。`, 'good');
    if (state.stage < D.stages.length) state.stage++; else addLog('你已通关全部 3700 关冒险！可继续挑战最终关。', 'sys');
    state.maxStage = Math.max(state.maxStage || 1, state.stage);
  } else {
    addLog(`【挑战第 ${stageId} 关失败】${res.lines[res.lines.length - 1]}`, 'bad');
  }
  return res;
}
function autoBattle(times) {
  let wins = 0, lost = 0;
  for (let i = 0; i < times; i++) { const r = doBattle(); if (r.win) wins++; else { lost++; break; } }
  addLog(`连战结束：胜 ${wins} 场${lost ? '，败 1 场后收手' : ''}。`, wins ? 'good' : 'bad');
}

// ---------- realm ----------
function breakthrough() {
  if (state.realm >= D.realms.length - 1) { addLog('你已抵达大道尽头（第 4500 重）。', 'sys'); return; }
  const need = cultNeed();
  if (state.cultivation < need) { addLog(`修为不足：${fmt(state.cultivation)} / ${fmt(need)}`, 'bad'); return; }
  state.cultivation -= need; state.realm++;
  const r = D.realms[state.realm];
  addLog(`☯ 渡劫成功！境界提升为【${r.name}】（第 ${state.realm + 1} 重），基础妖力大增。`, 'good');
  const desc = D.strings.realmDesc[r.bigType]; if (desc) addLog('境界感悟：' + desc, 'dim');
}

// ---------- tasks ----------
function taskProgress(t) {
  switch (t.kind) {
    case 'chop': return state.stats.chops;
    case 'stage': return state.stats.maxStageCleared || 0;
    case 'petDraw': return state.stats.petDraws;
    case 'equipWear': return state.stats.equipWear;
    case 'dismantleStones': return state.stats.dismantleStones;
    case 'treeLv': return state.treeLv;
    case 'spiritDraw': return state.stats.spiritDraws || 0;
    case 'towerFloor': return state.stats.towerCleared || 0;
  }
  return 0;
}
function taskDesc(t) { return String(t.desc || '').replace(/\{0\}/g, fmt(t.target)); }
function claimTask(id) {
  const t = TASK_LIST.find(x => x.id === id); if (!t || state.tasksClaimed[id]) return;
  if (taskProgress(t) < t.target) return;
  state.tasksClaimed[id] = 1;
  grantRewards(t.rewards);
  addLog(`领取任务奖励：${rewardLabel(t.rewards)}`, 'gain');
}

// ---------- shop ----------
function buyShop(id) {
  const s = SHOP_LIST.find(x => x.id === id); if (!s) return;
  const limit = s.buyLimit; const bought = state.shopBought[id] || 0;
  if (limit > 0 && bought >= limit) { addLog('该商品已达购买上限', 'bad'); return; }
  if (!canPay(s.price)) { addLog(`购买 ${s.name} 需要 ${costText(s.price)}`, 'bad'); return; }
  pay(s.price);
  s.reward.forEach(r => addItem(r.id, r.count));
  state.shopBought[id] = bought + 1;
  addLog(`坊市购得 ${s.name}：获得 ${rewardLabel(s.reward)}`, 'gain');
}

// ================================================================
// 拓展玩法：由新缓存子包（14 个）与静态 DB 驱动的第二批系统
// ================================================================

// ================================================================
// 统一战斗引擎：速度 → 闪避 → 连击 → 暴击 → 最终增伤/减伤 → 击晕 → 反击 → 吸血
// 属性单位与原游戏一致：暴击/连击/闪避/击晕/反击/吸血/抗性等为‰（值 ÷ 10 = 面板 %）
// 上限取自 GameConfigDB：ATTRIBUTE_CRITICAL_CAP / EVASION_CAP / STAN_CAP / CONTINUE_CAP /
// CONTINUE_DAMP / ATKBACK_CAP / SUCKBLOOD_CAP / CRITICAL_DAMAGE_BASE / DAMAGE_PROTECT_LIMIT
// ================================================================
const NAME2KEY = { '暴击': 'crit', '吸血': 'lifesteal', '连击': 'combo', '闪避': 'dodge', '反击': 'counter', '击晕': 'stun', '最终增伤': 'finalAdd', '最终减伤': 'finalReduce', '强化暴伤': 'critDmgAdd', '强化治疗': 'treatAdd', '强化灵兽': 'petAdd' };
function enemyCombatStats(name, boss, rr, mult) {
  mult = mult || 1;
  return {
    name: name || '妖兽',
    atk: rr.atk * (boss ? 1.85 : 1.08) * mult, hp: rr.hp * (boss ? 5.5 : 3.0) * mult, def: rr.def * (boss ? 1.5 : 0.85) * mult, spd: rr.spd * (boss ? 1.12 : 1.0) * mult,
    atkPct: 0, hpPct: 0, defPct: 0, spdPct: 0,
    stun: boss ? 120 : 40, crit: boss ? 100 : 30, combo: boss ? 80 : 25, dodge: boss ? 70 : 25, counter: boss ? 50 : 20, lifesteal: boss ? 30 : 10,
    rStun: 20, rCrit: 20, rCombo: 15, rDodge: 15, rCounter: 15, rLifesteal: 20,
    finalAdd: 0, finalReduce: 0, critDmgAdd: 0, critDmgReduce: 0, treatAdd: 0, treatReduce: 0, petAdd: 0, petReduce: 0, allAdd: 0, allResist: 0,
    breakArmor: 0, breakArmorReduce: 0, parry: 0, parryReduce: 0, shield: 0, shieldReduce: 0
  };
}
function getActiveSpiritSkills() {
  return state.activeSpirits.map(id => {
    const inst = state.spirits[id]; const tm = SPIRIT_BY_ID.get(id); if (!inst || !tm) return null;
    const sk = D.skills[tm.activeSkill]; if (!sk) return null;
    const sp = sk.params || [];
    return { inst, tm, sk, desc: sk.desc || '', p0: sp[0] || 0, p1: sp[1] || 0, p2: sp[2] || 0, p3: sp[3] || 0, gained: false, onHit: null, gain: null, cd: 0 };
  }).filter(Boolean);
}
function runBattle(opts) {
  opts = opts || {};
  const P = getCombatStats();
  const E = enemyCombatStats(opts.enemyName, !!opts.boss, opts.rr || D.realms[0], opts.mult || 1);
  const lines = [opts.header || `【对战】${E.name} 现身！`];
  const p = Object.assign({}, P); const e = Object.assign({}, E);
  p.hpMax = p.hp; e.hpMax = e.hp;
  const maxRounds = opts.maxRounds || 20;
  const cfgCritCap = cfgNum('ATTRIBUTE_CRITICAL_CAP', 1000), cfgEvaCap = cfgNum('ATTRIBUTE_EVASION_CAP', 800), cfgStunCap = cfgNum('ATTRIBUTE_STAN_CAP', 800);
  const cfgComboCap = cfgNum('ATTRIBUTE_CONTINUE_CAP', 1000), cfgComboDamp = cfgNum('ATTRIBUTE_CONTINUE_DAMP', 500), cfgCounterCap = cfgNum('ATTRIBUTE_ATKBACK_CAP', 800);
  const cfgSuckCap = cfgNum('ATTRIBUTE_SUCKBLOOD_CAP', 10000), cfgCritDmgBase = cfgNum('ATTRIBUTE_CRITICAL_DAMAGE_BASE', 2000);
  const pets = getActivePetSkills();
  const spirits = getActiveSpiritSkills();
  for (const sp of spirits) {
    const desc = sp.desc;
    const hitMatch = desc.match(/每次被击后增加\{0\}(暴击|吸血|连击|闪避|反击|击晕)/);
    if (hitMatch) sp.onHit = { key: NAME2KEY[hitMatch[1]] || 'crit', label: hitMatch[1], step: sp.p0, max: sp.p1 || 1, count: 0 };
    const gainMatch = desc.match(/第\{1\}回合获得\{0\}(暴击|吸血|连击|闪避|反击|击晕)/);
    if (gainMatch) sp.gain = { key: NAME2KEY[gainMatch[1]] || 'crit', label: gainMatch[1], round: sp.p1 || 1 };
    if (/间隔\{1\}回合|每隔\{1\}回合/.test(desc)) sp.cd = Math.max(1, sp.p1 || 3);
  }
  let pAtkNext = 1, pDefNext = 1, eDefNext = 1, eStun = 0, pStun = 0;
  let win = false, rounds = 0;

  function chance(v) { return clamp(v / 1000, 0, 1); }
  function critChance(atk, def) { return Math.min(chance((atk.crit || 0) - (def.rCrit || 0)), cfgCritCap / 1000); }
  function dodgeChance(def, atk) { return Math.min(chance((def.dodge || 0) - (atk.rDodge || 0)), cfgEvaCap / 1000); }
  function stunChance(atk, def) { return Math.min(chance((atk.stun || 0) - (def.rStun || 0)), cfgStunCap / 1000); }
  function comboChance(atk, def) { return Math.min(chance((atk.combo || 0) - (def.rCombo || 0)), cfgComboCap / 1000); }
  function counterChance(def, atk) { return Math.min(chance((def.counter || 0) - (atk.rCounter || 0)), cfgCounterCap / 1000); }
  function calcDamage(atkVal, defVal, atkS, defS, isCrit, isPet) {
    let d = Math.max(1, atkVal * (1 - defVal / (defVal + atkVal * 2 + 10)));
    d *= 0.9 + Math.random() * 0.2;
    if (isCrit) d *= Math.max(0.5, (cfgCritDmgBase + (atkS.critDmgAdd || 0) - (defS.critDmgReduce || 0)) / 1000);
    const fin = 1 + ((atkS.finalAdd || 0) - (defS.finalReduce || 0)) / 1000;
    d *= clamp(fin, 0.1, 5);
    if (isPet) d *= clamp(1 + ((((atkS.petAdd || 0) + (atkS.petInspire || 0)) - ((defS.petReduce || 0) + (defS.petStifle || 0))) / 1000), 0.1, 5);
    return Math.max(1, d);
  }
  function hitTarget(target, raw, attacker, isPet) {
    let dmg = Math.max(1, Math.round(raw));
    const shield = target.shield || 0;
    if (shield > 0) {
      const absorbed = Math.min(shield, dmg); target.shield = shield - absorbed; dmg -= absorbed;
      if (absorbed > 0) lines.push(`　└ 护盾吸收 ${fmt(absorbed)} 伤害（剩余护盾 ${fmt(target.shield)}）。`);
    }
    if (dmg > 0) target.hp -= dmg;
    if (!isPet && dmg > 0) {
      const ls = clamp(((attacker.lifesteal || 0) - (target.rLifesteal || 0)) / 1000, 0, cfgSuckCap / 1000);
      if (ls > 0) {
        const heal = Math.min(attacker.hpMax - attacker.hp, Math.round(dmg * ls));
        if (heal > 0) { attacker.hp += heal; lines.push(`　└ ${attacker === p ? '你' : attacker.name}吸血恢复 ${fmt(heal)} 生命。`); }
      }
    }
    return dmg;
  }
  function playerAct(round, curPAtk, curEDef, curPDef) {
    if (pStun > 0) { pStun--; lines.push(`第${round}回合：你被定身，无法出手。`); return; }
    const dodge = dodgeChance(e, p);
    if (Math.random() < dodge) { lines.push(`第${round}回合：你出手，${e.name}闪避了攻击（闪避 ${(dodge * 100).toFixed(1)}%）。`); return; }
    let hits = 1; if (Math.random() < comboChance(p, e)) hits += 1;
    let mult = 1;
    for (let h = 0; h < hits && e.hp > 0; h++) {
      if (h > 0) mult *= cfgComboDamp / 1000;
      const crit = Math.random() < critChance(p, e);
      let defVal = curEDef;
      const bk = clamp(((p.breakArmor || 0) - (e.breakArmorReduce || 0)) / 1000, 0, 0.7); if (bk > 0) defVal *= (1 - bk);
      const raw = calcDamage(curPAtk * mult, defVal, p, e, crit, false);
      hitTarget(e, raw, p, false);
      lines.push(`第${round}回合：你出手${h > 0 ? '（连击）' : ''}${crit ? '（暴击）' : ''}，造成 ${fmt(raw)} 伤害（${e.name} 剩余 ${fmt(Math.max(0, e.hp))}）。`);
      if (h === 0 && e.hp > 0 && Math.random() < stunChance(p, e)) { eStun = Math.max(eStun, 1); lines.push(`　└ ${e.name}被击晕 1 回合！`); }
      if (e.hp > 0 && h === 0 && Math.random() < counterChance(e, p)) {
        const cd = calcDamage(e.atk, curPDef, e, p, false, false); hitTarget(p, cd, e, false);
        lines.push(`　└ ${e.name}反击，造成 ${fmt(cd)} 伤害（你剩余 ${fmt(Math.max(0, p.hp))}）。`);
        if (p.hp <= 0) return;
      }
    }
  }
  function enemyAct(round, curPDef, curPAtk, curEDef) {
    if (eStun > 0) { eStun--; lines.push(`第${round}回合：${e.name}被定身，无法出手。`); return; }
    const dodge = dodgeChance(p, e);
    if (Math.random() < dodge) { lines.push(`第${round}回合：${e.name}出手，你闪避了攻击（闪避 ${(dodge * 100).toFixed(1)}%）。`); return; }
    let hits = 1; if (Math.random() < comboChance(e, p)) hits += 1;
    let mult = 1;
    for (let h = 0; h < hits && p.hp > 0; h++) {
      if (h > 0) mult *= cfgComboDamp / 1000;
      const crit = Math.random() < critChance(e, p);
      const raw = calcDamage(e.atk * mult, curPDef, e, p, crit, false);
      hitTarget(p, raw, e, false);
      lines.push(`第${round}回合：${e.name}出手${h > 0 ? '（连击）' : ''}${crit ? '（暴击）' : ''}，造成 ${fmt(raw)} 伤害（你剩余 ${fmt(Math.max(0, p.hp))}）。`);
      if (h === 0 && p.hp > 0 && Math.random() < stunChance(e, p)) { pStun = Math.max(pStun, 1); lines.push(`　└ 你被击晕 1 回合！`); }
      if (p.hp > 0 && h === 0 && Math.random() < counterChance(p, e)) {
        const cd = calcDamage(curPAtk, curEDef, p, e, false, false); hitTarget(e, cd, p, false);
        lines.push(`　└ 你反击，造成 ${fmt(cd)} 伤害（${e.name} 剩余 ${fmt(Math.max(0, e.hp))}）。`);
      }
      if (p.hp > 0) {
        for (const sp of spirits) if (sp.onHit && sp.onHit.count < sp.onHit.max) {
          sp.onHit.count++; p[sp.onHit.key] = (p[sp.onHit.key] || 0) + sp.onHit.step;
          lines.push(`　└ ${sp.tm.name}「${sp.sk.name}」触发：${sp.onHit.label}+${(sp.onHit.step / 10).toFixed(1)}%（${sp.onHit.count}/${sp.onHit.max}）。`);
        }
      }
      if (e.hp <= 0) return;
    }
  }

  for (let round = 1; round <= maxRounds; round++) {
    rounds = round;
    const curPAtk = p.atk * pAtkNext, curPDef = p.def * pDefNext, curEDef = e.def * eDefNext;
    pAtkNext = 1; pDefNext = 1; eDefNext = 1;
    if (p.spd >= e.spd) {
      playerAct(round, curPAtk, curEDef, curPDef); if (e.hp <= 0) { win = true; break; } if (p.hp <= 0) break;
      enemyAct(round, curPDef, curPAtk, curEDef); if (e.hp <= 0) { win = true; break; } if (p.hp <= 0) break;
    } else {
      enemyAct(round, curPDef, curPAtk, curEDef); if (e.hp <= 0) { win = true; break; } if (p.hp <= 0) break;
      playerAct(round, curPAtk, curEDef, curPDef); if (e.hp <= 0) { win = true; break; } if (p.hp <= 0) break;
    }
    // 灵兽主动技能
    for (const pk of pets) {
      if (round % pk.cd !== 0) continue;
      if (/治疗/.test(pk.desc)) {
        const treat = clamp(1 + ((p.treatAdd || 0) + (p.petInspire || 0) - (e.treatReduce || 0) - (e.petStifle || 0)) / 1000, 0.1, 5);
        const real = Math.min(p.hpMax - p.hp, Math.round(curPAtk * pk.p0 / 100 * treat)); p.hp += real;
        lines.push(`第${round}回合：${pk.tm.name}施展「${pk.sk.name}」，为你恢复 ${fmt(real)} 生命。`);
      } else {
        const raw = calcDamage(curPAtk * pk.p0 / 100, curEDef, p, e, false, true); hitTarget(e, raw, p, true);
        lines.push(`第${round}回合：${pk.tm.name}施展「${pk.sk.name}」，造成 ${fmt(raw)} 伤害（${e.name} 剩余 ${fmt(Math.max(0, e.hp))}）。`);
      }
      if (/提升主角下回合/.test(pk.desc) && /攻击/.test(pk.desc)) { pAtkNext *= (1 + pk.p2 / 100); lines.push(`　└ 你下一回合攻击提升 ${pk.p2}%。`); }
      if (/提升主角下回合/.test(pk.desc) && /防御/.test(pk.desc)) { pDefNext *= (1 + pk.p2 / 100); lines.push(`　└ 你下一回合防御提升 ${pk.p2}%。`); }
      if (/降低目标下回合/.test(pk.desc) && /防御/.test(pk.desc)) { eDefNext *= Math.max(0.1, 1 - pk.p2 / 100); lines.push(`　└ ${e.name}下一回合防御降低 ${pk.p2}%。`); }
      if (/击晕敌人/.test(pk.desc)) { eStun = Math.max(eStun, Math.round(pk.p2)); lines.push(`　└ ${e.name}被击晕 ${Math.round(pk.p2)} 回合！`); }
      if (e.hp <= 0) { win = true; break; }
    }
    if (win) break;
    // 精怪主动技能
    for (const sp of spirits) {
      const desc = sp.desc;
      if (sp.gain && round === sp.gain.round && !sp.gained) {
        sp.gained = true; p[sp.gain.key] = (p[sp.gain.key] || 0) + sp.p0;
        lines.push(`第${round}回合：${sp.tm.name}「${sp.sk.name}」发动，你的${sp.gain.label}+${(sp.p0 / 10).toFixed(1)}%。`);
      }
      if (sp.cd && round % sp.cd === 0) {
        if (/治疗/.test(desc)) {
          const treat = clamp(1 + ((p.treatAdd || 0) - (e.treatReduce || 0)) / 1000, 0.1, 5);
          const real = Math.min(p.hpMax - p.hp, Math.round(curPAtk * sp.p0 / 100 * treat)); p.hp += real;
          lines.push(`第${round}回合：${sp.tm.name}「${sp.sk.name}」恢复 ${fmt(real)} 生命。`);
        } else if (/造成/.test(desc)) {
          const raw = calcDamage(curPAtk * sp.p0 / 100, curEDef, p, e, false, true); hitTarget(e, raw, p, true);
          lines.push(`第${round}回合：${sp.tm.name}「${sp.sk.name}」造成 ${fmt(raw)} 伤害（${e.name} 剩余 ${fmt(Math.max(0, e.hp))}）。`);
        }
        if (/提升主角/.test(desc)) {
          if (/攻击/.test(desc)) { pAtkNext *= 1 + sp.p2 / 100; lines.push(`　└ 你下回合攻击提升 ${sp.p2}%。`); }
          if (/防御/.test(desc)) { pDefNext *= 1 + sp.p2 / 100; lines.push(`　└ 你下回合防御提升 ${sp.p2}%。`); }
          if (/闪避/.test(desc)) { p.dodge += sp.p2; }
          if (/暴击/.test(desc) && !/暴击伤害/.test(desc)) { p.crit += sp.p2; }
          if (/连击/.test(desc)) { p.combo += sp.p2; }
          if (/吸血/.test(desc)) { p.lifesteal += sp.p2; }
          if (/最终增伤/.test(desc)) { p.finalAdd += sp.p2; }
          if (/强化灵兽/.test(desc)) { p.petAdd += sp.p2; }
          if (/强化暴伤/.test(desc)) { p.critDmgAdd += sp.p2; }
          if (/强化治疗/.test(desc)) { p.treatAdd += sp.p2; }
        }
        if (/降低目标|降低敌人/.test(desc)) {
          if (/防御/.test(desc)) { eDefNext *= Math.max(0.1, 1 - sp.p2 / 100); lines.push(`　└ ${e.name}下回合防御降低 ${sp.p2}%。`); }
          else if (/攻击/.test(desc)) { e.atk *= Math.max(0.1, 1 - sp.p2 / 100); lines.push(`　└ ${e.name}攻击降低 ${sp.p2}%。`); }
        }
        if (/击晕敌人/.test(desc)) { eStun = Math.max(eStun, Math.round(sp.p2)); lines.push(`　└ ${e.name}被击晕 ${Math.round(sp.p2)} 回合！`); }
      }
      if (e.hp <= 0) { win = true; break; }
    }
    if (win) break;
  }
  if (!win && e.hp <= 0) win = true;
  if (win) lines.push(`✦ 你击败了 ${e.name}！耗时 ${rounds} 回合。`);
  else if (p.hp <= 0) lines.push(`✧ 你被 ${e.name} 击败，需提升实力后再来。`);
  else lines.push(`✧ ${maxRounds} 回合未能分胜负，暂退。`);
  return { win, lines, rounds };
}
function battleStage(stageId, collect) {
  const stage = D.stages[stageId - 1];
  if (!stage) return { win: false, lines: ['已抵达冒险尽头。'], rounds: 0, rewards: null };
  const mon = MON_BY_ID.get(stage.monsters[0]) || { name: '无名妖兽', isBoss: 0 };
  const lvlId = stage.levels[0] || stageId;
  const rr = D.realms[clamp(lvlId - 1, 0, D.realms.length - 1)];
  const boss = !!mon.isBoss || stage.monsters.length > 1;
  const res = runBattle({ header: `【第 ${stageId} 关 · ${stage.chapter} 章】${mon.name}${boss ? '（妖王）' : ''} 现身！`, enemyName: mon.name, boss, rr, mult: 1, maxRounds: 20 });
  res.rewards = res.win ? stage.rewards : null;
  return res;
}
function fightEnemy(title, monName, boss, rr) {
  return runBattle({ header: title, enemyName: monName, boss, rr, mult: 1, maxRounds: 20 });
}

function getActivePetSkills() {
  return state.activePets.map(id => state.pets[id]).filter(Boolean).map(inst => {
    const tm = PET_BY_ID.get(inst.petId); const sk = tm ? D.skills[tm.activeSkill] : null; if (!sk) return null;
    const sp = sk.params || [];
    return { inst, tm, sk, cd: Math.max(1, sp[1] || 3), p0: sp[0] || 100, p2: sp[2] || 0, desc: sk.desc || '' };
  }).filter(Boolean);
}
// 通用回合战斗：给镇妖塔 / 命途试炼 / 职业试炼 复用
function legacyFightEnemy(title, monName, boss, rr) {
  const ps = getStats();
  const pAtk = ps.atk, pDef = ps.def, pSpd = ps.spd, pHpMax = ps.hp;
  let pHp = ps.hp;
  let eHp = rr.hp * (boss ? 5.5 : 3.0), eAtk = rr.atk * (boss ? 1.85 : 1.08), eDef = rr.def * (boss ? 1.5 : 0.85), eSpd = rr.spd * (boss ? 1.12 : 1.0);
  let eStun = 0, pAtkNext = 1, pDefNext = 1, eDefNext = 1, win = false, rounds = 0;
  const lines = [title];
  const pets = getActivePetSkills();
  for (let round = 1; round <= 20; round++) {
    rounds = round;
    const curPAtk = pAtk * pAtkNext, curPDef = pDef * pDefNext, curEDef = eDef * eDefNext;
    pAtkNext = 1; pDefNext = 1; eDefNext = 1;
    const crit = Math.random() < 0.1;
    const pAct = () => { let d = Math.round(dmgCalc(curPAtk, curEDef) * (crit ? 1.5 : 1)); eHp -= d; lines.push(`第${round}回合：你出手${crit ? '（暴击）' : ''}，造成 ${fmt(d)} 伤害（${monName} 剩余 ${fmt(Math.max(0, eHp))}）。`); };
    const eAct = () => { if (eStun > 0) { eStun--; lines.push(`第${round}回合：${monName}被定身，无法出手。`); return; } const d = Math.round(dmgCalc(eAtk, curPDef)); pHp -= d; lines.push(`第${round}回合：${monName}反扑，造成 ${fmt(d)} 伤害（你剩余 ${fmt(Math.max(0, pHp))}）。`); };
    if (pSpd >= eSpd) { pAct(); if (eHp <= 0) { win = true; break; } eAct(); if (pHp <= 0) break; }
    else { eAct(); if (pHp <= 0) break; pAct(); if (eHp <= 0) { win = true; break; } }
    for (const p of pets) {
      if (round % p.cd !== 0) continue;
      const amount = Math.round(pAtk * p.p0 / 100);
      if (/治疗/.test(p.desc)) { const real = Math.min(pHpMax - pHp, amount); pHp += real; lines.push(`第${round}回合：${p.tm.name}施展「${p.sk.name}」，恢复 ${fmt(real)} 生命。`); }
      else { eHp -= amount; lines.push(`第${round}回合：${p.tm.name}施展「${p.sk.name}」，造成 ${fmt(amount)} 伤害。`); }
      if (/提升主角下回合/.test(p.desc) && /攻击/.test(p.desc)) pAtkNext *= (1 + p.p2 / 100);
      if (/提升主角下回合/.test(p.desc) && /防御/.test(p.desc)) pDefNext *= (1 + p.p2 / 100);
      if (/降低目标下回合/.test(p.desc) && /防御/.test(p.desc)) eDefNext *= Math.max(0.1, 1 - p.p2 / 100);
      if (/击晕敌人/.test(p.desc)) eStun = Math.max(eStun, Math.round(p.p2));
      if (eHp <= 0) { win = true; break; }
    }
    if (win) break;
  }
  if (!win && eHp <= 1e-6) win = true;
  if (win) lines.push(`✦ 你击败了 ${monName}！耗时 ${rounds} 回合。`);
  else lines.push(pHp <= 0 ? '✧ 战斗失败，暂退。' : '✧ 20 回合未分胜负，暂退。');
  return { win, lines, rounds };
}

function weightedIndex(weights) {
  const total = weights.reduce((a, b) => a + Math.max(0, b), 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) { r -= Math.max(0, weights[i]); if (r < 0) return i; }
  return weights.length - 1;
}
function yardLevel() {
  let lv = 1;
  for (const r of D.yard.levels) { if (state.yard.prosperity >= r.prosperity) lv = r.id; }
  return lv;
}

// 所有拓展系统的属性加成汇总（全部以百分比形式叠加到基础属性）
function getExtraMods() {
  const m = { atkPct: 0, hpPct: 0, defPct: 0, spdPct: 0 };
  const add = (a, h, d, s) => { m.atkPct += a || 0; m.hpPct += h || 0; m.defPct += d || 0; m.spdPct += s || 0; };
  // 神通
  for (const id of Object.keys(state.magics.levels || {})) {
    const tm = MAGIC_BY_ID.get(Number(id)), lv = state.magics.levels[id]; if (!tm) continue;
    const p = tm.quality * 1.2 + lv * 0.8; add(p, p, p * 0.6, 0);
  }
  // 法宝
  for (const id of Object.keys(state.treasures.owned || {})) {
    const tm = TREASURE_BY_ID.get(Number(id)); if (!tm) continue;
    const n = state.treasures.owned[id]; const p = (0.8 + tm.quality * 0.5) * (1 + (n - 1) * 0.15); add(p, p, p, 0);
  }
  // 内丹
  for (const id of Object.keys(state.neidan.owned || {})) {
    const tm = NEIDAN_BY_ID.get(Number(id)), lv = state.neidan.owned[id]; if (!tm) continue;
    const p = tm.quality * 0.8 + lv * 0.5; add(p, p, 0, 0);
  }
  // 道玉（已镶嵌）：在下方按 GemstoneDB.attrType 映射到原游戏属性枚举（21~30）
  // 天赋
  for (const id of Object.keys(state.talents.owned || {})) {
    const tm = TALENT_BY_ID.get(Number(id)), lv = state.talents.owned[id]; if (!tm) continue;
    const p = tm.quality * 0.7 + lv * 0.4; add(p, p, p, p * 0.3);
  }
  // 庭院
  const yl = yardLevel(); add(yl * 1.2, yl * 1.2, yl * 1.0, 0);
  // 命牌与命书
  for (const id of Object.keys(state.destiny.cards || {})) {
    const tm = DESTINY_CARD_BY_ID.get(Number(id)); if (!tm) continue;
    const p = tm.quality * 1.0; add(p, p, 0, 0);
  }
  { let books = 0; for (const b of D.destiny.books) { const cards = D.destiny.cards.filter(c => c.bookId === b.id); if (cards.length && cards.every(c => state.destiny.cards[c.id])) books++; } if (books) add(books * 6, books * 6, books * 6, 0); }
  // 珍宝阁异宝
  for (const id of Object.keys(state.auction.owned || {})) {
    const o = state.auction.owned[id]; const p = ((o && o.quality != null ? o.quality : 0) + 1) * 0.35; add(p, p, 0, 0);
  }
  // 神器
  for (const id of Object.keys(state.artifacts.owned || {})) {
    const n = state.artifacts.owned[id]; add(4 * n, 4 * n, 3 * n, 0);
  }
  // 星图 / 灵脉
  add((state.star.level || 0) * 0.15, (state.star.level || 0) * 0.15, (state.star.level || 0) * 0.12, 0);
  add((state.reiki.level || 0) * 1.2, (state.reiki.level || 0) * 1.2, (state.reiki.level || 0) * 1.0, 0);
  // 垂钓鱼韵
  const fishLv = Math.floor((state.fish.casts || 0) / 50); add(fishLv * 0.5, fishLv * 0.5, 0, fishLv * 0.2);
  // 门徒
  for (const p of (state.pupils.list || [])) { const pct = p.level * 0.6 + p.quality * 0.5; add(pct, pct, pct * 0.5, 0); }
  // 职业胜场
  add((state.career.wins || 0) * 0.5, (state.career.wins || 0) * 0.5, 0, 0);
  // 丹道炼制
  add((state.elixir.crafted || 0) * 0.2, (state.elixir.crafted || 0) * 0.2, 0, 0);
  // 签到/活动
  add((state.activity.signDays || 0) * 0.5, 0, 0, 0);
  // 小助手
  for (const id of Object.keys((state.assistant && state.assistant.owned) || {})) {
    const tm = ASSISTANT_CHARA_BY_ID.get(Number(id)); const n = state.assistant.owned[id]; if (!tm) continue;
    const p = (tm.quality || 1) * 1.2 * (1 + (n - 1) * 0.15); add(p, p, p, p * 0.2);
  }
  // 转世重修
  add((state.rebirth && state.rebirth.count ? state.rebirth.count : 0) * 20, (state.rebirth && state.rebirth.count ? state.rebirth.count : 0) * 20, 0, 0);
  // 妖盟：等级 + 建筑 + 首领胜场
  {
    const u = state.union;
    if (u && u.created) {
      let lv = 1; for (const r of D.union.levels) { if (r.experience > 0 && u.exp >= r.experience) lv = Math.max(lv, r.id + 1); } lv = Math.min(19, lv);
      const p = (lv - 1) * 1.5 + (u.wins || 0) * 0.2;
      add(p, p, p * 0.8, 0);
      let bl = 0; for (const k of Object.keys(u.build || {})) bl += u.build[k] || 0;
      add(bl * 0.4, bl * 0.4, bl * 0.4, 0);
    }
  }
  // 洞府：等级 + 探索次数
  {
    const c = state.cave || { level: 1, explores: 0 };
    const p = (c.level || 1) * 0.8 + (c.explores || 0) * 0.02;
    add(p, p, p * 0.8, 0);
  }

  // ===== 战斗副属性（原游戏属性单位为‰，面板显示 = 值 ÷ 10 %） =====
  const S = (k, v) => { if (v) m[k] = (m[k] || 0) + v; };
  // 神通：按类型附加 暴击/连击/击晕/闪避/最终增伤
  for (const id of Object.keys(state.magics.levels || {})) {
    const tm = MAGIC_BY_ID.get(Number(id)), lv = state.magics.levels[id]; if (!tm) continue;
    const v = tm.quality * 6 + lv * 2; const t = tm.type % 5;
    if (t === 1) S('crit', v); else if (t === 2) S('combo', v); else if (t === 3) S('stun', v); else if (t === 4) S('dodge', v); else S('finalAdd', v);
  }
  // 法宝：暴击伤害、最终增伤
  for (const id of Object.keys(state.treasures.owned || {})) {
    const tm = TREASURE_BY_ID.get(Number(id)); if (!tm) continue; const n = state.treasures.owned[id];
    S('critDmgAdd', tm.quality * 8 * (1 + (n - 1) * 0.15)); S('finalAdd', tm.quality * 3 * (1 + (n - 1) * 0.15));
  }
  // 内丹：按五行类型附加副属性
  for (const id of Object.keys(state.neidan.owned || {})) {
    const tm = NEIDAN_BY_ID.get(Number(id)), lv = state.neidan.owned[id]; if (!tm) continue;
    const v = tm.quality * 8 + lv * 3; const t = tm.type;
    if (t === 1) S('crit', v); else if (t === 2) S('combo', v); else if (t === 3) S('rCrit', v); else if (t === 4) S('lifesteal', v); else S('stun', v);
  }
  // 道玉：GemstoneDB.attrType 直接对应原游戏属性枚举 21~30
  const GEM_ATTR = { 21: 'finalAdd', 22: 'finalReduce', 23: 'critDmgAdd', 24: 'critDmgReduce', 25: 'treatAdd', 26: 'treatReduce', 27: 'petAdd', 28: 'petReduce', 29: 'allAdd', 30: 'allResist' };
  for (const type of Object.keys(state.gems.equipped || {})) {
    const tm = GEM_BY_ID.get(Number(state.gems.equipped[type])); if (!tm) continue;
    S(GEM_ATTR[tm.attrType] || 'finalAdd', tm.level * 12);
  }
  // 天赋：类型循环对应 暴击/连击/击晕/闪避/反击
  for (const id of Object.keys(state.talents.owned || {})) {
    const tm = TALENT_BY_ID.get(Number(id)), lv = state.talents.owned[id]; if (!tm) continue;
    const v = tm.quality * 5 + lv * 2; const arr = ['crit', 'combo', 'stun', 'dodge', 'counter'];
    S(arr[((tm.type || 1) - 1) % 5], v);
  }
  // 庭院：治疗强化、最终减伤
  S('treatAdd', yl * 4); S('finalReduce', yl * 3);
  // 命牌/命书：按命书卷册循环各类副属性
  for (const id of Object.keys(state.destiny.cards || {})) {
    const tm = DESTINY_CARD_BY_ID.get(Number(id)); if (!tm) continue;
    const arr = ['crit', 'combo', 'stun', 'dodge', 'counter', 'lifesteal', 'rCrit', 'rCombo', 'rDodge', 'rCounter', 'rLifesteal', 'rStun', 'finalAdd'];
    S(arr[(tm.bookId - 1) % arr.length], tm.quality * 7);
  }
  // 珍宝阁：最终增伤/减伤/暴击伤害
  for (const id of Object.keys(state.auction.owned || {})) {
    const o = state.auction.owned[id]; const q = (o && o.quality) || 0;
    S('finalAdd', (q + 1) * 8); S('finalReduce', (q + 1) * 5); S('critDmgAdd', (q + 1) * 10);
  }
  // 神器：最终增伤/减伤/暴伤
  for (const id of Object.keys(state.artifacts.owned || {})) {
    const n = state.artifacts.owned[id]; S('finalAdd', n * 12); S('finalReduce', n * 8); S('critDmgAdd', n * 10);
  }
  // 星图/灵脉：暴击/连击 与 吸血/治疗
  const starLv = state.star.level || 0; S('crit', Math.floor(starLv / 4) * 3); S('combo', Math.floor(starLv / 5) * 3);
  const reikiLv = state.reiki.level || 0; S('lifesteal', reikiLv * 12); S('treatAdd', reikiLv * 8);
  // 门徒：连击/闪避
  for (const pu of (state.pupils.list || [])) { S('combo', pu.quality * 8 + pu.level); S('dodge', pu.quality * 6); }
  // 职业：按职业类型附加 暴击/连击/击晕/反击
  const carr = ['crit', 'combo', 'stun', 'counter']; S(carr[((state.career.id || 1) - 1) % 4], (state.career.wins || 0) * 6);
  // 丹道/垂钓/助手
  S('treatAdd', (state.elixir.crafted || 0) * 3); S('crit', Math.floor((state.fish.casts || 0) / 50) * 4);
  for (const id of Object.keys((state.assistant && state.assistant.owned) || {})) {
    const tm = ASSISTANT_CHARA_BY_ID.get(Number(id)), n = state.assistant.owned[id]; if (!tm) continue;
    S(['crit', 'combo', 'stun', 'dodge', 'counter', 'lifesteal'][(tm.id || 0) % 6], (tm.quality || 1) * n * 4);
  }
  // 妖盟：抗性、最终减伤
  if (state.union && state.union.created) {
    let lv2 = 1; for (const r of D.union.levels) { if (r.experience > 0 && state.union.exp >= r.experience) lv2 = Math.max(lv2, r.id + 1); } lv2 = Math.min(19, lv2);
    S('rCrit', (lv2 - 1) * 6); S('rStun', (lv2 - 1) * 6); S('finalReduce', (state.union.wins || 0) * 8);
  }
  // 洞府：最终增伤；转世：最终减伤
  S('finalAdd', ((state.cave && state.cave.level) || 1) * 10);
  S('finalReduce', (state.rebirth && state.rebirth.count ? state.rebirth.count : 0) * 20);
  return m;
}

// ---------- 精怪（补充 UI 动作别名） ----------
function spiritById(id) { return SPIRIT_BY_ID.get(Number(id)); }

// ---------- 座驾 ----------

// ---------- 镇妖塔 ----------
function towerChallengeOnce(silent) {
  const t = TOWER_BY_FLOOR.get(state.tower.floor);
  if (!t) { if (!silent) addLog('镇妖塔已至塔顶。', 'sys'); return { win: false }; }
  const mon = MON_BY_ID.get(t.monsterId) || { name: '塔中妖物' };
  const rr = D.realms[clamp((t.level || 1) - 1, 0, D.realms.length - 1)];
  const boss = t.floor % 50 === 0;
  const res = fightEnemy(`【镇妖塔 · 第 ${t.floor} 层】${mon.name} 现身！`, mon.name, boss, rr);
  lastBattle = { stageId: 0, lines: res.lines, win: res.win };
  if (res.win) {
    grantRewards(t.reward || []);
    if (t.bigReward && t.bigReward.length) grantRewards(t.bigReward);
    state.stats.towerCleared = (state.stats.towerCleared || 0) + 1;
    state.tower.maxFloor = Math.max(state.tower.maxFloor || 0, t.floor);
    addLog(`镇妖塔第 ${t.floor} 层通关：${rewardLabel(t.reward || []) || '无'}${t.bigReward && t.bigReward.length ? ' + ' + rewardLabel(t.bigReward) : ''}。`, 'good');
    if (state.tower.floor < 1800) state.tower.floor++;
  } else if (!silent) addLog(`镇妖塔第 ${t.floor} 层挑战失败。`, 'bad');
  return res;
}
function towerChallenge() { return towerChallengeOnce(false); }
function towerAuto() {
  let w = 0;
  for (let i = 0; i < 10; i++) { const r = towerChallengeOnce(true); if (r.win) w++; else break; }
  addLog(`镇妖塔连战：胜 ${w} 层${w ? '' : '，未能取胜'}。`, w ? 'good' : 'bad');
  return w;
}

// ---------- 丹道 ----------
function elixirReady(plot) { return Date.now() - plot.plantedAt >= plot.needSec * 1000; }
function elixirPlant() {
  if (state.elixir.plots.length >= 3) { addLog('灵田已满（3/3）。', 'bad'); return; }
  const maxQ = Math.min(6, 3 + Math.floor(state.elixir.level / 2));
  const pool = D.elixir.seeds.filter(s => s.quality <= maxQ);
  const seed = pickWeighted(pool.length ? pool : D.elixir.seeds, s => 1);
  const cost = Math.floor(12 + seed.quality * 8);
  if ((state.items[C.STONE] || 0) < cost) { addLog(`播种需 灵石×${cost}`, 'bad'); return; }
  takeItem(C.STONE, cost);
  const needSec = clamp(Math.round(Math.log2((seed.growTime || 6) + 1) * 2), 3, 20);
  state.elixir.plots.push({ seedId: seed.id, plantedAt: Date.now(), needSec });
  addLog(`在灵田播下「${seed.name}」灵种（约 ${needSec} 秒成熟）。`, 'gain');
}
function elixirForce(i) {
  const p = state.elixir.plots[i]; if (!p) return;
  if (!takeItem(C.WATER, 1)) { addLog('催熟需 净瓶水×1', 'bad'); return; }
  p.plantedAt = Date.now() - p.needSec * 1000; addLog('洒下净瓶水，灵植瞬间成熟。', 'gain');
}
function elixirHarvest(i) {
  const p = state.elixir.plots[i]; if (!p) return;
  if (!elixirReady(p)) { addLog('灵植尚未成熟。', 'bad'); return; }
  const seed = ELIXIR_SEED_BY_ID.get(p.seedId); const herbId = seed ? seed.herbId : 0; const herb = ELIXIR_HERB_BY_ID.get(herbId); const n = herb ? herb.harvest : 10;
  if (herbId) state.elixir.herbs[herbId] = (state.elixir.herbs[herbId] || 0) + n;
  state.elixir.plots.splice(i, 1);
  addLog(`收获「${herb ? herb.name : '灵草'}」×${n}。`, 'good');
}
function elixirCraft(recipeId) {
  const r = ELIXIR_RECIPE_BY_ID.get(Number(recipeId)); if (!r) return;
  if (r.grade > state.elixir.level && r.grade !== 101) { addLog(`丹方「${r.name}」需丹道 ${r.grade} 重。`, 'bad'); return; }
  for (const h of r.herb) {
    const hb = ELIXIR_HERB_BY_ID.get(h.id);
    if ((state.elixir.herbs[h.id] || 0) < h.count) { addLog(`炼丹需 ${hb ? hb.name : '灵草#' + h.id}×${h.count}，灵草不足。`, 'bad'); return; }
  }
  r.herb.forEach(h => { state.elixir.herbs[h.id] -= h.count; if (state.elixir.herbs[h.id] <= 0) delete state.elixir.herbs[h.id]; });
  const rw = Math.max(10, Math.round(cultNeed() * 0.08 * (1 + r.quality * 0.2) + r.pills * 20));
  state.cultivation += rw; state.elixir.crafted = (state.elixir.crafted || 0) + 1;
  addLog(`丹炉开合，炼成「${r.name}」×${r.pills}，修为+${fmt(rw)}。`, 'good');
}
function elixirLevelUp() {
  const lv = state.elixir.level; const cost = Math.floor(150 * Math.pow(lv, 1.45));
  if (!takeItem(C.STONE, cost)) { addLog(`提升丹道需 灵石×${fmt(cost)}`, 'bad'); return; }
  state.elixir.level++; addLog(`丹道修为精进，提升至 ${state.elixir.level} 重。`, 'good');
}

// ---------- 垂钓 ----------
function fishCast(times) {
  times = times || 1; let caught = 0;
  for (let i = 0; i < times; i++) {
    if ((state.items[C.STONE] || 0) < 10) { if (!caught) addLog('垂钓需 灵石×10', 'bad'); break; }
    takeItem(C.STONE, 10);
    const q = weightedIndex([45, 28, 16, 8, 3]) + 1;
    let pool = D.fishes.filter(f => f.quality === q); if (!pool.length) pool = D.fishes;
    const f = pickWeighted(pool, x => x.weight || 100);
    state.fish.casts = (state.fish.casts || 0) + 1; const owned = state.fish.owned[f.id] || 0; state.fish.owned[f.id] = owned + 1;
    (f.reward || []).forEach(r => addItem(r.id, r.count));
    if (owned === 0) addLog(`钓起新鱼「${f.name}」（${f.quality}阶）！${rewardLabel(f.reward || [])}`, 'good');
    else addLog(`再钓一尾「${f.name}」（${f.quality}阶，累计 ${owned + 1} 尾），${rewardLabel(f.reward || [])}`, 'drop');
    caught++;
  }
  return caught;
}

// ---------- 庭院 ----------
function yardUpgrade(id) {
  const b = YARD_BUILDING_BY_ID.get(Number(id)); if (!b) return;
  const cur = state.yard.buildings[b.id] || 0;
  if (cur >= 50) { addLog(`「${b.name}」已臻极品。`, 'bad'); return; }
  const cost = [{ id: C.STONE, count: Math.floor(60 * Math.pow(cur + 1, 1.5) * (1 + (b.quality || 0) * 0.35)) }, { id: C.PEACH, count: 10 * (cur + 1) }];
  if (!pay(cost)) { addLog(`修建「${b.name}」需要 ${costText(cost)}`, 'bad'); return; }
  state.yard.buildings[b.id] = cur + 1;
  state.yard.prosperity += Math.round((100 + (b.quality || 0) * 200) * (1 + cur * 0.5));
  addLog(`庭院「${b.name}」升至 ${cur + 1} 级，洞府气运 ${fmt(state.yard.prosperity)}。`, 'good');
}

// ---------- 命途与命牌 ----------
function destinyDraw() {
  if (!takeItem(C.JADE, 100)) { addLog('参悟命牌需 仙玉×100', 'bad'); return; }
  const card = pickWeighted(D.destiny.cards, c => c.quality >= 3 ? 5 : c.quality === 2 ? 20 : 40);
  const n = (state.destiny.cards[card.id] || 0) + 1; state.destiny.cards[card.id] = n;
  if (n === 1) addLog(`参悟命牌「${card.name}」（${card.quality}阶·${card.desc}）！`, 'good');
  else addLog(`再次参悟「${card.name}」，命牌之力更进一层（${n} 重）。`, 'drop');
}
function destinyChallenge() {
  const list = D.destiny.challenges; if (!list.length) return { win: false };
  const idx = Math.min(state.destiny.stage, list.length - 1); const c = list[idx];
  const mon = MON_BY_ID.get(c.monsterId) || { name: '命途之影' };
  const rr = D.realms[clamp(c.unlockLevel, 0, D.realms.length - 1)];
  const res = fightEnemy(`【命途试炼 · ${c.name}】${mon.name} 现身！`, mon.name, idx % 10 === 9, rr);
  lastBattle = { stageId: 0, lines: res.lines, win: res.win };
  if (res.win) {
    grantRewards(c.rewards || []); const r = D.realms[state.realm]; const cult = Math.max(10, Math.round(r.atk * 1.2 + r.hp * 0.04));
    state.cultivation += cult;
    if (state.destiny.stage < list.length - 1) state.destiny.stage++; else state.destiny.stage = list.length;
    addLog(`命途试炼通关：${rewardLabel(c.rewards || []) || '无'}，修为+${fmt(cult)}。`, 'good');
  } else addLog('命途试炼失败，提升实力后再来。', 'bad');
  return res;
}

// ---------- 珍宝阁 ----------
function auctionRewardFor(q) {
  const rows = D.auction.rewards.filter(r => r.level === q + 1);
  const pool = rows.length ? rows : D.auction.rewards; if (!pool.length) return [];
  const row = pool[ri(0, pool.length - 1)]; const segs = row.segments || []; const seg = segs.length ? segs[ri(0, segs.length - 1)] : [];
  return seg.map(x => ({ id: x.id, count: x.count, name: nameOf(x.id) }));
}
function auctionDraw(times) {
  times = times || 1; let done = 0;
  for (let i = 0; i < times; i++) {
    if ((state.items[C.STONE] || 0) < 100) { if (!done) addLog('鉴宝需 灵石×100', 'bad'); break; }
    takeItem(C.STONE, 100);
    const q = weightedIndex([50, 28, 15, 7]); // 0..3
    const entries = D.auction.entries.filter(e => e.quality === q);
    const entry = entries.length ? entries[ri(0, entries.length - 1)] : { name: ['残破不堪', '略有瑕疵', '品相颇佳', '完美品相'][q] || '异宝' };
    let pool = D.auction.treasures.filter(t => t.type === clamp(q + 1, 1, 6)); if (!pool.length) pool = D.auction.treasures;
    if (!pool.length) break;
    const tr = pickWeighted(pool, t => t.weight || 100);
    const old = state.auction.owned[tr.id]; const first = !old;
    state.auction.owned[tr.id] = { quality: q, count: ((old && old.count) || 0) + 1 };
    const rw = auctionRewardFor(q); grantRewards(rw); state.auction.draws = (state.auction.draws || 0) + 1;
    addLog(`鉴宝：「${entry.name}」· 异宝#${tr.id}${first ? '（新收录）' : ''} → ${rewardLabel(rw) || '无'}`, 'drop');
    done++;
  }
  return done;
}

// ---------- 道玉 ----------
function gemDraw() {
  if (!takeItem(C.STONE, 300)) { addLog('琢玉需 灵石×300', 'bad'); return; }
  const lv = weightedIndex([45, 26, 15, 8, 4, 2]) + 1;
  const pool = D.gemstones.filter(g => g.level === lv);
  const g = (pool.length ? pool : D.gemstones)[ri(0, (pool.length ? pool : D.gemstones).length - 1)];
  state.gems.owned[g.id] = (state.gems.owned[g.id] || 0) + 1;
  addLog(`琢得道玉「${g.name}」（${g.type}类 ${g.level}阶）！`, 'good');
}
function gemEquip(id) {
  const g = GEM_BY_ID.get(Number(id)); if (!g || !state.gems.owned[g.id]) return;
  const types = Object.keys(state.gems.equipped || {});
  if (!state.gems.equipped[g.type] && types.length >= 4) { addLog('道玉最多镶嵌 4 类。', 'bad'); return; }
  state.gems.equipped[g.type] = g.id; addLog(`镶嵌道玉「${g.name}」。`, 'sys');
}
function gemMerge(id) {
  const g = GEM_BY_ID.get(Number(id)); if (!g) return;
  if ((state.gems.owned[g.id] || 0) < 2) { addLog('合成需要 2 枚同阶道玉。', 'bad'); return; }
  const next = D.gemstones.find(x => x.type === g.type && x.level === g.level + 1);
  if (!next) { addLog('已至最高阶。', 'bad'); return; }
  state.gems.owned[g.id] -= 2; if (state.gems.owned[g.id] <= 0) delete state.gems.owned[g.id];
  state.gems.owned[next.id] = (state.gems.owned[next.id] || 0) + 1;
  for (const t of Object.keys(state.gems.equipped)) if (state.gems.equipped[t] === g.id) state.gems.equipped[t] = next.id;
  addLog(`两枚「${g.name}」合成「${next.name}」！`, 'good');
}

// ---------- 天赋 ----------
function talentDraw() {
  if (!takeItem(C.STONE, 200)) { addLog('参悟天赋需 灵石×200', 'bad'); return; }
  const t = pickWeighted(D.talents, x => x.quality >= 4 ? 6 : x.quality === 3 ? 15 : x.quality === 2 ? 30 : 50);
  const cur = state.talents.owned[t.id] || 0; const max = t.levelMax || 10;
  if (cur >= max) { addLog(`${t.name} 已满重，化作修为。`, 'sys'); state.cultivation += Math.round(cultNeed() * 0.02); return; }
  state.talents.owned[t.id] = cur + 1;
  addLog(`参悟天赋「${t.name}」→ ${cur + 1} 重（${t.quality}阶）`, 'good');
}

// ---------- 神通 ----------
function magicLearn() {
  if (!takeItem(C.STONE, 400)) { addLog('参悟神通需 灵石×400', 'bad'); return; }
  const unowned = D.magics.filter(m => !state.magics.levels[m.id]);
  let m;
  if (unowned.length) m = pickWeighted(unowned, x => x.quality >= 3 ? 10 : x.quality === 2 ? 25 : 40);
  else { const ids = Object.keys(state.magics.levels); m = MAGIC_BY_ID.get(Number(ids[ri(0, ids.length - 1)])); }
  if (!m) return;
  state.magics.levels[m.id] = (state.magics.levels[m.id] || 0) + 1;
  addLog(`参悟神通「${m.name}」（${m.quality}阶），当前 ${state.magics.levels[m.id]} 重。`, 'good');
}
function magicUpgrade(id) {
  const m = MAGIC_BY_ID.get(Number(id)); const lv = state.magics.levels[id] || 0; if (!m || !lv) return;
  if (lv >= 20) { addLog('已至当前上限（20 重）。', 'sys'); return; }
  const cost = [{ id: C.STONE, count: Math.floor(250 * Math.pow(lv, 1.45) * (1 + m.quality * 0.25)) }];
  if (!pay(cost)) { addLog(`提升「${m.name}」需 ${costText(cost)}`, 'bad'); return; }
  state.magics.levels[id] = lv + 1; addLog(`神通「${m.name}」升至 ${lv + 1} 重。`, 'good');
}

// ---------- 法宝 ----------
function treasureDraw() {
  if (!takeItem(C.JADE, 100)) { addLog('寻宝需 仙玉×100', 'bad'); return; }
  const t = pickWeighted(D.magicTreasures, x => x.quality >= 4 ? 6 : x.quality === 3 ? 14 : x.quality === 2 ? 30 : 50);
  const n = (state.treasures.owned[t.id] || 0) + 1; state.treasures.owned[t.id] = n;
  if (n === 1) addLog(`寻得法宝「${t.name}」（${t.quality}阶）！${String(t.desc || '').slice(0, 40)}`, 'good');
  else addLog(`再得法宝「${t.name}」，炼化为 ${n} 星。`, 'drop');
}

// ---------- 灵兽内丹 ----------
function neidanDraw() {
  if (!takeItem(C.PET_FRUIT, 20)) { addLog('凝聚内丹需 灵兽果×20', 'bad'); return; }
  const n = pickWeighted(D.neidans, x => x.quality >= 4 ? 6 : x.quality === 3 ? 14 : x.quality === 2 ? 30 : 50);
  const cur = state.neidan.owned[n.id] || 0; state.neidan.owned[n.id] = cur + 1;
  addLog(cur ? `再凝内丹「${n.name}」，提升至 ${cur + 1} 重。` : `凝成灵兽内丹「${n.name}」（${n.quality}阶）！`, 'good');
}
function neidanUpgrade(id) {
  const n = NEIDAN_BY_ID.get(Number(id)); const lv = state.neidan.owned[id] || 0; if (!n || !lv) return;
  if (lv >= 15) { addLog('内丹已圆满。', 'sys'); return; }
  const cost = [{ id: C.STONE, count: Math.floor(200 * Math.pow(lv, 1.4) * (1 + n.quality * 0.3)) }];
  if (!pay(cost)) { addLog(`温养内丹需 ${costText(cost)}`, 'bad'); return; }
  state.neidan.owned[id] = lv + 1; addLog(`内丹「${n.name}」升至 ${lv + 1} 重。`, 'good');
}

// ---------- 门徒 ----------
function pupilRecruit() {
  if (state.pupils.list.length >= 5) { addLog('门徒已满（5/5）。', 'bad'); return; }
  if (!takeItem(C.STONE, 600)) { addLog('招收门徒需 灵石×600', 'bad'); return; }
  const job = D.pupilJobs[ri(0, D.pupilJobs.length - 1)];
  const q = weightedIndex([55, 30, 12, 3]) + 1; const quality = PUPIL_QUALITY_BY_ID.get(q) || { id: q, name: q + '品' };
  state.pupils.list.push({ uid: Date.now() + ri(0, 9999), jobId: job.id, quality: q, level: 1 });
  addLog(`招收门徒：${job.name}（${quality.name}），天资 ${q} 等。`, 'good');
}
function pupilTrain(i) {
  const p = state.pupils.list[i]; if (!p) return;
  if (p.level >= 50) { addLog('门徒已达出师之境。', 'sys'); return; }
  const cost = [{ id: C.STONE, count: Math.floor(150 * Math.pow(p.level, 1.35) * (1 + p.quality * 0.3)) }];
  if (!pay(cost)) { addLog(`培养门徒需 ${costText(cost)}`, 'bad'); return; }
  p.level++; addLog(`门徒升至 ${p.level} 级。`, 'gain');
}

// ---------- 职业 ----------
function careerSet(id) { const c = CAREER_BY_ID.get(Number(id)); if (!c) return; state.career.id = c.id; addLog(`转修「${c.name}」。`, 'sys'); }
function careerChallenge() {
  const list = D.careerBosses; if (!list.length) return { win: false };
  const idx = state.career.bossIdx % list.length; const b = list[idx];
  const rr = D.realms[clamp(1 + idx * 2, 0, D.realms.length - 1)];
  const res = fightEnemy(`【职业试炼 · ${b.name}】`, b.name, idx % 25 === 24, rr);
  lastBattle = { stageId: 0, lines: res.lines, win: res.win };
  if (res.win) {
    grantRewards(b.reward || []); state.career.wins = (state.career.wins || 0) + 1; state.career.bossIdx = idx + 1;
    addLog(`职业试炼胜利：${rewardLabel(b.reward || []) || '无'}。`, 'good');
  } else addLog('职业试炼失败。', 'bad');
  return res;
}

// ---------- 星图 / 灵脉 / 神器 ----------
function starUp() {
  const lv = state.star.level || 0; const row = D.starLevels[lv];
  if (!row) { addLog('星图已全数点亮。', 'sys'); return; }
  if (!pay(row.cost)) { addLog(`点星需 ${costText(row.cost)}`, 'bad'); return; }
  state.star.level = lv + 1; addLog(`点亮星图第 ${lv + 1} 枚星位（${row.stage} 重 · ${row.type} 象），全属性提升。`, 'good');
}
function buyStarItem() {
  if (!takeItem(C.STONE, 300)) { addLog('采曜需 灵石×300', 'bad'); return; }
  addItem(100362, 50); addLog('采得曜玉·天乾×50。', 'gain');
}
function reikiUp() {
  const lv = state.reiki.level || 0; const row = D.reikiLevels[lv];
  if (!row) { addLog('灵脉已全部激活。', 'sys'); return; }
  const cost = [{ id: C.STONE, count: Math.floor(600 * Math.pow(lv + 1, 1.7)) }];
  if (!pay(cost)) { addLog(`激活灵脉需 ${costText(cost)}`, 'bad'); return; }
  state.reiki.level = lv + 1; addLog(`激活第 ${lv + 1} 条灵脉（${row.level} 重 · 效果 ${row.effect}）。`, 'good');
}
function artifactDraw() {
  if (!takeItem(C.JADE, 300)) { addLog('寻访神器需 仙玉×300', 'bad'); return; }
  const a = D.artifacts[ri(0, D.artifacts.length - 1)];
  const n = (state.artifacts.owned[a.id] || 0) + 1; state.artifacts.owned[a.id] = n;
  addLog(n === 1 ? `获得神器「${a.name}」！` : `神器「${a.name}」升星至 ${n} 星。`, 'good');
}

// ---------- 活动 ----------
function todayStr() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
const SIGN_FUND = [[C.JADE, 200], [C.PET_FRUIT, 20], [C.PET_JADE, 10], [C.PEACH, 50], [C.WATER, 2], [C.IRON, 5], [C.JADE, 500]];
function activitySign() {
  if (state.activity.lastSign === todayStr()) { addLog('今日已签到。', 'sys'); return; }
  state.activity.lastSign = todayStr(); state.activity.signDays = (state.activity.signDays || 0) + 1;
  addItem(C.JADE, 100); addItem(C.PEACH, 20); addItem(C.PET_JADE, 5);
  addLog(`每日签到（累计第 ${state.activity.signDays} 天）：仙玉+100，仙桃+20，御灵石+5。`, 'good');
}
function activityFund() {
  const idx = state.activity.fundClaimed || 0;
  if (idx >= 7) { addLog('签到基金已全部领取。', 'sys'); return; }
  if (idx >= (state.activity.signDays || 0)) { addLog('签到天数不足，无法领取下一档基金。', 'bad'); return; }
  const pair = SIGN_FUND[idx]; addItem(pair[0], pair[1]); state.activity.fundClaimed = idx + 1;
  addLog(`领取签到基金第 ${idx + 1} 档：${nameOf(pair[0])}×${pair[1]}。`, 'gain');
}
function activityRecall() {
  if (state.activity.recall) { addLog('已绑定召回关系。', 'sys'); return; }
  state.activity.recall = true; addItem(C.JADE, 88); addItem(C.SUMMON, 1);
  addLog('召回绑定成功：仙玉+88，召唤令+1。', 'good');
}
function activityHaoDraw(times) {
  times = times || 1; let done = 0;
  for (let i = 0; i < times; i++) {
    if (!takeItem(C.JADE, 60)) { if (!done) addLog('豪运抽奖需 仙玉×60', 'bad'); break; }
    state.activity.haoDraws = (state.activity.haoDraws || 0) + 1;
    const pool = [{ id: C.PET_FRUIT, n: ri(10, 30), w: 40 }, { id: C.PET_JADE, n: ri(3, 8), w: 30 }, { id: C.STONE, n: ri(100, 400), w: 20 }, { id: C.SUMMON, n: 1, w: 8 }, { id: C.JADE, n: 200, w: 2 }];
    const p = pickWeighted(pool, x => x.w); addItem(p.id, p.n);
    addLog(`豪运抽奖：获得 ${nameOf(p.id)}×${fmt(p.n)}。`, 'drop'); done++;
  }
  return done;
}
function activityArena() {
  if (!takeItem(C.STONE, 100)) { addLog('灵兽对决需 灵石×100', 'bad'); return; }
  if (!state.activePets.length) { addLog('需至少上阵 1 只灵兽。', 'bad'); return; }
  const ps = getStats(); const opp = ps.power * (0.7 + Math.random() * 0.5);
  const win = ps.power >= opp;
  lastBattle = { stageId: 0, win, lines: [`【灵兽对决】我方妖力 ${fmt(ps.power)} 对阵敌方 ${fmt(opp)}`, win ? '✦ 我方灵兽技高一筹，夺得胜利！' : '✧ 我方灵兽惜败，回府休整。'] };
  if (win) { state.activity.arenaWins = (state.activity.arenaWins || 0) + 1; addItem(C.PET_FRUIT, 10); addItem(C.JADE, 20); addLog('灵兽对决获胜！灵兽果+10，仙玉+20。', 'good'); }
  else addLog('灵兽对决落败，收兵回府。', 'bad');
  return win;
}

// ---------- render ----------
const TABS = [
  ['tree', '仙树伐木', '修行'], ['equip', '装备', '修行'], ['combat', '战斗属性', '修行'], ['realm', '境界渡劫', '修行'], ['adv', '冒险', '修行'], ['tower', '镇妖塔', '修行'],
  ['pet', '灵兽', '灵宠'], ['ancient', '太古灵兽', '灵宠'], ['spirit', '精怪', '灵宠'], ['mount', '座驾', '灵宠'], ['neidan', '内丹', '灵宠'],
  ['destiny', '命途·命牌', '玩法'], ['elixir', '丹道', '玩法'], ['fishing', '垂钓', '玩法'], ['yard', '庭院', '玩法'], ['auction', '珍宝阁', '玩法'], ['gem', '道玉', '玩法'],
  ['union', '妖盟', '玩法'], ['cave', '洞府', '玩法'],
  ['zhongkui', '钟馗捉鬼', '玩法'], ['xiyou', '西游降妖', '玩法'], ['zombie', '轮回之地', '玩法'],
  ['magic', '神通', '养成'], ['treasure', '法宝', '养成'], ['talent', '天赋', '养成'], ['pupil', '门徒', '养成'], ['career', '职业', '养成'], ['star', '星图·灵脉', '养成'],
  ['assistant', '小助手', '福利'], ['activity', '活动', '福利'],
  ['shop', '坊市', '其他'], ['tasks', '任务', '其他'], ['codex', '图鉴', '其他'], ['save', '设置', '其他']
];

function renderStatus() {
  const r = D.realms[state.realm]; const ps = getStats();
  const need = cultNeed(); const p = pct(state.cultivation, need);
  const next = D.realms[state.realm + 1];
  const cur = [C.STONE, C.JADE, C.PEACH, C.WATER, C.PET_FRUIT, C.PET_JADE, C.IRON];
  let h = '';
  h += `<div class="stat realm"><div><div class="realm-name">${esc(r.name)} <span class="small">第 ${state.realm + 1} / ${D.realms.length} 重</span></div>
    <div class="small">下一重：${esc(next ? next.name : '大道尽头')} · ${D.strings.realmDesc[r.bigType] ? esc(D.strings.realmDesc[r.bigType]) : ''}</div></div>
    <div style="min-width:180px"><div class="small">修为 ${fmt(state.cultivation)} / ${fmt(need)} ${state.cultivation >= need ? '<b style="color:#9b2c1f">可渡劫</b>' : ''}</div><div class="bar"><i style="width:${p}%"></i></div></div></div>`;
  h += `<div class="stat"><span class="label">妖力</span><span class="val">${fmt(ps.power)}</span></div>`;
  h += `<div class="stat"><span class="label">攻击</span><span class="val">${fmt(ps.atk)}</span></div>`;
  h += `<div class="stat"><span class="label">生命</span><span class="val">${fmt(ps.hp)}</span></div>`;
  h += `<div class="stat"><span class="label">防御</span><span class="val">${fmt(ps.def)}</span></div>`;
  h += `<div class="stat"><span class="label">身法</span><span class="val">${fmt(ps.spd)}</span></div>`;
  h += `<div class="stat"><span class="label">仙树</span><span class="val">${state.treeLv} 级</span></div>`;
  h += `<div class="stat"><span class="label">冒险进度</span><span class="val">第 ${state.stage} 关</span></div>`;
  for (const id of cur) h += `<div class="stat"><span class="label">${esc(CURR[id] || nameOf(id))}</span><span class="val">${fmt(state.items[id] || 0)}</span></div>`;
  document.getElementById('statusbar').innerHTML = h;
}

function renderTabs() {
  const nav = document.getElementById('tabs');
  let lastGroup = '';
  let out = '';
  for (const [k, label, group] of TABS) {
    if (group !== lastGroup) { out += `<div class="navgroup">${group}</div>`; lastGroup = group; }
    out += `<button data-tab="${k}" class="${currentTab === k ? 'active' : ''}">${label}</button>`;
  }
  out += `<div class="hint">自动伐木：<b>${state.autoChop ? '进行中' : '已停'}</b><br>存档自动保存</div>`;
  nav.innerHTML = out;
}

function renderLog() {
  const el = document.getElementById('log');
  const arr = state.log.slice(-120);
  el.innerHTML = arr.map(l => `<div class="l ${l.c || 'sys'}">${esc(l.t)}</div>`).join('') || '<div class="l dim">道途初启，尚无纪要。</div>';
  el.scrollTop = el.scrollHeight;
}

function equipLine(inst, equipped) {
  const s = eqStats(inst); const score = equipScore(inst);
  const t = inst.tier; const qcls = 't' + (t >= 120 ? 6 : t >= 90 ? 5 : t >= 60 ? 4 : t >= 40 ? 3 : t >= 20 ? 2 : 1);
  const btns = equipped
    ? `<button class="btn" data-act="unequip" data-uid="${inst.uid}">卸下</button><button class="btn" data-act="enhance" data-uid="${inst.uid}">强化${inst.lv < 15 ? '（' + costText(enhanceCost(inst)) + '）' : '已满'}</button>`
    : `<button class="btn primary" data-act="equip" data-uid="${inst.uid}">穿戴</button><button class="btn" data-act="dismantle" data-uid="${inst.uid}">分解</button>`;
  return `<div class="card"><div class="title"><span>${esc(inst.name)} <span class="tag ${qcls}">${t}阶</span>${inst.lv ? `<span class="tag">+${inst.lv}</span>` : ''}</span><span class="small">${SLOT_NAMES[inst.type - 1]}</span></div>
    <div class="small mono">攻+${fmt(s.atk)} 血+${fmt(s.hp)} 防+${fmt(s.def)} 身法+${fmt(s.spd)} · 妖力 ${fmt(score)}</div>
    <div style="margin-top:4px">${btns}</div></div>`;
}

function renderTree() {
  const realm = D.realms[state.realm]; const cost = treeCost();
  const minT = Math.max(1, state.treeLv - 2), maxT = Math.min(160, state.treeLv + 3);
  let h = `<h2>仙树伐木</h2><div class="desc">“开局一把斧，装备全靠砍。”每斧落下，皆有可能震落一件法宝。</div>`;
  h += `<div class="grid2" style="margin-top:10px">
    <div class="card hl"><div class="title"><span>🌳 仙树</span><span>${state.treeLv} 级</span></div>
      <div class="small">每次伐木掉落装备阶数约 ${minT}~${maxT} 阶 · 累计落斧 ${fmt(state.stats.chops)} 次</div>
      <div class="small">升级消耗：仙桃×${fmt(cost)}（持有 ${fmt(state.items[C.PEACH] || 0)}）</div>
      <div style="margin-top:8px"><button class="btn primary" data-act="chop">落斧一次</button>
      <button class="btn" data-act="upgradeTree">升级仙树</button>
      <button class="btn" data-act="toggleAuto">${state.autoChop ? '停止自动伐木' : '开启自动伐木'}</button></div></div>
    <div class="card"><div class="title"><span>当前收益</span></div>
      <div class="small">每斧修为 ≈ ${fmt(Math.round(realm.atk * 0.6 + realm.hp * 0.02 + state.treeLv * 2 + 3))}，仙桃 1~${2 + Math.floor(state.treeLv / 25)}，灵石 ${2 + Math.floor(state.treeLv / 5)}~${4 + Math.floor(state.treeLv / 5)}，装备掉率 55%。</div>
      <div class="small">修为 ${fmt(state.cultivation)} / ${fmt(cultNeed())} ${state.cultivation >= cultNeed() ? '——可前往「境界渡劫」突破。' : ''}</div>
      <div class="bar"><i style="width:${pct(state.cultivation, cultNeed())}%"></i></div></div></div>`;
  h += `<h3>已穿戴</h3><div class="grid3">`;
  let equippedCount = 0;
  for (let type = 1; type <= 12; type++) {
    const uid = state.equipped[type]; const inst = uid ? state.equipments.find(e => e.uid === uid) : null;
    if (inst) { equippedCount++; h += equipLine(inst, true); }
    else h += `<div class="card"><div class="title"><span class="small">${SLOT_NAMES[type - 1]}</span><span class="tag">空</span></div><div class="small">尚未穿戴</div></div>`;
  }
  h += `</div>`;
  const bag = state.equipments.filter(e => !Object.values(state.equipped).includes(e.uid));
  h += `<h3>行囊（${bag.length} / 70）</h3>`;
  if (!bag.length) h += `<div class="small">行囊空空。继续落斧吧。</div>`;
  else h += `<div class="grid3">` + bag.slice().sort((a, b) => equipScore(b) - equipScore(a)).slice(0, 36).map(i => equipLine(i, false)).join('') + `</div>`;
  return h;
}

function renderEquip() {
  let h = `<h2>装备</h2><div class="desc">十二部位：${SLOT_NAMES.join('、')}。更强装备会自动替换并分解旧装备；也可在行囊中手动分解、强化。</div>`;
  h += `<div class="grid3" style="margin-top:10px">`;
  for (let type = 1; type <= 12; type++) {
    const uid = state.equipped[type]; const inst = uid ? state.equipments.find(e => e.uid === uid) : null;
    if (inst) h += equipLine(inst, true);
    else h += `<div class="card"><div class="title"><span class="small">${SLOT_NAMES[type - 1]}</span><span class="tag">空</span></div></div>`;
  }
  h += `</div>`;
  const bag = state.equipments.filter(e => !Object.values(state.equipped).includes(e.uid)).sort((a, b) => equipScore(b) - equipScore(a));
  h += `<h3>行囊（${bag.length} / 70）</h3>`;
  if (!bag.length) h += `<div class="small">行囊空空。</div>`; else h += `<div class="grid3">${bag.slice(0, 60).map(i => equipLine(i, false)).join('')}</div>`;
  return h;
}

function renderPet() {
  const owned = Object.values(state.pets).sort((a, b) => (PET_BY_ID.get(b.petId).quality * 1e4 + (b.star || 0)) - (PET_BY_ID.get(a.petId).quality * 1e4 + (a.star || 0)));
  let h = `<h2>灵兽</h2><div class="desc">以御灵石召唤灵兽，重复灵兽可吞噬升星；最多 3 只上阵，上阵灵兽提供属性并在战斗中按回合释放主动技能。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="summonPet">召唤灵兽（御灵石×30，持有 ${fmt(state.items[C.PET_JADE] || 0)}）</button>
    <span class="small">灵兽果：${fmt(state.items[C.PET_FRUIT] || 0)} · 上阵 ${state.activePets.length}/3</span></div>`;
  h += `<h3>上阵灵兽</h3><div class="grid2">`;
  if (!state.activePets.length) h += `<div class="small">尚无上阵灵兽。</div>`;
  for (const id of state.activePets) {
    const inst = state.pets[id]; const tm = PET_BY_ID.get(id); if (!inst || !tm) continue;
    const sk = D.skills[tm.activeSkill]; const s = petStats(inst);
    const cost = petLevelCost(tm, inst.level);
    h += `<div class="card hl"><div class="title"><span>${esc(tm.name)} <span class="tag t${Math.min(5, tm.quality)}">${tm.quality}阶</span><span class="tag">${inst.star}星</span></span><span class="small">Lv.${inst.level}/${tm.levelLimit}</span></div>
      <div class="small">${esc(tm.desc)}</div>
      <div class="small" style="color:#7a3b1d">主动技能·${esc(sk ? sk.name : '—')}：${esc(skillText(sk))}</div>
      <div class="small mono">攻+${fmt(s.atk)} 血+${fmt(s.hp)} 防+${fmt(s.def)} 身法+${fmt(s.spd)}</div>
      <div style="margin-top:4px"><button class="btn" data-act="levelPet" data-id="${id}">升级（灵兽果×${cost}）</button><button class="btn" data-act="togglePet" data-id="${id}">下阵</button></div></div>`;
  }
  h += `</div><h3>已收集灵兽（${owned.length} / ${D.pets.length}）</h3>`;
  if (!owned.length) h += `<div class="small">尚未召唤灵兽。</div>`;
  else h += `<div class="grid2">` + owned.map(inst => {
    const tm = PET_BY_ID.get(inst.petId); const sk = D.skills[tm.activeSkill]; const s = petStats(inst); const active = state.activePets.includes(inst.petId);
    return `<div class="card"><div class="title"><span>${esc(tm.name)} <span class="tag t${Math.min(5, tm.quality)}">${tm.quality}阶</span><span class="tag">${inst.star}星</span></span><span class="small">Lv.${inst.level}</span></div>
      <div class="small">${esc(tm.desc)}</div><div class="small" style="color:#7a3b1d">${esc(sk ? sk.name + '：' + skillText(sk) : '')}</div>
      <div class="small mono">攻+${fmt(s.atk)} 血+${fmt(s.hp)} 防+${fmt(s.def)}</div>
      <div style="margin-top:4px"><button class="btn" data-act="levelPet" data-id="${inst.petId}">升级（灵兽果×${petLevelCost(tm, inst.level)}）</button>
      <button class="btn ${active ? '' : 'primary'}" data-act="togglePet" data-id="${inst.petId}">${active ? '下阵' : '上阵'}</button></div></div>`;
  }).join('') + `</div>`;
  return h;
}

function renderAdventure() {
  const stage = D.stages[Math.min(state.stage, D.stages.length) - 1];
  let h = `<h2>冒险</h2><div class="desc">共 3700 关、59 章。逐关挑战妖兽，获取仙桃、净瓶水、挑战状等奖励。战斗最多 20 回合，上阵灵兽会按回合释放技能。</div>`;
  if (stage) {
    const mon = MON_BY_ID.get(stage.monsters[0]) || { name: '妖兽', isBoss: 0 };
    h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>第 ${stage.id} 关 · 第 ${stage.chapter} 章</span><span class="small">${mon.isBoss || stage.monsters.length > 1 ? '妖王' : '小妖'}</span></div>
      <div>镇关者：<b>${esc(mon.name)}</b>（${stage.levels.map(l => '妖阶 ' + l).join('、')}）</div>
      <div class="small">通关奖励：${esc(rewardLabel(stage.rewards))}</div>
      <div style="margin-top:6px"><button class="btn primary" data-act="battle">挑战本关</button><button class="btn" data-act="battle10">连战 10 次</button></div></div>
      <div class="card"><div class="title"><span>你的状态</span></div><div class="small">通关进度：第 ${state.stage} 关（已通关最高：${state.stats.maxStageCleared || 0} 关）</div>
      <div class="small">当前妖力：${fmt(getStats().power)} · 已挑战 ${fmt(state.stats.battles)} 次 · 胜 ${fmt(state.stats.wins)} 次</div>
      <div class="small">上阵灵兽：${state.activePets.map(id => PET_BY_ID.get(id) ? PET_BY_ID.get(id).name : '').filter(Boolean).join('、') || '无'}</div></div></div>`;
  } else h += `<div class="small">（暂无关卡数据）</div>`;
  if (lastBattle) h += `<h3>最近一战（第 ${lastBattle.stageId} 关）</h3><div class="battlebox">${esc(lastBattle.lines.join('\n'))}</div>`;
  return h;
}

function renderRealm() {
  const r = D.realms[state.realm]; const need = cultNeed(); const next = D.realms[state.realm + 1];
  let h = `<h2>境界渡劫</h2><div class="desc">积累修为，渡劫突破。每突破一重，基础攻击、生命、防御、身法都会跃升。</div>`;
  h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>当前境界</span><span>${esc(r.name)}</span></div>
    <div class="small">${esc(D.strings.realmDesc[r.bigType] || '')}</div>
    <dl class="kv"><dt>境界重数</dt><dd>${state.realm + 1} / ${D.realms.length}</dd><dt>修为</dt><dd>${fmt(state.cultivation)} / ${fmt(need)}</dd>
    <dt>攻击</dt><dd>${fmt(r.atk)}</dd><dt>生命</dt><dd>${fmt(r.hp)}</dd><dt>防御</dt><dd>${fmt(r.def)}</dd><dt>身法</dt><dd>${fmt(r.spd)}</dd></dl>
    <button class="btn primary" data-act="breakthrough">${state.cultivation >= need ? '渡劫突破' : '修为不足（伐木/冒险获取）'}</button></div>
    <div class="card"><div class="title"><span>下一境界</span><span>${esc(next ? next.name : '—')}</span></div>
    ${next ? `<dl class="kv"><dt>攻击</dt><dd>${fmt(next.atk)}</dd><dt>生命</dt><dd>${fmt(next.hp)}</dd><dt>防御</dt><dd>${fmt(next.def)}</dd><dt>身法</dt><dd>${fmt(next.spd)}</dd></dl>` : '<div class="small">已至大道尽头。</div>'}
    <div class="small">提示：伐木与闯关都会增长修为。</div></div></div>`;
  h += `<h3>前方境界</h3><div class="grid3">`;
  for (let i = state.realm + 1; i <= Math.min(D.realms.length - 1, state.realm + 12); i++) {
    const x = D.realms[i];
    h += `<div class="card"><div class="title"><span>${esc(x.name)}</span><span class="small">第 ${i + 1} 重</span></div><div class="small mono">攻 ${fmt(x.atk)} · 血 ${fmt(x.hp)} · 防 ${fmt(x.def)}</div></div>`;
  }
  h += `</div>`;
  return h;
}

function renderShop() {
  let h = `<h2>坊市</h2><div class="desc">以仙玉、灵石等货币兑换修行资源（取自原游戏 GameShopDB 中可用货币结算的商品）。</div>`;
  h += `<div class="grid2" style="margin-top:10px">`;
  for (const s of SHOP_LIST) {
    const bought = state.shopBought[s.id] || 0; const sold = s.buyLimit > 0 && bought >= s.buyLimit;
    const afford = canPay(s.price);
    h += `<div class="card"><div class="title"><span>${esc(s.name)}</span><span class="small">${s.buyLimit > 0 ? '限购 ' + bought + '/' + s.buyLimit : '不限购'}</span></div>
      <div class="small">获得：${esc(rewardLabel(s.reward))}</div>
      <div class="small mono">价格：${esc(costText(s.price))}</div>
      <div style="margin-top:4px"><button class="btn ${afford && !sold ? 'primary' : ''}" data-act="buyShop" data-id="${s.id}" ${sold ? 'disabled' : ''}>${sold ? '已售罄' : '购买'}</button></div></div>`;
  }
  h += `</div>`;
  return h;
}

function renderTasks() {
  const claimable = [], doing = [];
  for (const t of TASK_LIST) {
    if (state.tasksClaimed[t.id]) continue;
    const p = taskProgress(t);
    if (p >= t.target) claimable.push(t); else doing.push(Object.assign({ p }, t));
  }
  doing.sort((a, b) => (a.target - b.target) || (a.id - b.id));
  let h = `<h2>任务</h2><div class="desc">取自原游戏 GameTaskDB 的成长任务（锤炼、通关、穿戴、分解、仙树、灵兽）。完成即可领取奖励。</div>`;
  h += `<h3>可领取（${claimable.length}）</h3>`;
  if (!claimable.length) h += `<div class="small">暂无可领取的任务奖励。</div>`;
  else h += `<div class="grid2">` + claimable.slice(0, 60).map(t => `<div class="card hl"><div class="title"><span>${esc(taskDesc(t))}</span><span class="small">#${t.id}</span></div>
    <div class="small">奖励：${esc(rewardLabel(t.rewards))}</div><div style="margin-top:4px"><button class="btn primary" data-act="claimTask" data-id="${t.id}">领取</button></div></div>`).join('') + `</div>`;
  h += `<h3>进行中（显示前 80 项，共 ${doing.length} 项）</h3>`;
  if (!doing.length) h += `<div class="small">所有可追踪任务均已完成。</div>`;
  else h += `<div class="grid2">` + doing.slice(0, 80).map(t => `<div class="card"><div class="title"><span>${esc(taskDesc(t))}</span><span class="small">#${t.id}</span></div>
    <div class="small">进度 ${fmt(t.p)} / ${fmt(t.target)} · 奖励：${esc(rewardLabel(t.rewards))}</div><div class="bar"><i style="width:${pct(t.p, t.target)}%"></i></div></div>`).join('') + `</div>`;
  return h;
}

function renderCodex() {
  let h = `<h2>图鉴</h2><div class="desc">全部数据来自原包：${D.realms.length} 重境界 · ${D.equipTemplates.length} 件装备模板 · ${D.pets.length} 只灵兽 · ${D.stages.length} 关冒险 · ${D.systems.length} 个系统。</div>`;
  h += `<h3>系统一览（SystemInfoDB）</h3><div class="small" style="max-height:120px;overflow:auto;border:1px solid #c9b892;border-radius:5px;padding:6px;background:rgba(255,252,244,.6)">` +
    D.systems.map(s => `<span class="tag" style="margin:2px">${esc(s.name)}</span>`).join('') + `</div>`;
  h += `<h3>灵兽图鉴（${Object.keys(state.pets).length} / ${D.pets.length}）</h3><div class="grid3">` +
    D.pets.map(p => { const own = state.pets[p.id]; const sk = D.skills[p.activeSkill];
      return `<div class="card" style="${own ? '' : 'opacity:.55'}"><div class="title"><span>${esc(p.name)} <span class="tag t${Math.min(5, p.quality)}">${p.quality}阶</span></span><span class="small">${own ? '已收集' : '未获得'}</span></div><div class="small">${esc(p.desc)}</div><div class="small">${esc(sk ? sk.name + '：' + skillText(sk) : '')}</div></div>`;
    }).join('') + `</div>`;
  h += `<h3>装备模板（每部位 160 阶，共 ${D.equipTemplates.length} 件）</h3><div class="small" style="max-height:180px;overflow:auto;border:1px solid #c9b892;border-radius:5px;padding:6px;background:rgba(255,252,244,.6)">` +
    SLOT_NAMES.map((n, i) => `<div><b>${n}：</b>` + D.equipTemplates.filter(e => e.type === i + 1).slice(0, 20).map(e => esc(e.name)).join('、') + ' …</div>').join('') + `</div>`;
  h += `<h3>境界表（前 30 重）</h3><div class="small" style="max-height:150px;overflow:auto;border:1px solid #c9b892;border-radius:5px;padding:6px;background:rgba(255,252,244,.6)">` +
    D.realms.slice(0, 30).map((r, i) => `第${i + 1}重 ${esc(r.name)}（攻${fmt(r.atk)} 血${fmt(r.hp)} 防${fmt(r.def)} 身法${fmt(r.spd)}）`).join('<br>') + `</div>`;
  return h;
}

let importText = '';
function renderSave() {
  let h = `<h2>设置与存档</h2><div class="desc">存档保存在浏览器 localStorage（键：${SAVE_KEY}）。可导出备份或导入他人存档。</div>`;
  h += `<div class="card" style="margin-top:10px"><div class="title"><span>当前存档</span></div>
    <div class="small">创建：${new Date(state.createdAt).toLocaleString()} · 更新：${new Date(state.updatedAt).toLocaleString()}</div>
    <div class="small">累计伐木 ${fmt(state.stats.chops)} 次 · 挑战 ${fmt(state.stats.battles)} 次 · 胜 ${fmt(state.stats.wins)} 次 · 召唤灵兽 ${fmt(state.stats.petDraws)} 次</div>
    <div style="margin-top:6px"><button class="btn" data-act="saveNow">立即保存</button><button class="btn" data-act="exportSave">导出存档文本</button><button class="btn" data-act="reset" style="border-color:#9b2c1f;color:#9b2c1f">重置游戏</button></div>
    <textarea id="savebox" style="margin-top:6px" placeholder="点击「导出存档文本」生成备份；粘贴存档文本后点击「导入存档」">${esc(importText)}</textarea>
    <button class="btn" data-act="importSave">导入存档</button></div>`;
  h += `<div class="card" style="margin-top:8px"><div class="title"><span>玩法说明</span></div><ul class="plain small">
    <li>仙树伐木：主要产出装备、灵石、仙桃与修为；仙树等级越高，掉落装备阶数越高。</li>
    <li>装备：12 个部位，替换时自动分解旧装备；可消耗昆仑铁与灵石强化（上限 +15）。</li>
    <li>灵兽：御灵石召唤，重复获得可升星，最多 3 只上阵；战斗每隔 N 回合释放主动技能。</li>
    <li>冒险：3700 关，逐关挑战，失败无损；奖励与关卡数据来自原包 GameStageDB。</li>
    <li>渡劫：修为达到要求即可突破境界，共 4500 重；境界越高基础属性越强。</li>
    <li>坊市：用仙玉/灵石等货币购买仙桃、灵兽果、御灵石等物资。</li>
    <li>任务：采用原包 GameTaskDB 中可实现的成长任务（锤炼/通关/穿戴/分解/仙树/灵兽）。</li></ul></div>`;
  return h;
}

// ===== 第四批：太古灵兽 / 小助手 / 三界试炼 / 转世 / 福蛙 / 联动 / 命牌雀戏 =====
function ancientAwaken(petId) {
  petId = Number(petId);
  const tm = PET_BY_ID.get(petId); if (!tm || !ANCIENT_PET_SET.has(petId)) return;
  const cost = [{ id: C.JADE, count: 300 }, { id: C.PET_JADE, count: 60 }];
  if (!canPay(cost)) { addLog(`太古转生「${tm.name}」需 ${costText(cost)}`, 'bad'); return; }
  pay(cost);
  const old = state.pets[petId];
  if (old) { old.star = Math.min(tm.starLimit || 40, (old.star || 0) + 1); addLog(`太古灵兽「${tm.name}」再次觉醒，升至 ${old.star} 星！`, 'good'); }
  else {
    state.pets[petId] = { petId, level: 1, star: 0 };
    addLog(`太古转生成功！获得太古灵兽「${tm.name}」（5阶）！`, 'good');
    if (state.activePets.length < 3) { state.activePets.push(petId); addLog(`${tm.name} 自动上阵。`, 'sys'); }
  }
}

function assistantDraw() {
  if (!takeItem(C.JADE, 88)) { addLog('招募小助手需 仙玉×88', 'bad'); return; }
  const list = D.assistantCharas; if (!list || !list.length) return;
  const a = pickWeighted(list, x => x.quality >= 5 ? 10 : x.quality === 4 ? 25 : 40);
  const n = (state.assistant.owned[a.id] || 0) + 1; state.assistant.owned[a.id] = n;
  if (n === 1) addLog(`小助手「${a.name}」（${a.quality}阶）加入洞府！`, 'good');
  else addLog(`小助手「${a.name}」进阶，当前 ${n} 阶。`, 'drop');
}
function assistantClaimTasks() {
  let n = 0;
  for (const t of TASK_LIST) { if (!state.tasksClaimed[t.id] && taskProgress(t) >= t.target) { state.tasksClaimed[t.id] = 1; grantRewards(t.rewards); n++; } }
  addLog(n ? `小助手替你领取了 ${n} 项任务奖励。` : '暂无可领取的任务。', n ? 'good' : 'sys');
  return n;
}
function assistantBreakthrough() {
  let n = 0;
  while (state.realm < D.realms.length - 1 && state.cultivation >= cultNeed()) { state.cultivation -= cultNeed(); state.realm++; n++; }
  addLog(n ? `小助手助你连续渡劫 ${n} 重，当前境界【${D.realms[state.realm].name}】。` : '修为不足，无法渡劫。', n ? 'good' : 'sys');
  return n;
}
function assistantUpgradeTree() {
  let n = 0;
  while (state.treeLv < 160 && (state.items[C.PEACH] || 0) >= treeCost()) { takeItem(C.PEACH, treeCost()); state.treeLv++; n++; }
  if (state.treeLv > state.stats.treeLvMax) state.stats.treeLvMax = state.treeLv;
  addLog(n ? `小助手将仙树连升 ${n} 级，当前 ${state.treeLv} 级。` : '仙桃不足，无法升级仙树。', n ? 'good' : 'sys');
  return n;
}

function modeLabel(mode) { return mode === 'zhongkui' ? '钟馗捉鬼' : mode === 'xiyou' ? '西游降妖' : '轮回之地'; }
function modeStageInfo(mode) {
  const ms = state.modes[mode]; const dm = D.modes[mode];
  if (mode === 'zhongkui') {
    const list = dm.monsters; if (!list.length) return null;
    const i = ms.stage % list.length; const m = list[i];
    return { i, total: list.length, entry: m, name: '鬼物#' + m.id + ' · ' + m.type + '型' };
  }
  if (mode === 'xiyou') {
    const list = dm.stages; if (!list.length) return null;
    const i = ms.stage % list.length; const s = list[i];
    return { i, total: list.length, entry: s, name: `第 ${s.chapter} 章 · ${s.stage}-${s.wave} 波`, rewards: s.reward };
  }
  const list = dm.stages; if (!list.length) return null;
  const i = ms.stage % list.length; const s = list[i];
  return { i, total: list.length, entry: s, name: s.name, rewards: [] };
}
function modeSetRole(mode, roleId) {
  if (!D.modes[mode]) return;
  const r = D.modes[mode].roles.find(x => x.id === Number(roleId)); if (!r) return;
  state.modes[mode].role = r.id; addLog(`${modeLabel(mode)}：更换为「${r.name}」。`, 'sys');
}
function modeChallenge(mode) {
  const ms = state.modes[mode]; const info = modeStageInfo(mode); if (!info || !info.entry) return { win: false };
  const base = D.realms[state.realm];
  const tier = 1 + (info.i % 100) * 0.02 + Math.min(2, Math.floor(ms.stage / Math.max(1, info.total)) * 0.5);
  const boss = (info.i + 1) % 10 === 0;
  const rr = { atk: base.atk * (boss ? 1.6 : 1.0) * tier, hp: base.hp * (boss ? 4 : 2.6) * tier, def: base.def * tier, spd: base.spd * (boss ? 1.05 : 0.98) };
  const res = fightEnemy(`【${modeLabel(mode)} · 第 ${ms.stage + 1} 试炼】${info.name}`, info.name, boss, rr);
  lastBattle = { stageId: 0, lines: res.lines, win: res.win };
  if (res.win) {
    const tierN = Math.min(100, 1 + Math.floor(info.i / 10)); const bossBonus = boss ? 15 : 0;
    addItem(C.JADE, 5 + tierN + bossBonus); addItem(C.STONE, 100 * tierN); addItem(C.PET_FRUIT, 3 + tierN);
    if (info.rewards && info.rewards.length) grantRewards(info.rewards);
    if (mode === 'zombie') { const zs = Number(info.entry.money) || 0; if (zs > 0) addItem(C.JADE, Math.min(500, zs)); }
    const cult = Math.max(10, Math.round(base.atk * 1.2 + base.hp * 0.04)); state.cultivation += cult;
    ms.stage++; ms.wins = (ms.wins || 0) + 1;
    addLog(`${modeLabel(mode)}第 ${ms.stage} 试炼通关：仙玉+${5 + tierN + bossBonus}，灵石+${100 * tierN}，灵兽果+${3 + tierN}${info.rewards && info.rewards.length ? '，' + rewardLabel(info.rewards) : ''}，修为+${fmt(cult)}。`, 'good');
  } else addLog(`${modeLabel(mode)}试炼失败，提升实力或更换角色后再来。`, 'bad');
  return res;
}
function rebirth() {
  if (state.realm < 100) { addLog(`转世重修需境界达到第 101 重（当前第 ${state.realm + 1} 重）。`, 'bad'); return; }
  state.rebirth.count = (state.rebirth.count || 0) + 1;
  state.realm = 0; state.cultivation = 0; state.treeLv = 1; state.stage = 1; state.maxStage = 1; state.stats.maxStageCleared = 0;
  addLog(`☯ 转世重修完成（第 ${state.rebirth.count} 世）！境界与仙树重归起点，永久获得全属性 +20% 的轮回之力。`, 'good');
}
function frogBless() {
  if (!takeItem(C.JADE, 88)) { addLog('福蛙赐福需 供奉仙玉×88', 'bad'); return; }
  state.activity.frogCount = (state.activity.frogCount || 0) + 1;
  const pool = [{ id: C.PET_JADE, n: ri(5, 15), w: 30 }, { id: C.PET_FRUIT, n: ri(20, 60), w: 25 }, { id: C.WATER, n: ri(1, 3), w: 20 }, { id: C.STONE, n: ri(300, 900), w: 15 }, { id: C.SUMMON, n: 1, w: 8 }, { id: C.JADE, n: ri(88, 288), w: 2 }];
  const p = pickWeighted(pool, x => x.w); addItem(p.id, p.n);
  addLog(`福蛙赐福（第 ${state.activity.frogCount} 次）：呱仙赐下 ${nameOf(p.id)}×${fmt(p.n)}。`, 'drop');
}
function linkageInvite() {
  if (state.activity.linkage) { addLog('联动邀请奖励已领取。', 'sys'); return; }
  state.activity.linkage = true; addItem(C.JADE, 188); addItem(C.PEACH, 100); addItem(C.SUMMON, 2);
  addLog('接受联动仙友邀请：仙玉+188，仙桃+100，召唤令+2。', 'good');
}
function mahjongPlay() {
  if (!takeItem(C.STONE, 50)) { addLog('命牌雀戏需 灵石×50', 'bad'); return; }
  const cards = []; for (let i = 0; i < 3; i++) cards.push(D.destiny.cards[ri(0, D.destiny.cards.length - 1)]);
  const byBook = {}; cards.forEach(c => { byBook[c.bookId] = (byBook[c.bookId] || 0) + 1; });
  const maxCount = Math.max(...Object.values(byBook));
  let rewardTxt = ''; state.destiny.mahjong = (state.destiny.mahjong || 0) + 1;
  if (maxCount === 3) { addItem(C.JADE, 200); rewardTxt = '三家同卷·大满贯：仙玉+200！'; }
  else if (maxCount === 2) { addItem(C.JADE, 60); addItem(C.STONE, 80); rewardTxt = '二牌同卷·小成：仙玉+60，灵石+80。'; }
  else { addItem(C.STONE, 30); rewardTxt = '三牌各异·安慰：灵石+30。'; }
  const names = cards.map(c => `「${c.name}」`).join('、');
  state.destiny.lastMahjong = `${names} → ${rewardTxt}`;
  addLog(`命牌雀戏：${names} → ${rewardTxt}`, 'drop');
}

// ===== 第五批：妖盟 / 洞府福地 =====
function unionLevel() {
  let lv = 1;
  for (const r of D.union.levels) { if (r.experience > 0 && state.union.exp >= r.experience) lv = Math.max(lv, r.id + 1); }
  return Math.min(19, lv);
}
function unionBuildingGroups() {
  const groups = {};
  for (const b of D.union.buildings) {
    if (!groups[b.buildId]) groups[b.buildId] = { buildId: b.buildId, name: b.name, desc: b.desc, rows: [] };
    groups[b.buildId].rows.push(b);
  }
  return Object.keys(groups).map(k => { groups[k].rows.sort((a, b) => a.level - b.level); return groups[k]; }).sort((a, b) => a.buildId - b.buildId);
}
function unionCreate() {
  if (state.union.created) { addLog('已创建妖盟。', 'sys'); return; }
  if (!takeItem(C.JADE, 300)) { addLog('创建妖盟需 仙玉×300', 'bad'); return; }
  state.union.created = true; state.union.exp = 800; state.union.contrib = 50;
  addLog('创立「寻道妖盟」，广招道友，共谋长生！', 'good');
}
function unionDonate() {
  if (!state.union.created) { addLog('请先创建妖盟。', 'bad'); return; }
  const day = todayStr();
  if (state.union.lastDonateDay !== day) { state.union.lastDonateDay = day; state.union.donateCount = 0; }
  if (state.union.donateCount >= 10) { addLog('今日捐献已达上限（10/10）。', 'bad'); return; }
  if (!takeItem(C.STONE, 1000)) { addLog('捐献需 灵石×1000', 'bad'); return; }
  state.union.donateCount++; state.union.exp += 800; state.union.contrib += 100;
  state.cultivation += Math.round(cultNeed() * 0.02);
  addLog(`妖盟捐献：盟经验+800，贡献+100（今日 ${state.union.donateCount}/10），妖盟等级 ${unionLevel()}。`, 'good');
}
function unionBuildUp(buildId) {
  buildId = Number(buildId);
  if (!state.union.created) { addLog('请先创建妖盟。', 'bad'); return; }
  const cur = state.union.build[buildId] || 0;
  const group = unionBuildingGroups().find(g => g.buildId === buildId); if (!group) return;
  const next = group.rows.find(b => b.level === cur + 1);
  if (!next) { addLog(`「${group.name}」已达当前上限。`, 'sys'); return; }
  if (state.union.exp < next.upNeed) { addLog(`升级「${next.name}」需 妖盟经验 ${fmt(next.upNeed)}。`, 'bad'); return; }
  const ccost = 100 * next.level;
  if (state.union.contrib < ccost) { addLog(`升级「${next.name}」需 妖盟贡献 ${ccost}。`, 'bad'); return; }
  state.union.exp -= next.upNeed; state.union.contrib -= ccost; state.union.build[buildId] = next.level;
  addLog(`妖盟建筑「${next.name}」升至 ${next.level} 级，全盟成员属性提升。`, 'good');
}
function unionTreasure() {
  if (!state.union.created) { addLog('请先创建妖盟。', 'bad'); return; }
  if (state.union.contrib < 50) { addLog('开启妖盟宝库需 贡献×50。', 'bad'); return; }
  state.union.contrib -= 50;
  const rows = D.union.treasures; const row = rows[Math.min(rows.length - 1, Math.max(0, (state.union.treasureLv || 1) - 1))];
  const tokens = row.tokens && row.tokens.length ? row.tokens : [{ id: C.STONE, count: 100 }];
  const t = tokens[ri(0, tokens.length - 1)]; addItem(t.id, t.count);
  state.union.treasureOpens = (state.union.treasureOpens || 0) + 1;
  if (state.union.treasureOpens % 3 === 0 && state.union.treasureLv < rows.length) state.union.treasureLv++;
  addLog(`妖盟宝库（${state.union.treasureLv} 级）：获得 ${nameOf(t.id)}×${fmt(t.count)}。`, 'drop');
}
function unionChallenge() {
  if (!state.union.created) { addLog('请先创建妖盟。', 'bad'); return { win: false }; }
  const list = D.union.bosses; if (!list.length) return { win: false };
  const idx = (state.union.bossIdx || 0) % list.length; const b = list[idx];
  const base = D.realms[state.realm];
  const factor = 1 + b.level * 0.03 + Math.floor(idx / list.length) * 0.5;
  const rr = { atk: base.atk * 1.05 * factor, hp: base.hp * 2.8 * factor, def: base.def * factor, spd: base.spd };
  const res = fightEnemy(`【妖盟首领 · ${b.name}】`, b.name, idx % 6 === 5, rr);
  lastBattle = { stageId: 0, lines: res.lines, win: res.win };
  if (res.win) {
    state.union.wins = (state.union.wins || 0) + 1; state.union.bossIdx = idx + 1;
    state.union.contrib += 80; state.union.exp += 500;
    addItem(C.JADE, 10 + b.level * 2); addItem(C.STONE, 200 + b.level * 50);
    addLog(`妖盟首领「${b.name}」伏诛：贡献+80，盟经验+500，仙玉+${10 + b.level * 2}，灵石+${200 + b.level * 50}。`, 'good');
  } else addLog(`妖盟首领「${b.name}」凶威滔天，暂退。`, 'bad');
  return res;
}

// 洞府
function caveExplore() {
  if (state.cave.plots.length >= 3) { addLog('洞府福地已满（3/3）。', 'bad'); return; }
  if (!takeItem(C.STONE, 50)) { addLog('探索福地需 灵石×50', 'bad'); return; }
  const row = pickWeighted(D.homeland.rewards, x => x.weight || 10);
  const sec = clamp(Math.round((row.timeParam || 1500) / 500), 3, 30);
  state.cave.plots.push({ id: row.id, level: row.level, reward: row.reward, readyAt: Date.now() + sec * 1000, sec });
  state.cave.explores = (state.cave.explores || 0) + 1;
  addLog(`洞府探索：发现 ${row.level} 级福地（${sec} 秒后可收取）。`, 'gain');
}
function caveCollect(i) {
  const p = state.cave.plots[i]; if (!p) return;
  if (Date.now() < p.readyAt) { addLog('福地尚未成熟。', 'bad'); return; }
  const mult = 1 + ((state.cave.level || 1) - 1) * 0.25;
  p.reward.forEach(r => addItem(r.id, Math.max(1, Math.round(r.count * mult))));
  state.cave.plots.splice(i, 1);
  addLog(`福地丰收：${p.reward.map(r => nameOf(r.id) + '×' + fmt(Math.max(1, Math.round(r.count * mult)))).join('、')}。`, 'good');
}
function caveUpgrade() {
  const cost = [{ id: C.STONE, count: 500 * state.cave.level }, { id: C.JADE, count: 100 * state.cave.level }];
  if (!pay(cost)) { addLog(`扩建洞府需 ${costText(cost)}`, 'bad'); return; }
  state.cave.level++; addLog(`洞府扩建至 ${state.cave.level} 级，福地收益倍率提升。`, 'good');
}

// ---------- 拓展玩法渲染 ----------
function renderSpirit() {
  const owned = Object.values(state.spirits || {});
  let h = `<h2>精怪</h2><div class="desc">消耗召唤令吸引精怪；重复精怪化为碎片可升星。最多上阵 3 只，被动提升属性与战斗特效。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="summonSpirit">召唤精怪（召唤令×1，持有 ${fmt(state.items[C.SUMMON] || 0)}）</button><span class="small">已收集 ${owned.length}/${D.spirits.length} · 上阵 ${state.activeSpirits.length}/3</span></div><h3>上阵精怪</h3><div class="grid2">`;
  if (!state.activeSpirits.length) h += `<div class="small">尚无上阵精怪。</div>`;
  for (const id of state.activeSpirits) {
    const inst = state.spirits[id]; const tm = SPIRIT_BY_ID.get(id); if (!inst || !tm) continue;
    const ps = spPassive(tm, inst); const sk = D.skills[tm.activeSkill];
    h += `<div class="card hl"><div class="title"><span>${esc(tm.name)} <span class="tag t${Math.min(5, tm.quality)}">${tm.quality}阶</span><span class="tag">${inst.star || 0}星</span></span></div><div class="small">${esc(tm.desc || '')}</div><div class="small" style="color:#7a3b1d">被动·${esc(ps.name)} +${ps.value}% · 主动·${esc(sk ? sk.name : '—')}：${esc(skillText(sk))}</div><div style="margin-top:4px"><button class="btn" data-act="starSpirit" data-id="${id}">升星（碎片 ${state.spiritShards[id] || 0}/${tm.compoundNum}）</button><button class="btn" data-act="toggleSpirit" data-id="${id}">下阵</button></div></div>`;
  }
  h += `</div><h3>精怪图鉴（${owned.length}/${D.spirits.length}）</h3><div class="grid3">`;
  for (const tm of D.spirits) {
    const inst = state.spirits[tm.id]; const ps = inst ? spPassive(tm, inst) : (tm.passives[0] || { name: '攻击', value: 0 });
    h += `<div class="card" style="${inst ? '' : 'opacity:.55'}"><div class="title"><span>${esc(tm.name)} <span class="tag t${Math.min(5, tm.quality)}">${tm.quality}阶</span></span><span class="small">${inst ? ('★' + (inst.star || 0)) : '未获得'}</span></div><div class="small">${esc(tm.desc || '')}</div><div class="small">被动·${esc(ps.name)} +${ps.value}%</div>${inst ? `<div style="margin-top:4px"><button class="btn" data-act="toggleSpirit" data-id="${tm.id}">${state.activeSpirits.includes(tm.id) ? '下阵' : '上阵'}</button><button class="btn" data-act="starSpirit" data-id="${tm.id}">升星（${state.spiritShards[tm.id] || 0}/${tm.compoundNum}）</button></div>` : ''}</div>`;
  }
  return h + `</div>`;
}

function renderMount() {
  const info = mountStageInfo(), need = mountNeed(); const cur = CLOUD_BY_ID.get(state.mount.id);
  let h = `<h2>座驾</h2><div class="desc">以庚金修炼座驾、五色石进阶。座驾阶数加成攻击/生命/防御/身法，可解锁 69 款皮肤（CloudDB / NewCloudLevelDB）。</div>`;
  h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>当前座驾：${esc(cur ? cur.name : '筋斗云')}</span><span>${state.mount.stage} 阶</span></div><div class="small">修炼进度 ${fmt(state.mount.progress)} / ${fmt(need)} · 每阶攻+5% 血+5% 防+4% 身法+1%</div><div class="small">修炼消耗：${costText(info.liftCost)} · 进阶消耗：${costText(info.advanceCost)}</div><div style="margin-top:6px"><button class="btn primary" data-act="mountTrain">修炼座驾</button><button class="btn" data-act="mountAdvance">进阶</button></div></div><div class="card"><div class="title"><span>材料</span></div><div class="small">庚金 ${fmt(state.items[C.GENG] || 0)} · 五色石 ${fmt(state.items[C.WUSE] || 0)}</div><div class="small">伐木与任务可获庚金、五色石。</div></div></div>`;
  h += `<h3>座驾皮肤（${state.mount.owned.length}/${D.clouds.length}）</h3><div class="grid3">`;
  for (const c of D.clouds) {
    const own = state.mount.owned.includes(c.id); const curSel = state.mount.id === c.id;
    h += `<div class="card" style="${own ? '' : 'opacity:.62'}"><div class="title"><span>${esc(c.name)}</span><span class="small">${curSel ? '使用中' : own ? '已拥有' : '未解锁'}</span></div><div class="small">${esc(c.desc || '')}</div><div class="small mono">${c.cost.length ? ('解锁：' + costText(c.cost)) : '初始座驾'}</div><div style="margin-top:4px"><button class="btn ${own && !curSel ? 'primary' : ''}" data-act="toggleMountSkin" data-id="${c.id}">${own ? '设为座驾' : '解锁并设为座驾'}</button></div></div>`;
  }
  return h + `</div>`;
}

function renderTower() {
  const t = TOWER_BY_FLOOR.get(state.tower.floor); const mon = t ? MON_BY_ID.get(t.monsterId) : null;
  let h = `<h2>镇妖塔</h2><div class="desc">1800 层镇妖塔（SecretTowerDB），每层有镇守妖物与挑战奖励，每 50 层为妖王层。</div>`;
  h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>第 ${state.tower.floor} 层</span><span class="small">已通关最高：${state.tower.maxFloor || 0}</span></div><div>镇守：<b>${esc(mon ? mon.name : '—')}</b>（妖阶 ${t ? t.level : '-'}）</div><div class="small">奖励：${t ? esc(rewardLabel(t.reward || [])) : '—'}</div><div style="margin-top:6px"><button class="btn primary" data-act="towerChallenge">挑战本层</button><button class="btn" data-act="towerAuto">连战 10 层</button></div></div><div class="card"><div class="title"><span>战绩</span></div><div class="small">累计通关 ${fmt(state.stats.towerCleared || 0)} 层</div></div></div>`;
  if (lastBattle) h += `<h3>最近一战</h3><div class="battlebox">${esc(lastBattle.lines.join('\n'))}</div>`;
  return h;
}

function renderElixir() {
  let h = `<h2>丹道 · 药园</h2><div class="desc">灵种入田，成熟后收获灵草，按丹方炼制灵丹增长修为（ElixirSeedDB / ElixirHerbDB / ElixirRecipeDB）。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="elixirPlant">播种灵种（灵石，最高 ${Math.min(6, 3 + Math.floor(state.elixir.level / 2))} 阶）</button><span class="small">灵田 ${state.elixir.plots.length}/3 · 丹道 ${state.elixir.level} 重</span></div><div class="grid3">`;
  for (let i = 0; i < 3; i++) {
    const p = state.elixir.plots[i];
    if (!p) { h += `<div class="card"><div class="title"><span>灵田 ${i + 1}</span><span class="tag">空</span></div><div class="small">尚未播种</div></div>`; continue; }
    const seed = ELIXIR_SEED_BY_ID.get(p.seedId); const herb = seed ? ELIXIR_HERB_BY_ID.get(seed.herbId) : null; const ready = elixirReady(p); const left = Math.max(0, Math.ceil(p.needSec - (Date.now() - p.plantedAt) / 1000));
    h += `<div class="card ${ready ? 'hl' : ''}"><div class="title"><span>${esc(seed ? seed.name : '灵种')}</span><span class="small">${ready ? '已成熟' : ('余 ' + left + ' 秒')}</span></div><div class="small">收获：${esc(herb ? herb.name : '灵草')}×${herb ? herb.harvest : 10}</div><div style="margin-top:4px"><button class="btn ${ready ? 'primary' : ''}" data-act="elixirHarvest" data-idx="${i}">${ready ? '收获' : '培育中'}</button><button class="btn" data-act="elixirForce" data-idx="${i}">催熟（净瓶水×1）</button></div></div>`;
  }
  h += `</div><h3>灵草仓（${Object.keys(state.elixir.herbs || {}).length} 种）</h3><div class="small">`;
  const herbTxt = Object.entries(state.elixir.herbs || {}).map(([id, n]) => { const hb = ELIXIR_HERB_BY_ID.get(Number(id)); return esc(hb ? hb.name : ('灵草#' + id)) + '×' + fmt(n); }).join('、');
  h += (herbTxt || '灵草仓空空。') + `</div><h3>丹方（丹道 ${state.elixir.level} 重）</h3><div class="grid2">`;
  const recipes = D.elixir.recipes.filter(r => r.grade <= state.elixir.level || r.grade === 101).slice().sort((a, b) => a.grade - b.grade || a.quality - b.quality).slice(0, 60);
  for (const r of recipes) {
    const can = r.herb.every(x => (state.elixir.herbs[x.id] || 0) >= x.count);
    h += `<div class="card"><div class="title"><span>${esc(r.name)} <span class="tag">${r.grade >= 101 ? '特' : r.grade + '重'}</span><span class="tag t${Math.min(5, Math.max(1, r.quality - 1))}">${r.quality}阶</span></span><span class="small">产 ${r.pills} 丹</span></div><div class="small">耗：${r.herb.map(x => { const hb = ELIXIR_HERB_BY_ID.get(x.id); return esc(hb ? hb.name : ('灵草' + x.id)) + '×' + x.count; }).join(' + ') || '无'}</div><div style="margin-top:4px"><button class="btn ${can ? 'primary' : ''}" data-act="elixirCraft" data-id="${r.id}">炼制</button></div></div>`;
  }
  h += `</div><div class="row" style="margin-top:10px"><button class="btn" data-act="elixirLevelUp">提升丹道（灵石×${fmt(Math.floor(150 * Math.pow(state.elixir.level, 1.45)))}）</button><span class="small">已炼制 ${fmt(state.elixir.crafted || 0)} 炉</span></div>`;
  return h;
}

function renderFishing() {
  const owned = Object.keys(state.fish.owned).length;
  let h = `<h2>垂钓</h2><div class="desc">抛竿 10 灵石/次，可钓起 50 种灵鱼（FishDB），每条鱼首次收录获得奖励，累计垂钓次数带来鱼韵属性加成。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="fishCast">抛竿垂钓（灵石×10）</button><button class="btn" data-act="fishCast10">连钓 10 次</button><span class="small">已垂钓 ${fmt(state.fish.casts || 0)} 次 · 鱼图鉴 ${owned}/${D.fishes.length}</span></div><div class="grid3">`;
  for (const f of D.fishes) {
    const n = state.fish.owned[f.id] || 0;
    h += `<div class="card" style="${n ? '' : 'opacity:.55'}"><div class="title"><span>${esc(f.name)} <span class="tag t${Math.min(5, f.quality)}">${f.quality}阶</span></span><span class="small">${n ? ('×' + n) : '未钓获'}</span></div><div class="small">${esc(f.desc || '')}</div><div class="small">奖励：${esc(rewardLabel(f.reward || []))}</div></div>`;
  }
  return h + `</div>`;
}

function renderYard() {
  const lv = yardLevel();
  let h = `<h2>庭院</h2><div class="desc">营造府邸建筑提升洞府气运，庭院等级按 YardLevelDB 阈值提升，为修士提供全属性加成。</div>`;
  const next = D.yard.levels.find(r => r.id > lv);
  h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>庭院等级</span><span>${lv} 级</span></div><div class="small">洞府气运 ${fmt(state.yard.prosperity)}${next ? (' / 下一级 ' + fmt(next.prosperity)) : ''}</div><div class="bar"><i style="width:${next ? pct(state.yard.prosperity, next.prosperity) : 100}%"></i></div><div class="small">当前加成：攻/血 +${(lv * 1.2).toFixed(1)}% 防 +${(lv * 1.0).toFixed(1)}%</div></div><div class="card"><div class="title"><span>建筑总数</span></div><div class="small">已建 ${Object.entries(state.yard.buildings).filter(([, v]) => v > 0).length} 种，共 ${fmt(Object.values(state.yard.buildings).reduce((a, b) => a + b, 0))} 级</div></div></div>`;
  h += `<h3>可营造建筑（前 60 项，共 ${D.yard.buildings.length} 项）</h3><div class="grid3">`;
  for (const b of D.yard.buildings.slice(0, 60)) {
    const cur = state.yard.buildings[b.id] || 0; const cost = { stone: Math.floor(60 * Math.pow(cur + 1, 1.5) * (1 + (b.quality || 0) * 0.35)), peach: 10 * (cur + 1) };
    h += `<div class="card"><div class="title"><span>${esc(b.name)} <span class="tag">${b.type}类</span>${b.quality ? `<span class="tag t${Math.min(5, b.quality)}">${b.quality}质</span>` : ''}</span><span class="small">${cur} 级</span></div><div class="small">升级：灵石×${fmt(cost.stone)} + 仙桃×${fmt(cost.peach)}</div><div style="margin-top:4px"><button class="btn ${cur === 0 ? 'primary' : ''}" data-act="yardUpgrade" data-id="${b.id}">${cur === 0 ? '营造' : '升级'}</button></div></div>`;
  }
  return h + `</div>`;
}

function renderDestiny() {
  const cards = Object.keys(state.destiny.cards || {}).length;
  const list = D.destiny.challenges; const idx = Math.min(state.destiny.stage, Math.max(0, list.length - 1)); const c = list[idx];
  const mon = c ? MON_BY_ID.get(c.monsterId) : null;
  let h = `<h2>命途 · 命牌</h2><div class="desc">参悟命牌（50 张，13 卷命书），集齐命书获得额外加成；挑战命途试炼（DestinyChallengeDB 2430 关）赢取奖励。</div>`;
  h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>命牌参悟</span><span>${cards}/${D.destiny.cards.length}</span></div><div class="small">已集命书 ${D.destiny.books.filter(b => D.destiny.cards.filter(c2 => c2.bookId === b.id).every(c2 => state.destiny.cards[c2.id])).length}/${D.destiny.books.length}</div><button class="btn primary" data-act="destinyDraw">参悟命牌（仙玉×100）</button></div><div class="card"><div class="title"><span>命途试炼</span><span>${Math.min(state.destiny.stage, list.length)}/${list.length}</span></div>${c ? `<div class="small">第 ${state.destiny.stage + 1} 重：${esc(c.name)} · 镇守 ${esc(mon ? mon.name : '命途之影')}</div><div class="small">奖励：${esc(rewardLabel(c.rewards || []))}</div>` : '<div class="small">已通关全部命途试炼。</div>'}<button class="btn primary" data-act="destinyChallenge">挑战命途试炼</button></div></div>`;
  h += `<div class="row" style="margin-top:10px"><button class="btn" data-act="mahjongPlay">命牌雀戏（灵石×50，抽 3 张比同卷）</button><span class="small">${state.destiny.lastMahjong ? esc('上次：' + state.destiny.lastMahjong) : '三张命牌中若有同卷可获奖'}</span></div>`;
  h += `<h3>命牌收集</h3><div class="grid3">` + D.destiny.cards.map(card => { const n = state.destiny.cards[card.id] || 0; return `<div class="card" style="${n ? '' : 'opacity:.55'}"><div class="title"><span>${esc(card.name)} <span class="tag t${Math.min(5, card.quality)}">${card.quality}阶</span></span><span class="small">${n ? '×' + n : '未参悟'}</span></div><div class="small">${esc(card.desc)}</div></div>`; }).join('') + `</div>`;
  if (lastBattle) h += `<h3>最近一战</h3><div class="battlebox">${esc(lastBattle.lines.join('\n'))}</div>`;
  return h;
}

function renderAuction() {
  let h = `<h2>珍宝阁</h2><div class="desc">鉴宝（灵石×100/次）：判其品相（残破/瑕疵/颇佳/完美），从 108 件异宝中鉴出珍宝并获厚礼。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="auctionDraw">鉴宝一次</button><button class="btn" data-act="auctionDraw10">鉴宝十次</button><span class="small">累计鉴宝 ${fmt(state.auction.draws || 0)} 次 · 异宝 ${Object.keys(state.auction.owned || {}).length}/${D.auction.treasures.length}</span></div>`;
  const owned = Object.entries(state.auction.owned || {}).map(([id, v]) => ({ id: Number(id), quality: (v && v.quality) || 0, count: (v && v.count) || 1 }));
  h += `<h3>已收录异宝</h3>` + (owned.length ? `<div class="grid3">` + owned.slice(0, 60).map(o => `<div class="card"><div class="title"><span>异宝#${o.id}</span><span class="small">${['残破不堪', '略有瑕疵', '品相颇佳', '完美品相'][o.quality] || '异宝'} ×${o.count}</span></div><div class="small">加成：攻/血 +${((o.quality + 1) * 0.35).toFixed(2)}%</div></div>`).join('') + `</div>` : `<div class="small">尚未鉴得异宝。</div>`);
  return h;
}

function renderGem() {
  let h = `<h2>道玉</h2><div class="desc">琢玉（灵石×300/次）获得 10 类 15 阶道玉；最多镶嵌 4 类，两枚同阶可合成更高一阶。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="gemDraw">琢玉（灵石×300）</button><span class="small">已有 ${Object.keys(state.gems.owned).length} 种 · 镶嵌 ${Object.keys(state.gems.equipped).length}/4</span></div>`;
  const eq = Object.entries(state.gems.equipped || {});
  h += `<h3>已镶嵌</h3><div class="grid3">` + (eq.length ? eq.map(([t, id]) => { const g = GEM_BY_ID.get(Number(id)); if (!g) return ''; return `<div class="card hl"><div class="title"><span>${esc(g.name)}</span><span class="small">${g.type}类·${g.level}阶</span></div><div class="small">类型 ${g.type}（攻/血/防/速）</div></div>`; }).join('') : `<div class="small">尚未镶嵌道玉。</div>`) + `</div>`;
  h += `<h3>道玉行囊</h3><div class="grid3">` + Object.entries(state.gems.owned || {}).map(([id, n]) => { const g = GEM_BY_ID.get(Number(id)); if (!g) return ''; return `<div class="card"><div class="title"><span>${esc(g.name)} <span class="tag">${g.level}阶</span></span><span class="small">×${n}</span></div><div class="small">类型 ${g.type} · 属性 ${esc(String(g.attr))}</div><div style="margin-top:4px"><button class="btn" data-act="gemEquip" data-id="${g.id}">镶嵌</button><button class="btn" data-act="gemMerge" data-id="${g.id}">合成（需 2 枚）</button></div></div>`; }).join('') + `</div>`;
  return h;
}

function renderTalent() {
  const owned = Object.keys(state.talents.owned || {}).length;
  let h = `<h2>天赋</h2><div class="desc">参悟天赋（灵石×200/次），共 120 项、多种品质；重复获得可提升重数，每重提升全属性。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="talentDraw">参悟天赋（灵石×200）</button><span class="small">已悟 ${owned}/${D.talents.length}</span></div><div class="grid3">`;
  h += D.talents.map(t => {
    const lv = state.talents.owned[t.id] || 0;
    if (!lv && owned >= 20) return '';
    return `<div class="card" style="${lv ? '' : 'opacity:.5'}"><div class="title"><span>${esc(t.name)} <span class="tag t${Math.min(5, t.quality)}">${t.quality}阶</span></span><span class="small">${lv ? lv + '重' : '未悟'}</span></div><div class="small">${esc(t.desc)}</div></div>`;
  }).join('') + `</div>`;
  return h;
}

function renderMagic() {
  const owned = Object.entries(state.magics.levels || {});
  let h = `<h2>神通</h2><div class="desc">参悟神通（灵石×400/次），共 80 门。每门神通提升全属性，可消耗灵石继续突破（最高 20 重）。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="magicLearn">参悟神通（灵石×400）</button><span class="small">已悟 ${owned.length}/${D.magics.length} 门</span></div><div class="grid3">`;
  for (const [id, lv] of owned) {
    const m = MAGIC_BY_ID.get(Number(id)); if (!m) continue; const cost = Math.floor(250 * Math.pow(lv, 1.45) * (1 + m.quality * 0.25));
    h += `<div class="card"><div class="title"><span>${esc(m.name)} <span class="tag t${Math.min(5, m.quality)}">${m.quality}阶</span></span><span class="small">${lv} 重</span></div><div class="small">${esc(m.desc)}</div><div style="margin-top:4px"><button class="btn" data-act="magicUpgrade" data-id="${m.id}">突破（灵石×${fmt(cost)}）</button></div></div>`;
  }
  return h + `</div>`;
}

function renderTreasure() {
  const owned = Object.entries(state.treasures.owned || {});
  let h = `<h2>法宝</h2><div class="desc">寻宝（仙玉×100/次）可得 664 件法宝（1~4 阶），重复法宝自动升星，每件法宝提供全属性加成。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="treasureDraw">寻宝（仙玉×100）</button><span class="small">已得 ${owned.length}/${D.magicTreasures.length}</span></div><div class="grid3">`;
  for (const [id, n] of owned) {
    const t = TREASURE_BY_ID.get(Number(id)); if (!t) continue;
    h += `<div class="card"><div class="title"><span>${esc(t.name)} <span class="tag t${Math.min(5, t.quality)}">${t.quality}阶</span></span><span class="small">${n} 星</span></div><div class="small">${esc(String(t.desc || '').slice(0, 80))}</div></div>`;
  }
  return h + `</div>`;
}

function renderNeidan() {
  const owned = Object.entries(state.neidan.owned || {});
  let h = `<h2>灵兽内丹</h2><div class="desc">凝聚内丹（灵兽果×20/次），共 115 颗、1~4 阶；已凝内丹可温养提升重数，提供全属性加成。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="neidanDraw">凝聚内丹（灵兽果×20）</button><span class="small">灵兽果 ${fmt(state.items[C.PET_FRUIT] || 0)} · 已凝 ${owned.length}/${D.neidans.length}</span></div><div class="grid3">`;
  for (const [id, lv] of owned) {
    const n = NEIDAN_BY_ID.get(Number(id)); if (!n) continue; const cost = Math.floor(200 * Math.pow(lv, 1.4) * (1 + n.quality * 0.3));
    h += `<div class="card"><div class="title"><span>${esc(n.name)} <span class="tag t${Math.min(5, n.quality)}">${n.quality}阶</span></span><span class="small">${lv} 重</span></div><div class="small">类型 ${n.type} · 每重提升全属性</div><div style="margin-top:4px"><button class="btn" data-act="neidanUpgrade" data-id="${n.id}">温养（灵石×${fmt(cost)}）</button></div></div>`;
  }
  return h + `</div>`;
}

function renderPupil() {
  const list = state.pupils.list || [];
  let h = `<h2>门徒</h2><div class="desc">招收门徒（灵石×600/次，最多 5 名），可消耗灵石培养。门徒等级与天资提供全属性加成。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="pupilRecruit">招收门徒（灵石×600）</button><span class="small">${list.length}/5</span></div><div class="grid2">`;
  list.forEach((p, i) => {
    const job = PUPIL_JOB_BY_ID.get(p.jobId), q = PUPIL_QUALITY_BY_ID.get(p.quality); const cost = Math.floor(150 * Math.pow(p.level, 1.35) * (1 + p.quality * 0.3));
    h += `<div class="card"><div class="title"><span>${esc(job ? job.name : '门徒')} · ${esc(q ? q.name : '')} <span class="tag t${Math.min(5, p.quality)}">${p.quality}等</span></span><span class="small">Lv.${p.level}/50</span></div><div class="small">加成：攻/血 +${(p.level * 0.6 + p.quality * 0.5).toFixed(1)}%</div><button class="btn" data-act="pupilTrain" data-idx="${i}">培养（灵石×${fmt(cost)}）</button></div>`;
  });
  return h + `</div>`;
}

function renderCareer() {
  const cur = CAREER_BY_ID.get(state.career.id) || D.careers[0]; const idx = (state.career.bossIdx || 0) % D.careerBosses.length; const b = D.careerBosses[idx];
  let h = `<h2>职业</h2><div class="desc">选择道途职业（CareerDB 4 种），挑战 250 位职业首领获取奖励（CareerBossDB）。</div>`;
  h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>当前职业：${esc(cur ? cur.name : '—')}</span><span>胜场 ${state.career.wins || 0}</span></div><div class="small">${esc(cur ? cur.desc : '')}</div><div class="row" style="margin-top:4px">` + D.careers.map(c => `<button class="btn ${c.id === state.career.id ? 'primary' : ''}" data-act="careerSet" data-id="${c.id}">${esc(c.name)}</button>`).join('') + `</div></div><div class="card"><div class="title"><span>职业试炼</span><span>${idx + 1}/${D.careerBosses.length}</span></div>${b ? `<div class="small">对手：${esc(b.name)} · 奖励：${esc(rewardLabel(b.reward || []))}</div>` : ''}<button class="btn primary" data-act="careerChallenge">挑战职业首领</button></div></div>`;
  if (lastBattle) h += `<h3>最近一战</h3><div class="battlebox">${esc(lastBattle.lines.join('\n'))}</div>`;
  return h;
}

function renderStar() {
  const lv = state.star.level || 0; const row = D.starLevels[lv]; const lv2 = state.reiki.level || 0; const rk = D.reikiLevels[lv2];
  let h = `<h2>星图 · 灵脉 · 神器</h2><div class="desc">点亮星位（StarAtlasLevelDB 1200 星）、激活灵脉（ReikiDB 10 脉）、寻访神器（ArtifactDB 12 件），持续提升全属性。</div>`;
  h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>星图</span><span>${lv}/1200</span></div>${row ? `<div class="small">下一星位：第 ${row.stage} 重 · ${row.type} 象 · ${row.level} 级</div><div class="small">消耗：${esc(costText(row.cost))}</div>` : '<div class="small">星图已全数点亮。</div>'}<div class="small">当前加成：全属性 +${(lv * 0.15).toFixed(1)}%</div><div class="row" style="margin-top:4px"><button class="btn primary" data-act="starUp">点亮星位</button><button class="btn" data-act="buyStarItem">采曜（灵石×300 → 曜玉×50）</button></div><div class="small">曜玉·天乾：${fmt(state.items[100362] || 0)}</div></div>`;
  h += `<div class="card"><div class="title"><span>灵脉</span><span>${lv2}/10</span></div>${rk ? `<div class="small">下一条灵脉：${rk.level} 重 · 效果 ${rk.effect}</div><div class="small">激活消耗：灵石×${fmt(Math.floor(600 * Math.pow(lv2 + 1, 1.7)))}</div>` : '<div class="small">灵脉已全数激活。</div>'}<div class="small">当前加成：攻/血 +${(lv2 * 1.2).toFixed(1)}%</div><button class="btn primary" data-act="reikiUp">激活灵脉</button></div></div>`;
  h += `<h3>神器（${Object.keys(state.artifacts.owned || {}).length}/${D.artifacts.length}）</h3><div class="row"><button class="btn primary" data-act="artifactDraw">寻访神器（仙玉×300）</button><span class="small">每件神器提供攻/血 +4%、防 +3%（可升星）</span></div><div class="grid3">` + D.artifacts.map(a => { const n = state.artifacts.owned[a.id] || 0; return `<div class="card" style="${n ? '' : 'opacity:.55'}"><div class="title"><span>${esc(a.name)}</span><span class="small">${n ? n + '星' : '未获得'}</span></div><div class="small">${esc(String(a.desc || '').slice(0, 90))}</div></div>`; }).join('') + `</div>`;
  return h;
}

function renderActivity() {
  const act = state.activity;
  let h = `<h2>活动</h2><div class="desc">每日签到、签到基金、召回绑定、豪运抽奖、灵兽对决等福利活动（对应新缓存子包 remoteSignInFund / remoteRecall / remoteHaoLuckyDraw / remotePupilRank1 等）。</div>`;
  h += `<div class="grid2" style="margin-top:10px">`;
  h += `<div class="card hl"><div class="title"><span>每日签到</span><span class="small">${act.lastSign === todayStr() ? '今日已签' : '可签到'}</span></div><div class="small">累计签到 ${act.signDays || 0} 天</div><button class="btn primary" data-act="activitySign">签到（仙玉100/仙桃20/御灵石5）</button></div>`;
  h += `<div class="card"><div class="title"><span>签到基金</span><span class="small">${act.fundClaimed || 0}/7</span></div><div class="small">每累计签到 1 天可领一档，共 7 档丰厚奖励。</div><button class="btn" data-act="activityFund">领取下一档</button></div>`;
  h += `<div class="card"><div class="title"><span>召回绑定</span><span class="small">${act.recall ? '已绑定' : '未绑定'}</span></div><div class="small">绑定召回关系立得仙玉×88、召唤令×1。</div><button class="btn" data-act="activityRecall">召回绑定</button></div>`;
  h += `<div class="card"><div class="title"><span>豪运抽奖</span><span class="small">已抽 ${fmt(act.haoDraws || 0)} 次</span></div><div class="small">每次 60 仙玉，随机灵兽果/御灵石/灵石/召唤令/仙玉。</div><button class="btn primary" data-act="activityHaoDraw">抽一次（仙玉×60）</button><button class="btn" data-act="activityHaoDraw10">十连（仙玉×540）</button></div>`;
  h += `<div class="card"><div class="title"><span>灵兽对决</span><span class="small">胜场 ${act.arenaWins || 0}</span></div><div class="small">上阵灵兽出战斗法（需至少 1 只上阵），胜得灵兽果×10、仙玉×20。</div><button class="btn" data-act="activityArena">入场（灵石×100）</button></div>`;
  h += `<div class="card"><div class="title"><span>福蛙赐福</span><span class="small">已供奉 ${act.frogCount || 0} 次</span></div><div class="small">供奉仙玉×88，呱仙随机赐下御灵石/灵兽果/净瓶水/灵石/召唤令/仙玉。</div><button class="btn" data-act="frogBless">供奉（仙玉×88）</button></div>`;
  h += `<div class="card"><div class="title"><span>联动邀请</span><span class="small">${act.linkage ? '已领取' : '未领取'}</span></div><div class="small">接受联动仙友邀请，立即领取仙玉×188、仙桃×100、召唤令×2。</div><button class="btn" data-act="linkageInvite">接受邀请</button></div>`;
  h += `<div class="card"><div class="title"><span>转世重修</span><span class="small">第 ${state.rebirth.count || 0} 世</span></div><div class="small">境界达到第 101 重后可转世：境界/仙树/冒险重置，永久获得全属性 +20%/世。当前第 ${state.realm + 1} 重。</div><button class="btn" data-act="rebirth">转世重修</button></div>`;
  h += `</div>`;
  if (lastBattle) h += `<h3>最近一战</h3><div class="battlebox">${esc(lastBattle.lines.join('\n'))}</div>`;
  return h;
}

function renderAncient() {
  const list = D.pets.filter(p => ANCIENT_PET_SET.has(p.id));
  let h = `<h2>太古灵兽</h2><div class="desc">满足条件后，可将灵兽转化为太古灵兽（PetsDB 中 5 阶稀有灵兽 116001~116004）。每次觉醒消耗 仙玉×300 + 御灵石×60，重复觉醒升星。</div>`;
  h += `<div class="grid2" style="margin-top:10px">`;
  for (const tm of list) {
    const inst = state.pets[tm.id]; const sk = D.skills[tm.activeSkill]; const owned = !!inst;
    h += `<div class="card ${owned ? 'hl' : ''}"><div class="title"><span>${esc(tm.name)} <span class="tag t5">5阶</span>${owned ? `<span class="tag">${inst.star || 0}星</span>` : ''}</span><span class="small">${owned ? ('Lv.' + inst.level) : '未觉醒'}</span></div><div class="small">${esc(tm.desc || '')}</div><div class="small" style="color:#7a3b1d">主动技能·${esc(sk ? sk.name : '—')}：${esc(skillText(sk))}</div><div class="small mono">攻 ${fmt(tm.atk)} 血 ${fmt(tm.hp)} 防 ${fmt(tm.def)}</div><div style="margin-top:4px"><button class="btn primary" data-act="ancientAwaken" data-id="${tm.id}">${owned ? '觉醒升星' : '太古转生'}（仙玉×300 + 御灵石×60）</button></div></div>`;
  }
  return h + `</div>`;
}

function renderAssistant() {
  const owned = Object.entries(state.assistant.owned || {});
  let h = `<h2>小助手</h2><div class="desc">招募小助手（仙玉×88/次，13 位），每位小助手提供属性加成；还可命令小助手一键领取任务、连续渡劫、升级仙树。</div>`;
  h += `<div class="row" style="margin:8px 0"><button class="btn primary" data-act="assistantDraw">招募小助手（仙玉×88）</button><button class="btn" data-act="assistantClaimTasks">一键领取任务</button><button class="btn" data-act="assistantBreakthrough">连续渡劫</button><button class="btn" data-act="assistantUpgradeTree">升级仙树</button></div>`;
  h += `<h3>已招募（${owned.length}/${D.assistantCharas.length}）</h3><div class="grid3">`;
  for (const [id, n] of owned) {
    const a = ASSISTANT_CHARA_BY_ID.get(Number(id)); if (!a) continue;
    h += `<div class="card hl"><div class="title"><span>${esc(a.name)} <span class="tag t${Math.min(5, a.quality)}">${a.quality}阶</span></span><span class="small">${n} 阶</span></div><div class="small">${esc(a.desc)}</div><div class="small">加成：全属性 +${(a.quality * 1.2 * (1 + (n - 1) * 0.15)).toFixed(1)}%</div></div>`;
  }
  h += `</div><h3>助手特权（AssistantDB ${D.assistantPerks.length} 项）</h3><div class="grid3">` + D.assistantPerks.map(p => `<div class="card"><div class="title"><span>${esc(p.name)}</span><span class="small">系统#${p.system}</span></div><div class="small">${esc(p.desc)}</div></div>`).join('') + `</div>`;
  return h;
}

function renderMode(mode) {
  const dm = D.modes[mode]; const ms = state.modes[mode]; const info = modeStageInfo(mode); if (!dm || !info) return '<h2>试炼</h2>';
  const roles = dm.roles; const curRole = roles.find(r => r.id === ms.role) || roles[0];
  const descs = {
    zhongkui: '钟馗捉鬼：以钟馗角色挑战 2356 只鬼物（ZhongKuiMonsterDB），逐层提升难度。',
    xiyou: '西游降妖：以取经角色闯 1836 波关卡（XiYouStageDB），每 7 波有额外奖励。',
    zombie: '轮回之地：以僵尸角色突破 51 处场景（ZombieStageDB），每 10 层为妖王。'
  };
  let h = `<h2>${modeLabel(mode)}</h2><div class="desc">${descs[mode] || ''}</div>`;
  h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>第 ${ms.stage + 1} 试炼</span><span class="small">已通关 ${ms.wins || 0} 次</span></div><div>对手：<b>${esc(info.name)}</b></div>`;
  if (info.rewards && info.rewards.length) h += `<div class="small">关卡奖励：${esc(rewardLabel(info.rewards))}</div>`;
  if (mode === 'zombie' && info.entry) h += `<div class="small">场景第 ${info.entry.id} 号 · 战力 ${fmt(info.entry.combatPower)}</div>`;
  h += `<div style="margin-top:6px"><button class="btn primary" data-act="modeChallenge" data-mode="${mode}">挑战试炼</button></div></div>`;
  h += `<div class="card"><div class="title"><span>出战角色</span><span class="small">${esc(curRole ? curRole.name : '—')}</span></div><div class="small">当前角色：${esc(curRole ? curRole.name : '—')}（类型 ${curRole ? curRole.type : '-'}）</div><select data-role-mode="${mode}" style="width:100%;margin-top:6px">` + roles.map(r => `<option value="${r.id}" ${r.id === ms.role ? 'selected' : ''}>${esc(r.name)}（${r.type}型）</option>`).join('') + `</select><div class="small">共有 ${roles.length} 位可选角色，切换后立即生效。</div></div></div>`;
  if (lastBattle && currentTab === mode) h += `<h3>最近一战</h3><div class="battlebox">${esc(lastBattle.lines.join('\n'))}</div>`;
  return h;
}

function renderUnion() {
  const u = state.union; const lv = unionLevel();
  let h = `<h2>妖盟</h2><div class="desc">创立/经营妖盟：捐献灵石积累盟经验与贡献，升级 8 类妖盟建筑，开启 23 级妖盟宝库，挑战 39 位妖盟首领（GameUnionDB / UnionBuildDB / UnionTreasureDB / UnionTreasureBossDB）。</div>`;
  if (!u.created) {
    h += `<div class="card hl" style="margin-top:10px"><div class="title"><span>尚未加入妖盟</span></div><div class="small">花费 仙玉×300 可创立「寻道妖盟」，获得初始盟经验 800、贡献 50。</div><button class="btn primary" data-act="unionCreate">创建妖盟（仙玉×300）</button></div>`;
    return h;
  }
  const nextThreshold = D.union.levels.find(r => r.experience > 0 && r.experience > u.exp);
  h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>${esc(u.name)}</span><span>${lv} 级</span></div><div class="small">盟经验 ${fmt(u.exp)}${nextThreshold ? (' / 下一级 ' + fmt(nextThreshold.experience)) : ''} · 贡献 ${fmt(u.contrib)}</div><div class="small">今日捐献 ${u.donateCount || 0}/10 · 首领胜场 ${u.wins || 0} · 妖盟等级提供全属性 +${((lv - 1) * 1.5).toFixed(1)}%</div><div class="row" style="margin-top:4px"><button class="btn primary" data-act="unionDonate">捐献灵石×1000</button><button class="btn" data-act="unionTreasure">开启妖盟宝库（贡献×50）</button></div></div>`;
  const boss = D.union.bosses.length ? D.union.bosses[(u.bossIdx || 0) % D.union.bosses.length] : null;
  h += `<div class="card"><div class="title"><span>妖盟首领</span><span class="small">已击败 ${u.wins || 0} 位</span></div>${boss ? `<div class="small">当前首领：${esc(boss.name)}（${boss.level} 级 · 攻击 ${fmt(Number(boss.attack))}）</div>` : ''}<button class="btn primary" data-act="unionChallenge">挑战妖盟首领</button></div></div>`;
  h += `<h3>妖盟建筑</h3><div class="grid3">`;
  for (const g of unionBuildingGroups()) {
    const cur = u.build[g.buildId] || 0; const next = g.rows.find(b => b.level === cur + 1);
    h += `<div class="card"><div class="title"><span>${esc(g.name)}</span><span class="small">${cur} / ${g.rows.length} 级</span></div><div class="small">${esc(g.desc || '')}</div>${next ? `<div class="small">升级：盟经验 ${fmt(next.upNeed)} + 贡献 ${100 * next.level}</div><button class="btn" data-act="unionBuildUp" data-id="${g.buildId}">升级</button>` : `<div class="small">已达上限。</div>`}</div>`;
  }
  h += `</div><h3>妖盟联赛（UnionFightDB）</h3><div class="small">` + D.union.fights.map(f => esc(f.name)).join(' · ') + `</div>`;
  if (lastBattle) h += `<h3>最近一战</h3><div class="battlebox">${esc(lastBattle.lines.join('\n'))}</div>`;
  return h;
}

function renderCave() {
  const c = state.cave;
  let h = `<h2>洞府 · 福地</h2><div class="desc">探索洞府福地（HomelandRewardDB 35 档），福地随时间成熟后收取仙玉/净瓶水；扩建洞府提升收益倍率与全属性。</div>`;
  h += `<div class="grid2" style="margin-top:10px"><div class="card hl"><div class="title"><span>洞府</span><span>${c.level} 级</span></div><div class="small">已探索 ${fmt(c.explores || 0)} 次 · 福地槽位 ${c.plots.length}/3 · 收益倍率 ×${(1 + ((c.level || 1) - 1) * 0.25).toFixed(2)}</div><div class="small">当前加成：全属性 +${((c.level || 1) * 0.8 + (c.explores || 0) * 0.02).toFixed(1)}%</div><div class="row" style="margin-top:4px"><button class="btn primary" data-act="caveExplore">探索福地（灵石×50）</button><button class="btn" data-act="caveUpgrade">扩建洞府（灵石×${fmt(500 * c.level)} + 仙玉×${fmt(100 * c.level)}）</button></div></div></div>`;
  h += `<div class="grid3" style="margin-top:10px">`;
  for (let i = 0; i < 3; i++) {
    const p = c.plots[i];
    if (!p) { h += `<div class="card"><div class="title"><span>福地 ${i + 1}</span><span class="tag">空地</span></div><div class="small">尚未发现</div></div>`; continue; }
    const ready = Date.now() >= p.readyAt; const left = Math.max(0, Math.ceil((p.readyAt - Date.now()) / 1000));
    h += `<div class="card ${ready ? 'hl' : ''}"><div class="title"><span>${p.level} 级福地</span><span class="small">${ready ? '可收取' : '余 ' + left + ' 秒'}</span></div><div class="small">产出：${p.reward.map(r => esc(nameOf(r.id)) + '×' + r.count).join('、')}</div><div style="margin-top:4px"><button class="btn ${ready ? 'primary' : ''}" data-act="caveCollect" data-idx="${i}">${ready ? '收取' : '等待成熟'}</button></div></div>`;
  }
  return h + `</div>`;
}

function renderCombat() {
  const c = getCombatStats();
  const pc = v => (v / 10).toFixed(1) + '%';
  const baseRows = [
    ['攻击', fmt(c.atk)], ['生命', fmt(c.hp)], ['防御', fmt(c.def)], ['身法', fmt(c.spd)], ['妖力', fmt(c.power)],
    ['攻击加成', c.atkPct.toFixed(1) + '%'], ['生命加成', c.hpPct.toFixed(1) + '%'], ['防御加成', c.defPct.toFixed(1) + '%'], ['身法加成', c.spdPct.toFixed(1) + '%'],
    ['击晕', pc(c.stun)], ['暴击', pc(c.crit)], ['连击', pc(c.combo)], ['闪避', pc(c.dodge)], ['反击', pc(c.counter)], ['吸血', pc(c.lifesteal)],
    ['抗晕', pc(c.rStun)], ['抗暴', pc(c.rCrit)], ['抗连击', pc(c.rCombo)], ['抗闪避', pc(c.rDodge)], ['抗反击', pc(c.rCounter)], ['抗吸血', pc(c.rLifesteal)],
    ['最终增伤', pc(c.finalAdd || 0)], ['最终减伤', pc(c.finalReduce || 0)], ['暴击伤害', ((cfgNum('ATTRIBUTE_CRITICAL_DAMAGE_BASE', 2000) + (c.critDmgAdd || 0) - (c.critDmgReduce || 0)) / 10).toFixed(1) + '%'],
    ['暴伤追加', pc(c.critDmgAdd || 0)], ['暴伤减免', pc(c.critDmgReduce || 0)], ['治疗强化', pc(c.treatAdd || 0)], ['治疗削弱', pc(c.treatReduce || 0)], ['灵兽强化', pc(c.petAdd || 0)], ['灵兽削弱', pc(c.petReduce || 0)],
    ['破甲', pc(c.breakArmor || 0)], ['抗破甲', pc(c.breakArmorReduce || 0)]
  ];
  let h = `<h2>战斗属性</h2><div class="desc">本页对应原游戏 EAttributeEnum 与 GameConfigDB 战斗上限，展示所有玩法系统对战斗机制/数值的汇总影响（属性值单位‰，面板显示 = 值 ÷ 10）。</div>`;
  h += `<div class="card" style="margin-top:10px"><div class="title"><span>面板属性</span></div><div class="grid3" style="margin-top:6px">` +
    baseRows.map(r => `<div class="stat"><span class="label">${r[0]}</span><b>${r[1]}</b></div>`).join('') + `</div></div>`;
  h += `<div class="grid2" style="margin-top:10px"><div class="card"><div class="title"><span>原游戏战斗规则与上限</span></div><div class="small">` +
    `暴击上限 ${(cfgNum('ATTRIBUTE_CRITICAL_CAP', 1000) / 10)}% · 闪避上限 ${(cfgNum('ATTRIBUTE_EVASION_CAP', 800) / 10)}% · 击晕上限 ${(cfgNum('ATTRIBUTE_STAN_CAP', 800) / 10)}%<br>` +
    `连击上限 ${(cfgNum('ATTRIBUTE_CONTINUE_CAP', 1000) / 10)}% · 连击衰减 ${(cfgNum('ATTRIBUTE_CONTINUE_DAMP', 500) / 10)}% · 反击上限 ${(cfgNum('ATTRIBUTE_ATKBACK_CAP', 800) / 10)}%<br>` +
    `吸血上限 ${(cfgNum('ATTRIBUTE_SUCKBLOOD_CAP', 10000) / 10)}% · 暴击伤害基础 ${(cfgNum('ATTRIBUTE_CRITICAL_DAMAGE_BASE', 2000) / 10)}% · 最终减伤上限 ${(cfgNum('ATTRIBUTE_DAMAGE_PROTECT_LIMIT', 700) / 10)}%</div></div>` +
    `<div class="card"><div class="title"><span>战斗流程（文字版实现）</span></div><div class="small">1. 身法高者先手，双方轮流出手，最多 20 回合。<br>2. 攻击时先判定目标闪避（闪避 − 攻击方抗闪避），再判定连击（连击 − 抗连击；连击追加伤害按 CONTINUE_DAMP 递减）。<br>3. 每段伤害判定暴击（暴击 − 抗暴），暴击倍率 = (CRITICAL_DAMAGE_BASE + 暴伤追加 − 暴伤减免) ÷ 1000。<br>4. 最终伤害 = 基础伤害 × (1 + 最终增伤 − 最终减伤)，最终减伤上限 70%。<br>5. 命中后判定击晕（1 回合）、目标反击（反击 − 抗反击）；造成伤害时按（吸血 − 抗吸血）回复生命。<br>6. 灵兽/精怪技能每 N 回合触发：伤害受强化灵兽/弱化灵兽影响，治疗受强化治疗/弱化治疗影响。</div></div></div>`;
  h += `<div class="card" style="margin-top:10px"><div class="title"><span>各玩法对战斗的影响（本轮接入）</span></div><ul class="plain small">` +
    `<li><b>境界</b>：RealmsDB 提供基础攻击/生命/防御/身法（4500 重）。</li>` +
    `<li><b>装备</b>：12 部位基础攻/血/防/身法；各部位按阶数/强化提供副属性（武器暴击+破甲、头部抗暴+抗晕、衣服最终减伤+抗连击、鞋履闪避+抗反击、项圈连击+抗闪避、腰带反击+抗暴、护腕连击+暴击、宝珠击晕+抗晕、法器暴伤+吸血、秘宝最终增伤/减伤、信物全效果增减、傀儡灵兽强化/弱化）。</li>` +
    `<li><b>灵兽</b>：上阵灵兽提供基础属性；按类型提供连击/暴击/击晕/闪避/反击/吸血/抗暴被动；主动技能造成伤害/治疗/增益/击晕/减防，受强化/弱化灵兽与治疗属性影响。</li>` +
    `<li><b>精怪</b>：被动按 GameSkillDB.type 经 SkillMgr.skillTypeToAttributeEnum 映射为真实属性（击晕/暴击/连击/闪避/反击/吸血/抗性/最终增伤/减伤/暴伤/治疗/灵兽等）；主动技能“第 N 回合获得属性”“受击叠加”“间隔回合造成伤害/治疗/强化”接入战斗引擎。</li>` +
    `<li><b>座驾</b>：阶数提供攻/血/防/身法百分比；NewCloudLevelDB.basicResist/towardsResist 转为六抗与最终减伤。</li>` +
    `<li><b>道玉</b>：GemstoneDB.attrType 21~30 直接映射：最终增伤/减伤、灵兽强化/弱化、治疗强化/弱化、暴伤追加/减免、全效果增伤/全抗性。</li>` +
    `<li><b>内丹 / 天赋 / 命牌 / 命书 / 法宝 / 神通 / 珍宝阁 / 神器 / 星图 / 灵脉 / 庭院 / 门徒 / 职业 / 助手 / 妖盟 / 洞府 / 转世</b>：除基础属性百分比外，各自追加暴击、连击、击晕、闪避、反击、吸血、抗暴、最终增伤/减伤、暴伤、治疗与灵兽修正等副属性（详见 getExtraMods 实现与 combat_analysis.md）。</li></ul></div>`;
  return h;
}

function renderContent() {
  const c = document.getElementById('content');
  switch (currentTab) {
    case 'tree': c.innerHTML = renderTree(); break;
    case 'equip': c.innerHTML = renderEquip(); break;
    case 'pet': c.innerHTML = renderPet(); break;
    case 'adv': c.innerHTML = renderAdventure(); break;
    case 'realm': c.innerHTML = renderRealm(); break;
    case 'shop': c.innerHTML = renderShop(); break;
    case 'tasks': c.innerHTML = renderTasks(); break;
    case 'codex': c.innerHTML = renderCodex(); break;
    case 'save': c.innerHTML = renderSave(); break;
    // 拓展玩法
    case 'spirit': c.innerHTML = renderSpirit(); break;
    case 'mount': c.innerHTML = renderMount(); break;
    case 'tower': c.innerHTML = renderTower(); break;
    case 'elixir': c.innerHTML = renderElixir(); break;
    case 'fishing': c.innerHTML = renderFishing(); break;
    case 'yard': c.innerHTML = renderYard(); break;
    case 'destiny': c.innerHTML = renderDestiny(); break;
    case 'auction': c.innerHTML = renderAuction(); break;
    case 'gem': c.innerHTML = renderGem(); break;
    case 'talent': c.innerHTML = renderTalent(); break;
    case 'magic': c.innerHTML = renderMagic(); break;
    case 'treasure': c.innerHTML = renderTreasure(); break;
    case 'neidan': c.innerHTML = renderNeidan(); break;
    case 'pupil': c.innerHTML = renderPupil(); break;
    case 'career': c.innerHTML = renderCareer(); break;
    case 'star': c.innerHTML = renderStar(); break;
    case 'activity': c.innerHTML = renderActivity(); break;
    // 第四批
    case 'ancient': c.innerHTML = renderAncient(); break;
    case 'assistant': c.innerHTML = renderAssistant(); break;
    case 'zhongkui': c.innerHTML = renderMode('zhongkui'); break;
    case 'xiyou': c.innerHTML = renderMode('xiyou'); break;
    case 'zombie': c.innerHTML = renderMode('zombie'); break;
    case 'union': c.innerHTML = renderUnion(); break;
    case 'cave': c.innerHTML = renderCave(); break;
    case 'combat': c.innerHTML = renderCombat(); break;
    default: c.innerHTML = renderTree(); break;
  }
}
function renderAll() { renderStatus(); renderTabs(); renderContent(); renderLog(); }

// ---------- actions ----------
function doAction(act, el) {
  switch (act) {
    case 'chop': chopOnce(); break;
    case 'toggleAuto': state.autoChop = !state.autoChop; addLog(state.autoChop ? '自动伐木已开启（1 次/秒）' : '自动伐木已停止', 'sys'); break;
    case 'upgradeTree': upgradeTree(); break;
    case 'equip': { const inst = state.equipments.find(e => e.uid === Number(el.dataset.uid)); if (inst) equipFromBag(inst); break; }
    case 'unequip': { const inst = state.equipments.find(e => e.uid === Number(el.dataset.uid)); if (inst) { delete state.equipped[inst.type]; addLog(`卸下 ${inst.name}[${inst.tier}阶]`, 'sys'); } break; }
    case 'dismantle': { const inst = state.equipments.find(e => e.uid === Number(el.dataset.uid)); if (inst) dismantleItem(inst, false); break; }
    case 'enhance': { const inst = state.equipments.find(e => e.uid === Number(el.dataset.uid)); if (inst) enhanceItem(inst); break; }
    case 'summonPet': summonPet(); break;
    case 'levelPet': levelPet(Number(el.dataset.id)); break;
    case 'togglePet': togglePet(Number(el.dataset.id)); break;
    case 'battle': doBattle(); break;
    case 'battle10': autoBattle(10); break;
    case 'breakthrough': breakthrough(); break;
    case 'buyShop': buyShop(Number(el.dataset.id)); break;
    case 'claimTask': claimTask(Number(el.dataset.id)); break;
    // ===== 拓展玩法动作 =====
    case 'summonSpirit': summonSpirit(); break;
    case 'toggleSpirit': toggleSpirit(Number(el.dataset.id)); break;
    case 'starSpirit': starSpirit(Number(el.dataset.id)); break;
    case 'mountTrain': mountTrain(); break;
    case 'mountAdvance': mountAdvance(); break;
    case 'toggleMountSkin': toggleMountSkin(Number(el.dataset.id)); break;
    case 'towerChallenge': towerChallenge(); break;
    case 'towerAuto': towerAuto(); break;
    case 'elixirPlant': elixirPlant(); break;
    case 'elixirForce': elixirForce(Number(el.dataset.idx)); break;
    case 'elixirHarvest': elixirHarvest(Number(el.dataset.idx)); break;
    case 'elixirCraft': elixirCraft(Number(el.dataset.id)); break;
    case 'elixirLevelUp': elixirLevelUp(); break;
    case 'fishCast': fishCast(1); break;
    case 'fishCast10': fishCast(10); break;
    case 'yardUpgrade': yardUpgrade(Number(el.dataset.id)); break;
    case 'destinyDraw': destinyDraw(); break;
    case 'destinyChallenge': destinyChallenge(); break;
    case 'auctionDraw': auctionDraw(1); break;
    case 'auctionDraw10': auctionDraw(10); break;
    case 'gemDraw': gemDraw(); break;
    case 'gemEquip': gemEquip(Number(el.dataset.id)); break;
    case 'gemMerge': gemMerge(Number(el.dataset.id)); break;
    case 'talentDraw': talentDraw(); break;
    case 'magicLearn': magicLearn(); break;
    case 'magicUpgrade': magicUpgrade(Number(el.dataset.id)); break;
    case 'treasureDraw': treasureDraw(); break;
    case 'neidanDraw': neidanDraw(); break;
    case 'neidanUpgrade': neidanUpgrade(Number(el.dataset.id)); break;
    case 'pupilRecruit': pupilRecruit(); break;
    case 'pupilTrain': pupilTrain(Number(el.dataset.idx)); break;
    case 'careerSet': careerSet(Number(el.dataset.id)); break;
    case 'careerChallenge': careerChallenge(); break;
    case 'starUp': starUp(); break;
    case 'buyStarItem': buyStarItem(); break;
    case 'reikiUp': reikiUp(); break;
    case 'artifactDraw': artifactDraw(); break;
    case 'activitySign': activitySign(); break;
    case 'activityFund': activityFund(); break;
    case 'activityRecall': activityRecall(); break;
    case 'activityHaoDraw': activityHaoDraw(1); break;
    case 'activityHaoDraw10': activityHaoDraw(10); break;
    case 'activityArena': activityArena(); break;
    // 第四批
    case 'ancientAwaken': ancientAwaken(Number(el.dataset.id)); break;
    case 'assistantDraw': assistantDraw(); break;
    case 'assistantClaimTasks': assistantClaimTasks(); break;
    case 'assistantBreakthrough': assistantBreakthrough(); break;
    case 'assistantUpgradeTree': assistantUpgradeTree(); break;
    case 'modeChallenge': modeChallenge(el.dataset.mode); break;
    case 'frogBless': frogBless(); break;
    case 'linkageInvite': linkageInvite(); break;
    case 'rebirth': rebirth(); break;
    case 'mahjongPlay': mahjongPlay(); break;
    case 'unionCreate': unionCreate(); break;
    case 'unionDonate': unionDonate(); break;
    case 'unionBuildUp': unionBuildUp(Number(el.dataset.id)); break;
    case 'unionTreasure': unionTreasure(); break;
    case 'unionChallenge': unionChallenge(); break;
    case 'caveExplore': caveExplore(); break;
    case 'caveCollect': caveCollect(Number(el.dataset.idx)); break;
    case 'caveUpgrade': caveUpgrade(); break;
    case 'saveNow': saveNow(); addLog('已保存当前道途。', 'sys'); break;
    case 'exportSave': { const box = document.getElementById('savebox'); importText = JSON.stringify(state); box.value = importText; addLog('已导出存档到文本框。', 'sys'); break; }
    case 'importSave': { const box = document.getElementById('savebox'); try { const p = JSON.parse(box.value); if (!p || typeof p !== 'object') throw new Error('格式错误'); localStorage.setItem(SAVE_KEY, JSON.stringify(p)); location.reload(); } catch (e) { alert('导入失败：' + e.message); } break; }
    case 'reset': if (confirm('确定重置全部进度？此操作不可恢复。')) { localStorage.removeItem(SAVE_KEY); location.reload(); } break;
  }
  saveSoon(); renderAll();
}

// ---------- boot ----------
function boot() {
  loadState();
  // 离线挂机：每 2 秒 1 斧，最多 2 小时（3600 斧）
  const elapsed = Math.floor((Date.now() - (state.updatedAt || Date.now())) / 1000);
  if (elapsed > 60 && state.stats.chops > 0) {
    const n = Math.min(3600, Math.floor(elapsed / 2));
    if (n > 0) chopBatch(n);
  }
  if (!state.log.length) addLog('道途初启：仙树之下，你拾起一柄开天斧，开始了寻道之旅。', 'sys');
  renderAll();
  document.getElementById('tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return; currentTab = b.dataset.tab; renderAll();
  });
  document.getElementById('content').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; doAction(b.dataset.act, b);
  });
  document.getElementById('content').addEventListener('change', e => {
    const sel = e.target.closest('[data-role-mode]'); if (!sel) return;
    modeSetRole(sel.dataset.roleMode, Number(sel.value)); saveSoon(); renderAll();
  });
  setInterval(() => {
    if (state.autoChop) { chopOnce({ silent: false }); renderStatus(); renderLog(); if (['tree', 'equip', 'elixir', 'activity', 'cave'].includes(currentTab)) renderContent(); }
    else if (['elixir', 'cave'].includes(currentTab)) renderContent();
    saveNow();
  }, 1000);
  window.addEventListener('beforeunload', saveNow);
  if (!state.log.length) addLog('道途初启：仙树之下，你拾起一柄开天斧，开始了寻道之旅。', 'sys');
}
window.__XDDQ = {
  getState: () => state, chopOnce, chopBatch, summonPet, doBattle, battleStage, breakthrough,
  getStats, upgradeTree, buyShop, claimTask, equipFromBag, dismantleItem, enhanceItem, levelPet,
  togglePet, saveNow, fmt, SHOP_LIST, TASK_LIST, taskProgress, getExtraMods, yardLevel,
  // 拓展玩法
  summonSpirit, toggleSpirit, starSpirit, mountTrain, mountAdvance, toggleMountSkin, towerChallenge, towerAuto,
  elixirPlant, elixirForce, elixirHarvest, elixirCraft, elixirLevelUp, fishCast, yardUpgrade,
  destinyDraw, destinyChallenge, auctionDraw, gemDraw, gemEquip, gemMerge, talentDraw,
  magicLearn, magicUpgrade, treasureDraw, neidanDraw, neidanUpgrade, pupilRecruit, pupilTrain,
  careerSet, careerChallenge, starUp, buyStarItem, reikiUp, artifactDraw,
  activitySign, activityFund, activityRecall, activityHaoDraw, activityArena, renderAll, TABS,
  ancientAwaken, assistantDraw, assistantClaimTasks, assistantBreakthrough, assistantUpgradeTree,
  modeChallenge, modeSetRole, frogBless, linkageInvite, rebirth, mahjongPlay,
  unionCreate, unionDonate, unionBuildUp, unionTreasure, unionChallenge, caveExplore, caveCollect, caveUpgrade,
  getCombatStats, runBattle, enemyCombatStats, eqSecondary, getSpiritMods, getMountMods, getActiveSpiritSkills,
  setTab: (t) => { currentTab = t; renderAll(); return document.getElementById('content').innerHTML; }
};
boot();
})();
