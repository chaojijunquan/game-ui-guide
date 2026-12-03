#!/usr/bin/env python3
"""
Record deterministic v3.0 UI scenes (source-notes/scenes.html) into sharp zero-dither GIFs,
and capture images/lab-screenshot.png from demo/pixel-ui-lab.html.

Usage:
    python source-notes/record_gifs.py                 # all 12 GIFs + lab screenshot
    python source-notes/record_gifs.py styles builder  # selected scene(s)
"""
from __future__ import annotations

import glob
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SCENES_HTML = ROOT / "source-notes" / "scenes.html"
LAB_HTML = ROOT / "demo" / "pixel-ui-lab.html"
OUT = ROOT / "images"

TARGETS = {
    "hero": "gif00-hero-showcase.gif",
    "compare": "gif01-dead-vs-alive-ui.gif",
    "flow": "gif02-title-options-charcreate.gif",
    "paperdoll": "gif03-paperdoll-equip-stat-delta.gif",
    "genres": "gif04-overworld-and-combat-genres.gif",
    "ghost": "gif05-ghost-bar-hitfeel.gif",
    "settlement": "gif06-settlement-paced-reveal.gif",
    "motion": "gif07-spring-cascade-cursor.gif",
    "responsive": "gif08-responsive-safe-area.gif",
    "styles": "gif09-six-art-styles-morph.gif",
    "platforms": "gif10-poki-and-ios-flows.gif",
    "builder": "gif11-steamdeck-builder-radial.gif",
    "skill_srpg": "gif12-skilltree-srpg-dialogue.gif",
    "special_genres": "gif13-fighting-racing-vn-idle.gif",
}


def find_ffmpeg() -> str:
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    try:
        import imageio_ffmpeg  # type: ignore
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:
        raise SystemExit("ffmpeg not found: install ffmpeg or `pip install imageio-ffmpeg`") from exc


