import * as THREE from "three";

const ARENA_HALF = 18;
const PLAYER_SPEED = 12;
const TURN_SPEED = 2.4;
const BULLET_SPEED = 42;
const FIRE_COOLDOWN = 0.28;
const MAX_HEALTH = 100;
const BULLET_DAMAGE = 12;
const PLAYER_RADIUS = 0.55;
const EYE_HEIGHT = 1.6;

const DIFFICULTY = {
  easy: {
    label: "Easy",
    speedMult: 0.55,
    turnSpeed: 1.4,
    aimJitter: 0.38,
    facingThreshold: 0.55,
    fireDelay: 0.55,
    damageMult: 0.7,
    enemyHealth: 80,
  },
  normal: {
    label: "Normal",
    speedMult: 0.78,
    turnSpeed: 2.2,
    aimJitter: 0.12,
    facingThreshold: 0.35,
    fireDelay: 0.22,
    damageMult: 1,
    enemyHealth: 100,
  },
  hard: {
    label: "Hard",
    speedMult: 0.98,
    turnSpeed: 3.1,
    aimJitter: 0.04,
    facingThreshold: 0.22,
    fireDelay: 0.02,
    damageMult: 1.35,
    enemyHealth: 120,
  },
};

const keys = {
  ArrowUp: false,
  ArrowDown: false,
  ArrowLeft: false,
  ArrowRight: false,
  " ": false,
};

const canvas = document.getElementById("game-canvas");
const intro = document.getElementById("intro");
const hud = document.getElementById("hud");
const result = document.getElementById("result");
const resultTitle = document.getElementById("result-title");
const resultMessage = document.getElementById("result-message");
const playerHealthEl = document.getElementById("player-health");
const enemyHealthEl = document.getElementById("enemy-health");
const playerHpText = document.getElementById("player-hp-text");
const enemyHpText = document.getElementById("enemy-hp-text");
const hudTimer = document.getElementById("hud-timer");
const hudDifficulty = document.getElementById("hud-difficulty");
const hudHits = document.getElementById("hud-hits");
const hudRange = document.getElementById("hud-range");
const weaponStatus = document.getElementById("weapon-status");
const weaponCooldownEl = document.getElementById("weapon-cooldown");
const hitMarker = document.getElementById("hit-marker");
const damageVignette = document.getElementById("damage-vignette");
const statDiff = document.getElementById("stat-diff");
const statTime = document.getElementById("stat-time");
const statHits = document.getElementById("stat-hits");
const btnStart = document.getElementById("btn-start");
const btnRestart = document.getElementById("btn-restart");
const btnMenu = document.getElementById("btn-menu");

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0c0e);
scene.fog = new THREE.Fog(0x0a0c0e, 22, 48);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 80);

const clock = new THREE.Clock();

/** @type {{ mesh: THREE.Group, yaw: number, health: number, cooldown: number, radius: number } | null} */
let player = null;
/** @type {{ mesh: THREE.Group, yaw: number, health: number, cooldown: number, radius: number, stateTimer: number, strafeDir: number, moving: boolean, maxHealth: number } | null} */
let enemy = null;
/** @type {Array<{ mesh: THREE.Mesh, velocity: THREE.Vector3, fromPlayer: boolean, life: number }>} */
let bullets = [];
let running = false;
let gameOver = false;
let difficultyKey = "normal";
let matchTime = 0;
let hitsLanded = 0;
let damageFlashTimer = 0;
let hitFlashToken = 0;

function getDifficulty() {
  return DIFFICULTY[difficultyKey] || DIFFICULTY.normal;
}

function readDifficultyFrom(name) {
  const selected = document.querySelector(`input[name="${name}"]:checked`);
  return selected?.value in DIFFICULTY ? selected.value : "normal";
}

