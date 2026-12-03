# 16 大全品类游戏 UI 布局矩阵（覆盖 90%+ Steam / iOS / Poki 市场）

> 本文为 `game-ui-guide` v3.0 全品类蓝图研究底稿（第 6 篇 / 共 6 篇）。将覆盖 Steam、iOS App Store 与 Poki 网页游戏 90%+ 上线作品的 **16 大核心品类**，逐一映射为可执行的「界面流转图（Screen-Flow Graph）」「HUD 占比硬预算」「输入拓扑结构」与「推荐视觉风格家族」。
> 配套阅读：[权威参考库与核心法则](01-ui-databases-and-core-laws.md) · [四大战斗原型与三大背包蓝图](03-genre-combat-and-inventory-blueprints.md) · [八大视觉风格 Token 规范](04-eight-visual-art-styles-and-skin-tokens.md) · [Steam/iOS/Poki 平台规范](05-steam-ios-poki-platform-flows.md)

---

## 1. 16 大品类全局总览矩阵

| # | 游戏品类 | 标杆作品 | 主分发平台 | HUD 占比预算（常态 / 峰值） | 核心输入拓扑 | 推荐风格家族（见 `04`） |
|---:|---|---|---|---:|---|---|
| 1 | **ARPG（动作角色扮演）** | *Diablo IV*, *Hades*, *Stoneshard* | Steam / Deck | `8–12%` / `14%` | KBM 技能热键 + 拖拽 / 手柄肩键+径向轮 | 暗黑哥特 / HD 像素 |
| 2 | **JRPG（回合制角色扮演）** | *Octopath*, *Sea of Stars*, *Persona 5* | Steam / Deck / 主机 | `7%` / `16%` | D-Pad 焦点树 / 四功能键直映 | HD 像素 / 动能波普 |
| 3 | **Tactical SRPG（战术战棋）** | *Into the Breach*, *Tactics Ogre* | Steam / Deck / iOS | `11%` / `19%` | 棋盘格吸附焦点 + 悬停预测卡 | 极简战术 / HD 像素 |
| 4 | **Deckbuilder / Survivors（卡牌/幸存者）** | *Slay the Spire*, *Balatro*, *Vampire Survivors* | Steam / iOS / Web | `8%` / `18–20%` | 扇形拖拽 / 单摇杆自动战斗 + 3 选 1 升级卡 | 动能波普 / HD 像素 |
| 5 | **FPS / Hero Shooter（第一人称/英雄射击）** | *Apex Legends*, *Valorant*, *Overwatch* | Steam / 主机 | `7–10%` / `13%` | 中心准星微弧 + 外周血弹 + 语音/标记轮盘 | 科幻全息 / 极简战术 |
| 6 | **Survival Crafting（生存建造）** | *Valheim*, *Subnautica*, *Minecraft* | Steam / Deck | `9–12%` / `16%` | 底部 8–10 格快捷栏 + 左右双容器分栏 + 环状生理仪表 | 暗黑哥特 / 科幻全息 |
| 7 | **City-Builder / Factory / TD（城建/工厂/塔防）** | *Factorio*, *Cities: Skylines*, *Bloons TD* | Steam / iOS / Web | `14–18%` / `22%` | 顶部资源滚动条 + 底部建造分类坞 + 网格虚影与射程预览 | 极简战术 / 手绘暖纸 |
| 8 | **MOBA / Mobile Action（手游动作/MOBA）** | *Wild Rift*, *Honor of Kings*, *Brawl Stars* | iOS / Android 横屏 | `12–16%` / `18%` | 左浮动虚拟摇杆 + 右拇指弧技能轮 + 拖拽取消区 | 现代二次元 / 糖果高光 |
| 9 | **Gacha Live-Ops（长线抽卡商业手游）** | *Genshin Impact*, *Star Rail*, *Arknights* | iOS / Steam / 跨端 | `8–12%` / `16%` | 竖屏 5 栏拇指坞 / 横屏毛玻璃轮盘 + 抽卡与双轨通行证 | 现代二次元 / 极简战术 |
| 10 | **Poki / Arcade / Hypercasual（即玩街机）** | *Subway Surfers*, *Temple Run*, *Poki 头部* | Poki Web / iOS 竖屏 | **`< 7%`** / `9%` | 0-Click 即玩 + 纯图标顶栏 + 单指滑/点击 | 糖果高光 / 动能波普 |
| 11 | **Cozy Farming / Sim（治愈种田模拟）** | *Stardew Valley*, *Animal Crossing*, *Spiritfarer* | Steam / Deck / iOS | `6–9%` / `11%` | 底部工具栏 + 右上时钟天气 + 免搬运直读背包制造 | 手绘暖纸 / HD 像素 |
| 12 | **Metroidvania / Platformer（银河城/平台跳跃）** | *Hollow Knight*, *Celeste*, *Dead Cells* | Steam / Deck / 主机 | **`4–8%`** / `10%` | 纯零延迟动作键 + 极简左上血格 + 独立房间格子大地图 | HD 像素 / 暗黑哥特 |
| 13 | **Fighting（格斗游戏）** | *Street Fighter 6*, *Guilty Gear Strive* | Steam / 主机 | `9–12%` / `14%` | 对称顶部双血条 + 底部超杀能量槽 + 零干扰中景舞台 | 动能波普 / 极简战术 |
| 14 | **Racing / Sports（竞速/体育）** | *Forza Horizon*, *Mario Kart*, *Rocket League* | Steam / 主机 / iOS | `8–11%` / `13%` | 右下仪表盘/氮气弧 + 左上圈数排名 + 赛道样条小地图 | 极简战术 / 科幻全息 |
| 15 | **Visual Novel / Detective（视觉小说/推理）** | *Ace Attorney*, *Disco Elysium*, *Pentiment* | Steam / Deck / iOS | `18–25%`（对话态） | 底/侧文本框 + 快捷工具条（回看/跳过已读/快存）+ 线索板 | 手绘暖纸 / 动能波普 |
| 16 | **Idle / Incremental（放置/数值增量）** | *Cookie Clicker*, *Melvor Idle*, *AFK Journey* | iOS 竖屏 / Web / Steam | `25–35%`（控制台态） | 顶部大数每秒产出 + `1×/10×/MAX` 批量升级表 + 离线收益弹窗 | 糖果高光 / 极简战术 |

