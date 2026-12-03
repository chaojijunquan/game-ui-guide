#!/usr/bin/env python3
"""
ui_probe.py —— 全平台·多风格游戏 UI 品质与动态手感客观取证工具 v3.0（配合 game-ui-eval U1–U10）

100% 向后兼容 v1/v2 CLI 参数，新增 --platform auto|steam|steam-deck|ios-portrait|ios-landscape|poki-web：
  模式 A（多平台布局、非对称安全区、零重叠、探索/Poki HUD 占比、WCAG 对比度、焦点拓扑/陷阱、Deck 字高、iOS 热区、结算跳过与 Poki 伦理审计）：
    python ui_probe.py --screens shots/ --manifest widgets.json --platform auto --safe-margin 0.04 --out ui_probe_out
    python ui_probe.py --screens ios.png --manifest widgets.json --platform ios-portrait --out ui_probe_out
    python ui_probe.py --screens deck.png --manifest widgets.json --platform steam-deck --out ui_probe_out
    python ui_probe.py --screens poki.png --manifest widgets.json --platform poki-web --out ui_probe_out

  模式 B（60fps 交互录屏 / GIF 逐帧弹簧收敛、首帧响应与闪光频率取证）：
    python ui_probe.py rec.gif --fps 60 --out ui_probe_out
    python ui_probe.py rec.mp4 --around 1.8 --span 24 --roi 0,0,640,360

输出产物：
  - layout_report.md / audit_<name>.png ：多平台安全区、重叠、HUD 占比、对比度、焦点拓扑、结算跳过、伦理领取与 U1–U10 摘要
  - motion_timeline.csv / events.md / sheet_*.png ：逐帧运动能量、闪光频率、弹簧过冲候选与带帧号拼图
  - u1_u10_summary.json ：U1–U10 机器可读自动化证据摘要（AI 封顶 4.5）

依赖：numpy、Pillow（读 mp4/mov/webm 需额外安装 imageio imageio-ffmpeg）。
"""
from __future__ import annotations

import argparse
import csv
import json
import math
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageFont

PLATFORM_CHOICES = ("auto", "steam", "steam-deck", "ios-portrait", "ios-landscape", "poki-web")


