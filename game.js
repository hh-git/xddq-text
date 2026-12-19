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
function spPassive(tm, inst) {
  if (!tm.passives || !tm.passives.length) return { name: '攻击', value: 10 };
  const p = tm.passives[(inst.passive || 0) % tm.passives.length];
  return { name: p.name, value: Math.round(p.value * (1 + 0.15 * (inst.star || 0)) * 10) / 10 };
}
function getSpiritMods() {
  const m = { atkPct: 0, hpPct: 0, defPct: 0, spdPct: 0, crit: 0, combo: 0, stun: 0, dodge: 0, counter: 0, lifesteal: 0, dmgUp: 0, dmgDown: 0, petBoost: 0, healBoost: 0, critDmg: 0 };
  for (const id of state.activeSpirits) {
    const inst = state.spirits[id], tm = SPIRIT_BY_ID.get(id); if (!inst || !tm) continue;
    const p = spPassive(tm, inst), v = p.value;
    switch (p.name) {
      case '攻击': m.atkPct += v; break; case '生命': m.hpPct += v; break; case '防御': m.defPct += v; break; case '敏捷': m.spdPct += v; break;
      case '暴击': m.crit += v; break; case '连击': m.combo += v; break; case '击晕': m.stun += v; break; case '闪避': m.dodge += v; break;
      case '反击': m.counter += v; break; case '吸血': m.lifesteal += v; break; case '最终增伤': m.dmgUp += v; break; case '最终减伤': m.dmgDown += v; break;
      case '强化灵兽': m.petBoost += v; break; case '强化治疗': m.healBoost += v; break; case '强化暴伤': m.critDmg += v; break;
    }
  }
  return m;
}
function getMountMods() {
  const c = CLOUD_BY_ID.get(state.mount.id), st = state.mount.stage || 1;
  return { atkPct: st * 5 + (c ? c.primAttack : 0), hpPct: st * 5, defPct: st * 4, spdPct: st * 1 };
}
function getStats() {
  const b = D.realms[state.realm];
  const out = { atk: b.atk, hp: b.hp, def: b.def, spd: b.spd };
  for (const k of Object.keys(state.equipped)) {
    const inst = state.equipments.find(e => e.uid === state.equipped[k]); if (!inst) continue;
    const s = eqStats(inst); out.atk += s.atk; out.hp += s.hp; out.def += s.def; out.spd += s.spd;
  }
  for (const id of state.activePets) {
    const inst = state.pets[id]; if (!inst) continue;
    const s = petStats(inst); out.atk += s.atk; out.hp += s.hp; out.def += s.def; out.spd += s.spd;
  }
  const sm = getSpiritMods(), mm = getMountMods();
  out.atk *= 1 + (sm.atkPct + mm.atkPct) / 100;
  out.hp *= 1 + (sm.hpPct + mm.hpPct) / 100;
  out.def *= 1 + (sm.defPct + mm.defPct) / 100;
  out.spd *= 1 + (sm.spdPct + mm.spdPct) / 100;
  out.power = out.atk * 2 + out.hp * 0.6 + out.def * 4 + out.spd * 2;
  return out;
}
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
  let pool = D.pets.filter(p => p.quality === quality);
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
function battleStage(stageId, collect) {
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

// ---------- render ----------
const TABS = [
  ['tree', '仙树伐木'], ['equip', '装备'], ['pet', '灵兽'], ['adv', '冒险'],
  ['realm', '境界渡劫'], ['shop', '坊市'], ['tasks', '任务'], ['codex', '图鉴'], ['save', '设置']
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
  nav.innerHTML = TABS.map(([k, label]) => `<button data-tab="${k}" class="${currentTab === k ? 'active' : ''}">${label}</button>`).join('') +
    `<div class="hint">自动伐木：<b>${state.autoChop ? '进行中' : '已停'}</b><br>存档自动保存</div>`;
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
  setInterval(() => {
    if (state.autoChop) { chopOnce({ silent: false }); renderStatus(); renderLog(); if (currentTab === 'tree' || currentTab === 'equip') renderContent(); }
    saveNow();
  }, 1000);
  window.addEventListener('beforeunload', saveNow);
  if (!state.log.length) addLog('道途初启：仙树之下，你拾起一柄开天斧，开始了寻道之旅。', 'sys');
}
window.__XDDQ = {
  getState: () => state, chopOnce, chopBatch, summonPet, doBattle, battleStage, breakthrough,
  getStats, upgradeTree, buyShop, claimTask, equipFromBag, dismantleItem, enhanceItem, levelPet,
  togglePet, saveNow, fmt, SHOP_LIST, TASK_LIST, taskProgress
};
boot();
})();
