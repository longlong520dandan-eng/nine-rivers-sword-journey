'use strict';
/* Nine Rivers: A Sword Journey （九河剑旅）
   An original open-world prototype. One continuous map, a three-stage quest
   chain, a horse, bandits, wolves, and a town worth coming home to.
   All art is procedural Canvas 2D; all sound is WebAudio synthesis.
   No network requests, no external assets. */

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const VW = 1280, VH = 720;
const WORLD = { w: 3600, h: 2600 };

// ------------------------------------------------------------------ utils
let seed = 20261224;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function dist(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return Math.hypot(dx, dy); }
function lerp(a, b, t) { return a + (b - a) * t; }

// The river: a lazy S-curve running north to south.
function riverX(y) { return 2200 + 190 * Math.sin(y / 620) + 60 * Math.sin(y / 210); }
const RIVER_HALF = 150;
const BRIDGE = { x1: 1880, x2: 2560, y1: 1136, y2: 1264 };
function onBridge(x, y) { return x >= BRIDGE.x1 && x <= BRIDGE.x2 && y >= BRIDGE.y1 && y <= BRIDGE.y2; }
function inRiver(x, y) { return Math.abs(x - riverX(y)) < RIVER_HALF && !onBridge(x, y); }

// ------------------------------------------------------------------ places
const LANDMARKS = [
  { name: 'Reedmarket Town', sub: '芦市镇', x: 1100, y: 1300, r: 430 },
  { name: 'Ferry Dock', sub: '渡口', x: 1960, y: 1620, r: 210 },
  { name: 'Plank Bridge', sub: '长桥', x: 2220, y: 1200, r: 240 },
  { name: 'Bamboo Grove', sub: '听竹林', x: 620, y: 600, r: 380 },
  { name: 'Cliff Shrine', sub: '悬崖祠', x: 2980, y: 640, r: 340 },
  { name: 'Whitefall Falls', sub: '白练瀑', x: 2720, y: 320, r: 300 },
  { name: 'Frontier Watchtower', sub: '烽火台', x: 3160, y: 1780, r: 340 },
  { name: 'Pine Hills', sub: '松岭', x: 700, y: 2150, r: 420 },
  { name: 'East Road', sub: '东驿道', x: 2720, y: 1220, r: 300 },
];

// Roads as polylines, drawn as packed earth and used for the route dots.
const ROADS = [
  [[1100, 1300], [1500, 1270], [1880, 1210], [2220, 1200], [2560, 1210], [2720, 1220]],
  [[1100, 1300], [1500, 1450], [1800, 1560], [1960, 1620]],
  [[2720, 1220], [2880, 1000], [2960, 800], [2980, 680]],
  [[2720, 1220], [2920, 1420], [3060, 1620], [3140, 1740]],
  [[1100, 1300], [900, 1000], [720, 760], [640, 640]],
  [[1100, 1420], [950, 1800], [780, 2080], [720, 2160]],
];

// ------------------------------------------------------------------ scenery
const solids = [];   // {x,y,r} or {x,y,w,h} blockers
const houses = [];
const stalls = [];
const trees = [];
const rocks = [];
const grassTufts = [];
const flowers = [];
const lanterns = [];
const fences = [];

function addHouse(x, y, w, h, roof, wall) {
  houses.push({ x, y, w, h, roof, wall });
  solids.push({ x: x - w / 2, y: y - h / 2, w, h });
}
function addTree(x, y, kind, s) {
  trees.push({ x, y, kind, s: s || rr(0.85, 1.3), sway: rr(0, 6.28) });
  solids.push({ x, y, r: kind === 'bamboo' ? 9 : 13 });
}

// Reedmarket Town: two streets of houses around a market square.
(function buildTown() {
  const roofs = ['#8c4a32', '#74503a', '#93553a', '#6d4c41', '#7d3b2e'];
  const walls = ['#e8dcc0', '#dfd0ae', '#efe3c8', '#e2d4b8'];
  const spots = [
    [820, 1050], [1010, 1030], [1200, 1040], [1390, 1060],
    [800, 1260], [1400, 1270], [810, 1500], [1000, 1540], [1210, 1550], [1400, 1500],
    [920, 1180], [1300, 1180], [920, 1400], [1310, 1400], [1110, 900], [1280, 900],
  ];
  spots.forEach(([x, y], i) => addHouse(x, y, rr(120, 155), rr(92, 112), roofs[i % roofs.length], walls[i % walls.length]));
  // Market stalls with striped awnings around the square.
  const awn = ['#c0392b', '#2471a3', '#b7950b', '#1e8449', '#7d3c98', '#ca6f1e'];
  [[980, 1290], [1080, 1330], [1190, 1290], [1030, 1210], [1150, 1210], [1240, 1360]].forEach(([x, y], i) => {
    stalls.push({ x, y, c: awn[i % awn.length] });
    solids.push({ x: x - 42, y: y - 18, w: 84, h: 40 });
  });
  for (let i = 0; i < 14; i++) lanterns.push({ x: 800 + i * 52, y: 1135 + Math.sin(i) * 8 });
  for (let i = 0; i < 10; i++) fences.push({ x: 760 + i * 46, y: 1620 });
  // Stable yard where the horse waits.
  for (let i = 0; i < 8; i++) fences.push({ x: 700 + i * 44, y: 1760 });
  for (let i = 0; i < 5; i++) fences.push({ x: 700, y: 1760 + i * 44 });
})();

// Forests and groves.
(function plant() {
  for (let i = 0; i < 130; i++) { // bamboo grove, north-west
    const a = rr(0, 6.28), d = Math.sqrt(rnd()) * 360;
    addTree(620 + Math.cos(a) * d, 600 + Math.sin(a) * d * 0.8, 'bamboo', rr(0.8, 1.25));
  }
  for (let i = 0; i < 150; i++) { // pine hills, south-west
    const a = rr(0, 6.28), d = Math.sqrt(rnd()) * 460;
    addTree(700 + Math.cos(a) * d, 2150 + Math.sin(a) * d * 0.75, 'pine');
  }
  for (let i = 0; i < 90; i++) { // east bank woods
    const x = rr(2620, 3450), y = rr(900, 2350);
    if (dist(x, y, 2980, 640) < 220 || dist(x, y, 3160, 1780) < 200) continue;
    addTree(x, y, rnd() < 0.5 ? 'pine' : 'round');
  }
  for (let i = 0; i < 110; i++) { // scattered west-bank trees
    const x = rr(180, 1900), y = rr(180, 2420);
    if (dist(x, y, 1100, 1300) < 480 || dist(x, y, 620, 600) < 380) continue;
    if (inRiver(x, y)) continue;
    addTree(x, y, rnd() < 0.45 ? 'pine' : 'round');
  }
  for (let i = 0; i < 70; i++) { // cliff pines near the shrine
    const x = rr(2680, 3400), y = rr(200, 900);
    if (dist(x, y, 2980, 640) < 190 || inRiver(x, y)) continue;
    addTree(x, y, 'pine');
  }
  for (let i = 0; i < 90; i++) {
    const x = rr(150, 3450), y = rr(150, 2450);
    if (!inRiver(x, y)) rocks.push({ x, y, s: rr(0.5, 1.6), a: rr(0, 6.28) });
  }
  for (let i = 0; i < 2600; i++) {
    const x = rr(60, 3540), y = rr(60, 2540);
    if (!inRiver(x, y)) grassTufts.push({ x, y, s: rr(0.6, 1.4), hue: rnd() });
  }
  for (let i = 0; i < 420; i++) {
    const x = rr(120, 3480), y = rr(120, 2480);
    if (!inRiver(x, y)) flowers.push({ x, y, c: ['#f5b7d0', '#f9e79f', '#ffffff', '#c39bd3'][i % 4] });
  }
})();

// Shrine and watchtower blockers.
solids.push({ x: 2980, y: 600, r: 62 });   // shrine hall
solids.push({ x: 3160, y: 1740, r: 58 });  // watchtower base
solids.push({ x: 2720, y: 300, r: 90 });   // waterfall cliff

// ------------------------------------------------------------------ actors
const player = {
  x: 1100, y: 1380, vx: 0, vy: 0, face: -Math.PI / 2, r: 16,
  hp: 100, maxHp: 100, stamina: 100, speed: 215,
  slashT: 0, slashCd: 0, rollT: 0, rollCd: 0, hurtT: 0, walkPhase: 0,
  mounted: false, name: 'Shen Du',
};
const horse = { x: 830, y: 1830, face: 0.4, r: 24, phase: 0, name: 'Chestnut' };

const npcs = [
  { id: 'ferry', name: 'Old Ferryman Lu', x: 1148, y: 1246, robe: '#5d6d7e', hat: '#c9a86a', face: 1.8 },
  { id: 'elder', name: 'Elder Wen', x: 1100, y: 1306, robe: '#6c3483', hat: '#2e2e3e', face: 1.57 },
  { id: 'merchant', name: 'Merchant Bao', x: 1036, y: 1272, robe: '#b9770e', hat: '#7e5109', face: 0.6 },
  { id: 'shrine', name: 'Shrine Keeper An', x: 2980, y: 706, robe: '#922b21', hat: '#f2e3c6', face: 1.57 },
  { id: 'guard', name: 'Watchman Tie', x: 3096, y: 1836, robe: '#1a5276', hat: '#5d6d7e', face: -0.6 },
  { id: 'girl', name: 'A-Qing', x: 1262, y: 1308, robe: '#1e8449', hat: '#f5b7d0', face: 2.6 },
];

const herbs = [
  { x: 1930, y: 760 }, { x: 1990, y: 1080 }, { x: 1905, y: 1460 },
  { x: 2010, y: 1830 }, { x: 1860, y: 2140 },
].map(h => ({ ...h, taken: false, bob: rr(0, 6.28) }));

const stones = [
  [620, 470], [430, 820], [1480, 620], [1700, 1960], [760, 2050], [1250, 2280],
  [2560, 1560], [2820, 1010], [3260, 420], [3350, 2050], [2980, 2260], [2050, 420],
].map(([x, y]) => ({ x, y, taken: false, bob: rr(0, 6.28) }));

function makeEnemy(kind, x, y) {
  return {
    kind, x, y, homeX: x, homeY: y, face: rr(0, 6.28), phase: rr(0, 6.28),
    hp: kind === 'wolf' ? 40 : 70, maxHp: kind === 'wolf' ? 40 : 70,
    speed: kind === 'wolf' ? 150 : 118, atkCd: 0, hurtT: 0, dead: false, respawnT: 0,
  };
}
const enemies = [
  makeEnemy('bandit', 2660, 1150), makeEnemy('bandit', 2790, 1300),
  makeEnemy('bandit', 2900, 1010), makeEnemy('bandit', 3030, 1520),
  makeEnemy('wolf', 540, 760), makeEnemy('wolf', 820, 2080), makeEnemy('wolf', 3320, 1980),
];

// ------------------------------------------------------------------ state
const G = {
  mode: 'title',           // title | play | dialogue | map | help | pause | done
  prevMode: 'play',
  stage: 0,                // quest stage 0..6
  herbsGot: 0, stonesGot: 0, kills: 0,
  time: 0, startAt: 0, elapsed: 0,
  cam: { x: player.x, y: player.y },
  toast: '', toastSub: '', toastT: 0, place: '',
  banner: '', bannerT: 0,
  dialogue: null,          // {name, lines, i, onDone}
  hint: '', hintT: 0,
  shake: 0, dayT: 0.32,
  shot: 0,
  confirmNewUntil: 0,   // timestamp; a second N/click before this clears the save
  helpReturn: 'play',   // where closing the handbook returns to (play|pause)
};

