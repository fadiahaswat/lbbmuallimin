import { TM_PARTICIPANT, isTrialConfirmationClosed } from '../../../../data/tmSchedule.mjs';
import { resolveTeamLot, isCeremonyLot } from '../../../../data/drawPlan.js';
import React, { useState } from 'react';
import {
  Tag,
  Timer,
  Home,
  Calendar,
  MapPin,
  ExternalLink,
  Navigation,
  FileText,
  HelpCircle,
  Phone,
  CheckCircle2,
  ChevronRight,
  Sparkles,
  Bus,
  Car,
  Bike,
  Check,
  Clock,
  AlertCircle,
  Shield,
  Printer,
  Download,
  Loader2,
  BookOpen,
  ArrowRight,
  UserCheck,
  Users,
  ShieldCheck,
  Megaphone,
  Bell,
  HeartPulse,
  MessageCircle,
  ShieldAlert,
  Radio,
  AlertTriangle
} from 'lucide-react';
import { EVENT, VENUE, DOWNLOADS } from '../../../../config.js';
import { HARI_H_SCHEDULE, UJI_COBA_SCHEDULE } from '../../../../data/scheduleMatrices.js';
import { calculateDynamicTrialSchedule } from '../../../../context/competitionHelpers.js';
import { fitsTrialPlan, generateSmartTrialPlan, TRIAL_TIME_SLOTS } from '../../../trial/trialPlanGenerator.js';
import { requiredReadiness, nextAgenda, countdownParts } from '../readiness.mjs';
import RegistrationReceiptCard from '../components/RegistrationReceiptCard.jsx';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';

