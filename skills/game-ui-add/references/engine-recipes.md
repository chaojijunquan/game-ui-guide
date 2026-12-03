# 多引擎接入配方与诚实验证边界

> **诚实验证边界声明**：
> - **Phaser 3 / HTML5 Canvas（`examples/phaser/`）**：本目录全部 5 个 ES Module（`spring-ui.js`、`ui-director.js`、`ui-screen-router.js`、`paperdoll-stat-delta.js`、`settlement-director.js`）均已在本地 Node.js 与无头 Chromium 确定性步进中**实际运行并通过断言验证**。
> - **Godot 4.x（`examples/godot/`）** 与 **Unity 6 UGUI（`examples/unity/`）**：全部参考代码严格按照官方 API（Godot 4.x `Control`/`StyleBoxTexture`/`focus_behavior_recursive`/`Engine.time_scale`；Unity 6 `RectTransform`/`CanvasGroup`/`Time.unscaledDeltaTime`/`Screen.safeArea`/`EventSystem`）编写并完成静态语法与逻辑复核，但**未在本地真实 Godot / Unity 编辑器中打开运行**；接入工程前请先在空白测试场景验证节点绑定与导出字段。

## 1. Godot 4.x 接入清单（`examples/godot/`）

| 文件 | 职责 | 接入要点 |
|---|---|---|
| `spring_animator.gd` | 真实时间二阶阻尼弹簧 `SpringFloat` | `real_dt = minf(delta / maxf(Engine.time_scale, 0.0001), 0.05)` |
| `pixel_panel_style.gd` | 像素九宫格 `StyleBoxTexture` | 锁四角 `7px` + `AXIS_STRETCH_MODE_TILE` 平铺边心 |
| `ghost_bar.gd` | 打击感双层滞后血条 `PixelGhostBar` | 1f 瞬断 + 2f 闪白 + 180ms 残影 + 仅血槽局部微冲量 |
| `ui_director.gd` | 全局事件入口 + 追赶游标 + 闪光预算 | 设 Autoload 且 `PROCESS_MODE_ALWAYS` |
| `ui_screen_router.gd` | 5 层栈 + 焦点记忆 + KBM/手柄字形切换 | 压栈设 `focus_behavior_recursive / mouse_behavior_recursive = DISABLED` |
| `paperdoll_stat_delta.gd` | 8 槽装备 + 10 层 Z 序纸娃娃 + 属性差值 | 子节点 `TextureRect` 强制 `TEXTURE_FILTER_NEAREST` 与 `z_index` |
| `settlement_director.gd` | 4 拍确定性结算 + 二段跳过 | `handle_confirm_or_skip()` 首次定格终态，二次发 `exit_requested` |

**项目缩放建议**（`project.godot`）：`stretch/mode="canvas_items"`、`stretch/aspect="expand"`（配合四角锚点与安全区 `MarginContainer` 同时适配 `16:9`/`21:9`/`9:16`）。

## 2. Phaser 3 / HTML5 Canvas 接入清单（`examples/phaser/`）

| 文件 | 职责 | 接入要点 |
|---|---|---|
| `spring-ui.js` | `SpringValue` / `GhostBarModel` / `cascadeDelaySec` | 无框架依赖，Canvas 2D / Phaser 3 均可直接 `import` |
| `ui-director.js` | 事件驱动 `UIDirector` + 飘字池 + WCAG 闪光预算 | 在 `update()` 传 `realDt = Math.min(game.loop.delta / 1000, 0.05)` |
| `ui-screen-router.js` | 5 层 `UIScreenRouter` + 焦点记忆 + 设备字形 | 订阅 `deviceChanged` 刷新 `[E]/[A]/[Space]` 提示徽标 |
| `paperdoll-stat-delta.js` | `PaperdollEquipmentModel` 分层列表 + 差值实算 | 按 `buildRenderLayers()` 顺序以 `imageSmoothingEnabled = false` 叠绘 |
| `settlement-director.js` | `SettlementDirector` 4 拍快照 + 二段跳过 | 监听 `Space/Enter/A` 调 `handleConfirmOrSkip()` 区分 `snapped_to_final` 与 `exit` |

**渲染配置**：Phaser 设 `pixelArt: true`；走高清弹簧合成层时 `roundPixels: false`，纯复古锁栅时 `roundPixels: true`。

## 3. Unity 6 UGUI / Input System 接入清单（`examples/unity/`）

| 文件 | 职责 | 接入要点 |
|---|---|---|
| `SpringUIAnimator.cs` | 真实时间二阶缩放弹簧组件 | 用 `Mathf.Min(Time.unscaledDeltaTime, 0.05f)` 免疫 `timeScale = 0` |
| `UIDirector.cs` | 安全区同步 + 焦点栈 + 滞后血条 + 闪光预算 | 监听 `Screen.safeArea` 自动重算安全容器锚点 |
| `UIScreenRouter.cs` | 5 层 `UIScreenRouter` + 焦点记忆 + 设备字形 | 压栈关 `CanvasGroup.interactable/blocksRaycasts`，兼容 `InputSystemUIInputModule` |
| `PaperdollStatDelta.cs` | 8 槽装备 + `SetSiblingIndex` 纸娃娃 + 差值计算 | Sprite 设 `Filter Mode = Point`、`Compression = None` |
| `SettlementDirector.cs` | 4 拍 `unscaledDeltaTime` 时间轴 + 二段跳过 | 订阅 `OnSnapshotUpdated` 驱动 UI 文本、经验条与卡片翻转 |

**Canvas 建议**：`CanvasScaler` 设 `Scale With Screen Size`（参考 `1920×1080` 或逻辑像素 `480×270` 配 `PixelPerfectCamera`），`Match = 0.5`，竖屏 `9:16` 按屏幕宽/高比切换垂直布局组。