---

## 2. 十六大品类详细界面流转图与工程蓝图

> 注：品类 `#1 ARPG`、`#2 JRPG`、`#3 Tactical SRPG`、`#4 Deckbuilder` 的战斗与背包深度细节已在 [03-genre-combat-and-inventory-blueprints.md](03-genre-combat-and-inventory-blueprints.md) 拆解，本节补充其全流程流转与其余 **12 个新增品类** 的量化蓝图。

### 组 A：核心 RPG 与构筑类（#1 – #4）

1. **ARPG（动作角色扮演）**
   - **Screen-Flow**：`Title` → `CharCreate (纸娃娃)` → `Hub/Overworld (≤12% HUD)` ⇄ `Dungeon Combat (Ghost Bar + 战利品光柱)` → `Inventory/Paperdoll/StatDelta` ⇄ `SkillTree/Crafting` → `Boss Settlement (4-Beat)`。
   - **专属焦点**：高掉落频率下的**地面物品过滤标签（Loot Filter）**与无停顿快捷对比；手柄必须配 8 扇区径向轮盘兜底快捷药水/卷轴。

2. **JRPG（回合制角色扮演）**
   - **Screen-Flow**：`Title` → `Overworld Exploration` ⇄ `Battle Transition (切镜演出)` → `Turn Combat (Timeline + Command + Party)` → `4-Beat Exp/LevelUp Settlement` → `Town Shop / NPC Dialogue / Journal`。
   - **专属焦点**：切入/退出战斗转场控制在 `350–500ms`（过长会导致百场遇敌烦躁）；支持自动战斗（Auto）与 `2×` 演出加速键。

