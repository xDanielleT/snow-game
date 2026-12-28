// High-craft 3D collectible tokens & power-ups along the slope:
// - crystal: Faceted sapphire-cyan gem suspended in a spinning brushed-silver medallion ring
// - gold:    Sculpted 3D metallic gold 5-point star trophy token with amber halo (over ramps)
// - shield:  Layered metallic emerald-teal shield crest with gold trim & orbiting energy ring
// - boost:   Sculpted neon-orange/gold lightning bolt inside a spinning hype ring (+Hype & +2.5s)
// - clock:   Alpine chrono-token stopwatch medallion (+5s bonus race time)
import * as THREE from 'three';

const COUNT = 120;
export const GOLD_VALUE = 5;

function makeStarShape(outer = 0.34, inner = 0.15, points = 5) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / points + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function makeShieldShape(scale = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.48 * scale);
  s.quadraticCurveTo(0.24 * scale, 0.44 * scale, 0.38 * scale, 0.32 * scale);
  s.quadraticCurveTo(0.37 * scale, -0.14 * scale, 0, -0.48 * scale);
  s.quadraticCurveTo(-0.37 * scale, -0.14 * scale, -0.38 * scale, 0.32 * scale);
  s.quadraticCurveTo(-0.24 * scale, 0.44 * scale, 0, 0.48 * scale);
  return s;
}

function makeBoltShape() {
  const s = new THREE.Shape();
  s.moveTo(0.06, 0.44);
  s.lineTo(-0.24, 0.02);
  s.lineTo(-0.02, 0.02);
  s.lineTo(-0.14, -0.44);
  s.lineTo(0.24, 0.06);
  s.lineTo(0.02, 0.06);
  s.closePath();
  return s;
}

