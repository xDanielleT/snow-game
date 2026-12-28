// The Bingo Hall at the end of Bertie's run, plus the neighbors' yard
// shortcut gates along the way. The finish is a place, not a line:
// Bertie rides in through the hall's open doors, past Doris, to her seat.
import * as THREE from 'three';
import { curveShift } from './route.js';

const BALL_COLORS = ['#e63946', '#f5b82e', '#2a9d8f', '#4361ee', '#ef476f', '#ff8a24'];

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Big marquee sign over the doors.
function makeHallSignTexture() {
  return canvasTexture(1536, 320, (ctx, w, h) => {
    ctx.fillStyle = '#46102d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f5b82e';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    // Bingo balls down both sides of the sign
    const letters = 'BINGO';
    for (let i = 0; i < 5; i++) {
      for (const x of [92, w - 92]) {
        ctx.beginPath();
        ctx.arc(x, 58 + i * 52, 23, 0, Math.PI * 2);
        ctx.fillStyle = BALL_COLORS[i];
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, 58 + i * 52, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#102136';
        ctx.font = '700 17px Bahnschrift, "Arial Narrow", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(letters[i], x, 59 + i * 52);
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 150px Bahnschrift, "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BINGO HALL', w / 2, 128);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '700 58px Bahnschrift, "Arial Narrow", sans-serif';
    ctx.fillText('★ BINGO TONIGHT ★', w / 2, 248);
  });
}

// A lit hall window: not just a glow — tables, seated regulars, hanging balls.
function makeWindowTexture(seed) {
  return canvasTexture(384, 448, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ffe9c4');
    grad.addColorStop(0.55, '#f7c873');
    grad.addColorStop(1, '#d98e4a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Hanging bingo balls along the top
    for (let i = 0; i < 6; i++) {
      const x = 36 + i * 62;
      const y = 44 + ((i + seed) % 2) * 22;
      ctx.strokeStyle = 'rgba(70,16,45,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, y - 18);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 19, 0, Math.PI * 2);
      ctx.fillStyle = BALL_COLORS[(i + seed) % BALL_COLORS.length];
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#fff8ec';
      ctx.fill();
    }
    // Bunting swag
    for (let i = 0; i < 8; i++) {
      const x = i * (w / 8);
      const y = 108 + Math.sin((i / 7) * Math.PI) * 26;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w / 8, y + Math.sin(((i + 1) / 7) * Math.PI) * 26 - Math.sin((i / 7) * Math.PI) * 26);
      ctx.lineTo(x + w / 16, y + 42);
      ctx.closePath();
      ctx.fillStyle = BALL_COLORS[(i + seed * 2) % BALL_COLORS.length];
      ctx.fill();
    }
    // Two tables of seated regulars, seen from behind their cards
    for (const [tx, ty, scale] of [[70, 300, 1], [228, 330, 1.15]]) {
      ctx.fillStyle = '#7c4a2d';
      ctx.fillRect(tx - 62 * scale, ty, 124 * scale, 14 * scale);
      ctx.fillRect(tx - 8 * scale, ty + 14 * scale, 16 * scale, 62 * scale);
      for (const dx of [-38, 0, 38]) {
        const hx = tx + dx * scale;
        const hy = ty - 34 * scale;
        ctx.fillStyle = ['#6d1a46', '#14532d', '#1d4ed8'][(dx / 38 + 1 + seed) % 3];
        ctx.beginPath();
        ctx.ellipse(hx, hy + 30 * scale, 21 * scale, 24 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8a5a3b';
        ctx.beginPath();
        ctx.arc(hx, hy, 15 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8e4da';
        ctx.beginPath();
        ctx.arc(hx, hy - 12 * scale, 8 * scale, 0, Math.PI * 2);
        ctx.fill();
        // Bingo card on the table
        ctx.fillStyle = '#fff8ec';
        ctx.fillRect(hx - 13 * scale, ty - 4 * scale, 26 * scale, 9 * scale);
      }
    }
    // Window frame cross
    ctx.fillStyle = '#46102d';
    ctx.fillRect(w / 2 - 7, 0, 14, h);
    ctx.fillRect(0, h / 2 - 7, w, 14);
    ctx.strokeStyle = '#46102d';
    ctx.lineWidth = 22;
    ctx.strokeRect(0, 0, w, h);
  });
}

// The big caller board on the hall's back wall.
function makeBingoBoardTexture() {
  return canvasTexture(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#102136';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f5b82e';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    const letters = 'BINGO';
    const ranges = [[1, 15], [16, 30], [31, 45], [46, 60], [61, 75]];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let row = 0; row < 5; row++) {
      ctx.fillStyle = BALL_COLORS[row];
      ctx.beginPath();
      ctx.arc(86, 66 + row * 92, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 40px Bahnschrift, "Arial Narrow", sans-serif';
      ctx.fillText(letters[row], 86, 68 + row * 92);
      for (let col = 0; col < 10; col++) {
        const n = ranges[row][0] + col + ((row * 3 + col * 7) % 5);
        const lit = (row * 10 + col * 3) % 4 === 0;
        ctx.beginPath();
        ctx.arc(190 + col * 82, 66 + row * 92, 30, 0, Math.PI * 2);
        ctx.fillStyle = lit ? '#ffd23f' : 'rgba(255,255,255,0.14)';
        ctx.fill();
        ctx.fillStyle = lit ? '#102136' : 'rgba(255,255,255,0.55)';
        ctx.font = '700 30px Bahnschrift, "Arial Narrow", sans-serif';
        ctx.fillText(String(Math.min(n, ranges[row][1])), 190 + col * 82, 68 + row * 92);
      }
    }
  });
}

function makeSignTexture(lines, { bg = '#fff8ec', ink = '#46102d', accent = '#e63946' } = {}) {
  return canvasTexture(512, 320, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, i) => {
      ctx.font = `700 ${line.size ?? 64}px Bahnschrift, "Arial Narrow", sans-serif`;
      if (line.color) ctx.fillStyle = line.color;
      ctx.fillText(line.text, w / 2, line.y ?? (h / 2 + (i - (lines.length - 1) / 2) * 78));
      ctx.fillStyle = ink;
    });
  });
}

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts });
const flat = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// A simple low-poly townsperson: coat, head, hair bun, one waving arm.
function makePerson({ coat = '#6d1a46', skin = '#8a5a3b', hair = '#e8e4da', hat = null, seated = false } = {}) {
  const person = new THREE.Group();
  const coatMat = mat(coat, { roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, seated ? 0.35 : 0.62, 4, 10), coatMat);
  body.position.y = seated ? 0.78 : 0.95;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), mat(skin, { roughness: 0.65 }));
  head.position.y = seated ? 1.42 : 1.72;
  head.castShadow = true;
  person.add(body, head);
  if (hat) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16), mat(hat));
    brim.position.y = head.position.y + 0.16;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.3, 16), mat(hat));
    crown.position.y = head.position.y + 0.32;
    person.add(brim, crown);
  } else {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(hair, { roughness: 0.95 }));
    bun.position.set(0, head.position.y + 0.22, -0.1);
    person.add(bun);
  }
  if (!seated) {
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.55, 8), mat('#2b3444'));
      leg.position.set(side * 0.16, 0.28, 0);
      person.add(leg);
    }
  }
  // Arms on shoulder pivots so one can wave
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.38, (seated ? 1.18 : 1.38), 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.62, 8), coatMat);
    arm.position.y = -0.28;
    arm.castShadow = true;
    pivot.add(arm);
    pivot.rotation.z = side * 0.25;
    person.add(pivot);
    arms.push(pivot);
  }
  person.userData.arms = arms;
  return person;
}

