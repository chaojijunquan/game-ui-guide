---
name: game-ui-add
description: >-
  搭建或升级精美像素动态 UI，修「白盒感、切屏呆板、扣血没反馈、缩放糊边、手柄丢焦点」：建立单一入口 UIDirector
  （衔接 game-hit-feel-add 的 FeedbackDirector），按收益顺序落地像素九宫皮肤、二阶阻尼弹簧、错峰级联、
  丝滑追赶焦点游标、双层滞后血条与滚字池。附 Godot 4 / Phaser·Canvas / Unity 参考实现。
  只要方案不写代码用 game-ui-brief；要截图录屏打分用 game-ui-eval。
---

# 落地精美像素动态 UI

目标：让像素界面同时做到 **刀锋锐利、动态飘逸、打击感跟手、多屏不乱、手柄不丢焦点**，所有通道走统一入口、可降级、可验收。

参考资料（按需读）：
- 像素工艺、双层渲染、九宫格与六态色阶：[`references/tokens-and-pixel-craft.md`](references/tokens-and-pixel-craft.md)
- 飘逸弹簧数学、级联上限与打击感联动：[`references/motion-and-hitfeel.md`](references/motion-and-hitfeel.md)
- 三个引擎接入配方与验证边界：[`references/engine-recipes.md`](references/engine-recipes.md)
- 可复制参考代码：[`examples/godot/`](examples/godot/)、[`examples/phaser/`](examples/phaser/)、[`examples/unity/`](examples/unity/)

环境里已有 `game-hit-feel-add`、`pixel-art-studio`、`pixel-art-refine` 时，直接复用它们的战斗事件源与像素精修能力；本 Skill 负责 `UIDirector` 入口、飘逸弹簧合成与 UI 打击感落地。

## 步骤

1. **建单一入口 `UIDirector` 与事件总线**
   集中管理 `UIThemeTokens`、界面栈（`push_screen` / `pop_screen`）、真实时间弹簧更新器与 UI 反馈回调（`on_hp_changed`、`on_hit_impact`、`on_currency_changed`、`on_toast`）。业务脚本只发语义事件，不再每帧轮询或散落手写 Tween。
   完成标准：检索项目 UI 更新代码，零每帧轮询血量/金币；所有切屏和动效均经 `UIDirector`。

2. **记录基线**
   先截 `16:9`、`21:9`、`9:16` 三张改前静图，并录一段 10–20 秒 60fps 交互（受击、开背包、切焦点、点按钮），留作前后对比。

3. **按收益从高到低逐层接入**，每层接完跑一次核对：
   1. **锚点、安全区与像素九宫骨架**：锚点外推 + 安全区内缩；原生像素九宫格（四角锁死 + 中心平铺 + 1px 受光斜切），`nearest` 采样。
   2. **双层渲染与二阶飘逸弹簧**：面板开合走真实时间二阶弹簧（推荐飘逸档 $\omega=26, \zeta=0.58$），收敛容差 `1e-3` 精确归位。
   3. **错峰级联与流光微呼吸**：列表/背包槽按对角波纹错开 `18–25ms`（总延迟封顶 `≤ 180ms`）；稀有项加相位差 `1px` 悬浮与流光扫掠。
   4. **打击感联动通道（配合 `game-hit-feel-add`）**：血条主条 `1f` 瞬断 + `2f` 闪白 + **仅抖血槽自身**微冲量 + 琥珀残影停滞 `180ms` 后阻尼追赶；金币滚轮跳字；固定上限对象池伤害飘字；丝带横幅舒展。
   5. **六态控件与丝滑焦点游标**：按下 `1f` 瞬沉 `1–2px`、松开 `1.08x` 弹簧回弹；焦点游标带弹簧惯性飞跃 + 源点弹出详情浮窗；模态弹窗锁底层焦点。
   完成标准：顿帧/暂停期间 UI 弹簧与游标照常丝滑推进；纯手柄可遍历全部控件零死路。

4. **护栏与无障碍开关**
   接通「减少动态（弹簧退化为瞬切或 80ms 轻淡入、关悬浮）」「减少闪光（闪白改为低饱和变色，确保 1s ≤ 3 次）」「安全区实时重算」与对象池上限保护。
   完成标准：连续高频受击、快速开关背包、窗口缩放均无漂移、无重叠、无闪烁超限。

5. **交付**
   列出实际参数（画布、九宫角、$\omega/\zeta$、级联间隔、残影停滞、池上限），未实机试玩标「起步值」。随后交 `game-ui-eval` 跑 `ui_probe.py` 出分并按 P0/P1 迭代。
