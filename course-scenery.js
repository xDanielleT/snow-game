// Bertie's snowed-in town, rolling past on both sides of the street:
// - Picket fences and ploughed snowbanks marking the edge of the road
// - Town houses with porches, mailboxes, streetlights and buried cars
// - Story props at fixed spots on the route: Doris the snowman in the
//   park, Main Street shop signs, a stuck snowplow, bingo arrows
// - Snowy hills far behind the town
import * as THREE from 'three';
import { curveShift } from './route.js';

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

function ridges(x, y) {
  let total = 0;
  let size = 0.5;
  let weight = 1;
  for (let i = 0; i < 5; i++) {
    const fold = (1 - Math.abs(smoothNoise(x, y) * 2 - 1)) ** 2;
    total += fold * size * weight;
    weight = Math.min(1, fold * 1.55);
    size *= 0.5;
    x = x * 2.04 + 13.7;
    y = y * 2.04 + 7.3;
  }
  return total;
}

// Sculpted snow-and-granite hills with snow settling on the flatter slopes
function buildHillRange({ width, depth, segX, segZ, height, seedX, seedZ, rockMaps, profile }) {
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const { position } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const factor = profile(x / width, z / depth);
    position.setY(i, ridges(x / 72 + seedX, z / 72 + seedZ) * height * factor);
  }
  geo.computeVertexNormals();

  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const flat = geo.attributes.normal.getY(i);
    const high = THREE.MathUtils.smoothstep(position.getY(i), 6, height * 0.55);
    colors[i * 3] = THREE.MathUtils.clamp((flat - 0.36) * 2.1 + high * 0.45, 0, 1);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const [map, normalMap, roughnessMap] = rockMaps;
  const mat = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, vertexColors: true, roughness: 0.9 });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      float rockLight = dot(diffuseColor.rgb, vec3(0.333));
      float snowCover = smoothstep(0.32, 0.58, vColor.r + (rockLight - 0.2) * 0.78);
      diffuseColor.rgb = mix(diffuseColor.rgb * 0.72, vec3(0.87, 0.92, 0.98), snowCover);
    `);
  };
  return new THREE.Mesh(geo, mat);
}

// Snowy hills behind the town — backdrop only, the story is on the street
export function addSnowyHills(scene, rockMaps) {
  for (const side of [-1, 1]) {
    const flank = buildHillRange({
      width: 240,
      depth: 440,
      segX: 56,
      segZ: 90,
      height: 74,
      seedX: side < 0 ? 4.2 : 11.8,
      seedZ: side < 0 ? 2.5 : 8.4,
      rockMaps,
      profile: (nx, nz) => {
        const away = side < 0 ? 0.5 - nx : nx + 0.5;
        const slopeRise = THREE.MathUtils.smoothstep(away, 0.08, 0.85);
        const depthFade = THREE.MathUtils.smoothstep(0.55 - nz, 0, 0.35);
        return slopeRise * (0.45 + 0.55 * depthFade);
      },
    });
    flank.position.set(side * 128, -24, -175);
    scene.add(flank);
  }

  const farHills = buildHillRange({
    width: 820,
    depth: 220,
    segX: 160,
    segZ: 50,
    height: 108,
    seedX: 16.4,
    seedZ: 19.2,
    rockMaps,
    profile: (nx, nz) => {
      const back = 0.5 - nz;
      const edge = 1 - Math.abs(nx) * 0.35;
      return THREE.MathUtils.smoothstep(back, 0, 0.72) * edge;
    },
  });
  farHills.position.set(0, -46, -375);
  scene.add(farHills);
}

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts });
const SNOW = mat('#edf4fc', { roughness: 0.75 });
const WOOD = mat('#7c4a2d');
const CREAM = mat('#f3e5cf');
const DARK = mat('#2b3444', { roughness: 0.6 });

// Shared geometries so a street of houses stays cheap
const GEO = {
  foundation: new THREE.BoxGeometry(7.2, 2.4, 6),
  houseBody: new THREE.BoxGeometry(6.6, 3.4, 5.4),
  houseRoof: new THREE.ConeGeometry(5.6, 2.8, 4),
  porchRoof: new THREE.BoxGeometry(4.6, 0.22, 1.9),
  door: new THREE.BoxGeometry(1.1, 2.3, 0.14),
  window: new THREE.PlaneGeometry(1.05, 1.25),
  mailboxPost: new THREE.CylinderGeometry(0.06, 0.06, 1.05, 6),
  mailbox: new THREE.BoxGeometry(0.62, 0.42, 0.95),
  carBody: new THREE.BoxGeometry(2.1, 0.85, 4.6),
  carTop: new THREE.BoxGeometry(1.85, 0.8, 2.3),
  wheel: new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12).rotateZ(Math.PI / 2),
  lampPost: new THREE.CylinderGeometry(0.09, 0.13, 5.4, 8),
  lampHead: new THREE.SphereGeometry(0.34, 10, 8),
  bin: new THREE.CylinderGeometry(0.42, 0.36, 1.05, 10),
  chimney: new THREE.BoxGeometry(0.72, 1.9, 0.72),
  chimneySnow: new THREE.BoxGeometry(0.86, 0.22, 0.86),
  smokePuff: new THREE.SphereGeometry(0.42, 10, 8),
};
const SMOKE = new THREE.MeshStandardMaterial({
  color: '#d7dee8', roughness: 1, transparent: true, opacity: 0.55, depthWrite: false,
});

const HOUSE_COLORS = ['#c96f4a', '#7fa6a3', '#d9b36c', '#a2678a', '#6d8ea0', '#b5542d', '#8a9a5b', '#c98a9a'];
const WINDOW_GLOW = ['#ffcb6b', '#ffe9c4', '#bfe3ea', '#ffd9a0'].map(
  (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false }),
);

// A town house: painted walls, porch, front door, mailbox, snow on the roof
function makeTownHouse(index) {
  const g = new THREE.Group();
  const walls = mat(HOUSE_COLORS[index % HOUSE_COLORS.length], { roughness: 0.9 });
  const foundation = new THREE.Mesh(GEO.foundation, mat('#6b7280', { roughness: 0.95 }));
  foundation.position.y = 0.6;
  const body = new THREE.Mesh(GEO.houseBody, walls);
  body.position.y = 3.4;
  body.castShadow = true;
  const roof = new THREE.Mesh(GEO.houseRoof, SNOW);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.05, 1, 0.85);
  roof.position.y = 6.5;
  roof.castShadow = true;
  const porch = new THREE.Mesh(GEO.porchRoof, WOOD);
  porch.position.set(0, 3.15, 3.45);
  porch.rotation.x = 0.16;
  const door = new THREE.Mesh(GEO.door, mat(['#6d1a46', '#14532d', '#1d4ed8', '#b45309'][index % 4]));
  door.position.set(-1.1, 2.55, 2.74);
  g.add(foundation, body, roof, porch, door);
  const chimney = new THREE.Mesh(GEO.chimney, mat('#7a4a3a', { roughness: 0.95 }));
  chimney.position.set(1.9, 7.3, -0.8);
  const chimneySnow = new THREE.Mesh(GEO.chimneySnow, SNOW);
  chimneySnow.position.set(1.9, 8.32, -0.8);
  g.add(chimney, chimneySnow);
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(GEO.smokePuff, SMOKE);
    puff.position.set(1.9 + i * 0.35, 8.7 + i * 0.75, -0.8 - i * 0.2);
    puff.scale.setScalar(0.7 + i * 0.45);
    g.add(puff);
  }
  for (const wx of [-2.3, 1.4, 2.55]) {
    const win = new THREE.Mesh(GEO.window, WINDOW_GLOW[(index + (wx > 0 ? 1 : 0)) % WINDOW_GLOW.length]);
    win.position.set(wx, wx === 1.4 ? 2.7 : 3.9, 2.73);
    g.add(win);
  }
  // Mailbox out front, flag up — somebody's bingo card subscription
  const post = new THREE.Mesh(GEO.mailboxPost, WOOD);
  post.position.set(2.9, 0.9, 4.6);
  const boxMesh = new THREE.Mesh(GEO.mailbox, mat('#374151', { roughness: 0.5, metalness: 0.4 }));
  boxMesh.position.set(2.9, 1.55, 4.6);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), mat('#e63946'));
  flag.position.set(3.25, 1.85, 4.3);
  g.add(post, boxMesh, flag);
  return g;
}

// A car the plough never got to, wearing a thick hat of snow
function makeBuriedCar(index) {
  const g = new THREE.Group();
  const paint = mat(['#4361ee', '#e63946', '#2a9d8f', '#f5b82e', '#9d2449', '#64748b'][index % 6], { roughness: 0.45, metalness: 0.25 });
  const body = new THREE.Mesh(GEO.carBody, paint);
  body.position.y = 0.42;
  body.castShadow = true;
  const top = new THREE.Mesh(GEO.carTop, mat('#1c2b3a', { roughness: 0.25, metalness: 0.3 }));
  top.position.set(0, 1.15, -0.2);
  const snowHat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.34, 2.6), SNOW);
  snowHat.position.set(0, 1.68, -0.2);
  const hoodSnow = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.3, 1.7), SNOW);
  hoodSnow.position.set(0, 0.95, 1.45);
  g.add(body, top, snowHat, hoodSnow);
  for (const [wx, wz] of [[-1, 1.5], [1, 1.5], [-1, -1.5], [1, -1.5]]) {
    const wheel = new THREE.Mesh(GEO.wheel, DARK);
    wheel.position.set(wx * 0.95, 0.3, wz);
    g.add(wheel);
  }
  return g;
}

function makeSnowman({ hat = null, teacup = false, scarf = '#e63946' } = {}) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), SNOW);
  base.position.y = 0.65;
  base.scale.y = 0.85;
  const middle = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 12), SNOW);
  middle.position.y = 1.55;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), SNOW);
  head.position.y = 2.35;
  base.castShadow = middle.castShadow = head.castShadow = true;
  g.add(base, middle, head);
  const scarfMesh = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.13, 8, 16).rotateX(Math.PI / 2), mat(scarf, { roughness: 0.95 }));
  scarfMesh.position.y = 2.02;
  g.add(scarfMesh);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 8).rotateX(Math.PI / 2), mat('#ff8a24'));
  nose.position.set(0, 2.35, 0.55);
  g.add(nose);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), DARK);
    eye.position.set(side * 0.15, 2.48, 0.36);
    g.add(eye);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.15, 6), WOOD);
    arm.position.set(side * 0.72, 1.75, 0);
    arm.rotation.z = side * 1.05;
    g.add(arm);
  }
  if (hat) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 16), mat(hat));
    brim.position.y = 2.66;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.37, 0.38, 16), mat(hat));
    crown.position.y = 2.86;
    g.add(brim, crown);
  }
  if (teacup) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.17, 12), mat('#ffffff', { roughness: 0.3 }));
    cup.position.set(1.08, 2.15, 0.25);
    g.add(cup);
  }
  return g;
}

function makeSignBoard(lines, accent = '#e63946') {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff8ec';
  ctx.fillRect(0, 0, 640, 320);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 16;
  ctx.strokeRect(14, 14, 612, 292);
  ctx.fillStyle = '#46102d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => {
    ctx.font = `700 ${line.size ?? 76}px Bahnschrift, "Arial Narrow", sans-serif`;
    if (line.color) ctx.fillStyle = line.color;
    ctx.fillText(line.text, 320, line.y ?? (160 + (i - (lines.length - 1) / 2) * 92));
    ctx.fillStyle = '#46102d';
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 3.2),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide }),
  );
  board.position.y = 3.1;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.4, 8), WOOD);
  post.position.y = 1.4;
  post.castShadow = true;
  group.add(board, post);
  return group;
}

export function createCourseScenery(slope, { hillHeight, halfWidth }) {
  const boundaryX = halfWidth + 0.35;

  // 1. Picket fences + ploughed snowbanks along both edges of the street
  const SEG_LEN = 12;
  const SEG_COUNT = 16; // 192 m of street in view
  const picketGeo = new THREE.BoxGeometry(0.16, 1.2, 0.07);
  const pickets = new THREE.InstancedMesh(picketGeo, CREAM, SEG_COUNT * 2 * 6);
  pickets.frustumCulled = false;
  const railGeo = new THREE.BoxGeometry(0.09, 0.16, SEG_LEN);
  const rails = new THREE.InstancedMesh(railGeo, WOOD, SEG_COUNT * 2 * 2);
  rails.frustumCulled = false;
  const bankGeo = new THREE.SphereGeometry(1, 10, 8);
  const banks = new THREE.InstancedMesh(bankGeo, SNOW, SEG_COUNT * 2 * 3);
  banks.receiveShadow = true;
  banks.frustumCulled = false;
  slope.add(pickets, rails, banks);

  // 2. Streetlights marching down the road
  const lampMat = mat('#2f3e50', { roughness: 0.45, metalness: 0.55 });
  const lampGlow = new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false });
  const LAMP_STEP = 30;
  const lamps = Array.from({ length: 10 }, (_, i) => {
    const g = new THREE.Group();
    const post = new THREE.Mesh(GEO.lampPost, lampMat);
    post.position.y = 2.7;
    post.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.12), lampMat);
    arm.position.set(0.75, 5.35, 0);
    const head = new THREE.Mesh(GEO.lampHead, lampGlow);
    head.position.set(1.55, 5.15, 0);
    const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 6), SNOW);
    snowCap.position.set(1.55, 5.42, 0);
    snowCap.scale.y = 0.45;
    g.add(post, arm, head, snowCap);
    g.userData.index = i;
    slope.add(g);
    return g;
  });

  // 2b. Utility poles with sagging wires, marching down the left kerb
  const POLE_STEP = 34;
  const POLE_COUNT = 9;
  const poleGeo = new THREE.CylinderGeometry(0.13, 0.18, 8.6, 8);
  const poles = new THREE.InstancedMesh(poleGeo, WOOD, POLE_COUNT);
  poles.frustumCulled = false;
  poles.castShadow = true;
  const crossarmGeo = new THREE.BoxGeometry(2.6, 0.16, 0.16);
  const crossarms = new THREE.InstancedMesh(crossarmGeo, WOOD, POLE_COUNT);
  crossarms.frustumCulled = false;
  const WIRE_SUB = 6; // segments per span, for the sag
  const wirePositions = new Float32Array((POLE_COUNT - 1) * WIRE_SUB * 2 * 2 * 3);
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.BufferAttribute(wirePositions, 3));
  const wires = new THREE.LineSegments(
    wireGeo,
    new THREE.LineBasicMaterial({ color: '#26303d', transparent: true, opacity: 0.75 }),
  );
  wires.frustumCulled = false;
  slope.add(poles, crossarms, wires);

  // 3. Town houses on both sides, recycled as the street rolls by
  const HOUSE_STEP = 22;
  const houses = Array.from({ length: 18 }, (_, i) => {
    const house = makeTownHouse(i);
    slope.add(house);
    return house;
  });

  // 4. Buried cars, trash bins and snowmen near the kerbs
  const cars = Array.from({ length: 9 }, (_, i) => {
    const car = makeBuriedCar(i);
    slope.add(car);
    return car;
  });
  const bins = Array.from({ length: 8 }, (_, i) => {
    const bin = new THREE.Mesh(GEO.bin, mat(['#374151', '#14532d', '#6d1a46'][i % 3], { roughness: 0.6, metalness: 0.3 }));
    bin.castShadow = true;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.12, 10), SNOW);
    lid.position.y = 0.58;
    bin.add(lid);
    slope.add(bin);
    return bin;
  });
  const snowmen = Array.from({ length: 5 }, (_, i) => {
    const snowman = makeSnowman({ scarf: ['#e63946', '#4361ee', '#2a9d8f', '#f5b82e', '#ef476f'][i] });
    slope.add(snowman);
    return snowman;
  });

  // 5. Fixed story props at their spots on Bertie's route.
  //    `at` is metres from her front door; the hall is at 1200.
  const fixed = [];
  const placeFixed = (object, at, x, rotationY = 0) => {
    object.userData.fixed = { at, x, rotationY };
    slope.add(object);
    fixed.push(object);
    return object;
  };

  // The Park: Doris the snowman, hat on, tea in hand, judging silently
  placeFixed(makeSnowman({ hat: '#f5b82e', teacup: true, scarf: '#9d2449' }), 350, -16.6, 0.5);
  const dorisSign = makeSignBoard([{ text: 'DORIS?', size: 92, y: 120 }, { text: '(snow edition)', size: 54, y: 215 }], '#9d2449');
  dorisSign.scale.setScalar(0.62);
  placeFixed(dorisSign, 356, -14.2, 0.45);
  // Park benches under the snow
  for (const [at, x] of [[292, 16.8], [428, -16.8]]) {
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.95), WOOD);
    seat.position.y = 0.72;
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.14), WOOD);
    back.position.set(0, 1.25, -0.45);
    const snowSeat = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.2, 1.0), SNOW);
    snowSeat.position.y = 0.9;
    bench.add(seat, back, snowSeat);
    placeFixed(bench, at, x, x > 0 ? -0.4 : 0.4);
  }

  // Main Street: shop signs and the snowplow that gave up
  const louSign = makeSignBoard([{ text: "LOU'S", size: 96, y: 105 }, { text: 'KITCHEN', size: 96, y: 212 }], '#b45309');
  placeFixed(louSign, 545, 23.5, -0.5);
  const hardwareSign = makeSignBoard([{ text: 'HENDERSON', size: 82, y: 105 }, { text: 'HARDWARE', size: 82, y: 212 }], '#14532d');
  placeFixed(hardwareSign, 645, -23.5, 0.5);
  const plow = new THREE.Group();
  const plowBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 5.6), mat('#ff8a24', { roughness: 0.55 }));
  plowBody.position.y = 1.15;
  plowBody.castShadow = true;
  const plowCab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 2.0), mat('#1c2b3a', { roughness: 0.3 }));
  plowCab.position.set(0, 2.6, -0.6);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.5, 0.25), mat('#94a3b8', { roughness: 0.4, metalness: 0.6 }));
  blade.position.set(0, 0.85, 3.6);
  blade.rotation.x = -0.35;
  const plowSnow = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 10), SNOW);
  plowSnow.position.set(0, 0.5, 4.6);
  plowSnow.scale.set(1.25, 0.55, 0.8);
  plow.add(plowBody, plowCab, blade, plowSnow);
  for (const [wx, wz] of [[-1.2, 1.9], [1.2, 1.9], [-1.2, -1.9], [1.2, -1.9]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.4, 14).rotateZ(Math.PI / 2), DARK);
    wheel.position.set(wx, 0.55, wz);
    plow.add(wheel);
  }
  placeFixed(plow, 672, 17.6, 0.28);

  // Neighbors' Yards into Bingo Hall: hand-painted arrows home
  const bingoArrow = makeSignBoard([{ text: 'BINGO →', size: 104, y: 115 }, { text: 'HALL', size: 104, y: 222 }]);
  placeFixed(bingoArrow, 985, 16.4, -0.35);
  const goBertie = makeSignBoard([{ text: 'GO', size: 92, y: 105 }, { text: 'BERTIE!', size: 104, y: 212, color: '#e63946' }], '#6d1a46');
  placeFixed(goBertie, 1085, -16.4, 0.35);
  const almostThere = makeSignBoard([{ text: 'ALMOST', size: 88, y: 105 }, { text: 'THERE!', size: 88, y: 212 }], '#2a9d8f');
  almostThere.scale.setScalar(0.85);
  placeFixed(almostThere, 1140, 16.6, -0.3);

  // City rooftops below the crest: from Bertie's door the town spreads out
  // underneath her, and she weaves down into it. Taller blocks with lit
  // windows, snow on every roof, flanking the street as she arrives.
  const cityColors = ['#8a5a44', '#6d7f92', '#a2678a', '#7fa6a3', '#b5542d', '#5d6d8a'];
  const makeCityBlock = (w, h, d, color, seed) => {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, { roughness: 0.92 }));
    tower.position.y = h / 2;
    tower.castShadow = true;
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.55, d + 0.5), SNOW);
    roofCap.position.y = h + 0.25;
    g.add(tower, roofCap);
    const cols = Math.max(2, Math.floor(w / 2.2));
    const rows = Math.max(3, Math.floor(h / 2.6));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (hash(seed + r * 7, c * 3) < 0.35) continue;
        const win = new THREE.Mesh(
          GEO.window,
          WINDOW_GLOW[Math.floor(hash(seed + c, r) * WINDOW_GLOW.length)],
        );
        win.position.set(-w / 2 + (c + 0.5) * (w / cols), 1.8 + r * ((h - 2.6) / rows), d / 2 + 0.03);
        win.scale.setScalar(0.85);
        g.add(win);
      }
    }
    return g;
  };
  const skyline = [
    [225, -38, 11, 13], [225, -26.5, 9, 10], [225, 26.5, 9, 11], [225, 38, 11, 15],
    [268, -47, 13, 17], [268, -33, 10, 12], [268, 33, 10, 14], [268, 47, 13, 18],
    [315, -41, 12, 15], [315, 41, 12, 13], [360, -50, 14, 19], [360, 50, 14, 16],
  ];
  skyline.forEach(([at, x, w, h], i) => {
    placeFixed(makeCityBlock(w, h, 9, cityColors[i % cityColors.length], i * 13 + 5), at, x, x > 0 ? -0.12 : 0.12);
  });

  // Weave pennants strung across the street: alternating bunting with a
  // hanging disc on the side she should carve toward next. Pure dressing
  // overhead — nothing to hit, just a line to weave through the city by.
  const WEAVE_GATES = [];
  for (let at = 90, i = 0; at <= 840; at += 75, i++) {
    WEAVE_GATES.push({ at, side: i % 2 === 0 ? -1 : 1 });
  }
  const PENNANTS_PER_GATE = 13;
  const pennantGeo = new THREE.BoxGeometry(0.95, 1.15, 0.06);
  const pennantMat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
  const pennants = new THREE.InstancedMesh(pennantGeo, pennantMat, WEAVE_GATES.length * PENNANTS_PER_GATE);
  pennants.frustumCulled = false;
  const pennantColors = ['#6d1a46', '#f5b82e', '#2a9d8f', '#e63946', '#4361ee'].map((c) => new THREE.Color(c));
  for (let i = 0; i < WEAVE_GATES.length * PENNANTS_PER_GATE; i++) {
    pennants.setColorAt(i, pennantColors[i % pennantColors.length]);
  }
  const weavePoleGeo = new THREE.CylinderGeometry(0.11, 0.14, 7.6, 8);
  const weavePoles = new THREE.InstancedMesh(weavePoleGeo, WOOD, WEAVE_GATES.length * 2);
  weavePoles.frustumCulled = false;
  weavePoles.castShadow = true;
  const weaveDiscGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.12, 20).rotateX(Math.PI / 2);
  const weaveDiscs = new THREE.InstancedMesh(
    weaveDiscGeo,
    new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false }),
    WEAVE_GATES.length,
  );
  weaveDiscs.frustumCulled = false;
  slope.add(pennants, weavePoles, weaveDiscs);

  const mat4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);

  // Recycled kerbside props: wrap around a period so the street never ends
  function recycle(object, distance, { period, offset, x, y = 0, rotationY = 0 }) {
    const raw = ((offset + distance) % period + period) % period;
    const z = raw - 175;
    object.visible = z > -185 && z < 26;
    if (!object.visible) return;
    object.position.set(x + curveShift(distance - z, distance), hillHeight(x, z - distance) + y, z);
    object.rotation.y = rotationY;
  }

  return {
    update(dt, distance) {
      // Fences, rails and snowbanks anchored to the hill
      const baseSeg = Math.floor(distance / SEG_LEN);
      let picketIdx = 0;
      let railIdx = 0;
      let bankIdx = 0;
      for (let i = -2; i < SEG_COUNT - 2; i++) {
        const segNum = baseSeg + i;
        const along = -segNum * SEG_LEN;
        const z = along + distance;
        for (const side of [-1, 1]) {
          const x = side * boundaryX;
          for (let p = 0; p < 6; p++) {
            const pz = z - p * (SEG_LEN / 6);
            pos.set(x + curveShift(distance - pz, distance), hillHeight(x, pz - distance) + 0.55, pz);
            quat.setFromAxisAngle(up, side * 0.06 * Math.sin(segNum * 3 + p));
            scl.set(1, 1, 1);
            mat4.compose(pos, quat, scl);
            pickets.setMatrixAt(picketIdx++, mat4);
          }
          for (const railY of [0.42, 0.92]) {
            pos.set(x + curveShift(distance - (z - SEG_LEN / 2), distance), hillHeight(x, along - SEG_LEN / 2) + railY, z - SEG_LEN / 2);
            quat.identity();
            mat4.compose(pos, quat, scl);
            rails.setMatrixAt(railIdx++, mat4);
          }
          for (let b = 0; b < 3; b++) {
            const bz = z - b * (SEG_LEN / 3) - 2;
            const bx = side * (boundaryX + 1.15);
            pos.set(bx + curveShift(distance - bz, distance), hillHeight(bx, bz - distance) + 0.18, bz);
            quat.setFromAxisAngle(up, hash(segNum * 7 + b, side) * Math.PI);
            scl.set(1.5, 0.62, 2.6);
            mat4.compose(pos, quat, scl);
            banks.setMatrixAt(bankIdx++, mat4);
          }
        }
      }
      pickets.count = picketIdx;
      rails.count = railIdx;
      banks.count = bankIdx;
      pickets.instanceMatrix.needsUpdate = true;
      rails.instanceMatrix.needsUpdate = true;
      banks.instanceMatrix.needsUpdate = true;

      // Streetlights, alternating sides
      const baseLamp = Math.floor(distance / LAMP_STEP);
      lamps.forEach((lamp, i) => {
        const n = baseLamp + i - 1;
        const along = -n * LAMP_STEP - 14;
        const z = along + distance;
        const side = Math.abs(n) % 2 === 0 ? -1 : 1;
        const x = side * (halfWidth + 1.3);
        lamp.visible = z > -185 && z < 26;
        lamp.position.set(x + curveShift(-along, distance), hillHeight(x, along) - 0.1, z);
        lamp.rotation.y = side < 0 ? 0 : Math.PI;
      });

      // Utility poles + wires following the bend
      {
        const basePole = Math.floor(distance / POLE_STEP);
        const tops = [];
        for (let i = 0; i < POLE_COUNT; i++) {
          const n = basePole + i - 1;
          const along = -n * POLE_STEP - 10;
          const z = along + distance;
          const x = -(halfWidth + 1.9);
          const bend = curveShift(-along, distance);
          const groundY = hillHeight(x, along);
          pos.set(x + bend, groundY + 4.1, z);
          quat.identity();
          scl.set(1, 1, 1);
          mat4.compose(pos, quat, scl);
          poles.setMatrixAt(i, mat4);
          pos.set(x + bend, groundY + 8.0, z);
          mat4.compose(pos, quat, scl);
          crossarms.setMatrixAt(i, mat4);
          tops.push({ x: x + bend, y: groundY + 8.0, z });
        }
        poles.instanceMatrix.needsUpdate = true;
        crossarms.instanceMatrix.needsUpdate = true;
        let w = 0;
        for (let i = 0; i < tops.length - 1; i++) {
          for (const sideOff of [-1.15, 1.15]) {
            for (let seg = 0; seg < WIRE_SUB; seg++) {
              for (const u of [seg / WIRE_SUB, (seg + 1) / WIRE_SUB]) {
                const a = tops[i];
                const b = tops[i + 1];
                wirePositions[w++] = THREE.MathUtils.lerp(a.x, b.x, u) + sideOff;
                wirePositions[w++] = THREE.MathUtils.lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * 0.85;
                wirePositions[w++] = THREE.MathUtils.lerp(a.z, b.z, u);
              }
            }
          }
        }
        wireGeo.attributes.position.needsUpdate = true;
      }

      // Houses both sides of the street, staggered, close to the kerb —
      // a dense mountain town she weaves through
      const baseHouse = Math.floor(distance / HOUSE_STEP);
      houses.forEach((house, i) => {
        const slot = baseHouse + Math.floor(i / 2) - 1;
        const side = i % 2 === 0 ? -1 : 1;
        const along = -slot * HOUSE_STEP - 18 - (side > 0 ? 8 : 0);
        const z = along + distance;
        const x = side * (halfWidth + 5.7);
        house.visible = z > -190 && z < 28;
        house.position.set(x + curveShift(-along, distance), hillHeight(x, along) - 1.5, z);
        house.rotation.y = side > 0 ? -Math.PI / 2 + 0.18 : Math.PI / 2 - 0.18;
      });

      cars.forEach((car, i) => {
        const side = i % 2 === 0 ? 1 : -1;
        recycle(car, distance, {
          period: 260, offset: i * 29 + 20, x: side * (halfWidth + 2.7), y: -0.25,
          rotationY: side > 0 ? 0.06 : Math.PI - 0.06,
        });
      });
      bins.forEach((bin, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        recycle(bin, distance, {
          period: 210, offset: i * 27 + 9, x: side * (halfWidth + 1.0), y: 0.45,
        });
      });
      snowmen.forEach((snowman, i) => {
        const side = i % 2 === 0 ? 1 : -1;
        recycle(snowman, distance, {
          period: 300, offset: i * 61 + 38, x: side * (halfWidth + 2.3), y: -0.1,
          rotationY: side > 0 ? -0.7 : 0.7,
        });
      });

      // Weave pennants overhead, sagging between their poles
      let pennantIdx = 0;
      let poleIdx = 0;
      let discIdx = 0;
      for (const gate of WEAVE_GATES) {
        const z = distance - gate.at;
        if (z < -185 || z > 24) continue;
        const baseY = hillHeight(0, -gate.at);
        const bend = curveShift(gate.at, distance);
        for (const side of [-1, 1]) {
          pos.set(side * (halfWidth + 0.7) + bend, hillHeight(side * (halfWidth + 0.7), -gate.at) + 3.7, z);
          quat.identity();
          scl.set(1, 1, 1);
          mat4.compose(pos, quat, scl);
          weavePoles.setMatrixAt(poleIdx++, mat4);
        }
        for (let i = 0; i < PENNANTS_PER_GATE; i++) {
          const fx = -19 + (i / (PENNANTS_PER_GATE - 1)) * 38;
          const sag = 1.25 * (1 - (fx / 19) ** 2);
          pos.set(fx + bend, baseY + 7.1 - sag, z);
          quat.setFromAxisAngle(up, gate.side * 0.35);
          scl.set(1, 1, 1);
          mat4.compose(pos, quat, scl);
          pennants.setMatrixAt(pennantIdx++, mat4);
        }
        // The disc hangs on the side to carve toward
        const discX = gate.side * 8.5;
        pos.set(discX + bend, baseY + 7.1 - 1.25 * (1 - (discX / 19) ** 2) - 1.15, z);
        quat.identity();
        mat4.compose(pos, quat, scl);
        weaveDiscs.setMatrixAt(discIdx++, mat4);
      }
      pennants.count = pennantIdx;
      weavePoles.count = poleIdx;
      weaveDiscs.count = discIdx;
      pennants.instanceMatrix.needsUpdate = true;
      weavePoles.instanceMatrix.needsUpdate = true;
      weaveDiscs.instanceMatrix.needsUpdate = true;

      // Fixed story props appear as Bertie reaches their part of town
      for (const object of fixed) {
        const { at, x, rotationY } = object.userData.fixed;
        const z = distance - at;
        object.visible = z > -185 && z < 24;
        if (object.visible) {
          object.position.set(x + curveShift(at, distance), hillHeight(x, -at) - 0.08, z);
          object.rotation.y = rotationY;
        }
      }
    },
  };
}
