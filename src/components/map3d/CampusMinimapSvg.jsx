import React from 'react';
import { worldToMinimap } from '../../data/campus3dData.js';

export default function CampusMinimapSvg({
  playerPos = { x: 34, z: -2, yaw: 0 },
  activeZoneId = null,
  onSelectZone,
  compact = false,
}) {
  const { mx, my } = worldToMinimap(playerPos.x, playerPos.z);
  const arrowDeg = ((-playerPos.yaw * 180) / Math.PI) + 180;

  const zoneStyle = (id, fill) => ({
    fill,
    stroke: activeZoneId === id ? '#facc15' : 'rgba(255,255,255,0.65)',
    strokeWidth: activeZoneId === id ? 2.4 : 0.9,
    cursor: 'pointer',
    transition: 'opacity 150ms ease',
  });

  return (
    <div
      className={`rounded-2xl bg-slate-950/82 backdrop-blur-md border border-white/15 shadow-2xl overflow-hidden select-none ${
        compact ? 'w-[min(88vw,340px,58vh)]' : 'w-56 sm:w-64'
      }`}
    >
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/5 border-b border-white/10">
        <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
          Denah Kampus
        </span>
        <span className="text-[9px] font-bold text-slate-400">U ↑ · Klik Zona</span>
      </div>

      <div className="p-1.5">
        <svg viewBox="0 0 240 180" className="w-full h-auto block rounded-lg bg-[#233327]">
          {/* Roads */}
          <rect x="34" y="84" width="196" height="8" fill="#3b4554" rx="1" />
          <rect x="153" y="88" width="7" height="82" fill="#3b4554" rx="1" />
          <rect x="58" y="161" width="144" height="6" fill="#3b4554" rx="1" />

          {/* Embung Persegi Panjang Selatan */}
          <rect x="106" y="145" width="40" height="12" rx="4" fill="#1e5c5a" stroke="#cbd5e1" strokeWidth="1" />

          {/* Asrama Santri (4 Blok Barat — Steril) */}
          <g role="button" onClick={() => onSelectZone?.('asrama')}>
            <title>Area Asrama Santri (4 Blok — Zona Terlarang)</title>
            <rect x="6" y="29" width="11" height="34" rx="1.5" style={zoneStyle('asrama', '#991b1b')} />
            <rect x="6" y="90" width="11" height="36" rx="1.5" style={zoneStyle('asrama', '#991b1b')} />
            <rect x="26" y="30" width="36" height="12" rx="1.5" style={zoneStyle('asrama', '#991b1b')} />
            <rect
              x="34"
              y="54"
              width="12"
              height="38"
              rx="1.5"
              transform="rotate(17 40 73)"
              style={zoneStyle('asrama', '#991b1b')}
            />
          </g>

          {/* Toko Serba Ada (Pink) */}
          <g role="button" onClick={() => onSelectZone?.('toserba')}>
            <title>Toko Serba Ada (Mini Market)</title>
            <rect x="61" y="60" width="16" height="24" rx="2" style={zoneStyle('toserba', '#ec4899')} />
          </g>

          {/* Gedung Basecamp 4 Lantai (E-shape Hijau) */}
          <g role="button" onClick={() => onSelectZone?.('basecamp')}>
            <title>Tempat Transit Peserta (Basecamp 4 Lantai)</title>
            <path
              d="M94 32 H138 V43 H124 V77 H116 V43 H103 V77 H94 Z"
              style={zoneStyle('basecamp', '#166534')}
            />
          </g>

          {/* Pusat Informasi (Sayap Timur Oranye) */}
          <g role="button" onClick={() => onSelectZone?.('pusat_informasi')}>
            <title>Pusat Informasi &amp; Daftar Ulang</title>
            <rect x="137" y="42" width="10" height="35" rx="1.5" style={zoneStyle('pusat_informasi', '#f97316')} />
          </g>

          {/* Parkir Roda 2 (Kuning) */}
          <g role="button" onClick={() => onSelectZone?.('parkir_r2')}>
            <title>Parkir Roda 2</title>
            <rect x="176" y="75" width="36" height="10" rx="1.5" style={zoneStyle('parkir_r2', '#eab308')} />
          </g>

          {/* Parkir Roda 4 (Cokelat) */}
          <g role="button" onClick={() => onSelectZone?.('parkir_r4')}>
            <title>Parkir Roda 4 (Mobil &amp; Bus)</title>
            <rect x="167" y="97" width="46" height="24" rx="3" style={zoneStyle('parkir_r4', '#92400e')} />
          </g>

          {/* Pos Satpam & Gerbang */}
          <g role="button" onClick={() => onSelectZone?.('pos_satpam')}>
            <title>Gerbang Utama &amp; Pos Satpam</title>
            <rect x="216" y="94" width="9" height="11" rx="1.5" style={zoneStyle('pos_satpam', '#1e293b')} />
          </g>

          {/* Lapangan Upacara (Hijau Terang) */}
          <g role="button" onClick={() => onSelectZone?.('lapangan_upacara')}>
            <title>Lapangan Upacara</title>
            <rect x="124" y="94" width="24" height="42" rx="2" style={zoneStyle('lapangan_upacara', '#22c55e')} />
          </g>

          {/* Area Penonton (Abu-abu) */}
          <g role="button" onClick={() => onSelectZone?.('area_penonton')}>
            <title>Area Penonton</title>
            <rect x="117" y="97" width="5" height="36" rx="1" style={zoneStyle('area_penonton', '#94a3b8')} />
          </g>

          {/* Pos SD/MI (Merah) */}
          <g role="button" onClick={() => onSelectZone?.('pos_sd')}>
            <title>Pos SD/MI (Arena Lomba SD)</title>
            <rect x="100" y="96" width="15" height="26" rx="1.5" style={zoneStyle('pos_sd', '#dc2626')} />
          </g>

          {/* Daerah Persiapan (Ungu) */}
          <g role="button" onClick={() => onSelectZone?.('daerah_persiapan')}>
            <title>Daerah Persiapan</title>
            <rect x="93" y="124" width="16" height="12" rx="1.5" style={zoneStyle('daerah_persiapan', '#9333ea')} />
          </g>

          {/* Pos SMP/MTs (Biru) */}
          <g role="button" onClick={() => onSelectZone?.('pos_smp')}>
            <title>Pos SMP/MTs (Arena Lomba SMP)</title>
            <rect
              x="82"
              y="135"
              width="18"
              height="18"
              rx="1.5"
              transform="rotate(18 91 144)"
              style={zoneStyle('pos_smp', '#2563eb')}
            />
          </g>

          {/* Masjid Hajah Yuliana (Teal) */}
          <g role="button" onClick={() => onSelectZone?.('masjid')}>
            <title>Masjid Hajah Yuliana</title>
            <rect
              x="50"
              y="126"
              width="24"
              height="24"
              rx="2"
              transform="rotate(22 62 138)"
              style={zoneStyle('masjid', '#0d9488')}
            />
          </g>

          {/* Gate labels */}
          <text x="228" y="83" fill="#fde047" fontSize="5.5" fontWeight="bold" textAnchor="end">
            MASUK
          </text>
          <text x="228" y="114" fill="#cbd5e1" fontSize="5.5" fontWeight="bold" textAnchor="end">
            KELUAR
          </text>

          {/* Avatar Player Arrow */}
          <g transform={`translate(${mx} ${my}) rotate(${arrowDeg})`}>
            <circle r="6" fill="rgba(250, 204, 21, 0.28)" />
            <polygon points="0,-5.5 4.2,4.5 0,2.2 -4.2,4.5" fill="#facc15" stroke="#0f172a" strokeWidth="1" />
          </g>
        </svg>
      </div>
    </div>
  );
}
