import * as THREE from 'three';

// ============================================================================
// DUNIA HIDUP ALA GTA VI:
// - 30 NPC santri berjalan, 6 mobil lalu lintas, 16 burung, 260 debu atmosfer
// - 3 kendaraan yang bisa dikendarai (Mobil Tonti Sport, Skuter Listrik, Buggy Panitia)
// - Turbo Nitro + api knalpot, drift smoke, lampu sorot SpotLight (L), & panggil mobil
// - Pilar cahaya GPS / Checkpoint Misi 3D berdenyut
// - Sistem cuaca Hujan Tropis (partikel hujan mengikuti pemain)
// ============================================================================

const TWO_PI = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const angleLerp = (a, b, t) => {
  const d = ((((b - a + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI) - Math.PI;
  return a + d * t;
};

const SKIN = [0xe8b882, 0xc99a68, 0xa9764a, 0x8d5a36];
const TOPS = [0xf8fafc, 0xe2e8f0, 0x1d4ed8, 0x15803d, 0xfef3c7, 0x475569, 0x7c2d12];
const BOTTOMS = [0x1e293b, 0x0f172a, 0x166534, 0x334155, 0x7c2d12, 0x1e3a8a];

const WALK_ROUTES = [
  [[-32, -8.6], [32, -8.6], [32, -6.4], [-32, -6.4]],
  [[-40, 32], [-6, 32], [-6, 64], [-40, 64]],
  [[-19, 53.5], [31, 53.5], [31, 72.5], [-19, 72.5]],
  [[1, 2], [31, 2], [31, 48], [1, 48]],
  [[38, 3.8], [98, 3.8], [98, 5], [38, 5]],
  [[-70, -30], [-70, 8], [-66, 8], [-66, -30]],
  [[-62, -9.4], [-26, -9.4], [-26, -7.6], [-62, -7.6]],
];

const TRAFFIC_LOOP = [[35, -3], [35, 80], [110, 80], [110, -3]];

function createSharedMaterials(lampMaterials) {
  const cache = new Map();
  const mat = (color, rough = 0.85) => {
    const key = `${color}-${rough}`;
    if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough }));
    return cache.get(key);
  };
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff4cf, emissive: 0xffe9a8, emissiveIntensity: 0 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xff3b30, emissiveIntensity: 0 });
  lampMaterials.push(headMat, tailMat);
  return { mat, headMat, tailMat };
}

function buildPedestrian(G, mat) {
  const g = new THREE.Group();
  const skin = mat(pick(SKIN), 0.7);
  const top = mat(pick(TOPS), 0.8);
  const bottom = mat(pick(BOTTOMS), 0.85);

  const legL = new THREE.Mesh(G.leg, bottom);
  legL.position.set(-0.12, 0.74, 0);
  const legR = new THREE.Mesh(G.leg, bottom);
  legR.position.set(0.12, 0.74, 0);
  const torso = new THREE.Mesh(G.torso, top);
  torso.position.y = 1.09;
  torso.castShadow = true;
  const armL = new THREE.Mesh(G.arm, top);
  armL.position.set(-0.34, 1.42, 0);
  const armR = new THREE.Mesh(G.arm, top);
  armR.position.set(0.34, 1.42, 0);
  const head = new THREE.Mesh(G.head, skin);
  head.position.y = 1.64;
  g.add(legL, legR, torso, armL, armR, head);

  if (Math.random() > 0.4) {
    const peci = new THREE.Mesh(G.peci, mat(0x0b0f14, 0.9));
    peci.position.y = 1.86;
    g.add(peci);
  }

  g.scale.setScalar(1.12);
  g.userData = { legL, legR, armL, armR };
  return g;
}

