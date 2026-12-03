// spring-ui.js —— 真实时间二阶阻尼弹簧与错峰级联工具（Phaser 3 / HTML5 Canvas 通用）
export class SpringValue {
  constructor(initial = 0, omega = 26, zeta = 0.58) {
    this.value = initial;
    this.target = initial;
    this.velocity = 0;
    this.omega = omega;
    this.zeta = zeta;
    this.eps = 1e-3;
  }

  setImmediate(v) {
    this.value = v;
    this.target = v;
    this.velocity = 0;
  }

  impulse(dv) {
    this.velocity += dv;
  }

  step(realDt, reduceMotion = false) {
    if (reduceMotion) {
      this.setImmediate(this.target);
      return this.value;
    }
    const dt = Math.min(Math.max(realDt, 0), 0.05);
    if (Math.abs(this.target - this.value) <= this.eps && Math.abs(this.velocity) <= this.eps) {
      this.value = this.target;
      this.velocity = 0;
      return this.value;
    }
    const accel = (this.omega * this.omega) * (this.target - this.value) - 2 * this.zeta * this.omega * this.velocity;
    this.velocity += accel * dt;
    this.value += this.velocity * dt;
    if (Math.abs(this.target - this.value) <= this.eps && Math.abs(this.velocity) <= this.eps) {
      this.value = this.target;
      this.velocity = 0;
    }
    return this.value;
  }

  get settled() {
    return this.value === this.target && this.velocity === 0;
  }
}

export class GhostBarModel {
  constructor(max = 100, holdMs = 180) {
    this.max = max;
    this.current = max;
    this.ghost = max;
    this.holdMs = holdMs;
    this.holdRemain = 0;
    this.flashFrames = 0;
    this.shake = new SpringValue(0, 48, 0.45);
  }

  setValue(next, { isCrit = false, reduceMotion = false, allowFlash = true } = {}) {
    const clamped = Math.max(0, Math.min(this.max, next));
    if (clamped < this.current) {
      this.current = clamped;
      this.holdRemain = reduceMotion ? 0 : this.holdMs / 1000;
      if (allowFlash) this.flashFrames = isCrit ? 3 : 2;
      if (!reduceMotion) this.shake.impulse(isCrit ? 240 : 140);
    } else if (clamped > this.current) {
      this.current = clamped;
      this.ghost = clamped;
      this.holdRemain = 0;
    }
  }

  step(realDt, reduceMotion = false) {
    if (this.flashFrames > 0) this.flashFrames -= 1;
    if (this.holdRemain > 1e-3) {
      this.holdRemain = Math.max(0, this.holdRemain - realDt);
    } else if (this.ghost > this.current) {
      if (reduceMotion) {
        this.ghost = this.current;
      } else {
        this.ghost += (this.current - this.ghost) * (1 - Math.exp(-8.5 * realDt));
        if (Math.abs(this.ghost - this.current) <= 0.15) this.ghost = this.current;
      }
    }
    this.shake.step(realDt, reduceMotion);
  }
}

export function cascadeDelaySec(index, stepMs = 22, capMs = 180, reduceMotion = false) {
  if (reduceMotion) return 0;
  return Math.min(index * stepMs, capMs) / 1000;
}
