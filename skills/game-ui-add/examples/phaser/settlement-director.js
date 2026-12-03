// settlement-director.js —— 4 拍确定性分拍结算 + 二段跳过铁律（一按快进至终态，二按退出）
// 全程使用 unscaledDt 步进；纯 ES Module 逻辑层，可在浏览器与 Node.js 环境直接运行验证。

export const SETTLEMENT_BEATS = Object.freeze({
  BANNER_END: 0.30,   // Beat 1: 0.00-0.30s 顶部印章弹簧砸落
  STATS_END:  0.90,   // Beat 2: 0.30-0.90s 战绩滚字加速展开
  RANK_END:   1.40,   // Beat 3: 0.90-1.40s S 级大印落位 + 经验条升级爆闪
  LOOT_END:   2.20,   // Beat 4: 1.40-2.20s 战利品卡片 90ms 错峰翻牌
});

export class SettlementDirector {
  constructor(payload = {}) {
    this.reduceMotion = Boolean(payload.reduceMotion);
    this.lootCount = payload.lootCount ?? 3;
    this.cardStaggerSec = payload.cardStaggerSec ?? 0.09;
    this.totalDuration = Math.max(SETTLEMENT_BEATS.LOOT_END, SETTLEMENT_BEATS.RANK_END + this.lootCount * this.cardStaggerSec + 0.35);
    this.reset(payload);
  }

  reset(payload = {}) {
    if (payload.lootCount !== undefined) this.lootCount = payload.lootCount;
    if (payload.reduceMotion !== undefined) this.reduceMotion = Boolean(payload.reduceMotion);
    this.elapsed = this.reduceMotion ? this.totalDuration : 0;
    this.settled = this.reduceMotion;
    this.skipped = false;
    this.exited = false;
    this.statsTargets = {
      clearSec: payload.clearSec ?? 102,
      maxCombo: payload.maxCombo ?? 14,
      totalDamage: payload.totalDamage ?? 1280,
      goldEarned: payload.goldEarned ?? 640,
    };
    this.xpStartRatio = payload.xpStartRatio ?? 0.72;
    this.xpGainRatio = payload.xpGainRatio ?? 0.56; // > 1.0 触发升级溢出
    this.rank = payload.rank ?? 'S';
  }

  step(realDt) {
    if (this.settled || this.exited) return this.getSnapshot();
    const dt = Math.min(Math.max(realDt, 0), 0.05);
    this.elapsed = Math.min(this.totalDuration, this.elapsed + dt);
    if (this.elapsed >= this.totalDuration - 1e-4) {
      this.elapsed = this.totalDuration;
      this.settled = true;
    }
    return this.getSnapshot();
  }

  /**
   * 二段跳过铁律（One-Press Skip-to-Final / Second-Press Exit）：
   * - 播映中按一次：立刻快进定格所有数值/评级/翻牌至终态，绝不直接关闭界面！
   * - 终态再按一次：返回 'exit' 允许退出结算屏。
   */
  handleConfirmOrSkip() {
    if (!this.settled) {
      this.elapsed = this.totalDuration;
      this.settled = true;
      this.skipped = true;
      return { action: 'snapped_to_final', snapshot: this.getSnapshot() };
    }
    this.exited = true;
    return { action: 'exit', snapshot: this.getSnapshot() };
  }

  getSnapshot() {
    const t = this.elapsed;
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const easeOutCubic = (v) => 1 - Math.pow(1 - clamp01(v), 3);

    const bannerProgress = easeOutCubic(t / SETTLEMENT_BEATS.BANNER_END);
    const statsProgress = easeOutCubic((t - SETTLEMENT_BEATS.BANNER_END) / (SETTLEMENT_BEATS.STATS_END - SETTLEMENT_BEATS.BANNER_END));
    const rankProgress = easeOutCubic((t - SETTLEMENT_BEATS.STATS_END) / (SETTLEMENT_BEATS.RANK_END - SETTLEMENT_BEATS.STATS_END));

    const xpTotal = this.xpStartRatio + this.xpGainRatio * rankProgress;
    const leveledUp = xpTotal >= 1.0;
    const xpBarRatio = leveledUp ? (xpTotal % 1.0) : xpTotal;

    const lootCards = Array.from({ length: this.lootCount }, (_, idx) => {
      const startAt = SETTLEMENT_BEATS.RANK_END + idx * this.cardStaggerSec;
      const flip = easeOutCubic((t - startAt) / 0.28);
      return { index: idx, revealed: flip > 0.01, flipProgress: flip };
    });

    const activeBeat =
      t < SETTLEMENT_BEATS.BANNER_END ? 1 :
      t < SETTLEMENT_BEATS.STATS_END ? 2 :
      t < SETTLEMENT_BEATS.RANK_END ? 3 : 4;

    return {
      elapsed: t,
      activeBeat,
      settled: this.settled,
      skipped: this.skipped,
      exited: this.exited,
      bannerProgress,
      stats: {
        clearSec: Math.round(this.statsTargets.clearSec * statsProgress),
        maxCombo: Math.round(this.statsTargets.maxCombo * statsProgress),
        totalDamage: Math.round(this.statsTargets.totalDamage * statsProgress),
        goldEarned: Math.round(this.statsTargets.goldEarned * statsProgress),
      },
      rank: { label: this.rank, progress: rankProgress, visible: rankProgress > 0.01 },
      xp: { ratio: xpBarRatio, leveledUp },
      lootCards,
      promptHint: this.settled ? '再按一次继续' : '按一次快进至终态',
    };
  }
}
