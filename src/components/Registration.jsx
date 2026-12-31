import React, { useState } from 'react';
import { GlassBadge, GlassButton, GlassCard, GlassTabs } from '@/components/liquid-glass';
import { appPrompt } from '../utils/appDialog.js';
import {
  AlertCircle,
  Users,
  CheckCircle2,
  Wallet,
  Copy,
  Check,
  FileUp,
  ListChecks,
  School,
  GraduationCap,
  Clock,
  CalendarDays,
  MapPin,
  ArrowRight,
  FileCheck2,
  ShieldAlert,
} from 'lucide-react';
import { COMPETITION, PAYMENT, CLIPBOARD } from '../config.js';
import { useCompetition } from '../context/CompetitionContext.jsx';
import { displayRegistrationCapacity } from '../context/competitionHelpers.js';
import CountdownTimer from './CountdownTimer.jsx';
import RegisteredSchoolsShowcase from './RegisteredSchoolsShowcase.jsx';

const TABS = [
  { id: 'payment', label: 'Biaya & Pembayaran', mobileLabel: 'Biaya', icon: Wallet },
  { id: 'steps', label: 'Alur 5 Langkah', mobileLabel: 'Alur', icon: ListChecks },
  { id: 'docs', label: 'Syarat & Berkas', mobileLabel: 'Berkas', icon: FileUp },
];

const STEPS = [
  {
    num: '01',
    title: 'Buka Formulir',
    desc: 'Klik "Buka Formulir Pendaftaran" untuk memulai registrasi daring.',
  },
  {
    num: '02',
    title: 'Data Sekolah & Akun',
    desc: 'Pilih jenjang (SD/SMP), isi email Gmail aktif, biodata, & logo sekolah.',
  },
  {
    num: '03',
    title: 'Danton & Official',
    desc: 'Lengkapi data Danton + Kartu Pelajar, nama Official, & WhatsApp aktif.',
  },
  {
    num: '04',
    title: 'Transfer & Pakta',
    desc: 'Unggah bukti transfer (kode unik 108) & tanda tangan Pakta Integritas.',
  },
  {
    num: '05',
    title: 'Verifikasi & Dashboard',
    desc: 'Terima Kode Registrasi. Setelah diverifikasi (≤24 jam), lengkapi roster di Dashboard.',
  },
];

const DIGITAL_DOCS = [
  {
    name: 'Surat Rekomendasi Kepala Sekolah',
    note: 'Asli bertanda tangan & stempel basah',
    spec: 'PDF / JPG · Maks 2 MB',
  },
  {
    name: 'Bukti Transfer Biaya Pendaftaran',
    note: 'Struk ATM / m-banking jelas dengan kode unik 108',
    spec: 'JPG / PNG · Maks 2 MB',
  },
  {
    name: 'Kartu Pelajar Komandan (Danton)',
    note: 'Dapat diganti KIA atau Surat Keterangan Sekolah',
    spec: 'Foto / PDF · Maks 3 MB',
  },
  {
    name: 'Logo Sekolah / Peleton',
    note: 'Resolusi tinggi untuk piagam, ID card & backdrop',
    spec: 'PNG Transparan · HD',
  },
  {
    name: 'Pasfoto 3×4 Personel (25 Anggota)',
    note: 'Latar MERAH (SD/MI) / BIRU (SMP/MTs) · Diinput di Dashboard sebelum TM',
    spec: 'Foto 3×4 · Maks 2 MB',
  },
];

