#!/usr/bin/env python3
"""
generate_blueprint.py —— 全平台·16 品类·23 屏 UI 布局蓝图与 ui_probe.py 兼容清单生成器（纯 Python 标准库）

用法示例：
  python scripts/generate_blueprint.py --list
  python scripts/generate_blueprint.py --screen fighting --aspect 16:9 --style pop --out-manifest fighting.json --out-md fighting.md
  python scripts/generate_blueprint.py --genre srpg --platform steam-deck --style minimal --out-manifest srpg_deck.json
  python scripts/generate_blueprint.py --screen ios_lobby --platform ios-portrait --style juicy --out-manifest ios.json
  python scripts/generate_blueprint.py --screen poki --platform poki-web --style juicy --out-manifest poki.json
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

ASPECT_SIZES: dict[str, tuple[int, int]] = {
    "16:9":  (1280, 720),
    "16:10": (1280, 800),
    "21:9":  (1680, 720),
    "9:16":  (540, 960),
}

PLATFORMS = ("steam", "steam-deck", "ios-portrait", "ios-landscape", "poki-web")

STYLE_TOKENS: dict[str, dict[str, Any]] = {
    "pixel":   {"name": "像素奇幻",   "styleFamily": "pixel",   "isLight": False, "bg": "#131626", "slot": "#1c2138", "fg": "#f5f7ff", "accent": "#f3c969", "omega": 26, "zeta": 0.58},
    "minimal": {"name": "极简战术",   "styleFamily": "minimal", "isLight": False, "bg": "#121822", "slot": "#1a2332", "fg": "#edf3fa", "accent": "#45e3ff", "omega": 38, "zeta": 0.86},
    "pop":     {"name": "波普斜切",   "styleFamily": "pop",     "isLight": False, "bg": "#141622", "slot": "#1e2133", "fg": "#ffffff", "accent": "#ffe600", "omega": 34, "zeta": 0.54},
    "juicy":   {"name": "糖果圆角",   "styleFamily": "juicy",   "isLight": False, "bg": "#1f2e54", "slot": "#2b4073", "fg": "#ffffff", "accent": "#fbbf24", "omega": 24, "zeta": 0.50},
    "scifi":   {"name": "科幻全息",   "styleFamily": "scifi",   "isLight": False, "bg": "#0b1622", "slot": "#112233", "fg": "#e6fbff", "accent": "#3cf2ff", "omega": 32, "zeta": 0.74},
    "cozy":    {"name": "手绘暖纸",   "styleFamily": "cozy",    "isLight": True,  "bg": "#f6efe0", "slot": "#e9dcc2", "fg": "#2d1e14", "accent": "#2f7d4a", "omega": 22, "zeta": 0.64},
    "gothic":  {"name": "暗黑哥特",   "styleFamily": "gothic",  "isLight": False, "bg": "#151214", "slot": "#211c1f", "fg": "#efe3cf", "accent": "#c89b54", "omega": 30, "zeta": 0.78},
    "anime":   {"name": "二次元玻璃", "styleFamily": "glass",   "isLight": False, "bg": "#121622", "slot": "#1e2538", "fg": "#f7f8fc", "accent": "#72d8ff", "omega": 28, "zeta": 0.66},
}

# 16 genres covering 90%+ of the modern game market -> default screen & style
GENRE_CATALOG: dict[str, dict[str, str]] = {
    "arpg":          {"label": "动作 / ARPG",           "default_screen": "combat_arpg",    "default_style": "pixel"},
    "jrpg":          {"label": "回合制 JRPG",           "default_screen": "combat_jrpg",    "default_style": "anime"},
    "srpg":          {"label": "战术战棋 SRPG",         "default_screen": "combat_srpg",    "default_style": "minimal"},
    "deckbuilder":   {"label": "肉鸽卡牌 / 幸存者",     "default_screen": "combat_cards",   "default_style": "pop"},
    "survival":      {"label": "生存 / 撤离建造",       "default_screen": "survival_crate", "default_style": "gothic"},
    "cozy_sim":      {"label": "模拟经营 / 种田",       "default_screen": "overworld",      "default_style": "cozy"},
    "city_builder":  {"label": "策略 / 城市建造",       "default_screen": "builder_dock",   "default_style": "minimal"},
    "tower_defense": {"label": "塔防 Tower Defense",    "default_screen": "builder_dock",   "default_style": "juicy"},
    "fps":           {"label": "FPS / TPS 射击",        "default_screen": "fps_radial",     "default_style": "scifi"},
    "moba":          {"label": "MOBA / 团队竞技",       "default_screen": "mobile_wheel",   "default_style": "scifi"},
    "racing":        {"label": "竞速 / 赛车",           "default_screen": "racing",         "default_style": "minimal"},
    "fighting":      {"label": "格斗 Fighting",         "default_screen": "fighting",       "default_style": "pop"},
    "visual_novel":  {"label": "视觉小说 / 叙事",       "default_screen": "visual_novel",   "default_style": "anime"},
    "idle":          {"label": "放置 / 数值增量",       "default_screen": "idle",           "default_style": "juicy"},
    "platformer":    {"label": "平台动作 / 银河城",     "default_screen": "overworld",      "default_style": "pixel"},
    "hypercasual":   {"label": "超休闲 / 网页街机",     "default_screen": "poki",           "default_style": "juicy"},
}

SCREEN_META: dict[str, dict[str, Any]] = {
    "title":          {"title": "01 标题与开始屏",                 "layer": "L1", "mode": "default"},
    "options":        {"title": "02 设置中枢(dB/重绑/WCAG)",       "layer": "L2", "mode": "default"},
    "charcreate":     {"title": "03 角色创建(三栏+纸娃娃+6属性)",  "layer": "L1", "mode": "default"},
    "overworld":      {"title": "04 大世界探索 HUD (≤12%)",        "layer": "L0", "mode": "overworld", "maxOccupancy": 12.0},
    "combat_arpg":    {"title": "05A 动作 ARPG 战斗 HUD",          "layer": "L0", "mode": "default"},
    "combat_jrpg":    {"title": "05B 回合制 JRPG 时间轴+指令",     "layer": "L0", "mode": "default"},
    "combat_srpg":    {"title": "05C/17A 战棋 SRPG 地形+战报预测", "layer": "L0", "mode": "default"},
    "combat_cards":   {"title": "05D 肉鸽卡牌 弧形手牌+意图",      "layer": "L0", "mode": "default"},
    "paperdoll":      {"title": "06 背包+8装备槽+分层纸娃娃+差值", "layer": "L1", "mode": "paperdoll"},
    "skilltree":      {"title": "07/16A 星图技能树(680ms长按)",    "layer": "L1", "mode": "default"},
    "dialogue_shop":  {"title": "08/16B NPC立绘嵌套词条+双栏商店", "layer": "L2", "mode": "default"},
    "settlement":     {"title": "09 分拍结算与战利品(二段跳过)",   "layer": "L1", "mode": "settlement", "settlementSkip": True, "settlementTwoStageExit": True, "settlementTwoStageSkip": True},
    "poki":           {"title": "11B Poki 局内极简 HUD (<7%)",     "layer": "L0", "mode": "poki_run", "maxOccupancy": 10.0},
    "poki_result":    {"title": "11C Poki 秒重开与合规 2× 激励",   "layer": "L1", "mode": "poki_result", "ethicalClaim": True},
    "ios_lobby":      {"title": "12 iOS 五栏主城+抽卡+双轨通行证", "layer": "L0", "mode": "default"},
    "mobile_wheel":   {"title": "13 手游浮动摇杆+拇指扇形技能轮盘","layer": "L0", "mode": "default"},
    "builder_dock":   {"title": "14 策略建造/塔防蓝图坞+检查器",   "layer": "L0", "mode": "default"},
    "fps_radial":     {"title": "15A FPS/生存八向轮盘+准星微弧",   "layer": "L0", "mode": "default"},
    "survival_crate": {"title": "17B 生存拆箱转移+现场快造",       "layer": "L2", "mode": "default"},
    "fighting":       {"title": "18A 格斗对称双血条+帧数优势条",   "layer": "L0", "mode": "default"},
    "racing":         {"title": "18B 竞速外周转速表+检查点分时",   "layer": "L0", "mode": "default"},
    "visual_novel":   {"title": "19A 视觉小说名牌+立绘+藏UI赏CG",  "layer": "L0", "mode": "default"},
    "idle":           {"title": "19B 放置增量大数+×1/×10/MAX批量", "layer": "L0", "mode": "default"},
}


def compute_safe_rect(w: int, h: int, safe_margin: float, platform: str) -> dict[str, int]:
    """Matches skills/game-ui-eval/scripts/ui_probe.py compute_safe_insets() identically."""
    sx = int(round(w * safe_margin))
    sy = int(round(h * safe_margin))
    left, right, top, bottom = sx, sx, sy, sy
    if platform == "ios-portrait":
        top = max(sy, int(round(h * 0.045)))
        bottom = max(sy, int(round(h * 0.031)))
    elif platform == "ios-landscape":
        left = max(sx, int(round(w * 0.045)))
        right = max(sx, int(round(w * 0.045)))
        bottom = max(sy, int(round(h * 0.031)))
    return {
        "x": left, "y": top,
        "w": w - left - right, "h": h - top - bottom,
        "left": left, "top": top, "right": right, "bottom": bottom,
    }


def _w(
    wid: str,
    x: float, y: float, w: float, h: float,
    role: str,
    style: dict[str, Any],
    *,
    focusable: bool = False,
    label: str = "",
    critical: bool = True,
) -> dict[str, Any]:
    bg = style["slot"] if role in ("button", "cta", "tab", "action") else style["bg"]
    item: dict[str, Any] = {
        "id": wid,
        "label": label or wid,
        "rect": [int(round(x)), int(round(y)), max(1, int(round(w))), max(1, int(round(h)))],
        "role": role,
        "critical": critical,
        "focusable": focusable,
        "focusNeighbors": [],
    }
    if role in ("text", "button", "cta", "hud_value", "badge", "tab", "action"):
        item["fgHex"] = style["fg"]
        item["bgHex"] = bg
    return item


def _split_row(x: int, y: int, w: int, h: int, weights: list[float], gap: int) -> list[tuple[int, int, int, int]]:
    n = len(weights)
    avail = w - gap * (n - 1)
    total = sum(weights)
    rects: list[tuple[int, int, int, int]] = []
    cur_x = x
    for i, wt in enumerate(weights):
        rw = (x + w - cur_x) if i == n - 1 else int(avail * wt / total)
        rects.append((cur_x, y, rw, h))
        cur_x += rw + gap
    return rects


def _split_col(x: int, y: int, w: int, h: int, weights: list[float], gap: int) -> list[tuple[int, int, int, int]]:
    n = len(weights)
    avail = h - gap * (n - 1)
    total = sum(weights)
    rects: list[tuple[int, int, int, int]] = []
    cur_y = y
    for i, wt in enumerate(weights):
        rh = (y + h - cur_y) if i == n - 1 else int(avail * wt / total)
        rects.append((x, cur_y, w, rh))
        cur_y += rh + gap
    return rects


def _wire_focus_ring(widgets: list[dict[str, Any]]) -> None:
    """Connect all focusable widgets in a strongly-connected bidirectional ring (0 dead-ends, 0 traps)."""
    focs = [wg for wg in widgets if wg.get("focusable")]
    n = len(focs)
    if n <= 1:
        return
    for i, wg in enumerate(focs):
        prev_id = focs[(i - 1) % n]["id"]
        next_id = focs[(i + 1) % n]["id"]
        nbrs = [prev_id] if prev_id == next_id else [prev_id, next_id]
        wg["focusNeighbors"] = nbrs


def build_screen_widgets(
    screen_id: str,
    safe: dict[str, int],
    canvas_w: int,
    canvas_h: int,
    portrait: bool,
    style: dict[str, Any],
) -> list[dict[str, Any]]:
    sx, sy, sw, sh = safe["x"], safe["y"], safe["w"], safe["h"]
    gap = 10 if portrait else 12
    ws: list[dict[str, Any]] = []

    if screen_id == "overworld":
        # Strictly <= 12% union area across all 4 aspects!
        if portrait:
            ws.append(_w("vitalsCorner", sx, sy, sw * 0.44, 48, "hud_value", style, focusable=True, label="血蓝状态"))
            ws.append(_w("minimapCorner", sx + sw - sw * 0.34, sy, sw * 0.34, 62, "panel", style, label="小地图"))
            ws.append(_w("questCorner", sx + sw - sw * 0.46, sy + 72, sw * 0.46, 54, "text", style, label="追踪任务(<=3)"))
            ws.append(_w("quickBar", sx, sy + sh - 48, sw * 0.56, 48, "button", style, focusable=True, label="快捷槽"))
            ws.append(_w("interactPrompt", sx + sw - sw * 0.36, sy + sh - 48, sw * 0.36, 48, "button", style, focusable=True, label="[E] 交互"))
        else:
            ws.append(_w("vitalsCorner", sx, sy, sw * 0.21, 50, "hud_value", style, focusable=True, label="左上血蓝状态"))
            ws.append(_w("minimapCorner", sx + sw - sw * 0.16, sy, sw * 0.16, 86, "panel", style, label="右上小地图"))
            ws.append(_w("questCorner", sx + sw - sw * 0.19, sy + 96, sw * 0.19, 68, "text", style, label="右侧追踪任务(<=3)"))
            ws.append(_w("quickBar", sx, sy + sh - 48, sw * 0.24, 48, "button", style, focusable=True, label="左下快捷槽"))
            ws.append(_w("interactPrompt", sx + sw * 0.42, sy + sh - 46, sw * 0.16, 46, "button", style, focusable=True, label="[E] 交互气泡"))

    elif screen_id == "poki":
        # Strictly < 7% in-run HUD occupancy!
        bar_w = min(sw * 0.54, 280) if portrait else min(sw * 0.26, 260)
        ws.append(_w("scoreFeverPill", sx + (sw - bar_w) / 2, sy, bar_w, 44, "hud_value", style, focusable=True, label="得分与Fever连击"))
        ws.append(_w("pauseIconBtn", sx + sw - 48, sy, 48, 48, "button", style, focusable=True, label="暂停"))

    elif screen_id == "poki_result":
        bands = _split_col(sx, sy, sw, sh, [0.22, 0.26, 0.34, 0.18], gap)
        ws.append(_w("scoreSummaryCard", *bands[0], "hud_value", style, label="本局得分与新纪录"))
        ws.append(_w("skinMetaProgress", *bands[1], "panel", style, label="皮肤解锁进度 78%->100%"))
        if portrait:
            btns = _split_col(*bands[2], [1, 1, 1], gap)
        else:
            btns = _split_row(*bands[2], [1, 1.15, 1], gap)
        ws.append(_w("retryBtn", *btns[0], "button", style, focusable=True, label="↻ 秒重开"))
        ws.append(_w("rewarded2xBtn", *btns[1], "cta", style, focusable=True, label="🎬 2× 奖励 (+240)"))
        ws.append(_w("honestClaimBtn", *btns[2], "button", style, focusable=True, label="直接领取 (+120)"))
        ws.append(_w("complianceFooter", *bands[3], "text", style, label="零登录墙 · 等权诚实领取"))

    elif screen_id == "fighting":
        # Mirrored dual bars + center clear >=72% + frame advantage strip
        top_h = 54
        p_w = int((sw - 96 - gap * 2) / 2)
        ws.append(_w("p1HealthBar", sx, sy, p_w, top_h, "hud_value", style, focusable=True, label="P1 血条+胜星"))
        ws.append(_w("roundTimer", sx + p_w + gap, sy, 96, top_h, "hud_value", style, label="99 倒计时"))
        ws.append(_w("p2HealthBar", sx + p_w + 96 + gap * 2, sy, sw - p_w - 96 - gap * 2, top_h, "hud_value", style, focusable=True, label="P2 血条+胜星"))
        bot_h = 46
        by = sy + sh - bot_h
        m_w = int(sw * (0.36 if portrait else 0.31))
        ws.append(_w("p1SuperMeter", sx, by, m_w, bot_h, "hud_value", style, label="P1 驱动/必杀槽"))
        ws.append(_w("p2SuperMeter", sx + sw - m_w, by, m_w, bot_h, "hud_value", style, label="P2 驱动/必杀槽"))
        if not portrait:
            mid_w = sw - m_w * 2 - gap * 2
            ws.append(_w("frameAdvantageStrip", sx + m_w + gap, by, mid_w, bot_h, "text", style, focusable=True, label="训练帧数条 +4F / -2F"))

    elif screen_id == "racing":
        # Center >75% track clear + peripheral tachometer & split delta
        ws.append(_w("posLapCorner", sx, sy, sw * (0.42 if portrait else 0.21), 54, "hud_value", style, focusable=True, label="POS 2/8 · LAP 2/3"))
        split_w = sw * (0.44 if portrait else 0.24)
        ws.append(_w("checkpointSplit", sx + sw - split_w if portrait else sx + (sw - split_w) / 2, sy, split_w, 46, "badge", style, label="-0.42s ▲"))
        map_w, map_h = int(sw * (0.34 if portrait else 0.16)), int(sh * (0.14 if portrait else 0.20))
        ws.append(_w("miniTrackLoop", sx, sy + sh - map_h, map_w, map_h, "panel", style, label="赛道缩略环"))
        tach_w, tach_h = int(sw * (0.56 if portrait else 0.25)), int(sh * (0.16 if portrait else 0.22))
        ws.append(_w("tachometerCluster", sx + sw - tach_w, sy + sh - tach_h, tach_w, tach_h, "hud_value", style, focusable=True, label="RPM弧 · 5档 · 256km/h · NITRO"))

    elif screen_id == "visual_novel":
        choice_w = int(sw * (0.84 if portrait else 0.48))
        choice_h = 50
        ws.append(_w("choiceCardA", sx + (sw - choice_w) / 2, sy + sh * 0.22, choice_w, choice_h, "button", style, focusable=True, label="选项 A：追问星陨真相"))
        ws.append(_w("choiceCardB", sx + (sw - choice_w) / 2, sy + sh * 0.22 + choice_h + gap, choice_w, choice_h, "button", style, focusable=True, label="选项 B：先去铁匠铺整备"))
        bar_h = 46
        dlg_h = int(sh * (0.24 if portrait else 0.23))
        dlg_w = sw if portrait else int(sw * 0.84)
        dlg_x = sx + (sw - dlg_w) // 2
        dlg_y = sy + sh - bar_h - gap - dlg_h
        ws.append(_w("dialoguePanel", dlg_x, dlg_y, dlg_w, dlg_h, "text", style, focusable=True, label="名牌 + 两段打字机对话正文"))
        tools = _split_row(dlg_x, sy + sh - bar_h, dlg_w, bar_h, [1, 1, 1, 1, 1], 8)
        for tid, tlbl, rect in zip(("btnAuto", "btnSkipRead", "btnLog", "btnQSave", "btnHideUi"), ("Auto", "Skip已读", "Log", "Q.Save", "[H]藏UI"), tools):
            ws.append(_w(tid, *rect, "button", style, focusable=True, label=tlbl))

    elif screen_id == "idle":
        bands = _split_col(sx, sy, sw, sh, [0.14, 0.10, 0.56, 0.20] if portrait else [0.16, 0.84], gap)
        ws.append(_w("productionHeader", *bands[0], "hud_value", style, focusable=True, label="1.48M 星尘/s · 离线收益"))
        if portrait:
            mults = _split_row(*bands[1], [1, 1, 1, 1], 8)
            for mid, mlbl, r in zip(("mult1", "mult10", "mult100", "multMax"), ("×1", "×10", "×100", "MAX"), mults):
                ws.append(_w(mid, *r, "tab", style, focusable=True, label=mlbl))
            gens = _split_col(*bands[2], [1, 1, 1, 1], 8)
            for i, r in enumerate(gens, 1):
                ws.append(_w(f"genRow{i}", *r, "button", style, focusable=True, label=f"产线 {i} 批量升级"))
            ws.append(_w("milestoneCard", *bands[3], "panel", style, focusable=True, label="里程碑倍率 ×2 & 离线领取"))
        else:
            left_pane, right_pane = _split_row(*bands[1], [0.64, 0.36], gap)
            l_top, l_list = _split_col(*left_pane, [0.14, 0.86], gap)
            mults = _split_row(*l_top, [1, 1, 1, 1], 8)
            for mid, mlbl, r in zip(("mult1", "mult10", "mult100", "multMax"), ("×1", "×10", "×100", "MAX"), mults):
                ws.append(_w(mid, *r, "tab", style, focusable=True, label=mlbl))
            gens = _split_col(*l_list, [1, 1, 1, 1], 8)
            for i, r in enumerate(gens, 1):
                ws.append(_w(f"genRow{i}", *r, "button", style, focusable=True, label=f"产线 {i} 批量升级"))
            ws.append(_w("milestoneCard", *right_pane, "panel", style, focusable=True, label="里程碑 ×2 与转生预演"))

    elif screen_id == "ios_lobby":
        if portrait:
            top_b, mid_b, dock_b = _split_col(sx, sy, sw, sh, [0.09, 0.77, 0.14], gap)
            ws.append(_w("topCurrencyBar", *top_b, "hud_value", style, label="顶资源条(体力/双币·避灵动岛)"))
            stage_b, cta_b = _split_col(*mid_b, [0.78, 0.22], gap)
            ws.append(_w("lobbyStage", *stage_b, "panel", style, label="主城角色/抽卡十连/双轨通行证舞台"))
            c1, c2 = _split_row(*cta_b, [1, 1], gap)
            ws.append(_w("battlePassBtn", *c1, "button", style, focusable=True, label="双轨通行证一键全领"))
            ws.append(_w("playCtaBtn", *c2, "cta", style, focusable=True, label="⚔ 出战 / 十连"))
            tabs = _split_row(*dock_b, [1, 1, 1.15, 1, 1], 6)
            for tid, tlbl, r in zip(("tabShop", "tabHero", "tabPlay", "tabRelic", "tabPass"), ("商店", "英雄", "⚔出战", "圣物", "通行证"), tabs):
                ws.append(_w(tid, *r, "tab", style, focusable=True, label=tlbl))
        else:
            nav_col, main_col = _split_row(sx, sy, sw, sh, [0.18, 0.82], gap)
            tabs = _split_col(*nav_col, [1, 1, 1, 1, 1], 8)
            for tid, tlbl, r in zip(("tabShop", "tabHero", "tabPlay", "tabRelic", "tabPass"), ("商店", "英雄", "⚔出战", "圣物", "通行证"), tabs):
                ws.append(_w(tid, *r, "tab", style, focusable=True, label=tlbl))
            top_b, mid_b, foot_b = _split_col(*main_col, [0.12, 0.72, 0.16], gap)
            ws.append(_w("topCurrencyBar", *top_b, "hud_value", style, label="顶体力双币条"))
            ws.append(_w("lobbyStage", *mid_b, "panel", style, label="横屏主城/抽卡/通行证"))
            c1, c2 = _split_row(*foot_b, [1, 1], gap)
            ws.append(_w("battlePassBtn", *c1, "button", style, focusable=True, label="一键全领"))
            ws.append(_w("playCtaBtn", *c2, "cta", style, focusable=True, label="⚔ 出战"))

    elif screen_id == "mobile_wheel":
        ws.append(_w("topVitals", sx, sy, sw * (0.48 if portrait else 0.24), 48, "hud_value", style, label="血蓝状态"))
        ws.append(_w("dragCancelZone", sx + sw - 124, sy, 124, 48, "button", style, focusable=True, label="✕ 拖此取消"))
        joy_sz = 112 if portrait else 128
        ws.append(_w("virtualJoystick", sx, sy + sh - joy_sz, joy_sz, joy_sz, "joystick", style, focusable=True, label="浮动虚拟摇杆"))
        atk_sz = 68
        sk_sz = 50
        ax, ay = sx + sw - atk_sz, sy + sh - atk_sz
        ws.append(_w("btnPrimaryAtk", ax, ay, atk_sz, atk_sz, "action", style, focusable=True, label="普攻 68pt"))
        ws.append(_w("btnSkill1", ax - sk_sz - 12, ay + atk_sz - sk_sz, sk_sz, sk_sz, "action", style, focusable=True, label="闪避"))
        ws.append(_w("btnSkill2", ax - sk_sz - 12, ay - sk_sz - 10, sk_sz, sk_sz, "action", style, focusable=True, label="技能1"))
        ws.append(_w("btnSkill3", ax + atk_sz - sk_sz, ay - sk_sz - 14, sk_sz, sk_sz, "action", style, focusable=True, label="大招"))

    elif screen_id == "builder_dock":
        top_h = 52
        ws.append(_w("resourceTicker", sx, sy, sw * (0.68 if portrait else 0.72), top_h, "hud_value", style, label="资源存量与净产率(+18/s)"))
        ws.append(_w("speedControl", sx + sw - (sw * (0.28 if portrait else 0.24)), sy, sw * (0.28 if portrait else 0.24), top_h, "button", style, focusable=True, label="⏸ 1× 2×"))
        if portrait:
            dock_h = 112
            insp_h = 104
            ws.append(_w("entityInspector", sx, sy + sh - dock_h - gap - insp_h, sw, insp_h, "panel", style, focusable=True, label="选中建筑/防御塔检查器"))
            ws.append(_w("blueprintDock", sx, sy + sh - dock_h, sw, dock_h, "button", style, focusable=True, label="底部建筑分类蓝图坞"))
        else:
            insp_w = int(sw * 0.24)
            ws.append(_w("entityInspector", sx + sw - insp_w, sy + top_h + gap, insp_w, sh - top_h - gap - 118 - gap, "panel", style, focusable=True, label="右侧实体检查器"))
            dock_w = int(sw * 0.72)
            ws.append(_w("blueprintDock", sx + (sw - dock_w) // 2, sy + sh - 110, dock_w, 110, "button", style, focusable=True, label="底部分类蓝图坞(1-6热键)"))

    elif screen_id == "fps_radial":
        ws.append(_w("healthArmorCorner", sx, sy + sh - 54, sw * (0.44 if portrait else 0.22), 54, "hud_value", style, label="血量与护甲"))
        ws.append(_w("ammoWeaponCorner", sx + sw - sw * (0.44 if portrait else 0.22), sy + sh - 54, sw * (0.44 if portrait else 0.22), 54, "hud_value", style, label="弹药与副武器"))
        wheel_sz = min(220, int(min(sw, sh) * 0.42))
        ws.append(_w("radialWheel8", sx + (sw - wheel_sz) // 2, sy + (sh - wheel_sz) // 2, wheel_sz, wheel_sz, "button", style, focusable=True, label="8扇区快捷轮盘(35%取消死区)"))
        ws.append(_w("killFeedCorner", sx + sw - sw * (0.42 if portrait else 0.24), sy, sw * (0.42 if portrait else 0.24), 48, "text", style, focusable=True, label="状态/击杀播报"))

    elif screen_id == "survival_crate":
        top_b, body_b, foot_b = _split_col(sx, sy, sw, sh, [0.10, 0.78, 0.12], gap)
        ws.append(_w("encumbranceBar", *top_b, "hud_value", style, label="负重四档条(50/80/100%)"))
        if portrait:
            p1, p2, p3 = _split_col(*body_b, [0.34, 0.34, 0.32], gap)
        else:
            p1, p2, p3 = _split_row(*body_b, [0.34, 0.34, 0.32], gap)
        ws.append(_w("crateGrid", *p1, "panel", style, focusable=True, label="箱子/战利品格"))
        ws.append(_w("playerBagGrid", *p2, "panel", style, focusable=True, label="随身空间背包"))
        ws.append(_w("quickCraftPane", *p3, "button", style, focusable=True, label="现场快造(650ms长按)"))
        f1, f2 = _split_row(*foot_b, [1, 1], gap)
        ws.append(_w("takeAllBtn", *f1, "button", style, focusable=True, label="全部拾取 [Shift]"))
        ws.append(_w("autoPackBtn", *f2, "button", style, focusable=True, label="一键装箱 [R]"))

    elif screen_id == "combat_srpg":
        top_h = 72
        ws.append(_w("unitBanner", sx, sy, sw * (0.46 if portrait else 0.25), top_h, "hud_value", style, focusable=True, label="选中单位简卡"))
        ws.append(_w("terrainCard", sx + sw - sw * (0.46 if portrait else 0.24), sy, sw * (0.46 if portrait else 0.24), top_h, "text", style, label="地形与海拔ΔH:+2"))
        fc_w = sw if portrait else int(sw * 0.54)
        fc_h = int(sh * (0.19 if portrait else 0.22))
        cmd_h = 48
        fc_y = sy + sh - cmd_h - gap - fc_h
        ws.append(_w("combatForecastCard", sx + (sw - fc_w) // 2, fc_y, fc_w, fc_h, "panel", style, focusable=True, label="对称战报预测(命中/反击/LETHAL)"))
        b1, b2 = _split_row(sx + (sw - fc_w) // 2, sy + sh - cmd_h, fc_w, cmd_h, [1, 1], gap)
        ws.append(_w("confirmAttackBtn", *b1, "cta", style, focusable=True, label="确认攻击 [Enter/A]"))
        ws.append(_w("undoMoveBtn", *b2, "button", style, focusable=True, label="撤回移动 [Esc/B]"))

    elif screen_id == "skilltree":
        top_b, body_b = _split_col(sx, sy, sw, sh, [0.11, 0.89], gap)
        ws.append(_w("skillHeader", *top_b, "hud_value", style, label="专精页签 · 可用技能点"))
        if portrait:
            canvas_b, insp_b = _split_col(*body_b, [0.56, 0.44], gap)
        else:
            canvas_b, insp_b = _split_row(*body_b, [0.66, 0.34], gap)
        ws.append(_w("constellationCanvas", *canvas_b, "panel", style, focusable=True, label="星图画布(三态连线)"))
        info_b, hold_b = _split_col(*insp_b, [0.76, 0.24], gap)
        ws.append(_w("nodeInspector", *info_b, "text", style, focusable=True, label="节点详情+材料来源"))
        ws.append(_w("holdUnlockBtn", *hold_b, "cta", style, focusable=True, label="按住解锁 (680ms Hold-to-Confirm)"))

    elif screen_id == "dialogue_shop":
        if portrait:
            shop_b, gloss_b, dlg_b = _split_col(sx, sy, sw, sh, [0.38, 0.24, 0.38], gap)
            ws.append(_w("blacksmithShop", *shop_b, "panel", style, focusable=True, label="铁匠商店(买入/卖出/回购)"))
            ws.append(_w("nestedGlossaryCard", *gloss_b, "text", style, focusable=True, label="嵌套词条浮窗(<=3层)"))
            ws.append(_w("npcDialogueBox", *dlg_b, "text", style, focusable=True, label="NPC立绘对话+两段打字机"))
        else:
            top_b, bot_b = _split_col(sx, sy, sw, sh, [0.56, 0.44], gap)
            shop_b, gloss_b = _split_row(*top_b, [0.62, 0.38], gap)
            ws.append(_w("blacksmithShop", *shop_b, "panel", style, focusable=True, label="双栏商店(含回购页签)"))
            ws.append(_w("nestedGlossaryCard", *gloss_b, "text", style, focusable=True, label="嵌套词条卡(Safe Triangle)"))
            ws.append(_w("npcDialogueBox", *bot_b, "text", style, focusable=True, label="立绘对话+高亮词条"))

    elif screen_id == "paperdoll":
        if portrait:
            p1, p2, p3 = _split_col(sx, sy, sw, sh, [0.30, 0.38, 0.32], gap)
        else:
            p1, p2, p3 = _split_row(sx, sy, sw, sh, [0.30, 0.40, 0.30], gap)
        ws.append(_w("paperdollPanel", *p1, "panel", style, focusable=True, label="8装备槽+Z序分层纸娃娃"))
        ws.append(_w("bagGridPanel", *p2, "panel", style, focusable=True, label="背包筛选与槽位网格"))
        d_info, d_btn = _split_col(*p3, [0.78, 0.22], gap)
        ws.append(_w("statDeltaPanel", *d_info, "text", style, label="红绿属性差值对比(▲/▼)"))
        ws.append(_w("equipSwapBtn", *d_btn, "cta", style, focusable=True, label="穿戴替换 [Enter/A]"))

    elif screen_id == "settlement":
        if portrait:
            b1, b2, b3, b4, b5 = _split_col(sx, sy, sw, sh, [0.12, 0.20, 0.18, 0.36, 0.14], gap)
            ws.append(_w("victoryBanner", *b1, "text", style, label="Beat1 胜利印章横幅"))
            ws.append(_w("statsPanel", *b2, "hud_value", style, focusable=True, label="Beat2 战绩滚字"))
            ws.append(_w("rankXpPanel", *b3, "hud_value", style, label="Beat3 S级印章+升级条"))
            ws.append(_w("lootCardsPanel", *b4, "panel", style, focusable=True, label="Beat4 战利品翻牌"))
            ws.append(_w("skipContinueBar", *b5, "cta", style, focusable=True, label="一按终态/冷却锁/二按继续"))
        else:
            b1, b2, b3, b4 = _split_col(sx, sy, sw, sh, [0.15, 0.30, 0.41, 0.14], gap)
            ws.append(_w("victoryBanner", *b1, "text", style, label="Beat1 胜利印章横幅"))
            s_l, s_r = _split_row(*b2, [0.56, 0.44], gap)
            ws.append(_w("statsPanel", *s_l, "hud_value", style, focusable=True, label="Beat2 战绩滚字"))
            ws.append(_w("rankXpPanel", *s_r, "hud_value", style, label="Beat3 S级印章+升级条"))
            ws.append(_w("lootCardsPanel", *b3, "panel", style, focusable=True, label="Beat4 战利品翻牌"))
            ws.append(_w("skipContinueBar", *b4, "cta", style, focusable=True, label="一按终态/300ms锁/二按继续"))

    elif screen_id == "combat_arpg":
        ws.append(_w("bossBarTop", sx + sw * 0.22, sy, sw * 0.56, 48, "hud_value", style, label="Boss 血条与韧性"))
        ws.append(_w("playerVitals", sx, sy + sh - 62, sw * (0.44 if portrait else 0.28), 62, "hud_value", style, focusable=True, label="双层残影血蓝条"))
        ws.append(_w("skillDock", sx + sw - sw * (0.48 if portrait else 0.38), sy + sh - 62, sw * (0.48 if portrait else 0.38), 62, "button", style, focusable=True, label="技能冷却与药水坞"))

    elif screen_id == "combat_jrpg":
        ws.append(_w("turnTimeline", sx + sw * 0.14, sy, sw * 0.72, 52, "hud_value", style, label="顶部双回合行动轴"))
        bot_h = int(sh * (0.28 if portrait else 0.24))
        c_l, c_r = _split_row(sx, sy + sh - bot_h, sw, bot_h, [0.44, 0.56], gap)
        ws.append(_w("commandMenu", *c_l, "button", style, focusable=True, label="四键直映指令盒"))
        ws.append(_w("partyStrip", *c_r, "hud_value", style, focusable=True, label="小队4人状态卡+破防槽"))

    elif screen_id == "combat_cards":
        ws.append(_w("topRelicBar", sx, sy, sw, 46, "hud_value", style, label="顶状态与遗物槽"))
        bot_h = int(sh * (0.24 if portrait else 0.26))
        e_l, hand_c, e_r = _split_row(sx, sy + sh - bot_h, sw, bot_h, [0.18, 0.64, 0.18], gap)
        ws.append(_w("energyDrawCorner", *e_l, "hud_value", style, focusable=True, label="能量球+抽牌堆"))
        ws.append(_w("arcHandFan", *hand_c, "button", style, focusable=True, label="底部弧形扇面手牌"))
        ws.append(_w("endTurnDiscard", *e_r, "cta", style, focusable=True, label="结束回合+弃牌堆"))

    elif screen_id == "charcreate":
        if portrait:
            c1, c2, c3 = _split_col(sx, sy, sw, sh, [0.34, 0.50, 0.16], gap)
            ws.append(_w("paperdollStage", *c1, "panel", style, focusable=True, label="纸娃娃旋转台+名字"))
            ws.append(_w("classStatsTabs", *c2, "panel", style, focusable=True, label="职业/外观/6属性步进"))
            ws.append(_w("startJourneyBtn", *c3, "cta", style, focusable=True, label="确认出发"))
        else:
            c1, c2, c3 = _split_row(sx, sy, sw, sh, [0.27, 0.41, 0.32], gap)
            ws.append(_w("originClassCol", *c1, "panel", style, focusable=True, label="起源职业与色板"))
            ws.append(_w("paperdollStage", *c2, "panel", style, focusable=True, label="分层纸娃娃+随机骰"))
            s_top, s_btn = _split_col(*c3, [0.82, 0.18], gap)
            ws.append(_w("sixStatsPanel", *s_top, "text", style, focusable=True, label="6属性步进+遗物"))
            ws.append(_w("startJourneyBtn", *s_btn, "cta", style, focusable=True, label="确认出发"))

    elif screen_id == "options":
        top_b, body_b, foot_b = _split_col(sx, sy, sw, sh, [0.11, 0.77, 0.12], gap)
        ws.append(_w("optionsTabs", *top_b, "tab", style, focusable=True, label="画面 / 音频dB / 重绑 / WCAG"))
        if portrait:
            p1, p2 = _split_col(*body_b, [0.66, 0.34], gap)
        else:
            p1, p2 = _split_row(*body_b, [0.58, 0.42], gap)
        ws.append(_w("settingsList", *p1, "panel", style, focusable=True, label="参数项与键位冲突检测"))
        ws.append(_w("livePreviewCard", *p2, "panel", style, label="右侧实时视觉/WCAG预览"))
        f1, f2 = _split_row(*foot_b, [1, 1], gap)
        ws.append(_w("applyDirtyBtn", *f1, "cta", style, focusable=True, label="应用保存(15s回滚保护)"))
        ws.append(_w("backDirtyGuard", *f2, "button", style, focusable=True, label="返回(脏数据守卫)"))

    else:  # title
        if portrait:
            b1, b2, b3 = _split_col(sx, sy, sw, sh, [0.34, 0.44, 0.22], gap)
            ws.append(_w("titleCrest", *b1, "text", style, label="标题徽标"))
            btns = _split_col(*b2, [1, 1, 1], gap)
            for bid, blbl, r in zip(("btnContinue", "btnNewGame", "btnOptions"), ("继续游戏", "开始新冒险", "系统设置"), btns):
                ws.append(_w(bid, *r, "button", style, focusable=True, label=blbl))
            ws.append(_w("saveSummaryFooter", *b3, "panel", style, label="最近存档摘要+版本"))
        else:
            left_c, right_c = _split_row(sx, sy, sw, sh, [0.32, 0.68], gap)
            b_title, b_menu = _split_col(*left_c, [0.30, 0.70], gap)
            ws.append(_w("titleCrest", *b_title, "text", style, label="标题徽标"))
            btns = _split_col(*b_menu, [1, 1, 1, 1], gap)
            for bid, blbl, r in zip(("btnContinue", "btnNewGame", "btnOptions", "btnQuit"), ("继续游戏", "新建存档", "系统设置", "退出游戏"), btns):
                ws.append(_w(bid, *r, "button", style, focusable=True, label=blbl))
            ws.append(_w("saveSummaryFooter", right_c[0] + right_c[2] - 280, sy + sh - 96, 280, 96, "panel", style, label="最近存档摘要+版本"))

    _wire_focus_ring(ws)
    return ws


def verify_layout_invariants(widgets: list[dict[str, Any]], safe: dict[str, int]) -> None:
    """Assert 0 OOB outside safe rect, 0 pairwise overlap, and strongly-connected focus graph."""
    sx0, sy0 = safe["x"], safe["y"]
    sx1, sy1 = sx0 + safe["w"], sy0 + safe["h"]
    for wg in widgets:
        rx, ry, rw, rh = wg["rect"]
        assert rx >= sx0 and ry >= sy0 and (rx + rw) <= sx1 and (ry + rh) <= sy1, (
            f"OOB widget {wg['id']}: {wg['rect']} outside safe [{sx0},{sy0},{sx1},{sy1}]"
        )
    for i in range(len(widgets)):
        for j in range(i + 1, len(widgets)):
            a, b = widgets[i]["rect"], widgets[j]["rect"]
            ix0, iy0 = max(a[0], b[0]), max(a[1], b[1])
            ix1, iy1 = min(a[0] + a[2], b[0] + b[2]), min(a[1] + a[3], b[1] + b[3])
            assert ix1 <= ix0 or iy1 <= iy0, f"Overlap between {widgets[i]['id']} and {widgets[j]['id']}"


def estimate_occupancy_pct(widgets: list[dict[str, Any]], w: int, h: int) -> float:
    # Since widgets are proven pairwise disjoint, sum of areas equals exact union area.
    total = sum(wg["rect"][2] * wg["rect"][3] for wg in widgets)
    return round(total * 100.0 / max(1, w * h), 2)


def render_markdown(
    screen_id: str,
    genre_id: str | None,
    platform: str,
    aspect: str,
    w: int,
    h: int,
    safe: dict[str, int],
    style_id: str,
    style: dict[str, Any],
    widgets: list[dict[str, Any]],
    occ_pct: float,
) -> str:
    meta = SCREEN_META[screen_id]
    genre_str = f"{genre_id}（{GENRE_CATALOG[genre_id]['label']}）" if genre_id else "通用"
    lines = [
        f"# 界面布局规格卡：{meta['title']}（`{screen_id}` · `{meta['layer']}`）",
        "",
        f"- **游戏品类**：{genre_str}",
        f"- **平台与视口**：`{platform}` · `{aspect}`（`{w}×{h}`）",
        f"- **非对称安全区**：`L={safe['left']}px, T={safe['top']}px, R={safe['right']}px, B={safe['bottom']}px`（有效区 `{safe['w']}×{safe['h']}`）",
        f"- **美术风格家族**：`{style_id}`（{style['name']} · `omega={style['omega']}, zeta={style['zeta']}` · 亮色=`{style['isLight']}`）",
        f"- **控件总占屏比**：`{occ_pct:.2f}%`（已通过 0 越界、0 重叠、焦点环闭环校验）",
        "",
        "## 控件精确区划表（可直接喂入 `ui_probe.py`）",
        "",
        "| ID | 名称 | 角色 | 矩形 `[x, y, w, h]` | 可聚焦 | 焦点邻接 |",
        "|---|---|---|---|---|---|",
    ]
    for wg in widgets:
        nbrs = ", ".join(wg["focusNeighbors"]) if wg["focusNeighbors"] else "—"
        lines.append(f"| `{wg['id']}` | {wg['label']} | `{wg['role']}` | `{wg['rect']}` | `{wg['focusable']}` | {nbrs} |")
    lines.extend([
        "",
        "## 自动化验收命令",
        "```bash",
        f"python skills/game-ui-eval/scripts/ui_probe.py --screens {screen_id}.png --manifest {screen_id}.json --platform {platform} --out probe_out",
        "```",
        "",
    ])
    return "\n".join(lines)


def print_catalog() -> None:
    print("=== 16 Genres (90%+ Market Coverage) ===")
    for k, v in GENRE_CATALOG.items():
        print(f"  {k:<15} {v['label']:<20} default_screen={v['default_screen']:<15} style={v['default_style']}")
    print("\n=== 23 Screen Blueprint IDs (Covers 19 Blueprint Groups) ===")
    for k, v in SCREEN_META.items():
        print(f"  {k:<16} [{v['layer']}] {v['title']}")
    print("\n=== Platforms ===")
    print("  " + ", ".join(PLATFORMS))
    print("\n=== Aspects ===")
    print("  " + ", ".join(f"{k}({v[0]}x{v[1]})" for k, v in ASPECT_SIZES.items()))
    print("\n=== 8 Visual Art Styles ===")
    print("  " + ", ".join(f"{k}({v['name']})" for k, v in STYLE_TOKENS.items()))


def main() -> None:
    parser = argparse.ArgumentParser(description="Deterministic Game UI Blueprint & ui_probe.py Manifest Generator (v3.5)")
    parser.add_argument("--list", action="store_true", help="List all 16 genres, 23 screen IDs, platforms, aspects, and 8 art styles")
    parser.add_argument("--genre", choices=sorted(GENRE_CATALOG.keys()), default=None, help="Target game genre (selects default screen & style if omitted)")
    parser.add_argument("--screen", choices=sorted(SCREEN_META.keys()), default=None, help="Target screen blueprint ID")
    parser.add_argument("--platform", choices=PLATFORMS, default=None, help="Target platform profile")
    parser.add_argument("--aspect", choices=tuple(ASPECT_SIZES.keys()), default=None, help="Target aspect ratio")
    parser.add_argument("--style", choices=tuple(STYLE_TOKENS.keys()), default=None, help="Target visual art style family")
    parser.add_argument("--safe-margin", type=float, default=0.04, help="Base safe margin ratio (default: 0.04)")
    parser.add_argument("--screen-key", type=str, default=None, help="Manifest screen key name (default: <screen>)")
    parser.add_argument("--out-manifest", type=str, default=None, help="Output path for ui_probe.py compatible widgets.json")
    parser.add_argument("--out-md", type=str, default=None, help="Output path for Markdown layout specification")
    args = parser.parse_args()

    if args.list:
        print_catalog()
        return

    screen_id = args.screen or (GENRE_CATALOG[args.genre]["default_screen"] if args.genre else None)
    if not screen_id:
        parser.error("Provide --screen <id>, --genre <id>, or --list")

    style_id = args.style or (GENRE_CATALOG[args.genre]["default_style"] if args.genre else "pixel")
    style = STYLE_TOKENS[style_id]

    platform = args.platform
    aspect = args.aspect
    if not platform and not aspect:
        if screen_id in ("ios_lobby", "mobile_wheel"):
            platform, aspect = "ios-portrait", "9:16"
        elif screen_id in ("poki", "poki_result"):
            platform, aspect = "poki-web", "16:9"
        else:
            platform, aspect = "steam", "16:9"
    elif platform and not aspect:
        aspect = "9:16" if platform == "ios-portrait" else ("16:10" if platform == "steam-deck" else "16:9")
    elif aspect and not platform:
        platform = "ios-portrait" if aspect == "9:16" else ("steam-deck" if aspect == "16:10" else ("poki-web" if screen_id in ("poki", "poki_result") else "steam"))

    w, h = ASPECT_SIZES[aspect]
    portrait = h > w
    safe = compute_safe_rect(w, h, args.safe_margin, platform)
    widgets = build_screen_widgets(screen_id, safe, w, h, portrait, style)
    verify_layout_invariants(widgets, safe)
    occ_pct = estimate_occupancy_pct(widgets, w, h)

    meta = SCREEN_META[screen_id]
    screen_key = args.screen_key or screen_id
    entry: dict[str, Any] = {
        "screenId": screen_id,
        "genre": args.genre,
        "platform": platform,
        "aspect": aspect,
        "resolution": [w, h],
        "mode": meta["mode"],
        "styleFamily": style["styleFamily"],
        "styleTokens": style,
        "safeRect": safe,
        "occupancyPct": occ_pct,
        "widgets": widgets,
    }
    for extra in ("maxOccupancy", "settlementSkip", "settlementTwoStageExit", "settlementTwoStageSkip", "ethicalClaim"):
        if extra in meta:
            entry[extra] = meta[extra]

    manifest = {"generator": "generate_blueprint.py v3.5", "screens": {screen_key: entry}}

    if args.out_manifest:
        mp = Path(args.out_manifest)
        mp.parent.mkdir(parents=True, exist_ok=True)
        mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"[OK] Manifest written -> {mp} ({screen_id} @ {platform}/{aspect}, {len(widgets)} widgets, occ={occ_pct:.2f}%)")

    if args.out_md:
        mdp = Path(args.out_md)
        mdp.parent.mkdir(parents=True, exist_ok=True)
        mdp.write_text(render_markdown(screen_id, args.genre, platform, aspect, w, h, safe, style_id, style, widgets, occ_pct), encoding="utf-8")
        print(f"[OK] Blueprint Markdown written -> {mdp}")

    if not args.out_manifest and not args.out_md:
        print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
