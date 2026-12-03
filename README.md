<div align="center">

# 游戏 UI 制作指南（v3.0）

**Game UI Guide** · 10 大生命周期界面 × 8 大现代美术风格 × Steam / Steam Deck / iOS / Poki 全生态 × 16 大品类（覆盖 90%+ 市面游戏）

[![License: MIT](https://img.shields.io/badge/License-MIT-7ef29d?style=flat-square)](LICENSE)
[![Godot 4](https://img.shields.io/badge/Godot-4.x-478cbf?style=flat-square&logo=godotengine&logoColor=white)](code/godot)
[![Phaser / Canvas](https://img.shields.io/badge/Phaser%20%2F%20Canvas-JS-8f5cf7?style=flat-square)](code/phaser)
[![Unity](https://img.shields.io/badge/Unity-C%23-222c37?style=flat-square&logo=unity&logoColor=white)](code/unity)
[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-4-f3c969?style=flat-square)](skills)

[**▶ 在线试玩**](https://chaojijunquan.github.io/game-ui-guide/) · [源码](demo/pixel-ui-lab.html) · [完整图文指南](游戏UI制作指南.md) · [四联 Agent Skills](#四联-agent-skills一键安装)

<img src="images/gif00-hero-showcase.gif" alt="游戏 UI v3.0 全生命周期与多平台多风格演示：标题菜单、创角、8 槽分层纸娃娃换装与属性差值、低遮挡探索、多品类战斗、顿帧残影血条、四拍结算与六大风格切换" width="100%">

<sub>开始标题 → 创角转台 → 8 槽分层纸娃娃换装 → 低遮挡探索 → 多品类战斗与顿帧残影 → 四拍结算 → Poki / iOS / 建造轮盘与六大美术风格一键变脸。全部画面由本仓库单一程序化引擎确定性渲染，零商业游戏录屏。</sub>

</div>

---

一份给独立游戏开发者与 AI 编程助手的**全市场通用游戏 UI 工程实战手册**（[`game-hit-feel-guide`](https://github.com/chaojijunquan/game-hit-feel-guide) 姊妹篇，v3.0 全面升级）：

- **覆盖 90%+ 市面游戏品类**：内置 **10 屏全生命周期架构**（`UIScreenRouter` 五层锁底栈 + `UIDirector` 单一事件入口）与 **16 大品类选型总矩阵**（ARPG / JRPG / 战棋 SRPG / 卡牌肉鸽 / 策略建造塔防 / FPS 八向轮盘 / 生存建造 / 模拟经营 / MOBA 手游 / 二次元长线 / Poki 网页即玩 / 格斗 / 赛车 / 银河城 / 视觉小说 / 放置增量）
- **八大现代美术风格 Token 体系**：不止像素！同一套零重叠骨架原生支持**像素奇幻 / 极简战术 (`45°` 切角) / 波普斜切 (`-4°` 硬影) / 糖果圆角 (3D 唇) / 科幻全息 / 手绘暖纸 / 暗黑哥特 / 二次元玻璃态**八大风格，实验室支持前 6 套实时程序化换肤
- **三大主流发行平台硬契约**：完整落地 **Steam PC (`16:9` / `21:9`) & Steam Deck (`16:10` `1280×800` Verified)**、**iOS App Store (`9:16` / `19.5:9` 灵动岛 `59pt` + Home 条 `34pt` 非对称净空 & `44pt` 触控)**、以及 **Poki / CrazyGames 网页即玩 (`0-Click` 首屏 + 纯图标 `<8%` + 合规 2× 激励 + SDK 生命周期)**
- **飘逸物理 × 打击感联动 × `U1–U10` 客观取证**：二阶阻尼弹簧（`ω=26, ζ=0.58`）、`22ms` 对角级联（`≤180ms` 封顶）、顿帧真实时间解耦 `180ms` 残影血条、四拍结算与 `280–350ms` 防误退跳过保护锁，自带 `ui_probe.py` 一键查多平台安全区、探索占屏比、WCAG 对比度与焦点死路

> [!NOTE]
> 文中全部弹簧 `(ω, ζ)`、探索占屏上限（`≤12%`）与交互保护阈值（`15s` 分辨率回滚、`650–850ms` 长按防误触、`250–350ms` 嵌套词条安全三角、`280–350ms` 结算跳过防误退保护锁）均为**工程起步值**。动作/战棋类偏利落（`ζ ≈ 0.78–0.88`），奇幻/卡牌/休闲偏飘逸（`ζ ≈ 0.52–0.62`）。落地后请务必在目标设备上真人实机试玩校准。

---

## 在线 10 屏 × 6 美术风格 × 5 平台交互实验室

点击下方截图直接进入 GitHub Pages 在线实验室：支持**一键切换 10 大生命周期与平台界面**（含 Poki 即玩、iOS 主城/抽卡/双轨通行证/横屏轮盘、策略建造蓝图坞与 FPS 八向轮盘）、**6 套程序化美术皮肤实时变脸**、**5 种平台视口**（`双栏对比 16:9` / `Steam 16:9` / `SteamDeck 16:10` / `超宽 21:9` / `iOS灵动岛 9:16`）以及**布局热区与视线流透视层**。

<a href="https://chaojijunquan.github.io/game-ui-guide/demo/pixel-ui-lab.html"><img src="images/lab-screenshot.png" alt="Game UI Lab v3.0 十屏六风格五平台在线交互实验室截图" width="100%"></a>

---

## 全生命周期 × 多风格 × 全平台动图演示（12 张实机渲染 GIF）

<table>
  <tr>
    <td width="50%" valign="top">
      <b>① 六大现代美术风格一键变脸（v3.0 新增）</b><br>
      <sub>像素奇幻 / 极简 45° 切角 / 波普 -4° 硬影 / 糖果 3D 唇 / 科幻全息 / 手绘暖纸</sub><br><br>
      <img src="images/gif09-six-art-styles-morph.gif" alt="同一套架构在六大现代游戏 UI 美术风格间一键无缝切换演示" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>② Poki 0-Click 即玩 × iOS 灵动岛主城与搓招轮盘（v3.0 新增）</b><br>
      <sub>网页秒开 + 合规 2× 激励；iOS 非对称净空、五栏主城、抽卡翻牌与浮动摇杆</sub><br><br>
      <img src="images/gif10-poki-and-ios-flows.gif" alt="Poki 网页即点即玩循环与 iOS 灵动岛主城/双轨通行证/横屏技能轮盘演示" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>③ Steam Deck 16:10 · 策略建造蓝图坞 × FPS 八向轮盘（v3.0 新增）</b><br>
      <sub>净产速波次条、绿/红占位射程预影、实体检视卡与 8 扇区弹簧快捷轮盘</sub><br><br>
      <img src="images/gif11-steamdeck-builder-radial.gif" alt="Steam Deck 16:10 下的策略建造蓝图坞与 FPS 生存八向快捷轮盘演示" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>④ 同一套交互：死板白盒 vs 精致飘逸动态 UI</b><br>
      <sub>左/上灰底硬切且全屏乱晃；右/下离屏九宫雕花 + 弹簧残影</sub><br><br>
      <img src="images/gif01-dead-vs-alive-ui.gif" alt="死板白盒 UI 与精致像素动态 UI 同帧对比" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>⑤ 入口三联：开始标题 · 选项设置 · 角色创建</b><br>
      <sub>续档摘要卡、dB 对数/冲突警告/脏守卫、三栏创角转台实时染色同步</sub><br><br>
      <img src="images/gif02-title-options-charcreate.gif" alt="开始标题、选项设置中心与角色创建构筑台演示" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>⑥ 背包 × 8 装备槽 × 分层纸娃娃 × 绿升红降差值卡</b><br>
      <sub>选中即脉冲对应装备槽，穿戴即时换装并同步战斗形象，负重反向标红</sub><br><br>
      <img src="images/gif03-paperdoll-equip-stat-delta.gif" alt="背包与八装备槽、分层纸娃娃换装及属性差值对比卡演示" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>⑦ 探索主界面（≤12% 遮挡）与 ARPG / 回合卡牌双战</b><br>
      <sub>脱战淡出 + [E] 嵌套词条，一键切换实时 ARPG 与行动轴/意图/扇形手牌</sub><br><br>
      <img src="images/gif04-overworld-and-combat-genres.gif" alt="低遮挡探索主界面与动作 ARPG 及回合卡牌双战斗范式演示" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>⑧ 打击感联动：6f 顿帧解耦 + 180ms 残影血条</b><br>
      <sub>世界顿帧冻结时 UI 走 unscaledDt 照常推进，仅抖血槽、文字稳如磐石</sub><br><br>
      <img src="images/gif05-ghost-bar-hitfeel.gif" alt="战斗顿帧下的双层滞后残影血条与局部微震对比" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>⑨ 四拍结算、XP 升级爆闪与两段式一键跳过</b><br>
      <sub>印章 → 滚字 → S 评级/LEVEL UP → 翻牌；首按吸附终态 + 保护锁，二按退出</sub><br><br>
      <img src="images/gif06-settlement-paced-reveal.gif" alt="四拍结算节奏、升级爆闪与两段式防误退一键跳过演示" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>⑩ 飘逸核心：二阶弹簧 + 22ms 级联 + 流金追赶游标</b><br>
      <sub>ω=26 ζ=0.58 微过冲收敛、180ms 封顶波纹入场与四角流金惯性飞跃</sub><br><br>
      <img src="images/gif07-spring-cascade-cursor.gif" alt="二阶弹簧、22ms 对角错峰级联与流金追赶焦点游标对比" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>⑪ 多屏安全区重排：16:9 · 21:9 · 9:16 灵动岛</b><br>
      <sub>横屏三栏、超宽限宽居中、竖屏纵向堆叠与非对称硬件净空零重叠</sub><br><br>
      <img src="images/gif08-responsive-safe-area.gif" alt="16:9 横屏、21:9 超宽屏与 9:16 竖屏安全区重排实时演示" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>⑫ 在线实时实验室（10 屏 × 6 风格 × 5 平台）</b><br>
      <sub>点击直达 GitHub Pages 亲自切换皮肤、热区透视与按键实操</sub><br><br>
      <a href="https://chaojijunquan.github.io/game-ui-guide/demo/pixel-ui-lab.html"><img src="images/lab-screenshot.png" alt="点击进入 10 屏 6 风格 5 平台在线交互实验室" width="100%"></a>
    </td>
  </tr>
</table>

---

## 八大美术风格 × 三大终端生态 × 16 大品类速查图谱（24 组双主题高清图解）

全部 **24 组浅/深双主题图解（共 48 张 2× DPR PNG）** 自动跟随 GitHub 主题切换，13 章完整教科书见 [**📖 游戏UI制作指南.md**](游戏UI制作指南.md)。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig19-eight-art-style-tokens.png">
  <img alt="八大现代游戏 UI 美术风格与几何材质动效 Token 图谱" src="images/diagrams/light/fig19-eight-art-style-tokens.png" width="100%">
</picture>

| 模块维度 | 核心工程标准速览 | 指南直达 |
|---|---|---|
| **10 大生命周期界面** | 标题 `≥45%` 留白 · 设置 dB/冲突/脏守卫 · 创角 `28:40:32` · 探索 `≤12%` · 四战范式 · 三背包 + 8 槽纸娃娃差值 · 技能长按/嵌套词条 · 四拍结算二段跳 · `UIScreenRouter` 五层栈 | [第 1–9 章](游戏UI制作指南.md#第-1-章--全游-ui-架构五层界面栈与视觉动线--遮挡预算) |
| **8 大现代美术风格** | 像素奇幻 · 极简 `45°` 切角 · 波普 `-4°` 硬影 · 糖果 3D 唇 · 科幻全息 · 手绘暖纸 · 暗黑哥特 · 二次元玻璃态（全线文字对比度 `≥5.5:1`） | [第 11 章](游戏UI制作指南.md#第-11-章--八大现代游戏-ui-美术风格与视觉-token-落地指南) |
| **Steam / iOS / Poki** | Steam PC 超宽限宽 · Deck `16:10` (`1280×800`) 大字护栏 · iOS 非对称灵动岛 `59pt`/Home 条 `34pt` + `44pt` 触控 · Poki `0-Click` + 纯图标 + 合规 2× 激励 | [第 12 章](游戏UI制作指南.md#第-12-章--三大终端生态全流程契约steam-pc--steam-deck--ios-灵动岛--poki-网页) |
| **16 大市面游戏品类** | 在 6 核心品类之上补齐策略建造/塔防蓝图坞、FPS/生存八向轮盘、MOBA 手游、二次元抽卡、Poki 即玩、格斗、赛车、银河城、视觉小说、放置增量 | [第 13 章](游戏UI制作指南.md#第-13-章--现代-90-市面-16-大品类-ui-布局总图谱) |

> **6 篇源码级深度研究底稿**：对标 *Stoneshard*、*Sea of Stars*、*Octopath Traveler*、*Dead Cells*、*Hades*、*Slay the Spire*、*Balatro*、*Diablo II/IV*、*Tactics Ogre / Into the Breach*、*Stardew Valley*、*Persona 5*、*Monster Hunter* 及主流 Steam/iOS/Poki 标杆——[① 权威参考库与人因法则](source-notes/research/01-ui-databases-and-core-laws.md) · [② 十大界面量化拆解](source-notes/research/02-ten-lifecycle-screens-deconstruction.md) · [③ 四战三背包纸娃娃蓝图](source-notes/research/03-genre-combat-and-inventory-blueprints.md) · [④ 八大美术风格 Token](source-notes/research/04-eight-visual-art-styles-and-skin-tokens.md) · [⑤ Steam/iOS/Poki 平台契约](source-notes/research/05-steam-ios-poki-platform-flows.md) · [⑥ 90%+ 十六品类总矩阵](source-notes/research/06-universal-90pct-genre-layout-matrix.md)。

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#第-12-章--三大终端生态全流程契约steam-pc--steam-deck--ios-灵动岛--poki-网页">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig20-steam-deck-ios-poki-ecosystems.png">
          <img alt="Steam PC / Steam Deck、iOS 灵动岛与 Poki 网页全平台契约" src="images/diagrams/light/fig20-steam-deck-ios-poki-ecosystems.png" width="100%">
        </picture>
      </a>
    </td>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#123-ios-app-store-灵动岛非对称净空主城商业化与横屏搓招界面-12--13">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig22-ios-mobile-lobby-and-thumb-wheel.png">
          <img alt="iOS 竖屏五栏拇指主城与横屏摇杆扇形技能轮盘" src="images/diagrams/light/fig22-ios-mobile-lobby-and-thumb-wheel.png" width="100%">
        </picture>
      </a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#131-策略建造--塔防蓝图坞--fps--生存八向快捷轮盘界面-14--15">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig23-builder-dock-and-radial-wheel.png">
          <img alt="Steam 策略建造蓝图坞与 FPS 生存八向快捷轮盘架构" src="images/diagrams/light/fig23-builder-dock-and-radial-wheel.png" width="100%">
        </picture>
      </a>
    </td>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#132-现代-90-市面-16-大品类速查选型矩阵">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig24-sixteen-genre-coverage-map.png">
          <img alt="现代 90%+ 市面游戏 16 大品类 UI 布局速查选型矩阵" src="images/diagrams/light/fig24-sixteen-genre-coverage-map.png" width="100%">
        </picture>
      </a>
    </td>
  </tr>
</table>

---

## 四联 Agent Skills（一键安装）

采用**正交四联 Skill 闭环架构**（每个主 `SKILL.md ≤ 60` 行，完全自包含，零跨目录相对引用，全面支持 8 大美术风格、Steam/Deck/iOS/Poki 与 16 大品类）：

| 顺序 | Skill | 职责 | 什么时候用 | 目录 |
|---:|---|---|---|---|
| **1** | **`game-ui-brief`** | 模糊诉求 → 全游流转表 + 16 品类范式 + 8 风格 Token + Steam/iOS/Poki 平台预算与护栏卡 | 立项定风格与平台规格、拆需求、选色板与弹簧档位 | [`skills/game-ui-brief/`](skills/game-ui-brief/) |
| **2** | **`game-ui-layout`** | 输出 15 大标准与平台界面的黄金区划、组件树、纸娃娃/四战/Poki/iOS/蓝图坞/轮盘蓝图 | 画线框与布局结构、设计跨平台与竖屏重排焦点拓扑 | [`skills/game-ui-layout/`](skills/game-ui-layout/) |
| **3** | **`game-ui-add`** | 搭 `UIDirector` + `UIScreenRouter` + 多风格皮肤 Token + 非对称安全区 + 弹簧/残影/四拍结算 | 动手写代码接入 Godot 4 / Phaser / Unity | [`skills/game-ui-add/`](skills/game-ui-add/) |
| **4** | **`game-ui-eval`** | 用 `ui_probe.py --platform ...` 审计多端截图与 60fps 录屏，按 **`U1–U10`** 打分派活 | 改前/改后客观对比、查灵动岛/Deck 字号/Poki 占屏/焦点死路 | [`skills/game-ui-eval/`](skills/game-ui-eval/) |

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

- **Phaser 3 / HTML5 Canvas**（[`code/phaser/`](code/phaser/) 与 [`demo/engine/pixelui.js`](demo/engine/pixelui.js)）：已在无头 Chromium 60Hz 确定性环境及 `16:9 / 16:10 / 21:9 / 9:16` 几何与非对称硬件安全区门禁中**真实运行验证**。
- **Godot 4.x**（[`code/godot/`](code/godot/)）与 **Unity C#**（[`code/unity/`](code/unity/)）：严格按官方 API 编写并核对核心状态机、风格 Token 与安全区计算逻辑（且与 `skills/game-ui-add/examples/` 字节级同步），但**未在本地真实 Godot / Unity 编辑器内打开运行**；接入生产工程前请先在空场景验证节点与脚本挂载。

## 本地重新生成全部图解、动图与门禁自检

```bash
pip install playwright pillow numpy imageio-ffmpeg
python source-notes/render_diagrams.py    # 渲染 24 组 × 浅/深双套图解（48 张 2× PNG）
python source-notes/record_gifs.py        # 录制 12 张全生命周期/平台/风格动图 + 10 屏实验室截图
python source-notes/verify_repo.py        # 运行 BOM / LF / 死链 / 4-Skill / 视觉资产门禁自检
```