function buildVehicle(color, shared, G, { sporty = false } = {}) {
  const { mat, headMat, tailMat } = shared;
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.58 });
  const glassMat = mat(0x16222f, 0.1);
  glassMat.metalness = 0.65;

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.78, 4.35), bodyMat);
  body.position.y = 0.78;
  body.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.62, 2.2), glassMat);
  cabin.position.set(0, 1.4, -0.2);
  cabin.castShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 2.0), bodyMat);
  roof.position.set(0, 1.74, -0.2);
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 0.18), mat(0x1f2937, 0.55));
  bumperF.position.set(0, 0.52, 2.18);
  const bumperB = bumperF.clone();
  bumperB.position.z = -2.18;
  g.add(body, cabin, roof, bumperF, bumperB);

  let flames = [];
  if (sporty) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.03, 4.25),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5, roughness: 0.3 })
    );
    stripe.position.set(0, 1.79, -0.05);
    g.add(stripe);

    // Rear spoiler
    const spWing = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.34), mat(0x111827, 0.4));
    spWing.position.set(0, 1.44, -1.96);
    g.add(spWing);
    [-0.7, 0.7].forEach((sx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.14), mat(0x111827, 0.4));
      leg.position.set(sx, 1.26, -1.96);
      g.add(leg);
    });

    // Nitro exhaust flames
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
    [-0.5, 0.5].forEach((fx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.15, 8), flameMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(fx, 0.52, -2.75);
      cone.visible = false;
      g.add(cone);
      flames.push(cone);
    });
  }

  const wheels = [];
  [[-0.98, 1.35], [0.98, 1.35], [-0.98, -1.35], [0.98, -1.35]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(G.wheel, mat(0x111827, 0.9));
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.38, wz);
    w.castShadow = true;
    g.add(w);
    wheels.push(w);
  });

  [-0.62, 0.62].forEach((lx) => {
    const hl = new THREE.Mesh(G.light, headMat);
    hl.position.set(lx, 0.84, 2.2);
    const tl = new THREE.Mesh(G.light, tailMat);
    tl.position.set(lx, 0.86, -2.2);
    g.add(hl, tl);
  });

  g.userData.wheels = wheels;
  g.userData.flames = flames;
  return g;
}

function buildScooter(shared, G) {
  const { mat, headMat, tailMat } = shared;
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.4 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.35, metalness: 0.45 });
  const darkMat = mat(0x1e293b, 0.7);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 1.95), bodyMat);
  deck.position.set(0, 0.48, 0);
  deck.castShadow = true;
  const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.96, 0.24), tealMat);
  frontShield.position.set(0, 0.98, 0.82);
  frontShield.rotation.x = -0.18;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.95), darkMat);
  seat.position.set(0, 0.92, -0.35);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.08), darkMat);
  handle.position.set(0, 1.42, 0.74);
  const hl = new THREE.Mesh(G.light, headMat);
  hl.position.set(0, 1.24, 0.94);
  const tl = new THREE.Mesh(G.light, tailMat);
  tl.position.set(0, 0.88, -0.98);

  const wF = new THREE.Mesh(G.wheel, darkMat);
  wF.scale.set(0.75, 0.75, 0.75);
  wF.rotation.z = Math.PI / 2;
  wF.position.set(0, 0.3, 0.86);
  const wB = wF.clone();
  wB.position.z = -0.82;

  const flameMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.85 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.85, 8), flameMat);
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 0.48, -1.42);
  flame.visible = false;

  g.add(deck, frontShield, seat, handle, hl, tl, wF, wB, flame);
  g.userData.wheels = [wF, wB];
  g.userData.flames = [flame];
  return g;
}