function syncDifficultyRadios(value) {
  for (const input of document.querySelectorAll('input[name="difficulty"]')) {
    input.checked = input.value === value;
  }
  for (const input of document.querySelectorAll('input[name="result-difficulty"]')) {
    input.checked = input.value === value;
  }
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

function createArena() {
  const floorGeo = new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2, 24, 24);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1c222b,
    roughness: 0.92,
    metalness: 0.08,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Hazard strip
  const stripGeo = new THREE.RingGeometry(10, 10.35, 64);
  const stripMat = new THREE.MeshStandardMaterial({
    color: 0xe8a020,
    emissive: 0xe8a020,
    emissiveIntensity: 0.35,
    roughness: 0.6,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const strip = new THREE.Mesh(stripGeo, stripMat);
  strip.rotation.x = -Math.PI / 2;
  strip.position.y = 0.02;
  scene.add(strip);

  // Grid lines
  const grid = new THREE.GridHelper(ARENA_HALF * 2, 18, 0x2a3340, 0x1a222c);
  grid.position.y = 0.01;
  scene.add(grid);

  const wallHeight = 6;
  const wallThickness = 1.2;
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x2a313c,
    roughness: 0.85,
    metalness: 0.15,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x3a4454,
    roughness: 0.7,
    metalness: 0.25,
    emissive: 0x1a222c,
    emissiveIntensity: 0.4,
  });

  const walls = [
    { x: 0, z: -ARENA_HALF, w: ARENA_HALF * 2 + wallThickness, d: wallThickness },
    { x: 0, z: ARENA_HALF, w: ARENA_HALF * 2 + wallThickness, d: wallThickness },
    { x: -ARENA_HALF, z: 0, w: wallThickness, d: ARENA_HALF * 2 },
    { x: ARENA_HALF, z: 0, w: wallThickness, d: ARENA_HALF * 2 },
  ];

  for (const w of walls) {
    const geo = new THREE.BoxGeometry(w.w, wallHeight, w.d);
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.set(w.x, wallHeight / 2, w.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    // Upper trim glow
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(w.w * 0.98, 0.12, w.d * 0.98),
      new THREE.MeshStandardMaterial({
        color: 0xe8a020,
        emissive: 0xe8a020,
        emissiveIntensity: 0.55,
        roughness: 0.4,
      }),
    );
    trim.position.set(w.x, wallHeight - 0.4, w.z);
    scene.add(trim);
  }

  // Cover pillars
  const pillarPositions = [
    [-7, -7],
    [7, -7],
    [-7, 7],
    [7, 7],
    [0, -4],
    [0, 4],
    [-4, 0],
    [4, 0],
  ];
  for (const [px, pz] of pillarPositions) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 1.6), accentMat);
    pillar.position.set(px, 1.6, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    scene.add(pillar);
  }

  // Ceiling light bars
  const hemi = new THREE.HemisphereLight(0xb8c4d4, 0x1a1510, 0.55);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0x404850, 0.35);
  scene.add(ambient);

  const key = new THREE.DirectionalLight(0xffe0b8, 1.15);
  key.position.set(8, 18, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 50;
  key.shadow.camera.left = -22;
  key.shadow.camera.right = 22;
  key.shadow.camera.top = 22;
  key.shadow.camera.bottom = -22;
  scene.add(key);

  const fill = new THREE.PointLight(0x2ec4b6, 28, 40, 2);
  fill.position.set(-10, 5, 8);
  scene.add(fill);

  const warm = new THREE.PointLight(0xe8a020, 22, 36, 2);
  warm.position.set(10, 4, -8);
  scene.add(warm);
}

