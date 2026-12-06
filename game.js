// =====================================================
// Gold Miner - HTML5 Canvas game
// Plain JavaScript, no libraries, no build step.
// Sound and music live in audio.js (the `Sound` object).
// =====================================================

// ---------- 1. Setup ----------
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// The game world is measured in "game units", not screen pixels.
// The shorter side is always 600 units, and the longer side
// stretches to match the screen shape, so the game fills the whole
// screen in both portrait and landscape. See resize() below.
let W = 800;              // world width  (changes with the screen)
let H = 600;              // world height (changes with the screen)
const GROUND_Y = 120;     // where the dirt starts
const PIVOT = { x: W / 2, y: 95 }; // where the rope hangs from
const LEVEL_TIME = 60;    // seconds per level
const gameBox = document.getElementById("game-box");

const $ = (id) => document.getElementById(id);
const overlay = $("overlay");
const overlayTitle = $("overlay-title");
const overlayText = $("overlay-text");
const overlayBtn = $("overlay-btn");
const shop = $("shop");
const shopTitle = $("shop-title");
const shopMoney = $("shop-money");
const shopGoal = $("shop-goal");
const shopItems = $("shop-items");
const shopNext = $("shop-next");
const dynBtn = $("dyn-btn");
const musicBtn = $("music-btn");
const soundBtn = $("sound-btn");
const fsBtn = $("fs-btn");

// ---------- 2. Character image ----------
// Put your own picture at assets/miner.png (a PNG with a transparent
// background works best). If it is missing, a drawn miner is used instead.
const minerImg = new Image();
let minerImgReady = false;
minerImg.onload = () => { minerImgReady = true; };
minerImg.src = "assets/miner.png";

// ---------- 3. Item types ----------
// weight = how slowly it is pulled up (higher = slower)
const ITEM_TYPES = {
  goldSmall: { radius: 14, value: 50,  weight: 1.0 },
  goldMed:   { radius: 24, value: 150, weight: 2.0 },
  goldBig:   { radius: 38, value: 500, weight: 4.0 },
  rockSmall: { radius: 20, value: 20,  weight: 2.5 },
  rockBig:   { radius: 32, value: 50,  weight: 5.0 },
  diamond:   { radius: 11, value: 600, weight: 0.8 },
  bag:       { radius: 17, value: 0,   weight: 1.5 }, // value decided when caught
};

// ---------- 4. Shop articles ----------
// "base" price grows with the level. Boosts last for the next level only.
const SHOP_ITEMS = [
  { id: "dynamite", name: "Dynamite",       base: 120, desc: "Blow up whatever is on your hook. Press ↑ or D." },
  { id: "strength", name: "Strength Drink", base: 220, desc: "Pull items up 50% faster next level." },
  { id: "clover",   name: "Lucky Clover",   base: 180, desc: "Mystery bags give bigger prizes next level." },
  { id: "rockbook", name: "Rock Book",      base: 60,  desc: "Rocks are worth 3x next level." },
  { id: "polish",   name: "Diamond Polish", base: 260, desc: "Diamonds are worth 50% more next level." },
  { id: "clock",    name: "Pocket Watch",   base: 160, desc: "+15 seconds on the clock next level." },
];

