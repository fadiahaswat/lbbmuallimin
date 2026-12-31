import PrivacyReminder from '../common/PrivacyReminder.jsx';
import React, { useState, useEffect, useRef } from 'react';
import { GlassButton } from '@/components/liquid-glass';
import { appAlert } from '../../utils/appDialog.js';
import {
  ArrowLeft,
  AlertCircle,
  ExternalLink,
  RotateCcw,
  FileText,
  X,
  AlertTriangle,
  Clock
} from 'lucide-react';
import { useCompetition } from '../../context/CompetitionContext.jsx';
import { findTeamByEmail, isTestingTeam } from '../../context/competitionHelpers.js';
import { PAYMENT, CONTACT, EVENT, DOWNLOADS } from '../../config.js';
import logoImg from '../../assets/logo-tonti.png';
import titleLogoImg from '../../assets/title-logo.png';

// Subcomponents
import Step1SchoolAndAccount from './registration/Step1SchoolAndAccount.jsx';
import Step2DantonAndOfficial from './registration/Step2DantonAndOfficial.jsx';
import Step3PaymentAndPact from './registration/Step3PaymentAndPact.jsx';
import Step4Confirmation from './registration/Step4Confirmation.jsx';
import IntegrityPactModal from './registration/IntegrityPactModal.jsx';

const REGISTRATION_STEPS = [
  { label: 'Sekolah', description: 'Identitas sekolah & akun' },
  { label: 'Personel', description: 'Komandan & official' },
  { label: 'Berkas', description: 'Pembayaran & pakta integritas' },
  { label: 'Konfirmasi', description: 'Konfirmasi pendaftaran' },
];