/** First-person hands + rifle, parented to the camera. */
function createViewModel() {
  const root = new THREE.Group();
  root.name = "viewModel";

  // High-contrast palette so the weapon reads clearly on dark arena bg
  const skin = mat(0xe2b896, { roughness: 0.7, metalness: 0.02 });
  const glove = mat(0x6a7382, {
    roughness: 0.5,
    metalness: 0.2,
    emissive: 0x2a3340,
    emissiveIntensity: 0.25,
  });
  const metal = mat(0xb8c0cc, {
    roughness: 0.28,
    metalness: 0.75,
    emissive: 0x4a5564,
    emissiveIntensity: 0.35,
  });
  const metalLight = mat(0xd7dde6, {
    roughness: 0.25,
    metalness: 0.8,
    emissive: 0x6a7380,
    emissiveIntensity: 0.3,
  });
  const accent = mat(0xffb020, {
    roughness: 0.25,
    metalness: 0.55,
    emissive: 0xff9a1a,
    emissiveIntensity: 1.1,
  });
  const polymer = mat(0x8a929e, {
    roughness: 0.45,
    metalness: 0.2,
    emissive: 0x3a424e,
    emissiveIntensity: 0.3,
  });
  const trim = mat(0xf2efe8, {
    roughness: 0.4,
    metalness: 0.35,
    emissive: 0xc8c4bc,
    emissiveIntensity: 0.4,
  });

  const gun = new THREE.Group();
  gun.position.set(0.22, -0.28, -0.55);
  gun.rotation.set(0.04, 0.08, 0.02);

  // Dedicated fill lights so the viewmodel never sinks into black
  const gunLight = new THREE.PointLight(0xffe6c8, 1.35, 2.2, 1.4);
  gunLight.position.set(0.05, 0.2, 0.15);
  gun.add(gunLight);
  const gunFill = new THREE.PointLight(0xa8c4ff, 0.55, 1.8, 1.6);
  gunFill.position.set(-0.15, 0.05, 0.25);
  gun.add(gunFill);

  // Receiver / body
  gun.add(part(new THREE.BoxGeometry(0.08, 0.12, 0.42), metal, 0, 0, 0));
  gun.add(part(new THREE.BoxGeometry(0.07, 0.08, 0.28), polymer, 0, -0.02, -0.08));
  // Barrel
  gun.add(part(new THREE.CylinderGeometry(0.025, 0.028, 0.38, 12), metalLight, 0, 0.01, -0.38));
  gun.children[gun.children.length - 1].rotation.x = Math.PI / 2;
  // Muzzle brake
  gun.add(part(new THREE.CylinderGeometry(0.032, 0.03, 0.06, 10), trim, 0, 0.01, -0.58));
  gun.children[gun.children.length - 1].rotation.x = Math.PI / 2;
  // Stock
  gun.add(part(new THREE.BoxGeometry(0.07, 0.1, 0.18), polymer, 0, -0.02, 0.28));
  gun.add(part(new THREE.BoxGeometry(0.08, 0.14, 0.04), trim, 0, -0.01, 0.38));
  // Mag
  gun.add(part(new THREE.BoxGeometry(0.05, 0.16, 0.1), metalLight, 0, -0.14, 0.02));
  // Grip
  const grip = part(new THREE.BoxGeometry(0.05, 0.14, 0.08), polymer, 0, -0.14, 0.12);
  grip.rotation.x = 0.35;
  gun.add(grip);
  // Optic / iron sight
  gun.add(part(new THREE.BoxGeometry(0.04, 0.05, 0.12), metal, 0, 0.09, -0.05));
  gun.add(part(new THREE.BoxGeometry(0.02, 0.04, 0.02), accent, 0, 0.12, -0.08));
  gun.add(part(new THREE.BoxGeometry(0.03, 0.03, 0.03), accent, 0, 0.1, -0.22));
  // Side rail detail
  gun.add(part(new THREE.BoxGeometry(0.02, 0.04, 0.2), accent, 0.045, 0.02, -0.1));
  // Bright top rail stripe for silhouette
  gun.add(part(new THREE.BoxGeometry(0.06, 0.015, 0.36), trim, 0, 0.07, -0.04));

  // Muzzle flash (hidden until shot)
  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xffc078,
      emissive: 0xff6b2c,
      emissiveIntensity: 2.5,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  muzzleFlash.position.set(0, 0.01, -0.64);
  muzzleFlash.scale.set(1, 0.6, 1.4);
  gun.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight(0xff8a3d, 0, 4, 2);
  muzzleLight.position.copy(muzzleFlash.position);
  gun.add(muzzleLight);

  // Right hand on grip
  const rightHand = new THREE.Group();
  rightHand.position.set(0.02, -0.16, 0.14);
  rightHand.add(part(new THREE.BoxGeometry(0.07, 0.1, 0.12), glove, 0, 0, 0));
  rightHand.add(part(new THREE.SphereGeometry(0.035, 10, 10), skin, 0.01, -0.02, 0.07)); // thumb
  // Fingers
  for (let i = 0; i < 3; i++) {
    const f = part(
      new THREE.CapsuleGeometry(0.015, 0.04, 3, 6),
      glove,
      -0.02 + i * 0.025,
      -0.06,
      0.02,
    );
    f.rotation.x = 0.9;
    rightHand.add(f);
  }
  gun.add(rightHand);

  // Left hand on forend
  const leftHand = new THREE.Group();
  leftHand.position.set(-0.02, -0.08, -0.22);
  leftHand.add(part(new THREE.BoxGeometry(0.08, 0.09, 0.11), glove, 0, 0, 0));
  leftHand.add(part(new THREE.SphereGeometry(0.032, 10, 10), skin, -0.02, 0.01, 0.05));
  for (let i = 0; i < 3; i++) {
    const f = part(
      new THREE.CapsuleGeometry(0.014, 0.035, 3, 6),
      glove,
      -0.025 + i * 0.025,
      -0.05,
      -0.01,
    );
    f.rotation.x = 0.7;
    leftHand.add(f);
  }
  // Forearm stub
  leftHand.add(part(new THREE.CapsuleGeometry(0.035, 0.12, 4, 8), glove, -0.02, 0.02, 0.14));
  gun.add(leftHand);

  // Right forearm stub toward camera
  gun.add(part(new THREE.CapsuleGeometry(0.04, 0.16, 4, 8), glove, 0.04, -0.12, 0.28, false));

  root.add(gun);
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = false;
    }
  });
  root.visible = false;
  camera.add(root);
  if (!camera.parent) scene.add(camera);

  return {
    root,
    gun,
    muzzleFlash,
    muzzleLight,
    bobPhase: 0,
    recoil: 0,
    flashTimer: 0,
    basePos: gun.position.clone(),
    baseRot: gun.rotation.clone(),
  };
}

function setViewModelVisible(visible) {
  viewModel.root.visible = visible;
  if (!visible) {
    viewModel.muzzleFlash.material.opacity = 0;
    viewModel.muzzleLight.intensity = 0;
    viewModel.recoil = 0;
    viewModel.flashTimer = 0;
  }
}

function triggerGunFireFX() {
  viewModel.recoil = 1;
  viewModel.flashTimer = 0.07;
  viewModel.muzzleFlash.material.opacity = 1;
  viewModel.muzzleLight.intensity = 3.2;
}