function buildBuggy(shared, G) {
  const { mat, headMat, tailMat } = shared;
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.42 });
  const darkMat = mat(0x18181b, 0.65);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.58, 3.45), yellowMat);
  chassis.position.y = 0.68;
  chassis.castShadow = true;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.46, 0.7), darkMat);
  seat.position.set(0, 1.05, -0.35);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.95), darkMat);
  roof.position.set(0, 1.92, -0.2);
  g.add(chassis, seat, roof);

  [[-0.72, 0.65], [0.72, 0.65], [-0.72, -1.05], [0.72, -1.05]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.02, 8), darkMat);
    post.position.set(px, 1.42, pz);
    g.add(post);
  });

  const wheels = [];
  [[-0.95, 1.15], [0.95, 1.15], [-0.95, -1.15], [0.95, -1.15]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(G.wheel, darkMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.4, wz);
    w.castShadow = true;
    g.add(w);
    wheels.push(w);
  });

  [-0.55, 0.55].forEach((lx) => {
    const hl = new THREE.Mesh(G.light, headMat);
    hl.position.set(lx, 0.82, 1.75);
    const tl = new THREE.Mesh(G.light, tailMat);
    tl.position.set(lx, 0.82, -1.75);
    g.add(hl, tl);
  });

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.0, 8), flameMat);
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 0.52, -2.18);
  flame.visible = false;
  g.add(flame);

  g.userData.wheels = wheels;
  g.userData.flames = [flame];
  return g;
}

