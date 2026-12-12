// Maze generation: a seeded recursive-backtracker with loops knocked through,
// plus breadth-first helpers for solution paths, distances, and placement.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 100000) / 100000;
  };
}

export const DIRS = [
  { x: 1, y: 0, wall: "e", opposite: "w" },
  { x: -1, y: 0, wall: "w", opposite: "e" },
  { x: 0, y: 1, wall: "s", opposite: "n" },
  { x: 0, y: -1, wall: "n", opposite: "s" },
];

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      cells.push({ x, y, walls: { n: true, s: true, e: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: at(cell.x + dir.x, cell.y + dir.y) }))
      .filter((option) => option.next && !option.next.seen);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rng() * options.length)];
    cell.walls[pick.dir.wall] = false;
    pick.next.walls[pick.dir.opposite] = false;
    pick.next.seen = true;
    stack.push(pick.next);
  }
  // Knock through a few extra walls so a wrong turn can still loop home,
  // and a brave shortcut is sometimes worth the thorns.
  const loops = Math.floor((cols * rows) / 28);
  for (let i = 0; i < loops; i += 1) {
    const cell = cells[Math.floor(rng() * cells.length)];
    const dir = DIRS[Math.floor(rng() * DIRS.length)];
    const next = at(cell.x + dir.x, cell.y + dir.y);
    if (next) {
      cell.walls[dir.wall] = false;
      next.walls[dir.opposite] = false;
    }
  }
  for (const cell of cells) delete cell.seen;
  return { cols, rows, cells, at };
}

export function neighbours(maze, cell, blocked) {
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const next = maze.at(cell.x + dir.x, cell.y + dir.y);
    if (next && !(blocked && blocked(next))) out.push(next);
  }
  return out;
}

export function distancesFrom(maze, start, blocked) {
  const dist = new Map();
  const queue = [start];
  dist.set(start, 0);
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of neighbours(maze, cell, blocked)) {
      if (!dist.has(next)) {
        dist.set(next, dist.get(cell) + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

export function pathBetween(maze, start, goal, blocked) {
  if (start === goal) return [start];
  const cameFrom = new Map([[start, null]]);
  const queue = [start];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of neighbours(maze, cell, blocked)) {
      if (cameFrom.has(next)) continue;
      cameFrom.set(next, cell);
      if (next === goal) {
        const path = [goal];
        let cursor = cell;
        while (cursor) {
          path.unshift(cursor);
          cursor = cameFrom.get(cursor);
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

export function farthestCell(maze, start, blocked) {
  const dist = distancesFrom(maze, start, blocked);
  let best = start;
  let bestDist = -1;
  for (const [cell, value] of dist) {
    if (value > bestDist) {
      best = cell;
      bestDist = value;
    }
  }
  return { cell: best, distance: bestDist, dist };
}
