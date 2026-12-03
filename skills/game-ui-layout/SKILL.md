---
name: game-ui-layout
description: >-
  输出覆盖 90%+ 市面 16 大品类与全平台的 19 组界面可执行布局蓝图（黄金区划、组件树、状态机、多端/输入适配、动效与避坑），
  自带零依赖 generate_blueprint.py 一键生成 0 重叠、非对称安全区、焦点闭环的 widgets.json 与规格卡。
  定方案用 game-ui-brief；写代码用 game-ui-add；评测打分用 game-ui-eval。
---

# 全平台·16 品类·19 组界面布局蓝图与生成器（v3.5）

将 `game-ui-brief` 任务卡拆解为**可直接编码与 `ui_probe.py` 自动验收**的界面蓝图与确定性布局坐标。

参考蓝图（按需查阅对应屏号）：
- 屏 01–05（标题 / 设置中枢 / 创角 / 探索 HUD / 4 品类战斗）：[`references/screens-01-to-05.md`](references/screens-01-to-05.md)
- 屏 06–10（3 范式背包+纸娃娃+差值 / 技能树锻造 / 商店对话任务 / 4 拍结算 / 5 层路由栈）：[`references/screens-06-to-10.md`](references/screens-06-to-10.md)
- 屏 11–15（Poki 即玩 / iOS 主城·抽卡·通行证 / 手游摇杆轮盘 / 城建塔防蓝图坞 / FPS 轮盘）：[`references/screens-11-to-15-platforms-genres.md`](references/screens-11-to-15-platforms-genres.md)
- 屏 16–19（星图长按技能树 / 立绘嵌套词条+商店 / SRPG 战报+生存拆箱 / 格斗·竞速·VN·放置七段蓝图）：[`references/screens-16-to-19-specialized-genres.md`](references/screens-16-to-19-specialized-genres.md)

## 一行命令生成确定性布局与 `widgets.json`

```bash
python scripts/generate_blueprint.py --list
python scripts/generate_blueprint.py --screen fighting --platform steam --aspect 16:9 --style pop --out-manifest fighting.json --out-md fighting.md
python scripts/generate_blueprint.py --genre srpg --platform steam-deck --style minimal --out-manifest srpg_deck.json
```

脚本内置零越界、零重叠、非对称 iOS 灵动岛（顶 ≥ `4.5%`/底 ≥ `3.1%`）、Deck 行高 ≥ `18px`、探索 ≤ `12%` / Poki `< 7%` 与焦点环闭环校验，产出清单可直接喂给 `game-ui-eval` 的 `ui_probe.py`。

## 执行步骤

1. **锁定视口矩阵与输入组合**：明确 `Steam 16:9`、`Steam Deck 16:10`、`超宽 21:9`、`iOS 竖屏 9:16`（非对称挖孔）与 `Poki Web`；核对 KBM / 手柄 / 触屏（`≥ 44pt` 热区）。
2. **查阅对应蓝图并生成初稿**：读上述参考文档确认 7 段规格，必要时跑 `scripts/generate_blueprint.py` 导出精确安全区矩形与 `widgets.json`。
3. **严守核心数学不变量**：所有底边一律用 `safe.y + safe.h` 推导（**严禁 `h - safe.y`**）；顶层面板两两交集 `=== 0`；全部 `focusable` 控件声明闭环 `focusNeighbors`。
4. **按七段卡交付给 `game-ui-add` 与 `game-ui-eval`**：

```markdown
### 界面蓝图：{屏号与名称}（层：L0–L4 · 平台：{Steam/Deck/iOS/Poki} · 风格：{8选1}）
- 区划比例：横屏(16:9/16:10/21:9) / 竖屏(9:16 非对称安全区) / 占屏预算
- 组件树：{SafeRoot -> 顶层面板 -> 子控件与锚点}
- 状态流转：{脏数据 / 650–850ms 长按 / 280–350ms 跳过锁 / 拖拽取消}
- 多端与输入：KBM / 手柄(焦点闭环) / 触屏(≥44pt 热区)
- 动效时序 & 避坑红线：{弹簧档位、级联 ≤180ms、2–3 条本屏红线}
```
