// Restyles the rider into a Black female pro snowboarder without altering the GLB skeleton
// or breaking any animations:
// - Repaints the outfit, boots, mirrored rose-gold goggles, cream knit beanie, and rich brown skin.
// - Attaches sculpted 3D box braids with metallic gold cuffs & gold hoop earrings to the head bone,
//   with dynamic wind & carve sway.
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
      // Skip pure black UV gutter padding
      if (r < 8 && g < 8 && b < 8) continue;

      const [hue, sat, lum] = rgbToHsl(r, g, b);

      // 1. Mirrored rose-gold / sunset amber pro goggles lens (u: 0.54..0.69, v: 0.40..0.68)
      if (u > 0.54 && u < 0.69 && v > 0.40 && v < 0.68 && (g > r || lum > 0.06)) {
        const t = THREE.MathUtils.clamp((v - 0.41) / 0.26, 0, 1);
        data[idx] = Math.round(THREE.MathUtils.lerp(245, 198, t));
        data[idx + 1] = Math.round(THREE.MathUtils.lerp(178, 86, t));
        data[idx + 2] = Math.round(THREE.MathUtils.lerp(72, 134, t));
        continue;
      }

      // 2. Exposed lower face / nose / cheeks UV patch -> rich warm mahogany brown skin
      if (u > 0.70 && u < 0.82 && v > 0.51 && v < 0.62 && sat > 0.25 && hue < 45) {
        const shade = THREE.MathUtils.clamp(lum / 0.65, 0.72, 1.15);
        data[idx] = Math.min(255, Math.round(104 * shade));
        data[idx + 1] = Math.min(255, Math.round(58 * shade));
        data[idx + 2] = Math.min(255, Math.round(36 * shade));
        continue;
      }

      // 3. Knit beanie panels (bottom-right dome & top-left dark cuff strips) -> warm cream / oatmeal knit
      //    High contrast against her jet-black box braids so braids pop unmistakably from behind!
      if (((u > 0.78 && v > 0.58 && v < 0.90) || (u < 0.26 && v < 0.16) || (u > 0.40 && u < 0.56 && v < 0.16)) && lum < 0.35 && sat > 0.04) {
        const knitRib = Math.sin(x * 0.42) * 8 + Math.sin(y * 0.25) * 4;
        data[idx] = THREE.MathUtils.clamp(Math.round(238 + knitRib), 0, 255);
        data[idx + 1] = THREE.MathUtils.clamp(Math.round(227 + knitRib), 0, 255);
        data[idx + 2] = THREE.MathUtils.clamp(Math.round(212 + knitRib), 0, 255);
        continue;
      }

      // 4. Royal blue jacket / sleeves -> Deep Berry-Plum pro technical snow jacket (#6f1b47)
      if (hue >= 195 && hue <= 255 && sat > 0.35 && lum > 0.16) {
        const shade = THREE.MathUtils.clamp(lum / 0.45, 0.65, 1.25);
        data[idx] = Math.min(255, Math.round(118 * shade));
        data[idx + 1] = Math.min(255, Math.round(26 * shade));
        data[idx + 2] = Math.min(255, Math.round(74 * shade));
        continue;
      }

      // 5. White whale logos on back/chest of jacket -> replace with deep plum + clean pro gold chevron below
      if (v > 0.66 && v < 0.94 && u > 0.24 && u < 0.54 && sat < 0.18 && lum > 0.65) {
        data[idx] = 112;
        data[idx + 1] = 24;
        data[idx + 2] = 70;
        continue;
      }

      // 6. Bright orange snow pants & lower panels -> Rich Espresso-Charcoal pro cargo snow pants (#241d29)
      if ((hue <= 38 || hue >= 345) && sat > 0.42 && lum > 0.25) {
        const shade = THREE.MathUtils.clamp(lum / 0.62, 0.7, 1.25);
        data[idx] = Math.min(255, Math.round(38 * shade));
        data[idx + 1] = Math.min(255, Math.round(31 * shade));
        data[idx + 2] = Math.min(255, Math.round(44 * shade));
        continue;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Paint clean pro athletic gold/cream stripes & mountain crest emblem on the jacket back and sleeves
  ctx.save();
  // Jacket back emblem (replacing the old whale circle around u=0.30, v=0.83)
  const bx = w * 0.305;
  const by = h * 0.825;
  ctx.strokeStyle = '#f2b830';
  ctx.lineWidth = Math.max(4, w * 0.008);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(bx - w * 0.035, by + h * 0.025);
  ctx.lineTo(bx - w * 0.01, by - h * 0.022);
  ctx.lineTo(bx + w * 0.005, by + h * 0.002);
  ctx.lineTo(bx + w * 0.02, by - h * 0.028);
  ctx.lineTo(bx + w * 0.04, by + h * 0.025);
  ctx.stroke();

  // Warm gold & cream racing cuff stripes on sleeves (middle-left panels)
  ctx.fillStyle = '#f2b830';
  ctx.fillRect(w * 0.06, h * 0.49, w * 0.19, h * 0.018);
  ctx.fillRect(w * 0.27, h * 0.51, w * 0.19, h * 0.018);
  ctx.fillStyle = '#f5ede2';
  ctx.fillRect(w * 0.06, h * 0.512, w * 0.19, h * 0.01);
  ctx.fillRect(w * 0.27, h * 0.532, w * 0.19, h * 0.01);

  // Subtle gold trim line along the cream beanie rim
  ctx.fillStyle = '#e6a825';
  ctx.fillRect(w * 0.78, h * 0.655, w * 0.16, h * 0.014);
  ctx.restore();

  const styled = new THREE.CanvasTexture(canvas);
  styled.colorSpace = THREE.SRGBColorSpace;
  styled.flipY = map.flipY;
  styled.wrapS = map.wrapS;
  styled.wrapT = map.wrapT;
  styled.anisotropy = 8;
  styled.needsUpdate = true;

  material.map = styled;
  material.roughness = 0.62;
  material.needsUpdate = true;
}

