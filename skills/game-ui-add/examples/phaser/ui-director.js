// ui-director.js —— Phaser 3 / Canvas 游戏 UI 单一入口（事件驱动 + 焦点栈 + 滚字池 + WCAG 闪光预算）
import { SpringValue, GhostBarModel, cascadeDelaySec } from './spring-ui.js';

export class UIDirector {
  constructor(opts = {}) {
    this.reduceMotion = Boolean(opts.reduceMotion);
    this.reduceFlash = Boolean(opts.reduceFlash);
    this.maxNumbers = opts.maxNumbers ?? 12;
    this.realTime = 0;
    this.flashLog = [];
    this.screenStack = [];
    this.hpBar = new GhostBarModel(opts.maxHp ?? 100, opts.ghostHoldMs ?? 180);
    this.goldTarget = opts.gold ?? 0;
    this.goldDisplay = this.goldTarget;
    this.goldScale = new SpringValue(1, 34, 0.56);
    this.cursor = {
      x: new SpringValue(0, 34, 0.72),
      y: new SpringValue(0, 34, 0.72),
      w: new SpringValue(48, 34, 0.72),
      h: new SpringValue(48, 34, 0.72),
    };
    this.damagePool = Array.from({ length: this.maxNumbers }, () => ({
      active: false, text: '', x: 0, y: 0, vy: 0, life: 0, maxLife: 0.75, scale: new SpringValue(1, 30, 0.52), isCrit: false,
    }));
  }

  allowFlash() {
    if (this.reduceFlash) return false;
    this.flashLog = this.flashLog.filter((t) => this.realTime - t < 1.0);
    if (this.flashLog.length >= 3) return false; // WCAG 2.3.1: <= 3 flashes / sec
    this.flashLog.push(this.realTime);
    return true;
  }

  onHitImpact({ nextHp, damage, isCrit = false, x = 0, y = 0 }) {
    this.hpBar.setValue(nextHp, {
      isCrit,
      reduceMotion: this.reduceMotion,
      allowFlash: this.allowFlash(),
    });
    if (damage > 0) this.spawnDamageNumber(`-${damage}`, x, y, isCrit);
  }

  onGoldChanged(nextGold) {
    if (nextGold !== this.goldTarget && !this.reduceMotion) {
      this.goldScale.impulse(4.5);
    }
    this.goldTarget = nextGold;
  }

  spawnDamageNumber(text, x, y, isCrit = false) {
    let slot = this.damagePool.find((d) => !d.active);
    if (!slot) slot = this.damagePool.reduce((a, b) => (a.life < b.life ? a : b));
    slot.active = true;
    slot.text = text;
    slot.x = x;
    slot.y = y;
    slot.vy = isCrit ? -68 : -48;
    slot.life = isCrit ? 0.9 : 0.72;
    slot.maxLife = slot.life;
    slot.isCrit = isCrit;
    slot.scale.setImmediate(isCrit ? 1.45 : 1.18);
    slot.scale.target = 1.0;
  }

  pushScreen(id, focusRect) {
    this.screenStack.push({ id, focusRect });
    if (focusRect) this.focusRect(focusRect, true);
  }

  popScreen() {
    this.screenStack.pop();
    const top = this.screenStack[this.screenStack.length - 1];
    if (top && top.focusRect) this.focusRect(top.focusRect, false);
  }

  focusRect(rect, immediate = false) {
    const keys = ['x', 'y', 'w', 'h'];
    for (const k of keys) {
      if (immediate || this.reduceMotion) this.cursor[k].setImmediate(rect[k]);
      else this.cursor[k].target = rect[k];
    }
  }

  getCascadeDelay(index) {
    return cascadeDelaySec(index, 22, 180, this.reduceMotion);
  }

  step(realDt) {
    const dt = Math.min(Math.max(realDt, 0), 0.05);
    this.realTime += dt;
    this.hpBar.step(dt, this.reduceMotion);
    if (this.reduceMotion) {
      this.goldDisplay = this.goldTarget;
    } else {
      this.goldDisplay += (this.goldTarget - this.goldDisplay) * (1 - Math.exp(-12 * dt));
      if (Math.abs(this.goldTarget - this.goldDisplay) < 0.5) this.goldDisplay = this.goldTarget;
    }
    this.goldScale.step(dt, this.reduceMotion);
    for (const k of ['x', 'y', 'w', 'h']) this.cursor[k].step(dt, this.reduceMotion);
    for (const d of this.damagePool) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 1e-3) { d.active = false; continue; }
      d.y += d.vy * dt;
      d.vy *= Math.exp(-3.2 * dt);
      d.scale.step(dt, this.reduceMotion);
    }
  }
}