// Small SVG icons for the shop cards
const ICONS = {
  dynamite: `<svg viewBox="0 0 48 48"><rect x="10" y="18" width="8" height="24" rx="2" fill="#d32f2f"/><rect x="20" y="18" width="8" height="24" rx="2" fill="#e53935"/><rect x="30" y="18" width="8" height="24" rx="2" fill="#d32f2f"/><rect x="8" y="26" width="32" height="4" fill="#5d4037"/><path d="M24 18 Q26 10 32 8" stroke="#ccc" stroke-width="2" fill="none"/><circle cx="33" cy="7" r="4" fill="#ffca28"/></svg>`,
  strength: `<svg viewBox="0 0 48 48"><rect x="20" y="4" width="8" height="8" fill="#8d6e63"/><path d="M18 12 h12 v6 l4 6 v18 a3 3 0 0 1 -3 3 h-14 a3 3 0 0 1 -3 -3 v-18 l4 -6z" fill="#43a047"/><rect x="16" y="26" width="16" height="10" fill="#fff59d"/><text x="24" y="34" font-size="8" text-anchor="middle" fill="#2e7d32" font-weight="bold">STR</text></svg>`,
  clover: `<svg viewBox="0 0 48 48"><circle cx="24" cy="14" r="8" fill="#43a047"/><circle cx="15" cy="24" r="8" fill="#4caf50"/><circle cx="33" cy="24" r="8" fill="#4caf50"/><circle cx="24" cy="30" r="7" fill="#388e3c"/><path d="M24 30 Q26 40 22 46" stroke="#2e7d32" stroke-width="3" fill="none"/></svg>`,
  rockbook: `<svg viewBox="0 0 48 48"><rect x="8" y="6" width="32" height="38" rx="3" fill="#6d4c41"/><rect x="11" y="6" width="3" height="38" fill="#4e342e"/><polygon points="18,30 22,20 32,18 36,28 30,36 20,36" fill="#9e9e9e" stroke="#616161" stroke-width="2"/></svg>`,
  polish: `<svg viewBox="0 0 48 48"><polygon points="24,6 40,22 24,44 8,22" fill="#7df9ff" stroke="#fff" stroke-width="2"/><polygon points="24,6 30,22 24,44 18,22" fill="#b2fcff"/><circle cx="38" cy="8" r="3" fill="#fff"/></svg>`,
  clock: `<svg viewBox="0 0 48 48"><circle cx="24" cy="26" r="17" fill="#ffd54f" stroke="#b8860b" stroke-width="3"/><circle cx="24" cy="26" r="13" fill="#fffde7"/><rect x="21" y="4" width="6" height="6" fill="#b8860b"/><path d="M24 26 V17 M24 26 L31 30" stroke="#3e2723" stroke-width="2.5" stroke-linecap="round"/></svg>`,
};

// ---------- 5. Game state ----------
let state = "menu"; // "menu" | "playing" | "shop" | "gameOver"
let level = 1;
let score = 0;
let displayScore = 0;   // animated number shown in the HUD
let target = 0;
let timeLeft = LEVEL_TIME;
let lastTickSecond = 0;
let items = [];
let popups = [];        // floating "+$150" texts
let particles = [];     // sparkles, dust, explosions
let dynamite = 0;
let boosts = {};        // active shop boosts for this level
let shopOffers = [];
let shake = 0;          // screen shake time left
let fade = 0;           // level start fade-in
let elapsed = 0;        // total time, used for animations
let winchAngle = 0;
let highScore = loadHighScore();

const clouds = [
  { x: 80,  y: 30, s: 1.0, speed: 8 },
  { x: 330, y: 55, s: 0.7, speed: 12 },
  { x: 620, y: 25, s: 1.2, speed: 6 },
];

const hook = {
  angle: 0,        // radians, 0 = straight down
  swingDir: 1,     // 1 or -1
  length: 30,      // current rope length
  minLength: 30,
  mode: "swing",   // "swing" | "extend" | "retract"
  caught: null,    // the item on the hook
};

// ---------- 6. Helpers ----------
function rand(min, max) { return Math.random() * (max - min) + min; }
function randInt(min, max) { return Math.floor(rand(min, max + 1)); }

function loadHighScore() {
  try { return Number(localStorage.getItem("goldMinerHighScore")) || 0; }
  catch (e) { return 0; }
}

function saveHighScore() {
  if (score > highScore) {
    highScore = score;
    try { localStorage.setItem("goldMinerHighScore", String(highScore)); } catch (e) { /* ignore */ }
  }
}

// Goal for each level (cumulative money)
function targetForLevel(n) {
  let t = 0;
  for (let i = 1; i <= n; i++) t += 400 + i * 250;
  return t; // level 1 = 650, level 2 = 1550, level 3 = 2700 ...
}

function hookTip() {
  return {
    x: PIVOT.x + Math.sin(hook.angle) * hook.length,
    y: PIVOT.y + Math.cos(hook.angle) * hook.length,
  };
}

function burst(x, y, count, colors, { speed = 150, size = 4, gravity = 300, life = 0.8 } = {}) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const v = rand(speed * 0.3, speed);
    particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - speed * 0.3,
      life: rand(life * 0.5, life),
      maxLife: life,
      size: rand(size * 0.5, size),
      color: colors[randInt(0, colors.length - 1)],
      gravity,
    });
  }
}

function addPopup(text, color = "#1b7a1b") {
  popups.push({ text, color, x: PIVOT.x + 150, y: PIVOT.y - 20, life: 1.3 });
}

// ---------- 7. Level generation ----------
function lumpyShape(points, min, max) {
  const shape = [];
  for (let i = 0; i < points; i++) shape.push(rand(min, max));
  return shape;
}

