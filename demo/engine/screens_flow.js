/*
 * screens_flow.js —— 游戏全生命周期前 4 大核心流转界面插件
 * 负责注册：
 *   1) 'title'      开始标题主菜单（Press-Any-Key / 继续冒险摘要卡 / 弹簧追赶游标）
 *   2) 'options'    选项与设置中心（4分类 Tab / 对数 dB 音频 / 键位冲突高亮 / WCAG 实时预览 / 脏状态守卫）
 *   3) 'charcreate' 角色创建与构筑台（三栏工作台 / 实时纸娃娃转台 / 6维加点步进 / 随机构筑 / 同步 scene.profile）
 *   4) 'overworld'  探索主界面（<=12% 四角超低遮挡 HUD / 非战斗渐隐 / <=3 任务折叠 / [E] 铁匠铺与嵌套词条提示卡）
 *
 * 严格遵循零重叠数学不变量：
 *   在 ON 模式下，跨 16:9 (672x378)、21:9 (756x324)、9:16 (324x576) 及 safeMarginPct = 0%..8%，
 *   getLayoutBoxes(scene) 返回的所有顶层盒两两交集面积恒为 0，且严格落于 safe 矩形内部。
 */
(function (global) {
  'use strict';

  global.PixelUILib = global.PixelUILib || {};
  global.PixelUILib._screenDefs = global.PixelUILib._screenDefs || {};
  global.PixelUILib.registerScreen = global.PixelUILib.registerScreen || function (id, def) {
    global.PixelUILib._screenDefs[id] = def;
  };

  // ==================== 通用工具与防御式适配层 ====================
  const FONT_FAMILY = '"Noto Sans SC", "Microsoft YaHei", sans-serif';

  class FallbackSpring {
    constructor(initial = 0, omega = 26, zeta = 0.58) {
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
      if (instant) {
        this.setImmediate(this.target);
        return this.value;
      }
      const h = Math.min(Math.max(dt || 0, 0), 0.05);
      if (Math.abs(this.target - this.value) <= 1e-3 && Math.abs(this.vel) <= 1e-3) {
        this.value = this.target;
        this.vel = 0;
        return this.value;
      }
      const a = this.omega * this.omega * (this.target - this.value) - 2 * this.zeta * this.omega * this.vel;
      this.vel += a * h;
      this.value += this.vel * h;
      if (Math.abs(this.target - this.value) <= 1e-3 && Math.abs(this.vel) <= 1e-3) {
        this.value = this.target;
        this.vel = 0;
      }
      return this.value;
    }
  }

  function makeSpring(initial, omega, zeta) {
    const Ctor = (global.PixelUILib && (global.PixelUILib.Spring1D || global.PixelUILib.Spring)) || FallbackSpring;
    return new Ctor(initial, omega, zeta);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function snap(scene, v) {
    if (scene && typeof scene._snap === 'function') return scene._snap(v);
    return Math.round(v);
  }

  function effectiveMotion(scene) {
    if (scene && typeof scene._effectiveMotion === 'function') return scene._effectiveMotion();
    return Boolean(scene && !scene.deadMode && !(scene.config && scene.config.reduceMotion));
  }

  function getTheme(scene) {
    if (scene && typeof scene.getTheme === 'function') return scene.getTheme();
    return {
      id: 'astral', name: '星辉秘典',
      outline: '#090b14', borderHi: '#fff0b8', borderMid: '#f3c969', borderLo: '#8c6229', jewel: '#66f0ff',
      panelBg: '#161b30', panelTile: '#1b223b', slotBg: '#101425', slotHi: '#273154',
      text: '#f5f7ff', muted: '#9fb4d6',
      hp: '#ff5d78', hpHi: '#ff9eb0', ghost: '#ffd166', heal: '#7ef29d',
      mp: '#56d8f5', mpHi: '#b8f5ff', gold: '#ffd670', cursor: '#ffe27a',
      ribbonBg: '#251c42', ribbonEdge: '#f3c969', isLight: false,
    };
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
    if (scene && typeof scene.getSafeRect === 'function') return scene.getSafeRect();
    const sz = getCanvasSize(scene);
    const pct = (scene && scene.config && typeof scene.config.safeMarginPct === 'number') ? scene.config.safeMarginPct : 4.0;
    const dead = Boolean(scene && scene.deadMode);
    const sx = dead ? 0 : Math.round(sz.w * (pct / 100));
    const sy = dead ? 0 : Math.round(sz.h * (pct / 100));
    const isPortrait = Boolean(scene && scene.aspect === '9:16');
    const top = dead ? 0 : (isPortrait ? Math.max(sy, 26) : sy);
    const bottom = dead ? 0 : (isPortrait ? Math.max(sy, 18) : sy);
    return { x: sx, y: top, w: sz.w - sx * 2, h: sz.h - top - bottom, sm: Math.min(sx, sy), sx, sy, top, bottom };
  }

  // Contrast-safe semantic text colors across dark (astral/minimal/pop/juicy/scifi/obsidian) & light (cozy/atelier) skins
  function accentText(th) { return th.isLight ? th.borderLo : th.gold; }
  function headingText(th) { return th.isLight ? th.borderLo : th.borderMid; }
  function infoText(th) { return th.isLight ? '#1b5f8a' : th.jewel; }
  function positiveText(th) { return th.isLight ? '#1f6e3a' : th.heal; }
  function dangerText(th) { return th.isLight ? '#b52437' : '#ff6b7a'; }
  function warnText(th) { return th.isLight ? '#9a4d08' : '#ffd166'; }

  function ensureProfile(scene) {
    if (!scene.profile) {
      scene.profile = {
        name: '星辉骑士', jobId: 'knight', level: 12, facing: 1, pose: 'idle', poseTimer: 0,
        hairStyle: 0, capeColor: '#b13e53', armorTint: '#3b5dc9',
        stats: { str: 14, agi: 10, int: 8, vit: 13, spi: 9, luk: 10, points: 4 },
        equipped: {
          helm: 'helm_iron', armor: 'armor_astral', cape: 'cape_crimson',
          mainhand: 'sword', offhand: 'shield', gloves: 'gloves_leather', ring: 'ring', boots: 'boots_wind',
        },
      };
    }
    if (!scene.profile.stats) {
      scene.profile.stats = { str: 14, agi: 10, int: 8, vit: 13, spi: 9, luk: 10, points: 4 };
    }
    if (!scene.profile.equipped) {
      scene.profile.equipped = {
        helm: 'helm_iron', armor: 'armor_astral', cape: 'cape_crimson',
        mainhand: 'sword', offhand: 'shield', gloves: 'gloves_leather', ring: 'ring', boots: 'boots_wind',
      };
    }
    return scene.profile;
  }

  function playSfx(scene, kind, tier) {
    if (!scene || scene.deadMode) return;
    if (typeof scene.playSfx === 'function') {
      scene.playSfx(kind, tier);
    } else if (typeof scene._emitAudio === 'function') {
      const map = { move: 'cursor', confirm: 'press', tab: 'cursor', equip: 'press', conflict: 'dropped' };
      scene._emitAudio(map[kind] || kind, tier);
    }
  }

  function drawBackdrop(scene, ctx, mode) {
    const sz = getCanvasSize(scene);
    const th = getTheme(scene);
    if (scene && typeof scene.drawWorldBackdrop === 'function') {
      scene.drawWorldBackdrop(ctx, mode);
      return;
    }
    // Crisp fallback pixel backdrop
    const g = ctx.createLinearGradient(0, 0, 0, sz.h);
    if (th.isLight) {
      g.addColorStop(0, mode === 'title' ? '#4f6d9a' : '#7ea8c9');
      g.addColorStop(0.65, mode === 'title' ? '#869bb8' : '#b7d4b8');
      g.addColorStop(1, '#6c5842');
    } else if (mode === 'overworld') {
      g.addColorStop(0, '#131d38');
      g.addColorStop(0.58, '#1e304d');
      g.addColorStop(1, '#1a242c');
    } else if (mode === 'sanctum') {
      g.addColorStop(0, '#141329');
      g.addColorStop(0.6, '#1f2342');
      g.addColorStop(1, '#121526');
    } else {
      g.addColorStop(0, '#0c1024');
      g.addColorStop(0.55, '#192247');
      g.addColorStop(1, '#101424');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, sz.w, sz.h);
  }

  function drawPanel(scene, ctx, x, y, w, h, variant, scale) {
    const ix = Math.round(x), iy = Math.round(y), iw = Math.max(4, Math.round(w)), ih = Math.max(4, Math.round(h));
    if (scene && typeof scene.drawPanel === 'function') {
      scene.drawPanel(ctx, ix, iy, iw, ih, variant || 'normal', scale || 1);
      return;
    }
    const th = getTheme(scene);
    if (scene && typeof scene._drawPanelBox === 'function') {
      scene._drawPanelBox(ctx, th, ix, iy, iw, ih, variant === 'slot' ? 'slot' : 'panel');
      return;
    }
    if (scene && scene.deadMode) {
      ctx.fillStyle = '#3c404d';
      ctx.fillRect(ix, iy, iw, ih);
      ctx.strokeStyle = '#686e7d';
      ctx.lineWidth = 2;
      ctx.strokeRect(ix + 1, iy + 1, iw - 2, ih - 2);
      return;
    }
    ctx.fillStyle = th.outline;
    ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = variant === 'slot' ? th.slotBg : th.panelBg;
    ctx.fillRect(ix + 2, iy + 2, Math.max(0, iw - 4), Math.max(0, ih - 4));
    ctx.fillStyle = th.borderHi;
    ctx.fillRect(ix + 2, iy + 2, Math.max(0, iw - 4), 2);
    ctx.fillStyle = th.borderLo;
    ctx.fillRect(ix + 2, iy + ih - 4, Math.max(0, iw - 4), 2);
  }

  function drawSlot(scene, ctx, x, y, w, h, opts) {
    const ix = Math.round(x), iy = Math.round(y), iw = Math.round(w), ih = Math.round(h);
    const o = opts || {};
    if (scene && typeof scene.drawSlot === 'function') {
      scene.drawSlot(ctx, ix, iy, iw, ih, o);
      return;
    }
    const th = getTheme(scene);
    drawPanel(scene, ctx, ix, iy, iw, ih, 'slot', o.scale || 1);
    if (!scene.deadMode && o.rarityColor) {
      ctx.fillStyle = o.rarityColor;
      ctx.fillRect(ix + 5, iy + ih - 4, Math.max(4, iw - 10), 2);
    }
    if (o.selected || o.targetHighlight) {
      ctx.strokeStyle = o.targetHighlight ? th.gold : th.cursor;
      ctx.lineWidth = 2;
      ctx.strokeRect(ix + 1, iy + 1, iw - 2, ih - 2);
    }
  }

  function drawIcon(scene, ctx, iconId, x, y, size) {
    const ix = Math.round(x), iy = Math.round(y), s = Math.round(size || 16);
    if (scene && typeof scene.drawIcon === 'function') {
      scene.drawIcon(ctx, iconId, ix, iy, s);
      return;
    }
    if (scene && scene.icons && scene.icons[iconId]) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(scene.icons[iconId], ix, iy, s, s);
      return;
    }
    const th = getTheme(scene);
    ctx.fillStyle = th.borderMid;
    ctx.fillRect(ix + 2, iy + 2, Math.max(4, s - 4), Math.max(4, s - 4));
    ctx.fillStyle = th.jewel;
    ctx.fillRect(ix + Math.floor(s * 0.3), iy + Math.floor(s * 0.3), Math.max(2, Math.floor(s * 0.4)), Math.max(2, Math.floor(s * 0.4)));
  }

  function drawPaperdoll(scene, ctx, cx, cy, scaleInt, overrideProfile) {
    const prof = overrideProfile || ensureProfile(scene);
    const sc = Math.max(1, Math.round(scaleInt || 3));
    if (scene && typeof scene.drawPaperdoll === 'function') {
      scene.drawPaperdoll(ctx, Math.round(cx), Math.round(cy), sc, prof);
      return;
    }
    // Crisp layered pixel character fallback
    const dir = prof.facing >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.scale(dir, 1);
    const px = (gx, gy, gw, gh, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(gx * sc, gy * sc, gw * sc, gh * sc);
    };
    // Cloak
    px(-5, -4, 4, 11, prof.capeColor || '#b13e53');
    // Boots & legs
    px(-3, 5, 2, 4, '#24293d');
    px(1, 5, 2, 4, '#24293d');
    // Torso armor
    px(-4, -3, 8, 8, prof.armorTint || '#3b5dc9');
    px(-2, -2, 4, 2, '#fff0b8');
    // Head + Hair
    px(-3, -10, 6, 6, '#f2cfb6');
    const hairCols = ['#2a233d', '#c78b3a', '#d8e3f5', '#4c3559'];
    px(-4, -11, 8, 3, hairCols[(prof.hairStyle || 0) % hairCols.length]);
    px(1, -8, 1, 1, '#090b14');
    // Weapon
    const slash = prof.pose === 'slash';
    if (slash) {
      px(4, -7, 8, 2, '#73eff7');
      px(5, -6, 6, 1, '#ffffff');
    } else {
      px(4, -5, 2, 9, '#c8d6e5');
      px(3, 1, 4, 1, '#ffd670');
    }
    ctx.restore();
  }

  function drawBar(scene, ctx, x, y, w, h, ratio, ghostRatio, healRatio, fillHex, hiHex) {
    const ix = Math.round(x), iy = Math.round(y), iw = Math.max(4, Math.round(w)), ih = Math.max(4, Math.round(h));
    if (scene && typeof scene.drawBar === 'function') {
      scene.drawBar(ctx, ix, iy, iw, ih, ratio, ghostRatio, healRatio, fillHex, hiHex);
      return;
    }
    const th = getTheme(scene);
    const r = clamp(ratio || 0, 0, 1);
    const g = clamp(ghostRatio || 0, 0, 1);
    const he = clamp(healRatio || 0, 0, 1);
    ctx.fillStyle = th.outline;
    ctx.fillRect(ix - 1, iy - 1, iw + 2, ih + 2);
    ctx.fillStyle = th.slotBg;
    ctx.fillRect(ix, iy, iw, ih);
    if (!scene.deadMode && he > r) {
      ctx.fillStyle = th.heal;
      ctx.fillRect(ix, iy, Math.round(iw * he), ih);
    }
    if (!scene.deadMode && g > r) {
      ctx.fillStyle = th.ghost;
      ctx.fillRect(ix, iy, Math.round(iw * g), ih);
    }
    const fw = Math.round(iw * r);
    ctx.fillStyle = fillHex || th.hp;
    ctx.fillRect(ix, iy, fw, ih);
    if (!scene.deadMode && fw > 2 && ih >= 5) {
      ctx.fillStyle = hiHex || th.hpHi;
      ctx.fillRect(ix, iy + 1, fw, 2);
    }
  }

  function drawGlideCursor(scene, ctx, rect) {
    if (!rect) return;
    if (scene && typeof scene.drawGlideCursor === 'function') {
      scene.drawGlideCursor(ctx, rect);
      return;
    }
    const th = getTheme(scene);
    const rx = Math.round(rect.x), ry = Math.round(rect.y), rw = Math.round(rect.w), rh = Math.round(rect.h);
    if (scene && scene.deadMode) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
      return;
    }
    const pad = effectiveMotion(scene) ? Math.round(2 + Math.sin((scene.realTime || 0) * 5.2) * 1.4) : 2;
    const fx = rx - pad, fy = ry - pad, fw = rw + pad * 2, fh = rh + pad * 2;
    const leg = Math.min(10, Math.floor(Math.min(fw, fh) * 0.35));
    const drawCorner = (x0, y0, dx, dy) => {
      ctx.fillStyle = th.outline;
      ctx.fillRect(dx > 0 ? x0 - 1 : x0 - leg - 1, y0 - 1, leg + 2, 5);
      ctx.fillRect(x0 - 1, dy > 0 ? y0 - 1 : y0 - leg - 1, 5, leg + 2);
      ctx.fillStyle = th.cursor;
      ctx.fillRect(dx > 0 ? x0 : x0 - leg + 3, y0, leg, 3);
      ctx.fillRect(x0, dy > 0 ? y0 : y0 - leg + 3, 3, leg);
    };
    drawCorner(fx, fy, 1, 1);
    drawCorner(fx + fw - 3, fy, -1, 1);
    drawCorner(fx, fy + fh - 3, 1, -1);
    drawCorner(fx + fw - 3, fy + fh - 3, -1, -1);
  }

  function drawTextFit(ctx, text, x, y, maxW, align) {
    ctx.textAlign = align || 'left';
    const str = String(text);
    if (!maxW || maxW <= 0) {
      ctx.fillText(str, x, y);
      return;
    }
    if (ctx.measureText(str).width <= maxW) {
      ctx.fillText(str, x, y);
      return;
    }
    const chars = Array.from(str);
    let out = '';
    for (let i = 0; i < chars.length; i++) {
      const next = out + chars[i];
      if (ctx.measureText(next + '…').width > maxW) break;
      out = next;
    }
    ctx.fillText(out + '…', x, y);
  }

  function makeBox(id, x, y, w, h, meta) {
    const m = meta || {};
    return {
      id,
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

  function flowBucket(scene) {
    if (!scene._flowState) scene._flowState = {};
    return scene._flowState;
  }

  // ==================== 1. SCREEN: 'title' (开始标题主菜单) ====================
  function getTitleState(scene) {
    const b = flowBucket(scene);
    if (!b.title) {
      const stars = [];
      let s = 1337;
      for (let i = 0; i < 42; i++) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const nx = (s & 0xffff) / 65536;
        s = (s * 1664525 + 1013904223) >>> 0;
        const ny = (s & 0xffff) / 65536;
        stars.push({ nx, ny: ny * 0.62, phase: i * 0.73, size: (i % 5 === 0) ? 3 : 2 });
      }
      b.title = {
        menuExpanded: true,
        focusIdx: 0,
        menuSpring: makeSpring(1, 24, 0.62),
        bannerSpring: makeSpring(1, 22, 0.66),
        confirmScale: makeSpring(1, 36, 0.52),
        curX: makeSpring(0, 32, 0.72),
        curY: makeSpring(0, 32, 0.72),
        curW: makeSpring(120, 32, 0.72),
        curH: makeSpring(32, 32, 0.72),
        cursorInit: false,
        toastText: '',
        toastTimer: 0,
        stars,
      };
    }
    return b.title;
  }

  function computeTitleLayout(scene) {
    const safe = getSafeRect(scene);
    const sz = getCanvasSize(scene);
    const portrait = scene.aspect === '9:16';
    const st = getTitleState(scene);

    if (scene.deadMode) {
      // OFF anti-pattern: cramped ungrouped flat gray buttons jammed near center
      const bw = Math.min(184, safe.w - 16);
      const bh = 22;
      const totalH = 26 + 4 * bh + 3 * 2;
      const ox = safe.x + Math.round((safe.w - bw) / 2);
      const oy = safe.y + Math.round((safe.h - totalH) / 2);
      const header = { x: ox, y: oy, w: bw, h: 24 };
      const list = { x: ox, y: oy + 26, w: bw, h: 4 * bh + 6 };
      return { safe, sz, portrait, dead: true, header, list, items: [0, 1, 2, 3].map((i) => ({ x: ox, y: oy + 26 + i * (bh + 2), w: bw, h: bh })) };
    }

    const footerH = portrait ? 24 : 22;
    const footerBar = { x: safe.x, y: safe.y + safe.h - footerH, w: safe.w, h: footerH };

    if (portrait) {
      const bannerW = safe.w - 8;
      const bannerH = 90;
      const bannerY = safe.y + Math.min(26, Math.max(8, Math.round((safe.h - 360) * 0.14)));
      const titleBanner = { x: safe.x + 4, y: bannerY, w: bannerW, h: bannerH };

      if (!st.menuExpanded) {
        const pw = safe.w - 24;
        const ph = 44;
        const py = Math.min(footerBar.y - ph - 24, Math.max(titleBanner.y + titleBanner.h + 24, safe.y + Math.round(safe.h * 0.62)));
        const pressPrompt = { x: safe.x + 12, y: py, w: pw, h: ph };
        return { safe, sz, portrait, dead: false, titleBanner, pressPrompt, footerBar, itemRects: [pressPrompt] };
      }

      const menuW = safe.w - 12;
      const contH = 62;
      const listH = 112;
      const gapBetween = 10;
      const blockH = contH + gapBetween + listH;
      const availTop = titleBanner.y + titleBanner.h + 16;
      const availBot = footerBar.y - 14;
      const startY = Math.max(availTop, Math.round(availBot - blockH - Math.max(0, (availBot - availTop - blockH) * 0.28)));
      const continueCard = { x: safe.x + 6, y: startY, w: menuW, h: contH };
      const menuGroup = { x: safe.x + 6, y: continueCard.y + contH + gapBetween, w: menuW, h: listH };

      const rowH = 30;
      const rowGap = 6;
      const rowY0 = menuGroup.y + Math.round((menuGroup.h - (3 * rowH + 2 * rowGap)) / 2);
      const itemRects = [
        { x: continueCard.x + 4, y: continueCard.y + 4, w: continueCard.w - 8, h: continueCard.h - 8 },
        { x: menuGroup.x + 8, y: rowY0, w: menuGroup.w - 16, h: rowH },
        { x: menuGroup.x + 8, y: rowY0 + rowH + rowGap, w: menuGroup.w - 16, h: rowH },
        { x: menuGroup.x + 8, y: rowY0 + (rowH + rowGap) * 2, w: menuGroup.w - 16, h: rowH },
      ];
      return { safe, sz, portrait, dead: false, titleBanner, continueCard, menuGroup, footerBar, itemRects };
    }

    // Landscape (16:9 & 21:9): guaranteed fit even at 704x272 (21:9, 8% safe margin)
    const availH = footerBar.y - safe.y - 6;
    const tight = availH < 252;
    const bannerW = Math.min(416, safe.w - 24);
    const bannerH = tight ? 62 : 74;
    const bannerY = safe.y + (tight ? 2 : 8);
    const titleBanner = { x: safe.x + Math.round((safe.w - bannerW) / 2), y: bannerY, w: bannerW, h: bannerH };

    if (!st.menuExpanded) {
      const pw = Math.min(284, safe.w - 32);
      const ph = 40;
      const midTop = titleBanner.y + titleBanner.h + 14;
      const midBot = footerBar.y - 14;
      const py = midTop + Math.round((midBot - midTop - ph) * 0.55);
      const pressPrompt = { x: safe.x + Math.round((safe.w - pw) / 2), y: py, w: pw, h: ph };
      return { safe, sz, portrait, dead: false, titleBanner, pressPrompt, footerBar, itemRects: [pressPrompt] };
    }

    const menuW = Math.min(352, safe.w - 40);
    const contH = tight ? 46 : 52;
    const listH = tight ? 88 : 98;
    const gapBetween = tight ? 6 : 10;
    const blockH = contH + gapBetween + listH;
    const availTop = titleBanner.y + titleBanner.h + (tight ? 8 : 14);
    const availBot = footerBar.y - (tight ? 6 : 12);
    const extra = Math.max(0, availBot - availTop - blockH);
    const startY = availTop + Math.round(extra * 0.5);

    const continueCard = { x: safe.x + Math.round((safe.w - menuW) / 2), y: startY, w: menuW, h: contH };
    const menuGroup = { x: continueCard.x, y: continueCard.y + contH + gapBetween, w: menuW, h: listH };

    const rowH = tight ? 24 : 27;
    const rowGap = tight ? 4 : 5;
    const rowY0 = menuGroup.y + Math.round((menuGroup.h - (3 * rowH + 2 * rowGap)) / 2);
    const itemRects = [
      { x: continueCard.x + 4, y: continueCard.y + 4, w: continueCard.w - 8, h: continueCard.h - 8 },
      { x: menuGroup.x + 8, y: rowY0, w: menuGroup.w - 16, h: rowH },
      { x: menuGroup.x + 8, y: rowY0 + rowH + rowGap, w: menuGroup.w - 16, h: rowH },
      { x: menuGroup.x + 8, y: rowY0 + (rowH + rowGap) * 2, w: menuGroup.w - 16, h: rowH },
    ];
    return { safe, sz, portrait, dead: false, titleBanner, continueCard, menuGroup, footerBar, itemRects };
  }

  function renderTitleBackdropDetails(scene, ctx, st, sz, th) {
    if (scene.deadMode) return;
    const t = scene.realTime || 0;
    const motion = effectiveMotion(scene);

    // Subtle animated pixel starfield
    for (let i = 0; i < st.stars.length; i++) {
      const star = st.stars[i];
      const twinkle = motion ? (0.45 + 0.55 * Math.sin(t * 2.4 + star.phase)) : 0.75;
      ctx.fillStyle = i % 7 === 0 ? th.jewel : (i % 3 === 0 ? th.borderHi : '#ffffff');
      ctx.globalAlpha = twinkle * (th.isLight ? 0.35 : 0.75);
      const sx = Math.round(star.nx * sz.w);
      const sy = Math.round(star.ny * sz.h);
      ctx.fillRect(sx, sy, star.size, star.size);
    }
    ctx.globalAlpha = 1;

    // Distant pixel castle silhouette near horizon (low contrast so UI pops)
    const baseY = Math.round(sz.h * 0.74);
    ctx.fillStyle = th.isLight ? 'rgba(65,78,108,0.22)' : 'rgba(9,12,26,0.52)';
    const cx = Math.round(sz.w * 0.5);
    const towers = [
      [-150, -34, 24, 70], [-118, -54, 18, 90], [-92, -28, 36, 64],
      [78, -32, 34, 68], [116, -58, 18, 94], [138, -30, 26, 66],
      [-46, -42, 92, 78],
    ];
    for (let i = 0; i < towers.length; i++) {
      const [dx, dy, tw, tht] = towers[i];
      ctx.fillRect(cx + dx, baseY + dy, tw, tht + (sz.h - baseY));
    }
    // Warm tower window lights
    ctx.fillStyle = th.gold;
    ctx.globalAlpha = 0.55;
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(cx + i * 16 - 2, baseY - 22, 4, 6);
    }
    ctx.globalAlpha = 1;
  }

  const titleScreen = {
    id: 'title',
    title: '开始标题主菜单',
    actions: [
      { id: 'navDown', label: '下移选择', key: 'ArrowDown' },
      { id: 'navUp', label: '上移选择', key: 'ArrowUp' },
      { id: 'confirm', label: '确认进入', key: 'Enter' },
      { id: 'togglePrompt', label: '切换起始提示', key: 'Space' },
    ],
    init(scene) {
      getTitleState(scene);
    },
    onEnter(scene) {
      const st = getTitleState(scene);
      st.cursorInit = false;
      if (effectiveMotion(scene)) {
        st.bannerSpring.setImmediate(0.86);
        st.bannerSpring.target = 1;
        st.menuSpring.setImmediate(st.menuExpanded ? 0.85 : 0);
        st.menuSpring.target = st.menuExpanded ? 1 : 0;
      } else {
        st.bannerSpring.setImmediate(1);
        st.menuSpring.setImmediate(st.menuExpanded ? 1 : 0);
      }
    },
    step(scene, dt) {
      const st = getTitleState(scene);
      const instant = !effectiveMotion(scene) || !(scene.config && scene.config.spring);
      st.bannerSpring.step(dt, instant);
      st.menuSpring.step(dt, instant);
      st.confirmScale.step(dt, instant);
      if (st.toastTimer > 0) st.toastTimer = Math.max(0, st.toastTimer - dt);

      const L = computeTitleLayout(scene);
      if (!L.dead && L.itemRects && L.itemRects.length > 0) {
        const idx = st.menuExpanded ? clamp(st.focusIdx, 0, L.itemRects.length - 1) : 0;
        const r = L.itemRects[idx];
        const snapCur = !st.cursorInit || !effectiveMotion(scene) || !(scene.config && scene.config.glideCursor);
        if (snapCur) {
          st.curX.setImmediate(r.x);
          st.curY.setImmediate(r.y);
          st.curW.setImmediate(r.w);
          st.curH.setImmediate(r.h);
          st.cursorInit = true;
        } else {
          st.curX.target = r.x;
          st.curY.target = r.y;
          st.curW.target = r.w;
          st.curH.target = r.h;
          st.curX.step(dt, false);
          st.curY.step(dt, false);
          st.curW.step(dt, false);
          st.curH.step(dt, false);
        }
      }
    },
    triggerAction(scene, actionId) {
      const st = getTitleState(scene);
      if (actionId === 'togglePrompt') {
        st.menuExpanded = !st.menuExpanded;
        st.menuSpring.target = st.menuExpanded ? 1 : 0;
        if (!effectiveMotion(scene)) st.menuSpring.setImmediate(st.menuExpanded ? 1 : 0);
        st.cursorInit = false;
        playSfx(scene, 'confirm');
        return;
      }
      if (!st.menuExpanded) {
        st.menuExpanded = true;
        st.menuSpring.target = 1;
        if (!effectiveMotion(scene)) st.menuSpring.setImmediate(1);
        st.cursorInit = false;
        playSfx(scene, 'confirm');
        return;
      }
      if (actionId === 'navDown') {
        st.focusIdx = (st.focusIdx + 1) % 4;
        playSfx(scene, 'move');
      } else if (actionId === 'navUp') {
        st.focusIdx = (st.focusIdx + 3) % 4;
        playSfx(scene, 'move');
      } else if (actionId === 'confirm') {
        if (effectiveMotion(scene)) {
          st.confirmScale.setImmediate(0.94);
          st.confirmScale.target = 1;
          st.confirmScale.impulse(2.8);
        }
        const msgs = [
          '载入档案 · 钟楼回廊 (18:42)',
          '开启新旅途 · 角色构筑台就绪',
          '进入设置中心 · 画面/音频/操控',
          '已安全保存进度 · 随时可退',
        ];
        st.toastText = msgs[st.focusIdx] || msgs[0];
        st.toastTimer = 2.0;
        playSfx(scene, 'confirm');
      }
    },
    getLayoutBoxes(scene) {
      const L = computeTitleLayout(scene);
      if (L.dead) {
        return [
          makeBox('titleDeadHeader', L.header.x, L.header.y, L.header.w, L.header.h, {
            role: 'banner', critical: true, focusable: false, zoneLabel: '无层次灰标题',
          }),
          makeBox('titleDeadMenu', L.list.x, L.list.y, L.list.w, L.list.h, {
            role: 'menu', critical: true, focusable: true, zoneLabel: '拥挤未分组按钮墙',
          }),
        ];
      }
      const boxes = [
        makeBox('titleBanner', L.titleBanner.x, L.titleBanner.y, L.titleBanner.w, L.titleBanner.h, {
          role: 'banner', critical: true, focusable: false, zoneLabel: '视觉锚点 · 标题徽章',
          focusNeighbors: { up: null, down: null, left: null, right: null },
        }),
      ];
      if (L.pressPrompt) {
        boxes.push(makeBox('pressPrompt', L.pressPrompt.x, L.pressPrompt.y, L.pressPrompt.w, L.pressPrompt.h, {
          role: 'menu', critical: true, focusable: true, zoneLabel: '起始门户 · Press Any Key',
          focusNeighbors: { up: null, down: null, left: null, right: null },
        }));
      } else {
        boxes.push(makeBox('continueCard', L.continueCard.x, L.continueCard.y, L.continueCard.w, L.continueCard.h, {
          role: 'menu', critical: true, focusable: true, zoneLabel: '主入口 · 存档摘要卡',
          focusNeighbors: { up: null, down: 'menuGroup', left: null, right: null },
        }));
        boxes.push(makeBox('menuGroup', L.menuGroup.x, L.menuGroup.y, L.menuGroup.w, L.menuGroup.h, {
          role: 'menu', critical: true, focusable: true, zoneLabel: '次级菜单组',
          focusNeighbors: { up: 'continueCard', down: null, left: null, right: null },
        }));
      }
      boxes.push(makeBox('footerBar', L.footerBar.x, L.footerBar.y, L.footerBar.w, L.footerBar.h, {
        role: 'footer', critical: false, focusable: false, zoneLabel: '底栏版本与按键提示',
      }));
      return boxes;
    },
    render(scene, ctx) {
      const th = getTheme(scene);
      const st = getTitleState(scene);
      const L = computeTitleLayout(scene);
      const prof = ensureProfile(scene);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      drawBackdrop(scene, ctx, 'title');
      renderTitleBackdropDetails(scene, ctx, st, L.sz, th);

      if (L.dead) {
        // Anti-pattern: cramped gray buttons colliding in center
        ctx.fillStyle = '#3b3f4a';
        ctx.fillRect(L.header.x, L.header.y, L.header.w, L.header.h);
        ctx.fillStyle = '#9aa0ad';
        ctx.font = `700 12px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText('星陨编年史 (未分组)', L.header.x + L.header.w / 2, L.header.y + 16);
        const labels = ['继续游戏', '开始新游戏', '设置', '退出'];
        for (let i = 0; i < labels.length; i++) {
          const it = L.items[i];
          ctx.fillStyle = i === st.focusIdx ? '#575d6e' : '#434854';
          ctx.fillRect(it.x, it.y, it.w, it.h);
          ctx.strokeStyle = '#686e7d';
          ctx.lineWidth = 1;
          ctx.strokeRect(it.x + 0.5, it.y + 0.5, it.w - 1, it.h - 1);
          ctx.fillStyle = '#adb3c0';
          ctx.font = `600 11px ${FONT_FAMILY}`;
          ctx.fillText(labels[i], it.x + it.w / 2, it.y + 15);
        }
        ctx.restore();
        return;
      }

      // 1) Title Crest & Banner
      const tb = L.titleBanner;
      const bp = clamp(st.bannerSpring.value, 0.5, 1.15);
      ctx.save();
      const bcx = tb.x + tb.w / 2;
      const bcy = tb.y + tb.h / 2;
      ctx.translate(snap(scene, bcx), snap(scene, bcy));
      ctx.scale(bp, bp);
      ctx.translate(-bcx, -bcy);
      drawPanel(scene, ctx, tb.x, tb.y, tb.w, tb.h, 'panel');

      // Ornate pixel crest flanked by swords/jewels
      const iconSz = L.portrait ? 24 : (tb.h < 68 ? 20 : 24);
      drawIcon(scene, ctx, 'trophy', tb.x + 12, tb.y + Math.round((tb.h - iconSz) / 2), iconSz);
      drawIcon(scene, ctx, 'sword', tb.x + tb.w - 12 - iconSz, tb.y + Math.round((tb.h - iconSz) / 2), iconSz);

      const titleSize = L.portrait ? 18 : (tb.h < 68 ? 17 : 20);
      ctx.font = `900 ${titleSize}px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = th.isLight ? '#fffaf0' : th.outline;
      const mainY = tb.y + Math.round(tb.h * 0.48);
      ctx.strokeText('星陨编年史', bcx, mainY);
      ctx.fillStyle = th.isLight ? th.outline : th.borderHi;
      ctx.fillText('星陨编年史', bcx, mainY);

      // Decorative pixel rule
      const ruleW = Math.min(148, tb.w - 92);
      ctx.fillStyle = th.borderMid;
      ctx.fillRect(Math.round(bcx - ruleW / 2), mainY + 6, ruleW, 2);
      ctx.fillStyle = th.jewel;
      ctx.fillRect(Math.round(bcx - 3), mainY + 5, 6, 4);

      ctx.font = `800 ${L.portrait ? 10 : 10.5}px ${FONT_FAMILY}`;
      ctx.fillStyle = th.muted;
      drawTextFit(ctx, 'ASTRAL CHRONICLE', bcx, mainY + 21, tb.w - 76, 'center');
      ctx.restore();

      // 2) Either Press-Any-Key Gate OR Continue Card + Menu List
      if (L.pressPrompt) {
        const pp = L.pressPrompt;
        const pulse = effectiveMotion(scene) ? (0.68 + 0.32 * Math.sin((scene.realTime || 0) * 4.2)) : 1;
        drawPanel(scene, ctx, pp.x, pp.y, pp.w, pp.h, 'panel');
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.font = `900 13px ${FONT_FAMILY}`;
        ctx.fillStyle = accentText(th);
        drawTextFit(ctx, '按 [Space / Enter] 启程', pp.x + pp.w / 2, pp.y + Math.round(pp.h / 2) + 5, pp.w - 20, 'center');
        ctx.restore();
      } else {
        const cc = L.continueCard;
        const mg = L.menuGroup;
        const isContSel = st.focusIdx === 0;
        const cScale = isContSel ? st.confirmScale.value : 1;

        ctx.save();
        const ccx = cc.x + cc.w / 2;
        const ccy = cc.y + cc.h / 2;
        ctx.translate(snap(scene, ccx), snap(scene, ccy));
        ctx.scale(cScale, cScale);
        ctx.translate(-ccx, -ccy);

        drawPanel(scene, ctx, cc.x, cc.y, cc.w, cc.h, 'panel');
        // Accent left highlight strip for primary Continue CTA
        ctx.fillStyle = isContSel ? th.gold : th.borderMid;
        ctx.fillRect(cc.x + 5, cc.y + 6, 4, cc.h - 12);

        const avSz = cc.h >= 56 ? 28 : 24;
        drawSlot(scene, ctx, cc.x + 14, cc.y + Math.round((cc.h - avSz) / 2), avSz, avSz, {
          rarityColor: th.gold, selected: isContSel,
        });
        drawIcon(scene, ctx, 'shield', cc.x + 14 + Math.round((avSz - 16) / 2), cc.y + Math.round((cc.h - 16) / 2), 16);

        const tx = cc.x + 14 + avSz + 10;
        const tw = cc.w - (tx - cc.x) - 12;
        ctx.font = `900 ${L.portrait ? 13 : 13.5}px ${FONT_FAMILY}`;
        ctx.fillStyle = isContSel ? (th.isLight ? th.outline : th.gold) : th.text;
        drawTextFit(ctx, '继续冒险 · CONTINUE', tx, cc.y + (cc.h >= 56 ? 24 : 20), tw, 'left');

        ctx.font = `700 ${L.portrait ? 10 : 10.5}px ${FONT_FAMILY}`;
        ctx.fillStyle = th.muted;
        const saveLine = L.portrait
          ? `Lv.${prof.level} ${prof.name} · 钟楼回廊 18:42`
          : `Lv.${prof.level} ${prof.name} · 钟楼回廊 · 18:42`;
        drawTextFit(ctx, saveLine, tx, cc.y + (cc.h >= 56 ? 44 : 37), tw, 'left');
        ctx.restore();

        // Secondary Menu Group
        drawPanel(scene, ctx, mg.x, mg.y, mg.w, mg.h, 'panel');
        const menuItems = [
          { icon: 'sword', label: '新的征程', sub: 'NEW GAME' },
          { icon: 'scroll', label: '选项设置', sub: 'OPTIONS' },
          { icon: 'map', label: '退出游戏', sub: 'EXIT' },
        ];
        for (let i = 0; i < menuItems.length; i++) {
          const r = L.itemRects[i + 1];
          const sel = st.focusIdx === i + 1;
          ctx.fillStyle = sel ? th.slotHi : th.slotBg;
          ctx.fillRect(r.x, r.y, r.w, r.h);
          ctx.fillStyle = sel ? th.borderHi : th.borderLo;
          ctx.fillRect(r.x, r.y, r.w, 1);
          ctx.fillRect(r.x, r.y + r.h - 1, r.w, 1);

          drawIcon(scene, ctx, menuItems[i].icon, r.x + 8, r.y + Math.round((r.h - 14) / 2), 14);
          ctx.font = `800 12px ${FONT_FAMILY}`;
          ctx.fillStyle = sel ? (th.isLight ? th.outline : th.gold) : th.text;
          drawTextFit(ctx, menuItems[i].label, r.x + 28, r.y + Math.round(r.h / 2) + 4, r.w - 92, 'left');

          ctx.font = `700 9.5px ${FONT_FAMILY}`;
          ctx.fillStyle = th.muted;
          drawTextFit(ctx, menuItems[i].sub, r.x + r.w - 8, r.y + Math.round(r.h / 2) + 3.5, 68, 'right');
        }
      }

      // Smooth spring glide cursor
      if (st.cursorInit) {
        drawGlideCursor(scene, ctx, {
          x: st.curX.value, y: st.curY.value, w: st.curW.value, h: st.curH.value,
        });
      }

      // 3) Slim Footer Bar
      const fb = L.footerBar;
      ctx.fillStyle = th.isLight ? 'rgba(43,30,22,0.82)' : 'rgba(10,13,26,0.84)';
      ctx.fillRect(fb.x, fb.y, fb.w, fb.h);
      ctx.fillStyle = th.borderLo;
      ctx.fillRect(fb.x, fb.y, fb.w, 1);
      ctx.font = `700 ${L.portrait ? 9.5 : 10.5}px ${FONT_FAMILY}`;
      ctx.fillStyle = st.toastTimer > 0 ? th.heal : (th.isLight ? '#f4ead5' : th.muted);
      const footMsg = st.toastTimer > 0
        ? `✓ ${st.toastText}`
        : (L.portrait ? 'v2.0.4 · [↑↓]选择 [Enter]确认 [Space]折叠' : 'v2.0.4 · [↑↓] 选择  [Enter] 确认  [Space] 起始提示');
      drawTextFit(ctx, footMsg, fb.x + fb.w / 2, fb.y + Math.round(fb.h / 2) + 3.5, fb.w - 14, 'center');

      ctx.restore();
    },
  };

  // ==================== 2. SCREEN: 'options' (选项与设置中心) ====================
  const OPTION_TABS = ['画面', '音频 dB', '操控重绑', '无障碍 WCAG'];

  function getOptionsState(scene) {
    const b = flowBucket(scene);
    if (!b.options) {
      b.options = {
        tabIdx: 1, // Default to 音频 dB so logarithmic dB sliders & live preview shine immediately
        rowIdx: 0,
        dirty: true,
        savedToast: 0,
        conflictActive: false,
        conflictShake: makeSpring(0, 44, 0.45),
        tabGlow: makeSpring(1, 30, 0.65),
        curX: makeSpring(0, 34, 0.72),
        curY: makeSpring(0, 34, 0.72),
        curW: makeSpring(120, 34, 0.72),
        curH: makeSpring(28, 34, 0.72),
        cursorInit: false,
        values: {
          scaleMode: 0,      // 0: 3x 整数, 1: 2x 整数, 2: 自适应
          pixelSharp: true,
          fpsCap: 60,
          masterDb: -4.0,    // -30 .. 0 dB
          sfxDb: -2.5,       // -30 .. 0 dB
          bgmDb: -8.0,       // -30 .. 0 dB
          duckingDb: -6.0,   // -12 .. 0 dB
          attackKey: 'J',
          interactKey: 'E',  // Becomes 'J' when conflictActive!
          dashKey: 'Space',
          reduceFlash: false,
          highContrast: true,
          textScaleIdx: 1,   // 100% / 115% / 130%
        },
      };
    }
    return b.options;
  }

  function getOptionRows(st) {
    const v = st.values;
    if (st.tabIdx === 0) {
      const scales = ['3x 整数锁边', '2x 紧凑像素', '自适应容器'];
      return [
        { id: 'scaleMode', label: '像素缩放', kind: 'enum', display: scales[v.scaleMode] },
        { id: 'pixelSharp', label: '双层九宫锐化', kind: 'toggle', value: v.pixelSharp, display: v.pixelSharp ? '开启' : '关闭' },
        { id: 'fpsCap', label: '帧率锁定', kind: 'enum', display: `${v.fpsCap} FPS` },
        { id: 'reduceFlash', label: 'WCAG 减闪保护', kind: 'toggle', value: v.reduceFlash, display: v.reduceFlash ? '开启 ≤3/s' : '标准' },
      ];
    }
    if (st.tabIdx === 1) {
      return [
        { id: 'masterDb', label: '主音量 Master', kind: 'db', db: v.masterDb, min: -30, max: 0, display: `${v.masterDb.toFixed(1)} dB` },
        { id: 'sfxDb', label: '打击音效 SFX', kind: 'db', db: v.sfxDb, min: -30, max: 0, display: `${v.sfxDb.toFixed(1)} dB` },
        { id: 'bgmDb', label: '背景音乐 BGM', kind: 'db', db: v.bgmDb, min: -30, max: 0, display: `${v.bgmDb.toFixed(1)} dB` },
        { id: 'reduceFlash', label: 'WCAG 减闪保护', kind: 'toggle', value: v.reduceFlash, display: v.reduceFlash ? '开启' : '关闭' },
      ];
    }
    if (st.tabIdx === 2) {
      return [
        { id: 'attackKey', label: '轻击 / 挥剑', kind: 'key', display: `[${v.attackKey}]`, conflict: st.conflictActive },
        { id: 'interactKey', label: '场景交互', kind: 'key', display: `[${st.conflictActive ? 'J' : v.interactKey}]`, conflict: st.conflictActive },
        { id: 'dashKey', label: '闪避 / 翻滚', kind: 'key', display: `[${v.dashKey}]`, conflict: false },
        { id: 'conflictToggle', label: '键位冲突检测', kind: 'toggle', value: st.conflictActive, display: st.conflictActive ? '⚠ 冲突中' : '✓ 无冲突' },
      ];
    }
    const textScales = ['100% 标准', '115% 清晰', '130% 大字'];
    return [
      { id: 'reduceFlash', label: 'WCAG 减闪 ≤3/s', kind: 'toggle', value: v.reduceFlash, display: v.reduceFlash ? '开启' : '关闭' },
      { id: 'highContrast', label: '对比度 ≥4.5:1', kind: 'toggle', value: v.highContrast, display: v.highContrast ? '开启' : '关闭' },
      { id: 'textScaleIdx', label: '界面字号档位', kind: 'enum', display: textScales[v.textScaleIdx] },
      { id: 'duckingDb', label: '语音闪避 BGM', kind: 'db', db: v.duckingDb, min: -12, max: 0, display: `${v.duckingDb.toFixed(1)} dB` },
    ];
  }

  function computeOptionsLayout(scene) {
    const safe = getSafeRect(scene);
    const sz = getCanvasSize(scene);
    const portrait = scene.aspect === '9:16';

    if (scene.deadMode) {
      const wall = { x: safe.x + 8, y: safe.y + 8, w: safe.w - 16, h: safe.h - 16 };
      return { safe, sz, portrait, dead: true, wall };
    }

    const gap = 8;
    const tabH = 28;
    const dirtyH = portrait ? 28 : 26;
    const tabBar = { x: safe.x, y: safe.y, w: safe.w, h: tabH };
    const dirtyBar = { x: safe.x, y: safe.y + safe.h - dirtyH, w: safe.w, h: dirtyH };

    let controlsPanel, previewPanel;
    if (portrait) {
      const remH = dirtyBar.y - gap - (tabBar.y + tabBar.h + gap);
      const ctrlH = Math.round(remH * 0.56);
      controlsPanel = { x: safe.x, y: tabBar.y + tabBar.h + gap, w: safe.w, h: ctrlH };
      previewPanel = {
        x: safe.x,
        y: controlsPanel.y + controlsPanel.h + gap,
        w: safe.w,
        h: dirtyBar.y - gap - (controlsPanel.y + controlsPanel.h + gap),
      };
    } else {
      const midY = tabBar.y + tabBar.h + gap;
      const midH = dirtyBar.y - gap - midY;
      const ctrlW = Math.round((safe.w - gap) * 0.58);
      controlsPanel = { x: safe.x, y: midY, w: ctrlW, h: midH };
      previewPanel = { x: controlsPanel.x + ctrlW + gap, y: midY, w: safe.x + safe.w - (controlsPanel.x + ctrlW + gap), h: midH };
    }

    // Compute 4 control row rects strictly inside controlsPanel
    const headerH = 27;
    const warnReserve = 24;
    const usableH = Math.max(84, controlsPanel.h - headerH - warnReserve - 8);
    const rowGap = 4;
    const rowH = Math.min(34, Math.floor((usableH - rowGap * 3) / 4));
    const rowRects = [0, 1, 2, 3].map((i) => ({
      x: controlsPanel.x + 8,
      y: controlsPanel.y + headerH + i * (rowH + rowGap),
      w: controlsPanel.w - 16,
      h: rowH,
    }));

    return { safe, sz, portrait, dead: false, tabBar, controlsPanel, previewPanel, dirtyBar, rowRects };
  }

  const optionsScreen = {
    id: 'options',
    title: '选项与设置中心',
    actions: [
      { id: 'nextTab', label: '切换分类', key: 'Tab' },
      { id: 'navDown', label: '下一项', key: 'ArrowDown' },
      { id: 'adjust', label: '调节设置', key: 'ArrowRight' },
      { id: 'conflictDemo', label: '键位冲突', key: 'k' },
      { id: 'apply', label: '应用保存', key: 'Enter' },
    ],
    init(scene) {
      getOptionsState(scene);
    },
    onEnter(scene) {
      const st = getOptionsState(scene);
      st.cursorInit = false;
    },
    step(scene, dt) {
      const st = getOptionsState(scene);
      const instant = !effectiveMotion(scene) || !(scene.config && scene.config.spring);
      st.conflictShake.step(dt, instant);
      st.tabGlow.step(dt, instant);
      if (st.savedToast > 0) st.savedToast = Math.max(0, st.savedToast - dt);

      const L = computeOptionsLayout(scene);
      if (!L.dead && L.rowRects && L.rowRects[st.rowIdx]) {
        const r = L.rowRects[st.rowIdx];
        const snapCur = !st.cursorInit || !effectiveMotion(scene) || !(scene.config && scene.config.glideCursor);
        if (snapCur) {
          st.curX.setImmediate(r.x);
          st.curY.setImmediate(r.y);
          st.curW.setImmediate(r.w);
          st.curH.setImmediate(r.h);
          st.cursorInit = true;
        } else {
          st.curX.target = r.x;
          st.curY.target = r.y;
          st.curW.target = r.w;
          st.curH.target = r.h;
          st.curX.step(dt, false);
          st.curY.step(dt, false);
          st.curW.step(dt, false);
          st.curH.step(dt, false);
        }
      }
    },
    triggerAction(scene, actionId) {
      const st = getOptionsState(scene);
      const v = st.values;
      if (actionId === 'nextTab') {
        st.tabIdx = (st.tabIdx + 1) % OPTION_TABS.length;
        st.rowIdx = 0;
        st.tabGlow.target = st.tabIdx;
        playSfx(scene, 'tab');
        return;
      }
      if (actionId === 'navDown') {
        st.rowIdx = (st.rowIdx + 1) % 4;
        playSfx(scene, 'move');
        return;
      }
      if (actionId === 'conflictDemo') {
        st.conflictActive = !st.conflictActive;
        st.tabIdx = 2; // Switch to 操控重绑 tab so conflict is front and center
        st.rowIdx = 1;
        st.dirty = true;
        if (st.conflictActive && effectiveMotion(scene)) st.conflictShake.impulse(220);
        playSfx(scene, st.conflictActive ? 'conflict' : 'confirm');
        return;
      }
      if (actionId === 'apply') {
        if (st.conflictActive) {
          // Guard: cannot silently apply broken duplicate keybinds without resolving
          if (effectiveMotion(scene)) st.conflictShake.impulse(240);
          playSfx(scene, 'conflict');
          return;
        }
        st.dirty = false;
        st.savedToast = 2.2;
        playSfx(scene, 'confirm');
        return;
      }
      if (actionId === 'adjust') {
        const rows = getOptionRows(st);
        const row = rows[st.rowIdx];
        if (!row) return;
        if (row.id === 'scaleMode') v.scaleMode = (v.scaleMode + 1) % 3;
        else if (row.id === 'pixelSharp') v.pixelSharp = !v.pixelSharp;
        else if (row.id === 'fpsCap') v.fpsCap = v.fpsCap === 60 ? 120 : (v.fpsCap === 120 ? 30 : 60);
        else if (row.id === 'masterDb') v.masterDb = v.masterDb >= 0 ? -18.0 : Math.min(0, +(v.masterDb + 2.0).toFixed(1));
        else if (row.id === 'sfxDb') v.sfxDb = v.sfxDb >= 0 ? -16.5 : Math.min(0, +(v.sfxDb + 2.0).toFixed(1));
        else if (row.id === 'bgmDb') v.bgmDb = v.bgmDb >= 0 ? -20.0 : Math.min(0, +(v.bgmDb + 2.0).toFixed(1));
        else if (row.id === 'duckingDb') v.duckingDb = v.duckingDb >= 0 ? -12.0 : Math.min(0, +(v.duckingDb + 2.0).toFixed(1));
        else if (row.id === 'reduceFlash') v.reduceFlash = !v.reduceFlash;
        else if (row.id === 'highContrast') v.highContrast = !v.highContrast;
        else if (row.id === 'textScaleIdx') v.textScaleIdx = (v.textScaleIdx + 1) % 3;
        else if (row.id === 'conflictToggle' || row.id === 'interactKey') st.conflictActive = !st.conflictActive;
        else if (row.id === 'attackKey') v.attackKey = v.attackKey === 'J' ? 'Z' : 'J';
        else if (row.id === 'dashKey') v.dashKey = v.dashKey === 'Space' ? 'Shift' : 'Space';
        st.dirty = true;
        playSfx(scene, 'move');
      }
    },
    getLayoutBoxes(scene) {
      const L = computeOptionsLayout(scene);
      if (L.dead) {
        return [
          makeBox('optionsDeadWall', L.wall.x, L.wall.y, L.wall.w, L.wall.h, {
            role: 'controls', critical: true, focusable: true, zoneLabel: '未分类平铺滑块墙',
          }),
        ];
      }
      return [
        makeBox('tabBar', L.tabBar.x, L.tabBar.y, L.tabBar.w, L.tabBar.h, {
          role: 'tabs', critical: true, focusable: true, zoneLabel: '四分类标签栏',
          focusNeighbors: { up: null, down: 'controlsPanel', left: null, right: null },
        }),
        makeBox('controlsPanel', L.controlsPanel.x, L.controlsPanel.y, L.controlsPanel.w, L.controlsPanel.h, {
          role: 'controls', critical: true, focusable: true, zoneLabel: '左侧对数滑块与键位区',
          focusNeighbors: { up: 'tabBar', down: 'dirtyBar', left: null, right: null },
        }),
        makeBox('previewPanel', L.previewPanel.x, L.previewPanel.y, L.previewPanel.w, L.previewPanel.h, {
          role: 'preview', critical: true, focusable: false, zoneLabel: '右侧实时预览卡',
          focusNeighbors: { up: null, down: null, left: null, right: null },
        }),
        makeBox('dirtyBar', L.dirtyBar.x, L.dirtyBar.y, L.dirtyBar.w, L.dirtyBar.h, {
          role: 'status', critical: true, focusable: true, zoneLabel: '脏状态守卫底栏',
          focusNeighbors: { up: 'controlsPanel', down: null, left: null, right: null },
        }),
      ];
    },
    render(scene, ctx) {
      const th = getTheme(scene);
      const st = getOptionsState(scene);
      const L = computeOptionsLayout(scene);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      drawBackdrop(scene, ctx, 'sanctum');

      if (L.dead) {
        // OFF anti-pattern: flat wall of uncategorized raw % sliders
        const w = L.wall;
        ctx.fillStyle = '#383c47';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#626878';
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
        ctx.fillStyle = '#a2a8b5';
        ctx.font = `700 12px ${FONT_FAMILY}`;
        ctx.textAlign = 'left';
        ctx.fillText('设置 (全部堆叠 · 无分类 · 无预览)', w.x + 10, w.y + 20);
        const flatRows = [
          '主音量: 74%', '音效音量: 82%', '背景音乐: 55%', '画面亮度: 60%',
          '画面抖动: 100%', '攻击按键: J', '交互按键: J', '闪避按键: Space',
          '闪光特效: 开', '字体大小: 默认',
        ];
        const stepY = Math.min(24, Math.floor((w.h - 34) / flatRows.length));
        for (let i = 0; i < flatRows.length; i++) {
          const ry = w.y + 34 + i * stepY;
          ctx.fillStyle = '#474c59';
          ctx.fillRect(w.x + 10, ry, w.w - 20, Math.max(14, stepY - 3));
          ctx.fillStyle = '#adb3c2';
          ctx.font = `500 11px ${FONT_FAMILY}`;
          drawTextFit(ctx, flatRows[i], w.x + 16, ry + Math.round(Math.max(14, stepY - 3) * 0.72), w.w - 32, 'left');
        }
        ctx.restore();
        return;
      }

      // 1) Top 4-Tab Bar
      const tb = L.tabBar;
      drawPanel(scene, ctx, tb.x, tb.y, tb.w, tb.h, 'panel');
      const tabW = Math.floor((tb.w - 12 - 3 * 4) / 4);
      for (let i = 0; i < OPTION_TABS.length; i++) {
        const tx = tb.x + 6 + i * (tabW + 4);
        const ty = tb.y + 4;
        const tht = tb.h - 8;
        const active = i === st.tabIdx;
        ctx.fillStyle = active ? (th.isLight ? th.borderMid : th.slotHi) : th.slotBg;
        ctx.fillRect(tx, ty, tabW, tht);
        if (active) {
          ctx.fillStyle = th.gold;
          ctx.fillRect(tx, ty + tht - 2, tabW, 2);
        }
        ctx.font = `800 ${L.portrait ? 9.5 : 11}px ${FONT_FAMILY}`;
        ctx.fillStyle = active ? (th.isLight ? '#fff8e8' : th.gold) : th.muted;
        drawTextFit(ctx, OPTION_TABS[i], tx + tabW / 2, ty + Math.round(tht / 2) + 3.5, tabW - 6, 'center');
      }

      // 2) Left Controls Panel
      const cp = L.controlsPanel;
      drawPanel(scene, ctx, cp.x, cp.y, cp.w, cp.h, 'panel');
      ctx.font = `900 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle = headingText(th);
      drawTextFit(ctx, `${OPTION_TABS[st.tabIdx]} · 参数配置`, cp.x + 10, cp.y + 20, cp.w - 20, 'left');

      const rows = getOptionRows(st);
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const r = L.rowRects[i];
        const sel = i === st.rowIdx;
        const shakeX = row.conflict ? Math.max(-4, Math.min(4, Math.round(st.conflictShake.value * 0.05))) : 0;

        ctx.save();
        ctx.translate(shakeX, 0);
        ctx.fillStyle = row.conflict ? (th.isLight ? 'rgba(181,36,55,0.14)' : 'rgba(255,78,106,0.22)') : (sel ? th.slotHi : th.slotBg);
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = row.conflict ? dangerText(th) : (sel ? th.borderMid : th.borderLo);
        ctx.fillRect(r.x, r.y + r.h - 1, r.w, 1);

        const labelMaxW = Math.round(r.w * 0.44);
        ctx.font = `800 ${L.portrait ? 10.5 : 11}px ${FONT_FAMILY}`;
        ctx.fillStyle = row.conflict ? dangerText(th) : (sel ? th.text : th.muted);
        drawTextFit(ctx, row.label, r.x + 8, r.y + Math.round(r.h / 2) + 4, labelMaxW, 'left');

        if (row.kind === 'db') {
          // Logarithmic dB slider bar + exact dB value
          const valW = 54;
          const barX = r.x + labelMaxW + 8;
          const barW = Math.max(36, r.w - labelMaxW - valW - 18);
          const barY = r.y + Math.round((r.h - 8) / 2);
          const norm = clamp((row.db - row.min) / (row.max - row.min), 0, 1);
          drawBar(scene, ctx, barX, barY, barW, 8, norm, 0, 0, th.mp, th.mpHi);
          // Slider knob
          const kx = barX + Math.round(barW * norm) - 3;
          ctx.fillStyle = th.gold;
          ctx.fillRect(kx, barY - 2, 6, 12);

          ctx.font = `800 10.5px ${FONT_FAMILY}`;
          ctx.fillStyle = accentText(th);
          drawTextFit(ctx, row.display, r.x + r.w - 6, r.y + Math.round(r.h / 2) + 4, valW, 'right');
        } else if (row.kind === 'toggle') {
          const pillW = 66;
          const pillH = Math.min(18, r.h - 6);
          const px = r.x + r.w - pillW - 6;
          const py = r.y + Math.round((r.h - pillH) / 2);
          const isAlertOn = row.value && row.id === 'conflictToggle';
          ctx.fillStyle = row.value ? (isAlertOn ? th.hp : th.heal) : (th.isLight ? th.borderLo : th.outline);
          ctx.fillRect(px, py, pillW, pillH);
          ctx.font = `800 10px ${FONT_FAMILY}`;
          ctx.fillStyle = row.value ? (isAlertOn ? '#ffffff' : '#090b14') : (th.isLight ? '#fffaf0' : th.muted);
          drawTextFit(ctx, row.display, px + pillW / 2, py + Math.round(pillH / 2) + 3.5, pillW - 6, 'center');
        } else {
          // Key or enum pill
          const pillW = 84;
          const pillH = Math.min(20, r.h - 6);
          const px = r.x + r.w - pillW - 6;
          const py = r.y + Math.round((r.h - pillH) / 2);
          ctx.fillStyle = row.conflict ? th.hp : th.panelBg;
          ctx.fillRect(px, py, pillW, pillH);
          ctx.strokeStyle = row.conflict ? th.gold : th.borderMid;
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, pillW - 1, pillH - 1);
          ctx.font = `800 10.5px ${FONT_FAMILY}`;
          ctx.fillStyle = row.conflict ? '#ffffff' : accentText(th);
          drawTextFit(ctx, row.display, px + pillW / 2, py + Math.round(pillH / 2) + 3.5, pillW - 6, 'center');
        }
        ctx.restore();
      }

      // Live Conflict Warning Badge at bottom of controlsPanel
      const warnY = cp.y + cp.h - 22;
      if (st.conflictActive) {
        ctx.fillStyle = th.isLight ? 'rgba(181,36,55,0.14)' : 'rgba(255,93,120,0.22)';
        ctx.fillRect(cp.x + 8, warnY, cp.w - 16, 17);
        ctx.fillStyle = dangerText(th);
        ctx.fillRect(cp.x + 8, warnY, 3, 17);
        ctx.font = `800 10px ${FONT_FAMILY}`;
        ctx.fillStyle = th.isLight ? dangerText(th) : warnText(th);
        drawTextFit(ctx, '⚠ 冲突：[J] 同时绑定轻击与交互', cp.x + 15, warnY + 12, cp.w - 26, 'left');
      } else {
        ctx.font = `700 9.5px ${FONT_FAMILY}`;
        ctx.fillStyle = th.muted;
        drawTextFit(ctx, '[Tab] 切页  [→] 调节  [K] 键位冲突演示', cp.x + 10, warnY + 12, cp.w - 20, 'left');
      }

      // 3) Right Live Miniature Preview Card
      const pp = L.previewPanel;
      drawPanel(scene, ctx, pp.x, pp.y, pp.w, pp.h, 'panel');
      ctx.font = `900 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle = infoText(th);
      drawTextFit(ctx, '实时效果预览', pp.x + 10, pp.y + 20, pp.w - 20, 'left');

      const boxX = pp.x + 10;
      const boxY = pp.y + 27;
      const boxW = pp.w - 20;
      const boxH = Math.max(44, pp.h - 72);
      ctx.fillStyle = th.slotBg;
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = th.borderLo;
      ctx.lineWidth = 1;
      ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);

      // Animated dB VU meter + pixel sample inside miniature preview
      const t = scene.realTime || 0;
      const masterLin = Math.pow(10, st.values.masterDb / 20);
      const sfxLin = Math.pow(10, st.values.sfxDb / 20);
      const bgmLin = Math.pow(10, st.values.bgmDb / 20);
      const bars = [
        { label: 'M', level: masterLin, col: th.gold },
        { label: 'S', level: sfxLin, col: th.hp },
        { label: 'B', level: bgmLin, col: th.mp },
      ];
      const vuW = Math.min(72, Math.round(boxW * 0.34));
      for (let i = 0; i < bars.length; i++) {
        const anim = effectiveMotion(scene) ? (0.78 + 0.22 * Math.sin(t * (5 + i * 1.7) + i)) : 0.88;
        const lv = clamp(bars[i].level * anim, 0.08, 1);
        const bx = boxX + 8 + i * Math.floor((vuW - 8) / 3);
        const bw = Math.max(8, Math.floor((vuW - 16) / 3));
        const maxBh = Math.max(18, boxH - 22);
        const bh = Math.round(maxBh * lv);
        ctx.fillStyle = th.outline;
        ctx.fillRect(bx, boxY + 6, bw, maxBh);
        ctx.fillStyle = bars[i].col;
        ctx.fillRect(bx, boxY + 6 + (maxBh - bh), bw, bh);
        ctx.font = `800 8.5px ${FONT_FAMILY}`;
        ctx.fillStyle = th.muted;
        ctx.textAlign = 'center';
        ctx.fillText(bars[i].label, bx + bw / 2, boxY + boxH - 4);
      }

      // Live WCAG & pixel preview badge on right side of miniature viewport
      const infoX = boxX + vuW + 10;
      const infoW = Math.max(50, boxW - vuW - 16);
      const scaleLbl = ['3x 整数', '2x 像素', '自适应'][st.values.scaleMode];
      ctx.font = `800 10.5px ${FONT_FAMILY}`;
      ctx.fillStyle = th.text;
      drawTextFit(ctx, `缩放: ${scaleLbl}`, infoX, boxY + 18, infoW, 'left');
      ctx.font = `700 10px ${FONT_FAMILY}`;
      ctx.fillStyle = st.values.reduceFlash ? positiveText(th) : accentText(th);
      drawTextFit(ctx, st.values.reduceFlash ? '闪屏: ≤1/s 安全' : '闪屏: ≤3/s 标准', infoX, boxY + 34, infoW, 'left');
      ctx.fillStyle = st.conflictActive ? dangerText(th) : th.muted;
      drawTextFit(ctx, st.conflictActive ? '键位: 冲突阻断!' : `主音: ${st.values.masterDb.toFixed(1)}dB`, infoX, boxY + 50, infoW, 'left');

      // Bottom summary caption inside previewPanel
      const capY = boxY + boxH + 14;
      ctx.font = `700 9.5px ${FONT_FAMILY}`;
      ctx.fillStyle = th.muted;
      drawTextFit(ctx, `对比度 ${st.values.highContrast ? '7.8:1 AAA' : '4.6:1 AA'} · 帧率 ${st.values.fpsCap}Hz`, pp.x + 10, Math.min(pp.y + pp.h - 10, capY), pp.w - 20, 'left');

      // Glide cursor on focused control row
      if (st.cursorInit) {
        drawGlideCursor(scene, ctx, { x: st.curX.value, y: st.curY.value, w: st.curW.value, h: st.curH.value });
      }

      // 4) Bottom Dirty-State Guard Bar
      const db = L.dirtyBar;
      drawPanel(scene, ctx, db.x, db.y, db.w, db.h, 'panel');
      ctx.font = `800 ${L.portrait ? 10 : 11}px ${FONT_FAMILY}`;
      if (st.conflictActive) {
        ctx.fillStyle = dangerText(th);
        drawTextFit(ctx, '⚠ 存在键位冲突 · 请先按 [K] 解除后再应用', db.x + db.w / 2, db.y + Math.round(db.h / 2) + 4, db.w - 16, 'center');
      } else if (st.dirty) {
        ctx.fillStyle = accentText(th);
        drawTextFit(ctx, '* 有未保存更改 · [Enter 应用]  [K 冲突测试]', db.x + db.w / 2, db.y + Math.round(db.h / 2) + 4, db.w - 16, 'center');
      } else {
        ctx.fillStyle = positiveText(th);
        drawTextFit(ctx, '✓ 设置已应用并持久化 · 无键位冲突', db.x + db.w / 2, db.y + Math.round(db.h / 2) + 4, db.w - 16, 'center');
      }

      ctx.restore();
    },
  };

  // ==================== 3. SCREEN: 'charcreate' (角色创建与构筑台) ====================
  const JOBS = [
    {
      id: 'knight', name: '星辉骑士', tag: '铁壁重剑', icon: 'sword',
      relic: '星陨徽记 · 格挡回灵 +15%',
      capeColor: '#b13e53', armorTint: '#3b5dc9', mainhand: 'sword', offhand: 'shield',
      baseStats: { str: 14, agi: 10, int: 8, vit: 13, spi: 9, luk: 10 },
    },
    {
      id: 'ranger', name: '暗影游侠', tag: '疾风箭影', icon: 'bow',
      relic: '风语箭袋 · 暴击加速 +18%',
      capeColor: '#2f7a57', armorTint: '#2c3b52', mainhand: 'bow', offhand: 'feather',
      baseStats: { str: 10, agi: 16, int: 9, vit: 10, spi: 8, luk: 12 },
    },
    {
      id: 'arcanist', name: '奥术学者', tag: '秘典星芒', icon: 'staff',
      relic: '星辉魔典 · 技能冷却 -12%',
      capeColor: '#6d3ea8', armorTint: '#28346e', mainhand: 'staff', offhand: 'grimoire',
      baseStats: { str: 7, agi: 9, int: 16, vit: 9, spi: 15, luk: 10 },
    },
  ];

  const STYLE_PRESETS = [
    { name: '绯红星铠', cape: '#b13e53', armor: '#3b5dc9', hair: 0 },
    { name: '翠林巡风', cape: '#2f7a57', armor: '#2c5c5e', hair: 1 },
    { name: '星紫秘袍', cape: '#6d3ea8', armor: '#3b336b', hair: 2 },
    { name: '鎏金圣卫', cape: '#d49a3a', armor: '#5c4632', hair: 3 },
  ];

  const STAT_META = [
    { key: 'str', label: '力量' },
    { key: 'agi', label: '敏捷' },
    { key: 'int', label: '智力' },
    { key: 'vit', label: '体质' },
    { key: 'spi', label: '精神' },
    { key: 'luk', label: '幸运' },
  ];

  function getCharCreateState(scene) {
    const b = flowBucket(scene);
    if (!b.charcreate) {
      b.charcreate = {
        jobIdx: 0,
        styleIdx: 0,
        focusedStatIdx: 0,
        randSeed: 1,
        stagePop: makeSpring(1, 32, 0.52),
        dicePop: makeSpring(1, 34, 0.48),
        statFlashIdx: -1,
        statFlashTimer: 0,
      };
    }
    return b.charcreate;
  }

  function syncJobToProfile(scene, jobIdx, keepStyle) {
    const prof = ensureProfile(scene);
    const job = JOBS[jobIdx % JOBS.length];
    prof.jobId = job.id;
    prof.name = job.name;
    if (!keepStyle) {
      prof.capeColor = job.capeColor;
      prof.armorTint = job.armorTint;
    }
    prof.equipped.mainhand = job.mainhand;
    prof.equipped.offhand = job.offhand;
    prof.stats = Object.assign({}, job.baseStats, { points: 4 });
  }

  function computeCharCreateLayout(scene) {
    const safe = getSafeRect(scene);
    const sz = getCanvasSize(scene);
    const portrait = scene.aspect === '9:16';

    if (scene.deadMode) {
      const box = { x: safe.x + 12, y: safe.y + 12, w: safe.w - 24, h: safe.h - 24 };
      return { safe, sz, portrait, dead: true, box };
    }

    const gap = 8;
    const hintH = 26;
    const actionHintBar = { x: safe.x, y: safe.y + safe.h - hintH, w: safe.w, h: hintH };

    if (portrait) {
      const classH = 70;
      const classPanel = { x: safe.x, y: safe.y, w: safe.w, h: classH };
      const availMid = actionHintBar.y - gap - (classPanel.y + classPanel.h + gap);
      const stageH = Math.round(availMid * 0.42);
      const stagePanel = { x: safe.x, y: classPanel.y + classPanel.h + gap, w: safe.w, h: stageH };
      const statsPanel = {
        x: safe.x,
        y: stagePanel.y + stagePanel.h + gap,
        w: safe.w,
        h: actionHintBar.y - gap - (stagePanel.y + stagePanel.h + gap),
      };
      return { safe, sz, portrait, dead: false, classPanel, stagePanel, statsPanel, actionHintBar };
    }

    // Landscape 3-column workbench
    const colH = actionHintBar.y - gap - safe.y;
    const availW = safe.w - gap * 2;
    const classW = Math.round(availW * 0.28);
    const stageW = Math.round(availW * 0.34);
    const statsW = availW - classW - stageW;

    const classPanel = { x: safe.x, y: safe.y, w: classW, h: colH };
    const stagePanel = { x: classPanel.x + classW + gap, y: safe.y, w: stageW, h: colH };
    const statsPanel = { x: stagePanel.x + stageW + gap, y: safe.y, w: statsW, h: colH };
    return { safe, sz, portrait, dead: false, classPanel, stagePanel, statsPanel, actionHintBar };
  }

  const charCreateScreen = {
    id: 'charcreate',
    title: '角色创建与构筑台',
    actions: [
      { id: 'nextJob', label: '切换职业', key: 'Tab' },
      { id: 'rotate', label: '转身预览', key: 'r' },
      { id: 'cycleStyle', label: '配色发型', key: 'c' },
      { id: 'slashPreview', label: '试挥武器', key: 'j' },
      { id: 'addStat', label: '属性加点', key: 'ArrowRight' },
      { id: 'randomize', label: '随机构筑', key: 'x' },
    ],
    init(scene) {
      getCharCreateState(scene);
      ensureProfile(scene);
    },
    onEnter(scene) {
      const st = getCharCreateState(scene);
      const prof = ensureProfile(scene);
      const idx = JOBS.findIndex((j) => j.id === prof.jobId);
      if (idx >= 0) st.jobIdx = idx;
      if (effectiveMotion(scene)) {
        st.stagePop.setImmediate(0.9);
        st.stagePop.target = 1;
      } else {
        st.stagePop.setImmediate(1);
      }
    },
    step(scene, dt) {
      const st = getCharCreateState(scene);
      const prof = ensureProfile(scene);
      const instant = !effectiveMotion(scene) || !(scene.config && scene.config.spring);
      st.stagePop.step(dt, instant);
      st.dicePop.step(dt, instant);
      if (st.statFlashTimer > 0) st.statFlashTimer = Math.max(0, st.statFlashTimer - dt);
      if (prof.poseTimer > 0) {
        prof.poseTimer = Math.max(0, prof.poseTimer - dt);
        if (prof.poseTimer <= 0) prof.pose = 'idle';
      }
    },
    triggerAction(scene, actionId) {
      const st = getCharCreateState(scene);
      const prof = ensureProfile(scene);
      if (actionId === 'nextJob') {
        st.jobIdx = (st.jobIdx + 1) % JOBS.length;
        syncJobToProfile(scene, st.jobIdx, false);
        if (effectiveMotion(scene)) { st.stagePop.setImmediate(0.92); st.stagePop.impulse(3.2); }
        playSfx(scene, 'tab');
      } else if (actionId === 'rotate') {
        prof.facing = prof.facing >= 0 ? -1 : 1;
        if (effectiveMotion(scene)) { st.stagePop.setImmediate(0.94); st.stagePop.impulse(2.6); }
        playSfx(scene, 'move');
      } else if (actionId === 'cycleStyle') {
        st.styleIdx = (st.styleIdx + 1) % STYLE_PRESETS.length;
        const p = STYLE_PRESETS[st.styleIdx];
        prof.capeColor = p.cape;
        prof.armorTint = p.armor;
        prof.hairStyle = p.hair;
        if (effectiveMotion(scene)) { st.stagePop.setImmediate(0.93); st.stagePop.impulse(2.8); }
        playSfx(scene, 'equip');
      } else if (actionId === 'slashPreview') {
        prof.pose = 'slash';
        prof.poseTimer = 0.45;
        if (effectiveMotion(scene)) { st.stagePop.setImmediate(1.06); st.stagePop.target = 1; }
        playSfx(scene, 'hit', 'light');
      } else if (actionId === 'addStat') {
        const key = STAT_META[st.focusedStatIdx].key;
        if (prof.stats.points > 0) {
          prof.stats[key] = (prof.stats[key] || 10) + 1;
          prof.stats.points -= 1;
        } else {
          // Reset allocated points so repeated testing stays interactive
          const base = JOBS[st.jobIdx].baseStats;
          prof.stats = Object.assign({}, base, { points: 4 });
          prof.stats[key] += 1;
          prof.stats.points -= 1;
        }
        st.statFlashIdx = st.focusedStatIdx;
        st.statFlashTimer = 0.45;
        st.focusedStatIdx = (st.focusedStatIdx + 1) % STAT_META.length;
        playSfx(scene, 'confirm');
      } else if (actionId === 'randomize') {
        st.randSeed = (st.randSeed * 1103515245 + 12345) >>> 0;
        st.jobIdx = (st.jobIdx + 1 + (st.randSeed % 2)) % JOBS.length;
        st.styleIdx = (st.randSeed >>> 4) % STYLE_PRESETS.length;
        syncJobToProfile(scene, st.jobIdx, true);
        const preset = STYLE_PRESETS[st.styleIdx];
        prof.capeColor = preset.cape;
        prof.armorTint = preset.armor;
        prof.hairStyle = preset.hair;
        prof.facing = ((st.randSeed >>> 8) & 1) ? 1 : -1;
        // Allocate 2 random points
        for (let k = 0; k < 2; k++) {
          const sk = STAT_META[((st.randSeed >>> (10 + k * 3)) % STAT_META.length)].key;
          prof.stats[sk] += 1;
          prof.stats.points = Math.max(0, prof.stats.points - 1);
        }
        if (effectiveMotion(scene)) {
          st.stagePop.setImmediate(0.88); st.stagePop.impulse(3.6);
          st.dicePop.setImmediate(1.22); st.dicePop.target = 1;
        }
        playSfx(scene, 'equip');
      }
    },
    getLayoutBoxes(scene) {
      const L = computeCharCreateLayout(scene);
      if (L.dead) {
        return [
          makeBox('charcreateDeadList', L.box.x, L.box.y, L.box.w, L.box.h, {
            role: 'stats', critical: true, focusable: true, zoneLabel: '无纸娃娃纯文本清单',
          }),
        ];
      }
      return [
        makeBox('classPanel', L.classPanel.x, L.classPanel.y, L.classPanel.w, L.classPanel.h, {
          role: 'classList', critical: true, focusable: true, zoneLabel: '起源职业选择',
          focusNeighbors: { up: null, down: L.portrait ? 'stagePanel' : null, left: null, right: L.portrait ? null : 'stagePanel' },
        }),
        makeBox('stagePanel', L.stagePanel.x, L.stagePanel.y, L.stagePanel.w, L.stagePanel.h, {
          role: 'stage', critical: true, focusable: true, zoneLabel: '实时纸娃娃转台',
          focusNeighbors: { up: L.portrait ? 'classPanel' : null, down: L.portrait ? 'statsPanel' : null, left: L.portrait ? null : 'classPanel', right: L.portrait ? null : 'statsPanel' },
        }),
        makeBox('statsPanel', L.statsPanel.x, L.statsPanel.y, L.statsPanel.w, L.statsPanel.h, {
          role: 'stats', critical: true, focusable: true, zoneLabel: '六维属性与圣物',
          focusNeighbors: { up: L.portrait ? 'stagePanel' : null, down: null, left: L.portrait ? null : 'stagePanel', right: null },
        }),
        makeBox('actionHintBar', L.actionHintBar.x, L.actionHintBar.y, L.actionHintBar.w, L.actionHintBar.h, {
          role: 'footer', critical: false, focusable: false, zoneLabel: '构筑操作提示栏',
          focusNeighbors: { up: null, down: null, left: null, right: null },
        }),
      ];
    },
    render(scene, ctx) {
      const th = getTheme(scene);
      const st = getCharCreateState(scene);
      const L = computeCharCreateLayout(scene);
      const prof = ensureProfile(scene);
      const job = JOBS[st.jobIdx % JOBS.length];

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      drawBackdrop(scene, ctx, 'sanctum');

      if (L.dead) {
        // OFF anti-pattern: flat unstyled text list, no live character preview
        const b = L.box;
        ctx.fillStyle = '#3b3f4a';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = '#626878';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
        ctx.fillStyle = '#a4aab8';
        ctx.font = `700 12px ${FONT_FAMILY}`;
        ctx.textAlign = 'left';
        ctx.fillText('创建角色 (无纸娃娃预览 · 原始数值表)', b.x + 10, b.y + 22);
        const lines = [
          `职业: ${job.name}`,
          `STR: ${prof.stats.str}   AGI: ${prof.stats.agi}   INT: ${prof.stats.int}`,
          `VIT: ${prof.stats.vit}   SPI: ${prof.stats.spi}   LUK: ${prof.stats.luk}`,
          `剩余点数: ${prof.stats.points}`,
          `披风颜色: ${prof.capeColor}`,
          `提示: 无实时外观反馈`,
        ];
        for (let i = 0; i < lines.length; i++) {
          ctx.fillStyle = '#9aa0ad';
          ctx.font = `500 11px ${FONT_FAMILY}`;
          drawTextFit(ctx, lines[i], b.x + 12, b.y + 46 + i * 22, b.w - 24, 'left');
        }
        ctx.restore();
        return;
      }

      // 1) Origin / Class Selection Panel
      const cp = L.classPanel;
      drawPanel(scene, ctx, cp.x, cp.y, cp.w, cp.h, 'panel');
      ctx.font = `900 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle = headingText(th);
      drawTextFit(ctx, '起源职业', cp.x + 10, cp.y + 20, cp.w - 20, 'left');

      if (L.portrait) {
        // 3 horizontal job cards
        const cardW = Math.floor((cp.w - 16 - 8) / 3);
        const cardH = cp.h - 30;
        for (let i = 0; i < JOBS.length; i++) {
          const j = JOBS[i];
          const cx = cp.x + 8 + i * (cardW + 4);
          const cy = cp.y + 24;
          const active = i === st.jobIdx;
          drawSlot(scene, ctx, cx, cy, cardW, cardH, {
            rarityColor: active ? th.gold : null, selected: active,
          });
          drawIcon(scene, ctx, j.icon, cx + Math.round((cardW - 14) / 2), cy + 4, 14);
          ctx.font = `800 9.5px ${FONT_FAMILY}`;
          ctx.fillStyle = active ? (th.isLight ? th.outline : th.gold) : th.text;
          drawTextFit(ctx, j.name, cx + cardW / 2, cy + cardH - 7, cardW - 6, 'center');
        }
      } else {
        // 3 vertical origin cards
        const cardGap = 6;
        const usableH = cp.h - 34;
        const cardH = Math.min(62, Math.floor((usableH - cardGap * 2) / 3));
        for (let i = 0; i < JOBS.length; i++) {
          const j = JOBS[i];
          const cx = cp.x + 8;
          const cy = cp.y + 27 + i * (cardH + cardGap);
          const cw = cp.w - 16;
          const active = i === st.jobIdx;
          drawSlot(scene, ctx, cx, cy, cw, cardH, {
            rarityColor: active ? th.gold : null, selected: active,
          });
          const iconSz = cardH >= 52 ? 22 : 18;
          drawIcon(scene, ctx, j.icon, cx + 8, cy + Math.round((cardH - iconSz) / 2), iconSz);
          const tx = cx + 14 + iconSz;
          const tw = cw - (tx - cx) - 8;
          ctx.font = `900 12px ${FONT_FAMILY}`;
          ctx.fillStyle = active ? (th.isLight ? th.outline : th.gold) : th.text;
          drawTextFit(ctx, j.name, tx, cy + Math.round(cardH * 0.44), tw, 'left');
          ctx.font = `700 9.5px ${FONT_FAMILY}`;
          ctx.fillStyle = th.muted;
          drawTextFit(ctx, j.tag, tx, cy + Math.round(cardH * 0.76), tw, 'left');
        }
      }

      // 2) Center Live Paperdoll Turntable Stage
      const sp = L.stagePanel;
      drawPanel(scene, ctx, sp.x, sp.y, sp.w, sp.h, 'panel');
      const scx = sp.x + Math.round(sp.w / 2);
      ctx.font = `900 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle = infoText(th);
      drawTextFit(ctx, `${prof.name} · 实时转台`, scx, sp.y + 20, sp.w - 16, 'center');

      // Turntable glowing pedestal ellipse
      const pedY = sp.y + Math.round(sp.h * (L.portrait ? 0.64 : 0.65));
      const pedRx = Math.min(54, Math.round(sp.w * 0.30));
      const pedRy = 11;
      ctx.save();
      ctx.fillStyle = th.slotBg;
      ctx.beginPath();
      ctx.ellipse(scx, pedY, pedRx, pedRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = prof.pose === 'slash' ? th.gold : th.jewel;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Live Layered Paperdoll (exact integer scale!)
      const dollScale = sp.h < 185 ? 3 : 4;
      const dollY = pedY - Math.round(dollScale * 7.5);
      const pop = clamp(st.stagePop.value, 0.8, 1.18);
      ctx.save();
      ctx.translate(scx, dollY);
      ctx.scale(pop, pop);
      drawPaperdoll(scene, ctx, 0, 0, dollScale, prof);
      ctx.restore();

      // Facing / Pose / Dye status pills at bottom of stagePanel
      const pillY = sp.y + sp.h - 26;
      const pillW = sp.w - 16;
      ctx.fillStyle = th.slotBg;
      ctx.fillRect(sp.x + 8, pillY, pillW, 18);
      // Dye color swatch
      ctx.fillStyle = prof.capeColor || '#b13e53';
      ctx.fillRect(sp.x + 12, pillY + 4, 10, 10);
      ctx.fillStyle = prof.armorTint || '#3b5dc9';
      ctx.fillRect(sp.x + 24, pillY + 4, 10, 10);
      ctx.font = `700 9.5px ${FONT_FAMILY}`;
      ctx.fillStyle = th.text;
      const poseLbl = prof.pose === 'slash' ? '挥剑中!' : '待机';
      const faceLbl = prof.facing >= 0 ? '面右' : '面左';
      drawTextFit(ctx, `${faceLbl} · ${poseLbl} · 发型#${(prof.hairStyle || 0) + 1}`, sp.x + 38, pillY + 12.5, pillW - 34, 'left');

      // 3) Right 6-Stat Stepper Bars + Starter Relic Pill + Dice Hint
      const stp = L.statsPanel;
      drawPanel(scene, ctx, stp.x, stp.y, stp.w, stp.h, 'panel');
      ctx.font = `900 11.5px ${FONT_FAMILY}`;
      ctx.fillStyle = headingText(th);
      drawTextFit(ctx, '六维加点', stp.x + 10, stp.y + 20, stp.w * 0.5, 'left');

      ctx.font = `800 10.5px ${FONT_FAMILY}`;
      ctx.fillStyle = prof.stats.points > 0 ? positiveText(th) : th.muted;
      drawTextFit(ctx, `剩余点数: ${prof.stats.points}`, stp.x + stp.w - 10, stp.y + 20, stp.w * 0.5, 'right');

      const relicH = 26;
      const diceH = 20;
      const statAvailH = Math.max(90, stp.h - 27 - relicH - diceH - 14);
      const statRowH = Math.min(22, Math.floor(statAvailH / 6));
      const statY0 = stp.y + 26;

      for (let i = 0; i < STAT_META.length; i++) {
        const sm = STAT_META[i];
        const val = prof.stats[sm.key] || 10;
        const ry = statY0 + i * statRowH;
        const isFocus = i === st.focusedStatIdx;
        const isFlash = i === st.statFlashIdx && st.statFlashTimer > 0;

        if (isFocus || isFlash) {
          ctx.fillStyle = isFlash ? (th.isLight ? 'rgba(31,110,58,0.16)' : 'rgba(126,242,157,0.22)') : th.slotHi;
          ctx.fillRect(stp.x + 8, ry, stp.w - 16, statRowH - 2);
        }

        ctx.font = `800 10.5px ${FONT_FAMILY}`;
        ctx.fillStyle = isFocus ? accentText(th) : th.text;
        drawTextFit(ctx, sm.label, stp.x + 12, ry + Math.round(statRowH * 0.68), 34, 'left');

        const barX = stp.x + 48;
        const valSpace = 34;
        const barW = Math.max(40, stp.w - 48 - valSpace - 10);
        const barH = Math.max(6, Math.min(9, statRowH - 9));
        const barY = ry + Math.round((statRowH - 2 - barH) / 2);
        const norm = clamp(val / 24, 0, 1);
        drawBar(scene, ctx, barX, barY, barW, barH, norm, 0, 0, isFlash ? th.heal : th.mp, th.mpHi);

        ctx.font = `900 10.5px ${FONT_FAMILY}`;
        ctx.fillStyle = isFlash ? positiveText(th) : accentText(th);
        drawTextFit(ctx, `${val}`, stp.x + stp.w - 12, ry + Math.round(statRowH * 0.68), valSpace, 'right');
      }

      // Starter Relic Pill
      const relicY = stp.y + stp.h - relicH - diceH - 10;
      ctx.fillStyle = th.slotBg;
      ctx.fillRect(stp.x + 8, relicY, stp.w - 16, relicH);
      ctx.fillStyle = th.borderMid;
      ctx.fillRect(stp.x + 8, relicY, 3, relicH);
      drawIcon(scene, ctx, 'relic', stp.x + 14, relicY + 5, 16);
      ctx.font = `700 9.5px ${FONT_FAMILY}`;
      ctx.fillStyle = th.text;
      drawTextFit(ctx, job.relic, stp.x + 34, relicY + 16.5, stp.w - 46, 'left');

      // Randomize Dice Hint
      const diceY = stp.y + stp.h - diceH - 6;
      const dsc = clamp(st.dicePop.value, 0.9, 1.2);
      ctx.save();
      const dcx = stp.x + stp.w / 2;
      const dcy = diceY + diceH / 2;
      ctx.translate(dcx, dcy);
      ctx.scale(dsc, dsc);
      ctx.translate(-dcx, -dcy);
      ctx.fillStyle = th.ribbonBg;
      ctx.fillRect(stp.x + 8, diceY, stp.w - 16, diceH);
      ctx.strokeStyle = th.borderMid;
      ctx.lineWidth = 1;
      ctx.strokeRect(stp.x + 8.5, diceY + 0.5, stp.w - 17, diceH - 1);
      ctx.font = `800 10px ${FONT_FAMILY}`;
      ctx.fillStyle = th.isLight ? '#fff7e0' : th.gold;
      drawTextFit(ctx, '🎲 [X] 随机生成构筑 · 同步纸娃娃与战斗', dcx, diceY + 13.5, stp.w - 24, 'center');
      ctx.restore();

      // 4) Bottom Action Hint Bar
      const ah = L.actionHintBar;
      drawPanel(scene, ctx, ah.x, ah.y, ah.w, ah.h, 'panel');
      ctx.font = `700 ${L.portrait ? 9 : 10.5}px ${FONT_FAMILY}`;
      ctx.fillStyle = th.muted;
      const hintTxt = L.portrait
        ? '[Tab]职业 [R]转身 [C]配色 [J]挥剑 [→]加点 [X]随机'
        : '[Tab] 切换职业   [R] 转身预览   [C] 披风/发型染色   [J] 试挥武器   [→] 加点   [X] 随机';
      drawTextFit(ctx, hintTxt, ah.x + ah.w / 2, ah.y + Math.round(ah.h / 2) + 3.5, ah.w - 16, 'center');

      ctx.restore();
    },
  };

  // ==================== 4. SCREEN: 'overworld' (探索主界面) ====================
  function getOverworldState(scene) {
    const b = flowBucket(scene);
    if (!b.overworld) {
      b.overworld = {
        autoFade: false,
        hudAlpha: makeSpring(1, 18, 0.85),
        glossaryOpen: false,
        glossarySpring: makeSpring(0, 28, 0.64),
        questMode: 0, // 0: 2 quests (default), 1: 3 quests, 2: collapsed pill
      };
    }
    return b.overworld;
  }

  function computeOverworldLayout(scene) {
    const safe = getSafeRect(scene);
    const sz = getCanvasSize(scene);
    const portrait = scene.aspect === '9:16';
    const st = getOverworldState(scene);

    if (scene.deadMode) {
      // OFF anti-pattern: >30% screen-blocking opaque HUD walls + 7 noisy quest lines
      const topLeft = { x: safe.x, y: safe.y, w: Math.min(204, Math.round(safe.w * 0.44)), h: portrait ? 96 : 86 };
      const questWall = {
        x: safe.x + safe.w - Math.min(200, Math.round(safe.w * 0.45)),
        y: safe.y,
        w: Math.min(200, Math.round(safe.w * 0.45)),
        h: portrait ? 196 : 168,
      };
      const bottomWall = { x: safe.x, y: safe.y + safe.h - (portrait ? 74 : 58), w: safe.w, h: portrait ? 74 : 58 };
      return { safe, sz, portrait, dead: true, topLeft, questWall, bottomWall };
    }

    // ON mode: 4-corner ultra-low-occlusion HUD (<=12% total screen occupancy!)
    if (portrait) {
      const vitalsCorner = { x: safe.x, y: safe.y, w: 128, h: 40 };
      const minimapCorner = { x: safe.x + safe.w - 98, y: safe.y, w: 98, h: 42 };
      const qW = st.questMode === 2 ? 98 : (st.questMode === 1 ? 120 : 118);
      const qH = st.questMode === 2 ? 26 : (st.questMode === 1 ? 58 : 46);
      const questTracker = { x: safe.x + safe.w - qW, y: minimapCorner.y + minimapCorner.h + 6, w: qW, h: qH };
      const hotbar = { x: safe.x + Math.round((safe.w - 144) / 2), y: safe.y + safe.h - 28, w: 144, h: 28 };

      const promptW = 80;
      const promptH = 20;
      const promptY = Math.max(questTracker.y + questTracker.h + 14, safe.y + Math.round(safe.h * 0.40));
      const contextPrompt = { x: safe.x + Math.round((safe.w - promptW) / 2), y: promptY, w: promptW, h: promptH };

      const glossH = 56;
      const dlgH = 60;
      const glossaryCard = { x: safe.x, y: hotbar.y - 8 - glossH, w: safe.w, h: glossH };
      const npcDialog = { x: safe.x, y: glossaryCard.y - 6 - dlgH, w: safe.w, h: dlgH };

      return { safe, sz, portrait, dead: false, vitalsCorner, minimapCorner, questTracker, hotbar, contextPrompt, npcDialog, glossaryCard };
    }

    // Landscape (16:9 & 21:9)
    const vitalsCorner = { x: safe.x, y: safe.y, w: 148, h: 44 };
    const minimapCorner = { x: safe.x + safe.w - 112, y: safe.y, w: 112, h: 46 };
    const qW = st.questMode === 2 ? 112 : (st.questMode === 1 ? 136 : 132);
    const qH = st.questMode === 2 ? 26 : (st.questMode === 1 ? 64 : 50);
    const questTracker = { x: safe.x + safe.w - qW, y: minimapCorner.y + minimapCorner.h + 6, w: qW, h: qH };
    const hotbar = { x: safe.x + Math.round((safe.w - 160) / 2), y: safe.y + safe.h - 34, w: 160, h: 34 };

    // Context prompt floats cleanly in open town square (strictly below vitalsCorner, left of questTracker)
    const leftClearW = questTracker.x - safe.x - 10;
    const promptW = 88;
    const promptH = 22;
    const promptX = safe.x + Math.round(leftClearW * 0.56) - Math.round(promptW / 2);
    const promptY = Math.max(vitalsCorner.y + vitalsCorner.h + 12, safe.y + Math.round(safe.h * 0.25));
    const contextPrompt = { x: promptX, y: promptY, w: promptW, h: promptH };

    // Non-overlapping NPC dialogue + nested Glossary tooltip card (when glossaryOpen is true)
    const cardGap = 8;
    const cardW = Math.min(204, Math.floor((leftClearW - 12 - cardGap) / 2));
    const cardH = 66;
    const cardY = hotbar.y - 8 - cardH;
    const npcDialog = { x: safe.x + 4, y: cardY, w: cardW, h: cardH };
    const glossaryCard = { x: npcDialog.x + cardW + cardGap, y: cardY, w: cardW, h: cardH };

    return { safe, sz, portrait, dead: false, vitalsCorner, minimapCorner, questTracker, hotbar, contextPrompt, npcDialog, glossaryCard };
  }

  function renderOverworldTownScene(scene, ctx, L, th) {
    const { sz, portrait } = L;
    const t = scene.realTime || 0;
    const motion = effectiveMotion(scene);
    const prof = ensureProfile(scene);

    // Pixel cobblestone path across town square
    const groundY = Math.round(sz.h * (portrait ? 0.58 : 0.64));
    ctx.fillStyle = th.isLight ? '#8a7a62' : '#263042';
    ctx.fillRect(0, groundY, sz.w, sz.h - groundY);
    ctx.fillStyle = th.isLight ? '#a6967c' : '#324159';
    ctx.fillRect(0, groundY, sz.w, 4);

    // Pixel ruins pillars & blacksmith forge awning
    const forgeX = Math.round(sz.w * (portrait ? 0.52 : 0.54));
    const forgeY = groundY - 46;
    ctx.fillStyle = '#3b2d26';
    ctx.fillRect(forgeX - 30, forgeY, 60, 46);
    ctx.fillStyle = '#73382e';
    ctx.fillRect(forgeX - 34, forgeY - 8, 68, 12);
    ctx.fillStyle = '#f3c969';
    ctx.fillRect(forgeX - 34, forgeY + 2, 68, 2);

    // Glowing forge hearth + floating pixel ember sparks
    const glow = motion ? (0.75 + 0.25 * Math.sin(t * 7.5)) : 0.9;
    ctx.fillStyle = `rgba(255,140,66,${glow.toFixed(2)})`;
    ctx.fillRect(forgeX - 10, forgeY + 22, 20, 14);
    ctx.fillStyle = '#fff0b8';
    ctx.fillRect(forgeX - 5, forgeY + 26, 10, 8);
    if (motion) {
      for (let i = 0; i < 4; i++) {
        const ey = forgeY + 18 - ((t * 22 + i * 9) % 24);
        const ex = forgeX - 6 + ((i * 5 + Math.round(Math.sin(t * 4 + i) * 3)) % 14);
        ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#ff7b54';
        ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2);
      }
    }

    // Blacksmith NPC + Treasure Chest
    drawIcon(scene, ctx, 'npc', forgeX - 24, groundY - 26, 24);
    drawIcon(scene, ctx, 'chest', forgeX + 34, groundY - 20, 20);

    // Player Knight (synced to scene.profile!) standing left of blacksmith
    const bob = motion ? Math.round(Math.sin(t * 3.4) * 1.2) : 0;
    const knightX = forgeX - 58;
    const knightY = groundY - 24 + bob;
    drawPaperdoll(scene, ctx, knightX, knightY, 3, Object.assign({}, prof, { facing: 1, pose: 'idle' }));
  }

  const overworldScreen = {
    id: 'overworld',
    title: '探索主界面',
    actions: [
      { id: 'toggleAutoFade', label: '非战斗渐隐', key: 'f' },
      { id: 'toggleGlossary', label: '交互与词条', key: 'e' },
      { id: 'cycleQuest', label: '任务栏折叠', key: 'q' },
    ],
    init(scene) {
      getOverworldState(scene);
    },
    onEnter(scene) {
      const st = getOverworldState(scene);
      st.hudAlpha.setImmediate(st.autoFade ? 0.55 : 1);
      st.glossarySpring.setImmediate(st.glossaryOpen ? 1 : 0);
    },
    step(scene, dt) {
      const st = getOverworldState(scene);
      const instant = !effectiveMotion(scene) || !(scene.config && scene.config.spring);
      st.hudAlpha.target = st.autoFade ? 0.55 : 1.0;
      st.hudAlpha.step(dt, instant);
      st.glossarySpring.target = st.glossaryOpen ? 1.0 : 0.0;
      st.glossarySpring.step(dt, instant);
    },
    triggerAction(scene, actionId) {
      const st = getOverworldState(scene);
      if (actionId === 'toggleAutoFade') {
        st.autoFade = !st.autoFade;
        playSfx(scene, 'move');
      } else if (actionId === 'toggleGlossary') {
        st.glossaryOpen = !st.glossaryOpen;
        playSfx(scene, 'confirm');
      } else if (actionId === 'cycleQuest') {
        st.questMode = (st.questMode + 1) % 3;
        playSfx(scene, 'tab');
      }
    },
    getLayoutBoxes(scene) {
      const L = computeOverworldLayout(scene);
      const st = getOverworldState(scene);
      if (L.dead) {
        return [
          makeBox('overworldDeadStats', L.topLeft.x, L.topLeft.y, L.topLeft.w, L.topLeft.h, {
            role: 'hud', critical: true, focusable: false, zoneLabel: '臃肿左上角遮挡板',
          }),
          makeBox('overworldDeadQuests', L.questWall.x, L.questWall.y, L.questWall.w, L.questWall.h, {
            role: 'quest', critical: false, focusable: false, zoneLabel: '7条噪音任务遮挡墙',
          }),
          makeBox('overworldDeadBottom', L.bottomWall.x, L.bottomWall.y, L.bottomWall.w, L.bottomWall.h, {
            role: 'hotbar', critical: true, focusable: true, zoneLabel: '巨型不透明底栏',
          }),
        ];
      }
      const boxes = [
        makeBox('vitalsCorner', L.vitalsCorner.x, L.vitalsCorner.y, L.vitalsCorner.w, L.vitalsCorner.h, {
          role: 'hud', critical: true, focusable: false, zoneLabel: '左上角精简血蓝与Buff',
        }),
        makeBox('minimapCorner', L.minimapCorner.x, L.minimapCorner.y, L.minimapCorner.w, L.minimapCorner.h, {
          role: 'minimap', critical: true, focusable: false, zoneLabel: '右上角小地图与昼夜',
        }),
        makeBox('questTracker', L.questTracker.x, L.questTracker.y, L.questTracker.w, L.questTracker.h, {
          role: 'quest', critical: false, focusable: true, zoneLabel: '右中可折叠任务追踪',
          focusNeighbors: { up: null, down: 'hotbar', left: 'contextPrompt', right: null },
        }),
        makeBox('hotbar', L.hotbar.x, L.hotbar.y, L.hotbar.w, L.hotbar.h, {
          role: 'hotbar', critical: true, focusable: true, zoneLabel: '底部4槽快捷栏',
          focusNeighbors: { up: st.glossaryOpen ? 'npcDialog' : 'contextPrompt', down: null, left: null, right: 'questTracker' },
        }),
        makeBox('contextPrompt', L.contextPrompt.x, L.contextPrompt.y, L.contextPrompt.w, L.contextPrompt.h, {
          role: 'prompt', critical: true, focusable: true, zoneLabel: '场景交互气泡 [E]',
          focusNeighbors: { up: null, down: st.glossaryOpen ? 'npcDialog' : 'hotbar', left: null, right: 'questTracker' },
        }),
      ];
      if (st.glossaryOpen) {
        boxes.push(makeBox('npcDialog', L.npcDialog.x, L.npcDialog.y, L.npcDialog.w, L.npcDialog.h, {
          role: 'modal', critical: true, focusable: true, zoneLabel: '铁匠铺对话与高亮词条',
          focusNeighbors: { up: 'contextPrompt', down: 'hotbar', left: null, right: null },
        }));
        boxes.push(makeBox('glossaryCard', L.glossaryCard.x, L.glossaryCard.y, L.glossaryCard.w, L.glossaryCard.h, {
          role: 'modal', critical: false, focusable: false, zoneLabel: '嵌套词条解释浮卡',
          focusNeighbors: { up: null, down: null, left: null, right: null },
        }));
      }
      return boxes;
    },
    render(scene, ctx) {
      const th = getTheme(scene);
      const st = getOverworldState(scene);
      const L = computeOverworldLayout(scene);
      const prof = ensureProfile(scene);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      drawBackdrop(scene, ctx, 'overworld');
      renderOverworldTownScene(scene, ctx, L, th);

      if (L.dead) {
        // OFF anti-pattern: >30% opaque cluttered HUD blocking world view
        const drawDeadWall = (box, title, lines) => {
          ctx.fillStyle = '#363a45';
          ctx.fillRect(box.x, box.y, box.w, box.h);
          ctx.strokeStyle = '#686e7d';
          ctx.lineWidth = 2;
          ctx.strokeRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2);
          ctx.fillStyle = '#c5cbd6';
          ctx.font = `800 11px ${FONT_FAMILY}`;
          ctx.textAlign = 'left';
          drawTextFit(ctx, title, box.x + 8, box.y + 17, box.w - 16, 'left');
          ctx.font = `500 10px ${FONT_FAMILY}`;
          ctx.fillStyle = '#9aa0ad';
          for (let i = 0; i < lines.length; i++) {
            drawTextFit(ctx, lines[i], box.x + 8, box.y + 34 + i * 18, box.w - 16, 'left');
          }
        };
        drawDeadWall(L.topLeft, '角色状态面板 (常驻遮挡)', [
          'HP: 96/100  MP: 82/100',
          'ATK: 48  DEF: 26  CRIT: 14%',
          '坐标: (142, 88) FPS: 60',
        ]);
        drawDeadWall(L.questWall, '全部任务列表 (7/7 噪音)', [
          '• [主线] 寻找钟楼铁匠',
          '• [支线] 采集 12/20 矿石',
          '• [日常] 巡逻北门卫兵',
          '• [悬赏] 讨伐 20 只史莱姆',
          '• [成就] 累计行走 5000 步',
          '• [公会] 每日签到领取奖励',
          '• [活动] 限时双倍经验倒计时',
        ]);
        drawDeadWall(L.bottomWall, '巨型快捷栏 + 聊天框 + 系统公告 (遮挡视野 >30%)', [
          '[1]斩 [2]盾 [3]药 [4]跳 [5]坐骑 [6]宠物 [7]商城 [8]排行',
          '[系统] 欢迎来到星陨城，今日在线礼包已发放...',
        ]);
        ctx.restore();
        return;
      }

      const hudAlpha = clamp(st.hudAlpha.value, 0.45, 1);

      // 1) Top-Left Compact Vitals + Buff Badge
      ctx.save();
      ctx.globalAlpha = hudAlpha;
      const vc = L.vitalsCorner;
      drawPanel(scene, ctx, vc.x, vc.y, vc.w, vc.h, 'panel');
      drawIcon(scene, ctx, 'heart', vc.x + 6, vc.y + 7, 14);
      const hpRatio = clamp((scene.hp || 96) / (scene.hpMax || 100), 0, 1);
      const mpRatio = clamp((scene.mp || 82) / 100, 0, 1);
      drawBar(scene, ctx, vc.x + 24, vc.y + 8, vc.w - 56, 7, hpRatio, 0, 0, th.hp, th.hpHi);
      drawBar(scene, ctx, vc.x + 24, vc.y + 18, vc.w - 56, 5, mpRatio, 0, 0, th.mp, th.mpHi);
      // Tiny Buff badge on right of vitals
      const buffX = vc.x + vc.w - 27;
      ctx.fillStyle = th.slotBg;
      ctx.fillRect(buffX, vc.y + 7, 20, 20);
      ctx.strokeStyle = th.gold;
      ctx.lineWidth = 1;
      ctx.strokeRect(buffX + 0.5, vc.y + 7.5, 19, 19);
      drawIcon(scene, ctx, 'gem', buffX + 2, vc.y + 9, 16);
      ctx.font = `700 8.5px ${FONT_FAMILY}`;
      ctx.fillStyle = th.muted;
      drawTextFit(ctx, `Lv.${prof.level} · 淬火+14%`, vc.x + 8, vc.y + vc.h - 7, vc.w - 16, 'left');

      // 2) Top-Right Compact Pixel Minimap / Compass + Day/Weather
      const mm = L.minimapCorner;
      drawPanel(scene, ctx, mm.x, mm.y, mm.w, mm.h, 'panel');
      const mapX = mm.x + 6;
      const mapY = mm.y + 6;
      const mapW = 36;
      const mapH = mm.h - 12;
      ctx.fillStyle = th.slotBg;
      ctx.fillRect(mapX, mapY, mapW, mapH);
      // Roads + dots on minimap
      ctx.fillStyle = '#334663';
      ctx.fillRect(mapX + 4, mapY + Math.floor(mapH / 2) - 2, mapW - 8, 4);
      ctx.fillRect(mapX + Math.floor(mapW / 2) - 2, mapY + 3, 4, mapH - 6);
      ctx.fillStyle = th.heal; // Player dot
      ctx.fillRect(mapX + 14, mapY + Math.floor(mapH / 2) - 2, 4, 4);
      ctx.fillStyle = th.gold; // NPC dot
      ctx.fillRect(mapX + 24, mapY + Math.floor(mapH / 2) - 2, 3, 3);
      ctx.fillStyle = th.jewel; // Chest dot
      ctx.fillRect(mapX + 28, mapY + 6, 3, 3);

      const mInfoX = mapX + mapW + 6;
      const mInfoW = mm.w - mapW - 16;
      ctx.font = `900 9.5px ${FONT_FAMILY}`;
      ctx.fillStyle = accentText(th);
      drawTextFit(ctx, 'N · 星陨镇', mInfoX, mm.y + 17, mInfoW, 'left');
      ctx.font = `700 9px ${FONT_FAMILY}`;
      ctx.fillStyle = th.muted;
      drawTextFit(ctx, st.autoFade ? '渐隐 55%' : '晴 · 白昼', mInfoX, mm.y + 32, mInfoW, 'left');

      // 3) Right-Mid Collapsible <=3 Quest Tracker
      const qt = L.questTracker;
      drawPanel(scene, ctx, qt.x, qt.y, qt.w, qt.h, 'panel');
      ctx.font = `800 9.5px ${FONT_FAMILY}`;
      ctx.fillStyle = headingText(th);
      const qTitle = st.questMode === 2 ? '▸ 任务 [Q展开]' : `▾ 追踪 (${st.questMode === 1 ? 3 : 2}/3)`;
      drawTextFit(ctx, qTitle, qt.x + 8, qt.y + 16, qt.w - 14, 'left');
      if (st.questMode !== 2) {
        const quests = [
          '◆ 拜访铁匠铺 (1/1)',
          '◇ 收集星陨矿 (2/3)',
          '◇ 探索钟楼回廊',
        ];
        const count = st.questMode === 1 ? 3 : 2;
        const lineStep = L.portrait ? 12 : 13;
        const lineY0 = qt.y + (L.portrait ? 28 : 30);
        ctx.font = `700 9px ${FONT_FAMILY}`;
        for (let i = 0; i < count; i++) {
          ctx.fillStyle = i === 0 ? accentText(th) : th.text;
          drawTextFit(ctx, quests[i], qt.x + 8, lineY0 + i * lineStep, qt.w - 14, 'left');
        }
      }

      // 4) Bottom Slim 4-Slot Hotbar
      const hb = L.hotbar;
      drawPanel(scene, ctx, hb.x, hb.y, hb.w, hb.h, 'panel');
      const hotIcons = ['sword', 'potion', 'shield', 'scroll'];
      const slotSz = hb.h - 8;
      const gap = Math.floor((hb.w - 12 - 4 * slotSz) / 3);
      for (let i = 0; i < 4; i++) {
        const sx = hb.x + 6 + i * (slotSz + Math.max(4, gap));
        const sy = hb.y + 4;
        drawSlot(scene, ctx, sx, sy, slotSz, slotSz, { selected: i === 0, rarityColor: i === 0 ? th.gold : null });
        drawIcon(scene, ctx, hotIcons[i], sx + Math.round((slotSz - 14) / 2), sy + Math.round((slotSz - 14) / 2), 14);
        ctx.font = `800 8px ${FONT_FAMILY}`;
        ctx.fillStyle = th.muted;
        ctx.textAlign = 'left';
        ctx.fillText(String(i + 1), sx + 2, sy + 9);
      }
      ctx.restore();

      // 5) Floating Contextual Prompt `[E] 铁匠铺` (always crisp 100% alpha)
      const cp = L.contextPrompt;
      const bobY = effectiveMotion(scene) ? Math.round(Math.sin((scene.realTime || 0) * 4.0) * 1.5) : 0;
      ctx.save();
      ctx.translate(0, bobY);
      ctx.fillStyle = th.isLight ? 'rgba(43,30,22,0.92)' : 'rgba(14,19,38,0.94)';
      ctx.fillRect(cp.x, cp.y, cp.w, cp.h);
      ctx.strokeStyle = th.gold;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cp.x + 0.75, cp.y + 0.75, cp.w - 1.5, cp.h - 1.5);
      // Key cap badge `[E]`
      ctx.fillStyle = th.gold;
      ctx.fillRect(cp.x + 4, cp.y + 4, 16, cp.h - 8);
      ctx.font = `900 10px ${FONT_FAMILY}`;
      ctx.fillStyle = '#090b14';
      ctx.textAlign = 'center';
      ctx.fillText('E', cp.x + 12, cp.y + 14.5);
      ctx.font = `800 10.5px ${FONT_FAMILY}`;
      ctx.fillStyle = '#fff9e6';
      drawTextFit(ctx, '铁匠铺', cp.x + 25, cp.y + 14.5, cp.w - 30, 'left');
      ctx.restore();

      // 6) Optional Non-Overlapping NPC Dialogue + Nested Highlighted Keyword Glossary Card
      const gp = clamp(st.glossarySpring.value, 0, 1.15);
      if (st.glossaryOpen && gp > 0.05) {
        ctx.save();
        ctx.globalAlpha = clamp(gp * 1.2, 0, 1);

        const nd = L.npcDialog;
        drawPanel(scene, ctx, nd.x, nd.y, nd.w, nd.h, 'panel');
        drawIcon(scene, ctx, 'npc', nd.x + 8, nd.y + 8, 22);
        ctx.font = `900 11px ${FONT_FAMILY}`;
        ctx.fillStyle = accentText(th);
        drawTextFit(ctx, '矮人铁匠 · 巴尔', nd.x + 34, nd.y + 20, nd.w - 42, 'left');
        ctx.font = `700 10px ${FONT_FAMILY}`;
        ctx.fillStyle = th.text;
        drawTextFit(ctx, '“带星陨矿来，我能为剑附魔', nd.x + 10, nd.y + 40, nd.w - 20, 'left');
        // Highlighted keyword link
        ctx.fillStyle = infoText(th);
        drawTextFit(ctx, '【星陨淬火】提升暴击！”', nd.x + 10, nd.y + 55, nd.w - 20, 'left');

        const gc = L.glossaryCard;
        drawPanel(scene, ctx, gc.x, gc.y, gc.w, gc.h, 'panel');
        ctx.fillStyle = infoText(th);
        ctx.fillRect(gc.x + 4, gc.y + 6, 3, gc.h - 12);
        ctx.font = `900 10.5px ${FONT_FAMILY}`;
        ctx.fillStyle = infoText(th);
        drawTextFit(ctx, '【星陨淬火】· 嵌套词条', gc.x + 12, gc.y + 19, gc.w - 20, 'left');
        ctx.font = `800 10.5px ${FONT_FAMILY}`;
        ctx.fillStyle = positiveText(th);
        drawTextFit(ctx, '暴击率 +14% · 重击附带星火', gc.x + 12, gc.y + 37, gc.w - 20, 'left');
        ctx.font = `700 9.5px ${FONT_FAMILY}`;
        ctx.fillStyle = th.muted;
        drawTextFit(ctx, '按 [E] 收起 · 零遮挡主视野', gc.x + 12, gc.y + 53, gc.w - 20, 'left');

        ctx.restore();
      }

      ctx.restore();
    },
  };

  // ==================== 注册全部 4 个流转界面 ====================
  global.PixelUILib.registerScreen('title', titleScreen);
  global.PixelUILib.registerScreen('options', optionsScreen);
  global.PixelUILib.registerScreen('charcreate', charCreateScreen);
  global.PixelUILib.registerScreen('overworld', overworldScreen);
})(typeof window !== 'undefined' ? window : globalThis);
