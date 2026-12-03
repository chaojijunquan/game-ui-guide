# 多引擎接入配方与诚实验证边界（v3.0）

> **诚实验证边界声明**：
> - **Phaser 3 / HTML5 Canvas（`examples/phaser/`）**：本目录全部 7 个 ES Module（`spring-ui.js`、`ui-director.js`、`ui-screen-router.js`、`paperdoll-stat-delta.js`、`settlement-director.js`、`ui-style-tokens.js`、`platform-safe-area.js`）均已在本地 Node.js 与无头 Chromium 确定性步进中**实际运行并通过断言验证**。
> - **Godot 4.x（`examples/godot/`）** 与 **Unity 6 UGUI（`examples/unity/`）**：全部 16 个参考脚本（Godot 9 个 + Unity 7 个）严格按照官方 API（Godot 4.x `Control`/`StyleBoxFlat`/`StyleBoxTexture`/`DisplayServer.get_display_safe_area`/`focus_behavior_recursive`/`Engine.time_scale`；Unity 6 `RectTransform`/`CanvasGroup`/`Time.unscaledDeltaTime`/`Screen.safeArea`/`EventSystem`）编写并完成静态语法与逻辑复核，但**未在本地真实 Godot / Unity 编辑器中打开运行**；接入工程前请先在空白测试场景验证节点绑定与导出字段。

## 1. Godot 4.x 接入清单（`examples/godot/` · 9 文件）

| 文件 | 职责 | 接入要点 |
|---|---|---|
| `spring_animator.gd` | 真实时间二阶阻尼弹簧 `SpringFloat` | `real_dt = minf(delta / maxf(Engine.time_scale, 0.0001), 0.05)` |
| `pixel_panel_style.gd` | 像素九宫格 `StyleBoxTexture` | 锁四角 `7px` + `AXIS_STRETCH_MODE_TILE` 平铺边心 |
| `ghost_bar.gd` | 打击感双层滞后血条 `PixelGhostBar` | 1f 瞬断 + 2f 闪白 + 180ms 残影 + 仅血槽局部微冲量 |
| `ui_director.gd` | 全局事件入口 + 追赶游标 + 闪光预算 | 设 Autoload 且 `PROCESS_MODE_ALWAYS` |
| `ui_screen_router.gd` | 5 层栈 + 焦点记忆 + KBM/手柄字形切换 | 压栈设 `focus_behavior_recursive / mouse_behavior_recursive = DISABLED` |
| `paperdoll_stat_delta.gd` | 8 槽装备 + 10 层 Z 序纸娃娃 + 属性差值 | 子节点 `TextureRect` 强制 `TEXTURE_FILTER_NEAREST` 与 `z_index` |
| `settlement_director.gd` | 4 拍确定性结算 + 二段跳过 | `handle_confirm_or_skip()` 首次定格终态，二次发 `exit_requested` |
| `ui_style_tokens.gd` | 8 大美术风格 Token 与 `StyleBoxFlat` 构建 | `corner_detail = 1` 零纹理生成 `45°` 战术切角，`border_width_bottom` 造 3D 糖果唇 |
| `platform_safe_area.gd` | Steam / Deck / iOS 非对称挖孔 / Poki 容器 | 叠加 `DisplayServer.get_display_safe_area()` 与 iOS 顶 ≥ `4.5%` / 底 ≥ `3.1%` 兜底 |

**项目缩放建议**（`project.godot`）：`stretch/mode="canvas_items"`、`stretch/aspect="expand"`（配合四角锚点与 `PlatformSafeArea` 同时适配 `16:9`/`16:10`/`21:9`/`9:16`）。

## 2. Phaser 3 / HTML5 Canvas 接入清单（`examples/phaser/` · 7 文件）

| 文件 | 职责 | 接入要点 |
|---|---|---|
| `spring-ui.js` | `SpringValue` / `GhostBarModel` / `cascadeDelaySec` | 无框架依赖，Canvas 2D / Phaser 3 均可直接 `import` |
| `ui-director.js` | 事件驱动 `UIDirector` + 飘字池 + WCAG 闪光预算 | 在 `update()` 传 `realDt = Math.min(game.loop.delta / 1000, 0.05)` |
| `ui-screen-router.js` | 5 层 `UIScreenRouter` + 焦点记忆 + 设备字形 | 订阅 `deviceChanged` 刷新 `[E]/[A]/[Space]` 提示徽标 |
| `paperdoll-stat-delta.js` | `PaperdollEquipmentModel` 分层列表 + 差值实算 | 按 `buildRenderLayers()` 顺序以 `imageSmoothingEnabled = false` 叠绘 |
| `settlement-director.js` | `SettlementDirector` 4 拍快照 + 二段跳过 | 监听 `Space/Enter/A` 调 `handleConfirmOrSkip()` 区分 `snapped_to_final` 与 `exit` |
| `ui-style-tokens.js` | 8 大美术风格 Token 与面板几何顶点构建 | `buildPanelGeometry()` 严格内含 `[x, y, w, h]` 防斜切/投影越界 |
| `platform-safe-area.js` | 5 平台非对称安全区计算与热区/字号校验 | 永远从 `safe.y + safe.h` 算底边，绝不写对称 `height - safe.y` |

**渲染配置**：像素风设 `pixelArt: true`；走高清弹簧合成层或极简/波普/玻璃风时关闭像素锁定按 DPR 清晰绘制。

## 3. Unity 6 UGUI / Input System 接入清单（`examples/unity/` · 7 文件）

| 文件 | 职责 | 接入要点 |
|---|---|---|
| `SpringUIAnimator.cs` | 真实时间二阶缩放弹簧组件 | 用 `Mathf.Min(Time.unscaledDeltaTime, 0.05f)` 免疫 `timeScale = 0` |
| `UIDirector.cs` | 安全区同步 + 焦点栈 + 滞后血条 + 闪光预算 | 事件驱动更新，零每帧轮询 |
| `UIScreenRouter.cs` | 5 层 `UIScreenRouter` + 焦点记忆 + 设备字形 | 压栈关 `CanvasGroup.interactable/blocksRaycasts`，兼容 `InputSystemUIInputModule` |
| `PaperdollStatDelta.cs` | 8 槽装备 + `SetSiblingIndex` 纸娃娃 + 差值计算 | Sprite 像素风设 `Filter Mode = Point`、`Compression = None` |
| `SettlementDirector.cs` | 4 拍 `unscaledDeltaTime` 时间轴 + 二段跳过 | 订阅 `OnSnapshotUpdated` 驱动 UI 文本、经验条与卡片翻转 |
| `UIStyleTokens.cs` | 8 大美术风格 Token 与弹簧联动绑定 | `ApplyToSpring()` 切皮肤同时切换对应 $(\omega, \zeta)$ |
| `PlatformSafeArea.cs` | Steam / Deck `16:10` / iOS 灵动岛非对称适配 | 自动融合 `Screen.safeArea` 与 iOS 顶 `4.5%` / 底 `3.1%` 硬件挖孔保护 |

**Canvas 建议**：`CanvasScaler` 设 `Scale With Screen Size`（参考 `1920×1080` 或 `1280×800` Deck 基准），`Match = 0.5`，竖屏 `9:16` 按屏幕宽/高比切换垂直布局组。
