import * as THREE from 'three';

// These four shapes use the same instancing and close-range cutoff as facial details.
export const clothingShapes = {
  panel: new THREE.BoxGeometry(1, 1, 1),
  band: new THREE.CylinderGeometry(1, 1, 1, 12),
  roll: new THREE.SphereGeometry(1, 8, 5),
  smile: new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.039, 0, -0.005),
    new THREE.Vector3(0, -0.021, 0.004),
    new THREE.Vector3(0.039, 0, -0.005)
  ), 5, 0.005, 4, false),
};

const fabrics = new Map();
function piece(parent, shape, color, x, y, z, width, height, depth, tilt = 0) {
  if (!fabrics.has(color)) {
    fabrics.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0.05 }));
  }
  const mesh = new THREE.Mesh(clothingShapes[shape], fabrics.get(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.rotation.z = tilt;
  parent.add(mesh);
  return mesh;
}

const cream = 0xfff5db;
const navy = 0x14233a;
const gold = 0xffba22;
const red = 0xc32938;

export function addFaceDetails(head, seed, formal = false, scale = 1) {
  piece(head, 'smile', 0x783b30, 0, -0.061 * scale, 0.16 * scale, scale, formal ? 0.32 : scale, scale);
  if (!formal && seed % 6 === 0) {
    for (const x of [-0.058, 0.058]) {
      piece(head, 'panel', navy, x * scale, 0.043 * scale, 0.17 * scale, 0.103 * scale, 0.013, 0.014);
      piece(head, 'panel', navy, x * scale, -0.008 * scale, 0.17 * scale, 0.1 * scale, 0.01, 0.012);
      for (const side of [-1, 1]) {
        piece(head, 'panel', navy, (x + side * 0.047) * scale, 0.018 * scale, 0.17 * scale, 0.01, 0.055 * scale, 0.012);
      }
    }
    piece(head, 'panel', navy, 0, 0.027 * scale, 0.172 * scale, 0.03, 0.01, 0.014);
  }
}

function addPass(person, color) {
  for (const side of [-1, 1]) {
    piece(person, 'panel', color, side * 0.058, 1.29, 0.168, 0.024, 0.265, 0.014, -side * 0.39);
  }
  piece(person, 'panel', cream, 0, 1.09, 0.16, 0.135, 0.17, 0.025);
  piece(person, 'panel', color, 0, 1.145, 0.177, 0.12, 0.044, 0.012);
  piece(person, 'panel', navy, 0, 1.053, 0.177, 0.082, 0.016, 0.012);
}

export function dressPerson(person, role, style, seed, accent) {
  const { leftArm, rightArm } = person.userData;
  if (role === 'cadet' || role === 'commander') {
    // Keep the centre of the jacket clear for the competition bib.
    for (const arm of [leftArm, rightArm]) {
      const joint = arm.userData.elbow || arm;
      piece(joint, 'band', cream, 0, joint === arm ? -0.468 : -0.178, 0, 0.077, 0.024, 0.077);
    }
    if (role === 'commander') {
      for (const z of [-0.167, 0.167]) {
        piece(person, 'panel', red, 0, 1.13, z, 0.109, 0.686, 0.02, -0.54);
        piece(person, 'panel', gold, 0.053, 1.112, z, 0.02, 0.68, 0.023, -0.54);
      }
      piece(person, 'roll', gold, 0.127, 1.307, 0.185, 0.059, 0.059, 0.019);
    }
  } else if (role === 'staff' || role === 'security') {
    const trim = role === 'staff' ? gold : 0x9ae6d0;
    for (const side of [-1, 1]) {
      piece(person, 'panel', trim, side * 0.175, 1.195, 0.123, 0.067, 0.44, 0.058);
      piece(person, 'panel', trim, side * 0.175, 1.195, -0.123, 0.067, 0.44, 0.058);
    }
    piece(person, 'band', trim, 0, 0.96, 0, 0.219, 0.068, 0.142);
    piece(person, 'band', cream, 0, 0.96, 0, 0.224, 0.023, 0.147);
    addPass(person, trim);
  } else if (role === 'medic') {
    piece(person, 'band', 0x018864, 0, 0.9, 0, 0.228, 0.1, 0.15);
    for (const arm of [leftArm, rightArm]) {
      piece(arm, 'band', 0x018864, 0, -0.15, 0, 0.082, 0.112, 0.082);
    }
    for (const z of [-0.162, 0.162]) {
      piece(person, 'panel', 0x018864, 0, 1.226, z, 0.066, 0.21, 0.024);
      piece(person, 'panel', 0x018864, 0, 1.226, z, 0.21, 0.066, 0.025);
    }
  } else if (role === 'judge' || role === 'lineJudge') {
    piece(rightArm, 'band', red, 0, -0.16, 0, 0.082, 0.14, 0.082);
    addPass(person, red);
  } else if (role === 'supporter') {
    const scarf = seed % 2 ? 0xf75b32 : 0x00b9a9;
    piece(person, 'band', scarf, 0, 1.421, 0, 0.206, 0.108, 0.167);
    for (const side of [-1, 1]) {
      const y = 1.22 + side * 0.04;
      piece(person, 'panel', scarf, side * 0.125, y, 0.169, 0.113, 0.4, 0.033, side * 0.08);
      piece(person, 'panel', cream, side * 0.137, y - 0.124, 0.17, 0.116, 0.053, 0.037, side * 0.08);
    }
  } else if (role === 'vendor') {
    piece(person, 'panel', 0x325555, 0, 0.987, 0.155, 0.392, 0.69, 0.044);
    piece(person, 'panel', cream, 0, 0.888, 0.182, 0.25, 0.142, 0.014);
  } else if (role === 'photographer' || (role === 'visitor' && seed % 4 === 1)) {
    piece(person, 'roll', navy, 0, 1.104, -0.2, 0.238, 0.307, 0.149);
    piece(person, 'roll', accent, 0, 1.018, -0.304, 0.168, 0.131, 0.074);
    for (const side of [-1, 1]) {
      piece(person, 'panel', navy, side * 0.176, 1.217, 0.113, 0.047, 0.429, 0.044);
    }
  } else if (role === 'visitor') {
    if (style === 3) piece(person, 'band', accent, 0, 0.738, 0, 0.235, 0.185, 0.147);
    if (style === 0 || style === 4) piece(person, 'panel', cream, 0, 1.128, 0.148, 0.018, 0.53, 0.027);
    if (style === 1) piece(person, 'band', accent, 0, 1.394, 0, 0.165, 0.064, 0.126);
  }
}

// The shoulder opens out first, then the forearm folds toward the cap visor.
export function salute(arm, amount) {
  arm.userData.saluteAmount = amount;
  arm.rotation.z = -0.32 * amount;
  arm.userData.elbow.rotation.set(-1.45 * amount, 0, 0.9 * amount);
}

export function serveAtCounter(person, time, phase) {
  const reach = THREE.MathUtils.smoothstep(Math.sin(time * 1.38 + phase), -0.45, 0.72);
  person.userData.leftArm.rotation.x = -0.36 - 0.38 * reach;
  person.userData.rightArm.rotation.set(-0.6 - 0.93 * reach, 0, -0.32 * reach);
  person.rotation.y = Math.sin(time * 0.84 + phase) * 0.29;
}

export function cheerFromStand(sp, time) {
  const beat = Math.sin(time * sp.speed + sp.phase);
  const wave = Math.max(0, Math.sin(time * 2.48 - sp.waveIdx * 0.43));
  const { sg, lArmPivot, rArmPivot } = sp;
  const clap = sp.hasFlag ? 0 : THREE.MathUtils.smoothstep(Math.sin(time * 0.92 + sp.phase), -0.2, 0.2);
  const angle = 0.42 + beat * 0.14;
  const { lerp } = THREE.MathUtils;
  sg.position.y = sp.baseY + (1 - clap) * wave * Math.max(0, beat) * 0.19;
  lArmPivot.rotation.set(lerp(-1.94 - wave * 0.68 + beat * 0.29, -1.35, clap), 0,
    lerp(-0.25 - wave * 0.16, angle, clap));
  rArmPivot.rotation.set(lerp(-2.42 - beat * 0.37, -1.35, clap), 0,
    lerp(0.29 + wave * 0.23, -angle, clap));
  sg.userData.headGroup.rotation.set(-0.04 + beat * 0.07, wave * 0.18, 0);
}
