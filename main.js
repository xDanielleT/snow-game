import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { COMBO_SECONDS, MAX_COMBO, isCleanLanding, scoreTrick, GROUND_TRICKS, scoreGroundTrick, scoreRail } from './tricks.js';
import * as sound from './sound.js';
import { createEffects } from './effects.js';
import { GOLD_VALUE, createItems } from './items.js';
import { BOARDS, REWARDS, bankRun, checkGoals, chooseBoard, goalNow, loadProgress, openDay, saveProgress } from './progress.js';
import { createRails, lanesClash } from './rails.js';
import { POSES, createPoser, mixPoses, moveAt } from './poses.js';
import { styleRider } from './rider-style.js';
import { createStartGate } from './start-gate.js';
import { createFinishGate, createCheckpoints } from './finish-gate.js';
import { addSnowyHills, createCourseScenery } from './course-scenery.js';
import { createBoostPads } from './boost-pads.js';
import { BINGO_LETTERS, ENDINGS, randomBingoCall, say } from './bertie-lines.js';
import { curveShift, curveSlope, curveHeading } from './route.js';

const scoreEl = document.getElementById('score');
const panel = document.getElementById('panel');
const title = document.getElementById('title');
const message = document.getElementById('message');
const startButton = document.getElementById('start');
const restartButton = document.getElementById('restart');
const help = document.getElementById('help');
const goalsToggle = document.getElementById('toggle-goals');
const goalsDrawer = document.getElementById('goals-drawer');
const comboEl = document.getElementById('combo');
const callout = document.getElementById('callout');
const jumpButton = document.getElementById('jump');
const pauseButton = document.getElementById('pause');
const soundButton = document.getElementById('sound');
const rotateTip = document.getElementById('rotate-tip');
const rotateTipClose = document.getElementById('rotate-tip-close');

const hud = document.getElementById('hud');
const crystalsEl = document.getElementById('crystals');
const shieldEl = document.getElementById('shield');
const turboEl = document.getElementById('turbo');
const timePopEl = document.getElementById('time-pop');
const bingoCells = Array.from(document.querySelectorAll('#bingo-row .b-cell'));
const bingoCountEl = document.getElementById('bingo-count');
const bingoRowEl = document.getElementById('bingo-row');
const bingoPopEl = document.getElementById('bingo-pop');
const hypeFill = document.getElementById('hype-fill');
const hypeLabel = document.getElementById('hype-label');
const clockEl = document.getElementById('clock');
const toFinishEl = document.getElementById('to-finish');
const runTimeEl = document.getElementById('run-time');
const courseFill = document.getElementById('course-fill');
const medalEl = document.getElementById('medal');
const toast = document.getElementById('toast');
const subtitle = document.getElementById('subtitle');
const goalList = document.getElementById('goals');
const streakEl = document.getElementById('streak');
const homeView = document.getElementById('home');
const boardsView = document.getElementById('boards');
const boardList = document.getElementById('board-list');
const boardsButton = document.getElementById('show-boards');
const bankEl = document.getElementById('bank');

const tally = document.getElementById('tally');
const calmBox = document.getElementById('calm');

// Less motion: follows the computer's own setting until the player picks one here
const calmSetting = window.matchMedia('(prefers-reduced-motion: reduce)');
const savedCalm = localStorage.getItem('powder-calm');
let calm = savedCalm === null ? calmSetting.matches : savedCalm === 'yes';
function setCalm(value) {
  calm = value;
  calmBox.checked = value;
  document.body.classList.toggle('calm', value);
}
setCalm(calm);
calmBox.addEventListener('change', () => {
  setCalm(calmBox.checked);
  localStorage.setItem('powder-calm', calm ? 'yes' : 'no');
});

// Test options, only in development: ?seed=5 repeats the same run, ?practice=1 removes the trees
const options = new URLSearchParams(import.meta.env.DEV ? window.location.search : '');
const practice = options.has('practice');
let seed = Number(options.get('seed')) || 0;
function random() {
  if (!seed) return Math.random();
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

const HALF_WIDTH = 12.5; // cozy street corridor: houses front the kerbs, not an open piste
const BOUNDARY = HALF_WIDTH - 0.85; // Picket fences and snowbanks edge the street at ±HALF_WIDTH
const STEER_SPEED = 12.2;
const TREE_RANGE = 120;
const FINISH_DISTANCE = 1200; // Bertie's front door to the Bingo Hall doors
const CHECKPOINT_MARKS = [400, 800];
const START_CLOCK = 32; // seconds until bingo starts, from her porch steps
const CHECKPOINT_BONUS = 12; // seconds a neighbor's shortcut buys her
const FINISH_APPROACH = 38; // Clear run up the hall steps, no trees in the doorway
const HAZE = '#c9d9ea';
const SKY_TURN = 0.9;

// ---------- Scene, camera, light ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(HAZE);
scene.fog = new THREE.Fog(HAZE, 45, 420);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);

const renderer = new THREE.WebGLRenderer({ antialias: true });
const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 820 || window.matchMedia('(pointer: coarse)').matches;
let pixelRatio = Math.min(window.devicePixelRatio, smallScreen ? 1.25 : 1.5);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.NeutralToneMapping; // keeps the sky blue and the jacket bright
renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const sun = new THREE.DirectionalLight('#fff0d8', 2.6);
sun.position.set(-22, 20, -8);
sun.castShadow = true;
sun.shadow.mapSize.set(smallScreen ? 1024 : 2048, smallScreen ? 1024 : 2048);
sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 90 });
scene.add(sun, sun.target);

// Everything on the hill lives in this group, so one tilt makes it all run downhill.
const slope = new THREE.Group();
slope.rotation.x = -0.18;
scene.add(slope);

const effects = createEffects(slope);
const items = createItems(slope, { hillHeight, random, onRamp: (x, along) => rails.under(x, along, 1.5) || ramps.some((ramp) => Math.abs(x - ramp.x) < 2.4 && along < ramp.along + 1 && along > ramp.along - 7) });

const rails = createRails(slope, { hillHeight, random, blocked: (rail) => Math.abs(rail.along) > FINISH_DISTANCE - FINISH_APPROACH - 10 || ramps.some((ramp) => lanesClash(ramp, rail)) });
const dressRail = (rail) => items.addRailRow(rail, rails.heightAt);
const startGate = createStartGate(slope, hillHeight);
const finishGate = createFinishGate(slope, hillHeight, FINISH_DISTANCE);
const checkpoints = createCheckpoints(slope, hillHeight, CHECKPOINT_MARKS);
const scenery = createCourseScenery(slope, { hillHeight, halfWidth: HALF_WIDTH });
const boostPads = createBoostPads(slope, {
  hillHeight,
  random,
  blocked: (x, along) => ramps.some((ramp) => Math.abs(x - ramp.x) < 4.5 && Math.abs(along - ramp.along) < 14)
    || rails.list.some((rail) => Math.abs(x - rail.x) < 3.5 && Math.abs(along - rail.along) < 16),
});

// ---------- Loading ----------
const textures = new THREE.TextureLoader();
const models = new GLTFLoader();

async function loadTexture(name, isColor) {
  const texture = await textures.loadAsync(`./assets/${name}_1k.jpg`);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  if (isColor) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// ---------- Terrain ----------
// Height of the hill at x, and at "along" = z minus the distance travelled.
function hillHeight(x, along) {
  const bumps = Math.sin(along * 0.22 + x * 0.15) * 0.22
    + Math.sin(along * 0.09 - x * 0.21) * 0.3
    + Math.sin(along * 0.5 + x * 0.6) * 0.05;
  // Bertie's house sits on a high crest: the first ~260 m fall away
  // steeply toward the city rooftops below, then the street levels out.
  // Everything (rider, houses, items, trees) reads this same height, so
  // the whole world agrees on the drop.
  const crest = along > -260 ? 9.5 * ((along + 260) / 260) ** 2 : 0;
  // Ploughed snowbanks piling up along the fences at the edge of the street
  const bank = Math.max(0, Math.abs(x) - (HALF_WIDTH - 1.2));
  return bumps + crest + bank ** 1.38 * 0.22;
}

const TERRAIN = { width: 180, near: 12, far: -170, columns: 66, rows: 72 };
const terrainGeometry = new THREE.PlaneGeometry(
  TERRAIN.width, TERRAIN.near - TERRAIN.far, TERRAIN.columns, TERRAIN.rows,
);
terrainGeometry.rotateX(-Math.PI / 2);
terrainGeometry.translate(0, 0, (TERRAIN.near + TERRAIN.far) / 2);
const TILE = 5;
let snowMaps = [];
// Unbent vertex x, so the curve shift never accumulates frame to frame
const terrainBaseX = Float32Array.from(terrainGeometry.attributes.position.array.filter((_, i) => i % 3 === 0));

function updateTerrain(distance) {
  const { position, normal } = terrainGeometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = terrainBaseX[i];
    const along = position.getZ(i) - distance;
    const y = hillHeight(x, along);
    const dx = hillHeight(x + 0.5, along) - y;
    const dz = hillHeight(x, along + 0.5) - y;
    const length = Math.hypot(dx, 0.5, dz);
    position.setY(i, y);
    position.setX(i, x + curveShift(-along, distance));
    normal.setXYZ(i, -dx / length, 0.5 / length, -dz / length);
  }
  position.needsUpdate = true;
  normal.needsUpdate = true;
  // Slide the texture at the same speed as the hill
  for (const map of snowMaps) map.offset.y = (distance / TILE) % 1;
}

function makeTerrain(maps) {
  snowMaps = maps;
  for (const map of maps) map.repeat.set(TERRAIN.width / TILE, (TERRAIN.near - TERRAIN.far) / TILE);
  const [map, normalMap, roughnessMap] = maps;
  const material = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap });
  // The photo is quite grey, so lift it to fresh, slightly blue snow and soften the dirt marks
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float snowLight = dot(diffuseColor.rgb, vec3(0.333));
      diffuseColor.rgb = vec3(0.84, 0.91, 1.0) * mix(0.78, 1.0, smoothstep(0.05, 0.6, snowLight));
    `);
  };
  const mesh = new THREE.Mesh(terrainGeometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  slope.add(mesh);
}

// ---------- Mountains ----------
function hash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = THREE.MathUtils.smoothstep(x - ix, 0, 1);
  const fy = THREE.MathUtils.smoothstep(y - iy, 0, 1);
  const top = THREE.MathUtils.lerp(hash(ix, iy), hash(ix + 1, iy), fx);
  const bottom = THREE.MathUtils.lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx);
  return THREE.MathUtils.lerp(top, bottom, fy);
}

// Layers of folded noise: the folds become sharp ridges
function ridges(x, y) {
  let total = 0;
  let size = 0.5;
  let weight = 1;
  for (let i = 0; i < 6; i++) {
    const fold = (1 - Math.abs(smoothNoise(x, y) * 2 - 1)) ** 2;
    total += fold * size * weight;
    weight = Math.min(1, fold * 1.6);
    size *= 0.5;
    x = x * 2.03 + 17;
    y = y * 2.03 + 9;
  }
  return total;
}

function makeMountains([map, normalMap, roughnessMap]) {
  const width = 640;
  const depth = 190;
  const geometry = new THREE.PlaneGeometry(width, depth, 320, 95);
  geometry.rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const back = 0.5 - z / depth;
    const rise = THREE.MathUtils.smoothstep(back, 0, 0.75);
    position.setY(i, ridges(x / 95 + 3.3, z / 95 + 7.1) * 74 * rise);
  }
  geometry.computeVertexNormals();

  // Red channel = how much snow sits here: high and not too steep
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const flat = geometry.attributes.normal.getY(i);
    const high = THREE.MathUtils.smoothstep(position.getY(i), 5, 70);
    colors[i * 3] = THREE.MathUtils.clamp((flat - 0.42) * 2 + high * 0.4, 0, 1);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  for (const texture of [map, normalMap, roughnessMap]) texture.repeat.set(width / 28, depth / 28);
  const material = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      float rockLight = dot(diffuseColor.rgb, vec3(0.333));
      float snowCover = smoothstep(0.35, 0.6, vColor.r + (rockLight - 0.2) * 0.8);
      diffuseColor.rgb = mix(diffuseColor.rgb * 0.8, vec3(0.86, 0.91, 0.97), snowCover);
    `);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, -30, -240);
  scene.add(mesh);
  addSnowyHills(scene, [map, normalMap, roughnessMap]);
}

// ---------- Ramps ----------
const RAMP = { length: 7, width: 5.4, height: 1.5, before: 14, after: 70 };
const ramps = [];
const rampProfile = (u) => RAMP.height * u ** 1.6;

// How far up a ramp this spot is: 0 at the bottom, 1 at the lip. Null when not on a ramp.
function rampProgress(x, along) {
  for (const ramp of ramps) {
    const u = (ramp.along - along) / RAMP.length;
    if (u >= 0 && u <= 1 && Math.abs(x - ramp.x) < RAMP.width / 2) return u;
  }
  return null;
}

function groundHeight(x, along) {
  const u = rampProgress(x, along);
  return hillHeight(x, along) + (u === null ? 0 : rampProfile(u));
}

// The hall floor is flat at the facade height. Terrain bumps keep
// rolling underneath it, so without this Bertie sinks into the floor
// inside. Blend her board onto the hall floor through the doors.
function hallFloorHeight() {
  return hillHeight(0, -FINISH_DISTANCE) + 0.16;
}
function rideGroundHeight(x, atDistance) {
  const ground = groundHeight(x, -atDistance);
  if (atDistance < FINISH_DISTANCE - 14) return ground;
  const t = THREE.MathUtils.smoothstep(atDistance, FINISH_DISTANCE - 14, FINISH_DISTANCE + 2);
  return THREE.MathUtils.lerp(ground, Math.max(ground, hallFloorHeight()), t);
}

