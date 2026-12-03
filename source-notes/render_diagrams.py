#!/usr/bin/env python3
"""
Render the 12 static SVG/Canvas figures (source-notes/diagrams.html) in light and dark themes.

    python source-notes/render_diagrams.py             # all 12 figures, both themes
    python source-notes/render_diagrams.py fig01 fig06 # selected figure(s)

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
    "fig01": "fig01-seven-pillars",
    "fig02": "fig02-dual-layer-pixel",
    "fig03": "fig03-nine-slice-anatomy",
    "fig04": "fig04-spring-curves",
    "fig05": "fig05-stagger-cascade",
    "fig06": "fig06-ghost-bar-timeline",
    "fig07": "fig07-button-six-states",
    "fig08": "fig08-focus-stack-cursor",
    "fig09": "fig09-hierarchy-contrast",
    "fig10": "fig10-responsive-safe-area",
    "fig11": "fig11-ui-director-arch",
    "fig12": "fig12-eval-radar",
}


def main(selected: list[str]) -> None:
    with sync_playwright() as p:
        browser = launch_browser(p)
        page = browser.new_page(viewport={"width": 1100, "height": 900}, device_scale_factor=2)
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
    sel = sys.argv[1:] or list(FIGS)
    bad = [f for f in sel if f not in FIGS]
    if bad:
        raise SystemExit(f"unknown figure(s): {bad}; choose from {list(FIGS)}")
    main(sel)
