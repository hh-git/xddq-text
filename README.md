# 寻道大千 · 文字版（xddq-text）

用微信小游戏《寻道大千》（`wx09a75a3a7bb79b59` v4.3.00）拆包数据复刻的**离线文字修仙游戏**。纯 HTML/CSS/JS，无外部依赖，打开 `index.html` 即可游玩。

![仙树伐木](screenshots/shot_tree2.png)

## 快速开始

- 直接双击打开 `index.html`（推荐 Chrome / Edge）。
- 或本地起一个静态服务器：`npx serve .` / `python -m http.server 8000`。

## 玩法与系统

| 系统 | 说明 |
|---|---|
| 仙树伐木 | 点击「落斧一次」或开启自动伐木（1 次/秒），获得修为、灵石、仙桃、装备与稀有材料；仙树等级决定掉落装备阶数。离线最多结算 2 小时（3600 斧）。 |
| 装备 | 12 个部位（武器/头部/衣服/鞋履/项圈/腰带/护腕/宝珠/法器/秘宝/信物/傀儡），每部位 160 阶，名称取自 `EquipmentDB`。自动替换并分解旧装备，可用灵石+昆仑铁强化至 +15。 |
| 灵兽 | 消耗御灵石召唤（品质权重取自 `GameConfigDB.PET_QUALITY_WEIGHT`），重复灵兽吞噬升星，最多 3 只上阵。战斗中间隔若干回合释放主动技能，技能/倍率/描述取自 `GameSkillDB`（伤害、治疗、增益、击晕、减防）。 |
| 冒险 | 3700 关、59 章，怪物与关卡来自 `GameStageDB` / `MonstersDB` / `MonstersLevelDB`；20 回合自动战斗，随机速度顺序、暴击、灵兽技能。 |
| 境界渡劫 | 4500 重境界，名称、描述、基础攻/血/防/身法取自 `RealmsDB`；修为足够即可突破。 |
| 坊市 | 采用 `GameShopDB` 中可用游戏内货币结算的商品（仙玉/灵石兑换仙桃、灵兽果、御灵石、净瓶水、召唤令等）。 |
| 任务 | 采用 `GameTaskDB` 中可实现的成长任务（锤炼、通关、装备、分解、仙树、灵兽、精怪、镇妖塔），可领取奖励。 |
| 图鉴 | 灵兽、装备模板、境界、283 个系统一览（`SystemInfoDB`）。 |
| 存档 | 自动保存在浏览器 localStorage（键 `xddq_text_save_v2`）；设置页支持导出/导入存档与重置。 |

![灵兽](screenshots/shot_pet.png)

## 数据

`data.js` 由 `tools/build_data.js` 从解包解码后的原游戏数据生成（约 4 MB），内嵌在页面中：

- 4500 重境界、1920 件装备模板、93 只灵兽、83 只精怪、8068 个物品、3700 关冒险、1800 层镇妖塔、69 个座驾皮肤及其 19 阶成长表、176 个技能（灵兽 / 精怪）、384 个成长任务、40 个坊市商品、283 个系统图鉴。
- 数据来源：PC 微信 wxapkg（V1MMWX 解密）→ 核心 script 包（2483 个业务模块）→ 解码 `AllJson*` 静态 DB（二次 XOR1）、`12345`+XOR1 TextAsset、140 个 proto / 1171 条协议消息。

> 本仓库只包含可运行的游戏与数据；原游戏代码/资源不在仓库中。

## 目录结构

```
index.html / style.css / game.js   游戏本体（原生 JS，单文件逻辑）
data.js                            内嵌游戏数据
tools/build_data.js                从 decoded/db + decoded/json 重新生成 data.js
tests/                             无头模拟与 Edge CDP 界面测试
screenshots/                       界面截图
```

## 测试

```bash
node tests/test_sim.js     # 核心循环模拟：砍树/升级/突破/战斗/灵兽/任务/商店
node tests/test_sim2.js    # 长线 80 轮成长模拟
node tests/test_ui.js      # 需要本机 Edge + Node 22+（内置 WebSocket），真实点击验证界面
```

`tests/test_ui.js` 默认使用 Windows 上的 Edge，路径可用环境变量 `EDGE_PATH` 覆盖。

## 重新生成 data.js

将解码后的数据放到 `decoded/db/*.json` 与 `decoded/json/*.txt`（由原包解包/解码脚本产出），然后：

```bash
XDDQ_ROOT=/path/to/decoded-parent node tools/build_data.js
```

默认 `XDDQ_ROOT` 为仓库根目录，`XDDQ_OUT` 默认也是仓库根目录。

## 说明与后续

- 战斗与数值为文字版重制：境界/装备掉落/关卡/技能名称与描述/奖励取自原包数据，具体公式为适配文字版的简化平衡。
- 结算、冷却、活动等联网/时间系统未实现。
- 规划中：精怪主动技能完整接入战斗、座驾与镇妖塔界面、更多原包系统（神通、内丹、法宝、妖盟）。