// One swag of multicolour string lights / bunting between two points.
function makeSwag(from, to, sag = 0.9, bulbs = 13) {
  const group = new THREE.Group();
  const points = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const p = from.clone().lerp(to, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    points.push(p);
  }
  const wire = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: '#2b1c12' }),
  );
  group.add(wire);
  const bulbGeo = new THREE.SphereGeometry(0.11, 8, 8);
  for (let i = 0; i < bulbs; i++) {
    const t = (i + 0.5) / bulbs;
    const p = from.clone().lerp(to, t);
    p.y -= Math.sin(t * Math.PI) * sag + 0.14;
    const bulb = new THREE.Mesh(bulbGeo, flat(BALL_COLORS[i % BALL_COLORS.length]));
    bulb.position.copy(p);
    group.add(bulb);
    // Pennant between bulbs
    if (i < bulbs - 1) {
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.17, 0.42, 3),
        mat(BALL_COLORS[(i + 3) % BALL_COLORS.length], { side: THREE.DoubleSide }),
      );
      const fp = from.clone().lerp(to, t + 0.5 / bulbs);
      fp.y -= Math.sin((t + 0.5 / bulbs) * Math.PI) * sag + 0.2;
      flag.position.copy(fp);
      flag.rotation.x = Math.PI;
      flag.scale.z = 0.25;
      group.add(flag);
    }
  }
  return group;
}