const QUESTS = [
  { title: 'Chapter I · River Lanterns', obj: 'Talk to Old Ferryman Lu in Reedmarket Town', target: () => [1148, 1246] },
  { title: 'Chapter I · River Lanterns', obj: 'Gather river-lantern herbs along the west bank', target: nextHerb },
  { title: 'Chapter I · River Lanterns', obj: 'Bring the herbs back to Old Ferryman Lu', target: () => [1148, 1246] },
  { title: 'Chapter II · The Sealed Letter', obj: 'Cross the Plank Bridge and deliver the letter to the Cliff Shrine', target: () => [2980, 706] },
  { title: 'Chapter III · The Signal Fire', obj: 'Light the brazier atop the Frontier Watchtower', target: () => [3160, 1690] },
  { title: 'Chapter III · The Signal Fire', obj: 'Return to Elder Wen in Reedmarket Town', target: () => [1100, 1306] },
  { title: 'Journey Complete', obj: 'The road is open. Roam the Nine Rivers freely', target: null },
];
function nextHerb() {
  const h = herbs.find(h => !h.taken);
  return h ? [h.x, h.y] : [1148, 1246];
}
function hasProgress() {
  return G.stage > 0 || G.herbsGot > 0 || G.stonesGot > 0 || G.kills > 0;
}
// Title / completion buttons. With a save in progress the title offers
// Continue plus New journey (which clears the save); a fresh player only
// sees Begin. The completion screen likewise offers roaming or restarting.
function titleButtons() {
  if (!hasProgress()) {
    return [{ id: 'begin', x: VW / 2 - 190, y: 500, w: 380, h: 54, label: '▶  Begin the journey  (Enter)' }];
  }
  return [
    { id: 'continue', x: VW / 2 - 395, y: 500, w: 380, h: 54, label: G.stage >= 6 ? '▶  Continue roaming  (Enter)' : '▶  Continue the journey  (Enter)' },
    { id: 'new', x: VW / 2 + 15, y: 500, w: 380, h: 54, label: confirmPending() ? '⚠  Confirm clear save?  (N again)' : '↺  New journey — clears save  (N)' },
  ];
}
function doneButtons() {
  return [
    { id: 'roam', x: VW / 2 - 395, y: 486, w: 380, h: 54, label: '▶  Keep roaming  (Enter)' },
    { id: 'new', x: VW / 2 + 15, y: 486, w: 380, h: 54, label: confirmPending() ? '⚠  Confirm clear save?  (N again)' : '↺  New journey — clears save  (N)' },
  ];
}
function hitButton(buttons) {
  return buttons.find(b => mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h);
}
// Clearing the save takes two deliberate presses: the first N / New journey
// click only arms confirmation for 3 seconds, the second actually clears.
// Timeout, Esc/P, or choosing anything else cancels.
function confirmPending() { return performance.now() < G.confirmNewUntil; }
function requestNewGame() {
  if (confirmPending()) { G.confirmNewUntil = 0; newGame(); }
  else G.confirmNewUntil = performance.now() + 3000;
}
function cancelConfirm() { G.confirmNewUntil = 0; }
function questProgress() {
  if (G.stage === 1) return `Herbs ${G.herbsGot} / 5`;
  if (G.stage === 3) return 'Letter sealed · bandits on the east road';
  if (G.stage === 4) return 'Brazier unlit';
  if (G.stage === 6) return `Spirit stones ${G.stonesGot} / 12`;
  return `Spirit stones ${G.stonesGot} / 12`;
}

// ------------------------------------------------------------------ audio
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type, vol, slideTo) {
  const ac = audio(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(vol || 0.08, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
}
const sfx = {
  slash: () => tone(880, 0.14, 'sawtooth', 0.03, 220),
  hit: () => tone(160, 0.12, 'square', 0.06, 70),
  hurt: () => tone(220, 0.2, 'square', 0.07, 110),
  pick: () => { tone(1046, 0.12, 'sine', 0.07); setTimeout(() => tone(1568, 0.18, 'sine', 0.06), 70); },
  quest: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.08), i * 110)),
  talk: () => tone(660, 0.08, 'triangle', 0.05),
  horse: () => tone(392, 0.16, 'triangle', 0.07, 294),
  fire: () => tone(196, 0.7, 'sawtooth', 0.04, 392),
};

// ------------------------------------------------------------------ input
const keys = {};
const mouse = { x: VW / 2, y: VH / 2, down: false };
window.addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  audio();
  handleKey(e.code);
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
function updateMouse(e) {
  // The canvas is CSS-scaled to fit the window; map client coordinates
  // back into the fixed 1280x720 game space.
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * VW / r.width;
  mouse.y = (e.clientY - r.top) * VH / r.height;
}
cv.addEventListener('mousemove', updateMouse);
cv.addEventListener('mousedown', e => {
  audio(); mouse.down = true; updateMouse(e);
  if (G.mode === 'title') {
    const b = hitButton(titleButtons());
    if (!b) { cancelConfirm(); return; }  // blank clicks do nothing
    if (b.id === 'new') requestNewGame();
    else { cancelConfirm(); startGame(); }
    return;
  }
  if (G.mode === 'dialogue') { advanceDialogue(); return; }
  if (G.mode === 'done') {
    const b = hitButton(doneButtons());
    if (!b) { cancelConfirm(); return; }  // blank clicks do nothing
    if (b.id === 'new') requestNewGame();
    else { cancelConfirm(); G.mode = 'play'; }
    return;
  }
  if (G.mode === 'play') trySlash();
});
window.addEventListener('mouseup', () => { mouse.down = false; });

function handleKey(code) {
  if (G.mode === 'title' && (code === 'Enter' || code === 'Space')) { cancelConfirm(); startGame(); return; }
  if (G.mode === 'title' && code === 'KeyN' && hasProgress()) { requestNewGame(); return; }
  if (G.mode === 'dialogue' && (code === 'KeyE' || code === 'Enter' || code === 'Space')) { advanceDialogue(); return; }
  if (G.mode === 'done' && code === 'KeyN') { requestNewGame(); return; }
  if (G.mode === 'done' && (code === 'Enter' || code === 'Space' || code === 'KeyE')) { cancelConfirm(); G.mode = 'play'; return; }
  if (G.mode === 'pause' && code === 'KeyN') { requestNewGame(); return; }
  if ((G.mode === 'title' || G.mode === 'done') && code === 'Escape') { cancelConfirm(); return; }
  if (code === 'KeyM') { G.mode = G.mode === 'map' ? 'play' : (G.mode === 'play' ? 'map' : G.mode); return; }
  if (code === 'KeyH') {
    if (G.mode === 'help') G.mode = G.helpReturn;
    else if (G.mode === 'play' || G.mode === 'pause') { cancelConfirm(); G.helpReturn = G.mode; G.mode = 'help'; }
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    cancelConfirm();
    if (G.mode === 'play') G.mode = 'pause';
    else if (G.mode === 'help') G.mode = G.helpReturn;
    else if (G.mode === 'pause' || G.mode === 'map') G.mode = 'play';
    return;
  }
  if (G.mode !== 'play') return;
  if (code === 'KeyJ') trySlash();
  if (code === 'Space') tryRoll();
  if (code === 'KeyE') tryInteract();
  if (code === 'KeyF') tryMount();
  if (code === 'KeyR') respawn('You wake at the town well, sword in hand.');
}

function startGame() {
  cancelConfirm();
  G.mode = 'play';
  if (!G.startAt) G.startAt = performance.now();
  // The banner names the chapter the save is actually on, so a returning
  // (or finished) player is not greeted with Chapter I again.
  showBanner(QUESTS[G.stage].title);
  saveGame();
}

// Clear the save and restart from the beginning: quest, collectibles,
// enemies, player and horse all return to their opening state.
function newGame() {
  cancelConfirm();
  try { localStorage.removeItem('nine-rivers-save'); } catch (e) { /* storage unavailable */ }
  G.stage = 0; G.herbsGot = 0; G.stonesGot = 0; G.kills = 0;
  G.dialogue = null; G.toast = ''; G.toastT = 0; G.hint = ''; G.hintT = 0;
  G.startAt = performance.now(); G.elapsed = 0;
  herbs.forEach(h => { h.taken = false; });
  stones.forEach(s => { s.taken = false; });
  enemies.forEach(e => {
    e.x = e.homeX; e.y = e.homeY; e.hp = e.maxHp;
    e.dead = false; e.respawnT = 0; e.atkCd = 0; e.hurtT = 0;
  });
  player.x = 1100; player.y = 1380; player.vx = 0; player.vy = 0;
  player.face = -Math.PI / 2; player.hp = player.maxHp; player.stamina = 100;
  player.slashT = 0; player.slashCd = 0; player.rollT = 0; player.rollCd = 0;
  player.hurtT = 0; player.mounted = false;
  horse.x = 830; horse.y = 1830; horse.face = 0.4;
  G.cam.x = clamp(player.x, VW / 2 - 60, WORLD.w - VW / 2 + 60);
  G.cam.y = clamp(player.y, VH / 2 - 60, WORLD.h - VH / 2 + 60);
  G.mode = 'play';
  showBanner('Chapter I · River Lanterns');
  showHint('A new journey begins. Talk to Old Ferryman Lu in Reedmarket Town.');
  saveGame();
}

// ------------------------------------------------------------------ dialogue & quest flow
function say(name, lines, onDone) {
  G.dialogue = { name, lines, i: 0, onDone };
  G.mode = 'dialogue';
  sfx.talk();
}
function advanceDialogue() {
  const d = G.dialogue; if (!d) { G.mode = 'play'; return; }
  d.i++;
  if (d.i >= d.lines.length) {
    const cb = d.onDone; G.dialogue = null; G.mode = 'play';
    if (cb) cb();
  } else sfx.talk();
}
function showBanner(text) { G.banner = text; G.bannerT = 3.4; }
function showHint(text) { G.hint = text; G.hintT = 3.2; }
function completeStage(next, banner) {
  G.stage = next;
  showBanner(banner);
  sfx.quest();
  saveGame();
}

function tryInteract() {
  // Brazier at the watchtower.
  if (G.stage === 4 && dist(player.x, player.y, 3160, 1690) < 95) {
    sfx.fire();
    say('Frontier Watchtower', [
      'You tip the oil, strike the flint, and the brazier blooms into flame.',
      'Smoke climbs straight into the evening sky. Somewhere west, a ferry bell answers.',
    ], () => completeStage(5, 'The signal fire burns — return to town'));
    return;
  }
  const npc = npcs.find(n => dist(player.x, player.y, n.x, n.y) < 78);
  if (!npc) { showHint('Nothing to do here. Follow the dotted route on the minimap.'); return; }
  talkTo(npc);
}

function talkTo(npc) {
  if (npc.id === 'ferry' && G.stage === 0) {
    say(npc.name, [
      'Shen Du, is it? The young sword from the ferry crossing. You picked a fine day to travel.',
      'My lantern-herbs are spent, and the night crossing is blind without them. Five bunches grow along the west bank — they glow like little lanterns.',
      'Gather them for an old man, and I will tell you why the east road has gone quiet.',
    ], () => completeStage(1, 'Gather 5 river-lantern herbs'));
  } else if (npc.id === 'ferry' && G.stage === 1) {
    say(npc.name, [`${G.herbsGot} of 5 so far. They glow along the west bank, north and south of the dock.`]);
  } else if (npc.id === 'ferry' && G.stage === 2) {
    say(npc.name, [
      'Five bunches, fresh as morning. The ferry will shine tonight — thank you.',
      'Now the truth: bandits hold the east road, and no word has reached the Cliff Shrine in a month.',
      'Take this sealed letter over the Plank Bridge to Keeper An. Your sword may be needed. Your horse, too — Chestnut waits in the stable yard, south of town. Press F to ride.',
    ], () => completeStage(3, 'Chapter II · Deliver the sealed letter'));
  } else if (npc.id === 'shrine' && G.stage === 3) {
    say(npc.name, [
      'A letter from the ferry? Then the road is not dead after all. You have my thanks, traveler.',
      'One more kindness: light the signal brazier on the Frontier Watchtower, south-east of here. When its smoke rises, every village on the river will know the road is open.',
      'Press E at the brazier. Mind the wolves on the hill path.',
    ], () => completeStage(4, 'Chapter III · Light the signal fire'));
  } else if (npc.id === 'elder' && G.stage === 5) {
    const mins = Math.floor(G.elapsed / 60), secs = Math.floor(G.elapsed % 60);
    say(npc.name, [
      'Smoke over the watchtower, a letter delivered, and our ferry lit again. The Nine Rivers owe you a debt, Shen Du.',
      `Journey time ${mins}:${String(secs).padStart(2, '0')} · Spirit stones ${G.stonesGot}/12 · Foes bested ${G.kills}.`,
      'Stay as long as you like. The road, and the river, are yours.',
    ], () => { G.stage = 6; G.mode = 'done'; sfx.quest(); saveGame(); });
  } else if (npc.id === 'merchant') {
    say(npc.name, [
      'Silk from the south, salt from the north, gossip from everywhere!',
      'Bandits east of the bridge, wolves in the bamboo. Sprint with Shift, roll with Space, and never fight uphill.',
    ]);
  } else if (npc.id === 'girl') {
    say(npc.name, [
      'You carry a sword like the storytellers describe. Are you going to the shrine?',
      'Spirit stones shine in quiet places — the grove, the falls, the pine hills. Twelve in all, my grandmother says.',
    ]);
  } else if (npc.id === 'guard') {
    say(npc.name, [
      'Watchman Tie, at your service. The brazier is oiled and ready — it only waits for a brave hand.',
      'From up here you can see the whole valley. Press M and look at your map sometime.',
    ]);
  } else if (npc.id === 'elder') {
    say(npc.name, ['Reedmarket has stood where the roads meet the river for nine generations. Mind you add a good story to it.']);
  } else if (npc.id === 'shrine') {
    say(npc.name, ['The shrine bell rings for travelers who arrive on foot and leave a little kinder.']);
  } else {
    say(npc.name, ['Safe roads, traveler.']);
  }
}

