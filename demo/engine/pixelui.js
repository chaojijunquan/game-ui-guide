/*
 * pixelui.js —— 单一真源 60Hz 确定性「精美像素动态 UI × 打击感七通道战斗」融合引擎
 * 同时驱动：
 *   1) demo/pixel-ui-lab.html（在线交互实验室）
 *   2) source-notes/scenes.html -> record_gifs.py（全部演示 GIF）
 *
 * 融合架构：
 *   - 世界战斗层（遵循 game-hit-feel-brief / game-hit-feel-add，改编自同作者 game-hit-feel-guide）：
 *     纯软件像素帧缓冲 FB + 自动描边角色 Mask（像素骑士 vs 披甲巨兽）+ 轻/重/终结三档与巨兽反击：
 *     新月刀光、1-3f 闪白（WCAG ≤3/s）、分级顿帧 2f/6f/10f/5f（1s ≤18f 预算）、顿帧后顺向击退与撞墙反弹、
 *     挤压拉伸、火花/碎块/冲击环/扬尘粒子、8f 输入缓冲、终结技黑边与放射线、trauma² 平滑震屏。
 *   - 界面表现层（UIDirector，遵循 game-ui-add）：
 *     原生 1x 九宫格锁角平铺与 16x16 图标 + 高清二阶阻尼弹簧合成、左上骑士/右上巨兽双残影血条（180ms 停滞跨过顿帧）、
 *     仅抖血槽局部微冲量、弹簧连击徽章、燕尾丝带横幅、22ms 对角错峰级联背包、四角流金追赶游标。
 *     顿帧冻结世界模拟，但 UI 层与输入缓冲严格按真实时间推进。
 */