const RAMP_ROWS = 14;
function makeRamps() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  const poleMaterial = new THREE.MeshStandardMaterial({ color: '#10243a' });
  const flagMaterial = new THREE.MeshStandardMaterial({ color: '#ff6a1f', side: THREE.DoubleSide });
  const snow = new THREE.Color('#cfe0f2');
  const orange = new THREE.Color('#ff6a1f');
  for (let n = 0; n < 3; n++) {
    const geometry = new THREE.PlaneGeometry(1, 1, 8, RAMP_ROWS);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length / 3; i++) {
      const row = Math.floor(i / 9);
      (row >= RAMP_ROWS - 2 ? orange : snow).toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const flags = [-1, 1].map((side) => {
      const flag = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4), poleMaterial);
      pole.position.y = 1.2;
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.45), flagMaterial);
      cloth.position.set(side * 0.42, 2.1, 0);
      flag.add(pole, cloth);
      mesh.add(flag);
      return flag;
    });
    slope.add(mesh);
    ramps.push({ mesh, flags, x: 0, along: 0 });
  }
}

// Shape the ramp to the hill where it stands, so it never floats
function placeRamp(ramp, along) {
  ramp.along = along;
  // Near enough to the rider to be reachable, wherever they are on the run
  for (let tries = 0; tries < 30; tries++) {
    ramp.x = THREE.MathUtils.clamp(rider.position.x + (random() * 2 - 1) * 5, -7.5, 7.5);
    if (!rails.list.some((rail) => lanesClash(ramp, rail))) break;
  }
  const { position } = ramp.mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const column = i % 9;
    const row = Math.floor(i / 9);
    const u = Math.min(1, row / (RAMP_ROWS - 1));
    const x = (column / 8 - 0.5) * RAMP.width;
    const edge = column === 0 || column === 8;
    const base = hillHeight(ramp.x + x, along - u * RAMP.length);
    const buried = edge || row === RAMP_ROWS;
    position.setXYZ(i, x * (edge ? 1.12 : 1), base + (buried ? -0.3 : rampProfile(u) + 0.02), -u * RAMP.length);
  }
  position.needsUpdate = true;
  ramp.mesh.geometry.computeVertexNormals();
  const lip = along - RAMP.length;
  const pace = rideSpeed(-lip);
  items.addRampArc(ramp, hillHeight(ramp.x, lip) + RAMP.height, lip, rampLift(pace), pace, GRAVITY);
  ramp.flags.forEach((flag, i) => {
    const x = (i ? 1 : -1) * (RAMP.width / 2 + 0.35);
    flag.position.set(x, hillHeight(ramp.x + x, along - RAMP.length), -RAMP.length);
  });
}

function resetRamps() {
  let along = -60;
  for (const ramp of ramps) {
    placeRamp(ramp, along);
    along -= 85 + random() * 25;
  }
}

function moveRamps() {
  for (const ramp of ramps) {
    if (ramp.along + distance > 16) {
      placeRamp(ramp, Math.min(...ramps.map((other) => other.along)) - (80 + random() * 35) * zoneAt(distance + 200).rampGap);
    }
    const z = ramp.along + distance;
    ramp.mesh.position.set(ramp.x + curveShift(-ramp.along, distance), 0, z);
    ramp.mesh.rotation.y = curveHeading(-ramp.along);
    ramp.mesh.visible = z > -160;
    // Flags sit at the lip. Hide them once passed, before they fill the camera.
    for (const flag of ramp.flags) flag.visible = z - RAMP.length < 1.5;
  }
}

// Keep trees out of the run-up and the landing
function blocksRamp(x, along) {
  return ramps.some((ramp) => Math.abs(x - ramp.x) < RAMP.width / 2 + 1.7
    && along < ramp.along + RAMP.before && along > ramp.along - RAMP.after);
}

// ---------- Trees ----------
// The first 76 stand on the run. The rest line the banks as forest.
// Each kind of tree is one InstancedMesh, so 160 trees cost only 3 draw calls.
const RUN_TREES = 76;
const TREE_COUNT = 215;
const CLEAR_START = 60;
const trees = [];
const forests = [];

function makeTrees(gltf) {
  const kinds = gltf.scene.children.filter((child) => child.isMesh);
  for (const kind of kinds) {
    const forest = new THREE.InstancedMesh(kind.geometry, kind.material, Math.ceil(TREE_COUNT / kinds.length));
    forest.count = 0;
    kind.geometry.computeBoundingBox();
    const { min, max } = kind.geometry.boundingBox;
    forest.userData.height = max.y;
    forest.userData.radius = (max.x - min.x + max.z - min.z) / 4;
    forest.castShadow = true;
    forest.receiveShadow = true;
    forest.frustumCulled = false;
    slope.add(forest);
    forests.push(forest);
  }
  for (let i = 0; i < TREE_COUNT; i++) {
    const tree = new THREE.Object3D();
    const forest = forests[i % forests.length];
    tree.userData = { forest: i >= RUN_TREES, batch: forest, index: forest.count++ };
    trees.push(tree);
  }
}

function drawTrees() {
  for (const tree of trees) {
    tree.position.y = hillHeight(tree.position.x, tree.position.z - distance) - 0.05;
    tree.updateMatrix();
    // A tree right in front of the camera would fill the screen, so skip drawing it
    const { x, z } = tree.position;
    tree.position.x = x + curveShift(distance - z, distance);
    tree.updateMatrix();
    tree.position.x = x;
    if (z > 2 && Math.abs(x - camera.position.x) < 2.4) tree.matrix.makeScale(0, 0, 0);
    tree.userData.batch.setMatrixAt(tree.userData.index, tree.matrix);
  }
  for (const forest of forests) forest.instanceMatrix.needsUpdate = true;
}

function placeTree(tree, z) {
  const side = random() < 0.5 ? -1 : 1;
  let x = side * (HALF_WIDTH + 11 + random() ** 1.5 * 30); // forest behind the houses
  // Keep trees clear of her porch, the shortcut gates, and the hall doorway
  const ahead = distance - z;
  const nearCheckpoint = CHECKPOINT_MARKS.some((cp) => Math.abs(ahead - cp) < 16);
  const inHallApproach = ahead > FINISH_DISTANCE - FINISH_APPROACH && ahead < FINISH_DISTANCE + 40;
  const crowding = ahead < CLEAR_START || nearCheckpoint || inHallApproach ? 0 : Math.min(0.55, (0.13 + (ahead - CLEAR_START) / 1800) * zoneAt(ahead).trees); // narrower street, fewer trees in it
  if (!tree.userData.forest && !practice && random() < crowding) {
    do x = (random() * 2 - 1) * HALF_WIDTH; while (blocksRamp(x, z - distance) || rails.blocks(x, z - distance) || items.blocks(x, z - distance));
  }
  tree.position.set(x, 0, z);
  tree.rotation.y = random() * Math.PI * 2;
  tree.scale.setScalar((tree.userData.forest ? 1.1 : 0.75) + random() * 0.35);
  tree.userData.passed = false;
}

function resetTrees() {
  trees.forEach((tree, i) => {
    placeTree(tree, tree.userData.forest ? 6 - random() * TREE_RANGE : -22 - (i / RUN_TREES) * (TREE_RANGE - 10));
  });
}

// ---------- Rider ----------
const BODY_CENTER = 0.8;
const rider = new THREE.Group();
const body = new THREE.Group(); // spins and flips around the rider's middle, not the feet
body.position.y = BODY_CENTER;
rider.add(body);
slope.add(rider);

const blob = new THREE.Mesh(
  new THREE.CircleGeometry(0.6, 20).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#10243a', transparent: true, opacity: 0.28, depthWrite: false }),
);
blob.visible = false;
slope.add(blob);

// Sleek protective glow ring around the rider during brief post-hit immunity (replaces harsh flickering!)
const safeAuraMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
const safeAura = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.86, 28).rotateX(-Math.PI / 2), safeAuraMat);
safeAura.position.y = 0.09;
safeAura.visible = false;
rider.add(safeAura);
let mixer;
let poser;
let riderStyle;
let currentAction;
const actions = {};

function makeRider(gltf) {
  const model = gltf.scene;
  model.traverse((node) => {
    if (!node.isMesh) return;
    // The model drags a painted shadow behind the board. It sticks up in the air during flips, and we have real shadows.
    if (node.material.transparent) node.visible = false;
    if (node.name === 'Object_9') makeBoardPaintable(node.material);
    node.castShadow = true;
    node.frustumCulled = false;
  });
  mixer = new THREE.AnimationMixer(model);
  // The Fall clip shrinks the rider away at the end, so drop its scale keys
  const fall = gltf.animations.find((clip) => clip.name === 'Fall');
  fall.tracks = fall.tracks.filter((track) => !track.name.endsWith('.scale'));
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  actions.Fall.setLoop(THREE.LoopOnce);
  actions.Fall.clampWhenFinished = true;
  animate('Idle');
  mixer.update(0);

  // Scale to 1.84 units tall: bigger silhouette, readable on a phone, then turn the board to point downhill
  model.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(model, true).getSize(new THREE.Vector3());
  model.scale.multiplyScalar(1.84 / size.y);
  model.rotation.y = Math.PI;
  model.position.y = -BODY_CENTER;
  body.add(model);
  riderStyle = styleRider(model);
  poser = createPoser(model);
}

function animate(name) {
  const next = actions[name];
  if (next === currentAction) return;
  next.reset().play();
  if (currentAction) currentAction.crossFadeTo(next, 0.2);
  currentAction = next;
}

// ---------- Snow spray ----------
const SPRAY_COUNT = 900;
const sprayPosition = new Float32Array(SPRAY_COUNT * 3).fill(-999);
const sprayVelocity = new Float32Array(SPRAY_COUNT * 3);
const sprayGeometry = new THREE.BufferGeometry();
const sprayColor = new Float32Array(SPRAY_COUNT * 3).fill(1);
sprayGeometry.setAttribute('position', new THREE.BufferAttribute(sprayPosition, 3));
sprayGeometry.setAttribute('color', new THREE.BufferAttribute(sprayColor, 3));

const dot = document.createElement('canvas');
dot.width = dot.height = 32;
const pen = dot.getContext('2d');
pen.fillStyle = '#fff';
pen.arc(16, 16, 14, 0, Math.PI * 2);
pen.fill();

const spray = new THREE.Points(sprayGeometry, new THREE.PointsMaterial({
  map: new THREE.CanvasTexture(dot), size: 0.08, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false,
}));
spray.frustumCulled = false;
slope.add(spray);
let nextSpray = 0;
let sprayDebt = 0;
let cloudDebt = 0;

const WHITE = new THREE.Color('#ffffff');
const GOLD = new THREE.Color('#ffb300');
const ICE = new THREE.Color('#0b7fd6');

function emit(count, color, place) {
  for (let n = 0; n < count; n++) {
    const i = nextSpray * 3;
    nextSpray = (nextSpray + 1) % SPRAY_COUNT;
    const [x, y, z, vx, vy, vz] = place();
    sprayPosition.set([rider.position.x + x, rider.position.y + y, z], i);
    sprayVelocity.set([vx, vy, vz], i);
    color.toArray(sprayColor, i);
  }
  sprayGeometry.attributes.color.needsUpdate = true;
}

const spread = (size) => (Math.random() - 0.5) * size;

function emitSpray(count, steer) {
  emit(count, WHITE, () => [
    spread(0.3), 0.05, 0.5 + Math.random() * 0.3,
    -steer * (1 + Math.random() * 3) + spread(1.5),
    0.8 + Math.random() * (1.2 + Math.abs(steer) * 1.6),
    2 + Math.random() * 4,
  ]);
}

// A ring of particles: snow on landing, gold for a landed trick
function emitBurst(count, color, power) {
  emit(count, color, () => {
    const angle = Math.random() * Math.PI * 2;
    const push = power * (0.4 + Math.random());
    return [Math.cos(angle) * 0.4, 0.1, Math.sin(angle) * 0.4, Math.cos(angle) * push, 1 + Math.random() * power * 0.8, Math.sin(angle) * push + 1];
  });
}

function updateSpray(dt) {
  for (let i = 0; i < SPRAY_COUNT * 3; i += 3) {
    sprayVelocity[i + 1] -= 7 * dt;
    for (let k = 0; k < 3; k++) sprayPosition[i + k] += sprayVelocity[i + k] * dt;
  }
  sprayGeometry.attributes.position.needsUpdate = true;
}

// ---------- Track carved in the snow ----------
const TRAIL_POINTS = 80;
const trail = [];
const trailGeometry = new THREE.BufferGeometry();
trailGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_POINTS * 6), 3));
const trailIndex = [];
for (let i = 0; i < TRAIL_POINTS - 1; i++) {
  const a = i * 2;
  trailIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
}
trailGeometry.setIndex(trailIndex);
const trailMesh = new THREE.Mesh(trailGeometry, new THREE.MeshBasicMaterial({
  color: '#8fa9c6', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide,
}));
trailMesh.frustumCulled = false;
slope.add(trailMesh);

function updateTrail() {
  const along = -distance;
  if (playing && (!trail.length || trail[0].along - along > 0.35)) {
    // A width of zero hides the track while the rider is in the air
    trail.unshift({ x: rider.position.x, along, width: air || grind ? 0 : 0.13 + Math.abs(lean) * 0.12 });
    trail.length = Math.min(trail.length, TRAIL_POINTS);
  }
  const { position } = trailGeometry.attributes;
  for (let i = 0; i < TRAIL_POINTS; i++) {
    const point = trail[Math.min(i, trail.length - 1)] ?? { x: 0, along: 0, width: 0 };
    const y = groundHeight(point.x, point.along) + 0.05;
    const bend = curveShift(-point.along, distance);
    position.setXYZ(i * 2, point.x - point.width + bend, y, point.along + distance);
    position.setXYZ(i * 2 + 1, point.x + point.width + bend, y, point.along + distance);
  }
  position.needsUpdate = true;
}

