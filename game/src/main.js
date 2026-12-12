// Tideglass Maze: game loop, keyboard and mouse input, movement, pickups,
// the countdown, and deterministic screenshot scenes behind ?shot=.
import { VIEW, STEP_SECONDS, SPRINT_SECONDS, KEY_COLOURS } from "./config.js";
import { createRun, revealAround, exploredPercent } from "./world.js";
import { drawGame, boardCellAt } from "./render.js";
import { pathBetween } from "./maze.js";
import * as sound from "./audio.js";

const canvas = document.getElementById("game");
const status = document.getElementById("status");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 20261212);

let run = createRun(0, seed);
let held = new Set();
let clickPath = [];
let lastTime = performance.now();

function announce(message) {
  run.message = message;
  status.textContent = message;
}

function startLevel(levelIndex) {
  run = createRun(levelIndex, seed);
  clickPath = [];
  revealAround(run);
  run.screen = "play";
  announce("Find the " + KEY_COLOURS[0].name + " key, then reach the EXIT.");
}

function gateAt(cell) {
  return run.gates.find((gate) => gate.cell === cell);
}

function enterCell(cell) {
  run.player.cell = cell;
  run.player.px = cell.x;
  run.player.py = cell.y;
  run.steps += 1;
  if (!run.trail.includes(cell)) run.trail.push(cell);
  revealAround(run);
  for (const key of run.keys) {
    if (!key.taken && key.cell === cell) {
      key.taken = true;
      run.score += 250;
      sound.playKey();
      announce("Got the " + KEY_COLOURS[key.colour].name + " key. Its gate will open.");
    }
  }
  for (const shard of run.shards) {
    if (!shard.taken && shard.cell === cell) {
      shard.taken = true;
      run.score += 100;
      sound.playShard();
      announce("Star shard collected. +100");
    }
  }
  const thornKey = cell.x + "," + cell.y;
  if (run.thornCells.has(thornKey)) {
    run.thornCells.delete(thornKey);
    run.timeLeft = Math.max(0, run.timeLeft - 8);
    run.flash = 0.28;
    sound.playThorn();
    announce("Thorns! The tide steals 8 seconds.");
  }
  if (cell === run.exit) finishLevel();
}

function finishLevel() {
  run.screen = "won";
  run.won = true;
  run.finalScore = run.score + Math.ceil(run.timeLeft) * 10 + exploredPercent(run) * 5;
  sound.playWin();
  announce("You found the way out.");
}

function tryStep(dx, dy, sprinting) {
  if (run.screen !== "play" || run.player.moving) return false;
  const from = run.player.cell;
  if (dx !== 0) run.player.facing = dx;
  const wall = dx === 1 ? "e" : dx === -1 ? "w" : dy === 1 ? "s" : "n";
  const target = run.maze.at(from.x + dx, from.y + dy);
  if (!target || from.walls[wall]) {
    run.bumps += 1;
    sound.playBump();
    return false;
  }
  const gate = gateAt(target);
  if (gate && !gate.open) {
    const key = run.keys.find((item) => item.colour === gate.colour);
    if (key && key.taken) {
      gate.open = true;
      run.score += 150;
      sound.playGate();
      announce("The " + KEY_COLOURS[gate.colour].name + " gate swings open.");
    } else {
      run.bumps += 1;
      sound.playBump();
      announce("Locked. Find the " + KEY_COLOURS[gate.colour].name + " key first.");
      return false;
    }
  }
  run.player.moving = {
    from,
    to: target,
    t: 0,
    duration: sprinting ? SPRINT_SECONDS : STEP_SECONDS,
  };
  sound.playStep();
  return true;
}

function update(dt) {
  if (run.flash > 0) run.flash = Math.max(0, run.flash - dt * 0.8);
  if (run.screen !== "play") return;
  run.elapsed += dt;
  run.timeLeft -= dt;
  if (run.timeLeft <= 0) {
    run.timeLeft = 0;
    run.screen = "lost";
    sound.playLose();
    announce("The tide came in.");
    return;
  }
  const moving = run.player.moving;
  if (moving) {
    moving.t += dt / moving.duration;
    const t = Math.min(1, moving.t);
    run.player.px = moving.from.x + (moving.to.x - moving.from.x) * t;
    run.player.py = moving.from.y + (moving.to.y - moving.from.y) * t;
    if (t >= 1) {
      run.player.moving = null;
      enterCell(moving.to);
    }
    return;
  }
  const sprinting = held.has("shift");
  if (clickPath.length > 0) {
    const next = clickPath[0];
    if (tryStep(next.x - run.player.cell.x, next.y - run.player.cell.y, sprinting)) clickPath.shift();
    else clickPath = [];
    return;
  }
  if (held.has("left")) tryStep(-1, 0, sprinting);
  else if (held.has("right")) tryStep(1, 0, sprinting);
  else if (held.has("up")) tryStep(0, -1, sprinting);
  else if (held.has("down")) tryStep(0, 1, sprinting);
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * window.devicePixelRatio);
  canvas.height = Math.round(VIEW.height * scale * window.devicePixelRatio);
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  drawGame(ctx, run, now);
  requestAnimationFrame(frame);
}

