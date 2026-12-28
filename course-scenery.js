// Multi-slope alpine resort scenery & physical course boundaries:
// - Left & right Olympic Snowboard Cross B-netting safety fences + slalom marker flags
// - Flanking multi-ridge valley mountains (left/right slopes + mid-ground peaks + distant alpine massif)
// - Animated alpine chairlift towers, haul cable & moving chairs up the left mountainside
// - Snow-laden timber mountain chalets (with warm amber windows) & granite boulders outside the fences
import * as THREE from 'three';

function makeNettingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  // Semi-transparent bright alpine safety orange mesh
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(255, 98, 24, 0.28)';
  ctx.fillRect(0, 12, 256, 104);
  // Crisp diamond safety-net grid
  ctx.strokeStyle = 'rgba(255, 108, 28, 0.92)';
  ctx.lineWidth = 3;
  for (let x = -128; x < 384; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x + 104, 116);
    ctx.moveTo(x + 104, 12);
    ctx.lineTo(x, 116);
    ctx.stroke();
  }
  // Bold navy & white race top/bottom reinforcement bands
  ctx.fillStyle = '#0f2036';
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 114, 256, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 14, 256, 4);
  // Subtle gold racing chevrons along the top band
  ctx.fillStyle = '#ffd23f';
  for (let x = 16; x < 256; x += 64) {
    ctx.fillRect(x, 4, 24, 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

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

// Builds a sculpted snow-and-granite mountain range mesh with realistic snow-on-flat-slopes shading
function buildMountainRange({ width, depth, segX, segZ, height, seedX, seedZ, rockMaps, profile }) {
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const { position } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const factor = profile(x / width, z / depth);
    const h = ridges(x / 72 + seedX, z / 72 + seedZ) * height * factor;
    position.setY(i, h);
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

// Adds multiple surrounding alpine mountain ranges (flanking canyon slopes, twin mid peaks, distant massif)
export function addAlpinePanorama(scene, rockMaps) {
  // 1. Left & right towering valley slopes (Whistler / Chamonix canyon feel)
  for (const side of [-1, 1]) {
    const flank = buildMountainRange({
      width: 240,
      depth: 440,
      segX: 56,
      segZ: 90,
      height: 118,
      seedX: side < 0 ? 4.2 : 11.8,
      seedZ: side < 0 ? 2.5 : 8.4,
      rockMaps,
      profile: (nx, nz) => {
        // Rise steeply moving outward away from the center valley, taper gently near behind-camera
        const away = side < 0 ? 0.5 - nx : nx + 0.5;
        const slopeRise = THREE.MathUtils.smoothstep(away, 0.08, 0.85);
        const depthFade = THREE.MathUtils.smoothstep(0.55 - nz, 0, 0.35);
        return slopeRise * (0.45 + 0.55 * depthFade);
      },
    });
    flank.position.set(side * 145, -18, -165);
    scene.add(flank);
  }

  // 2. High-altitude distant Matterhorn-style massif rising behind the mid-ground peaks
  const massif = buildMountainRange({
    width: 820,
    depth: 220,
    segX: 160,
    segZ: 50,
    height: 195,
    seedX: 16.4,
    seedZ: 19.2,
    rockMaps,
    profile: (nx, nz) => {
      const back = 0.5 - nz;
      const edge = 1 - Math.abs(nx) * 0.35;
      return THREE.MathUtils.smoothstep(back, 0, 0.72) * edge;
    },
  });
  massif.position.set(0, -44, -360);
  scene.add(massif);
}

// Builds a snow-laden wooden alpine chalet / mountain lodge mesh group
function makeChaletMesh() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.85 });
  const stone = new THREE.MeshStandardMaterial({ color: '#566370', roughness: 0.9 });
  const roofSnow = new THREE.MeshStandardMaterial({ color: '#edf4fc', roughness: 0.75 });
  const roofTrim = new THREE.MeshStandardMaterial({ color: '#2b1c12', roughness: 0.8 });
  const glowWin = new THREE.MeshBasicMaterial({ color: '#ffcb6b', toneMapped: false });

  // Stone foundation
  const base = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.8, 5.2), stone);
  base.position.y = 0.9;
  // Timber upper lodge body
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.8, 4.8), wood);
  cabin.position.y = 3.1;
  cabin.castShadow = true;
  // Steep snow-covered alpine gable roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.1, 2.6, 4), roofSnow);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 5.75;
  roof.castShadow = true;
  const eave = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.22, 5.4), roofTrim);
  eave.position.y = 4.52;
  // Warm glowing chalet windows on front & sides
  for (const wx of [-1.5, 0, 1.5]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.95), glowWin);
    win.position.set(wx, 3.2, 2.43);
    g.add(win);
  }
  for (const side of [-1, 1]) {
    const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.95), glowWin);
    sideWin.position.set(side * 3.03, 3.2, 0);
    sideWin.rotation.y = side * Math.PI / 2;
    g.add(sideWin);
  }
  g.add(base, cabin, roof, eave);
  return g;
}

