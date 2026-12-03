# 八大主流游戏 UI 美术风格家族与跨引擎 Design Token 规范

> 本文为 `game-ui-guide` v3.0 视觉体系研究底稿（第 4 篇 / 共 6 篇）。针对现代 Steam、iOS 与网页即玩市场覆盖率超 90% 的 **8 大主流 UI 美术风格家族**，沉淀可直接落地为 JSON Token、Canvas 2D、CSS、Godot 4 `StyleBoxFlat` 与 Unity UI Toolkit 的量化设计参数，彻底打破「做 UI 只能用像素或黑底白框」的局限。
> 配套阅读：[权威参考库与核心法则](01-ui-databases-and-core-laws.md) · [Steam/iOS/Poki 三端平台规范](05-steam-ios-poki-platform-flows.md) · [16 大全品类布局矩阵](06-universal-90pct-genre-layout-matrix.md)

---

## 1. 统一 Design Token 数据模型（Skin-Swappable Schema）

要让同一套游戏 UI 骨架（布局、焦点栈、弹簧物理）在不同风格间零重构切换，必须将视觉表现抽象为 **7 组正交 Token**，严禁把颜色、圆角、阴影硬编码进业务逻辑：

```json
{
  "styleId": "minimal_tactical",
  "isLightTheme": false,
  "geometry": { "cornerType": "chamfer", "radiusPx": 0, "chamferPx": 10, "skewDeg": 0 },
  "stroke": { "outerWidth": 1, "outerColor": "#2C3545", "innerHighlight": "#4B5A72", "bevelPx": 0 },
  "surface": { "bg": "#141820", "bgAlpha": 0.92, "backdropBlurPx": 0, "texture": "micro-grid" },
  "shadow": { "offsetX": 0, "offsetY": 4, "blur": 12, "color": "rgba(0,0,0,0.45)", "lipHeightPx": 0 },
  "palette": { "text": "#F1F5F9", "muted": "#94A3B8", "accent": "#FFDE59", "danger": "#FF4D4D", "heal": "#4ADE80" },
  "typography": { "family": "Rajdhani, Noto Sans SC", "weight": 600, "tracking": "0.06em", "uppercase": true },
  "motion": { "omega": 38, "zeta": 0.86, "enterMs": 120, "exitMs": 90, "staggerMs": 28 },
  "audio": { "hover": "crisp_relay_tick_2400Hz_18ms", "click": "tactile_switch_900Hz_35ms", "back": "low_muted_thud_220Hz" }
}
```

---

## 2. 八大主流 UI 美术风格家族全量拆解

### 2.1 家族 1：高清精致像素奇幻（HD Pixel Ornate）
- **标杆代表**：*Sea of Stars*、*Stoneshard*、*Octopath Traveler*、*Dead Cells*。
- **几何与材质 Token**：
  - 角型：`step-cut` 像素阶梯切角（`2–3px` 逻辑网格阶梯，严禁抗锯齿圆角），九宫格四角锁死 `7×7` 逻辑像素并嵌入 `3×3` 铆钉/宝石角饰；
  - 描边：外 `1px` 极深外廓 `#070911` + 上/左 `1px` 受光斜切亮脊 `#D4A857` + 下/右 `1px` 暗脊 `#493418`；
  - 底纹：像素羊皮纸噪点或深青石砖 `Tile` 平铺（严禁 Stretch 拉伸）；
  - 阴影：`0px 2px 0px rgba(0,0,0,0.65)` 硬投影（零模糊）。
- **字体与对比度**：双层渲染——图标与框体 `NEAREST` 整倍缩放，正文采用清晰高清无衬线/点阵混合字（*Celeste* / *Sea of Stars* 方案），正文对比度 `≥ 7:1`。
- **动效与音效**：弹簧 `ω=26, ζ=0.58`（进场 `180ms` 轻微 10% 飘逸过冲）；退场 `ω=40, ζ=0.88`（`110ms`）；音效为清脆木质拨片/8-bit FM 短瞬态（`22–38ms`）。
- **跨引擎落地要点**：
  - **Canvas / CSS**：`image-rendering: pixelated; border-image: url(panel-9slice.png) 7 fill repeat;`
  - **Godot 4**：`NinePatchRect`（`axis_stretch_horizontal/vertical = TILE`，贴图过滤 `CanvasItem.TEXTURE_FILTER_NEAREST`）。
  - **Unity**：Sprite 设 `Filter Mode = Point (no filter)` + `9-Slice` 设 `Tiled`，UI Toolkit 设 `image-rendering` 或 UGUI `Image.Type.Tiled`。

