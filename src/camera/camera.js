// Section camera. It never follows the player freely.
//
// A stage is a grid of screens: 240 px wide (half of the 480 px view) and
// 272 px tall (one full view). The camera centers one screen column and shows
// one screen row. Focus changes only when the player's center reaches the
// midpoint of the next or previous section column, or leaves the current
// screen row (top or bottom edge) while another screen row exists above or
// below. That hysteresis stops jitter at a trigger line, and the player stays
// visible while it waits.
//
// Row 0 is the ground screen (world y 0..272). Row 1 is the screen above it
// (world y -272..0), and so on: the camera y for row r is -r * viewHeight.
export class SectionCamera {
  constructor(level, screen) {
    this.viewWidth = screen.width;
    this.viewHeight = screen.height;
    this.fullMaxX = Math.max(0, level.pixelWidth - screen.width);
    // The stage can keep its normal camera limit when extra boss sections are
    // added at the end of the map. lockAt() may still move past this limit.
    this.maxX = Math.max(0, Math.min(this.fullMaxX, level.camera.maxX ?? this.fullMaxX));
    this.sectionWidth = level.sectionWidth;
    this.sectionCount = level.columns ?? level.sections.length;
    this.sections = level.sections;
    this.screenAt = level.screenAt ?? null;
    const totalHeight = level.rows * level.tileSize;
    this.maxRow = Math.max(0, Math.round((totalHeight - screen.height) / screen.height));
    this.triggerPercent = level.camera.trigger;
    this.duration = Math.max(0, level.camera.transitionSeconds);
    // Vertical edge hysteresis: the camera flips rows when the player center
    // passes this many pixels beyond the top or bottom edge of the view.
    this.rowEdge = 12;
    this.reset();
  }

  screenName(col, row) {
    const here = this.screenAt ? this.screenAt(col, row) : null;
    if (here) return here.name;
    const ground = this.screenAt ? this.screenAt(col, 0) : this.sections[col];
    return ground?.name ?? this.sections[col]?.name ?? `Section ${col + 1}`;
  }

  // Camera position for a focused section: the section sits in the middle of
  // the view, clamped so the view never leaves the level map.
  desiredX(section) {
    const centered = section * this.sectionWidth + this.sectionWidth / 2 - this.viewWidth / 2;
    return Math.max(0, Math.min(this.maxX, centered));
  }

  // Camera y for a screen row counted from the ground (0 = ground screen).
  desiredY(row) {
    const r = Math.max(0, Math.min(this.maxRow, row));
    return -r * this.viewHeight;
  }

  // Screen row that contains a world y (player center).
  rowForY(worldY) {
    const H = this.viewHeight;
    return Math.max(0, Math.min(this.maxRow, Math.floor((H - worldY - 0.001) / H)));
  }

  // Section that should be focused for a given world x, using the same
  // midpoint rule as update().
  sectionForX(worldX) {
    const S = this.sectionWidth;
    const threshold = this.triggerPercent * S;
    let section = 0;
    while (section < this.sectionCount - 1 && worldX >= (section + 1) * S + threshold) section++;
    while (section > 0 && worldX <= section * S - threshold) section--;
    return section;
  }

  reset(worldX = 0, worldY = null) {
    this.locked = false;
    this.lockX = null;
    this.lockY = null;
    this.lockName = null;
    this.section = this.sectionForX(worldX);
    this.row = worldY == null ? 0 : this.rowForY(worldY);
    this.x = this.desiredX(this.section);
    this.y = this.desiredY(this.row);
    this.fromX = this.x;
    this.toX = this.x;
    this.fromY = this.y;
    this.toY = this.y;
    this.elapsed = 0;
    this.moving = false;
  }

