import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { batchCampus } from './campusBatches.js';
import { applySurfaceDetail, makeCanopyGeometry, makeLeafMaterial, makePalmFrondGeometry, makeGrassTuftGeometry, createConcreteGrain, seededRandom } from './campusRealism.js';
import { addFaceDetails, cheerFromStand, clothingShapes, dressPerson, salute, serveAtCounter } from './campusPeople.js';
import { FLOORS_CONFIG } from '../../data/basecampFloorplanData.js';
import { buildRealisticTontiAvatar } from './tontiAvatarBuilder.js';

// ============================================================================
// 0. GLOBAL CAMPUS COLLISION BOXES (AABB) — Anti Tembus Gedung, Tenda, & Embung!
// ============================================================================
export const CAMPUS_COLLIDERS = [
  // Gerbang MU'ALLIMIN SPORT CENTER (2 sayap padat; lorong tengah X:-14.8..-11.2 tetap bisa dilewati!)
  { name: 'SportCenterLeft', minX: -22.8, maxX: -14.8, minZ: 2.2, maxZ: 6.8 },
  { name: 'SportCenterRight', minX: -11.2, maxX: -3.2, minZ: 2.2, maxZ: 6.8 },
  // Gedung Madrasah / Basecamp (Gedung M — 3 sayap + punggung utara; taman barat & timur tetap bisa dimasuki!)
  { name: 'BasecampNorth', minX: -24.5, maxX: 24.5, minZ: -57.5, maxZ: -49.5 },
  { name: 'BasecampWest', minX: -24.5, maxX: -16.5, minZ: -51.5, maxZ: -15.5 },
  { name: 'BasecampCenter', minX: -4.2, maxX: 4.2, minZ: -51.5, maxZ: -15.5 },
  { name: 'BasecampEast', minX: 16.5, maxX: 24.5, minZ: -51.5, maxZ: -15.5 },
  // Masjid Hajah Yuliana (ruang shalat & menara; pelataran depan tetap bisa dijelajahi!)
  { name: 'MasjidHall', minX: -68.5, maxX: -46.5, minZ: 40.5, maxZ: 61.5 },
  { name: 'MasjidMinaret', minX: -49.5, maxX: -43.5, minZ: 55.5, maxZ: 62.0 },
  // Math'am & 1918 Mart
  { name: 'Matham', minX: -45.5, maxX: -27.5, minZ: -48.5, maxZ: -31.5 },
  { name: 'Mart1918', minX: -67.5, maxX: -50.5, minZ: -37.5, maxZ: -19.5 },
  // 4 Blok Asrama Santri & Rumah Dinas Pamong
  { name: 'AsramaNorth', minX: -94.5, maxX: -57.5, minZ: -60.5, maxZ: -47.5 },
  { name: 'AsramaWest', minX: -88.0, maxX: -72.0, minZ: -36.5, maxZ: 0.5 },
  { name: 'AsramaC', minX: -114.2, maxX: -101.8, minZ: -61.5, maxZ: -26.5 },
  { name: 'AsramaD', minX: -114.4, maxX: -101.6, minZ: -0.5, maxZ: 36.5 },
  { name: 'RumahPamong', minX: -113.5, maxX: -101.5, minZ: -22.5, maxZ: -6.5 },
  // Deretan Tenda Bazar UMKM & Podium Upacara
  { name: 'BazarTents', minX: -27.5, maxX: 5.5, minZ: -13.8, maxZ: -9.8 },
  { name: 'PodiumUpacara', minX: 3.4, maxX: 7.0, minZ: 21.0, maxZ: 29.0 },
  // Kolam Air Embung Selatan, Rumah Pompa, & Utilitas Tenggara
  { name: 'EmbungWater', minX: -12.2, maxX: 21.5, minZ: 53.2, maxZ: 70.2 },
  { name: 'EmbungPumpHouse', minX: -9.6, maxX: -2.0, minZ: 44.8, maxZ: 50.8 },
  { name: 'EmbungUtilSE', minX: 31.4, maxX: 39.6, minZ: 72.0, maxZ: 77.0 },
  // Tribun & Tenda Juri
  { name: 'TribunSmp', minX: -39.5, maxX: -36.0, minZ: 45.0, maxZ: 67.5 },
];

export function resolveCampusCollision(x, z, radius = 0.65) {
  let rx = x;
  let rz = z;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < CAMPUS_COLLIDERS.length; i++) {
      const b = CAMPUS_COLLIDERS[i];
      const cx = Math.max(b.minX, Math.min(rx, b.maxX));
      const cz = Math.max(b.minZ, Math.min(rz, b.maxZ));
      const dx = rx - cx;
      const dz = rz - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          // Di dalam kotak: dorong keluar lewat sisi terdekat
          const dLeft = Math.abs(rx - b.minX);
          const dRight = Math.abs(b.maxX - rx);
          const dTop = Math.abs(rz - b.minZ);
          const dBot = Math.abs(b.maxZ - rz);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) rx = b.minX - radius;
          else if (m === dRight) rx = b.maxX + radius;
          else if (m === dTop) rz = b.minZ - radius;
          else rz = b.maxZ + radius;
        }
      }
    }
  }
  return { x: rx, z: rz };
}

// ============================================================================
// 1. PROCEDURAL PBR TEXTURES & BUMP MAPS (Tajam, Bertekstur, Sinematik)
// ============================================================================

export function createSedayuTerrainTexture(size = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Lush seamless tropical campus lawn (NO ugly checkerboard grid!)
  ctx.fillStyle = '#4c7c3b';
  ctx.fillRect(0, 0, size, size);

  // Subtle mowed lawn bands
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(116, 168, 78, 0.08)' : 'rgba(34, 62, 26, 0.07)';
    ctx.fillRect(0, i * (size / 16), size, size / 16);
  }

  // Organic sunlit & shaded grass patches (soft radial gradients)
  for (let i = 0; i < 90; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rad = 45 + Math.random() * 115;
    const g = ctx.createRadialGradient(px, py, 4, px, py, rad);
    const isLight = i % 2 === 0;
    g.addColorStop(0, isLight ? 'rgba(134, 188, 88, 0.22)' : 'rgba(34, 68, 28, 0.22)');
    g.addColorStop(1, 'rgba(76, 124, 59, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine organic grass blade micro-grain & clover speckles
  for (let i = 0; i < size * 42; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 1 + Math.random() * 2.2;
    const h = 1.5 + Math.random() * 3.5;
    ctx.fillStyle = Math.random() > 0.48 ? 'rgba(148, 200, 96, 0.2)' : 'rgba(28, 56, 22, 0.22)';
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPavingTexture(size = 256, dark = false) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = dark ? '#5b626c' : '#cbd5e1';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 16) {
    for (let x = 0; x < size; x += 32) {
      const off = (y / 16) % 2 === 0 ? 0 : 16;
      const jitter = (Math.random() - 0.5) * 18;
      const base = dark ? 92 : 196;
      const v = Math.max(40, Math.min(235, Math.round(base + jitter)));
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x + off + 1, y + 1, 30, 14);
    }
  }
  ctx.strokeStyle = dark ? 'rgba(15, 23, 42, 0.45)' : 'rgba(71, 85, 105, 0.32)';
  ctx.lineWidth = 2;
  for (let y = 0; y < size; y += 16) {
    for (let x = 0; x < size; x += 32) {
      const off = (y / 16) % 2 === 0 ? 0 : 16;
      ctx.strokeRect(x + off, y, 32, 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 10);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.campusSurface = 'paving';
  return tex;
}

export function createAsphaltTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#414750';
  ctx.fillRect(0, 0, size, size);

  // Subtle weathered tire tracks
  ctx.fillStyle = 'rgba(20, 24, 30, 0.32)';
  ctx.fillRect(0, size * 0.22, size, size * 0.14);
  ctx.fillRect(0, size * 0.64, size, size * 0.14);

  // Aggregate mineral speckle
  for (let i = 0; i < size * 32; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 32 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${v},${v + 3},${v + 7},0.42)`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Dashed road centerline
  ctx.fillStyle = 'rgba(241, 245, 249, 0.58)';
  ctx.fillRect(36, size / 2 - 4, 140, 8);
  ctx.fillRect(292, size / 2 - 4, 140, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 1);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoofTileTexture(baseHex = '#4b3629', lineHex = '#2e2017') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const rand = seededRandom(927);
  const base = new THREE.Color(baseHex);
  for (let row=0; row<16; row++) {
    const y=row*16, off=row%2*10;
    for(let x=-20+off;x<256;x+=20) {
      const tone=.83+rand()*.22;
      const tile=ctx.createLinearGradient(x,y,x+20,y);
      tile.addColorStop(0,lineHex);
      tile.addColorStop(.16,base.clone().multiplyScalar(tone*.83).getStyle());
      tile.addColorStop(.48,base.clone().multiplyScalar(tone*1.22).getStyle());
      tile.addColorStop(.82,base.clone().multiplyScalar(tone).getStyle());
      tile.addColorStop(1,lineHex);
      ctx.fillStyle=tile;
      ctx.fillRect(x,y,20,16);
      ctx.fillStyle='rgba(0,0,0,.27)';
      ctx.fillRect(x,y,20,2);
      ctx.fillStyle='rgba(255,255,255,.09)';
      ctx.fillRect(x+2,y+3,16,1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.campusSurface = 'roof';
  return tex;
}

// Fasad Gedung M (Basecamp 4 Lantai) PERSIS foto 23.51.36:
export function createGedungMFacadeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 0, 512, 128);

  // Dark recessed corridor ceiling shadow + warm LED downlight dots!
  ctx.fillStyle = '#1b222c';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillStyle = '#fef3c7';
  [64, 192, 320, 448].forEach((lx) => {
    ctx.beginPath();
    ctx.arc(lx, 9, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  for (let i = 0; i < 2; i++) {
    const ox = i * 256;

    // Warm yellow pillar accent (persis foto 23.51.36!)
    ctx.fillStyle = '#e5cf4b';
    ctx.fillRect(ox + 18, 18, 42, 110);

    // Teak wooden classroom door
    ctx.fillStyle = '#7c4824';
    ctx.fillRect(ox + 68, 28, 38, 100);
    ctx.strokeStyle = '#472711';
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + 68, 28, 38, 100);

    // Reflective multi-pane window
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ox + 118, 26, 120, 70);
    const wGrad = ctx.createLinearGradient(ox + 122, 30, ox + 234, 92);
    wGrad.addColorStop(0, '#1e3a52');
    wGrad.addColorStop(0.5, '#3b5972');
    wGrad.addColorStop(1, '#162433');
    ctx.fillStyle = wGrad;
    ctx.fillRect(ox + 122, 30, 112, 62);

    ctx.fillStyle = '#e2e8f0';
    for (let m = 1; m <= 3; m++) {
      ctx.fillRect(ox + 122 + m * 28, 30, 3, 62);
    }
    ctx.fillRect(ox + 122, 48, 112, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.campusSurface = 'facade';
  return tex;
}

export function createBlackRailingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, 4, 256, 6);
  ctx.fillRect(0, 54, 256, 6);
  for (let x = 8; x < 256; x += 14) {
    ctx.fillRect(x, 6, 4, 52);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWhiteRailingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 4, 256, 6);
  ctx.fillRect(0, 54, 256, 6);
  for (let x = 8; x < 256; x += 14) {
    ctx.fillRect(x, 6, 4, 52);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Roster beton putih berlubang kotak khas boks jendela & koridor Asrama Barat (persis foto asli!)
function createYellowLatticeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f3f1ea';
  ctx.fillRect(0, 0, 128, 128);

  const cols = 8;
  const rows = 8;
  const cellW = 128 / cols;
  const cellH = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Lubang kotak gelap dengan sedikit kedalaman bayangan
      ctx.fillStyle = '#2b3036';
      ctx.fillRect(c * cellW + 3, r * cellH + 3, cellW - 6, cellH - 6);
      ctx.fillStyle = '#181c20';
      ctx.fillRect(c * cellW + 4.5, r * cellH + 4.5, cellW - 8, cellH - 8);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Kaca glass-block diapit roster beton putih khas sudut Asrama Barat
function createGlassBlockRosterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ebe8df';
  ctx.fillRect(0, 0, 128, 256);

  // Strip roster kiri & kanan
  for (let y = 6; y < 252; y += 12) {
    [6, 18, 102, 114].forEach((x) => {
      ctx.fillStyle = '#343a40';
      ctx.fillRect(x, y, 7, 7);
    });
  }

  // Grid glass-block di tengah
  ctx.fillStyle = '#cfd8dc';
  ctx.fillRect(32, 4, 64, 248);
  for (let y = 4; y < 252; y += 22) {
    for (let x = 32; x < 96; x += 21) {
      ctx.fillStyle = '#b9c8cf';
      ctx.fillRect(x + 2, y + 2, 17, 18);
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.fillRect(x + 4, y + 4, 7, 12);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, 19, 20);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Bendera Merah Putih kain dengan lipatan alami
function createAsramaFlagTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d93232';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 64, 256, 64);

  // Lipatan kain halus
  for (let i = 0; i < 8; i++) {
    const x = i * 32 + 12;
    const grad = ctx.createLinearGradient(x - 10, 0, x + 12, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.14)');
    grad.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - 10, 0, 22, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Kisi perforated berbingkai baja hitam khas boks jendela Asrama C (persis foto 06.07.30-32!)
function createBlackFramedLatticeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#dcd7c9';
  ctx.fillRect(0, 0, 128, 128);

  // Lubang kisi rapat
  for (let y = 12; y < 116; y += 10) {
    for (let x = 12; x < 116; x += 10) {
      ctx.fillStyle = '#252a30';
      ctx.fillRect(x, y, 6, 6);
    }
  }

  // Bingkai baja hitam tebal + palang vertikal tengah
  ctx.strokeStyle = '#181c20';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.fillStyle = '#181c20';
  ctx.fillRect(60, 5, 8, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// Tekstur tanaman rambat Lee Kuan Yew menjuntai dari balkon Gedung M (persis foto 23.51.36!)
function createHangingVineTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  const clusters = [36, 98, 162, 224];
  clusters.forEach((cx) => {
    for (let i = 0; i < 24; i++) {
      const sx = cx + (Math.random() - 0.5) * 34;
      const len = 38 + Math.random() * 82;
      ctx.strokeStyle = i % 2 === 0 ? '#2e6f30' : '#4a8c3f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + (Math.random() - 0.5) * 6, len);
      ctx.stroke();

      for (let ly = 8; ly < len; ly += 8) {
        ctx.fillStyle = Math.random() > 0.4 ? '#3d8236' : '#5ea14c';
        ctx.beginPath();
        ctx.ellipse(sx, ly, 3.2, 2.0, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMasjidLouverTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#aeb7c0';
  ctx.fillRect(0, 0, 512, 118);
  ctx.fillStyle = '#e5ebf0';
  ctx.fillRect(0, 118, 512, 138);

  ctx.fillStyle = 'rgba(30, 41, 59, 0.24)';
  for (let y = 0; y < 256; y += 5) {
    ctx.fillRect(0, y, 512, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (let x = 0; x < 512; x += 32) {
    ctx.fillRect(x, 0, 2, 256);
  }
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 116, 512, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createKufiCalligraphyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e5e9ef';
  ctx.fillRect(0, 0, 256, 512);

  const cols = 4;
  const rows = 8;
  const cw = 256 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + 5;
      const y = r * ch + 5;
      const w = cw - 10;
      const h = ch - 10;

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, w, h);
      ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y + 4);
      ctx.lineTo(x + w / 2, y + h - 10);
      ctx.moveTo(x + 8, y + h / 2);
      ctx.lineTo(x + w - 8, y + h / 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWindowBayTexture(bgHex = '#f1f5f9', frameHex = '#1e293b', glassHex = '#385269') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);

  for (let i = 0; i < 3; i++) {
    const x = 14 + i * 80;
    ctx.fillStyle = frameHex;
    ctx.fillRect(x, 22, 66, 78);

    const g = ctx.createLinearGradient(x, 26, x + 58, 96);
    g.addColorStop(0, '#1e3a52');
    g.addColorStop(0.5, glassHex);
    g.addColorStop(1, '#111827');
    ctx.fillStyle = g;
    ctx.fillRect(x + 4, 26, 58, 70);

    ctx.fillStyle = frameHex;
    ctx.fillRect(x + 31, 26, 4, 70);
    ctx.fillRect(x + 4, 58, 58, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Lapangan Basket PERSIS foto drone 23.51.21: hijau emerald, lingkaran tengah BIRU, paint & tepi MERAH!
export function createBasketballCourtTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#c2463d';
  ctx.fillRect(0, 0, 512, 1024);
  ctx.fillStyle = '#2d9364';
  ctx.fillRect(32, 32, 448, 960);

  // Red key/paint areas
  ctx.fillStyle = '#c2463d';
  ctx.fillRect(166, 42, 180, 175);
  ctx.fillRect(166, 807, 180, 175);

  // Blue center circle (persis foto drone 23.51.21!)
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.arc(256, 512, 72, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(42, 42, 428, 940);

  ctx.beginPath();
  ctx.moveTo(42, 512);
  ctx.lineTo(470, 512);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 512, 72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeRect(166, 42, 180, 175);
  ctx.beginPath();
  ctx.arc(256, 217, 62, 0, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 120, 175, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.strokeRect(166, 807, 180, 175);
  ctx.beginPath();
  ctx.arc(256, 807, 62, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 904, 175, 1.15 * Math.PI, 1.85 * Math.PI);
  ctx.stroke();

  // Marka Resmi Denah POS SD/MI (25 x 14 M / 8 MENIT — persis public/pos-sd.png!)
  // Garis kotak-kotak START (sisi pendek Selatan sudut kanan) & FINISH (sisi panjang Barat dekat Utara)
  const drawCheckered = (x0, y0, cols, rows, sz) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#0f172a' : '#ffffff';
        ctx.fillRect(x0 + c * sz, y0 + r * sz, sz, sz);
      }
    }
  };
  // FINISH di tepi Barat atas (dekat Utara)
  drawCheckered(42, 95, 2, 10, 16);
  // START di tepi Selatan sebelah Timur
  drawCheckered(295, 950, 9, 2, 16);

  ctx.save();
  ctx.translate(100, 175);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FINISH', 0, 0);
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START', 367, 932);

  // Label POS SD/MI halus di tengah lapangan
  ctx.save();
  ctx.translate(256, 512);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.font = '900 44px sans-serif';
  ctx.fillText('POS SD/MI', 0, -14);
  ctx.font = '800 22px sans-serif';
  ctx.fillText('25 X 14 M / 8 MENIT', 0, 22);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCeremonialFieldTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  const stripes = 14;
  const sh = 1024 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#368a40' : '#409a49';
    ctx.fillRect(0, i * sh, 512, sh);
  }
  // Subtle natural grass texture & worn center patch (like real football field in drone photo)
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(20,40,15,0.06)';
    ctx.fillRect(Math.random() * 512, Math.random() * 1024, 3, 3);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 7;
  ctx.strokeRect(28, 28, 456, 968);

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(28, 512);
  ctx.lineTo(484, 512);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 512, 66, 0, Math.PI * 2);
  ctx.stroke();

  // Penalty boxes
  ctx.strokeRect(140, 28, 232, 110);
  ctx.strokeRect(140, 886, 232, 110);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArenaTexture(bgColor = '#2563eb', borderColor = '#1d4ed8', label = 'POS SMP/MTs') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = borderColor;
  ctx.fillRect(0, 0, 1024, 600);
  ctx.fillStyle = bgColor;
  ctx.fillRect(28, 28, 968, 544);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, 952, 528);

  // Marka Resmi Denah POS SMP/MTs (26 x 15 M / 12 MENIT — persis public/pos-smp.png!)
  // Checkered START di sisi kiri atas (Barat) & FINISH di sisi kanan atas (Timur)
  const drawCheckered = (x0, y0, cols, rows, sz) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#0f172a' : '#ffffff';
        ctx.fillRect(x0 + c * sz, y0 + r * sz, sz, sz);
      }
    }
  };
  drawCheckered(38, 72, 2, 10, 16);
  drawCheckered(954, 72, 2, 10, 16);

  ctx.save();
  ctx.translate(102, 152);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(922, 152);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FINISH', 0, 0);
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.font = '900 72px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 512, 275);
  ctx.font = '800 32px sans-serif';
  ctx.fillText('26 X 15 M / 12 MENIT', 512, 338);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBannerTexture(title, subtitle, bg = '#1e293b', textCol = '#ffffff', accent = '#facc15') {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 160);
  if (accent) {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 768, 10);
    ctx.fillRect(0, 150, 768, 10);
  }

  ctx.fillStyle = textCol;
  ctx.font = '900 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 384, subtitle ? 64 : 80);

  if (subtitle) {
    ctx.fillStyle = accent || '#e2e8f0';
    ctx.font = '700 24px sans-serif';
    ctx.fillText(subtitle, 384, 114);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHippedRoof(w, d, h, overhang, material) {
  const ow = w + overhang * 2;
  const od = d + overhang * 2;
  const ridgeW = Math.max(0.4, ow - od * 0.72);
  const ridgeD = Math.max(0.4, od - ow * 0.72);

  const hw = ow / 2;
  const hd = od / 2;
  const rw = ow >= od ? ridgeW / 2 : 0.25;
  const rd = od > ow ? ridgeD / 2 : 0.25;

  const positions = new Float32Array([
    -hw, 0, hd,   hw, 0, hd,   rw, h, rd,
    -hw, 0, hd,   rw, h, rd,  -rw, h, rd,
     hw, 0, -hd, -hw, 0, -hd, -rw, h, -rd,
     hw, 0, -hd, -rw, h, -rd,  rw, h, -rd,
     hw, 0, hd,   hw, 0, -hd,  rw, h, -rd,
     hw, 0, hd,   rw, h, -rd,  rw, h, rd,
    -hw, 0, -hd, -hw, 0, hd,  -rw, h, rd,
    -hw, 0, -hd, -rw, h, rd,  -rw, h, -rd,
    -rw, h, rd,   rw, h, rd,   rw, h, -rd,
    -rw, h, rd,   rw, h, -rd, -rw, h, -rd,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();

  const uvs = [];
  for (let i = 0; i < positions.length; i += 3) {
    uvs.push(positions[i] * 0.08, positions[i + 2] * 0.08);
  }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ============================================================================
// 2. GTA VI STYLE VOLUMETRIC FBM SKY DOME (Awan berlapis + Sun-Rim Glow + Merapi)
// ============================================================================

export function buildSkyDome() {
  const skyGeo = new THREE.SphereGeometry(580, 40, 28);
  const uniforms = {
    uTopColor: { value: new THREE.Color('#1a65c9') },
    uHorizonColor: { value: new THREE.Color('#cbe7ff') },
    uGroundColor: { value: new THREE.Color('#b5c7a8') },
    uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
    uSunColor: { value: new THREE.Color('#fff5dd') },
    uTime: { value: 0 },
    uNightFactor: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform float uNightFactor;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.05 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 sDir = normalize(uSunDir);

        // Rayleigh-like zenith-to-horizon gradient
        vec3 col = h > 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.52))
          : mix(uHorizonColor, uGroundColor, clamp(-h * 4.5, 0.0, 1.0));

        // Mie forward scattering halo around sun
        float sunAmt = max(dot(dir, sDir), 0.0);
        col += uSunColor * pow(sunAmt, 6.0) * 0.22 * (1.0 - uNightFactor * 0.7);
        col += uSunColor * pow(sunAmt, 42.0) * 0.45;
        col += uSunColor * smoothstep(0.997, 0.9994, sunAmt) * 1.4;

        // Volumetric-feel layered FBM clouds with sunlit silver/golden rim
        if (h > 0.025) {
          vec2 uv = dir.xz / (h + 0.16) * 1.15 + vec2(uTime * 0.009, uTime * 0.004);
          float baseC = fbm(uv * 1.65);
          float detailC = fbm(uv * 3.4 - vec2(uTime * 0.012, 0.0));
          float cloudDensity = smoothstep(0.46, 0.78, baseC * 0.75 + detailC * 0.35);
          float horizonFade = smoothstep(0.025, 0.24, h);
          float mask = cloudDensity * horizonFade * (1.0 - uNightFactor * 0.72);

          // Cloud shadow underside vs sunlit tops
          float sunSide = clamp(dot(dir, sDir) * 0.5 + 0.5, 0.0, 1.0);
          vec3 cloudShadow = mix(uTopColor * 0.78, vec3(0.55, 0.62, 0.72), 0.55);
          vec3 cloudLit = mix(vec3(1.0, 0.99, 0.97), uSunColor, 0.42);
          vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(0.32, 0.8, detailC + sunSide * 0.35));
          // Golden/silver rim near sun
          cloudCol += uSunColor * pow(sunAmt, 8.0) * (1.0 - cloudDensity * 0.5) * 0.5;
          col = mix(col, cloudCol, mask * 0.85);
        }

        // Crisp twinkling stars at night
        if (uNightFactor > 0.08 && h > 0.1) {
          vec2 starUv = floor(dir.xz / (h + 0.2) * 145.0);
          float st = hash(starUv);
          if (st > 0.9925) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 3.2 + st * 120.0);
            col += vec3(0.95, 0.98, 1.0) * uNightFactor * twinkle * smoothstep(0.1, 0.38, h);
          }
        }

        // Distant Yogyakarta atmospheric mountain ridges (Merapi + Perbukitan Menoreh)
        float angle = atan(dir.x, -dir.z);
        float merapi = exp(-pow((angle - 0.12) * 5.2, 2.0)) * 0.095;
        float menoreh = exp(-pow((angle + 1.35) * 2.1, 2.0)) * 0.062;
        float hills = 0.015 + 0.011 * sin(angle * 7.0) + 0.007 * cos(angle * 13.0) + merapi + menoreh;
        if (h > -0.02 && h < hills) {
          vec3 mtnCol = mix(uHorizonColor * 0.72, vec3(0.24, 0.34, 0.45), 0.55);
          mtnCol = mix(mtnCol, vec3(0.05, 0.08, 0.16), uNightFactor);
          col = mix(col, mtnCol, smoothstep(hills, hills - 0.007, h));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(skyGeo, skyMat);
  // Run the cloud shader only where opaque geometry left the sky visible.
  mesh.renderOrder = 1000;
  return { mesh, uniforms };
}

// ============================================================================
// 3. HELPER: TAG ZONE UNTUK RAYCAST CLICK
// ============================================================================

function tagZone(obj, zoneId) {
  obj.userData.zoneId = zoneId;
  obj.traverse((child) => {
    child.userData.zoneId = zoneId;
  });
  return obj;
}

// ============================================================================
// 4. GEDUNG M / BASECAMP 4 LANTAI (PBR + Tanaman Rambat Lee Kuan Yew + Downlights)
// ============================================================================

function getRoomColor(room) {
  if (room.isBasecampCandidate) {
    return room.lbbRole?.includes('SMP') ? 0x2563eb : 0x16a34a;
  }
  if (room.isInternational || room.category === 'international') return 0x9333ea;
  if (room.code === 'INFO-PANITIA') return 0xf97316;
  if (room.category === 'office') return 0xd97706;
  return 0x64748b;
}

export function buildBasecampBuilding(lampMaterials) {
  const root = new THREE.Group();
  root.position.set(0, 0, -34);

  const floorHeight = 3.4;
  const floorGroups = [];

  // Pelataran paving blok abu-abu gelap luas (persis foto 23.48.37 & 23.49.35!)
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(62, 0.52, 56),
    new THREE.MeshStandardMaterial({
      map: createPavingTexture(256, true),
      roughness: 0.78,
      metalness: 0.06,
    })
  );
  plinth.position.set(0, 0.26, 2);
  plinth.receiveShadow = true;
  root.add(plinth);

  // 2 Taman Dalam (Taman Barat & Taman Timur)
  [-11, 11].forEach((tx) => {
    const garden = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.16, 30.5),
      new THREE.MeshStandardMaterial({ color: 0x45893e, roughness: 0.92 })
    );
    garden.position.set(tx, 0.58, 6);
    garden.receiveShadow = true;
    root.add(garden);

    const path = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.18, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.8 })
    );
    path.position.set(tx, 0.59, 6);
    root.add(path);

    [-7, 8].forEach((tz) => {
      const tree = buildTree(0.46);
      tree.position.set(tx + (tz > 0 ? 2.4 : -2.4), 0.64, 6 + tz);
      root.add(tree);
    });
  });

  // PBR Materials
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.78, metalness: 0.04 });
  const darkSoffitMat = new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.85 });
  const yellowAccentMat = new THREE.MeshStandardMaterial({ color: 0xe5cf4b, roughness: 0.72 });
  const eastAccentMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 });
  const windowStripMat = new THREE.MeshStandardMaterial({ color: 0x1e3a52, roughness: 0.16, metalness: 0.5 });

  const facadeNorthTex = createGedungMFacadeTexture();
  facadeNorthTex.repeat.set(4.5, 1);
  const facadeNorthMat = new THREE.MeshStandardMaterial({ map: facadeNorthTex, roughness: 0.65, metalness: 0.08 });

  const facadeWingTex = createGedungMFacadeTexture();
  facadeWingTex.repeat.set(3, 1);
  const facadeWingMat = new THREE.MeshStandardMaterial({ map: facadeWingTex, roughness: 0.65, metalness: 0.08 });

  const railMat = new THREE.MeshStandardMaterial({
    map: createBlackRailingTexture(),
    transparent: true,
    roughness: 0.35,
    metalness: 0.65,
    side: THREE.DoubleSide,
  });

  const vineMat = new THREE.MeshStandardMaterial({
    map: createHangingVineTexture(),
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  // Warm corridor glow strips (glow at Senja/Malam!)
  const corridorGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0,
  });
  if (lampMaterials) lampMaterials.push(corridorGlowMat);

  const wingsDef = [
    { key: 'north', w: 52, d: 11, x: 0, z: -18.5, zoneId: 'basecamp' },
    { key: 'west', w: 9.2, d: 34.5, x: -21.4, z: 4, zoneId: 'basecamp' },
    { key: 'center', w: 9.2, d: 34.5, x: 0, z: 4, zoneId: 'basecamp' },
    { key: 'east', w: 9.2, d: 34.5, x: 21.4, z: 4, zoneId: 'pusat_informasi' },
  ];

  for (let f = 1; f <= 4; f++) {
    const fGroup = new THREE.Group();
    const baseY = 0.52 + (f - 1) * floorHeight;
    const floorCfg = FLOORS_CONFIG.find((item) => item.floor === f);

    wingsDef.forEach((wg) => {
      const wingGroup = new THREE.Group();

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(wg.w + 0.9, 0.36, wg.d + 0.9),
        [whiteMat, whiteMat, whiteMat, darkSoffitMat, whiteMat, whiteMat]
      );
      slab.position.set(wg.x, baseY + 0.18, wg.z);
      slab.receiveShadow = true;
      slab.castShadow = true;
      wingGroup.add(slab);

      const coreW = wg.key === 'north' ? wg.w - 0.8 : wg.w - 2.0;
      const coreD = wg.key === 'north' ? wg.d - 2.0 : wg.d - 0.8;
      const shellMaterials = wg.key === 'north'
        ? [whiteMat, whiteMat, whiteMat, darkSoffitMat, facadeNorthMat, facadeNorthMat]
        : [facadeWingMat, facadeWingMat, whiteMat, darkSoffitMat, whiteMat, whiteMat];

      const shell = new THREE.Mesh(
        new THREE.BoxGeometry(coreW, floorHeight - 0.36, coreD),
        shellMaterials
      );
      shell.position.set(wg.x, baseY + floorHeight / 2 + 0.04, wg.z);
      shell.castShadow = true;
      shell.receiveShadow = true;
      shell.userData.isExteriorShell = true;
      wingGroup.add(shell);

      // Railing besi hitam + Tanaman rambat Lee Kuan Yew menjuntai (persis foto 23.51.36!)
      if (f >= 2) {
        if (wg.key === 'north') {
          const rFront = new THREE.Mesh(new THREE.PlaneGeometry(wg.w + 0.8, 1.05), railMat);
          rFront.position.set(wg.x, baseY + 0.9, wg.z + wg.d / 2 + 0.44);
          rFront.userData.isExteriorShell = true;
          wingGroup.add(rFront);

          const vineN = new THREE.Mesh(new THREE.PlaneGeometry(wg.w * 0.85, 1.55), vineMat);
          vineN.position.set(wg.x, baseY + 0.12, wg.z + wg.d / 2 + 0.5);
          vineN.userData.isExteriorShell = true;
          wingGroup.add(vineN);
        } else {
          [-1, 1].forEach((side) => {
            const rSide = new THREE.Mesh(new THREE.PlaneGeometry(wg.d + 0.4, 1.05), railMat);
            rSide.rotation.y = Math.PI / 2;
            rSide.position.set(wg.x + side * (wg.w / 2 + 0.44), baseY + 0.9, wg.z);
            rSide.userData.isExteriorShell = true;
            wingGroup.add(rSide);

            // Cascading Lee Kuan Yew hanging vines along corridor balconies
            const vineS = new THREE.Mesh(new THREE.PlaneGeometry(wg.d * 0.86, 1.65), vineMat);
            vineS.rotation.y = Math.PI / 2;
            vineS.position.set(wg.x + side * (wg.w / 2 + 0.52), baseY + 0.08, wg.z);
            vineS.userData.isExteriorShell = true;
            wingGroup.add(vineS);

            // Warm ceiling light strip under balcony overhang
            const glowBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, wg.d - 2), corridorGlowMat);
            glowBar.position.set(wg.x + side * (wg.w / 2 + 0.15), baseY + floorHeight - 0.04, wg.z);
            glowBar.userData.isExteriorShell = true;
            wingGroup.add(glowBar);
          });
        }
      }

      if (wg.key !== 'north') {
        const endZ = wg.z + wg.d / 2 + 0.1;
        const endSolid = new THREE.Mesh(
          new THREE.BoxGeometry(wg.w * 0.65, floorHeight - 0.3, 0.45),
          whiteMat
        );
        endSolid.position.set(wg.x - wg.w * 0.16, baseY + floorHeight / 2, endZ);
        endSolid.castShadow = true;
        endSolid.userData.isExteriorShell = true;
        wingGroup.add(endSolid);

        const slit = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, floorHeight - 0.85, 0.55),
          windowStripMat
        );
        slit.position.set(wg.x - wg.w * 0.36, baseY + floorHeight / 2, endZ + 0.04);
        slit.userData.isExteriorShell = true;
        wingGroup.add(slit);

        const cornerBack = new THREE.Mesh(
          new THREE.BoxGeometry(wg.w * 0.3, floorHeight - 0.4, 0.25),
          wg.key === 'east' ? eastAccentMat : yellowAccentMat
        );
        cornerBack.position.set(wg.x + wg.w * 0.31, baseY + floorHeight / 2, endZ - 0.7);
        cornerBack.userData.isExteriorShell = true;
        wingGroup.add(cornerBack);

        const cornerCol = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, floorHeight, 0.48),
          whiteMat
        );
        cornerCol.position.set(wg.x + wg.w / 2 + 0.2, baseY + floorHeight / 2, endZ + 0.15);
        cornerCol.userData.isExteriorShell = true;
        wingGroup.add(cornerCol);
      }

      // Interior room blocks (Cutaway mode Lantai 1-4)
      const zoneData = floorCfg?.zones?.find((z) => z.wing === wg.key);
      const rooms = zoneData?.rooms || [];
      if (rooms.length > 0) {
        const interiorGroup = new THREE.Group();
        interiorGroup.userData.isInteriorLayer = true;
        interiorGroup.visible = false;

        const count = rooms.length;
        rooms.forEach((room, idx) => {
          const roomColor = getRoomColor(room);
          let rx = wg.x;
          let rz = wg.z;
          let rw = wg.w - 1.0;
          let rd = wg.d - 1.0;

          if (wg.key === 'north') {
            const step = (wg.w - 1.6) / count;
            rw = step - 0.4;
            rd = wg.d - 1.4;
            rx = wg.x - (wg.w - 1.6) / 2 + step * (idx + 0.5);
          } else {
            const step = (wg.d - 1.6) / count;
            rd = step - 0.4;
            rw = wg.w - 1.4;
            rz = wg.z - (wg.d - 1.6) / 2 + step * (idx + 0.5);
          }

          const roomBlock = new THREE.Mesh(
            new THREE.BoxGeometry(rw, 1.55, rd),
            new THREE.MeshStandardMaterial({ color: roomColor, roughness: 0.7 })
          );
          roomBlock.position.set(rx, baseY + 1.02, rz);
          roomBlock.castShadow = true;
          roomBlock.receiveShadow = true;
          interiorGroup.add(roomBlock);

          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(rw - 0.35, 0.08, rd - 0.35),
            whiteMat
          );
          cap.position.set(rx, baseY + 1.83, rz);
          interiorGroup.add(cap);
        });

        wingGroup.add(interiorGroup);
      }

      tagZone(wingGroup, wg.zoneId);
      fGroup.add(wingGroup);
    });

    floorGroups.push(fGroup);
    root.add(fGroup);
  }

  // Modern Flat White Concrete Roof with weathered concrete top (persis drone 23.51.21!)
  const roofGroup = new THREE.Group();
  const roofY = 0.52 + 4 * floorHeight;
  const roofTopMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ac, roughness: 0.9 });
  const roofMaterials = [whiteMat, whiteMat, roofTopMat, darkSoffitMat, whiteMat, whiteMat];

  const northRoof = new THREE.Mesh(new THREE.BoxGeometry(54.5, 0.72, 13.4), roofMaterials);
  northRoof.position.set(0, roofY + 0.36, -18.5);
  northRoof.castShadow = true;
  tagZone(northRoof, 'basecamp');
  roofGroup.add(northRoof);

  [
    { x: -21.4, zoneId: 'basecamp' },
    { x: 0, zoneId: 'basecamp' },
    { x: 21.4, zoneId: 'pusat_informasi' },
  ].forEach((rw) => {
    const rSlab = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.72, 36.8), roofMaterials);
    rSlab.position.set(rw.x, roofY + 0.36, 4);
    rSlab.castShadow = true;
    tagZone(rSlab, rw.zoneId);
    roofGroup.add(rSlab);

    const rParapet = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.45, 36.0), whiteMat);
    rParapet.position.set(rw.x, roofY + 0.9, 4);
    tagZone(rParapet, rw.zoneId);
    roofGroup.add(rParapet);
  });

  // Pusat Informasi registration canopy on East Wing
  const infoCanopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.32, 5.2), eastAccentMat);
  infoCanopy.position.set(28, 3.2, 14);
  infoCanopy.castShadow = true;
  tagZone(infoCanopy, 'pusat_informasi');
  root.add(infoCanopy);

  [
    [24.8, 11.8], [31.2, 11.8], [24.8, 16.2], [31.2, 16.2],
  ].forEach(([px, pz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.2, 8), whiteMat);
    pole.position.set(px, 1.6, pz);
    root.add(pole);
  });

  root.add(roofGroup);

  function setVisibleFloor(floorMode) {
    const showAll = floorMode === 'all';
    roofGroup.visible = showAll;

    floorGroups.forEach((fg, index) => {
      const floorNum = index + 1;
      if (showAll) {
        fg.visible = true;
        fg.traverse((child) => {
          if (child.userData.isExteriorShell) child.visible = true;
          if (child.userData.isInteriorLayer) child.visible = false;
        });
      } else {
        fg.visible = floorNum <= floorMode;
        const isTargetFloor = floorNum === floorMode;
        fg.traverse((child) => {
          if (child.userData.isExteriorShell) child.visible = !isTargetFloor;
          if (child.userData.isInteriorLayer) child.visible = isTargetFloor;
        });
      }
    });
  }

  return { group: root, setVisibleFloor };
}

// ============================================================================
// 5. MASJID HAJAH YULIANA (PBR Metallic Steel + Glowing Night Interior 23.48.08!)
// ============================================================================

function createGoldCalligraphyWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b0f14';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(95, 170);
  ctx.bezierCurveTo(180, 225, 340, 210, 425, 130);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(120, 125);
  ctx.bezierCurveTo(190, 55, 315, 65, 395, 118);
  ctx.stroke();

  ctx.fillStyle = '#eab308';
  ctx.font = 'italic bold 54px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ن وَالْقَلَمِ', 256, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMinaretCrownTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 128, 256);

  ctx.save();
  ctx.translate(64, 48);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(5, -28);
    ctx.lineTo(-5, -28);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#1e293b';
  for (let y = 94; y < 236; y += 28) {
    for (let x = 22; x < 108; x += 28) {
      ctx.beginPath();
      ctx.arc(x + 10, y + 10, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 6, y + 6, 8, 8);
      ctx.fillStyle = '#1e293b';
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Ukiran Gunungan Wayang setengah simetris (hitam-putih ukir + pinggir bata merah, persis foto 06.51.17!)
function createGununganTexture(isRight = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);

  ctx.save();
  if (isRight) {
    ctx.translate(128, 0);
    ctx.scale(-1, 1);
  }

  // Pilar tepi dalam bata merah tua
  ctx.fillStyle = '#7c2d23';
  ctx.fillRect(98, 10, 22, 240);

  // Siluet setengah Gunungan Wayang (tepi luar melengkung ke atas)
  ctx.fillStyle = '#11161d';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(98, 12);
  ctx.lineTo(98, 246);
  ctx.lineTo(18, 246);
  ctx.quadraticCurveTo(10, 150, 98, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Motif ukiran sulur putih khas Wayang
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  for (let y = 78; y <= 220; y += 34) {
    const r = Math.min(24, (y - 36) * 0.16);
    ctx.beginPath();
    ctx.arc(72 - r * 0.4, y, r, 0, Math.PI * 1.65);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Monumen 2 baris huruf putih berdiri "MASJID / HAJAH YULIANA" (persis foto 06.51.18(1)!)
function createMasjidMonumentTextTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 192);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.font = '900 58px sans-serif';
  ctx.fillText('MASJID', 24, 66);
  ctx.font = '900 54px sans-serif';
  ctx.fillText('HAJAH YULIANA', 24, 134);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 58px sans-serif';
  ctx.fillText('MASJID', 20, 62);
  ctx.font = '900 54px sans-serif';
  ctx.fillText('HAJAH YULIANA', 20, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Papan nama "RUANG UKS / POSKESTREN" (Pos Kesehatan Pesantren) di area bawah Masjid Hajah Yuliana
function createPoskestrenSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Background putih bersih dengan aksen bar hijau kesehatan & bingkai tegas
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 114, 512, 14);
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 124);

  // Emblem Palang Merah / Kesehatan di sisi kiri
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(36, 36, 18, 56);
  ctx.fillRect(17, 55, 56, 18);

  // Teks utama & subjudul
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 38px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('POSKESTREN • UKS', 94, 52);

  ctx.fillStyle = '#15803d';
  ctx.font = '700 20px sans-serif';
  ctx.fillText('POS KESEHATAN PESANTREN MU\'ALLIMIN', 94, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildMasjidHajahYuliana(lampMaterials, nightPointLights) {
  const g = new THREE.Group();
  g.position.set(-56, 0, 48);
  g.rotation.y = 2.66;

  const lightGrayMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.78, metalness: 0.05 });
  const concreteGrayMat = new THREE.MeshStandardMaterial({ color: 0x8f98a2, roughness: 0.8, metalness: 0.06 });
  const darkConcreteMat = new THREE.MeshStandardMaterial({ color: 0x5c646e, roughness: 0.82 });
  const darkSlateMat = new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.85 });
  const charcoalBandMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.72 });
  const steelRailMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x7c2d23, roughness: 0.86 });
  const louverMat = new THREE.MeshStandardMaterial({ map: createMasjidLouverTexture(), roughness: 0.42, metalness: 0.45 });
  const kufiMat = new THREE.MeshStandardMaterial({ map: createKufiCalligraphyTexture(), roughness: 0.65, metalness: 0.1 });
  const pavingMat = new THREE.MeshStandardMaterial({ map: createPavingTexture(256, false), roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1f5126, roughness: 0.88 });
  const flowerRedMat = new THREE.MeshStandardMaterial({ color: 0xd946ef, roughness: 0.8 });
  const flowerYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.8 });

  const warmDownlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffd27a,
    emissiveIntensity: 0,
  });
  if (lampMaterials) lampMaterials.push(warmDownlightMat);

  // 1. Pelataran Paving Luas Masjid
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(36, 0.36, 38), pavingMat);
  plaza.position.set(-1.5, 0.18, 3.5);
  plaza.receiveShadow = true;
  g.add(plaza);

  // 2. Area Bawah Masjid: Ruang UKS / POSKESTREN, Selasar Kolonade Beton, Jendela Kaca, Unit AC, & Papan Informasi (persis foto 06.51.16 & 06.51.19!)
  const lowerWallMat = new THREE.MeshStandardMaterial({ color: 0xaab4be, roughness: 0.82, metalness: 0.04 });
  const lowerGlassMat = new THREE.MeshStandardMaterial({ color: 0x1e3a52, roughness: 0.14, metalness: 0.55 });
  const frameAluMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.35, metalness: 0.65 });
  const uksGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
  const uksRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const uksBedBlueMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.78 });
  const uksInteriorLightMat = new THREE.MeshStandardMaterial({
    color: 0xf0fdf4,
    emissive: 0xdcfce7,
    emissiveIntensity: 0.55,
    roughness: 0.85,
  });

  // Dinding beton abu-abu terang lantai dasar (bukan kotak hitam polos!)
  const innerLower = new THREE.Mesh(new THREE.BoxGeometry(20.5, 4.6, 17.5), lowerWallMat);
  innerLower.position.set(0.4, 2.66, -4.6);
  innerLower.castShadow = true;
  innerLower.receiveShadow = true;
  g.add(innerLower);

  // Lis beton bawah (plinth) & kanopi selasar keliling lantai dasar (persis foto 06.51.16 & 06.51.19!)
  const lowerCanopySideL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.38, 19.6), concreteGrayMat);
  lowerCanopySideL.position.set(-10.8, 4.78, -4.6);
  lowerCanopySideL.castShadow = true;
  const lowerCanopySideR = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.38, 19.6), concreteGrayMat);
  lowerCanopySideR.position.set(11.6, 4.78, -4.6);
  lowerCanopySideR.castShadow = true;
  const lowerCanopyBack = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.38, 2.6), concreteGrayMat);
  lowerCanopyBack.position.set(0.4, 4.78, -14.2);
  lowerCanopyBack.castShadow = true;
  g.add(lowerCanopySideL, lowerCanopySideR, lowerCanopyBack);

  // Pilar kolonade beton di kedua sisi & belakang selasar bawah masjid
  [-12.2, -8.4, -4.6, -0.8, 3.0].forEach((pz) => {
    const colL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.45, 0.62), concreteGrayMat);
    colL.position.set(-11.55, 2.58, pz);
    colL.castShadow = true;
    const colR = new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.45, 0.62), concreteGrayMat);
    colR.position.set(12.35, 2.58, pz);
    colR.castShadow = true;
    g.add(colL, colR);
  });
  [-8.0, -3.8, 0.4, 4.6, 8.8].forEach((px) => {
    const colB = new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.45, 0.62), concreteGrayMat);
    colB.position.set(px, 2.58, -14.95);
    colB.castShadow = true;
    g.add(colB);
  });

  // Jendela kaca berbingkai aluminium + ventilasi atas pada sisi kiri (x = -9.88, menghadap Pos SMP) & sisi belakang (z = -13.38)
  [-10.4, -6.6, -2.8, 1.0].forEach((wz) => {
    const frL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 2.1), frameAluMat);
    frL.position.set(-9.88, 2.45, wz);
    const glL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.48, 1.92), lowerGlassMat);
    glL.position.set(-9.89, 2.45, wz);
    const ventL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 2.1), darkConcreteMat);
    ventL.position.set(-9.88, 3.72, wz);
    g.add(frL, glL, ventL);
  });
  [-6.2, -1.8, 2.6, 7.0].forEach((wx) => {
    // Sisi belakang (Selatan)
    const frB = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.65, 0.14), frameAluMat);
    frB.position.set(wx, 2.45, -13.38);
    const glB = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.48, 0.16), lowerGlassMat);
    glB.position.set(wx, 2.45, -13.39);
    g.add(frB, glB);
  });
  // 2 Unit Outdoor AC & Papan Pengumuman di sudut dekat tangga sisi UKS (persis foto 06.51.19!)
  [-0.8, 1.2].forEach((az) => {
    const acBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.82), whiteMat);
    acBox.position.set(10.85, 3.65, az + 2.5);
    const acFan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), darkSlateMat);
    acFan.rotation.z = Math.PI / 2;
    acFan.position.set(11.05, 3.65, az + 2.5);
    g.add(acBox, acFan);
  });
  [-0.8, 0.8].forEach((bz) => {
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 1.1), frameAluMat);
    boardFrame.position.set(10.72, 1.85, bz + 3.6);
    const boardPaper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.92), whiteMat);
    boardPaper.position.set(10.73, 1.85, bz + 3.6);
    g.add(boardFrame, boardPaper);
  });

  // === RUANG UKS / POSKESTREN (Pos Kesehatan Pesantren) di Sisi Kanan Bawah Masjid (x = +10.68, menghadap keluar ke Barat/Utara!) ===
  const uksGroup = new THREE.Group();
  uksGroup.position.set(10.68, 0.36, -4.2);
  uksGroup.rotation.y = Math.PI;

  // Relung ruang UKS terang benderang terlihat dari luar (lantai keramik putih + dinding bersih + 2 ranjang pasien + lemari P3K!)
  const uksBackdrop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.3, 8.8), uksInteriorLightMat);
  uksBackdrop.position.set(0.22, 1.65, 0);
  uksGroup.add(uksBackdrop);

  // Bingkai pintu kaca ganda terbuka + jendela pemeriksaan UKS
  const uksDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.55, 2.6), frameAluMat);
  uksDoorFrame.position.set(-0.02, 1.28, 0);
  uksGroup.add(uksDoorFrame);
  // Daun pintu kaca kiri-kanan sedikit terbuka
  [-1.08, 1.08].forEach((dz) => {
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.38, 0.72), lowerGlassMat);
    doorLeaf.position.set(-0.18, 1.22, dz);
    doorLeaf.rotation.y = dz < 0 ? 0.55 : -0.55;
    uksGroup.add(doorLeaf);
  });
  // 2 Jendela lebar kanan-kiri pintu UKS
  [-3.1, 3.1].forEach((wz) => {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.68, 2.5), frameAluMat);
    wf.position.set(-0.02, 1.85, wz);
    const wg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.48, 2.3), lowerGlassMat);
    wg.position.set(-0.04, 1.85, wz);
    // Tanda palang merah kecil di kaca jendela UKS
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.14), uksRedMat);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.42), uksRedMat);
    c1.position.set(-0.12, 1.85, wz);
    c2.position.set(-0.12, 1.85, wz);
    uksGroup.add(wf, wg, c1, c2);
  });

  // 2 Ranjang Pasien UKS + bantal + selimut biru + meja obat & kotak P3K di beranda/ambang ruang UKS
  [-2.6, 2.6].forEach((rz) => {
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 1.95), whiteMat);
    bedFrame.position.set(-0.62, 0.34, rz);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.18, 1.86), uksBedBlueMat);
    mattress.position.set(-0.62, 0.64, rz);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.36), whiteMat);
    pillow.position.set(-0.62, 0.76, rz - 0.66);
    uksGroup.add(bedFrame, mattress, pillow);
  });
  // Meja triase & kotak P3K siaga di depan pintu UKS
  const triageDesk = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 1.25), whiteMat);
  triageDesk.position.set(-0.72, 0.39, 0.0);
  const p3kBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.4), whiteMat);
  p3kBox.position.set(-0.72, 0.9, 0.28);
  const p3kCross1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.05), uksRedMat);
  const p3kCross2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.14), uksRedMat);
  p3kCross1.position.set(-0.72, 0.9, 0.28);
  p3kCross2.position.set(-0.72, 0.9, 0.28);
  uksGroup.add(triageDesk, p3kBox, p3kCross1, p3kCross2);

  // Petugas Kesehatan UKS / Poskestren berseragam jas putih siaga menyambut pasien di depan pintu UKS!
  const uksMedic = createPerson(0xffffff, 0x1e293b, 0x15803d, 'medic');
  uksMedic.position.set(-1.35, 0, -0.75);
  uksMedic.rotation.y = -Math.PI / 2;
  uksGroup.add(uksMedic);

  // Papan nama jelas "POSKESTREN • UKS" di atas pintu masuk
  const poskestrenSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.88, 3.85),
    [
      uksGreenMat,
      new THREE.MeshStandardMaterial({ map: createPoskestrenSignTexture(), roughness: 0.4 }),
      uksGreenMat,
      uksGreenMat,
      uksGreenMat,
      uksGreenMat,
    ]
  );
  poskestrenSign.position.set(-0.18, 3.35, 0);
  uksGroup.add(poskestrenSign);
  g.add(uksGroup);

  // 4 Pilar persegi abu-abu beton penyangga beranda depan (persis foto 06.51.16(1) & 06.51.17!)
  [-4.2, -0.4, 3.6, 7.6].forEach((px) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.7, 0.95), concreteGrayMat);
    col.position.set(px, 2.7, 5.2);
    col.castShadow = true;
    g.add(col);
  });

  // Lampu downlight plafon beranda (halus, tidak silau!)
  [-2.2, 1.6, 5.6].forEach((lx) => {
    const dl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 8), warmDownlightMat);
    dl.position.set(lx, 4.85, 5.6);
    g.add(dl);
  });

  const masjidNightLight = new THREE.PointLight(0xffe8c2, 0, 28, 1.8);
  masjidNightLight.position.set(1.5, 4.5, 6.2);
  g.add(masjidNightLight);
  if (nightPointLights) nightPointLights.push(masjidNightLight);

  // Lis beton tebal lantai 2 di atas kolonade
  const deckL2 = new THREE.Mesh(new THREE.BoxGeometry(24.2, 0.72, 22.2), lightGrayMat);
  deckL2.position.set(0.4, 5.2, -2.8);
  deckL2.castShadow = true;
  g.add(deckL2);

  // 3. Volume Beton Inti Abu-Abu (menonjol sedikit di sisi kanan dengan 4 lubang roster vertikal — persis 06.51.16!)
  const concreteCore = new THREE.Mesh(new THREE.BoxGeometry(22.4, 9.2, 19.6), concreteGrayMat);
  concreteCore.position.set(1.2, 10.1, -4.2);
  concreteCore.castShadow = true;
  concreteCore.receiveShadow = true;
  g.add(concreteCore);

  // 4 lubang roster persegi vertikal di sudut kanan depan sisi beton (persis foto 06.51.16(1)!)
  for (let r = 0; r < 4; r++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.14), darkSlateMat);
    vent.position.set(11.6, 6.8 + r * 1.45, 5.64);
    g.add(vent);
  }

  // Jendela vertikal tipis & kolom samping di sisi kanan gedung (persis foto 06.51.16!)
  [-9.5, -5.5, 0.5, 3.2].forEach((sz) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.9), darkSlateMat);
    sw.position.set(12.42, 10.8, sz);
    g.add(sw);
  });

  // 4. Fasad Layar Kisi Louver Perak-Putih Melayang + Strip Kaligrafi Kufi di Kiri!
  const upperScreen = new THREE.Mesh(
    new THREE.BoxGeometry(21.4, 9.6, 19.2),
    [louverMat, louverMat, lightGrayMat, darkSlateMat, louverMat, louverMat]
  );
  upperScreen.position.set(0.2, 10.4, -3.2);
  upperScreen.castShadow = true;
  upperScreen.receiveShadow = true;
  g.add(upperScreen);

  const kufiCorner = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 9.7, 3.8),
    [kufiMat, kufiMat, lightGrayMat, darkSlateMat, kufiMat, kufiMat]
  );
  kufiCorner.position.set(-9.1, 10.45, 4.7);
  kufiCorner.castShadow = true;
  g.add(kufiCorner);

  // 5. 3 Kanopi Putih Melayang Bertingkat di Kiri-Tengah (persis foto 06.51.17!)
  [
    { x: -3.2, y: 4.55, z: 7.4, w: 7.6, d: 2.8 },
    { x: -2.4, y: 3.75, z: 9.0, w: 7.2, d: 2.4 },
    { x: -1.8, y: 2.95, z: 10.6, w: 6.4, d: 2.0 },
  ].forEach((c) => {
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(c.w, 0.3, c.d),
      [whiteMat, whiteMat, whiteMat, darkSlateMat, whiteMat, whiteMat]
    );
    canopy.position.set(c.x, c.y, c.z);
    canopy.castShadow = true;
    g.add(canopy);
  });

  // 6. Tangga Agung Beton Abu-Abu Gelap (Sisi Kanan Depan) + Dinding Parapet + Planter Bunga + Pucuk Merah!
  for (let s = 0; s < 9; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.5, 1.05), darkConcreteMat);
    step.position.set(4.8, 0.45 + s * 0.48, 13.6 - s * 0.92);
    step.receiveShadow = true;
    step.castShadow = true;
    g.add(step);
  }

  // Dinding parapet miring di pinggir kanan tangga + planter bunga bertingkat (persis foto 06.51.16(1)!)
  const rightParapet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.2, 8.6), concreteGrayMat);
  rightParapet.position.set(10.8, 2.4, 9.6);
  rightParapet.rotation.x = 0.45;
  rightParapet.castShadow = true;
  g.add(rightParapet);

  [0, 1, 2, 3].forEach((pIdx) => {
    const pz = 12.2 - pIdx * 1.9;
    const py = 0.95 + pIdx * 0.85;
    const pBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 1.15), concreteGrayMat);
    pBox.position.set(9.85, py, pz);
    g.add(pBox);
    const fl = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 7, 6),
      pIdx % 2 === 0 ? flowerRedMat : flowerYellowMat
    );
    fl.position.set(9.85, py + 0.52, pz);
    g.add(fl);
  });

  // 1 Pohon Pucuk Merah dalam bak kotak di tengah tangga + pegangan stainless pendek (persis foto 06.51.17!)
  const stairPlanter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 1.4), concreteGrayMat);
  stairPlanter.position.set(5.2, 1.75, 10.6);
  g.add(stairPlanter);
  const pucuk = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.1, 7), leafMat);
  pucuk.position.set(5.2, 3.1, 10.6);
  pucuk.castShadow = true;
  g.add(pucuk);

  // 7. Gerbang Kembar Gunungan Wayang Hitam-Putih di Atas Pedestal Bata Merah Bertingkat (persis 06.51.17!)
  const gunMatL = new THREE.MeshStandardMaterial({
    map: createGununganTexture(false),
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
  });
  const gunMatR = new THREE.MeshStandardMaterial({
    map: createGununganTexture(true),
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
  });
  [
    { x: -4.2, mat: gunMatL },
    { x: -0.6, mat: gunMatR },
  ].forEach(({ x, mat }) => {
    // 3 tingkat alas bata merah
    [0, 1, 2].forEach((t) => {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(2.0 - t * 0.32, 0.28, 1.45 - t * 0.22), brickMat);
      ped.position.set(x, 0.48 + t * 0.28, 12.8);
      ped.castShadow = true;
      g.add(ped);
    });
    const gun = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 4.1), mat);
    gun.position.set(x, 3.25, 12.8);
    g.add(gun);
  });

  // 8. Pohon Trembesi Besar Organik di KIRI Gerbang Gunungan (persis foto 06.51.17(1)!)
  const trembesi = new THREE.Group();
  trembesi.position.set(-7.6, 0.36, 11.4);
  const tTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.68, 4.4, 9),
    new THREE.MeshStandardMaterial({ color: 0x4f3829, roughness: 0.94 })
  );
  tTrunk.position.y = 2.2;
  tTrunk.rotation.z = 0.08;
  tTrunk.castShadow = true;
  trembesi.add(tTrunk);
  [
    [0, 5.5, 0, 3.8, 2.1, 3.5],
    [-2.5, 4.9, 1.2, 2.7, 1.7, 2.5],
    [2.6, 5.1, -0.8, 2.8, 1.8, 2.6],
    [-1.4, 6.2, -1.6, 2.5, 1.5, 2.4],
    [1.6, 6.0, 1.5, 2.4, 1.5, 2.3],
  ].forEach(([cx, cy, cz, sx, sy, sz]) => {
    const c = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), leafMat);
    c.scale.set(sx, sy, sz);
    c.position.set(cx, cy, cz);
    c.castShadow = true;
    trembesi.add(c);
  });
  g.add(trembesi);

  // 9. Ramp Difabel Zigzag Beton + Railing Stainless Steel 3 Batang di Sisi Kiri (persis 06.51.18!)
  const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.4, 5.6), concreteGrayMat);
  rampDeck.position.set(-10.8, 1.4, 13.8);
  rampDeck.castShadow = true;
  g.add(rampDeck);

  const rampSlope = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.36, 2.5), darkConcreteMat);
  rampSlope.position.set(-7.5, 1.25, 16.8);
  rampSlope.rotation.z = -0.17;
  rampSlope.castShadow = true;
  g.add(rampSlope);

  // Railing stainless steel 3 garis mengkilap
  [0.45, 0.82, 1.18].forEach((ry) => {
    const rFront = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.06, 0.06), steelRailMat);
    rFront.position.set(-7.5, 1.25 + ry, 18.0);
    rFront.rotation.z = -0.17;
    g.add(rFront);

    const rDeck = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.06, 0.06), steelRailMat);
    rDeck.position.set(-10.8, 2.6 + ry, 16.55);
    g.add(rDeck);
  });

  // 10. Monumen "MASJID / HAJAH YULIANA" Huruf Putih Berdiri + Dinding Kaligrafi Hitam-Emas + Kolam Refleksi (06.51.18(1)!)
  const reflPool = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.24, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x0b1622, roughness: 0.06, metalness: 0.85 })
  );
  reflPool.position.set(-14.2, 0.42, 18.8);
  g.add(reflPool);

  const goldWall = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 3.0, 0.55),
    new THREE.MeshStandardMaterial({ map: createGoldCalligraphyWallTexture(), roughness: 0.45, metalness: 0.25 })
  );
  goldWall.position.set(-14.6, 1.9, 17.4);
  goldWall.castShadow = true;
  g.add(goldWall);

  // 2 Dinding aksen beton abu di sebelah kiri dinding kaligrafi (persis 06.51.18(1)!)
  [-19.2, -21.8].forEach((ax) => {
    const acc = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.7, 0.42), concreteGrayMat);
    acc.position.set(ax, 1.7, 17.4);
    acc.castShadow = true;
    g.add(acc);
  });

  // Huruf berdiri putih 2 baris "MASJID / HAJAH YULIANA" di depan kolam refleksi
  const textSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 3.1),
    new THREE.MeshStandardMaterial({
      map: createMasjidMonumentTextTexture(),
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      roughness: 0.35,
    })
  );
  textSign.position.set(-13.2, 1.85, 19.65);
  g.add(textSign);

  // 11. Menara 3 Tingkat dengan Mahkota Kawung & Matahari Muhammadiyah
  const minaret = new THREE.Group();
  minaret.position.set(-16.2, 0, -1.5);

  const mBase = new THREE.Mesh(new THREE.BoxGeometry(4.0, 17.0, 4.0), lightGrayMat);
  mBase.position.y = 8.5;
  mBase.castShadow = true;
  minaret.add(mBase);

  for (let i = 0; i < 6; i++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.34, 4.2), charcoalBandMat);
    band.position.y = 2.2 + i * 2.95;
    minaret.add(band);
  }
  const mKufiZ = new THREE.Mesh(new THREE.BoxGeometry(2.3, 14.5, 4.08), kufiMat);
  mKufiZ.position.y = 9.4;
  minaret.add(mKufiZ);
  const mKufiX = new THREE.Mesh(new THREE.BoxGeometry(4.08, 14.5, 2.3), kufiMat);
  mKufiX.position.y = 9.4;
  minaret.add(mKufiX);

  const mTier2 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.6, 2.7), lightGrayMat);
  mTier2.position.y = 18.8;
  mTier2.castShadow = true;
  minaret.add(mTier2);

  const mTier2Rail = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.55, 2.85), darkSlateMat);
  mTier2Rail.position.y = 20.9;
  minaret.add(mTier2Rail);

  const crownMat = new THREE.MeshStandardMaterial({ map: createMinaretCrownTexture(), roughness: 0.65 });
  const mTier3 = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 4.4, 1.85),
    [crownMat, crownMat, lightGrayMat, darkSlateMat, crownMat, crownMat]
  );
  mTier3.position.y = 22.8;
  mTier3.castShadow = true;
  minaret.add(mTier3);

  const mSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 2.1, 6), steelRailMat);
  mSpire.position.y = 26.0;
  minaret.add(mSpire);

  g.add(minaret);

  return tagZone(g, 'masjid');
}

// ============================================================================
// 6. GERBANG "MU'ALLIMIN SPORT CENTER" (PBR)
// ============================================================================

function createSportCenterSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 768, 128);

  ctx.font = '900 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText("MU'ALLIMIN SPORT CENTER", 384, 68);
  ctx.fillStyle = '#c81e1e';
  ctx.fillText("MU'ALLIMIN SPORT CENTER", 384, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSportCenterGate() {
  const g = new THREE.Group();
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xefe5c2, roughness: 0.82 });
  const greyCapMat = new THREE.MeshStandardMaterial({ color: 0x64696e, roughness: 0.72 });
  const darkUnderMat = new THREE.MeshStandardMaterial({ color: 0x3f4347, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9a4e1e, roughness: 0.65 });
  const slotShadowMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const pavingMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.2, 4.6), pavingMat);
  floor.position.y = 0.1;
  floor.receiveShadow = true;
  g.add(floor);

  [-6.8, 6.8].forEach((sx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 3.6), creamMat);
    wall.position.set(sx, 1.9, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    [-2.1, -0.7, 0.7, 2.1].forEach((lx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.4, 0.24), woodMat);
      strip.position.set(sx + lx, 1.9, 1.88);
      strip.castShadow = true;
      g.add(strip);
    });
  });

  [-2.85, 2.85].forEach((kx) => {
    for (let i = -0.95; i <= 0.95; i += 0.24) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.4, 0.2), woodMat);
      slat.position.set(kx + i, 1.9, 1.82);
      g.add(slat);
    }
  });
  for (let x = -1.75; x <= 1.75; x += 0.24) {
    const topSlat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.2), woodMat);
    topSlat.position.set(x, 3.25, 1.82);
    g.add(topSlat);
  }

  const mainCornice = new THREE.Mesh(
    new THREE.BoxGeometry(20.8, 0.52, 5.2),
    [greyCapMat, greyCapMat, greyCapMat, darkUnderMat, greyCapMat, greyCapMat]
  );
  mainCornice.position.set(0, 3.92, 0.2);
  mainCornice.castShadow = true;
  g.add(mainCornice);

  [-6.8, 6.8].forEach((sx) => {
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.55, 2.6), creamMat);
    upperWing.position.set(sx, 4.95, -0.1);
    upperWing.castShadow = true;
    g.add(upperWing);

    const wingCap = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.24, 2.9), greyCapMat);
    wingCap.position.set(sx, 5.82, -0.1);
    g.add(wingCap);

    [-1.7, 0, 1.7].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 2.68), slotShadowMat);
      win.position.set(sx + wx, 4.95, -0.1);
      g.add(win);
    });
  });

  [-2.5, 2.5].forEach((cx) => {
    const midBlock = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.05, 2.6), creamMat);
    midBlock.position.set(cx, 5.2, -0.1);
    midBlock.castShadow = true;
    g.add(midBlock);
  });
  const midCap = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.28, 3.0), greyCapMat);
  midCap.position.set(0, 6.32, -0.1);
  g.add(midCap);

  [-3.8, 3.8].forEach((bx) => {
    const outerStep = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 2.4), creamMat);
    outerStep.position.set(bx, 6.45, -0.1);
    outerStep.castShadow = true;
    g.add(outerStep);
    const outerCap = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.24, 2.65), greyCapMat);
    outerCap.position.set(bx, 7.85, -0.1);
    g.add(outerCap);
  });

  [-2.1, 2.1].forEach((mx) => {
    const midStep = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.15, 2.4), creamMat);
    midStep.position.set(mx, 7.45, -0.1);
    midStep.castShadow = true;
    g.add(midStep);
    const midStepCap = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 2.65), greyCapMat);
    midStepCap.position.set(mx, 8.62, -0.1);
    g.add(midStepCap);
    [-0.58, 0, 0.58].forEach((sl) => {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.55, 2.48), slotShadowMat);
      slot.position.set(mx + sl, 7.45, -0.1);
      g.add(slot);
    });
  });

  const peakStep = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.25, 2.6), creamMat);
  peakStep.position.set(0, 8.0, -0.05);
  peakStep.castShadow = true;
  g.add(peakStep);
  const peakCap = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.28, 2.88), greyCapMat);
  peakCap.position.set(0, 9.74, -0.05);
  g.add(peakCap);
  [-0.6, 0, 0.6].forEach((sl) => {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.15, 2.68), slotShadowMat);
    slot.position.set(sl, 8.2, -0.05);
    g.add(slot);
  });

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 1.45),
    new THREE.MeshBasicMaterial({
      map: createSportCenterSignTexture(),
      transparent: true,
      side: THREE.DoubleSide,
    })
  );
  sign.position.set(0, 4.78, 1.72);
  g.add(sign);

  return g;
}

// ============================================================================
// 6B. GEDUNG MATH'AM ASLI TERBANGUN (PERSIS FOTO "WhatsApp Image 2026-12-09 at 23.51.36.jpeg"):
//     - Atap pelana simetris metal gelap dengan dinding gable CORRUGATED GREY VERTIKAL
//     - Tulisan 3D EMAS "math'am" + PUTIH "mu'allimin" di tengah gable abu-abu
//     - Jalur kisi-kisi putih horizontal penuh di bawah gable + kaca bingkai hitam + interior hangat!
// ============================================================================

function createCorrugatedMathamGableTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#626870';
  ctx.fillRect(0, 0, 512, 256);

  // Vertical corrugated metal cladding ribs (persis foto 06.47.14!)
  for (let x = 0; x < 512; x += 10) {
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x, 0, 3, 256);
    ctx.fillStyle = 'rgba(15,23,42,0.24)';
    ctx.fillRect(x + 5, 0, 3, 256);
  }

  // Bayangan & teks "math'am" emas + "mu'allimin" putih proporsional agar tidak terpotong segitiga!
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 46px sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillText("math'am", 259, 174);
  ctx.fillStyle = '#facc15';
  ctx.fillText("math'am", 256, 171);

  ctx.font = '800 22px sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillText("mu'allimin", 258, 210);
  ctx.fillStyle = '#ffffff';
  ctx.fillText("mu'allimin", 256, 208);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function create1918FoodcourtSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c5cacf';
  ctx.fillRect(0, 0, 512, 128);

  ctx.font = '900 62px sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillText('1918', 22, 86);
  ctx.fillText('foodcourt', 182, 86);

  ctx.fillStyle = '#eab308';
  ctx.fillText('1918', 18, 82);
  ctx.fillStyle = '#15803d';
  ctx.fillText('foodcourt', 178, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWhiteHorizontalLouverBandTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 512, 64);

  ctx.fillStyle = '#64748b';
  for (let y = 4; y < 64; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }
  ctx.fillStyle = '#9ca3af';
  for (let x = 0; x < 512; x += 64) {
    ctx.fillRect(x, 0, 3, 64);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMathamBuilding(lampMaterials, animatedUpdaters = null) {
  const g = new THREE.Group();
  const w = 13.8;
  const d = 23.5;
  const wallH = 5.0;
  const peakY = 10.2;

  const greyWallMat = new THREE.MeshStandardMaterial({ color: 0xc5cacf, roughness: 0.8 });
  const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.55, metalness: 0.35 });
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.65 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1d2127, roughness: 0.52, metalness: 0.38 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a2634, roughness: 0.14, metalness: 0.65 });
  const beigeTileMat = new THREE.MeshStandardMaterial({ color: 0xd5cec3, roughness: 0.78 });
  const pavingMat = new THREE.MeshStandardMaterial({
    map: createPavingTexture(256, false),
    roughness: 0.85,
  });
  const woodSlatMat = new THREE.MeshStandardMaterial({ color: 0x9a4e26, roughness: 0.7 });
  const woodTableMat = new THREE.MeshStandardMaterial({ color: 0x7c3e1d, roughness: 0.72 });
  const showcaseGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.45,
    roughness: 0.15,
    metalness: 0.3,
  });
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.1, metalness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a6d28, roughness: 0.88 });
  const louverBandMat = new THREE.MeshStandardMaterial({
    map: createWhiteHorizontalLouverBandTexture(),
    roughness: 0.5,
    metalness: 0.25,
  });
  const foodcourtSignMat = new THREE.MeshStandardMaterial({
    map: create1918FoodcourtSignTexture(),
    roughness: 0.75,
  });
  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffd27a,
    emissiveIntensity: 0,
  });
  if (lampMaterials) lampMaterials.push(lampGlobeMat);

  // 1. Pelataran Paving Luas Depan & Samping (menghilangkan rumput di depan Math'am!)
  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(w + 13.5, 0.14, d + 20), pavingMat);
  forecourt.position.set(-1.5, 0.07, 6.5);
  forecourt.receiveShadow = true;
  g.add(forecourt);

  // Teras Keramik Krem Ditinggikan + 3 Anak Tangga di Depan Selatan (persis foto 06.47.15 & 06.47.16!)
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(w + 3.8, 0.42, 8.6), beigeTileMat);
  terrace.position.set(-1.2, 0.21, d / 2 + 4.3);
  terrace.receiveShadow = true;
  g.add(terrace);

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(w + 4.0, 0.14, 0.45), beigeTileMat);
    step.position.set(-1.2, 0.07 + (2 - s) * 0.12, d / 2 + 8.65 + s * 0.42);
    g.add(step);
  }

  // Bak tanaman beton kotak + pohon perdu di sudut barat-daya teras + deretan polybag pohon
  const planterBox = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.82, 2.1), greyWallMat);
  planterBox.position.set(-3.2, 0.42 + 0.41, d / 2 + 7.2);
  planterBox.castShadow = true;
  g.add(planterBox);
  const planterTree = buildTree(0.55);
  planterTree.position.set(-3.2, 0.85, d / 2 + 7.2);
  g.add(planterTree);

  for (let i = 0; i < 4; i++) {
    const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.55, 8), darkMetalMat);
    bag.position.set(-w / 2 - 2.6, 0.42 + 0.28, d / 2 + 1.4 + i * 1.9);
    g.add(bag);
    const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.55, 7, 6), leafMat);
    shrub.position.set(-w / 2 - 2.6, 1.35, d / 2 + 1.4 + i * 1.9);
    shrub.castShadow = true;
    g.add(shrub);
  }

  const y0 = 0.42;

  // Meja & Kursi Panjang Makan Outdoor di Teras Depan Math'am (kayu + rangka besi + piring/gelas + santri duduk makan!)
  const dWoodMat = new THREE.MeshStandardMaterial({ color: 0x9a6234, roughness: 0.72 });
  const dFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.4 });
  const dPlateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const dCupMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 });
  const dSkinMat = new THREE.MeshStandardMaterial({ color: 0xdba979, roughness: 0.72 });
  const dPantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const dShirtCols = [0xf8fafc, 0x2563eb, 0x16a34a, 0xdc2626, 0x7c3aed, 0xf59e0b];

  [
    { x: 2.6, z: d / 2 + 3.6 },
    { x: 2.6, z: d / 2 + 6.4 },
    { x: -6.2, z: d / 2 + 3.8 },
  ].forEach((pos, idx) => {
    const dt = new THREE.Group();
    dt.position.set(pos.x, y0, pos.z);
    // Daun meja panjang + kaki besi
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 0.9), dWoodMat);
    top.position.y = 0.74;
    top.castShadow = true;
    top.receiveShadow = true;
    dt.add(top);
    [-1.4, 1.4].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.78), dFrameMat);
      leg.position.set(lx, 0.36, 0);
      dt.add(leg);
    });
    // 2 Kursi panjang di kedua sisi meja
    [-0.78, 0.78].forEach((bz) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.07, 0.36), dWoodMat);
      bench.position.set(0, 0.44, bz);
      bench.castShadow = true;
      dt.add(bench);
      [-1.3, 1.3].forEach((lx) => {
        const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.3), dFrameMat);
        bLeg.position.set(lx, 0.21, bz);
        dt.add(bLeg);
      });
    });
    // Piring & gelas di atas meja + 3 pengunjung duduk makan
    [-1.0, 0, 1.0].forEach((px, pi) => {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.03, 8), dPlateMat);
      plate.position.set(px, 0.8, pi % 2 === 0 ? -0.2 : 0.2);
      dt.add(plate);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.12, 6), dCupMat);
      cup.position.set(px + 0.2, 0.84, pi % 2 === 0 ? -0.18 : 0.18);
      dt.add(cup);

      if ((idx + pi) % 2 === 0 || pi === 1) {
        const side = pi % 2 === 0 ? -1 : 1;
        const dObj = buildAnimatedSeatedDiner(
          dShirtCols[(idx * 3 + pi) % dShirtCols.length],
          pi % 2 === 0 ? 0x1e293b : 0x334155,
          idx * 7 + pi * 3
        );
        dObj.group.position.set(px, 0.44, side * 0.78);
        dObj.group.rotation.y = side < 0 ? 0 : Math.PI;
        dt.add(dObj.group);
        if (animatedUpdaters) animatedUpdaters.push(dObj.update);
      }
    });
    g.add(dt);
  });

  // 2. Ruang Makan Utama (Interior Terbuka Gelap dengan Meja Makan Kayu + Dinding Samping & Belakang)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.1, d + 0.4), beigeTileMat);
  floor.position.y = y0 + 0.05;
  floor.receiveShadow = true;
  g.add(floor);

  const interiorBox = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.3, wallH - 0.2, d - 0.3),
    new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.92 })
  );
  interiorBox.position.y = y0 + wallH / 2;
  g.add(interiorBox);

  // Dinding samping timur, belakang utara, dan kolom depan
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, wallH, d), greyWallMat);
  eastWall.position.set(w / 2 - 0.15, y0 + wallH / 2, 0);
  eastWall.castShadow = true;
  g.add(eastWall);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, 0.35), greyWallMat);
  backWall.position.set(0, y0 + wallH / 2, -d / 2 + 0.15);
  backWall.castShadow = true;
  g.add(backWall);

  // 3. FASAD DEPAN SELATAN (persis foto 06.47.14!)
  // Pita louver putih horizontal penuh di atas
  const lBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 1.45, 0.22), louverBandMat);
  lBand.position.set(0, y0 + wallH - 0.72, d / 2 + 0.06);
  g.add(lBand);

  // Bagian kiri-tengah: BUKAAN PINTU MASUK BESAR TERBUKA + kanopi datar gelap ber-siku
  const leftPier = new THREE.Mesh(new THREE.BoxGeometry(0.65, wallH - 1.4, 0.4), greyWallMat);
  leftPier.position.set(-w / 2 + 0.32, y0 + (wallH - 1.4) / 2, d / 2);
  g.add(leftPier);
  const midPier = new THREE.Mesh(new THREE.BoxGeometry(0.65, wallH - 1.4, 0.4), greyWallMat);
  midPier.position.set(w * 0.09, y0 + (wallH - 1.4) / 2, d / 2);
  g.add(midPier);

  const entryCanopy = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.14, 1.45), darkMetalMat);
  entryCanopy.position.set(-w * 0.2, y0 + wallH - 1.5, d / 2 + 0.72);
  entryCanopy.castShadow = true;
  g.add(entryCanopy);

  // Meja makan panjang kayu terlihat di dalam bukaan ruang makan!
  for (let row = 0; row < 2; row++) {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.72, 1.0), woodTableMat);
    tbl.position.set(-1.6, y0 + 0.38, d / 2 - 2.2 - row * 2.4);
    g.add(tbl);
  }

  // Bagian kanan: Jendela kaca multi-daun bingkai hitam 6x2 di atas dinding beton abu bawah
  const rightW = w * 0.38;
  const rightX = w * 0.3;
  const rightLowerWall = new THREE.Mesh(new THREE.BoxGeometry(rightW, 1.15, 0.35), greyWallMat);
  rightLowerWall.position.set(rightX, y0 + 0.58, d / 2);
  g.add(rightLowerWall);

  const rightWinGlass = new THREE.Mesh(new THREE.BoxGeometry(rightW - 0.15, 2.35, 0.14), glassMat);
  rightWinGlass.position.set(rightX, y0 + 2.32, d / 2 + 0.02);
  g.add(rightWinGlass);
  // Mullion hitam 6 kolom x 2 baris
  for (let c = 0; c <= 6; c++) {
    const mull = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.38, 0.18), darkMetalMat);
    mull.position.set(rightX - (rightW - 0.15) / 2 + (c * (rightW - 0.15)) / 6, y0 + 2.32, d / 2 + 0.04);
    g.add(mull);
  }
  const hMull = new THREE.Mesh(new THREE.BoxGeometry(rightW - 0.1, 0.06, 0.18), darkMetalMat);
  hMull.position.set(rightX, y0 + 2.32, d / 2 + 0.04);
  g.add(hMull);

  // 3 Tong sampah warna (biru, kuning, merah) di kanan & kiri depan
  [0x2563eb, 0xeab308, 0xdc2626].forEach((cHex, i) => {
    const binR = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.72, 0.42),
      new THREE.MeshStandardMaterial({ color: cHex, roughness: 0.55 })
    );
    binR.position.set(3.2 + i * 0.5, y0 + 0.36, d / 2 + 0.65);
    g.add(binR);

    const binL = binR.clone();
    binL.position.set(-w / 2 - 2.1 + i * 0.5, y0 + 0.36, d / 2 + 0.55);
    g.add(binL);
  });

  // 4. SAYAP BARAT: 1918 FOODCOURT + KIOS UMKM BINAAN + MEJA PIKNIK (persis foto 06.47.10 - 06.47.12!)
  const fcW = 3.6;
  const fcX = -w / 2 - fcW / 2;

  // Dinding ujung selatan foodcourt dengan logo "1918 foodcourt" & cermin bulat perak
  const fcFrontWall = new THREE.Mesh(new THREE.BoxGeometry(fcW, 3.6, 0.32), greyWallMat);
  fcFrontWall.position.set(fcX, y0 + 1.8, d / 2 - 0.1);
  fcFrontWall.castShadow = true;
  g.add(fcFrontWall);

  const fcSign = new THREE.Mesh(new THREE.PlaneGeometry(fcW - 0.25, 0.85), foodcourtSignMat);
  fcSign.position.set(fcX, y0 + 2.88, d / 2 + 0.08);
  g.add(fcSign);

  // 3 lampu sorot kecil hitam di atas logo
  [-1.0, 0, 1.0].forEach((lx) => {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.18), darkMetalMat);
    sp.position.set(fcX + lx, y0 + 3.45, d / 2 + 0.14);
    g.add(sp);
  });

  // Cermin/cakram bulat perak ikonik di bawah logo 1918 foodcourt
  const mirrorDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 24), mirrorMat);
  mirrorDisc.rotation.x = Math.PI / 2;
  mirrorDisc.position.set(fcX, y0 + 1.65, d / 2 + 0.08);
  g.add(mirrorDisc);

  // Atap miring sayap barat + lisplang tirai metal gelombang gelap memanjang
  const fcRoof = new THREE.Mesh(new THREE.BoxGeometry(fcW + 1.0, 0.16, d + 0.6), darkRoofMat);
  fcRoof.position.set(fcX - 0.2, y0 + 3.85, 0);
  fcRoof.rotation.z = 0.22;
  fcRoof.castShadow = true;
  g.add(fcRoof);

  const fcValance = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, d), darkRoofMat);
  fcValance.position.set(-w / 2 - fcW - 0.1, y0 + 3.05, 0);
  g.add(fcValance);

  // 3 Kios UMKM Binaan (meja beton ber-aksen kisi kayu coklat + etalase kaca) & meja piknik kayu
  [-6.5, 0, 6.5].forEach((kz) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.3, 0.24), greyWallMat);
    post.position.set(-w / 2 - fcW, y0 + 1.65, kz + 2.8);
    g.add(post);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 3.2), greyWallMat);
    counter.position.set(-w / 2 - fcW + 0.75, y0 + 0.48, kz);
    g.add(counter);

    const woodFront = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 1.75), woodSlatMat);
    woodFront.position.set(-w / 2 - fcW + 0.16, y0 + 0.46, kz + 0.55);
    g.add(woodFront);

    const showcase = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, 1.55), showcaseGlassMat);
    showcase.position.set(-w / 2 - fcW + 0.72, y0 + 1.52, kz + 0.45);
    g.add(showcase);

    const picnic = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.68, 1.45), woodTableMat);
    picnic.position.set(-w / 2 - fcW + 1.45, y0 + 0.34, kz - 2.6);
    g.add(picnic);
  });

  // 5. Gable Segitiga Bergelombang Abu-Abu + Tulisan "math'am / mu'allimin" Proporsional!
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-w / 2, 0);
  gableShape.lineTo(0, peakY - wallH);
  gableShape.lineTo(w / 2, 0);
  gableShape.closePath();

  const gableGeo = new THREE.ShapeGeometry(gableShape);
  const posAttr = gableGeo.attributes.position;
  const uvs = [];
  for (let i = 0; i < posAttr.count; i++) {
    const u = (posAttr.getX(i) + w / 2) / w;
    const v = posAttr.getY(i) / (peakY - wallH);
    uvs.push(u, v);
  }
  gableGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  const gableMat = new THREE.MeshStandardMaterial({
    map: createCorrugatedMathamGableTexture(),
    roughness: 0.55,
    metalness: 0.3,
    side: THREE.DoubleSide,
  });

  const frontGable = new THREE.Mesh(gableGeo, gableMat);
  frontGable.position.set(0, y0 + wallH, d / 2 + 0.06);
  g.add(frontGable);

  const backGable = new THREE.Mesh(gableGeo, gableMat);
  backGable.position.set(0, y0 + wallH, -d / 2 - 0.06);
  backGable.rotation.y = Math.PI;
  g.add(backGable);

  // Atap Pelana Metal Gelap + Lisplang Abu Terang di Muka Depan
  const halfSpan = w / 2 + 1.35;
  const rise = peakY - wallH + 0.25;
  const slopeLen = Math.hypot(halfSpan, rise);
  const angle = Math.atan2(rise, halfSpan);

  [-1, 1].forEach((side) => {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.28, d + 2.6), darkRoofMat);
    slope.position.set(side * (halfSpan / 2 - 0.15), y0 + wallH + rise / 2, 0);
    slope.rotation.z = -side * angle;
    slope.castShadow = true;
    g.add(slope);

    // Lisplang abu terang depan
    const trim = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.38, 0.14), fasciaMat);
    trim.position.set(side * (halfSpan / 2 - 0.15), y0 + wallH + rise / 2 + 0.04, d / 2 + 1.32);
    trim.rotation.z = -side * angle;
    g.add(trim);
  });

  // 6. Deretan Tiang Lampu/Bendera Bulat Tinggi di Sisi Timur (antara Math'am & Gedung M, persis foto 06.47.17!)
  for (let i = 0; i < 6; i++) {
    const poleH = 6.2 + (i % 3) * 0.9;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, poleH, 8), darkMetalMat);
    pole.position.set(w / 2 + 1.8, y0 + poleH / 2, d / 2 + 3.2 + i * 1.45);
    g.add(pole);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lampGlobeMat);
    globe.position.set(w / 2 + 1.8, y0 + poleH + 0.15, d / 2 + 3.2 + i * 1.45);
    g.add(globe);
  }

  return g;
}

// Tekstur kaca storefront 1918 Mart (kusen putih + strip ikonik merah-kuning-hijau + logo)
function create1918GlassTexture(showLogo = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Kaca gelap hangat (interior toko)
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#273847');
  bg.addColorStop(0.55, '#1e2c38');
  bg.addColorStop(1, '#2b241d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Strip 3 warna khas 1918 Mart (merah, kuning, hijau)
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 128, 512, 11);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 139, 512, 10);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 149, 512, 11);

  if (showLogo) {
    ctx.font = '900 32px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText('1918', 150, 116);
    ctx.fillStyle = '#22c55e';
    ctx.fillText('mart', 234, 116);
  }

  // Bingkai & mullion aluminium PUTIH rapi
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 246);
  ctx.fillStyle = '#f1f5f9';
  for (let i = 1; i < 6; i++) {
    ctx.fillRect((512 / 6) * i - 4, 0, 8, 256);
  }
  ctx.fillRect(0, 178, 512, 7);
  ctx.fillRect(0, 44, 512, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Tekstur dinding timur dengan logo 3D "1918 mart" (persis foto 06.32.43!)
function create1918SignWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f3f1ea';
  ctx.fillRect(0, 0, 512, 192);

  // Bayangan tulisan 3D
  ctx.font = '900 88px sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillText('1918', 48, 122);
  ctx.fillText('mart', 274, 122);

  // "1918" kuning emas + garis merah bawah + "mart" hijau tua
  ctx.fillStyle = '#eab308';
  ctx.fillText('1918', 42, 116);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(118, 128, 132, 14);
  ctx.fillStyle = '#14532d';
  ctx.fillText('mart', 268, 116);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 1918 Mart (Toserba) 2 Lantai + Rumah Dinas Terhubung di Utara + Plaza Nongkrong Selatan
function build1918MartComplex(lampMaterials, animatedUpdaters = null) {
  const g = new THREE.Group();
  const w = 9.4;
  const len = 22.0; // Z: -11 (Utara: Rumah Dinas) s/d +11 (Selatan: 1918 Mart)
  const wallH = 6.2;
  const peakH = 8.9;

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.8 });
  const lightGreyMat = new THREE.MeshStandardMaterial({ color: 0xc5cad0, roughness: 0.78 });
  const darkTileMat = new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.72 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.5, metalness: 0.4 });
  const silverLouverMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.42, metalness: 0.45 });
  const woodOakMat = new THREE.MeshStandardMaterial({ color: 0xb08b63, roughness: 0.68 });
  const woodBenchMat = new THREE.MeshStandardMaterial({ color: 0xa6734e, roughness: 0.72 });
  const blueGlassMat = new THREE.MeshStandardMaterial({ color: 0x243b55, roughness: 0.14, metalness: 0.55 });
  const roofMat = new THREE.MeshStandardMaterial({
    map: createRoofTileTexture('#363c44', '#22262c'),
    roughness: 0.65,
  });
  const glassFrontMat = new THREE.MeshStandardMaterial({
    map: create1918GlassTexture(true),
    roughness: 0.2,
    metalness: 0.35,
  });
  const glassUpperMat = new THREE.MeshStandardMaterial({
    map: create1918GlassTexture(false),
    roughness: 0.2,
    metalness: 0.35,
  });
  const signWallMat = new THREE.MeshStandardMaterial({
    map: create1918SignWallTexture(),
    roughness: 0.75,
  });
  const wireMeshMat = new THREE.MeshStandardMaterial({
    map: createWhiteRailingTexture(),
    transparent: true,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffd27a,
    emissiveIntensity: 0,
  });
  if (lampMaterials) lampMaterials.push(warmGlowMat);

  // 1. Podium & lantai teras gelap sekeliling 1918 Mart
  const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(w + 5.8, 0.38, len + 2.6), darkTileMat);
  baseFloor.position.set(0.6, 0.19, 0.5);
  baseFloor.receiveShadow = true;
  g.add(baseFloor);

  const y0 = 0.38;

  // 2. Badan Utama 2 Lantai Putih (Utara: Rumah Dinas, Selatan: 1918 Mart)
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, len), whiteMat);
  mainBody.position.set(0, y0 + wallH / 2, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  // 3. BAGIAN SELATAN: 1918 MART (Z: 0 s/d +11)
  // Kaca lantai 2 penuh berbingkai putih + strip merah-kuning-hijau (Selatan, Barat, & Timur)
  const southUpper = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 2.35, 0.16), glassUpperMat);
  southUpper.position.set(0, y0 + 4.65, len / 2 + 0.04);
  g.add(southUpper);

  [-1, 1].forEach((side) => {
    const sideUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, len * 0.48), glassUpperMat);
    sideUpper.position.set(side * (w / 2 + 0.04), y0 + 4.65, len * 0.24);
    g.add(sideUpper);
  });

  // Kaca storefront lantai 1 + pintu ganda (Selatan & Barat)
  const southLower = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 2.55, 0.16), glassFrontMat);
  southLower.position.set(-w * 0.14, y0 + 1.38, len / 2 + 0.04);
  g.add(southLower);

  const westLower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.55, len * 0.34), glassFrontMat);
  westLower.position.set(-w / 2 - 0.04, y0 + 1.38, len * 0.29);
  g.add(westLower);

  // Jendela BULAT (porthole) khas 1918 Mart di sisi kanan depan & sisi barat!
  const portholeRingS = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.24, 24), whiteMat);
  portholeRingS.rotation.x = Math.PI / 2;
  portholeRingS.position.set(w * 0.32, y0 + 1.48, len / 2 + 0.02);
  g.add(portholeRingS);
  const portholeGlassS = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.28, 24), blueGlassMat);
  portholeGlassS.rotation.x = Math.PI / 2;
  portholeGlassS.position.set(w * 0.32, y0 + 1.48, len / 2 + 0.04);
  g.add(portholeGlassS);

  const portholeGlassW = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.26, 24), blueGlassMat);
  portholeGlassW.rotation.z = Math.PI / 2;
  portholeGlassW.position.set(-w / 2 - 0.04, y0 + 1.48, len * 0.07);
  g.add(portholeGlassW);

  // Kanopi Pergola Baja Hitam datar membungkus depan selatan & teras barat 1918 Mart
  const frontPergola = new THREE.Mesh(new THREE.BoxGeometry(w + 3.8, 0.14, 3.0), darkMetalMat);
  frontPergola.position.set(-0.6, y0 + 3.15, len / 2 + 1.45);
  frontPergola.castShadow = true;
  g.add(frontPergola);

  const westPergola = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, len * 0.48), darkMetalMat);
  westPergola.position.set(-w / 2 - 1.25, y0 + 3.15, len * 0.24);
  westPergola.castShadow = true;
  g.add(westPergola);

  // Tiang baja hitam tipis + umpak kotak putih penyangga kanopi
  [
    [-w / 2 - 2.3, len / 2 + 2.7],
    [-w / 2 + 0.2, len / 2 + 2.7],
    [w * 0.18, len / 2 + 2.7],
    [w / 2 + 0.9, len / 2 + 2.7],
    [-w / 2 - 2.3, len * 0.24],
    [-w / 2 - 2.3, len * 0.04],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.1, 0.12), darkMetalMat);
    post.position.set(px, y0 + 1.55, pz);
    g.add(post);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.28), whiteMat);
    plinth.position.set(px, y0 + 0.16, pz);
    g.add(plinth);
  });

  // Tangga teras gelap depan selatan 1918 Mart
  const stepS = new THREE.Mesh(new THREE.BoxGeometry(w + 4.0, 0.18, 0.9), darkTileMat);
  stepS.position.set(-0.6, 0.09, len / 2 + 3.15);
  g.add(stepS);

  // 4. DINDING KOLONADE TIMUR + LOGO "1918 mart" + JENDELA BULAT KISI (persis foto 06.32.43!)
  const galX = w / 2 + 2.4;
  // Balok atas kolonade putih panjang
  const galHeader = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.35, len + 2.2), whiteMat);
  galHeader.position.set(galX, y0 + 3.05, 0.4);
  galHeader.castShadow = true;
  g.add(galHeader);

  // Panel dinding sudut tenggara dengan logo "1918 mart" & lubang lingkaran kisi
  const signBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.7, 4.4), whiteMat);
  signBlock.position.set(galX, y0 + 1.85, len / 2 - 0.8);
  signBlock.castShadow = true;
  g.add(signBlock);

  const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.5), signWallMat);
  signPlane.rotation.y = Math.PI / 2;
  signPlane.position.set(galX + 0.2, y0 + 2.95, len / 2 - 0.8);
  g.add(signPlane);

  const eastCircle = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.42, 24), darkMetalMat);
  eastCircle.rotation.z = Math.PI / 2;
  eastCircle.position.set(galX, y0 + 1.15, len / 2 - 0.8);
  g.add(eastCircle);

  // Kolom kolonade timur + pagar kawat putih
  for (let i = 0; i < 6; i++) {
    const cz = len / 2 - 3.6 - i * 3.1;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 0.28), whiteMat);
    col.position.set(galX, y0 + 1.8, cz);
    col.castShadow = true;
    g.add(col);
    if (i < 3) {
      const meshPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.7), wireMeshMat);
      meshPanel.rotation.y = Math.PI / 2;
      meshPanel.position.set(galX, y0 + 0.9, cz - 1.55);
      g.add(meshPanel);
    }
  }

  // 2 Boks kisi louver abu-abu lantai 2 di sisi timur (persis foto 06.32.43(1)!)
  [-3.8, -8.2].forEach((lz) => {
    const lBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 3.2), silverLouverMat);
    lBox.position.set(w / 2 + 0.7, y0 + 4.7, lz);
    lBox.castShadow = true;
    g.add(lBox);
  });

  // 5. BAGIAN UTARA: RUMAH DINAS 2 UNIT KEMBAR TERHUBUNG (Z: -11 s/d 0, menghadap Barat!)
  [-2.6, -7.8].forEach((uz, idx) => {
    // Boks teras beton abu muda menonjol + tangga gelap
    const porchBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.75, 3.4), lightGreyMat);
    porchBox.position.set(-w / 2 - 0.52, y0 + 1.38, uz);
    porchBox.castShadow = true;
    g.add(porchBox);

    const uStep = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 3.4), darkTileMat);
    uStep.position.set(-w / 2 - 0.75, 0.12, uz);
    g.add(uStep);

    // Pintu kayu oak + panel louver perak vertikal di sebelahnya (mirror kiri-kanan!)
    const doorOff = idx === 0 ? 0.72 : -0.72;
    const uDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.15), woodOakMat);
    uDoor.position.set(-w / 2 - 1.05, y0 + 1.18, uz + doorOff);
    g.add(uDoor);

    const uLouver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 1.18), silverLouverMat);
    uLouver.position.set(-w / 2 - 1.1, y0 + 1.24, uz - doorOff);
    g.add(uLouver);

    // Jendela vertikal lantai 2 bingkai putih + kaca biru gelap
    const uWinFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, 1.25), whiteMat);
    uWinFrame.position.set(-w / 2 - 0.04, y0 + 4.75, uz);
    g.add(uWinFrame);
    const uWinGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.9, 1.05), blueGlassMat);
    uWinGlass.position.set(-w / 2 - 0.04, y0 + 4.75, uz);
    g.add(uWinGlass);

    // Unit outdoor AC putih di samping jendela lantai 2
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.55, 0.78), whiteMat);
    ac.position.set(-w / 2 - 0.22, y0 + 4.15, uz + 1.15);
    g.add(ac);
  });

  // 6. ATAP PELANA GELAP + GABLE KACA SEGITIGA IKONIK DI DEPAN SELATAN (persis foto 06.32.40!)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-w / 2, 0);
  gableShape.lineTo(0, peakH - wallH);
  gableShape.lineTo(w / 2, 0);
  gableShape.closePath();

  const gableWallS = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), whiteMat);
  gableWallS.position.set(0, y0 + wallH, len / 2 + 0.02);
  g.add(gableWallS);

  // Kaca segitiga besar di dalam gable selatan
  const glassTri = new THREE.Shape();
  glassTri.moveTo(-w / 2 + 0.7, 0.25);
  glassTri.lineTo(0, peakH - wallH - 0.45);
  glassTri.lineTo(w / 2 - 0.7, 0.25);
  glassTri.closePath();
  const triGlassMesh = new THREE.Mesh(new THREE.ShapeGeometry(glassTri), blueGlassMat);
  triGlassMesh.position.set(0, y0 + wallH, len / 2 + 0.08);
  g.add(triGlassMesh);

  // Gable utara polos putih
  const gableWallN = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), whiteMat);
  gableWallN.rotation.y = Math.PI;
  gableWallN.position.set(0, y0 + wallH, -len / 2 - 0.02);
  g.add(gableWallN);

  // 2 Sisi miring atap pelana genteng metal gelap
  const halfSpan = w / 2 + 0.95;
  const rise = peakH - wallH + 0.2;
  const slopeLen = Math.hypot(halfSpan, rise);
  const angle = Math.atan2(rise, halfSpan);
  [-1, 1].forEach((side) => {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.22, len + 1.6), roofMat);
    slope.position.set(side * (halfSpan / 2 - 0.08), y0 + wallH + rise / 2, 0);
    slope.rotation.z = -side * angle;
    slope.castShadow = true;
    g.add(slope);
  });

  // 7. PLAZA NONGKRONG OUTDOOR SELATAN (Bangku beton bertop keramik kayu + 3 pohon rindang + tong sampah)
  const addBench = (x, z, bw, bd) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.42, bd), lightGreyMat);
    base.position.set(x, 0.21, z);
    base.castShadow = true;
    g.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, 0.1, bd + 0.08), woodBenchMat);
    top.position.set(x, 0.46, z);
    g.add(top);
  };
  addBench(-2.6, len / 2 + 5.6, 4.4, 0.65);
  addBench(-4.5, len / 2 + 4.3, 0.65, 2.4);
  addBench(3.2, len / 2 + 5.4, 3.8, 0.65);
  addBench(3.2, len / 2 + 3.9, 2.4, 0.65);

  // 3 Pohon rindang di plaza depan 1918 Mart
  [[-4.2, len / 2 + 4.8, 1.05], [2.4, len / 2 + 4.6, 1.15], [5.8, len / 2 + 4.4, 0.95]].forEach(([tx, tz, sc]) => {
    const tree = buildTree(sc);
    tree.position.set(tx, 0.1, tz);
    g.add(tree);
  });

  // Tong sampah biru, kuning, merah, hijau
  [0x2563eb, 0xeab308, 0xdc2626, 0x16a34a].forEach((cHex, i) => {
    const bin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.18, 0.7, 10),
      new THREE.MeshStandardMaterial({ color: cHex, roughness: 0.55 })
    );
    bin.position.set(-4.8 + i * 0.52, 0.35, len / 2 + 3.8);
    g.add(bin);
  });

  // 8. Pengunjung Nongkrong Santai di Bangku Rindang Selatan 1918 Mart (9 duduk aktif mengobrol/main HP/ngemil + 2 berdiri ikut nimbrung!)
  const hangoutSeats = [
    { x: -3.5, z: len / 2 + 5.65, rotY: 0.15, top: 0x0ea5e9, bot: 0x1e3a8a, seed: 201 },
    { x: -2.3, z: len / 2 + 5.65, rotY: -0.1, top: 0xec4899, bot: 0x334155, seed: 202 },
    { x: -1.1, z: len / 2 + 5.65, rotY: -0.3, top: 0xf59e0b, bot: 0x1e293b, seed: 203 },
    { x: -4.45, z: len / 2 + 4.5, rotY: Math.PI / 2 - 0.15, top: 0x10b981, bot: 0x475569, seed: 204 },
    { x: 1.9, z: len / 2 + 5.45, rotY: 0.18, top: 0x8b5cf6, bot: 0x1e293b, seed: 205 },
    { x: 3.1, z: len / 2 + 5.45, rotY: 0.0, top: 0xef4444, bot: 0x3f3f46, seed: 206 },
    { x: 4.3, z: len / 2 + 5.45, rotY: -0.22, top: 0xf8fafc, bot: 0x1e3a8a, seed: 207 },
    { x: 2.6, z: len / 2 + 3.85, rotY: Math.PI + 0.15, top: 0x0d9488, bot: 0x292524, seed: 208 },
    { x: 3.8, z: len / 2 + 3.85, rotY: Math.PI - 0.15, top: 0xf97316, bot: 0x1e293b, seed: 209 },
  ];
  hangoutSeats.forEach((hs) => {
    const dObj = buildAnimatedSeatedDiner(hs.top, hs.bot, hs.seed);
    dObj.group.position.set(hs.x, 0.49, hs.z);
    dObj.group.rotation.y = hs.rotY;
    g.add(dObj.group);
    if (animatedUpdaters) animatedUpdaters.push(dObj.update);
  });

  // 2 Teman berdiri ikut mengobrol & melambai santai di depan bangku nongkrong
  [
    { x: -1.8, z: len / 2 + 7.1, rotY: Math.PI + 0.2, top: 0x3b82f6, bot: 0x78716c, cap: 0x1e3a8a, ph: 0.6 },
    { x: 3.5, z: len / 2 + 6.95, rotY: Math.PI - 0.18, top: 0x86efac, bot: 0x14532d, cap: 0x166534, ph: 2.4 },
  ].forEach((st) => {
    const buddy = createPerson(st.top, st.bot, st.cap);
    buddy.position.set(st.x, 0.1, st.z);
    buddy.rotation.y = st.rotY;
    g.add(buddy);
    if (animatedUpdaters) {
      animatedUpdaters.push((time) => {
        buddy.rotation.y = st.rotY + Math.sin(time * 1.5 + st.ph) * 0.22;
        buddy.userData.leftArm.rotation.x = -0.5 + Math.sin(time * 3.8 + st.ph) * 0.28;
        buddy.userData.rightArm.rotation.x = -0.65 - Math.sin(time * 3.2 + st.ph) * 0.3;
      });
    }
  });

  return g;
}

// ============================================================================
// 7. RUSUN ASRAMA A, B, & BOX-POD BARAT (PBR + Bendera Merah Putih + Kisi Kuning!)
// ============================================================================

function buildRusunAsramaBlock(length = 40, depth = 13) {
  const g = new THREE.Group();
  const floors = 4;
  const fh = 3.1;
  const totalH = floors * fh;

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f2f4, roughness: 0.78 });
  const warmWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe9ebee, roughness: 0.8 });
  const groundGreyMat = new THREE.MeshStandardMaterial({ color: 0x6f7780, roughness: 0.84 });
  const colGreyMat = new THREE.MeshStandardMaterial({ color: 0xc8cdd4, roughness: 0.78 });
  const pastelYellowMat = new THREE.MeshStandardMaterial({ color: 0xf2c95c, roughness: 0.68 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.55, metalness: 0.4 });
  const winWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x182634, roughness: 0.14, metalness: 0.6 });
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x1f4d3a, roughness: 0.55, metalness: 0.3 });
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xfff7d6,
    emissive: 0xffd57a,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const blackRailMat = new THREE.MeshStandardMaterial({
    map: createBlackRailingTexture(),
    transparent: true,
    roughness: 0.38,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  const glassBlockMat = new THREE.MeshStandardMaterial({
    map: createGlassBlockRosterTexture(),
    roughness: 0.48,
    metalness: 0.12,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: createRoofTileTexture('#3a3e44', '#23262b'),
    roughness: 0.72,
  });
  const monitorRoofMat = new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.62, metalness: 0.2 });

  // Plint beton dasar & teras keliling
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(length + 1.6, 0.36, depth + 1.8),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 })
  );
  plinth.position.y = 0.18;
  plinth.receiveShadow = true;
  g.add(plinth);

  const yOffset = 0.36;

  // Inti Lantai 1 (abu-abu beton) & Lantai 2-4 (putih bersih)
  const groundCore = new THREE.Mesh(new THREE.BoxGeometry(length, fh, depth), groundGreyMat);
  groundCore.position.y = yOffset + fh / 2;
  groundCore.castShadow = true;
  groundCore.receiveShadow = true;
  g.add(groundCore);

  const upperCore = new THREE.Mesh(new THREE.BoxGeometry(length, fh * 3, depth), whiteMat);
  upperCore.position.y = yOffset + fh + (fh * 3) / 2;
  upperCore.castShadow = true;
  upperCore.receiveShadow = true;
  g.add(upperCore);

  // Lis beton horizontal tiap lantai
  for (let f = 1; f <= floors; f++) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(length + 0.32, 0.24, depth + 0.32), colGreyMat);
    beam.position.y = yOffset + f * fh - 0.1;
    g.add(beam);
  }

  // Helper: jendela kusen putih khas Asrama A
  const addWhiteWindow = (x, y, z, w, h, side) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), winWhiteMat);
    frame.position.set(x, y, z);
    g.add(frame);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, h - 0.16, 0.14), glassMat);
    pane.position.set(x, y, z);
    g.add(pane);
    const panes = w > 2.6 ? 4 : 3;
    for (let p = 1; p < panes; p++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.16), winWhiteMat);
      m.position.set(x - w / 2 + (w / panes) * p, y, z);
      g.add(m);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.16), winWhiteMat);
    bar.position.set(x, y + h * 0.22, z);
    g.add(bar);
  };

  // Tata letak 9 segmen: [End-L, Y, W, Y, Center, Y, W, Y, End-R] persis foto asli!
  const endBayW = 3.2;
  const centerW = 4.6;
  const sideSpan = (length - endBayW * 2 - centerW) / 2;
  const bayW = sideSpan / 3;

  [-1, 1].forEach((side) => {
    const fz = side * (depth / 2);

    // 1. Segmen Ujung Kiri & Kanan (dinding masif + jendela glass-block horizontal + topi-topi beton!)
    [-1, 1].forEach((dir) => {
      const ex = dir * (length / 2 - endBayW / 2);
      for (let f = 0; f < floors; f++) {
        const wy = yOffset + f * fh + fh * 0.62;
        const gb = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 0.12), glassBlockMat);
        gb.position.set(ex, wy, fz + side * 0.04);
        g.add(gb);

        const hood = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.1, 0.42), warmWhiteMat);
        hood.position.set(ex, wy + 0.42, fz + side * 0.2);
        hood.castShadow = true;
        g.add(hood);
      }
    });

    // 2. 3 Bay Balkon Kiri & 3 Bay Balkon Kanan: Kuning (luar) -> Putih (tengah) -> Kuning (dalam)
    [-1, 1].forEach((dir) => {
      for (let b = 0; b < 3; b++) {
        const bx = dir * (centerW / 2 + bayW * (b + 0.5));
        const isYellow = b !== 1; // b=0 (dalam) kuning, b=1 (tengah) putih, b=2 (luar) kuning

        // Lantai 1: jendela kusen putih + teras pagar hitam rendah
        addWhiteWindow(bx, yOffset + 1.55, fz + side * 0.04, bayW - 0.85, 1.55, side);
        if (b === 2) {
          const gRail = new THREE.Mesh(new THREE.PlaneGeometry(bayW - 0.7, 0.95), blackRailMat);
          gRail.position.set(bx, yOffset + 0.55, fz + side * 0.65);
          g.add(gRail);
        }

        // Lantai 2, 3, 4: Balkon menonjol + pagar besi vertikal gelap + jendela kusen putih
        for (let f = 1; f < floors; f++) {
          const y = yOffset + f * fh;
          const bz = fz + side * 0.75;

          const bSlab = new THREE.Mesh(
            new THREE.BoxGeometry(bayW - 0.45, 0.62, 1.5),
            isYellow ? pastelYellowMat : whiteMat
          );
          bSlab.position.set(bx, y + 0.34, bz);
          bSlab.castShadow = true;
          g.add(bSlab);

          // Pagar besi vertikal gelap depan & samping
          const fRail = new THREE.Mesh(new THREE.PlaneGeometry(bayW - 0.55, 1.02), blackRailMat);
          fRail.position.set(bx, y + 1.14, bz + side * 0.72);
          g.add(fRail);
          [-1, 1].forEach((rs) => {
            const sRail = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.02), blackRailMat);
            sRail.rotation.y = Math.PI / 2;
            sRail.position.set(bx + rs * ((bayW - 0.55) / 2), y + 1.14, bz);
            g.add(sRail);
          });

          // Jendela kusen putih di belakang balkon
          addWhiteWindow(bx, y + 1.65, fz + side * 0.04, bayW - 0.75, 1.48, side);

          // Topi-topi tipis beton putih di atas lantai 4
          if (f === floors - 1) {
            const topHood = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.4, 0.12, 1.1), warmWhiteMat);
            topHood.position.set(bx, y + fh - 0.12, fz + side * 0.55);
            g.add(topHood);
          }
        }
      }
    });

    // Pilaster kolom vertikal abu-abu tipis pembatas antar bay
    [
      -length / 2 + 0.2,
      -length / 2 + endBayW,
      -centerW / 2 - bayW,
      -centerW / 2 - bayW * 2,
      centerW / 2 + bayW,
      centerW / 2 + bayW * 2,
      length / 2 - endBayW,
      length / 2 - 0.2,
    ].forEach((px) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, totalH, 0.38), colGreyMat);
      pil.position.set(px, yOffset + totalH / 2, fz + side * 0.12);
      g.add(pil);
    });
  });

  // 3. Dinding Ujung Pendek (Barat & Timur): 2 jendela glass-block horizontal + topi-topi per lantai!
  [-1, 1].forEach((endSide) => {
    const ex = endSide * (length / 2);
    for (let f = 0; f < floors; f++) {
      const wy = yOffset + f * fh + fh * 0.62;
      [-depth * 0.24, depth * 0.24].forEach((wz) => {
        const gb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 2.35), glassBlockMat);
        gb.position.set(ex + endSide * 0.04, wy, wz);
        g.add(gb);

        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 2.65), warmWhiteMat);
        hood.position.set(ex + endSide * 0.22, wy + 0.42, wz);
        hood.castShadow = true;
        g.add(hood);
      });
    }
  });

  // 4. Paviliun Tengah Terbuka (2 Kolom Tinggi + Balkon Terbuka Lt.2-4 + Kanopi Putih + Tangga & Ramp + Lampu Taman)
  const porticoZ = depth / 2 + 1.35;
  [-centerW * 0.44, centerW * 0.44].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, totalH + 0.4, 0.42), colGreyMat);
    col.position.set(cx, yOffset + (totalH + 0.4) / 2, porticoZ);
    col.castShadow = true;
    g.add(col);
  });

  // Balkon terbuka lantai 2-4 di dalam paviliun tengah
  for (let f = 1; f < floors; f++) {
    const y = yOffset + f * fh;
    const midSlab = new THREE.Mesh(new THREE.BoxGeometry(centerW + 0.4, 0.26, 1.8), whiteMat);
    midSlab.position.set(0, y + 0.13, depth / 2 + 0.82);
    midSlab.castShadow = true;
    g.add(midSlab);

    const midRail = new THREE.Mesh(new THREE.PlaneGeometry(centerW - 0.3, 1.0), blackRailMat);
    midRail.position.set(0, y + 0.85, porticoZ);
    g.add(midRail);
  }

  // Kanopi dak beton PUTIH menonjol di atas lobi lantai 1 (persis foto 06.25.55(1)!)
  const entryCanopy = new THREE.Mesh(new THREE.BoxGeometry(centerW + 2.2, 0.24, 2.45), whiteMat);
  entryCanopy.position.set(0, yOffset + fh + 0.04, depth / 2 + 1.15);
  entryCanopy.castShadow = true;
  g.add(entryCanopy);

  // Teras lobi bertangga 3 anak tangga + ramp kiri ber-railing hitam + jendela putih lebar lobi
  const lobbyPorch = new THREE.Mesh(new THREE.BoxGeometry(centerW + 1.4, 0.42, 2.1), warmWhiteMat);
  lobbyPorch.position.set(0, yOffset + 0.21, depth / 2 + 1.0);
  g.add(lobbyPorch);
  const lobbyStep = new THREE.Mesh(new THREE.BoxGeometry(centerW + 1.2, 0.2, 0.55), warmWhiteMat);
  lobbyStep.position.set(0, yOffset + 0.1, depth / 2 + 2.25);
  g.add(lobbyStep);

  const rampRail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 0.06), darkMetalMat);
  rampRail.position.set(-centerW * 0.72, yOffset + 0.58, depth / 2 + 1.45);
  rampRail.rotation.z = 0.18;
  g.add(rampRail);

  addWhiteWindow(0, yOffset + 1.65, depth / 2 + 0.04, centerW - 0.6, 2.15, 1);

  // Pedimen atap segitiga tengah + logo kotak PUPR gelap
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-centerW * 0.68, 0);
  pedShape.lineTo(0, 1.75);
  pedShape.lineTo(centerW * 0.68, 0);
  pedShape.closePath();
  const pediment = new THREE.Mesh(
    new THREE.ExtrudeGeometry(pedShape, { depth: 2.3, bevelEnabled: false }),
    whiteMat
  );
  pediment.position.set(0, yOffset + totalH + 0.12, depth / 2 - 0.55);
  pediment.castShadow = true;
  g.add(pediment);

  const puprBadge = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.14), darkMetalMat);
  puprBadge.position.set(0, yOffset + totalH + 0.78, depth / 2 + 1.8);
  g.add(puprBadge);

  // 3 Lampu taman klasik bertiang hijau di depan Asrama A + 3 tempat sampah warna (hijau, kuning, merah)
  [-6.8, -1.9, 4.6].forEach((lx) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 2.65, 8), lampPostMat);
    pole.position.set(lx, yOffset + 1.32, depth / 2 + 2.55);
    g.add(pole);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.11, 0.36, 6), lampHeadMat);
    lantern.position.set(lx, yOffset + 2.75, depth / 2 + 2.55);
    g.add(lantern);
  });

  [0x16a34a, 0xeab308, 0xdc2626].forEach((colHex, idx) => {
    const bin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.17, 0.68, 10),
      new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.55 })
    );
    bin.position.set(4.1 + idx * 0.46, yOffset + 0.34, depth / 2 + 1.9);
    g.add(bin);
  });

  // 5. Atap Limasan Gelap + Monitor/Bubungan Atas Putih-Perak (persis tampak satelit!)
  const eave = new THREE.Mesh(new THREE.BoxGeometry(length + 1.6, 0.24, depth + 1.6), whiteMat);
  eave.position.y = yOffset + totalH + 0.12;
  g.add(eave);

  const roof = createHippedRoof(length + 1.4, depth + 1.4, 3.0, 1.4, roofMat);
  roof.position.y = yOffset + totalH + 0.22;
  g.add(roof);

  const monitorRoof = new THREE.Mesh(new THREE.BoxGeometry(length - 4.8, 0.35, depth * 0.46), monitorRoofMat);
  monitorRoof.position.y = yOffset + totalH + 3.1;
  monitorRoof.castShadow = true;
  g.add(monitorRoof);

  return g;
}

function buildAsramaBoxPodBlock(length = 36, depth = 11.8, variant = 'D') {
  const isAsramaC = variant === 'C';
  const g = new THREE.Group();
  const floors = 4;
  const fh = 3.15;
  const totalH = floors * fh;

  // Material akurat sesuai foto asli Asrama C & Asrama D
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1eee7, roughness: 0.8 });
  const groundGreyMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.82 });
  const midGreyMat = new THREE.MeshStandardMaterial({ color: 0x7b8188, roughness: 0.78 });
  const charcoalFrameMat = new THREE.MeshStandardMaterial({ color: 0x454b52, roughness: 0.72 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.55, metalness: 0.35 });
  const winFrameMat = isAsramaC
    ? new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.25 })
    : darkMetalMat;
  const seamLineMat = new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.85 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf0c419, roughness: 0.62 });
  const windowGlassMat = new THREE.MeshStandardMaterial({ color: 0x1a2836, roughness: 0.14, metalness: 0.62 });
  const pipeGreyMat = new THREE.MeshStandardMaterial({ color: 0x5c636b, roughness: 0.62, metalness: 0.15 });
  const concreteCurbMat = new THREE.MeshStandardMaterial({ color: 0xc5c9ce, roughness: 0.85 });
  const tiledPlinthMat = new THREE.MeshStandardMaterial({ color: 0xd8d5ce, roughness: 0.72 });
  const grassStripMat = new THREE.MeshStandardMaterial({ color: 0x4c7036, roughness: 0.92 });
  const bushLeafMat = new THREE.MeshStandardMaterial({ color: 0x3a6b28, roughness: 0.88 });
  const bushRedTipMat = new THREE.MeshStandardMaterial({ color: 0xa63a28, roughness: 0.85 });
  const coneOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 });
  const woodDoorMat = new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.72 });
  const woodAccentMat = new THREE.MeshStandardMaterial({ color: 0x8a4b24, roughness: 0.65 });
  const warmLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff7d6,
    emissive: 0xffd57a,
    emissiveIntensity: 0.95,
    roughness: 0.3,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: createRoofTileTexture('#374151', '#1f2937'),
    roughness: 0.68,
  });
  const rosterTex = createYellowLatticeTexture();
  const rosterMat = new THREE.MeshStandardMaterial({
    map: rosterTex,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const podRailMat = isAsramaC
    ? new THREE.MeshStandardMaterial({
        map: createBlackFramedLatticeTexture(),
        roughness: 0.62,
        side: THREE.DoubleSide,
      })
    : rosterMat;
  const glassBlockMat = new THREE.MeshStandardMaterial({
    map: createGlassBlockRosterTexture(),
    roughness: 0.45,
    metalness: 0.15,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    map: createAsramaFlagTexture(),
    roughness: 0.86,
    side: THREE.DoubleSide,
  });

  // 1. Paving block walkway depan & sekeliling + strip taman rumput + kanstin beton
  const paving = new THREE.Mesh(
    new THREE.BoxGeometry(length + 3.6, 0.24, depth + 6.4),
    new THREE.MeshStandardMaterial({ map: createPavingTexture(256, false), roughness: 0.84 })
  );
  paving.position.set(0, 0.12, 0.9);
  paving.receiveShadow = true;
  g.add(paving);

  const yOffset = 0.24;

  // Strip rumput & kanstin di sisi depan (Asrama C punya bangku plint keramik rendah!)
  [-1, 1].forEach((dir) => {
    const stripW = length * 0.34;
    const sx = dir * (length * 0.5 - stripW * 0.5 - 0.3);
    if (isAsramaC) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(stripW - 0.4, 0.42, 0.7), tiledPlinthMat);
      plinth.position.set(sx, yOffset + 0.21, depth / 2 + 0.36);
      plinth.receiveShadow = true;
      g.add(plinth);
      const grass = new THREE.Mesh(new THREE.BoxGeometry(stripW - 1.2, 0.06, 0.9), grassStripMat);
      grass.position.set(sx, yOffset + 0.03, depth / 2 + 1.15);
      g.add(grass);
    } else {
      const grass = new THREE.Mesh(new THREE.BoxGeometry(stripW, 0.08, 1.5), grassStripMat);
      grass.position.set(sx, yOffset + 0.04, depth / 2 + 0.78);
      grass.receiveShadow = true;
      g.add(grass);

      const curb = new THREE.Mesh(new THREE.BoxGeometry(stripW + 0.1, 0.12, 0.28), concreteCurbMat);
      curb.position.set(sx, yOffset + 0.06, depth / 2 + 1.6);
      g.add(curb);

      [-0.35, 0.15, 0.42].forEach((t, idx) => {
        const bush = new THREE.Group();
        const foliage = new THREE.Mesh(
          new THREE.ConeGeometry(0.32 + (idx % 2) * 0.08, 0.95 + (idx % 2) * 0.25, 6),
          idx === 1 ? bushRedTipMat : bushLeafMat
        );
        foliage.position.y = 0.5;
        foliage.castShadow = true;
        bush.add(foliage);
        bush.position.set(sx + t * stripW, yOffset + 0.08, depth / 2 + 0.85);
        g.add(bush);
      });
    }
  });

  // 2. Struktur inti Lantai 1 (abu-abu beton muda) & Lantai 2-4 (putih gading)
  const groundCore = new THREE.Mesh(new THREE.BoxGeometry(length, fh, depth), groundGreyMat);
  groundCore.position.y = yOffset + fh / 2;
  groundCore.castShadow = true;
  groundCore.receiveShadow = true;
  g.add(groundCore);

  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(length, fh * 3, depth), whiteMat);
  upperBody.position.y = yOffset + fh + (fh * 3) / 2;
  upperBody.castShadow = true;
  upperBody.receiveShadow = true;
  g.add(upperBody);

  // Garis tali air (reveal groove) tipis gelap per lantai & dasar lantai 1
  [0.28, fh, fh * 2, fh * 3].forEach((gy) => {
    const groove = new THREE.Mesh(new THREE.BoxGeometry(length + 0.06, 0.06, depth + 0.06), seamLineMat);
    groove.position.y = yOffset + gy;
    g.add(groove);
  });

  // Helper: 3-pane awning window dengan bingkai hitam, topi-topi beton abu, & daun jendela agak terbuka
  const addAwningWindow = (x, y, z, w, h, side, openLeaf = true) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);

    // Bingkai luar (putih untuk Asrama C, hitam untuk Asrama D)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), winFrameMat);
    wg.add(frame);

    // Kaca gelap
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, h - 0.14, 0.16), windowGlassMat);
    wg.add(glass);

    // Pembagi mullion vertikal (3 daun jendela)
    const panes = w > 2.6 ? 4 : 3;
    for (let p = 1; p < panes; p++) {
      const mx = -w / 2 + (w / panes) * p;
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.18), winFrameMat);
      mull.position.x = mx;
      wg.add(mull);
    }
    // Mullion atas (bovenlight)
    const topMull = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.18), winFrameMat);
    topMull.position.y = h * 0.24;
    wg.add(topMull);

    // Daun jendela jungkit terbuka sedikit (ciri khas foto asrama!)
    if (openLeaf) {
      const leafW = (w - 0.2) / panes - 0.06;
      const leafH = h * 0.66;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.06), winFrameMat);
      leaf.position.set(-w / 2 + leafW * 0.65, -h * 0.1, side * 0.22);
      leaf.rotation.x = -side * 0.36;
      wg.add(leaf);
    }

    // Topi-topi beton abu-abu tipis di atas jendela
    const hood = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.1, 0.42), midGreyMat);
    hood.position.set(0, h / 2 + 0.07, side * 0.18);
    hood.castShadow = true;
    wg.add(hood);

    g.add(wg);
  };

  // Helper: Protruding Box-Pod (single atau double bay) persis foto asli!
  const addBoxPod = ({ x, y, side, isDouble = true, hasFlag = false, hasCrest = false, isGround = false }) => {
    const pw = isDouble ? 3.9 : 1.95;
    const ph = isGround ? 2.65 : 2.48;
    const pd = 0.96;
    const bz = side * (depth / 2 + pd * 0.46);
    const pod = new THREE.Group();
    pod.position.set(x, y, bz);

    // Bingkai luar abu-abu gelap tebal (atas, bawah, kiri, kanan)
    const rimT = 0.2;
    const topRim = new THREE.Mesh(new THREE.BoxGeometry(pw, rimT, pd), charcoalFrameMat);
    topRim.position.y = ph / 2 - rimT / 2;
    topRim.castShadow = true;
    pod.add(topRim);

    const botRim = new THREE.Mesh(new THREE.BoxGeometry(pw, rimT, pd), charcoalFrameMat);
    botRim.position.y = -ph / 2 + rimT / 2;
    botRim.castShadow = true;
    pod.add(botRim);

    [-pw / 2 + rimT / 2, pw / 2 - rimT / 2].forEach((vx) => {
      const sideRim = new THREE.Mesh(new THREE.BoxGeometry(rimT, ph, pd), charcoalFrameMat);
      sideRim.position.x = vx;
      sideRim.castShadow = true;
      pod.add(sideRim);
    });

    // Dinding dalam boks warna KUNING CERAH (samping kiri, kanan, lantai, plafon, & sekat tengah)
    const innerH = ph - rimT * 2;
    const innerW = pw - rimT * 2;
    const innerD = pd - 0.14;

    const yellowFloor = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.06, innerD), yellowMat);
    yellowFloor.position.set(0, -innerH / 2 + 0.03, -side * 0.04);
    pod.add(yellowFloor);

    const yellowCeil = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.06, innerD), yellowMat);
    yellowCeil.position.set(0, innerH / 2 - 0.03, -side * 0.04);
    pod.add(yellowCeil);

    [-innerW / 2 + 0.04, innerW / 2 - 0.04].forEach((vx) => {
      const ySide = new THREE.Mesh(new THREE.BoxGeometry(0.08, innerH, innerD), yellowMat);
      ySide.position.set(vx, 0, -side * 0.04);
      pod.add(ySide);
    });

    if (isDouble) {
      // Sekat vertikal tengah kuning + lis depan abu gelap
      const midDiv = new THREE.Mesh(new THREE.BoxGeometry(0.24, innerH, innerD - 0.04), yellowMat);
      midDiv.position.set(0, 0, -side * 0.06);
      pod.add(midDiv);
      const midFace = new THREE.Mesh(new THREE.BoxGeometry(0.18, innerH, 0.06), charcoalFrameMat);
      midFace.position.set(0, 0, side * (pd / 2 - 0.08));
      pod.add(midFace);
    }

    // Bagian belakang boks: Jendela bingkai hitam di atas + Roster beton putih kotak-kotak di bawah
    const bayCount = isDouble ? 2 : 1;
    const bayW = (innerW - (isDouble ? 0.32 : 0.12)) / bayCount;
    for (let b = 0; b < bayCount; b++) {
      const bx = isDouble ? (b === 0 ? -bayW / 2 - 0.14 : bayW / 2 + 0.14) : 0;

      // Jendela atas (bingkai putih Asrama C / hitam Asrama D)
      const winH = innerH * 0.54;
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.08, winH, 0.12), winFrameMat);
      winFrame.position.set(bx, innerH * 0.21, -side * (pd / 2 - 0.12));
      pod.add(winFrame);

      const winGlass = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.2, winH - 0.14, 0.14), windowGlassMat);
      winGlass.position.set(bx, innerH * 0.21, -side * (pd / 2 - 0.12));
      pod.add(winGlass);

      // Kisi/Roster setengah bawah (bingkai besi hitam Asrama C / roster putih Asrama D)
      const rosterH = innerH * 0.42;
      const rosterPanel = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.08, rosterH, 0.12), podRailMat);
      rosterPanel.position.set(bx, -innerH * 0.27, -side * (pd / 2 - 0.14));
      pod.add(rosterPanel);

      // Lampu bohlam plafon kecil hangat di dalam boks
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), warmLampMat);
      bulb.position.set(bx, innerH / 2 - 0.1, side * 0.08);
      pod.add(bulb);
    }

    // Bendera Merah Putih besar di boks tengah antara lantai 2 & 3 (persis foto 05.45.42 - 05.45.44!)
    if (hasFlag) {
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(pw + 0.12, 1.55), flagMat);
      flag.position.set(0, ph / 2 - 0.05, side * (pd / 2 + 0.06));
      pod.add(flag);
    }

    // Plakat lambang putih di tengah boks lantai 3 tepat di atas bendera
    if (hasCrest) {
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.68, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
      );
      plaque.position.set(0, -0.18, side * (pd / 2 + 0.05));
      pod.add(plaque);
      const emblem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 })
      );
      emblem.rotation.x = Math.PI / 2;
      emblem.position.set(0, -0.15, side * (pd / 2 + 0.1));
      pod.add(emblem);
    }

    g.add(pod);
  };

  // 3. Lobi Utama & Kanopi Datar Hitam + 4 Pilar Beton Abu + Ramp Difabel (Sisi Depan side = 1)
  const canopyW = Math.min(13.2, length * 0.37);
  const canopyD = 2.6;
  const canopyY = yOffset + fh + 0.02;

  // Teras lobi ditinggikan + anak tangga + ramp kanan + bangku beton kiri
  const porch = new THREE.Mesh(new THREE.BoxGeometry(canopyW + 0.4, 0.34, canopyD + 0.1), concreteCurbMat);
  porch.position.set(0, yOffset + 0.17, depth / 2 + canopyD * 0.5);
  porch.receiveShadow = true;
  g.add(porch);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.17, 0.5), concreteCurbMat);
  step1.position.set(0, yOffset + 0.085, depth / 2 + canopyD + 0.22);
  g.add(step1);

  // Ramp difabel di kanan lobi
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 1.05), concreteCurbMat);
  ramp.position.set(canopyW * 0.28, yOffset + 0.16, depth / 2 + canopyD - 0.35);
  ramp.rotation.z = -0.075;
  g.add(ramp);

  // Bangku beton teras di kiri lobi
  const bench = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.44, 0.72), concreteCurbMat);
  bench.position.set(-canopyW * 0.28, yOffset + 0.56, depth / 2 + 0.4);
  g.add(bench);

  // Atap kanopi datar corrugated hitam/charcoal + rangka balok besi
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(canopyW + 0.6, 0.14, canopyD + 0.4), darkMetalMat);
  canopyRoof.position.set(0, canopyY, depth / 2 + canopyD * 0.52);
  canopyRoof.castShadow = true;
  g.add(canopyRoof);

  // 4 Pilar beton abu-abu chunky dengan alur horizontal, tiang besi atas, & lampu dinding oval
  const pillarXs = [-canopyW * 0.44, -canopyW * 0.16, canopyW * 0.16, canopyW * 0.44];
  pillarXs.forEach((px) => {
    const pilH = fh - 0.55;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.68, pilH, 0.56), groundGreyMat);
    pil.position.set(px, yOffset + 0.34 + pilH / 2, depth / 2 + canopyD - 0.34);
    pil.castShadow = true;
    g.add(pil);

    // Alur hitam atas & bawah pada pilar
    [pilH - 0.38, 0.32].forEach((gy) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.58), seamLineMat);
      band.position.set(px, yOffset + 0.34 + gy, depth / 2 + canopyD - 0.34);
      g.add(band);
    });

    // Tiang baja hitam penyangga kanopi di atas pilar
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), darkMetalMat);
    strut.position.set(px, canopyY - 0.24, depth / 2 + canopyD - 0.34);
    g.add(strut);

    // Lampu dinding oval hangat di muka depan pilar
    const sconce = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 4, 8), warmLampMat);
    sconce.position.set(px, yOffset + 2.05, depth / 2 + canopyD - 0.03);
    g.add(sconce);
  });

  // Pintu kaca ganda lobi + kaca samping di lantai 1 tengah
  const lobbyDoor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.45, 0.18), winFrameMat);
  lobbyDoor.position.set(0, yOffset + 0.34 + 1.22, depth / 2 + 0.02);
  g.add(lobbyDoor);
  const lobbyOpen = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 2.25, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x0c1015, roughness: 0.9 })
  );
  lobbyOpen.position.set(0, yOffset + 0.34 + 1.15, depth / 2 + 0.03);
  g.add(lobbyOpen);

  // Aksen 2 kolom vertikal kayu coklat di kiri-kanan pintu lobi (khas Asrama C!)
  if (isAsramaC) {
    [-1.92, 1.92].forEach((wx) => {
      const woodCol = new THREE.Mesh(new THREE.BoxGeometry(0.26, fh - 0.1, 0.26), woodAccentMat);
      woodCol.position.set(wx, yOffset + fh / 2, depth / 2 + 0.14);
      g.add(woodCol);
    });
    // Railing besi hitam di ramp kanan Asrama C
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.72, 0.06), darkMetalMat);
    rail.position.set(canopyW * 0.32, yOffset + 0.56, depth / 2 + canopyD - 0.95);
    g.add(rail);
  }

  // Jendela lobi kiri & kanan pintu
  addAwningWindow(-canopyW * 0.29, yOffset + 1.85, depth / 2 + 0.03, 3.1, 1.32, 1, false);
  addAwningWindow(canopyW * 0.29, yOffset + 1.85, depth / 2 + 0.03, 3.1, 1.32, 1, true);

  // 2 Kerucut oranye (safety cone) kecil di dekat pilar teras (Asrama D)
  if (!isAsramaC) {
    [-canopyW * 0.48, canopyW * 0.48].forEach((cx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.56, 8), coneOrangeMat);
      cone.position.set(cx, yOffset + 0.28, depth / 2 + canopyD + 0.38);
      g.add(cone);
    });
  }

  // 4. Tata Letak Fasad Depan & Belakang (Lantai 1 - 4) — Ritme Box-Pod & Jendela Asli
  const endOffset = length / 2 - 1.35;
  const outerPodX = length * 0.335;
  const innerPodX = length * 0.175;

  [-1, 1].forEach((side) => {
    // Kolom sudut ujung kiri & kanan: strip abu gelap + glass-block roster + pipa talang air hujan
    [-1, 1].forEach((endDir) => {
      const colX = endDir * endOffset;
      const darkStrip = new THREE.Mesh(new THREE.BoxGeometry(1.15, totalH, 0.08), charcoalFrameMat);
      darkStrip.position.set(colX, yOffset + totalH / 2, side * (depth / 2 + 0.02));
      g.add(darkStrip);

      for (let f = 1; f <= 3; f++) {
        const wy = yOffset + f * fh + fh * 0.46;
        const gb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.48, 0.1), glassBlockMat);
        gb.position.set(colX, wy, side * (depth / 2 + 0.04));
        g.add(gb);

        const hood = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.09, 0.38), midGreyMat);
        hood.position.set(colX, wy + 0.78, side * (depth / 2 + 0.18));
        g.add(hood);
      }

      // Pipa talang vertikal abu-abu di samping kolom sudut & di celah dinding bersih antar jendela dan boks
      [colX - endDir * 0.72, endDir * (length * 0.298)].forEach((pipeX) => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, totalH + 0.1, 8), pipeGreyMat);
        pipe.position.set(pipeX, yOffset + totalH / 2, side * (depth / 2 + 0.14));
        g.add(pipe);
      });
    });

    // Lantai 1 sisi samping kiri/kanan (sejajar vertikal dengan lantai 2-4 tanpa bertabrakan)
    if (side === 1) {
      [-1, 1].forEach((dir) => {
        addBoxPod({ x: dir * outerPodX, y: yOffset + fh * 0.5, side, isDouble: false, isGround: true });
        addAwningWindow(dir * (endOffset - 2.15), yOffset + 1.85, depth / 2 + 0.04, 2.05, 1.32, 1, false);
        addAwningWindow(dir * (length * 0.258), yOffset + 1.85, depth / 2 + 0.04, 2.15, 1.32, 1, true);
      });
    } else {
      // Sisi belakang lantai 1: box-pod + jendela simetris
      addBoxPod({ x: 0, y: yOffset + fh * 0.5, side, isDouble: true, isGround: true });
      [-1, 1].forEach((dir) => {
        addBoxPod({ x: dir * innerPodX, y: yOffset + fh * 0.5, side, isDouble: true, isGround: true });
        addBoxPod({ x: dir * outerPodX, y: yOffset + fh * 0.5, side, isDouble: false, isGround: true });
        addAwningWindow(dir * (length * 0.088), yOffset + 1.85, -depth / 2 - 0.04, 2.2, 1.3, -1, false);
        addAwningWindow(dir * (length * 0.255), yOffset + 1.85, -depth / 2 - 0.04, 2.2, 1.3, -1, true);
      });
    }

    // Lantai 2, 3, 4: Ritme box-pod tengah (double), inner (double), outer (single) + jendela di antara pod!
    for (let f = 1; f <= 3; f++) {
      const yMid = yOffset + f * fh + fh * 0.5;

      // Box-pod tengah (Asrama D: Bendera Merah Putih Lt.2 & plakat Lt.3; Asrama C: bersih tanpa bendera)
      addBoxPod({
        x: 0,
        y: yMid,
        side,
        isDouble: true,
        hasFlag: !isAsramaC && side === 1 && f === 1,
        hasCrest: !isAsramaC && side === 1 && f === 2,
      });

      [-1, 1].forEach((dir) => {
        // Box-pod ganda dalam & box-pod tunggal luar
        addBoxPod({ x: dir * innerPodX, y: yMid, side, isDouble: true });
        addBoxPod({ x: dir * outerPodX, y: yMid, side, isDouble: false });

        // Jendela 3-daun berbingkai hitam + topi-topi beton di antara setiap box-pod
        addAwningWindow(dir * (length * 0.088), yMid + 0.08, side * (depth / 2 + 0.04), 2.15, 1.28, side, f !== 3);
        addAwningWindow(dir * (length * 0.26), yMid + 0.08, side * (depth / 2 + 0.04), 2.05, 1.28, side, f === 1);
        addAwningWindow(dir * (endOffset - 2.15), yMid + 0.08, side * (depth / 2 + 0.04), 2.05, 1.28, side, f === 2);
      });
    }
  });

  // 5. Dinding Ujung Pendek (Utara & Selatan — persis foto 05.45.45(1) s/d 05.45.51!)
  [-1, 1].forEach((endSide) => {
    const ex = endSide * (length / 2);

    // Pilaster sudut depan KUNING CERAH penuh dari tanah hingga atap
    const frontYellowCorner = new THREE.Mesh(new THREE.BoxGeometry(0.95, totalH, 1.05), yellowMat);
    frontYellowCorner.position.set(ex - endSide * 0.35, yOffset + totalH / 2, depth / 2 - 0.42);
    frontYellowCorner.castShadow = true;
    g.add(frontYellowCorner);

    // Sirip kolom struktural belakang KUNING CERAH menonjol keluar
    const rearYellowFin = new THREE.Mesh(new THREE.BoxGeometry(0.75, totalH - 0.1, 1.45), yellowMat);
    rearYellowFin.position.set(ex + endSide * 0.22, yOffset + (totalH - 0.1) / 2, -depth * 0.08);
    rearYellowFin.castShadow = true;
    g.add(rearYellowFin);

    // Strip vertikal abu-abu gelap + glass-block roster di dekat sudut depan dinding pendek
    const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, totalH, 1.15), charcoalFrameMat);
    sideStrip.position.set(ex + endSide * 0.02, yOffset + totalH / 2, depth / 2 - 1.55);
    g.add(sideStrip);

    for (let f = 1; f <= 3; f++) {
      const wy = yOffset + f * fh + fh * 0.46;
      const gb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.48, 0.95), glassBlockMat);
      gb.position.set(ex + endSide * 0.04, wy, depth / 2 - 1.55);
      g.add(gb);

      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 1.22), midGreyMat);
      hood.position.set(ex + endSide * 0.18, wy + 0.78, depth / 2 - 1.55);
      g.add(hood);
    }

    // Bagian belakang dinding pendek (koridor): pita panjang roster beton putih tiap lantai + topi-topi beton
    const rosterBandZ = -depth * 0.32;
    const rosterBandW = depth * 0.34;
    for (let f = 0; f < floors; f++) {
      const ry = yOffset + f * fh + fh * 0.62;
      const rBand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.32, rosterBandW), rosterMat);
      rBand.position.set(ex + endSide * 0.04, ry, rosterBandZ);
      g.add(rBand);

      const rHood = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, rosterBandW + 0.35), midGreyMat);
      rHood.position.set(ex + endSide * 0.2, ry + 0.72, rosterBandZ);
      g.add(rHood);
    }

    // Pintu kayu koridor belakang di lantai 1
    const backDoor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 1.15), woodDoorMat);
    backDoor.position.set(ex + endSide * 0.04, yOffset + 1.1, -depth * 0.18);
    g.add(backDoor);
  });

  // 6. Overhang Plafon Putih Lebar + Lisplang/Talang Gelap + Atap Limasan Metal Gelap
  const eave = new THREE.Mesh(new THREE.BoxGeometry(length + 1.9, 0.28, depth + 1.9), whiteMat);
  eave.position.y = yOffset + totalH + 0.14;
  eave.castShadow = true;
  g.add(eave);

  const gutter = new THREE.Mesh(new THREE.BoxGeometry(length + 2.04, 0.14, depth + 2.04), darkMetalMat);
  gutter.position.y = yOffset + totalH + 0.3;
  g.add(gutter);

  const roof = createHippedRoof(length + 1.4, depth + 1.4, 2.85, 0.8, roofMat);
  roof.position.y = yOffset + totalH + 0.34;
  g.add(roof);

  return g;
}

// Parkiran motor & mobil beratap bentuk-U + Jalan Penghubung Beratap genteng merah marun
// di pelataran depan Asrama C & Asrama A (persis 10 foto WhatsApp 06.15.15-20!)
function buildAsramaCParkingAndWalkway() {
  const g = new THREE.Group();

  const pavingMat = new THREE.MeshStandardMaterial({
    map: createPavingTexture(256, false),
    roughness: 0.85,
  });
  const walkwayPavingMat = new THREE.MeshStandardMaterial({ color: 0xb69586, roughness: 0.86 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xcbd0d6, roughness: 0.85 });
  const postGreyMat = new THREE.MeshStandardMaterial({ color: 0x7b838c, roughness: 0.52, metalness: 0.35 });
  const canopyFrameMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.48, metalness: 0.35 });
  const canopyRoofMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.55, metalness: 0.25 });
  const maroonRoofMat = new THREE.MeshStandardMaterial({
    map: createRoofTileTexture('#8c2d3c', '#5e1a26'),
    roughness: 0.62,
  });
  const whiteSoffitMat = new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.78 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.75 });
  const darkTireMat = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.9 });
  const hydrantMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x3b6e28, roughness: 0.88 });
  const bushRedMat = new THREE.MeshStandardMaterial({ color: 0xa63a28, roughness: 0.85 });

  // 1. Pelataran paving penuh antara Asrama C, Asrama A, dan Asrama B
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(29, 0.16, 25), pavingMat);
  plaza.position.set(-88.5, 0.08, -36.5);
  plaza.receiveShadow = true;
  g.add(plaza);

  // Jalur paving utara di depan Asrama C & Asrama A
  const northLane = new THREE.Mesh(new THREE.BoxGeometry(40, 0.16, 8.5), pavingMat);
  northLane.position.set(-80, 0.08, -45.5);
  northLane.receiveShadow = true;
  g.add(northLane);

  // 2. Jalan Penghubung Beratap Genteng Merah Marun (timur-barat di depan Asrama A)
  const buildCoveredWalkway = (cx, cz, len, rotY = 0) => {
    const wg = new THREE.Group();
    wg.position.set(cx, 0.16, cz);
    wg.rotation.y = rotY;
    const w = 2.55;
    const h = 2.55;

    // Lantai paving heksagonal kemerahan + kanstin kiri-kanan
    const floor = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, w), walkwayPavingMat);
    floor.position.y = 0.04;
    floor.receiveShadow = true;
    wg.add(floor);
    [-w / 2 - 0.1, w / 2 + 0.1].forEach((kz) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.2), curbMat);
      curb.position.set(0, 0.06, kz);
      wg.add(curb);
    });

    // Tiang pipa besi abu-abu kiri-kanan + lengkung baja atap
    const postStep = 3.2;
    const count = Math.max(2, Math.floor(len / postStep) + 1);
    for (let i = 0; i < count; i++) {
      const px = -len / 2 + 0.5 + (i * (len - 1)) / Math.max(1, count - 1);
      [-w / 2 + 0.12, w / 2 - 0.12].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, h, 8), postGreyMat);
        post.position.set(px, h / 2, pz);
        post.castShadow = true;
        wg.add(post);
      });
      // Balok melintang atas
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, w), postGreyMat);
      beam.position.set(px, h - 0.05, 0);
      wg.add(beam);
    }

    // Plafon putih bawah + atap pelana genteng metal merah marun (2 sisi miring)
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(len + 0.4, 0.08, w + 0.45), whiteSoffitMat);
    soffit.position.y = h + 0.04;
    wg.add(soffit);

    [-1, 1].forEach((side) => {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(len + 0.55, 0.09, w * 0.62), maroonRoofMat);
      slope.position.set(0, h + 0.28, side * (w * 0.28));
      slope.rotation.x = side * 0.32;
      slope.castShadow = true;
      wg.add(slope);
    });
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(len + 0.55, 0.1, 0.24), maroonRoofMat);
    ridge.position.y = h + 0.5;
    wg.add(ridge);

    g.add(wg);
  };

  // Koridor utama depan Asrama A (Barat ke Timur) + cabang pendek ke selatan menuju Asrama B
  buildCoveredWalkway(-79, -44.3, 38, 0);
  buildCoveredWalkway(-73.2, -39.5, 7.6, Math.PI / 2);

  // Kotak Hydrant merah di sudut barat Asrama A + deretan semak pucuk merah
  const hydrant = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.28), hydrantMat);
  hydrant.position.set(-93.2, 0.58, -47.6);
  g.add(hydrant);

  for (let i = 0; i < 6; i++) {
    const bush = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 1.35, 7),
      i % 2 === 0 ? bushRedMat : bushMat
    );
    bush.position.set(-91.5 + i * 4.4, 0.82, -47.2);
    bush.castShadow = true;
    g.add(bush);
  }

  // 3. Kanopi Parkiran Motor & Mobil Bentuk-U (Cantilever Baja Putih-Abu)
  const buildCantileverWing = (cx, cz, len, width, slopeDir) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0.16, cz);
    const colZ = slopeDir * (width * 0.42);
    const colCount = 4;

    for (let i = 0; i < colCount; i++) {
      const px = -len / 2 + 0.7 + (i * (len - 1.4)) / (colCount - 1);
      // Tiang utama luar
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.65, 0.18), canopyFrameMat);
      col.position.set(px, 1.32, colZ);
      col.castShadow = true;
      cg.add(col);

      // Tiang tangga penyangga dalam & siku lengkung cantilever
      const subCol = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 0.12), canopyFrameMat);
      subCol.position.set(px, 0.95, colZ - slopeDir * 0.48);
      cg.add(subCol);

      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, width * 0.62), canopyFrameMat);
      brace.position.set(px, 2.28, colZ - slopeDir * (width * 0.28));
      brace.rotation.x = slopeDir * 0.42;
      cg.add(brace);
    }

    // Atap kanopi datar putih-perak miring naik ke arah gang tengah
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 0.5, 0.14, width + 0.4), canopyRoofMat);
    roof.position.set(0, 2.75, 0);
    roof.rotation.x = -slopeDir * 0.11;
    roof.castShadow = true;
    roof.receiveShadow = true;
    cg.add(roof);

    // Garis kuning batas slot parkir di lantai
    for (let s = 0; s < 7; s++) {
      const lx = -len / 2 + 0.8 + s * ((len - 1.6) / 6);
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 2.1), yellowLineMat);
      line.position.set(lx, 0.02, slopeDir * 0.35);
      cg.add(line);
    }

    g.add(cg);
  };

  // Sayap Utara & Sayap Selatan + penghubung Timur membentuk huruf U menghadap Asrama C
  buildCantileverWing(-87, -39.1, 12.2, 3.8, -1);
  buildCantileverWing(-87, -31.5, 12.2, 3.8, 1);

  const eastCap = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 11.6), canopyRoofMat);
  eastCap.position.set(-79.6, 2.95, -35.3);
  eastCap.castShadow = true;
  g.add(eastCap);

  // 4. Kendaraan Terparkir di Bawah Kanopi (Motor, Viar Roda 3, Sedan Silver, & Sedan Merah)
  const addParkedMoto = (x, z, rotY, colorHex) => {
    const mg = new THREE.Group();
    mg.position.set(x, 0.16, z);
    mg.rotation.y = rotY;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.58, 1.48),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.4 })
    );
    body.position.set(0, 0.56, 0);
    body.castShadow = true;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.72), darkTireMat);
    seat.position.set(0, 0.86, -0.18);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.06), darkTireMat);
    bar.position.set(0, 1.05, 0.52);
    [-0.54, 0.54].forEach((wz) => {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10), darkTireMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(0, 0.24, wz);
      mg.add(wh);
    });
    mg.add(body, seat, bar);
    g.add(mg);
  };

  const motoColors = [0x111827, 0x1e293b, 0x991b1b, 0x1f2937, 0x0f766e, 0x334155, 0x16a34a];
  // Baris motor sayap utara (6 motor)
  for (let i = 0; i < 6; i++) {
    addParkedMoto(-90.2 + i * 1.65, -39.1, 0.12 - (i % 2) * 0.2, motoColors[i % motoColors.length]);
  }
  // Baris motor sayap selatan (7 motor)
  for (let i = 0; i < 7; i++) {
    addParkedMoto(-91.4 + i * 1.55, -31.5, Math.PI + (i % 2 ? 0.1 : -0.1), motoColors[(i + 2) % motoColors.length]);
  }

  // Motor Roda 3 Bak Hitam (Viar) di ujung barat sayap utara (persis foto 06.15.15!)
  const viar = new THREE.Group();
  viar.position.set(-92.2, 0.16, -39.2);
  viar.rotation.y = Math.PI / 2;
  const vBed = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 1.55), darkTireMat);
  vBed.position.set(0, 0.66, -0.45);
  vBed.castShadow = true;
  const vFront = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 1.0), darkTireMat);
  vFront.position.set(0, 0.62, 0.75);
  viar.add(vBed, vFront);
  g.add(viar);

  // Helper sedan terparkir
  const addParkedSedan = (x, z, rotY, colorHex) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0.16, z);
    sg.rotation.y = rotY;
    const cMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.55 });
    const gMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.6 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.68, 4.1), cMat);
    body.position.y = 0.62;
    body.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.56, 2.05), gMat);
    cab.position.set(0, 1.18, -0.15);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 1.85), cMat);
    roof.position.set(0, 1.48, -0.15);
    sg.add(body, cab, roof);
    [[-0.86, 1.25], [0.86, 1.25], [-0.86, -1.25], [0.86, -1.25]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), darkTireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.32, wz);
      sg.add(w);
    });
    g.add(sg);
  };

  // Sedan silver terparkir di ujung timur kanopi U (persis foto 06.15.15 - 06.15.20!)
  addParkedSedan(-79.6, -35.3, -Math.PI / 2, 0x9ca3af);
  // Sedan merah terparkir di jalur paving sisi utara Asrama C (persis foto 06.15.16!)
  addParkedSedan(-98.2, -55.5, 0, 0xb91c1c);

  return g;
}

// Rumah Dinas Pamong (minimalis modern 1 lantai beratap limasan hitam, di antara Asrama C & D)
function buildRumahDinasPamong() {
  const g = new THREE.Group();
  const w = 7.8;
  const d = 9.0;
  const h = 3.15;

  const whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xefede6, roughness: 0.82 });
  const greyFrontMat = new THREE.MeshStandardMaterial({ color: 0x9ca2a9, roughness: 0.8 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.85 });
  const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x111c27, roughness: 0.12, metalness: 0.65 });
  const woodDoorMat = new THREE.MeshStandardMaterial({ color: 0x7c3d1a, roughness: 0.65 });
  const tilePorchMat = new THREE.MeshStandardMaterial({ color: 0xc98a6b, roughness: 0.68 });
  const roofMat = new THREE.MeshStandardMaterial({
    map: createRoofTileTexture('#1e2228', '#0f1216'),
    roughness: 0.65,
  });
  const glassBlockMat = new THREE.MeshStandardMaterial({
    map: createGlassBlockRosterTexture(),
    roughness: 0.45,
    metalness: 0.15,
  });
  const pavingMat = new THREE.MeshStandardMaterial({
    map: createPavingTexture(256, false),
    roughness: 0.85,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e28, roughness: 0.85 });

  // Paving halaman sisi kanan/utara (menghubungkan ke Asrama C)
  const sidePaving = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, d + 3.2), pavingMat);
  sidePaving.position.set(w / 2 + 2.5, 0.07, 0.6);
  sidePaving.receiveShadow = true;
  g.add(sidePaving);

  const y0 = 0.14;

  // Badan utama rumah (putih gading)
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(w, h, d - 1.4), whiteWallMat);
  mainBody.position.set(0, y0 + h / 2, -0.7);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  // Sisi depan kiri: dinding abu-abu + garis tali air vertikal + jendela vertikal berbingkai putih menonjol
  const leftFront = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, h, 1.45), greyFrontMat);
  leftFront.position.set(-w * 0.25, y0 + h / 2, d / 2 - 0.72);
  leftFront.castShadow = true;
  leftFront.receiveShadow = true;
  g.add(leftFront);

  // Garis alur hitam vertikal di dinding abu depan kiri (persis foto!)
  [-1.95, -1.3, -0.65].forEach((gx) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.95, 0.04), seamMat);
    line.position.set(gx, y0 + 1.42, d / 2 + 0.02);
    g.add(line);
  });
  const topLine = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.04, 0.04), seamMat);
  topLine.position.set(-1.3, y0 + 2.4, d / 2 + 0.02);
  g.add(topLine);

  // Jendela tinggi vertikal di ujung kiri depan dengan bingkai kotak putih tebal menonjol
  const winBox = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.38, 0.28), whiteWallMat);
  winBox.position.set(-w / 2 + 0.85, y0 + 1.48, d / 2 + 0.1);
  winBox.castShadow = true;
  g.add(winBox);
  const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.06, 0.32), darkGlassMat);
  winPane.position.set(-w / 2 + 0.85, y0 + 1.48, d / 2 + 0.1);
  g.add(winPane);

  // Pot tanaman rendah & 2 tanaman berdaun hijau di depan dinding abu
  const planter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 0.55), whiteWallMat);
  planter.position.set(-w * 0.24, y0 + 0.09, d / 2 + 0.28);
  g.add(planter);
  [-2.1, -0.9].forEach((px) => {
    const plant = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 6), leafMat);
    plant.scale.set(1.1, 0.75, 0.9);
    plant.position.set(px, y0 + 0.34, d / 2 + 0.3);
    g.add(plant);
  });

  // Sisi depan kanan: Teras terakota bertangga + kanopi bingkai L putih + dinding glass-block samping
  const porchW = w * 0.5;
  const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.15, 0.28, 1.95), tilePorchMat);
  porchFloor.position.set(w * 0.25, y0 + 0.14, d / 2 - 0.35);
  porchFloor.receiveShadow = true;
  g.add(porchFloor);

  const porchStep = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.25, 0.14, 0.45), tilePorchMat);
  porchStep.position.set(w * 0.25, y0 + 0.07, d / 2 + 0.72);
  g.add(porchStep);

  // Kanopi dak beton putih bentuk L (atas + tiang sudut kanan)
  const porchTop = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.35, 0.16, 1.72), whiteWallMat);
  porchTop.position.set(w * 0.24, y0 + 2.52, d / 2 - 0.35);
  porchTop.castShadow = true;
  g.add(porchTop);

  const porchPillar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.38, 0.24), whiteWallMat);
  porchPillar.position.set(w / 2 - 0.02, y0 + 1.35, d / 2 + 0.38);
  porchPillar.castShadow = true;
  g.add(porchPillar);

  // Panel glass-block vertikal di sisi kanan teras (menghadap Asrama C)
  const porchGB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, 1.25), glassBlockMat);
  porchGB.position.set(w / 2 - 0.04, y0 + 1.38, d / 2 - 0.38);
  g.add(porchGB);

  // Pintu kayu coklat & jendela kaca gelap lebar di dalam teras
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.12, 0.12), woodDoorMat);
  door.position.set(0.68, y0 + 1.34, d / 2 - 1.38);
  g.add(door);

  const livingWin = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.75, 0.12), darkGlassMat);
  livingWin.position.set(2.25, y0 + 1.52, d / 2 - 1.38);
  g.add(livingWin);

  // Sisi kiri (menghadap Asrama D): 4 jendela bovenlight kecil gelap di atas
  for (let i = 0; i < 4; i++) {
    const bw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.62), darkGlassMat);
    bw.position.set(-w / 2 - 0.02, y0 + 2.38, -2.5 + i * 1.65);
    g.add(bw);
  }

  // Sisi kanan belakang (menghadap Asrama C): ventilasi glass-block memanjang atas
  const rearVent = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 1.85), glassBlockMat);
  rearVent.position.set(w / 2 + 0.02, y0 + 2.52, -3.2);
  g.add(rearVent);

  // Atap limasan genteng hitam curam dengan overstek lebar
  const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 1.8, 0.16, d + 1.4), seamMat);
  eave.position.set(0, y0 + h + 0.08, -0.3);
  eave.castShadow = true;
  g.add(eave);

  const roof = createHippedRoof(w + 2.0, d + 1.6, 2.55, 0.35, roofMat);
  roof.position.set(0, y0 + h + 0.14, -0.3);
  g.add(roof);

  return g;
}

function createCenterLouverTowerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#4b5563';
  ctx.fillRect(0, 0, 128, 384);

  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 2; col++) {
      const px = 10 + col * 58;
      const py = 12 + row * 60 + (col === 1 ? 14 : 0);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(px, py, 48, 44);
      ctx.fillStyle = '#64748b';
      for (let ly = py + 5; ly < py + 42; ly += 6) {
        ctx.fillRect(px + 2, ly, 44, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildAsramaWhiteGreyBlock(length = 38, depth = 12.2) {
  const g = new THREE.Group();
  const floors = 4;
  const fh = 3.15;
  const totalH = floors * fh;

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f1, roughness: 0.78 });
  const warmWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe9ebe8, roughness: 0.8 });
  const concreteGreyMat = new THREE.MeshStandardMaterial({ color: 0xb6bec7, roughness: 0.78 });
  const terraceGreyMat = new THREE.MeshStandardMaterial({ color: 0x868d94, roughness: 0.84 });
  const darkPillarMat = new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.68 });
  const darkFrameMat = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.55, metalness: 0.35 });
  const silverLouverMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.42, metalness: 0.45 });
  const glassWinMat = new THREE.MeshStandardMaterial({ color: 0x182532, roughness: 0.14, metalness: 0.62 });
  const roofMat = new THREE.MeshStandardMaterial({
    map: createRoofTileTexture('#343940', '#1e2228'),
    roughness: 0.7,
  });
  const monitorRoofMat = new THREE.MeshStandardMaterial({ color: 0xebeae4, roughness: 0.58, metalness: 0.18 });
  const whiteRailMat = new THREE.MeshStandardMaterial({
    map: createWhiteRailingTexture(),
    transparent: true,
    roughness: 0.4,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const glassBlockMat = new THREE.MeshStandardMaterial({
    map: createGlassBlockRosterTexture(),
    roughness: 0.48,
    metalness: 0.12,
  });
  const warmBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff7d6,
    emissive: 0xffd57a,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x356426, roughness: 0.88 });
  const hydrantMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });

  // 1. Pelataran paving, teras terasering 3 tingkat (sisi kiri/selatan) + ramp jalan masuk (tengah/kanan)
  const paving = new THREE.Mesh(
    new THREE.BoxGeometry(length + 3.2, 0.25, depth + 5.6),
    new THREE.MeshStandardMaterial({ map: createPavingTexture(256, false), roughness: 0.84 })
  );
  paving.position.set(0, 0.125, 0.8);
  paving.receiveShadow = true;
  g.add(paving);

  const yOffset = 1.05;

  // Podium dasar bangunan
  const podium = new THREE.Mesh(new THREE.BoxGeometry(length + 2.6, yOffset, depth + 2.6), terraceGreyMat);
  podium.position.set(0, yOffset / 2, 0.2);
  podium.receiveShadow = true;
  g.add(podium);

  // Terasering beton 3 tingkat di setengah kiri depan (persis foto 06.29.55(1) & 06.29.56(1)!)
  const terraceW = length * 0.48;
  const terraceX = -length * 0.25;
  for (let t = 0; t < 3; t++) {
    const tierH = 0.34;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(terraceW, tierH, 1.05), terraceGreyMat);
    tier.position.set(terraceX, tierH / 2 + (2 - t) * 0.32, depth / 2 + 1.85 + t * 1.0);
    tier.castShadow = true;
    tier.receiveShadow = true;
    g.add(tier);
  }
  // 2 anak tangga kecil di terasering beton
  [-length * 0.41, -length * 0.26].forEach((sx) => {
    for (let s = 0; s < 4; s++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 0.72), concreteGreyMat);
      st.position.set(sx, 0.12 + (3 - s) * 0.24, depth / 2 + 1.7 + s * 0.72);
      g.add(st);
    }
  });

  // Jalan masuk landai (driveway) menuju lobi di sisi tengah-kanan
  const driveway = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.26, 4.2), concreteGreyMat);
  driveway.position.set(3.2, 0.56, depth / 2 + 3.1);
  driveway.rotation.x = 0.22;
  driveway.receiveShadow = true;
  g.add(driveway);

  // Totem informasi kampus biru-putih di tepi teras depan lobi (persis foto 06.29.56(1)!)
  const totem = new THREE.Group();
  totem.position.set(-4.2, yOffset, depth / 2 + 2.55);
  const tBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.3), concreteGreyMat);
  tBase.position.y = 1.1;
  tBase.castShadow = true;
  const tSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 1.45, 0.33),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 })
  );
  tSign.position.y = 1.38;
  totem.add(tBase, tSign);
  g.add(totem);

  // 2 Lampu jalan solar bertiang lengkung khas depan Asrama B (persis foto 06.29.54!)
  [-12.5, -6.2].forEach((lx) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 8), darkPillarMat);
    pole.position.set(lx, yOffset + 2.3, depth / 2 + 2.3);
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), darkPillarMat);
    arm.position.set(lx, yOffset + 4.55, depth / 2 + 2.8);
    g.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.45), warmBulbMat);
    head.position.set(lx, yOffset + 4.48, depth / 2 + 3.4);
    g.add(head);
  });

  // 2. Badan Utama 4 Lantai Putih Bersih (Lantai 1 sampai 4 putih plaster!)
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(length, totalH, depth), whiteMat);
  mainBody.position.y = yOffset + totalH / 2;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  // Lis beton tipis antar lantai
  for (let f = 1; f <= floors; f++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(length + 0.24, 0.18, depth + 0.24), warmWhiteMat);
    band.position.y = yOffset + f * fh - 0.08;
    g.add(band);
  }

  // Helper: Jendela berbingkai gelap multi-daun khas Asrama B
  const addDarkWindow = (x, y, z, w, h) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), darkFrameMat);
    frame.position.set(x, y, z);
    g.add(frame);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, h - 0.14, 0.14), glassWinMat);
    pane.position.set(x, y, z);
    g.add(pane);
    const panes = w > 2.2 ? 3 : 2;
    for (let p = 1; p < panes; p++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.16), darkFrameMat);
      m.position.set(x - w / 2 + (w / panes) * p, y, z);
      g.add(m);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.16), darkFrameMat);
    bar.position.set(x, y + h * 0.22, z);
    g.add(bar);
  };

  // Tata letak 9 segmen: [End-L, B1, B2, B3, Center, B4, B5, B6, End-R]
  const endW = 2.8;
  const centerW = 4.6;
  const sideSpan = (length - endW * 2 - centerW) / 2;
  const bayW = sideSpan / 3;

  [-1, 1].forEach((side) => {
    const fz = side * (depth / 2);

    // A. Segmen ujung kiri & kanan: jendela glass-block + roster + topi-topi beton abu
    [-1, 1].forEach((dir) => {
      const ex = dir * (length / 2 - endW / 2);
      for (let f = 0; f < floors; f++) {
        const wy = yOffset + f * fh + fh * 0.62;
        const gb = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.82, 0.12), glassBlockMat);
        gb.position.set(ex, wy, fz + side * 0.04);
        g.add(gb);

        const hood = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.42), concreteGreyMat);
        hood.position.set(ex, wy + 0.46, fz + side * 0.2);
        hood.castShadow = true;
        g.add(hood);
      }
    });

    // B. 3 Bay Balkon Kiri & 3 Bay Balkon Kanan
    [-1, 1].forEach((dir) => {
      for (let b = 0; b < 3; b++) {
        const bx = dir * (centerW / 2 + bayW * (b + 0.5));

        // Lantai 1: jendela/pintu bingkai gelap + pagar teras PUTIH vertikal
        addDarkWindow(bx - 0.6, yOffset + 1.5, fz + side * 0.04, 1.55, 1.65);
        addDarkWindow(bx + 1.15, yOffset + 1.5, fz + side * 0.04, 1.15, 1.65);

        const gFence = new THREE.Mesh(new THREE.PlaneGeometry(bayW - 1.1, 1.05), whiteRailMat);
        gFence.position.set(bx - 0.3, yOffset + 0.56, fz + side * 0.95);
        g.add(gFence);
        [-1, 1].forEach((rs) => {
          const sFence = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.05), whiteRailMat);
          sFence.rotation.y = Math.PI / 2;
          sFence.position.set(bx - 0.3 + rs * ((bayW - 1.1) / 2), yOffset + 0.56, fz + side * 0.48);
          g.add(sFence);
        });

        // Lantai 2, 3, 4: Balkon abu-abu muda + pagar PUTIH depan-samping + lampu plafon + jendela gelap
        for (let f = 1; f < floors; f++) {
          const y = yOffset + f * fh;
          const balW = bayW * 0.66;
          const bz = fz + side * 0.8;

          const bSlab = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.64, 1.6), concreteGreyMat);
          bSlab.position.set(bx - dir * 0.35, y + 0.34, bz);
          bSlab.castShadow = true;
          g.add(bSlab);

          // Pagar besi vertikal PUTIH (depan + samping kiri-kanan)
          const fRail = new THREE.Mesh(new THREE.PlaneGeometry(balW - 0.08, 1.04), whiteRailMat);
          fRail.position.set(bx - dir * 0.35, y + 1.16, bz + side * 0.78);
          g.add(fRail);
          [-1, 1].forEach((rs) => {
            const sRail = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.04), whiteRailMat);
            sRail.rotation.y = Math.PI / 2;
            sRail.position.set(bx - dir * 0.35 + rs * (balW / 2 - 0.04), y + 1.16, bz);
            g.add(sRail);
          });

          // Bohlam plafon kecil hangat di bawah balkon atas
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), warmBulbMat);
          bulb.position.set(bx - dir * 0.35, y - 0.05, bz);
          g.add(bulb);

          // Jendela gelap di belakang balkon & jendela samping
          addDarkWindow(bx - dir * 0.35, y + 1.65, fz + side * 0.04, balW - 0.3, 1.48);
          addDarkWindow(bx + dir * (bayW * 0.36), y + 1.65, fz + side * 0.04, 1.35, 1.35);

          // Topi-topi beton abu di atas lantai 4
          if (f === floors - 1) {
            const topHood = new THREE.Mesh(new THREE.BoxGeometry(balW + 0.2, 0.12, 1.25), concreteGreyMat);
            topHood.position.set(bx - dir * 0.35, y + fh - 0.12, fz + side * 0.62);
            g.add(topHood);
          }
        }
      }
    });

    // Sisi belakang (side = -1): bagian tengah berupa pita glass-block horizontal per lantai
    if (side === -1) {
      for (let f = 0; f < floors; f++) {
        const wy = yOffset + f * fh + fh * 0.62;
        const midGB = new THREE.Mesh(new THREE.BoxGeometry(centerW - 0.7, 0.85, 0.12), glassBlockMat);
        midGB.position.set(0, wy, fz - 0.04);
        g.add(midGB);
      }
    }
  });

  // 3. Menara Kisi Louver Tengah 3D + Lobi Utama (Sisi Depan side = 1, persis foto 06.29.56(1) & 06.29.57!)
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(centerW + 2.4, 0.28, 3.1), concreteGreyMat);
  canopy.position.set(0, yOffset + fh + 0.02, depth / 2 + 1.55);
  canopy.castShadow = true;
  g.add(canopy);

  [-2.05, 2.05].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, fh, 0.42), darkPillarMat);
    col.position.set(cx, yOffset + fh / 2, depth / 2 + 2.55);
    col.castShadow = true;
    g.add(col);
  });

  // Teras lobi putih 3 anak tangga + pintu kaca ganda gelap + jendela samping lobi
  const lobbySteps = new THREE.Mesh(new THREE.BoxGeometry(centerW + 1.8, 0.34, 2.8), whiteMat);
  lobbySteps.position.set(0, yOffset + 0.17, depth / 2 + 1.4);
  g.add(lobbySteps);
  const lobbyStep2 = new THREE.Mesh(new THREE.BoxGeometry(centerW + 1.8, 0.16, 0.55), whiteMat);
  lobbyStep2.position.set(0, yOffset + 0.08, depth / 2 + 3.0);
  g.add(lobbyStep2);

  addDarkWindow(0, yOffset + 1.55, depth / 2 + 0.04, 2.6, 2.35);
  addDarkWindow(-2.2, yOffset + 1.55, depth / 2 + 0.04, 1.35, 2.1);
  addDarkWindow(2.2, yOffset + 1.55, depth / 2 + 0.04, 1.35, 2.1);

  // Atrium balkon terbuka lantai 2-4 di tengah + 3D louver kisi-kisi perak berselang-seling!
  const towerZ = depth / 2 + 1.35;
  [-centerW * 0.46, 0, centerW * 0.46].forEach((tx) => {
    const vPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, fh * 3 + 0.6, 0.24), darkPillarMat);
    vPost.position.set(tx, yOffset + fh + (fh * 3 + 0.6) / 2, towerZ);
    vPost.castShadow = true;
    g.add(vPost);
  });

  for (let f = 1; f < floors; f++) {
    const y = yOffset + f * fh;
    const tSlab = new THREE.Mesh(new THREE.BoxGeometry(centerW + 0.3, 0.24, 1.65), whiteMat);
    tSlab.position.set(0, y + 0.12, depth / 2 + 0.78);
    g.add(tSlab);

    const tRail = new THREE.Mesh(new THREE.PlaneGeometry(centerW - 0.2, 1.02), whiteRailMat);
    tRail.position.set(0, y + 0.85, towerZ - 0.12);
    g.add(tRail);

    // Panel kisi louver horizontal perak berselang-seling (ciri khas ikonik Asrama B!)
    [-centerW * 0.24, centerW * 0.24].forEach((lx, colIdx) => {
      const panelY = y + 1.45 + (colIdx === 1 ? 0.45 : -0.15);
      for (let slat = 0; slat < 6; slat++) {
        const sBar = new THREE.Mesh(new THREE.BoxGeometry(centerW * 0.42, 0.08, 0.12), silverLouverMat);
        sBar.position.set(lx, panelY - 0.7 + slat * 0.24, towerZ + 0.06);
        sBar.castShadow = true;
        g.add(sBar);
      }
    });
  }

  // Pedimen atap segitiga tengah + logo oranye-biru PUPR
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-centerW * 0.68, 0);
  pedShape.lineTo(0, 1.65);
  pedShape.lineTo(centerW * 0.68, 0);
  pedShape.closePath();
  const pediment = new THREE.Mesh(
    new THREE.ExtrudeGeometry(pedShape, { depth: 2.3, bevelEnabled: false }),
    concreteGreyMat
  );
  pediment.position.set(0, yOffset + totalH + 0.15, depth / 2 - 0.5);
  pediment.castShadow = true;
  g.add(pediment);

  const puprLogo = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.75, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
  );
  puprLogo.position.set(0, yOffset + totalH + 0.82, depth / 2 + 1.85);
  g.add(puprLogo);

  // Kotak Hydrant merah + 3 tempat sampah warna (merah, kuning, hijau) di depan sisi kanan
  const hydrantBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.26), hydrantMat);
  hydrantBox.position.set(9.2, yOffset + 0.42, depth / 2 + 1.35);
  g.add(hydrantBox);

  [0xdc2626, 0xeab308, 0x16a34a].forEach((cHex, idx) => {
    const bin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.17, 0.68, 10),
      new THREE.MeshStandardMaterial({ color: cHex, roughness: 0.55 })
    );
    bin.position.set(10.4 + idx * 0.46, yOffset + 0.34, depth / 2 + 1.4);
    g.add(bin);
  });

  // Semak hijau di tepi bawah fasad depan
  [-15, -9.5, 6.2, 13.5].forEach((gx) => {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.52, 7, 6), leafMat);
    bush.scale.set(1.2, 0.85, 0.9);
    bush.position.set(gx, yOffset + 0.42, depth / 2 + 1.15);
    g.add(bush);
  });

  // 4. Dinding Ujung Pendek (Utara & Selatan — persis foto 06.29.58(1) & 06.29.58(2)!)
  [-1, 1].forEach((endSide) => {
    const ex = endSide * (length / 2);

    // Pintu kaca samping gelap lantai 1 + teras putih 3 tangga + kanopi beton
    const sideDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.6), darkFrameMat);
    sideDoor.position.set(ex + endSide * 0.04, yOffset + 1.15, 0);
    g.add(sideDoor);
    const sideStep = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 2.4), whiteMat);
    sideStep.position.set(ex + endSide * 0.72, yOffset + 0.16, 0);
    g.add(sideStep);
    const sideCanopy = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 2.6), concreteGreyMat);
    sideCanopy.position.set(ex + endSide * 0.42, yOffset + 2.45, 0);
    g.add(sideCanopy);

    // Jendela koridor tengah lantai 2-4 + jendela glass-block/roster pengapit + topi-topi
    for (let f = 0; f < floors; f++) {
      const wy = yOffset + f * fh + fh * 0.62;
      if (f >= 1) {
        const midWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 1.55), darkFrameMat);
        midWin.position.set(ex + endSide * 0.04, wy, 0);
        g.add(midWin);
        const midHood = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 1.8), concreteGreyMat);
        midHood.position.set(ex + endSide * 0.22, wy + 0.72, 0);
        g.add(midHood);
      }

      [-2.15, 2.15, -4.4, 4.4].forEach((wz, idx) => {
        const gw = idx < 2 ? 0.95 : 0.72;
        const gh = idx < 2 ? 1.25 : 0.78;
        const gb = new THREE.Mesh(new THREE.BoxGeometry(0.12, gh, gw), glassBlockMat);
        gb.position.set(ex + endSide * 0.04, wy, wz);
        g.add(gb);
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, gw + 0.25), concreteGreyMat);
        hood.position.set(ex + endSide * 0.2, wy + gh / 2 + 0.05, wz);
        g.add(hood);
      });
    }

    // Pipa talang putih vertikal di sisi dinding pendek
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, totalH, 8), whiteMat);
    pipe.position.set(ex + endSide * 0.12, yOffset + totalH / 2, 3.1);
    g.add(pipe);
  });

  // 5. Atap Limasan Gelap + Monitor/Bubungan Atas PUTIH-KREM PENUH (persis tampak satelit!)
  const eave = new THREE.Mesh(new THREE.BoxGeometry(length + 1.8, 0.22, depth + 1.8), whiteMat);
  eave.position.y = yOffset + totalH + 0.11;
  g.add(eave);

  const roof = createHippedRoof(length + 1.5, depth + 1.5, 2.9, 1.1, roofMat);
  roof.position.y = yOffset + totalH + 0.2;
  g.add(roof);

  // Atap monitor putih-krem memanjang penuh dari utara ke selatan (ciri khas satelit Asrama B!)
  const monitorBase = new THREE.Mesh(new THREE.BoxGeometry(length + 0.2, 0.55, depth * 0.36), whiteMat);
  monitorBase.position.y = yOffset + totalH + 2.85;
  g.add(monitorBase);

  const monitorTop = createHippedRoof(length + 0.8, depth * 0.44, 0.85, 0.15, monitorRoofMat);
  monitorTop.position.y = yOffset + totalH + 3.1;
  g.add(monitorTop);

  return g;
}

// ============================================================================
// 8. FORMASI PELETON PBB 3D & AVATAR TONTI MU'ALLIMIN (SERAGAM ASLI 23.50.20!)
//    Jas Merah Marun + Tali Koor Emas + Baret Merah + Celana Putih Strip Emas!
// ============================================================================

// Shared singleton smooth anatomical geometries & cached materials for ALL ~350+ cadets/NPCs (non-kotak, anatomis realistis, tetap ultra-ringan!)
const buildTorsoLatheGeo = () => {
  // Siluet badan manusia proporsional: pinggul -> pinggang ramping -> dada bidang -> bahu -> pangkal leher
  const pts = [
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.225, 0.06),
    new THREE.Vector2(0.20, 0.22),
    new THREE.Vector2(0.245, 0.44),
    new THREE.Vector2(0.265, 0.58),
    new THREE.Vector2(0.23, 0.65),
    new THREE.Vector2(0.105, 0.68),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.scale(1.0, 1.0, 0.62); // penampang oval anatomis (lebar bahu > tebal dada)
  geo.computeVertexNormals();
  return geo;
};

const CADET_GEO = {
  ...clothingShapes,
  torso: buildTorsoLatheGeo(),
  collar: new THREE.CylinderGeometry(0.105, 0.128, 0.055, 10),
  pocket: new THREE.BoxGeometry(0.088, 0.082, 0.012),
  belt: new THREE.CylinderGeometry(0.233, 0.237, 0.075, 12),
  buckle: new THREE.BoxGeometry(0.082, 0.062, 0.02),
  braid: new THREE.CylinderGeometry(0.254, 0.246, 0.095, 12),
  epaulette: new THREE.CapsuleGeometry(0.028, 0.1, 3, 6),
  neck: new THREE.CylinderGeometry(0.072, 0.088, 0.14, 8),
  head: new THREE.SphereGeometry(0.176, 12, 10),
  nose: new THREE.SphereGeometry(0.022, 6, 5),
  brow: new THREE.BoxGeometry(0.044, 0.012, 0.012),
  ear: new THREE.SphereGeometry(0.034, 6, 5),
  eye: new THREE.SphereGeometry(0.019, 6, 5),
  hair: new THREE.SphereGeometry(0.184, 10, 8),
  hijabHood: new THREE.SphereGeometry(0.192, 12, 10),
  hijabDrape: new THREE.CylinderGeometry(0.145, 0.245, 0.24, 12),
  capCrown: new THREE.CylinderGeometry(0.196, 0.172, 0.11, 12),
  capBand: new THREE.CylinderGeometry(0.176, 0.176, 0.042, 12),
  capVisor: new THREE.SphereGeometry(0.155, 10, 6),
  capCrest: new THREE.SphereGeometry(0.028, 6, 5),
  shoulder: new THREE.SphereGeometry(0.086, 8, 6),
  armCapsule: new THREE.CapsuleGeometry(0.072, 0.36, 4, 8),
  cuff: new THREE.CylinderGeometry(0.075, 0.075, 0.036, 8),
  hand: new THREE.SphereGeometry(0.062, 7, 6),
  legCapsule: new THREE.CapsuleGeometry(0.098, 0.535, 4, 8),
  shoe: new THREE.CapsuleGeometry(0.074, 0.14, 4, 7),
  shoeSole: new THREE.BoxGeometry(0.142, 0.03, 0.265),
};
CADET_GEO.belt.scale(1.0, 1.0, 0.65);
CADET_GEO.braid.scale(1.0, 1.0, 0.64);
CADET_GEO.head.scale(0.94, 1.06, 0.96);
CADET_GEO.hair.scale(0.95, 1.02, 0.96);
CADET_GEO.hijabHood.scale(0.98, 1.06, 0.98);
CADET_GEO.hijabDrape.scale(1.0, 1.0, 0.68);
CADET_GEO.capVisor.scale(0.96, 0.13, 0.72);
CADET_GEO.shoe.rotateX(Math.PI / 2);

const CADET_MAT_CACHE = new Map();
function getCachedCadetMat(color, rough = 0.68, metal = 0.05) {
  const key = `${color}_${rough}_${metal}`;
  let mat = CADET_MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    CADET_MAT_CACHE.set(key, mat);
  }
  return mat;
}
const CADET_SKIN_PALETTE = [
  getCachedCadetMat(0xebb98a, 0.62, 0.02),
  getCachedCadetMat(0xdfa574, 0.62, 0.02),
  getCachedCadetMat(0xd49664, 0.62, 0.02),
  getCachedCadetMat(0xf1c79d, 0.62, 0.02),
];
const CADET_GOLD_MAT = getCachedCadetMat(0xfacc15, 0.3, 0.72);
const CADET_DARK_LEATHER = getCachedCadetMat(0x111827, 0.35, 0.18);
const CADET_HAIR_MAT = getCachedCadetMat(0x18181b, 0.78, 0.04);
const CADET_EYE_MAT = getCachedCadetMat(0x09090b, 0.15, 0.1);
const CADET_WHITE_MAT = getCachedCadetMat(0xf8fafc, 0.55, 0.04);
const CADET_HIJAB_COLORS = [0x1e293b, 0xf8fafc, 0x7c3aed, 0x0f766e, 0xbe123c, 0xb45309];

// Soft radial ground contact shadow (teknik threejs-lighting / AAA crowd grounding: 0 beban shadow-map GPU, langsung menapak realistis!)
const createContactShadowMat = () => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(10, 15, 25, 0.42)');
  grad.addColorStop(0.6, 'rgba(10, 15, 25, 0.16)');
  grad.addColorStop(1, 'rgba(10, 15, 25, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
};
const CADET_CONTACT_SHADOW_GEO = new THREE.CircleGeometry(0.36, 10);
CADET_CONTACT_SHADOW_GEO.rotateX(-Math.PI / 2);
const CADET_CONTACT_SHADOW_MAT = createContactShadowMat();

let personIndex = 0;
function createPerson(uniformTop, uniformBottom, capColor, role = 'visitor') {
  const cadet = new THREE.Group();
  const cShadow = new THREE.Mesh(CADET_CONTACT_SHADOW_GEO, CADET_CONTACT_SHADOW_MAT);
  cShadow.position.y = 0.015;
  cadet.add(cShadow);
  const variantSeed = (++personIndex * 47 + 13) % 997;
  const goldTrim = role === 'cadet' || role === 'commander';
  const formal = goldTrim || role === 'judge' || role === 'lineJudge' || role === 'security';
  const width = 1 + (variantSeed % 7 - 3) * (goldTrim ? 0.009 : 0.027);
  const height = 1 + (variantSeed % 9 - 4) * (goldTrim ? 0.004 : 0.014);
  cadet.scale.set(width, height, width);
  const skinMat = CADET_SKIN_PALETTE[variantSeed % CADET_SKIN_PALETTE.length];
  const topMat = getCachedCadetMat(uniformTop, 0.66, 0.06);
  const legMat = getCachedCadetMat(uniformBottom, 0.74, 0.04);
  const capMat = getCachedCadetMat(capColor, 0.58, 0.08);
  const isOfficialRole = formal || role === 'staff' || role === 'medic';
  const outfitStyle = isOfficialRole ? -1 : variantSeed % 5;
  const hasHijab = outfitStyle === 3;
  const sleeveMat = role === 'staff' ? capMat : outfitStyle === 4 ? CADET_WHITE_MAT : topMat;

  // 1. Kaki Kiri & Kanan (Pivot pinggul y=0.78 + sepatu kulit / sneakers)
  const makeLeg = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.125, 0.78, 0);
    const legMesh = new THREE.Mesh(CADET_GEO.legCapsule, legMat);
    legMesh.position.y = -0.34;
    const shoeMat = (!goldTrim && outfitStyle === 1) ? CADET_WHITE_MAT : CADET_DARK_LEATHER;
    const shoe = new THREE.Mesh(CADET_GEO.shoe, shoeMat);
    shoe.position.set(0, -0.705, 0.055);
    const sole = new THREE.Mesh(CADET_GEO.shoeSole, goldTrim ? CADET_DARK_LEATHER : CADET_WHITE_MAT);
    sole.position.set(0, -0.765, 0.05);
    pivot.add(legMesh, shoe, sole);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  cadet.add(leftLeg, rightLeg);

  // 2. Torso Anatomis (bervariasi antar PBB, Panitia, Jaket, Kaos, Koko, Tunik Hijab, & Rompi!)
  const torso = new THREE.Mesh(CADET_GEO.torso, topMat);
  torso.position.y = 0.75;
  cadet.add(torso);
  const hips = new THREE.Mesh(clothingShapes.roll, legMat);
  hips.scale.set(0.226, 0.123, 0.137);
  hips.position.y = 0.752;
  cadet.add(hips);

  if (isOfficialRole) {
    const collar = new THREE.Mesh(CADET_GEO.collar, goldTrim ? CADET_GOLD_MAT : CADET_WHITE_MAT);
    collar.position.set(0, 1.415, 0);
    cadet.add(collar);

    if (goldTrim) {
      for (const px of [-0.095, 0.095]) {
        const pock = new THREE.Mesh(CADET_GEO.pocket, CADET_GOLD_MAT);
        pock.position.set(px, 1.19, 0.156);
        cadet.add(pock);
      }
    }

    const belt = new THREE.Mesh(CADET_GEO.belt, CADET_DARK_LEATHER);
    belt.position.set(0, 0.82, 0);
    const buckle = new THREE.Mesh(CADET_GEO.buckle, CADET_GOLD_MAT);
    buckle.position.set(0, 0.82, 0.15);
    cadet.add(belt, buckle);
  } else if (outfitStyle === 0 || outfitStyle === 2) {
    // Jaket kasual / Kemeja Koko: kerah bersih & sabuk tipis tanpa saku seragam
    const collar = new THREE.Mesh(CADET_GEO.collar, outfitStyle === 2 ? CADET_WHITE_MAT : topMat);
    collar.position.set(0, 1.415, 0);
    const belt = new THREE.Mesh(CADET_GEO.belt, CADET_DARK_LEATHER);
    belt.position.set(0, 0.82, 0);
    cadet.add(collar, belt);
  } else if (outfitStyle === 4) {
    // Gaya Rompi / Vest di atas kemeja lengan putih
    const collar = new THREE.Mesh(CADET_GEO.collar, CADET_WHITE_MAT);
    collar.position.set(0, 1.415, 0);
    cadet.add(collar);
  }

  // Sabuk dada emas & pangkat bahu emas khusus seragam PBB / Tonti Mu'allimin
  if (goldTrim) {
    const braid = new THREE.Mesh(CADET_GEO.braid, CADET_GOLD_MAT);
    braid.position.set(0, 1.24, 0);
    cadet.add(braid);

    [-0.22, 0.22].forEach((ex) => {
      const ep = new THREE.Mesh(CADET_GEO.epaulette, CADET_GOLD_MAT);
      ep.position.set(ex, 1.385, 0);
      ep.rotation.z = Math.PI / 2;
      cadet.add(ep);
    });
  }

  // 3. Lengan Kiri & Kanan (Pivot bahu y=1.34 + sarung tangan putih PBB / tangan natural)
  const handMat = goldTrim ? CADET_WHITE_MAT : skinMat;
  const makeArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.305, 1.34, 0);
    const sh = new THREE.Mesh(CADET_GEO.shoulder, sleeveMat);
    const armMesh = new THREE.Mesh(CADET_GEO.armCapsule, sleeveMat);
    armMesh.position.y = -0.25;
    const hand = new THREE.Mesh(CADET_GEO.hand, handMat);
    hand.position.y = -0.50;
    pivot.add(sh, armMesh);
    let wrist = pivot;
    // The model faces +Z, so its own right hand is on the viewer's left.
    if (goldTrim && side === -1) {
      const elbow = new THREE.Group();
      elbow.position.y = -0.29;
      armMesh.scale.y = 0.65;
      armMesh.position.y = -0.145;
      const forearm = new THREE.Mesh(CADET_GEO.armCapsule, sleeveMat);
      forearm.scale.y = 0.62;
      forearm.position.y = -0.13;
      elbow.add(forearm);
      pivot.add(elbow);
      pivot.userData.elbow = elbow;
      wrist = elbow;
      hand.position.y = -0.292;
    } else if (goldTrim) {
      armMesh.scale.y = 1.16;
      armMesh.position.y = -0.29;
      hand.position.y = -0.582;
    }
    wrist.add(hand);
    if (goldTrim) {
      const cuff = new THREE.Mesh(CADET_GEO.cuff, CADET_GOLD_MAT);
      cuff.position.y = hand.position.y + 0.06;
      wrist.add(cuff);
    }
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  cadet.add(leftArm, rightArm);

  // 4. Leher + Kepala Oval Anatomis + Hidung + Alis + Mata + Telinga + Variasi Hijab / Rambut Bebas / Peci / Topi Pet!
  const neck = new THREE.Mesh(CADET_GEO.neck, skinMat);
  neck.position.set(0, 1.46, 0);
  cadet.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);

  const head = new THREE.Mesh(CADET_GEO.head, skinMat);
  const nose = new THREE.Mesh(CADET_GEO.nose, skinMat);
  nose.position.set(0, -0.015, 0.165);
  headGroup.add(head, nose);

  [-0.058, 0.058].forEach((ex) => {
    const eye = new THREE.Mesh(CADET_GEO.eye, CADET_EYE_MAT);
    eye.position.set(ex, 0.022, 0.152);
    const brow = new THREE.Mesh(CADET_GEO.brow, CADET_HAIR_MAT);
    brow.position.set(ex, 0.054, 0.154);
    headGroup.add(eye, brow);
  });

  if (hasHijab) {
    const hijabMat = getCachedCadetMat(CADET_HIJAB_COLORS[variantSeed % CADET_HIJAB_COLORS.length], 0.72, 0.02);
    const hood = new THREE.Mesh(CADET_GEO.hijabHood, hijabMat);
    hood.position.set(0, 0.015, -0.048);
    const drape = new THREE.Mesh(CADET_GEO.hijabDrape, hijabMat);
    drape.position.set(0, -0.21, -0.015);
    headGroup.add(hood, drape);
  } else {
    [-0.162, 0.162].forEach((ex) => {
      const ear = new THREE.Mesh(CADET_GEO.ear, skinMat);
      ear.position.set(ex, -0.01, 0.0);
      headGroup.add(ear);
    });
    const hair = new THREE.Mesh(CADET_GEO.hair, CADET_HAIR_MAT);
    const wearsCap = isOfficialRole || [0, 2, 4].includes(outfitStyle);
    if (wearsCap) hair.scale.y = 0.82;
    hair.position.set(0, wearsCap ? 0.012 : 0.032, -0.032);
    headGroup.add(hair);

    // Variasi tutup kepala: PBB/Official pakai Topi Pet; Koko pakai Peci Hitam; Kasual sebagian bertopi baseball, sebagian berambut bebas!
    if (isOfficialRole) {
      const capCrown = new THREE.Mesh(CADET_GEO.capCrown, capMat);
      capCrown.position.set(0, 0.16, 0.0);
      if (!goldTrim) capCrown.scale.set(0.92, 0.72, 0.94);
      const capBand = new THREE.Mesh(CADET_GEO.capBand, CADET_DARK_LEATHER);
      capBand.position.set(0, 0.105, 0.0);
      const capVisor = new THREE.Mesh(CADET_GEO.capVisor, CADET_DARK_LEATHER);
      capVisor.position.set(0, 0.095, 0.115);
      capVisor.rotation.x = 0.18;
      headGroup.add(capCrown, capBand, capVisor);
      if (goldTrim) {
        const crest = new THREE.Mesh(CADET_GEO.capCrest, CADET_GOLD_MAT);
        crest.position.set(0, 0.162, 0.184);
        headGroup.add(crest);
      }
    } else if (outfitStyle === 2) {
      // Peci hitam khas santri / wali murid di lingkungan Mu'allimin
      const peci = new THREE.Mesh(CADET_GEO.capCrown, CADET_DARK_LEATHER);
      peci.scale.set(0.84, 0.85, 0.96);
      peci.position.set(0, 0.155, 0.0);
      headGroup.add(peci);
    } else if (outfitStyle === 0 || outfitStyle === 4) {
      // Topi baseball santai berwarna sesuai tema
      const capCrown = new THREE.Mesh(CADET_GEO.capCrown, capMat);
      capCrown.scale.set(0.9, 0.62, 0.92);
      capCrown.position.set(0, 0.145, 0.0);
      const capVisor = new THREE.Mesh(CADET_GEO.capVisor, capMat);
      capVisor.position.set(0, 0.105, 0.115);
      capVisor.rotation.x = 0.16;
      headGroup.add(capCrown, capVisor);
    }
  }

  cadet.add(headGroup);
  cadet.userData = { role, leftLeg, rightLeg, leftArm, rightArm, headGroup };
  addFaceDetails(headGroup, variantSeed, formal);
  dressPerson(cadet, role, outfitStyle, variantSeed, capColor);
  if (!formal && role !== 'patient' && role !== 'supporter') {
    headGroup.userData.lookPhase = variantSeed * 0.71;
  }
  return cadet;
}

// Pengunjung Duduk di Meja Makan (Anatomis Halus + Lengan Berartikulasi + Animasi Makan, Minum, Mengobrol, & Menoleh — Anti Patung!)
function buildAnimatedSeatedDiner(shirtColor = 0x3b82f6, pantsColor = 0x1e293b, seed = 0) {
  const g = new THREE.Group();
  const skinMat = CADET_SKIN_PALETTE[Math.abs(seed) % CADET_SKIN_PALETTE.length];
  const topMat = getCachedCadetMat(shirtColor, 0.68, 0.05);
  const legMat = getCachedCadetMat(pantsColor, 0.74, 0.04);
  const hasHijab = Math.abs(seed) % 3 === 0;
  const hasPeci = !hasHijab && Math.abs(seed) % 4 === 1;

  // Paha mendatar + betis menjuntai ke bawah bangku + sepatu
  [-0.11, 0.11].forEach((lx) => {
    const thigh = new THREE.Mesh(CADET_GEO.legCapsule, legMat);
    thigh.scale.set(0.86, 0.52, 0.86);
    thigh.rotation.x = Math.PI / 2;
    thigh.position.set(lx, 0.08, 0.14);
    const shin = new THREE.Mesh(CADET_GEO.legCapsule, legMat);
    shin.scale.set(0.8, 0.56, 0.8);
    shin.position.set(lx, -0.18, 0.28);
    const shoe = new THREE.Mesh(CADET_GEO.shoe, CADET_DARK_LEATHER);
    shoe.scale.set(0.88, 0.88, 0.88);
    shoe.position.set(lx, -0.38, 0.33);
    g.add(thigh, shin, shoe);
  });

  // Torso anatomis duduk
  const torso = new THREE.Mesh(CADET_GEO.torso, topMat);
  torso.scale.set(0.88, 0.86, 0.88);
  torso.position.set(0, 0.1, -0.02);
  g.add(torso);

  // Lengan kiri & kanan ber-pivot di bahu agar bisa menyendok makan, minum, & mengobrol!
  const makeDinerArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.26, 0.62, -0.02);
    const sh = new THREE.Mesh(CADET_GEO.shoulder, topMat);
    sh.scale.setScalar(0.86);
    const arm = new THREE.Mesh(CADET_GEO.armCapsule, topMat);
    arm.scale.setScalar(0.86);
    arm.position.y = -0.21;
    const hand = new THREE.Mesh(CADET_GEO.hand, skinMat);
    hand.scale.setScalar(0.86);
    hand.position.y = -0.42;
    pivot.add(sh, arm, hand);
    return pivot;
  };
  const leftArm = makeDinerArm(-1);
  const rightArm = makeDinerArm(1);
  g.add(leftArm, rightArm);

  // Leher & Kepala Group (bisa mengangguk & menoleh saat mengobrol!)
  const neck = new THREE.Mesh(CADET_GEO.neck, skinMat);
  neck.scale.setScalar(0.88);
  neck.position.set(0, 0.72, -0.02);
  g.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.89, -0.02);
  const head = new THREE.Mesh(CADET_GEO.head, skinMat);
  head.scale.setScalar(0.88);
  const nose = new THREE.Mesh(CADET_GEO.nose, skinMat);
  nose.scale.setScalar(0.88);
  nose.position.set(0, -0.012, 0.145);
  headGroup.add(head, nose);
  [-0.05, 0.05].forEach((ex) => {
    const eye = new THREE.Mesh(CADET_GEO.eye, CADET_EYE_MAT);
    eye.position.set(ex, 0.02, 0.135);
    headGroup.add(eye);
  });

  if (hasHijab) {
    const hMat = getCachedCadetMat(CADET_HIJAB_COLORS[Math.abs(seed) % CADET_HIJAB_COLORS.length], 0.72, 0.02);
    const hood = new THREE.Mesh(CADET_GEO.hijabHood, hMat);
    hood.scale.setScalar(0.88);
    hood.position.set(0, 0.01, -0.042);
    const drape = new THREE.Mesh(CADET_GEO.hijabDrape, hMat);
    drape.scale.setScalar(0.85);
    drape.position.set(0, -0.18, -0.01);
    headGroup.add(hood, drape);
  } else {
    const hair = new THREE.Mesh(CADET_GEO.hair, CADET_HAIR_MAT);
    hair.scale.set(0.88, hasPeci ? 0.71 : 0.88, 0.88);
    hair.position.set(0, 0.028, -0.028);
    headGroup.add(hair);
    if (hasPeci) {
      const peci = new THREE.Mesh(CADET_GEO.capCrown, CADET_DARK_LEATHER);
      peci.scale.set(0.75, 0.76, 0.85);
      peci.position.set(0, 0.135, 0);
      headGroup.add(peci);
    }
  }
  addFaceDetails(headGroup, seed, false, 0.88);
  g.add(headGroup);

  const style = Math.abs(seed) % 3;
  const handheld = new THREE.Mesh(style === 2 ? clothingShapes.panel : clothingShapes.band,
    style === 2 ? CADET_DARK_LEATHER : CADET_WHITE_MAT);
  handheld.position.set(-0.028, -0.45, 0.038);
  if (style === 0) {
    handheld.scale.set(0.012, 0.18, 0.012);
  } else if (style === 1) {
    handheld.scale.set(0.054, 0.14, 0.054);
    handheld.rotation.x = 1;
  } else {
    handheld.scale.set(0.095, 0.17, 0.021);
    handheld.rotation.x = 1.35;
  }
  rightArm.add(handheld);
  const phase = seed * 1.37;
  const update = (time) => {
    if (style === 0) {
      // Menyendok makanan dari piring ke mulut secara alami + mengangguk
      const eatWave = Math.sin(time * 2.8 + phase);
      rightArm.rotation.x = -1.15 - Math.max(0, eatWave) * 0.65;
      rightArm.rotation.z = -0.5;
      leftArm.rotation.x = -0.82;
      leftArm.rotation.z = -0.12;
      headGroup.rotation.x = 0.12 + Math.max(0, eatWave) * 0.1;
      headGroup.rotation.y = Math.sin(time * 0.9 + phase) * 0.25;
    } else if (style === 1) {
      // Mengobrol aktif dengan teman semeja + sesekali menyeruput minuman
      const talk = Math.sin(time * 4.2 + phase);
      leftArm.rotation.x = -0.95 + talk * 0.28;
      leftArm.rotation.z = -0.18;
      rightArm.rotation.x = -1.05 - talk * 0.22;
      rightArm.rotation.z = -0.24;
      headGroup.rotation.y = Math.sin(time * 1.6 + phase) * 0.42;
      headGroup.rotation.x = Math.sin(time * 3.1 + phase) * 0.1;
    } else {
      // Sambil makan ringan & melihat HP / melirik sekitar
      const look = Math.sin(time * 1.3 + phase);
      leftArm.rotation.x = -1.47;
      leftArm.rotation.z = 0.49;
      rightArm.rotation.x = -1.47 + Math.sin(time * 2.4 + phase) * 0.05;
      rightArm.rotation.z = -0.49;
      headGroup.rotation.x = 0.42;
      headGroup.rotation.y = look * 0.35;
    }
  };

  return { group: g, update };
}

export function buildMarchingPlatoon({
  x,
  z,
  rotationY = 0,
  topColor,
  bottomColor,
  capColor,
  zoneId,
  mode = 'lomba_sd',
  chestNumber = '',
}) {
  const group = new THREE.Group();
  group.position.set(x, 0.15, z);
  group.rotation.y = rotationY;

  const squadRoot = new THREE.Group();
  group.add(squadRoot);

  const cadets = [];
  const baseOffsets = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const c = createPerson(topColor, bottomColor, capColor, 'cadet');
      const bx = (col - 1) * 1.25;
      const bz = (row - 2) * 1.32;
      c.position.set(bx, 0, bz);
      // Teknis resmi Juknis LBB Mu'allimin 2027: Nomor Dada disematkan di dada personel Saf 2 Banjar 1 (S2B1)
      if (chestNumber && row === 3 && col === 0) {
        const bibCanvas = document.createElement('canvas');
        bibCanvas.width = 256;
        bibCanvas.height = 192;
        const bctx = bibCanvas.getContext('2d');
        bctx.fillStyle = '#ffffff';
        bctx.fillRect(0, 0, 256, 192);
        const accent = chestNumber.startsWith('SD') ? '#dc2626' : '#1d4ed8';
        bctx.strokeStyle = accent;
        bctx.lineWidth = 14;
        bctx.strokeRect(7, 7, 242, 178);
        bctx.fillStyle = accent;
        bctx.fillRect(7, 7, 242, 42);
        bctx.fillStyle = '#ffffff';
        bctx.font = 'bold 24px sans-serif';
        bctx.textAlign = 'center';
        bctx.fillText('NO. DADA', 128, 36);
        bctx.fillStyle = '#0f172a';
        bctx.font = '900 76px sans-serif';
        bctx.fillText(chestNumber.replace(/^(SD|SMP)-/, ''), 128, 134);
        bctx.font = 'bold 24px sans-serif';
        bctx.fillStyle = accent;
        bctx.fillText(chestNumber, 128, 170);
        const bibTex = new THREE.CanvasTexture(bibCanvas);
        bibTex.colorSpace = THREE.SRGBColorSpace;
        const bibMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.36, 0.27),
          new THREE.MeshBasicMaterial({ map: bibTex })
        );
        bibMesh.position.set(0, 1.03, 0.165);
        c.add(bibMesh);
      }
      squadRoot.add(c);
      cadets.push(c);
      baseOffsets.push({ row, col, bx, bz });
    }
  }

  // Danton (komandan peleton) di samping kanan depan barisan
  const danton = createPerson(topColor, bottomColor, 0xfacc15, 'commander');
  danton.position.set(-2.55, 0, 3.4);
  danton.rotation.y = 0;
  group.add(danton);

  // Panitia Daerah Persiapan (khusus mode 'waiting') yang berkeliling mengecek personel satu per satu membawa clipboard!
  let panitia = null;
  if (mode === 'waiting') {
    panitia = createPerson(0x0f172a, 0x1e293b, 0xf59e0b, 'staff');
    const clipBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.34, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
    );
    clipBoard.position.set(0, -0.28, 0.18);
    clipBoard.rotation.x = -0.9;
    const clipPaper = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.28, 0.045),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
    );
    clipPaper.position.set(0, -0.28, 0.185);
    clipPaper.rotation.x = -0.9;
    panitia.userData.leftArm.add(clipBoard, clipPaper);
    group.add(panitia);
  }

  tagZone(group, zoneId);

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (v) => {
    const t = clamp01(v);
    return t * t * (3 - 2 * t);
  };

  // Helper pose anggota PBB: 'sempurna' | 'hormat' | 'istirahat' | 'lencang' | 'tegap' | 'biasa' | 'lari' | 'variasi'
  const applyCadetPose = (c, pose, time, phaseOffset = 0) => {
    const { leftLeg, rightLeg, leftArm, rightArm } = c.userData;
    leftLeg.rotation.z = 0;
    rightLeg.rotation.z = 0;
    leftArm.rotation.z = 0;
    rightArm.rotation.z = 0;
    if (leftArm.userData.elbow) salute(leftArm, 0);

    if (pose === 'sempurna') {
      c.position.y = 0;
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftArm.rotation.x = 0;
      rightArm.rotation.x = 0;
    } else if (pose === 'hormat') {
      c.position.y = 0;
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftArm.rotation.x = -2.35;
      rightArm.rotation.x = 0;
      salute(leftArm, 1);
    } else if (pose === 'istirahat') {
      c.position.y = -0.02;
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftLeg.rotation.z = 0.16;
      rightLeg.rotation.z = -0.16;
      leftArm.rotation.x = 0.35;
      rightArm.rotation.x = 0.35;
      leftArm.rotation.z = -0.12;
      rightArm.rotation.z = 0.12;
    } else if (pose === 'lencang') {
      c.position.y = 0;
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftArm.rotation.x = 0;
      rightArm.rotation.x = 0;
      leftArm.rotation.z = -1.45;
    } else if (pose === 'tegap') {
      const f = 5.6;
      const s = Math.sin(time * f + phaseOffset);
      c.position.y = Math.abs(Math.cos(time * f + phaseOffset)) * 0.11;
      leftLeg.rotation.x = s * 0.72;
      rightLeg.rotation.x = -s * 0.72;
      leftArm.rotation.x = -s * 1.12;
      rightArm.rotation.x = s * 1.12;
    } else if (pose === 'biasa') {
      const f = 5.2;
      const s = Math.sin(time * f + phaseOffset);
      c.position.y = Math.abs(Math.cos(time * f + phaseOffset)) * 0.06;
      leftLeg.rotation.x = s * 0.52;
      rightLeg.rotation.x = -s * 0.52;
      leftArm.rotation.x = -s * 0.62;
      rightArm.rotation.x = s * 0.62;
    } else if (pose === 'lari') {
      const f = 10.5;
      const s = Math.sin(time * f + phaseOffset);
      c.position.y = Math.abs(Math.cos(time * f + phaseOffset)) * 0.15;
      leftLeg.rotation.x = s * 0.85;
      rightLeg.rotation.x = -s * 0.85;
      leftArm.rotation.x = -0.95 - s * 0.45;
      rightArm.rotation.x = -0.95 + s * 0.45;
    } else if (pose === 'variasi') {
      const wave = Math.sin(time * 4.8 - phaseOffset * 0.7);
      c.position.y = Math.max(0, wave) * 0.12;
      leftLeg.rotation.x = wave * 0.35;
      rightLeg.rotation.x = -wave * 0.35;
      leftArm.rotation.x = -1.35 + wave * 0.85;
      rightArm.rotation.x = -1.35 - wave * 0.85;
      leftArm.rotation.z = 0.45;
      rightArm.rotation.z = -0.45;
    }
  };

  function update(time) {
    if (mode === 'waiting') {
      // PASUKAN MENUNGGU DI DAERAH PERSIAPAN (siklus 18 detik: Istirahat di Tempat -> Siap & Lencang Kanan cek kerapihan -> Istirahat!)
      const t = time % 18;
      let squadPose = 'istirahat';
      let dantonPose = 'sempurna';
      if (t > 10 && t < 12) {
        squadPose = 'sempurna';
      } else if (t >= 12 && t < 15.5) {
        squadPose = 'lencang';
      } else if (t >= 15.5 && t < 17) {
        squadPose = 'sempurna';
      } else {
        squadPose = 'istirahat';
        dantonPose = 'istirahat';
      }
      squadRoot.position.set(0, 0, 0);
      squadRoot.rotation.y = 0;
      cadets.forEach((c, idx) => {
        const b = baseOffsets[idx];
        c.position.x = b.bx * 0.92;
        c.position.z = b.bz * 0.92;
        c.rotation.y = 0;
        applyCadetPose(c, squadPose, time, idx);
      });
      // Danton berdiri di depan barisan mengecek kesiapan pasukan
      danton.position.set(0, 0, 3.6);
      danton.rotation.y = Math.PI;
      applyCadetPose(danton, dantonPose, time);

      // Panitia DP berjalan menyusuri kanan & kiri barisan, berhenti sejenak di tiap saf untuk mengecek personel satu per satu!
      if (panitia) {
        // 10 titik cek: 5 saf sisi kanan (+X), lalu 5 saf sisi kiri (-X)
        const stops = [
          [2.15, -2.4, -Math.PI / 2],
          [2.15, -1.2, -Math.PI / 2],
          [2.15, 0.0, -Math.PI / 2],
          [2.15, 1.2, -Math.PI / 2],
          [2.15, 2.4, -Math.PI / 2],
          [-2.15, 2.4, Math.PI / 2],
          [-2.15, 1.2, Math.PI / 2],
          [-2.15, 0.0, Math.PI / 2],
          [-2.15, -1.2, Math.PI / 2],
          [-2.15, -2.4, Math.PI / 2],
        ];
        const segDur = 2.0; // 0.85s jalan ke saf berikutnya + 1.15s berhenti mengecek & mencentang clipboard
        const totalDur = stops.length * segDur;
        const pt = time % totalDur;
        const idx = Math.floor(pt / segDur);
        const nextIdx = (idx + 1) % stops.length;
        const localT = pt - idx * segDur;
        const cur = stops[idx];
        const nxt = stops[nextIdx];

        if (localT < 0.85) {
          const p = smooth(localT / 0.85);
          panitia.position.x = lerp(cur[0], nxt[0], p);
          panitia.position.z = lerp(cur[1], nxt[1], p);
          panitia.rotation.y = Math.atan2(nxt[0] - cur[0], nxt[1] - cur[1]);
          applyCadetPose(panitia, 'biasa', time);
          panitia.userData.leftArm.rotation.x = -0.75; // tetap memegang clipboard
        } else {
          panitia.position.x = nxt[0];
          panitia.position.z = nxt[1];
          panitia.rotation.y = nxt[2];
          applyCadetPose(panitia, 'sempurna', time);
          // Tangan kiri memegang clipboard, tangan kanan menulis/mencentang daftar personel!
          panitia.userData.leftArm.rotation.x = -0.95;
          panitia.userData.rightArm.rotation.x = -0.9 + Math.sin(time * 12) * 0.16;
          panitia.userData.rightArm.rotation.z = 0.25;
        }
      }
      return;
    }

    if (mode === 'upacara') {
      // TATA UPACARA BENDERA (siklus 32 detik):
      // 0-4s Lencang Kanan | 4-8s Danton Laporan & Hormat ke Podium | 8-14s Hormat Bendera Serentak
      // 14-18s Istirahat di Tempat (Amanat) | 18-25s Defile Langkah Tegap Maju | 25-32s Kembali ke Formasi
      const t = time % 32;
      let squadZ = -1.5;
      let squadYaw = 0;
      let squadPose = 'sempurna';
      let dantonX = -2.45;
      let dantonZ = 2.8;
      let dantonYaw = 0;
      let dantonPose = 'sempurna';

      if (t < 4) {
        squadPose = t > 0.8 && t < 3.4 ? 'lencang' : 'sempurna';
        dantonPose = 'sempurna';
      } else if (t < 8) {
        // Danton langkah tegap maju ke podium lalu hormat laporan
        if (t < 5.6) {
          const p = smooth((t - 4) / 1.6);
          dantonX = lerp(-2.45, -1.15, p);
          dantonZ = lerp(2.8, 7.0, p);
          dantonYaw = 0;
          dantonPose = 'tegap';
        } else if (t < 7.0) {
          dantonX = -1.15;
          dantonZ = 7.0;
          dantonYaw = 0;
          dantonPose = 'hormat';
        } else {
          const p = smooth((t - 7.0) / 1.0);
          dantonX = lerp(-1.15, -2.45, p);
          dantonZ = lerp(7.0, 2.8, p);
          dantonYaw = Math.PI;
          dantonPose = 'biasa';
        }
        squadPose = 'sempurna';
      } else if (t < 14) {
        // Penghormatan Bendera Merah Putih serentak!
        squadPose = 'hormat';
        dantonYaw = 0;
        dantonPose = 'hormat';
      } else if (t < 18) {
        // Istirahat di Tempat Grak (Amanat Pembina)
        squadPose = 'istirahat';
        dantonYaw = 0;
        dantonPose = 'istirahat';
      } else if (t < 25) {
        // Defile Langkah Tegap Maju melewati Podium & Tiang Bendera
        const p = smooth((t - 18) / 6.2);
        squadZ = lerp(-1.5, 5.6, p);
        squadYaw = 0;
        squadPose = t < 24.4 ? 'tegap' : 'sempurna';
        dantonX = -2.55;
        dantonZ = squadZ + 1.4;
        dantonYaw = 0;
        dantonPose = t > 20.5 && t < 23.8 ? 'hormat' : 'tegap';
      } else if (t < 26.2) {
        // Balik Kanan Grak
        const p = smooth((t - 25) / 1.2);
        squadZ = 5.6;
        squadYaw = lerp(0, Math.PI, p);
        squadPose = 'sempurna';
        dantonX = -2.55;
        dantonZ = 7.0;
        dantonYaw = lerp(0, Math.PI, p);
        dantonPose = 'sempurna';
      } else if (t < 30.8) {
        // Langkah Biasa kembali ke posisi semula
        const p = smooth((t - 26.2) / 4.6);
        squadZ = lerp(5.6, -1.5, p);
        squadYaw = Math.PI;
        squadPose = 'biasa';
        dantonX = -2.55;
        dantonZ = squadZ - 1.4;
        dantonYaw = Math.PI;
        dantonPose = 'biasa';
      } else {
        // Balik Kanan kembali menghadap Podium
        const p = smooth((t - 30.8) / 1.2);
        squadZ = -1.5;
        squadYaw = lerp(Math.PI, Math.PI * 2, p);
        squadPose = 'sempurna';
        dantonX = lerp(2.55, 2.45, p);
        dantonZ = lerp(-2.9, 2.8, p);
        dantonYaw = lerp(Math.PI, Math.PI * 0.85, p);
        dantonPose = 'sempurna';
      }

      squadRoot.position.set(0, 0, squadZ);
      squadRoot.rotation.y = squadYaw;
      cadets.forEach((c, idx) => {
        const b = baseOffsets[idx];
        c.position.x = b.bx;
        c.position.z = b.bz;
        c.rotation.y = 0;
        applyCadetPose(c, squadPose, time);
      });
      danton.position.set(dantonX, 0, dantonZ);
      danton.rotation.y = dantonYaw;
      applyCadetPose(danton, dantonPose, time);
      return;
    }

    if (mode === 'lomba_sd') {
      // ALUR RESMI POS SD/MI (25 x 14 M — siklus 34 detik):
      // 0-4s Masuk dari garis START (Selatan-Timur) -> 4-28s Tampil PBB Dasar -> 28-34s Keluar lewat garis FINISH (Barat-Utara)!
      const t = time % 34;
      let squadX = 0;
      let squadZ = -2.0;
      let squadYaw = 0;
      let colScale = 1.0;
      let cadetYaw = 0;
      let squadPose = 'sempurna';
      let dantonPose = 'sempurna';

      if (t < 4) {
        // Masuk arena dari garis kotak-kotak START (Selatan-Timur) ke tengah!
        const p = smooth(t / 3.6);
        squadX = lerp(-8.8, 0, p);
        squadZ = lerp(-3.0, -2.0, p);
        squadYaw = t < 3.4 ? Math.PI / 2 : lerp(Math.PI / 2, 0, smooth((t - 3.4) / 0.6));
        squadPose = t < 3.5 ? 'tegap' : 'sempurna';
      } else if (t < 8) {
        squadPose = t > 4.6 && t < 7.4 ? 'hormat' : 'sempurna';
        dantonPose = squadPose;
      } else if (t < 11) {
        const pTurn = smooth((t - 8) / 0.8);
        const pOpen = smooth((t - 8.9) / 1.4);
        cadetYaw = lerp(0, -Math.PI / 2, pTurn);
        colScale = lerp(1.0, 1.48, pOpen);
        squadPose = t > 8.9 && t < 10.4 ? 'biasa' : 'sempurna';
      } else if (t < 14) {
        const pClose = smooth((t - 11) / 1.4);
        const pTurn = smooth((t - 12.6) / 0.9);
        colScale = lerp(1.48, 1.0, pClose);
        cadetYaw = lerp(-Math.PI / 2, 0, pTurn);
        squadPose = t < 12.4 ? 'biasa' : 'sempurna';
      } else if (t < 20) {
        const p = smooth((t - 14) / 5.4);
        squadZ = lerp(-2.0, 2.2, p);
        squadPose = t < 19.5 ? 'tegap' : 'sempurna';
      } else if (t < 22.5) {
        const p = smooth((t - 20) / 1.1);
        squadZ = 2.2;
        squadYaw = lerp(0, Math.PI, p);
        squadPose = t > 21.2 ? 'biasa' : 'sempurna';
      } else if (t < 27.5) {
        const p = smooth((t - 22.5) / 4.6);
        squadZ = lerp(2.2, -2.0, p);
        squadYaw = Math.PI;
        squadPose = t < 27.1 ? 'lari' : 'sempurna';
      } else if (t < 29) {
        // Hormat penutup sebelum keluar FINISH
        squadYaw = 0;
        squadPose = 'hormat';
        dantonPose = 'hormat';
      } else {
        // Langkah Tegap keluar arena menuju garis kotak-kotak FINISH (Barat-Utara)!
        const p = smooth((t - 29) / 4.6);
        squadX = lerp(0, 8.8, p);
        squadZ = lerp(-2.0, 4.6, p);
        squadYaw = Math.atan2(8.8, 6.6);
        squadPose = 'tegap';
      }

      squadRoot.position.set(squadX, 0, squadZ);
      squadRoot.rotation.y = squadYaw;
      cadets.forEach((c, idx) => {
        const b = baseOffsets[idx];
        c.position.x = b.bx * colScale;
        c.position.z = b.bz;
        c.rotation.y = cadetYaw;
        applyCadetPose(c, squadPose, time);
      });
      // Danton berdiri tepat di titik tengah KOTAK DANTON resmi (-8.6, -4.8 -> local x=-4.8, z=8.6)!
      danton.position.set(-4.8, 0, 8.6);
      danton.rotation.y = Math.PI;
      applyCadetPose(danton, dantonPose, time);
      return;
    }

    // ALUR RESMI POS SMP/MTs (26 x 15 M — siklus 36 detik):
    // 0-4s Masuk dari garis START (Utara) -> 4-30s Tampil PBB + Patroli + Formasi V + Variasi + Lingkaran -> 30-36s Keluar lewat garis FINISH (Selatan)!
    const t = time % 36;
    let squadX = 0;
    let squadZ = 0;
    let squadYaw = 0;
    let morphV = 0;
    let morphCircle = 0;
    let squadPose = 'sempurna';
    let dantonPose = 'sempurna';

    if (t < 4) {
      // Masuk dari garis START (Utara: local +X) menuju tengah arena!
      const p = smooth(t / 3.5);
      squadX = lerp(8.8, 0, p);
      squadZ = lerp(1.5, 0, p);
      squadYaw = t < 3.4 ? -Math.PI / 2 : lerp(-Math.PI / 2, 0, smooth((t - 3.4) / 0.6));
      squadPose = t < 3.5 ? 'tegap' : 'sempurna';
    } else if (t < 7.5) {
      squadPose = t > 4.5 && t < 7.0 ? 'hormat' : 'sempurna';
      dantonPose = squadPose;
    } else if (t < 15.5) {
      // Patroli Langkah Tegap mengelilingi persegi panjang di dalam arena 21x12.2m
      const seg = (t - 7.5) / 2.0;
      squadPose = 'tegap';
      if (seg < 1) {
        const p = smooth(seg);
        squadX = lerp(-3.2, 3.2, p);
        squadZ = -1.6;
        squadYaw = Math.PI / 2;
      } else if (seg < 2) {
        const p = smooth(seg - 1);
        squadX = 3.2;
        squadZ = lerp(-1.6, 1.6, p);
        squadYaw = 0;
      } else if (seg < 3) {
        const p = smooth(seg - 2);
        squadX = lerp(3.2, -3.2, p);
        squadZ = 1.6;
        squadYaw = -Math.PI / 2;
      } else {
        const p = smooth(seg - 3);
        squadX = lerp(-3.2, 0, p);
        squadZ = lerp(1.6, 0, p);
        squadYaw = Math.PI;
      }
    } else if (t < 20) {
      const p = smooth((t - 15.5) / 2.6);
      morphV = p;
      squadYaw = lerp(Math.PI, 0, smooth((t - 15.5) / 1.0));
      squadPose = p < 0.95 ? 'lari' : 'sempurna';
    } else if (t < 24.5) {
      morphV = 1;
      squadPose = 'variasi';
      dantonPose = 'variasi';
    } else if (t < 28.5) {
      if (t < 26.5) {
        const p = smooth((t - 24.5) / 1.4);
        morphV = 1 - p;
        morphCircle = p;
        squadPose = p < 0.85 ? 'lari' : 'hormat';
      } else {
        const p = smooth((t - 26.5) / 1.8);
        morphCircle = 1 - p;
        squadPose = p < 0.9 ? 'lari' : 'sempurna';
      }
    } else if (t < 31) {
      squadPose = 'hormat';
      dantonPose = 'hormat';
    } else {
      // Langkah Tegap keluar arena menuju garis FINISH (Selatan: local -X)!
      const p = smooth((t - 31) / 4.6);
      squadX = lerp(0, -8.8, p);
      squadZ = lerp(0, 1.5, p);
      squadYaw = -Math.PI / 2;
      squadPose = 'tegap';
    }

    squadRoot.position.set(squadX, 0, squadZ);
    squadRoot.rotation.y = squadYaw;

    cadets.forEach((c, idx) => {
      const b = baseOffsets[idx];
      const vWing = idx === 0 ? 0 : idx % 2 === 1 ? 1 : -1;
      const vRank = Math.ceil(idx / 2);
      const vx = vWing * vRank * 0.58;
      const vz = 2.6 - vRank * 0.68;

      const ang = (idx / cadets.length) * Math.PI * 2;
      const cx = Math.sin(ang) * 3.4;
      const cz = Math.cos(ang) * 3.0;

      const baseWeight = 1 - morphV - morphCircle;
      c.position.x = b.bx * baseWeight + vx * morphV + cx * morphCircle;
      c.position.z = b.bz * baseWeight + vz * morphV + cz * morphCircle;
      c.rotation.y = morphCircle > 0.25 ? ang * morphCircle : 0;
      applyCadetPose(c, squadPose, time, idx);
    });

    // Danton berdiri tepat di dalam KOTAK DANTON resmi (sebelah kanan Tenda Juri Biru!)
    danton.position.set(-4.2, 0, 7.2);
    danton.rotation.y = Math.PI;
    applyCadetPose(danton, dantonPose, time);
  }

  return { group, update };
}

export function buildPlayerAvatar() {
  return buildRealisticTontiAvatar();
}

// ============================================================================
// 9. EMBUNG DETAIL + POHON ORGANIK + RUMAH WARGA SEDAYU (GTA WORLD BUILDING!)
// ============================================================================

function createRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

function createWaterShimmerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0, '#134e4a');
  grad.addColorStop(0.5, '#1b645e');
  grad.addColorStop(1, '#114440');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  for (let i = 0; i < 200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 128;
    const len = 8 + Math.random() * 28;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(186, 230, 253, 0.16)' : 'rgba(15, 23, 42, 0.15)';
    ctx.fillRect(x, y, len, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const PALM_FROND_GEO = makePalmFrondGeometry();
PALM_FROND_GEO.userData.campusLod = (() => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, 1.3,.35,.32, 2.6,-.67,0, 0,0,0, 2.6,-.67,0, 1.3,.35,-.32],3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(18).fill(.9),3)); geo.computeVertexNormals(); return geo; })();
const PALM_FROND_MAT = makeLeafMaterial(0x427540, .84);
const PALM_TRUNK_GEO = new THREE.CylinderGeometry(.14,.24,4.4,9);
const PALM_TRUNK_MAT = new THREE.MeshStandardMaterial({color:0x735238,roughness:.95});
function buildPalmTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(PALM_TRUNK_GEO,PALM_TRUNK_MAT);
  trunk.position.y=2.2; trunk.castShadow=true;
  g.add(trunk);
  for(let i=0;i<10;i++) {
    const frond=new THREE.Mesh(PALM_FROND_GEO,PALM_FROND_MAT);
    frond.position.y=4.36;
    frond.rotation.set(0,i*2.399963,(i%3-1)*.16);
    frond.scale.setScalar(.72+(i%3)*.10);
    frond.castShadow=i<3;
    g.add(frond);
  }
  g.scale.setScalar(scale);
  return g;
}

// Organic multi-tiered sunlit tropical shade tree (bercabang, gradasi daun gelap-terang, + bayangan kontak lembut di tanah!)
const TREE_GEO = {
  trunk: new THREE.CylinderGeometry(0.18, 0.38, 3.1, 8),
  branch: new THREE.CylinderGeometry(0.08, 0.14, 1.45, 6),
  // One extra subdivision improves foliage silhouettes; all crowns stay instanced.
  leaf: makeCanopyGeometry(),
  groundShadow: new THREE.CircleGeometry(2.35, 12),
};
TREE_GEO.groundShadow.rotateX(-Math.PI / 2);
TREE_GEO.leaf.userData.campusLod = makeCanopyGeometry(1, 8);

const TREE_MATS = {
  trunk: new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.92, metalness: 0.02 }),
  darkLeaf: makeLeafMaterial(0x244828, .91),
  midLeaf: makeLeafMaterial(0x38633b, .87),
  sunLeaf: makeLeafMaterial(0x62854a, .83),
  highlightLeaf: makeLeafMaterial(0x799957, .80),
};

export function buildTree(scale = 1) {
  const g = new THREE.Group();
  const shadowDisc = new THREE.Mesh(TREE_GEO.groundShadow, CADET_CONTACT_SHADOW_MAT);
  shadowDisc.position.y = 0.03;
  g.add(shadowDisc);

  const trunk = new THREE.Mesh(TREE_GEO.trunk, TREE_MATS.trunk);
  trunk.position.y = 1.55;
  trunk.castShadow = true;
  g.add(trunk);

  // 2 Cabang utama menyebar ke tajuk
  const br1 = new THREE.Mesh(TREE_GEO.branch, TREE_MATS.trunk);
  br1.position.set(-0.42, 2.55, 0.25);
  br1.rotation.set(0.32, 0, 0.55);
  const br2 = new THREE.Mesh(TREE_GEO.branch, TREE_MATS.trunk);
  br2.position.set(0.45, 2.65, -0.2);
  br2.rotation.set(-0.25, 0, -0.52);
  g.add(br1, br2);

  const puffs = [
    [0, 3.55, 0, 1.85, TREE_MATS.darkLeaf, true],
    [-1.15, 3.25, 0.68, 1.32, TREE_MATS.darkLeaf, false],
    [1.15, 3.32, -0.62, 1.36, TREE_MATS.midLeaf, false],
    [0.75, 3.45, 0.85, 1.25, TREE_MATS.midLeaf, false],
    [-0.78, 3.5, -0.88, 1.22, TREE_MATS.midLeaf, false],
    [0.35, 4.55, 0.32, 1.35, TREE_MATS.sunLeaf, false],
    [-0.55, 4.35, -0.45, 1.2, TREE_MATS.sunLeaf, false],
    [0.12, 5.1, 0.08, 0.92, TREE_MATS.highlightLeaf, false],
  ];
  puffs.forEach(([px, py, pz, r, mat, casts], idx) => {
    const s = new THREE.Mesh(TREE_GEO.leaf, mat);
    s.position.set(px, py, pz);
    s.rotation.set(idx * 0.7, idx * 1.1, idx * 0.5);
    s.scale.set(r * 1.12, r * 0.78, r * 1.06);
    if (casts) s.castShadow = true;
    g.add(s);
  });

  if (scale !== 1) g.scale.setScalar(scale);
  return g;
}

// Pohon muda berpagar sangkar kayu hijau-sage (persis foto 23.48.37 & 23.49.35!)
function buildCagedYoungTree() {
  const g = new THREE.Group();
  const cageMat = new THREE.MeshStandardMaterial({ color: 0x5c6f4b, roughness: 0.85 });
  [
    [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6],
  ].forEach(([cx, cz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.1), cageMat);
    p.position.set(cx, 0.7, cz);
    g.add(p);
  });
  [0.45, 1.15].forEach((ry) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.09, 1.3), cageMat);
    r.position.y = ry;
    g.add(r);
  });
  const sapling = buildTree(0.45);
  sapling.position.y = 0.1;
  g.add(sapling);
  return g;
}

// Rumah warga beratap genteng terakota di luar pagar kampus (persis drone 23.51.21!)
const VILLAGE_FRAME = new THREE.MeshStandardMaterial({color:0x5d5044,roughness:.85});
const VILLAGE_GLASS = new THREE.MeshStandardMaterial({color:0x263d4a,roughness:.24,metalness:.12});
const VILLAGE_DOOR = new THREE.MeshStandardMaterial({color:0x705038,roughness:.82});
const VILLAGE_TRIM = new THREE.MeshStandardMaterial({color:0xbcb3a4,roughness:.94});
function buildVillageHouse(w = 9, d = 7, roofColor = '#9a3b26') {
  const g = new THREE.Group();
  function box(w,h,d,x,y,z,mat,shadows=false) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);
    mesh.castShadow=shadows; mesh.receiveShadow=true;
    g.add(mesh); return mesh;
  }
  box(w,3.6,d,0,1.8,0,new THREE.MeshStandardMaterial({color:0xeae5dc,roughness:.88}),true);
  box(w+.06,.26,d+.06,0,.13,0,VILLAGE_TRIM);
  box(w+.34,.16,d+.34,0,3.57,0,VILLAGE_FRAME);
  const roof = createHippedRoof(w+.4,d+.4,2.3,.7,new THREE.MeshStandardMaterial({
    map:createRoofTileTexture(roofColor,'#591e12'),roughness:.82,
  }));
  roof.position.y=3.6; g.add(roof);
  for (const side of [-1,1]) {
    const z=side*(d/2+.035);
    box(.94,2.24,.13,0,1.16,z,VILLAGE_FRAME);
    box(.78,2.08,.15,0,1.14,z+side*.04,VILLAGE_DOOR);
    for(const x of [-w*.28,w*.28]) {
      box(1.45,1.34,.14,x,1.99,z,VILLAGE_FRAME);
      box(1.25,1.13,.16,x,1.99,z+side*.035,VILLAGE_GLASS);
      const m=z+side*.135;
      box(.055,1.13,.045,x,1.99,m,VILLAGE_TRIM);
      box(1.25,.055,.045,x,1.99,m,VILLAGE_TRIM);
      box(1.65,.10,.28,x,1.27,z+side*.055,VILLAGE_TRIM);
    }
  }
  for(const side of [-1,1]) {
    const x=side*(w/2+.04);
    for(const z of [-d*.24,d*.24]) {
      box(.15,1.15,1.14,x,1.98,z,VILLAGE_FRAME);
      box(.16,.98,.98,x+side*.04,1.98,z,VILLAGE_GLASS);
      box(.06,.98,.055,x+side*.14,1.98,z,VILLAGE_TRIM);
    }
  }
  return g;
}

// --- TEKSTUR KHUSUS AREA EMBUNG MU'ALLIMIN & PLAZA KAYU (dari 22 foto referensi!) ---
function createWoodTilePlazaTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b98255';
  ctx.fillRect(0, 0, 512, 512);

  // Grid keramik motif kayu coklat hangat 4x4 (persis foto 17.24.29 (1)!)
  const tile = 128;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * tile;
      const y = row * tile;
      const shade = ((row * 3 + col * 5) % 4) * 6 - 9;
      ctx.fillStyle = `rgb(${188 + shade}, ${134 + shade}, ${88 + shade})`;
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

      // Serat kayu halus
      ctx.strokeStyle = 'rgba(110, 65, 32, 0.22)';
      ctx.lineWidth = 2;
      for (let g = 8; g < tile - 6; g += 11) {
        ctx.beginPath();
        ctx.moveTo(x + 3, y + g);
        ctx.bezierCurveTo(x + 42, y + g + 3, x + 86, y + g - 3, x + tile - 3, y + g);
        ctx.stroke();
      }
    }
  }
  // Nat keramik gelap tipis
  ctx.strokeStyle = 'rgba(62, 38, 22, 0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * tile, 0);
    ctx.lineTo(i * tile, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * tile);
    ctx.lineTo(512, i * tile);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.campusSurface = 'wood';
  return tex;
}

function createRedDiamondBrickTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#784846';
  ctx.fillRect(0, 0, 256, 256);

  // Pola paving bata merah-kecoklatan diagonal (persis jogging track foto 17.24.22 & 17.24.27!)
  ctx.strokeStyle = 'rgba(42, 26, 24, 0.65)';
  ctx.lineWidth = 3;
  const step = 32;
  for (let i = -256; i < 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + 256, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }
  // Variasi warna bata
  for (let r = 0; r < 40; r++) {
    ctx.fillStyle = r % 2 === 0 ? 'rgba(155, 88, 78, 0.25)' : 'rgba(72, 46, 46, 0.22)';
    ctx.fillRect((r * 53) % 240, (r * 37) % 240, 22, 22);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.45, 0.45);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.campusSurface = 'stone';
  return tex;
}

function createNaturalStoneStepTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c8b89b';
  ctx.fillRect(0, 0, 256, 128);

  // Mozaik batu alam krem-coklat-abu (persis undakan amphitheater foto 17.24.23 & 17.24.28 (1)!)
  const palette = ['#d6c5a7', '#bfa888', '#a89274', '#dfd3bc', '#988369'];
  for (let row = 0; row < 4; row++) {
    let x = 0;
    let idx = row * 7;
    while (x < 256) {
      const w = 24 + ((idx * 13) % 22);
      ctx.fillStyle = palette[idx % palette.length];
      ctx.fillRect(x + 2, row * 32 + 2, w - 4, 28);
      x += w;
      idx++;
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.55, 0.55);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.campusSurface = 'stone';
  return tex;
}

function createRiverStoneWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b4b8bc';
  ctx.fillRect(0, 0, 256, 128);

  // Talud batu kali hitam-abu dengan nat semen terang (persis foto 17.24.24 & 17.24.26!)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 7; col++) {
      const cx = col * 38 + (row % 2) * 18 + 12;
      const cy = row * 32 + 16;
      const rx = 14 + ((row * 3 + col) % 5);
      const ry = 11 + ((col * 2 + row) % 4);
      const shade = 48 + ((row * 17 + col * 23) % 44);
      ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 6})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, ((col % 3) - 1) * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.campusSurface = 'stone';
  return tex;
}

function createEmbungSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 1024, 192);

  // Logo PUPR kotak kuning-biru di kiri + tulisan 3D "EMBUNG MU'ALLIMIN" krem-emas berbingkai biru tua (persis foto 17.24.24 (1)!)
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(18, 34, 86, 124);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(28, 44, 66, 104);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 44px sans-serif';
  ctx.fillText('PU', 31, 112);

  ctx.font = '900 76px sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#1e3a8a';
  ctx.strokeText("EMBUNG MU'ALLIMIN", 122, 128, 875);
  ctx.fillStyle = '#f2d3a2';
  ctx.fillText("EMBUNG MU'ALLIMIN", 122, 128, 875);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKweekschoolGateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e7e4dc';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#b6b0a2';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#6b6558';
  ctx.textAlign = 'center';
  ctx.font = '700 32px serif';
  ctx.fillText(': KWEEKSCHOOL :', 256, 68);
  ctx.font = '700 34px serif';
  ctx.fillText('MOEHAMMADIJAH', 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPerimeterRosterWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  // Bawah: dinding batako abu-kecoklatan
  ctx.fillStyle = '#9e978b';
  ctx.fillRect(0, 96, 256, 160);
  ctx.strokeStyle = 'rgba(65, 60, 54, 0.45)';
  ctx.lineWidth = 2;
  for (let y = 96; y < 256; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let r = 0; r < 6; r++) {
    for (let x = (r % 2) * 28; x < 256; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, 96 + r * 26);
      ctx.lineTo(x, 122 + r * 26);
      ctx.stroke();
    }
  }
  // Atas: strip roster beton berlubang (persis foto 17.24.24 & 17.24.28!)
  ctx.fillStyle = '#b6b0a6';
  ctx.fillRect(0, 16, 256, 80);
  ctx.fillStyle = '#474c52';
  for (let rx = 8; rx < 252; rx += 22) {
    for (let ry = 24; ry < 88; ry += 22) {
      ctx.beginPath();
      ctx.arc(rx + 8, ry + 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Lis beton putih atas
  ctx.fillStyle = '#e2e5e9';
  ctx.fillRect(0, 0, 256, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(16, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEmbungWaterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  // Air embung hijau zaitun-zamrud realistis persis foto drone ortofoto 17.41.39!
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#4f6333');
  grad.addColorStop(0.5, '#5d733d');
  grad.addColorStop(1, '#43562a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(170, 198, 132, 0.16)' : 'rgba(38, 56, 22, 0.18)';
    ctx.beginPath();
    ctx.ellipse((i * 73) % 512, (i * 41) % 256, 26 + (i % 18), 4 + (i % 5), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.16, 0.16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildEmbungPark(lampMaterials) {
  const g = new THREE.Group();
  g.position.set(6, 0, 62);

  // PBR Materials
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x457d36, roughness: 0.92 });
  const woodTileMat = new THREE.MeshStandardMaterial({ map: createWoodTilePlazaTexture(), roughness: 0.58 });
  const woodWallMat = new THREE.MeshStandardMaterial({ color: 0x99653e, roughness: 0.72 });
  const brickTrackMat = new THREE.MeshStandardMaterial({ map: createRedDiamondBrickTexture(), roughness: 0.82 });
  const stoneStepMat = new THREE.MeshStandardMaterial({ map: createNaturalStoneStepTexture(), roughness: 0.78 });
  const riverStoneMat = new THREE.MeshStandardMaterial({ map: createRiverStoneWallTexture(), roughness: 0.88 });
  const concreteCapMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.75 });
  const darkStonePlanterMat = new THREE.MeshStandardMaterial({ color: 0x5c636a, roughness: 0.82 });
  const darkCapMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.7 });
  const exposedConcreteMat = new THREE.MeshStandardMaterial({ color: 0x8d949b, roughness: 0.84 });
  const woodDoorMat = new THREE.MeshStandardMaterial({ color: 0x6b2d14, roughness: 0.62 });
  const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.16, metalness: 0.65 });
  const picketFenceMat = new THREE.MeshStandardMaterial({
    map: createWhiteRailingTexture(),
    transparent: true,
    roughness: 0.45,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const blueBollardMat = new THREE.MeshStandardMaterial({ color: 0x1d68b8, roughness: 0.55 });
  const silverMetalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.38, metalness: 0.65 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x2a2422, roughness: 0.5, metalness: 0.5 });
  const perimWallMat = new THREE.MeshStandardMaterial({ map: createPerimeterRosterWallTexture(), roughness: 0.84 });
  const whitePillarMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.78 });

  // 1. PLAZA TERAKOTA / KERAMIK KAYU TRAPEZOIDAL LUAS DI BARAT EMBUNG (persis ortofoto drone 17.41.39!)
  const trapPlazaShape = new THREE.Shape();
  trapPlazaShape.moveTo(-16.5, -18.0);
  trapPlazaShape.lineTo(-47.5, -14.5);
  trapPlazaShape.lineTo(-52.5, 11.5);
  trapPlazaShape.lineTo(-22.0, 14.5);
  trapPlazaShape.lineTo(-16.5, 10.5);
  trapPlazaShape.closePath();
  const woodPlaza = new THREE.Mesh(
    new THREE.ExtrudeGeometry(trapPlazaShape, { depth: 0.09, bevelEnabled: false }),
    woodTileMat
  );
  woodPlaza.rotation.x = Math.PI / 2;
  woodPlaza.position.set(0, 0.09, 0);
  woodPlaza.receiveShadow = true;
  g.add(woodPlaza);

  // Lis beton tepi & deretan planter pohon hias di sisi selatan plaza terakota (persis foto drone 17.41.39, bebas Pos SMP!)
  const southPlanterCurb = new THREE.Mesh(new THREE.BoxGeometry(27.5, 0.32, 0.95), concreteCapMat);
  southPlanterCurb.position.set(-37.0, 0.24, 12.2);
  southPlanterCurb.rotation.y = -0.09;
  g.add(southPlanterCurb);
  [-47.5, -42.5, -37.5, -32.5, -27.5].forEach((tx, idx) => {
    const shrub = buildTree(0.32 + (idx % 2) * 0.06);
    shrub.position.set(tx, 0.28, 12.2 + (tx + 37) * 0.09);
    g.add(shrub);
  });

  // Jembatan / Jalur Masuk Beton Lurus dari Dermaga Selatan Embung menuju Jl. Soetarto (persis tengah kiri foto drone!)
  const southBridgeWalk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 12.5), concreteCapMat);
  southBridgeWalk.position.set(0.5, 0.08, 14.2);
  southBridgeWalk.receiveShadow = true;
  g.add(southBridgeWalk);
  [-2.05, 2.05].forEach((cx) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 12.2), whitePillarMat);
    curb.position.set(0.5 + cx, 0.18, 14.2);
    g.add(curb);
  });

  // 3 Kantong Taman Lengkung + Bangku di sepanjang Promenade Selatan Embung & Kebun Hijau Tenggara (persis foto drone!)
  [-13.5, 14.5].forEach((px) => {
    const pocket = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.18, 14, 1, false, 0, Math.PI), concreteCapMat);
    pocket.position.set(px, 0.14, 10.6);
    g.add(pocket);
    const pTree = buildTree(0.45);
    pTree.position.set(px, 0.16, 12.2);
    g.add(pTree);
  });
  // Bangunan utilitas beratap abu-abu di sudut tenggara Embung + kebun hijau (persis pojok kiri-bawah Embung di foto drone!)
  const seUtil = new THREE.Group();
  seUtil.position.set(29.5, 0, 12.5);
  const seBody = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.8, 4.4), exposedConcreteMat);
  seBody.position.y = 1.4;
  seBody.castShadow = true;
  const seRoof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.32, 5.0), concreteCapMat);
  seRoof.position.y = 2.95;
  seUtil.add(seBody, seRoof);
  g.add(seUtil);
  [[19.5, 14.8], [23.2, 15.6], [15.5, 15.8], [11.2, 15.4]].forEach(([kx, kz], ki) => {
    const kt = buildTree(0.55 + (ki % 2) * 0.14);
    kt.position.set(kx, 0.08, kz);
    g.add(kt);
  });

  // Pendopo / Gazebo Kecil Atap Abu-Abu di sudut barat daya dekat plaza terakota (persis foto drone!)
  const swGazebo = new THREE.Group();
  swGazebo.position.set(-51.0, 0, 15.5);
  const swPad = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 4.6), concreteCapMat);
  swPad.position.y = 0.12;
  const swRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.35, 4), darkCapMat);
  swRoof.rotation.y = Math.PI / 4;
  swRoof.position.y = 3.25;
  swRoof.castShadow = true;
  swGazebo.add(swPad, swRoof);
  [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].forEach(([px, pz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.5, 0.24), exposedConcreteMat);
    col.position.set(px, 1.4, pz);
    swGazebo.add(col);
  });
  g.add(swGazebo);

  // Penonton di undakan barat, sebagian membawa bendera.
  const specShirtColors = [0xdc2626, 0x2563eb, 0xf8fafc, 0xf59e0b, 0x10b981, 0x7c3aed, 0x0ea5e9, 0xec4899];
  const specCapColors = [0x1e293b, 0xf8fafc, 0xb91c1c, 0x0369a1, 0x065f46, 0x5b21b6, 0x92400e, 0x831843];
  const specFlagPoleGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.72, 5);
  const specFlagClothGeo = new THREE.BoxGeometry(0.38, 0.24, 0.03);
  const specPoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const specShirtMats = specShirtColors.map((col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 }));
  const plazaSpectators = [];

  const buildSeatedSpectator = (seed, baseY) => {
    const shirtCol = specShirtColors[seed % specShirtColors.length];
    const capCol = specCapColors[(seed * 3) % specCapColors.length];
    const sg = createPerson(shirtCol, 0x1e293b, capCol, 'supporter');
    const lArmPivot = sg.userData.leftArm;
    const rArmPivot = sg.userData.rightArm;

    // Sebagian suporter membawa bendera mini warna-warni di tangan kanan!
    if (seed % 3 === 0) {
      const fPole = new THREE.Mesh(specFlagPoleGeo, specPoleMat);
      fPole.position.set(0, -0.78, 0);
      const fCloth = new THREE.Mesh(specFlagClothGeo, specShirtMats[(seed + 2) % specShirtMats.length]);
      fCloth.position.set(0.18, -1.02, 0);
      rArmPivot.add(fPole, fCloth);
    }

    plazaSpectators.push({
      hasFlag: seed % 3 === 0,
      sg,
      lArmPivot,
      rArmPivot,
      baseY,
      phase: seed * 0.85,
      speed: 5.5 + (seed % 4) * 1.15,
      waveIdx: seed,
    });
    return sg;
  };

  // Undakan Duduk 2 Tingkat Keramik Kayu (Area Penonton Barat POS SMP/MTs — rame & bersorak!)
  const westTier1 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.52, 24), woodWallMat);
  westTier1.position.set(-42.2, 0.26, -4.5);
  westTier1.receiveShadow = true;
  g.add(westTier1);
  const westTier2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 24), woodWallMat);
  westTier2.position.set(-43.6, 0.5, -4.5);
  g.add(westTier2);

  // Penonton rame bersorak di kedua tingkat undakan kayu menghadap Timur ke POS SMP/MTs!
  [-14.5, -12.4, -10.3, -8.2, -6.1, -4.0, -1.9, 0.2, 2.3, 4.4, 6.4].forEach((sz, i) => {
    const s1 = buildSeatedSpectator(i, 0.52);
    s1.position.set(-41.9, 0.52, sz);
    s1.rotation.y = Math.PI / 2;
    g.add(s1);
    const s2 = buildSeatedSpectator(i + 11, 1.0);
    s2.position.set(-43.3, 1.0, sz + 0.5);
    s2.rotation.y = Math.PI / 2;
    g.add(s2);
  });

  // REPLIKA GERBANG BERSEJARAH ": KWEEKSCHOOL : MOEHAMMADIJAH" di dinding teras barat (bebas dari Menara Masjid!)
  const kwGroup = new THREE.Group();
  kwGroup.position.set(-44.1, 0.9, -12.5);
  kwGroup.rotation.y = Math.PI / 2;
  const kwWallL = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.3, 0.26), concreteCapMat);
  kwWallL.position.set(-3.6, 1.15, 0);
  const kwWallR = kwWallL.clone();
  kwWallR.position.x = 3.6;
  kwGroup.add(kwWallL, kwWallR);
  [-1.25, 1.25].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.0, 0.48), whitePillarMat);
    pil.position.set(px, 1.5, 0);
    pil.castShadow = true;
    kwGroup.add(pil);
  });
  const kwLintel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 0.56), whitePillarMat);
  kwLintel.position.set(0, 3.1, 0);
  kwLintel.castShadow = true;
  kwGroup.add(kwLintel);
  const kwSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 0.92),
    new THREE.MeshStandardMaterial({ map: createKweekschoolGateTexture(), roughness: 0.72 })
  );
  kwSign.position.set(0, 3.1, 0.3);
  kwGroup.add(kwSign);
  const kwSun = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: 0xe5e0d2, roughness: 0.65 })
  );
  kwSun.rotation.x = Math.PI / 2;
  kwSun.position.set(0, 3.95, 0);
  kwGroup.add(kwSun);
  g.add(kwGroup);

  // 2. JOGGING TRACK BATA MERAH DIAGONAL MELINGKARI EMBUNG (persis foto 17.24.22 & 17.24.27!)
  const outerTrackShape = createRoundedRectShape(49.5, 22.0, 8.2);
  const trackMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(outerTrackShape, { depth: 0.16, bevelEnabled: false }),
    brickTrackMat
  );
  trackMesh.rotation.x = Math.PI / 2;
  trackMesh.position.set(1.5, 0.18, 0);
  trackMesh.receiveShadow = true;
  g.add(trackMesh);

  // 3. AMPHITHEATER BATU ALAM 4 UNDAKAN MELENGKUNG (berlubang di tengah agar rumput & kolam embung terlihat!)
  for (let tier = 0; tier < 4; tier++) {
    const wT = 44.2 - tier * 1.45;
    const dT = 17.8 - tier * 1.25;
    const rT = Math.max(2.8, 6.2 - tier * 0.65);
    const stepShape = createRoundedRectShape(wT, dT, rT);
    stepShape.holes.push(createRoundedRectShape(wT - 1.55, dT - 1.35, Math.max(2.2, rT - 0.55)));
    const stepMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(stepShape, { depth: 0.22, bevelEnabled: false }),
      stoneStepMat
    );
    stepMesh.rotation.x = Math.PI / 2;
    stepMesh.position.set(1.5, 0.86 - tier * 0.18, 0);
    stepMesh.receiveShadow = true;
    g.add(stepMesh);
  }

  // Hamparan Rumput Hijau Landai di sekeliling bibir kolam
  const innerGrass = new THREE.Mesh(
    new THREE.ExtrudeGeometry(createRoundedRectShape(38.4, 13.0, 3.6), { depth: 0.16, bevelEnabled: false }),
    grassMat
  );
  innerGrass.rotation.x = Math.PI / 2;
  innerGrass.position.set(1.5, 0.26, 0);
  innerGrass.receiveShadow = true;
  g.add(innerGrass);

  // 4. KOLAM EMBUNG + AIR HIJAU ALAMI + PAGAR BESI PICKET SILVER MELENGKUNG (persis foto 17.24.23 - 17.24.30!)
  const rimOuter = createRoundedRectShape(34.6, 10.2, 2.8);
  rimOuter.holes.push(createRoundedRectShape(33.2, 8.8, 2.2));
  const rimMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rimOuter, { depth: 0.42, bevelEnabled: false }),
    concreteCapMat
  );
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.set(1.5, 0.52, 0);
  rimMesh.receiveShadow = true;
  g.add(rimMesh);

  const waterTex = createEmbungWaterTexture();
  const waterMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(createRoundedRectShape(33.3, 8.9, 2.2)),
    new THREE.MeshStandardMaterial({
      map: waterTex,
      roughness: 0.22,
      metalness: 0.28,
    })
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(1.5, 0.34, 0);
  waterMesh.receiveShadow = true;
  g.add(waterMesh);

  // Pagar Besi Picket Putih-Silver 4 sisi + lengkung sudut mengikuti bibir kolam!
  const addFenceSeg = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.05), picketFenceMat);
    panel.position.set((x1 + x2) / 2, 1.02, (z1 + z2) / 2);
    panel.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    g.add(panel);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.06), silverMetalMat);
    topRail.position.set((x1 + x2) / 2, 1.54, (z1 + z2) / 2);
    topRail.rotation.y = panel.rotation.y;
    g.add(topRail);
  };
  const pondPts = createRoundedRectShape(34.4, 10.0, 2.7).getSpacedPoints(32);
  for (let i = 0; i < pondPts.length - 1; i++) {
    addFenceSeg(pondPts[i].x + 1.5, pondPts[i].y, pondPts[i + 1].x + 1.5, pondPts[i + 1].y);
  }

  // 5. DERMAGA / VIEWING DECK SELATAN + TANGGA BETON + 4 TIANG RAILING BIRU (persis foto 17.24.24 & 17.24.28!)
  const southDeckGroup = new THREE.Group();
  southDeckGroup.position.set(0.5, 0, 5.2);
  const deckSlab = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 3.2), woodWallMat);
  deckSlab.position.set(0, 0.38, -0.4);
  deckSlab.castShadow = true;
  deckSlab.receiveShadow = true;
  southDeckGroup.add(deckSlab);
  // Pagar besi gelap mengelilingi dermaga
  const deckFrontRail = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 0.95), picketFenceMat);
  deckFrontRail.position.set(0, 1.05, -1.92);
  southDeckGroup.add(deckFrontRail);
  [-3.5, 3.5].forEach((sx) => {
    const sideR = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.95), picketFenceMat);
    sideR.rotation.y = Math.PI / 2;
    sideR.position.set(sx, 1.05, -0.5);
    southDeckGroup.add(sideR);
  });
  // Teras batu kali belakang dermaga + 2 tangga beton kiri-kanan + 4 tiang biru ber-palang silver!
  const upperPad = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.15, 2.6), riverStoneMat);
  upperPad.position.set(0, 0.58, 2.6);
  southDeckGroup.add(upperPad);
  const upperCap = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.16, 2.8), concreteCapMat);
  upperCap.position.set(0, 1.2, 2.6);
  southDeckGroup.add(upperCap);
  [-4.6, 4.6].forEach((sx) => {
    for (let st = 0; st < 4; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.5), concreteCapMat);
      step.position.set(sx, 0.16 + st * 0.24, 1.1 + st * 0.45);
      southDeckGroup.add(step);
    }
  });
  [-3.2, -1.1, 1.1, 3.2].forEach((bx) => {
    const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.1, 0.32), blueBollardMat);
    bollard.position.set(bx, 1.78, 1.6);
    bollard.castShadow = true;
    southDeckGroup.add(bollard);
  });
  [1.65, 2.1].forEach((ry) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.08, 0.08), silverMetalMat);
    bar.position.set(0, ry, 1.6);
    southDeckGroup.add(bar);
  });
  g.add(southDeckGroup);

  // 6. MONUMEN IKONIK "[PUPR] EMBUNG MU'ALLIMIN" DI ATAS TALUD BATU KALI (FULL LURUS menghadap Timur langsung ke Embung!)
  const signGroup = new THREE.Group();
  signGroup.position.set(-24.2, 0, 3.2);
  signGroup.rotation.y = Math.PI / 2;
  const signWall = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.92, 0.72), riverStoneMat);
  signWall.position.y = 0.46;
  signWall.castShadow = true;
  signGroup.add(signWall);
  const signCap = new THREE.Mesh(new THREE.BoxGeometry(11.9, 0.16, 0.88), concreteCapMat);
  signCap.position.y = 0.98;
  signGroup.add(signCap);
  [-4.8, -1.6, 1.6, 4.8].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), darkIronMat);
    leg.position.set(lx, 1.6, 0);
    signGroup.add(leg);
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: createEmbungSignTexture(),
    transparent: true,
    roughness: 0.4,
  });
  // Sisi depan menghadap Embung & sisi belakang tidak terbalik (2 plane saling membelakangi)
  const signFront = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 1.65), signMat);
  signFront.position.set(0, 2.15, 0.1);
  signGroup.add(signFront);
  const signBack = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 1.65), signMat);
  signBack.rotation.y = Math.PI;
  signBack.position.set(0, 2.15, -0.1);
  signGroup.add(signBack);
  g.add(signGroup);

  // 7. GEDUNG POS / RUMAH POMPA BETON EKSPOS ABU-ABU (persis foto 17.24.22, 17.24.26, 17.24.26 (1)!)
  const pumpHouse = new THREE.Group();
  pumpHouse.position.set(-11.8, 0, -14.2);

  // Badan utama beton ekspos + lapisan bawah batu alam abu 1m
  const phBody = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.0, 5.4), exposedConcreteMat);
  phBody.position.set(0, 2.15, 0);
  phBody.castShadow = true;
  phBody.receiveShadow = true;
  pumpHouse.add(phBody);

  const phStonePlinth = new THREE.Mesh(new THREE.BoxGeometry(6.92, 1.15, 5.52), darkStonePlanterMat);
  phStonePlinth.position.set(0, 0.68, 0);
  pumpHouse.add(phStonePlinth);

  // Parapet atap berlubang vertikal (crenellated concrete slots!)
  const phParapet = new THREE.Mesh(new THREE.BoxGeometry(7.05, 0.72, 5.65), exposedConcreteMat);
  phParapet.position.set(0, 4.48, 0);
  phParapet.castShadow = true;
  pumpHouse.add(phParapet);
  for (let sx = -2.9; sx <= 2.95; sx += 0.65) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 5.72), darkCapMat);
    slot.position.set(sx, 4.48, 0);
    pumpHouse.add(slot);
  }

  // Teras masuk mundur + kanopi beton datar + 2 anak tangga batu alam + pintu kayu mahoni ganda
  const phCanopy = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 1.45), exposedConcreteMat);
  phCanopy.position.set(0, 3.45, 3.15);
  phCanopy.castShadow = true;
  pumpHouse.add(phCanopy);
  for (let st = 0; st < 2; st++) {
    const stoop = new THREE.Mesh(new THREE.BoxGeometry(3.2 + st * 0.45, 0.16, 1.1 + st * 0.45), stoneStepMat);
    stoop.position.set(0, 0.24 - st * 0.14, 3.05 + st * 0.15);
    pumpHouse.add(stoop);
  }
  const phDoor = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.35, 0.14), woodDoorMat);
  phDoor.position.set(0, 1.52, 2.72);
  pumpHouse.add(phDoor);

  // Jendela kaca kiri-kanan + 2 celah ventilasi vertikal + kanopi kecil + roster samping
  [-2.35, 2.35].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.55, 0.12), darkGlassMat);
    win.position.set(wx, 1.75, 2.72);
    pumpHouse.add(win);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 0.55), exposedConcreteMat);
    hood.position.set(wx, 3.15, 2.9);
    pumpHouse.add(hood);
    [-0.22, 0.22].forEach((vx) => {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.14), darkCapMat);
      slit.position.set(wx + vx, 2.82, 2.72);
      pumpHouse.add(slit);
    });
  });
  [-1.25, 1.25].forEach((rz) => {
    const roster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 1.35), darkCapMat);
    roster.position.set(-3.44, 2.85, rz);
    pumpHouse.add(roster);
    const rHood = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 1.55), exposedConcreteMat);
    rHood.position.set(-3.62, 3.35, rz);
    pumpHouse.add(rHood);
  });

  // Bangku kayu kecil di samping pos pompa (persis foto 17.24.26!)
  const smallBench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 1.25), woodDoorMat);
  smallBench.position.set(-4.1, 0.28, 1.4);
  pumpHouse.add(smallBench);
  g.add(pumpHouse);

  // Talud Batu Kali di belakang Pos Pompa
  const taludBack = new THREE.Mesh(new THREE.BoxGeometry(26, 2.1, 1.6), riverStoneMat);
  taludBack.position.set(4.5, 1.05, -15.8);
  g.add(taludBack);

  // 8. BAK POHON KOTAK BATU ALAM ABU + POHON PENEDUH + TOREN AIR BIRU (persis foto 17.24.23 & 17.24.27!)
  [
    [-12.5, -8.8, 1.05],
    [-1.5, -8.8, 1.0],
    [10.2, -8.8, 0.95],
    [19.5, -7.8, 0.9],
    [-12.5, 9.6, 0.92],
    [15.5, 9.2, 0.95],
  ].forEach(([px, pz, sc]) => {
    const planter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 2.2), darkStonePlanterMat);
    planter.position.set(px, 0.58, pz);
    planter.castShadow = true;
    g.add(planter);
    const pCap = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.16, 2.42), darkCapMat);
    pCap.position.set(px, 1.1, pz);
    g.add(pCap);
    const tr = buildTree(sc);
    tr.position.set(px, 1.0, pz);
    g.add(tr);
  });

  // Pohon-pohon rindang di sudut luar Plaza Kayu (tidak menabrak undakan penonton maupun matras POS SMP!)
  [
    [-45.8, -16.8, 0.92],
    [-45.8, 8.8, 0.95],
    [-33.5, 9.6, 0.92],
  ].forEach(([tx, tz, sc]) => {
    const tr = buildTree(sc);
    tr.position.set(tx, 0.12, tz);
    g.add(tr);
  });

  // Tangki Air Biru (Toren Biru) ikonik di tepi utara-timur jogging track (persis foto 17.24.27 & 17.24.28 (1)!)
  const toren = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.0, 2.1, 14),
    new THREE.MeshStandardMaterial({ color: 0x16389c, roughness: 0.32, metalness: 0.2 })
  );
  toren.position.set(14.8, 1.45, -10.8);
  toren.castShadow = true;
  g.add(toren);

  // 9. TEMBOK KELILING ROSTER BETON & KAWAT BERDURI DI SELATAN & TIMUR EMBUNG (persis foto 17.24.24 & 17.24.28!)
  const southWall = new THREE.Mesh(new THREE.BoxGeometry(58, 2.6, 0.3), perimWallMat);
  southWall.position.set(0, 1.3, 12.6);
  southWall.castShadow = true;
  g.add(southWall);
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.6, 26), perimWallMat);
  eastWall.position.set(27.8, 1.3, 0);
  eastWall.castShadow = true;
  g.add(eastWall);
  for (let wx = -26; wx <= 27; wx += 4.5) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.85, 0.42), whitePillarMat);
    pil.position.set(wx, 1.42, 12.6);
    g.add(pil);
  }
  // Kawat berduri / razor wire tipis di puncak tembok selatan
  const wireBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 58, 6, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, wireframe: true })
  );
  wireBar.rotation.z = Math.PI / 2;
  wireBar.position.set(0, 2.8, 12.6);
  g.add(wireBar);

  // 10. TIANG LAMPU JALAN SOLAR PANEL RAMPING (khusus di tepi jogging track & pinggir plaza, tidak menabrak Pos SMP!)
  [
    [-24.2, 10.4],
    [-16.8, -9.8],
    [-5.5, -11.4],
    [8.5, -11.4],
    [-8.5, 11.4],
    [10.5, 11.4],
  ].forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 6), silverMetalMat);
    pole.position.set(lx, 2.6, lz);
    g.add(pole);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.45), darkGlassMat);
    panel.position.set(lx, 5.3, lz);
    panel.rotation.x = 0.25;
    g.add(panel);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0,
    });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.24), bulbMat);
    bulb.position.set(lx, 5.15, lz + 0.18);
    g.add(bulb);
    lampMaterials.push(bulbMat);
  });

  let embungTime = 0;
  return {
    group: g,
    waterMesh,
    update(dt) {
      embungTime += dt;
      waterTex.offset.x = (waterTex.offset.x + dt * 0.022) % 1;
      waterTex.offset.y = (waterTex.offset.y + dt * 0.008) % 1;
      // Animasi sorak-sorai penonton undakan kayu (lompat kecil + angkat tangan + ombak suporter!)
      for (const spectator of plazaSpectators) cheerFromStand(spectator, embungTime);
    },
  };
}

export function buildTent(w = 6, d = 6, color = 0x7e22ce) {
  const g = new THREE.Group();
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(w, d) * 0.72, 2.1, 4),
    new THREE.MeshStandardMaterial({ color, roughness: 0.75 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.75;
  roof.castShadow = true;
  g.add(roof);

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.32, d),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 })
  );
  trim.position.y = 2.65;
  g.add(trim);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.35 });
  const hw = w / 2 - 0.28;
  const hd = d / 2 - 0.28;
  [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.7, 6), poleMat);
    p.position.set(px, 1.35, pz);
    g.add(p);
  });

  return g;
}

// Helper tekstur plat nomor Indonesia (AB 1918 MM / B 7124 KGA) & LED tujuan bus pariwisata
const createLicensePlateMat = (plateText = 'AB 1918 MM', bg = '#f8fafc', fg = '#0f172a') => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = fg;
  ctx.font = '900 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 128, 42);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('05 · 29', 128, 76);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.1 });
};

const createBusDestinationMat = () => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText("PARIWISATA • LBB MU'ALLIMIN 2027", 256, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex });
};

// Shared lightweight vehicle materials & wheel geometries (ultra-detail namun tetap super ringan!)
const VEH_SHARED = {
  tireGeo: new THREE.CylinderGeometry(0.38, 0.38, 0.26, 14),
  rimGeo: new THREE.CylinderGeometry(0.24, 0.24, 0.28, 12),
  spokeGeo: new THREE.BoxGeometry(0.42, 0.045, 0.295),
  hubGeo: new THREE.CylinderGeometry(0.08, 0.08, 0.31, 8),
  busTireGeo: new THREE.CylinderGeometry(0.48, 0.48, 0.34, 14),
  busRimGeo: new THREE.CylinderGeometry(0.3, 0.3, 0.36, 12),
  busSpokeGeo: new THREE.BoxGeometry(0.54, 0.06, 0.375),
  motoTireGeo: new THREE.CylinderGeometry(0.26, 0.26, 0.16, 12),
  motoRimGeo: new THREE.CylinderGeometry(0.16, 0.16, 0.18, 10),
  tireMat: new THREE.MeshLambertMaterial({ color: 0x111827 }),
  rimMat: new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.22, metalness: 0.85 }),
  glassMat: new THREE.MeshStandardMaterial({ color: 0x304755, roughness: 0.15, metalness: 0.10, envMapIntensity:1.4 }),
  trimDarkMat: new THREE.MeshLambertMaterial({ color: 0x1e293b }),
  chromeMat: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.16, metalness: 0.92 }),
  headlightMat: new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef08a, emissiveIntensity: 1.5 }),
  taillightMat: new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 1.3 }),
  amberLightMat: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.95 }),
  plateMat: new THREE.MeshLambertMaterial({ color: 0x090d16 }),
  plateWhiteMat: createLicensePlateMat('AB 1918 MM'),
  plateBusMat: createLicensePlateMat('B 7124 KGA', '#facc15', '#0f172a'),
  busDestMat: createBusDestinationMat(),
  whiteAcMat: new THREE.MeshLambertMaterial({ color: 0xf1f5f9 }),
  goldLiveryMat: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.65 }),
};

function addVehicleWheel(parent, x, y, z, isBus = false) {
  const wGroup = new THREE.Group();
  wGroup.position.set(x, y, z);
  const tire = new THREE.Mesh(isBus ? VEH_SHARED.busTireGeo : VEH_SHARED.tireGeo, VEH_SHARED.tireMat);
  tire.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(isBus ? VEH_SHARED.busRimGeo : VEH_SHARED.rimGeo, VEH_SHARED.rimMat);
  rim.rotation.x = Math.PI / 2;
  const spGeo = isBus ? VEH_SHARED.busSpokeGeo : VEH_SHARED.spokeGeo;
  const spoke1 = new THREE.Mesh(spGeo, VEH_SHARED.trimDarkMat);
  const spoke2 = new THREE.Mesh(spGeo, VEH_SHARED.trimDarkMat);
  spoke2.rotation.z = Math.PI / 3;
  const spoke3 = new THREE.Mesh(spGeo, VEH_SHARED.trimDarkMat);
  spoke3.rotation.z = -Math.PI / 3;
  const hub = new THREE.Mesh(VEH_SHARED.hubGeo, VEH_SHARED.chromeMat);
  hub.rotation.x = Math.PI / 2;
  wGroup.add(tire, rim, spoke1, spoke2, spoke3, hub);
  parent.add(wGroup);
}

const VEH_CONTACT_GEO = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI/2);
export function buildCar(color = 0x3b82f6, isBus = false) {
  const g = new THREE.Group();
  const contact = new THREE.Mesh(VEH_CONTACT_GEO, CADET_CONTACT_SHADOW_MAT);
  contact.position.y = .026; contact.scale.set(isBus?5.4:2.5,1,isBus?1.6:1.25);
  g.add(contact);
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({ color, roughness:.30, metalness:.24, clearcoat:.58, clearcoatRoughness:.19 });

  if (isBus) {
    // BUS PARIWISATA INDONESIA (Jetbus SHD Ultra-Detail — panjang 9.8m, kaca ganda, AC Denso atap, spion tanduk, livery, lampu LED!)
    const len = 9.8;
    const wid = 2.52;

    // Bodi utama bawah & atas + bumper depan-belakang gelap
    const lowerBody = new THREE.Mesh(new RoundedBoxGeometry(len,1.35,wid,2,.14), bodyPaintMat);
    lowerBody.position.set(0, 1.12, 0);
    lowerBody.castShadow = true;
    g.add(lowerBody);

    const upperBody = new THREE.Mesh(new RoundedBoxGeometry(len-.15,1.55,wid-.04,2,.16), bodyPaintMat);
    upperBody.position.set(-0.04, 2.52, 0);
    upperBody.castShadow = true;
    g.add(upperBody);

    // Atap melengkung putih-metalik + Unit AC Denso besar di atap
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(len - 0.5, 0.18, wid - 0.25), VEH_SHARED.whiteAcMat);
    roofCap.position.set(-0.1, 3.36, 0);
    g.add(roofCap);
    const acPod = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 1.55), VEH_SHARED.whiteAcMat);
    acPod.position.set(-0.3, 3.55, 0);
    g.add(acPod);
    const acVent = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 1.1), VEH_SHARED.trimDarkMat);
    acVent.position.set(-0.3, 3.72, 0);
    g.add(acVent);

    // Strip livery balap putih & emas di kedua sisi bodi + sekat pintu bagasi bawah
    [-1, 1].forEach((side) => {
      const livery = new THREE.Mesh(new THREE.BoxGeometry(len - 0.4, 0.22, 0.04), VEH_SHARED.goldLiveryMat);
      livery.position.set(0, 1.52, side * (wid / 2 + 0.01));
      g.add(livery);
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(len - 1.25, 1.05, 0.05), VEH_SHARED.glassMat);
      sideGlass.position.set(-0.22, 2.48, side * (wid / 2 - 0.01));
      g.add(sideGlass);
      // Pilar jendela samping hitam
      [-3.4, -1.7, 0, 1.7, 3.3].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.06, 0.07), VEH_SHARED.trimDarkMat);
        pillar.position.set(px, 2.48, side * (wid / 2 - 0.005));
        g.add(pillar);
      });
      // Sekat pintu bagasi bawah
      [-2.2, -0.4, 1.4].forEach((bx) => {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.85, 0.03), VEH_SHARED.trimDarkMat);
        seam.position.set(bx, 0.92, side * (wid / 2 + 0.01));
        g.add(seam);
      });
    });

    // Kaca depan panoramik ganda (SHD Jetbus) + Bando pembatas + 2 Wiper + Papan tujuan
    const frontGlassLower = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, wid - 0.24), VEH_SHARED.glassMat);
    frontGlassLower.position.set(len / 2 - 0.04, 2.08, 0);
    frontGlassLower.rotation.z = 0.06;
    const frontGlassUpper = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, wid - 0.28), VEH_SHARED.glassMat);
    frontGlassUpper.position.set(len / 2 - 0.1, 2.92, 0);
    frontGlassUpper.rotation.z = 0.08;
    const bando = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, wid - 0.22), VEH_SHARED.goldLiveryMat);
    bando.position.set(len / 2 - 0.06, 2.6, 0);
    // Papan LED Tujuan "PARIWISATA • LBB MU'ALLIMIN 2027" + 2 Wiper kaca depan
    const destBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.3), VEH_SHARED.busDestMat);
    destBoard.rotation.y = Math.PI / 2;
    destBoard.position.set(len / 2 - 0.03, 2.9, 0);
    [-0.45, 0.45].forEach((wz) => {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.52, 0.03), VEH_SHARED.trimDarkMat);
      wiper.position.set(len / 2 + 0.01, 1.82, wz);
      wiper.rotation.x = 0.55;
      g.add(wiper);
    });
    g.add(frontGlassLower, frontGlassUpper, bando, destBoard);

    // Grille depan hitam + list krom + emblem + plat nomor kuning pariwisata (B 7124 KGA)
    const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 1.35), VEH_SHARED.trimDarkMat);
    frontGrille.position.set(len / 2 + 0.02, 0.95, 0);
    const chromeBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.48), VEH_SHARED.chromeMat);
    chromeBar.position.set(len / 2 + 0.03, 1.24, 0);
    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.2), VEH_SHARED.plateBusMat);
    frontPlate.rotation.y = Math.PI / 2;
    frontPlate.position.set(len / 2 + 0.075, 0.64, 0);
    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.2), VEH_SHARED.plateBusMat);
    rearPlate.rotation.y = -Math.PI / 2;
    rearPlate.position.set(-len / 2 - 0.055, 0.68, 0);
    g.add(frontGrille, chromeBar, frontPlate, rearPlate);

    // 2 Spion Tanduk Panjang khas Jetbus
    [-1, 1].forEach((side) => {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.06), VEH_SHARED.trimDarkMat);
      stalk.position.set(len / 2 + 0.18, 2.35, side * (wid / 2 + 0.08));
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.16), VEH_SHARED.trimDarkMat);
      mirror.position.set(len / 2 + 0.38, 2.24, side * (wid / 2 + 0.12));
      g.add(stalk, mirror);
    });

    // Lampu utama LED DRL + Foglamp depan + Lampu rem LED belakang + lampu atap
    [-0.9, 0.9].forEach((lz) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.42), VEH_SHARED.headlightMat);
      hl.position.set(len / 2 + 0.03, 0.98, lz);
      const fog = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.22), VEH_SHARED.amberLightMat);
      fog.position.set(len / 2 + 0.03, 0.66, lz * 1.02);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.24), VEH_SHARED.taillightMat);
      tl.position.set(-len / 2 - 0.02, 1.28, lz * 1.05);
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.16), VEH_SHARED.amberLightMat);
      marker.position.set(len / 2 - 0.14, 3.3, lz * 1.02);
      g.add(hl, fog, tl, marker);
    });

    // Kaca belakang + ventilasi mesin belakang
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, wid - 0.35), VEH_SHARED.glassMat);
    rearGlass.position.set(-len / 2 - 0.01, 2.52, 0);
    const engineVent = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 1.5), VEH_SHARED.trimDarkMat);
    engineVent.position.set(-len / 2 - 0.01, 0.95, 0);
    g.add(rearGlass, engineVent);

    // 4 Roda Bus Besar dengan velg alloy perak
    [[-3.0, -1.16], [-3.0, 1.16], [3.1, -1.16], [3.1, 1.16]].forEach(([wx, wz]) => {
      addVehicleWheel(g, wx, 0.48, wz, true);
    });
  } else {
    // MOBIL MPV / SUV MODERN INDONESIA (Avanza/Innova/Pajero Ultra-Detail — kap mesin landai, kaca spion, roof rail, grille krom, LED!)
    const len = 4.45;
    const wid = 1.88;

    // Bodi bawah + bumper depan & belakang
    const chassis = new THREE.Mesh(new RoundedBoxGeometry(len,.72,wid,2,.18), bodyPaintMat);
    chassis.position.set(0, 0.72, 0);
    chassis.castShadow = true;
    g.add(chassis);

    const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.18, wid + 0.04), VEH_SHARED.trimDarkMat);
    lowerSkirt.position.set(0, 0.38, 0);
    g.add(lowerSkirt);

    // Kabin atas + kaca depan miring + kaca belakang miring + kaca samping + pilar
    const cabinBody = new THREE.Mesh(new RoundedBoxGeometry(2.45,.66,wid-.24,2,.12), bodyPaintMat);
    cabinBody.position.set(-0.32, 1.38, 0);
    cabinBody.castShadow = true;
    g.add(cabinBody);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, wid - 0.32), VEH_SHARED.glassMat);
    windshield.position.set(1.02, 1.32, 0);
    windshield.rotation.z = 0.48;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.56, wid - 0.34), VEH_SHARED.glassMat);
    rearGlass.position.set(-1.62, 1.34, 0);
    rearGlass.rotation.z = -0.32;
    g.add(windshield, rearGlass);

    [-1, 1].forEach((side) => {
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.46, 0.05), VEH_SHARED.glassMat);
      sideWin.position.set(-0.34, 1.38, side * (wid / 2 - 0.11));
      g.add(sideWin);
      // Pilar B & C + handle pintu krom + spion samping
      [-0.35, -1.1].forEach((px) => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.07), VEH_SHARED.trimDarkMat);
        pil.position.set(px, 1.38, side * (wid / 2 - 0.105));
        g.add(pil);
      });
      [0.18, -0.75].forEach((hx) => {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), VEH_SHARED.chromeMat);
        handle.position.set(hx, 0.98, side * (wid / 2 + 0.015));
        g.add(handle);
      });
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.2), bodyPaintMat);
      mirror.position.set(0.78, 1.15, side * (wid / 2 + 0.08));
      g.add(mirror);
      // Roof rail perak di atap
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.06), VEH_SHARED.chromeMat);
      rail.position.set(-0.35, 1.74, side * 0.65);
      g.add(rail);
    });

    // Antena sirip hiu (shark-fin) + spoiler belakang sporty + 2 wiper kaca depan + knalpot krom
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), bodyPaintMat);
    fin.position.set(-1.25, 1.78, 0);
    fin.rotation.z = 0.25;
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, wid - 0.28), bodyPaintMat);
    spoiler.position.set(-1.62, 1.7, 0);
    const exhaustTip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8), VEH_SHARED.chromeMat);
    exhaustTip.rotation.z = Math.PI / 2;
    exhaustTip.position.set(-len / 2 - 0.05, 0.34, 0.58);
    g.add(fin, spoiler, exhaustTip);

    [-0.3, 0.3].forEach((wz) => {
      const cWiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.025), VEH_SHARED.trimDarkMat);
      cWiper.position.set(1.22, 1.15, wz);
      cWiper.rotation.set(0.65, 0, 0.48);
      g.add(cWiper);
    });

    // Grille depan hitam + list krom + emblem + plat nomor AB 1918 MM + lampu LED & foglamp depan & belakang
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.96), VEH_SHARED.trimDarkMat);
    grille.position.set(len / 2 + 0.01, 0.72, 0);
    const chromeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 1.1), VEH_SHARED.chromeMat);
    chromeTrim.position.set(len / 2 + 0.02, 0.88, 0);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10), VEH_SHARED.chromeMat);
    badge.rotation.z = Math.PI / 2;
    badge.position.set(len / 2 + 0.04, 0.78, 0);
    const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.16), VEH_SHARED.plateWhiteMat);
    fPlate.rotation.y = Math.PI / 2;
    fPlate.position.set(len / 2 + 0.06, 0.48, 0);
    const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.16), VEH_SHARED.plateWhiteMat);
    rPlate.rotation.y = -Math.PI / 2;
    rPlate.position.set(-len / 2 - 0.06, 0.62, 0);
    g.add(grille, chromeTrim, badge, fPlate, rPlate);

    [-0.68, 0.68].forEach((lz) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.36), VEH_SHARED.headlightMat);
      hl.position.set(len / 2 + 0.02, 0.84, lz);
      const fog = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.18), VEH_SHARED.amberLightMat);
      fog.position.set(len / 2 + 0.03, 0.5, lz * 1.04);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.38), VEH_SHARED.taillightMat);
      tl.position.set(-len / 2 - 0.02, 0.9, lz);
      g.add(hl, fog, tl);
    });

    // 4 Roda dengan velg alloy perak
    [[-1.35, -0.88], [-1.35, 0.88], [1.38, -0.88], [1.38, 0.88]].forEach(([wx, wz]) => {
      addVehicleWheel(g, wx, 0.38, wz, false);
    });
  }

  return g;
}

function buildMotorcycle(color = 0x1e293b, withRider = true) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.24, metalness: 0.55 });

  // Rangka & dek pijakan skutik modern (Vario / NMAX style)
  const floorboard = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.48), VEH_SHARED.trimDarkMat);
  floorboard.position.set(0.02, 0.34, 0);
  g.add(floorboard);

  // Tameng depan aerodinamis + visor gelap + lampu LED depan terang
  const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.68, 0.46), bodyMat);
  frontShield.position.set(0.56, 0.68, 0);
  frontShield.rotation.z = 0.24;
  g.add(frontShield);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.34), VEH_SHARED.glassMat);
  visor.position.set(0.5, 1.08, 0);
  visor.rotation.z = 0.42;
  const headLamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.28), VEH_SHARED.headlightMat);
  headLamp.position.set(0.74, 0.78, 0);
  g.add(visor, headLamp);

  // Stang kemudi + 2 spion kiri-kanan
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 6), VEH_SHARED.trimDarkMat);
  handlebar.rotation.x = Math.PI / 2;
  handlebar.position.set(0.42, 0.98, 0);
  g.add(handlebar);
  [-0.28, 0.28].forEach((mz) => {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.14), VEH_SHARED.trimDarkMat);
    mir.position.set(0.44, 1.12, mz);
    g.add(mir);
  });

  // Bodi belakang + jok hitam ganda + lampu rem LED + knalpot krom
  const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.44), bodyMat);
  rearBody.position.set(-0.34, 0.62, 0);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.38), VEH_SHARED.trimDarkMat);
  seat.position.set(-0.28, 0.84, 0);
  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.22), VEH_SHARED.taillightMat);
  tailLamp.position.set(-0.82, 0.72, 0);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.62, 7), VEH_SHARED.chromeMat);
  exhaust.rotation.z = Math.PI / 2 - 0.18;
  exhaust.position.set(-0.48, 0.34, 0.26);
  g.add(rearBody, seat, tailLamp, exhaust);

  // Suspensi depan teleskopik + spakbor depan + shock belakang + plat nomor belakang
  [-0.1, 0.1].forEach((fz) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.52, 6), VEH_SHARED.chromeMat);
    fork.position.set(0.56, 0.48, fz);
    fork.rotation.z = 0.28;
    g.add(fork);
  });
  const mudguard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.22), bodyMat);
  mudguard.position.set(0.62, 0.54, 0);
  mudguard.rotation.z = -0.18;
  const mPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), VEH_SHARED.plateWhiteMat);
  mPlate.rotation.y = -Math.PI / 2;
  mPlate.position.set(-0.86, 0.54, 0);
  g.add(mudguard, mPlate);

  // 2 Roda skutik + velg perak + piringan rem depan
  [-0.6, 0.62].forEach((wx) => {
    const tire = new THREE.Mesh(VEH_SHARED.motoTireGeo, VEH_SHARED.tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(wx, 0.26, 0);
    const rim = new THREE.Mesh(VEH_SHARED.motoRimGeo, VEH_SHARED.rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(wx, 0.26, 0);
    g.add(tire, rim);
  });

  if (withRider) {
    // Pengendara anatomis non-kotak: jaket bulat + 2 lengan memegang stang + 2 kaki + ransel + helm full-face bervisor!
    const jacketMat = getCachedCadetMat(color, 0.65, 0.08);
    const pantsMat = getCachedCadetMat(0x0f172a, 0.72, 0.04);
    [-0.14, 0.14].forEach((lz) => {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 4, 7), pantsMat);
      thigh.rotation.z = 1.15;
      thigh.position.set(0.02, 0.78, lz);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 4, 7), pantsMat);
      shin.rotation.z = -0.25;
      shin.position.set(0.18, 0.56, lz);
      const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.42, 4, 7), jacketMat);
      rArm.rotation.z = 0.95;
      rArm.position.set(0.16, 1.14, lz * 1.45);
      const boot = new THREE.Mesh(CADET_GEO.shoe, CADET_DARK_LEATHER);
      boot.rotation.y = Math.PI / 2;
      boot.position.set(0.18, 0.36, lz);
      const glove = new THREE.Mesh(CADET_GEO.hand, CADET_DARK_LEATHER);
      glove.position.set(0.365, 1.0, lz * 1.45);
      g.add(thigh, shin, rArm, boot, glove);
    });
    const riderTorso = new THREE.Mesh(CADET_GEO.torso, jacketMat);
    riderTorso.rotation.y = Math.PI / 2;
    riderTorso.rotation.z = -0.22;
    riderTorso.position.set(-0.22, 0.84, 0);
    const backpack = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.24, 4, 7), getCachedCadetMat(0x1e293b, 0.7, 0.05));
    backpack.scale.set(0.75, 1.0, 1.15);
    backpack.position.set(-0.36, 1.18, 0);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.205, 12, 10), color === 0xdc2626 ? CADET_DARK_LEATHER : VEH_SHARED.whiteAcMat);
    helmet.position.set(-0.04, 1.56, 0);
    const helmVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.11, 10, 1, true, -0.75, 1.5), VEH_SHARED.glassMat);
    helmVisor.rotation.y = Math.PI / 2;
    helmVisor.position.set(-0.01, 1.56, 0);
    g.add(riderTorso, backpack, helmet, helmVisor);
  }

  return g;
}

// Truk Box SPPG Isuzu Traga Ultra-Detail — PERSIS foto referensi resmi (boks putih bersih, ornamen biru-emas, kabin putih + logo BGN pintu & depan!)
const drawSppgFloralLogo = (ctx, cx, cy, scale = 1) => {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // Ornamen kelopak biru royal luar (khas logo resmi SPPG!)
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 7;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.arc(0, -48, 22, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(28, -28, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Ornamen geometris emas tengah
  ctx.strokeStyle = '#d99b26';
  ctx.lineWidth = 6.5;
  ctx.strokeRect(-26, -26, 52, 52);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.arc(0, -26, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
};

const drawBgnSeal = (ctx, cx, cy, r = 34) => {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#d99b26';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = '#facc15';
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.font = `900 ${Math.round(r * 0.48)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BGN', cx, cy + 1);
  ctx.restore();
};

const createSppgSideMat = (isLeftSide = false) => {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Boks aluminium putih bersih + bingkai tipis silver
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 1014, 502);

  // Panel pintu samping abu-abu lembut di sisi kiri boks (persis foto bawah!)
  if (isLeftSide) {
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(150, 14, 195, 484);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.strokeRect(150, 14, 195, 484);
  }

  // Logo ornamen biru-emas di sudut belakang atas boks
  const logoX = isLeftSide ? 875 : 148;
  drawSppgFloralLogo(ctx, logoX, 132, 1.05);

  // Teks biru royal tegas "SATUAN PELAYANAN PEMENUHAN GIZI" + subjudul
  ctx.textAlign = isLeftSide ? 'right' : 'left';
  const textX = isLeftSide ? 965 : 58;
  ctx.fillStyle = '#1d4ed8';
  ctx.font = '900 44px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('SATUAN PELAYANAN', textX, 316);
  ctx.fillText('PEMENUHAN GIZI', textX, 368);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 22px sans-serif';
  ctx.fillText("SPPG SEDAYU • MU'ALLIMIN", textX, 424);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.14 });
};

const createSppgRearMat = () => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Pintu belakang aluminium putih-perak bergaris horizontal khas Isuzu Traga Box
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 496);
  // Garis rusuk (ribbing) aluminium atas
  ctx.fillStyle = '#cbd5e1';
  for (let y = 76; y < 142; y += 10) {
    ctx.fillRect(28, y, 212, 4);
    ctx.fillRect(272, y, 212, 4);
  }
  // Celah pintu ganda tengah
  ctx.fillStyle = '#64748b';
  ctx.fillRect(253, 12, 6, 488);
  // Pintu kiri: Logo BGN + teks BADAN GIZI NASIONAL
  drawBgnSeal(ctx, 88, 224, 30);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = '900 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BADAN', 128, 206);
  ctx.fillText('GIZI', 128, 226);
  ctx.fillText('NASIONAL', 128, 246);
  // Pintu kanan: Teks SATUAN PELAYANAN PEMENUHAN GIZI
  ctx.textAlign = 'center';
  ctx.font = '900 20px sans-serif';
  ctx.fillText('SATUAN', 378, 206);
  ctx.fillText('PELAYANAN', 378, 228);
  ctx.fillText('PEMENUHAN GIZI', 378, 250);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('TRAGA BOX', 378, 392);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.34, metalness: 0.25 });
};

const createSppgCabFrontMat = () => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TRAGA', 42, 44);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SATUAN PELAYANAN', 256, 102);
  ctx.fillText('PEMENUHAN GIZI', 256, 142);
  ctx.fillStyle = '#64748b';
  ctx.font = '900 34px sans-serif';
  ctx.fillText('ISUZU', 256, 206);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.24, metalness: 0.2 });
};

const createSppgDoorMat = () => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  drawBgnSeal(ctx, 56, 64, 34);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = '900 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BADAN', 102, 40);
  ctx.fillText('GIZI', 102, 65);
  ctx.fillText('NASIONAL', 102, 90);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.2 });
};

function buildSppgTruck() {
  const g = new THREE.Group();
  const cabWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.28 });
  const boxTopMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.2 });
  const sideRightMat = createSppgSideMat(false);
  const sideLeftMat = createSppgSideMat(true);
  const rearMat = createSppgRearMat();
  const cabFrontMat = createSppgCabFrontMat();
  const doorLogoMat = createSppgDoorMat();
  const sppgPlateMat = createLicensePlateMat('AB 8827 MBG');

  // 1. Sasis Isuzu Traga hitam + tangki solar + ban serep + knalpot
  const chassisFrame = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.24, 1.65), VEH_SHARED.trimDarkMat);
  chassisFrame.position.set(-0.05, 0.56, 0);
  g.add(chassisFrame);
  const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.85, 10), VEH_SHARED.trimDarkMat);
  fuelTank.rotation.z = Math.PI / 2;
  fuelTank.position.set(-0.35, 0.52, 0.86);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1.1, 8), VEH_SHARED.chromeMat);
  exhaust.rotation.z = Math.PI / 2;
  exhaust.position.set(-1.15, 0.48, -0.84);
  g.add(fuelTank, exhaust);

  // 2. Boks Kargo Aluminium Putih Bersih SPPG (3.55m x 1.88m x 1.92m — proporsi pas Isuzu Traga!)
  const boxCargo = new THREE.Mesh(
    new THREE.BoxGeometry(3.55, 1.88, 1.92),
    [boxTopMat, rearMat, boxTopMat, VEH_SHARED.trimDarkMat, sideRightMat, sideLeftMat]
  );
  boxCargo.position.set(-0.82, 1.68, 0);
  boxCargo.castShadow = true;
  g.add(boxCargo);

  // Batang pengunci pintu belakang stainless + bumper belakang + plat nomor
  [-0.32, 0.32].forEach((rz) => {
    const lockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.72, 6), VEH_SHARED.chromeMat);
    lockRod.position.set(-2.61, 1.68, rz);
    g.add(lockRod);
  });
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.9), VEH_SHARED.trimDarkMat);
  rearBumper.position.set(-2.62, 0.56, 0);
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.16), sppgPlateMat);
  rearPlate.rotation.y = -Math.PI / 2;
  rearPlate.position.set(-2.72, 0.56, 0);
  g.add(rearBumper, rearPlate);

  // 3. Kabin Isuzu Traga SERBA PUTIH + Wind Deflector Putih Aerodinamis + Logo BGN di Kedua Pintu & Depan!
  const cabLower = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.38, 1.82), cabWhiteMat);
  cabLower.position.set(1.88, 1.28, 0);
  cabLower.castShadow = true;
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.2, 1.74), cabWhiteMat);
  cabRoof.position.set(1.82, 2.04, 0);
  const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 1.62), cabWhiteMat);
  deflector.position.set(1.54, 2.34, 0);
  deflector.rotation.z = 0.36;
  g.add(cabLower, cabRoof, deflector);

  // Panel depan kabin putih dengan tulisan biru "SATUAN PELAYANAN PEMENUHAN GIZI" + "ISUZU"
  const frontPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.68), cabFrontMat);
  frontPanel.rotation.y = Math.PI / 2;
  frontPanel.position.set(2.73, 1.24, 0);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 1.66), VEH_SHARED.glassMat);
  windshield.position.set(2.68, 1.72, 0);
  windshield.rotation.z = 0.16;
  [-0.35, 0.35].forEach((wz) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.024), VEH_SHARED.trimDarkMat);
    wiper.position.set(2.74, 1.48, wz);
    wiper.rotation.x = 0.55;
    g.add(wiper);
  });
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 1.24), VEH_SHARED.trimDarkMat);
  frontGrille.position.set(2.73, 0.84, 0);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 1.86), cabWhiteMat);
  frontBumper.position.set(2.75, 0.62, 0);
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.16), sppgPlateMat);
  frontPlate.rotation.y = Math.PI / 2;
  frontPlate.position.set(2.88, 0.62, 0);
  g.add(frontPanel, windshield, frontGrille, frontBumper, frontPlate);

  // Kaca samping kabin + Stiker Logo BGN di kedua pintu + spion + lampu LED depan & belakang
  [-1, 1].forEach((side) => {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.56, 0.05), VEH_SHARED.glassMat);
    sideWin.position.set(1.98, 1.68, side * 0.91);
    const doorLogo = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.44), doorLogoMat);
    doorLogo.rotation.y = side > 0 ? 0 : Math.PI;
    doorLogo.position.set(1.88, 1.12, side * 0.922);
    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.04), VEH_SHARED.trimDarkMat);
    doorHandle.position.set(1.52, 1.22, side * 0.92);
    const mirBracket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.045), VEH_SHARED.trimDarkMat);
    mirBracket.position.set(2.58, 1.76, side * 0.99);
    const mirHead = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.14), VEH_SHARED.trimDarkMat);
    mirHead.position.set(2.68, 1.68, side * 1.06);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.34), VEH_SHARED.headlightMat);
    hl.position.set(2.74, 0.86, side * 0.72);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.36), VEH_SHARED.taillightMat);
    tl.position.set(-2.7, 0.58, side * 0.72);
    g.add(sideWin, doorLogo, doorHandle, mirBracket, mirHead, hl, tl);
  });

  // 4 Roda Isuzu Traga (ukuran pas proporsional velg perak)
  [[-1.35, -0.88], [-1.35, 0.88], [1.72, -0.88], [1.72, 0.88]].forEach(([wx, wz]) => {
    addVehicleWheel(g, wx, 0.38, wz, false);
  });

  return g;
}

export function buildStreetLamp() {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 6.2, 8), poleMat);
  pole.position.y = 3.1;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.1), poleMat);
  arm.position.set(0.45, 6.1, 0);
  g.add(arm);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), bulbMat);
  bulb.position.set(0.92, 6.02, 0);
  g.add(bulb);

  return { group: g, bulbMat };
}

// ============================================================================
// 10. ASSEMBLE ENTIRE GTA-GRADE KAMPUS TERPADU MU'ALLIMIN SCENE
// ============================================================================

export function populateCampusScene(scene) {
  personIndex = 0;
  const animatedPlatoonUpdaters = [];
  const lampMaterials = [];
  const nightPointLights = [];
  const movingVehicles = [];

  // 1. Expansive Sedayu Rice-Field & Campus Terrain (no empty void!)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1400),
    new THREE.MeshLambertMaterial({
      map: createSedayuTerrainTexture(1024),
    })
  );
  ground.material.map.repeat.set(16, 16);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Petak sawah dan rumpun pepohonan di luar denah, dua draw call tambahan.
  const fields = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial(), 360
  );
  const groves = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), 1440
  );
  const stamp = new THREE.Object3D();
  const tint = new THREE.Color();
  let seed = 2027;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let count = 0;
  for (let row = -10; row < 10; row++) {
    for (let col = -9; col < 9; col++) {
      const x = (col + 0.5) * 40;
      const z = (row + 0.5) * 30;
      if (Math.abs(x) < 140 && Math.abs(z) < 165) continue;
      stamp.rotation.x = -Math.PI / 2;
      stamp.position.set(x, 0.09, z);
      stamp.scale.set(39, 29, 1);
      stamp.updateMatrix();
      fields.setMatrixAt(count, stamp.matrix);
      fields.setColorAt(count, tint.setHSL(0.18 + random() * 0.08, 0.38, 0.29 + random() * 0.14));
      stamp.rotation.x = 0;
      for (let i = 0; i < 4; i++) {
        const h = 2 + random() * 4;
        stamp.position.set(x - 18 + random() * 7, h * 0.6, z - 12 + i * 4);
        stamp.scale.set(3, h, 3);
        stamp.updateMatrix();
        groves.setMatrixAt(count * 4 + i, stamp.matrix);
        groves.setColorAt(count * 4 + i, tint.setHSL(0.28, 0.43, 0.18 + random() * 0.09));
      }
      count++;
    }
  }
  fields.count = count;
  groves.count = count * 4;
  scene.add(fields, groves);

  // 2. PBR Asphalt Roads + Jl. Sembung & Jl. Soetarto
  // Reuse the dimensions of the walking surfaces without raycasting the campus.
  const surfaces = [];
  function addSurface(mesh) {
    const { width, height, depth } = mesh.geometry.parameters;
    const { x, y, z } = mesh.position;
    const angle = mesh.rotation.y;
    surfaces.push({ x, z, top: y + height / 2, halfX: width / 2, halfZ: depth / 2,
      sin: Math.sin(angle), cos: Math.cos(angle) });
    scene.add(mesh);
  }
  function groundHeight(x, z) {
    let height = 0;
    for (const s of surfaces) {
      if (height >= s.top) continue;
      const dx = x - s.x;
      const dz = z - s.z;
      if (Math.abs(dx * s.cos - dz * s.sin) <= s.halfX &&
          Math.abs(dx * s.sin + dz * s.cos) <= s.halfZ) height = s.top;
    }
    return height;
  }
  const roadMat = new THREE.MeshStandardMaterial({
    map: createAsphaltTexture(512),
    roughness: 0.64,
    metalness: 0.08,
  });
  const roads = [
    { w: 185, d: 8.6, x: 18, z: -2 },
    { w: 7.4, d: 82, x: 35, z: 32 },
    { w: 6.5, d: 78, x: -68, z: 18, rotY: 0.28 },
    { w: 9.8, d: 280, x: 112, z: 5 },
    { w: 320, d: 8.8, x: 0, z: 82 },
    // Jalan servis lingkar timur & utara Gedung M (persis satelit!)
    { w: 5.4, d: 62, x: 32, z: -34 },
    { w: 64, d: 5.2, x: 0, z: -64 },
    // Jalan sekunder tenggara (jalur keluar Gerbang Selatan menuju Jl. Sembung)
    { w: 80, d: 6.2, x: 74, z: 32 },
  ];
  roads.forEach((r) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.12, r.d), roadMat);
    m.position.set(r.x, 0.06, r.z);
    if (r.rotY) m.rotation.y = r.rotY;
    m.receiveShadow = true;
    addSurface(m);
  });

  // Trotoar & kanstin sepanjang jalan utama boulevard + 3 Zebra Cross
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xcbd0d6, roughness: 0.84 });
  const zebraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  [
    { w: 158, d: 1.4, x: 26, z: -7.0 },
    { w: 158, d: 1.4, x: 26, z: 3.0 },
  ].forEach((sw) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sw.w, 0.18, sw.d), sidewalkMat);
    m.position.set(sw.x, 0.09, sw.z);
    m.receiveShadow = true;
    addSurface(m);
  });

  // Zebra cross di Gerbang Utama, Simpang Sport Center, & depan 1918 Mart
  [92, 35, -46].forEach((zx) => {
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.03, 0.55), zebraMat);
      bar.position.set(zx, 0.135, -2 + i * 1.05);
      scene.add(bar);
    }
  });

  // Apron paving lebar penghubung Asrama C, Rumah Pamong, Asrama D, dan pelataran Masjid
  const westPavingMat = new THREE.MeshStandardMaterial({
    map: createPavingTexture(256, false),
    roughness: 0.85,
  });
  const westAsramaLane = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.12, 54), westPavingMat);
  westAsramaLane.position.set(-96.5, 0.06, 4);
  westAsramaLane.receiveShadow = true;
  addSurface(westAsramaLane);

  const asramaDApron = new THREE.Mesh(new THREE.BoxGeometry(24, 0.12, 20), westPavingMat);
  asramaDApron.position.set(-86, 0.06, 22);
  asramaDApron.receiveShadow = true;
  addSurface(asramaDApron);

  // Apron paving penghubung jalan aspal barat (-63.4, 34.0) langsung ke pintu Ruang UKS / Poskestren (-68.8, 42.5)
  const uksAmbulanceApron = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 14.5), westPavingMat);
  uksAmbulanceApron.position.set(-66.8, 0.06, 38.8);
  uksAmbulanceApron.rotation.y = -0.52;
  uksAmbulanceApron.receiveShadow = true;
  addSurface(uksAmbulanceApron);

  // Tan paved central plaza (Masjid, Pos SD, Pos SMP, Embung)
  const centralPlaza = new THREE.Mesh(
    new THREE.BoxGeometry(46, 0.1, 46),
    new THREE.MeshStandardMaterial({ color: 0xcab092, map:createConcreteGrain(), roughness: 0.85 })
  );
  centralPlaza.position.set(-22, 0.05, 48);
  centralPlaza.receiveShadow = true;
  addSurface(centralPlaza);

  // Campus perimeter concrete fence (Utara, Barat, Selatan, & Timur Jl. Sembung dgn bukaan Gerbang Utara & Gerbang Selatan)
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ac, roughness: 0.85 });
  [
    { w: 230, d: 0.6, x: -7, z: -74 },
    { w: 0.6, d: 152, x: -122, z: 2 },
    { w: 230, d: 0.6, x: -7, z: 77 },
    { w: 0.6, d: 64, x: 106.5, z: -42 },
    { w: 0.6, d: 15, x: 106.5, z: 19.5 },
    { w: 0.6, d: 40, x: 106.5, z: 57 },
  ].forEach((fw) => {
    const fMesh = new THREE.Mesh(new THREE.BoxGeometry(fw.w, 2.2, fw.d), fenceMat);
    fMesh.position.set(fw.x, 1.1, fw.z);
    fMesh.castShadow = true;
    scene.add(fMesh);
  });

  // Gerbang Keluar Selatan (pilar + rambu KELUAR di X=106.5, Z=32)
  const exitGateGroup = new THREE.Group();
  exitGateGroup.position.set(106.5, 0, 32);
  const exitPillarMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.72 });
  [-4.4, 4.4].forEach((ez) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 0.9), exitPillarMat);
    pil.position.set(0, 1.6, ez);
    pil.castShadow = true;
    exitGateGroup.add(pil);
  });
  const exitBannerTex = createBannerTexture('GERBANG SELATAN • KELUAR', 'ALUR SATU ARAH KENDARAAN', '#14532d', '#ffffff', '#facc15');
  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 1.1, 8.8),
    new THREE.MeshStandardMaterial({ map: exitBannerTex, roughness: 0.55 })
  );
  exitSign.position.set(0, 3.6, 0);
  exitGateGroup.add(exitSign);
  scene.add(exitGateGroup);

  // Barikade Steril Kendaraan di sisi utara & selatan Boulevard (X=31.2), menyisakan celah tengah darurat khusus Ambulans!
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  const coneBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  [-5.2, -3.9, 0.4, 1.7].forEach((cz) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.78, 8), coneMat);
    cone.position.set(31.2, 0.51, cz);
    scene.add(cone);
    const cb = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.58), coneBaseMat);
    cb.position.set(31.2, 0.16, cz);
    scene.add(cb);
  });

  // Bangunan Penunjang Utara di belakang Gedung M (persis satelit!)
  const annexWallMat = new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.85 });
  const annexSpecs = [
    { x: -16, z: -69.2, w: 18, d: 6.2, h: 4.2, roofCol: '#9a3b26' },
    { x: 2, z: -69.2, w: 14, d: 6.2, h: 4.4, roofCol: '#cbd5e1' },
    { x: 18, z: -69.2, w: 15, d: 6.2, h: 4.0, roofCol: '#64748b' },
  ];
  annexSpecs.forEach((a) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(a.w, a.h, a.d), annexWallMat);
    box.position.set(a.x, a.h / 2, a.z);
    box.castShadow = true;
    box.receiveShadow = true;
    scene.add(box);
    const rf = new THREE.Mesh(
      new THREE.BoxGeometry(a.w + 0.8, 0.25, a.d + 0.8),
      new THREE.MeshStandardMaterial({ color: a.roofCol, roughness: 0.65 })
    );
    rf.position.set(a.x, a.h + 0.14, a.z);
    rf.rotation.x = 0.08;
    rf.castShadow = true;
    scene.add(rf);
  });

  // Bangunan Penunjang Tenggara (Gudang/Aula Atap Putih Kembar + Rumah/Bengkel Kampus — persis satelit!)
  const warehouseRoofMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.55, metalness: 0.2 });
  [-4.2, 4.2].forEach((ox) => {
    const wh = new THREE.Mesh(new THREE.BoxGeometry(7.8, 4.8, 12.5), annexWallMat);
    wh.position.set(52 + ox, 2.4, 46);
    wh.castShadow = true;
    wh.receiveShadow = true;
    scene.add(wh);
    const whRoof = createHippedRoof(8.2, 13.0, 1.8, 0.4, warehouseRoofMat);
    whRoof.position.set(52 + ox, 4.8, 46);
    scene.add(whRoof);
  });
  [71, 83, 95].forEach((wx, idx) => {
    const sh = buildVillageHouse(9.2, 7.0, idx === 1 ? '#57534e' : '#8c3b2b');
    sh.position.set(wx, 0, 48 + (idx % 2) * 2);
    scene.add(sh);
  });

  // Sabuk Pepohonan Rindang Timur Laut (antara area parkir utara & jalan masuk utama — persis satelit!)
  for (let i = 0; i < 24; i++) {
    const tx = 40 + (i % 12) * 5.2 + (i > 11 ? 2.2 : 0);
    const tz = -19.5 + (i > 11 ? -5.8 : 0) + ((i * 7) % 3 - 1) * 1.4;
    const sc = 0.9 + ((i * 13) % 5) * 0.13;
    const tr = buildTree(sc);
    tr.position.set(tx, 0, tz);
    scene.add(tr);
  }

  // Pohon & Palem peneduh sepanjang jalan masuk utama, Jl. Sembung, & koridor Masjid-Asrama D
  [48, 60, 72, 84, 96].forEach((bx) => {
    const p = buildPalmTree(0.95);
    p.position.set(bx, 0, 5.2);
    scene.add(p);
  });
  [-58, -42, -26, 22, 38, 56, 70].forEach((sz, idx) => {
    const tr = idx % 2 === 0 ? buildTree(1.05) : buildPalmTree(1.05);
    tr.position.set(103.5, 0, sz);
    scene.add(tr);
  });
  [-86, -74, -62].forEach((mx) => {
    const tr = buildTree(1.1);
    tr.position.set(mx, 0, 34);
    scene.add(tr);
  });

  // Surrounding Sedayu Village Houses along Jl. Soetarto (South) — persis foto drone 23.51.21!
  const houseRoofs = ['#9a3b26', '#85311f', '#a6442c', '#6e3226'];
  for (let hx = -105; hx <= 95; hx += 17) {
    const house = buildVillageHouse(9.5, 7.2, houseRoofs[Math.abs(hx) % houseRoofs.length]);
    house.position.set(hx, 0, 96 + (hx % 2 === 0 ? 1.5 : -1.5));
    scene.add(house);
  }

  // 3. Gedung M (Basecamp 4 Lantai + Lee Kuan Yew Vines + Dark Paving)
  const basecamp = buildBasecampBuilding(lampMaterials);
  scene.add(basecamp.group);

  // Caged young saplings along the dark paving boulevard in front of Gedung M (persis 23.48.37!)
  [-24, -10, 6, 20].forEach((cx) => {
    const cTree = buildCagedYoungTree();
    cTree.position.set(cx, 0.5, -7.2);
    scene.add(cTree);
  });

  // 3b. Bazar Kuliner & UMKM (10 Tenda Putih Sarnafil di sepanjang pelataran depan Gedung M!)
  const bazarGroup = new THREE.Group();
  const whiteTentRoofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.58 });
  const whiteTentTrimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 });
  const bazarPoleMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.55, roughness: 0.35 });
  const bazarTableTopMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
  const bazarGlassMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55, roughness: 0.15 });
  const bazarSkinMat = new THREE.MeshStandardMaterial({ color: 0xdba979, roughness: 0.72 });
  const bazarPantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const bazarClothColors = [0xdc2626, 0xf59e0b, 0x10b981, 0x2563eb, 0x8b1224, 0x0ea5e9, 0xea580c, 0x7c3aed, 0x16a34a, 0xb91c1c];
  const bazarLabels = [
    'KULINER', 'ES TEH & KOPI', 'BAKSO & MIE', 'UMKM JOGJA', 'SNACK & JAJAN',
    'MERCH LBB', 'SOTO & NASI', 'DIMSUM', 'MINUMAN SEGAR', 'ROTI & KUE',
  ];
  // 7 Tenda Putih Sarnafil sejajar rapi dari sayap barat sampai tepat ujung timur sayap tengah Gedung M (X = +4.6)!
  const bazarXs = [-25.2, -20.5, -15.9, -11.2, -6.5, -1.9, 2.8];

  const stallBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xfbbf24,
    emissiveIntensity: 0,
  });
  lampMaterials.push(stallBulbMat);

  bazarXs.forEach((bx, idx) => {
    const stall = new THREE.Group();
    stall.position.set(bx, 0.52, -10.8);
    const accentHex = bazarClothColors[idx % bazarClothColors.length];
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.72 });

    // Atap piramida putih Sarnafil + lisplang putih bersih + 4 tiang sudut
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.35, 4), whiteTentRoofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.15;
    roof.castShadow = true;
    stall.add(roof);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.34, 3.6), whiteTentTrimMat);
    fascia.position.y = 2.38;
    stall.add(fascia);

    // Spanduk nama stand kuliner/UMKM di bagian depan tenda
    const bannerTex = createBannerTexture(bazarLabels[idx], 'BAZAR UMKM LBB', `#${accentHex.toString(16).padStart(6, '0')}`, '#ffffff', '#facc15');
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(3.35, 0.42),
      new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.65 })
    );
    banner.position.set(0, 2.38, 1.82);
    stall.add(banner);

    [[-1.65, -1.65], [1.65, -1.65], [-1.65, 1.65], [1.65, 1.65]].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.4, 6), bazarPoleMat);
      p.position.set(px, 1.2, pz);
      stall.add(p);
    });

    // Lampu gantung hangat di dalam tenda (menyala saat Senja/Malam!)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), stallBulbMat);
    bulb.position.set(0, 2.18, 0.3);
    stall.add(bulb);

    // Meja stand bertaplak warna + etalase kaca makanan + dispenser minuman warna-warni
    const tableCloth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.84, 0.88), accentMat);
    tableCloth.position.set(0, 0.42, 0.95);
    tableCloth.castShadow = true;
    stall.add(tableCloth);

    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.06, 0.94), bazarTableTopMat);
    tableTop.position.set(0, 0.86, 0.95);
    stall.add(tableTop);

    const showcase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.52), bazarGlassMat);
    showcase.position.set(-0.68, 1.16, 0.95);
    stall.add(showcase);

    // 2 toples/dispenser minuman & kotak makanan di atas meja
    [0.35, 0.85].forEach((dx, di) => {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.42, 8),
        new THREE.MeshStandardMaterial({ color: di === 0 ? 0xfacc15 : 0xf97316, roughness: 0.35 })
      );
      jar.position.set(dx, 1.1, 0.95);
      stall.add(jar);
    });

    // Penjaga stand di belakang meja
    const vendor = createPerson(accentHex, 0x1e293b, 0xf8fafc, 'vendor');
    vendor.position.set(0, 0, -0.2);
    stall.add(vendor);
    animatedPlatoonUpdaters.push(time => serveAtCounter(vendor, time, idx * 1.6));

    // Pengunjung/pembeli anatomis di depan sebagian stand agar terlihat ramai
    if (idx % 2 === 0 || idx === 3 || idx === 7) {
      const buyer = createPerson(bazarClothColors[(idx + 4) % bazarClothColors.length], 0x1e293b, 0x0f172a);
      buyer.position.set(idx % 3 === 0 ? -0.55 : 0.55, 0, 2.05);
      buyer.rotation.y = Math.PI;
      stall.add(buyer);
    }

    bazarGroup.add(stall);
  });
  // Kursi & Meja Panjang Makan Kuliner di depan deretan 7 tenda Bazar UMKM (rapi di antara pot pohon!)
  const bazarWoodMat = new THREE.MeshStandardMaterial({ color: 0x9a6234, roughness: 0.72 });
  const bazarFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.4 });
  const bazarPlateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  [-19.2, -14.4, -4.8, 1.0].forEach((tx, tidx) => {
    const dt = new THREE.Group();
    dt.position.set(tx, 0.52, -6.55);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.85), bazarWoodMat);
    top.position.y = 0.72;
    top.castShadow = true;
    dt.add(top);
    [-1.3, 1.3].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.74), bazarFrameMat);
      leg.position.set(lx, 0.35, 0);
      dt.add(leg);
    });
    [-0.72, 0.72].forEach((bz) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.07, 0.34), bazarWoodMat);
      bench.position.set(0, 0.43, bz);
      bench.castShadow = true;
      dt.add(bench);
      [-1.2, 1.2].forEach((lx) => {
        const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.41, 0.28), bazarFrameMat);
        bLeg.position.set(lx, 0.2, bz);
        dt.add(bLeg);
      });
    });
    [-0.95, 0.1, 1.0].forEach((px, pi) => {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.03, 8), bazarPlateMat);
      plate.position.set(px, 0.78, pi % 2 === 0 ? -0.18 : 0.18);
      dt.add(plate);
      if ((tidx + pi) % 2 === 0) {
        const side = pi % 2 === 0 ? -1 : 1;
        const dObj = buildAnimatedSeatedDiner(
          bazarClothColors[(tidx * 3 + pi) % bazarClothColors.length],
          tidx % 2 === 0 ? 0x1e293b : 0x475569,
          100 + tidx * 5 + pi * 3
        );
        dObj.group.position.set(px, 0.43, side * 0.72);
        dObj.group.rotation.y = side < 0 ? 0 : Math.PI;
        dt.add(dObj.group);
        animatedPlatoonUpdaters.push(dObj.update);
      }
    });
    bazarGroup.add(dt);
  });

  tagZone(bazarGroup, 'toserba');
  scene.add(bazarGroup);

  // 3c. POS REGISTRASI ULANG & CHECK-IN KONTINGEN (di depan sayap timur Gedung M — sesuai Alur Juknis!)
  const regBooth = new THREE.Group();
  regBooth.position.set(14.5, 0.52, -10.8);
  const regRoof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.45, 4), whiteTentRoofMat);
  regRoof.rotation.y = Math.PI / 4;
  regRoof.position.y = 3.25;
  regRoof.castShadow = true;
  regBooth.add(regRoof);
  const regFascia = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.36, 3.6), whiteTentTrimMat);
  regFascia.position.y = 2.42;
  regBooth.add(regFascia);
  const regBannerTex = createBannerTexture('REGISTRASI & CHECK-IN', 'KTP JAMINAN • NOMOR DADA • BASECAMP', '#991b1b', '#ffffff', '#facc15');
  const regBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.52),
    new THREE.MeshStandardMaterial({ map: regBannerTex, roughness: 0.6 })
  );
  regBanner.position.set(0, 2.42, 1.82);
  regBooth.add(regBanner);
  [[-2.05, -1.65], [2.05, -1.65], [-2.05, 1.65], [2.05, 1.65]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.45, 6), bazarPoleMat);
    p.position.set(px, 1.22, pz);
    regBooth.add(p);
  });
  const regTable = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.85, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.72 })
  );
  regTable.position.set(0, 0.43, 0.9);
  regBooth.add(regTable);
  // 2 Panitia LO di meja Registrasi & Check-In + Tumpukan 1 Dus Air Mineral & Trash Bag Terpilah (Pasal 5 Ayat 3c!)
  [-0.9, 0.9].forEach((lx) => {
    const lo = createPerson(0x0f172a, 0x1e293b, 0xf59e0b, 'staff');
    lo.position.set(lx, 0, -0.15);
    regBooth.add(lo);
    animatedPlatoonUpdaters.push(time => serveAtCounter(lo, time, lx * 1.8));
  });
  const waterBoxMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.72 });
  const cartonMat = new THREE.MeshStandardMaterial({ color: 0xd6b48a, roughness: 0.85 });
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.34, 0.38),
        row === 2 ? waterBoxMat : cartonMat
      );
      box.position.set(-2.55 + col * 0.5, 0.17 + row * 0.35, -0.45);
      box.castShadow = true;
      regBooth.add(box);
    }
  }
  tagZone(regBooth, 'basecamp');
  scene.add(regBooth);

  // 3d. POS CHECKOUT KEBERSIHAN & PENYERAHAN 2 TRASH BAG TERPILAH (Pasal 14 Ayat 3b — Organik Hijau & Anorganik Kuning!)
  const checkoutBooth = new THREE.Group();
  checkoutBooth.position.set(21.8, 0.52, -10.8);
  const coRoof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.35, 4), whiteTentRoofMat);
  coRoof.rotation.y = Math.PI / 4;
  coRoof.position.y = 3.18;
  coRoof.castShadow = true;
  checkoutBooth.add(coRoof);
  const coFascia = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.34, 3.4), whiteTentTrimMat);
  coFascia.position.y = 2.38;
  checkoutBooth.add(coFascia);
  const coBannerTex = createBannerTexture('CHECKOUT & KEBERSIHAN', 'SERAH 2 TRASH BAG • AMBIL KTP', '#15803d', '#ffffff', '#facc15');
  const coBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 0.46),
    new THREE.MeshStandardMaterial({ map: coBannerTex, roughness: 0.6 })
  );
  coBanner.position.set(0, 2.38, 1.72);
  checkoutBooth.add(coBanner);
  [[-1.75, -1.55], [1.75, -1.55], [-1.75, 1.55], [1.75, 1.55]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.4, 6), bazarPoleMat);
    p.position.set(px, 1.2, pz);
    checkoutBooth.add(p);
  });
  // 2 Tempat Sampah Besar Terpilah (Hijau Organik & Kuning Anorganik) + Panitia Divisi Kebersihan
  const binGreen = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.62), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 }));
  binGreen.position.set(-0.95, 0.46, 0.85);
  binGreen.castShadow = true;
  const binYellow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.62), new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.6 }));
  binYellow.position.set(-0.15, 0.46, 0.85);
  binYellow.castShadow = true;
  const coTable = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.82, 0.78), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 }));
  coTable.position.set(1.0, 0.41, 0.85);
  const coStaff = createPerson(0x14532d, 0x1e293b, 0xfacc15, 'staff');
  coStaff.position.set(1.0, 0, -0.15);
  animatedPlatoonUpdaters.push(time => serveAtCounter(coStaff, time, 2.1));
  checkoutBooth.add(binGreen, binYellow, coTable, coStaff);
  tagZone(checkoutBooth, 'basecamp');
  scene.add(checkoutBooth);

  // 4. Lapangan Upacara + Football Goals + Gerbang MU'ALLIMIN SPORT CENTER
  const lapUpacara = new THREE.Group();
  lapUpacara.position.set(16, 0, 25);
  const fieldMesh = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.18, 42),
    new THREE.MeshStandardMaterial({ map: createCeremonialFieldTexture(), roughness: 0.9 })
  );
  fieldMesh.position.y = 0.09;
  fieldMesh.receiveShadow = true;
  lapUpacara.add(fieldMesh);

  // Football goals at North & South ends (persis foto drone 23.51.21!)
  const goalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.4, roughness: 0.35 });
  [-19.5, 19.5].forEach((gz) => {
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 0.14), goalMat);
    crossbar.position.set(0, 2.1, gz);
    lapUpacara.add(crossbar);
    [-2.35, 2.35].forEach((gx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, 0.14), goalMat);
      post.position.set(gx, 1.05, gz);
      lapUpacara.add(post);
    });
  });

  const sportCenterGate = buildSportCenterGate();
  // Geser 1m ke selatan (world Z=+4.5) agar punya trotoar aman di selatan aspal Boulevard & bebas dari jalur Ambulans/SPPG!
  sportCenterGate.position.set(-29, 0, -20.5);
  sportCenterGate.rotation.y = Math.PI;
  lapUpacara.add(sportCenterGate);

  // 2 Kanopi Atap Putih Panjang di antara Lapangan Upacara & Pos SD (persis ortofoto drone 17.41.39!)
  const whiteCanopyRoofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.15 });
  const canopyPostMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5, metalness: 0.5 });
  [-11.5, 11.5].forEach((cz) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(-14.6, 0, cz);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 16.5), whiteCanopyRoofMat);
    roof.position.y = 3.15;
    roof.castShadow = true;
    cGroup.add(roof);
    [-7.2, 0, 7.2].forEach((pz) => {
      [-1.3, 1.3].forEach((px) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.1, 6), canopyPostMat);
        post.position.set(px, 1.55, pz);
        cGroup.add(post);
      });
    });
    lapUpacara.add(cGroup);
  });

  // Podium Inspektur Upacara di sisi Barat lapangan (menghadap Timur ke arah 5 pasukan)
  const podiumBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.75, 7.5),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 })
  );
  podiumBase.position.set(-10.8, 0.38, 0);
  podiumBase.castShadow = true;
  lapUpacara.add(podiumBase);

  const podiumCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.08, 6.8),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.9 })
  );
  podiumCarpet.position.set(-10.8, 0.79, 0);
  lapUpacara.add(podiumCarpet);

  // Inspektur Upacara berdiri di atas podium merah menghadap Timur ke arah barisan
  const inspektur = createPerson(0x1e293b, 0x0f172a, 0x1e293b, 'commander');
  inspektur.position.set(-10.8, 0.83, 0);
  inspektur.rotation.y = Math.PI / 2;
  lapUpacara.add(inspektur);
  const honorGuard = [inspektur];

  // 3 Pasukan Pengibar Bendera (Paskibra seragam putih-merah) bersiaga di dekat tiang bendera
  [-1.1, 0, 1.1].forEach((pz) => {
    const paskibra = createPerson(0xf8fafc, 0xf8fafc, 0x1e293b, 'cadet');
    paskibra.position.set(-9.1, 0.18, -7.5 + pz);
    paskibra.rotation.y = -Math.PI / 2;
    lapUpacara.add(paskibra);
    honorGuard.push(paskibra);
  });
  animatedPlatoonUpdaters.push(time => {
    const t = time % 32;
    const amount = THREE.MathUtils.smoothstep(t, 7.5, 8) * (1 - THREE.MathUtils.smoothstep(t, 13.6, 14));
    for (const guard of honorGuard) {
      const arm = guard.userData.leftArm;
      arm.rotation.x = -2.35 * amount;
      salute(arm, amount);
    }
  });

  const flagPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.3, 0.6, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 })
  );
  flagPlinth.position.set(-10.8, 0.3, -7.5);
  lapUpacara.add(flagPlinth);

  const flagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.16, 13.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.75, roughness: 0.2 })
  );
  flagPole.position.set(-10.8, 6.8, -7.5);
  flagPole.castShadow = true;
  lapUpacara.add(flagPole);

  const flagGroup = new THREE.Group();
  flagGroup.position.set(-10.8, 12.1, -7.5);
  const redStripe = new THREE.Mesh(
    new THREE.BoxGeometry(3.3, 0.92, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.85 })
  );
  redStripe.position.set(1.65, 0.46, 0);
  const whiteStripe = new THREE.Mesh(
    new THREE.BoxGeometry(3.3, 0.92, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 })
  );
  whiteStripe.position.set(1.65, -0.46, 0);
  flagGroup.add(redStripe, whiteStripe);
  lapUpacara.add(flagGroup);

  // Meja Piala Kejuaraan LBB Mu'allimin (di sebelah selatan Podium Upacara, simetris dengan Tiang Bendera!)
  const trophyTableGroup = new THREE.Group();
  trophyTableGroup.position.set(-10.6, 0.18, 7.5);

  const trophyClothMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.78 });
  const trophyGoldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.6 });
  const trophyTopMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.65 });
  const trophyBaseMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.25 });
  const trophyGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.18, metalness: 0.88 });
  const trophySilverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.85 });
  const trophyBronzeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.24, metalness: 0.8 });

  // Meja panjang bertaplak merah-emas + undakan piala
  const tBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.92, 5.8), trophyClothMat);
  tBody.position.y = 0.46;
  tBody.castShadow = true;
  tBody.receiveShadow = true;
  trophyTableGroup.add(tBody);

  const tTrim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 5.86), trophyGoldTrimMat);
  tTrim.position.y = 0.84;
  trophyTableGroup.add(tTrim);

  const tTop = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.05, 5.84), trophyTopMat);
  tTop.position.y = 0.94;
  trophyTableGroup.add(tTop);

  const tRiser = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 5.2), trophyClothMat);
  tRiser.position.set(-0.34, 1.07, 0);
  trophyTableGroup.add(tRiser);

  const trophyRedMetallicMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.2, metalness: 0.78 });
  const trophyPlaqueMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.65 });

  // Piala Kejuaraan Indonesia (Kaki 2 Merah-Emas bertingkat persis referensi foto, & Kaki 1 Merah-Emas untuk baris depan!)
  const addTrophy = (tx, ty, tz, scale, metalMat, isTwinColumn = true) => {
    const tg = new THREE.Group();
    tg.position.set(tx, ty, tz);

    if (isTwinColumn) {
      // 1. Tatakan bawah hitam bertingkat + plakat nama juara emas di sisi depan (+X menghadap pasukan)
      const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 0.04 * scale, 0.44 * scale), trophyBaseMat);
      baseFoot.position.y = 0.02 * scale;
      tg.add(baseFoot);
      const baseBox = new THREE.Mesh(new THREE.BoxGeometry(0.2 * scale, 0.14 * scale, 0.38 * scale), trophyBaseMat);
      baseBox.position.y = 0.11 * scale;
      tg.add(baseBox);
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.015 * scale, 0.1 * scale, 0.3 * scale), trophyPlaqueMat);
      plaque.position.set(0.102 * scale, 0.11 * scale, 0);
      tg.add(plaque);

      // 2. Kaki 2 (2 kolom emas berlekuk kiri & kanan)
      [-0.115 * scale, 0.115 * scale].forEach((cz) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * scale, 0.044 * scale, 0.28 * scale, 8), metalMat);
        col.position.set(0, 0.32 * scale, cz);
        tg.add(col);
        const urn = new THREE.Mesh(new THREE.SphereGeometry(0.062 * scale, 8, 8), metalMat);
        urn.scale.set(1, 0.72, 1);
        urn.position.set(0, 0.31 * scale, cz);
        tg.add(urn);
      });

      // 3. Papan tengah hitam penghubung 2 kaki + 2 puncak kecil emas di kiri-kanan
      const midDeck = new THREE.Mesh(new THREE.BoxGeometry(0.21 * scale, 0.032 * scale, 0.4 * scale), trophyBaseMat);
      midDeck.position.y = 0.475 * scale;
      tg.add(midDeck);
      [-0.135 * scale, 0.135 * scale].forEach((wz) => {
        const wingFinial = new THREE.Mesh(new THREE.ConeGeometry(0.036 * scale, 0.15 * scale, 6), metalMat);
        wingFinial.position.set(0, 0.565 * scale, wz);
        tg.add(wingFinial);
      });

      // 4. Cawan Utama Merah-Emas bertingkat + 2 gagang lengkung emas
      const subStem = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * scale, 0.055 * scale, 0.12 * scale, 8), metalMat);
      subStem.position.y = 0.55 * scale;
      tg.add(subStem);
      const redRing = new THREE.Mesh(new THREE.CylinderGeometry(0.072 * scale, 0.048 * scale, 0.07 * scale, 8), trophyRedMetallicMat);
      redRing.position.y = 0.64 * scale;
      tg.add(redRing);
      const goldBulb = new THREE.Mesh(new THREE.SphereGeometry(0.065 * scale, 8, 8), metalMat);
      goldBulb.scale.set(1, 0.75, 1);
      goldBulb.position.y = 0.72 * scale;
      tg.add(goldBulb);
      const redCup = new THREE.Mesh(new THREE.CylinderGeometry(0.092 * scale, 0.045 * scale, 0.28 * scale, 10), trophyRedMetallicMat);
      redCup.position.y = 0.9 * scale;
      redCup.castShadow = true;
      tg.add(redCup);
      // 2 Gagang lengkung emas di kiri-kanan cawan merah
      [-0.088 * scale, 0.088 * scale].forEach((hz) => {
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075 * scale, 0.014 * scale, 6, 10, Math.PI), metalMat);
        handle.rotation.y = Math.PI / 2;
        handle.rotation.z = hz > 0 ? -Math.PI / 2 : Math.PI / 2;
        handle.position.set(0, 0.87 * scale, hz * 0.9);
        tg.add(handle);
      });

      // 5. Bola Emas Puncak (Golden Orb Crown)
      const topNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * scale, 0.04 * scale, 0.09 * scale, 8), metalMat);
      topNeck.position.y = 1.08 * scale;
      tg.add(topNeck);
      const topOrb = new THREE.Mesh(new THREE.SphereGeometry(0.082 * scale, 10, 10), metalMat);
      topOrb.position.y = 1.19 * scale;
      topOrb.castShadow = true;
      tg.add(topOrb);
    } else {
      // Piala Kaki 1 Merah-Emas untuk baris depan (Kategori & Harapan)
      const baseBox = new THREE.Mesh(new THREE.BoxGeometry(0.18 * scale, 0.14 * scale, 0.22 * scale), trophyBaseMat);
      baseBox.position.y = 0.07 * scale;
      tg.add(baseBox);
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.015 * scale, 0.09 * scale, 0.16 * scale), trophyPlaqueMat);
      plaque.position.set(0.092 * scale, 0.07 * scale, 0);
      tg.add(plaque);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * scale, 0.048 * scale, 0.22 * scale, 8), metalMat);
      stem.position.y = 0.25 * scale;
      tg.add(stem);
      const redCup = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * scale, 0.042 * scale, 0.26 * scale, 10), trophyRedMetallicMat);
      redCup.position.y = 0.48 * scale;
      redCup.castShadow = true;
      tg.add(redCup);
      const topOrb = new THREE.Mesh(new THREE.SphereGeometry(0.068 * scale, 8, 8), metalMat);
      topOrb.position.y = 0.68 * scale;
      tg.add(topOrb);
    }
    trophyTableGroup.add(tg);
  };

  // Baris belakang (di atas undakan): Piala Kaki 2 Merah-Emas (2 Piala Bergilir Raksasa + 6 Piala Juara 1, 2, 3 SD & SMP!)
  addTrophy(-0.34, 1.18, -0.46, 1.25, trophyGoldMat, true);
  addTrophy(-0.34, 1.18, 0.46, 1.25, trophyGoldMat, true);
  addTrophy(-0.34, 1.18, -1.16, 1.06, trophyGoldMat, true);
  addTrophy(-0.34, 1.18, 1.16, 1.06, trophyGoldMat, true);
  addTrophy(-0.34, 1.18, -1.78, 0.94, trophySilverMat, true);
  addTrophy(-0.34, 1.18, 1.78, 0.94, trophySilverMat, true);
  addTrophy(-0.34, 1.18, -2.35, 0.85, trophyBronzeMat, true);
  addTrophy(-0.34, 1.18, 2.35, 0.85, trophyBronzeMat, true);

  // Baris depan (9 Piala Kategori & Harapan Kaki 1 Merah-Emas berkilau)
  [-2.4, -1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8, 2.4].forEach((tz, ti) => {
    const mat = ti % 3 === 0 ? trophyGoldMat : ti % 3 === 1 ? trophySilverMat : trophyBronzeMat;
    addTrophy(0.32, 0.97, tz, 0.84 + (ti === 4 ? 0.14 : 0), mat, false);
  });

  lapUpacara.add(trophyTableGroup);

  tagZone(lapUpacara, 'lapangan_upacara');
  scene.add(lapUpacara);

  // 5. Area Penonton — 2 Tribun Beratap Putih Rame & Bersorak Aktif (ombak suporter + bendera mini!)
  const spectatorGroup = new THREE.Group();
  const tribShirtCols = [0xdc2626, 0x2563eb, 0xf8fafc, 0xf59e0b, 0x10b981, 0x7c3aed, 0x0ea5e9, 0xec4899];
  const tribShirtMats = tribShirtCols.map((col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 }));
  const tribSkinMat = new THREE.MeshStandardMaterial({ color: 0xdba979, roughness: 0.72 });
  const tribPantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const tribPoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const tribHeadGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const tribHairGeo = new THREE.SphereGeometry(0.168, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const tribTorsoGeo = new THREE.CapsuleGeometry(0.19, 0.28, 4, 8);
  const tribLegGeo = new THREE.CapsuleGeometry(0.085, 0.24, 4, 6);
  const tribArmGeo = new THREE.CapsuleGeometry(0.062, 0.28, 4, 6);
  const tribFlagPoleGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.72, 5);
  const tribFlagClothGeo = new THREE.BoxGeometry(0.38, 0.24, 0.03);
  const tribunSpectators = [];

  [-10, 10].forEach((oz, standIdx) => {
    const standGroup = new THREE.Group();
    standGroup.position.set(0, 0, 25 + oz);

    for (let step = 0; step < 3; step++) {
      const tierH = 0.55 + step * 0.5;
      const tierX = -1.4 + step * 1.4;
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, tierH, 16),
        new THREE.MeshStandardMaterial({ color: step % 2 === 0 ? 0x64748b : 0x475569, roughness: 0.8 })
      );
      tier.position.set(tierX, tierH / 2, 0);
      tier.castShadow = true;
      tier.receiveShadow = true;
      standGroup.add(tier);

      // Penonton ramai BERDIRI & aktif bersorak di tiap anak tangga tribun (model anatomis penuh, menghindari tiang di z=-7.4, 0, +7.4!)
      [-6.5, -5.0, -3.5, -2.0, -0.9, 1.0, 2.3, 3.7, 5.1, 6.5].forEach((sz, idx) => {
        if ((step + idx + standIdx) % 5 === 4) return;
        const seed = idx * 3 + step * 7 + standIdx * 13;
        const shirtCol = tribShirtCols[seed % tribShirtCols.length];
        const capCol = tribShirtCols[(seed + 5) % tribShirtCols.length];
        const sg = createPerson(shirtCol, 0x0f172a, capCol, 'supporter');
        const lArmPivot = sg.userData.leftArm;
        const rArmPivot = sg.userData.rightArm;

        if (seed % 3 === 0) {
          const fPole = new THREE.Mesh(tribFlagPoleGeo, tribPoleMat);
          fPole.position.set(0, -0.78, 0);
          const fCloth = new THREE.Mesh(tribFlagClothGeo, tribShirtMats[(seed + 3) % tribShirtMats.length]);
          fCloth.position.set(0.18, -1.02, 0);
          rArmPivot.add(fPole, fCloth);
        }

        sg.position.set(tierX - 0.12, tierH, sz);
        sg.rotation.y = -Math.PI / 2;
        standGroup.add(sg);

        tribunSpectators.push({
          hasFlag: seed % 3 === 0,
          sg,
          lArmPivot,
          rArmPivot,
          baseY: tierH,
          phase: seed * 0.7,
          speed: 5.8 + (seed % 4) * 1.2,
          waveIdx: idx + standIdx * 10,
        });
      });
    }

    [-7.4, 0, 7.4].forEach((pz) => {
      const p = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 3.8, 6),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.35 })
      );
      p.position.set(-1.8, 1.9, pz);
      standGroup.add(p);
    });

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.24, 16.8),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 })
    );
    canopy.position.set(0, 3.85, 0);
    canopy.rotation.z = -0.08;
    canopy.castShadow = true;
    standGroup.add(canopy);

    spectatorGroup.add(standGroup);
  });
  tagZone(spectatorGroup, 'area_penonton');
  scene.add(spectatorGroup);
  animatedPlatoonUpdaters.push((time) => {
    for (const spectator of tribunSpectators) cheerFromStand(spectator, time);
  });

  // 6. Pos SD/MI (Lapangan Basket Hijau-Biru-Merah persis drone 23.51.21!)
  const posSd = new THREE.Group();
  posSd.position.set(-13, 0, 19);
  const sdCourt = new THREE.Mesh(
    new THREE.BoxGeometry(15, 0.22, 26),
    new THREE.MeshStandardMaterial({ map: createBasketballCourtTexture(), roughness: 0.72 })
  );
  sdCourt.position.y = 0.11;
  sdCourt.receiveShadow = true;
  posSd.add(sdCourt);

  [-11.5, 11.5].forEach((hz) => {
    const hoopPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 3.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 })
    );
    hoopPole.position.set(0, 1.8, hz);
    posSd.add(hoopPole);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.2, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.2 })
    );
    board.position.set(0, 3.4, hz > 0 ? hz - 0.5 : hz + 0.5);
    posSd.add(board);
  });

  // Helper KOTAK DANTON resmi (kotak putih + titik hitam di tengah, persis pos-sd.png & pos-smp.png!)
  const buildKotakDanton = () => {
    const kg = new THREE.Group();
    const border = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.08, 1.9),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })
    );
    border.position.y = 0.04;
    const inner = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 0.09, 1.62),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 })
    );
    inner.position.y = 0.045;
    const dot = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
    );
    dot.position.y = 0.05;
    kg.add(border, inner, dot);
    return kg;
  };

  // Helper Meja Juri + 3 Juri (TNI, POLISI, Purna) yang bisa masuk Pos melihat peleton + Pos PMR & Tandu!
  const buildJuryAndPmrStation = ({ parent, tentX, tentZ, faceAxis, clothColor, pmrX, pmrZ, patrolWaypoints }) => {
    const isFaceX = faceAxis === '+X';
    // Meja Juri di dalam tenda + 3 papan nilai & botol minum
    const tableGroup = new THREE.Group();
    tableGroup.position.set(tentX + (isFaceX ? 1.05 : 0), 0, tentZ + (isFaceX ? 0 : 1.05));
    if (isFaceX) tableGroup.rotation.y = Math.PI / 2;

    const tblCloth = new THREE.Mesh(
      new THREE.BoxGeometry(3.3, 0.82, 0.85),
      new THREE.MeshStandardMaterial({ color: clothColor, roughness: 0.78 })
    );
    tblCloth.position.y = 0.41;
    tblCloth.castShadow = true;
    tableGroup.add(tblCloth);

    const tblTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.36, 0.05, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 })
    );
    tblTop.position.y = 0.84;
    tableGroup.add(tblTop);

    [-1.05, 0, 1.05].forEach((px) => {
      const sheet = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.02, 0.3),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 })
      );
      sheet.position.set(px, 0.875, 0.05);
      tableGroup.add(sheet);
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.22, 6),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.1 })
      );
      bottle.position.set(px + 0.28, 0.97, -0.15);
      tableGroup.add(bottle);
    });
    parent.add(tableGroup);

    // 3 Juri: [0] TNI (hijau olive + baret), [1] POLISI (cokelat khaki Polri), [2] Purna/Tonti (hitam-emas)
    const judgeSpecs = [
      { top: 0x3f6212, bot: 0x365314, cap: 0x14532d, slot: -1.05 }, // TNI
      { top: 0x785a3a, bot: 0x4a3728, cap: 0x1c1917, slot: 0 },     // POLISI
      { top: 0x111827, bot: 0x0f172a, cap: 0xfacc15, slot: 1.05 },  // Purna/Tonti
    ];
    const judges = judgeSpecs.map((js, ji) => {
      const jMesh = createPerson(js.top, js.bot, js.cap, 'judge');
      const homeX = tentX + (isFaceX ? -0.35 : js.slot);
      const homeZ = tentZ + (isFaceX ? js.slot : -0.35);
      const homeRot = isFaceX ? Math.PI / 2 : 0;
      jMesh.position.set(homeX, 0, homeZ);
      jMesh.rotation.y = homeRot;

      // Papan clipboard penilaian di tangan kiri juri
      const cb = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.32, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
      );
      cb.position.set(0, -0.26, 0.18);
      cb.rotation.x = -0.85;
      const cp = new THREE.Mesh(
        new THREE.BoxGeometry(0.19, 0.26, 0.045),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 })
      );
      cp.position.set(0, -0.26, 0.185);
      cp.rotation.x = -0.85;
      jMesh.userData.leftArm.add(cb, cp);
      parent.add(jMesh);
      return { mesh: jMesh, homeX, homeZ, homeRot, idx: ji };
    });

    // Animasi Juri TNI & Polisi bergantian keluar tenda masuk ke Pos melihat-lihat peleton lalu kembali ke meja!
    animatedPlatoonUpdaters.push((time) => {
      const cycle = 36.0;
      const ct = time % cycle;
      judges.forEach((j) => {
        // Juri 0 (TNI) keliling arena pada 0..16s, Juri 1 (Polisi) pada 18..34s, Juri 2 tetap mencatat di meja
        const isTniActive = j.idx === 0 && ct < 16.0;
        const isPolisiActive = j.idx === 1 && ct >= 18.0 && ct < 34.0;
        if (isTniActive || isPolisiActive) {
          const lt = isTniActive ? ct : ct - 18.0;
          const pts = [[j.homeX, j.homeZ], ...patrolWaypoints, [j.homeX, j.homeZ]];
          const segCount = pts.length - 1;
          const segDur = 16.0 / segCount;
          const sIdx = Math.min(segCount - 1, Math.floor(lt / segDur));
          const frac = (lt - sIdx * segDur) / segDur;
          const p0 = pts[sIdx];
          const p1 = pts[sIdx + 1];
          const jx = p0[0] + (p1[0] - p0[0]) * frac;
          const jz = p0[1] + (p1[1] - p0[1]) * frac;
          j.mesh.position.set(jx, 0.22, jz);
          const dx = p1[0] - p0[0];
          const dz = p1[1] - p0[1];
          if (Math.hypot(dx, dz) > 0.02) {
            j.mesh.rotation.y = Math.atan2(dx, dz);
          }
          const sw = Math.sin(time * 6.0);
          j.mesh.userData.leftLeg.rotation.x = sw * 0.48;
          j.mesh.userData.rightLeg.rotation.x = -sw * 0.48;
          j.mesh.userData.leftArm.rotation.x = -0.85;
          j.mesh.userData.rightArm.rotation.x = -0.5 + Math.sin(time * 8) * 0.15;
        } else {
          j.mesh.position.set(j.homeX, 0, j.homeZ);
          j.mesh.rotation.y = j.homeRot;
          j.mesh.userData.leftLeg.rotation.x = 0;
          j.mesh.userData.rightLeg.rotation.x = 0;
          j.mesh.userData.leftArm.rotation.x = -0.85;
          j.mesh.userData.rightArm.rotation.x = -0.75 + Math.sin(time * 5.5 + j.idx * 2) * 0.14;
        }
      });
    });

    // Pos PMR (Palang Merah Remaja) di samping tenda juri: Tandu + Kotak P3K + 2 Petugas PMR AKTIF (bisa masuk pos mengevakuasi peserta pingsan!)
    const pmrGroup = new THREE.Group();
    pmrGroup.position.set(pmrX, 0, pmrZ);
    if (isFaceX) pmrGroup.rotation.y = Math.PI / 2;

    const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 });
    const canvasMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.8 });
    const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const whiteBoxMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });

    // Kotak P3K putih dengan Palang Merah (selalu tetap di pos)
    const p3k = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.38), whiteBoxMat);
    p3k.position.set(1.05, 0.18, 0.3);
    p3k.castShadow = true;
    pmrGroup.add(p3k);
    const pc1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.08), redCrossMat);
    pc1.position.set(1.05, 0.37, 0.3);
    const pc2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.24), redCrossMat);
    pc2.position.set(1.05, 0.37, 0.3);
    pmrGroup.add(pc1, pc2);

    // Grup Siaga (tandu di tanah + 2 petugas PMR) — disembunyikan saat mereka berlari masuk Pos membawa tandu!
    const pmrStandbyGroup = new THREE.Group();
    [-0.32, 0.32].forEach((sx) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.25, 6), poleMat);
      pole.rotation.x = Math.PI / 2;
      pole.position.set(sx, 0.24, 0);
      pmrStandbyGroup.add(pole);
    });
    const stretcherBed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 1.75), canvasMat);
    stretcherBed.position.set(0, 0.26, 0);
    stretcherBed.castShadow = true;
    pmrStandbyGroup.add(stretcherBed);
    const tc1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.1), redCrossMat);
    tc1.position.set(0, 0.3, 0);
    const tc2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.32), redCrossMat);
    tc2.position.set(0, 0.3, 0);
    pmrStandbyGroup.add(tc1, tc2);

    const standbyMedics = [-0.95, 0.95].map((mx) => {
      const pmrMedic = createPerson(0xffffff, 0x1e293b, 0xffffff, 'medic');
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), redCrossMat);
      badge.position.set(0, 1.08, 0.15);
      pmrMedic.add(badge);
      pmrMedic.position.set(mx, 0, -0.55);
      pmrStandbyGroup.add(pmrMedic);
      return pmrMedic;
    });
    pmrGroup.add(pmrStandbyGroup);
    parent.add(pmrGroup);

    // Peserta yang pingsan di dalam arena Pos (jatuh rebah saat penampilan -> dievakuasi oleh Tim PMR!)
    const faintedInPos = createPerson(clothColor, 0xffffff, clothColor, 'patient');
    const collapseX = isFaceX ? -2.6 : -3.2;
    const collapseZ = isFaceX ? 3.2 : -2.2;
    faintedInPos.position.set(collapseX, 0.22, collapseZ);
    faintedInPos.visible = false;
    parent.add(faintedInPos);

    // Untuk Pos SMP (non-ambulans): simulasi mandiri 34 detik Tim PMR lari masuk Pos SMP -> angkat peserta pingsan -> bawa ke Pos PMR!
    if (!isFaceX) {
      const smpEvac = new THREE.Group();
      const sStretcher = new THREE.Group();
      [-0.32, 0.32].forEach((sx) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.25, 6), poleMat);
        p.rotation.x = Math.PI / 2;
        p.position.set(sx, 0.78, 0);
        sStretcher.add(p);
      });
      const sBed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 1.75), canvasMat);
      sBed.position.set(0, 0.8, 0);
      sStretcher.add(sBed);
      const sPatient = createPerson(clothColor, 0xffffff, clothColor, 'patient');
      sPatient.rotation.x = -Math.PI / 2;
      sPatient.position.set(0, 0.94, 0.68);
      sStretcher.add(sPatient);
      smpEvac.add(sStretcher);

      const smFront = createPerson(0xffffff, 0x1e293b, 0xffffff, 'medic');
      smFront.position.set(0, 0, 1.2);
      const smBack = createPerson(0xffffff, 0x1e293b, 0xffffff, 'medic');
      smBack.position.set(0, 0, -1.2);
      [smFront, smBack].forEach((m) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), redCrossMat);
        b.position.set(0, 1.08, 0.15);
        m.add(b);
      });
      smpEvac.add(smFront, smBack);
      smpEvac.visible = false;
      parent.add(smpEvac);

      animatedPlatoonUpdaters.push((time) => {
        const st = time % 34.0;
        if (st < 6.0) {
          pmrStandbyGroup.visible = true;
          faintedInPos.visible = false;
          smpEvac.visible = false;
          standbyMedics.forEach((m, mi) => {
            m.rotation.y = Math.sin(time * 1.4 + mi) * 0.25;
          });
        } else if (st < 9.5) {
          // Peserta oleng lalu pingsan rebah di dalam Pos SMP!
          pmrStandbyGroup.visible = true;
          faintedInPos.visible = true;
          smpEvac.visible = false;
          const fallF = Math.min(1, (st - 6.0) / 1.4);
          faintedInPos.rotation.x = -Math.PI / 2 * fallF;
          faintedInPos.position.set(collapseX, 0.22 + 0.12 * fallF, collapseZ);
        } else if (st < 14.0) {
          // Tim PMR lari masuk Pos SMP membawa tandu kosong
          pmrStandbyGroup.visible = false;
          faintedInPos.visible = true;
          faintedInPos.rotation.x = -Math.PI / 2;
          smpEvac.visible = true;
          sPatient.visible = false;
          const f = (st - 9.5) / 4.5;
          const ex = pmrX + (collapseX - pmrX) * f;
          const ez = pmrZ + (collapseZ - pmrZ) * f;
          smpEvac.position.set(ex, 0.22, ez);
          smpEvac.rotation.y = Math.atan2(collapseX - pmrX, collapseZ - pmrZ);
          const sw = Math.sin(time * 8.0);
          [smFront, smBack].forEach((m) => {
            m.userData.leftLeg.rotation.x = sw * 0.55;
            m.userData.rightLeg.rotation.x = -sw * 0.55;
            m.userData.leftArm.rotation.x = -0.35;
            m.userData.rightArm.rotation.x = -0.35;
          });
        } else if (st < 17.0) {
          // Mengangkat peserta pingsan ke atas tandu di tengah Pos SMP
          pmrStandbyGroup.visible = false;
          faintedInPos.visible = false;
          smpEvac.visible = true;
          sPatient.visible = true;
          smpEvac.position.set(collapseX, 0.22, collapseZ);
          [smFront, smBack].forEach((m) => {
            m.userData.leftLeg.rotation.x = 0;
            m.userData.rightLeg.rotation.x = 0;
          });
        } else if (st < 22.5) {
          // Membawa tandu berisi peserta pingsan keluar Pos SMP ke Pos PMR
          pmrStandbyGroup.visible = false;
          faintedInPos.visible = false;
          smpEvac.visible = true;
          sPatient.visible = true;
          const f = (st - 17.0) / 5.5;
          const ex = collapseX + (pmrX - collapseX) * f;
          const ez = collapseZ + (pmrZ - collapseZ) * f;
          smpEvac.position.set(ex, 0.22, ez);
          smpEvac.rotation.y = Math.atan2(pmrX - collapseX, pmrZ - collapseZ);
          const sw = Math.sin(time * 6.5);
          [smFront, smBack].forEach((m) => {
            m.userData.leftLeg.rotation.x = sw * 0.48;
            m.userData.rightLeg.rotation.x = -sw * 0.48;
            m.userData.leftArm.rotation.x = -0.35;
            m.userData.rightArm.rotation.x = -0.35;
          });
        } else {
          // Peserta ditangani di Pos PMR hingga pulih, tim kembali siaga
          pmrStandbyGroup.visible = true;
          faintedInPos.visible = false;
          smpEvac.visible = false;
        }
      });
    }

    return { pmrStandbyGroup, faintedInPos, standbyMedics };
  };

  // Tenda JURI Merah di tengah sisi panjang 25m Barat + KOTAK DANTON + 3 Juri (TNI/Polisi) + PMR & Tandu!
  const juryTentSd = buildTent(4.5, 4.5, 0xdc2626);
  juryTentSd.position.set(-10.2, 0, 0);
  posSd.add(juryTentSd);
  const kotakDantonSd = buildKotakDanton();
  kotakDantonSd.position.set(-8.6, 0, -4.8);
  posSd.add(kotakDantonSd);
  const sdPmrCtrl = buildJuryAndPmrStation({
    parent: posSd,
    tentX: -10.2,
    tentZ: 0,
    faceAxis: '+X',
    clothColor: 0x991b1b,
    pmrX: -10.4,
    pmrZ: 4.5,
    patrolWaypoints: [
      [-6.5, -3.2],
      [-4.0, -4.8],
      [4.0, -4.8],
      [4.0, 4.8],
      [-4.0, 4.8],
      [-6.5, 3.0],
    ],
  });
  tagZone(posSd, 'pos_sd');
  scene.add(posSd);

  // 7. Daerah Persiapan (alami langsung di pelataran tanpa lantai ungu & garis warna; hitbox klik transparan tetap aktif)
  const dpGroup = new THREE.Group();
  dpGroup.position.set(-19, 0, 40);
  const dpHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.05, 12),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  dpHitbox.position.y = 0.03;
  dpGroup.add(dpHitbox);
  tagZone(dpGroup, 'daerah_persiapan');
  scene.add(dpGroup);

  // 8. Pos SMP/MTs (26 x 15 M / 12 MENIT — sejajar lurus Utara-Selatan: START Utara, FINISH Selatan, JURI & Kotak Danton Timur!)
  const posSmp = new THREE.Group();
  posSmp.position.set(-27.0, 0, 56.5);
  posSmp.rotation.y = -Math.PI / 2;
  const smpCourt = new THREE.Mesh(
    new THREE.BoxGeometry(21, 0.22, 12.2),
    new THREE.MeshStandardMaterial({ map: createArenaTexture('#2563eb', '#1d4ed8', 'POS SMP/MTs'), roughness: 0.75 })
  );
  smpCourt.position.y = 0.11;
  smpCourt.receiveShadow = true;
  posSmp.add(smpCourt);

  const juryTentSmp = buildTent(4.5, 4.5, 0x1d4ed8);
  juryTentSmp.position.set(0, 0, -8.5);
  posSmp.add(juryTentSmp);
  const kotakDantonSmp = buildKotakDanton();
  kotakDantonSmp.position.set(4.2, 0, -7.2);
  posSmp.add(kotakDantonSmp);
  const smpPmrCtrl = buildJuryAndPmrStation({
    parent: posSmp,
    tentX: 0,
    tentZ: -8.5,
    faceAxis: '+Z',
    clothColor: 0x1e3a8a,
    pmrX: -4.6,
    pmrZ: -8.6,
    patrolWaypoints: [
      [-3.2, -5.2],
      [-5.2, -4.2],
      [-5.2, 4.2],
      [5.2, 4.2],
      [5.2, -4.2],
      [3.0, -5.2],
    ],
  });
  tagZone(posSmp, 'pos_smp');
  scene.add(posSmp);

  // 9. Masjid Hajah Yuliana (with nighttime illuminated lobby!)
  scene.add(buildMasjidHajahYuliana(lampMaterials, nightPointLights));

  // 10. Embung Detail Selatan
  const embungCtrl = buildEmbungPark(lampMaterials);
  scene.add(embungCtrl.group);

  // 11. Math'am Asli Terbangun & 1918 Mart (Toserba) + Rumah Dinas Terhubung
  const toserba = new THREE.Group();
  toserba.position.set(-51, 0, -18);

  const matham = buildMathamBuilding(lampMaterials, animatedPlatoonUpdaters);
  matham.position.set(14.2, 0, -22);
  toserba.add(matham);

  const mart1918 = build1918MartComplex(lampMaterials, animatedPlatoonUpdaters);
  mart1918.position.set(-7.8, 0, -10.5);
  toserba.add(mart1918);

  tagZone(toserba, 'toserba');
  scene.add(toserba);

  // 12. 4 Blok Asrama Santri (Masing-masing persis foto asli!)
  const asrama = new THREE.Group();
  const rusunNorth = buildRusunAsramaBlock(36, 12.2);
  rusunNorth.position.set(-76, 0, -54);
  asrama.add(rusunNorth);

  const rusunWest = buildAsramaWhiteGreyBlock(38, 12.2);
  rusunWest.position.set(-80, 0, -18);
  rusunWest.rotation.y = Math.PI / 2 - 0.3;
  asrama.add(rusunWest);

  const rusunFarNW = buildAsramaBoxPodBlock(34, 11.5, 'C');
  rusunFarNW.position.set(-108, 0, -44);
  rusunFarNW.rotation.y = Math.PI / 2;
  asrama.add(rusunFarNW);

  const rusunFarSW = buildAsramaBoxPodBlock(36, 11.8, 'D');
  rusunFarSW.position.set(-108, 0, 18);
  rusunFarSW.rotation.y = Math.PI / 2;
  asrama.add(rusunFarSW);

  const asramaCParking = buildAsramaCParkingAndWalkway();
  asrama.add(asramaCParking);

  // Rumah Dinas Pamong di antara Asrama C dan Asrama D (menghadap Timur)
  const rumahPamong = buildRumahDinasPamong();
  rumahPamong.position.set(-107.5, 0, -14.5);
  rumahPamong.rotation.y = Math.PI / 2;
  asrama.add(rumahPamong);

  tagZone(asrama, 'asrama');
  scene.add(asrama);

  // 13. Parkir Roda 2
  const pR2 = new THREE.Group();
  pR2.position.set(74, 0, -10);
  const pR2Pad = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.18, 10),
    new THREE.MeshStandardMaterial({ color: 0xd9a912, roughness: 0.82 })
  );
  pR2Pad.position.y = 0.09;
  pR2Pad.receiveShadow = true;
  pR2.add(pR2Pad);

  const parkedBikeCols = [0x1e293b, 0xb91c1c, 0xf8fafc, 0x1d4ed8, 0x334155, 0x0f766e, 0xd97706];
  for (let i = 0; i < 14; i++) {
    const bike = buildMotorcycle(parkedBikeCols[i % parkedBikeCols.length], false);
    bike.position.set(-14 + i * 2.1, 0.18, i % 2 === 0 ? -2.2 : 2.2);
    bike.rotation.y = i % 2 === 0 ? -Math.PI / 2 : Math.PI / 2;
    bike.rotation.x = 0.06; // miring standar samping realistis
    pR2.add(bike);
  }
  tagZone(pR2, 'parkir_r2');
  scene.add(pR2);

  // 14. Parkir Roda 4
  const pR4 = new THREE.Group();
  pR4.position.set(70, 0, 19);
  const pR4Pad = new THREE.Mesh(
    new THREE.BoxGeometry(46, 0.2, 24),
    new THREE.MeshStandardMaterial({ color: 0x8f6b48, roughness: 0.88 })
  );
  pR4Pad.position.y = 0.1;
  pR4Pad.receiveShadow = true;
  pR4.add(pR4Pad);

  const bus1 = buildCar(0xfacc15, true);
  bus1.position.set(-14, 0.2, -6);
  pR4.add(bus1);
  const bus2 = buildCar(0x16a34a, true);
  bus2.position.set(-14, 0.2, 5);
  pR4.add(bus2);

  [0xef4444, 0x3b82f6, 0xf8fafc, 0x64748b, 0x10b981, 0xf97316].forEach((col, i) => {
    const c = buildCar(col, false);
    c.position.set(2 + (i % 3) * 6.5, 0.2, i < 3 ? -6 : 5);
    pR4.add(c);
  });
  tagZone(pR4, 'parkir_r4');
  scene.add(pR4);

  // 15. Plang Resmi Depan Pos Satpam & Pos Satpam
  const gateGroup = new THREE.Group();
  gateGroup.position.set(100, 0, 0);

  const greenGateMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.72 });
  const darkPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 });

  const createFrontSignboardTexture = () => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 320;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4a4f57';
    ctx.fillRect(0, 0, 1024, 320);
    ctx.fillStyle = '#5c626c';
    ctx.fillRect(0, 0, 1024, 6);
    ctx.fillStyle = '#363a40';
    ctx.fillRect(0, 314, 1024, 6);

    const cx = 148;
    const cy = 160;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#eab308';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.fillStyle = '#15803d';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1e3a8a';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();

    ctx.fillStyle = '#eab308';
    ctx.font = '900 70px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('مدرسة المعلمين المحمدية', 625, 125);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px sans-serif';
    ctx.fillText("MADRASAH MU'ALLIMIN MUHAMMADIYAH", 625, 218);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const signboardGroup = new THREE.Group();
  signboardGroup.position.set(1.5, 0, -7.8);
  signboardGroup.rotation.y = 0;

  [-3.8, 0, 3.8].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.5, 0.24), darkPoleMat);
    leg.position.set(lx, 0.75, 0);
    leg.castShadow = true;
    signboardGroup.add(leg);
  });

  const signBackMat = new THREE.MeshStandardMaterial({ color: 0x3f444b, roughness: 0.7 });
  const signFrontMat = new THREE.MeshStandardMaterial({ map: createFrontSignboardTexture(), roughness: 0.45, metalness: 0.12 });
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 3.3, 0.32),
    [signBackMat, signBackMat, signBackMat, signBackMat, signFrontMat, signBackMat]
  );
  signBoard.position.set(0, 2.85, 0);
  signBoard.castShadow = true;
  signboardGroup.add(signBoard);
  gateGroup.add(signboardGroup);

  // Palang pintu Gerbang Utara dalam posisi TERBUKA (terangkat 78 derajat) selama hari lomba agar kendaraan melintas bersih!
  [-4.2, 1.8].forEach((bz) => {
    const barPost = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.35, 0.35), darkPoleMat);
    barPost.position.set(1.5, 0.68, bz + 2.1);
    gateGroup.add(barPost);
    const barPivot = new THREE.Group();
    barPivot.position.set(1.5, 1.25, bz + 2.1);
    barPivot.rotation.x = Math.PI * 0.43; // terbuka ke atas
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 4.0),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, metalness: 0.3 })
    );
    bar.position.set(0, 0, -2.0);
    barPivot.add(bar);
    gateGroup.add(barPivot);
  });

  const satpamPost = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.6, 5.4), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 }));
  satpamPost.position.set(0, 1.8, 10.5);
  satpamPost.castShadow = true;
  gateGroup.add(satpamPost);

  const satpamGlass = new THREE.Mesh(
    new THREE.BoxGeometry(5.55, 1.5, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15, metalness: 0.6 })
  );
  satpamGlass.position.set(0, 2.15, 10.5);
  gateGroup.add(satpamGlass);

  const satpamRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 6.8), greenGateMat);
  satpamRoof.position.set(0, 3.82, 10.5);
  satpamRoof.castShadow = true;
  gateGroup.add(satpamRoof);

  tagZone(gateGroup, 'pos_satpam');
  scene.add(gateGroup);

  // 16. 5 Pasukan Upacara — Warna Seragam Asli dari Logo Sekolah Pendaftar LBB Mu'allimin 2027!
  const upacaraSquads = [
    { z: 10.5, topColor: 0x1b181a, bottomColor: 0x11131a, capColor: 0xcb372c, chestNumber: 'SMP-222' }, // SMPN 5 Yogyakarta (#1b181a + #cb372c)
    { z: 17.75, topColor: 0x034525, bottomColor: 0xf8fafc, capColor: 0xd7ca24, chestNumber: 'SD-111' }, // MIN 1 Yogyakarta (#034525 + #d7ca24)
    { z: 25.0, topColor: 0x393996, bottomColor: 0xf8fafc, capColor: 0xfdf819, chestNumber: 'SD-121' },  // SD Muhammadiyah Condongcatur (#393996 + #fdf819)
    { z: 32.25, topColor: 0x8b1b75, bottomColor: 0xf8fafc, capColor: 0x8ac443, chestNumber: 'SMP-232' }, // SMPN 1 Godean (#8b1b75 + #8ac443)
    { z: 39.5, topColor: 0x01adf4, bottomColor: 0x0f172a, capColor: 0xfcdb02, chestNumber: 'SMP-242' }, // SMPN 1 Sedayu (#01adf4 + #fcdb02)
  ];
  upacaraSquads.forEach((sq) => {
    const pUp = buildMarchingPlatoon({
      x: 18.0,
      z: sq.z,
      rotationY: -Math.PI / 2,
      topColor: sq.topColor,
      bottomColor: sq.bottomColor,
      capColor: sq.capColor,
      zoneId: 'lapangan_upacara',
      mode: 'upacara',
      chestNumber: sq.chestNumber,
    });
    scene.add(pUp.group);
    animatedPlatoonUpdaters.push(pUp.update);
  });

  // 16b. 2 Panitia Daerah Persiapan (DP) permanen membawa clipboard — memeriksa bergantian setiap peleton yang antre di DP!
  const dpPanitiaList = [
    { x: -15.2, z: 40, rotY: Math.PI }, // Panitia DP slot SD/MI
    { x: -22.8, z: 40, rotY: 0 },       // Panitia DP slot SMP/MTs
  ].map((cfg, pi) => {
    const holder = new THREE.Group();
    holder.position.set(cfg.x, 0.14, cfg.z);
    holder.rotation.y = cfg.rotY;
    const pan = createPerson(0x0f172a, 0x1e293b, 0xf59e0b, 'staff');
    const clipBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.34, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
    );
    clipBoard.position.set(0, -0.28, 0.18);
    clipBoard.rotation.x = -0.9;
    const clipPaper = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.28, 0.045),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
    );
    clipPaper.position.set(0, -0.28, 0.185);
    clipPaper.rotation.x = -0.9;
    pan.userData.leftArm.add(clipBoard, clipPaper);
    holder.add(pan);
    tagZone(holder, 'daerah_persiapan');
    scene.add(holder);
    return { pan, offset: pi * 3.2 };
  });

  const dpStops = [
    [-3.15, 1.45, Math.PI / 2],
    [-1.6, 1.45, Math.PI],
    [0.0, 1.45, Math.PI],
    [1.6, 1.45, Math.PI],
    [3.15, 1.45, -Math.PI / 2],
    [3.15, -1.45, -Math.PI / 2],
    [1.0, -1.45, 0],
    [-1.2, -1.45, 0],
    [-3.15, -1.45, Math.PI / 2],
  ];
  animatedPlatoonUpdaters.push((time) => {
    dpPanitiaList.forEach(({ pan, offset }) => {
      const segDur = 2.0;
      const totalDur = dpStops.length * segDur;
      const pt = (time + offset) % totalDur;
      const idx = Math.floor(pt / segDur);
      const frac = (pt % segDur) / segDur;
      const cur = dpStops[idx];
      const nxt = dpStops[(idx + 1) % dpStops.length];
      if (frac < 0.45) {
        const m = frac / 0.45;
        pan.position.set(cur[0] + (nxt[0] - cur[0]) * m, 0, cur[1] + (nxt[1] - cur[1]) * m);
        pan.rotation.y = Math.atan2(nxt[0] - cur[0], nxt[1] - cur[1]);
        const sw = Math.sin(time * 7.0);
        pan.userData.leftLeg.rotation.x = sw * 0.45;
        pan.userData.rightLeg.rotation.x = -sw * 0.45;
        pan.userData.rightArm.rotation.x = sw * 0.35;
        pan.userData.leftArm.rotation.x = -0.75;
      } else {
        pan.position.set(nxt[0], 0, nxt[1]);
        pan.rotation.y = nxt[2];
        pan.userData.leftLeg.rotation.x = 0;
        pan.userData.rightLeg.rotation.x = 0;
        pan.userData.leftArm.rotation.x = -0.95;
        pan.userData.rightArm.rotation.x = -0.9 + Math.sin(time * 12) * 0.16;
      }
    });
  });

  // 16c. 6 PELETON LOMBA BERGANTIAN (3 SD/MI + 3 SMP/MTs) SESUAI ALUR RESMI JUKNIS!
  // Formasi 21 personel + 1 Danton + Nomor Dada resmi (SD-111..175 / SMP-222..286) disematkan pada dada Saf 2 Banjar 1 (S2B1)!
  const createChestBibMesh = (chestNumber) => {
    const isSdBib = chestNumber.startsWith('SD');
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 192);
    const accent = isSdBib ? '#dc2626' : '#1d4ed8';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 242, 178);
    ctx.fillStyle = accent;
    ctx.fillRect(7, 7, 242, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NO. DADA', 128, 36);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 76px sans-serif';
    ctx.fillText(chestNumber.replace(/^(SD|SMP)-/, ''), 128, 134);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(chestNumber, 128, 170);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.27),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    mesh.position.set(0, 1.03, 0.165);
    return mesh;
  };

  const buildRelayPlatoon = ({ category, topColor, bottomColor, capColor, offset, chestNumber }) => {
    const squadGroup = new THREE.Group();
    const cadets = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 7; c++) {
        const idx = r * 7 + c;
        const m = createPerson(topColor, bottomColor, capColor, 'cadet');
        // Teknis resmi Juknis LBB Mu'allimin 2027: Nomor Dada wajib disematkan pada dada personel Saf 2 Banjar 1 (S2B1: r=1, c=0)!
        if (chestNumber && r === 1 && c === 0) {
          m.add(createChestBibMesh(chestNumber));
        }
        // Formasi di dalam Pos (3 shaf x 7 banjar)
        const shafX = (c - 3) * 0.85;
        const shafZ = (r - 1) * 0.92;
        // Formasi bergerak di luar Pos (2 banjar rapi & kompak agar tidak menyerempet saat belok)
        const banjar2X = (idx % 2 - 0.5) * 0.72;
        const banjar2Z = (5 - Math.floor(idx / 2)) * 0.62;
        m.position.set(shafX, 0, shafZ);
        m.userData.baseX = shafX;
        m.userData.baseZ = shafZ;
        m.userData.banjar2X = banjar2X;
        m.userData.banjar2Z = banjar2Z;
        m.userData.col = c;
        m.userData.row = r;
        squadGroup.add(m);
        cadets.push(m);
      }
    }
    tagZone(squadGroup, category === 'sd' ? 'pos_sd' : 'pos_smp');
    scene.add(squadGroup);

    const danton = createPerson(topColor, bottomColor, 0xfacc15, 'commander');
    tagZone(danton, category === 'sd' ? 'pos_sd' : 'pos_smp');
    scene.add(danton);

    const isSd = category === 'sd';
    // Kecepatan baris-berbaris PBB konstan & natural (2.6 m/s ≈ 104 langkah/menit — TIDAK mengebut seperti robot!)
    const MARCH_SPEED = 2.6;
    const TARGET_CYCLE = 195.0; // Siklus seragam SD & SMP; jeda 32.5 detik antar peleton -> selalu 1 di DP, 1 di Pos, 1 berjalan santai!

    // Daftar langkah: [x0, z0, x1, z1, state, fixedRotY, fixedDurOrNull]
    // Semua jalur dijamin 100% steril dari Tribun SMP, Gerbang Sport Center, Tenda Juri, Bazar UMKM, & arus kendaraan Boulevard!
    const rawSteps = isSd ? [
      [34.5, -7.2, 34.5, -7.2, 'pause', -Math.PI / 2, 4.0],     // 1. Turun Bus Drop-Off
      [34.5, -7.2, 14.5, -7.2, 'march', null, null],             // 2. Menuju tenda Registrasi
      [14.5, -7.2, 14.5, -7.2, 'pause', Math.PI, 4.5],           // 3. Check-In Registrasi
      [14.5, -7.2, 7.2, -7.2, 'march', null, null],              // 4a. Memutar ke gerbang Taman Timur
      [7.2, -7.2, 7.2, -19.5, 'march', null, null],              // 4b. Masuk Basecamp SD
      [7.2, -19.5, 7.2, -19.5, 'pause', 0, 5.5],                 // 5. Persiapan di Basecamp SD
      [7.2, -19.5, 7.2, -4.2, 'march', null, null],              // 6. Keluar Basecamp ke trotoar utara Boulevard
      [7.2, -4.2, -32.4, -4.2, 'march', null, null],             // 7. Melintasi depan Bazar (Z=-4.2, bebas kendaraan & tenda!)
      [-32.4, -4.2, -32.4, 33.0, 'march', null, null],           // 8. Koridor Barat steril (bebas Tenda Juri & Sport Center!)
      [-32.4, 33.0, -15.2, 33.0, 'march', null, null],           // 9a. Belok ke utara DP SD
      [-15.2, 33.0, -15.2, 40.0, 'march', null, null],           // 9b. Masuk slot DP SD/MI
      [-15.2, 40.0, -15.2, 40.0, 'dp_wait', Math.PI, 'AUTO_DP'], // 10. Menunggu & dicek Panitia di DP SD
      [-15.2, 40.0, -7.5, 30.5, 'march', null, null],            // 11. Menuju START Pos SD
      [-7.5, 30.5, -13.0, 19.0, 'march', null, null],            // 12. Masuk tengah arena Pos SD
      [-13.0, 19.0, -13.0, 19.0, 'perform_sd', -Math.PI / 2, 30.0], // 13. TAMPIL PBB DASAR DI POS SD!
      [-13.0, 19.0, -18.5, 8.2, 'march', null, null],            // 14. Keluar lewat FINISH Pos SD
      [-18.5, 8.2, -34.0, 8.2, 'march', null, null],             // 15a. Lurus ke Barat di celah aman antara Sport Center & Tenda Juri!
      [-34.0, 8.2, -40.0, 14.0, 'march', null, null],            // 15b. Menuju Pelataran Depan Masjid
      [-40.0, 14.0, -46.4, 25.4, 'march', null, null],           // 15c. Masuk Spot Foto Depan Masjid
      [-46.4, 25.4, -46.4, 25.4, 'photo_sd', 2.66, 7.0],         // 15d. FOTO PELETON BERSAMA SD DEPAN MASJID!
      [-46.4, 25.4, -39.5, 12.0, 'march', null, null],           // 15e. Keluar pelataran Masjid
      [-39.5, 12.0, -39.5, -5.8, 'march', null, null],           // 15f. Naik ke trotoar utara Boulevard (Z=-5.8, bebas kendaraan!)
      [-39.5, -5.8, 7.2, -5.8, 'march', null, null],             // 16a. Berbaris pulang di jalur steril utara (bebas Sport Center & Ambulans!)
      [7.2, -5.8, 7.2, -19.5, 'march', null, null],              // 16b. Masuk kembali ke Basecamp Gedung M!
      [7.2, -19.5, 7.2, -19.5, 'pause', Math.PI, 4.0],           // 17. Tiba & istirahat kembali di Basecamp
    ] : [
      [34.5, -7.2, 34.5, -7.2, 'pause', -Math.PI / 2, 4.0],      // 1. Turun Bus Drop-Off
      [34.5, -7.2, 14.5, -7.2, 'march', null, null],             // 2. Menuju tenda Registrasi
      [14.5, -7.2, 14.5, -7.2, 'pause', Math.PI, 4.5],           // 3. Check-In Registrasi
      [14.5, -7.2, 12.2, -7.2, 'march', null, null],             // 4a. Memutar ke jalur SMP Basecamp
      [12.2, -7.2, 12.2, -27.5, 'march', null, null],            // 4b. Masuk Basecamp SMP
      [12.2, -27.5, 12.2, -27.5, 'pause', 0, 5.5],               // 5. Persiapan di Basecamp SMP
      [12.2, -27.5, 12.2, -4.2, 'march', null, null],            // 6. Keluar Basecamp ke trotoar utara Boulevard
      [12.2, -4.2, -32.4, -4.2, 'march', null, null],            // 7. Melintasi depan Bazar (Z=-4.2, bebas kendaraan & tenda!)
      [-32.4, -4.2, -32.4, 34.2, 'march', null, null],           // 8. Koridor Barat steril
      [-32.4, 34.2, -22.8, 34.2, 'march', null, null],           // 9a. Belok ke utara DP SMP
      [-22.8, 34.2, -22.8, 40.0, 'march', null, null],           // 9b. Masuk slot DP SMP/MTs
      [-22.8, 40.0, -22.8, 40.0, 'dp_wait', 0, 'AUTO_DP'],       // 10. Menunggu & dicek Panitia di DP SMP
      [-22.8, 40.0, -27.0, 47.0, 'march', null, null],           // 11. Menuju START Pos SMP
      [-27.0, 47.0, -27.0, 56.5, 'march', null, null],           // 12. Masuk tengah arena Pos SMP
      [-27.0, 56.5, -27.0, 56.5, 'perform_smp', Math.PI / 2, 30.0], // 13. TAMPIL PBB & VARIASI DI POS SMP!
      [-27.0, 56.5, -27.0, 70.5, 'march', null, null],           // 14. Keluar lewat FINISH Pos SMP
      [-27.0, 70.5, -42.5, 70.5, 'march', null, null],           // 15a. Lurus ke Barat melewati ujung selatan Tribun SMP (ANTI NABRAK TRIBUN!)
      [-42.5, 70.5, -42.5, 36.0, 'march', null, null],           // 15b. Belok Utara menyusuri koridor steril antara Tribun & Menara Masjid!
      [-42.5, 36.0, -46.4, 25.4, 'march', null, null],           // 15c. Masuk Spot Foto Depan Masjid
      [-46.4, 25.4, -46.4, 25.4, 'photo_smp', 2.66, 7.0],        // 15d. FOTO PELETON BERSAMA SMP DEPAN MASJID!
      [-46.4, 25.4, -39.5, 12.0, 'march', null, null],           // 15e. Keluar pelataran Masjid
      [-39.5, 12.0, -39.5, -5.8, 'march', null, null],           // 15f. Naik ke trotoar utara Boulevard (Z=-5.8, bebas kendaraan!)
      [-39.5, -5.8, 12.2, -5.8, 'march', null, null],            // 16a. Berbaris pulang di jalur steril utara (bebas Sport Center & Ambulans!)
      [12.2, -5.8, 12.2, -27.5, 'march', null, null],            // 16b. Masuk kembali ke Basecamp Gedung M!
      [12.2, -27.5, 12.2, -27.5, 'pause', Math.PI, 4.0],         // 17. Tiba & istirahat kembali di Basecamp
    ];

    // Hitung durasi setiap segmen dari jarak aslinya (kecepatan konstan 2.6 m/s) dan seragamkan totalCycle = TARGET_CYCLE
    let nonDpSum = 0;
    const stepDurs = rawSteps.map(([x0, z0, x1, z1, , , fDur]) => {
      if (fDur === 'AUTO_DP') return 0;
      const d = fDur !== null ? fDur : Math.max(0.9, Math.hypot(x1 - x0, z1 - z0) / MARCH_SPEED);
      nonDpSum += d;
      return d;
    });
    const dpDur = Math.max(22.0, TARGET_CYCLE - nonDpSum);
    let tCursor = 0;
    const timeline = rawSteps.map((st, idx) => {
      const dur = st[6] === 'AUTO_DP' ? dpDur : stepDurs[idx];
      const entry = [tCursor, tCursor + dur, st[0], st[1], st[2], st[3], st[4], st[5]];
      tCursor += dur;
      return entry;
    });
    const totalCycle = tCursor;
    const actualOffset = offset * totalCycle;

    // Helper rotasi sudut terpendek + transisi halus agar belok & ganti formasi TIDAK kaku seperti robot!
    const lerpAngle = (cur, target, alpha) => {
      let diff = ((target - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      return cur + diff * alpha;
    };
    const smoothLimbs = (m, lLeg, rLeg, lArm, rArm, yOff = 0, saluting = false) => {
      const a = 0.22;
      m.position.y += (yOff - m.position.y) * a;
      m.userData.leftLeg.rotation.x += (lLeg - m.userData.leftLeg.rotation.x) * a;
      m.userData.rightLeg.rotation.x += (rLeg - m.userData.rightLeg.rotation.x) * a;
      m.userData.leftArm.rotation.x += (lArm - m.userData.leftArm.rotation.x) * a;
      m.userData.rightArm.rotation.x += (rArm - m.userData.rightArm.rotation.x) * a;
      const arm = m.userData.leftArm;
      salute(arm, THREE.MathUtils.lerp(arm.userData.saluteAmount ?? 0, saluting ? 1 : 0, a));
    };

    let curSquadYaw = null;
    let curDantonX = null;
    let curDantonZ = null;
    let curDantonYaw = null;

    animatedPlatoonUpdaters.push((time) => {
      const ct = (time + actualOffset) % totalCycle;
      let seg = timeline[0];
      for (let i = 0; i < timeline.length; i++) {
        if (ct >= timeline[i][0] && ct < timeline[i][1]) {
          seg = timeline[i];
          break;
        }
      }
      const [t0, t1, x0, z0, x1, z1, state, fixedRot] = seg;
      const frac = Math.min(1, Math.max(0, (ct - t0) / (t1 - t0)));
      const px = x0 + (x1 - x0) * frac;
      const pz = z0 + (z1 - z0) * frac;
      let targetHeading = fixedRot !== null ? fixedRot : Math.atan2(x1 - x0, z1 - z0);

      if (state === 'perform_sd') {
        const pt = ct - t0;
        const turnAng = pt > 9.0 && pt <= 19.0 ? Math.PI / 2 : 0;
        targetHeading = -Math.PI / 2 + turnAng;
      }

      if (curSquadYaw === null) curSquadYaw = targetHeading;
      else curSquadYaw = lerpAngle(curSquadYaw, targetHeading, 0.14);

      const baseY = pz < -7.5 && px > -28 && px < 28 ? 0.54 : 0.22;
      squadGroup.position.set(px, baseY, pz);
      squadGroup.rotation.y = curSquadYaw;

      let targetDantonX = px;
      let targetDantonZ = pz;
      let targetDantonYaw = curSquadYaw;
      let dantonLimbs = [0, 0, 0, 0, 0];

      if (state === 'perform_sd') {
        const pt = ct - t0;
        const sw = Math.sin(time * 6.0);
        const bn = Math.abs(Math.cos(time * 6.0)) * 0.045;
        const isHormat = pt > 20.0 && pt < 25.0;
        cadets.forEach((m) => {
          m.position.x += (m.userData.baseX - m.position.x) * 0.12;
          m.position.z += (m.userData.baseZ - m.position.z) * 0.12;
          if (isHormat) {
            smoothLimbs(m, 0, 0, -2.35, 0, 0, true);
          } else {
            smoothLimbs(m, sw * 0.58, -sw * 0.58, -sw * 0.72, sw * 0.72, bn);
          }
        });
        targetDantonX = -21.6;
        targetDantonZ = 14.2;
        targetDantonYaw = Math.PI / 2;
        dantonLimbs = [0, 0, isHormat ? -2.35 : 0, isHormat ? 0 : -0.45 + Math.sin(time * 4.0) * 0.18, 0, isHormat];
      } else if (state === 'perform_smp') {
        const pt = ct - t0;
        const sw = Math.sin(time * 6.2);
        const bn = Math.abs(Math.cos(time * 6.2)) * 0.05;
        const formV = pt > 9.0 && pt < 21.0;
        const wave = pt >= 21.0;
        cadets.forEach((m) => {
          const tx = formV ? m.userData.baseX * 1.12 : m.userData.baseX;
          const tz = formV ? m.userData.baseZ + Math.abs(m.userData.col - 3) * 0.78 - 1.1 : m.userData.baseZ;
          m.position.x += (tx - m.position.x) * 0.1;
          m.position.z += (tz - m.position.z) * 0.1;
          if (formV) {
            smoothLimbs(m, sw * 0.52, -sw * 0.52, -1.2 + sw * 0.25, -1.2 - sw * 0.25, bn);
          } else if (wave) {
            const wv = Math.sin(time * 5.0 - m.userData.col * 0.6);
            smoothLimbs(m, 0, 0, -1.45 + wv * 0.85, -1.45 - wv * 0.85, Math.max(0, wv) * 0.1);
          } else {
            smoothLimbs(m, sw * 0.6, -sw * 0.6, -sw * 0.75, sw * 0.75, bn);
          }
        });
        targetDantonX = -19.8;
        targetDantonZ = 60.7;
        targetDantonYaw = -Math.PI / 2;
        dantonLimbs = [0, 0, 0, -0.48 + Math.sin(time * 4.5) * 0.22, 0];
      } else if (state === 'photo_sd' || state === 'photo_smp') {
        const cheer = Math.sin(time * 6.5 + actualOffset);
        cadets.forEach((m, idx) => {
          m.position.x += (m.userData.baseX * 0.85 - m.position.x) * 0.14;
          m.position.z += (m.userData.baseZ * 0.85 - m.position.z) * 0.14;
          const poseArm = idx % 2 === 0 ? -2.3 + cheer * 0.18 : -1.88 - cheer * 0.14;
          smoothLimbs(m, 0, 0, poseArm, poseArm, Math.max(0, cheer) * 0.06);
        });
        const lx = -2.9;
        const lz = 1.1;
        targetDantonX = px + lx * Math.cos(curSquadYaw) + lz * Math.sin(curSquadYaw);
        targetDantonZ = pz - lx * Math.sin(curSquadYaw) + lz * Math.cos(curSquadYaw);
        dantonLimbs = [0, 0, -2.18, -2.18, Math.max(0, cheer) * 0.06];
      } else if (state === 'dp_wait') {
        cadets.forEach((m) => {
          m.position.x += (m.userData.baseX - m.position.x) * 0.12;
          m.position.z += (m.userData.baseZ - m.position.z) * 0.12;
          smoothLimbs(m, 0, 0, 0, 0, 0);
        });
        const lx = -3.35;
        const lz = 1.35;
        targetDantonX = px + lx * Math.cos(curSquadYaw) + lz * Math.sin(curSquadYaw);
        targetDantonZ = pz - lx * Math.sin(curSquadYaw) + lz * Math.cos(curSquadYaw);
      } else if (state === 'pause') {
        cadets.forEach((m) => {
          m.position.x += (m.userData.banjar2X - m.position.x) * 0.14;
          m.position.z += (m.userData.banjar2Z - m.position.z) * 0.14;
          smoothLimbs(m, 0, 0, 0, 0, 0);
        });
        const lx = -1.25;
        const lz = 3.25;
        targetDantonX = px + lx * Math.cos(curSquadYaw) + lz * Math.sin(curSquadYaw);
        targetDantonZ = pz - lx * Math.sin(curSquadYaw) + lz * Math.cos(curSquadYaw);
      } else {
        // Langkah Biasa PBB yang mantap, natural, & sinkron dengan kecepatan 2.6 m/s!
        const sw = Math.sin(time * 5.8 + actualOffset);
        const bn = Math.abs(Math.cos(time * 5.8 + actualOffset)) * 0.038;
        const lArmSw = sw > 0 ? -sw * 0.68 : -sw * 0.48;
        const rArmSw = sw > 0 ? sw * 0.48 : sw * 0.68;
        cadets.forEach((m) => {
          m.position.x += (m.userData.banjar2X - m.position.x) * 0.14;
          m.position.z += (m.userData.banjar2Z - m.position.z) * 0.14;
          smoothLimbs(m, sw * 0.54, -sw * 0.54, lArmSw, rArmSw, bn);
        });
        const lx = -1.25;
        const lz = 3.25;
        targetDantonX = px + lx * Math.cos(curSquadYaw) + lz * Math.sin(curSquadYaw);
        targetDantonZ = pz - lx * Math.sin(curSquadYaw) + lz * Math.cos(curSquadYaw);
        dantonLimbs = [sw * 0.54, -sw * 0.54, lArmSw, rArmSw, bn];
      }

      if (curDantonX === null || Math.hypot(targetDantonX - curDantonX, targetDantonZ - curDantonZ) > 12) {
        curDantonX = targetDantonX;
        curDantonZ = targetDantonZ;
        curDantonYaw = targetDantonYaw;
      } else {
        curDantonX += (targetDantonX - curDantonX) * 0.16;
        curDantonZ += (targetDantonZ - curDantonZ) * 0.16;
        curDantonYaw = lerpAngle(curDantonYaw, targetDantonYaw, 0.16);
      }
      danton.position.set(curDantonX, baseY, curDantonZ);
      danton.rotation.y = curDantonYaw;
      smoothLimbs(danton, ...dantonLimbs);
    });
  };

  // 3 Kontingen SD/MI (SD-111..131) + 3 Kontingen SMP/MTs (SMP-222..242) — Warna Seragam Asli dari Logo Sekolah Pendaftar!
  [
    { category: 'sd', topColor: 0x186a53, bottomColor: 0xf8fafc, capColor: 0xf9c804, offset: 0 / 6, chestNumber: 'SD-111' },   // SD Muhammadiyah Sapen (#186a53 + #f9c804)
    { category: 'sd', topColor: 0x1a2696, bottomColor: 0xf8fafc, capColor: 0xfdf909, offset: 2 / 6, chestNumber: 'SD-121' },   // SD Masjid Syuhada (#1a2696 + #fdf909)
    { category: 'sd', topColor: 0x0ba463, bottomColor: 0x1e293b, capColor: 0x3457a4, offset: 4 / 6, chestNumber: 'SD-131' },   // SD Muhammadiyah Jogokariyan (#0ba463 + #3457a4)
    { category: 'smp', topColor: 0xec3436, bottomColor: 0xf8fafc, capColor: 0xfdf813, offset: 1 / 6, chestNumber: 'SMP-222' }, // SMPN 4 Depok Sleman (#ec3436 + #fdf813)
    { category: 'smp', topColor: 0x173b85, bottomColor: 0xf8fafc, capColor: 0x998716, offset: 3 / 6, chestNumber: 'SMP-232' }, // SMPN 1 Yogyakarta (#173b85 + #998716)
    { category: 'smp', topColor: 0x47a36b, bottomColor: 0xf8fafc, capColor: 0xda7226, offset: 5 / 6, chestNumber: 'SMP-242' }, // SMPIT Abu Bakar Yogyakarta (#47a36b + #da7226)
  ].forEach(buildRelayPlatoon);

  // 16d. NPC AKTIVITAS KAMPUS DINAMIS & VARIATIF (Masjid Hajah Yuliana, Stand Kuliner/Bazar, Math'am, & 1918 Mart!)
  // Setiap NPC punya 6 variasi gestur acak (chat, eat, phone, wave, look, stretch) + tujuan acak agar tidak monoton berulang!
  const applyNpcIdleActivity = (npc, act, time, seed, propType, baseRot) => {
    npc.userData.leftLeg.rotation.x = 0;
    npc.userData.rightLeg.rotation.x = 0;
    npc.userData.leftArm.rotation.z = 0;
    npc.userData.rightArm.rotation.z = 0;
    if (act === 'wave') {
      // Melambai tinggi menyapa teman
      npc.rotation.y = baseRot + Math.sin(time * 2.0 + seed) * 0.25;
      npc.userData.rightArm.rotation.x = -2.45;
      npc.userData.rightArm.rotation.z = 0.25 + Math.sin(time * 9.0 + seed) * 0.35;
      npc.userData.leftArm.rotation.x = propType === 'tray' ? -0.85 : -0.15;
    } else if (act === 'phone') {
      // Melihat HP / mengambil foto suasana lomba
      npc.rotation.y = baseRot + Math.sin(time * 1.1 + seed) * 0.35;
      npc.userData.leftArm.rotation.x = -1.15;
      npc.userData.rightArm.rotation.x = -1.15 + Math.sin(time * 3.5) * 0.08;
    } else if (act === 'eat') {
      // Makan / minum santai
      npc.rotation.y = baseRot;
      npc.userData.leftArm.rotation.x = -0.85;
      npc.userData.rightArm.rotation.x = -1.35 + Math.sin(time * 3.8 + seed) * 0.45;
    } else if (act === 'look') {
      // Menoleh kiri-kanan mengamati sekitar
      npc.rotation.y = baseRot + Math.sin(time * 1.6 + seed) * 0.72;
      npc.userData.leftArm.rotation.x = propType === 'tray' ? -0.85 : -0.1;
      npc.userData.rightArm.rotation.x = propType === 'bag' ? -0.25 : -0.1;
    } else if (act === 'stretch') {
      // Peregangan ringan
      const st = Math.max(0, Math.sin(time * 2.2 + seed));
      npc.rotation.y = baseRot;
      npc.userData.leftArm.rotation.x = -st * 1.9;
      npc.userData.rightArm.rotation.x = -st * 1.9;
    } else {
      // 'chat': mengobrol aktif dengan gestur kedua tangan
      npc.rotation.y = baseRot + Math.sin(time * 2.4 + seed) * 0.18;
      npc.userData.leftArm.rotation.x = propType === 'tray' ? -0.85 : -0.55 + Math.sin(time * 5.2 + seed) * 0.32;
      npc.userData.rightArm.rotation.x = -0.65 - Math.sin(time * 4.8 + seed) * 0.36;
    }
  };

  const idleActPool = ['chat', 'phone', 'wave', 'look', 'eat', 'stretch'];

  const createCampusNpcMesh = (topColor, bottomColor, capColor, propType) => {
    const npc = createPerson(topColor, bottomColor, capColor);
    if (propType === 'bag') {
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.3, 0.16),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 })
      );
      bag.position.set(0, -0.34, 0.08);
      npc.userData.rightArm.add(bag);
    } else if (propType === 'tray') {
      const tray = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.05, 0.3),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 })
      );
      tray.position.set(0, -0.24, 0.24);
      npc.userData.leftArm.add(tray);
    }
    return npc;
  };

  // NPC dengan rute tangga/jalur terarah (Masjid) + aktivitas bervariasi di setiap berhenti
  const registerNpcRoute = ({ parent, topColor, bottomColor, capColor, propType, offset, waypoints }) => {
    const npc = createCampusNpcMesh(topColor, bottomColor, capColor, propType);
    parent.add(npc);

    const totalDur = waypoints.reduce((acc, w) => acc + w[3], 0);
    animatedPlatoonUpdaters.push((time) => {
      const cycleNum = Math.floor((time + offset) / totalDur);
      let nt = (time + offset) % totalDur;
      let idx = 0;
      while (idx < waypoints.length - 1 && nt > waypoints[idx][3]) {
        nt -= waypoints[idx][3];
        idx++;
      }
      const cur = waypoints[idx];
      const prev = waypoints[idx === 0 ? waypoints.length - 1 : idx - 1];
      const dur = cur[3];
      const isPause = cur[4];
      const fixedRot = cur[5] ?? 0;

      if (isPause) {
        npc.position.set(cur[0], cur[1], cur[2]);
        const act = idleActPool[(cycleNum * 3 + idx + Math.floor(offset)) % idleActPool.length];
        applyNpcIdleActivity(npc, act, time, offset + idx, propType, fixedRot);
      } else {
        const f = Math.min(1, nt / dur);
        const nx = prev[0] + (cur[0] - prev[0]) * f;
        const ny = prev[1] + (cur[1] - prev[1]) * f;
        const nz = prev[2] + (cur[2] - prev[2]) * f;
        npc.position.set(nx, ny, nz);
        const dx = cur[0] - prev[0];
        const dz = cur[2] - prev[2];
        if (Math.hypot(dx, dz) > 0.02) {
          npc.rotation.y = Math.atan2(dx, dz);
        }
        const sw = Math.sin(time * 6.2 + offset);
        npc.userData.leftLeg.rotation.x = sw * 0.52;
        npc.userData.rightLeg.rotation.x = -sw * 0.52;
        npc.userData.leftArm.rotation.x = propType === 'tray' ? -0.85 : -sw * 0.55;
        npc.userData.leftArm.rotation.z = 0;
        npc.userData.rightArm.rotation.x = propType === 'bag' ? -0.25 : sw * 0.55;
        npc.userData.rightArm.rotation.z = 0;
      }
    });
  };

  // NPC AI Bebas, Variatif, & ANTI-TABRAKAN (Reservasi Spot Eksklusif + Personal Space Separation!)
  // Tidak ada 2 NPC yang boleh menempati titik yang sama; saat berpapasan otomatis saling menghindar secara halus!
  const createNpcZone = ({ parent, spots, configs, perimeterOnly = false, corridorOnly = false, minDist = 1.15 }) => {
    const occupied = new Set();
    const agents = [];

    configs.forEach((cfg, idx) => {
      const npc = createCampusNpcMesh(cfg.topColor, cfg.bottomColor, cfg.capColor, cfg.propType);
      parent.add(npc);

      let rngState = Math.floor((cfg.seed || (idx + 1) * 19) * 9973) + 137;
      const nextRand = () => {
        rngState = (rngState * 1664525 + 1013904223) % 4294967296;
        return rngState / 4294967296;
      };

      // Pilih titik awal unik yang BELUM ditempati NPC lain di zona ini
      let curIdx = -1;
      const startGuess = Math.floor(nextRand() * spots.length);
      for (let k = 0; k < spots.length; k++) {
        const cand = (startGuess + k) % spots.length;
        if (!occupied.has(cand)) {
          curIdx = cand;
          break;
        }
      }
      if (curIdx === -1) curIdx = idx % spots.length;
      occupied.add(curIdx);

      const sp = spots[curIdx];
      npc.position.set(sp[0], sp[1], sp[2]);

      agents.push({
        npc,
        propType: cfg.propType,
        seed: cfg.seed || idx * 17,
        speed: cfg.speed || 1.65,
        nextRand,
        curIdx,
        nextIdx: curIdx,
        mode: 'idle',
        stateStart: 0,
        stateDur: 1.8 + nextRand() * 3.8,
        curAct: idleActPool[Math.floor(nextRand() * idleActPool.length)],
        baseX: sp[0],
        baseY: sp[1],
        baseZ: sp[2],
        sepX: 0,
        sepZ: 0,
      });
    });

    let initialized = false;
    animatedPlatoonUpdaters.push((time) => {
      if (!initialized) {
        agents.forEach((a) => { a.stateStart = time; });
        initialized = true;
      }

      // 1. Update state machine & target position setiap agen dengan reservasi eksklusif
      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];
        const elapsed = time - a.stateStart;
        if (elapsed >= a.stateDur) {
          a.stateStart = time;
          if (a.mode === 'idle') {
            // Kumpulkan kandidat titik tujuan yang sedang KOSONG (tidak direservasi agen lain!)
            let candidates = [];
            if (perimeterOnly) {
              const prevI = (a.curIdx - 1 + spots.length) % spots.length;
              const nextI = (a.curIdx + 1) % spots.length;
              if (!occupied.has(nextI)) candidates.push(nextI);
              if (!occupied.has(prevI)) candidates.push(prevI);
            } else if (corridorOnly) {
              if (a.curIdx + 1 < spots.length && !occupied.has(a.curIdx + 1)) candidates.push(a.curIdx + 1);
              if (a.curIdx - 1 >= 0 && !occupied.has(a.curIdx - 1)) candidates.push(a.curIdx - 1);
            } else {
              for (let s = 0; s < spots.length; s++) {
                if (s !== a.curIdx && !occupied.has(s)) candidates.push(s);
              }
            }

            if (candidates.length > 0) {
              const chosen = candidates[Math.floor(a.nextRand() * candidates.length)];
              occupied.add(chosen); // Reservasi tujuan terlebih dahulu sebelum berjalan
              a.nextIdx = chosen;
              const dist = Math.hypot(spots[chosen][0] - spots[a.curIdx][0], spots[chosen][2] - spots[a.curIdx][2]);
              const walkSpd = a.speed * (0.85 + a.nextRand() * 0.3);
              a.stateDur = Math.max(1.2, dist / walkSpd);
              a.mode = 'walk';
            } else {
              // Semua titik tetangga penuh sesaat: lanjut aktivitas santai lain dulu
              a.curAct = idleActPool[Math.floor(a.nextRand() * idleActPool.length)];
              a.stateDur = 1.8 + a.nextRand() * 2.5;
            }
          } else {
            // Tiba di tujuan: lepaskan titik asal agar bisa dipakai NPC lain
            occupied.delete(a.curIdx);
            a.curIdx = a.nextIdx;
            a.curAct = idleActPool[Math.floor(a.nextRand() * idleActPool.length)];
            a.stateDur = 2.6 + a.nextRand() * 4.4;
            a.mode = 'idle';
          }
        }

        if (a.mode === 'idle') {
          const sp = spots[a.curIdx];
          a.baseX = sp[0];
          a.baseY = sp[1];
          a.baseZ = sp[2];
          applyNpcIdleActivity(a.npc, a.curAct, time, a.seed, a.propType, sp[3] ?? 0);
        } else {
          const p0 = spots[a.curIdx];
          const p1 = spots[a.nextIdx];
          const f = Math.min(1, Math.max(0, (time - a.stateStart) / a.stateDur));
          a.baseX = p0[0] + (p1[0] - p0[0]) * f;
          a.baseY = p0[1] + (p1[1] - p0[1]) * f;
          a.baseZ = p0[2] + (p1[2] - p0[2]) * f;
          const dx = p1[0] - p0[0];
          const dz = p1[2] - p0[2];
          if (Math.hypot(dx, dz) > 0.02) {
            a.npc.rotation.y = Math.atan2(dx, dz);
          }
          const sw = Math.sin(time * (5.6 + (a.seed % 3) * 0.5) + a.seed);
          a.npc.userData.leftLeg.rotation.x = sw * 0.52;
          a.npc.userData.rightLeg.rotation.x = -sw * 0.52;
          a.npc.userData.leftArm.rotation.x = a.propType === 'tray' ? -0.85 : -sw * 0.55;
          a.npc.userData.leftArm.rotation.z = 0;
          a.npc.userData.rightArm.rotation.x = a.propType === 'bag' ? -0.25 : sw * 0.55;
          a.npc.userData.rightArm.rotation.z = 0;
        }
      }

      // 2. Pairwise Personal Space Separation (hanya untuk zona terbuka, mencegah NPC berpapasan saling menembus!)
      if (!corridorOnly && agents.length > 1) {
        const minDistSq = minDist * minDist;
        for (let i = 0; i < agents.length; i++) {
          let pushX = 0;
          let pushZ = 0;
          const ai = agents[i];
          const ax = ai.baseX + ai.sepX;
          const az = ai.baseZ + ai.sepZ;
          for (let j = 0; j < agents.length; j++) {
            if (i === j) continue;
            const aj = agents[j];
            const dx = ax - (aj.baseX + aj.sepX);
            const dz = az - (aj.baseZ + aj.sepZ);
            const dSq = dx * dx + dz * dz;
            if (dSq < minDistSq) {
              const d = Math.sqrt(dSq);
              const overlap = (minDist - d) * 0.55;
              if (d > 0.01) {
                pushX += (dx / d) * overlap;
                pushZ += (dz / d) * overlap;
              } else {
                const ang = (i * 2.39996) % (Math.PI * 2);
                pushX += Math.cos(ang) * 0.45;
                pushZ += Math.sin(ang) * 0.45;
              }
            }
          }
          // Smooth lerp & clamp offset agar tetap di dalam koridor aman zona
          const clampedX = Math.max(-0.85, Math.min(0.85, pushX));
          const clampedZ = Math.max(-0.85, Math.min(0.85, pushZ));
          ai.sepX += (clampedX - ai.sepX) * 0.18;
          ai.sepZ += (clampedZ - ai.sepZ) * 0.18;
          if (!corridorOnly && parent === scene) {
            const safe = resolveCampusCollision(ai.baseX + ai.sepX, ai.baseZ + ai.sepZ, 0.42);
            ai.npc.position.set(safe.x, ai.baseY, safe.z);
          } else {
            ai.npc.position.set(ai.baseX + ai.sepX, ai.baseY, ai.baseZ + ai.sepZ);
          }
        }
      } else {
        for (let i = 0; i < agents.length; i++) {
          const ai = agents[i];
          ai.npc.position.set(ai.baseX, ai.baseY, ai.baseZ);
        }
      }
    });
  };

  // A. NPC MASJID HAJAH YULIANA (Jamaah naik-turun Tangga Agung, masuk lobi wudhu, & di pelataran!)
  const masjidNpcGroup = new THREE.Group();
  masjidNpcGroup.position.set(-56, 0, 48);
  masjidNpcGroup.rotation.y = 2.66;
  scene.add(masjidNpcGroup);

  const masjidSpecs = [
    // 4 Jamaah naik-turun Tangga Agung pada 4 LAJUR BERBEDA (x=1.8, 3.6, 6.2, 8.0) agar tidak pernah berpapasan di tangga!
    {
      topColor: 0xf8fafc, bottomColor: 0x1e293b, capColor: 0x111827, offset: 0,
      waypoints: [
        [1.8, 0.25, 16.0, 2.0, false],
        [1.8, 0.25, 14.6, 1.8, false],
        [1.8, 0.72, 13.9, 1.0, false],
        [1.8, 4.68, 6.2, 7.5, false],
        [1.8, 4.68, 6.2, 3.5, true, Math.PI],
        [1.8, 0.72, 13.9, 7.5, false],
        [1.8, 0.25, 14.6, 1.0, false],
        [1.8, 0.25, 16.0, 2.0, true, 0],
      ],
    },
    {
      topColor: 0xe0f2fe, bottomColor: 0x0f172a, capColor: 0xf8fafc, offset: 7.5,
      waypoints: [
        [3.6, 0.25, 16.0, 2.0, false],
        [3.6, 0.25, 14.6, 1.8, false],
        [3.6, 0.72, 13.9, 1.0, false],
        [3.6, 4.68, 6.2, 7.5, false],
        [3.6, 4.68, 6.2, 3.0, true, Math.PI],
        [3.6, 0.72, 13.9, 7.5, false],
        [3.6, 0.25, 14.6, 1.0, false],
        [3.6, 0.25, 16.0, 2.0, true, 0],
      ],
    },
    {
      topColor: 0xfef3c7, bottomColor: 0x334155, capColor: 0x111827, offset: 15.0,
      waypoints: [
        [6.2, 0.25, 16.0, 2.0, false],
        [6.2, 0.25, 14.6, 1.8, false],
        [6.2, 0.72, 13.9, 1.0, false],
        [6.2, 4.68, 6.2, 7.5, false],
        [6.2, 4.68, 6.2, 3.0, true, Math.PI],
        [6.2, 0.72, 13.9, 7.5, false],
        [6.2, 0.25, 14.6, 1.0, false],
        [6.2, 0.25, 16.0, 2.0, true, 0],
      ],
    },
    {
      topColor: 0xdcfce7, bottomColor: 0x1e293b, capColor: 0x111827, offset: 22.5,
      waypoints: [
        [8.0, 0.25, 16.0, 2.0, false],
        [8.0, 0.25, 14.6, 1.8, false],
        [8.0, 0.72, 13.9, 1.0, false],
        [8.0, 4.68, 6.2, 7.5, false],
        [8.0, 4.68, 6.2, 3.5, true, Math.PI],
        [8.0, 0.72, 13.9, 7.5, false],
        [8.0, 0.25, 14.6, 1.0, false],
        [8.0, 0.25, 16.0, 2.0, true, 0],
      ],
    },
    // 2 Jamaah masuk-keluar lobi bawah / area wudhu Masjid pada 2 lajur terpisah (x=-4.2 dan x=-1.6)
    {
      topColor: 0xf8fafc, bottomColor: 0x14532d, capColor: 0xf8fafc, offset: 2.0,
      waypoints: [
        [-4.2, 0.25, 15.2, 2.0, false],
        [-4.2, 0.25, 10.5, 4.5, false],
        [-4.2, 0.25, 7.2, 3.0, false],
        [-4.2, 0.25, 7.2, 3.5, true, Math.PI],
        [-4.2, 0.25, 15.2, 6.5, false],
      ],
    },
    {
      topColor: 0xf1f5f9, bottomColor: 0x1e3a8a, capColor: 0x111827, offset: 11.0,
      waypoints: [
        [-1.6, 0.25, 15.2, 2.0, false],
        [-1.6, 0.25, 10.5, 4.5, false],
        [-1.6, 0.25, 7.2, 3.0, false],
        [-1.6, 0.25, 7.2, 3.5, true, Math.PI],
        [-1.6, 0.25, 15.2, 6.5, false],
      ],
    },
  ];
  masjidSpecs.forEach((ms) => registerNpcRoute({ parent: masjidNpcGroup, ...ms }));

  // A2. SPOT FOTO PENGUNJUNG & FOTOGRAFER BERLATAR MASJID HAJAH YULIANA + FOTOGRAFER FOTO PELETON (dengan kilatan flash kamera!)
  const camBodyMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.5 });
  const buildPhotoSpot = ({ parent, groupX, groupY, groupZ, groupRotY, subjectColors, camDist = 3.4, flashSeed = 0 }) => {
    const pg = new THREE.Group();
    pg.position.set(groupX, groupY, groupZ);
    pg.rotation.y = groupRotY;

    // Subjek foto berpose (latar belakang Masjid / Monumen!)
    const subjects = subjectColors.map((col, si) => {
      const m = createPerson(col, 0x1e293b, 0xf8fafc);
      const sx = (si - (subjectColors.length - 1) / 2) * 0.85;
      m.position.set(sx, 0, 0);
      pg.add(m);
      return m;
    });

    // Fotografer berdiri di depan subjek memegang kamera + kilatan flash putih!
    const photog = createPerson(0x0f172a, 0x1e293b, 0xfacc15, 'photographer');
    photog.position.set(0, 0, camDist);
    photog.rotation.y = Math.PI;
    const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.16), camBodyMat);
    camBox.position.set(0, 1.28, 0.28);
    photog.add(camBox);
    const flashMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      transparent: true,
      opacity: 0.9,
    });
    const flashBulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), flashMat);
    flashBulb.position.set(0, 1.32, 0.38);
    photog.add(flashBulb);
    pg.add(photog);
    parent.add(pg);

    animatedPlatoonUpdaters.push((time) => {
      const pt = (time + flashSeed) % 6.0;
      // Kilatan flash kamera berkedip terang saat menjepret!
      const isFlash = (pt > 2.2 && pt < 2.38) || (pt > 4.4 && pt < 4.58);
      flashMat.emissiveIntensity = isFlash ? 5.5 : 0;
      flashBulb.scale.setScalar(isFlash ? 1.55 : 0.01);

      // Fotografer menggeser sudut sedikit kiri-kanan & mengangkat kamera
      photog.position.x = Math.sin(time * 0.9 + flashSeed) * 0.65;
      photog.userData.leftArm.rotation.x = -1.35;
      photog.userData.rightArm.rotation.x = -1.35;

      // Subjek berganti pose foto (melambai, angkat kedua tangan, hormat, pose santai)
      const poseIdx = Math.floor((time + flashSeed) / 4.5) % 3;
      subjects.forEach((s, si) => {
        const w = Math.sin(time * 6.0 + si + flashSeed);
        if (poseIdx === 0) {
          s.userData.rightArm.rotation.x = -2.35;
          s.userData.rightArm.rotation.z = 0.25 + w * 0.22;
          s.userData.leftArm.rotation.x = -0.3;
        } else if (poseIdx === 1) {
          s.userData.leftArm.rotation.x = -2.2;
          s.userData.rightArm.rotation.x = -2.2;
          s.position.y = Math.max(0, w) * 0.09;
        } else {
          s.userData.rightArm.rotation.x = -2.3;
          s.userData.rightArm.rotation.z = 0;
          s.userData.leftArm.rotation.x = -0.5;
          s.position.y = 0;
        }
      });
    });
  };

  // Spot Foto 1: 3 Pengunjung berpose tepat di depan Monumen "MASJID HAJAH YULIANA" (latar plang & menara!)
  buildPhotoSpot({
    parent: masjidNpcGroup,
    groupX: -14.2,
    groupY: 0.25,
    groupZ: 20.8,
    groupRotY: 0,
    subjectColors: [0xec4899, 0x3b82f6, 0xf59e0b],
    camDist: 3.3,
    flashSeed: 0.5,
  });
  // Spot Foto 2: 2 Pengunjung berfoto di depan Tangga Agung Masjid Hajah Yuliana!
  buildPhotoSpot({
    parent: masjidNpcGroup,
    groupX: 5.2,
    groupY: 0.25,
    groupZ: 18.2,
    groupRotY: 0,
    subjectColors: [0x10b981, 0x8b5cf6],
    camDist: 3.1,
    flashSeed: 3.1,
  });
  // Spot Foto 3: Fotografer Resmi LBB di Pelataran DEPAN Masjid Hajah Yuliana (-44.1, 21.0) memotret bergantian Peleton SD & SMP!
  buildPhotoSpot({
    parent: scene,
    groupX: -44.1,
    groupY: 0.14,
    groupZ: 21.0,
    groupRotY: 2.66,
    subjectColors: [],
    camDist: 0,
    flashSeed: 1.4,
  });

  // A3. 10 NPC Dinamis di Pelataran Luas Masjid Hajah Yuliana (16 titik eksklusif, bebas Spot Foto 1 & 2 dan tangga!)
  const masjidPelataranSpots = [
    [-10.8, 0.25, 16.8, 0], [-8.0, 0.25, 16.8, Math.PI], [-5.2, 0.25, 17.2, 0], [-2.2, 0.25, 17.2, Math.PI],
    [0.6, 0.25, 17.2, 0], [9.6, 0.25, 16.8, -Math.PI / 2], [11.6, 0.25, 17.4, -Math.PI / 2],
    [-10.2, 0.25, 19.6, Math.PI / 2], [-7.2, 0.25, 19.8, 0], [-4.2, 0.25, 19.8, Math.PI],
    [-1.2, 0.25, 19.8, 0], [1.4, 0.25, 19.8, -Math.PI / 2], [9.4, 0.25, 19.6, -Math.PI / 2],
    [-9.0, 0.25, 22.0, 0], [-4.5, 0.25, 22.0, Math.PI / 2], [0.5, 0.25, 22.0, -Math.PI / 2],
  ];
  const npcPalette = [
    [0xf8fafc, 0x1e3a8a, 0x111827], [0x0ea5e9, 0x78716c, 0x0369a1], [0xef4444, 0x1e293b, 0xb91c1c],
    [0x10b981, 0xd6d3d1, 0x065f46], [0xf59e0b, 0x334155, 0x92400e], [0x8b5cf6, 0xf8fafc, 0x5b21b6],
    [0xec4899, 0x475569, 0x831843], [0x0d9488, 0xa8a29e, 0x115e59], [0x3b82f6, 0x1f2937, 0x1e3a8a],
    [0xf97316, 0x1e3a5f, 0x9a3412], [0xeab308, 0x3f3f46, 0x854d0e], [0x86efac, 0x14532d, 0x166534],
    [0x9f1239, 0xd6c7b2, 0x881337], [0x0284c7, 0x1e293b, 0x075985], [0xd97706, 0x292524, 0x78350f],
    [0xc084fc, 0x334155, 0x6b21a8], [0xfda4af, 0x4b5563, 0xbe123c], [0x4d7c0f, 0xcbd5e1, 0x365314],
  ];
  createNpcZone({
    parent: masjidNpcGroup,
    spots: masjidPelataranSpots,
    configs: Array.from({ length: 10 }, (_, i) => {
      const [tc, bc, cc] = npcPalette[i % npcPalette.length];
      return { topColor: tc, bottomColor: bc, capColor: cc, propType: i % 4 === 0 ? 'bag' : null, seed: 300 + i * 17, speed: 1.55 + (i % 4) * 0.16 };
    }),
  });

  // B. NPC STAND KULINER / BAZAR UMKM (12 Pengunjung Dinamis pada 20 titik eksklusif — 2 lajur lega, anti tumpuk!)
  const bazarSpots = [
    [-25.5, 0.52, -8.45, Math.PI], [-22.4, 0.52, -8.45, Math.PI], [-19.3, 0.52, -8.45, Math.PI],
    [-16.2, 0.52, -8.45, Math.PI], [-13.1, 0.52, -8.45, Math.PI], [-10.0, 0.52, -8.45, Math.PI],
    [-6.9, 0.52, -8.45, Math.PI], [-3.8, 0.52, -8.45, Math.PI], [-0.7, 0.52, -8.45, Math.PI],
    [2.4, 0.52, -8.45, Math.PI],
    [-24.2, 0.52, -7.2, 0], [-21.0, 0.52, -7.2, 0], [-17.8, 0.52, -7.2, 0],
    [-14.6, 0.52, -7.2, 0], [-11.4, 0.52, -7.2, 0], [-8.2, 0.52, -7.2, 0],
    [-5.0, 0.52, -7.2, 0], [-1.8, 0.52, -7.2, 0], [1.2, 0.52, -7.2, 0], [3.6, 0.52, -7.2, -Math.PI / 2],
  ];
  createNpcZone({
    parent: scene,
    spots: bazarSpots,
    configs: Array.from({ length: 12 }, (_, i) => {
      const [tc, bc, cc] = npcPalette[(i + 2) % npcPalette.length];
      return { topColor: tc, bottomColor: bc, capColor: cc, propType: i % 2 === 0 ? 'bag' : null, seed: 11 + i * 19, speed: 1.55 + (i % 5) * 0.14 };
    }),
  });

  // C. NPC TERAS MATH'AM (5 Pengunjung pada 9 titik eksklusif di atas teras y=0.42 — tidak tembus undakan/meja!)
  const mathamTerraceSpots = [
    [-38.4, 0.42, -27.4, Math.PI], [-36.4, 0.42, -27.4, Math.PI], [-34.6, 0.42, -27.4, Math.PI],
    [-38.4, 0.42, -24.6, 0], [-36.0, 0.42, -24.6, Math.PI / 2], [-38.4, 0.42, -21.8, 0],
    [-36.0, 0.42, -21.8, -Math.PI / 2], [-38.4, 0.42, -19.2, Math.PI], [-36.2, 0.42, -19.2, 0],
  ];
  createNpcZone({
    parent: scene,
    spots: mathamTerraceSpots,
    configs: Array.from({ length: 5 }, (_, i) => {
      const [tc, bc, cc] = npcPalette[(i + 3) % npcPalette.length];
      return { topColor: tc, bottomColor: bc, capColor: cc, propType: 'tray', seed: 101 + i * 23, speed: 1.45 + (i % 3) * 0.14 };
    }),
  });

  // D. NPC PLAZA 1918 MART (12 Pengunjung pada 18 titik eksklusif di pelataran rata y=0.14 — anti tumpuk!)
  const martPlazaSpots = [
    [-49.2, 0.14, -25.2, -Math.PI / 2], [-49.2, 0.14, -22.2, -Math.PI / 2], [-49.2, 0.14, -19.2, -Math.PI / 2],
    [-49.2, 0.14, -16.2, -Math.PI / 2], [-49.2, 0.14, -13.2, -Math.PI / 2],
    [-46.4, 0.14, -25.2, 0], [-46.4, 0.14, -22.2, Math.PI], [-46.4, 0.14, -19.2, 0],
    [-46.4, 0.14, -16.2, Math.PI], [-46.4, 0.14, -13.2, 0],
    [-43.6, 0.14, -25.2, Math.PI], [-43.6, 0.14, -22.2, 0], [-43.6, 0.14, -19.2, Math.PI / 2],
    [-43.6, 0.14, -16.2, -Math.PI / 2], [-43.6, 0.14, -13.2, Math.PI],
    [-41.0, 0.14, -23.5, -Math.PI / 2], [-41.0, 0.14, -18.5, -Math.PI / 2], [-41.0, 0.14, -14.0, -Math.PI / 2],
  ];
  createNpcZone({
    parent: scene,
    spots: martPlazaSpots,
    configs: Array.from({ length: 12 }, (_, i) => {
      const [tc, bc, cc] = npcPalette[(i + 5) % npcPalette.length];
      return { topColor: tc, bottomColor: bc, capColor: cc, propType: i % 2 === 0 ? 'bag' : null, seed: 160 + i * 23, speed: 1.6 + (i % 4) * 0.14 };
    }),
  });

  // E2. NPC TAMAN BARAT & TAMAN TIMUR BASECAMP GEDUNG M (dipisah 2 zona agar TIDAK PERNAH menembus Sayap Tengah Gedung M!)
  const basecampWestSpots = [
    [-13.8, 0.65, -18.5, 0], [-10.8, 0.65, -18.5, Math.PI], [-8.0, 0.65, -18.5, 0],
    [-13.8, 0.65, -24.5, Math.PI / 2], [-10.8, 0.65, -25.5, 0], [-8.0, 0.65, -25.5, -Math.PI / 2],
    [-13.8, 0.65, -33.5, Math.PI / 2], [-10.8, 0.65, -33.5, Math.PI], [-8.0, 0.65, -33.5, -Math.PI / 2],
  ];
  createNpcZone({
    parent: scene,
    spots: basecampWestSpots,
    configs: Array.from({ length: 5 }, (_, i) => {
      const [tc, bc, cc] = npcPalette[(i + 1) % npcPalette.length];
      return { topColor: tc, bottomColor: bc, capColor: cc, propType: i % 3 === 0 ? 'bag' : null, seed: 500 + i * 29, speed: 1.6 + (i % 3) * 0.14 };
    }),
  });
  const basecampEastSpots = [
    [8.0, 0.65, -22.5, 0], [11.2, 0.65, -22.5, Math.PI], [14.0, 0.65, -22.5, -Math.PI / 2],
    [8.0, 0.65, -29.0, Math.PI / 2], [11.2, 0.65, -29.0, 0], [14.0, 0.65, -29.0, -Math.PI / 2],
    [8.0, 0.65, -36.0, Math.PI / 2], [11.2, 0.65, -36.0, Math.PI], [14.0, 0.65, -36.0, -Math.PI / 2],
  ];
  createNpcZone({
    parent: scene,
    spots: basecampEastSpots,
    configs: Array.from({ length: 5 }, (_, i) => {
      const [tc, bc, cc] = npcPalette[(i + 6) % npcPalette.length];
      return { topColor: tc, bottomColor: bc, capColor: cc, propType: i % 3 === 0 ? 'bag' : null, seed: 560 + i * 29, speed: 1.6 + (i % 3) * 0.14 };
    }),
  });

  // Embung jogging track & viewing deck visitors (6 NPC pada 12 titik keliling — perimeterOnly agar TIDAK PERNAH melintas di atas air!)
  const embungSpots = [
    [-14.5, 0.25, 51.0, Math.PI / 2], [-6.5, 0.25, 51.0, 0], [2.5, 0.25, 51.0, 0], [11.5, 0.25, 51.0, 0],
    [20.5, 0.25, 51.0, -Math.PI / 2], [24.0, 0.25, 57.5, -Math.PI / 2], [24.0, 0.25, 65.5, -Math.PI / 2],
    [18.5, 0.25, 72.5, Math.PI], [8.5, 0.25, 72.5, Math.PI], [-2.5, 0.25, 72.5, Math.PI],
    [-13.5, 0.25, 71.0, Math.PI / 2], [-14.5, 0.25, 61.0, Math.PI / 2],
  ];
  createNpcZone({
    parent: scene,
    spots: embungSpots,
    perimeterOnly: true,
    configs: Array.from({ length: 6 }, (_, i) => {
      const [tc, bc, cc] = npcPalette[(i + 4) % npcPalette.length];
      return { topColor: tc, bottomColor: bc, capColor: cc, propType: null, seed: 650 + i * 31, speed: 1.55 + (i % 3) * 0.18 };
    }),
  });

  // G. NPC DI BALKON LANTAI 2, LANTAI 3, & LANTAI 4 GEDUNG MADRASAH / BASECAMP (corridorOnly + reservasi eksklusif -> anti tabrakan!)
  [2, 3, 4].forEach((floorNum) => {
    const fy = 0.52 + (floorNum - 1) * 3.4 + 0.36;
    const balconyTracks = [
      // Balkon Selatan Sayap Utara (7 titik untuk 3 NPC)
      {
        spots: [
          [-14.5, fy, -47.4, 0], [-9.6, fy, -47.4, 0], [-4.8, fy, -47.4, 0], [0.0, fy, -47.4, 0],
          [4.8, fy, -47.4, 0], [9.6, fy, -47.4, 0], [14.5, fy, -47.4, 0],
        ],
        count: 3,
      },
      // Balkon Timur Sayap Barat (5 titik untuk 2 NPC)
      {
        spots: [
          [-16.95, fy, -42.5, Math.PI / 2], [-16.95, fy, -36.0, Math.PI / 2], [-16.95, fy, -29.5, Math.PI / 2],
          [-16.95, fy, -23.0, Math.PI / 2], [-16.95, fy, -16.8, Math.PI / 2],
        ],
        count: 2,
      },
      // Balkon Barat & Timur Sayap Tengah (5 titik untuk 2 NPC masing-masing)
      {
        spots: [
          [-4.45, fy, -42.0, -Math.PI / 2], [-4.45, fy, -35.5, -Math.PI / 2], [-4.45, fy, -29.0, -Math.PI / 2],
          [-4.45, fy, -22.5, -Math.PI / 2], [-4.45, fy, -16.5, -Math.PI / 2],
        ],
        count: 2,
      },
      {
        spots: [
          [4.45, fy, -42.0, Math.PI / 2], [4.45, fy, -35.5, Math.PI / 2], [4.45, fy, -29.0, Math.PI / 2],
          [4.45, fy, -22.5, Math.PI / 2], [4.45, fy, -16.5, Math.PI / 2],
        ],
        count: 2,
      },
      // Balkon Barat Sayap Timur (5 titik untuk 2 NPC)
      {
        spots: [
          [16.95, fy, -42.5, -Math.PI / 2], [16.95, fy, -36.0, -Math.PI / 2], [16.95, fy, -29.5, -Math.PI / 2],
          [16.95, fy, -23.0, -Math.PI / 2], [16.95, fy, -16.8, -Math.PI / 2],
        ],
        count: 2,
      },
    ];

    balconyTracks.forEach((tr, ti) => {
      createNpcZone({
        parent: scene,
        spots: tr.spots,
        corridorOnly: true,
        configs: Array.from({ length: tr.count }, (_, k) => {
          const [tc, bc, cc] = npcPalette[(floorNum * 5 + ti * 3 + k) % npcPalette.length];
          return { topColor: tc, bottomColor: bc, capColor: cc, propType: null, seed: 800 + floorNum * 100 + ti * 17 + k * 7, speed: 1.45 + ((floorNum + k) % 3) * 0.18 };
        }),
      });
    });
  });

  // F. PENJAGAAN AREA STERIL ASRAMA (Ada pengunjung/peserta mencoba masuk Asrama B/C/D tapi dihentikan & dilarang Panitia Keamanan!)
  const asramaGuardGroup = new THREE.Group();
  asramaGuardGroup.position.set(-66.5, 0, -9.5);
  asramaGuardGroup.rotation.y = Math.PI * 0.28;

  // Papan larangan "AREA STERIL ASRAMA • DILARANG MASUK" + 2 cone oranye
  const stopSignTex = createBannerTexture('AREA STERIL ASRAMA', 'PESERTA & TAMU DILARANG MASUK', '#b91c1c', '#ffffff', '#facc15');
  const stopSignBoard = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.95, 0.14),
    new THREE.MeshStandardMaterial({ map: stopSignTex, roughness: 0.55 })
  );
  stopSignBoard.position.set(0, 1.55, 0);
  stopSignBoard.castShadow = true;
  asramaGuardGroup.add(stopSignBoard);
  [-1.3, 1.3].forEach((lx) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 })
    );
    leg.position.set(lx, 0.75, 0);
    asramaGuardGroup.add(leg);
  });

  // 2 Panitia Keamanan / Satpam Asrama bersiaga menghalau pengunjung
  const asramaGuard1 = createPerson(0x0f172a, 0x1e293b, 0xfacc15, 'security');
  asramaGuard1.position.set(-1.1, 0, 1.1);
  const asramaGuard2 = createPerson(0x0f172a, 0x1e293b, 0xfacc15, 'security');
  asramaGuard2.position.set(1.1, 0, 1.1);
  asramaGuardGroup.add(asramaGuard1, asramaGuard2);

  // 5 Pengunjung/peserta BERBEDA (warna baju & pendekatan kiri/tengah/kanan berbeda-beda) yang bergantian mencoba masuk Asrama lalu ditolak!
  const curiousVisitors = [
    { mesh: createPerson(0xec4899, 0x1e293b, 0xf8fafc), startX: 2.2, stopX: 0.4, offset: 0 },
    { mesh: createPerson(0x0ea5e9, 0x0f172a, 0x1e3a8a), startX: -2.4, stopX: -0.7, offset: 9.0 },
    { mesh: createPerson(0x10b981, 0x1e293b, 0x065f46), startX: 0.2, stopX: 0.9, offset: 18.0 },
    { mesh: createPerson(0xf97316, 0x0f172a, 0x9a3412), startX: 3.1, stopX: -0.2, offset: 27.0 },
    { mesh: createPerson(0x8b5cf6, 0xf8fafc, 0x4c1d95), startX: -1.8, stopX: 0.6, offset: 36.0 },
  ];
  curiousVisitors.forEach((cv) => {
    cv.mesh.visible = false;
    asramaGuardGroup.add(cv.mesh);
  });
  scene.add(asramaGuardGroup);

  animatedPlatoonUpdaters.push((time) => {
    let someoneBlocked = false;
    let blockTargetX = 0;

    curiousVisitors.forEach((cv, ci) => {
      const vt = (time + cv.offset) % 45.0; // siklus 45 detik, bergantian tiap 9 detik orang berbeda!
      if (vt < 5.0) {
        // Berjalan mendekati gerbang asrama dari sudut berbeda
        cv.mesh.visible = true;
        const f = vt / 5.0;
        const vx = cv.startX + (cv.stopX - cv.startX) * f;
        const vz = 11.5 + (2.7 - 11.5) * f;
        cv.mesh.position.set(vx, 0, vz);
        cv.mesh.rotation.y = Math.atan2(cv.stopX - cv.startX, 2.7 - 11.5);
        const sw = Math.sin(time * 6.5 + ci);
        cv.mesh.userData.leftLeg.rotation.x = sw * 0.5;
        cv.mesh.userData.rightLeg.rotation.x = -sw * 0.5;
        cv.mesh.userData.leftArm.rotation.x = -sw * 0.55;
        cv.mesh.userData.rightArm.rotation.x = sw * 0.55;
      } else if (vt < 9.2) {
        // Dicegat penjaga! Berhenti, menoleh/mengangkat tangan minta maaf
        cv.mesh.visible = true;
        someoneBlocked = true;
        blockTargetX = cv.stopX;
        cv.mesh.position.set(cv.stopX, 0, 2.7);
        cv.mesh.rotation.y = Math.PI + Math.sin(time * 2.5 + ci) * 0.25;
        cv.mesh.userData.leftLeg.rotation.x = 0;
        cv.mesh.userData.rightLeg.rotation.x = 0;
        cv.mesh.userData.leftArm.rotation.x = -0.65;
        cv.mesh.userData.rightArm.rotation.x = -0.65;
      } else if (vt < 14.5) {
        // Balik badan & pergi ke arah yang berbeda menjauhi asrama
        cv.mesh.visible = true;
        const f = (vt - 9.2) / 5.3;
        const exitX = ci % 2 === 0 ? 4.2 : -3.5;
        const vx = cv.stopX + (exitX - cv.stopX) * f;
        const vz = 2.7 + (12.0 - 2.7) * f;
        cv.mesh.position.set(vx, 0, vz);
        cv.mesh.rotation.y = Math.atan2(exitX - cv.stopX, 12.0 - 2.7);
        const sw = Math.sin(time * 6.5 + ci);
        cv.mesh.userData.leftLeg.rotation.x = sw * 0.5;
        cv.mesh.userData.rightLeg.rotation.x = -sw * 0.5;
        cv.mesh.userData.leftArm.rotation.x = -sw * 0.55;
        cv.mesh.userData.rightArm.rotation.x = sw * 0.55;
      } else {
        cv.mesh.visible = false;
      }
    });

    if (someoneBlocked) {
      const waveNo = Math.sin(time * 10.0) * 0.35;
      asramaGuard1.position.z = 1.65;
      asramaGuard2.position.z = 1.65;
      asramaGuard1.rotation.y = blockTargetX * 0.15;
      asramaGuard2.rotation.y = blockTargetX * 0.15;
      asramaGuard1.userData.rightArm.rotation.x = -1.65;
      asramaGuard1.userData.rightArm.rotation.z = -0.25 + waveNo;
      asramaGuard1.userData.leftArm.rotation.x = -1.45;
      asramaGuard2.userData.leftArm.rotation.x = -1.65;
      asramaGuard2.userData.leftArm.rotation.z = 0.25 - waveNo;
      asramaGuard2.userData.rightArm.rotation.x = -1.1;
    } else {
      [asramaGuard1, asramaGuard2].forEach((g) => {
        g.position.z = 1.1;
        g.rotation.y = 0;
        g.userData.leftArm.rotation.x = 0;
        g.userData.leftArm.rotation.z = 0;
        g.userData.rightArm.rotation.x = 0;
        g.userData.rightArm.rotation.z = 0;
      });
    }
  });

  // H. SIMULASI PERISTIWA KHUSUS JUKNIS LBB MU'ALLIMIN 2027!
  // 1. PASAL 14 Ayat 3b: Perwakilan peleton membawa 2 Trash Bag Terpilah (Hijau Organik & Kuning Anorganik) dari Basecamp ke Pos Checkout -> lalu ke Registrasi ambil KTP!
  const trashCarrier = createPerson(0x2563eb, 0x0f172a, 0x1e3a8a);
  const greenBag = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 }));
  greenBag.scale.set(0.9, 1.25, 0.9);
  greenBag.position.set(0, -0.36, 0.08);
  trashCarrier.userData.leftArm.add(greenBag);
  const yellowBag = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 }));
  yellowBag.scale.set(0.9, 1.25, 0.9);
  yellowBag.position.set(0, -0.36, 0.08);
  trashCarrier.userData.rightArm.add(yellowBag);
  scene.add(trashCarrier);

  // 2. PASAL 8 Ayat 9 & PASAL 9 Ayat 6d: Razia / Teguran Kawasan Bebas Rokok & Vape di tepi Parkir R4 (46, 6.2)!
  const noSmokeGroup = new THREE.Group();
  noSmokeGroup.position.set(46.0, 0, 6.2);
  const noSmokeTex = createBannerTexture('KAWASAN BEBAS ROKOK', 'ROKOK & VAPE DILARANG (-75 POIN)', '#b91c1c', '#ffffff', '#facc15');
  const noSmokeBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.85, 0.12),
    new THREE.MeshStandardMaterial({ map: noSmokeTex, roughness: 0.55 })
  );
  noSmokeBoard.position.set(0, 1.55, 0);
  const noSmokeLeg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
  );
  noSmokeLeg.position.set(0, 0.75, 0);
  noSmokeGroup.add(noSmokeBoard, noSmokeLeg);

  const smokerNpc = createPerson(0x475569, 0x1e293b, 0x0f172a);
  const smokePuffs = [0, 1, 2].map((i) => {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.11 + i * 0.04, 7, 7),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55 })
    );
    smokerNpc.add(puff);
    return puff;
  });
  const secOfficer = createPerson(0x0f172a, 0x1e293b, 0xfacc15, 'security');
  const secVest = new THREE.Mesh(
    new THREE.BoxGeometry(0.59, 0.45, 0.35),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
  );
  secVest.position.set(0, 1.08, 0);
  secOfficer.add(secVest);
  noSmokeGroup.add(smokerNpc, secOfficer);
  scene.add(noSmokeGroup);

  // 3. PASAL 8 Ayat 4: Cek ID Card Steril Basecamp di pintu Taman Barat Gedung M (-11.0, -12.6)
  const basecampCheckGroup = new THREE.Group();
  basecampCheckGroup.position.set(-11.0, 0.52, -13.0);
  const bcSignTex = createBannerTexture('KHUSUS ID CARD RESMI', 'WALI MURID DILARANG KE BASECAMP', '#1e3a8a', '#ffffff', '#facc15');
  const bcSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.8, 0.12),
    new THREE.MeshStandardMaterial({ map: bcSignTex, roughness: 0.55 })
  );
  bcSign.position.set(1.9, 1.45, 0);
  const bcLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  bcLeg.position.set(1.9, 0.7, 0);
  const bcLo = createPerson(0x0f172a, 0x1e293b, 0xf59e0b, 'staff');
  bcLo.position.set(0.6, 0, 0);
  const bcGuest = createPerson(0x9333ea, 0x1e293b, 0xf8fafc);
  basecampCheckGroup.add(bcSign, bcLeg, bcLo, bcGuest);
  scene.add(basecampCheckGroup);

  // 4. PASAL 7 & RULES: 4 Hakim Garis (Bendera Merah/Kuning) tepat di pojok diagonal berlawanan (pojok kiri bawah & kanan atas) Pos SD & Pos SMP!
  const flagStaffMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 });
  const lineJudges = [
    { x: -5.2, z: 31.6, rotY: -Math.PI * 0.75, flagCol: 0xef4444, phase: 0 },   // Pojok Kiri Bawah (Tenggara) Pos SD
    { x: -20.8, z: 6.4, rotY: Math.PI * 0.25, flagCol: 0xfacc15, phase: 1.8 },  // Pojok Kanan Atas (Barat Laut) Pos SD
    { x: -19.2, z: 69.2, rotY: -Math.PI * 0.75, flagCol: 0xef4444, phase: 0.9 },// Pojok Diagonal Tenggara Pos SMP
    { x: -34.8, z: 43.8, rotY: Math.PI * 0.25, flagCol: 0xfacc15, phase: 2.6 }, // Pojok Diagonal Barat Laut Pos SMP
  ].map((lj) => {
    const m = createPerson(0x0f172a, 0x1e293b, 0xfacc15, 'lineJudge');
    m.position.set(lj.x, 0.14, lj.z);
    m.rotation.y = lj.rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.75, 6), flagStaffMat);
    pole.position.set(0, -0.35, 0.32);
    pole.rotation.x = Math.PI / 3;
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.32, 0.42),
      new THREE.MeshStandardMaterial({ color: lj.flagCol, roughness: 0.6 })
    );
    cloth.position.set(0, -0.13, 0.58);
    m.userData.rightArm.add(pole, cloth);
    scene.add(m);
    return { mesh: m, phase: lj.phase };
  });

  animatedPlatoonUpdaters.push((time) => {
    // Update 1: Alur Checkout 2 Trash Bag (Basecamp -> Pos Checkout -> Registrasi KTP -> kembali Basecamp)
    const ct = time % 26.0;
    const walkC = (x0, z0, x1, z1, f) => {
      trashCarrier.position.set(x0 + (x1 - x0) * f, 0.52, z0 + (z1 - z0) * f);
      trashCarrier.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      const sw = Math.sin(time * 6.5);
      trashCarrier.userData.leftLeg.rotation.x = sw * 0.5;
      trashCarrier.userData.rightLeg.rotation.x = -sw * 0.5;
      trashCarrier.userData.leftArm.rotation.x = -0.25;
      trashCarrier.userData.rightArm.rotation.x = -0.25;
    };
    if (ct < 3.2) {
      greenBag.visible = true;
      yellowBag.visible = true;
      walkC(10.5, -18.0, 10.5, -9.4, ct / 3.2);
    } else if (ct < 6.4) {
      greenBag.visible = true;
      yellowBag.visible = true;
      walkC(10.5, -9.4, 21.2, -9.4, (ct - 3.2) / 3.2);
    } else if (ct < 9.5) {
      greenBag.visible = true;
      yellowBag.visible = true;
      trashCarrier.position.set(21.2, 0.52, -9.4);
      trashCarrier.rotation.y = Math.PI;
      trashCarrier.userData.leftLeg.rotation.x = 0;
      trashCarrier.userData.rightLeg.rotation.x = 0;
      trashCarrier.userData.leftArm.rotation.x = -0.85;
      trashCarrier.userData.rightArm.rotation.x = -0.85;
    } else if (ct < 14.5) {
      greenBag.visible = false;
      yellowBag.visible = false;
      walkC(21.2, -9.4, 14.5, -8.8, (ct - 9.5) / 5.0);
    } else if (ct < 18.0) {
      greenBag.visible = false;
      yellowBag.visible = false;
      trashCarrier.position.set(14.5, 0.52, -8.8);
      trashCarrier.rotation.y = Math.PI;
      trashCarrier.userData.leftLeg.rotation.x = 0;
      trashCarrier.userData.rightLeg.rotation.x = 0;
      trashCarrier.userData.rightArm.rotation.x = -0.9;
    } else if (ct < 21.0) {
      greenBag.visible = false;
      yellowBag.visible = false;
      walkC(14.5, -8.8, 10.5, -9.4, (ct - 18.0) / 3.0);
    } else {
      greenBag.visible = false;
      yellowBag.visible = false;
      walkC(10.5, -9.4, 10.5, -18.0, (ct - 21.0) / 5.0);
    }

    // Update 2: Razia Bebas Rokok & Vape (0..8s merokok -> 8..13s petugas datang menegur -> 13..20s asap padam & pergi)
    const st = time % 22.0;
    if (st < 8.0) {
      smokerNpc.visible = true;
      smokerNpc.position.set(-1.6, 0, 1.4);
      smokerNpc.rotation.y = Math.PI / 2;
      smokerNpc.userData.rightArm.rotation.x = -1.45 + Math.sin(time * 2.5) * 0.25;
      smokerNpc.userData.leftLeg.rotation.x = 0;
      smokerNpc.userData.rightLeg.rotation.x = 0;
      smokePuffs.forEach((p, pi) => {
        p.visible = true;
        const pf = (time * 0.9 + pi * 0.33) % 1;
        p.position.set(0.25, 1.55 + pf * 1.15, 0.28 + Math.sin(time * 3 + pi) * 0.12);
        p.scale.setScalar(0.6 + pf * 1.3);
      });
      // Petugas keamanan mulai berjalan menghampiri pada t=5..8s
      const af = st > 5.0 ? (st - 5.0) / 3.0 : 0;
      secOfficer.position.set(3.2 + (-0.2 - 3.2) * af, 0, 1.4);
      secOfficer.rotation.y = -Math.PI / 2;
      const sw = af > 0 ? Math.sin(time * 7.0) : 0;
      secOfficer.userData.leftLeg.rotation.x = sw * 0.48;
      secOfficer.userData.rightLeg.rotation.x = -sw * 0.48;
      secOfficer.userData.rightArm.rotation.x = -sw * 0.5;
    } else if (st < 13.0) {
      smokerNpc.visible = true;
      smokerNpc.position.set(-1.6, 0, 1.4);
      smokerNpc.rotation.y = Math.PI / 2;
      smokerNpc.userData.rightArm.rotation.x = -0.6;
      smokerNpc.userData.leftArm.rotation.x = -0.6;
      smokePuffs.forEach((p) => { p.visible = false; });
      secOfficer.position.set(-0.2, 0, 1.4);
      secOfficer.rotation.y = -Math.PI / 2;
      secOfficer.userData.leftLeg.rotation.x = 0;
      secOfficer.userData.rightLeg.rotation.x = 0;
      secOfficer.userData.rightArm.rotation.x = -1.7;
      secOfficer.userData.rightArm.rotation.z = Math.sin(time * 10) * 0.3;
    } else if (st < 18.5) {
      smokePuffs.forEach((p) => { p.visible = false; });
      const ef = (st - 13.0) / 5.5;
      smokerNpc.position.set(-1.6 - ef * 6.5, 0, 1.4);
      smokerNpc.rotation.y = -Math.PI / 2;
      const sw = Math.sin(time * 6.5);
      smokerNpc.userData.leftLeg.rotation.x = sw * 0.48;
      smokerNpc.userData.rightLeg.rotation.x = -sw * 0.48;
      secOfficer.position.set(-0.2 + ef * 3.4, 0, 1.4);
      secOfficer.rotation.y = Math.PI / 2;
      secOfficer.userData.leftLeg.rotation.x = sw * 0.45;
      secOfficer.userData.rightLeg.rotation.x = -sw * 0.45;
      secOfficer.userData.rightArm.rotation.x = 0;
      secOfficer.userData.rightArm.rotation.z = 0;
    } else {
      smokerNpc.visible = false;
      smokePuffs.forEach((p) => { p.visible = false; });
      secOfficer.position.set(3.2, 0, 1.4);
      secOfficer.rotation.y = -Math.PI / 2;
      secOfficer.userData.leftLeg.rotation.x = 0;
      secOfficer.userData.rightLeg.rotation.x = 0;
    }

    // Update 3: Cek ID Card Basecamp (wali murid tanpa ID card diarahkan balik oleh Panitia LO — tidak menyentuh jalur Bazar!)
    const bt = time % 18.0;
    if (bt < 5.0) {
      const f = bt / 5.0;
      bcGuest.position.set(-0.2, 0, 3.1 + (1.1 - 3.1) * f);
      bcGuest.rotation.y = Math.PI;
      const sw = Math.sin(time * 6.2);
      bcGuest.userData.leftLeg.rotation.x = sw * 0.45;
      bcGuest.userData.rightLeg.rotation.x = -sw * 0.45;
      bcLo.userData.rightArm.rotation.x = 0;
    } else if (bt < 10.0) {
      bcGuest.position.set(-0.2, 0, 1.1);
      bcGuest.rotation.y = Math.PI;
      bcGuest.userData.leftLeg.rotation.x = 0;
      bcGuest.userData.rightLeg.rotation.x = 0;
      bcLo.userData.rightArm.rotation.x = -1.6;
      bcLo.userData.rightArm.rotation.z = Math.sin(time * 9) * 0.28;
    } else {
      const f = Math.min(1, (bt - 10.0) / 5.5);
      bcGuest.position.set(-0.2, 0, 1.1 + (3.1 - 1.1) * f);
      bcGuest.rotation.y = 0;
      const sw = f < 1 ? Math.sin(time * 6.2) : 0;
      bcGuest.userData.leftLeg.rotation.x = sw * 0.45;
      bcGuest.userData.rightLeg.rotation.x = -sw * 0.45;
      bcLo.userData.rightArm.rotation.x = 0;
      bcLo.userData.rightArm.rotation.z = 0;
    }

    // Update 4: 4 Hakim Garis & Timekeeper mengawasi garis tepi Pos & mengangkat bendera secara berkala!
    lineJudges.forEach(({ mesh, phase }) => {
      const lt = (time + phase * 3.0) % 14.0;
      if (lt > 9.0 && lt < 11.5) {
        mesh.userData.rightArm.rotation.x = -2.35;
      } else {
        mesh.userData.rightArm.rotation.x = -0.35 + Math.sin(time * 2.2 + phase) * 0.15;
      }
    });
  });

  // E. SIMULASI EVAKUASI MEDIS: AMBULANS HIACE DARURAT ULTRA-DETAIL + TIM PMR MENGANGKAT PESERTA PINGSAN!
  const ambulance = new THREE.Group();
  const ambWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.35 });
  const ambRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const ambGlassMat = VEH_SHARED.glassMat;

  // Bodi utama van high-roof + hidung depan landai + bumper gelap
  const ambBody = new THREE.Mesh(new THREE.BoxGeometry(5.1, 2.08, 2.12), ambWhiteMat);
  ambBody.position.set(-0.25, 1.42, 0);
  ambBody.castShadow = true;
  ambulance.add(ambBody);

  const ambNose = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 2.08), ambWhiteMat);
  ambNose.position.set(2.58, 0.92, 0);
  ambulance.add(ambNose);

  const ambBumper = new THREE.Mesh(new THREE.BoxGeometry(5.96, 0.26, 2.18), VEH_SHARED.trimDarkMat);
  ambBumper.position.set(0.04, 0.44, 0);
  ambulance.add(ambBumper);

  // Strip merah reflektif ganda di sekeliling bodi + kaca depan miring + kaca samping kabin & pintu belakang
  const ambStripe = new THREE.Mesh(new THREE.BoxGeometry(5.88, 0.26, 2.16), ambRedMat);
  ambStripe.position.set(0.02, 1.05, 0);
  const ambThinStripe = new THREE.Mesh(new THREE.BoxGeometry(5.88, 0.08, 2.17), VEH_SHARED.goldLiveryMat);
  ambThinStripe.position.set(0.02, 1.24, 0);
  ambulance.add(ambStripe, ambThinStripe);

  const ambWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.84, 1.88), ambGlassMat);
  ambWindshield.position.set(2.42, 1.82, 0);
  ambWindshield.rotation.z = 0.32;
  const ambRearWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 1.65), ambGlassMat);
  ambRearWin.position.set(-2.82, 1.85, 0);
  ambulance.add(ambWindshield, ambRearWin);

  // Grille depan + lampu LED depan/belakang + spion + kaca pintu depan + AC atap belakang
  const ambGrille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 1.15), VEH_SHARED.trimDarkMat);
  ambGrille.position.set(3.01, 0.88, 0);
  const ambPlate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.48), VEH_SHARED.plateWhiteMat);
  ambPlate.position.set(3.03, 0.56, 0);
  const ambAc = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 1.2), VEH_SHARED.whiteAcMat);
  ambAc.position.set(-1.35, 2.54, 0);
  ambulance.add(ambGrille, ambPlate, ambAc);

  [-1, 1].forEach((side) => {
    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.05), ambGlassMat);
    cabWin.position.set(1.62, 1.82, side * 1.05);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.18), VEH_SHARED.trimDarkMat);
    mir.position.set(2.22, 1.65, side * 1.18);
    // Palang Merah di kedua sisi
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.24, 0.04), ambRedMat);
    c1.position.set(-0.75, 1.78, side * 1.07);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.04), ambRedMat);
    c2.position.set(-0.75, 1.78, side * 1.07);
    // Lampu depan LED & lampu rem belakang
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.36), VEH_SHARED.headlightMat);
    hl.position.set(3.01, 0.96, side * 0.78);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.2), VEH_SHARED.taillightMat);
    tl.position.set(-2.82, 1.24, side * 0.88);
    ambulance.add(cabWin, mir, c1, c2, hl, tl);
  });

  const roofCross1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.28), ambRedMat);
  roofCross1.position.set(0.2, 2.48, 0);
  const roofCross2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.95), ambRedMat);
  roofCross2.position.set(0.2, 2.48, 0);
  ambulance.add(roofCross1, roofCross2);

  // Lightbar sirine full-width berkedip merah-biru di atap depan!
  const sirenBase = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 1.5), VEH_SHARED.trimDarkMat);
  sirenBase.position.set(1.65, 2.49, 0);
  const sirenRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 });
  const sirenBlueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.5 });
  const sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.62), sirenRedMat);
  sirenRed.position.set(1.65, 2.62, -0.38);
  const sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.62), sirenBlueMat);
  sirenBlue.position.set(1.65, 2.62, 0.38);
  ambulance.add(sirenBase, sirenRed, sirenBlue);

  [[-1.65, -1.04], [-1.65, 1.04], [1.72, -1.04], [1.72, 1.04]].forEach(([wx, wz]) => {
    addVehicleWheel(ambulance, wx, 0.38, wz, false);
  });
  scene.add(ambulance);

  // Tim Evakuasi PMR (2 petugas mengangkat tandu berisi 1 peserta pingsan!)
  const evacTeam = new THREE.Group();
  const evacPoleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 });
  const evacBedMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.78 });
  const evacStretcher = new THREE.Group();
  [-0.32, 0.32].forEach((sx) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.35, 6), evacPoleMat);
    p.rotation.x = Math.PI / 2;
    p.position.set(sx, 0.78, 0);
    evacStretcher.add(p);
  });
  const eBed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 1.8), evacBedMat);
  eBed.position.set(0, 0.8, 0);
  evacStretcher.add(eBed);

  // Peserta pingsan berbaring telentang di atas tandu
  const faintedCadet = createPerson(0xdc2626, 0xffffff, 0xb91c1c, 'patient');
  faintedCadet.rotation.x = -Math.PI / 2;
  faintedCadet.position.set(0, 0.94, 0.68);
  evacStretcher.add(faintedCadet);
  evacTeam.add(evacStretcher);

  const medicFront = createPerson(0xffffff, 0x1e293b, 0xffffff, 'medic');
  medicFront.position.set(0, 0, 1.25);
  const medicBack = createPerson(0xffffff, 0x1e293b, 0xffffff, 'medic');
  medicBack.position.set(0, 0, -1.25);
  [medicFront, medicBack].forEach((m) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), ambRedMat);
    b.position.set(0, 1.08, 0.15);
    m.add(b);
  });
  evacTeam.add(medicFront, medicBack);
  scene.add(evacTeam);

  // Helper interpolasi jalur polyline mulus agar Ambulans & PMR 100% mengikuti aspal & koridor steril (NOL trabas!)
  const samplePolyline = (pts, frac) => {
    const f = Math.min(1, Math.max(0, frac));
    let total = 0;
    const lens = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      lens.push(d);
      total += d;
    }
    let dist = f * total;
    for (let i = 0; i < lens.length; i++) {
      if (dist <= lens[i] || i === lens.length - 1) {
        const sf = lens[i] > 1e-5 ? dist / lens[i] : 0;
        const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * sf;
        const z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * sf;
        const dx = pts[i + 1][0] - pts[i][0];
        const dz = pts[i + 1][1] - pts[i][1];
        return { x, z, dx, dz };
      }
      dist -= lens[i];
    }
    const last = pts[pts.length - 1];
    return { x: last[0], z: last[1], dx: 1, dz: 0 };
  };

  // Rute aspal 100% tepat di atas jalan kampus (Boulevard Z=+0.5 -> Jalan Miring Barat -> Apron UKS -70.5, 42.5 — NOL nabrak!)
  const ambInboundPts = [
    [112, 0.5],
    [-73.0, 0.5],   // Simpang aspal Boulevard & Jalan Barat
    [-68.0, 18.0],  // Garis tengah Jalan Aspal Barat
    [-70.5, 34.0],  // Masuk Apron utara-barat Masjid (bebas sudut MasjidHall!)
    [-70.5, 42.5],  // Berhenti tepat di depan Ruang UKS / Poskestren!
  ];
  const ambOutboundPts = [
    [-70.5, 42.5],
    [-70.5, 34.0],  // Keluar Apron UKS bebas sudut Masjid
    [-68.0, 18.0],  // Kembali ke garis tengah Jalan Aspal Barat
    [-73.0, 0.5],   // Kembali ke Simpang Boulevard
    [35.0, 0.5],    // Melaju Timur di Boulevard sampai Jalan Timur (X=35)
    [35.0, 32.0],   // Belok Selatan di garis tengah Jalan Timur (X=35)
    [112, 32.0],    // Keluar lewat aspal Gerbang Selatan (Z=32)
  ];

  // Koridor pejalan kaki steril menuju Ruang UKS / Poskestren (bebas tembok, tenda, tribun, & pohon — 0 HITS!)
  const sdToUksPts = [
    [-15.6, 22.2],
    [-25.2, 22.8],
    [-32.4, 22.8],
    [-32.4, 34.0],
    [-69.6, 34.0],
    [-69.6, 42.5],
  ];
  const sdReturnPts = [
    [-69.6, 42.5],
    [-69.6, 34.0],
    [-32.4, 34.0],
    [-32.4, 23.5],
    [-23.4, 23.5],
  ];
  const smpToUksPts = [
    [-27.0, 56.5],
    [-27.0, 43.0],
    [-32.4, 34.0],
    [-69.6, 34.0],
    [-69.6, 42.5],
  ];
  const smpReturnPts = [
    [-69.6, 42.5],
    [-69.6, 34.0],
    [-32.4, 34.0],
    [-27.0, 43.0],
    [-18.4, 51.9],
  ];

  // Siklus SOP Penanganan Medis Bergantian Pos SD (0..62s) & Pos SMP (62..124s):
  // Peserta pingsan -> PMR bawa ke Ruang UKS / Poskestren -> Ambulans datang di atas aspal langsung menjemput ke depan UKS -> Rujuk ke RS!
  animatedPlatoonUpdaters.push((time) => {
    const cycle124 = time % 124.0;
    const isSmpTurn = cycle124 >= 62.0;
    const et = cycle124 % 62.0;

    const activePmr = isSmpTurn ? smpPmrCtrl : sdPmrCtrl;
    const idlePmr = isSmpTurn ? sdPmrCtrl : smpPmrCtrl;

    // Pastikan tim PMR yang tidak bertugas tetap siaga rapi di posnya
    idlePmr.pmrStandbyGroup.visible = true;
    idlePmr.faintedInPos.visible = false;
    idlePmr.standbyMedics.forEach((m, mi) => {
      m.rotation.y = Math.sin(time * 1.3 + mi) * 0.22;
    });

    const flash = Math.sin(time * 18.0) > 0;
    sirenRedMat.emissiveIntensity = flash ? 2.4 : 0.15;
    sirenBlueMat.emissiveIntensity = flash ? 0.15 : 2.4;

    // A. Pergerakan Ambulans (100% di atas aspal jalan kampus menuju depan UKS Poskestren!)
    if (et < 24.0) {
      ambulance.visible = false;
    } else if (et < 39.5) {
      ambulance.visible = true;
      const pos = samplePolyline(ambInboundPts, (et - 24.0) / 15.5);
      ambulance.position.set(pos.x, 0.14, pos.z);
      ambulance.rotation.y = Math.atan2(-pos.dz, pos.dx);
    } else if (et < 44.5) {
      // Berhenti tepat di Apron depan Ruang UKS / Poskestren menjemput pasien rujukan!
      ambulance.visible = true;
      ambulance.position.set(-70.5, 0.14, 42.5);
      ambulance.rotation.y = Math.PI / 2;
    } else {
      ambulance.visible = true;
      const pos = samplePolyline(ambOutboundPts, (et - 44.5) / 17.5);
      ambulance.position.set(pos.x, 0.14, pos.z);
      ambulance.rotation.y = Math.atan2(-pos.dz, pos.dx);
    }

    const animMedicsWalk = (speed = 6.5) => {
      const sw = Math.sin(time * speed);
      [medicFront, medicBack].forEach((m) => {
        m.userData.leftLeg.rotation.x = sw * 0.48;
        m.userData.rightLeg.rotation.x = -sw * 0.48;
        m.userData.leftArm.rotation.x = -0.35;
        m.userData.rightArm.rotation.x = -0.35;
      });
    };
    const animMedicsStand = () => {
      [medicFront, medicBack].forEach((m) => {
        m.userData.leftLeg.rotation.x = 0;
        m.userData.rightLeg.rotation.x = 0;
        m.userData.leftArm.rotation.x = -0.35;
        m.userData.rightArm.rotation.x = -0.35;
      });
    };

    const startPt = isSmpTurn ? [-18.4, 51.9] : [-23.4, 23.5];
    const faintPt = isSmpTurn ? [-27.0, 56.5] : [-15.6, 22.2];
    const toUksPts = isSmpTurn ? smpToUksPts : sdToUksPts;
    const returnPts = isSmpTurn ? smpReturnPts : sdReturnPts;

    // B. Animasi Terpadu PMR (Pos SD & Pos SMP bergantian -> UKS Poskestren -> Ambulans di UKS -> Kembali Siaga!)
    if (et < 4.0) {
      activePmr.pmrStandbyGroup.visible = true;
      activePmr.faintedInPos.visible = false;
      evacTeam.visible = false;
      activePmr.standbyMedics.forEach((m, mi) => {
        m.rotation.y = Math.sin(time * 1.4 + mi) * 0.25;
      });
    } else if (et < 7.5) {
      activePmr.pmrStandbyGroup.visible = true;
      activePmr.faintedInPos.visible = true;
      evacTeam.visible = false;
      const fallF = Math.min(1, (et - 4.0) / 1.4);
      activePmr.faintedInPos.rotation.x = -Math.PI / 2 * fallF;
      if (isSmpTurn) activePmr.faintedInPos.position.set(0, 0.22 + 0.12 * fallF, 0);
      else activePmr.faintedInPos.position.set(-2.6, 0.22 + 0.12 * fallF, 3.2);
    } else if (et < 10.5) {
      activePmr.pmrStandbyGroup.visible = false;
      activePmr.faintedInPos.visible = true;
      activePmr.faintedInPos.rotation.x = -Math.PI / 2;
      evacTeam.visible = true;
      faintedCadet.visible = false;
      const f = (et - 7.5) / 3.0;
      evacTeam.position.set(startPt[0] + (faintPt[0] - startPt[0]) * f, 0.22, startPt[1] + (faintPt[1] - startPt[1]) * f);
      evacTeam.rotation.y = Math.atan2(faintPt[0] - startPt[0], faintPt[1] - startPt[1]);
      animMedicsWalk(8.0);
    } else if (et < 12.5) {
      activePmr.pmrStandbyGroup.visible = false;
      activePmr.faintedInPos.visible = false;
      evacTeam.visible = true;
      faintedCadet.visible = true;
      evacTeam.position.set(faintPt[0], 0.22, faintPt[1]);
      animMedicsStand();
    } else if (et < 23.0) {
      // TAHAP 1: Bawa tandu menyusuri koridor steril menuju RUANG UKS / POSKESTREN (-68.0, 42.5)!
      activePmr.pmrStandbyGroup.visible = false;
      activePmr.faintedInPos.visible = false;
      evacTeam.visible = true;
      faintedCadet.visible = true;
      const pos = samplePolyline(toUksPts, (et - 12.5) / 10.5);
      evacTeam.position.set(pos.x, 0.22, pos.z);
      evacTeam.rotation.y = Math.atan2(pos.dx, pos.dz);
      animMedicsWalk(6.5);
    } else if (et < 39.5) {
      // TAHAP 2: Pertolongan Pertama di Ruang UKS Poskestren sementara Ambulans melaju di aspal menuju UKS!
      activePmr.pmrStandbyGroup.visible = false;
      activePmr.faintedInPos.visible = false;
      evacTeam.visible = true;
      faintedCadet.visible = true;
      evacTeam.position.set(-69.6, 0.28, 42.5);
      evacTeam.rotation.y = 2.66 + Math.PI / 2;
      animMedicsStand();
    } else if (et < 44.5) {
      // TAHAP 3: Ambulans tiba tepat di Apron UKS (-70.5, 42.5) -> Tim PMR memindahkan tandu masuk Ambulans!
      activePmr.pmrStandbyGroup.visible = false;
      activePmr.faintedInPos.visible = false;
      evacTeam.visible = true;
      faintedCadet.visible = et < 43.2;
      const f = Math.min(1, (et - 39.5) / 2.6);
      evacTeam.position.set(-69.6 + (-70.3 - -69.6) * f, 0.22, 42.5);
      evacTeam.rotation.y = -Math.PI / 2;
      if (f < 1) animMedicsWalk(5.5);
      else animMedicsStand();
    } else if (et < 57.5) {
      // Tim PMR membawa tandu kosong kembali ke posnya lewat koridor steril!
      activePmr.pmrStandbyGroup.visible = false;
      activePmr.faintedInPos.visible = false;
      evacTeam.visible = true;
      faintedCadet.visible = false;
      const pos = samplePolyline(returnPts, (et - 44.5) / 13.0);
      evacTeam.position.set(pos.x, 0.22, pos.z);
      evacTeam.rotation.y = Math.atan2(pos.dx, pos.dz);
      animMedicsWalk(6.5);
    } else {
      activePmr.pmrStandbyGroup.visible = true;
      activePmr.faintedInPos.visible = false;
      evacTeam.visible = false;
    }
  });

  // 17. Lush Organic Trees & Campus Street Lamps
  const treeCoords = [
    [-40, -52], [-34, -44], [34, -52], [44, -46], [56, -34], [68, -28], [86, -24],
    [44, 42], [58, 46], [76, 48], [90, 44], [34, 62], [-2, 68], [-22, 68],
    [-52, 72], [-76, 62], [-80, 32], [-66, 12], [-40, 12], [28, -10.5], [-31, -10.5],
    [52, -24], [64, -22], [78, -22], [92, -22],
  ];
  treeCoords.forEach(([tx, tz]) => {
    const t = buildTree(0.92 + (Math.abs(tx + tz) % 3) * 0.18);
    t.position.set(tx, 0, tz);
    scene.add(t);
  });

  const lampCoords = [
    [88, -7], [60, -7], [30, -8.8], [0, -8.8], [-30, -8.8],
    [32, 16], [32, 38], [32, 60], [-38, 32], [-44, 52],
  ];
  lampCoords.forEach(([lx, lz]) => {
    const { group, bulbMat } = buildStreetLamp();
    group.position.set(lx, 0, lz);
    scene.add(group);
    lampMaterials.push(bulbMat);
  });

  // 18. SIMULASI ALUR KENDARAAN SATU ARAH KONSTAN & ANTI-TABRAKAN (9 kendaraan termasuk Truk SPPG!)
  // Semua 9 kendaraan melaju dengan KECEPATAN KONSTAN IDENTIK (7.2 m/s) sepanjang lintasan melingkar 346m -> jarak antar kendaraan TETAP ~38.4 meter (MUSTAHIL menyatu/bertabrakan!)
  const VEH_SPEED = 7.2;
  const makeSmoothRoadRoute = (laneZ, turnX, exitZ) => {
    const pts = [
      [112, -32],       // Jl. Sembung Utara
      [112, laneZ],     // Gerbang Utara
      [turnX, laneZ],   // Boulevard & Drop-Off
      [turnX, exitZ],   // Sisi Timur Lapangan Upacara
      [112, exitZ],     // Gerbang Selatan Keluar
      [112, 64],        // Jl. Sembung Selatan
    ];
    const segs = [];
    let acc = 0;
    for (let i = 0; i < pts.length; i++) {
      const p0 = pts[i];
      const p1 = pts[(i + 1) % pts.length];
      const dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const dur = dist / VEH_SPEED;
      const isOffscreenReturn = i === pts.length - 1;
      segs.push({ t0: acc, t1: acc + dur, dur, x0: p0[0], z0: p0[1], x1: p1[0], z1: p1[1], hidden: isOffscreenReturn });
      acc += dur;
    }
    return { segs, totalDur: acc };
  };
  const vehMeshList = [
    { mesh: buildCar(0xfacc15, true), laneZ: -2.5, turnX: 34.8, exitZ: 31.8 },   // Bus Kuning
    { mesh: buildMotorcycle(0x1e293b), laneZ: -2.8, turnX: 35.3, exitZ: 31.5 },  // Motor Hitam
    { mesh: buildCar(0xef4444, false), laneZ: -2.5, turnX: 34.8, exitZ: 31.8 },   // Mobil Merah
    { mesh: buildMotorcycle(0xdc2626), laneZ: -2.8, turnX: 35.3, exitZ: 31.5 },  // Motor Merah
    { mesh: buildCar(0x2563eb, true), laneZ: -2.5, turnX: 34.8, exitZ: 31.8 },    // Bus Biru
    { mesh: buildCar(0xf8fafc, false), laneZ: -2.5, turnX: 34.8, exitZ: 31.8 },   // Mobil Putih
    { mesh: buildMotorcycle(0x2563eb), laneZ: -2.8, turnX: 35.3, exitZ: 31.5 },  // Motor Biru
    { mesh: buildCar(0x94a3b8, false), laneZ: -2.5, turnX: 34.8, exitZ: 31.8 },   // Mobil Silver
  ];
  vehMeshList.forEach((cfg, idx) => {
    const route = makeSmoothRoadRoute(cfg.laneZ, cfg.turnX, cfg.exitZ);
    const vr = {
      mesh: cfg.mesh,
      segs: route.segs,
      totalDur: route.totalDur,
      offset: (idx / vehMeshList.length) * route.totalDur,
      curYaw: null,
    };
    scene.add(vr.mesh);
    movingVehicles.push(vr);
  });

  // 18b. RUTE KHUSUS TRUK SPPG MASUK KE DALAM AREA KAMPUS!
  // Masuk Gerbang Utara -> melaju menembus Boulevard dalam kampus -> berhenti bongkar muat paket Makan Bergizi Gratis tepat di depan Math'am Mu'allimin (-36.5, -2.5) -> putar balik di lajur tengah (Z=+0.1) -> keluar lewat Gerbang Selatan!
  const sppgTruck = buildSppgTruck();
  scene.add(sppgTruck);
  const sppgPts = [
    { x0: 112, z0: -32, x1: 112, z1: -2.5, speed: 6.5 },         // Jl. Sembung -> Gerbang Utara
    { x0: 112, z0: -2.5, x1: -36.5, z1: -2.5, speed: 6.5 },      // Masuk jauh ke dalam kampus menuju depan Math'am!
    { x0: -36.5, z0: -2.5, x1: -36.5, z1: -2.5, pause: 7.5, yaw: Math.PI }, // Berhenti bongkar muat MBG di depan Math'am Mu'allimin
    { x0: -36.5, z0: -2.5, x1: -36.5, z1: 0.1, speed: 3.2 },     // Putar masuk lajur pulang (Z=+0.1, bebas reguler & ambulans!)
    { x0: -36.5, z0: 0.1, x1: 37.2, z1: 0.1, speed: 6.5 },       // Melaju Timur keluar melewati depan Gedung M & Bazar
    { x0: 37.2, z0: 0.1, x1: 37.2, z1: 33.6, speed: 6.5 },       // Belok Selatan menyusuri sisi timur Lapangan Upacara
    { x0: 37.2, z0: 33.6, x1: 112, z1: 33.6, speed: 6.5 },       // Keluar lewat Gerbang Selatan
    { x0: 112, z0: 33.6, x1: 112, z1: 64, speed: 6.5 },          // Jl. Sembung Selatan
    { x0: 112, z0: 64, x1: 112, z1: -32, speed: 12.0, hidden: true },
  ];
  let sppgAcc = 0;
  const sppgSegs = sppgPts.map((s) => {
    const dur = s.pause || Math.hypot(s.x1 - s.x0, s.z1 - s.z0) / s.speed;
    const seg = { ...s, t0: sppgAcc, t1: sppgAcc + dur, dur };
    sppgAcc += dur;
    return seg;
  });
  const sppgTotalDur = sppgAcc;
  let sppgYaw = null;
  animatedPlatoonUpdaters.push((time) => {
    const st = (time + 8.0) % sppgTotalDur;
    let seg = sppgSegs[0];
    for (let i = 0; i < sppgSegs.length; i++) {
      if (st >= sppgSegs[i].t0 && st < sppgSegs[i].t1) {
        seg = sppgSegs[i];
        break;
      }
    }
    if (seg.hidden) {
      sppgTruck.visible = false;
      sppgYaw = null;
      return;
    }
    sppgTruck.visible = true;
    const f = seg.pause ? 0 : Math.min(1, Math.max(0, (st - seg.t0) / seg.dur));
    sppgTruck.position.set(seg.x0 + (seg.x1 - seg.x0) * f, 0.14, seg.z0 + (seg.z1 - seg.z0) * f);
    const targetYaw = seg.yaw !== undefined ? seg.yaw : Math.atan2(-(seg.z1 - seg.z0), seg.x1 - seg.x0);
    if (sppgYaw === null) {
      sppgYaw = targetYaw;
    } else {
      const diff = ((targetYaw - sppgYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      sppgYaw += diff * 0.14;
    }
    sppgTruck.rotation.y = sppgYaw;
  });

  // 19. POLESAN LINGKUNGAN ALA GITHUB THREEJS-SKILLS (Rumput Instanced 1 Draw-Call Bergoyang Angin + Kawanan Burung Kampus!)
  // A. 700 rumpun rumput hijau segar di taman/tepi Embung/Masjid/Asrama (1 InstancedMesh = nol beban CPU, 1 draw-call!)
  const grassBladeGeo = makeGrassTuftGeometry();
  const grassWindUniform = { value: 0 };
  const grassMat = new THREE.MeshLambertMaterial({ color: 0x62924f, side: THREE.DoubleSide });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = grassWindUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvec4 wPos = instanceMatrix * vec4(transformed, 1.0);\nfloat sway = sin(uWindTime * 2.1 + wPos.x * 0.22 + wPos.z * 0.18) * 0.12 * clamp(position.y * 2.0, 0.0, 1.0);\ntransformed.x += sway;\ntransformed.z += sway * 0.6;'
      );
  };
  const grassZones = [
    { x0: -92, x1: -72, z0: 14, z1: 68, count: 140 },  // Padang hijau Barat Masjid
    { x0: -18, x1: 28, z0: 74, z1: 92, count: 150 },   // Tepi Selatan Embung
    { x0: 36, x1: 98, z0: 42, z1: 86, count: 180 },    // Taman Tenggara kampus
    { x0: -96, x1: -36, z0: -68, z1: -50, count: 110 },// Taman Utara Asrama
    { x0: 34, x1: 98, z0: -58, z1: -20, count: 120 },  // Taman Timur Laut dekat Parkir
  ];
  const totalGrass = grassZones.reduce((acc, z) => acc + z.count, 0);
  const grassMesh = new THREE.InstancedMesh(grassBladeGeo, grassMat, totalGrass);
  const dummyObj = new THREE.Object3D();
  const grassColor = new THREE.Color();
  let gIdx = 0;
  let gSeed = 4219;
  const gRand = () => {
    gSeed = (gSeed * 1664525 + 1013904223) % 4294967296;
    return gSeed / 4294967296;
  };
  grassZones.forEach((gz) => {
    for (let i = 0; i < gz.count; i++) {
      const gx = gz.x0 + gRand() * (gz.x1 - gz.x0);
      const gzPos = gz.z0 + gRand() * (gz.z1 - gz.z0);
      dummyObj.position.set(gx, 0.02, gzPos);
      dummyObj.rotation.set((gRand() - 0.5) * 0.18, gRand() * Math.PI * 2, (gRand() - 0.5) * 0.18);
      const sc = 0.65 + gRand() * 0.85;
      dummyObj.scale.set(sc, sc * (0.8 + gRand() * 0.5), sc);
      dummyObj.updateMatrix();
      grassMesh.setMatrixAt(gIdx, dummyObj.matrix);
      grassColor.setHSL(0.28 + (gRand() - 0.5) * 0.05, 0.52, 0.34 + gRand() * 0.12);
      grassMesh.setColorAt(gIdx, grassColor);
      gIdx++;
    }
  });
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  scene.add(grassMesh);

  // B. 10 Burung Kampus Melayang Melingkar di Langit Atas Masjid & Embung (suasana kampus hidup!)
  const birdBodyGeo = new THREE.ConeGeometry(0.12, 0.55, 5);
  birdBodyGeo.rotateX(Math.PI / 2);
  const birdWingGeo = new THREE.BoxGeometry(0.68, 0.04, 0.22);
  const birdMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const campusBirds = Array.from({ length: 10 }, (_, bi) => {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(birdBodyGeo, birdMat);
    const lWing = new THREE.Group();
    const lBlade = new THREE.Mesh(birdWingGeo, birdMat);
    lBlade.position.x = -0.34;
    lWing.add(lBlade);
    const rWing = new THREE.Group();
    const rBlade = new THREE.Mesh(birdWingGeo, birdMat);
    rBlade.position.x = 0.34;
    rWing.add(rBlade);
    bg.add(body, lWing, rWing);
    scene.add(bg);
    return {
      bg,
      lWing,
      rWing,
      cx: bi < 5 ? -42 : 8,
      cz: bi < 5 ? 42 : 60,
      rad: 18 + (bi % 5) * 6.5,
      alt: 24 + (bi % 4) * 4.2,
      spd: 0.22 + (bi % 3) * 0.06,
      phase: bi * 1.15,
    };
  });

  // C. 18 UMBUL-UMBUL FESTIVAL LBB MU'ALLIMIN 2027 BERKIBAR DI SEPANJANG BOULEVARD & GERBANG UTAMA!
  const umbulPoleGeo = new THREE.CylinderGeometry(0.045, 0.065, 5.4, 6);
  const umbulClothGeo = new THREE.ConeGeometry(0.42, 3.8, 4);
  umbulClothGeo.scale(1.0, 1.0, 0.14);
  const umbulPoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.3 });
  const umbulMats = [0xdc2626, 0xfacc15, 0x16a34a, 0x1d4ed8, 0xf97316].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide })
  );
  const umbulPositions = [
    [94, -6.4], [82, -6.4], [70, -6.4], [58, -6.4], [46, -6.4], [34, -6.4],
    [94, 5.6], [82, 5.6], [70, 5.6], [58, 5.6], [46, 5.6],
    [29, 9], [29, 17], [29, 25], [29, 33], [29, 41],
    [-34, -6.4], [-42, -6.4],
  ];
  const umbulFlags = umbulPositions.map(([ux, uz], ui) => {
    const ug = new THREE.Group();
    ug.position.set(ux, 0.14, uz);
    const pole = new THREE.Mesh(umbulPoleGeo, umbulPoleMat);
    pole.position.y = 2.7;
    const flag = new THREE.Mesh(umbulClothGeo, umbulMats[ui % umbulMats.length]);
    flag.position.set(0.32, 3.45, 0);
    flag.rotation.z = -0.14;
    ug.add(pole, flag);
    scene.add(ug);
    return { flag, phase: ui * 0.65 };
  });

  // D. LAMPU GANTUNG FESTIVAL (FAIRY STRING LIGHTS) BERKILAU DI ATAS BAZAR UMKM & PLAZA NONGKRONG 1918 MART!
  const fairyBulbGeo = new THREE.SphereGeometry(0.11, 6, 6);
  const fairyBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  lampMaterials.push(fairyBulbMat);
  const fairyGroup = new THREE.Group();
  for (let fx = -26.5; fx <= 4.0; fx += 1.6) {
    const sag = Math.sin(((fx + 26.5) % 4.8) / 4.8 * Math.PI) * 0.35;
    const bulb = new THREE.Mesh(fairyBulbGeo, fairyBulbMat);
    bulb.position.set(fx, 3.25 - sag, -8.3);
    fairyGroup.add(bulb);
  }
  for (let fx = -57.5; fx <= -46.5; fx += 1.5) {
    const sag = Math.sin(((fx + 57.5) % 4.5) / 4.5 * Math.PI) * 0.3;
    const bulb = new THREE.Mesh(fairyBulbGeo, fairyBulbMat);
    bulb.position.set(fx, 3.3 - sag, -9.2);
    fairyGroup.add(bulb);
  }
  scene.add(fairyGroup);

  // E. 14 AWAN 3D LEMBUT MELAYANG PELAN DI LANGIT KAMPUS!
  const cloudGeo = new THREE.IcosahedronGeometry(1, 1);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xfff7ed,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.82,
    flatShading: true,
  });
  const skyClouds = Array.from({ length: 14 }, (_, ci) => {
    const cg = new THREE.Group();
    const puffs = [
      [0, 0, 0, 7.5, 2.8, 5.2],
      [-5.5, -0.5, 1.2, 5.2, 2.2, 4.0],
      [5.8, -0.4, -1.0, 5.6, 2.3, 4.2],
      [1.8, 1.4, 0.5, 4.4, 2.1, 3.6],
    ];
    puffs.forEach(([px, py, pz, sx, sy, sz]) => {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      cg.add(m);
    });
    const startX = -180 + (ci * 29) % 360;
    const startZ = -140 + ((ci * 73) % 280);
    const alt = 66 + (ci % 4) * 7.5;
    cg.position.set(startX, alt, startZ);
    cg.scale.setScalar(0.85 + (ci % 3) * 0.3);
    scene.add(cg);
    return { cg, speed: 0.65 + (ci % 4) * 0.22 };
  });

  // F. 120 PARTIKEL DEBU CAHAYA EMAS / KUNANG-KUNANG ATMOSFERIK MELAYANG DI UDARA!
  const moteCount = 120;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 190;
    motePositions[i * 3 + 1] = 2.0 + Math.random() * 14.0;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 160;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfef08a,
    size: 0.42,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const sunMotes = new THREE.Points(moteGeo, moteMat);
  scene.add(sunMotes);

  const surfaceDetail = applySurfaceDetail(scene);
  const batches = batchCampus(scene, CADET_GEO, CADET_CONTACT_SHADOW_GEO);
  return {
    batches,
    surfaceDetail,
    groundHeight,
    setVisibleFloor: basecamp.setVisibleFloor,
    lampMaterials,
    nightPointLights,
    waterMesh: embungCtrl.waterMesh,
    roadMat,
    lampPositions: lampCoords.map(([x,z]) => [x + .92, 6.02, z]),
    update(time, dt, cameraPos = null) {
      grassWindUniform.value = time;
      for (let i = 0; i < umbulFlags.length; i++) {
        const u = umbulFlags[i];
        u.flag.rotation.y = Math.sin(time * 3.6 + u.phase) * 0.35;
        u.flag.rotation.z = -0.14 + Math.cos(time * 2.8 + u.phase) * 0.08;
      }
      for (let i = 0; i < skyClouds.length; i++) {
        const cl = skyClouds[i];
        cl.cg.position.x += cl.speed * dt;
        if (cl.cg.position.x > 210) cl.cg.position.x = -210;
      }
      sunMotes.position.y = Math.sin(time * 0.6) * 0.7;
      sunMotes.rotation.y = time * 0.015;
      for (let i = 0; i < campusBirds.length; i++) {
        const b = campusBirds[i];
        const ang = time * b.spd + b.phase;
        b.bg.position.set(
          b.cx + Math.cos(ang) * b.rad,
          b.alt + Math.sin(time * 1.2 + b.phase) * 1.4,
          b.cz + Math.sin(ang) * b.rad
        );
        b.bg.rotation.y = -ang;
        const flap = Math.sin(time * 7.5 + b.phase) * 0.55;
        b.lWing.rotation.z = flap;
        b.rWing.rotation.z = -flap;
      }
      animatedPlatoonUpdaters.forEach((fn) => fn(time));
      embungCtrl.update(dt);
      flagGroup.rotation.y = Math.sin(time * 3.8) * 0.18;

      // Update alur satu arah Bus, Truk SPPG, Mobil, & Motor (jarak konstan ~38m, belok mulus, nol tabrakan!)
      movingVehicles.forEach((vr) => {
        const vt = (time + vr.offset) % vr.totalDur;
        let seg = vr.segs[0];
        for (let i = 0; i < vr.segs.length; i++) {
          if (vt >= vr.segs[i].t0 && vt < vr.segs[i].t1) {
            seg = vr.segs[i];
            break;
          }
        }
        if (seg.hidden) {
          vr.mesh.visible = false;
          vr.curYaw = null;
          return;
        }
        vr.mesh.visible = true;
        const f = Math.min(1, Math.max(0, (vt - seg.t0) / seg.dur));
        vr.mesh.position.set(seg.x0 + (seg.x1 - seg.x0) * f, 0.14, seg.z0 + (seg.z1 - seg.z0) * f);
        const targetYaw = Math.atan2(-(seg.z1 - seg.z0), seg.x1 - seg.x0);
        if (vr.curYaw === null) {
          vr.curYaw = targetYaw;
        } else {
          const diff = ((targetYaw - vr.curYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          vr.curYaw += diff * 0.16;
        }
        vr.mesh.rotation.y = vr.curYaw;
      });
    },
  };
}
