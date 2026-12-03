# 5 层界面路由栈、焦点记忆与分层纸娃娃/属性差值实现指南

> 对应参考代码：`examples/{godot,phaser,unity}/` 中的 `UIScreenRouter` 与 `PaperdollStatDelta`。

## 1. 5 层 `UIScreenRouter` 架构与焦点记忆

| 层级 | 枚举值 | 典型界面 | 焦点与底层锁定策略 |
|---|---|---|---|
| `L0` | `HUD` | 探索 HUD、战斗 HUD | 常驻栈底；`handleCancel()` 不可把 `L0` 弹出 |
| `L1` | `FULLSCREEN` | 标题、创角、背包、技能树、结算 | 压栈时保存下层 `lastFocus` 并锁底层输入 |
| `L2` | `OVERLAY` | 设置中枢、商店、对话、术语浮窗 | 半透明暗衬底压暗下层；`Esc/B` 逐层弹栈 |
| `L3` | `MODAL` | 脏数据确认、删除存档、键位监听 | 强模态锁底，禁止点外部或焦点逃逸到下层 |
| `L4` | `SYSTEM` | 成就丝带 Toast、Loading、无障碍字幕 | **永不抢占当前焦点**，独立渲染在最顶层 |

**焦点记忆闭环（Focus Memory）**：
1. `pushScreen(screen, layer, initialFocus, fallbackFocus)`：记录前栈顶当前焦点 `lastFocus` → 递归禁掉前栈顶的焦点与鼠标拾取 → 显示并启用新层 → 立即聚焦 `initialFocus`（并将追赶游标吸附到位）。
2. `popScreen()`：禁用并隐藏栈顶 → 启用新栈顶 → 校验其保存的 `lastFocus` 是否仍有效且可见，有效则恢复聚焦，失效（如刚才把那件道具卖掉了）则安全降级到 `fallbackFocus`。

## 2. 键鼠 / 手柄 / 触屏无感字形切换（Glyph Swap）

- **防误切换过滤**：
  - 键盘按键或鼠标点击 → 立即切 `KBM`；
  - 鼠标移动须累计位移 ≥ `12px` 才切 `KBM`（防桌面微震把正在用手柄的玩家切回键鼠）；
  - 手柄按键或摇杆轴值 `|axis| ≥ 0.25`（越过死区）→ 立即切 `GAMEPAD`；
  - 触摸屏事件 → 切 `TOUCH`。
- **切回手柄的焦点唤醒**：由 `KBM` 切到 `GAMEPAD` 时，若当前焦点为 `null`，路由器立即唤醒当前栈顶的 `fallbackFocus`，保证玩家无需盲按找光标。
- **字形查询统一出口**：所有提示条只调 `router.glyph('confirm')` / `router.glyph('equip')` / `router.glyph('skip')`，监听 `deviceChanged` 事件在 `1f` 内刷新文字/图标。

## 3. 8–10 装备槽 + Z 序分层纸娃娃（Layered Paperdoll）

- **标准 8 槽位**（可扩展 `amulet`、`belt` 到 10 槽）：`helm`、`armor`、`cape`、`mainhand`、`offhand`、`gloves`、`ring`、`boots`。
- **严格 10 层 Z-Order（底 → 顶）**：
  `0 shadow` → `1 cape_back` → `2 body` → `3 boots` → `4 armor` → `5 gloves` → `6 offhand` → `7 helm` → `8 mainhand` → `9 set_vfx`。
- **渲染铁律**：
  - 每层独立贴图或程序化像素图元，全部 `NEAREST` 整数倍缩放（如 `4×` / `5×`），杜绝抗锯齿漏边；
  - 披风必须拆分为 `cape_back`（置于素体背后）和可选肩扣（置于胸甲前）；
  - 穿戴换装时同步写入共享角色外观档案（`profile.equipped` / `tintHex`），确保关闭背包返回大世界或战斗时角色外观 **100% 同步**。

## 4. 实时红绿属性差值对比卡（Stat Delta & Set Bonus）

- **模拟替换算法（无副作用）**：
  1. 汇总当前已穿戴 8 槽 + 角色基础属性得到 `beforeTotals` 与 `beforeSetCounts`；
  2. 复制一份临时装备映射，将 `simulated[candidate.slot] = candidate`，重新汇总得到 `afterTotals` 与 `afterSetCounts`；
  3. 对每项属性算 `diff = after - before`，并按属性语义字段 `lowerIsBetter` 判定好坏：
     - 普通增益属性（`atk / def / crit / spd`）：`diff > 0` 为正向翠绿 `#7ef29d` + `▲`，`diff < 0` 为负向珊瑚红 `#ff6b7a` + `▼`；
     - 反向代价属性（如 `wt 负重`、`cd 冷却`）：**`diff < 0` 才是正向翠绿 `▲`，`diff > 0` 必须标珊瑚红 `▼`**！
     - `diff == 0` 标中性灰 `#9db1d1` + `—`。
- **联动高亮**：选中背包中某装备时，左侧纸娃娃区对应的目标装备槽同时亮金脉动（`targetHighlight = true`），让视线一眼锁定替换位置；套装计数实时展示 `星辉套 2/4 → 3/4`。
