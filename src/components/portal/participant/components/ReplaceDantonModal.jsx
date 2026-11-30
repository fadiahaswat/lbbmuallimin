import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  RefreshCw,
  UserPlus,
  ArrowLeftRight,
  Camera,
  Upload,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Search,
  History,
  ChevronDown,
  ChevronUp,
  Loader2,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { formatImageUrl, getFallbackImageUrl } from '../../../../services/sheetService.js';
import { appAlert } from '../../../../utils/appDialog.js';

const REASON_OPTIONS = [
  'Rotasi / Strategi Peleton',
  'Danton Sebelumnya Sakit / Berhalangan',
  'Perbaikan Kesalahan Input Data',
  'Lainnya',
];

const hasValidPhoto = (url) => {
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

const getInitials = (name) => {
  if (!name || typeof name !== 'string') return '?';
  const clean = name.trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const formatDateTimeId = (iso) => {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

export default function ReplaceDantonModal({
  isOpen,
  onClose,
  currentTeam,
  availableClassOptions = ['7', '8', '9'],
  isRosterLocked = false,
  onReplaceDanton,
}) {
  const [mode, setMode] = useState('new'); // 'new' | 'swap'
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSwapKey, setSelectedSwapKey] = useState('');
  const [reason, setReason] = useState(REASON_OPTIONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  const [newDanton, setNewDanton] = useState({
    name: '',
    nisn: '',
    class: '',
    birthPlace: '',
    birthDate: '',
    medicalHistory: '',
    photo: null,
  });

  const [dantonCardFile, setDantonCardFile] = useState(null);

  const photoInputRef = useRef(null);
  const cardInputRef = useRef(null);

  const currentDanton = currentTeam?.roster?.danton || {};
  const currentDantonName = (currentDanton?.name || currentTeam?.dantonName || '').trim();
  const currentDantonPhoto = currentDanton?.photo || null;

  // Daftar kandidat anggota existing (Pasukan Inti & Cadangan yang sudah ada namanya)
  const swapCandidates = useMemo(() => {
    const list = [];
    const pasukan = Array.isArray(currentTeam?.roster?.pasukan) ? currentTeam.roster.pasukan : [];
    const cadangan = Array.isArray(currentTeam?.roster?.cadangan) ? currentTeam.roster.cadangan : [];

    pasukan.forEach((p) => {
      if (hasValidName(p?.name)) {
        list.push({
          key: `pasukan:${p.id}`,
          type: 'pasukan',
          id: p.id,
          label: `Saf ${p.safNumber} Banjar ${p.banjarNumber}`,
          shortBadge: `S${p.safNumber}·B${p.banjarNumber}`,
          badgeClass: 'bg-slate-900 text-white',
          person: p,
        });
      }
    });

    cadangan.forEach((c, idx) => {
      if (hasValidName(c?.name)) {
        list.push({
          key: `cadangan:${idx}`,
          type: 'cadangan',
          index: idx,
          label: `Cadangan ${idx + 1}`,
          shortBadge: `CAD ${idx + 1}`,
          badgeClass: 'bg-amber-400 text-slate-950',
          person: c,
        });
      }
    });

    return list;
  }, [currentTeam?.roster?.pasukan, currentTeam?.roster?.cadangan]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return swapCandidates;
    return swapCandidates.filter(
      (item) =>
        (item.person?.name || '').toLowerCase().includes(q) ||
        (item.person?.nisn || '').toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q)
    );
  }, [swapCandidates, searchQuery]);

  const selectedCandidate = useMemo(
    () => swapCandidates.find((c) => c.key === selectedSwapKey) || null,
    [swapCandidates, selectedSwapKey]
  );

  // Reset form saat modal dibuka
  useEffect(() => {
    if (!isOpen) return;
    setMode(swapCandidates.length > 0 ? 'swap' : 'new');
    setSearchQuery('');
    setSelectedSwapKey('');
    setReason(REASON_OPTIONS[0]);
    setCustomReason('');
    setDantonCardFile(null);
    setShowHistory(false);
    setNewDanton({
      name: '',
      nisn: '',
      class: '',
      birthPlace: '',
      birthDate: '',
      medicalHistory: '',
      photo: null,
    });
  }, [isOpen]);

  if (!isOpen || !currentTeam) return null;

  const historyList = Array.isArray(currentTeam.dantonChangeHistory)
    ? currentTeam.dantonChangeHistory
    : [];

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type?.startsWith('image/') && !/\.(jpg|jpeg|png|webp)$/i.test(file.name)) {
      appAlert('Format pasfoto tidak didukung. Gunakan file JPG, PNG, atau WEBP.', {
        title: 'Format Tidak Didukung',
        variant: 'warning',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const MAX_DIM = 400;
        let { width, height } = img;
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
        const compressed = canvas.toDataURL('image/jpeg', 0.65);
        setNewDanton((prev) => ({ ...prev, photo: compressed }));
      };
      img.onerror = () => {
        setNewDanton((prev) => ({ ...prev, photo: ev.target?.result || null }));
      };
      img.src = ev.target?.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCardSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const maxBytes = 3 * 1024 * 1024; // 3 MB sesuai Juknis Bab A.6
    if (file.size > maxBytes) {
      appAlert('Ukuran Kartu Pelajar Danton melebihi batas maksimal 3 MB sesuai Juknis.', {
        title: 'Ukuran Berkas Terlalu Besar',
        variant: 'warning',
      });
      return;
    }
    const isAllowed =
      file.type?.startsWith('image/') ||
      file.type === 'application/pdf' ||
      /\.(jpg|jpeg|png|webp|pdf)$/i.test(file.name);
    if (!isAllowed) {
      appAlert('Format berkas tidak didukung. Gunakan format PDF, JPG, atau PNG.', {
        title: 'Format Tidak Didukung',
        variant: 'warning',
      });
      return;
    }

    const isImg = file.type?.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (isImg) {
        const img = new Image();
        img.onload = () => {
          const MAX_DIM = 640;
          let { width, height } = img;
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
          const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
          const compressedUrl = isPng
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', 0.8);
          const estKb = Math.round((compressedUrl.length * 0.75) / 1024);
          setDantonCardFile({
            name: file.name,
            size: `${estKb} KB (Compressed)`,
            uploadedAt: new Date().toISOString(),
            url: compressedUrl,
          });
        };
        img.onerror = () => {
          setDantonCardFile({
            name: file.name,
            size: `${(file.size / 1024).toFixed(1)} KB`,
            uploadedAt: new Date().toISOString(),
            url: ev.target?.result || '#',
          });
        };
        img.src = ev.target?.result;
      } else {
        setDantonCardFile({
          name: file.name,
          size: `${(file.size / 1024).toFixed(1)} KB`,
          uploadedAt: new Date().toISOString(),
          url: ev.target?.result || '#',
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isRosterLocked || isSaving || !onReplaceDanton) return;

    const finalReason =
      reason === 'Lainnya' ? (customReason.trim() || 'Pergantian mandiri') : reason;

    if (mode === 'swap') {
      if (!selectedCandidate) {
        appAlert('Pilih terlebih dahulu anggota pasukan atau cadangan yang akan menjadi Danton baru.', {
          title: 'Anggota Belum Dipilih',
          variant: 'warning',
        });
        return;
      }
      setIsSaving(true);
      try {
        await onReplaceDanton({
          mode: 'swap',
          swapTarget: {
            type: selectedCandidate.type,
            id: selectedCandidate.id,
            index: selectedCandidate.index,
            label: selectedCandidate.label,
          },
          dantonCardFile,
          reason: finalReason,
        });
        onClose();
      } catch (err) {
        console.error('Gagal menukar Danton:', err);
        appAlert('Terjadi kesalahan saat menyimpan pergantian Danton.', {
          title: 'Gagal Menyimpan',
          variant: 'danger',
        });
      } finally {
        setIsSaving(false);
      }
      return;
    }

    // Mode: Input Danton Baru
    if (!hasValidName(newDanton.name)) {
      appAlert('Nama lengkap Danton baru wajib diisi.', {
        title: 'Nama Danton Wajib Diisi',
        variant: 'warning',
      });
      return;
    }

    setIsSaving(true);
    try {
      await onReplaceDanton({
        mode: 'new',
        newDanton: {
          ...newDanton,
          name: newDanton.name.trim().toUpperCase(),
        },
        dantonCardFile,
        reason: finalReason,
      });
      onClose();
    } catch (err) {
      console.error('Gagal mengganti Danton:', err);
      appAlert('Terjadi kesalahan saat menyimpan data Danton baru.', {
        title: 'Gagal Menyimpan',
        variant: 'danger',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hidden File Inputs */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoSelect}
          className="hidden"
        />
        <input
          ref={cardInputRef}
          type="file"
          accept="image/*,.pdf"
          onChange={handleCardSelect}
          className="hidden"
        />

        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 sm:px-6 sm:py-5 border-b border-slate-100 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-red-700 text-white flex items-center justify-center shrink-0 shadow-sm">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-slate-950 tracking-tight truncate">
                Ganti Komandan Peleton (Danton)
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 leading-snug">
                Pergantian mandiri berlaku s.d. H-1 Technical Meeting (8 Jan 2027 pukul 23.59 WIB)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
            title="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {isRosterLocked ? (
            <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-700 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-black text-amber-300 uppercase tracking-wider text-[10px]">
                  Data Personel Terkunci (Bab A.9.c)
                </p>
                <p className="mt-1 text-slate-200">
                  Batas pergantian Danton mandiri telah berakhir. Perubahan setelah Technical Meeting hanya dapat diproses melalui surat resmi Kepala Sekolah kepada Panitia.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Current Danton Info Strip */}
              <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90">
                <div className="w-12 h-14 rounded-xl overflow-hidden bg-slate-200 border border-slate-300 flex items-center justify-center shrink-0">
                  {hasValidPhoto(currentDantonPhoto) ? (
                    <img
                      src={formatImageUrl(currentDantonPhoto)}
                      alt={currentDantonName || 'Danton'}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const fb = getFallbackImageUrl(currentDantonPhoto);
                        if (fb && e.currentTarget.src !== fb) e.currentTarget.src = fb;
                        else e.currentTarget.style.display = 'none';
                      }}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span className="text-sm font-black text-slate-600">
                      {getInitials(currentDantonName)}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[9.5px] font-black uppercase tracking-wider">
                    Danton Saat Ini
                  </span>
                  <p className="text-sm font-black text-slate-900 uppercase truncate mt-1">
                    {currentDantonName || 'Belum diisi'}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono truncate">
                    {currentDanton?.class ? `Kelas ${String(currentDanton.class).replace(/^kelas\s*/i, '')}` : 'Kelas -'}
                    {' · '}
                    {currentDanton?.nisn ? `NISN ${currentDanton.nisn}` : 'NISN -'}
                  </p>
                </div>
              </div>

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 border border-slate-200/80 gap-1">
                <button
                  type="button"
                  onClick={() => setMode('swap')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    mode === 'swap'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  <span className="truncate">Tukar dengan Anggota ({swapCandidates.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('new')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    mode === 'new'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  <span className="truncate">Input Danton Baru</span>
                </button>
              </div>

              {/* MODE 1: TUKAR DENGAN ANGGOTA EXISTING */}
              {mode === 'swap' ? (
                <div className="space-y-3">
                  {swapCandidates.length === 0 ? (
                    <div className="p-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-2">
                      <p className="text-xs font-bold text-slate-700">
                        Belum ada anggota Pasukan Inti atau Cadangan yang terisi.
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Gunakan mode <strong>Input Danton Baru</strong> untuk langsung mengganti data Komandan Peleton.
                      </p>
                      <button
                        type="button"
                        onClick={() => setMode('new')}
                        className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Beralih ke Input Danton Baru</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Cari nama anggota, NISN, atau posisi (misal: Saf 1, Cadangan)..."
                          className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-red-600 focus:ring-1 focus:ring-red-600"
                        />
                      </div>

                      <div className="max-h-56 overflow-y-auto pr-1 space-y-1.5">
                        {filteredCandidates.map((cand) => {
                          const isSelected = selectedSwapKey === cand.key;
                          const p = cand.person;
                          return (
                            <button
                              key={cand.key}
                              type="button"
                              onClick={() => setSelectedSwapKey(cand.key)}
                              className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                isSelected
                                  ? 'border-red-600 bg-red-50/70 ring-1 ring-red-600'
                                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <div className="w-10 h-11 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                                {hasValidPhoto(p?.photo) ? (
                                  <img
                                    src={formatImageUrl(p.photo)}
                                    alt={p.name}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover object-top"
                                  />
                                ) : (
                                  <span className="text-xs font-black text-slate-500">
                                    {getInitials(p?.name)}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-black ${cand.badgeClass}`}>
                                    {cand.shortBadge}
                                  </span>
                                  <p className="text-xs font-black text-slate-900 uppercase truncate">
                                    {p.name}
                                  </p>
                                </div>
                                <p className="text-[10.5px] text-slate-500 font-mono mt-0.5 truncate">
                                  {cand.label} · {p.class ? `Kls ${String(p.class).replace(/^kelas\s*/i, '')}` : 'Kls -'} · {p.nisn || 'NISN -'}
                                </p>
                              </div>
                              <div
                                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'bg-red-600 border-red-600 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                              </div>
                            </button>
                          );
                        })}
                        {filteredCandidates.length === 0 && (
                          <p className="text-center text-xs text-slate-400 py-6">
                            Tidak ditemukan anggota yang cocok dengan "{searchQuery}".
                          </p>
                        )}
                      </div>

                      {selectedCandidate && (
                        <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs space-y-1">
                          <p className="font-black text-emerald-900 flex items-center gap-1.5">
                            <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Pratinjau Pertukaran Posisi:</span>
                          </p>
                          <p className="text-emerald-800">
                            • <strong>{selectedCandidate.person.name}</strong> ({selectedCandidate.label}) menjadi <strong>Danton Baru</strong>.
                          </p>
                          <p className="text-emerald-800">
                            • <strong>{currentDantonName || 'Danton Lama'}</strong> dipindahkan ke slot <strong>{selectedCandidate.label}</strong>.
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                /* MODE 2: INPUT DANTON BARU */
                <div className="grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-4 items-start">
                  {/* Pasfoto Upload */}
                  <div className="flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="group relative aspect-[3/4] w-28 sm:w-full rounded-2xl overflow-hidden border-2 border-dashed border-slate-300 hover:border-red-500 bg-slate-100 flex flex-col items-center justify-center cursor-pointer transition-colors"
                      title="Unggah pasfoto Danton baru"
                    >
                      {newDanton.photo ? (
                        <>
                          <img
                            src={newDanton.photo}
                            alt="Preview Danton Baru"
                            className="w-full h-full object-cover object-top"
                          />
                          <div className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-bold gap-1">
                            <Camera className="w-4 h-4" />
                            <span>Ganti Foto</span>
                          </div>
                        </>
                      ) : (
                        <div className="p-3 text-center text-slate-500">
                          <Camera className="w-6 h-6 mx-auto text-slate-400 mb-1.5" />
                          <span className="text-[10.5px] font-bold block leading-tight">
                            Unggah Pasfoto
                          </span>
                          <span className="text-[9px] text-slate-400 block mt-0.5">
                            JPG / PNG
                          </span>
                        </div>
                      )}
                    </button>
                    {newDanton.photo && (
                      <button
                        type="button"
                        onClick={() => setNewDanton((prev) => ({ ...prev, photo: null }))}
                        className="text-[10px] font-bold text-rose-600 hover:text-rose-800 cursor-pointer"
                      >
                        Hapus Foto
                      </button>
                    )}
                  </div>

                  {/* Biodata Fields */}
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Nama Lengkap Danton Baru <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Masukkan nama lengkap sesuai Kartu Pelajar"
                        value={newDanton.name}
                        onChange={(e) => setNewDanton((prev) => ({ ...prev, name: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-red-600 focus:ring-1 focus:ring-red-600"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10.5px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                          NISN (Opsional)
                        </label>
                        <input
                          type="text"
                          placeholder="10 digit NISN"
                          value={newDanton.nisn}
                          onChange={(e) => setNewDanton((prev) => ({ ...prev, nisn: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-none focus:bg-white focus:border-red-600 focus:ring-1 focus:ring-red-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[10.5px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                          Kelas (Opsional)
                        </label>
                        <select
                          value={newDanton.class}
                          onChange={(e) => setNewDanton((prev) => ({ ...prev, class: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-red-600 focus:ring-1 focus:ring-red-600 cursor-pointer"
                        >
                          <option value="">Pilih Kelas</option>
                          {availableClassOptions.map((cls) => (
                            <option key={cls} value={cls}>
                              Kelas {cls}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10.5px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                          Tempat Lahir
                        </label>
                        <input
                          type="text"
                          placeholder="Contoh: Yogyakarta"
                          value={newDanton.birthPlace}
                          onChange={(e) => setNewDanton((prev) => ({ ...prev, birthPlace: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-red-600 focus:ring-1 focus:ring-red-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[10.5px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                          Tanggal Lahir
                        </label>
                        <input
                          type="date"
                          value={newDanton.birthDate}
                          onChange={(e) => setNewDanton((prev) => ({ ...prev, birthDate: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-red-600 focus:ring-1 focus:ring-red-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                        Catatan Medis / Alergi (Opsional)
                      </label>
                      <input
                        type="text"
                        placeholder="Kosongkan jika tidak ada"
                        value={newDanton.medicalHistory}
                        onChange={(e) =>
                          setNewDanton((prev) => ({ ...prev, medicalHistory: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-red-600 focus:ring-1 focus:ring-red-600"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Upload Kartu Pelajar Danton Baru (Opsional) */}
              <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-slate-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 leading-tight">
                        Perbarui Kartu Pelajar Danton Baru (Opsional)
                      </p>
                      <p className="text-[10.5px] text-slate-500">
                        Format PDF / JPG / PNG, maks. 3 MB. Dapat juga diunggah nanti di tab Berkas.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => cardInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{dantonCardFile ? 'Ganti File' : 'Pilih File'}</span>
                  </button>
                </div>

                {dantonCardFile && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-bold text-emerald-900 truncate">{dantonCardFile.name}</span>
                      <span className="text-[10px] font-mono text-emerald-700 shrink-0">
                        {dantonCardFile.size}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDantonCardFile(null)}
                      className="p-1 text-emerald-700 hover:text-rose-600 cursor-pointer shrink-0"
                      title="Batalkan file"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Alasan Pergantian */}
              <div className="space-y-2">
                <label className="block text-[10.5px] font-bold text-slate-700 uppercase tracking-wider">
                  Alasan Pergantian Danton
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-red-600 focus:ring-1 focus:ring-red-600 cursor-pointer"
                >
                  {REASON_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {reason === 'Lainnya' && (
                  <input
                    type="text"
                    placeholder="Tuliskan alasan singkat pergantian..."
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-red-600 focus:ring-1 focus:ring-red-600"
                  />
                )}
              </div>

              {/* Peringatan Sinkronisasi Surat Tugas */}
              <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200 flex items-start gap-2.5 text-[11px] text-amber-950 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Catatan Juknis Bab A.9.c:</strong> Pastikan nama Danton terbaru tercantum secara sinkron pada{' '}
                  <strong>Surat Tugas / Rekomendasi Kepala Sekolah</strong> asli yang diserahkan saat Technical Meeting (9 Jan 2027).
                </div>
              </div>
            </>
          )}

          {/* Riwayat Pergantian Danton */}
          {historyList.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-bold text-slate-600 hover:text-slate-900 py-1 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-slate-400" />
                  <span>Riwayat Pergantian Danton ({historyList.length})</span>
                </span>
                {showHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showHistory && (
                <div className="mt-2 space-y-2 max-h-40 overflow-y-auto pr-1">
                  {historyList.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 truncate">
                          {item.previousName} → <span className="text-red-700">{item.newName}</span>
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {formatDateTimeId(item.changedAt)}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500">
                        {item.mode === 'swap'
                          ? `Tukar posisi dengan ${item.swappedWithLabel || 'anggota'}`
                          : 'Input Danton baru'}
                        {item.reason ? ` · ${item.reason}` : ''}
                        {item.cardUpdated ? ' · Kartu Pelajar diperbarui' : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {isRosterLocked ? 'Tutup' : 'Batal'}
            </button>
            {!isRosterLocked && (
              <button
                type="submit"
                disabled={isSaving || (mode === 'swap' && !selectedCandidate)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black shadow-sm hover:shadow-md transition-all cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Simpan Penggantian Danton</span>
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
