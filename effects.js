// Visual effects: soft snow clouds, ground rings and a star flash.
// Each hit plays in layers: a short flash, a cloud that opens up, then mist that thins out.
import * as THREE from 'three';

const PUFFS = 180;

function drawTexture(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  return new THREE.CanvasTexture(canvas);
}

// A lumpy cloud built from many faint circles, so its edge is uneven
const cloudTexture = () => drawTexture(128, (pen) => {
  pen.fillStyle = 'rgba(255, 255, 255, 0.07)';
  for (let i = 0; i < 150; i++) {
    const angle = Math.random() * Math.PI * 2;
    const reach = Math.random() ** 0.7 * 40;
    pen.beginPath();
    pen.arc(64 + Math.cos(angle) * reach, 64 + Math.sin(angle) * reach, 6 + Math.random() * 15, 0, Math.PI * 2);
    pen.fill();
  }
});

const starTexture = () => drawTexture(128, (pen) => {
  pen.translate(64, 64);
  pen.fillStyle = '#fff';
  pen.beginPath();
  for (let i = 0; i < 16; i++) {
    const reach = i % 2 ? 11 : i % 4 ? 36 : 62;
    pen.lineTo(Math.cos((i / 16) * Math.PI * 2) * reach, Math.sin((i / 16) * Math.PI * 2) * reach);
  }
  pen.fill();
});

