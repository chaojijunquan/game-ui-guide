---
name: game-ui-add
description: >-
  落地全平台多风格动态游戏 UI 工程实现：搭单一入口 UIDirector + 5 层 UIScreenRouter + 8 大风格 UIStyleTokens +
  Steam/Deck/iOS/Poki 非对称 PlatformSafeArea、二阶阻尼弹簧、8 槽分层纸娃娃属性差值、滞后血条与 4 拍结算二段跳过。
  附 Godot 4 / Phaser / Unity 参考代码。定方案用 game-ui-brief；查 15 屏布局用 game-ui-layout；评测打分用 game-ui-eval。
---

# 落地全平台·多风格动态游戏 UI（v3.0）

目标：以事件驱动单一入口交付 **风格自洽、动态飘逸、打击感顿帧解耦、跨 Steam/Deck/iOS/Poki 零裁切、手柄与触屏零死路** 的工程级 UI。

参考资料（按需阅读）：
- 像素工艺、九宫格、字号阶梯与六态：[`references/tokens-and-pixel-craft.md`](references/tokens-and-pixel-craft.md)
- 八大现代美术风格皮肤与跨引擎配方：[`references/multi-style-skin-recipes.md`](references/multi-style-skin-recipes.md)
- 二阶弹簧、级联封顶、打击感七通道与 4 拍结算二段跳过：[`references/motion-hitfeel-and-settlement.md`](references/motion-hitfeel-and-settlement.md)
- 5 层 `UIScreenRouter` 栈、焦点记忆、设备字形与分层纸娃娃/属性差值：[`references/paperdoll-and-screen-router.md`](references/paperdoll-and-screen-router.md)
- 三引擎接入配方与诚实验证边界：[`references/engine-recipes.md`](references/engine-recipes.md)
- 可复制参考代码：[`examples/godot/`](examples/godot/)、[`examples/phaser/`](examples/phaser/)、[`examples/unity/`](examples/unity/)

## 步骤

1. **搭单一入口骨架：`UIDirector` + `UIScreenRouter` + `UIStyleTokens` + `PlatformSafeArea`**
   - 集中托管主题风格 Token（8 风格几何/色彩/弹簧联动）、非对称平台安全区（Steam `16:9` / Deck `16:10` / iOS 顶 ≥`4.5%` 底 ≥`3.1%` / Poki）、5 层界面栈与真实时间弹簧器；业务层全走语义事件，零每帧轮询。

2. **记录改前基线**
   - 截目标平台视口静图（`16:9` / `16:10` / `21:9` / `9:16`）并录 10–20s 60fps 核心交互，留作前后 delta 对比。

3. **按收益顺序分层落地（每层做完即自检）**
   1. **非对称安全区与占比护栏**：底边一律按 `safe.y + safe.h` 算（绝不写 `h - safe.y`）；探索 HUD ≤ `12%`，Poki 局内 `< 7%`；iOS 触控热区 ≥ `44pt`，Deck 关键文本行高 ≥ `18px`。
   2. **风格皮肤与双层渲染**：按选定风格家族落实几何/边框/投影（九宫锁角平铺 / 45° 切角 / 波普斜切内缩 / 糖果 3D 底唇 / 科幻括号 / 暖纸深对比语义色 / 玻璃底不透明度 ≥ `82%`），严禁风格几何冲破 `[x, y, w, h]`。
   3. **二阶弹簧、错峰级联与六态控件**：真实时间 `unscaledDeltaTime` 弹簧（容差 `1e-3` 归位）、级联总延迟封顶 ≤ `180ms`；按下 `1f` 瞬沉、松开回弹。
   4. **核心系统联动**：8 槽分层纸娃娃（`Z0–Z9`）+ 极性红绿差值（配 `▲/▼`）；受击 `1f` 瞬断 + `2f` 闪白 + 局部血槽微震 + `180ms` 残影；4 拍结算支持「一按终态 → `280–350ms` 锁 → 二按退出」。
   5. **焦点闭环与伦理/无障碍护栏**：压栈锁底、三级焦点恢复、KBM/手柄/触屏字形切换；接通 `reduce_motion`、`reduce_flash`（1s ≤ `3` 次）；Poki 结算提供等权高对比直接领取（零假关闭）。

4. **交付验收**
   - 列明实测参数与验证边界（运行时已测 vs API 编写待编辑器验证），导出多平台截图、`widgets.json` 与 60fps 录屏，交 `game-ui-eval` 跑 `ui_probe.py --platform` 与 U1–U10 审计。
