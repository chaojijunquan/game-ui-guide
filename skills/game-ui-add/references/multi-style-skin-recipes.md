# 八大现代美术风格皮肤与跨引擎落地配方

> 对应参考代码：`examples/{godot,phaser,unity}/` 中的 `UIStyleTokens` 与 `PlatformSafeArea`。核心原则：**切换美术风格改变的是几何/边框/材质/投影与弹簧曲线，绝不破坏布局容器边界 `[x, y, w, h]` 与 WCAG ≥ 5.5:1 对比度**。

## 一、八大风格家族几何与实现配方总表

| 风格家族 | Canvas 2D / Phaser 绘制配方 | CSS / Unity UI Toolkit (USS) 配方 | Godot 4 `StyleBoxFlat` / `StyleBoxTexture` 配方 |
|---|---|---|---|
| **1. 像素奇幻（Pixel 9-Slice）** | `imageSmoothingEnabled = false`；离屏缓存 `24×24` 九宫格（锁四角 `7px` + 平铺中心 + `1px` 顶高光/底暗影） | `image-rendering: pixelated; border-image: url(panel.png) 7 fill repeat;` | `StyleBoxTexture`：`texture_margin_* = 7`，`axis_stretch_* = AXIS_STRETCH_MODE_TILE`，`TEXTURE_FILTER_NEAREST` |
| **2. 极简战术（Minimal Chamfer）** | 8 顶点 `45°` 切角多边形（`c = 8px`），`1.5px` 冷青细线描边 + 四角 `4px` 准星刻度 | `clip-path: polygon(8px 0, calc(100% - 8px) 0, ...); border: 1px solid #45e3ff;` | `StyleBoxFlat`：**`corner_radius_* = 8` + `corner_detail = 1`**（将圆角直接退化为锐利 `45°` 切角！） |
| **3. 波普斜切（Pop Skew + HardShadow）** | 在 `[x, y, w, h]` 内缩绘 `-4°` 平行四边形，先绘 `(+3, +3)` 实心黑影再绘主体与 `2.5px` 粗黑廓 | `transform: skewX(-4deg); border: 3px solid #090a10; box-shadow: 4px 4px 0 #090a10;`（子文字反向 `skewX(4deg)`） | `StyleBoxFlat`：`border_width = 3`、`shadow_size = 1`、`shadow_offset = Vector2(3, 3)`，配轻度斜切 Shader/多边形容器 |
| **4. 糖果圆角（Juicy 3D Lip Pill）** | `roundRect(r=10)` 底绘深色 `4px` 3D 厚唇 + 主体高饱和渐变 + 顶部内缩 `3px` 半透白高光药丸 | `border-radius: 12px; border-bottom: 5px solid #111c36; box-shadow: inset 0 3px 0 rgba(255,255,255,.32);` | `StyleBoxFlat`：`corner_radius = 10`、`corner_detail = 8`、`border_width_all = 2`、**`border_width_bottom = 5`** |
| **5. 科幻全息（Sci-Fi Bracket）** | 切角暗青底 + `2px` 步距低对比扫描线 + 四角粗霓青括号 `[ ]` + 分段单元格血/能条 | `background: repeating-linear-gradient(...); box-shadow: 0 0 10px rgba(60,242,255,.28);` | `StyleBoxFlat`：`corner_radius = 6`、`corner_detail = 1`、`shadow_size = 4`（青色外发光）+ 扫描线 `CanvasItem` Shader |
| **6. 手绘暖纸（Cozy Stitched Paper）** | **亮色羊皮纸底 `#f6efe0`** + 深棕 `2px` 外框 + 内缩 `4px` 虚线针脚 `setLineDash([4,3])` + 角落圆点 | `background: #f6efe0; color: #2d1e14; border: 2px solid #7c5338; outline: 1px dashed #b07d4f; outline-offset: -5px;` | `StyleBoxFlat`（暖底+深棕边）叠加内缩 `NinePatchRect` 虚线框；**亮底红绿语义色必压深保证 ≥ 4.5:1** |
| **7. 暗黑哥特（Gothic Bevel）** | 菱形切角深炭底 `#151214` + 双层暗金/锈铁内斜切 + 顶部微弱暖烛光径向渐变 | `background: radial-gradient(top, #27201e, #151214); border: 2px solid #a87d43; box-shadow: inset 0 1px 0 #e6c587;` | `StyleBoxFlat`：`corner_radius = 5`、`corner_detail = 1`、`border_blend = true` + 角落菱形角饰纹理 |
| **8. 二次元玻璃（Flagship Glass）** | 半透暗蓝底（**不透明度 ≥ 84%** 防亮背景字糊）+ `1px` 香槟金极细边 + 顶边渐变微光 + 菱形星饰 | `background: rgba(18,22,34,0.86); backdrop-filter: blur(10px); border: 1px solid rgba(214,182,118,0.65);` | `BackBufferCopy` + 轻量高斯模糊 Shader 衬底（不透明度 ≥ 82%）+ `StyleBoxFlat` `border_width = 1` 香槟金细边 |

## 二、多风格切换与缓存防坑四铁律

1. **边界严格内含**：无论波普 `-4°` 斜切还是糖果 `4px` 3D 底唇、硬偏移投影，全部内缩画在面板逻辑矩形 `[x, y, w, h]` 之内，绝不冲破零重叠与安全区红线。
2. **纹理按 `(styleId, variant, w, h)` 离屏缓存**：同一风格下切分辨率或切主题时命中缓存，零每帧重绘路径开销。
3. **亮/暗主题语义色自动翻转**：切入 `cozy`（`isLight = true`）时，正向翠绿从 `#7ef29d` 切深至 `#226f3c`、负向珊瑚红从 `#ff6b7a` 切深至 `#b84434`，确保浅米纸底板下仍守住 WCAG ≥ `5.5:1`。
4. **弹簧曲线随风格联动**：切换皮肤时同步更新 `UIDirector` 的默认 $(\omega, \zeta)$（如切 `minimal` 变 `38/0.86` 利落精准，切 `juicy` 变 `24/0.50` Q 弹压扁拉伸），让视觉与手感浑然一体。
