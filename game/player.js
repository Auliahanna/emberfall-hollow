export function createPlayer(x = 1200, y = 800) {
  return {
    x,
    y,
    radius: 16,
    speed: 196,
    health: 100,
    maxHealth: 100,
    hunger: 100,
    maxHunger: 100,
    facing: { x: 1, y: 0 },
    inventory: { wood: 0, stone: 0, berry: 0 },
    hasAxe: false,
    wallKits: 0,
    attackCooldown: 0,
    hurtCooldown: 0,
    walkCycle: 0,
    alive: true,
  };
}

function keyIsDown(keys, names) {
  for (const name of names) {
    if (keys instanceof Set && keys.has(name)) return true;
    if (keys && keys[name]) return true;
  }
  return false;
}

function collidesWithPond(player, world) {
  const pond = world.pond;
  const dx = (player.x - pond.x) / (pond.radiusX + player.radius * 0.35);
  const dy = (player.y - pond.y) / (pond.radiusY + player.radius * 0.35);
  return dx * dx + dy * dy < 1;
}

function collidesWithScenery(player, world) {
  const blockers = [
    ...world.trees.filter((tree) => tree.wood > 0),
    ...world.rocks.filter((rock) => rock.stone > 0),
  ];
  return blockers.some((item) => Math.hypot(player.x - item.x, player.y - item.y) < player.radius + item.radius * 0.58);
}

function moveAlongAxis(player, world, dx, dy) {
  const oldX = player.x;
  const oldY = player.y;
  player.x += dx;
  player.y += dy;
  player.x = Math.max(28, Math.min(world.width - 28, player.x));
  player.y = Math.max(28, Math.min(world.height - 28, player.y));
  if (collidesWithPond(player, world) || collidesWithScenery(player, world)) {
    player.x = oldX;
    player.y = oldY;
  }
}

export function updatePlayer(player, keys, dt, world) {
  if (!player.alive) return;

  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.hurtCooldown = Math.max(0, player.hurtCooldown - dt);

  let dx = 0;
  let dy = 0;
  if (keyIsDown(keys, ['a', 'arrowleft'])) dx -= 1;
  if (keyIsDown(keys, ['d', 'arrowright'])) dx += 1;
  if (keyIsDown(keys, ['w', 'arrowup'])) dy -= 1;
  if (keyIsDown(keys, ['s', 'arrowdown'])) dy += 1;

  if (dx !== 0 || dy !== 0) {
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    player.facing = { x: dx, y: dy };
    player.walkCycle += dt * 11;
    moveAlongAxis(player, world, dx * player.speed * dt, 0);
    moveAlongAxis(player, world, 0, dy * player.speed * dt);
  }

  player.hunger = Math.max(0, player.hunger - dt * 0.62);
  if (player.hunger <= 0) {
    player.health -= dt * 2.4;
  } else if (player.hunger > 68) {
    player.health = Math.min(player.maxHealth, player.health + dt * 0.75);
  }

  if (player.health <= 0) {
    player.health = 0;
    player.alive = false;
  }
}

function nearestHarvestable(player, world) {
  const candidates = [];
  for (const tree of world.trees) {
    if (tree.wood > 0) candidates.push({ kind: 'wood', item: tree, reach: tree.radius + 34 });
  }
  for (const rock of world.rocks) {
    if (rock.stone > 0) candidates.push({ kind: 'stone', item: rock, reach: rock.radius + 34 });
  }
  for (const bush of world.bushes) {
    if (bush.berries > 0) candidates.push({ kind: 'berry', item: bush, reach: bush.radius + 34 });
  }

  let best = null;
  for (const candidate of candidates) {
    const distance = Math.hypot(player.x - candidate.item.x, player.y - candidate.item.y);
    if (distance <= candidate.reach && (!best || distance < best.distance)) {
      best = { ...candidate, distance };
    }
  }
  return best;
}

export function gather(player, world) {
  const target = nearestHarvestable(player, world);
  if (!target) return null;

  if (target.kind === 'wood') {
    target.item.wood -= 1;
    player.inventory.wood += 1;
  } else if (target.kind === 'stone') {
    target.item.stone -= 1;
    player.inventory.stone += 1;
  } else if (target.kind === 'berry') {
    target.item.berries -= 1;
    if (target.item.berries <= 0) target.item.regrow = 24;
    player.inventory.berry += 1;
  }
  return target.kind;
}

