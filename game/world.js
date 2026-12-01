export function mulberry32(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function isInsidePond(x, y, pond, padding = 0) {
  const dx = (x - pond.x) / (pond.radiusX + padding);
  const dy = (y - pond.y) / (pond.radiusY + padding);
  return dx * dx + dy * dy < 1;
}

function scatterPoint(random, world, pond, margin) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const x = margin + random() * (world.width - margin * 2);
    const y = margin + random() * (world.height - margin * 2);
    const nearSpawn = distanceBetween(x, y, world.width / 2, world.height / 2) < 150;
    if (!nearSpawn && !isInsidePond(x, y, pond, 55)) return { x, y };
  }
  return { x: margin, y: margin };
}

export function generateWorld(seed) {
  const random = mulberry32(seed);
  const world = {
    width: 2400,
    height: 1600,
    trees: [],
    rocks: [],
    bushes: [],
    pond: { x: 1660, y: 540, radiusX: 230, radiusY: 128 },
  };

  for (let i = 0; i < 105; i += 1) {
    const point = scatterPoint(random, world, world.pond, 70);
    world.trees.push({
      x: point.x,
      y: point.y,
      radius: 21 + random() * 7,
      wood: 3,
      sway: random() * Math.PI * 2,
    });
  }

  for (let i = 0; i < 58; i += 1) {
    const point = scatterPoint(random, world, world.pond, 60);
    world.rocks.push({
      x: point.x,
      y: point.y,
      radius: 15 + random() * 8,
      stone: 2,
      tilt: random() * Math.PI,
    });
  }

  for (let i = 0; i < 72; i += 1) {
    const point = scatterPoint(random, world, world.pond, 55);
    world.bushes.push({
      x: point.x,
      y: point.y,
      radius: 15 + random() * 5,
      berries: 3,
      regrow: 0,
      sway: random() * Math.PI * 2,
    });
  }

  return world;
}

function patchShade(column, row) {
  const wave = Math.sin(column * 12.9898 + row * 78.233) * 43758.5453;
  return wave - Math.floor(wave);
}

