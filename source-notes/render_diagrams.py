#!/usr/bin/env python3
"""
Render the 24 static SVG figures (source-notes/diagrams.html) in light and dark themes.

    python source-notes/render_diagrams.py             # all 24 figures, both themes (cleans stale fig*.png)
    python source-notes/render_diagrams.py fig19 fig24 # selected figure(s)

Output: images/diagrams/{light,dark}/figNN-*.png (2x device pixel ratio)
"""
from __future__ import annotations

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from record_gifs import launch_browser  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
HTML = ROOT / "source-notes" / "diagrams.html"
OUT = ROOT / "images" / "diagrams"

FIGS = {
    "fig01": "fig01-ui-architecture-overview",
    "fig02": "fig02-screen-router-stack",
    "fig03": "fig03-eye-flow-occupancy-budget",
    "fig04": "fig04-genre-hud-matrix",
    "fig05": "fig05-title-and-options-blueprint",
    "fig06": "fig06-character-creation-workbench",
    "fig07": "fig07-overworld-hud-anchors",
    "fig08": "fig08-combat-four-archetypes",
    "fig09": "fig09-inventory-three-paradigms",
    "fig10": "fig10-paperdoll-layered-stack",
    "fig11": "fig11-skilltree-dialogue-journal",
    "fig12": "fig12-settlement-paced-timeline",
    "fig13": "fig13-dual-layer-pixel-nine-slice",
    "fig14": "fig14-spring-and-stagger-cascade",
    "fig15": "fig15-ghost-bar-hitstop-decouple",
    "fig16": "fig16-input-topology-focus-memory",
    "fig17": "fig17-responsive-safe-area-reflow",
    "fig18": "fig18-eval-u1-u10-rubric",
    "fig19": "fig19-eight-art-style-tokens",
    "fig20": "fig20-steam-deck-ios-poki-ecosystems",
    "fig21": "fig21-poki-instant-play-loop",
    "fig22": "fig22-ios-mobile-lobby-and-thumb-wheel",
    "fig23": "fig23-builder-dock-and-radial-wheel",
    "fig24": "fig24-sixteen-genre-coverage-map",
}


def clean_stale_pngs() -> None:
    expected = {f"{stem}.png" for stem in FIGS.values()}
    for theme in ("light", "dark"):
        d = OUT / theme
        if not d.exists():
            continue
        for p in sorted(d.glob("fig*.png")):
            if p.name not in expected:
                p.unlink()
                print(f"  [CLEAN] removed stale {theme}/{p.name}")


def main(selected: list[str], clean: bool) -> None:
    if clean:
        clean_stale_pngs()
    with sync_playwright() as p:
        browser = launch_browser(p)
        page = browser.new_page(viewport={"width": 1100, "height": 960}, device_scale_factor=2)
        for theme in ("light", "dark"):
            (OUT / theme).mkdir(parents=True, exist_ok=True)
            for fig in selected:
                page.goto(HTML.as_uri() + f"?fig={fig}&theme={theme}")
                page.wait_for_function("window.FIG_READY === true")
                page.wait_for_timeout(80)
                out = OUT / theme / f"{FIGS[fig]}.png"
                page.locator("#fig").screenshot(path=str(out))
                print(f"  [OK] {theme}/{out.name}")
        browser.close()


if __name__ == "__main__":
    full_run = len(sys.argv) <= 1
    sel = sys.argv[1:] or list(FIGS)
    bad = [f for f in sel if f not in FIGS]
    if bad:
        raise SystemExit(f"unknown figure(s): {bad}; choose from {list(FIGS)}")
    main(sel, clean=full_run)