export function eatBerry(player) {
  if (player.inventory.berry <= 0 || player.hunger >= player.maxHunger) return false;
  player.inventory.berry -= 1;
  player.hunger = Math.min(player.maxHunger, player.hunger + 30);
  player.health = Math.min(player.maxHealth, player.health + 2);
  return true;
}

export function craft(player, item) {
  if (item === 'campfire') {
    if (player.inventory.wood < 3 || player.inventory.stone < 2) return null;
    player.inventory.wood -= 3;
    player.inventory.stone -= 2;
    return {
      type: 'campfire',
      x: player.x + player.facing.x * 48,
      y: player.y + player.facing.y * 48,
      radius: 20,
      lit: true,
      fuel: 100,
    };
  }

  if (item === 'axe') {
    if (player.hasAxe || player.inventory.wood < 2 || player.inventory.stone < 1) return null;
    player.inventory.wood -= 2;
    player.inventory.stone -= 1;
    player.hasAxe = true;
    return { type: 'axe' };
  }

  if (item === 'wall') {
    if (player.inventory.wood < 2) return null;
    player.inventory.wood -= 2;
    player.wallKits += 1;
    return { type: 'wall-kit' };
  }

  return null;
}

export function placeWall(player, x, y, structures) {
  if (player.wallKits <= 0) return null;
  const horizontal = Math.abs(player.facing.x) >= Math.abs(player.facing.y);
  const wall = {
    type: 'wall',
    x,
    y,
    width: horizontal ? 18 : 58,
    height: horizontal ? 58 : 18,
    health: 70,
    maxHealth: 70,
  };
  player.wallKits -= 1;
  structures.push(wall);
  return wall;
}

export function attack(player, creatures) {
  if (player.attackCooldown > 0) return null;

  let target = null;
  let bestDistance = Infinity;
  for (const creature of creatures) {
    if (creature.health <= 0) continue;
    const dx = creature.x - player.x;
    const dy = creature.y - player.y;
    const distance = Math.hypot(dx, dy);
    const facingDot = distance === 0 ? 1 : (dx / distance) * player.facing.x + (dy / distance) * player.facing.y;
    if (distance < 64 && facingDot > -0.25 && distance < bestDistance) {
      target = creature;
      bestDistance = distance;
    }
  }

  if (!target) return null;
  const damage = player.hasAxe ? 36 : 17;
  target.health -= damage;
  target.hitFlash = 0.16;
  target.x += player.facing.x * 16;
  target.y += player.facing.y * 16;
  player.attackCooldown = 0.34;
  return target;
}

export function drawPlayer(ctx, player, camera) {
  ctx.save();
  ctx.translate(player.x - camera.x, player.y - camera.y);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.beginPath();
  ctx.ellipse(3, 17, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = Math.sin(player.walkCycle) * 1.6;
  ctx.fillStyle = player.hurtCooldown > 0 ? '#b84b43' : '#315f73';
  ctx.beginPath();
  ctx.moveTo(-11, 15 + bob * 0.25);
  ctx.quadraticCurveTo(-14, -8 + bob, 0, -15 + bob);
  ctx.quadraticCurveTo(14, -8 + bob, 11, 15 + bob * 0.25);
  ctx.quadraticCurveTo(0, 20, -11, 15 + bob * 0.25);
  ctx.fill();

  ctx.fillStyle = '#f0c08a';
  ctx.beginPath();
  ctx.arc(0, -13 + bob, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#21485c';
  ctx.beginPath();
  ctx.arc(0, -16 + bob, 10, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(9, -8 + bob, 5, -7 + bob);
  ctx.lineTo(-5, -7 + bob);
  ctx.quadraticCurveTo(-9, -8 + bob, -10, -16 + bob);
  ctx.fill();

  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(player.facing.x * 3 - 2.5, -12 + bob, 1.2, 0, Math.PI * 2);
  ctx.arc(player.facing.x * 3 + 2.5, -12 + bob, 1.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.facing.x * 13, player.facing.y * 13 + bob);
  ctx.lineTo(player.facing.x * 22, player.facing.y * 22 + bob);
  ctx.stroke();

  if (player.hasAxe) {
    ctx.strokeStyle = '#7a4a22';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 2 + bob);
    ctx.lineTo(20, -8 + bob);
    ctx.stroke();
    ctx.fillStyle = '#c9ced1';
    ctx.beginPath();
    ctx.moveTo(18, -13 + bob);
    ctx.lineTo(27, -8 + bob);
    ctx.lineTo(20, -3 + bob);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}