---

### 2.2 家族 2：极简工业战术扁平（Clean Minimalist Tactical Flat）
- **标杆代表**：*Arknights（明日方舟）*、*Into the Breach*、*Destiny 2*、*Valorant*。
- **几何与材质 Token**：
  - 角型：**`45°` 削角（Chamfer `8–12px`）**，仅裁右上角或右上+左下对角，制造军工终端秩序感；
  - 描边：`1px` 极细工业发丝线（Hairline，`rgba(255,255,255,0.16)`），选中态切为 `2px` 亮警示黄 `#FFDE59` 或纯白 `#FFFFFF`；
  - 底板：深石板炭黑 `#0F1115` / `#181C24`（不透明度 `90%–95%`），辅以 `3%` 透明度微弱坐标刻度/工程编号（`SEC-04 // READY`）；
  - 阴影：极轻柔环境投影 `0 4px 14px rgba(0,0,0,0.35)`，绝不用厚重浮雕。
- **字体与对比度**：几何无衬线体（DIN / Rajdhani / 思源黑体 Medium），英文全大写 + 字距 `+0.06em`，数字强制 `tabular-nums` 等宽对齐；对比度 `≥ 10:1`（L1 数据）。
- **动效与音效**：极速干脆，近似临界阻尼 **`ω=40, ζ=0.88`**（进场 `110ms`，退场 `80ms`，过冲 `< 1.5%`），伴随快速扫描裁切揭示（Clip-path wipe）；音效为微动开关/继电器高频轻咔嗒（`18ms`, `2.2–3.0kHz`）。
- **跨引擎落地要点**：
  - **CSS**：`clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%); border: 1px solid rgba(255,255,255,0.16);`
  - **Canvas 2D**：路径函数 `chamferRect(ctx, x, y, w, h, cut)` 绘制八/六边形路径。
  - **Godot 4**：`StyleBoxFlat` 设 `corner_detail = 1` + `corner_radius_top_right = 10`（`corner_detail=1` 自动生成精准 `45°` 削角！）。
  - **Unity UI Toolkit**：使用 Vector API `MeshGenerationContext.painter2D` 绘制削角多边形，或 9-Slice 削角矢量 SVG。

---

### 2.3 家族 3：动能波普漫画斜切（Kinetic Comic Pop Skew）
- **标杆代表**：*Persona 5*、*Hi-Fi Rush*、*Balatro*、*Splatoon 3*。
- **几何与材质 Token**：
  - 角型：**倾斜平行四边形（Skew `-6° ~ -12°`）** 或不规则手切多边形，打破横平竖直；
  - 描边：**`3–4px` 极粗硬黑/纯白高对比外轮廓**（`#0B0B0D` 或 `#FFFFFF`），绝无半透明柔边；
  - 色板：极少数高饱和撞色（如 P5 红 `#E60012` + 纯黑 + 纯白 + 荧光黄 `#FFEE00`），背景可叠加半调网点（Halftone Dots）或速度斜线；
  - 阴影：**零模糊硬偏移投影（Hard Offset Shadow）** `6px 6px 0px #09090B`，悬停时按钮向左上弹起 `(-2px, -2px)`、投影拉长至 `8px 8px`，按下时直接拍平至 `(4px, 4px)` 投影归 `2px`。