// Each visual layer of a collectible is an InstancedMesh so all tokens stay ultra-fast (< 12 draw calls)
function makeTokenLayers(parent) {
  const mk = (geo, mat, max) => {
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.frustumCulled = false;
    m.castShadow = true;
    m.count = 0;
    parent.add(m);
    return m;
  };

  const metallic = (color, emissive, intensity, metalness = 0.72, roughness = 0.22) =>
    new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, metalness, roughness });

  // 1. Ice Medallion Token (sapphire gem core + brushed silver beveled outer ring)
  const crystalCoreGeo = new THREE.IcosahedronGeometry(0.24, 0).scale(0.88, 1.15, 0.52);
  const crystalRingGeo = new THREE.TorusGeometry(0.36, 0.052, 8, 22);
  const crystal = [
    { mesh: mk(crystalCoreGeo, metallic('#0ea5e9', '#0284c7', 0.48, 0.35, 0.14), COUNT), spinSpeed: 2.6, tilt: 0 },
    { mesh: mk(crystalRingGeo, metallic('#e2edf8', '#38bdf8', 0.28, 0.86, 0.2), COUNT), spinSpeed: 2.6, tilt: 0 },
  ];

  // 2. Solar Gold Star Trophy Token (metallic extruded 5-point star + bold gold coin ring)
  const goldStarGeo = new THREE.ExtrudeGeometry(makeStarShape(0.34, 0.15), {
    depth: 0.1, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2,
  }).translate(0, 0, -0.05);
  const goldRingGeo = new THREE.TorusGeometry(0.46, 0.06, 10, 24);
  const gold = [
    { mesh: mk(goldStarGeo, metallic('#ffd23f', '#f59e0b', 0.55, 0.88, 0.18), 24), spinSpeed: 3.1, tilt: 0 },
    { mesh: mk(goldRingGeo, metallic('#f59e0b', '#fbbf24', 0.35, 0.9, 0.22), 24), spinSpeed: -2.0, tilt: 0.25 },
  ];

  // 3. Layered Alpine Shield Crest (emerald metallic body + gold outer trim + orbiting energy ring)
  const shieldBackGeo = new THREE.ExtrudeGeometry(makeShieldShape(1.22), {
    depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2,
  }).translate(0, 0, -0.04);
  const shieldCoreGeo = new THREE.ExtrudeGeometry(makeShieldShape(0.88), {
    depth: 0.13, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2,
  }).translate(0, 0, -0.065);
  const shieldHaloGeo = new THREE.TorusGeometry(0.68, 0.038, 8, 28);
  const shield = [
    { mesh: mk(shieldBackGeo, metallic('#f5be36', '#d97706', 0.3, 0.88, 0.22), 8), spinSpeed: 2.2, tilt: 0 },
    { mesh: mk(shieldCoreGeo, metallic('#10b981', '#059669', 0.55, 0.55, 0.18), 8), spinSpeed: 2.2, tilt: 0 },
    { mesh: mk(shieldHaloGeo, metallic('#34d399', '#10b981', 0.75, 0.4, 0.15), 8), spinSpeed: -3.2, tilt: 0.7 },
  ];

  // 4. Hype Boost Lightning Token (electric orange-gold bolt + glowing ring)
  const boltGeo = new THREE.ExtrudeGeometry(makeBoltShape(), {
    depth: 0.11, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2,
  }).translate(0, 0, -0.055);
  const boltRingGeo = new THREE.TorusGeometry(0.48, 0.048, 8, 24);
  const boost = [
    { mesh: mk(boltGeo, metallic('#ff7a1f', '#ff5500', 0.72, 0.75, 0.2), 12), spinSpeed: 3.4, tilt: 0 },
    { mesh: mk(boltRingGeo, metallic('#ffd23f', '#f59e0b', 0.5, 0.85, 0.2), 12), spinSpeed: -2.6, tilt: 0.45 },
  ];

  // 5. Chrono / Time-Extend Stopwatch Medallion (+5s bonus time!)
  const clockRimGeo = new THREE.TorusGeometry(0.42, 0.07, 10, 24);
  const clockFaceGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.09, 20).rotateX(Math.PI / 2);
  const clockCrownGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10).translate(0, 0.49, 0);
  const clock = [
    { mesh: mk(clockRimGeo, metallic('#f5be36', '#f59e0b', 0.35, 0.88, 0.2), 10), spinSpeed: 2.3, tilt: 0 },
    { mesh: mk(clockFaceGeo, metallic('#0ea5e9', '#38bdf8', 0.6, 0.25, 0.18), 10), spinSpeed: 2.3, tilt: 0 },
    { mesh: mk(clockCrownGeo, metallic('#ffd23f', '#f59e0b', 0.4, 0.9, 0.2), 10), spinSpeed: 2.3, tilt: 0 },
  ];

  return { crystal, gold, shield, boost, clock };
}

