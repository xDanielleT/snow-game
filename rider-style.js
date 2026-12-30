// Restyles the rider into Grandma Bertie (short for Alberta), matching
// Danielle's reference in low-poly game style: older African American
// woman, warm brown skin, big joyful smile, hoop earring, very long wavy
// silver hair under a plum beanie, goggles pushed up with a pink lens,
// teal jacket with cream sleeves and plum bands, black gloves, charcoal
// baggy snow pants, black boots with light soles, front door she rides (knob, hinges, wreath, number 42), no snowboard.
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
  // Her actual front door, not a snowboard: plum painted panels, wood
  // grain, brass 42 plaque. No mountain board art, no bindings.
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  const paint = ctx.createLinearGradient(0, 0, 256, 0);
  paint.addColorStop(0, '#5c173c');
  paint.addColorStop(0.5, '#7a214f');
  paint.addColorStop(1, '#571536');
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, 256, 512);
  // Wood grain streaks
  for (let i = 0; i < 90; i++) {
    const x = (i * 47) % 256;
    ctx.strokeStyle = i % 3 ? 'rgba(30,8,22,0.18)' : 'rgba(255,190,220,0.10)';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 6, 150, x - 6, 330, x + 3, 512);
    ctx.stroke();
  }
  // Raised door panels with bevel highlight and shadow
  const panel = (x, y, w, h) => {
    ctx.fillStyle = 'rgba(255,200,230,0.16)';
    ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    ctx.fillStyle = '#4a1230';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#83265a';
    ctx.fillRect(x + 10, y + 10, w - 20, h - 20);
    ctx.strokeStyle = 'rgba(20,5,16,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 10, y + 10, w - 20, h - 20);
  };
  panel(28, 30, 88, 190);
  panel(140, 30, 88, 190);
  panel(28, 292, 88, 190);
  panel(140, 292, 88, 190);
  // Centre stile and rails
  ctx.fillStyle = 'rgba(20,5,16,0.35)';
  ctx.fillRect(122, 0, 12, 512);
  ctx.fillRect(0, 238, 256, 16);
  // Brass house-number plaque
  ctx.fillStyle = '#e8b638';
  ctx.fillRect(102, 258, 52, 34);
  ctx.strokeStyle = '#5c3a0e';
  ctx.lineWidth = 2;
  ctx.strokeRect(102, 258, 52, 34);
  ctx.fillStyle = '#1f140a';
  ctx.font = '700 21px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('42', 128, 276);
  // Snow dusting along the bottom edge from the ride
  ctx.fillStyle = 'rgba(240,248,255,0.55)';
  for (let i = 0; i < 70; i++) {
    ctx.beginPath();
    ctx.arc((i * 61) % 256, 492 + (i % 5) * 4, 3 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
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
  const forearmBones = [];
  const thighBones = [];
  const shinBones = [];
  const footBones = [];
  model.traverse((node) => {
    if (node.isBone) {
      if (/^spine\.?006(_\d+)?$/i.test(node.name)) headBone = node;
      if (/^spine\.?003(_\d+)?$/i.test(node.name)) chestBone = node;
      if (/^forearm\.?L(_\d+)?$/i.test(node.name)) leftForearm = node;
      if (/^Snowboard(_\d+)?$/i.test(node.name)) boardBone = node;
      if (/^hand\.[LR](_\d+)?$/i.test(node.name)) handBones.push(node);
      if (/^upper_?arm\.?[LR](_\d+)?$/i.test(node.name)) upperArmBones.push(node);
      if (/^forearm\.?[LR](_\d+)?$/i.test(node.name)) forearmBones.push(node);
      if (/^thigh\.?[LR](_\d+)?$/i.test(node.name)) thighBones.push(node);
      if (/^shin\.?[LR](_\d+)?$/i.test(node.name)) shinBones.push(node);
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
    
    // Door slab: aligned along the board's X axis (Snowboard bone faces sideways in rest pose)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.09, 0.7), doorMat);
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
      hinge.position.set(hx, 0.06, -0.355);
      doorGroup.add(hinge);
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
  cuff.position.set(0, 0.104, -0.008);
  cuff.scale.set(1, 1, 0.82);
  cuff.rotation.x = Math.PI / 2 - 0.12;
  cuff.castShadow = true;
  accessories.add(cuff);
  const beanieDome = new THREE.Mesh(new THREE.SphereGeometry(0.132, 20, 14),
    new THREE.MeshStandardMaterial({ color: '#7a214f', roughness: 0.92 }));
  beanieDome.scale.set(1, 0.78, 0.9);
  beanieDome.position.set(0, 0.145, -0.012);
  beanieDome.castShadow = true;
  accessories.add(beanieDome);
  const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.011, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#16121a', roughness: 0.7 }));
  goggleStrap.position.set(0, 0.195, -0.015);
  goggleStrap.rotation.x = Math.PI / 2 - 0.3;
  accessories.add(goggleStrap);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.092, 18, 12),
    new THREE.MeshStandardMaterial({ color: '#f06ba8', roughness: 0.1, metalness: 0.85, emissive: '#8a2a5c', emissiveIntensity: 0.45 }));
  lens.scale.set(1.05, 0.4, 0.34);
  lens.position.set(0, 0.232, 0.082);
  lens.rotation.x = -0.42;
  lens.castShadow = true;
  const lensFrame = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.011, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#241a28', roughness: 0.5 }));
  lensFrame.scale.set(1.05, 0.4, 1);
  lensFrame.position.copy(lens.position);
  lensFrame.rotation.x = -0.42;
  const lensShine = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.02),
    new THREE.MeshBasicMaterial({ color: '#fff0f6', transparent: true, opacity: 0.75 }));
  lensShine.position.set(-0.03, 0.252, 0.126);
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
  function makeHairLock(length, radius, phase, matIndex, waveAmp = 0.12) {
    const points = [];
    const segments = 9;
    for (let seg = 0; seg <= segments; seg++) {
      const t = seg / segments;
      points.push(new THREE.Vector3(
        Math.sin(t * 10.5 + phase) * waveAmp * (0.35 + t * 0.9),
        -length * t,
        -Math.sin(t * Math.PI * 0.62) * 0.055 + Math.cos(t * 7.3 + phase) * 0.034 * t,
      ));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, 24, radius, 7, false);
    const lock = new THREE.Mesh(geo, hairMats[matIndex % hairMats.length]);
    lock.castShadow = true;
    lock.frustumCulled = false;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.92, 6, 6), lock.material);
    tip.position.copy(points[segments]);
    const group = new THREE.Group();
    group.add(lock, tip);
    return group;
  }
  // Soft hair mass behind the locks so gaps do not read as a cage
  const hairMass = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14),
    new THREE.MeshStandardMaterial({ color: '#aeb9c8', roughness: 0.72 }));
  hairMass.scale.set(0.9, 2.15, 0.44);
  hairMass.position.set(0, -0.31, -0.17);
  hairMass.castShadow = true;
  accessories.add(hairMass);
  // Back and sides: thick wavy locks over the mass
  for (let i = -8; i <= 8; i++) {
    const a = i * 0.2;
    const pivot = new THREE.Group();
    pivot.name = 'BertieHairLock';
    pivot.position.set(Math.sin(a) * 0.142, 0.055, -Math.cos(a) * 0.142);
    pivot.rotation.y = -a;
    const centre = 1 - Math.abs(i) / 9;
    const vary = 0.92 + 0.16 * Math.abs(Math.sin(i * 2.7));
    pivot.add(makeHairLock((0.82 + centre * 0.28) * vary, 0.019 + centre * 0.006, i * 1.37, Math.abs(i)));
    accessories.add(pivot);
    hairLocks.push({ pivot, phase: i * 1.37, side: Math.sign(i) });
  }
  // Front locks over her shoulders and chest, like the reference photo
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const pivot = new THREE.Group();
      pivot.name = 'BertieHairLockFront';
      pivot.position.set(side * (0.165 + k * 0.016), 0.05, 0.03 - k * 0.035);
      pivot.rotation.y = side * (0.55 + k * 0.16);
      pivot.add(makeHairLock(0.84 - k * 0.05, 0.015, side * 2.1 + k * 1.63, k + (side > 0 ? 1 : 3), 0.13));
      accessories.add(pivot);
      hairLocks.push({ pivot, phase: side * 2.1 + k * 1.63, side, front: true });
    }
  }

  // 3. Warm deep-brown lower face + berry lipstick + gold hoop earrings
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), skinMat);
  face.position.set(0, 0.02, 0.062);
  face.scale.set(0.88, 0.92, 0.78);
  accessories.add(face);

  // Big joyful smile: white teeth inside a berry lip arc
  const teeth = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8),
    new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.3 }));
  teeth.position.set(0, -0.024, 0.158);
  teeth.scale.set(1.15, 0.26, 0.26);
  const lipArc = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.0075, 8, 18, Math.PI), lipMat);
  lipArc.position.set(0, -0.016, 0.162);
  lipArc.rotation.z = Math.PI;
  lipArc.scale.set(1.3, 0.72, 1);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#63381e', roughness: 0.6 }));
  nose.position.set(0, 0.014, 0.166);
  nose.scale.set(1.1, 0.8, 0.7);
  accessories.add(teeth, lipArc, nose);

  // Skin eye band over the model's orange visor, so her eyes can show.
  // Her teal goggles already ride pushed up on the beanie.
  const eyeBand = new THREE.Mesh(new THREE.SphereGeometry(0.104, 16, 12),
    new THREE.MeshStandardMaterial({ color: '#7a4526', roughness: 0.58, emissive: '#2e1609', emissiveIntensity: 0.38 }));
  eyeBand.position.set(0, 0.072, 0.078);
  eyeBand.scale.set(0.96, 0.52, 0.74);
  accessories.add(eyeBand);

  const cheekMat = new THREE.MeshStandardMaterial({ color: '#96582f', roughness: 0.75 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#1c1008', roughness: 0.25 });
  const browMat = new THREE.MeshStandardMaterial({ color: '#4a423c', roughness: 0.7 });
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), cheekMat);
    cheek.position.set(side * 0.066, -0.014, 0.14);
    cheek.scale.set(1.05, 0.52, 0.1);
    accessories.add(cheek);
    // Big readable eyes behind the gold rims
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 12, 10), eyeWhiteMat);
    eye.position.set(side * 0.05, 0.068, 0.162);
    eye.scale.set(1.35, 0.78, 0.42);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0078, 10, 8), irisMat);
    iris.position.set(side * 0.05, 0.068, 0.172);
    iris.scale.set(1, 1, 0.5);
    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 6, 6), eyeWhiteMat);
    sparkle.position.set(side * 0.05 + 0.004, 0.076, 0.178);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0038, 6, 12, Math.PI), browMat);
    lid.position.set(side * 0.05, 0.076, 0.166);
    lid.scale.set(1.3, 0.62, 1);
    accessories.add(eye, iris, sparkle, lid);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 12, Math.PI * 0.8), browMat);
    brow.position.set(side * 0.05, 0.098, 0.162);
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
  const soleMat = new THREE.MeshStandardMaterial({ color: '#e8dcc4', roughness: 0.7 });
  for (const foot of footBones) {
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.16, 6, 12), bootMat);
    boot.rotation.x = Math.PI / 2;
    boot.scale.set(1, 1, 0.82);
    boot.position.set(0, 0.015, 0.055);
    boot.castShadow = true;
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), bootMat);
    toe.scale.set(1, 0.78, 1.05);
    toe.position.set(0, -0.005, 0.165);
    const cuffBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.11, 14), bootMat);
    cuffBoot.position.set(0, 0.085, -0.015);
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.19, 4, 10), soleMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.12, 1, 0.34);
    sole.position.set(0, -0.052, 0.06);
    foot.add(boot, toe, cuffBoot, sole);
  }

  // Rounded snowboarder proportions like the T-pose reference, in
  // Bertie's colors: lathe-profile puffy jacket with tapered waist and
  // hem, rounded shoulders, capsule sleeves, baggy capsule snow pants.
  // No helmet: plum beanie and pink goggles above stay hers.
  if (chestBone) {
    const jacket = new THREE.Group();
    jacket.name = 'BertieJacket';
    const tealMat = new THREE.MeshStandardMaterial({ color: '#0e6b73', roughness: 0.82 });
    const tealDark = new THREE.MeshStandardMaterial({ color: '#0a545c', roughness: 0.85 });
    const plumMat = new THREE.MeshStandardMaterial({ color: '#6d1a46', roughness: 0.8 });
    const creamMat = new THREE.MeshStandardMaterial({ color: '#f2e8d5', roughness: 0.85 });
    const charcoalMat = new THREE.MeshStandardMaterial({ color: '#2c2e34', roughness: 0.88 });
    const profile = [
      [0.02, -0.34], [0.14, -0.335], [0.19, -0.30], [0.2, -0.22],
      [0.175, -0.10], [0.185, 0.02], [0.21, 0.13], [0.2, 0.21],
      [0.165, 0.275], [0.115, 0.315], [0.07, 0.33],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 24), tealMat);
    body.scale.set(1.05, 1, 0.76);
    body.position.set(0, -0.01, 0.005);
    body.castShadow = true;
    jacket.add(body);
    // Soft quilt seams following the lathe radius, not cage rings
    for (const [y, r] of [[0.16, 0.206], [0.02, 0.187], [-0.13, 0.18], [-0.25, 0.196]]) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 6, 28), tealDark);
      seam.rotation.x = Math.PI / 2;
      seam.scale.set(1.05, 0.76, 1);
      seam.position.set(0, y, 0.005);
      jacket.add(seam);
    }
    const zipper = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.5, 4, 8), plumMat);
    zipper.scale.set(1, 1, 0.55);
    zipper.position.set(0, -0.01, 0.156);
    zipper.rotation.x = 0.06;
    const zipPull = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.035, 4, 8),
      new THREE.MeshStandardMaterial({ color: '#c8ccd4', roughness: 0.35, metalness: 0.7 }));
    zipPull.position.set(0, 0.18, 0.164);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.028, 10, 20), plumMat);
    collar.rotation.x = Math.PI / 2 - 0.22;
    collar.scale.set(1, 0.85, 1);
    collar.position.set(0, 0.305, 0.025);
    jacket.add(zipper, zipPull, collar);
    for (const side of [-1, 1]) {
      const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.075, 4, 8), creamMat);
      pocket.position.set(side * 0.115, -0.18, 0.132);
      pocket.rotation.z = side * 0.85;
      jacket.add(pocket);
    }
    chestBone.add(jacket);
    // Puffy capsule sleeves: cream upper, plum band, cream forearm
    for (const arm of upperArmBones) {
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.14, 6, 14), creamMat);
      sleeve.position.set(0, -0.1, 0);
      sleeve.castShadow = true;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.074, 0.05, 16), plumMat);
      band.position.set(0, -0.205, 0);
      arm.add(sleeve, band);
    }
    for (const arm of forearmBones) {
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.13, 6, 14), creamMat);
      sleeve.position.set(0, -0.09, 0);
      sleeve.castShadow = true;
      const cuffSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.055, 0.045, 14), tealMat);
      cuffSleeve.position.set(0, -0.195, 0);
      arm.add(sleeve, cuffSleeve);
    }
    // Baggy rounded snow pants over thighs and shins
    for (const leg of thighBones) {
      const pant = new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.17, 6, 14), charcoalMat);
      pant.position.set(0, -0.13, 0);
      pant.castShadow = true;
      leg.add(pant);
    }
    for (const leg of shinBones) {
      const pant = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.16, 6, 14), charcoalMat);
      pant.position.set(0, -0.12, 0);
      pant.castShadow = true;
      const hemPant = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.082, 0.055, 14), charcoalMat);
      hemPant.position.set(0, -0.245, 0);
      leg.add(pant, hemPant);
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
