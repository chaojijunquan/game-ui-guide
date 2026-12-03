/*
 * screens_systems.js —— Systems Screens Plugin for game-ui-guide v2.0
 * Registers:
 *   - 'paperdoll'  : Screen 5 (背包 + 8 装备槽 + 实时分层像素纸娃娃 + 属性差值对比卡)
 *   - 'settlement' : Screen 7 (四拍节奏结算 + 升级爆闪 + 战利品错峰翻牌 + 两段式一键跳过)
 */
(function (global) {
  'use strict';

  global.PixelUILib = global.PixelUILib || {};
  global.PixelUILib._screenDefs = global.PixelUILib._screenDefs || {};
  global.PixelUILib.registerScreen = global.PixelUILib.registerScreen || function (id, def) {
    global.PixelUILib._screenDefs[id] = def;
  };

  const FONT_STACK = '"Noto Sans SC", "Microsoft YaHei", sans-serif';

  // ==================== 通用数学与弹簧后备 ====================
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { const u = 1 - clamp(t, 0, 1); return 1 - u * u * u; }
  function easeInOutQuad(t) {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }

  class FallbackSpring1D {
    constructor(value = 0, omega = 22, zeta = 0.62) {
      this.value = value;
      this.target = value;
      this.velocity = 0;
      this.omega = omega;
      this.zeta = zeta;
    }
    setImmediate(v) { this.value = v; this.target = v; this.velocity = 0; }
    impulse(dv) { this.velocity += dv; }
    step(dt, instant) {
      if (instant || dt <= 0) { this.setImmediate(this.target); return this.value; }
      const h = Math.min(dt, 0.05);
      const steps = 2;
      const sh = h / steps;
      for (let i = 0; i < steps; i++) {
        const a = this.omega * this.omega * (this.target - this.value) - 2 * this.zeta * this.omega * this.velocity;
        this.velocity += a * sh;
        this.value += this.velocity * sh;
      }
      if (Math.abs(this.target - this.value) < 1e-4 && Math.abs(this.velocity) < 1e-3) {
        this.value = this.target;
        this.velocity = 0;
      }
      return this.value;
    }
  }

  function makeSpring(value, omega, zeta) {
    const Ctor = global.PixelUILib.Spring1D || global.PixelUILib.Spring || FallbackSpring1D;
    return new Ctor(value, omega, zeta);
  }

  function getMotionActive(scene) {
    if (scene.deadMode) return false;
    if (typeof scene._effectiveMotion === 'function') return !!scene._effectiveMotion();
    return !(scene.config && scene.config.reduceMotion);
  }

  function getThemeSafe(scene) {
    if (typeof scene.getTheme === 'function') return scene.getTheme();
    return {
      id: 'astral', outline: '#090b14', borderHi: '#fff0b8', borderMid: '#f3c969', borderLo: '#8c6229',
      jewel: '#66f0ff', panelBg: '#161b30', panelTile: '#1b223b', slotBg: '#101425', slotHi: '#273154',
      text: '#f5f7ff', muted: '#9fb4d6', hp: '#ff5d78', hpHi: '#ff9eb0', ghost: '#ffd166',
      heal: '#7ef29d', mp: '#56d8f5', mpHi: '#b8f5ff', gold: '#ffd670', cursor: '#ffe27a',
      ribbonBg: '#251c42', ribbonEdge: '#f3c969', isLight: false,
    };
  }

  function getSafeRectSafe(scene) {
    if (typeof scene.getSafeRect === 'function') return scene.getSafeRect();
    const sz = typeof scene.getCanvasSize === 'function' ? scene.getCanvasSize() : { w: 672, h: 378 };
    const pct = scene.deadMode ? 0 : ((scene.config && scene.config.safeMarginPct) || 0);
    const sx = Math.round(sz.w * (pct / 100));
    const sy = Math.round(sz.h * (pct / 100));
    const isPortrait916 = scene.aspect === '9:16';
    const top = (!scene.deadMode && isPortrait916) ? Math.max(sy, 26) : sy;
    const bottom = (!scene.deadMode && isPortrait916) ? Math.max(sy, 18) : sy;
    return { x: sx, y: top, w: sz.w - sx * 2, h: sz.h - top - bottom, sm: Math.min(sx, sy), sx, sy, top, bottom };
  }

  function snapPx(scene, v) {
    if (scene && scene.config && scene.config.pixelSnap) return Math.round(v / 2) * 2;
    return Math.round(v);
  }

  function playSfxSafe(scene, kind, tier) {
    if (typeof scene.playSfx === 'function') scene.playSfx(kind, tier);
  }

  function drawBackdropSafe(scene, ctx, mode) {
    if (typeof scene.drawWorldBackdrop === 'function') {
      scene.drawWorldBackdrop(ctx, mode);
      return;
    }
    const sz = typeof scene.getCanvasSize === 'function' ? scene.getCanvasSize() : { w: 672, h: 378 };
    const th = getThemeSafe(scene);
    ctx.fillStyle = th.isLight ? '#d7ccb4' : '#0f1324';
    ctx.fillRect(0, 0, sz.w, sz.h);
  }

  function drawPanelSafe(scene, ctx, x, y, w, h, variant, scale) {
    if (typeof scene.drawPanel === 'function') {
      scene.drawPanel(ctx, x, y, w, h, variant || 'normal', scale || 1);
      return;
    }
    const th = getThemeSafe(scene);
    const ix = Math.round(x), iy = Math.round(y), iw = Math.round(w), ih = Math.round(h);
    ctx.fillStyle = scene.deadMode ? '#3c404d' : th.panelBg;
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = scene.deadMode ? '#686e7d' : th.borderMid;
    ctx.lineWidth = 2;
    ctx.strokeRect(ix + 1, iy + 1, iw - 2, ih - 2);
  }

  function drawSlotSafe(scene, ctx, x, y, w, h, opts) {
    if (typeof scene.drawSlot === 'function') {
      scene.drawSlot(ctx, x, y, w, h, opts || {});
      return;
    }
    const th = getThemeSafe(scene);
    const ix = Math.round(x), iy = Math.round(y), iw = Math.round(w), ih = Math.round(h);
    ctx.fillStyle = scene.deadMode ? '#303440' : th.slotBg;
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = (opts && opts.targetHighlight) ? '#ffd670' : (scene.deadMode ? '#606675' : th.borderLo);
    ctx.lineWidth = (opts && opts.targetHighlight) ? 2 : 1;
    ctx.strokeRect(ix + 1, iy + 1, iw - 2, ih - 2);
    if (!scene.deadMode && opts && opts.rarityColor) {
      ctx.fillStyle = opts.rarityColor;
      ctx.fillRect(ix + 5, iy + ih - 4, iw - 10, 2);
    }
  }

  function drawIconSafe(scene, ctx, iconId, x, y, size) {
    if (typeof scene.drawIcon === 'function') {
      scene.drawIcon(ctx, iconId, Math.round(x), Math.round(y), Math.round(size));
      return;
    }
    const th = getThemeSafe(scene);
    ctx.fillStyle = th.borderMid;
    ctx.fillRect(Math.round(x + 2), Math.round(y + 2), Math.round(size - 4), Math.round(size - 4));
  }

  function drawPaperdollSafe(scene, ctx, cx, cy, scaleInt, overrideProfile) {
    if (typeof scene.drawPaperdoll === 'function') {
      scene.drawPaperdoll(ctx, Math.round(cx), Math.round(cy), scaleInt, overrideProfile || null);
      return;
    }
    const p = overrideProfile || scene.profile || {};
    const s = Math.max(2, Math.round(scaleInt || 3));
    const px = Math.round(cx), py = Math.round(cy);
    ctx.fillStyle = p.capeColor || '#b13e53';
    ctx.fillRect(px - 6 * s, py - 4 * s, 12 * s, 14 * s);
    ctx.fillStyle = p.armorTint || '#3b5dc9';
    ctx.fillRect(px - 4 * s, py - 5 * s, 8 * s, 10 * s);
    ctx.fillStyle = '#f4d2b0';
    ctx.fillRect(px - 3 * s, py - 10 * s, 6 * s, 5 * s);
  }

  function drawBarSafe(scene, ctx, x, y, w, h, ratio, ghostRatio, healRatio, fillHex, hiHex) {
    if (typeof scene.drawBar === 'function') {
      scene.drawBar(ctx, Math.round(x), Math.round(y), Math.round(w), Math.round(h), ratio, ghostRatio, healRatio, fillHex, hiHex);
      return;
    }
    const th = getThemeSafe(scene);
    const ix = Math.round(x), iy = Math.round(y), iw = Math.round(w), ih = Math.round(h);
    ctx.fillStyle = th.outline;
    ctx.fillRect(ix - 1, iy - 1, iw + 2, ih + 2);
    ctx.fillStyle = th.slotBg;
    ctx.fillRect(ix, iy, iw, ih);
    const r = clamp(ratio || 0, 0, 1);
    const fw = Math.round(iw * r);
    ctx.fillStyle = fillHex || th.mp;
    ctx.fillRect(ix, iy, fw, ih);
    if (!scene.deadMode && fw > 2 && hiHex) {
      ctx.fillStyle = hiHex;
      ctx.fillRect(ix, iy + 1, fw, Math.max(1, Math.floor(ih * 0.25)));
    }
  }

  function drawGlideCursorSafe(scene, ctx, rect) {
    if (!rect) return;
    if (typeof scene.drawGlideCursor === 'function') {
      scene.drawGlideCursor(ctx, rect);
      return;
    }
    const th = getThemeSafe(scene);
    const x = Math.round(rect.x), y = Math.round(rect.y), w = Math.round(rect.w), h = Math.round(rect.h);
    if (scene.deadMode) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      return;
    }
    const leg = Math.min(9, Math.floor(Math.min(w, h) * 0.3));
    const drawCorner = (x0, y0, dx, dy) => {
      ctx.fillStyle = th.outline;
      ctx.fillRect(x0 - 1, y0 - 1, dx * leg + (dx > 0 ? 2 : -2), 4);
      ctx.fillRect(x0 - 1, y0 - 1, 4, dy * leg + (dy > 0 ? 2 : -2));
      ctx.fillStyle = th.cursor;
      ctx.fillRect(x0, y0, dx * leg, 2);
      ctx.fillRect(x0, y0, 2, dy * leg);
    };
    drawCorner(x, y, 1, 1);
    drawCorner(x + w - 2, y, -1, 1);
    drawCorner(x, y + h - 2, 1, -1);
    drawCorner(x + w - 2, y + h - 2, -1, -1);
  }

  function clipText(ctx, text, maxW) {
    const str = String(text || '');
    if (maxW <= 8) return '';
    if (ctx.measureText(str).width <= maxW) return str;
    let out = str;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxW) {
      out = out.slice(0, -1);
    }
    return out + '…';
  }

  function formatInt(n) {
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function themeAccents(th) {
    return {
      up: th.isLight ? '#146631' : '#7ef29d',
      down: th.isLight ? '#b32033' : '#ff7a8a',
      gold: th.isLight ? '#8a4b04' : (th.gold || '#ffd670'),
      cyan: th.isLight ? '#0f5c78' : (th.jewel || '#66f0ff'),
      chipBg: th.isLight ? 'rgba(62,40,24,0.10)' : 'rgba(8,12,24,0.68)',
      divider: th.isLight ? 'rgba(62,40,24,0.28)' : 'rgba(255,255,255,0.18)',
      ctaBg: th.isLight ? (th.borderLo || '#4f321c') : (th.ribbonBg || '#251c42'),
      ctaText: th.isLight ? '#fffaf0' : '#fff6d6',
      activeTabBg: th.isLight ? (th.borderLo || '#4f321c') : (th.slotHi || '#273154'),
      activeTabText: th.isLight ? '#fffaf0' : (th.gold || '#ffd670'),
    };
  }

  function rarityTextColor(rarity, rColor, th) {
    if (!th.isLight) return rColor || th.gold || '#ffd166';
    if (rarity === '传说') return '#8a4b04';
    if (rarity === '史诗') return '#5e2ca5';
    if (rarity === '稀有') return '#0f5c78';
    return '#24558f';
  }

  // ==================== 装备词库（8 初始装备 + 12 行囊装备，覆盖全 8 槽） ====================
  const EQUIP_SLOTS = [
    { id: 'helm', label: '头盔', side: 'L', row: 0, fallbackIcon: 'helm' },
    { id: 'armor', label: '胸甲', side: 'L', row: 1, fallbackIcon: 'armor' },
    { id: 'cape', label: '披风', side: 'L', row: 2, fallbackIcon: 'cape' },
    { id: 'gloves', label: '护手', side: 'L', row: 3, fallbackIcon: 'gloves' },
    { id: 'mainhand', label: '主手', side: 'R', row: 0, fallbackIcon: 'sword' },
    { id: 'offhand', label: '副手', side: 'R', row: 1, fallbackIcon: 'shield' },
    { id: 'ring', label: '饰品', side: 'R', row: 2, fallbackIcon: 'ring' },
    { id: 'boots', label: '战靴', side: 'R', row: 3, fallbackIcon: 'boots' },
  ];

  const SLOT_LABELS = {};
  for (let i = 0; i < EQUIP_SLOTS.length; i++) SLOT_LABELS[EQUIP_SLOTS[i].id] = EQUIP_SLOTS[i].label;

  const FILTERS = ['全部', '兵刃', '甲胄', '圣物'];

  const GEAR_DB = {
    // 8 starter equipped items matching scene.profile.equipped
    helm_iron: {
      id: 'helm_iron', name: '铁卫战盔', slot: 'helm', cat: '甲胄', icon: 'helm',
      rarity: '精良', rColor: '#98c1ff', shape: '●',
      atk: 2, def: 12, crit: 2, spd: 0, wt: 4, setName: '铁卫套', tintHex: '#7d8fa8', gridW: 2, gridH: 2, stack: 1, floaty: false,
    },
    armor_astral: {
      id: 'armor_astral', name: '星辉轻甲', slot: 'armor', cat: '甲胄', icon: 'armor',
      rarity: '稀有', rColor: '#6be3ff', shape: '◆',
      atk: 4, def: 22, crit: 4, spd: 2, wt: 8, setName: '星辉套', tintHex: '#3b5dc9', gridW: 2, gridH: 3, stack: 1, floaty: false,
    },
    cape_crimson: {
      id: 'cape_crimson', name: '绯红披风', slot: 'cape', cat: '甲胄', icon: 'cape',
      rarity: '稀有', rColor: '#ff758f', shape: '◆',
      atk: 3, def: 6, crit: 5, spd: 4, wt: 2, setName: '星辉套', tintHex: '#b13e53', gridW: 1, gridH: 2, stack: 1, floaty: false,
    },
    sword: {
      id: 'sword', name: '精钢长剑', slot: 'mainhand', cat: '兵刃', icon: 'sword',
      rarity: '精良', rColor: '#98c1ff', shape: '●',
      atk: 24, def: 2, crit: 6, spd: 2, wt: 5, setName: '', tintHex: '#94b0c2', gridW: 1, gridH: 3, stack: 1, floaty: false,
    },
    shield: {
      id: 'shield', name: '鹰纹圆盾', slot: 'offhand', cat: '兵刃', icon: 'shield',
      rarity: '精良', rColor: '#98c1ff', shape: '●',
      atk: 2, def: 16, crit: 0, spd: -1, wt: 6, setName: '铁卫套', tintHex: '#566c86', gridW: 2, gridH: 2, stack: 1, floaty: false,
    },
    gloves_leather: {
      id: 'gloves_leather', name: '游侠皮手', slot: 'gloves', cat: '甲胄', icon: 'gloves',
      rarity: '精良', rColor: '#98c1ff', shape: '●',
      atk: 4, def: 5, crit: 4, spd: 3, wt: 2, setName: '', tintHex: '#8a5c3a', gridW: 1, gridH: 1, stack: 1, floaty: false,
    },
    ring: {
      id: 'ring', name: '晨露指环', slot: 'ring', cat: '圣物', icon: 'ring',
      rarity: '精良', rColor: '#98c1ff', shape: '●',
      atk: 3, def: 2, crit: 5, spd: 2, wt: 1, setName: '', tintHex: '#72efdd', gridW: 1, gridH: 1, stack: 1, floaty: false,
    },
    boots_wind: {
      id: 'boots_wind', name: '疾风战靴', slot: 'boots', cat: '甲胄', icon: 'boots',
      rarity: '稀有', rColor: '#6be3ff', shape: '◆',
      atk: 2, def: 8, crit: 2, spd: 8, wt: 3, setName: '风行套', tintHex: '#38b764', gridW: 2, gridH: 1, stack: 1, floaty: false,
    },

    // 12 rich bag items covering all 8 slots
    sword_meteor: {
      id: 'sword_meteor', name: '星陨古剑', slot: 'mainhand', cat: '兵刃', icon: 'sword',
      rarity: '传说', rColor: '#ffd166', shape: '★',
      atk: 40, def: 2, crit: 20, spd: 4, wt: 8, setName: '星辉套', tintHex: '#ffd166', gridW: 1, gridH: 3, stack: 1, floaty: true,
    },
    cape_abyss: {
      id: 'cape_abyss', name: '暗夜星披', slot: 'cape', cat: '甲胄', icon: 'cape',
      rarity: '史诗', rColor: '#b794ff', shape: '✦',
      atk: 7, def: 10, crit: 11, spd: 7, wt: 3, setName: '星辉套', tintHex: '#5d275d', gridW: 1, gridH: 2, stack: 1, floaty: true,
    },
    armor_gold: {
      id: 'armor_gold', name: '圣金板甲', slot: 'armor', cat: '甲胄', icon: 'armor',
      rarity: '传说', rColor: '#ffd166', shape: '★',
      atk: 8, def: 36, crit: 6, spd: -2, wt: 13, setName: '圣金套', tintHex: '#c88c32', gridW: 2, gridH: 3, stack: 1, floaty: true,
    },
    helm_star: {
      id: 'helm_star', name: '星冠兜鍪', slot: 'helm', cat: '甲胄', icon: 'helm',
      rarity: '史诗', rColor: '#b794ff', shape: '✦',
      atk: 6, def: 18, crit: 8, spd: 2, wt: 5, setName: '星辉套', tintHex: '#41a6f6', gridW: 2, gridH: 2, stack: 1, floaty: false,
    },
    shield_dragon: {
      id: 'shield_dragon', name: '龙鳞圣盾', slot: 'offhand', cat: '兵刃', icon: 'shield',
      rarity: '史诗', rColor: '#6be3ff', shape: '◈',
      atk: 5, def: 28, crit: 3, spd: -2, wt: 8, setName: '圣金套', tintHex: '#257179', gridW: 2, gridH: 2, stack: 1, floaty: false,
    },
    grimoire_astral: {
      id: 'grimoire_astral', name: '星辉秘典', slot: 'offhand', cat: '圣物', icon: 'grimoire',
      rarity: '史诗', rColor: '#b794ff', shape: '✦',
      atk: 14, def: 8, crit: 12, spd: 5, wt: 3, setName: '星辉套', tintHex: '#7b5cd6', gridW: 2, gridH: 2, stack: 1, floaty: true,
    },
    bow_zephyr: {
      id: 'bow_zephyr', name: '逐风长弓', slot: 'mainhand', cat: '兵刃', icon: 'bow',
      rarity: '稀有', rColor: '#72efdd', shape: '◆',
      atk: 31, def: 0, crit: 16, spd: 9, wt: 4, setName: '风行套', tintHex: '#38b764', gridW: 1, gridH: 3, stack: 1, floaty: false,
    },
    staff_lunar: {
      id: 'staff_lunar', name: '朔月法杖', slot: 'mainhand', cat: '兵刃', icon: 'staff',
      rarity: '史诗', rColor: '#b794ff', shape: '✦',
      atk: 36, def: 3, crit: 15, spd: 3, wt: 5, setName: '星辉套', tintHex: '#66f0ff', gridW: 1, gridH: 3, stack: 1, floaty: false,
    },
    gloves_flame: {
      id: 'gloves_flame', name: '炽焰护手', slot: 'gloves', cat: '甲胄', icon: 'gloves',
      rarity: '稀有', rColor: '#ff758f', shape: '◆',
      atk: 11, def: 9, crit: 9, spd: 4, wt: 3, setName: '炎阳套', tintHex: '#ef7d57', gridW: 1, gridH: 1, stack: 1, floaty: false,
    },
    ring_thunder: {
      id: 'ring_thunder', name: '雷鸣指环', slot: 'ring', cat: '圣物', icon: 'ring',
      rarity: '传说', rColor: '#ffd166', shape: '★',
      atk: 9, def: 4, crit: 14, spd: 8, wt: 1, setName: '风行套', tintHex: '#ffe078', gridW: 1, gridH: 1, stack: 2, floaty: true,
    },
    boots_shadow: {
      id: 'boots_shadow', name: '影步长靴', slot: 'boots', cat: '甲胄', icon: 'boots',
      rarity: '史诗', rColor: '#b794ff', shape: '✦',
      atk: 5, def: 11, crit: 7, spd: 14, wt: 2, setName: '风行套', tintHex: '#2b334f', gridW: 2, gridH: 1, stack: 1, floaty: false,
    },
    relic_moon: {
      id: 'relic_moon', name: '月华圣印', slot: 'ring', cat: '圣物', icon: 'relic',
      rarity: '史诗', rColor: '#a7f070', shape: '◈',
      atk: 12, def: 6, crit: 11, spd: 5, wt: 2, setName: '星辉套', tintHex: '#a7f070', gridW: 1, gridH: 1, stack: 3, floaty: false,
    },
  };

  const INITIAL_BAG_IDS = [
    'sword_meteor', 'cape_abyss', 'armor_gold', 'helm_star',
    'shield_dragon', 'grimoire_astral', 'bow_zephyr', 'staff_lunar',
    'gloves_flame', 'ring_thunder', 'boots_shadow', 'relic_moon',
  ];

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
    if (!scene.profile.equipped) {
      scene.profile.equipped = {
        helm: 'helm_iron', armor: 'armor_astral', cape: 'cape_crimson',
        mainhand: 'sword', offhand: 'shield', gloves: 'gloves_leather', ring: 'ring', boots: 'boots_wind',
      };
    }
    return scene.profile;
  }

  function getGear(id) {
    return GEAR_DB[id] || GEAR_DB.sword;
  }

  function computeEquippedTotals(profile) {
    const eq = profile.equipped || {};
    const totals = { atk: 12, def: 10, crit: 5, spd: 10, wt: 0, sets: {} };
    for (let i = 0; i < EQUIP_SLOTS.length; i++) {
      const sid = EQUIP_SLOTS[i].id;
      const item = GEAR_DB[eq[sid]];
      if (!item) continue;
      totals.atk += item.atk;
      totals.def += item.def;
      totals.crit += item.crit;
      totals.spd += item.spd;
      totals.wt += item.wt;
      if (item.setName) {
        totals.sets[item.setName] = (totals.sets[item.setName] || 0) + 1;
      }
    }
    // Determine dominant set
    let bestSet = '星辉套';
    let bestCount = totals.sets['星辉套'] || 0;
    const keys = Object.keys(totals.sets);
    for (let i = 0; i < keys.length; i++) {
      if (totals.sets[keys[i]] > bestCount) {
        bestSet = keys[i];
        bestCount = totals.sets[keys[i]];
      }
    }
    totals.bestSet = bestSet;
    totals.bestSetCount = bestCount;
    totals.power = Math.round(totals.atk * 3.4 + totals.def * 2.3 + totals.crit * 2.8 + totals.spd * 1.9 + bestCount * 16);
    return totals;
  }

  // ==================== SCREEN 5: 'paperdoll' ====================
  function ensurePaperdollState(scene) {
    if (!scene._paperdollState) {
      const slotSprings = [];
      for (let i = 0; i < 12; i++) slotSprings.push(makeSpring(1, 24, 0.58));
      scene._paperdollState = {
        bagIds: INITIAL_BAG_IDS.slice(),
        filterIdx: 0,
        selectedIdx: 0,
        spatialMode: false,
        cascadeElapsed: 1.0,
        slotSprings,
        dollPop: makeSpring(1, 28, 0.52),
        deltaPop: makeSpring(1, 26, 0.62),
        equipFlashSlot: null,
        equipFlashTimer: 0,
        toastText: '',
        toastTimer: 0,
        cursorInit: false,
        cx: makeSpring(0, 28, 0.64),
        cy: makeSpring(0, 28, 0.64),
        cw: makeSpring(40, 28, 0.64),
        ch: makeSpring(40, 28, 0.64),
      };
    }
    return scene._paperdollState;
  }

  function getFilteredBag(st) {
    const filterName = FILTERS[st.filterIdx] || '全部';
    const out = [];
    for (let i = 0; i < st.bagIds.length; i++) {
      const g = getGear(st.bagIds[i]);
      if (filterName === '全部' || g.cat === filterName) {
        out.push({ bagIndex: i, item: g });
      }
    }
    return out;
  }

  function triggerPaperdollCascade(st, scene) {
    const animated = getMotionActive(scene) && !(scene.config && scene.config.cascade === false);
    st.cascadeElapsed = animated ? 0 : 1.0;
    for (let i = 0; i < st.slotSprings.length; i++) {
      if (animated) {
        st.slotSprings[i].setImmediate(0);
        st.slotSprings[i].target = 0;
      } else {
        st.slotSprings[i].setImmediate(1);
      }
    }
  }

  function computePaperdollLayout(scene) {
    const safe = getSafeRectSafe(scene);
    const portrait = scene.aspect === '9:16' || safe.h > safe.w;
    const pad = Math.max(4, Math.min(8, Math.round(Math.min(safe.w, safe.h) * 0.014)));
    const ix = safe.x + pad;
    const iy = safe.y + pad;
    const iw = safe.w - pad * 2;
    const ih = safe.h - pad * 2;

    if (scene.deadMode) {
      const gap = 6;
      if (portrait) {
        const hTop = Math.round((ih - gap) * 0.62);
        const hBot = ih - gap - hTop;
        return {
          safe, portrait, dead: true,
          bagPanel: { id: 'bagPanel', x: ix, y: iy, w: iw, h: hTop },
          deltaPanel: { id: 'deltaPanel', x: ix, y: iy + hTop + gap, w: iw, h: hBot },
          paperdollPanel: null,
          bagSlots: [],
          equipSlotRects: {},
          filterRects: [],
        };
      }
      const wLeft = Math.round((iw - gap) * 0.58);
      const wRight = iw - gap - wLeft;
      return {
        safe, portrait, dead: true,
        bagPanel: { id: 'bagPanel', x: ix, y: iy, w: wLeft, h: ih },
        deltaPanel: { id: 'deltaPanel', x: ix + wLeft + gap, y: iy, w: wRight, h: ih },
        paperdollPanel: null,
        bagSlots: [],
        equipSlotRects: {},
        filterRects: [],
      };
    }

    let paperdollPanel, bagPanel, deltaPanel;
    if (portrait) {
      const gap = 6;
      const hTop = Math.round((ih - gap * 2) * 0.34);
      const hMid = Math.round((ih - gap * 2) * 0.35);
      const hBot = ih - gap * 2 - hTop - hMid;
      paperdollPanel = { id: 'paperdollPanel', x: ix, y: iy, w: iw, h: hTop };
      bagPanel = { id: 'bagPanel', x: ix, y: iy + hTop + gap, w: iw, h: hMid };
      deltaPanel = { id: 'deltaPanel', x: ix, y: iy + hTop + gap + hMid + gap, w: iw, h: hBot };
    } else {
      const gap = 8;
      const wLeft = Math.round((iw - gap * 2) * 0.34);
      const wMid = Math.round((iw - gap * 2) * 0.36);
      const wRight = iw - gap * 2 - wLeft - wMid;
      paperdollPanel = { id: 'paperdollPanel', x: ix, y: iy, w: wLeft, h: ih };
      bagPanel = { id: 'bagPanel', x: ix + wLeft + gap, y: iy, w: wMid, h: ih };
      deltaPanel = { id: 'deltaPanel', x: ix + wLeft + gap + wMid + gap, y: iy, w: wRight, h: ih };
    }

    // 8 equipment slots framing central paperdoll
    const equipSlotRects = {};
    const eqHeaderH = portrait ? 24 : 30;
    const eqFooterH = portrait ? 25 : 31;
    const eqAvailH = Math.max(76, paperdollPanel.h - eqHeaderH - eqFooterH);
    const eqGap = portrait ? 3 : 5;
    const eqSz = clamp(Math.floor((eqAvailH - eqGap * 3) / 4), 22, portrait ? 30 : 38);
    const eqTotalH = eqSz * 4 + eqGap * 3;
    const eqStartY = paperdollPanel.y + eqHeaderH + Math.floor((eqAvailH - eqTotalH) / 2);
    const eqPadX = portrait ? 10 : 10;

    for (let i = 0; i < EQUIP_SLOTS.length; i++) {
      const sl = EQUIP_SLOTS[i];
      const sx = sl.side === 'L'
        ? paperdollPanel.x + eqPadX
        : paperdollPanel.x + paperdollPanel.w - eqPadX - eqSz;
      const sy = eqStartY + sl.row * (eqSz + eqGap);
      equipSlotRects[sl.id] = { x: sx, y: sy, w: eqSz, h: eqSz, slot: sl };
    }

    // Bag filter tabs & 4x3 item slot grid
    const cols = 4;
    const rows = 3;
    const tabY = bagPanel.y + (portrait ? 24 : 30);
    const tabH = portrait ? 16 : 20;
    const tabGap = 4;
    const tabAreaW = bagPanel.w - 20;
    const tabW = Math.floor((tabAreaW - tabGap * (FILTERS.length - 1)) / FILTERS.length);
    const filterRects = [];
    for (let i = 0; i < FILTERS.length; i++) {
      filterRects.push({
        label: FILTERS[i],
        x: bagPanel.x + 10 + i * (tabW + tabGap),
        y: tabY,
        w: tabW,
        h: tabH,
      });
    }

    const gridTop = tabY + tabH + (portrait ? 5 : 8);
    const gridBotPad = portrait ? 19 : 26;
    const gridAvailW = bagPanel.w - 22;
    const gridAvailH = Math.max(60, bagPanel.y + bagPanel.h - gridBotPad - gridTop);
    const cellGap = portrait ? 5 : 6;
    const cellSz = clamp(
      Math.min(
        Math.floor((gridAvailW - cellGap * (cols - 1)) / cols),
        Math.floor((gridAvailH - cellGap * (rows - 1)) / rows)
      ),
      24,
      50
    );
    const gridW = cols * cellSz + (cols - 1) * cellGap;
    const gridH = rows * cellSz + (rows - 1) * cellGap;
    const gx0 = bagPanel.x + Math.floor((bagPanel.w - gridW) / 2);
    const gy0 = gridTop + Math.floor((gridAvailH - gridH) / 2);

    const bagSlots = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        bagSlots.push({
          idx: r * cols + c,
          r, c,
          x: gx0 + c * (cellSz + cellGap),
          y: gy0 + r * (cellSz + cellGap),
          w: cellSz,
          h: cellSz,
        });
      }
    }

    return {
      safe, portrait, dead: false,
      paperdollPanel, bagPanel, deltaPanel,
      equipSlotRects, filterRects, bagSlots,
    };
  }

  const paperdollScreen = {
    id: 'paperdoll',
    title: '行囊装备 · 纸娃娃与属性差值',
    actions: [
      { id: 'prevItem', label: '上一格', key: 'ArrowLeft' },
      { id: 'nextItem', label: '下一格', key: 'ArrowRight' },
      { id: 'equip', label: '穿戴替换', key: 'Enter' },
      { id: 'filter', label: '筛选分类', key: 'Tab' },
      { id: 'sort', label: '整理/拼格', key: 'r' },
    ],

    init(scene) {
      ensureProfile(scene);
      ensurePaperdollState(scene);
    },

    onEnter(scene) {
      ensureProfile(scene);
      const st = ensurePaperdollState(scene);
      st.cursorInit = false;
      triggerPaperdollCascade(st, scene);
      st.dollPop.setImmediate(0.92);
      st.dollPop.target = 1.0;
    },

    step(scene, dt) {
      const st = ensurePaperdollState(scene);
      const profile = ensureProfile(scene);
      const animated = getMotionActive(scene);
      const instant = !animated || (scene.config && scene.config.spring === false);
      const layout = computePaperdollLayout(scene);

      if (profile.poseTimer > 0) {
        profile.poseTimer = Math.max(0, profile.poseTimer - dt);
        if (profile.poseTimer === 0) profile.pose = 'idle';
      }
      if (st.equipFlashTimer > 0) {
        st.equipFlashTimer = Math.max(0, st.equipFlashTimer - dt);
        if (st.equipFlashTimer === 0) st.equipFlashSlot = null;
      }
      if (st.toastTimer > 0) st.toastTimer = Math.max(0, st.toastTimer - dt);

      // 22ms diagonal cascade
      st.cascadeElapsed += dt;
      const staggerMs = (scene.config && scene.config.staggerMs !== undefined) ? scene.config.staggerMs : 22;
      const useCascade = animated && !(scene.config && scene.config.cascade === false);
      for (let i = 0; i < st.slotSprings.length; i++) {
        const r = Math.floor(i / 4);
        const c = i % 4;
        const delaySec = useCascade ? Math.min((r + c) * staggerMs, 180) / 1000 : 0;
        if (st.cascadeElapsed >= delaySec) st.slotSprings[i].target = 1;
        st.slotSprings[i].step(dt, instant);
      }

      st.dollPop.step(dt, instant);
      st.deltaPop.step(dt, instant);

      // Update glide cursor toward selected bag slot
      const filtered = getFilteredBag(st);
      if (filtered.length > 0) {
        st.selectedIdx = clamp(st.selectedIdx, 0, filtered.length - 1);
      } else {
        st.selectedIdx = 0;
      }
      if (!layout.dead && layout.bagSlots.length > 0) {
        const targetRect = layout.bagSlots[Math.min(st.selectedIdx, layout.bagSlots.length - 1)];
        const snapCursor = !st.cursorInit || !animated || (scene.config && scene.config.glideCursor === false);
        if (snapCursor) {
          st.cx.setImmediate(targetRect.x);
          st.cy.setImmediate(targetRect.y);
          st.cw.setImmediate(targetRect.w);
          st.ch.setImmediate(targetRect.h);
          st.cursorInit = true;
        } else {
          st.cx.target = targetRect.x;
          st.cy.target = targetRect.y;
          st.cw.target = targetRect.w;
          st.ch.target = targetRect.h;
          st.cx.step(dt, false);
          st.cy.step(dt, false);
          st.cw.step(dt, false);
          st.ch.step(dt, false);
        }
      }
    },

    triggerAction(scene, actionId) {
      const st = ensurePaperdollState(scene);
      const profile = ensureProfile(scene);
      const filtered = getFilteredBag(st);

      if (actionId === 'nextItem' && filtered.length > 0) {
        st.selectedIdx = (st.selectedIdx + 1) % filtered.length;
        st.deltaPop.setImmediate(0.95);
        st.deltaPop.target = 1.0;
        playSfxSafe(scene, 'move');
        return true;
      }
      if (actionId === 'prevItem' && filtered.length > 0) {
        st.selectedIdx = (st.selectedIdx - 1 + filtered.length) % filtered.length;
        st.deltaPop.setImmediate(0.95);
        st.deltaPop.target = 1.0;
        playSfxSafe(scene, 'move');
        return true;
      }
      if (actionId === 'filter') {
        st.filterIdx = (st.filterIdx + 1) % FILTERS.length;
        st.selectedIdx = 0;
        st.cursorInit = false;
        triggerPaperdollCascade(st, scene);
        playSfxSafe(scene, 'tab');
        return true;
      }
      if (actionId === 'sort') {
        st.spatialMode = !st.spatialMode;
        // Sort bag by rarity priority then atk desc
        const rRank = { '传说': 4, '史诗': 3, '稀有': 2, '精良': 1 };
        st.bagIds.sort((a, b) => {
          const ga = getGear(a), gb = getGear(b);
          const dr = (rRank[gb.rarity] || 0) - (rRank[ga.rarity] || 0);
          return dr !== 0 ? dr : gb.atk - ga.atk;
        });
        st.selectedIdx = 0;
        triggerPaperdollCascade(st, scene);
        st.toastText = st.spatialMode ? '已整理 · 空间拼格视图' : '已按品质整理行囊';
        st.toastTimer = 1.5;
        playSfxSafe(scene, 'tab');
        return true;
      }
      if (actionId === 'equip' && filtered.length > 0) {
        const entry = filtered[clamp(st.selectedIdx, 0, filtered.length - 1)];
        const newItem = entry.item;
        const slotId = newItem.slot;
        const oldId = profile.equipped[slotId];

        // Swap bag slot with equipped slot
        profile.equipped[slotId] = newItem.id;
        if (oldId && GEAR_DB[oldId]) {
          st.bagIds[entry.bagIndex] = oldId;
        }
        // Sync visible appearance directly to shared profile (syncs to Combat!)
        if (slotId === 'cape' && newItem.tintHex) {
          profile.capeColor = newItem.tintHex;
        } else if (slotId === 'armor' && newItem.tintHex) {
          profile.armorTint = newItem.tintHex;
        } else if (slotId === 'mainhand') {
          profile.pose = 'slash';
          profile.poseTimer = 0.44;
        }
        st.dollPop.setImmediate(1.14);
        st.dollPop.target = 1.0;
        st.deltaPop.setImmediate(0.92);
        st.deltaPop.target = 1.0;
        st.equipFlashSlot = slotId;
        st.equipFlashTimer = 0.45;
        st.toastText = `已装备 ${newItem.name}`;
        st.toastTimer = 1.4;
        playSfxSafe(scene, 'equip');
        return true;
      }
      return false;
    },

    getLayoutBoxes(scene) {
      const layout = computePaperdollLayout(scene);
      if (layout.dead) {
        const b = layout.bagPanel, d = layout.deltaPanel;
        const dirA = layout.portrait ? { down: 'deltaPanel' } : { right: 'deltaPanel' };
        const dirB = layout.portrait ? { up: 'bagPanel' } : { left: 'bagPanel' };
        return [
          {
            id: 'bagPanel', x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h),
            role: 'inventory', critical: true, focusable: true, focusNeighbors: dirA, zoneLabel: '原始物品列表',
          },
          {
            id: 'deltaPanel', x: Math.round(d.x), y: Math.round(d.y), w: Math.round(d.w), h: Math.round(d.h),
            role: 'tooltip', critical: false, focusable: true, focusNeighbors: dirB, zoneLabel: '无对比说明框',
          },
        ];
      }
      const p = layout.paperdollPanel, b = layout.bagPanel, d = layout.deltaPanel;
      return [
        {
          id: 'paperdollPanel', x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.w), h: Math.round(p.h),
          role: 'paperdoll', critical: true, focusable: true,
          focusNeighbors: layout.portrait ? { down: 'bagPanel' } : { right: 'bagPanel' },
          zoneLabel: '角色纸娃娃 · 8 装备槽',
        },
        {
          id: 'bagPanel', x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h),
          role: 'inventory', critical: true, focusable: true,
          focusNeighbors: layout.portrait
            ? { up: 'paperdollPanel', down: 'deltaPanel' }
            : { left: 'paperdollPanel', right: 'deltaPanel' },
          zoneLabel: '行囊网格 · 筛选与错峰',
        },
        {
          id: 'deltaPanel', x: Math.round(d.x), y: Math.round(d.y), w: Math.round(d.w), h: Math.round(d.h),
          role: 'tooltip', critical: true, focusable: true,
          focusNeighbors: layout.portrait ? { up: 'bagPanel' } : { left: 'bagPanel' },
          zoneLabel: '属性差值对比卡',
        },
      ];
    },

    render(scene, ctx) {
      const th = getThemeSafe(scene);
      const acc = themeAccents(th);
      const st = ensurePaperdollState(scene);
      const profile = ensureProfile(scene);
      const layout = computePaperdollLayout(scene);
      const animated = getMotionActive(scene);
      const filtered = getFilteredBag(st);
      const selectedEntry = filtered[clamp(st.selectedIdx, 0, Math.max(0, filtered.length - 1))] || null;
      const selectedItem = selectedEntry ? selectedEntry.item : null;

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      drawBackdropSafe(scene, ctx, 'sanctum');

      // Subtle translucent scrim for clean UI legibility over sanctum backdrop
      const sz = typeof scene.getCanvasSize === 'function' ? scene.getCanvasSize() : { w: 672, h: 378 };
      ctx.fillStyle = th.isLight ? 'rgba(240,232,214,0.34)' : 'rgba(8,11,22,0.46)';
      ctx.fillRect(0, 0, sz.w, sz.h);

      // ==================== OFF MODE (Anti-Pattern: flat list, no paperdoll, no delta) ====================
      if (layout.dead) {
        const bp = layout.bagPanel;
        const dp = layout.deltaPanel;
        drawPanelSafe(scene, ctx, bp.x, bp.y, bp.w, bp.h, 'normal');
        drawPanelSafe(scene, ctx, dp.x, dp.y, dp.w, dp.h, 'normal');

        ctx.textAlign = 'left';
        ctx.font = `700 12px ${FONT_STACK}`;
        ctx.fillStyle = '#aeb4c2';
        ctx.fillText('背包列表（无纸娃娃 · 无槽位高亮）', bp.x + 10, bp.y + 20);

        const rowH = Math.max(16, Math.floor((bp.h - 32) / Math.min(10, st.bagIds.length)));
        const maxRows = Math.min(st.bagIds.length, Math.floor((bp.h - 30) / rowH));
        for (let i = 0; i < maxRows; i++) {
          const item = getGear(st.bagIds[i]);
          const ry = bp.y + 26 + i * rowH;
          const isSel = selectedEntry && selectedEntry.bagIndex === i;
          if (isSel) {
            ctx.fillStyle = '#535869';
            ctx.fillRect(bp.x + 6, ry, bp.w - 12, rowH - 2);
          }
          ctx.font = `500 11px ${FONT_STACK}`;
          ctx.fillStyle = isSel ? '#ffffff' : '#9ca2b0';
          ctx.fillText(
            clipText(ctx, `${i + 1}. ${item.name} [${SLOT_LABELS[item.slot]}] 攻${item.atk} 防${item.def}`, bp.w - 20),
            bp.x + 10,
            ry + Math.min(13, rowH - 4)
          );
        }

        ctx.font = `700 12px ${FONT_STACK}`;
        ctx.fillStyle = '#aeb4c2';
        ctx.fillText('物品信息（无属性差值）', dp.x + 10, dp.y + 20);
        if (selectedItem) {
          ctx.font = `500 11px ${FONT_STACK}`;
          ctx.fillStyle = '#9aa0ad';
          const lines = [
            `名称: ${selectedItem.name}`,
            `部位: ${SLOT_LABELS[selectedItem.slot]}`,
            `攻击: ${selectedItem.atk}   防御: ${selectedItem.def}`,
            `暴击: ${selectedItem.crit}%   敏捷: ${selectedItem.spd}`,
            `负重: ${selectedItem.wt}`,
            '（未对比已穿戴装备）',
            '[Enter] 直接替换',
          ];
          for (let i = 0; i < lines.length; i++) {
            const ly = dp.y + 42 + i * 18;
            if (ly < dp.y + dp.h - 6) ctx.fillText(clipText(ctx, lines[i], dp.w - 20), dp.x + 10, ly);
          }
        }
        ctx.restore();
        return;
      }

      // ==================== ON MODE ====================
      const totals = computeEquippedTotals(profile);
      const { paperdollPanel: pp, bagPanel: bp, deltaPanel: dp, portrait } = layout;

      // 1) Left / Top Panel: Live Paperdoll + 8 Equipment Slots
      drawPanelSafe(scene, ctx, pp.x, pp.y, pp.w, pp.h, 'normal');

      // Header
      ctx.textAlign = 'left';
      ctx.font = `900 ${portrait ? 11 : 12.5}px ${FONT_STACK}`;
      ctx.fillStyle = th.text;
      ctx.fillText(clipText(ctx, `${profile.name || '星辉骑士'} Lv.${profile.level || 12}`, pp.w * 0.54), pp.x + 12, pp.y + (portrait ? 19 : 22));

      ctx.textAlign = 'right';
      ctx.font = `900 ${portrait ? 10.5 : 11.5}px ${FONT_STACK}`;
      ctx.fillStyle = acc.gold;
      ctx.fillText(`战力 ${totals.power}`, pp.x + pp.w - 12, pp.y + (portrait ? 19 : 22));

      // Central Paperdoll Pedestal & Live Layered Character
      const dollCx = pp.x + pp.w / 2;
      const dollCy = pp.y + Math.round(pp.h * (portrait ? 0.52 : 0.50));
      const dollScale = portrait ? 3 : (pp.h >= 300 ? 4 : 3);

      // Subtle glowing pedestal under feet
      ctx.save();
      ctx.fillStyle = th.isLight ? 'rgba(138,92,58,0.16)' : 'rgba(102,240,255,0.11)';
      ctx.beginPath();
      ctx.ellipse(dollCx, dollCy + dollScale * 10, dollScale * 9.5, dollScale * 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = th.isLight ? 'rgba(138,92,58,0.34)' : 'rgba(243,201,105,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const pop = clamp(st.dollPop.value, 0.85, 1.2);
      const bobY = animated ? Math.sin((scene.realTime || 0) * 2.6) * 1.5 : 0;
      ctx.translate(snapPx(scene, dollCx), snapPx(scene, dollCy + bobY));
      ctx.scale(pop, pop);
      drawPaperdollSafe(scene, ctx, 0, 0, dollScale, profile);
      ctx.restore();

      // 8 Equipment Slots (4 Left, 4 Right)
      const matchingSlotId = selectedItem ? selectedItem.slot : null;
      const pulse = animated ? 0.5 + 0.5 * Math.sin((scene.realTime || 0) * 7.5) : 0.85;

      for (let i = 0; i < EQUIP_SLOTS.length; i++) {
        const sl = EQUIP_SLOTS[i];
        const rect = layout.equipSlotRects[sl.id];
        const eqItem = GEAR_DB[profile.equipped[sl.id]];
        const isMatch = matchingSlotId === sl.id;
        const isJustEquipped = st.equipFlashSlot === sl.id && st.equipFlashTimer > 0;

        drawSlotSafe(scene, ctx, rect.x, rect.y, rect.w, rect.h, {
          rarityColor: eqItem ? eqItem.rColor : null,
          selected: isJustEquipped,
          targetHighlight: isMatch,
          scale: 1,
        });

        // Pulsing gold/amber target highlight border when bag item matches this slot
        if (isMatch) {
          ctx.save();
          ctx.strokeStyle = th.isLight
            ? `rgba(168,88,10,${(0.65 + pulse * 0.35).toFixed(3)})`
            : `rgba(255,214,112,${(0.55 + pulse * 0.45).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(rect.x - 1, rect.y - 1, rect.w + 2, rect.h + 2);
          ctx.restore();
        }
        if (isJustEquipped) {
          ctx.save();
          ctx.fillStyle = `rgba(255,248,200,${(st.equipFlashTimer * 0.8).toFixed(3)})`;
          ctx.fillRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
          ctx.restore();
        }

        const iconSz = Math.max(16, Math.min(26, rect.w - 8));
        const ix = rect.x + Math.floor((rect.w - iconSz) / 2);
        const iy = rect.y + Math.floor((rect.h - iconSz) / 2) - 1;
        drawIconSafe(scene, ctx, eqItem ? eqItem.icon : sl.fallbackIcon, ix, iy, iconSz);

        // Micro slot tag
        ctx.font = `700 8.5px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = isMatch ? acc.gold : th.muted;
        ctx.fillText(sl.label.slice(0, 1), rect.x + rect.w - 6, rect.y + 9);
      }

      // Bottom Set Bonus & Total Summary pill inside paperdollPanel
      const setBarH = portrait ? 16 : 20;
      const setBarY = pp.y + pp.h - setBarH - 9;
      ctx.fillStyle = acc.chipBg;
      ctx.fillRect(pp.x + 10, setBarY, pp.w - 20, setBarH);
      ctx.strokeStyle = acc.divider;
      ctx.lineWidth = 1;
      ctx.strokeRect(pp.x + 10.5, setBarY + 0.5, pp.w - 21, setBarH - 1);

      ctx.font = `800 ${portrait ? 9.5 : 10.5}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = totals.bestSetCount >= 2 ? acc.gold : th.muted;
      const setBonusText = st.toastTimer > 0
        ? st.toastText
        : `${totals.bestSet} ${totals.bestSetCount}/4 · 攻${totals.atk} 防${totals.def} 暴${totals.crit}%`;
      ctx.fillText(clipText(ctx, setBonusText, pp.w - 26), pp.x + pp.w / 2, setBarY + (portrait ? 11.5 : 14));

      // 2) Center / Middle Panel: Filter Tabs + 4x3 Staggered Bag Grid
      drawPanelSafe(scene, ctx, bp.x, bp.y, bp.w, bp.h, 'normal');

      ctx.textAlign = 'left';
      ctx.font = `900 ${portrait ? 11 : 12.5}px ${FONT_STACK}`;
      ctx.fillStyle = th.text;
      ctx.fillText(`战利品行囊 · ${filtered.length}/16`, bp.x + 12, bp.y + (portrait ? 19 : 22));

      ctx.textAlign = 'right';
      ctx.font = `800 ${portrait ? 9.5 : 10}px ${FONT_STACK}`;
      ctx.fillStyle = st.spatialMode ? acc.cyan : th.muted;
      ctx.fillText(st.spatialMode ? '⊞ 空间拼格' : `负重 ${totals.wt}/45`, bp.x + bp.w - 12, bp.y + (portrait ? 19 : 22));

      // Filter tabs
      for (let i = 0; i < layout.filterRects.length; i++) {
        const fr = layout.filterRects[i];
        const active = i === st.filterIdx;
        ctx.fillStyle = active ? acc.activeTabBg : acc.chipBg;
        ctx.fillRect(fr.x, fr.y, fr.w, fr.h);
        ctx.strokeStyle = active ? th.borderHi : acc.divider;
        ctx.lineWidth = active ? 1.5 : 1;
        ctx.strokeRect(fr.x + 0.5, fr.y + 0.5, fr.w - 1, fr.h - 1);

        ctx.font = `800 ${portrait ? 9.5 : 10.5}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = active ? acc.activeTabText : th.muted;
        ctx.fillText(fr.label, fr.x + fr.w / 2, fr.y + (portrait ? 12 : 14));
      }

      // Bag Item Slots with 22ms Diagonal Cascade + Shimmer + Stack + Spatial Grid Badge
      const showShimmer = animated && !(scene.config && scene.config.shimmerFloat === false);
      for (let i = 0; i < layout.bagSlots.length; i++) {
        const sl = layout.bagSlots[i];
        const entry = filtered[i] || null;
        const sp = clamp(st.slotSprings[i] ? st.slotSprings[i].value : 1, 0, 1.15);
        if (sp <= 0.02) continue;

        ctx.save();
        const scx = sl.x + sl.w / 2;
        const scy = sl.y + sl.h / 2;
        ctx.translate(snapPx(scene, scx), snapPx(scene, scy + (1 - sp) * 8));
        ctx.scale(0.76 + 0.24 * sp, 0.76 + 0.24 * sp);
        ctx.globalAlpha = clamp(sp * 1.35, 0, 1);
        ctx.translate(-scx, -scy);

        const isSel = entry && i === st.selectedIdx;
        drawSlotSafe(scene, ctx, sl.x, sl.y, sl.w, sl.h, {
          rarityColor: entry ? entry.item.rColor : null,
          selected: !!isSel,
          targetHighlight: false,
          scale: 1,
        });

        if (entry) {
          const item = entry.item;
          const floatY = (showShimmer && item.floaty)
            ? Math.sin((scene.realTime || 0) * 3.0 + i * 1.1) * 1.5
            : 0;
          const iconSz = Math.max(18, Math.min(30, sl.w - 12));
          const io = Math.floor((sl.w - iconSz) / 2);
          drawIconSafe(scene, ctx, item.icon, sl.x + io, sl.y + io - 1 + floatY, iconSz);

          // Rare shimmer sweep
          if (showShimmer && item.floaty) {
            const cyc = ((scene.realTime || 0) * 0.55 + i * 0.31) % 1.0;
            if (cyc < 0.26) {
              const prog = cyc / 0.26;
              ctx.save();
              ctx.beginPath();
              ctx.rect(sl.x + 4, sl.y + 4, sl.w - 8, sl.h - 8);
              ctx.clip();
              const sx = sl.x - 10 + prog * (sl.w + 24);
              ctx.fillStyle = 'rgba(255,250,220,0.30)';
              ctx.beginPath();
              ctx.moveTo(sx, sl.y);
              ctx.lineTo(sx + 9, sl.y);
              ctx.lineTo(sx - 2, sl.y + sl.h);
              ctx.lineTo(sx - 11, sl.y + sl.h);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }

          // Stack badge (bottom-right) with crisp dark pill for light/dark legibility
          if (item.stack > 1) {
            ctx.fillStyle = 'rgba(10,14,24,0.82)';
            ctx.fillRect(sl.x + sl.w - 18, sl.y + sl.h - 14, 15, 10);
            ctx.font = `900 8.5px ${FONT_STACK}`;
            ctx.textAlign = 'right';
            ctx.fillStyle = '#ffffff';
            ctx.fillText(`x${item.stack}`, sl.x + sl.w - 4, sl.y + sl.h - 6);
          }

          // Spatial grid size pill (top-left) when toggled via 'r'
          if (st.spatialMode) {
            ctx.fillStyle = 'rgba(10,14,28,0.82)';
            ctx.fillRect(sl.x + 3, sl.y + 3, 21, 11);
            ctx.font = `800 8px ${FONT_STACK}`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#66f0ff';
            ctx.fillText(`${item.gridW}x${item.gridH}`, sl.x + 13.5, sl.y + 11.5);
          }
        }
        ctx.restore();
      }

      // Spring Glide Cursor on active bag slot
      if (filtered.length > 0 && st.cursorInit) {
        drawGlideCursorSafe(scene, ctx, {
          x: st.cx.value,
          y: st.cy.value,
          w: st.cw.value,
          h: st.ch.value,
        });
      }

      // Bag footer hint
      ctx.textAlign = 'center';
      ctx.font = `700 ${portrait ? 9 : 10}px ${FONT_STACK}`;
      ctx.fillStyle = th.muted;
      ctx.fillText('[←→] 选格  [Tab] 筛选  [R] 拼格整理', bp.x + bp.w / 2, bp.y + bp.h - (portrait ? 9 : 10));

      // 3) Right / Bottom Panel: Real-Time Stat Delta Comparison Card
      ctx.save();
      const dPop = clamp(st.deltaPop.value, 0.92, 1.08);
      const dcx = dp.x + dp.w / 2;
      const dcy = dp.y + dp.h / 2;
      ctx.translate(snapPx(scene, dcx), snapPx(scene, dcy));
      ctx.scale(dPop, dPop);
      ctx.translate(-dcx, -dcy);
      drawPanelSafe(scene, ctx, dp.x, dp.y, dp.w, dp.h, 'normal');

      if (selectedItem) {
        const equippedItem = GEAR_DB[profile.equipped[selectedItem.slot]] || {
          name: '空槽', atk: 0, def: 0, crit: 0, spd: 0, wt: 0, setName: '',
        };
        const padX = 12;
        const iconSz = portrait ? 24 : 28;
        drawSlotSafe(scene, ctx, dp.x + padX, dp.y + 10, iconSz + 6, iconSz + 6, {
          rarityColor: selectedItem.rColor,
          selected: false,
          targetHighlight: false,
          scale: 1,
        });
        drawIconSafe(scene, ctx, selectedItem.icon, dp.x + padX + 3, dp.y + 13, iconSz);

        const titleX = dp.x + padX + iconSz + 12;
        const titleMaxW = dp.w - (titleX - dp.x) - 12;
        ctx.textAlign = 'left';
        ctx.font = `900 ${portrait ? 12 : 13}px ${FONT_STACK}`;
        ctx.fillStyle = th.text;
        ctx.fillText(clipText(ctx, selectedItem.name, titleMaxW), titleX, dp.y + (portrait ? 22 : 24));

        ctx.font = `800 ${portrait ? 9.5 : 10.5}px ${FONT_STACK}`;
        ctx.fillStyle = rarityTextColor(selectedItem.rarity, selectedItem.rColor, th);
        const subBadge = `${selectedItem.shape}${selectedItem.rarity} · ${SLOT_LABELS[selectedItem.slot]}${st.spatialMode ? ` · ${selectedItem.gridW}×${selectedItem.gridH}` : ''}`;
        ctx.fillText(clipText(ctx, subBadge, titleMaxW), titleX, dp.y + (portrait ? 36 : 39));

        const divY = dp.y + (portrait ? 43 : 48);
        ctx.fillStyle = acc.divider;
        ctx.fillRect(dp.x + padX, divY, dp.w - padX * 2, 1);

        // Comparing against subtitle
        ctx.font = `700 ${portrait ? 9.5 : 10}px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.textAlign = 'left';
        ctx.fillText(clipText(ctx, `对比已穿戴：${equippedItem.name}`, dp.w - padX * 2), dp.x + padX, divY + (portrait ? 13 : 15));

        // 5 Real-Time Hero Stat Delta Rows (Green Up / Red Down)
        const statRows = [
          { label: '攻击', cur: totals.atk, nxt: totals.atk + (selectedItem.atk - equippedItem.atk), unit: '', lowerBetter: false },
          { label: '防御', cur: totals.def, nxt: totals.def + (selectedItem.def - equippedItem.def), unit: '', lowerBetter: false },
          { label: '暴击', cur: totals.crit, nxt: totals.crit + (selectedItem.crit - equippedItem.crit), unit: '%', lowerBetter: false },
          { label: '敏捷', cur: totals.spd, nxt: totals.spd + (selectedItem.spd - equippedItem.spd), unit: '', lowerBetter: false },
          { label: '负重', cur: totals.wt, nxt: totals.wt + (selectedItem.wt - equippedItem.wt), unit: '', lowerBetter: true },
        ];

        const ctaH = portrait ? 20 : 23;
        const ctaY = dp.y + dp.h - ctaH - 10;
        const listTop = divY + (portrait ? 17 : 21);

        if (portrait) {
          // Compact 2-column grid of stat deltas so 9:16 @8% has generous vertical margin
          const colW = Math.floor((dp.w - padX * 2 - 8) / 2);
          const rowH = Math.max(16, Math.min(20, Math.floor((ctaY - listTop - 4) / 3)));
          for (let i = 0; i < statRows.length; i++) {
            const sr = statRows[i];
            const col = i % 2;
            const row = Math.floor(i / 2);
            const rx = dp.x + padX + col * (colW + 8);
            const ry = listTop + row * rowH;
            const delta = sr.nxt - sr.cur;
            const isGood = sr.lowerBetter ? delta < 0 : delta > 0;
            const isBad = sr.lowerBetter ? delta > 0 : delta < 0;

            ctx.font = `700 9.5px ${FONT_STACK}`;
            ctx.textAlign = 'left';
            ctx.fillStyle = th.muted;
            ctx.fillText(`${sr.label}`, rx, ry + 11);

            ctx.textAlign = 'right';
            ctx.font = `800 9.5px ${FONT_STACK}`;
            if (delta === 0) {
              ctx.fillStyle = th.muted;
              ctx.fillText(`${sr.cur}${sr.unit} —`, rx + colW, ry + 11);
            } else {
              const sign = delta > 0 ? '+' : '';
              const arrow = isGood ? '▲' : '▼';
              ctx.fillStyle = isGood ? acc.up : (isBad ? acc.down : th.text);
              ctx.fillText(`${sr.cur}→${sr.nxt}${sr.unit} (${sign}${delta}${arrow})`, rx + colW, ry + 11);
            }
          }
          // Slot 6 in 2x3 portrait grid: set preview
          if (selectedItem.setName) {
            const rx = dp.x + padX + (colW + 8);
            const ry = listTop + 2 * rowH;
            ctx.textAlign = 'right';
            ctx.font = `800 9.5px ${FONT_STACK}`;
            ctx.fillStyle = acc.gold;
            ctx.fillText(clipText(ctx, `套装 ${selectedItem.setName}`, colW), rx + colW, ry + 11);
          }
        } else {
          // Landscape: crisp single-column stat delta table
          const setLineH = 18;
          const availListH = Math.max(80, ctaY - listTop - setLineH - 4);
          const rowH = clamp(Math.floor(availListH / statRows.length), 17, 26);
          const compactVal = dp.w < 194;

          for (let i = 0; i < statRows.length; i++) {
            const sr = statRows[i];
            const ry = listTop + i * rowH;
            const delta = sr.nxt - sr.cur;
            const isGood = sr.lowerBetter ? delta < 0 : delta > 0;
            const isBad = sr.lowerBetter ? delta > 0 : delta < 0;

            if (i % 2 === 0) {
              ctx.fillStyle = acc.chipBg;
              ctx.fillRect(dp.x + padX - 2, ry, dp.w - padX * 2 + 4, rowH - 2);
            }

            ctx.font = `800 10.5px ${FONT_STACK}`;
            ctx.textAlign = 'left';
            ctx.fillStyle = th.muted;
            ctx.fillText(sr.label, dp.x + padX + 2, ry + Math.round(rowH * 0.65));

            ctx.textAlign = 'right';
            ctx.font = `900 ${compactVal ? 10 : 10.5}px ${FONT_STACK}`;
            if (delta === 0) {
              ctx.fillStyle = th.muted;
              ctx.fillText(`${sr.cur}${sr.unit} (不变)`, dp.x + dp.w - padX - 2, ry + Math.round(rowH * 0.65));
            } else {
              const sign = delta > 0 ? '+' : '';
              const arrow = isGood ? '▲' : '▼';
              const txt = compactVal
                ? `${sr.cur}→${sr.nxt}${sr.unit} ${sign}${delta}${arrow}`
                : `${sr.cur}${sr.unit} → ${sr.nxt}${sr.unit} (${sign}${delta}${sr.unit} ${arrow})`;
              ctx.fillStyle = isGood ? acc.up : (isBad ? acc.down : th.text);
              ctx.fillText(clipText(ctx, txt, dp.w - padX * 2 - 34), dp.x + dp.w - padX - 2, ry + Math.round(rowH * 0.65));
            }
          }

          // Set synergy preview
          const setY = listTop + statRows.length * rowH + 12;
          if (setY < ctaY - 4) {
            const nextSetCount = selectedItem.setName
              ? (totals.sets[selectedItem.setName] || 0) + (equippedItem.setName === selectedItem.setName ? 0 : 1)
              : 0;
            ctx.textAlign = 'left';
            ctx.font = `800 10px ${FONT_STACK}`;
            ctx.fillStyle = selectedItem.setName ? acc.gold : th.muted;
            const setTxt = selectedItem.setName
              ? `✦ ${selectedItem.setName} (${totals.sets[selectedItem.setName] || 0}→${nextSetCount}/4)`
              : '• 散件装备（无套装加成）';
            ctx.fillText(clipText(ctx, setTxt, dp.w - padX * 2), dp.x + padX, setY);
          }
        }

        // Bottom CTA Prompt: [Enter] 穿戴替换
        ctx.fillStyle = acc.ctaBg;
        ctx.fillRect(dp.x + padX, ctaY, dp.w - padX * 2, ctaH);
        ctx.strokeStyle = th.borderHi;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(dp.x + padX + 0.5, ctaY + 0.5, dp.w - padX * 2 - 1, ctaH - 1);

        ctx.font = `900 ${portrait ? 10.5 : 11}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = acc.ctaText;
        ctx.fillText('[Enter] 穿戴替换', dp.x + dp.w / 2, ctaY + Math.round(ctaH * 0.68));
      }

      ctx.restore();
      ctx.restore();
    },
  };

  // ==================== SCREEN 7: 'settlement' ====================
  const SETTLEMENT_LOOT = [
    { id: 'sword_meteor', name: '星陨古剑', symbol: '★', rarity: '传说', rColor: '#ffd166', icon: 'sword', stat: '攻击+40 · 暴击+20%', delay: 0.00 },
    { id: 'cape_abyss', name: '暗夜披风', symbol: '✦', rarity: '史诗', rColor: '#b794ff', icon: 'cape', stat: '暴击+11% · 敏捷+7', delay: 0.09 },
    { id: 'gem_lunar', name: '月华晶核', symbol: '◆', rarity: '稀有', rColor: '#a7f070', icon: 'gem', stat: '暴伤+35% · 数量×3', delay: 0.18 },
  ];

  const SETTLE_DONE_T = 2.20;

  function ensureSettlementState(scene) {
    if (!scene._settlementState) {
      scene._settlementState = {
        t: 0,
        skipped: false,
        focusCard: 0,
        bannerScale: makeSpring(1.85, 34, 0.54),
        rankScale: makeSpring(2.35, 32, 0.50),
        cardScales: [
          makeSpring(0.86, 26, 0.56),
          makeSpring(0.86, 26, 0.56),
          makeSpring(0.86, 26, 0.56),
        ],
        sfxPlayed: { b1: false, b2: false, b3: false, lvl: false, c0: false, c1: false, c2: false },
        cursorInit: false,
        cx: makeSpring(0, 28, 0.64),
        cy: makeSpring(0, 28, 0.64),
        cw: makeSpring(80, 28, 0.64),
        ch: makeSpring(60, 28, 0.64),
      };
    }
    return scene._settlementState;
  }

  function resetSettlementReveal(st, scene) {
    st.t = 0;
    st.skipped = false;
    st.sfxPlayed = { b1: false, b2: false, b3: false, lvl: false, c0: false, c1: false, c2: false };
    const animated = getMotionActive(scene);
    if (animated) {
      st.bannerScale.setImmediate(1.85);
      st.bannerScale.target = 1.0;
      st.rankScale.setImmediate(2.4);
      st.rankScale.target = 2.4;
      for (let i = 0; i < st.cardScales.length; i++) {
        st.cardScales[i].setImmediate(0.84);
        st.cardScales[i].target = 0.84;
      }
    } else {
      st.t = SETTLE_DONE_T;
      st.bannerScale.setImmediate(1.0);
      st.rankScale.setImmediate(1.0);
      for (let i = 0; i < st.cardScales.length; i++) st.cardScales[i].setImmediate(1.0);
    }
  }

  function snapSettlementToFinal(st) {
    st.t = SETTLE_DONE_T;
    st.skipped = true;
    st.bannerScale.setImmediate(1.0);
    st.rankScale.setImmediate(1.0);
    for (let i = 0; i < st.cardScales.length; i++) st.cardScales[i].setImmediate(1.0);
    st.sfxPlayed = { b1: true, b2: true, b3: true, lvl: true, c0: true, c1: true, c2: true };
  }

  function computeSettlementLayout(scene) {
    const safe = getSafeRectSafe(scene);
    const portrait = scene.aspect === '9:16' || safe.h > safe.w;
    const pad = Math.max(4, Math.min(8, Math.round(Math.min(safe.w, safe.h) * 0.014)));
    const ix = safe.x + pad;
    const iy = safe.y + pad;
    const iw = safe.w - pad * 2;
    const ih = safe.h - pad * 2;
    const gap = 6;

    if (scene.deadMode) {
      const hFooter = 28;
      const hBody = ih - hFooter - gap;
      return {
        safe, portrait, dead: true,
        banner: null,
        statsPanel: { id: 'statsPanel', x: ix, y: iy, w: iw, h: hBody },
        rankPanel: null,
        xpPanel: null,
        lootPanel: null,
        footerBar: { id: 'footerBar', x: ix, y: iy + hBody + gap, w: iw, h: hFooter },
        cardRects: [],
      };
    }

    let banner, statsPanel, rankPanel, xpPanel, lootPanel, footerBar;
    if (portrait) {
      const hBanner = 48;
      const hFooter = 30;
      const remH = ih - hBanner - hFooter - gap * 4;
      const hRow2 = Math.round(remH * 0.27);
      const hXp = Math.round(remH * 0.19);
      const hLoot = remH - hRow2 - hXp;

      const yBanner = iy;
      const yRow2 = yBanner + hBanner + gap;
      const yXp = yRow2 + hRow2 + gap;
      const yLoot = yXp + hXp + gap;
      const yFooter = yLoot + hLoot + gap;

      const wStats = Math.round((iw - gap) * 0.64);
      const wRank = iw - gap - wStats;

      banner = { id: 'banner', x: ix, y: yBanner, w: iw, h: hBanner };
      statsPanel = { id: 'statsPanel', x: ix, y: yRow2, w: wStats, h: hRow2 };
      rankPanel = { id: 'rankPanel', x: ix + wStats + gap, y: yRow2, w: wRank, h: hRow2 };
      xpPanel = { id: 'xpPanel', x: ix, y: yXp, w: iw, h: hXp };
      lootPanel = { id: 'lootPanel', x: ix, y: yLoot, w: iw, h: hLoot };
      footerBar = { id: 'footerBar', x: ix, y: yFooter, w: iw, h: hFooter };
    } else {
      const hBanner = clamp(Math.round(ih * 0.155), 38, 48);
      const hFooter = 28;
      const hMid = ih - hBanner - hFooter - gap * 2;
      const hUpper = Math.round((hMid - gap) * 0.47);
      const hLoot = hMid - gap - hUpper;

      const yBanner = iy;
      const yUpper = yBanner + hBanner + gap;
      const yLoot = yUpper + hUpper + gap;
      const yFooter = yLoot + hLoot + gap;

      const wStats = Math.round((iw - gap * 2) * 0.44);
      const wRank = Math.round((iw - gap * 2) * 0.19);
      const wXp = iw - gap * 2 - wStats - wRank;

      banner = { id: 'banner', x: ix, y: yBanner, w: iw, h: hBanner };
      statsPanel = { id: 'statsPanel', x: ix, y: yUpper, w: wStats, h: hUpper };
      rankPanel = { id: 'rankPanel', x: ix + wStats + gap, y: yUpper, w: wRank, h: hUpper };
      xpPanel = { id: 'xpPanel', x: ix + wStats + gap + wRank + gap, y: yUpper, w: wXp, h: hUpper };
      lootPanel = { id: 'lootPanel', x: ix, y: yLoot, w: iw, h: hLoot };
      footerBar = { id: 'footerBar', x: ix, y: yFooter, w: iw, h: hFooter };
    }

    // 3 loot card rects strictly inside lootPanel (clear of 9-slice inner borders)
    const cardRects = [];
    const headerH = portrait ? 28 : 27;
    const innerPad = 12;
    const botPad = 11;
    const cardGap = portrait ? 6 : 10;
    if (portrait) {
      const cw = lootPanel.w - innerPad * 2;
      const availH = Math.max(100, lootPanel.h - headerH - botPad);
      const ch = Math.max(32, Math.floor((availH - cardGap * 2) / 3));
      const startY = lootPanel.y + headerH + Math.floor((availH - (ch * 3 + cardGap * 2)) / 2);
      for (let i = 0; i < 3; i++) {
        cardRects.push({
          x: lootPanel.x + innerPad,
          y: startY + i * (ch + cardGap),
          w: cw,
          h: ch,
        });
      }
    } else {
      const cw = Math.floor((lootPanel.w - innerPad * 2 - cardGap * 2) / 3);
      const ch = Math.max(42, lootPanel.h - headerH - botPad);
      const startX = lootPanel.x + Math.floor((lootPanel.w - (cw * 3 + cardGap * 2)) / 2);
      const startY = lootPanel.y + headerH;
      for (let i = 0; i < 3; i++) {
        cardRects.push({
          x: startX + i * (cw + cardGap),
          y: startY,
          w: cw,
          h: ch,
        });
      }
    }

    return {
      safe, portrait, dead: false,
      banner, statsPanel, rankPanel, xpPanel, lootPanel, footerBar,
      cardRects,
    };
  }

  const settlementScreen = {
    id: 'settlement',
    title: '战后结算 · 四拍节奏与战利品翻牌',
    actions: [
      { id: 'replay', label: '重播四拍', key: 'r' },
      { id: 'skipOrNext', label: '跳过/继续', key: 'Space' },
      { id: 'nextCard', label: '切换战利品', key: 'ArrowRight' },
    ],

    init(scene) {
      ensureSettlementState(scene);
    },

    onEnter(scene) {
      const st = ensureSettlementState(scene);
      st.cursorInit = false;
      resetSettlementReveal(st, scene);
    },

    step(scene, dt) {
      const st = ensureSettlementState(scene);
      const animated = getMotionActive(scene);
      const instant = !animated || (scene.config && scene.config.spring === false);
      const layout = computeSettlementLayout(scene);

      if (!animated) {
        st.t = Math.max(st.t, SETTLE_DONE_T);
        st.bannerScale.setImmediate(1.0);
        st.rankScale.setImmediate(1.0);
        for (let i = 0; i < 3; i++) st.cardScales[i].setImmediate(1.0);
      } else {
        st.t += dt;

        // Beat 1: Banner slam
        if (!st.sfxPlayed.b1 && st.t >= 0.01) {
          st.sfxPlayed.b1 = true;
          playSfxSafe(scene, 'confirm');
        }
        st.bannerScale.target = 1.0;
        st.bannerScale.step(dt, instant);

        // Beat 2: Rolling counters start
        if (!st.sfxPlayed.b2 && st.t >= 0.30) {
          st.sfxPlayed.b2 = true;
          playSfxSafe(scene, 'move');
        }

        // Beat 3: S Rank stamp & Level Up
        if (st.t >= 0.90) {
          if (!st.sfxPlayed.b3) {
            st.sfxPlayed.b3 = true;
            st.rankScale.setImmediate(2.25);
            st.rankScale.target = 1.0;
            playSfxSafe(scene, 'rank');
          }
          st.rankScale.step(dt, instant);
        }
        if (!st.sfxPlayed.lvl && st.t >= 1.12) {
          st.sfxPlayed.lvl = true;
          playSfxSafe(scene, 'heal');
        }

        // Beat 4: Staggered 3 loot cards flip (1.40s / 1.49s / 1.58s)
        for (let i = 0; i < 3; i++) {
          const triggerT = 1.40 + SETTLEMENT_LOOT[i].delay;
          if (st.t >= triggerT) {
            const key = 'c' + i;
            if (!st.sfxPlayed[key]) {
              st.sfxPlayed[key] = true;
              st.cardScales[i].setImmediate(1.12);
              st.cardScales[i].target = 1.0;
              playSfxSafe(scene, 'loot');
            }
            st.cardScales[i].step(dt, instant);
          }
        }
      }

      // Glide cursor over focused loot card
      if (!layout.dead && layout.cardRects.length > 0) {
        const target = layout.cardRects[clamp(st.focusCard, 0, layout.cardRects.length - 1)];
        const snapCursor = !st.cursorInit || !animated || (scene.config && scene.config.glideCursor === false);
        if (snapCursor) {
          st.cx.setImmediate(target.x);
          st.cy.setImmediate(target.y);
          st.cw.setImmediate(target.w);
          st.ch.setImmediate(target.h);
          st.cursorInit = true;
        } else {
          st.cx.target = target.x;
          st.cy.target = target.y;
          st.cw.target = target.w;
          st.ch.target = target.h;
          st.cx.step(dt, false);
          st.cy.step(dt, false);
          st.cw.step(dt, false);
          st.ch.step(dt, false);
        }
      }
    },

    triggerAction(scene, actionId) {
      const st = ensureSettlementState(scene);
      if (actionId === 'replay') {
        resetSettlementReveal(st, scene);
        playSfxSafe(scene, 'tab');
        return true;
      }
      if (actionId === 'skipOrNext') {
        // Two-Stage Skip UX: Stage 1 snaps to final settled state; Stage 2 replays/advances
        if (st.t < SETTLE_DONE_T && !st.skipped) {
          snapSettlementToFinal(st);
          playSfxSafe(scene, 'skip');
        } else {
          resetSettlementReveal(st, scene);
          playSfxSafe(scene, 'confirm');
        }
        return true;
      }
      if (actionId === 'nextCard') {
        st.focusCard = (st.focusCard + 1) % SETTLEMENT_LOOT.length;
        playSfxSafe(scene, 'move');
        return true;
      }
      return false;
    },

    getLayoutBoxes(scene) {
      const layout = computeSettlementLayout(scene);
      if (layout.dead) {
        const s = layout.statsPanel, f = layout.footerBar;
        return [
          {
            id: 'statsPanel', x: Math.round(s.x), y: Math.round(s.y), w: Math.round(s.w), h: Math.round(s.h),
            role: 'stats', critical: true, focusable: true, focusNeighbors: { down: 'footerBar' }, zoneLabel: '静态文字倾倒区',
          },
          {
            id: 'footerBar', x: Math.round(f.x), y: Math.round(f.y), w: Math.round(f.w), h: Math.round(f.h),
            role: 'footer', critical: true, focusable: true, focusNeighbors: { up: 'statsPanel' }, zoneLabel: '底部提示栏',
          },
        ];
      }
      const { banner: bn, statsPanel: sp, rankPanel: rp, xpPanel: xp, lootPanel: lp, footerBar: fb } = layout;
      return [
        {
          id: 'banner', x: Math.round(bn.x), y: Math.round(bn.y), w: Math.round(bn.w), h: Math.round(bn.h),
          role: 'banner', critical: true, focusable: false,
          focusNeighbors: {}, zoneLabel: '① 捷报横幅',
        },
        {
          id: 'statsPanel', x: Math.round(sp.x), y: Math.round(sp.y), w: Math.round(sp.w), h: Math.round(sp.h),
          role: 'stats', critical: true, focusable: true,
          focusNeighbors: { down: 'lootPanel' },
          zoneLabel: '② 战绩滚数',
        },
        {
          id: 'rankPanel', x: Math.round(rp.x), y: Math.round(rp.y), w: Math.round(rp.w), h: Math.round(rp.h),
          role: 'rank', critical: true, focusable: false,
          focusNeighbors: {},
          zoneLabel: '③ 评级印章',
        },
        {
          id: 'xpPanel', x: Math.round(xp.x), y: Math.round(xp.y), w: Math.round(xp.w), h: Math.round(xp.h),
          role: 'progression', critical: true, focusable: false,
          focusNeighbors: {},
          zoneLabel: '③ 经验升级',
        },
        {
          id: 'lootPanel', x: Math.round(lp.x), y: Math.round(lp.y), w: Math.round(lp.w), h: Math.round(lp.h),
          role: 'loot', critical: true, focusable: true,
          focusNeighbors: { up: 'statsPanel', down: 'footerBar' },
          zoneLabel: '④ 战利品翻牌',
        },
        {
          id: 'footerBar', x: Math.round(fb.x), y: Math.round(fb.y), w: Math.round(fb.w), h: Math.round(fb.h),
          role: 'footer', critical: true, focusable: true,
          focusNeighbors: { up: 'lootPanel' }, zoneLabel: '两段跳过操作栏',
        },
      ];
    },

    render(scene, ctx) {
      const th = getThemeSafe(scene);
      const acc = themeAccents(th);
      const st = ensureSettlementState(scene);
      const layout = computeSettlementLayout(scene);
      const animated = getMotionActive(scene);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      drawBackdropSafe(scene, ctx, 'dungeon');

      const sz = typeof scene.getCanvasSize === 'function' ? scene.getCanvasSize() : { w: 672, h: 378 };
      ctx.fillStyle = th.isLight ? 'rgba(240,232,214,0.42)' : 'rgba(7,9,18,0.58)';
      ctx.fillRect(0, 0, sz.w, sz.h);

      // ==================== OFF MODE (Anti-Pattern: static instant gray dump) ====================
      if (layout.dead) {
        const sp = layout.statsPanel;
        const fb = layout.footerBar;
        drawPanelSafe(scene, ctx, sp.x, sp.y, sp.w, sp.h, 'normal');
        drawPanelSafe(scene, ctx, fb.x, fb.y, fb.w, fb.h, 'normal');

        ctx.textAlign = 'left';
        ctx.font = `700 13px ${FONT_STACK}`;
        ctx.fillStyle = '#c2c7d4';
        ctx.fillText('战斗结束 - 静态数据列表（无分拍 / 无评级 / 无升级动效）', sp.x + 12, sp.y + 24);

        const dumpLines = [
          '结果: 胜利',
          '通关耗时: 01:42',
          '最高连击: 14 HIT',
          '总伤害: 1,280',
          '获得星币: +640 G',
          '经验值: Lv.12 -> Lv.13 (+620 XP)',
          '获得物品 1: 星陨古剑 (传说)',
          '获得物品 2: 暗夜披风 (史诗)',
          '获得物品 3: 月华晶核 x3 (稀有)',
        ];
        ctx.font = `500 11.5px ${FONT_STACK}`;
        ctx.fillStyle = '#9aa0ad';
        const lineGap = Math.max(18, Math.min(24, Math.floor((sp.h - 44) / dumpLines.length)));
        for (let i = 0; i < dumpLines.length; i++) {
          const ly = sp.y + 46 + i * lineGap;
          if (ly < sp.y + sp.h - 8) ctx.fillText(clipText(ctx, dumpLines[i], sp.w - 24), sp.x + 12, ly);
        }

        ctx.textAlign = 'center';
        ctx.font = `700 11px ${FONT_STACK}`;
        ctx.fillStyle = '#aeb4c2';
        ctx.fillText('[Space] 确认退出', fb.x + fb.w / 2, fb.y + 18);
        ctx.restore();
        return;
      }

      // ==================== ON MODE: 4-Beat Paced Settlement ====================
      const t = st.t;
      const settled = t >= SETTLE_DONE_T || st.skipped;
      const { banner: bn, statsPanel: sp, rankPanel: rp, xpPanel: xp, lootPanel: lp, footerBar: fb, portrait } = layout;

      // ---------- BEAT 1 (0.00-0.30s): Spring-Slammed VICTORY Banner Seal ----------
      const b1Prog = clamp(t / 0.24, 0, 1);
      ctx.save();
      const bnx = bn.x + bn.w / 2;
      const bny = bn.y + bn.h / 2;
      ctx.translate(snapPx(scene, bnx), snapPx(scene, bny));
      const bsc = clamp(st.bannerScale.value, 0.9, 1.95);
      ctx.scale(bsc, bsc);
      ctx.globalAlpha = clamp(b1Prog * 1.4, 0.15, 1);
      ctx.translate(-bnx, -bny);

      drawPanelSafe(scene, ctx, bn.x, bn.y, bn.w, bn.h, 'normal');

      // Decorative inner accent band (neutral across all 6 art styles)
      ctx.fillStyle = th.isLight ? 'rgba(84,53,32,0.10)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(bn.x + 8, bn.y + 7, bn.w - 16, bn.h - 14);

      // Left trophy icon
      const trSz = Math.min(24, bn.h - 16);
      drawIconSafe(scene, ctx, 'trophy', bn.x + 12, bn.y + Math.floor((bn.h - trSz) / 2), trSz);

      ctx.textAlign = portrait ? 'center' : 'left';
      const titleX = portrait ? bn.x + bn.w / 2 + 6 : bn.x + 16 + trSz + 6;
      ctx.font = `900 ${portrait ? 13.5 : 15}px ${FONT_STACK}`;
      ctx.fillStyle = acc.gold;
      ctx.fillText('VICTORY · 讨伐成功', titleX, bn.y + (bn.h <= 40 ? 19 : 22));

      ctx.font = `700 ${portrait ? 9.5 : 10.5}px ${FONT_STACK}`;
      ctx.fillStyle = th.muted;
      ctx.fillText(
        clipText(ctx, '钟楼回廊 · 披甲巨兽已讨伐', bn.w - (portrait ? 52 : 234)),
        titleX,
        bn.y + bn.h - (bn.h <= 40 ? 8 : 11)
      );

      // Beat progress pills on landscape right edge of banner
      if (!portrait && bn.w >= 460) {
        const beats = [
          { tag: '①捷报', on: t >= 0.01 },
          { tag: '②战绩', on: t >= 0.30 },
          { tag: '③评级', on: t >= 0.90 },
          { tag: '④翻牌', on: t >= 1.40 },
        ];
        let px = bn.x + bn.w - 12;
        for (let i = beats.length - 1; i >= 0; i--) {
          const bw = 44;
          px -= bw;
          ctx.fillStyle = beats[i].on ? acc.activeTabBg : acc.chipBg;
          ctx.fillRect(px, bn.y + Math.floor((bn.h - 18) / 2), bw, 18);
          ctx.strokeStyle = beats[i].on ? th.borderMid : acc.divider;
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, bn.y + Math.floor((bn.h - 18) / 2) + 0.5, bw - 1, 17);
          ctx.font = `800 9.5px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillStyle = beats[i].on ? acc.activeTabText : th.muted;
          ctx.fillText(beats[i].tag, px + bw / 2, bn.y + Math.floor(bn.h / 2) + 3.5);
          px -= 4;
        }
      }
      ctx.restore();

      // ---------- BEAT 2 (0.30-0.90s): Rolling Counters inside statsPanel ----------
      const b2Alpha = clamp((t - 0.24) / 0.14, 0, 1);
      const b2Roll = easeOutCubic(clamp((t - 0.30) / 0.60, 0, 1));
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, b2Alpha);
      drawPanelSafe(scene, ctx, sp.x, sp.y, sp.w, sp.h, 'normal');

      ctx.textAlign = 'left';
      ctx.font = `900 ${portrait ? 10.5 : 11.5}px ${FONT_STACK}`;
      ctx.fillStyle = th.text;
      ctx.fillText('本场战绩', sp.x + 12, sp.y + (portrait ? 20 : 21));

      const secs = Math.round(102 * b2Roll);
      const mm = String(Math.floor(secs / 60)).padStart(2, '0');
      const ss = String(secs % 60).padStart(2, '0');
      const statsData = [
        { k: '通关耗时', v: `${mm}:${ss}`, color: th.text },
        { k: '最高连击', v: `${Math.round(14 * b2Roll)} HIT`, color: acc.cyan },
        { k: '总伤害量', v: formatInt(1280 * b2Roll), color: th.text },
        { k: '获得星币', v: `+${formatInt(640 * b2Roll)} G`, color: acc.gold },
      ];

      if (portrait) {
        const availRowsH = Math.max(56, sp.h - 36);
        const rowH = Math.max(14, Math.floor(availRowsH / 4));
        const startY = sp.y + 26 + Math.floor((availRowsH - rowH * 4) / 2);
        for (let i = 0; i < statsData.length; i++) {
          const ry = startY + i * rowH;
          ctx.font = `700 9.5px ${FONT_STACK}`;
          ctx.textAlign = 'left';
          ctx.fillStyle = th.muted;
          ctx.fillText(statsData[i].k, sp.x + 12, ry + Math.round(rowH * 0.72));
          ctx.font = `900 10.5px ${FONT_STACK}`;
          ctx.textAlign = 'right';
          ctx.fillStyle = statsData[i].color;
          ctx.fillText(statsData[i].v, sp.x + sp.w - 12, ry + Math.round(rowH * 0.72));
        }
      } else {
        // 2x2 crisp cells inside statsPanel
        const cGap = 5;
        const cw = Math.floor((sp.w - 24 - cGap) / 2);
        const ch = Math.max(21, Math.floor((sp.h - 35 - cGap) / 2));
        for (let i = 0; i < statsData.length; i++) {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const cx = sp.x + 12 + col * (cw + cGap);
          const cy = sp.y + 26 + row * (ch + cGap);
          ctx.fillStyle = acc.chipBg;
          ctx.fillRect(cx, cy, cw, ch);
          ctx.font = `700 9.5px ${FONT_STACK}`;
          ctx.textAlign = 'left';
          ctx.fillStyle = th.muted;
          ctx.fillText(statsData[i].k, cx + 6, cy + Math.round(ch * 0.42));
          ctx.font = `900 ${ch >= 30 ? 12.5 : 11}px ${FONT_STACK}`;
          ctx.textAlign = 'right';
          ctx.fillStyle = statsData[i].color;
          ctx.fillText(statsData[i].v, cx + cw - 6, cy + Math.round(ch * 0.80));
        }
      }
      ctx.restore();

      // ---------- BEAT 3A (0.90-1.40s): Golden S Rank Crest Stamp Slam ----------
      const rankVisible = t >= 0.88;
      drawPanelSafe(scene, ctx, rp.x, rp.y, rp.w, rp.h, 'normal');

      ctx.textAlign = 'center';
      ctx.font = `800 ${portrait ? 9.5 : 10.5}px ${FONT_STACK}`;
      ctx.fillStyle = th.muted;
      ctx.fillText('综合评级', rp.x + rp.w / 2, rp.y + 20);

      if (rankVisible) {
        const rcx = rp.x + rp.w / 2;
        const rcy = rp.y + Math.round(rp.h * 0.52);
        const rsc = clamp(st.rankScale.value, 0.88, 2.3);
        const rRad = Math.max(12, Math.min(rp.w - 24, rp.h - 42) * 0.34);

        ctx.save();
        ctx.translate(snapPx(scene, rcx), snapPx(scene, rcy));
        ctx.scale(rsc, rsc);

        // Seal ring
        ctx.fillStyle = th.isLight ? 'rgba(199,125,16,0.18)' : 'rgba(255,214,112,0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, rRad + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = acc.gold;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Crisp golden S glyph
        ctx.font = `900 ${Math.max(20, Math.round(rRad * 1.4))}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = th.outline;
        ctx.strokeText('S', 0, 2);
        ctx.fillStyle = '#ffe078';
        ctx.fillText('S', 0, 2);
        ctx.restore();

        // Impact shockwave ring right after stamp slam
        const shockAge = t - 0.90;
        if (animated && shockAge >= 0 && shockAge < 0.32) {
          const spg = shockAge / 0.32;
          ctx.save();
          ctx.strokeStyle = `rgba(255,224,120,${(1 - spg).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(rcx, rcy, rRad + 3 + spg * 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.textAlign = 'center';
        ctx.font = `800 9px ${FONT_STACK}`;
        ctx.fillStyle = acc.up;
        ctx.fillText('无伤 · 速通', rp.x + rp.w / 2, rp.y + rp.h - 11);
      } else {
        ctx.textAlign = 'center';
        ctx.font = `800 18px ${FONT_STACK}`;
        ctx.fillStyle = acc.divider;
        ctx.fillText('?', rp.x + rp.w / 2, rp.y + rp.h * 0.58);
      }

      // ---------- BEAT 3B (0.90-1.40s): XP Overflow Bar + LEVEL UP! Flash ----------
      drawPanelSafe(scene, ctx, xp.x, xp.y, xp.w, xp.h, 'normal');

      // XP timeline: 0.90s starts at 0.72 -> crosses 1.00 at 1.12s -> finishes at 1.34 (Lv.13 @ 34%)
      const xpProg = easeInOutQuad(clamp((t - 0.90) / 0.48, 0, 1));
      const xpTotal = lerp(0.72, 1.34, xpProg);
      const leveledUp = xpTotal >= 1.0;
      const barRatio = leveledUp ? (xpTotal - 1.0) : xpTotal;
      const xpGainNum = Math.round(620 * xpProg);

      ctx.textAlign = 'left';
      ctx.font = `900 ${portrait ? 10.5 : 11.5}px ${FONT_STACK}`;
      ctx.fillStyle = th.text;
      ctx.fillText(leveledUp ? 'Lv.12 → Lv.13' : 'Lv.12 经验结算', xp.x + 12, xp.y + (portrait ? 20 : 21));

      ctx.textAlign = 'right';
      ctx.font = `800 ${portrait ? 10 : 10.5}px ${FONT_STACK}`;
      ctx.fillStyle = acc.cyan;
      ctx.fillText(`+${xpGainNum} XP`, xp.x + xp.w - 12, xp.y + (portrait ? 20 : 21));

      // XP Bar
      const bx = xp.x + 12;
      const bw = xp.w - 24;
      const by = xp.y + (portrait ? 28 : Math.max(28, Math.round(xp.h * 0.37)));
      const bh = portrait ? 11 : 12;
      drawBarSafe(scene, ctx, bx, by, bw, bh, barRatio, leveledUp ? 0 : 0.72, 0, leveledUp ? acc.gold : th.mp, '#fff6cc');

      // Single WCAG-safe golden level-up flash right when crossing 100%
      const lvlFlashAge = t - 1.12;
      if (animated && leveledUp && lvlFlashAge >= 0 && lvlFlashAge < 0.20) {
        const fa = (1 - lvlFlashAge / 0.20) * 0.55;
        ctx.fillStyle = `rgba(255,248,200,${fa.toFixed(3)})`;
        ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      }

      // LEVEL UP badge + stat delta gains
      const badgeY = Math.min(xp.y + xp.h - 11, by + bh + (portrait ? 16 : Math.min(20, Math.max(15, Math.round((xp.y + xp.h - (by + bh)) * 0.56)))));
      if (leveledUp) {
        ctx.textAlign = 'left';
        ctx.font = `900 ${portrait ? 10.5 : 11.5}px ${FONT_STACK}`;
        ctx.fillStyle = acc.gold;
        ctx.fillText('★ LEVEL UP!', xp.x + 12, badgeY);

        ctx.textAlign = 'right';
        ctx.font = `800 ${portrait ? 9.5 : 10}px ${FONT_STACK}`;
        ctx.fillStyle = acc.up;
        ctx.fillText(clipText(ctx, '攻+4  血+20  暴+2%', xp.w - 112), xp.x + xp.w - 12, badgeY);
      } else {
        ctx.textAlign = 'left';
        ctx.font = `700 10px ${FONT_STACK}`;
        ctx.fillStyle = th.muted;
        ctx.fillText(`距升级还差 ${Math.max(0, Math.round((1 - xpTotal) * 400))} XP`, xp.x + 12, badgeY);
      }

      // ---------- BEAT 4 (1.40s+): Staggered 3 Loot Card Flip Reveal ----------
      drawPanelSafe(scene, ctx, lp.x, lp.y, lp.w, lp.h, 'normal');

      ctx.textAlign = 'left';
      ctx.font = `900 ${portrait ? 11 : 12}px ${FONT_STACK}`;
      ctx.fillStyle = th.text;
      ctx.fillText('战利品翻牌 · 3 件稀有掉落', lp.x + 12, lp.y + 21);

      ctx.textAlign = 'right';
      ctx.font = `800 9.5px ${FONT_STACK}`;
      ctx.fillStyle = th.muted;
      ctx.fillText('[→] 焦点检视', lp.x + lp.w - 12, lp.y + 21);

      const showShimmer = animated && !(scene.config && scene.config.shimmerFloat === false);
      for (let i = 0; i < SETTLEMENT_LOOT.length; i++) {
        const card = SETTLEMENT_LOOT[i];
        const rect = layout.cardRects[i];
        const startT = 1.40 + card.delay;
        const flipDur = 0.28;
        const flipProg = settled ? 1 : clamp((t - startT) / flipDur, 0, 1);
        const faceUp = flipProg >= 0.5;
        const scaleX = flipProg <= 0 ? 1 : Math.max(0.06, Math.abs(Math.cos(flipProg * Math.PI)));
        const popSc = clamp(st.cardScales[i].value, 0.84, 1.16);
        const isFocus = i === st.focusCard;

        ctx.save();
        const ccx = rect.x + rect.w / 2;
        const ccy = rect.y + rect.h / 2;
        ctx.translate(snapPx(scene, ccx), snapPx(scene, ccy));
        ctx.scale(scaleX * (faceUp ? popSc : 0.96), faceUp ? popSc : 0.96);
        ctx.translate(-ccx, -ccy);

        drawSlotSafe(scene, ctx, rect.x, rect.y, rect.w, rect.h, {
          rarityColor: faceUp ? card.rColor : th.borderLo,
          selected: isFocus && faceUp,
          targetHighlight: isFocus && faceUp,
          scale: 1,
        });

        if (!faceUp) {
          // Card Back with pixel rune diamond
          ctx.fillStyle = th.isLight ? 'rgba(138,92,58,0.20)' : 'rgba(102,240,255,0.10)';
          ctx.fillRect(rect.x + 6, rect.y + 6, rect.w - 12, rect.h - 12);
          ctx.font = `900 14px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillStyle = th.borderMid;
          ctx.fillText('❖', ccx, ccy + 5);
        } else {
          // Card Front
          const iconSz = portrait ? Math.min(30, rect.h - 14) : Math.min(32, rect.h - 18);
          const ix = rect.x + 10;
          const iy = rect.y + Math.floor((rect.h - iconSz) / 2);
          drawIconSafe(scene, ctx, card.icon, ix, iy, iconSz);

          const tx = ix + iconSz + 10;
          const maxTw = rect.w - (tx - rect.x) - 10;
          ctx.textAlign = 'left';
          ctx.font = `900 ${portrait ? 12 : 12.5}px ${FONT_STACK}`;
          ctx.fillStyle = th.text;
          ctx.fillText(clipText(ctx, `${card.name} ${card.symbol}`, maxTw), tx, rect.y + Math.round(rect.h * 0.34));

          ctx.font = `800 10px ${FONT_STACK}`;
          ctx.fillStyle = rarityTextColor(card.rarity, card.rColor, th);
          ctx.fillText(`${card.rarity}战利品`, tx, rect.y + Math.round(rect.h * 0.58));

          ctx.font = `700 10px ${FONT_STACK}`;
          ctx.fillStyle = acc.up;
          ctx.fillText(clipText(ctx, card.stat, maxTw), tx, rect.y + Math.round(rect.h * 0.82));

          // Rarity shimmer sweep
          if (showShimmer) {
            const cyc = ((scene.realTime || 0) * 0.52 + i * 0.33) % 1.0;
            if (cyc < 0.28) {
              const prog = cyc / 0.28;
              ctx.save();
              ctx.beginPath();
              ctx.rect(rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8);
              ctx.clip();
              const sx = rect.x - 16 + prog * (rect.w + 36);
              ctx.fillStyle = 'rgba(255,250,220,0.28)';
              ctx.beginPath();
              ctx.moveTo(sx, rect.y);
              ctx.lineTo(sx + 16, rect.y);
              ctx.lineTo(sx, rect.y + rect.h);
              ctx.lineTo(sx - 16, rect.y + rect.h);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }
        }
        ctx.restore();
      }

      // Glide cursor over focused loot card once Beat 4 begins
      if (t >= 1.40 && st.cursorInit) {
        drawGlideCursorSafe(scene, ctx, {
          x: st.cx.value,
          y: st.cy.value,
          w: st.cw.value,
          h: st.ch.value,
        });
      }

      // ---------- FOOTER BAR: Two-Stage Skip UX & Progress ----------
      drawPanelSafe(scene, ctx, fb.x, fb.y, fb.w, fb.h, 'normal');

      const footerMsg = st.skipped
        ? '⚡ 已快进至终态 · 再按一次 [Space] 重播'
        : (settled
          ? '[Space] 再按一次继续 / 重播 · [→] 切换战利品 · [R] 重播'
          : '[Space] 一键跳过动画 · [→] 切换战利品');

      ctx.textAlign = portrait ? 'center' : 'left';
      ctx.font = `800 ${portrait ? 10 : 11}px ${FONT_STACK}`;
      ctx.fillStyle = st.skipped ? acc.gold : (settled ? acc.up : th.text);
      ctx.fillText(
        clipText(ctx, footerMsg, portrait ? fb.w - 16 : fb.w - 132),
        portrait ? fb.x + fb.w / 2 : fb.x + 12,
        fb.y + Math.round(fb.h * 0.64)
      );

      // Right-aligned live timeline progress pill on landscape
      if (!portrait) {
        const pbW = 96;
        const pbH = 8;
        const pbX = fb.x + fb.w - pbW - 12;
        const pbY = fb.y + Math.round((fb.h - pbH) / 2);
        const pRatio = clamp(t / SETTLE_DONE_T, 0, 1);
        drawBarSafe(scene, ctx, pbX, pbY, pbW, pbH, pRatio, 0, 0, settled ? acc.up : acc.gold, '#ffffff');
      }

      ctx.restore();
    },
  };

  // Register both systems screens
  global.PixelUILib.registerScreen('paperdoll', paperdollScreen);
  global.PixelUILib.registerScreen('settlement', settlementScreen);
})(typeof window !== 'undefined' ? window : globalThis);
