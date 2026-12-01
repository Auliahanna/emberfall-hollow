export function spawnHound(world, player) {
  const angle = Math.random() * Math.PI * 2;
  const distance = 430 + Math.random() * 160;
  const x = Math.max(45, Math.min(world.width - 45, player.x + Math.cos(angle) * distance));
  const y = Math.max(45, Math.min(world.height - 45, player.y + Math.sin(angle) * distance));

  return {
    x,
    y,
    radius: 17,
    health: 58,
    maxHealth: 58,
    speed: 104 + Math.random() * 18,
    biteCooldown: 0,
    hitFlash: 0,
    legPhase: Math.random() * Math.PI * 2,
    facing: { x: -Math.cos(angle), y: -Math.sin(angle) },
  };
}

function wallBlocksPoint(x, y, radius, structures) {
  return structures.some((structure) => {
    if (structure.type !== 'wall' || structure.health <= 0) return false;
    const halfWidth = structure.width / 2 + radius * 0.55;
    const halfHeight = structure.height / 2 + radius * 0.55;
    return Math.abs(x - structure.x) < halfWidth && Math.abs(y - structure.y) < halfHeight;
  });
}

function moveHound(hound, dx, dy, structures) {
  const nextX = hound.x + dx;
  const nextY = hound.y + dy;
  if (!wallBlocksPoint(nextX, nextY, hound.radius, structures)) {
    hound.x = nextX;
    hound.y = nextY;
    return;
  }
  if (!wallBlocksPoint(nextX, hound.y, hound.radius, structures)) {
    hound.x = nextX;
  } else if (!wallBlocksPoint(hound.x, nextY, hound.radius, structures)) {
    hound.y = nextY;
  } else {
    const wall = structures.find((structure) => structure.type === 'wall' && structure.health > 0);
    if (wall) wall.health -= 0.45;
  }
}

export function updateCreatures(creatures, player, structures, dt, isNight) {
  const litFires = structures.filter((structure) => structure.type === 'campfire' && structure.lit);

  for (const hound of creatures) {
    if (hound.health <= 0) continue;
    hound.biteCooldown = Math.max(0, hound.biteCooldown - dt);
    hound.hitFlash = Math.max(0, hound.hitFlash - dt);
    hound.legPhase += dt * 9;

    let steerX = player.x - hound.x;
    let steerY = player.y - hound.y;
    const playerDistance = Math.hypot(steerX, steerY) || 1;
    steerX /= playerDistance;
    steerY /= playerDistance;

    if (!isNight) {
      steerX *= -1;
      steerY *= -1;
    }

    for (const fire of litFires) {
      const fireDx = hound.x - fire.x;
      const fireDy = hound.y - fire.y;
      const fireDistance = Math.hypot(fireDx, fireDy) || 1;
      const safeRadius = 165;
      if (fireDistance < safeRadius) {
        const push = (safeRadius - fireDistance) / safeRadius;
        steerX += (fireDx / fireDistance) * push * 2.4;
        steerY += (fireDy / fireDistance) * push * 2.4;
      }
    }

    const steerLength = Math.hypot(steerX, steerY) || 1;
    steerX /= steerLength;
    steerY /= steerLength;
    hound.facing = { x: steerX, y: steerY };

    const speed = isNight ? hound.speed : hound.speed * 0.72;
    moveHound(hound, steerX * speed * dt, steerY * speed * dt, structures);

    const contactDistance = player.radius + hound.radius + 5;
    if (isNight && player.alive && playerDistance <= contactDistance && hound.biteCooldown <= 0) {
      player.health -= 8;
      player.hurtCooldown = 0.25;
      hound.biteCooldown = 0.9;
      if (player.health <= 0) {
        player.health = 0;
        player.alive = false;
      }
    }
  }
}

function drawHound(ctx, hound, camera) {
  ctx.save();
  ctx.translate(hound.x - camera.x, hound.y - camera.y);
  const angle = Math.atan2(hound.facing.y, hound.facing.x);
  ctx.rotate(angle);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 13, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const legSwing = Math.sin(hound.legPhase) * 5;
  ctx.strokeStyle = '#17151f';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 7);
  ctx.lineTo(-15, 17 + legSwing * 0.25);
  ctx.moveTo(10, 7);
  ctx.lineTo(14, 17 - legSwing * 0.25);
  ctx.moveTo(-5, 8);
  ctx.lineTo(-2, 18 - legSwing * 0.2);
  ctx.moveTo(16, 6);
  ctx.lineTo(21, 16 + legSwing * 0.2);
  ctx.stroke();

  ctx.fillStyle = hound.hitFlash > 0 ? '#7d2e35' : '#211d2b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 25, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#17151f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-23, -2);
  ctx.quadraticCurveTo(-34, -10, -38, -3);
  ctx.stroke();

  ctx.fillStyle = hound.hitFlash > 0 ? '#8c3940' : '#2b2538';
  ctx.beginPath();
  ctx.ellipse(24, -3, 13, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#17151f';
  ctx.beginPath();
  ctx.moveTo(17, -11);
  ctx.lineTo(21, -20);
  ctx.lineTo(25, -10);
  ctx.moveTo(27, -10);
  ctx.lineTo(32, -18);
  ctx.lineTo(34, -7);
  ctx.fill();

  ctx.fillStyle = '#f5f0df';
  ctx.beginPath();
  ctx.moveTo(31, 2);
  ctx.lineTo(34, 7);
  ctx.lineTo(36, 1);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = '#ffb52e';
  ctx.shadowBlur = 9;
  ctx.fillStyle = '#ffc94d';
  ctx.beginPath();
  ctx.arc(27, -5, 2.4, 0, Math.PI * 2);
  ctx.arc(32, -4, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();

  if (hound.health < hound.maxHealth) {
    const width = 42;
    const ratio = Math.max(0, hound.health / hound.maxHealth);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(hound.x - camera.x - width / 2, hound.y - camera.y - 34, width, 5);
    ctx.fillStyle = '#d64545';
    ctx.fillRect(hound.x - camera.x - width / 2, hound.y - camera.y - 34, width * ratio, 5);
  }
}

export function drawCreatures(ctx, creatures, camera) {
  const ordered = [...creatures].sort((a, b) => a.y - b.y);
  for (const hound of ordered) {
    if (hound.health > 0) drawHound(ctx, hound, camera);
  }
}
