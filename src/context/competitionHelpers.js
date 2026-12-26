import { formatImageUrl } from '../services/sheetService.js';

/**
 * Mapping Resmi Nomor Urut Tampil ke Nomor Dada Peleton
 * Berpasangan saat Technical Meeting (TM)
 */
export const LOTTERY_CHEST_MAP = {
  // SD: Seluruh digit wajib angka GANJIL (1, 3, 5, 7, 9) tanpa angka genap sama sekali
  SD: [
    '111', '113', '115', '117', '119',
    '131', '133', '135', '137', '139',
    '151', '153', '155', '157', '159',
    '171', '173', '175', '177', '179',
    '191', '193', '195', '197', '199',
    '311', '313', '315', '317', '319',
  ],
  // SMP: Seluruh digit wajib angka GENAP (0, 2, 4, 6, 8) tanpa angka ganjil sama sekali
  SMP: [
    '222', '224', '226', '228',
    '240', '242', '244', '246', '248',
    '260', '262', '264', '266', '268',
    '280', '282', '284', '286', '288',
    '400', '402', '404', '406', '408',
    '420', '422', '424', '426', '428',
  ],
};

/**
 * Dapatkan Nomor Dada resmi berdasarkan Jenjang dan Urutan Tampil (lotNumber 1-indexed)
 * Kaidah Baku LBB Mu'allimin 2027:
 * - SD/MI  : Seluruh 3 digit WAJIB GANJIL (contoh: 111, 131, bukan 121 karena ada angka 2 genap).
 * - SMP/MTs: Seluruh 3 digit WAJIB GENAP (contoh: 222, 240, bukan 230 karena ada angka 3 ganjil).
 */
export function getChestNumberByLot(jenjang, lotNumber) {
  if (!lotNumber || isNaN(lotNumber)) return '';
  const num = parseInt(lotNumber, 10);
  if (num < 1) return '';
  const jKey = String(jenjang || '').toUpperCase().includes('SD') ? 'SD' : 'SMP';
  const list = LOTTERY_CHEST_MAP[jKey] || [];
  if (list[num - 1]) return list[num - 1];

  // Algoritma murni digit ganjil (SD) & genap (SMP) jika kuota melampaui daftar
  if (jKey === 'SD') {
    const oddDigits = ['1', '3', '5', '7', '9'];
    let idx = num - 1;
    const d3 = oddDigits[idx % 5];
    idx = Math.floor(idx / 5);
    const d2 = oddDigits[idx % 5];
    idx = Math.floor(idx / 5);
    const d1 = oddDigits[idx % 5];
    return `${d1}${d2}${d3}`;
  } else {
    // SMP: 222 adalah item pertama (idx 0)
    const evenDigits = ['0', '2', '4', '6', '8'];
    const evenHundreds = ['2', '4', '6', '8'];
    let idx = num - 1;
    const d3 = evenDigits[idx % 5];
    idx = Math.floor(idx / 5);
    const d2 = evenDigits[idx % 5];
    idx = Math.floor(idx / 5);
    const d1 = evenHundreds[idx % 4];
    return `${d1}${d2}${d3}`;
  }
}

/**
 * Kalkulasi jadwal dinamis Uji Coba Lapangan (UCL).
 * Jika ada tim yang menolak/berhalangan hadir (status === 'declined'), slot waktu di belakangnya otomatis dimajukan.
 *
 * @param {Array} allTeams - Seluruh tim terdaftar
 * @param {Object} masterSchedule - UJI_COBA_SCHEDULE (SD & SMP)
 * @returns {Object} Mapping teamId -> { slotIndex, schedule, originalLot, isDeclined }
 */