  // Boss rooms hold one fixed screen view while active. `worldRow` defaults
  // to 0: boss chambers live on the ground screen row.
  lockAt(worldX, section = null, name = null, worldRow = 0) {
    this.locked = true;
    this.lockX = Math.max(0, Math.min(this.fullMaxX, Math.round(worldX)));
    this.row = Math.max(0, Math.min(this.maxRow, worldRow));
    this.lockY = this.desiredY(this.row);
    this.lockName = name;
    if (Number.isInteger(section)) {
      this.section = Math.max(0, Math.min(this.sectionCount - 1, section));
    }
    this.x = this.lockX;
    this.y = this.lockY;
    this.fromX = this.lockX;
    this.toX = this.lockX;
    this.fromY = this.lockY;
    this.toY = this.lockY;
    this.elapsed = 0;
    this.moving = false;
  }

  unlock() {
    this.locked = false;
    this.lockX = null;
    this.lockY = null;
    this.lockName = null;
  }

  update(dt, playerCenterX, playerCenterY = null) {
    if (this.locked) {
      this.x = this.lockX;
      this.y = this.lockY;
      this.moving = false;
      return;
    }
    const S = this.sectionWidth;
    const threshold = this.triggerPercent * S;

    // Horizontal: move at 50% into the next section, or back at 50% into the
    // previous one. While loops let a large jump cross several sections.
    let changed = false;
    while (this.section < this.sectionCount - 1 && playerCenterX >= (this.section + 1) * S + threshold) {
      this.section++;
      changed = true;
    }
    while (this.section > 0 && playerCenterX <= this.section * S - threshold) {
      this.section--;
      changed = true;
    }

    // Vertical: flip one screen row when the player's center passes just
    // beyond the top or bottom edge of the current target row.
    if (playerCenterY != null && this.maxRow > 0) {
      const H = this.viewHeight;
      while (this.row < this.maxRow && playerCenterY < -this.row * H - this.rowEdge) {
        this.row++;
        changed = true;
      }
      while (this.row > 0 && playerCenterY > -this.row * H + H + this.rowEdge) {
        this.row--;
        changed = true;
      }
    }

    const toX = this.desiredX(this.section);
    const toY = this.desiredY(this.row);
    if (changed || toX !== this.toX || toY !== this.toY) {
      this.fromX = this.x;
      this.fromY = this.y;
      this.toX = toX;
      this.toY = toY;
      this.elapsed = 0;
      this.moving = this.x !== toX || this.y !== toY;
      if (!this.moving) {
        this.x = toX;
        this.y = toY;
      }
    }

    if (!this.moving) return;
    if (this.duration <= 0) {
      this.x = this.toX;
      this.y = this.toY;
      this.moving = false;
      return;
    }
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / this.duration);
    const eased = 1 - Math.pow(1 - t, 3); // quick ease-out
    this.x = this.fromX + (this.toX - this.fromX) * eased;
    this.y = this.fromY + (this.toY - this.fromY) * eased;
    // Small tolerance: 24 steps of 1/120 s must finish on time, not one tick late.
    if (this.elapsed >= this.duration - 1e-9) {
      this.x = this.toX;
      this.y = this.toY;
      this.moving = false;
    }
  }

  // Integer world x used by the renderer so every pixel stays aligned.
  get viewX() {
    return Math.round(this.x);
  }

  // Integer world y used by the renderer (0 on the ground screen, negative
  // on the screens above it).
  get viewY() {
    return Math.round(this.y);
  }

  get sectionName() {
    if (this.locked && this.lockName) return this.lockName;
    return this.screenName(this.section, this.row);
  }

  debugState() {
    return {
      section: this.section,
      sectionCount: this.sectionCount,
      sectionName: this.sectionName,
      row: this.row,
      maxRow: this.maxRow,
      x: +this.x.toFixed(2),
      y: +this.y.toFixed(2),
      viewX: this.viewX,
      viewY: this.viewY,
      fromX: +this.fromX.toFixed(2),
      toX: +this.toX.toFixed(2),
      fromY: +this.fromY.toFixed(2),
      toY: +this.toY.toFixed(2),
      moving: this.moving,
      locked: this.locked,
      lockX: this.lockX,
      lockY: this.lockY,
      bounds: [0, this.maxX],
      fullBounds: [0, this.fullMaxX]
    };
  }
}
