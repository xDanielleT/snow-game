// Glowing on-snow Second Wind boost pads: animated neon cyan & gold chevron strips flush
// with the slope that give a punchy speed surge, +1.5s clock bonus, and extra ramp air!
import * as THREE from 'three';
import { curveShift } from './route.js';

function makeChevronTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(12, 28, 48, 0.85)';
  ctx.fillRect(0, 0, 256, 512);

  // Side neon rails
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(8, 0, 12, 512);
  ctx.fillRect(236, 0, 12, 512);

  // Three bold forward-pointing electric chevrons
  for (let i = 0; i < 4; i++) {
    const y = 64 + i * 128;
    ctx.strokeStyle = i % 2 === 0 ? '#ffd23f' : '#38bdf8';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(48, y + 44);
    ctx.lineTo(128, y - 22);
    ctx.lineTo(208, y + 44);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createBoostPads(slope, { hillHeight, random, blocked }) {
  const tex = makeChevronTexture();
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, opacity: 0.94, depthWrite: false, side: THREE.DoubleSide });
  const WIDTH = 2.8;
  const LENGTH = 6.6;
  const ROWS = 10;
  const pads = [];

  for (let n = 0; n < 3; n++) {
    const geo = new THREE.PlaneGeometry(WIDTH, LENGTH, 2, ROWS);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    slope.add(mesh);
    pads.push({ mesh, x: 0, along: 0, used: false });
  }

  function placePad(pad, along) {
    pad.along = along;
    pad.used = false;
    for (let tries = 0; tries < 24; tries++) {
      pad.x = (random() * 2 - 1) * 8.5;
      if (!blocked(pad.x, along)) break;
    }
    const { position } = pad.mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const u = row / ROWS;
      const lx = (col / 2 - 0.5) * WIDTH;
      const lz = -u * LENGTH;
      const ly = hillHeight(pad.x + lx, along + lz) + 0.09;
      position.setXYZ(i, lx, ly, lz);
    }
    position.needsUpdate = true;
  }

  return {
    reset() {
      let along = -95;
      for (const pad of pads) {
        placePad(pad, along);
        along -= 130 + random() * 55;
      }
    },
    update(dt, { distance, riderX, airborne, playing, finishDistance, onBoost }) {
      // Animate chevrons scrolling downhill toward the viewer
      tex.offset.y = (tex.offset.y - dt * 2.2) % 1;
      for (const pad of pads) {
        if (pad.along + distance > 18) {
          const furthest = Math.min(...pads.map((p) => p.along));
          const nextAlong = furthest - (125 + random() * 60);
          if (-nextAlong < finishDistance - 55) placePad(pad, nextAlong);
        }
        const z = pad.along + distance;
        pad.mesh.position.set(pad.x + curveShift(-pad.along, distance), 0, z);
        pad.mesh.visible = z > -165 && z < 16 && -pad.along < finishDistance - 45;
        if (playing && !airborne && !pad.used && z >= 0 && z <= LENGTH && Math.abs(riderX - pad.x) < WIDTH * 0.58) {
          pad.used = true;
          onBoost();
        }
      }
    },
  };
}