export function calculateDynamicTrialSchedule(allTeams = [], masterSchedule = {}) {
  const result = {};

  ['SD', 'SMP'].forEach(jenjangKey => {
    // Ambil tim per jenjang yang sudah memiliki lotNumber (hasil TM)
    const jenjangTeams = allTeams.filter(t => {
      const matchJenjang = String(t.jenjang || '').toUpperCase().includes(jenjangKey);
      return matchJenjang && t.lotNumber;
    });

    // Urutkan berdasarkan lotNumber awal
    jenjangTeams.sort((a, b) => parseInt(a.lotNumber, 10) - parseInt(b.lotNumber, 10));

    // Pisahkan yang bersedia hadir vs yang menolak
    // Tim yang belum konfirmasi defaultnya tetap dianggap hadir sampai deadline/panitia menutup
    const attendingTeams = [];
    const declinedTeams = [];

    jenjangTeams.forEach(t => {
      const isDeclined = t.vehicleSurveys?.trialAttendance?.status === 'declined';
      if (isDeclined) {
        declinedTeams.push(t);
      } else {
        attendingTeams.push(t);
      }
    });

    const slots = masterSchedule[jenjangKey] || [];

    // Petakan tim yang hadir ke slot berurutan dari 0 (dirapatkan maju)
    attendingTeams.forEach((team, slotIdx) => {
      const schedule = slots[slotIdx] || null;
      result[team.id] = {
        slotIndex: slotIdx,
        schedule,
        isDeclined: false,
        isAdvanced: slotIdx < (parseInt(team.lotNumber, 10) - 1),
        originalLot: parseInt(team.lotNumber, 10)
      };
    });

    // Tim yang berhalangan hadir tidak mendapat slot aktif
    declinedTeams.forEach(team => {
      result[team.id] = {
        slotIndex: -1,
        schedule: null,
        isDeclined: true,
        isAdvanced: false,
        originalLot: parseInt(team.lotNumber, 10)
      };
    });
  });

  return result;
}

export const STORAGE_KEYS = {
  TEAMS: 'lbb_muallimin_teams_v5',
  SCORES: 'lbb_muallimin_scores_v5',
  SETTINGS: 'lbb_muallimin_settings_v10',
  ROLE: 'lbb_muallimin_active_role_v3',
  ACTIVE_VIEW: 'lbb_muallimin_active_view_v1',
  CURRENT_TEAM_ID: 'lbb_muallimin_current_team_id_v5',
  USERS: 'lbb_muallimin_users_v4',
  CURRENT_USER: 'lbb_muallimin_current_user_v4',
  STAGING: 'lbb_muallimin_staging_v5',
};

// Bersihkan data sampah/dummy legacy versi sebelumnya dari browser
export function cleanLegacyStorage() {
  try {
    const legacyPrefixes = [
      'lbb_muallimin_teams_',
      'lbb_muallimin_scores_',
      'lbb_muallimin_staging_',
      'lbb_muallimin_votes_'
    ];
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith('lbb_muallimin_users_') && k !== STORAGE_KEYS.USERS) {
        localStorage.removeItem(k);
      }
      if (k.startsWith('lbb_muallimin_current_user_') && k !== STORAGE_KEYS.CURRENT_USER) {
        localStorage.removeItem(k);
      }
      if (legacyPrefixes.some(p => k.startsWith(p) && !k.endsWith('_v5') && !k.endsWith('_v9'))) {
        localStorage.removeItem(k);
      }
      if (k.startsWith('lbb_muallimin_settings_') && k !== STORAGE_KEYS.SETTINGS) {
        localStorage.removeItem(k);
      }
    });
  } catch {
    // safe ignore if localStorage is restricted
  }
}

// Helper for resilient localStorage access without crashing on QuotaExceededError
export function safeSetItem(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.warn(`[CompetitionContext] Storage quota warning for key "${key}":`, e);
    if (key === STORAGE_KEYS.TEAMS) {
      try {
        const teamsData = JSON.parse(value);
        const slimTeams = teamsData.map(team => {
          if (!team.files) return team;
          const slimFiles = {};
          for (const [fKey, fVal] of Object.entries(team.files)) {
            if (fVal && typeof fVal === 'object') {
              const isLargeUrl = typeof fVal.url === 'string' && fVal.url.length > 200000;
              const isLargeSig = typeof fVal.signatureUrl === 'string' && fVal.signatureUrl.length > 200000;
              slimFiles[fKey] = {
                ...fVal,
                url: isLargeUrl ? '' : fVal.url,
                signatureUrl: isLargeSig ? '' : fVal.signatureUrl,
              };
            } else {
              slimFiles[fKey] = fVal;
            }
          }
          return { ...team, files: slimFiles };
        });
        localStorage.setItem(key, JSON.stringify(slimTeams));
      } catch (innerErr) {
        console.error(`[CompetitionContext] Fallback storage save failed:`, innerErr);
      }
    }
  }
}