function updateViewModel(dt, moving) {
  if (!viewModel.root.visible) return;

  if (moving) {
    viewModel.bobPhase += dt * 9.5;
  } else {
    viewModel.bobPhase += dt * 1.2;
  }

  const bobAmp = moving ? 1 : 0.25;
  const bobY = Math.sin(viewModel.bobPhase) * 0.012 * bobAmp;
  const bobX = Math.cos(viewModel.bobPhase * 0.5) * 0.008 * bobAmp;
  const swayZ = Math.sin(viewModel.bobPhase * 0.5) * 0.01 * bobAmp;

  viewModel.recoil = Math.max(0, viewModel.recoil - dt * 6.5);
  const kick = viewModel.recoil;
  const kickBack = kick * 0.055;
  const kickUp = kick * 0.08;
  const kickRot = kick * 0.18;

  viewModel.gun.position.set(
    viewModel.basePos.x + bobX,
    viewModel.basePos.y + bobY + kickUp,
    viewModel.basePos.z + swayZ + kickBack,
  );
  viewModel.gun.rotation.set(
    viewModel.baseRot.x - kickRot,
    viewModel.baseRot.y,
    viewModel.baseRot.z + bobX * 0.4,
  );

  if (viewModel.flashTimer > 0) {
    viewModel.flashTimer -= dt;
    const t = Math.max(0, viewModel.flashTimer / 0.07);
    viewModel.muzzleFlash.material.opacity = t;
    viewModel.muzzleLight.intensity = 3.2 * t;
    viewModel.muzzleFlash.rotation.z += dt * 18;
    const s = 0.8 + (1 - t) * 0.6;
    viewModel.muzzleFlash.scale.set(s, s * 0.55, s * 1.3);
  } else {
    viewModel.muzzleFlash.material.opacity = 0;
    viewModel.muzzleLight.intensity = 0;
  }
}

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    metalness: opts.metalness ?? 0.2,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

function part(geo, material, x, y, z, cast = true) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

const viewModel = createViewModel();

