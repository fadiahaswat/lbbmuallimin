import React from 'react';

const TEXT_SHADOW = '0 2px 10px rgba(0,0,0,0.65)';

// ============================================================================
// RADAR BUNDAR RINGAN (berputar mengikuti kamera, pemain di tengah)
// ============================================================================

const ROADS = [
  { w: 185, d: 8.6, x: 18, z: -2 },
  { w: 7.4, d: 82, x: 35, z: 32 },
  { w: 6.5, d: 78, x: -68, z: 18, rot: -16 },
  { w: 9.8, d: 280, x: 112, z: 5 },
  { w: 320, d: 8.8, x: 0, z: 82 },
  { w: 5.4, d: 62, x: 32, z: -34 },
  { w: 64, d: 5.2, x: 0, z: -64 },
  { w: 76, d: 5.6, x: 72, z: 32 },
];

export function GtaRadar({ x = 0, z = 0, yaw = 0, camYaw = 0, zones = [], size = 148 }) {
  const camDeg = (camYaw * 180) / Math.PI;
  const playerDeg = 180 - (yaw * 180) / Math.PI + camDeg;
  const scale = 1.12;
  const nx = 44 * Math.sin(camYaw);
  const ny = -44 * Math.cos(camYaw);

  return (
    <div
      className="relative rounded-full overflow-hidden select-none"
      style={{
        width: size,
        height: size,
        border: '2.5px solid rgba(255,255,255,0.85)',
        boxShadow: '0 6px 20px rgba(0,0,0,0.5), inset 0 0 18px rgba(0,0,0,0.5)',
        background: '#243a2c',
      }}
    >
      <svg viewBox="-50 -50 100 100" className="w-full h-full block">
        <defs>
          <clipPath id="gta-radar-clip">
            <circle r="50" />
          </clipPath>
        </defs>
        <g clipPath="url(#gta-radar-clip)">
          <g transform={`rotate(${camDeg}) scale(${scale}) translate(${-x} ${-z})`}>
            <rect x="-260" y="-200" width="520" height="420" fill="#31503a" />

            {/* Jalan */}
            {ROADS.map((r, i) => (
              <rect
                key={i}
                x={r.x - r.w / 2}
                y={r.z - r.d / 2}
                width={r.w}
                height={r.d}
                fill="#8b93a1"
                transform={r.rot ? `rotate(${r.rot} ${r.x} ${r.z})` : undefined}
              />
            ))}

            {/* Embung */}
            <rect x="-14" y="56.5" width="40" height="11" rx="4" fill="#3a8a86" />
            <rect x="-22" y="51.5" width="56" height="21" rx="6" fill="none" stroke="#b9b2a4" strokeWidth="1.4" />

            {/* Lapangan upacara */}
            <rect x="4" y="4" width="24" height="42" fill="#4ade80" opacity="0.9" />
            {/* Pos SD (lapangan basket) */}
            <rect x="-20.5" y="6" width="15" height="26" fill="#2d9364" stroke="#c2463d" strokeWidth="1.2" />

            {/* Gedung M (bentuk E) */}
            <g fill="#b7c0cc">
              <rect x="-26" y="-58" width="52" height="11" />
              <rect x="-26" y="-47" width="9.2" height="34.5" />
              <rect x="-4.6" y="-47" width="9.2" height="34.5" />
              <rect x="16.8" y="-47" width="9.2" height="34.5" />
            </g>

            {/* Masjid */}
            <rect x="-67" y="37" width="22" height="22" fill="#e5e9ef" transform="rotate(-8 -56 48)" />

            {/* 1918 Mart & Math'am */}
            <rect x="-57.5" y="-39.5" width="9.4" height="22" fill="#e2e8f0" />
            <rect x="-43.5" y="-51.5" width="13.8" height="23.5" fill="#94a3b8" />

            {/* Asrama A, B, C, D & Rumah Pamong */}
            <g fill="#c7ced8">
              <rect x="-94" y="-60" width="36" height="12" />
              <rect x="-86" y="-37" width="12" height="38" transform="rotate(-17 -80 -18)" />
              <rect x="-114" y="-61" width="11.5" height="34" />
              <rect x="-112" y="-19" width="9" height="8" />
              <rect x="-114" y="0" width="11.8" height="36" />
            </g>

            {/* Blip zona */}
            {zones.map((zn) => (
              <circle
                key={zn.id}
                cx={zn.position.x}
                cy={zn.position.z}
                r="2.4"
                fill={zn.accentColor}
                stroke="#0b0f14"
                strokeWidth="0.9"
              />
            ))}
          </g>

          {/* Penanda Utara */}
          <g>
            <circle cx={nx} cy={ny} r="5.2" fill="#dc2626" stroke="#fff" strokeWidth="0.9" />
            <text x={nx} y={ny + 2.4} textAnchor="middle" fontSize="6.6" fontWeight="900" fill="#fff">N</text>
          </g>

          {/* Panah pemain */}
          <g transform={`rotate(${playerDeg})`}>
            <polygon points="0,-5.5 4.2,4.4 0,2 -4.2,4.4" fill="#f8fafc" stroke="#0b0f14" strokeWidth="1.1" />
          </g>
        </g>
      </svg>
    </div>
  );
}

