
const $ = id => document.getElementById(id);
const fa = n => Math.floor(n).toLocaleString("fa-IR");

let THREE;

try {
  THREE = await import(
    "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"
  );
} catch (e) {
  $("message").textContent = "بارگذاری موتور سه‌بعدی ناموفق بود.";
  $("loadingError").classList.remove("hidden");
  throw e;
}

$("message").textContent = "بازی آماده است!";
$("reloadBtn").addEventListener("click", () => location.reload());

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 65, 230);

const camera = new THREE.PerspectiveCamera(
  63, innerWidth / innerHeight, 0.1, 500
);
camera.position.set(0, 7.2, 13);
camera.lookAt(0, 1, -5);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
$("game").appendChild(renderer.domElement);

// نورپردازی آفتابی
scene.add(new THREE.HemisphereLight(0xdff4ff, 0x74814d, 2.1));

const sun = new THREE.DirectionalLight(0xfff0d0, 3.1);
sun.position.set(-35, 55, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

const sunBall = new THREE.Mesh(
  new THREE.SphereGeometry(7, 24, 24),
  new THREE.MeshBasicMaterial({ color: 0xffe69a })
);
sunBall.position.set(-48, 48, -115);
scene.add(sunBall);

// زمین و جاده
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(500, 500),
  new THREE.MeshStandardMaterial({ color: 0x79b96a })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.14;
ground.receiveShadow = true;
scene.add(ground);

const road = new THREE.Mesh(
  new THREE.PlaneGeometry(13, 440),
  new THREE.MeshStandardMaterial({ color: 0x343b43, roughness: 0.92 })
);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0, -160);
road.receiveShadow = true;
scene.add(road);

function box(w, h, d, color, x, y, z, parent = scene, material = null) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    material || new THREE.MeshStandardMaterial({
      color,
      roughness: 0.75
    })
  );

  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// جدول کنار جاده
box(0.35, 0.18, 440, 0xffffff, -6.7, 0.05, -160);
box(0.35, 0.18, 440, 0xffffff, 6.7, 0.05, -160);

// خطوط جاده
const roadLines = [];

for (let i = 0; i < 42; i++) {
  roadLines.push(
    box(0.13, 0.025, 4, 0xffffff, 0, 0.025, -i * 10)
  );
}

for (const x of [-4.3, 4.3]) {
  box(0.08, 0.025, 440, 0xffd66b, x, 0.025, -160);
}

// ابرها
const clouds = [];

function makeCloud(x, y, z) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1
  });

  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(1.7 + Math.random(), 12, 10),
      material
    );

    puff.position.set(
      (i - 2) * 1.5,
      Math.random() * 0.7,
      Math.random() * 0.5
    );
    puff.scale.y = 0.7;
    group.add(puff);
  }

  group.position.set(x, y, z);
  scene.add(group);
  clouds.push(group);
}

makeCloud(-20, 25, -65);
makeCloud(25, 29, -110);
makeCloud(8, 23, -185);

