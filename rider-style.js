// Restyles the rider into Grandma Bertie (short for Alberta), spunky Black grandma pro snowboarder:
// - Long grey hair flowing from underneath her cozy cream knit beanie
// - Gold-rimmed glasses, rich warm brown skin, berry-plum winter coat & charcoal snow pants
// - Long trailing knitted burgundy-and-gold scarf with live wind flutter
// - Lucky quilted bingo purse slung on her arm (she refuses to put it down!)
import * as THREE from 'three';

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h * 360, s, l];
}

function recolorRiderTexture(material) {
  const map = material.map;
  const img = map?.image;
  if (!img || !img.width || !img.height) return;

  const w = img.width;
  const h = img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (r < 8 && g < 8 && b < 8) continue;

      const [hue, sat, lum] = rgbToHsl(r, g, b);

      // 1. Tinted rose-gold pro glasses/goggles lens
      if (u > 0.54 && u < 0.69 && v > 0.40 && v < 0.68 && (g > r || lum > 0.06)) {
        const t = THREE.MathUtils.clamp((v - 0.41) / 0.26, 0, 1);
        data[idx] = Math.round(THREE.MathUtils.lerp(245, 205, t));
        data[idx + 1] = Math.round(THREE.MathUtils.lerp(182, 92, t));
        data[idx + 2] = Math.round(THREE.MathUtils.lerp(76, 138, t));
        continue;
      }

      // 2. Warm rich mahogany brown skin on lower face
      if (u > 0.70 && u < 0.82 && v > 0.51 && v < 0.62 && sat > 0.25 && hue < 45) {
        const shade = THREE.MathUtils.clamp(lum / 0.65, 0.72, 1.15);
        data[idx] = Math.min(255, Math.round(104 * shade));
        data[idx + 1] = Math.min(255, Math.round(58 * shade));
        data[idx + 2] = Math.min(255, Math.round(36 * shade));
        continue;
      }

      // 3. Cozy warm cream knit beanie
      if (((u > 0.78 && v > 0.58 && v < 0.90) || (u < 0.26 && v < 0.16) || (u > 0.40 && u < 0.56 && v < 0.16)) && lum < 0.35 && sat > 0.04) {
        const knitRib = Math.sin(x * 0.42) * 8 + Math.sin(y * 0.25) * 4;
        data[idx] = THREE.MathUtils.clamp(Math.round(238 + knitRib), 0, 255);
        data[idx + 1] = THREE.MathUtils.clamp(Math.round(227 + knitRib), 0, 255);
        data[idx + 2] = THREE.MathUtils.clamp(Math.round(212 + knitRib), 0, 255);
        continue;
      }

      // 4. Sensible stylish berry-plum winter coat
      if (hue >= 195 && hue <= 255 && sat > 0.35 && lum > 0.16) {
        const shade = THREE.MathUtils.clamp(lum / 0.45, 0.65, 1.25);
        data[idx] = Math.min(255, Math.round(146 * shade));
        data[idx + 1] = Math.min(255, Math.round(32 * shade));
        data[idx + 2] = Math.min(255, Math.round(96 * shade));
        continue;
      }

      // 5. Replace old whale logo with clean plum coat fabric
      if (v > 0.66 && v < 0.94 && u > 0.24 && u < 0.54 && sat < 0.18 && lum > 0.65) {
        data[idx] = 112;
        data[idx + 1] = 24;
        data[idx + 2] = 70;
        continue;
      }

      // 6. Charcoal snow pants
      if ((hue <= 38 || hue >= 345) && sat > 0.42 && lum > 0.25) {
        const shade = THREE.MathUtils.clamp(lum / 0.62, 0.7, 1.25);
        data[idx] = Math.min(255, Math.round(14 * shade));
        data[idx + 1] = Math.min(255, Math.round(92 * shade));
        data[idx + 2] = Math.min(255, Math.round(96 * shade));
        continue;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Gold "'87" vintage trim stripes on sleeves & beanie cuff
  ctx.save();
  ctx.fillStyle = '#f2b830';
  ctx.fillRect(w * 0.06, h * 0.49, w * 0.19, h * 0.018);
  ctx.fillRect(w * 0.27, h * 0.51, w * 0.19, h * 0.018);
  ctx.fillStyle = '#f5ede2';
  ctx.fillRect(w * 0.06, h * 0.512, w * 0.19, h * 0.01);
  ctx.fillRect(w * 0.27, h * 0.532, w * 0.19, h * 0.01);
  ctx.fillStyle = '#0e7c86';
  ctx.fillRect(w * 0.06, h * 0.528, w * 0.19, h * 0.02);
  ctx.fillRect(w * 0.27, h * 0.548, w * 0.19, h * 0.02);
  ctx.fillStyle = '#e6a825';
  ctx.fillRect(w * 0.78, h * 0.655, w * 0.16, h * 0.014);
  ctx.fillStyle = '#7a1e52';
  ctx.fillRect(w * 0.78, h * 0.675, w * 0.16, h * 0.03);
  ctx.restore();

  const styled = new THREE.CanvasTexture(canvas);
  styled.colorSpace = THREE.SRGBColorSpace;
  styled.flipY = map.flipY;
  styled.wrapS = map.wrapS;
  styled.wrapT = map.wrapT;
  styled.anisotropy = 8;
  styled.needsUpdate = true;

  material.map = styled;
  material.roughness = 0.64;
  material.needsUpdate = true;
}

function makeScarfTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e63946';
  ctx.fillRect(0, 0, 128, 256);
  // Warm gold & cream knit stripes
  for (let y = 12; y < 256; y += 36) {
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(0, y, 128, 9);
    ctx.fillStyle = '#f8efe4';
    ctx.fillRect(0, y + 12, 128, 5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeDoorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  // Rich warm painted/stained solid-oak front door base
  ctx.fillStyle = '#6d1a46';
  ctx.fillRect(0, 0, 256, 512);
  // Subtle wood grain lines
  ctx.strokeStyle = 'rgba(40, 8, 28, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 6; x < 256; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + Math.sin(x) * 3, 512);
    ctx.stroke();
  }
  // Classic 4-panel raised front-door molding
  const drawPanel = (x, y, w, h) => {
    ctx.fillStyle = '#571233';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c98a2d';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
    ctx.fillStyle = '#7d2154';
    ctx.fillRect(x + 12, y + 12, w - 24, h - 24);
  };
  drawPanel(28, 36, 88, 176);
  drawPanel(140, 36, 88, 176);
  drawPanel(28, 286, 88, 188);
  drawPanel(140, 286, 88, 188);
  // Crisp brass house-number plaque near the nose ("42")
  ctx.fillStyle = '#e8b638';
  ctx.fillRect(94, 224, 68, 44);
  ctx.strokeStyle = '#5c3a0e';
  ctx.lineWidth = 3;
  ctx.strokeRect(94, 224, 68, 44);
  ctx.fillStyle = '#1f140a';
  ctx.font = '700 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('42', 128, 247);
  // Outer door frame trim
  ctx.strokeStyle = '#0e7c86';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 502);

  // Painted bingo-ball motif between the panels, gold edge stripes
  ctx.fillStyle = '#f2b830';
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(242, 0, 14, 512);
  ctx.fillStyle = '#0e7c86';
  ctx.fillRect(14, 0, 7, 512);
  ctx.fillRect(235, 0, 7, 512);
  ctx.beginPath();
  ctx.arc(128, 140, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#f8efe4';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#c22f3d';
  ctx.stroke();
  ctx.fillStyle = '#6d1a46';
  ctx.font = '800 58px Georgia, serif';
  ctx.fillText('B', 128, 143);
  ctx.beginPath();
  ctx.arc(128, 382, 40, 0, Math.PI * 2);
  ctx.fillStyle = '#0e7c86';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#f2b830';
  ctx.stroke();
  ctx.fillStyle = '#f8efe4';
  ctx.font = '800 34px Georgia, serif';
  ctx.fillText('42', 128, 384);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function styleRider(model) {
  let headBone = null;
  let chestBone = null;
  let leftForearm = null;
  let boardBone = null;
  const handBones = [];
  const footBones = [];
  model.traverse((node) => {
    if (node.isBone) {
      if (/^spine\.?006(_\d+)?$/i.test(node.name)) headBone = node;
      if (/^spine\.?003(_\d+)?$/i.test(node.name)) chestBone = node;
      if (/^forearm\.?L(_\d+)?$/i.test(node.name)) leftForearm = node;
      if (/^Snowboard(_\d+)?$/i.test(node.name)) boardBone = node;
      if (/^hand\.[LR](_\d+)?$/i.test(node.name)) handBones.push(node);
      if (/^foot\.[LR](_\d+)?$/i.test(node.name)) footBones.push(node);
    }
    if (node.isMesh && node.name === 'Object_9') {
      // Hide the old pink plastic snowboard. Grandma Bertie rides her ripped-off Front Door!
      node.visible = false;
    }
    if (node.isMesh && node.name !== 'Object_9' && !node.material.transparent && node.material.map) {
      recolorRiderTexture(node.material);
    }
  });

  if (!headBone) return { update() {} };

  // Attach Grandma Bertie's 3D Solid-Oak Front Door (with brass doorknob & torn hinges!) to the Snowboard bone
  if (boardBone) {
    const doorGroup = new THREE.Group();
    doorGroup.name = 'FrontDoorBoard';
    const doorMat = new THREE.MeshStandardMaterial({ map: makeDoorTexture(), roughness: 0.62, metalness: 0.08 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#f2be35', roughness: 0.25, metalness: 0.88 });
    const darkStrap = new THREE.MeshStandardMaterial({ color: '#241a28', roughness: 0.7 });

    // Door slab: aligned along the board's X axis (Snowboard bone faces sideways in rest pose)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.075, 0.56), doorMat);
    slab.position.set(0, 0.04, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    doorGroup.add(slab);

    // 3D Brass Doorknob + escutcheon backplate sticking up on the right edge!
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.09), brassMat);
    plate.position.set(0.18, 0.082, 0.21);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.07, 10), brassMat);
    stem.position.set(0.18, 0.115, 0.21);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), brassMat);
    knob.position.set(0.18, 0.16, 0.21);
    knob.castShadow = true;
    doorGroup.add(plate, stem, knob);

    // Three brass door hinges along the opposite edge (still bent from ripping it off the doorframe!)
    for (const hx of [-0.56, 0, 0.56]) {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.06), brassMat);
      hinge.position.set(hx, 0.06, -0.285);
      doorGroup.add(hinge);
    }

    // Gold edge rails so the door-board pops against snow
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.085, 0.045), brassMat);
      rail.position.set(0, 0.045, side * 0.285);
      doorGroup.add(rail);
    }
    // Her front-door wreath, still riding along near the nose
    const wreath = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.038, 8, 20),
      new THREE.MeshStandardMaterial({ color: '#1e6b3a', roughness: 0.85 }),
    );
    wreath.rotation.x = Math.PI / 2;
    wreath.position.set(0.58, 0.1, 0);
    wreath.castShadow = true;
    doorGroup.add(wreath);
    const berryMat = new THREE.MeshStandardMaterial({ color: '#c22f3d', roughness: 0.4 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), berryMat);
      berry.position.set(0.58 + Math.cos(a) * 0.13, 0.135, Math.sin(a) * 0.13);
      doorGroup.add(berry);
    }
    // Two boot bindings bolted across the door: base plate, highback, strap
    for (const bx of [-0.26, 0.28]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.38), darkStrap);
      base.position.set(bx, 0.095, 0);
      const highback = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.17, 0.035), darkStrap);
      highback.position.set(bx, 0.17, -0.18);
      highback.rotation.x = -0.22;
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 14, Math.PI), brassMat);
      strap.position.set(bx, 0.12, 0.02);
      strap.rotation.y = Math.PI / 2;
      doorGroup.add(base, highback, strap);
    }

    boardBone.add(doorGroup);
  }

  // Grandma Bertie's signature silver-grey hair, gold jewelry, warm brown skin, scarf & lucky purse
  const silverHairMat = new THREE.MeshStandardMaterial({ color: '#cfd6df', roughness: 0.58, metalness: 0.08 });
  const saltPepperMat = new THREE.MeshStandardMaterial({ color: '#8e98a6', roughness: 0.62, metalness: 0.06 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f2be35', roughness: 0.24, metalness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#5c331c', roughness: 0.55, metalness: 0.02 });
  const lipMat = new THREE.MeshStandardMaterial({ color: '#6b2236', roughness: 0.35, metalness: 0.04 });
  const beanieMat = new THREE.MeshStandardMaterial({ color: '#efe4d4', roughness: 0.88 });

  const accessories = new THREE.Group();
  accessories.name = 'GrandmaBertieStyling';
  headBone.add(accessories);

  // 1. Cozy cream knit beanie pom-pom
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#f2b830', roughness: 0.9 }));
  pom.position.set(0, 0.315, -0.045);
  pom.scale.set(1.05, 0.92, 1.05);
  pom.castShadow = true;
  accessories.add(pom);

  // Plum beanie cuff with gold stripe, goggles pushed up on the beanie:
  // teal strap around the hat, reflective gold-teal lens resting above her brow
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.034, 10, 24),
    new THREE.MeshStandardMaterial({ color: '#6d1a46', roughness: 0.85 }));
  cuff.position.set(0, 0.105, -0.01);
  cuff.rotation.x = Math.PI / 2 - 0.12;
  cuff.castShadow = true;
  accessories.add(cuff);
  const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.02, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#0e7c86', roughness: 0.7 }));
  goggleStrap.position.set(0, 0.185, -0.015);
  goggleStrap.rotation.x = Math.PI / 2 - 0.3;
  accessories.add(goggleStrap);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 12),
    new THREE.MeshStandardMaterial({ color: '#19b8c4', roughness: 0.12, metalness: 0.85, emissive: '#7a4a08', emissiveIntensity: 0.35 }));
  lens.scale.set(1.45, 0.62, 0.55);
  lens.position.set(0, 0.215, 0.105);
  lens.rotation.x = -0.42;
  lens.castShadow = true;
  const lensFrame = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.016, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#241a28', roughness: 0.5 }));
  lensFrame.scale.set(1.45, 0.62, 1);
  lensFrame.position.copy(lens.position);
  lensFrame.rotation.x = -0.42;
  accessories.add(lens, lensFrame);

  // 2. Sculpted silver-grey braided bun tucked neatly at the back of her beanie + silver side twists
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.092, 14, 12), silverHairMat);
  bun.position.set(0, 0.075, -0.185);
  bun.scale.set(1.12, 0.95, 0.92);
  bun.castShadow = true;
  const bunBand = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.014, 8, 18), goldMat);
  bunBand.position.set(0, 0.075, -0.155);
  bunBand.rotation.x = Math.PI * 0.08;
  accessories.add(bun, bunBand);

  // Subtle silver-grey curls/braids framing under the beanie rim
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.36;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), i % 2 === 0 ? silverHairMat : saltPepperMat);
    puff.position.set(Math.sin(a) * 0.135, 0.045, -Math.cos(a) * 0.135);
    accessories.add(puff);
  }

  // Long grey hair flowing from underneath her hat: tapered ribbon locks
  // down her back and sides. Each lock pivots at the beanie rim so the
  // update loop can stream it behind her with speed, lean, and air.
  // Vertex colours give silver, mid grey, and darker strands so the hair
  // still reads against snow at phone size. Eleven cheap ribbons, no sim.
  const hairMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.72, metalness: 0.04, side: THREE.DoubleSide,
  });
  const hairLocks = [];
  const hairShades = ['#e2e8f0', '#aeb8c4', '#7d8794', '#cbd5e1', '#94a3b8'];
  function makeHairLock(length, width, phase, shade) {
    const segments = 7;
    const positions = [];
    const colors = [];
    const indices = [];
    const base = new THREE.Color(shade);
    const tip = base.clone().multiplyScalar(0.82);
    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      const y = -length * t;
      // Gentle S curve backward, so locks rest over her coat and scarf
      const z = -0.015 - Math.sin(t * Math.PI * 0.72) * 0.075;
      const x = Math.sin(t * 4.2 + phase) * 0.012 * t;
      const half = width * 0.5 * (1 - t * 0.82);
      positions.push(x - half, y, z, x + half, y, z);
      const c = base.clone().lerp(tip, t);
      colors.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if (s < segments) {
        const a = s * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const lock = new THREE.Mesh(geo, hairMat);
    lock.castShadow = true;
    lock.frustumCulled = false;
    return lock;
  }
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.27; // around the back and sides of the beanie rim
    const pivot = new THREE.Group();
    pivot.name = 'BertieHairLock';
    pivot.position.set(Math.sin(a) * 0.148, 0.052, -Math.cos(a) * 0.148);
    pivot.rotation.y = -a; // ribbon width runs tangent to her head
    const centre = 1 - Math.abs(i) / 6;
    const lock = makeHairLock(
      0.7 + centre * 0.26,
      0.09 + centre * 0.03,
      i * 1.37,
      hairShades[Math.abs(i) % hairShades.length],
    );
    pivot.add(lock);
    accessories.add(pivot);
    hairLocks.push({ pivot, phase: i * 1.37, side: Math.sign(i) });
  }

  // 3. Warm deep-brown lower face + berry lipstick + gold hoop earrings
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), skinMat);
  face.position.set(0, 0.025, 0.088);
  face.scale.set(0.96, 0.90, 0.88);
  accessories.add(face);

  const lips = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), lipMat);
  lips.position.set(0, -0.012, 0.184);
  lips.scale.set(1.38, 0.50, 0.52);
  accessories.add(lips);

  const cheekMat = new THREE.MeshStandardMaterial({ color: '#a04a3a', roughness: 0.6 });
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), cheekMat);
    cheek.position.set(side * 0.072, -0.005, 0.15);
    cheek.scale.set(1, 0.75, 0.55);
    accessories.add(cheek);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.005, 8, 18), goldMat);
    rim.position.set(side * 0.052, 0.062, 0.178);
    accessories.add(rim);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.009, 0.01), silverHairMat);
    brow.position.set(side * 0.052, 0.115, 0.172);
    brow.rotation.z = side * -0.14;
    accessories.add(brow);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.006, 0.008), goldMat);
  bridge.position.set(0, 0.066, 0.18);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 8, 16, Math.PI * 0.85), lipMat);
  smile.position.set(0, -0.018, 0.182);
  smile.rotation.z = Math.PI * 1.07;
  accessories.add(bridge, smile);

  for (const side of [-1, 1]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0045, 8, 16), goldMat);
    hoop.position.set(side * 0.146, 0.015, 0.015);
    hoop.rotation.y = Math.PI / 2;
    accessories.add(hoop);
  }

  // 4. Long trailing knitted burgundy & gold scarf attached to her collar/neck with live wind physics!
  const scarfMat = new THREE.MeshStandardMaterial({ map: makeScarfTexture(), roughness: 0.82, side: THREE.DoubleSide });
  const neckWrap = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.042, 10, 20), scarfMat);
  neckWrap.position.set(0, -0.095, -0.01);
  neckWrap.rotation.x = Math.PI / 2;
  neckWrap.castShadow = true;
  accessories.add(neckWrap);

  const scarfPivot = new THREE.Group();
  scarfPivot.position.set(0.05, -0.1, -0.13);
  accessories.add(scarfPivot);

  const scarfGeo = new THREE.PlaneGeometry(0.14, 0.86, 2, 12);
  scarfGeo.translate(0, -0.43, 0);
  const scarfTail = new THREE.Mesh(scarfGeo, scarfMat);
  scarfTail.castShadow = true;
  scarfTail.frustumCulled = false;
  scarfPivot.add(scarfTail);

  // Second shorter scarf tail for layered cozy knit look
  const scarfTail2 = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.52, 2, 8).translate(0, -0.26, 0), scarfMat);
  scarfTail2.position.set(-0.08, 0.01, -0.01);
  scarfTail2.castShadow = true;
  scarfTail2.frustumCulled = false;
  scarfPivot.add(scarfTail2);

  // 5. Grandma Bertie's lucky quilted bingo purse slung on her left arm (she refuses to put it down!)
  let pursePivot = null;
  if (leftForearm || chestBone) {
    pursePivot = new THREE.Group();
    const purseMat = new THREE.MeshStandardMaterial({ color: '#2a1829', roughness: 0.5, metalness: 0.12 });
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 16), goldMat);
    strap.position.set(0, -0.04, 0);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.185, 0.095), purseMat);
    bag.position.set(0, -0.15, 0);
    bag.castShadow = true;
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.095), goldMat);
    clasp.position.set(0, -0.085, 0);
    const charm = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#f8efe4', roughness: 0.35 }));
    charm.position.set(0.09, -0.13, 0.055);
    const charmStripe = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#c22f3d', roughness: 0.4 }));
    charmStripe.position.copy(charm.position);
    pursePivot.add(strap, bag, clasp, charm, charmStripe);
    if (leftForearm) {
      pursePivot.position.set(0, 0.14, 0.02);
      leftForearm.add(pursePivot);
    } else {
      pursePivot.position.set(0.24, -0.08, 0.05);
      chestBone.add(pursePivot);
    }
  }

  // Teal mittens with gold cuffs, plum boots with gold soles
  const mittenMat = new THREE.MeshStandardMaterial({ color: '#0e7c86', roughness: 0.85 });
  for (const hand of handBones) {
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), mittenMat);
    mitten.scale.set(0.9, 1.2, 0.9);
    mitten.castShadow = true;
    const mCuff = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.016, 8, 14), goldMat);
    mCuff.rotation.x = Math.PI / 2;
    mCuff.position.y = 0.055;
    hand.add(mitten, mCuff);
  }
  const bootMat = new THREE.MeshStandardMaterial({ color: '#3d1030', roughness: 0.55 });
  for (const foot of footBones) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.26), bootMat);
    boot.position.set(0, 0.01, 0.05);
    boot.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.28), goldMat);
    sole.position.set(0, -0.045, 0.05);
    foot.add(boot, sole);
  }

  let flutter = 0;
  let swayX = 0;
  let swayZ = 0;
  let hairSwayX = 0;
  let hairSwayZ = 0;

  return {
    update(dt, { speed = 0, lean = 0, airborne = false, crashing = false } = {}) {
      flutter += dt * (6 + Math.min(30, Math.max(0, speed)) * 0.45);
      const rush = THREE.MathUtils.clamp(speed / 26, 0, 1);
      // Scarf trails dramatically behind Bertie in the winter wind!
      const targetX = crashing ? -0.25 : -(0.28 + rush * 0.95 + (airborne ? 0.22 : 0)) + Math.sin(flutter) * 0.09;
      const targetZ = crashing ? 0 : -lean * 0.35 + Math.cos(flutter * 0.8) * 0.08;
      const ease = 1 - Math.exp(-9 * dt);
      swayX += (targetX - swayX) * ease;
      swayZ += (targetZ - swayZ) * ease;
      scarfPivot.rotation.x = swayX;
      scarfPivot.rotation.z = swayZ;
      scarfTail2.rotation.x = Math.sin(flutter * 1.1 + 1.2) * 0.14;
      // Hair streams behind her, lagging the scarf a little so it flows
      // rather than snapping: more lift with speed and air, swing with lean.
      const hairTargetX = crashing ? -0.12 : -(0.1 + rush * 0.42 + (airborne ? 0.2 : 0));
      const hairTargetZ = crashing ? 0 : -lean * 0.3;
      const hairEase = 1 - Math.exp(-5.5 * dt);
      hairSwayX += (hairTargetX - hairSwayX) * hairEase;
      hairSwayZ += (hairTargetZ - hairSwayZ) * hairEase;
      for (const { pivot, phase, side } of hairLocks) {
        pivot.rotation.x = hairSwayX + Math.sin(flutter * 0.9 + phase) * (0.035 + rush * 0.05);
        pivot.rotation.z = hairSwayZ + side * 0.04 + Math.cos(flutter * 0.75 + phase) * 0.045;
      }
      if (pursePivot) {
        pursePivot.rotation.z = Math.sin(flutter * 0.65) * 0.12 - lean * 0.25;
      }
    },
  };
}
