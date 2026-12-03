<div align="center">

# 游戏精美像素动态 UI 制作指南

**Game Pixel UI Guide** · 刀锋级像素材质 × 丝绸般飘逸弹簧 × 打击感深度联动

[![License: MIT](https://img.shields.io/badge/License-MIT-7ef29d?style=flat-square)](LICENSE)
[![Godot 4](https://img.shields.io/badge/Godot-4.x-478cbf?style=flat-square&logo=godotengine&logoColor=white)](code/godot)
[![Phaser / Canvas](https://img.shields.io/badge/Phaser%20%2F%20Canvas-JS-8f5cf7?style=flat-square)](code/phaser)
[![Unity](https://img.shields.io/badge/Unity-C%23-222c37?style=flat-square&logo=unity&logoColor=white)](code/unity)
[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-3-f3c969?style=flat-square)](skills)

[**▶ 在线试玩**](https://chaojijunquan.github.io/game-ui-guide/) · [源码](demo/pixel-ui-lab.html) · [**📖 图文指南**](游戏UI制作指南.md) · [**🧰 Agent Skills**](#三个-agent-skill) · [**🎬 动图演示**](#动图演示)

<img src="images/gif00-hero-showcase.gif" alt="星辉秘典像素动态 UI 全流程演示：重击 6f 顿帧解耦残影血条、对角波纹错峰级联背包、流金游标丝滑飞跃与传说丝带流光展开" width="100%">

<sub>受击残影血条 → 对角错峰级联背包 → 流金游标丝滑飞跃 → 传说丝带舒展。全部画面由本仓库单一像素引擎逐帧渲染，零商业游戏录屏。</sub>

</div>

---

一份给独立游戏开发者与 AI 编程助手用的**精美像素动态 UI 实战手册**（[`game-hit-feel-guide`](https://github.com/chaojijunquan/game-hit-feel-guide) 姊妹篇）：

- **更精致**：原生整数九宫格（四角锁死 + 底纹平铺 + 1px 受光斜切）、主/次/辅三层视觉降噪、WCAG ≥ `4.5:1` 硬对比度与六态控件
- **更飘逸**：**双层渲染法则**（原生像素锐利缓存 × 高清二阶阻尼弹簧合成）、对角 `22ms` 错峰级联（`≤ 180ms` 封顶）、流金追赶焦点游标与丝带流光呼吸
- **动态更好（联动打击感）**：`UIDirector` 对接 `FeedbackDirector`——世界顿帧与震屏时，UI 严格走真实时间；扣血 `1f` 瞬断 + `2f` 闪白 + **仅抖血槽自身** + `180ms` 残影飘逸追赶 + 对象池飘字
- **能客观验收**：自带 `ui_probe.py` 取证脚本，自动查多分辨率越界裁切、WCAG 对比度、弹簧过冲与闪光频次，按 `U1–U8` 输出可直接派活的 P0/P1/P2 清单

> [!NOTE]
> 文中全部弹簧 $(\omega, \zeta)$、级联毫秒、残影停滞与色板均为**起步值**。动作/战术类偏利落（$\zeta \approx 0.78\sim0.88$），奇幻/卡牌构筑偏飘逸（$\zeta \approx 0.55\sim0.62$）。落地后请务必真人上手试玩校准。

---

## 动图演示

<table>
  <tr>
    <td width="50%" valign="top">
      <b>① 同一套交互：死板白盒 vs 精致飘逸像素</b><br>
      <sub>上排灰底硬切且全屏乱晃；下排九宫雕花 + 弹簧残影</sub><br><br>
      <img src="images/gif01-dead-vs-alive-ui.gif" alt="死板白盒 UI 与精致像素动态 UI 同帧对比" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>② 飘逸密码：二阶弹簧 + 22ms 错峰级联</b><br>
      <sub>ω=26 ζ=0.58 轻盈微弹，8 格按对角波纹浮现</sub><br><br>
      <img src="images/gif02-spring-and-cascade.gif" alt="无弹簧硬切与二阶阻尼弹簧错峰级联对比" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>③ 打击感联动：顿帧解耦 + 180ms 残影血条</b><br>
      <sub>世界顿帧 6f 时 UI 照常推进，仅抖血槽、文字不动</sub><br><br>
      <img src="images/gif03-ghost-bar-hitfeel.gif" alt="战斗顿帧下的双层滞后残影血条与局部微震对比" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>④ 丝滑焦点游标：惯性飞跃 + 源点详情浮窗</b><br>
      <sub>告别生硬跳格，四角流金游标随弹簧飘逸追赶</sub><br><br>
      <img src="images/gif04-glide-focus-cursor.gif" alt="瞬移游标与二阶弹簧追赶游标及源点浮窗对比" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>⑤ 多分辨率安全区：16:9 · 21:9 · 9:16</b><br>
      <sub>锚点外推 + 安全区内缩，三套主题零裁切零糊边</sub><br><br>
      <img src="images/gif05-responsive-safe-area.gif" alt="16:9 横屏、21:9 超宽屏与 9:16 手机竖屏安全区与九宫格同屏演示" width="100%">
    </td>
    <td width="50%" valign="top">
      <b>⑥ 在线交互实验室：实时调参 + 七通道战斗</b><br>
      <sub>J/K/L 轻重终结 · C 四连招 · H 巨兽反击 · I 背包级联</sub><br><br>
      <a href="https://chaojijunquan.github.io/game-ui-guide/demo/pixel-ui-lab.html"><img src="images/lab-screenshot.png" alt="像素动态 UI 在线交互实验室界面截图" width="100%"></a>
    </td>
  </tr>
</table>

---

## 核心图解（自动跟随 GitHub 浅色 / 深色主题）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig01-seven-pillars.png">
  <img alt="精美像素动态 UI 七大支柱全景图" src="images/diagrams/light/fig01-seven-pillars.png" width="100%">
</picture>

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#2-双层渲染法则像素锐利与丝滑动态兼得">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig02-dual-layer-pixel.png">
          <img alt="双层渲染法则：原生整数像素层与高清弹簧合成层" src="images/diagrams/light/fig02-dual-layer-pixel.png" width="100%">
        </picture>
      </a>
    </td>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#3-精致像素工艺九宫格与-1px-受光斜切">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig03-nine-slice-anatomy.png">
          <img alt="九宫格锁角与平铺解剖" src="images/diagrams/light/fig03-nine-slice-anatomy.png" width="100%">
        </picture>
      </a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#5-飘逸的数学二阶阻尼弹簧">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig04-spring-curves.png">
          <img alt="二阶阻尼弹簧曲线对比" src="images/diagrams/light/fig04-spring-curves.png" width="100%">
        </picture>
      </a>
    </td>
    <td width="50%" valign="top">
      <a href="游戏UI制作指南.md#7-与打击感深度联动真实时间与双层滞后血条">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/dark/fig06-ghost-bar-timeline.png">
          <img alt="血条与打击感顿帧逐帧时序图" src="images/diagrams/light/fig06-ghost-bar-timeline.png" width="100%">
        </picture>
      </a>
    </td>
  </tr>
</table>

全部 12 张完整图解与数值配方见 [**📖 游戏UI制作指南.md**](游戏UI制作指南.md)。

---

## 三个 Agent Skill

采用与 `game-hit-feel-guide` 相同的**正交三联 Skill 架构**（每个主 `SKILL.md` ≤ 60 行，完全自包含，可直接跨 Agent 安装）：

| Skill | 职责 | 什么时候用 | 目录 |
|---|---|---|---|
| **`game-ui-brief`** | 翻译模糊诉求 → 零模糊词的 UI 施工任务卡 + 五条硬护栏 | 动手改 UI 前定方案、拆需求、选色板与弹簧档位 | [`skills/game-ui-brief/`](skills/game-ui-brief/) |
| **`game-ui-add`** | 搭 `UIDirector` 单一入口，落地像素九宫、飘逸弹簧、残影血条与焦点栈 | 给游戏新建或重构 UI，接入 Godot 4 / Phaser / Unity | [`skills/game-ui-add/`](skills/game-ui-add/) |
| **`game-ui-eval`** | 用 `ui_probe.py` 对多分辨率截图与 60fps 录屏取证，按 `U1–U8` 打分派活 | 改前/改后客观对比、排查越界/低对比/呆板硬切 | [`skills/game-ui-eval/`](skills/game-ui-eval/) |

### 一键远程安装（双轨支持，无需 `git clone`）

#### 方式 A：`npx skills`（适合已装 Node.js，支持 Claude Code / Codex / Antigravity）

```bash
# 查看仓库提供的全部 Skill
npx skills add chaojijunquan/game-ui-guide --list

# 全局物理复制安装全部 3 个 Skill（免交互，不建软链接）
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

## 引擎参考代码与验证边界

- **Phaser 3 / HTML5 Canvas**（[`code/phaser/`](code/phaser/) 与 [`demo/engine/pixelui.js`](demo/engine/pixelui.js)）：已在无头 Chromium 60Hz 确定性环境与独立测试工程中**真实运行验证**。
- **Godot 4.x**（[`code/godot/`](code/godot/)）与 **Unity C#**（[`code/unity/`](code/unity/)）：严格按官方 API 编写并核对逻辑，但**未在真实 Godot / Unity 编辑器内打开运行**；接入工程前请先在空场景验证节点与脚本挂载。

## 本地重新生成全部动图与图解

```bash
pip install playwright pillow numpy imageio-ffmpeg
python source-notes/render_diagrams.py    # 渲染 12 张 × 浅/深双套图解
python source-notes/record_gifs.py        # 录制 6 张像素动图 + 实验室截图
python source-notes/verify_repo.py        # 运行 BOM / LF / 死链 / Skill 自检门禁
```