// ساخت ماشین
function createCar(color = 0x0878ff, kind = "sedan", taxi = false) {
  const car = new THREE.Group();

  const paint = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.35,
    roughness: 0.32
  });

  const dark = new THREE.MeshStandardMaterial({
    color: 0x151c24,
    roughness: 0.8
  });

  const glass = new THREE.MeshStandardMaterial({
    color: 0x8bcce5,
    metalness: 0.25,
    roughness: 0.18
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xbfcbd0,
    metalness: 0.8,
    roughness: 0.25
  });

  // بدنه
  box(1.9, 0.63, 3.65, color, 0, 0.77, 0, car, paint);
  box(1.82, 0.22, 1.1, color, 0, 1.02, -1.15, car, paint);
  box(1.82, 0.2, 0.9, color, 0, 1.02, 1.35, car, paint);

  // کابین
  const cabinW = kind === "van" ? 1.62 : 1.48;
  const cabinD = kind === "van" ? 2.0 : 1.75;

  box(cabinW, 0.8, cabinD, 0, 0, 1.39, 0.15, car, glass);
  box(cabinW, 0.13, cabinD, 0, 0, 1.83, 0.15, car, paint);

  // جلوپنجره
  box(1.35, 0.1, 0.07, 0x252c32, 0, 0.75, -1.86, car, dark);
  box(0.7, 0.12, 0.08, 0xb5c3c9, 0, 0.78, -1.91, car, chrome);

  // سپرها
  box(1.95, 0.2, 0.16, 0x20252b, 0, 0.48, -1.88, car, dark);
  box(1.95, 0.2, 0.16, 0x20252b, 0, 0.48, 1.88, car, dark);

  // شیشه‌ها
  box(1.36, 0.54, 0.035, 0x9bd8ed, 0, 1.4, -0.76, car, glass);
  box(1.36, 0.54, 0.035, 0x9bd8ed, 0, 1.4, 1.05, car, glass);

  // چراغ‌ها
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff1bd,
    emissive: 0xffd879,
    emissiveIntensity: 0.55
  });

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2525,
    emissive: 0xff0000,
    emissiveIntensity: 0.45
  });

  for (const x of [-0.64, 0.64]) {
    box(0.38, 0.19, 0.08, 0, x, 0.83, -1.89, car, headMat);
    box(0.36, 0.18, 0.08, 0, x, 0.82, 1.89, car, tailMat);
  }

  // آینه‌ها
  for (const x of [-1, 1]) {
    box(0.22, 0.15, 0.35, 0x202a32, x * 1.03, 1.25, -0.52, car, dark);
  }

  // چرخ‌ها و رینگ
  const wheels = [];

  for (const x of [-1, 1]) {
    for (const z of [-1.18, 1.18]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.39, 0.39, 0.24, 20),
        dark
      );

      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.43, z);
      wheel.castShadow = true;
      car.add(wheel);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.255, 12),
        chrome
      );

      rim.rotation.z = Math.PI / 2;
      rim.position.set(x, 0.43, z);
      car.add(rim);
      wheels.push(wheel);
    }
  }

  // نوار تاکسی
  if (taxi) {
    box(1.94, 0.18, 2.3, 0x171717, 0, 0.86, 0.05, car);
    box(0.7, 0.22, 0.35, 0xffdc32, 0, 1.98, 0.2, car);
  }

  // اسپویلر ماشین اسپرت
  if (kind === "sport") {
    box(1.7, 0.1, 0.18, 0x161b22, 0, 1.12, 1.65, car);
    box(0.12, 0.42, 0.12, 0x161b22, -0.65, 1.25, 1.62, car);
    box(0.12, 0.42, 0.12, 0x161b22, 0.65, 1.25, 1.62, car);
  }

  // سقف ون
  if (kind === "van") {
    box(1.65, 0.18, 1.95, color, 0, 1.91, 0.1, car, paint);
  }

  car.userData.wheels = wheels;
  return car;
}

// ماشین بازیکن
const player = createCar(0x0878ff, "sport");
player.position.set(0, 0, 5);
scene.add(player);

// ساختمان‌ها
const buildings = [];

const buildingColors = [
  0xe9d9bf, 0xd4c4a8, 0xb9c6c8,
  0xe1e5df, 0xc9b7a0, 0xd6e0e6
];

function createBuilding(x, z) {
  const h = 8 + Math.random() * 19;
  const w = 6 + Math.random() * 7;
  const d = 7 + Math.random() * 8;
  const group = new THREE.Group();

  const color = buildingColors[
    Math.floor(Math.random() * buildingColors.length)
  ];

  box(w, h, d, color, 0, h / 2, 0, group);

  const winMat = new THREE.MeshStandardMaterial({
    color: 0x79bad7,
    metalness: 0.2,
    roughness: 0.25
  });

  for (let y = 2; y < h - 1; y += 3) {
    for (let wx = -w / 2 + 1.3; wx < w / 2 - 0.5; wx += 2.1) {
      box(0.85, 1.2, 0.06, 0, wx, y, d / 2 + 0.04, group, winMat);
    }
  }

  for (let y = 3; y < h - 1; y += 4) {
    box(w * 0.75, 0.09, 0.55, 0xd1d1cb, 0, y, d / 2 + 0.27, group);
  }

  group.position.set(x, 0, z);
  scene.add(group);
  buildings.push(group);
}

for (let i = 0; i < 24; i++) {
  createBuilding(-16 - Math.random() * 9, -i * 19 - 10);
  createBuilding(16 + Math.random() * 9, -i * 19 - 10);
}

// درخت‌ها
const trees = [];

