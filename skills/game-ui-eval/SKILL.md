---
name: game-ui-eval
description: >-
  客观评测全游戏 UI 品质与动态手感：用自带 ui_probe.py 对多分辨率截图（16:9 / 21:9 / 9:16）与 60fps 交互录屏/GIF 自动取证
  （审计探索 HUD 占比 ≤12%、安全区零重叠、WCAG 对比度、焦点死路与陷阱、结算二段跳过、弹簧过冲与闪光频次），
  按 U1–U10 五分制打分（AI 封顶 4.5）并输出可直接派活给 game-ui-layout / game-ui-add 的 P0/P1/P2 清单。
---

# 全游戏 UI 质量与动态手感评测（U1–U10）

先取证，再打分。每条结论必须附 **分辨率/帧号 + 实测数值 + 证据文件路径**；缺证据项写「未测」，严禁猜分。

评分细则、加权公式与红线：[`references/rubric-u1-u10.md`](references/rubric-u1-u10.md)

## 步骤

1. **采集两类素材**
   - **多分辨率静图与清单**：同一核心界面在 `16:9`、`21:9`、`9:16` 各截 PNG，同步导出 `widgets.json`（含 `mode` 如 `overworld`/`settlement`、`settlementSkip`、控件 `rect`/`role`/`focusable`/`focusNeighbors`）。
   - **60fps 交互录屏 / GIF**（15–45 秒）：覆盖受击扣血（含顿帧）、开背包换装看纸娃娃与属性差值、手柄连切焦点与压弹栈、结算 4 拍揭示与一按快进/二按退出。

2. **运行取证脚本 `scripts/ui_probe.py`**
   ```bash
   pip install numpy pillow imageio imageio-ffmpeg
   # A. 多分辨率安全区、零重叠、探索 HUD 占比 ≤12%、WCAG 对比度、焦点拓扑/陷阱与结算跳过审计
   python scripts/ui_probe.py --screens shots/ --manifest widgets.json --safe-margin 0.04 --out ui_probe_out
   # B. 60fps 录屏 / GIF 逐帧弹簧收敛、首帧响应与闪光频率取证
   python scripts/ui_probe.py rec.gif --fps 60 --out ui_probe_out
   python scripts/ui_probe.py rec.mp4 --around 2.5 --span 24 --out ui_probe_out
   ```
   产物：`layout_report.md`、`audit_*.png`、`motion_timeline.csv`、`events.md`、`sheet_*.png`、`u1_u10_summary.json`。脚本标注的过冲/硬跳变为**候选证据**，须结合拼图人工或多模态核对。

3. **人工 / 多模态专项复核**
   - **像素材质与纸娃娃**：放大 `audit_*.png` 核对九宫锁角平铺与纸娃娃 Z 序分层换装、红绿属性差值配 `▲/▼` 双通道。
   - **顿帧解耦与结算跳过**：对照 `sheet_*.png` 确认战斗顿帧时血条残影照常推进、全局文字不动；核实结算首次按跳过定格终态、二次按才退出。
   - **无障碍与设备字形**：确认设置中枢具备「减少动态」「减少闪光」、任意 1 秒闪光 ≤ `3` 次，且键鼠/手柄切换字形实时同步。

4. **按 U1–U10 打分并输出五段式报告**
   - 查 `references/rubric-u1-u10.md` 逐项打分并算综合建议分。**AI 代评硬封顶 `4.5`，`5.0` 须真人实机书面确认**；单分辨率样本 `U9` 封顶 `3.0`。
   - 报告五段：
     1. **总览表**：U1–U10 分数、实测数值/帧号证据、样本覆盖、综合建议分
     2. **布局、占比与焦点拓扑摘要**：三分辨率安全区、重叠对、探索 HUD 占比%、最低对比度、焦点死路/陷阱、结算跳过标志
     3. **动态与结算时间线**：拆解受击残影与 4 拍结算/面板开合逐帧节点
     4. **可派活改进清单（P0 / P1 / P2）**：现象（图/帧号）→ 根因 → 改法（对应 `game-ui-layout` / `game-ui-add`）→ 验收指标
     5. **红线检查与改前/改后 delta**
