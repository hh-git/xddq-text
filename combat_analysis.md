# 寻道大千 战斗机制分析与文字版实现说明

本文记录从原包（微信小游戏 `wx09a75a3a7bb79b59`，PC 微信缓存）中逆向分析出的战斗相关机制，以及这些机制在本地文字版 [textgame/game.js](textgame/game.js) 中的落地方式。所有文件名与常量均来自本工作区实际解包/解码产物。

## 1. 数据来源与证据

| 内容 | 来源文件 |
|---|---|
| 战斗表现/回放（客户端） | [split/script_modules/BattlePlayer.js](split/script_modules/BattlePlayer.js)、[BattlePets.js](split/script_modules/BattlePets.js)、[BattleSpirit.js](split/script_modules/BattleSpirit.js)、[BattleBuffCtrl.js](split/script_modules/BattleBuffCtrl.js)、[BattleUtil.js](split/script_modules/BattleUtil.js)、[BattleConfig.js](split/script_modules/BattleConfig.js) |
| 属性枚举与显示换算 | [split/script_modules/PlayerAttributeConfig.js](split/script_modules/PlayerAttributeConfig.js)、[PlayerAttributeMgr.js](split/script_modules/PlayerAttributeMgr.js)、[AttributeUtil.js](split/script_modules/AttributeUtil.js) |
| 技能被动 → 属性映射/成长公式 | [split/script_modules/SkillMgr.js](split/script_modules/SkillMgr.js) |
| 战斗上限与系数 | [decoded/db/GameConfigDB.json](decoded/db/GameConfigDB.json)（解码后的 `GameConfigDB`） |
| 技能/精怪/灵兽/座驾/道玉等 | [decoded/db/GameSkillDB.json](decoded/db/GameSkillDB.json)、`SpiritsDB`、`PetsDB`、`NewCloudLevelDB`、`GemstoneDB`、`PetsNeidanDB`、`TalentDB`、`MagicDB`、`MagicTreasureDB` 等 |
| 文字版实现 | [textgame/game.js](textgame/game.js)、[textgame/build_data.js](textgame/build_data.js) |

说明：内层战斗的完整服务端结算代码不在客户端包中。客户端 `BattlePlayer.beAttackResult` 接收并回放服务端下发的战斗结果字段：

```
mainAttackResult: { isHit, isCritical, isMagic, damage[], lifeSteal, stunRound,
                    energyMyChange, energyOtherChange, spiritAction, magicAction,
                    isParry, isArmorBreak, isImmune[] }
```

`isHit=false` 播放“闪避”，`isCritical` 播放暴击数字，`stunRound` 添加定身 buff，`beLifeSteal` 播放回血；`doHpValueChange` 先由护盾 `shieldCur` 吸收伤害，`isIgnoreShield` 可无视护盾；另外存在 `rockArmorCur`（岩石护甲层数）与 `hpLock/ghostHpLock` 锁血 buff。技能数值与属性公式由 `SkillMgr`、`GameConfigDB` 与各类 DB 定义，因此文字版按这些公开在客户端的属性/上限/技能规则重建了一个确定性的回合制战斗模型。

## 2. 原游戏属性体系（EAttributeEnum）

`PlayerAttributeConfig.js` 定义 `EAttributeEnum` 完整属性表。`PlayerAttributeMgr.GetAttributeDivisionByType` 表明显示换算：
- 攻击/生命/防御/身法 等基础属性：值本身（`÷1`）
- 绝大多数战斗属性（暴击、连击、闪避、击晕、反击、吸血、抗性、最终增伤等）：**值 ÷ 10 = 面板 %**，即数值单位为千分比（‰）。例如 200 = 20.0%。

文字版沿用该单位：内部按 ‰ 存储，面板 `pc(v) = (v/10).toFixed(1)+'%'`。

