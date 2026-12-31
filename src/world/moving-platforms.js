// Moving platforms. Each one stores the movement it made this update so the
// player can be carried before normal movement runs.
export class MovingPlatforms {
  constructor(definitions = []) {
    this.list = definitions.map((def) => ({
      ...def,
      baseX: def.x,
      baseY: def.y,
      dx: 0,
      dy: 0
    }));
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
    for (const p of this.list) {
      const oldX = p.x;
      const oldY = p.y;
      const range = p.range ?? 0;
      let offset = 0;
      if (range > 0 && p.speed > 0) {
        const angular = (p.speed / range) * this.time + (p.phase ?? 0) * Math.PI * 2;
        offset = Math.sin(angular) * range;
      }
      p.x = p.baseX + (p.axis === 'x' ? offset : 0);
      p.y = p.baseY + (p.axis === 'y' ? offset : 0);
      p.dx = p.x - oldX;
      p.dy = p.y - oldY;
    }
  }

  // Freeze the clock and put every platform back at its start.
  reset() {
    this.time = 0;
    for (const p of this.list) {
      p.x = p.baseX;
      p.y = p.baseY;
      p.dx = 0;
      p.dy = 0;
    }
  }
}
