import { generateWorld, drawWorld } from './world.js';
import { attack, craft, createPlayer, drawPlayer, eatBerry, gather, placeWall, updatePlayer } from './player.js';
import { drawCreatures, spawnHound, updateCreatures } from './creatures.js';
import { drawGameOver, drawHud } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const lightCanvas = document.createElement('canvas');
lightCanvas.width = canvas.width;
lightCanvas.height = canvas.height;
const lightCtx = lightCanvas.getContext('2d');

const keys = new Set();
const mouse = { x: canvas.width / 2, y: canvas.height / 2, down: false };
const CYCLE_SECONDS = 120;
const WORLD_SEED = 7;

let state;
let lastTimestamp = 0;

function daylightForCycle(cycleSeconds) {
  if (cycleSeconds < 65) return 1;
  if (cycleSeconds < 75) return 1 - ((cycleSeconds - 65) / 10) * 0.86;
  if (cycleSeconds < 110) return 0.14;
  return 0.14 + ((cycleSeconds - 110) / 10) * 0.86;
}

function updateCycle(gameState) {
  gameState.cycle = gameState.cycleSeconds / CYCLE_SECONDS;
  gameState.daylight = daylightForCycle(gameState.cycleSeconds);
  gameState.isNight = gameState.daylight < 0.38;
}

function createGameState() {
  const world = generateWorld(WORLD_SEED);
  const player = createPlayer(world.width / 2, world.height / 2);
  const gameState = {
    world,
    player,
    structures: [],
    creatures: [],
    camera: { x: 0, y: 0, width: canvas.width, height: canvas.height },
    day: 1,
    cycleSeconds: 18,
    cycle: 0,
    daylight: 1,
    isNight: false,
    elapsed: 0,
    message: 'Gather wood, stone, and berries before dark.',
    messageTimer: 5,
    hint: '',
    highlightCraft: false,
    gameOver: false,
    spawnTimer: 2,
    weather: { raining: false, timer: 24, duration: 0, particles: [] },
  };
  updateCycle(gameState);
  return gameState;
}

function addStagedCampfire(gameState) {
  gameState.structures.push({
    type: 'campfire',
    x: gameState.player.x + 58,
    y: gameState.player.y + 34,
    radius: 20,
    lit: true,
    fuel: 100,
  });
}

function addStagedWalls(gameState) {
  gameState.player.wallKits = 2;
  placeWall(gameState.player, gameState.player.x - 82, gameState.player.y + 58, gameState.structures);
  placeWall(gameState.player, gameState.player.x + 86, gameState.player.y + 58, gameState.structures);
}

function applyScreenshotStaging(gameState, shot) {
  if (!shot) return;

  if (shot === 'day') {
    gameState.cycleSeconds = 28;
    gameState.player.inventory = { wood: 8, stone: 5, berry: 4 };
    gameState.player.hasAxe = true;
    gameState.player.health = 92;
    gameState.player.hunger = 78;
    addStagedCampfire(gameState);
    addStagedWalls(gameState);
    gameState.message = 'Gather, craft, and prepare for night.';
  } else if (shot === 'dusk') {
    gameState.cycleSeconds = 70;
    gameState.player.inventory = { wood: 6, stone: 4, berry: 3 };
    gameState.player.hasAxe = true;
    gameState.player.health = 88;
    gameState.player.hunger = 70;
    addStagedCampfire(gameState);
    addStagedWalls(gameState);
    gameState.message = 'Dusk falls over Emberfall Hollow.';
  } else if (shot === 'night') {
    gameState.cycleSeconds = 92;
    gameState.player.inventory = { wood: 5, stone: 3, berry: 2 };
    gameState.player.hasAxe = true;
    gameState.player.health = 84;
    gameState.player.hunger = 64;
    addStagedCampfire(gameState);
    addStagedWalls(gameState);
    const firstHound = spawnHound(gameState.world, gameState.player);
    firstHound.x = gameState.player.x + 205;
    firstHound.y = gameState.player.y - 62;
    firstHound.facing = { x: -0.94, y: 0.28 };
    const secondHound = spawnHound(gameState.world, gameState.player);
    secondHound.x = gameState.player.x - 188;
    secondHound.y = gameState.player.y + 74;
    secondHound.facing = { x: 0.93, y: -0.37 };
    gameState.creatures.push(firstHound, secondHound);
    gameState.message = 'Hollow hounds circle the firelight.';
  } else if (shot === 'craft') {
    gameState.cycleSeconds = 32;
    gameState.player.inventory = { wood: 7, stone: 4, berry: 2 };
    gameState.player.health = 96;
    gameState.player.hunger = 82;
    gameState.highlightCraft = true;
    gameState.message = 'Craft a campfire before dark.';
  }

  updateCycle(gameState);
}

