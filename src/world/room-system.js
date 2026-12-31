// Room system for maze levels (rooms as screens).
//
// One room is exactly one screen: 480 x 272 px = 30 x 17 tiles (settings.room).
// The level stores each room as a tile grid with links to the rooms on each
// side (left/right/up/down). This system tracks the player's current room.
//
// When the player's body fully passes a room edge:
//   - a link on that side moves the player to the matching edge of the linked
//     room (same distance along the edge) and the camera moves to that room;
//   - no link on that side keeps the player inside the room (left, right, up);
//     falling out of the bottom of a room without a down link is a pit fall.
//
// Teleports and respawns skip the edge rule: the game calls syncTo() with the
// destination room (respawn room, boss room, debug jump) after such a move.
const SIDES = ['left', 'right', 'up', 'down'];

export class RoomSystem {
  constructor(level) {
    this.level = level;
    this.roomMode = Boolean(level.roomMode && Array.isArray(level.rooms) && level.rooms.length > 0);
    this.rooms = this.roomMode ? level.rooms : [];
    this.roomWidth = level.roomWidth ?? 0;
    this.roomHeight = level.roomHeight ?? 0;
    this.current = null;
    this.visited = new Set();
    if (this.roomMode) this.reset();
  }

  get active() {
    return this.roomMode;
  }

  get currentId() {
    return this.current?.id ?? null;
  }

  reset(roomId = null) {
    if (!this.roomMode) return null;
    const room = (roomId && this.level.roomById?.get(roomId))
      || this.level.roomById?.get(this.level.startRoomId)
      || this.rooms[0];
    this.current = room ?? null;
    // Maze aid: rooms visited during this stage run (shown on the pause map).
    this.visited = new Set();
    if (this.current) this.visited.add(this.current.id);
    return this.current;
  }

  // Keep the current room in sync after a teleport, respawn, or boss move.
  syncTo(x, y, roomId = null) {
    if (!this.roomMode) return null;
    const room = (roomId && this.level.roomById?.get(roomId))
      || this.level.roomAtPoint?.(x, y)
      || this.current
      || this.rooms[0];
    this.current = room ?? null;
    if (this.current) this.visited.add(this.current.id);
    return this.current;
  }

  // Place the player at the matching edge of `to` when entering it from
  // `from` through `side`. Linked rooms that sit on neighbouring grid cells
  // keep the exact world position.
  enterFromEdge(player, from, to, side) {
    const w = player.w;
    const h = player.h;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    if (side === 'right') {
      const relY = player.y - from.y;
      player.x = to.x;
      player.y = clamp(to.y + relY, to.y, to.y + this.roomHeight - h);
    } else if (side === 'left') {
      const relY = player.y - from.y;
      player.x = to.x + this.roomWidth - w;
      player.y = clamp(to.y + relY, to.y, to.y + this.roomHeight - h);
    } else if (side === 'up') {
      const relX = player.x - from.x;
      player.y = to.y + this.roomHeight - h;
      player.x = clamp(to.x + relX, to.x, to.x + this.roomWidth - w);
    } else if (side === 'down') {
      const relX = player.x - from.x;
      player.y = to.y;
      player.x = clamp(to.x + relX, to.x, to.x + this.roomWidth - w);
    }
  }

  // Keep the player inside the room when an edge has no link. A down edge
  // without a link is left open: the player falls out and the pit rule runs.
  blockEdge(player, room, side) {
    if (side === 'left') {
      if (player.x < room.x) {
        player.x = room.x;
        if (player.vx < 0) player.vx = 0;
      }
    } else if (side === 'right') {
      const maxX = room.x + this.roomWidth - player.w;
      if (player.x > maxX) {
        player.x = maxX;
        if (player.vx > 0) player.vx = 0;
      }
    } else if (side === 'up') {
      if (player.y < room.y) {
        player.y = room.y;
        if (player.vy < 0) player.vy = 0;
      }
    }
  }

  // Call once per tick after the player moves. Returns { from, to, side } when
  // the current room changes; otherwise null. `side` is null when the room
  // changed from the player's position (teleport or respawn).
  update(player) {
    if (!this.roomMode || !player || !this.current) return null;
    const L = this.roomWidth;
    const H = this.roomHeight;
    const cur = this.current;
    const left = cur.x;
    const right = cur.x + L;
    const top = cur.y;
    const bottom = cur.y + H;

    let side = null;
    if (player.x + player.w <= left) side = 'left';
    else if (player.x >= right) side = 'right';
    else if (player.y + player.h <= top) side = 'up';
    else if (player.y >= bottom) side = 'down';

    if (side) {
      const linkId = cur.links?.[side] ?? null;
      const target = linkId ? (this.level.roomById?.get(linkId) ?? null) : null;
      if (target) {
        this.enterFromEdge(player, cur, target, side);
        this.current = target;
        this.visited.add(target.id);
        return { from: cur, to: target, side };
      }
      if (side !== 'down') this.blockEdge(player, cur, side);
    }
    return null;
  }

  debugState() {
    const room = this.current;
    return {
      roomMode: this.roomMode,
      currentId: room?.id ?? null,
      currentName: room?.name ?? null,
      col: room?.col ?? null,
      row: room?.row ?? null,
      x: room?.x ?? null,
      y: room?.y ?? null,
      width: this.roomWidth,
      height: this.roomHeight,
      links: room ? { ...room.links } : null,
      visited: [...this.visited],
      rooms: this.rooms.length,
      sides: SIDES
    };
  }
}