export function checkTeamVerificationEligibility(team) {
  if (!team) return { isEligible: false, issues: ['Data peleton tidak valid'] };
  const issues = [];

  // 1. Surat Rekomendasi Kepala Sekolah
  const recUrl = team.files?.recommendationLetter?.url;
  const hasRecLetter = Boolean(recUrl && recUrl !== '#' && !recUrl.startsWith('#'));
  if (!hasRecLetter) {
    issues.push('Surat Rekomendasi/Tugas Kepala Sekolah belum diunggah');
  }

  // 2. Biodata Komandan (Danton): Nama, NISN, Kelas
  const danton = team.roster?.danton;
  const hasDantonName = Boolean((danton?.name || team.dantonName) && (danton?.name || team.dantonName) !== '-' && (danton?.name || team.dantonName).trim() !== '');
  const hasDantonNisn = Boolean(danton?.nisn && danton.nisn !== '-' && danton.nisn.trim() !== '');
  const hasDantonClass = Boolean(danton?.class && danton.class !== '-' && danton.class.trim() !== '');

  if (!hasDantonName || !hasDantonNisn || !hasDantonClass) {
    const missingDanton = [];
    if (!hasDantonName) missingDanton.push('Nama');
    if (!hasDantonNisn) missingDanton.push('NISN');
    if (!hasDantonClass) missingDanton.push('Kelas');
    issues.push(`Biodata Komandan (Danton) belum lengkap (${missingDanton.join(', ')})`);
  }

  // 3. Biodata 21 Anggota Pasukan Inti: Harus 21 orang dan lengkap (Nama, NISN, Kelas)
  const pasukan = Array.isArray(team.roster?.pasukan) ? team.roster.pasukan : [];
  if (pasukan.length < 21) {
    issues.push(`Jumlah personel pasukan inti belum genap 21 (saat ini ${pasukan.length}/21)`);
  } else {
    const incompletePasukan = pasukan.slice(0, 21).filter(p => {
      const hasName = Boolean(p?.name && p.name !== '-' && p.name.trim() !== '');
      const hasNisn = Boolean(p?.nisn && p.nisn !== '-' && p.nisn.trim() !== '');
      const hasClass = Boolean(p?.class && p.class !== '-' && p.class.trim() !== '');
      return !hasName || !hasNisn || !hasClass;
    });
    if (incompletePasukan.length > 0) {
      issues.push(`${incompletePasukan.length} dari 21 personel pasukan inti belum lengkap biodatanya (Nama, NISN, Kelas)`);
    }
  }

  return {
    isEligible: issues.length === 0,
    issues,
  };
}

export function resolveUserAvatar(user, teamsList = []) {
  if (!user) return null;

  if (user.role === 'peserta') {
    const matchedTeam = teamsList.find(
      t => t.id === user.teamId || (user.schoolName && t.schoolName === user.schoolName)
    );
    const schoolLogoUrl = matchedTeam?.files?.schoolLogo?.url;
    if (schoolLogoUrl && schoolLogoUrl !== '#' && !schoolLogoUrl.startsWith('#')) {
      return { url: formatImageUrl(schoolLogoUrl), isSchoolLogo: true };
    }
    if (user.googleAvatar) {
      return { url: user.googleAvatar, isSchoolLogo: false };
    }
    if (user.avatar && !user.avatar.includes('dicebear.com/7.x/bottts')) {
      return { url: user.avatar, isSchoolLogo: false };
    }
    const label = user.schoolName || user.name || 'Peserta';
    return {
      url: `https://ui-avatars.com/api/?name=${encodeURIComponent(label)}&background=8B0000&color=fff&bold=true`,
      isSchoolLogo: false,
    };
  }

  if (user.googleAvatar) {
    return { url: user.googleAvatar, isSchoolLogo: false };
  }
  if (user.avatar && !user.avatar.includes('dicebear.com/7.x/bottts')) {
    return { url: user.avatar, isSchoolLogo: false };
  }
  const staffName = user.name || user.email || 'Admin';
  return {
    url: `https://ui-avatars.com/api/?name=${encodeURIComponent(staffName)}&background=020617&color=fbbf24&bold=true`,
    isSchoolLogo: false,
  };
}

