// Keyboard and gamepad input. Keyboard bindings come from data/settings.json.
// A gamepad with the standard button layout maps to the same actions as keys.
const PAD_BUTTON_ACTIONS = {
  0: ['jump', 'confirm'],   // A
  1: ['roll', 'cancel'],    // B
  2: ['shoot'],             // X
  3: ['shield'],            // Y
  4: ['roll'],              // LB
  5: ['shield'],            // RB
  6: ['shoot'],             // LT (analog)
  7: ['shoot'],             // RT (analog)
  8: ['options'],           // Back / Select
  9: ['switch'],            // Start
  12: ['up'],               // D-pad up
  13: ['down'],             // D-pad down
  14: ['left'],             // D-pad left
  15: ['right']             // D-pad right
};
const PAD_STICK_X = { axis: 0, negative: 'left', positive: 'right', deadzone: 0.4 };
const PAD_STICK_Y = { axis: 1, negative: 'up', positive: 'down', deadzone: 0.55 };
const PAD_TRIGGER_MIN = 0.5;

export class Input {
  constructor(controls, target = window, getGamepads = null) {
    this.codeToActions = new Map();
    for (const [action, codes] of Object.entries(controls)) {
      for (const code of codes) {
        if (!this.codeToActions.has(code)) this.codeToActions.set(code, []);
        this.codeToActions.get(code).push(action);
      }
    }
    // Gamepad buttons and stick directions use the same action counts as keys,
    // so a keyboard and a gamepad can be held at the same time.
    for (const [button, actions] of Object.entries(PAD_BUTTON_ACTIONS)) {
      this.codeToActions.set(`pad:button:${button}`, actions);
    }
    for (const stick of [PAD_STICK_X, PAD_STICK_Y]) {
      this.codeToActions.set(`pad:axis:${stick.axis}:${stick.negative}`, [stick.negative]);
      this.codeToActions.set(`pad:axis:${stick.axis}:${stick.positive}`, [stick.positive]);
    }
    this.downCodes = new Set();        // physical keys currently held
    this.actionCounts = new Map();     // action -> number of held keys for it
    this.pressed = new Set();          // actions pressed this update
    this.released = new Set();         // actions released this update
    this.padDown = new Set();          // virtual pad codes currently held
    this.getGamepads = getGamepads ?? (() => (
      typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
        ? navigator.getGamepads()
        : []
    ));

    target.addEventListener('keydown', (event) => this.handleKey(event, true));
    target.addEventListener('keyup', (event) => this.handleKey(event, false));
    const win = target.defaultView ?? (typeof window !== 'undefined' ? window : null);
    win?.addEventListener('blur', () => this.clear());
  }

  handleKey(event, isDown) {
    if (!this.codeToActions.has(event.code)) return;
    event.preventDefault();
    this.setKey(event.code, isDown);
  }

  // Read the first connected gamepad and make its buttons and stick act like
  // keys. Call once per display frame before the game updates.
  pollGamepads() {
    let pads = [];
    try {
      pads = this.getGamepads() ?? [];
    } catch {
      pads = [];
    }
    let pad = null;
    for (const p of pads) {
      if (p && p.connected !== false) { pad = p; break; }
    }

    const wanted = new Set();
    if (pad) {
      const buttons = pad.buttons ?? [];
      for (const key of Object.keys(PAD_BUTTON_ACTIONS)) {
        const button = buttons[key];
        if (button && (button.pressed || button.value > PAD_TRIGGER_MIN)) {
          wanted.add(`pad:button:${key}`);
        }
      }
      const axes = pad.axes ?? [];
      for (const stick of [PAD_STICK_X, PAD_STICK_Y]) {
        const value = Number(axes[stick.axis] ?? 0);
        if (value <= -stick.deadzone) wanted.add(`pad:axis:${stick.axis}:${stick.negative}`);
        else if (value >= stick.deadzone) wanted.add(`pad:axis:${stick.axis}:${stick.positive}`);
      }
    }

    for (const code of this.padDown) {
      if (!wanted.has(code)) this.setKey(code, false);
    }
    for (const code of wanted) {
      if (!this.padDown.has(code)) this.setKey(code, true);
    }
    this.padDown = wanted;
  }

  // setKey is also used by the test bridge.
  setKey(code, isDown) {
    const actions = this.codeToActions.get(code);
    if (!actions) return;

    if (isDown) {
      if (this.downCodes.has(code)) return; // ignore auto-repeat
      this.downCodes.add(code);
      for (const action of actions) {
        const count = this.actionCounts.get(action) ?? 0;
        if (count === 0) this.pressed.add(action);
        this.actionCounts.set(action, count + 1);
      }
    } else {
      if (!this.downCodes.has(code)) return;
      this.downCodes.delete(code);
      for (const action of actions) {
        const count = (this.actionCounts.get(action) ?? 0) - 1;
        if (count <= 0) {
          this.actionCounts.delete(action);
          this.released.add(action);
        } else {
          this.actionCounts.set(action, count);
        }
      }
    }
  }

  clear() {
    this.downCodes.clear();
    this.actionCounts.clear();
    this.pressed.clear();
    this.released.clear();
    this.padDown.clear();
  }

  isDown(action) {
    return (this.actionCounts.get(action) ?? 0) > 0;
  }

  wasPressed(action) {
    return this.pressed.has(action);
  }

  wasReleased(action) {
    return this.released.has(action);
  }

  // One-shot presses last for one game update.
  endFrame() {
    this.pressed.clear();
    this.released.clear();
  }
}
