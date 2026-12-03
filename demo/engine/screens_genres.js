/*
 * screens_genres.js —— Specialized Genres & Progression Screens Plugin for game-ui-guide v3.5
 * Registers 2 multi-mode screens:
 *   - 'progression' : Tab 6  (养成星图 680ms 长按充能确认 · 立绘打字机对话嵌套词条 · 铁匠商店)
 *   - 'genres'      : Tab 12 (四大专项高频品类实机布局沙盒：格斗 · 竞速 · 视觉小说 · 放置增量)
 *
 * 严格遵循零重叠与强连通焦点图不变量：
 *   在 ON 模式下，跨全部 6 个子模式（progression×2 + genres×4）× 4 比例（16:9 / 16:10 / 21:9 / 9:16 非对称安全区）
 *   × 3 安全区档位（0% / 4% / 8%）× 8 套美术风格主题（含浅色暖纸 cozy 与暗黑哥特 obsidian / 二次元玻璃 anime），
 *   getLayoutBoxes(scene) 恒满足：0 两两重叠、0 安全区越界、0 NaN、焦点图强连通（0 死胡同 / 0 不可达 / 0 悬空引用）。
 */
(function (global) {
  'use strict';

  global.PixelUILib = global.PixelUILib || {};
  global.PixelUILib._screenDefs = global.PixelUILib._screenDefs || {};
  global.PixelUILib.registerScreen = global.PixelUILib.registerScreen || function (id, def) {
    global.PixelUILib._screenDefs[id] = def;
  };

  // ==================== 1. 通用工具与防御式引擎适配层 ====================
  const FONT_STACK = '"Noto Sans SC", "Microsoft YaHei", sans-serif';
  const MONO_STACK = '"JetBrains Mono", "Consolas", "Noto Sans SC", monospace';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(t) {
    const u = 1 - clamp(t, 0, 1);
    return 1 - u * u * u;
  }

  function formatInt(n) {
    return Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatBig(n) {
    const val = Number(n) || 0;
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (abs >= 1e12) return sign + (abs / 1e12).toFixed(2) + 'T';
    if (abs >= 1e9) return sign + (abs / 1e9).toFixed(2) + 'B';
    if (abs >= 1e6) return sign + (abs / 1e6).toFixed(2) + 'M';
    if (abs >= 1e3) return sign + (abs / 1e3).toFixed(1) + 'K';
    return sign + Math.round(abs).toString();
  }

  class FallbackSpring1D {
    constructor(initial = 0, omega = 24, zeta = 0.6) {
      this.value = initial;
      this.target = initial;
      this.vel = 0;
      this.omega = omega;
      this.zeta = zeta;
    }
    setImmediate(v) {
      this.value = v;
      this.target = v;
      this.vel = 0;
    }
    impulse(dv) {
      this.vel += dv;
    }
    step(dt, instant = false) {
      if (instant || !dt || dt <= 0) {
        this.setImmediate(this.target);
        return this.value;
      }
      const h = Math.min(dt, 0.05);
      const sub = h * 0.5;
      for (let i = 0; i < 2; i++) {
        const a = this.omega * this.omega * (this.target - this.value) - 2 * this.zeta * this.omega * this.vel;
        this.vel += a * sub;
        this.value += this.vel * sub;
      }
      if (Math.abs(this.target - this.value) < 1e-4 && Math.abs(this.vel) < 1e-3) {
        this.value = this.target;
        this.vel = 0;
      }
      return this.value;
    }
  }

  function makeSpring(initial, omega, zeta) {
    const Ctor = (global.PixelUILib && (global.PixelUILib.Spring1D || global.PixelUILib.Spring)) || FallbackSpring1D;
    return new Ctor(initial, omega, zeta);
  }

  function effectiveMotion(scene) {
    if (!scene || scene.deadMode) return false;
    if (typeof scene._effectiveMotion === 'function') return Boolean(scene._effectiveMotion());
    return !(scene.config && scene.config.reduceMotion);
  }

  function snapPx(scene, v) {
    if (scene && typeof scene._snap === 'function') return scene._snap(v);
    if (scene && scene.config && scene.config.pixelSnap) return Math.round(v / 2) * 2;
    return Math.round(v);
  }

  function getCanvasSize(scene) {
    if (scene && typeof scene.getCanvasSize === 'function') return scene.getCanvasSize();
    const aspect = (scene && scene.aspect) || '16:9';
    if (aspect === '16:10') return { w: 672, h: 420 };
    if (aspect === '21:9') return { w: 756, h: 324 };
    if (aspect === '9:16') return { w: 324, h: 576 };
    return { w: 672, h: 378 };
  }

  function getSafeRect(scene) {
    if (scene && typeof scene.getSafeRect === 'function') {
      const r = scene.getSafeRect();
      if (r && Number.isFinite(r.x) && Number.isFinite(r.y) && Number.isFinite(r.w) && Number.isFinite(r.h)) {
        return r;
      }
    }
    const sz = getCanvasSize(scene);
    const pct = (scene && scene.config && typeof scene.config.safeMarginPct === 'number') ? scene.config.safeMarginPct : 4.0;
    const dead = Boolean(scene && scene.deadMode);
    const sx = dead ? 0 : Math.round(sz.w * (pct / 100));
    const sy = dead ? 0 : Math.round(sz.h * (pct / 100));
    const portrait = (scene && scene.aspect === '9:16');
    const top = (!dead && portrait) ? Math.max(sy, 26) : sy;
    const bottom = (!dead && portrait) ? Math.max(sy, 18) : sy;
    return {
      x: sx,
      y: top,
      w: Math.max(1, sz.w - sx * 2),
      h: Math.max(1, sz.h - top - bottom),
      sm: Math.min(sx, top, bottom),
      sx,
      sy,
      top,
      bottom,
    };
  }

  function getThemeSafe(scene) {
    if (scene && typeof scene.getTheme === 'function') {
      const th = scene.getTheme();
      if (th) return th;
    }
    return {
      id: 'astral', name: '像素奇幻', styleFamily: 'pixel',
      outline: '#090b14', borderHi: '#fff0b8', borderMid: '#f3c969', borderLo: '#8c6229', jewel: '#66f0ff',
      panelBg: '#161b30', panelTile: '#1b223b', slotBg: '#101425', slotHi: '#273154',
      text: '#f5f7ff', muted: '#9fb4d6',
      hp: '#ff5d78', hpHi: '#ff9eb0', bossHp: '#ef476f', bossHpHi: '#ff8fab',
      ghost: '#ffd166', heal: '#7ef29d', mp: '#56d8f5', mpHi: '#b8f5ff',
      gold: '#ffd670', cursor: '#ffe27a', ribbonBg: '#251c42', ribbonEdge: '#f3c969',
      isLight: false, bgMode: 'astral',
    };
  }

  function themeAccents(th) {
    const isLight = Boolean(th.isLight);
    const fam = th.styleFamily || (th.id === 'obsidian' ? 'gothic' : (th.id === 'anime' ? 'anime' : 'pixel'));
    return {
      isLight,
      fam,
      text: isLight ? '#26180f' : (th.text || '#f5f7ff'),
      muted: isLight ? '#543a27' : (th.muted || '#a6bbd8'),
      up: isLight ? '#14532d' : '#7ef29d',
      down: isLight ? '#991b1b' : '#ff6b7a',
      gold: isLight ? '#7c2d12' : (th.gold || '#ffd670'),
      cyan: isLight ? '#0e4d64' : (th.jewel || '#66f0ff'),
      purple: isLight ? '#4c1d95' : '#c89bff',
      amber: isLight ? '#9a3412' : '#ffbe42',
      panelAlphaBg: isLight ? 'rgba(246,239,224,0.94)' : (fam === 'anime' ? 'rgba(18,22,38,0.88)' : 'rgba(16,20,38,0.92)'),
      chipBg: isLight ? 'rgba(58,38,24,0.12)' : 'rgba(10,14,28,0.82)',
      chipBorder: isLight ? 'rgba(58,38,24,0.38)' : 'rgba(255,255,255,0.22)',
      divider: isLight ? 'rgba(58,38,24,0.26)' : (fam === 'gothic' ? 'rgba(181,137,71,0.36)' : 'rgba(243,201,105,0.28)'),
      ctaFill: isLight
        ? '#14532d'
        : (fam === 'pop' ? '#e60026' : (fam === 'juicy' ? '#e66a17' : (fam === 'scifi' ? '#0e7490' : (fam === 'gothic' ? '#7f1d1d' : (fam === 'anime' ? '#2563eb' : '#1f7a3e'))))),
      ctaHi: isLight
        ? '#22863a'
        : (fam === 'pop' ? '#ff6b81' : (fam === 'juicy' ? '#ffb347' : (fam === 'scifi' ? '#3cf2ff' : (fam === 'gothic' ? '#d4a359' : (fam === 'anime' ? '#93c5fd' : '#7ef29d'))))),
      ctaText: '#ffffff',
      secFill: isLight
        ? '#7c2d12'
        : (fam === 'pop' ? '#ffe600' : (fam === 'juicy' ? '#38bdf8' : (fam === 'scifi' ? '#ffaa2b' : (fam === 'gothic' ? '#c99c54' : (th.gold || '#ffd670'))))),
      secText: isLight ? '#fffaf0' : '#0b0e18',
      ghostFill: isLight ? '#dfd0b2' : (th.slotHi || '#273154'),
      ghostText: isLight ? '#26180f' : (th.text || '#f5f7ff'),
    };
  }

  function playSfxSafe(scene, kind, tier) {
    if (!scene || scene.deadMode) return;
    if (typeof scene.playSfx === 'function') {
      scene.playSfx(kind, tier);
    } else if (typeof scene._emitAudio === 'function') {
      scene._emitAudio(kind, tier);
    }
  }

  function drawBackdropSafe(scene, ctx, mode) {
    if (scene && typeof scene.drawWorldBackdrop === 'function') {
      scene.drawWorldBackdrop(ctx, mode);
      return;
    }
    const sz = getCanvasSize(scene);
    const th = getThemeSafe(scene);
    ctx.fillStyle = th.isLight ? '#e8dec8' : '#101528';
    ctx.fillRect(0, 0, sz.w, sz.h);
  }

  function drawPanelSafe(scene, ctx, x, y, w, h, variant, scale) {
    const ix = Math.round(x), iy = Math.round(y), iw = Math.max(4, Math.round(w)), ih = Math.max(4, Math.round(h));
    if (scene && typeof scene.drawPanel === 'function') {
      scene.drawPanel(ctx, ix, iy, iw, ih, variant || 'normal', scale === undefined ? 1 : scale);
      return;
    }
    const th = getThemeSafe(scene);
    ctx.fillStyle = (scene && scene.deadMode) ? '#3c404d' : th.panelBg;
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = (scene && scene.deadMode) ? '#686e7d' : th.borderMid;
    ctx.lineWidth = 2;
    ctx.strokeRect(ix + 1, iy + 1, Math.max(1, iw - 2), Math.max(1, ih - 2));
  }

  function drawSlotSafe(scene, ctx, x, y, w, h, opts) {
    const ix = Math.round(x), iy = Math.round(y), iw = Math.max(4, Math.round(w)), ih = Math.max(4, Math.round(h));
    const o = opts || {};
    if (scene && typeof scene.drawSlot === 'function') {
      scene.drawSlot(ctx, ix, iy, iw, ih, o);
      return;
    }
    const th = getThemeSafe(scene);
    ctx.fillStyle = (scene && scene.deadMode) ? '#303440' : th.slotBg;
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = o.selected ? th.cursor : th.borderLo;
    ctx.lineWidth = o.selected ? 2 : 1;
    ctx.strokeRect(ix + 1, iy + 1, Math.max(1, iw - 2), Math.max(1, ih - 2));
  }

  function drawBarSafe(scene, ctx, x, y, w, h, ratio, ghostRatio, healRatio, fillHex, hiHex) {
    const ix = Math.round(x), iy = Math.round(y), iw = Math.max(8, Math.round(w)), ih = Math.max(4, Math.round(h));
    if (scene && typeof scene.drawBar === 'function') {
      scene.drawBar(ctx, ix, iy, iw, ih, ratio, ghostRatio || 0, healRatio || 0, fillHex, hiHex);
      return;
    }
    const th = getThemeSafe(scene);
    ctx.fillStyle = th.outline;
    ctx.fillRect(ix - 1, iy - 1, iw + 2, ih + 2);
    ctx.fillStyle = th.slotBg;
    ctx.fillRect(ix, iy, iw, ih);
    const fw = Math.round(iw * clamp(ratio || 0, 0, 1));
    ctx.fillStyle = fillHex || th.mp;
    ctx.fillRect(ix, iy, fw, ih);
    if (hiHex && fw > 2 && ih >= 5) {
      ctx.fillStyle = hiHex;
      ctx.fillRect(ix, iy + 1, fw, 2);
    }
  }

  function drawMirroredBar(scene, ctx, x, y, w, h, ratio, ghostRatio, fillHex, hiHex, drainRightToLeft) {
    // Supports mirrored fighting bars: drainRightToLeft=true means fill anchors to RIGHT edge (P1 drains toward center!)
    const th = getThemeSafe(scene);
    const ix = Math.round(x), iy = Math.round(y), iw = Math.max(8, Math.round(w)), ih = Math.max(5, Math.round(h));
    const r = clamp(ratio || 0, 0, 1);
    const gr = clamp(ghostRatio || 0, 0, 1);
    const dead = Boolean(scene && scene.deadMode);

    ctx.save();
    ctx.fillStyle = dead ? '#22252e' : th.outline;
    ctx.fillRect(ix - 1, iy - 1, iw + 2, ih + 2);
    ctx.fillStyle = dead ? '#323642' : th.slotBg;
    ctx.fillRect(ix, iy, iw, ih);

    if (!dead && gr > r) {
      const gw = Math.round(iw * gr);
      const gx = drainRightToLeft ? (ix + iw - gw) : ix;
      ctx.fillStyle = th.ghost || '#ffd166';
      ctx.fillRect(gx, iy, gw, ih);
    }
    const fw = Math.round(iw * r);
    const fx = drainRightToLeft ? (ix + iw - fw) : ix;
    ctx.fillStyle = dead ? '#8b92a1' : (fillHex || th.hp);
    ctx.fillRect(fx, iy, fw, ih);
    if (!dead && fw > 2 && ih >= 5) {
      ctx.fillStyle = hiHex || th.hpHi;
      ctx.fillRect(fx, iy + 1, fw, 2);
    }
    ctx.restore();
  }

  function drawGlideCursorSafe(scene, ctx, rect) {
    if (!rect || rect.w <= 0 || rect.h <= 0) return;
    if (scene && typeof scene.drawGlideCursor === 'function') {
      scene.drawGlideCursor(ctx, rect);
      return;
    }
    const th = getThemeSafe(scene);
    ctx.save();
    ctx.strokeStyle = (scene && scene.deadMode) ? '#ffffff' : th.cursor;
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(rect.x) + 1, Math.round(rect.y) + 1, Math.round(rect.w) - 2, Math.round(rect.h) - 2);
    ctx.restore();
  }

  function drawPaperdollSafe(scene, ctx, cx, cy, scaleInt, overrideProfile) {
    if (scene && typeof scene.drawPaperdoll === 'function') {
      scene.drawPaperdoll(ctx, Math.round(cx), Math.round(cy), Math.max(1, Math.round(scaleInt || 3)), overrideProfile || null);
      return;
    }
    const s = Math.max(2, Math.round(scaleInt || 3));
    const px = Math.round(cx), py = Math.round(cy);
    ctx.fillStyle = '#b13e53';
    ctx.fillRect(px - 5 * s, py - 3 * s, 10 * s, 12 * s);
    ctx.fillStyle = '#3b5dc9';
    ctx.fillRect(px - 4 * s, py - 4 * s, 8 * s, 9 * s);
    ctx.fillStyle = '#f2cfb6';
    ctx.fillRect(px - 3 * s, py - 9 * s, 6 * s, 5 * s);
  }

  function drawIconSafe(scene, ctx, iconId, x, y, size) {
    const ix = Math.round(x), iy = Math.round(y), s = Math.max(8, Math.round(size || 16));
    if (scene && typeof scene.drawIcon === 'function' && scene.icons && scene.icons[iconId]) {
      scene.drawIcon(ctx, iconId, ix, iy, s);
      return;
    }
    const th = getThemeSafe(scene);
    ctx.save();
    ctx.fillStyle = th.borderMid || '#f3c969';
    ctx.fillRect(ix + 2, iy + 2, Math.max(4, s - 4), Math.max(4, s - 4));
    ctx.fillStyle = th.jewel || '#66f0ff';
    ctx.fillRect(ix + Math.round(s * 0.3), iy + Math.round(s * 0.3), Math.max(2, Math.round(s * 0.4)), Math.max(2, Math.round(s * 0.4)));
    ctx.restore();
  }

  function clipText(ctx, text, maxW) {
    const str = String(text || '');
    if (maxW <= 8) return '';
    if (ctx.measureText(str).width <= maxW) return str;
    const chars = Array.from(str);
    let out = '';
    for (let i = 0; i < chars.length; i++) {
      const next = out + chars[i];
      if (ctx.measureText(next + '…').width > maxW) break;
      out = next;
    }
    return out + '…';
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    const chars = Array.from(String(text || ''));
    const lines = [];
    let cur = '';
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === '\n') {
        lines.push(cur);
        cur = '';
        if (lines.length >= maxLines) return lines;
        continue;
      }
      const next = cur + ch;
      if (ctx.measureText(next).width > maxW && cur.length > 0) {
        lines.push(cur);
        cur = ch;
        if (lines.length >= maxLines) {
          lines[lines.length - 1] = clipText(ctx, lines[lines.length - 1] + '…', maxW);
          return lines;
        }
      } else {
        cur = next;
      }
    }
    if (cur.length > 0 && lines.length < maxLines) lines.push(cur);
    return lines;
  }

  function drawPill(ctx, x, y, w, h, bg, border, radius) {
    const ix = Math.round(x), iy = Math.round(y), iw = Math.max(6, Math.round(w)), ih = Math.max(6, Math.round(h));
    const r = Math.min(radius === undefined ? 4 : radius, Math.floor(ih / 2), Math.floor(iw / 2));
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(ix, iy, iw, ih, r);
    } else {
      ctx.moveTo(ix + r, iy);
      ctx.lineTo(ix + iw - r, iy);
      ctx.quadraticCurveTo(ix + iw, iy, ix + iw, iy + r);
      ctx.lineTo(ix + iw, iy + ih - r);
      ctx.quadraticCurveTo(ix + iw, iy + ih, ix + iw - r, iy + ih);
      ctx.lineTo(ix + r, iy + ih);
      ctx.quadraticCurveTo(ix, iy + ih, ix, iy + ih - r);
      ctx.lineTo(ix, iy + r);
      ctx.quadraticCurveTo(ix, iy, ix + r, iy);
      ctx.closePath();
    }
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fill();
    }
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStyledButton(scene, ctx, x, y, w, h, opts) {
    const th = getThemeSafe(scene);
    const acc = themeAccents(th);
    const ix = Math.round(x), iy = Math.round(y), iw = Math.max(12, Math.round(w)), ih = Math.max(12, Math.round(h));
    const o = opts || {};
    const fill = o.fill || acc.ctaFill;
    const hi = o.hi || acc.ctaHi;
    const fam = acc.fam;

    ctx.save();
    if (scene && scene.deadMode) {
      ctx.fillStyle = '#484d5c';
      ctx.fillRect(ix, iy, iw, ih);
      ctx.strokeStyle = '#73798a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ix + 1, iy + 1, iw - 2, ih - 2);
      ctx.restore();
      return;
    }

    if (fam === 'juicy') {
      const rad = Math.min(10, Math.floor(ih * 0.42));
      drawPill(ctx, ix, iy, iw, ih, th.outline, null, rad);
      drawPill(ctx, ix + 1, iy + 1, iw - 2, Math.max(4, ih - 4), fill, null, Math.max(2, rad - 1));
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(ix + Math.max(6, rad), iy + 3, Math.max(8, iw - Math.max(12, rad * 2)), Math.max(2, Math.round(ih * 0.14)));
    } else if (fam === 'pop') {
      ctx.fillStyle = th.outline;
      ctx.fillRect(ix + 2, iy + 2, iw - 2, ih - 2);
      ctx.fillStyle = fill;
      ctx.fillRect(ix, iy, iw - 3, ih - 3);
      ctx.strokeStyle = th.outline;
      ctx.lineWidth = 2;
      ctx.strokeRect(ix + 1, iy + 1, iw - 5, ih - 5);
    } else if (fam === 'minimal' || fam === 'scifi') {
      const cut = Math.min(7, Math.floor(ih * 0.28));
      ctx.beginPath();
      ctx.moveTo(ix + cut, iy);
      ctx.lineTo(ix + iw, iy);
      ctx.lineTo(ix + iw, iy + ih - cut);
      ctx.lineTo(ix + iw - cut, iy + ih);
      ctx.lineTo(ix, iy + ih);
      ctx.lineTo(ix, iy + cut);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = hi;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (fam === 'anime') {
      drawPill(ctx, ix, iy, iw, ih, fill, hi, Math.min(8, Math.floor(ih * 0.36)));
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(ix + 6, iy + 2, Math.max(4, iw - 12), 1.5);
    } else {
      ctx.fillStyle = th.outline;
      ctx.fillRect(ix, iy, iw, ih);
      ctx.fillStyle = fill;
      ctx.fillRect(ix + 2, iy + 2, iw - 4, ih - 4);
      ctx.fillStyle = hi;
      ctx.fillRect(ix + 2, iy + 2, iw - 4, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(ix + 2, iy + ih - 4, iw - 4, 2);
    }
    ctx.restore();
  }

  function makeBox(id, x, y, w, h, meta) {
    const m = meta || {};
    return {
      id: String(id),
      x: Math.round(x),
      y: Math.round(y),
      w: Math.max(1, Math.round(w)),
      h: Math.max(1, Math.round(h)),
      role: m.role || 'panel',
      critical: m.critical !== undefined ? Boolean(m.critical) : true,
      focusable: Boolean(m.focusable),
      focusNeighbors: m.focusNeighbors || { up: null, down: null, left: null, right: null },
      zoneLabel: m.zoneLabel || id,
    };
  }

  function genreBucket(scene) {
    if (!scene._genresState) scene._genresState = {};
    return scene._genresState;
  }

  // ==================== 2. 像素立绘/角色/场景微绘制原语 ====================
  function drawBlacksmithPortrait(ctx, x, y, w, h, talking, realTime, th, dead) {
    const ix = Math.round(x), iy = Math.round(y), iw = Math.max(28, Math.round(w)), ih = Math.max(28, Math.round(h));
    ctx.save();
    ctx.fillStyle = dead ? '#2d313d' : (th.isLight ? '#5c3a21' : '#1b1420');
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = dead ? '#636978' : th.borderMid;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1);

    if (dead) {
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.rect(ix + 2, iy + 2, iw - 4, ih - 4);
    ctx.clip();

    // Warm forge glow behind blacksmith
    const glow = 0.55 + 0.25 * Math.sin(realTime * 5.2);
    ctx.fillStyle = `rgba(255, 138, 56, ${(0.22 * glow).toFixed(3)})`;
    ctx.fillRect(ix + 2, iy + Math.round(ih * 0.45), iw - 4, Math.round(ih * 0.55));

    const cx = ix + Math.round(iw * 0.5);
    const bob = Math.sin(realTime * (talking ? 12 : 3.2)) > 0.2 ? -1 : 0;
    const s = Math.max(2, Math.floor(Math.min(iw, ih) / 18));

    // Shoulders & leather apron
    ctx.fillStyle = '#4a2e1f';
    ctx.fillRect(cx - 6 * s, iy + ih - 6 * s + bob, 12 * s, 6 * s);
    ctx.fillStyle = '#8c5a36';
    ctx.fillRect(cx - 4 * s, iy + ih - 5 * s + bob, 8 * s, 5 * s);
    // Apron strap & metal clasp
    ctx.fillStyle = '#d4a359';
    ctx.fillRect(cx - 3 * s, iy + ih - 5 * s + bob, s, 2 * s);
    ctx.fillRect(cx + 2 * s, iy + ih - 5 * s + bob, s, 2 * s);

    // Head & brow
    const hy = iy + ih - 12 * s + bob;
    ctx.fillStyle = '#e8b48e';
    ctx.fillRect(cx - 3 * s, hy, 6 * s, 5 * s);
    // Forge bandana / forged steel headband
    ctx.fillStyle = '#992b37';
    ctx.fillRect(cx - 4 * s, hy - s, 8 * s, 2 * s);
    ctx.fillStyle = '#f3c969';
    ctx.fillRect(cx - s, hy - s, 2 * s, s);
    // Eyes
    ctx.fillStyle = '#18141a';
    ctx.fillRect(cx - 2 * s, hy + 2 * s, s, s);
    ctx.fillRect(cx + s, hy + 2 * s, s, s);
    // Thick beard (animates slightly when speaking)
    const jaw = talking && (Math.floor(realTime * 11) % 2 === 0) ? 1 : 0;
    ctx.fillStyle = '#5c3c2a';
    ctx.fillRect(cx - 4 * s, hy + 3 * s + jaw, 8 * s, 4 * s);
    ctx.fillStyle = '#7a523b';
    ctx.fillRect(cx - 2 * s, hy + 4 * s + jaw, 4 * s, 3 * s);
    if (talking && jaw) {
      ctx.fillStyle = '#261414';
      ctx.fillRect(cx - s, hy + 3 * s + jaw, 2 * s, s);
    }

    // Floating forge embers
    for (let i = 0; i < 4; i++) {
      const ex = ix + 6 + ((i * 19 + Math.floor(realTime * 14)) % Math.max(8, iw - 12));
      const ey = iy + ih - 4 - (((Math.floor(realTime * 24) + i * 17) % Math.max(10, ih - 8)));
      ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#ff7a45';
      ctx.fillRect(ex, ey, 2, 2);
    }
    ctx.restore();
  }

  function drawVNBust(ctx, cx, baseY, scale, variant, lit, realTime, motion) {
    // variant: 'saint' (星辉圣女·艾琳) or 'knight' (骑士团长·雷恩)
    const s = Math.max(2, Math.round(scale));
    const bob = motion ? Math.sin(realTime * (lit ? 3.2 : 1.8) + (variant === 'saint' ? 0 : 1.5)) * (lit ? 2.2 : 1.0) : 0;
    const bx = Math.round(cx);
    const by = Math.round(baseY + bob);

    ctx.save();
    if (!lit) {
      ctx.globalAlpha = 0.56;
    }

    const r = (dx, dy, dw, dh, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(bx + dx * s, by + dy * s, dw * s, dh * s);
    };

    if (variant === 'saint') {
      // Astral Halo behind head
      if (lit) {
        ctx.strokeStyle = 'rgba(255, 224, 128, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by - 17 * s, 8.5 * s, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Flowing silver-blue long hair (back)
      r(-7, -21, 14, 18, '#90b4e8');
      r(-8, -16, 16, 13, '#6f95cf');
      // Robe & cloak
      r(-8, -8, 16, 14, '#243466');
      r(-6, -8, 12, 14, '#eef4ff');
      r(-2, -8, 4, 14, '#3b5dc9');
      r(-5, -7, 10, 2, '#f3c969'); // golden mantle trim
      r(-1, -5, 2, 2, '#66f0ff');  // astral brooch
      // Neck & face
      r(-2, -10, 4, 2, '#f7d5bf');
      r(-4, -19, 8, 9, '#fce2cf');
      // Hair bangs & side locks
      r(-5, -22, 10, 4, '#d8e8ff');
      r(-6, -19, 2, 11, '#c4dcff');
      r(4, -19, 2, 11, '#c4dcff');
      // Starlight tiara
      r(-4, -22, 8, 1, '#ffd670');
      r(-1, -24, 2, 2, '#66f0ff');
      // Expressive eyes
      const blink = motion && (Math.sin(realTime * 0.9) > 0.97);
      r(-3, -15, 2, blink ? 1 : 2, '#2a4a8f');
      r(1, -15, 2, blink ? 1 : 2, '#2a4a8f');
      if (!blink) {
        r(-3, -15, 1, 1, '#ffffff');
        r(1, -15, 1, 1, '#ffffff');
      }
      // Gentle smile
      r(-1, -12, 2, 1, '#d6827a');
    } else {
      // Knight Commander Leon
      // Crimson mantle
      r(-9, -9, 18, 15, '#7a1f31');
      r(-8, -8, 16, 14, '#b13e53');
      // Steel pauldrons & breastplate
      r(-10, -8, 5, 5, '#6c7e99');
      r(5, -8, 5, 5, '#6c7e99');
      r(-9, -8, 4, 2, '#b6c9e0');
      r(5, -8, 4, 2, '#b6c9e0');
      r(-5, -8, 10, 14, '#364156');
      r(-4, -7, 8, 3, '#d4a359');
      // Head & dark-gold hair
      r(-2, -10, 4, 2, '#e6b898');
      r(-4, -19, 8, 9, '#f0c7a8');
      r(-5, -22, 10, 4, '#3b2c3d');
      r(-5, -19, 2, 6, '#2b202e');
      r(3, -19, 2, 5, '#2b202e');
      // Determined brows & eyes
      r(-3, -16, 2, 1, '#2b202e');
      r(1, -16, 2, 1, '#2b202e');
      r(-3, -15, 2, 2, '#402626');
      r(1, -15, 2, 2, '#402626');
      r(-1, -12, 3, 1, '#b87662');
    }

    if (!lit) {
      // Cool dim veil on listener bust
      ctx.fillStyle = 'rgba(10, 14, 28, 0.32)';
      ctx.fillRect(bx - 10 * s, by - 24 * s, 20 * s, 30 * s);
    }
    ctx.restore();
  }

  // ============================================================================
  // SCREEN 1: 'progression' —— 养成星图 · 680ms 长按充能 · 立绘对话嵌套词条 · 铁匠商店
  // ============================================================================
  const SKILL_NODES = [
    { id: 'n0', name: '星辉觉醒', short: '觉醒', icon: 'star', rx: 0.16, ry: 0.50, req: [], cost: 0, stat: '全属性 +6% · 灵力回复 +10%', source: '初始核心天赋（免费习得）' },
    { id: 'n1', name: '陨铁重斩', short: '重斩', icon: 'sword', rx: 0.36, ry: 0.25, req: [0], cost: 120, stat: '重击伤害 +24% · 命中顿帧 +2f', source: '前置：星辉觉醒' },
    { id: 'n2', name: '铁壁格挡', short: '格挡', icon: 'shield', rx: 0.36, ry: 0.75, req: [0], cost: 120, stat: '格挡减伤 +18% · 弹反窗 +40ms', source: '前置：星辉觉醒' },
    { id: 'n3', name: '星陨淬火', short: '淬火', icon: 'lightning', rx: 0.60, ry: 0.24, req: [1], cost: 280, stat: '破甲 +35% · 重击附带 2 层灼烧', source: '掉落：钟楼巨兽' },
    { id: 'n4', name: '迅捷残影', short: '残影', icon: 'feather', rx: 0.60, ry: 0.76, req: [2], cost: 260, stat: '闪避无敌帧 +60ms · 冷却 -14%', source: '掉落：回廊影卫' },
    { id: 'n5', name: '月华共鸣', short: '共鸣', icon: 'gem', rx: 0.76, ry: 0.44, req: [3], cost: 420, stat: '暴击伤害 +42% · 触发星爆环', source: '掉落：星渊祭司' },
    { id: 'n6', name: '天穹终焉', short: '终焉', icon: 'crown', rx: 0.87, ry: 0.66, req: [3, 4], cost: 680, stat: '终结技伤害 +65% · 处决回满气槽', source: '掉落：钟楼巨兽·二阶段' },
  ];
  const SKILL_EDGES = [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [3, 6], [4, 6], [5, 6]];
  const HOLD_DURATION = 0.68; // 680ms Hold-to-Confirm

  const SHOP_TABS = ['买入', '卖出', '回购'];
  const SHOP_ITEMS_SEED = [
    { id: 'ember_ore', name: '星陨淬火石', icon: 'gem', price: 240, stock: 3, rarity: '#ffd166', tag: '破甲核心材料' },
    { id: 'scale_plate', name: '龙鳞护心镜', icon: 'shield', price: 380, stock: 2, rarity: '#b794ff', tag: '防御 +28 · 抗暴' },
    { id: 'crimson_vial', name: '绯红淬炼药', icon: 'potion', price: 95, stock: 6, rarity: '#72efdd', tag: '瞬回 45 HP' },
    { id: 'star_whet', name: '星银磨刀石', icon: 'sword', price: 160, stock: 4, rarity: '#98c1ff', tag: '攻击 +14 · 3场' },
  ];

  const DIALOGUE_LINES = [
    '拿这枚矿石去炉边试手吧！经由【星陨淬火】锻打的兵刃，重击可直击钟楼巨兽弱点。',
    '好眼光！把材料嵌进古剑槽位，【星陨淬火】叠满两层便能逼近巨兽的护甲极限。',
    '打铁最忌心急，长按充能也是同理——多留半秒确认，才不会误锻废掉珍稀星尘！',
  ];

  function getProgState(scene) {
    const b = genreBucket(scene);
    if (!b.prog) {
      b.prog = {
        mode: 0, // 0: skilltree, 1: dialogue_shop
        unlocked: [true, true, true, false, false, false, false],
        selectedNode: 3, // defaults to unlockable 星陨淬火
        holdActive: false,
        holdElapsed: 0,
        holdTargetIdx: 3,
        unlockBurst: 0,
        unlockBurstNode: 3,
        unlockSpring: makeSpring(1, 28, 0.55),
        stardust: 1480,
        stardustDisplay: 1480,
        toast: '',
        toastTimer: 0,
        // Mode 1: dialogue_shop
        shopTab: 0,
        selectedShop: 0,
        shopItems: SHOP_ITEMS_SEED.map((it) => Object.assign({}, it)),
        gold: 1680,
        goldDisplay: 1680,
        goldSpring: makeSpring(1, 30, 0.52),
        glossaryLevel: 1, // 0: off, 1: 【星陨淬火】, 2: 【星陨淬火】+【破甲阈值】
        dialogueIdx: 0,
        typewriterChars: 24,
        glossarySpring: makeSpring(1, 28, 0.68),
      };
    }
    return b.prog;
  }

  function getNodeState(st, idx) {
    if (st.unlocked[idx]) return 'unlocked';
    const node = SKILL_NODES[idx];
    if (!node) return 'locked';
    const reqMet = node.req.every((r) => st.unlocked[r]);
    return reqMet ? 'unlockable' : 'locked';
  }

  function computeProgLayout(scene) {
    const sz = getCanvasSize(scene);
    const safe = getSafeRect(scene);
    const st = getProgState(scene);
    const portrait = sz.h > sz.w;
    const dead = Boolean(scene && scene.deadMode);
    const gap = portrait ? 6 : 8;

    const headerH = portrait ? 28 : 26;
    const header = { x: safe.x, y: safe.y, w: safe.w, h: headerH };
    const bodyY = header.y + header.h + gap;
    const bodyBottom = safe.y + safe.h;
    const bodyH = Math.max(120, bodyBottom - bodyY);

    if (st.mode === 0) {
      // Skill Tree + Hold-to-Confirm
      if (portrait) {
        const mapH = Math.round((bodyH - gap) * 0.54);
        const mapBox = { x: safe.x, y: bodyY, w: safe.w, h: mapH };
        const inspY = mapBox.y + mapBox.h + gap;
        const inspBox = { x: safe.x, y: inspY, w: safe.w, h: Math.max(84, bodyBottom - inspY) };
        return { sz, safe, portrait, dead, mode: 0, header, mapBox, inspBox };
      }
      const mapW = Math.round((safe.w - gap) * 0.58);
      const mapBox = { x: safe.x, y: bodyY, w: mapW, h: bodyH };
      const inspX = mapBox.x + mapBox.w + gap;
      const inspBox = { x: inspX, y: bodyY, w: Math.max(140, safe.x + safe.w - inspX), h: bodyH };
      return { sz, safe, portrait, dead, mode: 0, header, mapBox, inspBox };
    }

    // Mode 1: NPC Dialogue + Nested Glossary + Blacksmith Shop
    const showGlossary = !dead && st.glossaryLevel > 0;
    if (portrait) {
      const dlgH = clamp(Math.round(bodyH * 0.26), 96, 114);
      const dlgBox = { x: safe.x, y: bodyBottom - dlgH, w: safe.w, h: dlgH };
      const upperH = Math.max(96, dlgBox.y - gap - bodyY);
      if (showGlossary) {
        const glossH = clamp(Math.round((upperH - gap) * (st.glossaryLevel === 2 ? 0.46 : 0.34)), 78, 150);
        const shopH = Math.max(86, upperH - gap - glossH);
        const shopBox = { x: safe.x, y: bodyY, w: safe.w, h: shopH };
        const glossY = shopBox.y + shopBox.h + gap;
        const glossaryBox = { x: safe.x, y: glossY, w: safe.w, h: Math.max(64, dlgBox.y - gap - glossY) };
        return { sz, safe, portrait, dead, mode: 1, header, shopBox, glossaryBox, dlgBox, showGlossary };
      }
      const shopBox = { x: safe.x, y: bodyY, w: safe.w, h: upperH };
      return { sz, safe, portrait, dead, mode: 1, header, shopBox, glossaryBox: null, dlgBox, showGlossary: false };
    }

    // Landscape Mode 1
    const dlgH = clamp(Math.round(bodyH * 0.34), 78, 96);
    const dlgBox = { x: safe.x, y: bodyBottom - dlgH, w: safe.w, h: dlgH };
    const upperH = Math.max(88, dlgBox.y - gap - bodyY);
    if (showGlossary) {
      const shopW = Math.round((safe.w - gap) * 0.58);
      const shopBox = { x: safe.x, y: bodyY, w: shopW, h: upperH };
      const glossX = shopBox.x + shopBox.w + gap;
      const glossaryBox = { x: glossX, y: bodyY, w: Math.max(150, safe.x + safe.w - glossX), h: upperH };
      return { sz, safe, portrait, dead, mode: 1, header, shopBox, glossaryBox, dlgBox, showGlossary };
    }
    const shopBox = { x: safe.x, y: bodyY, w: safe.w, h: upperH };
    return { sz, safe, portrait, dead, mode: 1, header, shopBox, glossaryBox: null, dlgBox, showGlossary: false };
  }

  function renderRichKeywordLine(ctx, text, keyword, x, y, maxW, baseColor, kwColor, kwBg) {
    // Renders a line of text highlighting `keyword` inline if present
    const idx = keyword ? text.indexOf(keyword) : -1;
    if (idx < 0) {
      ctx.fillStyle = baseColor;
      ctx.fillText(clipText(ctx, text, maxW), x, y);
      return;
    }
    const before = text.slice(0, idx);
    const after = text.slice(idx + keyword.length);
    let curX = x;
    const remW = () => Math.max(0, x + maxW - curX);

    if (before) {
      const bStr = clipText(ctx, before, remW());
      ctx.fillStyle = baseColor;
      ctx.fillText(bStr, curX, y);
      curX += ctx.measureText(bStr).width;
    }
    if (remW() > 14) {
      const kStr = clipText(ctx, keyword, remW());
      const kwW = ctx.measureText(kStr).width;
      if (kwBg) {
        ctx.fillStyle = kwBg;
        ctx.fillRect(Math.round(curX - 1), Math.round(y - 10), Math.round(kwW + 2), 13);
      }
      ctx.fillStyle = kwColor;
      ctx.fillText(kStr, curX, y);
      ctx.fillRect(Math.round(curX), Math.round(y + 2), Math.round(kwW), 1);
      curX += kwW;
    }
    if (after && remW() > 10) {
      ctx.fillStyle = baseColor;
      ctx.fillText(clipText(ctx, after, remW()), curX, y);
    }
  }

  const progressionScreen = {
    id: 'progression',
    title: '养成与商店 · 星图长按充能 / 立绘嵌套词条铁匠铺',
    actions: [
      { id: 'toggleMode', label: '切换星图/铁匠铺', key: 'Tab' },
      { id: 'nextNode', label: '下个节点/货品', key: 'ArrowRight' },
      { id: 'holdUnlock', label: '长按解锁/交易', key: 'Enter' },
      { id: 'toggleGlossary', label: '嵌套词条开关', key: 'G' },
    ],

    init(scene) {
      getProgState(scene);
    },

    onEnter(scene) {
      const st = getProgState(scene);
      st.unlockSpring.setImmediate(1);
      st.goldSpring.setImmediate(1);
      st.glossarySpring.setImmediate(1);
      st.typewriterChars = 14;
    },

    step(scene, dt) {
      const st = getProgState(scene);
      const motion = effectiveMotion(scene);
      const dtSafe = Math.min(0.05, Math.max(0, dt || 0));

      st.unlockSpring.step(dtSafe, !motion);
      st.goldSpring.step(dtSafe, !motion);
      st.glossarySpring.step(dtSafe, !motion);

      if (st.toastTimer > 0) st.toastTimer = Math.max(0, st.toastTimer - dtSafe);
      if (st.unlockBurst > 0) st.unlockBurst = Math.max(0, st.unlockBurst - dtSafe * 1.8);

      // Smooth rolling currency displays
      if (Math.abs(st.stardustDisplay - st.stardust) > 0.5) {
        st.stardustDisplay = motion ? lerp(st.stardustDisplay, st.stardust, clamp(dtSafe * 10, 0, 1)) : st.stardust;
      } else {
        st.stardustDisplay = st.stardust;
      }
      if (Math.abs(st.goldDisplay - st.gold) > 0.5) {
        st.goldDisplay = motion ? lerp(st.goldDisplay, st.gold, clamp(dtSafe * 10, 0, 1)) : st.gold;
      } else {
        st.goldDisplay = st.gold;
      }

      // 680ms Hold-to-Confirm animated charge
      if (st.mode === 0 && st.holdActive) {
        st.holdElapsed += dtSafe;
        if (st.holdElapsed >= HOLD_DURATION) {
          const idx = st.holdTargetIdx;
          st.holdActive = false;
          st.holdElapsed = 0;
          if (getNodeState(st, idx) === 'unlockable') {
            st.unlocked[idx] = true;
            st.stardust = Math.max(0, st.stardust - SKILL_NODES[idx].cost);
            st.unlockBurst = 1.0;
            st.unlockBurstNode = idx;
            st.unlockSpring.impulse(12);
            st.toast = `已解锁【${SKILL_NODES[idx].name}】(-${SKILL_NODES[idx].cost} 星尘)`;
            st.toastTimer = 2.4;
            playSfxSafe(scene, 'rank');
          }
        }
      }

      // Mode 1 Typewriter progression
      if (st.mode === 1) {
        const fullLine = DIALOGUE_LINES[st.dialogueIdx % DIALOGUE_LINES.length];
        if (st.typewriterChars < fullLine.length) {
          st.typewriterChars = Math.min(fullLine.length, st.typewriterChars + (motion ? dtSafe * 26 : 999));
        }
      }
    },

    triggerAction(scene, actionId) {
      const st = getProgState(scene);
      if (actionId === 'toggleMode') {
        st.mode = (st.mode + 1) % 2;
        st.holdActive = false;
        st.holdElapsed = 0;
        st.typewriterChars = 6;
        playSfxSafe(scene, 'tab');
        return;
      }

      if (st.mode === 0) {
        if (actionId === 'nextNode') {
          st.selectedNode = (st.selectedNode + 1) % SKILL_NODES.length;
          st.holdActive = false;
          st.holdElapsed = 0;
          playSfxSafe(scene, 'move');
        } else if (actionId === 'holdUnlock') {
          if (scene && scene.deadMode) {
            // OFF mode: accidental instant unlock with zero confirmation
            st.unlocked[st.selectedNode] = !st.unlocked[st.selectedNode];
            return;
          }
          let targetIdx = st.selectedNode;
          let state = getNodeState(st, targetIdx);
          if (state !== 'unlockable') {
            const firstAvail = SKILL_NODES.findIndex((_, i) => getNodeState(st, i) === 'unlockable');
            if (firstAvail >= 0) {
              targetIdx = firstAvail;
              st.selectedNode = firstAvail;
              state = 'unlockable';
            } else {
              // All 7 unlocked: cleanly reset upper constellation tier for repeatable live demo
              st.unlocked = [true, true, true, false, false, false, false];
              st.stardust = 1480;
              st.selectedNode = 3;
              st.toast = '星图高阶节点已重置 · 可再次充能演示';
              st.toastTimer = 2.2;
              playSfxSafe(scene, 'tab');
              return;
            }
          }
          if (state === 'unlockable') {
            st.holdActive = true;
            st.holdElapsed = 0;
            st.holdTargetIdx = targetIdx;
            playSfxSafe(scene, 'confirm');
          }
        } else if (actionId === 'toggleGlossary') {
          // In Mode 0, shortcut smoothly switches to Mode 1 with glossary visible
          st.mode = 1;
          st.glossaryLevel = st.glossaryLevel === 0 ? 1 : st.glossaryLevel;
          st.typewriterChars = 6;
          playSfxSafe(scene, 'tab');
        }
        return;
      }

      // Mode 1: dialogue_shop
      if (actionId === 'nextNode') {
        st.selectedShop = (st.selectedShop + 1) % st.shopItems.length;
        if (st.selectedShop === 0) st.shopTab = (st.shopTab + 1) % SHOP_TABS.length;
        playSfxSafe(scene, 'move');
      } else if (actionId === 'holdUnlock') {
        const it = st.shopItems[st.selectedShop];
        if (!it) return;
        if (st.shopTab === 1) {
          // Sell
          const gain = Math.round(it.price * 0.65);
          st.gold += gain;
          it.stock += 1;
          st.toast = `已售出 ${it.name} ×1 (+${gain} G)`;
        } else {
          // Buy / Buyback
          if (st.gold >= it.price && it.stock > 0) {
            st.gold -= it.price;
            it.stock -= 1;
            st.toast = `已${SHOP_TABS[st.shopTab]} ${it.name} ×1 (-${it.price} G)`;
          } else {
            st.gold += 500;
            it.stock = Math.max(it.stock, 3);
            st.toast = `补货并补充 500 G 演示资金`;
          }
        }
        st.toastTimer = 2.2;
        st.goldSpring.impulse(10);
        st.dialogueIdx = (st.dialogueIdx + 1) % DIALOGUE_LINES.length;
        st.typewriterChars = 4;
        playSfxSafe(scene, 'equip');
      } else if (actionId === 'toggleGlossary') {
        st.glossaryLevel = (st.glossaryLevel + 1) % 3;
        st.glossarySpring.setImmediate(0.86);
        st.glossarySpring.target = 1;
        playSfxSafe(scene, 'tab');
      }
    },

    getLayoutBoxes(scene) {
      const L = computeProgLayout(scene);
      if (L.dead) {
        if (L.mode === 0) {
          return [
            makeBox('progDeadGrid', L.safe.x, L.safe.y, L.safe.w, L.safe.h, {
              role: 'panel', critical: true, focusable: true, zoneLabel: '反例 · 无连线平铺误触技能表',
            }),
          ];
        }
        return [
          makeBox('progDeadTextWall', L.safe.x, L.safe.y, L.safe.w, L.safe.h, {
            role: 'panel', critical: true, focusable: true, zoneLabel: '反例 · 拥挤纯文本墙商店',
          }),
        ];
      }

      if (L.mode === 0) {
        return [
          makeBox('progHeader', L.header.x, L.header.y, L.header.w, L.header.h, {
            role: 'hud', critical: true, focusable: false, zoneLabel: '养成顶栏与星尘计数',
          }),
          makeBox('constellationMap', L.mapBox.x, L.mapBox.y, L.mapBox.w, L.mapBox.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { up: 'nodeInspector', down: 'nodeInspector', left: null, right: null }
              : { up: null, down: null, left: 'nodeInspector', right: 'nodeInspector' },
            zoneLabel: '七节点星图技能树',
          }),
          makeBox('nodeInspector', L.inspBox.x, L.inspBox.y, L.inspBox.w, L.inspBox.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { up: 'constellationMap', down: 'constellationMap', left: null, right: null }
              : { up: null, down: null, left: 'constellationMap', right: 'constellationMap' },
            zoneLabel: '节点详情与 680ms 长按充能槽',
          }),
        ];
      }

      // Mode 1: dialogue_shop
      const boxes = [
        makeBox('progHeader', L.header.x, L.header.y, L.header.w, L.header.h, {
          role: 'hud', critical: true, focusable: false, zoneLabel: '铁匠铺与金币顶栏',
        }),
      ];
      if (L.showGlossary && L.glossaryBox) {
        boxes.push(
          makeBox('shopPanel', L.shopBox.x, L.shopBox.y, L.shopBox.w, L.shopBox.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { up: 'dialogueBox', down: 'glossaryCard', left: null, right: null }
              : { up: 'dialogueBox', down: 'dialogueBox', left: 'glossaryCard', right: 'glossaryCard' },
            zoneLabel: '双栏铁匠商店（买/卖/回购）',
          }),
          makeBox('glossaryCard', L.glossaryBox.x, L.glossaryBox.y, L.glossaryBox.w, L.glossaryBox.h, {
            role: 'tooltip', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { up: 'shopPanel', down: 'dialogueBox', left: null, right: null }
              : { up: 'dialogueBox', down: 'dialogueBox', left: 'shopPanel', right: 'shopPanel' },
            zoneLabel: '零遮挡嵌套词条卡片',
          }),
          makeBox('dialogueBox', L.dlgBox.x, L.dlgBox.y, L.dlgBox.w, L.dlgBox.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { up: 'glossaryCard', down: 'shopPanel', left: null, right: null }
              : { up: 'shopPanel', down: 'glossaryCard', left: 'shopPanel', right: 'glossaryCard' },
            zoneLabel: 'NPC 立绘打字机对话框',
          })
        );
      } else {
        boxes.push(
          makeBox('shopPanel', L.shopBox.x, L.shopBox.y, L.shopBox.w, L.shopBox.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: { up: 'dialogueBox', down: 'dialogueBox', left: null, right: null },
            zoneLabel: '双栏铁匠商店（买/卖/回购）',
          }),
          makeBox('dialogueBox', L.dlgBox.x, L.dlgBox.y, L.dlgBox.w, L.dlgBox.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: { up: 'shopPanel', down: 'shopPanel', left: null, right: null },
            zoneLabel: 'NPC 立绘打字机对话框',
          })
        );
      }
      return boxes;
    },

    render(scene, ctx) {
      const th = getThemeSafe(scene);
      const acc = themeAccents(th);
      const st = getProgState(scene);
      const L = computeProgLayout(scene);
      const motion = effectiveMotion(scene);
      const t = (scene && scene.realTime) || 0;

      ctx.save();
      drawBackdropSafe(scene, ctx, st.mode === 0 ? 'sanctum' : 'dungeon');

      // ----- OFF MODE (Anti-pattern) -----
      if (L.dead) {
        const s = L.safe;
        ctx.fillStyle = '#363a45';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = '#686e7d';
        ctx.lineWidth = 2;
        ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);

        ctx.font = `700 12px ${FONT_STACK}`;
        ctx.fillStyle = '#c4c9d4';
        ctx.textAlign = 'left';
        if (L.mode === 0) {
          ctx.fillText('反例 · 无星图连线平铺按钮（单击误触即扣费解锁，无前置预览）', s.x + 10, s.y + 22);
          const cols = L.portrait ? 2 : 4;
          const bw = Math.floor((s.w - 24 - (cols - 1) * 6) / cols);
          const bh = 36;
          for (let i = 0; i < SKILL_NODES.length; i++) {
            const col = i % cols, row = Math.floor(i / cols);
            const bx = s.x + 12 + col * (bw + 6);
            const by = s.y + 38 + row * (bh + 8);
            ctx.fillStyle = st.unlocked[i] ? '#555d6e' : '#434857';
            ctx.fillRect(bx, by, bw, bh);
            ctx.strokeStyle = i === st.selectedNode ? '#ffffff' : '#6c7282';
            ctx.lineWidth = i === st.selectedNode ? 2 : 1;
            ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
            ctx.fillStyle = '#d2d6e0';
            ctx.font = `600 11px ${FONT_STACK}`;
            ctx.fillText(clipText(ctx, `${SKILL_NODES[i].name}${st.unlocked[i] ? '[已开]' : ''}`, bw - 10), bx + 5, by + 22);
          }
        } else {
          ctx.fillText('反例 · 拥挤纯文本墙（无立绘 / 无词条解释 / 无分栏买卖）', s.x + 10, s.y + 22);
          ctx.font = `500 11px ${FONT_STACK}`;
          ctx.fillStyle = '#adb3c2';
          const wall = [
            '铁匠霍格说：拿这枚矿石去炉边试手吧经由星陨淬火锻打的兵刃重击可破甲但是你不点开手册根本不知道什么是破甲阈值也没立绘区分是谁在说话。',
            '商品列表：1.星陨淬火石 240G (剩3) / 2.龙鳞护心镜 380G (剩2) / 3.绯红淬炼药 95G (剩6) / 4.星银磨刀石 160G (剩4) —— 当前金币：' + Math.round(st.goldDisplay) + 'G',
            '提示：本反例未做视觉层次与安全区留白，词条与价格全混在一起。',
          ];
          let ly = s.y + 44;
          for (const para of wall) {
            const lines = wrapLines(ctx, para, s.w - 20, 4);
            for (const ln of lines) {
              ctx.fillText(ln, s.x + 10, ly);
              ly += 17;
            }
            ly += 8;
          }
        }
        ctx.restore();
        return;
      }

      // ----- ON MODE HEADER -----
      const H = L.header;
      drawPanelSafe(scene, ctx, H.x, H.y, H.w, H.h, 'normal');
      ctx.font = `900 ${L.portrait ? 11 : 12}px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = acc.text;
      const modeTitle = st.mode === 0
        ? (L.portrait ? '星图技能树 · 680ms充能' : '星图技能树 · 680ms 长按充能防误触')
        : (L.portrait ? '铁匠铺 · 立绘嵌套词条' : '铁匠商店 · NPC 立绘打字机 & 嵌套词条');
      ctx.fillText(clipText(ctx, modeTitle, H.w - (L.portrait ? 96 : 196)), H.x + 10, H.y + Math.round(H.h * 0.68));

      // Right currency + [Tab] indicator
      ctx.textAlign = 'right';
      ctx.font = `800 11px ${MONO_STACK}`;
      ctx.fillStyle = acc.gold;
      const curStr = st.mode === 0
        ? `✦ ${formatInt(st.stardustDisplay)} 星尘`
        : `◈ ${formatInt(st.goldDisplay)} G`;
      ctx.fillText(curStr, H.x + H.w - 10, H.y + Math.round(H.h * 0.68));

      // ===== MODE 0: CONSTELLATION SKILL TREE =====
      if (st.mode === 0) {
        const M = L.mapBox;
        drawPanelSafe(scene, ctx, M.x, M.y, M.w, M.h, 'normal');

        // Subtle astral coordinate grid inside constellation map
        ctx.save();
        ctx.beginPath();
        ctx.rect(M.x + 4, M.y + 4, M.w - 8, M.h - 8);
        ctx.clip();

        ctx.fillStyle = acc.isLight ? 'rgba(58,38,24,0.06)' : 'rgba(10,16,36,0.55)';
        ctx.fillRect(M.x + 5, M.y + 5, M.w - 10, M.h - 10);

        // Background star dust dots
        for (let i = 0; i < 16; i++) {
          const sx = M.x + 14 + ((i * 53 + 11) % Math.max(20, M.w - 28));
          const sy = M.y + 22 + ((i * 37 + 7) % Math.max(20, M.h - 34));
          const tw = motion ? 0.35 + 0.4 * Math.sin(t * 2.4 + i) : 0.45;
          ctx.fillStyle = acc.isLight ? `rgba(124,45,18,${(tw * 0.35).toFixed(2)})` : `rgba(180,220,255,${tw.toFixed(2)})`;
          ctx.fillRect(sx, sy, 2, 2);
        }

        // Map top caption & legend
        ctx.font = `800 10px ${FONT_STACK}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = acc.muted;
        ctx.fillText('星图脉络', M.x + 10, M.y + 17);
        ctx.textAlign = 'right';
        ctx.fillStyle = acc.gold;
        ctx.fillText('■已解锁', M.x + M.w - (L.portrait ? 96 : 112), M.y + 17);
        ctx.fillStyle = acc.cyan;
        ctx.fillText('●可充能', M.x + M.w - (L.portrait ? 48 : 56), M.y + 17);
        ctx.fillStyle = acc.muted;
        ctx.fillText('◌未达', M.x + M.w - 10, M.y + 17);

        // Compute node pixel centers strictly inside M padding
        const padX = L.portrait ? 26 : 34;
        const padTop = 34;
        const padBot = 26;
        const usableW = Math.max(60, M.w - padX * 2);
        const usableH = Math.max(60, M.h - padTop - padBot);
        const pts = SKILL_NODES.map((n) => ({
          x: Math.round(M.x + padX + n.rx * usableW),
          y: Math.round(M.y + padTop + n.ry * usableH),
        }));

        // Draw 3-state constellation edges
        for (let e = 0; e < SKILL_EDGES.length; e++) {
          const [aIdx, bIdx] = SKILL_EDGES[e];
          const p0 = pts[aIdx], p1 = pts[bIdx];
          const sA = getNodeState(st, aIdx);
          const sB = getNodeState(st, bIdx);

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          if (sA === 'unlocked' && sB === 'unlocked') {
            ctx.strokeStyle = acc.gold;
            ctx.lineWidth = 2.6;
            ctx.setLineDash([]);
            ctx.stroke();
          } else if (sA === 'unlocked' && sB === 'unlockable') {
            const pulse = motion ? 0.65 + 0.35 * Math.sin(t * 5.4 + e) : 0.9;
            ctx.strokeStyle = acc.cyan;
            ctx.globalAlpha = pulse;
            ctx.lineWidth = 2.2;
            ctx.setLineDash([]);
            ctx.stroke();
          } else {
            ctx.strokeStyle = acc.isLight ? 'rgba(84,58,39,0.42)' : 'rgba(159,180,214,0.34)';
            ctx.lineWidth = 1.4;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Draw 7 skill nodes
        const nodeR = L.portrait ? 14 : 16;
        let selRect = null;
        for (let i = 0; i < SKILL_NODES.length; i++) {
          const n = SKILL_NODES[i];
          const p = pts[i];
          const ns = getNodeState(st, i);
          const isSel = i === st.selectedNode;
          const burst = (st.unlockBurst > 0 && st.unlockBurstNode === i) ? st.unlockBurst : 0;

          if (isSel) {
            selRect = { x: p.x - nodeR - 4, y: p.y - nodeR - 4, w: (nodeR + 4) * 2, h: (nodeR + 4) * 2 };
          }

          // Unlock spring shockwave ring
          if (burst > 0.02) {
            ctx.save();
            ctx.strokeStyle = acc.gold;
            ctx.globalAlpha = burst;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y, nodeR + (1 - burst) * 18, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Unlockable pulsing halo
          if (ns === 'unlockable') {
            const pr = nodeR + 3 + (motion ? Math.sin(t * 5.0 + i) * 2.0 : 0);
            ctx.save();
            ctx.strokeStyle = acc.cyan;
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(p.x, p.y, pr, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Node socket disc
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, nodeR, 0, Math.PI * 2);
          ctx.fillStyle = ns === 'unlocked'
            ? (acc.isLight ? '#fdf3d7' : '#2c253d')
            : (ns === 'unlockable' ? (acc.isLight ? '#e0f2f7' : '#13283d') : th.slotBg);
          ctx.fill();
          ctx.lineWidth = isSel ? 2.5 : 1.8;
          ctx.strokeStyle = ns === 'unlocked' ? acc.gold : (ns === 'unlockable' ? acc.cyan : acc.muted);
          ctx.stroke();
          ctx.restore();

          // Icon inside node
          const iconSz = L.portrait ? 14 : 16;
          ctx.save();
          if (ns === 'locked') ctx.globalAlpha = 0.45;
          drawIconSafe(scene, ctx, n.icon, p.x - iconSz / 2, p.y - iconSz / 2, iconSz);
          ctx.restore();

          // Active 680ms radial Hold-to-Confirm ring right on target node
          if (st.holdActive && st.holdTargetIdx === i) {
            const frac = clamp(st.holdElapsed / HOLD_DURATION, 0, 1);
            ctx.save();
            ctx.strokeStyle = acc.gold;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y, nodeR + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
            ctx.stroke();
            ctx.restore();
          }

          // Short label underneath node
          ctx.font = `800 9.5px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillStyle = ns === 'locked' ? acc.muted : acc.text;
          ctx.fillText(n.short, p.x, p.y + nodeR + 11);
        }

        if (selRect) drawGlideCursorSafe(scene, ctx, selRect);
        ctx.restore();

        // ----- RIGHT / BOTTOM NODE INSPECTOR -----
        const I = L.inspBox;
        drawPanelSafe(scene, ctx, I.x, I.y, I.w, I.h, 'normal');

        const sel = SKILL_NODES[st.selectedNode] || SKILL_NODES[0];
        const selState = getNodeState(st, st.selectedNode);
        const ix = I.x + 10;
        const iw = I.w - 20;

        // Top row: Icon + Name + State pill
        const slotSz = L.portrait ? 28 : 32;
        drawSlotSafe(scene, ctx, ix, I.y + 10, slotSz, slotSz, {
          iconId: sel.icon,
          selected: true,
          rarityColor: selState === 'unlocked' ? acc.gold : acc.cyan,
        });

        ctx.textAlign = 'left';
        ctx.font = `900 ${L.portrait ? 12.5 : 13.5}px ${FONT_STACK}`;
        ctx.fillStyle = acc.text;
        ctx.fillText(clipText(ctx, sel.name, iw - slotSz - 62), ix + slotSz + 8, I.y + 23);

        const stateLabel = selState === 'unlocked' ? '已解锁' : (selState === 'unlockable' ? '可充能' : '未达前置');
        const stateCol = selState === 'unlocked' ? acc.up : (selState === 'unlockable' ? acc.cyan : acc.down);
        drawPill(ctx, I.x + I.w - 58, I.y + 11, 48, 17, acc.chipBg, stateCol, 4);
        ctx.textAlign = 'center';
        ctx.font = `800 9.5px ${FONT_STACK}`;
        ctx.fillStyle = stateCol;
        ctx.fillText(stateLabel, I.x + I.w - 34, I.y + 23);

        ctx.textAlign = 'left';
        ctx.font = `800 10px ${MONO_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText(sel.cost > 0 ? `消耗 ${sel.cost} 星尘` : '核心初始节点', ix + slotSz + 8, I.y + 39);

        // Divider
        const divY = I.y + slotSz + 16;
        ctx.fillStyle = acc.divider;
        ctx.fillRect(ix, divY, iw, 1);

        // Skill stats
        ctx.font = `800 11px ${FONT_STACK}`;
        ctx.fillStyle = acc.up;
        const statLines = wrapLines(ctx, sel.stat, iw, 2);
        let curY = divY + 15;
        for (const sl of statLines) {
          ctx.fillText(sl, ix, curY);
          curY += 15;
        }

        // Material source tag pill
        const tagY = Math.min(curY + 2, I.y + I.h - 58);
        const tagH = 20;
        drawPill(ctx, ix, tagY, iw, tagH, acc.chipBg, acc.chipBorder, 4);
        ctx.font = `700 10px ${FONT_STACK}`;
        ctx.fillStyle = acc.amber;
        ctx.fillText(clipText(ctx, `来源 · ${sel.source}`, iw - 12), ix + 6, tagY + 14);

        // Toast feedback (if space permits above hold bar)
        const holdH = 28;
        const holdY = I.y + I.h - holdH - 10;
        if (st.toast && st.toastTimer > 0 && holdY - (tagY + tagH) >= 18) {
          ctx.font = `800 10px ${FONT_STACK}`;
          ctx.fillStyle = acc.cyan;
          ctx.fillText(clipText(ctx, st.toast, iw), ix, holdY - 6);
        }

        // 680ms Hold-to-Confirm charge bar button at bottom of inspector
        const chargeFrac = (st.holdActive && st.holdTargetIdx === st.selectedNode)
          ? clamp(st.holdElapsed / HOLD_DURATION, 0, 1)
          : (selState === 'unlocked' ? 1 : 0);

        drawStyledButton(scene, ctx, ix, holdY, iw, holdH, {
          fill: selState === 'unlockable' ? acc.ctaFill : (selState === 'unlocked' ? acc.ghostFill : acc.chipBg),
          hi: selState === 'unlockable' ? acc.ctaHi : acc.chipBorder,
        });

        // Animated progress fill sweep inside hold bar
        if (st.holdActive && st.holdTargetIdx === st.selectedNode) {
          ctx.save();
          ctx.fillStyle = acc.secFill;
          ctx.globalAlpha = 0.85;
          ctx.fillRect(ix + 2, holdY + 2, Math.round((iw - 4) * chargeFrac), holdH - 4);
          ctx.restore();
        }

        ctx.textAlign = 'center';
        ctx.font = `900 ${L.portrait ? 10.5 : 11}px ${FONT_STACK}`;
        const msNow = Math.round(st.holdElapsed * 1000);
        const holdLabel = st.holdActive
          ? `充能解锁中 ${msNow} / 680ms (${Math.round(chargeFrac * 100)}%)`
          : (selState === 'unlockable'
            ? '按住 [Enter] 充能解锁 680ms'
            : (selState === 'unlocked' ? '✓ 已激活 · [Enter] 跳至下个节点' : '前置未满 · [Enter] 跳至可充能节点'));
        ctx.fillStyle = st.holdActive ? acc.secText : (selState === 'unlockable' ? acc.ctaText : acc.text);
        ctx.fillText(clipText(ctx, holdLabel, iw - 10), ix + iw / 2, holdY + 18);
        ctx.restore();
        return;
      }

      // ===== MODE 1: BLACKSMITH SHOP + NPC DIALOGUE + NESTED GLOSSARY =====
      const S = L.shopBox;
      drawPanelSafe(scene, ctx, S.x, S.y, S.w, S.h, 'normal');

      // Shop top tab strip: 买入 / 卖出 / 回购
      const sx = S.x + 8;
      const sw = S.w - 16;
      const tabH = 20;
      const tabW = Math.min(58, Math.floor((sw - 12) / 3));
      for (let i = 0; i < SHOP_TABS.length; i++) {
        const tx = sx + i * (tabW + 4);
        const active = i === st.shopTab;
        drawPill(ctx, tx, S.y + 8, tabW, tabH, active ? acc.secFill : acc.chipBg, active ? acc.gold : acc.chipBorder, 4);
        ctx.font = `800 10px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = active ? acc.secText : acc.muted;
        ctx.fillText(SHOP_TABS[i], tx + tabW / 2, S.y + 21);
      }

      // Shop transaction toast on right side of tab bar if room
      if (sw > tabW * 3 + 70) {
        ctx.textAlign = 'right';
        ctx.font = `800 10px ${FONT_STACK}`;
        ctx.fillStyle = st.toastTimer > 0 ? acc.up : acc.muted;
        const shopHint = st.toastTimer > 0 ? st.toast : '[→] 选货 · [Enter] 交易';
        ctx.fillText(clipText(ctx, shopHint, sw - tabW * 3 - 18), sx + sw, S.y + 21);
      }

      // 4 priced shop items (2x2 compact cards when wide enough, else 2x2 tight)
      const gridY = S.y + 34;
      const gridH = Math.max(48, S.y + S.h - gridY - 8);
      const cols = 2;
      const rows = 2;
      const cGap = 6;
      const cardW = Math.floor((sw - cGap * (cols - 1)) / cols);
      const cardH = Math.floor((gridH - cGap * (rows - 1)) / rows);
      let selItemRect = null;

      for (let i = 0; i < st.shopItems.length; i++) {
        const it = st.shopItems[i];
        const c = i % cols, r = Math.floor(i / cols);
        const cx = sx + c * (cardW + cGap);
        const cy = gridY + r * (cardH + cGap);
        const isSel = i === st.selectedShop;
        if (isSel) selItemRect = { x: cx, y: cy, w: cardW, h: cardH };

        drawSlotSafe(scene, ctx, cx, cy, cardW, cardH, {
          selected: isSel,
          rarityColor: it.rarity,
        });

        const icSz = Math.min(24, Math.max(16, cardH - 14));
        drawIconSafe(scene, ctx, it.icon, cx + 6, cy + Math.round((cardH - icSz) / 2) - 1, icSz);

        const tx = cx + icSz + 11;
        const tw = Math.max(24, cardW - icSz - 16);
        ctx.textAlign = 'left';
        ctx.font = `800 ${cardH >= 42 ? 11 : 10}px ${FONT_STACK}`;
        ctx.fillStyle = acc.text;
        ctx.fillText(clipText(ctx, it.name, tw), tx, cy + (cardH >= 42 ? 16 : 13));

        const effPrice = st.shopTab === 1 ? Math.round(it.price * 0.65) : it.price;
        ctx.font = `800 10px ${MONO_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText(`${effPrice} G`, tx, cy + (cardH >= 42 ? 30 : 25));

        ctx.textAlign = 'right';
        ctx.font = `700 9.5px ${MONO_STACK}`;
        ctx.fillStyle = it.stock > 0 ? acc.cyan : acc.down;
        ctx.fillText(`×${it.stock}`, cx + cardW - 6, cy + (cardH >= 42 ? 30 : 25));

        if (cardH >= 46) {
          ctx.textAlign = 'left';
          ctx.font = `600 9.5px ${FONT_STACK}`;
          ctx.fillStyle = acc.muted;
          ctx.fillText(clipText(ctx, it.tag, tw), tx, cy + 43);
        }
      }
      if (selItemRect) drawGlideCursorSafe(scene, ctx, selItemRect);

      // ----- DEDICATED NON-OVERLAPPING NESTED GLOSSARY CARD -----
      if (L.showGlossary && L.glossaryBox) {
        const G = L.glossaryBox;
        drawPanelSafe(scene, ctx, G.x, G.y, G.w, G.h, 'normal', clamp(st.glossarySpring.value, 0.9, 1.04));

        const gx = G.x + 9;
        const gw = G.w - 18;
        ctx.textAlign = 'left';
        ctx.font = `900 11px ${FONT_STACK}`;
        ctx.fillStyle = acc.cyan;
        ctx.fillText(clipText(ctx, '✦ 【星陨淬火】 · 词条 1/2', gw), gx, G.y + 18);

        ctx.font = `600 10px ${FONT_STACK}`;
        const g1Text = '重击附加 2 层灼烧并削减 35% 护甲，易触发【破甲阈值】。';
        const g1Lines = wrapLines(ctx, g1Text, gw, st.glossaryLevel === 2 ? 2 : 3);
        let gy = G.y + 33;
        for (const ln of g1Lines) {
          renderRichKeywordLine(ctx, ln, '【破甲阈值】', gx, gy, gw, acc.text, acc.amber, acc.chipBg);
          gy += 14;
        }

        if (st.glossaryLevel >= 2 && G.y + G.h - gy >= 34) {
          // Visual nesting bracket + Level 2 card strictly inside G
          const subY = gy + 2;
          const subH = Math.max(34, G.y + G.h - subY - 7);
          drawPill(ctx, gx, subY, gw, subH, acc.chipBg, acc.amber, 5);
          ctx.font = `900 10.5px ${FONT_STACK}`;
          ctx.fillStyle = acc.amber;
          ctx.fillText(clipText(ctx, '↳ 【破甲阈值】 · 嵌套词条 2/2', gw - 10), gx + 6, subY + 14);
          ctx.font = `600 9.5px ${FONT_STACK}`;
          const g2Lines = wrapLines(ctx, '护甲跌破 30% 时触发 1.5× 易伤并重置 1 次重击顿帧。', gw - 12, 2);
          let gy2 = subY + 28;
          for (const ln of g2Lines) {
            if (gy2 <= subY + subH - 3) {
              ctx.fillStyle = acc.text;
              ctx.fillText(ln, gx + 6, gy2);
              gy2 += 13;
            }
          }
        } else {
          ctx.font = `700 9.5px ${FONT_STACK}`;
          ctx.fillStyle = acc.muted;
          ctx.fillText(clipText(ctx, '按 [G] 展开二级嵌套词条【破甲阈值】', gw), gx, G.y + G.h - 9);
        }
      }

      // ----- BOTTOM NPC PORTRAIT TYPEWRITER DIALOGUE BOX -----
      const D = L.dlgBox;
      drawPanelSafe(scene, ctx, D.x, D.y, D.w, D.h, 'normal');

      const portSz = Math.min(D.h - 14, L.portrait ? 54 : 64);
      const px = D.x + 8;
      const py = D.y + Math.round((D.h - portSz) / 2);
      const fullLine = DIALOGUE_LINES[st.dialogueIdx % DIALOGUE_LINES.length];
      const shownStr = fullLine.slice(0, Math.floor(st.typewriterChars));
      const stillTyping = st.typewriterChars < fullLine.length;

      drawBlacksmithPortrait(ctx, px, py, portSz, portSz, stillTyping, t, th, false);

      const dtx = px + portSz + 10;
      const dtw = Math.max(80, D.x + D.w - dtx - 10);

      // Nameplate + Glossary toggle pill
      ctx.textAlign = 'left';
      ctx.font = `900 12px ${FONT_STACK}`;
      ctx.fillStyle = acc.gold;
      ctx.fillText('铁匠 · 霍格', dtx, D.y + 19);

      const glossBtnW = L.portrait ? 78 : 108;
      drawPill(ctx, D.x + D.w - glossBtnW - 8, D.y + 7, glossBtnW, 17, acc.chipBg, st.glossaryLevel > 0 ? acc.cyan : acc.chipBorder, 4);
      ctx.textAlign = 'center';
      ctx.font = `800 9.5px ${FONT_STACK}`;
      ctx.fillStyle = st.glossaryLevel > 0 ? acc.cyan : acc.muted;
      const gStatus = st.glossaryLevel === 0 ? '[G] 展开词条' : (st.glossaryLevel === 1 ? '[G] 嵌套 1/2' : '[G] 嵌套 2/2');
      ctx.fillText(gStatus, D.x + D.w - glossBtnW / 2 - 8, D.y + 19);

      // Typewriter dialogue text with highlighted 【星陨淬火】 keyword
      ctx.textAlign = 'left';
      ctx.font = `600 ${L.portrait ? 10.5 : 11.5}px ${FONT_STACK}`;
      const dLines = wrapLines(ctx, shownStr, dtw, L.portrait ? 3 : 2);
      let dy = D.y + 38;
      for (const ln of dLines) {
        renderRichKeywordLine(ctx, ln, '【星陨淬火】', dtx, dy, dtw, acc.text, acc.cyan, acc.chipBg);
        dy += (L.portrait ? 15 : 17);
      }

      // Bottom-right continue / trade prompt
      ctx.textAlign = 'right';
      ctx.font = `700 9.5px ${FONT_STACK}`;
      ctx.fillStyle = acc.muted;
      const caret = (!stillTyping && motion && Math.sin(t * 6) > 0) ? ' ▼' : ' ▾';
      ctx.fillText(clipText(ctx, `[Enter] ${SHOP_TABS[st.shopTab]}选中物${caret}`, dtw), D.x + D.w - 10, D.y + D.h - 8);

      ctx.restore();
    },
  };

  // ============================================================================
  // SCREEN 2: 'genres' —— 四大专项高频品类实机布局沙盒（格斗 · 竞速 · 视觉小说 · 放置增量）
  // ============================================================================
  const GENRE_NAMES = ['格斗 Fighting', '竞速 Racing', '视觉小说 VN', '放置增量 Idle'];

  const VN_SCRIPT = [
    { speaker: 0, name: '星辉圣女 · 艾琳', text: '钟楼星轨将在三分钟后重合。若此时强行突围，骑士团将直面星渊潮汐的正面冲击。' },
    { speaker: 1, name: '骑士团长 · 雷恩', text: '但守望者从不把命运交由预言。给我一个坐标，我亲自带先锋斩开星门封锁线！' },
    { speaker: 0, name: '星辉圣女 · 艾琳', text: '……你总是这样。好吧，我为你展开星辉结界；剩下的，就交给你们的剑与抉择。' },
    { speaker: 1, name: '骑士团长 · 雷恩', text: '全队听令！按 [C] 锁定行动分支，或按 [H] 隐藏界面欣赏完整星穹立绘 CG！' },
  ];

  const IDLE_BATCH_MODES = [1, 10, 100, -1]; // -1 => MAX
  const IDLE_BATCH_LABELS = ['×1', '×10', '×100', 'MAX'];
  const IDLE_GENS_SEED = [
    { id: 'miner', name: '星尘采掘机', icon: 'wrench', owned: 40, baseRate: 3500, baseCost: 18000, growth: 1.12 },
    { id: 'pylon', name: '轨道聚能塔', icon: 'turret', owned: 25, baseRate: 14400, baseCost: 96000, growth: 1.13 },
    { id: 'core', name: '星辉反应堆', icon: 'lightning', owned: 12, baseRate: 40000, baseCost: 420000, growth: 1.14 },
    { id: 'dyson', name: '天穹戴森环', icon: 'star', owned: 5, baseRate: 100000, baseCost: 1850000, growth: 1.15 },
  ];

  function getGenresState(scene) {
    const b = genreBucket(scene);
    if (!b.genres) {
      b.genres = {
        genre: 0, // 0: Fighting, 1: Racing, 2: VN, 3: Idle
        // --- 0: Fighting ---
        fP1Hp: 86,
        fP1Ghost: 86,
        fP2Hp: 64,
        fP2Ghost: 78,
        fGhostHold: 0.14,
        fGuardP1: 0.82,
        fGuardP2: 0.56,
        fSuperP1: 3, // out of 3
        fSuperP2: 2,
        fCombo: 8,
        fDamagePct: 34,
        fHitFlash: 0,
        fLunge: 0,
        fRecoil: 0,
        fSuperFlash: 0,
        fComboSpring: makeSpring(1, 34, 0.48),
        fTimer: 87.4,
        fFrameStrip: true,
        fFrameAdv: 3, // +3f
        fLastMove: '轻拳',
        // --- 1: Racing ---
        rSpeed: 256,
        rTargetSpeed: 256,
        rNitro: 0.78,
        rBoosting: 0,
        rDist: 0,
        rLapTime: 74.28,
        rSplitIdx: 0, // 0: -0.42s, 1: -0.89s, 2: +0.18s
        rSplitSpring: makeSpring(1, 30, 0.55),
        rShowMinimap: true,
        // --- 2: Visual Novel ---
        vnLineIdx: 0,
        vnChars: 28,
        vnShowChoices: true,
        vnChoiceFocus: 0,
        vnHideUi: false,
        vnBranchTag: '',
        // --- 3: Idle Incremental ---
        idleBank: 24800000,
        idleBatchIdx: 1, // starts on ×10 so batch math is vivid!
        idleSelectedGen: 0,
        idleOfflinePool: 42600,
        idleOfflineFlash: 0,
        idleGens: IDLE_GENS_SEED.map((g) => Object.assign({}, g)),
        idlePopSpring: makeSpring(1, 30, 0.52),
      };
    }
    return b.genres;
  }

  function idleGenUnitCost(g) {
    return g.baseCost * Math.pow(g.growth, Math.max(0, g.owned - 4) * 0.15);
  }

  function idleBatchCalc(st, gen) {
    const unit = idleGenUnitCost(gen);
    const r = gen.growth;
    const mode = IDLE_BATCH_MODES[st.idleBatchIdx];
    let count = mode;
    if (mode < 0) {
      // MAX affordable (at least 1 preview)
      let budget = st.idleBank;
      let c = 0;
      let cur = unit;
      while (budget >= cur && c < 250) {
        budget -= cur;
        cur *= r;
        c++;
      }
      count = Math.max(1, c);
    }
    const totalCost = unit * (Math.pow(r, count) - 1) / (r - 1);
    const totalOwned = st.idleGens.reduce((acc, item) => acc + item.owned, 0);
    const milestoneMult = totalOwned >= 100 ? 2 : 1;
    const deltaRate = gen.baseRate * count * milestoneMult;
    return { count, totalCost, deltaRate, affordable: st.idleBank >= totalCost };
  }

  function idleTotalRate(st) {
    const totalOwned = st.idleGens.reduce((acc, item) => acc + item.owned, 0);
    const milestoneMult = totalOwned >= 100 ? 2 : 1;
    return st.idleGens.reduce((sum, g) => sum + g.owned * g.baseRate, 0) * milestoneMult;
  }

  function computeGenresLayout(scene) {
    const sz = getCanvasSize(scene);
    const safe = getSafeRect(scene);
    const st = getGenresState(scene);
    const portrait = sz.h > sz.w;
    const dead = Boolean(scene && scene.deadMode);
    const gap = portrait ? 6 : 8;
    const bottomY = safe.y + safe.h;

    if (st.genre === 0) {
      // 0: Fighting
      const topH = portrait ? 48 : 50;
      const timerW = portrait ? 42 : 52;
      const barW = Math.floor((safe.w - timerW - gap * 2) / 2);
      const p1Bar = { x: safe.x, y: safe.y, w: barW, h: topH };
      const timer = { x: p1Bar.x + p1Bar.w + gap, y: safe.y, w: timerW, h: topH };
      const p2Bar = { x: timer.x + timer.w + gap, y: safe.y, w: Math.max(40, safe.x + safe.w - (timer.x + timer.w + gap)), h: topH };

      const comboW = portrait ? 106 : 134;
      const comboH = portrait ? 44 : 46;
      const combo = { x: safe.x, y: p1Bar.y + p1Bar.h + gap, w: comboW, h: comboH };

      const stripH = portrait ? 40 : 22;
      const superH = portrait ? 34 : 34;
      const strip = st.fFrameStrip ? { x: safe.x, y: bottomY - stripH, w: safe.w, h: stripH } : null;
      const superBottom = strip ? (strip.y - gap) : bottomY;
      const superW = Math.floor((safe.w - gap * 2) / 2);
      const superP1 = { x: safe.x, y: superBottom - superH, w: superW, h: superH };
      const superP2 = { x: safe.x + safe.w - superW, y: superBottom - superH, w: superW, h: superH };

      return { sz, safe, portrait, dead, genre: 0, p1Bar, timer, p2Bar, combo, superP1, superP2, strip };
    }

    if (st.genre === 1) {
      // 1: Racing
      const posW = portrait ? 124 : 148;
      const posH = portrait ? 44 : 46;
      const posLap = { x: safe.x, y: safe.y, w: posW, h: posH };

      const splitW = portrait ? 112 : 130;
      const splitH = 26;
      const splitX = portrait ? (safe.x + safe.w - splitW) : Math.round(safe.x + (safe.w - splitW) / 2);
      const splitPill = { x: splitX, y: safe.y, w: splitW, h: splitH };

      const tachoW = portrait ? 148 : 182;
      const tachoH = portrait ? 80 : 86;
      const tacho = { x: safe.x + safe.w - tachoW, y: bottomY - tachoH, w: tachoW, h: tachoH };

      const mapW = portrait ? Math.min(104, safe.w - tachoW - gap) : 118;
      const mapH = portrait ? 68 : 74;
      const minimap = st.rShowMinimap ? { x: safe.x, y: bottomY - mapH, w: Math.max(72, mapW), h: mapH } : null;

      return { sz, safe, portrait, dead, genre: 1, posLap, splitPill, minimap, tacho };
    }

    if (st.genre === 2) {
      // 2: Visual Novel
      if (!dead && st.vnHideUi) {
        const rw = portrait ? 104 : 90, rh = portrait ? 40 : 24;
        const restorePill = { x: safe.x + safe.w - rw, y: bottomY - rh, w: rw, h: rh };
        return { sz, safe, portrait, dead, genre: 2, hideUi: true, restorePill };
      }

      const stripH = portrait ? 40 : 24;
      const quickStrip = { x: safe.x, y: bottomY - stripH, w: safe.w, h: stripH };
      const dlgH = portrait ? 100 : 84;
      const dlgBox = { x: safe.x, y: quickStrip.y - 4 - dlgH, w: safe.w, h: dlgH };

      let choiceA = null, choiceB = null;
      if (!dead && st.vnShowChoices) {
        const cw = Math.min(portrait ? safe.w - 16 : 268, safe.w - 16);
        const ch = portrait ? 40 : 28;
        const cGap = 8;
        const totalCH = ch * 2 + cGap;
        const availTop = safe.y + 8;
        const availBot = dlgBox.y - 10;
        const startY = Math.max(availTop, Math.round(availTop + (availBot - availTop - totalCH) * 0.52));
        const cx = Math.round(safe.x + (safe.w - cw) / 2);
        choiceA = { x: cx, y: startY, w: cw, h: ch };
        choiceB = { x: cx, y: startY + ch + cGap, w: cw, h: ch };
      }

      return { sz, safe, portrait, dead, genre: 2, hideUi: false, quickStrip, dlgBox, choiceA, choiceB };
    }

    // 3: Idle Incremental
    const headerH = portrait ? 54 : 46;
    const batchH = portrait ? 40 : 24;
    const mileH = portrait ? 40 : 34;
    const iGap = portrait ? 6 : 5;

    const header = { x: safe.x, y: safe.y, w: safe.w, h: headerH };
    const batchBar = { x: safe.x, y: header.y + header.h + iGap, w: safe.w, h: batchH };
    const milestone = { x: safe.x, y: bottomY - mileH, w: safe.w, h: mileH };
    const listY = batchBar.y + batchBar.h + iGap;
    const genList = { x: safe.x, y: listY, w: safe.w, h: Math.max(84, milestone.y - iGap - listY) };

    return { sz, safe, portrait, dead, genre: 3, header, batchBar, genList, milestone };
  }

  const genresScreen = {
    id: 'genres',
    title: '四大专项品类沙盒 · 格斗 / 竞速 / 视觉小说 / 放置增量',
    actions: [
      { id: 'nextGenre', label: '切换品类 (格斗/竞速/VN/放置)', key: 'Tab' },
      { id: 'actPrimary', label: '主操作 (打击/氮气/推进/购入)', key: 'Enter' },
      { id: 'actSecondary', label: '次操作 (超杀/分段/分支/倍率)', key: 'C' },
      { id: 'toggleClean', label: '专项辅助层 / 隐藏UI / 领离线', key: 'H' },
    ],

    init(scene) {
      getGenresState(scene);
    },

    onEnter(scene) {
      const st = getGenresState(scene);
      st.fComboSpring.setImmediate(1);
      st.rSplitSpring.setImmediate(1);
      st.idlePopSpring.setImmediate(1);
    },

    step(scene, dt) {
      const st = getGenresState(scene);
      const motion = effectiveMotion(scene);
      const dtSafe = Math.min(0.05, Math.max(0, dt || 0));

      st.fComboSpring.step(dtSafe, !motion);
      st.rSplitSpring.step(dtSafe, !motion);
      st.idlePopSpring.step(dtSafe, !motion);

      if (st.genre === 0) {
        if (st.fHitFlash > 0) st.fHitFlash = Math.max(0, st.fHitFlash - dtSafe * 8);
        if (st.fLunge > 0) st.fLunge = Math.max(0, st.fLunge - dtSafe * 5.2);
        if (st.fRecoil > 0) st.fRecoil = Math.max(0, st.fRecoil - dtSafe * 4.5);
        if (st.fSuperFlash > 0) st.fSuperFlash = Math.max(0, st.fSuperFlash - dtSafe * 2.2);

        if (st.fGhostHold > 0) {
          st.fGhostHold = Math.max(0, st.fGhostHold - dtSafe);
        } else if (st.fP2Ghost > st.fP2Hp) {
          st.fP2Ghost = Math.max(st.fP2Hp, st.fP2Ghost - dtSafe * 28);
        }
        if (motion) {
          st.fTimer -= dtSafe * 0.25;
          if (st.fTimer < 12) st.fTimer = 99;
        }
      } else if (st.genre === 1) {
        if (st.rBoosting > 0) {
          st.rBoosting = Math.max(0, st.rBoosting - dtSafe);
          st.rNitro = Math.max(0.08, st.rNitro - dtSafe * 0.34);
          st.rTargetSpeed = 316;
        } else {
          st.rNitro = Math.min(1, st.rNitro + dtSafe * 0.14);
          st.rTargetSpeed = 256 + (motion ? Math.sin(((scene && scene.realTime) || 0) * 1.9) * 8 : 0);
        }
        st.rSpeed = motion ? lerp(st.rSpeed, st.rTargetSpeed, clamp(dtSafe * 5.5, 0, 1)) : st.rTargetSpeed;
        if (motion) {
          st.rDist += (st.rSpeed / 240) * dtSafe * 9.5;
          st.rLapTime = (st.rLapTime + dtSafe) % 120;
        }
      } else if (st.genre === 2) {
        const script = VN_SCRIPT[st.vnLineIdx % VN_SCRIPT.length];
        if (st.vnChars < script.text.length) {
          st.vnChars = Math.min(script.text.length, st.vnChars + (motion ? dtSafe * 30 : 999));
        }
      } else if (st.genre === 3) {
        const rate = idleTotalRate(st);
        if (motion) {
          st.idleBank += rate * dtSafe;
        }
        if (st.idleOfflineFlash > 0) {
          st.idleOfflineFlash = Math.max(0, st.idleOfflineFlash - dtSafe);
          if (st.idleOfflineFlash === 0 && st.idleOfflinePool === 0) {
            st.idleOfflinePool = 42600;
          }
        }
      }
    },

    triggerAction(scene, actionId) {
      const st = getGenresState(scene);
      if (actionId === 'nextGenre') {
        st.genre = (st.genre + 1) % 4;
        playSfxSafe(scene, 'tab');
        return;
      }

      if (st.genre === 0) {
        if (actionId === 'actPrimary') {
          const dmg = 11;
          if (st.fP2Hp <= 16) {
            st.fP2Hp = 94;
            st.fP2Ghost = 94;
            st.fCombo = 1;
            st.fDamagePct = 8;
          } else {
            st.fP2Ghost = Math.max(st.fP2Ghost, st.fP2Hp);
            st.fP2Hp = Math.max(6, st.fP2Hp - dmg);
            st.fCombo = Math.min(99, st.fCombo + 1);
            st.fDamagePct = Math.min(92, st.fDamagePct + 4);
          }
          st.fGhostHold = 0.18;
          st.fHitFlash = 1;
          st.fLunge = 1;
          st.fRecoil = 1;
          st.fGuardP2 = Math.max(0.15, st.fGuardP2 - 0.08);
          st.fFrameAdv = st.fCombo % 3 === 0 ? -2 : 3;
          st.fLastMove = st.fCombo % 3 === 0 ? '重斩' : '轻拳';
          st.fComboSpring.impulse(14);
          playSfxSafe(scene, 'hit', 'heavy');
        } else if (actionId === 'actSecondary') {
          st.fSuperP1 = st.fSuperP1 > 1 ? st.fSuperP1 - 1 : 3;
          st.fP2Ghost = Math.max(st.fP2Ghost, st.fP2Hp);
          st.fP2Hp = st.fP2Hp <= 22 ? 88 : Math.max(5, st.fP2Hp - 22);
          st.fGhostHold = 0.24;
          st.fSuperFlash = 1;
          st.fHitFlash = 1;
          st.fLunge = 1.25;
          st.fRecoil = 1.3;
          st.fCombo += 4;
          st.fDamagePct = Math.min(96, st.fDamagePct + 12);
          st.fFrameAdv = 5;
          st.fLastMove = '超杀';
          st.fComboSpring.impulse(18);
          playSfxSafe(scene, 'rank');
        } else if (actionId === 'toggleClean') {
          st.fFrameStrip = !st.fFrameStrip;
          playSfxSafe(scene, 'tab');
        }
        return;
      }

      if (st.genre === 1) {
        if (actionId === 'actPrimary') {
          st.rBoosting = 1.45;
          st.rNitro = Math.max(0.45, st.rNitro);
          st.rSpeed = Math.max(st.rSpeed, 294);
          playSfxSafe(scene, 'rank');
        } else if (actionId === 'actSecondary') {
          st.rSplitIdx = (st.rSplitIdx + 1) % 3;
          st.rSplitSpring.impulse(12);
          playSfxSafe(scene, 'move');
        } else if (actionId === 'toggleClean') {
          st.rShowMinimap = !st.rShowMinimap;
          playSfxSafe(scene, 'tab');
        }
        return;
      }

      if (st.genre === 2) {
        if (actionId === 'actPrimary') {
          if (st.vnHideUi) {
            st.vnHideUi = false;
            playSfxSafe(scene, 'tab');
            return;
          }
          const cur = VN_SCRIPT[st.vnLineIdx % VN_SCRIPT.length];
          if (st.vnChars < cur.text.length - 1) {
            st.vnChars = cur.text.length;
          } else {
            st.vnLineIdx = (st.vnLineIdx + 1) % VN_SCRIPT.length;
            st.vnChars = 2;
          }
          playSfxSafe(scene, 'confirm');
        } else if (actionId === 'actSecondary') {
          if (!st.vnShowChoices) {
            st.vnShowChoices = true;
            st.vnChoiceFocus = 0;
          } else if (st.vnChoiceFocus === 0) {
            st.vnChoiceFocus = 1;
            st.vnBranchTag = '誓约线';
          } else {
            st.vnShowChoices = false;
            st.vnChoiceFocus = 0;
            st.vnBranchTag = '星渊线';
          }
          playSfxSafe(scene, 'move');
        } else if (actionId === 'toggleClean') {
          st.vnHideUi = !st.vnHideUi;
          playSfxSafe(scene, 'tab');
        }
        return;
      }

      // Genre 3: Idle Incremental
      if (actionId === 'actPrimary') {
        const g = st.idleGens[st.idleSelectedGen];
        const calc = idleBatchCalc(st, g);
        if (calc.affordable) {
          st.idleBank -= calc.totalCost;
          g.owned += calc.count;
        } else {
          // Ensure demo remains interactive by topping up & granting +1
          st.idleBank += calc.totalCost * 1.25;
          st.idleBank -= calc.totalCost;
          g.owned += calc.count;
        }
        st.idlePopSpring.impulse(12);
        st.idleSelectedGen = (st.idleSelectedGen + 1) % st.idleGens.length;
        playSfxSafe(scene, 'equip');
      } else if (actionId === 'actSecondary') {
        st.idleBatchIdx = (st.idleBatchIdx + 1) % IDLE_BATCH_MODES.length;
        st.idlePopSpring.impulse(8);
        playSfxSafe(scene, 'tab');
      } else if (actionId === 'toggleClean') {
        const bonus = st.idleOfflinePool > 0 ? st.idleOfflinePool : 42600;
        st.idleBank += bonus;
        st.idleOfflinePool = 0;
        st.idleOfflineFlash = 2.4;
        st.idlePopSpring.impulse(14);
        playSfxSafe(scene, 'rank');
      }
    },

    getLayoutBoxes(scene) {
      const L = computeGenresLayout(scene);
      if (L.dead) {
        return [
          makeBox('genresDeadWall', L.safe.x, L.safe.y, L.safe.w, L.safe.h, {
            role: 'panel', critical: true, focusable: true, zoneLabel: `反例 · 杂乱灰盒 (${GENRE_NAMES[L.genre]})`,
          }),
        ];
      }

      if (L.genre === 0) {
        const boxes = [
          makeBox('fightP1Bar', L.p1Bar.x, L.p1Bar.y, L.p1Bar.w, L.p1Bar.h, {
            role: 'hud', critical: true, focusable: true,
            focusNeighbors: { up: 'fightSuperP1', down: 'fightSuperP1', left: 'fightP2Bar', right: 'fightP2Bar' },
            zoneLabel: 'P1 镜像残影血条与防御槽',
          }),
          makeBox('fightTimer', L.timer.x, L.timer.y, L.timer.w, L.timer.h, {
            role: 'hud', critical: true, focusable: false, zoneLabel: '居中 99 秒回合倒计时',
          }),
          makeBox('fightP2Bar', L.p2Bar.x, L.p2Bar.y, L.p2Bar.w, L.p2Bar.h, {
            role: 'hud', critical: true, focusable: true,
            focusNeighbors: { up: 'fightSuperP2', down: 'fightSuperP2', left: 'fightP1Bar', right: 'fightP1Bar' },
            zoneLabel: 'P2 镜像残影血条与防御槽',
          }),
          makeBox('fightCombo', L.combo.x, L.combo.y, L.combo.w, L.combo.h, {
            role: 'hud', critical: true, focusable: false, zoneLabel: '侧翼连段与补正播报',
          }),
          makeBox('fightSuperP1', L.superP1.x, L.superP1.y, L.superP1.w, L.superP1.h, {
            role: 'hud', critical: true, focusable: true,
            focusNeighbors: L.strip
              ? { up: 'fightP1Bar', down: 'fightFrameStrip', left: 'fightSuperP2', right: 'fightSuperP2' }
              : { up: 'fightP1Bar', down: 'fightP1Bar', left: 'fightSuperP2', right: 'fightSuperP2' },
            zoneLabel: 'P1 底部超杀能量槽',
          }),
          makeBox('fightSuperP2', L.superP2.x, L.superP2.y, L.superP2.w, L.superP2.h, {
            role: 'hud', critical: true, focusable: true,
            focusNeighbors: L.strip
              ? { up: 'fightP2Bar', down: 'fightFrameStrip', left: 'fightSuperP1', right: 'fightSuperP1' }
              : { up: 'fightP2Bar', down: 'fightP2Bar', left: 'fightSuperP1', right: 'fightSuperP1' },
            zoneLabel: 'P2 底部超杀能量槽',
          }),
        ];
        if (L.strip) {
          boxes.push(makeBox('fightFrameStrip', L.strip.x, L.strip.y, L.strip.w, L.strip.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: { up: 'fightSuperP1', down: 'fightP1Bar', left: 'fightSuperP1', right: 'fightSuperP2' },
            zoneLabel: '训练帧数优势与指令带',
          }));
        }
        return boxes;
      }

      if (L.genre === 1) {
        const boxes = [
          makeBox('racePosLap', L.posLap.x, L.posLap.y, L.posLap.w, L.posLap.h, {
            role: 'hud', critical: true, focusable: true,
            focusNeighbors: L.minimap
              ? { up: 'raceMinimap', down: 'raceMinimap', left: 'raceSplitPill', right: 'raceSplitPill' }
              : { up: 'raceTacho', down: 'raceTacho', left: 'raceSplitPill', right: 'raceSplitPill' },
            zoneLabel: '左上排名与圈数卡',
          }),
          makeBox('raceSplitPill', L.splitPill.x, L.splitPill.y, L.splitPill.w, L.splitPill.h, {
            role: 'hud', critical: true, focusable: true,
            focusNeighbors: { up: 'raceTacho', down: 'raceTacho', left: 'racePosLap', right: 'raceTacho' },
            zoneLabel: '检查点分段差值胶囊',
          }),
        ];
        if (L.minimap) {
          boxes.push(makeBox('raceMinimap', L.minimap.x, L.minimap.y, L.minimap.w, L.minimap.h, {
            role: 'hud', critical: true, focusable: true,
            focusNeighbors: { up: 'racePosLap', down: 'racePosLap', left: 'raceTacho', right: 'raceTacho' },
            zoneLabel: '左下赛道样条小地图',
          }));
        }
        boxes.push(makeBox('raceTacho', L.tacho.x, L.tacho.y, L.tacho.w, L.tacho.h, {
          role: 'action', critical: true, focusable: true,
          focusNeighbors: L.minimap
            ? { up: 'raceSplitPill', down: 'raceSplitPill', left: 'raceMinimap', right: 'raceMinimap' }
            : { up: 'raceSplitPill', down: 'racePosLap', left: 'racePosLap', right: 'raceSplitPill' },
          zoneLabel: '右下转速表·档位时速·氮气槽',
        }));
        return boxes;
      }

      if (L.genre === 2) {
        if (L.hideUi && L.restorePill) {
          return [
            makeBox('vnRestorePill', L.restorePill.x, L.restorePill.y, L.restorePill.w, L.restorePill.h, {
              role: 'action', critical: true, focusable: true,
              focusNeighbors: { up: null, down: null, left: null, right: null },
              zoneLabel: '隐藏 UI 赏 CG 恢复胶囊',
            }),
          ];
        }
        const boxes = [];
        if (L.choiceA && L.choiceB) {
          boxes.push(
            makeBox('vnChoiceA', L.choiceA.x, L.choiceA.y, L.choiceA.w, L.choiceA.h, {
              role: 'action', critical: true, focusable: true,
              focusNeighbors: { up: 'vnQuickStrip', down: 'vnChoiceB', left: null, right: null },
              zoneLabel: '剧情分支选项 A',
            }),
            makeBox('vnChoiceB', L.choiceB.x, L.choiceB.y, L.choiceB.w, L.choiceB.h, {
              role: 'action', critical: true, focusable: true,
              focusNeighbors: { up: 'vnChoiceA', down: 'vnDialogueBox', left: null, right: null },
              zoneLabel: '剧情分支选项 B',
            })
          );
        }
        boxes.push(
          makeBox('vnDialogueBox', L.dlgBox.x, L.dlgBox.y, L.dlgBox.w, L.dlgBox.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: L.choiceB
              ? { up: 'vnChoiceB', down: 'vnQuickStrip', left: null, right: null }
              : { up: 'vnQuickStrip', down: 'vnQuickStrip', left: null, right: null },
            zoneLabel: '底部名牌打字机对话框',
          }),
          makeBox('vnQuickStrip', L.quickStrip.x, L.quickStrip.y, L.quickStrip.w, L.quickStrip.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: L.choiceA
              ? { up: 'vnDialogueBox', down: 'vnChoiceA', left: null, right: null }
              : { up: 'vnDialogueBox', down: 'vnDialogueBox', left: null, right: null },
            zoneLabel: 'VN 极简快捷工具条',
          })
        );
        return boxes;
      }

      // Genre 3: Idle Incremental
      return [
        makeBox('idleHeader', L.header.x, L.header.y, L.header.w, L.header.h, {
          role: 'hud', critical: true, focusable: false, zoneLabel: '顶部大数每秒产出与离线收益看板',
        }),
        makeBox('idleBatchBar', L.batchBar.x, L.batchBar.y, L.batchBar.w, L.batchBar.h, {
          role: 'action', critical: true, focusable: true,
          focusNeighbors: { up: 'idleMilestone', down: 'idleGenList', left: null, right: null },
          zoneLabel: '全局批量倍率切换栏 (×1/×10/×100/MAX)',
        }),
        makeBox('idleGenList', L.genList.x, L.genList.y, L.genList.w, L.genList.h, {
          role: 'panel', critical: true, focusable: true,
          focusNeighbors: { up: 'idleBatchBar', down: 'idleMilestone', left: null, right: null },
          zoneLabel: '四级产能设施升级矩阵',
        }),
        makeBox('idleMilestone', L.milestone.x, L.milestone.y, L.milestone.w, L.milestone.h, {
          role: 'action', critical: true, focusable: true,
          focusNeighbors: { up: 'idleGenList', down: 'idleBatchBar', left: null, right: null },
          zoneLabel: '里程碑倍率与离线收益领取条',
        }),
      ];
    },

    render(scene, ctx) {
      const th = getThemeSafe(scene);
      const acc = themeAccents(th);
      const st = getGenresState(scene);
      const L = computeGenresLayout(scene);
      const motion = effectiveMotion(scene);
      const t = (scene && scene.realTime) || 0;

      ctx.save();

      // ----- OFF MODE (Anti-pattern for all 4 genres) -----
      if (L.dead) {
        drawBackdropSafe(scene, ctx, 'dungeon');
        const s = L.safe;
        ctx.fillStyle = 'rgba(54,58,69,0.92)';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = '#6c7282';
        ctx.lineWidth = 2;
        ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
        ctx.textAlign = 'left';
        ctx.font = `800 12px ${FONT_STACK}`;
        ctx.fillStyle = '#d4d8e2';
        ctx.fillText(clipText(ctx, `反例 · ${GENRE_NAMES[st.genre]} 未对齐平铺灰盒`, s.w - 20), s.x + 10, s.y + 22);

        ctx.font = `600 11px ${FONT_STACK}`;
        ctx.fillStyle = '#a4aab8';
        const antiLines = [
          [
            '• 血条不对称且无残影延迟，受击扣血瞬间消失无法判断连段伤害',
            '• 角色交锋区被大字弹窗遮挡，无超杀分级格与帧数优势提示',
            'P1 HP: ' + Math.round(st.fP1Hp) + '   |   P2 HP: ' + Math.round(st.fP2Hp) + '   |   COMBO: ' + st.fCombo,
          ],
          [
            '• 仪表盘堆在屏幕正中央挡住前方弯道顶点视野（中心遮挡 >45%）',
            '• 无 RPM 红线换挡提示、无赛道小地图、无分段差值色彩语义',
            'SPEED: ' + Math.round(st.rSpeed) + ' km/h   LAP 2/3   POS 2/8',
          ],
          [
            '• 纯不透明厚灰板盖满半屏，无角色立绘明暗焦点，无隐藏 UI 赏 CG 键',
            '• 缺少 Skip 仅跳过已读护栏与快捷回看工具条',
            VN_SCRIPT[st.vnLineIdx % VN_SCRIPT.length].text,
          ],
          [
            '• 未做等宽数字缩写（1480000.000000/s）数字疯狂抖动换行',
            '• 无 ×1/×10/×100/MAX 批量切换，点 100 下升级点到手酸',
            '星尘: ' + Math.round(st.idleBank) + ' | 设施1/2/3/4 全混排无倍率里程碑',
          ],
        ][st.genre];

        let ly = s.y + 46;
        for (const msg of antiLines) {
          const wrapped = wrapLines(ctx, msg, s.w - 22, 3);
          for (const ln of wrapped) {
            ctx.fillText(ln, s.x + 11, ly);
            ly += 17;
          }
          ly += 8;
        }
        ctx.restore();
        return;
      }

      // ================================================================
      // SUB-MODE 0: FIGHTING (格斗竞技)
      // ================================================================
      if (st.genre === 0) {
        drawBackdropSafe(scene, ctx, 'dungeon');

        // Arena floor band & duelists in unobstructed center stage
        const stageMidY = Math.round((L.p1Bar.y + L.p1Bar.h + L.superP1.y) * 0.56);
        const floorY = stageMidY + (L.portrait ? 34 : 26);

        ctx.fillStyle = acc.isLight ? 'rgba(92,58,33,0.22)' : 'rgba(8,12,24,0.48)';
        ctx.fillRect(0, floorY, L.sz.w, 6);

        // Super Flash radial dramatic lines
        if (st.fSuperFlash > 0.05) {
          ctx.save();
          ctx.strokeStyle = acc.gold;
          ctx.globalAlpha = st.fSuperFlash * 0.45;
          ctx.lineWidth = 2;
          const cx = L.sz.w * 0.5, cy = stageMidY;
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2 + t * 2;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 28);
            ctx.lineTo(cx + Math.cos(a) * 240, cy + Math.sin(a) * 160);
            ctx.stroke();
          }
          ctx.restore();
        }

        const pScale = L.portrait ? 3 : 4;
        const p1X = Math.round(L.sz.w * (L.portrait ? 0.34 : 0.38) + st.fLunge * 22);
        const p2X = Math.round(L.sz.w * (L.portrait ? 0.68 : 0.62) + st.fRecoil * 18);
        const duelistY = floorY - (L.portrait ? 30 : 38);

        // Ground shadows
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath(); ctx.ellipse(p1X, floorY + 2, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(p2X, floorY + 2, 24, 6, 0, 0, Math.PI * 2); ctx.fill();

        // P1 Knight
        drawPaperdollSafe(scene, ctx, p1X, duelistY, pScale, {
          facing: 1,
          pose: st.fLunge > 0.25 ? 'attack' : 'idle',
          capeColor: '#3b5dc9',
          armorTint: '#68e8ff',
          equipped: { helm: 'helm_astral', armor: 'armor_astral', cape: 'cape_crimson', mainhand: 'sword', offhand: 'shield' },
        });

        // P2 Crimson Rival
        ctx.save();
        if (st.fHitFlash > 0.35) {
          ctx.globalAlpha = 0.72;
        }
        drawPaperdollSafe(scene, ctx, p2X, duelistY, pScale, {
          facing: -1,
          pose: 'idle',
          capeColor: '#b13e53',
          armorTint: '#5d275d',
          equipped: { helm: 'helm_iron', armor: 'armor_obsidian', cape: 'cape_crimson', mainhand: 'sword' },
        });
        ctx.restore();

        // Hit spark burst between duelists
        if (st.fHitFlash > 0.1) {
          const hx = Math.round((p1X + p2X) * 0.52);
          const hy = duelistY - 4;
          ctx.save();
          ctx.strokeStyle = '#fff3b0';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(hx, hy, 10 + (1 - st.fHitFlash) * 24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(hx - 14, hy - 2, 28, 4);
          ctx.fillRect(hx - 2, hy - 14, 4, 28);
          ctx.restore();
        }

        // Top Mirrored P1 Lifebar (drains toward center -> anchor right!)
        const P1 = L.p1Bar;
        drawPanelSafe(scene, ctx, P1.x, P1.y, P1.w, P1.h, 'normal');
        ctx.textAlign = 'left';
        ctx.font = `900 ${L.portrait ? 9.5 : 11}px ${FONT_STACK}`;
        ctx.fillStyle = acc.text;
        ctx.fillText(clipText(ctx, '星辉骑士', P1.w - 44), P1.x + 8, P1.y + 15);
        // Round win pips near center
        ctx.textAlign = 'right';
        ctx.fillStyle = acc.gold;
        ctx.fillText('● ○', P1.x + P1.w - 8, P1.y + 15);
        drawMirroredBar(scene, ctx, P1.x + 8, P1.y + 20, P1.w - 16, 11, st.fP1Hp / 100, st.fP1Ghost / 100, th.hp, th.hpHi, true);
        // Guard bar
        drawMirroredBar(scene, ctx, P1.x + 8, P1.y + 35, P1.w - 16, 5, st.fGuardP1, 0, th.mp, th.mpHi, true);

        // Top Center 99 Timer
        const TM = L.timer;
        drawPanelSafe(scene, ctx, TM.x, TM.y, TM.w, TM.h, 'normal');
        ctx.textAlign = 'center';
        ctx.font = `900 ${L.portrait ? 17 : 20}px ${MONO_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText(String(Math.ceil(st.fTimer)).padStart(2, '0'), TM.x + TM.w / 2, TM.y + 29);
        ctx.font = `800 8.5px ${FONT_STACK}`;
        ctx.fillStyle = acc.muted;
        ctx.fillText('R2', TM.x + TM.w / 2, TM.y + 42);

        // Top Mirrored P2 Lifebar (drains toward center -> anchor left!)
        const P2 = L.p2Bar;
        drawPanelSafe(scene, ctx, P2.x, P2.y, P2.w, P2.h, 'normal');
        ctx.textAlign = 'right';
        ctx.font = `900 ${L.portrait ? 9.5 : 11}px ${FONT_STACK}`;
        ctx.fillStyle = acc.text;
        ctx.fillText(clipText(ctx, '赤甲统领', P2.w - 44), P2.x + P2.w - 8, P2.y + 15);
        ctx.textAlign = 'left';
        ctx.fillStyle = acc.gold;
        ctx.fillText('○ ●', P2.x + 8, P2.y + 15);
        drawMirroredBar(scene, ctx, P2.x + 8, P2.y + 20, P2.w - 16, 11, st.fP2Hp / 100, st.fP2Ghost / 100, th.bossHp || th.hp, th.bossHpHi || th.hpHi, false);
        drawMirroredBar(scene, ctx, P2.x + 8, P2.y + 35, P2.w - 16, 5, st.fGuardP2, 0, th.mp, th.mpHi, false);

        // Side Wing Combo Callout (cleanly left-wing, never covers fighters!)
        const CB = L.combo;
        const cScale = clamp(st.fComboSpring.value, 0.9, 1.15);
        drawPanelSafe(scene, ctx, CB.x, CB.y, CB.w, CB.h, 'normal', cScale);
        ctx.textAlign = 'left';
        ctx.font = `900 ${L.portrait ? 12 : 14}px ${MONO_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText(clipText(ctx, `${st.fCombo} HIT · ${st.fDamagePct}%`, CB.w - 12), CB.x + 7, CB.y + 20);
        ctx.font = `800 9.5px ${FONT_STACK}`;
        ctx.fillStyle = acc.cyan;
        ctx.fillText(clipText(ctx, st.fSuperFlash > 0.1 ? 'SUPER ART!' : 'COUNTER · 连段补正', CB.w - 12), CB.x + 7, CB.y + 36);

        // Bottom Mirrored Super Arts Meters
        const renderSuper = (box, stocks, label, alignRight) => {
          drawPanelSafe(scene, ctx, box.x, box.y, box.w, box.h, 'normal');
          const segGap = 4;
          const labelW = L.portrait ? 54 : 70;
          const barAreaW = Math.max(36, box.w - labelW - 16);
          const segW = Math.floor((barAreaW - segGap * 2) / 3);
          const startX = alignRight ? (box.x + 8) : (box.x + box.w - 8 - barAreaW);

          ctx.font = `900 ${L.portrait ? 9.5 : 10.5}px ${MONO_STACK}`;
          ctx.textAlign = alignRight ? 'right' : 'left';
          ctx.fillStyle = stocks >= 3 ? acc.gold : acc.cyan;
          ctx.fillText(`${label} ${stocks}/3`, alignRight ? (box.x + box.w - 8) : (box.x + 8), box.y + Math.round(box.h * 0.65));

          for (let i = 0; i < 3; i++) {
            const filled = alignRight ? (i >= 3 - stocks) : (i < stocks);
            const sx = startX + i * (segW + segGap);
            const sy = box.y + Math.round((box.h - 10) / 2);
            ctx.fillStyle = filled ? (stocks >= 3 ? acc.gold : acc.cyan) : th.slotBg;
            ctx.fillRect(sx, sy, segW, 10);
            ctx.strokeStyle = th.outline;
            ctx.lineWidth = 1;
            ctx.strokeRect(sx + 0.5, sy + 0.5, segW - 1, 9);
          }
        };
        renderSuper(L.superP1, st.fSuperP1, 'SUPER', false);
        renderSuper(L.superP2, st.fSuperP2, 'SUPER', true);

        // Optional Training Frame-Advantage Strip
        if (L.strip) {
          const FS = L.strip;
          drawPanelSafe(scene, ctx, FS.x, FS.y, FS.w, FS.h, 'slot');
          const advSign = st.fFrameAdv >= 0 ? '+' : '';
          const advCol = st.fFrameAdv >= 0 ? acc.up : acc.down;
          const midY = FS.y + Math.round(FS.h / 2) + 4;
          ctx.textAlign = 'left';
          ctx.font = `900 ${L.portrait ? 11 : 10}px ${FONT_STACK}`;
          ctx.fillStyle = advCol;
          ctx.fillText(`${st.fLastMove} ${advSign}${st.fFrameAdv}f ${st.fFrameAdv >= 0 ? '帧优' : '负帧'}`, FS.x + 8, midY);

          // Startup / Active / Recovery frame bar pips
          const pipCount = L.portrait ? 12 : 18;
          const pipStart = FS.x + (L.portrait ? 98 : 122);
          const pipEnd = FS.x + FS.w - (L.portrait ? 54 : 88);
          const pipW = Math.max(4, Math.floor((pipEnd - pipStart) / pipCount) - 2);
          const pipH = L.portrait ? 14 : 10;
          const pipY = FS.y + Math.round((FS.h - pipH) / 2);
          if (pipEnd > pipStart + 24) {
            for (let i = 0; i < pipCount; i++) {
              const px = pipStart + i * (pipW + 2);
              ctx.fillStyle = i < 4 ? acc.cyan : (i < 7 ? acc.down : (i < 13 ? acc.up : acc.chipBg));
              ctx.fillRect(px, pipY, pipW, pipH);
            }
          }
          ctx.textAlign = 'right';
          ctx.font = `700 ${L.portrait ? 9.5 : 9}px ${FONT_STACK}`;
          ctx.fillStyle = acc.muted;
          ctx.fillText('[H] 藏帧条', FS.x + FS.w - 8, midY);
        }

        ctx.restore();
        return;
      }

      // ================================================================
      // SUB-MODE 1: RACING (竞速街机 · >75% 中心清朗视野)
      // ================================================================
      if (st.genre === 1) {
        const W = L.sz.w, H = L.sz.h;
        const horizon = Math.round(H * 0.40);

        // Sky gradient
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
        if (acc.isLight) {
          skyGrad.addColorStop(0, '#4f8fba');
          skyGrad.addColorStop(1, '#f3d9a4');
        } else {
          skyGrad.addColorStop(0, '#090d20');
          skyGrad.addColorStop(1, '#251a48');
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, W, horizon);

        // Distant sunset / horizon sun
        ctx.fillStyle = acc.isLight ? '#fff3c4' : '#ff6b6b';
        ctx.beginPath();
        ctx.arc(W * 0.5, horizon - 6, L.portrait ? 26 : 36, Math.PI, 0);
        ctx.fill();

        // Mountain silhouette
        ctx.fillStyle = acc.isLight ? '#5c6b73' : '#181433';
        ctx.beginPath();
        ctx.moveTo(0, horizon);
        for (let x = 0; x <= W; x += 28) {
          const peak = 10 + Math.abs(Math.sin(x * 0.025 + 1.2) * 18);
          ctx.lineTo(x, horizon - peak);
        }
        ctx.lineTo(W, horizon);
        ctx.closePath();
        ctx.fill();

        // Pseudo-3D perspective scrolling road
        const curve = Math.sin(st.rDist * 0.22) * (L.portrait ? 38 : 68);
        const stripCount = 46;
        const roadH = H - horizon;
        for (let i = 0; i < stripCount; i++) {
          const z0 = i / stripCount;
          const z1 = (i + 1) / stripCount;
          const y0 = horizon + Math.round(Math.pow(z0, 1.55) * roadH);
          const y1 = horizon + Math.round(Math.pow(z1, 1.55) * roadH) + 1;
          const sh = Math.max(1, y1 - y0);

          const depth = 1 / Math.max(0.06, z1);
          const band = Math.floor(depth * 1.4 + st.rDist) % 2 === 0;

          // Grass/verge
          ctx.fillStyle = acc.isLight
            ? (band ? '#78a65a' : '#659148')
            : (band ? '#132836' : '#0f1f2b');
          ctx.fillRect(0, y0, W, sh);

          const center = W * 0.5 + curve * Math.pow(1 - z1, 2);
          const halfW = (L.portrait ? W * 0.44 : W * 0.36) * (0.10 + 0.90 * Math.pow(z1, 1.15));
          const curbW = Math.max(3, halfW * 0.09);

          // Red/White rumble curbs
          ctx.fillStyle = band ? '#ef476f' : '#f5f7ff';
          ctx.fillRect(Math.round(center - halfW - curbW), y0, Math.round(curbW), sh);
          ctx.fillRect(Math.round(center + halfW), y0, Math.round(curbW), sh);

          // Asphalt road
          ctx.fillStyle = band ? '#2b3040' : '#232836';
          ctx.fillRect(Math.round(center - halfW), y0, Math.round(halfW * 2), sh);

          // Center dashed lanes
          if (band) {
            const laneW = Math.max(2, halfW * 0.03);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(Math.round(center - laneW / 2), y0, Math.round(laneW), sh);
          }
        }

        // Rival car ahead on horizon
        const rivalZ = 0.36 + (motion ? Math.sin(t * 1.4) * 0.04 : 0);
        const rivalY = horizon + Math.round(Math.pow(rivalZ, 1.55) * roadH);
        const rivalX = Math.round(W * 0.5 + curve * Math.pow(1 - rivalZ, 2) - 24);
        ctx.fillStyle = '#ef476f';
        ctx.fillRect(rivalX - 14, rivalY - 10, 28, 12);
        ctx.fillStyle = '#181c28';
        ctx.fillRect(rivalX - 10, rivalY - 14, 20, 5);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(rivalX - 12, rivalY - 5, 5, 3);
        ctx.fillRect(rivalX + 7, rivalY - 5, 5, 3);

        // Player Pixel Sports Car (bottom center, cleanly between minimap and tachometer!)
        const carX = Math.round(W * 0.5 + (motion ? Math.sin(t * 4.8) * 2 : 0));
        const carY = H - (L.portrait ? 112 : 46);
        // Nitro speed streaks
        if (st.rBoosting > 0.05) {
          ctx.save();
          ctx.strokeStyle = 'rgba(102, 240, 255, 0.55)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(W * 0.5 + Math.cos(ang) * 90, H * 0.45 + Math.sin(ang) * 60);
            ctx.lineTo(W * 0.5 + Math.cos(ang) * 260, H * 0.45 + Math.sin(ang) * 180);
            ctx.stroke();
          }
          ctx.restore();
        }
        // Car shadow & chassis
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(carX - 30, carY + 12, 60, 8);
        ctx.fillStyle = '#141926';
        ctx.fillRect(carX - 28, carY + 2, 10, 14);
        ctx.fillRect(carX + 18, carY + 2, 10, 14);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(carX - 24, carY - 6, 48, 18);
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(carX - 18, carY - 14, 36, 9);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(carX - 14, carY - 12, 28, 6);
        // Rear spoiler + twin tail lights
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(carX - 26, carY - 10, 52, 4);
        ctx.fillStyle = '#ff3355';
        ctx.fillRect(carX - 21, carY + 1, 9, 4);
        ctx.fillRect(carX + 12, carY + 1, 9, 4);
        // Nitro exhaust flame
        if (st.rBoosting > 0.05) {
          const fl = 10 + (motion ? Math.sin(t * 40) * 5 : 0);
          ctx.fillStyle = '#66f0ff';
          ctx.fillRect(carX - 10, carY + 11, 6, fl);
          ctx.fillRect(carX + 4, carY + 11, 6, fl);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(carX - 8, carY + 11, 2, fl * 0.6);
          ctx.fillRect(carX + 6, carY + 11, 2, fl * 0.6);
        }

        // --- Peripheral HUD: Top-Left POS & LAP ---
        const PL = L.posLap;
        drawPanelSafe(scene, ctx, PL.x, PL.y, PL.w, PL.h, 'normal');
        ctx.textAlign = 'left';
        ctx.font = `900 ${L.portrait ? 12 : 13.5}px ${MONO_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText('POS 2/8', PL.x + 8, PL.y + 19);
        ctx.textAlign = 'right';
        ctx.font = `800 ${L.portrait ? 10.5 : 11.5}px ${MONO_STACK}`;
        ctx.fillStyle = acc.cyan;
        ctx.fillText('LAP 2/3', PL.x + PL.w - 8, PL.y + 19);

        ctx.textAlign = 'left';
        ctx.font = `700 10px ${MONO_STACK}`;
        ctx.fillStyle = acc.muted;
        const mins = Math.floor(st.rLapTime / 60);
        const secs = (st.rLapTime % 60).toFixed(2).padStart(5, '0');
        ctx.fillText(`TIME 0${mins}:${secs}`, PL.x + 8, PL.y + 36);

        // --- Peripheral HUD: Top-Center/Right Checkpoint Split Delta Pill ---
        const SP = L.splitPill;
        const splits = [
          { txt: '-0.42s ▲', col: acc.up },
          { txt: '-0.89s ▲ PB', col: acc.cyan },
          { txt: '+0.18s ▼', col: acc.down },
        ];
        const spInfo = splits[st.rSplitIdx % splits.length];
        drawPanelSafe(scene, ctx, SP.x, SP.y, SP.w, SP.h, 'normal', clamp(st.rSplitSpring.value, 0.92, 1.08));
        ctx.textAlign = 'center';
        ctx.font = `900 11px ${MONO_STACK}`;
        ctx.fillStyle = spInfo.col;
        ctx.fillText(spInfo.txt, SP.x + SP.w / 2, SP.y + 17);

        // --- Peripheral HUD: Bottom-Left Compact Mini Track Loop ---
        if (L.minimap) {
          const MM = L.minimap;
          drawPanelSafe(scene, ctx, MM.x, MM.y, MM.w, MM.h, 'normal');
          const mcx = MM.x + MM.w * 0.5;
          const mcy = MM.y + MM.h * 0.54;
          const rx = MM.w * 0.34;
          const ry = MM.h * 0.28;
          ctx.save();
          ctx.strokeStyle = acc.muted;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(mcx, mcy, rx, ry, -0.18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = acc.text;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          // Player & Rival dots orbiting track loop
          const pAng = (st.rDist * 0.12) % (Math.PI * 2);
          const rAng = pAng + 0.55;
          const ptOnTrack = (a) => {
            const lx = Math.cos(a) * rx;
            const ly = Math.sin(a) * ry;
            const cos = Math.cos(-0.18), sin = Math.sin(-0.18);
            return { x: mcx + lx * cos - ly * sin, y: mcy + lx * sin + ly * cos };
          };
          const rp = ptOnTrack(rAng);
          ctx.fillStyle = acc.down;
          ctx.beginPath(); ctx.arc(rp.x, rp.y, 3.2, 0, Math.PI * 2); ctx.fill();
          const pp = ptOnTrack(pAng);
          ctx.fillStyle = acc.cyan;
          ctx.beginPath(); ctx.arc(pp.x, pp.y, 4.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          ctx.textAlign = 'left';
          ctx.font = `800 8.5px ${FONT_STACK}`;
          ctx.fillStyle = acc.muted;
          ctx.fillText('星港环道', MM.x + 7, MM.y + 13);
        }

        // --- Peripheral HUD: Bottom-Right Tachometer RPM Arc + Gear/Speed + NITRO ---
        const TC = L.tacho;
        drawPanelSafe(scene, ctx, TC.x, TC.y, TC.w, TC.h, 'normal');

        const rpmFrac = clamp((st.rSpeed - 120) / 210, 0.2, 0.98);
        const arcCx = TC.x + (L.portrait ? 34 : 42);
        const arcCy = TC.y + (L.portrait ? 40 : 44);
        const arcR = L.portrait ? 22 : 27;

        // Track arc background
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = 5;
        ctx.strokeStyle = th.slotBg;
        ctx.beginPath();
        ctx.arc(arcCx, arcCy, arcR, Math.PI * 0.78, Math.PI * 2.15);
        ctx.stroke();

        // Active RPM sweep
        const endAng = Math.PI * 0.78 + (Math.PI * 1.37) * rpmFrac;
        ctx.strokeStyle = rpmFrac > 0.82 ? acc.down : (rpmFrac > 0.65 ? acc.amber : acc.cyan);
        ctx.beginPath();
        ctx.arc(arcCx, arcCy, arcR, Math.PI * 0.78, endAng);
        ctx.stroke();

        // Redline zone tick
        ctx.strokeStyle = acc.down;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(arcCx, arcCy, arcR + 4, Math.PI * 1.88, Math.PI * 2.15);
        ctx.stroke();
        ctx.restore();

        const gear = st.rSpeed >= 290 ? 6 : 5;
        ctx.textAlign = 'center';
        ctx.font = `900 ${L.portrait ? 15 : 18}px ${MONO_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText(`${gear}档`, arcCx, arcCy + 5);
        ctx.font = `700 8px ${MONO_STACK}`;
        ctx.fillStyle = acc.muted;
        ctx.fillText('RPM', arcCx, arcCy + 16);

        // Giant bold tabular speed + NITRO bar on right side of tacho card
        const rightX = TC.x + (L.portrait ? 64 : 78);
        const rightW = TC.x + TC.w - rightX - 8;
        ctx.textAlign = 'right';
        ctx.font = `900 ${L.portrait ? 18 : 22}px ${MONO_STACK}`;
        ctx.fillStyle = st.rBoosting > 0.05 ? acc.cyan : acc.text;
        ctx.fillText(String(Math.round(st.rSpeed)), TC.x + TC.w - 8, TC.y + 28);
        ctx.font = `800 9.5px ${MONO_STACK}`;
        ctx.fillStyle = acc.muted;
        ctx.fillText('km/h', TC.x + TC.w - 8, TC.y + 41);

        // NITRO label & bar
        ctx.textAlign = 'left';
        ctx.font = `900 9px ${MONO_STACK}`;
        ctx.fillStyle = st.rBoosting > 0.05 ? acc.gold : acc.cyan;
        ctx.fillText('NITRO', rightX, TC.y + TC.h - 21);
        drawBarSafe(scene, ctx, rightX, TC.y + TC.h - 17, rightW, 8, st.rNitro, 0, 0, st.rBoosting > 0.05 ? acc.gold : th.mp, th.mpHi);

        ctx.restore();
        return;
      }

      // ================================================================
      // SUB-MODE 2: VISUAL NOVEL (视觉小说 · 双立绘明暗焦点 · 隐藏UI赏CG)
      // ================================================================
      if (st.genre === 2) {
        drawBackdropSafe(scene, ctx, 'title');

        const script = VN_SCRIPT[st.vnLineIdx % VN_SCRIPT.length];
        const bustScale = L.portrait ? 4 : 5;
        const bustBaseY = L.hideUi
          ? Math.round(L.sz.h * 0.72)
          : Math.round(L.dlgBox.y + 12);

        const leftLit = script.speaker === 0;
        const rightLit = script.speaker === 1;

        // Draw listener behind, speaker stepped slightly forward & brighter
        const leftX = Math.round(L.sz.w * (L.portrait ? 0.27 : 0.26) + (leftLit ? 6 : 0));
        const rightX = Math.round(L.sz.w * (L.portrait ? 0.73 : 0.74) - (rightLit ? 6 : 0));

        if (leftLit) {
          drawVNBust(ctx, rightX, bustBaseY, bustScale * 0.92, 'knight', false, t, motion);
          drawVNBust(ctx, leftX, bustBaseY, bustScale * 1.04, 'saint', true, t, motion);
        } else {
          drawVNBust(ctx, leftX, bustBaseY, bustScale * 0.92, 'saint', false, t, motion);
          drawVNBust(ctx, rightX, bustBaseY, bustScale * 1.04, 'knight', true, t, motion);
        }

        // Hide-UI CG Appreciation mode: ONLY show tiny corner restore pill
        if (L.hideUi && L.restorePill) {
          const R = L.restorePill;
          drawPill(ctx, R.x, R.y, R.w, R.h, acc.panelAlphaBg, acc.cyan, 6);
          ctx.textAlign = 'center';
          ctx.font = `800 ${L.portrait ? 11.5 : 10.5}px ${FONT_STACK}`;
          ctx.fillStyle = acc.text;
          ctx.fillText('[H] 恢复UI', R.x + R.w / 2, R.y + Math.round(R.h / 2) + 4);
          ctx.restore();
          return;
        }

        // Center non-overlapping 2-Choice Story Cards
        if (L.choiceA && L.choiceB) {
          const choices = [
            { box: L.choiceA, label: '✦ 信任星象预言（星渊线）', idx: 0 },
            { box: L.choiceB, label: '⚔ 正面斩开封锁（誓约线）', idx: 1 },
          ];
          for (const ch of choices) {
            const focused = st.vnChoiceFocus === ch.idx;
            drawPanelSafe(scene, ctx, ch.box.x, ch.box.y, ch.box.w, ch.box.h, 'normal');
            if (focused) {
              ctx.fillStyle = acc.isLight ? 'rgba(14,77,100,0.12)' : 'rgba(102,240,255,0.14)';
              ctx.fillRect(ch.box.x + 3, ch.box.y + 3, ch.box.w - 6, ch.box.h - 6);
            }
            ctx.textAlign = 'center';
            ctx.font = `900 ${L.portrait ? 11.5 : 11.5}px ${FONT_STACK}`;
            ctx.fillStyle = focused ? acc.gold : acc.text;
            ctx.fillText(clipText(ctx, ch.label, ch.box.w - 16), ch.box.x + ch.box.w / 2, ch.box.y + Math.round(ch.box.h / 2) + 4);
            if (focused) drawGlideCursorSafe(scene, ctx, ch.box);
          }
        }

        // Bottom High-Contrast Nameplate Dialogue Panel
        const D = L.dlgBox;
        ctx.save();
        ctx.globalAlpha = 0.94;
        drawPanelSafe(scene, ctx, D.x, D.y, D.w, D.h, 'normal');
        ctx.restore();

        // Nameplate chip at top-left inside dialogue box
        const nameW = Math.min(148, D.w - 24);
        drawPill(ctx, D.x + 10, D.y + 8, nameW, 19, acc.chipBg, leftLit ? acc.cyan : acc.amber, 4);
        ctx.textAlign = 'left';
        ctx.font = `900 11px ${FONT_STACK}`;
        ctx.fillStyle = leftLit ? acc.cyan : acc.amber;
        ctx.fillText(clipText(ctx, script.name, nameW - 12), D.x + 16, D.y + 21);

        if (st.vnBranchTag) {
          ctx.textAlign = 'right';
          ctx.font = `800 9.5px ${FONT_STACK}`;
          ctx.fillStyle = acc.gold;
          ctx.fillText(`路线：${st.vnBranchTag}`, D.x + D.w - 12, D.y + 21);
        }

        // Typewriter story text
        ctx.textAlign = 'left';
        ctx.font = `600 ${L.portrait ? 11 : 12}px ${FONT_STACK}`;
        ctx.fillStyle = acc.text;
        const shown = script.text.slice(0, Math.floor(st.vnChars));
        const lines = wrapLines(ctx, shown, D.w - 24, L.portrait ? 3 : 2);
        let ly = D.y + 44;
        for (const ln of lines) {
          ctx.fillText(ln, D.x + 12, ly);
          ly += (L.portrait ? 17 : 18);
        }

        // Blinking continue indicator
        ctx.textAlign = 'right';
        ctx.font = `900 10px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        const blink = motion && Math.sin(t * 6.5) > 0 ? '▼' : '▽';
        ctx.fillText(`[Enter] 继续 ${blink}`, D.x + D.w - 12, D.y + D.h - 9);

        // Ultra-slim VN Quick Strip
        const QS = L.quickStrip;
        drawPanelSafe(scene, ctx, QS.x, QS.y, QS.w, QS.h, 'slot');
        const qItems = L.portrait
          ? ['Auto', 'Skip已读', 'Log', 'Save', '[H]藏UI']
          : ['Auto 自动', 'Skip 已读', 'Log 回看', 'Q.Save 快存', '[H] 隐藏UI赏CG'];
        const qStep = QS.w / qItems.length;
        const qMidY = QS.y + Math.round(QS.h / 2) + 4;
        ctx.textAlign = 'center';
        ctx.font = `800 ${L.portrait ? 10 : 10}px ${FONT_STACK}`;
        for (let i = 0; i < qItems.length; i++) {
          ctx.fillStyle = i === qItems.length - 1 ? acc.cyan : (i === 1 ? acc.gold : acc.muted);
          ctx.fillText(qItems[i], QS.x + qStep * (i + 0.5), qMidY);
          if (i > 0) {
            ctx.fillStyle = acc.divider;
            ctx.fillRect(Math.round(QS.x + qStep * i), QS.y + 6, 1, QS.h - 12);
          }
        }

        ctx.restore();
        return;
      }

      // ================================================================
      // SUB-MODE 3: IDLE INCREMENTAL (放置增量 · 等宽大数 & ×1/×10/×100/MAX)
      // ================================================================
      drawBackdropSafe(scene, ctx, 'sanctum');

      const totalRate = idleTotalRate(st);
      const totalOwned = st.idleGens.reduce((sum, g) => sum + g.owned, 0);
      const milestoneMult = totalOwned >= 100 ? 2 : 1;

      // Top Big-Number Production Header
      const IH = L.header;
      drawPanelSafe(scene, ctx, IH.x, IH.y, IH.w, IH.h, 'normal');
      ctx.textAlign = 'left';
      ctx.font = `900 ${L.portrait ? 14 : 17}px ${MONO_STACK}`;
      ctx.fillStyle = acc.gold;
      ctx.fillText(`${formatBig(totalRate)} 星尘/s`, IH.x + 10, IH.y + (L.portrait ? 22 : 23));

      ctx.font = `800 ${L.portrait ? 10 : 11}px ${MONO_STACK}`;
      ctx.fillStyle = acc.text;
      ctx.fillText(`库存 ${formatBig(st.idleBank)} 星尘`, IH.x + 10, IH.y + (L.portrait ? 41 : 39));

      // Right side Offline Earnings Pill
      const offW = L.portrait ? 112 : 148;
      drawPill(ctx, IH.x + IH.w - offW - 8, IH.y + Math.round((IH.h - 24) / 2), offW, 24, acc.chipBg, st.idleOfflineFlash > 0 ? acc.up : acc.cyan, 5);
      ctx.textAlign = 'center';
      ctx.font = `900 ${L.portrait ? 9.5 : 10.5}px ${MONO_STACK}`;
      ctx.fillStyle = st.idleOfflineFlash > 0 ? acc.up : acc.cyan;
      const offTxt = st.idleOfflineFlash > 0 ? '✓ 已领离线收益!' : `离线 +${formatBig(st.idleOfflinePool)}`;
      ctx.fillText(offTxt, IH.x + IH.w - offW / 2 - 8, IH.y + Math.round(IH.h / 2) + 4);

      // Global Batch Multiplier Bar (×1 / ×10 / ×100 / MAX)
      const BB = L.batchBar;
      drawPanelSafe(scene, ctx, BB.x, BB.y, BB.w, BB.h, 'slot');
      const bbMidY = BB.y + Math.round(BB.h / 2) + 4;
      ctx.textAlign = 'left';
      ctx.font = `800 ${L.portrait ? 10.5 : 10}px ${FONT_STACK}`;
      ctx.fillStyle = acc.muted;
      ctx.fillText(L.portrait ? '批量 [C]' : '全局批量购买 [C]', BB.x + 8, bbMidY);

      const pillW = L.portrait ? 46 : 56;
      const pillGap = 5;
      const pillH = Math.min(28, BB.h - 6);
      const pillY = BB.y + Math.round((BB.h - pillH) / 2);
      const totalPillsW = pillW * 4 + pillGap * 3;
      const pStartX = BB.x + BB.w - totalPillsW - 8;
      for (let i = 0; i < IDLE_BATCH_LABELS.length; i++) {
        const active = i === st.idleBatchIdx;
        const px = pStartX + i * (pillW + pillGap);
        drawPill(ctx, px, pillY, pillW, pillH, active ? acc.secFill : acc.chipBg, active ? acc.gold : acc.chipBorder, 4);
        ctx.textAlign = 'center';
        ctx.font = `900 ${L.portrait ? 10.5 : 10}px ${MONO_STACK}`;
        ctx.fillStyle = active ? acc.secText : acc.text;
        ctx.fillText(IDLE_BATCH_LABELS[i], px + pillW / 2, bbMidY);
      }

      // 4 Generator Upgrade Rows (2×2 Grid in Landscape, 4 Stacked Rows in Portrait)
      const GL = L.genList;
      drawPanelSafe(scene, ctx, GL.x, GL.y, GL.w, GL.h, 'normal');

      const pad = 7;
      const gGap = 6;
      const cols = L.portrait ? 1 : 2;
      const rows = L.portrait ? 4 : 2;
      const cellW = Math.floor((GL.w - pad * 2 - gGap * (cols - 1)) / cols);
      const cellH = Math.floor((GL.h - pad * 2 - gGap * (rows - 1)) / rows);
      let selGenRect = null;

      for (let i = 0; i < st.idleGens.length; i++) {
        const g = st.idleGens[i];
        const calc = idleBatchCalc(st, g);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const gx = GL.x + pad + col * (cellW + gGap);
        const gy = GL.y + pad + row * (cellH + gGap);
        const isSel = i === st.idleSelectedGen;
        if (isSel) selGenRect = { x: gx, y: gy, w: cellW, h: cellH };

        drawSlotSafe(scene, ctx, gx, gy, cellW, cellH, {
          selected: isSel,
          rarityColor: isSel ? acc.gold : acc.cyan,
        });

        const icSz = Math.min(24, Math.max(16, cellH - 16));
        drawIconSafe(scene, ctx, g.icon, gx + 7, gy + Math.round((cellH - icSz) / 2), icSz);

        const infoX = gx + icSz + 13;
        const buyBtnW = L.portrait ? 82 : Math.min(92, Math.round(cellW * 0.34));
        const infoW = Math.max(48, cellW - icSz - buyBtnW - 22);

        ctx.textAlign = 'left';
        ctx.font = `900 ${cellH >= 52 ? 11.5 : 10.5}px ${FONT_STACK}`;
        ctx.fillStyle = acc.text;
        ctx.fillText(clipText(ctx, `${g.name} Lv.${g.owned}`, infoW), infoX, gy + (cellH >= 52 ? 19 : 16));

        ctx.font = `800 10px ${MONO_STACK}`;
        ctx.fillStyle = acc.up;
        ctx.fillText(clipText(ctx, `+${formatBig(calc.deltaRate)}/s (×${calc.count})`, infoW), infoX, gy + (cellH >= 52 ? 36 : 30));

        if (cellH >= 56) {
          ctx.font = `700 9px ${MONO_STACK}`;
          ctx.fillStyle = acc.muted;
          ctx.fillText(`当前 ${formatBig(g.owned * g.baseRate * milestoneMult)}/s`, infoX, gy + 51);
        }

        // Right Dynamic Batch Buy Button inside row
        const bH = Math.min(34, cellH - 12);
        const bX = gx + cellW - buyBtnW - 6;
        const bY = gy + Math.round((cellH - bH) / 2);
        drawStyledButton(scene, ctx, bX, bY, buyBtnW, bH, {
          fill: calc.affordable ? acc.ctaFill : acc.ghostFill,
          hi: calc.affordable ? acc.ctaHi : acc.chipBorder,
        });
        ctx.textAlign = 'center';
        ctx.font = `900 10px ${MONO_STACK}`;
        ctx.fillStyle = calc.affordable ? acc.ctaText : acc.muted;
        ctx.fillText(formatBig(calc.totalCost), bX + buyBtnW / 2, bY + Math.round(bH * 0.48));
        ctx.font = `800 8.5px ${FONT_STACK}`;
        ctx.fillText(isSel ? '[Enter] 购入' : `购 ×${calc.count}`, bX + buyBtnW / 2, bY + Math.round(bH * 0.84));
      }

      if (selGenRect) drawGlideCursorSafe(scene, ctx, selGenRect);

      // Bottom Milestone Multiplier Strip
      const MS = L.milestone;
      drawPanelSafe(scene, ctx, MS.x, MS.y, MS.w, MS.h, 'normal');
      const nextTarget = totalOwned < 100 ? 100 : (Math.floor(totalOwned / 50) + 1) * 50;
      const progFrac = clamp(totalOwned / nextTarget, 0, 1);

      ctx.textAlign = 'left';
      ctx.font = `900 ${L.portrait ? 10 : 11}px ${FONT_STACK}`;
      ctx.fillStyle = acc.gold;
      ctx.fillText(`✦ ×2 产能突破 (${totalOwned}/${nextTarget})`, MS.x + 9, MS.y + (L.portrait ? 15 : 15));

      ctx.textAlign = 'right';
      ctx.font = `800 9.5px ${FONT_STACK}`;
      ctx.fillStyle = acc.cyan;
      ctx.fillText(L.portrait ? '[H] 领离线' : '[H] 一键领取离线收益', MS.x + MS.w - 9, MS.y + (L.portrait ? 15 : 15));

      drawBarSafe(scene, ctx, MS.x + 9, MS.y + MS.h - 13, MS.w - 18, 7, progFrac, 0, 0, acc.gold, '#fff0b8');

      ctx.restore();
    },
  };

  global.PixelUILib.registerScreen('progression', progressionScreen);
  global.PixelUILib.registerScreen('genres', genresScreen);
})(typeof window !== 'undefined' ? window : globalThis);
