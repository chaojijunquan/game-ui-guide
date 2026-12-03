# 屏 16–19 深度养成与专项高频品类全七段布局蓝图

> 承接 `screens-01-to-05.md`、`screens-06-to-10.md` 与 `screens-11-to-15-platforms-genres.md`。以下每屏均按「定位 / 黄金区划比例 / 组件树 / 状态流转 / 多端与输入适配 / 动效时序 / 避坑红线」七段式给出可直接编码与 `generate_blueprint.py` 生成的工程规格。

---

## 16 · 星图技能树（Hold-to-Confirm）+ NPC 立绘对话嵌套词条与双栏铁匠商店（`L1`/`L2`）

### 16A · 星图技能树（`skilltree`）
- **核心定位**：让玩家一眼看清专精星图前置依赖、精确对比下一级数值增益，并用长按充能物理级杜绝高成本误点（参考 *Hades* / *Monster Hunter*）。
- **黄金区划比例**：
  - `16:9` / `16:10` / `21:9`：顶部导航与技能点徽章条（高 `10%`）；主体左右双栏——左星图画布 `66%`（7+ 连通节点与三态连线，缩放 `0.65×–1.50×`，`Home/R3` 居中），右节点详情与充能卡 `32%`（间距 `2%`）。
  - `9:16`：顶栏 `9%` → 星图画布 `50%` → 节点详情与底部长按确认条 `37%`（安全区非对称避让灵动岛与底条）。
- **组件树**：`SafeRoot` → `[HeaderBar(Tab/SkillPoints/ResetBtn), ConstellationCanvas(3StateEdges + SkillNodes + GlideCursor), InspectorPanel(StatDiff + MaterialSourceTag + HoldToConfirmBtn)]`。
- **状态流转**：`BrowseNode` → `HoldCharging(650–850ms，松手150ms回弹取消)` → `UnlockedBurst(35–50ms停顿 + 220ms父→子连线点亮波纹)`；点数不足或前置未解锁时点击触发 `±3px` 拒绝对话微震并高亮缺失前置节点。
- **多端与输入适配**：KBM 支持拖拽平移与滚轮缩放；手柄采用「极角 + 最近邻」方向吸附防止在分叉节点卡死，`LB/RB` 切专精页，按住 `A` 充能；Steam Deck 节点标签行高 `≥ 18px`；iOS 节点与长按钮热区 `≥ 44pt`。
- **动效时序**：连线三态：`Locked`（35% 暗灰虚线 `2px`）、`Available`（青金实线 `2.5px` + 单向流动微光 + 节点 `1.8s` 呼吸框）、`Unlocked`（纯金实线 `3.5px` + 外发光）；长按充能 **`650–850ms`** 伴音高线性微升（`1.0 → 1.35`）。
- **避坑红线**：禁止高成本大天赋单击即扣点；禁止所有连线用同一种灰色导致分不清可点路径；禁止缺料解锁时不标注获取途径（如 `掉落：钟楼巨兽`）。

### 16B · NPC 立绘对话嵌套词条与双栏商店（`dialogue_shop`）
- **核心定位**：将「双栏买卖回购」「高节奏立绘对话」与「零遮挡嵌套术语查词」在同一套路由与焦点规则下优雅共存（参考 *Persona 5* / *Crusader Kings III* / *Stardew Valley*）。
- **黄金区划比例**：
  - `16:9` / `16:10` / `21:9`：上半 `54%` 为双栏铁匠商店（左 `62%` 货架与 `买入/卖出/回购(12–20件)` 页签 + 右 `36%` 实时嵌套术语卡 `GlossaryCard` 或交易详情）；下半 `40%` 为立绘对话区（左/右立绘 + 居中对话框 + 高亮关键词 `【星陨淬火】`）。
  - `9:16`：上 `38%` 精简商店列表 → 中 `24%` 独立非重叠嵌套术语卡 → 下 `32%` 立绘对话框（严格零重叠）。
- **组件树**：`SafeRoot` → `[ShopPane(Tabs:Buy/Sell/Buyback + ItemRows + GoldTicker), GlossaryTooltipCard(L1->L2->L3 <=3 depth), DialogueBox(SpeakerBust + Nameplate + TypewriterBody + ActionHint)]`。
- **状态流转**：打字机 `Typing(35–55 chars/sec)` 按确认→`LineComplete`→再按→`NextLine`；术语卡 `Idle` → 悬停 `250–350ms` 弹 `L1` → 停留 `450–600ms` 或按 `中键/Tab/R3` 锁定 → 经 `200ms` 斜向安全三角（Safe Triangle）钻取 `L2/L3`（深度硬上限 `≤ 3`）。
- **多端与输入适配**：手柄 `LB/RB` 切买卖回购、`Y/R3` 唤出术语浏览游标、`A` 确认购买并滚动金币；出售史诗/已锁定装备强制 `650ms` Hold-to-Confirm。
- **动效时序**：说话者立绘 `100%` 明度前移 `8px` 缩放 `1.04×`，听者压暗至 `55%`；买卖成交触发金币滚轮跳字（`320ms`）+ 缩放冲量 `1.18×`。
- **避坑红线**：禁止无回购页签让误卖毕业装无法找回；禁止术语浮窗压住正在阅读的对话正文；禁止对话跳过键与分支选项首项直接共用无防连点冷却。