3. **Tactical SRPG（战术战棋）**
   - **Screen-Flow**：`World Map / Campaign` → `Pre-Battle Formation (布阵与换装)` → `Grid Battle (Forecast + Terrain + Threat Toggle)` → `Chapter Debrief` → `Unit Roster / Class Tree`。
   - **专属焦点**：布阵页必须允许直接点选敌军查看其技能与射程；战中「敌方全体威胁范围开关（Danger Zone Toggle）」是刚需快捷键。

4. **Deckbuilder & Survivors（卡牌构筑 / 吸血鬼幸存者）**
   - **Screen-Flow**：`Title` → `Run Setup (角色/难度/种子)` → `Node Map (分支路线)` ⇄ `Card/Wave Combat` → `3-Choice Draft Reward (卡牌/武器三选一)` → `Shop / Campfire / Event` → `Run Summary (含 280–350ms 跳过锁防误触无尽)`。
   - **Survivors 专属细节**：满屏割草时 **HUD 严守 `≤ 8%`**——仅保留顶部全宽极细经验条（`6px` 高）+ 顶部居中倒计时/击杀数 + 左上 `6+6` 迷你武器/被动槽；升级三选一瞬间冻结战斗时间并弹出高对比三联卡（标注 `NEW` 或 `Lv.3 → Lv.4` 差值 + 右下角重随 `Reroll` / 封印 `Banish` 次数）。

---

### 组 B：射击、生存与策略建造类（#5 – #7）

5. **FPS / Hero Shooter（第一人称 / 英雄射击）**
   - **Screen-Flow**：`Lobby (组队/英雄选择)` → `Loadout / Hero Pick (倒计时锁人)` → `Match HUD` ⇄ `Tab Scoreboard Overlay (按住显示、松开即关)` → `Killcam / Spectate` → `POTG & Match Stats`。
   - **区域与量化规范**：
     - **中心视锥（`±10%` 屏宽内）**：动态扩散准星 + 受击 `360°` 弧形方向箭（显示 `450ms`）+ 击中交叉标记（Hitmarker：白普通 / 红暴击 / 金击杀）+ 换弹/过热微细弧条（无需低头看右下）；
     - **四角锚点（总占比 `7%–10%`）**：左下护甲+血条（分段格每格 `25 HP` 一眼读数），右下主/副武器大号剩余弹药（余弹 `< 25%` 染橙红脉冲），底部居中 2–3 个英雄技能 + 大招充能百分比圆环，右上击杀播报（Kill Feed，上限 `4` 条，每条 `5s` 淡出）；
     - **无声协作**：中键/肩键唤出 **6–8 扇区情境标记轮盘（Ping Wheel）**（敌人/集合/缺弹/防御），彻底替代开麦门槛。

6. **Survival Crafting（生存与基地建造）**
   - **Screen-Flow**：`Title / Server Browser` → `World HUD` ⇄ `Split Inventory & Container (背包+箱子/工作台双栏)` ⇄ `Blueprints / Build Mode (3D 吸附蓝图)` → `Death Corpse Run Map`。
   - **区域与量化规范**：
     - **底部居中 8–10 格快捷栏**（含耐久度细条，低于 `20%` 泛红警告）；
     - **左下生理生存仪表簇**：血量、耐力、饥饿、口渴、体温/氧气采用**环形图标进度圈**而非 5 条长条（大幅压缩面积，常态保持 `≤ 10%`，满状态自动降不透明度）；
     - **左右双容器分栏（Split-Crate UI）**：打开箱子/篝火时左栏显示玩家背包、右栏显示容器，强制标配 **`一键存入同类（Quick Stack）`**、**`全部拿取（Take All）`** 与 `Shift+Click` 秒转移，消灭 90% 重复搬砖拖拽；
     - **建造模式切换**：进入建造时自动隐藏战斗技能栏，右下弹出紧凑操作键位卡（`[R] 旋转 / [G] 开关吸附 / [X] 拆除`）并在 3D 虚影旁实时显示缺料红标。