function updateCamera(gameState) {
  const camera = gameState.camera;
  camera.x = Math.max(0, Math.min(gameState.world.width - camera.width, gameState.player.x - camera.width / 2));
  camera.y = Math.max(0, Math.min(gameState.world.height - camera.height, gameState.player.y - camera.height / 2));
}

function resetGame() {
  state = createGameState();
  const shot = new URLSearchParams(window.location.search).get('shot');
  applyScreenshotStaging(state, shot);
  updateCamera(state);
  state.hint = currentHint(state);
}

function setMessage(text, seconds = 3) {
  state.message = text;
  state.messageTimer = seconds;
}

function nearestResourceLabel(gameState) {
  const player = gameState.player;
  const candidates = [];
  for (const tree of gameState.world.trees) {
    if (tree.wood > 0) candidates.push({ label: 'wood', item: tree, reach: tree.radius + 34 });
  }
  for (const rock of gameState.world.rocks) {
    if (rock.stone > 0) candidates.push({ label: 'stone', item: rock, reach: rock.radius + 34 });
  }
  for (const bush of gameState.world.bushes) {
    if (bush.berries > 0) candidates.push({ label: 'berries', item: bush, reach: bush.radius + 34 });
  }

  let best = null;
  for (const candidate of candidates) {
    const distance = Math.hypot(player.x - candidate.item.x, player.y - candidate.item.y);
    if (distance <= candidate.reach && (!best || distance < best.distance)) {
      best = { label: candidate.label, distance };
    }
  }
  return best ? best.label : null;
}

function currentHint(gameState) {
  if (gameState.gameOver) return 'Press R to try another dawn';
  const resource = nearestResourceLabel(gameState);
  if (resource) return `E gather ${resource}`;
  const player = gameState.player;
  const nearbyFire = gameState.structures.find((structure) => structure.type === 'campfire' && Math.hypot(player.x - structure.x, player.y - structure.y) < 78);
  if (nearbyFire && (!nearbyFire.lit || nearbyFire.fuel < 35) && player.inventory.wood > 0) return 'F feed the campfire';
  if (player.hunger < 55 && player.inventory.berry > 0) return 'Q eat a berry';
  if (player.inventory.wood >= 3 && player.inventory.stone >= 2) return '1 build a campfire';
  if (gameState.isNight) return 'Stay near firelight and watch the dark';
  return 'Explore, gather, and build before night';
}

function playerIntersectsWall(gameState) {
  const player = gameState.player;
  return gameState.structures.some((structure) => {
    if (structure.type !== 'wall' || structure.health <= 0) return false;
    return Math.abs(player.x - structure.x) < structure.width / 2 + player.radius * 0.72
      && Math.abs(player.y - structure.y) < structure.height / 2 + player.radius * 0.72;
  });
}

function handleGather() {
  const gathered = gather(state.player, state.world);
  setMessage(gathered ? `Gathered ${gathered}` : 'Nothing within reach', gathered ? 1.6 : 1.2);
}

function handleEatBerry() {
  setMessage(eatBerry(state.player) ? 'Berries restore your strength' : 'No berries to eat', 1.8);
}

function handleCraftCampfire() {
  const campfire = craft(state.player, 'campfire');
  if (campfire) {
    state.structures.push(campfire);
    setMessage('Campfire lit against the dark');
  } else {
    setMessage('Campfire needs 3 wood and 2 stone');
  }
}

function handleCraftAxe() {
  const axe = craft(state.player, 'axe');
  setMessage(axe ? 'Axe crafted' : 'Axe needs 2 wood and 1 stone');
}

function handleBuildWall() {
  const kit = craft(state.player, 'wall');
  if (!kit) {
    setMessage('Wall needs 2 wood');
    return;
  }
  const mouseWorldX = state.camera.x + mouse.x;
  const mouseWorldY = state.camera.y + mouse.y;
  const distance = Math.hypot(mouseWorldX - state.player.x, mouseWorldY - state.player.y);
  const x = distance <= 130 ? mouseWorldX : state.player.x + state.player.facing.x * 58;
  const y = distance <= 130 ? mouseWorldY : state.player.y + state.player.facing.y * 58;
  placeWall(state.player, x, y, state.structures);
  setMessage('Wall built');
}

