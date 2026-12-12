import * as THREE from 'three';
import { FLOORS_CONFIG } from '../../data/basecampFloorplanData.js';

// ============================================================================
// 1. PROCEDURAL PBR TEXTURES & BUMP MAPS (Tajam, Bertekstur, Sinematik)
// ============================================================================

export function createSedayuTerrainTexture(size = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Rich natural grass/rice-field base (Sedayu, Bantul)
  ctx.fillStyle = '#4f7a3e';
  ctx.fillRect(0, 0, size, size);

  // Subtle patchwork rice paddies (sawah petak-petak) & organic variation
  const cols = 8;
  const rows = 8;
  const cw = size / cols;
  const ch = size / rows;
  const greens = ['#4e7a3d', '#5d8a45', '#688e47', '#487038', '#74944d', '#587f40'];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = greens[(r * 3 + c * 5) % greens.length];
      ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
      // Bund / pematang sawah
      ctx.strokeStyle = 'rgba(72, 62, 46, 0.35)';
      ctx.lineWidth = 3;
      ctx.strokeRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
    }
  }

  // Fine organic grass grain
  for (let i = 0; i < size * 24; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 1 + Math.random() * 2.5;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(138, 184, 96, 0.16)' : 'rgba(32, 58, 26, 0.18)';
    ctx.fillRect(x, y, w, w);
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
  return tex;
}

export function createAsphaltTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2b323d';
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

  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x < 256; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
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
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = borderColor;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = bgColor;
  ctx.fillRect(28, 28, 456, 456);

  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, 440, 440);

  ctx.fillStyle = '#facc15';
  [
    [36, 36], [452, 36], [36, 452], [452, 452],
  ].forEach(([cx, cy]) => ctx.fillRect(cx - 8, cy - 8, 24, 24));

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 256);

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

  // 2. Ruang Shalat Bawah & Kolonade Terbuka Berbayang (4 Pilar Beton Persegi Chunky — TANPA silau putih!)
  const innerLower = new THREE.Mesh(new THREE.BoxGeometry(20.5, 4.6, 17.5), darkSlateMat);
  innerLower.position.set(0.4, 2.66, -4.6);
  innerLower.castShadow = true;
  g.add(innerLower);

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

