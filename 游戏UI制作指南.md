# 游戏精美像素动态 UI 制作指南

> 2026-12 版。给独立游戏开发者与 AI 编程助手的实战手册：把「精致像素工艺」「丝绸般飘逸动效」「`game-hit-feel` 打击感联动」与「多分辨率/手柄/无障碍工程护栏」整合进一套可复制、可机检的体系。
>
> 在线动手调参：[**▶ 像素动态 UI 实验室**](https://chaojijunquan.github.io/game-ui-guide/)（[本地源码](demo/pixel-ui-lab.html)）

---

## 目录

1. [为什么你的像素 UI 看着廉价、动着死板](#1-为什么你的像素-ui-看着廉价动着死板)
2. [双层渲染法则：像素锐利与丝滑动态兼得](#2-双层渲染法则像素锐利与丝滑动态兼得)
3. [精致像素工艺：九宫格与 1px 受光斜切](#3-精致像素工艺九宫格与-1px-受光斜切)
4. [视觉层级与色板：三层降噪与 WCAG 硬线](#4-视觉层级与色板三层降噪与-wcag-硬线)
5. [飘逸的数学：二阶阻尼弹簧](#5-飘逸的数学二阶阻尼弹簧)
6. [错峰级联、丝带舒展与相位微呼吸](#6-错峰级联丝带舒展与相位微呼吸)
7. [与打击感深度联动：真实时间与双层滞后血条](#7-与打击感深度联动真实时间与双层滞后血条)
8. [控件六态与微打击感循环](#8-控件六态与微打击感循环)
9. [手柄焦点栈与丝滑追赶游标](#9-手柄焦点栈与丝滑追赶游标)
10. [多分辨率与安全区：一套锚点通吃三屏](#10-多分辨率与安全区一套锚点通吃三屏)
11. [单一入口架构 UIDirector 与多引擎落地](#11-单一入口架构-uidirector-与多引擎落地)
12. [客观取证与 U1–U8 评测体系](#12-客观取证与-u1u8-评测体系)

---

## 1. 为什么你的像素 UI 看着廉价、动着死板

绝大多数独立游戏的像素 UI 败在三个割裂：

1. **有布局，没质感**：纯色矩形框 + 灰底灰字，缺乏 1px 受光斜切与材质底纹，像临时白盒；
2. **有静态图，没生命**：面板 1 帧硬切弹出、游标机械瞬移、列表死板同时冒出，缺少物理惯性与韵律；
3. **和战斗打击感脱节**：战斗层做了 6 帧顿帧和震屏，UI 要么一起冻死、要么整屏字跟着相机乱晃、要么血条硬切毫无冲击力。

把这三件事收束成一个单一入口 **`UIDirector`**，就是精美像素动态 UI 的七大支柱：

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig01-seven-pillars.png">
  <img alt="精美像素动态 UI 七大支柱全景" src="images/diagrams/light/fig01-seven-pillars.png" width="100%">
</picture>

看同一套操作在「死板白盒」与「七支柱全开」下的直观差别：

<img src="images/gif01-dead-vs-alive-ui.gif" alt="死板白盒与精致像素动态 UI 同帧对比" width="100%">

---

## 2. 双层渲染法则：像素锐利与丝滑动态兼得

做像素 UI 最常遇到的矛盾是：**像素画讲究整数网格不闪烁，但飘逸动态需要丝滑的弹性缩放、微倾与游标滑行。**

参考 *Celeste*、*Sea of Stars* 与 *Balatro* 的工程实践，解法不是二选一，而是**分层**：

1. **Layer 1 · 原生像素缓存层（`NEAREST` 采样）**：九宫格边框、底纹平铺、16×16 像素图标全部在 1× 整数逻辑网格上预绘缓存（如逻辑画布 `480×270`，在 1080p 下正好 `4×` 整数倍），确保每条边、每个角饰的像素等宽锐利；
2. **Layer 2 · 高清弹簧合成层（60Hz 连续变换）**：把已经锐利画好的整块面板/槽位/游标作为缓存，在显示分辨率下做二阶弹簧平移、微小弹性缩放（`0.92x ↔ 1.08x`）与流光遮罩；同时保留一个「严格整像素吸附」开关给纯复古党。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig02-dual-layer-pixel.png">
  <img alt="双层渲染法则示意图" src="images/diagrams/light/fig02-dual-layer-pixel.png" width="100%">
</picture>

---

## 3. 精致像素工艺：九宫格与 1px 受光斜切

让像素框瞬间摆脱「廉价矩形」的四个硬功夫：

- **九宫格四角锁死**：以 `24×24` 源图为例，四角 `7×7` 永远不缩放拉伸，承载外廓、圆切角与 3×3 宝石/铆钉角饰；
- **边与中心必须 Tile 平铺**：带羊皮纸纤维、星尘微噪或石纹的底板如果线性拉伸（Stretch），会把 `1px` 材质拉成长条色块；必须改用平铺（Tile）维持统一像素密度；
- **1px 受光斜切（Specular Bevel）**：最外 `1px` 深色外廓剥离背景 → 上/左 `1px` 受光亮脊 → 主框体 → 下/右 `1px` 压暗回阴影；
- **图标集群与 1px 轮廓**：16×16 像素图标控制在 4–5 色阶、外圈 1px 暗廓、左上 1–2px 亮斑高光点，避免过渲染糊成色泥。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig03-nine-slice-anatomy.png">
  <img alt="像素九宫格解剖与 1px 受光斜切" src="images/diagrams/light/fig03-nine-slice-anatomy.png" width="100%">
</picture>

---

## 4. 视觉层级与色板：三层降噪与 WCAG 硬线

精致不是「到处贴满金边」，而是**该亮的地方发光，该退的地方安静**：

| 层级 | 承载内容 | 视觉策略 | 硬指标 |
|---|---|---|---|
| **L1 主战斗层** | 血量、残影、核心技能冷却、危险预警 | 最高饱和 + 最锐 1px 外廓 | 对比度 ≥ `10:1` |
| **L2 次信息层** | 金币、背包格、词条数值、按钮文本 | 稳重中暗底板 + 高明度主字 | 正文 ≥ `4.5:1`（WCAG AA） |
| **L3 辅装饰层** | 中心暗纹、分割线、弱化角饰 | 亮度收敛在底板 ±12% 内 | 绝不干扰文字识别 |

同时遵守**色盲友好原则**：稀有度、选中态、危险预警绝不单靠颜色区分，一律叠加形状角标（如 `★ 传说` / `✦ 史诗` / `◆ 稀有`）或独立图标轮廓。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig09-hierarchy-contrast.png">
  <img alt="信息三层降噪与 WCAG 对比度对照" src="images/diagrams/light/fig09-hierarchy-contrast.png" width="100%">
</picture>

---

## 5. 飘逸的数学：二阶阻尼弹簧

为什么很多游戏 UI 做了缓动依然显得「死板」？因为线性插值（Lerp）和固定时长贝塞尔曲线在被打断时会瞬移或折角刹停，而**二阶阻尼弹簧天然携带速度惯性，随时打断依然丝滑**：

$$a = \omega^2 (x_{\text{target}} - x) - 2\zeta\omega v$$

| 档位 | $\omega$（刚度） | $\zeta$（阻尼比） | 过冲与落位体感 | 适用界面 |
|---|---:|---:|---|---|
| **飘逸灵动（推荐）** | `26` | `0.58` | 约 10% 轻盈回弹，~180ms 收敛 | 奇幻背包、战利品丝带、卡牌展开 |
| **标准均衡** | `32` | `0.72` | 约 4% 微弹，~150ms 落位 | 通用弹窗、技能说明浮窗 |
| **利落精准** | `40` | `0.88` | 几乎无过冲，~115ms 干脆落定 | 硬核战术列表、紧迫暂停菜单 |
| **危险反例（禁用）** | `28` | `< 0.35` | 反复震荡晃晕，拖慢阅读 | 禁止用于正文与高频控件 |

**三条工程铁律**：
1. 必须用真实时间 `realDt = min(unscaledDeltaTime, 0.05)` 步进；
2. 收尾必须设容差精确归位（`|target - x| <= 1e-3 && |v| <= 1e-3` 时吸附 `x = target; v = 0`），消灭永不停止的亚像素漂移；
3. **非对称进退场**：进场欠阻尼（140–220ms 展示飘逸），退场拉高刚度与阻尼（90–140ms 干脆收起）。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig04-spring-curves.png">
  <img alt="二阶阻尼弹簧曲线对比" src="images/diagrams/light/fig04-spring-curves.png" width="100%">
</picture>

---

## 6. 错峰级联、丝带舒展与相位微呼吸

把单个弹簧组合成「流动韵律」的三件套：

1. **对角波纹错峰级联（Staggered Cascade）**：打开 4×2 背包时，每个槽位按对角线距离错开启动：`delay_i = min((row + col) * 22ms, 180ms)`。**180ms 封顶**确保哪怕 40 格大背包也绝不拖泥带水。
2. **丝带横幅舒展与流光扫掠（Ribbon Unfurl & Sheen）**：重要奖励从中心向左右弹簧展开，燕尾带轻柔正弦摆动，展开过半触发一道 `220ms` 斜向金光扫过。
3. **相位差微呼吸**：传说/史诗道具按 `phase = slotIdx * 1.2` 错相上下缓浮 `±1.5px`（约 0.5Hz），绝不同步齐刷刷上下跳。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig05-stagger-cascade.png">
  <img alt="错峰级联时间轴与 180ms 封顶" src="images/diagrams/light/fig05-stagger-cascade.png" width="100%">
</picture>

<img src="images/gif02-spring-and-cascade.gif" alt="无弹簧硬切与二阶弹簧错峰级联对比" width="100%">

---

## 7. 与打击感深度联动：真实时间与双层滞后血条

如果你的游戏接入了 [`game-hit-feel-add`](https://github.com/chaojijunquan/game-hit-feel-guide)，战斗命中时会触发 `6f` 顿帧与 `trauma²` 相机震屏。此时 UI 层必须做好四件事：

1. **顿帧真实时间解耦**：`Engine.time_scale = 0.02` 或 `Time.timeScale = 0` 只冻世界模拟，**`UIDirector` 全程跑 `unscaledDeltaTime`**，UI 照常丝滑响应；
2. **双层滞后追赶血条（Ghost Bar）**：受击第 `1f` 主血条脆断 + 边框 `2f` 闪白，琥珀残影条停滞 **`180ms`**（刚好跨越 `6f = 100ms` 重击顿帧，让玩家在冻结放手后清清楚楚看见掉血块！），再以指数阻尼平滑追赶收束；
3. **局部微冲量隔离**：给**血槽容器本身**注入一记水平弹簧冲量（限幅 `±4~6px`），而**血量数字与其余 HUD 纹丝不动**——既有受击冲击，又不晃花眼；
4. **滚字计数与对象池飘字**：金币用指数滚轮加速跳字 + 弹簧缩放；伤害飘字固定对象池上限（默认 12），同屏水平避让不遮主角，受击用边缘柔光脉动而非整屏闪红。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig06-ghost-bar-timeline.png">
  <img alt="血条与打击感逐帧时序图" src="images/diagrams/light/fig06-ghost-bar-timeline.png" width="100%">
</picture>

<img src="images/gif03-ghost-bar-hitfeel.gif" alt="战斗顿帧解耦与双层滞后残影血条对比" width="100%">

---

## 8. 控件六态与微打击感循环

把打击感里的「预兆 → 确认 → 回弹」微缩进每一次点击：

- **Normal / Hover / Focus / Pressed / Selected / Disabled** 必须有真实像素斜切或轮廓差，禁止只改 `alpha = 0.8` 敷衍；
- **按下第 `1f`（≤ 16ms）**：整块按钮瞬间下沉 `1–2px`、顶部受光高光反转为凹陷阴影，同步发清脆短促点击音；
- **松开释放**：注入正向弹簧速度实现 `1.08x → 1.0x` 轻快回弹，确认触发感拉满。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig07-button-six-states.png">
  <img alt="像素控件六态与微打击感循环" src="images/diagrams/light/fig07-button-six-states.png" width="100%">
</picture>

---

## 9. 手柄焦点栈与丝滑追赶游标

用散落布尔变量（`is_paused`、`bag_open`、`confirm_open`）管菜单，在第三层弹窗必崩。正确做法是**界面栈（Screen Stack）+ 追赶游标（Glide Cursor）**：

- `push_screen(panel, first_focus)`：记录下层当前焦点、递归禁用下层焦点与鼠标（Godot `focus_behavior_recursive = DISABLED`；Unity `CanvasGroup.interactable = false`），为新栈顶默认聚焦首个控件；
- `pop_screen()`：隐藏栈顶，重新激活下层并精准归还记忆焦点；
- **丝滑追赶游标**：用四维弹簧 `(x, y, w, h)`（$\omega=34, \zeta=0.72$）让中空的四角流金游标带惯性飞跃到新控件外缘，并附四角微呼吸张合；详情浮窗（Tooltip）紧贴目标源点轻弹刷新。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig08-focus-stack-cursor.png">
  <img alt="界面栈焦点锁与丝滑追赶游标" src="images/diagrams/light/fig08-focus-stack-cursor.png" width="100%">
</picture>

<img src="images/gif04-glide-focus-cursor.gif" alt="瞬移游标与丝滑追赶焦点游标对比" width="100%">

---

## 10. 多分辨率与安全区：一套锚点通吃三屏

写死 `(x, y)` 绝对坐标只会在你的开发机上「看起来没问题」，一上 `21:9` 带鱼屏或 `9:16` 手机刘海屏立刻崩盘：

- **锚点外推**：左上血条锚 `Top-Left`，右上操作/金币锚 `Top-Right`，背包与弹窗居中或按竖屏自动切换上下堆叠；
- **安全区内缩**：关键交互 HUD 全部装入安全区容器（桌面/主机默认 `≥ 4%` 边距防电视过扫描，移动端实时读取 `DisplayServer.get_display_safe_area()` / `Screen.safeArea`），仅纯背景装饰允许出血；
- **字体与缩放底线**：1080p 下 PC 默认字号 `≥ 18px`、主机/电视 `≥ 26px`，并留出本地化约 `30%` 文本伸长余量。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig10-responsive-safe-area.png">
  <img alt="16:9、21:9 超宽与 9:16 竖屏安全区几何模型" src="images/diagrams/light/fig10-responsive-safe-area.png" width="100%">
</picture>

<img src="images/gif05-responsive-safe-area.gif" alt="三纵横比安全区与九宫格实时适配演示" width="100%">

---

## 11. 单一入口架构 UIDirector 与多引擎落地

不要在每帧 `_process` 里写 `$HealthBar.value = player.hp`，也不要在各个脚本里到处 `create_tween()`。让战斗/业务层只发语义事件，全部由 `UIDirector` 统一调度与管束无障碍预算（`reduce_motion`、`reduce_flash`、1 秒内闪光 `≤ 3` 次）：

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig11-ui-director-arch.png">
  <img alt="UIDirector 单一入口事件驱动架构" src="images/diagrams/light/fig11-ui-director-arch.png" width="100%">
</picture>

可直接复制的参考代码与接入清单：
- **Godot 4.x**：[`code/godot/ui_director.gd`](code/godot/ui_director.gd)、[`spring_animator.gd`](code/godot/spring_animator.gd)、[`ghost_bar.gd`](code/godot/ghost_bar.gd)、[`pixel_panel_style.gd`](code/godot/pixel_panel_style.gd)（按官方 API 编写，未在本地真机 Godot 编辑器打开运行，请先空场景验证）
- **Phaser 3 / HTML5 Canvas**：[`code/phaser/ui-director.js`](code/phaser/ui-director.js)、[`spring-ui.js`](code/phaser/spring-ui.js)（已在无头 Chromium 60Hz 实跑验证）
- **Unity C#**：[`code/unity/UIDirector.cs`](code/unity/UIDirector.cs)、[`SpringUIAnimator.cs`](code/unity/SpringUIAnimator.cs)（按官方 UGUI / Input System API 编写，未在本地真机 Unity 编辑器打开运行，请先空场景验证）

---

## 12. 客观取证与 U1–U8 评测体系

改完 UI 别凭感觉说「看起来不错」——用 `skills/game-ui-eval/scripts/ui_probe.py` 先取证再打分：

```bash
# 1) 审计多分辨率截图（越界裁切、控件重叠、安全区入侵、WCAG 对比度、焦点连通）
python skills/game-ui-eval/scripts/ui_probe.py --screens shots/ --manifest widgets.json --out probe_out

# 2) 审计 60fps 动态录屏 / GIF（首帧响应、平滑收敛 vs 1f 硬跳变、1s 闪光红线与帧号拼图）
python skills/game-ui-eval/scripts/ui_probe.py rec.gif --fps 60 --out probe_out
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig12-eval-radar.png">
  <img alt="U1-U8 评测雷达与红线门禁" src="images/diagrams/light/fig12-eval-radar.png" width="100%">
</picture>

### 五条一票否决红线（命中任一条直接列 P0 / P1）

1. **越界与重叠**：任一目标分辨率下关键 HUD 越界裁切或控件文字重叠；
2. **低对比不可读**：核心正文或数值对比度 `< 4.5:1`（`< 3.0:1` 直接 P0）；
3. **顿帧冻死 UI / 焦点死路**：战斗顿帧或暂停冻结 UI 动效，或手柄进弹窗出不来；
4. **闪光超限**：任意 1 秒内高对比闪光 `> 3` 次（WCAG 2.3.1）且无减闪开关；
5. **像素破相 / 动画失控**：九宫格边角拉伸变形、弹簧收尾漂移不归位、或级联总时长 `> 300ms`。

> **AI 代评硬封顶 `4.5` 分，`5.0` 分必须留给真人实机试玩书面确认。**