---

## 17 · 战术战棋 SRPG 地形/战报预测 & 生存拆箱快造（`L0` + `L2`）

### 17A · 战棋 SRPG 地形海拔与战前预测（`combat_srpg`）
- **核心定位**：贯彻 *Into the Breach*「清晰度压倒一切」原则——战前把命中、暴击、反击、高度差 `ΔH` 与致死判定全透明摊开（参考 *Tactics Ogre* / *Into the Breach*）。
- **黄金区划比例**：
  - `16:9` / `16:10` / `21:9`：中央 `≥ 58%` 保持纯净棋盘视野；左上 `24%×16%` 当前选中单位简卡；右上 `22%×16%` 悬停地格地形卡（海拔 `H:4 / ΔH:+2`、防/避补正、移动耗点）；底部居中 `52%×22%` 对称战报预测卡（我方 vs 敌方，若交战发生于下半屏则自动翻转锚定顶部居中）；右下 `18%×14%` 行动/撤回/结束回合快捷条。
  - `9:16`：顶双卡（单位 + 地形 `16%`）→ 中棋盘 `52%` → 底全宽对称战报预测卡 `20%` + 操作条 `9%`。
- **组件树**：`SafeRoot` → `[UnitBanner, TerrainInspector(HeightDelta/Bonus), TacticalGridOverlay(RedThreatTiles/PushArrows), SymmetricForecastCard(AtkSide/DefSide/LethalBadge), CommandBar(Confirm/UndoMove/EndTurn)]`。
- **状态流转**：`SelectUnit` → `PreviewMove(蓝格)` → `TargetAttack(弹对称战报预测卡 + 血条斜纹预扣段 + LETHAL 徽章)` → `ConfirmExecute`；攻击前按 `Esc/B` 无损撤回原格。
- **多端与输入适配**：手柄 D-Pad 严格吸附棋格、`LB/RB` 循环未行动单位、`X` 一键开关全图敌方危险区（紫格）；Deck 战报数字行高 `≥ 18px`。
- **动效时序**：全部面板走利落精准弹簧（$\omega=38, \zeta=0.86$），**严禁大过冲遮挡棋格**；血条预扣段以 `1.4Hz` 柔和闪烁区分剩余血量。
- **避坑红线**：禁止隐藏反击伤害或地形加成公式；禁止战报预测卡盖住正在交战的两个棋子；禁止移动后未攻击却无法撤回。

### 17B · 生存拆箱与快速制造（`survival_crate`）
- **核心定位**：高危环境下 3 秒完成搜刮转移、半堆拆分与现场补给制造，减少开箱暴露死亡焦虑（参考 *Stoneshard* / *Tarkov* / *Monster Hunter*）。
- **黄金区划比例**：
  - `16:9` / `16:10` / `21:9`：顶栏 `9%`（负重四档色条 `50/80/100%` + 环境风险警报）；中三栏——左箱子/地面战利品 `34%`、中玩家随身背包 `34%`、右快捷配方制造与缺料提示 `28%`（间距 `2%`）；底栏 `9%` 一键拾取/整理/快捷键提示。
  - `9:16`：顶负重条 `9%` → 上半双列箱子/背包 `46%` → 下半快捷制造条 `30%` → 底操作条 `11%`。
- **组件树**：`SafeRoot` → `[EncumbranceHeader, SplitContainerRow(CrateGrid, PlayerBagGrid, QuickCraftPane), LootFooterBar(TakeAll/AutoPack/SplitHint)]`。
- **状态流转**：`BrowseLoot` → `{ShiftClick/Y: 瞬移入包 | CtrlClick/X: 均分堆叠弹窗 | HoldConfirm(650ms): 现场快造绷带/弹药}`；超载 `> 100%` 立即红脉冲加锁链徽标。
- **多端与输入适配**：KBM `Shift+左键` 一键跨箱转移、`Ctrl+左键` 均分、`R` 旋转空间格；手柄 `LB/RB` 左右箱焦距瞬切、`Y` 快捷入包。
- **动效时序**：箱格 `16ms` 快级联（封顶 `≤ 140ms`，$\omega=34, \zeta=0.78$）；受击外部攻击时 `1f` 自动强制关闭箱子恢复战斗控制。
- **避坑红线**：禁止受击时箱子界面卡死无法闪避；禁止缺少「全部拾取」与「均分堆叠」导致反复拖拽。

