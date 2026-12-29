// Bends the rider into tricks that the original model has no animation for.
// A pose says where the hips, board and hands go. The knees and elbows are worked out from that,
// so the boots stay on the board, a grabbing hand really reaches it, and the arms never stretch
// past anatomical bone length (even during crashes or crossfades where detached hand bones drift).
//
// Lengths are thousandths of a model unit: the rider is about 31 tall. Angles are degrees.
// Directions: n = towards the nose of the board, u = up, t = towards the toes (where the chest faces).
import * as THREE from 'three';
import mixamo from './mixamo-moves.json';

const UNIT = 0.001;
const NOSE = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const TOE = new THREE.Vector3(1, 0, 0);
const HEEL_EDGE = new THREE.Vector3(-3, 0.6, 0.6); // where a method grab holds the board: t, u, n

// Hand positions are measured from the shoulder in arm lengths, turning with the chest
const BASE = {
  yaw: 0, // turns the whole rider: 90 faces the chest downhill
  hipN: 0, hipU: 14, hipT: -3,
  lean: 25, side: 0, twist: 25, curl: 15, // lean goes towards the toes, side towards the nose
  headTurn: 55, headTilt: 0,
  boardN: 0, boardU: 0.3, boardT: 0, boardPitch: 0, boardRoll: 0, boardYaw: 0, // pitch lifts the nose, roll lifts the toe edge
  rightN: 0.6, rightU: -0.35, rightT: 0.4, // front hand
  leftN: -0.65, leftU: -0.3, leftT: 0.3, // back hand
  grab: 0, // 1 puts the front hand on the heel edge between the boots
};

export const POSES = {
  ride: {},
  // Porch-steps ready stance: crouched low over the front door,
  // hands forward, eyes locked straight down her street
  gateReady: {
    yaw: 0, hipN: -1.5, hipU: 11.4, hipT: -2.2,
    lean: 34, side: 10, twist: 28, curl: 22, headTurn: 72, headTilt: -6,
    boardN: 0, boardU: 0.3, boardT: 0,
    rightN: 0.82, rightU: 0.04, rightT: 0.32,
    leftN: 0.48, leftU: 0.04, leftT: 0.56,
  },
  // Explosive launch off the porch steps
  gatePull: {
    yaw: 0, hipN: 4.5, hipU: 12.2, hipT: -1.5,
    lean: 44, side: 18, twist: 22, curl: 26, headTurn: 68, headTilt: -10,
    boardN: 0, boardU: 0.3, boardT: 0,
    rightN: 0.45, rightU: -0.25, rightT: 0.38,
    leftN: -0.58, leftU: -0.15, leftT: 0.25,
  },
  // Coffin slide: flat on the back, feet first, back arm up
  coffin: {
    yaw: 80, hipU: 1.9, hipT: -4, lean: -80, twist: 0, curl: 14, headTurn: 0, headTilt: 30,
    boardU: 5, boardT: 11.5, boardRoll: 68,
    rightN: 0.85, rightU: 0.1, rightT: -0.1, leftN: -0.45, leftU: 0.25, leftT: 0.8,
  },
  // Method grab: board pulled up behind, back arched, free arm thrown high
  method: {
    hipU: 15, hipT: 1, lean: -6, side: 36, twist: 26, curl: -38, headTurn: 64, headTilt: -12,
    boardN: 1.5, boardU: 11, boardT: -7.5, boardPitch: 16, boardRoll: -80, boardYaw: 22,
    leftN: -0.7, leftU: 0.85, leftT: -0.2, grab: 1,
  },
  // Weight over the front foot with the tail in the air
  press: {
    hipN: 7, hipU: 14, hipT: -2, lean: 18, side: 18, twist: 10,
    boardU: 3.4, boardPitch: -21,
    rightN: 0.75, rightU: 0.1, rightT: 0.2, leftN: -0.8, leftU: 0.35, leftT: 0.1,
  },
  // Low and balanced on a rail, arms out
  rail: {
    hipU: 11.5, lean: 34, twist: 20, headTurn: 60,
    rightN: 0.85, rightU: 0.05, rightT: 0.2, leftN: -0.85, leftU: 0.15, leftT: 0.1,
  },
  // Deep carves with a hand on the snow, one for each edge
  toeCarve: {
    hipU: 10.5, hipT: 2.5, lean: 58, side: 8, twist: 8, curl: 24, headTurn: 78, headTilt: -24,
    boardRoll: 26,
    rightN: 0.85, rightU: 0.35, rightT: 0.15, leftN: -0.35, leftU: -0.85, leftT: 0.8,
  },
  heelCarve: {
    hipU: 8.5, hipT: -9, lean: 14, side: -6, twist: 42, curl: 24, headTurn: 40, headTilt: 14,
    boardRoll: -26,
    rightN: 0.35, rightU: -0.75, rightT: 0.85, leftN: -0.85, leftU: 0.4, leftT: -0.35,
  },
  // Knees up and compact, for spins and flips
  tuck: {
    hipU: 11.5, hipT: -3, lean: 46, twist: 16, curl: 36, boardU: 4,
    rightN: 0.25, rightU: -0.75, rightT: 0.3, leftN: -0.3, leftU: -0.7, leftT: 0.3,
  },
  // Realistic snowboarder wipeout: seated back on the snow, board kicked up in front,
  // hands bracing naturally at her sides with relaxed elbows (zero stretchy ligaments)
  crash: {
    yaw: 18, hipN: -2.5, hipU: 3.4, hipT: -7.5,
    lean: -34, side: -8, twist: 12, curl: 22, headTurn: 28, headTilt: 18,
    boardN: 2.5, boardU: 2.8, boardT: 4.5, boardPitch: 14, boardRoll: 34, boardYaw: -10,
    rightN: 0.42, rightU: -0.62, rightT: 0.28,
    leftN: -0.52, leftU: -0.58, leftT: -0.35,
  },
};