def _load_font(size: int = 13) -> ImageFont.ImageFont:
    for name in ("msyh.ttc", "arial.ttf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except Exception:
            pass
    return ImageFont.load_default()


def relative_luminance(rgb: np.ndarray) -> np.ndarray:
    """Compute WCAG 2.x relative luminance for uint8 RGB array (..., 3)."""
    s = rgb.astype(np.float64) / 255.0
    lin = np.where(s <= 0.03928, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
    return 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]


def contrast_ratio(l1: float, l2: float) -> float:
    hi, lo = (l1, l2) if l1 >= l2 else (l2, l1)
    return (hi + 0.05) / (lo + 0.05)


def estimate_box_contrast(arr: np.ndarray, rect: tuple[int, int, int, int]) -> float:
    """Estimate foreground-vs-background WCAG contrast inside rect using luminance percentiles."""
    h, w = arr.shape[:2]
    x, y, rw, rh = rect
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(w, x + rw), min(h, y + rh)
    if x1 - x0 < 4 or y1 - y0 < 4:
        return 1.0
    patch = arr[y0:y1, x0:x1, :3]
    lum = relative_luminance(patch).ravel()
    lo = float(np.percentile(lum, 10))
    hi = float(np.percentile(lum, 96))
    return contrast_ratio(hi, lo)


def extract_rect(wg: dict[str, Any]) -> list[int]:
    """Support both wg['rect'] = [x, y, w, h] and flat {x, y, w, h} fields."""
    if "rect" in wg and isinstance(wg["rect"], (list, tuple)) and len(wg["rect"]) == 4:
        return [int(round(float(v))) for v in wg["rect"]]
    return [
        int(round(float(wg.get("x", 0)))),
        int(round(float(wg.get("y", 0)))),
        int(round(float(wg.get("w", 0)))),
        int(round(float(wg.get("h", 0)))),
    ]


def rect_intersection_area(a: list[int], b: list[int]) -> int:
    x0 = max(a[0], b[0])
    y0 = max(a[1], b[1])
    x1 = min(a[0] + a[2], b[0] + b[2])
    y1 = min(a[1] + a[3], b[1] + b[3])
    if x1 <= x0 or y1 <= y0:
        return 0
    return (x1 - x0) * (y1 - y0)


def compute_hud_occupancy_pct(widgets: list[dict[str, Any]], width: int, height: int) -> float:
    """Compute pixel-exact union area % of visible HUD widgets (avoids double-counting overlaps)."""
    if width <= 0 or height <= 0 or not widgets:
        return 0.0
    mask = np.zeros((height, width), dtype=bool)
    for wg in widgets:
        role = str(wg.get("role", "widget")).lower()
        if role in ("background", "backdrop", "world", "canvas", "modal") or wg.get("excludeFromOccupancy", False):
            continue
        rx, ry, rw, rh = extract_rect(wg)
        x0, y0 = max(0, rx), max(0, ry)
        x1, y1 = min(width, rx + rw), min(height, ry + rh)
        if x1 > x0 and y1 > y0:
            mask[y0:y1, x0:x1] = True
    return float(mask.mean() * 100.0)


def _normalize_neighbors(raw: Any, valid_ids: set[str], self_id: str) -> list[str]:
    out: list[str] = []
    if isinstance(raw, dict):
        vals = raw.values()
    elif isinstance(raw, (list, tuple)):
        vals = raw
    else:
        vals = []
    for n in vals:
        if n is None:
            continue
        sid = str(n)
        if sid in valid_ids and sid != self_id and sid not in out:
            out.append(sid)
    return out


def check_focus_graph(widgets: list[dict[str, Any]], initial_focus: str | None = None) -> dict[str, Any]:
    """
    Audit focus navigation graph:
      - unreachable: focusables not reachable from initial_focus (or first focusable)
      - dead_ends: focusables with 0 outgoing neighbors (when >1 focusables exist)
      - traps: reachable nodes that cannot navigate back to start (sink SCC / one-way trap)
    Supports focusNeighbors as list[str] or dict[dir, str].
    """
    focusables = [w for w in widgets if w.get("focusable")]
    if not focusables:
        return {"count": 0, "unreachable": [], "dead_ends": [], "traps": []}

    ids = {str(w["id"]) for w in focusables}
    adj: dict[str, list[str]] = {}
    rev_adj: dict[str, list[str]] = {wid: [] for wid in ids}
    dead_ends: list[str] = []

    for w in focusables:
        wid = str(w["id"])
        nbrs = _normalize_neighbors(w.get("focusNeighbors"), ids, wid)
        adj[wid] = nbrs
        for nxt in nbrs:
            rev_adj[nxt].append(wid)
        if len(focusables) > 1 and not nbrs:
            dead_ends.append(wid)

    start = str(initial_focus) if (initial_focus and str(initial_focus) in ids) else str(focusables[0]["id"])

    reachable = {start}
    queue = [start]
    while queue:
        cur = queue.pop(0)
        for nxt in adj.get(cur, []):
            if nxt not in reachable:
                reachable.add(nxt)
                queue.append(nxt)
    unreachable = sorted(ids - reachable)

    can_return = {start}
    rqueue = [start]
    while rqueue:
        cur = rqueue.pop(0)
        for prev in rev_adj.get(cur, []):
            if prev not in can_return:
                can_return.add(prev)
                rqueue.append(prev)

    dead_end_set = set(dead_ends)
    traps = sorted((reachable - can_return) - dead_end_set) if len(focusables) > 1 else []

    return {
        "count": len(focusables),
        "start": start,
        "unreachable": unreachable,
        "dead_ends": sorted(dead_ends),
        "traps": traps,
    }


def resolve_platform(cli_platform: str, entry: dict[str, Any], manifest: dict[str, Any], mode: str) -> str:
    if cli_platform != "auto":
        return cli_platform
    declared = str(entry.get("platform") or manifest.get("platform") or "").strip().lower()
    if declared in PLATFORM_CHOICES and declared != "auto":
        return declared
    if mode in ("poki_run", "poki_result", "poki"):
        return "poki-web"
    return "steam"


def compute_safe_insets(w: int, h: int, safe_margin: float, platform: str) -> tuple[int, int, int, int]:
    """Return (left_px, top_px, right_px, bottom_px) with asymmetric hardware cutout enforcement."""
    sx = int(round(w * safe_margin))
    sy = int(round(h * safe_margin))
    left_px, right_px, top_px, bottom_px = sx, sx, sy, sy
    if platform == "ios-portrait":
        top_px = max(sy, int(round(h * 0.045)))     # Dynamic Island >= 4.5%
        bottom_px = max(sy, int(round(h * 0.031)))  # Home Indicator >= 3.1%
    elif platform == "ios-landscape":
        left_px = max(sx, int(round(w * 0.045)))    # Side Dynamic Island >= 4.5%
        right_px = max(sx, int(round(w * 0.045)))
        bottom_px = max(sy, int(round(h * 0.031)))  # Bottom Home Indicator >= 3.1%
    return left_px, top_px, right_px, bottom_px


def _parse_max_occupancy_pct(entry: dict[str, Any], platform: str) -> float | None:
    if "maxOccupancy" in entry and entry["maxOccupancy"] is not None:
        val = float(entry["maxOccupancy"])
        return val * 100.0 if val <= 1.0 else val
    mode = str(entry.get("mode", "")).lower()
    if mode == "poki_run":
        return 10.0
    if mode in ("overworld", "exploration", "explore"):
        return 12.0
    return None


def _build_u1_u10_summary(layout_stats: dict[str, Any] | None, motion_stats: dict[str, Any] | None) -> dict[str, Any]:
    """Generate automated evidence status for U1-U10 (AI score cap strictly <= 4.5)."""
    l = layout_stats or {}
    m = motion_stats or {}

    def _entry(code: str, name: str, status: str, evidence: str) -> dict[str, str]:
        return {"id": code, "name": name, "autoStatus": status, "evidence": evidence}

    rows: list[dict[str, str]] = []

    # U1: Layout & HUD Occupancy (Overworld <=12% / Poki Run <10%)
    if layout_stats:
        if l["total_overlaps"] > 0 or l["occ_p0"] > 0:
            u1_st = "FAIL (P0)"
        elif l["occ_p1"] > 0:
            u1_st = "WARN (P1)"
        else:
            u1_st = "PASS"
        occ_note = f"最大受控 HUD 占比={l['max_budgeted_occ_pct']:.1f}%" if l["budgeted_occ_screens"] > 0 else "无 overworld/poki_run 样本"
        rows.append(_entry("U1", "布局结构与 HUD 占比", u1_st, f"重叠对={l['total_overlaps']} · {occ_note}"))
    else:
        rows.append(_entry("U1", "布局结构与 HUD 占比", "未测", "未运行 --screens 审计"))

    # U2: Hierarchy, Contrast & Steam Deck Legibility
    if layout_stats:
        if l["contrast_p0"] > 0:
            u2_st = "FAIL (P0)"
        elif l["contrast_p1"] > 0 or l["deck_tiny_warnings"] > 0:
            u2_st = "WARN (P1)"
        else:
            u2_st = "PASS"
        rows.append(_entry("U2", "信息层级、字号与对比度", u2_st, f"最低对比度={l['min_contrast']:.2f}:1 · Deck小控件告警={l['deck_tiny_warnings']}"))
    else:
        rows.append(_entry("U2", "信息层级、字号与对比度", "未测", "未运行 --screens 审计"))

    # U3: Multi-Style Coherence, Craft & 6 States
    styles = sorted(l.get("styles_seen", [])) if layout_stats else []
    style_note = f"风格家族={','.join(styles)} · " if styles else ""
    rows.append(_entry("U3", "风格自洽、表面工艺与六态", "待人工/多模态复核", f"{style_note}需放大 audit_*.png 核查几何/边框/六态"))

    # U4: Paperdoll & Stat-Delta Clarity
    if layout_stats and l["paperdoll_screens"] > 0:
        rows.append(_entry("U4", "纸娃娃与属性差值清晰度", "待人工/多模态复核", f"检测到 {l['paperdoll_screens']} 张纸娃娃/背包样本"))
    else:
        rows.append(_entry("U4", "纸娃娃与属性差值清晰度", "未测/待复核", "未标注 paperdoll 样本，需人工核查换装与差值"))

    # U5: Focus Topology & Memory
    if layout_stats:
        if l["focus_nodes_checked"] == 0:
            u5_st = "未测"
            u5_ev = "manifest 未声明 focusable 控件"
        elif l["focus_issues"] > 0:
            u5_st = "FAIL (P0)"
            u5_ev = f"焦点异常={l['focus_issues']}（不可达/死路/陷阱）"
        else:
            u5_st = "PASS (拓扑闭环)"
            u5_ev = f"已校验 {l['focus_nodes_checked']} 个可聚焦控件，零死路零陷阱"
        rows.append(_entry("U5", "焦点拓扑、记忆与设备字形", u5_st, u5_ev))
    else:
        rows.append(_entry("U5", "焦点拓扑、记忆与设备字形", "未测", "未运行 --screens 审计"))

    # U6: Spring & Cascade Motion
    if motion_stats:
        u6_st = "WARN (疑似硬跳变)" if m["step_snaps"] > m["smooth_settles"] and m["smooth_settles"] == 0 else "待拼图复核"
        rows.append(_entry("U6", "二阶弹簧与错峰级联", u6_st, f"平滑收束段={m['smooth_settles']} · 硬跳变段={m['step_snaps']}"))
    else:
        rows.append(_entry("U6", "二阶弹簧与错峰级联", "未测", "未提供 60fps 录屏/GIF"))

    # U7: Hit-Feel HUD Decoupling
    if motion_stats:
        rows.append(_entry("U7", "打击感联动与顿帧解耦", "待拼图复核", "结合 sheet_*.png 核对顿帧期间血条残影推进与文字稳定"))
    else:
        rows.append(_entry("U7", "打击感联动与顿帧解耦", "未测", "未提供 60fps 录屏/GIF"))

    # U8: Paced Settlement, Two-Stage Skip & Poki Ethical UX
    if layout_stats and (l["settlement_screens"] > 0 or l["poki_result_screens"] > 0):
        if l["settlement_skip_fail"] > 0 or l["poki_ethical_p0"] > 0:
            u8_st = "FAIL (P0)"
        elif l["settlement_twostage_warn"] > 0 or l["poki_ethical_p1"] > 0:
            u8_st = "WARN (P1)"
        else:
            u8_st = "PASS (跳过/伦理合规)"
        rows.append(_entry(
            "U8", "分拍结算、二段跳过与伦理循环", u8_st,
            f"结算={l['settlement_screens']}(缺跳={l['settlement_skip_fail']}) · Poki结算={l['poki_result_screens']}(伦理异常={l['poki_ethical_p0']+l['poki_ethical_p1']})"
        ))
    else:
        rows.append(_entry("U8", "分拍结算、二段跳过与伦理循环", "未测", "未提供 mode='settlement' 或 'poki_result' 样本"))

    # U9: Multi-Platform Viewport & Asymmetric Safe Area
    if layout_stats:
        if l["total_clipped"] > 0 or l["total_overlaps"] > 0:
            u9_st = "FAIL (P0)"
        elif l["total_safe_violations"] > 0:
            u9_st = "WARN (P1)"
        elif l["aspect_buckets"] < 2:
            u9_st = "PASS (单比例 · U9 封顶 3.0)"
        else:
            u9_st = "PASS"
        plats = ",".join(sorted(l.get("platforms_seen", []))) or "steam"
        rows.append(_entry(
            "U9", "多平台视口与非对称安全区", u9_st,
            f"平台={plats} · 纵横比档数={l['aspect_buckets']} · 越界={l['total_clipped']} · 安全区入侵={l['total_safe_violations']}"
        ))
    else:
        rows.append(_entry("U9", "多平台视口与非对称安全区", "未测", "未运行 --screens 审计"))

    # U10: Touch Targets, Accessibility & WCAG 2.3.1
    touch_warn = l.get("touch_target_warnings", 0) if layout_stats else 0
    if motion_stats:
        if m["max_flashes_1s"] > 3:
            u10_st = "FAIL (P0)"
        elif touch_warn > 0:
            u10_st = "WARN (P1 触控热区偏小)"
        else:
            u10_st = "PASS (闪光合规 · 待核开关)"
        rows.append(_entry("U10", "触控热区、克制护栏与无障碍", u10_st, f"1s 最大闪光={m['max_flashes_1s']} (红线 ≤3) · 小热区告警={touch_warn}"))
    elif layout_stats and touch_warn > 0:
        rows.append(_entry("U10", "触控热区、克制护栏与无障碍", "WARN (P1 触控热区偏小)", f"iOS 触控热区 <40px 告警={touch_warn} · 闪光需录屏核验"))
    else:
        rows.append(_entry("U10", "触控热区、克制护栏与无障碍", "待录屏/人工复核", "需 60fps 录屏核验 1s 闪光 ≤3 与减少动态开关"))

    return {
        "rubricVersion": "v3.0 (U1-U10 Multi-Platform)",
        "aiScoreCap": 4.5,
        "dimensions": rows,
    }


def _format_u1_u10_markdown(summary: dict[str, Any]) -> list[str]:
    lines = [
        "## U1–U10 自动化取证汇总（AI 代评上限 ≤ 4.5，5.0 须真人实机确认）",
        "",
        "| 编号 | 维度 | 自动判定 | 实测证据摘要 |",
        "|---|---|---|---|",
    ]
    for d in summary["dimensions"]:
        lines.append(f"| **{d['id']}** | {d['name']} | {d['autoStatus']} | {d['evidence']} |")
    lines.append("")
    return lines


def _aspect_bucket(w: int, h: int) -> str:
    ratio = w / max(h, 1)
    if ratio < 0.85:
        return "9:16_portrait"
    if ratio > 2.05:
        return "21:9_ultrawide"
    if 1.52 <= ratio <= 1.66:
        return "16:10_deck"
    return "16:9_landscape"


def audit_screens(
    screen_paths: list[Path],
    manifest_path: Path | None,
    safe_margin: float,
    out_dir: Path,
    cli_platform: str = "auto",
) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, Any] = {}
    if manifest_path and manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    font = _load_font(13)
    report_lines = [
        "# 多平台 UI 布局、占比、热区与可读性审计报告（v3.0）",
        "",
        f"- 基准安全区比例：`{safe_margin * 100:.1f}%`（iOS 自动叠加非对称顶 ≥ `4.5%` / 底 ≥ `3.1%` 硬件挖孔保护）",
        f"- 平台模式：`{cli_platform}` · 样本数量：`{len(screen_paths)}` 张",
        "",
        "| 画面 | 分辨率 | 平台 | 模式 | HUD占比 | 越界 | 重叠 | 安全区 | 最低对比度 | 焦点异常 | 专项告警 | 状态 |",
        "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    detail_sections: list[str] = []

    stats: dict[str, Any] = {
        "total_clipped": 0,
        "total_overlaps": 0,
        "total_safe_violations": 0,
        "contrast_p0": 0,
        "contrast_p1": 0,
        "min_contrast": 21.0,
        "focus_nodes_checked": 0,
        "focus_issues": 0,
        "budgeted_occ_screens": 0,
        "max_budgeted_occ_pct": 0.0,
        "occ_p0": 0,
        "occ_p1": 0,
        "settlement_screens": 0,
        "settlement_skip_fail": 0,
        "settlement_twostage_warn": 0,
        "poki_result_screens": 0,
        "poki_ethical_p0": 0,
        "poki_ethical_p1": 0,
        "touch_target_warnings": 0,
        "deck_tiny_warnings": 0,
        "paperdoll_screens": 0,
        "aspect_set": set(),
        "platforms_seen": set(),
        "styles_seen": set(),
    }

    for sp in screen_paths:
        im = Image.open(sp).convert("RGB")
        w, h = im.size
        stats["aspect_set"].add(_aspect_bucket(w, h))
        arr = np.asarray(im)
        draw = ImageDraw.Draw(im)

        entry: dict[str, Any] | None = None
        if isinstance(manifest, dict):
            screens_map = manifest.get("screens", manifest)
            if isinstance(screens_map, dict):
                entry = screens_map.get(sp.stem) or screens_map.get(sp.name)
                if entry is None and "widgets" in manifest:
                    entry = manifest
        entry = entry or {}
        mode = str(entry.get("mode", "default")).lower()
        platform = resolve_platform(cli_platform, entry, manifest, mode)
        stats["platforms_seen"].add(platform)
        if entry.get("styleFamily"):
            stats["styles_seen"].add(str(entry["styleFamily"]))
        widgets: list[dict[str, Any]] = entry.get("widgets", [])

        left_px, top_px, right_px, bottom_px = compute_safe_insets(w, h, safe_margin, platform)
        draw.rectangle([left_px, top_px, w - right_px - 1, h - bottom_px - 1], outline=(92, 225, 230), width=2)

        if mode in ("paperdoll", "inventory"):
            stats["paperdoll_screens"] += 1

        clipped: list[str] = []
        safe_violations: list[str] = []
        overlaps: list[str] = []
        contrast_results: list[tuple[str, float, float]] = []
        issues: list[str] = []
        special_notes: list[str] = []
        focus_bad_count = 0
        occ_pct: float | None = None
        occ_fail_p0 = False
        occ_fail_p1 = False
        special_p0 = False
        special_p1 = False

        if widgets:
            occ_pct = compute_hud_occupancy_pct(widgets, w, h)
            max_occ_pct = _parse_max_occupancy_pct(entry, platform)
            if max_occ_pct is not None:
                stats["budgeted_occ_screens"] += 1
                stats["max_budgeted_occ_pct"] = max(stats["max_budgeted_occ_pct"], occ_pct)
                p0_limit = 18.0 if mode == "poki_run" else max(20.0, max_occ_pct * 1.65)
                violated = (occ_pct >= max_occ_pct) if mode == "poki_run" else (occ_pct > max_occ_pct)
                if occ_pct > p0_limit:
                    occ_fail_p0 = True
                    stats["occ_p0"] += 1
                    issues.append(f"- [P0 HUD占比严重超标] `{mode}` 常驻 HUD 占用 `{occ_pct:.1f}%`（硬线 ≤ `{max_occ_pct:.1f}%`）")
                elif violated:
                    occ_fail_p1 = True
                    stats["occ_p1"] += 1
                    issues.append(f"- [P1 HUD占比超标] `{mode}` 常驻 HUD 占用 `{occ_pct:.1f}%` 超出预算 `{max_occ_pct:.1f}%`")

            for wg in widgets:
                wid = str(wg.get("id", "unknown"))
                rx, ry, rw, rh = extract_rect(wg)
                role = str(wg.get("role", "widget")).lower()
                min_cr = float(wg.get("minContrast", 4.5 if role in ("text", "button", "cta", "hud_value") else 3.0))

                is_clipped = rx < 0 or ry < 0 or (rx + rw) > w or (ry + rh) > h
                is_safe_bad = (
                    wg.get("critical", True)
                    and (rx < left_px or ry < top_px or (rx + rw) > (w - right_px) or (ry + rh) > (h - bottom_px))
                )
                cr = None
                if role in ("text", "button", "cta", "hud_value", "badge"):
                    if "fgHex" in wg and "bgHex" in wg:
                        fg = np.array([int(wg["fgHex"].lstrip("#")[i:i+2], 16) for i in (0, 2, 4)], dtype=np.uint8)
                        bg = np.array([int(wg["bgHex"].lstrip("#")[i:i+2], 16) for i in (0, 2, 4)], dtype=np.uint8)
                        cr = contrast_ratio(float(relative_luminance(fg)), float(relative_luminance(bg)))
                    else:
                        cr = estimate_box_contrast(arr, (rx, ry, rw, rh))
                    contrast_results.append((wid, cr, min_cr))

                color = (167, 240, 112)
                tag_parts = []
                if is_clipped:
                    clipped.append(wid)
                    color = (255, 85, 102)
                    tag_parts.append("CLIP")
                    issues.append(f"- [P0 越界] `{wid}` rect=`[{rx},{ry},{rw},{rh}]` 超出画布 `{w}x{h}`")
                elif is_safe_bad:
                    safe_violations.append(wid)
                    color = (255, 205, 117)
                    tag_parts.append("SAFE")
                    issues.append(
                        f"- [P1 安全区] `{wid}` rect=`[{rx},{ry},{rw},{rh}]` 入侵平台 `{platform}` "
                        f"安全区(L={left_px},T={top_px},R={right_px},B={bottom_px})"
                    )

                if cr is not None and cr < min_cr:
                    color = (255, 85, 102) if cr < 3.0 else (255, 160, 80)
                    tag_parts.append(f"CR={cr:.2f}")
                    sev = "P0 对比度" if cr < 3.0 else "P1 对比度"
                    issues.append(f"- [{sev}] `{wid}` 对比度 `{cr:.2f}:1` < 要求 `{min_cr:.1f}:1`")

                # iOS Touch Target minimum (<40px interactive box)
                is_interactive_touch = role in ("button", "tab", "cta", "action", "joystick") or bool(wg.get("touchTarget"))
                if platform in ("ios-portrait", "ios-landscape") and is_interactive_touch and min(rw, rh) < 40:
                    stats["touch_target_warnings"] += 1
                    special_p1 = True
                    color = (255, 160, 80)
                    tag_parts.append(f"TOUCH<{min(rw, rh)}")
                    special_notes.append(f"touch<{min(rw, rh)}")
                    issues.append(f"- [P1 iOS 触控热区偏小] `{wid}` 尺寸 `{rw}×{rh}px`（最小边 `< 40px`，建议 ≥ 44pt）")

                # Steam Deck tiny critical widget legibility warning (h < 18px)
                is_critical_deck = wg.get("critical", True) and (role in ("text", "button", "cta", "hud_value", "badge") or bool(wg.get("focusable")))
                if platform == "steam-deck" and is_critical_deck and rh < 18:
                    stats["deck_tiny_warnings"] += 1
                    special_p1 = True
                    color = (255, 160, 80)
                    tag_parts.append(f"DECK_H={rh}")
                    special_notes.append(f"deck_h={rh}")
                    issues.append(f"- [P1 Steam Deck 小控件告警] `{wid}` 高度 `{rh}px` < `18px`，7\" 掌机可读性风险")

                dx0 = max(0, min(w - 2, rx))
                dy0 = max(0, min(h - 2, ry))
                dx1 = max(dx0 + 1, min(w - 1, rx + rw))
                dy1 = max(dy0 + 1, min(h - 1, ry + rh))
                draw.rectangle([dx0, dy0, dx1, dy1], outline=color, width=2)
                if tag_parts:
                    label = f"{wid}:{' '.join(tag_parts)}"
                    box_w = len(label) * 7 + 6
                    tx = max(2, min(w - box_w - 2, dx0 + 2))
                    ty = max(2, min(h - 18, dy0 - 15 if dy0 > 18 else dy0 + 2))
                    draw.rectangle([tx - 1, ty - 1, min(w - 1, tx + box_w), min(h - 1, ty + 14)], fill=(14, 16, 28))
                    draw.text((tx + 1, ty), label, fill=color, font=font)

            check_list = [wg for wg in widgets if not wg.get("allowOverlap", False)]
            for i in range(len(check_list)):
                for j in range(i + 1, len(check_list)):
                    a, b = check_list[i], check_list[j]
                    area = rect_intersection_area(extract_rect(a), extract_rect(b))
                    if area > 16:
                        pair = f"{a['id']}∩{b['id']}({area}px²)"
                        overlaps.append(pair)
                        issues.append(f"- [P0 重叠] `{a['id']}` 与 `{b['id']}` 重叠 `{area}px²`")

            focus_info = check_focus_graph(widgets, entry.get("initialFocus"))
            stats["focus_nodes_checked"] += focus_info["count"]
            focus_bad_count = len(focus_info["unreachable"]) + len(focus_info["dead_ends"]) + len(focus_info["traps"])
            stats["focus_issues"] += focus_bad_count
            if focus_bad_count > 0:
                issues.append(
                    f"- [P0 焦点拓扑异常] unreachable={focus_info['unreachable']} "
                    f"dead_ends={focus_info['dead_ends']} traps={focus_info['traps']}"
                )
        else:
            gray = relative_luminance(arr)
            gx = np.abs(np.diff(gray, axis=1, prepend=gray[:, :1]))
            gy = np.abs(np.diff(gray, axis=0, prepend=gray[:1, :]))
            edge = (gx + gy) > 0.14
            border_mask = np.ones((h, w), dtype=bool)
            border_mask[top_px:h - bottom_px, left_px:w - right_px] = False
            intrusion = float(edge[border_mask].mean())
            if intrusion > 0.045:
                safe_violations.append(f"edge_energy={intrusion:.3f}")
                issues.append(f"- [P1 疑似安全区贴边] 边缘高梯度像素占比 `{intrusion*100:.1f}%`（阈值 4.5%）")
            min_cr_est = estimate_box_contrast(arr, (left_px, top_px, max(4, w - left_px - right_px), max(4, h - top_px - bottom_px)))
            contrast_results.append(("global_sample", min_cr_est, 4.5))

        # Settlement skip guardrail check
        if mode == "settlement":
            stats["settlement_screens"] += 1
            if entry.get("settlementSkip") is True:
                two_stage = entry.get("settlementTwoStageExit")
                if two_stage is None:
                    two_stage = entry.get("settlementTwoStageSkip")
                if two_stage is False:
                    special_p1 = True
                    stats["settlement_twostage_warn"] += 1
                    special_notes.append("无二段跳过")
                    issues.append("- [P1 结算防误退] 未启用二段防误退跳过（建议一按快进终态、冷却锁后二按退出）")
                else:
                    special_notes.append("skip=OK")
            else:
                special_p0 = True
                stats["settlement_skip_fail"] += 1
                special_notes.append("skip=FAIL")
                issues.append("- [P0 结算缺少跳过] `mode='settlement'` 未声明 `settlementSkip: true`（缺少一键快进至终态护栏）")

        # Poki ethical result check
        if mode == "poki_result":
            stats["poki_result_screens"] += 1
            cta_widgets = [wg for wg in widgets if str(wg.get("role", "")).lower() in ("button", "cta", "action")]
            cta_overlap = False
            for i in range(len(cta_widgets)):
                for j in range(i + 1, len(cta_widgets)):
                    if rect_intersection_area(extract_rect(cta_widgets[i]), extract_rect(cta_widgets[j])) > 0:
                        cta_overlap = True
            if entry.get("darkPatternFakeClose") is True or entry.get("ethicalClaim") is False or cta_overlap:
                special_p0 = True
                stats["poki_ethical_p0"] += 1
                special_notes.append("ethical=FAIL")
                issues.append("- [P0 Poki 伦理红线] `mode='poki_result'` 存在暗黑假关闭、按钮重叠或缺少诚实直接领取选项")
            elif entry.get("ethicalClaim") is not True and len(cta_widgets) < 2:
                special_p1 = True
                stats["poki_ethical_p1"] += 1
                special_notes.append("缺等权直接领取")
                issues.append("- [P1 Poki 伦理提示] `mode='poki_result'` 仅检测到不足 2 枚独立操作按钮且未声明 `ethicalClaim: true`")
            else:
                special_notes.append("ethical=OK")

        worst_cr = min((c[1] for c in contrast_results), default=21.0)
        worst_id = min(contrast_results, key=lambda c: c[1])[0] if contrast_results else "—"
        stats["min_contrast"] = min(stats["min_contrast"], worst_cr)
        stats["total_clipped"] += len(clipped)
        stats["total_overlaps"] += len(overlaps)
        stats["total_safe_violations"] += len(safe_violations)
        if any(c[1] < 3.0 for c in contrast_results):
            stats["contrast_p0"] += 1
        elif any(3.0 <= c[1] < c[2] for c in contrast_results):
            stats["contrast_p1"] += 1

        has_p0 = bool(
            clipped or overlaps or focus_bad_count > 0 or occ_fail_p0 or special_p0
            or any(c[1] < 3.0 for c in contrast_results)
        )
        has_p1 = bool(
            safe_violations or occ_fail_p1 or special_p1
            or any(3.0 <= c[1] < c[2] for c in contrast_results)
        )
        status = "FAIL (P0)" if has_p0 else ("WARN (P1)" if has_p1 else "PASS")

        audit_png = out_dir / f"audit_{sp.stem}.png"
        im.save(audit_png)

        occ_cell = f"`{occ_pct:.1f}%`" if occ_pct is not None else "—"
        spec_cell = ", ".join(special_notes[:2]) if special_notes else "—"
        report_lines.append(
            f"| `{sp.name}` | {w}×{h} | `{platform}` | `{mode}` | {occ_cell} | {len(clipped)} | {len(overlaps)} | "
            f"{len(safe_violations)} | `{worst_cr:.2f}:1` ({worst_id}) | {focus_bad_count} | {spec_cell} | **{status}** |"
        )
        detail_sections.append(f"## {sp.name}（{w}×{h} · `{platform}` · `{mode}` · {status}）\n")
        detail_sections.append(
            f"- 标注图：`{audit_png.name}` · 安全区(L={left_px}, T={top_px}, R={right_px}, B={bottom_px})"
            + (f" · HUD 并集占比：`{occ_pct:.1f}%`" if occ_pct is not None else "")
        )
        if issues:
            detail_sections.extend(issues)
        else:
            detail_sections.append("- 零越界、零重叠、平台安全区、占比、热区、焦点与对比度全绿通过。")
        detail_sections.append("")

    stats["aspect_buckets"] = len(stats.pop("aspect_set"))
    stats["platforms_seen"] = sorted(stats["platforms_seen"])
    stats["styles_seen"] = sorted(stats["styles_seen"])
    u_summary = _build_u1_u10_summary(stats, None)

    report_lines.append("")
    report_lines.extend(_format_u1_u10_markdown(u_summary))
    report_lines.extend(detail_sections)
    (out_dir / "layout_report.md").write_text("\n".join(report_lines) + "\n", encoding="utf-8")
    (out_dir / "u1_u10_summary.json").write_text(json.dumps(u_summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[OK] Layout audit written to {out_dir / 'layout_report.md'} ({len(screen_paths)} screen(s))")
    return stats


def load_video_frames(path: Path, fps_override: float | None, max_w: int = 640) -> tuple[list[np.ndarray], float]:
    suffix = path.suffix.lower()
    raw_frames: list[np.ndarray] = []
    fps = fps_override
    if suffix == ".gif":
        im = Image.open(path)
        durations = []
        idx = 0
        while True:
            try:
                im.seek(idx)
            except EOFError:
                break
            durations.append(im.info.get("duration", 16) or 16)
            raw_frames.append(np.asarray(im.convert("RGB")))
            idx += 1
        if fps is None:
            med = float(np.median(durations)) if durations else 16.67
            fps = 1000.0 / max(med, 1.0)
    else:
        import imageio.v3 as iio  # type: ignore
        meta = iio.immeta(path)
        if fps is None:
            fps = float(meta.get("fps", 60.0))
        for fr in iio.imiter(path):
            raw_frames.append(np.asarray(fr)[..., :3])

    out: list[np.ndarray] = []
    for fr in raw_frames:
        h, w = fr.shape[:2]
        if w > max_w:
            nh = max(1, int(round(h * max_w / w)))
            fr = np.asarray(Image.fromarray(fr).resize((max_w, nh), Image.NEAREST))
        out.append(fr)
    return out, float(fps or 60.0)


def make_contact_sheet(frames: list[np.ndarray], start: int, count: int, fps: float, out_path: Path, cols: int = 6) -> None:
    end = min(len(frames), start + count)
    subset = frames[start:end]
    if not subset:
        return
    fh, fw = subset[0].shape[:2]
    tw = min(220, fw)
    th = max(1, int(round(fh * tw / fw)))
    rows = math.ceil(len(subset) / cols)
    pad = 4
    header = 18
    sheet = Image.new("RGB", (cols * (tw + pad) + pad, rows * (th + header + pad) + pad), (14, 16, 28))
    draw = ImageDraw.Draw(sheet)
    font = _load_font(11)
    for k, fr in enumerate(subset):
        r, c = divmod(k, cols)
        x = pad + c * (tw + pad)
        y = pad + r * (th + header + pad)
        tile = Image.fromarray(fr).resize((tw, th), Image.NEAREST)
        sheet.paste(tile, (x, y + header))
        fidx = start + k
        draw.text((x + 2, y + 2), f"f{fidx:03d} ({fidx / fps:.2f}s)", fill=(243, 201, 105), font=font)
    sheet.save(out_path)


def probe_motion(
    video_path: Path,
    fps_override: float | None,
    roi_str: str | None,
    around: float | None,
    span: int,
    out_dir: Path,
    layout_stats: dict[str, Any] | None = None,
) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    frames, fps = load_video_frames(video_path, fps_override)
    if len(frames) < 2:
        raise SystemExit(f"Not enough frames in {video_path}")

    roi = None
    if roi_str:
        parts = [int(p.strip()) for p in roi_str.split(",")]
        if len(parts) == 4:
            roi = tuple(parts)

    def crop(fr: np.ndarray) -> np.ndarray:
        if not roi:
            return fr
        x, y, rw, rh = roi
        return fr[max(0, y):y + rh, max(0, x):x + rw]

    rows: list[dict[str, Any]] = []
    prev_g = relative_luminance(crop(frames[0]))
    active_runs: list[tuple[int, int, float]] = []
    run_start: int | None = None
    run_peak = 0.0
    flash_frames: list[int] = []

    for i, fr in enumerate(frames):
        g = relative_luminance(crop(fr))
        diff = np.abs(g - prev_g)
        motion = float(diff.mean())
        changed_ratio = float((diff > 0.06).mean())
        bright_jump = float(((g - prev_g) > 0.25).mean())
        if bright_jump > 0.015:
            flash_frames.append(i)
        rows.append({
            "frame": i,
            "time_s": round(i / fps, 4),
            "motion_energy": round(motion, 5),
            "changed_ratio": round(changed_ratio, 5),
            "bright_jump": round(bright_jump, 5),
        })
        if motion > 0.0025:
            if run_start is None:
                run_start = i
                run_peak = motion
            else:
                run_peak = max(run_peak, motion)
        elif run_start is not None:
            active_runs.append((run_start, i - 1, run_peak))
            run_start = None
            run_peak = 0.0
        prev_g = g

    if run_start is not None:
        active_runs.append((run_start, len(frames) - 1, run_peak))

    csv_path = out_dir / "motion_timeline.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=["frame", "time_s", "motion_energy", "changed_ratio", "bright_jump"])
        writer.writeheader()
        writer.writerows(rows)

    flash_events: list[int] = []
    for fidx in flash_frames:
        if not flash_events or fidx - flash_events[-1] >= 3:
            flash_events.append(fidx)
    max_flashes_1s = 0
    for fidx in flash_events:
        cnt = sum(1 for other in flash_events if fidx <= other < fidx + fps)
        max_flashes_1s = max(max_flashes_1s, cnt)

    md = [
        f"# UI 动态逐帧取证报告（`{video_path.name}`）",
        "",
        f"- 帧数：`{len(frames)}` · 帧率：`{fps:.1f} fps` · 时长：`{len(frames)/fps:.2f}s`",
        f"- 任意 1 秒内最大闪光峰值次数：**`{max_flashes_1s}`**（WCAG 2.3.1 红线 ≤ 3）",
        "",
        "## 检测到的动态段（候选分类）",
        "",
        "| 起始帧 | 结束帧 | 持续帧 (ms) | 峰值变化量 | 候选形态 |",
        "|---|---|---|---|---|",
    ]
    step_snaps = 0
    smooth_settles = 0
    for s, e, pk in active_runs:
        dur = e - s + 1
        ms = dur * 1000.0 / fps
        if dur <= 2:
            kind = "step-snap（疑似 1–2f 硬跳变/无缓动）"
            step_snaps += 1
        elif dur <= int(fps * 0.85):
            tail = rows[e]["motion_energy"]
            kind = "spring/smooth-settle（平滑收束）" if tail < pk * 0.45 else "linear/abrupt-stop（疑似生硬刹停）"
            if kind.startswith("spring"):
                smooth_settles += 1
        else:
            kind = "continuous-ambient（持续动态/疑似未收敛）"
        md.append(f"| f{s:03d} | f{e:03d} | {dur}f ({ms:.0f}ms) | {pk:.4f} | {kind} |")

    motion_stats = {
        "frames": len(frames),
        "fps": fps,
        "smooth_settles": smooth_settles,
        "step_snaps": step_snaps,
        "flash_events": len(flash_events),
        "max_flashes_1s": max_flashes_1s,
    }
    u_summary = _build_u1_u10_summary(layout_stats, motion_stats)

    md.append("")
    md.append(f"- 总结统计：平滑收敛段 `{smooth_settles}` · 硬跳变段 `{step_snaps}` · 闪光事件 `{len(flash_events)}`")
    if max_flashes_1s > 3:
        md.append("- **[P0 红线命中]** 1 秒内闪光超过 3 次，请立刻降低闪光频次或接入冷却预算！")
    md.append("")
    md.extend(_format_u1_u10_markdown(u_summary))

    (out_dir / "events.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    (out_dir / "u1_u10_summary.json").write_text(json.dumps(u_summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    if around is not None:
        center = int(round(around * fps))
        start = max(0, center - span // 2)
        make_contact_sheet(frames, start, span, fps, out_dir / f"sheet_around_{around:.2f}s.png")
    elif active_runs:
        first_s = max(0, active_runs[0][0] - 2)
        make_contact_sheet(frames, first_s, min(span, len(frames) - first_s), fps, out_dir / "sheet_event01.png")
    else:
        make_contact_sheet(frames, 0, min(span, len(frames)), fps, out_dir / "sheet_overview.png")

    print(f"[OK] Motion probe written to {out_dir / 'events.md'} ({len(frames)} frames, {len(active_runs)} runs)")
    return motion_stats


def main() -> None:
    parser = argparse.ArgumentParser(description="Game UI multi-platform, HUD occupancy, focus topology & 60fps motion probe (v3.0 U1-U10)")
    parser.add_argument("video", nargs="?", help="Optional 60fps recording (gif/mp4/webm/mov)")
    parser.add_argument("--screens", nargs="+", help="PNG screenshot file(s) or directory of screenshots")
    parser.add_argument("--manifest", help="Optional widgets.json manifest for exact overlap/occupancy/contrast/focus/settlement/platform checks")
    parser.add_argument("--platform", choices=PLATFORM_CHOICES, default="auto", help="Target platform profile (default: auto)")
    parser.add_argument("--safe-margin", type=float, default=0.04, help="Safe-area outer margin ratio (default 0.04)")
    parser.add_argument("--fps", type=float, default=None, help="Override FPS for GIF/video")
    parser.add_argument("--roi", type=str, default=None, help="Optional ROI x,y,w,h for motion analysis")
    parser.add_argument("--around", type=float, default=None, help="Generate contact sheet centered at time (s)")
    parser.add_argument("--span", type=int, default=24, help="Number of frames in contact sheet (default 24)")
    parser.add_argument("--out", type=str, default="ui_probe_out", help="Output directory")
    args = parser.parse_args()

    out_dir = Path(args.out)
    ran = False
    layout_stats: dict[str, Any] | None = None

    if args.screens:
        paths: list[Path] = []
        for item in args.screens:
            p = Path(item)
            if p.is_dir():
                paths.extend(sorted(p.glob("*.png")))
            elif p.exists():
                paths.append(p)
        if not paths:
            raise SystemExit("No PNG files found in --screens")
        layout_stats = audit_screens(
            paths,
            Path(args.manifest) if args.manifest else None,
            args.safe_margin,
            out_dir,
            cli_platform=args.platform,
        )
        ran = True

    if args.video:
        vp = Path(args.video)
        if not vp.exists():
            raise SystemExit(f"Video/GIF not found: {vp}")
        probe_motion(vp, args.fps, args.roi, args.around, args.span, out_dir, layout_stats=layout_stats)
        ran = True

    if not ran:
        parser.print_help()
        raise SystemExit(1)


if __name__ == "__main__":
    main()