export function createFinishGate(slope, hillHeight, finishDistance) {
  const group = new THREE.Group();
  slope.add(group);

  const brick = mat('#8a4a3a', { roughness: 0.95 });
  const brickDark = mat('#6e382c', { roughness: 0.95 });
  const cream = mat('#f3e5cf', { roughness: 0.85 });
  const plum = mat('#46102d', { roughness: 0.7 });
  const roofMat = mat('#3d2b3f', { roughness: 0.9 });
  const snowMat = mat('#edf4fc', { roughness: 0.75 });
  const woodMat = mat('#7c4a2d', { roughness: 0.85 });

  // The facade sits a few metres past the finish so Bertie rides *in*.
  // Its middle is a wide, mostly-open entrance — three pairs of glass
  // doors — so she can arrive on any line, not just dead centre.
  const FACADE_Z = -5;
  const HALL_W = 46;
  const HALL_H = 10.5;
  const OPEN_HALF = 15; // entrance opening spans x -15..15
  const OPEN_H = 6.4;

  // Side wings of the facade, with lit windows full of regulars
  for (const side of [-1, 1]) {
    const wingW = HALL_W / 2 - OPEN_HALF;
    const wing = box(wingW, HALL_H, 1.2, brick, side * (OPEN_HALF + wingW / 2), HALL_H / 2, FACADE_Z);
    group.add(wing);
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 6.2),
      new THREE.MeshBasicMaterial({ map: makeWindowTexture(side < 0 ? 0 : 2), toneMapped: false }),
    );
    win.position.set(side * (OPEN_HALF + wingW / 2), 4.1, FACADE_Z + 0.65);
    group.add(win);
    // Corner pilaster + snow cap
    group.add(box(0.9, HALL_H + 0.4, 1.5, brickDark, side * (HALL_W / 2 - 0.2), HALL_H / 2, FACADE_Z));
    group.add(box(wingW + 0.6, 0.35, 1.8, snowMat, side * (OPEN_HALF + wingW / 2), HALL_H + 0.15, FACADE_Z));
  }

  // Frieze band over the entrance carrying the marquee sign
  const friezeH = HALL_H - OPEN_H;
  group.add(box(OPEN_HALF * 2 + 1, friezeH, 1.2, brick, 0, OPEN_H + friezeH / 2, FACADE_Z));
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(27, 3.4),
    new THREE.MeshBasicMaterial({ map: makeHallSignTexture(), toneMapped: false }),
  );
  sign.position.set(0, OPEN_H + friezeH / 2 + 0.1, FACADE_Z + 0.68);
  group.add(sign);
  // Marquee bulbs around the sign, in bingo-ball colours
  const bulbGeo = new THREE.SphereGeometry(0.13, 8, 8);
  const bulbs = [];
  for (let i = 0; i < 26; i++) {
    const x = -13.2 + i * (26.4 / 25);
    for (const y of [OPEN_H + 0.35, HALL_H - 0.25]) {
      const bulb = new THREE.Mesh(bulbGeo, flat(BALL_COLORS[i % BALL_COLORS.length]));
      bulb.position.set(x, y, FACADE_Z + 0.75);
      group.add(bulb);
      bulbs.push(bulb);
    }
  }

  // Gabled roof with snow, set back so the sign stays readable
  for (const side of [-1, 1]) {
    const roofPanel = box(HALL_W * 0.58, 0.35, 17, roofMat, side * HALL_W * 0.24, HALL_H + 2.6, FACADE_Z - 7);
    roofPanel.rotation.z = -side * 0.42;
    const snowPanel = box(HALL_W * 0.58, 0.22, 17.2, snowMat, side * HALL_W * 0.24, HALL_H + 2.85, FACADE_Z - 7);
    snowPanel.rotation.z = -side * 0.42;
    group.add(roofPanel, snowPanel);
  }
  const gable = new THREE.Mesh(new THREE.ConeGeometry(OPEN_HALF + 2, 4.6, 4), brickDark);
  gable.rotation.y = Math.PI / 4;
  gable.scale.set(1.35, 1, 0.32);
  gable.position.set(0, HALL_H + 1.6, FACADE_Z - 0.4);
  group.add(gable);

  // Entrance columns + porch canopy reaching out to the finish line,
  // so crossing it feels like stepping under the hall's awning.
  for (const x of [-OPEN_HALF, -5, 5, OPEN_HALF]) {
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, OPEN_H, 10), cream);
    column.position.set(x, OPEN_H / 2, FACADE_Z + 0.4);
    column.castShadow = true;
    group.add(column);
    group.add(box(1.0, 0.5, 1.0, brickDark, x, 0.25, FACADE_Z + 0.4));
  }
  const canopy = box(OPEN_HALF * 2 + 3, 0.28, 6.4, plum, 0, OPEN_H + 0.35, FACADE_Z + 3.4);
  canopy.rotation.x = 0.1;
  const canopySnow = box(OPEN_HALF * 2 + 3.2, 0.2, 6.5, snowMat, 0, OPEN_H + 0.58, FACADE_Z + 3.4);
  canopySnow.rotation.x = 0.1;
  group.add(canopy, canopySnow);
  // String lights under the canopy edge
  group.add(makeSwag(new THREE.Vector3(-OPEN_HALF - 1, OPEN_H + 0.2, FACADE_Z + 6.4), new THREE.Vector3(0, OPEN_H + 0.45, FACADE_Z + 6.7), 0.7, 11));
  group.add(makeSwag(new THREE.Vector3(0, OPEN_H + 0.45, FACADE_Z + 6.7), new THREE.Vector3(OPEN_HALF + 1, OPEN_H + 0.2, FACADE_Z + 6.4), 0.7, 11));

  // Welcome mat / entry ramp on the snow where the doors are
  const matMesh = box(OPEN_HALF * 2, 0.1, 7.5, mat('#6d1a46', { roughness: 0.95 }), 0, 0.06, FACADE_Z + 3.2);
  matMesh.receiveShadow = true;
  group.add(matMesh);
  const matTrim = box(OPEN_HALF * 2, 0.12, 0.5, mat('#f5b82e'), 0, 0.07, FACADE_Z + 6.8);
  group.add(matTrim);

  // Three pairs of glass double doors that swing open as Bertie nears.
  const doorGlass = new THREE.MeshStandardMaterial({
    color: '#bfe3ea', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.45,
  });
  const doors = [];
  for (const pairX of [-10, 0, 10]) {
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(pairX + side * 2.45, 0, FACADE_Z + 0.35);
      const leaf = new THREE.Group();
      leaf.position.x = -side * 1.22;
      const frame = box(2.45, OPEN_H - 0.5, 0.14, plum, 0, (OPEN_H - 0.5) / 2, 0);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.85, OPEN_H - 1.7), doorGlass);
      glass.position.set(0, (OPEN_H - 0.5) / 2 + 0.35, 0.09);
      const kick = box(2.45, 0.85, 0.18, mat('#f5b82e', { roughness: 0.5 }), 0, 0.45, 0.02);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 8), mat('#d9d9d9', { metalness: 0.7, roughness: 0.3 }));
      handle.position.set(-side * 1.0, 2.6, 0.22);
      leaf.add(frame, glass, kick, handle);
      pivot.add(leaf);
      group.add(pivot);
      doors.push({ pivot, side });
    }
  }

  // ---- Inside the hall (visible through the open doors) ----
  const interior = new THREE.Group();
  group.add(interior);
  // Warm back wall with the caller board
  const backWall = box(HALL_W - 4, HALL_H, 0.8, mat('#f0dcc0', { roughness: 0.95 }), 0, HALL_H / 2, FACADE_Z - 15);
  interior.add(backWall);
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(19, 7.6),
    new THREE.MeshBasicMaterial({ map: makeBingoBoardTexture(), toneMapped: false }),
  );
  board.position.set(0, 5.6, FACADE_Z - 14.5);
  interior.add(board);
  // Side walls + wooden floor so the camera gliding in sees a room
  for (const side of [-1, 1]) {
    interior.add(box(0.8, HALL_H, 15, mat('#e6cfae', { roughness: 0.95 }), side * (HALL_W / 2 - 1.2), HALL_H / 2, FACADE_Z - 7.5));
  }
  const floor = box(HALL_W - 2, 0.15, 16, woodMat, 0, 0.08, FACADE_Z - 7.5);
  floor.receiveShadow = true;
  interior.add(floor);
  // Ceiling beams with hanging bingo balls and string lights
  for (const z of [-3.5, -8, -12.5]) {
    interior.add(box(HALL_W - 4, 0.4, 0.5, woodMat, 0, OPEN_H + 1.6, FACADE_Z + z));
    interior.add(makeSwag(
      new THREE.Vector3(-OPEN_HALF - 3, OPEN_H + 1.3, FACADE_Z + z),
      new THREE.Vector3(OPEN_HALF + 3, OPEN_H + 1.3, FACADE_Z + z),
      1.1, 17,
    ));
  }
  const ballGeo = new THREE.SphereGeometry(0.42, 14, 12);
  for (let i = 0; i < 9; i++) {
    const x = -14 + i * 3.5;
    const drop = 1 + (i % 3) * 0.55;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, drop, 5), mat('#2b1c12'));
    cord.position.set(x, OPEN_H + 1.5 - drop / 2, FACADE_Z - 6);
    const ball = new THREE.Mesh(ballGeo, mat(BALL_COLORS[i % BALL_COLORS.length], { roughness: 0.35 }));
    ball.position.set(x, OPEN_H + 1.5 - drop - 0.4, FACADE_Z - 6);
    ball.castShadow = true;
    interior.add(cord, ball);
  }

  // Rows of tables with seated regulars and their bingo cards.
  // The centre aisle stays clear — that's Bertie's runway to her seat.
  const tableTop = mat('#fff8ec', { roughness: 0.7 });
  const coats = ['#14532d', '#1d4ed8', '#b45309', '#0f766e', '#9d2449', '#5b21b6'];
  const skins = ['#8a5a3b', '#c68863', '#6b4226', '#e0ac8c'];
  let seatIndex = 0;
  for (const z of [-6.5, -10.5]) {
    for (const x of [-13.5, -7.5, 7.5, 13.5]) {
      const table = new THREE.Group();
      table.position.set(x, 0, FACADE_Z + z);
      table.add(box(4.6, 0.18, 1.7, tableTop, 0, 1.02, 0));
      table.add(box(4.2, 0.9, 1.3, woodMat, 0, 0.5, 0));
      for (const dx of [-1.5, 0, 1.5]) {
        const person = makePerson({
          coat: coats[seatIndex % coats.length],
          skin: skins[seatIndex % skins.length],
          seated: true,
        });
        person.position.set(dx, 0.15, 1.15);
        person.rotation.y = Math.PI; // facing the caller board
        table.add(person);
        const card = box(0.62, 0.04, 0.45, mat('#ffffff'), dx, 1.14, 0.35);
        table.add(card);
        const dauber = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.24, 8), mat(BALL_COLORS[seatIndex % BALL_COLORS.length]));
        dauber.position.set(dx + 0.45, 1.22, 0.35);
        table.add(dauber);
        seatIndex++;
      }
      interior.add(table);
    }
  }

  // Doris, already in Bertie's seat at the front table, teacup in hand.
  const dorisTable = new THREE.Group();
  dorisTable.position.set(4.6, 0, FACADE_Z - 12.8);
  dorisTable.add(box(3.4, 0.18, 1.6, tableTop, 0, 1.02, 0));
  dorisTable.add(box(3.0, 0.9, 1.2, woodMat, 0, 0.5, 0));
  const doris = makePerson({ coat: '#9d2449', skin: '#c68863', hat: '#f5b82e', seated: true });
  doris.position.set(0.7, 0.15, 1.1);
  doris.rotation.y = Math.PI - 0.5; // turned toward the door, watching for Bertie
  dorisTable.add(doris);
  const teacup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.16, 12), mat('#ffffff', { roughness: 0.3 }));
  teacup.position.set(0.2, 1.2, 0.3);
  dorisTable.add(teacup);
  // Bertie's empty lucky seat beside her, card already laid out
  const emptyChair = box(0.85, 0.12, 0.85, woodMat, -1.0, 0.62, 1.15);
  const chairBack = box(0.85, 0.95, 0.12, woodMat, -1.0, 1.15, 1.55);
  dorisTable.add(emptyChair, chairBack, box(0.62, 0.04, 0.45, mat('#ffd23f'), -1.0, 1.14, 0.3));
  interior.add(dorisTable);

  // Mr. Henderson at the caller cage, warming up his voice.
  const stage = box(9, 0.7, 3.4, woodMat, -7.5, 0.35, FACADE_Z - 13.2);
  interior.add(stage);
  const henderson = makePerson({ coat: '#14532d', skin: '#6b4226', hair: '#3a3a3a' });
  henderson.position.set(-9.5, 0.7, FACADE_Z - 13.2);
  interior.add(henderson);
  const cage = new THREE.Group();
  cage.position.set(-6.2, 1.55, FACADE_Z - 13.2);
  const cageBall = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), new THREE.MeshStandardMaterial({
    color: '#dbeafe', transparent: true, opacity: 0.3, roughness: 0.15, wireframe: true,
  }));
  cage.add(cageBall);
  for (let i = 0; i < 10; i++) {
    const mini = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), mat(BALL_COLORS[i % BALL_COLORS.length]));
    const a = i * 2.4;
    mini.position.set(Math.cos(a) * 0.45, -0.35 + (i % 3) * 0.3, Math.sin(a) * 0.45);
    cage.add(mini);
  }
  interior.add(cage, box(0.25, 1.5, 0.25, woodMat, -6.2, 0.75, FACADE_Z - 13.2));

  // Hand-painted signs by the door
  for (const [side, lines] of [
    [-1, [{ text: 'BINGO', size: 92, y: 105 }, { text: 'TONIGHT!', size: 92, y: 205 }]],
    [1, [{ text: 'GO', size: 80, y: 95 }, { text: 'BERTIE!', size: 88, y: 200, color: '#e63946' }]],
  ]) {
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 2.25),
      new THREE.MeshBasicMaterial({ map: makeSignTexture(lines), toneMapped: false, side: THREE.DoubleSide }),
    );
    signBoard.position.set(side * (OPEN_HALF + 2.6), 2.2, FACADE_Z + 4.6);
    signBoard.rotation.y = -side * 0.35;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8), woodMat);
    post.position.set(side * (OPEN_HALF + 2.6), 1.0, FACADE_Z + 4.5);
    group.add(signBoard, post);
  }
  // Parked walkers / scooters of the early arrivals, dusted with snow
  for (const [x, color] of [[-19.5, '#4361ee'], [19.8, '#e63946'], [21.5, '#2a9d8f']]) {
    const scooter = new THREE.Group();
    scooter.position.set(x, 0, FACADE_Z + 3.4);
    scooter.add(box(0.7, 0.55, 1.7, mat(color, { roughness: 0.5 }), 0, 0.55, 0));
    scooter.add(box(0.65, 0.18, 0.8, mat('#2b3444'), 0, 0.95, 0.35));
    scooter.add(box(0.75, 0.16, 1.75, snowMat, 0, 0.9, -0.1));
    for (const dz of [-0.65, 0.65]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 12).rotateZ(Math.PI / 2), mat('#1c2430'));
      wheel.position.set(0, 0.3, dz);
      scooter.add(wheel);
    }
    group.add(scooter);
  }

  let arrived = false;
  let doorOpen = 0;
  let time = 0;

  return {
    reset() {
      arrived = false;
      doorOpen = 0;
    },
    // Bertie is in: doors flung wide, Doris looks up from her tea.
    arrive() {
      arrived = true;
    },
    update(distance, dt = 0) {
      time += dt;
      const z = distance - finishDistance;
      group.visible = z > -200 && z < 30;
      if (!group.visible) return;
      group.position.set(curveShift(finishDistance, distance), hillHeight(0, -finishDistance), z);
      // Doors swing open over the last stretch of the approach
      const remaining = finishDistance - distance;
      const target = arrived ? 1 : THREE.MathUtils.smoothstep(95 - remaining, 0, 80);
      doorOpen += (target - doorOpen) * Math.min(1, dt * 3.2 || 1);
      for (const { pivot, side } of doors) {
        pivot.rotation.y = side * doorOpen * 1.85;
      }
      // Marquee bulbs chase; Henderson gestures; Doris waves her teacup arm
      bulbs.forEach((bulb, i) => {
        const on = Math.floor(time * 3 + i) % 2 === 0;
        bulb.scale.setScalar(on ? 1.25 : 0.8);
      });
      henderson.userData.arms[1].rotation.z = -2.4 + Math.sin(time * 2.2) * 0.35;
      doris.userData.arms[0].rotation.z = arrived
        ? 2.5 + Math.sin(time * 7) * 0.4
        : 0.9 + Math.sin(time * 1.4) * 0.12;
      cage.rotation.y += dt * 0.8;
    },
  };
}