// Builds a classic steel alpine ski-lift pylon tower
function makeLiftTower() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#28384d', roughness: 0.45, metalness: 0.65 });
  const accent = new THREE.MeshStandardMaterial({ color: '#f5b82e', roughness: 0.4, metalness: 0.25 });

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 10.5, 8), steel);
  mast.position.y = 5.25;
  mast.castShadow = true;
  const cross = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.32, 0.32), steel);
  cross.position.y = 10.1;
  cross.castShadow = true;
  for (const side of [-1.9, 1.9]) {
    const sheave = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12).rotateZ(Math.PI / 2), accent);
    sheave.position.set(side, 9.9, 0);
    g.add(sheave);
  }
  g.add(mast, cross);
  return g;
}

function makeLiftChair() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: '#1a2738', roughness: 0.5, metalness: 0.5 });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#d9483b', roughness: 0.55 });
  const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 6), dark);
  hanger.position.y = -0.95;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.65), seatMat);
  seat.position.set(0, -1.9, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 0.12), seatMat);
  back.position.set(0, -1.52, -0.28);
  g.add(hanger, seat, back);
  return g;
}

export function createCourseScenery(slope, { hillHeight, halfWidth }) {
  const boundaryX = halfWidth + 0.15;

  // 1. Physical Left & Right B-Netting Safety Fences + Marker Poles (Instanced for blazing speed)
  const SEG_LEN = 12;
  const SEG_COUNT = 16; // 16 * 12 = 192 m visible stretch along each side
  const netMat = new THREE.MeshStandardMaterial({
    map: makeNettingTexture(),
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.6,
    alphaTest: 0.08,
  });
  const netGeo = new THREE.PlaneGeometry(SEG_LEN, 1.55);
  netGeo.rotateY(Math.PI / 2);
  const netMesh = new THREE.InstancedMesh(netGeo, netMat, SEG_COUNT * 2);
  netMesh.frustumCulled = false;

  const poleMat = new THREE.MeshStandardMaterial({ color: '#14263d', roughness: 0.45, metalness: 0.4 });
  const poleGeo = new THREE.CylinderGeometry(0.065, 0.08, 2.05, 8);
  const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, SEG_COUNT * 2);
  poleMesh.castShadow = true;
  poleMesh.frustumCulled = false;

  // Alternating red & blue alpine slalom pennants just inside the safety fence
  const flagRedMat = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.5, side: THREE.DoubleSide });
  const flagBlueMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.5, side: THREE.DoubleSide });
  const flagGeo = new THREE.PlaneGeometry(0.65, 0.42);
  const redFlags = new THREE.InstancedMesh(flagGeo, flagRedMat, SEG_COUNT);
  const blueFlags = new THREE.InstancedMesh(flagGeo, flagBlueMat, SEG_COUNT);
  redFlags.frustumCulled = blueFlags.frustumCulled = false;

  slope.add(netMesh, poleMesh, redFlags, blueFlags);

  // 2. Alpine Chairlift line marching up the left mountainside (x = -halfWidth - 9)
  const LIFT_X = -(halfWidth + 9.5);
  const LIFT_STEP = 56;
  const LIFT_TOWERS = 4;
  const towers = Array.from({ length: LIFT_TOWERS }, () => {
    const t = makeLiftTower();
    slope.add(t);
    return t;
  });

  // Overhead twin ski-lift haul cables spanning the visible hillside
  const cableMat = new THREE.MeshBasicMaterial({ color: '#1e2c3d' });
  const cables = [-1.9, 1.9].map((dx) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 210, 5).rotateX(Math.PI / 2), cableMat);
    c.position.set(LIFT_X + dx, 10.5, -80);
    c.frustumCulled = false;
    slope.add(c);
    return c;
  });

  // Animated suspended chairlift cabins gliding steadily up the mountain!
  const CHAIR_COUNT = 8;
  const chairs = Array.from({ length: CHAIR_COUNT }, (_, i) => {
    const ch = makeLiftChair();
    ch.userData = { side: i % 2 === 0 ? -1.9 : 1.9, offset: (i / CHAIR_COUNT) * 200 };
    slope.add(ch);
    return ch;
  });

  // 3. Snow-laden timber mountain chalets nestled on the outer flanks
  const CHALET_STEP = 155;
  const chalets = Array.from({ length: 4 }, (_, i) => {
    const ch = makeChaletMesh();
    ch.userData = { side: i % 2 === 0 ? 1 : -1, index: i };
    slope.add(ch);
    return ch;
  });

  // 4. Sculpted snow-dusted granite boulders lining the outer steep banks (outside the fencing)
  const BOULDER_COUNT = 36;
  const boulderGeo = new THREE.DodecahedronGeometry(1.5, 1);
  const boulderMat = new THREE.MeshStandardMaterial({ color: '#6b7888', roughness: 0.92, flatShading: true });
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, BOULDER_COUNT);
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  boulders.frustumCulled = false;
  slope.add(boulders);
  const boulderSpecs = Array.from({ length: BOULDER_COUNT }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const h1 = hash(i * 1.7, 3.1);
    const h2 = hash(i * 2.9, 8.7);
    return {
      side,
      x: side * (halfWidth + 4.5 + h1 * 18),
      period: 185,
      offset: (i / BOULDER_COUNT) * 185,
      sx: 0.9 + h2 * 1.4,
      sy: 0.7 + h1 * 0.9,
      sz: 0.9 + hash(i, 5.4) * 1.3,
      rotY: h1 * Math.PI * 2,
    };
  });

  const mat4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  let liftPhase = 0;

  return {
    update(dt, distance) {
      liftPhase += dt * 4.5;

      // Update repeating B-netting & slalom markers cleanly anchored to hillHeight
      const baseSeg = Math.floor(distance / SEG_LEN);
      let netIdx = 0;
      let redIdx = 0;
      let blueIdx = 0;
      for (let i = -2; i < SEG_COUNT - 2; i++) {
        const segNum = baseSeg + i;
        const along = -segNum * SEG_LEN;
        const z = along + distance;
        for (const side of [-1, 1]) {
          const x = side * boundaryX;
          const y = hillHeight(x, along);
          // Net panel centered between poles
          pos.set(x, y + 0.78, z - SEG_LEN * 0.5);
          quat.identity();
          scl.set(1, 1, 1);
          mat4.compose(pos, quat, scl);
          netMesh.setMatrixAt(netIdx, mat4);

          // Fence upright pole
          pos.set(x, y + 0.98, z);
          mat4.compose(pos, quat, scl);
          poleMesh.setMatrixAt(netIdx, mat4);
          netIdx++;

          // Alternating slalom flags along the top of every other pole
          if (Math.abs(segNum) % 2 === (side < 0 ? 0 : 1)) {
            pos.set(x - side * 0.36, y + 1.65, z);
            mat4.compose(pos, quat, scl);
            if (side < 0 && redIdx < SEG_COUNT) redFlags.setMatrixAt(redIdx++, mat4);
            else if (side > 0 && blueIdx < SEG_COUNT) blueFlags.setMatrixAt(blueIdx++, mat4);
          }
        }
      }
      netMesh.count = netIdx;
      poleMesh.count = netIdx;
      redFlags.count = redIdx;
      blueFlags.count = blueIdx;
      netMesh.instanceMatrix.needsUpdate = true;
      poleMesh.instanceMatrix.needsUpdate = true;
      redFlags.instanceMatrix.needsUpdate = true;
      blueFlags.instanceMatrix.needsUpdate = true;

      // Update ski-lift towers along the left slope
      const baseTower = Math.floor(distance / LIFT_STEP);
      for (let i = 0; i < LIFT_TOWERS; i++) {
        const tNum = baseTower + i;
        const along = -tNum * LIFT_STEP - 18;
        const z = along + distance;
        const y = hillHeight(LIFT_X, along);
        towers[i].position.set(LIFT_X, y - 0.3, z);
      }
      const cableBaseY = hillHeight(LIFT_X, -distance - 50) + 9.95;
      for (const c of cables) c.position.y = cableBaseY;

      // Move lift chairs steadily along the cables
      for (const ch of chairs) {
        const dir = ch.userData.side < 0 ? 1 : -1;
        const raw = ((ch.userData.offset + distance + liftPhase * dir) % 200 + 200) % 200;
        const z = raw - 180;
        ch.position.set(LIFT_X + ch.userData.side, cableBaseY, z);
        ch.rotation.y = dir < 0 ? Math.PI : 0;
      }

      // Update timber mountain chalets on the outer flanks
      const baseChalet = Math.floor(distance / CHALET_STEP);
      for (let i = 0; i < chalets.length; i++) {
        const cNum = baseChalet + i;
        const along = -(cNum * CHALET_STEP + 65);
        const z = along + distance;
        const side = Math.abs(cNum) % 2 === 0 ? 1 : -1;
        const cx = side * (halfWidth + 15);
        const cy = hillHeight(cx, along);
        chalets[i].position.set(cx, cy - 0.85, z);
        chalets[i].rotation.y = side > 0 ? -Math.PI * 0.42 : Math.PI * 0.42;
        chalets[i].visible = z > -185 && z < 24;
      }

      // Update snow-dusted granite boulders on outer banks
      for (let i = 0; i < BOULDER_COUNT; i++) {
        const b = boulderSpecs[i];
        const raw = ((b.offset + distance) % b.period + b.period) % b.period;
        const z = raw - 170;
        const along = z - distance;
        const y = hillHeight(b.x, along);
        pos.set(b.x, y - b.sy * 0.25, z);
        quat.setFromAxisAngle(up, b.rotY);
        scl.set(b.sx, b.sy, b.sz);
        mat4.compose(pos, quat, scl);
        boulders.setMatrixAt(i, mat4);
      }
      boulders.instanceMatrix.needsUpdate = true;
    },
  };
}
