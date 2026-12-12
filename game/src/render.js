// Rendering: the whole maze stays readable, lantern light brightens the cells
// near the explorer, and the side panel map fills in as cells are explored.
import { VIEW, PALETTE, KEY_COLOURS } from "./config.js";
import { exploredPercent, keysHeld, shardsHeld } from "./world.js";

const BOARD = { x: 36, y: 92, width: 840, height: 672 };
const PANEL = { x: 900, y: 92, width: 344, height: 672 };

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function text(ctx, value, x, y, size, colour, align, weight) {
  ctx.fillStyle = colour;
  ctx.font = (weight || 600) + " " + size + "px Georgia, 'Times New Roman', serif";
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

function cellSize(run) {
  return Math.min(BOARD.width / run.maze.cols, BOARD.height / run.maze.rows);
}

function boardOrigin(run) {
  const size = cellSize(run);
  return {
    size,
    x: BOARD.x + (BOARD.width - size * run.maze.cols) / 2,
    y: BOARD.y + (BOARD.height - size * run.maze.rows) / 2,
  };
}

function drawBackdrop(ctx, now) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, "#0a1c2c");
  gradient.addColorStop(0.55, PALETTE.deep);
  gradient.addColorStop(1, "#04101c");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Slow drifting motes, like plankton in dark water.
  ctx.fillStyle = "rgba(140, 230, 210, 0.35)";
  for (let i = 0; i < 70; i += 1) {
    const x = ((i * 173) % VIEW.width) + Math.sin(now / 2400 + i) * 9;
    const y = ((i * 97) % VIEW.height) + Math.cos(now / 3100 + i * 1.7) * 7;
    ctx.beginPath();
    ctx.arc(x, y, i % 5 === 0 ? 2 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHeader(ctx, run) {
  text(ctx, "TIDEGLASS MAZE", 36, 42, 38, PALETTE.sand, "left", 800);
  text(ctx, "Level " + (run.levelIndex + 1) + " · " + run.level.name, 430, 44, 24, PALETTE.muted, "left", 600);
  const minutes = Math.floor(Math.max(0, run.timeLeft) / 60);
  const seconds = Math.floor(Math.max(0, run.timeLeft) % 60);
  const clock = minutes + ":" + String(seconds).padStart(2, "0");
  const urgent = run.timeLeft < 30 && run.screen === "play";
  text(ctx, "TIME " + clock, 1244, 42, 34, urgent ? PALETTE.thorn : PALETTE.exit, "right", 800);
}

function drawFloorAndFog(ctx, run, origin) {
  const { size } = origin;
  const player = run.player;
  for (const cell of run.maze.cells) {
    const x = origin.x + cell.x * size;
    const y = origin.y + cell.y * size;
    ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
    ctx.fillRect(x, y, size + 0.5, size + 0.5);
    const dx = cell.x - player.px;
    const dy = cell.y - player.py;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const explored = run.explored.has(cell.x + "," + cell.y);
    if (distance > run.level.fog) {
      ctx.fillStyle = explored ? "rgba(3, 12, 22, 0.52)" : "rgba(3, 10, 20, 0.78)";
      ctx.fillRect(x, y, size + 0.5, size + 0.5);
    } else if (distance > run.level.fog - 1.6) {
      ctx.fillStyle = "rgba(3, 12, 22, 0.28)";
      ctx.fillRect(x, y, size + 0.5, size + 0.5);
    }
  }
  // The walked trail: small sand dots that prove where the run has been.
  ctx.fillStyle = "rgba(242, 212, 146, 0.55)";
  for (const cell of run.trail) {
    ctx.beginPath();
    ctx.arc(origin.x + (cell.x + 0.5) * size, origin.y + (cell.y + 0.5) * size, Math.max(2, size * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWalls(ctx, run, origin) {
  const { size } = origin;
  ctx.lineCap = "round";
  for (const cell of run.maze.cells) {
    const x = origin.x + cell.x * size;
    const y = origin.y + cell.y * size;
    const explored = run.explored.has(cell.x + "," + cell.y);
    ctx.strokeStyle = explored ? PALETTE.wallTop : "rgba(42, 107, 122, 0.45)";
    ctx.lineWidth = Math.max(3, size * 0.2);
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + size, y); }
    if (cell.walls.s) { ctx.moveTo(x, y + size); ctx.lineTo(x + size, y + size); }
    if (cell.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + size); }
    if (cell.walls.e) { ctx.moveTo(x + size, y); ctx.lineTo(x + size, y + size); }
    ctx.stroke();
    ctx.strokeStyle = explored ? "rgba(87, 200, 180, 0.65)" : "rgba(87, 200, 180, 0.18)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(x, y - 1); ctx.lineTo(x + size, y - 1); }
    if (cell.walls.w) { ctx.moveTo(x - 1, y); ctx.lineTo(x - 1, y + size); }
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.wallEdge;
  ctx.lineWidth = 3;
  ctx.strokeRect(origin.x, origin.y, size * run.maze.cols, size * run.maze.rows);
}

function drawStar(ctx, cx, cy, radius, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawKeyIcon(ctx, cx, cy, radius, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2.5, radius * 0.34);
  ctx.beginPath();
  ctx.arc(cx - radius * 0.35, cy, radius * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + radius * 0.15, cy);
  ctx.lineTo(cx + radius * 1.15, cy);
  ctx.moveTo(cx + radius * 0.8, cy);
  ctx.lineTo(cx + radius * 0.8, cy + radius * 0.55);
  ctx.moveTo(cx + radius * 1.15, cy);
  ctx.lineTo(cx + radius * 1.15, cy + radius * 0.7);
  ctx.stroke();
}

function drawItems(ctx, run, origin, now) {
  const { size } = origin;
  const centre = (cell) => ({
    x: origin.x + (cell.x + 0.5) * size,
    y: origin.y + (cell.y + 0.5) * size,
  });
  for (const keyName of run.thornCells) {
    const [x, y] = keyName.split(",").map(Number);
    if (!run.explored.has(keyName)) continue;
    const c = centre({ x, y });
    ctx.strokeStyle = PALETTE.thorn;
    ctx.lineWidth = 2.4;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(c.x + i * size * 0.22 - size * 0.14, c.y + size * 0.28);
      ctx.lineTo(c.x + i * size * 0.22, c.y - size * 0.3);
      ctx.lineTo(c.x + i * size * 0.22 + size * 0.14, c.y + size * 0.28);
      ctx.stroke();
    }
  }
  for (const shard of run.shards) {
    if (shard.taken || !run.explored.has(shard.cell.x + "," + shard.cell.y)) continue;
    const c = centre(shard.cell);
    const bob = Math.sin(now / 420 + shard.cell.x) * 2;
    drawStar(ctx, c.x, c.y + bob, size * 0.3, PALETTE.shard);
  }
  for (const gate of run.gates) {
    const c = centre(gate.cell);
    const colour = KEY_COLOURS[gate.colour];
    if (gate.open) {
      ctx.strokeStyle = colour.fill;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(c.x - size * 0.42, c.y - size * 0.42, size * 0.84, size * 0.84);
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = colour.dark;
      roundRect(ctx, c.x - size * 0.44, c.y - size * 0.44, size * 0.88, size * 0.88, 5);
      ctx.fill();
      ctx.strokeStyle = colour.fill;
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(c.x + i * size * 0.24, c.y - size * 0.4);
        ctx.lineTo(c.x + i * size * 0.24, c.y + size * 0.4);
        ctx.stroke();
      }
      drawKeyIcon(ctx, c.x, c.y, size * 0.24, "#ffffff");
    }
  }
  for (const key of run.keys) {
    if (key.taken) continue;
    const c = centre(key.cell);
    const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, size * 0.85);
    glow.addColorStop(0, KEY_COLOURS[key.colour].fill);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 0.4 + Math.sin(now / 300) * 0.12;
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - size, c.y - size, size * 2, size * 2);
    ctx.globalAlpha = 1;
    drawKeyIcon(ctx, c.x, c.y, size * 0.34, KEY_COLOURS[key.colour].fill);
  }
  // Exit portal: always marked, so the goal is worth finding from anywhere.
  const exit = centre(run.exit);
  const pulse = 1 + Math.sin(now / 280) * 0.08;
  const glow = ctx.createRadialGradient(exit.x, exit.y, 2, exit.x, exit.y, size * 1.25);
  glow.addColorStop(0, "rgba(95, 242, 200, 0.95)");
  glow.addColorStop(0.45, "rgba(95, 242, 200, 0.35)");
  glow.addColorStop(1, "rgba(95, 242, 200, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(exit.x - size * 1.3, exit.y - size * 1.3, size * 2.6, size * 2.6);
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(exit.x, exit.y, size * 0.34 * pulse, size * 0.44 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(exit.x, exit.y, size * 0.17, size * 0.27 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  const exitLabelY = run.exit.y < 2 ? exit.y + size * 0.78 : exit.y - size * 0.72;
  text(ctx, "EXIT", exit.x, exitLabelY, Math.max(13, size * 0.42), PALETTE.exit, "center", 800);
  const start = centre(run.start);
  text(ctx, "START", start.x + size * 0.4, start.y - size * 0.72, Math.max(11, size * 0.34), PALETTE.sand, "center", 800);
}

function drawPlayer(ctx, run, origin, now) {
  const { size } = origin;
  const cx = origin.x + (run.player.px + 0.5) * size;
  const cy = origin.y + (run.player.py + 0.5) * size;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * run.level.fog * 0.72);
  glow.addColorStop(0, "rgba(255, 220, 150, 0.34)");
  glow.addColorStop(1, "rgba(255, 220, 150, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - size * 5, cy - size * 5, size * 10, size * 10);
  const bob = run.player.moving ? Math.abs(Math.sin(now / 90)) * 2.4 : Math.sin(now / 500) * 1.2;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.34, size * 0.3, size * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak, hood, and the little lantern that lights the fog.
  ctx.fillStyle = PALETTE.cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.42 - bob);
  ctx.quadraticCurveTo(cx + size * 0.36, cy - size * 0.05 - bob, cx + size * 0.3, cy + size * 0.36);
  ctx.lineTo(cx - size * 0.3, cy + size * 0.36);
  ctx.quadraticCurveTo(cx - size * 0.36, cy - size * 0.05 - bob, cx, cy - size * 0.42 - bob);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.2 - bob, size * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#263238";
  ctx.beginPath();
  ctx.arc(cx + run.player.facing * size * 0.07, cy - size * 0.22 - bob, size * 0.045, 0, Math.PI * 2);
  ctx.fill();
  const lanternX = cx + run.player.facing * size * 0.42;
  const lanternY = cy + size * 0.08 - bob;
  ctx.strokeStyle = "#8a5a00";
  ctx.lineWidth = 2;
  ctx.strokeRect(lanternX - size * 0.11, lanternY - size * 0.14, size * 0.22, size * 0.28);
  ctx.fillStyle = "#ffe9a3";
  ctx.fillRect(lanternX - size * 0.07, lanternY - size * 0.09, size * 0.14, size * 0.18);
}

function drawMinimap(ctx, run, x, y, width, height) {
  text(ctx, "EXPLORED MAP", x, y - 16, 19, PALETTE.sand, "left", 800);
  text(ctx, exploredPercent(run) + "% filled", x + width, y - 16, 19, PALETTE.exit, "right", 800);
  ctx.fillStyle = "#081826";
  roundRect(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const size = Math.min(width / run.maze.cols, height / run.maze.rows);
  const ox = x + (width - size * run.maze.cols) / 2;
  const oy = y + (height - size * run.maze.rows) / 2;
  for (const cell of run.maze.cells) {
    if (!run.explored.has(cell.x + "," + cell.y)) continue;
    ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? "#2a6b7a" : "#256173";
    ctx.fillRect(ox + cell.x * size, oy + cell.y * size, size - 0.6, size - 0.6);
  }
  ctx.fillStyle = "rgba(242, 212, 146, 0.9)";
  for (const cell of run.trail) {
    ctx.fillRect(ox + (cell.x + 0.32) * size, oy + (cell.y + 0.32) * size, size * 0.36, size * 0.36);
  }
  const dot = (cell, colour, radius) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cell.x + 0.5) * size, oy + (cell.y + 0.5) * size, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const key of run.keys) if (!key.taken) dot(key.cell, KEY_COLOURS[key.colour].fill, 5);
  dot(run.exit, PALETTE.exit, 6);
  dot(run.player.cell, "#ffffff", 5.5);
  ctx.strokeStyle = PALETTE.cloak;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ox + (run.player.cell.x + 0.5) * size, oy + (run.player.cell.y + 0.5) * size, 8, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPanel(ctx, run) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const x = PANEL.x + 24;
  const width = PANEL.width - 48;
  text(ctx, "THE RUN", x, PANEL.y + 34, 22, PALETTE.sand, "left", 800);
  const rows = [
    ["Steps counted", String(run.steps)],
    ["Score", String(run.score)],
    ["Star shards", shardsHeld(run) + " / " + run.shards.length],
    ["Wall bumps", String(run.bumps)],
  ];
  rows.forEach(([label, value], index) => {
    const y = PANEL.y + 74 + index * 36;
    text(ctx, label, x, y, 21, PALETTE.muted, "left", 600);
    text(ctx, value, x + width, y, 24, PALETTE.ink, "right", 800);
  });
  text(ctx, "Keys", x, PANEL.y + 232, 21, PALETTE.muted, "left", 600);
  run.keys.forEach((key, index) => {
    const colour = key.taken ? KEY_COLOURS[key.colour].fill : "rgba(159,195,201,0.4)";
    drawKeyIcon(ctx, x + 84 + index * 54, PANEL.y + 232, 14, colour);
  });
  text(ctx, keysHeld(run) + " held", x + width, PANEL.y + 232, 20, PALETTE.ink, "right", 700);
  drawMinimap(ctx, run, x, PANEL.y + 286, width, 196);
  // Wrap the objective message to the panel width, at most two lines.
  const words = run.message.split(" ");
  const lines = [""];
  ctx.font = "700 19px Georgia, 'Times New Roman', serif";
  for (const word of words) {
    const trial = lines[lines.length - 1] ? lines[lines.length - 1] + " " + word : word;
    if (ctx.measureText(trial).width > width && lines.length < 2) lines.push(word);
    else lines[lines.length - 1] = trial;
  }
  lines.forEach((line, index) => {
    text(ctx, line, x + width / 2, PANEL.y + 508 + index * 24, 19, PALETTE.sand, "center", 700);
  });
  const controls = [
    "Arrows / WASD — move",
    "Click a cell — walk there",
    "Shift — sprint · P — pause",
    "R — restart · M — mute",
  ];
  controls.forEach((line, index) => {
    text(ctx, line, x, PANEL.y + 556 + index * 29, 19, PALETTE.muted, "left", 600);
  });
}

function drawOverlay(ctx, run) {
  if (run.screen === "play") return;
  ctx.fillStyle = "rgba(4, 14, 24, 0.58)";
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  const cx = BOARD.x + BOARD.width / 2;
  const cy = BOARD.y + BOARD.height / 2;
  ctx.fillStyle = "rgba(9, 29, 43, 0.94)";
  roundRect(ctx, cx - 330, cy - 190, 660, 380, 22);
  ctx.fill();
  ctx.strokeStyle = PALETTE.wallEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  if (run.screen === "title") {
    text(ctx, "TIDEGLASS MAZE", cx, cy - 128, 52, PALETTE.sand, "center", 800);
    text(ctx, "Carry the lantern. Fill the map. Beat the tide.", cx, cy - 76, 25, PALETTE.ink, "center", 600);
    const lines = [
      "Explore the maze — your map fills as you go.",
      "Collect each coloured key to open its gate.",
      "Grab star shards, dodge thorns (-8 seconds),",
      "and reach the glowing EXIT before time runs out.",
    ];
    lines.forEach((line, index) => text(ctx, line, cx, cy - 22 + index * 36, 24, PALETTE.muted, "center", 600));
    text(ctx, "Press ENTER or click to start", cx, cy + 140, 30, PALETTE.exit, "center", 800);
  } else if (run.screen === "won") {
    text(ctx, "YOU FOUND THE WAY OUT", cx, cy - 128, 44, PALETTE.exit, "center", 800);
    text(ctx, "Level " + (run.levelIndex + 1) + " · " + run.level.name + " cleared", cx, cy - 76, 27, PALETTE.ink, "center", 700);
    const stats = [
      "Time left  " + Math.ceil(run.timeLeft) + "s      Steps  " + run.steps,
      "Map filled  " + exploredPercent(run) + "%      Shards  " + shardsHeld(run) + " / " + run.shards.length,
      "Final score  " + run.finalScore,
    ];
    stats.forEach((line, index) => text(ctx, line, cx, cy - 14 + index * 42, 27, PALETTE.sand, "center", 700));
    text(ctx, run.levelIndex + 1 < 4 ? "Press ENTER for the next maze" : "Press ENTER to play again", cx, cy + 142, 29, PALETTE.exit, "center", 800);
  } else if (run.screen === "lost") {
    text(ctx, "THE TIDE CAME IN", cx, cy - 120, 48, PALETTE.thorn, "center", 800);
    text(ctx, "Out of time on " + run.level.name + ".", cx, cy - 62, 27, PALETTE.ink, "center", 700);
    text(ctx, "Steps " + run.steps + " · Map " + exploredPercent(run) + "% · Score " + run.score, cx, cy + 4, 27, PALETTE.sand, "center", 700);
    text(ctx, "Press ENTER or R to try again", cx, cy + 118, 29, PALETTE.exit, "center", 800);
  } else if (run.screen === "paused") {
    text(ctx, "PAUSED", cx, cy - 40, 52, PALETTE.sand, "center", 800);
    text(ctx, "Press P or ENTER to keep exploring", cx, cy + 30, 27, PALETTE.ink, "center", 600);
  }
}

export function drawGame(ctx, run, now) {
  drawBackdrop(ctx, now);
  drawHeader(ctx, run);
  ctx.fillStyle = "rgba(8, 24, 38, 0.9)";
  roundRect(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.width + 16, BOARD.height + 16, 16);
  ctx.fill();
  const origin = boardOrigin(run);
  drawFloorAndFog(ctx, run, origin);
  drawItems(ctx, run, origin, now);
  drawWalls(ctx, run, origin);
  drawPlayer(ctx, run, origin, now);
  drawPanel(ctx, run);
  drawOverlay(ctx, run);
  if (run.flash > 0) {
    ctx.fillStyle = "rgba(255, 93, 122," + Math.min(0.28, run.flash) + ")";
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

export function boardCellAt(run, px, py) {
  const origin = boardOrigin(run);
  const x = Math.floor((px - origin.x) / origin.size);
  const y = Math.floor((py - origin.y) / origin.size);
  return run.maze.at(x, y);
}