- **字体与对比度**：超粗展示体 / 压缩黑体（Impact / Oswald Heavy / 粗黑），字母可微倾 `±2°` 增强张力；焦点按钮做反色翻转（黑底白字瞬间切为红底黄字），对比度 `≥ 9:1`。
- **动效与音效**：强欠阻尼弹性冲撞 **`ω=32, ζ=0.50`**（允许 `14%–18%` 夸张过冲，单次 `150ms` 拍入）；配放克贝斯拨弦/漫画翻页刷声/硬鼓点瞬态（`40–65ms`）。
- **跨引擎落地要点**：
  - **CSS**：`transform: skewX(-8deg); border: 3px solid #09090B; box-shadow: 6px 6px 0 #09090B;`（内部文字容器加反向 `skewX(8deg)` 保证多语言正文易读）。
  - **Canvas 2D**：`ctx.transform(1, 0, Math.tan(-8 * Math.PI / 180), 1, 0, 0)` 先画偏移硬阴影层再画主面。
  - **Godot 4**：`StyleBoxFlat` 设 `skew = Vector2(0.14, 0)`、`border_width_* = 3`、`shadow_size = 0` + 底层错位色块模拟硬阴影。
  - **Unity UI Toolkit**：USS `transform: skew(-8deg, 0deg);` + 双层元素错位偏移模拟无模糊硬投影。

---

### 2.4 家族 4：糖果圆角高光立体（Juicy Casual Glossy Pill）
- **标杆代表**：*Clash Royale / Brawl Stars（Supercell 系）*、*Poki 头部即玩爆款*、*Subway Surfers*。
- **几何与材质 Token**：
  - 角型：**大圆角胶囊/超椭圆（Radius `16–22px` 或 `999px` Pill）**，零尖角，亲和力拉满；
  - 立体结构（3D Bottom Lip）：按钮由三层构成——① 顶面纵向微渐变（`#FFE14D → #F59E0B`）；② 顶部内侧 **`3–4px` 果冻高光月牙（Jelly Specular Highlight, `rgba(255,255,255,0.55)`）**；③ 底部 **`5–7px` 深色立体厚度唇边（Bottom Lip, `#B45309`）** + 外圈 `3px` 深藏青硬描边 `#1E293B`；
  - 按压反馈：按下瞬间 `translateY(+4px) scale(1.04, 0.93)`（挤压拉伸 Squash & Stretch），底部厚度唇边从 `6px` 压扁至 `2px`，物理按键感极强；
  - 阴影：`0 6px 0 #0F172A, 0 10px 16px rgba(0,0,0,0.28)`。
- **字体与对比度**：圆润超粗体（Fredoka / Lilita One / 汉仪粗圆），文字自带 **`0 2px 0 #1E293B` 硬底描边投影**；Poki / 全球化休闲游戏首选**纯图标无字化按钮（Icon-Only）**。
- **动效与音效**：果冻回弹 **`ω=28, ζ=0.48`**（高 Q 弹，主 CTA `PLAY` 常驻 `1.0 ↔ 1.05` 周期 `1.4s` 微呼吸）；音效为清脆泡泡波普（Bubble Pop，`300Hz → 950Hz` 快速扫频 `45ms`）+ 叮当金币声。
- **跨引擎落地要点**：
  - **CSS**：`border-radius: 20px; border: 3px solid #1E293B; box-shadow: inset 0 4px 0 rgba(255,255,255,0.48), 0 6px 0 #B45309;`
  - **Godot 4**：`StyleBoxFlat` 设 `corner_radius_* = 18`、`border_width_bottom = 8`（底部加厚做 3D 唇边！）、`border_width_top/left/right = 3`、`expand_margin` 配合按压态缩小 `border_width_bottom` 至 `3`。
  - **Unity UI Toolkit**：`border-radius: 20px; border-bottom-width: 7px; border-bottom-color: #B45309;` + 顶部伪高光圆角条子元素。

---

### 2.5 家族 5：科幻全息矢量线框（Sci-Fi Diegetic Hologram）
- **标杆代表**：*Dead Space*、*Cyberpunk 2077*、*Apex Legends*、*Elite Dangerous*。
- **几何与材质 Token**：
  - 角型：**开放式四角定位括号（Corner Brackets `L` 型折线 `10–14px`）** 替代封闭矩形框，减少面板对 3D 场景的阻隔；
  - 描边：`1px` 霓虹发光线（赛博青 `#00F0FF` / 琥珀警报 `#FF9E00` / 毒红 `#FF2A6D`），外层叠 `4–8px` 同色系 Additive Glow（透明度 `25%–35%`）；
  - 底板：半透明冷暗底 `rgba(6, 18, 28, 0.72)` + `2px` 周期极淡水平扫描线（Scanline `rgba(0,240,255,0.05)`）+ 可选微量色差（Chromatic Aberration `1px` 仅用于受击/故障转场，常态关闭防眼酸）；
  - 装饰：极简十字准星刻度（Reticle Ticks）与动态微缩波形。
