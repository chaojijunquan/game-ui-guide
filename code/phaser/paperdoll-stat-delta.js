// paperdoll-stat-delta.js —— 8 装备槽 + Z 序分层纸娃娃 + 红绿属性差值与套装计算器（Phaser 3 / Canvas 通用）
// 本模块为纯 ES Module 逻辑层，可在浏览器与 Node.js 环境直接运行验证。

export const EQUIP_SLOTS = Object.freeze([
  'helm', 'armor', 'cape', 'mainhand', 'offhand', 'gloves', 'ring', 'boots',
]);

// 从底到顶的严格绘制顺序（Z-order），确保披风后摆在素体后、武器与头盔在最前
export const PAPERDOLL_Z_ORDER = Object.freeze([
  'shadow',
  'cape_back',
  'body',
  'boots',
  'armor',
  'gloves',
  'offhand',
  'helm',
  'mainhand',
  'set_vfx',
]);

// lowerIsBetter=true 表示数值越低越好（如负重 wt），增高时标珊瑚红 ▼
export const STAT_META = Object.freeze({
  atk:  { label: '攻击', unit: '',  lowerIsBetter: false },
  def:  { label: '防御', unit: '',  lowerIsBetter: false },
  crit: { label: '暴击', unit: '%', lowerIsBetter: false },
  spd:  { label: '迅捷', unit: '',  lowerIsBetter: false },
  wt:   { label: '负重', unit: '',  lowerIsBetter: true },
});

export class PaperdollEquipmentModel {
  constructor(baseStats = { atk: 12, def: 8, crit: 5, spd: 10, wt: 0 }, equipped = {}) {
    this.baseStats = { ...baseStats };
    this.equipped = {};
    for (const slot of EQUIP_SLOTS) {
      this.equipped[slot] = equipped[slot] ?? null;
    }
  }

  computeTotals(overrideMap = null) {
    const eq = overrideMap ?? this.equipped;
    const totals = { ...this.baseStats };
    const setCounts = {};
    for (const slot of EQUIP_SLOTS) {
      const item = eq[slot];
      if (!item) continue;
      for (const key of Object.keys(STAT_META)) {
        totals[key] = (totals[key] ?? 0) + (item[key] ?? 0);
      }
      if (item.setName) {
        setCounts[item.setName] = (setCounts[item.setName] ?? 0) + 1;
      }
    }
    return { totals, setCounts };
  }

  /**
   * 计算候选装备替换对应槽位后的实时属性差值（供右侧红绿差值卡渲染）。
   * trend: 'up'（翠绿 ▲） | 'down'（珊瑚红 ▼） | 'flat'（中性灰 —）
   */
  computeStatDelta(candidateItem) {
    if (!candidateItem || !EQUIP_SLOTS.includes(candidateItem.slot)) {
      return { slot: null, currentItem: null, rows: [], setChanges: [] };
    }
    const before = this.computeTotals(this.equipped);
    const simulated = { ...this.equipped, [candidateItem.slot]: candidateItem };
    const after = this.computeTotals(simulated);

    const rows = Object.entries(STAT_META).map(([key, meta]) => {
      const curVal = before.totals[key] ?? 0;
      const nextVal = after.totals[key] ?? 0;
      const diff = nextVal - curVal;
      let trend = 'flat';
      if (diff !== 0) {
        const improved = meta.lowerIsBetter ? diff < 0 : diff > 0;
        trend = improved ? 'up' : 'down';
      }
      return {
        key,
        label: meta.label,
        unit: meta.unit,
        current: curVal,
        next: nextVal,
        diff,
        trend,
        symbol: trend === 'up' ? '▲' : (trend === 'down' ? '▼' : '—'),
        colorHex: trend === 'up' ? '#7ef29d' : (trend === 'down' ? '#ff6b7a' : '#9db1d1'),
      };
    });

    const allSets = new Set([...Object.keys(before.setCounts), ...Object.keys(after.setCounts)]);
    const setChanges = [...allSets].map((name) => ({
      setName: name,
      before: before.setCounts[name] ?? 0,
      after: after.setCounts[name] ?? 0,
    }));

    return {
      slot: candidateItem.slot,
      currentItem: this.equipped[candidateItem.slot],
      rows,
      setChanges,
    };
  }

  /** 执行换装并返回被替换下来的旧装备（null 表示该槽原为空）。 */
  equip(item) {
    if (!item || !EQUIP_SLOTS.includes(item.slot)) return { swappedOut: null, changed: false };
    const prev = this.equipped[item.slot];
    this.equipped[item.slot] = item;
    return { swappedOut: prev, changed: true };
  }

  /** 输出按 PAPERDOLL_Z_ORDER 排好序的分层渲染指令，供像素画布/Sprite 按层叠绘。 */
  buildRenderLayers(overrideProfile = null) {
    const eq = overrideProfile ?? this.equipped;
    const { setCounts } = this.computeTotals(eq);
    const hasSetGlow = Object.values(setCounts).some((n) => n >= 2);

    return PAPERDOLL_Z_ORDER.map((layerId, zIndex) => {
      if (layerId === 'shadow') return { zIndex, layerId, visible: true, tintHex: '#0b0d18', spriteKey: 'hero_shadow' };
      if (layerId === 'body') return { zIndex, layerId, visible: true, tintHex: '#f4d3b2', spriteKey: 'hero_body' };
      if (layerId === 'set_vfx') return { zIndex, layerId, visible: hasSetGlow, tintHex: '#f3c969', spriteKey: 'set_aura' };
      const slotKey = layerId === 'cape_back' ? 'cape' : layerId;
      const item = eq[slotKey];
      return {
        zIndex,
        layerId,
        visible: Boolean(item),
        tintHex: item?.tintHex ?? null,
        spriteKey: item?.spriteKey ?? (item ? `${slotKey}_${item.icon ?? 'default'}` : null),
        itemId: item?.id ?? null,
      };
    });
  }
}