// ============================================================================
// PANEL JAM & PROGRESS ZONA (kanan atas)
// ============================================================================

export function GtaClock({ clock = '17:50', label = 'Senja', visited = 0, total = 13 }) {
  return (
    <div className="text-right select-none pointer-events-none" style={{ textShadow: TEXT_SHADOW }}>
      <div className="text-2xl sm:text-4xl font-black italic tracking-tight text-white leading-none">{clock}</div>
      <div className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.24em] sm:tracking-[0.28em] text-amber-300 mt-0.5 sm:mt-1">{label}</div>
      <div className="mt-1 sm:mt-2 flex items-center justify-end gap-1.5 sm:gap-2">
        <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-white/80">Zona</span>
        <div className="w-14 sm:w-24 h-1.5 rounded-full bg-white/25 overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.min(100, (visited / total) * 100)}%`,
              background: 'linear-gradient(90deg,#fbbf24,#f97316)',
              transition: 'width 0.5s ease',
            }}
          />
        </div>
        <span className="text-[10px] sm:text-[11px] font-black text-white tabular-nums">{visited}/{total}</span>
      </div>
    </div>
  );
}

// ============================================================================
// TOAST NAMA LOKASI (muncul saat masuk zona baru)
// ============================================================================

export function GtaZoneToast({ toast }) {
  if (!toast) return null;
  return (
    <div key={toast.key} className="pointer-events-none select-none" style={{ animation: 'gtaToast 3.8s ease forwards' }}>
      <style>{`
        @keyframes gtaToast {
          0% { opacity: 0; transform: translateY(12px); }
          12% { opacity: 1; transform: translateY(0); }
          82% { opacity: 1; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-6px); }
        }
      `}</style>
      <div className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-300" style={{ textShadow: TEXT_SHADOW }}>
        {toast.badge}
      </div>
      <div className="text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-white leading-tight" style={{ textShadow: TEXT_SHADOW }}>
        {toast.name}
      </div>
      <div className="mt-1 h-[3px] w-36 rounded-full" style={{ background: 'linear-gradient(90deg,#f59e0b,#fbbf24,transparent)' }} />
    </div>
  );
}

// ============================================================================
// PETUNJUK KONTROL RINGKAS
// ============================================================================

export function GtaControlsHint() {
  const rows = [
    ['WASD', 'Jalan'],
    ['Shift', 'Lari'],
    ['Spasi', 'Loncat'],
    ['Drag', 'Putar kamera'],
    ['M', 'Peta besar'],
  ];
  return (
    <div className="select-none pointer-events-none space-y-1" style={{ textShadow: TEXT_SHADOW }}>
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center justify-end gap-2">
          <span className="text-[11px] font-bold text-white/85">{v}</span>
          <span className="min-w-[46px] text-center px-1.5 py-0.5 rounded-sm bg-white/90 text-slate-900 text-[10px] font-black">{k}</span>
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// LAYAR JUDUL RINGKAS & SINEMATIK
// ============================================================================

export function GtaIntro({ leaving, onStart }) {
  return (
    <div
      className="fixed inset-0 z-40 select-none"
      style={{ opacity: leaving ? 0 : 1, transition: 'opacity 0.75s ease', pointerEvents: leaving ? 'none' : 'auto' }}
      onClick={onStart}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0.08) 25%, rgba(0,0,0,0.52) 100%)',
        }}
      />

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
        <div className="text-[11px] sm:text-xs font-black uppercase tracking-[0.45em] text-amber-200/95" style={{ textShadow: TEXT_SHADOW }}>
          Sedayu · Bantul · Yogyakarta
        </div>
        <h1
          className="mt-3 font-black italic uppercase leading-[0.94] text-4xl sm:text-6xl md:text-7xl text-white"
          style={{ filter: 'drop-shadow(0 6px 20px rgba(0,0,0,0.65))' }}
        >
          Kampus Terpadu
          <br />
          <span className="text-amber-300">Mu&apos;allimin</span>
        </h1>
        <div className="mt-4 text-sm sm:text-base font-semibold text-white/90" style={{ textShadow: TEXT_SHADOW }}>
          Peta 3D Interaktif · LBB Mu&apos;allimin 2027
        </div>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onStart?.(); }}
          className="mt-8 px-8 py-3 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-black uppercase tracking-[0.22em] shadow-2xl cursor-pointer active:scale-95 transition"
        >
          Mulai Jelajah
        </button>
      </div>
    </div>
  );
}