// ------------------------------------------------------------------ actions
function trySlash() {
  if (player.slashCd > 0 || player.mounted) return;
  player.slashT = 0.22; player.slashCd = 0.34;
  const wx = G.cam.x - VW / 2 + mouse.x, wy = G.cam.y - VH / 2 + mouse.y;
  if (dist(wx, wy, player.x, player.y) > 24) player.face = Math.atan2(wy - player.y, wx - player.x);
  sfx.slash();
  for (const e of enemies) {
    if (e.dead) continue;
    const d = dist(player.x, player.y, e.x, e.y);
    const ang = Math.atan2(e.y - player.y, e.x - player.x);
    let diff = Math.abs(ang - player.face); if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (d < 92 && diff < 1.15) {
      e.hp -= 26; e.hurtT = 0.25;
      e.x += Math.cos(ang) * 26; e.y += Math.sin(ang) * 26;
      sfx.hit();
      if (e.hp <= 0) {
        e.dead = true; e.respawnT = 45; G.kills++;
        showHint(e.kind === 'wolf' ? 'The wolf flees into the trees.' : 'Bandit bested! The road breathes again.');
        sfx.pick(); saveGame();
      }
    }
  }
}
function tryRoll() {
  if (player.rollCd > 0 || player.mounted || player.stamina < 18) return;
  player.rollT = 0.34; player.rollCd = 0.7; player.stamina -= 18;
  tone(520, 0.12, 'sine', 0.04, 300);
}
function tryMount() {
  if (player.mounted) {
    player.mounted = false;
    horse.x = player.x + Math.cos(player.face + 1.57) * 34;
    horse.y = player.y + Math.sin(player.face + 1.57) * 34;
    horse.face = player.face;
    showHint('You dismount. Chestnut waits patiently.');
    sfx.horse();
  } else if (dist(player.x, player.y, horse.x, horse.y) < 86) {
    player.mounted = true;
    showHint('Riding Chestnut — Shift to gallop, F to dismount.');
    sfx.horse();
  } else {
    showHint('Your horse is not nearby. Look for the chestnut mare.');
  }
}
function respawn(msg) {
  player.x = 1100; player.y = 1380; player.hp = player.maxHp; player.stamina = 100;
  player.mounted = false; horse.x = 830; horse.y = 1830;
  showHint(msg);
}

// ------------------------------------------------------------------ save
function saveGame() {
  try {
    localStorage.setItem('nine-rivers-save', JSON.stringify({
      stage: G.stage, herbsGot: G.herbsGot, stonesGot: G.stonesGot, kills: G.kills,
      herbs: herbs.map(h => h.taken), stones: stones.map(s => s.taken),
      x: player.x, y: player.y,
    }));
  } catch (e) { /* storage unavailable: play on without saving */ }
}
function loadGame() {
  try {
    const raw = localStorage.getItem('nine-rivers-save');
    if (!raw) return;
    const s = JSON.parse(raw);
    G.stage = s.stage || 0; G.herbsGot = s.herbsGot || 0;
    G.stonesGot = s.stonesGot || 0; G.kills = s.kills || 0;
    (s.herbs || []).forEach((t, i) => { if (herbs[i]) herbs[i].taken = !!t; });
    (s.stones || []).forEach((t, i) => { if (stones[i]) stones[i].taken = !!t; });
    if (s.x) { player.x = s.x; player.y = s.y; }
  } catch (e) { /* fresh start */ }
}

// ------------------------------------------------------------------ physics
function blocked(x, y, r) {
  if (x < 110 + r || y < 110 + r || x > WORLD.w - 110 - r || y > WORLD.h - 110 - r) return true;
  if (inRiver(x, y)) return true;
  for (const s of solids) {
    if (s.r !== undefined) {
      if (dist(x, y, s.x, s.y) < s.r + r - 4) return true;
    } else if (x > s.x - r + 4 && x < s.x + s.w + r - 4 && y > s.y - r + 4 && y < s.y + s.h + r - 4) {
      return true;
    }
  }
  return false;
}
function moveActor(a, dx, dy) {
  // Axis-separated movement: slide along walls, never wedge into corners.
  // If somehow inside a solid (knockback, spawn), always allow walking out.
  const r = a.r || 16, inside = blocked(a.x, a.y, r);
  if (inside || !blocked(a.x + dx, a.y, r)) a.x += dx;
  if (inside || !blocked(a.x, a.y + dy, r)) a.y += dy;
}

// Drifting petals and cloud shadows for atmosphere.
const petals = Array.from({ length: 70 }, () => ({ x: rr(0, VW), y: rr(0, VH), s: rr(2, 5), v: rr(12, 30), ph: rr(0, 6.28) }));
const clouds = Array.from({ length: 9 }, () => ({ x: rr(0, WORLD.w), y: rr(0, WORLD.h), s: rr(180, 380), v: rr(6, 14) }));

function update(dt) {
  G.time += dt;
  G.dayT = (G.dayT + dt / 420) % 1; // a slow, gentle day tint cycle
  if (G.toastT > 0) G.toastT -= dt;
  if (G.bannerT > 0) G.bannerT -= dt;
  if (G.hintT > 0) G.hintT -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
  for (const p of petals) {
    p.y += p.v * dt; p.x += Math.sin(G.time * 1.4 + p.ph) * 22 * dt + 9 * dt;
    if (p.y > VH + 8) { p.y = -8; p.x = rr(0, VW); }
    if (p.x > VW + 8) p.x = -8;
  }
  for (const c of clouds) { c.x += c.v * dt; if (c.x - c.s > WORLD.w) c.x = -c.s; }

  if (G.mode !== 'play') { updateCamera(dt); return; }
  if (G.startAt) G.elapsed = (performance.now() - G.startAt) / 1000;

  // --- player movement
  let mx = 0, my = 0;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1;
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  if (keys.KeyW || keys.ArrowUp) my -= 1;
  if (keys.KeyS || keys.ArrowDown) my += 1;
  const moving = mx !== 0 || my !== 0;
  const wantSprint = (keys.ShiftLeft || keys.ShiftRight) && moving && player.stamina > 1;
  let speed = player.mounted ? (wantSprint ? 470 : 330) : (wantSprint ? 335 : player.speed);
  if (player.rollT > 0) speed = 520;
  if (wantSprint && !player.mounted) player.stamina = Math.max(0, player.stamina - 26 * dt);
  else if (wantSprint && player.mounted) player.stamina = Math.max(0, player.stamina - 9 * dt);
  else player.stamina = Math.min(100, player.stamina + 20 * dt);

  if (moving) {
    const len = Math.hypot(mx, my); mx /= len; my /= len;
    player.face = Math.atan2(my, mx);
    moveActor(player, mx * speed * dt, my * speed * dt);
    player.walkPhase += dt * (player.mounted ? 11 : wantSprint ? 13 : 9);
    if (player.mounted) { horse.x = player.x; horse.y = player.y; horse.face = player.face; horse.phase = player.walkPhase; }
  }
  player.slashT = Math.max(0, player.slashT - dt);
  player.slashCd = Math.max(0, player.slashCd - dt);
  player.rollT = Math.max(0, player.rollT - dt);
  player.rollCd = Math.max(0, player.rollCd - dt);
  player.hurtT = Math.max(0, player.hurtT - dt);
  player.hp = Math.min(player.maxHp, player.hp + 1.6 * dt); // slow recovery, no soft-locks

  // --- pickups
  if (G.stage === 1) {
    for (const h of herbs) {
      if (!h.taken && dist(player.x, player.y, h.x, h.y) < 44) {
        h.taken = true; G.herbsGot++;
        sfx.pick();
        showHint(`River-lantern herb gathered (${G.herbsGot} / 5)`);
        if (G.herbsGot >= 5) completeStage(2, 'Five herbs gathered — return to the ferryman');
        saveGame();
      }
    }
  }
  for (const s of stones) {
    if (!s.taken && dist(player.x, player.y, s.x, s.y) < 42) {
      s.taken = true; G.stonesGot++;
      sfx.pick();
      showHint(`Spirit stone found (${G.stonesGot} / 12)`);
      saveGame();
    }
  }

  // --- enemies
  for (const e of enemies) {
    if (e.dead) {
      e.respawnT -= dt;
      if (e.respawnT <= 0) { e.dead = false; e.hp = e.maxHp; e.x = e.homeX; e.y = e.homeY; }
      continue;
    }
    e.hurtT = Math.max(0, e.hurtT - dt);
    e.atkCd = Math.max(0, e.atkCd - dt);
    const d = dist(e.x, e.y, player.x, player.y);
    const aggro = e.kind === 'wolf' ? 300 : 340;
    if (d < aggro && d > 46) {
      e.face = Math.atan2(player.y - e.y, player.x - e.x);
      moveActor(e, Math.cos(e.face) * e.speed * dt, Math.sin(e.face) * e.speed * dt);
      e.phase += dt * 10;
    } else if (d >= aggro) {
      // Drift back toward home ground.
      const dh = dist(e.x, e.y, e.homeX, e.homeY);
      if (dh > 30) {
        e.face = Math.atan2(e.homeY - e.y, e.homeX - e.x);
        moveActor(e, Math.cos(e.face) * e.speed * 0.4 * dt, Math.sin(e.face) * e.speed * 0.4 * dt);
        e.phase += dt * 6;
      }
    }
    if (d < 58 && e.atkCd <= 0 && player.rollT <= 0) {
      e.atkCd = 1.05;
      if (!player.mounted) {
        player.hp -= e.kind === 'wolf' ? 9 : 13;
        player.hurtT = 0.35; G.shake = 7;
        sfx.hurt();
        if (player.hp <= 0) respawn('You wake at the town well. The river, kindly, carried you home.');
      } else {
        showHint('Chestnut shies away from the blow — dismount to fight (F).');
        player.hp -= 4; player.hurtT = 0.3;
        if (player.hp <= 0) respawn('You wake at the town well. Chestnut nuzzles your sleeve.');
      }
    }
  }

  // --- landmark toasts
  let place = '';
  for (const L of LANDMARKS) if (dist(player.x, player.y, L.x, L.y) < L.r) { place = L.name; break; }
  if (place && place !== G.place) {
    const L = LANDMARKS.find(l => l.name === place);
    G.toast = L.name; G.toastSub = L.sub; G.toastT = 3.0;
  }
  G.place = place;

  updateCamera(dt);
}

function updateCamera(dt) {
  const tx = clamp(player.x, VW / 2 - 60, WORLD.w - VW / 2 + 60);
  const ty = clamp(player.y, VH / 2 - 60, WORLD.h - VH / 2 + 60);
  const k = G.shot ? 1 : Math.min(1, dt * 5);
  G.cam.x = lerp(G.cam.x, tx, k);
  G.cam.y = lerp(G.cam.y, ty, k);
}

