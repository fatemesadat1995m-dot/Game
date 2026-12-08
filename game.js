import * as THREE from "three";

const $ = id => document.getElementById(id);
const fa = n => Math.floor(n).toLocaleString("fa-IR");

const stage = $("stage");
const loading = $("loading");

let scene, camera, renderer, player;
let roadLines = [];
let scenery = [];
let traffic = [];
let coinsObjects = [];
let particles = [];

let running = false;
let paused = false;
let gameOver = false;

let score = 0;
let scoreFloat = 0;
let coinCount = 0;
let speed = 0;
let targetLane = 1;
let playerX = 0;
let steer = 0;
let lastTime = 0;
let spawnTimer = 0;
let coinTimer = 0;
let best = Number(localStorage.getItem("nitroBest") || 0);

$("menuBest").textContent = fa(best);

const lanes = [-3.15, 0, 3.15];
const clock = new THREE.Clock();

function material(color, roughness = .75, metalness = 0) {
  return new THREE.MeshStandardMaterial({
    color, roughness, metalness
  });
}

function box(parent, w, h, d, x, y, z, mat, radius = false) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeCar(color, type = "sedan", taxi = false) {
  const group = new THREE.Group();
  const bodyMat = material(color, .32, .35);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x17384b,
    metalness: .25,
    roughness: .16
  });
  const blackMat = material(0x101923, .6);
  const tireMat = material(0x080c10, .95);
  const rimMat = material(0xc8d7df, .25, .8);
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffd77b,
    emissiveIntensity: 1.2
  });
  const redLight = new THREE.MeshStandardMaterial({
    color: 0xff1717,
    emissive: 0xff1010,
    emissiveIntensity: 1
  });

  let width = type === "van" ? 1.9 : 1.72;
  let length = type === "sport" ? 3.7 : type === "van" ? 4.1 : 3.8;
  let height = type === "van" ? 1.5 : .72;

  // بدنه اصلی
  box(group, width, height, length, 0, .66, 0, bodyMat);

  // کاپوت و صندوق
  box(group, width * .94, .18, .9, 0, 1.02, -1.35, bodyMat);
  box(group, width * .94, .16, .75, 0, .98, 1.45, bodyMat);

  // سقف و کابین
  const cabin = box(
    group,
    width * .78,
    type === "van" ? .95 : .7,
    type === "van" ? 1.85 : 1.9,
    0,
    type === "van" ? 1.75 : 1.48,
    -.05,
    bodyMat
  );

  // شیشه جلو و عقب
  box(group, width * .72, .46, .035, 0, 1.55, -.99, glassMat);
  box(group, width * .72, .42, .035, 0, 1.52, .91, glassMat);

  // شیشه های کناری
  box(group, .025, .42, 1.5, -width * .395, 1.52, -.05, glassMat);
  box(group, .025, .42, 1.5, width * .395, 1.52, -.05, glassMat);

  // سپرها
  box(group, width * 1.02, .22, .18, 0, .48, -length / 2 - .04, blackMat);
  box(group, width * 1.02, .22, .18, 0, .48, length / 2 + .04, blackMat);

  // چراغ ها
  for (const x of [-.58, .58]) {
    box(group, .32, .16, .07, x, .82, -length / 2 - .08, lightMat);
    box(group, .29, .14, .07, x, .82, length / 2 + .08, redLight);
  }

  // آینه ها
  for (const x of [-1, 1]) {
    box(group, .18, .12, .23, x * width * .52, 1.18, -.65, blackMat);
  }

  // چرخ ها و رینگ
  const wheelGeo = new THREE.CylinderGeometry(.39, .39, .24, 16);
  const rimGeo = new THREE.CylinderGeometry(.21, .21, .25, 12);

  for (const x of [-width / 2 - .04, width / 2 + .04]) {
    for (const z of [-1.22, 1.22]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, .42, z);
      wheel.castShadow = true;
      group.add(wheel);

      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(x * 1.02, .42, z);
      group.add(rim);
    }
  }

  if (taxi) {
    box(group, .95, .18, .3, 0, 1.95, -.05, material(0xf4d33e));
    box(group, .14, .05, .25, 0, 2.07, -.05, material(0xffffff));
  }

  if (type === "sport") {
    box(group, 1.5, .08, .45, 0, 1.05, 1.85, blackMat);
    box(group, .08, .22, .08, -.58, 1.13, 1.72, blackMat);
    box(group, .08, .22, .08, .58, 1.13, 1.72, blackMat);
  }

  group.userData.width = width;
  group.userData.length = length;
  return group;
}