function buildMathamBuilding(lampMaterials) {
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
function build1918MartComplex(lampMaterials) {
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

function createCadetMesh(uniformTop = 0x8b1224, uniformBottom = 0xf8fafc, capColor = 0xb91c1c, goldTrim = true) {
  const cadet = new THREE.Group();

  const legMat = new THREE.MeshStandardMaterial({ color: uniformBottom, roughness: 0.75 });
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), legMat);
  leftLeg.position.set(-0.14, 0.36, 0);
  leftLeg.castShadow = true;
  cadet.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), legMat);
  rightLeg.position.set(0.14, 0.36, 0);
  rightLeg.castShadow = true;
  cadet.add(rightLeg);

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.74, 0.32),
    new THREE.MeshStandardMaterial({ color: uniformTop, roughness: 0.65 })
  );
  torso.position.y = 1.09;
  torso.castShadow = true;
  cadet.add(torso);

  // Golden parade braid/sash across chest (khas seragam Tonti Mu'allimin di foto 23.50.20!)
  if (goldTrim) {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.55, roughness: 0.3 });
    const braid = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.35), goldMat);
    braid.position.set(0, 1.24, 0);
    cadet.add(braid);
  }

  const armMat = new THREE.MeshStandardMaterial({ color: uniformTop, roughness: 0.65 });
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), armMat);
  leftArm.position.set(-0.38, 1.06, 0);
  cadet.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), armMat);
  rightArm.position.set(0.38, 1.06, 0);
  cadet.add(rightArm);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.38, 0.38),
    new THREE.MeshStandardMaterial({ color: 0xe8b882, roughness: 0.7 })
  );
  head.position.y = 1.66;
  head.castShadow = true;
  cadet.add(head);

  // Beret / Pet PBB
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.16, 0.46),
    new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.7 })
  );
  cap.position.set(0.03, 1.88, 0.02);
  cap.rotation.z = -0.1;
  cadet.add(cap);

  cadet.userData = { leftLeg, rightLeg, leftArm, rightArm };
  return cadet;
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
      const c = createCadetMesh(topColor, bottomColor, capColor, true);
      const bx = (col - 1) * 1.25;
      const bz = (row - 2) * 1.32;
      c.position.set(bx, 0, bz);
      squadRoot.add(c);
      cadets.push(c);
      baseOffsets.push({ row, col, bx, bz });
    }
  }

  // Danton (komandan peleton) terpisah agar bisa laporan, lari ke sudut juri, & memberi aba-aba
  const danton = createCadetMesh(topColor, bottomColor, 0xfacc15, true);
  danton.position.set(2.9, 0, 3.8);
  danton.rotation.y = Math.PI * 0.85;
  group.add(danton);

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
      leftArm.rotation.x = 0;
      rightArm.rotation.x = -2.35;
      rightArm.rotation.z = -0.35;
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
      rightArm.rotation.z = -1.45;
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
    if (mode === 'upacara') {
      // TATA UPACARA BENDERA (siklus 32 detik):
      // 0-4s Lencang Kanan | 4-8s Danton Laporan & Hormat ke Podium | 8-14s Hormat Bendera Serentak
      // 14-18s Istirahat di Tempat (Amanat) | 18-25s Defile Langkah Tegap Maju | 25-32s Kembali ke Formasi
      const t = time % 32;
      let squadZ = -1.5;
      let squadYaw = 0;
      let squadPose = 'sempurna';
      let dantonX = 3.2;
      let dantonZ = 2.8;
      let dantonYaw = Math.PI * 0.85;
      let dantonPose = 'sempurna';

      if (t < 4) {
        squadPose = t > 0.8 && t < 3.4 ? 'lencang' : 'sempurna';
        dantonPose = 'sempurna';
      } else if (t < 8) {
        // Danton langkah tegap maju ke podium lalu hormat laporan
        if (t < 5.6) {
          const p = smooth((t - 4) / 1.6);
          dantonX = lerp(3.2, 1.2, p);
          dantonZ = lerp(2.8, 7.2, p);
          dantonYaw = 0;
          dantonPose = 'tegap';
        } else if (t < 7.0) {
          dantonX = 1.2;
          dantonZ = 7.2;
          dantonYaw = 0;
          dantonPose = 'hormat';
        } else {
          const p = smooth((t - 7.0) / 1.0);
          dantonX = lerp(1.2, 3.2, p);
          dantonZ = lerp(7.2, 2.8, p);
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
        dantonYaw = Math.PI * 0.85;
        dantonPose = 'istirahat';
      } else if (t < 25) {
        // Defile Langkah Tegap Maju melewati Podium & Tiang Bendera
        const p = smooth((t - 18) / 6.2);
        squadZ = lerp(-1.5, 5.8, p);
        squadYaw = 0;
        squadPose = t < 24.4 ? 'tegap' : 'sempurna';
        dantonX = 3.4;
        dantonZ = squadZ + 1.4;
        dantonYaw = 0;
        dantonPose = t > 20.5 && t < 23.8 ? 'hormat' : 'tegap';
      } else if (t < 26.2) {
        // Balik Kanan Grak
        const p = smooth((t - 25) / 1.2);
        squadZ = 5.8;
        squadYaw = lerp(0, Math.PI, p);
        squadPose = 'sempurna';
        dantonX = 3.4;
        dantonZ = 7.2;
        dantonYaw = lerp(0, Math.PI, p);
        dantonPose = 'sempurna';
      } else if (t < 30.8) {
        // Langkah Biasa kembali ke posisi semula
        const p = smooth((t - 26.2) / 4.6);
        squadZ = lerp(5.8, -1.5, p);
        squadYaw = Math.PI;
        squadPose = 'biasa';
        dantonX = 3.4;
        dantonZ = squadZ - 1.4;
        dantonYaw = Math.PI;
        dantonPose = 'biasa';
      } else {
        // Balik Kanan kembali menghadap Podium
        const p = smooth((t - 30.8) / 1.2);
        squadZ = -1.5;
        squadYaw = lerp(Math.PI, Math.PI * 2, p);
        squadPose = 'sempurna';
        dantonX = lerp(3.4, 3.2, p);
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
      // LOMBA PBB DASAR & GERAKAN BERJALAN POS SD/MI (siklus 28 detik):
      // 0-4s Hormat Juri | 4-7s Hadap Kanan & Buka Barisan | 7-10s Tutup Barisan & Hadap Kiri
      // 10-16s Langkah Tegap Maju | 16-19.5s Balik Kanan & Jalan di Tempat | 19.5-26s Langkah Lari Kembali | 26-28s Balik Kanan & Sempurna
      const t = time % 28;
      let squadZ = -3.8;
      let squadYaw = 0;
      let colScale = 1.0;
      let cadetYaw = 0;
      let squadPose = 'sempurna';
      let dantonPose = 'sempurna';

      if (t < 4) {
        squadPose = t > 0.6 && t < 3.4 ? 'hormat' : 'sempurna';
        dantonPose = squadPose;
      } else if (t < 7) {
        // Hadap Kanan + Buka Barisan
        const pTurn = smooth((t - 4) / 0.8);
        const pOpen = smooth((t - 4.9) / 1.4);
        cadetYaw = lerp(0, -Math.PI / 2, pTurn);
        colScale = lerp(1.0, 1.55, pOpen);
        squadPose = t > 4.9 && t < 6.4 ? 'biasa' : 'sempurna';
        dantonPose = 'sempurna';
      } else if (t < 10) {
        // Tutup Barisan + Hadap Kiri kembali ke depan
        const pClose = smooth((t - 7) / 1.4);
        const pTurn = smooth((t - 8.6) / 0.9);
        colScale = lerp(1.55, 1.0, pClose);
        cadetYaw = lerp(-Math.PI / 2, 0, pTurn);
        squadPose = t < 8.4 ? 'biasa' : 'sempurna';
        dantonPose = 'sempurna';
      } else if (t < 16) {
        // Langkah Tegap Maju melintasi lapangan basket!
        const p = smooth((t - 10) / 5.6);
        squadZ = lerp(-3.8, 3.8, p);
        squadPose = t < 15.6 ? 'tegap' : 'sempurna';
        dantonPose = 'sempurna';
      } else if (t < 19.5) {
        // Balik Kanan + Jalan di Tempat
        const p = smooth((t - 16) / 1.1);
        squadZ = 3.8;
        squadYaw = lerp(0, Math.PI, p);
        squadPose = t > 17.2 ? 'biasa' : 'sempurna';
        dantonPose = 'sempurna';
      } else if (t < 25.5) {
        // Langkah Lari Maju kembali ke garis start!
        const p = smooth((t - 19.5) / 5.4);
        squadZ = lerp(3.8, -3.8, p);
        squadYaw = Math.PI;
        squadPose = t < 25.0 ? 'lari' : 'sempurna';
        dantonPose = 'sempurna';
      } else {
        // Balik Kanan + Sikap Sempurna
        const p = smooth((t - 25.5) / 1.2);
        squadZ = -3.8;
        squadYaw = lerp(Math.PI, Math.PI * 2, p);
        squadPose = 'sempurna';
        dantonPose = 'sempurna';
      }

      squadRoot.position.set(0, 0, squadZ);
      squadRoot.rotation.y = squadYaw;
      cadets.forEach((c, idx) => {
        const b = baseOffsets[idx];
        c.position.x = b.bx * colScale;
        c.position.z = b.bz;
        c.rotation.y = cadetYaw;
        applyCadetPose(c, squadPose, time);
      });
      // Danton berdiri di kotak Danton sisi depan-kanan mengawasi peleton
      danton.position.set(4.2, 0, 5.2);
      danton.rotation.y = Math.PI * 0.78;
      applyCadetPose(danton, dantonPose, time);
      return;
    }

    // LOMBA PBB + VARIASI & FORMASI POS SMP/MTs (siklus 30 detik):
    // 0-3.5s Hormat Juri | 3.5-12.5s Langkah Tegap Keliling Arena (Tiap Banjar 2x Belok Kanan)
    // 12.5-17s Formasi Panah (V-Formation) | 17-22s Gerakan Variasi Gelombang & Hentakan
    // 22-26.5s Formasi Bintang/Lingkaran → Kembali Saf 3x5 | 26.5-30s Hormat Penutup
    const t = time % 30;
    let squadX = 0;
    let squadZ = 0;
    let squadYaw = 0;
    let morphV = 0;
    let morphCircle = 0;
    let squadPose = 'sempurna';
    let dantonPose = 'sempurna';

    if (t < 3.5) {
      squadPose = t > 0.5 && t < 3.0 ? 'hormat' : 'sempurna';
      dantonPose = squadPose;
    } else if (t < 12.5) {
      // Patroli Langkah Tegap mengelilingi arena biru (4 sisi kotak 4.4m x 4.4m)
      const seg = (t - 3.5) / 2.25; // 0..4
      squadPose = 'tegap';
      if (seg < 1) {
        const p = smooth(seg);
        squadX = lerp(-2.2, 2.2, p);
        squadZ = -2.2;
        squadYaw = Math.PI / 2;
      } else if (seg < 2) {
        const p = smooth(seg - 1);
        squadX = 2.2;
        squadZ = lerp(-2.2, 2.2, p);
        squadYaw = 0;
      } else if (seg < 3) {
        const p = smooth(seg - 2);
        squadX = lerp(2.2, -2.2, p);
        squadZ = 2.2;
        squadYaw = -Math.PI / 2;
      } else {
        const p = smooth(seg - 3);
        squadX = lerp(-2.2, 0, p);
        squadZ = lerp(2.2, 0, p);
        squadYaw = Math.PI;
      }
    } else if (t < 17) {
      // Masuk ke tengah lalu mekar menjadi Formasi Panah (V-Formation)
      const p = smooth((t - 12.5) / 2.6);
      morphV = p;
      squadYaw = lerp(Math.PI, 0, smooth((t - 12.5) / 1.0));
      squadPose = p < 0.95 ? 'lari' : 'sempurna';
    } else if (t < 22) {
      // Gerakan Variasi Gelombang PBB di dalam Formasi Panah!
      morphV = 1;
      squadPose = 'variasi';
      dantonPose = 'variasi';
    } else if (t < 26.5) {
      // Mekar ke Formasi Lingkaran lalu kembali rapat ke Saf 3x5!
      if (t < 24.3) {
        const p = smooth((t - 22) / 1.5);
        morphV = 1 - p;
        morphCircle = p;
        squadPose = p < 0.85 ? 'lari' : 'hormat';
      } else {
        const p = smooth((t - 24.3) / 1.9);
        morphCircle = 1 - p;
        squadPose = p < 0.9 ? 'lari' : 'sempurna';
      }
    } else {
      // Hormat Penutup ke Tenda Juri Biru
      squadPose = t < 29.2 ? 'hormat' : 'sempurna';
      dantonPose = squadPose;
    }

    squadRoot.position.set(squadX, 0, squadZ);
    squadRoot.rotation.y = squadYaw;

    cadets.forEach((c, idx) => {
      const b = baseOffsets[idx];
      // Target V-Formation (Panah menghadap juri +Z)
      const vWing = idx === 0 ? 0 : idx % 2 === 1 ? 1 : -1;
      const vRank = Math.ceil(idx / 2);
      const vx = vWing * vRank * 0.62;
      const vz = 3.2 - vRank * 0.82;

      // Target Formasi Lingkaran (15 personel melingkar menghadap keluar)
      const ang = (idx / cadets.length) * Math.PI * 2;
      const cx = Math.sin(ang) * 3.8;
      const cz = Math.cos(ang) * 3.8;

      const baseWeight = 1 - morphV - morphCircle;
      c.position.x = b.bx * baseWeight + vx * morphV + cx * morphCircle;
      c.position.z = b.bz * baseWeight + vz * morphV + cz * morphCircle;
      c.rotation.y = morphCircle > 0.25 ? ang * morphCircle : 0;
      applyCadetPose(c, squadPose, time, idx);
    });

    // Danton di sudut depan kotak Danton Arena Biru
    danton.position.set(5.2, 0, 5.4);
    danton.rotation.y = Math.PI * 0.78;
    applyCadetPose(danton, dantonPose, time);
  }

  return { group, update };
}