| 枚举值 | 属性 | 文字版内部键 | 说明 |
|---:|---|---|---|
| 1/2/3/4 | Attack/HP/Defense/Speed | atk/hp/def/spd | 四维基础属性 |
| 5/6/7/8/9/10 | 击晕/暴击/连击/闪避/反击/吸血 | stun/crit/combo/dodge/counter/lifesteal | 六项主动战斗属性 |
| 11~16 | 抗击晕/抗暴击/抗连击/抗闪避/抗反击/抗吸血 | rStun/rCrit/rCombo/rDodge/rCounter/rLifesteal | 六项抗性，削减对方对应触发概率 |
| 17~20 | 攻击/生命/防御/速度百分比 | atkPct/hpPct/defPct/spdPct | 百分比加总后乘基础属性 |
| 21/22 | 最终增伤/最终减伤 | finalAdd/finalReduce | 伤害最终乘区；最终减伤上限 70% |
| 23/24 | 暴伤追加/暴伤减免 | critDmgAdd/critDmgReduce | 加在暴击基础倍率上 |
| 25/26 | 治疗强化/治疗弱化 | treatAdd/treatReduce | 治疗技能乘区 |
| 27/28 | 强化灵兽/弱化灵兽 | petAdd/petReduce | 灵兽技能伤害乘区 |
| 29/30 | 全效果增伤/全抗性 | allAdd/allResist | 汇总进入最终增伤/减伤 |
| 31/32 | 连击伤害追加/减免 | dowAdd/dowReduce | 记录（当前版本并入连击衰减模型） |
| 35~40 | 格挡/抗格挡/破甲/抗破甲/护盾/抗护盾 | parry/…/breakArmor/… | 文字版实现破甲减防与护盾吸收；其余保留字段 |
| 41/42 | 连击相关加深/减免 | dowDouble/dowDoubleReduce | 记录字段 |
| 43~46 | 灵兽压制/抗压制、灵兽鼓舞/抗鼓舞 | petStifle/… | 并入灵兽技能乘区 |

## 3. 战斗上限与常量（GameConfigDB）

从 `GameConfigDB` 直接读取的原值：

| 参数 | 原值 | 文字版含义 |
|---|---:|---|
| `ATTRIBUTE_CRITICAL_CAP` | 1000 | 暴击率上限 100% |
| `ATTRIBUTE_EVASION_CAP` | 800 | 闪避率上限 80% |
| `ATTRIBUTE_STAN_CAP` | 800 | 击晕率上限 80% |
| `ATTRIBUTE_CONTINUE_CAP` | 1000 | 连击率上限 100% |
| `ATTRIBUTE_CONTINUE_DAMP` | 500 | 连击追加伤害衰减系数：每段追加 ×500/1000 = 50% |
| `ATTRIBUTE_ATKBACK_CAP` | 800 | 反击率上限 80% |
| `ATTRIBUTE_SUCKBLOOD_CAP` | 10000 | 吸血上限 1000% |
| `ATTRIBUTE_CRITICAL_DAMAGE_BASE` | 2000 | 暴击基础伤害倍率 200% |
| `ATTRIBUTE_DAMAGE_PROTECT_LIMIT` | 700 | 最终减伤上限 70% |
| `ATTRIBUTE_SPEED_VALUE` | 1 | 速度权重 |
| `ATTRIBUTE_BLOCK_LIMIT/PARAM` | 5000 / 100|300 | 格挡上限/参数（保留字段） |
| `PVP_ROUND_LIMIT` | 20 | PVP 回合上限 |
| `WILDBOSS_ROUND_LIMIT` | 15 | 世界 Boss 回合上限 |

## 4. 技能与被动属性映射（SkillMgr）

`SkillMgr.skillTypeToAttributeEnum` 将 `GameSkillDB.type` 映射到 `EAttributeEnum`：

- `1001→Attack_Percentage`、`1002→HP_Percentage`、`1003→Defense_Percentage`、`1004→Speed_Percentage`
- `1005→Stun`、`1006→CriticalHit`、`1007→DoubleAttack`、`1008→Dodge`、`1009→AttackBack`、`1010→LifeSteal`
- `1011~1016` → 六项抗性
- `1017→FinalAddDamage`、`1018→FinalReduceDamage`、`1019→AddCriticalDamage`、`1020→ReduceCriticalDamage`
- `1021/1022→AddTreatEffect/ReduceTreatEffect`、`1023/1024→AddPetEffect/ReducePetEffect`、`1025~1028→全效果/全抗性`
- `2001~2004→Attack/HP/Defense/Speed`（固定值）
- 其余 1029~1067 等映射见 `SkillMgr.js`