function handleFeedFire() {
  const player = state.player;
  const campfire = state.structures.find((structure) => structure.type === 'campfire' && Math.hypot(player.x - structure.x, player.y - structure.y) < 82);
  if (campfire && player.inventory.wood > 0) {
    player.inventory.wood -= 1;
    campfire.fuel = Math.min(100, campfire.fuel + 38);
    campfire.lit = true;
    setMessage('The fire flares brighter');
  } else {
    setMessage('Stand by a campfire with wood to feed it');
  }
}

function handleAttack() {
  const target = attack(state.player, state.creatures);
  if (target) setMessage(target.health <= 0 ? 'Hound driven off' : 'Hit!', 1.2);
}

function faceMouse() {
  const mouseWorldX = state.camera.x + mouse.x;
  const mouseWorldY = state.camera.y + mouse.y;
  const dx = mouseWorldX - state.player.x;
  const dy = mouseWorldY - state.player.y;
  const length = Math.hypot(dx, dy);
  if (length > 1) state.player.facing = { x: dx / length, y: dy / length };
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === 'r' && state.gameOver) {
    resetGame();
    return;
  }
  if (state.gameOver || event.repeat) return;
  if (key === 'e') handleGather();
  else if (key === 'q') handleEatBerry();
  else if (key === ' ') handleAttack();
  else if (key === '1') handleCraftCampfire();
  else if (key === '2') handleCraftAxe();
  else if (key === '3') handleBuildWall();
  else if (key === 'f') handleFeedFire();
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
});

window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
  mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
});

canvas.addEventListener('mousedown', () => {
  mouse.down = true;
  if (!state.gameOver) {
    faceMouse();
    handleAttack();
  }
});

window.addEventListener('mouseup', () => {
  mouse.down = false;
});

function updateWeather(dt) {
  const weather = state.weather;
  if (weather.raining) {
    weather.duration -= dt;
    while (weather.particles.length < 95) {
      weather.particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * -canvas.height,
        speed: 430 + Math.random() * 190,
      });
    }
    for (const particle of weather.particles) {
      particle.y += particle.speed * dt;
      particle.x -= 85 * dt;
    }
    weather.particles = weather.particles.filter((particle) => particle.y < canvas.height + 24);
    if (weather.duration <= 0) {
      weather.raining = false;
      weather.particles = [];
      weather.timer = 24 + Math.random() * 18;
    }
  } else {
    weather.timer -= dt;
    if (weather.timer <= 0) {
      weather.raining = true;
      weather.duration = 9 + Math.random() * 5;
    }
  }
}

function updateStructures(dt) {
  for (const structure of state.structures) {
    if (structure.type === 'campfire' && structure.lit) {
      structure.fuel -= dt * (state.isNight ? 0.42 : 0.16);
      if (structure.fuel <= 0) {
        structure.fuel = 0;
        structure.lit = false;
        setMessage('A campfire has burned out');
      }
    }
  }
  state.structures = state.structures.filter((structure) => structure.type !== 'wall' || structure.health > 0);
}

function updateBushes(dt) {
  for (const bush of state.world.bushes) {
    if (bush.berries <= 0 && bush.regrow > 0) {
      bush.regrow -= dt;
      if (bush.regrow <= 0) bush.berries = 3;
    }
  }
}

function spawnNightHounds(dt) {
  if (!state.isNight) return;
  state.spawnTimer -= dt;
  const maxHounds = 2 + state.day;
  if (state.spawnTimer <= 0 && state.creatures.length < maxHounds) {
    state.creatures.push(spawnHound(state.world, state.player));
    state.spawnTimer = 5;
  }
}