export function buildPlayerAvatar() {
  const group = new THREE.Group();
  // Tonti Mu'allimin official maroon-gold-white-red-beret uniform!
  const body = createCadetMesh(0x8b1224, 0xf8fafc, 0xc81e1e, true);
  body.scale.setScalar(1.25);
  group.add(body);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.24, 32),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  function updateAnim(time, speed, jumpOffset) {
    body.position.y = jumpOffset;
    if (speed > 0.1) {
      const s = Math.sin(time * (speed > 24 ? 15 : 11));
      body.userData.leftLeg.rotation.x = s * 0.68;
      body.userData.rightLeg.rotation.x = -s * 0.68;
      body.userData.leftArm.rotation.x = -s * 0.68;
      body.userData.rightArm.rotation.x = s * 0.68;
    } else {
      body.userData.leftLeg.rotation.x *= 0.82;
      body.userData.rightLeg.rotation.x *= 0.82;
      body.userData.leftArm.rotation.x *= 0.82;
      body.userData.rightArm.rotation.x *= 0.82;
    }
    ring.scale.setScalar(1 + Math.sin(time * 3.5) * 0.05);
  }

  return { group, updateAnim };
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

function buildPalmTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * scale, 0.24 * scale, 4.4 * scale, 8),
    new THREE.MeshStandardMaterial({ color: 0x735238, roughness: 0.92 })
  );
  trunk.position.y = 2.2 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2a7530, roughness: 0.85, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.42 * scale, 2.6 * scale, 4), frondMat);
    frond.position.set(Math.cos(ang) * 0.92 * scale, 4.35 * scale, Math.sin(ang) * 0.92 * scale);
    frond.rotation.z = -Math.PI / 2.55;
    frond.rotation.y = -ang;
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