function createTree(x, z) {
  const group = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x79502c });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x287d3d,
    roughness: 1
  });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.3, 2.2, 8),
    trunkMat
  );

  trunk.position.y = 1.1;
  group.add(trunk);

  const leaves = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 12, 10),
    leafMat
  );

  leaves.position.y = 2.9;
  leaves.scale.set(1, 1.25, 1);
  leaves.castShadow = true;
  group.add(leaves);

  group.position.set(x, 0, z);
  scene.add(group);
  trees.push(group);
}

for (let i = 0; i < 38; i++) {
  createTree(-9 - Math.random() * 2, -i * 12);
  createTree(9 + Math.random() * 2, -i * 12);
}

// سکه‌ها
const coinsObjects = [];

const coinMat = new THREE.MeshStandardMaterial({
  color: 0xffd32a,
  metalness: 0.8,
  roughness: 0.2,
  emissive: 0x7a4c00
});

function spawnCoin() {
  const coin = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.13, 10, 22),
    coinMat
  );

  const lanes = [-4, 0, 4];
  coin.position.set(
    lanes[Math.floor(Math.random() * 3)],
    1.35,
    -95 - Math.random() * 45
  );

  coin.castShadow = true;
  scene.add(coin);
  coinsObjects.push(coin);
}

// خودروهای ترافیک
const traffic = [];

const trafficColors = [
  0xffffff, 0xe52d2d, 0x171717, 0x188c55,
  0xf0c52d, 0x8c4ac9, 0x9da5ad, 0x2674aa
];

function spawnTraffic() {
  const lanes = [-4, 0, 4];
  const lane = lanes[Math.floor(Math.random() * lanes.length)];
  const taxi = Math.random() < 0.25;
  const roll = Math.random();

  const kind = roll < 0.12 ? "van" : roll < 0.28 ? "sport" : "sedan";

  const color = taxi
    ? 0xf3d02c
    : trafficColors[Math.floor(Math.random() * trafficColors.length)];

  const car = createCar(color, kind, taxi);
  car.position.set(lane, 0, -110 - Math.random() * 45);
  car.userData.speed = 0.75 + Math.random() * 0.5;

  scene.add(car);
  traffic.push(car);
}

// افکت برخورد و جمع‌آوری سکه
const particles = [];

function burst(x, z, color = 0xffbd36) {
  for (let i = 0; i < 12; i++) {
    const particle = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 6, 6),
      new THREE.MeshBasicMaterial({ color })
    );

    particle.position.set(x, 1, z);
    particle.userData.v = new THREE.Vector3(
      (Math.random() - 0.5) * 0.16,
      Math.random() * 0.15,
      (Math.random() - 0.5) * 0.16
    );

    particle.userData.life = 1;
    scene.add(particle);
    particles.push(particle);
  }
}

// وضعیت بازی
let running = false;
let paused = false;
let gameEnded = false;

let score = 0;
let coinCount = 0;
let speed = 22;
let best = Number(localStorage.getItem("nitroBest") || 0);

let playerX = 0;
let targetX = 0;
let moveLeft = false;
let moveRight = false;

let trafficTimer = 0;
let coinTimer = 0;
let lastTime = 0;
let elapsed = 0;
let scoreFraction = 0;

// صدا
let audioCtx = null;
let soundOn = false;
let engineOsc = null;
let engineGain = null;

function enableSound() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    soundOn = true;
    $("soundBtn").textContent = "صدا فعال است 🔊";
  } catch (e) {
    soundOn = false;
  }
}