- **字体与对比度**：等宽科技体（Orbitron / Share Tech Mono / JetBrains Mono），数据数值与单位做明度分层（主数字 `100%` 亮白、单位 `m/s` `60%` 青灰）；确保亮背景叠加下底板不透明度 `≥ 72%` 以保 WCAG `≥ 4.5:1`。
- **动效与音效**：高速通电展平 **`ω=44, ζ=0.82`**（先水平拉线 `60ms` 再垂直展开 `90ms` + 2 帧微闪信号锁定）；音效为数字高频合成啁啾（Digital Chirp, `1.8kHz–4.5kHz`, `25ms`）。
- **跨引擎落地要点**：
  - **CSS / Canvas**：`background: repeating-linear-gradient(0deg, rgba(0,240,255,0.04) 0 1px, transparent 1px 3px);` + Canvas `shadowBlur = 8` 仅绘制在四角括号上（切忌对文字滥用大 blur 导致发糊）。
  - **Godot 4**：`CanvasItem` 自定义 `ShaderMaterial` 叠加轻量扫描线，四角用 4 段 `Line2D` 或 9-Slice 括号图。
  - **Unity**：UI Shader（URP）叠加 `sin(uv.y * freq)` 扫描线与 Bloom 阈值控制（仅描边像素亮度 `> 1.2` 触发辉光）。

---

### 2.6 家族 6：手绘暖纸治愈手作（Cozy Hand-Drawn Paper Craft）
- **标杆代表**：*Animal Crossing*、*Spiritfarer*、*Dorfromantik*、*Stardew Valley*（柔化手绘分支）。
- **几何与材质 Token**：
  - **亮色主题主导（`isLightTheme: true`）**：暖奶油羊皮纸 `#FAF3E0` / 亚麻米白 `#F3E7CE` 底板 + 深可可棕 `#3B2818` 主文字（对比度 **`11.4:1`**，彻底避免白底浅灰字发飘）；
  - 角型：柔和手绘圆角（`10–14px`）或微微不规则纸张毛边；内缩 `4px` 叠加 **`1px dashed` 缝线虚框（Stitched Border, `#C5A982`）**；
  - 点缀物：红棕色蜡封印章（Wax Seal `#B83B3B`）作确认/新消息徽标，水彩晕染笔触作进度条填充；
  - 阴影：暖棕柔和层叠纸影 `0 4px 10px rgba(74, 48, 22, 0.16)`，绝不用冰冷纯黑阴影。
- **字体与对比度**：圆润手写/人文衬线体（Nunito / Lora / 霞鹜文楷）；次要提示文字用深暖褐 `#6E543B`（在 `#FAF3E0` 上对比度 `6.1:1`，严守 AA）。
- **动效与音效**：舒缓柔和的呼吸弹性 **`ω=20, ζ=0.66`**（进场 `220ms`，如卡片轻放桌面 + 微小 `±1.2°` 纸张摆正）；音效为真实拟音（Foley）——翻纸沙沙声、铅笔勾画声、轻敲木头声（`50–80ms`）。
- **跨引擎落地要点**：
  - **CSS**：`background: #FAF3E0; color: #3B2818; border: 2px solid #8C6D46; outline: 1px dashed #C5A982; outline-offset: -6px; border-radius: 12px;`
  - **Godot 4**：`StyleBoxTexture` 承载无缝水彩纸纹 + 子节点内缩 `MarginContainer` 绘制虚线框。
  - **Unity UI Toolkit**：9-Slice 纸质边框贴图 + `border-radius: 12px` + 暖色 `text-shadow: none` 保持纸面印刷干净感。

---

