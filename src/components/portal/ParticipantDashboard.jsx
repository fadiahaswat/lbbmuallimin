import { isDigitalUploadClosed } from '../../data/tmSchedule.mjs';
import { comparePeleton, compareDanton, eligibleDanton, isFinalScore } from '@/utils/competitionRanking.js';
import React, { useState, useEffect, useRef } from 'react';
import { appAlert } from '../../utils/appDialog.js';
import {
  Users,
  Upload,
  CheckCircle2,
  Sparkles,
  AlertTriangle,
  Shield,
  X,
  ArrowRight,
  Check,
  LogOut
} from 'lucide-react';
import { useCompetition } from '../../context/CompetitionContext.jsx';
import { evaluateParticipantScoreRelease } from '../../context/scoringActions.js';
import { EVENT } from '../../config.js';
import { formatImageUrl } from '../../services/sheetService.js';
import SimpaskorSidebarLayout from '../navigation/SimpaskorSidebarLayout.jsx';

import OverviewTab from './participant/tabs/OverviewTab.jsx';
import IdCardTab from './participant/tabs/IdCardTab.jsx';
import RosterTab from './participant/tabs/RosterTab.jsx';
import DocumentsTab from './participant/tabs/DocumentsTab.jsx';
import ScoresTab from './participant/tabs/ScoresTab.jsx';
import MateriTemaTab from './participant/tabs/MateriTemaTab.jsx';
import DenahBasecampTab from './participant/tabs/DenahBasecampTab.jsx';
import BacaPerpangTab from './participant/tabs/BacaPerpangTab.jsx';
import UnduhanTab from './participant/tabs/UnduhanTab.jsx';
import TeamProfileHeader from './participant/components/TeamProfileHeader.jsx';
import PhysicalIntegrityPactModal from './participant/components/PhysicalIntegrityPactModal.jsx';
import ReplaceDantonModal from './participant/components/ReplaceDantonModal.jsx';
import { GlassButton } from '@/components/liquid-glass';

