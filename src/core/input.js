// Keyboard input. Bindings come from data/settings.json.
export class Input {
  constructor(controls, target = window) {
    this.codeToActions = new Map();
    for (const [action, codes] of Object.entries(controls)) {
      for (const code of codes) {
        if (!this.codeToActions.has(code)) this.codeToActions.set(code, []);
        this.codeToActions.get(code).push(action);
      }
    }
    this.downCodes = new Set();        // physical keys currently held
    this.actionCounts = new Map();     // action -> number of held keys for it
    this.pressed = new Set();          // actions pressed this update
    this.released = new Set();         // actions released this update

    target.addEventListener('keydown', (event) => this.handleKey(event, true));
    target.addEventListener('keyup', (event) => this.handleKey(event, false));
    window.addEventListener('blur', () => this.clear());
  }

  handleKey(event, isDown) {
    if (!this.codeToActions.has(event.code)) return;
    event.preventDefault();
    this.setKey(event.code, isDown);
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