// ---------- Best distance banner ----------
// Strung across the hill at the furthest point ever reached, so there is always something to chase
const banner = new THREE.Group();
const bannerCanvas = document.createElement('canvas');
bannerCanvas.width = 1024;
bannerCanvas.height = 128;
const bannerTexture = new THREE.CanvasTexture(bannerCanvas);
bannerTexture.colorSpace = THREE.SRGBColorSpace;
{
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(16, 2), new THREE.MeshBasicMaterial({ map: bannerTexture, toneMapped: false }));
  cloth.position.y = 6;
  const rope = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2 + 2, 0.06, 0.06), new THREE.MeshStandardMaterial({ color: '#10243a' }));
  rope.position.y = 7;
  banner.add(cloth, rope);
  for (const side of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 9), new THREE.MeshStandardMaterial({ color: '#ff6a1f' }));
    pole.position.set(side * (HALF_WIDTH + 1), 3, 0);
    banner.add(pole);
  }
  banner.traverse((node) => { node.castShadow = true; });
}
slope.add(banner);
let bannerAt = 0; // metres. 0 hides it.

function hangBanner() {
  bannerAt = progress.far >= 80 ? progress.far : 0;
  const ink = bannerCanvas.getContext('2d');
  ink.fillStyle = '#ffffff';
  ink.fillRect(0, 0, 1024, 128);
  ink.strokeStyle = ink.fillStyle = '#10243a';
  ink.lineWidth = 12;
  ink.strokeRect(6, 6, 1012, 116);
  ink.font = '700 84px Bahnschrift, "Arial Narrow", sans-serif';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.fillText(`Your best: ${bannerAt.toLocaleString()} m`, 512, 68);
  bannerTexture.needsUpdate = true;
  moveBanner();
}

function moveBanner() {
  const z = distance - bannerAt;
  banner.visible = bannerAt > 0 && z > -170 && z < 1;
  banner.position.set(curveShift(bannerAt, distance), hillHeight(0, -bannerAt), z);
  if (playing && bannerAt && z >= 0) {
    bannerAt = 0;
    tell('Furthest you have ever been');
    addHype(20);
    emitBurst(120, GOLD, 4);
    sound.play.goal();
  }
}

// ---------- Falling snow ----------
const FLAKES = 380;
const flakePosition = new Float32Array(FLAKES * 3);
for (let i = 0; i < FLAKES; i++) flakePosition.set([spread(30), Math.random() * 10, -30 + Math.random() * 36], i * 3);
const flakeGeometry = new THREE.BufferGeometry();
flakeGeometry.setAttribute('position', new THREE.BufferAttribute(flakePosition, 3));
const flakes = new THREE.Points(flakeGeometry, new THREE.PointsMaterial({
  map: spray.material.map, size: 0.06, transparent: true, opacity: 0.85, depthWrite: false,
}));
flakes.frustumCulled = false;
slope.add(flakes);

function updateFlakes(dt) {
  flakes.visible = !calm;
  for (let i = 0; i < FLAKES * 3; i += 3) {
    flakePosition[i + 1] -= 1.3 * dt;
    flakePosition[i + 2] += Math.max(0, speed) * 0.8 * dt;
    if (flakePosition[i + 1] < -0.5) flakePosition[i + 1] += 10.5;
    if (flakePosition[i + 2] > 6) flakePosition[i + 2] -= 36;
  }
  flakeGeometry.attributes.position.needsUpdate = true;
}

// ---------- Game state ----------
const GRAVITY = 14;
const FLIP_SPEED = 8.6;
const SPIN_SPEED = 8.8;

let ready = false;
let playing = false;
let paused = false;
let distance = 0;
let speed = 0;
let lean = 0;
let trickPoints = 0;
let combo = 0;
let comboTime = 0;
let panelShownAt = 0;
let lastRide = null; // what ended the last run, for the panel and the playtest
let landed = [];

let air = null; // { velocity, spin, flip, grab, time } while off the ground
let riderHeight = 0;
let jumpWish = 0; // seconds a jump press stays valid, so slightly early presses still count
let squash = 0;
let groundTrick = null; // lying down (coffin) or leaning on the nose (press)
let grind = null; // { rail, metres, sideways } while on a rail
let grindTurn = 0; // how far the board is turned across the rail
let steerLock = false; // a key held for a boardslide must be let go before it can spin the rider
let slideLock = false; // waits for the up or down key to be let go
let sinceLanding = 9; // seconds since touching down
let cheering = false;
let sinceCrash = 9;
let sinceStart = 9; // seconds since the start gate dropped
// Door-burst intro: she rattles, bursts through her front door, launches
// off the porch, and only then do the clock and full controls go live.
let introT = 9; // seconds into the intro (9 = no intro running)
let introBurstAt = 0.45;
let introLandAt = 1.45;
let introSwoopAt = 2.0;
let introBurstDone = false;
let hasCrashed = false;
let finished = false;
// Hall arrival: she glides through the doors and stops INSIDE, before the
// tables — never past the hall. The panel waits while the room is revealed.
const HALL_STOP_DISTANCE = FINISH_DISTANCE + 9; // 4 m inside the facade, short of the first tables
// No jumping over the Bingo Hall: in the last 100 m she stays on the snow
// and glides through the doors. Air height is capped far below the roofline.
const HALL_NO_JUMP_FROM = FINISH_DISTANCE - 100;
const HALL_MAX_AIR_HEIGHT = 2.0; // metres above the snow; canopy is at 6.4, roof far above
const inHallApproach = () => distance >= HALL_NO_JUMP_FROM;
let arrival = null; // { kind, t, dur, from, to, fromX, toX, stopped, revealT, panelShown, showPanel }
let timeLeft = START_CLOCK;
let clockBonusFlash = 0;
let lastTickSec = 6;
let stumbles = 0;
let padBoost = 0; // seconds of turbo surge from an on-snow speed boost pad
let bingoMask = 0; // 5-bit mask for B-I-N-G-O row completion
let lowTimeWarned = false;
let nearHallWarned = false;
let vistaTime = 0; // sweeps the cinematic aerial camera before Start
const launchFromPos = new THREE.Vector3(10, 10.5, 13);
const launchFromLook = new THREE.Vector3(0, 1.8, -32);
let launchFromFov = 52;
let recoverTime = 0; // brief athletic stumble on hit (steering stays live!)
let runTime = 0;
let carveTime = 0;
let leftoverSpin = 0; // turned back smoothly after landing
let leftoverFlip = 0;
let shake = 0;
let freeze = 0;

const progress = loadProgress();
let run = {}; // what happened this run, for the daily goals
let hype = 0; // 0 to 100
let rush = 0; // seconds of Powder Rush left
let shield = false;
let safeTime = 0; // a moment of safety after a shield breaks
let chain = 0; // crystals picked up in quick succession, for the rising note
let chainTime = 0;
const RUSH_SECONDS = 8;
const RUSH_MAX = 12;
const boardInUse = () => BOARDS.find((item) => item.id === progress.board) ?? BOARDS[0];

const totalScore = () => Math.floor(distance) + trickPoints;

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function showPanel(heading, text, button, points = null, mode = 'start', medal = '') {
  sound.setMusicScene('title'); // gentle lo-fi under menus and endings
  panel.dataset.mode = mode;
  delete panel.dataset.view;
  medalEl.hidden = !medal;
  if (medal) medalEl.textContent = medal;
  tally.hidden = points === null;
  if (points !== null) tally.firstElementChild.textContent = points.toLocaleString();
  title.textContent = heading;
  message.textContent = text;
  startButton.textContent = button;
  homeView.hidden = false;
  boardsView.hidden = true;
  help.open = false;
  goalsDrawer.classList.remove('open');
  goalsToggle.hidden = mode !== 'start';
  restartButton.hidden = mode !== 'pause';
  boardsButton.hidden = paused;
  boardsButton.textContent = `Boards (${progress.crystals.toLocaleString()})`;
  showGoals();
  toast.hidden = true;
  pendingToast = null;
  if (mode !== 'finish') hideSubtitle(); // her ending line finishes over the panel
  panel.hidden = false;
  hud.hidden = true;
  jumpButton.hidden = true;
  pauseButton.hidden = true;
  panelShownAt = performance.now();
  updateRotateTip();
  startButton.focus();
}

function hidePanel() {
  panel.hidden = true;
  goalsToggle.hidden = true;
  goalsDrawer.classList.remove('open');
  hud.hidden = false;
  jumpButton.hidden = false;
  pauseButton.hidden = false;
  startButton.blur();
}

// Small messages in the corner, so they never cover a trick name.
// While Bertie's subtitle is up, toasts wait their turn instead of
// stacking behind it: one piece of text at a time.
let toastTimer;
let pendingToast = null;
let pendingCallout = null;
function tell(text) {
  if (!subtitle.hidden) { pendingToast = text; return; }
  if (callout.classList.contains('show')) {
    pendingToast = text;
    setTimeout(() => { if (pendingToast === text && subtitle.hidden) { pendingToast = null; tell(text); } }, 1400);
    return;
  }
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2600);
}

// Bertie's spoken line, subtitled big enough to read at speed
let subtitleTimer;
function showSubtitle(text, ms = 3200) {
  // Her line owns the screen: clear any toast/callout behind it
  toast.hidden = true;
  clearTimeout(toastTimer);
  callout.classList.remove('show', 'hold');
  subtitle.replaceChildren();
  const who = document.createElement('b');
  who.textContent = 'Bertie: ';
  subtitle.append(who, document.createTextNode(`“${text}”`));
  subtitle.hidden = false;
  clearTimeout(subtitleTimer);
  // ms = 0 keeps it up until hideSubtitle() — used for the opening line so
  // it stays for the whole emergence even on a slow device
  if (ms > 0) subtitleTimer = setTimeout(hideSubtitle, ms);
}
function hideSubtitle() {
  clearTimeout(subtitleTimer);
  subtitle.hidden = true;
  if (pendingCallout) {
    const text = pendingCallout; pendingCallout = null; announce(text);
    if (pendingToast) { const toastText = pendingToast; pendingToast = null; setTimeout(() => tell(toastText), 1400); }
  } else if (pendingToast) { const text = pendingToast; pendingToast = null; tell(text); }
}

// Bertie says a recorded line out loud, subtitled for exactly as long as
// she is speaking. Story lines subtitle even when muted; dropped flavor
// quips stay silent and unsubtitled so she never chatters.
function bertieSays(id, opts = {}) {
  const result = sound.speakClip(id, {
    ...opts,
    onStart: (text, seconds) => showSubtitle(text, seconds * 1000 + 450),
  });
  if (!result.spoken && !result.queued && !opts.flavor) {
    showSubtitle(result.text, result.seconds * 1000 + 450);
  }
  return result;
}

function addPoints(points) {
  const total = Math.round(points * (rush > 0 ? 2 : 1));
  trickPoints += total;
  return total;
}

function addHype(amount) {
  if (rush > 0) return;
  hype = Math.min(100, hype + amount * (boardInUse().hype ?? 1));
  if (hype >= 100) startRush();
}

function addTime(seconds) {
  if (!playing) return;
  timeLeft += seconds;
  clockBonusFlash = 0.7;
  if (timePopEl && seconds >= 1) {
    timePopEl.textContent = `+${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)}s`;
    timePopEl.classList.remove('show');
    void timePopEl.offsetWidth;
    timePopEl.classList.add('show');
  }
}

function startRush() {
  hype = 0;
  rush = RUSH_SECONDS;
  addTime(2);
  count('rushes');
  announce(say('secondWind'));
  emitBurst(120, GOLD, 4);
  effects.trick(rider.position.x, groundHeight(rider.position.x, -distance), 3);
  sound.play.rush();
  sound.setRush(true);
}

// Notes something for the daily goals and pays out any goal it finishes
function count(metric, amount = 1) {
  run[metric] = (run[metric] ?? 0) + amount;
  celebrate(checkGoals(progress, { ...run, distance, score: totalScore() }));
}

function celebrate(finished) {
  if (!finished.length) return;
  tell(finished.map((goal) => `Goal done: ${goal.text}. +${REWARDS[goal.level]} crystals`).join(' '));
  sound.play.goal();
  saveProgress(progress);
}