export function normalizeTeamData(team) {
  if (!team || typeof team !== 'object') return team;
  const t = { ...team };

  // Pastikan tidak ada julukan nama peleton kuno (misal Peleton Singo Menggolo), seragamkan dengan nama sekolah
  if (t.schoolName) {
    if (!t.platoonName || t.platoonName.includes('Menggolo') || t.platoonName.includes('Pemanahan') || t.platoonName.startsWith('Peleton ') || t.platoonName.startsWith('Tonti ') || t.platoonName.startsWith('Laskar ') || t.platoonName.startsWith('Satria ')) {
      t.platoonName = t.schoolName;
    }
  }

  if (typeof t.files === 'string') {
    try { t.files = JSON.parse(t.files); } catch (e) { t.files = {}; }
  }
  if (!t.files || typeof t.files !== 'object') {
    t.files = {};
  }

  if (!t.files.schoolLogo && typeof t.schoolLogoUrl === 'string' && t.schoolLogoUrl.startsWith('lbb-logo://')) t.files.schoolLogo = {url:t.schoolLogoUrl,name:'Logo_Sekolah.png'};
  if (!t.files.schoolLogo && (t.file_logo_sekolah || t.file_schoolLogo)) {
    t.files.schoolLogo = { url: t.file_logo_sekolah || t.file_schoolLogo, name: 'Logo_Sekolah.png' };
  }
  if (!t.files.dantonCard && (t.file_kartu_danton || t.file_dantonCard)) {
    t.files.dantonCard = { url: t.file_kartu_danton || t.file_dantonCard, name: 'Kartu_Pelajar_Danton.jpg' };
  }
  if (!t.files.officialKtp && (t.file_ktp_official || t.file_officialKtp)) {
    t.files.officialKtp = { url: t.file_ktp_official || t.file_officialKtp, name: 'KTP_Official.jpg' };
  }
  if (!t.files.paymentProof && (t.file_bukti_bayar || t.file_paymentProof)) {
    t.files.paymentProof = { url: t.file_bukti_bayar || t.file_paymentProof, name: 'Bukti_Bayar.jpg' };
  }
  if (!t.files.recommendationLetter && (t.file_surat_rekomendasi || t.file_recommendationLetter)) {
    t.files.recommendationLetter = { url: t.file_surat_rekomendasi || t.file_recommendationLetter, name: 'Surat_Rekomendasi.pdf' };
  }
  if (!t.files.integrityPact && (t.file_pakta_integritas || t.file_integrityPact)) {
    t.files.integrityPact = { url: t.file_pakta_integritas || t.file_integrityPact, name: 'Pakta_Integritas.pdf' };
  }

  if (typeof t.roster === 'string') {
    try { t.roster = JSON.parse(t.roster); } catch (e) { t.roster = null; }
  }
  if (!t.roster || typeof t.roster !== 'object') {
    t.roster = {
      danton: {
        name: t.dantonName || '-',
        nisn: '-',
        class: '-',
      },
      pasukan: [],
      cadangan: [],
      officials: []
    };
  } else {
    if (!t.roster.danton) {
      t.roster.danton = {
        name: t.dantonName || '-',
        nisn: '',
        class: '',
      };
    } else if (t.dantonName && (!t.roster.danton.name || t.roster.danton.name === 'Anggota Pratama' || t.roster.danton.name === '-')) {
      t.roster.danton.name = t.dantonName;
    }
    if (!Array.isArray(t.roster.pasukan)) t.roster.pasukan = [];
    if (!Array.isArray(t.roster.cadangan)) t.roster.cadangan = [];
    if (!Array.isArray(t.roster.officials)) {
      t.roster.officials = [];
    }
    const defaultTemplates = [
      { id: 'off-1', name: '', phone: '', role: 'Official (Pelatih / Pembina)', category: 'official' },
      { id: 'off-2', name: '', phone: '', role: 'Pendukung 1 (Medis / Dokum)', category: 'pendukung' },
      { id: 'off-3', name: '', phone: '', role: 'Pendukung 2 (Medis / Dokum)', category: 'pendukung' },
    ];
    const normalizedOfficials = [];
    for (let i = 0; i < 3; i++) {
      const existingOff = t.roster.officials[i];
      if (existingOff) {
        let cleanRole = existingOff.role || defaultTemplates[i].role;
        if (cleanRole === 'Pembina / Pelatih 1') {
          cleanRole = 'Official (Pelatih / Pembina)';
        } else if (cleanRole === 'Pembina / Pelatih 2') {
          cleanRole = 'Pendukung 1 (Medis / Dokum)';
        }
        normalizedOfficials.push({
          ...defaultTemplates[i],
          ...existingOff,
          role: cleanRole,
          category: i === 0 ? 'official' : 'pendukung',
        });
      } else {
        normalizedOfficials.push({ ...defaultTemplates[i] });
      }
    }
    t.roster.officials = normalizedOfficials;
  }

  // Nomor dada HANYA ada setelah tim diundi (memiliki nomor undian lotNumber)
  if (!t.lotNumber || isNaN(parseInt(t.lotNumber, 10)) || parseInt(t.lotNumber, 10) < 1) {
    t.lotNumber = null;
    t.chestNumber = '';
  } else if (!t.chestNumber) {
    t.chestNumber = getChestNumberByLot(t.jenjang, parseInt(t.lotNumber, 10)) || '';
  }

  t.waNumber = t.waNumber != null ? String(t.waNumber) : '';
  return t;
}