function makeTree() {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(.15, .22, 1.4, 7),
    material(0x79502c)
  );
  trunk.position.y = .7;
  group.add(trunk);

  const leaves = new THREE.Mesh(
    new THREE.SphereGeometry(.85, 9, 8),
    material(0x24834b)
  );
  leaves.position.y = 1.85;
  leaves.scale.set(1, 1.3, .9);
  group.add(leaves);
  return group;
}

function makeBuilding() {
  const group = new THREE.Group();
  const colors = [0xe5d6be, 0xb9cbd0, 0xd7d0c3, 0x9eb7c0, 0xe9e0d1];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const width = 3 + Math.random() * 3;
  const height = 5 + Math.random() * 12;
  const depth = 3 + Math.random() * 3;

  const body = box(
    group, width, height, depth,
    0, height / 2, 0,
    material(color)
  );

  const windowMat = material(0x39758c, .3, .15);
  for (let y = 1.3; y < height - .7; y += 1.4) {
    for (let x = -width / 2 + .55; x < width / 2 - .3; x += .95) {
      box(group, .48, .65, .04, x, y, -depth / 2 - .025, windowMat);
    }
  }

  box(group, width + .25, .18, depth + .25, 0, height + .08, 0, material(0x7e8f96));
  group.userData.height = height;
  return group;
}

function addRoad() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 300),
    material(0x82b46c)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -.12, -90);
  ground.receiveShadow = true;
  scene.add(ground);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 300),
    material(0x303a42, .95)
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -.04, -90);
  road.receiveShadow = true;
  scene.add(road);

  // شانه های جاده
  for (const x of [-6.25, 6.25]) {
    const shoulder = new THREE.Mesh(
      new THREE.BoxGeometry(.55, .13, 300),
      material(0xb7b8ad)
    );
    shoulder.position.set(x, .02, -90);
    scene.add(shoulder);
  }

  // خطوط کناری
  for (const x of [-5.55, 5.55]) {
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(.12, .025, 300),
      material(0xf6f1d8)
    );
    line.position.set(x, .035, -90);
    scene.add(line);
  }

  // خط کشی متحرک
  for (const x of [-1.58, 1.58]) {
    for (let i = 0; i < 24; i++) {
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(.09, .035, 3),
        material(0xf3f1e7)
      );
      dash.position.set(x, .04, -i * 8);
      scene.add(dash);
      roadLines.push(dash);
    }
  }
}

function addCity() {
  for (let i = 0; i < 28; i++) {
    for (const side of [-1, 1]) {
      const obj = Math.random() > .38 ? makeBuilding() : makeTree();
      obj.position.set(side * (9 + Math.random() * 5), 0, -i * 13 - 15);
      scene.add(obj);
      scenery.push(obj);
    }
  }

  // چراغ های خیابان
  for (let i = 0; i < 18; i++) {
    for (const side of [-1, 1]) {
      const pole = new THREE.Group();
      const metal = material(0x35434b, .5, .5);
      const vertical = new THREE.Mesh(
        new THREE.CylinderGeometry(.07, .1, 5, 8), metal
      );
      vertical.position.y = 2.5;
      pole.add(vertical);

      const arm = box(pole, .12, .12, 1.3, -side * .55, 4.9, 0, metal);
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(.5, .12, .35),
        material(0xfff0b5, .3)
      );
      lamp.position.set(-side * 1.15, 4.85, 0);
      pole.add(lamp);

      pole.position.set(side * 7.1, 0, -i * 20 - 20);
      scene.add(pole);
      scenery.push(pole);
    }
  }
}

function addSun() {
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(5, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xffedb0 })
  );
  sun.position.set(-22, 24, -80);
  scene.add(sun);

  const glow = new THREE.PointLight(0xffe6b5, 70, 180);
  glow.position.set(-22, 25, -65);
  scene.add(glow);
}

function addTrafficCar() {
  const colors = [
    0xf2f2ed, 0x1689c8, 0xc52c26,
    0x202d3b, 0xd5d4cb, 0xe5b92d,
    0x28875b
  ];
  const types = ["sedan", "sedan", "sport", "van"];
  const type = types[Math.floor(Math.random() * types.length)];
  const taxi = Math.random() < .25;
  const color = taxi ? 0xf0f0e9 : colors[Math.floor(Math.random() * colors.length)];
  const car = makeCar(color, type, taxi);

  const lane = Math.floor(Math.random() * 3);
  car.position.set(lanes[lane], 0, -85 - Math.random() * 40);
  car.rotation.y = Math.PI;
  scene.add(car);
  traffic.push({ mesh: car, lane, passed: false });
}