/** Detailed humanoid fighter for arena combat. */
function createFighter(suitColor, accent, options = {}) {
  const { skinTone = 0xc4a484, hairColor = 0x2a221c, detailed = true } = options;
  const group = new THREE.Group();

  const suit = mat(suitColor, {
    roughness: 0.48,
    metalness: 0.28,
    emissive: accent,
    emissiveIntensity: 0.12,
  });
  const suitDark = mat(0x1a1e24, { roughness: 0.5, metalness: 0.4 });
  const armor = mat(0x2c343f, { roughness: 0.4, metalness: 0.55 });
  const skin = mat(skinTone, { roughness: 0.72, metalness: 0.02 });
  const hair = mat(hairColor, { roughness: 0.85, metalness: 0 });
  const accentGlow = mat(accent, {
    roughness: 0.25,
    metalness: 0.65,
    emissive: accent,
    emissiveIntensity: 0.85,
  });
  const eyeWhite = mat(0xf0ece6, { roughness: 0.4, metalness: 0 });
  const pupil = mat(0x1a1510, { roughness: 0.3, metalness: 0 });
  const lip = mat(0xa86b5c, { roughness: 0.65, metalness: 0 });

  // --- Legs ---
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.95, 0);
  const leftThigh = part(new THREE.CapsuleGeometry(0.13, 0.38, 4, 10), suit, 0, -0.22, 0);
  const leftCalf = part(new THREE.CapsuleGeometry(0.11, 0.34, 4, 10), suitDark, 0, -0.62, 0.02);
  const leftBoot = part(new THREE.BoxGeometry(0.22, 0.14, 0.34), armor, 0, -0.88, 0.06);
  leftLeg.add(leftThigh, leftCalf, leftBoot);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.95, 0);
  const rightThigh = part(new THREE.CapsuleGeometry(0.13, 0.38, 4, 10), suit, 0, -0.22, 0);
  const rightCalf = part(new THREE.CapsuleGeometry(0.11, 0.34, 4, 10), suitDark, 0, -0.62, 0.02);
  const rightBoot = part(new THREE.BoxGeometry(0.22, 0.14, 0.34), armor, 0, -0.88, 0.06);
  rightLeg.add(rightThigh, rightCalf, rightBoot);
  group.add(rightLeg);

  // --- Hips / belt ---
  group.add(part(new THREE.BoxGeometry(0.52, 0.22, 0.3), armor, 0, 0.98, 0));
  group.add(part(new THREE.BoxGeometry(0.56, 0.08, 0.34), suitDark, 0, 1.08, 0));
  group.add(part(new THREE.BoxGeometry(0.14, 0.1, 0.12), accentGlow, 0.28, 1.08, 0.12)); // pouch
  group.add(part(new THREE.BoxGeometry(0.1, 0.12, 0.1), accentGlow, -0.26, 1.08, 0.12));

  // --- Torso ---
  const torso = part(new THREE.CapsuleGeometry(0.28, 0.42, 6, 12), suit, 0, 1.42, 0);
  group.add(torso);
  group.add(part(new THREE.BoxGeometry(0.5, 0.42, 0.28), armor, 0, 1.48, 0.02)); // chest plate
  group.add(part(new THREE.BoxGeometry(0.18, 0.22, 0.06), accentGlow, 0, 1.52, 0.16)); // core light
  group.add(part(new THREE.BoxGeometry(0.42, 0.06, 0.26), suitDark, 0, 1.28, 0.02)); // strap

  // Shoulders
  group.add(part(new THREE.SphereGeometry(0.14, 12, 12), armor, -0.38, 1.68, 0));
  group.add(part(new THREE.SphereGeometry(0.14, 12, 12), armor, 0.38, 1.68, 0));
  group.add(part(new THREE.BoxGeometry(0.2, 0.08, 0.22), accentGlow, -0.42, 1.74, 0.02));
  group.add(part(new THREE.BoxGeometry(0.2, 0.08, 0.22), accentGlow, 0.42, 1.74, 0.02));

  // --- Arms ---
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 1.62, 0);
  leftArm.add(part(new THREE.CapsuleGeometry(0.09, 0.28, 4, 8), suit, 0, -0.2, 0));
  leftArm.add(part(new THREE.CapsuleGeometry(0.08, 0.26, 4, 8), suitDark, 0, -0.52, 0.04));
  leftArm.add(part(new THREE.SphereGeometry(0.09, 10, 10), skin, 0, -0.72, 0.06)); // hand
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 1.62, 0);
  rightArm.add(part(new THREE.CapsuleGeometry(0.09, 0.28, 4, 8), suit, 0, -0.2, 0));
  rightArm.add(part(new THREE.CapsuleGeometry(0.08, 0.26, 4, 8), suitDark, 0, -0.52, 0.04));
  const rightHand = part(new THREE.SphereGeometry(0.09, 10, 10), skin, 0, -0.72, 0.06);
  rightArm.add(rightHand);

  // Rifle held in right arm
  const gun = new THREE.Group();
  gun.position.set(0.02, -0.55, 0.35);
  gun.rotation.x = -0.08;
  gun.add(part(new THREE.BoxGeometry(0.08, 0.1, 0.55), suitDark, 0, 0, 0));
  gun.add(part(new THREE.BoxGeometry(0.06, 0.08, 0.22), armor, 0, 0.02, 0.32)); // barrel tip
  gun.add(part(new THREE.BoxGeometry(0.05, 0.14, 0.12), armor, 0, -0.08, -0.05)); // grip
  gun.add(part(new THREE.BoxGeometry(0.04, 0.06, 0.1), accentGlow, 0, 0.08, 0.05)); // sight
  gun.add(part(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 8), accentGlow, 0, 0, 0.42));
  rightArm.add(gun);
  group.add(rightArm);

  // --- Neck + head ---
  group.add(part(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 10), skin, 0, 1.78, 0));

  const head = new THREE.Group();
  head.position.set(0, 1.98, 0);

  const skull = part(new THREE.SphereGeometry(0.22, 20, 16), skin, 0, 0, 0);
  skull.scale.set(1, 1.08, 0.95);
  head.add(skull);

  // Jaw / chin slightly flatter
  head.add(part(new THREE.SphereGeometry(0.14, 12, 10), skin, 0, -0.12, 0.04));

  // Hair / undercut helmet hybrid
  const hairCap = part(
    new THREE.SphereGeometry(0.23, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hair,
    0,
    0.04,
    -0.02,
  );
  hairCap.scale.set(1.02, 1, 1.05);
  head.add(hairCap);
  head.add(part(new THREE.BoxGeometry(0.4, 0.08, 0.36), hair, 0, 0.08, -0.02)); // fringe band

  // Ears
  head.add(part(new THREE.SphereGeometry(0.05, 8, 8), skin, -0.21, -0.02, 0));
  head.add(part(new THREE.SphereGeometry(0.05, 8, 8), skin, 0.21, -0.02, 0));

  // Eyes
  const leftEye = part(new THREE.SphereGeometry(0.045, 10, 10), eyeWhite, -0.07, 0.02, 0.17);
  const rightEye = part(new THREE.SphereGeometry(0.045, 10, 10), eyeWhite, 0.07, 0.02, 0.17);
  head.add(leftEye, rightEye);
  head.add(part(new THREE.SphereGeometry(0.025, 8, 8), pupil, -0.07, 0.02, 0.2));
  head.add(part(new THREE.SphereGeometry(0.025, 8, 8), pupil, 0.07, 0.02, 0.2));
  // Brow / visor ridge
  head.add(part(new THREE.BoxGeometry(0.28, 0.035, 0.08), suitDark, 0, 0.08, 0.16));
  head.add(part(new THREE.BoxGeometry(0.26, 0.02, 0.04), accentGlow, 0, 0.08, 0.2));

  // Nose
  head.add(part(new THREE.BoxGeometry(0.04, 0.06, 0.06), skin, 0, -0.02, 0.2));

  // Mouth
  head.add(part(new THREE.BoxGeometry(0.08, 0.018, 0.03), lip, 0, -0.1, 0.18));

  if (detailed) {
    // Cheek accent marks / war paint
    head.add(part(new THREE.BoxGeometry(0.05, 0.015, 0.02), accentGlow, -0.12, -0.04, 0.16));
    head.add(part(new THREE.BoxGeometry(0.05, 0.015, 0.02), accentGlow, 0.12, -0.04, 0.16));
    // Headset mic
    head.add(part(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 8), armor, 0.2, 0, 0.05));
    const micArm = part(new THREE.BoxGeometry(0.02, 0.02, 0.14), armor, 0.18, -0.06, 0.12);
    head.add(micArm);
    head.add(part(new THREE.SphereGeometry(0.025, 8, 8), accentGlow, 0.12, -0.08, 0.18));
  }

  group.add(head);

  // Back pack / battery pack detail
  group.add(part(new THREE.BoxGeometry(0.28, 0.36, 0.14), armor, 0, 1.45, -0.2));
  group.add(part(new THREE.BoxGeometry(0.12, 0.1, 0.04), accentGlow, 0, 1.52, -0.28));

  group.userData.limbs = { leftLeg, rightLeg, leftArm, rightArm, head, walkPhase: 0 };
  return group;
}