export default function Registration() {
  const {
    openModal,
    teams,
    settings,
    canAccessRegistration,
    setActiveView,
  } = useCompetition();

  const [activeTab, setActiveTab] = useState('payment');
  const [platoonCalc, setPlatoonCalc] = useState(1);
  const [copied, setCopied] = useState(false);

  // Perhitungan kuota & slot tersisa realtime (abaikan tim yang ditolak / rejected)
  const { SD: totalTargetSD, SMP: totalTargetSMP, countSD: registeredSD, countSMP: registeredSMP } = displayRegistrationCapacity(settings, teams);
  const remainingSD = Math.max(0, totalTargetSD - registeredSD);
  const remainingSMP = Math.max(0, totalTargetSMP - registeredSMP);
  const totalRemaining = remainingSD + remainingSMP;

  const isQuotaFull = totalRemaining <= 0;
  const isRegOpenMaster = settings?.registrationOpen !== false;
  const isRegistrationAvailable = isRegOpenMaster && !isQuotaFull && canAccessRegistration;

  function triggerCopied() {
    setCopied(true);
    setTimeout(() => setCopied(false), CLIPBOARD.RESET_DELAY_MS);
  }

  function handleCopyAccount() {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard
        .writeText(PAYMENT.ACCOUNT_NUMBER)
        .then(() => triggerCopied())
        .catch(() => fallbackCopy());
    } else {
      fallbackCopy();
    }
  }

  function fallbackCopy() {
    try {
      const el = document.createElement('textarea');
      el.value = PAYMENT.ACCOUNT_NUMBER;
      el.setAttribute('readonly', '');
      el.style.position = 'absolute';
      el.style.left = '-9999px';
      document.body.appendChild(el);
      el.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(el);
      if (successful) {
        triggerCopied();
      } else {
        appPrompt('Silakan salin nomor rekening berikut:', PAYMENT.ACCOUNT_NUMBER, {
          title: 'Salin Nomor Rekening',
          confirmText: 'Tutup',
          readOnly: true,
        });
      }
    } catch {
      appPrompt('Silakan salin nomor rekening berikut:', PAYMENT.ACCOUNT_NUMBER, {
        title: 'Salin Nomor Rekening',
        confirmText: 'Tutup',
        readOnly: true,
      });
    }
  }

  const calculatedAmount = platoonCalc === 2 ? '800.108' : PAYMENT.FEE_DISPLAY || '400.108';

  if (!isRegOpenMaster) {
    const dates = settings?.eventDates || {};
    const venue = (dates.technicalMeetingVenue || 'Aula Kampus Induk Madrasah Mu’allimin Muhammadiyah Yogyakarta, Jalan Letjen S. Parman No. 68, Wirobrajan, Kota Yogyakarta').split(',');
    const venueName = venue.shift();
    const venueAddress = venue.join(',').trim();

    return (
      <section id="registration" className="relative py-14 lg:py-24 overflow-hidden bg-slate-950 text-white border-t border-slate-900 font-sans">
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top_left,rgba(153,27,27,0.18),transparent_55%)]" />
        <div className="container relative mx-auto max-w-5xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-linear-to-br from-[#1c1018] via-slate-900 to-slate-950 shadow-2xl">
            <div className="h-1 bg-linear-to-r from-red-800 via-amber-400 to-red-800" />
            <div className="p-5 sm:p-8 lg:p-10">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-5 sm:mb-7">
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-[10px] sm:text-xs font-black uppercase tracking-[0.12em] text-amber-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" /> Pendaftaran ditutup
                </span>
                <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-slate-400">Agenda berikutnya</span>
              </div>
              <div className="grid gap-6 lg:grid-cols-2 lg:gap-10 items-start">
                <div>
                  <h2 className="font-black text-[clamp(1.7rem,5vw,2.75rem)] leading-[1.08] tracking-tight">Sampai jumpa pada <span className="text-amber-300">Technical Meeting!</span></h2>
                  <p className="mt-3 max-w-md text-sm sm:text-base leading-relaxed text-slate-300">Terima kasih atas antusiasme seluruh peserta LBB Mu’allimin 2027. Pendaftaran telah ditutup tanpa penambahan kuota.</p>
                  <div aria-label="Peserta Hari-H" className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-lg bg-white/10 px-3 py-2">SD/MI {registeredSD}/{totalTargetSD}</span>
                    <span className="rounded-lg bg-white/10 px-3 py-2">SMP/MTs {registeredSMP}/{totalTargetSMP}</span>
                    <span className="rounded-lg bg-white/10 px-3 py-2">Total {registeredSD + registeredSMP}/{totalTargetSD + totalTargetSMP}</span>
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-4 sm:px-5">
                  <div className="flex gap-3 py-3.5 items-start border-b border-white/10">
                    <CalendarDays className="w-5 h-5 shrink-0 text-amber-300 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Tanggal</span>
                      <p className="mt-0.5 text-sm sm:text-base font-extrabold">{dates.technicalMeetingFullDate || dates.technicalMeetingDate || 'Senin, 11 Januari 2027'}</p>
                    </div>
                  </div>
                  <div className="flex gap-3 py-3.5 items-start border-b border-white/10">
                    <Clock className="w-5 h-5 shrink-0 text-amber-300 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Waktu</span>
                      <p className="mt-0.5 text-sm font-extrabold">{dates.technicalMeetingTime || 'Bakda Zuhur (jam pasti menyusul)'}</p>
                      <p className="mt-1 text-xs text-slate-400">Jam registrasi &amp; sesi rinci menyusul.</p>
                    </div>
                  </div>
                  <div className="flex gap-3 py-3.5 items-start">
                    <MapPin className="w-5 h-5 shrink-0 text-amber-300 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Lokasi sebelumnya (konfirmasi menyusul)</span>
                      <p className="mt-0.5 text-sm font-bold leading-snug">{venueName}</p>
                      {venueAddress && <p className="mt-1 text-xs text-slate-400 leading-relaxed">{venueAddress}</p>}
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex gap-2.5 items-start">
                  <FileCheck2 className="w-5 h-5 shrink-0 text-amber-300 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold">Persiapan Technical Meeting</p>
                    <p className="text-sm leading-relaxed text-slate-300 mt-1">Lengkapi data personel dan berkas digital paling lambat <strong className="text-amber-300">10 Januari 2027, 23.59 WIB.</strong></p>
                    <p className="text-sm leading-relaxed text-slate-300 mt-2">Maksimal 2 perwakilan per sekolah, termasuk sekolah dengan 2 peleton. Bawa dua dokumen fisik asli:</p>
                    <ol className="list-decimal pl-5 mt-2 space-y-1 text-sm text-slate-300">
                      <li>Surat Tugas/Rekomendasi Kepala Sekolah berstempel basah, dengan daftar personel dan pendamping.</li>
                      <li>Pakta Integritas bertanda tangan basah Official.</li>
                    </ol>
                  </div>
                </div>
                <div className="flex flex-col gap-2 shrink-0">
                  <GlassButton type="button" size="lg" material="tinted" onClick={() => openModal('auth', { tab: 'login' })} className="w-full sm:w-auto bg-amber-400 text-slate-950 font-black" icon={<ArrowRight />} iconPosition="end">Masuk Portal Peserta</GlassButton>
                  <button type="button" onClick={() => setActiveView('rundown')} className="py-2 text-sm font-semibold text-amber-300 hover:text-amber-100">Lihat Rundown Kegiatan</button>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-8"><RegisteredSchoolsShowcase variant="grid" /></div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="registration"
      className="py-20 lg:py-28 bg-slate-950 relative overflow-hidden font-sans border-t border-slate-900 text-white"
    >
      {/* Subtle Background Lighting */}
      <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.04)_1px,transparent_1px)] bg-size-[24px_24px] opacity-40 pointer-events-none" />
      <div className="absolute top-1/4 -left-24 w-96 h-96 bg-red-600/10 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-24 w-96 h-96 bg-amber-500/10 rounded-full blur-[130px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 relative z-10 max-w-5xl">
        {/* ========================================================
            1. SECTION HEADER
            ======================================================== */}
        <div className="mb-10 sm:mb-12 text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/6 border border-white/10 text-slate-300 text-xs font-semibold uppercase tracking-wider mb-4">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>Juknis &amp; Administrasi 2027</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-tight leading-tight text-white">
            Informasi <span className="text-amber-400">Pendaftaran</span>
          </h2>
          <div className="w-16 h-1 bg-red-700 mx-auto mt-4 rounded-full" />
          <p className="text-slate-400 text-sm sm:text-base mt-4 leading-relaxed">
            Pantau kuota peleton secara langsung, cek nominal pembayaran, dan lengkapi persyaratan pendaftaran dalam satu tempat.
          </p>
        </div>

        {/* ========================================================
            2. LIVE QUOTA & COUNTDOWN HUB
            ======================================================== */}
        <div className="mb-10">
          <div className="bg-slate-900/80 border border-white/10 rounded-3xl shadow-2xl p-6 sm:p-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left: Countdown */}
              <div className="lg:col-span-5 flex flex-col justify-center items-center lg:border-r lg:border-white/10 lg:pr-8">
                <CountdownTimer />
              </div>

              {/* Right: Live Quota */}
              {(() => {
                const totalQuota = totalTargetSD + totalTargetSMP;
                const pctSD = Math.min(100, Math.round((registeredSD / Math.max(1, totalTargetSD)) * 100));
                const pctSMP = Math.min(100, Math.round((registeredSMP / Math.max(1, totalTargetSMP)) * 100));
                const isSDFull = remainingSD <= 0;
                const isSMPFull = remainingSMP <= 0;
                const isLowTotal = totalRemaining > 0 && totalRemaining <= 10;

                const quotaCards = [
                  {
                    key: 'SD',
                    label: 'SD / MI',
                    Icon: School,
                    remaining: remainingSD,
                    registered: registeredSD,
                    target: totalTargetSD,
                    pct: pctSD,
                    isFull: isSDFull,
                    isLow: !isSDFull && remainingSD <= 5,
                    iconWrap: 'bg-red-500/15 border-red-500/30 text-red-400',
                    barClass: 'bg-linear-to-r from-red-600 via-red-500 to-amber-400',
                  },
                  {
                    key: 'SMP',
                    label: 'SMP / MTs',
                    Icon: GraduationCap,
                    remaining: remainingSMP,
                    registered: registeredSMP,
                    target: totalTargetSMP,
                    pct: pctSMP,
                    isFull: isSMPFull,
                    isLow: !isSMPFull && remainingSMP <= 5,
                    iconWrap: 'bg-blue-500/15 border-blue-500/30 text-blue-400',
                    barClass: 'bg-linear-to-r from-blue-600 via-blue-500 to-sky-400',
                  },
                ];

                return (
                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                          Slot Kuota Peleton
                        </span>
                        <span className="text-[11px] text-slate-500">
                          · {registeredSD + registeredSMP}/{totalQuota} terisi
                        </span>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full border ${
                          isQuotaFull
                            ? 'bg-red-500/15 border-red-500/35 text-red-300'
                            : isLowTotal
                              ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                              : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        }`}
                      >
                        {!isQuotaFull && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                              isLowTotal ? 'bg-amber-400' : 'bg-emerald-400'
                            }`}
                          />
                        )}
                        <span>
                          {isQuotaFull ? 'Kuota Penuh' : `Sisa ${totalRemaining} Slot`}
                        </span>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {quotaCards.map(card => {
                        const CardIcon = card.Icon;
                        return (
                          <div
                            key={card.key}
                            className={`p-4 rounded-2xl border ${
                              card.isFull
                                ? 'bg-white/2 border-white/6'
                                : 'bg-white/4 border-white/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <div className="flex items-center gap-2">
                                <div
                                  className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                                    card.isFull
                                      ? 'bg-white/4 border-white/10 text-slate-500'
                                      : card.iconWrap
                                  }`}
                                >
                                  <CardIcon className="w-3.5 h-3.5" />
                                </div>
                                <span
                                  className={`text-xs font-extrabold uppercase ${
                                    card.isFull ? 'text-slate-400' : 'text-white'
                                  }`}
                                >
                                  {card.label}
                                </span>
                              </div>

                              {card.isFull ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                  Penuh
                                </span>
                              ) : (
                                <span
                                  className={`text-[10px] font-bold ${
                                    card.isLow ? 'text-amber-300' : 'text-emerald-300'
                                  }`}
                                >
                                  {card.isLow ? 'Hampir Penuh' : 'Tersedia'}
                                </span>
                              )}
                            </div>

                            <div className="flex items-baseline justify-between gap-2 mb-2.5">
                              {card.isFull ? (
                                <span className="text-xl font-black text-slate-400">
                                  Kuota Penuh
                                </span>
                              ) : (
                                <div className="flex items-baseline gap-1.5">
                                  <span className="font-mono text-3xl font-black text-white leading-none tabular-nums">
                                    {card.remaining}
                                  </span>
                                  <span className="text-[11px] text-slate-400">slot tersisa</span>
                                </div>
                              )}
                              <span className="font-mono text-xs font-bold text-slate-300 tabular-nums">
                                {card.registered}/{card.target}
                              </span>
                            </div>

                            <div className="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-700 ${
                                  card.isFull ? 'bg-slate-600' : card.barClass
                                }`}
                                style={{ width: `${card.pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {((isSMPFull && !isSDFull) || (isSDFull && !isSMPFull)) && (
                      <p className="text-[11px] text-amber-200/90 flex items-center gap-2 pt-0.5">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>
                          {isSMPFull
                            ? `Kuota SMP/MTs penuh. Pendaftaran masih dibuka untuk SD/MI (${remainingSD} slot tersisa).`
                            : `Kuota SD/MI penuh. Pendaftaran masih dibuka untuk SMP/MTs (${remainingSMP} slot tersisa).`}
                        </span>
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        {/* ========================================================
            3. REGISTERED SCHOOLS LOGO STRIP
            ======================================================== */}
        <RegisteredSchoolsShowcase variant="grid" />

        {/* ========================================================
            4. UNIFIED CLEAN TABBED REGISTRATION HUB
            ======================================================== */}
        <div className="rounded-3xl bg-slate-900/80 border border-white/10 shadow-2xl overflow-hidden">
          {/* Top Accent Line */}
          <div className="h-1 w-full bg-linear-to-r from-red-700 via-amber-400 to-red-700" />

          {/* Clean Segmented Tab Header */}
          <div className="px-4 sm:px-8 pt-5 sm:pt-6 pb-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="dark">
              <GlassTabs
                aria-label="Informasi Pendaftaran"
                size="md"
                value={activeTab}
                onValueChange={setActiveTab}
                className="bg-slate-950/90 border border-white/10"
                highlightClassName="bg-white"
                options={TABS.map(tab => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return {
                    value: tab.id,
                    icon: <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-slate-950' : ''}`} />,
                    label: (
                      <span className={isActive ? 'text-slate-950' : ''}>
                        <span className="sm:hidden">{tab.mobileLabel}</span>
                        <span className="hidden sm:inline">{tab.label}</span>
                      </span>
                    ),
                  };
                })}
              />
            </div>

            <span className="text-[11px] text-slate-400 font-medium hidden md:inline">
              Maks. 2 Peleton/Sekolah · 25 Personel (1 Danton + 21 Inti + 3 Cadangan)
            </span>
          </div>

          {/* Tab Panel Body */}
          <div className="p-6 sm:p-8">
            {/* TAB 1: BIAYA & PEMBAYARAN */}
            {activeTab === 'payment' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
                {/* Left: Fee & Composition Summary (5 Cols) */}
                <div className="lg:col-span-5 space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Gelombang 2 (s.d. Kuota Penuh)
                      </span>
                      <GlassBadge className="bg-red-600 text-white text-[10px] font-black uppercase">Aktif</GlassBadge>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-4xl sm:text-5xl font-black text-amber-400 tracking-tight tabular-nums">
                        Rp{calculatedAmount}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Sudah termasuk <strong className="text-slate-200">kode unik {PAYMENT.UNIQUE_CODE}</strong> · Bersifat non-refundable.
                    </p>
                  </div>

                  {/* 1 vs 2 Peleton Toggle */}
                  <div className="dark inline-flex">
                    <GlassTabs
                      aria-label="Jumlah Peleton"
                      size="sm"
                      value={String(platoonCalc)}
                      onValueChange={v => setPlatoonCalc(Number(v))}
                      className="bg-slate-950 border border-white/10"
                      highlightClassName="bg-amber-400"
                      options={[
                        { value: '1', label: <span className={platoonCalc === 1 ? 'text-slate-950' : ''}>1 Peleton</span> },
                        { value: '2', label: <span className={platoonCalc === 2 ? 'text-slate-950' : ''}>2 Peleton</span> },
                      ]}
                    />
                  </div>

                  {/* Clean Key Rules List (No Heavy Boxes) */}
                  <div className="pt-4 border-t border-white/10 space-y-2.5 text-xs text-slate-300">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-slate-400 shrink-0">Kuota Sekolah</span>
                      <span className="font-bold text-white text-right">Maks. {COMPETITION.MAX_PLATOONS_PER_SCHOOL} Peleton</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-slate-400 shrink-0">Komposisi</span>
                      <span className="font-bold text-white text-right">1 Danton + 21 Inti + 3 Cadangan</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-slate-400 shrink-0">Pendamping</span>
                      <span className="font-bold text-white text-right">1 Official + 2 Pendukung</span>
                    </div>
                  </div>
                </div>

                {/* Right: Clean BSI Transfer Card (7 Cols) */}
                <div className="dark lg:col-span-7">
                  <GlassCard blur={6} tint={0.55} className="rounded-2xl p-5 sm:p-6 space-y-5">
                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block">
                        Rekening Resmi Panitia
                      </span>
                      <span className="text-sm font-bold text-white">{PAYMENT.BANK_NAME}</span>
                    </div>
                    <img
                      src="/Bank_Syariah_Indonesia_white.svg"
                      alt="Bank Syariah Indonesia"
                      className="h-8 sm:h-9 w-auto object-contain opacity-95"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 bg-white/4 border border-white/10 px-4 py-3.5 rounded-xl">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                        Nomor Rekening
                      </span>
                      <span className="font-mono text-xl sm:text-2xl font-black text-white tracking-wider block truncate">
                        {PAYMENT.ACCOUNT_NUMBER}
                      </span>
                    </div>
                    <GlassButton
                      type="button"
                      size="md"
                      material="tinted"
                      onClick={handleCopyAccount}
                      className={`text-xs font-extrabold shrink-0 ${
                        copied ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-white'
                      }`}
                      icon={copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      iconPosition="start"
                      aria-label="Salin nomor rekening"
                    >
                      {copied ? 'Tersalin' : 'Salin'}
                    </GlassButton>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 text-xs pt-1">
                    <div>
                      <span className="text-slate-400 block mb-0.5">Atas Nama</span>
                      <strong className="text-white font-bold">{PAYMENT.ACCOUNT_NAME}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-0.5">Format Berita Transfer</span>
                      <span className="text-amber-400 font-mono font-bold">
                        {PAYMENT.TRANSFER_NOTE_FORMAT}
                      </span>
                    </div>
                  </div>
                  </GlassCard>
                </div>
              </div>
            )}

            {/* TAB 2: ALUR 5 LANGKAH */}
            {activeTab === 'steps' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
                {STEPS.map((step, idx) => (
                  <div key={step.num} className="space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`text-xs font-black font-mono px-2.5 py-1 rounded-lg ${
                          idx === STEPS.length - 1
                            ? 'bg-red-600 text-white'
                            : 'bg-white/8 text-amber-400'
                        }`}
                      >
                        {step.num}
                      </span>
                      <div className="h-px flex-1 bg-white/10 hidden lg:block" />
                    </div>
                    <h4 className="text-sm font-extrabold text-white leading-snug">
                      {step.title}
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* TAB 3: SYARAT & BERKAS */}
            {activeTab === 'docs' && (
              <div className="space-y-6">
                {/* Clean Divided List (No Nested Box Clutter) */}
                <div className="divide-y divide-white/8">
                  {DIGITAL_DOCS.map((doc, idx) => (
                    <div
                      key={idx}
                      className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-white">{doc.name}</h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">{doc.note}</p>
                      </div>
                      <span className="self-start sm:self-center text-[10px] font-mono font-bold text-slate-300 bg-white/5 border border-white/10 px-2.5 py-1 rounded-lg shrink-0">
                        {doc.spec}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Compact Bottom Notes: Physical TM Docs + Revision/Disqualification */}
                <div className="grid sm:grid-cols-2 gap-3.5 pt-2">
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/25 flex items-start gap-2.5">
                    <FileCheck2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-[11px] text-slate-200 leading-relaxed">
                      <strong className="text-amber-300 block mb-0.5">Wajib Dibawa Fisik Saat TM:</strong>
                      Surat Rekomendasi asli berstempel basah &amp; print-out Pakta Integritas bertanda tangan basah Official.
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="text-[11px] text-slate-200 leading-relaxed">
                      <strong className="text-red-300 block mb-0.5">Ketentuan Penting:</strong>
                      Revisi data personel paling lambat 10 Jan 2027, 23.59 WIB. Pemalsuan berkas berujung diskualifikasi mutlak.
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Always-Visible Clean CTA Footer Bar */}
          <div className="px-6 sm:px-8 py-5 bg-slate-950/75 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-sm sm:text-base font-black text-white">
                Siap Mendaftarkan Peleton Sekolah Anda?
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Pendaftaran 100% digital · Verifikasi berkas maksimal 1×24 jam.
              </p>
            </div>

            {isRegistrationAvailable ? (
              <GlassButton
                type="button"
                size="lg"
                material="tinted"
                onClick={() => openModal('regWizard')}
                className="w-full sm:w-auto bg-red-600 text-white font-black text-xs uppercase tracking-wider shrink-0"
                icon={<ArrowRight className="w-4 h-4" />}
              >
                Buka Formulir Pendaftaran
              </GlassButton>
            ) : !canAccessRegistration ? (
              <GlassButton
                type="button"
                size="lg"
                material="tinted"
                onClick={() => openModal('regWizard')}
                className="w-full sm:w-auto bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider shrink-0"
                icon={<Clock className="w-4 h-4 text-slate-950" />}
                iconPosition="start"
              >
                Dibuka 26 Okt 2026 (00.00 WIB)
              </GlassButton>
            ) : (
              <div className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white/5 border border-white/10 text-slate-400 font-bold text-xs uppercase tracking-wider text-center shrink-0">
                {isQuotaFull ? 'Pendaftaran Ditutup (Kuota Penuh)' : 'Pendaftaran Sedang Ditutup'}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