(function (global) {
  'use strict';

  global.PixelUILib = global.PixelUILib || {};
  global.PixelUILib._screenDefs = global.PixelUILib._screenDefs || {};
  global.PixelUILib.registerScreen = global.PixelUILib.registerScreen || function (id, def) {
    global.PixelUILib._screenDefs[id] = def;
  };

  // ==================== 1. 像素 UI 主题色板与物品数据 ====================
  const THEMES = {
    astral: {
      id: 'astral', name: '像素奇幻', styleFamily: 'pixel',
      outline: '#090b14', borderHi: '#fff0b8', borderMid: '#f3c969', borderLo: '#8c6229', jewel: '#66f0ff',
      panelBg: '#161b30', panelTile: '#1b223b', slotBg: '#101425', slotHi: '#273154',
      text: '#f5f7ff', muted: '#9fb4d6',
      hp: '#ff5d78', hpHi: '#ff9eb0', bossHp: '#ef476f', bossHpHi: '#ff8fab',
      ghost: '#ffd166', heal: '#7ef29d', mp: '#56d8f5', mpHi: '#b8f5ff',
      gold: '#ffd670', cursor: '#ffe27a', ribbonBg: '#251c42', ribbonEdge: '#f3c969',
      isLight: false, bgMode: 'astral',
    },
    minimal: {
      id: 'minimal', name: '极简战术', styleFamily: 'minimal',
      outline: '#070a0f', borderHi: '#8be9fd', borderMid: '#45b7d1', borderLo: '#26364a', jewel: '#38e8ff',
      panelBg: '#121822', panelTile: '#18212e', slotBg: '#0c1118', slotHi: '#1f2b3b',
      text: '#f0f6fc', muted: '#9db4cc',
      hp: '#ff5c72', hpHi: '#ff9aa8', bossHp: '#e8485e', bossHpHi: '#ff8a99',
      ghost: '#ffd166', heal: '#4be38e', mp: '#38d2f0', mpHi: '#a6f0ff',
      gold: '#f5cc67', cursor: '#38e8ff', ribbonBg: '#152233', ribbonEdge: '#45b7d1',
      isLight: false, bgMode: 'astral',
    },
    pop: {
      id: 'pop', name: '波普斜切', styleFamily: 'pop',
      outline: '#05060a', borderHi: '#ffe600', borderMid: '#ff3355', borderLo: '#8c142a', jewel: '#ffe600',
      panelBg: '#141724', panelTile: '#1d2133', slotBg: '#0d0f18', slotHi: '#282d44',
      text: '#ffffff', muted: '#c8d0e4',
      hp: '#ff3355', hpHi: '#ff8599', bossHp: '#ff2448', bossHpHi: '#ff7a90',
      ghost: '#ffe600', heal: '#39f28c', mp: '#26d9ff', mpHi: '#9ef0ff',
      gold: '#ffe600', cursor: '#ffe600', ribbonBg: '#260d17', ribbonEdge: '#ffe600',
      isLight: false, bgMode: 'obsidian',
    },
    juicy: {
      id: 'juicy', name: '糖果圆角', styleFamily: 'juicy',
      outline: '#0c1833', borderHi: '#9cf2ff', borderMid: '#3ec7ff', borderLo: '#102042', jewel: '#ffba24',
      panelBg: '#1b315e', panelTile: '#234078', slotBg: '#132447', slotHi: '#2d4f91',
      text: '#ffffff', muted: '#b5d6ff',
      hp: '#ff5978', hpHi: '#ff9fb2', bossHp: '#ff4769', bossHpHi: '#ff8fa3',
      ghost: '#ffd93d', heal: '#4ae879', mp: '#33d6ff', mpHi: '#a8f0ff',
      gold: '#ffd43b', cursor: '#ffd93d', ribbonBg: '#273c78', ribbonEdge: '#ffba24',
      isLight: false, bgMode: 'atelier',
    },
    scifi: {
      id: 'scifi', name: '科幻全息', styleFamily: 'scifi',
      outline: '#03080d', borderHi: '#85f8ff', borderMid: '#3cf2ff', borderLo: '#135c73', jewel: '#ffaa2b',
      panelBg: '#0b1622', panelTile: '#102233', slotBg: '#071019', slotHi: '#152e45',
      text: '#e8fbff', muted: '#8ccad9',
      hp: '#ff526b', hpHi: '#ff94a4', bossHp: '#ff3b5c', bossHpHi: '#ff8298',
      ghost: '#ffaa2b', heal: '#3cf29c', mp: '#3cf2ff', mpHi: '#b3fcff',
      gold: '#ffbe42', cursor: '#3cf2ff', ribbonBg: '#0d2236', ribbonEdge: '#3cf2ff',
      isLight: false, bgMode: 'astral',
    },
    cozy: {
      id: 'cozy', name: '手绘暖纸', styleFamily: 'cozy',
      outline: '#3a2618', borderHi: '#d4a373', borderMid: '#9c6644', borderLo: '#5c3a21', jewel: '#c4553d',
      panelBg: '#f6efe0', panelTile: '#ede3cc', slotBg: '#e4d6ba', slotHi: '#fdf8ec',
      text: '#2e1d12', muted: '#634632',
      hp: '#c9434e', hpHi: '#eb838c', bossHp: '#b53641', bossHpHi: '#e0727c',
      ghost: '#e09f2d', heal: '#368a4c', mp: '#2a78ab', mpHi: '#7cc2eb',
      gold: '#a66208', cursor: '#c4553d', ribbonBg: '#5e3924', ribbonEdge: '#e6b85c',
      isLight: true, bgMode: 'atelier',
    },
    obsidian: {
      id: 'obsidian', name: '暗黑哥特', styleFamily: 'gothic',
      outline: '#09080c', borderHi: '#edd093', borderMid: '#b58947', borderLo: '#4a351b', jewel: '#d95d67',
      panelBg: '#1a1822', panelTile: '#23202d', slotBg: '#121018', slotHi: '#302b3d',
      text: '#f2e8d2', muted: '#b5a8b8',
      hp: '#d64556', hpHi: '#f08692', bossHp: '#c93b4b', bossHpHi: '#eb7a87',
      ghost: '#f2c179', heal: '#6fd18b', mp: '#5b9de0', mpHi: '#a9d0f5',
      gold: '#e8bd68', cursor: '#f2cf7e', ribbonBg: '#2b1c26', ribbonEdge: '#c99c54',
      isLight: false, bgMode: 'obsidian',
    },
    anime: {
      id: 'anime', name: '二次元玻璃', styleFamily: 'anime',
      outline: '#080c1a', borderHi: '#8ff2ff', borderMid: '#56c8f5', borderLo: '#263866', jewel: '#ffd670',
      panelBg: '#141c33', panelTile: '#1b2645', slotBg: '#0e1426', slotHi: '#24335c',
      text: '#f4f7ff', muted: '#a6bce0',
      hp: '#ff5d84', hpHi: '#ff9fb8', bossHp: '#f0436f', bossHpHi: '#ff8aa8',
      ghost: '#ffd670', heal: '#62f0a8', mp: '#5ee6ff', mpHi: '#bdf7ff',
      gold: '#ffd670', cursor: '#7df2ff', ribbonBg: '#1b2447', ribbonEdge: '#7df2ff',
      isLight: false, bgMode: 'astral',
    },
    atelier: {
      id: 'atelier', name: '晴空暖木', styleFamily: 'pixel',
      outline: '#2b1b12', borderHi: '#c48f60', borderMid: '#8a5c3a', borderLo: '#543520', jewel: '#5bd178',
      panelBg: '#f4ead5', panelTile: '#ebe0c7', slotBg: '#dfd0b2', slotHi: '#fff7e6',
      text: '#2b1e16', muted: '#664d3b',
      hp: '#d94854', hpHi: '#f58c95', bossHp: '#c43e49', bossHpHi: '#ed7e87',
      ghost: '#f5b841', heal: '#3ca358', mp: '#2f8cc4', mpHi: '#8ed2f7',
      gold: '#c77d10', cursor: '#d96b1f', ribbonBg: '#5e3924', ribbonEdge: '#f2c96d',
      isLight: true, bgMode: 'atelier',
    },
  };

  const ITEMS = [
    { id: 'sword', name: '星陨古剑', rarity: '传说', rColor: '#ffd166', shape: '★', stat: '攻击 +48 · 暴击 +14%', desc: '重击触发 6f 顿帧与刀光，UI 残影实时追赶', floaty: true },
    { id: 'potion', name: '绯红秘药', rarity: '稀有', rColor: '#ff758f', shape: '◆', stat: '恢复 35 生命', desc: '先显翠绿预览条，主血条 100ms 后轻盈追赶', floaty: false },
    { id: 'grimoire', name: '星辉秘典', rarity: '史诗', rColor: '#b794ff', shape: '✦', stat: '灵力 +32 · 冷却 -12%', desc: '打开面板触发 22ms 对角波纹错峰级联', floaty: true },
    { id: 'shield', name: '龙鳞圣盾', rarity: '史诗', rColor: '#6be3ff', shape: '◈', stat: '格挡 +26 · 护甲 +18', desc: '九宫格四角锁死雕花，任意比例缩放零糊边', floaty: false },
    { id: 'ring', name: '雷鸣指环', rarity: '稀有', rColor: '#72efdd', shape: '◆', stat: '攻速 +18% · 闪避 +6%', desc: '手柄焦点游标按二阶弹簧惯性飞跃定位', floaty: false },
    { id: 'feather', name: '风语圣羽', rarity: '传说', rColor: '#ffd166', shape: '★', stat: '移速 +22% · 轻盈漂浮', desc: '阻尼比 ζ=0.58 欠阻尼微弹，灵动而不拖沓', floaty: true },
    { id: 'gem', name: '月华晶核', rarity: '稀有', rColor: '#a7f070', shape: '◆', stat: '暴伤 +35%', desc: '伤害飘字对象池上限 12，避让重叠不遮主角', floaty: false },
    { id: 'scroll', name: '瞬步卷轴', rarity: '精良', rColor: '#98c1ff', shape: '●', stat: '闪现 120px', desc: '按下 1f 瞬时下沉，松开弹簧过冲 1.08x 回弹', floaty: false },
  ];

  const ICON_MAPS = {
    sword: ['............oo..', '...........oWWo.', '..........oWCCo.', '.........oWCCo..', '........oWCCo...', '.......oWCCo....', '......oWCCo.....', '....ooWCCo......', '...oGGCCo.......', '....oGGo........', '...oYGGGo.......', '..oYYo.oo.......', '.oYYo...........', '.oGo............', '..o.............', '................'],
    potion: ['......oooo......', '.....oGGGGoo....', '......oCCo......', '......oCCo......', '.....oWWWWo.....', '....oWWRRRRo....', '...oWWRRRRRRo...', '...oWRRRRRRRo...', '...oWRRWWWRRo...', '...oRRRRRRRRo...', '...oRRRRRRRRo...', '....oRRRRRRo....', '.....oRRRRo.....', '......oooo......', '................', '................'],
    grimoire: ['...oooooooooo...', '..oPPPPPPPPPPo..', '..oPWPPPPPPYPo..', '..oPWWPPPPYYPo..', '..oPWWPGGPYYPo..', '..oPWWGGGGYYPo..', '..oPWWPGGPYYPo..', '..oPWWPPPPYYPo..', '..oPWWPPPPYYPo..', '..oPWWPPPPYYPo..', '..oPPPPPPPPPPo..', '..oWWWWWWWWWWo..', '..oGGGGGGGGGGoo.', '...ooooooooooo..', '................', '................'],
    shield: ['..oooooooooooo..', '.oGGGGGGGGGGGGo.', '.oGCCCCCCCCCCGo.', '.oGCWWCCCCCCCGo.', '.oGCWCCGGCCCCGo.', '.oGCCCGGGGCCCGo.', '.oGCCCGGGGCCCGo.', '..oGCCCGCCCCGo..', '..oGCCCCCCCCGo..', '...oGCCCCCCGo...', '....oGCCCCGo....', '.....oGCCGo.....', '......oGGo......', '.......oo.......', '................', '................'],
    ring: ['......oooo......', '.....oWWWWo.....', '....oWCCCCWo....', '.....oCCCCo.....', '....ooGGGGoo....', '...oGGooooGGo...', '..oGGo....oGGo..', '..oGo......oGo..', '..oGo......oGo..', '..oGGo....oGGo..', '...oGGo..oGGo...', '....oGGGGGGoo...', '.....oooooo.....', '................', '................', '................'],
    feather: ['...........ooo..', '.........ooWWWo.', '........oWWYYYo.', '.......oWWYYYYo.', '......oWWYYGGYo.', '.....oWWYYGYYo..', '....oWWYYGYYo...', '...oWWYYGYYo....', '...oWYYGYYo.....', '..oWYYGYYo......', '..oWYGYYo.......', '..oWGGYo........', '.oWGo...........', '.oGo............', '..o.............', '................'],
    gem: ['......oooo......', '.....oWWWWo.....', '....oWWEEWWo....', '...oWWEEEEWWo...', '..oWWEEEEEEWWo..', '..oWEEEEEEEEWo..', '..oWEEWWWWEEWo..', '..oWEEEEEEEEWo..', '...oEEEEEEEEo...', '....oEEEEEEo....', '.....oEEEEo.....', '......oEEo......', '.......oo.......', '................', '................', '................'],
    scroll: ['...oooooooooo...', '..oGGWWWWWWGGo..', '..oGGWWWWWWGGo..', '...ooWWWWWWoo...', '....oWWCCWWo....', '....oWWWWWWo....', '....oWWCCWWo....', '....oWWWWWWo....', '....oWWCCWWo....', '....oWWWWWWo....', '...ooWWWWWWoo...', '..oGGWWWWWWGGo..', '..oGGWWWWWWGGo..', '...oooooooooo...', '................', '................'],
    heart: ['................', '..oooo....oooo..', '.oRRRRo..oRRRRo.', 'oRWWWRRoORRRRRRo', 'oRWWWRRRRRRRRRRo', 'oRRRRRRRRRRRRRRo', 'oRRRRRRRRRRRRRRo', '.oRRRRRRRRRRRRo.', '..oRRRRRRRRRRo..', '...oRRRRRRRRo...', '....oRRRRRRo....', '.....oRRRRo.....', '......oRRo......', '.......oo.......', '................', '................'],
    skull: ['....oooooooo....', '..ooWWWWWWWWoo..', '.oWWWWWWWWWWWWo.', '.oWWWWWWWWWWWWo.', '.oWWoooWWoooWWo.', '.oWWoRoWWoRoWWo.', '.oWWoooWWoooWWo.', '.oWWWWWWooWWWWo.', '..oWWWWWWWWWWo..', '...oWWoWWoWWo...', '...oWWoWWoWWo...', '....oooooooo....', '................', '................', '................', '................'],
    coin: ['....oooooooo....', '...oYYYYYYYYo...', '..oYYWWWWWWYYo..', '..oYWWGGGGWWYo..', '.oYYWGGYYGGWYYo.', '.oYYWGGYYGGWYYo.', '.oYYWGGYYGGWYYo.', '.oYYWGGYYGGWYYo.', '.oYYWGGYYGGWYYo.', '..oYWWGGGGWWYo..', '..oYYGGGGGGYYo..', '...oYYYYYYYYo...', '....oooooooo....', '................', '................', '................'],
    helm: ['......oooo......', '....ooSSSSoo....', '...oSSWWWWSSo...', '..oSWWSSSSSSSo..', '..oSSSSSSSSSSo..', '..oSSooooooSSo..', '..oSSoCCCCoSSo..', '..oSSooGGooSSo..', '..oSSSGGGGSSSo..', '...oSSSSSSSSo...', '...oSSoSSoSSo...', '....ooo..ooo....', '................', '................', '................', '................'],
    armor: ['...oooo..oooo...', '..oSSSSooSSSSo..', '.oSWWSSSSSSWWSo.', '.oSSDDDDDDDDSSo.', '..ooDDGGGGDDoo..', '...oDDGYYGDDoo..', '...oDDDDDDDDoo..', '...oDDWWWWDDoo..', '...oDDDDDDDDoo..', '...oGGDDDDGGoo..', '...oGGGGGGGGoo..', '....oDDDDDDo....', '.....oooooo.....', '................', '................', '................'],
    cape: ['.....oooooo.....', '....oGGGGGGoo...', '...oGRRRRRRGo...', '..oRRRRRRRRRRo..', '..oRRWRRRRRRRo..', '.oRRWRRRRRRRRRo.', '.oRRRRRRRRRRRRo.', '.oRRRRRRPPRRRRo.', '.oRRRRRPPPPRRRo.', '.oRRRRPPPPPRRRo.', '.oRRRoPPPPoRRRo.', '.oRRo.oPPo.oRRo.', '..oo...oo...oo..', '................', '................', '................'],
    gloves: ['......oooo......', '.....oBBBBoo....', '....oBLLLLBBo...', '...oBLWWLLBBo...', '..oBBLLLLLLBBo..', '..oBLLLLLLLBBo..', '..oBBLBBBBBBBo..', '...oBBGGGGGBo...', '...oBGYYYYGBo...', '...oBGGGGGGBo...', '....oooooooo....', '................', '................', '................', '................', '................'],
    boots: ['.....oooooo.....', '....oBBBBBBoo...', '....oBWWWWBBo...', '....oBLLLLBBo...', '....oBGGGGGBo...', '....oBLLLLBBo...', '...oBBLLLLBBo...', '..oBBLLLLLLBBo..', '.oBBLLLLLLLLBBo.', '.oBGGGGGGGGGBBo.', '.oBBBBBBBBBBBBo.', '..oooooooooooo..', '................', '................', '................', '................'],
    bow: ['.......ooo......', '.....ooLLLo.....', '....oLLWWLo.....', '...oLLoo..o.....', '..oLLo....o.....', '..oLo.....o.....', '.oLLo....oCo....', '.oGGo...oCWCo...', '.oLLo....oCo....', '..oLo.....o.....', '..oLLo....o.....', '...oLLoo..o.....', '....oLLWWLo.....', '.....ooLLLo.....', '.......ooo......', '................'],
    staff: ['.........oooo...', '........oCCCCo..', '.......oCWWWWCo.', '.......oCWCCWCo.', '........oCCCCo..', '.......ooGGGGoo.', '......oGGoGGoo..', '.....oBBo.oo....', '....oBBo........', '...oBBo.........', '..oBBo..........', '.oBBo...........', '.oGo............', '..o.............', '................', '................'],
    relic: ['......oooo......', '.....oGGGGoo....', '....oGYWWYGoo...', '...oGYCCCCYGo...', '..oGYCWWWWCYGo..', '..oGYCWCCWCYGo..', '..oGYCCCCCCYGo..', '...oGYYYYYYGo...', '....oGGGGGGoo...', '.....ooGGoo.....', '......oGGo......', '.....oYGGYo.....', '......oooo......', '................', '................', '................'],
    chest: ['................', '..oooooooooooo..', '.oBBBBBBBBBBBBo.', '.oBLLLLLLLLLLBo.', '.oBGGGGGGGGGGBo.', '.oBBBBGYYGBBBBo.', '.oGGGGYYYYGGGGo.', '.oBBBBGYYGBBBBo.', '.oBBBBGGGGGBBBo.', '.oBLLLLLLLLLLBo.', '.oBBBBBBBBBBBBo.', '.oGGGGGGGGGGGGo.', '..oooooooooooo..', '................', '................', '................'],
    npc: ['....oooooooo....', '...oPPPPPPPPo...', '..oPPWWWWWWPPo..', '..oPWLLLLLLWPo..', '..oPLoLLLLoLPo..', '..oPLLLLLLLLPo..', '...oPPLLLLPPo...', '..ooGGGGGGGGoo..', '.oGGDDDDDDDDGGo.', '.oGDDWWWWWWDDGo.', '.oGDDDDDDDDDDGo.', '.oGDDDDDDDDDDGo.', '..oooooooooooo..', '................', '................', '................'],
    map: ['................', '..oooooooooooo..', '.oWWLLLLLLLLWWo.', '.oWLLTTTTTTLLWo.', '.oWLTTWWWWTTLWo.', '.oWLTTWWRWTTLWo.', '.oWLTTWRRRTTLWo.', '.oWLTWWWRWWTLWo.', '.oWLLTTCCCTLLWo.', '.oWLLLCCCCLLLWo.', '.oWWLLLLLLLLWWo.', '..oooooooooooo..', '................', '................', '................', '................'],
    trophy: ['...oooooooooo...', '..oYYYYYYYYYYo..', '.oGYWWWWWWWWYGo.', '.oGYWWYYYYWWYGo.', '.oGGYYYYYYYYGGo.', '..ooGYYYYYYGoo..', '....oGGYYGGo....', '.....oGYYGo.....', '.....oGYYGo.....', '....oGGYYGGo....', '...oGYYYYYYGo...', '..oGGGGGGGGGGoo.', '..oooooooooooo..', '................', '................', '................'],
    play: ['................', '...ooo..........', '...oEEoo........', '...oEWWEEo......', '...oEWWWWEEo....', '...oEWWWWWWEEo..', '...oEWWWWWWWEEo.', '...oEWWWWWWWWEEo', '...oEWWWWWWWEEo.', '...oEWWWWWWEEo..', '...oEWWWWEEo....', '...oEWWEEo......', '...oEEoo........', '...ooo..........', '................', '................'],
    ad: ['................', '.oooooooooooooo.', 'oGGGGGGGGGGGGGGo', 'oGYYoGGYYoGGYYGo', 'oGooooooooooooGo', 'oGDDDDDDDDDDDDGo', 'oGDDDDWWDDDDDDGo', 'oGDDDDWWWWDDDDGo', 'oGDDDDWWWWWDDDGo', 'oGDDDDWWWWDDDDGo', 'oGDDDDWWDDDDDDGo', 'oGDDDDDDDDDDDDGo', 'oGGGGGGGGGGGGGGo', '.oooooooooooooo.', '................', '................'],
    crown: ['................', '................', '..oo...oo...oo..', '.oYYo.oYYo.oYYo.', '.oYWooYWWYooWYo.', '.oYWWWWWWWWWWYo.', '.oYYRYYCCYYRYYo.', '.oYYYYYYYYYYYYo.', '.oGGGGGGGGGGGGo.', '..oGYYYYYYYYGo..', '..oGGGGGGGGGGoo.', '..oooooooooooo..', '................', '................', '................', '................'],
    star: ['.......oo.......', '......oYYo......', '.....oYWWYo.....', '.....oYWWYo.....', '.ooooYWWWWYoooo.', 'oYYYYWWWWWWYYYYo', '.oYYWWWWWWWWYYo.', '..oYYWWWWWWYYo..', '...oYYWWWWYYo...', '..oYYWWooWWYYo..', '..oYWWo..oWWYo..', '.oYYoo....ooYYo.', '.ooo........ooo.', '................', '................', '................'],
    lightning: ['........oooo....', '.......oYYYo....', '......oYWWYo....', '.....oYWWYo.....', '....oYWWYo......', '...oYWWYYYYoo...', '..oYWWWWWWWWYo..', '..ooYYYYWWYYo...', '......oYWWYo....', '.....oYWWYo.....', '....oYWWYo......', '...oYWWYo.......', '...oYYYo........', '...oooo.........', '................', '................'],
    turret: ['................', '.....oooooo.....', '....oSSSSSSo....', '...oSSCCCCSSo...', '...oSSCCCCSSoooo', '...oSSSSSSSSWWWo', '...oSSDDDDSSoooo', '....oDDDDDDo....', '...ooGGGGGGoo...', '..oGGSSSSSSGGo..', '.oGGSSDDDDSSGGo.', '.oGGSSSSSSSSGGo.', '.oooooooooooooo.', '................', '................', '................'],
    wrench: ['.........oooo...', '........oSSSSo..', '.......oSSooSSo.', '.......oSS..oSo.', '.......oSSo.oo..', '......oSSSSo....', '.....oSSWWSo....', '....oSSWWSo.....', '...oSSWWSo......', '..oSSWWSo.......', '.oSSWWSo........', '.oSGGSo.........', '..oooo..........', '................', '................', '................'],
    crosshair: ['......oooo......', '......oCCo......', '....ooCCCCoo....', '...oCCooooCCo...', '..oCCo.oo.oCCo..', '..oCo..oCo.oCo..', 'oooCoo.oCo.oCooo', 'oCCCCo.oWo.oCCCo', 'oooCoo.oCo.oCooo', '..oCo..oCo.oCo..', '..oCCo.oo.oCCo..', '...oCCooooCCo...', '....ooCCCCoo....', '......oCCo......', '......oooo......', '................'],
    joystick: ['................', '.....oooooo.....', '....oRRRRRRo....', '...oRRWWWWRRo...', '...oRRRRRRRRo...', '....oRRRRRRo....', '.....ooSSoo.....', '......oSSo......', '..ooooSSSSoooo..', '.oDDDDDDDDDDDDo.', 'oDDCCDDDDDDYYDDo', 'oDDDDDDDDDDDDDDo', 'oGGGGGGGGGGGGGGo', '.oooooooooooooo.', '................', '................'],
    lock: ['.....oooooo.....', '....oSSSSSSo....', '...oSSooooSSo...', '...oSSo..oSSo...', '...oSSo..oSSo...', '..ooSSooooSSoo..', '.oGGGGGGGGGGGGo.', '.oGYYYYYYYYYYGo.', '.oGYYYoYYoYYYGo.', '.oGYYYYooYYYYGo.', '.oGYYYYooYYYYGo.', '.oGYYYYYYYYYYGo.', '.oGGGGGGGGGGGGo.', '..oooooooooooo..', '................', '................'],
  };

  const ICON_COLORS = {
    o: '#0c0e18', W: '#fff9e6', C: '#68e8ff', G: '#d49a3a',
    Y: '#ffe078', R: '#ff5272', P: '#7b5cd6', E: '#73f08a',
    B: '#8f563b', L: '#d9a46c', S: '#9fb4cf', D: '#3b5dc9', T: '#38b764',
  };

  const GEAR_CATALOG = {
    helm_iron: { id: 'helm_iron', slot: 'helm', name: '星银战盔', icon: 'helm', rarity: '精良', rColor: '#98c1ff', tintHex: '#94b0c2', stats: { def: 12, vit: 2 } },
    helm_astral: { id: 'helm_astral', slot: 'helm', name: '星辉王冠', icon: 'helm', rarity: '传说', rColor: '#ffd166', tintHex: '#ffd166', stats: { def: 18, crit: 6 } },
    armor_astral: { id: 'armor_astral', slot: 'armor', name: '星辉板甲', icon: 'armor', rarity: '史诗', rColor: '#b794ff', tintHex: '#3b5dc9', stats: { def: 28, vit: 4 } },
    armor_obsidian: { id: 'armor_obsidian', slot: 'armor', name: '暗金重铠', icon: 'armor', rarity: '传说', rColor: '#ffd166', tintHex: '#5d275d', stats: { def: 36, atk: 8 } },
    armor_ranger: { id: 'armor_ranger', slot: 'armor', name: '苍林轻甲', icon: 'armor', rarity: '稀有', rColor: '#72efdd', tintHex: '#257179', stats: { def: 20, agi: 5 } },
    cape_crimson: { id: 'cape_crimson', slot: 'cape', name: '绯红战袍', icon: 'cape', rarity: '稀有', rColor: '#ff758f', tintHex: '#b13e53', stats: { def: 8, crit: 4 } },
    cape_shadow: { id: 'cape_shadow', slot: 'cape', name: '暗夜披风', icon: 'cape', rarity: '史诗', rColor: '#b794ff', tintHex: '#4b367c', stats: { def: 10, agi: 4, crit: 8 } },
    cape_emerald: { id: 'cape_emerald', slot: 'cape', name: '风语斗篷', icon: 'cape', rarity: '稀有', rColor: '#7ef29d', tintHex: '#38b764', stats: { def: 9, spd: 8 } },
    sword: { id: 'sword', slot: 'mainhand', name: '星陨古剑', icon: 'sword', weaponStyle: 'sword', rarity: '传说', rColor: '#ffd166', tintHex: '#73eff7', stats: { atk: 48, crit: 14 } },
    bow: { id: 'bow', slot: 'mainhand', name: '逐月长弓', icon: 'bow', weaponStyle: 'bow', rarity: '史诗', rColor: '#b794ff', tintHex: '#a7f070', stats: { atk: 42, crit: 18 } },
    staff: { id: 'staff', slot: 'mainhand', name: '秘典法杖', icon: 'staff', weaponStyle: 'staff', rarity: '史诗', rColor: '#b794ff', tintHex: '#68e8ff', stats: { atk: 45, int: 6 } },
    shield: { id: 'shield', slot: 'offhand', name: '龙鳞圣盾', icon: 'shield', rarity: '史诗', rColor: '#6be3ff', tintHex: '#41a6f6', stats: { def: 26, vit: 3 } },
    grimoire: { id: 'grimoire', slot: 'offhand', name: '星辉秘典', icon: 'grimoire', rarity: '史诗', rColor: '#b794ff', tintHex: '#7b5cd6', stats: { atk: 16, int: 5 } },
    gloves_leather: { id: 'gloves_leather', slot: 'gloves', name: '铁腕护手', icon: 'gloves', rarity: '精良', rColor: '#98c1ff', tintHex: '#8f563b', stats: { atk: 10, def: 8 } },
    ring: { id: 'ring', slot: 'ring', name: '雷鸣指环', icon: 'ring', rarity: '稀有', rColor: '#72efdd', tintHex: '#73eff7', stats: { crit: 8, spd: 10 } },
    boots_wind: { id: 'boots_wind', slot: 'boots', name: '疾风战靴', icon: 'boots', rarity: '稀有', rColor: '#7ef29d', tintHex: '#d49a3a', stats: { def: 10, spd: 14 } },
  };

  // ==================== 2. 软件像素帧缓冲（HitFeel 七通道战斗核） ====================
  const HEX = [
    '#141726', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75', '#a7f070', '#38b764', '#257179',
    '#222c5c', '#3b5dc9', '#41a6f6', '#73eff7', '#f4f4f4', '#94b0c2', '#566c86', '#2b334f',
  ];
  function hexToPack(hex) {
    if (!hex || typeof hex !== 'string' || hex[0] !== '#') return PACK[BLUE];
    const clean = hex.length === 4
      ? '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]
      : hex;
    const n = parseInt(clean.slice(1, 7), 16);
    if (Number.isNaN(n)) return PACK[BLUE];
    return ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255)) >>> 0;
  }

  function shadeHex(hex, factor = 0.62) {
    if (!hex || typeof hex !== 'string' || hex[0] !== '#') return '#1e2440';
    const clean = hex.length === 4
      ? '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]
      : hex;
    const n = parseInt(clean.slice(1, 7), 16);
    if (Number.isNaN(n)) return '#1e2440';
    const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
    const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
    const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  const PACK = HEX.map((h) => hexToPack(h));
  const K = 0, PURPLE = 1, RED = 2, ORANGE = 3, YELLOW = 4, LIME = 5, GREEN = 6, TEAL = 7,
    NAVY = 8, BLUE = 9, SKY = 10, CYAN = 11, WHITE = 12, LGRAY = 13, GRAY = 14, DGRAY = 15;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const DARKER = {
    [K]: K, [PURPLE]: K, [RED]: PURPLE, [ORANGE]: RED, [YELLOW]: ORANGE, [LIME]: GREEN,
    [GREEN]: TEAL, [TEAL]: NAVY, [NAVY]: K, [BLUE]: NAVY, [SKY]: BLUE, [CYAN]: SKY,
    [WHITE]: LGRAY, [LGRAY]: GRAY, [GRAY]: DGRAY, [DGRAY]: NAVY,
  };

  function rng32(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  const PIX_FONT = {
    A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'],
    D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
    G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'],
    L: ['#..', '#..', '#..', '#..', '###'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'], P: ['##.', '#.#', '##.', '#..', '#..'],
    R: ['##.', '#.#', '##.', '#.#', '#.#'], S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
    U: ['#.#', '#.#', '#.#', '#.#', '###'], ' ': ['...', '...', '...', '...', '...'],
  };

  class FB {
    constructor(w, h) {
      this.w = w; this.h = h;
      this.img = new ImageData(w, h);
      this.buf = new Uint32Array(this.img.data.buffer);
      this.ox = 0; this.oy = 0;
    }
    clear(ci) { this.buf.fill(PACK[ci]); }
    px(x, y, ci, a) {
      x = Math.floor(x + this.ox); y = Math.floor(y + this.oy);
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      if (a !== undefined && a < 1 && a <= BAYER[((y & 3) << 2) | (x & 3)]) return;
      this.buf[y * this.w + x] = PACK[ci];
    }
    pxRaw(x, y, packed, a) {
      x = Math.floor(x + this.ox); y = Math.floor(y + this.oy);
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      if (a !== undefined && a < 1 && a <= BAYER[((y & 3) << 2) | (x & 3)]) return;
      this.buf[y * this.w + x] = packed;
    }
    rect(x, y, w, h, ci, a) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, ci, a);
    }
    line(x0, y0, x1, y1, ci, a) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (let g = 0; g < 1600; g++) {
        this.px(x0, y0, ci, a);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    }
    disc(cx, cy, r, ci, a) {
      const R = Math.ceil(r);
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= r * r + r * 0.6) this.px(cx + x, cy + y, ci, a);
    }
    ring(cx, cy, r0, r1, ci, a) {
      const R = Math.ceil(r1);
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
        const d = Math.sqrt(x * x + y * y);
        if (d >= r0 && d <= r1) this.px(cx + x, cy + y, ci, a);
      }
    }
    crescent(cx, cy, rIn, rOut, aFrom, aTo, colorAt) {
      const lo = Math.min(aFrom, aTo), span = Math.abs(aTo - aFrom);
      if (span < 1) return;
      const R = Math.ceil(rOut);
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
        const d = Math.sqrt(x * x + y * y);
        if (d < rIn || d > rOut) continue;
        const ang = Math.atan2(-y, x) * 180 / Math.PI;
        const rel = (((ang - lo) % 360) + 360) % 360;
        if (rel > span) continue;
        const sweepT = aFrom > aTo ? 1 - rel / span : rel / span;
        const c = colorAt((d - rIn) / (rOut - rIn), sweepT);
        if (c) this.px(cx + x, cy + y, c[0], c[1]);
      }
    }
    text(str, x, y, ci, scale = 1, outline = K, a) {
      str = String(str).toUpperCase();
      const draw = (ox, oy, col) => {
        let cx = x;
        for (const ch of str) {
          const g = PIX_FONT[ch];
          if (g) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j][i] === '#') this.rect(cx + ox + i * scale, y + oy + j * scale, scale, scale, col, a);
          cx += 4 * scale;
        }
      };
      if (outline !== null && outline !== undefined) {
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) draw(ox, oy, outline);
      }
      draw(0, 0, ci);
    }
    static textWidth(str, scale = 1) { return String(str).length * 4 * scale - scale; }
  }

  function parseSprite(rows, map) {
    const h = rows.length, w = Math.max(...rows.map((r) => r.length));
    const data = new Int8Array(w * h).fill(-1);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = map[row[x]];
        if (c !== undefined) data[y * w + x] = c;
      }
    });
    return { w, h, data };
  }

  class Mask {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Int8Array(w * h); this.clear(); }
    clear() { this.d.fill(-1); }
    set(x, y, ci) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      this.d[y * this.w + x] = ci;
    }
    get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.d[y * this.w + x]; }
    rect(x, y, w, h, ci) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ci); }
    ellipse(cx, cy, rx, ry, ci, shade, hi) {
      for (let y = Math.floor(cy - ry) - 1; y <= Math.ceil(cy + ry) + 1; y++) {
        for (let x = Math.floor(cx - rx) - 1; x <= Math.ceil(cx + rx) + 1; x++) {
          const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny;
          if (d > 1) continue;
          let c = ci;
          if (shade !== undefined && nx * 0.45 + ny * 0.9 > 0.42) c = shade;
          if (hi !== undefined && -nx * 0.6 - ny * 0.8 > 0.5 && d < 0.72) c = hi;
          this.set(x, y, c);
        }
      }
    }
    tri(ax, ay, bx, by, cx, cy, ci) {
      const minX = Math.floor(Math.min(ax, bx, cx)), maxX = Math.ceil(Math.max(ax, bx, cx));
      const minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy));
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 0.01) return;
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
        const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 >= -0.02 && w1 >= -0.02 && w2 >= -0.02) this.set(x, y, ci);
      }
    }
    line(x0, y0, x1, y1, ci) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (let g = 0; g < 400; g++) {
        this.set(x0, y0, ci);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    }
    sprite(spr, ox, oy, shear = 0, pivot = spr.h) {
      for (let y = 0; y < spr.h; y++) {
        const dx = y < pivot ? Math.round(shear * (pivot - y) / pivot) : 0;
        for (let x = 0; x < spr.w; x++) {
          const c = spr.data[y * spr.w + x];
          if (c >= 0) this.set(ox + x + dx, oy + y, c);
        }
      }
    }
    outline(ci = K) {
      const out = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if (this.d[y * this.w + x] !== -1) continue;
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = this.get(x + ax, y + ay);
          if (n !== -1 && n !== ci) { out.push(y * this.w + x); break; }
        }
      }
      for (const i of out) this.d[i] = ci;
    }
    blit(fb, x, y, flash = -1, alpha, remap = null) {
      for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
        const c = this.d[j * this.w + i];
        if (c < 0) continue;
        if (flash >= 0) fb.px(x + i, y + j, flash, alpha);
        else if (remap && remap[c] !== undefined) fb.pxRaw(x + i, y + j, remap[c], alpha);
        else fb.px(x + i, y + j, c, alpha);
      }
    }
  }

  const KMAP = { k: K, H: LGRAY, h: GRAY, V: CYAN, G: YELLOW, B: BLUE, b: NAVY, C: RED, c: PURPLE, L: DGRAY };
  const KNIGHT_TOP = [
    '.......kkkk.......',
    '......kHHHHk......',
    '.....kHHHHHHk.....',
    '.....kHHkVVVk.....',
    '.....khHHHHHk.....',
    '......khhhhk......',
    '....ckkGGGGkk.....',
    '...cCkHBBBBHk.....',
    '..cCCkHBBBBHhk....',
    '..cCCkhBGGBhhk....',
    '..cCCkhBBBBhk.....',
    '.cCCCkkbBBbkk.....',
    '.cCCCckbbbbk......',
  ];
  const KNIGHT_STAND = parseSprite(KNIGHT_TOP.concat([
    '.ccCCckLLLLk......',
    '..cCckLLkLLk......',
    '..ccckLLkLLk......',
    '...cckLk.kLk......',
    '....kHHk.kHHk.....',
    '....kkkk.kkkk.....',
  ]), KMAP);
  const KNIGHT_LUNGE = parseSprite(KNIGHT_TOP.concat([
    '.ccCCckLLLLk......',
    '..cCckLLkkLLk.....',
    '..cckLLk..kLLk....',
    '...kLLk....kLLk...',
    '..kHHk......kHHk..',
    '..kkkk......kkkk..',
  ]), KMAP);

  function drawKnight(mask, s) {
    mask.clear();
    const ox = 17, oy = 30;
    mask.sprite(s.pose === 'lunge' ? KNIGHT_LUNGE : KNIGHT_STAND, ox, oy, s.shear || 0, 12);
    const a = s.angle * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a);
    const shx = ox + 11 + Math.round((s.shear || 0) * 4 / 12), shy = oy + 8;
    const hx = shx + dx * 4, hy = shy + dy * 4;
    mask.line(shx, shy, hx, hy, GRAY);
    mask.line(shx, shy + 1, hx, hy + 1, GRAY);
    const px = -dy, py = dx;
    mask.line(hx + dx - px * 2.4, hy + dy - py * 2.4, hx + dx + px * 2.4, hy + dy + py * 2.4, YELLOW);
    const len = s.blade || 14;
    if (s.weapon === 'staff') {
      mask.line(hx + dx * 2, hy + dy * 2, hx + dx * (len - 1), hy + dy * (len - 1), YELLOW);
      mask.ellipse(hx + dx * len, hy + dy * len, 2.2, 2.2, CYAN);
      mask.set(hx + dx * len, hy + dy * len, WHITE);
    } else if (s.weapon === 'bow') {
      mask.line(hx + dx * 2 - px * 4, hy + dy * 2 - py * 4, hx + dx * 6, hy + dy * 6, YELLOW);
      mask.line(hx + dx * 6, hy + dy * 6, hx + dx * 2 + px * 4, hy + dy * 2 + py * 4, YELLOW);
      mask.line(hx + dx * 2, hy + dy * 2, hx + dx * (len - 2), hy + dy * (len - 2), LIME);
    } else {
      mask.line(hx + dx * 2, hy + dy * 2, hx + dx * len, hy + dy * len, WHITE);
      mask.line(hx + dx * 2 + px, hy + dy * 2 + py, hx + dx * (len - 1) + px, hy + dy * (len - 1) + py, LGRAY);
    }
    mask.set(hx - dx * 1.5, hy - dy * 1.5, YELLOW);
    if (s.glow) mask.set(hx + dx * len, hy + dy * len, CYAN);
    mask.outline(K);
  }

  function drawBrute(mask, s) {
    mask.clear();
    const fx = 30, fb = 52, sx = s.sx, sy = s.sy, lean = s.lean;
    const step = s.walk ? (Math.floor(s.walk / 6) % 2 ? 1 : -1) : 0;
    const bx = fx + lean * 0.35, by = fb - 7 - 11 * sy;
    mask.ellipse(bx + 11.5 * sx, by + 1, 4, 7 * sy, TEAL, DGRAY);
    mask.rect(fx - 9, fb - 7 + (step > 0 ? -1 : 0), 5, 7, TEAL);
    mask.rect(fx + 4, fb - 7 + (step < 0 ? -1 : 0), 5, 7, TEAL);
    mask.rect(fx - 11, fb - 1, 7, 2, DGRAY);
    mask.rect(fx + 3, fb - 1, 7, 2, DGRAY);
    mask.ellipse(bx, by, 13 * sx, 11.5 * sy, GREEN, TEAL, LIME);
    mask.ellipse(bx - 2, by + 2.5 * sy, 7.5 * sx, 6.5 * sy, GRAY, DGRAY, LGRAY);
    mask.set(bx - 4, by + 1, YELLOW); mask.set(bx + 1, by + 1, YELLOW);
    mask.rect(bx - 9 * sx, by + 7 * sy, 15 * sx, 2, DGRAY);
    mask.set(bx - 2, by + 7 * sy, YELLOW);
    const hx = bx - 6 + lean, hy = by - 11 * sy - 3;
    mask.ellipse(hx, hy, 7, 6, GREEN, TEAL, LIME);
    mask.tri(hx - 4, hy - 4, hx - 9, hy - 12, hx - 1, hy - 5, LGRAY);
    mask.tri(hx + 3, hy - 5, hx + 8, hy - 12, hx + 6, hy - 3, LGRAY);
    mask.set(hx - 8, hy - 11, WHITE); mask.set(hx + 7, hy - 11, WHITE);
    if (s.hurt) {
      mask.line(hx - 6, hy - 2, hx - 3, hy - 1, WHITE);
      mask.rect(hx - 6, hy + 2, 3, 2, K);
    } else {
      mask.rect(hx - 6, hy - 2, 2, 2, ORANGE); mask.set(hx - 6, hy - 2, YELLOW);
      mask.set(hx - 7, hy + 2, WHITE); mask.set(hx - 7, hy + 3, WHITE);
    }
    const raise = s.raise || 0, punch = s.punch || 0;
    const ax = bx - 12.5 * sx + lean * 0.5 + raise * 4 - punch * 9;
    const fy = by + 8 * sy - raise * 13 - punch * 5;
    mask.ellipse(ax, by + 1 - raise * 4 - punch * 2, 4, 7 * sy, GREEN, TEAL);
    mask.ellipse(ax - 1 - punch * 3, fy, 3.6 + punch * 0.6, 3.6 + punch * 0.6, GREEN, TEAL, LIME);
    mask.outline(K);
  }

  function paintArenaBackground(fb, floorY, bgMode = 'astral') {
    const W = fb.w, H = fb.h;
    const isLight = bgMode === 'atelier';
    fb.clear(isLight ? SKY : K);
    const bandA = Math.round(floorY * 0.34), bandB = Math.round(floorY * 0.62);
    for (let y = 0; y < floorY; y++) {
      const row = Math.floor(y / 6), off = row % 2 ? 7 : 0;
      for (let x = 0; x < W; x++) {
        const mortar = y % 6 === 5 || (x + off) % 14 === 13;
        let band = y < bandA ? 0 : y < bandB ? 1 : 2;
        if ((y === bandA || y === bandB) && (x + y) % 2) band -= 1;
        let c;
        if (isLight) {
          c = band === 0 ? BLUE : band === 1 ? SKY : (mortar ? BLUE : CYAN);
        } else if (bgMode === 'obsidian') {
          c = band === 0 ? K : band === 1 ? (mortar ? K : DGRAY) : (mortar ? K : PURPLE);
        } else {
          c = band === 0 ? K : band === 1 ? (mortar ? K : NAVY) : (mortar ? NAVY : DGRAY);
        }
        fb.px(x, y, c);
      }
    }
    const pillars = [];
    for (let px = 14; px < W - 12; px += 76) pillars.push(px);
    for (const px of pillars) {
      for (let y = 0; y < floorY; y++) {
        const lit = y >= bandB, mid = y >= bandA;
        fb.rect(px, y, 10, 1, lit ? GRAY : mid ? DGRAY : NAVY);
        fb.rect(px, y, 1, 1, lit ? LGRAY : mid ? GRAY : DGRAY);
        fb.rect(px + 8, y, 2, 1, lit ? DGRAY : mid ? NAVY : K);
      }
      fb.rect(px - 2, floorY - 5, 14, 5, GRAY);
      fb.rect(px - 2, floorY - 5, 14, 1, LGRAY);
      fb.rect(px - 2, floorY - 1, 14, 1, DGRAY);
    }
    for (let i = 0; i + 1 < pillars.length; i++) {
      const cx = Math.round((pillars[i] + pillars[i + 1] + 10) / 2);
      const top = Math.round(floorY * 0.24), len = Math.round(floorY * 0.34);
      fb.rect(cx - 7, top - 2, 14, 2, GRAY);
      for (let y = 0; y < len; y++) {
        const inset = y > len - 5 ? (y - (len - 5)) : 0;
        fb.rect(cx - 6 + inset, top + y, 12 - inset * 2, 1, RED);
        const shadeW = Math.max(0, Math.min(3, 6 - inset - 3));
        if (shadeW > 0) fb.rect(cx + 6 - inset - shadeW, top + y, shadeW, 1, PURPLE);
      }
      fb.rect(cx - 2, top + 5, 4, 4, YELLOW);
    }
    fb.rect(0, floorY, W, H - floorY, isLight ? GREEN : DGRAY);
    fb.rect(0, floorY, W, 1, isLight ? LIME : LGRAY);
    fb.rect(0, floorY + 1, W, 2, isLight ? TEAL : GRAY);
    for (let y = floorY + 3; y < H; y += 6) {
      const off = Math.floor((y - floorY) / 6) % 2 ? 12 : 0;
      fb.rect(0, y, W, 1, isLight ? TEAL : NAVY);
      for (let x = off; x < W; x += 24) fb.rect(x, y, 1, 6, isLight ? TEAL : NAVY);
    }
    return pillars.map((p) => p + 5);
  }

  function darkCopy(src) {
    const out = new FB(src.w, src.h);
    const lookup = new Map(PACK.map((v, i) => [v, PACK[DARKER[i]]]));
    for (let i = 0; i < src.buf.length; i++) out.buf[i] = lookup.get(src.buf[i]) ?? src.buf[i];
    return out;
  }

  // game-hit-feel-brief 规范四档配方表（60Hz 整数帧计数，杜绝浮点多停 1 帧）
  const TIERS = {
    light: { label: 'LIGHT', windup: 4, active: 3, recover: 12, aWind: 115, aEnd: -40, lunge: 6, back: 1, reach: 62, dash: 18, dmg: 12, gold: 20, hitstop: 2, flash: 2, trauma: 0.22, kbx: 1.8, kby: 0, hurt: 10, sparks: 6, chunks: 0, smearR: 20, shock: false, squash: 0.12 },
    heavy: { label: 'HEAVY', windup: 9, active: 3, recover: 16, aWind: 155, aEnd: -55, lunge: 10, back: 2, reach: 60, dash: 22, dmg: 38, gold: 65, hitstop: 6, flash: 2, trauma: 0.55, kbx: 3.6, kby: -2.4, hurt: 18, sparks: 14, chunks: 6, smearR: 24, shock: true, squash: 0.22 },
    finisher: { label: 'FINISH', windup: 16, active: 4, recover: 24, aWind: 170, aEnd: -60, lunge: 16, back: 3, reach: 66, dash: 44, dmg: 120, gold: 240, hitstop: 10, flash: 3, trauma: 0.92, kbx: 5.4, kby: -3.6, hurt: 26, sparks: 26, chunks: 12, smearR: 28, shock: true, squash: 0.30, finisher: true },
  };
  const ENEMY_ATTACK = {
    windup: 12, strike: 4, recover: 16, reach: 52, lunge: 9, dash: 28, dmg: 26,
    hitstop: 5, flash: 2, trauma: 0.60, kbx: -2.2, kby: -1.5, hurt: 20, sparks: 12, chunks: 5,
  };
  const REST_ANGLE = 35;

  class CombatArena {
    constructor(w, h, opts = {}) {
      this.deadMode = Boolean(opts.deadMode);
      this.onEvent = opts.onEvent || null;
      this.bgMode = opts.bgMode || 'astral';
      this.profile = opts.profile || null;
      this.rng = rng32(opts.seed || 17);
      this.kMask = new Mask(60, 58);
      this.eMask = new Mask(60, 56);
      this.fx = {
        smear: !this.deadMode, flash: !this.deadMode, hitstop: !this.deadMode,
        shake: this.deadMode ? 'random' : 'smooth', knockback: !this.deadMode,
        spark: !this.deadMode, particles: !this.deadMode, squash: !this.deadMode,
        finisherFx: !this.deadMode, buffer: this.deadMode ? 0 : 8,
        hitstopBudget: 18, traumaDecay: 1.6, maxShake: [4, 3], wcag: false,
      };
      this.resize(w, h, this.bgMode);
      this.reset();
    }

    resize(w, h, bgMode = this.bgMode) {
      this.W = Math.max(96, Math.round(w));
      this.H = Math.max(76, Math.round(h));
      this.bgMode = bgMode;
      this.floorY = this.H > 140 ? Math.round(this.H * 0.72) : this.H - 16;
      this.fb = new FB(this.W, this.H);
      this.bg = new FB(this.W, this.H);
      this.torches = paintArenaBackground(this.bg, this.floorY, bgMode);
      this.bgDark = darkCopy(this.bg);
      this.offCanvas = makeOffscreen(this.W, this.H);
      this.offCtx = this.offCanvas.getContext('2d');
      const gap = this.W < 130 ? 36 : 48;
      this.knightHome = Math.round(this.W * 0.5 - gap * 0.52);
      this.enemyHome = Math.round(this.W * 0.5 + gap * 0.52);
      if (this.enemy) {
        this.enemy.homeX = this.enemyHome;
        this.enemy.x = clamp(this.enemy.x, this.knightHome + 28, this.W - 18);
      }
      if (this.kBase !== undefined) {
        this.kBase = clamp(this.kBase, 18, this.enemyHome - 28);
      }
    }

    reset() {
      this.realFrame = 0; this.simFrame = 0;
      this.attack = null; this.buffered = null;
      this.kBase = this.knightHome; this.kWalk = 0;
      this.kHurt = 0; this.kHurtMax = 1; this.kFlash = 0; this.kH = 0; this.kVx = 0; this.kVy = 0;
      this.pendingKKB = null;
      this.enemyAtk = null; this.enemyAtkQueued = false; this.stopTarget = 'enemy';
      this.hitstop = 0; this.hitstopLog = [];
      this.pendingKB = null; this.trauma = 0; this.shakeX = 0; this.shakeY = 0;
      this.slowmo = 0; this.finFx = 0; this.finFxLen = 0; this.screenFlash = 0;
      this.impacts = []; this.particles = []; this.tags = [];
      this.flashLog = [];
      this.enemy = {
        x: this.enemyHome, homeX: this.enemyHome, h: 0, vx: 0, vy: 0,
        hp: 300, maxHp: 300, hurt: 0, hurtMax: 1, flash: 0, st: 0, stv: 0, walk: 0, respawn: 0,
      };
      this.stats = { lastHitstop: 0, lastFlash: 0, hits: 0 };
    }

    emit(type, data) { if (this.onEvent) this.onEvent(type, data); }

    canAct() {
      if (this.kHurt > 0) return false;
      const a = this.attack;
      if (!a) return true;
      return this.hitstop === 0 && a.phase === 'recover' && a.t >= Math.floor(a.T.recover * 0.5);
    }

    press(tier) {
      if (!TIERS[tier]) return 'ignored';
      if (this.canAct()) { this.startAttack(tier); return 'start'; }
      if (this.fx.buffer > 0) {
        this.buffered = { tier, at: this.realFrame };
        this.tags.push({ text: 'BUFFER', ci: YELLOW, age: 0 });
        this.emit('buffered', { tier });
        return 'buffered';
      }
      this.tags.push({ text: 'DROP', ci: RED, age: 0 });
      this.emit('dropped', { tier });
      return 'dropped';
    }

    enemyAttack() {
      if (!this.enemyAtk) this.enemyAtkQueued = true;
    }

    startAttack(name) {
      const T = TIERS[name];
      const dash = clamp(this.enemy.x - this.kBase - 42, 0, T.dash || 0);
      this.attack = { name, T, phase: 'windup', t: 0, hit: false, from: this.kBase, dash };
      this.kBase += dash;
      this.emit('windup', { tier: name });
    }

    knightX() {
      const a = this.attack, home = this.kBase;
      if (!a) return home;
      const T = a.T;
      if (a.phase === 'windup') {
        const p = a.t / T.windup;
        return a.from + a.dash * easeInOut(p) - T.back * Math.sin(Math.PI * Math.min(1, p * 1.2));
      }
      if (a.phase === 'active') return home + T.lunge * easeOut((a.t + 1) / T.active);
      const p = a.t / T.recover;
      return p < 0.45 ? home + T.lunge : home + T.lunge * (1 - easeInOut((p - 0.45) / 0.55));
    }

    swordAngle() {
      const a = this.attack;
      if (!a) return REST_ANGLE + Math.sin(this.simFrame * 0.06) * 2;
      const T = a.T;
      if (a.phase === 'windup') return lerp(REST_ANGLE, T.aWind, easeOut(a.t / T.windup));
      if (a.phase === 'active') return lerp(T.aWind, T.aEnd, easeOut(a.t / T.active));
      const p = a.t / T.recover;
      return p < 0.4 ? T.aEnd : lerp(T.aEnd, REST_ANGLE, easeInOut((p - 0.4) / 0.6));
    }

    enemyAtkDx() {
      const A = this.enemyAtk, ET = ENEMY_ATTACK;
      if (!A) return 0;
      if (A.phase === 'windup') {
        const p = A.t / ET.windup;
        return -A.dash * easeInOut(p) + 3 * Math.sin(Math.PI * Math.min(1, p * 1.1));
      }
      if (A.phase === 'strike') return -A.dash - ET.lunge * easeOut((A.t + 1) / ET.strike);
      const p = A.t / ET.recover;
      return p < 0.35 ? -A.dash - ET.lunge : -(A.dash + ET.lunge) * (1 - easeInOut((p - 0.35) / 0.65));
    }

    update() {
      this.realFrame++;
      const e = this.enemy;
      if (e.flash > 0) e.flash--;
      if (this.kFlash > 0) this.kFlash--;
      this._updateRealtime();
      if (this.hitstop > 0) {
        this.hitstop--;
        if (this.hitstop === 0) this._releaseHitstop();
        return;
      }
      if (this.slowmo > 0) {
        this.slowmo--;
        if (this.slowmo % 2 === 1) return;
      }
      this.simFrame++;
      this._stepAttack();
      this._stepEnemyAttack();
      this._stepEnemy();
      this._stepKnight();
      this._stepParticles();
      if (this.buffered) {
        if (this.realFrame - this.buffered.at > this.fx.buffer) {
          this.buffered = null;
          this.tags.push({ text: 'LATE', ci: RED, age: 0 });
        } else if (this.canAct()) {
          const t = this.buffered.tier;
          this.buffered = null;
          this.startAttack(t);
        }
      }
    }

    _updateRealtime() {
      const fx = this.fx, f = this.realFrame;
      this.trauma = Math.max(0, this.trauma - fx.traumaDecay / 60);
      const s = this.trauma * this.trauma;
      let rx = 0, ry = 0;
      if (fx.shake === 'random') {
        rx = fx.maxShake[0] * s * (this.rng() * 2 - 1) * 1.6;
        ry = fx.maxShake[1] * s * (this.rng() * 2 - 1) * 1.6;
      } else if (fx.shake === 'smooth') {
        rx = fx.maxShake[0] * s * (0.62 * Math.sin(f * 0.85 + 1.1) + 0.38 * Math.sin(f * 1.45 + 0.3));
        ry = fx.maxShake[1] * s * (0.62 * Math.sin(f * 1.05 + 2.0) + 0.38 * Math.sin(f * 1.7 + 0.8));
      }
      this.shakeX = Math.round(rx);
      this.shakeY = Math.round(ry);
      for (const im of this.impacts) im.age++;
      this.impacts = this.impacts.filter((im) => im.age < 14);
      for (const t of this.tags) t.age++;
      this.tags = this.tags.filter((t) => t.age < 32);
      if (this.screenFlash > 0) this.screenFlash--;
      if (this.finFx > 0) this.finFx--;
      this.hitstopLog = this.hitstopLog.filter((h) => f - h.at < 60);
      this.flashLog = this.flashLog.filter((t) => f - t < 60);
    }

    _stepAttack() {
      const a = this.attack;
      if (!a) {
        this.kWalk = 0;
        if (this.kHurt === 0 && this.kVx === 0 && this.kH === 0) {
          const target = clamp(this.enemy.x - 42, this.knightHome, this.W - 70);
          const d = target - this.kBase;
          if (Math.abs(d) > 0.4) {
            this.kBase += Math.sign(d) * Math.min(Math.abs(d), 0.9);
            this.kWalk = this.simFrame;
          }
        }
        return;
      }
      const T = a.T;
      a.t++;
      if (a.phase === 'windup') {
        if (a.name === 'finisher' && this.fx.particles && a.t % 2 === 0) this._spawnCharge();
        if (a.t >= T.windup) { a.phase = 'active'; a.t = 0; this.emit('swing', { tier: a.name }); }
      } else if (a.phase === 'active') {
        if (!a.hit && this.swordAngle() <= 20) {
          a.hit = true;
          const dist = this.enemy.x - this.knightX();
          if (dist <= T.reach) this._applyHit(a.name, T);
          else this.emit('whiff', { tier: a.name });
        }
        if (a.t >= T.active) { a.phase = 'recover'; a.t = 0; }
      } else if (a.t >= T.recover) {
        this.attack = null;
      }
    }

    _applyHit(name, T) {
      const e = this.enemy, fx = this.fx, f = this.realFrame;
      e.hp = Math.max(0, e.hp - T.dmg);
      if (fx.knockback) {
        e.hurt = T.hurt; e.hurtMax = T.hurt;
        this.pendingKB = { vx: T.kbx, vy: T.kby };
        this.enemyAtk = null;
      }
      this.stopTarget = 'enemy';
      if (fx.flash) {
        const cap = fx.wcag ? 1 : 3;
        if (T.flash > 0 && this.flashLog.length < cap) {
          e.flash = fx.wcag ? 1 : T.flash;
          this.flashLog.push(f);
          this.stats.lastFlash = e.flash;
        }
      }
      if (fx.hitstop) {
        const used = this.hitstopLog.reduce((sum, h) => sum + h.n, 0);
        const n = Math.max(0, Math.min(T.hitstop, fx.hitstopBudget - used));
        if (n > 0) { this.hitstop = n; this.hitstopLog.push({ at: f, n }); }
        this.stats.lastHitstop = n;
      } else {
        this.stats.lastHitstop = 0;
      }
      if (fx.squash) { e.st = T.squash; e.stv = 0; }
      if (fx.shake !== 'none') this.trauma = Math.min(1, this.trauma + T.trauma * (fx.wcag ? 0.25 : 1));
      const cx = e.x - 13, cy = this.floorY - 19 - e.h;
      if (fx.spark) this.impacts.push({ x: cx, y: cy, age: 0, tier: name });
      if (fx.particles) this._spawnHitParticles(cx, cy, T, 1);
      if (T.finisher && fx.finisherFx && !fx.wcag) {
        this.finFx = 34; this.finFxLen = 34; this.screenFlash = 2; this.slowmo = 14;
      }
      this.stats.hits++;
      if (e.hp <= 0) e.respawn = 56;
      this.emit('hit', {
        tier: name, dmg: T.dmg, gold: T.gold, isCrit: name !== 'light', isFinisher: Boolean(T.finisher),
        enemyHp: e.hp, enemyMaxHp: e.maxHp, hitNormX: clamp(e.x / this.W, 0.15, 0.85), hitNormY: clamp((this.floorY - 46 - e.h) / this.H, 0.2, 0.72),
      });
    }

    _releaseHitstop() {
      const e = this.enemy;
      if (this.pendingKB) {
        e.vx = this.pendingKB.vx; e.vy = this.pendingKB.vy;
        if (this.pendingKB.vy < 0) e.h = Math.max(e.h, 0.01);
        this.pendingKB = null;
        if (this.fx.particles) this._spawnDust(e.x + 6, 4, 1);
      }
      if (this.pendingKKB) {
        this.kVx = this.pendingKKB.vx; this.kVy = this.pendingKKB.vy;
        if (this.kVy < 0) this.kH = Math.max(this.kH, 0.01);
        this.pendingKKB = null;
        if (this.fx.particles) this._spawnDust(this.kBase - 4, 4, -1);
      }
    }

    _stepEnemyAttack() {
      const e = this.enemy, ET = ENEMY_ATTACK;
      if (!this.enemyAtk) {
        if (this.enemyAtkQueued && e.hurt === 0 && e.h === 0 && Math.abs(e.vx) < 0.3 && e.respawn === 0) {
          const dash = clamp(e.x - this.knightX() - 40, 0, ET.dash);
          this.enemyAtk = { phase: 'windup', t: 0, hit: false, dash };
          this.enemyAtkQueued = false;
          this.emit('enemyWindup', {});
        }
        return;
      }
      const A = this.enemyAtk;
      A.t++;
      if (A.phase === 'windup') {
        if (A.t >= ET.windup) { A.phase = 'strike'; A.t = 0; this.emit('enemySwing', {}); }
      } else if (A.phase === 'strike') {
        if (!A.hit && A.t >= 1) {
          A.hit = true;
          const dist = e.x + this.enemyAtkDx() - this.knightX();
          if (dist <= ET.reach) this._applyPlayerHit();
          else this.emit('enemyWhiff', {});
        }
        if (A.t >= ET.strike) { A.phase = 'recover'; A.t = 0; }
      } else if (A.t >= ET.recover) {
        this.enemyAtk = null;
      }
    }

    _applyPlayerHit() {
      const fx = this.fx, ET = ENEMY_ATTACK, f = this.realFrame;
      const kx = this.knightX();
      this.attack = null; this.buffered = null;
      if (fx.knockback) {
        this.kHurt = ET.hurt; this.kHurtMax = ET.hurt;
        this.pendingKKB = { vx: ET.kbx, vy: ET.kby };
      }
      this.stopTarget = 'player';
      if (fx.flash && this.flashLog.length < (fx.wcag ? 1 : 3)) {
        this.kFlash = fx.wcag ? 1 : ET.flash;
        this.flashLog.push(f);
      }
      if (fx.hitstop) {
        const used = this.hitstopLog.reduce((sum, h) => sum + h.n, 0);
        const n = Math.max(0, Math.min(ET.hitstop, fx.hitstopBudget - used));
        if (n > 0) { this.hitstop = n; this.hitstopLog.push({ at: f, n }); }
        this.stats.lastHitstop = n;
      }
      if (fx.shake !== 'none') this.trauma = Math.min(1, this.trauma + ET.trauma * (fx.wcag ? 0.25 : 1));
      const cx = kx + 5, cy = this.floorY - 14 - this.kH;
      if (fx.spark) this.impacts.push({ x: cx, y: cy, age: 0, tier: 'player' });
      if (fx.particles) {
        this._spawnHitParticles(cx, cy, { sparks: ET.sparks, chunks: ET.chunks, shock: true }, -1, [WHITE, ORANGE, ORANGE, RED], [LGRAY, GRAY, BLUE, NAVY]);
      }
      this.emit('playerHit', {
        dmg: ET.dmg, hitNormX: clamp(kx / this.W, 0.15, 0.85), hitNormY: clamp((this.floorY - 42 - this.kH) / this.H, 0.2, 0.72),
      });
    }

    _stepKnight() {
      if (this.kHurt > 0) this.kHurt--;
      if (this.kH > 0) {
        this.kVy += 0.32; this.kH -= this.kVy;
        if (this.kH <= 0) {
          this.kH = 0;
          if (this.kVy > 1.2 && this.fx.particles) this._spawnDust(this.kBase, 4, -1);
          this.kVy = 0;
        }
      }
      if (this.kVx !== 0) {
        this.kBase += this.kVx;
        this.kVx *= this.kH > 0 ? 0.9 : 0.78;
        if (Math.abs(this.kVx) < 0.05) this.kVx = 0;
        if (this.kBase < 16) { this.kBase = 16; this.kVx = 0; }
      }
    }

    _stepEnemy() {
      const e = this.enemy;
      if (e.hurt > 0) e.hurt--;
      e.stv += -0.3 * e.st - 0.17 * e.stv;
      e.st += e.stv;
      if (e.h > 0) {
        e.vy += 0.32; e.h -= e.vy;
        if (e.h <= 0) {
          e.h = 0;
          if (e.vy > 1.5 && this.fx.particles) this._spawnDust(e.x, 6, -1);
          if (e.vy > 1.5 && this.fx.squash) { e.st = 0.2; e.stv = 0; }
          if (e.vy > 2.4 && this.fx.shake !== 'none') this.trauma = Math.min(1, this.trauma + 0.2);
          e.vy = 0;
        }
      }
      e.x += e.vx;
      const wall = this.W - 22;
      if (e.x > wall) {
        e.x = wall;
        if (e.vx > 1.2) {
          if (this.fx.particles) this._spawnDust(e.x + 8, 5, -1);
          if (this.fx.shake !== 'none') this.trauma = Math.min(1, this.trauma + 0.25 * (this.fx.wcag ? 0.25 : 1));
          if (this.fx.squash) { e.st = -0.18; e.stv = 0; }
          this.emit('wall', {});
        }
        e.vx = -e.vx * 0.25;
      }
      e.vx *= e.h > 0 ? 0.95 : 0.8;
      if (Math.abs(e.vx) < 0.05) e.vx = 0;
      if (e.vx < 0 && e.h === 0 && e.x < e.homeX) { e.x = e.homeX; e.vx = 0; }
      e.walk = 0;
      if (e.hurt === 0 && Math.abs(e.vx) < 0.3 && e.h === 0 && e.x > e.homeX + 0.4) {
        e.x = Math.max(e.homeX, e.x - 0.5);
        e.walk = this.simFrame;
      }
      if (e.respawn > 0 && --e.respawn === 0) {
        e.hp = e.maxHp;
        this.emit('enemyRespawn', { enemyHp: e.hp, enemyMaxHp: e.maxHp });
      }
    }

    _spawnHitParticles(cx, cy, T, dir = 1, sparkCols = [WHITE, YELLOW, YELLOW, ORANGE], chunkCols = [GRAY, LGRAY, GREEN, TEAL]) {
      const r = this.rng;
      for (let i = 0; i < T.sparks; i++) {
        const ang = (-0.9 + r() * 1.5) + (r() < 0.25 ? Math.PI : 0) * 0.25;
        const sp = 1.6 + r() * (T.finisher ? 4.2 : 3.0);
        const life = 10 + Math.floor(r() * 14);
        this.particles.push({ type: 'spark', x: cx, y: cy, px: cx, py: cy, vx: Math.cos(ang) * sp * dir, vy: -Math.sin(ang) * sp - 0.6, g: 0.12, life, max: life, ci: sparkCols[i % 4] });
      }
      for (let i = 0; i < T.chunks; i++) {
        const ang = 0.15 + r() * 1.2, sp = 1.2 + r() * 2.4, life = 38 + Math.floor(r() * 20);
        this.particles.push({ type: 'chunk', x: cx + 3 * dir, y: cy, vx: Math.cos(ang) * sp * dir, vy: -Math.sin(ang) * sp - 0.8, g: 0.22, life, max: life, ci: chunkCols[i % 4], size: r() < 0.4 ? 2 : 1 });
      }
      if (T.shock) this.particles.push({ type: 'shock', x: cx, y: cy, life: 12, max: 12, r: 3, big: !!T.finisher });
      if (this.particles.length > 90) this.particles.splice(0, this.particles.length - 90);
    }

    _spawnCharge() {
      const r = this.rng, kx = this.knightX(), ang = r() * Math.PI * 2, dist = 16 + r() * 10;
      const tx = kx + 2, ty = this.floorY - 30;
      this.particles.push({ type: 'charge', x: tx + Math.cos(ang) * dist, y: ty + Math.sin(ang) * dist, tx, ty, life: 10, max: 10, ci: r() < 0.5 ? CYAN : WHITE });
    }

    _spawnDust(x, n, dir) {
      const r = this.rng;
      for (let i = 0; i < n; i++) {
        const life = 14 + Math.floor(r() * 10);
        this.particles.push({ type: 'dust', x: x + (r() * 10 - 5), y: this.floorY - 1, vx: (dir || (r() < 0.5 ? -1 : 1)) * (0.2 + r() * 0.7), vy: -0.15 - r() * 0.3, life, max: life, r: 1 + r() * 1.5 });
      }
    }

    _stepParticles() {
      const fl = this.floorY;
      for (const p of this.particles) {
        p.life--;
        if (p.type === 'spark') {
          p.px = p.x; p.py = p.y; p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.96;
          if (p.y > fl - 1) { p.y = fl - 1; p.vy *= -0.4; p.vx *= 0.6; }
        } else if (p.type === 'chunk') {
          p.x += p.vx; p.y += p.vy; p.vy += p.g;
          if (p.y > fl - p.size) { p.y = fl - p.size; p.vy *= -0.38; p.vx *= 0.62; }
        } else if (p.type === 'dust') {
          p.x += p.vx; p.y += p.vy; p.vx *= 0.92; p.r += 0.12;
        } else if (p.type === 'charge') {
          p.x = lerp(p.x, p.tx, 0.25); p.y = lerp(p.y, p.ty, 0.25);
        } else if (p.type === 'shock') {
          p.r += p.big ? 3.2 : 2.2;
        }
      }
      this.particles = this.particles.filter((p) => p.life > 0);
    }

    _finFxEnvelope() {
      if (this.finFx <= 0) return 0;
      const t = this.finFxLen - this.finFx;
      return Math.min(1, t / 4, this.finFx / 8);
    }

    renderToCanvas() {
      const fb = this.fb, e = this.enemy, fx = this.fx;
      fb.ox = 0; fb.oy = 0;
      const finK = this.finFxLen ? this._finFxEnvelope() : 0;
      const sx = this.shakeX, sy = this.shakeY;
      const src = (finK > 0.5 ? this.bgDark : this.bg).buf, dst = fb.buf, W = this.W, H = this.H;
      dst.fill(PACK[K]);
      for (let y = 0; y < H; y++) {
        const yy = y - sy;
        if (yy < 0 || yy >= H) continue;
        const x0 = Math.max(0, sx), x1 = Math.min(W, W + sx);
        dst.set(src.subarray(yy * W + (x0 - sx), yy * W + (x1 - sx)), y * W + x0);
      }
      fb.ox = sx; fb.oy = sy;

      // Flickering wall torches
      if (finK <= 0.5) {
        const f = this.realFrame;
        for (const tx of this.torches) {
          const ty = Math.round(this.floorY * 0.48);
          const flick = Math.sin(f * 0.5 + tx) > 0.2 ? 1 : 0;
          fb.rect(tx - 2, ty + 1, 5, 2, DGRAY);
          fb.rect(tx - 1, ty - 1, 3, 2, GRAY);
          fb.rect(tx - 1, ty - 5 - flick, 3, 4 + flick, ORANGE);
          fb.rect(tx, ty - 4 - flick, 1, 3, YELLOW);
        }
      }

      const kx = this.knightX(), ex = e.x + this.enemyAtkDx();
      const shadow = (x, rx) => {
        for (let i = -Math.round(rx); i <= Math.round(rx); i++) {
          fb.px(x + i, this.floorY, K, 0.7);
          if (Math.abs(i) < rx - 2) fb.px(x + i, this.floorY + 1, K, 0.45);
        }
      };
      shadow(kx, Math.max(5, 9 - this.kH * 0.3));
      shadow(ex, Math.max(6, 13 - e.h * 0.3));

      const shakeOn = this.hitstop > 0 && fx.hitstop ? (this.realFrame % 2 ? 1 : -1) : 0;
      const jitter = this.stopTarget === 'enemy' ? shakeOn : 0;
      const kJitter = this.stopTarget === 'player' ? shakeOn : 0;

      // Brute enemy
      const st = fx.squash ? e.st : 0;
      let lean = e.hurt > 0 ? 4 * (e.hurt / e.hurtMax) : 0, raise = 0, punch = 0;
      const EA = this.enemyAtk;
      if (EA) {
        if (EA.phase === 'windup') { const p = easeOut(EA.t / ENEMY_ATTACK.windup); raise = p; lean = 2 * p; }
        else if (EA.phase === 'strike') { punch = 1; lean = -3; }
        else { const p = EA.t / ENEMY_ATTACK.recover; punch = p < 0.35 ? 1 : 1 - easeInOut((p - 0.35) / 0.65); lean = -3 * punch; }
      }
      drawBrute(this.eMask, {
        sx: 1 + st, sy: 1 - st * 0.75 + (e.hurt || EA ? 0 : Math.sin(this.simFrame * 0.08) * 0.03),
        lean, hurt: e.hurt > 0, walk: e.walk, raise, punch,
      });
      this.eMask.blit(fb, Math.round(ex - 30 + jitter), Math.round(this.floorY - 53 - e.h), e.flash > 0 ? WHITE : -1);

      // Starlight Knight
      const a = this.attack;
      let pose = this.kWalk && Math.floor(this.simFrame / 6) % 2 ? 'lunge' : 'stand', shear = 0;
      if (a) {
        if (a.phase === 'windup') shear = -a.T.back;
        else if (a.phase === 'active' || a.t < a.T.recover * 0.5) { pose = 'lunge'; shear = 1; }
      }
      let angle = this.swordAngle();
      if (this.kHurt > 0 || this.pendingKKB) { pose = this.kH > 0 ? 'lunge' : 'stand'; shear = -2; angle = 112; }
      const finCharge = a && a.name === 'finisher' && a.phase === 'windup';
      const prof = this.profile;
      let weaponStyle = 'sword';
      let knightRemap = null;
      if (prof) {
        const mhId = prof.equipped && prof.equipped.mainhand;
        if (mhId && GEAR_CATALOG[mhId] && GEAR_CATALOG[mhId].weaponStyle) weaponStyle = GEAR_CATALOG[mhId].weaponStyle;
        else if (prof.jobId === 'ranger') weaponStyle = 'bow';
        else if (prof.jobId === 'arcanist') weaponStyle = 'staff';
        const capeHex = prof.capeColor || '#b13e53';
        const armorHex = prof.armorTint || '#3b5dc9';
        knightRemap = {
          [RED]: hexToPack(capeHex),
          [PURPLE]: hexToPack(shadeHex(capeHex, 0.56)),
          [BLUE]: hexToPack(armorHex),
          [NAVY]: hexToPack(shadeHex(armorHex, 0.54)),
        };
      }
      drawKnight(this.kMask, { pose, shear, angle, weapon: weaponStyle, glow: finCharge && this.realFrame % 4 < 2 });
      const kmx = Math.round(kx - 29 + kJitter), kmy = Math.round(this.floorY - 49 - this.kH);
      this.kMask.blit(fb, kmx, kmy, this.kFlash > 0 ? WHITE : (finCharge && this.realFrame % 8 < 2 ? CYAN : -1), undefined, knightRemap);

      // Multi-tone pixel crescent slash smear
      if (fx.smear && a && (a.phase === 'active' || (a.phase === 'recover' && a.t < 4))) {
        const alpha = a.phase === 'active' ? 1 : 1 - a.t / 4;
        const scx = kmx + 29, scy = kmy + 38;
        const to = a.phase === 'active' ? angle : a.T.aEnd;
        fb.crescent(scx, scy, 7, a.T.smearR, a.T.aWind, to, (rt, sw) => {
          const tail = sw < 0.45 ? sw / 0.45 : 1;
          const al = alpha * tail;
          const edge = 0.35 + 0.45 * sw;
          if (rt < 1 - edge) return null;
          if (rt > 0.86) return [WHITE, al];
          if (rt > 0.6) return [CYAN, al];
          return [SKY, al * 0.85];
        });
      }

      // Particles
      for (const p of this.particles) {
        const lifeT = p.life / p.max;
        if (p.type === 'spark') {
          if (this.hitstop > 0) fb.px(p.x, p.y, p.ci);
          else fb.line(p.px, p.py, p.x, p.y, p.ci, lifeT > 0.3 ? 1 : lifeT / 0.3);
        } else if (p.type === 'chunk') {
          fb.rect(Math.round(p.x), Math.round(p.y), p.size, p.size, p.ci, lifeT > 0.25 ? 1 : lifeT / 0.25);
        } else if (p.type === 'dust') {
          fb.disc(Math.round(p.x), Math.round(p.y - p.r), p.r, LGRAY, lifeT * 0.7);
        } else if (p.type === 'charge') {
          fb.px(p.x, p.y, p.ci);
        } else if (p.type === 'shock') {
          fb.ring(p.x, p.y, p.r - (p.big ? 2.2 : 1.6), p.r, p.big ? WHITE : LGRAY, lifeT * 0.85);
        }
      }

      // Hit starburst + finisher radial speedlines
      for (const im of this.impacts) {
        const t = im.age, big = im.tier !== 'light', fin = im.tier === 'finisher';
        const c1 = im.tier === 'player' ? ORANGE : YELLOW, c2 = im.tier === 'player' ? RED : ORANGE;
        const s = fin ? 1.5 : big ? 1.2 : 0.85;
        if (t < 3) {
          fb.disc(im.x, im.y, (4 + t) * s, c1);
          fb.disc(im.x, im.y, (2.5 + t * 0.5) * s, WHITE);
          const L = (10 + t * 3) * s;
          for (const [dx, dy] of [[1, -0.35], [-1, 0.35], [0.3, -1], [-0.25, 1]]) {
            const n = Math.hypot(dx, dy);
            fb.line(im.x, im.y, im.x + (dx / n) * L, im.y + (dy / n) * L, WHITE);
            fb.line(im.x + 1, im.y, im.x + (dx / n) * L * 0.8 + 1, im.y + (dy / n) * L * 0.8, c1);
          }
        } else if (t < 8) {
          const rr = (5 + (t - 3) * 2.2) * s;
          fb.ring(im.x, im.y, rr - 1.6, rr, t < 5 ? c1 : c2, 1 - (t - 3) / 6);
        }
        if (fin && this.hitstop > 0) {
          for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2 + (i % 2) * 0.12;
            const r0 = 20 + (i % 3) * 5;
            fb.line(im.x + Math.cos(ang) * r0, im.y + Math.sin(ang) * r0 * 0.7, im.x + Math.cos(ang) * 240, im.y + Math.sin(ang) * 160, WHITE, 0.52);
          }
        }
      }

      // Floating BUFFER / DROP tags
      for (const t of this.tags) {
        const al = t.age > 22 ? 1 - (t.age - 22) / 10 : 1;
        fb.text(t.text, Math.round(kx - FB.textWidth(t.text, 1) / 2), Math.round(this.floorY - 34 - t.age * 0.35), t.ci, 1, K, al);
      }

      // Brief finisher white flash (no hard black letterbox bars that cut behind HUD plates)
      fb.ox = 0; fb.oy = 0;
      if (this.screenFlash > 0) fb.rect(0, 0, W, H, WHITE, this.screenFlash === 2 ? 0.36 : 0.18);

      this.offCtx.putImageData(this.fb.img, 0, 0);
      return this.offCanvas;
    }
  }

  // ==================== 3. 二阶阻尼弹簧与九宫格像素皮肤 ====================
  class Spring {
    constructor(initial = 0, omega = 26, zeta = 0.58) {
      this.value = initial; this.target = initial; this.vel = 0;
      this.omega = omega; this.zeta = zeta;
    }
    setImmediate(v) { this.value = v; this.target = v; this.vel = 0; }
    impulse(dv) { this.vel += dv; }
    step(dt, instant = false) {
      if (instant) { this.setImmediate(this.target); return this.value; }
      const h = Math.min(Math.max(dt, 0), 0.05);
      if (Math.abs(this.target - this.value) <= 1e-3 && Math.abs(this.vel) <= 1e-3) {
        this.value = this.target; this.vel = 0; return this.value;
      }
      const a = this.omega * this.omega * (this.target - this.value) - 2 * this.zeta * this.omega * this.vel;
      this.vel += a * h;
      this.value += this.vel * h;
      if (Math.abs(this.target - this.value) <= 1e-3 && Math.abs(this.vel) <= 1e-3) {
        this.value = this.target; this.vel = 0;
      }
      return this.value;
    }
  }

  function makeOffscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function buildNineSliceSprite(theme, variant = 'panel') {
    const c = makeOffscreen(24, 24);
    const g = c.getContext('2d');
    const bg = variant === 'slot' ? theme.slotBg : theme.panelBg;
    const tile = variant === 'slot' ? theme.slotHi : theme.panelTile;
    g.fillStyle = theme.outline;
    g.fillRect(1, 0, 22, 24); g.fillRect(0, 1, 24, 22);
    g.fillStyle = theme.borderMid;
    g.fillRect(2, 1, 20, 22); g.fillRect(1, 2, 22, 20);
    g.fillStyle = theme.borderHi;
    g.fillRect(2, 1, 20, 1); g.fillRect(1, 2, 1, 19);
    g.fillStyle = theme.borderLo;
    g.fillRect(2, 22, 20, 1); g.fillRect(22, 2, 1, 20); g.fillRect(2, 3, 20, 1);
    g.fillStyle = bg;
    g.fillRect(3, 3, 18, 18);
    g.fillStyle = tile;
    for (let y = 4; y < 20; y += 2) for (let x = 4; x < 20; x += 2) if (((x + y) >> 1) % 2 === 0) g.fillRect(x, y, 1, 1);
    g.fillStyle = theme.outline;
    g.fillRect(3, 3, 18, 1); g.fillRect(3, 20, 18, 1); g.fillRect(3, 3, 1, 18); g.fillRect(20, 3, 1, 18);
    if (variant === 'panel') {
      for (const [cx, cy] of [[2, 2], [19, 2], [2, 19], [19, 19]]) {
        g.fillStyle = theme.borderHi; g.fillRect(cx, cy, 3, 3);
        g.fillStyle = theme.borderLo; g.fillRect(cx + 2, cy + 2, 1, 1);
        g.fillStyle = theme.jewel; g.fillRect(cx + 1, cy + 1, 1, 1);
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
          if (ch !== '.' && ICON_COLORS[ch]) { g.fillStyle = ICON_COLORS[ch]; g.fillRect(x, y, 1, 1); }
        }
      }
      cache[name] = c;
    }
    return cache;
  }

  function drawNineSlice(ctx, sprite, x, y, w, h, pxScale = 2, slice = 7) {
    const sw = sprite.width, sh = sprite.height, cs = slice * pxScale;
    const midSrcW = sw - slice * 2, midSrcH = sh - slice * 2;
    const midTileW = midSrcW * pxScale, midTileH = midSrcH * pxScale;
    const ix = Math.round(x), iy = Math.round(y);
    const iw = Math.max(cs * 2, Math.round(w)), ih = Math.max(cs * 2, Math.round(h));
    ctx.imageSmoothingEnabled = false;

    ctx.save();
    ctx.beginPath(); ctx.rect(ix + cs, iy + cs, iw - cs * 2, ih - cs * 2); ctx.clip();
    for (let ty = iy + cs; ty < iy + ih - cs; ty += midTileH)
      for (let tx = ix + cs; tx < ix + iw - cs; tx += midTileW)
        ctx.drawImage(sprite, slice, slice, midSrcW, midSrcH, tx, ty, midTileW, midTileH);
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.rect(ix + cs, iy, iw - cs * 2, ih); ctx.clip();
    for (let tx = ix + cs; tx < ix + iw - cs; tx += midTileW) {
      ctx.drawImage(sprite, slice, 0, midSrcW, slice, tx, iy, midTileW, cs);
      ctx.drawImage(sprite, slice, sh - slice, midSrcW, slice, tx, iy + ih - cs, midTileW, cs);
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.rect(ix, iy + cs, iw, ih - cs * 2); ctx.clip();
    for (let ty = iy + cs; ty < iy + ih - cs; ty += midTileH) {
      ctx.drawImage(sprite, 0, slice, slice, midSrcH, ix, ty, cs, midTileH);
      ctx.drawImage(sprite, sw - slice, slice, slice, midSrcH, ix + iw - cs, ty, cs, midTileH);
    }
    ctx.restore();

    ctx.drawImage(sprite, 0, 0, slice, slice, ix, iy, cs, cs);
    ctx.drawImage(sprite, sw - slice, 0, slice, slice, ix + iw - cs, iy, cs, cs);
    ctx.drawImage(sprite, 0, sh - slice, slice, slice, ix, iy + ih - cs, cs, cs);
    ctx.drawImage(sprite, sw - slice, sh - slice, slice, slice, ix + iw - cs, iy + ih - cs, cs, cs);
  }

  // ==================== 4. 分层打击感 + UI 程序化音效引擎 ====================
  class UISound {
    constructor() {
      this.ctx = null; this.master = null; this.bgmGain = null; this.bgmFilter = null;
      this.muted = false; this.bgmOn = false; this.bgmTimer = null; this.bgmStep = 0;
    }
    ensure() {
      if (this.muted) return null;
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.65;
        this.master.connect(this.ctx.destination);
        this.bgmFilter = this.ctx.createBiquadFilter();
        this.bgmFilter.type = 'lowpass';
        this.bgmFilter.frequency.value = 18000;
        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0.16;
        this.bgmFilter.connect(this.bgmGain);
        this.bgmGain.connect(this.master);
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    _noise(dur) {
      const ac = this.ctx, n = Math.max(1, Math.floor(ac.sampleRate * dur));
      const b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const s = ac.createBufferSource(); s.buffer = b; return s;
    }
    _env(node, t, peak, dur) {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      node.connect(g); g.connect(this.master); return g;
    }
    _thump(f0, f1, dur, peak) {
      const ac = this.ctx, t = ac.currentTime, o = ac.createOscillator();
      o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      this._env(o, t, peak, dur); o.start(t); o.stop(t + dur + 0.02);
    }
    _band(freq, q, dur, peak, type = 'bandpass') {
      const ac = this.ctx, t = ac.currentTime, s = this._noise(dur), f = ac.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      s.connect(f); this._env(f, t, peak, dur); s.start(t);
    }
    _duck(level, back) {
      if (!this.bgmGain || !this.bgmOn) return;
      const t = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(t);
      this.bgmGain.gain.setValueAtTime(0.16 * level, t);
      this.bgmGain.gain.linearRampToValueAtTime(0.16, t + back);
    }
    _hurtLowpass() {
      if (!this.bgmFilter) return;
      const t = this.ctx.currentTime;
      this.bgmFilter.frequency.cancelScheduledValues(t);
      this.bgmFilter.frequency.setValueAtTime(680, t);
      this.bgmFilter.frequency.setValueAtTime(680, t + 0.22);
      this.bgmFilter.frequency.exponentialRampToValueAtTime(18000, t + 0.5);
    }
    setBgm(enabled) {
      this.bgmOn = Boolean(enabled);
      if (this.bgmOn) {
        this.ensure();
        if (!this.bgmTimer) {
          this.bgmTimer = setInterval(() => this._bgmTick(), 230);
        }
      } else if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }
    _bgmTick() {
      if (this.muted || !this.bgmOn || !this.ctx) return;
      const ac = this.ctx, t = ac.currentTime;
      const bass = [55, 55, 65.4, 55, 73.4, 55, 65.4, 49][this.bgmStep % 8];
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = bass;
      const g = ac.createGain(); g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(g); g.connect(this.bgmFilter); o.start(t); o.stop(t + 0.22);
      if (this.bgmStep % 2 === 0) {
        const k = ac.createOscillator(); k.frequency.setValueAtTime(120, t); k.frequency.exponentialRampToValueAtTime(40, t + 0.12);
        const kg = ac.createGain(); kg.gain.setValueAtTime(0.45, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        k.connect(kg); kg.connect(this.bgmFilter); k.start(t); k.stop(t + 0.15);
      }
      this.bgmStep++;
    }
    play(kind, tier) {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      if (kind === 'hit') {
        if (tier === 'light') { this._thump(170, 70, 0.12, 0.35); this._band(1900, 1.2, 0.06, 0.25); this._band(6500, 0.7, 0.025, 0.12, 'highpass'); }
        else if (tier === 'heavy') { this._thump(130, 45, 0.26, 0.65); this._band(1400, 1.0, 0.10, 0.40); this._band(5200, 0.7, 0.04, 0.16, 'highpass'); this._duck(0.35, 0.30); }
        else {
          this._thump(110, 32, 0.48, 0.85); this._thump(55, 30, 0.65, 0.5); this._band(1100, 0.8, 0.16, 0.5); this._band(4800, 0.7, 0.06, 0.2, 'highpass');
          const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = 1320; this._env(o, t, 0.08, 0.55); o.start(t); o.stop(t + 0.58);
          this._duck(0.20, 0.55);
        }
      } else if (kind === 'swing') {
        const s = this._noise(0.14), f = ac.createBiquadFilter();
        f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(500, t);
        f.frequency.exponentialRampToValueAtTime(tier === 'light' ? 2600 : 1800, t + 0.12);
        s.connect(f); this._env(f, t, tier === 'light' ? 0.12 : 0.2, 0.14); s.start(t);
      } else if (kind === 'windup' && tier === 'finisher') {
        const o = ac.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.26);
        const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
        o.connect(f); this._env(f, t, 0.06, 0.28); o.start(t); o.stop(t + 0.30);
      } else if (kind === 'wall') {
        this._thump(90, 40, 0.2, 0.5); this._band(700, 1, 0.08, 0.25);
      } else if (kind === 'enemyWindup') {
        const o = ac.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(115, t + 0.18);
        const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
        o.connect(f); this._env(f, t, 0.12, 0.2); o.start(t); o.stop(t + 0.22);
      } else if (kind === 'enemySwing') {
        this._band(380, 1.2, 0.12, 0.18);
      } else if (kind === 'playerHit') {
        this._thump(140, 38, 0.24, 0.65); this._band(900, 1.0, 0.09, 0.35); this._band(4200, 0.8, 0.04, 0.14, 'highpass'); this._hurtLowpass();
      } else if (kind === 'buffered') {
        const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = 880; this._env(o, t, 0.03, 0.05); o.start(t); o.stop(t + 0.06);
      } else if (kind === 'dropped') {
        const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = 140; this._env(o, t, 0.05, 0.08); o.start(t); o.stop(t + 0.09);
      } else if (kind === 'cursor' || kind === 'move') {
        const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(980, t + 0.045);
        this._env(o, t, 0.07, 0.055); o.start(t); o.stop(t + 0.06);
      } else if (kind === 'press' || kind === 'confirm') {
        const o = ac.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(340, t); o.frequency.exponentialRampToValueAtTime(560, t + 0.05);
        this._env(o, t, 0.055, 0.065); o.start(t); o.stop(t + 0.075);
      } else if (kind === 'tab') {
        const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(480, t); o.frequency.exponentialRampToValueAtTime(720, t + 0.06);
        this._env(o, t, 0.06, 0.07); o.start(t); o.stop(t + 0.08);
      } else if (kind === 'equip') {
        this._thump(220, 120, 0.09, 0.25);
        const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(520, t); o.frequency.setValueAtTime(780, t + 0.04);
        this._env(o, t, 0.09, 0.14); o.start(t); o.stop(t + 0.16);
      } else if (kind === 'heal') {
        const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(440, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.18);
        this._env(o, t, 0.09, 0.22); o.start(t); o.stop(t + 0.24);
      } else if (kind === 'ribbon' || kind === 'loot') {
        const o = ac.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(523.25, t); o.frequency.setValueAtTime(659.25, t + 0.06);
        o.frequency.setValueAtTime(783.99, t + 0.12); o.frequency.setValueAtTime(1046.5, t + 0.18);
        this._env(o, t, 0.09, 0.34); o.start(t); o.stop(t + 0.36);
      } else if (kind === 'rank') {
        this._thump(150, 55, 0.22, 0.55);
        const o = ac.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(587.33, t); o.frequency.setValueAtTime(880, t + 0.07); o.frequency.setValueAtTime(1174.66, t + 0.14);
        this._env(o, t, 0.11, 0.38); o.start(t); o.stop(t + 0.40);
      } else if (kind === 'skip') {
        const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(780, t); o.frequency.exponentialRampToValueAtTime(1240, t + 0.07);
        this._env(o, t, 0.06, 0.08); o.start(t); o.stop(t + 0.09);
      } else if (kind === 'conflict') {
        const o = ac.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(210, t); o.frequency.setValueAtTime(165, t + 0.07);
        this._env(o, t, 0.07, 0.16); o.start(t); o.stop(t + 0.18);
      }
    }
  }

  // ==================== 5. 融合场景：CombatArena + UIDirector ====================
  class PixelUIScene {
    constructor(opts = {}) {
      this.deadMode = Boolean(opts.deadMode);
      this.aspect = opts.aspect || '16:9';
      this.themeId = opts.theme || 'astral';
      this.onAudio = opts.onAudio || null;
      this.config = Object.assign({
        spring: true, cascade: true, glideCursor: true, ghostBar: true,
        hitfeelLink: true, shimmerFloat: true, pixelSnap: false,
        reduceMotion: false, showGuides: false, showZoneOverlay: false,
        omega: 26, zeta: 0.58, staggerMs: 22, ghostHoldMs: 180, safeMarginPct: 4.0,
      }, opts.config || {});

      this.screen = opts.screen || 'combat';
      this.combatGenre = opts.combatGenre || 'arpg';
      this._screenInited = {};
      this.profile = Object.assign({
        name: '星辉骑士', jobId: 'knight', level: 12, facing: 1, pose: 'idle', poseTimer: 0,
        hairStyle: 0, capeColor: '#b13e53', armorTint: '#3b5dc9',
        stats: { str: 14, agi: 10, int: 8, vit: 13, spi: 9, luk: 10, points: 4 },
        equipped: {
          helm: 'helm_iron', armor: 'armor_astral', cape: 'cape_crimson',
          mainhand: 'sword', offhand: 'shield', gloves: 'gloves_leather', ring: 'ring', boots: 'boots_wind',
        },
      }, opts.profile || {});

      this.icons = buildIconCache();
      this.sprites = {};
      this.panelSurfaceCache = new Map();
      this._backdropCache = new Map();
      this._paperdollCanvas = makeOffscreen(28, 32);
      this._ensureSprites();

      this.realTime = 0;
      const sz = this.getCanvasSize();
      this.arena = new CombatArena(Math.ceil(sz.w / 3), Math.ceil(sz.h / 3), {
        deadMode: this.deadMode,
        bgMode: this.getTheme().bgMode,
        profile: this.profile,
        seed: opts.seed || 17,
        onEvent: (type, data) => this._onCombatEvent(type, data),
      });

      // Shared Glide Cursor springs (used by all screens via drawGlideCursor)
      this._glideX = new Spring(0, 34, 0.72);
      this._glideY = new Spring(0, 34, 0.72);
      this._glideW = new Spring(48, 34, 0.72);
      this._glideH = new Spring(32, 34, 0.72);
      this._glideTarget = null;
      this._glideInit = false;

      // Turn-Based JRPG / Roguelike Deckbuilder Combat State (Screen 6 'turncards')
      this.turnState = {
        turnOrder: [
          { id: 'knight', name: '骑士', icon: 'sword', isPlayer: true },
          { id: 'boss', name: '巨兽', icon: 'skull', isPlayer: false },
          { id: 'ranger', name: '游侠', icon: 'bow', isPlayer: true },
          { id: 'knight2', name: '骑士', icon: 'sword', isPlayer: true },
        ],
        turnIdx: 0,
        turnCount: 1,
        mana: 3, maxMana: 3,
        shield: 8,
        breakMax: 3, breakCur: 2,
        intentName: '蓄力重劈', intentDmg: 28, intentStunned: false,
        selectedCard: 0,
        cards: [
          { id: 'star_slash', name: '星陨斩', cost: 1, icon: 'sword', color: '#ffd166', tag: '攻击', desc: '造成 38 伤害', type: 'atk', dmg: 38, breakDmg: 1, tier: 'heavy' },
          { id: 'aegis_guard', name: '圣盾格挡', cost: 1, icon: 'shield', color: '#6be3ff', tag: '防御', desc: '获得 +16 护盾', type: 'def', shield: 16 },
          { id: 'armor_break', name: '破甲重击', cost: 2, icon: 'relic', color: '#ff758f', tag: '破盾', desc: '72 伤 · 破 2 盾', type: 'break', dmg: 72, breakDmg: 2, tier: 'finisher' },
          { id: 'elixir_bloom', name: '秘药回春', cost: 1, icon: 'potion', color: '#7ef29d', tag: '恢复', desc: '恢复 +30 生命', type: 'heal', heal: 30 },
        ],
        cardLifts: [0, 1, 2, 3].map((i) => new Spring(i === 0 ? 1 : 0, 34, 0.56)),
        cardScales: [0, 1, 2, 3].map(() => new Spring(1, 36, 0.54)),
        note: '', noteTimer: 0,
      };

      // Tactical SRPG Combat State (Screen 7 'combat' sub-mode 'srpg')
      this.srpgState = {
        cols: 7, rows: 5,
        knight: { c: 2, r: 2, hp: 96, maxHp: 96, ghostHp: 96, hold: 0 },
        boss: { c: 4, r: 2, hp: 120, maxHp: 120, ghostHp: 120, hold: 0 },
        targets: [
          { c: 3, r: 2, label: '高地突击', terrain: '石阶高地', elev: 'ΔH+2', dodge: '+15%', hit: 92, crit: 24, dmg: 64, counter: 12 },
          { c: 4, r: 1, label: '侧翼包抄', terrain: '残垣石墙', elev: 'ΔH+1', dodge: '+10%', hit: 96, crit: 32, dmg: 58, counter: 8 },
          { c: 3, r: 3, label: '低地牵制', terrain: '浅滩石径', elev: 'ΔH 0', dodge: '+5%', hit: 85, crit: 16, dmg: 48, counter: 18 },
          { c: 2, r: 1, label: '高台警戒', terrain: '守望箭台', elev: 'ΔH+3', dodge: '+25%', hit: 88, crit: 20, dmg: 42, counter: 0 },
        ],
        commands: [
          { id: 'attack', label: '⚔攻击' },
          { id: 'skill', label: '✦战技' },
          { id: 'wait', label: '🛡待命' },
          { id: 'undo', label: '↩悔棋' },
        ],
        targetIdx: 0,
        cmdIdx: 0,
        history: [],
        strikeFlash: 0,
        note: '', noteTimer: 0,
      };

      // Player Knight HUD Ghost Bar
      this.hpMax = 100; this.hp = 96; this.hpGhost = 96; this.hpHealPreview = 96;
      this.ghostHoldRemain = 0; this.hpFlashFrames = 0;
      this.hpBarShake = new Spring(0, 48, 0.44);
      this.hurtEdgeAlpha = 0;
      this.mp = 82;

      // Boss Brute HUD Ghost Bar + Spring Combo Badge
      this.bossMax = 300; this.bossHp = 300; this.bossGhost = 300;
      this.bossHoldRemain = 0; this.bossFlashFrames = 0;
      this.bossBarShake = new Spring(0, 48, 0.44);
      this.combo = 0; this.comboTimer = 0;
      this.comboScale = new Spring(1, 36, 0.48);

      // Gold Rolling Counter
      this.goldTarget = 1240; this.goldDisplay = 1240;
      this.goldScale = new Spring(1, 34, 0.56);

      // Inventory Cascade + Glide Cursor + Tooltip
      this.bagOpen = Boolean(opts.bagOpen);
      this.bagSpring = new Spring(this.bagOpen ? 1 : 0, this.config.omega, this.config.zeta);
      this.bagOpenElapsed = this.bagOpen ? 1.0 : 0;
      this.slotSprings = ITEMS.map(() => new Spring(this.bagOpen ? 1 : 0, this.config.omega + 2, this.config.zeta));
      this.focusIdx = 0;
      this.cursorX = new Spring(0, 34, 0.72); this.cursorY = new Spring(0, 34, 0.72);
      this.cursorW = new Spring(48, 34, 0.72); this.cursorH = new Spring(48, 34, 0.72);
      this.cursorInitialized = false;
      this.tooltipSpring = new Spring(1, 32, 0.65);

      // Tactile Pixel Action Bar Buttons (1f press sink + spring bounce)
      this.buttons = [
        { id: 'light', key: 'J', label: '轻击', pressFrames: 0, scale: new Spring(1, 38, 0.52) },
        { id: 'heavy', key: 'K', label: '重击', pressFrames: 0, scale: new Spring(1, 38, 0.52) },
        { id: 'finisher', key: 'L', label: '终结', pressFrames: 0, scale: new Spring(1, 38, 0.52) },
        { id: 'enemy', key: 'H', label: '挨打', pressFrames: 0, scale: new Spring(1, 38, 0.52) },
        { id: 'heal', key: 'O', label: '秘药', pressFrames: 0, scale: new Spring(1, 38, 0.52) },
        { id: 'bag', key: 'I', label: '背包', pressFrames: 0, scale: new Spring(1, 38, 0.52) },
      ];

      this.ribbon = {
        active: false, title: '终结技破防 · 星陨古剑', subtitle: '+240 星币 · 暴击斩杀',
        timer: 0, duration: 2.2, width: new Spring(0, 24, 0.56), sheen: 0,
      };

      this.damagePool = Array.from({ length: 12 }, () => ({
        active: false, text: '', x: 0, y: 0, vy: 0, life: 0, maxLife: 0.85,
        color: '#ffd166', isCrit: false, scale: new Spring(1, 32, 0.5),
      }));

      this.comboQueue = [];
      this._syncArenaFx();
      if (this.screen !== 'combat') {
        const def = this._ensureScreenInit(this.screen);
        if (def && typeof def.onEnter === 'function') def.onEnter(this);
      }
    }

    _ensureSprites() {
      for (const [id, th] of Object.entries(THEMES)) {
        this.sprites[id] = {
          panel: buildNineSliceSprite(th, 'panel'),
          slot: buildNineSliceSprite(th, 'slot'),
        };
      }
    }

    getTheme() { return THEMES[this.themeId] || THEMES.astral; }

    getCanvasSize() {
      // Exact multiples of 6 (divisible by both 3x world pixels & 2x 9-slice) -> zero pixel-column tearing!
      if (this.aspect === '21:9') return { w: 756, h: 324 };
      if (this.aspect === '16:10') return { w: 672, h: 420 };
      if (this.aspect === '9:16') return { w: 324, h: 576 };
      return { w: 672, h: 378 };
    }

    setTheme(themeId) {
      this.themeId = themeId;
      this._backdropCache.clear();
      const sz = this.getCanvasSize();
      this.arena.resize(Math.ceil(sz.w / 3), Math.ceil(sz.h / 3), this.getTheme().bgMode);
    }

    syncSize() {
      const sz = this.getCanvasSize();
      this._glideInit = false;
      this.cursorInitialized = false;
      this._backdropCache.clear();
      this.arena.resize(Math.ceil(sz.w / 3), Math.ceil(sz.h / 3), this.getTheme().bgMode);
    }

    _getScreenDef(id = this.screen) {
      return (global.PixelUILib && global.PixelUILib._screenDefs && global.PixelUILib._screenDefs[id]) || null;
    }

    _ensureScreenInit(id) {
      if (id === 'combat') return null;
      const def = this._getScreenDef(id);
      if (def && !this._screenInited[id]) {
        this._screenInited[id] = true;
        if (typeof def.init === 'function') def.init(this);
      }
      return def;
    }

    setScreen(id) {
      const valid = ['title', 'options', 'charcreate', 'overworld', 'paperdoll', 'progression', 'combat', 'settlement', 'poki', 'ioslobby', 'builder', 'genres'];
      const target = valid.includes(id) ? id : 'combat';
      this.screen = target;
      this._glideInit = false;
      this._glideTarget = null;
      this.cursorInitialized = false;
      if (target !== 'combat') {
        const def = this._ensureScreenInit(target);
        if (def && typeof def.onEnter === 'function') def.onEnter(this);
      } else {
        this.arena.profile = this.profile;
      }
      this.playSfx('tab');
    }

    setCombatGenre(genre) {
      this.combatGenre = (genre === 'turncards' || genre === 'srpg') ? genre : 'arpg';
      this._glideInit = false;
      this._glideTarget = null;
      this.playSfx('tab');
    }

    triggerScreenAction(actionId) {
      if (this.screen !== 'combat') {
        const def = this._ensureScreenInit(this.screen);
        if (def && typeof def.triggerAction === 'function') def.triggerAction(this, actionId);
        return;
      }
      if (this.combatGenre === 'turncards') {
        this._triggerTurnAction(actionId);
        return;
      }
      if (this.combatGenre === 'srpg') {
        this._triggerSrpgAction(actionId);
        return;
      }
      if (actionId === 'light') this.triggerAttack('light');
      else if (actionId === 'heavy') this.triggerAttack('heavy');
      else if (actionId === 'finisher') this.triggerAttack('finisher');
      else if (actionId === 'combo') this.triggerComboSequence();
      else if (actionId === 'hurt' || actionId === 'enemy') this.triggerEnemyAttack();
      else if (actionId === 'heal') this.triggerHeal(35);
      else if (actionId === 'loot') this.triggerLoot(350);
      else if (actionId === 'bag') this.toggleBag();
      else if (actionId === 'prev') this.moveFocus(-1);
      else if (actionId === 'next') this.moveFocus(1);
    }

    getSafeRect() {
      const { w, h } = this.getCanvasSize();
      const sx = this.deadMode ? 0 : Math.round(w * (this.config.safeMarginPct / 100));
      const sy = this.deadMode ? 0 : Math.round(h * (this.config.safeMarginPct / 100));
      const isIos = this.aspect === '9:16';
      const top = this.deadMode ? 0 : (isIos ? Math.max(sy, 26) : sy);
      const bottom = this.deadMode ? 0 : (isIos ? Math.max(sy, 18) : sy);
      return { x: sx, y: top, w: w - sx * 2, h: h - top - bottom, sm: Math.min(sx, sy), sx, sy, top, bottom };
    }

    playSfx(kind, tier) {
      this._emitAudio(kind, tier);
    }

    drawIcon(ctx, iconId, x, y, size = 24) {
      const spr = this.icons[iconId] || this.icons.sword;
      if (!spr) return;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spr, Math.round(x), Math.round(y), Math.round(size), Math.round(size));
      ctx.restore();
    }

    drawPanel(ctx, x, y, w, h, variant = 'normal', scale = 1) {
      const th = this.getTheme();
      const spVar = variant === 'slot' ? 'slot' : 'panel';
      if (scale !== 1 && scale > 0.01) {
        const cx = x + w / 2, cy = y + h / 2;
        ctx.save();
        ctx.translate(this._snap(cx), this._snap(cy));
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
        this._drawPanelBox(ctx, th, x, y, w, h, spVar);
        ctx.restore();
      } else {
        this._drawPanelBox(ctx, th, x, y, w, h, spVar);
      }
    }

    drawSlot(ctx, x, y, w, h, opts = {}) {
      const th = this.getTheme();
      const scale = opts.scale === undefined ? 1 : opts.scale;
      const ix = Math.round(x), iy = Math.round(y), iw = Math.round(w), ih = Math.round(h);
      ctx.save();
      if (scale !== 1 && scale > 0.01) {
        const cx = ix + iw / 2, cy = iy + ih / 2;
        ctx.translate(this._snap(cx), this._snap(cy));
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
      }
      this._drawPanelBox(ctx, th, ix, iy, iw, ih, 'slot');
      if (!this.deadMode && opts.rarityColor) {
        ctx.fillStyle = opts.rarityColor;
        ctx.fillRect(ix + 6, iy + ih - 5, Math.max(4, iw - 12), 2);
      }
      if (!this.deadMode && opts.targetHighlight) {
        const pulse = this._effectiveMotion() ? (0.55 + 0.45 * Math.sin(this.realTime * 7.5)) : 0.9;
        ctx.strokeStyle = `rgba(255, 224, 120, ${pulse.toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(ix + 2, iy + 2, iw - 4, ih - 4);
      }
      if (opts.selected) {
        if (this.deadMode) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(ix + 1, iy + 1, iw - 2, ih - 2);
        } else {
          ctx.fillStyle = 'rgba(255, 232, 148, 0.10)';
          ctx.fillRect(ix + 4, iy + 4, Math.max(2, iw - 8), Math.max(2, ih - 8));
        }
      }
      if (opts.iconId) {
        const iconSz = Math.max(16, Math.min(iw, ih) - 12);
        this.drawIcon(ctx, opts.iconId, ix + Math.round((iw - iconSz) / 2), iy + Math.round((ih - iconSz) / 2) - 1, iconSz);
      }
      ctx.restore();
    }

    drawBar(ctx, x, y, w, h, ratio, ghostRatio = 0, healRatio = 0, fillHex, hiHex) {
      const th = this.getTheme();
      const fam = this.deadMode ? 'dead' : (th.styleFamily || 'pixel');
      const ix = Math.round(x), iy = Math.round(y), iw = Math.max(8, Math.round(w)), ih = Math.max(4, Math.round(h));
      const r = clamp(Number(ratio) || 0, 0, 1);
      const gr = clamp(Number(ghostRatio) || 0, 0, 1);
      const hr = clamp(Number(healRatio) || 0, 0, 1);
      const fw = Math.round(iw * r);
      const fillCol = fillHex || th.hp;
      const hiCol = hiHex || th.hpHi;

      ctx.save();
      if (fam === 'juicy' || fam === 'cozy') {
        const rad = Math.min(Math.floor(ih / 2), fam === 'juicy' ? 6 : 3);
        const rr = (bx, by, bw, bh, br) => {
          const rr0 = Math.min(br, bw / 2, bh / 2);
          ctx.beginPath();
          ctx.moveTo(bx + rr0, by);
          ctx.lineTo(bx + bw - rr0, by);
          ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + rr0);
          ctx.lineTo(bx + bw, by + bh - rr0);
          ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - rr0, by + bh);
          ctx.lineTo(bx + rr0, by + bh);
          ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - rr0);
          ctx.lineTo(bx, by + rr0);
          ctx.quadraticCurveTo(bx, by, bx + rr0, by);
          ctx.closePath();
        };
        rr(ix - 2, iy - 2, iw + 4, ih + 4, rad + 2);
        ctx.fillStyle = th.outline;
        ctx.fill();
        rr(ix, iy, iw, ih, rad);
        ctx.fillStyle = th.slotBg;
        ctx.fill();
        ctx.save();
        ctx.clip();
        if (hr > r) { ctx.fillStyle = th.heal; ctx.fillRect(ix, iy, Math.round(iw * hr), ih); }
        if (this.config.ghostBar && gr > r) { ctx.fillStyle = th.ghost; ctx.fillRect(ix, iy, Math.round(iw * gr), ih); }
        if (fw > 0) {
          ctx.fillStyle = fillCol;
          ctx.fillRect(ix, iy, fw, ih);
          if (fam === 'juicy' && ih >= 5) {
            ctx.fillStyle = 'rgba(255,255,255,0.34)';
            ctx.fillRect(ix + 2, iy + 1, Math.max(2, fw - 4), Math.max(2, Math.floor(ih * 0.32)));
          } else if (ih >= 5) {
            ctx.fillStyle = hiCol;
            ctx.fillRect(ix, iy + 1, fw, 2);
          }
        }
        ctx.restore();
      } else if (fam === 'pop') {
        const skew = Math.min(4, Math.floor(ih * 0.35));
        const poly = (bx, by, bw, bh) => {
          ctx.beginPath();
          ctx.moveTo(bx + skew, by);
          ctx.lineTo(bx + bw, by);
          ctx.lineTo(bx + bw - skew, by + bh);
          ctx.lineTo(bx, by + bh);
          ctx.closePath();
        };
        poly(ix - 2, iy - 2, iw + 4, ih + 4);
        ctx.fillStyle = th.outline;
        ctx.fill();
        poly(ix, iy, iw, ih);
        ctx.fillStyle = th.slotBg;
        ctx.fill();
        ctx.save();
        ctx.clip();
        if (hr > r) { ctx.fillStyle = th.heal; ctx.fillRect(ix, iy, Math.round(iw * hr), ih); }
        if (this.config.ghostBar && gr > r) { ctx.fillStyle = th.ghost; ctx.fillRect(ix, iy, Math.round(iw * gr), ih); }
        ctx.fillStyle = fillCol;
        ctx.fillRect(ix, iy, fw, ih);
        if (fw > 3) { ctx.fillStyle = hiCol; ctx.fillRect(ix, iy, fw, 2); }
        ctx.restore();
      } else {
        ctx.fillStyle = this.deadMode ? '#22252e' : (fam === 'minimal' || fam === 'scifi' ? th.borderLo : th.outline);
        ctx.fillRect(ix - 1, iy - 1, iw + 2, ih + 2);
        if (fam === 'pixel') {
          ctx.fillStyle = th.outline;
          ctx.fillRect(ix - 2, iy - 2, iw + 4, ih + 4);
        }
        ctx.fillStyle = this.deadMode ? '#303440' : th.slotBg;
        ctx.fillRect(ix, iy, iw, ih);
        if (!this.deadMode && hr > r) {
          ctx.fillStyle = th.heal;
          ctx.fillRect(ix, iy, Math.round(iw * hr), ih);
        }
        if (!this.deadMode && this.config.ghostBar && gr > r) {
          ctx.fillStyle = th.ghost;
          ctx.fillRect(ix, iy, Math.round(iw * gr), ih);
        }
        ctx.fillStyle = fillCol;
        ctx.fillRect(ix, iy, fw, ih);
        if (!this.deadMode && fw > 2 && ih >= 5 && fam !== 'minimal') {
          ctx.fillStyle = hiCol;
          ctx.fillRect(ix, iy + 1, fw, Math.min(2, ih - 2));
        }
        if (fam === 'scifi' && iw >= 24) {
          // Segmented holographic energy cells
          ctx.fillStyle = th.outline;
          for (let sx = ix + 8; sx < ix + iw - 2; sx += 8) ctx.fillRect(sx, iy, 1, ih);
        } else if (fam === 'gothic') {
          ctx.strokeStyle = th.borderMid;
          ctx.lineWidth = 1;
          ctx.strokeRect(ix - 1.5, iy - 1.5, iw + 3, ih + 3);
        } else if (fam === 'anime' && fw > 2) {
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(ix, iy, fw, 1);
          ctx.strokeStyle = 'rgba(143, 242, 255, 0.55)';
          ctx.lineWidth = 1;
          ctx.strokeRect(ix - 0.5, iy - 0.5, iw + 1, ih + 1);
        }
      }
      ctx.restore();
    }

    drawGlideCursor(ctx, rect) {
      if (!rect || rect.w <= 0 || rect.h <= 0) return;
      const th = this.getTheme();
      const fam = th.styleFamily || 'pixel';
      this._glideTarget = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
      if (this.deadMode) {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(Math.round(rect.x) + 1, Math.round(rect.y) + 1, Math.round(rect.w) - 2, Math.round(rect.h) - 2);
        ctx.restore();
        return;
      }
      const instant = !this._glideInit || !this._effectiveMotion() || !this.config.glideCursor;
      if (instant) {
        this._glideX.setImmediate(rect.x);
        this._glideY.setImmediate(rect.y);
        this._glideW.setImmediate(rect.w);
        this._glideH.setImmediate(rect.h);
        this._glideInit = true;
      } else {
        this._glideX.target = rect.x;
        this._glideY.target = rect.y;
        this._glideW.target = rect.w;
        this._glideH.target = rect.h;
      }
      const pad = this._effectiveMotion() ? 2 + Math.sin(this.realTime * 5.2) * 1.4 : 2;
      const fx = this._snap(this._glideX.value - pad);
      const fy = this._snap(this._glideY.value - pad);
      const fw = this._snap(this._glideW.value + pad * 2);
      const fh = this._snap(this._glideH.value + pad * 2);
      const leg = Math.min(10, Math.max(6, Math.floor(Math.min(fw, fh) * 0.28)));
      ctx.save();
      if (fam === 'juicy') {
        const rad = Math.min(10, Math.floor(Math.min(fw, fh) * 0.3));
        ctx.strokeStyle = th.outline;
        ctx.lineWidth = 4;
        this._strokeRoundedRect(ctx, fx, fy, fw, fh, rad);
        ctx.strokeStyle = th.cursor;
        ctx.lineWidth = 2.2;
        this._strokeRoundedRect(ctx, fx, fy, fw, fh, rad);
      } else if (fam === 'pop') {
        ctx.strokeStyle = th.borderMid;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(fx + 2, fy + 2, fw, fh);
        ctx.strokeStyle = th.cursor;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(fx, fy, fw, fh);
      } else if (fam === 'minimal' || fam === 'scifi') {
        ctx.strokeStyle = th.cursor;
        ctx.lineWidth = fam === 'scifi' ? 2 : 1.5;
        const corners = [
          [fx, fy, 1, 1], [fx + fw, fy, -1, 1],
          [fx, fy + fh, 1, -1], [fx + fw, fy + fh, -1, -1],
        ];
        for (const [cx0, cy0, dx, dy] of corners) {
          ctx.beginPath();
          ctx.moveTo(cx0, cy0 + dy * leg);
          ctx.lineTo(cx0, cy0);
          ctx.lineTo(cx0 + dx * leg, cy0);
          ctx.stroke();
        }
        if (fam === 'scifi') {
          ctx.fillStyle = th.jewel;
          ctx.fillRect(fx + Math.round(fw / 2) - 4, fy - 1, 8, 2);
          ctx.fillRect(fx + Math.round(fw / 2) - 4, fy + fh - 1, 8, 2);
        }
      } else if (fam === 'cozy') {
        ctx.setLineDash([5, 3]);
        ctx.strokeStyle = th.cursor;
        ctx.lineWidth = 2;
        this._strokeRoundedRect(ctx, fx, fy, fw, fh, 6);
        ctx.setLineDash([]);
      } else if (fam === 'gothic') {
        ctx.strokeStyle = th.borderHi;
        ctx.lineWidth = 1.6;
        const corners = [
          [fx, fy, 1, 1], [fx + fw, fy, -1, 1],
          [fx, fy + fh, 1, -1], [fx + fw, fy + fh, -1, -1],
        ];
        for (const [cx0, cy0, dx, dy] of corners) {
          ctx.beginPath();
          ctx.moveTo(cx0, cy0 + dy * leg); ctx.lineTo(cx0, cy0); ctx.lineTo(cx0 + dx * leg, cy0);
          ctx.stroke();
          // Gothic diamond corner stud
          ctx.fillStyle = th.jewel;
          ctx.beginPath();
          ctx.moveTo(cx0, cy0 - 3); ctx.lineTo(cx0 + 3, cy0); ctx.lineTo(cx0, cy0 + 3); ctx.lineTo(cx0 - 3, cy0);
          ctx.closePath(); ctx.fill();
        }
      } else if (fam === 'anime') {
        const gr = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
        gr.addColorStop(0, th.borderHi);
        gr.addColorStop(1, th.jewel);
        ctx.strokeStyle = gr;
        ctx.lineWidth = 1.8;
        this._strokeRoundedRect(ctx, fx, fy, fw, fh, 4);
        // 4-point star sparkles on top-left & bottom-right
        ctx.fillStyle = '#ffffff';
        for (const [sx0, sy0] of [[fx, fy], [fx + fw, fy + fh]]) {
          ctx.fillRect(sx0 - 4, sy0 - 0.5, 8, 1.5);
          ctx.fillRect(sx0 - 0.5, sy0 - 4, 1.5, 8);
        }
      } else {
        const drawCorner = (x0, y0, dx, dy) => {
          ctx.fillStyle = th.outline;
          ctx.fillRect(x0 - 1, y0 - 1, dx * leg + (dx > 0 ? 2 : -2), 5);
          ctx.fillRect(x0 - 1, y0 - 1, 5, dy * leg + (dy > 0 ? 2 : -2));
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
    }

    _traceRoundedRect(ctx, x, y, w, h, r) {
      const rr = Math.max(0, Math.min(r, w / 2, h / 2));
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }

    _strokeRoundedRect(ctx, x, y, w, h, r) {
      this._traceRoundedRect(ctx, x, y, w, h, r);
      ctx.stroke();
    }

    drawWorldBackdrop(ctx, mode = 'dungeon') {
      const sz = this.getCanvasSize();
      const W = Math.ceil(sz.w / 3), H = Math.ceil(sz.h / 3);
      const th = this.getTheme();
      const key = `${mode}:${th.id}:${W}x${H}`;
      let baseCanvas = this._backdropCache.get(key);
      if (!baseCanvas) {
        const fb = new FB(W, H);
        const isLight = th.isLight;
        const isObs = th.bgMode === 'obsidian';
        if (mode === 'title') {
          const horizon = Math.round(H * 0.68);
          for (let y = 0; y < H; y++) {
            let c;
            if (isLight) c = y < horizon * 0.45 ? BLUE : y < horizon * 0.8 ? SKY : CYAN;
            else if (isObs) c = y < horizon * 0.45 ? K : y < horizon * 0.8 ? PURPLE : DGRAY;
            else c = y < horizon * 0.45 ? K : y < horizon * 0.82 ? NAVY : BLUE;
            fb.rect(0, y, W, 1, c);
            if (y > 4 && y % 9 === 0) for (let x = (y % 2); x < W; x += 2) fb.px(x, y, isLight ? SKY : K, 0.35);
          }
          // Moon / Astral Halo
          const mx = Math.round(W * 0.78), my = Math.round(H * 0.24);
          fb.disc(mx, my, 12, isLight ? YELLOW : CYAN, 0.28);
          fb.disc(mx, my, 8, isLight ? WHITE : YELLOW);
          // Distant mountain ridge
          for (let x = 0; x < W; x++) {
            const ridge = horizon - Math.round(10 + Math.sin(x * 0.05) * 7 + Math.cos(x * 0.13) * 4);
            fb.rect(x, ridge, 1, H - ridge, isLight ? TEAL : DGRAY);
          }
          // Pixel Castle Silhouette
          const cx = Math.round(W * 0.72);
          const cy = horizon - 28;
          fb.rect(cx - 22, cy + 10, 44, 24, isLight ? NAVY : K);
          fb.rect(cx - 26, cy + 4, 10, 30, isLight ? NAVY : K);
          fb.rect(cx + 16, cy + 4, 10, 30, isLight ? NAVY : K);
          fb.rect(cx - 7, cy - 6, 14, 40, isLight ? NAVY : K);
          fb.rect(cx - 2, cy - 12, 4, 8, isLight ? NAVY : K);
          fb.rect(cx - 1, cy - 16, 2, 5, RED);
          // Warm castle windows
          for (const [wx, wy] of [[cx - 23, cy + 10], [cx + 19, cy + 10], [cx - 2, cy + 2], [cx - 2, cy + 12], [cx - 12, cy + 18], [cx + 8, cy + 18]]) {
            fb.rect(wx, wy, 3, 4, YELLOW);
          }
          // Foreground meadow / stone terrace
          fb.rect(0, horizon, W, H - horizon, isLight ? GREEN : NAVY);
          fb.rect(0, horizon, W, 2, isLight ? LIME : TEAL);
        } else if (mode === 'overworld') {
          const meadow = isLight ? GREEN : (isObs ? DGRAY : TEAL);
          const grassHi = isLight ? LIME : (isObs ? GRAY : GREEN);
          const road = isLight ? YELLOW : (isObs ? GRAY : LGRAY);
          const roadShade = isLight ? ORANGE : DGRAY;
          fb.clear(meadow);
          // Subtle grass tufts & tile texture
          for (let y = 0; y < H; y += 6) {
            for (let x = (y % 12 === 0 ? 3 : 9); x < W; x += 14) {
              fb.px(x, y, grassHi);
              fb.px(x + 1, y - 1, grassHi);
            }
          }
          // Winding cobbled road
          for (let y = 0; y < H; y++) {
            const rx = Math.round(W * 0.48 + Math.sin(y * 0.055) * 22);
            fb.rect(rx - 12, y, 24, 1, roadShade);
            fb.rect(rx - 10, y, 20, 1, road);
            if (y % 5 === 0) fb.rect(rx - 7 + ((y * 3) % 10), y, 4, 1, roadShade);
          }
          // Shimmering creek on right
          for (let y = 0; y < H; y++) {
            const sx = Math.round(W * 0.84 + Math.cos(y * 0.07) * 7);
            fb.rect(sx - 6, y, 12, 1, BLUE);
            fb.rect(sx - 4, y, 8, 1, SKY);
            if (y % 7 === 0) fb.rect(sx - 2, y, 4, 1, CYAN);
          }
          // Stylized pixel trees along edges
          const trees = [[24, 28], [46, 42], [22, H - 34], [W - 34, 32], [W - 26, H - 40], [W * 0.24, H * 0.62]];
          for (const [tx, ty] of trees) {
            const ix = Math.round(tx), iy = Math.round(ty);
            fb.rect(ix - 2, iy + 4, 4, 7, PURPLE);
            fb.disc(ix, iy, 9, K);
            fb.disc(ix, iy - 1, 8, isLight ? TEAL : NAVY);
            fb.disc(ix - 2, iy - 3, 5, isLight ? LIME : GREEN);
          }
          // Stone shrine landmark near center-left
          const sx0 = Math.round(W * 0.30), sy0 = Math.round(H * 0.46);
          fb.rect(sx0 - 10, sy0 + 4, 20, 6, GRAY);
          fb.rect(sx0 - 6, sy0 - 10, 12, 14, LGRAY);
          fb.rect(sx0 - 3, sy0 - 6, 6, 6, CYAN);
        } else if (mode === 'sanctum') {
          const floorY = Math.round(H * 0.76);
          fb.clear(isLight ? SKY : K);
          for (let y = 0; y < floorY; y++) {
            const band = y < floorY * 0.45 ? 0 : 1;
            const c = isLight ? (band === 0 ? BLUE : SKY) : (isObs ? (band === 0 ? K : DGRAY) : (band === 0 ? K : NAVY));
            fb.rect(0, y, W, 1, c);
            if (y % 8 === 0) fb.rect(0, y, W, 1, isLight ? TEAL : K, 0.35);
          }
          // Arch pillars
          for (const px of [14, Math.round(W * 0.33), Math.round(W * 0.67) - 10, W - 24]) {
            fb.rect(px, 0, 10, floorY, isLight ? LGRAY : DGRAY);
            fb.rect(px, 0, 2, floorY, isLight ? WHITE : GRAY);
            fb.rect(px + 8, 0, 2, floorY, isLight ? GRAY : K);
          }
          // Polished stone floor + glowing astral rune circle
          fb.rect(0, floorY, W, H - floorY, isLight ? GRAY : DGRAY);
          fb.rect(0, floorY, W, 2, isLight ? WHITE : LGRAY);
          const rcx = Math.round(W * 0.5), rcy = Math.round(floorY + (H - floorY) * 0.48);
          for (let a = 0; a < 360; a += 6) {
            const rad = a * Math.PI / 180;
            fb.px(rcx + Math.cos(rad) * 28, rcy + Math.sin(rad) * 8, isLight ? YELLOW : CYAN);
            fb.px(rcx + Math.cos(rad) * 18, rcy + Math.sin(rad) * 5, isLight ? WHITE : SKY);
          }
        } else {
          const floorY = H > 140 ? Math.round(H * 0.72) : H - 16;
          paintArenaBackground(fb, floorY, th.bgMode);
        }
        baseCanvas = makeOffscreen(W, H);
        baseCanvas.getContext('2d').putImageData(fb.img, 0, 0);
        this._backdropCache.set(key, baseCanvas);
      }

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(baseCanvas, 0, 0, baseCanvas.width, baseCanvas.height, 0, 0, baseCanvas.width * 3, baseCanvas.height * 3);

      // Subtle live animated pixel sparkles/stars on top (only when motion enabled)
      if (!this.deadMode && this._effectiveMotion()) {
        const t = this.realTime;
        if (mode === 'title' || mode === 'sanctum') {
          for (let i = 0; i < 12; i++) {
            const sx = Math.round(((i * 67 + 23) % (sz.w - 24)) + 12);
            const sy = Math.round(((i * 41 + 19) % Math.max(40, Math.round(sz.h * 0.58))) + 8);
            const blink = Math.sin(t * 2.6 + i * 1.3);
            if (blink > 0.15) {
              ctx.fillStyle = i % 3 === 0 ? '#66f0ff' : '#fff0b8';
              const s = blink > 0.75 ? 3 : 2;
              ctx.fillRect(sx, sy, s, s);
            }
          }
        }
      }
      ctx.restore();
    }

    drawPaperdoll(ctx, cx, cy, scaleInt = 4, overrideProfile = null) {
      const p = overrideProfile || this.profile;
      const eq = (p && p.equipped) || {};
      const facing = (p && p.facing < 0) ? -1 : 1;
      const pose = (p && p.pose) || 'idle';
      const hairStyle = (p && p.hairStyle) || 0;
      const capeHex = (p && p.capeColor) || '#b13e53';
      const armorHex = (p && p.armorTint) || '#3b5dc9';
      const capeDark = shadeHex(capeHex, 0.58);
      const armorDark = shadeHex(armorHex, 0.56);
      const armorHi = shadeHex(armorHex, 1.32);

      const c = this._paperdollCanvas;
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);

      const px = (x, y, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
      const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

      const bob = (!this.deadMode && this._effectiveMotion() && pose === 'idle') ? (Math.sin(this.realTime * 4.2) > 0.25 ? -1 : 0) : 0;
      const sway = (!this.deadMode && this._effectiveMotion()) ? Math.round(Math.sin(this.realTime * 3.6)) : 0;

      // 1) CloakBack (flowing behind body)
      if (eq.cape) {
        rect(6 + sway, 12 + bob, 5, 13, capeHex);
        rect(5 + sway, 16 + bob, 3, 9, capeDark);
        rect(16, 12 + bob, 3, 11, capeDark);
      }

      // 2) Boots & Legs
      const bootCol = eq.boots === 'boots_wind' ? '#d49a3a' : '#566c86';
      const bootHi = eq.boots === 'boots_wind' ? '#ffe078' : '#94b0c2';
      rect(10, 22, 3, 5, '#2b334f');
      rect(15, 22, 3, 5, '#2b334f');
      rect(9, 26, 4, 3, bootCol);
      rect(15, 26, 4, 3, bootCol);
      px(10, 26, bootHi); px(16, 26, bootHi);

      // 3) Body & Armor
      rect(9, 12 + bob, 10, 10, armorHex);
      rect(9, 12 + bob, 10, 2, armorHi);
      rect(9, 19 + bob, 10, 3, armorDark);
      // Pauldrons
      rect(7, 12 + bob, 3, 4, armorHi);
      rect(18, 12 + bob, 3, 4, armorHi);
      // Belt + chest emblem
      rect(9, 19 + bob, 10, 1, '#d49a3a');
      rect(13, 14 + bob, 2, 3, '#ffe078');
      px(13, 19 + bob, '#fff9e6');

      // 4) Gloves / Arms
      const gloveCol = eq.gloves ? '#8f563b' : '#d9a46c';
      rect(7, 16 + bob, 2, 4, gloveCol);
      rect(19, 16 + bob, 2, 4, gloveCol);

      // 5) Head / Hair / Helm
      rect(10, 5 + bob, 8, 7, '#f2c79d'); // face
      px(12, 8 + bob, '#0c0e18'); px(15, 8 + bob, '#0c0e18'); // eyes
      // Hair (3 styles)
      const hairCols = ['#ffe078', '#5d275d', '#68e8ff'];
      const hCol = hairCols[hairStyle % hairCols.length];
      rect(9, 4 + bob, 10, 3, hCol);
      if (hairStyle % 3 === 1) { rect(9, 7 + bob, 2, 5, hCol); rect(17, 7 + bob, 2, 4, hCol); }
      else if (hairStyle % 3 === 2) { rect(11, 2 + bob, 6, 2, hCol); px(10, 3 + bob, hCol); }
      // Helm overlay
      if (eq.helm) {
        const helmMain = eq.helm === 'helm_astral' ? '#ffd166' : '#94b0c2';
        const helmHi = eq.helm === 'helm_astral' ? '#fff9e6' : '#f4f4f4';
        rect(9, 3 + bob, 10, 4, helmMain);
        rect(10, 3 + bob, 8, 1, helmHi);
        if (eq.helm !== 'helm_astral') {
          rect(9, 7 + bob, 2, 4, '#566c86');
          rect(17, 7 + bob, 2, 4, '#566c86');
        } else {
          px(13, 2 + bob, '#66f0ff'); px(14, 2 + bob, '#66f0ff');
        }
      }

      // 6) Offhand (left side)
      if (eq.offhand === 'grimoire') {
        rect(3, 14 + bob, 5, 6, '#7b5cd6');
        rect(4, 15 + bob, 3, 4, '#ffe078');
        px(5, 16 + bob, '#68e8ff');
      } else if (eq.offhand) {
        rect(4, 14 + bob, 5, 8, '#41a6f6');
        rect(4, 14 + bob, 5, 1, '#ffd166');
        rect(4, 21 + bob, 5, 1, '#ffd166');
        rect(6, 16 + bob, 1, 4, '#fff9e6');
      }

      // 7) Mainhand (right side) + Slash pose
      const mhId = eq.mainhand || 'sword';
      const wStyle = (GEAR_CATALOG[mhId] && GEAR_CATALOG[mhId].weaponStyle)
        || (p.jobId === 'ranger' ? 'bow' : p.jobId === 'arcanist' ? 'staff' : 'sword');
      if (pose === 'slash') {
        // Extended horizontal slash blade + bright cyan pixel arc
        rect(20, 15 + bob, 7, 2, '#fff9e6');
        rect(19, 14 + bob, 2, 4, '#ffd166');
        rect(23, 8 + bob, 2, 4, '#68e8ff');
        rect(25, 11 + bob, 2, 7, '#fff9e6');
        rect(23, 18 + bob, 2, 4, '#68e8ff');
      } else if (wStyle === 'staff') {
        rect(21, 9 + bob, 2, 16, '#8f563b');
        rect(20, 6 + bob, 4, 4, '#68e8ff');
        px(21, 7 + bob, '#fff9e6');
      } else if (wStyle === 'bow') {
        rect(21, 9 + bob, 2, 13, '#d49a3a');
        px(20, 10 + bob, '#ffe078'); px(20, 20 + bob, '#ffe078');
        rect(23, 11 + bob, 1, 9, '#f4f4f4');
      } else {
        rect(21, 7 + bob, 2, 11, '#f4f4f4');
        rect(22, 8 + bob, 1, 9, '#68e8ff');
        rect(19, 17 + bob, 6, 2, '#ffd166');
        rect(21, 19 + bob, 2, 3, '#8f563b');
      }

      // Auto 1px dark outline on offscreen pixel buffer
      const img = g.getImageData(0, 0, c.width, c.height);
      const d = img.data;
      const toOutline = [];
      for (let y = 1; y < c.height - 1; y++) {
        for (let x = 1; x < c.width - 1; x++) {
          const idx = (y * c.width + x) * 4;
          if (d[idx + 3] > 0) continue;
          if (d[((y - 1) * c.width + x) * 4 + 3] > 0 ||
              d[((y + 1) * c.width + x) * 4 + 3] > 0 ||
              d[(y * c.width + (x - 1)) * 4 + 3] > 0 ||
              d[(y * c.width + (x + 1)) * 4 + 3] > 0) {
            toOutline.push(idx);
          }
        }
      }
      for (const idx of toOutline) {
        d[idx] = 10; d[idx + 1] = 12; d[idx + 2] = 22; d[idx + 3] = 255;
      }
      g.putImageData(img, 0, 0);

      const s = Math.max(1, Math.round(scaleInt));
      const dw = c.width * s, dh = c.height * s;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      // Ground shadow
      ctx.fillStyle = 'rgba(9,11,20,0.42)';
      ctx.beginPath();
      ctx.ellipse(Math.round(cx), Math.round(cy + dh * 0.44), Math.round(dw * 0.28), Math.max(3, Math.round(s * 1.4)), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(Math.round(cx), Math.round(cy));
      ctx.scale(facing, 1);
      ctx.drawImage(c, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
      ctx.restore();
    }

    _syncArenaFx() {
      if (this.deadMode) return;
      const on = this.config.hitfeelLink;
      const wcag = this.config.reduceMotion;
      Object.assign(this.arena.fx, {
        smear: on, flash: on, hitstop: on, shake: on ? 'smooth' : 'none',
        knockback: on, spark: on, particles: on, squash: on, finisherFx: on,
        buffer: on ? 8 : 0, wcag,
      });
    }

    applyConfig(patch) {
      Object.assign(this.config, patch);
      for (const s of [this.bagSpring, ...this.slotSprings]) {
        s.omega = this.config.omega; s.zeta = this.config.zeta;
      }
      this._syncArenaFx();
    }

    _effectiveMotion() { return !this.deadMode && !this.config.reduceMotion; }

    _emitAudio(kind, tier) { if (this.onAudio && !this.deadMode) this.onAudio(kind, tier); }

    // --- 战斗与交互统一入口（对齐 game-hit-feel-guide 键位） ---
    triggerAttack(tier = 'heavy') {
      const idx = tier === 'light' ? 0 : tier === 'heavy' ? 1 : 2;
      this._pressButton(idx);
      this.arena.press(tier);
    }

    triggerComboSequence() {
      const t0 = this.arena.realFrame;
      this.comboQueue.push(
        { at: t0, fn: () => this.triggerAttack('light') },
        { at: t0 + 16, fn: () => this.triggerAttack('light') },
        { at: t0 + 34, fn: () => this.triggerAttack('heavy') },
        { at: t0 + 70, fn: () => this.triggerAttack('finisher') },
      );
    }

    triggerEnemyAttack() {
      this._pressButton(3);
      this.arena.enemyAttack();
    }

    // Backward-compatible alias for scenes/tests
    triggerHit(dmg = 28, isCrit = true) {
      if (isCrit) this.triggerAttack('heavy');
      else this.triggerAttack('light');
    }

    triggerHeal(amount = 35) {
      this._pressButton(4);
      this._emitAudio('heal');
      const nextHp = Math.min(this.hpMax, this.hp + amount);
      if (this._effectiveMotion() && this.config.ghostBar) {
        this.hpHealPreview = nextHp;
        this.hp = Math.min(nextHp, this.hp + amount * 0.35);
        this.hpGhost = Math.max(this.hpGhost, this.hp);
      } else {
        this.hp = nextHp; this.hpHealPreview = nextHp; this.hpGhost = nextHp;
      }
      const { w, h } = this.getCanvasSize();
      this._spawnDamage(`+${amount}`, '#7ef29d', false, w * 0.34, h * 0.50);
    }

    triggerLoot(gold = 350, title = '获得传说圣物 · 星陨古剑', subtitle = '+350 星币 · 暴击 +14%') {
      this._emitAudio('ribbon');
      this.goldTarget += gold;
      if (this._effectiveMotion() && this.config.spring) this.goldScale.impulse(4.8);
      this.ribbon.active = true;
      this.ribbon.title = title;
      this.ribbon.subtitle = subtitle;
      this.ribbon.timer = this.ribbon.duration;
      this.ribbon.sheen = 0;
      this.ribbon.width.omega = Math.max(18, this.config.omega - 2);
      this.ribbon.width.zeta = this.config.zeta;
      this.ribbon.width.target = 1;
      if (!this._effectiveMotion() || !this.config.spring) this.ribbon.width.setImmediate(1);
    }

    toggleBag(forceState) {
      this._pressButton(5);
      this._emitAudio('press');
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
        for (const s of this.slotSprings) { s.setImmediate(0); s.target = 0; }
      } else {
        for (const s of this.slotSprings) { s.omega = this.config.omega * 1.5; s.zeta = 0.9; s.target = 0; }
      }
    }

    moveFocus(delta) {
      if (!this.bagOpen) this.toggleBag(true);
      this._emitAudio('cursor');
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
        b.scale.setImmediate(0.93); b.scale.target = 1.0; b.scale.impulse(3.4);
      }
    }

    // --- FeedbackDirector → UIDirector 事件响应（零每帧轮询！） ---
    _onCombatEvent(type, data) {
      const { w, h } = this.getCanvasSize();
      if (type === 'swing' || type === 'windup' || type === 'wall' || type === 'enemyWindup' || type === 'enemySwing' || type === 'buffered' || type === 'dropped') {
        this._emitAudio(type, data.tier);
        return;
      }
      if (type === 'enemyRespawn') {
        this.bossHp = data.enemyHp;
        this.bossGhost = data.enemyHp;
        return;
      }
      if (type === 'hit') {
        this._emitAudio('hit', data.tier);
        // 1) Update Boss Ornate Ghost Bar (real-time decoupled!)
        this.bossHp = data.enemyHp;
        if (!this.deadMode && this.config.ghostBar) {
          this.bossHoldRemain = this._effectiveMotion() ? this.config.ghostHoldMs / 1000 : 0;
          this.bossFlashFrames = data.isFinisher ? 3 : 2;
        } else {
          this.bossGhost = this.bossHp;
        }
        if (this._effectiveMotion() && this.config.hitfeelLink) {
          this.bossBarShake.impulse(data.isFinisher ? 300 : data.isCrit ? 220 : 120);
        }
        // 2) Spring Combo Badge + Rolling Gold
        this.combo += 1;
        this.comboTimer = 2.6;
        if (this._effectiveMotion() && this.config.spring) {
          this.comboScale.setImmediate(data.isFinisher ? 1.55 : 1.32);
          this.comboScale.target = 1.0;
        }
        this.goldTarget += data.gold;
        if (this._effectiveMotion() && this.config.spring) this.goldScale.impulse(4.2);
        // 3) Pooled Damage Number at enemy hit point
        const col = data.isFinisher ? '#ffe27a' : data.isCrit ? '#ffd166' : '#f5f7ff';
        this._spawnDamage(`${data.dmg}${data.isFinisher ? '!' : ''}`, col, data.isCrit, w * data.hitNormX, h * data.hitNormY);
        // 4) Finisher triggers ethereal ribbon banner
        if (data.isFinisher) {
          this.triggerLoot(0, '终结技破防 · 星陨斩!', `+${data.gold} 星币 · 10f 顿帧撞墙`);
        }
      } else if (type === 'playerHit') {
        this._emitAudio('playerHit');
        const nextHp = this.hp <= 22 ? 96 : Math.max(8, this.hp - data.dmg);
        this.hp = nextHp;
        this.hpHealPreview = nextHp;
        if (!this.deadMode && this.config.ghostBar) {
          this.ghostHoldRemain = this._effectiveMotion() ? this.config.ghostHoldMs / 1000 : 0;
          this.hpFlashFrames = 2;
        } else {
          this.hpGhost = nextHp;
        }
        if (this._effectiveMotion() && this.config.hitfeelLink) {
          this.hpBarShake.impulse(250);
          this.hurtEdgeAlpha = 0.85;
        }
        this.combo = 0; this.comboTimer = 0;
        this._spawnDamage(`-${data.dmg}`, '#ff6b7a', true, w * data.hitNormX, h * data.hitNormY);
      }
    }

    _spawnDamage(text, color, isCrit, x, y) {
      let slot = this.damagePool.find((d) => !d.active);
      if (!slot) slot = this.damagePool.reduce((a, b) => (a.life < b.life ? a : b));
      const spread = ((this.damagePool.indexOf(slot) % 5) - 2) * 10;
      slot.active = true;
      slot.text = text;
      slot.x = Math.round(x + spread);
      slot.y = Math.round(y);
      slot.vy = isCrit ? -66 : -48;
      slot.life = isCrit ? 0.92 : 0.72;
      slot.maxLife = slot.life;
      slot.color = color;
      slot.isCrit = isCrit;
      slot.scale.setImmediate(this._effectiveMotion() ? (isCrit ? 1.48 : 1.2) : 1.0);
      slot.scale.target = 1.0;
    }

    _computeLayout() {
      const { w, h } = this.getCanvasSize();
      const safe = this.getSafeRect();
      const portrait = this.aspect === '9:16';
      const compact = !portrait && h < 300;
      const tightPortrait = portrait && safe.h < 500;

      const hudH = portrait ? (tightPortrait ? 54 : 60) : (compact ? 58 : 64);
      const centerGap = 160; // Guarantees >=10px margin around 140px hitstop pill on BOTH sides even at 8% safe margin!
      const sideW = portrait ? safe.w : Math.min(212, Math.floor((safe.w - centerGap) / 2));

      const hud = { x: safe.x, y: safe.y, w: sideW, h: hudH };
      const bossHud = portrait
        ? { x: safe.x, y: hud.y + hudH + 6, w: safe.w, h: hudH }
        : { x: safe.x + safe.w - sideW, y: safe.y, w: sideW, h: hudH };

      // Dedicated non-overlapping Hitstop Pill & Combo Badge zones
      const pillW = portrait ? 138 : 140;
      const pillH = 22;
      const hitstopPill = portrait
        ? { x: safe.x, y: bossHud.y + bossHud.h + 6, w: pillW, h: pillH }
        : { x: Math.round((w - pillW) / 2), y: safe.y + 4, w: pillW, h: pillH };

      const comboW = portrait ? 110 : 124;
      const comboH = 22;
      const comboBadge = portrait
        ? { x: safe.x + safe.w - comboW, y: bossHud.y + bossHud.h + 6, w: comboW, h: comboH }
        : { x: Math.round((w - comboW) / 2), y: safe.y + 34, w: comboW, h: comboH };

      const actionH = portrait ? (tightPortrait ? 36 : 40) : (compact ? 30 : 34);
      const actionBar = { x: safe.x, y: safe.y + safe.h - actionH, w: safe.w, h: actionH };

      // Ribbon sits cleanly in its own band below top HUD / portrait status row (with 16px margin for swallowtails)
      const ribbonH = (compact || tightPortrait) ? 36 : 40;
      const ribbonW = Math.min(portrait ? safe.w - 32 : 280, safe.w - 36);
      const ribbonY = portrait ? (hitstopPill.y + hitstopPill.h + 6) : (hud.y + hud.h + 8);
      const ribbon = { x: Math.round((w - ribbonW) / 2), y: ribbonY, w: ribbonW, h: ribbonH };

      // Bag & Origin Tooltip fit cleanly below ribbon and above actionBar
      const bagW = portrait ? safe.w : Math.min(248, Math.round(safe.w * 0.42));
      const tooltipW = portrait ? safe.w : Math.min(204, safe.w - bagW - 12);
      const availForBag = actionBar.y - 6 - (ribbon.y + ribbon.h + 6);
      let bagH = portrait ? (tightPortrait ? 132 : 144) : (compact ? 128 : Math.min(148, Math.max(128, availForBag)));
      const bagY = portrait
        ? (ribbon.y + ribbon.h + (tightPortrait ? 6 : 8))
        : Math.max(hud.y + hud.h + 8, actionBar.y - 8 - bagH);
      const bagX = portrait ? safe.x : Math.round(safe.x + (safe.w - bagW - tooltipW - 12) * 0.5);
      const bag = { x: bagX, y: bagY, w: bagW, h: bagH };

      const cols = 4;
      const slotSize = bagH <= 136 ? 40 : 44;
      const gap = bagH <= 136 ? 6 : 8;
      const gridW = cols * slotSize + (cols - 1) * gap;
      const gx0 = bag.x + Math.round((bag.w - gridW) / 2);
      const gy0 = bag.y + (bagH <= 136 ? 30 : 34);
      const slots = ITEMS.map((_, idx) => {
        const r = Math.floor(idx / cols), c = idx % cols;
        return { x: gx0 + c * (slotSize + gap), y: gy0 + r * (slotSize + gap), w: slotSize, h: slotSize, r, c };
      });

      const tooltip = portrait
        ? { x: safe.x, y: bag.y + bag.h + (tightPortrait ? 6 : 8), w: safe.w, h: Math.min(104, actionBar.y - (bag.y + bag.h + (tightPortrait ? 12 : 14))) }
        : { x: bag.x + bag.w + 12, y: bag.y, w: tooltipW, h: bag.h };

      // On ultra-short GIF lanes (h < 300), suppress non-modal ribbon while modal bag is open to guarantee zero overlap
      const canShowRibbonWithBag = (ribbon.y + ribbon.h + 4) <= bag.y;

      return { w, h, safe, hud, bossHud, hitstopPill, comboBadge, actionBar, bag, slots, tooltip, ribbon, portrait, compact, canShowRibbonWithBag };
    }

    _computeTurnLayout() {
      const { w, h } = this.getCanvasSize();
      const safe = this.getSafeRect();
      const portrait = this.aspect === '9:16';
      const compact = !portrait && h <= 330;

      if (portrait) {
        const timelineBar = { x: safe.x, y: safe.y, w: safe.w, h: 26 };
        const plateGap = 8;
        const plateW = Math.floor((safe.w - plateGap) / 2);
        const playerPlate = { x: safe.x, y: timelineBar.y + timelineBar.h + 6, w: plateW, h: 54 };
        const bossPlate = { x: safe.x + plateW + plateGap, y: playerPlate.y, w: safe.w - plateW - plateGap, h: 54 };
        const intentW = Math.min(safe.w, 184);
        const intentBadge = { x: Math.round(safe.x + (safe.w - intentW) / 2), y: playerPlate.y + playerPlate.h + 6, w: intentW, h: 32 };
        const handH = 104;
        const cardHand = { x: safe.x, y: safe.y + safe.h - handH, w: safe.w, h: handH };
        const manaOrb = { x: safe.x, y: cardHand.y - 38, w: safe.w, h: 32 };
        const cGap = 5;
        const cW = Math.floor((cardHand.w - cGap * 3) / 4);
        const cards = this.turnState.cards.map((_, i) => ({
          x: cardHand.x + i * (cW + cGap),
          y: cardHand.y + 10,
          w: cW,
          h: cardHand.h - 12,
        }));
        return { w, h, safe, portrait, compact, timelineBar, playerPlate, bossPlate, intentBadge, manaOrb, cardHand, cards };
      }

      const tlH = compact ? 24 : 26;
      const tlW = Math.min(safe.w, 420);
      const timelineBar = { x: Math.round(safe.x + (safe.w - tlW) / 2), y: safe.y, w: tlW, h: tlH };

      const row2Y = timelineBar.y + timelineBar.h + 6;
      const intentW = 152;
      const sideW = Math.min(190, Math.floor((safe.w - intentW - 24) / 2));
      const plateH = compact ? 52 : 56;
      const playerPlate = { x: safe.x, y: row2Y, w: sideW, h: plateH };
      const bossPlate = { x: safe.x + safe.w - sideW, y: row2Y, w: sideW, h: plateH };
      const intentBadge = { x: Math.round(safe.x + (safe.w - intentW) / 2), y: row2Y + 4, w: intentW, h: compact ? 42 : 46 };

      const handH = compact ? 86 : 96;
      const manaW = 92;
      const manaOrb = { x: safe.x, y: safe.y + safe.h - handH, w: manaW, h: handH };
      const cardHand = { x: manaOrb.x + manaW + 8, y: manaOrb.y, w: safe.w - manaW - 8, h: handH };
      const cGap = 8;
      const cW = Math.min(126, Math.floor((cardHand.w - cGap * 3) / 4));
      const totalCW = cW * 4 + cGap * 3;
      const cx0 = cardHand.x + Math.round((cardHand.w - totalCW) / 2);
      const cards = this.turnState.cards.map((_, i) => ({
        x: cx0 + i * (cW + cGap),
        y: cardHand.y + 10,
        w: cW,
        h: cardHand.h - 12,
      }));
      return { w, h, safe, portrait, compact, timelineBar, playerPlate, bossPlate, intentBadge, manaOrb, cardHand, cards };
    }

    _triggerTurnAction(actionId) {
      const ts = this.turnState;
      const { w, h } = this.getCanvasSize();
      if (actionId === 'prevCard' || actionId === 'prev' || actionId === 'navLeft') {
        ts.selectedCard = (ts.selectedCard - 1 + ts.cards.length) % ts.cards.length;
        this.playSfx('move');
        return;
      }
      if (actionId === 'nextCard' || actionId === 'next' || actionId === 'navRight') {
        ts.selectedCard = (ts.selectedCard + 1) % ts.cards.length;
        this.playSfx('move');
        return;
      }
      if (actionId === 'playCard' || actionId === 'confirm' || actionId === 'light' || actionId === 'heavy' || actionId === 'finisher') {
        const card = ts.cards[ts.selectedCard];
        if (!card) return;
        if (ts.mana < card.cost) {
          this.playSfx('conflict');
          ts.note = `魔力不足（需 ${card.cost} ⚡ · 按 E 结束回合）`;
          ts.noteTimer = 1.6;
          return;
        }
        ts.mana -= card.cost;
        if (this._effectiveMotion() && this.config.spring) {
          ts.cardScales[ts.selectedCard].setImmediate(1.16);
          ts.cardScales[ts.selectedCard].target = 1.0;
        }
        if (card.type === 'def') {
          ts.shield += card.shield;
          this.playSfx('equip');
          this._spawnDamage(`+${card.shield} 盾`, '#6be3ff', false, w * 0.34, h * 0.48);
          ts.note = `施放「${card.name}」获得 +${card.shield} 护盾`;
          ts.noteTimer = 1.5;
        } else if (card.type === 'heal') {
          this.triggerHeal(card.heal);
          ts.note = `施放「${card.name}」恢复 +${card.heal} 生命`;
          ts.noteTimer = 1.5;
        } else {
          const tier = card.tier || 'heavy';
          this.arena.press(tier);
          if (ts.breakCur > 0) {
            ts.breakCur = Math.max(0, ts.breakCur - (card.breakDmg || 1));
            if (ts.breakCur === 0) {
              ts.intentStunned = true;
              ts.intentName = '破盾眩晕';
              ts.intentDmg = 0;
              this.playSfx('rank');
              ts.note = 'BREAK! 击碎巨兽护盾，敌方意图已打断';
              ts.noteTimer = 2.0;
            } else {
              ts.note = `打出「${card.name}」削减 ${card.breakDmg || 1} 层护盾`;
              ts.noteTimer = 1.4;
            }
          } else {
            ts.note = `破盾追击「${card.name}」暴击命中！`;
            ts.noteTimer = 1.4;
          }
        }
        return;
      }
      if (actionId === 'endTurn' || actionId === 'enemyAct' || actionId === 'hurt') {
        ts.turnIdx = (ts.turnIdx + 1) % ts.turnOrder.length;
        const actor = ts.turnOrder[ts.turnIdx];
        if (!actor.isPlayer || actionId === 'enemyAct' || actionId === 'hurt') {
          if (ts.intentStunned) {
            ts.intentStunned = false;
            ts.breakCur = ts.breakMax;
            ts.intentName = '蓄力重劈';
            ts.intentDmg = 28;
            this.playSfx('tab');
            ts.note = '巨兽从眩晕恢复，重铸 3 层护盾';
            ts.noteTimer = 1.6;
          } else {
            this.arena.enemyAttack();
            const blocked = Math.min(ts.shield, ts.intentDmg);
            ts.shield = Math.max(0, ts.shield - blocked);
            ts.intentName = ts.turnCount % 2 === 0 ? '撼地猛击' : '蓄力重劈';
            ts.intentDmg = ts.turnCount % 2 === 0 ? 22 : 28;
            ts.note = blocked > 0 ? `圣盾抵消 ${blocked} 点伤害！` : '巨兽发动重劈！';
            ts.noteTimer = 1.6;
          }
        } else {
          this.playSfx('tab');
          ts.note = `回合推进 → ${actor.name}行动`;
          ts.noteTimer = 1.2;
        }
        ts.turnCount += 1;
        ts.mana = ts.maxMana;
      }
    }

    _computeSrpgLayout() {
      const { w, h } = this.getCanvasSize();
      const safe = this.getSafeRect();
      const portrait = this.aspect === '9:16';
      const compact = !portrait && h <= 330;

      if (portrait) {
        const forecastBar = { x: safe.x, y: safe.y, w: safe.w, h: 60 };
        const commandMenu = { x: safe.x, y: safe.y + safe.h - 46, w: safe.w, h: 46 };
        const terrainCard = { x: safe.x, y: commandMenu.y - 52, w: safe.w, h: 46 };
        const midTop = forecastBar.y + forecastBar.h + 6;
        const midBot = terrainCard.y - 6;
        const midH = Math.max(80, midBot - midTop);
        const cell = Math.max(14, Math.min(Math.floor((safe.w - 14) / 7), Math.floor((midH - 14) / 5)));
        const gw = cell * 7 + 12, gh = cell * 5 + 12;
        const tacticalGrid = {
          x: Math.round(safe.x + (safe.w - gw) / 2),
          y: Math.round(midTop + (midH - gh) / 2),
          w: gw, h: gh, cell,
        };
        return { w, h, safe, portrait, compact, forecastBar, tacticalGrid, terrainCard, commandMenu };
      }

      const forecastH = compact ? 44 : 50;
      const forecastBar = { x: safe.x, y: safe.y, w: safe.w, h: forecastH };
      const botH = compact ? 52 : 56;
      const botY = safe.y + safe.h - botH;
      const terW = Math.floor((safe.w - 10) * 0.44);
      const terrainCard = { x: safe.x, y: botY, w: terW, h: botH };
      const commandMenu = { x: terrainCard.x + terW + 10, y: botY, w: safe.w - terW - 10, h: botH };
      const midTop = forecastBar.y + forecastBar.h + 6;
      const midBot = botY - 6;
      const midH = Math.max(80, midBot - midTop);
      const cell = Math.max(16, Math.min(Math.floor((safe.w - 16) / 7), Math.floor((midH - 12) / 5)));
      const gw = cell * 7 + 12, gh = cell * 5 + 12;
      const tacticalGrid = {
        x: Math.round(safe.x + (safe.w - gw) / 2),
        y: Math.round(midTop + (midH - gh) / 2),
        w: gw, h: gh, cell,
      };
      return { w, h, safe, portrait, compact, forecastBar, tacticalGrid, terrainCard, commandMenu };
    }

    _triggerSrpgAction(actionId) {
      const st = this.srpgState;
      const { w, h } = this.getCanvasSize();
      if (actionId === 'prev' || actionId === 'prevCard' || actionId === 'navLeft') {
        st.targetIdx = (st.targetIdx - 1 + st.targets.length) % st.targets.length;
        this.playSfx('move');
        return;
      }
      if (actionId === 'next' || actionId === 'nextCard' || actionId === 'navRight') {
        st.targetIdx = (st.targetIdx + 1) % st.targets.length;
        this.playSfx('move');
        return;
      }
      if (actionId === 'nextCmd' || actionId === 'tab') {
        st.cmdIdx = (st.cmdIdx + 1) % st.commands.length;
        this.playSfx('tab');
        return;
      }
      if (actionId === 'undo') {
        if (st.history.length > 0) {
          const snap = st.history.pop();
          st.knight.c = snap.kc; st.knight.r = snap.kr;
          st.knight.hp = snap.khp; st.knight.ghostHp = snap.khp;
          st.boss.hp = snap.bhp; st.boss.ghostHp = snap.bhp;
          st.targetIdx = snap.targetIdx;
          st.note = '↩ 已悔棋：撤回上一步战棋位移与战果';
          st.noteTimer = 1.6;
          this.playSfx('skip');
        } else {
          st.knight.c = 2; st.knight.r = 2;
          st.knight.hp = st.knight.maxHp; st.knight.ghostHp = st.knight.maxHp;
          st.boss.hp = st.boss.maxHp; st.boss.ghostHp = st.boss.maxHp;
          st.note = '已复位至初始战棋回合';
          st.noteTimer = 1.4;
          this.playSfx('tab');
        }
        return;
      }
      if (actionId === 'confirm' || actionId === 'light' || actionId === 'heavy' || actionId === 'finisher') {
        const cmd = st.commands[st.cmdIdx];
        if (actionId === 'confirm' && cmd && cmd.id === 'undo') {
          this._triggerSrpgAction('undo');
          return;
        }
        const t = st.targets[st.targetIdx];
        st.history.push({
          kc: st.knight.c, kr: st.knight.r,
          khp: st.knight.hp, bhp: st.boss.hp, targetIdx: st.targetIdx,
        });
        if (st.history.length > 8) st.history.shift();
        st.knight.c = t.c; st.knight.r = t.r;
        if (actionId === 'confirm' && cmd && cmd.id === 'wait') {
          st.knight.hp = Math.min(st.knight.maxHp, st.knight.hp + 12);
          st.knight.ghostHp = Math.max(st.knight.ghostHp, st.knight.hp);
          st.note = `🛡 待命警戒（${t.terrain} · 闪避${t.dodge}）`;
          st.noteTimer = 1.6;
          this.playSfx('heal');
          return;
        }
        const isSkill = actionId === 'heavy' || actionId === 'finisher' || (cmd && cmd.id === 'skill');
        const dealt = isSkill ? Math.round(t.dmg * 1.25) : t.dmg;
        if (st.boss.hp <= 0) {
          st.boss.hp = st.boss.maxHp; st.boss.ghostHp = st.boss.maxHp;
        }
        st.boss.hp = Math.max(0, st.boss.hp - dealt);
        st.boss.hold = (!this.deadMode && this.config.ghostBar) ? this.config.ghostHoldMs / 1000 : 0;
        if (this.deadMode) st.boss.ghostHp = st.boss.hp;
        if (t.counter > 0 && st.boss.hp > 0) {
          st.knight.hp = Math.max(8, st.knight.hp - t.counter);
          st.knight.hold = (!this.deadMode && this.config.ghostBar) ? this.config.ghostHoldMs / 1000 : 0;
          if (this.deadMode) st.knight.ghostHp = st.knight.hp;
        }
        st.strikeFlash = 0.25;
        this.profile.pose = 'slash';
        this.profile.poseTimer = 0.35;
        this.playSfx('hit', isSkill ? 'heavy' : 'light');
        this._spawnDamage(`-${dealt}`, isSkill ? '#ffe27a' : '#ffd166', isSkill, w * 0.56, h * 0.44);
        if (t.counter > 0 && st.boss.hp > 0) {
          this._spawnDamage(`-${t.counter}`, '#ff6b7a', false, w * 0.42, h * 0.48);
        }
        st.note = `${isSkill ? '✦战技' : '⚔攻击'} 命中 ${dealt}（按 U 可悔棋）`;
        st.noteTimer = 1.8;
      }
    }

    // Export active visible UI boxes for automated zero-overlap playtest verification
    getActiveLayoutBoxes() {
      if (this.screen !== 'combat') {
        const def = this._ensureScreenInit(this.screen);
        if (def && typeof def.getLayoutBoxes === 'function') {
          return def.getLayoutBoxes(this) || [];
        }
        return [];
      }
      if (this.combatGenre === 'srpg') {
        const S = this._computeSrpgLayout();
        return [
          { id: 'forecastBar', ...S.forecastBar, role: 'hud', critical: true, focusable: false, focusNeighbors: null, zoneLabel: '1 战前交锋预测条' },
          { id: 'tacticalGrid', x: S.tacticalGrid.x, y: S.tacticalGrid.y, w: S.tacticalGrid.w, h: S.tacticalGrid.h, role: 'panel', critical: true, focusable: true, focusNeighbors: { down: 'commandMenu', right: 'commandMenu' }, zoneLabel: '2 7×5 战术地形棋盘' },
          { id: 'terrainCard', ...S.terrainCard, role: 'hud', critical: true, focusable: false, focusNeighbors: null, zoneLabel: '3 地形高差与闪避' },
          { id: 'commandMenu', ...S.commandMenu, role: 'action', critical: true, focusable: true, focusNeighbors: { up: 'tacticalGrid', left: 'tacticalGrid' }, zoneLabel: '4 战术指令与悔棋' },
        ];
      }
      if (this.combatGenre === 'turncards') {
        const T = this._computeTurnLayout();
        return [
          { id: 'timelineBar', ...T.timelineBar, role: 'hud', critical: true, focusable: false, focusNeighbors: null, zoneLabel: '1 回合行动轴' },
          { id: 'playerPlate', ...T.playerPlate, role: 'hud', critical: true, focusable: false, focusNeighbors: null, zoneLabel: '2 我方状态卡' },
          { id: 'intentBadge', ...T.intentBadge, role: 'banner', critical: true, focusable: false, focusNeighbors: null, zoneLabel: '3 敌方意图预警' },
          { id: 'bossPlate', ...T.bossPlate, role: 'hud', critical: true, focusable: false, focusNeighbors: null, zoneLabel: '4 首领与破盾槽' },
          { id: 'manaOrb', ...T.manaOrb, role: 'action', critical: true, focusable: true, focusNeighbors: { right: 'cardHand' }, zoneLabel: '5 魔力与结束回合' },
          { id: 'cardHand', ...T.cardHand, role: 'card', critical: true, focusable: true, focusNeighbors: { left: 'manaOrb' }, zoneLabel: '6 弧形技能手牌' },
        ];
      }
      const L = this._computeLayout();
      const boxes = [
        { id: 'hud', ...L.hud, role: 'hud', critical: true, focusable: false, focusNeighbors: null, zoneLabel: '1 主角生命/魔力' },
        { id: 'bossHud', ...L.bossHud, role: 'hud', critical: true, focusable: false, focusNeighbors: null, zoneLabel: '2 首领残影血条' },
        { id: 'actionBar', ...L.actionBar, role: 'action', critical: true, focusable: true, focusNeighbors: null, zoneLabel: '3 底部快捷技能栏' },
      ];
      if (!this.deadMode && this.arena.hitstop > 0) {
        boxes.push({ id: 'hitstopPill', ...L.hitstopPill, role: 'banner', critical: false, focusable: false, focusNeighbors: null, zoneLabel: '顿帧解耦徽章' });
      }
      if (!this.deadMode && this.combo >= 2) {
        boxes.push({ id: 'comboBadge', ...L.comboBadge, role: 'banner', critical: false, focusable: false, focusNeighbors: null, zoneLabel: '连击弹簧徽章' });
      }
      const bagVisible = this.bagSpring.value > 0.02;
      if (bagVisible) {
        boxes.push({ id: 'bag', ...L.bag, role: 'modal', critical: true, focusable: true, focusNeighbors: { right: 'tooltip' }, zoneLabel: '4 级联背包网格' });
        boxes.push({ id: 'tooltip', ...L.tooltip, role: 'modal', critical: false, focusable: false, focusNeighbors: { left: 'bag' }, zoneLabel: '5 锚定词条卡' });
      }
      if (this.ribbon.active && this.ribbon.width.value > 0.02 && (!bagVisible || L.canShowRibbonWithBag)) {
        boxes.push({ id: 'ribbon', x: L.ribbon.x - 14, y: L.ribbon.y, w: L.ribbon.w + 28, h: L.ribbon.h, role: 'banner', critical: false, focusable: false, focusNeighbors: null, zoneLabel: '战利品燕尾横幅' });
      }
      return boxes;
    }

    exportProbeManifest() {
      const boxes = this.getActiveLayoutBoxes();
      const th = this.getTheme();
      let mode = this.screen === 'overworld'
        ? 'overworld'
        : this.screen === 'settlement'
          ? 'settlement'
          : this.screen === 'paperdoll'
            ? 'paperdoll'
            : 'default';
      let pokiPhase = -1;
      if (this.screen === 'poki' && !this.deadMode) {
        pokiPhase = (this._platState && this._platState.poki) ? this._platState.poki.phase : 0;
        if (pokiPhase === 1) mode = 'poki_run';
        else if (pokiPhase === 2) mode = 'poki_result';
      }
      const platform = this.aspect === '9:16'
        ? 'ios-portrait'
        : (this.aspect === '16:10'
          ? 'steam-deck'
          : (this.screen === 'poki' ? 'poki-web' : 'steam'));
      const manifest = {
        screen: this.screen,
        mode,
        platform,
        styleFamily: th.styleFamily || 'pixel',
        aspect: this.aspect,
        combatGenre: this.combatGenre,
        safeRect: this.getSafeRect(),
        widgets: boxes.map((b) => ({
          id: b.id,
          x: Math.round(b.x),
          y: Math.round(b.y),
          w: Math.round(b.w),
          h: Math.round(b.h),
          role: b.role || 'panel',
          critical: Boolean(b.critical),
          focusable: Boolean(b.focusable),
          focusNeighbors: b.focusNeighbors || null,
          zoneLabel: b.zoneLabel || b.id,
        })),
      };
      if (this.screen === 'settlement') {
        manifest.settlementSkip = true;
        manifest.settlementTwoStageSkip = true;
        manifest.settlementTwoStageExit = true;
      }
      if (this.screen === 'poki' && !this.deadMode && pokiPhase === 2) {
        manifest.ethicalClaim = true;
      }
      if (this.screen !== 'combat') {
        const def = this._ensureScreenInit(this.screen);
        if (def && typeof def.getProbeMeta === 'function') {
          Object.assign(manifest, def.getProbeMeta(this) || {});
        }
      }
      return manifest;
    }

    step(dt = 1 / 60) {
      const realDt = Math.min(Math.max(dt, 0), 0.05);
      this.realTime += realDt;

      // Shared profile slash pose countdown
      if (this.profile && this.profile.poseTimer > 0) {
        this.profile.poseTimer = Math.max(0, this.profile.poseTimer - realDt);
        if (this.profile.poseTimer <= 0) this.profile.pose = 'idle';
      }

      // Step shared glide cursor smoothly across all screens
      if (this._glideInit && this._glideTarget) {
        const snap = !this._effectiveMotion() || !this.config.glideCursor;
        this._glideX.step(realDt, snap);
        this._glideY.step(realDt, snap);
        this._glideW.step(realDt, snap);
        this._glideH.step(realDt, snap);
      }

      if (this.screen !== 'combat') {
        const def = this._ensureScreenInit(this.screen);
        if (def && typeof def.step === 'function') def.step(this, realDt);
        return;
      }

      this.arena.profile = this.profile;

      // Flush scheduled combo actions
      while (this.comboQueue.length && this.comboQueue[0].at <= this.arena.realFrame) {
        this.comboQueue.shift().fn();
      }

      // 1) Step software-pixel CombatArena (60Hz hitstop freezes fighters, not UI!)
      this.arena.update();

      // 2) Step UIDirector on unscaled realDt!
      const instant = !this._effectiveMotion() || !this.config.spring;
      if (this.combatGenre === 'srpg') {
        const st = this.srpgState;
        if (st.strikeFlash > 0) st.strikeFlash = Math.max(0, st.strikeFlash - realDt);
        if (st.noteTimer > 0) st.noteTimer = Math.max(0, st.noteTimer - realDt);
        for (const u of [st.knight, st.boss]) {
          if (u.hold > 1e-3) u.hold = Math.max(0, u.hold - realDt);
          else if (u.ghostHp > u.hp) {
            if (!this._effectiveMotion() || !this.config.ghostBar) u.ghostHp = u.hp;
            else {
              u.ghostHp += (u.hp - u.ghostHp) * (1 - Math.exp(-8.5 * realDt));
              if (Math.abs(u.ghostHp - u.hp) <= 0.25) u.ghostHp = u.hp;
            }
          }
        }
      }
      if (this.combatGenre === 'turncards') {
        const ts = this.turnState;
        for (let i = 0; i < ts.cards.length; i++) {
          ts.cardLifts[i].target = (!this.deadMode && i === ts.selectedCard) ? 1 : 0;
          ts.cardLifts[i].step(realDt, instant);
          ts.cardScales[i].step(realDt, instant);
        }
        if (ts.noteTimer > 0) ts.noteTimer = Math.max(0, ts.noteTimer - realDt);
      }
      if (this.hpFlashFrames > 0) this.hpFlashFrames -= 1;
      if (this.ghostHoldRemain > 1e-3) {
        this.ghostHoldRemain = Math.max(0, this.ghostHoldRemain - realDt);
      } else if (this.hpGhost > this.hp) {
        if (!this._effectiveMotion() || !this.config.ghostBar) this.hpGhost = this.hp;
        else {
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
      this.hurtEdgeAlpha = Math.max(0, this.hurtEdgeAlpha - 2.2 * realDt);

      // Boss Ghost Bar
      if (this.bossFlashFrames > 0) this.bossFlashFrames -= 1;
      if (this.bossHoldRemain > 1e-3) {
        this.bossHoldRemain = Math.max(0, this.bossHoldRemain - realDt);
      } else if (this.bossGhost > this.bossHp) {
        if (!this._effectiveMotion() || !this.config.ghostBar) this.bossGhost = this.bossHp;
        else {
          this.bossGhost += (this.bossHp - this.bossGhost) * (1 - Math.exp(-8.5 * realDt));
          if (Math.abs(this.bossGhost - this.bossHp) <= 0.3) this.bossGhost = this.bossHp;
        }
      }
      this.bossBarShake.step(realDt, !this._effectiveMotion() || !this.config.hitfeelLink);

      // Combo badge
      if (this.comboTimer > 0) {
        this.comboTimer -= realDt;
        if (this.comboTimer <= 0) this.combo = 0;
      }
      this.comboScale.step(realDt, instant);

      // Gold Rolling Counter
      if (!this._effectiveMotion() || !this.config.spring) {
        this.goldDisplay = this.goldTarget;
      } else {
        this.goldDisplay += (this.goldTarget - this.goldDisplay) * (1 - Math.exp(-11 * realDt));
        if (Math.abs(this.goldTarget - this.goldDisplay) < 0.6) this.goldDisplay = this.goldTarget;
      }
      this.goldScale.step(realDt, instant);

      for (const b of this.buttons) {
        if (b.pressFrames > 0) b.pressFrames -= 1;
        b.scale.step(realDt, instant);
      }

      // Staggered Cascade Bag
      this.bagSpring.step(realDt, instant);
      if (this.bagOpen) {
        this.bagOpenElapsed += realDt;
        const layout = this._computeLayout();
        for (let i = 0; i < this.slotSprings.length; i++) {
          const s = this.slotSprings[i], sl = layout.slots[i];
          const delaySec = (!this.config.cascade || !this._effectiveMotion())
            ? 0 : Math.min((sl.r + sl.c) * this.config.staggerMs, 180) / 1000;
          if (this.bagOpenElapsed >= delaySec) s.target = 1;
          s.step(realDt, instant);
        }
        const targetSlot = layout.slots[this.focusIdx];
        const snapCursor = !this.cursorInitialized || !this._effectiveMotion() || !this.config.glideCursor;
        if (snapCursor) {
          this.cursorX.setImmediate(targetSlot.x); this.cursorY.setImmediate(targetSlot.y);
          this.cursorW.setImmediate(targetSlot.w); this.cursorH.setImmediate(targetSlot.h);
          this.cursorInitialized = true;
        } else {
          this.cursorX.target = targetSlot.x; this.cursorY.target = targetSlot.y;
          this.cursorW.target = targetSlot.w; this.cursorH.target = targetSlot.h;
          this.cursorX.step(realDt, false); this.cursorY.step(realDt, false);
          this.cursorW.step(realDt, false); this.cursorH.step(realDt, false);
        }
        this.tooltipSpring.step(realDt, instant);
      } else {
        for (const s of this.slotSprings) s.step(realDt, instant);
      }

      // Ribbon Banner
      if (this.ribbon.active) {
        this.ribbon.timer -= realDt;
        this.ribbon.sheen = Math.min(1.4, this.ribbon.sheen + realDt * 2.2);
        if (this.ribbon.timer <= 0.25) {
          this.ribbon.width.omega = 36; this.ribbon.width.zeta = 0.92; this.ribbon.width.target = 0;
        }
        this.ribbon.width.step(realDt, instant);
        if (this.ribbon.timer <= 0 && this.ribbon.width.value <= 0.02) this.ribbon.active = false;
      }

      // Pooled Damage Numbers
      for (const d of this.damagePool) {
        if (!d.active) continue;
        d.life -= realDt;
        if (d.life <= 1e-3) { d.active = false; continue; }
        d.y += d.vy * realDt;
        d.vy *= Math.exp(-3.4 * realDt);
        d.scale.step(realDt, instant);
      }
    }

    _snap(v) { return this.config.pixelSnap ? Math.round(v / 2) * 2 : v; }

    render(ctx) {
      const th = this.getTheme();
      if (this.screen !== 'combat') {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        const def = this._ensureScreenInit(this.screen);
        if (def && typeof def.render === 'function') {
          def.render(this, ctx);
        } else {
          this.drawWorldBackdrop(ctx, 'sanctum');
          const safe = this.getSafeRect();
          this.drawPanel(ctx, safe.x + 24, safe.y + 40, safe.w - 48, 84, 'normal');
          ctx.fillStyle = th.text;
          ctx.font = '800 14px "Noto Sans SC", "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`屏幕模块 [${this.screen}] 尚未加载`, safe.x + safe.w / 2, safe.y + 88);
        }
        if (this.config.showZoneOverlay) this._renderZoneOverlay(ctx);
        else if (this.config.showGuides) this._renderSafeGuideOnly(ctx);
        this._renderPlatformChrome(ctx);
        ctx.restore();
        return;
      }

      if (this.combatGenre === 'srpg') {
        this._renderSrpgCombat(ctx, th);
        if (this.config.showZoneOverlay) this._renderZoneOverlay(ctx);
        else if (this.config.showGuides) this._renderSafeGuideOnly(ctx);
        this._renderPlatformChrome(ctx);
        return;
      }

      if (this.combatGenre === 'turncards') {
        this._renderTurnCardsCombat(ctx, th);
        if (this.config.showZoneOverlay) this._renderZoneOverlay(ctx);
        else if (this.config.showGuides) this._renderSafeGuideOnly(ctx);
        this._renderPlatformChrome(ctx);
        return;
      }

      const layout = this._computeLayout(), { w, h } = layout;
      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // 1) Blit software-pixel CombatArena at EXACT 3x integer scale (zero fractional column tearing!)
      const worldCanvas = this.arena.renderToCanvas();
      ctx.drawImage(worldCanvas, 0, 0, worldCanvas.width, worldCanvas.height, 0, 0, worldCanvas.width * 3, worldCanvas.height * 3);

      // 2) World-space pooled damage numbers (clamped inside arena band, drawn BELOW HUD & modal scrim!)
      const dmgMinY = layout.hud.y + layout.hud.h + 20;
      const dmgMaxY = layout.actionBar.y - 10;
      for (const d of this.damagePool) {
        if (!d.active) continue;
        ctx.save();
        ctx.globalAlpha = Math.min(1, d.life / 0.28);
        ctx.translate(this._snap(d.x), this._snap(clamp(d.y, dmgMinY, dmgMaxY)));
        const sc = d.scale.value;
        ctx.scale(sc, sc);
        ctx.font = `900 ${d.isCrit ? 20 : 15}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#090b14';
        ctx.strokeText(d.text, 0, 0);
        ctx.fillStyle = d.color;
        ctx.fillText(d.text, 0, 0);
        ctx.restore();
      }

      // Subtle dark scrim only while inventory modal is open
      const bagVisible = this.bagSpring.value > 0.02;
      if (this.bagSpring.value > 0.05) {
        ctx.fillStyle = `rgba(10,12,24,${(this.bagSpring.value * 0.44).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }

      // Dead-mode anti-pattern: mistakenly shakes entire HUD with camera!
      ctx.save();
      if (this.deadMode) {
        ctx.translate(this.arena.shakeX * 3, this.arena.shakeY * 3);
      }

      // Directional right-edge hurt glow (hit came from Brute on right, never full-screen red)
      if (!this.deadMode && this.hurtEdgeAlpha > 0.01) {
        const g = ctx.createLinearGradient(w - 58, 0, w, 0);
        g.addColorStop(0, 'rgba(255,68,96,0)');
        g.addColorStop(1, `rgba(255,82,98,${(this.hurtEdgeAlpha * 0.55).toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(w - 58, 0, 58, h);
      }

      // 3) Dual HUD Plates + Action Bar
      this._renderPlayerHud(ctx, th, layout);
      this._renderBossHud(ctx, th, layout);
      this._renderActionBar(ctx, th, layout);

      // 4) Center Status Row: Hitstop Pill & Spring Combo Badge (strictly disjoint from Player & Boss HUD!)
      if (!this.deadMode && this.arena.hitstop > 0) {
        const hp = layout.hitstopPill;
        ctx.fillStyle = 'rgba(12,16,34,0.92)';
        ctx.fillRect(hp.x, hp.y, hp.w, hp.h);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.strokeRect(hp.x + 1, hp.y + 1, hp.w - 2, hp.h - 2);
        ctx.fillStyle = '#ffd166';
        ctx.font = '900 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`顿帧 ${this.arena.hitstop}f · UI 实时`, hp.x + hp.w / 2, hp.y + 15);
      }

      if (!this.deadMode && this.combo >= 2) {
        const cb = layout.comboBadge;
        ctx.save();
        ctx.translate(cb.x + cb.w / 2, cb.y + cb.h / 2 + 5);
        const cs = Math.min(1.22, this.comboScale.value);
        ctx.scale(cs, cs);
        ctx.font = '900 16px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#090b14';
        ctx.strokeText(`${this.combo} HIT`, 0, 0);
        ctx.fillStyle = '#ffe27a';
        ctx.fillText(`${this.combo} HIT`, 0, 0);
        ctx.restore();
      }

      // 5) Ethereal Ribbon Banner (strictly in its own horizontal band above bag)
      if (this.ribbon.active && this.ribbon.width.value > 0.02 && (!bagVisible || layout.canShowRibbonWithBag)) {
        this._renderRibbon(ctx, th, layout);
      }

      // 6) Staggered Cascade Bag + Origin Tooltip
      if (bagVisible) {
        this._renderBagAndTooltip(ctx, th, layout);
      }

      // 7) Debug Guides & Zone Overlay
      if (this.config.showZoneOverlay) {
        this._renderZoneOverlay(ctx);
      } else if (this.config.showGuides) {
        this._renderDebugGuides(ctx, layout);
      }

      ctx.restore();
      this._renderPlatformChrome(ctx);
      ctx.restore();
    }

    _renderSrpgCombat(ctx, th) {
      const S = this._computeSrpgLayout();
      const st = this.srpgState;
      const t = st.targets[st.targetIdx];
      const { portrait, compact } = S;
      const predKnightHp = Math.max(0, st.knight.hp - (st.boss.hp > t.dmg ? t.counter : 0));
      const predBossHp = Math.max(0, st.boss.hp - t.dmg);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      this.drawWorldBackdrop(ctx, 'sanctum');

      // 1) Top Combat Forecast Bar
      const fb = S.forecastBar;
      this.drawPanel(ctx, fb.x, fb.y, fb.w, fb.h, 'normal');
      if (this.deadMode) {
        ctx.fillStyle = '#a4aab8';
        ctx.font = '700 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('战棋模式（无战前命中/反击预测）', fb.x + fb.w / 2, fb.y + Math.round(fb.h * 0.58));
      } else if (portrait) {
        ctx.font = '900 10px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = th.text;
        ctx.fillText(`星辉骑士 ${st.knight.hp}→${predKnightHp}`, fb.x + 10, fb.y + 18);
        ctx.textAlign = 'right';
        ctx.fillStyle = th.isLight ? '#b91c1c' : '#ff6b85';
        ctx.fillText(`铁甲统领 ${st.boss.hp}→${predBossHp}`, fb.x + fb.w - 10, fb.y + 18);
        const bw = Math.floor((fb.w - 30) / 2);
        this.drawBar(ctx, fb.x + 10, fb.y + 24, bw, 8, st.knight.hp / st.knight.maxHp, st.knight.ghostHp / st.knight.maxHp, 0, th.hp, th.hpHi);
        this.drawBar(ctx, fb.x + fb.w - 10 - bw, fb.y + 24, bw, 8, st.boss.hp / st.boss.maxHp, st.boss.ghostHp / st.boss.maxHp, 0, th.bossHp, th.bossHpHi);
        ctx.font = '800 9.5px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = th.gold;
        ctx.fillText(`命中 ${t.hit}% · 暴击 ${t.crit}% · ${t.counter > 0 ? '[可反击]' : '[无反击]'}`, fb.x + fb.w / 2, fb.y + fb.h - 9);
      } else {
        const half = Math.floor((fb.w - 44) / 2);
        const barW = Math.min(132, half - 18);
        ctx.font = '900 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = th.text;
        ctx.fillText(`星辉骑士 HP ${st.knight.hp}→${predKnightHp} · 命中${t.hit}% · 暴击${t.crit}%`, fb.x + 12, fb.y + (compact ? 17 : 19));
        ctx.textAlign = 'right';
        ctx.fillStyle = th.isLight ? '#b91c1c' : '#ff6b85';
        ctx.fillText(`铁甲统领 HP ${st.boss.hp}→${predBossHp} ${t.counter > 0 ? '[可反击]' : '[安全]'}`, fb.x + fb.w - 12, fb.y + (compact ? 17 : 19));
        ctx.textAlign = 'center';
        ctx.fillStyle = th.gold;
        ctx.font = '900 12px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('⚔', fb.x + fb.w / 2, fb.y + Math.round(fb.h * 0.62));
        this.drawBar(ctx, fb.x + 12, fb.y + fb.h - 17, barW, 8, st.knight.hp / st.knight.maxHp, st.knight.ghostHp / st.knight.maxHp, 0, th.hp, th.hpHi);
        this.drawBar(ctx, fb.x + fb.w - 12 - barW, fb.y + fb.h - 17, barW, 8, st.boss.hp / st.boss.maxHp, st.boss.ghostHp / st.boss.maxHp, 0, th.bossHp, th.bossHpHi);
        if (st.noteTimer > 0) {
          ctx.font = '800 10px "Noto Sans SC", "Microsoft YaHei", sans-serif';
          ctx.fillStyle = th.heal;
          ctx.fillText(st.note, fb.x + fb.w / 2, fb.y + fb.h - 9);
        }
      }

      // 2) Tactical 7x5 Terrain Grid
      const gr = S.tacticalGrid;
      this.drawPanel(ctx, gr.x, gr.y, gr.w, gr.h, 'normal');
      const gx0 = gr.x + 6, gy0 = gr.y + 6, cell = gr.cell;
      const elevMap = [
        [0, 1, 2, 1, 0, 0, 1],
        [0, 2, 3, 2, 1, 0, 0],
        [0, 1, 2, 2, 1, 0, 0],
        [0, 0, 1, 0, 1, 1, 0],
        [0, 0, 0, 0, 0, 1, 2],
      ];
      let targetRect = null;
      for (let r = 0; r < st.rows; r++) {
        for (let c = 0; c < st.cols; c++) {
          const tx = gx0 + c * cell, ty = gy0 + r * cell;
          const elev = elevMap[r][c];
          const distK = Math.abs(c - st.knight.c) + Math.abs(r - st.knight.r);
          const isMove = !this.deadMode && distK <= 2 && !(c === st.boss.c && r === st.boss.r);
          const isAtk = !this.deadMode && distK === 3 || (!this.deadMode && c === st.boss.c && r === st.boss.r);
          const isTarget = c === t.c && r === t.r;

          ctx.fillStyle = this.deadMode
            ? ((r + c) % 2 === 0 ? '#474c59' : '#3d414d')
            : (th.isLight
              ? (elev >= 2 ? '#dfd0b2' : (elev === 1 ? '#ebe0c7' : '#f4ead5'))
              : (elev >= 2 ? '#243154' : (elev === 1 ? '#1b2440' : '#13192d')));
          ctx.fillRect(tx + 1, ty + 1, cell - 2, cell - 2);

          if (isMove) {
            ctx.fillStyle = 'rgba(65, 166, 246, 0.28)';
            ctx.fillRect(tx + 1, ty + 1, cell - 2, cell - 2);
          }
          if (isAtk) {
            ctx.fillStyle = 'rgba(255, 93, 120, 0.30)';
            ctx.fillRect(tx + 1, ty + 1, cell - 2, cell - 2);
          }
          ctx.strokeStyle = this.deadMode ? '#686e7d' : (isTarget ? th.gold : (th.isLight ? 'rgba(58,38,24,0.22)' : 'rgba(159,180,214,0.22)'));
          ctx.lineWidth = isTarget ? 2 : 1;
          ctx.strokeRect(tx + 1.5, ty + 1.5, cell - 3, cell - 3);

          if (!this.deadMode && elev >= 2 && cell >= 26) {
            ctx.font = '800 8px "Noto Sans SC", sans-serif';
            ctx.textAlign = 'right';
            ctx.fillStyle = th.isLight ? th.borderLo : '#a6bce0';
            ctx.fillText(`+${elev}`, tx + cell - 3, ty + 10);
          }
          if (isTarget) targetRect = { x: tx + 1, y: ty + 1, w: cell - 2, h: cell - 2 };
        }
      }

      // Draw Knight & Armored Commander sprites on grid
      const kcx = gx0 + st.knight.c * cell + cell / 2;
      const kcy = gy0 + st.knight.r * cell + cell / 2;
      const bcx = gx0 + st.boss.c * cell + cell / 2;
      const bcy = gy0 + st.boss.r * cell + cell / 2;
      const pScale = cell >= 36 ? 2 : 1;
      this.drawPaperdoll(ctx, kcx, kcy, pScale);
      const bossIconSz = Math.min(cell - 6, 26);
      this.drawIcon(ctx, 'skull', bcx - bossIconSz / 2, bcy - bossIconSz / 2, bossIconSz);
      if (st.strikeFlash > 0 && !this.deadMode) {
        ctx.strokeStyle = '#ffe27a';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(kcx, kcy); ctx.lineTo(bcx, bcy); ctx.stroke();
      }
      if (targetRect && !this.deadMode) {
        ctx.strokeStyle = th.gold;
        ctx.lineWidth = 2;
        ctx.strokeRect(targetRect.x + 1, targetRect.y + 1, targetRect.w - 2, targetRect.h - 2);
      }

      // 3) Bottom-Left Terrain Info Card
      const tc = S.terrainCard;
      this.drawPanel(ctx, tc.x, tc.y, tc.w, tc.h, 'normal');
      this.drawIcon(ctx, 'map', tc.x + 10, tc.y + Math.round((tc.h - 22) / 2), 22);
      ctx.textAlign = 'left';
      ctx.font = `900 ${portrait ? 10.5 : 11.5}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
      ctx.fillStyle = this.deadMode ? '#a4aab8' : th.text;
      ctx.fillText(`${t.terrain} ${t.elev} · 闪避${t.dodge}`, tc.x + 38, tc.y + Math.round(tc.h * 0.42));
      ctx.font = `700 ${portrait ? 9.5 : 10.5}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
      ctx.fillStyle = this.deadMode ? '#848a99' : (th.isLight ? th.borderLo : th.gold);
      ctx.fillText(`战术位：${t.label} · 预计伤害 ${t.dmg}`, tc.x + 38, tc.y + tc.h - 10);

      // 4) Bottom-Right Tactical Command Menu
      const cm = S.commandMenu;
      this.drawPanel(ctx, cm.x, cm.y, cm.w, cm.h, 'normal');
      const cGap = 6;
      const btnW = Math.floor((cm.w - 16 - cGap * 3) / 4);
      const btnH = cm.h - 14;
      let selCmdRect = null;
      for (let i = 0; i < st.commands.length; i++) {
        const bx = cm.x + 8 + i * (btnW + cGap);
        const by = cm.y + 7;
        const isSel = i === st.cmdIdx;
        this.drawSlot(ctx, bx, by, btnW, btnH, { selected: isSel });
        ctx.font = `800 ${portrait ? 10 : 11}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = this.deadMode ? '#a4aab8' : (isSel ? th.gold : th.text);
        ctx.fillText(st.commands[i].label, bx + btnW / 2, by + Math.round(btnH * 0.62));
        if (isSel) selCmdRect = { x: bx, y: by, w: btnW, h: btnH };
      }
      if (selCmdRect) this.drawGlideCursor(ctx, selCmdRect);

      // Pooled damage numbers
      for (const d of this.damagePool) {
        if (!d.active) continue;
        ctx.save();
        ctx.globalAlpha = Math.min(1, d.life / 0.28);
        ctx.translate(this._snap(d.x), this._snap(d.y));
        ctx.scale(d.scale.value, d.scale.value);
        ctx.font = `900 ${d.isCrit ? 18 : 14}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = '#090b14'; ctx.strokeText(d.text, 0, 0);
        ctx.fillStyle = d.color; ctx.fillText(d.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    _renderTurnCardsCombat(ctx, th) {
      const T = this._computeTurnLayout();
      const ts = this.turnState;
      const { w, h } = T;
      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // 1) World CombatArena backdrop at exact 3x integer scale
      const worldCanvas = this.arena.renderToCanvas();
      ctx.drawImage(worldCanvas, 0, 0, worldCanvas.width, worldCanvas.height, 0, 0, worldCanvas.width * 3, worldCanvas.height * 3);

      // Pooled world damage numbers inside middle viewing band
      const dmgMinY = T.intentBadge.y + T.intentBadge.h + 14;
      const dmgMaxY = T.manaOrb.y - 10;
      for (const d of this.damagePool) {
        if (!d.active) continue;
        ctx.save();
        ctx.globalAlpha = Math.min(1, d.life / 0.28);
        ctx.translate(this._snap(d.x), this._snap(clamp(d.y, dmgMinY, dmgMaxY)));
        ctx.scale(d.scale.value, d.scale.value);
        ctx.font = `900 ${d.isCrit ? 19 : 14}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#090b14';
        ctx.strokeText(d.text, 0, 0);
        ctx.fillStyle = d.color;
        ctx.fillText(d.text, 0, 0);
        ctx.restore();
      }

      // Dead-mode anti-pattern: camera shake shakes HUD too
      ctx.save();
      if (this.deadMode) ctx.translate(this.arena.shakeX * 3, this.arena.shakeY * 3);

      // 2) Top Turn Order Timeline Bar
      const tl = T.timelineBar;
      this.drawPanel(ctx, tl.x, tl.y, tl.w, tl.h, 'normal');
      const itemCount = ts.turnOrder.length;
      const stepW = Math.floor((tl.w - 16) / itemCount);
      for (let i = 0; i < itemCount; i++) {
        const idx = (ts.turnIdx + i) % itemCount;
        const actor = ts.turnOrder[idx];
        const ax = tl.x + 8 + i * stepW;
        const active = i === 0;
        if (!this.deadMode && active) {
          ctx.fillStyle = 'rgba(255, 214, 112, 0.22)';
          ctx.fillRect(ax + 1, tl.y + 4, stepW - 10, tl.h - 8);
          ctx.strokeStyle = th.gold;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(ax + 1, tl.y + 4, stepW - 10, tl.h - 8);
        }
        this.drawIcon(ctx, actor.icon, ax + 4, tl.y + Math.round((tl.h - 14) / 2), 14);
        ctx.font = `${active ? 900 : 700} ${T.portrait ? 10 : 11}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillStyle = this.deadMode ? '#a4aab8' : (active ? th.gold : (actor.isPlayer ? th.text : (th.isLight ? th.hp : '#ff8fab')));
        ctx.fillText(actor.name, ax + 21, tl.y + Math.round(tl.h * 0.66));
        if (i < itemCount - 1) {
          ctx.fillStyle = this.deadMode ? '#707685' : th.muted;
          ctx.textAlign = 'center';
          ctx.fillText('→', ax + stepW - 4, tl.y + Math.round(tl.h * 0.66));
        }
      }

      // 3) Player Plate (HP + Ghost Bar + Shield)
      const pp = T.playerPlate;
      this.drawPanel(ctx, pp.x, pp.y, pp.w, pp.h, 'normal');
      ctx.font = `900 ${T.portrait ? 10 : 11}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillStyle = this.deadMode ? '#a4aab8' : th.text;
      const pName = (this.profile && this.profile.name) || '星辉骑士';
      ctx.fillText(T.portrait ? pName.slice(0, 4) : pName, pp.x + 12, pp.y + 18);
      ctx.textAlign = 'right';
      ctx.fillStyle = this.deadMode ? '#8e95a3' : (th.isLight ? th.mp : '#6be3ff');
      ctx.fillText(`🛡${ts.shield}`, pp.x + pp.w - 14, pp.y + 18);
      this.drawBar(ctx, pp.x + 12, pp.y + 24, pp.w - 24, 10, this.hp / this.hpMax, this.hpGhost / this.hpMax, this.hpHealPreview / this.hpMax, th.hp, th.hpHi);
      ctx.font = '700 10px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = this.deadMode ? '#8e95a3' : th.muted;
      ctx.fillText(`HP ${Math.round(this.hp)}/${this.hpMax}`, pp.x + 12, pp.y + pp.h - 7);

      // 4) Boss Plate (HP + Ghost Bar + Break Shield Pips)
      const bp = T.bossPlate;
      this.drawPanel(ctx, bp.x, bp.y, bp.w, bp.h, 'normal');
      ctx.font = `900 ${T.portrait ? 9.5 : 11}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillStyle = this.deadMode ? '#a4aab8' : th.text;
      ctx.fillText('披甲巨兽', bp.x + 12, bp.y + 18);
      // Break Shield pips (◆ ◆ ◇) nudged safely inside right inner 9-slice border
      ctx.textAlign = 'right';
      let pips = '';
      for (let i = 0; i < ts.breakMax; i++) pips += i < ts.breakCur ? '◆' : '◇';
      ctx.fillStyle = this.deadMode ? '#8e95a3' : (ts.breakCur === 0 ? th.heal : th.gold);
      ctx.fillText(`破盾 ${pips}`, bp.x + bp.w - 14, bp.y + 18);
      this.drawBar(ctx, bp.x + 12, bp.y + 24, bp.w - 24, 10, this.bossHp / this.bossMax, this.bossGhost / this.bossMax, 0, th.bossHp, th.bossHpHi);
      ctx.font = '700 10px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = this.deadMode ? '#8e95a3' : th.muted;
      ctx.fillText(`HP ${Math.round(this.bossHp)}/${this.bossMax}`, bp.x + 12, bp.y + bp.h - 7);

      // 5) Enemy Intent Badge (strictly disjoint center band!)
      const ib = T.intentBadge;
      this.drawPanel(ctx, ib.x, ib.y, ib.w, ib.h, 'normal');
      const pulse = (!this.deadMode && this._effectiveMotion() && !ts.intentStunned) ? (0.75 + 0.25 * Math.sin(this.realTime * 6)) : 1;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.font = `900 ${T.portrait ? 10.5 : 11.5}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = this.deadMode ? '#b0b5c2' : (ts.intentStunned ? th.heal : (th.isLight ? '#b91c1c' : '#ff6b85'));
      const intentTxt = ts.intentStunned ? '✦ 破盾眩晕 · 安全输出' : `⚔ ${ts.intentName} ${ts.intentDmg}`;
      ctx.fillText(intentTxt, ib.x + ib.w / 2, ib.y + (T.portrait ? 20 : 19));
      ctx.restore();
      if (!T.portrait) {
        ctx.font = '700 10px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = this.deadMode ? '#848a99' : th.muted;
        ctx.fillText(ts.noteTimer > 0 ? ts.note.slice(0, 14) : `回合 ${ts.turnCount} · 敌方意图`, ib.x + ib.w / 2, ib.y + ib.h - 8);
      }

      // 6) Mana Crystal Panel + End Turn prompt
      const mo = T.manaOrb;
      this.drawPanel(ctx, mo.x, mo.y, mo.w, mo.h, 'normal');
      if (T.portrait) {
        ctx.font = '900 11.5px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = this.deadMode ? '#a4aab8' : (th.isLight ? th.mp : '#66f0ff');
        ctx.fillText(`⚡ 魔力 ${ts.mana}/${ts.maxMana}`, mo.x + 12, mo.y + 20);
        ctx.textAlign = 'right';
        ctx.fillStyle = this.deadMode ? '#8e95a3' : th.gold;
        ctx.fillText('[E] 结束回合 · [Enter] 出牌', mo.x + mo.w - 12, mo.y + 20);
      } else {
        ctx.font = '800 10.5px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = this.deadMode ? '#9ea5b3' : th.muted;
        ctx.fillText('魔力结晶', mo.x + mo.w / 2, mo.y + 18);
        ctx.font = '900 19px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = this.deadMode ? '#b8becb' : (th.isLight ? th.mp : '#66f0ff');
        ctx.fillText(`⚡${ts.mana}/${ts.maxMana}`, mo.x + mo.w / 2, mo.y + 44);
        ctx.fillStyle = this.deadMode ? '#4a4f5e' : th.slotBg;
        ctx.fillRect(mo.x + 10, mo.y + mo.h - 26, mo.w - 20, 18);
        ctx.strokeStyle = this.deadMode ? '#707685' : th.borderMid;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(mo.x + 10, mo.y + mo.h - 26, mo.w - 20, 18);
        ctx.font = '800 10px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = this.deadMode ? '#a4aab8' : th.gold;
        ctx.fillText('[E] 结束', mo.x + mo.w / 2, mo.y + mo.h - 13);
      }

      // 7) 4-Card Arc Skill Hand (stays strictly inside cardHand bounds!)
      let selRect = null;
      for (let i = 0; i < ts.cards.length; i++) {
        const card = ts.cards[i];
        const cr = T.cards[i];
        const isSel = i === ts.selectedCard;
        const lift = this.deadMode ? 0 : Math.round(ts.cardLifts[i].value * 9);
        const arcY = this.deadMode ? 0 : Math.round(Math.abs(i - 1.5) * 2.5);
        const drawY = Math.max(T.cardHand.y + 1, cr.y - lift + arcY);
        const drawH = Math.min(cr.h, T.cardHand.y + T.cardHand.h - drawY - 1);
        const affordable = ts.mana >= card.cost;
        const sc = this.deadMode ? 1 : ts.cardScales[i].value;

        ctx.save();
        if (sc !== 1) {
          const cx = cr.x + cr.w / 2, cy = drawY + drawH / 2;
          ctx.translate(this._snap(cx), this._snap(cy));
          ctx.scale(sc, sc);
          ctx.translate(-cx, -cy);
        }
        if (!affordable) ctx.globalAlpha = 0.56;
        this.drawPanel(ctx, cr.x, drawY, cr.w, drawH, 'slot');
        if (!this.deadMode) {
          ctx.fillStyle = card.color;
          ctx.fillRect(cr.x + 6, drawY + 5, cr.w - 12, 3);
        }
        // Cost badge
        ctx.fillStyle = this.deadMode ? '#4a4f5e' : '#121a36';
        ctx.fillRect(cr.x + 6, drawY + 10, 18, 15);
        ctx.strokeStyle = this.deadMode ? '#707685' : '#66f0ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(cr.x + 6, drawY + 10, 18, 15);
        ctx.font = '900 10px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = this.deadMode ? '#c8cdd9' : '#66f0ff';
        ctx.fillText(String(card.cost), cr.x + 15, drawY + 21);

        // Card icon
        const iconSz = T.portrait ? 20 : 24;
        this.drawIcon(ctx, card.icon, cr.x + Math.round((cr.w - iconSz) / 2), drawY + (T.portrait ? 12 : 12), iconSz);

        // Card Name + Effect
        ctx.font = `900 ${T.portrait ? 10 : 11.5}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = this.deadMode ? '#b0b5c2' : th.text;
        ctx.fillText(T.portrait ? card.name.slice(0, 4) : card.name, cr.x + cr.w / 2, drawY + drawH - (T.portrait ? 24 : 23));
        ctx.font = `700 ${T.portrait ? 9 : 10}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
        ctx.fillStyle = this.deadMode ? '#848a99' : (th.isLight ? th.borderLo : card.color);
        ctx.fillText(T.portrait ? card.tag : card.desc, cr.x + cr.w / 2, drawY + drawH - 9);
        ctx.restore();

        if (isSel) selRect = { x: cr.x, y: drawY, w: cr.w, h: drawH };
      }

      if (selRect) this.drawGlideCursor(ctx, selRect);

      ctx.restore();
      ctx.restore();
    }

    _renderSafeGuideOnly(ctx) {
      const { w } = this.getCanvasSize();
      const safe = this.getSafeRect();
      const isIos = this.aspect === '9:16';
      ctx.save();
      ctx.setLineDash([6, 4]); ctx.strokeStyle = '#5ce1e6'; ctx.lineWidth = 1.5;
      ctx.strokeRect(safe.x + 0.5, safe.y + 0.5, safe.w - 1, safe.h - 1);
      ctx.setLineDash([]);
      const lbl = isIos ? `SAFE ${this.config.safeMarginPct.toFixed(0)}%` : `SAFE AREA (${this.config.safeMarginPct.toFixed(1)}%)`;
      ctx.font = `700 ${isIos ? 9 : 10}px "Noto Sans SC", sans-serif`;
      const bw = Math.ceil(ctx.measureText(lbl).width) + 10;
      const bx = w - bw - 6;
      const by = isIos ? 5 : 2;
      const bh = isIos ? 15 : 14;
      ctx.fillStyle = 'rgba(14,16,29,0.88)'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#5ce1e6'; ctx.textAlign = 'left';
      ctx.fillText(lbl, bx + 5, by + bh - 4);
      ctx.restore();
    }

    _renderZoneOverlay(ctx) {
      const { w, h } = this.getCanvasSize();
      const safe = this.getSafeRect();
      const boxes = this.getActiveLayoutBoxes();
      const roleColors = {
        hud: { fill: 'rgba(92, 225, 230, 0.16)', stroke: '#5ce1e6' },
        panel: { fill: 'rgba(243, 201, 105, 0.16)', stroke: '#f3c969' },
        action: { fill: 'rgba(126, 242, 157, 0.16)', stroke: '#7ef29d' },
        modal: { fill: 'rgba(183, 148, 255, 0.16)', stroke: '#b794ff' },
        banner: { fill: 'rgba(255, 107, 122, 0.18)', stroke: '#ff6b7a' },
        card: { fill: 'rgba(255, 209, 102, 0.18)', stroke: '#ffd166' },
      };

      ctx.save();
      // 1) Dashed cyan safe area
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#5ce1e6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(safe.x + 0.5, safe.y + 0.5, safe.w - 1, safe.h - 1);
      ctx.setLineDash([]);

      // 2) Translucent zone boxes & labels
      const centers = [];
      let totalArea = 0;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        const col = roleColors[b.role] || roleColors.panel;
        ctx.fillStyle = col.fill;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = col.stroke;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x + 0.5, b.y + 0.5, Math.max(1, b.w - 1), Math.max(1, b.h - 1));

        const lbl = b.zoneLabel || b.id;
        ctx.font = '800 10px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        const tw = Math.min(b.w - 4, Math.ceil(ctx.measureText(lbl).width) + 10);
        ctx.fillStyle = 'rgba(10, 13, 26, 0.88)';
        ctx.fillRect(b.x + 2, b.y + 2, Math.max(24, tw), 15);
        ctx.fillStyle = col.stroke;
        ctx.textAlign = 'left';
        ctx.fillText(lbl, b.x + 6, b.y + 13);

        centers.push({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
        if (this.screen !== 'overworld' || b.role !== 'modal') {
          totalArea += Math.max(0, b.w) * Math.max(0, b.h);
        }
      }

      // 3) Eye-flow directional arrows connecting zones in reading order
      if (centers.length >= 2) {
        ctx.strokeStyle = 'rgba(255, 226, 122, 0.85)';
        ctx.fillStyle = '#ffe27a';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        for (let i = 0; i + 1 < centers.length; i++) {
          const p0 = centers[i], p1 = centers[i + 1];
          const dx = p1.x - p0.x, dy = p1.y - p0.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 22) continue;
          const ux = dx / dist, uy = dy / dist;
          const x0 = p0.x + ux * 12, y0 = p0.y + uy * 12;
          const x1 = p1.x - ux * 14, y1 = p1.y - uy * 14;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
          // Arrowhead
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x1 - ux * 8 - uy * 4, y1 - uy * 8 + ux * 4);
          ctx.lineTo(x1 - ux * 8 + uy * 4, y1 - uy * 8 - ux * 4);
          ctx.closePath();
          ctx.fill();
          ctx.setLineDash([4, 3]);
        }
        ctx.setLineDash([]);
      }

      // 4) Top-center HUD screen-occupancy % badge (on 9:16 shifted left to clear Dynamic Island!)
      const occPct = Math.min(100, (totalArea / Math.max(1, w * h)) * 100);
      const isOverworld = this.screen === 'overworld';
      const isIos = this.aspect === '9:16';
      const badgeTxt = isIos
        ? (isOverworld ? `HUD ${occPct.toFixed(1)}%` : `${occPct.toFixed(0)}%·${boxes.length}区`)
        : (isOverworld
          ? `常驻 HUD 占比 ${occPct.toFixed(1)}% (${occPct <= 12.0 ? '≤12% 达标' : '偏高'})`
          : `UI 占空 ${occPct.toFixed(1)}% · ${boxes.length} 热区`);
      ctx.font = `800 ${isIos ? 9.5 : 10.5}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
      const bw = Math.ceil(ctx.measureText(badgeTxt).width) + (isIos ? 10 : 16);
      const bx = isIos ? 6 : Math.round((w - bw) / 2);
      const by = 4;
      ctx.fillStyle = 'rgba(10, 14, 28, 0.92)';
      ctx.fillRect(bx, by, bw, isIos ? 17 : 20);
      ctx.strokeStyle = (isOverworld && occPct > 12.0) ? '#ff6b7a' : '#5ce1e6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, (isIos ? 16 : 19));
      ctx.fillStyle = (isOverworld && occPct > 12.0) ? '#ff6b7a' : '#7ef29d';
      ctx.textAlign = 'center';
      ctx.fillText(badgeTxt, bx + bw / 2, by + (isIos ? 12 : 14));
      ctx.restore();
    }

    _renderPlatformChrome(ctx) {
      const { w, h } = this.getCanvasSize();
      const th = this.getTheme();
      ctx.save();
      if (this.aspect === '9:16') {
        // Authentic iOS Dynamic Island pill (84x16 at y=5, clears safe.y >= 26)
        const dw = 84, dh = 16, dx = Math.round((w - dw) / 2), dy = 5;
        this._traceRoundedRect(ctx, dx, dy, dw, dh, 8);
        ctx.fillStyle = '#05070c';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Subtle front-camera lens dot inside Dynamic Island
        ctx.fillStyle = '#13263d';
        ctx.beginPath();
        ctx.arc(dx + dw - 14, dy + dh / 2, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(92, 225, 230, 0.65)';
        ctx.fillRect(dx + dw - 15, dy + dh / 2 - 1, 1.5, 1.5);

        // Authentic iOS Home Indicator pill (100x4 at y=h-8, clears safe.y+safe.h <= h-18)
        const hw = 100, hh = 4, hx = Math.round((w - hw) / 2), hy = h - 8;
        this._traceRoundedRect(ctx, hx, hy, hw, hh, 2);
        ctx.fillStyle = th.isLight ? 'rgba(46, 29, 18, 0.42)' : 'rgba(240, 245, 255, 0.62)';
        ctx.fill();
      } else if (this.aspect === '16:10' && (this.config.showGuides || this.config.showZoneOverlay)) {
        const tag = 'STEAM DECK 1280×800 · [LB/RB]';
        ctx.font = '800 9px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        const tw = Math.ceil(ctx.measureText(tag).width) + 10;
        ctx.fillStyle = 'rgba(9, 12, 22, 0.84)';
        ctx.fillRect(6, 2, tw, 13);
        ctx.fillStyle = '#5ce1e6';
        ctx.textAlign = 'left';
        ctx.fillText(tag, 11, 11);
      }
      ctx.restore();
    }

    // Bake each styled panel size ONCE onto an integer offscreen canvas -> zero seams during spring scale!
    _paintStyledPanel(g, th, variant, iw, ih) {
      const fam = th.styleFamily || 'pixel';
      const isSlot = variant === 'slot';
      const bg = isSlot ? th.slotBg : th.panelBg;
      const tile = isSlot ? th.slotHi : th.panelTile;

      if (fam === 'pixel') {
        if (iw < 28 || ih < 28) {
          g.fillStyle = th.outline; g.fillRect(0, 0, iw, ih);
          g.fillStyle = th.borderMid; g.fillRect(1, 1, Math.max(1, iw - 2), Math.max(1, ih - 2));
          g.fillStyle = bg; g.fillRect(2, 2, Math.max(1, iw - 4), Math.max(1, ih - 4));
        } else {
          drawNineSlice(g, this.sprites[th.id][variant], 0, 0, iw, ih, 2, 7);
        }
        return;
      }

      if (fam === 'minimal') {
        const cut = Math.min(isSlot ? 5 : 8, Math.floor(Math.min(iw, ih) * 0.24));
        g.beginPath();
        g.moveTo(cut, 1); g.lineTo(iw - 1, 1);
        g.lineTo(iw - 1, ih - cut); g.lineTo(iw - cut, ih - 1);
        g.lineTo(1, ih - 1); g.lineTo(1, cut);
        g.closePath();
        g.fillStyle = bg;
        g.fill();
        // Subtle frosted top sheen
        g.fillStyle = 'rgba(139, 233, 253, 0.05)';
        g.fillRect(cut, 2, Math.max(2, iw - cut - 2), Math.max(2, Math.floor(ih * 0.24)));
        g.strokeStyle = isSlot ? th.borderLo : th.borderMid;
        g.lineWidth = 1.5;
        g.stroke();
        // Precision corner reticle ticks
        g.fillStyle = th.jewel;
        g.fillRect(iw - 7, 1, 6, 2);
        g.fillRect(iw - 3, 1, 2, 6);
        g.fillRect(1, ih - 3, 6, 2);
        g.fillRect(1, ih - 7, 2, 6);
        return;
      }

      if (fam === 'pop') {
        // Hard offset shadow + subtle skewed inner polygon strictly inside [0, 0, iw, ih]
        const sh = Math.min(3, Math.floor(Math.min(iw, ih) * 0.14));
        const sk = Math.min(isSlot ? 2 : 4, Math.floor(iw * 0.05));
        const bx = 1, by = 1, bw = Math.max(4, iw - sh - 2), bh = Math.max(4, ih - sh - 2);
        const traceSkew = (ox, oy) => {
          g.beginPath();
          g.moveTo(bx + ox + sk, by + oy);
          g.lineTo(bx + ox + bw, by + oy);
          g.lineTo(bx + ox + bw - sk, by + oy + bh);
          g.lineTo(bx + ox, by + oy + bh);
          g.closePath();
        };
        traceSkew(sh, sh);
        g.fillStyle = isSlot ? th.outline : th.borderMid;
        g.fill();
        traceSkew(0, 0);
        g.fillStyle = bg;
        g.fill();
        g.strokeStyle = th.outline;
        g.lineWidth = 2.5;
        g.stroke();
        // Pop comic accent slash stripe on top edge
        if (!isSlot && bw > 20) {
          g.fillStyle = th.borderHi;
          g.fillRect(bx + sk + 3, by + 2, Math.min(24, Math.floor(bw * 0.26)), 3);
        } else if (isSlot) {
          g.strokeStyle = th.borderMid;
          g.lineWidth = 1;
          traceSkew(0, 0);
          g.stroke();
        }
        return;
      }

      if (fam === 'juicy') {
        const rad = Math.min(isSlot ? 7 : 10, Math.floor(Math.min(iw, ih) * 0.32));
        const lip = Math.min(isSlot ? 3 : 4, Math.floor(ih * 0.16));
        // Outer dark silhouette
        this._traceRoundedRect(g, 0.5, 0.5, iw - 1, ih - 1, rad);
        g.fillStyle = th.outline;
        g.fill();
        // 3D darker bottom lip
        this._traceRoundedRect(g, 2, 2, Math.max(2, iw - 4), Math.max(2, ih - 4), Math.max(2, rad - 1));
        g.fillStyle = th.borderLo;
        g.fill();
        // Raised main toy capsule body
        const bodyH = Math.max(4, ih - 4 - lip);
        this._traceRoundedRect(g, 2, 2, Math.max(2, iw - 4), bodyH, Math.max(2, rad - 1));
        g.fillStyle = bg;
        g.fill();
        g.strokeStyle = isSlot ? th.borderMid : th.borderHi;
        g.lineWidth = 1.5;
        g.stroke();
        // Glossy white top highlight pill
        if (iw >= 20 && bodyH >= 10) {
          const hw = Math.max(8, iw - 16), hh = Math.min(5, Math.max(2, Math.floor(bodyH * 0.18)));
          this._traceRoundedRect(g, Math.round((iw - hw) / 2), 4, hw, hh, Math.floor(hh / 2));
          g.fillStyle = 'rgba(255, 255, 255, 0.24)';
          g.fill();
        }
        return;
      }

      if (fam === 'scifi') {
        const cut = Math.min(6, Math.floor(Math.min(iw, ih) * 0.2));
        g.beginPath();
        g.moveTo(cut, 1); g.lineTo(iw - cut, 1); g.lineTo(iw - 1, cut);
        g.lineTo(iw - 1, ih - cut); g.lineTo(iw - cut, ih - 1);
        g.lineTo(cut, ih - 1); g.lineTo(1, ih - cut); g.lineTo(1, cut);
        g.closePath();
        g.fillStyle = bg;
        g.fill();
        g.save();
        g.clip();
        // Subtle horizontal holo scanlines
        g.fillStyle = 'rgba(60, 242, 255, 0.06)';
        for (let y = 2; y < ih; y += 3) g.fillRect(0, y, iw, 1);
        g.restore();
        g.strokeStyle = 'rgba(60, 242, 255, 0.34)';
        g.lineWidth = 1;
        g.stroke();
        // Glowing angled neon corner tech brackets
        const arm = Math.min(10, Math.floor(Math.min(iw, ih) * 0.3));
        g.strokeStyle = th.borderMid;
        g.lineWidth = 2;
        const drawBr = (x0, y0, dx, dy) => {
          g.beginPath();
          g.moveTo(x0, y0 + dy * arm);
          g.lineTo(x0, y0 + dy * cut);
          g.lineTo(x0 + dx * cut, y0);
          g.lineTo(x0 + dx * arm, y0);
          g.stroke();
        };
        drawBr(1.5, 1.5, 1, 1);
        drawBr(iw - 1.5, 1.5, -1, 1);
        drawBr(1.5, ih - 1.5, 1, -1);
        drawBr(iw - 1.5, ih - 1.5, -1, -1);
        if (!isSlot && iw > 40) {
          g.fillStyle = th.jewel;
          g.fillRect(iw - cut - 10, 3, 5, 2);
          g.fillRect(cut + 5, ih - 5, 5, 2);
        }
        return;
      }

      if (fam === 'cozy') {
        const rad = Math.min(6, Math.floor(Math.min(iw, ih) * 0.22));
        this._traceRoundedRect(g, 1, 1, iw - 2, ih - 2, rad);
        g.fillStyle = bg;
        g.fill();
        // Subtle parchment grain
        g.fillStyle = tile;
        for (let y = 6; y < ih - 6; y += 6) {
          for (let x = (y % 12 === 0 ? 6 : 10); x < iw - 6; x += 12) g.fillRect(x, y, 2, 1);
        }
        // Double espresso ink border
        g.strokeStyle = th.outline;
        g.lineWidth = 2;
        g.stroke();
        if (iw >= 22 && ih >= 22) {
          // Inner stitched dashed border
          this._traceRoundedRect(g, 4.5, 4.5, iw - 9, ih - 9, Math.max(2, rad - 2));
          g.save();
          g.setLineDash([4, 3]);
          g.strokeStyle = th.borderMid;
          g.lineWidth = 1;
          g.stroke();
          g.restore();
          // Tiny terracotta wax-seal corner dots
          if (!isSlot) {
            g.fillStyle = th.jewel;
            for (const [cx0, cy0] of [[6, 6], [iw - 6, 6], [6, ih - 6], [iw - 6, ih - 6]]) {
              g.beginPath(); g.arc(cx0, cy0, 1.7, 0, Math.PI * 2); g.fill();
            }
          }
        }
        return;
      }

      if (fam === 'gothic') {
        // Dark forged-iron double bevel + antique brass hairline + gothic diamond corner studs
        const cut = Math.min(isSlot ? 3 : 5, Math.floor(Math.min(iw, ih) * 0.18));
        g.beginPath();
        g.moveTo(cut, 1); g.lineTo(iw - cut, 1); g.lineTo(iw - 1, cut);
        g.lineTo(iw - 1, ih - cut); g.lineTo(iw - cut, ih - 1);
        g.lineTo(cut, ih - 1); g.lineTo(1, ih - cut); g.lineTo(1, cut);
        g.closePath();
        g.fillStyle = bg;
        g.fill();
        // Subtle hammered iron texture flecks
        g.fillStyle = tile;
        for (let y = 5; y < ih - 5; y += 5) {
          for (let x = (y % 10 === 0 ? 5 : 9); x < iw - 5; x += 10) g.fillRect(x, y, 2, 1);
        }
        // Forged iron outer bevel
        g.strokeStyle = th.outline;
        g.lineWidth = 2.5;
        g.stroke();
        g.strokeStyle = '#3c3648';
        g.lineWidth = 1.2;
        g.strokeRect(2.5, 2.5, Math.max(2, iw - 5), Math.max(2, ih - 5));
        // Antique brass inner hairline
        if (iw >= 18 && ih >= 18) {
          g.strokeStyle = th.borderMid;
          g.lineWidth = 1;
          g.strokeRect(4.5, 4.5, Math.max(2, iw - 9), Math.max(2, ih - 9));
          // Gothic diamond filigree corner studs
          const studs = [[5, 5], [iw - 5, 5], [5, ih - 5], [iw - 5, ih - 5]];
          for (const [sx0, sy0] of studs) {
            g.fillStyle = th.borderHi;
            g.beginPath();
            g.moveTo(sx0, sy0 - 3); g.lineTo(sx0 + 3, sy0); g.lineTo(sx0, sy0 + 3); g.lineTo(sx0 - 3, sy0);
            g.closePath(); g.fill();
            if (!isSlot) {
              g.fillStyle = th.jewel;
              g.fillRect(sx0 - 0.8, sy0 - 0.8, 1.6, 1.6);
            }
          }
        }
        return;
      }

      if (fam === 'anime') {
        // Translucent frosted dark-indigo glass + cyan-to-gold top hairline + 4-point star corner accents
        const rad = Math.min(isSlot ? 4 : 7, Math.floor(Math.min(iw, ih) * 0.22));
        this._traceRoundedRect(g, 1, 1, iw - 2, ih - 2, rad);
        g.fillStyle = isSlot ? 'rgba(14, 20, 38, 0.90)' : 'rgba(20, 28, 51, 0.92)';
        g.fill();
        g.save();
        g.clip();
        // Diagonal subtle frosted glass reflection
        const sheen = g.createLinearGradient(0, 0, iw, ih);
        sheen.addColorStop(0, 'rgba(143, 242, 255, 0.12)');
        sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.03)');
        sheen.addColorStop(1, 'rgba(255, 214, 112, 0.08)');
        g.fillStyle = sheen;
        g.fillRect(0, 0, iw, ih);
        // Top luminous cyan-to-gold hairline gradient strip
        const topGrad = g.createLinearGradient(4, 0, iw - 4, 0);
        topGrad.addColorStop(0, th.borderHi);
        topGrad.addColorStop(0.55, th.borderMid);
        topGrad.addColorStop(1, th.jewel);
        g.fillStyle = topGrad;
        g.fillRect(rad, 1, Math.max(4, iw - rad * 2), isSlot ? 1.5 : 2.5);
        g.restore();
        // Crisp glass border
        this._traceRoundedRect(g, 1, 1, iw - 2, ih - 2, rad);
        g.strokeStyle = 'rgba(143, 242, 255, 0.42)';
        g.lineWidth = 1.2;
        g.stroke();
        // 4-point diamond star accents at top-left & bottom-right corners
        if (!isSlot && iw >= 28 && ih >= 22) {
          for (const [sx0, sy0, col] of [[7, 7, th.borderHi], [iw - 7, ih - 7, th.jewel]]) {
            g.fillStyle = col;
            g.fillRect(sx0 - 3, sy0 - 0.5, 6, 1.2);
            g.fillRect(sx0 - 0.5, sy0 - 3, 1.2, 6);
          }
        }
      }
    }

    _getPanelSurface(th, variant, w, h) {
      const fam = th.styleFamily || 'pixel';
      const minDim = fam === 'pixel' ? 28 : 8;
      const iw = Math.max(minDim, Math.round(w));
      const ih = Math.max(minDim, Math.round(h));
      const key = `${th.id}:${variant}:${iw}x${ih}`;
      let surf = this.panelSurfaceCache.get(key);
      if (!surf) {
        surf = makeOffscreen(iw, ih);
        this._paintStyledPanel(surf.getContext('2d'), th, variant, iw, ih);
        this.panelSurfaceCache.set(key, surf);
      }
      return surf;
    }

    _drawPanelBox(ctx, th, x, y, w, h, variant = 'panel') {
      const ix = Math.round(x), iy = Math.round(y), iw = Math.max(4, Math.round(w)), ih = Math.max(4, Math.round(h));
      if (this.deadMode) {
        ctx.fillStyle = '#3c404d';
        ctx.fillRect(ix, iy, iw, ih);
        ctx.strokeStyle = '#686e7d';
        ctx.lineWidth = 2;
        ctx.strokeRect(ix + 1, iy + 1, Math.max(1, iw - 2), Math.max(1, ih - 2));
      } else if ((th.styleFamily || 'pixel') === 'pixel' && (iw < 28 || ih < 28)) {
        ctx.fillStyle = th.outline;
        ctx.fillRect(ix, iy, iw, ih);
        ctx.fillStyle = th.borderMid;
        ctx.fillRect(ix + 1, iy + 1, Math.max(1, iw - 2), Math.max(1, ih - 2));
        ctx.fillStyle = variant === 'slot' ? th.slotBg : th.panelBg;
        ctx.fillRect(ix + 2, iy + 2, Math.max(1, iw - 4), Math.max(1, ih - 4));
      } else {
        const surf = this._getPanelSurface(th, variant, iw, ih);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(surf, ix, iy);
      }
    }

    _renderPlayerHud(ctx, th, layout) {
      const { hud } = layout;
      this._drawPanelBox(ctx, th, hud.x, hud.y, hud.w, hud.h, 'panel');
      ctx.drawImage(this.icons.heart, hud.x + 10, hud.y + Math.round((hud.h - 24) / 2), 24, 24);

      const bx = hud.x + 40, bw = hud.w - 52;
      // Row 1: Title + HP value cleanly ABOVE bar (never covers Ghost Bar!)
      ctx.font = '900 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = this.deadMode ? '#9ea5b3' : th.muted;
      ctx.fillText((this.profile && this.profile.name) || '星辉骑士', bx, hud.y + 19);
      ctx.textAlign = 'right';
      ctx.fillStyle = this.deadMode ? '#8e94a3' : th.text;
      ctx.fillText(`${Math.round(this.hp)}/${this.hpMax}`, bx + bw, hud.y + 19);

      // Row 2: Unobstructed HP + Ghost Bar (isolated micro-trauma ONLY on bar!)
      const by = hud.y + 25, bh = 12;
      const barShake = (!this.deadMode && this.config.hitfeelLink)
        ? Math.max(-4, Math.min(4, this._snap(this.hpBarShake.value * 0.07))) : 0;

      ctx.save();
      ctx.translate(barShake, 0);
      ctx.fillStyle = th.outline; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = th.slotBg; ctx.fillRect(bx, by, bw, bh);
      if (!this.deadMode && this.hpHealPreview > this.hp) {
        ctx.fillStyle = th.heal; ctx.fillRect(bx, by, Math.round(bw * (this.hpHealPreview / this.hpMax)), bh);
      }
      if (!this.deadMode && this.config.ghostBar && this.hpGhost > this.hp) {
        ctx.fillStyle = th.ghost; ctx.fillRect(bx, by, Math.round(bw * (this.hpGhost / this.hpMax)), bh);
      }
      const hpW = Math.round(bw * (this.hp / this.hpMax));
      ctx.fillStyle = this.hpFlashFrames > 0 ? '#ffffff' : th.hp;
      ctx.fillRect(bx, by, hpW, bh);
      if (!this.deadMode && hpW > 2) {
        ctx.fillStyle = this.hpFlashFrames > 0 ? '#ffffff' : th.hpHi;
        ctx.fillRect(bx, by + 1, hpW, 2);
      }
      if (!this.deadMode && this.hpFlashFrames > 0) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);
      }
      ctx.restore();

      // Row 3: MP bar
      const my = by + 18;
      ctx.fillStyle = th.outline; ctx.fillRect(bx - 2, my - 2, bw + 4, 10);
      ctx.fillStyle = th.slotBg; ctx.fillRect(bx, my, bw, 6);
      const mpW = Math.round(bw * (this.mp / 100));
      ctx.fillStyle = th.mp; ctx.fillRect(bx, my, mpW, 6);
      if (!this.deadMode && mpW > 2) { ctx.fillStyle = th.mpHi; ctx.fillRect(bx, my + 1, mpW, 2); }
    }

    _renderBossHud(ctx, th, layout) {
      const { bossHud } = layout;
      this._drawPanelBox(ctx, th, bossHud.x, bossHud.y, bossHud.w, bossHud.h, 'panel');
      ctx.drawImage(this.icons.skull, bossHud.x + 10, bossHud.y + Math.round((bossHud.h - 24) / 2), 24, 24);

      const bx = bossHud.x + 40, bw = bossHud.w - 52;
      // Row 1: Title + Boss HP cleanly ABOVE bar (never covers Ghost Bar!)
      ctx.font = '900 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = this.deadMode ? '#9ea5b3' : th.muted;
      ctx.fillText('披甲巨兽', bx, bossHud.y + 19);
      ctx.textAlign = 'right';
      ctx.fillStyle = this.deadMode ? '#8e94a3' : th.text;
      ctx.fillText(`${Math.round(this.bossHp)}/${this.bossMax}`, bx + bw, bossHud.y + 19);

      // Row 2: Unobstructed Boss HP + Ghost Bar
      const by = bossHud.y + 25, bh = 12;
      const barShake = (!this.deadMode && this.config.hitfeelLink)
        ? Math.max(-4, Math.min(4, this._snap(this.bossBarShake.value * 0.07))) : 0;

      ctx.save();
      ctx.translate(barShake, 0);
      ctx.fillStyle = th.outline; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = th.slotBg; ctx.fillRect(bx, by, bw, bh);
      if (!this.deadMode && this.config.ghostBar && this.bossGhost > this.bossHp) {
        ctx.fillStyle = th.ghost; ctx.fillRect(bx, by, Math.round(bw * (this.bossGhost / this.bossMax)), bh);
      }
      const bW = Math.round(bw * (this.bossHp / this.bossMax));
      ctx.fillStyle = this.bossFlashFrames > 0 ? '#ffffff' : th.bossHp;
      ctx.fillRect(bx, by, bW, bh);
      if (!this.deadMode && bW > 2) {
        ctx.fillStyle = this.bossFlashFrames > 0 ? '#ffffff' : th.bossHpHi;
        ctx.fillRect(bx, by + 1, bW, 2);
      }
      if (!this.deadMode && this.bossFlashFrames > 0) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);
      }
      ctx.restore();

      // Row 3: Rolling Gold Counter
      ctx.drawImage(this.icons.coin, bx, by + 16, 12, 12);
      ctx.save();
      ctx.translate(bx + bw, by + 26);
      const gs = Math.min(1.18, this.goldScale.value);
      ctx.scale(gs, gs);
      ctx.font = '900 11.5px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = this.deadMode ? '#9aa0ad' : th.gold;
      ctx.fillText(`${Math.round(this.goldDisplay)} G`, 0, 0);
      ctx.restore();
    }

    _renderActionBar(ctx, th, layout) {
      const { actionBar, portrait } = layout;
      const count = this.buttons.length;
      const gap = portrait ? 4 : 6;
      const bw = Math.floor((actionBar.w - gap * (count - 1)) / count);
      const bh = portrait ? 28 : 26;
      const by = actionBar.y + Math.round((actionBar.h - bh) / 2);

      for (let i = 0; i < count; i++) {
        const b = this.buttons[i];
        const bx = actionBar.x + i * (bw + gap);
        const pressed = b.pressFrames > 0;
        const sinkY = pressed ? 2 : 0;

        ctx.save();
        ctx.translate(this._snap(bx + bw / 2), this._snap(by + bh / 2 + sinkY));
        ctx.scale(b.scale.value, b.scale.value);
        const rx = -bw / 2, ry = -bh / 2;
        ctx.fillStyle = th.outline;
        ctx.fillRect(rx - 1, ry - 1, bw + 2, bh + 2);
        ctx.fillStyle = this.deadMode ? '#4a4f5e' : (pressed ? th.slotBg : th.panelBg);
        ctx.fillRect(rx, ry, bw, bh);
        if (!this.deadMode) {
          ctx.fillStyle = pressed ? th.borderLo : th.borderHi;
          ctx.fillRect(rx, ry, bw, 2);
          ctx.fillStyle = pressed ? th.borderHi : th.borderLo;
          ctx.fillRect(rx, ry + bh - 2, bw, 2);
        }
        ctx.font = `800 ${portrait ? 10 : 11.5}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = this.deadMode ? '#a4aab8' : (pressed ? th.gold : th.text);
        ctx.fillText(portrait ? `${b.key}${b.label.slice(0, 1)}` : `${b.key} ${b.label}`, 0, 4);
        ctx.restore();
      }
    }

    _renderRibbon(ctx, th, layout) {
      const { ribbon } = layout;
      const frac = Math.max(0, Math.min(1.12, this.ribbon.width.value));
      const rw = Math.round(ribbon.w * frac);
      if (rw < 14) return;
      const rx = Math.round(ribbon.x + (ribbon.w - rw) / 2), ry = ribbon.y, rh = ribbon.h;
      const wave = this._effectiveMotion() ? Math.sin(this.realTime * 6) * 2.5 : 0;

      ctx.save();
      if (!this.deadMode) {
        ctx.fillStyle = th.ribbonBg; ctx.strokeStyle = th.ribbonEdge; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rx + 6, ry + 6); ctx.lineTo(rx - 14, ry + 6 + wave); ctx.lineTo(rx - 6, ry + rh / 2 + wave * 0.6); ctx.lineTo(rx - 14, ry + rh - 6 + wave); ctx.lineTo(rx + 6, ry + rh - 6);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(rx + rw - 6, ry + 6); ctx.lineTo(rx + rw + 14, ry + 6 - wave); ctx.lineTo(rx + rw + 6, ry + rh / 2 - wave * 0.6); ctx.lineTo(rx + rw + 14, ry + rh - 6 - wave); ctx.lineTo(rx + rw - 6, ry + rh - 6);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = this.deadMode ? '#434754' : th.ribbonBg; ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = this.deadMode ? '#707685' : th.ribbonEdge; ctx.lineWidth = 2; ctx.strokeRect(rx, ry, rw, rh);
      if (!this.deadMode && this.config.shimmerFloat && this.ribbon.sheen < 1.2) {
        ctx.save();
        ctx.beginPath(); ctx.rect(rx + 2, ry + 2, rw - 4, rh - 4); ctx.clip();
        const sx = rx - 40 + this.ribbon.sheen * (rw + 90);
        ctx.fillStyle = 'rgba(255,244,196,0.28)';
        ctx.beginPath(); ctx.moveTo(sx, ry); ctx.lineTo(sx + 26, ry); ctx.lineTo(sx + 10, ry + rh); ctx.lineTo(sx - 16, ry + rh); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      if (frac > 0.65) {
        ctx.globalAlpha = Math.min(1, (frac - 0.65) / 0.25);
        ctx.textAlign = 'center';
        ctx.font = '900 12.5px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = this.deadMode ? '#c8cdd9' : '#fff3c4';
        ctx.fillText(this.ribbon.title, rx + rw / 2, ry + 18);
        ctx.font = '700 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = this.deadMode ? '#8e95a3' : '#9fe7f5';
        ctx.fillText(this.ribbon.subtitle, rx + rw / 2, ry + 34);
      }
      ctx.restore();
    }

    _renderBagAndTooltip(ctx, th, layout) {
      const { bag, slots, tooltip } = layout;
      const p = Math.max(0.01, this.bagSpring.value);

      ctx.save();
      const cx = bag.x + bag.w / 2, cy = bag.y + bag.h / 2;
      ctx.translate(this._snap(cx), this._snap(cy + (1 - p) * 14));
      ctx.scale(0.86 + 0.14 * p, 0.86 + 0.14 * p);
      ctx.globalAlpha = Math.min(1, p * 1.4);
      ctx.translate(-cx, -cy);

      this._drawPanelBox(ctx, th, bag.x, bag.y, bag.w, bag.h, 'panel');
      ctx.font = '900 13px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = this.deadMode ? '#9ea5b3' : th.borderMid;
      ctx.fillText('战利品行囊 · 8/16', bag.x + 14, bag.y + 23);

      for (let i = 0; i < ITEMS.length; i++) {
        const sl = slots[i], sp = Math.max(0, this.slotSprings[i].value);
        if (sp <= 0.02) continue;
        const item = ITEMS[i], isSel = i === this.focusIdx;
        const floatY = (!this.deadMode && this.config.shimmerFloat && item.floaty && this._effectiveMotion())
          ? Math.sin(this.realTime * 3.1 + i * 1.2) * 1.6 : 0;

        ctx.save();
        const scx = sl.x + sl.w / 2, scy = sl.y + sl.h / 2;
        ctx.translate(this._snap(scx), this._snap(scy + (1 - sp) * 10));
        ctx.scale(0.72 + 0.28 * sp, 0.72 + 0.28 * sp);
        ctx.globalAlpha = Math.min(1, sp * 1.4);
        ctx.translate(-scx, -scy);
        this._drawPanelBox(ctx, th, sl.x, sl.y, sl.w, sl.h, 'slot');
        if (!this.deadMode) { ctx.fillStyle = item.rColor; ctx.fillRect(sl.x + 7, sl.y + sl.h - 5, sl.w - 14, 2); }
        const iconSz = sl.w <= 42 ? 28 : 32;
        const io = Math.round((sl.w - iconSz) / 2);
        ctx.drawImage(this.icons[item.id], Math.round(sl.x + io), Math.round(sl.y + io - 1 + floatY), iconSz, iconSz);
        if (!this.deadMode && this.config.shimmerFloat && item.floaty && this._effectiveMotion()) {
          const cycle = (this.realTime * 0.6 + i * 0.37) % 1.0;
          if (cycle < 0.28) {
            const prog = cycle / 0.28;
            ctx.save(); ctx.beginPath(); ctx.rect(sl.x + 5, sl.y + 5, sl.w - 10, sl.h - 10); ctx.clip();
            const sx = sl.x - 12 + prog * (sl.w + 26);
            ctx.fillStyle = 'rgba(255,250,220,0.32)';
            ctx.beginPath(); ctx.moveTo(sx, sl.y); ctx.lineTo(sx + 10, sl.y); ctx.lineTo(sx - 2, sl.y + sl.h); ctx.lineTo(sx - 12, sl.y + sl.h); ctx.closePath(); ctx.fill();
            ctx.restore();
          }
        }
        if (this.deadMode && isSel) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(sl.x + 1, sl.y + 1, sl.w - 2, sl.h - 2); }
        ctx.restore();
      }

      if (!this.deadMode && this.cursorInitialized) {
        const pad = this._effectiveMotion() ? 2 + Math.sin(this.realTime * 5.2) * 1.6 : 2;
        const fx = this._snap(this.cursorX.value - pad), fy = this._snap(this.cursorY.value - pad);
        const fw = this._snap(this.cursorW.value + pad * 2), fh = this._snap(this.cursorH.value + pad * 2);
        const leg = 10;
        const drawCorner = (x0, y0, dx, dy) => {
          ctx.fillStyle = th.outline;
          ctx.fillRect(x0 - 1, y0 - 1, dx * leg + 2, 5);
          ctx.fillRect(x0 - 1, y0 - 1, 5, dy * leg + 2);
          ctx.fillStyle = th.cursor;
          ctx.fillRect(x0, y0, dx * leg, 3);
          ctx.fillRect(x0, y0, 3, dy * leg);
        };
        drawCorner(fx, fy, 1, 1); drawCorner(fx + fw - 3, fy, -1, 1);
        drawCorner(fx, fy + fh - 3, 1, -1); drawCorner(fx + fw - 3, fy + fh - 3, -1, -1);
      }
      ctx.restore();

      // Origin-Anchored Tooltip
      const item = ITEMS[this.focusIdx], tp = Math.max(0.01, this.tooltipSpring.value);
      ctx.save();
      const tx = tooltip.x + tooltip.w / 2, ty = tooltip.y + tooltip.h / 2;
      ctx.translate(this._snap(tx), this._snap(ty + (1 - p) * 14));
      ctx.scale((0.86 + 0.14 * p) * tp, (0.86 + 0.14 * p) * tp);
      ctx.globalAlpha = Math.min(1, p * 1.4);
      ctx.translate(-tx, -ty);
      this._drawPanelBox(ctx, th, tooltip.x, tooltip.y, tooltip.w, tooltip.h, 'panel');
      ctx.drawImage(this.icons[item.id], tooltip.x + 12, tooltip.y + 14, 32, 32);
      ctx.textAlign = 'left';
      ctx.font = '900 14px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = this.deadMode ? '#a8aebd' : th.text;
      ctx.fillText(item.name, tooltip.x + 52, tooltip.y + 28);
      ctx.font = '800 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = this.deadMode ? '#8e94a3' : (th.isLight ? th.borderLo : item.rColor);
      ctx.fillText(`${item.shape} ${item.rarity}`, tooltip.x + 52, tooltip.y + 45);
      ctx.fillStyle = this.deadMode ? '#606675' : th.borderLo;
      ctx.fillRect(tooltip.x + 12, tooltip.y + 54, tooltip.w - 24, 1);
      ctx.font = '800 12px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = this.deadMode ? '#9ea4b2' : (th.isLight ? '#235e34' : '#a7f070');
      ctx.fillText(item.stat, tooltip.x + 14, tooltip.y + 74);
      ctx.font = '500 11px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = this.deadMode ? '#7e8594' : th.muted;
      const chars = Array.from(item.desc), maxPerLine = layout.portrait ? 22 : 14;
      let lineY = tooltip.y + 94;
      for (let k = 0; k < chars.length; k += maxPerLine) {
        ctx.fillText(chars.slice(k, k + maxPerLine).join(''), tooltip.x + 14, lineY);
        lineY += 16;
      }
      ctx.restore();
    }

    _renderDebugGuides(ctx, layout) {
      const { safe, hud, bossHud, bag } = layout;
      ctx.save();
      ctx.setLineDash([6, 4]); ctx.strokeStyle = '#5ce1e6'; ctx.lineWidth = 1.5;
      ctx.strokeRect(safe.x + 0.5, safe.y + 0.5, safe.w - 1, safe.h - 1);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(14,16,29,0.85)'; ctx.fillRect(safe.x + 4, safe.y + safe.h - 56, 126, 15);
      ctx.fillStyle = '#5ce1e6'; ctx.font = '700 10px "Noto Sans SC", sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`SAFE AREA (${this.config.safeMarginPct.toFixed(1)}%)`, safe.x + 8, safe.y + safe.h - 45);
      const cs = 14;
      ctx.strokeStyle = 'rgba(255,209,102,0.75)'; ctx.lineWidth = 1;
      for (const box of [hud, bossHud, ...(this.bagOpen ? [bag] : [])]) {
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

  Object.assign(global.PixelUILib, {
    THEMES, ITEMS, GEAR_CATALOG, TIERS, ENEMY_ATTACK,
    Spring, Spring1D: Spring,
    CombatArena, PixelUIScene, UISound,
    drawNineSlice, buildNineSliceSprite,
  });
})(window);
