// Restyles the rider into Grandma Bertie (short for Alberta), matching
// Danielle's reference in low-poly game style: older African American
// woman, warm brown skin, big joyful smile, hoop earring, very long wavy
// silver hair under a plum beanie, goggles pushed up with a pink lens,
// teal jacket with cream sleeves and plum bands, black gloves, charcoal
// baggy snow pants, black boots with light soles, mountain-painted board
// with subtle front-door cues (knob, hinges, wreath, number 42).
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
        data[idx] = Math.round(THREE.MathUtils.lerp(140, 124, t));
        data[idx + 1] = Math.round(THREE.MathUtils.lerp(86, 74, t));
        data[idx + 2] = Math.round(THREE.MathUtils.lerp(56, 48, t));
        continue;
      }

      // 2. Warm rich mahogany brown skin on lower face
      if (u > 0.70 && u < 0.82 && v > 0.51 && v < 0.62 && sat > 0.25 && hue < 45) {
        const shade = THREE.MathUtils.clamp(lum / 0.65, 0.72, 1.15);
        data[idx] = Math.min(255, Math.round(128 * shade));
        data[idx + 1] = Math.min(255, Math.round(78 * shade));
        data[idx + 2] = Math.min(255, Math.round(50 * shade));
        continue;
      }

      // 3. Plum knit beanie
      if (((u > 0.78 && v > 0.58 && v < 0.90) || (u < 0.26 && v < 0.16) || (u > 0.40 && u < 0.56 && v < 0.16)) && lum < 0.35 && sat > 0.04) {
        const knitRib = Math.sin(x * 0.42) * 10 + Math.sin(y * 0.25) * 5;
        data[idx] = THREE.MathUtils.clamp(Math.round(122 + knitRib), 0, 255);
        data[idx + 1] = THREE.MathUtils.clamp(Math.round(28 + knitRib * 0.4), 0, 255);
        data[idx + 2] = THREE.MathUtils.clamp(Math.round(82 + knitRib), 0, 255);
        continue;
      }

      // 4. Teal jacket body. The two sleeve islands (upper-left and
      // upper-middle blue shapes in the atlas) become cream sleeves.
      if (hue >= 195 && hue <= 255 && sat > 0.35 && lum > 0.16) {
        const shade = THREE.MathUtils.clamp(lum / 0.45, 0.65, 1.25);
        const sleeve = v < 0.38 && u < 0.52;
        const shin = v >= 0.38 && v < 0.66 && u < 0.52;
        if (shin) {
          data[idx] = Math.min(255, Math.round(52 * shade));
          data[idx + 1] = Math.min(255, Math.round(54 * shade));
          data[idx + 2] = Math.min(255, Math.round(60 * shade));
        } else if (sleeve) {
          data[idx] = Math.min(255, Math.round(242 * shade));
          data[idx + 1] = Math.min(255, Math.round(234 * shade));
          data[idx + 2] = Math.min(255, Math.round(214 * shade));
        } else {
          data[idx] = Math.min(255, Math.round(16 * shade));
          data[idx + 1] = Math.min(255, Math.round(105 * shade));
          data[idx + 2] = Math.min(255, Math.round(112 * shade));
        }
        continue;
      }

      // 5. Replace old whale logo with clean plum coat fabric
      if (v > 0.66 && v < 0.94 && u > 0.24 && u < 0.54 && sat < 0.18 && lum > 0.65) {
        data[idx] = 13;
        data[idx + 1] = 88;
        data[idx + 2] = 95;
        continue;
      }

      // 6. Charcoal snow pants
      if ((hue <= 38 || hue >= 345) && sat > 0.42 && lum > 0.25) {
        const shade = THREE.MathUtils.clamp(lum / 0.62, 0.7, 1.25);
        data[idx] = Math.min(255, Math.round(52 * shade));
        data[idx + 1] = Math.min(255, Math.round(54 * shade));
        data[idx + 2] = Math.min(255, Math.round(60 * shade));
        continue;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Gold "'87" vintage trim stripes on sleeves & beanie cuff
  ctx.save();
  ctx.fillStyle = '#6d1a46';
  ctx.fillRect(w * 0.02, h * 0.30, w * 0.20, h * 0.035);
  ctx.fillRect(w * 0.27, h * 0.30, w * 0.20, h * 0.035);
  ctx.fillStyle = '#0e6b73';
  ctx.fillRect(w * 0.02, h * 0.335, w * 0.20, h * 0.018);
  ctx.fillRect(w * 0.27, h * 0.335, w * 0.20, h * 0.018);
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

function makeDoorTexture() {
  // Mountain and pine painting in plum, teal, and cream, like the
  // reference board, with subtle front-door cues for the story:
  // a small brass 42 plaque and faint panel lines under the paint.
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#7a2a5c');
  sky.addColorStop(0.45, '#0e6b73');
  sky.addColorStop(1, '#123a4a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 512);
  const ridge = (base, peak, color, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= 256; x += 16) {
      const y = base - peak * (0.45 + 0.55 * Math.abs(Math.sin(seed + x * 0.021)));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(256, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();
  };
  // Low sun glow over the peaks
  const sunGlow = ctx.createRadialGradient(190, 96, 4, 190, 96, 120);
  sunGlow.addColorStop(0, 'rgba(255, 236, 190, 0.95)');
  sunGlow.addColorStop(0.25, 'rgba(255, 205, 140, 0.55)');
  sunGlow.addColorStop(1, 'rgba(255, 205, 140, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 256, 300);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(190, 96, 17, 0, Math.PI * 2); ctx.fill();
  ridge(210, 130, '#f2e8d5', 1.3); // snowy cream peaks
  ridge(252, 96, '#cbb8d8', 7.7); // lavender mid ridge
  ridge(300, 110, '#5c2150', 4.1); // plum ridge
  ridge(410, 90, '#0b4a52', 2.2); // teal ridge
  ridge(512, 70, '#e8dcc4', 5.6); // cream snowfield
  // Pine silhouettes along the ridges
  ctx.fillStyle = '#0a2e33';
  const pine = (x, y, hgt) => {
    ctx.beginPath();
    ctx.moveTo(x, y - hgt);
    ctx.lineTo(x - hgt * 0.28, y);
    ctx.lineTo(x + hgt * 0.28, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x - 2, y, 4, hgt * 0.18);
  };
  for (let i = 0; i < 64; i++) {
    const x = 8 + ((i * 83) % 240);
    const y = 226 + ((i * 57) % 210);
    pine(x, y, 18 + (i % 5) * 8);
  }
  // Snow speckle and wind streaks over the painting
  ctx.fillStyle = 'rgba(255, 252, 244, 0.5)';
  for (let i = 0; i < 260; i++) {
    const x = (i * 137) % 256;
    const y = (i * 211) % 512;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(255, 252, 244, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const y = 60 + i * 34;
    ctx.beginPath();
    ctx.moveTo(10 + (i % 4) * 30, y);
    ctx.quadraticCurveTo(128, y - 14, 246, y + 6);
    ctx.stroke();
  }
  // Faint door panel lines under the paint
  ctx.strokeStyle = 'rgba(20, 8, 18, 0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 36, 88, 176);
  ctx.strokeRect(140, 36, 88, 176);
  ctx.strokeRect(28, 286, 88, 188);
  ctx.strokeRect(140, 286, 88, 188);
  // Small brass house-number plaque, a quiet door cue
  ctx.fillStyle = '#e8b638';
  ctx.fillRect(104, 232, 48, 32);
  ctx.strokeStyle = '#5c3a0e';
  ctx.lineWidth = 2;
  ctx.strokeRect(104, 232, 48, 32);
  ctx.fillStyle = '#1f140a';
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('42', 128, 249);
  // Dark edge rails
  ctx.fillStyle = '#1c1420';
  ctx.fillRect(0, 0, 10, 512);
  ctx.fillRect(246, 0, 10, 512);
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
  const upperArmBones = [];
  const footBones = [];
  model.traverse((node) => {
    if (node.isBone) {
      if (/^spine\.?006(_\d+)?$/i.test(node.name)) headBone = node;
      if (/^spine\.?003(_\d+)?$/i.test(node.name)) chestBone = node;
      if (/^forearm\.?L(_\d+)?$/i.test(node.name)) leftForearm = node;
      if (/^Snowboard(_\d+)?$/i.test(node.name)) boardBone = node;
      if (/^hand\.[LR](_\d+)?$/i.test(node.name)) handBones.push(node);
      if (/^upper_?arm\.?[LR](_\d+)?$/i.test(node.name)) upperArmBones.push(node);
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

    // Dark edge rails, like the reference board
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.085, 0.045), darkStrap);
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
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 14, Math.PI), darkStrap);
      strap.position.set(bx, 0.12, 0.02);
      strap.rotation.y = Math.PI / 2;
      doorGroup.add(base, highback, strap);
    }

    boardBone.add(doorGroup);
  }

  // Grandma Bertie's signature silver-grey hair, gold jewelry, warm brown skin, hoop earring
  const silverHairMat = new THREE.MeshStandardMaterial({ color: '#cfd6df', roughness: 0.58, metalness: 0.08 });
  const saltPepperMat = new THREE.MeshStandardMaterial({ color: '#8e98a6', roughness: 0.62, metalness: 0.06 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f2be35', roughness: 0.24, metalness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#7a4526', roughness: 0.58, metalness: 0.02, emissive: '#2e1609', emissiveIntensity: 0.38 });
  const lipMat = new THREE.MeshStandardMaterial({ color: '#8a3b4a', roughness: 0.35, metalness: 0.04 });
  const beanieMat = new THREE.MeshStandardMaterial({ color: '#efe4d4', roughness: 0.88 });

  const accessories = new THREE.Group();
  accessories.name = 'GrandmaBertieStyling';
  accessories.scale.setScalar(1.1);
  headBone.add(accessories);

  // 1. Plum knit beanie (texture) with plum cuff, no pom-pom, and
  // goggles pushed up: black strap, pink reflective lens above her brow
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.015, 10, 24),
    new THREE.MeshStandardMaterial({ color: '#6d1a46', roughness: 0.85 }));
  cuff.position.set(0, 0.098, -0.008);
  cuff.scale.set(1, 1, 0.82);
  cuff.rotation.x = Math.PI / 2 - 0.12;
  cuff.castShadow = true;
  accessories.add(cuff);
  const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.011, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#16121a', roughness: 0.7 }));
  goggleStrap.position.set(0, 0.195, -0.015);
  goggleStrap.rotation.x = Math.PI / 2 - 0.3;
  accessories.add(goggleStrap);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.092, 18, 12),
    new THREE.MeshStandardMaterial({ color: '#f06ba8', roughness: 0.1, metalness: 0.85, emissive: '#8a2a5c', emissiveIntensity: 0.45 }));
  lens.scale.set(1.35, 0.52, 0.42);
  lens.position.set(0, 0.232, 0.098);
  lens.rotation.x = -0.42;
  lens.castShadow = true;
  const lensFrame = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.011, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#241a28', roughness: 0.5 }));
  lensFrame.scale.set(1.35, 0.52, 1);
  lensFrame.position.copy(lens.position);
  lensFrame.rotation.x = -0.42;
  const lensShine = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.02),
    new THREE.MeshBasicMaterial({ color: '#fff0f6', transparent: true, opacity: 0.75 }));
  lensShine.position.set(-0.03, 0.248, 0.142);
  lensShine.rotation.set(-0.42, 0, -0.35);
  accessories.add(lens, lensFrame, lensShine);

  // 2. Silver hair volume under the beanie rim

  // Subtle silver-grey curls/braids framing under the beanie rim
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.36;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.027, 8, 8), i % 2 === 0 ? silverHairMat : saltPepperMat);
    puff.position.set(Math.sin(a) * 0.135, 0.045, -Math.cos(a) * 0.135);
    accessories.add(puff);
  }

  // Long grey hair flowing from underneath her hat: tapered ribbon locks
  // down her back and sides. Each lock pivots at the beanie rim so the
  // update loop can stream it behind her with speed, lean, and air.
  // Vertex colours give silver, mid grey, and darker strands so the hair
  // still reads against snow at phone size. Eleven cheap ribbons, no sim.
  const hairShades = ['#e6ebf2', '#c3ccd8', '#9aa6b5', '#d5dce6', '#aeb9c8', '#828e9d'];
  const hairMats = hairShades.map((shade) => new THREE.MeshStandardMaterial({
    color: shade, roughness: 0.62, metalness: 0.05,
  }));
  const hairLocks = [];
  // One wavy strand: a thin tube following an S-curve, so locks have
  // round volume and wave like the reference instead of flat ribbons.
  function makeHairLock(length, radius, phase, matIndex, waveAmp = 0.05) {
    const points = [];
    const segments = 9;
    for (let seg = 0; seg <= segments; seg++) {
      const t = seg / segments;
      points.push(new THREE.Vector3(
        Math.sin(t * 7.2 + phase) * waveAmp * (0.25 + t),
        -length * t,
        -Math.sin(t * Math.PI * 0.62) * 0.07 + Math.cos(t * 6.1 + phase) * 0.016 * t,
      ));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, 20, radius, 5, false);
    const lock = new THREE.Mesh(geo, hairMats[matIndex % hairMats.length]);
    lock.castShadow = true;
    lock.frustumCulled = false;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.92, 6, 6), lock.material);
    tip.position.copy(points[segments]);
    const group = new THREE.Group();
    group.add(lock, tip);
    return group;
  }
  // Back and sides: many thin strands for volume
  for (let i = -11; i <= 11; i++) {
    const a = i * 0.155;
    const pivot = new THREE.Group();
    pivot.name = 'BertieHairLock';
    pivot.position.set(Math.sin(a) * 0.142, 0.055, -Math.cos(a) * 0.142);
    pivot.rotation.y = -a;
    const centre = 1 - Math.abs(i) / 12;
    const vary = 0.92 + 0.16 * Math.abs(Math.sin(i * 2.7));
    pivot.add(makeHairLock((0.98 + centre * 0.42) * vary, 0.0095 + centre * 0.003, i * 1.37, Math.abs(i)));
    accessories.add(pivot);
    hairLocks.push({ pivot, phase: i * 1.37, side: Math.sign(i) });
  }
  // Front locks over her shoulders and chest, like the reference photo
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const pivot = new THREE.Group();
      pivot.name = 'BertieHairLockFront';
      pivot.position.set(side * (0.128 + k * 0.016), 0.05, 0.075 - k * 0.03);
      pivot.rotation.y = side * (0.35 + k * 0.16);
      pivot.add(makeHairLock(1.18 - k * 0.07, 0.009, side * 2.1 + k * 1.63, k + (side > 0 ? 1 : 3), 0.042));
      accessories.add(pivot);
      hairLocks.push({ pivot, phase: side * 2.1 + k * 1.63, side, front: true });
    }
  }

  // 3. Warm deep-brown lower face + berry lipstick + gold hoop earrings
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), skinMat);
  face.position.set(0, 0.025, 0.088);
  face.scale.set(0.92, 0.94, 0.86);
  accessories.add(face);

  // Big joyful smile: white teeth inside a berry lip arc
  const teeth = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8),
    new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.3 }));
  teeth.position.set(0, -0.02, 0.186);
  teeth.scale.set(1.45, 0.34, 0.32);
  const lipArc = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 8, 18, Math.PI), lipMat);
  lipArc.position.set(0, -0.012, 0.19);
  lipArc.rotation.z = Math.PI;
  lipArc.scale.set(1.3, 0.72, 1);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#63381e', roughness: 0.6 }));
  nose.position.set(0, 0.018, 0.196);
  nose.scale.set(1.1, 0.8, 0.7);
  accessories.add(teeth, lipArc, nose);

  // Skin eye band over the model's orange visor, so her eyes can show.
  // Her teal goggles already ride pushed up on the beanie.
  const eyeBand = new THREE.Mesh(new THREE.SphereGeometry(0.104, 16, 12),
    new THREE.MeshStandardMaterial({ color: '#7a4526', roughness: 0.58, emissive: '#2e1609', emissiveIntensity: 0.38 }));
  eyeBand.position.set(0, 0.078, 0.1);
  eyeBand.scale.set(1.02, 0.58, 0.82);
  accessories.add(eyeBand);

  const cheekMat = new THREE.MeshStandardMaterial({ color: '#8f5230', roughness: 0.7 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#1c1008', roughness: 0.25 });
  const browMat = new THREE.MeshStandardMaterial({ color: '#4a423c', roughness: 0.7 });
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), cheekMat);
    cheek.position.set(side * 0.07, -0.012, 0.166);
    cheek.scale.set(1.15, 0.6, 0.16);
    accessories.add(cheek);
    // Big readable eyes behind the gold rims
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 12, 10), eyeWhiteMat);
    eye.position.set(side * 0.052, 0.07, 0.192);
    eye.scale.set(1.45, 0.78, 0.5);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0078, 10, 8), irisMat);
    iris.position.set(side * 0.052, 0.07, 0.204);
    iris.scale.set(1, 1, 0.5);
    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 6, 6), eyeWhiteMat);
    sparkle.position.set(side * 0.052 + 0.004, 0.078, 0.21);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0038, 6, 12, Math.PI), browMat);
    lid.position.set(side * 0.052, 0.073, 0.196);
    lid.scale.set(1.3, 0.62, 1);
    accessories.add(eye, iris, sparkle, lid);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0042, 6, 12, Math.PI * 0.8), browMat);
    brow.position.set(side * 0.052, 0.118, 0.188);
    brow.rotation.z = Math.PI * 0.1 + side * -0.08;
    brow.scale.set(1.25, 0.55, 1);
    accessories.add(brow);
  }

  for (const side of [-1, 1]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0045, 8, 16), goldMat);
    hoop.position.set(side * 0.146, 0.015, 0.015);
    hoop.rotation.y = Math.PI / 2;
    accessories.add(hoop);
  }

  // Black gloves, black boots with light soles, like the reference
  const mittenMat = new THREE.MeshStandardMaterial({ color: '#17141a', roughness: 0.85 });
  for (const hand of handBones) {
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), mittenMat);
    mitten.scale.set(1.05, 1.3, 1.05);
    mitten.castShadow = true;
    const mCuff = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.016, 8, 14), mittenMat);
    mCuff.rotation.x = Math.PI / 2;
    mCuff.position.y = 0.055;
    hand.add(mitten, mCuff);
  }
  const bootMat = new THREE.MeshStandardMaterial({ color: '#17141a', roughness: 0.55 });
  for (const foot of footBones) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.3), bootMat);
    boot.position.set(0, 0.01, 0.05);
    boot.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.32), new THREE.MeshStandardMaterial({ color: '#e8dcc4', roughness: 0.7 }));
    sole.position.set(0, -0.045, 0.05);
    foot.add(boot, sole);
  }

  // Puffy worn jacket shell over the torso: teal body, plum zipper and
  // collar, zip pockets, hem band. The painted texture alone read
  // skin-tight; this gives her coat volume like the reference.
  if (chestBone) {
    const jacket = new THREE.Group();
    jacket.name = 'BertieJacket';
    const tealMat = new THREE.MeshStandardMaterial({ color: '#0e6b73', roughness: 0.82 });
    const plumMat = new THREE.MeshStandardMaterial({ color: '#6d1a46', roughness: 0.8 });
    const creamMat = new THREE.MeshStandardMaterial({ color: '#f2e8d5', roughness: 0.85 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), tealMat);
    body.scale.set(1.12, 1.38, 0.82);
    body.position.set(0, -0.02, 0.01);
    body.castShadow = true;
    jacket.add(body);
    // Quilted horizontal puff bands
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.205 - i * 0.012, 0.016, 8, 22), tealMat);
      band.rotation.x = Math.PI / 2;
      band.scale.set(1.12, 0.82, 1);
      band.position.set(0, 0.14 - i * 0.15, 0.01);
      jacket.add(band);
    }
    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.52, 0.014), plumMat);
    zipper.position.set(0, -0.01, 0.178);
    const zipPull = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 0.016),
      new THREE.MeshStandardMaterial({ color: '#c8ccd4', roughness: 0.35, metalness: 0.7 }));
    zipPull.position.set(0, 0.17, 0.186);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.032, 8, 18), plumMat);
    collar.rotation.x = Math.PI / 2 - 0.25;
    collar.position.set(0, 0.27, 0.03);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.024, 8, 22), tealMat);
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.12, 0.82, 1);
    hem.position.set(0, -0.29, 0.01);
    jacket.add(zipper, zipPull, collar, hem);
    for (const side of [-1, 1]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.014), creamMat);
      pocket.position.set(side * 0.13, -0.17, 0.15);
      pocket.rotation.z = side * 0.5;
      jacket.add(pocket);
    }
    chestBone.add(jacket);
    // Cream puff sleeves with plum bands on the upper arms
    for (const arm of upperArmBones) {
      const sleeve = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), creamMat);
      sleeve.scale.set(1, 1.7, 1);
      sleeve.position.set(0, -0.09, 0);
      sleeve.castShadow = true;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.02, 8, 16), plumMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, -0.19, 0);
      arm.add(sleeve, band);
    }
  }

  let flutter = 0;
  let hairSwayX = 0;
  let hairSwayZ = 0;

  return {
    update(dt, { speed = 0, lean = 0, airborne = false, crashing = false } = {}) {
      flutter += dt * (6 + Math.min(30, Math.max(0, speed)) * 0.45);
      const rush = THREE.MathUtils.clamp(speed / 26, 0, 1);
      // Hair streams behind her, lagging a little so it flows
      // rather than snapping: more lift with speed and air, swing with lean.
      const hairTargetX = crashing ? -0.12 : -(0.1 + rush * 0.42 + (airborne ? 0.2 : 0));
      const hairTargetZ = crashing ? 0 : -lean * 0.3;
      const hairEase = 1 - Math.exp(-5.5 * dt);
      hairSwayX += (hairTargetX - hairSwayX) * hairEase;
      hairSwayZ += (hairTargetZ - hairSwayZ) * hairEase;
      for (const { pivot, phase, side, front } of hairLocks) {
        pivot.rotation.x = (front ? hairSwayX * 0.55 : hairSwayX)
          + Math.sin(flutter * 0.9 + phase) * (0.035 + rush * 0.05);
        pivot.rotation.z = hairSwayZ + side * 0.04 + Math.cos(flutter * 0.75 + phase) * 0.045;
      }
    },
  };
}
