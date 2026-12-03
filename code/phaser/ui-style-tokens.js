// ui-style-tokens.js —— 八大现代游戏 UI 美术风格 Token 与 Canvas 2D / Phaser 几何皮肤渲染器
// 纯 ES Module 逻辑层，可在浏览器与 Node.js 环境直接运行验证。

export const STYLE_FAMILIES = Object.freeze({
  astral: {
    id: 'astral', name: '像素奇幻', styleFamily: 'pixel', isLight: false,
    panelBg: '#131626', slotBg: '#1c2138', borderHi: '#fff1b8', borderMid: '#f3c969', borderLo: '#8c6229',
    text: '#f5f7ff', muted: '#9db1d1', accent: '#5ce1e6', hp: '#ff6b7a', heal: '#7ef29d',
    radiusPx: 0, chamferPx: 0, borderWidth: 2, skewDeg: 0, shadowOffset: [0, 2], lipHeightPx: 0,
    spring: { omega: 26, zeta: 0.58 },
  },
  minimal: {
    id: 'minimal', name: '极简战术', styleFamily: 'minimal', isLight: false,
    panelBg: '#121822', slotBg: '#1a2332', borderHi: '#7eefff', borderMid: '#45e3ff', borderLo: '#2b3d52',
    text: '#edf3fa', muted: '#94a7be', accent: '#45e3ff', hp: '#ff5b6e', heal: '#4ade80',
    radiusPx: 0, chamferPx: 8, borderWidth: 1.5, skewDeg: 0, shadowOffset: [0, 0], lipHeightPx: 0,
    spring: { omega: 38, zeta: 0.86 },
  },
  pop: {
    id: 'pop', name: '波普斜切', styleFamily: 'pop', isLight: false,
    panelBg: '#141622', slotBg: '#1e2133', borderHi: '#ffe600', borderMid: '#ff3355', borderLo: '#090a10',
    text: '#ffffff', muted: '#cfd4e6', accent: '#ffe600', hp: '#ff3355', heal: '#45f08c',
    radiusPx: 0, chamferPx: 0, borderWidth: 2.5, skewDeg: -4, shadowOffset: [3, 3], lipHeightPx: 0,
    spring: { omega: 34, zeta: 0.54 },
  },
  juicy: {
    id: 'juicy', name: '糖果圆角', styleFamily: 'juicy', isLight: false,
    panelBg: '#1f2e54', slotBg: '#2b4073', borderHi: '#93e5ff', borderMid: '#38bdf8', borderLo: '#111c36',
    text: '#ffffff', muted: '#c2daf7', accent: '#fbbf24', hp: '#fb7185', heal: '#4ade80',
    radiusPx: 10, chamferPx: 0, borderWidth: 2, skewDeg: 0, shadowOffset: [0, 4], lipHeightPx: 4,
    spring: { omega: 24, zeta: 0.50 },
  },
  scifi: {
    id: 'scifi', name: '科幻全息', styleFamily: 'scifi', isLight: false,
    panelBg: '#0b1622', slotBg: '#112233', borderHi: '#9ef7ff', borderMid: '#3cf2ff', borderLo: '#17485c',
    text: '#e6fbff', muted: '#85b8c9', accent: '#ffaa2b', hp: '#ff5277', heal: '#5ef2a8',
    radiusPx: 0, chamferPx: 6, borderWidth: 1.5, skewDeg: 0, shadowOffset: [0, 0], lipHeightPx: 0,
    spring: { omega: 32, zeta: 0.74 },
  },
  cozy: {
    id: 'cozy', name: '手绘暖纸', styleFamily: 'cozy', isLight: true,
    panelBg: '#f6efe0', slotBg: '#e9dcc2', borderHi: '#b07d4f', borderMid: '#7c5338', borderLo: '#3a2618',
    text: '#2d1e14', muted: '#5e4534', accent: '#2f7d4a', hp: '#b84434', heal: '#226f3c',
    radiusPx: 6, chamferPx: 0, borderWidth: 2, skewDeg: 0, shadowOffset: [0, 2], lipHeightPx: 0,
    spring: { omega: 22, zeta: 0.64 },
  },
  gothic: {
    id: 'gothic', name: '暗黑哥特', styleFamily: 'gothic', isLight: false,
    panelBg: '#151214', slotBg: '#211c1f', borderHi: '#e6c587', borderMid: '#a87d43', borderLo: '#4a351c',
    text: '#efe3cf', muted: '#a89a8c', accent: '#c89b54', hp: '#c93842', heal: '#5ea86b',
    radiusPx: 0, chamferPx: 5, borderWidth: 2, skewDeg: 0, shadowOffset: [0, 3], lipHeightPx: 0,
    spring: { omega: 30, zeta: 0.78 },
  },
  glass: {
    id: 'glass', name: '二次元玻璃', styleFamily: 'glass', isLight: false,
    panelBg: 'rgba(18,22,34,0.88)', slotBg: 'rgba(30,37,56,0.86)', borderHi: '#f4e0b2', borderMid: '#d6b676', borderLo: '#4a5572',
    text: '#f7f8fc', muted: '#aab7cf', accent: '#72d8ff', hp: '#ff6b81', heal: '#6ee7b7',
    radiusPx: 8, chamferPx: 0, borderWidth: 1, skewDeg: 0, shadowOffset: [0, 4], lipHeightPx: 0,
    spring: { omega: 28, zeta: 0.66 },
  },
});

export function getStyleTokens(id = 'astral') {
  return STYLE_FAMILIES[id] ?? STYLE_FAMILIES.astral;
}

/** 根据风格家族输出严格不越出 [x, y, w, h] 的面板顶点几何，供 Canvas/Phaser Graphics 直接绘制。 */
export function buildPanelGeometry(styleId, x, y, w, h) {
  const tok = getStyleTokens(styleId);
  const c = Math.min(tok.chamferPx, Math.floor(Math.min(w, h) * 0.25));
  if (tok.styleFamily === 'pop') {
    const sx = Math.min(8, Math.round(h * Math.tan(Math.abs(tok.skewDeg) * Math.PI / 180)));
    const ox = tok.shadowOffset[0];
    const oy = tok.shadowOffset[1];
    return {
      kind: 'polygon',
      points: [
        [x + sx, y],
        [x + w - ox, y],
        [x + w - ox - sx, y + h - oy],
        [x, y + h - oy],
      ],
      shadowPoints: [
        [x + sx + ox, y + oy],
        [x + w, y + oy],
        [x + w - sx, y + h],
        [x + ox, y + h],
      ],
    };
  }
  if (c > 0) {
    return {
      kind: 'polygon',
      points: [
        [x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c],
        [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c],
      ],
    };
  }
  return { kind: 'roundRect', x, y, w, h, radius: tok.radiusPx, lipHeightPx: tok.lipHeightPx };
}