function updateGame(dt) {
  if (state.gameOver) return;

  state.elapsed += dt;
  state.cycleSeconds += dt;
  if (state.cycleSeconds >= CYCLE_SECONDS) {
    state.cycleSeconds -= CYCLE_SECONDS;
    state.day += 1;
    setMessage(`Day ${state.day} dawns over the hollow`);
  }
  updateCycle(state);

  const previousX = state.player.x;
  const previousY = state.player.y;
  updatePlayer(state.player, keys, dt, state.world);
  if (playerIntersectsWall(state)) {
    state.player.x = previousX;
    state.player.y = previousY;
  }

  updateStructures(dt);
  updateBushes(dt);
  spawnNightHounds(dt);
  updateCreatures(state.creatures, state.player, state.structures, dt, state.isNight);
  state.creatures = state.creatures.filter((creature) => creature.health > 0 && (state.isNight || Math.hypot(creature.x - state.player.x, creature.y - state.player.y) < 760));
  updateWeather(dt);

  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) state.message = '';
  }

  if (!state.player.alive) state.gameOver = true;
  updateCamera(state);
  state.hint = currentHint(state);
}

function drawWall(ctx2d, wall, camera) {
  const x = wall.x - camera.x;
  const y = wall.y - camera.y;
  ctx2d.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx2d.fillRect(x - wall.width / 2 + 3, y - wall.height / 2 + 5, wall.width, wall.height);
  ctx2d.fillStyle = '#7a4a22';
  ctx2d.fillRect(x - wall.width / 2, y - wall.height / 2, wall.width, wall.height);
  ctx2d.strokeStyle = '#4a2b12';
  ctx2d.lineWidth = 2;
  ctx2d.strokeRect(x - wall.width / 2, y - wall.height / 2, wall.width, wall.height);
  ctx2d.strokeStyle = 'rgba(255, 220, 150, 0.35)';
  ctx2d.beginPath();
  if (wall.width > wall.height) {
    ctx2d.moveTo(x - wall.width / 2 + 6, y);
    ctx2d.lineTo(x + wall.width / 2 - 6, y);
  } else {
    ctx2d.moveTo(x, y - wall.height / 2 + 6);
    ctx2d.lineTo(x, y + wall.height / 2 - 6);
  }
  ctx2d.stroke();
  if (wall.health < wall.maxHealth * 0.45) {
    ctx2d.strokeStyle = 'rgba(30, 18, 8, 0.75)';
    ctx2d.beginPath();
    ctx2d.moveTo(x - 6, y - 8);
    ctx2d.lineTo(x + 2, y);
    ctx2d.lineTo(x - 3, y + 9);
    ctx2d.stroke();
  }
}

function drawCampfire(ctx2d, campfire, camera, time) {
  const x = campfire.x - camera.x;
  const y = campfire.y - camera.y;

  ctx2d.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx2d.beginPath();
  ctx2d.ellipse(x + 3, y + 13, 24, 7, 0, 0, Math.PI * 2);
  ctx2d.fill();

  ctx2d.fillStyle = '#77736a';
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    ctx2d.beginPath();
    ctx2d.arc(x + Math.cos(angle) * 18, y + Math.sin(angle) * 10, 5, 0, Math.PI * 2);
    ctx2d.fill();
  }

  ctx2d.strokeStyle = '#5d3a1f';
  ctx2d.lineWidth = 5;
  ctx2d.lineCap = 'round';
  ctx2d.beginPath();
  ctx2d.moveTo(x - 13, y + 7);
  ctx2d.lineTo(x + 12, y - 3);
  ctx2d.moveTo(x - 11, y - 3);
  ctx2d.lineTo(x + 13, y + 7);
  ctx2d.stroke();

  if (campfire.lit) {
    const flicker = Math.sin(time * 0.018) * 3 + Math.sin(time * 0.031) * 2;
    ctx2d.fillStyle = '#f2762e';
    ctx2d.beginPath();
    ctx2d.moveTo(x - 11, y + 5);
    ctx2d.quadraticCurveTo(x - 6, y - 16 + flicker, x, y - 28 + flicker);
    ctx2d.quadraticCurveTo(x + 8, y - 15 - flicker, x + 11, y + 5);
    ctx2d.quadraticCurveTo(x, y + 11, x - 11, y + 5);
    ctx2d.fill();
    ctx2d.fillStyle = '#ffd166';
    ctx2d.beginPath();
    ctx2d.moveTo(x - 6, y + 5);
    ctx2d.quadraticCurveTo(x, y - 12 - flicker, x + 6, y + 5);
    ctx2d.quadraticCurveTo(x, y + 9, x - 6, y + 5);
    ctx2d.fill();
  } else {
    ctx2d.fillStyle = '#3d3833';
    ctx2d.beginPath();
    ctx2d.ellipse(x, y + 2, 12, 5, 0, 0, Math.PI * 2);
    ctx2d.fill();
  }
}