function collect(kind) {
  if (kind === 'shield') {
    shield = true;
    tell('Lucky Shield: smashes through 1 tree!');
    emitBurst(36, new THREE.Color('#10b981'), 2.2);
    sound.play.shield();
    return;
  }
  if (kind === 'boost') {
    addPoints(75);
    addHype(28);
    addTime(1.5);
    count('crystals', 3);
    tell('Second Wind Bolt! +28 · +1.5s');
    emitBurst(42, GOLD, 2.6);
    sound.play.boost();
    return;
  }
  if (kind === 'clock') {
    addPoints(50);
    addTime(3);
    tell('Henderson stalled! +3.0s');
    emitBurst(38, ICE, 2.4);
    sound.play.clock();
    return;
  }
  const value = kind === 'gold' ? GOLD_VALUE : 1;
  chain = chainTime > 0 ? chain + 1 : 0;
  chainTime = 0.9;
  addPoints(value * 10);
  addHype(value * 1.4);
  count('crystals', value);
  // Light up next unlit B-I-N-G-O letter; completing all 5 triggers a row bonus!
  let nextLetterIdx = -1;
  for (let i = 0; i < 5; i++) {
    if ((bingoMask & (1 << i)) === 0) { nextLetterIdx = i; break; }
  }
  if (nextLetterIdx >= 0) {
    bingoMask |= (1 << nextLetterIdx);
    const letter = BINGO_LETTERS[nextLetterIdx];
    const lit = nextLetterIdx + 1;
    const call = randomBingoCall(letter);
    // Refresh the row right away and pop the letter over it, so the
    // feedback lands even while a subtitle or callout owns the screen
    bingoCells.forEach((cell, i) => cell.classList.toggle('hit', (bingoMask & (1 << i)) !== 0));
    if (bingoCountEl) bingoCountEl.textContent = `${lit} of 5`;
    if (bingoPopEl && !calm) {
      bingoPopEl.textContent = bingoMask === 0b11111 ? 'BINGO ROW!' : `${letter}! ${lit} of 5`;
      bingoPopEl.animate(
        [{ opacity: 0, transform: 'translate(-50%, -60%) scale(0.7)' },
         { opacity: 1, transform: 'translate(-50%, -110%) scale(1.15)', offset: 0.25 },
         { opacity: 1, transform: 'translate(-50%, -125%) scale(1)', offset: 0.7 },
         { opacity: 0, transform: 'translate(-50%, -150%) scale(1)' }],
        { duration: 1300, easing: 'ease-out' },
      );
    }
    // Pulse the letter she just lit so her eye catches where it landed
    if (!calm) {
      bingoCells[nextLetterIdx]?.animate(
        [{ transform: 'scale(1.55)' }, { transform: 'scale(1.06)' }],
        { duration: 420, easing: 'ease-out' },
      );
      bingoRowEl?.animate(
        [{ transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
        { duration: 320, easing: 'ease-out' },
      );
    }
    if (bingoMask === 0b11111) {
      bingoMask = 0;
      addPoints(250);
      addTime(2);
      addHype(32);
      if (bingoCountEl) bingoCountEl.textContent = '0 of 5';
      announce('BINGO ROW! +250');
      tell('Row complete: +250 points and +2 seconds. New row started.');
      sound.play.goal();
    } else if (kind === 'gold') {
      tell(`Lucky Dauber! ${letter}! ${lit} of 5 balls`);
    } else {
      tell(`${letter}! ${lit} of 5 balls`);
    }
    void call;
  }
  emitBurst(kind === 'gold' ? 32 : 11, kind === 'gold' ? GOLD : ICE, kind === 'gold' ? 2.1 : 1.6);
  sound.play.crystal(chain, kind === 'gold');
}

// The shield takes the hit: the tree bursts into snow and is gone
function smashTree(tree) {
  shield = false;
  safeTime = 1.2;
  shake = 0.7;
  emitBurst(160, WHITE, 3.5);
  effects.landing(rider.position.x, riderHeight, 1);
  sound.play.crash();
  announce('Shield saved you');
  placeTree(tree, tree.position.z - TREE_RANGE);
}

// ---------- The route (Grandma Bertie's Snowed-In Town Run) ----------
// A fixed journey across town, always in story order: her street, the park,
// Main Street, the neighbors' yards, and home to the Bingo Hall.
const ZONE_LENGTH = 240;
const ZONES = [
  { name: "Grandma's Street", beat: "Door's off. No turning back.", trees: 0.95, rampGap: 1, haze: '#c9d9ea', far: 420, sun: '#fff0d8', light: 2.6 },
  { name: 'The Park', beat: 'Phyllis texted: Doris just sat down. IN YOUR SEAT.', trees: 1.25, rampGap: 1.05, haze: '#c4d8d6', far: 360, sun: '#fff6e6', light: 2.4 },
  { name: 'Main Street', beat: 'Mama Lou left the shortcut gate open. That woman.', trees: 0.95, rampGap: 0.9, haze: '#f0dcc0', far: 380, sun: '#ffc98a', light: 3.1 },
  { name: "Neighbors' Yards", beat: "Henderson's warming up his voice.", trees: 0.8, rampGap: 0.85, haze: '#d8e2ee', far: 400, sun: '#ffe9c4', light: 2.9 },
  { name: 'Bingo Hall', beat: 'There it is. Home sweet hall.', trees: 0.55, rampGap: 1, haze: '#e8e2ee', far: 300, sun: '#fff0d8', light: 2.5 },
];
let zoneNow = ZONES[0];
function zoneAt(metres) {
  const n = Math.floor(Math.max(0, metres) / ZONE_LENGTH);
  return ZONES[Math.min(n, ZONES.length - 1)];
}

// Phone-buzz story beats from the regulars, at set points on the route
const STORY_TEXTS = [
  [150, 'Phyllis (text): Doris is ordering tea. TEA, Bertie.'],
  [565, "Young Tonya (text): heard you're snowboarding?? iconic"],
  [865, "Clarence (text): Statistically, you won't make it. - Clarence"],
  [1045, 'Phyllis (text): Henderson just picked up the microphone.'],
];
let storyTexts = [];
const zoneColor = new THREE.Color();
function updateZone(dt) {
  const zone = zoneAt(distance);
  if (zone !== zoneNow) {
    zoneNow = zone;
    if (playing) {
      // Voiced zones speak for themselves; no toast behind her subtitle
      if (zone.name === 'The Park') bertieSays('park');
      else if (zone.name === 'Main Street') bertieSays('mainstreet');
      else tell(`${zone.name}: ${zone.beat}`);
    }
  }
  const ease = 1 - Math.exp(-0.9 * dt);
  scene.fog.color.lerp(zoneColor.set(zone.haze), ease);
  scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, zone.far, ease);
  sun.color.lerp(zoneColor.set(zone.sun), ease);
  sun.intensity = THREE.MathUtils.lerp(sun.intensity, zone.light * 0.82, ease);
}

// ---------- Goals and boards ----------
const SIGNS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
function showGoals() {
  goalList.replaceChildren(...progress.goals.map((goal) => {
    const now = goalNow(goal, playing ? { ...run, distance, score: totalScore() } : {});
    const row = document.createElement('li');
    row.classList.toggle('done', goal.done);
    const sign = document.createElement('span');
    sign.className = `sign ${goal.level}`;
    sign.setAttribute('role', 'img');
    sign.setAttribute('aria-label', SIGNS[goal.level]);
    const text = document.createElement('span');
    text.textContent = goal.text;
    const state = document.createElement('span');
    state.className = 'state';
    state.textContent = goal.done ? 'Done' : goal.target > 1 ? `${now.toLocaleString()} / ${goal.target.toLocaleString()}` : `+${REWARDS[goal.level]}`;
    row.append(sign, text, state);
    return row;
  }));
  const doneCount = progress.goals.filter((g) => g.done).length;
  goalsToggle.textContent = `Goals (${doneCount}/${progress.goals.length})`;
  streakEl.textContent = progress.streak > 0 ? `${progress.streak} day streak` : 'No streak yet';
}

function showBoards() {
  bankEl.textContent = `You have ${progress.crystals.toLocaleString()} crystals`;
  boardList.replaceChildren(...BOARDS.map((board) => {
    const owned = progress.owned.includes(board.id);
    const riding = progress.board === board.id;
    const row = document.createElement('li');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = boardColor(board);
    const text = document.createElement('span');
    const name = document.createElement('b');
    name.textContent = board.name;
    text.append(name, document.createElement('br'), board.perk);
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.textContent = riding ? 'Riding' : owned ? 'Ride' : `Buy ${board.price}`;
    pick.setAttribute('aria-label', riding ? `${board.name}, riding now` : owned ? `Ride ${board.name}` : `Buy ${board.name} for ${board.price} crystals`);
    pick.disabled = riding || (!owned && progress.crystals < board.price);
    pick.addEventListener('click', () => {
      if (!chooseBoard(progress, board.id)) return;
      boardsButton.textContent = `Boards (${progress.crystals.toLocaleString()})`;
      saveProgress(progress);
      paintBoard();
      showBoards();
      document.getElementById('hide-boards').focus();
    });
    row.append(swatch, text, pick);
    return row;
  }));
}

function openBoards(open) {
  homeView.hidden = open;
  boardsView.hidden = !open;
  if (open) {
    panel.dataset.view = 'boards';
    goalsDrawer.classList.remove('open');
    showBoards();
  } else {
    delete panel.dataset.view;
  }
  (open ? document.getElementById('hide-boards') : boardsButton).focus();
}
goalsToggle.addEventListener('click', () => {
  goalsDrawer.classList.toggle('open');
});
boardsButton.addEventListener('click', () => openBoards(true));
document.getElementById('hide-boards').addEventListener('click', () => openBoards(false));
boardsView.addEventListener('keydown', (e) => { if (e.key === 'Escape') openBoards(false); });

// Turns the colours of the board's own picture, so the artwork stays
const boardHue = { value: 0 };
const boardColor = (board) => `hsl(${(345 + board.hue) % 360} 78% 48%)`;
function paintBoard() {
  boardHue.value = THREE.MathUtils.degToRad(boardInUse().hue);
  hud.style.setProperty('--board', boardColor(boardInUse())); // the Hype bar is the board being ridden
}
function makeBoardPaintable(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.boardHue = boardHue;
    shader.fragmentShader = `uniform float boardHue;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 axis = vec3(0.57735);
      vec3 base = diffuseColor.rgb;
      diffuseColor.rgb = max(vec3(0.0), base * cos(boardHue) + cross(axis, base) * sin(boardHue) + axis * dot(axis, base) * (1.0 - cos(boardHue)));`);
  };
}

// "Backflip +400" shows as the name with the points underneath
function setCallout(text) {
  const [name, points] = text.startsWith('+') ? ['', text] : text.split(/ (?=\+\d+$)/);
  const label = document.createElement('span');
  label.textContent = name;
  callout.replaceChildren(label);
  if (points) {
    const extra = document.createElement('b');
    extra.textContent = points;
    callout.append(' ', extra);
  }
}
function announce(text, { queue = false } = {}) {
  // One text layer at a time: while her subtitle is up, a scored trick
  // name waits its turn instead of stacking behind her line or vanishing
  if (!subtitle.hidden && !/^\+\d+$/.test(text)) {
    if (queue) pendingCallout = text;
    return;
  }
  setCallout(text);
  callout.classList.remove('show', 'hold');
  void callout.offsetWidth; // restarts the animation
  callout.classList.add('show');
}
// Ground tricks tick their points up live while held, so a coffin slide
// on the flat street visibly pays before she even lets go
function announceLive(text) {
  if (!subtitle.hidden) return;
  setCallout(text);
  callout.classList.remove('show');
  callout.classList.add('hold');
}

// ---------- Tips for the first runs ----------
const touch = window.matchMedia('(pointer: coarse)').matches;
// Landscape is the full street view, but portrait still plays: a small
// dismissible nudge on portrait phones, remembered for the session,
// never blocking Start or the run.
const portraitPhone = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
let rotateTipDismissed = false;
try { rotateTipDismissed = sessionStorage.getItem('rotate-tip-dismissed') === '1'; } catch { /* private mode */ }
function updateRotateTip() {
  rotateTip.hidden = rotateTipDismissed || playing || !portraitPhone.matches;
}
rotateTipClose.addEventListener('click', () => {
  rotateTipDismissed = true;
  try { sessionStorage.setItem('rotate-tip-dismissed', '1'); } catch { /* private mode */ }
  rotateTip.hidden = true;
});
portraitPhone.addEventListener?.('change', updateRotateTip);
window.addEventListener('resize', updateRotateTip);
updateRotateTip();
const TIPS = [
  [[4, touch ? 'Hold the left or right side to steer' : 'Steer with the left and right arrows'], [34, touch ? 'Tap Jump to jump' : 'Press Space to jump']],
  [[4, touch ? 'In the air, hold Flip, then let go to land' : 'In the air, hold the up arrow to flip. Let go to land'], [90, 'Steer into a blue rail to slide it']],
  [[4, touch ? 'Drag down while steering for a coffin slide' : 'Hold the down arrow for a coffin slide'], [90, 'On a rail, steer left or right for a boardslide']],
];
let tips = [];
function showTips() {
  if (tips.length && distance >= tips[0][0]) tell(tips.shift()[1]);
}

function setPaused(value) {
  if (!playing || paused === value) return;
  paused = value;
  sound.pauseSound(value);
  if (value) showPanel('Catching her breath.', 'Take a second, Bertie. Doris can wait.', 'Resume', totalScore(), 'pause');
  else hidePanel();
}

function start() {
  if (!ready) return;
  // Someone mashing jump as they crash should still see their score
  if (performance.now() - panelShownAt < 350) return;
  sound.unlockSound();
  sound.setMusicScene('run');
  if (paused) {
    setPaused(false);
    return;
  }
  distance = 0;
  speed = 14;
  lean = 0;
  trickPoints = 0;
  combo = 0;
  comboTime = 0;
  air = null;
  groundTrick = null;
  grind = null;
  grindTurn = 0;
  steerLock = false;
  tips = [...(TIPS[progress.runs] ?? [])];
  sinceLanding = 9;
  sinceCrash = 9;
  sinceStart = 0;
  hasCrashed = false;
  finished = false;
  arrival = null;
  timeLeft = START_CLOCK;
  clockBonusFlash = 0;
  lastTickSec = 6;
  stumbles = 0;
  padBoost = 0;
  bingoMask = 0;
  lowTimeWarned = false;
  nearHallWarned = false;
  recoverTime = 0;
  // Clear any leftover callout banner from the previous run
  callout.classList.remove('show');
  callout.replaceChildren();
  // Snapshot the sweeping aerial vista camera so launch dives smoothly down behind the rider!
  launchFromPos.copy(camera.position);
  launchFromLook.set(0, 1.8, -32);
  launchFromFov = camera.fov;
  runTime = 0;
  leftoverSpin = 0;
  leftoverFlip = 0;
  jumpWish = 0;
  shake = 0;
  landed = [];
  trail.length = 0;
  rider.position.x = 0;
  cameraX = 0;
  cameraLead = 0;
  cameraLookOffset = 0;
  cameraHeight = groundHeight(0, 0); // start at crest height, never swoop up from below the board
  openDay(progress);
  run = {};
  hype = 0;
  rush = 0;
  safeTime = 0;
  shield = Boolean(boardInUse().shield);
  sound.setRush(false);
  zoneNow = ZONES[0];
  storyTexts = [...STORY_TEXTS];
  layOutHill();
  startGate.reset();
  startGate.rattle();
  finishGate.reset();
  checkpoints.reset();
  boostPads.reset();
  hangBanner();
  animate('Idle');
  // Burst-out intro (shorter and shake-free in calm mode). The clock does
  // not drain and distance does not advance until she lands off the porch,
  // so the sequence costs the player nothing.
  introT = 0;
  introBurstAt = calm ? 0.3 : 0.45;
  introLandAt = calm ? 1.0 : 1.45;
  introSwoopAt = calm ? 1.55 : 2.0; // behind her sooner, so steering reads from touchdown
  introBurstDone = false;
  speed = 0;
  // Just inside her own front doorway, door-board under her feet
  rider.position.set(0, groundHeight(0, 0), 5.7);
  riderHeight = groundHeight(0, 0) + 2.1;
  rider.visible = false; // still inside the house
  playing = true;
  rotateTip.hidden = true;
  hidePanel();
  showScore();
  // Her opening line, spoken and subtitled. This runs inside the Start /
  // Ride Again click, so the browser lets her voice through; the door
  // bursts a beat later while she is still declaring it.
  sound.resetVoice();
  bertieSays('opening', { priority: 3, force: true });
}