// Builds a single sculpted box braid with subtle beaded texture & optional metallic gold cuff
function makeBraid({ root, mid, tip, radius, hairMat, cuffMat, cuffT }) {
  const curve = new THREE.CatmullRomCurve3([root, mid, tip]);
  const geo = new THREE.TubeGeometry(curve, 14, radius, 6, false);
  // Gently taper braid radius toward the tip and add subtle plait ripple along its length
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  const rings = 15;
  const radial = 7;
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    curve.getPointAt(t, center);
    const taper = THREE.MathUtils.lerp(1.05, 0.52, t * t);
    const plait = 1 + Math.sin(t * Math.PI * 16) * 0.12;
    for (let j = 0; j < radial; j++) {
      const idx = i * radial + j;
      if (idx >= pos.count) continue;
      v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(taper * plait).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();

  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo, hairMat);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);

  // Rounded tip bead / end-knot
  const endCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.55, 6, 6), hairMat);
  endCap.position.copy(tip);
  group.add(endCap);

  // Optional metallic gold hair cuff wrapped snugly around the braid
  if (cuffT !== null) {
    const pt = curve.getPointAt(cuffT);
    const tan = curve.getTangentAt(cuffT);
    const cuffRadius = radius * THREE.MathUtils.lerp(1.05, 0.52, cuffT * cuffT) * 1.18;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(cuffRadius, cuffRadius, radius * 2.2, 8), cuffMat);
    cuff.position.copy(pt);
    cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
    cuff.castShadow = true;
    cuff.frustumCulled = false;
    group.add(cuff);
  }

  return group;
}