/**
 * Mendeteksi apakah aplikasi sedang diakses dari lingkungan lokal / localhost untuk keperluan testing
 */
export function isLocalhostEnvironment() {
  if (typeof window === 'undefined') return true;
  const hostname = window.location.hostname || '';
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.') ||
    hostname.startsWith('172.') ||
    hostname.endsWith('.local')
  );
}

/**
 * Memeriksa apakah waktu saat ini telah mencapai tanggal resmi dibukanya pendaftaran
 * (Senin, 26 Oktober 2026 pukul 00.00 WIB)
 * @param {string} regStartStr - Format ISO tanggal pendaftaran dibuka
 * @returns {boolean} True jika sudah mencapai/melewati waktu pembukaan
 */
export function isRegistrationDateReached(regStartStr) {
  if (!regStartStr) return true;
  const startTime = new Date(regStartStr).getTime();
  if (isNaN(startTime)) return true;
  return Date.now() >= startTime;
}

/**
 * Memeriksa apakah pengisian formulir pendaftaran diizinkan:
 * - Dibuka jika tanggal sudah masuk minimal 26 Oktober 2026 pukul 00.00 WIB
 * - KECUALI jika diakses dari localhost (bisa langsung daftar untuk testing)
 * @param {string} regStartStr - Format ISO tanggal pendaftaran dibuka
 * @returns {boolean} True jika diizinkan mengisi formulir pendaftaran
 */
export function canFillRegistrationForm(regStartStr) {
  if (isLocalhostEnvironment()) return true;
  return isRegistrationDateReached(regStartStr);
}

/**
 * Normalisasi alamat Gmail untuk mendeteksi alias bertitik (.) atau (+)
 * Contoh: 'user.name+1@gmail.com' -> 'username@gmail.com'
 */
export function normalizeGmail(email) {
  const parts = String(email || '').trim().toLowerCase().split('@');
  if (parts.length !== 2) return String(email || '').trim().toLowerCase();
  if (parts[1] === 'gmail.com' || parts[1] === 'googlemail.com') {
    const username = parts[0].replace(/\./g, '').split('+')[0];
    return `${username}@gmail.com`;
  }
  return `${parts[0]}@${parts[1]}`;
}

/**
 * Memeriksa apakah suatu email sudah terdaftar pada peleton lain.
 * 1 Peleton 1 Akun Gmail (tidak bisa 1 email 2 peleton).
 * @param {string} email - Email yang dicek
 * @param {Array} teams - Daftar peleton yang ada
 * @param {string} excludeTeamId - ID peleton yang dikecualikan (misal saat peleton update berkas sendiri)
 * @returns {object|null} Tim yang cocok jika sudah terdaftar, atau null jika belum ada
 */
export function findTeamByEmail(email, teams = [], excludeTeamId = null) {
  if (!email || !Array.isArray(teams)) return null;
  const cleanEmail = String(email).trim().toLowerCase();
  const normalizedTarget = normalizeGmail(cleanEmail);

  return teams.find(t => {
    if (excludeTeamId && t.id === excludeTeamId) return false;
    if (t.status === 'rejected') return false;
    if (!t.email) return false;
    const tClean = String(t.email).trim().toLowerCase();
    return tClean === cleanEmail || normalizeGmail(tClean) === normalizedTarget;
  }) || null;
}