function animateWalk(mesh, moving, dt) {
  const limbs = mesh.userData.limbs;
  if (!limbs) return;

  if (moving) {
    limbs.walkPhase += dt * 9;
  } else {
    limbs.walkPhase *= 0.9;
  }

  const swing = Math.sin(limbs.walkPhase) * (moving ? 0.55 : 0.05);
  limbs.leftLeg.rotation.x = swing;
  limbs.rightLeg.rotation.x = -swing;
  limbs.leftArm.rotation.x = -swing * 0.7;
  // Keep gun arm steadier
  limbs.rightArm.rotation.x = swing * 0.25 - 0.35;
  limbs.head.rotation.x = Math.sin(limbs.walkPhase * 0.5) * 0.03;
}

function clampToArena(x, z, radius) {
  const limit = ARENA_HALF - 0.6 - radius;
  return {
    x: THREE.MathUtils.clamp(x, -limit, limit),
    z: THREE.MathUtils.clamp(z, -limit, limit),
  };
}

function collidesPillar(x, z, radius) {
  const pillars = [
    [-7, -7],
    [7, -7],
    [-7, 7],
    [7, 7],
    [0, -4],
    [0, 4],
    [-4, 0],
    [4, 0],
  ];
  const half = 0.8 + radius;
  for (const [px, pz] of pillars) {
    if (Math.abs(x - px) < half && Math.abs(z - pz) < half) {
      return true;
    }
  }
  return false;
}

function tryMove(entity, dx, dz) {
  const nextX = entity.mesh.position.x + dx;
  const nextZ = entity.mesh.position.z + dz;
  const clamped = clampToArena(nextX, nextZ, entity.radius);

  if (!collidesPillar(clamped.x, entity.mesh.position.z, entity.radius)) {
    entity.mesh.position.x = clamped.x;
  }
  if (!collidesPillar(entity.mesh.position.x, clamped.z, entity.radius)) {
    entity.mesh.position.z = clamped.z;
  }
}

