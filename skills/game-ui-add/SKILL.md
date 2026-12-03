---
name: game-ui-add
description: >-
  落地全游戏像素动态 UI 工程实现：搭单一入口 UIDirector + 5 层 UIScreenRouter 焦点记忆栈、像素九宫皮肤、
  二阶阻尼弹簧、8 槽分层纸娃娃与红绿属性差值、打击感双层滞后血条与 4 拍结算二段跳过。附 Godot 4 / Phaser / Unity 参考代码。
  定方案用 game-ui-brief；查 10 屏布局蓝图用 game-ui-layout；评测打分用 game-ui-eval。
---

# 落地全游戏精美像素动态 UI

目标：以事件驱动的单一入口交付 **刀锋锐利、动态飘逸、打击感顿帧解耦、换装实时可见、结算节奏可控、手柄零死路** 的工程级 UI。

参考资料（按需阅读）：
- 像素工艺、双层渲染、九宫格、字号阶梯与六态：[`references/tokens-and-pixel-craft.md`](references/tokens-and-pixel-craft.md)
- 二阶弹簧、级联封顶、打击感七通道与 4 拍结算二段跳过：[`references/motion-hitfeel-and-settlement.md`](references/motion-hitfeel-and-settlement.md)
- 5 层 `UIScreenRouter` 栈、焦点记忆、设备字形与分层纸娃娃/属性差值：[`references/paperdoll-and-screen-router.md`](references/paperdoll-and-screen-router.md)
- 三引擎接入配方与验证边界：[`references/engine-recipes.md`](references/engine-recipes.md)
- 可复制参考代码：[`examples/godot/`](examples/godot/)、[`examples/phaser/`](examples/phaser/)、[`examples/unity/`](examples/unity/)

## 步骤

1. **搭单一入口 `UIDirector` + 5 层 `UIScreenRouter`**
   - 统一托管主题 Token、5 层界面栈（`L0 HUD`–`L4 SYSTEM`）、焦点记忆（Focus Memory）、KBM/手柄/触屏字形切换与真实时间弹簧器。
   - 业务层只发语义事件（`on_hp_changed`、`on_equip_changed`、`on_currency_changed`），禁止每帧轮询。

2. **记录改前基线**
   - 截 `16:9` / `21:9` / `9:16` 静图并录 10–20s 60fps 交互（受击、开背包换装、切焦点、结算跳过），作为前后对比依据。

3. **按收益顺序分层落地（每层做完即自检）**
   1. **安全区骨架、探索占比与像素九宫**：四角锚点外推 + 安全区 `4–8%` 内缩；探索常驻 HUD 占比 ≤ `12%`；九宫四角锁死 + 中心平铺 + `NEAREST` 采样。
   2. **双层渲染、二阶弹簧与错峰级联**：真实时间 `unscaledDeltaTime` 弹簧（飘逸档 $\omega=26, \zeta=0.58$，容差 `1e-3` 归位）；网格对角级联 `22ms` 封顶 ≤ `180ms`。
   3. **分层纸娃娃与红绿属性差值**：8–10 装备槽按 `Z0–Z9` 严格叠绘纸娃娃（换装即时更新并同步回战斗角色）；右侧实算差值卡，配 `▲/▼` 与绿/红双通道。
   4. **打击感联动与 4 拍结算跳过**：扣血 `1f` 瞬断 + `2f` 闪白 + 局部血槽微震 + `180ms` 琥珀残影 + 固定上限飘字池；结算 4 拍揭示支持「一按快进终态、二按继续」。
   5. **六态控件、追赶游标与焦点闭环**：按下 `1f` 瞬沉 `1–2px`、松开 `1.08x` 回弹；4 维弹簧追赶游标；模态压栈锁底、弹栈恢复原焦点，纯手柄遍历零死路/零陷阱。

4. **无障碍与护栏自检**
   - 接通 `reduce_motion`、`reduce_flash`（强制任意 1 秒闪光 ≤ `3` 次）与字号缩放；验证高频受击、快切菜单、缩放窗口零漂移、零重叠。

5. **交付验收**
   - 写明实际参数与验证边界（实机已测 vs 起步值），导出多分辨率截图、`widgets.json` 与 60fps 录屏，移交 `game-ui-eval` 跑 U1–U10 审计。
