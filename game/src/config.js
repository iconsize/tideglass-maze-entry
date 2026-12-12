// Tideglass Maze: shared constants for levels, colours, and timing.
export const VIEW = { width: 1280, height: 800 };
export const LEVELS = [
  { name: "Shallows", cols: 21, rows: 15, keys: 1, shards: 5, thorns: 3, seconds: 150, fog: 4.3 },
  { name: "Kelp Hollow", cols: 25, rows: 17, keys: 2, shards: 7, thorns: 6, seconds: 190, fog: 4.0 },
  { name: "Moonwell Deep", cols: 29, rows: 19, keys: 3, shards: 9, thorns: 9, seconds: 240, fog: 3.7 },
  { name: "The Sunken Crown", cols: 33, rows: 21, keys: 3, shards: 12, thorns: 12, seconds: 300, fog: 3.4 },
];
export const KEY_COLOURS = [
  { name: "coral", fill: "#ff7a59", dark: "#8c2f1d" },
  { name: "gold", fill: "#ffc94d", dark: "#8a5a00" },
  { name: "violet", fill: "#b78cff", dark: "#4b2a86" },
];
export const PALETTE = {
  deep: "#071018",
  panel: "#0d1d2b",
  panelEdge: "#1e4258",
  floorA: "#14344a",
  floorB: "#173d56",
  wallTop: "#2a6b7a",
  wallFace: "#123c4c",
  wallEdge: "#57c8b4",
  sand: "#f2d492",
  ink: "#eaf6f6",
  muted: "#9fc3c9",
  exit: "#5ff2c8",
  shard: "#ffe27a",
  thorn: "#ff5d7a",
  player: "#fff3c4",
  cloak: "#ff8a5c",
};
export const STEP_SECONDS = 0.14;
export const SPRINT_SECONDS = 0.085;