function createItem(typeName, x, y) {
  const t = ITEM_TYPES[typeName];
  const item = {
    type: typeName, x, y,
    radius: t.radius, value: t.value, weight: t.weight,
    seed: Math.random(), // used to offset sparkle animations
  };
  if (typeName.startsWith("rock")) item.shape = lumpyShape(9, 0.75, 1.1);
  if (typeName.startsWith("gold")) item.shape = lumpyShape(12, 0.88, 1.05);
  return item;
}

function placeItem(typeName) {
  const r = ITEM_TYPES[typeName].radius;
  for (let tries = 0; tries < 100; tries++) {
    const x = rand(r + 10, W - r - 10);
    const y = rand(GROUND_Y + 80 + r, H - r - 10);
    const overlaps = items.some((o) => Math.hypot(o.x - x, o.y - y) < o.radius + r + 8);
    if (!overlaps) {
      items.push(createItem(typeName, x, y));
      return;
    }
  }
}

function buildLevel() {
  items = [];
  // Bigger screens get a few more items so they don't look empty
  const area = W * (H - GROUND_Y);
  const factor = Math.min(1.6, Math.max(1, area / (800 * 480)));
  const counts = {
    goldBig: 1 + Math.floor(level / 2),
    goldMed: 3 + Math.floor(level / 2),
    goldSmall: 4,
    rockBig: 2 + Math.floor(level / 2),
    rockSmall: 3,
    diamond: level >= 2 ? Math.min(level - 1, 3) : 0,
    bag: 2,
  };
  ["goldBig", "rockBig", "goldMed", "rockSmall", "goldSmall", "diamond", "bag"].forEach((type) => {
    const n = Math.round(counts[type] * factor);
    for (let i = 0; i < n; i++) placeItem(type);
  });
}

// ---------- 7b. Fit to screen + rotation ----------
// Runs at start and whenever the window size or screen orientation changes.
function resize() {
  const rect = gameBox.getBoundingClientRect();
  const cssW = Math.max(1, rect.width);
  const cssH = Math.max(1, rect.height);
  const aspect = cssW / cssH;
  const oldW = W;
  const oldH = H;

  if (aspect >= 1) {
    // Landscape: keep height 600, stretch width
    H = 600;
    W = Math.round(600 * aspect);
  } else {
    // Portrait: keep width 600, stretch height (capped so the hook can still reach)
    W = 600;
    H = Math.min(Math.round(600 / aspect), 1500);
  }

  // Sharp drawing on high-resolution screens
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);

  PIVOT.x = W / 2;

  // Move items so they stay in the same relative spot after rotating
  if (oldW !== W || oldH !== H) {
    items.forEach((it) => {
      it.x = Math.min(Math.max(it.x * (W / oldW), it.radius), W - it.radius);
      it.y = GROUND_Y + (it.y - GROUND_Y) * ((H - GROUND_Y) / (oldH - GROUND_Y));
    });
    clouds.forEach((c) => { c.x = c.x * (W / oldW); });
  }
}

window.addEventListener("resize", resize);
window.addEventListener("orientationchange", () => setTimeout(resize, 250));
if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);

// ---------- 8. Game flow ----------
function startLevel() {
  target = targetForLevel(level);
  timeLeft = LEVEL_TIME + (boosts.clock ? 15 : 0);
  lastTickSecond = Math.ceil(timeLeft);
  popups = [];
  particles = [];
  hook.angle = 0;
  hook.length = hook.minLength;
  hook.mode = "swing";
  hook.caught = null;
  buildLevel();
  state = "playing";
  fade = 1;
  overlay.classList.add("hidden");
  shop.classList.add("hidden");
  updateButtons();
}

function newGame() {
  level = 1;
  score = 0;
  displayScore = 0;
  dynamite = 0;
  boosts = {};
  startLevel();
}

function endLevel() {
  hook.caught = null;
  if (score >= target) {
    Sound.sfx.win();
    openShop();
  } else {
    state = "gameOver";
    saveHighScore();
    Sound.sfx.lose();
    overlayTitle.textContent = "Game Over";
    overlayText.innerHTML = `You reached $${score} but needed $${target}.<br>Best score: $${highScore}`;
    overlayBtn.textContent = "Play Again";
    overlay.classList.remove("hidden");
  }
  updateButtons();
}