`getPassiveSkillAttList(skillId, lv, ratio)` 公式：

```
value = floor((base + (lv - 1) * upgrade) * (1 + ratio / 1000))
```

`textgame/build_data.js` 已把精怪 `SpiritsDB.passiveSkillList` 中每个被动的 `attrType`（枚举名）与 `upgrade` 写入 `data.js`，文字版 `spPassive()` 按 `p.value + p.upgrade*(lv-1)`（星级换算等级）计算并映射到 `ATTR_KEY`。

## 5. 各玩法对战斗的影响（文字版实现）

主函数：`getCombatStats()` 汇总所有系统；`getExtraMods()` 汇总除装备/精怪/座驾/灵兽以外的系统；`runBattle()` 执行战斗。

1. **境界**：`RealmsDB` 提供四维基础（4500 重）。
2. **装备**：每个部位先加基础攻/血/防/身法（`eqStats`），再按部位加副属性（`eqSecondary`，阶数 × 强化倍率 `1+0.12*lv`）：
   - 武器：暴击、破甲；头部：抗暴、抗晕；衣服：最终减伤、抗连击；鞋履：闪避、抗反击
   - 项圈：连击、抗闪避；腰带：反击、抗暴；护腕：连击、暴击；宝珠：击晕、抗晕
   - 法器：暴伤追加、吸血；秘宝：最终增伤、最终减伤；信物：全效果增伤、全抗性；傀儡：灵兽强化、灵兽弱化
3. **灵兽**：
   - 上阵灵兽基础四维（`petStats`）
   - 类型被动（`petSecondary`）：类型 1 连击、2 暴击、3 击晕、4 闪避、5 反击、6 吸血、7 抗暴；数值随品质/等级/星级成长
   - 主动技能：`GameSkillDB` 的 params 驱动伤害/治疗/下回合攻防增益/降防/击晕；灵兽伤害吃「强化/弱化灵兽」乘区，治疗吃「强化/弱化治疗」乘区
4. **精怪**：被动按 `GameSkillDB.type` 经 `SkillMgr` 映射直接加到对应属性（不再按名称猜测）；主动技能在战斗引擎中处理「第 N 回合获得属性」「每次被击叠加属性（上限）」「间隔 N 回合造成伤害/治疗/强化/降防/击晕」
5. **座驾**：阶数提供攻/血/防/身法百分比；`NewCloudLevelDB.basicResist` 转为六项抗性，`towardsResist` 转为最终减伤
6. **道玉**：`GemstoneDB.attrType` 直接映射 21 最终增伤 / 22 最终减伤 / 23 暴伤追加 / 24 暴伤减免 / 25 治疗强化 / 26 治疗弱化 / 27 灵兽强化 / 28 灵兽弱化 / 29 全效果增伤 / 30 全抗性
7. **内丹**：五行类型 1 暴击、2 连击、3 抗暴、4 吸血、5 击晕
8. **神通**：按 `MagicDB.type % 5` 分别附加暴击/连击/击晕/闪避/最终增伤，并加四维百分比
9. **法宝**：按品质/星级附加暴伤追加、最终增伤、四维百分比
10. **天赋**：按 `TalentDB.type` 循环附加暴击/连击/击晕/闪避/反击
11. **命牌·命书**：按 `bookId` 循环附加暴击/连击/击晕/闪避/反击/吸血/六抗/最终增伤；命书集齐另有四维百分比
12. **珍宝阁异宝**：按品相附加最终增伤/最终减伤/暴伤追加
13. **神器**：星级附加最终增伤/最终减伤/暴伤追加
14. **星图 / 灵脉**：星图附加暴击/连击；灵脉附加吸血/治疗强化
15. **庭院 / 门徒 / 职业 / 助手 / 妖盟 / 洞府 / 转世**：四维百分比外分别附加治疗强化与最终减伤、连击/闪避、职业类型副属性、随机副属性、抗性/最终减伤、最终增伤、最终减伤