export function createItems(parent, { hillHeight, random, onRamp }) {
  const layers = makeTokenLayers(parent);

  let items = [];
  let nextLine = 0;
  let nextShield = 0;
  let nextBoost = 0;
  let nextClock = 0;
  let time = 0;
  const add = (kind, x, y, along) => { if (items.length < COUNT) items.push({ kind, x, y, along, pull: 0 }); };

  function addLine(riderX) {
    const start = nextLine;
    const middle = THREE.MathUtils.clamp(riderX + (random() * 2 - 1) * 10, -14, 14);
    const sway = (random() * 2 - 1) * 3.5;
    for (let i = 0; i < 7; i++) {
      const along = start - i * 2.6;
      const x = middle + Math.sin(i / 2) * sway;
      // Crown the center of occasional lines with a glowing Gold Star Token!
      const kind = i === 3 && random() < 0.28 ? 'gold' : 'crystal';
      if (!onRamp(x, along)) add(kind, x, hillHeight(x, along) + 0.82, along);
    }
    nextLine -= 40 + random() * 24;

    if (-start > nextShield) {
      const x = THREE.MathUtils.clamp(middle + (random() < 0.5 ? -6.5 : 6.5), -16, 16);
      add('shield', x, hillHeight(x, start) + 1.0, start);
      nextShield = -start + 380 + random() * 240;
    }
    if (-start > nextBoost) {
      const x = THREE.MathUtils.clamp(middle + (random() < 0.5 ? 5.5 : -5.5), -15, 15);
      add('boost', x, hillHeight(x, start - 10) + 0.96, start - 10);
      nextBoost = -start + 210 + random() * 140;
    }
    if (-start > nextClock) {
      const x = THREE.MathUtils.clamp(middle + (random() * 2 - 1) * 7, -15, 15);
      add('clock', x, hillHeight(x, start - 18) + 0.96, start - 18);
      nextClock = -start + 280 + random() * 160;
    }
  }

  const place = new THREE.Matrix4();
  const spinY = new THREE.Quaternion();
  const tiltX = new THREE.Quaternion();
  const rot = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3(1, 0, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const spot = new THREE.Vector3();

  return {
    reset() {
      items = [];
      nextLine = -32;
      nextShield = 220;
      nextBoost = 130;
      nextClock = 190;
    },
    // A trail of tokens along the path a jump really takes, crowned with a Gold Star Trophy at the apex
    addRampArc(ramp, lipHeight, lipAlong, rise, speed, gravity) {
      items = items.filter((item) => item.ramp !== ramp);
      for (let i = 0; i < 7; i++) {
        const t = 0.12 + i * 0.13;
        const before = items.length;
        add(i === 3 ? 'gold' : 'crystal', ramp.x, lipHeight + rise * t - gravity * t * t / 2 + 0.85, lipAlong - speed * t);
        if (items.length > before) items.at(-1).ramp = ramp;
      }
    },
    // A row of tokens hovering cleanly above a rail
    addRailRow(rail, heightAt) {
      items = items.filter((item) => item.ramp !== rail);
      for (let d = 3; d < rail.length; d += 4) {
        const before = items.length;
        add(d + 4 >= rail.length ? 'gold' : 'crystal', rail.x, heightAt(rail, rail.along - d) + 0.9, rail.along - d);
        if (items.length > before) items.at(-1).ramp = rail;
      }
    },
    // Keeps trees off token lines, so chasing them is never a trap
    blocks: (x, along) => items.some((item) => Math.abs(item.along - along) < 3 && Math.abs(item.x - x) < 2.6),
    update(dt, { distance, x, y, reach, playing, collect }) {
      time += dt;
      while (nextLine > -distance - 150) addLine(x);
      const counts = { crystal: 0, gold: 0, shield: 0, boost: 0, clock: 0 };
      items = items.filter((item) => {
        let z = item.along + distance;
        const near = Math.hypot(item.x - x, z, item.y - y);
        if (playing && near < reach) item.pull = Math.min(1, item.pull + dt * 7.5);
        if (item.pull) {
          item.x += (x - item.x) * item.pull;
          item.y += (y - item.y) * item.pull;
          item.along += (-distance - item.along) * item.pull;
          z = item.along + distance;
        }
        if (playing && (item.pull > 0.55 || Math.hypot(item.x - x, z, item.y - y) < 0.78)) {
          collect(item.kind);
          return false;
        }
        if (z > 7) return false;
        const group = layers[item.kind];
        if (group && z > -135 && counts[item.kind] < group[0].mesh.instanceMatrix.count) {
          const idx = counts[item.kind]++;
          const bob = Math.sin(time * 3.2 + item.along * 0.4) * 0.1;
          spot.set(item.x, item.y + bob, z);
          for (const part of group) {
            spinY.setFromAxisAngle(up, time * part.spinSpeed + item.along * 0.35);
            if (part.tilt) {
              tiltX.setFromAxisAngle(right, part.tilt);
              rot.copy(spinY).multiply(tiltX);
            } else {
              rot.copy(spinY);
            }
            place.compose(spot, rot, one);
            part.mesh.setMatrixAt(idx, place);
          }
        }
        return true;
      });
      for (const [kind, group] of Object.entries(layers)) {
        for (const part of group) {
          part.mesh.count = counts[kind];
          part.mesh.instanceMatrix.needsUpdate = true;
        }
      }
    },
    list: (distance) => items.map((item) => [item.kind, item.x, item.along + distance, item.y]),
  };
}
