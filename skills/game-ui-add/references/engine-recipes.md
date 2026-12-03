# 多引擎接入配方与验证边界

> **诚实验证边界声明**：
> - 本仓库的 **Phaser / HTML5 Canvas** 逻辑代码（`examples/phaser/` 及 `demo/engine/pixelui.js`）已在无头 Chromium 60Hz 确定性步进与自动化测试中**真实运行验证**。
> - **Godot 4.x（GDScript 2.0）** 与 **Unity（C# UGUI）** 参考代码严格按照官方 API（Godot 4.x `Control`/`StyleBoxTexture`/`Engine.time_scale`、Unity `RectTransform`/`Time.unscaledDeltaTime`/`Screen.safeArea`）编写并复核语法逻辑，但**未在本地真实 Godot / Unity 编辑器中打开运行**；接入工程时请先在空白测试场景验证节点路径与导出参数。

## 1. Godot 4.x 接入清单（`examples/godot/`）

1. **项目缩放设置**（`project.godot`）：
   - `display/window/stretch/mode="canvas_items"`
   - `display/window/stretch/aspect="expand"`（配合四角锚点自动兼容 `16:9` / `21:9` / `9:16`）
   - `display/window/stretch/scale_mode="integer"`（像素画严格整倍缩放；若要高清弹簧合成层，保持主 HUD 子容器 `texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST` 并允许节点 transform 平滑插值）
2. **注册 `UIDirector` 为 Autoload**：
   - 将 `ui_director.gd` 加入 `Project Settings → Autoload`，设 `process_mode = PROCESS_MODE_ALWAYS`；
   - 弹簧步进一律使用真实时间：`var real_dt := minf(delta / maxf(Engine.time_scale, 0.0001), 0.05)`，确保 `game-hit-feel-add` 的顿帧或暂停菜单绝不冻结 UI 动效。
3. **九宫格与模态焦点锁**：
   - 使用 `pixel_panel_style.gd` 创建 `StyleBoxTexture`，设置 `axis_stretch_horizontal = AXIS_STRETCH_MODE_TILE` 与 `axis_stretch_vertical = AXIS_STRETCH_MODE_TILE`；
   - 压入模态弹窗时，对下层页面设 `focus_behavior_recursive = Control.FOCUS_BEHAVIOR_DISABLED` 与 `mouse_behavior_recursive = Control.MOUSE_BEHAVIOR_DISABLED`（Godot 4.5+），弹出时自动恢复并 `grab_focus()` 归还旧焦点。
4. **对接 `FeedbackDirector`**：
   - 战斗命中信号连接到 `UIDirector.on_hp_changed(cur, max_hp, is_crit)`，驱动 `ghost_bar.gd` 的 2f 闪白 + 180ms 残影停滞 + 局部微冲量。

## 2. Phaser 3 / HTML5 Canvas 接入清单（`examples/phaser/`）

1. **渲染锐利配置**：
   - Phaser `GameConfig` 中设 `pixelArt: true`、`roundPixels: false`（若走双层高清弹簧合成）或 `roundPixels: true`（严格整像素模式）；Canvas 2D 则对原生像素贴图关闭 `ctx.imageSmoothingEnabled = false`。
2. **接入 `UIDirector` 与 `SpringValue`**：
   - 在 `update(time, delta)` 中使用未缩放真实增量 `const realDt = Math.min(this.game.loop.delta / 1000, 0.05)` 调用 `uiDirector.step(realDt)`；
   - 通过 `uiDirector.triggerDamage(amount, isCrit)`、`uiDirector.openPanel('bag')`、`uiDirector.moveFocus(nextId)` 统一调度残影血条、错峰级联、丝滑游标与对象池飘字。

## 3. Unity（UGUI / Input System）接入清单（`examples/unity/`）

1. **Canvas 配置**：
   - `CanvasScaler` 设为 `Scale With Screen Size`，参考分辨率 `1920×1080`（或像素逻辑分辨率 `480×270` 配合 `PixelPerfectCamera`），`Match = 0.5`；
   - 九宫格 Sprite 在 Sprite Editor 设置精确 Border，Image Type 选 `Sliced`（带纹理中心若需平铺可改 `Tiled`），Texture `Filter Mode = Point (no filter)`、`Compression = None`。
2. **挂载 `UIDirector.cs` 与 `SpringUIAnimator.cs`**：
   - 所有弹簧与残影逻辑在 `Update()` 中使用 `Mathf.Min(Time.unscaledDeltaTime, 0.05f)`，完全免疫 `Time.timeScale = 0` 暂停与 `0.02` 战斗顿帧；
   - 使用新 Input System 时确保 `EventSystem` 挂载 `InputSystemUIInputModule`（替换旧 `StandaloneInputModule`），压栈时用 `CanvasGroup.interactable = false` + `blocksRaycasts = false` 锁死底层。