// ------------------------------------------------------------------ drawing helpers
function rrPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(24,32,26,${alpha === undefined ? 0.78 : alpha})`;
  rrPath(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(232,201,138,0.85)'; ctx.lineWidth = 2;
  rrPath(x, y, w, h, 12); ctx.stroke();
}
function text(str, x, y, size, color, align, bold) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color || '#f7efdb';
  ctx.fillText(str, x, y);
}
function shadow(x, y, rx, ry) {
  ctx.fillStyle = 'rgba(20,40,25,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill();
}

function drawWorld() {
  const camX = G.cam.x - VW / 2 + (G.shake ? rr(-G.shake, G.shake) : 0);
  const camY = G.cam.y - VH / 2 + (G.shake ? rr(-G.shake, G.shake) : 0);
  ctx.save();
  ctx.translate(-camX, -camY);
  const view = { x1: camX - 80, y1: camY - 80, x2: camX + VW + 80, y2: camY + VH + 80 };
  const seen = (x, y, m) => x > view.x1 - (m || 0) && x < view.x2 + (m || 0) && y > view.y1 - (m || 0) && y < view.y2 + (m || 0);

  // Meadow base with soft patchwork fields.
  ctx.fillStyle = '#79a85b'; ctx.fillRect(camX - 90, camY - 90, VW + 180, VH + 180);
  const patches = [
    [300, 300, 900, 700, '#84b364'], [1500, 200, 700, 800, '#8fba6b'], [2600, 900, 900, 900, '#7cab5e'],
    [200, 1600, 1000, 900, '#74a357'], [1400, 1700, 700, 800, '#8ab568'], [2600, 1900, 900, 650, '#81b061'],
    [500, 950, 1300, 800, '#7fae60'], [2550, 150, 950, 700, '#86b467'],
  ];
  for (const [x, y, w, h, c] of patches) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0.3, 0, 6.29); ctx.fill();
  }
  // Rice paddies west of town.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const x = 300 + i * 130, y = 1420 + j * 105;
    if (!seen(x, y, 140)) continue;
    ctx.fillStyle = (i + j) % 2 ? '#9fc98a' : '#a8d19a';
    rrPath(x, y, 118, 92, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(90,130,80,0.6)'; ctx.lineWidth = 3; rrPath(x, y, 118, 92, 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + 10, y + k * 22); ctx.lineTo(x + 108, y + k * 22); ctx.stroke(); }
  }

  // Roads.
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.strokeStyle = '#c9b183'; ctx.lineWidth = 54;
    ctx.beginPath(); road.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.strokeStyle = '#d8c096'; ctx.lineWidth = 40;
    ctx.beginPath(); road.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
  }
  // Town square paving.
  ctx.fillStyle = '#cdbb96';
  ctx.beginPath(); ctx.ellipse(1100, 1290, 300, 215, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(150,130,95,0.55)'; ctx.lineWidth = 3;
  for (let r = 60; r < 300; r += 55) { ctx.beginPath(); ctx.ellipse(1100, 1290, r, r * 0.72, 0, 0, 6.29); ctx.stroke(); }

  // River.
  ctx.beginPath();
  for (let y = -60; y <= WORLD.h + 60; y += 60) {
    const x = riverX(y) - RIVER_HALF;
    y === -60 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  for (let y = WORLD.h + 60; y >= -60; y -= 60) ctx.lineTo(riverX(y) + RIVER_HALF, y);
  ctx.closePath();
  const grad = ctx.createLinearGradient(2000, 0, 2450, 0);
  grad.addColorStop(0, '#3f8ea6'); grad.addColorStop(0.5, '#57aec4'); grad.addColorStop(1, '#357d95');
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(230,220,180,0.8)'; ctx.lineWidth = 10; ctx.stroke();
  // Animated current lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
  for (let i = 0; i < 46; i++) {
    const y = ((i * 173 + G.time * 55) % (WORLD.h + 200)) - 100;
    const x = riverX(y) + Math.sin(i * 7.3) * 95;
    if (!seen(x, y, 60)) continue;
    ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.quadraticCurveTo(x, y + 7, x + 26, y); ctx.stroke();
  }
  // Reeds along the banks.
  ctx.strokeStyle = '#4e7d46'; ctx.lineWidth = 3;
  for (let y = 60; y < WORLD.h; y += 46) {
    for (const side of [-1, 1]) {
      const x = riverX(y) + side * (RIVER_HALF + 8) + Math.sin(y * 1.7 + side) * 10;
      if (!seen(x, y, 40)) continue;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath(); ctx.moveTo(x + k * 6, y);
        ctx.quadraticCurveTo(x + k * 8, y - 18, x + k * 11 + Math.sin(G.time + y) * 3, y - 30);
        ctx.stroke();
      }
    }
  }

  drawWaterfall(seen);
  drawBridge();
  drawDock();

  // Grass and flowers.
  for (const g of grassTufts) {
    if (!seen(g.x, g.y, 20)) continue;
    ctx.strokeStyle = g.hue < 0.5 ? '#5d9247' : '#6da354'; ctx.lineWidth = 2;
    const s = g.s * 9;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y); ctx.lineTo(g.x - s * 0.5, g.y - s);
    ctx.moveTo(g.x, g.y); ctx.lineTo(g.x, g.y - s * 1.2);
    ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + s * 0.5, g.y - s);
    ctx.stroke();
  }
  for (const f of flowers) {
    if (!seen(f.x, f.y, 16)) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f7dc6f';
    ctx.beginPath(); ctx.arc(f.x, f.y, 1.5, 0, 6.29); ctx.fill();
  }
  for (const r of rocks) {
    if (!seen(r.x, r.y, 50)) continue;
    shadow(r.x, r.y + 8 * r.s, 20 * r.s, 7 * r.s);
    ctx.fillStyle = '#8d9299';
    ctx.beginPath();
    ctx.moveTo(r.x - 20 * r.s, r.y + 8 * r.s);
    ctx.lineTo(r.x - 8 * r.s, r.y - 14 * r.s);
    ctx.lineTo(r.x + 10 * r.s, r.y - 18 * r.s);
    ctx.lineTo(r.x + 21 * r.s, r.y + 6 * r.s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a7adb5';
    ctx.beginPath();
    ctx.moveTo(r.x - 8 * r.s, r.y - 14 * r.s);
    ctx.lineTo(r.x + 10 * r.s, r.y - 18 * r.s);
    ctx.lineTo(r.x + 6 * r.s, r.y - 2 * r.s);
    ctx.closePath(); ctx.fill();
  }

  // Fences and lanterns.
  ctx.fillStyle = '#7a5c3e';
  for (const f of fences) {
    if (!seen(f.x, f.y, 40)) continue;
    ctx.fillRect(f.x - 3, f.y - 20, 6, 24);
    ctx.fillRect(f.x - 22, f.y - 15, 44, 5);
    ctx.fillRect(f.x - 22, f.y - 5, 44, 5);
  }
  ctx.strokeStyle = 'rgba(90,60,40,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath();
  lanterns.forEach((l, i) => i ? ctx.lineTo(l.x, l.y - 34) : ctx.moveTo(l.x, l.y - 34));
  ctx.stroke();
  for (const l of lanterns) {
    if (!seen(l.x, l.y, 40)) continue;
    ctx.fillStyle = '#5d4037'; ctx.fillRect(l.x - 2, l.y - 34, 4, 10);
    const glow = 0.75 + Math.sin(G.time * 3 + l.x) * 0.25;
    ctx.fillStyle = `rgba(255,190,90,${0.35 * glow})`;
    ctx.beginPath(); ctx.arc(l.x, l.y - 12, 17, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath(); ctx.ellipse(l.x, l.y - 12, 9, 12, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f9e79f';
    ctx.beginPath(); ctx.ellipse(l.x, l.y - 12, 4.5, 8, 0, 0, 6.29); ctx.fill();
  }

  drawShrine(seen);
  drawWatchtower(seen);
  for (const h of houses) if (seen(h.x, h.y, 170)) drawHouse(h);
  for (const s of stalls) if (seen(s.x, s.y, 110)) drawStall(s);

  // Pickups (under actors, over ground).
  for (const h of herbs) if (!h.taken && seen(h.x, h.y, 60)) drawHerb(h);
  for (const s of stones) if (!s.taken && seen(s.x, s.y, 60)) drawStone(s);

  // Objective route dots in the world.
  drawRouteDots();

  // Trees behind actors first (north), then actors, then south trees.
  const sortedTrees = trees.filter(t => seen(t.x, t.y, 130)).sort((a, b) => a.y - b.y);
  for (const t of sortedTrees) if (t.y <= player.y + 26) drawTree(t);

  for (const n of npcs) if (seen(n.x, n.y, 80)) drawPerson(n.x, n.y, n.face, n.robe, n.hat, 0, n.name, false);
  for (const e of enemies) if (!e.dead && seen(e.x, e.y, 90)) drawEnemy(e);
  if (!player.mounted && seen(horse.x, horse.y, 110)) drawHorse(horse.x, horse.y, horse.face, 0, false);
  drawPlayer();

  for (const t of sortedTrees) if (t.y > player.y + 26) drawTree(t);

  drawMountains(view);
  drawLandmarkLabels(seen);

  // Cloud shadows drifting over everything.
  ctx.fillStyle = 'rgba(30,50,40,0.10)';
  for (const c of clouds) {
    if (!seen(c.x, c.y, c.s)) continue;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, c.s, c.s * 0.42, 0, 0, 6.29); ctx.fill();
  }
  ctx.restore();

  // Day tint + vignette (screen space).
  const warmth = Math.sin(G.dayT * Math.PI * 2) * 0.5 + 0.5;
  ctx.fillStyle = `rgba(255,${Math.floor(170 + warmth * 50)},90,${0.05 + warmth * 0.05})`;
  ctx.fillRect(0, 0, VW, VH);
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.55, VW / 2, VH / 2, VH * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,20,14,0.28)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  // Petals.
  ctx.fillStyle = 'rgba(250,205,220,0.85)';
  for (const p of petals) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.s, p.s * 0.55, p.ph + G.time, 0, 6.29);
    ctx.fill();
  }
}

function drawBridge() {
  const { x1, x2, y1, y2 } = BRIDGE;
  shadow((x1 + x2) / 2, y2 + 26, (x2 - x1) / 2, 20);
  ctx.fillStyle = '#9a7448'; ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
  for (let x = x1 + 8; x < x2; x += 34) {
    ctx.fillStyle = (x / 34) % 2 ? '#a87f52' : '#8f6a40';
    ctx.fillRect(x, y1 + 6, 28, y2 - y1 - 12);
  }
  ctx.fillStyle = '#6e4f2e';
  ctx.fillRect(x1, y1, x2 - x1, 9); ctx.fillRect(x1, y2 - 9, x2 - x1, 9);
  for (let x = x1 + 16; x < x2; x += 68) {
    ctx.fillStyle = '#7d5a36';
    ctx.fillRect(x, y1 - 16, 9, 26); ctx.fillRect(x, y2 - 10, 9, 26);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.arc(x + 4, y1 - 20, 6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 4, y2 + 20, 6, 0, 6.29); ctx.fill();
  }
  // Stone piers.
  ctx.fillStyle = '#7f8c8d';
  for (const px of [x1 + 120, (x1 + x2) / 2, x2 - 120]) ctx.fillRect(px - 26, y1 - 8, 52, y2 - y1 + 16);
}

function drawDock() {
  const x = 1960, y = 1620;
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(x - 90, y - 34, 210, 68);
  for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#96754c' : '#7d5f3a'; ctx.fillRect(x - 90 + i * 30, y - 34, 25, 68); }
  // Ferry boat bobbing at the dock.
  const bob = Math.sin(G.time * 1.6) * 4;
  ctx.save(); ctx.translate(x + 190, y + 30 + bob); ctx.rotate(0.25);
  shadow(0, 26, 78, 14);
  ctx.fillStyle = '#6e4f2e';
  ctx.beginPath();
  ctx.moveTo(-85, 0); ctx.quadraticCurveTo(0, 34, 85, 0);
  ctx.lineTo(64, -18); ctx.lineTo(-64, -18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a6a44'; ctx.fillRect(-64, -22, 128, 8);
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath(); ctx.moveTo(-30, -22); ctx.lineTo(0, -62); ctx.lineTo(34, -22); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, -64); ctx.lineTo(0, -20); ctx.stroke();
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath(); ctx.ellipse(52, -34, 8, 11, 0, 0, 6.29); ctx.fill();
  ctx.restore();
  // Dock lantern post and crates.
  ctx.fillStyle = '#5d4037'; ctx.fillRect(x - 70, y - 78, 7, 52);
  ctx.fillStyle = '#f5c542';
  ctx.beginPath(); ctx.ellipse(x - 66, y - 86, 11, 14, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#a87f52';
  ctx.fillRect(x - 130, y + 44, 40, 40); ctx.fillRect(x - 84, y + 52, 32, 32);
  ctx.strokeStyle = '#7d5f3a'; ctx.lineWidth = 3;
  ctx.strokeRect(x - 130, y + 44, 40, 40); ctx.strokeRect(x - 84, y + 52, 32, 32);
}

function drawWaterfall(seen) {
  const x = 2720, y = 300;
  if (!seen(x, y, 420)) return;
  // Cliff face.
  ctx.fillStyle = '#7c8288';
  ctx.beginPath();
  ctx.moveTo(x - 190, y + 190); ctx.lineTo(x - 130, y - 150); ctx.lineTo(x + 40, y - 210);
  ctx.lineTo(x + 180, y - 90); ctx.lineTo(x + 200, y + 190); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#949ca3';
  ctx.beginPath();
  ctx.moveTo(x - 130, y - 150); ctx.lineTo(x + 40, y - 210); ctx.lineTo(x + 90, y - 60);
  ctx.lineTo(x - 40, y + 40); ctx.lineTo(x - 110, y - 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d9247';
  ctx.beginPath(); ctx.ellipse(x + 10, y - 196, 150, 34, 0, 0, 6.29); ctx.fill();
  // Falling water.
  const grad = ctx.createLinearGradient(x, y - 170, x, y + 190);
  grad.addColorStop(0, 'rgba(220,245,255,0.95)'); grad.addColorStop(1, 'rgba(120,200,230,0.85)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 52, y - 175); ctx.lineTo(x + 52, y - 175);
  ctx.lineTo(x + 74, y + 185); ctx.lineTo(x - 74, y + 185); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4;
  for (let i = -3; i <= 3; i++) {
    const off = (G.time * 260 + i * 53) % 330;
    ctx.beginPath();
    ctx.moveTo(x + i * 15, y - 160 + off);
    ctx.lineTo(x + i * 17, y - 110 + off);
    ctx.stroke();
  }
  // Plunge pool and mist.
  ctx.fillStyle = '#57aec4';
  ctx.beginPath(); ctx.ellipse(x, y + 205, 150, 44, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const r = 40 + ((G.time * 40 + i * 34) % 100);
    ctx.beginPath(); ctx.ellipse(x, y + 205, r, r * 0.3, 0, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(x - 70 + i * 36, y + 168 + Math.sin(G.time * 2 + i) * 6, 34, 15, 0, 0, 6.29);
    ctx.fill();
  }
}

function drawShrine(seen) {
  const x = 2980, y = 600;
  if (!seen(x, y, 420)) return;
  // Stone terrace and steps.
  ctx.fillStyle = '#b8b0a0';
  ctx.beginPath(); ctx.ellipse(x, y + 70, 230, 120, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(130,120,100,0.6)'; ctx.lineWidth = 3;
  for (let r = 60; r < 230; r += 42) { ctx.beginPath(); ctx.ellipse(x, y + 70, r, r * 0.52, 0, 0, 6.29); ctx.stroke(); }
  ctx.fillStyle = '#a89e8c'; ctx.fillRect(x - 46, y + 150, 92, 90);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#b8b0a0' : '#9c927e'; ctx.fillRect(x - 46, y + 150 + i * 18, 92, 9); }
  // Hall.
  shadow(x, y + 66, 118, 26);
  ctx.fillStyle = '#efe3c8'; ctx.fillRect(x - 92, y - 34, 184, 96);
  ctx.fillStyle = '#922b21'; ctx.fillRect(x - 92, y - 34, 16, 96); ctx.fillRect(x + 76, y - 34, 16, 96);
  ctx.fillStyle = '#4a2c2a'; ctx.fillRect(x - 34, y + 6, 68, 56);
  ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.arc(x, y + 34, 6, 0, 6.29); ctx.fill();
  // Sweeping tiled roof.
  ctx.fillStyle = '#5d4037';
  ctx.beginPath();
  ctx.moveTo(x - 138, y - 30); ctx.quadraticCurveTo(x, y - 118, x + 138, y - 30);
  ctx.quadraticCurveTo(x, y - 58, x - 138, y - 30); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath(); ctx.moveTo(x + i * 24, y - 40 - Math.abs(i) * -2);
    ctx.quadraticCurveTo(x + i * 26, y - 78, x + i * 15, y - 96 + Math.abs(i) * 4); ctx.stroke();
  }
  ctx.fillStyle = '#c9a86a'; ctx.fillRect(x - 30, y - 104, 60, 10);
  // Vermilion gate on the path.
  const gy = y + 262;
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(x - 78, gy - 92, 15, 108); ctx.fillRect(x + 63, gy - 92, 15, 108);
  ctx.fillRect(x - 108, gy - 118, 216, 17); ctx.fillRect(x - 88, gy - 78, 176, 12);
  ctx.fillStyle = '#922b21'; ctx.fillRect(x - 108, gy - 126, 216, 9);
  // Stone lanterns.
  for (const lx of [x - 140, x + 140]) {
    ctx.fillStyle = '#8d9299';
    ctx.fillRect(lx - 6, y + 96, 12, 44);
    ctx.fillRect(lx - 16, y + 76, 32, 22);
    ctx.beginPath(); ctx.moveTo(lx - 22, y + 76); ctx.lineTo(lx, y + 58); ctx.lineTo(lx + 22, y + 76); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f9e79f'; ctx.fillRect(lx - 8, y + 81, 16, 12);
  }
}

function drawWatchtower(seen) {
  const x = 3160, y = 1740;
  if (!seen(x, y, 460)) return;
  ctx.fillStyle = '#b8b0a0';
  ctx.beginPath(); ctx.ellipse(x, y + 92, 200, 92, 0, 0, 6.29); ctx.fill();
  // Tapered stone tower.
  shadow(x, y + 96, 104, 24);
  ctx.fillStyle = '#8d9299';
  ctx.beginPath();
  ctx.moveTo(x - 78, y + 92); ctx.lineTo(x - 56, y - 120); ctx.lineTo(x + 56, y - 120); ctx.lineTo(x + 78, y + 92);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,76,82,0.55)'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const yy = y + 62 - i * 36, w = 72 - i * 3;
    ctx.beginPath(); ctx.moveTo(x - w, yy); ctx.lineTo(x + w, yy); ctx.stroke();
  }
  ctx.fillStyle = '#4a2c2a'; ctx.fillRect(x - 20, y + 34, 40, 58);
  ctx.fillStyle = '#2e4053'; ctx.fillRect(x - 13, y - 88, 26, 34);
  // Timber gallery and roof.
  ctx.fillStyle = '#7d5a36'; ctx.fillRect(x - 92, y - 148, 184, 30);
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 5;
  for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(x + i * 21, y - 148); ctx.lineTo(x + i * 21, y - 118); ctx.stroke(); }
  ctx.fillStyle = '#5d4037';
  ctx.beginPath();
  ctx.moveTo(x - 122, y - 146); ctx.quadraticCurveTo(x, y - 224, x + 122, y - 146);
  ctx.quadraticCurveTo(x, y - 172, x - 122, y - 146); ctx.closePath(); ctx.fill();
  // Banner.
  const wave = Math.sin(G.time * 4) * 6;
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y - 208); ctx.lineTo(x, y - 262); ctx.stroke();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(x, y - 262); ctx.quadraticCurveTo(x + 34, y - 256 + wave, x + 62, y - 248 + wave);
  ctx.quadraticCurveTo(x + 32, y - 240 + wave, x, y - 238); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f9e79f';
  ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('烽', x + 24, y - 249 + wave * 0.5);
  // Brazier on the terrace (the objective).
  const bx = x, by = y - 50 + 0; // drawn at tower front; interact point is (3160,1690)
  const lit = G.stage >= 5;
  ctx.fillStyle = '#4a2c2a';
  ctx.beginPath(); ctx.ellipse(bx, by + 118, 40, 13, 0, 0, 6.29); ctx.fill();
  ctx.fillRect(bx - 30, by + 92, 60, 26);
  if (lit) {
    for (let i = 0; i < 5; i++) {
      const fh = 34 + Math.sin(G.time * 9 + i * 2) * 10;
      ctx.fillStyle = i % 2 ? 'rgba(255,140,40,0.9)' : 'rgba(255,205,80,0.95)';
      ctx.beginPath();
      ctx.moveTo(bx - 24 + i * 12, by + 96);
      ctx.quadraticCurveTo(bx - 18 + i * 12, by + 96 - fh, bx - 12 + i * 12, by + 96);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(90,90,90,0.35)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(bx + Math.sin(G.time + i) * 14, by + 40 - i * 42 - (G.time * 22 % 42), 15 + i * 7, 10 + i * 4, 0, 0, 6.29);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#6e4f2e';
    for (let i = -1; i <= 1; i++) { ctx.save(); ctx.translate(bx + i * 14, by + 96); ctx.rotate(i * 0.5); ctx.fillRect(-18, -4, 36, 8); ctx.restore(); }
    if (G.stage === 4) {
      const pulse = 0.6 + Math.sin(G.time * 4) * 0.4;
      ctx.strokeStyle = `rgba(245,197,66,${pulse})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(bx, by + 112, 56, 20, 0, 0, 6.29); ctx.stroke();
    }
  }
}