export const MOVES = mixamo;

const KEYS = Object.keys(BASE);
const rad = THREE.MathUtils.degToRad;
const turn = (axis, degrees) => new THREE.Quaternion().setFromAxisAngle(axis, rad(degrees));

// The rotation that carries one direction and its bend side onto another
function aim(fromDir, fromSide, toDir, toSide) {
  const basis = (dir, side) => {
    const y = dir.clone().normalize();
    const z = side.clone().addScaledVector(y, -side.dot(y));
    if (z.lengthSq() < 1e-8) {
      // Fallback orthogonal axis if side is nearly collinear with dir
      const fallback = Math.abs(y.y) < 0.9 ? UP : TOE;
      z.copy(fallback).addScaledVector(y, -fallback.dot(y));
    }
    z.normalize();
    return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z);
  };
  const from = new THREE.Quaternion().setFromRotationMatrix(basis(fromDir, fromSide));
  const to = new THREE.Quaternion().setFromRotationMatrix(basis(toDir, toSide));
  return to.multiply(from.invert());
}

export function createPoser(model) {
  let skeleton;
  model.traverse((node) => { if (node.isSkinnedMesh) skeleton ??= node.skeleton; });
  const facing = turn(UP, 90); // the model was built facing sideways
  const bones = {};
  const rest = {};
  skeleton.bones.forEach((bone, i) => {
    const name = bone.name.replace(/_\d+$/, '');
    const matrix = skeleton.boneInverses[i].clone().invert();
    const place = new THREE.Vector3();
    const spin = new THREE.Quaternion();
    matrix.decompose(place, spin, new THREE.Vector3());
    bones[name] = bone;
    rest[name] = { place: place.applyQuaternion(facing), spin: facing.clone().multiply(spin) };
  });
  const offset = (name, parent) => rest[name].place.clone().sub(rest[parent].place);
  const span = (a, b) => rest[a].place.distanceTo(rest[b].place);
  const posed = ['Snowboard', 'spine', 'spine001', 'spine002', 'spine003', 'spine004', 'spine005', 'spine006',
    'pelvisL', 'pelvisR', 'shoulderL', 'shoulderR', 'upper_armL', 'upper_armR', 'forearmL', 'forearmR', 'handL', 'handR',
    'thighL', 'thighR', 'shinL', 'shinR'];

  const pose = { ...BASE };
  const saved = posed.map((name) => ({ bone: bones[name], place: new THREE.Vector3(), spin: new THREE.Quaternion() }));
  const armBones = ['upper_armL', 'forearmL', 'handL', 'upper_armR', 'forearmR', 'handR']
    .map((name) => ({ bone: bones[name], place: new THREE.Vector3(), spin: new THREE.Quaternion() }));
  let weight = 0;
  let held = false;
  let armsClamped = false;

  // Where a bone is now, measured inside the model
  function inModel(node) {
    node.updateMatrix();
    return node.parent === model ? node.matrix.clone() : inModel(node.parent).multiply(node.matrix);
  }
  const posInModel = (node) => new THREE.Vector3().setFromMatrixPosition(inModel(node));
  const ONE = new THREE.Vector3(1, 1, 1);
  function put(name, place, bend, amount) {
    const bone = bones[name];
    const goal = new THREE.Matrix4().compose(place, bend.clone().multiply(rest[name].spin), ONE);
    goal.premultiply(inModel(bone.parent).invert());
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    goal.decompose(p, q, new THREE.Vector3());
    bone.position.lerp(p, amount);
    bone.quaternion.slerp(q, amount);
  }

  // Two bones and a joint: finds the elbow or knee, given both ends and the way it should bend
  function limb([upper, lower, end], start, goal, bendTo, restBend, amount) {
    const a = span(upper, lower);
    const b = span(lower, end);
    const reach = goal.clone().sub(start);
    const rawLen = reach.length();
    const length = THREE.MathUtils.clamp(rawLen, Math.abs(a - b) + 1e-4, (a + b) * 0.992);
    const dir = rawLen > 1e-6 ? reach.divideScalar(rawLen) : new THREE.Vector3(0, -1, 0);
    const along = THREE.MathUtils.clamp((a * a - b * b + length * length) / (2 * length), -a * 0.999, a * 0.999);
    const side = bendTo.clone().addScaledVector(dir, -bendTo.dot(dir));
    if (side.lengthSq() < 1e-8) {
      const fallback = Math.abs(dir.y) < 0.9 ? UP : TOE;
      side.copy(fallback).addScaledVector(dir, -fallback.dot(dir));
    }
    side.normalize();
    const joint = start.clone().addScaledVector(dir, along).addScaledVector(side, Math.sqrt(Math.max(0, a * a - along * along)));
    const tip = start.clone().addScaledVector(dir, length);
    const upperBend = aim(offset(lower, upper), restBend, joint.clone().sub(start), side);
    const lowerBend = aim(offset(end, lower), restBend, tip.clone().sub(joint), side);
    put(upper, start, upperBend, amount);
    put(lower, joint, lowerBend, amount);
    return { tip, lowerBend };
  }

  // Keep detached hand bones strictly attached to the forearms at true bone lengths even when
  // the AnimationMixer is crossfading or playing Fall purely without the poser.
  function clampArms() {
    const back = TOE.clone().negate();
    let needed = false;
    const states = [];
    for (const side of ['L', 'R']) {
      const [upper, lower, end] = [`upper_arm${side}`, `forearm${side}`, `hand${side}`];
      const a = span(upper, lower);
      const b = span(lower, end);
      const start = posInModel(bones[upper]);
      const elbow = posInModel(bones[lower]);
      const hand = posInModel(bones[end]);
      const reach = start.distanceTo(hand);
      const upperLen = start.distanceTo(elbow);
      const lowerLen = elbow.distanceTo(hand);
      const stretched = reach > (a + b) * 1.01
        || Math.abs(upperLen - a) > a * 0.05
        || Math.abs(lowerLen - b) > b * 0.05;
      if (stretched) needed = true;
      states.push({ side, upper, lower, end, start, elbow, hand, stretched });
    }
    if (!needed) return;
    for (const item of armBones) {
      item.place.copy(item.bone.position);
      item.spin.copy(item.bone.quaternion);
    }
    armsClamped = true;
    for (const st of states) {
      if (!st.stretched) continue;
      // Preserve the clip's natural elbow bend direction when clamping reach
      const line = st.hand.clone().sub(st.start);
      const lineDir = line.lengthSq() > 1e-8 ? line.normalize() : new THREE.Vector3(0, -1, 0);
      const bend = st.elbow.clone().sub(st.start);
      bend.addScaledVector(lineDir, -bend.dot(lineDir));
      if (bend.lengthSq() < 1e-7) {
        bend.set(st.side === 'R' ? 0.35 : -0.35, -0.45, -1);
      }
      const { tip, lowerBend } = limb([st.upper, st.lower, st.end], st.start, st.hand, bend, back, 1);
      put(st.end, tip, lowerBend, 1);
    }
  }

  function solve(w) {
    const whole = turn(UP, -pose.yaw);
    const point = (n, u, t) => new THREE.Vector3().addScaledVector(NOSE, n * UNIT).addScaledVector(UP, u * UNIT).addScaledVector(TOE, t * UNIT);
    const spots = {};
    const bends = {};

    // Capture the mixer's current hand & elbow spots before overwriting spine/shoulders,
    // so blending (0 < w < 1) interpolates the hand target cleanly instead of stretching detached bones.
    const mixerHands = {};
    const mixerElbows = {};
    for (const side of ['L', 'R']) {
      mixerHands[side] = posInModel(bones[`hand${side}`]);
      mixerElbows[side] = posInModel(bones[`forearm${side}`]);
    }

    bends.Snowboard = whole.clone().multiply(turn(UP, -pose.boardYaw)).multiply(turn(TOE, -pose.boardPitch)).multiply(turn(NOSE, pose.boardRoll));
    spots.Snowboard = point(pose.boardN, pose.boardU, pose.boardT).applyQuaternion(whole);
    put('Snowboard', spots.Snowboard, bends.Snowboard, w);

    const follow = (name, parent, bend, amount = w) => {
      spots[name] = offset(name, parent).applyQuaternion(bends[parent]).add(spots[parent]);
      bends[name] = bend;
      put(name, spots[name], bend, amount);
    };
    bends.spine = whole.clone().multiply(turn(UP, -pose.twist * 0.3)).multiply(turn(NOSE, -pose.lean)).multiply(turn(TOE, pose.side));
    spots.spine = point(pose.hipN, pose.hipU, pose.hipT).applyQuaternion(whole);
    put('spine', spots.spine, bends.spine, w);
    const bent = (share) => bends.spine.clone().multiply(turn(UP, -pose.twist * 0.7 * share)).multiply(turn(NOSE, -pose.curl * share));
    follow('spine001', 'spine', bent(0.33));
    follow('spine002', 'spine001', bent(0.66));
    follow('spine003', 'spine002', bent(1));
    const head = bent(1).multiply(turn(UP, -(pose.headTurn - pose.twist))).multiply(turn(NOSE, -pose.headTilt)).slerp(whole.clone().multiply(turn(UP, -pose.headTurn)), pose.lean < -40 ? 0 : 0.6);
    follow('spine004', 'spine003', bent(1));
    follow('spine005', 'spine004', bent(1).slerp(head, 0.5));
    follow('spine006', 'spine005', head);
    follow('pelvisL', 'spine', bends.spine);
    follow('pelvisR', 'spine', bends.spine);

    const chest = bends.spine003;
    const back = TOE.clone().negate();
    for (const [side, name] of [['L', 'left'], ['R', 'right']]) {
      const [upper, lower, end] = [`upper_arm${side}`, `forearm${side}`, `hand${side}`];
      follow(`shoulder${side}`, 'spine003', chest);
      // Use the actual blended shoulder socket so arm bones always connect rigidly with zero stretch
      const start = posInModel(bones[upper]);
      const arm = (span(upper, lower) + span(lower, end)) / UNIT;
      const posedStart = offset(upper, `shoulder${side}`).applyQuaternion(chest).add(spots[`shoulder${side}`]);
      const posedGoal = point(pose[`${name}N`] * arm, pose[`${name}U`] * arm, pose[`${name}T`] * arm).applyQuaternion(chest).add(posedStart);
      if (side === 'R' && pose.grab) posedGoal.lerp(HEEL_EDGE.clone().multiplyScalar(UNIT).applyQuaternion(bends.Snowboard).add(spots.Snowboard), pose.grab);
      const goal = mixerHands[side].clone().lerp(posedGoal, w);
      const posedOut = point(side === 'R' ? 0.35 : -0.35, -0.45, -1).applyQuaternion(chest);
      const mixerOut = mixerElbows[side].clone().sub(start);
      const out = mixerOut.lengthSq() > 1e-7 ? mixerOut.normalize().lerp(posedOut.clone().normalize(), w) : posedOut;
      // Solve at weight = 1 so upper_arm, forearm and detached hand ALWAYS keep exact rest bone lengths
      const { tip, lowerBend } = limb([upper, lower, end], start, goal, out, back, 1);
      put(end, tip, lowerBend, 1);
    }

    // Join the legs up sooner than the rest, so boots and shins never part while blending
    const legs = Math.min(1, w * 4);
    const knees = TOE.clone().applyQuaternion(bends.spine).add(TOE.clone().applyQuaternion(bends.Snowboard)).normalize();
    for (const side of ['L', 'R']) {
      const start = posInModel(bones[`thigh${side}`]);
      const ankle = posInModel(bones[`foot${side}`]);
      const out = knees.clone().addScaledVector(NOSE.clone().applyQuaternion(bends.Snowboard), side === 'R' ? 0.35 : -0.35);
      limb([`thigh${side}`, `shin${side}`, `foot${side}`], start, ankle, out, TOE, legs);
    }
  }

  return {
    // Call before the animation mixer. It only rewrites bones that changed, so give it back what it left.
    before() {
      if (held) {
        for (const item of saved) {
          item.bone.position.copy(item.place);
          item.bone.quaternion.copy(item.spin);
        }
      } else if (armsClamped) {
        for (const item of armBones) {
          item.bone.position.copy(item.place);
          item.bone.quaternion.copy(item.spin);
        }
      }
      armsClamped = false;
    },
    // Call after the mixer. goal is a pose or null, speed is how fast to get there.
    after(goal, dt, speed = 10) {
      const ease = 1 - Math.exp(-speed * dt);
      if (goal && weight < 0.02) Object.assign(pose, BASE, goal); // start clean, without old trick angles
      if (goal) for (const key of KEYS) pose[key] += ((goal[key] ?? BASE[key]) - pose[key]) * ease;
      weight += ((goal ? 1 : 0) - weight) * ease;
      held = weight > 0.005;
      if (!held) {
        weight = 0;
        clampArms();
        return;
      }
      for (const item of saved) {
        item.place.copy(item.bone.position);
        item.spin.copy(item.bone.quaternion);
      }
      solve(weight);
    },
    // How far the front glove is from the heel edge, for the playtest
    gripGap() {
      const hand = posInModel(bones.handR);
      const board = new THREE.Vector3();
      const spin = new THREE.Quaternion();
      inModel(bones.Snowboard).decompose(board, spin, new THREE.Vector3());
      spin.multiply(rest.Snowboard.spin.clone().invert());
      return hand.distanceTo(HEEL_EDGE.clone().multiplyScalar(UNIT).applyQuaternion(spin).add(board)) / UNIT;
    },
    // Ratio of current arm segment distances to rest bone lengths (1.0 = exact, >1.05 = stretchy)
    armStretch() {
      let worst = 1;
      for (const side of ['L', 'R']) {
        const [upper, lower, end] = [`upper_arm${side}`, `forearm${side}`, `hand${side}`];
        const a = span(upper, lower);
        const b = span(lower, end);
        const s = posInModel(bones[upper]);
        const e = posInModel(bones[lower]);
        const h = posInModel(bones[end]);
        worst = Math.max(worst, s.distanceTo(h) / (a + b), s.distanceTo(e) / a, e.distanceTo(h) / b);
      }
      return worst;
    },
  };
}

// Mixes two poses: 0 gives the first, 1 the second
export function mixPoses(from, to, amount) {
  const result = {};
  for (const key of KEYS) result[key] = THREE.MathUtils.lerp(from[key] ?? BASE[key], to[key] ?? BASE[key], amount);
  return result;
}

// Reads a Mixamo move at a moment in time and mixes it over a pose
export function moveAt(name, seconds, over = {}, amount = 1) {
  const { fps, keys, frames } = mixamo[name];
  const at = Math.min(frames.length - 1.001, Math.max(0, seconds * fps));
  const from = frames[Math.floor(at)];
  const to = frames[Math.floor(at) + 1];
  const result = { ...BASE, ...over };
  keys.forEach((key, i) => {
    const value = from[i] + (to[i] - from[i]) * (at % 1);
    result[key] += (value - result[key]) * amount;
  });
  return result;
}
export const moveLength = (name) => (mixamo[name].frames.length - 1) / mixamo[name].fps;
