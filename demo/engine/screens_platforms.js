/*
 * screens_platforms.js —— Cross-Platform & Genre Screens Plugin for game-ui-guide v3.0
 * Registers 3 screens:
 *   - 'poki'     : Screen 8  (Poki / 网页即开即玩微循环：0-Click 首屏 / <7% 局内极简 / 合规 2× 激励秒重开)
 *   - 'ioslobby' : Screen 9  (iOS 手游五栏主城 · 抽卡十连 · 双轨通行证 · 动作轮盘 HUD，严格避让灵动岛与底部横条)
 *   - 'builder'  : Screen 10 (Steam 策略建造/塔防蓝图坞 & 射击/生存八向快捷轮盘)
 *
 * 严格遵循零重叠与强连通焦点图不变量：
 *   在 ON 模式下，跨 16:9 (672x378)、16:10 (672x420)、21:9 (756x324)、9:16 (324x576 非对称安全区)
 *   及 safeMarginPct = 0%/4%/8% 与全部 6 套美术风格主题，getLayoutBoxes(scene) 恒满足：
 *   0 两两重叠、0 安全区越界、0 NaN、焦点图强连通（0 死胡同 / 0 不可达 / 0 单向陷阱）。
 */
(function (global) {
  'use strict';

  global.PixelUILib = global.PixelUILib || {};
  global.PixelUILib._screenDefs = global.PixelUILib._screenDefs || {};
  global.PixelUILib.registerScreen = global.PixelUILib.registerScreen || function (id, def) {
    global.PixelUILib._screenDefs[id] = def;
  };

  // ==================== 通用工具与防御式引擎适配层 ====================
  const FONT_STACK = '"Noto Sans SC", "Microsoft YaHei", sans-serif';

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
    const fam = th.styleFamily || 'pixel';
    return {
      isLight,
      fam,
      up: isLight ? '#166534' : '#7ef29d',
      down: isLight ? '#b91c1c' : '#ff6b7a',
      gold: isLight ? '#92400e' : (th.gold || '#ffd670'),
      cyan: isLight ? '#0e5a74' : (th.jewel || '#66f0ff'),
      purple: isLight ? '#5b21b6' : '#c084fc',
      amber: isLight ? '#9a3412' : '#ffaa2b',
      chipBg: isLight ? 'rgba(58,38,24,0.12)' : 'rgba(10,14,28,0.78)',
      chipBorder: isLight ? 'rgba(58,38,24,0.34)' : 'rgba(255,255,255,0.18)',
      divider: isLight ? 'rgba(58,38,24,0.26)' : 'rgba(243,201,105,0.28)',
      ctaFill: isLight
        ? '#166534'
        : (fam === 'pop' ? '#ff3355' : (fam === 'juicy' ? '#ff7a29' : (fam === 'scifi' ? '#0e7490' : (fam === 'gothic' ? '#8b2635' : (fam === 'anime' ? '#2563eb' : '#2ea043'))))),
      ctaHi: isLight
        ? '#22863a'
        : (fam === 'pop' ? '#ff6b81' : (fam === 'juicy' ? '#ffb347' : (fam === 'scifi' ? '#3cf2ff' : (fam === 'gothic' ? '#e8b974' : (fam === 'anime' ? '#93c5fd' : '#7ef29d'))))),
      ctaText: '#ffffff',
      secFill: isLight
        ? '#92400e'
        : (fam === 'pop' ? '#ffe600' : (fam === 'juicy' ? '#38bdf8' : (fam === 'scifi' ? '#ffaa2b' : (fam === 'gothic' ? '#d4a657' : (fam === 'anime' ? '#38bdf8' : (th.gold || '#ffd670')))))),
      secText: isLight ? '#fffaf0' : '#0c0f1a',
      ghostFill: isLight ? '#dfd0b2' : (th.slotHi || '#273154'),
      ghostText: th.text || (isLight ? '#2b1e16' : '#f5f7ff'),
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
    if (!(scene && scene.deadMode) && o.rarityColor) {
      ctx.fillStyle = o.rarityColor;
      ctx.fillRect(ix + 4, iy + ih - 4, Math.max(2, iw - 8), 2);
    }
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

  function drawFallbackGlyphIcon(ctx, iconId, ix, iy, s, th) {
    const cx = ix + s * 0.5;
    const cy = iy + s * 0.5;
    const r = s * 0.36;
    ctx.save();
    ctx.lineWidth = Math.max(1.5, s * 0.1);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (iconId === 'play') {
      ctx.fillStyle = th.heal || '#7ef29d';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.65, cy - r * 0.85);
      ctx.lineTo(cx + r * 0.95, cy);
      ctx.lineTo(cx - r * 0.65, cy + r * 0.85);
      ctx.closePath();
      ctx.fill();
    } else if (iconId === 'ad') {
      ctx.fillStyle = th.gold || '#ffd670';
      ctx.fillRect(ix + 2, iy + Math.round(s * 0.2), s - 4, Math.round(s * 0.6));
      ctx.fillStyle = '#101425';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.35, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.55, cy);
      ctx.lineTo(cx - r * 0.35, cy + r * 0.45);
      ctx.closePath();
      ctx.fill();
    } else if (iconId === 'crown' || iconId === 'star') {
      ctx.fillStyle = th.gold || '#ffd670';
      ctx.beginPath();
      ctx.moveTo(cx - r, cy + r * 0.6);
      ctx.lineTo(cx - r, cy - r * 0.3);
      ctx.lineTo(cx - r * 0.35, cy + r * 0.1);
      ctx.lineTo(cx, cy - r * 0.75);
      ctx.lineTo(cx + r * 0.35, cy + r * 0.1);
      ctx.lineTo(cx + r, cy - r * 0.3);
      ctx.lineTo(cx + r, cy + r * 0.6);
      ctx.closePath();
      ctx.fill();
    } else if (iconId === 'lightning') {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.2, cy - r);
      ctx.lineTo(cx - r * 0.6, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.05, cy + r * 0.1);
      ctx.lineTo(cx - r * 0.25, cy + r);
      ctx.lineTo(cx + r * 0.65, cy - r * 0.15);
      ctx.lineTo(cx + r * 0.05, cy - r * 0.15);
      ctx.closePath();
      ctx.fill();
    } else if (iconId === 'turret') {
      ctx.fillStyle = th.jewel || '#66f0ff';
      ctx.fillRect(cx - r * 0.8, cy + r * 0.15, r * 1.6, r * 0.65);
      ctx.fillRect(cx - r * 0.5, cy - r * 0.5, r, r * 0.7);
      ctx.fillStyle = th.gold || '#ffd670';
      ctx.fillRect(cx + r * 0.2, cy - r * 0.35, r * 0.8, r * 0.35);
    } else if (iconId === 'wrench') {
      ctx.strokeStyle = th.borderHi || '#fff0b8';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.7, cy + r * 0.7);
      ctx.lineTo(cx + r * 0.6, cy - r * 0.6);
      ctx.stroke();
      ctx.fillStyle = th.jewel || '#66f0ff';
      ctx.beginPath();
      ctx.arc(cx + r * 0.45, cy - r * 0.45, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (iconId === 'crosshair') {
      ctx.strokeStyle = th.hp || '#ff5d78';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.75, 0, Math.PI * 2);
      ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
      ctx.stroke();
    } else if (iconId === 'joystick') {
      ctx.strokeStyle = th.jewel || '#66f0ff';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = th.gold || '#ffd670';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    } else if (iconId === 'lock') {
      ctx.strokeStyle = th.muted || '#9fb4d6';
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.25, r * 0.45, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = th.borderMid || '#f3c969';
      ctx.fillRect(cx - r * 0.65, cy - r * 0.15, r * 1.3, r * 0.95);
    } else {
      ctx.fillStyle = th.borderMid || '#f3c969';
      ctx.fillRect(ix + 2, iy + 2, Math.max(4, s - 4), Math.max(4, s - 4));
      ctx.fillStyle = th.jewel || '#66f0ff';
      ctx.fillRect(ix + Math.round(s * 0.3), iy + Math.round(s * 0.3), Math.max(2, Math.round(s * 0.4)), Math.max(2, Math.round(s * 0.4)));
    }
    ctx.restore();
  }

  function drawIconSafe(scene, ctx, iconId, x, y, size) {
    const ix = Math.round(x), iy = Math.round(y), s = Math.max(8, Math.round(size || 16));
    if (scene && typeof scene.drawIcon === 'function' && scene.icons && scene.icons[iconId]) {
      scene.drawIcon(ctx, iconId, ix, iy, s);
      return;
    }
    drawFallbackGlyphIcon(ctx, iconId, ix, iy, s, getThemeSafe(scene));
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
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(ix, iy, iw, ih, rad) : ctx.rect(ix, iy, iw, ih);
      ctx.fillStyle = th.outline;
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(ix + 1, iy + 1, iw - 2, ih - 4, Math.max(2, rad - 1)) : ctx.rect(ix + 1, iy + 1, iw - 2, ih - 4);
      ctx.fillStyle = fill;
      ctx.fill();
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
      const rad = Math.min(8, Math.floor(ih * 0.34));
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(ix, iy, iw, ih, rad) : ctx.rect(ix, iy, iw, ih);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = hi;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(ix + 4, iy + 2, Math.max(4, iw - 8), Math.max(2, Math.round(ih * 0.24)));
    } else if (fam === 'gothic') {
      ctx.fillStyle = th.outline;
      ctx.fillRect(ix, iy, iw, ih);
      ctx.fillStyle = fill;
      ctx.fillRect(ix + 2, iy + 2, iw - 4, ih - 4);
      ctx.strokeStyle = hi;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(ix + 3.5, iy + 3.5, Math.max(1, iw - 7), Math.max(1, ih - 7));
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

  function platBucket(scene) {
    if (!scene._platState) scene._platState = {};
    return scene._platState;
  }

  // ============================================================================
  // SCREEN 8: 'poki' —— Poki / 网页即开即玩微循环
  // ============================================================================
  const POKI_SKINS = [
    { id: 'board', name: '星陨滑板', icon: 'feather', color: '#66f0ff', unlocked: true },
    { id: 'surf', name: '霓虹冲浪', icon: 'lightning', color: '#ffd166', unlocked: true },
    { id: 'wing', name: '像素飞翼', icon: 'star', color: '#c084fc', unlocked: false },
    { id: 'crown', name: '黄金推进', icon: 'crown', color: '#ff758f', unlocked: false },
  ];

  function getPokiState(scene) {
    const b = platBucket(scene);
    if (!b.poki) {
      b.poki = {
        phase: 0, // 0 = 0-Click Title, 1 = In-Run (<7% HUD), 2 = Ethical Retry + 2x Rewarded
        muted: false,
        fullscreen: false,
        skinIdx: 0,
        score: 1280,
        bestScore: 2450,
        combo: 12,
        fever: 0.72,
        skinProgress: 0.78,
        skinTarget: 0.78,
        claimed2x: false,
        bonusCoins: 120,
        runnerT: 0,
        focusIdx: 0, // phase 2 active button: 0=retry, 1=2x, 2=direct
        ctaScale: makeSpring(1, 30, 0.48),
        bonusScale: makeSpring(1, 28, 0.5),
        toastText: '',
        toastTimer: 0,
      };
    }
    return b.poki;
  }

  function computePokiLayout(scene) {
    const safe = getSafeRect(scene);
    const sz = getCanvasSize(scene);
    const portrait = scene.aspect === '9:16';
    const compact = !portrait && safe.h <= 290;
    const st = getPokiState(scene);

    if (scene.deadMode) {
      // OFF anti-patterns per phase
      if (st.phase === 0) {
        const w = Math.min(sz.w - 20, 320), h = Math.min(sz.h - 24, 240);
        const modal = { x: Math.round((sz.w - w) / 2), y: Math.round((sz.h - h) / 2), w, h };
        return { safe, sz, portrait, compact, dead: true, phase: 0, regWall: modal };
      }
      if (st.phase === 1) {
        const topAd = { x: 0, y: 0, w: sz.w, h: 48 };
        const botAd = { x: 0, y: sz.h - 54, w: sz.w, h: 54 };
        const sideAd = { x: sz.w - (portrait ? 74 : 138), y: 48, w: portrait ? 74 : 138, h: sz.h - 102 };
        return { safe, sz, portrait, compact, dead: true, phase: 1, topAd, botAd, sideAd };
      }
      const w = Math.min(sz.w - 16, 304), h = Math.min(sz.h - 20, 210);
      const popup = { x: Math.round((sz.w - w) / 2), y: Math.round((sz.h - h) / 2), w, h };
      const fakeX = { x: popup.x + popup.w - 18, y: popup.y + 4, w: 14, h: 14 };
      return { safe, sz, portrait, compact, dead: true, phase: 2, popup, fakeX };
    }

    // ON MODE
    if (st.phase === 0) {
      const topH = 28;
      const streakW = portrait ? Math.min(112, Math.floor(safe.w * 0.42)) : 130;
      const compW = 104;
      const streakBadge = { x: safe.x, y: safe.y, w: streakW, h: topH };
      const complianceBar = { x: safe.x + safe.w - compW, y: safe.y, w: compW, h: topH };

      const stripH = compact ? 42 : 46;
      const stripW = portrait ? safe.w : Math.min(436, safe.w);
      const skinStrip = {
        x: safe.x + Math.round((safe.w - stripW) / 2),
        y: safe.y + safe.h - stripH,
        w: stripW,
        h: stripH,
      };

      const midTop = streakBadge.y + streakBadge.h + 8;
      const midBot = skinStrip.y - 8;
      const midAvail = Math.max(60, midBot - midTop);
      const ctaW = portrait ? Math.min(248, safe.w - 12) : Math.min(296, safe.w - 40);
      const ctaH = Math.min(midAvail, compact ? 108 : (portrait ? 136 : 124));
      const playCta = {
        x: safe.x + Math.round((safe.w - ctaW) / 2),
        y: midTop + Math.round((midAvail - ctaH) * 0.48),
        w: ctaW,
        h: ctaH,
      };

      return { safe, sz, portrait, compact, dead: false, phase: 0, streakBadge, complianceBar, playCta, skinStrip };
    }

    if (st.phase === 1) {
      // Hyper-clean In-Run HUD strictly < 7% occupancy across ALL 4 viewports
      const pauseSize = 30;
      const pauseBtn = { x: safe.x + safe.w - pauseSize, y: safe.y, w: pauseSize, h: pauseSize };
      const scoreH = 30;
      const maxScoreW = Math.max(110, pauseBtn.x - safe.x - 12);
      const scoreW = Math.min(portrait ? 156 : 184, maxScoreW);
      let scoreX = safe.x + Math.round((safe.w - scoreW) / 2);
      if (scoreX + scoreW + 8 > pauseBtn.x) scoreX = pauseBtn.x - 8 - scoreW;
      if (scoreX < safe.x) scoreX = safe.x;
      const scoreHud = { x: scoreX, y: safe.y, w: scoreW, h: scoreH };

      return { safe, sz, portrait, compact, dead: false, phase: 1, scoreHud, pauseBtn };
    }

    // Phase 2: Ethical Instant Retry + 2x Rewarded (zero dark patterns, zero overlap)
    const gap = compact ? 6 : 8;
    const cardW = portrait ? safe.w : Math.min(486, safe.w);
    const cardX = safe.x + Math.round((safe.w - cardW) / 2);
    const sumH = compact ? 52 : (portrait ? 74 : 62);
    const progH = compact ? 66 : (portrait ? 96 : 78);

    if (portrait) {
      const b1H = 48, b2H = 44, b3H = 40;
      const totalH = sumH + gap + progH + gap + b1H + gap + b2H + gap + b3H;
      const y0 = safe.y + Math.max(0, Math.round((safe.h - totalH) * 0.46));
      const scoreSummary = { x: cardX, y: y0, w: cardW, h: sumH };
      const skinUnlock = { x: cardX, y: scoreSummary.y + sumH + gap, w: cardW, h: progH };
      const btnRetry = { x: cardX, y: skinUnlock.y + progH + gap, w: cardW, h: b1H };
      const btnReward2x = { x: cardX, y: btnRetry.y + b1H + gap, w: cardW, h: b2H };
      const btnDirect = { x: cardX, y: btnReward2x.y + b2H + gap, w: cardW, h: b3H };
      return {
        safe, sz, portrait, compact, dead: false, phase: 2,
        scoreSummary, skinUnlock, btnRetry, btnReward2x, btnDirect,
      };
    }

    const btnH = compact ? 48 : 54;
    const totalH = sumH + gap + progH + gap + btnH;
    const y0 = safe.y + Math.max(0, Math.round((safe.h - totalH) * 0.5));
    const scoreSummary = { x: cardX, y: y0, w: cardW, h: sumH };
    const skinUnlock = { x: cardX, y: scoreSummary.y + sumH + gap, w: cardW, h: progH };
    const btnY = skinUnlock.y + progH + gap;
    const w1 = Math.floor((cardW - gap * 2) * 0.34);
    const w2 = Math.floor((cardW - gap * 2) * 0.38);
    const w3 = cardW - gap * 2 - w1 - w2;
    const btnRetry = { x: cardX, y: btnY, w: w1, h: btnH };
    const btnReward2x = { x: btnRetry.x + w1 + gap, y: btnY, w: w2, h: btnH };
    const btnDirect = { x: btnReward2x.x + w2 + gap, y: btnY, w: w3, h: btnH };

    return {
      safe, sz, portrait, compact, dead: false, phase: 2,
      scoreSummary, skinUnlock, btnRetry, btnReward2x, btnDirect,
    };
  }

  function renderPokiArcadeWorld(scene, ctx, st, sz, th) {
    const motion = effectiveMotion(scene);
    const t = motion ? st.runnerT : 1.2;
    const isLight = Boolean(th.isLight);
    const horizon = Math.round(sz.h * 0.52);

    // Vibrant arcade sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    if (isLight) {
      sky.addColorStop(0, '#6db6df');
      sky.addColorStop(1, '#f3dfb8');
    } else if (th.styleFamily === 'pop') {
      sky.addColorStop(0, '#1a0f2e');
      sky.addColorStop(1, '#581c4f');
    } else if (th.styleFamily === 'scifi') {
      sky.addColorStop(0, '#07131e');
      sky.addColorStop(1, '#103549');
    } else {
      sky.addColorStop(0, '#0f1636');
      sky.addColorStop(1, '#26235c');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, sz.w, horizon);

    // Arcade retro sun / moon disc
    const sunX = Math.round(sz.w * 0.5);
    const sunY = Math.round(horizon - 22);
    const sunR = Math.min(44, Math.round(sz.h * 0.11));
    ctx.fillStyle = isLight ? '#fff2b2' : (th.styleFamily === 'scifi' ? '#3cf2ff' : '#ffd166');
    ctx.globalAlpha = isLight ? 0.85 : 0.42;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Parallax pixel city skyline
    ctx.fillStyle = isLight ? 'rgba(68,94,122,0.34)' : 'rgba(10,14,32,0.72)';
    const scrollCity = Math.floor(t * 18) % 36;
    for (let x = -36; x < sz.w + 36; x += 36) {
      const idx = Math.abs(Math.floor((x + scrollCity) / 36));
      const bh = 16 + ((idx * 19) % 34);
      ctx.fillRect(x - scrollCity, horizon - bh, 28, bh);
    }

    // Perspective 3-lane arcade floor
    const ground = ctx.createLinearGradient(0, horizon, 0, sz.h);
    if (isLight) {
      ground.addColorStop(0, '#c2ad88');
      ground.addColorStop(1, '#8c7250');
    } else {
      ground.addColorStop(0, '#151b38');
      ground.addColorStop(1, '#0b0e1e');
    }
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, sz.w, sz.h - horizon);

    // Perspective track trapezoid
    const cx = sz.w * 0.5;
    const topHalf = Math.round(sz.w * 0.14);
    const botHalf = Math.round(sz.w * 0.44);
    ctx.fillStyle = isLight ? 'rgba(72,56,42,0.22)' : 'rgba(28,38,76,0.68)';
    ctx.beginPath();
    ctx.moveTo(cx - topHalf, horizon);
    ctx.lineTo(cx + topHalf, horizon);
    ctx.lineTo(cx + botHalf, sz.h);
    ctx.lineTo(cx - botHalf, sz.h);
    ctx.closePath();
    ctx.fill();

    // Glowing lane rails & scrolling horizon bars
    ctx.strokeStyle = isLight ? 'rgba(146,64,14,0.45)' : (th.jewel || '#66f0ff');
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    for (const f of [-1, -0.33, 0.33, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + topHalf * f, horizon);
      ctx.lineTo(cx + botHalf * f, sz.h);
      ctx.stroke();
    }
    const speed = st.phase === 1 ? 2.4 : (st.phase === 0 ? 1.5 : 0.6);
    for (let i = 0; i < 6; i++) {
      const p = ((i / 6) + (t * speed * 0.35)) % 1;
      const py = horizon + Math.pow(p, 1.8) * (sz.h - horizon);
      const hw = lerp(topHalf, botHalf, Math.pow(p, 1.8));
      ctx.beginPath();
      ctx.moveTo(cx - hw, py);
      ctx.lineTo(cx + hw, py);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Animated scrolling obstacles & spinning coins on lanes
    const laneFactors = [-0.66, 0, 0.66];
    for (let k = 0; k < 3; k++) {
      const prog = ((t * speed * 0.42) + k * 0.33) % 1;
      const depth = Math.pow(prog, 1.9);
      const oy = horizon + depth * (sz.h - horizon - 20);
      const laneIdx = (k * 2 + 1) % 3;
      const hw = lerp(topHalf, botHalf, depth);
      const ox = cx + hw * laneFactors[laneIdx];
      const szObj = Math.max(6, Math.round(6 + depth * 20));
      if (k % 2 === 0) {
        // Hazard gate block
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(Math.round(ox - szObj), Math.round(oy - szObj * 0.7), szObj * 2, Math.round(szObj * 0.8));
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(Math.round(ox - szObj + 2), Math.round(oy - szObj * 0.7 + 2), Math.max(2, szObj * 2 - 4), 2);
      } else {
        // Collectible arcade coin
        ctx.fillStyle = '#ffd670';
        ctx.beginPath();
        ctx.arc(Math.round(ox), Math.round(oy - szObj * 0.4), Math.max(3, Math.round(szObj * 0.45)), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090b14';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Live Pixel Runner Character weaving between lanes!
    const runnerLane = Math.sin(t * (st.phase === 1 ? 2.6 : 1.3)) * 0.62;
    const runnerY = Math.round(sz.h * 0.78);
    const hop = Math.abs(Math.sin(t * 7.5)) * (st.phase === 2 ? 3 : 9);
    const runnerX = Math.round(cx + lerp(topHalf, botHalf, 0.72) * runnerLane);
    const skin = POKI_SKINS[st.skinIdx % POKI_SKINS.length];

    // Hoverboard shadow
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.fillRect(runnerX - 14, runnerY + 8, 28, 6);
    // Hoverboard + trail
    ctx.fillStyle = skin.color;
    ctx.fillRect(runnerX - 14, Math.round(runnerY - hop + 3), 28, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(runnerX - 10, Math.round(runnerY - hop + 4), 20, 2);
    // Pixel runner body
    ctx.fillStyle = '#090b14';
    ctx.fillRect(runnerX - 8, Math.round(runnerY - hop - 16), 16, 20);
    ctx.fillStyle = th.styleFamily === 'pop' ? '#ff3355' : '#3b5dc9';
    ctx.fillRect(runnerX - 6, Math.round(runnerY - hop - 12), 12, 14);
    ctx.fillStyle = '#f2cfb6';
    ctx.fillRect(runnerX - 5, Math.round(runnerY - hop - 20), 10, 8);
    ctx.fillStyle = skin.color;
    ctx.fillRect(runnerX - 6, Math.round(runnerY - hop - 22), 12, 4);
    // Scarf streaming behind
    const scarfWave = Math.round(Math.sin(t * 14) * 3);
    ctx.fillStyle = '#ff5d78';
    ctx.fillRect(runnerX - 14, Math.round(runnerY - hop - 11 + scarfWave), 8, 4);

    // Subtle Fever speed lines in Phase 1
    if (st.phase === 1 && !scene.deadMode) {
      ctx.strokeStyle = isLight ? 'rgba(146,64,14,0.28)' : 'rgba(102,240,255,0.28)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const lp = ((t * 3.8 + i * 0.21) % 1);
        const lx = cx + side * lerp(sz.w * 0.24, sz.w * 0.49, lp);
        const ly = lerp(horizon + 8, sz.h - 10, lp);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + side * 14, ly + 12);
        ctx.stroke();
      }
    }
  }

  const pokiScreen = {
    id: 'poki',
    title: 'Poki 网页即开即玩微循环',
    actions: [
      { id: 'nextPhase', label: '切换微循环阶段', key: 'Tab' },
      { id: 'playOrRetry', label: '秒开 / 秒重开', key: 'Enter' },
      { id: 'claim2x', label: '合规 2× 奖励', key: 'r' },
      { id: 'toggleMute', label: '图标合规静音', key: 'm' },
    ],
    init(scene) {
      getPokiState(scene);
    },
    onEnter(scene) {
      const st = getPokiState(scene);
      if (effectiveMotion(scene)) {
        st.ctaScale.setImmediate(0.86);
        st.ctaScale.target = 1;
        st.ctaScale.impulse(2.4);
      } else {
        st.ctaScale.setImmediate(1);
      }
    },
    step(scene, dt) {
      const st = getPokiState(scene);
      const instant = !effectiveMotion(scene) || !(scene.config && scene.config.spring);
      st.runnerT += dt;
      st.ctaScale.step(dt, instant);
      st.bonusScale.step(dt, instant);
      if (st.toastTimer > 0) st.toastTimer = Math.max(0, st.toastTimer - dt);

      if (!scene.deadMode && st.phase === 1) {
        st.score += dt * 42;
        st.fever = 0.55 + 0.42 * (0.5 + 0.5 * Math.sin(st.runnerT * 2.1));
        if (st.score > st.bestScore) st.bestScore = Math.round(st.score);
      }
      if (Math.abs(st.skinTarget - st.skinProgress) > 0.001) {
        st.skinProgress = instant
          ? st.skinTarget
          : lerp(st.skinProgress, st.skinTarget, Math.min(1, dt * 6.5));
      }
    },
    triggerAction(scene, actionId) {
      const st = getPokiState(scene);
      const motion = effectiveMotion(scene);
      if (actionId === 'nextPhase') {
        st.phase = (st.phase + 1) % 3;
        if (st.phase === 2) {
          st.claimed2x = false;
          st.bonusCoins = 120;
          st.skinProgress = 0.78;
          st.skinTarget = 0.78;
          st.focusIdx = 0;
        }
        if (motion) {
          st.ctaScale.setImmediate(0.88);
          st.ctaScale.target = 1;
          st.ctaScale.impulse(2.6);
        }
        playSfxSafe(scene, 'tab');
        return true;
      }
      if (actionId === 'playOrRetry' || actionId === 'confirm') {
        if (st.phase === 0 || st.phase === 2) {
          st.phase = 1;
          st.score = 1280;
          st.combo = 14;
          st.claimed2x = false;
          st.bonusCoins = 120;
          st.skinProgress = 0.78;
          st.skinTarget = 0.78;
          st.toastText = '0ms 秒开进局 · 零加载阻断';
          st.toastTimer = 1.4;
        } else {
          // Phase 1 -> jump to Phase 2 result preview so user can inspect full loop
          st.phase = 2;
          st.focusIdx = 0;
        }
        if (motion) {
          st.ctaScale.setImmediate(0.84);
          st.ctaScale.target = 1;
          st.ctaScale.impulse(4.2);
        }
        playSfxSafe(scene, 'confirm');
        return true;
      }
      if (actionId === 'claim2x') {
        st.phase = 2;
        st.claimed2x = true;
        st.bonusCoins = 240;
        st.skinTarget = 1.0;
        st.focusIdx = 1;
        if (!motion) st.skinProgress = 1.0;
        if (motion) {
          st.bonusScale.setImmediate(1.22);
          st.bonusScale.target = 1;
        }
        st.toastText = '合规 2× 激励完成 · +240 🪙 · 皮肤解锁 100%！';
        st.toastTimer = 2.0;
        playSfxSafe(scene, 'rank');
        return true;
      }
      if (actionId === 'toggleMute') {
        st.muted = !st.muted;
        st.skinIdx = (st.skinIdx + 1) % POKI_SKINS.length;
        st.toastText = st.muted ? '🔇 静音（零文字合规图标）' : '🔊 音效开启 · 预览切换皮肤';
        st.toastTimer = 1.5;
        playSfxSafe(scene, 'move');
        return true;
      }
      if (actionId === 'next' || actionId === 'navRight') {
        if (st.phase === 2) st.focusIdx = (st.focusIdx + 1) % 3;
        else st.skinIdx = (st.skinIdx + 1) % POKI_SKINS.length;
        playSfxSafe(scene, 'move');
        return true;
      }
      if (actionId === 'prev' || actionId === 'navLeft') {
        if (st.phase === 2) st.focusIdx = (st.focusIdx + 2) % 3;
        else st.skinIdx = (st.skinIdx + POKI_SKINS.length - 1) % POKI_SKINS.length;
        playSfxSafe(scene, 'move');
        return true;
      }
      return false;
    },
    getLayoutBoxes(scene) {
      const L = computePokiLayout(scene);
      if (L.dead) {
        if (L.phase === 0) {
          return [makeBox('pokiDeadRegWall', L.regWall.x, L.regWall.y, L.regWall.w, L.regWall.h, {
            role: 'modal', critical: true, focusable: true, zoneLabel: '反例 · 强制登录注册墙',
          })];
        }
        if (L.phase === 1) {
          return [
            makeBox('pokiDeadTopAd', L.topAd.x, L.topAd.y, L.topAd.w, L.topAd.h, {
              role: 'banner', critical: true, focusable: false, zoneLabel: '反例 · 顶部贴片广告',
            }),
            makeBox('pokiDeadSideAd', L.sideAd.x, L.sideAd.y, L.sideAd.w, L.sideAd.h, {
              role: 'panel', critical: true, focusable: true, focusNeighbors: { down: 'pokiDeadBotAd' }, zoneLabel: '反例 · 35% 侧边广告挤占',
            }),
            makeBox('pokiDeadBotAd', L.botAd.x, L.botAd.y, L.botAd.w, L.botAd.h, {
              role: 'banner', critical: true, focusable: true, focusNeighbors: { up: 'pokiDeadSideAd' }, zoneLabel: '反例 · 底部遮挡横幅',
            }),
          ];
        }
        return [makeBox('pokiDeadPopup', L.popup.x, L.popup.y, L.popup.w, L.popup.h, {
          role: 'modal', critical: true, focusable: true, zoneLabel: '反例 · 假关闭暗黑弹窗',
        })];
      }

      if (L.phase === 0) {
        return [
          makeBox('pokiStreak', L.streakBadge.x, L.streakBadge.y, L.streakBadge.w, L.streakBadge.h, {
            role: 'hud', critical: true, focusable: false, zoneLabel: '连胜徽章',
          }),
          makeBox('pokiComplianceBar', L.complianceBar.x, L.complianceBar.y, L.complianceBar.w, L.complianceBar.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: { down: 'pokiPlayCta', left: 'pokiSkinStrip', right: 'pokiPlayCta', up: 'pokiSkinStrip' },
            zoneLabel: '零文字合规图标栏',
          }),
          makeBox('pokiPlayCta', L.playCta.x, L.playCta.y, L.playCta.w, L.playCta.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: { up: 'pokiComplianceBar', down: 'pokiSkinStrip', left: 'pokiComplianceBar', right: 'pokiSkinStrip' },
            zoneLabel: '0-Click 秒开 PLAY CTA',
          }),
          makeBox('pokiSkinStrip', L.skinStrip.x, L.skinStrip.y, L.skinStrip.w, L.skinStrip.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: { up: 'pokiPlayCta', down: 'pokiComplianceBar', left: 'pokiPlayCta', right: 'pokiComplianceBar' },
            zoneLabel: '底部皮肤预览条',
          }),
        ];
      }

      if (L.phase === 1) {
        return [
          makeBox('pokiScoreHud', L.scoreHud.x, L.scoreHud.y, L.scoreHud.w, L.scoreHud.h, {
            role: 'hud', critical: true, focusable: false, zoneLabel: '局内极简分条 (<7%)',
          }),
          makeBox('pokiPauseBtn', L.pauseBtn.x, L.pauseBtn.y, L.pauseBtn.w, L.pauseBtn.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: { up: null, down: null, left: null, right: null },
            zoneLabel: '纯图标暂停键',
          }),
        ];
      }

      const horiz = !L.portrait;
      return [
        makeBox('pokiScoreSummary', L.scoreSummary.x, L.scoreSummary.y, L.scoreSummary.w, L.scoreSummary.h, {
          role: 'banner', critical: true, focusable: false, zoneLabel: '结算分值与最佳纪录',
        }),
        makeBox('pokiSkinUnlock', L.skinUnlock.x, L.skinUnlock.y, L.skinUnlock.w, L.skinUnlock.h, {
          role: 'panel', critical: true, focusable: false, zoneLabel: '皮肤解锁进度条',
        }),
        makeBox('pokiBtnRetry', L.btnRetry.x, L.btnRetry.y, L.btnRetry.w, L.btnRetry.h, {
          role: 'action', critical: true, focusable: true,
          focusNeighbors: horiz
            ? { right: 'pokiBtnReward2x', left: 'pokiBtnDirectClaim', up: null, down: null }
            : { down: 'pokiBtnReward2x', up: 'pokiBtnDirectClaim', left: null, right: null },
          zoneLabel: '主按钮 · 秒重开',
        }),
        makeBox('pokiBtnReward2x', L.btnReward2x.x, L.btnReward2x.y, L.btnReward2x.w, L.btnReward2x.h, {
          role: 'action', critical: true, focusable: true,
          focusNeighbors: horiz
            ? { left: 'pokiBtnRetry', right: 'pokiBtnDirectClaim', up: null, down: null }
            : { up: 'pokiBtnRetry', down: 'pokiBtnDirectClaim', left: null, right: null },
          zoneLabel: '合规 2× 激励按钮',
        }),
        makeBox('pokiBtnDirectClaim', L.btnDirect.x, L.btnDirect.y, L.btnDirect.w, L.btnDirect.h, {
          role: 'action', critical: true, focusable: true,
          focusNeighbors: horiz
            ? { left: 'pokiBtnReward2x', right: 'pokiBtnRetry', up: null, down: null }
            : { up: 'pokiBtnReward2x', down: 'pokiBtnRetry', left: null, right: null },
          zoneLabel: '诚实全对比度直接领取',
        }),
      ];
    },
    render(scene, ctx) {
      const th = getThemeSafe(scene);
      const acc = themeAccents(th);
      const st = getPokiState(scene);
      const L = computePokiLayout(scene);
      const motion = effectiveMotion(scene);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      renderPokiArcadeWorld(scene, ctx, st, L.sz, th);

      // ==================== OFF MODE (Anti-Patterns) ====================
      if (L.dead) {
        if (L.phase === 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.68)';
          ctx.fillRect(0, 0, L.sz.w, L.sz.h);
          const m = L.regWall;
          drawPanelSafe(scene, ctx, m.x, m.y, m.w, m.h, 'normal');
          ctx.textAlign = 'center';
          ctx.font = `900 13px ${FONT_STACK}`;
          ctx.fillStyle = '#e5e7eb';
          ctx.fillText('请先注册并登录游戏账号', m.x + m.w / 2, m.y + 28);
          ctx.font = `500 10px ${FONT_STACK}`;
          ctx.fillStyle = '#9ca3af';
          const lines = [
            '• 请输入手机号获取 6 位短信验证码',
            '• 设置 12 位含大小写及特殊字符密码',
            '• 勾选同意《用户协议》与《广告条款》',
            '• 完成实名认证后方可开始第 1 局',
          ];
          for (let i = 0; i < lines.length; i++) {
            ctx.fillText(clipText(ctx, lines[i], m.w - 20), m.x + m.w / 2, m.y + 56 + i * 24);
          }
          ctx.fillStyle = '#4b5563';
          ctx.fillRect(m.x + 24, m.y + m.h - 46, m.w - 48, 28);
          ctx.fillStyle = '#d1d5db';
          ctx.font = `700 11px ${FONT_STACK}`;
          ctx.fillText('提交注册表单（阻断首屏转化）', m.x + m.w / 2, m.y + m.h - 28);
        } else if (L.phase === 1) {
          const drawAdBlock = (r, txt) => {
            ctx.fillStyle = '#373b47';
            ctx.fillRect(r.x, r.y, r.w, r.h);
            ctx.strokeStyle = '#ff5272';
            ctx.lineWidth = 2;
            ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
            ctx.textAlign = 'center';
            ctx.font = `800 11px ${FONT_STACK}`;
            ctx.fillStyle = '#fbbf24';
            ctx.fillText(clipText(ctx, txt, r.w - 10), r.x + r.w / 2, r.y + r.h / 2 + 4);
          };
          drawAdBlock(L.topAd, 'AD BANNER · 35% 广告挤占核心跑道视野');
          drawAdBlock(L.sideAd, '侧栏贴片');
          drawAdBlock(L.botAd, '底部强制悬浮广告条 · 遮挡操作与跳跃点');
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.72)';
          ctx.fillRect(0, 0, L.sz.w, L.sz.h);
          const p = L.popup;
          drawPanelSafe(scene, ctx, p.x, p.y, p.w, p.h, 'normal');
          ctx.textAlign = 'center';
          ctx.font = `900 13px ${FONT_STACK}`;
          ctx.fillStyle = '#f87171';
          ctx.fillText('强制插屏广告 · 诱导误触反例', p.x + p.w / 2, p.y + 32);
          // Fake tiny low-contrast X
          ctx.fillStyle = '#4b5563';
          ctx.fillRect(L.fakeX.x, L.fakeX.y, L.fakeX.w, L.fakeX.h);
          ctx.fillStyle = '#6b7280';
          ctx.font = `700 9px ${FONT_STACK}`;
          ctx.fillText('x', L.fakeX.x + 7, L.fakeX.y + 10);
          // Giant overlapping fake download & hidden skip
          ctx.fillStyle = '#16a34a';
          ctx.fillRect(p.x + 18, p.y + 58, p.w - 36, 62);
          ctx.fillStyle = '#ffffff';
          ctx.font = `900 15px ${FONT_STACK}`;
          ctx.fillText('立即领取 99999 金币 (广告)', p.x + p.w / 2, p.y + 94);
          ctx.fillStyle = '#4b5563';
          ctx.font = `500 9px ${FONT_STACK}`;
          ctx.fillText('放弃奖励 (极低对比度小字)', p.x + p.w / 2, p.y + p.h - 14);
        }
        ctx.restore();
        return;
      }

      // ==================== ON MODE ====================
      if (L.phase === 0) {
        // 1) Top-Left Streak Badge
        const sb = L.streakBadge;
        drawPanelSafe(scene, ctx, sb.x, sb.y, sb.w, sb.h, 'normal');
        drawIconSafe(scene, ctx, 'lightning', sb.x + 6, sb.y + 6, 16);
        ctx.textAlign = 'left';
        ctx.font = `900 11px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText(clipText(ctx, '5日连胜 · ×2', sb.w - 28), sb.x + 25, sb.y + 18);

        // 2) Top-Right Icon-Only Zero-Text Poki Compliance Bar (Mute / Fullscreen / Skin)
        const cb = L.complianceBar;
        drawPanelSafe(scene, ctx, cb.x, cb.y, cb.w, cb.h, 'normal');
        const btnW = Math.floor((cb.w - 12) / 3);
        const icons = [
          { glyph: st.muted ? '🔇' : '🔊', active: !st.muted },
          { glyph: '⛶', active: st.fullscreen },
          { glyph: '👕', active: true },
        ];
        for (let i = 0; i < 3; i++) {
          const bx = cb.x + 4 + i * (btnW + 2);
          const by = cb.y + 4;
          const bh = cb.h - 8;
          ctx.fillStyle = icons[i].active ? acc.chipBg : 'rgba(185,28,28,0.28)';
          ctx.fillRect(bx, by, btnW, bh);
          ctx.strokeStyle = icons[i].active ? acc.chipBorder : acc.down;
          ctx.lineWidth = 1;
          ctx.strokeRect(bx + 0.5, by + 0.5, btnW - 1, bh - 1);
          ctx.textAlign = 'center';
          ctx.font = `900 12px ${FONT_STACK}`;
          ctx.fillStyle = th.text;
          ctx.fillText(icons[i].glyph, bx + btnW / 2, by + bh - 4);
        }

        // 3) Giant Juicy Breathing 0-Click PLAY CTA Card
        const cta = L.playCta;
        const breathe = motion ? (1 + Math.sin(st.runnerT * 4.0) * 0.024) : 1;
        const sc = clamp(st.ctaScale.value * breathe, 0.85, 1.12);
        const ccx = cta.x + cta.w / 2;
        const ccy = cta.y + cta.h / 2;
        ctx.save();
        ctx.translate(snapPx(scene, ccx), snapPx(scene, ccy));
        ctx.scale(sc, sc);
        ctx.translate(-ccx, -ccy);

        drawPanelSafe(scene, ctx, cta.x, cta.y, cta.w, cta.h, 'normal');
        ctx.textAlign = 'center';
        ctx.font = `900 ${L.compact ? 14 : 16}px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText('ASTRO DASH · 星轨冲刺', ccx, cta.y + (L.compact ? 24 : 28));
        ctx.font = `700 10px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText('0-Click 即开即玩 · 零登录墙 · 实时活背景', ccx, cta.y + (L.compact ? 40 : 46));

        const playH = L.compact ? 40 : 46;
        const playW = cta.w - 28;
        const playX = cta.x + 14;
        const playY = cta.y + cta.h - playH - 12;
        drawStyledButton(scene, ctx, playX, playY, playW, playH, { fill: acc.ctaFill, hi: acc.ctaHi });
        drawIconSafe(scene, ctx, 'play', playX + 18, playY + Math.round((playH - 22) / 2), 22);
        ctx.textAlign = 'center';
        ctx.font = `900 ${L.compact ? 15 : 17}px ${FONT_STACK}`;
        ctx.fillStyle = acc.ctaText;
        ctx.fillText('PLAY · 立即开玩 [Enter]', ccx + 10, playY + Math.round(playH * 0.64));
        ctx.restore();

        // 4) Bottom Slim Skin Preview Strip
        const ss = L.skinStrip;
        drawPanelSafe(scene, ctx, ss.x, ss.y, ss.w, ss.h, 'normal');
        const chipGap = 6;
        const padX = 8;
        const chipW = Math.floor((ss.w - padX * 2 - chipGap * 3) / 4);
        const chipH = ss.h - 10;
        for (let i = 0; i < POKI_SKINS.length; i++) {
          const sk = POKI_SKINS[i];
          const sx = ss.x + padX + i * (chipW + chipGap);
          const sy = ss.y + 5;
          const isSel = i === st.skinIdx;
          drawSlotSafe(scene, ctx, sx, sy, chipW, chipH, { rarityColor: sk.color, selected: isSel });
          const iconSz = Math.min(20, chipH - 8);
          drawIconSafe(scene, ctx, sk.unlocked ? sk.icon : 'lock', sx + 6, sy + Math.round((chipH - iconSz) / 2), iconSz);
          if (chipW >= 74) {
            ctx.textAlign = 'left';
            ctx.font = `800 9.5px ${FONT_STACK}`;
            ctx.fillStyle = sk.unlocked ? th.text : th.muted;
            ctx.fillText(clipText(ctx, sk.name, chipW - iconSz - 12), sx + iconSz + 9, sy + Math.round(chipH * 0.62));
          }
        }
      } else if (L.phase === 1) {
        // Phase 1: Ultra-Clean In-Run HUD (<7% occupancy)
        const sh = L.scoreHud;
        drawPanelSafe(scene, ctx, sh.x, sh.y, sh.w, sh.h, 'normal');
        ctx.textAlign = 'left';
        ctx.font = `900 12.5px ${FONT_STACK}`;
        ctx.fillStyle = th.text;
        ctx.fillText(formatInt(st.score), sh.x + 10, sh.y + 16);

        ctx.textAlign = 'right';
        ctx.font = `900 10.5px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText(`FEVER ×${st.combo}`, sh.x + sh.w - 10, sh.y + 15);

        drawBarSafe(scene, ctx, sh.x + 10, sh.y + 21, sh.w - 20, 4, st.fever, 0, 0, acc.cyan, '#ffffff');

        // Icon-Only Pause Button
        const pb = L.pauseBtn;
        drawPanelSafe(scene, ctx, pb.x, pb.y, pb.w, pb.h, 'slot');
        ctx.fillStyle = th.text;
        ctx.fillRect(pb.x + 10, pb.y + 8, 3, 14);
        ctx.fillRect(pb.x + 17, pb.y + 8, 3, 14);
      } else {
        // Phase 2: Ethical Instant Retry + 2x Rewarded (Zero Dark Patterns)
        ctx.fillStyle = th.isLight ? 'rgba(246,239,224,0.34)' : 'rgba(6,9,18,0.48)';
        ctx.fillRect(0, 0, L.sz.w, L.sz.h);

        // 1) Score + Best Summary
        const ss = L.scoreSummary;
        drawPanelSafe(scene, ctx, ss.x, ss.y, ss.w, ss.h, 'normal');
        drawIconSafe(scene, ctx, 'trophy', ss.x + 12, ss.y + Math.round((ss.h - 24) / 2), 24);
        ctx.textAlign = 'left';
        ctx.font = `900 ${L.portrait ? 13 : 14.5}px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText(`本局得分 ${formatInt(st.score)}`, ss.x + 44, ss.y + (L.compact ? 22 : 26));
        ctx.font = `700 10.5px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText(`历史最佳 ${formatInt(st.bestScore)} · 零强制插屏`, ss.x + 44, ss.y + ss.h - (L.compact ? 10 : 13));

        ctx.textAlign = 'right';
        ctx.font = `900 11.5px ${FONT_STACK}`;
        ctx.fillStyle = acc.up;
        ctx.fillText(st.claimed2x ? '2× 已翻倍!' : '+120 🪙', ss.x + ss.w - 14, ss.y + Math.round(ss.h * 0.56));

        // 2) Center Skin Unlock Progress Card
        const su = L.skinUnlock;
        const bsc = clamp(st.bonusScale.value, 0.92, 1.12);
        ctx.save();
        const sucx = su.x + su.w / 2, sucy = su.y + su.h / 2;
        ctx.translate(snapPx(scene, sucx), snapPx(scene, sucy));
        ctx.scale(bsc, bsc);
        ctx.translate(-sucx, -sucy);
        drawPanelSafe(scene, ctx, su.x, su.y, su.w, su.h, 'normal');
        const iconSz = L.compact ? 28 : 34;
        drawSlotSafe(scene, ctx, su.x + 12, su.y + Math.round((su.h - iconSz - 8) / 2), iconSz + 8, iconSz + 8, {
          rarityColor: st.skinProgress >= 0.99 ? acc.gold : acc.cyan,
          selected: st.skinProgress >= 0.99,
        });
        drawIconSafe(scene, ctx, 'star', su.x + 16, su.y + Math.round((su.h - iconSz) / 2), iconSz);

        const tx = su.x + iconSz + 30;
        const tw = su.w - (tx - su.x) - 14;
        const pct = Math.round(st.skinProgress * 100);
        ctx.textAlign = 'left';
        ctx.font = `900 12px ${FONT_STACK}`;
        ctx.fillStyle = th.text;
        ctx.fillText(clipText(ctx, `星陨滑板解锁进度 · ${pct}%`, tw - 62), tx, su.y + (L.compact ? 22 : 26));
        ctx.textAlign = 'right';
        ctx.font = `900 11px ${FONT_STACK}`;
        ctx.fillStyle = pct >= 100 ? acc.up : acc.gold;
        ctx.fillText(pct >= 100 ? '★ 已解锁' : '78% → 100%', su.x + su.w - 14, su.y + (L.compact ? 22 : 26));

        const barY = su.y + (L.compact ? 32 : Math.round(su.h * 0.44));
        drawBarSafe(scene, ctx, tx, barY, tw, 11, st.skinProgress, 0, st.claimed2x ? 1.0 : 0.78, pct >= 100 ? acc.up : acc.cyan, '#ffffff');
        ctx.textAlign = 'left';
        ctx.font = `700 10px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText(
          clipText(ctx, st.claimed2x ? '已领取 +240 🪙 · 皮肤可立即装备' : '按 [R] 观看可选激励视频获 +240 🪙，或直接领 +120', tw),
          tx,
          su.y + su.h - (L.compact ? 8 : 11)
        );
        ctx.restore();

        // 3) Cleanly separated 3 action buttons (ZERO dark-pattern fake X)
        const btns = [
          { r: L.btnRetry, fill: acc.ctaFill, hi: acc.ctaHi, textCol: acc.ctaText, title: '↻ 秒重开', sub: '[Enter] 0ms 重玩', icon: 'play' },
          { r: L.btnReward2x, fill: acc.secFill, hi: '#ffffff', textCol: acc.secText, title: st.claimed2x ? '✓ 已领 2×' : '🎬 2× 奖励', sub: '[R] +240 🪙 可选', icon: 'ad' },
          { r: L.btnDirect, fill: acc.ghostFill, hi: th.borderHi, textCol: acc.ghostText, title: '直接领取 +120', sub: '零诱导 · 完整对比度', icon: 'coin' },
        ];
        for (let i = 0; i < btns.length; i++) {
          const b = btns[i];
          drawStyledButton(scene, ctx, b.r.x, b.r.y, b.r.w, b.r.h, { fill: b.fill, hi: b.hi });
          const isz = Math.min(20, b.r.h - 16);
          drawIconSafe(scene, ctx, b.icon, b.r.x + 10, b.r.y + Math.round((b.r.h - isz) / 2), isz);
          ctx.textAlign = 'left';
          ctx.font = `900 ${L.compact ? 11 : 12}px ${FONT_STACK}`;
          ctx.fillStyle = b.textCol;
          ctx.fillText(clipText(ctx, b.title, b.r.w - isz - 18), b.r.x + isz + 15, b.r.y + Math.round(b.r.h * 0.46));
          ctx.font = `700 9.5px ${FONT_STACK}`;
          ctx.globalAlpha = 0.88;
          ctx.fillText(clipText(ctx, b.sub, b.r.w - isz - 18), b.r.x + isz + 15, b.r.y + Math.round(b.r.h * 0.78));
          ctx.globalAlpha = 1;
          if (i === st.focusIdx) drawGlideCursorSafe(scene, ctx, b.r);
        }
      }

      // Transient feedback pill inside top-center safe band if non-blocking
      if (st.toastTimer > 0 && st.toastText && L.phase !== 1) {
        ctx.save();
        ctx.font = `800 10.5px ${FONT_STACK}`;
        const tw = Math.min(L.safe.w - 16, Math.ceil(ctx.measureText(st.toastText).width) + 20);
        const tx = L.safe.x + Math.round((L.safe.w - tw) / 2);
        const ty = L.safe.y + 34;
        ctx.fillStyle = th.isLight ? 'rgba(43,30,22,0.92)' : 'rgba(10,14,28,0.92)';
        ctx.fillRect(tx, ty, tw, 20);
        ctx.strokeStyle = acc.gold;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, 19);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff9e6';
        ctx.fillText(clipText(ctx, st.toastText, tw - 10), tx + tw / 2, ty + 14);
        ctx.restore();
      }

      ctx.restore();
    },
  };

  // ============================================================================
  // SCREEN 9: 'ioslobby' —— iOS 手游五栏主城 · 抽卡十连 · 双轨通行证 · 动作轮盘
  // ============================================================================
  const IOS_TABS = [
    { id: 'shop', label: '商店', icon: 'coin', sub: '每日特惠与星币补给' },
    { id: 'hero', label: '英雄', icon: 'armor', sub: '8槽纸娃娃与星阶养成' },
    { id: 'battle', label: '出战', icon: 'sword', sub: '主线第 4 章 · 钟楼回廊', primary: true },
    { id: 'relic', label: '圣物', icon: 'relic', sub: '套装共鸣 · 暴击 +18%' },
    { id: 'pass', label: '通行证', icon: 'crown', sub: '第 3 赛季 · 双轨 Lv.14' },
  ];

  const GACHA_PULLS = [
    { name: '星辉女武神', rarity: 'SSR', color: '#ffd166', icon: 'crown', delay: 0.0 },
    { name: '陨铁重剑', rarity: 'SR', color: '#c084fc', icon: 'sword', delay: 0.12 },
    { name: '月华晶核', rarity: 'R', color: '#66f0ff', icon: 'gem', delay: 0.24 },
    { name: '穹顶圣羽', rarity: 'SSR', color: '#ffd166', icon: 'feather', delay: 0.36 },
    { name: '龙鳞护盾', rarity: 'SR', color: '#c084fc', icon: 'shield', delay: 0.48 },
  ];

  function getIosState(scene) {
    const b = platBucket(scene);
    if (!b.ioslobby) {
      b.ioslobby = {
        viewMode: 'lobby', // 'lobby' | 'wheel'
        activeTab: 2, // elevated center '出战'
        gachaOpen: false,
        gachaT: 0,
        gachaSkipped: false,
        passClaimed: false,
        passLevel: 14,
        stamina: 118,
        coins: 12480,
        gems: 1680,
        passSpring: makeSpring(1, 28, 0.52),
        tabSpring: makeSpring(1, 30, 0.56),
        ultCharge: 0.86,
        wheelT: 0,
        aimingSkill: true,
        toastText: '',
        toastTimer: 0,
      };
    }
    return b.ioslobby;
  }

  function computeIosLayout(scene) {
    const safe = getSafeRect(scene);
    const sz = getCanvasSize(scene);
    const portrait = scene.aspect === '9:16';
    const compact = !portrait && safe.h <= 290;
    const st = getIosState(scene);

    if (scene.deadMode) {
      // OFF anti-pattern: red-dot notification wall colliding with Dynamic Island (y=0) & Home Indicator (y=h)
      const topWall = { x: 0, y: 0, w: sz.w, h: 42 };
      const botWall = { x: 0, y: sz.h - 46, w: sz.w, h: 46 };
      const midWall = { x: 4, y: 46, w: sz.w - 8, h: sz.h - 96 };
      return { safe, sz, portrait, compact, dead: true, topWall, midWall, botWall };
    }

    if (st.viewMode === 'wheel') {
      const hpW = portrait ? Math.min(156, Math.floor((safe.w - 8) * 0.56)) : 192;
      const hpH = 44;
      const wheelHp = { x: safe.x, y: safe.y, w: hpW, h: hpH };

      const mapW = portrait ? Math.min(106, safe.w - hpW - 8) : 138;
      const mapH = portrait ? 44 : 52;
      const wheelMinimap = { x: safe.x + safe.w - mapW, y: safe.y, w: mapW, h: mapH };

      const stickSz = portrait ? Math.min(104, Math.floor((safe.w - 10) * 0.4)) : (compact ? 94 : 108);
      const thumbstick = { x: safe.x, y: safe.y + safe.h - stickSz, w: stickSz, h: stickSz };

      const wheelW = portrait ? Math.min(156, safe.w - stickSz - 8) : (compact ? 170 : 190);
      const wheelH = portrait ? 132 : (compact ? 114 : 136);
      const skillWheel = { x: safe.x + safe.w - wheelW, y: safe.y + safe.h - wheelH, w: wheelW, h: wheelH };

      const cancelW = portrait ? Math.min(126, safe.w) : 138;
      const cancelH = portrait ? 40 : 26;
      const dragCancel = {
        x: safe.x + safe.w - cancelW,
        y: wheelMinimap.y + wheelMinimap.h + 6,
        w: cancelW,
        h: cancelH,
      };

      return {
        safe, sz, portrait, compact, dead: false, viewMode: 'wheel',
        aimingSkill: Boolean(st.aimingSkill),
        wheelHp, wheelMinimap, dragCancel, thumbstick, skillWheel,
      };
    }

    // Lobby View strictly inside asymmetric safe rect
    const gap = compact ? 6 : 8;
    const topH = compact ? 28 : 30;
    const topBar = { x: safe.x, y: safe.y, w: safe.w, h: topH };

    const dockH = portrait ? 56 : (compact ? 44 : 50);
    const bottomDock = { x: safe.x, y: safe.y + safe.h - dockH, w: safe.w, h: dockH };

    const midY = topBar.y + topBar.h + gap;
    const midH = Math.max(80, bottomDock.y - gap - midY);

    if (st.gachaOpen) {
      const gachaStage = { x: safe.x, y: midY, w: safe.w, h: midH };
      return {
        safe, sz, portrait, compact, dead: false, viewMode: 'lobby', gachaOpen: true,
        topBar, gachaStage, bottomDock,
      };
    }

    if (portrait) {
      const heroH = Math.round((midH - gap) * 0.54);
      const passH = midH - gap - heroH;
      const heroBanner = { x: safe.x, y: midY, w: safe.w, h: heroH };
      const battlePass = { x: safe.x, y: heroBanner.y + heroH + gap, w: safe.w, h: passH };
      return {
        safe, sz, portrait, compact, dead: false, viewMode: 'lobby', gachaOpen: false,
        topBar, heroBanner, battlePass, bottomDock,
      };
    }

    const heroW = Math.round((safe.w - gap) * 0.47);
    const passW = safe.w - gap - heroW;
    const heroBanner = { x: safe.x, y: midY, w: heroW, h: midH };
    const battlePass = { x: heroBanner.x + heroW + gap, y: midY, w: passW, h: midH };
    return {
      safe, sz, portrait, compact, dead: false, viewMode: 'lobby', gachaOpen: false,
      topBar, heroBanner, battlePass, bottomDock,
    };
  }

  const iosLobbyScreen = {
    id: 'ioslobby',
    title: 'iOS 手游五栏主城 · 抽卡 · 动作轮盘',
    actions: [
      { id: 'nextTab', label: '切换五栏底坞', key: 'Tab' },
      { id: 'gachaPull', label: '抽卡十连展示', key: 'Enter' },
      { id: 'claimPass', label: '领取双轨通行证', key: 'c' },
      { id: 'toggleWheel', label: '切换动作轮盘 HUD', key: 'w' },
    ],
    init(scene) {
      getIosState(scene);
    },
    onEnter(scene) {
      const st = getIosState(scene);
      if (effectiveMotion(scene)) {
        st.tabSpring.setImmediate(0.88);
        st.tabSpring.target = 1;
      } else {
        st.tabSpring.setImmediate(1);
      }
    },
    step(scene, dt) {
      const st = getIosState(scene);
      const instant = !effectiveMotion(scene) || !(scene.config && scene.config.spring);
      st.passSpring.step(dt, instant);
      st.tabSpring.step(dt, instant);
      st.wheelT += dt;
      if (st.toastTimer > 0) st.toastTimer = Math.max(0, st.toastTimer - dt);
      if (st.gachaOpen && !st.gachaSkipped) {
        st.gachaT = instant ? 1.6 : Math.min(2.0, st.gachaT + dt);
      }
    },
    triggerAction(scene, actionId) {
      const st = getIosState(scene);
      const motion = effectiveMotion(scene);
      if (actionId === 'nextTab' || actionId === 'next' || actionId === 'navRight') {
        st.viewMode = 'lobby';
        st.gachaOpen = false;
        st.activeTab = (st.activeTab + 1) % IOS_TABS.length;
        if (motion) {
          st.tabSpring.setImmediate(0.86);
          st.tabSpring.target = 1;
          st.tabSpring.impulse(2.8);
        }
        playSfxSafe(scene, 'tab');
        return true;
      }
      if (actionId === 'prev' || actionId === 'navLeft') {
        st.viewMode = 'lobby';
        st.gachaOpen = false;
        st.activeTab = (st.activeTab + IOS_TABS.length - 1) % IOS_TABS.length;
        playSfxSafe(scene, 'tab');
        return true;
      }
      if (actionId === 'gachaPull' || actionId === 'confirm') {
        if (st.viewMode === 'wheel') {
          st.aimingSkill = !st.aimingSkill;
          st.toastText = st.aimingSkill ? '长按瞄准中 · 拖至右上「✕ 拖至此处取消」中止施法' : '已松手施放技能 · 按 [Enter/C] 再次预览瞄准取消';
          st.toastTimer = 1.6;
          playSfxSafe(scene, st.aimingSkill ? 'move' : 'confirm');
          return true;
        }
        st.viewMode = 'lobby';
        if (!st.gachaOpen) {
          st.gachaOpen = true;
          st.gachaSkipped = false;
          st.gachaT = motion ? 0 : 1.6;
          st.gems = Math.max(80, st.gems - 160);
          playSfxSafe(scene, 'rank');
        } else if (st.gachaT < 1.1 && !st.gachaSkipped) {
          st.gachaSkipped = true;
          st.gachaT = 1.6;
          playSfxSafe(scene, 'skip');
        } else {
          st.gachaOpen = false;
          playSfxSafe(scene, 'confirm');
        }
        return true;
      }
      if (actionId === 'claimPass') {
        if (st.viewMode === 'wheel') {
          st.aimingSkill = !st.aimingSkill;
          st.toastText = st.aimingSkill ? '长按瞄准中 · 拖至右上「✕ 拖至此处取消」中止施法' : '已取消施法预览 · 按 [C/Enter] 再次开启瞄准';
          st.toastTimer = 1.6;
          playSfxSafe(scene, 'move');
          return true;
        }
        st.viewMode = 'lobby';
        st.gachaOpen = false;
        st.passClaimed = !st.passClaimed;
        if (st.passClaimed) {
          st.coins += 1200;
          st.gems += 200;
          st.toastText = '已领取免费轨 + 进阶轨 Lv.14 全部奖励！';
        } else {
          st.toastText = '已重置通行证里程碑，可再次体验一键领奖';
        }
        st.toastTimer = 1.8;
        if (motion) {
          st.passSpring.setImmediate(1.16);
          st.passSpring.target = 1;
        }
        playSfxSafe(scene, 'equip');
        return true;
      }
      if (actionId === 'toggleWheel') {
        st.viewMode = st.viewMode === 'lobby' ? 'wheel' : 'lobby';
        st.gachaOpen = false;
        st.toastText = st.viewMode === 'wheel' ? '已切换：左手虚拟摇杆 + 右手拇指技能弧轮盘' : '已返回：iOS 五栏拇指主城';
        st.toastTimer = 1.6;
        playSfxSafe(scene, 'tab');
        return true;
      }
      return false;
    },
    getLayoutBoxes(scene) {
      const L = computeIosLayout(scene);
      if (L.dead) {
        return [
          makeBox('iosDeadTopWall', L.topWall.x, L.topWall.y, L.topWall.w, L.topWall.h, {
            role: 'banner', critical: true, focusable: false, zoneLabel: '反例 · 撞击灵动岛顶栏',
          }),
          makeBox('iosDeadRedDots', L.midWall.x, L.midWall.y, L.midWall.w, L.midWall.h, {
            role: 'panel', critical: true, focusable: true, focusNeighbors: { down: 'iosDeadBotWall' }, zoneLabel: '反例 · 99+ 红点轰炸墙',
          }),
          makeBox('iosDeadBotWall', L.botWall.x, L.botWall.y, L.botWall.w, L.botWall.h, {
            role: 'action', critical: true, focusable: true, focusNeighbors: { up: 'iosDeadRedDots' }, zoneLabel: '反例 · 撞击底部横条',
          }),
        ];
      }

      if (L.viewMode === 'wheel') {
        const boxes = [
          makeBox('iosWheelHp', L.wheelHp.x, L.wheelHp.y, L.wheelHp.w, L.wheelHp.h, {
            role: 'hud', critical: true, focusable: false, zoneLabel: '左上紧凑血蓝条',
          }),
          makeBox('iosWheelMinimap', L.wheelMinimap.x, L.wheelMinimap.y, L.wheelMinimap.w, L.wheelMinimap.h, {
            role: 'hud', critical: true, focusable: false, zoneLabel: '右上雷达与延迟',
          }),
        ];
        if (L.aimingSkill) {
          boxes.push(makeBox('iosDragCancel', L.dragCancel.x, L.dragCancel.y, L.dragCancel.w, L.dragCancel.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: { down: 'iosSkillWheel', left: 'iosThumbstick', up: 'iosSkillWheel', right: 'iosThumbstick' },
            zoneLabel: '拖至此处取消目标区',
          }));
          boxes.push(makeBox('iosThumbstick', L.thumbstick.x, L.thumbstick.y, L.thumbstick.w, L.thumbstick.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: { right: 'iosSkillWheel', left: 'iosSkillWheel', up: 'iosDragCancel', down: 'iosSkillWheel' },
            zoneLabel: '左手浮动虚拟摇杆',
          }));
          boxes.push(makeBox('iosSkillWheel', L.skillWheel.x, L.skillWheel.y, L.skillWheel.w, L.skillWheel.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: { left: 'iosThumbstick', right: 'iosThumbstick', up: 'iosDragCancel', down: 'iosThumbstick' },
            zoneLabel: '右手拇指四技能弧轮盘',
          }));
        } else {
          boxes.push(makeBox('iosThumbstick', L.thumbstick.x, L.thumbstick.y, L.thumbstick.w, L.thumbstick.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: { right: 'iosSkillWheel', left: 'iosSkillWheel', up: 'iosSkillWheel', down: 'iosSkillWheel' },
            zoneLabel: '左手浮动虚拟摇杆',
          }));
          boxes.push(makeBox('iosSkillWheel', L.skillWheel.x, L.skillWheel.y, L.skillWheel.w, L.skillWheel.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: { left: 'iosThumbstick', right: 'iosThumbstick', up: 'iosThumbstick', down: 'iosThumbstick' },
            zoneLabel: '右手拇指四技能弧轮盘',
          }));
        }
        return boxes;
      }

      const boxes = [
        makeBox('iosTopBar', L.topBar.x, L.topBar.y, L.topBar.w, L.topBar.h, {
          role: 'hud', critical: true, focusable: false, zoneLabel: '顶部体力与双货币栏',
        }),
      ];
      if (L.gachaOpen) {
        boxes.push(makeBox('iosGachaStage', L.gachaStage.x, L.gachaStage.y, L.gachaStage.w, L.gachaStage.h, {
          role: 'modal', critical: true, focusable: true,
          focusNeighbors: { down: 'iosBottomDock', up: 'iosBottomDock', left: null, right: null },
          zoneLabel: '抽卡十连稀有度光柱揭晓',
        }));
        boxes.push(makeBox('iosBottomDock', L.bottomDock.x, L.bottomDock.y, L.bottomDock.w, L.bottomDock.h, {
          role: 'action', critical: true, focusable: true,
          focusNeighbors: { up: 'iosGachaStage', down: 'iosGachaStage', left: null, right: null },
          zoneLabel: '底部五栏拇指热区坞',
        }));
      } else {
        boxes.push(makeBox('iosHeroBanner', L.heroBanner.x, L.heroBanner.y, L.heroBanner.w, L.heroBanner.h, {
          role: 'panel', critical: true, focusable: true,
          focusNeighbors: L.portrait
            ? { down: 'iosBattlePass', up: 'iosBottomDock', left: null, right: null }
            : { right: 'iosBattlePass', down: 'iosBottomDock', left: 'iosBattlePass', up: 'iosBottomDock' },
          zoneLabel: '核心英雄纸娃娃展示卡',
        }));
        boxes.push(makeBox('iosBattlePass', L.battlePass.x, L.battlePass.y, L.battlePass.w, L.battlePass.h, {
          role: 'panel', critical: true, focusable: true,
          focusNeighbors: L.portrait
            ? { up: 'iosHeroBanner', down: 'iosBottomDock', left: null, right: null }
            : { left: 'iosHeroBanner', down: 'iosBottomDock', right: 'iosHeroBanner', up: 'iosBottomDock' },
          zoneLabel: '免费/进阶双轨通行证',
        }));
        boxes.push(makeBox('iosBottomDock', L.bottomDock.x, L.bottomDock.y, L.bottomDock.w, L.bottomDock.h, {
          role: 'action', critical: true, focusable: true,
          focusNeighbors: L.portrait
            ? { up: 'iosBattlePass', down: 'iosHeroBanner', left: null, right: null }
            : { up: 'iosHeroBanner', down: 'iosBattlePass', left: 'iosHeroBanner', right: 'iosBattlePass' },
          zoneLabel: '底部五栏拇指热区坞',
        }));
      }
      return boxes;
    },
    render(scene, ctx) {
      const th = getThemeSafe(scene);
      const acc = themeAccents(th);
      const st = getIosState(scene);
      const L = computeIosLayout(scene);
      const motion = effectiveMotion(scene);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      drawBackdropSafe(scene, ctx, st.viewMode === 'wheel' ? 'dungeon' : 'sanctum');

      // ==================== OFF MODE (Red-Dot Wall Colliding With Cutouts) ====================
      if (L.dead) {
        const drawRedDot = (x, y, txt) => {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(x, y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = `900 8px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillText(txt, x, y + 3);
        };
        drawPanelSafe(scene, ctx, L.topWall.x, L.topWall.y, L.topWall.w, L.topWall.h, 'normal');
        ctx.textAlign = 'center';
        ctx.font = `900 11px ${FONT_STACK}`;
        ctx.fillStyle = '#f87171';
        ctx.fillText('⚠ 顶栏未避让灵动岛 · 体力 118 · VIP15 · 首充6元 · 累充豪礼', L.sz.w / 2, 20);
        drawRedDot(28, 12, '99+');
        drawRedDot(L.sz.w - 28, 12, '99+');

        drawPanelSafe(scene, ctx, L.midWall.x, L.midWall.y, L.midWall.w, L.midWall.h, 'normal');
        const cols = L.portrait ? 3 : 5;
        const rows = 3;
        const cw = Math.floor((L.midWall.w - 16) / cols);
        const ch = Math.floor((L.midWall.h - 28) / rows);
        const spam = ['限时礼包', '首充双倍', '累充返利', '每日签到', '幸运转盘', 'VIP特权', '战令促销', '七日狂欢', '好友召回', '限时抽卡', '月卡续费', '成长基金', '皮肤直购', '战力榜', '特惠商城'];
        for (let i = 0; i < cols * rows; i++) {
          const r = Math.floor(i / cols), c = i % cols;
          const bx = L.midWall.x + 8 + c * cw;
          const by = L.midWall.y + 18 + r * ch;
          ctx.fillStyle = '#474c5c';
          ctx.fillRect(bx + 2, by + 2, cw - 6, ch - 6);
          ctx.strokeStyle = '#73798c';
          ctx.strokeRect(bx + 2.5, by + 2.5, cw - 7, ch - 7);
          ctx.textAlign = 'center';
          ctx.font = `800 10px ${FONT_STACK}`;
          ctx.fillStyle = '#d1d5db';
          ctx.fillText(spam[i % spam.length], bx + cw / 2 - 1, by + ch / 2 + 3);
          drawRedDot(bx + cw - 10, by + 8, i % 2 === 0 ? '99' : '!');
        }

        drawPanelSafe(scene, ctx, L.botWall.x, L.botWall.y, L.botWall.w, L.botWall.h, 'normal');
        ctx.textAlign = 'center';
        ctx.font = `800 10.5px ${FONT_STACK}`;
        ctx.fillStyle = '#fca5a5';
        ctx.fillText('⚠ 底部按钮紧贴 Home Indicator（极易误触切后台）', L.sz.w / 2, L.botWall.y + 30);
        ctx.restore();
        return;
      }

      // ==================== ON MODE: ACTION WHEEL VIEW ====================
      if (L.viewMode === 'wheel') {
        // Live subtle arena hero silhouette in open middle
        const midX = Math.round(L.sz.w * 0.5);
        const midY = Math.round(L.sz.h * 0.46);
        const bob = motion ? Math.sin(st.wheelT * 4.2) * 3 : 0;
        drawPaperdollSafe(scene, ctx, midX - 36, midY + bob, L.portrait ? 3 : 4);
        // Target practice reticle on right side of open stage
        ctx.strokeStyle = acc.down;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(midX + 48, midY - 6, 16, 0, Math.PI * 2);
        ctx.stroke();
        drawIconSafe(scene, ctx, 'crosshair', midX + 36, midY - 18, 24);

        // 1) Top-Left Compact HP/MP
        const hp = L.wheelHp;
        drawPanelSafe(scene, ctx, hp.x, hp.y, hp.w, hp.h, 'normal');
        drawIconSafe(scene, ctx, 'heart', hp.x + 7, hp.y + 10, 20);
        const bx = hp.x + 32, bw = hp.w - 42;
        ctx.textAlign = 'left';
        ctx.font = `900 9.5px ${FONT_STACK}`;
        ctx.fillStyle = th.text;
        ctx.fillText('Lv.14 星辉骑士', bx, hp.y + 13);
        drawBarSafe(scene, ctx, bx, hp.y + 17, bw, 9, 0.84, 0.92, 0, th.hp, th.hpHi);
        drawBarSafe(scene, ctx, bx, hp.y + 30, bw, 6, 0.68, 0, 0, th.mp, th.mpHi);

        // 2) Top-Right Tactical Minimap + Ping
        const mm = L.wheelMinimap;
        drawPanelSafe(scene, ctx, mm.x, mm.y, mm.w, mm.h, 'normal');
        const radX = mm.x + 22, radY = mm.y + Math.round(mm.h / 2), radR = Math.min(14, Math.floor(mm.h * 0.34));
        ctx.fillStyle = th.slotBg;
        ctx.beginPath();
        ctx.arc(radX, radY, radR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = acc.cyan;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Player dot + enemy blip
        ctx.fillStyle = acc.up;
        ctx.fillRect(radX - 2, radY - 2, 4, 4);
        ctx.fillStyle = acc.down;
        ctx.fillRect(radX + 5, radY - 6, 4, 4);
        ctx.textAlign = 'left';
        ctx.font = `900 10px ${FONT_STACK}`;
        ctx.fillStyle = acc.up;
        ctx.fillText('38ms', mm.x + 42, mm.y + 19);
        ctx.font = `700 9px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText(clipText(ctx, '[W] 回主城', mm.w - 46), mm.x + 42, mm.y + mm.h - 10);

        // 3) Bottom-Left Floating Virtual Thumbstick
        const ts = L.thumbstick;
        const scx = ts.x + ts.w / 2;
        const scy = ts.y + ts.h / 2;
        const outerR = Math.floor(Math.min(ts.w, ts.h) * 0.44);
        ctx.fillStyle = th.isLight ? 'rgba(246,239,224,0.68)' : 'rgba(14,20,38,0.64)';
        ctx.beginPath();
        ctx.arc(scx, scy, outerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = acc.cyan;
        ctx.lineWidth = 2;
        ctx.stroke();
        // 4 directional ticks
        ctx.fillStyle = th.muted;
        ctx.fillRect(scx - 2, scy - outerR + 4, 4, 5);
        ctx.fillRect(scx - 2, scy + outerR - 9, 4, 5);
        ctx.fillRect(scx - outerR + 4, scy - 2, 5, 4);
        ctx.fillRect(scx + outerR - 9, scy - 2, 5, 4);
        // Animated inner thumb knob
        const ang = motion ? st.wheelT * 1.9 : 0.6;
        const kx = scx + Math.cos(ang) * outerR * 0.34;
        const ky = scy + Math.sin(ang) * outerR * 0.34;
        ctx.fillStyle = acc.gold;
        ctx.beginPath();
        ctx.arc(kx, ky, Math.round(outerR * 0.36), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = th.outline;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.font = `800 9px ${FONT_STACK}`;
        ctx.fillStyle = th.text;
        ctx.fillText('移动摇杆', scx, ts.y + ts.h - 3);

        // 4) Bottom-Right Thumb-Arc 4-Skill Wheel (Primary + 3 Arc Skills + Ult Charge)
        const sw = L.skillWheel;
        // Subtle bounding halo strictly inside sw
        ctx.fillStyle = th.isLight ? 'rgba(246,239,224,0.52)' : 'rgba(12,16,32,0.48)';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(sw.x, sw.y, sw.w, sw.h, 12) : ctx.rect(sw.x, sw.y, sw.w, sw.h);
        ctx.fill();
        ctx.strokeStyle = acc.divider;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const priR = Math.min(26, Math.floor(Math.min(sw.w, sw.h) * 0.22));
        const priX = sw.x + sw.w - priR - 12;
        const priY = sw.y + sw.h - priR - 12;

        // Primary Attack Circle
        ctx.fillStyle = acc.ctaFill;
        ctx.beginPath();
        ctx.arc(priX, priY, priR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = acc.gold;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        drawIconSafe(scene, ctx, 'sword', priX - 10, priY - 12, 20);
        ctx.textAlign = 'center';
        ctx.font = `900 8.5px ${FONT_STACK}`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText('普攻', priX, priY + priR - 5);

        // 3 Cooldown Skill Orbs + Ult Orb arranged along thumb arc strictly inside sw
        const arcR = Math.min(priX - sw.x - 22, priY - sw.y - 22);
        const skills = [
          { ang: Math.PI, icon: 'feather', label: '闪避', cd: 0, col: acc.cyan },
          { ang: Math.PI * 1.18, icon: 'shield', label: '格挡', cd: 0.35, col: acc.up },
          { ang: Math.PI * 1.37, icon: 'lightning', label: '斩击', cd: 0.65, col: acc.purple },
          { ang: Math.PI * 1.56, icon: 'star', label: '奥义', cd: 0, ult: true, col: acc.gold },
        ];
        const orbR = Math.min(18, Math.max(13, Math.floor(Math.min(sw.w, sw.h) * 0.13)));
        for (let i = 0; i < skills.length; i++) {
          const sk = skills[i];
          const ox = clamp(priX + Math.cos(sk.ang) * arcR, sw.x + orbR + 4, sw.x + sw.w - orbR - 4);
          const oy = clamp(priY + Math.sin(sk.ang) * arcR, sw.y + orbR + 4, sw.y + sw.h - orbR - 4);
          ctx.fillStyle = th.panelBg;
          ctx.beginPath();
          ctx.arc(ox, oy, orbR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = sk.col;
          ctx.lineWidth = sk.ult ? 2.5 : 1.8;
          ctx.stroke();

          if (sk.ult) {
            const charge = 0.72 + (motion ? 0.25 * (0.5 + 0.5 * Math.sin(st.wheelT * 2.2)) : 0.14);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(ox, oy, orbR + 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
            ctx.stroke();
          } else if (sk.cd > 0) {
            const liveCd = motion ? ((sk.cd + st.wheelT * 0.18) % 1) : sk.cd;
            ctx.fillStyle = 'rgba(0,0,0,0.52)';
            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.arc(ox, oy, orbR - 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - liveCd));
            ctx.closePath();
            ctx.fill();
          }
          drawIconSafe(scene, ctx, sk.icon, ox - 8, oy - 9, 16);
          ctx.textAlign = 'center';
          ctx.font = `800 8px ${FONT_STACK}`;
          ctx.fillStyle = th.text;
          ctx.fillText(sk.label, ox, oy + orbR - 2);
        }

        // 5) Top-Right Drag-to-Cancel Target Pill when aiming/holding a skill
        if (L.aimingSkill && L.dragCancel) {
          const dc = L.dragCancel;
          const pulse = motion ? (0.72 + 0.28 * Math.sin(st.wheelT * 6.5)) : 0.92;
          // Dashed drag-cancel guide line from Ult/Aimed skill orb toward cancel pill
          const srcX = clamp(priX + Math.cos(Math.PI * 1.56) * arcR, sw.x + orbR + 4, sw.x + sw.w - orbR - 4);
          const srcY = clamp(priY + Math.sin(Math.PI * 1.56) * arcR, sw.y + orbR + 4, sw.y + sw.h - orbR - 4);
          ctx.save();
          ctx.strokeStyle = th.isLight ? 'rgba(185,28,28,0.62)' : `rgba(255,107,122,${(0.55 * pulse).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(srcX, srcY - orbR - 2);
          ctx.lineTo(dc.x + dc.w * 0.5, dc.y + dc.h + 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          drawStyledButton(scene, ctx, dc.x, dc.y, dc.w, dc.h, {
            fill: th.isLight ? '#b91c1c' : '#991b1b',
            hi: '#ff8fa3',
          });
          ctx.textAlign = 'center';
          ctx.font = `900 ${L.portrait ? 10 : 10.5}px ${FONT_STACK}`;
          ctx.fillStyle = '#ffffff';
          ctx.fillText('✕ 拖至此处取消', dc.x + dc.w / 2, dc.y + Math.round(dc.h * 0.5) + 4);
        }

        ctx.restore();
        return;
      }

      // ==================== ON MODE: 5-TAB LIVE-OPS LOBBY VIEW ====================
      // 1) Top Bar: Stamina + Dual Currency (Coins & Gems)
      const tb = L.topBar;
      drawPanelSafe(scene, ctx, tb.x, tb.y, tb.w, tb.h, 'normal');
      const items = [
        { icon: 'lightning', txt: `${st.stamina}/120`, col: acc.up },
        { icon: 'coin', txt: formatInt(st.coins), col: acc.gold },
        { icon: 'gem', txt: formatInt(st.gems), col: acc.cyan },
      ];
      const segW = Math.floor((tb.w - (L.portrait ? 16 : 112)) / 3);
      for (let i = 0; i < items.length; i++) {
        const ix = tb.x + 8 + i * segW;
        drawIconSafe(scene, ctx, items[i].icon, ix, tb.y + Math.round((tb.h - 16) / 2), 16);
        ctx.textAlign = 'left';
        ctx.font = `900 ${L.portrait ? 10 : 11}px ${FONT_STACK}`;
        ctx.fillStyle = items[i].col;
        ctx.fillText(clipText(ctx, items[i].txt, segW - 22), ix + 20, tb.y + Math.round(tb.h * 0.64));
      }
      if (!L.portrait) {
        ctx.textAlign = 'right';
        ctx.font = `800 10px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText('[W] 动作轮盘 HUD', tb.x + tb.w - 10, tb.y + Math.round(tb.h * 0.64));
      }

      // 2) Middle Band: Gacha Pull Reveal OR Hero Banner + Dual-Track Battle Pass
      if (L.gachaOpen) {
        const gs = L.gachaStage;
        drawPanelSafe(scene, ctx, gs.x, gs.y, gs.w, gs.h, 'normal');
        ctx.textAlign = 'left';
        ctx.font = `900 ${L.portrait ? 12 : 13}px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText('★ 星辉十连 · 稀有度光柱揭晓', gs.x + 12, gs.y + 21);
        ctx.textAlign = 'right';
        ctx.font = `800 9.5px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText(st.gachaT >= 1.1 ? '[Enter] 返回主城' : '[Enter] 一键跳过', gs.x + gs.w - 12, gs.y + 21);

        const pad = 10;
        const topOff = 30;
        const innerW = gs.w - pad * 2;
        const innerH = gs.h - topOff - 10;

        for (let i = 0; i < GACHA_PULLS.length; i++) {
          const card = GACHA_PULLS[i];
          let cx0, cy0, cw, ch;
          if (L.portrait) {
            // 2 cards top row, 3 cards bottom row
            const row = i < 2 ? 0 : 1;
            const colsInRow = row === 0 ? 2 : 3;
            const col = row === 0 ? i : (i - 2);
            const cgap = 6;
            cw = Math.floor((innerW - cgap * (colsInRow - 1)) / colsInRow);
            ch = Math.floor((innerH - cgap) / 2);
            cx0 = gs.x + pad + col * (cw + cgap);
            cy0 = gs.y + topOff + row * (ch + cgap);
          } else {
            const cgap = 6;
            cw = Math.floor((innerW - cgap * 4) / 5);
            ch = innerH;
            cx0 = gs.x + pad + i * (cw + cgap);
            cy0 = gs.y + topOff;
          }

          const flipProg = st.gachaSkipped ? 1 : clamp((st.gachaT - card.delay) / 0.34, 0, 1);
          const faceUp = flipProg >= 0.5;
          const sx = Math.max(0.08, Math.abs(Math.cos(flipProg * Math.PI)));

          // Rarity Light Beam behind card
          if (flipProg > 0.05) {
            ctx.fillStyle = card.color;
            ctx.globalAlpha = faceUp ? 0.16 : 0.28;
            ctx.fillRect(cx0 + Math.round(cw * 0.2), cy0, Math.round(cw * 0.6), ch);
            ctx.globalAlpha = 1;
          }

          const ccx = cx0 + cw / 2, ccy = cy0 + ch / 2;
          ctx.save();
          ctx.translate(snapPx(scene, ccx), snapPx(scene, ccy));
          ctx.scale(sx, 1);
          ctx.translate(-ccx, -ccy);

          drawSlotSafe(scene, ctx, cx0, cy0, cw, ch, {
            rarityColor: faceUp ? card.color : th.borderLo,
            selected: faceUp && card.rarity === 'SSR',
            targetHighlight: faceUp && card.rarity === 'SSR',
          });

          if (!faceUp) {
            ctx.textAlign = 'center';
            ctx.font = `900 14px ${FONT_STACK}`;
            ctx.fillStyle = card.color;
            ctx.fillText('✦', ccx, ccy + 5);
          } else {
            const isz = Math.min(28, cw - 16, Math.floor(ch * 0.34));
            drawIconSafe(scene, ctx, card.icon, Math.round(ccx - isz / 2), cy0 + Math.round(ch * 0.24), isz);
            ctx.textAlign = 'center';
            ctx.font = `900 11px ${FONT_STACK}`;
            ctx.fillStyle = th.isLight ? th.borderLo : card.color;
            ctx.fillText(card.rarity, ccx, cy0 + Math.round(ch * 0.24) - 4);
            ctx.font = `800 ${L.portrait ? 9.5 : 10.5}px ${FONT_STACK}`;
            ctx.fillStyle = th.text;
            ctx.fillText(clipText(ctx, card.name, cw - 8), ccx, cy0 + ch - 12);
          }
          ctx.restore();
        }
      } else {
        // 2A) Featured Hero Paperdoll Banner
        const hb = L.heroBanner;
        drawPanelSafe(scene, ctx, hb.x, hb.y, hb.w, hb.h, 'normal');
        const activeTabObj = IOS_TABS[st.activeTab];

        // Subtle pedestal glow
        const dollX = hb.x + Math.round(hb.w * 0.28);
        const dollY = hb.y + Math.round(hb.h * 0.56);
        const dollScale = L.compact ? 3 : (L.portrait ? 3 : 4);
        ctx.fillStyle = th.isLight ? 'rgba(146,64,14,0.14)' : 'rgba(102,240,255,0.14)';
        ctx.beginPath();
        ctx.ellipse(dollX, dollY + dollScale * 7, 30, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        drawPaperdollSafe(scene, ctx, dollX, dollY, dollScale);

        const infoX = hb.x + Math.round(hb.w * 0.52);
        const infoW = hb.w - (infoX - hb.x) - 10;
        ctx.textAlign = 'left';
        ctx.font = `900 ${L.compact ? 11.5 : 12.5}px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText(clipText(ctx, `当前页签 · ${activeTabObj.label}`, infoW), infoX, hb.y + 24);

        ctx.font = `800 10.5px ${FONT_STACK}`;
        ctx.fillStyle = th.text;
        ctx.fillText(clipText(ctx, '星辉骑士 · 战力 18,420', infoW), infoX, hb.y + 44);

        ctx.font = `700 9.5px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText(clipText(ctx, activeTabObj.sub, infoW), infoX, hb.y + 62);

        // Gacha Pull CTA Button inside Hero Banner
        const gBtnH = L.compact ? 32 : 36;
        const gBtnY = hb.y + hb.h - gBtnH - 10;
        drawStyledButton(scene, ctx, infoX, gBtnY, Math.max(84, infoW), gBtnH, { fill: acc.secFill, hi: '#ffffff' });
        ctx.textAlign = 'center';
        ctx.font = `900 ${L.compact ? 10 : 11}px ${FONT_STACK}`;
        ctx.fillStyle = acc.secText;
        ctx.fillText(clipText(ctx, '★ 十连抽卡 [Enter]', Math.max(70, infoW - 8)), infoX + Math.max(84, infoW) / 2, gBtnY + Math.round(gBtnH * 0.62));

        // 2B) Dual-Track Battle Pass Card (Free Track vs Premium Track + [C] Claim)
        const bp = L.battlePass;
        const psc = clamp(st.passSpring.value, 0.94, 1.08);
        ctx.save();
        const bpcx = bp.x + bp.w / 2, bpcy = bp.y + bp.h / 2;
        ctx.translate(snapPx(scene, bpcx), snapPx(scene, bpcy));
        ctx.scale(psc, psc);
        ctx.translate(-bpcx, -bpcy);

        drawPanelSafe(scene, ctx, bp.x, bp.y, bp.w, bp.h, 'normal');
        ctx.textAlign = 'left';
        ctx.font = `900 12px ${FONT_STACK}`;
        ctx.fillStyle = th.text;
        ctx.fillText(`双轨通行证 · Lv.${st.passLevel}`, bp.x + 10, bp.y + 20);
        ctx.textAlign = 'right';
        ctx.font = `800 9.5px ${FONT_STACK}`;
        ctx.fillStyle = st.passClaimed ? acc.up : acc.gold;
        ctx.fillText(st.passClaimed ? '✓ 已全部领取' : '待领 2 项', bp.x + bp.w - 10, bp.y + 20);

        // Pass XP bar
        drawBarSafe(scene, ctx, bp.x + 10, bp.y + 26, bp.w - 20, 7, 0.78, 0, 0, acc.gold, '#ffffff');

        // Dual tracks (Free + Premium)
        const claimH = L.compact ? 26 : 30;
        const tracksTop = bp.y + 39;
        const tracksBot = bp.y + bp.h - claimH - 14;
        const rowH = Math.max(24, Math.floor((tracksBot - tracksTop - 6) / 2));

        const tracks = [
          { label: '免费轨', badgeCol: acc.cyan, icon: 'coin', reward: '星币 ×1,200', y: tracksTop },
          { label: '进阶轨', badgeCol: acc.gold, icon: 'crown', reward: '星钻 ×200 + 限定头冠', y: tracksTop + rowH + 6 },
        ];
        for (let i = 0; i < tracks.length; i++) {
          const tr = tracks[i];
          drawSlotSafe(scene, ctx, bp.x + 10, tr.y, bp.w - 20, rowH, {
            rarityColor: tr.badgeCol,
            selected: !st.passClaimed && i === 1,
          });
          const isz = Math.min(20, rowH - 8);
          drawIconSafe(scene, ctx, tr.icon, bp.x + 16, tr.y + Math.round((rowH - isz) / 2), isz);
          ctx.textAlign = 'left';
          ctx.font = `900 10px ${FONT_STACK}`;
          ctx.fillStyle = tr.badgeCol;
          ctx.fillText(tr.label, bp.x + 22 + isz, tr.y + Math.round(rowH * 0.44));
          ctx.font = `700 9.5px ${FONT_STACK}`;
          ctx.fillStyle = th.text;
          ctx.fillText(clipText(ctx, tr.reward, bp.w - isz - 96), bp.x + 22 + isz, tr.y + Math.round(rowH * 0.80));
          ctx.textAlign = 'right';
          ctx.font = `900 9.5px ${FONT_STACK}`;
          ctx.fillStyle = st.passClaimed ? acc.up : acc.gold;
          ctx.fillText(st.passClaimed ? '已领' : '可领', bp.x + bp.w - 18, tr.y + Math.round(rowH * 0.62));
        }

        // Claim Button
        const cBtnY = bp.y + bp.h - claimH - 8;
        drawStyledButton(scene, ctx, bp.x + 10, cBtnY, bp.w - 20, claimH, {
          fill: st.passClaimed ? acc.ghostFill : acc.ctaFill,
          hi: st.passClaimed ? th.borderHi : acc.ctaHi,
        });
        ctx.textAlign = 'center';
        ctx.font = `900 10.5px ${FONT_STACK}`;
        ctx.fillStyle = st.passClaimed ? acc.ghostText : acc.ctaText;
        ctx.fillText(st.passClaimed ? '✓ Lv.14 双轨已领取 · [C] 重置预览' : '一键领取双轨奖励 [C]', bp.x + bp.w / 2, cBtnY + Math.round(claimH * 0.64));
        ctx.restore();
      }

      // 3) Bottom 5-Tab Thumb-Zone Dock (with elevated center '⚔ 出战' CTA strictly inside dock!)
      const dk = L.bottomDock;
      drawPanelSafe(scene, ctx, dk.x, dk.y + 6, dk.w, dk.h - 6, 'normal');
      const tabW = Math.floor((dk.w - 16) / 5);
      for (let i = 0; i < IOS_TABS.length; i++) {
        const tab = IOS_TABS[i];
        const isSel = i === st.activeTab;
        const tx = dk.x + 8 + i * tabW;
        const isPrimary = Boolean(tab.primary);
        const ty = isPrimary ? dk.y + 1 : dk.y + 10;
        const tht = isPrimary ? dk.h - 4 : dk.h - 14;
        const tw = tabW - 4;

        if (isPrimary) {
          drawStyledButton(scene, ctx, tx + 2, ty, tw, tht, {
            fill: isSel ? acc.ctaFill : acc.secFill,
            hi: isSel ? acc.ctaHi : '#ffffff',
          });
        } else {
          drawSlotSafe(scene, ctx, tx + 2, ty, tw, tht, {
            selected: isSel,
            rarityColor: isSel ? acc.gold : null,
          });
        }
        const isz = Math.min(18, tht - 16);
        drawIconSafe(scene, ctx, tab.icon, tx + 2 + Math.round((tw - isz) / 2), ty + 4, isz);
        ctx.textAlign = 'center';
        ctx.font = `900 ${L.portrait ? 9 : 10}px ${FONT_STACK}`;
        ctx.fillStyle = isPrimary ? (isSel ? acc.ctaText : acc.secText) : (isSel ? acc.gold : th.text);
        ctx.fillText(isPrimary ? `⚔${tab.label}` : tab.label, tx + 2 + tw / 2, ty + tht - 5);

        if (isSel) drawGlideCursorSafe(scene, ctx, { x: tx + 2, y: ty, w: tw, h: tht });
      }

      if (st.toastTimer > 0 && st.toastText) {
        ctx.save();
        ctx.font = `800 10px ${FONT_STACK}`;
        const tw = Math.min(L.safe.w - 16, Math.ceil(ctx.measureText(st.toastText).width) + 20);
        const tx = L.safe.x + Math.round((L.safe.w - tw) / 2);
        const ty = L.topBar.y + L.topBar.h + 4;
        ctx.fillStyle = th.isLight ? 'rgba(43,30,22,0.92)' : 'rgba(10,14,28,0.92)';
        ctx.fillRect(tx, ty, tw, 19);
        ctx.strokeStyle = acc.gold;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, 18);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff9e6';
        ctx.fillText(clipText(ctx, st.toastText, tw - 10), tx + tw / 2, ty + 13);
        ctx.restore();
      }

      ctx.restore();
    },
  };

  // ============================================================================
  // SCREEN 10: 'builder' —— Steam 策略建造/塔防蓝图坞 & 射击/生存八向快捷轮盘
  // ============================================================================
  const TD_CATEGORIES = ['资源', '防御', '科技', '装饰'];
  const TD_BLUEPRINTS = [
    { id: 'turret_star', name: '星能炮塔', cat: 1, cost: 60, dps: 42, range: 2.3, icon: 'turret', col: '#66f0ff' },
    { id: 'tower_pulse', name: '脉冲阻滞', cat: 1, cost: 45, dps: 18, range: 2.0, icon: 'lightning', col: '#c084fc' },
    { id: 'reactor', name: '聚能矿井', cat: 0, cost: 80, dps: 0, range: 1.4, icon: 'wrench', col: '#ffd166' },
    { id: 'prism', name: '光棱哨戒', cat: 2, cost: 70, dps: 56, range: 2.6, icon: 'star', col: '#7ef29d' },
  ];
  const TD_PRIORITIES = ['首领优先', '最近优先', '群伤'];

  const RADIAL_SECTORS = [
    { id: 'rifle', label: '步枪', icon: 'crosshair', col: '#66f0ff', desc: '精确点射 · 24/30' },
    { id: 'shotgun', label: '散弹', icon: 'sword', col: '#ff758f', desc: '近距破盾 · 6/6' },
    { id: 'medkit', label: '医疗', icon: 'potion', col: '#7ef29d', desc: '瞬回 +45 HP' },
    { id: 'shield', label: '护盾', icon: 'shield', col: '#56d8f5', desc: '展开战术屏障' },
    { id: 'ping', label: '标记', icon: 'map', col: '#ffd166', desc: 'NW 315° 战术标点' },
    { id: 'build', label: '建造', icon: 'wrench', col: '#ffaa2b', desc: '部署掩体哨戒' },
    { id: 'throw', label: '投掷', icon: 'lightning', col: '#c084fc', desc: '脉冲破盾手雷' },
    { id: 'retreat', label: '撤退', icon: 'feather', col: '#fda4af', desc: '战术脱离信号' },
  ];

  const GHOST_SPOTS = [
    { col: 4, row: 1 },
    { col: 2, row: 3 },
    { col: 5, row: 3 },
    { col: 1, row: 1 },
  ];

  const SURVIVAL_RECIPES = [
    { id: 'medkit', name: '营地急救包', icon: 'potion', col: '#7ef29d', reqText: '草药 2/2 · 绳索 1/1', matA: '草药', needA: 2, matB: '绳索', needB: 1 },
    { id: 'ironaxe', name: '加固铁斧', icon: 'sword', col: '#66f0ff', reqText: '铁锭 3/3 · 木板 4/4', matA: '铁锭', needA: 3, matB: '木板', needB: 4 },
    { id: 'flare', name: '营火信号弹', icon: 'lightning', col: '#ffd166', reqText: '火药 2/2 · 木板 2/2', matA: '火药', needA: 2, matB: '木板', needB: 2 },
  ];

  function getBuilderState(scene) {
    const b = platBucket(scene);
    if (!b.builder) {
      b.builder = {
        genre: 'td', // 'td' | 'radial' | 'crate'
        selectedSlot: 0,
        priorityIdx: 0,
        resources: 240,
        incomeRate: 18,
        powerPct: 82,
        wave: 7,
        waveMax: 15,
        turretLevel: 2,
        placedTurrets: [
          { col: 1, row: 1, bpIdx: 0 },
          { col: 4, row: 3, bpIdx: 1 },
        ],
        ghostSpotIdx: 0,
        simT: 0,
        placePulse: 0,
        radialIdx: 0,
        sectorSprings: RADIAL_SECTORS.map((_, i) => makeSpring(i === 0 ? 1 : 0, 28, 0.58)),
        ammo: 24,
        ammoMax: 30,
        stamina: 0.78,
        lastCmd: '已就绪 · [→] 选扇区 · [Enter] 执行',
        // Survival Split-Crate & Quick Craft state
        packItems: [
          { name: '木板', icon: 'scroll', count: 12, col: '#d4a373' },
          { name: '铁锭', icon: 'wrench', count: 6, col: '#98c1ff' },
          { name: '草药', icon: 'potion', count: 4, col: '#7ef29d' },
          { name: '绳索', icon: 'feather', count: 5, col: '#ffd166' },
          { name: '火药', icon: 'lightning', count: 3, col: '#ff758f' },
          { name: '净水', icon: 'gem', count: 2, col: '#66f0ff' },
        ],
        crateItems: [
          { name: '松木', icon: 'scroll', count: 16, col: '#d4a373' },
          { name: '铁锭', icon: 'wrench', count: 8, col: '#98c1ff' },
          { name: '草药', icon: 'potion', count: 6, col: '#7ef29d' },
          { name: '齿轮', icon: 'turret', count: 4, col: '#c084fc' },
          null,
          null,
        ],
        crateIdx: 0,
        recipeIdx: 0,
        weightKg: 18.4,
        weightMax: 35.0,
        craftedCount: 0,
        toastText: '',
        toastTimer: 0,
      };
    }
    return b.builder;
  }

  function computeBuilderLayout(scene) {
    const safe = getSafeRect(scene);
    const sz = getCanvasSize(scene);
    const portrait = scene.aspect === '9:16';
    const compact = !portrait && safe.h <= 290;
    const st = getBuilderState(scene);

    if (scene.deadMode) {
      if (st.genre === 'td') {
        const tableW = Math.round(sz.w * 0.48);
        const deadTable = { x: 4, y: 4, w: tableW, h: sz.h - 8 };
        const deadGrid = { x: tableW + 8, y: 4, w: sz.w - tableW - 12, h: sz.h - 8 };
        return { safe, sz, portrait, compact, dead: true, genre: 'td', deadTable, deadGrid };
      }
      if (st.genre === 'crate') {
        const dumpW = Math.min(sz.w - 16, 310);
        const dumpH = Math.min(sz.h - 16, 252);
        const deadCrate = { x: Math.round((sz.w - dumpW) / 2), y: Math.round((sz.h - dumpH) / 2), w: dumpW, h: dumpH };
        return { safe, sz, portrait, compact, dead: true, genre: 'crate', deadCrate };
      }
      const listW = Math.min(240, sz.w - 20);
      const listH = Math.min(230, sz.h - 20);
      const deadList = { x: Math.round((sz.w - listW) / 2), y: Math.round((sz.h - listH) / 2), w: listW, h: listH };
      return { safe, sz, portrait, compact, dead: true, genre: 'radial', deadList };
    }

    const gap = compact ? 6 : 8;

    if (st.genre === 'crate') {
      const topH = compact ? 26 : 28;
      const crateTopBar = { x: safe.x, y: safe.y, w: safe.w, h: topH };
      const midY = crateTopBar.y + crateTopBar.h + gap;
      const midH = Math.max(120, safe.y + safe.h - midY);

      if (portrait) {
        const worldH = Math.round((midH - gap * 2) * 0.36);
        const packH = Math.round((midH - gap * 2) * 0.34);
        const craftH = midH - gap * 2 - worldH - packH;
        const crateWorldBox = { x: safe.x, y: midY, w: safe.w, h: worldH };
        const cratePlayerPack = { x: safe.x, y: crateWorldBox.y + worldH + gap, w: safe.w, h: packH };
        const crateQuickCraft = { x: safe.x, y: cratePlayerPack.y + packH + gap, w: safe.w, h: craftH };
        return {
          safe, sz, portrait, compact, dead: false, genre: 'crate',
          crateTopBar, cratePlayerPack, crateQuickCraft, crateWorldBox,
        };
      }

      const leftW = Math.round((safe.w - gap) * 0.50);
      const rightW = safe.w - gap - leftW;
      const packH = Math.round((midH - gap) * 0.52);
      const craftH = midH - gap - packH;
      const cratePlayerPack = { x: safe.x, y: midY, w: leftW, h: packH };
      const crateQuickCraft = { x: safe.x, y: cratePlayerPack.y + packH + gap, w: leftW, h: craftH };
      const crateWorldBox = { x: safe.x + leftW + gap, y: midY, w: rightW, h: midH };
      return {
        safe, sz, portrait, compact, dead: false, genre: 'crate',
        crateTopBar, cratePlayerPack, crateQuickCraft, crateWorldBox,
      };
    }

    if (st.genre === 'td') {
      const topH = compact ? 26 : 28;
      const topTicker = { x: safe.x, y: safe.y, w: safe.w, h: topH };

      if (portrait) {
        const dockH = 74;
        const inspH = 78;
        const blueprintDock = { x: safe.x, y: safe.y + safe.h - dockH, w: safe.w, h: dockH };
        const inspector = { x: safe.x, y: blueprintDock.y - gap - inspH, w: safe.w, h: inspH };
        const gridY = topTicker.y + topTicker.h + gap;
        const gridH = Math.max(80, inspector.y - gap - gridY);
        const gridStage = { x: safe.x, y: gridY, w: safe.w, h: gridH };
        return {
          safe, sz, portrait, compact, dead: false, genre: 'td',
          topTicker, gridStage, inspector, blueprintDock,
        };
      }

      const dockH = compact ? 64 : 70;
      const blueprintDock = { x: safe.x, y: safe.y + safe.h - dockH, w: safe.w, h: dockH };
      const midY = topTicker.y + topTicker.h + gap;
      const midH = Math.max(80, blueprintDock.y - gap - midY);
      const inspW = Math.min(186, Math.max(152, Math.round(safe.w * 0.28)));
      const gridW = safe.w - inspW - gap;
      const gridStage = { x: safe.x, y: midY, w: gridW, h: midH };
      const inspector = { x: gridStage.x + gridW + gap, y: midY, w: inspW, h: midH };

      return {
        safe, sz, portrait, compact, dead: false, genre: 'td',
        topTicker, gridStage, inspector, blueprintDock,
      };
    }

    // FPS / Survival 8-Sector Radial Wheel View
    if (portrait) {
      const compass = { x: safe.x, y: safe.y, w: safe.w, h: 26 };
      const kfW = Math.min(220, safe.w);
      const killfeed = { x: safe.x + safe.w - kfW, y: compass.y + compass.h + 6, w: kfW, h: 36 };
      const ammoBar = { x: safe.x, y: safe.y + safe.h - 40, w: Math.min(196, safe.w), h: 40 };
      const topBound = killfeed.y + killfeed.h + 8;
      const botBound = ammoBar.y - 8;
      const availH = Math.max(120, botBound - topBound);
      const wheelSize = Math.min(availH, safe.w - 8, 252);
      const radialWheel = {
        x: safe.x + Math.round((safe.w - wheelSize) / 2),
        y: topBound + Math.round((availH - wheelSize) / 2),
        w: wheelSize,
        h: wheelSize,
      };
      return {
        safe, sz, portrait, compact, dead: false, genre: 'radial',
        compass, killfeed, ammoBar, radialWheel,
      };
    }

    const kfW = Math.min(204, Math.floor(safe.w * 0.34));
    const kfH = 38;
    const killfeed = { x: safe.x + safe.w - kfW, y: safe.y, w: kfW, h: kfH };
    const compW = Math.min(340, safe.w - kfW - 8);
    const compass = { x: safe.x, y: safe.y, w: compW, h: 28 };
    const ammoBar = { x: safe.x, y: safe.y + safe.h - 38, w: 184, h: 38 };

    const topBound = Math.max(compass.y + compass.h, killfeed.y + killfeed.h) + 6;
    const botBound = ammoBar.y - 6;
    const availH = Math.max(120, botBound - topBound);
    const wheelSize = Math.min(availH, safe.w - 24, 224);
    const radialWheel = {
      x: safe.x + Math.round((safe.w - wheelSize) / 2),
      y: topBound + Math.round((availH - wheelSize) / 2),
      w: wheelSize,
      h: wheelSize,
    };
    return {
      safe, sz, portrait, compact, dead: false, genre: 'radial',
      compass, killfeed, ammoBar, radialWheel,
    };
  }

  const builderScreen = {
    id: 'builder',
    title: 'Steam 塔防蓝图 / FPS八向轮盘 / 生存拆箱合成',
    actions: [
      { id: 'toggleGenre', label: '切塔防 / 轮盘 / 拆箱', key: 'Tab' },
      { id: 'nextSlot', label: '切蓝图 / 扇区 / 格子', key: 'ArrowRight' },
      { id: 'placeOrUse', label: '建造 / 触发 / 转移合成', key: 'Enter' },
      { id: 'cyclePriority', label: '索敌策略 / 拆分堆叠', key: 'p' },
    ],
    init(scene) {
      getBuilderState(scene);
    },
    onEnter(scene) {
      const st = getBuilderState(scene);
      for (let i = 0; i < st.sectorSprings.length; i++) {
        st.sectorSprings[i].setImmediate(i === st.radialIdx ? 1 : 0);
      }
    },
    step(scene, dt) {
      const st = getBuilderState(scene);
      const instant = !effectiveMotion(scene) || !(scene.config && scene.config.spring);
      st.simT += dt;
      if (st.placePulse > 0) st.placePulse = Math.max(0, st.placePulse - dt * 2.2);
      if (st.toastTimer > 0) st.toastTimer = Math.max(0, st.toastTimer - dt);
      for (let i = 0; i < st.sectorSprings.length; i++) {
        st.sectorSprings[i].target = i === st.radialIdx ? 1 : 0;
        st.sectorSprings[i].step(dt, instant);
      }
    },
    triggerAction(scene, actionId) {
      const st = getBuilderState(scene);
      if (actionId === 'toggleGenre') {
        const order = ['td', 'radial', 'crate'];
        const nextIdx = (order.indexOf(st.genre) + 1) % order.length;
        st.genre = order[nextIdx];
        const msgs = {
          td: '已切换：Steam 策略建造 / 塔防蓝图坞',
          radial: '已切换：FPS 八向快捷轮盘 & 准星微弧',
          crate: '已切换：生存双栏拆箱与快捷合成 (Split-Crate)',
        };
        st.toastText = msgs[st.genre];
        st.toastTimer = 1.5;
        playSfxSafe(scene, 'tab');
        return true;
      }
      if (actionId === 'nextSlot' || actionId === 'next' || actionId === 'navRight') {
        if (st.genre === 'td') {
          st.selectedSlot = (st.selectedSlot + 1) % TD_BLUEPRINTS.length;
        } else if (st.genre === 'radial') {
          st.radialIdx = (st.radialIdx + 1) % RADIAL_SECTORS.length;
        } else {
          st.crateIdx = (st.crateIdx + 1) % st.crateItems.length;
          st.recipeIdx = (st.recipeIdx + 1) % SURVIVAL_RECIPES.length;
        }
        playSfxSafe(scene, 'move');
        return true;
      }
      if (actionId === 'prev' || actionId === 'navLeft') {
        if (st.genre === 'td') {
          st.selectedSlot = (st.selectedSlot + TD_BLUEPRINTS.length - 1) % TD_BLUEPRINTS.length;
        } else if (st.genre === 'radial') {
          st.radialIdx = (st.radialIdx + RADIAL_SECTORS.length - 1) % RADIAL_SECTORS.length;
        } else {
          st.crateIdx = (st.crateIdx + st.crateItems.length - 1) % st.crateItems.length;
          st.recipeIdx = (st.recipeIdx + SURVIVAL_RECIPES.length - 1) % SURVIVAL_RECIPES.length;
        }
        playSfxSafe(scene, 'move');
        return true;
      }
      if (actionId === 'placeOrUse' || actionId === 'confirm') {
        if (st.genre === 'td') {
          const bp = TD_BLUEPRINTS[st.selectedSlot];
          if (st.resources < bp.cost) st.resources = 240;
          st.resources -= bp.cost;
          if (bp.id === 'reactor') st.incomeRate += 6;
          const spot = GHOST_SPOTS[st.ghostSpotIdx % GHOST_SPOTS.length];
          const existing = st.placedTurrets.findIndex((t) => t.col === spot.col && t.row === spot.row);
          if (existing >= 0) st.placedTurrets[existing].bpIdx = st.selectedSlot;
          else st.placedTurrets.push({ col: spot.col, row: spot.row, bpIdx: st.selectedSlot });
          if (st.placedTurrets.length > 5) st.placedTurrets.shift();
          st.ghostSpotIdx = (st.ghostSpotIdx + 1) % GHOST_SPOTS.length;
          st.placePulse = 1.0;
          st.turretLevel = (st.turretLevel % 3) + 1;
          st.toastText = `已部署「${bp.name}」(-${bp.cost}⚙) · 射程预览已更新`;
          st.toastTimer = 1.6;
          playSfxSafe(scene, 'equip');
        } else if (st.genre === 'radial') {
          const sec = RADIAL_SECTORS[st.radialIdx];
          if (sec.id === 'rifle' || sec.id === 'shotgun') {
            st.ammo = st.ammo > 3 ? st.ammo - 3 : st.ammoMax;
          }
          st.lastCmd = `已执行「${sec.label}」· ${sec.desc}`;
          st.toastText = st.lastCmd;
          st.toastTimer = 1.6;
          playSfxSafe(scene, 'confirm');
        } else {
          // One-click transfer from crate + quick craft
          const item = st.crateItems[st.crateIdx];
          const rec = SURVIVAL_RECIPES[st.recipeIdx % SURVIVAL_RECIPES.length];
          if (item && item.count > 0) {
            const moved = Math.min(2, item.count);
            item.count -= moved;
            const packHit = st.packItems.find((p) => p.name === item.name);
            if (packHit) packHit.count += moved;
            else st.packItems[0].count += moved;
            if (item.count <= 0) st.crateItems[st.crateIdx] = null;
            st.weightKg = Math.min(st.weightMax - 1.2, Number((st.weightKg + 0.8).toFixed(1)));
            st.craftedCount += 1;
            st.toastText = `一键转移 ${item.name}×${moved} 并快捷合成「${rec.name}」!`;
          } else {
            st.craftedCount += 1;
            st.toastText = `已快捷合成「${rec.name}」· 累计 ${st.craftedCount} 件`;
          }
          st.toastTimer = 1.7;
          playSfxSafe(scene, 'equip');
        }
        return true;
      }
      if (actionId === 'cyclePriority') {
        if (st.genre === 'crate') {
          const item = st.crateItems[st.crateIdx];
          if (item && item.count >= 2) {
            const half = Math.floor(item.count / 2);
            const rem = item.count - half;
            const emptyIdx = st.crateItems.findIndex((x) => !x);
            if (emptyIdx >= 0) {
              item.count = rem;
              st.crateItems[emptyIdx] = { name: item.name, icon: item.icon, count: half, col: item.col };
              st.toastText = `已拆分堆叠：${item.name} → ×${rem} + ×${half}`;
            } else {
              st.toastText = `储物箱已满 · 先 [Enter] 转移部分物资`;
            }
          } else {
            st.toastText = `当前格不足 2 件，[→] 切换可拆分堆叠格`;
          }
          st.toastTimer = 1.6;
          playSfxSafe(scene, 'move');
          return true;
        }
        st.priorityIdx = (st.priorityIdx + 1) % TD_PRIORITIES.length;
        st.toastText = `炮塔索敌策略 → ${TD_PRIORITIES[st.priorityIdx]}`;
        st.toastTimer = 1.5;
        playSfxSafe(scene, 'move');
        return true;
      }
      return false;
    },
    getLayoutBoxes(scene) {
      const L = computeBuilderLayout(scene);
      if (L.dead) {
        if (L.genre === 'td') {
          return [
            makeBox('builderDeadTable', L.deadTable.x, L.deadTable.y, L.deadTable.w, L.deadTable.h, {
              role: 'panel', critical: true, focusable: true, focusNeighbors: { right: 'builderDeadGrid' }, zoneLabel: '反例 · 45% 遮挡灰表格',
            }),
            makeBox('builderDeadGrid', L.deadGrid.x, L.deadGrid.y, L.deadGrid.w, L.deadGrid.h, {
              role: 'panel', critical: true, focusable: true, focusNeighbors: { left: 'builderDeadTable' }, zoneLabel: '反例 · 被挤压的无预览地图',
            }),
          ];
        }
        if (L.genre === 'crate') {
          return [makeBox('builderDeadCrateDump', L.deadCrate.x, L.deadCrate.y, L.deadCrate.w, L.deadCrate.h, {
            role: 'modal', critical: true, focusable: true, zoneLabel: '反例 · 无双栏单列文本仓库',
          })];
        }
        return [makeBox('builderDeadDropdown', L.deadList.x, L.deadList.y, L.deadList.w, L.deadList.h, {
          role: 'modal', critical: true, focusable: true, zoneLabel: '反例 · 挡准星纯文本下拉表',
        })];
      }

      if (L.genre === 'crate') {
        return [
          makeBox('crateTopBar', L.crateTopBar.x, L.crateTopBar.y, L.crateTopBar.w, L.crateTopBar.h, {
            role: 'hud', critical: true, focusable: false, zoneLabel: '生存负重与操作顶条',
          }),
          makeBox('cratePlayerPack', L.cratePlayerPack.x, L.cratePlayerPack.y, L.cratePlayerPack.w, L.cratePlayerPack.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { up: 'crateWorldBox', down: 'crateQuickCraft', left: null, right: null }
              : { down: 'crateQuickCraft', right: 'crateWorldBox', up: 'crateQuickCraft', left: 'crateWorldBox' },
            zoneLabel: '左侧随身行囊格',
          }),
          makeBox('crateQuickCraft', L.crateQuickCraft.x, L.crateQuickCraft.y, L.crateQuickCraft.w, L.crateQuickCraft.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { up: 'cratePlayerPack', down: 'crateWorldBox', left: null, right: null }
              : { up: 'cratePlayerPack', right: 'crateWorldBox', down: 'cratePlayerPack', left: 'crateWorldBox' },
            zoneLabel: '快捷合成与材料进度条',
          }),
          makeBox('crateWorldBox', L.crateWorldBox.x, L.crateWorldBox.y, L.crateWorldBox.w, L.crateWorldBox.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { down: 'cratePlayerPack', up: 'crateQuickCraft', left: null, right: null }
              : { left: 'cratePlayerPack', right: 'crateQuickCraft', up: 'cratePlayerPack', down: 'crateQuickCraft' },
            zoneLabel: '右侧野外补给箱与拆分',
          }),
        ];
      }

      if (L.genre === 'td') {
        return [
          makeBox('tdTopTicker', L.topTicker.x, L.topTicker.y, L.topTicker.w, L.topTicker.h, {
            role: 'hud', critical: true, focusable: false, zoneLabel: '资源 / 电力 / 波次顶条',
          }),
          makeBox('tdGridStage', L.gridStage.x, L.gridStage.y, L.gridStage.w, L.gridStage.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { down: 'tdInspector', up: 'tdBlueprintDock', left: null, right: null }
              : { right: 'tdInspector', down: 'tdBlueprintDock', left: 'tdInspector', up: 'tdBlueprintDock' },
            zoneLabel: '3×3 建造虚影与射程战场',
          }),
          makeBox('tdInspector', L.inspector.x, L.inspector.y, L.inspector.w, L.inspector.h, {
            role: 'panel', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { up: 'tdGridStage', down: 'tdBlueprintDock', left: null, right: null }
              : { left: 'tdGridStage', down: 'tdBlueprintDock', right: 'tdGridStage', up: 'tdBlueprintDock' },
            zoneLabel: '炮塔检视与索敌策略',
          }),
          makeBox('tdBlueprintDock', L.blueprintDock.x, L.blueprintDock.y, L.blueprintDock.w, L.blueprintDock.h, {
            role: 'action', critical: true, focusable: true,
            focusNeighbors: L.portrait
              ? { up: 'tdInspector', down: 'tdGridStage', left: null, right: null }
              : { up: 'tdGridStage', down: 'tdInspector', left: 'tdGridStage', right: 'tdInspector' },
            zoneLabel: '分类蓝图建造坞',
          }),
        ];
      }

      return [
        makeBox('fpsCompass', L.compass.x, L.compass.y, L.compass.w, L.compass.h, {
          role: 'hud', critical: true, focusable: false, zoneLabel: '顶部指南针方位条',
        }),
        makeBox('fpsKillfeed', L.killfeed.x, L.killfeed.y, L.killfeed.w, L.killfeed.h, {
          role: 'hud', critical: true, focusable: false, zoneLabel: '右上战术战报卡',
        }),
        makeBox('fpsRadialWheel', L.radialWheel.x, L.radialWheel.y, L.radialWheel.w, L.radialWheel.h, {
          role: 'action', critical: true, focusable: true,
          focusNeighbors: { up: null, down: null, left: null, right: null },
          zoneLabel: '八向快捷交互轮盘',
        }),
        makeBox('fpsAmmoBar', L.ammoBar.x, L.ammoBar.y, L.ammoBar.w, L.ammoBar.h, {
          role: 'hud', critical: true, focusable: false, zoneLabel: '左下弹药与体力微条',
        }),
      ];
    },
    render(scene, ctx) {
      const th = getThemeSafe(scene);
      const acc = themeAccents(th);
      const st = getBuilderState(scene);
      const L = computeBuilderLayout(scene);
      const motion = effectiveMotion(scene);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      drawBackdropSafe(scene, ctx, st.genre === 'td' ? 'overworld' : 'dungeon');

      // ==================== OFF MODE (Anti-Patterns) ====================
      if (L.dead) {
        if (L.genre === 'td') {
          const dt = L.deadTable, dg = L.deadGrid;
          drawPanelSafe(scene, ctx, dt.x, dt.y, dt.w, dt.h, 'normal');
          ctx.textAlign = 'left';
          ctx.font = `900 11px ${FONT_STACK}`;
          ctx.fillStyle = '#e5e7eb';
          ctx.fillText('建筑数值总表（不透明灰表遮挡 48% 战场）', dt.x + 8, dt.y + 20);
          ctx.font = `500 9.5px ${FONT_STACK}`;
          ctx.fillStyle = '#9ca3af';
          const rows = [
            'ID   | 名称     | 造价 | DPS | 范围 | 耗电',
            'T-01 | 星能炮塔 |  60  |  42 | 2.3  |  12',
            'T-02 | 脉冲阻滞 |  45  |  18 | 2.0  |   8',
            'T-03 | 聚能矿井 |  80  |   0 | 1.4  |  +20',
            'T-04 | 光棱哨戒 |  70  |  56 | 2.6  |  16',
            'T-05 | 重装壁垒 |  30  |   0 | 0.0  |   0',
            '提示：无 3x3 绿红校验，无射程圈预览',
          ];
          for (let i = 0; i < rows.length; i++) {
            ctx.fillText(clipText(ctx, rows[i], dt.w - 16), dt.x + 8, dt.y + 44 + i * 22);
          }
          drawPanelSafe(scene, ctx, dg.x, dg.y, dg.w, dg.h, 'slot');
          ctx.textAlign = 'center';
          ctx.font = `800 11px ${FONT_STACK}`;
          ctx.fillStyle = '#9ca3af';
          ctx.fillText('被挤压的战场', dg.x + dg.w / 2, dg.y + dg.h / 2);
        } else if (L.genre === 'crate') {
          const dc = L.deadCrate;
          drawPanelSafe(scene, ctx, dc.x, dc.y, dc.w, dc.h, 'normal');
          ctx.textAlign = 'left';
          ctx.font = `900 11px ${FONT_STACK}`;
          ctx.fillStyle = '#f87171';
          ctx.fillText('单列文本仓库（无双栏对照 · 逐件拖拽）', dc.x + 10, dc.y + 20);
          ctx.font = `500 10px ${FONT_STACK}`;
          ctx.fillStyle = '#9ca3af';
          const lines = [
            '• 木板 x12 (手动输入数量转移)',
            '• 铁锭 x6  (需切出界面查找配方)',
            '• 草药 x4  (无材料满足度进度条)',
            '• 绳索 x5  (无快捷合成栏)',
            '• 松木 x16 (无法快捷半组拆分)',
            '• 齿轮 x4  (背包与箱子来回切换)',
          ];
          for (let i = 0; i < lines.length; i++) {
            const ly = dc.y + 44 + i * 24;
            if (ly < dc.y + dc.h - 10) ctx.fillText(clipText(ctx, lines[i], dc.w - 20), dc.x + 10, ly);
          }
        } else {
          const dl = L.deadList;
          drawPanelSafe(scene, ctx, dl.x, dl.y, dl.w, dl.h, 'normal');
          ctx.textAlign = 'left';
          ctx.font = `900 11px ${FONT_STACK}`;
          ctx.fillStyle = '#f87171';
          ctx.fillText('纯文本下拉菜单（挡准星 · 肌肉记忆差）', dl.x + 10, dl.y + 20);
          ctx.font = `600 10.5px ${FONT_STACK}`;
          for (let i = 0; i < RADIAL_SECTORS.length; i++) {
            const ry = dl.y + 38 + i * 22;
            if (ry > dl.y + dl.h - 8) break;
            ctx.fillStyle = i === st.radialIdx ? '#5b6275' : '#3a3f4d';
            ctx.fillRect(dl.x + 10, ry - 12, dl.w - 20, 18);
            ctx.fillStyle = '#d1d5db';
            ctx.fillText(`${i + 1}. ${RADIAL_SECTORS[i].label} - ${RADIAL_SECTORS[i].desc}`, dl.x + 16, ry + 1);
          }
        }
        ctx.restore();
        return;
      }

      // ==================== ON MODE: BUILDER / TD BLUEPRINT DOCK ====================
      if (L.genre === 'td') {
        // 1) Top Slim Resource & Wave Ticker
        const tt = L.topTicker;
        drawPanelSafe(scene, ctx, tt.x, tt.y, tt.w, tt.h, 'normal');
        drawIconSafe(scene, ctx, 'wrench', tt.x + 8, tt.y + Math.round((tt.h - 15) / 2), 15);
        ctx.textAlign = 'left';
        ctx.font = `900 ${L.portrait ? 10 : 11}px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        const tickerTxt = L.portrait
          ? `⚙${st.resources}(+${st.incomeRate}/s) · ⚡${st.powerPct}% · 波次 ${st.wave}/${st.waveMax}`
          : `⚙ ${st.resources} (+${st.incomeRate}/s)  ·  ⚡ 电力 ${st.powerPct}%  ·  波次 ${st.wave}/${st.waveMax}`;
        ctx.fillText(clipText(ctx, tickerTxt, tt.w - (L.portrait ? 30 : 148)), tt.x + 28, tt.y + Math.round(tt.h * 0.65));

        if (!L.portrait) {
          ctx.textAlign = 'right';
          ctx.font = `800 10px ${FONT_STACK}`;
          ctx.fillStyle = th.muted;
          ctx.fillText('[Tab] 切换八向轮盘', tt.x + tt.w - 10, tt.y + Math.round(tt.h * 0.65));
        }

        // 2) Interactive Grid Battlefield with Snapping 3x3 Ghost + Validity Cells + Dotted Range Circle
        const gs = L.gridStage;
        drawPanelSafe(scene, ctx, gs.x, gs.y, gs.w, gs.h, 'slot');

        const cols = 7, rows = 5;
        const padX = 10, padY = 10;
        const cellW = Math.floor((gs.w - padX * 2) / cols);
        const cellH = Math.floor((gs.h - padY * 2) / rows);
        const gridTotalW = cellW * cols;
        const gridTotalH = cellH * rows;
        const gx0 = gs.x + Math.round((gs.w - gridTotalW) / 2);
        const gy0 = gs.y + Math.round((gs.h - gridTotalH) / 2);

        const isPathCell = (c, r) => (r === 2 && c >= 0 && c <= 6);
        const isBlockedCell = (c, r) => (c === 3 && r === 1) || isPathCell(c, r);

        // Draw terrain grid cells
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cx0 = gx0 + c * cellW;
            const cy0 = gy0 + r * cellH;
            if (isPathCell(c, r)) {
              ctx.fillStyle = th.isLight ? 'rgba(138,92,58,0.28)' : 'rgba(255,107,122,0.16)';
            } else if (c === 3 && r === 1) {
              ctx.fillStyle = th.isLight ? 'rgba(90,74,60,0.42)' : 'rgba(90,104,132,0.34)';
            } else {
              ctx.fillStyle = (c + r) % 2 === 0
                ? (th.isLight ? 'rgba(255,250,240,0.36)' : 'rgba(255,255,255,0.03)')
                : (th.isLight ? 'rgba(220,206,178,0.24)' : 'rgba(0,0,0,0.08)');
            }
            ctx.fillRect(cx0 + 1, cy0 + 1, cellW - 2, cellH - 2);
            ctx.strokeStyle = th.isLight ? 'rgba(58,38,24,0.16)' : 'rgba(159,180,214,0.14)';
            ctx.lineWidth = 1;
            ctx.strokeRect(cx0 + 0.5, cy0 + 0.5, cellW - 1, cellH - 1);
          }
        }

        // Animated marching enemy dots along lane row 2
        const laneY = gy0 + Math.round(2.5 * cellH);
        ctx.strokeStyle = acc.down;
        ctx.globalAlpha = 0.45;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(gx0 + 4, laneY);
        ctx.lineTo(gx0 + gridTotalW - 4, laneY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        for (let e = 0; e < 3; e++) {
          const ep = ((motion ? st.simT * 0.22 : 0.25) + e * 0.33) % 1;
          const ex = gx0 + 8 + ep * (gridTotalW - 16);
          ctx.fillStyle = acc.down;
          ctx.beginPath();
          ctx.arc(ex, laneY, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Placed turrets
        for (let i = 0; i < st.placedTurrets.length; i++) {
          const pt = st.placedTurrets[i];
          const bp = TD_BLUEPRINTS[pt.bpIdx % TD_BLUEPRINTS.length];
          const tx = gx0 + pt.col * cellW;
          const ty = gy0 + pt.row * cellH;
          ctx.fillStyle = th.panelBg;
          ctx.fillRect(tx + 3, ty + 3, cellW - 6, cellH - 6);
          ctx.strokeStyle = bp.col;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(tx + 3.5, ty + 3.5, cellW - 7, cellH - 7);
          const isz = Math.min(20, cellW - 8, cellH - 8);
          drawIconSafe(scene, ctx, bp.icon, tx + Math.round((cellW - isz) / 2), ty + Math.round((cellH - isz) / 2), isz);
        }

        // Live Snapping 3x3 Placement Ghost + Green/Red Validity Footprint + Dotted Range Circle
        const ghost = GHOST_SPOTS[st.ghostSpotIdx % GHOST_SPOTS.length];
        const selBp = TD_BLUEPRINTS[st.selectedSlot];
        const gcx = gx0 + (ghost.col + 0.5) * cellW;
        const gcy = gy0 + (ghost.row + 0.5) * cellH;

        ctx.save();
        ctx.beginPath();
        ctx.rect(gs.x + 3, gs.y + 3, gs.w - 6, gs.h - 6);
        ctx.clip();

        // 3x3 validity footprint centered at ghost
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const cc = ghost.col + dc, rr = ghost.row + dr;
            if (cc < 0 || cc >= cols || rr < 0 || rr >= rows) continue;
            const bad = isBlockedCell(cc, rr);
            ctx.fillStyle = bad ? 'rgba(239,68,68,0.34)' : 'rgba(34,197,94,0.28)';
            ctx.fillRect(gx0 + cc * cellW + 2, gy0 + rr * cellH + 2, cellW - 4, cellH - 4);
            ctx.strokeStyle = bad ? '#ef4444' : '#22c55e';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(gx0 + cc * cellW + 2.5, gy0 + rr * cellH + 2.5, cellW - 5, cellH - 5);
          }
        }

        // Dotted Range Circle
        const rangeR = Math.min(cellW, cellH) * selBp.range;
        ctx.strokeStyle = acc.cyan;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(gcx, gcy, rangeR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Center ghost icon
        const gIsz = Math.min(22, cellW - 6, cellH - 6);
        ctx.globalAlpha = motion ? (0.72 + 0.24 * Math.sin(st.simT * 6)) : 0.85;
        drawIconSafe(scene, ctx, selBp.icon, gcx - gIsz / 2, gcy - gIsz / 2, gIsz);
        ctx.globalAlpha = 1;
        ctx.restore();

        // 3) Right (or Stacked Portrait) Compact Entity Inspector
        const ins = L.inspector;
        drawPanelSafe(scene, ctx, ins.x, ins.y, ins.w, ins.h, 'normal');
        if (L.portrait) {
          drawSlotSafe(scene, ctx, ins.x + 8, ins.y + 10, 44, 44, { rarityColor: selBp.col, selected: true });
          drawIconSafe(scene, ctx, selBp.icon, ins.x + 17, ins.y + 19, 26);
          ctx.textAlign = 'left';
          ctx.font = `900 11px ${FONT_STACK}`;
          ctx.fillStyle = th.text;
          ctx.fillText(`${selBp.name} Lv.${st.turretLevel}`, ins.x + 60, ins.y + 24);
          ctx.font = `700 9.5px ${FONT_STACK}`;
          ctx.fillStyle = th.muted;
          ctx.fillText(`DPS ${selBp.dps} · 射程 ${selBp.range}m`, ins.x + 60, ins.y + 40);

          const pillW = Math.max(94, ins.w - 72);
          drawStyledButton(scene, ctx, ins.x + 60, ins.y + ins.h - 28, pillW, 20, { fill: acc.ghostFill, hi: acc.gold });
          ctx.textAlign = 'center';
          ctx.font = `800 9.5px ${FONT_STACK}`;
          ctx.fillStyle = acc.gold;
          ctx.fillText(`[P] 策略：${TD_PRIORITIES[st.priorityIdx]}`, ins.x + 60 + pillW / 2, ins.y + ins.h - 14);
        } else {
          drawSlotSafe(scene, ctx, ins.x + 10, ins.y + 10, 36, 36, { rarityColor: selBp.col, selected: true });
          drawIconSafe(scene, ctx, selBp.icon, ins.x + 17, ins.y + 17, 22);
          ctx.textAlign = 'left';
          ctx.font = `900 11.5px ${FONT_STACK}`;
          ctx.fillStyle = th.text;
          ctx.fillText(clipText(ctx, `${selBp.name} Lv.${st.turretLevel}`, ins.w - 60), ins.x + 52, ins.y + 24);
          ctx.font = `700 9.5px ${FONT_STACK}`;
          ctx.fillStyle = acc.cyan;
          ctx.fillText(`DPS ${selBp.dps} · 射程 ${selBp.range}m`, ins.x + 52, ins.y + 41);

          // Target Priority Pill
          const py = ins.y + 56;
          ctx.font = `800 9.5px ${FONT_STACK}`;
          ctx.fillStyle = th.muted;
          ctx.fillText('目标索敌策略 [P]', ins.x + 10, py + 8);
          drawStyledButton(scene, ctx, ins.x + 10, py + 14, ins.w - 20, 24, { fill: acc.ghostFill, hi: acc.gold });
          ctx.textAlign = 'center';
          ctx.font = `900 10.5px ${FONT_STACK}`;
          ctx.fillStyle = acc.gold;
          ctx.fillText(`◎ ${TD_PRIORITIES[st.priorityIdx]}`, ins.x + ins.w / 2, py + 30);

          // Deploy / Upgrade CTA at bottom of Inspector
          const uH = 28;
          const uY = ins.y + ins.h - uH - 10;
          drawStyledButton(scene, ctx, ins.x + 10, uY, ins.w - 20, uH, { fill: acc.ctaFill, hi: acc.ctaHi });
          ctx.textAlign = 'center';
          ctx.font = `900 10.5px ${FONT_STACK}`;
          ctx.fillStyle = acc.ctaText;
          ctx.fillText(`建造 / 升级 (${selBp.cost}⚙)`, ins.x + ins.w / 2, uY + 18);
        }

        // 4) Bottom Categorized Blueprint Dock
        const dk = L.blueprintDock;
        drawPanelSafe(scene, ctx, dk.x, dk.y, dk.w, dk.h, 'normal');
        const activeCat = selBp.cat;
        const catW = L.portrait ? 48 : 56;
        for (let c = 0; c < TD_CATEGORIES.length; c++) {
          const cx0 = dk.x + 8 + c * (catW + 4);
          const cy0 = dk.y + 6;
          const isCur = c === activeCat;
          ctx.fillStyle = isCur ? acc.secFill : acc.chipBg;
          ctx.fillRect(cx0, cy0, catW, 15);
          ctx.textAlign = 'center';
          ctx.font = `800 9px ${FONT_STACK}`;
          ctx.fillStyle = isCur ? acc.secText : th.muted;
          ctx.fillText(TD_CATEGORIES[c], cx0 + catW / 2, cy0 + 11);
        }
        if (!L.portrait) {
          ctx.textAlign = 'right';
          ctx.font = `800 9.5px ${FONT_STACK}`;
          ctx.fillStyle = th.muted;
          ctx.fillText('[→] 选蓝图 · [Enter] 建造 · [P] 换策略', dk.x + dk.w - 10, dk.y + 17);
        }

        const slotGap = 6;
        const slotY = dk.y + 25;
        const slotH = dk.h - 31;
        const slotW = Math.floor((dk.w - 16 - slotGap * 3) / 4);
        for (let i = 0; i < TD_BLUEPRINTS.length; i++) {
          const bp = TD_BLUEPRINTS[i];
          const sx = dk.x + 8 + i * (slotW + slotGap);
          const isSel = i === st.selectedSlot;
          drawSlotSafe(scene, ctx, sx, slotY, slotW, slotH, { rarityColor: bp.col, selected: isSel });
          const isz = Math.min(20, slotH - 10);
          drawIconSafe(scene, ctx, bp.icon, sx + 6, slotY + Math.round((slotH - isz) / 2), isz);
          if (slotW >= 62) {
            ctx.textAlign = 'left';
            ctx.font = `900 ${L.portrait ? 9 : 10.5}px ${FONT_STACK}`;
            ctx.fillStyle = th.text;
            ctx.fillText(clipText(ctx, bp.name, slotW - isz - 12), sx + isz + 10, slotY + Math.round(slotH * 0.45));
            ctx.font = `800 9px ${FONT_STACK}`;
            ctx.fillStyle = acc.gold;
            ctx.fillText(`${bp.cost}⚙`, sx + isz + 10, slotY + Math.round(slotH * 0.80));
          }
          if (isSel) drawGlideCursorSafe(scene, ctx, { x: sx, y: slotY, w: slotW, h: slotH });
        }
      } else if (L.genre === 'radial') {
        // ==================== ON MODE: FPS / SURVIVAL 8-SECTOR RADIAL WHEEL ====================
        // 1) Top Compass Bearing Strip
        const cp = L.compass;
        drawPanelSafe(scene, ctx, cp.x, cp.y, cp.w, cp.h, 'normal');
        const bearing = Math.round(315 + (motion ? Math.sin(st.simT * 0.7) * 6 : 0));
        ctx.textAlign = 'center';
        ctx.font = `800 9.5px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText(clipText(ctx, `W 270  ·  300  ·  ▲ NW ${bearing}° 敌情  ·  N 000  ·  030`, cp.w - 16), cp.x + cp.w / 2, cp.y + Math.round(cp.h * 0.64));
        // Enemy bearing chevron indicator
        ctx.fillStyle = acc.down;
        ctx.fillRect(cp.x + Math.round(cp.w * 0.5) - 10, cp.y + 3, 20, 3);

        // 2) Top-Right Compact Killfeed / Status Card
        const kf = L.killfeed;
        drawPanelSafe(scene, ctx, kf.x, kf.y, kf.w, kf.h, 'normal');
        ctx.textAlign = 'left';
        ctx.font = `800 9.5px ${FONT_STACK}`;
        ctx.fillStyle = acc.cyan;
        ctx.fillText(clipText(ctx, '星陨游侠 [步枪] ▶ 巡逻机兵', kf.w - 16), kf.x + 8, kf.y + 15);
        ctx.fillStyle = acc.gold;
        ctx.fillText(clipText(ctx, '友军标记 ▶ NW 315° 补给箱', kf.w - 16), kf.x + 8, kf.y + 30);

        // 3) Center 8-Sector Radial Wheel (Spring-Expanded Active Sector + Center Deadzone Ring)
        const rw = L.radialWheel;
        const rcx = rw.x + rw.w / 2;
        const rcy = rw.y + rw.h / 2;
        const maxR = Math.floor(Math.min(rw.w, rw.h) * 0.48);
        const baseOutR = maxR - 8;
        const innerR = Math.max(28, Math.round(baseOutR * 0.42));
        const sectorArc = (Math.PI * 2) / RADIAL_SECTORS.length;

        // Subtle circular ring backdrop strictly inside rw
        ctx.fillStyle = th.isLight ? 'rgba(246,239,224,0.82)' : 'rgba(10,14,28,0.78)';
        ctx.beginPath();
        ctx.arc(rcx, rcy, maxR, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < RADIAL_SECTORS.length; i++) {
          const sec = RADIAL_SECTORS[i];
          const sp = clamp(st.sectorSprings[i].value, 0, 1.2);
          const isSel = i === st.radialIdx;
          const a0 = -Math.PI / 2 - sectorArc / 2 + i * sectorArc;
          const a1 = a0 + sectorArc;
          const midA = (a0 + a1) * 0.5;
          const outR = baseOutR + sp * 7;

          ctx.beginPath();
          ctx.arc(rcx, rcy, outR, a0 + 0.03, a1 - 0.03);
          ctx.arc(rcx, rcy, innerR + 2, a1 - 0.03, a0 + 0.03, true);
          ctx.closePath();
          ctx.fillStyle = isSel
            ? (th.isLight ? 'rgba(146,64,14,0.26)' : 'rgba(102,240,255,0.24)')
            : (th.isLight ? 'rgba(58,38,24,0.08)' : 'rgba(255,255,255,0.06)');
          ctx.fill();
          ctx.strokeStyle = isSel ? (th.isLight ? acc.gold : sec.col) : acc.divider;
          ctx.lineWidth = isSel ? 2.2 : 1;
          ctx.stroke();

          // Sector Icon + Short Label
          const iconR = (innerR + outR) * 0.51;
          const ix = rcx + Math.cos(midA) * iconR;
          const iy = rcy + Math.sin(midA) * iconR;
          const isz = maxR >= 95 ? 16 : 13;
          drawIconSafe(scene, ctx, sec.icon, ix - isz / 2, iy - isz / 2 - 4, isz);
          ctx.textAlign = 'center';
          ctx.font = `900 ${maxR >= 95 ? 9.5 : 8.5}px ${FONT_STACK}`;
          ctx.fillStyle = isSel ? (th.isLight ? '#2b1e16' : '#ffffff') : th.text;
          ctx.fillText(sec.label, ix, iy + isz / 2 + 5);
        }

        // Center Deadzone Ring with Crosshair Micro-Arcs (Ammo Left + Stamina Right) & [Enter] Trigger Hint
        const curSec = RADIAL_SECTORS[st.radialIdx];
        ctx.fillStyle = th.panelBg;
        ctx.beginPath();
        ctx.arc(rcx, rcy, innerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = acc.gold;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Crosshair Micro-Arcs hugging inner deadzone ring
        const microR = innerR - 4;
        if (microR >= 18) {
          const ammoRatio = clamp(st.ammo / Math.max(1, st.ammoMax), 0, 1);
          // Left micro-arc (Ammo)
          ctx.strokeStyle = acc.divider;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(rcx, rcy, microR, Math.PI * 0.68, Math.PI * 1.32);
          ctx.stroke();
          ctx.strokeStyle = acc.cyan;
          ctx.beginPath();
          ctx.arc(rcx, rcy, microR, Math.PI * 1.32 - (Math.PI * 0.64) * ammoRatio, Math.PI * 1.32);
          ctx.stroke();
          // Right micro-arc (Stamina / Shield)
          ctx.strokeStyle = acc.divider;
          ctx.beginPath();
          ctx.arc(rcx, rcy, microR, -Math.PI * 0.32, Math.PI * 0.32);
          ctx.stroke();
          ctx.strokeStyle = acc.up;
          ctx.beginPath();
          ctx.arc(rcx, rcy, microR, Math.PI * 0.32 - (Math.PI * 0.64) * st.stamina, Math.PI * 0.32);
          ctx.stroke();
        }
        // Subtle 4 crosshair ticks around center label
        ctx.fillStyle = acc.cyan;
        ctx.fillRect(rcx - 1, rcy - innerR + 3, 2, 4);
        ctx.fillRect(rcx - 1, rcy + innerR - 7, 2, 4);

        ctx.textAlign = 'center';
        ctx.font = `900 ${innerR >= 36 ? 12 : 10.5}px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText(curSec.label, rcx, rcy - 2);
        ctx.font = `800 8.5px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText('[Enter] 触发', rcx, rcy + 12);

        // 4) Bottom-Left Compact Ammo / Stamina Micro-Bar
        const ab = L.ammoBar;
        drawPanelSafe(scene, ctx, ab.x, ab.y, ab.w, ab.h, 'normal');
        drawIconSafe(scene, ctx, 'crosshair', ab.x + 8, ab.y + 10, 18);
        ctx.textAlign = 'left';
        ctx.font = `900 13px ${FONT_STACK}`;
        ctx.fillStyle = th.text;
        ctx.fillText(`${st.ammo}`, ab.x + 32, ab.y + 20);
        ctx.font = `700 10px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText(`/ ${st.ammoMax}  · [Tab] 拆箱`, ab.x + 52, ab.y + 20);
        drawBarSafe(scene, ctx, ab.x + 32, ab.y + 26, ab.w - 42, 6, st.stamina, 0, 0, acc.up, '#ffffff');
      } else if (L.genre === 'crate') {
        // ==================== ON MODE: SURVIVAL SPLIT-CRATE & QUICK CRAFT ====================
        // 1) Top Weight & Controls Bar
        const tb = L.crateTopBar;
        drawPanelSafe(scene, ctx, tb.x, tb.y, tb.w, tb.h, 'normal');
        drawIconSafe(scene, ctx, 'chest', tb.x + 8, tb.y + Math.round((tb.h - 15) / 2), 15);
        ctx.textAlign = 'left';
        ctx.font = `900 ${L.portrait ? 9.5 : 11}px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        const headTxt = L.portrait
          ? `生存拆箱 · ${st.weightKg.toFixed(1)}/${st.weightMax}kg · [Enter]转移`
          : `生存双栏拆箱 · 负重 ${st.weightKg.toFixed(1)}/${st.weightMax}kg · [Enter] 转移/合成 · [P] 拆分`;
        ctx.fillText(clipText(ctx, headTxt, tb.w - (L.portrait ? 28 : 118)), tb.x + 27, tb.y + Math.round(tb.h * 0.65));
        if (!L.portrait) {
          ctx.textAlign = 'right';
          ctx.font = `800 9.5px ${FONT_STACK}`;
          ctx.fillStyle = th.muted;
          ctx.fillText('[Tab] 切塔防', tb.x + tb.w - 10, tb.y + Math.round(tb.h * 0.65));
        }

        // Helper to draw a 3x2 survival item grid inside a box
        const drawItemGrid = (box, items, title, sub, activeIdx, showHints) => {
          drawPanelSafe(scene, ctx, box.x, box.y, box.w, box.h, 'normal');
          ctx.textAlign = 'left';
          ctx.font = `900 ${L.compact ? 10.5 : 11.5}px ${FONT_STACK}`;
          ctx.fillStyle = th.text;
          ctx.fillText(title, box.x + 10, box.y + 18);
          ctx.textAlign = 'right';
          ctx.font = `800 9px ${FONT_STACK}`;
          ctx.fillStyle = th.muted;
          ctx.fillText(clipText(ctx, sub, box.w - 110), box.x + box.w - 10, box.y + 18);

          const footReserve = showHints ? (L.compact ? 30 : 34) : 8;
          const topOff = 24;
          const pad = 8;
          const gGap = 5;
          const cols = 3, rows = 2;
          const slotW = Math.floor((box.w - pad * 2 - gGap * (cols - 1)) / cols);
          const slotH = Math.max(24, Math.floor((box.h - topOff - footReserve - gGap * (rows - 1)) / rows));

          for (let i = 0; i < 6; i++) {
            const r = Math.floor(i / cols), c = i % cols;
            const sx = box.x + pad + c * (slotW + gGap);
            const sy = box.y + topOff + r * (slotH + gGap);
            const it = items[i];
            const isSel = i === activeIdx;
            drawSlotSafe(scene, ctx, sx, sy, slotW, slotH, {
              rarityColor: it ? it.col : null,
              selected: isSel,
              targetHighlight: isSel && Boolean(it),
            });
            if (it) {
              const isz = Math.min(20, slotH - 10, Math.floor(slotW * 0.34));
              drawIconSafe(scene, ctx, it.icon, sx + 6, sy + Math.round((slotH - isz) / 2), isz);
              ctx.textAlign = 'left';
              ctx.font = `800 ${L.portrait ? 9 : 10}px ${FONT_STACK}`;
              ctx.fillStyle = th.text;
              ctx.fillText(clipText(ctx, it.name, slotW - isz - 12), sx + isz + 10, sy + Math.round(slotH * 0.44));
              ctx.font = `900 9.5px ${FONT_STACK}`;
              ctx.fillStyle = acc.gold;
              ctx.fillText(`×${it.count}`, sx + isz + 10, sy + Math.round(slotH * 0.80));
            } else {
              ctx.textAlign = 'center';
              ctx.font = `700 9px ${FONT_STACK}`;
              ctx.fillStyle = th.muted;
              ctx.fillText('空位', sx + slotW / 2, sy + Math.round(slotH * 0.6));
            }
            if (isSel) drawGlideCursorSafe(scene, ctx, { x: sx, y: sy, w: slotW, h: slotH });
          }

          if (showHints) {
            const btnY = box.y + box.h - footReserve + 4;
            const btnH = footReserve - 10;
            const halfW = Math.floor((box.w - 22) / 2);
            drawStyledButton(scene, ctx, box.x + 8, btnY, halfW, btnH, { fill: acc.ctaFill, hi: acc.ctaHi });
            ctx.textAlign = 'center';
            ctx.font = `900 ${L.portrait ? 9 : 10}px ${FONT_STACK}`;
            ctx.fillStyle = acc.ctaText;
            ctx.fillText(clipText(ctx, '[Enter] 转移/合成', halfW - 6), box.x + 8 + halfW / 2, btnY + Math.round(btnH * 0.66));

            drawStyledButton(scene, ctx, box.x + 14 + halfW, btnY, halfW, btnH, { fill: acc.ghostFill, hi: acc.gold });
            ctx.fillStyle = acc.gold;
            ctx.fillText(clipText(ctx, '[P] 半组拆分', halfW - 6), box.x + 14 + halfW + halfW / 2, btnY + Math.round(btnH * 0.66));
          }
        };

        // 2) Player Pack
        drawItemGrid(L.cratePlayerPack, st.packItems, '随身行囊', `${st.weightKg.toFixed(1)}/${st.weightMax}kg`, -1, false);

        // 3) World Storage Crate
        drawItemGrid(L.crateWorldBox, st.crateItems, '野外补给箱 (Crate)', '[→] 切格 · 双栏直传', st.crateIdx, true);

        // 4) Quick Craft Recipes with Material Progress Bars
        const qc = L.crateQuickCraft;
        drawPanelSafe(scene, ctx, qc.x, qc.y, qc.w, qc.h, 'normal');
        ctx.textAlign = 'left';
        ctx.font = `900 ${L.compact ? 10.5 : 11.5}px ${FONT_STACK}`;
        ctx.fillStyle = acc.cyan;
        ctx.fillText('快捷合成 (Quick Craft)', qc.x + 10, qc.y + 18);
        ctx.textAlign = 'right';
        ctx.font = `800 9px ${FONT_STACK}`;
        ctx.fillStyle = acc.up;
        ctx.fillText(`已合成 ${st.craftedCount} 件`, qc.x + qc.w - 10, qc.y + 18);

        const showCount = (qc.h < 108) ? 2 : 3;
        const rGap = 4;
        const rTop = qc.y + 24;
        const rH = Math.max(24, Math.floor((qc.h - 30 - rGap * (showCount - 1)) / showCount));
        for (let i = 0; i < showCount; i++) {
          const rec = SURVIVAL_RECIPES[(st.recipeIdx + i) % SURVIVAL_RECIPES.length];
          const isSel = i === 0;
          const ry = rTop + i * (rH + rGap);
          drawSlotSafe(scene, ctx, qc.x + 8, ry, qc.w - 16, rH, {
            rarityColor: rec.col,
            selected: isSel,
          });
          const isz = Math.min(18, rH - 8);
          drawIconSafe(scene, ctx, rec.icon, qc.x + 14, ry + Math.round((rH - isz) / 2), isz);
          const rx = qc.x + 20 + isz;
          const rw = qc.w - (rx - qc.x) - 66;
          ctx.textAlign = 'left';
          ctx.font = `900 9.5px ${FONT_STACK}`;
          ctx.fillStyle = th.text;
          ctx.fillText(clipText(ctx, `${rec.name} · ${rec.reqText}`, rw), rx, ry + Math.round(rH * 0.44));
          drawBarSafe(scene, ctx, rx, ry + Math.round(rH * 0.60), Math.max(40, rw), 5, 1.0, 0, 0, acc.up, '#ffffff');
          ctx.textAlign = 'right';
          ctx.font = `900 9px ${FONT_STACK}`;
          ctx.fillStyle = isSel ? acc.gold : acc.up;
          ctx.fillText(isSel ? '★可合成' : '材料足', qc.x + qc.w - 14, ry + Math.round(rH * 0.62));
        }
      }

      if (st.toastTimer > 0 && st.toastText) {
        ctx.save();
        ctx.font = `800 10px ${FONT_STACK}`;
        const tw = Math.min(L.safe.w - 16, Math.ceil(ctx.measureText(st.toastText).width) + 20);
        const tx = L.safe.x + Math.round((L.safe.w - tw) / 2);
        const ty = L.safe.y + 32;
        ctx.fillStyle = th.isLight ? 'rgba(43,30,22,0.92)' : 'rgba(10,14,28,0.92)';
        ctx.fillRect(tx, ty, tw, 19);
        ctx.strokeStyle = acc.gold;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, 18);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff9e6';
        ctx.fillText(clipText(ctx, st.toastText, tw - 10), tx + tw / 2, ty + 13);
        ctx.restore();
      }

      ctx.restore();
    },
  };

  // Register all 3 cross-platform & genre screens
  global.PixelUILib.registerScreen('poki', pokiScreen);
  global.PixelUILib.registerScreen('ioslobby', iosLobbyScreen);
  global.PixelUILib.registerScreen('builder', builderScreen);
})(typeof window !== 'undefined' ? window : globalThis);