def find_chromium() -> str | None:
    """Locate an installed Chromium / Chrome / Edge binary for Playwright."""
    local_app = Path(os.environ.get("LOCALAPPDATA", Path.home() / ".cache"))
    hits: list[str] = []
    hits += sorted(glob.glob(str(local_app / "ms-playwright" / "chromium-*" / "chrome-win*" / "chrome.exe")))
    hits += sorted(glob.glob(str(Path.home() / ".cache" / "ms-playwright" / "chromium-*" / "chrome-linux*" / "chrome")))
    if hits:
        return hits[-1]
    for candidate in (
        Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Google" / "Chrome" / "Application" / "chrome.exe",
        Path(os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")) / "Microsoft" / "Edge" / "Application" / "msedge.exe",
    ):
        if candidate.exists():
            return str(candidate)
    return None


def launch_browser(p):
    try:
        return p.chromium.launch()
    except Exception:
        exe = find_chromium()
        if not exe:
            raise
        return p.chromium.launch(executable_path=exe)


def encode_gif(ffmpeg: str, frames_dir: Path, fps: int, out: Path) -> None:
    graph = "split[a][b];[a]palettegen=max_colors=128:stats_mode=full:reserve_transparent=0[p];[b][p]paletteuse=dither=none"
    cmd = [
        ffmpeg, "-y", "-loglevel", "error",
        "-framerate", str(fps),
        "-i", str(frames_dir / "f%04d.png"),
        "-filter_complex", graph,
        "-loop", "0",
        str(out),
    ]
    subprocess.run(cmd, check=True)


def capture_lab_screenshot(browser) -> None:
    page = browser.new_page(viewport={"width": 1340, "height": 1100}, device_scale_factor=1)
    page.add_init_script("window.requestAnimationFrame = function() { return 1; };")
    page.goto(LAB_HTML.as_uri())
    page.wait_for_function("window.PIXEL_UI_LAB && window.PIXEL_UI_LAB.sceneOn")
    page.evaluate("""() => {
      const lab = window.PIXEL_UI_LAB;
      lab.setScreen('combat');
      lab.setCombatGenre('arpg');
      const stepAll = (n) => {
        for (let i = 0; i < n; i++) { lab.sceneOff.step(1/60); lab.sceneOn.step(1/60); }
      };
      stepAll(18);
      lab.sceneOff.triggerAttack('light');
      lab.sceneOn.triggerAttack('light');
      stepAll(18);
      lab.sceneOff.triggerAttack('heavy');
      lab.sceneOn.triggerAttack('heavy');
      stepAll(10);
      lab.sceneOn.triggerLoot(240, '重击破甲 · 星陨斩!', '+240 星币 · 6f 顿帧实时解耦');
      stepAll(6);
      lab.sceneOff.render(document.getElementById('cvOff').getContext('2d'));
      lab.sceneOn.render(document.getElementById('cvOn').getContext('2d'));
      const a = lab.sceneOn.arena;
      const hs1s = a.hitstopLog.reduce((s, h) => s + h.n, 0);
      document.getElementById('mHs').textContent = a.stats.lastHitstop ? `${a.stats.lastHitstop}f (${Math.round(a.stats.lastHitstop * 16.67)}ms)` : '战斗 · ARPG';
      document.getElementById('mTr').textContent = `${a.trauma.toFixed(2)} / ${hs1s}f`;
      document.getElementById('mFl').textContent = `${a.flashLog.length} / 3`;
      document.getElementById('mCb').textContent = `${lab.sceneOn.combo} HIT`;
    }""")
    page.wait_for_timeout(180)
    out = OUT / "lab-screenshot.png"
    page.screenshot(path=str(out), full_page=True)
    print(f"  [OK] {out.name}: {out.stat().st_size / 1024:.0f} KB")
    page.close()


def cleanup_stale_gifs() -> None:
    valid_names = set(TARGETS.values())
    for p in OUT.glob("gif*.gif"):
        if p.name not in valid_names:
            p.unlink()
            print(f"  [CLEAN] Removed stale GIF: {p.name}")


def record(names: list[str], with_lab: bool = True) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    if with_lab:
        cleanup_stale_gifs()
    ffmpeg = find_ffmpeg()
    with sync_playwright() as p:
        browser = launch_browser(p)
        page = browser.new_page(viewport={"width": 1200, "height": 960}, device_scale_factor=1)
        for name in names:
            page.goto(SCENES_HTML.as_uri() + f"?scene={name}&record=1")
            page.wait_for_function("window.SCENE && window.SCENE.ready")
            frames = int(page.evaluate("SCENE.frames"))
            fps = int(page.evaluate("SCENE.fps"))
            stage = page.locator("#stage")
            with tempfile.TemporaryDirectory() as tmp:
                tmpd = Path(tmp)
                for i in range(frames):
                    page.evaluate("SCENE.step()")
                    stage.screenshot(path=str(tmpd / f"f{i:04d}.png"))
                out = OUT / TARGETS[name]
                encode_gif(ffmpeg, tmpd, fps, out)
                if os.environ.get("KEEP_FRAMES"):
                    keep = ROOT / "source-notes" / "_frames" / name
                    keep.mkdir(parents=True, exist_ok=True)
                    for f in tmpd.glob("*.png"):
                        shutil.copy(f, keep / f.name)
            print(f"  [OK] {out.name}: {frames} frames @ {fps}fps, {out.stat().st_size / 1024:.0f} KB")
        page.close()
        if with_lab:
            capture_lab_screenshot(browser)
        browser.close()


if __name__ == "__main__":
    raw_args = sys.argv[1:]
    want_lab = len(raw_args) == 0 or "lab" in raw_args
    selected = [a for a in raw_args if a != "lab"] if raw_args else list(TARGETS)
    unknown = [n for n in selected if n not in TARGETS]
    if unknown:
        raise SystemExit(f"unknown scene(s): {unknown}; choose from {list(TARGETS)} or 'lab'")
    record(selected, with_lab=want_lab)