export function styleRider(model) {
  let headBone = null;
  model.traverse((node) => {
    if (node.isBone && /^spine\.?006(_\d+)?$/i.test(node.name)) headBone = node;
    if (node.isMesh && node.name !== 'Object_9' && !node.material.transparent && node.material.map) {
      recolorRiderTexture(node.material);
    }
  });

  if (!headBone) return { update() {} };

  // Materials for hair, skin accents, metallic gold jewelry/cuffs, and knit beanie pom
  const hairMat = new THREE.MeshStandardMaterial({ color: '#140f0d', roughness: 0.58, metalness: 0.06 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: '#f2be35', roughness: 0.24, metalness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#5c331c', roughness: 0.55, metalness: 0.02 });
  const lipMat = new THREE.MeshStandardMaterial({ color: '#452019', roughness: 0.35, metalness: 0.04 });
  const beanieMat = new THREE.MeshStandardMaterial({ color: '#efe4d4', roughness: 0.88, metalness: 0.0 });

  const accessories = new THREE.Group();
  accessories.name = 'ProRiderStyling';
  headBone.add(accessories);

  // 1. Cozy knit beanie pom-pom on top of the cream beanie (head bone local: top is Y ≈ +0.29)
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), beanieMat);
  pom.position.set(0, 0.315, -0.045);
  pom.scale.set(1.05, 0.92, 1.05);
  pom.castShadow = true;
  accessories.add(pom);

  // 2. Sculpted warm deep-brown lower face / cheekbones / jaw / lips visible from front & 3/4 angles
  //    (sits snugly under the rose-gold goggles rim at +Z in head-bone local coordinates)
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), skinMat);
  face.position.set(0, 0.025, 0.088);
  face.scale.set(0.96, 0.90, 0.88);
  face.castShadow = true;
  accessories.add(face);

  const lips = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), lipMat);
  lips.position.set(0, -0.012, 0.184);
  lips.scale.set(1.38, 0.50, 0.52);
  accessories.add(lips);

  // 3. Delicate gold hoop earrings peeking out beneath the beanie sides
  for (const side of [-1, 1]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0045, 8, 16), cuffMat);
    hoop.position.set(side * 0.146, 0.015, 0.015);
    hoop.rotation.y = Math.PI / 2;
    hoop.castShadow = true;
    accessories.add(hoop);
  }

  // 4. Sculpted box braids cascading from under the back & side rim of her beanie
  const braidPivot = new THREE.Group();
  braidPivot.position.set(0, 0.06, -0.04);
  accessories.add(braidPivot);

  const braidSpecs = [
    // Outer & side framing braids (visible from front, 3/4, and back)
    { angle: -1.32, len: 0.36, spread: 0.09, back: 0.06, r: 0.017, cuff: 0.52 },
    { angle: -1.08, len: 0.42, spread: 0.10, back: 0.10, r: 0.018, cuff: 0.34 },
    { angle: -0.84, len: 0.46, spread: 0.08, back: 0.13, r: 0.019, cuff: 0.68 },
    { angle: -0.60, len: 0.49, spread: 0.06, back: 0.16, r: 0.019, cuff: null },
    { angle: -0.38, len: 0.52, spread: 0.04, back: 0.18, r: 0.020, cuff: 0.44 },
    { angle: -0.18, len: 0.53, spread: 0.02, back: 0.19, r: 0.020, cuff: 0.74 },
    { angle: 0.0, len: 0.54, spread: 0.00, back: 0.19, r: 0.020, cuff: 0.30 },
    { angle: 0.18, len: 0.53, spread: -0.02, back: 0.19, r: 0.020, cuff: 0.62 },
    { angle: 0.38, len: 0.52, spread: -0.04, back: 0.18, r: 0.020, cuff: null },
    { angle: 0.60, len: 0.49, spread: -0.06, back: 0.16, r: 0.019, cuff: 0.48 },
    { angle: 0.84, len: 0.46, spread: -0.08, back: 0.13, r: 0.019, cuff: 0.76 },
    { angle: 1.08, len: 0.42, spread: -0.10, back: 0.10, r: 0.018, cuff: 0.36 },
    { angle: 1.32, len: 0.36, spread: -0.09, back: 0.06, r: 0.017, cuff: 0.56 },
    // Fuller under-layer across the back for natural volume
    { angle: -0.48, len: 0.44, spread: 0.04, back: 0.12, r: 0.018, cuff: null, lift: -0.022 },
    { angle: -0.15, len: 0.47, spread: 0.01, back: 0.14, r: 0.019, cuff: 0.55, lift: -0.025 },
    { angle: 0.15, len: 0.47, spread: -0.01, back: 0.14, r: 0.019, cuff: null, lift: -0.025 },
    { angle: 0.48, len: 0.44, spread: -0.04, back: 0.12, r: 0.018, cuff: 0.42, lift: -0.022 },
  ];

  const strands = [];
  for (const b of braidSpecs) {
    // Root sits neatly tucked under the beanie rim in local pivot space
    const rx = Math.sin(b.angle) * 0.135;
    const rz = -Math.cos(b.angle) * 0.125;
    const ry = (b.lift ?? 0) + 0.02;

    const root = new THREE.Vector3(rx, ry, rz);
    const mid = new THREE.Vector3(
      rx * 1.24 + b.spread * 0.35,
      ry - b.len * 0.46,
      rz - b.back * 0.58,
    );
    const tip = new THREE.Vector3(
      rx * 1.18 + b.spread * 0.55,
      ry - b.len,
      rz - b.back,
    );
    const strand = makeBraid({ root, mid, tip, radius: b.r, hairMat, cuffMat, cuffT: b.cuff });
    braidPivot.add(strand);
    strands.push({ mesh: strand, phase: b.angle * 2.7 });
  }

  let swayX = 0;
  let swayZ = 0;
  let flutter = 0;

  return {
    update(dt, { speed = 0, lean = 0, airborne = false, crashing = false } = {}) {
      flutter += dt * (4 + Math.min(28, Math.max(0, speed)) * 0.32);
      const rush = THREE.MathUtils.clamp(speed / 28, 0, 1);
      // Trail back gently with downhill wind (negative X rotation lifts tips backward toward -Z)
      const targetX = crashing ? -0.12 : -(0.08 + rush * 0.44 + (airborne ? 0.16 : 0)) + Math.sin(flutter) * 0.035;
      const targetZ = crashing ? 0 : -lean * 0.24 + Math.cos(flutter * 0.85) * 0.025;
      const ease = 1 - Math.exp(-8 * dt);
      swayX += (targetX - swayX) * ease;
      swayZ += (targetZ - swayZ) * ease;
      braidPivot.rotation.x = swayX;
      braidPivot.rotation.z = swayZ;
      for (const s of strands) {
        s.mesh.rotation.z = Math.sin(flutter + s.phase) * (0.015 + rush * 0.025);
      }
    },
  };
}
