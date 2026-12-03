# source-notes

重新生成本仓库全部动图（GIF）与浅/深双套示意图（PNG）的自动化脚本。全部素材由本仓库单一真源 `demo/engine/pixelui.js` 与 `diagrams.html` 在无头 Chromium 中确定性渲染，零外部商业游戏录屏。

| 脚本 | 输入 | 输出 |
|---|---|---|
| `record_gifs.py` | `scenes.html`（复用 `demo/engine/pixelui.js`）+ `demo/pixel-ui-lab.html` | `images/gif00 ~ gif05` + `images/lab-screenshot.png` |
| `render_diagrams.py` | `diagrams.html`（SVG + 像素网格双主题图） | `images/diagrams/{light,dark}/fig01 ~ fig12` |
| `verify_repo.py` | 全仓文件 | BOM / LF / 死链 / Skill 自包含与行数门禁 |

```bash
pip install playwright pillow numpy imageio-ffmpeg
python source-notes/record_gifs.py              # 全部 6 张 GIF + 实验室截图
python source-notes/record_gifs.py hero ghost   # 只重录指定场景
python source-notes/render_diagrams.py          # 全部 12 张 × 浅/深双套 PNG
python source-notes/verify_repo.py              # 仓库上线前门禁自检
```

- GIF 采用确定性逐帧驱动（`SCENE.step()`）并用 ffmpeg `palettegen` / `paletteuse=dither=none` 编码，像素边缘绝对锐利。
- 设置环境变量 `KEEP_FRAMES=1` 可将中间 PNG 帧保留在 `source-notes/_frames/` 便于核查。