export default function ParticipantDashboard() {
  const {
    currentTeam: contextCurrentTeam,
    teams,
    currentUser,
    currentTeamId,
    setCurrentTeamId,
    updateTeamFiles,
    updateTeamRoster,
    replaceTeamDanton,
    updateTeamProfile,
    updateTeamVehicleSurvey,
    scores,
    staging,
    participantScoreMeta,
    pullFromGoogleSheet,
    setActiveView,
    openModal,
    logoutTeam,
    settings
  } = useCompetition();

  // Secure currentTeam resolver: ensure participant can ONLY access their own authorized team (IDOR Defense)
  const currentTeam = React.useMemo(() => {
    // 1. Jika pengguna login sebagai peserta, kunci akses secara ketat ke tim miliknya
    if (currentUser?.role === 'peserta') {
      const authorizedTeam = teams?.find(t => 
        (currentUser.teamId && t.id === currentUser.teamId) ||
        (currentUser.email && t.email && t.email.toLowerCase().trim() === currentUser.email.toLowerCase().trim()) ||
        (currentUser.regCode && String(t.regCode || '').trim().toUpperCase() === String(currentUser.regCode).trim().toUpperCase())
      );
      return authorizedTeam || null;
    }

    // 2. Jika staff/admin/superadmin, izinkan melihat tim yang dipilih secara administratif
    if (['admin', 'superadmin'].includes(currentUser?.role)) {
      if (currentTeamId) {
        const byId = teams?.find(t => t.id === currentTeamId);
        if (byId) return byId;
      }
      if (contextCurrentTeam) return contextCurrentTeam;
    }

    // 3. Fallback jika contextCurrentTeam cocok dengan currentTeamId yang terverifikasi
    if (contextCurrentTeam && contextCurrentTeam.id === currentTeamId) {
      return contextCurrentTeam;
    }

    return null;
  }, [contextCurrentTeam, currentTeamId, teams, currentUser]);

  // Keep currentTeamId synchronized if resolved
  React.useEffect(() => {
    if (currentTeam && currentTeam.id !== currentTeamId && setCurrentTeamId) {
      setCurrentTeamId(currentTeam.id);
    }
  }, [currentTeam, currentTeamId, setCurrentTeamId]);

  const eventDates = settings?.eventDates || {};
  const tmDate = eventDates.technicalMeetingDate || EVENT.TECHNICAL_MEETING_DATE;
  const tmTime = eventDates.technicalMeetingTime || EVENT.TECHNICAL_MEETING_TIME;
  const trialDate = eventDates.fieldTrialDate || EVENT.FIELD_TRIAL_DATE;
  const trialTime = eventDates.fieldTrialTime || EVENT.FIELD_TRIAL_TIME_RANGE;
  const compDate = eventDates.competitionDate || EVENT.COMPETITION_DATE;
  const compTime = eventDates.competitionTimeRange || EVENT.COMPETITION_TIME_RANGE;

  const [activeTab, setActiveTab] = useState(() => {
    try {
      return localStorage.getItem('lbb_participant_active_tab') || 'overview';
    } catch {
      return 'overview';
    }
  });

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    try {
      localStorage.setItem('lbb_participant_active_tab', tabId);
    } catch {}
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem('lbb_participant_active_tab');
      if (stored && ['overview', 'roster', 'documents', 'materi_tema', 'denah_basecamp', 'baca_perpang', 'unduhan', 'scores'].includes(stored)) {
        setActiveTab(stored);
      }
    } catch {}
  }, []);
  const [scheduleTab, setScheduleTab] = useState('tm'); // 'tm' | 'trial' | 'competition'
  const [uploadToast, setUploadToast] = useState('');

  const [isEditingRoster, setIsEditingRoster] = useState(false);
  const [rosterDraft, setRosterDraft] = useState(null);

  const fileInputRef = useRef(null);
  const [currentUploadKey, setCurrentUploadKey] = useState(null);

  const rosterPhotoInputRef = useRef(null);
  const [rosterPhotoTarget, setRosterPhotoTarget] = useState(null); // { type: 'danton' | 'pasukan' | 'cadangan' | 'official', id?: string, index?: number }

  const [draggedMember, setDraggedMember] = useState(null);
  const [dragOverTarget, setDragOverTarget] = useState(null);

  const [isPactModalOpen, setIsPactModalOpen] = useState(false);
  const [isReplaceDantonOpen, setIsReplaceDantonOpen] = useState(false);
  const [isDownloadingPact, setIsDownloadingPact] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleDownloadPact = async () => {
    if (!currentTeam || isDownloadingPact) return;
    setIsDownloadingPact(true);
    try {
      const { downloadIntegrityPactPDF } = await import('../../utils/downloadIntegrityPactPDF.js');
      await downloadIntegrityPactPDF(currentTeam);
    } catch (err) {
      console.error('Gagal generate PDF Pakta:', err);
      // Fallback: buka modal cetak jika html2canvas terhalang
      setIsPactModalOpen(true);
    } finally {
      setIsDownloadingPact(false);
    }
  };

  // Batas unggah dan perubahan personel mandiri: 10 Januari, 23.59 WIB.
  const isPastTMCutoff = isDigitalUploadClosed();
  const isRosterLocked = Boolean(currentTeam?.isRosterLocked || isPastTMCutoff);

  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const rawLogoUrl = currentTeam?.files?.schoolLogo?.url || currentTeam?.file_logo_sekolah || currentTeam?.logoUrl || '';
  const hasLogo = Boolean(rawLogoUrl && rawLogoUrl !== '#' && !rawLogoUrl.startsWith('#'));
  const logoFormattedUrl = hasLogo ? formatImageUrl(rawLogoUrl) : '';

  useEffect(() => {
    setLogoLoadFailed(false);
  }, [rawLogoUrl]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const autoPulledReleaseRef = useRef(false);

  const rawTeamScore = currentTeam?.id
    ? (scores[currentTeam.id] || (currentTeam.id === 'team-sd-01' ? scores['team-sd-1'] : null))
    : null;
  const currentStagingRecord = currentTeam?.id ? (staging?.[currentTeam.id] || null) : null;
  const isStaffViewer = ['admin', 'superadmin', 'juri', 'penginput', 'verifikator', 'finalisator'].includes(currentUser?.role);

  const scoreReleaseInfo = (() => {
    const localEval = evaluateParticipantScoreRelease(rawTeamScore, currentStagingRecord, settings, nowMs);
    if (rawTeamScore || !participantScoreMeta) return localEval;
    const metaReleaseMs = participantScoreMeta.releaseAtIso ? new Date(participantScoreMeta.releaseAtIso).getTime() : NaN;
    const hasMetaRelease = Number.isFinite(metaReleaseMs) && metaReleaseMs > 0;
    const liveRemainingMs = hasMetaRelease ? Math.max(0, metaReleaseMs - nowMs) : 0;
    const isWindowElapsed = hasMetaRelease && liveRemainingMs === 0;
    return {
      ...localEval,
      ...participantScoreMeta,
      remainingMs: liveRemainingMs,
      reason: (participantScoreMeta.reason === 'waiting_release_window' && isWindowElapsed)
        ? 'rolling_release_ready'
        : participantScoreMeta.reason,
    };
  })();

  const canViewTeamScore = Boolean(isStaffViewer || scoreReleaseInfo.isReleased);
  const canShowRank = Boolean(isStaffViewer || scoreReleaseInfo.canShowRank);

  // Hitung mundur live saat peserta membuka tab Nilai dan sedang menunggu jeda 1 jam pascatampil
  useEffect(() => {
    if (activeTab !== 'scores' || settings?.announcementPublished || isStaffViewer) return;
    if (scoreReleaseInfo.isReleased) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [activeTab, settings?.announcementPublished, isStaffViewer, scoreReleaseInfo.isReleased]);

  // Tarik ulang skor dari server otomatis tepat saat jeda 1 jam pascatampil berakhir
  useEffect(() => {
    if (
      !isStaffViewer &&
      !rawTeamScore &&
      scoreReleaseInfo.reason === 'rolling_release_ready' &&
      !autoPulledReleaseRef.current &&
      typeof pullFromGoogleSheet === 'function'
    ) {
      autoPulledReleaseRef.current = true;
      pullFromGoogleSheet().catch(() => {});
    }
  }, [isStaffViewer, rawTeamScore, scoreReleaseInfo.reason, pullFromGoogleSheet]);

  // Autosave roster draft to localStorage whenever rosterDraft changes during editing
  useEffect(() => {
    if (!isEditingRoster || !rosterDraft || !currentTeam?.id) return;
    try {
      const draftKey = `lbb_roster_draft_${currentTeam.id}`;
      // Clean clone without giant base64 if needed, but standard photos are fine
      localStorage.setItem(draftKey, JSON.stringify(rosterDraft));
    } catch (e) {
      console.warn('Failed saving roster draft:', e);
    }
  }, [rosterDraft, isEditingRoster, currentTeam?.id]);

  if (!currentTeam) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-24 h-24 rounded-full bg-red-50 border border-red-200 flex items-center justify-center p-2 mb-4 shadow-xs overflow-hidden">
          <picture>
            <source srcSet="/fotoslide/5.webp" type="image/webp" />
            <img
              src="/fotoslide/5.png"
              alt="Paskibra Cadet"
              className="w-full h-full object-contain object-top"
              loading="lazy"
              decoding="async"
            />
          </picture>
        </div>
        <h3 className="text-2xl font-black text-slate-900 uppercase">Belum Ada Peleton Terdaftar</h3>
        <p className="text-slate-500 text-sm max-w-md mt-1 mb-6">
          {settings?.registrationOpen === true
            ? 'Akun Anda belum memiliki peleton yang didaftarkan. Daftarkan peleton sekolah Anda untuk mengikuti perlombaan.'
            : 'Pendaftaran telah ditutup. Masuk dengan akun Google yang terdaftar atau hubungi panitia jika peleton Anda tidak ditemukan.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <GlassButton
            type="button"
            material="tinted"
            size="md"
            onClick={() => openModal('auth')}
            className="px-6 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs uppercase tracking-wider shadow-md"
          >
            Masuk Akun Peleton
          </GlassButton>
          {settings?.registrationOpen === true && <GlassButton
            type="button"
            material="tinted"
            size="md"
            onClick={() => setActiveView('register')}
            className="px-6 bg-red-700 hover:bg-red-600 text-white font-bold rounded-xl text-xs uppercase tracking-wider shadow-md"
          >
            Daftar Peleton Sekarang
          </GlassButton>}
          <GlassButton
            type="button"
            material="tinted"
            size="md"
            onClick={() => setActiveView('landing')}
            className="px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs uppercase tracking-wider"
          >
            Kembali ke Beranda
          </GlassButton>
        </div>
      </div>
    );
  }

  const teamScore = (() => {
    if (!rawTeamScore || !canViewTeamScore) return null;
    if (!canShowRank) {
      return {
        ...rawTeamScore,
        rank: null,
        dantonRank: null,
        awardTitle: '',
        stagingDurationSeconds: staging?.[currentTeam.id]?.durationSeconds ?? null,
      };
    }
    const jKey = currentTeam.jenjang || 'SMP';
    const jenjangScored = (teams || [])
      .filter(t => t.jenjang === jKey && isFinalScore(scores[t.id]))
      .map(t => {
        const s = scores[t.id];
        const jr = s.juries || {};
        const j1P = Number(jr.pos1?.peletonTotal ?? jr.pos1?.total ?? s.pbb?.j1 ?? 0);
        const j2P = Number(jr.pos2?.peletonTotal ?? jr.pos2?.total ?? s.pbb?.j2 ?? 0);
        const j3P = Number(jr.pos3?.peletonTotal ?? s.pbb?.j3 ?? 0);
        const nilaiMurniPeleton = Number(s.nilaiMurniPeleton ?? ((j1P + j2P + j3P) || Number(s.pbb?.total || 0)));
        const peletonPenalty = Number(s.penalties?.peletonPenalty ?? s.penalties?.totalPenalty ?? 0);
        const nilaiAkhirPeleton = Number(s.nilaiAkhirPeleton ?? Math.max(0, parseFloat((nilaiMurniPeleton - peletonPenalty).toFixed(2))));

        const j1D = Number(jr.pos1?.dantonTotal ?? 0);
        const j2D = Number(jr.pos2?.dantonTotal ?? 0);
        const j3D = Number(jr.pos3?.dantonTotal ?? jr.pos3?.total ?? s.danton?.total ?? 0);
        const nilaiMurniDanton = Number(s.nilaiMurniDanton ?? parseFloat((j1D + j2D + j3D).toFixed(2)));
        const dantonPenalty = Number(s.penalties?.dantonPenalty ?? 0);
        const nilaiAkhirDanton = Number(s.nilaiAkhirDanton ?? Math.max(0, parseFloat((nilaiMurniDanton - dantonPenalty).toFixed(2))));

        const dantonMateri =
          Number(jr.pos1?.dantonRubricScores?.materi || 0) +
          Number(jr.pos2?.dantonRubricScores?.materi || 0) +
          Number(jr.pos3?.dantonRubricScores?.materi || s.danton?.rubricScores?.materi || 0);
        const dantonVokal =
          Number(jr.pos1?.dantonRubricScores?.vokal || 0) +
          Number(jr.pos2?.dantonRubricScores?.vokal || 0) +
          Number(jr.pos3?.dantonRubricScores?.vokal || s.danton?.rubricScores?.vokal || 0);

        return {
          id: t.id,
          scoreData: s,
          nilaiAkhirPeleton,
          nilaiMurniPeleton,
          peletonPenalty,
          nilaiAkhirDanton,
          nilaiMurniDanton,
          dantonPenalty,
          dantonMateri,
          dantonVokal,
        };
      });

    const peletonRanked = [...jenjangScored].sort(comparePeleton);

    const dantonRanked = [...jenjangScored].filter(eligibleDanton).sort(compareDanton);

    const pRankIdx = peletonRanked.findIndex(x => x.id === currentTeam.id);
    const dRankIdx = dantonRanked.findIndex(x => x.id === currentTeam.id);
    const computedRank = rawTeamScore.rank || (pRankIdx !== -1 ? pRankIdx + 1 : null);
    const computedDantonRank = eligibleDanton(rawTeamScore) ? (rawTeamScore.dantonRank || (dRankIdx !== -1 ? dRankIdx + 1 : null)) : null;

    let computedAwardTitle = rawTeamScore.awardTitle || '';
    if (!computedAwardTitle && computedRank) {
      if (computedRank === 1) computedAwardTitle = `JUARA UTAMA 1 ${jKey}`;
      else if (computedRank === 2) computedAwardTitle = `JUARA UTAMA 2 ${jKey}`;
      else if (computedRank === 3) computedAwardTitle = `JUARA UTAMA 3 ${jKey}`;
      else if (computedRank === 4) computedAwardTitle = `JUARA HARAPAN 1 ${jKey}`;
      else if (computedRank === 5) computedAwardTitle = `JUARA HARAPAN 2 ${jKey}`;
      else if (computedRank === 6) computedAwardTitle = `JUARA HARAPAN 3 ${jKey}`;
      else computedAwardTitle = `PERINGKAT #${computedRank} ${jKey}`;
    }

    return {
      ...rawTeamScore,
      rank: computedRank,
      dantonRank: computedDantonRank,
      awardTitle: computedAwardTitle,
      stagingDurationSeconds: staging?.[currentTeam.id]?.durationSeconds ?? null,
    };
  })();

  const availableClassOptions = currentTeam.jenjang === 'SD'
    ? ['1', '2', '3', '4', '5', '6']
    : ['7', '8', '9'];

  function initRosterDraft() {
    const existing = currentTeam.roster || {};
    // ensure danton
    const danton = {
      name: (existing.danton?.name || currentTeam.dantonName || '').trim().toUpperCase(),
      nisn: existing.danton?.nisn || '',
      birthPlace: existing.danton?.birthPlace || '',
      birthDate: existing.danton?.birthDate || '',
      class: existing.danton?.class || '',
      medicalHistory: existing.danton?.medicalHistory || '',
      photo: existing.danton?.photo || null,
    };
    // ensure 21 pasukan
    let pasukan = Array.isArray(existing.pasukan) ? [...existing.pasukan] : [];
    if (pasukan.length < 21) {
      const needed = 21 - pasukan.length;
      for (let i = 0; i < needed; i++) {
        const totalIdx = pasukan.length + 1;
        const saf = Math.ceil(totalIdx / 7);
        const banjar = ((totalIdx - 1) % 7) + 1;
        pasukan.push({
          id: `p-${totalIdx}`,
          safNumber: saf,
          banjarNumber: banjar,
          name: '',
          nisn: '',
          birthPlace: '',
          birthDate: '',
          class: '',
          medicalHistory: '',
          photo: null,
        });
      }
    } else {
      pasukan = pasukan.map((p) => ({
        ...p,
        name: p.name || '',
        nisn: p.nisn || '',
        birthPlace: p.birthPlace || '',
        birthDate: p.birthDate || '',
        class: p.class || '',
        medicalHistory: p.medicalHistory || '',
        photo: p.photo || null,
      }));
    }
    // ensure 3 cadangan
    let cadangan = Array.isArray(existing.cadangan) ? [...existing.cadangan] : [];
    if (cadangan.length < 3) {
      const needed = 3 - cadangan.length;
      for (let i = 0; i < needed; i++) {
        const idx = cadangan.length + 1;
        cadangan.push({
          id: `c-${idx}`,
          name: '',
          nisn: '',
          birthPlace: '',
          birthDate: '',
          class: '',
          medicalHistory: '',
          photo: null,
        });
      }
    } else {
      cadangan = cadangan.map((c) => ({
        ...c,
        name: c.name || '',
        nisn: c.nisn || '',
        birthPlace: c.birthPlace || '',
        birthDate: c.birthDate || '',
        class: c.class || '',
        medicalHistory: c.medicalHistory || '',
        photo: c.photo || null,
      }));
    }
    // ensure officials (3 orang: 1 Official Utama + 2 Tim Pendukung)
    let officials = Array.isArray(existing.officials) ? [...existing.officials] : [];
    const defaultTemplates = [
      { id: 'off-1', name: '', phone: '', role: 'Official (Pelatih / Pembina)', category: 'official' },
      { id: 'off-2', name: '', phone: '', role: 'Pendukung 1 (Medis / Dokum)', category: 'pendukung' },
      { id: 'off-3', name: '', phone: '', role: 'Pendukung 2 (Medis / Dokum)', category: 'pendukung' },
    ];

    for (let i = 0; i < 3; i++) {
      if (!officials[i]) {
        officials[i] = { ...defaultTemplates[i] };
      } else {
        officials[i] = {
          ...defaultTemplates[i],
          ...officials[i],
          role: officials[i].role || defaultTemplates[i].role,
          category: i === 0 ? 'official' : 'pendukung',
        };
      }
    }
    officials = officials.slice(0, 3);

    // Check if there is an existing unsaved roster draft in localStorage for this team
    try {
      const draftKey = `lbb_roster_draft_${currentTeam.id}`;
      const savedDraft = localStorage.getItem(draftKey);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        if (parsed?.danton && parsed?.pasukan) {
          setRosterDraft(parsed);
          setIsEditingRoster(true);
          setUploadToast('Draft susunan personel Anda sebelumnya berhasil dipulihkan!');
          setTimeout(() => setUploadToast(''), 4000);
          return;
        }
      }
    } catch (e) {}

    setRosterDraft({ danton, pasukan, cadangan, officials });
    setIsEditingRoster(true);
  }

  function handleSaveRoster() {
    if (!rosterDraft || isDigitalUploadClosed()) return;
    const isPhotoValid = (url) => {
      if (!url || typeof url !== 'string') return false;
      if (url === '#' || url.startsWith('#')) return false;
      if (url.includes('ui-avatars.com')) return false;
      if (url.includes('drive.google.com/open?id=')) return false;
      return true;
    };
    const isNameValid = (val) => {
      const n = typeof val === 'string' ? val.trim() : '';
      return n.length > 0 && n !== '-' && n.toLowerCase() !== 'belum diisi';
    };

    // Validasi: yang wajib hanya Foto & Nama (NISN, Kelas, TTL, Catatan Medis, Peran, WA opsional)
    const incompleteSlots = [];
    const checkPair = (label, person) => {
      if (!person) return;
      const hasName = isNameValid(person.name);
      const hasPhoto = isPhotoValid(person.photo);
      if (hasName && !hasPhoto) incompleteSlots.push(`${label} (foto belum diunggah)`);
      else if (!hasName && hasPhoto) incompleteSlots.push(`${label} (nama belum diisi)`);
    };

    checkPair('Danton', rosterDraft.danton);
    (rosterDraft.officials || []).forEach((off, idx) => {
      const label = idx === 0 ? 'Official' : idx === 1 ? 'Pendukung Medis' : 'Pendukung Dokumentasi';
      checkPair(label, off);
    });
    (rosterDraft.pasukan || []).forEach((p) => {
      checkPair(`Saf ${p.safNumber} Banjar ${p.banjarNumber}`, p);
    });
    (rosterDraft.cadangan || []).forEach((c, idx) => {
      checkPair(`Cadangan ${idx + 1}`, c);
    });

    if (incompleteSlots.length > 0) {
      const preview = incompleteSlots.slice(0, 5).join(', ');
      const more = incompleteSlots.length > 5 ? ` (+${incompleteSlots.length - 5} lainnya)` : '';
      appAlert(
        `Setiap personel yang diisi wajib melengkapi Foto dan Nama (data lain opsional). Lengkapi terlebih dahulu: ${preview}${more}.`,
        { title: 'Foto & Nama Wajib Dilengkapi', variant: 'warning' }
      );
      return;
    }

    updateTeamRoster(currentTeam.id, rosterDraft);
    try {
      localStorage.removeItem(`lbb_roster_draft_${currentTeam.id}`);
    } catch (e) {}
    setIsEditingRoster(false);
    setUploadToast('Susunan 25 personel peleton & foto berhasil disimpan!');
    setTimeout(() => setUploadToast(''), 4000);
  }

  function handleCancelRoster() {
    setIsEditingRoster(false);
    setDraggedMember(null);
    setDragOverTarget(null);
  }

  function handleDiscardRosterDraft() {
    try {
      localStorage.removeItem(`lbb_roster_draft_${currentTeam.id}`);
    } catch (e) {}
    setIsEditingRoster(false);
    setRosterDraft(null);
    setDraggedMember(null);
    setDragOverTarget(null);
    setUploadToast('Draft sementara personel telah dibatalkan & dibersihkan.');
    setTimeout(() => setUploadToast(''), 3000);
  }

  function triggerFileUpload(key) {
    if (isDigitalUploadClosed()) { appAlert("Batas unggah berkas telah lewat. Hubungi panitia.", {variant:"warning"}); return; }
    setCurrentUploadKey(key);
    fileInputRef.current?.click();
  }

  function handleFileSelected(e) {
    if (isDigitalUploadClosed()) { e.target.value = ""; appAlert("Batas unggah berkas telah lewat. Hubungi panitia.", {variant:"warning"}); return; }
    const file = e.target.files?.[0];
    if (file && currentUploadKey) {
      // Sesuai Juknis Pendaftaran Bab A.6:
      // - Surat Tugas/Rekomendasi (recommendationLetter) & Bukti Transfer (paymentProof): maks. 2 MB
      // - Kartu Pelajar Danton (dantonCard) & Logo Sekolah (schoolLogo): maks. 3 MB
      const is2MbDoc = ['recommendationLetter', 'paymentProof'].includes(currentUploadKey);
      const maxBytes = (is2MbDoc ? 2 : 3) * 1024 * 1024;
      if (file.size > maxBytes) {
        appAlert(`Ukuran berkas melebihi batas maksimal ${is2MbDoc ? 2 : 3} MB sesuai Juknis Pendaftaran. Silakan kompres berkas terlebih dahulu.`, { title: 'Ukuran Berkas Terlalu Besar', variant: 'warning' });
        return;
      }
      const isPaymentProof = currentUploadKey === 'paymentProof';
      const isAllowedType = isPaymentProof
        ? (file.type?.startsWith('image/') || /\.(jpg|jpeg|png)$/i.test(file.name))
        : (file.type?.startsWith('image/') || file.type === 'application/pdf' || /\.(jpg|jpeg|png|webp|pdf)$/i.test(file.name));
      if (!isAllowedType) {
        appAlert(
          isPaymentProof
            ? 'Format bukti transfer tidak didukung. Gunakan format JPG atau PNG (Maks. 2 MB).'
            : 'Format berkas tidak didukung. Gunakan format PDF, JPG, atau PNG.',
          { title: 'Format Tidak Didukung', variant: 'warning' }
        );
        return;
      }
      const isImg = file.type?.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
      if (isImg) {
        const reader = new FileReader();
        reader.onload = uploadEvent => {
          const img = new Image();
          img.onload = () => {
            const MAX_DIM = 640;
            let width = img.width;
            let height = img.height;
            if (width > MAX_DIM || height > MAX_DIM) {
              if (width > height) {
                height = Math.round((height * MAX_DIM) / width);
                width = MAX_DIM;
              } else {
                width = Math.round((width * MAX_DIM) / height);
                height = MAX_DIM;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            // Jika file asli adalah PNG, pertahankan format image/png agar transparansi (alpha channel) TIDAK menjadi hitam!
            const isPng = file.type === 'image/png' || (file.name && file.name.toLowerCase().endsWith('.png'));
            const compressedUrl = isPng
              ? canvas.toDataURL('image/png')
              : canvas.toDataURL('image/jpeg', 0.8);

            const estKb = Math.round((compressedUrl.length * 0.75) / 1024);

            const fileData = {
              name: file.name,
              size: `${estKb} KB (Compressed)`,
              uploadedAt: new Date().toISOString(),
              url: compressedUrl,
            };
            updateTeamFiles(currentTeam.id, currentUploadKey, fileData);
            setUploadToast(`Berkas "${file.name}" berhasil diunggah!`);
            setTimeout(() => setUploadToast(''), 4000);
          };
          img.onerror = () => {
            const fileData = {
              name: file.name,
              size: (file.size / 1024).toFixed(1) + ' KB',
              uploadedAt: new Date().toISOString(),
              url: uploadEvent.target?.result || '#',
            };
            updateTeamFiles(currentTeam.id, currentUploadKey, fileData);
            setUploadToast(`Berkas "${file.name}" berhasil diunggah!`);
            setTimeout(() => setUploadToast(''), 4000);
          };
          img.src = uploadEvent.target?.result;
        };
        reader.readAsDataURL(file);
      } else {
        const reader = new FileReader();
        reader.onload = uploadEvent => {
          const fileData = {
            name: file.name,
            size: (file.size / 1024).toFixed(1) + ' KB',
            uploadedAt: new Date().toISOString(),
            url: uploadEvent.target?.result || '#',
          };
          updateTeamFiles(currentTeam.id, currentUploadKey, fileData);
          setUploadToast(`Berkas "${file.name}" berhasil diunggah!`);
          setTimeout(() => setUploadToast(''), 4000);
        };
        reader.readAsDataURL(file);
      }
    }
  }

  function triggerRosterPhotoUpload(target) {
    setRosterPhotoTarget(target);
    rosterPhotoInputRef.current?.click();
  }

  function handleRosterPhotoSelected(e) {
    const file = e.target.files?.[0];
    if (file && rosterPhotoTarget && rosterDraft) {
      const reader = new FileReader();
      reader.onload = uploadEvent => {
        const img = new Image();
        img.onload = () => {
          const MAX_DIM = 400;
          let width = img.width;
          let height = img.height;
          if (width > MAX_DIM || height > MAX_DIM) {
            if (width > height) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            } else {
              width = Math.round((width * MAX_DIM) / height);
              height = MAX_DIM;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const photoUrl = canvas.toDataURL('image/jpeg', 0.65);

          if (rosterPhotoTarget.type === 'danton') {
            setRosterDraft({
              ...rosterDraft,
              danton: { ...rosterDraft.danton, photo: photoUrl }
            });
          } else if (rosterPhotoTarget.type === 'pasukan') {
            const updated = rosterDraft.pasukan.map(p =>
              p.id === rosterPhotoTarget.id ? { ...p, photo: photoUrl } : p
            );
            setRosterDraft({ ...rosterDraft, pasukan: updated });
          } else if (rosterPhotoTarget.type === 'cadangan') {
            const updated = rosterDraft.cadangan.map((c, idx) =>
              idx === rosterPhotoTarget.index ? { ...c, photo: photoUrl } : c
            );
            setRosterDraft({ ...rosterDraft, cadangan: updated });
          } else if (rosterPhotoTarget.type === 'official') {
            const updated = rosterDraft.officials.map((o, idx) =>
              idx === rosterPhotoTarget.index ? { ...o, photo: photoUrl } : o
            );
            setRosterDraft({ ...rosterDraft, officials: updated });
          }
          setUploadToast(`Pasfoto berhasil dipasang! Klik Simpan untuk memperbarui.`);
          setTimeout(() => setUploadToast(''), 4000);
        };
        img.onerror = () => {
          const photoUrl = uploadEvent.target?.result;
          if (rosterPhotoTarget.type === 'danton') {
            setRosterDraft({
              ...rosterDraft,
              danton: { ...rosterDraft.danton, photo: photoUrl }
            });
          } else if (rosterPhotoTarget.type === 'pasukan') {
            const updated = rosterDraft.pasukan.map(p =>
              p.id === rosterPhotoTarget.id ? { ...p, photo: photoUrl } : p
            );
            setRosterDraft({ ...rosterDraft, pasukan: updated });
          } else if (rosterPhotoTarget.type === 'cadangan') {
            const updated = rosterDraft.cadangan.map((c, idx) =>
              idx === rosterPhotoTarget.index ? { ...c, photo: photoUrl } : c
            );
            setRosterDraft({ ...rosterDraft, cadangan: updated });
          } else if (rosterPhotoTarget.type === 'official') {
            const updated = rosterDraft.officials.map((o, idx) =>
              idx === rosterPhotoTarget.index ? { ...o, photo: photoUrl } : o
            );
            setRosterDraft({ ...rosterDraft, officials: updated });
          }
          setUploadToast(`Pasfoto berhasil dipasang! Klik Simpan untuk memperbarui.`);
          setTimeout(() => setUploadToast(''), 4000);
        };
        img.src = uploadEvent.target?.result;
      };
      reader.readAsDataURL(file);
    }
  }

  function handleReplaceDanton(payload) {
    if (isDigitalUploadClosed() || !currentTeam?.id || !replaceTeamDanton) return { success: false };
    const res = replaceTeamDanton(currentTeam.id, payload);
    if (res?.success) {
      try {
        localStorage.removeItem(`lbb_roster_draft_${currentTeam.id}`);
      } catch (e) {}
      if (isEditingRoster && res.team?.roster) {
        setRosterDraft(res.team.roster);
      }
      const nextName = res.team?.roster?.danton?.name || res.team?.dantonName || 'Danton Baru';
      setUploadToast(
        payload.mode === 'swap'
          ? `Danton berhasil ditukar! Komandan baru: ${nextName}`
          : `Data Danton berhasil diganti menjadi ${nextName}!`
      );
      setTimeout(() => setUploadToast(''), 4500);
    }
    return res;
  }

  function swapRosterMembers(source, target) {
    if (!source || !target || !rosterDraft) return;
    if (source.type === target.type && source.id === target.id && source.index === target.index) return;

    const extractPerson = (obj = {}) => ({
      name: obj.name || '',
      nisn: obj.nisn || '',
      class: obj.class || '',
      birthPlace: obj.birthPlace || '',
      birthDate: obj.birthDate || '',
      medicalHistory: obj.medicalHistory || '',
      photo: obj.photo || null,
    });

    let newDraft = { ...rosterDraft };
    let newPasukan = [...(newDraft.pasukan || [])];
    let newCadangan = [...(newDraft.cadangan || [])];

    // Case 0A: Danton <-> Pasukan
    if ((source.type === 'danton' && target.type === 'pasukan') || (source.type === 'pasukan' && target.type === 'danton')) {
      const pId = source.type === 'pasukan' ? source.id : target.id;
      const pIdx = newPasukan.findIndex(p => p.id === pId);
      if (pIdx !== -1) {
        const dData = extractPerson(newDraft.danton);
        const pData = extractPerson(newPasukan[pIdx]);
        newDraft.danton = { ...(newDraft.danton || {}), ...pData };
        newPasukan[pIdx] = { ...newPasukan[pIdx], ...dData };
        newDraft.pasukan = newPasukan;
      }
    }
    // Case 0B: Danton <-> Cadangan
    else if ((source.type === 'danton' && target.type === 'cadangan') || (source.type === 'cadangan' && target.type === 'danton')) {
      const cIdx = source.type === 'cadangan' ? source.index : target.index;
      if (newCadangan[cIdx] !== undefined) {
        const dData = extractPerson(newDraft.danton);
        const cData = extractPerson(newCadangan[cIdx]);
        newDraft.danton = { ...(newDraft.danton || {}), ...cData };
        newCadangan[cIdx] = { ...newCadangan[cIdx], ...dData };
        newDraft.cadangan = newCadangan;
      }
    }
    // Case 1: Pasukan <-> Pasukan
    else if (source.type === 'pasukan' && target.type === 'pasukan') {
      const sIdx = newPasukan.findIndex(p => p.id === source.id);
      const tIdx = newPasukan.findIndex(p => p.id === target.id);
      if (sIdx !== -1 && tIdx !== -1) {
        const sData = {
          name: newPasukan[sIdx].name,
          nisn: newPasukan[sIdx].nisn,
          class: newPasukan[sIdx].class,
          birthPlace: newPasukan[sIdx].birthPlace,
          birthDate: newPasukan[sIdx].birthDate, medicalHistory: newPasukan[sIdx].medicalHistory,
          photo: newPasukan[sIdx].photo,
        };
        const tData = {
          name: newPasukan[tIdx].name,
          nisn: newPasukan[tIdx].nisn,
          class: newPasukan[tIdx].class,
          birthPlace: newPasukan[tIdx].birthPlace,
          birthDate: newPasukan[tIdx].birthDate, medicalHistory: newPasukan[tIdx].medicalHistory,
          photo: newPasukan[tIdx].photo,
        };

        newPasukan[sIdx] = { ...newPasukan[sIdx], ...tData };
        newPasukan[tIdx] = { ...newPasukan[tIdx], ...sData };
        newDraft.pasukan = newPasukan;
      }
    }
    // Case 2: Pasukan <-> Cadangan
    else if (source.type === 'pasukan' && target.type === 'cadangan') {
      const pIdx = newPasukan.findIndex(p => p.id === source.id);
      const cIdx = target.index;
      if (pIdx !== -1 && newCadangan[cIdx] !== undefined) {
        const pData = {
          name: newPasukan[pIdx].name,
          nisn: newPasukan[pIdx].nisn,
          class: newPasukan[pIdx].class,
          birthPlace: newPasukan[pIdx].birthPlace,
          birthDate: newPasukan[pIdx].birthDate, medicalHistory: newPasukan[pIdx].medicalHistory,
          photo: newPasukan[pIdx].photo,
        };
        const cData = {
          name: newCadangan[cIdx].name,
          nisn: newCadangan[cIdx].nisn,
          class: newCadangan[cIdx].class,
          birthPlace: newCadangan[cIdx].birthPlace,
          birthDate: newCadangan[cIdx].birthDate, medicalHistory: newCadangan[cIdx].medicalHistory,
          photo: newCadangan[cIdx].photo,
        };

        newPasukan[pIdx] = { ...newPasukan[pIdx], ...cData };
        newCadangan[cIdx] = { ...newCadangan[cIdx], ...pData };
        newDraft.pasukan = newPasukan;
        newDraft.cadangan = newCadangan;
      }
    }
    // Case 3: Cadangan <-> Pasukan
    else if (source.type === 'cadangan' && target.type === 'pasukan') {
      const cIdx = source.index;
      const pIdx = newPasukan.findIndex(p => p.id === target.id);
      if (pIdx !== -1 && newCadangan[cIdx] !== undefined) {
        const cData = {
          name: newCadangan[cIdx].name,
          nisn: newCadangan[cIdx].nisn,
          class: newCadangan[cIdx].class,
          birthPlace: newCadangan[cIdx].birthPlace,
          birthDate: newCadangan[cIdx].birthDate, medicalHistory: newCadangan[cIdx].medicalHistory,
          photo: newCadangan[cIdx].photo,
        };
        const pData = {
          name: newPasukan[pIdx].name,
          nisn: newPasukan[pIdx].nisn,
          class: newPasukan[pIdx].class,
          birthPlace: newPasukan[pIdx].birthPlace,
          birthDate: newPasukan[pIdx].birthDate, medicalHistory: newPasukan[pIdx].medicalHistory,
          photo: newPasukan[pIdx].photo,
        };

        newCadangan[cIdx] = { ...newCadangan[cIdx], ...pData };
        newPasukan[pIdx] = { ...newPasukan[pIdx], ...cData };
        newDraft.pasukan = newPasukan;
        newDraft.cadangan = newCadangan;
      }
    }
    // Case 4: Cadangan <-> Cadangan
    else if (source.type === 'cadangan' && target.type === 'cadangan') {
      const sIdx = source.index;
      const tIdx = target.index;
      if (newCadangan[sIdx] !== undefined && newCadangan[tIdx] !== undefined) {
        const sData = {
          name: newCadangan[sIdx].name,
          nisn: newCadangan[sIdx].nisn,
          class: newCadangan[sIdx].class,
          birthPlace: newCadangan[sIdx].birthPlace,
          birthDate: newCadangan[sIdx].birthDate, medicalHistory: newCadangan[sIdx].medicalHistory,
          photo: newCadangan[sIdx].photo,
        };
        const tData = {
          name: newCadangan[tIdx].name,
          nisn: newCadangan[tIdx].nisn,
          class: newCadangan[tIdx].class,
          birthPlace: newCadangan[tIdx].birthPlace,
          birthDate: newCadangan[tIdx].birthDate, medicalHistory: newCadangan[tIdx].medicalHistory,
          photo: newCadangan[tIdx].photo,
        };

        newCadangan[sIdx] = { ...newCadangan[sIdx], ...tData };
        newCadangan[tIdx] = { ...newCadangan[tIdx], ...sData };
        newDraft.cadangan = newCadangan;
      }
    }

    setRosterDraft(newDraft);
    setUploadToast('Posisi personel berhasil ditukar!');
    setTimeout(() => setUploadToast(''), 3000);
  }

  return (
    <SimpaskorSidebarLayout
      activeMenu={activeTab}
      title={currentTeam?.schoolName}
      currentTeam={currentTeam}
      onSelectMenu={(menuId) => handleSelectTab(menuId)}
      hideHeader={true}
      onLogout={() => {
        logoutTeam();
      }}
      rightActions={
        <GlassButton
          type="button"
          material="tinted"
          size="sm"
          onClick={() => setShowStatusModal(true)}
          icon={<Shield className="w-3.5 h-3.5 text-emerald-600" />}
          iconPosition="start"
          className="hidden sm:inline-flex px-3 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:text-emerald-700 text-xs font-bold shadow-2xs shrink-0"
        >
          Status Pendaftaran
        </GlassButton>
      }
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelected}
        className="hidden"
        accept="image/*,.pdf,.zip"
      />
      <input
        type="file"
        ref={rosterPhotoInputRef}
        onChange={handleRosterPhotoSelected}
        className="hidden"
        accept="image/*"
      />

      <div className="max-w-6xl mx-auto space-y-3.5 sm:space-y-6">
        {/* Toast Notifikasi */}
        {uploadToast && (
          <div className="bg-emerald-600 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-lg flex items-center justify-between animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{uploadToast}</span>
            </div>
          </div>
        )}

        {/* Main Team Profile Banner - Hanya muncul di kelompok halaman PORTAL PELETON (Beranda, Personel, Berkas, Unduhan) */}
        {['overview', 'roster', 'documents', 'unduhan'].includes(activeTab) && (
          <div className={activeTab === 'overview' ? 'block' : 'hidden sm:block'}>
            <TeamProfileHeader
              currentTeam={currentTeam}
              hasLogo={hasLogo}
              logoLoadFailed={logoLoadFailed}
              logoFormattedUrl={logoFormattedUrl}
              rawLogoUrl={rawLogoUrl}
              setLogoLoadFailed={setLogoLoadFailed}
              triggerFileUpload={triggerFileUpload}
              updateTeamProfile={updateTeamProfile}
              isRosterLocked={isRosterLocked}
              onOpenReplaceDanton={() => setIsReplaceDantonOpen(true)}
              onProfileSaved={(msg) => {
                setUploadToast(msg || 'Identitas peleton berhasil diperbarui!');
                setTimeout(() => setUploadToast(''), 4000);
              }}
            />
          </div>
        )}



        {/* Peringatan Revisi Dokumen jika status === 'revision' */}
        {currentTeam.status === 'revision' && (
          <div className="bg-amber-50/80 border border-amber-300 p-3.5 sm:p-5 rounded-2xl shadow-2xs flex items-start gap-3 sm:gap-4">
            <div className="p-2 sm:p-2.5 bg-amber-500 text-white rounded-xl shrink-0">
              <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-800 bg-amber-200/80 px-2 py-0.5 rounded-sm">
                Tindakan Diperlukan
              </span>
              <h4 className="font-black text-slate-900 text-sm sm:text-base mt-1 leading-snug">Perbaikan Berkas Administrasi</h4>
              <p className="text-[11px] sm:text-xs text-slate-700 mt-1 leading-relaxed">
                <strong>Catatan Panitia:</strong> "{currentTeam.revisionNote || 'Mohon unggah ulang berkas yang kurang jelas atau belum lengkap.'}"
              </p>
              <div className="mt-2.5 sm:mt-3 flex">
                <GlassButton
                  type="button"
                  material="tinted"
                  size="sm"
                  onClick={() => setActiveTab('documents')}
                  className="w-full sm:w-auto px-4 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-2xs"
                >
                  Unggah Perbaikan Berkas Sekarang
                </GlassButton>
              </div>
            </div>
          </div>
        )}

        {/* Notifikasi Wajib Upacara Pembukaan untuk Peleton Urutan 6 s.d. 10 (Juknis Bab D.3 & Pasal 6) */}
        {((Number(currentTeam.lotNumber) >= 6 && Number(currentTeam.lotNumber) <= 10) ||
          ['SD-131', 'SD-133', 'SD-135', 'SD-137', 'SD-139', 'SMP-242', 'SMP-244', 'SMP-246', 'SMP-248', 'SMP-260'].includes(String(currentTeam.chestNumber || '').trim())) && (
          <div className="rounded-2xl border border-amber-200/90 bg-amber-50/80 px-4 py-3 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0 text-xs leading-relaxed text-slate-700">
              <span className="font-bold text-slate-900">
                Wajib Upacara Pembukaan (Urutan #{String(currentTeam.lotNumber || '').padStart(2, '0')}):
              </span>{' '}
              Hadir <strong className="text-slate-900">06.45 WIB</strong> di Lapangan Upacara (1 Danton + 15 Anggota, seragam lomba lengkap). Sanksi tidak hadir <strong className="text-red-700">-150 poin</strong>, telat <strong className="text-red-700">-50 poin / 5 menit</strong>.
            </div>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <OverviewTab
            currentTeam={currentTeam}
            allTeams={teams}
            settings={settings}
            scheduleTab={scheduleTab}
            setScheduleTab={setScheduleTab}
            tmDate={tmDate}
            tmTime={tmTime}
            trialDate={trialDate}
            trialTime={trialTime}
            compDate={compDate}
            compTime={compTime}
            setActiveTab={setActiveTab}
            updateTeamVehicleSurvey={updateTeamVehicleSurvey}
            stagingInfo={staging?.[currentTeam.id] || null}
            onOpenPactModal={handleDownloadPact}
            isDownloadingPact={isDownloadingPact}
            updateTeamRoster={updateTeamRoster}
            setUploadToast={setUploadToast}
          />
        )}

        {/* TAB 2: ID CARD */}
        {activeTab === 'idcard' && (
          <IdCardTab currentTeam={currentTeam} />
        )}

        {/* TAB 3: ROSTER */}
        {activeTab === 'roster' && (
          <RosterTab
            currentTeam={currentTeam}
            isEditingRoster={isEditingRoster}
            setIsEditingRoster={setIsEditingRoster}
            rosterDraft={rosterDraft}
            setRosterDraft={setRosterDraft}
            initRosterDraft={initRosterDraft}
            handleSaveRoster={handleSaveRoster}
            handleCancelRoster={handleCancelRoster}
            handleDiscardRosterDraft={handleDiscardRosterDraft}
            openModal={openModal}
            draggedMember={draggedMember}
            setDraggedMember={setDraggedMember}
            dragOverTarget={dragOverTarget}
            setDragOverTarget={setDragOverTarget}
            swapRosterMembers={swapRosterMembers}
            triggerRosterPhotoUpload={triggerRosterPhotoUpload}
            availableClassOptions={availableClassOptions}
            isRosterLocked={isRosterLocked}
            onOpenPactModal={handleDownloadPact}
            isDownloadingPact={isDownloadingPact}
            onOpenReplaceDanton={() => setIsReplaceDantonOpen(true)}
          />
        )}

        {/* TAB 4: DOCUMENTS */}
        {activeTab === 'documents' && (
          <DocumentsTab
            currentTeam={currentTeam}
            triggerFileUpload={triggerFileUpload}
            setActiveTab={setActiveTab}
            onOpenPactModal={handleDownloadPact}
            isDownloadingPact={isDownloadingPact}
            isDigitalUploadClosed={isPastTMCutoff}
            isRosterLocked={isRosterLocked}
          />
        )}

        {/* TAB 5: SCORES */}
        {activeTab === 'scores' && (
          <ScoresTab
            teamScore={teamScore}
            currentTeam={currentTeam}
            scoreReleaseInfo={scoreReleaseInfo}
            canShowRank={canShowRank}
          />
        )}

        {/* TAB 6: MATERI & TEMA LOMBA */}
        {activeTab === 'materi_tema' && (
          <MateriTemaTab currentTeam={currentTeam} />
        )}

        {/* TAB 7: DENAH BASECAMP */}
        {activeTab === 'denah_basecamp' && (
          <DenahBasecampTab
            currentTeam={currentTeam}
            allTeams={teams}
            staging={staging}
          />
        )}

        {/* TAB 8: BACA PERPANG (Telah menyatu ke dalam tab Materi & Tema Lomba) */}
        {activeTab === 'baca_perpang' && (
          <MateriTemaTab currentTeam={currentTeam} initialSubTab="perpang" />
        )}

        {/* TAB 9: UNDUHAN (Dialihkan menyatu ke dalam tab Berkas dengan sub-tab Unduhan) */}
        {activeTab === 'unduhan' && (
          <DocumentsTab
            currentTeam={currentTeam}
            triggerFileUpload={triggerFileUpload}
            setActiveTab={setActiveTab}
            onOpenPactModal={handleDownloadPact}
            isDownloadingPact={isDownloadingPact}
            isDigitalUploadClosed={isPastTMCutoff}
            isRosterLocked={isRosterLocked}
            initialSubTab="download"
          />
        )}

        {/* Modal Cetak Fisik Pakta Integritas (TTD Basah Official) */}
        <PhysicalIntegrityPactModal
          isOpen={isPactModalOpen}
          onClose={() => setIsPactModalOpen(false)}
          team={currentTeam}
        />

        {/* Modal Ganti Danton Mandiri */}
        <ReplaceDantonModal
          isOpen={isReplaceDantonOpen}
          onClose={() => setIsReplaceDantonOpen(false)}
          currentTeam={currentTeam}
          availableClassOptions={availableClassOptions}
          isRosterLocked={isRosterLocked}
          onReplaceDanton={handleReplaceDanton}
        />

        {/* Modal Status Pendaftaran (Figma Make Style) */}
        {showStatusModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8 space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="section-kicker">STATUS PENDAFTARAN 2027</p>
                  <h3 className="mt-1 text-xl sm:text-2xl font-black tracking-tight text-slate-950">
                    Status Verifikasi Peleton
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStatusModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Status Banner */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
                    <Check className="w-5 h-5 stroke-3" />
                  </span>
                  <div>
                    <p className="text-xs sm:text-sm font-black text-emerald-950">
                      {(currentTeam.status === 'verified' || currentTeam.status === 'drawn')
                        ? 'ACC Panitia Sekretariat'
                        : currentTeam.status === 'pending'
                        ? 'Menunggu Validasi Dokumen'
                        : currentTeam.status === 'revision'
                        ? 'Perlu Revisi Dokumen'
                        : 'Terdaftar di Sistem'}
                    </p>
                    <p className="text-[11px] text-emerald-700">
                      {(currentTeam.status === 'verified' || currentTeam.status === 'drawn')
                        ? 'Seluruh data utama kontingen telah lolos verifikasi resmi.'
                        : 'Panitia sedang memproses verifikasi administrasi tim Anda.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Step Checklist */}
              <div className="space-y-3 pt-1">
                {[
                  { label: 'Pendaftaran formulir peleton diterima', done: true, note: 'Tahap 1 selesai' },
                  { label: 'Administrasi bukti pembayaran tervalidasi', done: Boolean(currentTeam.files?.paymentProof?.url), note: 'Tahap 2 selesai' },
                  { label: 'Data 25 personel peleton & pasfoto lengkap', done: Boolean((currentTeam.roster?.pasukan || []).filter(p => p.name?.trim() && p.nisn?.trim()).length >= 21 && currentTeam.roster?.danton?.name?.trim()), note: 'Tahap 3 (Formation Board)' },
                  { label: 'Nomor dada & jadwal arena disahkan', done: Boolean(currentTeam.lotNumber), note: 'Tahap 4 (Technical Meeting)' },
                ].map((step, idx) => (
                  <div key={step.label} className="flex items-center gap-3">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        step.done ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-3" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800 leading-tight">{step.label}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{step.note}</p>
                    </div>
                  </div>
                ))}
              </div>

              <GlassButton
                type="button"
                material="tinted"
                size="md"
                onClick={() => setShowStatusModal(false)}
                className="w-full justify-center px-4 rounded-xl bg-red-700 hover:bg-red-800 text-white font-black text-xs uppercase tracking-wider shadow-md"
              >
                Kembali ke Portal
              </GlassButton>
            </div>
          </div>
        )}

        {/* Modal Konfirmasi Ganti Akun / Logout */}
        {showLogoutModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-7 space-y-5 animate-in zoom-in-95 duration-200">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0 shadow-2xs">
                  <LogOut className="w-6 h-6 stroke-[2.2]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-rose-600">
                    Konfirmasi Sesi
                  </p>
                  <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-tight mt-0.5">
                    Yakin Ingin Ganti Akun?
                  </h3>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                    Sesi peleton <strong className="text-slate-800 font-bold">{currentTeam?.schoolName || 'Anda'}</strong> akan diakhiri di perangkat ini. Anda perlu memasukkan kode akses atau kredensial tim kembali untuk masuk ke portal.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <GlassButton
                  type="button"
                  material="tinted"
                  size="md"
                  onClick={() => setShowLogoutModal(false)}
                  className="px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs"
                >
                  Batal
                </GlassButton>
                <GlassButton
                  type="button"
                  material="tinted"
                  size="md"
                  onClick={() => {
                    setShowLogoutModal(false);
                    logoutTeam();
                  }}
                  icon={<LogOut className="w-3.5 h-3.5" />}
                  iconPosition="start"
                  className="px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md shadow-red-600/25"
                >
                  Ya, Ganti Akun
                </GlassButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </SimpaskorSidebarLayout>
  );
}