function spawnBullet(from, yaw, fromPlayer) {
  const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const origin = from.mesh.position.clone();
  origin.y = EYE_HEIGHT - 0.15;
  origin.add(dir.clone().multiplyScalar(0.9));
  origin.x += fromPlayer ? 0.15 : 0.2;

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshStandardMaterial({
      color: fromPlayer ? 0xff6b2c : 0x2ec4b6,
      emissive: fromPlayer ? 0xff6b2c : 0x2ec4b6,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );
  mesh.position.copy(origin);
  scene.add(mesh);

  bullets.push({
    mesh,
    velocity: dir.multiplyScalar(BULLET_SPEED),
    fromPlayer,
    life: 2.2,
  });
}

function updateHealthUI() {
  if (!player || !enemy) return;
  const enemyMax = enemy.maxHealth || MAX_HEALTH;
  playerHealthEl.style.transform = `scaleX(${player.health / MAX_HEALTH})`;
  enemyHealthEl.style.transform = `scaleX(${enemy.health / enemyMax})`;
  playerHpText.textContent = String(Math.ceil(player.health));
  enemyHpText.textContent = String(Math.ceil(enemy.health));
}

function updateWeaponUI() {
  if (!player) return;
  const ready = player.cooldown <= 0;
  const pct = ready ? 1 : 1 - player.cooldown / FIRE_COOLDOWN;
  weaponCooldownEl.style.transform = `scaleX(${Math.max(0, Math.min(1, pct))})`;
  weaponStatus.textContent = ready ? "READY" : "CYCLE";
  weaponStatus.classList.toggle("cooling", !ready);
  const ammoReserve = document.querySelector(".ammo-reserve");
  if (ammoReserve) ammoReserve.textContent = ready ? "RDY" : "WAIT";
}

function updateMatchHUD(dt) {
  if (!player || !enemy) return;
  matchTime += dt;
  hudTimer.textContent = formatTime(matchTime);
  hudHits.textContent = String(hitsLanded);

  const dist = player.mesh.position.distanceTo(enemy.mesh.position);
  hudRange.textContent = `${dist.toFixed(1)}m`;

  updateWeaponUI();

  if (damageFlashTimer > 0) {
    damageFlashTimer -= dt;
    if (damageFlashTimer <= 0) {
      damageVignette.classList.remove("show");
    }
  }
}

function flashHitMarker() {
  hitFlashToken += 1;
  const token = hitFlashToken;
  hitMarker.classList.remove("show");
  // retrigger animation
  void hitMarker.offsetWidth;
  hitMarker.classList.add("show");
  window.setTimeout(() => {
    if (token === hitFlashToken) hitMarker.classList.remove("show");
  }, 280);
}

function flashDamage() {
  damageFlashTimer = 0.35;
  damageVignette.classList.add("show");
}

function endGame(won) {
  gameOver = true;
  running = false;
  setViewModelVisible(false);
  const diff = getDifficulty();
  result.classList.toggle("defeat", !won);
  resultTitle.textContent = won ? "Victory" : "Defeated";
  resultMessage.textContent = won ? "The arena is yours." : "The rival stands. Try again.";
  statDiff.textContent = diff.label;
  statTime.textContent = formatTime(matchTime);
  statHits.textContent = String(hitsLanded);
  syncDifficultyRadios(difficultyKey);
  result.classList.remove("hidden");
  hud.classList.add("hidden");
}

function resetMatch() {
  const diff = getDifficulty();

  for (const b of bullets) {
    scene.remove(b.mesh);
    b.mesh.geometry.dispose();
    b.mesh.material.dispose();
  }
  bullets = [];

  if (player) scene.remove(player.mesh);
  if (enemy) scene.remove(enemy.mesh);

  player = {
    mesh: createFighter(0xc45c1a, 0xe8a020, {
      skinTone: 0xb8896a,
      hairColor: 0x3a2a1c,
      detailed: false,
    }),
    yaw: 0,
    health: MAX_HEALTH,
    cooldown: 0,
    radius: PLAYER_RADIUS,
  };
  player.mesh.position.set(0, 0, 12);
  player.mesh.visible = false;
  scene.add(player.mesh);

  enemy = {
    mesh: createFighter(0x1a6e68, 0x2ec4b6, {
      skinTone: 0xc9a07e,
      hairColor: 0x1c1612,
      detailed: true,
    }),
    yaw: Math.PI,
    health: diff.enemyHealth,
    maxHealth: diff.enemyHealth,
    cooldown: 0,
    radius: PLAYER_RADIUS,
    stateTimer: 0,
    strafeDir: 1,
    moving: false,
  };
  enemy.mesh.position.set(0, 0, -12);
  enemy.mesh.rotation.y = enemy.yaw;
  scene.add(enemy.mesh);

  camera.position.set(0, EYE_HEIGHT, 12);
  camera.rotation.set(0, 0, 0);
  setViewModelVisible(true);
  viewModel.gun.position.copy(viewModel.basePos);
  viewModel.gun.rotation.copy(viewModel.baseRot);
  viewModel.recoil = 0;
  viewModel.flashTimer = 0;
  viewModel.bobPhase = 0;

  matchTime = 0;
  hitsLanded = 0;
  damageFlashTimer = 0;
  damageVignette.classList.remove("show");
  hitMarker.classList.remove("show");
  hudDifficulty.textContent = diff.label;
  hudTimer.textContent = "0:00";
  hudHits.textContent = "0";
  hudRange.textContent = "--";

  gameOver = false;
  running = true;
  updateHealthUI();
  updateWeaponUI();
  clock.start();
}

function updatePlayer(dt) {
  if (!player) return;

  if (keys.ArrowLeft) player.yaw += TURN_SPEED * dt;
  if (keys.ArrowRight) player.yaw -= TURN_SPEED * dt;

  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  let move = 0;
  if (keys.ArrowUp) move += 1;
  if (keys.ArrowDown) move -= 1;

  const moving = move !== 0;
  if (moving) {
    const vel = forward.multiplyScalar(move * PLAYER_SPEED * dt);
    tryMove(player, vel.x, vel.z);
  }

  player.mesh.position.y = 0;
  player.mesh.rotation.y = player.yaw;

  // Subtle camera bob while moving
  const bob = moving ? Math.sin(viewModel.bobPhase) * 0.035 : 0;
  camera.position.set(player.mesh.position.x, EYE_HEIGHT + bob, player.mesh.position.z);
  camera.rotation.order = "YXZ";
  camera.rotation.y = player.yaw;
  camera.rotation.x = moving ? Math.sin(viewModel.bobPhase * 0.5) * 0.012 : 0;
  // Recoil pitch kick
  camera.rotation.x -= viewModel.recoil * 0.04;

  player.cooldown = Math.max(0, player.cooldown - dt);
  if (keys[" "] && player.cooldown <= 0) {
    spawnBullet(player, player.yaw, true);
    player.cooldown = FIRE_COOLDOWN;
    triggerGunFireFX();
  }

  updateViewModel(dt, moving || keys.ArrowLeft || keys.ArrowRight);
}

function updateEnemy(dt) {
  if (!enemy || !player) return;
  const diff = getDifficulty();

  const toPlayer = new THREE.Vector3().subVectors(player.mesh.position, enemy.mesh.position);
  const dist = toPlayer.length();
  const desiredYaw = Math.atan2(-toPlayer.x, -toPlayer.z);

  let dyaw = desiredYaw - enemy.yaw;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  enemy.yaw += THREE.MathUtils.clamp(dyaw, -diff.turnSpeed * dt, diff.turnSpeed * dt);
  enemy.mesh.rotation.y = enemy.yaw;

  enemy.stateTimer -= dt;
  if (enemy.stateTimer <= 0) {
    enemy.strafeDir = Math.random() > 0.5 ? 1 : -1;
    enemy.stateTimer = 0.6 + Math.random() * 1.2;
  }

  const forward = new THREE.Vector3(-Math.sin(enemy.yaw), 0, -Math.cos(enemy.yaw));
  const right = new THREE.Vector3(forward.z, 0, -forward.x);

  let mx = 0;
  let mz = 0;

  if (dist > 11) {
    mx += forward.x;
    mz += forward.z;
  } else if (dist < 6) {
    mx -= forward.x;
    mz -= forward.z;
  }

  mx += right.x * enemy.strafeDir * 0.85;
  mz += right.z * enemy.strafeDir * 0.85;

  const len = Math.hypot(mx, mz) || 1;
  const speed = PLAYER_SPEED * diff.speedMult;
  const stepX = (mx / len) * speed * dt;
  const stepZ = (mz / len) * speed * dt;
  tryMove(enemy, stepX, stepZ);
  enemy.moving = Math.hypot(stepX, stepZ) > 0.0001;
  animateWalk(enemy.mesh, enemy.moving, dt);

  enemy.cooldown = Math.max(0, enemy.cooldown - dt);
  const facingOk = Math.abs(dyaw) < diff.facingThreshold;
  if (facingOk && dist < 18 && enemy.cooldown <= 0) {
    const jitter = (Math.random() - 0.5) * diff.aimJitter;
    spawnBullet(enemy, enemy.yaw + jitter, false);
    enemy.cooldown = FIRE_COOLDOWN + diff.fireDelay + Math.random() * 0.15;
  }
}

function updateBullets(dt) {
  if (!player || !enemy) return;
  const diff = getDifficulty();

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.life -= dt;
    b.mesh.position.addScaledVector(b.velocity, dt);

    const { x, z } = b.mesh.position;
    const out =
      Math.abs(x) > ARENA_HALF - 0.3 ||
      Math.abs(z) > ARENA_HALF - 0.3 ||
      b.life <= 0 ||
      collidesPillar(x, z, 0.15);

    if (out) {
      scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
      bullets.splice(i, 1);
      continue;
    }

    const target = b.fromPlayer ? enemy : player;
    const dx = b.mesh.position.x - target.mesh.position.x;
    const dz = b.mesh.position.z - target.mesh.position.z;
    const dy = b.mesh.position.y - EYE_HEIGHT * 0.7;
    if (dx * dx + dz * dz < 0.55 * 0.55 && Math.abs(dy) < 1.2) {
      const damage = b.fromPlayer ? BULLET_DAMAGE : BULLET_DAMAGE * diff.damageMult;
      target.health = Math.max(0, target.health - damage);
      updateHealthUI();

      if (b.fromPlayer) {
        hitsLanded += 1;
        hudHits.textContent = String(hitsLanded);
        flashHitMarker();
      } else {
        flashDamage();
      }

      scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
      bullets.splice(i, 1);

      if (target.health <= 0) {
        endGame(b.fromPlayer);
      }
    }
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (running && !gameOver) {
    updatePlayer(dt);
    updateEnemy(dt);
    updateBullets(dt);
    updateMatchHUD(dt);
  } else if (!running && !gameOver) {
    const t = clock.elapsedTime;
    camera.position.set(
      Math.sin(t * 0.15) * 10,
      5 + Math.sin(t * 0.2) * 0.4,
      Math.cos(t * 0.15) * 10,
    );
    camera.lookAt(0, 1.2, 0);
  }

  renderer.render(scene, camera);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function startMatch(fromResult = false) {
  difficultyKey = fromResult
    ? readDifficultyFrom("result-difficulty")
    : readDifficultyFrom("difficulty");
  syncDifficultyRadios(difficultyKey);
  intro.classList.add("hidden");
  result.classList.add("hidden");
  hud.classList.remove("hidden");
  resetMatch();
}

window.addEventListener("resize", onResize);

window.addEventListener("keydown", (e) => {
  if (e.key in keys) {
    e.preventDefault();
    keys[e.key] = true;
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key in keys) {
    e.preventDefault();
    keys[e.key] = false;
  }
});

btnStart.addEventListener("click", () => startMatch(false));

btnRestart.addEventListener("click", () => startMatch(true));

btnMenu.addEventListener("click", () => {
  result.classList.add("hidden");
  hud.classList.add("hidden");
  intro.classList.remove("hidden");
  syncDifficultyRadios(difficultyKey);
  setViewModelVisible(false);
  running = false;
  gameOver = false;
});

createArena();
clock.start();
animate();