## 6. 文字版战斗结算流程（runBattle）

1. 构造双方属性：玩家 `getCombatStats()`；敌人 `enemyCombatStats(name, boss, rr, mult)`（按 `rr` 与 boss 倍率生成四维，并给予基础六项触发率与抗性）。
2. 回合开始：取当回合攻/防（含上一回合技能给的 `pAtkNext/pDefNext/eDefNext`），随机小浮动 ±10%。
3. 身法高者先手；每回合双方各出手一次（除非被定身）。
4. 一次出手：
   - **闪避**：`min(800, max(0, 防御方.dodge − 攻击方.rDodge)) / 1000`，命中失败则日志显示闪避率并结束该次出手。
   - **连击**：`min(1000, (攻击方.combo − 防御方.rCombo)) / 1000` 判定追加一段；追加段伤害乘以 `CONTINUE_DAMP/1000 = 50%`（后续再乘）。当前文字版实现为最多追加 1 段。
   - **破甲**：`(breakArmor − 对方.breakArmorReduce)/1000` 最高 70% 防御削减。
   - **基础伤害**：`atk × (1 − def/(def + atk×2 + 10)) × (0.9~1.1)`
   - **暴击**：`min(1000, crit − 对方.rCrit)/1000`；倍率 = `(2000 + 攻击方.critDmgAdd − 防御方.critDmgReduce)/1000`
   - **最终乘区**：`×(1 + finalAdd − finalReduce)`，finalReduce 已按 70% 上限截断，乘区限制 0.1~5
   - **护盾**：先由 `shield` 吸收，剩余扣血（日志注明吸收量）
   - **吸血**：非灵兽技能伤害时，`(攻击方.lifesteal − 防御方.rLifesteal)/1000`（上限 10.0），按实际伤害回血，不超过生命上限
   - **击晕**：`min(800, stun − 对方.rStun)/1000`，命中后目标下回合被定身 1 回合
   - **反击**：目标存活且首次受击时，按 `(目标.counter − 攻击方.rCounter)/1000`（上限 80%）反击一次普通伤害
5. 双方行动后，依次结算灵兽主动技能（按 `cd` 轮转）与精怪主动技能（按 `getActiveSpiritSkills()` 解析后的触发类型）。
6. 任意一方生命 ≤0 结束；20 回合未结束按失败/超时返回；产出 `{win, lines, rounds}`，战斗日志逐条写入界面。

> 简化与保留：原客户端不包含服务端完整伤害公式，以上公式中的基础减防模型、敌人基础触发率、部分系统副属性映射（装备各部位、内丹五行、神通类型、天赋类型、命牌卷册等）为文字版按原属性枚举/上限重建的平衡方案，并非服务端逐字节复刻。格挡、连击伤害加深/减免等字段已解析保留，战斗中使用到破甲与护盾，其余在后续版本可继续细化。

## 7. 界面与验证

- 新增「战斗属性」标签页（`renderCombat`）：展示四维、九项百分比、六项主动战斗属性与六项抗性、最终增伤/减伤、暴击伤害、暴伤追加/减免、治疗与灵兽修正、破甲/抗破甲，以及原游戏上限与战斗流程说明。
- [textgame/test_sim6.js](textgame/test_sim6.js) 验证：
  - 初始四维有效
  - 武器副属性（暴击/破甲）计入面板
  - 精怪被动按 GameSkillDB.type 映射为 Stun
  - 灵兽类型被动映射为 crit
  - 道玉按 attrType 21 映射增伤道玉
  - 座驾 basicResist/towardsResist 提升抗暴与最终减伤
  - 15 场战斗中日志实际出现 暴击/连击/闪避/击晕/吸血
  - 灵兽/精怪主动技能触发
  - 战斗属性页渲染正常（全部 PASS）
- 既有 `test_sim.js`、`test_sim2.js`（80 轮长线模拟）、`test_sim3.js`~`test_sim5.js` 全部通过，`node --check game.js` 通过。