7. **City-Builder / Factory / Tower Defense（城建 / 工厂自动化 / 塔防）**
   - **Screen-Flow**：`Main Menu` → `Map / Scenario Select` → `Live Sandbox Canvas (常驻管理控制台)` ⇄ `Tech Tree / Logistics Overlay` → `Wave / Milestone Report`。
   - **区域与量化规范（允许稍高占比 `14%–18%`，但中央建设画布必须 `≥ 72%`）**：
     - **顶部全宽资源滚动条（Top Resource Ticker，高 `4.5%–5.5%`）**：依次排列核心资源存量 + **净流速差值**（如 `⚡ 电力 +42/s` 绿、`🪵 木材 -8/s` 红预警）+ 右上游戏倍速控制（`⏸ 暂停 / 1× / 2× / 3×`）；
     - **底部建造分类坞（Bottom Build Dock，宽 `52%–64%` × 高 `11%–13%`）**：两级扁平结构——下排大类图标 Tab（道路/产能/防御塔/装饰），上排横向可滚动建造卡片（悬停显示成本、耗电与快捷键）；
     - **网格放置虚影与范围预览（Placement Ghost & Range Ring）**：拖出建筑/防御塔瞬间，地图叠加合法绿格/冲突红格、精确圆形射程半径、供电/物流连接虚线与相邻协同加成预览（如 `+20% 相邻加成`）；
     - **右侧可收起实体检视器（Entity Inspector，宽 `18%–22%`）**：选中单座塔/工厂时滑出，提供升级（含前后属性差值）、目标优先级切换（`最前 / 最强 / 残血 / 最近`）、开关机与拆除（带返还比例提示）。

---

### 组 C：移动商业化与即玩轻度类（#8 – #10）

8. **MOBA / Mobile Action（手游动作 / MOBA）**
   - **Screen-Flow**：`Lobby` → `Matchmaking Ready Check (15s 确认环)` → `Draft / Ban-Pick` → `Arena Match HUD` → `MVP / KDA Settlement`。
   - **区域与量化规范**：
     - 左上微型小地图（支持单指点击小地图切镜头 + 信号拖拽标记）+ 顶部居中比分/击杀/经济差；
     - 左下浮动虚拟摇杆（半径 `60pt`）+ 右下拇指弧技能轮（主攻 `68pt` + 3 主动技 `48pt` + 闪现/召唤师技 + 拖拽至右上取消施法靶）；
     - **智能快捷出装**：金币足够购买预设核心装备时，右侧边缘弹出单格脉冲快捷购买钮，点一下即可完成购买，全程无需打开全屏商店中断走位。

9. **Gacha Live-Ops（长线抽卡商业手游）**
   - **Screen-Flow**：`Title / Patch Download` → `Main Lobby (3D 看板角色 + 5 栏底坞)` ⇄ `{Banner Gacha (十连光柱) | Roster & Relic Gear | Dual-Track Battle Pass | Daily Quests | Event Hub}` → `Stage Combat` → `Sweep / Reward Claim`。
   - **专属焦点**：详见 [05-steam-ios-poki-platform-flows.md](05-steam-ios-poki-platform-flows.md) §3.2——严控主城入口密度（活动折叠进单一 `活动中心` 入口，避免主屏贴满 15 个图标变成“牛皮癣”）、体力回满精确倒计时、抽卡概率与保底计数透明直达。

