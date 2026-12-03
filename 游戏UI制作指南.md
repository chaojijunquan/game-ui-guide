# 游戏 UI 制作指南（v3.5 全品类满贯实战手册）

> 2026-12 v3.5 满贯版。面向独立游戏开发者与 AI 编程助手的**全市场通用游戏 UI 工程教科书**——覆盖 **12 大交互页签（22 种实机可玩布局，100% 覆盖 16 大品类）× 全部 8 套实时程序化美术风格 × Steam PC / Steam Deck (`16:10`) / iOS 灵动岛 / Poki 网页全生态**，配备可执行蓝图生成器 `generate_blueprint.py` 与 `U1–U10` 客观取证验收门禁。
>
> 在线动手试玩 **12 页签（22 种布局）× 8 套美术风格 × 5 平台视口**交互实验室：[**▶ 在线试玩 Game UI Lab v3.5**](https://chaojijunquan.github.io/game-ui-guide/)（[本地源码](demo/pixel-ui-lab.html)）

<img src="images/gif00-hero-showcase.gif" alt="游戏 UI v3.0 全生命周期演示：标题菜单、创角与纸娃娃换装、探索与多品类战斗、顿帧解耦残影血条、四拍结算与多平台风格切换" width="100%">

---

## 目录

1. [第 1 章 · 全游 UI 架构、五层界面栈与视觉动线 / 遮挡预算](#第-1-章--全游-ui-架构五层界面栈与视觉动线--遮挡预算)
2. [第 2 章 · 六大游戏品类 UI 布局矩阵与范式选型](#第-2-章--六大游戏品类-ui-布局矩阵与范式选型)
3. [第 3 章 · 入口三联：开始标题、选项设置中心与角色创建构筑台](#第-3-章--入口三联开始标题选项设置中心与角色创建构筑台)
4. [第 4 章 · 探索主界面与四大战斗界面范式](#第-4-章--探索主界面与四大战斗界面范式)
5. [第 5 章 · 核心系统深水区：三大背包范式、8–10 装备槽、分层纸娃娃与属性差值卡](#第-5-章--核心系统深水区三大背包范式810-装备槽分层纸娃娃与属性差值卡)
6. [第 6 章 · 进阶系统界面：技能星图、合成台、立绘对话嵌套词条与任务手帐](#第-6-章--进阶系统界面技能星图合成台立绘对话嵌套词条与任务手帐)
7. [第 7 章 · 分拍结算、升级爆闪与两段式一键跳过状态机](#第-7-章--分拍结算升级爆闪与两段式一键跳过状态机)
8. [第 8 章 · 精致像素双层工艺、二阶飘逸弹簧与打击感深度联动](#第-8-章--精致像素双层工艺二阶飘逸弹簧与打击感深度联动)
9. [第 9 章 · 跨输入焦点记忆、三屏响应式重排、无障碍护栏与 U1–U10 客观验收](#第-9-章--跨输入焦点记忆三屏响应式重排无障碍护栏与-u1u10-客观验收)
10. [第 10 章 · 多引擎参考代码索引、验证边界与四联 Agent Skills 工作流](#第-10-章--多引擎参考代码索引验证边界与四联-agent-skills-工作流)
11. [第 11 章 · 八大现代游戏 UI 美术风格与视觉 Token 落地指南](#第-11-章--八大现代游戏-ui-美术风格与视觉-token-落地指南)
12. [第 12 章 · 三大终端生态全流程契约：Steam PC / Steam Deck · iOS 灵动岛 · Poki 网页](#第-12-章--三大终端生态全流程契约steam-pc--steam-deck--ios-灵动岛--poki-网页)
13. [第 13 章 · 现代 90%+ 市面 16 大品类 UI 布局总图谱](#第-13-章--现代-90-市面-16-大品类-ui-布局总图谱)

---

## 第 1 章 · 全游 UI 架构、五层界面栈与视觉动线 / 遮挡预算

绝大多数独立游戏的 UI 并非输在「美术画得不够花」，而是输在**四个系统性割裂**：

1. **有单屏控件，缺全游拓扑**：用散落的布尔变量（`is_paused`、`bag_open`、`confirm_open`、`in_dialogue`）管理页面，到了第三层弹窗必然出现按键穿透、焦点丢失与状态死锁；
2. **有功能堆砌，缺遮挡纪律**：探索主界面塞满 `>28%` 面积的不透明面板与七八行任务文本墙，核心世界视野被包成相框；
3. **有静态切图，缺材质与物理生命**：九宫格线性拉伸糊边、控件只靠改 `alpha` 敷衍六态、面板 1 帧硬切弹出、游标机械瞬移；
4. **和战斗打击感彻底脱节**：世界层做了 `6f` 顿帧与震屏，UI 要么跟着一起冻死、要么满屏文字跟着相机乱晃、要么结算强迫玩家看 5 秒不可跳过的慢动作。

把这四个切面统一收束进 **`UIDirector` + `UIScreenRouter`** 单一事件架构，就是全生命周期游戏 UI 的工程全景：

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig01-ui-architecture-overview.png">
  <img alt="图 1：游戏全生命周期 UI 架构全景图" src="images/diagrams/light/fig01-ui-architecture-overview.png" width="100%">
</picture>

同一套交互在「反模式白盒（OFF）」与「工程架构全开（ON）」下的同屏直观差别：

<img src="images/gif01-dead-vs-alive-ui.gif" alt="死板白盒 UI 与精致像素动态 UI 同帧对比" width="100%">

### 1.1 `UIScreenRouter` 五层界面栈（界面 10 核心骨架）

游戏内所有可视化界面必须归属到严格的五层渲染与输入拦截栈中，彻底消灭散落布尔开关：

| 层级 | Z-Order | 典型页面 | 输入与焦点规则 | 世界时间影响 |
|---|---:|---|---|---|
| **L4 System Overlay / Toast** | `400` | 成就横幅、掉线重连、黑屏转场 | **绝不抢夺交互焦点**（系统级致命阻断弹窗除外） | 不改变 |
| **L3 Modal Dialog** | `300` | 销毁确认、设置未保存守卫、购买确认 | `push` 时**递归禁用下层焦点与鼠标**，焦点强制落于安全默认项（如「取消」） | 暂停或维持次层 |
| **L2 Full-Screen / Drawer** | `200` | 背包与纸娃娃、技能星图、任务手帐、选项中心 | 互斥切页，切页保留各页最后焦点 ID；消费 `Esc / B` 返回 | 视品类暂停（单机暂停 / 联机保持世界运转） |
| **L1 Persistent HUD** | `100` | 探索四角 HUD、四大范式战斗 HUD | **事件驱动纯展示**，禁止每帧 `_process` 轮询业务对象 | 运行中 |
| **L0 World / Diegetic** | `000` | 敌人头顶血条、对象池伤害飘字、`[E]` 交互气泡 | 随世界坐标投影，主动做防遮挡与屏幕边缘钳位 | 跟随世界或 `unscaledDt` 解耦 |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig02-screen-router-stack.png">
  <img alt="图 2：UIScreenRouter 五层界面栈与状态流转" src="images/diagrams/light/fig02-screen-router-stack.png" width="100%">
</picture>

**栈契约三条工程铁律**：
1. **`push(screen, firstFocus)`**：压栈前自动把当前栈顶正在聚焦的控件 ID 写入 `focusMemory[top.id]`，递归冻结下层交互（Godot `focus_behavior_recursive = DISABLED`；Unity `CanvasGroup.interactable = false`），再为新栈顶激活默认焦点；
2. **`pop()`**：先播 `90–140ms` 利落退场，再解冻次层并精准归还 `focusMemory[prev.id]`，绝不把焦点重置回左上角；
3. **单一返回消费**：`Esc` / 手柄 `B` 永远只消费栈顶一层；只有当栈回落到 `L1` 时，按暂停键才允许压入暂停菜单，杜绝「按一下 Esc 同时关弹窗又唤出暂停」的经典穿透 Bug。

### 1.2 视觉动线、探索 `≤12%` 遮挡预算与三层降噪

- **探索与战斗视口（中心视野锥原则）**：玩家 80% 以上的注意力集中在屏幕中央 `65%` 椭圆形视野锥内，所有常驻不透明 HUD 必须外推到四个安全区边角，**大世界探索态常驻 HUD 总占屏面积硬上限 `≤ 12%`**（典型分配：左上血蓝 `3.2%` + 右上小地图/时辰 `3.4%` + 右中 `≤3` 条折叠任务 `2.4%` + 底部纤细快捷栏 `2.4%` = `11.4%`）。
- **菜单与背包视口（F / Z 扫视原则）**：管理类全屏界面遵循从左到右、从上到下的 F/Z 扫视动线——左侧放身份/过滤/预览锚点，中部放高密度操作网格，右侧放选中项详细属性与差值对比卡，底部放统一键位图例与确认栏。
- **主 / 次 / 辅三层降噪与 WCAG 硬线**：
  - **L1 主战斗层**（血量、残影、核心冷却、致命预警）：最高饱和与最锐 `1px` 深色外廓，对比度 `≥ 10:1`；
  - **L2 次信息层**（装备词条、任务、金币、选项文本）：稳重中暗底板 + 高明度文字，对比度严格 `≥ 4.5:1`（WCAG AA 硬线，`< 3.0:1` 直接列 P0）；
  - **L3 辅装饰层**（羊皮纸/星尘底纹、分割线、角饰暗纹）：明度差收敛在底板 `±12%` 以内，绝不抢文字可读性。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig03-eye-flow-occupancy-budget.png">
  <img alt="图 3：视觉动线、12% 探索遮挡预算与三层降噪模型" src="images/diagrams/light/fig03-eye-flow-occupancy-budget.png" width="100%">
</picture>

---

## 第 2 章 · 六大游戏品类 UI 布局矩阵与范式选型

在动笔摆任何控件之前，必须先锁定品类：同样是战斗或探索界面，**动作游戏把遮挡压到极致，回合与战棋把预测信息放到第一视觉位，卡牌把敌方意图与底部扇形手牌做绝对主角**。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig04-genre-hud-matrix.png">
  <img alt="图 4：六大游戏品类 UI 布局矩阵与黄金范式对照" src="images/diagrams/light/fig04-genre-hud-matrix.png" width="100%">
</picture>

| 游戏品类 | 代表参考 | 视觉第一优先级 | 常驻 HUD 预算 | 核心布局范式 | 推荐弹簧阻尼 `ζ` |
|---|---|---|---:|---|---:|
| **1. 实时动作 ARPG** | *Hades*, *Dead Cells* | 角色周围弹幕、受击瞬断残影、闪避/技能冷却 | `≤ 10%` | 四角极简外推 + 中心零遮挡 + 顿帧解耦残影条 | `0.78–0.88`（利落） |
| **2. 回合制 JRPG** | *Octopath Traveler*, *Persona 5* | 行动顺序轴（CTB）、敌方弱点/护盾、指令轮 | `16%–22%` | 顶部时间轴 + 敌人头顶弱点破盾 + 右下指令轮/小队态 | `0.58–0.68`（灵动） |
| **3. 战棋策略 SRPG** | *Into the Breach*, *皇家骑士团* | 确认前战前预测卡、地形攻防加成、危险范围 | `18%–24%` | 棋盘全视野 + 悬停动态预测对比卡 + 地形角标 | `0.80–0.88`（精准） |
| **4. 卡牌肉鸽 Deckbuilder** | *Slay the Spire*, *Balatro* | 敌方头顶意图、手牌费用与效果、当前能量 | `20%–26%` | 底部扇形弹簧手牌 + 左能量/抽牌堆 + 右弃牌堆 + 头顶意图 | `0.55–0.62`（飘逸） |
| **5. 生存建造 Survival** | *Don't Starve*, *Terraria* | 饥饿/体温/理智生理环、快速切换工具、配方树 | `12%–16%` | 右上生理环组 + 左侧可折叠合成树 + 底部 8–10 快捷槽 | `0.72–0.80`（稳健） |
| **6. 模拟经营 Cozy / Sim** | *Stardew Valley* | 季节/时间/资金、体力条、低压留白与农具栏 | `≤ 10%` | 右上时钟季节资金卡片 + 右下体力细条 + 底部工具栏 | `0.60–0.70`（温润） |

> [!TIP]
> **跨品类铁律**：不要拿 MMO/生存类的重型侧边栏去套动作 ARPG，也不要拿极简动作 HUD 去套需要读懂行动顺序与伤害预测的战棋/卡牌游戏——**信息的可见性必须严格匹配玩家每秒做决策的密度**。

### 2.1 十二款标杆游戏 UI 工程切片速查表

基于 [Game UI Database](https://www.gameuidatabase.com/)、[Interface In Game](https://interfaceingame.com/) 与五组 GDC 核心拆解（完整人因数据与推导见 [`source-notes/research/01-ui-databases-and-core-laws.md`](source-notes/research/01-ui-databases-and-core-laws.md)），提炼 12 款标杆作品最值得直接复用的 UI 工程切片：

| # | 标杆作品 | 品类定位 | 探索/战斗占比 | 可直接复用的核心 UI 工程切片 |
|---:|---|---|---:|---|
| 1 | **Stoneshard** | 低斜角像素肉鸽 RPG | ~9% / ~14% | `10×5` `W×H` 空间拼格 + 武器组 `I/II` 切换 + 10+ 装备槽精细纸娃娃与部位伤势提示 |
| 2 | **Sea of Stars** | 现代复古回合 JRPG | ~6% / ~13% | 敌人头顶咏唱倒计时与破防锁（Locks）+ `640×360` 基准双层高对比现代留白 |
| 3 | **Octopath Traveler** | HD-2D 回合 JRPG | ~7% / ~15% | 顶部双回合 CTB 行动时间轴（含技能推条预演）+ 弱点/护盾破防 + 4 人紧凑小队卡 |
| 4 | **Dead Cells** | 高速横版动作肉鸽 | ~7% / ~9% | 极简四角贴边 HUD + 三色流派色彩/几何双编码速判 + 2 武器/2 技能零负担对比 |
| 5 | **Hades** | 等距视角动作肉鸽 | ~6% / ~10% | 中心 `65%+` 零遮挡视锥 + 高对比祝福三选一替换差值 + 局后构筑总览结算卡 |
| 6 | **Slay the Spire** | 卡牌构筑肉鸽 | ~8% / ~16% | 底部扇形手牌（悬停抬升与邻牌避让）+ 敌人头顶实时算后精确意图 + 抽/弃/消耗堆 |
| 7 | **Balatro** | 极速牌组构筑 | ~9% / ~18% | 物理速度倾角磁吸拖拽 + 渐进加速算分节拍 + **反面教训**：连按误跳无尽分歧屏（需 `280–350ms` 保护锁） |
| 8 | **Diablo II / IV** | 经典 vs 现代暗黑 | ~10% / ~14% | D2 `10×4` 空间拼格心理重量 vs D4 `11×3` 统一 `1×1` 手柄友好格 + 自动绿升红降差值 |
| 9 | **Tactics Ogre / Into the Breach** | 经典 vs 解谜战棋 | ~11% / ~18% | 海拔高度差 `ΔH` 与地形修正 + **全透明战斗预测卡**（推撞链、红格预警与敌方行动序号） |
| 10 | **Stardew Valley** | 像素模拟经营 RPG | ~8% / ~10% | 底部 12 格快捷栏直映背包首行 + 右上极简时钟天气卡 + 制造直读背包库存免搬运 |
| 11 | **Persona 5** | 风格化回合 JRPG | ~6% / ~14% | 手柄四功能键直映指令（输入耗时降 `40%–55%`）+ 极致对比层级 + 动效即状态语义 |
| 12 | **Monster Hunter** | 高密度动作狩猎 | ~11% / ~19% | `8` 扇区径向轮盘破局手柄热键短缺 + 一键套装 Loadout + **反面教训**：默认 HUD 过载 |

---

## 第 3 章 · 入口三联：开始标题、选项设置中心与角色创建构筑台

玩家对一款游戏专业度的第一判断，往往在进入真正关卡前的 90 秒内就已定型。

<img src="images/gif02-title-options-charcreate.gif" alt="开始标题、选项设置中心与角色创建构筑台实机演示" width="100%">

### 3.1 界面 1 · 开始标题主菜单（Title & Start Screen）

- **黄金区划比例**：背景主视觉与动态氛围留白 `≥ 45%`；上方 `22%` 居中或左黄金分割位放游戏徽标；中下部 `28%` 放主操作组；底部 `5%` 放极简版本号与输入图例（`v2.0.4 · [↑↓] 选择 [Enter] 确认`）。
- **核心组件树**：`BackdropLayer (动效星穹/城堡)` → `LogoBanner` → `ContinueSaveCard (高光主 CTA，含等级/职业/地点/游玩时长)` → `SecondaryMenuList (新的征程 / 选项设置 / 退出)` → `GlideFocusCursor` → `VersionFooter`。
- **状态流转**：`Boot` →（可选 `Press-Any-Key`，用于第一时间锁定活跃输入设备是键鼠还是手柄并切换全局图标字形）→ `MainMenu` → `Continue`（直达探索）/ `NewGame`（进角色创建）/ `Options`（压入 `L2`）。
- **多端适配**：
  - 键鼠：支持悬停即移动流金游标、点击即确认；
  - 手柄：进入即默认聚焦「继续冒险」（无存档时聚焦「新的征程」），`↑↓` 循环导航、`A` 确认；
  - `9:16` 竖屏：徽标上移至顶部安全区下沿，续档卡与按钮改为等宽纵向堆叠，留足底部拇指操作区。
- **典型反模式**：把 8 个无层级灰按钮塞在正中央挡死标题美术；「继续」按钮不显示存档摘要导致玩家误点覆盖；首次进菜单没有默认焦点，手柄按确认毫无反应。

### 3.2 界面 2 · 选项与设置中心（Settings & Options Hub）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig05-title-and-options-blueprint.png">
  <img alt="图 5：界面 1 开始标题与界面 2 选项设置中心蓝图" src="images/diagrams/light/fig05-title-and-options-blueprint.png" width="100%">
</picture>

- **黄金区划比例**：顶部 `14%` 四分类页签（`画面` / `音频 dB` / `操控重绑` / `无障碍 WCAG`）；中部左栏 `58%` 设置控件列表 + 右栏 `38%` 实时微缩预览窗（间距 `4%`）；底部 `12%` 脏状态守卫条（Dirty Guard）。
- **核心工程细节**：
  1. **对数音频刻度（dB）**：人耳对音量呈对数感知，音量滑条应映射到 `-40 dB ~ 0 dB`（静音 `-∞`）而非线性乘法，且拖动滑条时以 `150ms` 节流播放试音样本；
  2. **按键重绑冲突检测**：绑定已被占用的按键时，绝不静默覆盖，必须实时亮起红色冲突徽标（`⚠ 冲突：[J] 同时绑定轻击与交互`），并提供「一键交换」或「清除旧绑定」；
  3. **实时微缩预览 + 15 秒分辨率回滚**：调整字幕大小、高对比度、安全区边距或减闪模式时，右侧微缩预览即时反馈；修改分辨率/全屏后弹出 15 秒倒计时确认弹窗，超时自动回滚防黑屏锁死；
  4. **脏状态守卫（Dirty Guard）**：任一参数改动后底部立即显现 `* 有未保存更改 · [Enter 应用] [Esc 还原]`；若玩家未保存直接按返回，强制压入 `L3` 弹窗询问「应用 / 放弃 / 取消」。
- **多端适配**：手柄支持 `LB / RB` 切换顶部四大页签、`← →` 步进调滑条；`9:16` 竖屏自动切换为纵向四段堆叠（页签 → 控件列表 → 预览卡 → 脏状态条），确保零重叠。

### 3.3 界面 3 · 角色创建与构筑台（Character Creation Workbench）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig06-character-creation-workbench.png">
  <img alt="图 6：界面 3 角色创建三栏构筑台蓝图" src="images/diagrams/light/fig06-character-creation-workbench.png" width="100%">
</picture>

- **黄金区划比例（横屏 `28% : 40% : 32%`）**：
  - **左栏 `28%`**：职业 / 出身卡片（如 `星辉骑士 / 暗影游侠 / 奥术学者`）+ 核心天赋简述 + 起始遗物槽；
  - **中栏 `40%`**：实时分层像素纸娃娃转台（支持 `[R]` 旋转朝向、`[J]` 试挥武器动作、`[C]` 循环披风/发型/甲胄配色，所有改动即时生效）；
  - **右栏 `32%`**：六维属性步进条（`力量/敏捷/智力/体质/精神/幸运` + 剩余点数）+ 派生战力预览 + `[X] 随机构筑骰子` 与主确认按钮。
- **单一真源状态同步**：所有外观染色、职业与六维改动直接写入共享 `profile` 数据源，确保从创角进入**探索主界面 → 背包纸娃娃 → 战斗骑士 → 战后结算**全程形象与数值 100% 统一。
- **多端适配**：手柄 `LB / RB` 在左/中/右三栏间快切；`9:16` 竖屏切为上（紧凑转台 + 职业切换条）→ 中（外观染色与属性步进）→ 下（随机 + 启程按钮），保证单屏无裁切。
- **典型反模式**：纯文字职业表没有角色实体预览；改配色要切 4 个子页面；加点后看不到对攻击/暴击/血量的派生影响。

---

## 第 4 章 · 探索主界面与四大战斗界面范式

<img src="images/gif04-overworld-and-combat-genres.gif" alt="探索主界面低遮挡与动作 ARPG / 回合卡牌双战斗范式演示" width="100%">

### 4.1 界面 4 · 探索主界面（Overworld Exploration HUD）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig07-overworld-hud-anchors.png">
  <img alt="图 7：界面 4 探索主界面四角锚点与脱战淡出蓝图" src="images/diagrams/light/fig07-overworld-hud-anchors.png" width="100%">
</picture>

- **黄金区划与遮挡预算（总面积 `≤ 12%`）**：
  - **左上角（`~3.2%`）**：紧凑 HP / MP 细条 + 关键常驻 Buff 徽标；
  - **右上角（`~3.4%`）**：紧凑像素小地图 / 顶部指南针 + 昼夜/天气/区域名；
  - **右中侧（`~2.4%`）**：可折叠任务追踪（**硬限 `≤ 3` 条**，单条不超过 2 行，支持 `[Q]` 一键折叠）；
  - **底部中央（`~2.4%`）**：纤细 4–6 格快捷道具/交互栏；
  - **场景内（L0 Diegetic）**：靠近铁匠/宝箱/门时在目标头顶浮现 `[E] 铁匠铺` 气泡，点击或按词条键在避开主角的方向轻弹嵌套说明卡，**绝不压住底栏或血条**。
- **脱战自动淡出（Auto-Fade）**：脱战且连续 `5 秒` 无快捷栏操作时，四角 HUD 自动平滑降透明度至 `55%`（或仅保留细血线），一旦受击、施法或靠近交互点 `1f` 内瞬时恢复 `100%`，把 `88%–95%` 视野彻底还给像素大世界。
- **多端适配**：`21:9` 超宽屏下四角锚点贴安全区外缘，小地图与血条绝不被拉宽变形；`9:16` 竖屏下任务追踪默认收折为单行胶囊，底部快捷栏贴合拇指热区。
- **典型反模式**：探索态常驻占屏 `>28%` 的厚重底板、左屏常驻 7 条灰色任务墙、把所有 NPC 对话引导做成全屏阻断式公告。

### 4.2 界面 5 · 四大战斗界面范式（Four Combat Archetypes）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig08-combat-four-archetypes.png">
  <img alt="图 8：界面 5 四大战斗界面范式结构拆解" src="images/diagrams/light/fig08-combat-four-archetypes.png" width="100%">
</picture>

| 范式 | 黄金区划与核心组件 | 状态流转要点 | 键鼠 / 手柄 / 9:16 适配 | 高频反模式 |
|---|---|---|---|---|
| **A. 实时动作 ARPG** | 左上玩家残影血蓝（`≤4%`）+ 右上 Boss 血盾 + 左下技能/闪避冷却 + 中心 `100%` 零遮挡打击区 | 受击即发事件给 `UIDirector`：顿帧 `unscaledDt` 解耦 + `180ms` 残影 + 局部微震 | 技能槽直接印键位 `[J][K][L]` / `(X)(Y)(B)`；`9:16` 顶部双血条并排不重叠，底部紧凑技能按钮 | 顿帧冻死 UI；震屏连带晃花血量数字；Boss 血条挡住屏幕底部角色脚下 |
| **B. 回合制 JRPG** | 顶部 `10%` CTB 行动时间轴 + 敌人头顶弱点与护盾点（`◆ ◆ ◇`）+ 右下指令轮 + 左下小队 HP/BP | `我方回合` → 选指令 → 选目标（预览破盾与预估伤害）→ 演出（暂隐指令轮）→ `敌方回合` | 手柄支持单键直达指令轮（如 *Persona 5* 四键映射），省去多层翻页；`9:16` 指令置底 | 行动顺序隐藏在二级菜单里；选目标时看不到是否命中弱点 |
| **C. 战棋策略 SRPG** | 全视野网格 + 选中格地形角标（`森林 DEF+2`）+ 右侧动态战前预测卡（命中率/暴击/双方剩血预扣） | `选单位` → `预览移动/危险红格` → `选目标弹预测卡` → `二次确认执行`（未攻击前允许零惩罚撤回移动） | 键鼠悬停即刷预测；手柄 D-Pad 锁格滑动 + `RB` 切下一未行动单位；`9:16` 预测卡收折至底部半屏抽屉 | 点错一次直接开打没有战前预测确认；敌方攻击覆盖范围无法一键高亮 |
| **D. 卡牌肉鸽 Deckbuilder** | 顶部紧凑血量与遗物栏 + 敌人头顶意图徽标（`攻击 28 / 护盾 14`）+ 底部 `28%` 扇形手牌 + 左能量球 `(3/3)` 与抽牌堆 + 右弃牌堆 | `抽牌级联` → 悬停/选中卡牌**二阶弹簧抬升 `1.15x`**并拉平倾角 → 拖拽/确认飞线指目标 → 结算与意图倒数 | 手柄 `←→` 切牌即自动抬升并高亮默认目标；`9:16` 扇形手牌紧凑排布，点击一次预览、上滑或再点打出 | 敌方意图藏在悬停说明里看不见；扇形手牌遮挡能量球或互相盖住费用数字 |

---

## 第 5 章 · 核心系统深水区：三大背包范式、8–10 装备槽、分层纸娃娃与属性差值卡

RPG、刷宝与肉鸽类游戏里，玩家有 `25%–40%` 的总时长花在「开背包、比装备、看纸娃娃换装」上。这是最容易拉开工业级与业余感差距的系统界面。

<img src="images/gif03-paperdoll-equip-stat-delta.gif" alt="背包三栏、8 装备槽脉冲、分层像素纸娃娃实时换装与绿升红降属性差值卡演示" width="100%">

### 5.1 三大背包范式选型对比（界面 6A）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig09-inventory-three-paradigms.png">
  <img alt="图 9：界面 6A 三大背包范式工程对比与选型指南" src="images/diagrams/light/fig09-inventory-three-paradigms.png" width="100%">
</picture>

| 范式 | 典型代表 | 优势 | 工程短板与必配补丁 | 适用项目 |
|---|---|---|---|---|
| **范式 A · 固定等大槽位网格** (`4×N`) | *Hades*, *Stardew Valley*, *塞尔达* | 手柄 D-Pad 天然按行列对齐，视觉扫描最快 | 缺乏装备体积差异的代入感；必配分类页签（`全部/兵刃/甲胄/圣物`）与稀有度底条 | 动作 ARPG、JRPG、主机优先游戏 |
| **范式 B · `W×H` 空间拼格**（Spatial Tetris） | *Diablo II*, *Stoneshard*, *逃离塔科夫* | 剑 `1×3` / 胸甲 `2×3` / 药水 `1×1` 带来极强物资取舍与硬核整理爽感 | 手柄拖拽拼格极其折磨；**必须提供一键自动整理（Auto-Pack）+ 旋转键 + 目标高亮占位预影** | 硬核地牢爬虫、PC 优先暗黑类/撤离类 |
| **范式 C · 分类负重列表**（Filter Table） | *Monster Hunter*, *Skyrim*, *巫师 3* | 百件以上装备可按 DPS / 重量 / 单价 / 稀有度精准排序 | 缺少图标一览感；必配固定列宽对齐、选中实时挂右侧预览卡与负重警戒条 | 装备总量极大、多维词条驱动的 CRPG / 狩猎类 |

### 5.2 8–10 装备槽、分层像素纸娃娃与绿升红降差值卡（界面 6B）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig10-paperdoll-layered-stack.png">
  <img alt="图 10：界面 6B 八装备槽、分层像素纸娃娃 Z-Order 与属性差值卡" src="images/diagrams/light/fig10-paperdoll-layered-stack.png" width="100%">
</picture>

- **横屏三栏黄金区划（`32% : 38% : 30%`）**：
  1. **左栏 `32%` · 纸娃娃与 8–10 装备槽**：左缘 4 槽（`头盔 / 披风 / 主手 / 手套`）与右缘 4 槽（`护甲 / 副手 / 戒指 / 战靴`，需要饰品深度时可扩至 10 槽加 `项链 / 遗物`）环绕中央实时像素纸娃娃；底部展示战力总评与套装计数（如 `星辉套 2/4`）。**关键交互微反馈**：当玩家在中间背包里选中一把剑时，左侧对应的「主手」装备槽立即以金色流光脉冲高亮，视线瞬间锚定替换去向！
  2. **分层像素纸娃娃 Z-Order 渲染栈（`4×` 整数 `NEAREST` 缩放）**：
     - `Z0 披风背层`（吃 `capeColor` 染色 + 0.5Hz 轻呼吸飘动）
     - `Z1 素体躯干与战靴`
     - `Z2 护甲胸甲与护肩`（吃 `armorTint` 染色覆盖）
     - `Z3 头部 / 发型 / 头盔`（支持「隐藏头盔显发型」开关）
     - `Z4 副手盾牌 / 魔典`
     - `Z5 主手兵刃 + 挥砍弧光`（穿戴瞬间触发 `1.08x` 弹性弹跳并同步写入 `profile`，切回战斗场景骑士外观立即变化！）
  3. **中栏 `38%` · 分类背包网格**：顶部 `全部 / 兵刃 / 甲胄 / 圣物` 四页签 + `4×3` 像素网格，入场走 `22ms` 对角错峰级联，移动游标走四维弹簧追赶，右下角标堆叠数与空间占格提示。
  4. **右栏 `30%` · 实时属性差值对比卡**：自动读取当前对应装备槽的在穿装备，实时计算 `delta = candidate[stat] - equipped[stat]`：
     - **正向提升**：翡翠绿 `#7ef29d` + **`▲` 向上三角**（如 `攻击 42 → 58 (+16 ▲)`）；
     - **负向削弱**：珊瑚红 `#ff6b7a` + **`▼` 向下三角**；
     - **语义反转红线**：对于 `负重 WT`、`冷却 CD`、`体力消耗` 等「越小越好」的指标，**数值增加必须标红 `▼`，减少必须标绿 `▲`**！同时用 `▲/▼` 形状满足色盲双编码。
- **多端适配**：`9:16` 竖屏自动切换为**纵向三段堆叠**（上段紧凑纸娃娃与 8 槽 → 中段背包网格 → 下段属性差值卡），在 `0% / 4% / 8%` 安全边距下交集面积严格等于 `0`。
- **典型反模式**：装上新装备角色纸娃娃一动不动；差值卡只列新装备数值逼玩家自己心算减法；把「负重增加 +3」错标成绿色提升。

---

## 第 6 章 · 进阶系统界面：技能星图、合成台、立绘对话嵌套词条与任务手帐

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig11-skilltree-dialogue-journal.png">
  <img alt="图 11：界面 7 技能星图合成台与界面 8 对话嵌套词条、任务手帐蓝图" src="images/diagrams/light/fig11-skilltree-dialogue-journal.png" width="100%">
</picture>

<img src="images/gif12-skilltree-srpg-dialogue.gif" alt="技能星图 680ms 长按充能确认、NPC 立绘嵌套词条铁匠商店与战棋 SRPG 战前预测实机演示" width="100%">

### 6.1 界面 7 · 技能星图与合成台（Skill Tree & Crafting）

- **黄金区划**：技能星图采用 `70%` 可平移缩放画布 + 右侧 `30%` 节点详情/前置说明卡；合成台采用左 `35%` 配方树 + 中 `35%` 预览与材料缺口（绿够/红缺）+ 右 `30%` 成品属性卡。
- **三态连线视觉规范**：
  - **已解锁**：实心金线 + 亮核节点；
  - **可解锁**：青色呼吸流光线 + 柔光描边；
  - **前置锁定**：低饱和暗虚线 + 锁头角标，绝不单靠亮度微调区分。
- **防误触 `Hold-to-Confirm`**：对于不可逆天赋加点、高消耗传奇锻造、洗点重置，统一采用 **`650–850ms` 长按环确认**（伴随音高 `pitch 1.0 → 1.35` 渐升与 `0.95×` 蓄力收缩；满格触发 `35–50ms` 定格脉冲；中途松手在 `150ms` 内弹性回退归零），把误点后悔率降到零。
- **缺料跳转闭环**：合成台材料不足时，自动聚合背包 + 仓库存量并以红/绿标示，点击红色缺失材料直接浮现「掉落来源」并支持一键设为地图/手帐追踪目标。

### 6.2 界面 8 · 立绘对话嵌套词条、商店与任务手帐（Dialogue, Shop & Journal）

- **立绘对话与嵌套词条（Nested Glossary Tooltip）**：
  - **区划**：中下 `22%–26%` 对话框，左右立绘分立；**当前说话人立绘 `100%` 提亮并微前移 `6–10px`（`1.04×`），非说话人压暗至 `55%` 明度**，零成本清晰分辨发言者；
  - **两段式打字机**：流速 `35–55 chars/sec`（标点微停 `+60ms / +140ms`），逐字打印中首次按确认立即补全整句，二次按确认才翻下一页（绝不吞掉未读对白）；
  - **嵌套词条安全三角与双模式锁定**：正文专有名词（如 `【星陨淬火】`）以高亮虚线下划线标出，悬停 **`250–350ms`** 弹出 L1 词条卡，继续停留 **`450–600ms`**（或按 `[中键 / Tab / R3]` 瞬锁）进入锁定态，允许光标移入继续嵌套查看（**硬上限 `≤ 3` 层**）；移向锁定卡片时提供 **`200ms` 斜向安全三角（Safe Triangle）宽限走廊**，防止擦过 `1px` 缝隙导致整串浮窗崩塌。
- **商店与交易界面**：左 `50%` 商户货架 + 右 `50%` 玩家背包，底部固定实时余额变化（`640 G → 420 G`）；**必配「回购（Buyback）」页签**，本次打开商店期间误卖的装备可原价买回；大宗买卖用左右步进 + 快速 `Max` 键。
- **任务手帐（Quest Journal）**：左 `38%` 折叠树（`▼ 主线` / `▶ 支线` / `✓ 已完成`）+ 右 `62%` 目标步骤清单（区分 `✓ 完成` / `○ 进行中`）、剧情摘要、奖励图标与 `[T] 设为当前追踪` 按钮。

---

## 第 7 章 · 分拍结算、升级爆闪与两段式一键跳过状态机

战斗或关卡结束后的结算屏，是游戏把「努力」转化为「多巴胺回报」的关键收口。既不能做成平铺直出的冷冰冰报表，也不能做成无法跳过、折磨多周目速通玩家的强制电影。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig12-settlement-paced-timeline.png">
  <img alt="图 12：界面 9 四拍结算节奏时间轴与两段式一键跳过状态机" src="images/diagrams/light/fig12-settlement-paced-timeline.png" width="100%">
</picture>

<img src="images/gif06-settlement-paced-reveal.gif" alt="四拍分拍结算、S 评级印章、XP 升级爆闪与两段式一键跳过演示" width="100%">

### 7.1 四拍确定性揭示时间轴（界面 9）

所有结算动画必须绑定确定性真实时间轴 `t`（`unscaledDt`），以四拍拉开情绪递进：

| 节拍 | 时间窗口 | 视觉与音效编排 | 弹簧 / 节奏参数 |
|---|---|---|---|
| **Beat 1 · 胜负印章** | `0.00s – 0.30s` | 顶部 `VICTORY · 讨伐成功` 丝带与徽章高刚度重拍落位，配定音鼓重音 | `ω = 38, ζ = 0.64`，缩放 `1.35x → 1.0x` |
| **Beat 2 · 战报滚字** | `0.30s – 0.90s` | `通关耗时 / 最高连击 / 总伤害 / 获得星币` 按指数曲线加速跳字 + 节流拨片音效 | 指数缓动 `1 - e^(-8t)`，防每帧叠音炸麦 |
| **Beat 3 · 评级与升级** | `0.90s – 1.40s` | 金色 `S` 评级印章重砸 + XP 经验条平滑拉满并跨越 `100%` 触发 `LEVEL UP! Lv.12 → Lv.13` 柔光爆闪 | 闪光频次严守 WCAG `≤ 3 次/秒` |
| **Beat 4 · 战利品翻牌** | `1.40s – 2.20s` | 3 张战利品卡按 `0ms / 90ms / 180ms` 错峰翻转亮相，传说/史诗卡触发 `220ms` 斜向流光扫掠 | 翻牌后自动激活流金游标供查看词条 |

### 7.2 两段式一键跳过状态机与 `280–350ms` 保护锁（Anti-Rage-Skip Rule）

这是决定结算手感好坏的**一票否决项**（`U8` 核心检查点，直接根治如 *Balatro* 玩家在通关 Ante 8 时因惯性连按而瞬间误跳过胜利统计与无尽分歧屏的痛点）：

1. **状态 A（演绎中 `t < 2.20s`）**：底部提示明确展示 `[Space / A] 一键跳过动画`。玩家按下确认键后，**绝不直接退出结算界面**，而是瞬间把 `t` 吸附至终态——全部滚字定格最终数值、`S` 印章与 `LEVEL UP!` 落位、3 张战利品卡全部翻开，并切换底部提示为 `[Space / A] 再按一次继续`；
2. **保护锁（`PostSkipLockout`：`280–350ms` 硬冷却）**：无论自然播完还是首按跳过进入终态，底部主退出/继续按钮**强制锁死输入 `280–350ms`**，物理级吸收玩家惯性连按产生的多余 1–2 次按键；
3. **状态 B（冷却结束后）**：玩家看完战利品后**第二次**按下确认键，才安全退出结算返回探索或下一关。

**多端适配**：横屏采用「上横幅 + 中左战报/中右评级与 XP + 下战利品三卡 + 底提示条」 strictly disjoint 排布；`9:16` 竖屏自动转为紧凑纵向 5 段布局，全部面板在 `0–8%` 安全区内零重叠。

---

## 第 8 章 · 精致像素双层工艺、二阶飘逸弹簧与打击感深度联动

结构与布局决定了 UI「好不好用」，而像素工艺、弹簧物理与打击感联动决定了 UI「够不够精致、飘逸、上头」。

### 8.1 双层像素渲染法则、离屏九宫格整板缓存与控件六态

参考 *Celeste*、*Sea of Stars* 与 *Balatro* 的工程解法：把「像素纹理采样锐度」与「容器空间运动自由度」拆成两层——

1. **Layer 1 · 原生 `1×` 像素层 + 离屏整板缓存（`panelSurfaceCache`）**：九宫格边框、平铺底纹与 `16×16` 像素图标全部在整数逻辑网格上以 `NEAREST` 采样预绘缓存为整板离屏贴图。相比每帧重拼九宫格，离屏缓存既消除了微缩放时的接缝裂缝，又把 Draw Call 压到极致；
2. **Layer 2 · 高清 `60Hz` 二阶弹簧合成层**：将缓存好的锐利像素整板交给高清合成层做丝滑位移、微弹性缩放（`0.92x ↔ 1.08x`）与流光遮罩，同时保留一个「严格整像素吸附」开关供纯复古玩家自由切换。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig13-dual-layer-pixel-nine-slice.png">
  <img alt="图 13：双层像素渲染法则、离屏九宫格整板缓存与控件六态" src="images/diagrams/light/fig13-dual-layer-pixel-nine-slice.png" width="100%">
</picture>

**精致像素框四硬功**：
- **四角 `7×7` 锁死**：`24×24` 源图四个角永远等比锁死，承载切角与角饰铆钉；
- **边与中心严禁 Stretch，必须 Tile 平铺**：维持羊皮纸/星尘/石纹在任意面板尺寸下像素密度完全一致；
- **1px 受光斜切四阶**：最外 `1px` 深色外廓剥离背景 → 顶/左 `1px` 受光高光脊 → 主金属/石框 → 底/右 `1px` 凹槽内阴；
- **像素控件六态微打击循环**：`Normal` / `Hover`（边框提亮并轻浮 `-1px`）/ `Focus`（中空四角流金游标）/ `Pressed`（**按下第 `1f` 瞬沉 `+2px` 且反转受光斜切**）/ `Bounce`（松开弹簧过冲 `1.08x → 1.0x`）/ `Disabled`（降饱和并保留不可用原因说明），坚决拒绝只改 `alpha = 0.8` 敷衍。

### 8.2 飘逸的数学：二阶阻尼弹簧与 `22ms` 对角错峰级联

线性插值（Lerp）和固定时长贝塞尔曲线在高频打断时会折角刹停，而**二阶阻尼弹簧天然携带速度惯性，随时切换目标依然丝滑如绸**：

```text
a = ω² * (target - x) - 2 * ζ * ω * v
v += a * realDt
x += v * realDt
```

| 预设档位 | 刚度 `ω` | 阻尼比 `ζ` | 过冲与落位体感 | 适用界面 |
|---|---:|---:|---|---|
| **飘逸灵动（推荐）** | `26` | `0.58` | 约 `10%` 轻盈过冲，`~180ms` 收敛 | 奇幻背包、卡牌抬升、战利品丝带 |
| **标准均衡** | `32` | `0.72` | 约 `4%` 微弹，`~150ms` 落位 | 通用弹窗、流金追赶游标、详情浮窗 |
| **利落精准** | `40` | `0.88` | 几乎无过冲，`~115ms` 干脆落定 | 动作暂停菜单、战棋预测卡、面板退场 |
| **危险反例（禁用）** | `28` | `< 0.35` | 反复震荡晃晕，严重拖慢阅读 | 严禁用于正文与高频操作控件 |

**三条物理工程铁律**：
1. 必须用真实时间 `realDt = min(unscaledDeltaTime, 0.05)` 步进（防切屏超大 `dt` 数值爆炸）；
2. 收尾必须加容差吸附（`|target - x| <= 1e-3 && |v| <= 1e-3` 时置 `x = target; v = 0`），消灭永不停歇的亚像素抖动；
3. **对角错峰级联封顶公式**：`delay_i = min((row + col) * 22ms, 180ms)`。`180ms` 硬封顶确保 40 格大背包与多张战利品卡既有流动波纹韵律，又绝不拖泥带水。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig14-spring-and-stagger-cascade.png">
  <img alt="图 14：二阶阻尼弹簧曲线与 22ms 对角错峰级联" src="images/diagrams/light/fig14-spring-and-stagger-cascade.png" width="100%">
</picture>

<img src="images/gif07-spring-cascade-cursor.gif" alt="二阶弹簧、22ms 对角错峰级联与流金追赶游标动态对比" width="100%">

### 8.3 与打击感深度联动：顿帧真实时间解耦与双层滞后残影血条

当战斗层通过 [`game-hit-feel`](https://github.com/chaojijunquan/game-hit-feel-guide) 触发 `6f`（`100ms`）重击顿帧与 `trauma²` 相机震屏时，`UIDirector` 必须严格执行四项解耦与联动：

1. **顿帧真实时间解耦**：`Engine.time_scale = 0.02` 或 `Time.timeScale = 0` 只冻住世界模拟，`UIDirector` 全程跑 `unscaledDt`，UI 反馈零卡顿；
2. **双层滞后残影血条（Ghost Bar）**：受击第 `1f` 主红条脆断 + 血框 `2f` 闪白，琥珀残影条停滞 **`180ms`**——刚好完整跨过 `6f = 100ms` 顿帧，等画面恢复流动时玩家清清楚楚看见那截「刚刚削掉的肉」，再以指数阻尼丝滑收束；
3. **局部微震隔离**：只给**血槽容器本身**注入水平弹簧冲量（限幅 `±4~6px`），**血量文字、技能图标与其余 HUD 纹丝不动**，彻底消灭「受击全屏糊字晕 3D」；
4. **滚字计数与对象池飘字**：金币/伤害总数走指数滚字 + 弹簧缩放；伤害飘字严控对象池上限（默认 `12`），水平避让主角头顶不挡视线。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig15-ghost-bar-hitstop-decouple.png">
  <img alt="图 15：血条与打击感逐帧时序图（60fps 真实时间解耦）" src="images/diagrams/light/fig15-ghost-bar-hitstop-decouple.png" width="100%">
</picture>

<img src="images/gif05-ghost-bar-hitfeel.gif" alt="顿帧解耦与双层滞后残影血条及局部微震对比" width="100%">

---

## 第 9 章 · 跨输入焦点记忆、三屏响应式重排、无障碍护栏与 U1–U10 客观验收

### 9.1 跨输入拓扑：键鼠 / 手柄焦点记忆 / 触屏拇指扇区

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig16-input-topology-focus-memory.png">
  <img alt="图 16：跨输入拓扑、焦点记忆闭环、追赶游标与触屏拇指扇区" src="images/diagrams/light/fig16-input-topology-focus-memory.png" width="100%">
</picture>

- **焦点记忆（Focus Memory）**：每个入栈页面独立维护 `lastFocusedId`。在背包 `Slot #4` 触发「确认销毁弹窗」→ 关闭弹窗回到背包时，流金游标精准落回 `Slot #4`；所有可聚焦控件在 D-Pad 邻接图中必须强连通，**零单向死路、零孤岛节点、零焦点陷阱**。
- **四维弹簧追赶游标（Glide Cursor）**：以四通道弹簧 `(x, y, w, h)`（`ω = 34, ζ = 0.72`）驱动中空的四角流金框带惯性飞跃，中心 100% 透明不糊像素图标，四角叠加 `0.5Hz` 慢呼吸张合。
- **输入字形 `1f` 自动热切换**：监听最近一次输入事件（鼠标移动/键盘按下 vs 手柄摇杆/按键），`1f` 内全局无感切换提示字形（`[E] ↔ (A)`、`[Tab] ↔ (LB/RB)`、`[Esc] ↔ (B)`）。
- **移动端 `9:16` 触屏拓扑**：高频操作（确认、出牌、快捷栏）收敛在底部 `35%` 拇指舒适扇区内，最小点击热区 `≥ 44×44pt`；全面禁用「必须鼠标悬停才能看说明」的纯 Hover 依赖，改为首次点按高亮并展示浮窗、二次点按或点确认键执行。

### 9.2 `16:9 / 21:9 / 9:16` 响应式重排与安全区几何

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig17-responsive-safe-area-reflow.png">
  <img alt="图 17：16:9 / 21:9 / 9:16 响应式布局重排与安全区几何模型" src="images/diagrams/light/fig17-responsive-safe-area-reflow.png" width="100%">
</picture>

<img src="images/gif08-responsive-safe-area.gif" alt="16:9 横屏、21:9 超宽屏与 9:16 竖屏安全区与布局重排实时演示" width="100%">

- **`16:9` 标准横屏（如 `672×378` / `1920×1080`）**：探索态四角外推，管理态（创角/背包纸娃娃）采用三栏横排；
- **`21:9` 超宽带鱼屏（如 `756×324` / `2560×1080`）**：探索 HUD 贴安全区外角不拉胖变形，全屏工作台与弹窗**做最大宽度居中收敛**防玩家大幅转头疲劳，左右富余视野完整留给场景；
- **`9:16` 手机竖屏（如 `324×576` / `1080×1920`）**：三栏工作台自动切换为**纵向三段堆叠**（如 `纸娃娃 → 背包格 → 差值卡`），顶/底刘海与手势条严格做 `4%–8%` 安全区内缩；
- **两条可机检数学不变量**：在 `0% / 4% / 8%` 安全边距下，全部可见顶层面板必须满足① **两两交集面积严格 `=== 0`**，② **全部关键控件严格落在 `safeRect` 内（零越界裁切）**；同时保留 PC 字号 `≥ 18px`、电视 `≥ 26px` 与本地化 `+30%` 文本伸长余量。

### 9.3 无障碍护栏与 `U1–U10` 客观取证验收体系

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig18-eval-u1-u10-rubric.png">
  <img alt="图 18：U1–U10 十维客观评测雷达与一票否决红线" src="images/diagrams/light/fig18-eval-u1-u10-rubric.png" width="100%">
</picture>

交付前先跑仓库自带的 [`skills/game-ui-eval/scripts/ui_probe.py`](skills/game-ui-eval/scripts/ui_probe.py) 取证，再对照 `U1–U10` 打分：

```bash
# 1) 审计多分辨率截图（越界裁切、面板重叠、探索遮挡%、WCAG 对比度、焦点死路/陷阱、结算跳过标志）
python skills/game-ui-eval/scripts/ui_probe.py --screens shots/ --manifest widgets.json --out probe_out

# 2) 审计 60fps 动态录屏 / GIF（首帧响应、弹簧收敛 vs 硬切、1s 闪光红线 ≤3 次与帧号拼图）
python skills/game-ui-eval/scripts/ui_probe.py rec.gif --fps 60 --out probe_out
```

| 维度 | 核心评测内容 | 达标门槛（AI 代评封顶 `4.5`，`5.0` 须真人实机确认） | 必备证据 |
|---|---|---|---|
| **U1 布局结构与探索遮挡** | 黄金区划、探索 HUD 占比 `≤ 12%`、中心视野锥零遮挡、任务 `≤ 3` | 占比 `≤ 12%` + 脱战自动淡出，零重叠 | `layout_report.md` + 标注图 |
| **U2 信息层级与对比度** | 主/次/辅三层降噪、字号阶梯、WCAG 正文 `≥ 4.5:1` / 图形 `≥ 3:1` | 核心正文与数值全线 `≥ 4.5:1`，色盲双编码 | 对比度测量表 |
| **U3 像素九宫与六态** | 锁四角平铺底纹、`NEAREST` 锐度、`1px` 斜切、完整六态 | 四角等比锐利无拉伸，按下第 `1f` 瞬沉反转高光 | 局部放大截图 |
| **U4 纸娃娃与差值清晰度** | 8–10 装备槽、分层纸娃娃联动、绿升红降差值卡（含反向负重标红） | 选中脉冲目标槽，换装同步战斗形象，差值带 `▲/▼` | 换装前后对比 / 录屏 |
| **U5 焦点拓扑与记忆** | 5 层路由栈锁底、`pop` 归还焦点、零死路/陷阱、键鼠/手柄字形 `1f` 切换 | 纯手柄走通全生命周期零死路，弹窗不击穿 | `ui_probe` 焦点图审计 |
| **U6 二阶弹簧与错峰级联** | `unscaledDt` 弹簧过冲收敛、对角 `22ms` 级联 `≤ 180ms`、游标飞跃 | 收尾容差归位零漂移，级联轻快不拖沓 | `motion_timeline.csv` |
| **U7 打击联动与顿帧解耦** | 世界顿帧时 UI 照常推进、`1f` 瞬断 + `2f` 闪白 + `180ms` 残影 + 局部微震 | 仅抖血槽、文字稳如磐石，飘字池化防叠屏 | 60fps 逐帧拼图 |
| **U8 分拍结算与二段跳过** | 4 拍确定性揭示 + 首次按确认吸附终态、二次按再退出 | 有完整节奏且支持两段式防误退跳过 | 结算录屏 + `settlementSkip` |
| **U9 多分辨率安全区** | `16:9` / `21:9` / `9:16` 零越界、零重叠、`4–8%` 安全区内缩 | 三纵横比与 `9:16` 垂直重排全线零裁切 | 三屏 `audit_*.png` |
| **U10 克制护栏与无障碍** | 1s 闪光 `≤ 3` 次（WCAG 2.3.1）、减动/减闪/字号开关、设置脏数据守卫 | 全部无障碍降级开关真实生效，无闪光超限 | `events.md` + 设置预览图 |

**一票否决红线（命中任一条直接打回列 P0 / P1）**：
1. **越界或重叠（P0）**：任一纵横比下关键顶层面板越界裁切或交集面积 `> 0`；
2. **对比度不及格（P0/P1）**：核心正文或数值 `< 3.0:1`（P0）/ `< 4.5:1`（P1）；
3. **顿帧冻死 UI 或焦点死路（P0）**：世界顿帧冻住 UI 动效，或手柄存在不可达/出度 `0` 死路与焦点陷阱；
4. **闪光超限或结算禁跳（P0）**：任意 1 秒内高对比闪光 `> 3` 次且无降闪开关，或结算屏不可跳过；
5. **探索屏霸 / 像素破相 / 单键误退（P1/P0）**：探索 HUD 占比 `> 12%`（`> 20%` 升 P0）、九宫格拉伸糊边、级联 `> 300ms`，或结算跳过直接误退丢战利品浏览。

---

## 第 10 章 · 多引擎参考代码索引、验证边界与四联 Agent Skills 工作流

### 10.1 多引擎参考代码索引与诚实验证声明

本仓库提供 Godot 4.x、Phaser 3 / HTML5 Canvas 与 Unity C# 三套完整参考实现（均已字节级镜像同步至 [`skills/game-ui-add/examples/`](skills/game-ui-add/examples/)）：

| 引擎 | 核心文件清单 | 验证边界（诚实披露） |
|---|---|---|
| **Phaser 3 / HTML5 Canvas** | [`ui-director.js`](code/phaser/ui-director.js)、[`ui-screen-router.js`](code/phaser/ui-screen-router.js)、[`paperdoll-stat-delta.js`](code/phaser/paperdoll-stat-delta.js)、[`settlement-director.js`](code/phaser/settlement-director.js)、[`spring-ui.js`](code/phaser/spring-ui.js)、[`ui-style-tokens.js`](code/phaser/ui-style-tokens.js)、[`platform-safe-area.js`](code/phaser/platform-safe-area.js) 及 10 屏 6 风格实验室 [`demo/engine/pixelui.js`](demo/engine/pixelui.js) | **已在无头 Chromium 60Hz 确定性环境实跑验证**（含四纵横比零重叠、非对称 iOS 净空与动态录屏验收） |
| **Godot 4.x (GDScript)** | [`ui_director.gd`](code/godot/ui_director.gd)、[`ui_screen_router.gd`](code/godot/ui_screen_router.gd)、[`paperdoll_stat_delta.gd`](code/godot/paperdoll_stat_delta.gd)、[`settlement_director.gd`](code/godot/settlement_director.gd)、[`spring_animator.gd`](code/godot/spring_animator.gd)、[`ghost_bar.gd`](code/godot/ghost_bar.gd)、[`pixel_panel_style.gd`](code/godot/pixel_panel_style.gd)、[`ui_style_tokens.gd`](code/godot/ui_style_tokens.gd)、[`platform_safe_area.gd`](code/godot/platform_safe_area.gd) | 严格按 Godot 4.x 官方 API 编写并核对逻辑，**未在本地 Godot 编辑器实机打开运行**；接入工程前请先在空场景验证节点与脚本挂载 |
| **Unity C# (UGUI)** | [`UIDirector.cs`](code/unity/UIDirector.cs)、[`UIScreenRouter.cs`](code/unity/UIScreenRouter.cs)、[`PaperdollStatDelta.cs`](code/unity/PaperdollStatDelta.cs)、[`SettlementDirector.cs`](code/unity/SettlementDirector.cs)、[`SpringUIAnimator.cs`](code/unity/SpringUIAnimator.cs)（完整目录见 [`code/unity/`](code/unity/)） | 严格按 Unity UGUI / Input System 官方 API 编写并核对逻辑，**未在本地 Unity 编辑器实机打开运行**；接入前请先验证挂载与引用 |

### 10.2 四联 Agent Skills 端到端实战工作流

本手册的整套工程体系已提炼为四个完全自包含（每个 `SKILL.md ≤ 60` 行）、正交协作的 Agent Skills，可直接喂给 Claude Code / Codex / Antigravity：

| 阶段 | Skill | 核心输入 → 输出 | 对应目录 |
|---:|---|---|---|
| **1. 立项定预算** | **`game-ui-brief`** | 模糊需求（「做高级点/像大作」）→ 品类选型 + 10 屏流转表 + 量化施工卡与红线 | [`skills/game-ui-brief/`](skills/game-ui-brief/) |
| **2. 画结构蓝图** | **`game-ui-layout`** | 施工卡 → 19 大界面蓝图（含 [`screens-16-to-19-specialized-genres.md`](skills/game-ui-layout/references/screens-16-to-19-specialized-genres.md)）+ 运行 [`generate_blueprint.py`](skills/game-ui-layout/scripts/generate_blueprint.py) 一键生成零重叠 `widgets.json` | [`skills/game-ui-layout/`](skills/game-ui-layout/) |
| **3. 写架构落地** | **`game-ui-add`** | 布局蓝图 → 接入 `UIDirector` / `UIScreenRouter` / 9-Slice / 弹簧 / 残影条 / 四拍结算 | [`skills/game-ui-add/`](skills/game-ui-add/) |
| **4. 取证验收** | **`game-ui-eval`** | 多分辨率截图 + 60fps 录屏 → `ui_probe.py` 客观证据 + `U1–U10` 评分与 P0/P1/P2 返工清单 | [`skills/game-ui-eval/`](skills/game-ui-eval/) |

### 10.3 深度研究底稿与量化参考库

本手册全部阈值、多美术风格 Token、全平台规范与 16 大品类拆解均沉淀自六篇源码级研究底稿，方便按需下钻查阅：

- [① 权威参考库、GDC 核心方法论与人因工程法则](source-notes/research/01-ui-databases-and-core-laws.md)（Game UI Database / Interface In Game、5 组 GDC 演讲、12 款游戏总索引、眼动视锥与 10 大反模式）
- [② 十大全生命周期界面量化拆解](source-notes/research/02-ten-lifecycle-screens-deconstruction.md)（10 大界面区划比例、三端输入映射、`15s` 回滚、`650–850ms` 长按确认、`250–350ms` 嵌套词条安全三角与 `280–350ms` 结算跳过保护锁）
- [③ 四大战斗原型、三大背包范式与纸娃娃 / 属性差值蓝图](source-notes/research/03-genre-combat-and-inventory-blueprints.md)（扇形手牌几何公式、8 扇区径向轮盘、12 层纸娃娃 Z-Order 与极性反转差值算法）
- [④ 八大现代游戏 UI 美术风格与皮肤 Token 体系](source-notes/research/04-eight-visual-art-styles-and-skin-tokens.md)（角几何、描边、投影、字体、弹簧参数与跨引擎落地配方）
- [⑤ Steam PC / Steam Deck · iOS 灵动岛 · Poki 网页全平台流程契约](source-notes/research/05-steam-ios-poki-platform-flows.md)（Deck Verified、`59pt/34pt` 非对称硬件安全区、`44pt` 触控与 Poki SDK 生命周期）
- [⑥ 覆盖 90%+ 市面游戏的 16 大品类 UI 布局总矩阵](source-notes/research/06-universal-90pct-genre-layout-matrix.md)（16 类屏幕流图、HUD 占比预算、输入拓扑与风格推荐）

### 10.4 在线 12 页签（22 种实机布局）× 8 风格 × 5 平台交互实验室

想要一键实测「**全部 8 套程序化美术皮肤实时变脸**」「Steam Deck `16:10` 与 iOS 灵动岛 `9:16` 非对称净空」「技能星图 `680ms` 长按充能确认 + NPC 对话嵌套词条商店」「战棋 SRPG 战前预测与悔棋」「Poki 0-Click 即玩与 2× 激励」「iOS 五栏主城/抽卡/通行证/横屏扇形轮盘 + 拖曳取消区」「策略建造蓝图坞 / FPS 八向轮盘 / 生存双栏拆箱合成」以及「格斗 / 竞速 / 视觉小说 / 放置增量（`×1/×10/×100/MAX`）」，直接点击下方截图进入在线实验室：

<a href="https://chaojijunquan.github.io/game-ui-guide/demo/pixel-ui-lab.html"><img src="images/lab-screenshot.png" alt="Game UI Lab v3.5 十二页签二十二种布局八风格五平台交互实验室截图" width="100%"></a>

---

## 第 11 章 · 八大现代游戏 UI 美术风格与视觉 Token 落地指南

前面十章打好了**跨风格通用的骨架**（界面栈、视觉动线、焦点记忆、零重叠几何、弹簧物理），而真正决定一款游戏「一眼识别度」的，是挂在这套骨架上的**视觉风格 Token（Art-Style Skin Tokens）**。

本仓库总结了覆盖 **90%+ 市面主流游戏**的八大 UI 美术语言，且**全部 8 套程序化渲染皮肤（含暗黑哥特锻铁与二次元玻璃态）均已内置于在线实验室中支持一键实时换肤**：

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig19-eight-art-style-tokens.png">
  <img alt="图 19：八大现代游戏 UI 美术风格与几何/材质/动效 Token 图谱" src="images/diagrams/light/fig19-eight-art-style-tokens.png" width="100%">
</picture>

<img src="images/gif09-six-art-styles-morph.gif" alt="同一套架构在六大现代游戏 UI 美术风格间一键无缝切换演示" width="100%">

### 11.1 八大风格几何、材质、动效与反模式总表

| 风格家族 | 代表作品 | 角几何与描边 Token | 投影 / 底纹与字体 | 推荐弹簧 `(ω, ζ)` | 音频瞬态特征 | 高频致命反模式 |
|---|---|---|---|---:|---|---|
| **1. 像素奇幻** (`pixel`) | *Sea of Stars*, *Stoneshard* | 9-Slice 四角 `7px` 锁死 + `1px` 受光斜切 | `NEAREST` 离屏缓存平铺底纹 + 高清双层字 | `26, 0.58` | 清脆 8/16-bit 短促拨片与铜铃 | 中心线性 Stretch 拉花；把 `8px` 中文塞进低分画布糊成泥 |
| **2. 极简战术** (`minimal`) | *Into the Breach*, *明日方舟* | **`45°` 切角多边形** + `1.5px` 锐利单线 + 十字刻度 | 深岩灰磨砂底板 `#121822` + 无衬线等宽数字 | `40, 0.88` | 干脆机械继电器咔哒声 | 过度堆叠噪点/发光装饰破坏战术一眼速读 |
| **3. 波普斜切** (`pop`) | *Persona 5*, *Hi-Fi Rush*, *Balatro* | **`-4°` 平行四边形斜切** + `2.5px` 粗墨框 | **`3px 3px 0` 硬偏移实黑投影** + 高撞色红/黄/黑 | `36, 0.55` | 漫画纸页啪嗒声 + 贝斯重拍 | 所有非活跃文字都狂斜导致晕眩；斜切超出容器边界裁切文字 |
| **4. 糖果圆角** (`juicy`) | *Poki*, *Clash Royale*, *Supercell* | **`16–22px` 大胶囊圆角** + 深色 `4px` **3D 底部厚度唇** | 顶部白色果冻高光条 + 饱满高明度纯色 | `30, 0.52` | Q 弹气泡啵声 + 欢快木琴和弦 | 缺少底部暗唇变扁平；文字过长破坏休闲游戏的纯图标直观性 |
| **5. 科幻全息** (`scifi`) | *Dead Space*, *Cyberpunk*, *Apex* | 霓虹青/琥珀**四角技术括号** + 截断细边 | 极淡水平扫描线 (`14%` 透明) + 分段能量格 | `38, 0.82` | 合成器高频扫频与电子脉冲 | 扫描线与发光色过亮拉低文字对比度至 `< 4.5:1` |
| **6. 手绘暖纸** (`cozy`) | *动物森友会*, *灵魂摆渡人*, *Dorfromantik* | 暖羊皮纸 `#f6efe0` + 棕墨双框 + **内虚线缝边** + 火漆角点 | 柔和暖棕阴影 + 圆润手写感标题字 | `24, 0.65` | 纸张翻页沙沙声 + 温暖木笛 | 亮色纸底上误用浅金/浅绿字导致对比度跌破 `3:1` |
| **7. 暗黑哥特** (`gothic`) | *艾尔登法环*, *暗黑破坏神 IV*, *博德之门 3* | 锻铁暗框 + `1px` 细金蚀纹 + 顶部菱形冠饰 | 极深炭黑底 + 衬线体 + 边缘羽化暗罩 | `32, 0.85` | 厚重铁石摩擦 + 低沉铜钟 | 装饰花边过宽挤占词条空间；暗金配暗灰字在电视上看不清 |
| **8. 二次元玻璃** (`flagship-glass`) | *原神*, *崩坏：星穹铁道*, *鸣潮* | `8px` 轻圆角 + **`0.5px` 顶部高亮折光线** + 极细菱形标 | 高斯磨砂半透明底板（不透明度 `≥ 82%`） | `32, 0.72` | 晶莹玻璃风铃 + 轻柔竖琴 | 磨砂底板透明度过低，人物高光背景透过来把白字吞没 |

> [!IMPORTANT]
> **换肤不换骨的硬红线**：无论切换到哪套美术风格（特别是亮色系的 `手绘暖纸 cozy` 与高对比的 `波普斜切 pop`），所有正文与关键数值在底板上的 **WCAG 对比度必须严格 `≥ 5.5:1`**（最低底线 `4.5:1`），且斜切/阴影几何必须严格裁切在 `[x, y, w, h]` 包围盒内，确保多风格一键切换时 **零重叠、零越界**。

完整跨引擎 Token 字典与 Canvas / Godot `StyleBoxFlat` / Unity UI Toolkit 落地配方见 [`source-notes/research/04-eight-visual-art-styles-and-skin-tokens.md`](source-notes/research/04-eight-visual-art-styles-and-skin-tokens.md)。

---

## 第 12 章 · 三大终端生态全流程契约：Steam PC / Steam Deck · iOS 灵动岛 · Poki 网页

同样一套游戏，搬上 **Steam PC / Steam Deck**、**iOS App Store** 或 **Poki 网页端**，决不能只是「把 16:9 画布等比缩小」。三大发行生态各自有极其刚性的硬件净空、审核标准与用户心理预期。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig20-steam-deck-ios-poki-ecosystems.png">
  <img alt="图 20：Steam PC / Steam Deck、iOS 灵动岛与 Poki 网页全平台契约对比" src="images/diagrams/light/fig20-steam-deck-ios-poki-ecosystems.png" width="100%">
</picture>

### 12.1 Steam PC & Steam Deck Verified（`16:10` 掌机护栏）

- **Steam PC（`16:9` / `21:9` / `32:9`）**：外缘 `4%–5%` 对称安全区；超宽带鱼屏下探索 HUD 贴安全区外角不拉胖，背包/弹窗做**最大阅读宽度居中收敛**防大幅转头疲劳；监听最近输入设备实现键鼠/手柄图标 `1f` 无感热切换。
- **Steam Deck Verified（`1280×800` `16:10` 黄金护栏）**：
  1. **可读性底线**：7 英寸掌机屏上任何关键信息字号不得低于 `12–14px`（换算 1080p 基准约 `18–21px`），关键交互控件高 `≥ 18px`；
  2. **100% 原生手柄图标**：界面绝不残留 `按 [E] 交互` 等硬编码键盘字样，且彻底消除「必须用鼠标悬停才能看懂」的小字孤岛；
  3. **`16:10` 纵向富余空间利用**：`672×420` / `1280×800` 比 `16:9` 多出 `11%` 纵向高度，应让主视口与网格列表自然舒展而非上下黑边或纵向拉伸。

### 12.2 Poki / CrazyGames 网页即点即玩微循环（界面 11）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig21-poki-instant-play-loop.png">
  <img alt="图 21：Poki 网页即点即玩 0-Click 首屏、极简局内与合规 2x 激励微循环" src="images/diagrams/light/fig21-poki-instant-play-loop.png" width="100%">
</picture>

<img src="images/gif10-poki-and-ios-flows.gif" alt="Poki 网页 0-Click 即玩循环与 iOS 竖屏主城/抽卡/双轨通行证/横屏轮盘实机演示" width="100%">

- **阶段 1 · `0-Click` 实时可玩首屏**：网页加载完毕（`gameLoadingFinished()`）后直接呈现鲜活运转的游戏世界（角色已在自动奔跑/待机），中央仅悬浮大号果冻 `▶ PLAY` 胶囊按钮，右上角仅放纯图标的静音/皮肤/全屏按钮——**零注册登录墙、零长篇文字教程**，玩家首触或按任意键 `3 秒` 内开玩。
- **阶段 2 · 极简局内 HUD（`< 8%–10%`）**：顶部仅保留分数、生命图标与暂停/静音纯图标按钮，做到**免多语言翻译的全球零门槛理解**；浏览器失焦或切标签页立即自动暂停并静音。
- **阶段 3 · 秒重开与合规双轨激励**：结算页展示新纪录与下一皮肤解锁进度条拉动复玩欲，底部并列**同级清晰、零重叠**的 `[▶ 2× 激励双倍]` 与 `[↻ 普通领取 / 直接重开]`，严禁暗黑模式伪造关闭键或无提示强弹插屏。
- **SDK 生命周期铁律**：`loadingFinished()` → 首触 `gameplayStart()` → 暂停/结算 `gameplayStop()` → 静音并锁输入后再调 `commercialBreak()` / 玩家主动点击后调 `rewardedBreak()`。

### 12.3 iOS App Store 灵动岛非对称净空、主城商业化与横屏搓招（界面 12 & 13）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig22-ios-mobile-lobby-and-thumb-wheel.png">
  <img alt="图 22：iOS 9:16 竖屏五栏拇指主城、双轨通行证/抽卡与横屏浮动摇杆扇形技能轮盘" src="images/diagrams/light/fig22-ios-mobile-lobby-and-thumb-wheel.png" width="100%">
</picture>

- **非对称硬件安全区（Apple HIG 硬线）**：
  - 竖屏 `9:16`：**顶部必须内缩 `≥ 59pt`（约 `4.5%+`）彻底避让灵动岛/刘海**，**底部必须内缩 `≥ 34pt`（约 `3.1%+`）彻底避让 Home 指示条**；绝不能用对称的 `min(w,h)` 边距偷懒！
  - 所有可交互控件最小点击热区严格 `≥ 44×44pt`，并采用 `safe.y + safe.h` 统一计算底边锚点。
- **竖屏五栏拇指主城与商业化克制**：顶部净空下沿放紧凑体力 (`118/120`) 与双货币条；中部承载实时纸娃娃立绘、双轨通行证（免费轨 vs 进阶轨 + 一键领奖）或抽卡五/十连错峰金光翻牌（**强制配一键跳过**）；底部固定**五栏拇指导航坞**并抬高居中 `出战` 主 CTA；杜绝把屏幕贴成令人焦虑的「红点墙」。
- **横屏（`19.5:9`）动作摇杆与扇形技能轮盘**：左侧采用**随左拇指首次落点生成的浮动虚拟摇杆**（死区 `15%`，防搓偏滑出圆圈断移动）；右侧按拇指自然圆弧排布「大普攻键 + 3 技能扇弧 + 大招充能环」；指向性技能按住拖入右上红色「✕ 取消施法区」即可零消耗撤回。

完整平台验收清单见 [`source-notes/research/05-steam-ios-poki-platform-flows.md`](source-notes/research/05-steam-ios-poki-platform-flows.md)。

---

## 第 13 章 · 现代 90%+ 市面 16 大品类 UI 布局总图谱

在第 2 章 6 大核心品类之上，补齐策略建造/塔防、FPS/生存轮盘以及格斗、赛车、MOBA、二次元长线、网页即玩、视觉小说与放置增量等 **16 大主流品类**，构成覆盖市面 90%+ 游戏的完整选型总图谱。

### 13.1 策略建造 / 塔防蓝图坞 × FPS / 生存八向快捷轮盘（界面 14 & 15）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig23-builder-dock-and-radial-wheel.png">
  <img alt="图 23：Steam 策略建造/塔防蓝图坞与 FPS/生存八向快捷轮盘架构" src="images/diagrams/light/fig23-builder-dock-and-radial-wheel.png" width="100%">
</picture>

<img src="images/gif11-steamdeck-builder-radial.gif" alt="Steam Deck 16:10 下的策略建造蓝图坞、炮塔射程预影与 FPS 八向快捷轮盘演示" width="100%">

- **策略建造 / 塔防蓝图坞（Builder / TD）**：
  - **顶栏净产速条**：不只显示库存总量，更要并列实时净产速（如 `矿石 240 (+18/s) · 电力 82% · 波次 7/15`），消灭玩家心算经济账；
  - **网格放置预影与射程圈**：拖放建筑时实时显示 `3×3` 绿/红合法占位格与虚线攻击/覆盖半径；
  - **右侧紧凑实体检视卡 + 底部蓝图坞**：选中已建炮塔即亮升级属性差值与目标策略切换（`首领优先 / 最近 / 群伤`）；底部分类蓝图坞支持 `[1–4]` 热键与 `9:16` 竖屏纵向四段零重叠重排。
- **FPS / 英雄射击 / 生存八向快捷轮盘（8-Sector Radial Wheel）**：
  - 顶部紧凑指南针方位条（`NW 315°` + 敌情标记）+ 左下极简弹药微条，中心保持准星微弧状态；
  - 长按快捷键唤出 **8 扇区径向轮盘**（正好契合手柄右摇杆八向肌肉记忆），激活扇区以二阶弹簧外扩 `+7px`；**中心 `35%` 直径设为取消死区**，并提供「松开触发 / 按 R3 确认」双模式防误饮稀有回复品。
- **生存双栏拆箱与快捷合成（Survival Split-Crate & Quick Craft）**：
  - 左侧玩家随身背包 + 快捷合成配方列表（自动聚合箱内与背包材料并以红/绿进度条示缺），右侧场景储物箱支持一键转移、`[P]` 堆叠拆分，横竖屏均严格零重叠。

### 13.2 现代 90%+ 市面 16 大品类速查选型矩阵与可执行蓝图生成器

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig24-sixteen-genre-coverage-map.png">
  <img alt="图 24：现代 90%+ 市面游戏 16 大品类 UI 布局速查选型矩阵" src="images/diagrams/light/fig24-sixteen-genre-coverage-map.png" width="100%">
</picture>

<img src="images/gif13-fighting-racing-vn-idle.gif" alt="格斗双残影气槽、竞速转速表、视觉小说立绘分支与放置增量四类专项布局实机演示" width="100%">

| # | 游戏品类 | 推荐 HUD 占比 | 核心不可替代 UI 骨架 | 首选美术风格 | 主力平台适配重点 |
|---:|---|---:|---|---|---|
| 1 | **实时动作 ARPG** | `≤ 10%` | 四角外推 + 顿帧解耦残影条 + 闪避冷却 | 像素 / 暗黑哥特 | Steam / Deck · 中心 `65%` 零遮挡 |
| 2 | **FPS / 英雄射击** | `≤ 12%` | 准星微弧状态 + 顶指南针 + 8 扇区轮盘 | 科幻全息 / 极简战术 | PC / 主机 · 低延迟外周受击方向弧 |
| 3 | **格斗 Fighting** | `≤ 11%` | 顶对称双镜血槽与倒计时 + 底部气槽/连击 | 波普斜切 / 街机 | `60fps` 逐帧响应 · 严禁遮挡双角色脚部 |
| 4 | **赛车 / 体育** | `≤ 10%` | 右下极速/档位仪表 + 左上圈数名次 + 轻小图 | 极简战术 / 科幻 | 高速外周余光速读 · 换挡红线呼吸提醒 |
| 5 | **回合制 JRPG** | `13%–16%` | 顶 CTB 双回合时间轴 + 敌弱点破盾 + 指令轮 | 像素奇幻 / 波普斜切 | 全平台 · 手柄四键直映降操作步数 |
| 6 | **战棋策略 SRPG** | `14%–19%` | 确认前战前预测卡 + 地形海拔 `ΔH` + 红格预警 | 极简战术 / 像素 | PC / Deck · 未攻击前无损撤回移动 |
| 7 | **策略建造 / 塔防** | `15%–20%` | 顶净产速波次条 + 绿/红占位射程预影 + 蓝图坞 | 极简战术 / 手绘暖纸 | Steam / 竖屏重排 · 右侧紧凑实体检视 |
| 8 | **卡牌肉鸽** | `16%–20%` | 敌头顶算后精确意图 + 底扇形弹簧手牌 + 能量堆 | 波普斜切 / 像素 | PC / iOS · 悬停抬升与邻牌避让 |
| 9 | **生存建造** | `12%–16%` | 多维生理环（饱/温/理智）+ 左侧折叠配方树 | 手绘暖纸 / 科幻 | PC / 主机 · 快捷合成与径向轮盘 |
| 10 | **模拟经营 Cozy** | `≤ 10%` | 右上时钟季节资金 + 底部 12 格工具栏直映背包 | 手绘暖纸 / 像素 | 全平台 · 极简低压留白与直读库存 |
| 11 | **银河城 / 平台** | `≤ 8%` | 极简左上血格/魔力珠 + 一键半透房间网格小图 | 像素奇幻 / 暗黑哥特 | PC / Deck · 严格整数缩放护眼 |
| 12 | **视觉小说 / 推理** | `22%–26%` | 中下高清对话框 + 发言立绘提亮 + 证据手帐/回看 | 手绘暖纸 / 玻璃态 | 全平台 · 两段式打字机 + 自动播放/快进 |
| 13 | **MOBA / 手游动作** | `14%–18%` | 左下浮动虚拟摇杆 + 右下扇形技能轮盘 + 取消区 | 二次元玻璃 / 科幻 | iOS 横屏 `19.5:9` · 避让左侧灵动岛 |
| 14 | **二次元抽卡长线** | 局外全屏 | 五栏拇指主城 + 双轨通行证 + 抽卡错峰翻牌跳过 | 二次元玻璃 / 极简 | iOS `9:16` / 横屏 · 非对称 `59pt/34pt` |
| 15 | **Poki 网页即玩** | `< 8%` | `0-Click` 实时首屏 + 纯图标顶栏 + 合规 2× 激励 | 糖果圆角 (`juicy`) | Web 双端 · SDK `gameplayStart/Stop` |
| 16 | **放置 / 数值增量** | `18%–24%` | 顶大数倍增产速 (`1.24M/s`) + 折叠升级列表 | 糖果圆角 / 极简 | 单手竖屏 · 批量买 `×1 / ×10 / MAX` |

全部 16 大品类的完整屏幕流转图见 [`source-notes/research/06-universal-90pct-genre-layout-matrix.md`](source-notes/research/06-universal-90pct-genre-layout-matrix.md)，专项高频品类（技能星图、对话商店、战棋预测、生存拆箱、格斗、竞速、视觉小说、放置增量）的七段式工程蓝图见 [`skills/game-ui-layout/references/screens-16-to-19-specialized-genres.md`](skills/game-ui-layout/references/screens-16-to-19-specialized-genres.md)。

你可以直接用仓库自带的可执行脚本 [`skills/game-ui-layout/scripts/generate_blueprint.py`](skills/game-ui-layout/scripts/generate_blueprint.py) 按任意「16 品类 × 8 美术风格 × 5 平台」组合一键生成零重叠布局说明与可直接送入 `ui_probe.py` 验收的 `widgets.json`：

```bash
# 查看全部 16 大品类与 19+ 标准界面 ID
python skills/game-ui-layout/scripts/generate_blueprint.py --list

# 示例：生成 Steam Deck 16:10 极简战术风格的战棋 SRPG 布局蓝图与机检 manifest
python skills/game-ui-layout/scripts/generate_blueprint.py --screen combat_srpg --platform steam-deck --aspect 16:10 --style minimal --out-manifest srpg_widgets.json --out-md srpg_blueprint.md
```