### 2.7 家族 7：暗黑哥特金属叙事（Dark Gothic Diegetic Metal）
- **标杆代表**：*Elden Ring*、*Diablo IV*、*Baldur's Gate 3*、*Blasphemous*。
- **几何与材质 Token**：
  - 角型：尖角菱形饰钉与雕花卷草边角（Ornate Filigree），顶部/底部水平分割线呈「中宽两头渐细」的锻铁长矛形；
  - 描边：`2px` 做旧暗古铜/锻铁渐变边框（`#6B5A3E → #33291D`）+ `1px` 内暗沟（Inset Groove `#090706`）；
  - 底板：近黑石炭/黑曜石 `#100E0C`（`88%–94%` 不透明度）叠暗石肌理；主血/能量条偏深绯血红 `#8E1B1B` 与暗金 `#C9A45C`，降低荧光感以维护冷峻氛围；
  - 阴影：厚重深沉扩散影 `0 8px 24px rgba(0,0,0,0.75)`。
- **字体与对比度**：古典罗马衬线体（Cinzel / Cormorant Garamond / 思源宋体），标题拉宽字距 `+0.10em` 庄重典雅；正文象牙羊皮色 `#E8DFCE`（对比度 `13.5:1`），忌用刺眼纯白 `#FFFFFF`。
- **动效与音效**：沉重庄严的无过冲缓推 **`ω=22, ζ=0.92`**（进场 `220–280ms`，伴随羽化渐变显现而非弹跳）；音效为低频锻铁闷响/羊皮卷轴展开/钟摆低鸣（`80–160ms`, `< 600Hz`）。
- **跨引擎落地要点**：
  - **CSS / Canvas**：多层 `linear-gradient` 模拟金属高光斜坡 + `mask-image` 实现两头渐隐的哥特水平细线。
  - **Godot 4 / Unity**：独立准备「四角雕花精灵 + 中段可平铺锻铁边」的复合 `NinePatchRect` / 9-Slice，把标题文字放进高对比暗羽化横带（Gradient Scrim）确保在任意暗/亮地下城清晰可读。

---

### 2.8 家族 8：现代旗舰二次元毛玻璃混合（Modern Anime Flagship Glass Hybrid）
- **标杆代表**：*Genshin Impact（原神）*、*Honkai: Star Rail（崩坏：星穹铁道）*、*Wuthering Waves（鸣潮）*、*Zenless Zone Zero*。
- **几何与材质 Token**：
  - 角型：轻盈现代圆角（`8–12px`）混合关键角位 `45°` 精致微切 + 四芒星/菱形细金线缀饰；
  - 材质（Glassmorphism Hybrid）：半透明磨砂底板（深色系 `rgba(18, 22, 34, 0.72)` 或星穹/原神浅象牙毛玻璃 `rgba(244, 240, 232, 0.82)`）+ **`backdrop-filter: blur(12–16px)`**；
  - 描边：`1px` 高透亮边（`rgba(255,255,255,0.35)`）叠局部淡香槟金 `#D8BC83` 勾线；
  - 阴影：柔和悬浮光影 `0 8px 28px rgba(15, 23, 42, 0.24)` + 内顶 `1px` 微光带。
- **字体与对比度**：现代精致无衬线体（鸿蒙黑体 / 思源黑体 / HYWenHei 风格），数值与标签字号拉大层级差（主数 `24–32px` Bold，标签 `12–13px`）；**移动端性能护栏**：低端机/降画质档自动关闭实时 `blur`，回退为 `88%` 不透明度纯渐变底板，确保对比度不跌破 `4.5:1` 且零掉帧。
- **动效与音效**：丝滑灵动且克制 **`ω=30, ζ=0.74`**（进场 `160ms`，微过冲 `3%–4%`，常配合 3D 角色镜头运镜联动切换界面）；音效为清澈水晶风铃/玻璃轻叩/弦乐泛音（`35–60ms`）。
- **跨引擎落地要点**：
  - **CSS**：`background: rgba(20, 24, 38, 0.72); backdrop-filter: blur(14px); border: 1px solid rgba(216, 188, 131, 0.45);`
  - **Godot 4**：使用 `BackBufferCopy` + `CanvasItem` 双通道 Kawase Blur Shader（每帧 2-pass 降采样 `1/4` 分辨率，移动端开销 `< 0.4ms`）。
  - **Unity**：URP Render Feature 生成 1/4 分辨率降采样模糊纹理 `_UIBlurTex` 供 UI 材质采样，低画质档切换静态截屏模糊。