// ---------- 9. Shop ----------
function openShop() {
  state = "shop";
  boosts = {}; // last level's boosts expire

  // Pick 4 random articles with prices that grow each level
  const pool = [...SHOP_ITEMS].sort(() => Math.random() - 0.5).slice(0, 4);
  shopOffers = pool.map((item) => ({
    ...item,
    price: Math.round((item.base * (1 + level * 0.25) * rand(0.8, 1.2)) / 5) * 5,
    bought: false,
  }));

  shopTitle.textContent = `Level ${level} complete!`;
  shopGoal.textContent = `$${targetForLevel(level + 1)}`;
  shopNext.textContent = `Start Level ${level + 1}`;
  renderShop();
  shop.classList.remove("hidden");
}

function renderShop() {
  shopMoney.textContent = `$${score}`;
  shopItems.innerHTML = "";
  shopOffers.forEach((offer) => {
    const card = document.createElement("div");
    card.className = "shop-card" + (offer.bought ? " bought" : "");
    card.innerHTML = `
      ${ICONS[offer.id]}
      <h3>${offer.name}</h3>
      <p class="desc">${offer.desc}</p>
      <span class="price">$${offer.price}</span>
    `;
    const btn = document.createElement("button");
    btn.textContent = offer.bought ? "Bought" : "Buy";
    btn.disabled = offer.bought || score < offer.price;
    btn.addEventListener("click", () => buy(offer));
    card.appendChild(btn);
    shopItems.appendChild(card);
  });
}

function buy(offer) {
  if (offer.bought || score < offer.price) return;
  score -= offer.price;
  displayScore = score;
  offer.bought = true;
  if (offer.id === "dynamite") dynamite++;
  else boosts[offer.id] = true;
  Sound.sfx.buy();
  renderShop();
  updateButtons();
}

// ---------- 10. Dynamite ----------
function useDynamite() {
  if (state !== "playing" || hook.mode !== "retract" || !hook.caught || dynamite <= 0) return;
  dynamite--;
  const item = hook.caught;
  burst(item.x, item.y, 40, ["#ff9800", "#ffeb3b", "#f44336", "#555"], { speed: 260, size: 6, life: 0.9 });
  items = items.filter((i) => i !== item);
  hook.caught = null;
  shake = 0.4;
  Sound.sfx.boom();
  updateButtons();
}

// ---------- 11. Input + buttons ----------
function fireHook() {
  if (state === "playing" && hook.mode === "swing") {
    hook.mode = "extend";
    Sound.sfx.shoot();
  }
}

canvas.addEventListener("pointerdown", () => {
  Sound.init();
  fireHook();
});

document.addEventListener("keydown", (e) => {
  Sound.init();
  if (e.code === "Space" || e.code === "ArrowDown") {
    e.preventDefault(); // stop page scrolling
    if (state === "playing") fireHook();
    else if (state === "menu" || state === "gameOver") overlayBtn.click();
    else if (state === "shop") shopNext.click();
  } else if (e.code === "ArrowUp" || e.code === "KeyD") {
    e.preventDefault();
    useDynamite();
  } else if (e.code === "KeyM") {
    musicBtn.click();
  }
});

overlayBtn.addEventListener("click", () => {
  Sound.init();
  Sound.sfx.click();
  newGame();
});

shopNext.addEventListener("click", () => {
  Sound.sfx.click();
  level++;
  startLevel();
});

dynBtn.addEventListener("click", () => {
  Sound.init();
  useDynamite();
});

musicBtn.addEventListener("click", () => {
  Sound.init();
  Sound.toggleMusic();
  updateButtons();
});

soundBtn.addEventListener("click", () => {
  Sound.init();
  Sound.toggleSfx();
  updateButtons();
});

// Full screen (hides the browser bars). The screen can still rotate freely.
const fsSupported = document.fullscreenEnabled || document.webkitFullscreenEnabled;
if (!fsSupported) fsBtn.classList.add("hidden"); // e.g. iPhone Safari: use "Add to Home Screen" instead

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