function beep(freq = 500, duration = 0.12, type = "sine", volume = 0.06) {
  if (!soundOn || !audioCtx) return;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = type;
  osc.frequency.value = freq;

  gain.gain.setValueAtTime(volume, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioCtx.currentTime + duration
  );

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function startEngine() {
  if (!soundOn || !audioCtx || engineOsc) return;

  engineOsc = audioCtx.createOscillator();
  engineGain = audioCtx.createGain();

  engineOsc.type = "sawtooth";
  engineOsc.frequency.value = 65;
  engineGain.gain.value = 0.018;

  engineOsc.connect(engineGain);
  engineGain.connect(audioCtx.destination);
  engineOsc.start();
}

function stopEngine() {
  if (engineOsc) {
    try {
      engineOsc.stop();
    } catch (e) {}

    engineOsc = null;
    engineGain = null;
  }
}

// شروع مجدد
function clearObjects(arr) {
  for (const obj of arr) {
    scene.remove(obj);
  }
  arr.length = 0;
}

function resetGame() {
  clearObjects(traffic);
  clearObjects(coinsObjects);
  clearObjects(particles);

  score = 0;
  coinCount = 0;
  speed = 22;
  scoreFraction = 0;

  playerX = 0;
  targetX = 0;
  player.position.set(0, 0, 5);

  trafficTimer = 0.8;
  coinTimer = 1.4;
  elapsed = 0;

  gameEnded = false;
  paused = false;
  moveLeft = false;
  moveRight = false;

  $("score").textContent = "۰";
  $("coins").textContent = "۰";
  $("speed").textContent = "۲۲";
  $("pauseBtn").textContent = "Ⅱ";
}

function startGame() {
  resetGame();

  running = true;

  $("menu").classList.add("hidden");
  $("gameOver").classList.add("hidden");
  $("hud").classList.remove("hidden");
  $("controls").classList.remove("hidden");
  $("pauseBtn").classList.remove("hidden");

  startEngine();
  lastTime = performance.now();
}

function endGame() {
  if (gameEnded) return;

  gameEnded = true;
  running = false;
  paused = false;

  moveLeft = false;
  moveRight = false;

  stopEngine();
  beep(130, 0.4, "sawtooth", 0.1);

  best = Math.max(best, score);
  localStorage.setItem("nitroBest", String(best));

  $("finalScore").textContent = fa(score);
  $("bestScore").textContent = fa(best);

  $("gameOver").classList.remove("hidden");
  $("controls").classList.add("hidden");
  $("pauseBtn").classList.add("hidden");
  $("hud").classList.add("hidden");
}

function pauseGame() {
  if (!running) return;

  paused = !paused;
  $("pauseBtn").textContent = paused ? "▶" : "Ⅱ";

  if (paused) {
    stopEngine();
    moveLeft = false;
    moveRight = false;
  } else {
    startEngine();
  }
}

// کنترل لمسی
function bindHold(button, which) {
  const down = e => {
    e.preventDefault();

    if (which === "left") moveLeft = true;
    else moveRight = true;

    if (button.setPointerCapture) {
      button.setPointerCapture(e.pointerId);
    }
  };

  const up = e => {
    e.preventDefault();

    if (which === "left") moveLeft = false;
    else moveRight = false;
  };

  button.addEventListener("pointerdown", down);
  button.addEventListener("pointerup", up);
  button.addEventListener("pointerleave", up);
  button.addEventListener("pointercancel", up);
  button.addEventListener("lostpointercapture", up);
}

// دکمه سمت راست صفحه، حرکت ماشین به چپ
bindHold($("leftBtn"), "left");

// دکمه سمت چپ صفحه، حرکت ماشین به راست
bindHold($("rightBtn"), "right");

// صفحه‌کلید
window.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
    moveLeft = true;
  }

  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
    moveRight = true;
  }

  if (e.key === "Escape" || e.key === " ") {
    pauseGame();
  }
});

window.addEventListener("keyup", e => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
    moveLeft = false;
  }

  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
    moveRight = false;
  }
});

// دکمه‌های منو
$("startBtn").addEventListener("click", startGame);
$("restartBtn").addEventListener("click", startGame);

$("homeBtn").addEventListener("click", () => {
  stopEngine();
  running = false;
  paused = false;

  $("gameOver").classList.add("hidden");
  $("menu").classList.remove("hidden");
});

$("pauseBtn").addEventListener("click", pauseGame);

$("soundBtn").addEventListener("click", () => {
  enableSound();
  beep(600, 0.1);
});

// تشخیص برخورد
function collision(a, b) {
  return (
    Math.abs(a.position.x - b.position.x) < 1.55 &&
    Math.abs(a.position.z - b.position.z) < 2.35
  );
}

