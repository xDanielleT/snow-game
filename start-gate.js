// Authentic Snowboard Cross (SBX) start gate at the top of the slope:
// - Sloped launch deck, side stall rails with waist-height pull handles,
//   overhead START gantry with glowing race lights, and a mechanical drop-down front gate.
import * as THREE from 'three';

function makeStartBannerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(0, 0, 512, 128);
  // Subtle gold racing stripes along top & bottom
  ctx.fillStyle = '#f2b830';
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 116, 512, 12);
  // Chevron accents
  ctx.fillStyle = '#ff6a1f';
  for (const sx of [24, 444]) {
    ctx.beginPath();
    ctx.moveTo(sx, 36);
    ctx.lineTo(sx + 22, 64);
    ctx.lineTo(sx, 92);
    ctx.lineTo(sx + 16, 92);
    ctx.lineTo(sx + 38, 64);
    ctx.lineTo(sx + 16, 36);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 68px Bahnschrift, "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START', 256, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBarrierTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#e63946';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStartGate(slope, hillHeight) {
  const group = new THREE.Group();
  slope.add(group);

  const frameMat = new THREE.MeshStandardMaterial({ color: '#1b2a40', roughness: 0.45, metalness: 0.55 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#9aaec4', roughness: 0.35, metalness: 0.72 });
  const gripMat = new THREE.MeshStandardMaterial({ color: '#f5b82e', roughness: 0.42, metalness: 0.15 });
  const deckMat = new THREE.MeshStandardMaterial({ color: '#2b3a4f', roughness: 0.85, metalness: 0.1 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#ff6a1f', roughness: 0.45, metalness: 0.2 });

  // 1. Sloped launch deck beneath the rider
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 2.5), deckMat);
  deck.position.set(0, -0.05, -0.05);
  deck.receiveShadow = true;
  group.add(deck);

  // Subtle snow grip strips across deck
  for (const z of [-0.75, -0.25, 0.25, 0.75]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.02, 0.08), steelMat);
    strip.position.set(0, 0.015, z);
    group.add(strip);
  }

  // 2. Twin side stall frames + waist-high SBX starting pull handles
  for (const side of [-1, 1]) {
    const x = side * 0.82;
    // Front & rear upright posts
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.35, 0.09), frameMat);
    frontPost.position.set(x, 0.68, -0.95);
    frontPost.castShadow = true;
    const rearPost = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.15, 0.09), frameMat);
    rearPost.position.set(x, 0.58, 0.85);
    rearPost.castShadow = true;
    // Top side rail connecting them
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.88), frameMat);
    sideRail.position.set(x, 1.05, -0.05);
    sideRail.castShadow = true;
    // Mid side panel strip
    const sideAccent = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 1.72), accentMat);
    sideAccent.position.set(x, 0.52, -0.05);

    // Authentic SBX pull-handle bracket protruding slightly inward at waist/chest height
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 10), steelMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(x - side * 0.14, 0.98, -0.42);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 12), gripMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(x - side * 0.26, 0.98, -0.42);
    handle.castShadow = true;

    group.add(frontPost, rearPost, sideRail, sideAccent, arm, handle);
  }

  // Neighboring outer stall dividers so it reads like a real multi-lane Snowboard Cross start house
  for (const outerX of [-2.45, 2.45]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.3, 0.11), frameMat);
    post.position.set(outerX, 0.65, -0.95);
    post.castShadow = true;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.75), frameMat);
    rail.position.set(outerX, 1.0, -0.1);
    group.add(post, rail);
  }

  // 3. Overhead START gantry arch spanning the start house
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.45, 0.18), frameMat);
    pillar.position.set(side * 2.55, 1.72, -1.0);
    pillar.castShadow = true;
    group.add(pillar);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.78, 0.22), frameMat);
  beam.position.set(0, 3.22, -1.0);
  beam.castShadow = true;
  group.add(beam);

  const bannerMat = new THREE.MeshBasicMaterial({ map: makeStartBannerTexture(), toneMapped: false });
  const bannerBack = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.66), bannerMat);
  bannerBack.position.set(0, 3.22, -0.88);
  group.add(bannerBack);

  // Race start light tree under the arch (3 glowing LEDs: amber ready -> green GO!)
  const lights = [];
  for (let i = -1; i <= 1; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffae19', toneMapped: false });
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), mat);
    bulb.position.set(i * 0.28, 2.72, -0.88);
    group.add(bulb);
    lights.push(mat);
  }

  // 4. Hinged mechanical front drop-down gate barrier (pivots flat onto snow at drop!)
  const gatePivot = new THREE.Group();
  gatePivot.position.set(0, 0.06, -1.02);
  group.add(gatePivot);

  const barrierBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.24, 0.06),
    new THREE.MeshStandardMaterial({ map: makeBarrierTexture(), roughness: 0.35, metalness: 0.1 }),
  );
  barrierBar.position.set(0, 0.62, 0);
  barrierBar.castShadow = true;
  gatePivot.add(barrierBar);

  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 0.05), steelMat);
    strut.position.set(side * 0.74, 0.34, 0);
    gatePivot.add(strut);
  }

  let dropProgress = 0; // 0 = closed upright, 1 = dropped flat onto snow
  let open = false;
  let pulse = 0;

  function place() {
    group.position.set(0, hillHeight(0, 0), 0);
  }
  place();

  return {
    reset() {
      open = false;
      dropProgress = 0;
      gatePivot.rotation.x = 0;
      group.visible = true;
      place();
    },
    drop() {
      open = true;
    },
    update(dt, distance) {
      pulse += dt * 4.5;
      if (open) {
        // Snappy spring-assisted mechanical gate drop (~0.18s)
        dropProgress = Math.min(1, dropProgress + dt * 6.5);
        const eased = 1 - (1 - dropProgress) ** 3;
        gatePivot.rotation.x = -eased * (Math.PI * 0.48);
        for (const mat of lights) mat.color.set('#22e584');
      } else {
        gatePivot.rotation.x = 0;
        const glow = 0.65 + Math.sin(pulse) * 0.35;
        lights.forEach((mat, i) => {
          mat.color.setRGB(1.0 * glow, (i === 1 ? 0.62 : 0.35) * glow, 0.1 * glow);
        });
      }
      group.position.set(0, hillHeight(0, 0), distance);
      group.visible = distance < 22;
    },
  };
}
