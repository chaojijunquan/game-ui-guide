/*
 * pixelui.js —— 单一真源 60Hz 确定性像素动态 UI + 打击感联动演示引擎
 * 同时驱动：
 *   1) demo/pixel-ui-lab.html（在线交互实验室）
 *   2) source-notes/scenes.html -> record_gifs.py（全部演示 GIF）
 *
 * 核心原则：
 *   - 原生 1x 像素九宫格与 16x16 图标预绘缓存（imageSmoothingEnabled=false），缩放边角永不糊边
 *   - 容器/游标/丝带在高清合成层由二阶阻尼弹簧驱动（支持切换「高清丝滑合成」与「严格整像素吸附」）
 *   - 战斗顿帧（hitstop）仅冻结世界层，UI 层严格按真实时间推进
 */
(function (global) {
  'use strict';

  const THEMES = {
    astral: {
      id: 'astral',
      name: '星辉秘典',
      skyTop: '#0c1022',
      skyMid: '#151c38',
      skyBot: '#1f284a',
      groundTop: '#242b47',
      groundBot: '#14182b',
      outline: '#090b14',
      borderHi: '#fff0b8',
      borderMid: '#f3c969',
      borderLo: '#8c6229',
      jewel: '#66f0ff',
      panelBg: '#161b30',
      panelTile: '#1b223b',
      slotBg: '#101425',
      slotHi: '#273154',
      text: '#f5f7ff',
      muted: '#9fb4d6',
      hp: '#ff5d78',
      hpHi: '#ff9eb0',
      ghost: '#ffd166',
      heal: '#7ef29d',
      mp: '#56d8f5',
      mpHi: '#b8f5ff',
      gold: '#ffd670',
      cursor: '#ffe27a',
      ribbonBg: '#251c42',
      ribbonEdge: '#f3c969',
      starColor: '#b9dcff',
      isLight: false,
    },
    obsidian: {
      id: 'obsidian',
      name: '暗金石刻',
      skyTop: '#100f16',
      skyMid: '#1a1822',
      skyBot: '#252130',
      groundTop: '#2c2735',
      groundBot: '#16131c',
      outline: '#09080c',
      borderHi: '#edd093',
      borderMid: '#b58947',
      borderLo: '#573e20',
      jewel: '#d95d67',
      panelBg: '#1d1b24',
      panelTile: '#23202c',
      slotBg: '#131118',
      slotHi: '#342f40',
      text: '#f2e8d2',
      muted: '#b2a6b5',
      hp: '#d64556',
      hpHi: '#f08692',
      ghost: '#f2c179',
      heal: '#6fd18b',
      mp: '#5b9de0',
      mpHi: '#a9d0f5',
      gold: '#e8bd68',
      cursor: '#f2cf7e',
      ribbonBg: '#2b1c26',
      ribbonEdge: '#c99c54',
      starColor: '#c9b7a2',
      isLight: false,
    },
    atelier: {
      id: 'atelier',
      name: '晴空暖木',
      skyTop: '#3e6d9c',
      skyMid: '#689ec7',
      skyBot: '#a5cde3',
      groundTop: '#648f52',
      groundBot: '#426337',
      outline: '#2b1b12',
      borderHi: '#c48f60',
      borderMid: '#8a5c3a',
      borderLo: '#543520',
      jewel: '#5bd178',
      panelBg: '#f4ead5',
      panelTile: '#ebe0c7',
      slotBg: '#dfd0b2',
      slotHi: '#fff7e6',
      text: '#2b1e16',
      muted: '#664d3b',
      hp: '#d94854',
      hpHi: '#f58c95',
      ghost: '#f5b841',
      heal: '#3ca358',
      mp: '#2f8cc4',
      mpHi: '#8ed2f7',
      gold: '#c77d10',
      cursor: '#d96b1f',
      ribbonBg: '#5e3924',
      ribbonEdge: '#f2c96d',
      starColor: '#fff5cf',
      isLight: true,
    },
  };

  const ITEMS = [
    { id: 'sword', name: '星陨古剑', rarity: '传说', rColor: '#ffd166', shape: '★', stat: '攻击 +48 · 暴击 +14%', desc: '挥斩触发星辉余震，顿帧期间 UI 实时回弹', floaty: true },
    { id: 'potion', name: '绯红秘药', rarity: '稀有', rColor: '#ff758f', shape: '◆', stat: '恢复 35 生命', desc: '先显翠绿预览条，主血条 100ms 后轻盈追赶', floaty: false },
    { id: 'grimoire', name: '星辉秘典', rarity: '史诗', rColor: '#b794ff', shape: '✦', stat: '灵力 +32 · 冷却 -12%', desc: '打开面板触发 22ms 对角波纹错峰级联', floaty: true },
    { id: 'shield', name: '龙鳞圣盾', rarity: '史诗', rColor: '#6be3ff', shape: '◈', stat: '格挡 +26 · 护甲 +18', desc: '九宫格四角锁死雕花，任意比例缩放零糊边', floaty: false },
    { id: 'ring', name: '雷鸣指环', rarity: '稀有', rColor: '#72efdd', shape: '◆', stat: '攻速 +18% · 闪避 +6%', desc: '手柄焦点游标按二阶弹簧惯性飞跃定位', floaty: false },
    { id: 'feather', name: '风语圣羽', rarity: '传说', rColor: '#ffd166', shape: '★', stat: '移速 +22% · 轻盈漂浮', desc: '阻尼比 ζ=0.58 欠阻尼微弹，灵动而不拖沓', floaty: true },
    { id: 'gem', name: '月华晶核', rarity: '稀有', rColor: '#a7f070', shape: '◆', stat: '暴伤 +35%', desc: '伤害飘字对象池上限 12，避让重叠不遮主角', floaty: false },
    { id: 'scroll', name: '瞬步卷轴', rarity: '精良', rColor: '#98c1ff', shape: '●', stat: '闪现 120px', desc: '按下 1f 瞬时下沉，松开弹簧过冲 1.08x 回弹', floaty: false },
  ];

  // 16x16 pixel art patterns (clean handcrafted pixel clusters, 1px dark outline + highlights)
  const ICON_MAPS = {
    sword: [
      '............oo..',
      '...........oWWo.',
      '..........oWCCo.',
      '.........oWCCo..',
      '........oWCCo...',
      '.......oWCCo....',
      '......oWCCo.....',
      '....ooWCCo......',
      '...oGGCCo.......',
      '....oGGo........',
      '...oYGGGo.......',
      '..oYYo.oo.......',
      '.oYYo...........',
      '.oGo............',
      '..o.............',
      '................',
    ],
    potion: [
      '......oooo......',
      '.....oGGGGoo....',
      '......oCCo......',
      '......oCCo......',
      '.....oWWWWo.....',
      '....oWWRRRRo....',
      '...oWWRRRRRRo...',
      '...oWRRRRRRRo...',
      '...oWRRWWWRRo...',
      '...oRRRRRRRRo...',
      '...oRRRRRRRRo...',
      '....oRRRRRRo....',
      '.....oRRRRo.....',
      '......oooo......',
      '................',
      '................',
    ],
    grimoire: [
      '...oooooooooo...',
      '..oPPPPPPPPPPo..',
      '..oPWPPPPPPYPo..',
      '..oPWWPPPPYYPo..',
      '..oPWWPGGPYYPo..',
      '..oPWWGGGGYYPo..',
      '..oPWWPGGPYYPo..',
      '..oPWWPPPPYYPo..',
      '..oPWWPPPPYYPo..',
      '..oPWWPPPPYYPo..',
      '..oPPPPPPPPPPo..',
      '..oWWWWWWWWWWo..',
      '..oGGGGGGGGGGoo.',
      '...ooooooooooo..',
      '................',
      '................',
    ],
    shield: [
      '..oooooooooooo..',
      '.oGGGGGGGGGGGGo.',
      '.oGCCCCCCCCCCGo.',
      '.oGCWWCCCCCCCGo.',
      '.oGCWCCGGCCCCGo.',
      '.oGCCCGGGGCCCGo.',
      '.oGCCCGGGGCCCGo.',
      '..oGCCCGCCCCGo..',
      '..oGCCCCCCCCGo..',
      '...oGCCCCCCGo...',
      '....oGCCCCGo....',
      '.....oGCCGo.....',
      '......oGGo......',
      '.......oo.......',
      '................',
      '................',
    ],
    ring: [
      '......oooo......',
      '.....oWWWWo.....',
      '....oWCCCCWo....',
      '.....oCCCCo.....',
      '....ooGGGGoo....',
      '...oGGooooGGo...',
      '..oGGo....oGGo..',
      '..oGo......oGo..',
      '..oGo......oGo..',
      '..oGGo....oGGo..',
      '...oGGo..oGGo...',
      '....oGGGGGGoo...',
      '.....oooooo.....',
      '................',
      '................',
      '................',
    ],
    feather: [
      '...........ooo..',
      '.........ooWWWo.',
      '........oWWYYYo.',
      '.......oWWYYYYo.',
      '......oWWYYGGYo.',
      '.....oWWYYGYYo..',
      '....oWWYYGYYo...',
      '...oWWYYGYYo....',
      '...oWYYGYYo.....',
      '..oWYYGYYo......',
      '..oWYGYYo.......',
      '..oWGGYo........',
      '.oWGo...........',
      '.oGo............',
      '..o.............',
      '................',
    ],
    gem: [
      '......oooo......',
      '.....oWWWWo.....',
      '....oWWEEWWo....',
      '...oWWEEEEWWo...',
      '..oWWEEEEEEWWo..',
      '..oWEEEEEEEEWo..',
      '..oWEEWWWWEEWo..',
      '..oWEEEEEEEEWo..',
      '...oEEEEEEEEo...',
      '....oEEEEEEo....',
      '.....oEEEEo.....',
      '......oEEo......',
      '.......oo.......',
      '................',
      '................',
      '................',
    ],
    scroll: [
      '...oooooooooo...',
      '..oGGWWWWWWGGo..',
      '..oGGWWWWWWGGo..',
      '...ooWWWWWWoo...',
      '....oWWCCWWo....',
      '....oWWWWWWo....',
      '....oWWCCWWo....',
      '....oWWWWWWo....',
      '....oWWCCWWo....',
      '....oWWWWWWo....',
      '...ooWWWWWWoo...',
      '..oGGWWWWWWGGo..',
      '..oGGWWWWWWGGo..',
      '...oooooooooo...',
      '................',
      '................',
    ],
    heart: [
      '................',
      '..oooo....oooo..',
      '.oRRRRo..oRRRRo.',
      'oRWWWRRoORRRRRRo',
      'oRWWWRRRRRRRRRRo',
      'oRRRRRRRRRRRRRRo',
      'oRRRRRRRRRRRRRRo',
      '.oRRRRRRRRRRRRo.',
      '..oRRRRRRRRRRo..',
      '...oRRRRRRRRo...',
      '....oRRRRRRo....',
      '.....oRRRRo.....',
      '......oRRo......',
      '.......oo.......',
      '................',
      '................',
    ],
    coin: [
      '....oooooooo....',
      '...oYYYYYYYYo...',
      '..oYYWWWWWWYYo..',
      '..oYWWGGGGWWYo..',
      '.oYYWGGYYGGWYYo.',
      '.oYYWGGYYGGWYYo.',
      '.oYYWGGYYGGWYYo.',
      '.oYYWGGYYGGWYYo.',
      '.oYYWGGYYGGWYYo.',
      '..oYWWGGGGWWYo..',
      '..oYYGGGGGGYYo..',
      '...oYYYYYYYYo...',
      '....oooooooo....',
      '................',
      '................',
      '................',
    ],
  };

  const ICON_COLORS = {
    o: '#0c0e18',
    W: '#fff9e6',
    C: '#68e8ff',
    G: '#d49a3a',
    Y: '#ffe078',
    R: '#ff5272',
    P: '#7b5cd6',
    E: '#73f08a',
  };

  class Spring {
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
      const h = Math.min(Math.max(dt, 0), 0.05);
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

  function makeOffscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // Build cached 24x24 pixel-art 9-slice panel source (corners = 7px locked)
  function buildNineSliceSprite(theme, variant = 'panel') {
    const c = makeOffscreen(24, 24);
    const g = c.getContext('2d');
    const bg = variant === 'slot' ? theme.slotBg : theme.panelBg;
    const tile = variant === 'slot' ? theme.slotHi : theme.panelTile;

    // Outer 1px outline with 1px chamfered corners
    g.fillStyle = theme.outline;
    g.fillRect(1, 0, 22, 24);
    g.fillRect(0, 1, 24, 22);

    // Main border ring
    g.fillStyle = theme.borderMid;
    g.fillRect(2, 1, 20, 22);
    g.fillRect(1, 2, 22, 20);

    // 1px top/left specular highlight bevel
    g.fillStyle = theme.borderHi;
    g.fillRect(2, 1, 20, 1);
    g.fillRect(1, 2, 1, 19);

    // 1px bottom/right shadow bevel
    g.fillStyle = theme.borderLo;
    g.fillRect(2, 22, 20, 1);
    g.fillRect(22, 2, 1, 20);
    g.fillRect(2, 3, 20, 1); // inner groove shadow

    // Inner fill
    g.fillStyle = bg;
    g.fillRect(3, 3, 18, 18);

    // Subtle 4x4 dithered pixel texture inside center (will be TILED, never stretched!)
    g.fillStyle = tile;
    for (let y = 4; y < 20; y += 2) {
      for (let x = 4; x < 20; x += 2) {
        if (((x + y) >> 1) % 2 === 0) g.fillRect(x, y, 1, 1);
      }
    }

    // Inner dark framing rim
    g.fillStyle = theme.outline;
    g.fillRect(3, 3, 18, 1);
    g.fillRect(3, 20, 18, 1);
    g.fillRect(3, 3, 1, 18);
    g.fillRect(20, 3, 1, 18);

    if (variant === 'panel') {
      // Ornate 3x3 pixel corner filigree + jewel
      const corners = [[2, 2], [19, 2], [2, 19], [19, 19]];
      for (const [cx, cy] of corners) {
        g.fillStyle = theme.borderHi;
        g.fillRect(cx, cy, 3, 3);
        g.fillStyle = theme.borderLo;
        g.fillRect(cx + 2, cy + 2, 1, 1);
        g.fillStyle = theme.jewel;
        g.fillRect(cx + 1, cy + 1, 1, 1);
      }
    }
    return c;
  }

  function buildIconCache() {
    const cache = {};
    for (const [name, rows] of Object.entries(ICON_MAPS)) {
      const c = makeOffscreen(16, 16);
      const g = c.getContext('2d');
      for (let y = 0; y < 16; y++) {
        const row = rows[y];
        for (let x = 0; x < 16; x++) {
          const ch = row[x];
          if (ch !== '.' && ICON_COLORS[ch]) {
            g.fillStyle = ICON_COLORS[ch];
            g.fillRect(x, y, 1, 1);
          }
        }
      }
      cache[name] = c;
    }
    return cache;
  }

  // Draw crisp 9-slice at exact integer pixel scale with corner lock & edge/center tiling
  function drawNineSlice(ctx, sprite, x, y, w, h, pxScale = 2, slice = 7) {
    const sw = sprite.width;
    const sh = sprite.height;
    const cs = slice * pxScale;
    const midSrcW = sw - slice * 2;
    const midSrcH = sh - slice * 2;
    const midTileW = midSrcW * pxScale;
    const midTileH = midSrcH * pxScale;
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iw = Math.max(cs * 2, Math.round(w));
    const ih = Math.max(cs * 2, Math.round(h));

    ctx.imageSmoothingEnabled = false;

    // Center tiled (never stretched!)
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix + cs, iy + cs, iw - cs * 2, ih - cs * 2);
    ctx.clip();
    for (let ty = iy + cs; ty < iy + ih - cs; ty += midTileH) {
      for (let tx = ix + cs; tx < ix + iw - cs; tx += midTileW) {
        ctx.drawImage(sprite, slice, slice, midSrcW, midSrcH, tx, ty, midTileW, midTileH);
      }
    }
    ctx.restore();

    // Top & Bottom edges tiled
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix + cs, iy, iw - cs * 2, ih);
    ctx.clip();
    for (let tx = ix + cs; tx < ix + iw - cs; tx += midTileW) {
      ctx.drawImage(sprite, slice, 0, midSrcW, slice, tx, iy, midTileW, cs);
      ctx.drawImage(sprite, slice, sh - slice, midSrcW, slice, tx, iy + ih - cs, midTileW, cs);
    }
    ctx.restore();

    // Left & Right edges tiled
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy + cs, iw, ih - cs * 2);
    ctx.clip();
    for (let ty = iy + cs; ty < iy + ih - cs; ty += midTileH) {
      ctx.drawImage(sprite, 0, slice, slice, midSrcH, ix, ty, cs, midTileH);
      ctx.drawImage(sprite, sw - slice, slice, slice, midSrcH, ix + iw - cs, ty, cs, midTileH);
    }
    ctx.restore();

    // 4 Locked Corners
    ctx.drawImage(sprite, 0, 0, slice, slice, ix, iy, cs, cs);
    ctx.drawImage(sprite, sw - slice, 0, slice, slice, ix + iw - cs, iy, cs, cs);
    ctx.drawImage(sprite, 0, sh - slice, slice, slice, ix, iy + ih - cs, cs, cs);
    ctx.drawImage(sprite, sw - slice, sh - slice, slice, slice, ix + iw - cs, iy + ih - cs, cs, cs);
  }

  // Synthesize crisp procedural UI + hit SFX via WebAudio (no external files)
  class UISound {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }
    ensure() {
      if (this.muted) return null;
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    play(kind) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (kind === 'cursor') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.045);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.start(now); osc.stop(now + 0.06);
      } else if (kind === 'press') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.05);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.start(now); osc.stop(now + 0.07);
      } else if (kind === 'hit') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now); osc.stop(now + 0.17);
      } else if (kind === 'heal') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.24);
      } else if (kind === 'ribbon') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.06);
        osc.frequency.setValueAtTime(783.99, now + 0.12);
        osc.frequency.setValueAtTime(1046.5, now + 0.18);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.start(now); osc.stop(now + 0.36);
      }
    }
  }

  class PixelUIScene {
    constructor(opts = {}) {
      this.deadMode = Boolean(opts.deadMode);
      this.aspect = opts.aspect || '16:9';
      this.themeId = opts.theme || 'astral';
      this.config = Object.assign({
        spring: true,
        cascade: true,
        glideCursor: true,
        ghostBar: true,
        hitfeelLink: true,
        shimmerFloat: true,
        pixelSnap: false,
        reduceMotion: false,
        showGuides: false,
        omega: 26,
        zeta: 0.58,
        staggerMs: 22,
        ghostHoldMs: 180,
        safeMarginPct: 4.0,
      }, opts.config || {});

      this.icons = buildIconCache();
      this.sprites = {};
      this._ensureSprites();

      this.realTime = 0;
      this.worldTime = 0;
      this.hitstopFrames = 0;
      this.trauma = 0;
      this.knightFlashFrames = 0;
      this.knightAttackTimer = 0;
      this.gargoyleHitTimer = 0;
      this.slashTimer = 0;

      this.hpMax = 100;
      this.hp = 92;
      this.hpGhost = 92;
      this.hpHealPreview = 92;
      this.ghostHoldRemain = 0;
      this.hpFlashFrames = 0;
      this.hpBarShake = new Spring(0, 48, 0.44);
      this.vignetteAlpha = 0;

      this.mp = 76;
      this.goldTarget = 1240;
      this.goldDisplay = 1240;
      this.goldScale = new Spring(1, 34, 0.56);

      this.bagOpen = Boolean(opts.bagOpen);
      this.bagSpring = new Spring(this.bagOpen ? 1 : 0, this.config.omega, this.config.zeta);
      this.bagOpenElapsed = this.bagOpen ? 1.0 : 0;
      this.slotSprings = ITEMS.map(() => new Spring(this.bagOpen ? 1 : 0, this.config.omega + 2, this.config.zeta));
      this.focusIdx = 0;
      this.cursorX = new Spring(0, 34, 0.72);
      this.cursorY = new Spring(0, 34, 0.72);
      this.cursorW = new Spring(48, 34, 0.72);
      this.cursorH = new Spring(48, 34, 0.72);
      this.cursorInitialized = false;
      this.tooltipSpring = new Spring(1, 32, 0.65);

      this.buttons = [
        { id: 'hit', key: 'J', label: '重击', pressFrames: 0, scale: new Spring(1, 38, 0.52) },
        { id: 'heal', key: 'L', label: '秘药', pressFrames: 0, scale: new Spring(1, 38, 0.52) },
        { id: 'bag', key: 'I', label: '背包', pressFrames: 0, scale: new Spring(1, 38, 0.52) },
      ];

      this.ribbon = {
        active: false,
        title: '获得传说圣物 · 星陨古剑',
        subtitle: '+350 星币 · 暴击 +14%',
        timer: 0,
        duration: 2.3,
        width: new Spring(0, 24, 0.56),
        sheen: 0,
      };

      this.damagePool = Array.from({ length: 12 }, () => ({
        active: false, text: '', x: 0, y: 0, vy: 0, life: 0, maxLife: 0.85,
        color: '#ffd166', isCrit: false, scale: new Spring(1, 32, 0.5),
      }));

      this.sparkles = Array.from({ length: 18 }, (_, i) => ({
        x: ((i * 73) % 100) / 100,
        y: ((i * 41) % 62) / 100,
        phase: i * 0.7,
        speed: 0.5 + (i % 4) * 0.25,
      }));
    }

    _ensureSprites() {
      for (const [id, th] of Object.entries(THEMES)) {
        this.sprites[id] = {
          panel: buildNineSliceSprite(th, 'panel'),
          slot: buildNineSliceSprite(th, 'slot'),
        };
      }
    }

    getTheme() {
      return THEMES[this.themeId] || THEMES.astral;
    }

    getCanvasSize() {
      if (this.aspect === '21:9') return { w: 756, h: 324 };
      if (this.aspect === '9:16') return { w: 324, h: 576 };
      return { w: 640, h: 360 };
    }

    applyConfig(patch) {
      Object.assign(this.config, patch);
      for (const s of [this.bagSpring, ...this.slotSprings]) {
        s.omega = this.config.omega;
        s.zeta = this.config.zeta;
      }
    }

    _effectiveMotion() {
      return !this.deadMode && !this.config.reduceMotion;
    }

    triggerHit(dmg = 28, isCrit = true) {
      this._pressButton(0);
      this.knightFlashFrames = 2;
      this.gargoyleHitTimer = 0.25;
      this.slashTimer = 0.22;

      if (!this.deadMode && this.config.hitfeelLink) {
        this.hitstopFrames = isCrit ? 6 : 3;
        this.trauma = Math.min(1, this.trauma + (isCrit ? 0.65 : 0.35));
      } else if (this.deadMode) {
        this.trauma = 0.55; // dead mode shakes EVERYTHING clumsily
      }

      const nextHp = this.hp <= 24 ? 92 : Math.max(12, this.hp - dmg);
      if (nextHp < this.hp) {
        this.hp = nextHp;
        this.hpHealPreview = nextHp;
        if (!this.deadMode && this.config.ghostBar) {
          this.ghostHoldRemain = this._effectiveMotion() ? this.config.ghostHoldMs / 1000 : 0;
          this.hpFlashFrames = isCrit ? 3 : 2;
        } else {
          this.hpGhost = nextHp;
        }
        if (this._effectiveMotion() && this.config.hitfeelLink) {
          this.hpBarShake.impulse(isCrit ? 260 : 150);
          this.vignetteAlpha = 0.65;
        }
        this._spawnDamage(`-${dmg}${isCrit ? '!' : ''}`, isCrit ? '#ffd166' : '#ff6b7a', isCrit);
      } else {
        this.hp = nextHp;
        this.hpGhost = nextHp;
        this.hpHealPreview = nextHp;
      }
    }

    triggerHeal(amount = 35) {
      this._pressButton(1);
      const nextHp = Math.min(this.hpMax, this.hp + amount);
      if (this._effectiveMotion() && this.config.ghostBar) {
        this.hpHealPreview = nextHp;
        this.hp = Math.min(nextHp, this.hp + amount * 0.35);
        this.hpGhost = Math.max(this.hpGhost, this.hp);
      } else {
        this.hp = nextHp;
        this.hpHealPreview = nextHp;
        this.hpGhost = nextHp;
      }
      this._spawnDamage(`+${amount}`, '#7ef29d', false);
    }

    triggerLoot(gold = 350, title = '获得传说圣物 · 星陨古剑', subtitle = '+350 星币 · 暴击 +14%') {
      this.goldTarget += gold;
      if (this._effectiveMotion() && this.config.spring) {
        this.goldScale.impulse(4.8);
      }
      this.ribbon.active = true;
      this.ribbon.title = title;
      this.ribbon.subtitle = subtitle;
      this.ribbon.timer = this.ribbon.duration;
      this.ribbon.sheen = 0;
      this.ribbon.width.omega = Math.max(18, this.config.omega - 2);
      this.ribbon.width.zeta = this.config.zeta;
      this.ribbon.width.target = 1;
      if (!this._effectiveMotion() || !this.config.spring) {
        this.ribbon.width.setImmediate(1);
      }
    }

    toggleBag(forceState) {
      this._pressButton(2);
      const next = typeof forceState === 'boolean' ? forceState : !this.bagOpen;
      this.bagOpen = next;
      this.bagOpenElapsed = 0;
      this.bagSpring.omega = next ? this.config.omega : this.config.omega * 1.45;
      this.bagSpring.zeta = next ? this.config.zeta : Math.min(0.95, this.config.zeta + 0.25);
      this.bagSpring.target = next ? 1 : 0;
      if (!this._effectiveMotion() || !this.config.spring) {
        this.bagSpring.setImmediate(next ? 1 : 0);
        for (const s of this.slotSprings) s.setImmediate(next ? 1 : 0);
      } else if (next) {
        for (const s of this.slotSprings) {
          s.setImmediate(0);
          s.target = 0;
        }
      } else {
        for (const s of this.slotSprings) {
          s.omega = this.config.omega * 1.5;
          s.zeta = 0.9;
          s.target = 0;
        }
      }
    }

    moveFocus(delta) {
      if (!this.bagOpen) this.toggleBag(true);
      this.focusIdx = (this.focusIdx + delta + ITEMS.length) % ITEMS.length;
      if (this._effectiveMotion() && this.config.spring) {
        this.tooltipSpring.setImmediate(0.92);
        this.tooltipSpring.target = 1.0;
        this.tooltipSpring.impulse(1.8);
      } else {
        this.tooltipSpring.setImmediate(1);
      }
    }

    _pressButton(idx) {
      const b = this.buttons[idx];
      if (!b) return;
      b.pressFrames = this.deadMode ? 0 : 4;
      if (this._effectiveMotion() && this.config.spring) {
        b.scale.setImmediate(0.94);
        b.scale.target = 1.0;
        b.scale.impulse(3.2);
      }
    }

    _spawnDamage(text, color, isCrit) {
      let slot = this.damagePool.find((d) => !d.active);
      if (!slot) slot = this.damagePool.reduce((a, b) => (a.life < b.life ? a : b));
      const { w, h } = this.getCanvasSize();
      const spread = ((this.damagePool.indexOf(slot) % 5) - 2) * 14;
      slot.active = true;
      slot.text = text;
      slot.x = Math.round(w * 0.28 + spread);
      slot.y = Math.round(h * 0.50);
      slot.vy = isCrit ? -64 : -46;
      slot.life = isCrit ? 0.92 : 0.72;
      slot.maxLife = slot.life;
      slot.color = color;
      slot.isCrit = isCrit;
      slot.scale.setImmediate(this._effectiveMotion() ? (isCrit ? 1.48 : 1.2) : 1.0);
      slot.scale.target = 1.0;
    }

    _computeLayout() {
      const { w, h } = this.getCanvasSize();
      const sm = this.deadMode ? 0 : Math.round(Math.min(w, h) * (this.config.safeMarginPct / 100));
      const safe = { x: sm, y: sm, w: w - sm * 2, h: h - sm * 2 };
      const portrait = this.aspect === '9:16';

      const hud = portrait
        ? { x: safe.x, y: safe.y, w: safe.w, h: 68 }
        : { x: safe.x, y: safe.y, w: Math.min(246, Math.round(safe.w * 0.42)), h: 68 };

      const actionsW = portrait ? safe.w : 204;
      const actions = portrait
        ? { x: safe.x, y: safe.y + safe.h - 50, w: safe.w, h: 50 }
        : { x: safe.x + safe.w - actionsW, y: safe.y, w: actionsW, h: 68 };

      const bagW = portrait ? safe.w : Math.min(256, Math.round(safe.w * 0.43));
      const bagH = portrait ? 168 : 156;
      const bagX = portrait ? safe.x : Math.round(safe.x + (safe.w - bagW - 216) * 0.5);
      const bagY = portrait ? safe.y + 168 : Math.round(safe.y + safe.h - bagH - 6);
      const bag = { x: bagX, y: bagY, w: bagW, h: bagH };

      const cols = 4;
      const slotSize = portrait ? 48 : 48;
      const gap = 8;
      const gridW = cols * slotSize + (cols - 1) * gap;
      const gx0 = bag.x + Math.round((bag.w - gridW) / 2);
      const gy0 = bag.y + 34;
      const slots = ITEMS.map((_, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        return { x: gx0 + c * (slotSize + gap), y: gy0 + r * (slotSize + gap), w: slotSize, h: slotSize, r, c };
      });

      const tooltip = portrait
        ? { x: safe.x, y: bag.y + bag.h + 10, w: safe.w, h: 112 }
        : { x: bag.x + bag.w + 12, y: bag.y, w: 204, h: bag.h };

      const ribbonW = Math.min(portrait ? safe.w - 8 : 300, safe.w - 16);
      const ribbon = {
        x: Math.round((w - ribbonW) / 2),
        y: portrait ? safe.y + 78 : safe.y + 76,
        w: ribbonW,
        h: 44,
      };

      return { w, h, safe, hud, actions, bag, slots, tooltip, ribbon, portrait };
    }

    step(dt = 1 / 60) {
      const realDt = Math.min(Math.max(dt, 0), 0.05);
      this.realTime += realDt;

      // World simulation freezes during hitstop; UI keeps advancing on realDt!
      if (this.hitstopFrames > 0) {
        this.hitstopFrames -= 1;
      } else {
        this.worldTime += realDt;
        if (this.knightFlashFrames > 0) this.knightFlashFrames -= 1;
        if (this.gargoyleHitTimer > 0) this.gargoyleHitTimer = Math.max(0, this.gargoyleHitTimer - realDt);
        if (this.slashTimer > 0) this.slashTimer = Math.max(0, this.slashTimer - realDt);
      }

      // Trauma decays on realDt
      this.trauma = Math.max(0, this.trauma - 1.55 * realDt);

      // UI Layer: 100% real-time!
      const instant = !this._effectiveMotion() || !this.config.spring;
      if (this.hpFlashFrames > 0) this.hpFlashFrames -= 1;
      if (this.ghostHoldRemain > 1e-3) {
        this.ghostHoldRemain = Math.max(0, this.ghostHoldRemain - realDt);
      } else if (this.hpGhost > this.hp) {
        if (!this._effectiveMotion() || !this.config.ghostBar) {
          this.hpGhost = this.hp;
        } else {
          this.hpGhost += (this.hp - this.hpGhost) * (1 - Math.exp(-8.5 * realDt));
          if (Math.abs(this.hpGhost - this.hp) <= 0.15) this.hpGhost = this.hp;
        }
      }
      if (this.hp < this.hpHealPreview) {
        this.hp += (this.hpHealPreview - this.hp) * (1 - Math.exp(-7.5 * realDt));
        if (Math.abs(this.hpHealPreview - this.hp) <= 0.15) this.hp = this.hpHealPreview;
        this.hpGhost = Math.max(this.hpGhost, this.hp);
      }
      this.hpBarShake.step(realDt, !this._effectiveMotion() || !this.config.hitfeelLink);
      this.vignetteAlpha = Math.max(0, this.vignetteAlpha - 1.8 * realDt);

      // Rolling gold counter
      if (!this._effectiveMotion() || !this.config.spring) {
        this.goldDisplay = this.goldTarget;
      } else {
        this.goldDisplay += (this.goldTarget - this.goldDisplay) * (1 - Math.exp(-11 * realDt));
        if (Math.abs(this.goldTarget - this.goldDisplay) < 0.6) this.goldDisplay = this.goldTarget;
      }
      this.goldScale.step(realDt, instant);

      // Buttons
      for (const b of this.buttons) {
        if (b.pressFrames > 0) b.pressFrames -= 1;
        b.scale.step(realDt, instant);
      }

      // Bag & diagonal staggered cascade (capped <= 180ms!)
      this.bagSpring.step(realDt, instant);
      if (this.bagOpen) {
        this.bagOpenElapsed += realDt;
        const layout = this._computeLayout();
        for (let i = 0; i < this.slotSprings.length; i++) {
          const s = this.slotSprings[i];
          const sl = layout.slots[i];
          const diag = sl.r + sl.c;
          const delaySec = (!this.config.cascade || !this._effectiveMotion())
            ? 0
            : Math.min(diag * this.config.staggerMs, 180) / 1000;
          if (this.bagOpenElapsed >= delaySec) {
            s.target = 1;
          }
          s.step(realDt, instant);
        }

        // Glide cursor tracks focused slot
        const targetSlot = layout.slots[this.focusIdx];
        const snapCursor = !this.cursorInitialized || !this._effectiveMotion() || !this.config.glideCursor;
        if (snapCursor) {
          this.cursorX.setImmediate(targetSlot.x);
          this.cursorY.setImmediate(targetSlot.y);
          this.cursorW.setImmediate(targetSlot.w);
          this.cursorH.setImmediate(targetSlot.h);
          this.cursorInitialized = true;
        } else {
          this.cursorX.target = targetSlot.x;
          this.cursorY.target = targetSlot.y;
          this.cursorW.target = targetSlot.w;
          this.cursorH.target = targetSlot.h;
          this.cursorX.step(realDt, false);
          this.cursorY.step(realDt, false);
          this.cursorW.step(realDt, false);
          this.cursorH.step(realDt, false);
        }
        this.tooltipSpring.step(realDt, instant);
      } else {
        for (const s of this.slotSprings) s.step(realDt, instant);
      }

      // Ribbon banner
      if (this.ribbon.active) {
        this.ribbon.timer -= realDt;
        this.ribbon.sheen = Math.min(1.4, this.ribbon.sheen + realDt * 2.2);
        if (this.ribbon.timer <= 0.25) {
          this.ribbon.width.omega = 36;
          this.ribbon.width.zeta = 0.92;
          this.ribbon.width.target = 0;
        }
        this.ribbon.width.step(realDt, instant);
        if (this.ribbon.timer <= 0 && this.ribbon.width.value <= 0.02) {
          this.ribbon.active = false;
        }
      }

      // Pooled damage numbers
      for (const d of this.damagePool) {
        if (!d.active) continue;
        d.life -= realDt;
        if (d.life <= 1e-3) { d.active = false; continue; }
        d.y += d.vy * realDt;
        d.vy *= Math.exp(-3.4 * realDt);
        d.scale.step(realDt, instant);
      }
    }

    _snap(v) {
      return this.config.pixelSnap ? Math.round(v / 2) * 2 : v;
    }

    render(ctx) {
      const th = this.getTheme();
      const layout = this._computeLayout();
      const { w, h } = layout;

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // World camera shake (trauma^2 * smooth summed sines)
      const shakeAmt = this.trauma * this.trauma;
      const camX = this.deadMode
        ? (Math.sin(this.realTime * 197) * 8 * shakeAmt)
        : (Math.sin(this.realTime * 42) * 7 * shakeAmt);
      const camY = this.deadMode
        ? (Math.cos(this.realTime * 233) * 6 * shakeAmt)
        : (Math.sin(this.realTime * 57) * 5 * shakeAmt);

      // --- 1. WORLD LAYER (shaken by camera trauma) ---
      ctx.save();
      ctx.translate(Math.round(camX), Math.round(camY));
      this._renderWorld(ctx, th, w, h);
      ctx.restore();

      // Dead-mode bug showcase: mistakenly shakes the entire HUD with camera!
      ctx.save();
      if (this.deadMode) {
        ctx.translate(Math.round(camX), Math.round(camY));
      }

      // Subtle directional edge pulse on heavy hit (never full-screen red flash)
      if (!this.deadMode && this.vignetteAlpha > 0.01) {
        const grd = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, w * 0.62);
        grd.addColorStop(0, 'rgba(255,60,90,0)');
        grd.addColorStop(1, `rgba(255,68,96,${(this.vignetteAlpha * 0.34).toFixed(3)})`);
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, w, h);
      }

      // --- 2. HUD LAYER ---
      this._renderHudPlate(ctx, th, layout);
      this._renderActionPlate(ctx, th, layout);

      // Pooled damage numbers
      for (const d of this.damagePool) {
        if (!d.active) continue;
        const alpha = Math.min(1, d.life / 0.28);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(this._snap(d.x), this._snap(d.y));
        const sc = d.scale.value;
        ctx.scale(sc, sc);
        ctx.font = `900 ${d.isCrit ? 19 : 15}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#090b14';
        ctx.strokeText(d.text, 0, 0);
        ctx.fillStyle = d.color;
        ctx.fillText(d.text, 0, 0);
        ctx.restore();
      }

      // --- 3. ETHEREAL RIBBON BANNER ---
      if (this.ribbon.active && this.ribbon.width.value > 0.02) {
        this._renderRibbon(ctx, th, layout);
      }

      // --- 4. STAGGERED CASCADE INVENTORY + TOOLTIP ---
      if (this.bagSpring.value > 0.02) {
        this._renderBagAndTooltip(ctx, th, layout);
      }

      // --- 5. DEBUG GUIDES (Safe Area + 9-Slice + Focus Path) ---
      if (this.config.showGuides) {
        this._renderDebugGuides(ctx, layout);
      }

      ctx.restore();
      ctx.restore();
    }

    _renderWorld(ctx, th, w, h) {
      // Pixel-banded sky gradient
      const bands = 6;
      const skyH = Math.round(h * 0.68);
      for (let i = 0; i < bands; i++) {
        ctx.fillStyle = i < 2 ? th.skyTop : i < 4 ? th.skyMid : th.skyBot;
        ctx.fillRect(0, Math.round((skyH / bands) * i), w, Math.ceil(skyH / bands) + 1);
      }
      // Twinkling pixel stars
      for (const sp of this.sparkles) {
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(this.realTime * sp.speed + sp.phase));
        ctx.fillStyle = th.starColor;
        ctx.globalAlpha = tw * (th.isLight ? 0.55 : 0.75);
        const sx = Math.round(sp.x * w);
        const sy = Math.round(sp.y * h);
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;

      // Ground tiles
      ctx.fillStyle = th.groundTop;
      ctx.fillRect(0, skyH, w, h - skyH);
      ctx.fillStyle = th.groundBot;
      ctx.fillRect(0, skyH + 14, w, h - skyH - 14);
      ctx.fillStyle = th.outline;
      ctx.fillRect(0, skyH, w, 2);

      // Tiny pixel hero (left) vs shadow gargoyle (right) to demonstrate world hitstop vs UI independence
      const baseY = skyH - 2;
      const hx = Math.round(w * 0.24);
      const gx = Math.round(w * 0.72) + (this.gargoyleHitTimer > 0 ? 5 : 0);
      const bob = Math.round(Math.sin(this.worldTime * 4) * 2);

      // Hero pixel silhouette (starlight knight)
      ctx.save();
      ctx.translate(hx, baseY + bob);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(-14, -bob - 2, 28, 5);
      const bodyCol = this.knightFlashFrames > 0 ? '#ffffff' : '#56d8f5';
      const cloakCol = this.knightFlashFrames > 0 ? '#ffffff' : '#3a4f9e';
      ctx.fillStyle = th.outline;
      ctx.fillRect(-10, -34, 20, 32);
      ctx.fillStyle = cloakCol;
      ctx.fillRect(-8, -24, 16, 18);
      ctx.fillStyle = bodyCol;
      ctx.fillRect(-6, -32, 12, 10);
      ctx.fillStyle = '#ffe27a';
      ctx.fillRect(0, -29, 4, 2); // visor
      // Flowing scarf (fluttering on worldTime)
      const flutter = Math.round(Math.sin(this.worldTime * 9) * 2);
      ctx.fillStyle = '#ff6b7a';
      ctx.fillRect(-16, -24 + flutter, 8, 4);
      ctx.fillRect(-22, -22 - flutter, 7, 3);
      ctx.restore();

      // Gargoyle enemy silhouette
      ctx.save();
      ctx.translate(gx, baseY - Math.round(Math.sin(this.worldTime * 3 + 1) * 2));
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(-18, -2, 36, 5);
      ctx.fillStyle = th.outline;
      ctx.fillRect(-14, -40, 28, 38);
      ctx.fillStyle = this.gargoyleHitTimer > 0 ? '#ff9eb0' : '#4a3f6b';
      ctx.fillRect(-12, -38, 24, 34);
      ctx.fillStyle = '#ff5d78';
      ctx.fillRect(-8, -32, 5, 3);
      ctx.fillRect(1, -32, 5, 3);
      ctx.restore();

      // Slash arc during impact
      if (this.slashTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#fff0b8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(hx + 22, baseY - 20, 24, -1.1, 0.9);
        ctx.stroke();
        ctx.restore();
      }

      // Hitstop freeze badge on world stage
      if (this.hitstopFrames > 0 && !this.deadMode) {
        ctx.fillStyle = 'rgba(12,16,34,0.82)';
        ctx.fillRect(Math.round(w * 0.5 - 82), skyH - 28, 164, 22);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.strokeRect(Math.round(w * 0.5 - 82), skyH - 28, 164, 22);
        ctx.fillStyle = '#ffd166';
        ctx.font = '800 11px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`世界顿帧 ${this.hitstopFrames}f · UI 实时驱动`, Math.round(w * 0.5), skyH - 13);
      }
    }

    _drawPanelBox(ctx, th, x, y, w, h, variant = 'panel') {
      if (this.deadMode) {
        ctx.fillStyle = '#3c404d';
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
        ctx.strokeStyle = '#686e7d';
        ctx.lineWidth = 2;
        ctx.strokeRect(Math.round(x) + 1, Math.round(y) + 1, Math.round(w) - 2, Math.round(h) - 2);
      } else {
        drawNineSlice(ctx, this.sprites[th.id][variant], x, y, w, h, 2, 7);
      }
    }

    _renderHudPlate(ctx, th, layout) {
      const { hud } = layout;
      this._drawPanelBox(ctx, th, hud.x, hud.y, hud.w, hud.h, 'panel');

      // Emblem icon
      const ix = hud.x + 12;
      const iy = hud.y + 18;
      ctx.drawImage(this.icons.heart, ix, iy, 28, 28);

      // Bar area (isolated horizontal micro-trauma ONLY on the HP bar, text stays rock-steady!)
      const bx = hud.x + 48;
      const bw = hud.w - 62;
      const by = hud.y + 16;
      const bh = 16;
      const barShake = (!this.deadMode && this.config.hitfeelLink)
        ? Math.max(-5, Math.min(5, this._snap(this.hpBarShake.value * 0.08)))
        : 0;

      ctx.save();
      ctx.translate(barShake, 0);
      // Recessed bar frame
      ctx.fillStyle = th.outline;
      ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = th.slotBg;
      ctx.fillRect(bx, by, bw, bh);

      // Heal preview bar (emerald)
      if (!this.deadMode && this.hpHealPreview > this.hp) {
        ctx.fillStyle = th.heal;
        ctx.fillRect(bx, by, Math.round(bw * (this.hpHealPreview / this.hpMax)), bh);
      }
      // Ghost catch-up bar (amber-white)
      if (!this.deadMode && this.config.ghostBar && this.hpGhost > this.hp) {
        ctx.fillStyle = th.ghost;
        ctx.fillRect(bx, by, Math.round(bw * (this.hpGhost / this.hpMax)), bh);
      }
      // Main HP bar
      const hpW = Math.round(bw * (this.hp / this.hpMax));
      ctx.fillStyle = this.hpFlashFrames > 0 ? '#ffffff' : th.hp;
      ctx.fillRect(bx, by, hpW, bh);
      if (!this.deadMode && hpW > 2) {
        ctx.fillStyle = this.hpFlashFrames > 0 ? '#ffffff' : th.hpHi;
        ctx.fillRect(bx, by + 1, hpW, 3);
      }
      // 2f Flash border
      if (!this.deadMode && this.hpFlashFrames > 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);
      }
      ctx.restore();

      // Rock-steady high-contrast HP numeric readout (NEVER shakes!)
      ctx.font = '800 12px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = this.deadMode ? '#8e94a3' : th.text;
      ctx.fillText(`HP ${Math.round(this.hp)}/${this.hpMax}`, bx + bw, by + 13);

      // MP sub-bar
      const my = by + 24;
      ctx.fillStyle = th.outline;
      ctx.fillRect(bx - 2, my - 2, bw + 4, 12);
      ctx.fillStyle = th.slotBg;
      ctx.fillRect(bx, my, bw, 8);
      const mpW = Math.round(bw * (this.mp / 100));
      ctx.fillStyle = th.mp;
      ctx.fillRect(bx, my, mpW, 8);
      if (!this.deadMode && mpW > 2) {
        ctx.fillStyle = th.mpHi;
        ctx.fillRect(bx, my + 1, mpW, 2);
      }
    }

    _renderActionPlate(ctx, th, layout) {
      const { actions, portrait } = layout;
      this._drawPanelBox(ctx, th, actions.x, actions.y, actions.w, actions.h, 'panel');

      if (!portrait) {
        // Rolling gold counter on top row
        ctx.drawImage(this.icons.coin, actions.x + 12, actions.y + 10, 18, 18);
        ctx.save();
        ctx.translate(actions.x + actions.w - 14, actions.y + 24);
        const gs = this.goldScale.value;
        ctx.scale(gs, gs);
        ctx.font = '900 14px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = this.deadMode ? '#9aa0ad' : th.gold;
        ctx.fillText(`${Math.round(this.goldDisplay)} G`, 0, 0);
        ctx.restore();
      }

      // 3 Tactile pixel buttons (1f sink + overshoot bounce)
      const count = this.buttons.length;
      const pad = 10;
      const gap = 6;
      const bw = Math.floor((actions.w - pad * 2 - gap * (count - 1)) / count);
      const bh = 24;
      const by = portrait ? actions.y + 13 : actions.y + 34;

      for (let i = 0; i < count; i++) {
        const b = this.buttons[i];
        const bx = actions.x + pad + i * (bw + gap);
        const pressed = b.pressFrames > 0;
        const sinkY = pressed ? 2 : 0;

        ctx.save();
        ctx.translate(this._snap(bx + bw / 2), this._snap(by + bh / 2 + sinkY));
        ctx.scale(b.scale.value, b.scale.value);
        const rx = -bw / 2;
        const ry = -bh / 2;
        ctx.fillStyle = th.outline;
        ctx.fillRect(rx - 1, ry - 1, bw + 2, bh + 2);
        ctx.fillStyle = this.deadMode ? '#525766' : (pressed ? th.slotBg : th.slotHi);
        ctx.fillRect(rx, ry, bw, bh);
        if (!this.deadMode) {
          ctx.fillStyle = pressed ? th.borderLo : th.borderHi;
          ctx.fillRect(rx, ry, bw, 2);
          ctx.fillStyle = pressed ? th.borderHi : th.borderLo;
          ctx.fillRect(rx, ry + bh - 2, bw, 2);
        }
        ctx.font = '800 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = this.deadMode ? '#a4aab8' : th.text;
        ctx.fillText(`${b.key} ${b.label}`, 0, 4);
        ctx.restore();
      }
    }

    _renderRibbon(ctx, th, layout) {
      const { ribbon } = layout;
      const frac = Math.max(0, Math.min(1.12, this.ribbon.width.value));
      const rw = Math.round(ribbon.w * frac);
      if (rw < 14) return;
      const rx = Math.round(ribbon.x + (ribbon.w - rw) / 2);
      const ry = ribbon.y;
      const rh = ribbon.h;
      const wave = this._effectiveMotion() ? Math.sin(this.realTime * 6) * 2.5 : 0;

      ctx.save();
      if (!this.deadMode) {
        // Swallowtail fluttering ribbon ends
        ctx.fillStyle = th.ribbonBg;
        ctx.strokeStyle = th.ribbonEdge;
        ctx.lineWidth = 2;
        // Left tail
        ctx.beginPath();
        ctx.moveTo(rx + 6, ry + 6);
        ctx.lineTo(rx - 14, ry + 6 + wave);
        ctx.lineTo(rx - 6, ry + rh / 2 + wave * 0.6);
        ctx.lineTo(rx - 14, ry + rh - 6 + wave);
        ctx.lineTo(rx + 6, ry + rh - 6);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Right tail
        ctx.beginPath();
        ctx.moveTo(rx + rw - 6, ry + 6);
        ctx.lineTo(rx + rw + 14, ry + 6 - wave);
        ctx.lineTo(rx + rw + 6, ry + rh / 2 - wave * 0.6);
        ctx.lineTo(rx + rw + 14, ry + rh - 6 - wave);
        ctx.lineTo(rx + rw - 6, ry + rh - 6);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }

      // Main ribbon body
      ctx.fillStyle = this.deadMode ? '#434754' : th.ribbonBg;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = this.deadMode ? '#707685' : th.ribbonEdge;
      ctx.lineWidth = 2;
      ctx.strokeRect(rx, ry, rw, rh);

      // Diagonal Sheen Sweep shimmer
      if (!this.deadMode && this.config.shimmerFloat && this.ribbon.sheen < 1.2) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx + 2, ry + 2, rw - 4, rh - 4);
        ctx.clip();
        const sx = rx - 40 + this.ribbon.sheen * (rw + 90);
        ctx.fillStyle = 'rgba(255,244,196,0.28)';
        ctx.beginPath();
        ctx.moveTo(sx, ry);
        ctx.lineTo(sx + 26, ry);
        ctx.lineTo(sx + 10, ry + rh);
        ctx.lineTo(sx - 16, ry + rh);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (frac > 0.65) {
        ctx.globalAlpha = Math.min(1, (frac - 0.65) / 0.25);
        ctx.textAlign = 'center';
        ctx.font = '900 13px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = this.deadMode ? '#c8cdd9' : '#fff3c4';
        ctx.fillText(this.ribbon.title, rx + rw / 2, ry + 19);
        ctx.font = '700 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = this.deadMode ? '#8e95a3' : '#9fe7f5';
        ctx.fillText(this.ribbon.subtitle, rx + rw / 2, ry + 35);
      }
      ctx.restore();
    }

    _renderBagAndTooltip(ctx, th, layout) {
      const { bag, slots, tooltip } = layout;
      const p = Math.max(0.01, this.bagSpring.value);

      // Bag main panel (spring scale + lift from center)
      ctx.save();
      const cx = bag.x + bag.w / 2;
      const cy = bag.y + bag.h / 2;
      ctx.translate(this._snap(cx), this._snap(cy + (1 - p) * 14));
      ctx.scale(0.86 + 0.14 * p, 0.86 + 0.14 * p);
      ctx.globalAlpha = Math.min(1, p * 1.4);
      ctx.translate(-cx, -cy);

      this._drawPanelBox(ctx, th, bag.x, bag.y, bag.w, bag.h, 'panel');

      // Title header
      ctx.font = '900 13px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = this.deadMode ? '#9ea5b3' : th.borderMid;
      ctx.fillText('战利品行囊 · 8/16', bag.x + 14, bag.y + 23);

      // 8 Staggered cascade relic slots
      for (let i = 0; i < ITEMS.length; i++) {
        const sl = slots[i];
        const sp = Math.max(0, this.slotSprings[i].value);
        if (sp <= 0.02) continue;
        const item = ITEMS[i];
        const isSel = i === this.focusIdx;
        const floatY = (!this.deadMode && this.config.shimmerFloat && item.floaty && this._effectiveMotion())
          ? Math.sin(this.realTime * 3.1 + i * 1.2) * 1.6
          : 0;

        ctx.save();
        const scx = sl.x + sl.w / 2;
        const scy = sl.y + sl.h / 2;
        ctx.translate(this._snap(scx), this._snap(scy + (1 - sp) * 10));
        ctx.scale(0.72 + 0.28 * sp, 0.72 + 0.28 * sp);
        ctx.globalAlpha = Math.min(1, sp * 1.4);
        ctx.translate(-scx, -scy);

        this._drawPanelBox(ctx, th, sl.x, sl.y, sl.w, sl.h, 'slot');

        // Rarity subtle bottom glow line + shape marker (colorblind accessible)
        if (!this.deadMode) {
          ctx.fillStyle = item.rColor;
          ctx.fillRect(sl.x + 8, sl.y + sl.h - 6, sl.w - 16, 2);
        }

        // Crisp 16x16 pixel icon drawn at 2x (32x32)
        ctx.drawImage(this.icons[item.id], Math.round(sl.x + 8), Math.round(sl.y + 7 + floatY), 32, 32);

        // Periodic diagonal sheen on legendary items
        if (!this.deadMode && this.config.shimmerFloat && item.floaty && this._effectiveMotion()) {
          const cycle = (this.realTime * 0.6 + i * 0.37) % 1.0;
          if (cycle < 0.28) {
            const prog = cycle / 0.28;
            ctx.save();
            ctx.beginPath();
            ctx.rect(sl.x + 5, sl.y + 5, sl.w - 10, sl.h - 10);
            ctx.clip();
            const sx = sl.x - 12 + prog * (sl.w + 26);
            ctx.fillStyle = 'rgba(255,250,220,0.32)';
            ctx.beginPath();
            ctx.moveTo(sx, sl.y);
            ctx.lineTo(sx + 10, sl.y);
            ctx.lineTo(sx - 2, sl.y + sl.h);
            ctx.lineTo(sx - 12, sl.y + sl.h);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }

        // Dead mode ugly flat focus rectangle
        if (this.deadMode && isSel) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(sl.x + 1, sl.y + 1, sl.w - 2, sl.h - 2);
        }
        ctx.restore();
      }

      // --- GLIDE FOCUS CURSOR (spring-gliding luminous corner brackets, transparent center!) ---
      if (!this.deadMode && this.cursorInitialized) {
        const pad = this._effectiveMotion() ? 2 + Math.sin(this.realTime * 5.2) * 1.6 : 2;
        const fx = this._snap(this.cursorX.value - pad);
        const fy = this._snap(this.cursorY.value - pad);
        const fw = this._snap(this.cursorW.value + pad * 2);
        const fh = this._snap(this.cursorH.value + pad * 2);
        const leg = 10;
        ctx.fillStyle = th.outline;
        // 4 pixel brackets with dark halo + bright golden core
        const drawCorner = (x0, y0, dx, dy) => {
          ctx.fillStyle = th.outline;
          ctx.fillRect(x0 - 1, y0 - 1, dx * leg + 2, 5);
          ctx.fillRect(x0 - 1, y0 - 1, 5, dy * leg + 2);
          ctx.fillStyle = th.cursor;
          ctx.fillRect(x0, y0, dx * leg, 3);
          ctx.fillRect(x0, y0, 3, dy * leg);
        };
        drawCorner(fx, fy, 1, 1);
        drawCorner(fx + fw - 3, fy, -1, 1);
        drawCorner(fx, fy + fh - 3, 1, -1);
        drawCorner(fx + fw - 3, fy + fh - 3, -1, -1);
      }

      ctx.restore();

      // --- ORIGIN-ANCHORED TOOLTIP ---
      const item = ITEMS[this.focusIdx];
      const tp = Math.max(0.01, this.tooltipSpring.value);
      ctx.save();
      const tx = tooltip.x + tooltip.w / 2;
      const ty = tooltip.y + tooltip.h / 2;
      ctx.translate(this._snap(tx), this._snap(ty + (1 - p) * 14));
      ctx.scale((0.86 + 0.14 * p) * tp, (0.86 + 0.14 * p) * tp);
      ctx.globalAlpha = Math.min(1, p * 1.4);
      ctx.translate(-tx, -ty);

      this._drawPanelBox(ctx, th, tooltip.x, tooltip.y, tooltip.w, tooltip.h, 'panel');

      // Item icon + title + shape+color rarity badge
      ctx.drawImage(this.icons[item.id], tooltip.x + 12, tooltip.y + 14, 32, 32);
      ctx.textAlign = 'left';
      ctx.font = '900 14px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = this.deadMode ? '#a8aebd' : th.text;
      ctx.fillText(item.name, tooltip.x + 52, tooltip.y + 28);

      ctx.font = '800 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = this.deadMode ? '#8e94a3' : (th.isLight ? th.borderLo : item.rColor);
      ctx.fillText(`${item.shape} ${item.rarity}`, tooltip.x + 52, tooltip.y + 45);

      // Divider
      ctx.fillStyle = this.deadMode ? '#606675' : th.borderLo;
      ctx.fillRect(tooltip.x + 12, tooltip.y + 54, tooltip.w - 24, 1);

      // Stat line
      ctx.font = '800 12px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = this.deadMode ? '#9ea4b2' : (th.isLight ? '#235e34' : '#a7f070');
      ctx.fillText(item.stat, tooltip.x + 14, tooltip.y + 74);

      // Wrapped description (manual clean Chinese wrap)
      ctx.font = '500 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = this.deadMode ? '#7e8594' : th.muted;
      const chars = Array.from(item.desc);
      const maxPerLine = layout.portrait ? 22 : 14;
      let lineY = tooltip.y + 94;
      for (let k = 0; k < chars.length; k += maxPerLine) {
        ctx.fillText(chars.slice(k, k + maxPerLine).join(''), tooltip.x + 14, lineY);
        lineY += 16;
      }
      ctx.restore();
    }

    _renderDebugGuides(ctx, layout) {
      const { safe, hud, bag } = layout;
      ctx.save();
      // Cyan dashed safe-area rectangle
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#5ce1e6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(safe.x + 0.5, safe.y + 0.5, safe.w - 1, safe.h - 1);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(14,16,29,0.85)';
      ctx.fillRect(safe.x + 4, safe.y + safe.h - 18, 126, 15);
      ctx.fillStyle = '#5ce1e6';
      ctx.font = '700 10px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`SAFE AREA (${this.config.safeMarginPct.toFixed(1)}%)`, safe.x + 8, safe.y + safe.h - 7);

      // 9-slice corner lines on HUD plate
      const cs = 14;
      ctx.strokeStyle = 'rgba(255,209,102,0.75)';
      ctx.lineWidth = 1;
      for (const box of [hud, ...(this.bagOpen ? [bag] : [])]) {
        ctx.beginPath();
        ctx.moveTo(box.x + cs, box.y); ctx.lineTo(box.x + cs, box.y + box.h);
        ctx.moveTo(box.x + box.w - cs, box.y); ctx.lineTo(box.x + box.w - cs, box.y + box.h);
        ctx.moveTo(box.x, box.y + cs); ctx.lineTo(box.x + box.w, box.y + cs);
        ctx.moveTo(box.x, box.y + box.h - cs); ctx.lineTo(box.x + box.w, box.y + box.h - cs);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  global.PixelUILib = { THEMES, ITEMS, Spring, PixelUIScene, UISound, drawNineSlice, buildNineSliceSprite };
})(window);
