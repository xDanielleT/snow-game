// Rails to slide along. Steer into one or land on it, and the board locks on until the end or a jump.
import * as THREE from 'three';
import { curveShift, curveSlope } from './route.js';

const LENGTH = 24;
const POSTS = 4;
const CLEAR = { before: 14, after: 40, side: 3 }; // tree-free space around a rail

export function createRails(parent, { hillHeight, random, blocked }) {
  const steel = new THREE.MeshStandardMaterial({ color: '#0b5cad', roughness: 0.35, metalness: 0.3 });
  const cap = new THREE.MeshStandardMaterial({ color: '#ff6a1f', roughness: 0.6 });
  const snow = new THREE.MeshStandardMaterial({ color: '#dfeaf6', roughness: 0.9 });
  const rails = [0, 1].map(() => {
    const group = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, LENGTH), steel);
    const ends = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.7), cap));
    const posts = Array.from({ length: POSTS }, () => new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4), steel));
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8).scale(1, 0.75, 2.2), snow);
    group.add(bar, mound, ...ends, ...posts);
    group.traverse((node) => { node.castShadow = node.receiveShadow = true; node.frustumCulled = false; });
    parent.add(group);
    return { group, bar, ends, posts, mound, x: 0, along: 0, from: 0, to: 0, length: LENGTH };
  });

  const heightAt = (rail, along) => THREE.MathUtils.lerp(rail.from, rail.to, (rail.along - along) / LENGTH);

  function place(rail, along, riderX) {
    rail.along = along;
    for (let tries = 0; tries < 30; tries++) {
      rail.x = THREE.MathUtils.clamp(riderX + (random() * 2 - 1) * 11, -13, 13);
      if (!blocked(rail)) break;
    }
    // A straight bar, raised until the bumpiest snow under it still clears
    rail.from = hillHeight(rail.x, along);
    rail.to = hillHeight(rail.x, along - LENGTH);
    let lift = 0.75;
    for (let d = 0; d <= LENGTH; d++) lift = Math.max(lift, hillHeight(rail.x, along - d) - heightAt(rail, along - d) + 0.5);
    rail.from += lift;
    rail.to += lift;
    rail.bar.position.set(0, (rail.from + rail.to) / 2 - 0.1, -LENGTH / 2);
    rail.bar.rotation.x = Math.atan2(rail.to - rail.from, LENGTH);
    rail.ends.forEach((end, i) => end.position.set(0, (i ? rail.to : rail.from) - 0.12, i ? -LENGTH + 0.3 : -0.3));
    rail.posts.forEach((post, i) => {
      const d = 1 + (i / (POSTS - 1)) * (LENGTH - 2);
      post.position.set(0, heightAt(rail, along - d) - 1.3, -d);
    });
    rail.mound.position.set(0, hillHeight(rail.x, along + 1.4), 1.4);
  }

  return {
    list: rails,
    heightAt,
    reset(riderX, onPlace) {
      rails.forEach((rail, i) => { place(rail, -150 - i * 190, riderX); onPlace(rail); });
    },
    update(distance, riderX, onPlace) {
      for (const rail of rails) {
        if (rail.along - LENGTH + distance > 12) {
          place(rail, Math.min(...rails.map((other) => other.along)) - 150 - random() * 90, riderX);
          onPlace(rail);
        }
        const z = rail.along + distance;
        rail.group.position.set(rail.x + curveShift(-rail.along + LENGTH / 2, distance), 0, z);
        rail.group.rotation.y = -Math.atan(curveSlope(-rail.along + LENGTH / 2));
        rail.group.visible = z > -LENGTH - 160;
      }
    },
    // The rail under this spot, if any
    under: (x, along, reach) => rails.find((rail) => Math.abs(x - rail.x) < reach && along <= rail.along && along > rail.along - LENGTH),
    blocks: (x, along) => rails.some((rail) => Math.abs(x - rail.x) < CLEAR.side
      && along < rail.along + CLEAR.before && along > rail.along - LENGTH - CLEAR.after),
  };
}

// A ramp and a rail need their own lanes wherever they share a stretch of hill
export function lanesClash(ramp, rail) {
  return Math.abs(ramp.x - rail.x) < 5
    && ramp.along - 80 < rail.along + CLEAR.before && ramp.along + 14 > rail.along - LENGTH - CLEAR.after;
}