---

## 18 · 格斗对称双血条/帧数条 & 竞速外周转速仪表（`L0`）

### 18A · 格斗竞技 HUD（`fighting`）
- **核心定位**：毫秒级攻防博弈中，外周余光一眼读清双方血量、连击灰血、气槽与攻防有利帧（参考 *Street Fighter 6* / *Guilty Gear Strive*）。
- **黄金区划比例**：
  - `16:9` / `16:10` / `21:9`：顶部对称双血条（左 P1 占宽 `41%`、中大倒计时 `12%`、右 P2 占宽 `41%`，总高 `11%`，自外向中收束并带回合胜星）；左右侧翼上中（各 `16%×12%`）浮出连击数与 `COUNTER / PUNISH` 短词；底部对称气槽/驱动槽（左右各 `34%×9%`，可选中底 `28%×7%` 训练帧数有利条 `+4F / -2F`）；**总常驻占屏 ≤ `12%`**，中央 `72%` 格斗舞台完全清空。
  - `9:16`：顶双血条紧凑并排 `11%` → 中舞台 `66%` → 底双气槽与触控/指令区 `19%`。
- **组件树**：`SafeRoot(L0)` → `[TopMirroredBars(P1GhostBar, RoundTimer, P2GhostBar), SideComboCallouts(P1Combo, P2Combo), BottomMeterRow(P1SuperMeter, FrameAdvantageStrip, P2SuperMeter)]`。
- **状态流转**：`Neutral` → `HitCombo(主条1f瞬断 + 琥珀残影停滞直到连段结束再快速收束)` → `SuperFlash(气槽满格流金呼吸，大招特写时 HUD 自动半隐)`；训练模式按 `H` 开关帧数优势条。
- **多端与输入适配**：所有关键数值走高对比描边（≥ `10:1` 极高明度差）防花哨必杀特效吃字；Deck 帧数数字行高 `≥ 18px`。
- **动效时序**：高刚度利落弹簧（$\omega=42, \zeta=0.85$），连击数字每+1 触发 `1.35× → 1.0×` 瞬弹；1 秒闪光严格 `≤ 3` 次。
- **避坑红线**：禁止连击提示盖住角色起手肢体；禁止连段未结束就清空残影条导致看不清整套连招总伤害。

### 18B · 竞速 / 赛车 HUD（`racing`）
- **核心定位**：`250 km/h` 高速驾驶中保持中央 `≥ 75%` 赛道绝对通透，靠外周色弧与超大粗体档位实现 `< 0.15s` 速读（参考 *Forza Horizon* / *Mario Kart*）。
- **黄金区划比例**：
  - `16:9` / `16:10` / `21:9`：左上 `20%×11%` 名次与圈数（`POS 2/8 · LAP 2/3`）；顶中 `24%×8%` 检查点分段时间差胶囊（`-0.42s ▲` 翠绿 / `+0.18s ▼` 珊瑚红，通过后显 `2.5s` 自动淡出）；左下 `18%×20%` 透明赛道缩略环；右下 `24%×22%` 转速红线弧 + 超大粗体档位/时速（`5档 · 256 km/h`，等宽数字）+ 氮气条；**总常驻占屏 ≤ `11%`**。
  - `9:16`：顶名次与分时条 `10%` → 中赛道 `68%` → 底左小地图 + 底右转速档位氮气 `18%`。
- **组件树**：`SafeRoot(L0)` → `[PosLapCorner, SplitDeltaBanner, MiniTrackLoop, TachometerCluster(RpmArc + TabularGearSpeed + NitroBar)]`。
- **状态流转**：`Cruising` → `RedlineShift(转速进红区外圈快脉动提示升档)` → `NitroBoost(氮气条亮青冲能 + 轻量速度线)` → `CheckpointSplit(弹分时差胶囊)`。
- **多端与输入适配**：档位字号 `≥ 36px`（1080p）并强制等宽数字（Tabular Numerals）防高速跳字左右抖动；按 `H` 一键开关小地图。
- **动效时序**：转速针/弧平滑阻尼追赶（$\omega=36, \zeta=0.80$），升档瞬间档位数字 `1.22×` 短促弹跳；逆行预警用副中心凹高对比大箭头图标瞬示。
- **避坑红线**：禁止仪表盘堆进中央视野；禁止非等宽字体导致 `256` 跳 `257` 时整行文字剧烈左右抖动。

---

## 19 · 视觉小说名牌/回看/藏 UI 赏 CG & 放置增量大数批量 HUD（`L0`/`L1`）