function layOutHill() {
  items.reset();
  resetRamps();
  rails.reset(0, dressRail);
  rails.update(0, 0, dressRail);
  items.update(0, { distance, x: 0, y: 0, reach: 0, playing: false });
  resetTrees();
}

// Bertie does not stop for anything: hitting a tree or botching a landing NEVER kicks you out —
// it just causes a quick stumble & speed loss while keeping steering responsive!
function takeHit(reason, tree = null) {
  stumbles += 1;
  air = null;
  groundTrick = null;
  grind = null;
  grabHeld = false;
  combo = 0;
  comboTime = 0;
  hype = Math.max(0, hype - 18);
  recoverTime = 0.34;
  safeTime = 1.5;
  speed = Math.max(10.5, speed * 0.66);
  shake = 0.55;
  freeze = 0.04;
  leftoverSpin = 0;
  leftoverFlip = 0;
  if (tree) placeTree(tree, tree.position.z - TREE_RANGE);
  emitBurst(110, WHITE, 2.5);
  effects.crash(rider.position.x, riderHeight);
  sound.play.hurt();
  const stumbleLine = bertieSays('stumble', { flavor: true, priority: 1 });
  if (!stumbleLine.spoken) announce(say('stumble')); // subtitle carries it when voiced
  showScore();
}

// Glide Bertie through the hall doors to a stop inside, before the tables,
// hold on the room (regulars, Doris, Henderson) for a beat, then panel.
function beginArrival(kind, showEndingPanel) {
  const remaining = Math.max(0, HALL_STOP_DISTANCE - distance);
  arrival = {
    kind,
    t: 0,
    // A short hop through the doors on a finish; a longer auto-glide if the
    // clock ran out further down the street. Either way she stops inside.
    dur: kind === 'win' ? 1.35 : THREE.MathUtils.clamp(remaining / 16, 1.35, 7),
    from: distance,
    to: HALL_STOP_DISTANCE,
    fromX: rider.position.x,
    toX: THREE.MathUtils.clamp(rider.position.x, -4, 4), // centre aisle, clear of the tables
    stopped: false,
    entrySaid: false,
    endingSaid: false,
    revealT: 0,
    panelShown: false,
    showPanel: showEndingPanel,
  };
  jumpButton.hidden = true;
  pauseButton.hidden = true;
}

function finishRun() {
  if (finished) return;
  finished = true;
  playing = false;
  finishGate.arrive();
  air = null;
  groundTrick = null;
  grind = null;
  recoverTime = 0;
  const timeBonusPts = Math.round(Math.max(0, timeLeft) * 25);
  trickPoints += timeBonusPts;
  const finishBonus = stumbles === 0 ? 45 : timeLeft >= 12 ? 35 : 25;
  run.crystals = (run.crystals ?? 0) + finishBonus;
  const score = totalScore();
  const isBest = score > progress.best;
  const picked = run.crystals;
  const prevBestTime = progress.bestTime;
  const isFastest = !prevBestTime || runTime < prevBestTime;
  celebrate(bankRun(progress, { ...run, score, distance: FINISH_DISTANCE, finished: true, time: runTime }));
  run = {};
  saveProgress(progress);
  rush = 0;
  padBoost = 0;
  document.body.classList.remove('fast');
  hype = 0;
  shield = false;
  sound.setRush(false);
  lastRide = { reason: 'finish', score, distance: FINISH_DISTANCE, time: runTime, timeLeft, stumbles, landed };
  emitBurst(220, GOLD, 4.4);
  effects.trick(rider.position.x, riderHeight, 4);
  sound.play.finish();
  announce('BINGO HALL!');
  showScore();

  const medal = stumbles === 0 ? 'Gold · Clean Run'
    : timeLeft >= 12 ? 'Gold Medal'
    : timeLeft >= 5 ? 'Silver Medal'
    : 'Bronze Medal';

  beginArrival('win', () => {
    const timeNote = isFastest ? 'New fastest arrival!' : `Best: ${formatTime(progress.bestTime)}.`;
    showPanel(
      ENDINGS.win.heading,
      `${ENDINGS.win.story} (${formatTime(runTime)} · ${timeNote} +${finishBonus} bingo balls.)`,
      'Ride again',
      score,
      'finish',
      medal,
    );
  });
}

function timeUp() {
  playing = false;
  // Late, not lost: she still rides in and stops inside the hall
  finished = true;
  finishGate.arrive();
  timeLeft = 0;
  recoverTime = 0;
  const score = totalScore();
  const isBest = score > progress.best;
  const picked = run.crystals ?? 0;
  celebrate(bankRun(progress, { ...run, score, distance }));
  run = {};
  saveProgress(progress);
  rush = 0;
  padBoost = 0;
  document.body.classList.remove('fast');
  hype = 0;
  shield = false;
  sound.setRush(false);
  lastRide = { reason: 'time', score, distance: Math.floor(distance), time: runTime, stumbles, landed };
  air = null;
  groundTrick = null;
  grind = null;
  combo = 0;
  comboTime = 0;
  sound.play.finish();
  announce('BINGO!');
  showScore();
  beginArrival('late', () => {
    const against = isBest ? 'New best score!' : `Best: ${progress.best.toLocaleString()} pts.`;
    showPanel(ENDINGS.late.heading, `${ENDINGS.late.story} (${picked} bingo balls · ${against})`, 'Ride again', score, 'finish', 'Late Entrance');
  });
}

// ---------- Jumps and tricks ----------
function rideSpeed(metres) {
  // The high crest gives her a fast opening drop into the city; the bonus
  // fades as the street levels out, so overall balance barely moves.
  const hillBonus = 3 * Math.max(0, 1 - metres / 240);
  return 14 + Math.min(metres / 40, 16) + hillBonus;
}
function rampLift(pace) { return 7.2 + (pace - 14) * 0.15; }

function launch(fromRamp, boosted) {
  // Nothing launches her in the hall approach — no jump, ramp lip, rail
  // exit, coffin pop or boost can send her over the Bingo Hall
  if (inHallApproach()) { jumpWish = 0; return false; }
  const ramp = fromRamp ? rampLift(speed) : 0;
  // Kicking out of a coffin slide throws the rider into a backflip. Popping off the nose adds height.
  const coffin = groundTrick?.kind === 'coffin' && groundTrick.time > 0.35;
  const pop = groundTrick?.kind === 'press' && groundTrick.time > 0.2 ? 0.9 : 0;
  endGroundTrick();
  slideLock = readSlide() !== null; // a key held for a slide must be let go before it can flip the rider
  air = {
    velocity: (fromRamp ? ramp + (boosted ? 1.8 : 0) : 7.6) + pop + (boardInUse().pop ?? 0) + (coffin && !fromRamp ? 0.6 : 0),
    spin: 0, flip: 0, grab: 0, time: 0, big: fromRamp, coffin, kick: coffin,
  };
  jumpWish = 0;
  if (fromRamp) effects.takeOff(rider.position.x, riderHeight);
  sound.play.jump(fromRamp);
  return true;
}

function startGroundTrick(kind, dt) {
  if (groundTrick?.kind !== kind) {
    endGroundTrick();
    if (kind) groundTrick = { kind, time: 0 };
  }
  if (groundTrick) {
    groundTrick.time += dt;
    const points = scoreGroundTrick(groundTrick.kind, groundTrick.time);
    if (points && points !== groundTrick.shown) {
      groundTrick.shown = points;
      announceLive(`${GROUND_TRICKS[groundTrick.kind]} +${points}`);
    }
  }
}

function endGroundTrick() {
  if (!groundTrick) return;
  const points = scoreGroundTrick(groundTrick.kind, groundTrick.time);
  if (points) {
    const total = addPoints(points);
    addHype(points / 10);
    landed.push(GROUND_TRICKS[groundTrick.kind]);
    announce(`${GROUND_TRICKS[groundTrick.kind]} +${total}`, { queue: true });
    count(groundTrick.kind === 'coffin' ? 'coffins' : 'presses');
  }
  groundTrick = null;
}

// ---------- Rails ----------
function startGrind(rail) {
  endGroundTrick();
  grind = { rail, metres: 0, sideways: 0 };
  jumpWish = 0;
  sound.play.rail();
}

function updateGrind(dt, steer) {
  const { rail } = grind;
  const metres = speed * dt;
  grind.metres += metres;
  if (steer) {
    grind.sideways += metres;
    grind.side = steer;
  }
  rider.position.x = THREE.MathUtils.lerp(rider.position.x, rail.x, 1 - Math.exp(-16 * dt));
  riderHeight = THREE.MathUtils.lerp(riderHeight, rails.heightAt(rail, -distance), 1 - Math.exp(-22 * dt));
  lean = 0;
  animate('Idle');
  emit(Math.random() < dt * 60 ? 2 : 0, GOLD, () => [spread(0.3), 0.05, 0.3, spread(2), 0.5 + Math.random(), 2 + Math.random() * 3]);
  const jumped = jumpWish > 0;
  if (jumped || -distance <= rail.along - rail.length) endGrind(jumped, steer);
}

function endGrind(jumped, steer) {
  const trick = scoreRail(grind.metres, grind.sideways > grind.metres * 0.4);
  grind = null;
  steerLock = steer !== 0;
  const launched = launch(false); // blocked in the hall approach: she just rolls off
  if (launched && !jumped) air.velocity = 1.6;
  if (!trick.points) return;
  const points = addTrick(trick.name, trick.points);
  count('rails');
  if (trick.name === 'Boardslide') count('boardslides');
  sound.play.trick(combo);
  bertieSays('trick', { flavor: true, priority: 1 });
  announce(`${trick.name} +${points}`, { queue: true });
}

// Scores a trick with the combo it belongs to, and rewards bonus race time!
function addTrick(name, base) {
  combo = Math.min(MAX_COMBO, comboTime > 0 ? combo + 1 : 1);
  comboTime = COMBO_SECONDS;
  const points = addPoints(base * combo);
  const bonusSec = Math.min(1.5, 0.75 + (combo - 1) * 0.25);
  addTime(bonusSec);
  if (rush > 0) rush = Math.min(RUSH_MAX, rush + 2.5); // keep landing tricks to keep the rush alive
  addHype(base / 14 + 4);
  run.combo = Math.max(run.combo ?? 0, combo);
  landed.push(name);
  return points;
}

// With no key held, finish the turn already started instead of leaving the rider stuck halfway
function settle(angle, step, turn) {
  const goal = Math.sign(angle) * Math.ceil(Math.abs(angle) / step - 0.35) * step;
  return angle + THREE.MathUtils.clamp(goal - angle, -turn, turn);
}

function updateAir(dt, steer) {
  if (inHallApproach()) {
    // An arc that started before the approach gets cancelled here: no more
    // rising, height capped well below the roofline, spin/flip settled so
    // she lands clean on the snow well before the doors — never over the hall
    air.velocity = Math.min(air.velocity, 0);
    air.kick = false;
    air.spin = Math.round(air.spin / Math.PI) * Math.PI;
    air.flip = Math.round(air.flip / (Math.PI * 2)) * Math.PI * 2;
    const ground = groundHeight(rider.position.x, -distance);
    riderHeight = Math.min(riderHeight, ground + HALL_MAX_AIR_HEIGHT);
    if (distance >= FINISH_DISTANCE - 25) {
      riderHeight = ground;
      land(ground);
      return;
    }
  }
  let flipInput = slideLock ? 0 : readFlip();
  if (flipInput) air.kick = false;
  if (air.kick) {
    flipInput = 1;
    if (air.flip > 5.4) air.kick = false;
  }
  air.time += dt;
  air.velocity -= GRAVITY * dt;
  riderHeight += air.velocity * dt;
  if (steer) air.spin -= steer * SPIN_SPEED * dt;
  else air.spin = settle(air.spin, Math.PI, 7.5 * dt);
  if (flipInput) air.flip += flipInput * FLIP_SPEED * dt;
  else air.flip = settle(air.flip, Math.PI * 2, 7.5 * dt);
  if (grabHeld) air.grab += dt;
  animate('Idle');
  if (inHallApproach()) {
    riderHeight = Math.min(riderHeight, groundHeight(rider.position.x, -distance) + HALL_MAX_AIR_HEIGHT);
  }

  const rail = air.velocity < 0 && rails.under(rider.position.x, -distance, 0.95);
  const top = rail && rails.heightAt(rail, -distance);
  if (rail && riderHeight <= top + 0.1) {
    land(top);
    if (playing) startGrind(rail);
    return;
  }
  const ground = groundHeight(rider.position.x, -distance);
  if (riderHeight <= ground && air.velocity < 0) land(ground);
}

