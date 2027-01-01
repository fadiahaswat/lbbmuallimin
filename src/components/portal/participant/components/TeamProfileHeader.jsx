import { AttachmentImage } from '@/components/PrivateAttachment.jsx';
import React, { useState, useEffect } from 'react';
import { GlassButton } from '@/components/liquid-glass';
import { appAlert } from '../../../../utils/appDialog.js';
import {
  Camera,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Users,
  Shield,
  Phone,
  Sparkles,
  MapPin,
  Edit3,
  X,
  Save,
  Loader2,
  QrCode,
  Download,
  Copy,
  Check,
  Maximize2,
  RefreshCw,
} from 'lucide-react';
import { formatImageUrl, getFallbackImageUrl } from '../../../../services/sheetService.js';
import { useCompetition } from '../../../../context/CompetitionContext.jsx';
import { generateParticipantQRCode, downloadDataUrl, OFFICIAL_BASE_URL } from '../../../../utils/qrGenerator.js';
import RankMedal from '../../../common/RankMedal.jsx';

export default function TeamProfileHeader({
  currentTeam: propCurrentTeam,
  hasLogo: propHasLogo,
  logoLoadFailed: propLogoLoadFailed,
  logoFormattedUrl: propLogoFormattedUrl,
  rawLogoUrl: propRawLogoUrl,
  setLogoLoadFailed: propSetLogoLoadFailed,
  triggerFileUpload,
  updateTeamProfile,
  isRosterLocked = false,
  onOpenReplaceDanton,
  onProfileSaved,
}) {
  const compCtx = useCompetition?.() || {};
  const currentTeam = propCurrentTeam || compCtx.currentTeam;
  const activeUpdateTeamProfile = updateTeamProfile || compCtx.updateTeamProfile;
  const allTeams = compCtx.teams || [];
  const allScores = compCtx.scores || {};
  const isAnnouncementPublished = Boolean(compCtx.settings?.announcementPublished || compCtx.isLocalhost);

  // Hitung medali resmi tim saat pengumuman juara sudah dipublikasikan
  const publishedMedals = React.useMemo(() => {
    if (!isAnnouncementPublished || !currentTeam?.id || !allScores[currentTeam.id]) return [];
    const sameJenjang = allTeams
      .filter(t => t.jenjang === currentTeam.jenjang && allScores[t.id])
      .map(t => {
        const sc = allScores[t.id] || {};
        const juries = sc.juries || {};
        const murniPeleton = Number(
          sc.nilaiMurniPeleton ??
            ((Number(juries.pos1?.peletonTotal ?? 0) +
              Number(juries.pos2?.peletonTotal ?? 0) +
              Number(juries.pos3?.peletonTotal ?? 0)) ||
              Number(sc.pbb?.total ?? 0))
        );
        const penPeleton = Number(sc.penalties?.peletonPenalty ?? sc.penalties?.totalPenalty ?? 0);
        const akhirPeleton = Number(sc.nilaiAkhirPeleton ?? Math.max(0, murniPeleton - penPeleton));

        const murniDanton = Number(
          sc.nilaiMurniDanton ??
            ((Number(juries.pos1?.dantonTotal ?? 0) +
              Number(juries.pos2?.dantonTotal ?? 0) +
              Number(juries.pos3?.dantonTotal ?? 0)) ||
              Number(sc.danton?.total ?? 0))
        );
        const penDanton = Number(sc.penalties?.dantonPenalty ?? 0);
        const akhirDanton = Number(sc.nilaiAkhirDanton ?? Math.max(0, murniDanton - penDanton));

        return { id: t.id, akhirPeleton, murniPeleton, penPeleton, akhirDanton, murniDanton, penDanton };
      });

    const awards = [];
    const peletonRank =
      [...sameJenjang]
        .sort(
          (a, b) =>
            b.akhirPeleton - a.akhirPeleton ||
            b.murniPeleton - a.murniPeleton ||
            a.penPeleton - b.penPeleton ||
            b.murniDanton - a.murniDanton
        )
        .findIndex(x => x.id === currentTeam.id) + 1;
    if (peletonRank >= 1 && peletonRank <= 3) {
      awards.push({ rank: peletonRank, label: `Juara ${peletonRank} Peleton` });
    } else if (peletonRank >= 4 && peletonRank <= 6) {
      awards.push({ rank: peletonRank, label: `Harapan ${peletonRank - 3} Peleton` });
    }

    const dantonRank =
      [...sameJenjang]
        .sort(
          (a, b) =>
            b.akhirDanton - a.akhirDanton ||
            b.murniDanton - a.murniDanton ||
            a.penDanton - b.penDanton
        )
        .findIndex(x => x.id === currentTeam.id) + 1;
    if (dantonRank >= 1 && dantonRank <= 3) {
      awards.push({ rank: dantonRank, label: `Danton Terbaik ${dantonRank}` });
    }

    return awards;
  }, [isAnnouncementPublished, currentTeam?.id, currentTeam?.jenjang, allTeams, allScores]);

  const [internalLogoLoadFailed, setInternalLogoLoadFailed] = useState(false);
  const logoLoadFailed = propLogoLoadFailed !== undefined ? propLogoLoadFailed : internalLogoLoadFailed;
  const setLogoLoadFailed = propSetLogoLoadFailed || setInternalLogoLoadFailed;

  const rawLogoUrl =
    propRawLogoUrl !== undefined
      ? propRawLogoUrl
      : currentTeam?.files?.schoolLogo?.url || currentTeam?.file_logo_sekolah || currentTeam?.logoUrl || '';
  const hasLogo =
    propHasLogo !== undefined
      ? propHasLogo
      : Boolean(rawLogoUrl && rawLogoUrl !== '#' && !rawLogoUrl.startsWith('#'));
  const logoFormattedUrl =
    propLogoFormattedUrl !== undefined
      ? propLogoFormattedUrl
      : hasLogo
        ? formatImageUrl(rawLogoUrl)
        : '';

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!currentTeam?.regCode) return;
    const targetUrl = `${OFFICIAL_BASE_URL}/?reg=${encodeURIComponent(currentTeam.regCode)}`;
    generateParticipantQRCode(targetUrl, { size: 600 })
      .then(url => setQrDataUrl(url))
      .catch(err => console.error('Error generating TeamProfileHeader QR:', err));
  }, [currentTeam?.regCode]);

  const handleDownloadQR = e => {
    if (e) e.stopPropagation();
    if (!qrDataUrl || !currentTeam) return;
    downloadDataUrl(
      qrDataUrl,
      `QR-${currentTeam.regCode}-${(currentTeam.schoolName || 'peleton').replace(/\s+/g, '_')}.png`
    );
  };

  const handleCopyCode = () => {
    const code = currentTeam?.regCode;
    if (!code || !navigator?.clipboard?.writeText) return;
    navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const teamInitials = React.useMemo(() => {
    if (!currentTeam?.schoolName) return 'LM';
    const cleaned = currentTeam.schoolName
      .trim()
      .replace(/^(SD|SMP|SMA|SMK|MTs|MI)\s+/i, '')
      .trim();
    const words = cleaned.split(/\s+/);
    if (words.length === 0 || !words[0]) return 'LM';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }, [currentTeam?.schoolName]);

  const parseInitialIdentity = (team) => {
    const rawSchoolName = (team?.schoolName || '').trim();
    const rawUnit = team?.teamUnit || (
      /\s+A$/i.test(rawSchoolName) ? 'Tim A' : /\s+B$/i.test(rawSchoolName) ? 'Tim B' : 'Tunggal'
    );
    let baseName = (team?.schoolBaseName || rawSchoolName).trim();
    if (!team?.schoolBaseName && rawUnit !== 'Tunggal') {
      baseName = baseName.replace(/\s+(A|B)$/i, '').trim();
    }

    const rawType = String(team?.teamType || '').toLowerCase();
    const rawCat = String(team?.category || '').toLowerCase();
    const isHeterogen = rawType.includes('heterogen') || rawCat.includes('campuran') || rawCat.includes('heterogen');
    const baseTeamType = isHeterogen ? 'Heterogen' : 'Homogen';

    let gender = team?.homogenGender || '';
    if (!gender && !isHeterogen) {
      if (rawType.includes('putri') || rawCat.includes('putri')) gender = 'Putri';
      else gender = 'Putra';
    }

    const regionVal = team?.schoolRegion || team?.city || 'Kota Yogyakarta';
    let cleanStreetAddress = (team?.schoolAddress || '').trim();
    if (!cleanStreetAddress && team?.address) {
      cleanStreetAddress = String(team.address)
        .replace(new RegExp(`,?\\s*${regionVal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), '')
        .replace(/,?\s*Daerah Istimewa Yogyakarta$/i, '')
        .trim();
    }

    return {
      jenjang: String(team?.jenjang || 'SMP').toUpperCase().includes('SD') ? 'SD' : 'SMP',
      schoolBaseName: baseName,
      teamUnit: rawUnit,
      platoonName: team?.platoonName || '',
      teamType: baseTeamType,
      homogenGender: gender || 'Putra',
      schoolAddress: cleanStreetAddress,
      city: regionVal,
      province: team?.province || 'D.I. Yogyakarta',
      waNumber: team?.waNumber || '',
      officialName:
        team?.roster?.officials?.[0]?.name || team?.officialName || team?.coachName || '',
    };
  };

  const buildFullSchoolName = (baseName, unit) => {
    const raw = (baseName || '').trim().toUpperCase();
    if (!raw) return '';
    if (unit && unit !== 'Tunggal') {
      const suffix = unit === 'Tim A' || unit === 'A' ? 'A' : 'B';
      if (raw.endsWith(` ${suffix}`)) return raw;
      return `${raw} ${suffix}`;
    }
    return raw;
  };

  const [editForm, setEditForm] = useState(() => parseInitialIdentity(currentTeam));

  const handleOpenEdit = () => {
    if (!currentTeam) return;
    setEditForm(parseInitialIdentity(currentTeam));
    setIsEditModalOpen(true);
  };

  const handleSaveProfile = async e => {
    e.preventDefault();
    if (!activeUpdateTeamProfile || isSaving || !currentTeam?.id) return;

    const cleanBase = editForm.schoolBaseName.trim().toUpperCase();
    if (!cleanBase) {
      appAlert('Nama resmi sekolah wajib diisi.', {
        title: 'Nama Sekolah Kosong',
        variant: 'warning',
      });
      return;
    }

    const finalSchoolName = buildFullSchoolName(cleanBase, editForm.teamUnit);
    const isHomogen = editForm.teamType === 'Homogen';
    const selectedGender = isHomogen ? (editForm.homogenGender || 'Putra') : '';
    const teamTypeLabel = isHomogen ? `Homogen (${selectedGender})` : 'Heterogen';
    const categoryLabel = isHomogen ? selectedGender : 'Campuran';
    const cleanRegion = editForm.city.trim() || 'Kota Yogyakarta';
    const cleanStreet = editForm.schoolAddress.trim();
    const fullAddress = cleanStreet ? `${cleanStreet}, ${cleanRegion}` : cleanRegion;
    const cleanPlatoonName = editForm.platoonName.trim();

    setIsSaving(true);
    try {
      await activeUpdateTeamProfile(currentTeam.id, {
        jenjang: editForm.jenjang,
        schoolName: finalSchoolName,
        schoolBaseName: cleanBase,
        teamUnit: editForm.teamUnit,
        platoonName: cleanPlatoonName || finalSchoolName,
        teamType: teamTypeLabel,
        homogenGender: isHomogen ? selectedGender : null,
        category: categoryLabel,
        schoolAddress: cleanStreet,
        address: fullAddress,
        city: cleanRegion,
        schoolRegion: cleanRegion,
        province: editForm.province.trim(),
        waNumber: editForm.waNumber.trim(),
        officialName: editForm.officialName.trim(),
      });
      setIsEditModalOpen(false);
      if (onProfileSaved) {
        onProfileSaved('Identitas peleton berhasil diperbarui!');
      }
    } catch (err) {
      console.error('Gagal memperbarui profil peleton:', err);
      appAlert('Terjadi kesalahan saat menyimpan perubahan profil.', {
        title: 'Gagal Menyimpan',
        variant: 'danger',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (!currentTeam) return null;

  const dantonName = currentTeam.roster?.danton?.name || currentTeam.dantonName || '-';
  const officialName =
    currentTeam.roster?.officials?.[0]?.name || currentTeam.officialName || currentTeam.coachName || '-';
  const waNumber = currentTeam.waNumber || '-';

  const resolveAddress = () => {
    if (currentTeam.schoolAddress && currentTeam.schoolAddress.trim()) {
      return currentTeam.schoolRegion
        ? `${currentTeam.schoolAddress.trim()}, ${currentTeam.schoolRegion}`
        : currentTeam.schoolAddress.trim();
    }
    if (
      currentTeam.address &&
      currentTeam.address.trim() &&
      currentTeam.address.trim() !== 'Daerah Istimewa Yogyakarta'
    ) {
      return currentTeam.address.trim();
    }
    if (currentTeam.schoolName?.includes('Sapen')) {
      return 'Jl. Timoho No. 29, Demangan, Kec. Gondokusuman, Kota Yogyakarta';
    }
    if (currentTeam.schoolName?.includes('Sukonandi')) {
      return 'Jl. Sukonandi No. 1, Semaki, Kec. Umbulharjo, Kota Yogyakarta';
    }
    if (currentTeam.schoolName?.includes("Mu'allimin")) {
      return 'Jl. Letjen S. Parman No. 68, Patangpuluhan, Wirobrajan, Kota Yogyakarta';
    }
    if (currentTeam.city) {
      return `${currentTeam.city}, D.I. Yogyakarta`;
    }
    return currentTeam.address || 'Kota Yogyakarta, Daerah Istimewa Yogyakarta';
  };

  const statusConfig = {
    pending: {
      label: 'Menunggu Verifikasi',
      icon: Clock,
      theme: 'bg-amber-50 text-amber-800 border-amber-200/90',
      dot: 'bg-amber-500',
    },
    registered: {
      label: 'Terdaftar',
      icon: CheckCircle2,
      theme: 'bg-blue-50 text-blue-700 border-blue-200/90',
      dot: 'bg-blue-500',
    },
    revision: {
      label: 'Perlu Revisi',
      icon: AlertTriangle,
      theme: 'bg-rose-50 text-rose-700 border-rose-200/90',
      dot: 'bg-rose-500',
    },
    verified: {
      label: 'Terverifikasi Sah',
      icon: ShieldCheck,
      theme: 'bg-emerald-50 text-emerald-700 border-emerald-200/90',
      dot: 'bg-emerald-500',
    },
    drawn: {
      label: 'Siap Tampil',
      icon: Sparkles,
      theme: 'bg-amber-50 text-amber-800 border-amber-300',
      dot: 'bg-amber-500',
    },
  };

  const status = statusConfig[currentTeam.status] || statusConfig.registered;
  const StatusIcon = status.icon;
  const isSMP = String(currentTeam.jenjang || '').toUpperCase().includes('SMP');
  const rawTypeStr = String(currentTeam.teamType || '').toLowerCase();
  const rawCatStr = String(currentTeam.category || '').toLowerCase();
  const isHeterogenTeam =
    rawTypeStr.includes('heterogen') || rawCatStr.includes('campuran') || rawCatStr.includes('heterogen');
  const resolvedGenderLabel =
    currentTeam.homogenGender ||
    (rawTypeStr.includes('putri') || rawCatStr.includes('putri') ? 'Putri' : 'Putra');
  const categoryLabel = isHeterogenTeam
    ? `${currentTeam.jenjang || 'SD'} · Heterogen`
    : `${currentTeam.jenjang || 'SD'} · Homogen ${resolvedGenderLabel}`;

  const showSubtitle =
    currentTeam.platoonName &&
    currentTeam.platoonName.trim().toLowerCase() !== currentTeam.schoolName?.trim().toLowerCase() &&
    currentTeam.platoonName.trim().toLowerCase() !==
      `peleton ${currentTeam.schoolName?.trim().toLowerCase()}` &&
    currentTeam.platoonName.trim().toLowerCase() !==
      `pleton ${currentTeam.schoolName?.trim().toLowerCase()}`;

  return (
    <div className="relative rounded-3xl bg-white border border-slate-200/90 shadow-xs overflow-hidden font-sans">
      {/* ========================================================
          UPPER CREDENTIAL BAND (IDENTITY LEFT + INTEGRATED PASS STUB RIGHT)
          ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* LEFT: Team Identity */}
        <div className="p-5 sm:p-6 lg:p-7 flex flex-col justify-center">
          <div className="flex items-start gap-4 sm:gap-5">
            {/* School Logo + Camera Upload Trigger */}
            <div className="relative shrink-0">
              {hasLogo && !logoLoadFailed ? (
                <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center">
                  <AttachmentImage
                    src={logoFormattedUrl}
                    alt="Logo Sekolah"
                    referrerPolicy="no-referrer"
                    onError={e => {
                      const fallback = getFallbackImageUrl(rawLogoUrl);
                      if (fallback && e.currentTarget.src !== fallback) {
                        e.currentTarget.src = fallback;
                      } else {
                        setLogoLoadFailed(true);
                      }
                    }}
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center bg-linear-to-br from-red-700 to-red-900 text-white font-black text-xl sm:text-2xl shadow-xs">
                  <span>{teamInitials}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (triggerFileUpload) {
                    triggerFileUpload('schoolLogo');
                  } else {
                    handleOpenEdit();
                  }
                }}
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-slate-900 hover:bg-red-700 text-white flex items-center justify-center shadow-xs ring-2 ring-white transition-colors cursor-pointer active:scale-95"
                title="Ganti Logo Sekolah"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Identity Details */}
            <div className="min-w-0 flex-1 space-y-2">
              {/* Top Row: Status + Category + Edit Button */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider ${status.theme}`}
                  >
                    <StatusIcon className="w-3 h-3 shrink-0" />
                    <span>{status.label}</span>
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider ${
                      isSMP
                        ? 'bg-blue-50 text-blue-700 border-blue-200/80'
                        : 'bg-red-50 text-red-700 border-red-200/80'
                    }`}
                  >
                    {categoryLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleOpenEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-[11px] font-bold text-slate-600 hover:text-slate-950 transition-all cursor-pointer active:scale-95 shrink-0"
                  title="Edit data profil peleton & kontak"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit Profil</span>
                </button>
              </div>

              {/* School Name */}
              <div>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-slate-950 leading-tight truncate">
                  {currentTeam.schoolName}
                </h2>
                {showSubtitle && (
                  <p className="text-xs font-bold text-slate-500 mt-0.5 truncate">
                    {currentTeam.platoonName}
                  </p>
                )}
              </div>

              {/* Address */}
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span className="truncate font-medium text-slate-600">{resolveAddress()}</span>
              </p>

              {/* Published Medals (if any) */}
              {publishedMedals.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {publishedMedals.map((m, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 pl-1 pr-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-amber-900"
                    >
                      <RankMedal rank={m.rank} className="w-4 h-4" title={m.label} />
                      <span>{m.label}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Integrated Dark Credential Pass Stub */}
        <div className="bg-slate-950 text-white p-5 sm:p-6 flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-slate-800">
          {/* Top Row: Registration Code + Clickable QR Tile (never collides) */}
          <div className="flex items-center justify-between gap-3.5">
            <div className="min-w-0 flex-1 space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-400/90">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                Kode Registrasi
              </span>
              <div className="flex items-center gap-1.5">
                <span
                  className="font-mono text-[13px] sm:text-sm font-black text-white tracking-wide break-all leading-snug"
                  title={currentTeam.regCode}
                >
                  {currentTeam.regCode || 'LBB27-SD-01-SDM'}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                  title="Salin kode registrasi"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <p className="text-[10.5px] text-slate-400 leading-snug">
                Scan QR saat registrasi ulang &amp; check-in
              </p>
            </div>

            {/* Clickable QR Tile */}
            <button
              type="button"
              onClick={() => setIsQrModalOpen(true)}
              className="group relative w-[74px] h-[74px] sm:w-[78px] sm:h-[78px] p-1.5 rounded-2xl bg-white ring-2 ring-white/15 shadow-lg cursor-pointer hover:scale-105 active:scale-95 transition-transform flex items-center justify-center overflow-hidden shrink-0"
              title="Klik untuk memperbesar QR Code"
            >
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code ${currentTeam.regCode}`}
                  className="w-full h-full object-contain block aspect-square"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                  <QrCode className="w-6 h-6 animate-pulse text-slate-500" />
                </div>
              )}
            </button>
          </div>

          {/* Bottom Row: Dedicated Full-Width Action Bar */}
          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/10 relative z-10">
            <GlassButton
              type="button"
              size="sm"
              onClick={handleDownloadQR}
              className="w-full justify-center text-[11px] font-bold text-white"
              icon={<Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
              iconPosition="start"
              title="Unduh QR Code Peleton"
            >
              Unduh QR
            </GlassButton>

            <GlassButton
              type="button"
              size="sm"
              onClick={() => setIsQrModalOpen(true)}
              className="w-full justify-center text-[11px] font-semibold text-slate-200"
              icon={<Maximize2 className="w-3 h-3 shrink-0" />}
              iconPosition="start"
              title="Perbesar QR Code"
            >
              Zoom
            </GlassButton>
          </div>
        </div>
      </div>

      {/* ========================================================
          LOWER METADATA STRIP (3 CLEAN COLUMNS)
          ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-slate-200/80 bg-slate-50/75 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
        {[
          {
            icon: Users,
            label: 'Komandan Peleton',
            value: dantonName,
            iconClass: 'bg-red-50 text-red-700 border-red-100',
            valClass: 'text-slate-900',
            action:
              onOpenReplaceDanton && !isRosterLocked
                ? {
                    label: 'Ganti',
                    title: 'Ganti Komandan Peleton (Danton) secara mandiri',
                    onClick: onOpenReplaceDanton,
                  }
                : null,
          },
          {
            icon: Shield,
            label: 'Official / Pendamping',
            value: officialName,
            iconClass: 'bg-slate-100 text-slate-700 border-slate-200',
            valClass: 'text-slate-900',
          },
          {
            icon: Phone,
            label: 'WhatsApp Tim',
            value: waNumber,
            iconClass: 'bg-emerald-50 text-emerald-700 border-emerald-100',
            valClass: 'text-emerald-700 font-mono',
          },
        ].map(item => {
          const ItemIcon = item.icon;
          return (
            <div key={item.label} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
              <span
                className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${item.iconClass}`}
              >
                <ItemIcon className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">
                  {item.label}
                </p>
                <p className={`mt-1 truncate text-xs sm:text-[13px] font-extrabold ${item.valClass}`}>
                  {item.value}
                </p>
              </div>
              {item.action && (
                <button
                  type="button"
                  onClick={item.action.onClick}
                  title={item.action.title}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-700 text-red-700 hover:text-white text-[10.5px] font-extrabold transition-all cursor-pointer active:scale-95 shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{item.action.label}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* ========================================================
          MODAL EDIT IDENTITAS & PROFIL PELETON (LENGKAP & BEBAS)
          ======================================================== */}
      {isEditModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-xs"
          onClick={() => !isSaving && setIsEditModalOpen(false)}
        >
          <div
            className="relative w-full max-w-xl bg-white border border-slate-200 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 sm:px-6 border-b border-slate-100 bg-slate-50/70 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Edit Identitas Peleton</h3>
                  <p className="text-xs text-slate-500">
                    Ubah bebas sekolah, jenjang, tipe pasukan (homogen/heterogen), alamat &amp; kontak
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              {/* 1. Jenjang Sekolah */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Jenjang Sekolah
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: 'SD', label: 'SD / MI Sederajat', activeCls: 'bg-red-700 border-red-700 text-white' },
                    { id: 'SMP', label: 'SMP / MTs Sederajat', activeCls: 'bg-blue-700 border-blue-700 text-white' },
                  ].map(j => {
                    const active = editForm.jenjang === j.id;
                    return (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => setEditForm(prev => ({ ...prev, jenjang: j.id }))}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-black uppercase tracking-wide transition-all cursor-pointer ${
                          active
                            ? `${j.activeCls} shadow-2xs`
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-white hover:border-slate-300'
                        }`}
                      >
                        {j.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Nama Sekolah & Pembeda Unit */}
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Nama Resmi Sekolah <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.schoolBaseName}
                      onChange={e =>
                        setEditForm(prev => ({ ...prev, schoolBaseName: e.target.value.toUpperCase() }))
                      }
                      placeholder="CONTOH: MTS MU'ALLIMIN YOGYAKARTA"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-red-600 focus:bg-white focus:ring-1 focus:ring-red-600 font-bold uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Unit Peleton
                    </label>
                    <select
                      value={editForm.teamUnit}
                      onChange={e => setEditForm(prev => ({ ...prev, teamUnit: e.target.value }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-red-600 focus:bg-white focus:ring-1 focus:ring-red-600 cursor-pointer font-bold"
                    >
                      <option value="Tunggal">Peleton Tunggal</option>
                      <option value="Tim A">Peleton A</option>
                      <option value="Tim B">Peleton B</option>
                    </select>
                  </div>
                </div>
                {editForm.schoolBaseName.trim() && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-50/80 border border-red-100 text-[11px]">
                    <span className="text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded-sm bg-red-700 text-white shrink-0">
                      Tampil Resmi
                    </span>
                    <span className="font-bold text-red-950 truncate">
                      {buildFullSchoolName(editForm.schoolBaseName, editForm.teamUnit)}
                    </span>
                  </div>
                )}
              </div>

              {/* 3. Nama Peleton / Julukan (Opsional) */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Nama Peleton / Julukan Tim (Opsional)
                </label>
                <input
                  type="text"
                  value={editForm.platoonName}
                  onChange={e => setEditForm(prev => ({ ...prev, platoonName: e.target.value }))}
                  placeholder="Contoh: Peleton Garuda Muda (kosongkan jika sama dengan nama sekolah)"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-red-600 focus:bg-white focus:ring-1 focus:ring-red-600 font-medium"
                />
              </div>

              {/* 4. Tipe Pasukan: Homogen vs Heterogen */}
              <div className="space-y-2.5">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Tipe Pasukan (Homogen / Heterogen)
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'Homogen',
                      title: 'Homogen',
                      desc: 'Seluruh personel sejenis (Putra saja / Putri saja)',
                    },
                    {
                      id: 'Heterogen',
                      title: 'Heterogen',
                      desc: 'Personel campuran (Kombinasi Putra & Putri)',
                    },
                  ].map(t => {
                    const active = editForm.teamType === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setEditForm(prev => ({ ...prev, teamType: t.id }))}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-slate-900 border-slate-900 text-white shadow-2xs'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white hover:border-slate-300'
                        }`}
                      >
                        <span className="text-xs font-black uppercase block">{t.title}</span>
                        <span
                          className={`text-[10.5px] mt-0.5 block leading-snug ${
                            active ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {t.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {editForm.teamType === 'Homogen' && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-700 block">
                      Komposisi Pasukan Homogen
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {['Putra', 'Putri'].map(g => {
                        const isGenderActive = editForm.homogenGender === g;
                        return (
                          <button
                            key={g}
                            type="button"
                            onClick={() => setEditForm(prev => ({ ...prev, homogenGender: g }))}
                            className={`py-2 px-3 rounded-xl border text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                              isGenderActive
                                ? g === 'Putri'
                                  ? 'bg-red-700 border-red-700 text-white shadow-2xs'
                                  : 'bg-slate-900 border-slate-900 text-white shadow-2xs'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            {isGenderActive && <Check className="w-3.5 h-3.5 stroke-3" />}
                            <span>Pasukan {g}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Alamat Sekolah & Kabupaten / Kota */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Alamat Lengkap Sekolah
                  </label>
                  <input
                    type="text"
                    value={editForm.schoolAddress}
                    onChange={e => setEditForm(prev => ({ ...prev, schoolAddress: e.target.value }))}
                    placeholder="Contoh: Jl. Letjen S. Parman No. 68, Wirobrajan"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-red-600 focus:bg-white focus:ring-1 focus:ring-red-600 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Kabupaten / Kota
                  </label>
                  <select
                    value={editForm.city || 'Kota Yogyakarta'}
                    onChange={e =>
                      setEditForm(prev => ({
                        ...prev,
                        city: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-red-600 focus:bg-white focus:ring-1 focus:ring-red-600 cursor-pointer font-medium"
                  >
                    <option value="Kota Yogyakarta">Kota Yogyakarta</option>
                    <option value="Kab. Bantul">Kab. Bantul</option>
                    <option value="Kab. Sleman">Kab. Sleman</option>
                    <option value="Kab. Kulon Progo">Kab. Kulon Progo</option>
                    <option value="Kab. Gunungkidul">Kab. Gunungkidul</option>
                  </select>
                </div>
              </div>

              {/* 6. Official & WhatsApp */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Nama Official / Pendamping Utama
                  </label>
                  <input
                    type="text"
                    value={editForm.officialName}
                    onChange={e => setEditForm(prev => ({ ...prev, officialName: e.target.value }))}
                    placeholder="Nama lengkap pendamping/pembina"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-red-600 focus:bg-white focus:ring-1 focus:ring-red-600 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    No. WhatsApp Aktif
                  </label>
                  <input
                    type="tel"
                    value={editForm.waNumber}
                    onChange={e => setEditForm(prev => ({ ...prev, waNumber: e.target.value }))}
                    placeholder="Contoh: 081234567890"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-red-600 focus:bg-white focus:ring-1 focus:ring-red-600 font-mono font-medium"
                  />
                </div>
              </div>

              {/* Shortcut ke Ganti Danton Mandiri */}
              {onOpenReplaceDanton && !isRosterLocked && (
                <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-red-50/70 border border-red-200/80">
                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-red-950">Ingin mengganti Komandan Peleton (Danton)?</p>
                    <p className="text-[10.5px] text-red-700 truncate">Saat ini: {dantonName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditModalOpen(false);
                      onOpenReplaceDanton();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-[11px] font-extrabold shrink-0 cursor-pointer transition-colors"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Ganti Danton</span>
                  </button>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black shadow-2xs hover:shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL QR CODE BESAR
          ======================================================== */}
      {isQrModalOpen && qrDataUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsQrModalOpen(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 text-center space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsQrModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-2 text-slate-900 font-black text-sm uppercase">
              <QrCode className="w-5 h-5 text-red-600" />
              <span>QR Tiket Registrasi Peleton</span>
            </div>

            <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-inner w-fit mx-auto">
              <img
                src={qrDataUrl}
                alt={`QR ${currentTeam.regCode}`}
                className="w-52 h-52 sm:w-60 sm:h-60 object-contain"
              />
            </div>

            <div className="space-y-1">
              <p className="font-mono font-black text-base text-slate-900 tracking-wider">
                {currentTeam.regCode}
              </p>
              <p className="text-xs text-slate-700 font-bold truncate">{currentTeam.schoolName}</p>
              <p className="text-[11px] text-slate-400">
                Tunjukkan QR ini ke petugas pos gerbang kedatangan &amp; basecamp
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadQR}
              className="w-full py-2.5 px-4 rounded-xl bg-red-700 hover:bg-red-800 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4 text-amber-300" />
              <span>Unduh Gambar QR</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
