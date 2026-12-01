function roundedPanel(ctx, x, y, width, height, radius = 10) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBar(ctx, x, y, width, label, value, maxValue, color) {
  ctx.fillStyle = 'rgba(12, 14, 10, 0.72)';
  roundedPanel(ctx, x, y, width, 30, 8);
  ctx.fill();

  ctx.fillStyle = '#f3e8cf';
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 10, y + 15);

  const barX = x + 76;
  const barWidth = width - 122;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  roundedPanel(ctx, barX, y + 8, barWidth, 14, 6);
  ctx.fill();

  ctx.fillStyle = color;
  roundedPanel(ctx, barX, y + 8, Math.max(0, barWidth * (value / maxValue)), 14, 6);
  ctx.fill();

  ctx.fillStyle = '#fff4d6';
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(value)), x + width - 10, y + 15);
}

function drawClock(ctx, state) {
  const width = ctx.canvas.width;
  const centerX = width / 2;
  const y = 18;

  ctx.fillStyle = 'rgba(12, 14, 10, 0.72)';
  roundedPanel(ctx, centerX - 118, y, 236, 58, 12);
  ctx.fill();

  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Day ${state.day}`, centerX, y + 18);

  ctx.strokeStyle = 'rgba(255, 244, 214, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(centerX, y + 48, 42, Math.PI, Math.PI * 2);
  ctx.stroke();

  const angle = Math.PI + state.cycle * Math.PI;
  const orbX = centerX + Math.cos(angle) * 42;
  const orbY = y + 48 + Math.sin(angle) * 42;
  ctx.fillStyle = state.isNight ? '#dfe9ff' : '#ffcf4d';
  ctx.beginPath();
  ctx.arc(orbX, orbY, state.isNight ? 7 : 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f3e8cf';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(state.isNight ? 'Night' : 'Daylight', centerX, y + 43);
}

function drawWoodIcon(ctx, x, y) {
  ctx.fillStyle = '#8a5527';
  ctx.fillRect(x - 13, y - 4, 26, 8);
  ctx.fillStyle = '#c68a45';
  ctx.beginPath();
  ctx.ellipse(x + 13, y, 4, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawStoneIcon(ctx, x, y) {
  ctx.fillStyle = '#9a9d98';
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 7);
  ctx.lineTo(x - 5, y - 8);
  ctx.lineTo(x + 8, y - 6);
  ctx.lineTo(x + 13, y + 5);
  ctx.lineTo(x + 3, y + 9);
  ctx.closePath();
  ctx.fill();
}

function drawBerryIcon(ctx, x, y) {
  ctx.fillStyle = '#2f6b2e';
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d63d4e';
  ctx.beginPath();
  ctx.arc(x - 4, y - 3, 3, 0, Math.PI * 2);
  ctx.arc(x + 4, y - 1, 3, 0, Math.PI * 2);
  ctx.arc(x, y + 5, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawAxeIcon(ctx, x, y) {
  ctx.strokeStyle = '#8a5527';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 10);
  ctx.lineTo(x + 7, y - 8);
  ctx.stroke();
  ctx.fillStyle = '#c9ced1';
  ctx.beginPath();
  ctx.moveTo(x + 2, y - 12);
  ctx.lineTo(x + 14, y - 7);
  ctx.lineTo(x + 5, y - 1);
  ctx.closePath();
  ctx.fill();
}

function drawInventorySlot(ctx, x, y, label, count, drawIcon) {
  ctx.fillStyle = 'rgba(20, 17, 12, 0.82)';
  roundedPanel(ctx, x, y, 76, 58, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  drawIcon(ctx, x + 38, y + 21);
  ctx.fillStyle = '#f3e8cf';
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${label} ${count}`, x + 38, y + 46);
}

function drawInventory(ctx, state) {
  const player = state.player;
  const slots = [
    { label: 'Wood', count: player.inventory.wood, icon: drawWoodIcon },
    { label: 'Stone', count: player.inventory.stone, icon: drawStoneIcon },
    { label: 'Berry', count: player.inventory.berry, icon: drawBerryIcon },
    { label: 'Axe', count: player.hasAxe ? 1 : 0, icon: drawAxeIcon },
  ];
  const slotWidth = 76;
  const gap = 8;
  const totalWidth = slots.length * slotWidth + (slots.length - 1) * gap;
  const startX = (ctx.canvas.width - totalWidth) / 2;
  const y = ctx.canvas.height - 72;
  slots.forEach((slot, index) => {
    drawInventorySlot(ctx, startX + index * (slotWidth + gap), y, slot.label, slot.count, slot.icon);
  });
}

function drawCraftingHints(ctx, state) {
  const x = ctx.canvas.width - 238;
  const y = ctx.canvas.height - 132;
  ctx.fillStyle = state.highlightCraft ? 'rgba(92, 55, 18, 0.92)' : 'rgba(12, 14, 10, 0.74)';
  roundedPanel(ctx, x, y, 220, 114, 11);
  ctx.fill();
  if (state.highlightCraft) {
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Craft', x + 14, y + 18);

  ctx.fillStyle = '#f3e8cf';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('1 Campfire · 3 wood + 2 stone', x + 14, y + 43);
  ctx.fillText('2 Axe · 2 wood + 1 stone', x + 14, y + 66);
  ctx.fillText('3 Wall · 2 wood', x + 14, y + 89);
}

export function drawHud(ctx, state) {
  const player = state.player;
  drawBar(ctx, 18, 18, 268, 'Health', player.health, player.maxHealth, '#d64545');
  drawBar(ctx, 18, 56, 268, 'Hunger', player.hunger, player.maxHunger, '#e58a2e');
  drawClock(ctx, state);

  if (state.message) {
    ctx.fillStyle = 'rgba(12, 14, 10, 0.68)';
    roundedPanel(ctx, ctx.canvas.width / 2 - 260, 88, 520, 34, 10);
    ctx.fill();
    ctx.fillStyle = '#fff4d6';
    ctx.font = '600 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.message, ctx.canvas.width / 2, 105);
  }

  drawCraftingHints(ctx, state);
  drawInventory(ctx, state);

  if (state.hint) {
    ctx.fillStyle = 'rgba(12, 14, 10, 0.76)';
    roundedPanel(ctx, ctx.canvas.width / 2 - 190, ctx.canvas.height - 112, 380, 30, 9);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '600 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.hint, ctx.canvas.width / 2, ctx.canvas.height - 97);
  }
}

export function drawGameOver(ctx, days) {
  ctx.fillStyle = 'rgba(5, 6, 12, 0.78)';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('The Hollow Claims You', ctx.canvas.width / 2, ctx.canvas.height / 2 - 58);

  ctx.fillStyle = '#f3e8cf';
  ctx.font = '22px Georgia, serif';
  ctx.fillText(`Days survived: ${days}`, ctx.canvas.width / 2, ctx.canvas.height / 2 - 8);

  ctx.font = '17px Georgia, serif';
  ctx.fillText('Press R to try another dawn', ctx.canvas.width / 2, ctx.canvas.height / 2 + 34);
}