10. **Poki / Arcade / Hypercasual（网页即玩 / 超休闲街机）**
    - **Screen-Flow**：`0-Click Live Playable Title` ──首击`gameplayStart()`──▶ `Hyper-Clean Run (<7% HUD)` ──结束`gameplayStop()`──▶ `Instant Retry + Ethical 2× Rewarded + Skin Progress Bar`（循环回到 Run，全程零二级菜单）。
    - **专属焦点**：详见 [05-steam-ios-poki-platform-flows.md](05-steam-ios-poki-platform-flows.md) §4——3 秒内必入核心操作，纯图标顶栏，激励按钮带视频图标且禁用绿色，提供同等清晰的免费直领与秒重开路径。

---

### 组 D：治愈模拟、平台动作与垂直专项类（#11 – #16）

11. **Cozy Farming / Sim（治愈种田 / 模拟经营）**
    - **Screen-Flow**：`Title` → `Farm/Town Exploration` ⇄ `{Inventory/Crafting (免搬运直读背包) | NPC Social/Gift | Shop}` → `End-of-Day Sleep Ledger (日终账单与技能分支选择)`。
    - **区域与量化规范**：探索态 HUD `6%–9%`（底部 12 格紧凑工具栏 + 右上暖色日期/时间/天气/金币卡 + 右下仅在劳作时浮现的细长体力/血条）；所有面板采用暖纸手作风格 + 低压柔和音效，绝不制造紧迫红字告警。

12. **Metroidvania / Platformer（银河恶魔城 / 平台跳跃）**
    - **Screen-Flow**：`Title` → `Seamless Exploration & Combat (极简 4%–8% HUD)` ⇄ `Room-Grid Minimap / Full Map (自动染色已探索房间 + 自定义图钉标记未开锁门)` ⇄ `Charm/Relic Bench (篝火/长椅切换构筑)`。
    - **区域与量化规范**：战斗中**极度克制**——仅左上角放离散心格/面具格（如 *Hollow Knight* 5–9 格，碎裂带物理飞散特效）+ 灵魂/充能球，其余 `92%+` 屏幕 100% 留给精准跳跃平台与敌人起手帧；大地图必须支持玩家手工插放 `4–6` 种颜色图钉（标记「需要二段跳」「需要冲刺」的回头路）。

13. **Fighting（格斗游戏）**
    - **Screen-Flow**：`Title` → `Character Select (双人对称光标 + 配色/操控模式选择)` → `VS Splash Loading` → `Round Fight HUD` → `Instant Rematch / Return to Training`。
    - **区域与量化规范**：
      - **顶部绝对对称布局（高 `10%–11%`）**：中央 `99` 大号倒计时器，左右镜像对称双血条（向中间或向两侧消耗 + 鲜明红/白滞后连段扣血预览段）+ 回合胜场点标 + 防御槽/驱动槽；
      - **底部对称超杀能量条（Super Meter，高 `5%–6%`）**：分格数字（`Lv.1 / 2 / 3`）满格强高亮闪动；
      - **侧边连段播报**：左/右中上动态跳出 `12 HITS / 3480 DMG` + `COUNTER! / PUNISH!` 语义飞字（`40ms` 内极速弹出，绝不遮挡两位角色交锋躯干）；训练模式额外提供底部实时输入指令历史带与帧数优势条（`+3F` 绿 / `-5F` 红）。

14. **Racing / Sports（竞速 / 体育竞技）**
    - **Screen-Flow**：`Title` → `Car/Team Garage & Tuning` → `Track/Match Select` → `Race HUD` → `Podium & Lap Telemetry`。
    - **区域与量化规范**：
      - **屏幕中央水平线以上 `60%` 绝对清空**（保障远方弯道顶点 Apex 视野）；
      - **右下角紧凑仪表盘（宽 `16%` × 高 `18%`）**：弧形转速表（红线换挡区闪烁提示）+ 超大等宽时速/档位数字 + 氮气/动能回收弧条（或部分竞速游戏做进车尾叙事内 Diegetic 贴片）；
      - **左上角**：排名大号数字（`3 / 12`）+ 圈数（`LAP 2/3`）+ 单圈计时与分段差值（`-0.42s` 绿 / `+0.18s` 红）；
      - **左下角**：高对比简化赛道样条小地图（仅高亮本车箭标与前/后紧邻对手点），前方急弯前 `1.5s` 在中上短暂弹出弯道方向提示箭。