---

## 3. 八大风格家族量化对照总表

| # | 风格家族 | 标志几何 | 描边与阴影特征 | 弹簧 `ω / ζ` | 进/退场 | 亮/暗倾向 | 最佳适配品类 |
|---:|---|---|---|---:|---:|---|---|
| 1 | **HD 像素奇幻** | 阶梯切角 + 9-Slice | `1px` 受光斜切 + 硬影 | `26 / 0.58` | `180 / 110ms` | 深底亮字 | 复古 JRPG、像素肉鸽、地牢 RPG |
| 2 | **极简工业战术** | `45°` 削角 | `1px` 发丝线 + 轻柔影 | `40 / 0.88` | `110 / 80ms` | 深炭+警示黄 | 战术战棋、FPS、塔防、硬核策略 |
| 3 | **动能波普斜切** | `-8°` 平行斜切 | `3–4px` 硬黑框 + 零模糊偏移影 | `32 / 0.50` | `150 / 95ms` | 极高撞色 | 潮酷 JRPG、音游、肉鸽卡牌、动作 |
| 4 | **糖果高光胶囊** | `16–22px` 大圆角 | 果冻高光 + `6px` 3D 底唇 | `28 / 0.48` | `170 / 100ms` | 高饱和多色 | Poki 网页即玩、休闲竞技、手游大厅 |
| 5 | **科幻全息线框** | 开放四角括号 | `1px` 霓虹 Glow + 扫描线 | `44 / 0.82` | `130 / 85ms` | 深冷半透 | 科幻射击、机甲、太空生存、赛博 ARPG |
| 6 | **手绘暖纸手作** | 柔圆角 + 内缝虚线 | 手绘褐边 + 暖棕纸影 | `20 / 0.66` | `220 / 130ms` | **暖白亮底** | 种田模拟、解谜、叙事治愈、轻建造 |
| 7 | **暗黑哥特金属** | 雕花尖角 + 渐细矛线 | `2px` 锻铁斜坡 + 重暗影 | `22 / 0.92` | `240 / 140ms` | 暗石+古铜 | 魂类、暗黑 ARPG、硬核 CRPG |
| 8 | **二次元毛玻璃** | `8–12px` 圆角 + 金线 | `14px` 磨砂模糊 + 微金边 | `30 / 0.74` | `160 / 100ms` | 深/浅双模 | 开放世界抽卡、旗舰手游、都市动作 |

---

## 4. 换肤工程三大红线

1. **几何不可突破布局盒**：无论波普斜切还是糖果 3D 底唇，所有视觉边框、唇边与阴影必须严格内收或在 `[x, y, w, h]` 安全盒内留足 padding，切换主题时**绝不允许触发任何相邻控件重叠或越界**。
2. **亮/暗主题对比度自动反转**：切换到「手绘暖纸」或「浅色毛玻璃」（`isLightTheme: true`）时，禁止遗留硬编码 `#FFFFFF` 浅字或 `rgba(255,255,255,0.1)` 淡槽；全部文本与状态条必须经由语义色表 `th.text / th.muted / th.slotBg` 取色，确保深浅双主题下 WCAG 正文均 `≥ 4.5:1`。
3. **缓存键绑定风格 ID**：离线离屏渲染面板缓存时，缓存键必须包含 `${styleId}:${variant}:${w}x${h}`，确保实时切换风格零撕裂、零旧皮残留。

---

## 参考与引用来源

1. **Game UI Database** (`https://www.gameuidatabase.com/`) — 按 Visual Style / Texture / Color 维度的实机风格归档
2. **Arknights / Supercell (Clash Royale) / Genshin Impact Design Token Studies** — 工业削角、果冻立体唇边与毛玻璃分级降级实践
3. **Persona 5 / Hi-Fi Rush / Dorfromantik / Spiritfarer / Elden Ring** — 风格化运动曲线与材质叙事拆解
4. **W3C WCAG 2.1 AA & Godot 4 `StyleBoxFlat` / Unity UI Toolkit USS 官方文档** — 跨引擎样式属性映射