export default function OverviewTab({
  currentTeam,
  allTeams = [],
  settings = {},
  scheduleTab,
  setScheduleTab,
  tmDate,
  tmTime,
  trialDate,
  trialTime,
  compDate,
  compTime,
  setActiveTab,
  updateTeamVehicleSurvey,
  stagingInfo,
  onOpenPactModal,
  isDownloadingPact
}) {
  const allPasukan = Array.isArray(currentTeam.roster?.pasukan) ? currentTeam.roster.pasukan : [];
  const allCadangan = Array.isArray(currentTeam.roster?.cadangan) ? currentTeam.roster.cadangan : [];

  const hasValidRosterPhoto = (url) => {
    if (!url || typeof url !== 'string') return false;
    if (url === '#' || url.startsWith('#')) return false;
    if (url.includes('ui-avatars.com')) return false;
    if (url.includes('drive.google.com/open?id=')) return false;
    return true;
  };
  const hasValidRosterName = (val) => {
    const name = typeof val === 'string' ? val.trim() : '';
    return name.length > 0 && name !== '-' && name.toLowerCase() !== 'belum diisi';
  };

  // Wajib hanya Foto + Nama (field lainnya opsional)
  const filledPasukan = allPasukan.filter(p => hasValidRosterName(p?.name) && hasValidRosterPhoto(p?.photo)).length;
  const filledCadangan = allCadangan.filter(c => hasValidRosterName(c?.name) && hasValidRosterPhoto(c?.photo)).length;
  const incompleteCadangan = allCadangan.filter(c => {
    const hasName = hasValidRosterName(c?.name);
    const hasPhoto = hasValidRosterPhoto(c?.photo);
    return hasName !== hasPhoto;
  }).length;

  const danton = currentTeam.roster?.danton;
  const dantonName = danton?.name || currentTeam.dantonName || '';
  const hasDanton = hasValidRosterName(dantonName) && hasValidRosterPhoto(danton?.photo);

  // Count uploaded files
  const fileKeys = ['schoolLogo', 'recommendationLetter', 'paymentProof', 'dantonCard'];
  const filledDocs = fileKeys.filter(k => {
    const file = currentTeam.files?.[k];
    return file?.url && file.url !== '#' && !file.url.startsWith('#');
  }).length;

  // Total readiness score calculation (100% scale)
  const readinessPercent = requiredReadiness(hasDanton, filledPasukan, filledDocs);
  const hasDantonCard = Boolean(currentTeam.files?.dantonCard?.url && !currentTeam.files.dantonCard.url.startsWith('#'));

  // Lookup jadwal hari-H berdasarkan nomor undian (lotNumber)
  const lotIdx = currentTeam.lotNumber ? parseInt(currentTeam.lotNumber, 10) - 1 : -1;
  const jKey = String(currentTeam.jenjang || '').toUpperCase().includes('SD') ? 'SD' : 'SMP';
  const autoSchedule = (lotIdx >= 0 && HARI_H_SCHEDULE[jKey]?.[lotIdx]) ? HARI_H_SCHEDULE[jKey][lotIdx] : null;

  // Single Source of Truth Jadwal Uji Coba Lapangan (UCL): Sinkron 100% dengan FieldTrialView Panitia
  const currentTmLotSignature = React.useMemo(() => {
    const teamsList = (allTeams && allTeams.length > 0) ? allTeams : [currentTeam];
    return teamsList
      .filter(t => t?.lotNumber)
      .map(t => `${t.id}:${t.lotNumber}`)
      .sort()
      .join('|');
  }, [allTeams, currentTeam]);

  const activeTrialPlan = React.useMemo(() => {
    const teamsList = (allTeams && allTeams.length > 0) ? allTeams : [currentTeam];
    const savedPlan = settings?.trialPlan;
    const hasValidSd = savedPlan?.SD?.slots?.some(Boolean);
    const hasValidSmp = savedPlan?.SMP?.slots?.some(Boolean);
    if ((hasValidSd || hasValidSmp) && fitsTrialPlan(savedPlan) && savedPlan?.tmLotSignature === currentTmLotSignature) {
      return savedPlan;
    }
    return generateSmartTrialPlan(teamsList);
  }, [settings?.trialPlan, currentTmLotSignature, allTeams, currentTeam]);

  const myTrialSlotMeta = React.useMemo(() => {
    if (!currentTeam?.id || !activeTrialPlan) return null;
    const jSlots = activeTrialPlan[jKey]?.slots || [];
    const sIdx = jSlots.findIndex(id => id === currentTeam.id);
    if (sIdx === -1) return null;
    return {
      slotIdx: sIdx,
      slotInfo: TRIAL_TIME_SLOTS[sIdx] || null,
      attendance: settings?.trialAttendance?.[currentTeam.id] || null,
    };
  }, [currentTeam?.id, activeTrialPlan, jKey, settings?.trialAttendance]);

  // Fallback matriks jadwal UCL jika diperlukan
  const dynamicTrialMap = React.useMemo(() => {
    const teamsList = (allTeams && allTeams.length > 0) ? allTeams : [currentTeam];
    return calculateDynamicTrialSchedule(teamsList, UJI_COBA_SCHEDULE);
  }, [allTeams, currentTeam]);

  const teamDynamicTrial = dynamicTrialMap[currentTeam.id];
  const autoTrialSchedule = teamDynamicTrial?.schedule || (lotIdx >= 0 ? UJI_COBA_SCHEDULE[jKey]?.[lotIdx] : null);

  const displayEstimatedTime = currentTeam.estimatedTime || autoSchedule?.startTampil || (currentTeam.lotNumber ? `#${String(currentTeam.lotNumber).padStart(2, '0')}` : null);
  const isLocalhost = typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.includes('192.168.')
  );
  const isBasecampRatified = Boolean((settings?.basecampPublished && settings?.basecampRatifiedAt) || isLocalhost);
  const resolvedBasecampCode =
    stagingInfo?.basecamp?.roomName ||
    stagingInfo?.roomName ||
    stagingInfo?.basecampRoom ||
    stagingInfo?.room ||
    currentTeam.basecampNumber ||
    currentTeam.basecampRoom ||
    null;
  const displayBasecamp = isBasecampRatified
    ? (resolvedBasecampCode || (currentTeam.lotNumber ? `Ruang ${String(currentTeam.lotNumber).padStart(2, '0')}` : null))
    : null;

  // Format jam spesifik Uji Coba Lapangan (UCL) dari trialPlan resmi panitia (atau matriks dinamis)
  const trialArenaTime = myTrialSlotMeta?.slotInfo?.time
    ? myTrialSlotMeta.slotInfo.time.replace(' WIB', '')
    : (autoTrialSchedule?.enterArena && autoTrialSchedule?.finishArena
      ? `${autoTrialSchedule.enterArena.replace(' WIB', '')} - ${autoTrialSchedule.finishArena.replace(' WIB', '')}`
      : autoTrialSchedule?.enterArena || null);
  const isTrialRatified = Boolean((settings?.trialSchedulePublished && settings?.trialScheduleRatifiedAt) || isLocalhost);
  const displayTrialTime = currentTeam.vehicleSurveys?.trialAttendance?.status === 'declined'
    ? 'Berhalangan'
    : !isTrialRatified
    ? 'Menunggu Pengesahan'
    : (currentTeam.trialSpecificTime || trialArenaTime || (currentTeam.lotNumber ? '16 Jan 2027' : null));

  const [surveySaveToast, setSurveySaveToast] = useState('');

  // Helper untuk menyimpan survei kesediaan hadir UCL
  const handleConfirmTrialAttendance = (isAttending) => {
    if (!updateTeamVehicleSurvey || isTrialConfirmationClosed()) return;
    updateTeamVehicleSurvey(currentTeam.id, 'trialAttendance', {
      status: isAttending ? 'confirmed' : 'declined',
      confirmedAt: new Date().toISOString()
    });
    setSurveySaveToast(isAttending ? '✓ Kesediaan hadir Uji Coba Lapangan berhasil dikonfirmasi!' : 'Konfirmasi ketidakhadiran Uji Coba Lapangan telah dicatat.');
    setTimeout(() => setSurveySaveToast(''), 3500);
  };

  // Helper untuk update jumlah kendaraan spesifik (motor, mobil, elf, bus)
  const handleUpdateVehicleCount = (agendaKey, vehicleKey, delta) => {
    if (!updateTeamVehicleSurvey) return;
    const currentCounts = currentTeam.vehicleSurveys?.[agendaKey]?.counts || {};
    const curVal = currentCounts[vehicleKey] || 0;
    const nextVal = Math.max(0, curVal + delta);

    const updatedCounts = {
      ...currentCounts,
      [vehicleKey]: nextVal
    };

    updateTeamVehicleSurvey(currentTeam.id, agendaKey, {
      counts: updatedCounts
    });
    setSurveySaveToast(`Jumlah armada diperbarui!`);
    setTimeout(() => setSurveySaveToast(''), 2500);
  };

  // LO State & Fallback logic (terhubung dummy/localStorage, selalu tampil ditetapkan di localhost)
  const loName = currentTeam?.loName || (isLocalhost ? 'Kak Rizky Fauzi (Panitia LBB)' : null);
  const loDisplayName = loName ? loName.replace(/\s*\(Panitia LBB\)/i, '').trim() : 'Kak Rizky Fauzi';
  const loInitials = loDisplayName
    .replace(/^Kak\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('') || 'LO';
  const loRole = currentTeam?.loRole || (isLocalhost ? 'LO Pendamping Peleton' : null);
  const loPhoto = currentTeam?.loPhoto || null;
  const isLoAssigned = Boolean(loName);

  // Agenda Countdown Timer Logic (Deadline Identitas Peleton -> TM -> UCL -> Hari-H)
  const AGENDA_TARGETS = React.useMemo(() => [
    {
      id: 'deadline',
      label: 'Batas Kelengkapan Daftar Personel & Berkas',
      shortLabel: 'Batas (10 Jan)',
      dateText: '10 Jan 2027 • 23.59 WIB',
      location: 'Portal Online Peleton',
      targetMs: Date.parse(TM_PARTICIPANT.digitalCloseIso),
      badgeClass: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
      accentColor: 'amber',
      glowColor: 'from-amber-600/20',
      indicatorColor: 'bg-amber-500',
      isDeadline: true
    },
    {
      id: 'tm',
      label: 'Technical Meeting & Pengundian',
      shortLabel: 'TM (11 Jan)',
      dateText: '11 Jan 2027 • Bakda Zuhur (jam pasti menyusul)',
      location: 'Lokasi menunggu konfirmasi',
      targetMs: Date.parse(TM_PARTICIPANT.dateStartIso),
      untilMs: Date.parse(TM_PARTICIPANT.dateEndIso),
      dateOnly: true,
      badgeClass: 'bg-purple-500/10 text-purple-300 border-purple-500/30',
      accentColor: 'purple',
      glowColor: 'from-purple-600/20',
      indicatorColor: 'bg-purple-500'
    },
    {
      id: 'confirmation', label: 'Batas Konfirmasi UCL', shortLabel: 'Konfirmasi (12 Jan)', dateText: '12 Jan 2027 • 23.59 WIB', location: 'Portal Online Peleton', targetMs: Date.parse(TM_PARTICIPANT.trialConfirmationCloseIso), badgeClass: 'bg-amber-500/10 text-amber-300 border-amber-500/30', accentColor: 'amber', glowColor: 'from-amber-600/20', indicatorColor: 'bg-amber-500', isDeadline: true
    },
    {
      id: 'trial',
      label: 'Uji Coba Lapangan (UCL)',
      shortLabel: 'UCL (16 Jan)',
      dateText: '16 Jan 2027 • 06.30–12.00 WIB',
      location: 'Kampus Terpadu Sedayu',
      targetMs: new Date('2027-01-16T06:30:00+07:00').getTime(),
      badgeClass: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
      accentColor: 'emerald',
      glowColor: 'from-emerald-600/20',
      indicatorColor: 'bg-emerald-500'
    },
    {
      id: 'competition',
      label: 'Hari Perlombaan (Hari-H)',
      shortLabel: 'Hari-H (24 Jan)',
      dateText: '24 Jan 2027 • Daftar ulang 06.00 WIB',
      location: 'Arena Sedayu',
      targetMs: new Date('2027-01-24T06:00:00+07:00').getTime(),
      badgeClass: 'bg-red-500/10 text-red-300 border-red-500/30',
      accentColor: 'red',
      glowColor: 'from-red-600/20',
      indicatorColor: 'bg-red-500'
    }
  ], []);

  const [agendaNow, setAgendaNow] = useState(() => Date.now());
  const activeTarget = nextAgenda(AGENDA_TARGETS, agendaNow);
  const timeLeft = countdownParts(activeTarget, agendaNow);
  React.useEffect(() => {
    const interval = setInterval(() => setAgendaNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const currentTab = scheduleTab || 'tm';

  const phaseConfig = {
    tm: {
      number: '01',
      day: (tmDate && tmDate.match(/\d+/)) ? String(tmDate.match(/\d+/)[0]).padStart(2, '0') : '11',
      month: 'JAN',
      year: '2027',
      label: 'Technical Meeting',
      shortLabel: 'Technical Meeting',
      time: tmTime || TM_PARTICIPANT.timeLabel,
      title: 'Technical Meeting & Validasi Fisik Berkas',
      copy: 'Jam registrasi menyusul. Maks. 2 perwakilan per sekolah (Official dan/atau Danton). Bawa Surat Tugas asli stempel basah & Pakta Integritas ttd basah Official. Agenda: pemaparan juknis & pengundian nomor urut tampil.',
      venueName: 'Lokasi sebelumnya: Aula Kampus Induk Mu’allimin Yogyakarta (konfirmasi menyusul)',
      venueAddress: 'Jl. Letjen S. Parman No. 68, Wirobrajan, Kota Yogyakarta',
      mapLabel: 'Kampus Induk Wirobrajan',
      embedUrl: "https://maps.google.com/maps?q=Madrasah+Mu'allimin+Muhammadiyah+Yogyakarta+Jl.+Letjen+S.+Parman+No.+68&t=&z=16&ie=UTF8&iwloc=&output=embed",
      mapsUrl: EVENT.TECHNICAL_MEETING_MAPS_URL || "https://www.google.com/maps/dir/?api=1&destination=Madrasah+Mu'allimin+Muhammadiyah+Yogyakarta+Jl.+Letjen+S.+Parman+No.+68+Wirobrajan"
    },
    trial: {
      number: '02',
      day: (trialDate && trialDate.match(/\d+/)) ? String(trialDate.match(/\d+/)[0]).padStart(2, '0') : '16',
      month: 'JAN',
      year: '2027',
      label: 'Uji Coba Lapangan',
      shortLabel: 'Uji Coba (UCL)',
      time: 'Jadwal sesuai pengesahan panitia',
      title: 'Uji Coba Lapangan (UCL) & Orientasi Arena',
      copy: 'UCL bersifat opsional, bukan bagian penilaian. Peleton tidak wajib hadir lengkap. Kenali medan, alur keluar-masuk arena dan perpindahan antarpos; slot mengikuti jadwal yang disahkan panitia.',
      venueName: 'Kampus Terpadu Mu’allimin Sedayu',
      venueAddress: 'Dusun Bandut Lor, Argorejo, Kec. Sedayu, Bantul',
      mapLabel: 'Kampus Terpadu Sedayu',
      embedUrl: "https://maps.google.com/maps?q=Madrasah+Mu'allimin+Muhammadiyah+Yogyakarta+Kampus+Terpadu+Sedayu&t=&z=15&ie=UTF8&iwloc=&output=embed",
      mapsUrl: VENUE.MAPS_URL || "https://maps.app.goo.gl/fVMgg5xZcwRQ4kN78"
    },
    competition: {
      number: '03',
      day: (compDate && compDate.match(/\d+/)) ? String(compDate.match(/\d+/)[0]).padStart(2, '0') : '24',
      month: 'JAN',
      year: '2027',
      label: 'Hari Perlombaan',
      shortLabel: 'Hari Perlombaan',
      time: compTime || '06.00 – 17.00 WIB',
      title: 'Hari-H Pelaksanaan LBB Mu’allimin 2027',
      copy: 'Daftar ulang mulai 06.00 WIB dengan pembagian nomor dada resmi, dilanjutkan upacara pembukaan dan perlombaan di lapangan utama.',
      venueName: 'Kampus Terpadu Mu’allimin Sedayu',
      venueAddress: 'Dusun Bandut Lor, Argorejo, Kec. Sedayu, Bantul',
      mapLabel: 'Kampus Terpadu Sedayu',
      embedUrl: "https://maps.google.com/maps?q=Madrasah+Mu'allimin+Muhammadiyah+Yogyakarta+Kampus+Terpadu+Sedayu&t=&z=15&ie=UTF8&iwloc=&output=embed",
      mapsUrl: VENUE.MAPS_URL || "https://maps.app.goo.gl/fVMgg5xZcwRQ4kN78"
    }
  };

  const activePhase = phaseConfig[currentTab] || phaseConfig.tm;

  const VEHICLE_SURVEY_META = {
    tm: {
      title: 'Estimasi Armada Kendaraan saat TM',
      subtitle: 'Untuk alokasi parkir Kampus Induk',
      items: [
        { key: 'motor', label: 'Sepeda Motor', desc: 'Roda dua · Parkir motor', icon: Bike },
        { key: 'mobil', label: 'Mobil Pribadi', desc: 'Sedan / MPV / SUV', icon: Car },
      ]
    },
    trial: {
      title: 'Armada Kendaraan Menuju UCL (16 Jan 2027)',
      subtitle: 'Untuk manajemen kantong parkir Sedayu',
      items: [
        { key: 'motor', label: 'Sepeda Motor', desc: 'Official & suporter', icon: Bike },
        { key: 'mobil', label: 'Mobil Pribadi', desc: 'Avanza / Innova / sejenis', icon: Car },
        { key: 'elf', label: 'Minibus / Elf / HiAce', desc: 'Kapasitas 12–19 kursi', icon: Bus },
        { key: 'bus', label: 'Big / Medium Bus', desc: 'Bus besar rombongan', icon: Bus },
      ]
    },
    competition: {
      title: 'Armada Kendaraan Kontingen Hari-H (24 Jan 2027)',
      subtitle: 'Pendataan stiker parkir resmi arena',
      items: [
        { key: 'motor', label: 'Sepeda Motor', desc: 'Suporter & Official', icon: Bike },
        { key: 'mobil', label: 'Mobil Pribadi', desc: 'Kendaraan guru & pendamping', icon: Car },
        { key: 'elf', label: 'Minibus / Elf / HiAce', desc: 'Kapasitas 12–19 kursi', icon: Bus },
        { key: 'bus', label: 'Big / Medium Bus', desc: 'Bus rombongan (30–50+)', icon: Bus },
      ]
    }
  };

  const activeVehicleMeta = VEHICLE_SURVEY_META[currentTab] || VEHICLE_SURVEY_META.tm;
  const activeVehicleCounts = currentTeam.vehicleSurveys?.[currentTab]?.counts || {};
  const activeVehicleTotal = activeVehicleMeta.items.reduce(
    (sum, item) => sum + (Number(activeVehicleCounts[item.key]) || 0),
    0
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Toast Save Survei */}
      {surveySaveToast && (
        <div className="bg-emerald-600 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{surveySaveToast}</span>
        </div>
      )}

      {/* 0. COUNTDOWN BATAS ROSTER & BERKAS + WAJIB UPACARA PEMBUKAAN (BERANDA ONLY) */}
      {(() => {
        const teamLot = resolveTeamLot(currentTeam);
        const showCeremony = isCeremonyLot(currentTeam?.jenjang, teamLot);
        return (
          <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-sm">
            <div className="px-4 py-4 sm:px-6 flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
              {/* Kiri: Ikon + Judul + Jadwal */}
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/10 text-amber-300">
                  <Timer className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                      {activeTarget?.label || 'Agenda terjadwal telah dimulai'}
                    </h2>
                    <span className="rounded-md border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-300">
                      {activeTarget?.shortLabel || 'Hari-H'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-slate-400 tabular-nums">
                    {activeTarget?.dateText || 'Lihat jadwal dan informasi resmi di portal.'}
                  </p>
                </div>
              </div>

              {/* Kanan: 4 Tile Countdown */}
              {timeLeft && (
                <div className={activeTarget?.dateOnly ? 'flex shrink-0' : 'grid grid-cols-4 gap-2 sm:flex sm:items-center sm:gap-2.5 shrink-0'}>
                  {[
                    { label: 'Hari', val: timeLeft.days, accent: true },
                    { label: 'Jam', val: timeLeft.hours, accent: false },
                    { label: 'Menit', val: timeLeft.minutes, accent: false },
                    { label: 'Detik', val: timeLeft.seconds, accent: false }
                  ].filter(unit => unit.val !== null).map((unit) => (
                    <div
                      key={unit.label}
                      className={`flex sm:min-w-[64px] flex-col items-center justify-center rounded-xl border py-2 px-2.5 text-center ${
                        unit.accent
                          ? 'border-amber-400/30 bg-amber-400/10'
                          : 'border-white/10 bg-slate-900'
                      }`}
                    >
                      <span
                        className={`font-mono text-lg sm:text-xl font-black leading-none tabular-nums ${
                          unit.accent ? 'text-amber-300' : 'text-white'
                        }`}
                      >
                        {String(unit.val).padStart(2, '0')}
                      </span>
                      <span className="mt-1 text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
                        {unit.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {showCeremony && (
              <div className="border-t border-white/10 bg-slate-900/80 px-4 py-3 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-400/15 text-amber-300 mt-0.5 sm:mt-0">
                    <AlertTriangle className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0 text-xs leading-relaxed text-slate-300">
                    <span className="font-extrabold text-white">Wajib Upacara Pembukaan</span>
                    <span className="mx-1.5 inline-flex items-center rounded bg-amber-400/15 border border-amber-400/30 px-1.5 py-0.2 font-mono text-[10px] font-black text-amber-300">
                      Urutan #{String(teamLot).padStart(2, '0')}
                    </span>
                    <span>
                      Hadir <strong className="text-white">06.45 WIB</strong> di Lapangan Upacara (1 Danton + 15 Anggota, seragam lomba lengkap).
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pl-9 sm:pl-0 shrink-0">
                  <span className="inline-flex items-center rounded-lg border border-red-500/35 bg-red-500/15 px-2.5 py-1 font-mono text-[10.5px] font-extrabold text-red-300">
                    Tidak hadir: -150 poin
                  </span>
                  <span className="inline-flex items-center rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 font-mono text-[10.5px] font-bold text-amber-200">
                    Telat: -50 poin / 5 mnt
                  </span>
                </div>
              </div>
            )}
          </section>
        );
      })()}

      {/* TM preparation is actionable before the meeting, without implying verification. */}
      {agendaNow < Date.parse(TM_PARTICIPANT.dateEndIso) && (() => {
        const coreFilled = Number(hasDanton) + filledPasukan;
        const isCoreComplete = coreFilled >= 22;
        const isBeforeDeadline = agendaNow < AGENDA_TARGETS[0].targetMs;
        return (
          <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
            {/* Header Band */}
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6 sm:py-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3.5 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-amber-400 shadow-2xs">
                    <Calendar className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-red-700">
                      Langkah Berikutnya
                    </p>
                    <h2 className="mt-0.5 text-lg sm:text-xl font-black tracking-tight text-slate-950">
                      Persiapan Technical Meeting
                    </h2>
                  </div>
                </div>

                <div className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200/90 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-red-700 shrink-0" />
                  <span>Senin, 11 Januari 2027 · Bakda Zuhur</span>
                </div>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  <span>Lokasi sebelumnya: <strong className="font-semibold text-slate-800">Aula Kampus Induk Mu’allimin</strong>, Jl. Letjen S. Parman No. 68 (konfirmasi menyusul)</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                  <Users className="w-3 h-3 text-slate-500 shrink-0" />
                  Maks. 2 utusan resmi / sekolah
                </span>
              </div>
            </div>

            {/* Two-Column Action Body */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 p-5 sm:p-6">
              {/* LEFT: Digital Readiness Checklist */}
              <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-5 space-y-3.5">
                <div className="space-y-3">
                  <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
                    isBeforeDeadline
                      ? 'border-amber-200/90 bg-amber-50/90 text-amber-900'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}>
                    <Clock className={`w-3.5 h-3.5 shrink-0 ${isBeforeDeadline ? 'text-amber-600' : 'text-red-600'}`} />
                    <span>
                      {isBeforeDeadline
                        ? 'Selesaikan paling lambat 10 Januari 2027, pukul 23.59 WIB'
                        : 'Batas berkas 10 Januari telah lewat. Hubungi panitia jika ada kendala.'}
                    </span>
                  </div>

                  {/* Checklist Row 1: Roster */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-2xs">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                        isCoreComplete ? 'bg-emerald-100 text-emerald-700' : 'bg-red-50 text-red-600'
                      }`}>
                        {isCoreComplete ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-[13px] font-bold text-slate-900">
                          Nama &amp; foto Danton dan pasukan inti
                          <span className={`ml-2 inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-extrabold ${
                            isCoreComplete ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                          }`}>
                            {coreFilled}/22
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">Cadangan 0–3 opsional.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('roster')}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50/70 px-3 py-1.5 text-xs font-extrabold text-red-700 hover:bg-red-700 hover:text-white hover:border-red-700 transition-colors cursor-pointer shrink-0"
                    >
                      <span>Lihat personel</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Checklist Row 2: Danton Card */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-2xs">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                        hasDantonCard ? 'bg-emerald-100 text-emerald-700' : 'bg-red-50 text-red-600'
                      }`}>
                        {hasDantonCard ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-[13px] font-bold text-slate-900">
                          Kartu pelajar Danton / surat keterangan
                          <span className={`ml-2 inline-flex items-center rounded-md px-1.5 py-0.5 text-[10.5px] font-extrabold ${
                            hasDantonCard ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                          }`}>
                            {hasDantonCard ? 'Terunggah' : 'Belum terunggah'}
                          </span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('documents')}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-800 hover:bg-slate-950 hover:text-white hover:border-slate-950 transition-colors cursor-pointer shrink-0"
                    >
                      <span>Lihat berkas</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {incompleteCadangan > 0 && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs font-semibold text-amber-800">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{incompleteCadangan} cadangan yang sudah diisi belum lengkap nama/fotonya. Lengkapi atau kosongkan slot jika tidak digunakan.</span>
                    </div>
                  )}
                </div>

                <p className="text-[11px] leading-relaxed text-slate-500 pt-1 border-t border-slate-200/70">
                  Perubahan personel wajib dilaporkan ke panitia dan disesuaikan dengan Surat Tugas resmi.
                </p>
              </div>

              {/* RIGHT: Physical Documents Required at TM */}
              <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950 text-white p-4 sm:p-5">
                <div className="space-y-3.5">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-amber-400">
                      <FileText className="w-3.5 h-3.5" />
                      Berkas Fisik Asli
                    </span>
                    <p className="mt-1 text-sm font-black text-white leading-snug">
                      Bawa dua berkas fisik asli saat registrasi TM:
                    </p>
                  </div>

                  <ol className="space-y-2.5 text-xs leading-relaxed text-slate-300">
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/10 font-mono text-[10px] font-black text-amber-300 mt-0.5">
                        01
                      </span>
                      <span>Surat Tugas/Rekomendasi Kepala Sekolah dengan <strong className="text-white">stempel basah</strong>, memuat seluruh personel dan pendamping.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/10 font-mono text-[10px] font-black text-amber-300 mt-0.5">
                        02
                      </span>
                      <span>Pakta Integritas <strong className="text-white">bertanda tangan basah</strong> Official.</span>
                    </li>
                  </ol>
                </div>

                {onOpenPactModal && (
                  <div className="relative z-10 pt-4 mt-4 border-t border-white/10">
                    <button
                      type="button"
                      onClick={onOpenPactModal}
                      disabled={isDownloadingPact}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 hover:bg-red-600 disabled:opacity-60 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition-colors cursor-pointer"
                    >
                      {isDownloadingPact ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5 text-amber-300" />}
                      <span>{isDownloadingPact ? 'Mengunduh…' : 'Unduh Pakta Integritas'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}

      {/* 1. RACE CONTROL - STATUS KOMPETISI PELETON */}
      {(() => {
        const hasChest = Boolean(currentTeam.chestNumber);
        const hasTrial = Boolean(
          displayTrialTime &&
            displayTrialTime !== 'Menunggu Pengesahan' &&
            displayTrialTime !== 'Berhalangan'
        );
        const hasEstimated = Boolean(displayEstimatedTime);
        const hasBasecamp = Boolean(displayBasecamp);
        const readyCount = [hasChest, hasTrial, hasEstimated, hasBasecamp].filter(Boolean).length;

        const telemetryItems = [
          {
            key: 'chest',
            label: 'Nomor Dada',
            value: hasChest ? currentTeam.chestNumber : 'Belum Terbit',
            sub: hasChest ? 'Disematkan di Saf 2 Banjar 1' : 'Ditetapkan saat TM (11 Jan)',
            isReady: hasChest,
            icon: Tag,
            readyIconClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
          },
          {
            key: 'ucl',
            label: 'Jadwal UCL',
            value: displayTrialTime || 'Belum Terbit',
            sub:
              displayTrialTime === 'Berhalangan'
                ? 'Tercatat tidak hadir UCL'
                : hasTrial
                  ? '16 Jan 2027 · Sedayu'
                  : 'Menunggu pengesahan panitia',
            isReady: hasTrial,
            icon: Clock,
            readyIconClass: 'bg-purple-50 text-purple-700 border-purple-200/80',
          },
          {
            key: 'tampil',
            label: 'Estimasi Tampil',
            value: hasEstimated ? displayEstimatedTime : 'Belum Tersedia',
            sub: hasEstimated
              ? autoSchedule?.arena
                ? autoSchedule.arena.split(' ')[0]
                : 'Arena Utama'
              : 'Menunggu hasil undian TM',
            isReady: hasEstimated,
            icon: Timer,
            readyIconClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
          },
          {
            key: 'basecamp',
            label: 'Ruang Basecamp',
            value: hasBasecamp ? displayBasecamp : 'Belum Ditetapkan',
            sub: hasBasecamp ? 'Transit kontingen Hari-H' : 'Diumumkan setelah UCL',
            isReady: hasBasecamp,
            icon: Home,
            readyIconClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
          },
        ];

        const isVerified = currentTeam.status === 'verified';

        return (
          <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
            {/* Header Bar */}
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-red-50 border border-red-100 text-red-700 flex items-center justify-center shrink-0">
                  <Radio className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-red-700 leading-none">
                    Race Control
                  </p>
                  <h2 className="mt-1 text-base font-black tracking-tight text-slate-950 leading-none">
                    Status Kompetisi Peleton
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-1 text-[10px] font-mono font-extrabold text-slate-600">
                  <span>{readyCount}/4 Terbit</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                    isVerified
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                      : 'bg-amber-50 text-amber-800 border-amber-200/80'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full animate-pulse ${
                      isVerified ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span>
                    {isVerified ? 'Kontingen Terverifikasi' : 'Menunggu Technical Meeting'}
                  </span>
                </span>
              </div>
            </div>

            {/* 4 State-Aware Telemetry Cells */}
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-slate-100">
              {telemetryItems.map(item => {
                const ItemIcon = item.icon;
                return (
                  <div
                    key={item.key}
                    className={`p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                      item.isReady ? 'bg-white hover:bg-slate-50/70' : 'bg-slate-50/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                          item.isReady
                            ? item.readyIconClass
                            : 'bg-slate-100 text-slate-400 border-slate-200/70'
                        }`}
                      >
                        <ItemIcon className="w-4 h-4" />
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          item.isReady
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {item.isReady && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        )}
                        <span>{item.isReady ? 'Terbit' : 'Menunggu'}</span>
                      </span>
                    </div>

                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {item.label}
                      </p>
                      <p
                        className={`mt-1 truncate leading-snug ${
                          item.isReady
                            ? 'text-base sm:text-lg font-mono font-black text-slate-950'
                            : 'text-xs sm:text-sm font-bold text-slate-400'
                        }`}
                        title={item.value}
                      >
                        {item.value}
                      </p>
                      <p className="mt-1 text-[11px] font-medium text-slate-500 leading-snug">
                        {item.sub}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* 2. MAIN GRID (Kiri: Operation Timeline, Kanan: Readiness Score & Resource Dock) */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_320px]">
        
        {/* KOLOM KIRI: AGENDA KONTINGEN 2027 */}
        <section className="overflow-hidden rounded-[26px] border border-slate-200/90 bg-white shadow-[0_14px_38px_rgba(15,23,42,0.055)]">
          {/* Header Section */}
          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white shadow-xs">
                <Calendar className="w-4.5 h-4.5" />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-red-700">
                  Jadwal Resmi · 3 Tahap
                </p>
                <h2 className="mt-0.5 text-base font-black tracking-tight text-slate-950 sm:text-lg">
                  Agenda Kontingen 2027
                </h2>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[10px] font-bold text-slate-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Timeline Aktif</span>
            </span>
          </div>

          {/* 3-Stage Schedule Tab Bar */}
          <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3 sm:px-6 overflow-x-auto no-scrollbar">
            <GlassTabs
              aria-label="Tahap Jadwal Kontingen 2027"
              size="md"
              value={currentTab}
              onValueChange={setScheduleTab}
              options={[
                {
                  value: 'tm',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-black opacity-60">01</span>
                      <span>Technical Meeting</span>
                      <span className="hidden sm:inline text-[10px] opacity-60">· {phaseConfig.tm.day} Jan</span>
                    </span>
                  ),
                },
                {
                  value: 'trial',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-black opacity-60">02</span>
                      <span>Uji Coba (UCL)</span>
                      <span className="hidden sm:inline text-[10px] opacity-60">· {phaseConfig.trial.day} Jan</span>
                    </span>
                  ),
                },
                {
                  value: 'competition',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-black opacity-60">03</span>
                      <span>Hari Perlombaan</span>
                      <span className="hidden sm:inline text-[10px] opacity-60">· {phaseConfig.competition.day} Jan</span>
                    </span>
                  ),
                },
              ]}
            />
          </div>

          {/* Stage Body */}
          <div className="p-4 sm:p-6 space-y-4">
            {/* Unified Dark Obsidian Stage Hero */}
            <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-linear-to-br from-slate-950 via-[#0d1323] to-slate-950 text-white shadow-[0_14px_32px_rgba(2,6,23,0.18)]">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-red-500/45 to-transparent" />
              <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-red-600/15 blur-3xl" />

              <div className="relative flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
                {/* Date Calendar Block */}
                <div className="flex items-center gap-3 sm:block sm:w-20 sm:shrink-0 sm:border-r sm:border-white/10 sm:pr-5 sm:text-center">
                  <div className="flex h-12 w-12 sm:h-auto sm:w-auto flex-col items-center justify-center rounded-xl bg-white/6 border border-white/10 sm:border-0 sm:bg-transparent">
                    <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-300 sm:text-[10px]">
                      {activePhase.month}
                    </span>
                    <span className="font-mono text-xl sm:text-4xl font-black leading-none tracking-tight text-white sm:mt-0.5">
                      {activePhase.day}
                    </span>
                  </div>
                  <div className="sm:hidden min-w-0">
                    <span className="inline-flex items-center rounded-md bg-red-500/15 border border-red-400/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-200">
                      Tahap {activePhase.number} · {activePhase.label}
                    </span>
                    <p className="mt-1 text-[11px] font-semibold text-slate-300 tabular-nums">
                      {activePhase.time}
                    </p>
                  </div>
                  <p className="hidden sm:block mt-1 text-[10px] font-bold text-slate-400 tabular-nums">
                    {activePhase.year}
                  </p>
                </div>

                {/* Title & Copy */}
                <div className="min-w-0 flex-1">
                  <div className="hidden sm:flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-red-500/15 border border-red-400/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-200">
                      Tahap {activePhase.number} · {activePhase.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-300 tabular-nums">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {activePhase.time}
                    </span>
                  </div>
                  <h3 className="sm:mt-2.5 text-lg sm:text-xl font-black leading-snug tracking-tight text-white">
                    {activePhase.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-slate-300/90">
                    {activePhase.copy}
                  </p>
                </div>

                {/* Primary Maps Action */}
                <GlassButton
                  asChild
                  material="tinted"
                  size="md"
                  icon={<Navigation className="w-3.5 h-3.5 text-red-700" />}
                  iconPosition="start"
                  className="shrink-0 self-start sm:self-center rounded-xl bg-white px-4 text-xs font-extrabold text-slate-950 shadow-xs hover:bg-slate-100"
                >
                  <a
                    href={activePhase.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Buka Rute Maps
                  </a>
                </GlassButton>
              </div>
            </div>

            {/* Stage-Specific Operational Grid */}
            {currentTab === 'tm' && (
              <div className="space-y-3.5 animate-in fade-in duration-200">
                <div className="grid gap-3.5 md:grid-cols-2">
                  {/* Hasil Undian Tampil */}
                  <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 font-mono text-sm font-black text-white shadow-2xs">
                      {currentTeam.lotNumber ? `#${String(currentTeam.lotNumber).padStart(2, '0')}` : '#'}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                        Hasil Undian Tampil
                      </p>
                      <p className="mt-0.5 text-sm font-black text-slate-950 truncate">
                        {currentTeam.lotNumber ? `Urutan #${String(currentTeam.lotNumber).padStart(2, '0')}` : 'Belum melakukan undian'}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {currentTeam.chestNumber ? `No. Dada: ${currentTeam.chestNumber}` : 'Nomor terbit setelah sesi TM'}
                      </p>
                    </div>
                  </div>

                  {/* Lokasi Agenda TM */}
                  <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-red-700 ring-1 ring-slate-200/80">
                      <MapPin className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                        Lokasi Agenda
                      </p>
                      <p className="mt-0.5 text-sm font-black text-slate-950 leading-snug">
                        {activePhase.venueName}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500 leading-snug">
                        {activePhase.venueAddress}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Dokumen Wajib TM */}
                <div className="flex flex-col gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700">
                      <Shield className="w-4.5 h-4.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-red-700">
                        Dokumen Wajib TM · Jam registrasi menyusul
                      </p>
                      <p className="mt-0.5 text-sm font-black text-slate-950">
                        Berkas Fisik Asli Technical Meeting
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Bawa <strong className="text-slate-900">Surat Tugas/Rekomendasi Kepala Sekolah asli stempel basah</strong> &amp; <strong className="text-slate-900">Pakta Integritas Fisik (TTD basah Official)</strong> saat registrasi di Aula Kampus Induk.
                      </p>
                    </div>
                  </div>
                  {onOpenPactModal && (
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="md"
                      onClick={onOpenPactModal}
                      disabled={isDownloadingPact}
                      icon={isDownloadingPact ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                      iconPosition="start"
                      className="shrink-0 rounded-xl bg-red-700 px-4 text-xs font-extrabold text-white shadow-2xs hover:bg-red-800"
                    >
                      {isDownloadingPact ? 'Mengunduh...' : 'Unduh Pakta A4'}
                    </GlassButton>
                  )}
                </div>
              </div>
            )}

            {currentTab === 'trial' && (
              <div className="grid gap-3.5 md:grid-cols-[1.15fr_0.85fr] animate-in fade-in duration-200">
                {/* RSVP Kehadiran UCL */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                        RSVP Kontingen
                      </p>
                      <p className="mt-0.5 text-sm font-black text-slate-950">
                        Konfirmasi Kehadiran UCL
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        currentTeam.vehicleSurveys?.trialAttendance?.status === 'confirmed'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : currentTeam.vehicleSurveys?.trialAttendance?.status === 'declined'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : 'border-amber-200 bg-amber-50 text-amber-700'
                      }`}
                    >
                      {currentTeam.vehicleSurveys?.trialAttendance?.status === 'confirmed'
                        ? 'Hadir'
                        : currentTeam.vehicleSurveys?.trialAttendance?.status === 'declined'
                        ? 'Tidak Hadir'
                        : 'Belum Konfirmasi'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    Konfirmasi maksimal <strong className="text-slate-800">12 Januari 2027, 23.59 WIB</strong> demi efisiensi alokasi slot arena. {isTrialConfirmationClosed(agendaNow) && "Batas konfirmasi telah lewat; hubungi panitia."}
                  </p>
                  <div className="mt-3.5 grid grid-cols-2 gap-2">
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="md"
                      disabled={isTrialConfirmationClosed(agendaNow)}
                      onClick={() => handleConfirmTrialAttendance(true)}
                      icon={currentTeam.vehicleSurveys?.trialAttendance?.status === 'confirmed' ? <Check className="w-3.5 h-3.5 stroke-3" /> : undefined}
                      iconPosition="start"
                      className={`w-full rounded-xl px-3.5 text-xs font-extrabold ${
                        currentTeam.vehicleSurveys?.trialAttendance?.status === 'confirmed'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      Hadir
                    </GlassButton>
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="md"
                      disabled={isTrialConfirmationClosed(agendaNow)}
                      onClick={() => handleConfirmTrialAttendance(false)}
                      className={`w-full rounded-xl px-3.5 text-xs font-extrabold ${
                        currentTeam.vehicleSurveys?.trialAttendance?.status === 'declined'
                          ? 'bg-red-700 text-white shadow-2xs'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      Tidak Hadir
                    </GlassButton>
                  </div>
                </div>

                {/* Lokasi Arena UCL */}
                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-red-700 ring-1 ring-slate-200/80">
                    <MapPin className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                      Lokasi Arena
                    </p>
                    <p className="mt-0.5 text-sm font-black text-slate-950 leading-snug">
                      {activePhase.venueName}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500 leading-snug">
                      {activePhase.venueAddress}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {currentTab === 'competition' && (
              <div className="grid gap-3.5 md:grid-cols-[1.2fr_0.8fr] animate-in fade-in duration-200">
                {/* Rundown Alur Tampil Hari-H */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-red-700">
                        Alur Tampil Hari-H
                      </p>
                      <p className="mt-0.5 text-sm font-black text-slate-950">
                        Rundown Pergerakan Peleton
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-slate-950 px-2.5 py-1 text-[10px] font-bold text-white">
                      {autoSchedule?.arena || (currentTeam.jenjang === 'SD' ? 'Arena 01' : 'Arena 02')}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {[
                      { num: '01', label: 'Standby Basecamp', time: autoSchedule?.readyBasecamp || '06.30' },
                      { num: '02', label: 'Pemeriksaan DP', time: autoSchedule?.checkDP1 || '07.00' },
                      { num: '03', label: 'Masuk Arena', time: autoSchedule?.enterArena || '07.30' },
                    ].map((step, idx) => (
                      <div
                        key={step.num}
                        className="rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-3 text-center"
                      >
                        <span
                          className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full font-mono text-[10px] font-black ${
                            idx === 0 ? 'bg-red-700 text-white' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {step.num}
                        </span>
                        <p className="mt-2 text-[11px] font-bold text-slate-800 leading-tight">
                          {step.label}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] font-bold text-slate-500 tabular-nums">
                          {step.time}
                        </p>
                      </div>
                    ))}
                  </div>

                  <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                    <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                    <span>Alur menit detail disahkan panitia saat pengundian nomor urut TM.</span>
                  </p>
                </div>

                {/* Arena Perlombaan Hari-H */}
                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-red-700 ring-1 ring-slate-200/80">
                    <MapPin className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                      Arena Perlombaan
                    </p>
                    <p className="mt-0.5 text-sm font-black text-slate-950 leading-snug">
                      {activePhase.venueName}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500 leading-snug">
                      {activePhase.venueAddress}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Unified Survei Armada Kendaraan */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
              <div className="flex flex-col gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-950 text-white">
                    {currentTab === 'tm' ? <Car className="w-4 h-4" /> : <Bus className="w-4 h-4" />}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-[13px] font-black text-slate-950 truncate">
                      {activeVehicleMeta.title}
                    </h4>
                    <p className="text-[11px] font-medium text-slate-500 truncate">
                      {activeVehicleMeta.subtitle}
                    </p>
                  </div>
                </div>
                <span
                  className={`self-start sm:self-center shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold tabular-nums ${
                    activeVehicleTotal > 0
                      ? 'bg-red-50 text-red-700 border border-red-200/70'
                      : 'bg-white text-slate-500 border border-slate-200'
                  }`}
                >
                  {activeVehicleTotal > 0 ? `Total ${activeVehicleTotal} unit` : 'Belum diisi'}
                </span>
              </div>

              <div className="grid gap-2.5 p-3.5 sm:grid-cols-2">
                {activeVehicleMeta.items.map(item => {
                  const ItemIcon = item.icon;
                  const count = Number(activeVehicleCounts[item.key]) || 0;
                  return (
                    <div
                      key={item.key}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                        count > 0
                          ? 'border-slate-300 bg-white shadow-2xs'
                          : 'border-slate-200/70 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                            count > 0
                              ? 'bg-slate-950 text-white'
                              : 'bg-white text-slate-500 ring-1 ring-slate-200'
                          }`}
                        >
                          <ItemIcon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900">{item.label}</p>
                          <p className="truncate text-[10.5px] font-medium text-slate-400">{item.desc}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateVehicleCount(currentTab, item.key, -1)}
                          disabled={count === 0}
                          aria-label={`Kurangi ${item.label}`}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer"
                        >
                          −
                        </button>
                        <span
                          className={`w-6 text-center font-mono text-xs font-black tabular-nums ${
                            count > 0 ? 'text-red-700' : 'text-slate-700'
                          }`}
                        >
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateVehicleCount(currentTab, item.key, 1)}
                          aria-label={`Tambah ${item.label}`}
                          className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-sm font-bold text-white transition hover:bg-red-700 active:scale-95 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Embedded Maps Preview */}
            <div className="relative h-56 overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-100">
              <iframe
                key={activePhase.embedUrl}
                title={`Peta Lokasi ${activePhase.label}`}
                src={activePhase.embedUrl}
                className="block h-full w-full border-0"
                loading="lazy"
              />
              <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-white/80 bg-white/95 px-3 py-1.5 shadow-xs backdrop-blur-sm">
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Peta Lokasi
                </p>
                <p className="text-xs font-black text-slate-950">{activePhase.mapLabel}</p>
              </div>
              <GlassButton
                asChild
                material="tinted"
                size="sm"
                icon={<Navigation className="w-3.5 h-3.5" />}
                iconPosition="start"
                className="absolute bottom-3 right-3 rounded-xl bg-slate-950 px-3.5 text-[11px] font-bold text-white shadow-lg hover:bg-red-700"
              >
                <a
                  href={activePhase.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Mulai Navigasi
                </a>
              </GlassButton>
            </div>
          </div>
        </section>

        {/* KOLOM KANAN: READINESS SCORE & RESOURCE DOCK */}
        <aside className="space-y-4 xl:sticky xl:top-20">
          
          {/* READINESS SCORE CARD */}
          <article className="overflow-hidden rounded-[24px] border border-slate-200/90 bg-white shadow-[0_16px_38px_rgba(15,23,42,0.06)]">
            {/* Header: Clean & Calm Dark Obsidian */}
            <div className="relative overflow-hidden bg-slate-950 p-5 text-white">
              <div className="absolute -right-14 -top-20 h-44 w-44 rounded-full border-28 border-white/[0.035] pointer-events-none" />
              <div className="relative flex items-center justify-between gap-3">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.16em] text-red-400">
                    READINESS SCORE
                  </p>
                  <h3 className="mt-1 text-base font-black tracking-tight text-white">
                    {readinessPercent >= 100 ? (incompleteCadangan > 0 ? 'Lengkapi Cadangan Terisi' : 'Data Wajib Lengkap') : 'Kelengkapan Berkas'}
                  </h3>
                  <p className="mt-0.5 text-[9.5px] font-medium text-slate-400">
                    {readinessPercent >= 100 ? (incompleteCadangan > 0 ? 'Data wajib lengkap; cadangan terisi masih perlu diperiksa' : 'Menunggu / mengikuti verifikasi panitia') : 'Lengkapi data wajib; cadangan opsional'}
                  </p>
                </div>

                {/* Circular Progress Ring */}
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                  <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 36 36">
                    <circle cx="18" cy="18" r="15" fill="none" stroke="#1e293b" strokeWidth="3" />
                    <circle
                      cx="18"
                      cy="18"
                      r="15"
                      fill="none"
                      stroke={readinessPercent >= 100 ? '#10b981' : '#f59e0b'}
                      strokeWidth="3"
                      strokeDasharray={`${(readinessPercent / 100) * 94} 94`}
                      strokeLinecap="round"
                      className="transition-all duration-700 ease-out"
                    />
                  </svg>
                  <span className={`text-[11px] font-black font-mono ${readinessPercent >= 100 ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {readinessPercent}%
                  </span>
                </div>
              </div>
            </div>

            {/* Checklist Breakdown: Clean, Calm & Balanced (No visual noise) */}
            <div className="p-4 space-y-2.5 bg-white">
              {/* Komandan (Danton) */}
              <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <span className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400 block">
                    Komandan (Danton)
                  </span>
                  <p className="truncate text-xs font-black text-slate-900 mt-0.5">
                    {hasDanton ? dantonName : 'Belum diisi'}
                  </p>
                </div>
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    hasDanton ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-400'
                  }`}
                  title={hasDanton ? 'Siap' : 'Belum diisi'}
                >
                  <Check className="w-3 h-3 stroke-3" />
                </span>
              </div>

              {/* 3 Balanced Metric Columns */}
              <div className="grid grid-cols-3 gap-2">
                {/* Pasukan Inti */}
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-center">
                  <span className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                    Pasukan
                  </span>
                  <p className="mt-1 text-xs font-black font-mono text-slate-900">
                    {filledPasukan} <span className="text-[9px] font-normal text-slate-400">/ 21</span>
                  </p>
                  {filledPasukan >= 21 ? (
                    <span className="mt-1 inline-flex items-center gap-0.5 text-[8.5px] font-bold text-emerald-600">
                      <Check className="w-2.5 h-2.5 stroke-3" />
                      <span>Lengkap</span>
                    </span>
                  ) : (
                    <span className="mt-1 inline-flex items-center gap-0.5 text-[8.5px] font-bold text-amber-600">
                      <span>Belum</span>
                    </span>
                  )}
                </div>

                {/* Cadangan */}
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-center">
                  <span className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                    Cadangan
                  </span>
                  <p className="mt-1 text-xs font-black font-mono text-slate-900">
                    {filledCadangan} <span className="text-[9px] font-normal text-slate-400">/ 3</span>
                  </p>
                  {filledCadangan >= 3 ? (
                    <span className="mt-1 inline-flex items-center gap-0.5 text-[8.5px] font-bold text-emerald-600">
                      <Check className="w-2.5 h-2.5 stroke-3" />
                      <span>Lengkap</span>
                    </span>
                  ) : (
                    <span className="mt-1 inline-flex items-center gap-0.5 text-[8.5px] font-bold text-slate-500">
                      <span>{incompleteCadangan > 0 ? `${incompleteCadangan} belum lengkap` : 'Opsional'}</span>
                    </span>
                  )}
                </div>

                {/* Berkas */}
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-center">
                  <span className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                    Berkas
                  </span>
                  <p className="mt-1 text-xs font-black font-mono text-slate-900">
                    {filledDocs} <span className="text-[9px] font-normal text-slate-400">/ 4</span>
                  </p>
                  {filledDocs >= 4 ? (
                    <span className="mt-1 inline-flex items-center gap-0.5 text-[8.5px] font-bold text-emerald-600">
                      <Check className="w-2.5 h-2.5 stroke-3" />
                      <span>Lengkap</span>
                    </span>
                  ) : (
                    <span className="mt-1 inline-flex items-center gap-0.5 text-[8.5px] font-bold text-amber-600">
                      <span>Belum</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons: Clean & Elegant */}
            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 px-4 py-3 bg-white">
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                onClick={() => setActiveTab('roster')}
                icon={<ArrowRight className="w-3 h-3" />}
                iconPosition="end"
                className="w-full rounded-xl bg-red-700 px-3 text-[9.5px] font-black text-white shadow-2xs hover:bg-red-800"
              >
                Kelola Personel
              </GlassButton>
              <GlassButton
                type="button"
                material="tinted"
                size="sm"
                onClick={() => setActiveTab('documents')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 text-[9.5px] font-black text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              >
                Lihat Berkas
              </GlassButton>
            </div>
          </article>

          <RegistrationReceiptCard currentTeam={currentTeam} />

          {/* PENDAMPING PELETON - LO & POSKO BANTUAN */}
          <article className="overflow-hidden rounded-[24px] border border-slate-200/90 bg-white shadow-[0_14px_34px_rgba(15,23,42,0.055)]">
            {/* Header Card */}
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white shadow-2xs">
                <UserCheck className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-red-700">
                  Layanan Kontingen
                </p>
                <h4 className="text-sm font-black tracking-tight text-slate-950">
                  LO &amp; Posko Bantuan
                </h4>
              </div>
            </div>

            <div className="p-4 space-y-3">
              {/* LIAISON OFFICER (LO PELETON) */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                {isLoAssigned ? (
                  <div className="flex items-center gap-3.5">
                    {loPhoto ? (
                      <img
                        src={loPhoto}
                        alt={loDisplayName}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover object-top ring-1 ring-slate-200"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(loDisplayName)}&background=0f172a&color=fff&bold=true`;
                        }}
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-slate-900 to-slate-800 font-mono text-sm font-black text-white shadow-2xs ring-1 ring-slate-950/10">
                        {loInitials}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                        {loRole || 'Liaison Officer'}
                      </span>
                      <h5 className="mt-1 text-sm font-black text-slate-950 leading-snug truncate">
                        {loDisplayName}
                      </h5>
                      <p className="text-[11px] font-medium text-slate-500">
                        Panitia LBB · Kampus Sedayu
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200">
                      <UserCheck className="w-4.5 h-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h5 className="text-xs font-black text-slate-950">
                        Penetapan saat TM
                      </h5>
                      <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                        LO peleton diperkenalkan langsung saat Technical Meeting.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Support Channels */}
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
                {/* SEKRETARIAT & PENDAFTARAN */}
                <a
                  href="https://wa.me/6281947491505"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-3 p-3.5 transition hover:bg-slate-50 cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition group-hover:bg-red-700 group-hover:text-white">
                      <Phone className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-950 group-hover:text-red-700 transition">
                        Sekretariat &amp; Pendaftaran
                      </p>
                      <p className="mt-0.5 text-[11px] font-mono text-slate-500">
                        0819-4749-1505 · Admin Tonti
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-red-700" />
                </a>

                {/* POSKO MEDIS & EVAKUASI */}
                <div className="flex items-start gap-3 p-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700">
                    <HeartPulse className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-slate-950 leading-snug">
                      Posko Medis &amp; Evakuasi
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500 leading-snug">
                      PMR / KSR Siaga Ambulans
                    </p>
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-red-50 border border-red-200/70 px-2 py-0.5 text-[10px] font-bold text-red-700">
                      <MapPin className="w-2.5 h-2.5" />
                      <span>Arena Sedayu</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </aside>

      </div>
    </div>
  );
}