export function createEffects(parent) {
  // ---------- Clouds ----------
  const geometry = new THREE.BufferGeometry();
  const position = new Float32Array(PUFFS * 3);
  const look = new Float32Array(PUFFS * 3); // size, opacity, turn
  const tint = new Float32Array(PUFFS * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('look', new THREE.BufferAttribute(look, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { cloud: { value: cloudTexture() }, zoom: { value: 800 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 look;
      attribute vec3 tint;
      uniform float zoom;
      varying vec3 vLook;
      varying vec3 vTint;
      void main() {
        vLook = look;
        vTint = tint;
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        // Fade out close to the camera, where a cloud would fill the screen
        vLook.y *= smoothstep(2.0, 4.5, -seen.z);
        gl_PointSize = min(look.x * zoom / max(0.5, -seen.z), 260.0);
        gl_Position = projectionMatrix * seen;
        // Sort it as if it were a little nearer, so the ground does not slice it flat
        vec4 nearer = projectionMatrix * vec4(seen.xy, min(-0.2, seen.z + look.x * 0.6), 1.0);
        gl_Position.z = nearer.z / nearer.w * gl_Position.w;
        if (vLook.y < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D cloud;
      varying vec3 vLook;
      varying vec3 vTint;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float c = cos(vLook.z);
        float s = sin(vLook.z);
        float shape = texture2D(cloud, vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5).a;
        // The edge wears away as the cloud fades, instead of the whole thing just going see-through
        float alpha = smoothstep(0.9 - vLook.y, 1.9 - vLook.y, shape) * min(1.0, vLook.y * 1.4);
        if (alpha < 0.01) discard;
        // Lighter on top and cooler underneath, so white snow still shows against white snow
        vec3 color = mix(vec3(1.0), vTint, smoothstep(-0.25, 0.4, p.y));
        gl_FragColor = vec4(color, alpha * 0.8);
        #include <colorspace_fragment>
      }`,
  });
  const cloudPoints = new THREE.Points(geometry, material);
  cloudPoints.frustumCulled = false;
  parent.add(cloudPoints);
  const puffs = Array.from({ length: PUFFS }, () => ({ age: 1, life: 0 }));
  let next = 0;

  function puff({ x, y, z, vx = 0, vy = 0, vz = 0, size, life, color }) {
    const i = next;
    next = (next + 1) % PUFFS;
    puffs[i] = { age: 0, life, size, vx, vy, vz, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 1.5 };
    position.set([x, y, z], i * 3);
    color.toArray(tint, i * 3);
    geometry.attributes.tint.needsUpdate = true;
  }

  // ---------- Rings and star ----------
  const rings = Array.from({ length: 4 }, () => {
    // Three broken arcs read better than one clean circle
    const ring = new THREE.Group();
    const ringMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const inner = 0.86 - i * 0.05;
      ring.add(new THREE.Mesh(new THREE.RingGeometry(inner, 1, 24, 1, i * 2.1, 1.3 + i * 0.25).rotateX(-Math.PI / 2), ringMaterial));
    }
    ring.visible = false;
    parent.add(ring);
    return { ring, material: ringMaterial, age: 1, life: 0, size: 1 };
  });
  let nextRing = 0;
  function ring(x, y, z, size, life, color) {
    const item = rings[nextRing];
    nextRing = (nextRing + 1) % rings.length;
    Object.assign(item, { age: 0, life, size });
    item.material.color.set(color);
    item.ring.position.set(x, y + 0.08, z);
    item.ring.rotation.y = Math.random() * 6;
  }

  const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), transparent: true, depthWrite: false, depthTest: false }));
  star.visible = false;
  parent.add(star);
  const flash = { age: 1, life: 0, size: 1 };
  function starFlash(x, y, z, size, color) {
    Object.assign(flash, { age: 0, life: 0.16, size });
    star.position.set(x, y, z);
    star.material.color.set(color);
    star.material.rotation = Math.random();
  }

  // ---------- Ready-made effects ----------
  const cool = new THREE.Color('#8fabc9');
  const random = (size) => (Math.random() - 0.5) * size;

  return {
    carve(x, y, side, speed) {
      puff({
        x: x + random(0.3), y: y + 0.15, z: 0.6 + random(0.4),
        vx: -side * (1.5 + Math.random() * 2.5), vy: 0.8 + Math.random() * 1.4,
        size: 0.7 + Math.random() * 0.5 + speed * 0.012, life: 0.5 + Math.random() * 0.35, color: cool,
      });
    },
    takeOff(x, y) {
      for (let i = 0; i < 8; i++) puff({ x: x + random(1.6), y: y + 0.1, z: random(0.8), vx: random(3), vy: 0.6 + Math.random(), size: 0.8 + Math.random() * 0.6, life: 0.6, color: cool });
    },
    landing(x, y, force) {
      ring(x, y, 0.2, 0.8 + force * 0.8, 0.32, '#a9c2dd');
      const count = 8 + Math.round(force * 14);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + random(0.4);
        const push = 1.5 + force * 3 * (0.5 + Math.random());
        puff({ x: x + Math.cos(angle) * 0.4, y: y + 0.15, z: Math.sin(angle) * 0.4, vx: Math.cos(angle) * push, vy: 0.5 + Math.random() * 1.6 * force, vz: Math.sin(angle) * push, size: 0.5 + force * 0.45 + Math.random() * 0.4, life: 0.4 + Math.random() * 0.5, color: cool });
      }
    },
    trick(x, y, combo) {
      starFlash(x, y + 1, 0.5, 2.6 + combo * 0.35, '#ffd23f');
      ring(x, y, 0.2, 1.5 + combo * 0.15, 0.42, '#ffb300');
    },
    crash(x, y) {
      starFlash(x, y + 0.9, 0.3, 4, '#ffffff');
      ring(x, y, 0, 3.6, 0.45, '#8fabc9');
      for (let i = 0; i < 40; i++) {
        const angle = Math.random() * Math.PI * 2;
        const push = 1.5 + Math.random() * 6;
        puff({ x: x + random(0.6), y: y + 0.3 + Math.random() * 0.8, z: random(0.6), vx: Math.cos(angle) * push, vy: 0.8 + Math.random() * 3, vz: Math.sin(angle) * push, size: 0.9 + Math.random() * 1.2, life: 0.7 + Math.random() * 0.9, color: cool });
      }
    },
    // flow is how fast the hill is sliding past
    update(dt, flow, camera, pixelHeight) {
      material.uniforms.zoom.value = pixelHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      const drag = Math.exp(-4 * dt);
      puffs.forEach((item, i) => {
        item.age += dt;
        const t = item.life ? item.age / item.life : 1;
        if (t >= 1) { look[i * 3 + 1] = 0; look[i * 3] = 0; return; }
        // Burst out fast, then hang in the air
        item.vx *= drag; item.vy = item.vy * drag - 0.5 * dt; item.vz *= drag;
        position[i * 3] += item.vx * dt;
        position[i * 3 + 1] += item.vy * dt;
        position[i * 3 + 2] += (item.vz + flow * 0.3) * dt;
        look[i * 3] = item.size * (0.5 + 1.2 * (1 - (1 - t) ** 3));
        look[i * 3 + 1] = 0.95 * (1 - t);
        look[i * 3 + 2] = item.turn + item.spin * item.age;
      });
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.look.needsUpdate = true;

      for (const item of rings) {
        item.age += dt;
        const t = item.life ? item.age / item.life : 1;
        item.ring.visible = t < 1;
        if (t >= 1) continue;
        item.ring.scale.setScalar(item.size * (0.2 + 0.8 * (1 - (1 - t) ** 3)));
        item.ring.position.z += flow * 0.12 * dt;
        item.material.opacity = 0.75 * (1 - t);
      }

      flash.age += dt;
      const t = flash.life ? flash.age / flash.life : 1;
      star.visible = t < 1;
      star.scale.setScalar(flash.size * (0.6 + 0.4 * Math.min(1, t * 3)));
      star.material.opacity = 1 - t * t;
    },
  };
}
