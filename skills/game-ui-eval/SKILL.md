---
name: game-ui-eval
description: >-
  客观评测游戏 UI 品质、像素材质与动态飘逸手感：用自带 ui_probe.py 对多分辨率截图（16:9 / 21:9 / 9:16）
  和 60fps 交互录屏/GIF 自动取证（查安全区越界、测对比度、量首帧响应、检弹簧过冲收敛与闪光超限），
  按 U1–U8 五分制打分并输出可直接派活给 game-ui-add 的 P0/P1/P2 清单。
---

# 游戏 UI 质量与动态手感评测

先取证，再打分。每条结论必须带 **分辨率/帧号 + 实测数值 + 证据文件路径**；缺证据项写「未测」，不给分。

评分细则、合成公式与红线：[`references/rubric-u1-u8.md`](references/rubric-u1-u8.md)

## 步骤

1. **采集两类素材**
   - **多分辨率静图**：同一核心界面在 `16:9`（如 1280×720）、`21:9`（如 2560×1080）、`9:16`（如 540×960）各截 1 张 PNG；有控件矩形清单时同步导出 `widgets.json`（含 `rect`、`role`、`focusNeighbors`）。
   - **60fps 动态录屏 / GIF**（15–45 秒）：覆盖受击扣血（含顿帧）、开合背包/弹窗、手柄连续切 4 次焦点、按下/释放主按钮、弹出奖励横幅。
   完成标准：至少备齐 3 种分辨率静图 + 覆盖核心交互的 60fps 录屏或 GIF（缺失某项须在报告首行注明）。

2. **运行取证脚本 `scripts/ui_probe.py`**
   ```bash
   pip install numpy pillow imageio imageio-ffmpeg
   # A. 多分辨率安全区、重叠、WCAG 对比度与焦点连通审计
   python scripts/ui_probe.py --screens shots/ --manifest widgets.json --out ui_probe_out
   # B. 60fps 动态录屏 / GIF 逐帧弹簧、响应延迟与闪光频率取证
   python scripts/ui_probe.py rec.gif --fps 60 --out ui_probe_out
   python scripts/ui_probe.py rec.mp4 --around 2.5 --span 24 --out ui_probe_out
   ```
   脚本输出 `layout_report.md`、`audit_*.png`（标注越界与低对比框）、`motion_timeline.csv`、`events.md` 与带帧号拼图 `sheet_*.png`。脚本标记的过冲/硬跳变属于**候选证据**，必须结合拼图人眼或多模态模型核对。
   完成标准：拿到三分辨率审计图、对比度最差项、受击血条残影时序帧号与弹窗起落帧数。

3. **单项人工/多模态复核**
   - **像素材质与九宫格**：放大 `audit_*.png` 核查面板四角是否等比锐利、底纹是否平铺无拉伸糊块。
   - **顿帧解耦与震屏隔离**：对照拼图确认战斗顿帧/相机震屏时，UI 血条残影是否照常推进、全局 HUD 文字是否纹丝不动。
   - **无障碍与焦点栈**：检查设置里是否有「减少动态」「减少闪光」，以及任意 1 秒闪光是否 ≤ 3 次。

4. **按 U1–U8 打分**
   查 `references/rubric-u1-u8.md` 给 U1–U8 打分并算综合建议分。**AI 代评封顶 4.5，5 分必须留给真人实机试玩书面确认**；单分辨率样本的 U3 封顶 3.0。

5. **输出五段式评测报告**
   1. 总览表：U1–U8 分数、实测数值/帧号证据、样本覆盖、综合建议分（注明未/已经真人确认）
   2. 布局与对比度审计摘要：各分辨率最差安全区边距、重叠数、最低 WCAG 对比度控件
   3. 关键动态时间线：拆解 1 次「受击血条残影」与 1 次「面板开合/焦点移动」逐帧节点
   4. 改进清单（P0 / P1 / P2）：每条写「现象（图/帧号）→ 根因 → 改法（对应 `game-ui-add` 步骤）→ 验收指标」
   5. 红线检查与改前/改后 delta（如有上一轮基线）