function addCoin() {
  const geo = new THREE.TorusGeometry(.42, .12, 8, 18);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffd64b,
    metalness: .85,
    roughness: .2,
    emissive: 0x7d4b00,
    emissiveIntensity: .35
  });
  const coin = new THREE.Mesh(geo, mat);
  const lane = Math.floor(Math.random() * 3);
  coin.position.set(lanes[lane], 1.3, -85);
  coin.userData.lane = lane;
  scene.add(coin);
  coinsObjects.push(coin);
}

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8bcdf0);
  scene.fog = new THREE.Fog(0x9ed7f2, 55, 180);

  camera = new THREE.PerspectiveCamera(
    61, window.innerWidth / window.innerHeight, .1, 250
  );
  camera.position.set(0, 6.4, 12.5);
  camera.lookAt(0, 1.2, -12);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  stage.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xe4f6ff, 0x687b50, 2.1);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xffedcf, 3.2);
  sunLight.position.set(-20, 35, 15);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -18;
  sunLight.shadow.camera.right = 18;
  sunLight.shadow.camera.top = 22;
  sunLight.shadow.camera.bottom = -22;
  scene.add(sunLight);

  addSun();
  addRoad();
  addCity();

  player = makeCar(0x0b9dd3, "sport");
  player.position.set(0, 0, 5);
  scene.add(player);

  for (let i = 0; i < 5; i++) addTrafficCar();

  window.addEventListener("resize", resize);
  animate(0);

  loading.classList.add("done");
  setTimeout(() => loading.remove(), 500);
}

function resize() {
  if (!camera || !renderer) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
}

function resetGame() {
  score = 0;
  scoreFloat = 0;
  coinCount = 0;
  speed = 0;
  targetLane = 1;
  playerX = 0;
  steer = 0;
  spawnTimer = 0;
  coinTimer = 0;

  traffic.forEach(item => {
    item.mesh.position.z = -90 - Math.random() * 70;
    item.lane = Math.floor(Math.random() * 3);
    item.mesh.position.x = lanes[item.lane];
    item.passed = false;
  });

  coinsObjects.forEach(c => scene.remove(c));
  coinsObjects = [];

  particles.forEach(p => scene.remove(p.mesh));
  particles = [];

  player.position.set(0, 0, 5);
  player.rotation.set(0, 0, 0);
  updateHud();
}

function startGame() {
  resetGame();
  running = true;
  paused = false;
  gameOver = false;

  $("homeScreen").classList.add("hidden");
  $("pauseScreen").classList.add("hidden");
  $("overScreen").classList.add("hidden");
  $("gameHud").classList.remove("hidden");
  $("controls").classList.remove("hidden");
  $("topbar")?.classList.add("hidden");

  lastTime = performance.now();
}

function goHome() {
  running = false;
  paused = false;
  gameOver = false;

  $("homeScreen").classList.remove("hidden");
  $("pauseScreen").classList.add("hidden");
  $("overScreen").classList.add("hidden");
  $("gameHud").classList.add("hidden");
  $("controls").classList.add("hidden");
  $("menuBest").textContent = fa(best);
}

function pauseGame() {
  if (!running || gameOver) return;
  paused = true;
  $("pauseScreen").classList.remove("hidden");
}

function resumeGame() {
  paused = false;
  $("pauseScreen").classList.add("hidden");
  lastTime = performance.now();
}

function finishGame() {
  if (gameOver) return;
  gameOver = true;
  running = false;

  best = Math.max(best, score);
  localStorage.setItem("nitroBest", best);

  $("finalScore").textContent = fa(score);
  $("menuBest").textContent = fa(best);
  $("overScreen").classList.remove("hidden");
  $("controls").classList.add("hidden");
}

function updateHud() {
  $("score").textContent = fa(score);
  $("coins").textContent = fa(coinCount);
  $("speed").textContent = fa(Math.round(speed * 24));
  $("speedBar").style.width = Math.min(100, speed / 1.45 * 100) + "%";
}

function moveLane(direction) {
  if (!running || paused || gameOver) return;
  targetLane = THREE.MathUtils.clamp(targetLane + direction, 0, 2);
}

function bindHold(button, direction) {
  let active = false;

  button.addEventListener("pointerdown", e => {
    e.preventDefault();
    active = true;
    button.classList.add("pressed");
    moveLane(direction);
    try { button.setPointerCapture(e.pointerId); } catch {}
  });

  const release = () => {
    active = false;
    button.classList.remove("pressed");
  };

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
  button.addEventListener("contextmenu", e => e.preventDefault());
}

bindHold($("rightBtn"), +1);
bindHold($("leftBtn"), -1);

