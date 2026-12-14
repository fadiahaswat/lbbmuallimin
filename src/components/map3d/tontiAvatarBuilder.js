import * as THREE from 'three';

// ============================================================================
// STYLIZED HIGH-CRAFT 3D TONTI MU'ALLIMIN PDU OFFICER AVATAR
// Proporsi bersih & menyatu sempurna dengan gaya 3D dunia kampus (tanpa wajah
// uncanny/tempelan 2D), memakai detail resmi Seragam PDU Hitam-Emas-Merah
// dari fotoslide 1.PNG - 5.PNG!
// ============================================================================

function createCapCrestTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Perisai Segilima Hitam Berbingkai Emas (Emblem Topi Pet Tonti Mu'allimin)
  const drawPentagon = (r, fill, stroke, lw) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const px = 128 + Math.cos(a) * r;
      const py = 132 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  };

  drawPentagon(114, '#0d0f14', '#facc15', 13);
  drawPentagon(92, null, '#eab308', 4);

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 134, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.font = '900 38px serif';
  ctx.textAlign = 'center';
  ctx.fillText('MU', 128, 147);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWingBrevetTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  const grad = ctx.createLinearGradient(0, 24, 0, 104);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.5, '#eab308');
  grad.addColorStop(1, '#a16207');
  ctx.fillStyle = grad;

  [-1, 1].forEach((side) => {
    for (let f = 0; f < 4; f++) {
      ctx.beginPath();
      ctx.moveTo(128 + side * 16, 48 + f * 10);
      ctx.lineTo(128 + side * (116 - f * 16), 30 + f * 13);
      ctx.lineTo(128 + side * (102 - f * 16), 44 + f * 13);
      ctx.lineTo(128 + side * 16, 60 + f * 10);
      ctx.closePath();
      ctx.fill();
    }
  });
  ctx.beginPath();
  ctx.arc(128, 64, 24, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildRealisticTontiAvatar() {
  const group = new THREE.Group();
  const character = new THREE.Group();
  character.scale.setScalar(1.24);
  group.add(character);

  // Clean PBR Materials (menyamai estetika 3D kampus yang rapi & tegas!)
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x151821, roughness: 0.65, metalness: 0.1 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.72, metalness: 0.06 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.55 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x090a0d, roughness: 0.16, metalness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.85 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48, metalness: 0.12 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd49a6a, roughness: 0.68 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.85 });
  const crestMat = new THREE.MeshStandardMaterial({
    map: createCapCrestTexture(),
    transparent: true,
    roughness: 0.3,
    metalness: 0.55,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    map: createWingBrevetTexture(),
    transparent: true,
    roughness: 0.25,
    metalness: 0.8,
  });

  // ============================================================================
  // 1. KAKI (CELANA PDU HITAM + STRIP MERAH SAMPING + SEPATU PDH MENGKILAP)
  // ============================================================================
  const createLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.135, 0.76, 0);

    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.102, 0.48, 5, 10), trouserMat);
    legMesh.position.y = -0.34;
    legMesh.castShadow = true;
    legPivot.add(legMesh);

    // Strip merah tegas di sisi luar celana (persis foto 1, 4, 5!)
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.56, 0.042), crimsonMat);
    stripe.position.set(side * 0.1, -0.34, 0);
    legPivot.add(stripe);

    // Sepatu PDH Hitam Mengkilap membulat anatomis
    const shoeGeo = new THREE.CapsuleGeometry(0.082, 0.16, 4, 8);
    shoeGeo.rotateX(Math.PI / 2);
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.69, 0.055);
    shoe.castShadow = true;
    legPivot.add(shoe);

    return legPivot;
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  character.add(leftLeg, rightLeg);

  // ============================================================================
  // 2. BADAN ATAS — JAS PDU DOUBLE-BREASTED HITAM, TALI KOMANDO, BREVET & EPAULET
  // ============================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.76, 0);
  character.add(torsoGroup);

  // Torso anatomis halus (LatheGeometry bahu bidang -> pinggang ramping)
  const torsoPts = [
    new THREE.Vector2(0.19, 0.0),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.22, 0.26),
    new THREE.Vector2(0.265, 0.48),
    new THREE.Vector2(0.285, 0.64),
    new THREE.Vector2(0.25, 0.72),
    new THREE.Vector2(0.115, 0.75),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 14);
  torsoGeo.scale(1.0, 1.0, 0.62);
  torsoGeo.computeVertexNormals();
  const torso = new THREE.Mesh(torsoGeo, jacketMat);
  torso.castShadow = true;
  torsoGroup.add(torso);

  // Kerah Tegak Hitam (Mandarin Collar) + 2 Pin Emas "MU" & "IN"
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.09, 14), jacketMat);
  collar.position.set(0, 0.77, 0);
  torsoGroup.add(collar);

  [-0.042, 0.042].forEach((px) => {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.015, 10), goldMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(px, 0.77, 0.122);
    torsoGroup.add(pin);
  });

  // 8 Kancing Emas Double-Breasted (2 kolom x 4 baris)
  [0.58, 0.44, 0.3, 0.16].forEach((by) => {
    [-0.105, 0.105].forEach((bx) => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), goldMat);
      btn.position.set(bx, by, 0.155);
      torsoGroup.add(btn);
    });
  });

  // Epaulet Bahu Merah Berbingkai Emas (Kiri & Kanan)
  [-1, 1].forEach((side) => {
    const epBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.11), crimsonMat);
    epBase.position.set(side * 0.21, 0.755, 0);
    torsoGroup.add(epBase);
    const epTrim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.022, 0.12), goldMat);
    epTrim.position.set(side * 0.21, 0.745, 0);
    torsoGroup.add(epTrim);
  });

  // 2 Wing Brevet Emas di Dada Kiri (+X)
  [0.58, 0.50].forEach((wy) => {
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.072), wingMat);
    wing.position.set(0.15, wy, 0.156);
    torsoGroup.add(wing);
  });

  // Tali Komando / Aiguillette 3D Merah-Emas Berkelok di Dada Kanan (-X)
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, 0.73, 0.04),
    new THREE.Vector3(-0.24, 0.56, 0.165),
    new THREE.Vector3(-0.16, 0.52, 0.172),
    new THREE.Vector3(-0.19, 0.63, 0.172),
    new THREE.Vector3(-0.09, 0.66, 0.172),
    new THREE.Vector3(-0.04, 0.56, 0.172),
    new THREE.Vector3(-0.08, 0.45, 0.17),
    new THREE.Vector3(-0.06, 0.30, 0.168),
  ]);
  const cordRed = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 32, 0.019, 7, false), crimsonMat);
  cordRed.castShadow = true;
  torsoGroup.add(cordRed);

  // Aksen garis emas halus di tengah tali komando + bandul logam emas
  const cordGold = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 28, 0.01, 6, false), goldMat);
  cordGold.position.z = 0.012;
  torsoGroup.add(cordGold);

  const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.007, 0.1, 8), goldMat);
  aglet.position.set(-0.06, 0.23, 0.168);
  torsoGroup.add(aglet);

  // ============================================================================
  // 3. LENGAN HITAM + SARUNG TANGAN PARADE HITAM
  // ============================================================================
  const createArm = (side) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.33, 0.66, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), jacketMat);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.38, 5, 10), jacketMat);
    sleeve.position.y = -0.24;
    sleeve.castShadow = true;
    armPivot.add(shoulder, sleeve);

    // Sarung tangan hitam membulat di ujung lengan
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.074, 8, 8), gloveMat);
    glove.scale.set(0.95, 1.15, 0.95);
    glove.position.y = -0.51;
    armPivot.add(glove);

    return armPivot;
  };

  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  torsoGroup.add(leftArm, rightArm);

  // ============================================================================
  // 4. KEPALA MINIMALIS BERSIH + RAMBUT PENDEK + TOPI PET PDU TONTI MU'ALLIMIN
  // ============================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.82, 0);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.12, 10), skinMat);
  neck.position.y = 0.02;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), skinMat);
  head.scale.set(0.94, 1.08, 0.96);
  head.position.y = 0.18;
  head.castShadow = true;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), skinMat);
  nose.position.set(0, 0.165, 0.172);
  headGroup.add(neck, head, nose);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.15 });
  [-0.06, 0.06].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), eyeMat);
    eye.position.set(ex, 0.205, 0.158);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), skinMat);
    ear.position.set(ex * 2.75, 0.17, 0);
    headGroup.add(eye, ear);
  });

  // Rambut pendek hitam rapi di belakang & samping atas (tanpa wajah uncanny!)
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.375, 0.24, 0.18), hairMat);
  hairBack.position.set(0, 0.25, -0.1);
  headGroup.add(hairBack);

  // TOPI PET PDU RESMI (Mahkota Hitam + Pita Emas + Visor Mengkilap + Emblem Segilima Emas!)
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.35, 0.01);
  capGroup.rotation.x = -0.05;
  headGroup.add(capGroup);

  // Pita dasar topi
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.198, 0.085, 18), jacketMat);
  capBand.position.y = 0.035;
  capGroup.add(capBand);

  // Tali Pita Emas di atas visor
  const goldStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.209, 0.209, 0.028, 18, 1, false, -Math.PI * 0.45, Math.PI * 0.9), goldMat);
  goldStrap.position.y = 0.025;
  capGroup.add(goldStrap);

  // Mahkota melebar klasik Topi Pet
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.205, 0.13, 18), jacketMat);
  capCrown.scale.set(1.0, 1.0, 1.08);
  capCrown.position.set(0, 0.135, -0.01);
  capCrown.castShadow = true;
  capGroup.add(capCrown);

  // Visor Pet Kulit Mengkilap + Lis Emas Padi-Kapas
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.255, 0.02, 16, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
    shoeMat
  );
  visor.position.set(0, 0.005, 0.06);
  visor.rotation.x = 0.28;
  capGroup.add(visor);

  const visorGoldTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.245, 0.258, 0.012, 16, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
    goldMat
  );
  visorGoldTrim.position.set(0, 0.01, 0.065);
  visorGoldTrim.rotation.x = 0.28;
  capGroup.add(visorGoldTrim);

  // Emblem Segilima Hitam-Emas Tonti Mu'allimin di dahi topi
  const crest = new THREE.Mesh(new THREE.PlaneGeometry(0.145, 0.145), crestMat);
  crest.position.set(0, 0.135, 0.238);
  crest.rotation.x = -0.18;
  capGroup.add(crest);

  // ============================================================================
  // 5. CINCIN EMAS PENANDA POSISI
  // ============================================================================
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.84, 1.02, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  group.add(ring);

  // ============================================================================
  // 6. ANIMASI HALUS (JALAN, LARI, LOMPAT, IDLE)
  // ============================================================================
  function updateAnim(time, speed, jumpOffset) {
    character.position.y = jumpOffset;
    if (speed > 0.1) {
      const freq = speed > 24 ? 14.5 : 10.5;
      const s = Math.sin(time * freq);
      leftLeg.rotation.x = s * 0.68;
      rightLeg.rotation.x = -s * 0.68;
      leftArm.rotation.x = -s * 0.68;
      rightArm.rotation.x = s * 0.68;
      torsoGroup.rotation.x = speed > 24 ? 0.1 : 0.04;
    } else {
      leftLeg.rotation.x *= 0.82;
      rightLeg.rotation.x *= 0.82;
      leftArm.rotation.x *= 0.82;
      rightArm.rotation.x *= 0.82;
      torsoGroup.rotation.x *= 0.82;
    }
    ring.scale.setScalar(1 + Math.sin(time * 3.5) * 0.04);
  }

  return { group, updateAnim };
}
