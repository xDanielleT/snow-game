// Checkered Peak-to-Base alpine finish arch & finish corral at the bottom of the mountain run.
import * as THREE from 'three';

function makeFinishBannerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  // Top & bottom checkered racing bands
  const sq = 24;
  for (let y = 0; y < 48; y += sq) {
    for (let x = 0; x < 1024; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#ffffff' : '#0f1c2e';
      ctx.fillRect(x, y, sq, sq);
      ctx.fillRect(x, 192 - 48 + y, sq, sq);
    }
  }
  // Center navy & gold title bar
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(0, 48, 1024, 96);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, 48, 1024, 6);
  ctx.fillRect(0, 138, 1024, 6);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 64px Bahnschrift, "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('COMMUNITY HALL · BINGO', 512, 99);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckeredTapeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  for (let x = 0; x < 512; x += 16) {
    for (let y = 0; y < 32; y += 16) {
      ctx.fillStyle = ((x / 16 + y / 16) % 2 === 0) ? '#ffffff' : '#0f1c2e';
      ctx.fillRect(x, y, 16, 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFinishGate(slope, hillHeight, finishDistance) {
  const group = new THREE.Group();
  slope.add(group);

  const pillarMat = new THREE.MeshStandardMaterial({ color: '#14243b', roughness: 0.45, metalness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f5b82e', roughness: 0.3, metalness: 0.7 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#ff6a1f', roughness: 0.55, side: THREE.DoubleSide });
  const postMat = new THREE.MeshStandardMaterial({ color: '#1e3554', roughness: 0.5 });

  const spanHalf = 9.5;

  // Main alpine finish truss towers
  for (const side of [-1, 1]) {
    const x = side * spanHalf;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), pillarMat);
    tower.position.set(x, 3.0, 0);
    tower.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.3, 0.72), goldMat);
    cap.position.set(x, 6.2, 0);
    group.add(tower, cap);

    // Alpine finish-corral side banners leading into & past the finish line
    for (const z of [-12, -4, 4, 12]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8), postMat);
      pole.position.set(x + side * 0.4, 0.7, z);
      pole.castShadow = true;
      group.add(pole);
    }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.85), fenceMat);
    net.position.set(x + side * 0.4, 0.82, 0);
    net.rotation.y = Math.PI / 2;
    group.add(net);
  }

  // Overhead checkered FINISH banner spanning the run
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(spanHalf * 2 + 0.6, 2.3),
    new THREE.MeshBasicMaterial({ map: makeFinishBannerTexture(), toneMapped: false, side: THREE.DoubleSide }),
  );
  banner.position.set(0, 5.2, 0);
  group.add(banner);

  // Checkered snow strip painted across the ground at the finish line
  const lineStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(spanHalf * 2, 1.15),
    new THREE.MeshBasicMaterial({ map: makeCheckeredTapeTexture(), toneMapped: false, transparent: true, opacity: 0.92 }),
  );
  lineStrip.rotation.x = -Math.PI / 2;
  lineStrip.position.set(0, 0.12, 0);
  group.add(lineStrip);

  // Waist-high finish tape that snaps cleanly when the rider breaks through it!
  const tape = new THREE.Mesh(
    new THREE.PlaneGeometry(spanHalf * 2 - 0.8, 0.24),
    new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false, side: THREE.DoubleSide }),
  );
  tape.position.set(0, 1.05, 0);
  group.add(tape);

  let broken = false;

  return {
    reset() {
      broken = false;
      tape.visible = true;
    },
    breakTape() {
      broken = true;
      tape.visible = false;
    },
    update(distance) {
      const z = distance - finishDistance;
      group.visible = z > -185 && z < 28;
      if (!group.visible) return;
      group.position.set(0, hillHeight(0, -finishDistance), z);
      if (!broken) tape.visible = true;
    },
  };
}

function makeCheckpointTexture(label) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c1f36';
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 102, 512, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 48px Bahnschrift, "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 58);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Glowing cyan & gold alpine Checkpoint arches along the run that award bonus time (+18s)
export function createCheckpoints(slope, hillHeight, marks) {
  const poleMat = new THREE.MeshStandardMaterial({ color: '#142a44', roughness: 0.45, metalness: 0.5 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false });
  const spanHalf = 9.2;

  const gates = marks.map((at, idx) => {
    const group = new THREE.Group();
    slope.add(group);
    for (const side of [-1, 1]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.4, 0.42), poleMat);
      tower.position.set(side * spanHalf, 2.7, 0);
      tower.castShadow = true;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.6, 0.46), glowMat);
      strip.position.set(side * (spanHalf - 0.16), 2.5, 0);
      group.add(tower, strip);
    }
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(spanHalf * 2 + 0.4, 1.65),
      new THREE.MeshBasicMaterial({ map: makeCheckpointTexture(`SHORTCUT ${idx + 1} · +18s`), toneMapped: false, side: THREE.DoubleSide }),
    );
    banner.position.set(0, 4.75, 0);
    group.add(banner);
    return { group, at, cleared: false };
  });

  return {
    reset() {
      for (const g of gates) g.cleared = false;
    },
    update(distance, onClear) {
      for (const g of gates) {
        const z = distance - g.at;
        g.group.visible = z > -180 && z < 16;
        if (g.group.visible) g.group.position.set(0, hillHeight(0, -g.at), z);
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