### 19A · 视觉小说 / 叙事 HUD（`visual_novel`）
- **核心定位**：极高长文本阅读舒适度、零误触分支选择与随时一键清空界面欣赏立绘/CG（参考 *Disco Elysium* / *Ace Attorney* / *Slay the Princess*）。
- **黄金区划比例**：
  - `16:9` / `16:10` / `21:9`：中景立绘/CG 占 `70%`；分支触发时中上弹 `2–4` 张居中非重叠选项卡（占宽 `48%`）；底部居中对话主框（宽 `82%` × 高 `25%`，暗底不透明度 `≥ 84%` 护对比度 ≥ `7:1`）配左上独立角色名牌 + 底沿极细快捷工具条（`Auto | Skip已读 | Log回看 | Q.Save | Q.Load | [H]藏UI`）。
  - `9:16`：中上立绘与选项卡 `62%` → 底部全宽对话框 `28%` + 工具条 `6%`（严格避让底部 Home Indicator）。
- **组件树**：`SafeRoot` → `[CharacterBustStage, ChoiceCardsOverlay(optional), DialoguePanel(Nameplate + TypewriterText + ContinueCaret), QuickControlStrip(Auto/Skip/Log/Save/HideUI), RestoreUiCornerPill(hidden until HideUI)]`。
- **状态流转**：`Typing` → `LineComplete` → `ChoiceWait(自动暂停 Skip/Auto 防狂按误选)`；按 `H` 进入 `HideUI_CGMode`（隐藏全部框体，仅在角落留极小半透 `[H] 恢复UI` 或任意键恢复）。
- **多端与输入适配**：`Skip` 严格默认「仅跳过已读文本（Skip Read Only）」防剧透新剧情；Steam Deck 正文行高 `≥ 22px`；iOS 工具条按钮间距与热区 `≥ 44pt`。
- **动效时序**：对话框淡入/切换 $\omega=26, \zeta=0.68$；两段式打字机 `35–55 chars/sec`，逗号 `+60ms` / 句号 `+140ms`。
- **避坑红线**：禁止狂按跳过键顺手选掉剧情分支；禁止半透对话框低于 `75%` 不透明度导致亮色雪景 CG 上文字完全不可读。

### 19B · 放置 / 数值增量大数批量 HUD（`idle`）
- **核心定位**：把天文数字成长、批量升级精算与离线收益领取压缩进单手可高频连点的高爽感面板（参考 *AFK Arena* / *Cookie Clicker* / *Idle Slayer*）。
- **黄金区划比例**：
  - `16:9` / `16:10` / `21:9`：顶部大数产能总览条（高 `14%`：当前总资源 `1.48M` + 每秒产出 `+12.4K/s` + 离线收益待领胶囊）；主体双栏——左 `62%` 为 4–6 行产线升级列表（配顶部全局批量切换条 **`×1 / ×10 / ×100 / MAX`**，每行实时重算总价与 `+Δ/s`），右 `36%` 为里程碑倍率条（如 `下阶段 50 级 → ×2 产能`）与声望/转生预演卡。
  - `9:16`（iOS 竖屏主场）：顶大数产能条 `13%` → 全局批量切换胶囊 `8%` → 产线升级纵列 `56%` → 底里程碑与离线领取卡 `19%`（每枚购买按钮 `≥ 44pt`）。
- **组件树**：`SafeRoot` → `[ProductionHeader(TabularTotal + RatePerSec + OfflineClaimBtn), BatchMultiplierBar(x1/x10/x100/MAX), GeneratorList(Icon + Level + MilestoneProgress + DynamicBatchBuyBtn), MilestonePrestigeCard]`。
- **状态流转**：`IdleTick(实时每秒滚字)` → `SwitchBatch(瞬时按等比数列求和重算全部行价格与可买数)` → `PurchaseGenerator(余额足够则扣款弹出 +Δ/s 飘字，跨里程碑触发金光倍增)` → `ClaimOfflineBanner`。
- **多端与输入适配**：大数严格统一格式（`K / M / B / T / Qa` 或科学计数 `1.24e15`，且强制等宽数字 Tabular Numerals）；手柄 `LB/RB` 切换 `×1/×10/×100/MAX`，`A` 连续购买。
- **动效时序**：购买按钮 Q 弹微震（$\omega=28, \zeta=0.60$），资源总数字平滑加速追赶不掉帧，离线领取弹 1 次轻丝带不强占全屏阻断操作。
- **避坑红线**：禁止缺少 `×10 / ×100 / MAX` 批量买键逼玩家连点几百次；禁止满屏同时亮 10 个无意义红点；禁止非等宽字体引起每秒产出数字剧烈晃动。
