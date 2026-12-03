<div align="center">

# 游戏 UI 制作指南（v2.0）

**Game UI Guide** · 全生命周期 10 大界面蓝图 × 6 大游戏品类范式 × 精致像素双层工艺 × 飘逸弹簧与打击感联动

[![License: MIT](https://img.shields.io/badge/License-MIT-7ef29d?style=flat-square)](LICENSE)
[![Godot 4](https://img.shields.io/badge/Godot-4.x-478cbf?style=flat-square&logo=godotengine&logoColor=white)](code/godot)
[![Phaser / Canvas](https://img.shields.io/badge/Phaser%20%2F%20Canvas-JS-8f5cf7?style=flat-square)](code/phaser)
[![Unity](https://img.shields.io/badge/Unity-C%23-222c37?style=flat-square&logo=unity&logoColor=white)](code/unity)
[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-4-f3c969?style=flat-square)](skills)

[**▶ 在线试玩**](https://chaojijunquan.github.io/game-ui-guide/) · [源码](demo/pixel-ui-lab.html) · [完整图文指南](游戏UI制作指南.md) · [四联 Agent Skills](#四联-agent-skills一键安装)

<img src="images/gif00-hero-showcase.gif" alt="游戏 UI v2.0 全生命周期演示：标题菜单、创角染色、8 槽分层纸娃娃换装与属性差值、低遮挡探索、ARPG 与回合卡牌双战、顿帧残影血条及四拍结算" width="100%">

<sub>从开始标题 → 角色创建 → 分层纸娃娃换装差值 → 低遮挡探索 → ARPG / 回合卡牌双战斗 → 顿帧解耦残影血条 → 四拍结算一键跳过。全部画面由本仓库单一像素引擎确定性逐帧渲染，零商业游戏录屏。</sub>

</div>

---

一份给独立游戏开发者与 AI 编程助手的**全游戏 UI 工程实战手册**（[`game-hit-feel-guide`](https://github.com/chaojijunquan/game-hit-feel-guide) 姊妹篇，v2.0 全面升级）：

- **懂全游架构与品类**：以 **`UIScreenRouter` 五层界面栈 + `UIDirector` 单一事件入口**统筹全生命周期 **10 大标准界面**，内置 **6 大品类布局矩阵**（ARPG / JRPG / 战棋 SRPG / 卡牌肉鸽 / 生存建造 / 模拟经营）与探索 HUD **`≤12%`** 遮挡硬预算
- **拆透核心系统界面**：从开始标题、dB 对数/冲突检测选项中心、三栏角色创建转台，到**三大背包范式 + 8–10 装备槽 + Z0–Z5 分层纸娃娃 + 绿升红降属性差值卡**、技能星图长按防误触、嵌套词条对话与**四拍结算两段式跳过**
- **精致像素 × 飘逸动态 × 打击感联动**：双层像素渲染（离屏 9-Slice 整板缓存 `NEAREST` × 高清 60Hz 二阶阻尼弹簧 `ω=26, ζ=0.58`）、`22ms` 对角错峰级联（`≤180ms` 封顶）、流金追赶游标、以及世界 `6f` 顿帧期间按 `unscaledDt` 照常推进的 `180ms` 残影血条与局部微震
- **可机检、可客观验收**：内置 7 屏交互实验室 + `ui_probe.py` 自动化取证脚本，一键审计 `16:9 / 21:9 / 9:16` 零重叠安全区、探索占屏比、WCAG 对比度、焦点死路、结算跳过标志与 60fps 闪光频次，按 **`U1–U10`** 输出可派活的 P0/P1/P2 清单

> [!NOTE]
> 文中全部弹簧 `(ω, ζ)`、级联毫秒、探索占屏上限（`≤12%`）与交互保护阈值（`15s` 分辨率回滚、`650–850ms` 长按防误触、`250–350ms` 嵌套词条安全三角、`280–350ms` 结算跳过防误退保护锁）均为**工程起步值**。动作/战棋类偏利落（`ζ ≈ 0.78–0.88`），奇幻/卡牌构筑偏飘逸（`ζ ≈ 0.55–0.62`）。落地后请务必在目标设备上真人实机试玩校准。

---

## 在线 7 屏全生命周期交互实验室

点击下方截图直接进入 GitHub Pages 在线实验室：支持**一键切换 7 大生命周期界面**、`OFF 反模式 vs ON 最佳实践` 同帧对照、`动作 ARPG / 回合卡牌` 战斗范式切换、**布局热区 & 视线流透视层**、以及 3 套像素主题与 `16:9 / 21:9 / 9:16` 实时重排。

<a href="https://chaojijunquan.github.io/game-ui-guide/demo/pixel-ui-lab.html"><img src="images/lab-screenshot.png" alt="Pixel UI Lab v2.0 七屏全生命周期在线交互实验室界面截图" width="100%"></a>

---

## 全生命周期动图演示（9 张实机渲染 GIF）

<table>
  <tr>
    <td width="50%" valign="top">
      <b>① 同一套交互：死板白盒 vs 精致飘逸像素</b><br>
      <sub>左/上灰底硬切且全屏乱晃；右/下离屏九宫雕花 + 弹簧残影</sub><br><br>
      <img src="images/gif01-dead-vs-alive-ui.gif" alt="死板白盒 UI 与精致像素动态 UI 同帧对比" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>② 入口三联：开始标题 · 选项设置 · 角色创建</b><br>
      <sub>续档摘要卡、dB 滑条/改键冲突/脏状态守卫、三栏创角转台实时染色</sub><br><br>
      <img src="images/gif02-title-options-charcreate.gif" alt="开始标题、选项设置中心与角色创建构筑台演示" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>③ 背包 × 8 装备槽 × 分层纸娃娃 × 绿升红降差值卡</b><br>
      <sub>选中即脉冲对应装备槽，穿戴即时换装并同步战斗形象，负重反向标红</sub><br><br>
      <img src="images/gif03-paperdoll-equip-stat-delta.gif" alt="背包与八装备槽、分层纸娃娃换装及属性差值对比卡演示" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>④ 探索主界面（≤12% 遮挡）与 ARPG / 回合卡牌双战</b><br>
      <sub>脱战淡出 + [E] 嵌套词条，一键切换实时 ARPG 与行动轴/意图/扇形手牌</sub><br><br>
      <img src="images/gif04-overworld-and-combat-genres.gif" alt="低遮挡探索主界面与动作 ARPG 及回合卡牌双战斗范式演示" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>⑤ 打击感联动：6f 顿帧解耦 + 180ms 残影血条</b><br>
      <sub>世界顿帧冻结时 UI 走 unscaledDt 照常推进，仅抖血槽、文字稳如磐石</sub><br><br>
      <img src="images/gif05-ghost-bar-hitfeel.gif" alt="战斗顿帧下的双层滞后残影血条与局部微震对比" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>⑥ 四拍结算、XP 升级爆闪与两段式一键跳过</b><br>
      <sub>印章 → 滚字 → S 评级/LEVEL UP → 战利品翻牌；首按定格终态，二按退出</sub><br><br>
      <img src="images/gif06-settlement-paced-reveal.gif" alt="四拍结算节奏、升级爆闪与两段式防误退一键跳过演示" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>⑦ 飘逸核心：二阶弹簧 + 22ms 级联 + 流金追赶游标</b><br>
      <sub>ω=26 ζ=0.58 微过冲收敛、180ms 封顶波纹入场与四角流金惯性飞跃</sub><br><br>
      <img src="images/gif07-spring-cascade-cursor.gif" alt="二阶弹簧、22ms 对角错峰级联与流金追赶焦点游标对比" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>⑧ 三纵横比安全区重排：16:9 · 21:9 · 9:16</b><br>
      <sub>横屏三栏、超宽限宽居中、竖屏纵向三段堆叠，全边距零重叠零越界</sub><br><br>
      <img src="images/gif08-responsive-safe-area.gif" alt="16:9 横屏、21:9 超宽屏与 9:16 竖屏安全区重排实时演示" width="100%">
    </td>
  </tr>
</table>

---

## 10 大生命周期界面 × 6 大品类速览图谱

全部 **18 张浅/深双主题高清图解（36 张 2× PNG）** 自动跟随 GitHub 主题切换，完整拆解见 [**📖 游戏UI制作指南.md**](游戏UI制作指南.md)。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig01-ui-architecture-overview.png">
  <img alt="游戏全生命周期 UI 架构全景图" src="images/diagrams/light/fig01-ui-architecture-overview.png" width="100%">
</picture>

| 界面阶段 | 核心工程蓝图要点 | 指南直达 |
|---|---|---|
| **1–3 入口三联** | 标题 `≥45%` 留白与续档卡 · 设置中心 dB 对数/冲突警告/脏状态守卫 · 创角 `28:40:32` 三栏转台同步 `profile` | [第 3 章](游戏UI制作指南.md#第-3-章--入口三联开始标题选项设置中心与角色创建构筑台) |
| **4–5 探索与四战范式** | 探索 HUD 严控 `≤12%` 占屏 + 脱战淡出 + `[E]` 气泡 · 动作 ARPG / 回合 JRPG / 战棋 SRPG / 卡牌肉鸽四范式 | [第 2 / 4 章](游戏UI制作指南.md#第-4-章--探索主界面与四大战斗界面范式) |
| **6 背包与纸娃娃** | 固定网格 / `W×H` 空间拼格 / 负重列表选型 · 8–10 装备槽脉冲 · `Z0–Z5` 分层纸娃娃 · 绿升红降差值卡 | [第 5 章](游戏UI制作指南.md#第-5-章--核心系统深水区三大背包范式810-装备槽分层纸娃娃与属性差值卡) |
| **7–8 技能/对话/手帐** | 技能树三态连线 + `0.6s` 长按确认 · 对话立绘压暗 + 钉住嵌套词条 · 商店回购栏与主支线任务手帐 | [第 6 章](游戏UI制作指南.md#第-6-章--进阶系统界面技能星图合成台立绘对话嵌套词条与任务手帐) |
| **9–10 结算与路由栈** | 四拍确定性结算 + 一按吸附终态/`280–350ms` 保护锁/二按退出 · `UIScreenRouter` 五层锁底栈 + Focus Memory | [第 1 / 7 / 9 章](游戏UI制作指南.md#第-7-章--分拍结算升级爆闪与两段式一键跳过状态机) |

> **12 款标杆拆解与深度研究底稿**：对标 *Stoneshard*、*Sea of Stars*、*Octopath Traveler*、*Dead Cells*、*Hades*、*Slay the Spire*、*Balatro*、*Diablo II/IV*、*Tactics Ogre / Into the Breach*、*Stardew Valley*、*Persona 5* 与 *Monster Hunter*，完整量化指标沉淀于三篇研究底稿：[① 权威参考库与核心法则](source-notes/research/01-ui-databases-and-core-laws.md) · [② 十大全生命周期界面拆解](source-notes/research/02-ten-lifecycle-screens-deconstruction.md) · [③ 四大战斗与三大背包/纸娃娃蓝图](source-notes/research/03-genre-combat-and-inventory-blueprints.md)。

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#第-2-章--六大游戏品类-ui-布局矩阵与范式选型">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig04-genre-hud-matrix.png">
          <img alt="六大游戏品类 UI 布局矩阵" src="images/diagrams/light/fig04-genre-hud-matrix.png" width="100%">
        </picture>
      </a>
    </td>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#42-界面-5--四大战斗界面范式four-combat-archetypes">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig08-combat-four-archetypes.png">
          <img alt="四大战斗界面范式结构拆解" src="images/diagrams/light/fig08-combat-four-archetypes.png" width="100%">
        </picture>
      </a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#52-810-装备槽分层像素纸娃娃与绿升红降差值卡界面-6b">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig10-paperdoll-layered-stack.png">
          <img alt="八装备槽、分层纸娃娃与属性差值卡" src="images/diagrams/light/fig10-paperdoll-layered-stack.png" width="100%">
        </picture>
      </a>
    </td>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#第-7-章--分拍结算升级爆闪与两段式一键跳过状态机">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig12-settlement-paced-timeline.png">
          <img alt="四拍结算节奏时间轴与两段式跳过状态机" src="images/diagrams/light/fig12-settlement-paced-timeline.png" width="100%">
        </picture>
      </a>
    </td>
  </tr>
</table>

---

## 四联 Agent Skills（一键安装）

采用**正交四联 Skill 闭环架构**（每个主 `SKILL.md ≤ 60` 行，完全自包含，零跨目录相对引用，可直接跨 Agent 安装）：

| 顺序 | Skill | 职责 | 什么时候用 | 目录 |
|---:|---|---|---|---|
| **1** | **`game-ui-brief`** | 把模糊诉求翻译成全游界面流转表、6 品类范式选型与量化预算卡（遮挡/对比/安全区/护栏） | 立项规划 UI、定方案、拆需求、选色板与弹簧档位 | [`skills/game-ui-brief/`](skills/game-ui-brief/) |
| **2** | **`game-ui-layout`** | 输出 10 大生命周期界面的黄金区划、组件树、三大背包/纸娃娃/四战范式与三屏重排蓝图 | 画线框与布局结构、设计背包/纸娃娃/创角/结算与焦点流 | [`skills/game-ui-layout/`](skills/game-ui-layout/) |
| **3** | **`game-ui-add`** | 搭 `UIDirector` + `UIScreenRouter` 落地像素九宫、飘逸弹簧、残影血条、纸娃娃差值与四拍结算 | 动手写代码接入 Godot 4 / Phaser / Unity | [`skills/game-ui-add/`](skills/game-ui-add/) |
| **4** | **`game-ui-eval`** | 用 `ui_probe.py` 审计多分辨率截图与 60fps 录屏，按 **`U1–U10`** 打分并派发 P0/P1/P2 清单 | 改前/改后客观对比、排查越界/遮挡超标/焦点死路/无跳过 | [`skills/game-ui-eval/`](skills/game-ui-eval/) |

### 双轨一键远程安装（无需 `git clone`）

#### 方式 A：`npx skills`（适合已装 Node.js，支持 Claude Code / Codex / Antigravity）

```bash
# 查看仓库提供的全部 4 个 Skill
npx skills add chaojijunquan/game-ui-guide --list

# 全局物理复制安装全部 4 个 Skill（免交互，不建软链接）
npx skills add chaojijunquan/game-ui-guide --skill '*' -a claude-code codex antigravity -g --copy -y
```

#### 方式 B：零 Node 依赖远程一行脚本（同时覆盖 Claude Code / Codex / Antigravity / Antigravity CLI / Kimi Code 全部 6 个全局目录）

```powershell
# Windows PowerShell
irm https://raw.githubusercontent.com/chaojijunquan/game-ui-guide/main/scripts/install_skills.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/chaojijunquan/game-ui-guide/main/scripts/install_skills.sh | bash
```

---

## 引擎参考代码与验证边界（诚实声明）

- **Phaser 3 / HTML5 Canvas**（[`code/phaser/`](code/phaser/) 与 [`demo/engine/pixelui.js`](demo/engine/pixelui.js)）：已在无头 Chromium 60Hz 确定性环境与三纵横比几何门禁中**真实运行验证**。
- **Godot 4.x**（[`code/godot/`](code/godot/)）与 **Unity C#**（[`code/unity/`](code/unity/)）：严格按官方 API 编写并核对核心状态机与计算逻辑（且与 `skills/game-ui-add/examples/` 字节级同步），但**未在本地真实 Godot / Unity 编辑器内打开运行**；接入生产工程前请先在空场景验证节点与脚本挂载。

## 本地重新生成全部图解、动图与门禁自检

```bash
pip install playwright pillow numpy imageio-ffmpeg
python source-notes/render_diagrams.py    # 渲染 18 张 × 浅/深双套图解（36 张 2× PNG）
python source-notes/record_gifs.py        # 录制 9 张全生命周期动图 + 7 屏实验室截图
python source-notes/verify_repo.py        # 运行 BOM / LF / 死链 / 4-Skill / 视觉资产门禁自检
```