fsBtn.addEventListener("click", () => {
  Sound.init();
  const el = document.documentElement;
  if (!isFullscreen()) {
    (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
  } else {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  }
});

["fullscreenchange", "webkitfullscreenchange"].forEach((evt) =>
  document.addEventListener(evt, () => {
    updateButtons();
    setTimeout(resize, 100);
  })
);

function updateButtons() {
  fsBtn.textContent = isFullscreen() ? "Exit Full Screen" : "Full Screen";
  dynBtn.textContent = `Dynamite (${dynamite})`;
  dynBtn.disabled = dynamite === 0;
  musicBtn.textContent = `Music: ${Sound.musicOn ? "On" : "Off"}`;
  soundBtn.textContent = `Sound: ${Sound.sfxOn ? "On" : "Off"}`;
}

// ---------- 12. Update (game logic) ----------
const SWING_SPEED = 1.6;     // radians per second
const MAX_ANGLE = 1.25;      // ~72 degrees
const EXTEND_SPEED = 420;    // pixels per second
const RETRACT_SPEED = 520;   // pixels per second (empty hook)

function update(dt) {
  elapsed += dt;

  // Things that animate on every screen
  clouds.forEach((c) => {
    c.x += c.speed * dt;
    if (c.x > W + 80) c.x = -80;
  });
  particles.forEach((p) => {
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  });
  particles = particles.filter((p) => p.life > 0);
  popups.forEach((p) => { p.y -= 40 * dt; p.life -= dt; });
  popups = popups.filter((p) => p.life > 0);
  shake = Math.max(0, shake - dt);
  fade = Math.max(0, fade - dt * 2);
  displayScore += (score - displayScore) * Math.min(1, dt * 8);
  if (Math.abs(score - displayScore) < 1) displayScore = score;

  // Swing the hook on the start screen too, so it looks alive
  if (state === "menu" || (state === "playing" && hook.mode === "swing")) {
    hook.angle += SWING_SPEED * hook.swingDir * dt;
    if (hook.angle > MAX_ANGLE) { hook.angle = MAX_ANGLE; hook.swingDir = -1; }
    if (hook.angle < -MAX_ANGLE) { hook.angle = -MAX_ANGLE; hook.swingDir = 1; }
  }

  if (state !== "playing") return;

  // Timer
  timeLeft -= dt;
  const sec = Math.ceil(timeLeft);
  if (sec !== lastTickSecond) {
    lastTickSecond = sec;
    if (sec <= 10 && sec > 0) Sound.sfx.tick();
  }
  if (timeLeft <= 0) {
    timeLeft = 0;
    endLevel();
    return;
  }

  if (hook.mode === "extend") {
    hook.length += EXTEND_SPEED * dt;
    winchAngle -= dt * 10;
    const tip = hookTip();

    if (tip.x < 0 || tip.x > W || tip.y > H) {
      hook.mode = "retract";
      Sound.sfx.miss();
    }

    for (const item of items) {
      if (Math.hypot(item.x - tip.x, item.y - tip.y) < item.radius + 6) {
        hook.caught = item;
        hook.mode = "retract";
        const isRock = item.type.startsWith("rock");
        isRock ? Sound.sfx.grabRock() : Sound.sfx.grab();
        burst(tip.x, tip.y, 10, isRock ? ["#9e9e9e", "#795548"] : ["#ffd54f", "#a1887f"], { speed: 100, size: 3 });
        break;
      }
    }
  }

  else if (hook.mode === "retract") {
    let speed = RETRACT_SPEED;
    if (hook.caught) speed = (RETRACT_SPEED / hook.caught.weight) * (boosts.strength ? 1.5 : 1);
    hook.length -= speed * dt;
    winchAngle += (speed / 30) * dt;

    if (hook.caught) {
      const tip = hookTip();
      hook.caught.x = tip.x + Math.sin(hook.angle) * hook.caught.radius;
      hook.caught.y = tip.y + Math.cos(hook.angle) * hook.caught.radius;
      // Dust trail while dragging something heavy
      if (hook.caught.weight >= 2.5 && Math.random() < 0.3) {
        burst(hook.caught.x, hook.caught.y + hook.caught.radius * 0.6, 1, ["#8d6e63"], { speed: 40, size: 3, gravity: 50, life: 0.5 });
      }
    }

    if (hook.length <= hook.minLength) {
      hook.length = hook.minLength;
      if (hook.caught) collect(hook.caught);
      hook.caught = null;
      hook.mode = "swing";
      if (items.length === 0) endLevel();
    }
  }
}

function collect(item) {
  items = items.filter((i) => i !== item);
  let value = item.value;

  if (item.type.startsWith("rock")) {
    if (boosts.rockbook) value *= 3;
    Sound.sfx.rock();
  } else if (item.type === "diamond") {
    if (boosts.polish) value = Math.round(value * 1.5);
    Sound.sfx.diamond();
    burst(PIVOT.x, PIVOT.y, 25, ["#7df9ff", "#ffffff", "#b2fcff"], { speed: 200, size: 4 });
  } else if (item.type === "bag") {
    // Surprise! Sometimes dynamite, usually money.
    if (Math.random() < 0.15) {
      dynamite++;
      updateButtons();
      addPopup("+1 Dynamite", "#c62828");
      Sound.sfx.buy();
      return;
    }
    value = (boosts.clover ? randInt(4, 20) : randInt(1, 16)) * 50;
    value >= 400 ? Sound.sfx.bigCollect() : Sound.sfx.collect();
  } else {
    value >= 300 ? Sound.sfx.bigCollect() : Sound.sfx.collect();
  }

  if (!item.type.startsWith("rock")) {
    burst(PIVOT.x, PIVOT.y, 20, ["#ffd700", "#fff59d", "#ffb300"], { speed: 180, size: 4 });
  }
  score += value;
  addPopup(`+$${value}`);
}

// ---------- 13. Drawing ----------
function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, "#6bbcff");
  sky.addColorStop(1, "#d6eeff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND_Y);

  // Sun
  ctx.fillStyle = "rgba(255, 236, 130, 0.9)";
  ctx.beginPath();
  ctx.arc(720, 40, 22 + Math.sin(elapsed * 2) * 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Clouds
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  clouds.forEach((c) => {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 16 * c.s, 0, Math.PI * 2);
    ctx.arc(c.x + 18 * c.s, c.y - 8 * c.s, 20 * c.s, 0, Math.PI * 2);
    ctx.arc(c.x + 38 * c.s, c.y, 16 * c.s, 0, Math.PI * 2);
    ctx.fill();
  });

  // Dirt with darker layers
  const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, H);
  dirt.addColorStop(0, "#b5793a");
  dirt.addColorStop(1, "#4a2b13");
  ctx.fillStyle = dirt;
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.08)";
  ctx.lineWidth = 6;
  for (let y = GROUND_Y + 90; y < H; y += 110) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.02 + y) * 8);
    ctx.stroke();
  }

  // Grass with little blades
  ctx.fillStyle = "#4caf50";
  ctx.fillRect(0, GROUND_Y - 6, W, 8);
  ctx.fillStyle = "#388e3c";
  for (let x = 4; x < W; x += 14) {
    const sway = Math.sin(elapsed * 2 + x) * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y - 4);
    ctx.lineTo(x + 3 + sway, GROUND_Y - 12);
    ctx.lineTo(x + 6, GROUND_Y - 4);
    ctx.fill();
  }
}