function drawStructures(time) {
  const ordered = [...state.structures].sort((a, b) => a.y - b.y);
  for (const structure of ordered) {
    if (structure.type === 'wall') drawWall(ctx, structure, state.camera);
    if (structure.type === 'campfire') drawCampfire(ctx, structure, state.camera, time);
  }
}

function cutLightHole(x, y, radius) {
  const gradient = lightCtx.createRadialGradient(x, y, 8, x, y, radius);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
  gradient.addColorStop(0.62, 'rgba(0, 0, 0, 0.72)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  lightCtx.fillStyle = gradient;
  lightCtx.beginPath();
  lightCtx.arc(x, y, radius, 0, Math.PI * 2);
  lightCtx.fill();
}

function drawDarkness() {
  if (state.daylight > 0.97) return;
  const darkness = Math.min(0.86, 0.18 + (1 - state.daylight) * 0.78);
  lightCtx.clearRect(0, 0, canvas.width, canvas.height);
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.fillStyle = `rgba(4, 7, 24, ${darkness})`;
  lightCtx.fillRect(0, 0, canvas.width, canvas.height);
  lightCtx.globalCompositeOperation = 'destination-out';
  cutLightHole(state.player.x - state.camera.x, state.player.y - state.camera.y, 195);
  for (const structure of state.structures) {
    if (structure.type === 'campfire' && structure.lit) {
      cutLightHole(structure.x - state.camera.x, structure.y - state.camera.y, 245);
    }
  }
  ctx.drawImage(lightCanvas, 0, 0);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const structure of state.structures) {
    if (structure.type === 'campfire' && structure.lit) {
      const x = structure.x - state.camera.x;
      const y = structure.y - state.camera.y;
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 150);
      glow.addColorStop(0, 'rgba(255, 150, 45, 0.24)');
      glow.addColorStop(1, 'rgba(255, 150, 45, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 150, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSunsetTint() {
  if (state.cycleSeconds < 58 || state.cycleSeconds > 82) return;
  const peak = 1 - Math.abs(state.cycleSeconds - 70) / 12;
  ctx.fillStyle = `rgba(255, 112, 38, ${Math.max(0, peak) * 0.16})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawRain() {
  if (!state.weather.raining) return;
  ctx.strokeStyle = 'rgba(190, 225, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const particle of state.weather.particles) {
    ctx.moveTo(particle.x, particle.y);
    ctx.lineTo(particle.x - 5, particle.y + 15);
  }
  ctx.stroke();
}

function drawFireflies(timestamp) {
  if (!state.isNight) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i += 1) {
    const driftX = Math.sin(timestamp * 0.00035 + i * 2.17) * 34;
    const driftY = Math.cos(timestamp * 0.00028 + i * 1.63) * 24;
    const baseX = ((i * 173) % canvas.width) + driftX;
    const baseY = 70 + ((i * 97) % (canvas.height - 150)) + driftY;
    const pulse = 0.45 + 0.55 * Math.abs(Math.sin(timestamp * 0.0016 + i));
    ctx.fillStyle = `rgba(255, 224, 117, ${0.22 + pulse * 0.42})`;
    ctx.beginPath();
    ctx.arc(baseX, baseY, 2.2 + pulse * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVignette() {
  const gradient = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    canvas.height * 0.34,
    canvas.width / 2,
    canvas.height / 2,
    canvas.height * 0.78,
  );
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawGame(timestamp) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawWorld(ctx, state.world, state.camera, timestamp);
  drawStructures(timestamp);
  drawCreatures(ctx, state.creatures, state.camera);
  drawPlayer(ctx, state.player, state.camera);
  drawSunsetTint();
  drawDarkness();
  drawFireflies(timestamp);
  drawRain();
  drawVignette();
  drawHud(ctx, state);
  if (state.gameOver) drawGameOver(ctx, state.day);
}

function gameLoop(timestamp) {
  const dt = lastTimestamp ? Math.min(0.033, (timestamp - lastTimestamp) / 1000) : 0;
  lastTimestamp = timestamp;
  updateGame(dt);
  drawGame(timestamp);
  requestAnimationFrame(gameLoop);
}

resetGame();
requestAnimationFrame(gameLoop);
