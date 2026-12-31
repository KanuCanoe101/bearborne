// Shared power status effects for test targets, enemies, and shields.
// Entities keep simple timer fields; this module applies and ticks them.

export function initStatusFields(entity) {
  entity.frozenTimer = 0;
  entity.holdTimer = 0;
  entity.slowTimer = 0;
  entity.slowFactor = 1;
  entity.burnTimer = 0;
  entity.burnTickTimer = 0;
  entity.burnTickSeconds = 0.5;
  entity.burnTickDamage = 0;
  entity.burnCanKill = true;
  entity.shieldGraceTimer = 0;
  entity.lastStatus = '';
}

export function resetStatusFields(entity) {
  initStatusFields(entity);
}

export function entitySize(entity) {
  if (entity && entity.sizeHint) return entity.sizeHint;
  if (entity && (entity.type === 'turret' || entity.type === 'boss')) return 'big';
  return 'small';
}

export function isIncapacitated(entity) {
  return Boolean(entity) && (
    (entity.stunTimer ?? 0) > 0 ||
    (entity.frozenTimer ?? 0) > 0 ||
    (entity.holdTimer ?? 0) > 0
  );
}

// Apply a power effect from weapon data or a shield definition.
// `source` is 'weapon' or 'shield'. Shield burn never kills.
export function applyStatusEffect(entity, effect, opts = {}) {
  if (!entity || !effect || entity.active === false) return false;
  if (!('stunTimer' in entity)) return false; // bosses use weakness hits, not statuses
  const source = opts.source ?? 'weapon';
  const size = entitySize(entity);

  switch (effect.type) {
    case 'stun': {
      const seconds = Math.max(0, effect.seconds ?? 1);
      if (seconds <= 0) return false;
      if (typeof entity.stun === 'function') entity.stun(seconds);
      else entity.stunTimer = Math.max(entity.stunTimer ?? 0, seconds);
      entity.lastStatus = 'stun';
      return true;
    }
    case 'freeze': {
      const wantsAll = !effect.size || effect.size === 'all';
      if (wantsAll || effect.size === size) {
        const seconds = Math.max(0, effect.seconds ?? 1);
        if (seconds <= 0) return false;
        entity.frozenTimer = Math.max(entity.frozenTimer ?? 0, seconds);
        entity.tellTimer = 0;
        if (typeof entity.onDisabled === 'function') entity.onDisabled('freeze');
        entity.lastStatus = 'freeze';
        return true;
      }
      // Small-only frost slows a bigger target instead.
      const slowSeconds = effect.slowSeconds ?? 0;
      if (slowSeconds > 0) {
        entity.slowTimer = Math.max(entity.slowTimer ?? 0, slowSeconds);
        entity.slowFactor = Math.min(entity.slowFactor ?? 1, effect.slowFactor ?? 0.5);
        entity.lastStatus = 'slow';
        return true;
      }
      return false;
    }
    case 'slow': {
      const seconds = Math.max(0, effect.seconds ?? 0);
      if (seconds <= 0) return false;
      entity.slowTimer = Math.max(entity.slowTimer ?? 0, seconds);
      entity.slowFactor = Math.min(entity.slowFactor ?? 1, effect.slowFactor ?? 0.5);
      entity.lastStatus = 'slow';
      return true;
    }
    case 'hold': {
      const allowed = !effect.size || effect.size === 'all' || effect.size === size;
      if (!allowed) return false;
      const seconds = Math.max(0, effect.seconds ?? 1);
      if (seconds <= 0) return false;
      entity.holdTimer = Math.max(entity.holdTimer ?? 0, seconds);
      entity.tellTimer = 0;
      if (typeof entity.onDisabled === 'function') entity.onDisabled('hold');
      entity.lastStatus = 'hold';
      return true;
    }
    case 'burn': {
      const seconds = Math.max(0, effect.seconds ?? 1);
      if (seconds <= 0) return false;
      entity.burnTimer = Math.max(entity.burnTimer ?? 0, seconds);
      entity.burnTickSeconds = Math.max(0.05, effect.tickSeconds ?? 0.5);
      entity.burnTickTimer = entity.burnTickTimer > 0
        ? Math.min(entity.burnTickTimer, entity.burnTickSeconds)
        : entity.burnTickSeconds;
      entity.burnTickDamage = Math.max(0, effect.tickDamage ?? 1);
      entity.burnCanKill = source !== 'shield' && effect.canKill !== false;
      entity.lastStatus = 'burn';
      return true;
    }
    default:
      return false;
  }
}

// Tick freeze/hold/slow timers and the shared shield-contact grace timer.
export function tickStatusTimers(entity, dt) {
  if (!entity) return;
  entity.shieldGraceTimer = Math.max(0, (entity.shieldGraceTimer ?? 0) - dt);
  entity.frozenTimer = Math.max(0, (entity.frozenTimer ?? 0) - dt);
  entity.holdTimer = Math.max(0, (entity.holdTimer ?? 0) - dt);
  if ((entity.slowTimer ?? 0) > 0) {
    entity.slowTimer = Math.max(0, entity.slowTimer - dt);
    if (entity.slowTimer === 0) entity.slowFactor = 1;
  }
}

// Tick burn once per interval. `dealDamage(amount, canKill)` handles health loss.
export function tickBurn(entity, dt, dealDamage) {
  if (!entity || !((entity.burnTimer ?? 0) > 0)) return false;
  entity.burnTimer = Math.max(0, entity.burnTimer - dt);
  entity.burnTickTimer -= dt;
  let ticked = false;
  let guard = 0;
  while (entity.burnTimer > 0 && entity.burnTickTimer <= 0 && guard < 4) {
    entity.burnTickTimer += entity.burnTickSeconds || 0.5;
    guard++;
    if (entity.burnTickDamage > 0) {
      dealDamage(entity.burnTickDamage, entity.burnCanKill);
      ticked = true;
    }
    if (entity.active === false) break;
  }
  if (entity.burnTimer <= 0) entity.burnTickTimer = 0;
  return ticked;
}

export function statusDebug(entity) {
  return {
    frozenTimer: +(entity.frozenTimer ?? 0).toFixed(3),
    holdTimer: +(entity.holdTimer ?? 0).toFixed(3),
    slowTimer: +(entity.slowTimer ?? 0).toFixed(3),
    slowFactor: entity.slowFactor ?? 1,
    burnTimer: +(entity.burnTimer ?? 0).toFixed(3),
    burnTickTimer: +(entity.burnTickTimer ?? 0).toFixed(3),
    shieldGraceTimer: +(entity.shieldGraceTimer ?? 0).toFixed(3),
    lastStatus: entity.lastStatus ?? ''
  };
}