/**
 * Deteksi data dummy / testing agar tidak pernah dihitung ke kuota maupun penerimaan dana.
 */
export function isTestingTeam(team) {
  if (!team || team.isDummy) return true;
  const regCode = String(team.regCode || '').trim().toUpperCase();
  if (regCode === 'LBB27-SD-8S1P-UQRD') return true;
  const combined = `${team.schoolName || ''} ${team.schoolBaseName || ''} ${team.platoonName || ''}`.toUpperCase();
  return /\b(TESTING|TEST|DUMMY|COBA)\b/.test(combined);
}

/**
 * Rekonsiliasi nominal transfer riil untuk peleton yang pembayarannya digabung
 * atau ditransfer tanpa kode unik 108.
 * - SMPN 6 YOGYAKARTA A & B: digabung 1x transfer = Rp 700.108 (350.108 + 350.000)
 * - SMPN 4 DEPOK SLEMAN A & B: masing-masing Rp 400.000 tanpa kode unik (total Rp 800.000)
 * - SMPN 3 SLEMAN A & B: digabung 1x transfer = Rp 800.108 (400.108 + 400.000)
 */
const PAYMENT_RECONCILIATION_BY_CODE = {
  'LBB27-SMP-P8OM-DG40': 350108, // SMPN 6 YOGYAKARTA A
  'LBB27-SMP-JYLY-WVWV': 350000, // SMPN 6 YOGYAKARTA B (gabung dgn A = 700.108)
  'LBB27-SMP-BXQH-HNO0': 400000, // SMPN 4 DEPOK SLEMAN A (tanpa kode unik)
  'LBB27-SMP-X4DO-VDMQ': 400000, // SMPN 4 DEPOK SLEMAN B (tanpa kode unik)
  'LBB27-SMP-BIFB-I6FX': 400108, // SMPN 3 SLEMAN A
  'LBB27-SMP-JWJ3-5MZB': 400000, // SMPN 3 SLEMAN B (gabung dgn A = 800.108)
};

const PAYMENT_RECONCILIATION_BY_NAME = {
  'SMPN 6 YOGYAKARTA A': 350108,
  'SMPN 6 YOGYAKARTA B': 350000,
  'SMPN 4 DEPOK SLEMAN A': 400000,
  'SMPN 4 DEPOK SLEMAN B': 400000,
  'SMPN 3 SLEMAN A': 400108,
  'SMPN 3 SLEMAN B': 400000,
};

/**
 * Mengembalikan nominal pembayaran riil untuk 1 peleton (0 jika data testing).
 */
export function getEffectiveTeamFee(team, defaultFee = 400108) {
  if (!team || isTestingTeam(team)) return 0;

  const regCode = String(team.regCode || '').trim().toUpperCase();
  if (regCode && Object.prototype.hasOwnProperty.call(PAYMENT_RECONCILIATION_BY_CODE, regCode)) {
    return PAYMENT_RECONCILIATION_BY_CODE[regCode];
  }

  const normalizedName = String(team.schoolName || team.platoonName || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
  if (normalizedName && Object.prototype.hasOwnProperty.call(PAYMENT_RECONCILIATION_BY_NAME, normalizedName)) {
    return PAYMENT_RECONCILIATION_BY_NAME[normalizedName];
  }

  const parsed = Number(String(team.feeAmount ?? '').replace(/\D/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultFee;
}

/**
 * Cek apakah peleton merupakan peserta riil (bukan testing/rejected) yang sudah membayar.
 */
export function isPaidTeam(team) {
  if (!team || isTestingTeam(team) || team.status === 'rejected') return false;
  return ['registered', 'verified', 'drawn'].includes(team.status) || team.paymentStatus === 'paid';
}

/**
 * Hitung total realisasi penerimaan dana pendaftaran (tanpa data testing & sesuai rekonsiliasi riil).
 */
export function calculateRegistrationRevenue(teams = []) {
  if (!Array.isArray(teams)) return 0;
  return teams.reduce((sum, t) => (isPaidTeam(t) ? sum + getEffectiveTeamFee(t) : sum), 0);
}