// Organic multi-sphere clustered foliage tree (jauh lebih realistis dari low-poly biasa!)
export function buildTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2 * scale, 0.36 * scale, 3.0 * scale, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.94 })
  );
  trunk.position.y = 1.5 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const darkLeaf = new THREE.MeshStandardMaterial({ color: 0x26632a, roughness: 0.88 });
  const midLeaf = new THREE.MeshStandardMaterial({ color: 0x347d34, roughness: 0.86 });
  const sunLeaf = new THREE.MeshStandardMaterial({ color: 0x489140, roughness: 0.84 });

  const puffs = [
    [0, 3.6, 0, 1.85, darkLeaf],
    [-0.95, 3.3, 0.65, 1.35, midLeaf],
    [1.0, 3.4, -0.55, 1.4, midLeaf],
    [0.35, 4.55, 0.35, 1.3, sunLeaf],
    [-0.5, 4.2, -0.65, 1.15, sunLeaf],
  ];
  puffs.forEach(([px, py, pz, r, mat]) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r * scale, 10, 8), mat);
    s.position.set(px * scale, py * scale, pz * scale);
    s.scale.set(1.1, 0.82, 1.05);
    s.castShadow = true;
    s.receiveShadow = true;
    g.add(s);
  });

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
function buildVillageHouse(w = 9, d = 7, roofColor = '#9a3b26') {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(w, 3.6, d),
    new THREE.MeshStandardMaterial({ color: 0xeae5dc, roughness: 0.88 })
  );
  wall.position.y = 1.8;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  const roof = createHippedRoof(w + 0.4, d + 0.4, 2.3, 0.7, new THREE.MeshStandardMaterial({
    map: createRoofTileTexture(roofColor, '#591e12'),
    roughness: 0.82,
  }));
  roof.position.y = 3.6;
  g.add(roof);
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
  // Air embung hijau zamrud-daun alami dengan riak lembut (realistis & sejuk)
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#6db36b');
  grad.addColorStop(0.5, '#7cc678');
  grad.addColorStop(1, '#5ca364');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(215, 245, 205, 0.22)' : 'rgba(55, 115, 65, 0.16)';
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

  // 1. PLAZA KERAMIK MOTIF KAYU COKLAT LUAS DI BARAT EMBUNG (terbuka bebas tanpa dinding/tiang memotong Pos SMP!)
  const woodPlaza = new THREE.Mesh(new THREE.BoxGeometry(30, 0.08, 28), woodTileMat);
  woodPlaza.position.set(-31, 0.04, -3);
  woodPlaza.receiveShadow = true;
  g.add(woodPlaza);

  // Undakan Duduk 2 Tingkat Keramik Kayu hanya di tepi LUAR BARAT (sisi Masjid & Menara) agar plaza tetap lega!
  const westTier1 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.52, 27), woodWallMat);
  westTier1.position.set(-46.2, 0.26, -3);
  westTier1.receiveShadow = true;
  g.add(westTier1);
  const westTier2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 27), woodWallMat);
  westTier2.position.set(-47.4, 0.5, -3);
  g.add(westTier2);

  // REPLIKA GERBANG BERSEJARAH ": KWEEKSCHOOL : MOEHAMMADIJAH" di dinding teras barat sisi Masjid (menghadap Timur ke Plaza, persis foto 17.24.31 (1)!)
  const kwGroup = new THREE.Group();
  kwGroup.position.set(-47.6, 0.9, -11.5);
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

  // TAMAN OLAHRAGA OUTDOOR (Alat Fitness Merah-Kuning) di sisi utara-timur plaza kayu (bebas dari tenda DP & Pos SMP!)
  const gymRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.35 });
  const gymYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.3 });
  const gymPad = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 2.4), woodWallMat);
  gymPad.position.set(-20.2, 0.18, -14.8);
  gymPad.receiveShadow = true;
  g.add(gymPad);
  [-22.2, -20.2, -18.2].forEach((gx, i) => {
    const eq = new THREE.Group();
    eq.position.set(gx, 0.36, -14.8);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.75, 8), i % 2 === 0 ? gymRedMat : gymYellowMat);
    pole.position.y = 0.88;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.1), i % 2 === 0 ? gymYellowMat : gymRedMat);
    bar.position.y = 1.55;
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.42), gymRedMat);
    pedal.position.y = 0.35;
    eq.add(pole, bar, pedal);
    g.add(eq);
  });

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

  // Tangga Beton Lebar + Talud Batu Kali di belakang Pos Pompa menuju Lapangan Olahraga (persis foto 17.24.22 & 17.24.26!)
  const taludBack = new THREE.Mesh(new THREE.BoxGeometry(26, 2.1, 1.6), riverStoneMat);
  taludBack.position.set(4.5, 1.05, -15.8);
  g.add(taludBack);
  for (let st = 0; st < 6; st++) {
    const stair = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.32, 0.48), concreteCapMat);
    stair.position.set(-16.8, 0.16 + st * 0.3, -13.2 - st * 0.42);
    g.add(stair);
  }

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

  // Pohon-pohon rindang hanya di tepi luar Plaza Kayu (sisi Masjid Barat & sudut Selatan, bebas dari Pos SMP!)
  [
    [-44.5, -14.5, 0.95],
    [-44.5, -4.5, 1.0],
    [-44.5, 5.5, 0.95],
    [-33.5, 8.8, 0.92],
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

  return {
    group: g,
    update(dt) {
      waterTex.offset.x = (waterTex.offset.x + dt * 0.022) % 1;
      waterTex.offset.y = (waterTex.offset.y + dt * 0.008) % 1;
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

export function buildCar(color = 0x3b82f6, isBus = false) {
  const g = new THREE.Group();
  const len = isBus ? 9.5 : 4.2;
  const wid = isBus ? 2.5 : 1.9;
  const hgt = isBus ? 2.6 : 1.15;

  // Glossy metallic automotive paint!
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(len, hgt, wid),
    new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.55 })
  );
  body.position.y = hgt / 2 + 0.35;
  body.castShadow = true;
  g.add(body);

  if (!isBus) {
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(len * 0.55, 0.75, wid * 0.86),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.7 })
    );
    cabin.position.set(-0.2, hgt + 0.62, 0);
    g.add(cabin);
  } else {
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(len * 0.88, 0.9, wid + 0.06),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.7 })
    );
    win.position.y = 2.05;
    g.add(win);
  }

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
  const animatedPlatoonUpdaters = [];
  const lampMaterials = [];
  const nightPointLights = [];
  const movingVehicles = [];

  // 1. Expansive Sedayu Rice-Field & Campus Terrain (no empty void!)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(540, 440),
    new THREE.MeshStandardMaterial({
      map: createSedayuTerrainTexture(1024),
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 2. PBR Asphalt Roads + Jl. Sembung & Jl. Soetarto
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
    // Jalan sekunder tenggara (selatan Parkir R4 menuju Jl. Sembung)
    { w: 76, d: 5.6, x: 72, z: 32 },
  ];
  roads.forEach((r) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.12, r.d), roadMat);
    m.position.set(r.x, 0.06, r.z);
    if (r.rotY) m.rotation.y = r.rotY;
    m.receiveShadow = true;
    scene.add(m);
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
    scene.add(m);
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
  scene.add(westAsramaLane);

  const asramaDApron = new THREE.Mesh(new THREE.BoxGeometry(24, 0.12, 20), westPavingMat);
  asramaDApron.position.set(-86, 0.06, 22);
  asramaDApron.receiveShadow = true;
  scene.add(asramaDApron);

  // Tan paved central plaza (Masjid, Pos SD, Pos SMP, Embung)
  const centralPlaza = new THREE.Mesh(
    new THREE.BoxGeometry(46, 0.1, 46),
    new THREE.MeshStandardMaterial({ color: 0xcab092, roughness: 0.85 })
  );
  centralPlaza.position.set(-22, 0.05, 48);
  centralPlaza.receiveShadow = true;
  scene.add(centralPlaza);

  // Campus perimeter concrete fence (Utara, Barat, Selatan, & Timur Jl. Sembung dgn bukaan Gerbang Utama)
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ac, roughness: 0.85 });
  [
    { w: 230, d: 0.6, x: -7, z: -74 },
    { w: 0.6, d: 152, x: -122, z: 2 },
    { w: 230, d: 0.6, x: -7, z: 77 },
    { w: 0.6, d: 64, x: 106.5, z: -42 },
    { w: 0.6, d: 65, x: 106.5, z: 44.5 },
  ].forEach((fw) => {
    const fMesh = new THREE.Mesh(new THREE.BoxGeometry(fw.w, 2.2, fw.d), fenceMat);
    fMesh.position.set(fw.x, 1.1, fw.z);
    fMesh.castShadow = true;
    scene.add(fMesh);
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
  sportCenterGate.position.set(-29, 0, -21.5);
  sportCenterGate.rotation.y = Math.PI;
  lapUpacara.add(sportCenterGate);

  const podiumBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.75, 7.5),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 })
  );
  podiumBase.position.set(13.8, 0.38, -8);
  podiumBase.castShadow = true;
  lapUpacara.add(podiumBase);

  const podiumCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.08, 6.8),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.9 })
  );
  podiumCarpet.position.set(13.8, 0.79, -8);
  lapUpacara.add(podiumCarpet);

  // Inspektur Upacara berdiri di atas podium merah menghadap Barat ke arah barisan
  const inspektur = createCadetMesh(0x1e293b, 0x0f172a, 0x1e293b, true);
  inspektur.position.set(13.8, 0.83, -8);
  inspektur.rotation.y = -Math.PI / 2;
  lapUpacara.add(inspektur);

  // 3 Pasukan Pengibar Bendera (Paskibra seragam putih-merah) bersiaga di dekat tiang bendera
  [-1.1, 0, 1.1].forEach((pz) => {
    const paskibra = createCadetMesh(0xf8fafc, 0xf8fafc, 0x1e293b, true);
    paskibra.position.set(11.6, 0.18, pz);
    paskibra.rotation.y = Math.PI / 2;
    lapUpacara.add(paskibra);
  });

  const flagPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.3, 0.6, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 })
  );
  flagPlinth.position.set(13.5, 0.3, 0);
  lapUpacara.add(flagPlinth);

  const flagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.16, 13.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.75, roughness: 0.2 })
  );
  flagPole.position.set(13.5, 6.8, 0);
  flagPole.castShadow = true;
  lapUpacara.add(flagPole);

  const flagGroup = new THREE.Group();
  flagGroup.position.set(13.5, 12.1, 0);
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

  tagZone(lapUpacara, 'lapangan_upacara');
  scene.add(lapUpacara);

  // 5. Area Penonton — 2 Tribun Beratap Putih Bersih (persis foto drone 23.51.21!)
  const spectatorGroup = new THREE.Group();
  [-10, 10].forEach((oz) => {
    const standGroup = new THREE.Group();
    standGroup.position.set(0, 0, 25 + oz);

    for (let step = 0; step < 3; step++) {
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.55 + step * 0.5, 16),
        new THREE.MeshStandardMaterial({ color: step % 2 === 0 ? 0x64748b : 0x475569, roughness: 0.8 })
      );
      tier.position.set(-1.4 + step * 1.4, (0.55 + step * 0.5) / 2, 0);
      tier.castShadow = true;
      tier.receiveShadow = true;
      standGroup.add(tier);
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

  const juryTentSd = buildTent(4.5, 4.5, 0xdc2626);
  juryTentSd.position.set(0, 0, -15.5);
  posSd.add(juryTentSd);
  tagZone(posSd, 'pos_sd');
  scene.add(posSd);

  // 7. Daerah Persiapan
  const dpGroup = new THREE.Group();
  dpGroup.position.set(-19, 0, 40);
  const dpPad = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.18, 12),
    new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.78 })
  );
  dpPad.position.y = 0.09;
  dpPad.receiveShadow = true;
  dpGroup.add(dpPad);

  [-4.5, 4.5].forEach((tx) => {
    const t = buildTent(5.2, 5.2, 0x7e22ce);
    t.position.set(tx, 0, 0);
    dpGroup.add(t);
  });
  tagZone(dpGroup, 'daerah_persiapan');
  scene.add(dpGroup);

  // 8. Pos SMP/MTs
  const posSmp = new THREE.Group();
  posSmp.position.set(-29, 0, 54);
  posSmp.rotation.y = -0.32;
  const smpCourt = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.22, 18),
    new THREE.MeshStandardMaterial({ map: createArenaTexture('#2563eb', '#1d4ed8', 'POS SMP/MTs'), roughness: 0.75 })
  );
  smpCourt.position.y = 0.11;
  smpCourt.receiveShadow = true;
  posSmp.add(smpCourt);

  const juryTentSmp = buildTent(4.5, 4.5, 0x1d4ed8);
  juryTentSmp.position.set(0, 0, -11.5);
  posSmp.add(juryTentSmp);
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

  const matham = buildMathamBuilding(lampMaterials);
  matham.position.set(14.2, 0, -22);
  toserba.add(matham);

  const mart1918 = build1918MartComplex(lampMaterials);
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

  for (let i = 0; i < 14; i++) {
    const bike = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.9, 1.8),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x1e293b : 0xb91c1c, roughness: 0.35, metalness: 0.5 })
    );
    bike.position.set(-14 + i * 2.1, 0.55, i % 2 === 0 ? -2 : 2);
    bike.castShadow = true;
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

  [-4.2, 1.8].forEach((bz) => {
    const barPost = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.35, 0.35), darkPoleMat);
    barPost.position.set(1.5, 0.68, bz + 2.1);
    gateGroup.add(barPost);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 4.2),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, metalness: 0.3 })
    );
    bar.position.set(1.5, 1.15, bz);
    gateGroup.add(bar);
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

  // 16. 3 Formasi Peleton PBB 3D Dinamis (Upacara Bendera, Lomba PBB Dasar SD, & Lomba Variasi Formasi SMP!)
  const platoonUpacara = buildMarchingPlatoon({
    x: 16,
    z: 25,
    rotationY: Math.PI / 2,
    topColor: 0x8b1224,
    bottomColor: 0xf8fafc,
    capColor: 0xc81e1e,
    zoneId: 'lapangan_upacara',
    mode: 'upacara',
  });
  scene.add(platoonUpacara.group);
  animatedPlatoonUpdaters.push(platoonUpacara.update);

  const platoonSd = buildMarchingPlatoon({
    x: -13,
    z: 19,
    rotationY: Math.PI,
    topColor: 0xdc2626,
    bottomColor: 0xffffff,
    capColor: 0xdc2626,
    zoneId: 'pos_sd',
    mode: 'lomba_sd',
  });
  scene.add(platoonSd.group);
  animatedPlatoonUpdaters.push(platoonSd.update);

  const platoonSmp = buildMarchingPlatoon({
    x: -29,
    z: 54,
    rotationY: Math.PI - 0.32,
    topColor: 0x1d4ed8,
    bottomColor: 0x0f172a,
    capColor: 0x1d4ed8,
    zoneId: 'pos_smp',
    mode: 'lomba_smp',
  });
  scene.add(platoonSmp.group);
  animatedPlatoonUpdaters.push(platoonSmp.update);

  // 17. Lush Organic Trees & Campus Street Lamps
  const treeCoords = [
    [-40, -52], [-34, -44], [34, -52], [44, -46], [56, -34], [68, -28], [86, -24],
    [44, 42], [58, 46], [76, 48], [90, 44], [34, 62], [-2, 68], [-22, 68],
    [-42, 68], [-76, 62], [-80, 32], [-66, 12], [-40, 12], [28, -4], [-28, -4],
    [52, -24], [64, -22], [78, -22], [92, -22],
  ];
  treeCoords.forEach(([tx, tz]) => {
    const t = buildTree(0.92 + (Math.abs(tx + tz) % 3) * 0.18);
    t.position.set(tx, 0, tz);
    scene.add(t);
  });

  const lampCoords = [
    [88, -7], [60, -7], [30, -7], [0, -7], [-30, -7],
    [32, 16], [32, 38], [32, 60], [-38, 32], [-44, 52],
  ];
  lampCoords.forEach(([lx, lz]) => {
    const { group, bulbMat } = buildStreetLamp();
    group.position.set(lx, 0, lz);
    scene.add(group);
    lampMaterials.push(bulbMat);
  });

  // 18. Moving glossy campus vehicles
  const shuttle = buildCar(0xf8fafc, false);
  shuttle.position.set(45, 0.14, -2);
  scene.add(shuttle);
  movingVehicles.push({ mesh: shuttle, minX: -48, maxX: 96, speed: 9.5, dir: -1 });

  return {
    setVisibleFloor: basecamp.setVisibleFloor,
    lampMaterials,
    nightPointLights,
    update(time, dt) {
      animatedPlatoonUpdaters.forEach((fn) => fn(time));
      embungCtrl.update(dt);
      flagGroup.rotation.y = Math.sin(time * 3.8) * 0.18;
      movingVehicles.forEach((v) => {
        v.mesh.position.x += v.speed * v.dir * dt;
        if (v.mesh.position.x < v.minX) {
          v.dir = 1;
          v.mesh.rotation.y = 0;
          v.mesh.position.z = 0.5;
        } else if (v.mesh.position.x > v.maxX) {
          v.dir = -1;
          v.mesh.rotation.y = Math.PI;
          v.mesh.position.z = -3.8;
        }
      });
    },
  };
}