function land(ground) {
  const jump = air;
  const force = Math.min(1, Math.abs(jump.velocity) / 12);
  riderHeight = ground;
  if (!isCleanLanding(jump)) {
    takeHit('landing');
    return;
  }
  air = null;
  grabHeld = false;
  sinceLanding = 0;
  cheering = false;
  slideLock = readSlide() !== null; // a flip key still held should not start a slide
  leftoverSpin = jump.spin - Math.round(jump.spin / (Math.PI * 2)) * Math.PI * 2;
  leftoverFlip = jump.flip - Math.round(jump.flip / (Math.PI * 2)) * Math.PI * 2;
  squash = force * 0.5;
  shake = Math.max(shake, jump.big ? 0.4 : 0.15);
  emitBurst(jump.big ? 130 : 40, WHITE, 1.5 + force * 2);
  effects.landing(rider.position.x, ground, jump.big ? force : force * 0.4);
  sound.play.land(force);

  const trick = scoreTrick(jump);
  if (!trick.points) return;
  cheering = trick.points >= 300;
  const points = addTrick(trick.name, trick.points);
  if (Math.round(Math.abs(jump.spin) / Math.PI)) count('spins');
  const flips = Math.abs(Math.round(jump.flip / (Math.PI * 2)));
  if (flips) count('flips', flips);
  if (jump.grab >= 0.15) count('methods');
  if (jump.coffin && jump.flip > 0 && jump.grab >= 0.15) count('signature');
  count('landings');
  bertieSays('trick', { flavor: true, priority: 1 });
  announce(`${trick.name} +${points}`, { queue: true });
  emitBurst(70, GOLD, 3);
  effects.trick(rider.position.x, ground, combo);
  sound.play.trick(combo);
}

// ---------- Input ----------
const keys = new Set();
const GAME_KEYS = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '];
let grabHeld = false;
let touchFlip = false;

function pressJump() {
  if (inHallApproach()) return; // no jumping over the Bingo Hall
  if (air) grabHeld = true;
  // A jump pressed during the door-burst intro fires as she lands
  jumpWish = sinceStart < introLandAt ? (introLandAt - sinceStart) + 0.13 : 0.13;
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  // Each quick press restarts the wait, so mashing jump never skips the score
  if (key === ' ' && !panel.hidden && performance.now() - panelShownAt < 350) panelShownAt = performance.now();
  if (!playing) return;
  if (key === 'p' || key === 'escape') {
    if (!e.repeat) setPaused(!paused);
    return;
  }
  if (paused) return;
  if (GAME_KEYS.includes(key)) e.preventDefault();
  if (key === ' ' && !e.repeat) pressJump();
  keys.add(key);
});
window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  keys.delete(key);
  if (key === ' ') grabHeld = false;
});

// Closing the tab in the middle of a run still keeps the crystals from it
window.addEventListener('pagehide', () => {
  if (!playing) return;
  bankRun(progress, { ...run, score: totalScore(), distance });
  run = {};
  saveProgress(progress);
});
// Another tab saved newer progress, so use that instead of overwriting it later
window.addEventListener('storage', (e) => {
  if (e.key !== 'powder-progress') return;
  Object.assign(progress, loadProgress());
  paintBoard();
  if (!playing) showGoals();
});

function releaseControls() {
  keys.clear();
  grabHeld = false;
  touchFlip = false;
  steerTouch = null;
}
window.addEventListener('blur', releaseControls);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releaseControls();
    setPaused(true);
  }
});

// One finger can steer while another uses the Jump button, so remember which finger is which
let steerTouch = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (steerTouch) return; // first steering finger keeps control
  steerTouch = { id: e.pointerId, side: e.clientX < window.innerWidth / 2 ? -1 : 1, from: e.clientY, drag: 0 };
});
window.addEventListener('pointermove', (e) => {
  if (steerTouch?.id !== e.pointerId) return;
  steerTouch.drag = e.clientY - steerTouch.from;
  // Sliding the finger across the middle steers the other way, with a small
  // dead zone so resting near center does not flicker between directions.
  const mid = window.innerWidth / 2;
  if (e.clientX < mid - 24) steerTouch.side = -1;
  else if (e.clientX > mid + 24) steerTouch.side = 1;
});
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (e) => {
    if (steerTouch?.id === e.pointerId) steerTouch = null;
  });
  jumpButton.addEventListener(type, () => { touchFlip = false; });
}
jumpButton.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (inHallApproach()) return; // no jumping over the Bingo Hall
  if (air) touchFlip = true;
  else jumpWish = sinceStart < introLandAt ? (introLandAt - sinceStart) + 0.13 : 0.13;
});

// First tap or key press anywhere unlocks sound, so the lo-fi mix is already
// playing gently on the title screen instead of only after Start.
for (const type of ['pointerdown', 'keydown']) {
  window.addEventListener(type, () => { if (!sound.isMuted()) sound.unlockSound(); }, { once: true });
}

startButton.addEventListener('click', start);
restartButton.addEventListener('click', () => {
  paused = false;
  sound.pauseSound(false);
  start();
});
pauseButton.addEventListener('click', () => setPaused(true));

function showSoundState() {
  soundButton.textContent = sound.isMuted() ? 'Sound off' : 'Sound on';
  soundButton.setAttribute('aria-pressed', String(!sound.isMuted()));
}
soundButton.addEventListener('click', () => {
  sound.setMuted(!sound.isMuted());
  if (!sound.isMuted()) sound.unlockSound();
  showSoundState();
  if (playing && !paused) soundButton.blur(); // so Space keeps jumping
});
showSoundState();

if (window.matchMedia('(pointer: coarse)').matches) {
  document.getElementById('help-steer').textContent = 'Hold the left or right side';
  document.getElementById('help-jump').textContent = 'Jump button';
  document.getElementById('help-flip').textContent = 'Hold the button again';
  document.getElementById('help-coffin').textContent = 'Drag down while steering';
  document.getElementById('help-press').textContent = 'Drag up while steering';
  document.getElementById('help-grab').previousElementSibling.remove();
  document.getElementById('help-grab').remove();
}

function readSteer() {
  if (keys.has('arrowleft') || keys.has('a')) return -1;
  if (keys.has('arrowright') || keys.has('d')) return 1;
  return steerTouch?.side ?? 0;
}

// Down lies back into a coffin slide, up leans on the nose. On a phone, drag the steering finger down or up.
function readSlide() {
  if (keys.has('arrowdown') || keys.has('s') || steerTouch?.drag > 45) return 'coffin';
  if (keys.has('arrowup') || keys.has('w') || steerTouch?.drag < -45) return 'press';
  return null;
}

function readFlip() {
  if (keys.has('arrowup') || keys.has('w') || touchFlip) return 1;
  if (keys.has('arrowdown') || keys.has('s')) return -1;
  return 0;
}

let baseFov = 60;
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  baseFov = camera.aspect < 1 ? 72 : 60;
  camera.fov = baseFov;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

// ---------- Main loop ----------
// If frames take too long, draw fewer pixels. Gaps over 200 ms mean a hidden tab, so skip those.
let slowTime = 0;
let slowFrames = 0;
function adjustQuality(ms) {
  if (ms > 200) return;
  slowTime += ms;
  slowFrames += 1;
  if (slowFrames < 45) return;
  if (slowTime / slowFrames > 20 && pixelRatio > 0.75) {
    pixelRatio = Math.max(0.75, pixelRatio * 0.85);
    renderer.setPixelRatio(pixelRatio);
  }
  slowTime = 0;
  slowFrames = 0;
}

