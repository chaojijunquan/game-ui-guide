#!/usr/bin/env python3
"""
ui_probe.py —— 游戏 UI 品质与动态手感客观取证工具（配合 game-ui-eval）

支持两类取证模式（可单独或同时运行）：
  模式 A（多分辨率布局、安全区、重叠、WCAG 对比度与焦点连通审计）：
    python ui_probe.py --screens shots/ --manifest widgets.json --out ui_probe_out
    python ui_probe.py --screens shot_16x9.png shot_9x16.png --safe-margin 0.04

  模式 B（60fps 交互录屏 / GIF 逐帧动态、弹簧过冲、首帧响应与闪光频率取证）：
    python ui_probe.py rec.gif --fps 60 --out ui_probe_out
    python ui_probe.py rec.mp4 --around 1.8 --span 24 --roi 0,0,640,360

输出产物：
  - layout_report.md / audit_<name>.png ：越界、重叠、安全区入侵与对比度审计报告及标注图
  - motion_timeline.csv / events.md / sheet_*.png ：逐帧运动能量、闪光频率、弹簧过冲候选与带帧号拼图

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


def rect_intersection_area(a: list[int], b: list[int]) -> int:
    x0 = max(a[0], b[0])
    y0 = max(a[1], b[1])
    x1 = min(a[0] + a[2], b[0] + b[2])
    y1 = min(a[1] + a[3], b[1] + b[3])
    if x1 <= x0 or y1 <= y0:
        return 0
    return (x1 - x0) * (y1 - y0)


def check_focus_graph(widgets: list[dict[str, Any]]) -> dict[str, Any]:
    focusables = [w for w in widgets if w.get("focusable")]
    if not focusables:
        return {"count": 0, "unreachable": [], "dead_ends": []}
    ids = {w["id"] for w in focusables}
    adj: dict[str, list[str]] = {}
    dead_ends: list[str] = []
    for w in focusables:
        nbrs = [n for n in (w.get("focusNeighbors") or []) if n in ids]
        adj[w["id"]] = nbrs
        if len(focusables) > 1 and not nbrs:
            dead_ends.append(w["id"])
    start = focusables[0]["id"]
    visited = {start}
    queue = [start]
    while queue:
        cur = queue.pop(0)
        for nxt in adj.get(cur, []):
            if nxt not in visited:
                visited.add(nxt)
                queue.append(nxt)
    unreachable = sorted(ids - visited)
    return {"count": len(focusables), "unreachable": unreachable, "dead_ends": sorted(dead_ends)}


def audit_screens(screen_paths: list[Path], manifest_path: Path | None, safe_margin: float, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, Any] = {}
    if manifest_path and manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    font = _load_font(13)
    report_lines = [
        "# 多分辨率 UI 布局与可读性审计报告",
        "",
        f"- 安全区比例：`{safe_margin * 100:.1f}%`",
        f"- 样本数量：`{len(screen_paths)}` 张",
        "",
        "| 画面 | 分辨率 | 越界控件 | 重叠对 | 安全区入侵 | 最低文本对比度 | 焦点死路 | 状态 |",
        "|---|---|---|---|---|---|---|---|",
    ]
    detail_sections: list[str] = []

    for sp in screen_paths:
        im = Image.open(sp).convert("RGB")
        w, h = im.size
        arr = np.asarray(im)
        draw = ImageDraw.Draw(im)

        sx = int(round(w * safe_margin))
        sy = int(round(h * safe_margin))
        safe_box = [sx, sy, w - sx * 2, h - sy * 2]
        # Draw safe-area dashed-like cyan border
        draw.rectangle([sx, sy, w - sx - 1, h - sy - 1], outline=(92, 225, 230), width=2)

        # Match manifest entry by stem or filename or single default
        entry = None
        if isinstance(manifest, dict):
            screens_map = manifest.get("screens", manifest)
            if isinstance(screens_map, dict):
                entry = screens_map.get(sp.stem) or screens_map.get(sp.name)
                if entry is None and "widgets" in manifest:
                    entry = manifest
        widgets: list[dict[str, Any]] = (entry or {}).get("widgets", [])

        clipped: list[str] = []
        safe_violations: list[str] = []
        overlaps: list[str] = []
        contrast_results: list[tuple[str, float, float]] = []
        issues: list[str] = []

        if widgets:
            for wg in widgets:
                wid = str(wg.get("id", "unknown"))
                rx, ry, rw, rh = [int(round(v)) for v in wg["rect"]]
                role = str(wg.get("role", "widget"))
                min_cr = float(wg.get("minContrast", 4.5 if role in ("text", "button", "hud_value") else 3.0))

                is_clipped = rx < 0 or ry < 0 or (rx + rw) > w or (ry + rh) > h
                is_safe_bad = (
                    wg.get("critical", True)
                    and (rx < sx or ry < sy or (rx + rw) > (w - sx) or (ry + rh) > (h - sy))
                )
                cr = None
                if role in ("text", "button", "hud_value", "badge"):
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
                    issues.append(f"- [P1 安全区] `{wid}` rect=`[{rx},{ry},{rw},{rh}]` 入侵外安全区 `{sx}px/{sy}px`")

                if cr is not None and cr < min_cr:
                    color = (255, 85, 102) if cr < 3.0 else (255, 160, 80)
                    tag_parts.append(f"CR={cr:.2f}")
                    sev = "P0 对比度" if cr < 3.0 else "P1 对比度"
                    issues.append(f"- [{sev}] `{wid}` 对比度 `{cr:.2f}:1` < 要求 `{min_cr:.1f}:1`")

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

            # Pairwise overlap check among non-container sibling widgets
            check_list = [wg for wg in widgets if not wg.get("allowOverlap", False)]
            for i in range(len(check_list)):
                for j in range(i + 1, len(check_list)):
                    a, b = check_list[i], check_list[j]
                    area = rect_intersection_area([int(v) for v in a["rect"]], [int(v) for v in b["rect"]])
                    if area > 16:
                        pair = f"{a['id']}∩{b['id']}({area}px²)"
                        overlaps.append(pair)
                        issues.append(f"- [P0 重叠] `{a['id']}` 与 `{b['id']}` 重叠 `{area}px²`")

            focus_info = check_focus_graph(widgets)
            focus_bad = focus_info["unreachable"] + focus_info["dead_ends"]
            if focus_bad:
                issues.append(f"- [P0 焦点死路] unreachable={focus_info['unreachable']} dead_ends={focus_info['dead_ends']}")
        else:
            # Heuristic mode without manifest: border edge-energy intrusion + high-gradient contrast sample
            gray = relative_luminance(arr)
            gx = np.abs(np.diff(gray, axis=1, prepend=gray[:, :1]))
            gy = np.abs(np.diff(gray, axis=0, prepend=gray[:1, :]))
            edge = (gx + gy) > 0.14
            border_mask = np.ones((h, w), dtype=bool)
            border_mask[sy:h - sy, sx:w - sx] = False
            intrusion = float(edge[border_mask].mean())
            if intrusion > 0.045:
                safe_violations.append(f"edge_energy={intrusion:.3f}")
                issues.append(f"- [P1 疑似安全区贴边] 边缘高梯度像素占比 `{intrusion*100:.1f}%`（阈值 4.5%）")
            min_cr_est = estimate_box_contrast(arr, (sx, sy, w - 2 * sx, h - 2 * sy))
            contrast_results.append(("global_sample", min_cr_est, 4.5))
            focus_bad = []

        worst_cr = min((c[1] for c in contrast_results), default=21.0)
        worst_id = min(contrast_results, key=lambda c: c[1])[0] if contrast_results else "—"
        has_p0 = bool(clipped or overlaps or focus_bad or any(c[1] < 3.0 for c in contrast_results))
        has_p1 = bool(safe_violations or any(3.0 <= c[1] < c[2] for c in contrast_results))
        status = "FAIL (P0)" if has_p0 else ("WARN (P1)" if has_p1 else "PASS")

        audit_png = out_dir / f"audit_{sp.stem}.png"
        im.save(audit_png)

        report_lines.append(
            f"| `{sp.name}` | {w}×{h} | {len(clipped)} | {len(overlaps)} | {len(safe_violations)} | "
            f"`{worst_cr:.2f}:1` ({worst_id}) | {len(focus_bad)} | **{status}** |"
        )
        detail_sections.append(f"## {sp.name}（{w}×{h} · {status}）\n")
        detail_sections.append(f"- 标注图：`{audit_png.name}`")
        if issues:
            detail_sections.extend(issues)
        else:
            detail_sections.append("- 零越界、零重叠、安全区与对比度全绿通过。")
        detail_sections.append("")

    report_lines.append("")
    report_lines.extend(detail_sections)
    (out_dir / "layout_report.md").write_text("\n".join(report_lines) + "\n", encoding="utf-8")
    print(f"[OK] Layout audit written to {out_dir / 'layout_report.md'} ({len(screen_paths)} screen(s))")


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


def probe_motion(video_path: Path, fps_override: float | None, roi_str: str | None, around: float | None, span: int, out_dir: Path) -> None:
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

    # Write CSV
    csv_path = out_dir / "motion_timeline.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=["frame", "time_s", "motion_energy", "changed_ratio", "bright_jump"])
        writer.writeheader()
        writer.writerows(rows)

    # Sliding 1-second flash burst count (group adjacent flash frames >= 3 frames apart)
    flash_events: list[int] = []
    for fidx in flash_frames:
        if not flash_events or fidx - flash_events[-1] >= 3:
            flash_events.append(fidx)
    max_flashes_1s = 0
    for fidx in flash_events:
        cnt = sum(1 for other in flash_events if fidx <= other < fidx + fps)
        max_flashes_1s = max(max_flashes_1s, cnt)

    # Classify motion segments: step-snap (1-2 frames) vs smooth-settle (4-30 frames) vs drift (> 45 frames)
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
            # Check tail decay (smooth settle tapers down at end)
            tail = rows[e]["motion_energy"]
            kind = "spring/smooth-settle（平滑收束）" if tail < pk * 0.45 else "linear/abrupt-stop（疑似生硬刹停）"
            if kind.startswith("spring"):
                smooth_settles += 1
        else:
            kind = "continuous-ambient（持续动态/疑似未收敛）"
        md.append(f"| f{s:03d} | f{e:03d} | {dur}f ({ms:.0f}ms) | {pk:.4f} | {kind} |")

    md.append("")
    md.append(f"- 总结统计：平滑收敛段 `{smooth_settles}` · 硬跳变段 `{step_snaps}` · 闪光事件 `{len(flash_events)}`")
    if max_flashes_1s > 3:
        md.append("- **[P0 红线命中]** 1 秒内闪光超过 3 次，请立刻降低闪光频次或接入冷却预算！")

    (out_dir / "events.md").write_text("\n".join(md) + "\n", encoding="utf-8")

    # Contact sheets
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


def main() -> None:
    parser = argparse.ArgumentParser(description="Game UI multi-resolution & 60fps motion forensics probe")
    parser.add_argument("video", nargs="?", help="Optional 60fps recording (gif/mp4/webm/mov)")
    parser.add_argument("--screens", nargs="+", help="PNG screenshot file(s) or directory of screenshots")
    parser.add_argument("--manifest", help="Optional widgets.json manifest for exact overlap/contrast/focus checks")
    parser.add_argument("--safe-margin", type=float, default=0.04, help="Safe-area outer margin ratio (default 0.04)")
    parser.add_argument("--fps", type=float, default=None, help="Override FPS for GIF/video")
    parser.add_argument("--roi", type=str, default=None, help="Optional ROI x,y,w,h for motion analysis")
    parser.add_argument("--around", type=float, default=None, help="Generate contact sheet centered at time (s)")
    parser.add_argument("--span", type=int, default=24, help="Number of frames in contact sheet (default 24)")
    parser.add_argument("--out", type=str, default="ui_probe_out", help="Output directory")
    args = parser.parse_args()

    out_dir = Path(args.out)
    ran = False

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
        audit_screens(paths, Path(args.manifest) if args.manifest else None, args.safe_margin, out_dir)
        ran = True

    if args.video:
        vp = Path(args.video)
        if not vp.exists():
            raise SystemExit(f"Video/GIF not found: {vp}")
        probe_motion(vp, args.fps, args.roi, args.around, args.span, out_dir)
        ran = True

    if not ran:
        parser.print_help()
        raise SystemExit(1)


if __name__ == "__main__":
    main()