function makeYardBannerTexture(label) {
  return canvasTexture(1024, 176, (ctx, w, h) => {
    ctx.fillStyle = '#fff8ec';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6d1a46';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 16, w, 16);
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.arc(44 + i * 86, 34, 13, 0, Math.PI * 2);
      ctx.fillStyle = BALL_COLORS[i % BALL_COLORS.length];
      ctx.fill();
    }
    ctx.fillStyle = '#46102d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 74;
    ctx.font = `700 ${size}px Bahnschrift, "Arial Narrow", sans-serif`;
    while (ctx.measureText(label).width > w - 70 && size > 30) {
      size -= 4;
      ctx.font = `700 ${size}px Bahnschrift, "Arial Narrow", sans-serif`;
    }
    ctx.fillText(label, w / 2, h / 2 + 22);
  });
}

// Neighbors' shortcut gates: a yard arch, a hand-painted banner, and the
// neighbor themselves waving Bertie through (+12s).
const NEIGHBORS = [
  { banner: 'CUT THROUGH MY YARD! +12s', coat: '#0f766e', skin: '#6b4226', hair: '#2b1c12', side: 1 },
  { banner: "MAMA LOU'S SHORTCUT! +12s", coat: '#b45309', skin: '#8a5a3b', hair: '#e8e4da', side: -1 },
];

