#!/usr/bin/env python3
"""
verify_repo.py —— 仓库上线前自动化门禁自检：
  1. UTF-8 无 BOM 检查（全部 .ps1 / .sh / .md / .py / .js / .html / .gd / .cs）
  2. LF 换行检查（全部 .sh / .ps1）
  3. 三联 SKILL.md 行数 ≤ 60 行、frontmatter 完整、零跨目录 ../.. 引用
  4. code/ 与 skills/game-ui-add/examples/ 字节级同步检查
  5. Markdown 本地相对链接与图片/GIF/浅深双套 PNG 存在性检查
"""
from __future__ import annotations

import re
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TEXT_EXTS = {".ps1", ".sh", ".md", ".py", ".js", ".html", ".gd", ".cs"}
SKILLS = ("game-ui-brief", "game-ui-layout", "game-ui-add", "game-ui-eval")

errors: list[str] = []


def check_encoding() -> None:
    for p in ROOT.rglob("*"):
        if not p.is_file() or ".git" in p.parts:
            continue
        if p.suffix.lower() not in TEXT_EXTS:
            continue
        raw = p.read_bytes()
        if raw.startswith(b"\xef\xbb\xbf"):
            errors.append(f"[BOM] UTF-8 BOM detected: {p.relative_to(ROOT)}")
        if p.suffix.lower() in {".sh", ".ps1"} and b"\r\n" in raw:
            errors.append(f"[CRLF] Non-LF line endings in {p.relative_to(ROOT)}")


def check_skills() -> None:
    for name in SKILLS:
        sdir = ROOT / "skills" / name
        sfile = sdir / "SKILL.md"
        if not sfile.exists():
            errors.append(f"[SKILL] Missing {sfile}")
            continue
        text = sfile.read_text(encoding="utf-8")
        lines = text.splitlines()
        if len(lines) > 60:
            errors.append(f"[SKILL] {name}/SKILL.md exceeds 60 lines ({len(lines)})")
        if not text.startswith("---\n") or f"name: {name}" not in text[:400]:
            errors.append(f"[SKILL] Invalid frontmatter in {name}/SKILL.md")
        for f in sdir.rglob("*.md"):
            ftxt = f.read_text(encoding="utf-8")
            if "../../" in ftxt:
                errors.append(f"[SELF-CONTAINED] Cross-dir '../../' link in {f.relative_to(ROOT)}")


def check_code_sync() -> None:
    code_dir = ROOT / "code"
    ex_dir = ROOT / "skills" / "game-ui-add" / "examples"
    for f in code_dir.rglob("*"):
        if not f.is_file():
            continue
        rel = f.relative_to(code_dir)
        mirror = ex_dir / rel
        if not mirror.exists():
            errors.append(f"[SYNC] Missing example mirror: {mirror.relative_to(ROOT)}")
        elif f.read_bytes() != mirror.read_bytes():
            errors.append(f"[SYNC] Content drift between code/{rel} and examples/{rel}")


def check_markdown_links() -> None:
    link_re = re.compile(r'(?:!\[[^\]]*\]\(|\[[^\]]*\]\(|src="|srcset=")([^)"\s#]+)')
    for md in ROOT.rglob("*.md"):
        if ".git" in md.parts:
            continue
        txt = md.read_text(encoding="utf-8")
        for target in link_re.findall(txt):
            if target.startswith(("http://", "https://", "mailto:")):
                continue
            resolved = (md.parent / target).resolve()
            if not resolved.exists():
                errors.append(f"[LINK] Broken link '{target}' in {md.relative_to(ROOT)}")


def check_images() -> None:
    gifs = [
        "gif00-hero-showcase.gif",
        "gif01-dead-vs-alive-ui.gif",
        "gif02-title-options-charcreate.gif",
        "gif03-paperdoll-equip-stat-delta.gif",
        "gif04-overworld-and-combat-genres.gif",
        "gif05-ghost-bar-hitfeel.gif",
        "gif06-settlement-paced-reveal.gif",
        "gif07-spring-cascade-cursor.gif",
        "gif08-responsive-safe-area.gif",
        "gif09-six-art-styles-morph.gif",
        "gif10-poki-and-ios-flows.gif",
        "gif11-steamdeck-builder-radial.gif",
        "gif12-skilltree-srpg-dialogue.gif",
        "gif13-fighting-racing-vn-idle.gif",
        "lab-screenshot.png",
    ]
    for g in gifs:
        p = ROOT / "images" / g
        if not p.exists() or p.stat().st_size < 2048:
            errors.append(f"[IMG] Missing or tiny asset: images/{g}")
        else:
            with Image.open(p) as im:
                if im.size[0] < 100 or im.size[1] < 100:
                    errors.append(f"[IMG] Invalid dimensions {im.size} for images/{g}")

    for theme in ("light", "dark"):
        d = ROOT / "images" / "diagrams" / theme
        pngs = sorted(d.glob("fig*.png")) if d.exists() else []
        if len(pngs) != 24:
            errors.append(f"[DIAGRAM] Expected 24 PNGs in images/diagrams/{theme}, got {len(pngs)}")


def main() -> None:
    check_encoding()
    check_skills()
    check_code_sync()
    check_markdown_links()
    check_images()
    if errors:
        print("[FAIL] Repository gate failed:")
        for e in errors:
            print("  -", e)
        sys.exit(1)
    print("[PASS] All repository gates passed (0 BOM, pure LF scripts, 4 self-contained skills <=60 lines, byte-synced code, 0 broken links, 63 visual assets valid: 48 diagrams + 14 GIFs + 1 lab screenshot).")


if __name__ == "__main__":
    main()
