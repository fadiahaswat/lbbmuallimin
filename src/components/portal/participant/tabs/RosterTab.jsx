import PrivacyReminder from '../../../common/PrivacyReminder.jsx';
import { AttachmentImage, AttachmentFrame, AttachmentLink } from '@/components/PrivateAttachment.jsx';
import React, { useState } from 'react';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import {
  ShieldAlert,
  Edit3,
  Save,
  Printer,
  ArrowUpDown,
  User,
  Users,
  Shield,
  Award,
  Upload,
  Camera,
  GripVertical,
  Phone,
  HeartPulse,
  CheckCircle2,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { formatImageUrl, getFallbackImageUrl } from '../../../../services/sheetService.js';

// Format helper untuk label kelas agar tidak dobel "Kelas Kelas"
const formatGradeDisplay = (cls, prefix = 'Kelas') => {
  if (!cls) return '-';
  const clean = String(cls).replace(/^(kelas|kls)\s*/i, '').trim();
  return clean ? `${prefix} ${clean}` : '-';
};

// Helper untuk ekstrak inisial nama yang rapi (mengabaikan gelar seperti Drs., Ust., dsb)
const getPersonInitials = (name) => {
  if (!name || typeof name !== 'string') return '?';
  const clean = name.replace(/^(Drs\.|Dr\.|Ir\.|H\.|Hj\.|Ust\.|Ustz\.|M\.)\s*/gi, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

// Deteksi apakah foto masih berupa URL placeholder / ui-avatars default
const isPlaceholderAvatar = (url) => {
  if (!url || typeof url !== 'string') return true;
  if (url === '#' || url.startsWith('#')) return true;
  if (url.includes('ui-avatars.com')) return true;
  return false;
};

export default function RosterTab({
  currentTeam,
  isEditingRoster,
  setIsEditingRoster,
  rosterDraft,
  setRosterDraft,
  initRosterDraft,
  handleSaveRoster,
  handleCancelRoster,
  handleDiscardRosterDraft,
  openModal,
  draggedMember,
  setDraggedMember,
  dragOverTarget,
  setDragOverTarget,
  swapRosterMembers,
  triggerRosterPhotoUpload,
  availableClassOptions,
  isRosterLocked,
  onOpenPactModal,
  onOpenReplaceDanton,
  updateTeamRoster,
  setUploadToast
}) {
  const [selectedSaf, setSelectedSaf] = useState('all');

  const hasSavedLocalDraft = Boolean(
    typeof window !== 'undefined' &&
    currentTeam?.id &&
    localStorage.getItem(`lbb_roster_draft_${currentTeam.id}`)
  );

  // Kalkulasi Progres Pengisian Roster Real-time
  const rosterProgress = React.useMemo(() => {
    const activeRoster = isEditingRoster ? (rosterDraft || {}) : (currentTeam?.roster || {});

    const hasPhoto = (url) => {
      if (!url || typeof url !== 'string') return false;
      if (url === '#' || url.startsWith('#')) return false;
      if (url.includes('ui-avatars.com')) return false;
      if (url.includes('drive.google.com/open?id=')) return false;
      return true;
    };

    const hasValidName = (val) => {
      const name = typeof val === 'string' ? val.trim() : '';
      return name.length > 0 && name !== '-' && name.toLowerCase() !== 'belum diisi';
    };

    // Wajib hanya Foto + Nama (NISN, Kelas, TTL, Catatan Medis, Peran, WA bersifat opsional)
    const isFilled = (person) => {
      if (!person) return false;
      return hasValidName(person.name) && hasPhoto(person.photo);
    };

    // 1. Danton (1 orang)
    const dantonName = isEditingRoster
      ? (activeRoster?.danton?.name || '').trim()
      : (activeRoster?.danton?.name || currentTeam?.dantonName || '').trim();
    const dantonPhoto = hasPhoto(activeRoster?.danton?.photo);
    const dantonFilled = hasValidName(dantonName) && dantonPhoto;

    // 2. Pasukan Inti (21 orang)
    const pasukanList = Array.isArray(activeRoster?.pasukan) ? activeRoster.pasukan : [];
    const pasukanFilled = pasukanList.filter(isFilled).length;
    const pasukanPhotos = pasukanList.filter(p => hasPhoto(p?.photo)).length;

    // 3. Cadangan (3 orang)
    const cadanganList = Array.isArray(activeRoster?.cadangan) ? activeRoster.cadangan : [];
    const cadanganFilled = cadanganList.filter(isFilled).length;
    const cadanganPhotos = cadanganList.filter(c => hasPhoto(c?.photo)).length;
    const incompleteCadangan = cadanganList.filter(c => hasValidName(c?.name) !== hasPhoto(c?.photo)).length;

    // 4. Official (3 orang)
    const officialsList = Array.isArray(activeRoster?.officials) ? activeRoster.officials : [];
    const officialsFilled = officialsList.filter(isFilled).length;
    const officialsPhotos = officialsList.filter(o => hasPhoto(o?.photo)).length;

    // Total wajib: 1 Danton + 21 Pasukan. Cadangan opsional.
    const totalFilled = (dantonFilled ? 1 : 0) + pasukanFilled;
    const totalMax = 22;
    const totalPct = Math.round((totalFilled / totalMax) * 100);
    const totalPhotos = (dantonPhoto ? 1 : 0) + pasukanPhotos;

    return {
      total: {
        val: String(totalFilled).padStart(2, '0'),
        max: '22',
        filled: totalFilled,
        target: 22,
        pct: totalPct,
        photos: totalPhotos,
        label: 'Personel Wajib',
        note: totalFilled === 22 ? 'Lengkap (22)' : totalFilled === 0 ? 'Belum Diisi' : `${22 - totalFilled} Belum Lengkap`,
        isComplete: totalFilled === 22,
        statusColor: totalFilled === 22 ? 'text-emerald-400' : totalFilled > 0 ? 'text-amber-400' : 'text-slate-400',
        dotColor: totalFilled === 22 ? 'bg-emerald-400' : totalFilled > 0 ? 'bg-amber-400' : 'bg-slate-500',
        barColor: totalFilled === 22 ? 'bg-emerald-400' : totalFilled >= 12 ? 'bg-amber-400' : 'bg-rose-500',
      },
      pasukan: {
        val: String(pasukanFilled).padStart(2, '0'),
        max: '21',
        filled: pasukanFilled,
        target: 21,
        pct: Math.round((pasukanFilled / 21) * 100),
        photos: pasukanPhotos,
        label: 'Pasukan Inti',
        note: pasukanFilled === 21 ? 'Lengkap (3 Saf)' : pasukanFilled === 0 ? 'Belum Diisi' : `${21 - pasukanFilled} Belum Lengkap`,
        isComplete: pasukanFilled === 21,
        statusColor: pasukanFilled === 21 ? 'text-emerald-400' : pasukanFilled > 0 ? 'text-amber-400' : 'text-slate-400',
        dotColor: pasukanFilled === 21 ? 'bg-emerald-400' : pasukanFilled > 0 ? 'bg-amber-400' : 'bg-slate-500',
        barColor: pasukanFilled === 21 ? 'bg-emerald-400' : pasukanFilled >= 10 ? 'bg-amber-400' : 'bg-rose-500',
      },
      cadangan: {
        val: String(cadanganFilled).padStart(2, '0'),
        max: '03',
        filled: cadanganFilled,
        target: 3,
        pct: Math.round((cadanganFilled / 3) * 100),
        photos: cadanganPhotos,
        label: 'Cadangan (Opsional)',
        note: incompleteCadangan > 0 ? `${incompleteCadangan} belum lengkap` : cadanganFilled === 0 ? 'Tidak digunakan' : `${cadanganFilled} terisi`,
        isComplete: incompleteCadangan === 0,
        statusColor: incompleteCadangan > 0 ? 'text-amber-400' : cadanganFilled > 0 ? 'text-emerald-400' : 'text-slate-400',
        dotColor: incompleteCadangan > 0 ? 'bg-amber-400' : cadanganFilled > 0 ? 'bg-emerald-400' : 'bg-slate-500',
        barColor: incompleteCadangan > 0 ? 'bg-amber-400' : cadanganFilled > 0 ? 'bg-emerald-400' : 'bg-slate-600',
      },
      officials: {
        val: String(officialsFilled).padStart(2, '0'),
        max: '03',
        filled: officialsFilled,
        target: 3,
        pct: Math.round((officialsFilled / 3) * 100),
        photos: officialsPhotos,
        label: 'Official',
        note: officialsFilled === 3 ? 'Terverifikasi (3)' : officialsFilled === 0 ? 'Belum Diisi' : `${3 - officialsFilled} Belum Diisi`,
        isComplete: officialsFilled === 3,
        statusColor: officialsFilled === 3 ? 'text-emerald-400' : officialsFilled > 0 ? 'text-amber-400' : 'text-slate-400',
        dotColor: officialsFilled === 3 ? 'bg-emerald-400' : officialsFilled > 0 ? 'bg-amber-400' : 'bg-slate-500',
        barColor: officialsFilled === 3 ? 'bg-emerald-400' : officialsFilled > 0 ? 'bg-amber-400' : 'bg-slate-600',
      }
    };
  }, [isEditingRoster, rosterDraft, currentTeam?.roster, currentTeam?.dantonName]);

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-8 border border-slate-200/90 shadow-2xs space-y-4 sm:space-y-6">
      <PrivacyReminder />

      {/* Banner Penguncian Data Personel H-TM (Bab A.9.c) */}
      {isRosterLocked && (
        <div className="p-3.5 sm:p-4 bg-slate-900 text-white rounded-2xl border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2 py-0.5 rounded-sm">
                  Data Terkunci (Read-Only)
                </span>
                <span className="text-[10px] text-slate-400">Juknis Bab A.9.c</span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                Batas pengubahan data personel mandiri berakhir pada 10 Januari 2027, pukul 23.59 WIB. Perubahan hanya dapat diproses melalui surat resmi Kepala Sekolah kepada Panitia.
              </p>
            </div>
          </div>
          {onOpenPactModal && (
            <GlassButton
              type="button"
              size="sm"
              material="tinted"
              onClick={onOpenPactModal}
              className="bg-red-700 text-white text-xs font-bold shrink-0"
              icon={<Printer className="w-3.5 h-3.5" />}
              iconPosition="start"
            >
              Cetak Pakta TM
            </GlassButton>
          )}
        </div>
      )}

      {currentTeam.status === 'pending' ? (
        <div className="p-6 sm:p-8 bg-amber-50/70 border-2 border-dashed border-amber-300 rounded-2xl sm:rounded-3xl text-center space-y-3 sm:space-y-4">
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-amber-100 text-amber-700 rounded-xl sm:rounded-2xl flex items-center justify-center mx-auto border border-amber-200 shadow-2xs">
            <ShieldAlert className="w-6 h-6 sm:w-8 sm:h-8" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h4 className="font-black text-base sm:text-lg text-slate-900 uppercase">
              Tahap Pengisian Daftar Personel Masih Terkunci
            </h4>
            <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
              Peleton Anda masih <strong>Menunggu Verifikasi Pendaftaran Awal</strong>. Panitia sedang memvalidasi berkas pendaftaran Anda.
            </p>
            <div className="p-2.5 sm:p-3 bg-white rounded-xl border border-amber-200 text-[11px] sm:text-xs text-amber-900 font-bold mt-2">
              Pengisian biodata 25 personel peleton akan otomatis terbuka setelah pendaftaran disetujui (ACC).
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 sm:pb-4">
            <div className="flex items-start sm:items-center gap-3 sm:gap-3.5 min-w-0">
              <span className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-xs mt-0.5 sm:mt-0">
                <Users className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
                  <h4 className="font-black text-sm sm:text-lg md:text-xl text-slate-900 uppercase tracking-tight leading-snug">
                    Susunan Personel Peleton
                  </h4>
                  {isRosterLocked ? (
                    <span className="text-[9px] sm:text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-300 px-2 py-0.5 rounded-md shrink-0">
                      Terkunci H-TM
                    </span>
                  ) : hasSavedLocalDraft && !isEditingRoster ? (
                    <span className="text-[9px] sm:text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-md shrink-0">
                      Ada Draft
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-snug">
                  1 komandan, 21 pasukan inti (3 saf × 7 banjar), 3 cadangan, dan official pendamping.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {!isEditingRoster ? (
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={isRosterLocked ? undefined : initRosterDraft}
                  disabled={isRosterLocked}
                  icon={<Edit3 className="w-3.5 h-3.5" />}
                  iconPosition="start"
                  className={`flex-1 sm:flex-none justify-center font-bold text-xs rounded-xl ${
                    isRosterLocked
                      ? 'bg-slate-200 text-slate-400'
                      : 'bg-red-700 hover:bg-red-800 text-white shadow-md'
                  }`}
                  title={isRosterLocked ? 'Data personel telah dikunci menjelang Technical Meeting (Bab A.9.c)' : 'Edit Susunan Personel'}
                >
                  {isRosterLocked ? 'Data Terkunci' : hasSavedLocalDraft ? 'Lanjutkan Edit' : 'Edit Personel'}
                </GlassButton>
              ) : (
                <>
                  {hasSavedLocalDraft && (
                    <GlassButton
                      type="button"
                      size="sm"
                      material="tinted"
                      onClick={handleDiscardRosterDraft}
                      className="bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs rounded-xl"
                      title="Hapus draft yang belum disimpan"
                    >
                      Batal Draft
                    </GlassButton>
                  )}
                  <GlassButton
                    type="button"
                    size="sm"
                    material="tinted"
                    onClick={handleCancelRoster ? handleCancelRoster : () => {
                      setIsEditingRoster(false);
                      setDraggedMember(null);
                      setDragOverTarget(null);
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
                  >
                    Tutup
                  </GlassButton>
                  <GlassButton
                    type="button"
                    size="sm"
                    material="tinted"
                    onClick={handleSaveRoster}
                    icon={<Save className="w-3.5 h-3.5" />}
                    iconPosition="start"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md"
                  >
                    Simpan
                  </GlassButton>
                </>
              )}
            </div>
          </div>

          {/* 4-Item Summary Metric Strip (Figma Make Style - Realtime Dynamic Progress) */}
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[20px] bg-slate-800 p-px shadow-[0_14px_32px_rgba(15,23,42,0.12)] sm:grid-cols-4">
            {[
              rosterProgress.total,
              rosterProgress.pasukan,
              rosterProgress.cadangan,
              rosterProgress.officials,
            ].map(m => (
              <div key={m.label} className="bg-slate-950 px-4 py-3.5 text-white flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-baseline">
                      <p className="text-xl sm:text-2xl font-black tracking-tight font-mono">{m.val}</p>
                      <span className="text-[11px] font-mono font-bold text-slate-500 ml-1">/{m.max}</span>
                    </div>
                    <span className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 transition-colors ${m.dotColor}`} />
                  </div>
                  <p className="mt-1 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.12em] text-slate-400">
                    {m.label}
                  </p>
                </div>

                <div className="mt-2.5">
                  <div className="w-full bg-slate-800/90 rounded-full h-1 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${m.barColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, m.pct))}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[8px] sm:text-[9px]">
                    <span className={`font-semibold transition-colors ${m.statusColor}`}>{m.note}</span>
                    <span className="text-slate-400 font-mono text-[8px] font-bold">{m === rosterProgress.cadangan ? 'Opsional' : `${m.pct}%`}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {isEditingRoster && (
            <div className="bg-linear-to-r from-blue-50 to-amber-50 border border-blue-200 p-3.5 rounded-2xl flex items-center justify-between text-xs text-blue-900 gap-3 animate-in fade-in">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-600 text-white rounded-lg shrink-0">
                  <ArrowUpDown className="w-4 h-4" />
                </div>
                <span>
                  <strong>Fitur Geser / Drag & Drop Aktif:</strong> Tarik (drag) kartu <strong>Danton</strong>, <strong>Pasukan Inti</strong>, atau <strong>Cadangan</strong> untuk menukar posisi secara langsung.
                </span>
              </div>
              {draggedMember && (
                <span className="text-[11px] font-bold bg-blue-600 text-white px-2.5 py-1 rounded-full animate-pulse shrink-0">
                  Sedang menarik: {draggedMember.type === 'danton' ? 'Danton' : draggedMember.type === 'pasukan' ? 'Pasukan Inti' : 'Cadangan'}
                </span>
              )}
            </div>
          )}

          {/* Pimpinan & Pendamping Peleton (4 Personel) - Harmonized & Perfectly Balanced in 1 Clean Container */}
          <div className="bg-slate-50/80 border border-slate-200 rounded-3xl p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <span className="font-bold text-xs uppercase tracking-wider text-slate-800">
                Pimpinan &amp; Pendamping Peleton
              </span>
              {!isRosterLocked && onOpenReplaceDanton && (
                <GlassButton
                  type="button"
                  size="sm"
                  material="tinted"
                  onClick={onOpenReplaceDanton}
                  icon={<RefreshCw className="w-3 h-3" />}
                  iconPosition="start"
                  className="rounded-lg border border-red-200 bg-red-50 hover:bg-red-700 text-red-700 hover:text-white text-[11px] font-extrabold shrink-0"
                  title="Ganti atau tukar Danton secara mandiri"
                >
                  Ganti Danton
                </GlassButton>
              )}
            </div>

            {(() => {
              const dantonPhotoUrl = isEditingRoster ? rosterDraft?.danton?.photo : currentTeam.roster?.danton?.photo;
              const hasDantonPhoto = dantonPhotoUrl && typeof dantonPhotoUrl === 'string' && dantonPhotoUrl !== '#' && !dantonPhotoUrl.startsWith('#') && !dantonPhotoUrl.includes('drive.google.com/open?id=');
              const dantonName = isEditingRoster ? rosterDraft?.danton?.name : currentTeam.roster?.danton?.name || currentTeam.dantonName;
              const dantonBirthPlace = isEditingRoster ? rosterDraft?.danton?.birthPlace : currentTeam.roster?.danton?.birthPlace;
              const dantonBirthDate = isEditingRoster ? rosterDraft?.danton?.birthDate : currentTeam.roster?.danton?.birthDate;
              const dantonClass = isEditingRoster ? rosterDraft?.danton?.class : currentTeam.roster?.danton?.class;
              const dantonNisn = isEditingRoster ? rosterDraft?.danton?.nisn : currentTeam.roster?.danton?.nisn;
              const dantonMedical = isEditingRoster ? rosterDraft?.danton?.medicalHistory : currentTeam.roster?.danton?.medicalHistory;

              const officialsList = isEditingRoster ? (rosterDraft?.officials || []) : (currentTeam.roster?.officials || []);

              return !isEditingRoster ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 max-w-4xl mx-auto">
                  {/* Card 1: Komandan Peleton (Danton) */}
                  {(() => {
                    const isFilled = Boolean(dantonName && dantonName.trim() !== '' && dantonName !== '-');
                    return (
                      <div className="group/dcard relative aspect-3/4 w-full rounded-2xl overflow-hidden border border-slate-200/90 hover:border-red-400 shadow-2xs hover:shadow-lg transition-all duration-300 bg-linear-to-b from-slate-100 to-slate-200/90">
                        {hasDantonPhoto ? (
                          <AttachmentImage
                            src={formatImageUrl(dantonPhotoUrl)}
                            alt={dantonName || 'Danton'}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover/dcard:scale-105"
                            onError={(e) => {
                              const fallback = getFallbackImageUrl(dantonPhotoUrl);
                              if (fallback && e.currentTarget.src !== fallback) {
                                e.currentTarget.src = fallback;
                              } else {
                                e.currentTarget.style.display = 'none';
                                if (e.currentTarget.nextElementSibling) {
                                  e.currentTarget.nextElementSibling.style.display = 'flex';
                                }
                              }
                            }}
                          />
                        ) : null}

                        {/* Clean Studio Fallback (When no photo) */}
                        <div
                          className="absolute inset-0 flex flex-col items-center justify-center pb-14 bg-linear-to-b from-red-50/90 via-slate-100 to-slate-200/90"
                          style={{ display: hasDantonPhoto ? 'none' : 'flex' }}
                        >
                          <div className="w-14 h-14 rounded-2xl bg-white/80 border border-red-100 flex items-center justify-center shadow-2xs">
                            {isFilled ? (
                              <span className="text-lg font-black text-red-700 select-none">
                                {getPersonInitials(dantonName)}
                              </span>
                            ) : (
                              <Camera className="w-6 h-6 text-red-300" />
                            )}
                          </div>
                        </div>

                        {/* Top Badge */}
                        <span className="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full bg-red-600/95 backdrop-blur-xs text-white text-[10px] font-extrabold uppercase tracking-wider shadow-xs">
                          Danton
                        </span>

                        {dantonMedical && (
                          <span
                            className="absolute top-2.5 right-2.5 z-10 w-6 h-6 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center shadow-xs"
                            title={`Catatan Medis: ${dantonMedical}`}
                          >
                            🩺
                          </span>
                        )}

                        {/* Bottom Scrim & Info Overlay */}
                        <div className="absolute inset-x-0 bottom-0 z-10 pt-14 pb-3 px-3 bg-linear-to-t from-slate-950/95 via-slate-950/70 to-transparent text-white">
                          <p
                            className={`text-xs sm:text-sm leading-tight truncate ${
                              isFilled ? 'font-black uppercase' : 'font-semibold text-white/70'
                            }`}
                            title={dantonName}
                          >
                            {isFilled ? dantonName : 'Belum diisi'}
                          </p>
                          <p className="text-[10px] text-slate-300 truncate mt-0.5">
                            {dantonBirthPlace
                              ? `${dantonBirthPlace}${dantonBirthDate ? `, ${dantonBirthDate}` : ''}`
                              : 'Pemimpin Barisan'}
                          </p>
                          <div className="mt-1.5 pt-1.5 border-t border-white/15 flex items-center justify-between gap-1 text-[9.5px] font-mono text-slate-300">
                            <span>{formatGradeDisplay(dantonClass, 'Kls')}</span>
                            <span className="truncate">{dantonNisn ? `NISN ${dantonNisn}` : 'NISN -'}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Cards 2, 3, 4: 3 Pendamping Peleton */}
                  {Array.isArray(officialsList) &&
                    officialsList.map((off, i) => {
                      const isMainOfficial = i === 0 || off.category === 'official';
                      const badgeLabel = isMainOfficial ? 'Official' : i === 1 ? 'Medis' : 'Dokumentasi';
                      const roleSubTitle = isMainOfficial
                        ? 'Pelatih / Pembina'
                        : i === 1
                          ? 'Pendukung Medis'
                          : 'Pendukung Dokumentasi';
                      const hasPhoto =
                        off.photo &&
                        typeof off.photo === 'string' &&
                        off.photo !== '#' &&
                        !off.photo.startsWith('#') &&
                        !off.photo.includes('drive.google.com/open?id=');
                      const isFilled = Boolean(off.name && off.name.trim() !== '' && off.name !== '-');
                      const badgeBg = isMainOfficial
                        ? 'bg-blue-600/95'
                        : i === 1
                          ? 'bg-emerald-600/95'
                          : 'bg-slate-800/95';
                      const fallbackBg = isMainOfficial
                        ? 'from-blue-50/90 via-slate-100 to-slate-200/90'
                        : i === 1
                          ? 'from-emerald-50/90 via-slate-100 to-slate-200/90'
                          : 'from-slate-100 via-slate-100 to-slate-200/90';
                      const fallbackIconColor = isMainOfficial
                        ? 'text-blue-600 border-blue-100'
                        : i === 1
                          ? 'text-emerald-600 border-emerald-100'
                          : 'text-slate-500 border-slate-200';

                      return (
                        <div
                          key={off.id || i}
                          className="group/offcard relative aspect-3/4 w-full rounded-2xl overflow-hidden border border-slate-200/90 hover:border-blue-400 shadow-2xs hover:shadow-lg transition-all duration-300 bg-slate-100"
                        >
                          {hasPhoto ? (
                            <AttachmentImage
                              src={formatImageUrl(off.photo)}
                              alt={off.name}
                              referrerPolicy="no-referrer"
                              className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover/offcard:scale-105"
                              onError={(e) => {
                                const fallback = getFallbackImageUrl(off.photo);
                                if (fallback && e.currentTarget.src !== fallback) {
                                  e.currentTarget.src = fallback;
                                } else {
                                  e.currentTarget.style.display = 'none';
                                  if (e.currentTarget.nextElementSibling) {
                                    e.currentTarget.nextElementSibling.style.display = 'flex';
                                  }
                                }
                              }}
                            />
                          ) : null}

                          <div
                            className={`absolute inset-0 flex flex-col items-center justify-center pb-14 bg-linear-to-b ${fallbackBg}`}
                            style={{ display: hasPhoto ? 'none' : 'flex' }}
                          >
                            <div
                              className={`w-14 h-14 rounded-2xl bg-white/85 border flex items-center justify-center shadow-2xs ${fallbackIconColor}`}
                            >
                              {isFilled ? (
                                <span className="text-lg font-black select-none">
                                  {getPersonInitials(off.name)}
                                </span>
                              ) : (
                                <Camera className="w-6 h-6 opacity-45" />
                              )}
                            </div>
                          </div>

                          <span
                            className={`absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full ${badgeBg} backdrop-blur-xs text-white text-[10px] font-extrabold uppercase tracking-wider shadow-xs`}
                          >
                            {badgeLabel}
                          </span>

                          <div className="absolute inset-x-0 bottom-0 z-10 pt-14 pb-3 px-3 bg-linear-to-t from-slate-950/95 via-slate-950/70 to-transparent text-white">
                            <p
                              className={`text-xs sm:text-sm leading-tight truncate ${
                                isFilled ? 'font-black uppercase' : 'font-semibold text-white/70'
                              }`}
                              title={off.name}
                            >
                              {isFilled ? off.name : 'Belum diisi'}
                            </p>
                            <p className="text-[10px] text-slate-300 truncate mt-0.5">
                              {off.role || roleSubTitle}
                            </p>
                            <div className="mt-1.5 pt-1.5 border-t border-white/15 flex items-center justify-between gap-1 text-[9.5px] font-mono">
                              <span className="text-slate-400">WA</span>
                              <span className="text-emerald-300 font-bold truncate">
                                {off.phone || '-'}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                /* Mode Edit Roster: 4 Cards dalam Grid yang Sama */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch">
                  {/* Edit Card 1: Danton (Draggable & Droppable untuk tukar posisi) */}
                  {(() => {
                    const isDantonDragged = draggedMember?.type === 'danton';
                    const isDantonTargeted = dragOverTarget?.type === 'danton';
                    return (
                  <div
                    draggable={true}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      setDraggedMember({ type: 'danton' });
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverTarget?.type !== 'danton') {
                        setDragOverTarget({ type: 'danton' });
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverTarget?.type === 'danton') {
                        setDragOverTarget(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedMember) {
                        swapRosterMembers(draggedMember, { type: 'danton' });
                      }
                      setDraggedMember(null);
                      setDragOverTarget(null);
                    }}
                    onDragEnd={() => {
                      setDraggedMember(null);
                      setDragOverTarget(null);
                    }}
                    className={`bg-white rounded-2xl border p-3 space-y-2.5 flex flex-col justify-between transition-all duration-150 ${
                      isDantonTargeted
                        ? 'border-red-500 ring-2 ring-red-400 bg-red-50/40 scale-[1.01] shadow-md'
                        : isDantonDragged
                        ? 'opacity-40 border-dashed border-red-400 scale-95'
                        : 'border-slate-200 shadow-2xs hover:border-red-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-black text-red-700 uppercase tracking-wider">
                      <span className="inline-flex items-center gap-1">
                        <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab active:cursor-grabbing shrink-0" />
                        <span>Geser untuk Tukar</span>
                      </span>
                    </div>
                    <div className="relative group shrink-0">
                      <div
                        onClick={() => triggerRosterPhotoUpload({ type: 'danton' })}
                        className="aspect-3/4 w-full rounded-xl bg-slate-800 border border-slate-200 shadow-inner relative overflow-hidden flex items-center justify-center cursor-pointer group hover:border-red-500 transition-colors"
                        title="Klik untuk unggah pasfoto Danton"
                      >
                        {hasDantonPhoto ? (
                          <AttachmentImage
                            src={formatImageUrl(dantonPhotoUrl)}
                            alt={dantonName || 'Danton'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 bg-slate-800 p-2">
                            <span className="text-3xl font-black text-slate-300">
                              {getPersonInitials(dantonName)}
                            </span>
                          </div>
                        )}
                        <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold shadow-2xs uppercase tracking-wider">
                          Danton
                        </span>
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 text-white text-[10px] font-bold">
                          <Camera className="w-3.5 h-3.5" />
                          <span>Ganti Foto</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerRosterPhotoUpload({ type: 'danton' })}
                        className="absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-amber-400 text-slate-950 shadow-2xs hover:bg-amber-300 transition-all cursor-pointer"
                        title="Unggah Pasfoto Danton"
                      >
                        <Upload className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="space-y-1.5 text-left pt-1">
                      <div>
                        <label className="text-[9px] font-bold text-slate-400 uppercase block mb-0.5">Nama Danton</label>
                        <input
                          type="text"
                          placeholder="Nama Lengkap Danton"
                          value={rosterDraft?.danton?.name || ''}
                          onChange={e => setRosterDraft({
                            ...rosterDraft,
                            danton: { ...rosterDraft.danton, name: e.target.value }
                          })}
                          className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-red-500"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          placeholder="NISN"
                          value={rosterDraft?.danton?.nisn || ''}
                          onChange={e => setRosterDraft({
                            ...rosterDraft,
                            danton: { ...rosterDraft.danton, nisn: e.target.value }
                          })}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono focus:outline-hidden focus:ring-1 focus:ring-red-500"
                        />
                        <select
                          value={rosterDraft?.danton?.class || ''}
                          onChange={e => setRosterDraft({
                            ...rosterDraft,
                            danton: { ...rosterDraft.danton, class: e.target.value }
                          })}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold focus:outline-hidden focus:ring-1 focus:ring-red-500"
                        >
                          <option value="">Kelas</option>
                          {availableClassOptions.map(cls => (
                            <option key={cls} value={cls}>Kelas {cls}</option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          placeholder="Kota Lahir"
                          value={rosterDraft?.danton?.birthPlace || ''}
                          onChange={e => setRosterDraft({
                            ...rosterDraft,
                            danton: { ...rosterDraft.danton, birthPlace: e.target.value }
                          })}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] focus:outline-hidden focus:ring-1 focus:ring-red-500"
                        />
                        <input
                          type="date"
                          value={rosterDraft?.danton?.birthDate || ''}
                          onChange={e => setRosterDraft({
                            ...rosterDraft,
                            danton: { ...rosterDraft.danton, birthDate: e.target.value }
                          })}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] focus:outline-hidden focus:ring-1 focus:ring-red-500"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Catatan Medis (Opsional)"
                        value={rosterDraft?.danton?.medicalHistory || ''}
                        onChange={e => setRosterDraft({
                          ...rosterDraft,
                          danton: { ...rosterDraft.danton, medicalHistory: e.target.value }
                        })}
                        className="w-full px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-sm text-[10px] focus:outline-hidden focus:ring-1 focus:ring-red-500 placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                    );
                  })()}

                  {/* Edit Cards 2, 3, 4: Officials */}
                  {rosterDraft?.officials?.map((off, i) => {
                    const isMainOfficial = i === 0 || off.category === 'official';
                    const hasPhoto = off.photo && typeof off.photo === 'string' && off.photo !== '#' && !off.photo.startsWith('#') && !off.photo.includes('drive.google.com/open?id=');
                    const badgeLabel = isMainOfficial ? 'Official' : i === 1 ? 'Medis' : 'Dokumentasi';
                    const badgeBg = isMainOfficial ? 'bg-blue-600' : i === 1 ? 'bg-emerald-600' : 'bg-slate-700';

                    return (
                      <div
                        key={off.id || i}
                        className="p-3 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between space-y-2.5 shadow-2xs"
                      >
                        <div className="relative group shrink-0">
                          <div
                            onClick={() => triggerRosterPhotoUpload({ type: 'official', index: i })}
                            className="aspect-3/4 w-full rounded-xl bg-slate-800 border border-slate-200 shadow-inner relative overflow-hidden flex items-center justify-center cursor-pointer group hover:border-blue-500 transition-colors"
                            title="Klik untuk unggah pasfoto pendamping"
                          >
                            {hasPhoto ? (
                              <AttachmentImage
                                src={formatImageUrl(off.photo)}
                                alt={off.name || 'Pendamping'}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 bg-slate-800 p-2">
                                <span className="text-3xl font-black text-slate-300">
                                  {getPersonInitials(off.name)}
                                </span>
                              </div>
                            )}
                            <span className={`absolute top-1.5 right-1.5 px-2 py-0.5 rounded-md ${badgeBg} text-white text-[10px] font-bold shadow-2xs uppercase tracking-wider`}>
                              {badgeLabel}
                            </span>
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 text-white text-[10px] font-bold">
                              <Camera className="w-3.5 h-3.5" />
                              <span>Ganti Foto</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => triggerRosterPhotoUpload({ type: 'official', index: i })}
                            className="absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-yellow-400 text-slate-950 shadow-2xs hover:bg-yellow-300 transition-all cursor-pointer"
                            title="Unggah Pasfoto"
                          >
                            <Upload className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="w-full space-y-1.5 pt-1 text-left">
                          <div>
                            <label className="text-[9px] font-bold text-slate-400 uppercase block mb-0.5">Nama</label>
                            <input
                              type="text"
                              placeholder={isMainOfficial ? "Nama Official" : "Nama Pendukung"}
                              value={off.name || ''}
                              onChange={e => {
                                const updated = rosterDraft.officials.map((item, idx) =>
                                  idx === i ? { ...item, name: e.target.value } : item
                                );
                                setRosterDraft({ ...rosterDraft, officials: updated });
                              }}
                              className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                            />
                          </div>

                          <div>
                            <label className="text-[9px] font-bold text-slate-400 uppercase block mb-0.5">Peran</label>
                            <input
                              type="text"
                              placeholder="Peran / Jabatan"
                              value={off.role || ''}
                              onChange={e => {
                                const updated = rosterDraft.officials.map((item, idx) =>
                                  idx === i ? { ...item, role: e.target.value } : item
                                );
                                setRosterDraft({ ...rosterDraft, officials: updated });
                              }}
                              className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-700 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                            />
                          </div>

                          <div>
                            <label className="text-[9px] font-bold text-slate-400 uppercase block mb-0.5">No. WhatsApp</label>
                            <input
                              type="text"
                              placeholder="08xxxxxxxxxx"
                              value={off.phone || ''}
                              onChange={e => {
                                const updated = rosterDraft.officials.map((item, idx) =>
                                  idx === i ? { ...item, phone: e.target.value } : item
                                );
                                setRosterDraft({ ...rosterDraft, officials: updated });
                              }}
                              className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono text-slate-700 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* 21 Pasukan Inti Grid */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200 pb-3">
              <div>
                <span className="font-black text-xs uppercase tracking-wider text-slate-900 block">
                  21 Pasukan Inti (3 Saf × 7 Banjar)
                </span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Formasi barisan resmi · Nomor dada disematkan pada Saf 2 Banjar 1 (S2B1)
                </span>
              </div>

              {!isEditingRoster && (
                <GlassTabs
                  aria-label="Filter Saf Pasukan Inti"
                  size="sm"
                  value={String(selectedSaf)}
                  onValueChange={(val) => setSelectedSaf(val === 'all' ? 'all' : Number(val))}
                  className="w-full sm:w-auto rounded-xl bg-slate-100 border border-slate-200/80 [&>[role=radio]]:flex-1 sm:[&>[role=radio]]:flex-initial"
                  highlightClassName="bg-slate-900 shadow-2xs"
                  options={[
                    { id: 'all', label: 'Semua' },
                    { id: '1', label: 'Saf 1' },
                    { id: '2', label: 'Saf 2' },
                    { id: '3', label: 'Saf 3' },
                  ].map(tab => ({
                    value: tab.id,
                    label: (
                      <span className={`text-[11px] font-extrabold ${String(selectedSaf) === tab.id ? 'text-white' : 'text-slate-600'}`}>
                        {tab.label}
                      </span>
                    ),
                  }))}
                />
              )}
            </div>

            {!isEditingRoster ? (
              Array.isArray(currentTeam.roster?.pasukan) && currentTeam.roster.pasukan.length > 0 ? (
                <div className="space-y-4">
                  {[1, 2, 3]
                    .filter(saf => selectedSaf === 'all' || selectedSaf === saf)
                    .map(saf => {
                      const safMembers = currentTeam.roster.pasukan.filter(p => p.safNumber === saf);
                      const filledInSaf = safMembers.filter(
                        p => p?.name && p.name.trim() !== '' && p.name !== '-'
                      ).length;

                      return (
                        <div
                          key={saf}
                          className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                            <span className="font-extrabold text-xs uppercase tracking-wider text-slate-800">
                              Saf {saf}{' '}
                              <span className="text-slate-400 font-semibold">
                                · {saf === 1 ? 'Saf Depan' : saf === 2 ? 'Saf Tengah' : 'Saf Belakang'}
                              </span>
                            </span>
                            <span
                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${
                                filledInSaf === 7
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-white text-slate-500 border-slate-200'
                              }`}
                            >
                              {filledInSaf}/7 Terisi
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
                            {safMembers.map(person => {
                              const hasPhoto =
                                person.photo &&
                                typeof person.photo === 'string' &&
                                person.photo !== '#' &&
                                !person.photo.startsWith('#') &&
                                !person.photo.includes('drive.google.com/open?id=');
                              const isFilled = Boolean(
                                person.name && person.name.trim() !== '' && person.name !== '-'
                              );
                              const isChestPinSlot = saf === 2 && Number(person.banjarNumber) === 1;

                              return (
                                <div
                                  key={person.id}
                                  className={`group/pcard relative aspect-3/4 w-full rounded-2xl overflow-hidden border transition-all duration-300 ${
                                    isFilled
                                      ? 'border-slate-200/90 hover:border-red-400 shadow-2xs hover:shadow-md bg-slate-100'
                                      : 'border-dashed border-slate-300/90 bg-linear-to-b from-slate-50 to-slate-100/90'
                                  }`}
                                >
                                  {hasPhoto ? (
                                    <AttachmentImage
                                      src={formatImageUrl(person.photo)}
                                      alt={person.name}
                                      referrerPolicy="no-referrer"
                                      className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover/pcard:scale-105"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                        if (e.currentTarget.nextElementSibling) {
                                          e.currentTarget.nextElementSibling.style.display = 'flex';
                                        }
                                      }}
                                    />
                                  ) : null}

                                  {/* Clean Fallback Studio Frame */}
                                  <div
                                    className="absolute inset-0 flex flex-col items-center justify-center pb-12"
                                    style={{ display: hasPhoto ? 'none' : 'flex' }}
                                  >
                                    {isFilled ? (
                                      <div className="w-11 h-11 rounded-xl bg-white/90 border border-slate-200 flex items-center justify-center shadow-2xs">
                                        <span className="text-sm font-black text-slate-700 select-none">
                                          {getPersonInitials(person.name)}
                                        </span>
                                      </div>
                                    ) : (
                                      <Camera className="w-6 h-6 text-slate-300" />
                                    )}
                                  </div>

                                  {/* Top Position Badges */}
                                  <div className="absolute top-2 inset-x-2 z-10 flex items-center justify-between gap-1">
                                    <span className="px-2 py-0.5 rounded-md bg-slate-900/85 backdrop-blur-xs text-white text-[9.5px] font-mono font-black shadow-2xs">
                                      B{person.banjarNumber}
                                    </span>
                                    {isChestPinSlot && (
                                      <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[8.5px] font-black uppercase shadow-2xs">
                                        No. Dada
                                      </span>
                                    )}
                                    {person.medicalHistory && !isChestPinSlot && (
                                      <span
                                        className="w-5 h-5 rounded-full bg-rose-500 text-white text-[9px] flex items-center justify-center shadow-2xs"
                                        title={`Riwayat Medis: ${person.medicalHistory}`}
                                      >
                                        🩺
                                      </span>
                                    )}
                                  </div>

                                  {/* Bottom Scrim & Compact Identity */}
                                  <div
                                    className={`absolute inset-x-0 bottom-0 z-10 pt-10 pb-2.5 px-2.5 ${
                                      hasPhoto
                                        ? 'bg-linear-to-t from-slate-950/95 via-slate-950/70 to-transparent text-white'
                                        : 'bg-linear-to-t from-slate-900/85 via-slate-900/55 to-transparent text-white'
                                    }`}
                                  >
                                    <p
                                      className={`text-[11px] leading-tight truncate ${
                                        isFilled ? 'font-black uppercase' : 'font-semibold text-white/75'
                                      }`}
                                      title={person.name}
                                    >
                                      {isFilled ? person.name : 'Belum diisi'}
                                    </p>
                                    <div className="mt-1 flex items-center justify-between gap-1 text-[9px] font-mono text-slate-300">
                                      <span className="truncate">
                                        {person.class ? formatGradeDisplay(person.class, 'Kls') : 'Kls -'}
                                      </span>
                                      <span className="truncate">
                                        {person.nisn || '—'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-500 text-center space-y-2">
                  <p>Data 21 pasukan inti belum diisi.</p>
                  <GlassButton
                    type="button"
                    size="sm"
                    material="tinted"
                    onClick={initRosterDraft}
                    icon={<Edit3 className="w-3.5 h-3.5" />}
                    iconPosition="start"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs"
                  >
                    Isi 21 Personel Sekarang
                  </GlassButton>
                </div>
              )
            ) : (
              <div className="grid sm:grid-cols-3 gap-4">
                {[1, 2, 3].map(saf => (
                  <div key={saf} className="bg-slate-50 border border-blue-200 rounded-2xl p-4 space-y-3">
                    <div className="font-black text-xs uppercase tracking-wider text-blue-900 border-b border-slate-200 pb-2 flex items-center justify-between">
                      <span>Saf {saf} (7 Anggota)</span>
                    </div>
                    <div className="space-y-3">
                      {rosterDraft?.pasukan
                        ?.filter(p => p.safNumber === saf)
                        .map(person => {
                          const isBeingDragged = draggedMember?.type === 'pasukan' && draggedMember?.id === person.id;
                          const isTargeted = dragOverTarget?.type === 'pasukan' && dragOverTarget?.id === person.id;

                          return (
                            <div
                              key={person.id}
                              draggable={true}
                              onDragStart={(e) => {
                                e.dataTransfer.effectAllowed = 'move';
                                setDraggedMember({ type: 'pasukan', id: person.id });
                              }}
                              onDragOver={(e) => {
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                if (dragOverTarget?.type !== 'pasukan' || dragOverTarget?.id !== person.id) {
                                  setDragOverTarget({ type: 'pasukan', id: person.id });
                                }
                              }}
                              onDragLeave={() => {
                                if (dragOverTarget?.type === 'pasukan' && dragOverTarget?.id === person.id) {
                                  setDragOverTarget(null);
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                if (draggedMember) {
                                  swapRosterMembers(draggedMember, { type: 'pasukan', id: person.id });
                                }
                                setDraggedMember(null);
                                setDragOverTarget(null);
                              }}
                              onDragEnd={() => {
                                setDraggedMember(null);
                                setDragOverTarget(null);
                              }}
                              className={`bg-white p-3 rounded-2xl border transition-all duration-150 space-y-2 select-none ${
                                isTargeted
                                  ? 'border-blue-500 ring-2 ring-blue-400 bg-blue-50/70 scale-[1.02] shadow-md'
                                  : isBeingDragged
                                  ? 'opacity-40 border-dashed border-blue-400 scale-95'
                                  : 'border-slate-200 shadow-2xs hover:border-blue-300'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5 text-[10px] font-black text-blue-700 uppercase tracking-wider">
                                  <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab active:cursor-grabbing shrink-0" />
                                  <span>Saf {saf} - Banjar {person.banjarNumber}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => triggerRosterPhotoUpload({ type: 'pasukan', id: person.id })}
                                  className="text-[10px] font-bold text-blue-700 hover:text-blue-900 bg-blue-50 px-2 py-0.5 rounded-sm border border-blue-200 flex items-center gap-1"
                                >
                                  <Camera className="w-3 h-3" />
                                  <span>{person.photo ? 'Ganti Foto' : 'Unggah Foto'}</span>
                                </button>
                              </div>

                              <div className="flex gap-2.5 items-start">
                                <div
                                  onClick={() => triggerRosterPhotoUpload({ type: 'pasukan', id: person.id })}
                                  className="w-12 h-14 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center shrink-0 overflow-hidden cursor-pointer hover:border-blue-500 relative"
                                  title="Klik untuk unggah foto anggota"
                                >
                                  {person.photo && typeof person.photo === 'string' && person.photo !== '#' && !person.photo.startsWith('#') && !person.photo.includes('drive.google.com/open?id=') ? (
                                    <AttachmentImage
                                      src={formatImageUrl(person.photo)}
                                      alt={person.name}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                        if (e.currentTarget.nextElementSibling) {
                                          e.currentTarget.nextElementSibling.style.display = 'flex';
                                        }
                                      }}
                                    />
                                  ) : null}
                                  <div
                                    className="w-full h-full flex items-center justify-center text-slate-400 bg-slate-50"
                                    style={{
                                      display: person.photo && typeof person.photo === 'string' && person.photo !== '#' && !person.photo.startsWith('#') && !person.photo.includes('drive.google.com/open?id=') ? 'none' : 'flex'
                                    }}
                                  >
                                    <Camera className="w-5 h-5 text-slate-400" />
                                  </div>
                                </div>

                                <div className="flex-1 space-y-1.5 min-w-0">
                                  <input
                                    type="text"
                                    placeholder="Nama Lengkap Anggota"
                                    value={person.name}
                                    onChange={e => {
                                      const updated = rosterDraft.pasukan.map(p =>
                                        p.id === person.id ? { ...p, name: e.target.value } : p
                                      );
                                      setRosterDraft({ ...rosterDraft, pasukan: updated });
                                    }}
                                    className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                                  />

                                  <div className="grid grid-cols-2 gap-1.5">
                                    <input
                                      type="text"
                                      placeholder="NISN"
                                      value={person.nisn}
                                      onChange={e => {
                                        const updated = rosterDraft.pasukan.map(p =>
                                          p.id === person.id ? { ...p, nisn: e.target.value } : p
                                        );
                                        setRosterDraft({ ...rosterDraft, pasukan: updated });
                                      }}
                                      className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                                    />
                                    <select
                                      value={person.class || ''}
                                      onChange={e => {
                                        const updated = rosterDraft.pasukan.map(p =>
                                          p.id === person.id ? { ...p, class: e.target.value } : p
                                        );
                                        setRosterDraft({ ...rosterDraft, pasukan: updated });
                                      }}
                                      className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                                    >
                                      <option value="">Pilih Kelas</option>
                                      {availableClassOptions.map(cls => (
                                        <option key={cls} value={cls}>Kelas {cls}</option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="grid grid-cols-2 gap-1.5">
                                    <input
                                      type="text"
                                      placeholder="Tempat Lahir"
                                      value={person.birthPlace || ''}
                                      onChange={e => {
                                        const updated = rosterDraft.pasukan.map(p =>
                                          p.id === person.id ? { ...p, birthPlace: e.target.value } : p
                                        );
                                        setRosterDraft({ ...rosterDraft, pasukan: updated });
                                      }}
                                      className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                                    />
                                    <input
                                      type="date"
                                      placeholder="Tgl Lahir"
                                      value={person.birthDate || ''}
                                      onChange={e => {
                                        const updated = rosterDraft.pasukan.map(p =>
                                          p.id === person.id ? { ...p, birthDate: e.target.value } : p
                                        );
                                        setRosterDraft({ ...rosterDraft, pasukan: updated });
                                      }}
                                      className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                                    />
                                  </div>

                                  <input
                                    type="text"
                                    placeholder="Riwayat Sakit / Alergi (Opsional)"
                                    value={person.medicalHistory || ''}
                                    onChange={e => {
                                      const updated = rosterDraft.pasukan.map(p =>
                                        p.id === person.id ? { ...p, medicalHistory: e.target.value } : p
                                      );
                                      setRosterDraft({ ...rosterDraft, pasukan: updated });
                                    }}
                                    className="w-full px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-sm text-[10px] focus:outline-hidden focus:ring-1 focus:ring-rose-400 placeholder:text-slate-400"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cadangan Section */}
          <div className="pt-2">
            <div className="bg-amber-50/50 border border-amber-200/80 rounded-3xl p-4 sm:p-5 space-y-3.5">
              <div className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-amber-200/70 pb-2">
                <span>3 Personel Cadangan Peleton</span>
              </div>
              {!isEditingRoster ? (
                Array.isArray(currentTeam.roster?.cadangan) && currentTeam.roster.cadangan.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 max-w-2xl mx-auto">
                    {currentTeam.roster.cadangan.map((c, i) => {
                      const hasCPhoto =
                        c.photo &&
                        typeof c.photo === 'string' &&
                        c.photo !== '#' &&
                        !c.photo.startsWith('#') &&
                        !c.photo.includes('drive.google.com/open?id=');
                      const isFilled = Boolean(c.name && c.name.trim() !== '' && c.name !== '-');

                      return (
                        <div
                          key={c.id || i}
                          className={`group/cadangan relative aspect-3/4 w-full rounded-2xl overflow-hidden border transition-all duration-300 ${
                            isFilled
                              ? 'border-amber-200 hover:border-amber-400 shadow-2xs hover:shadow-md bg-amber-50'
                              : 'border-dashed border-amber-300/90 bg-linear-to-b from-amber-50/70 to-amber-100/60'
                          }`}
                        >
                          {hasCPhoto ? (
                            <AttachmentImage
                              src={formatImageUrl(c.photo)}
                              alt={c.name}
                              referrerPolicy="no-referrer"
                              className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover/cadangan:scale-105"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                if (e.currentTarget.nextElementSibling) {
                                  e.currentTarget.nextElementSibling.style.display = 'flex';
                                }
                              }}
                            />
                          ) : null}

                          <div
                            className="absolute inset-0 flex flex-col items-center justify-center pb-12"
                            style={{ display: hasCPhoto ? 'none' : 'flex' }}
                          >
                            <div className="w-12 h-12 rounded-2xl bg-white/85 border border-amber-200/80 flex items-center justify-center shadow-2xs">
                              {isFilled ? (
                                <span className="text-base font-black text-amber-800 select-none">
                                  {getPersonInitials(c.name)}
                                </span>
                              ) : (
                                <Camera className="w-5 h-5 text-amber-400" />
                              )}
                            </div>
                          </div>

                          <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase shadow-2xs">
                            Cadangan {i + 1}
                          </span>

                          {c.medicalHistory && (
                            <span
                              className="absolute top-2.5 right-2.5 z-10 w-6 h-6 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center shadow-2xs"
                              title={`Riwayat Medis: ${c.medicalHistory}`}
                            >
                              🩺
                            </span>
                          )}

                          <div className="absolute inset-x-0 bottom-0 z-10 pt-12 pb-2.5 px-3 bg-linear-to-t from-slate-950/95 via-slate-950/70 to-transparent text-white">
                            <p
                              className={`text-xs leading-tight truncate ${
                                isFilled ? 'font-black uppercase' : 'font-semibold text-white/75'
                              }`}
                              title={c.name}
                            >
                              {isFilled ? c.name : 'Belum diisi'}
                            </p>
                            <div className="mt-1 flex items-center justify-between gap-1 text-[9.5px] font-mono text-slate-300">
                              <span>{c.class ? formatGradeDisplay(c.class, 'Kls') : 'Kls -'}</span>
                              <span className="truncate">{c.nisn || 'Opsional'}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">Belum ada personel cadangan</div>
                )
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {rosterDraft?.cadangan?.map((c, i) => {
                  const isBeingDragged = draggedMember?.type === 'cadangan' && draggedMember?.index === i;
                  const isTargeted = dragOverTarget?.type === 'cadangan' && dragOverTarget?.index === i;

                  return (
                    <div
                      key={c.id || i}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move';
                        setDraggedMember({ type: 'cadangan', index: i });
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverTarget?.type !== 'cadangan' || dragOverTarget?.index !== i) {
                          setDragOverTarget({ type: 'cadangan', index: i });
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverTarget?.type === 'cadangan' && dragOverTarget?.index === i) {
                          setDragOverTarget(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggedMember) {
                          swapRosterMembers(draggedMember, { type: 'cadangan', index: i });
                        }
                        setDraggedMember(null);
                        setDragOverTarget(null);
                      }}
                      onDragEnd={() => {
                        setDraggedMember(null);
                        setDragOverTarget(null);
                      }}
                      className={`bg-white p-3 rounded-2xl border transition-all duration-150 space-y-2 select-none ${
                        isTargeted
                          ? 'border-amber-500 ring-2 ring-amber-400 bg-amber-50/70 scale-[1.02] shadow-md'
                          : isBeingDragged
                          ? 'opacity-40 border-dashed border-amber-400 scale-95'
                          : 'border-slate-200 shadow-2xs hover:border-amber-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-800">
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab active:cursor-grabbing shrink-0" />
                          <span>Cadangan #{i + 1}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => triggerRosterPhotoUpload({ type: 'cadangan', index: i })}
                          className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-sm border border-amber-200 flex items-center gap-1"
                        >
                          <Camera className="w-3 h-3" />
                          <span>{c.photo ? 'Ganti Foto' : 'Unggah Foto'}</span>
                        </button>
                      </div>

                      <div className="flex gap-2.5 items-start">
                        <div
                          onClick={() => triggerRosterPhotoUpload({ type: 'cadangan', index: i })}
                          className="w-12 h-14 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center shrink-0 overflow-hidden cursor-pointer hover:border-amber-500 relative"
                          title="Klik untuk unggah pasfoto cadangan"
                        >
                          {c.photo && typeof c.photo === 'string' && c.photo !== '#' && !c.photo.startsWith('#') && !c.photo.includes('drive.google.com/open?id=') ? (
                            <AttachmentImage
                              src={formatImageUrl(c.photo)}
                              alt={c.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                if (e.currentTarget.nextElementSibling) {
                                  e.currentTarget.nextElementSibling.style.display = 'flex';
                                }
                              }}
                            />
                          ) : null}
                          <div
                            className="w-full h-full flex items-center justify-center text-slate-400 bg-slate-50"
                            style={{
                              display: c.photo && typeof c.photo === 'string' && c.photo !== '#' && !c.photo.startsWith('#') && !c.photo.includes('drive.google.com/open?id=') ? 'none' : 'flex'
                            }}
                          >
                            <Camera className="w-5 h-5 text-slate-400" />
                          </div>
                        </div>

                        <div className="flex-1 space-y-1.5 min-w-0">
                          <input
                            type="text"
                            placeholder={`Nama Cadangan #${i + 1}`}
                            value={c.name}
                            onChange={e => {
                              const updated = rosterDraft.cadangan.map((item, idx) =>
                                idx === i ? { ...item, name: e.target.value } : item
                              );
                              setRosterDraft({ ...rosterDraft, cadangan: updated });
                            }}
                            className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              placeholder="NISN"
                              value={c.nisn}
                              onChange={e => {
                                const updated = rosterDraft.cadangan.map((item, idx) =>
                                  idx === i ? { ...item, nisn: e.target.value } : item
                                );
                                setRosterDraft({ ...rosterDraft, cadangan: updated });
                              }}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono"
                            />
                            <select
                              value={c.class || ''}
                              onChange={e => {
                                const updated = rosterDraft.cadangan.map((item, idx) =>
                                  idx === i ? { ...item, class: e.target.value } : item
                                );
                                setRosterDraft({ ...rosterDraft, cadangan: updated });
                              }}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold"
                            >
                              <option value="">Pilih Kelas</option>
                              {availableClassOptions.map(cls => (
                                <option key={cls} value={cls}>Kelas {cls}</option>
                              ))}
                            </select>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              placeholder="Tempat Lahir"
                              value={c.birthPlace || ''}
                              onChange={e => {
                                const updated = rosterDraft.cadangan.map((item, idx) =>
                                  idx === i ? { ...item, birthPlace: e.target.value } : item
                                );
                                setRosterDraft({ ...rosterDraft, cadangan: updated });
                              }}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px]"
                            />
                            <input
                              type="date"
                              value={c.birthDate || ''}
                              onChange={e => {
                                const updated = rosterDraft.cadangan.map((item, idx) =>
                                  idx === i ? { ...item, birthDate: e.target.value } : item
                                );
                                setRosterDraft({ ...rosterDraft, cadangan: updated });
                              }}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px]"
                            />
                          </div>

                          <input
                            type="text"
                            placeholder="Riwayat Sakit / Alergi (Opsional)"
                            value={c.medicalHistory || ''}
                            onChange={e => {
                              const updated = rosterDraft.cadangan.map((item, idx) =>
                                idx === i ? { ...item, medicalHistory: e.target.value } : item
                              );
                              setRosterDraft({ ...rosterDraft, cadangan: updated });
                            }}
                            className="w-full px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-sm text-[10px] focus:outline-hidden focus:ring-1 focus:ring-rose-400 placeholder:text-slate-400"
                          />

                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        </>
      )}
    </div>
  );
}