15. **Visual Novel / Detective（视觉小说 / 推理解谜）**
    - **Screen-Flow**：`Title` → `Story Viewport (立绘+对话框+快捷工具条)` ⇄ `{Backlog 历史回看 | Clue Board / Evidence Courtroom 证据指证 | Route Flowchart 路线分支图 | Save/Load Slots}` → `Ending Gallery`。
    - **区域与量化规范**：
      - 底部文本框占屏高 `22%–26%`（或 *Disco Elysium* 右侧竖栏叙事卷轴宽 `32%`），背板不透明度用户可调（默认 `78%–88%`）；
      - **VN 必配六大快捷条（紧贴对话框底边）**：`Auto 自动`、`Skip 仅跳过已读文本（严禁跳过未读！）`、`Log 历史回看（支持点击重听语音或回跳节点）`、`Hide UI 隐藏界面截屏`、`Q.Save 快存`、`Q.Load 快读`；
      - 推理游戏额外提供「证物指证双栏」与「关联线索连线板（Clue Web）」，未解谜题支持渐进式提示开关防卡关。

16. **Idle / Incremental（放置 / 数值增量）**
    - **Screen-Flow**：`Launch` → `Offline Earnings Summary Modal (离线收益结算弹窗，支持一键领取/可选激励翻倍)` → `Primary Production Console (常驻主界面)` ⇄ `{Upgrades / Generators | Automation / Research | Prestige / Rebirth 转生确认}`。
    - **区域与量化规范**：
      - **顶部巨幅产出看板（高 `14%–16%`）**：超大等宽主货币大数（支持 `1.24M / 4.82B / 1.05e18` 科学计数法切换，防止长数字抖动换行）+ 每秒净产出（`+4.25K / sec`）；
      - **购买倍率切换器（Buy Multiplier Pill）**：固定置顶于升级列表上方，提供 **`1× / 10× / 100× / NEXT（至下一里程碑）/ MAX`** 一键切换，每行实时重算总价与预计增量（`+18% DPS`）；
      - **转生/重置守卫（Prestige Gate）**：明确并排对比「重置将失去什么（红）」与「将永久获得多少转生币与全局倍率（绿，如 `×1.0 → ×3.4`）」，按钮强制使用 `Hold-to-Confirm 750ms` 防止数小时进度误清。

---

## 3. 30 秒新项目 UI 架构选型决策树

团队立项或 AI 规划新游戏 UI 时，按以下 4 步即可在 30 秒内锁定完整技术方案：

1. **定平台硬边界（选 `05` 规范）**：
   - `Steam / Deck` → 锁 `1280×800` 字高 `≥ 12px` + 手柄全焦点树 + 超宽屏居中钳制；
   - `iOS 手游` → 锁非对称灵动岛 `59pt` / Home 条 `34pt` + `44×44pt` 触控热区；
   - `Poki 网页` → 锁 0-Click 活态首屏 + `< 7%` 局内 HUD + SDK 生命周期 + 激励禁绿令。
2. **定品类骨架（查本篇 §1–§2）**：对照 16 大品类取定 Screen-Flow 图、HUD 占用上限与输入拓扑。
3. **定视觉皮肤 Token（选 `04` 八大风格之一）**：生成统一 JSON Token，确认亮/暗主题对比度均过 WCAG AA（`≥ 4.5:1`）。
4. **定十屏与底层架构（落 `02` + `03`）**：接入 `UIScreenRouter` 5 层栈、Focus Memory、二阶阻尼弹簧、真实时间 Ghost Bar 与四拍两段式结算跳过锁。