// Move the game on by dt seconds
function step(dt) {
  const ease = 1 - Math.exp(-9 * dt);
  const x = rider.position.x;
  let steer = 0;

  if (playing && introT < introLandAt) {
    // Door-burst intro: clock frozen, distance held at the porch, steering
    // already nudges her line so she lands where the player is aiming.
    introT += dt;
    steer = readSteer();
    if (!introBurstDone && introT >= introBurstAt) {
      introBurstDone = true;
      startGate.burst();
      sound.play.doorBurst();
      shake = calm ? 0 : 0.75;
      rider.visible = true;
      emitBurst(90, WHITE, 3.2);
      // (zone toast skipped here: the subtitle already carries this beat)
      // No callout here: her opening subtitle owns this beat
    }
    const xLimit = introBurstDone ? 3.4 : 1.1;
    rider.position.x = THREE.MathUtils.clamp(
      rider.position.x + steer * dt * (introBurstDone ? 7.5 : 4), -xLimit, xLimit,
    );
    const u = THREE.MathUtils.clamp((introT - introBurstAt) / (introLandAt - introBurstAt), 0, 1);
    // Emerge through the doorway first (readable, facing the camera), then
    // accelerate off the porch: slow at the threshold, fast down the ramp.
    const emerge = u ** 1.45;
    rider.position.z = THREE.MathUtils.lerp(5.7, 0, emerge);
    riderHeight = groundHeight(rider.position.x, 0)
      + THREE.MathUtils.lerp(2.1, 0, u) + Math.sin(u * Math.PI) * 0.85;
    speed = 0;
    animate('Idle');
    if (introT >= introLandAt) {
      // Touchdown: clock starts, full controls live, speed ramps up the drop.
      // Subtitle stays up until Bertie's voice clip finishes (~3.4s).
      rider.position.z = 0;
      riderHeight = groundHeight(rider.position.x, 0);
      emitBurst(50, WHITE, 2.2);
      sound.play.land(0.4);
    }
  } else if (playing) {
    runTime += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    clockBonusFlash = Math.max(0, clockBonusFlash - dt);
    if (timeLeft <= 10 && !lowTimeWarned) {
      lowTimeWarned = true;
      bertieSays('lowtime');
    }
    if (distance >= FINISH_DISTANCE - 180 && !nearHallWarned) {
      nearHallWarned = true;
      bertieSays('nearhall');
    }
    if (storyTexts.length && distance >= storyTexts[0][0]) {
      tell(storyTexts.shift()[1]);
    }
    if (timeLeft <= 5 && timeLeft > 0) {
      const sec = Math.ceil(timeLeft);
      if (sec < lastTickSec) { lastTickSec = sec; sound.play.tick(); }
    } else if (timeLeft > 5) {
      lastTickSec = 6;
    }
    // Always keep steering active — never lock the player out after a hit!
    steer = readSteer();
    if (readSlide() === null) slideLock = false;
    if (!steer) steerLock = false;
    if (inHallApproach()) padBoost = 0; // boost cannot carry her over the hall either
    if (recoverTime > 0) {
      recoverTime = Math.max(0, recoverTime - dt);
      speed = THREE.MathUtils.lerp(speed, rideSpeed(distance), 1 - Math.exp(-5 * dt));
    } else {
      padBoost = Math.max(0, padBoost - dt);
      const launchRamp = Math.min(1, 0.62 + Math.max(0, sinceStart - introLandAt) * 0.55);
      speed = rideSpeed(distance) * launchRamp + (rush > 0 ? 4 : 0) + (padBoost > 0 ? 6.5 : 0);
    }
    const turboActive = rush > 0 || padBoost > 0;
    document.body.classList.toggle('fast', turboActive || speed > 26);
    trailMesh.material.color.set(turboActive ? '#ffd23f' : '#8fa9c6');
    trailMesh.material.opacity = turboActive ? 0.72 : 0.5;
    if (padBoost > 0) {
      emit(Math.random() < dt * 75 ? 1 : 0, ICE, () => [(Math.random() - 0.5) * 0.5, 0.12, 0.5, (Math.random() - 0.5) * 1.8, 0.5 + Math.random(), 5]);
    }
    if (rush > 0) {
      rush = Math.max(0, rush - dt);
      emit(Math.random() < dt * 90 ? 1 : 0, GOLD, () => [(Math.random() - 0.5) * 0.6, 0.15, 0.6, (Math.random() - 0.5) * 2, 0.6 + Math.random() * 1.5, 5]);
      if (!rush) sound.setRush(false);
    }
    safeTime = Math.max(0, safeTime - dt);
    chainTime = Math.max(0, chainTime - dt);
    const before = rampProgress(x, -distance);
    distance += speed * dt;
    if (distance >= FINISH_DISTANCE) {
      distance = FINISH_DISTANCE;
      finishRun();
    } else if (timeLeft <= 0) {
      timeUp();
    }
    // Carve smoothly between the picket fences and snowbanks edging the street
    const grip = groundTrick?.kind === 'coffin' ? 0.6 : 1; // harder to steer lying down
    // The street bends: if she does not steer into the curve she drifts
    // toward the outside snowbank. Forgiving — the bank nudges her back
    // and scrubs a little speed, it never crashes her.
    const onRamp = rampProgress(x, -distance) !== null;
    const drift = -curveSlope(distance) * speed * 0.42 * (onRamp ? 0.2 : 1);
    let nextX = x + (lean * STEER_SPEED * grip + drift) * dt;
    // Lip funnel: lined up roughly with a ramp ahead, her board tracks the lip
    // instead of sliding past it while the street turns under her.
    if (!air && !grind) {
      for (const ramp of ramps) {
        const ahead = -ramp.along - distance;
        if (ahead > 0 && ahead < 20 && Math.abs(nextX - ramp.x) < RAMP.width / 2 + 1.6) {
          nextX = THREE.MathUtils.lerp(nextX, ramp.x, 1 - Math.exp(-2.4 * dt));
        }
      }
    }
    if (Math.abs(nextX) > BOUNDARY) {
      const side = Math.sign(nextX);
      nextX = side * BOUNDARY;
      // Soft snowbank deflection burst when banking off the edge of the street
      if (Math.sign(lean) === side) {
        lean *= 0.45;
        emit(4, WHITE, () => [side * 0.3, 0.25, 0.2, -side * (1.8 + Math.random() * 2), 1 + Math.random() * 1.4, 2]);
      }
    }
    // Funnel gently toward the hall doors on the final approach, so she
    // always arrives through the opening, never through a wing wall
    if (distance > FINISH_DISTANCE - 70) {
      nextX = THREE.MathUtils.lerp(nextX, THREE.MathUtils.clamp(nextX, -7, 7), 1 - Math.exp(-1.1 * dt));
    }
    rider.position.x = nextX;
    comboTime = Math.max(0, comboTime - dt);
    if (!comboTime) combo = 0;
    jumpWish = Math.max(0, jumpWish - dt);

    if (!playing) {
      // Crossed finish line this step
      riderHeight = rideGroundHeight(rider.position.x, distance);
    } else if (recoverTime > 0) {
      riderHeight = rideGroundHeight(rider.position.x, distance);
      animate('Idle');
    } else if (grind) {
      updateGrind(dt, steer);
    } else if (air) {
      updateAir(dt, steerLock ? 0 : steer);
    } else {
      const now = rampProgress(rider.position.x, -distance);
      const leftLip = before !== null && before > 0.3 && now === null;
      if (leftLip) launch(true, rampBoost);
      else if (jumpWish && now === null) launch(false);
      if (jumpWish && now !== null) rampBoost = true; // jumping on a ramp adds height at the lip
      if (now === null) rampBoost = false;
      if (!air) riderHeight = rideGroundHeight(rider.position.x, distance);
      const rail = !air && rails.under(rider.position.x, -distance, 0.6);
      if (rail) startGrind(rail);
      else if (!air) startGroundTrick(slideLock ? null : readSlide(), dt);
      animate(steer < 0 ? 'Turn_Left' : steer > 0 ? 'Turn_Right' : 'Idle');
      sprayDebt += dt * (steer ? 420 + 900 * lean * lean : 160);
      emitSpray(Math.floor(sprayDebt), steer);
      sprayDebt %= 1;
      cloudDebt += dt * (groundTrick?.kind === 'coffin' ? 30 : Math.abs(lean) * 34);
      if (cloudDebt > 1) {
        cloudDebt = 0;
        effects.carve(rider.position.x, riderHeight, groundTrick?.kind === 'coffin' ? Math.random() * 2 - 1 : Math.sign(lean), speed);
      }
    }
  } else if (arrival && !arrival.panelShown) {
    // Through the doors and to a stop inside the hall — capped, always.
    if (!arrival.stopped) {
      arrival.t += dt;
      const u = THREE.MathUtils.clamp(arrival.t / arrival.dur, 0, 1);
      const glide = arrival.kind === 'win' || arrival.to - arrival.from < 30
        ? 1 - (1 - u) ** 3 // ease-out: fast through the doors, gentle stop
        : u * u * (3 - 2 * u); // longer late glide: smooth in and out
      const before = distance;
      distance = Math.min(HALL_STOP_DISTANCE, THREE.MathUtils.lerp(arrival.from, arrival.to, glide));
      if (!arrival.entrySaid && distance >= FINISH_DISTANCE + 3) {
        arrival.entrySaid = true;
        bertieSays('hallentry', { priority: 3, force: true });
      }
      speed = dt > 0 ? Math.max(0, (distance - before) / dt) : 0;
      rider.position.x = THREE.MathUtils.lerp(arrival.fromX, arrival.toX, glide);
      riderHeight = rideGroundHeight(rider.position.x, distance);
      if (u >= 1) {
        arrival.stopped = true;
        distance = HALL_STOP_DISTANCE;
        speed = 0;
        rider.position.x = arrival.toX;
        // Clear the HUD away so the room — tables, regulars, Doris,
        // Henderson — is what she (and the player) is looking at
        hud.hidden = true;
        // No toast here: her hall-entry line owns this beat
      }
    } else {
      // Stopped inside: hold on the interior before the panel arrives
      distance = HALL_STOP_DISTANCE;
      speed = 0;
      riderHeight = rideGroundHeight(rider.position.x, distance);
      arrival.revealT += dt;
      if (!arrival.endingSaid && arrival.revealT >= 1.5) {
        arrival.endingSaid = true;
        bertieSays(arrival.kind === 'win' ? 'win' : 'late', { priority: 3 });
      }
      if (arrival.revealT >= 3.6) {
        arrival.panelShown = true;
        arrival.showPanel();
      }
    }
  } else {
    speed *= Math.exp(-4 * dt);
    distance += speed * dt;
    if (finished) distance = Math.min(distance, HALL_STOP_DISTANCE); // never past the hall
    riderHeight = THREE.MathUtils.lerp(riderHeight, rideGroundHeight(x, distance), ease);
  }

  for (const tree of trees) {
    tree.position.z += speed * dt;
    const { z } = tree.position;
    if (playing && z > -2 && !tree.userData.passed) {
      // Treat the tree as a cone: wide at the bottom, narrow at the top, so a high jump can clear it
      const { height, radius } = tree.userData.batch.userData;
      const clearance = riderHeight - hillHeight(rider.position.x, -distance);
      const narrowing = Math.max(0, 1 - clearance / (height * tree.scale.y));
      const reach = radius * tree.scale.x * 0.8 * narrowing;
      const gap = Math.abs(tree.position.x - rider.position.x);
      if (narrowing && Math.hypot(gap, z) < reach + 0.15) {
        if (shield) smashTree(tree);
        else if (safeTime > 0) placeTree(tree, tree.position.z - TREE_RANGE);
        else takeHit('tree', tree);
      } else if (z >= 1) {
        tree.userData.passed = true;
        if (gap < reach + 0.8 && !air) {
          addHype(6);
          announce(`Close call +${addPoints(25)}`);
          sound.play.closeCall();
        }
      }
    }
    if (z > 10) placeTree(tree, z - TREE_RANGE);
  }
  moveRamps();
  rails.update(distance, rider.position.x, dressRail);
  startGate.update(dt, distance);
  checkpoints.update(distance, (at) => {
    if (!playing) return;
    addTime(CHECKPOINT_BONUS);
    emitBurst(90, ICE, 3.2);
    sound.play.checkpoint();
    // Her voiced thanks is the message; the +12s clock pop shows the bonus
    bertieSays(at < 600 ? 'checkpoint1' : 'checkpoint2');
  }, dt);
  finishGate.update(distance, dt);
  scenery.update(dt, distance);
  boostPads.update(dt, {
    distance,
    riderX: rider.position.x,
    airborne: Boolean(air),
    playing,
    finishDistance: FINISH_DISTANCE,
    onBoost() {
      padBoost = 1.7;
      addHype(12);
      addTime(1);
      addPoints(60);
      emitBurst(55, GOLD, 2.8);
      effects.takeOff(rider.position.x, riderHeight);
      sound.play.padBoost();
      announce('Speed Boost +1s');
    },
  });
  moveBanner();
  if (playing) showTips();
  updateZone(dt);
  items.update(dt, {
    distance, playing, collect, x: rider.position.x, y: riderHeight + 0.8,
    reach: rush > 0 || boardInUse().magnet ? 4.2 : 1.35,
  });

  // In the air the arrows spin the rider, so steering eases off
  grindTurn = THREE.MathUtils.lerp(grindTurn, grind ? -steer * Math.PI / 2 : 0, 1 - Math.exp(-14 * dt));
  lean = THREE.MathUtils.lerp(lean, air || grind ? 0 : steer, 1 - Math.exp(-(air ? 1.4 : Math.abs(steer) > Math.abs(lean) ? 5.2 : 4.0) * dt));
  squash = Math.max(0, squash - dt * 4);
  poseRider(ease);
  updateTrail();
  updateSpray(dt);
  updateFlakes(dt);
  effects.update(dt, speed, camera, renderer.domElement.height);
  sinceLanding += dt;
  sinceCrash += dt;
  sinceStart += dt;
  carveTime = Math.abs(lean) > 0.6 ? carveTime + dt : 0;
  // Sleek protective glow ring at snow level while safeTime > 0 (rider stays 100% solid, zero flicker!)
  rider.visible = playing ? introBurstDone : (finished || hasCrashed);
  body.visible = true;
  safeAura.visible = playing && safeTime > 0;
  if (safeAura.visible) {
    const pulse = 0.65 + Math.sin(performance.now() * 0.016) * 0.25;
    safeAuraMat.opacity = Math.min(1, safeTime) * 0.65 * pulse;
    safeAura.scale.setScalar(0.95 + Math.sin(performance.now() * 0.012) * 0.08);
  }
  poser.before();
  mixer.update(dt);
  const [pose, quickness] = choosePose(steer);
  poser.after(pose, dt, quickness);
  riderStyle?.update(dt, { speed: playing ? speed : 0, lean, airborne: Boolean(air), crashing: hasCrashed && !playing });
}

// Picks the body shape for this moment, and how quickly to get into it
function choosePose(steer) {
  if (!playing) {
    // Still gliding in through the doors: ride pose until she stops inside
    if (arrival && !arrival.stopped) return [POSES.ride, 8];
    // Victory celebration inside the Bingo Hall, seat reclaimed!
    if (finished) return [moveAt('cheer', (performance.now() * 0.001) % 2.4, { hipU: 14 }, 1), 10];
    // Before the run starts she is inside the house, behind the shut door
    if (!hasCrashed) return [POSES.gateReady, 12];
    // After losing the final heart: brief balance-loss flail, then settle cleanly into a realistic seated wipeout
    if (sinceCrash < 0.26) {
      const t = sinceCrash / 0.26;
      const flail = moveAt('flail', 1.4 + sinceCrash * 3.5, { hipU: THREE.MathUtils.lerp(12, 6, t) });
      return [mixPoses(POSES.ride, flail, 0.75), 14];
    }
    return [POSES.crash, 9];
  }
  // Quick athletic stumble brace (just 0.34s) while keeping steering live
  if (recoverTime > 0) return [moveAt('flail', 1.5, { hipU: 11, lean: 24 }, 0.55), 16];
  // Bursting through the door: upright and readable as she emerges, then
  // the explosive launch crouch as she leaves the porch
  if (sinceStart < introLandAt && !air && !grind) return [POSES.ride, 12];
  if (sinceStart < introLandAt + 0.3 && !air && !grind) return [POSES.gatePull, 12];
  if (air) {
    const ground = groundHeight(rider.position.x, -distance);
    if (grabHeld) return [POSES.method, 11];
    if (air.velocity < 0 && riderHeight - ground < 1.1) return [{ hipU: 17, lean: 18, headTurn: 60 }, 12]; // legs reach for the snow
    // Head and shoulders lead a spin
    return [{ ...POSES.tuck, twist: 12 + steer * 35, headTurn: 55 + steer * 40 }, 9];
  }
  if (grind) return [POSES.rail, 14];
  if (groundTrick) return [POSES[groundTrick.kind], groundTrick.kind === 'coffin' ? 9 : 8];
  if (sinceLanding < 0.4) return [moveAt('land', 0.4 + sinceLanding * 1.2, { twist: 15 }, 0.8), 18];
  if (cheering && sinceLanding < 1.5 && Math.abs(steer) < 0.5) return [moveAt('cheer', sinceLanding + 0.5, { hipU: 14 }, 1), 14];
  const depth = THREE.MathUtils.smoothstep(Math.abs(lean), 0.15, 0.95);
  if (depth > 0.02) return [mixPoses(POSES.ride, lean < 0 ? POSES.toeCarve : POSES.heelCarve, depth), 7];
  return [null, 6];
}

let rampBoost = false;

function poseRider(ease) {
  const { x } = rider.position;
  const along = -distance;
  const u = air ? null : rampProgress(x, along);
  let pitch = 0;
  if (!air && distance < FINISH_DISTANCE - 4) pitch = -Math.atan((hillHeight(x, along + 0.6) - hillHeight(x, along - 0.6)) / 1.2);
  if (u !== null) pitch += Math.atan((RAMP.height * 1.6 * u ** 0.6) / RAMP.length);
  rider.position.y = riderHeight;
  rider.rotation.x = THREE.MathUtils.lerp(rider.rotation.x, pitch, ease);
  // During the burst she turns her face/body toward the front camera so we
  // SEE her come out of the house; the turn unwinds as the camera swoops
  // behind her. Stopped inside the hall she turns toward Doris's table.
  let storyYaw = 0;
  if (playing && sinceStart < introSwoopAt) {
    const unwind = THREE.MathUtils.clamp(
      (sinceStart - introLandAt) / Math.max(0.01, introSwoopAt - introLandAt), 0, 1,
    );
    storyYaw = -0.85 * (1 - unwind);
  } else if (arrival?.stopped) {
    storyYaw = 0.55;
  }
  rider.rotation.y = -lean * 0.55 + storyYaw + (playing ? Math.atan(curveSlope(distance)) : 0);
  rider.rotation.z = -lean * 0.36;
  // Rotation order XYZ spins first, then flips head over heels down the hill
  leftoverSpin *= 1 - ease * 0.6;
  leftoverFlip *= 1 - ease;
  body.rotation.set(air ? air.flip : leftoverFlip, (air ? air.spin : leftoverSpin) + grindTurn, 0);
  body.scale.y = 1 - Math.sin(squash * Math.PI) * 0.16;

  const ground = rideGroundHeight(x, distance);
  blob.visible = Boolean(air);
  blob.position.set(x, ground + 0.06, 0);
  blob.scale.setScalar(1 / (1 + (riderHeight - ground) * 0.25));
}