const KEYMAP = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ShiftLeft: "shift", ShiftRight: "shift",
};

window.addEventListener("keydown", (event) => {
  if (KEYMAP[event.code]) {
    held.add(KEYMAP[event.code]);
    clickPath = [];
    event.preventDefault();
  }
  if (event.code === "Enter" || event.code === "Space") {
    if (run.screen === "title") startLevel(0);
    else if (run.screen === "won") startLevel(run.levelIndex + 1 < 4 ? run.levelIndex + 1 : 0);
    else if (run.screen === "lost") startLevel(run.levelIndex);
    else if (run.screen === "paused") run.screen = "play";
    event.preventDefault();
  }
  if (event.code === "KeyP" && (run.screen === "play" || run.screen === "paused")) {
    run.screen = run.screen === "play" ? "paused" : "play";
  }
  if (event.code === "KeyR") startLevel(run.levelIndex);
  if (event.code === "KeyM") {
    sound.setMuted(!sound.isMuted());
    announce(sound.isMuted() ? "Sound off." : "Sound on.");
  }
});
window.addEventListener("keyup", (event) => {
  if (KEYMAP[event.code]) held.delete(KEYMAP[event.code]);
});

canvas.addEventListener("pointerdown", (event) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * VIEW.width;
  const py = ((event.clientY - rect.top) / rect.height) * VIEW.height;
  if (run.screen === "title") { startLevel(0); return; }
  if (run.screen === "won") { startLevel(run.levelIndex + 1 < 4 ? run.levelIndex + 1 : 0); return; }
  if (run.screen === "lost") { startLevel(run.levelIndex); return; }
  if (run.screen !== "play") return;
  const target = boardCellAt(run, px, py);
  if (!target) return;
  const blocked = (cell) => {
    const gate = gateAt(cell);
    if (!gate || gate.open) return false;
    const key = run.keys.find((item) => item.colour === gate.colour);
    return !(key && key.taken);
  };
  const path = pathBetween(run.maze, run.player.cell, target, blocked);
  if (path && path.length > 1) {
    clickPath = path.slice(1);
    announce("Walking the clicked route. Any key takes over.");
  } else {
    announce("No open route there yet.");
  }
});

// Deterministic screenshot scenes: the autopilot really walks the maze rules,
// collecting keys and opening gates, so each frame is a true game state.
function walkTo(target, maxSteps) {
  let steps = 0;
  while (run.player.cell !== target && steps < maxSteps && run.screen === "play") {
    const blocked = (cell) => {
      const gate = gateAt(cell);
      if (!gate || gate.open) return false;
      const key = run.keys.find((item) => item.colour === gate.colour);
      return !(key && key.taken);
    };
    const path = pathBetween(run.maze, run.player.cell, target, blocked);
    if (!path || path.length < 2) break;
    const next = path[1];
    const gate = gateAt(next);
    if (gate && !gate.open) gate.open = true;
    run.player.facing = Math.sign(next.x - run.player.cell.x) || run.player.facing;
    enterCell(next);
    steps += 1;
  }
  return steps;
}

function stageShot(name) {
  if (name) sound.setMuted(true);
  if (name === "title") {
    run = createRun(0, seed);
    revealAround(run);
    // Pre-explore a little so the cover map already shows the idea.
    run.screen = "play";
    walkTo(run.keys[0].cell, 40);
    run.screen = "title";
    run.timeLeft = run.level.seconds;
    announce("Find the key, open the gate, reach the glowing exit.");
    return;
  }
  if (name === "play") {
    startLevel(0);
    walkTo(run.keys[0].cell, 200);
    walkTo(run.exit, 44);
    run.timeLeft = 104;
    announce("Key held. Open the coral gate and race to the EXIT.");
    return;
  }
  if (name === "deep") {
    startLevel(2);
    walkTo(run.keys[0].cell, 300);
    walkTo(run.keys[1].cell, 300);
    walkTo(run.keys[2].cell, 300);
    walkTo(run.exit, 36);
    run.timeLeft = 137;
    announce("All three keys held in Moonwell Deep. Head for the EXIT.");
    return;
  }
  if (name === "won") {
    startLevel(0);
    walkTo(run.keys[0].cell, 300);
    // Detour past a shard so the victory tally shows a fuller run.
    const shard = run.shards.find((item) => !item.taken);
    if (shard) walkTo(shard.cell, 120);
    walkTo(run.exit, 400);
    run.timeLeft = 63;
    if (run.screen !== "won") finishLevel();
    return;
  }
  revealAround(run);
}

stageShot(params.get("shot") || "");
resize();
window.addEventListener("resize", resize);
requestAnimationFrame(frame);
