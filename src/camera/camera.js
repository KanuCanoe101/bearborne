// Stage camera. It never follows the player freely.
//
// Rooms (maze levels, `level.roomMode`): one room is exactly one screen
// (480 x 272 px). The camera always shows one whole room and never straddles
// two rooms. When the player leaves the current room through an edge opening,
// RoomSystem switches the current room and calls showRoom(): the screen fades
// to black on the room on screen, the view cuts to the new room while the
// screen is black, then the screen fades in on the new room. The whole fade
// lasts level.camera.roomFadeSeconds (half out, half in). There is no 50%
// crossing rule.
//
// Sections (older levels): a stage is a grid of screens 240 px wide and
// 272 px tall. The camera centers one screen column and shows one screen row.
// Focus changes only when the player's center reaches the midpoint of the
// next or previous section column, or leaves the current screen row. Row 0 is
// the ground screen (world y 0..272). Row 1 is the screen above it (world y
// -272..0), and so on: the camera y for row r is -r * viewHeight.
//
// Boss rooms hold one fixed view while active (lockAt / unlock) in both
// layouts.
export class SectionCamera {
  constructor(level, screen) {
    this.viewWidth = screen.width;
    this.viewHeight = screen.height;
    this.roomMode = Boolean(level.roomMode && Array.isArray(level.rooms) && level.rooms.length > 0);

    if (this.roomMode) {
      this.rooms = level.rooms;
      this.roomById = level.roomById ?? new Map(level.rooms.map((r) => [r.id, r]));
      this.findRoomAt = level.roomAtPoint ?? (() => null);
      this.roomWidth = level.roomWidth ?? screen.width;
      this.roomHeight = level.roomHeight ?? screen.height;
      this.sectionWidth = this.roomWidth;
      this.sectionCount = this.rooms.length;
      this.sections = this.rooms;
      this.screenAt = null;
      this.maxRow = Math.max(0, ...this.rooms.map((r) => r.row));
      this.fullMaxX = Math.max(0, level.pixelWidth - screen.width);
      this.maxX = this.fullMaxX;
      this.triggerPercent = 0;
      this.fadeDuration = Math.max(0, level.camera.roomFadeSeconds ?? 0.18);
      this.fade = { active: false, phase: null, remaining: 0, alpha: 0, target: null };
      this.viewRoom = null;
      this.rowEdge = 0;
      this.startRoomId = level.startRoomId ?? this.rooms[0].id;
      this.locked = false;
      this.lockX = null;
      this.lockY = null;
      this.lockName = null;
      this.room = null;
      this.reset();
      return;
    }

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

  // Rooms: put the view on one room. Unless `instant` is true, the screen
  // fades out on the room on screen, cuts to the new room while it is black,
  // and fades in on the new room, so two rooms never show at once. A locked
  // view keeps its position (boss room) but follows the room in the HUD.
  focusRoom(room, instant = false) {
    if (!room) return;
    this.room = room;
    this.section = room.index;
    this.row = room.row;
    if (this.locked) return;
    const toX = room.x;
    const toY = room.y;
    if (instant || (this.x === toX && this.y === toY) || this.fadeDuration <= 0) {
      this.x = toX;
      this.y = toY;
      this.fromX = toX;
      this.toX = toX;
      this.fromY = toY;
      this.toY = toY;
      this.elapsed = 0;
      this.moving = false;
      this.viewRoom = room;
      this.fade = { active: false, phase: null, remaining: 0, alpha: 0, target: null };
      return;
    }
    // Keep the view on the room on screen and fade to black; advanceFade()
    // cuts to the target room while the screen is black.
    this.moving = false;
    this.fade = { active: true, phase: 'out', remaining: this.fadeDuration / 2, alpha: 0, target: room };
  }

  // Called by the game when the player enters another room.
  showRoom(room) {
    if (!this.roomMode || !room) return;
    if (this.locked) {
      this.room = room;
      this.section = room.index;
      this.row = room.row;
      return;
    }
    this.focusRoom(room, false);
  }

  reset(worldX = 0, worldY = null, roomId = null) {
    this.locked = false;
    this.lockX = null;
    this.lockY = null;
    this.lockName = null;

    if (this.roomMode) {
      let room = roomId ? (this.roomById.get(roomId) ?? null) : null;
      if (!room && worldY != null) room = this.findRoomAt(worldX, worldY);
      if (!room) room = this.roomById.get(this.startRoomId) ?? this.rooms[0];
      this.room = room;
      this.section = room.index;
      this.row = room.row;
      this.x = room.x;
      this.y = room.y;
      this.fromX = this.x;
      this.toX = this.x;
      this.fromY = this.y;
      this.toY = this.y;
      this.elapsed = 0;
      this.moving = false;
      this.viewRoom = room;
      this.fade = { active: false, phase: null, remaining: 0, alpha: 0, target: null };
      return;
    }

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
  // to 0: boss chambers live on the ground screen row. In room levels the
  // room under the locked view gives the room index and name.
  lockAt(worldX, section = null, name = null, worldRow = 0) {
    this.locked = true;
    this.lockX = Math.max(0, Math.min(this.fullMaxX, Math.round(worldX)));
    const row = Math.max(0, Math.min(this.maxRow, worldRow));
    this.lockY = -row * this.viewHeight;
    this.lockName = name;
    if (this.roomMode) {
      const room = this.findRoomAt(this.lockX + this.roomWidth - 1, this.lockY + this.roomHeight - 1);
      if (room) {
        this.room = room;
        this.section = room.index;
        this.row = room.row;
      } else {
        this.row = row;
        if (Number.isInteger(section)) {
          this.section = Math.max(0, Math.min(this.sectionCount - 1, section));
        }
      }
    } else {
      this.row = row;
      if (Number.isInteger(section)) {
        this.section = Math.max(0, Math.min(this.sectionCount - 1, section));
      }
    }
    this.x = this.lockX;
    this.y = this.lockY;
    this.fromX = this.lockX;
    this.toX = this.lockX;
    this.fromY = this.lockY;
    this.toY = this.lockY;
    this.elapsed = 0;
    this.moving = false;
    if (this.roomMode) {
      this.viewRoom = this.room;
      this.fade = { active: false, phase: null, remaining: 0, alpha: 0, target: null };
    }
  }

  unlock() {
    this.locked = false;
    this.lockX = null;
    this.lockY = null;
    this.lockName = null;
  }

  // Room change fade: fade out on the room on screen, cut the view to the
  // target room at full black, then fade in on the new room. The view sits
  // on one room origin at every tick, so two rooms never show at once.
  advanceFade(dt) {
    const f = this.fade;
    if (!f?.active) return;
    const half = this.fadeDuration / 2;
    if (f.phase === 'out') {
      f.remaining -= dt;
      if (f.remaining <= 1e-9) {
        const room = f.target;
        if (!room) {
          f.active = false;
          f.phase = null;
          f.remaining = 0;
          f.alpha = 0;
          f.target = null;
          return;
        }
        // Cut to the new room while the screen is fully black.
        this.x = room.x;
        this.y = room.y;
        this.fromX = room.x;
        this.toX = room.x;
        this.fromY = room.y;
        this.toY = room.y;
        this.viewRoom = room;
        f.phase = 'in';
        f.remaining = half;
        f.alpha = 1;
      } else {
        f.alpha = Math.max(0, Math.min(1, 1 - f.remaining / half));
      }
      return;
    }
    f.remaining -= dt;
    if (f.remaining <= 1e-9) {
      f.active = false;
      f.phase = null;
      f.remaining = 0;
      f.alpha = 0;
      f.target = null;
    } else {
      f.alpha = Math.max(0, Math.min(1, f.remaining / half));
    }
  }

  advanceSlide(dt) {
    if (!this.moving) return;
    const duration = this.duration;
    if (duration <= 0) {
      this.x = this.toX;
      this.y = this.toY;
      this.moving = false;
      return;
    }
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / duration);
    const eased = 1 - Math.pow(1 - t, 3); // quick ease-out
    this.x = this.fromX + (this.toX - this.fromX) * eased;
    this.y = this.fromY + (this.toY - this.fromY) * eased;
    // Small tolerance: 24 steps of 1/120 s must finish on time, not one tick late.
    if (this.elapsed >= duration - 1e-9) {
      this.x = this.toX;
      this.y = this.toY;
      this.moving = false;
    }
  }

  update(dt, playerCenterX, playerCenterY = null) {
    if (this.locked) {
      this.x = this.lockX;
      this.y = this.lockY;
      this.moving = false;
      return;
    }

    if (this.roomMode) {
      // Room levels: the camera never follows the player. showRoom() starts a
      // fade, and the view cuts to the new room inside advanceFade().
      this.advanceFade(dt);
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

    this.advanceSlide(dt);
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
    if (this.roomMode) return this.room?.name ?? this.rooms[0]?.name ?? 'Room';
    return this.screenName(this.section, this.row);
  }

  debugState() {
    const state = {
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
      fullBounds: [0, this.fullMaxX],
      roomMode: this.roomMode
    };
    if (this.roomMode) {
      state.roomId = this.room?.id ?? null;
      state.roomCol = this.room?.col ?? null;
      state.roomRow = this.room?.row ?? null;
      state.roomOriginX = this.room?.x ?? null;
      state.roomOriginY = this.room?.y ?? null;
      state.roomWidth = this.roomWidth;
      state.roomHeight = this.roomHeight;
      state.viewRoomId = this.viewRoom?.id ?? null;
      state.fadeSeconds = this.fadeDuration;
      state.fade = {
        active: Boolean(this.fade?.active),
        phase: this.fade?.phase ?? null,
        alpha: +(this.fade?.alpha ?? 0).toFixed(3),
        targetId: this.fade?.target?.id ?? null
      };
    }
    return state;
  }
}