function drawGrass(ctx, world, camera) {
  ctx.fillStyle = '#3f6428';
  ctx.fillRect(camera.x, camera.y, camera.width, camera.height);

  const cell = 80;
  const startColumn = Math.floor(camera.x / cell);
  const endColumn = Math.ceil((camera.x + camera.width) / cell);
  const startRow = Math.floor(camera.y / cell);
  const endRow = Math.ceil((camera.y + camera.height) / cell);

  for (let row = startRow; row <= endRow; row += 1) {
    for (let column = startColumn; column <= endColumn; column += 1) {
      const shade = patchShade(column, row);
      ctx.fillStyle = shade > 0.62 ? 'rgba(112, 154, 62, 0.20)' : 'rgba(24, 54, 20, 0.16)';
      ctx.fillRect(column * cell, row * cell, cell, cell);
      if (shade > 0.78) {
        ctx.fillStyle = 'rgba(222, 190, 92, 0.20)';
        ctx.beginPath();
        ctx.ellipse(column * cell + 24, row * cell + 48, 18, 7, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.strokeStyle = 'rgba(18, 35, 16, 0.55)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, world.width - 8, world.height - 8);
}

function drawPond(ctx, pond) {
  ctx.fillStyle = '#8a6b35';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.radiusX + 18, pond.radiusY + 14, 0, 0, Math.PI * 2);
  ctx.fill();

  const water = ctx.createRadialGradient(pond.x - 60, pond.y - 35, 20, pond.x, pond.y, pond.radiusX);
  water.addColorStop(0, '#7cc7d9');
  water.addColorStop(0.55, '#3f8fb5');
  water.addColorStop(1, '#276b8f');
  ctx.fillStyle = water;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.radiusX, pond.radiusY, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(235, 255, 255, 0.45)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.ellipse(pond.x - 70 + i * 42, pond.y - 28 + i * 18, 34, 8, -0.15, 0.15, Math.PI - 0.2);
    ctx.stroke();
  }
}

function drawTree(ctx, tree, time) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
  ctx.beginPath();
  ctx.ellipse(tree.x + 8, tree.y + 17, tree.radius * 0.95, tree.radius * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  if (tree.wood <= 0) {
    ctx.fillStyle = '#6d4423';
    ctx.fillRect(tree.x - 7, tree.y - 4, 14, 18);
    ctx.fillStyle = '#a4713d';
    ctx.beginPath();
    ctx.ellipse(tree.x, tree.y - 5, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const sway = Math.sin(time * 0.0012 + tree.sway) * 2;
  ctx.fillStyle = '#5d3a1f';
  ctx.fillRect(tree.x - 5, tree.y - 4, 10, 25);
  ctx.fillStyle = '#244d24';
  ctx.beginPath();
  ctx.arc(tree.x + sway, tree.y - 24, tree.radius, 0, Math.PI * 2);
  ctx.arc(tree.x - tree.radius * 0.55 + sway, tree.y - 12, tree.radius * 0.68, 0, Math.PI * 2);
  ctx.arc(tree.x + tree.radius * 0.55 + sway, tree.y - 12, tree.radius * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(126, 190, 82, 0.55)';
  ctx.beginPath();
  ctx.arc(tree.x - 7 + sway, tree.y - 31, tree.radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, rock) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(rock.x + 5, rock.y + rock.radius * 0.55, rock.radius, rock.radius * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  if (rock.stone <= 0) {
    ctx.fillStyle = '#6f6a61';
    ctx.beginPath();
    ctx.ellipse(rock.x, rock.y + 4, rock.radius * 0.55, rock.radius * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.tilt);
  ctx.fillStyle = '#8b8d89';
  ctx.beginPath();
  ctx.moveTo(-rock.radius, rock.radius * 0.55);
  ctx.lineTo(-rock.radius * 0.45, -rock.radius * 0.65);
  ctx.lineTo(rock.radius * 0.35, -rock.radius * 0.82);
  ctx.lineTo(rock.radius, rock.radius * 0.25);
  ctx.lineTo(rock.radius * 0.55, rock.radius * 0.68);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-rock.radius * 0.45, -rock.radius * 0.65);
  ctx.lineTo(rock.radius * 0.35, -rock.radius * 0.82);
  ctx.lineTo(rock.radius * 0.1, -rock.radius * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, bush, time) {
  const sway = Math.sin(time * 0.0016 + bush.sway) * 1.4;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.beginPath();
  ctx.ellipse(bush.x + 4, bush.y + 11, bush.radius, bush.radius * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2f6b2e';
  ctx.beginPath();
  ctx.arc(bush.x + sway, bush.y - 5, bush.radius, 0, Math.PI * 2);
  ctx.arc(bush.x - bush.radius * 0.55 + sway, bush.y + 2, bush.radius * 0.65, 0, Math.PI * 2);
  ctx.arc(bush.x + bush.radius * 0.55 + sway, bush.y + 2, bush.radius * 0.65, 0, Math.PI * 2);
  ctx.fill();

  if (bush.berries > 0) {
    ctx.fillStyle = '#d63d4e';
    const dots = [[-8, -9], [4, -13], [10, -3], [-2, 0], [7, 6]];
    for (let i = 0; i < Math.min(dots.length, bush.berries + 2); i += 1) {
      ctx.beginPath();
      ctx.arc(bush.x + dots[i][0] + sway, bush.y + dots[i][1], 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawWorld(ctx, world, camera, time = 0) {
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  drawGrass(ctx, world, camera);
  drawPond(ctx, world.pond);

  const scenery = [
    ...world.bushes.map((item) => ({ kind: 'bush', item })),
    ...world.rocks.map((item) => ({ kind: 'rock', item })),
    ...world.trees.map((item) => ({ kind: 'tree', item })),
  ].sort((a, b) => a.item.y - b.item.y);

  for (const entry of scenery) {
    if (entry.kind === 'bush') drawBush(ctx, entry.item, time);
    if (entry.kind === 'rock') drawRock(ctx, entry.item);
    if (entry.kind === 'tree') drawTree(ctx, entry.item, time);
  }

  ctx.restore();
}