window.addEventListener("keydown", e => {
  if (e.repeat) return;
  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") moveLane(+1);
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") moveLane(-1);
  if (e.key === "Escape") {
    if (paused) resumeGame();
    else pauseGame();
  }
});

$("startBtn").addEventListener("click", startGame);
$("retryBtn").addEventListener("click", startGame);
$("pauseBtn").addEventListener("click", pauseGame);
$("resumeBtn").addEventListener("click", resumeGame);
$("pauseHomeBtn").addEventListener("click", goHome);
$("overHomeBtn").addEventListener("click", goHome);

function updateRoad(dt, movement) {
  for (const line of roadLines) {
    line.position.z += movement * dt;
    if (line.position.z > 12) line.position.z -= 192;
  }

  for (const obj of scenery) {
    obj.position.z += movement * dt;
    if (obj.position.z > 22) {
      obj.position.z -= 390;
      if (obj.userData.height) {
        obj.position.y = 0;
      }
    }
  }
}

function updateTraffic(dt, movement) {
  spawnTimer += dt;

  const spawnDelay = Math.max(.65, 1.5 - speed * .35);
  if (spawnTimer > spawnDelay && traffic.length < 9) {
    addTrafficCar();
    spawnTimer = 0;
  }

  for (const item of traffic) {
    const car = item.mesh;
    car.position.z += movement * dt * (0.84 + Math.random() * .02);

    if (car.position.z > 15) {
      car.position.z = -100 - Math.random() * 50;
      item.lane = Math.floor(Math.random() * 3);
      car.position.x = lanes[item.lane];
      item.passed = false;
    }

    if (
      Math.abs(car.position.z - player.position.z) < 2.7 &&
      Math.abs(car.position.x - player.position.x) < 1.45
    ) {
      finishGame();
      return;
    }

    if (!item.passed && car.position.z > player.position.z + 2.5) {
      item.passed = true;
      score += 15;
    }
  }
}

function updateCoins(dt, movement) {
  coinTimer += dt;

  if (coinTimer > 1.25 && coinsObjects.length < 5) {
    addCoin();
    coinTimer = 0;
  }

  for (let i = coinsObjects.length - 1; i >= 0; i--) {
    const coin = coinsObjects[i];
    coin.position.z += movement * dt;
    coin.rotation.y += dt * 3;
    coin.rotation.x += dt * 1.2;

    if (
      Math.abs(coin.position.z - player.position.z) < 2.1 &&
      Math.abs(coin.position.x - player.position.x) < 1.25
    ) {
      coinCount++;
      score += 50;
      scene.remove(coin);
      coinsObjects.splice(i, 1);
      continue;
    }

    if (coin.position.z > 15) {
      scene.remove(coin);
      coinsObjects.splice(i, 1);
    }
  }
}

function updatePlayer(dt) {
  const desiredX = lanes[targetLane];
  playerX = THREE.MathUtils.damp(playerX, desiredX, 7, dt);
  player.position.x = playerX;

  const turn = desiredX - playerX;
  player.rotation.z = THREE.MathUtils.damp(
    player.rotation.z, -turn * .09, 8, dt
  );

  player.position.y = Math.sin(performance.now() * .006) * .025;
}

function animate(time) {
  requestAnimationFrame(animate);

  const dt = Math.min((time - lastTime) / 1000 || 0, .04);
  lastTime = time;

  if (running && !paused && !gameOver) {
    speed = Math.min(1.45, speed + dt * .035);
    const movement = 19 + speed * 28;

    updateRoad(dt, movement);
    updatePlayer(dt);
    updateTraffic(dt, movement);
    updateCoins(dt, movement);

    scoreFloat += dt * movement * .55;
    score += Math.floor(scoreFloat);
    scoreFloat -= Math.floor(scoreFloat);

    camera.position.x = THREE.MathUtils.damp(
      camera.position.x, player.position.x * .2, 2.5, dt
    );
    camera.lookAt(player.position.x * .12, 1.1, -12);

    updateHud();
  } else if (!running && !paused) {
    // حرکت نمایشی آرام ماشین در منوی اصلی
    if (player) {
      player.rotation.y = Math.sin(time * .00035) * .025;
    }
  }

  if (renderer && scene && camera) {
    renderer.render(scene, camera);
  }
}

try {
  init();
} catch (error) {
  console.error(error);
  loading.innerHTML = `
    <div style="max-width:280px;text-align:center;line-height:2">
      <b>بارگذاری بازی ناموفق بود</b><br>
      اتصال اینترنت و پشتیبانی مرورگر از WebGL را بررسی کن.
      <br><small>${String(error.message || error)}</small>
    </div>
  `;
}