export function populateGtaLife(scene, { lampMaterials = [] } = {}) {
  const shared = createSharedMaterials(lampMaterials);
  const G = {
    leg: new THREE.BoxGeometry(0.2, 0.72, 0.2).translate(0, -0.36, 0),
    arm: new THREE.BoxGeometry(0.15, 0.62, 0.15).translate(0, -0.31, 0),
    torso: new THREE.BoxGeometry(0.52, 0.7, 0.3),
    head: new THREE.BoxGeometry(0.34, 0.34, 0.34),
    peci: new THREE.BoxGeometry(0.36, 0.14, 0.36),
    wheel: new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14),
    light: new THREE.BoxGeometry(0.4, 0.16, 0.08),
  };

  // ---------------- NPC pejalan kaki ----------------
  const npcs = [];
  const NPC_COUNT = 30;
  for (let i = 0; i < NPC_COUNT; i++) {
    const routeIdx = i % WALK_ROUTES.length;
    const route = WALK_ROUTES[routeIdx];
    const idx = Math.floor(Math.random() * route.length);
    const g = buildPedestrian(G, shared.mat);
    const ox = rand(-0.7, 0.7);
    const oz = rand(-0.5, 0.5);
    g.position.set(route[idx][0] + ox, 0.14, route[idx][1] + oz);
    scene.add(g);
    npcs.push({
      g, routeIdx, idx, ox, oz,
      speed: rand(2.2, 3.8),
      phase: rand(0, TWO_PI),
      yaw: Math.random() * TWO_PI,
    });
  }

  // ---------------- Lalu lintas ----------------
  const traffic = [];
  const loops = [TRAFFIC_LOOP, TRAFFIC_LOOP.slice().reverse()];
  const colors = [0xf8fafc, 0x2563eb, 0xf59e0b, 0x16a34a, 0x64748b, 0xdc2626];
  for (let i = 0; i < 6; i++) {
    const loop = loops[i % 2];
    const startIdx = (i * 2 + 1) % loop.length;
    const car = buildVehicle(colors[i], shared, G);
    const from = loop[startIdx];
    car.position.set(from[0], 0.12, from[1]);
    scene.add(car);
    traffic.push({
      car, loop, i: startIdx,
      speed: rand(7.5, 11),
      yaw: 0,
      initialised: false,
    });
  }

  // ---------------- 3 Kendaraan yang bisa dikendarai ----------------
  const vehicles = [
    {
      id: 'tonti_sport',
      name: 'Mobil Tonti Sport',
      group: buildVehicle(0x8b1224, shared, G, { sporty: true }),
      x: 40,
      z: 0.8,
      yaw: Math.PI / 2,
      speed: 0,
      accel: 18,
      maxSpeed: 34,
      turboSpeed: 46,
      turnRate: 1.75,
    },
    {
      id: 'skuter_kampus',
      name: 'Skuter Listrik Kampus',
      group: buildScooter(shared, G),
      x: -8,
      z: -10.5,
      yaw: 0,
      speed: 0,
      accel: 15,
      maxSpeed: 24,
      turboSpeed: 33,
      turnRate: 2.35,
    },
    {
      id: 'buggy_panitia',
      name: 'Buggy Panitia LBB',
      group: buildBuggy(shared, G),
      x: 30,
      z: 24,
      yaw: Math.PI,
      speed: 0,
      accel: 16,
      maxSpeed: 28,
      turboSpeed: 38,
      turnRate: 2.0,
    },
  ];
  vehicles.forEach((v) => {
    v.group.position.set(v.x, 0.12, v.z);
    v.group.rotation.y = v.yaw;
    scene.add(v.group);
  });
  let activeVehicleIdx = 0;

  // Lampu sorot depan (SpotLight) yang menempel pada kendaraan aktif
  const headlight = new THREE.SpotLight(0xfff1cc, 0, 55, Math.PI / 4.2, 0.55, 1.3);
  const headlightTarget = new THREE.Object3D();
  scene.add(headlight, headlightTarget);
  headlight.target = headlightTarget;
  let headlightsOn = true;

  // ---------------- Drift tire smoke pool ----------------
  const smokeGeo = new THREE.SphereGeometry(0.45, 7, 7);
  const smokePool = [];
  for (let i = 0; i < 28; i++) {
    const m = new THREE.Mesh(
      smokeGeo,
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0, depthWrite: false })
    );
    m.visible = false;
    scene.add(m);
    smokePool.push({ mesh: m, life: 0, vx: 0, vy: 0, vz: 0 });
  }
  let smokeCursor = 0;
  let smokeCooldown = 0;

  function spawnSmoke(x, z) {
    const p = smokePool[smokeCursor];
    smokeCursor = (smokeCursor + 1) % smokePool.length;
    p.mesh.position.set(x + rand(-0.4, 0.4), 0.35, z + rand(-0.4, 0.4));
    p.mesh.scale.setScalar(0.5);
    p.mesh.visible = true;
    p.life = 0.65;
    p.vx = rand(-0.8, 0.8);
    p.vy = rand(0.9, 1.8);
    p.vz = rand(-0.8, 0.8);
  }

  // ---------------- 3D Glowing GPS / Mission Beacon Pillar ----------------
  const beaconGroup = new THREE.Group();
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.45, 42, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xff5fb2,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beaconBeam.position.y = 21;
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(2.1, 3.0, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffd24a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.y = 0.28;
  beaconGroup.add(beaconBeam, beaconRing);
  beaconGroup.visible = false;
  scene.add(beaconGroup);

  // ---------------- Burung ----------------
  const birds = [];
  const birdBodyGeo = new THREE.BoxGeometry(0.18, 0.12, 0.5);
  const birdWingGeo = new THREE.BoxGeometry(0.9, 0.02, 0.3).translate(0.45, 0, 0);
  const birdMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.9 });
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(birdBodyGeo, birdMat));
    const wL = new THREE.Mesh(birdWingGeo, birdMat);
    wL.scale.x = -1;
    const wR = new THREE.Mesh(birdWingGeo, birdMat);
    b.add(wL, wR);
    b.userData = { wL, wR };
    scene.add(b);
    birds.push({
      b,
      r: rand(30, 95),
      h: rand(26, 62),
      ang: rand(0, TWO_PI),
      w: rand(0.12, 0.26) * (Math.random() > 0.5 ? 1 : -1),
      cx: rand(-20, 20),
      cz: rand(-15, 25),
      flap: rand(8, 12),
      phase: rand(0, TWO_PI),
    });
  }

  // ---------------- Debu / partikel udara ----------------
  const DUST = 260;
  const dustPos = new Float32Array(DUST * 3);
  const dustSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = rand(-130, 130);
    dustPos[i * 3 + 1] = rand(1, 28);
    dustPos[i * 3 + 2] = rand(-90, 100);
    dustSeed[i] = rand(0, TWO_PI);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xfff1c9,
      size: 0.2,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  dust.frustumCulled = false;
  scene.add(dust);

  // ---------------- Hujan Tropis (Cuaca Hujan) ----------------
  const RAIN_COUNT = 700;
  const rainPos = new Float32Array(RAIN_COUNT * 6);
  const rainDrops = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainDrops.push({
      ox: rand(-55, 55),
      y: rand(0, 42),
      oz: rand(-55, 55),
      spd: rand(36, 52),
    });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainLines = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: 0xcbe4ff, transparent: true, opacity: 0.45, depthWrite: false })
  );
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);

  // ================= UPDATE =================
  function update(time, dt, { playerX = 0, playerZ = 0, weather = 'cerah', isDark = false, driving = false } = {}) {
    // NPC
    npcs.forEach((n) => {
      const route = WALK_ROUTES[n.routeIdx];
      const tgt = route[n.idx];
      const dx = tgt[0] + n.ox - n.g.position.x;
      const dz = tgt[1] + n.oz - n.g.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.7) {
        n.idx = (n.idx + 1) % route.length;
      } else {
        n.g.position.x += (dx / d) * n.speed * dt;
        n.g.position.z += (dz / d) * n.speed * dt;
        n.yaw = angleLerp(n.yaw, Math.atan2(dx, dz), Math.min(1, dt * 6));
        n.g.rotation.y = n.yaw;
      }
      const sw = Math.sin(time * n.speed * 2.6 + n.phase);
      const u = n.g.userData;
      u.legL.rotation.x = sw * 0.7;
      u.legR.rotation.x = -sw * 0.7;
      u.armL.rotation.x = -sw * 0.6;
      u.armR.rotation.x = sw * 0.6;
      n.g.position.y = 0.14 + Math.abs(Math.cos(time * n.speed * 2.6 + n.phase)) * 0.05;
    });

    // Lalu lintas
    traffic.forEach((t) => {
      const n = t.loop.length;
      const cur = t.loop[t.i];
      const nxt = t.loop[(t.i + 1) % n];
      const sx = nxt[0] - cur[0];
      const sz = nxt[1] - cur[1];
      const sl = Math.hypot(sx, sz) || 1;
      const fx = sx / sl;
      const fz = sz / sl;
      const tx = nxt[0] + fz * 1.7;
      const tz = nxt[1] - fx * 1.7;
      const px = t.car.position.x;
      const pz = t.car.position.z;
      if (!t.initialised) {
        t.car.position.x = cur[0] + fz * 1.7;
        t.car.position.z = cur[1] - fx * 1.7;
        t.yaw = Math.atan2(fx, fz);
        t.initialised = true;
      }
      const dx = tx - px;
      const dz = tz - pz;
      const d = Math.hypot(dx, dz);
      if (d < 3.2) {
        t.i = (t.i + 1) % n;
      } else {
        t.yaw = angleLerp(t.yaw, Math.atan2(dx, dz), Math.min(1, dt * 3));
        t.car.position.x += Math.sin(t.yaw) * t.speed * dt;
        t.car.position.z += Math.cos(t.yaw) * t.speed * dt;
        t.car.rotation.y = t.yaw;
        t.car.userData.wheels.forEach((w) => { w.rotation.x += t.speed * dt * 2.4; });
      }
    });

    // Burung
    birds.forEach((o) => {
      o.ang += o.w * dt;
      const x = o.cx + Math.cos(o.ang) * o.r;
      const z = o.cz + Math.sin(o.ang) * o.r;
      o.b.position.set(x, o.h + Math.sin(time * 0.6 + o.phase) * 1.2, z);
      const vx = -Math.sin(o.ang) * o.w;
      const vz = Math.cos(o.ang) * o.w;
      o.b.rotation.y = Math.atan2(vx, vz);
      const flap = Math.sin(time * o.flap + o.phase) * 0.7;
      o.b.userData.wR.rotation.z = flap;
      o.b.userData.wL.rotation.z = -flap;
    });

    // Debu melayang
    const arr = dustGeo.attributes.position.array;
    for (let i = 0; i < DUST; i++) {
      arr[i * 3] += dt * 0.45;
      arr[i * 3 + 1] += Math.sin(time * 0.5 + dustSeed[i]) * dt * 0.25;
      if (arr[i * 3] > 130) arr[i * 3] = -130;
    }
    dustGeo.attributes.position.needsUpdate = true;

    // Drift smoke particles
    smokePool.forEach((p) => {
      if (p.life <= 0) return;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        return;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const s = 0.55 + (0.65 - p.life) * 2.4;
      p.mesh.scale.setScalar(s);
      p.mesh.material.opacity = Math.max(0, (p.life / 0.65) * 0.48);
    });

    // Beacon pulse
    if (beaconGroup.visible) {
      const pulse = 1 + Math.sin(time * 4.5) * 0.14;
      beaconRing.scale.setScalar(pulse);
      beaconBeam.material.opacity = 0.18 + Math.sin(time * 3.2) * 0.08;
    }

    // Headlight SpotLight untuk kendaraan aktif saat gelap/dinyalakan
    const av = vehicles[activeVehicleIdx];
    const showBeam = driving && headlightsOn && isDark;
    headlight.intensity += ((showBeam ? 48 : 0) - headlight.intensity) * Math.min(1, dt * 8);
    if (headlight.intensity > 0.2) {
      const fx = Math.sin(av.yaw);
      const fz = Math.cos(av.yaw);
      headlight.position.set(av.x + fx * 2.1, 1.25, av.z + fz * 2.1);
      headlightTarget.position.set(av.x + fx * 24, 0.2, av.z + fz * 24);
    }

    // Hujan Tropis
    const isRain = weather === 'hujan';
    rainLines.visible = isRain;
    if (isRain) {
      const rArr = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const drop = rainDrops[i];
        drop.y -= drop.spd * dt;
        if (drop.y < 0) {
          drop.y = 42;
          drop.ox = rand(-55, 55);
          drop.oz = rand(-55, 55);
        }
        const rx = playerX + drop.ox;
        const rz = playerZ + drop.oz;
        const idx = i * 6;
        rArr[idx] = rx;
        rArr[idx + 1] = drop.y;
        rArr[idx + 2] = rz;
        rArr[idx + 3] = rx - 0.18;
        rArr[idx + 4] = drop.y - 1.35;
        rArr[idx + 5] = rz - 0.12;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
  }

  // ================= KENDARAAN AKTIF =================
  function updateDriving(dt, input, bounds) {
    const v = vehicles[activeVehicleIdx];
    const { throttle = 0, steer = 0, brake = false, turbo = false } = input || {};
    const useTurbo = turbo && throttle > 0.1;
    const topSpeed = useTurbo ? v.turboSpeed : v.maxSpeed;
    const accel = useTurbo ? v.accel * 1.9 : v.accel;

    if (throttle > 0.05) {
      v.speed += accel * dt * throttle;
    } else if (throttle < -0.05) {
      if (v.speed > 0.6) v.speed -= 34 * dt;
      else v.speed -= 9 * dt * -throttle;
    } else {
      v.speed *= Math.max(0, 1 - 1.15 * dt);
      if (Math.abs(v.speed) < 0.08) v.speed = 0;
    }
    if (brake) v.speed *= Math.max(0, 1 - 4.2 * dt);
    v.speed = Math.max(-10, Math.min(topSpeed, v.speed));

    const driftBoost = brake && Math.abs(v.speed) > 8 ? 1.45 : 1;
    const steerAuth = Math.max(-1.2, Math.min(1.2, v.speed / 7));
    v.yaw -= steer * dt * steerAuth * v.turnRate * driftBoost;

    v.x += Math.sin(v.yaw) * v.speed * dt;
    v.z += Math.cos(v.yaw) * v.speed * dt;

    if (bounds) {
      const cx = Math.max(bounds.minX, Math.min(bounds.maxX, v.x));
      const cz = Math.max(bounds.minZ, Math.min(bounds.maxZ, v.z));
      if (cx !== v.x || cz !== v.z) v.speed *= 0.4;
      v.x = cx;
      v.z = cz;
    }

    v.group.position.set(v.x, 0.12, v.z);
    v.group.rotation.y = v.yaw;
    // Slight body roll when turning fast
    v.group.rotation.z = -steer * Math.min(1, Math.abs(v.speed) / 24) * 0.055;
    v.group.userData.wheels.forEach((w) => { w.rotation.x += v.speed * dt * 2.4; });

    // Exhaust flames saat turbo
    v.group.userData.flames?.forEach((f) => {
      f.visible = useTurbo;
      if (useTurbo) f.scale.set(1, 0.8 + Math.random() * 0.6, 1);
    });

    // Drift tire smoke saat handbrake / belok tajam ngebut
    smokeCooldown -= dt;
    if ((brake || Math.abs(steer) > 0.7) && Math.abs(v.speed) > 12 && smokeCooldown <= 0) {
      smokeCooldown = 0.05;
      const bx = v.x - Math.sin(v.yaw) * 1.6;
      const bz = v.z - Math.cos(v.yaw) * 1.6;
      spawnSmoke(bx, bz);
    }

    return v;
  }

  function findNearestVehicle(x, z) {
    let bestIdx = 0;
    let bestDist = Infinity;
    vehicles.forEach((v, idx) => {
      const d = Math.hypot(x - v.x, z - v.z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    return { idx: bestIdx, vehicle: vehicles[bestIdx], dist: bestDist };
  }

  return {
    update,
    vehicles,
    getActiveVehicle: () => vehicles[activeVehicleIdx],
    selectNearestVehicle(x, z) {
      const { idx, vehicle, dist } = findNearestVehicle(x, z);
      if (dist < 7.8) {
        activeVehicleIdx = idx;
        return vehicle;
      }
      return null;
    },
    nearestVehicleInfo: findNearestVehicle,
    updateDriving,
    stopActiveFlames() {
      vehicles[activeVehicleIdx].group.userData.flames?.forEach((f) => { f.visible = false; });
      vehicles[activeVehicleIdx].group.rotation.z = 0;
    },
    toggleHeadlights() {
      headlightsOn = !headlightsOn;
      return headlightsOn;
    },
    summonSportCar(px, pz, pyaw) {
      const car = vehicles[0];
      const rx = Math.sin(pyaw + Math.PI / 2);
      const rz = Math.cos(pyaw + Math.PI / 2);
      car.x = px + rx * 4.5;
      car.z = pz + rz * 4.5;
      car.yaw = pyaw;
      car.speed = 0;
      car.group.position.set(car.x, 0.12, car.z);
      car.group.rotation.y = car.yaw;
      activeVehicleIdx = 0;
      return car;
    },
    setBeacon(pos, colorHex = 0xff5fb2) {
      if (!pos) {
        beaconGroup.visible = false;
        return;
      }
      beaconGroup.position.set(pos.x, 0, pos.z);
      beaconBeam.material.color.setHex(colorHex);
      beaconGroup.visible = true;
    },
    exitPosition() {
      const v = vehicles[activeVehicleIdx];
      const rx = -Math.cos(v.yaw);
      const rz = Math.sin(v.yaw);
      return { x: v.x + rx * 3.4, z: v.z + rz * 3.4, yaw: v.yaw };
    },
  };
}