// به‌روزرسانی بازی
function update(dt) {
  if (!running || paused) return;

  elapsed += dt;

  // افزایش تدریجی سرعت
  speed = Math.min(22 + elapsed * 1.05, 115);
  const worldSpeed = speed * 0.48;

  // کنترل حرکت
  if (moveLeft) {
    targetX = Math.max(-4, targetX - 8 * dt);
  }

  if (moveRight) {
    targetX = Math.min(4, targetX + 8 * dt);
  }

  playerX += (targetX - playerX) * Math.min(1, dt * 11);

  player.position.x = playerX;
  player.rotation.z = -(targetX - playerX) * 0.045;
  player.rotation.y = -(targetX - playerX) * 0.035;

  // چرخ‌های ماشین
  for (const wheel of player.userData.wheels) {
    wheel.rotation.x -= worldSpeed * dt * 0.16;
  }

  // خطوط جاده
  for (const line of roadLines) {
    line.position.z += worldSpeed * dt;

    if (line.position.z > 12) {
      line.position.z -= 420;
    }
  }

  // ساختمان‌ها
  for (const building of buildings) {
    building.position.z += worldSpeed * dt;

    if (building.position.z > 30) {
      building.position.z -= 456;
    }
  }

  // درخت‌ها
  for (const tree of trees) {
    tree.position.z += worldSpeed * dt;

    if (tree.position.z > 25) {
      tree.position.z -= 456;
    }
  }

  // ابرها
  for (const cloud of clouds) {
    cloud.position.x += dt * 0.15;
  }

  // تولید ترافیک
  trafficTimer -= dt;

  if (trafficTimer <= 0) {
    spawnTraffic();
    trafficTimer = Math.max(0.55, 1.55 - (speed - 22) * 0.009)
      + Math.random() * 0.55;
  }

  // حرکت خودروهای ترافیک
  for (let i = traffic.length - 1; i >= 0; i--) {
    const car = traffic[i];

    car.position.z += worldSpeed * dt * car.userData.speed;

    for (const wheel of car.userData.wheels) {
      wheel.rotation.x -= worldSpeed * dt * 0.13;
    }

    if (collision(player, car)) {
      burst(player.position.x, player.position.z, 0xffa52f);
      endGame();
      return;
    }

    if (car.position.z > 18) {
      scene.remove(car);
      traffic.splice(i, 1);
      score += 10;
    }
  }

  // تولید سکه
  coinTimer -= dt;

  if (coinTimer <= 0) {
    spawnCoin();
    coinTimer = 1.25 + Math.random() * 1.1;
  }

  // حرکت و جمع‌آوری سکه‌ها
  for (let i = coinsObjects.length - 1; i >= 0; i--) {
    const coin = coinsObjects[i];

    coin.position.z += worldSpeed * dt;
    coin.rotation.y += dt * 3;
    coin.rotation.x += dt * 0.6;

    if (
      Math.abs(coin.position.x - player.position.x) < 1.25 &&
      Math.abs(coin.position.z - player.position.z) < 1.8
    ) {
      scene.remove(coin);
      coinsObjects.splice(i, 1);

      coinCount++;
      score += 25;

      beep(850, 0.13, "sine", 0.08);
      burst(coin.position.x, coin.position.z, 0xffd32a);
      continue;
    }

    if (coin.position.z > 16) {
      scene.remove(coin);
      coinsObjects.splice(i, 1);
    }
  }

  // ذرات افکت
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];

    particle.position.addScaledVector(particle.userData.v, dt * 60);
    particle.userData.life -= dt * 1.7;

    particle.scale.setScalar(
      Math.max(0.01, particle.userData.life)
    );

    if (particle.userData.life <= 0) {
      scene.remove(particle);
      particles.splice(i, 1);
    }
  }

  // امتیاز پیوسته
  scoreFraction += dt * speed * 0.6;
  const addedScore = Math.floor(scoreFraction);
  score += addedScore;
  scoreFraction -= addedScore;

  $("score").textContent = fa(score);
  $("coins").textContent = fa(coinCount);
  $("speed").textContent = fa(speed);

  // صدای موتور
  if (engineOsc && soundOn) {
    engineOsc.frequency.setTargetAtTime(
      55 + speed * 1.2,
      audioCtx.currentTime,
      0.12
    );
  }

  // دوربین نرم
  camera.position.x +=
    (player.position.x * 0.22 - camera.position.x) * dt * 2;

  camera.lookAt(player.position.x * 0.2, 1, -5);
}

// حلقه بازی
function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min((now - lastTime) / 1000, 0.04);
  lastTime = now;

  update(dt);
  renderer.render(scene, camera);
}

lastTime = performance.now();
requestAnimationFrame(animate);

// تغییر اندازه صفحه
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
});

// جلوگیری از منوی لمس طولانی
document.addEventListener("contextmenu", e => e.preventDefault());
