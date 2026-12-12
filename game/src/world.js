// World building: place the start, exit, keys, gates, shards, and thorns so
// every key is reachable before its gate, and the exit waits behind the last gate.
import { LEVELS } from "./config.js";
import { generateMaze, makeRng, pathBetween, distancesFrom, farthestCell } from "./maze.js";

function keyOf(cell) {
  return cell.x + "," + cell.y;
}

export function createRun(levelIndex, seed) {
  const level = LEVELS[Math.min(levelIndex, LEVELS.length - 1)];
  const maze = generateMaze(level.cols, level.rows, seed + levelIndex * 7919);
  const rng = makeRng(seed * 31 + levelIndex * 104729 + 17);
  const start = maze.at(0, level.rows - 1);
  const exitInfo = farthestCell(maze, start);
  const exit = exitInfo.cell;
  const solution = pathBetween(maze, start, exit) || [start, exit];

  // Gates sit on the solution path, evenly spaced; each key hides in a side
  // branch reachable before its gate, so the route always teaches itself.
  const gates = [];
  const keys = [];
  const gateCells = new Set();
  for (let i = 0; i < level.keys; i += 1) {
    const atIndex = Math.floor(((i + 1) * solution.length) / (level.keys + 1));
    const gateCell = solution[Math.min(atIndex, solution.length - 2)];
    if (gateCell === start || gateCell === exit || gateCells.has(keyOf(gateCell))) continue;
    gateCells.add(keyOf(gateCell));
    gates.push({ cell: gateCell, colour: i, open: false });
  }
  const blockedByGates = (cell) => gates.some((gate) => !gate.open && gate.cell === cell);
  for (let i = 0; i < gates.length; i += 1) {
    const earlier = gates.slice(0, i).map((gate) => gate.cell);
    const reachable = distancesFrom(maze, start, (cell) =>
      cell === gates[i].cell || earlier.includes(cell) || gates.slice(i + 1).some((gate) => gate.cell === cell));
    const onSolution = new Set(solution.map(keyOf));
    const chosenKeys = new Set(keys.map((key) => keyOf(key.cell)));
    const candidates = [...reachable.keys()].filter((cell) =>
      cell !== start && cell !== exit && !gateCells.has(keyOf(cell)) &&
      !chosenKeys.has(keyOf(cell)) && reachable.get(cell) > 4);
    const sideBranches = candidates.filter((cell) => !onSolution.has(keyOf(cell)));
    const pool = sideBranches.length > 0 ? sideBranches : candidates;
    pool.sort((a, b) => reachable.get(b) - reachable.get(a));
    const pick = pool[Math.floor(rng() * Math.min(pool.length, 14))] || start;
    keys.push({ cell: pick, colour: gates[i].colour, taken: false });
  }

  const occupied = new Set([keyOf(start), keyOf(exit), ...gateCells, ...keys.map((key) => keyOf(key.cell))]);
  const dist = distancesFrom(maze, start);
  const scatter = (count, minDist) => {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < 4000) {
      guard += 1;
      const cell = maze.cells[Math.floor(rng() * maze.cells.length)];
      if (occupied.has(keyOf(cell)) || (dist.get(cell) || 0) < minDist) continue;
      occupied.add(keyOf(cell));
      placed.push(cell);
    }
    return placed;
  };
  const shards = scatter(level.shards, 5).map((cell) => ({ cell, taken: false }));
  const thornCells = new Set(scatter(level.thorns, 7).map(keyOf));

  return {
    levelIndex,
    level,
    seed,
    maze,
    start,
    exit,
    solution,
    gates,
    keys,
    shards,
    thornCells,
    player: { cell: start, px: start.x, py: start.y, facing: 1, moving: null },
    explored: new Set(),
    trail: [start],
    steps: 0,
    bumps: 0,
    score: 0,
    timeLeft: level.seconds,
    elapsed: 0,
    screen: "title",
    message: "Find the key, open the gate, reach the glowing exit.",
    flash: 0,
    won: false,
    finalScore: 0,
    blockedByGates,
  };
}

export function revealAround(run) {
  const { cell } = run.player;
  const radius = Math.ceil(run.level.fog);
  for (let y = cell.y - radius; y <= cell.y + radius; y += 1) {
    for (let x = cell.x - radius; x <= cell.x + radius; x += 1) {
      const target = run.maze.at(x, y);
      if (!target) continue;
      const dx = x - cell.x;
      const dy = y - cell.y;
      if (dx * dx + dy * dy <= run.level.fog * run.level.fog) run.explored.add(x + "," + y);
    }
  }
}

export function exploredPercent(run) {
  return Math.round((100 * run.explored.size) / (run.maze.cols * run.maze.rows));
}

export function keysHeld(run) {
  return run.keys.filter((key) => key.taken).length;
}

export function shardsHeld(run) {
  return run.shards.filter((shard) => shard.taken).length;
}