let cameraHeight = 0;
let cameraX = 0;
let cameraLead = 0;
let cameraLookOffset = 0;
let shakeTime = 0;
function moveCamera(dt) {
  shake = Math.max(0, shake - dt * 1.6);
  shakeTime += dt * 30;
  const power = calm ? 0 : shake * shake * 0.35;
  // Track the SNOW under her (plus a little of any air), not her absolute
  // height: the crest is 9.5 m up, and scaling absolute height put the
  // camera down at board level for the whole opening drop.
  const snowY = groundHeight(rider.position.x, -distance);
  const airLift = THREE.MathUtils.clamp(riderHeight - snowY, 0, 2.5) * 0.35;
  cameraHeight = THREE.MathUtils.lerp(cameraHeight, snowY + airLift, 1 - Math.exp(-7 * dt));
  cameraX = THREE.MathUtils.lerp(cameraX, rider.position.x, 1 - Math.exp(-6 * dt));
  // Never let the rider get far from the middle, or a narrow phone screen cuts them off
  const lag = camera.aspect < 1 ? 0.35 : 1.6;
  cameraX = THREE.MathUtils.clamp(cameraX, rider.position.x - lag, rider.position.x + lag);
  const x = cameraX;
  // Shadows and falling snow travel with the rider
  sun.position.x = x - 22;
  sun.target.position.x = x;
  flakes.position.x = x;
  const chaseX = x + Math.sin(shakeTime * 1.7) * power;
  const chaseY = cameraHeight + 3.1 + Math.sin(shakeTime * 2.3) * power;
  const tightHeight = window.innerHeight <= 300 && camera.aspect >= 1;
  const chaseZ = camera.aspect < 1 ? 7.2 : tightHeight ? 5.7 : 5.05;
  cameraLead = THREE.MathUtils.lerp(cameraLead, lean * (camera.aspect < 1 ? 0.45 : 0.85), 1 - Math.exp(-3.5 * dt));
  // Look only a little way into the turn. Aiming 55 m ahead swung the
  // camera up to 7 m sideways in bends, pushing Bertie to the frame edge
  // and making it feel like the camera ran off to the right without her.
  const lookTarget = cameraLead
    + THREE.MathUtils.clamp(curveShift(distance + 30, distance) * 0.16, -1.5, 1.5);
  cameraLookOffset = THREE.MathUtils.lerp(cameraLookOffset, lookTarget, 1 - Math.exp(-2.4 * dt));
  const chaseLookX = x + cameraLookOffset;
  const chaseLookY = cameraHeight + (tightHeight ? 0.45 : 1.0);
  const chaseLookZ = -6;
  const targetFov = baseFov + (calm || !playing ? 0 : (speed - 14) * 0.5 + (air?.big ? 4 : 0) + (rush > 0 ? 5 : 0) + (padBoost > 0 ? 5.5 : 0));

  // Before Start: high on the mountain behind Bertie's house, looking
  // down over the winding town in the valley below — the whole run home
  if (!hasCrashed && !finished && !playing) {
    vistaTime += dt;
    const crestY = hillHeight(0, 0);
    const vx = calm ? -16 : -16 + Math.sin(vistaTime * 0.22) * 1.6;
    const vy = crestY + (calm ? 8.5 : 8.5 + Math.sin(vistaTime * 0.3) * 0.6);
    const vz = calm ? 1 : 1 + Math.cos(vistaTime * 0.22) * 1.2;
    camera.position.set(vx, vy, vz);
    camera.lookAt(2, crestY - 3, -42);
    camera.fov = THREE.MathUtils.lerp(camera.fov, camera.aspect < 1 ? 62 : 52, 1 - Math.exp(-4 * dt));
    camera.updateProjectionMatrix();
    return;
  }

  // Intro camera: close front three-quarter on the doorway (from her
  // face side) so we SEE Bertie burst out of the house toward us, then a
  // swing around behind her as she drops down the high slope into the city
  if (playing && sinceStart < introSwoopAt) {
    const crestY = hillHeight(0, 0);
    const swing = THREE.MathUtils.clamp(
      (sinceStart - introLandAt) / Math.max(0.01, introSwoopAt - introLandAt), 0, 1,
    );
    const swingEase = swing * swing * (3 - 2 * swing);
    const pushIn = Math.min(1, sinceStart / Math.max(0.01, introBurstAt));
    const frontX = THREE.MathUtils.lerp(-5.6, -4.5, pushIn);
    const frontY = crestY + THREE.MathUtils.lerp(3.1, 2.6, pushIn);
    const frontZ = THREE.MathUtils.lerp(-7.0, -5.2, pushIn);
    camera.position.set(
      THREE.MathUtils.lerp(frontX, chaseX, swingEase),
      THREE.MathUtils.lerp(frontY, chaseY, swingEase),
      THREE.MathUtils.lerp(frontZ, chaseZ, swingEase),
    );
    // Track her out of the doorway, house framed behind her
    const doorLookY = crestY + 2.7;
    camera.lookAt(
      THREE.MathUtils.lerp(rider.position.x * 0.7, chaseLookX, swingEase),
      THREE.MathUtils.lerp(doorLookY, chaseLookY, swingEase),
      THREE.MathUtils.lerp(2.9, chaseLookZ, swingEase),
    );
    camera.fov = THREE.MathUtils.lerp(camera.aspect < 1 ? 64 : 55, targetFov, swingEase);
    camera.updateProjectionMatrix();
    return;
  }

  // Hall arrival camera: glide in with her and frame the room — Bertie
  // stopped inside in the foreground, tables of regulars, Doris, Henderson
  if (arrival && (distance > FINISH_DISTANCE - 70 || arrival.stopped)) {
    const hallY = hillHeight(0, -FINISH_DISTANCE);
    const targetPos = new THREE.Vector3(
      rider.position.x * 0.35 + 3.4,
      hallY + 3.6,
      4.6,
    );
    const blend = 1 - Math.exp(-2.6 * dt);
    camera.position.lerp(targetPos, blend);
    camera.lookAt(rider.position.x * 0.4 - 0.6, hallY + 1.7, -8.5);
    camera.fov = THREE.MathUtils.lerp(camera.fov, camera.aspect < 1 ? 68 : 58, blend);
    camera.updateProjectionMatrix();
    return;
  }

  const swoop = THREE.MathUtils.clamp(1 - sinceStart / 1.15, 0, 1);
  if (swoop > 0.001 && !hasCrashed && !finished) {
    // Smooth cubic helicopter swoop-in from the aerial vista right down into the chase cam
    const easeIn = swoop * swoop * (3 - 2 * swoop);
    camera.position.set(
      THREE.MathUtils.lerp(chaseX, launchFromPos.x, easeIn),
      THREE.MathUtils.lerp(chaseY, launchFromPos.y, easeIn),
      THREE.MathUtils.lerp(chaseZ, launchFromPos.z, easeIn),
    );
    camera.lookAt(
      THREE.MathUtils.lerp(chaseLookX, launchFromLook.x, easeIn),
      THREE.MathUtils.lerp(chaseLookY, launchFromLook.y, easeIn),
      THREE.MathUtils.lerp(chaseLookZ, launchFromLook.z, easeIn),
    );
    camera.fov = THREE.MathUtils.lerp(targetFov, launchFromFov, easeIn);
    camera.updateProjectionMatrix();
    return;
  }

  camera.position.set(chaseX, chaseY, chaseZ);
  camera.lookAt(chaseLookX, chaseLookY, chaseLookZ);
  if (!calm) camera.rotateZ(-cameraLead * 0.01);
  camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-4 * dt));
  camera.updateProjectionMatrix();
}

// Only touches the page when the text is new, and can give it a small bounce
function put(element, text, bounce = 0) {
  if (element.textContent === text) return;
  element.textContent = text;
  if (bounce && !calm) element.animate([{ transform: `scale(${bounce})` }, { transform: 'scale(1)' }], { duration: 180, easing: 'ease-out' });
}

function showScore() {
  put(scoreEl, totalScore().toLocaleString());
  put(clockEl, `${timeLeft.toFixed(1)}s`);
  clockEl.classList.toggle('low', timeLeft <= 10 && clockBonusFlash <= 0);
  clockEl.classList.toggle('bonus', clockBonusFlash > 0);
  comboEl.hidden = combo < 2;
  put(comboEl, `Combo x${combo}`, 1.35);
  put(jumpButton, inHallApproach() ? 'Glide in' : air ? 'Flip' : 'Jump');
  put(crystalsEl, String(run.crystals ?? 0), 1.25);
  shieldEl.hidden = !shield;
  turboEl.hidden = padBoost <= 0;
  const share = rush > 0 ? rush / RUSH_MAX : hype / 100;
  hypeFill.style.transform = `scaleX(${share})`;
  hud.classList.toggle('rush', rush > 0);
  put(hypeLabel, rush > 0 ? 'Second Wind!' : 'Second Wind');
  bingoCells.forEach((cell, i) => cell.classList.toggle('hit', (bingoMask & (1 << i)) !== 0));
  if (bingoCountEl) put(bingoCountEl, `${[0,1,2,3,4].filter((i) => bingoMask & (1 << i)).length} of 5`);
  const nextCp = checkpoints.nextAt(distance);
  const remaining = Math.max(0, Math.round(FINISH_DISTANCE - distance));
  put(toFinishEl, nextCp ? `Shortcut: ${Math.max(0, Math.round(nextCp - distance))} m` : remaining > 0 ? `Bingo Hall: ${remaining} m` : 'BINGO HALL!');
  put(runTimeEl, `${remaining} m`);
  courseFill.style.transform = `scaleX(${Math.min(1, distance / FINISH_DISTANCE)})`;
}

let last = 0;
let testSpeed = 1; // the playtest can run the game faster than real time
function frame(time) {
  adjustQuality(time - last);
  const dt = Math.min((time - last) / 1000, 0.05);
  last = time;
  if (!paused) {
    if (freeze > 0) freeze -= dt;
    else for (let i = 0; i < testSpeed; i++) step(dt);
    moveCamera(dt);
    updateTerrain(distance);
    drawTrees();
    if (playing) showScore();
    sound.updateRide({ speed: playing ? speed : 0, turn: groundTrick?.kind === 'coffin' ? 0.9 : lean, airborne: Boolean(air), rail: Boolean(grind) });
  }
  renderer.render(scene, camera);
}

// Lets the playtest read the game. It never changes the score or the rider.
if (import.meta.env.DEV) {
  window.game = {
    read: () => ({
      playing, paused, distance, speed, combo, trickPoints, lastRide, landed: [...landed],
      x: rider.position.x,
      screenX: rider.getWorldPosition(new THREE.Vector3()).project(camera).x,
      height: riderHeight - groundHeight(rider.position.x, -distance),
      air: air && { ...air },
      groundTrick: groundTrick && { ...groundTrick },
      beside: trees.filter((tree) => Math.abs(tree.position.z) < 0.4)
        .map((tree) => ({ gap: Math.abs(tree.position.x - rider.position.x), branches: tree.userData.batch.userData.radius * tree.scale.x })),
      gripGap: poser?.gripGap(),
      armStretch: poser?.armStretch(),
      timeLeft, stumbles, finished, finishDistance: FINISH_DISTANCE, runTime, recovering: recoverTime > 0,
      hallStopDistance: HALL_STOP_DISTANCE,
      hallNoJumpFrom: HALL_NO_JUMP_FROM, hallMaxAirHeight: HALL_MAX_AIR_HEIGHT,
      curveSlope: curveSlope(distance), curveAhead: curveShift(distance + 80, distance),
      arrival: arrival && {
        kind: arrival.kind, stopped: arrival.stopped, revealT: arrival.revealT,
        panelShown: arrival.panelShown, toX: arrival.toX,
      },
      voice: sound.lastVoiceLine(),
      voiceLog: sound.bertieVoiceLog(),
      audio: sound.soundState(),
      subtitle: subtitle.hidden ? null : subtitle.textContent,
      toast: toast.hidden ? null : toast.textContent,
      callout: callout.classList.contains('show') || callout.classList.contains('hold') ? callout.textContent : null,
      sinceStart, cameraY: camera.position.y,
      cameraAboveSnow: camera.position.y - groundHeight(rider.position.x, -distance),
      screenY: rider.getWorldPosition(new THREE.Vector3()).project(camera).y,
      bingoMask, bingoLit: [0,1,2,3,4].filter((i) => bingoMask & (1 << i)).length, cameraLookOffset,
      riderZ: rider.position.z, riderVisible: rider.visible,
      hype, rush, shield, intro: introT, introBurstDone, zone: zoneNow.name, crystals: run.crystals ?? 0, bank: progress.crystals,
      items: items.list(distance),
      trees: trees.filter((tree) => !tree.userData.forest).map((tree) => [tree.position.x, tree.position.z]),
      ramps: ramps.map((ramp) => [ramp.x, ramp.along + distance]),
      rails: rails.list.map((rail) => [rail.x, rail.along + distance, rail.length]),
      grind: grind && { metres: grind.metres, sideways: grind.sideways }, banner: bannerAt, runs: progress.runs,
    }),
    setSpeed: (value) => { testSpeed = value; },
    setDistance: (value) => { distance = value; },
    fillHype: () => addHype(100),
    sayClip: sound.speakClip,
    giveShield: () => { shield = true; },
    collectBall: () => collect('crystal'),
    zones: () => ZONES.map((zone) => zone.name),
    measureSound: sound.measureSound,
    look: { THREE, renderer, scene, sun, camera, rider },
  };
}

// ---------- Start up ----------
async function load() {
  const [sky, snowColor, snowNormal, snowRough, rockColor, rockNormal, rockRough, riderModel, treeModel] = await Promise.all([
    new HDRLoader().loadAsync('./assets/snow_field_2_puresky_1k.hdr'),
    loadTexture('snow_02_diff', true),
    loadTexture('snow_02_nor_gl'),
    loadTexture('snow_02_rough'),
    loadTexture('rock_face_03_diff', true),
    loadTexture('rock_face_03_nor_gl'),
    loadTexture('rock_face_03_rough'),
    models.loadAsync('./assets/snowboarder_onirix.glb'),
    models.loadAsync('./assets/trees.glb'),
  ]);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = sky;
  scene.environment = sky;
  scene.environmentIntensity = 0.38;
  // Turn the sky so the blue patch sits behind the mountains
  scene.backgroundRotation.y = scene.environmentRotation.y = SKY_TURN;

  makeTerrain([snowColor, snowNormal, snowRough]);
  makeMountains([rockColor, rockNormal, rockRough]);
  makeRamps();
  makeTrees(treeModel);
  makeRider(riderModel);
  layOutHill();
  startGate.reset();
  boostPads.reset();
  paintBoard();
  showGoals();
  if (progress.bestTime) {
    message.textContent = `Snowed in. Best arrival: ${formatTime(progress.bestTime)}. "Doris is not taking my seat."`;
  }
  boardsButton.hidden = false;
  boardsButton.textContent = `Boards (${progress.crystals.toLocaleString()})`;

  ready = true;
  startButton.disabled = false;
  startButton.textContent = 'Start';
  renderer.setAnimationLoop(frame);
}

load().catch((error) => {
  console.error(error);
  startButton.textContent = 'Could not load';
  message.textContent = 'Some game files did not load. Refresh the page to try again.';
});
