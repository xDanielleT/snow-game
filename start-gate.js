// Bertie's house on the crest above town. Before the run the front door
// is shut fast with snow drifted against it and Bertie silhouetted in the
// warm window. On Start she bursts clean down through that door, rides it
// off the porch, and launches down the high slope into the city.
import * as THREE from 'three';
import { curveShift } from './route.js';

function makeMailboxTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#374151';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#f5b82e';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 484, 164);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 96px Bahnschrift, "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BERTIE', 256, 100);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// The intact front door: plum panels, brass knob, house number, a wreath
// she is about to ruin. Painted on canvas so it reads at a glance.
function makeDoorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6d1a46';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#4a0f2f';
  ctx.lineWidth = 10;
  for (const y of [36, 196, 356]) ctx.strokeRect(30, y, 196, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 4;
  for (const y of [44, 204, 364]) ctx.strokeRect(38, y, 180, 112);
  // Brass number 42 and knob
  ctx.fillStyle = '#f5b82e';
  ctx.font = '700 54px Bahnschrift, "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('42', 128, 92);
  ctx.beginPath();
  ctx.arc(214, 272, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b97e14';
  ctx.beginPath();
  ctx.arc(214, 272, 8, 0, Math.PI * 2);
  ctx.fill();
  // Wreath
  ctx.strokeStyle = '#1e6b4f';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(128, 252, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e63946';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 52, 252 + Math.sin(a) * 52, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Warm window with Bertie inside, bun and all, getting ready to make an exit
function makeSilhouetteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffcb6b';
  ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = '#3a1c10';
  ctx.beginPath(); // shoulders
  ctx.ellipse(128, 330, 92, 96, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // head
  ctx.arc(128, 168, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // the bun
  ctx.arc(128, 104, 27, 0, Math.PI * 2);
  ctx.fill();
  // Curtains either side
  ctx.fillStyle = '#9d2449';
  ctx.fillRect(0, 0, 34, 320);
  ctx.fillRect(222, 0, 34, 320);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts });

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createStartGate(slope, hillHeight) {
  const group = new THREE.Group();
  slope.add(group);

  const walls = mat('#c96f4a', { roughness: 0.9 });
  const cream = mat('#f3e5cf');
  const plum = mat('#6d1a46');
  const wood = mat('#7c4a2d');
  const snow = mat('#edf4fc', { roughness: 0.75 });
  const darkInside = new THREE.MeshBasicMaterial({ color: '#2a1408' });

  // Snowy crest the house sits on, high above the town below
  const mound = new THREE.Mesh(new THREE.SphereGeometry(9.5, 20, 14), snow);
  mound.position.set(0, -2.6, 7.5);
  mound.scale.set(1.25, 0.42, 1);
  mound.receiveShadow = true;
  group.add(mound);

  // --- Bertie's house, centred behind the start, front facing downhill ---
  // Local +z is the front of the house; the group is turned so the front
  // (porch, door) faces -z, down the slope toward the city.
  const house = new THREE.Group();
  house.position.set(0, 0.55, 8.6);
  house.rotation.y = Math.PI;
  const foundation = box(8.6, 2.4, 7, mat('#6b7280', { roughness: 0.95 }), 0, 0.3, 0);
  const body = box(8, 4.4, 6.4, walls, 0, 3.5, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 3.4, 4), snow);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.05, 1, 0.85);
  roof.position.y = 7.4;
  roof.castShadow = true;
  const chimney = box(0.9, 2.2, 0.9, mat('#8a4b3a', { roughness: 0.95 }), 2.4, 7.6, -0.8);
  house.add(foundation, body, roof, chimney);

  // The doorway: warm dark opening, cream frame. Before the burst the
  // intact door fills it; after, torn hinge plates and spilled snow remain.
  const doorway = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.3), darkInside);
  doorway.position.set(0, 3.0, 3.22);
  house.add(doorway);
  const hingePlates = [];
  for (const side of [-1, 1]) {
    house.add(box(0.24, 3.55, 0.2, cream, side * 0.97, 3.05, 3.24));
    for (const hy of [1.9, 3.1, 4.2]) {
      const plate = box(0.32, 0.17, 0.09, mat('#9aaec4', { metalness: 0.7, roughness: 0.35 }), side * 0.8, hy, 3.3);
      plate.visible = false;
      hingePlates.push(plate);
      house.add(plate);
    }
  }
  house.add(box(2.2, 0.26, 0.2, cream, 0, 4.85, 3.24));
  const spill = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 10), snow);
  spill.position.set(0, 1.3, 3.7);
  spill.scale.set(1.1, 0.42, 0.85);
  spill.visible = false;
  house.add(spill);
  // Warm light spilling out once the door is off
  const doorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 3.6),
    new THREE.MeshBasicMaterial({ color: '#ffcb6b', transparent: true, opacity: 0, toneMapped: false }),
  );
  doorGlow.position.set(0, 3.05, 3.28);
  house.add(doorGlow);

  // The intact door itself, snow drifted hard against its foot.
  // It rattles, then bursts off and tumbles into the yard.
  const doorPanel = new THREE.Group();
  const doorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 3.28, 0.14),
    [
      plum, plum, plum, plum,
      new THREE.MeshStandardMaterial({ map: makeDoorTexture(), roughness: 0.7 }),
      plum,
    ],
  );
  doorSlab.castShadow = true;
  doorPanel.add(doorSlab);
  // Snow drifted against the foot of the door — it stays behind (as spill)
  // when the door itself goes flying, so Bertie is never hidden behind it
  const drift = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), snow);
  drift.position.set(0, 1.55, 3.72);
  drift.scale.set(1.15, 0.5, 0.8);
  house.add(drift);
  const DOOR_HOME = new THREE.Vector3(0, 3.0, 3.3);
  doorPanel.position.copy(DOOR_HOME);
  house.add(doorPanel);

  // Porch across the front, light left on for her return
  const porchRoof = box(6.8, 0.24, 2.6, wood, 0, 5.15, 4.3);
  porchRoof.rotation.x = 0.14;
  const porchSnow = box(6.9, 0.18, 2.65, snow, 0, 5.34, 4.3);
  porchSnow.rotation.x = 0.14;
  house.add(porchRoof, porchSnow, box(6.8, 0.35, 2.8, wood, 0, 1.32, 4.35));
  for (const px of [-3.1, 3.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 3.6, 8), cream);
    post.position.set(px, 3.3, 5.45);
    post.castShadow = true;
    house.add(post);
  }
  const porchLightMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false });
  const porchLight = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), porchLightMat);
  porchLight.position.set(1.45, 4.5, 3.4);
  house.add(porchLight, box(0.34, 0.1, 0.34, plum, 1.45, 4.73, 3.4));

  // Windows: Bertie silhouetted in one before the burst, curtains in the other
  const silhouette = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.65),
    new THREE.MeshBasicMaterial({ map: makeSilhouetteTexture(), toneMapped: false }),
  );
  silhouette.position.set(-2.55, 3.8, 3.22);
  house.add(silhouette, box(1.55, 0.16, 0.14, cream, -2.55, 4.7, 3.24));
  const curtained = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.65),
    new THREE.MeshBasicMaterial({ color: '#ffcb6b', toneMapped: false }),
  );
  curtained.position.set(2.55, 3.8, 3.22);
  house.add(curtained, box(1.55, 0.16, 0.14, cream, 2.55, 4.7, 3.24));
  group.add(house);

  // --- Porch steps and the snow ramp she launches off ---
  const steps = new THREE.Group();
  steps.position.set(0, 0, 2.6);
  for (let i = 0; i < 3; i++) {
    steps.add(box(3.6 - i * 0.5, 0.34, 1.15, wood, 0, 0.75 + i * 0.42, i * 0.9));
    steps.add(box(3.65 - i * 0.5, 0.13, 1.2, snow, 0, 0.97 + i * 0.42, i * 0.9));
  }
  steps.add(box(2.3, 0.07, 1.15, plum, 0, 0.62, -0.9)); // welcome mat, about to be history
  group.add(steps);
  const launchRamp = box(4.6, 0.5, 5.2, snow, 0, 0.1, -0.6);
  launchRamp.rotation.x = -0.16;
  group.add(launchRamp);

  // --- The mailbox: BERTIE, flag up ---
  const mailboxGroup = new THREE.Group();
  mailboxGroup.position.set(5.1, 0.2, 1.6);
  mailboxGroup.rotation.y = -0.28;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 8), wood);
  post.position.y = 0.67;
  post.castShadow = true;
  const boxBody = box(1.55, 0.72, 0.85, mat('#374151', { roughness: 0.5, metalness: 0.4 }), 0, 1.62, 0);
  const namePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.56),
    new THREE.MeshBasicMaterial({ map: makeMailboxTexture(), toneMapped: false }),
  );
  namePlate.position.set(0, 1.62, -0.44);
  namePlate.rotation.y = Math.PI;
  const flag = box(0.1, 0.62, 0.1, mat('#e63946'), 0.86, 1.95, 0.25);
  const mailboxSnow = box(1.62, 0.16, 0.92, snow, 0, 2.05, 0);
  mailboxGroup.add(post, boxBody, namePlate, flag, mailboxSnow);
  group.add(mailboxGroup);

  // A snowman neighbor seeing her off from the other side of the yard
  const snowman = new THREE.Group();
  snowman.position.set(-5.6, 0.15, 2.6);
  snowman.rotation.y = 0.5;
  const base = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 12), snow);
  base.position.y = 0.6;
  base.scale.y = 0.85;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), snow);
  head.position.y = 1.72;
  base.castShadow = head.castShadow = true;
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.14, 8, 16).rotateX(Math.PI / 2), mat('#2a9d8f', { roughness: 0.95 }));
  scarf.position.y = 1.38;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 8).rotateX(-Math.PI / 2), mat('#ff8a24'));
  nose.position.set(0, 1.72, -0.6);
  snowman.add(base, head, scarf, nose);
  group.add(snowman);

  // --- Burst debris: wood splinters and a spray of snow ---
  const splinters = Array.from({ length: 16 }, (_, i) => {
    const s = box(0.09, 0.5 + (i % 4) * 0.14, 0.05, i % 3 ? wood : plum);
    s.visible = false;
    s.userData.vel = new THREE.Vector3();
    s.userData.spin = new THREE.Vector3();
    house.add(s);
    return s;
  });
  const SPRAY = 140;
  const sprayPos = new Float32Array(SPRAY * 3);
  const sprayVel = new Float32Array(SPRAY * 3);
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const sprayMat = new THREE.PointsMaterial({
    color: '#ffffff', size: 0.17, transparent: true, opacity: 0, depthWrite: false,
  });
  const spray = new THREE.Points(sprayGeo, sprayMat);
  spray.frustumCulled = false;
  spray.visible = false;
  house.add(spray);

  let state = 'intact'; // intact -> rattling -> burst
  let burstT = 0;
  let pulse = 0;

  function place() {
    group.position.set(0, hillHeight(0, 0), 0);
  }
  place();

  return {
    reset() {
      state = 'intact';
      burstT = 0;
      group.visible = true;
      doorPanel.visible = true;
      doorPanel.position.copy(DOOR_HOME);
      doorPanel.rotation.set(0, 0, 0);
      silhouette.visible = true;
      drift.visible = true;
      spill.visible = false;
      doorGlow.material.opacity = 0;
      hingePlates.forEach((p) => { p.visible = false; });
      splinters.forEach((s) => { s.visible = false; });
      spray.visible = false;
      sprayMat.opacity = 0;
      place();
    },
    // She is winding up behind the door
    rattle() {
      if (state === 'intact') state = 'rattling';
    },
    // The door comes DOWN. Splinters, snow, and Bertie right behind it.
    burst() {
      if (state === 'burst') return;
      state = 'burst';
      burstT = 0;
      silhouette.visible = false;
      drift.visible = false;
      spill.visible = true;
      hingePlates.forEach((p) => { p.visible = true; });
      for (const s of splinters) {
        s.visible = true;
        s.position.set((Math.random() - 0.5) * 1.4, 1.8 + Math.random() * 2.6, 3.45);
        s.userData.vel.set((Math.random() - 0.5) * 5, 2 + Math.random() * 3.5, 6 + Math.random() * 6);
        s.userData.spin.set(Math.random() * 9 - 4.5, Math.random() * 9 - 4.5, Math.random() * 9 - 4.5);
      }
      for (let i = 0; i < SPRAY; i++) {
        sprayPos.set([(Math.random() - 0.5) * 1.7, 1.6 + Math.random() * 3, 3.5], i * 3);
        sprayVel.set([(Math.random() - 0.5) * 6, 1 + Math.random() * 4.5, 5 + Math.random() * 8], i * 3);
      }
      sprayGeo.attributes.position.needsUpdate = true;
      spray.visible = true;
      sprayMat.opacity = 0.95;
    },
    get burstDone() { return state === 'burst'; },
    update(dt, distance) {
      pulse += dt * 3;
      const glow = state === 'burst' ? 1 : 0.78 + Math.sin(pulse) * 0.22;
      porchLightMat.color.setRGB(glow, 0.85 * glow, 0.63 * glow);
      if (state === 'rattling') {
        // The whole door shudders in its frame
        doorPanel.position.x = Math.sin(pulse * 14) * 0.045;
        doorPanel.position.z = DOOR_HOME.z + Math.abs(Math.sin(pulse * 7)) * 0.05;
        doorPanel.rotation.z = Math.sin(pulse * 11) * 0.02;
      } else if (state === 'burst') {
        burstT += dt;
        doorGlow.material.opacity = Math.min(0.16, burstT * 0.3);
        // The door flies out, tumbles, and lands face-down in the yard snow
        const t = Math.min(burstT / 0.85, 1);
        const ease = 1 - (1 - t) ** 3;
        doorPanel.position.set(
          DOOR_HOME.x - ease * 2.6,
          DOOR_HOME.y + Math.sin(t * Math.PI) * 1.1 - ease * 2.15,
          DOOR_HOME.z + ease * 5.4,
        );
        doorPanel.rotation.set(-ease * Math.PI * 0.52, ease * 0.5, ease * 0.35);
        for (const s of splinters) {
          if (s.position.y > 1.05 || s.userData.vel.y > 0) {
            s.userData.vel.y -= 13 * dt;
            s.position.addScaledVector(s.userData.vel, dt);
            s.rotation.x += s.userData.spin.x * dt;
            s.rotation.y += s.userData.spin.y * dt;
            s.rotation.z += s.userData.spin.z * dt;
            if (s.position.y < 1.05) s.position.y = 1.05;
          }
        }
        if (spray.visible) {
          for (let i = 0; i < SPRAY * 3; i += 3) {
            sprayVel[i + 1] -= 8.5 * dt;
            sprayPos[i] += sprayVel[i] * dt;
            sprayPos[i + 1] += sprayVel[i + 1] * dt;
            sprayPos[i + 2] += sprayVel[i + 2] * dt;
          }
          sprayGeo.attributes.position.needsUpdate = true;
          sprayMat.opacity = Math.max(0, 0.95 - burstT * 0.85);
          if (sprayMat.opacity <= 0) spray.visible = false;
        }
      }
      group.position.set(curveShift(0, distance), hillHeight(0, 0), distance);
      group.visible = distance < 48;
    },
  };
}