function RegistrationProgress({ step }) {
  const current = REGISTRATION_STEPS[step - 1];
  return (
    <section aria-label="Tahapan pendaftaran" className="max-w-2xl mx-auto mb-6">
      <p aria-live="polite" className="mb-3 text-center text-sm font-semibold text-slate-700">
        Tahap {step} dari {REGISTRATION_STEPS.length}: {current?.description}
      </p>
      <ol className="grid grid-cols-4 gap-0">
        {REGISTRATION_STEPS.map(({ label, description }, index) => {
          const isCurrent = step === index + 1;
          const isDone = step > index + 1;
          return (
            <li key={label} aria-current={isCurrent ? 'step' : undefined} className="relative flex flex-col items-center gap-1.5 text-center">
              {index < REGISTRATION_STEPS.length - 1 && (
                <span aria-hidden="true" className={`absolute left-1/2 top-[15px] h-0.5 w-full motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-out ${isDone ? 'bg-emerald-700' : 'bg-slate-300'}`} />
              )}
              <span aria-hidden="true" className={`relative z-10 grid h-8 w-8 place-items-center rounded-full border-2 text-xs font-bold motion-safe:transition-[background-color,border-color,color,transform] motion-safe:duration-200 motion-safe:ease-out ${isDone ? 'bg-emerald-700 border-emerald-700 text-white' : isCurrent ? 'bg-red-800 border-red-800 text-white motion-safe:scale-105' : 'bg-white border-slate-300 text-slate-600'}`}>
                {isDone ? '✓' : index + 1}
              </span>
              <span aria-hidden="true" className={`text-[11px] sm:text-sm ${isCurrent ? 'font-bold text-red-900' : 'text-slate-700'}`}>{label}</span>
              <span className="sr-only">{description} — {isDone ? 'selesai' : isCurrent ? 'tahap saat ini' : 'belum dimulai'}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function RegistrationWizard({ isOpen, onClose }) {
  const {
    registerTeam,
    setActiveView,
    goBack,
    openAuthModal,
    teams,
    settings,
    isLocalhost,
    isRegistrationStarted,
    canAccessRegistration
  } = useCompetition();

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      goBack();
    }
  };

  // Quota calculation per jenjang (abaikan tim yang ditolak / rejected)
  const quotaSD = settings?.quotaSD || 18;
  const quotaSMP = settings?.quotaSMP || 18;
  const registeredSD = (teams || []).filter(t => t.jenjang === 'SD' && t.status !== 'rejected' && !isTestingTeam(t)).length;
  const registeredSMP = (teams || []).filter(t => t.jenjang === 'SMP' && t.status !== 'rejected' && !isTestingTeam(t)).length;
  const isSDFull = registeredSD >= quotaSD;
  const isSMPFull = registeredSMP >= quotaSMP;
  const isRegOpenMaster = settings?.registrationOpen !== false;

  const [step, setStep] = useState(1);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);

  const DRAFT_STORAGE_KEY = 'lbb_registration_form_draft_v1';

  // 12 Items Form State with Draft Restoration
  const [formData, setFormData] = useState(() => {
    try {
      const saved = localStorage.getItem('lbb_registration_form_draft_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.formData && typeof parsed.formData === 'object') {
          return {
            email: '',
            jenjang: '',
            schoolName: '',
            teamUnit: 'Tunggal',
            schoolRegion: 'Kota Yogyakarta',
            schoolAddress: '',
            teamType: '',
            homogenGender: '',
            dantonName: '',
            officialName: '',
            waNumber: '',
            agreeJuknis: false,
            ...parsed.formData,
            ...(!isLocalhost && { email: '' }),
          };
        }
      }
    } catch (e) {
      console.warn('Failed restoring registration form draft:', e);
    }
    return {
      email: '', // 1. Email aktif untuk akun
      jenjang: '', // 2. Jenjang sekolah SD apa SMP
      schoolName: '', // 3. Nama Sekolah
      teamUnit: 'Tunggal', // Pembeda Peleton: 'Tunggal' | 'Tim A' | 'Tim B'
      schoolRegion: 'Kota Yogyakarta', // Daerah di D.I. Yogyakarta
      schoolAddress: '', // Alamat Lengkap Sekolah
      teamType: '', // 5. Homogen apa Heterogen
      homogenGender: '', // Pilihan jika homogen: Putra | Putri
      dantonName: '', // 6. Nama Komandan
      officialName: '', // 8. Nama Official/Pelatih
      waNumber: '',
      agreeJuknis: false,
    };
  });

  // Check if draft exists on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.formData && (parsed.formData.schoolName || parsed.formData.email)) {
          setHasRestoredDraft(true);
        }
      }
    } catch (e) {}
  }, []);

  // Autosave draft to localStorage whenever formData changes
  useEffect(() => {
    try {
      // Hanya simpan jika ada isian yang relevan
      const hasContent = Boolean(
        formData.email || formData.schoolName || formData.dantonName || formData.officialName || formData.waNumber
      );
      if (hasContent) {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({
          formData,
          savedAt: new Date().toISOString()
        }));
      }
    } catch (e) {
      console.warn('Failed saving registration form draft:', e);
    }
  }, [formData]);

  const clearFormDraft = () => {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setFormData({
        email: '',
        jenjang: '',
        schoolName: '',
        teamUnit: 'Tunggal',
        schoolRegion: 'Kota Yogyakarta',
        schoolAddress: '',
        teamType: '',
        homogenGender: '',
        dantonName: '',
        officialName: '',
        waNumber: '',
        agreeJuknis: false,
      });
      setHasRestoredDraft(false);
      setStep(1);
    } catch (e) {}
  };

  // Helper untuk mendapatkan nama lengkap sekolah beserta pembeda peleton (A / B)
  const getFullSchoolName = () => {
    const raw = (formData.schoolName || '').trim().toUpperCase();
    if (!raw) return '';
    if (formData.teamUnit && formData.teamUnit !== 'Tunggal') {
      const suffix = formData.teamUnit === 'Tim A' || formData.teamUnit === 'A' ? 'A' : 'B';
      if (raw.endsWith(` ${suffix}`)) {
        return raw;
      }
      return `${raw} ${suffix}`;
    }
    return raw;
  };

  // Files State for the required uploads
  const [files, setFiles] = useState({
    schoolLogo: null,
    dantonCard: null,
    paymentProof: null,
    integrityPact: null,
  });

  // Online Pakta Integritas Canvas Modal State
  const [showPaktaModal, setShowPaktaModal] = useState(false);
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);

  // Submission result
  const [createdTeam, setCreatedTeam] = useState(null);

  // File size & format checks sesuai Juknis Pendaftaran Bab A.6:
  // - Bukti Transfer (paymentProof): JPG/PNG, maks. 2 MB
  // - Kartu Pelajar Danton (dantonCard): Foto/PDF, maks. 3 MB
  // - Logo Sekolah (schoolLogo): PNG transparan/JPG, maks. 3 MB
  const MAX_2MB_SIZE = 2 * 1024 * 1024; // 2 MB
  const MAX_3MB_SIZE = 3 * 1024 * 1024; // 3 MB
  const ALLOWED_IMAGE_EXTS = ['.jpg', '.jpeg', '.png'];
  const ALLOWED_DOC_EXTS = ['.pdf', '.jpg', '.jpeg', '.png'];

  function processUploadedFile(file, fileKey = 'schoolLogo') {
    return new Promise((resolve) => {
      if (!file) {
        resolve(null);
        return;
      }

      const fileName = (file.name || '').toLowerCase();
      const ext = fileName.slice(fileName.lastIndexOf('.'));
      const isDantonCard = fileKey === 'dantonCard';
      const isPaymentProof = fileKey === 'paymentProof';
      const allowedList = isDantonCard ? ALLOWED_DOC_EXTS : ALLOWED_IMAGE_EXTS;

      if (!allowedList.includes(ext)) {
        appAlert(`Format file "${file.name}" tidak diizinkan! Format yang diterima hanya: ${allowedList.join(', ')}`, { title: 'Format File Tidak Diizinkan', variant: 'warning' });
        resolve(null);
        return;
      }

      const maxLimit = isPaymentProof ? MAX_2MB_SIZE : MAX_3MB_SIZE;
      if (file.size > maxLimit) {
        const limitMb = Math.round(maxLimit / (1024 * 1024));
        appAlert(`Ukuran file "${file.name}" (${(file.size / (1024 * 1024)).toFixed(2)} MB) melebihi batas maksimal ${limitMb} MB sesuai Juknis Pendaftaran!`, { title: 'Ukuran File Melebihi Batas', variant: 'warning' });
        resolve(null);
        return;
      }

      const isImgFile = (file.type && file.type.startsWith('image/')) || ALLOWED_IMAGE_EXTS.includes(ext);
      if (isImgFile) {
        // Khusus Logo Sekolah atau file PNG transparan: Pertahankan file asli apa adanya via FileReader readAsDataURL
        // agar tidak terjadi degradasi kualitas, distorsi pixel, atau hilangnya transparansi alpha channel
        const isPng = file.type === 'image/png' || ext === '.png';
        if (fileKey === 'schoolLogo' && isPng) {
          const reader = new FileReader();
          reader.onload = (e) => {
            const kb = Math.round(file.size / 1024);
            resolve({
              name: file.name,
              size: `${kb} KB (Original PNG)`,
              uploadedAt: new Date().toISOString(),
              url: e.target?.result || '#',
            });
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(file);
          return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            const MAX_DIM = 960;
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

            const compressedUrl = isPng
              ? canvas.toDataURL('image/png')
              : canvas.toDataURL('image/jpeg', 0.85);

            const estKb = Math.round((compressedUrl.length * 0.75) / 1024);
            resolve({
              name: file.name,
              size: `${estKb} KB`,
              uploadedAt: new Date().toISOString(),
              url: compressedUrl,
            });
          };
          img.onerror = () => {
            resolve({
              name: file.name,
              size: `${(file.size / 1024).toFixed(1)} KB`,
              uploadedAt: new Date().toISOString(),
              url: e.target?.result || '#',
            });
          };
          img.src = e.target?.result;
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        resolve({
          name: file.name,
          size: `${(file.size / 1024).toFixed(1)} KB`,
          uploadedAt: new Date().toISOString(),
          url: uploadEvent.target?.result || '#',
        });
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  async function handleFileChange(key, e) {
    const file = e.target.files?.[0];
    if (file) {
      const processed = await processUploadedFile(file, key);
      if (processed) {
        setFiles(prev => ({
          ...prev,
          [key]: processed,
        }));
      }
    }
  }

  function handleCopyAccount() {
    navigator.clipboard?.writeText(PAYMENT.ACCOUNT_NUMBER);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  }

  // Canvas Drawing Handlers
  function getCanvasCoords(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function startDrawing(e) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { x, y } = getCanvasCoords(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  }

  function draw(e) {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { x, y } = getCanvasCoords(e, canvas);
    ctx.lineTo(x, y);
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    setHasSignature(true);
  }

  function stopDrawing() {
    setIsDrawing(false);
  }

  function clearCanvasSignature() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  }

  function saveOnlineSignature() {
    if (!hasSignature) {
      appAlert('Silakan bubuhkan tanda tangan digital Anda pada area kanvas terlebih dahulu.', { title: 'Tanda Tangan Kosong', variant: 'warning' });
      return;
    }
    const canvas = canvasRef.current;
    const signatureDataUrl = canvas.toDataURL('image/png');
    const signCode = `PI-ONLINE-2027-${Date.now().toString(36).toUpperCase()}`;
    const signTime = new Date().toISOString();

    setFiles(prev => ({
      ...prev,
      integrityPact: {
        type: 'online',
        name: `Pakta_Integritas_${(getFullSchoolName() || 'Resmi').replace(/[^\w\s-]/g, '').replace(/\s+/g, '_')}.pdf`,
        signedBy: formData.officialName || 'Official Tim',
        signedAt: signTime,
        signCode: signCode,
        signatureUrl: signatureDataUrl,
        url: signatureDataUrl,
        size: 'Digital Signed (Online)',
      },
    }));
    setShowPaktaModal(false);
  }

  // Step Validations
  const errorTimerRef = useRef(null);

  function triggerValidationError(msg, targetSelector) {
    setValidationError(msg);
    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
    }
    // Auto-dismiss setelah 6 detik
    errorTimerRef.current = setTimeout(() => {
      setValidationError('');
    }, 6000);

    if (targetSelector) {
      setTimeout(() => {
        const el = document.querySelector(targetSelector);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (el.focus) el.focus();
        }
      }, 50);
    }
  }

  function validateStep1() {
    if (!canAccessRegistration) {
      triggerValidationError('Pendaftaran daring resmi baru dibuka pada 26 Oktober 2026 pukul 00.00 WIB.');
      return false;
    }
    if (!isRegOpenMaster) {
      triggerValidationError('Pendaftaran saat ini sedang ditutup oleh panitia.');
      return false;
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      triggerValidationError('Silakan pilih dan hubungkan Akun Google terlebih dahulu.', 'button[type="button"]');
      return false;
    }
    const duplicateTeam = findTeamByEmail(formData.email, teams);
    if (duplicateTeam) {
      triggerValidationError(
        `Email "${formData.email}" sudah terdaftar untuk sekolah "${duplicateTeam.schoolName}". 1 pendaftaran 1 Gmail. Silakan isi email yang lain.`,
        'button[type="button"]'
      );
      return false;
    }
    if (!formData.jenjang) {
      triggerValidationError('Silakan pilih Jenjang Sekolah (SD/MI atau SMP/MTs).', 'button[type="button"]');
      return false;
    }
    if (formData.jenjang === 'SD' && isSDFull) {
      triggerValidationError('Mohon maaf, kuota peleton untuk tingkat SD/MI telah penuh.');
      return false;
    }
    if (formData.jenjang === 'SMP' && isSMPFull) {
      triggerValidationError('Mohon maaf, kuota peleton untuk tingkat SMP/MTs telah penuh.');
      return false;
    }
    if (!formData.schoolName.trim()) {
      triggerValidationError('Nama lengkap sekolah wajib diisi.', 'input[placeholder*="NAMA LENGKAP SEKOLAH"]');
      return false;
    }
    const baseSchoolClean = formData.schoolName.trim().toUpperCase().replace(/\s+[AB]$/, '');
    const sameSchoolTeams = (teams || []).filter(t => {
      if (t.status === 'rejected') return false;
      const tSchoolBase = String(t.schoolName || '').trim().toUpperCase().replace(/\s+[AB]$/, '');
      return tSchoolBase === baseSchoolClean && t.jenjang === formData.jenjang;
    });
    if (sameSchoolTeams.length >= 2) {
      triggerValidationError(
        `Sekolah "${baseSchoolClean}" sudah mendaftarkan maksimal 2 peleton pada jenjang ${formData.jenjang} sesuai Juknis Bab A.2.`,
        'input[placeholder*="NAMA LENGKAP SEKOLAH"]'
      );
      return false;
    }
    const targetFullSchoolName = getFullSchoolName();
    if (sameSchoolTeams.some(t => String(t.schoolName || '').trim().toUpperCase() === targetFullSchoolName)) {
      triggerValidationError(
        `Peleton "${targetFullSchoolName}" sudah terdaftar. Jika ingin mendaftarkan peleton ke-2 dari sekolah yang sama, pilih unit "Tim B" (atau unit yang berbeda).`,
        'input[placeholder*="NAMA LENGKAP SEKOLAH"]'
      );
      return false;
    }
    if (!formData.schoolAddress.trim()) {
      triggerValidationError('Alamat lengkap sekolah wajib diisi.', 'textarea');
      return false;
    }
    if (!files.schoolLogo) {
      triggerValidationError('Logo sekolah wajib diunggah.', 'input[type="file"]');
      return false;
    }
    if (!formData.teamType) {
      triggerValidationError('Silakan pilih Tipe Pasukan Peleton (Homogen atau Heterogen).');
      return false;
    }
    if (formData.teamType === 'Homogen' && !formData.homogenGender) {
      triggerValidationError('Silakan pilih komposisi Pasukan Homogen (Pasukan Putra atau Pasukan Putri).');
      return false;
    }
    setValidationError('');
    return true;
  }

  function validateStep2() {
    if (!formData.dantonName.trim()) {
      triggerValidationError('Nama komandan peleton (Danton) wajib diisi.', 'input[placeholder*="NAMA LENGKAP KOMANDAN"]');
      return false;
    }
    if (!files.dantonCard) {
      triggerValidationError('Foto Kartu Pelajar / KIA / Surat Keterangan Komandan wajib diunggah.');
      return false;
    }
    if (!formData.officialName.trim()) {
      triggerValidationError('Nama Official / Pelatih wajib diisi.', 'input[placeholder*="NAMA LENGKAP OFFICIAL"]');
      return false;
    }
    if (!formData.waNumber.trim()) {
      triggerValidationError('Nomor WhatsApp Official / Pelatih (Aktif) wajib diisi.', 'input[type="tel"]');
      return false;
    }
    const cleanDigits = formData.waNumber.replace(/\D/g, '');
    if (cleanDigits.length < 9) {
      triggerValidationError('Nomor WhatsApp tidak valid. Masukkan nomor WhatsApp aktif minimal 9 digit.', 'input[type="tel"]');
      return false;
    }
    setValidationError('');
    return true;
  }

  function validateStep3() {
    if (!files.paymentProof) {
      triggerValidationError('Bukti transfer pembayaran pendaftaran wajib diunggah.');
      return false;
    }
    if (!files.integrityPact) {
      triggerValidationError('Pakta Integritas Online wajib ditandatangani secara digital.');
      return false;
    }
    if (!formData.agreeJuknis) {
      triggerValidationError('Mohon centang persetujuan Petunjuk Teknis Resmi LBB Mu\'allimin 2027.', 'input[type="checkbox"]');
      return false;
    }
    setValidationError('');
    return true;
  }

  function handleNext() {
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    setValidationError('');
    setStep(prev => prev + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleBack() {
    setValidationError('');
    setStep(prev => Math.max(1, prev - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const registrationToken = useRef('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting || !validateStep3()) return;

    if (formData.jenjang === 'SD' && isSDFull) {
      triggerValidationError(`Mohon maaf, kuota peleton untuk tingkat SD/MI telah penuh (${quotaSD} peleton). Pendaftaran tidak dapat diproses.`);
      setStep(1);
      return;
    }
    if (formData.jenjang === 'SMP' && isSMPFull) {
      triggerValidationError(`Mohon maaf, kuota peleton untuk tingkat SMP/MTs telah penuh (${quotaSMP} peleton). Pendaftaran tidak dapat diproses.`);
      setStep(1);
      return;
    }

    const duplicateTeam = findTeamByEmail(formData.email, teams);
    if (duplicateTeam) {
      triggerValidationError(
        `Email "${formData.email}" sudah terdaftar untuk sekolah "${duplicateTeam.schoolName}". 1 pendaftaran 1 Gmail. Silakan kembali ke Langkah 1 dan isi email yang lain.`
      );
      setStep(1);
      return;
    }

    const activeTier = PAYMENT.FEE_TIERS.find(t => t.wave === 2) || PAYMENT.FEE_TIERS[0];
    const feeAmount = parseInt((activeTier?.amountWithCode || PAYMENT.FEE_DISPLAY).replace(/\D/g, ''), 10) || 400108;

    const teamTypeLabel = formData.teamType === 'Homogen'
      ? `Homogen (${formData.homogenGender || 'Putra'})`
      : 'Heterogen';
    const categoryLabel = formData.teamType === 'Homogen'
      ? (formData.homogenGender || 'Putra')
      : 'Campuran';

    const finalSchoolName = getFullSchoolName();
    const fullAddress = `${formData.schoolAddress.trim()}, ${formData.schoolRegion}`;

    setSubmitting(true);
    let newTeam;
    try {
      newTeam = await registerTeam({
        email: formData.email,
        jenjang: formData.jenjang,
        schoolName: finalSchoolName,
        schoolBaseName: formData.schoolName.trim(),
        teamUnit: formData.teamUnit,
        address: fullAddress,
        schoolAddress: formData.schoolAddress.trim(),
        schoolRegion: formData.schoolRegion,
        platoonName: finalSchoolName,
        teamType: teamTypeLabel,
        category: categoryLabel,
        homogenGender: formData.teamType === 'Homogen' ? (formData.homogenGender || 'Putra') : null,
        dantonName: formData.dantonName,
        officialName: formData.officialName,
        waNumber: formData.waNumber,
        wave: activeTier?.wave || PAYMENT.ACTIVE_WAVE || 2,
        feeAmount,
        files,
      }, registrationToken.current);
    } catch (error) {
      triggerValidationError(error.message);
      if (!isLocalhost && /sesi|akses ditolak/i.test(error.message)) {
        setFormData(prev => ({ ...prev, email: '' }));
        setStep(1);
      }
      return;
    } finally {
      setSubmitting(false);
    }
    registrationToken.current = '';
    setCreatedTeam(newTeam);
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch (e) {}
    setStep(4);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const activeTier = PAYMENT.FEE_TIERS.find(t => t.wave === 2) || PAYMENT.FEE_TIERS[0];
  const feeDisplay = `Rp${activeTier?.amountWithCode || PAYMENT.FEE_DISPLAY}`;

  if (!isRegOpenMaster && step !== 4) {
    const dates = settings?.eventDates || {};
    return (
      <main className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center px-4 py-12 font-sans">
        <div className="w-full max-w-xl bg-white border border-slate-200 rounded-3xl p-6 sm:p-10 text-center space-y-4 shadow-xl">
          <img src={logoImg} alt="Logo LBB Mu’allimin" className="w-16 h-16 object-contain mx-auto" />
          <p className="text-xs font-black uppercase tracking-widest text-red-700">Pendaftaran telah ditutup</p>
          <h1 className="text-2xl sm:text-3xl font-black">Sampai jumpa pada Technical Meeting!</h1>
          <p className="text-sm text-slate-600">{dates.technicalMeetingFullDate || dates.technicalMeetingDate || 'Senin, 11 Januari 2027'} · {dates.technicalMeetingTime || 'Bakda Zuhur (jam pasti menyusul)'}</p>
          <p className="text-sm text-slate-600">Peserta terdaftar tetap dapat mengakses portal peserta.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <GlassButton type="button" material="tinted" size="md" onClick={() => openAuthModal('login')} className="bg-red-700 text-white font-bold">Masuk Portal Peserta</GlassButton>
            <GlassButton type="button" size="md" onClick={handleClose} className="font-bold">Kembali ke Beranda</GlassButton>
          </div>
        </div>
      </main>
    );
  }

  // JIKA BELUM 26 OKTOBER & BUKAN LOCALHOST: TAMPILKAN LAYAR INFORMASI JADWAL PENDAFTARAN
  if (!canAccessRegistration) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between relative font-sans overflow-x-hidden">
        {/* Background Subtle Grid Pattern */}
        <div
          className="absolute inset-0 opacity-[0.03] pointer-events-none z-0"
          style={{
            backgroundImage:
              'linear-gradient(#8B0000 1px, transparent 1px), linear-gradient(to right, #8B0000 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {/* Top Header */}
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
            <button
              onClick={handleClose}
              className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-slate-950 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all group cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-slate-500 group-hover:text-slate-950 group-hover:-translate-x-0.5 transition-transform" />
              <span>Kembali ke Beranda</span>
            </button>

            <div className="flex items-center gap-2.5">
              <img
                src={logoImg}
                alt="Logo Tonti Mu'allimin"
                className="h-8 sm:h-9 w-auto filter drop-shadow-xs shrink-0"
              />
              <img
                src={titleLogoImg}
                alt="LBB Mu'allimin"
                className="h-7 sm:h-8 w-auto object-contain hidden xs:block"
              />
            </div>
          </div>
        </header>

        {/* Main Notice Body */}
        <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 relative z-10 flex-1 flex flex-col justify-center">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-xl text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
              <Clock className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-xs font-black uppercase tracking-wider">
                Pendaftaran Daring Belum Dibuka
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 uppercase tracking-tight">
                Pendaftaran Resmi LBB Mu'allimin 2027
              </h2>
              <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
                Formulir pendaftaran digital dibuka mulai hari{' '}
                <strong className="text-red-700">Senin, 26 Oktober 2026 pukul 00.00 WIB</strong> hingga{' '}
                <strong className="text-slate-800">kuota 36 peleton terpenuhi</strong>.
              </p>
            </div>

            {/* Rincian Biaya & Kuota */}
            <div className="grid grid-cols-1 gap-3.5 text-left pt-2">
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1">
                <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">Tarif Gelombang 2 (Berlaku s.d. Kuota Penuh)</span>
                <p className="text-lg font-black text-slate-900">Rp 400.108,- <span className="text-xs font-normal text-slate-500">/ peleton</span></p>
                <p className="text-xs text-slate-600">Berlaku untuk seluruh pendaftar hingga kuota penuh (sudah termasuk kode unik 108)</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 text-left space-y-1.5">
              <strong className="block font-bold">📋 Dokumen yang Dapat Dipersiapkan Terlebih Dahulu:</strong>
              <ul className="list-disc pl-5 space-y-0.5 text-amber-800">
                <li>Surat Tugas / Rekomendasi Resmi Kepala Sekolah (Asli berstempel basah, format PDF/JPG maks 2 MB)</li>
                <li>Scan/Foto Kartu Pelajar sah, KIA, atau Surat Keterangan Komandan Peleton (Danton)</li>
                <li>Logo Sekolah / Peleton resolusi tinggi (PNG transparan)</li>
                <li>Setoran biaya pendaftaran sesuai kode unik 108 ke BSI No. Rek. 2600051817 a.n. ADMISI HUMAS DAN KERJA SAMA</li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <GlassButton
                type="button"
                size="md"
                material="tinted"
                onClick={handleClose}
                className="w-full sm:w-auto bg-slate-900 text-white font-bold text-xs uppercase tracking-wider"
              >
                Kembali ke Beranda
              </GlassButton>
              <GlassButton
                asChild
                size="md"
                material="tinted"
                className="w-full sm:w-auto bg-white text-slate-800 font-bold text-xs uppercase tracking-wider"
                icon={<ExternalLink className="w-4 h-4 text-slate-500" />}
              >
                <a
                  href={DOWNLOADS?.[0]?.url || "/juknis-lbb-muallimin-2027-revisi-20261229.pdf"}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Pelajari Petunjuk Teknis
                </a>
              </GlassButton>
            </div>
          </div>
        </main>

        <footer className="py-4 text-center text-xs text-slate-400">
          © 2027 Korps Tonti Madrasah Mu'allimin Muhammadiyah Yogyakarta
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between relative font-sans overflow-x-hidden">
      {/* Background Subtle Grid Pattern */}
      <div
        className="absolute inset-0 opacity-[0.03] pointer-events-none z-0"
        style={{
          backgroundImage:
            'linear-gradient(#8B0000 1px, transparent 1px), linear-gradient(to right, #8B0000 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <button
            onClick={handleClose}
            className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-slate-950 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all group"
          >
            <ArrowLeft className="w-4 h-4 text-slate-500 group-hover:text-slate-950 group-hover:-translate-x-0.5 transition-transform" />
            <span className="hidden sm:inline">Kembali ke Beranda</span>
            <span className="sm:hidden">Beranda</span>
          </button>

          {/* Official Brand Logo */}
          <div className="flex items-center gap-2.5">
            <img
              src={logoImg}
              alt="Logo Tonti Mu'allimin"
              className="h-8 sm:h-9 w-auto filter drop-shadow-xs shrink-0"
            />
            <img
              src={titleLogoImg}
              alt="LBB Mu'allimin"
              className="h-7 sm:h-8 w-auto object-contain hidden xs:block"
            />
          </div>

          {/* Right Action: WhatsApp Panitia Help */}
          <div className="flex items-center gap-2">
            <a
              href={`https://wa.me/${CONTACT?.WHATSAPP || '6281947491505'}?text=Halo%20Panitia%20LBB%20Mu'allimin%202027,%20saya%20membutuhkan%20bantuan%20pengisian%20formulir%20pendaftaran.`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-[11px] font-bold text-red-700 transition-colors shadow-2xs"
              title="Bantuan Panitia via WhatsApp"
            >
              <span>Bantuan Panitia</span>
              <ExternalLink className="w-3 h-3 text-red-600" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 flex-1 relative z-10">
        {step < 4 && (
          <div className="text-center max-w-2xl mx-auto mb-8">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-50 border border-red-100 text-red-700 text-[10px] sm:text-xs font-bold uppercase tracking-[0.15em] mb-3 shadow-2xs cursor-default">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
              </span>
              Registrasi Peserta LBB 2027
            </div>

            <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-slate-900 select-none leading-tight py-1">
              Formulir Pendaftaran
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
              Lengkapi data dan berkas persyaratan peleton untuk pendaftaran LBB Mu'allimin 2027.
            </p>
          </div>
        )}

        <RegistrationProgress step={step} />

        {/* Draft Restoration Banner */}
        {step === 1 && hasRestoredDraft && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs animate-in fade-in">
            <div className="flex items-center gap-2.5 text-amber-900">
              <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 text-amber-700">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold">Draft Formulir Dimuat Kembali</p>
                <p className="text-[11px] text-amber-700">
                  Data formulir pendaftaran yang sebelumnya Anda ketik telah dimuat kembali secara otomatis.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearFormDraft}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[11px] transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
              <span>Mulai Baru (Hapus Draft)</span>
            </button>
          </div>
        )}

      {step < 4 && <PrivacyReminder />}

        {/* STEP 1: IDENTITAS SEKOLAH & AKUN */}
        {step === 1 && (
          <Step1SchoolAndAccount
            registrationToken={registrationToken}
            formData={formData}
            setFormData={setFormData}
            files={files}
            handleFileChange={handleFileChange}
            quotaSD={quotaSD}
            quotaSMP={quotaSMP}
            registeredSD={registeredSD}
            registeredSMP={registeredSMP}
            isSDFull={isSDFull}
            isSMPFull={isSMPFull}
            getFullSchoolName={getFullSchoolName}
            handleNext={handleNext}
            teams={teams}
          />
        )}

        {/* STEP 2: KOMANDAN & OFFICIAL */}
        {step === 2 && (
          <Step2DantonAndOfficial
            formData={formData}
            setFormData={setFormData}
            files={files}
            handleFileChange={handleFileChange}
            handleBack={handleBack}
            handleNext={handleNext}
          />
        )}

        {/* STEP 3: BERKAS PEMBAYARAN & PAKTA ONLINE */}
        {step === 3 && (
          <Step3PaymentAndPact
            formData={formData}
            setFormData={setFormData}
            files={files}
            handleFileChange={handleFileChange}
            copiedAccount={copiedAccount}
            handleCopyAccount={handleCopyAccount}
            setShowPaktaModal={setShowPaktaModal}
            setHasSignature={setHasSignature}
            handleBack={handleBack}
            handleSubmit={handleSubmit}
            submitting={submitting}
            feeDisplay={feeDisplay}
          />
        )}

        {/* STEP 4: SUBMISSION CONFIRMATION */}
        {step === 4 && createdTeam && (
          <Step4Confirmation
            createdTeam={createdTeam}
            setActiveView={setActiveView}
            openAuthModal={openAuthModal}
          />
        )}
      </main>

      {/* MODAL PAKTA INTEGRITAS ONLINE */}
      <IntegrityPactModal
        isOpen={showPaktaModal}
        onClose={() => setShowPaktaModal(false)}
        formData={formData}
        getFullSchoolName={getFullSchoolName}
        canvasRef={canvasRef}
        startDrawing={startDrawing}
        draw={draw}
        stopDrawing={stopDrawing}
        clearCanvasSignature={clearCanvasSignature}
        saveOnlineSignature={saveOnlineSignature}
      />

      {/* FLOATING TOAST NOTIFICATION (Sangat jelas & mencolok di HP, Tablet & Desktop) */}
      {validationError && (
        <aside
          role="alert"
          aria-live="assertive"
          className="fixed bottom-6 left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-50 max-w-lg w-auto transition-all animate-in slide-in-from-bottom-5 duration-300"
        >
          <div className="bg-slate-950/95 backdrop-blur-md text-white border border-red-500/40 px-4 py-3.5 rounded-2xl shadow-2xl flex items-center justify-between gap-3.5 ring-1 ring-red-500/20">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center shrink-0 text-red-400">
                <AlertCircle className="w-4 h-4 text-red-400 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-black uppercase tracking-wider text-red-400 leading-tight">
                  Perhatian Pengisian
                </p>
                <p className="text-xs sm:text-sm font-semibold text-slate-100 leading-snug wrap-break-word mt-0.5">
                  {validationError}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setValidationError('')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all shrink-0 cursor-pointer"
              title="Tutup Notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}

      {/* Official Mu'allimin Brand Footer */}
      <footer className="border-t border-slate-200 py-6 px-6 text-center text-xs text-slate-500 bg-white">
        © 2027 Panitia Lomba Baris Berbaris (LBB) Madrasah Mu'allimin Muhammadiyah Yogyakarta
      </footer>
    </div>
  );
}
