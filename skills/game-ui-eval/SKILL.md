---
name: game-ui-eval
description: >-
  客观评测全平台多风格游戏 UI 品质与动态手感：用自带 ui_probe.py（支持 --platform steam|steam-deck|ios-portrait|ios-landscape|poki-web）
  对多分辨率截图与 60fps 录屏自动取证（探索/Poki HUD 占比、iOS 非对称灵动岛与触控热区、Deck 字高、焦点拓扑陷阱、结算跳过、伦理领取与闪光），
  按 U1–U10 五分制打分（AI 封顶 4.5）输出可派活 P0/P1/P2 清单。
---

# 全平台·多风格游戏 UI 质量与动态手感评测（v3.0 · U1–U10）

先取证，再打分。每条结论必须附 **平台/分辨率/帧号 + 实测数值 + 证据文件路径**；缺证据项写「未测」，严禁猜分。

评分细则、加权公式与红线：[`references/rubric-u1-u10.md`](references/rubric-u1-u10.md)

## 步骤

1. **采集两类素材**
   - **多平台静图与清单**：按目标生态截 PNG（`16:9` Steam、`16:10` Steam Deck、`21:9` 超宽、`9:16` iOS 灵动岛、Poki iframe），导出 `widgets.json`（含 `platform`、`styleFamily`、`mode` 如 `overworld`/`settlement`/`poki_run`/`poki_result`、`settlementSkip`、控件 `rect`/`role`/`focusable`/`focusNeighbors`）。
   - **60fps 交互录屏 / GIF**（15–45 秒）：覆盖受击扣血（含顿帧）、开背包换装、手柄连切焦点与压弹栈、结算 4 拍揭示与二段跳过（或 Poki 秒重开与 2× 激励）。

2. **运行取证脚本 `scripts/ui_probe.py`**
   ```bash
   pip install numpy pillow imageio imageio-ffmpeg
   # A. 多平台安全区、零重叠、HUD 占比、对比度、焦点拓扑、Deck 字高、iOS 挖孔/热区与 Poki 伦理审计
   python scripts/ui_probe.py --screens shots/ --manifest widgets.json --platform auto --safe-margin 0.04 --out ui_probe_out
   python scripts/ui_probe.py --screens ios.png --manifest widgets.json --platform ios-portrait --out ui_probe_out
   python scripts/ui_probe.py --screens deck.png --manifest widgets.json --platform steam-deck --out ui_probe_out
   python scripts/ui_probe.py --screens poki.png --manifest widgets.json --platform poki-web --out ui_probe_out
   # B. 60fps 录屏 / GIF 逐帧弹簧收敛、首帧响应与闪光频率取证
   python scripts/ui_probe.py rec.gif --fps 60 --out ui_probe_out
   ```
   产物：`layout_report.md`、`audit_*.png`、`motion_timeline.csv`、`events.md`、`sheet_*.png`、`u1_u10_summary.json`。

3. **人工 / 多模态专项复核**
   - **多风格自洽与像素工艺**：放大 `audit_*.png` 核对全屏是否严守同一风格家族（九宫/切角/波普/糖果/科幻/暖纸/哥特/玻璃），亮色主题语义色对比度是否过线。
   - **顿帧解耦、结算二段锁与伦理护栏**：对照 `sheet_*.png` 确认顿帧期间残影照常推进；确认结算首按定格 + `280–350ms` 锁 + 二按退出；Poki 零强制登录墙与零假关闭暗黑模式。

4. **按 U1–U10 打分并输出五段式报告**
   - 查 `references/rubric-u1-u10.md` 逐项打分并算综合建议分。**AI 代评硬封顶 `4.5`，`5.0` 须真人实机确认**；单分辨率样本 `U9` 封顶 `3.0`。
   - 输出五段：总览表（U1–U10 + 证据）→ 多平台布局/占比/焦点/伦理摘要 → 动态时间线 → P0/P1/P2 派活清单（对应 `game-ui-layout` / `game-ui-add`）→ 红线与改前/改后 delta。