function drawHouse(h) {
  shadow(h.x, h.y + h.h / 2 + 10, h.w / 2 + 8, 16);
  ctx.fillStyle = h.wall;
  ctx.fillRect(h.x - h.w / 2, h.y - h.h / 2 + 18, h.w, h.h - 18);
  // Timber frame.
  ctx.strokeStyle = 'rgba(110,79,46,0.8)'; ctx.lineWidth = 5;
  ctx.strokeRect(h.x - h.w / 2, h.y - h.h / 2 + 18, h.w, h.h - 18);
  ctx.beginPath();
  ctx.moveTo(h.x - h.w / 6, h.y - h.h / 2 + 18); ctx.lineTo(h.x - h.w / 6, h.y + h.h / 2);
  ctx.moveTo(h.x + h.w / 6, h.y - h.h / 2 + 18); ctx.lineTo(h.x + h.w / 6, h.y + h.h / 2);
  ctx.stroke();
  // Door and windows with warm light.
  ctx.fillStyle = '#5d4037'; ctx.fillRect(h.x - 15, h.y + 4, 30, h.h / 2 - 4);
  ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.arc(h.x + 8, h.y + 26, 3, 0, 6.29); ctx.fill();
  for (const wx of [h.x - h.w / 3, h.x + h.w / 3]) {
    ctx.fillStyle = '#f9e2a8'; ctx.fillRect(wx - 14, h.y - 6, 28, 26);
    ctx.strokeStyle = '#6e4f2e'; ctx.lineWidth = 3; ctx.strokeRect(wx - 14, h.y - 6, 28, 26);
    ctx.beginPath(); ctx.moveTo(wx, h.y - 6); ctx.lineTo(wx, h.y + 20); ctx.stroke();
  }
  // Roof with upturned eaves.
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(h.x - h.w / 2 - 22, h.y - h.h / 2 + 26);
  ctx.quadraticCurveTo(h.x, h.y - h.h / 2 - 52, h.x + h.w / 2 + 22, h.y - h.h / 2 + 26);
  ctx.quadraticCurveTo(h.x, h.y - h.h / 2 + 2, h.x - h.w / 2 - 22, h.y - h.h / 2 + 26);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(h.x + i * (h.w / 7), h.y - h.h / 2 + 20);
    ctx.quadraticCurveTo(h.x + i * (h.w / 8), h.y - h.h / 2 - 18, h.x + i * (h.w / 11), h.y - h.h / 2 - 34 + Math.abs(i) * 5);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(h.x - h.w / 4, h.y - h.h / 2 - 40, h.w / 2, 9);
}

function drawStall(s) {
  shadow(s.x, s.y + 26, 52, 12);
  ctx.fillStyle = '#8a6a44'; ctx.fillRect(s.x - 44, s.y - 6, 88, 32);
  // Goods: fruit, cloth, jars.
  const goods = ['#e67e22', '#c0392b', '#27ae60', '#f1c40f', '#8e44ad', '#e67e22'];
  goods.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(s.x - 34 + i * 14, s.y + 4, 7, 0, 6.29); ctx.fill();
  });
  ctx.fillStyle = '#6e4f2e';
  ctx.fillRect(s.x - 48, s.y - 52, 6, 52); ctx.fillRect(s.x + 42, s.y - 52, 6, 52);
  // Striped awning.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#f7efdb' : s.c;
    ctx.beginPath();
    ctx.moveTo(s.x - 56 + i * 19, s.y - 34);
    ctx.lineTo(s.x - 46 + i * 19, s.y - 58);
    ctx.lineTo(s.x - 27 + i * 19, s.y - 58);
    ctx.lineTo(s.x - 37 + i * 19, s.y - 34);
    ctx.closePath(); ctx.fill();
  }
}

function drawTree(t) {
  const s = t.s, sway = Math.sin(G.time * 1.3 + t.sway) * 2.2;
  shadow(t.x + 8, t.y + 8, 30 * s, 10 * s);
  if (t.kind === 'bamboo') {
    for (let i = -2; i <= 2; i++) {
      const bx = t.x + i * 11 * s, top = t.y - (86 + (i + 2) * 9) * s;
      ctx.strokeStyle = i % 2 ? '#4e9a51' : '#5da860'; ctx.lineWidth = 6 * s;
      ctx.beginPath(); ctx.moveTo(bx, t.y);
      ctx.quadraticCurveTo(bx + sway, (t.y + top) / 2, bx + sway * 2 + i * 4, top); ctx.stroke();
      ctx.strokeStyle = 'rgba(30,80,40,0.6)'; ctx.lineWidth = 2;
      for (let k = 1; k < 5; k++) {
        const yy = t.y - k * 20 * s;
        ctx.beginPath(); ctx.moveTo(bx - 4, yy); ctx.lineTo(bx + 4 + sway * k * 0.4, yy); ctx.stroke();
      }
      ctx.fillStyle = '#6fbf73';
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.ellipse(bx + sway * 2 + (k - 1.5) * 13 * s, top + k * 9 * s, 15 * s, 5 * s, (k - 1.5) * 0.5, 0, 6.29);
        ctx.fill();
      }
    }
  } else if (t.kind === 'pine') {
    ctx.fillStyle = '#6e4f2e'; ctx.fillRect(t.x - 5 * s, t.y - 34 * s, 10 * s, 36 * s);
    const greens = ['#2e6b46', '#357a50', '#2a5f3e'];
    for (let i = 0; i < 3; i++) {
      const w = (58 - i * 14) * s, yy = t.y - (30 + i * 30) * s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(t.x - w + sway * i * 0.4, yy);
      ctx.lineTo(t.x + sway * (i + 1) * 0.5, yy - 44 * s);
      ctx.lineTo(t.x + w + sway * i * 0.4, yy);
      ctx.quadraticCurveTo(t.x, yy + 12 * s, t.x - w + sway * i * 0.4, yy);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#6e4f2e'; ctx.fillRect(t.x - 6 * s, t.y - 30 * s, 12 * s, 32 * s);
    const greens = ['#4e9a51', '#5da860', '#6fbf73', '#57a75e'];
    const blobs = [[0, -62, 40], [-30, -44, 30], [30, -44, 30], [-14, -82, 30], [16, -84, 28]];
    blobs.forEach(([ox, oy, r], i) => {
      ctx.fillStyle = greens[i % greens.length];
      ctx.beginPath(); ctx.arc(t.x + ox * s + sway, t.y + oy * s, r * s, 0, 6.29); ctx.fill();
    });
    ctx.fillStyle = 'rgba(245,183,208,0.8)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(t.x + Math.sin(i * 2.4 + t.sway) * 34 * s + sway, t.y - 60 * s + Math.cos(i * 1.9) * 26 * s, 3.2 * s, 0, 6.29);
      ctx.fill();
    }
  }
}

