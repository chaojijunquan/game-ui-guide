// ui-screen-router.js —— 5 层界面路由栈 + 焦点记忆 + 键鼠/手柄/触屏字形自动切换（Phaser 3 / Canvas 通用）
// 本模块为纯 ES Module 逻辑层，可在浏览器与 Node.js 环境直接运行验证。

export const UILayer = Object.freeze({
  HUD: 0,         // L0: 探索/战斗常驻 HUD
  FULLSCREEN: 1,  // L1: 标题、创角、背包、结算等全屏界面
  OVERLAY: 2,     // L2: 设置、商店、对话、浮窗检查器
  MODAL: 3,       // L3: 脏数据守卫、删除确认、键位监听（强锁底）
  SYSTEM: 4,      // L4: Toast 丝带、Loading（不抢焦点）
});

export const InputDevice = Object.freeze({
  KBM: 'kbm',
  GAMEPAD: 'gamepad',
  TOUCH: 'touch',
});

const GLYPH_MAP = {
  confirm:  { kbm: 'Enter', gamepad: 'A',   touch: '点击' },
  cancel:   { kbm: 'Esc',   gamepad: 'B',   touch: '返回' },
  interact: { kbm: 'E',     gamepad: 'A',   touch: '交互' },
  equip:    { kbm: 'Enter', gamepad: 'A',   touch: '穿戴' },
  sort:     { kbm: 'R',     gamepad: 'Y',   touch: '整理' },
  tabPrev:  { kbm: 'Q',     gamepad: 'LB',  touch: '上页' },
  tabNext:  { kbm: 'Tab',   gamepad: 'RB',  touch: '下页' },
  skip:     { kbm: 'Space', gamepad: 'A',   touch: '跳过' },
};

export class UIScreenRouter {
  constructor(opts = {}) {
    this.stack = [];
    this.device = opts.initialDevice ?? InputDevice.KBM;
    this.listeners = new Set();
    this.mouseDeadzonePx = opts.mouseDeadzonePx ?? 12;
    this.stickDeadzone = opts.stickDeadzone ?? 0.25;
    this._lastMouse = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit(event, payload) {
    for (const fn of this.listeners) fn(event, payload);
  }

  get top() {
    return this.stack.length > 0 ? this.stack[this.stack.length - 1] : null;
  }

  /**
   * 压入新界面：保存当前层焦点、锁定下层交互、激活新层并聚焦 initialFocusId。
   * L4 SYSTEM 层不抢占下层焦点。
   */
  push(screenId, { layer = UILayer.OVERLAY, initialFocusId = null, fallbackFocusId = null, onStateChange = null } = {}) {
    if (layer === UILayer.SYSTEM) {
      this._emit('systemToast', { screenId });
      return { screenId, layer, stealsFocus: false };
    }
    const prev = this.top;
    if (prev) {
      prev.interactive = false;
      if (prev.onStateChange) prev.onStateChange({ interactive: false, focusId: prev.focusId });
    }
    const entry = {
      screenId,
      layer,
      focusId: initialFocusId ?? fallbackFocusId,
      fallbackFocusId: fallbackFocusId ?? initialFocusId,
      interactive: true,
      onStateChange,
    };
    this.stack.push(entry);
    if (entry.onStateChange) entry.onStateChange({ interactive: true, focusId: entry.focusId });
    this._emit('push', { entry, depth: this.stack.length });
    return entry;
  }

  /** 更新当前栈顶界面的焦点记忆（手柄移动或鼠标选中时调用）。 */
  setFocus(focusId) {
    const cur = this.top;
    if (!cur || !cur.interactive) return false;
    cur.focusId = focusId;
    this._emit('focusChanged', { screenId: cur.screenId, focusId });
    return true;
  }

  /** 弹出栈顶界面并恢复下层记忆焦点（若控件失效自动回落 fallbackFocusId）。 */
  pop({ isFocusValid = () => true } = {}) {
    if (this.stack.length === 0) return null;
    const popped = this.stack.pop();
    popped.interactive = false;
    if (popped.onStateChange) popped.onStateChange({ interactive: false, focusId: null, closed: true });

    const under = this.top;
    if (under) {
      under.interactive = true;
      if (!under.focusId || !isFocusValid(under.focusId)) {
        under.focusId = under.fallbackFocusId;
      }
      if (under.onStateChange) under.onStateChange({ interactive: true, focusId: under.focusId });
    }
    this._emit('pop', { popped, restored: under, depth: this.stack.length });
    return popped;
  }

  /** 按 ESC / B 时安全出栈；若在 L0 HUD 且无覆盖层则拒绝误退。 */
  handleCancel(opts = {}) {
    const cur = this.top;
    if (!cur || cur.layer === UILayer.HUD) return false;
    return Boolean(this.pop(opts));
  }

  /** 输入设备无感切换：带鼠标位移防抖与摇杆死区过滤。 */
  notifyInput(type, data = {}) {
    let next = this.device;
    if (type === 'key' || type === 'mouseButton') {
      next = InputDevice.KBM;
    } else if (type === 'mouseMove') {
      const { x = 0, y = 0 } = data;
      if (this._lastMouse) {
        const dist = Math.hypot(x - this._lastMouse.x, y - this._lastMouse.y);
        if (dist >= this.mouseDeadzonePx) next = InputDevice.KBM;
      }
      this._lastMouse = { x, y };
    } else if (type === 'gamepadButton') {
      next = InputDevice.GAMEPAD;
    } else if (type === 'gamepadAxis') {
      if (Math.abs(data.value ?? 0) >= this.stickDeadzone) next = InputDevice.GAMEPAD;
    } else if (type === 'touch') {
      next = InputDevice.TOUCH;
    }

    if (next !== this.device) {
      this.device = next;
      // 切到手柄且当前顶层无焦点时，立即唤醒默认焦点
      const cur = this.top;
      if (next === InputDevice.GAMEPAD && cur && !cur.focusId && cur.fallbackFocusId) {
        cur.focusId = cur.fallbackFocusId;
      }
      this._emit('deviceChanged', { device: this.device });
    }
    return this.device;
  }

  glyph(action) {
    const row = GLYPH_MAP[action];
    if (!row) return action;
    return row[this.device] ?? row.kbm;
  }
}