export function createCheckpoints(slope, hillHeight, marks) {
  const woodMat = mat('#7c4a2d', { roughness: 0.85 });
  const picketMat = mat('#f3e5cf', { roughness: 0.85 });
  const spanHalf = 10.5;

  const gates = marks.map((at, idx) => {
    const neighbor = NEIGHBORS[idx % NEIGHBORS.length];
    const group = new THREE.Group();
    slope.add(group);

    // Wooden yard-gate posts with snow caps and string lights
    for (const side of [-1, 1]) {
      group.add(box(0.42, 5.6, 0.42, woodMat, side * spanHalf, 2.8, 0));
      group.add(box(0.7, 0.3, 0.7, mat('#edf4fc'), side * spanHalf, 5.75, 0));
      // Picket fence running off to the edge of the street
      for (let i = 0; i < 9; i++) {
        const picket = box(0.16, 1.25, 0.08, picketMat, side * (spanHalf + 0.8 + i * 0.95), 0.62, 0);
        picket.rotation.y = side * 0.5;
        group.add(picket);
      }
      const rail = box(8.6, 0.14, 0.08, picketMat, side * (spanHalf + 4.4), 0.95, -side * 1.9);
      rail.rotation.y = side * 0.5;
      group.add(rail);
    }
    group.add(box(spanHalf * 2 + 1, 0.35, 0.35, woodMat, 0, 5.45, 0));
    group.add(makeSwag(
      new THREE.Vector3(-spanHalf, 5.3, 0.3),
      new THREE.Vector3(spanHalf, 5.3, 0.3),
      0.8, 15,
    ));

    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(spanHalf * 2 - 1, 1.9),
      new THREE.MeshBasicMaterial({ map: makeYardBannerTexture(neighbor.banner), toneMapped: false, side: THREE.DoubleSide }),
    );
    banner.position.set(0, 4.15, 0.15);
    group.add(banner);

    // The neighbor, waving her through from beside the gate
    const person = makePerson(neighbor);
    person.position.set(neighbor.side * (spanHalf + 1.6), 0, 1.2);
    person.rotation.y = -neighbor.side * 0.4;
    group.add(person);
    // A casserole dish waiting on the fence post, because of course
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.22, 14), mat('#4361ee', { roughness: 0.4 }));
    dish.position.set(neighbor.side * spanHalf, 6.05, 0);
    group.add(dish);

    return { group, at, cleared: false, person, waveSide: neighbor.side };
  });

  let time = 0;
  return {
    reset() {
      for (const g of gates) g.cleared = false;
    },
    update(distance, onClear, dt = 0) {
      time += dt;
      for (const g of gates) {
        const z = distance - g.at;
        g.group.visible = z > -185 && z < 18;
        if (g.group.visible) {
          g.group.position.set(curveShift(g.at, distance), hillHeight(0, -g.at), z);
          const arm = g.person.userData.arms[g.waveSide > 0 ? 0 : 1];
          arm.rotation.z = (g.waveSide > 0 ? 1 : -1) * (2.55 + Math.sin(time * 6) * 0.45);
          g.person.position.y = Math.abs(Math.sin(time * 3)) * 0.06;
        }
        if (!g.cleared && distance >= g.at) {
          g.cleared = true;
          onClear(g.at);
        }
      }
    },
    nextAt(distance) {
      const next = gates.find((g) => !g.cleared && g.at > distance);
      return next ? next.at : null;
    },
  };
}
