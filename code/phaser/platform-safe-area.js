// platform-safe-area.js —— Steam PC / Steam Deck 16:10 / iOS 非对称灵动岛与底条 / Poki 网页安全区计算器
// 纯 ES Module 逻辑层，可在浏览器与 Node.js 环境直接运行验证。

export const PlatformId = Object.freeze({
  STEAM: 'steam',
  STEAM_DECK: 'steam-deck',
  IOS_PORTRAIT: 'ios-portrait',
  IOS_LANDSCAPE: 'ios-landscape',
  POKI_WEB: 'poki-web',
});

export const PLATFORM_DEFAULTS = Object.freeze({
  [PlatformId.STEAM]:         { minMarginRatio: 0.04, topRatio: 0.04, bottomRatio: 0.04, leftRatio: 0.04, rightRatio: 0.04, minTouchPx: 32, minTextPx: 16, maxHudOccPct: 12 },
  [PlatformId.STEAM_DECK]:    { minMarginRatio: 0.04, topRatio: 0.04, bottomRatio: 0.04, leftRatio: 0.04, rightRatio: 0.04, minTouchPx: 36, minTextPx: 18, maxHudOccPct: 12 },
  [PlatformId.IOS_PORTRAIT]:  { minMarginRatio: 0.04, topRatio: 0.045, bottomRatio: 0.031, leftRatio: 0.04, rightRatio: 0.04, minTouchPx: 44, minTextPx: 15, maxHudOccPct: 14 },
  [PlatformId.IOS_LANDSCAPE]: { minMarginRatio: 0.04, topRatio: 0.04, bottomRatio: 0.031, leftRatio: 0.045, rightRatio: 0.045, minTouchPx: 44, minTextPx: 15, maxHudOccPct: 14 },
  [PlatformId.POKI_WEB]:      { minMarginRatio: 0.04, topRatio: 0.04, bottomRatio: 0.04, leftRatio: 0.04, rightRatio: 0.04, minTouchPx: 40, minTextPx: 16, maxHudOccPct: 10 },
});

/**
 * 计算非对称平台安全区。
 * 重要不变量：底边一律通过 `safe.y + safe.h` 推导，绝不可使用对称公式 `height - safe.y`！
 */
export function computePlatformSafeRect(width, height, { platform = PlatformId.STEAM, marginPct = 4, hardwareInsets = null } = {}) {
  const cfg = PLATFORM_DEFAULTS[platform] ?? PLATFORM_DEFAULTS[PlatformId.STEAM];
  const baseRatio = Math.max(0, Number(marginPct) / 100);

  const left = Math.max(
    Math.round(width * Math.max(baseRatio, cfg.leftRatio === 0.04 ? baseRatio : cfg.leftRatio)),
    hardwareInsets?.left ?? 0
  );
  const right = Math.max(
    Math.round(width * Math.max(baseRatio, cfg.rightRatio === 0.04 ? baseRatio : cfg.rightRatio)),
    hardwareInsets?.right ?? 0
  );
  const top = Math.max(
    Math.round(height * Math.max(baseRatio, cfg.topRatio)),
    hardwareInsets?.top ?? 0
  );
  const bottom = Math.max(
    Math.round(height * Math.max(baseRatio, cfg.bottomRatio)),
    hardwareInsets?.bottom ?? 0
  );

  return {
    platform,
    x: left,
    y: top,
    w: Math.max(1, width - left - right),
    h: Math.max(1, height - top - bottom),
    left,
    right,
    top,
    bottom,
    bottomEdge: Math.max(top + 1, height - bottom),
    minTouchPx: cfg.minTouchPx,
    minTextPx: cfg.minTextPx,
    maxHudOccPct: cfg.maxHudOccPct,
  };
}

/** 校验控件是否完全落在非对称安全区内并满足平台热区/字号下限。 */
export function validateWidgetAgainstPlatform(rect, safe, { interactive = false, criticalText = false } = {}) {
  const [rx, ry, rw, rh] = rect;
  const inBounds =
    rx >= safe.x &&
    ry >= safe.y &&
    (rx + rw) <= (safe.x + safe.w) &&
    (ry + rh) <= (safe.y + safe.h);

  const warnings = [];
  if (!inBounds) warnings.push('safe_area_violation');
  if (interactive && Math.min(rw, rh) < safe.minTouchPx) warnings.push('touch_target_small');
  if (criticalText && rh < safe.minTextPx) warnings.push('text_height_small');
  return { ok: warnings.length === 0, inBounds, warnings };
}