function drawWinch() {
  const x = PIVOT.x;
  const y = PIVOT.y;

  // Wooden stand
  ctx.fillStyle = "#6d4c2b";
  ctx.fillRect(x - 32, y - 6, 64, 12);
  ctx.fillRect(x - 28, y + 6, 8, GROUND_Y - y - 6);
  ctx.fillRect(x + 20, y + 6, 8, GROUND_Y - y - 6);

  // Spinning wheel with spokes
  ctx.save();
  ctx.translate(x, y - 4);
  ctx.rotate(winchAngle);
  ctx.fillStyle = "#555";
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#999";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(11, 0);
    ctx.stroke();
  }
  ctx.restore();
}

// Where the crank handle is right now (the miner's hand follows it)
function crankHandle() {
  return {
    x: PIVOT.x + 18 + Math.cos(winchAngle) * 8,
    y: PIVOT.y - 4 + Math.sin(winchAngle) * 8,
  };
}

function drawCrank() {
  const h = crankHandle();
  ctx.strokeStyle = "#333";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(PIVOT.x + 18, PIVOT.y - 4);
  ctx.lineTo(h.x, h.y);
  ctx.stroke();
  ctx.fillStyle = "#a1887f";
  ctx.beginPath();
  ctx.arc(h.x, h.y, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawMiner() {
  drawWinch();
  drawCrank();

  const working = state === "playing" && hook.mode !== "swing";
  const bob = working ? Math.sin(elapsed * 14) * 2 : Math.sin(elapsed * 2) * 1;

  if (minerImgReady) {
    // Your picture: scaled to 105px tall, standing to the right of the winch
    const h = 105;
    const w = (minerImg.width / minerImg.height) * h;
    ctx.drawImage(minerImg, PIVOT.x + 26, GROUND_Y - h - 2 + bob, w, h);
    return;
  }

  drawDrawnMiner(PIVOT.x + 52, GROUND_Y - 2, bob);
}

// Built-in miner, used when assets/miner.png isn't there
function drawDrawnMiner(cx, feetY, bob) {
  const top = feetY - 100 + bob;

  // Boots
  ctx.fillStyle = "#3e2723";
  ctx.fillRect(cx - 14, feetY - 8, 12, 8);
  ctx.fillRect(cx + 2, feetY - 8, 12, 8);

  // Legs (jeans)
  ctx.fillStyle = "#1e4f8a";
  ctx.fillRect(cx - 12, top + 62, 10, 32 - bob);
  ctx.fillRect(cx + 2, top + 62, 10, 32 - bob);

  // Shirt
  ctx.fillStyle = "#c62828";
  ctx.beginPath();
  ctx.roundRect(cx - 16, top + 30, 32, 36, 6);
  ctx.fill();
  // Overall straps + bib
  ctx.fillStyle = "#1e4f8a";
  ctx.fillRect(cx - 12, top + 46, 24, 20);
  ctx.fillRect(cx - 11, top + 30, 5, 18);
  ctx.fillRect(cx + 6, top + 30, 5, 18);
  ctx.fillStyle = "#ffd54f";
  ctx.fillRect(cx - 10, top + 46, 3, 3);
  ctx.fillRect(cx + 7, top + 46, 3, 3);

  // Back arm (resting)
  ctx.strokeStyle = "#b71c1c";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx + 12, top + 36);
  ctx.lineTo(cx + 18, top + 58);
  ctx.stroke();

  // Head
  ctx.fillStyle = "#f2c79a";
  ctx.beginPath();
  ctx.arc(cx, top + 18, 13, 0, Math.PI * 2);
  ctx.fill();
  // Beard
  ctx.fillStyle = "#6d4c41";
  ctx.beginPath();
  ctx.arc(cx, top + 22, 12, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.fill();
  // Eye + nose (facing left toward the winch)
  ctx.fillStyle = "#222";
  ctx.beginPath();
  ctx.arc(cx - 6, top + 15, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e0a878";
  ctx.beginPath();
  ctx.arc(cx - 11, top + 19, 3, 0, Math.PI * 2);
  ctx.fill();

  // Helmet with a glowing lamp
  ctx.fillStyle = "#fbc02d";
  ctx.beginPath();
  ctx.arc(cx, top + 10, 14, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(cx - 17, top + 9, 34, 4);
  const glow = 0.6 + Math.sin(elapsed * 4) * 0.2;
  ctx.fillStyle = `rgba(255, 255, 200, ${glow})`;
  ctx.beginPath();
  ctx.arc(cx - 10, top + 3, 4, 0, Math.PI * 2);
  ctx.fill();

  // Front arm turning the crank
  const hand = crankHandle();
  ctx.strokeStyle = "#c62828";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx - 10, top + 36);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();
  ctx.fillStyle = "#f2c79a";
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawHook() {
  const tip = hookTip();

  ctx.strokeStyle = "#3a3a3a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PIVOT.x, PIVOT.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();

  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(-hook.angle);
  ctx.fillStyle = "#666";
  ctx.fillRect(-5, -3, 10, 6);
  ctx.strokeStyle = "#555";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  const open = hook.caught ? 6 : 12;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(-open, 10); ctx.lineTo(-open + 4, 18);
  ctx.moveTo(0, 0); ctx.lineTo(open, 10);  ctx.lineTo(open - 4, 18);
  ctx.stroke();
  ctx.restore();
}

function shapePath(item) {
  ctx.beginPath();
  item.shape.forEach((scale, i) => {
    const a = (i / item.shape.length) * Math.PI * 2;
    const px = item.x + Math.cos(a) * item.radius * scale;
    const py = item.y + Math.sin(a) * item.radius * scale;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  });
  ctx.closePath();
}

function drawSparkle(x, y, size, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size * 0.25, y - size * 0.25);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x + size * 0.25, y + size * 0.25);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size * 0.25, y + size * 0.25);
  ctx.lineTo(x - size, y);
  ctx.lineTo(x - size * 0.25, y - size * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGold(item) {
  const r = item.radius;
  const g = ctx.createRadialGradient(item.x - r * 0.3, item.y - r * 0.3, r * 0.1, item.x, item.y, r);
  g.addColorStop(0, "#fff6a8");
  g.addColorStop(0.5, "#ffd000");
  g.addColorStop(1, "#a87400");
  ctx.fillStyle = g;
  shapePath(item);
  ctx.fill();
  ctx.strokeStyle = "rgba(120, 80, 0, 0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Twinkle: a short flash every few seconds
  const t = Math.sin(elapsed * 2.5 + item.seed * 20);
  drawSparkle(item.x + Math.cos(item.seed * 6) * r * 0.4, item.y - r * 0.35, r * 0.45, Math.pow(Math.max(0, t), 12));
}

function drawRock(item) {
  ctx.fillStyle = "#8a8a8a";
  ctx.strokeStyle = "#5c5c5c";
  ctx.lineWidth = 3;
  shapePath(item);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
  ctx.beginPath();
  ctx.arc(item.x - item.radius * 0.3, item.y - item.radius * 0.3, item.radius * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawDiamond(item) {
  const r = item.radius;
  ctx.save();
  ctx.shadowColor = "#7df9ff";
  ctx.shadowBlur = 10 + Math.sin(elapsed * 4 + item.seed * 10) * 6;
  ctx.fillStyle = "#7df9ff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(item.x, item.y - r);
  ctx.lineTo(item.x + r, item.y);
  ctx.lineTo(item.x, item.y + r);
  ctx.lineTo(item.x - r, item.y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  drawSparkle(item.x + r * 0.5, item.y - r * 0.6, r * 0.6, Math.pow(Math.max(0, Math.sin(elapsed * 3 + item.seed * 10)), 8));
}

function drawBag(item) {
  const wobble = Math.sin(elapsed * 3 + item.seed * 10) * 0.08;
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(wobble);
  ctx.fillStyle = "#c79b5b";
  ctx.beginPath();
  ctx.arc(0, 3, item.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-6, -item.radius - 4, 12, 8);
  ctx.fillStyle = "#8d6e3f";
  ctx.fillRect(-8, -item.radius + 2, 16, 3);
  ctx.fillStyle = "#3b2616";
  ctx.font = "bold 16px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", 0, 5);
  ctx.restore();
}

function drawItem(item) {
  if (item.type.startsWith("gold")) drawGold(item);
  else if (item.type.startsWith("rock")) drawRock(item);
  else if (item.type === "diamond") drawDiamond(item);
  else if (item.type === "bag") drawBag(item);
}

function drawParticles() {
  particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  });
  ctx.globalAlpha = 1;
}

function drawHUD() {
  // Panels behind the text for readability
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.roundRect(8, 8, 170, 56, 8);
  ctx.roundRect(W - 178, 8, 170, 56, 8);
  ctx.fill();

  ctx.font = "bold 20px Arial";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = "#1d1410";
  ctx.fillText(`Money: $${Math.round(displayScore)}`, 16, 14);
  ctx.fillStyle = score >= target ? "#1b7a1b" : "#1d1410";
  ctx.fillText(`Goal: $${target}`, 16, 38);

  ctx.textAlign = "right";
  const urgent = timeLeft <= 10;
  ctx.save();
  if (urgent) {
    // Pulse the timer in the last 10 seconds
    const s = 1 + Math.max(0, Math.sin(elapsed * 10)) * 0.15;
    ctx.translate(W - 16, 24);
    ctx.scale(s, s);
    ctx.translate(-(W - 16), -24);
  }
  ctx.fillStyle = urgent ? "#c62828" : "#1d1410";
  ctx.fillText(`Time: ${Math.ceil(timeLeft)}`, W - 16, 14);
  ctx.restore();
  ctx.fillStyle = "#1d1410";
  ctx.fillText(`Level: ${level}`, W - 16, 38);

  // Active boosts
  const active = SHOP_ITEMS.filter((s) => boosts[s.id]).map((s) => s.name);
  if (active.length) {
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "left";
    ctx.fillStyle = "#4a148c";
    ctx.fillText(active.join(" · "), 16, 70);
  }

  // Hint when dynamite can be used
  if (dynamite > 0 && hook.caught) {
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "center";
    ctx.fillStyle = "#b3261e";
    ctx.fillText("Press ↑ / D for dynamite", W / 2, H - 80);
  }

  // Floating "+$" texts
  ctx.textAlign = "center";
  ctx.font = "bold 24px Arial";
  popups.forEach((p) => {
    ctx.globalAlpha = Math.min(1, Math.max(p.life, 0));
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  });
  ctx.globalAlpha = 1;
}

function draw() {
  // Scale game units to real screen pixels
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  ctx.clearRect(0, 0, W, H);

  ctx.save();
  if (shake > 0) ctx.translate(rand(-8, 8) * shake * 2, rand(-8, 8) * shake * 2);
  drawBackground();
  items.forEach(drawItem);
  drawHook();
  drawMiner();
  drawParticles();
  ctx.restore();

  if (state !== "menu") drawHUD();

  if (fade > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${fade})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- 14. Main loop ----------
let lastTime = performance.now();

function loop(now) {
  // dt = seconds since last frame (capped so a tab switch doesn't break things)
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

// Older browsers: simple fallback for roundRect
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) {
    this.rect(x, y, w, h);
  };
}

resize();     // size the world to the screen first
buildLevel(); // show items behind the start screen
updateButtons();
requestAnimationFrame(loop);