function drawHerb(h) {
  const bob = Math.sin(G.time * 2.6 + h.bob) * 4;
  const pulse = 0.55 + Math.sin(G.time * 3.4 + h.bob) * 0.3;
  ctx.fillStyle = `rgba(255,214,110,${0.35 * pulse})`;
  ctx.beginPath(); ctx.arc(h.x, h.y - 12 + bob, 30, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#3f7d3a'; ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(h.x, h.y + 8);
    ctx.quadraticCurveTo(h.x + i * 7, h.y - 8, h.x + i * 10, h.y - 20 + Math.abs(i) * 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd66e';
  ctx.beginPath(); ctx.ellipse(h.x, h.y - 22 + bob, 10, 14, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.ellipse(h.x, h.y - 22 + bob, 5, 9, 0, 0, 6.29); ctx.fill();
  if (G.stage === 1) {
    ctx.fillStyle = '#f7efdb';
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('✦', h.x, h.y - 46 + bob);
  }
}

function drawStone(s) {
  const bob = Math.sin(G.time * 2.2 + s.bob) * 4;
  ctx.fillStyle = 'rgba(140,230,255,0.30)';
  ctx.beginPath(); ctx.arc(s.x, s.y - 14 + bob, 24, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7fd4e8';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 34 + bob); ctx.lineTo(s.x + 12, s.y - 12 + bob);
  ctx.lineTo(s.x, s.y + 4 + bob); ctx.lineTo(s.x - 12, s.y - 12 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9f6ff';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 34 + bob); ctx.lineTo(s.x + 12, s.y - 12 + bob); ctx.lineTo(s.x, s.y - 12 + bob);
  ctx.closePath(); ctx.fill();
}

function drawPerson(x, y, face, robe, hat, walkPhase, name, isPlayer) {
  const bob = walkPhase ? Math.abs(Math.sin(walkPhase)) * 3 : Math.sin(G.time * 2 + x) * 1.2;
  shadow(x, y + 20, 19, 7);
  const step = walkPhase ? Math.sin(walkPhase) * 9 : 0;
  // Legs and boots.
  ctx.strokeStyle = '#3e3a4a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 6, y + 8 - bob); ctx.lineTo(x - 6 + step * 0.6, y + 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6, y + 8 - bob); ctx.lineTo(x + 6 - step * 0.6, y + 20); ctx.stroke();
  // Robe with sash and trim.
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 14 - bob);
  ctx.quadraticCurveTo(x - 17, y - 16 - bob, x - 9, y - 24 - bob);
  ctx.lineTo(x + 9, y - 24 - bob);
  ctx.quadraticCurveTo(x + 17, y - 16 - bob, x + 15, y + 14 - bob);
  ctx.quadraticCurveTo(x, y + 19 - bob, x - 15, y + 14 - bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 9, y - 23 - bob); ctx.lineTo(x, y - 8 - bob); ctx.lineTo(x + 9, y - 23 - bob); ctx.stroke();
  ctx.fillStyle = '#c9a86a'; ctx.fillRect(x - 13, y + 1 - bob, 26, 5);
  // Arms swing opposite the legs.
  ctx.strokeStyle = robe; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x - 12, y - 18 - bob); ctx.lineTo(x - 18, y - 2 - bob - step * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 12, y - 18 - bob); ctx.lineTo(x + 18, y - 2 - bob + step * 0.5); ctx.stroke();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(x - 18, y - 1 - bob - step * 0.5, 4.5, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 18, y - 1 - bob + step * 0.5, 4.5, 0, 6.29); ctx.fill();
  // Head, hair, hat.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(x, y - 34 - bob, 11, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2e2a33';
  ctx.beginPath(); ctx.arc(x, y - 38 - bob, 11, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillRect(x - 3, y - 52 - bob, 6, 8); // topknot
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.ellipse(x, y - 43 - bob, 19, 6, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y - 47 - bob, 10, 7, 0, Math.PI, 0); ctx.fill();
  // Eyes look toward facing.
  const ex = Math.cos(face) * 3.4, ey = Math.sin(face) * 2;
  ctx.fillStyle = '#2e2a33';
  ctx.beginPath(); ctx.arc(x - 4 + ex, y - 33 - bob + ey, 1.7, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 4 + ex, y - 33 - bob + ey, 1.7, 0, 6.29); ctx.fill();
  if (name) {
    ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(name).width + 16;
    ctx.fillStyle = isPlayer ? 'rgba(146,43,33,0.85)' : 'rgba(24,32,26,0.72)';
    rrPath(x - w / 2, y - 78 - bob, w, 21, 9); ctx.fill();
    ctx.fillStyle = '#f7efdb'; ctx.fillText(name, x, y - 67 - bob);
  }
}

function drawHorse(x, y, face, phase, ridden) {
  const dir = Math.cos(face) >= 0 ? 1 : -1;
  const gallop = phase ? Math.sin(phase) : 0;
  const bob = phase ? Math.abs(Math.cos(phase)) * 4 : Math.sin(G.time * 1.8) * 1.4;
  shadow(x, y + 30, 52, 13);
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(dir, 1);
  // Legs.
  ctx.strokeStyle = '#6e4630'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  const legSwing = phase ? gallop * 18 : 0;
  for (const [lx, ph] of [[-32, 0], [-22, 0.5], [26, 0.5], [36, 0]]) {
    ctx.beginPath(); ctx.moveTo(lx, 12);
    ctx.lineTo(lx + (ph ? -legSwing : legSwing) * 0.7, 34);
    ctx.stroke();
  }
  // Tail.
  ctx.strokeStyle = '#3e2a1e'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-48, -8);
  ctx.quadraticCurveTo(-66, 6 + gallop * 5, -60, 30); ctx.stroke();
  // Body.
  ctx.fillStyle = '#8a5a3b';
  ctx.beginPath(); ctx.ellipse(0, 0, 52, 24, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#9c6a45';
  ctx.beginPath(); ctx.ellipse(-4, -7, 44, 16, 0, 0, 6.29); ctx.fill();
  // Neck and head.
  ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 21;
  ctx.beginPath(); ctx.moveTo(38, -8); ctx.lineTo(62, -34); ctx.stroke();
  ctx.fillStyle = '#8a5a3b';
  ctx.beginPath(); ctx.ellipse(74, -36, 20, 11, 0.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#6e4630';
  ctx.beginPath(); ctx.ellipse(88, -28, 9, 7, 0.5, 0, 6.29); ctx.fill();
  // Mane and ears.
  ctx.strokeStyle = '#3e2a1e'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(34, -16); ctx.quadraticCurveTo(48, -40, 60, -50); ctx.stroke();
  ctx.fillStyle = '#6e4630';
  ctx.beginPath(); ctx.moveTo(56, -48); ctx.lineTo(60, -62); ctx.lineTo(66, -48); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e2a33';
  ctx.beginPath(); ctx.arc(70, -40, 3, 0, 6.29); ctx.fill();
  // Saddle blanket and saddle.
  ctx.fillStyle = '#922b21'; ctx.fillRect(-20, -24, 42, 26);
  ctx.fillStyle = '#f5c542'; ctx.fillRect(-20, -4, 42, 5);
  ctx.fillStyle = '#5d4037';
  ctx.beginPath(); ctx.ellipse(1, -25, 19, 9, 0, 0, 6.29); ctx.fill();
  // Bridle.
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(62, -44); ctx.lineTo(86, -30); ctx.stroke();
  ctx.restore();
  if (!ridden) {
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    const label = dist(player.x, player.y, x, y) < 120 ? 'Chestnut · F to ride' : 'Chestnut';
    const w = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(24,32,26,0.72)';
    rrPath(x - w / 2, y - 92, w, 21, 9); ctx.fill();
    ctx.fillStyle = '#f7efdb'; ctx.fillText(label, x, y - 81);
  }
}

function drawEnemy(e) {
  if (e.kind === 'wolf') {
    const dir = Math.cos(e.face) >= 0 ? 1 : -1;
    shadow(e.x, e.y + 16, 34, 9);
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(dir, 1);
    ctx.strokeStyle = '#5d6d7e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    const sw = Math.sin(e.phase) * 10;
    for (const [lx, s] of [[-20, 1], [-12, -1], [16, -1], [24, 1]]) {
      ctx.beginPath(); ctx.moveTo(lx, 6); ctx.lineTo(lx + sw * s * 0.6, 20); ctx.stroke();
    }
    ctx.strokeStyle = '#4a5a6a'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-32, -4); ctx.quadraticCurveTo(-48, 2, -50, 14); ctx.stroke();
    ctx.fillStyle = e.hurtT > 0 ? '#d98880' : '#6b7d8f';
    ctx.beginPath(); ctx.ellipse(0, 0, 36, 16, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7d8fa3';
    ctx.beginPath(); ctx.ellipse(38, -8, 16, 11, 0.35, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#5d6d7e';
    ctx.beginPath(); ctx.moveTo(28, -18); ctx.lineTo(31, -30); ctx.lineTo(37, -18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(40, -18); ctx.lineTo(44, -29); ctx.lineTo(48, -17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f39c12';
    ctx.beginPath(); ctx.arc(42, -11, 2.6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(48, -2); ctx.lineTo(51, 4); ctx.lineTo(54, -2); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    drawPerson(e.x, e.y, e.face, e.hurtT > 0 ? '#c0392b' : '#4a3b2e', '#2e2a33', e.phase, null, false);
    // Bandit blade and headscarf.
    const hx = e.x + Math.cos(e.face) * 26, hy = e.y - 6 + Math.sin(e.face) * 14;
    ctx.strokeStyle = '#d5d8dc'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(e.face - 0.5) * 34, hy + Math.sin(e.face - 0.5) * 34); ctx.stroke();
    ctx.fillStyle = '#922b21'; ctx.fillRect(e.x - 12, e.y - 48, 24, 7);
  }
  // HP bar.
  const w = 54;
  ctx.fillStyle = 'rgba(20,20,20,0.65)';
  rrPath(e.x - w / 2, e.y - 66, w, 8, 4); ctx.fill();
  ctx.fillStyle = e.kind === 'wolf' ? '#f39c12' : '#e74c3c';
  rrPath(e.x - w / 2 + 1, e.y - 65, (w - 2) * clamp(e.hp / e.maxHp, 0, 1), 6, 3); ctx.fill();
}

function drawPlayer() {
  const p = player;
  if (p.mounted) {
    drawHorse(p.x, p.y + 6, p.face, p.walkPhase, true);
    drawPerson(p.x, p.y - 34, p.face, '#2471a3', '#c9a86a', 0, 'Shen Du', true);
  } else {
    const roll = p.rollT > 0;
    if (roll) {
      ctx.save(); ctx.translate(p.x, p.y - 8); ctx.rotate((0.34 - p.rollT) / 0.34 * Math.PI * 2 * (Math.cos(p.face) >= 0 ? 1 : -1));
      ctx.translate(-p.x, -(p.y - 8));
      drawPerson(p.x, p.y, p.face, '#2471a3', '#c9a86a', 0, null, true);
      ctx.restore();
    } else {
      drawPerson(p.x, p.y, p.face, p.hurtT > 0 ? '#c0392b' : '#2471a3', '#c9a86a', p.walkPhase, 'Shen Du', true);
    }
  }
  // Red scarf streaming behind.
  const sx = p.x - Math.cos(p.face) * 12, sy = (p.mounted ? p.y - 58 : p.y - 26);
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(
    sx - Math.cos(p.face) * 22, sy - Math.sin(p.face) * 10 + Math.sin(G.time * 6) * 5,
    sx - Math.cos(p.face) * 42, sy - Math.sin(p.face) * 16 + Math.sin(G.time * 6 + 1) * 8);
  ctx.stroke();
  // Sword: sheathed at the hip, flashing in an arc when slashing.
  const hipX = p.x + 14, hipY = (p.mounted ? p.y - 36 : p.y - 2);
  if (p.slashT > 0) {
    const t = 1 - p.slashT / 0.22;
    const a0 = p.face - 1.25 + t * 2.5;
    ctx.strokeStyle = 'rgba(220,245,255,0.9)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(p.x, p.y - 14, 74, a0 - 0.7, a0); ctx.stroke();
    ctx.strokeStyle = 'rgba(140,210,240,0.45)'; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(p.x, p.y - 14, 66, a0 - 0.85, a0 - 0.1); ctx.stroke();
    ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 14);
    ctx.lineTo(p.x + Math.cos(a0) * 82, p.y - 14 + Math.sin(a0) * 82); ctx.stroke();
  } else if (!p.mounted) {
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(hipX - 8, hipY - 8); ctx.lineTo(hipX + 16, hipY + 18); ctx.stroke();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hipX - 12, hipY - 12); ctx.lineTo(hipX - 4, hipY - 4); ctx.stroke();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.arc(hipX - 14, hipY - 8, 4, 0, 6.29); ctx.fill();
  }
  // Objective marker bounce over the target when close.
  const target = QUESTS[G.stage].target && QUESTS[G.stage].target();
  if (target && dist(p.x, p.y, target[0], target[1]) < 700 && G.mode === 'play') {
    const bobY = Math.sin(G.time * 4) * 6;
    ctx.fillStyle = '#f5c542';
    ctx.beginPath();
    ctx.moveTo(target[0], target[1] - 96 + bobY);
    ctx.lineTo(target[0] - 13, target[1] - 122 + bobY);
    ctx.lineTo(target[0] + 13, target[1] - 122 + bobY);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9a7b1e'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawMountains(view) {
  // Ring of peaks that fences the world.
  const peaks = [];
  for (let x = 40; x < WORLD.w; x += 150) { peaks.push([x + Math.sin(x) * 30, 66]); peaks.push([x + Math.cos(x) * 30, WORLD.h - 66]); }
  for (let y = 160; y < WORLD.h - 120; y += 150) { peaks.push([66, y]); peaks.push([WORLD.w - 66, y]); }
  for (const [x, y] of peaks) {
    if (x < view.x1 - 160 || x > view.x2 + 160 || y < view.y1 - 160 || y > view.y2 + 160) continue;
    const h = 120 + Math.abs(Math.sin(x * 0.7 + y)) * 70;
    ctx.fillStyle = '#5b7a6e';
    ctx.beginPath();
    ctx.moveTo(x - 105, y + 44); ctx.lineTo(x, y - h); ctx.lineTo(x + 105, y + 44);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6d8f80';
    ctx.beginPath();
    ctx.moveTo(x, y - h); ctx.lineTo(x + 105, y + 44); ctx.lineTo(x + 18, y + 44);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f8f7';
    ctx.beginPath();
    ctx.moveTo(x - 24, y - h + 38); ctx.lineTo(x, y - h); ctx.lineTo(x + 24, y - h + 38);
    ctx.lineTo(x + 9, y - h + 28); ctx.lineTo(x, y - h + 40); ctx.lineTo(x - 10, y - h + 27);
    ctx.closePath(); ctx.fill();
  }
}

function drawLandmarkLabels(seen) {
  for (const L of LANDMARKS) {
    if (!seen(L.x, L.y, 60)) continue;
    const y = L.y - (L.name === 'Frontier Watchtower' ? 300 : L.name === 'Cliff Shrine' ? 168 : 150);
    ctx.font = 'bold 21px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = `${L.name} · ${L.sub}`;
    const w = ctx.measureText(label).width + 30;
    ctx.fillStyle = 'rgba(24,32,26,0.66)';
    rrPath(L.x - w / 2, y - 17, w, 34, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(232,201,138,0.7)'; ctx.lineWidth = 1.6;
    rrPath(L.x - w / 2, y - 17, w, 34, 16); ctx.stroke();
    ctx.fillStyle = '#f7efdb'; ctx.fillText(label, L.x, y + 1);
  }
}

function drawRouteDots() {
  const q = QUESTS[G.stage];
  if (!q.target || G.mode === 'title') return;
  const t = q.target(); if (!t) return;
  const d = dist(player.x, player.y, t[0], t[1]);
  const steps = Math.floor(d / 64);
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const x = lerp(player.x, t[0], f), y = lerp(player.y, t[1], f) - Math.sin(f * Math.PI) * 6;
    const pulse = 0.45 + Math.sin(G.time * 5 - i * 0.7) * 0.35;
    ctx.fillStyle = `rgba(245,197,66,${pulse})`;
    ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(120,85,10,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
}

// ------------------------------------------------------------------ HUD
function drawMinimap(x, y, w, h, big) {
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.save();
  rrPath(x, y, w, h, 12); ctx.clip();
  ctx.fillStyle = '#8fbc72'; ctx.fillRect(x, y, w, h);
  // River ribbon.
  ctx.strokeStyle = '#57aec4'; ctx.lineWidth = Math.max(5, RIVER_HALF * 2 * sx); ctx.lineCap = 'round';
  ctx.beginPath();
  for (let wy = 0; wy <= WORLD.h; wy += 120) {
    const px = x + riverX(wy) * sx, py = y + wy * sy;
    wy === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Roads.
  ctx.strokeStyle = '#e4d2a4'; ctx.lineWidth = big ? 5 : 3;
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => i ? ctx.lineTo(x + rx * sx, y + ry * sy) : ctx.moveTo(x + rx * sx, y + ry * sy));
    ctx.stroke();
  }
  // Bridge.
  ctx.strokeStyle = '#9a7448'; ctx.lineWidth = big ? 8 : 5;
  ctx.beginPath();
  ctx.moveTo(x + BRIDGE.x1 * sx, y + 1200 * sy);
  ctx.lineTo(x + BRIDGE.x2 * sx, y + 1200 * sy);
  ctx.stroke();
  // Forests: a dot for every few real trees, plus the mountain ring.
  ctx.fillStyle = 'rgba(46,107,70,0.75)';
  for (let i = 0; i < trees.length; i += 3) {
    const t = trees[i];
    ctx.beginPath(); ctx.arc(x + t.x * sx, y + t.y * sy, big ? 4.5 : 2.6, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = 'rgba(91,122,110,0.9)';
  const tick = big ? 13 : 8;
  for (let mx = 90; mx < WORLD.w; mx += 170) {
    for (const my of [80, WORLD.h - 80]) {
      ctx.beginPath();
      ctx.moveTo(x + mx * sx - tick, y + my * sy + tick * 0.6);
      ctx.lineTo(x + mx * sx, y + my * sy - tick);
      ctx.lineTo(x + mx * sx + tick, y + my * sy + tick * 0.6);
      ctx.closePath(); ctx.fill();
    }
  }
  for (let my = 240; my < WORLD.h - 160; my += 170) {
    for (const mx of [80, WORLD.w - 80]) {
      ctx.beginPath();
      ctx.moveTo(x + mx * sx - tick, y + my * sy + tick * 0.6);
      ctx.lineTo(x + mx * sx, y + my * sy - tick);
      ctx.lineTo(x + mx * sx + tick, y + my * sy + tick * 0.6);
      ctx.closePath(); ctx.fill();
    }
  }
  // Town blocks.
  ctx.fillStyle = '#c98a5a';
  for (const hs of houses) ctx.fillRect(x + (hs.x - 40) * sx, y + (hs.y - 30) * sy, Math.max(3, 80 * sx), Math.max(3, 60 * sy));
  // Landmarks.
  for (const L of LANDMARKS) {
    const px = x + L.x * sx, py = y + L.y * sy;
    ctx.fillStyle = '#f7efdb';
    ctx.beginPath(); ctx.arc(px, py, big ? 6 : 4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#7d5a36'; ctx.lineWidth = 2; ctx.stroke();
    if (big) {
      ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#24351f';
      ctx.fillText(`${L.name} ${L.sub}`, px, py - 14);
    }
  }
  // Quest route + marker.
  const q = QUESTS[G.stage];
  const t = q.target && q.target();
  if (t) {
    const px = x + player.x * sx, py = y + player.y * sy;
    const tx = x + t[0] * sx, ty = y + t[1] * sy;
    ctx.strokeStyle = '#f5c542'; ctx.lineWidth = big ? 4 : 3;
    ctx.setLineDash([2, big ? 11 : 8]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 1 + Math.sin(G.time * 5) * 0.25;
    ctx.fillStyle = '#f5c542';
    ctx.beginPath(); ctx.arc(tx, ty, (big ? 11 : 8) * pulse, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#9a7b1e'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#7d5a10';
    ctx.font = `bold ${big ? 15 : 11}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', tx, ty + 1);
  }
  // Horse and player.
  if (!player.mounted) {
    ctx.fillStyle = '#8a5a3b';
    ctx.beginPath(); ctx.arc(x + horse.x * sx, y + horse.y * sy, big ? 6 : 4, 0, 6.29); ctx.fill();
  }
  const px = x + player.x * sx, py = y + player.y * sy;
  ctx.save(); ctx.translate(px, py); ctx.rotate(player.face);
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(big ? 13 : 9, 0); ctx.lineTo(big ? -9 : -6, big ? 8 : 5.5); ctx.lineTo(big ? -9 : -6, big ? -8 : -5.5);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(232,201,138,0.9)'; ctx.lineWidth = 2.5;
  rrPath(x, y, w, h, 12); ctx.stroke();
  if (!big) text('Nine Rivers · M map', x + w / 2, y + h + 15, 13, 'rgba(247,239,219,0.92)', 'center', true);
}

function drawHUD() {
  if (G.mode === 'title') return;
  // Quest panel (top-left).
  const q = QUESTS[G.stage];
  panel(18, 16, 408, 118);
  text('⚔ ' + q.title, 38, 42, 19, '#f5c542', 'left', true);
  wrapText(q.obj, 38, 70, 372, 17, '#f7efdb');
  text(questProgress(), 38, 114, 15, '#a9d6a5', 'left', true);
  // Minimap (top-right).
  drawMinimap(VW - 252, 16, 234, 169, false);
  // Spirit stones + clock (top-center).
  panel(VW / 2 - 118, 16, 236, 44);
  text(`◆ Spirit stones ${G.stonesGot} / 12`, VW / 2, 31, 16, '#aee6f5', 'center', true);
  const mins = Math.floor(G.elapsed / 60), secs = Math.floor(G.elapsed % 60);
  text(`Journey ${mins}:${String(secs).padStart(2, '0')}`, VW / 2, 50, 13, 'rgba(247,239,219,0.85)', 'center');
  // HP / stamina (bottom-left).
  panel(18, VH - 96, 300, 80);
  text('Shen Du', 36, VH - 76, 16, '#f7efdb', 'left', true);
  text(player.mounted ? 'Riding Chestnut' : 'On foot', 302, VH - 76, 13, '#f5c542', 'right');
  bar(36, VH - 62, 264, 15, player.hp / player.maxHp, '#e74c3c', `HP ${Math.ceil(player.hp)}`);
  bar(36, VH - 40, 264, 12, player.stamina / 100, '#58b368', 'Stamina');
  // Controls reminder (bottom-right).
  panel(VW - 330, VH - 62, 312, 46, 0.6);
  text('WASD move · Click/J slash · Space roll', VW - 174, VH - 48, 13.5, 'rgba(247,239,219,0.92)', 'center');
  text('E talk · F horse · M map · H help', VW - 174, VH - 29, 13.5, 'rgba(247,239,219,0.92)', 'center');
  // Location toast.
  if (G.toastT > 0) {
    const a = clamp(G.toastT, 0, 1);
    ctx.globalAlpha = a;
    text(G.toast, VW / 2, 124, 40, '#ffffff', 'center', true);
    text(G.toastSub, VW / 2, 156, 20, '#f5c542', 'center', true);
    ctx.strokeStyle = 'rgba(245,197,66,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(VW / 2 - 130, 174); ctx.lineTo(VW / 2 + 130, 174); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Chapter banner.
  if (G.bannerT > 0) {
    const a = clamp(G.bannerT / 0.8, 0, 1);
    ctx.globalAlpha = a;
    panel(VW / 2 - 330, VH / 2 - 150, 660, 64, 0.82);
    text(G.banner, VW / 2, VH / 2 - 118, 27, '#f5c542', 'center', true);
    ctx.globalAlpha = 1;
  }
  // Hint line.
  if (G.hintT > 0) {
    ctx.globalAlpha = clamp(G.hintT, 0, 1);
    panel(VW / 2 - 320, VH - 118, 640, 40, 0.78);
    text(G.hint, VW / 2, VH - 98, 16.5, '#f7efdb', 'center');
    ctx.globalAlpha = 1;
  }
  // Interact prompt.
  if (G.mode === 'play') {
    const npc = npcs.find(n => dist(player.x, player.y, n.x, n.y) < 78);
    const atBrazier = G.stage === 4 && dist(player.x, player.y, 3160, 1690) < 95;
    const nearHorse = !player.mounted && dist(player.x, player.y, horse.x, horse.y) < 86;
    const prompt = atBrazier ? 'E — Light the signal brazier'
      : npc ? `E — Talk to ${npc.name}`
      : nearHorse ? 'F — Ride Chestnut' : '';
    if (prompt) {
      panel(VW / 2 - 190, VH - 172, 380, 42, 0.85);
      text(prompt, VW / 2, VH - 151, 18, '#f5c542', 'center', true);
    }
  }
}
function bar(x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rrPath(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { rrPath(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, (h - 4) / 2); ctx.fill(); }
  text(label, x + w / 2, y + h / 2 + 0.5, 11.5, '#ffffff', 'center', true);
}
function wrapText(str, x, y, maxW, size, color) {
  ctx.font = `${size}px Georgia, serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillText(line.trim(), x, yy); yy += size + 4; line = '';
    }
    line += word + ' ';
  }
  if (line.trim()) ctx.fillText(line.trim(), x, yy);
  return yy;
}

// ------------------------------------------------------------------ overlays
function drawTitle() {
  ctx.fillStyle = 'rgba(14,26,20,0.52)';
  ctx.fillRect(0, 0, VW, VH);
  panel(VW / 2 - 430, 66, 860, 520, 0.84);
  text('九 河 剑 旅', VW / 2, 128, 34, '#f5c542', 'center', true);
  text('Nine Rivers: A Sword Journey', VW / 2, 182, 52, '#f7efdb', 'center', true);
  ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(VW / 2 - 260, 220); ctx.lineTo(VW / 2 + 260, 220); ctx.stroke();
  const lines = [
    'A young sword traveler comes down from the pine hills to a valley',
    'where nine rivers meet — and where the east road has gone silent.',
    'Gather the ferryman\'s lantern-herbs, carry a sealed letter over',
    'the Plank Bridge, and light the signal fire so the whole valley',
    'knows the road is open again.',
  ];
  lines.forEach((l, i) => text(l, VW / 2, 256 + i * 30, 20, '#efe6cf', 'center'));
  text('WASD move · Shift sprint · Click/J slash · Space dodge roll', VW / 2, 424, 17, '#a9d6a5', 'center', true);
  text('E talk · F ride your horse · M big map · H help · P pause', VW / 2, 450, 17, '#a9d6a5', 'center', true);
  if (hasProgress()) {
    const status = G.stage >= 6
      ? `Journey complete · Spirit stones ${G.stonesGot} / 12 · the valley is yours to roam`
      : `Saved journey · ${QUESTS[G.stage].title} · Spirit stones ${G.stonesGot} / 12`;
    text(status, VW / 2, 480, 16, '#f5c542', 'center', true);
  }
  const pulse = 0.75 + Math.sin(G.time * 3.4) * 0.25;
  titleButtons().forEach((b, i) => {
    ctx.fillStyle = b.id === 'new' && confirmPending() ? 'rgba(146,43,33,0.95)' : i === 0 ? `rgba(146,43,33,${pulse})` : 'rgba(46,74,58,0.92)';
    rrPath(b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2.5;
    rrPath(b.x, b.y, b.w, b.h, 14); ctx.stroke();
    text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 21, '#ffffff', 'center', true);
  });
}

function drawDialogue() {
  const d = G.dialogue; if (!d) return;
  panel(150, VH - 196, VW - 300, 168, 0.92);
  ctx.fillStyle = '#922b21';
  rrPath(182, VH - 222, Math.max(190, d.name.length * 13 + 44), 42, 10); ctx.fill();
  ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2;
  rrPath(182, VH - 222, Math.max(190, d.name.length * 13 + 44), 42, 10); ctx.stroke();
  text(d.name, 206, VH - 200, 20, '#ffffff', 'left', true);
  wrapText(d.lines[d.i], 196, VH - 142, VW - 392, 21, '#f7efdb');
  text(d.i < d.lines.length - 1 ? 'E / Click ▸' : 'E / Click — close', VW - 196, VH - 52, 15, '#f5c542', 'right', true);
  text(`${d.i + 1} / ${d.lines.length}`, 196, VH - 52, 14, 'rgba(247,239,219,0.7)', 'left');
}

function drawBigMap() {
  ctx.fillStyle = 'rgba(14,26,20,0.62)';
  ctx.fillRect(0, 0, VW, VH);
  panel(120, 44, VW - 240, VH - 88, 0.94);
  text('Map of the Nine Rivers · 九河舆图', VW / 2, 82, 30, '#f5c542', 'center', true);
  drawMinimap(170, 112, VW - 340, VH - 216, true);
  const q = QUESTS[G.stage];
  text(`Objective: ${q.obj}`, VW / 2, VH - 78, 18, '#f7efdb', 'center', true);
  text('M or P to close · gold dots mark your route', VW / 2, VH - 52, 14.5, 'rgba(247,239,219,0.8)', 'center');
}

function drawHelp() {
  ctx.fillStyle = 'rgba(14,26,20,0.62)';
  ctx.fillRect(0, 0, VW, VH);
  panel(VW / 2 - 360, 70, 720, 580, 0.94);
  text('Traveler\'s Handbook', VW / 2, 116, 34, '#f5c542', 'center', true);
  const rows = [
    ['W A S D / Arrows', 'Move through the world'],
    ['Shift', 'Sprint (stamina) · gallop on horseback'],
    ['Mouse + Click / J', 'Sword slash toward the cursor'],
    ['Space', 'Dodge roll — brief invulnerability'],
    ['E', 'Talk, gather, light the brazier'],
    ['F', 'Mount / dismount Chestnut the horse'],
    ['M', 'Big map with landmarks and route'],
    ['H / P', 'This handbook / pause'],
    ['R / N', 'Wake in Reedmarket Town / new journey (clears save)'],
  ];
  rows.forEach(([k, v], i) => {
    text(k, VW / 2 - 310, 172 + i * 42, 19, '#f5c542', 'left', true);
    text(v, VW / 2 - 40, 172 + i * 42, 19, '#f7efdb', 'left');
  });
  text('Follow the gold route on the minimap. Twelve spirit stones', VW / 2, 574, 17, '#a9d6a5', 'center');
  text('hide in quiet places for those who wander. Press H to return.', VW / 2, 600, 17, '#a9d6a5', 'center');
}

function drawPause() {
  ctx.fillStyle = 'rgba(14,26,20,0.55)';
  ctx.fillRect(0, 0, VW, VH);
  panel(VW / 2 - 250, VH / 2 - 110, 500, 220, 0.92);
  text('Resting by the road', VW / 2, VH / 2 - 52, 34, '#f5c542', 'center', true);
  text('P or Esc to continue · H for the handbook', VW / 2, VH / 2 + 2, 18, '#f7efdb', 'center');
  text(QUESTS[G.stage].obj, VW / 2, VH / 2 + 40, 16, '#a9d6a5', 'center');
  text(confirmPending() ? '⚠ Press N again within 3s to confirm clearing your save (Esc cancels)' : 'N — new journey (clears your save, asks to confirm)', VW / 2, VH / 2 + 76, 15, confirmPending() ? '#ff9d8a' : '#f5c542', 'center', true);
}

function drawDone() {
  ctx.fillStyle = 'rgba(14,26,20,0.5)';
  ctx.fillRect(0, 0, VW, VH);
  panel(VW / 2 - 400, 110, 800, 470, 0.92);
  text('✦ The Road Is Open ✦', VW / 2, 172, 44, '#f5c542', 'center', true);
  text('Nine Rivers: A Sword Journey — complete', VW / 2, 220, 20, '#f7efdb', 'center');
  const mins = Math.floor(G.elapsed / 60), secs = Math.floor(G.elapsed % 60);
  const rating = G.stonesGot >= 10 ? 'S · Legend of the Nine Rivers'
    : G.stonesGot >= 7 ? 'A · Renowned sword traveler'
    : G.stonesGot >= 4 ? 'B · Trusted road-keeper' : 'C · A journey well begun';
  const rows = [
    ['Journey time', `${mins}:${String(secs).padStart(2, '0')}`],
    ['Spirit stones', `${G.stonesGot} / 12`],
    ['Foes bested', String(G.kills)],
    ['Rating', rating],
  ];
  rows.forEach(([k, v], i) => {
    text(k, VW / 2 - 250, 292 + i * 48, 21, '#a9d6a5', 'left', true);
    text(v, VW / 2 + 250, 292 + i * 48, 21, '#f7efdb', 'right', true);
  });
  doneButtons().forEach((b, i) => {
    ctx.fillStyle = b.id === 'new' && confirmPending() ? 'rgba(146,43,33,0.95)' : i === 0 ? 'rgba(146,43,33,0.92)' : 'rgba(46,74,58,0.92)';
    rrPath(b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2.5;
    rrPath(b.x, b.y, b.w, b.h, 14); ctx.stroke();
    text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 21, '#ffffff', 'center', true);
  });
}

// ------------------------------------------------------------------ shot scenes
// Deterministic compositions for screenshots: ?shot=1..4 renders real game
// states (title / town quest / horseback bridge crossing / big map).
function setupShot(n) {
  G.shot = n;
  G.startAt = performance.now() - 754000; // 12:34 on the journey clock
  G.elapsed = 754;
  G.stonesGot = 4;
  stones.slice(0, 4).forEach(s => { s.taken = true; });
  if (n === 1) {
    G.mode = 'title'; G.stage = 0; G.herbsGot = 0; G.stonesGot = 0; G.kills = 0;
    stones.forEach(s => { s.taken = false; });
    player.x = 1100; player.y = 1400; player.face = -1.2;
    horse.x = 862; horse.y = 1342; horse.face = 0.2;
  } else if (n === 2) {
    G.mode = 'play'; G.stage = 1; G.herbsGot = 2;
    herbs[0].taken = herbs[1].taken = true;
    player.x = 1175; player.y = 1310; player.face = -2.2; player.walkPhase = 1.2;
    horse.x = 862; horse.y = 1342; horse.face = 0.2;
    G.toast = 'Reedmarket Town'; G.toastSub = '芦市镇'; G.toastT = 3;
    G.hint = 'River-lantern herb gathered (2 / 5) — three more glow along the west bank';
    G.hintT = 3.2;
  } else if (n === 3) {
    G.mode = 'play'; G.stage = 3;
    player.x = 2180; player.y = 1206; player.face = 0.05; player.mounted = true;
    player.walkPhase = 2.1; player.stamina = 82;
    horse.x = player.x; horse.y = player.y; horse.face = player.face;
    G.toast = 'Plank Bridge'; G.toastSub = '长桥'; G.toastT = 3;
    G.hint = 'Riding Chestnut — the sealed letter rides with you to the Cliff Shrine';
    G.hintT = 3.2;
  } else if (n === 4) {
    G.mode = 'map'; G.stage = 5; G.stonesGot = 7;
    stones.slice(0, 7).forEach(s => { s.taken = true; });
    player.x = 3096; player.y = 1848; player.face = -0.9;
    horse.x = 3020; horse.y = 1905; horse.face = 2.8;
  }
  G.cam.x = clamp(player.x, VW / 2 - 60, WORLD.w - VW / 2 + 60);
  G.cam.y = clamp(player.y, VH / 2 - 60, WORLD.h - VH / 2 + 60);
  G.place = 'shot';
}

// ------------------------------------------------------------------ main loop
function render() {
  drawWorld();
  drawHUD();
  if (G.mode === 'title') drawTitle();
  else if (G.mode === 'dialogue') drawDialogue();
  else if (G.mode === 'map') drawBigMap();
  else if (G.mode === 'help') drawHelp();
  else if (G.mode === 'pause') drawPause();
  else if (G.mode === 'done') drawDone();
}

loadGame();
const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) setupShot(parseInt(shotParam, 10) || 1);
G.cam.x = clamp(player.x, VW / 2 - 60, WORLD.w - VW / 2 + 60);
G.cam.y = clamp(player.y, VH / 2 - 60, WORLD.h - VH / 2 + 60);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for headless play-tests.
window.__game = { G, player, horse, enemies, herbs, stones, npcs, QUESTS, blocked, inRiver, onBridge, startGame, newGame, requestNewGame, confirmPending, hasProgress, titleButtons, doneButtons };
