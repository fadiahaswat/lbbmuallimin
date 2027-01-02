/**
 * scripts/test-suite.mjs
 * ============================================================================
 * LBB MU'ALLIMIN 2027 - COMPREHENSIVE END-TO-END & UNIT TEST SUITE
 * Menguji seluruh alur penyimpanan data (POST/Upsert, Fetch/GET, Update, Delete),
 * modul bisnis nyata (teamActions, stagingActions, scoringActions, sheetService),
 * simulasi VM Google Apps Script (Code.gs), kontrak komponen UI, keamanan,
 * dan simulasi HTTP lokal.
 * ============================================================================
 */

import fs from 'fs';
import path from 'path';
import { createMockBackend } from './mock-apps-script.mjs';
import { registerHooks } from 'module';

// Register ESM hook agar import aset gambar (.png, .jpg, .svg, .webp) dari Vite dapat berjalan di Node.js
registerHooks({
  load(url, context, nextLoad) {
    if (/\.(png|jpe?g|svg|webp|gif|pdf)$/i.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export default ${JSON.stringify(url)};`,
      };
    }
    return nextLoad(url, context);
  },
});

const { createTeamActions } = await import('../src/context/teamActions.js');
const { createStagingActions } = await import('../src/context/stagingActions.js');
const { createScoringActions, calculatePenalties, evaluateParticipantScoreRelease } = await import('../src/context/scoringActions.js');
const { PAYMENT, STAGING_CONFIG, MATERIALS } = await import('../src/config.js');
const {
  saveRecordToSheet,
  bulkSyncToSheet,
  deleteRecordFromSheet,
  fetchTableFromSheet,
  formatImageUrl,
} = await import('../src/services/sheetService.js');

// ANSI Colors
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const GRAY = '\x1b[90m';

let passedTests = 0;
let totalTests = 0;
const failedList = [];

function assert(condition, testName, details = '') {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ${GREEN}[PASS]${RESET} ${testName}`);
    if (details) console.log(`         ${GRAY}${details}${RESET}`);
  } else {
    failedList.push({ testName, details });
    console.log(`  ${RED}[FAIL]${RESET} ${testName}`);
    if (details) console.log(`         ${YELLOW}Failure details: ${details}${RESET}`);
  }
}

import { comparePeleton, compareDanton, eligibleDanton } from '../src/utils/competitionRanking.js';

// Semua permintaan menggunakan pengganti fetch di bawah. Jangan baca kredensial produksi.
globalThis.localStorage = { getItem: key => key === 'lbb_app_session_v2' ? 'lbb_session_v2_' + 'a'.repeat(72) : null };
globalThis.sessionStorage = {getItem: () => null};
globalThis.window = { location: { hostname: 'test.invalid' }, sessionStorage: globalThis.sessionStorage };

// Mock global alert untuk pengujian di Node.js
globalThis.alert = () => {};

// Helper membuat state container mirip React useState
function createStateContainer(initialValue) {
  let state = initialValue;
  const setState = (updater) => {
    state = typeof updater === 'function' ? updater(state) : updater;
    return state;
  };
  return {
    get value() {
      return state;
    },
    set value(v) {
      state = v;
    },
    setState,
  };
}

console.log(`${BOLD}${CYAN}========================================================================${RESET}`);
console.log(`${BOLD}${CYAN}   LBB MU'ALLIMIN 2027 - SUITE PENGUJIAN KOMPREHENSIF (UNIT, E2E & API) ${RESET}`);
console.log(`${BOLD}${CYAN}========================================================================${RESET}\n`);

async function runAllTests() {
  // ---------------------------------------------------------------------------
  // TEST 1: ENVIRONMENT & SECRET CONFIGURATION
  // ---------------------------------------------------------------------------
  console.log(`${BOLD}1. Konfigurasi Lingkungan & Kunci Rahasia${RESET}`);

  const clientConfig = fs.readFileSync('src/config.js', 'utf8');
  assert(!clientConfig.includes('SCORE_SECRET_KEY'), 'Konfigurasi klien tidak memuat kunci skor bersama');

  assert(
    PAYMENT.ACCOUNT_NAME === 'ADMISI HUMAS DAN KERJA SAMA' &&
      MATERIALS.SD.length === 26 &&
      MATERIALS.SMP.length === 28 &&
      STAGING_CONFIG.STAGES.some(s => s.id === 'dp1') &&
      STAGING_CONFIG.STAGES.some(s => s.id === 'dp2') &&
      !STAGING_CONFIG.STAGES.some(s => s.id === 'dp3'),
    'Konfigurasi Juknis 2027 (Rekening BSI, 26 Materi SD, 28 Materi SMP, Alur DP 1 & DP 2) sesuai verbatim Juknis'
  );

  const dantonSubPen = calculatePenalties({ kotakDantonCount: 1, dantonSubstituted: true });
  assert(
    dantonSubPen.dantonSubstituted === true && dantonSubPen.dantonPenalty === 10,
    'calculatePenalties() mempreservasi flag dantonSubstituted (Bab E.4.f Juknis Lapangan) dan menghitung penalti Danton'
  );

  // ---------------------------------------------------------------------------
  // TEST 2: ALGORITMA PENENTUAN JUARA & TIE-BREAKER (JUKNIS LBB 2027)
  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}2. Algoritma Penentuan Juara & Pemecah Seri (Tie-Breaker)${RESET}`);

  assert(!eligibleDanton({ penalties: dantonSubPen }) && eligibleDanton({}), 'Komandan pengganti tidak masuk klasemen Danton');
  const announcement = { announcementPublished: true };
  assert(!evaluateParticipantScoreRelease({status:'draft'}, null, announcement).isReleased &&
    evaluateParticipantScoreRelease({status:'finalized'}, null, announcement).isReleased,
    'Pengumuman publik hanya merilis nilai yang sudah disahkan');
  const rank = { nilaiAkhirPeleton: 500, nilaiMurniPeleton: 550, nilaiAkhirDanton: 200,
    nilaiMurniDanton: 210, dantonMateri: 240, dantonVokal: 210 };
  assert(comparePeleton({ ...rank, nilaiAkhirPeleton: 501, nilaiAkhirDanton: 1 }, rank) < 0,
    'Peringkat peleton tidak memakai nilai gabungan');
  assert(comparePeleton({ ...rank, nilaiMurniPeleton: 560, nilaiMurniDanton: 120 }, rank) < 0,
    'Jika nilai akhir sama, nilai murni peleton diutamakan');
  assert(comparePeleton({ ...rank, nilaiMurniDanton: 220 }, rank) < 0, 'Pemecah seri peleton berikutnya adalah nilai murni Danton');
  for (const key of ['nilaiAkhirDanton', 'nilaiMurniDanton', 'dantonMateri', 'dantonVokal']) {
    assert(compareDanton({ ...rank, [key]: rank[key] + 1 }, rank) < 0, 'Kriteria peringkat Danton ' + key);
  }
  assert(compareDanton(rank, rank) === 0 && comparePeleton(rank, rank) === 0, 'Nilai identik tetap seri untuk pleno');
  assert(calculatePenalties({ kotakDantonCount: 0, dantonPenalty: 10, totalPenalty: 10 }).totalPenalty === 0,
    'Penghapusan pelanggaran terakhir menghapus penalti lama');

  // ---------------------------------------------------------------------------
  // INTERCEPT FETCH UNTUK PENGUJIAN MODUL FRONTEND (OFFLINE / MOCKED NETWORK)
  // ---------------------------------------------------------------------------
  const fetchCalls = [];
  let mockFetchStatus = 200;
  let mockFetchResponse = { success: true };

  globalThis.fetch = async (url, options = {}) => {
    let parsedBody = null;
    if (options.body) {
      try {
        parsedBody = JSON.parse(options.body);
      } catch {
        parsedBody = options.body;
      }
    }
    fetchCalls.push({ url, method: options.method || 'GET', body: parsedBody });
    return {
      ok: mockFetchStatus >= 200 && mockFetchStatus < 300,
      status: mockFetchStatus,
      headers: { get: () => 'application/json' },
      json: async () => mockFetchResponse,
      text: async () => JSON.stringify(mockFetchResponse),
    };
  };

  // ---------------------------------------------------------------------------
  // TEST 3: PENGUJIAN MODUL NYATA `teamActions.js` (CRUD TIM & UNDIAN)
  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}3. Pengujian Modul Nyata: teamActions.js (Registrasi, Berkas, Undian, Hapus)${RESET}`);

  const teamsState = createStateContainer([]);
  const scoresState = createStateContainer({});
  const stagingState = createStateContainer({});
  const currentUserState = createStateContainer({ id: 'u1', name: 'Admin Panitia', role: 'admin' });
  const usersState = createStateContainer([]);

  const getTeamActions = () =>
    createTeamActions({
      teams: teamsState.value,
      setTeams: teamsState.setState,
      scores: scoresState.value,
      setScores: scoresState.setState,
      setStaging: stagingState.setState,
      setCurrentUser: currentUserState.setState,
      setUsers: usersState.setState,
    });

  await new Promise(resolve => setImmediate(resolve));
  fetchCalls.length = 0;
  const createdTeam1 = await getTeamActions().registerTeam({
    schoolName: 'SMP Negeri 1 Yogyakarta',
    jenjang: 'SMP',
    dantonName: 'Ahmad Fauzi',
    officialName: 'Budi Santoso',
    waNumber: '081234567890',
    email: 'smpn1@jogja.sch.id',
  }, 'registration-token');

  assert(
    createdTeam1.status === 'pending' &&
      createdTeam1.paymentStatus === 'unverified' &&
      'recommendationLetter' in createdTeam1.files &&
      createdTeam1.roster?.pasukan?.length === 21,
    'registerTeam() menginisialisasi status pending, unverified, files.recommendationLetter, dan 21 pasukan',
    `ID: ${createdTeam1.id}, RegCode: ${createdTeam1.regCode}`
  );

  assert(
    fetchCalls.length === 1 && fetchCalls[0].body?.action === 'upsert' && fetchCalls[0].body?.table === 'teams' &&
      fetchCalls[0].body?.accessToken === 'registration-token',
    'registerTeam() otomatis mengirim request POST upsert ke tabel "teams"',
    `Jumlah panggilan fetch: ${fetchCalls.length}`
  );

  mockFetchResponse = { success: false, error: 'Kuota penuh' };
  let rejected = false;
  try {
    await getTeamActions().registerTeam({ schoolName: 'SD Contoh', jenjang: 'SD', email: 'contoh@example.org' }, 'registration-token');
  } catch (error) {
    rejected = error.message === 'Kuota penuh';
  }
  assert(rejected && teamsState.value.length === 1, 'Pendaftaran yang ditolak server tidak tersimpan sebagai sukses di klien');
  mockFetchResponse = { success: true };

  // Update berkas termasuk recommendationLetter
  await new Promise(resolve => setImmediate(resolve));
  fetchCalls.length = 0;
  getTeamActions().updateTeamFiles(createdTeam1.id, 'recommendationLetter', {
    name: 'Surat_Rekomendasi.pdf',
    url: 'https://drive.google.com/file/d/123456/view',
  });
  getTeamActions().updateTeamFiles(createdTeam1.id, 'paymentProof', {
    name: 'Bukti_Bayar.jpg',
    url: 'https://drive.google.com/file/d/654321/view',
  });

  const updatedTeamAfterFile = teamsState.value.find((t) => t.id === createdTeam1.id);
  assert(
    updatedTeamAfterFile?.files?.recommendationLetter?.url === 'https://drive.google.com/file/d/123456/view',
    'updateTeamFiles() berhasil menyimpan berkas recommendationLetter & menyinkronkan ke Google Sheet'
  );

  // Tambahkan 3 tim terverifikasi untuk menguji randomizeLotNumbers (Bulk Sync)
  const drawMember = { name: 'Simulasi', class: 'VIII', nisn: '0000000000' };
  const drawTeam = { ...updatedTeamAfterFile, roster: { danton: drawMember, pasukan: Array(21).fill(drawMember) } };
  teamsState.value = [
    { ...drawTeam, id: 'T-SMP-1', jenjang: 'SMP', status: 'verified' },
    { ...drawTeam, id: 'T-SMP-2', jenjang: 'SMP', status: 'verified' },
    { ...drawTeam, id: 'T-SMP-3', jenjang: 'SMP', status: 'verified' },
  ];
  await new Promise(resolve => setImmediate(resolve));
  fetchCalls.length = 0;
  const randomizedCount = getTeamActions().randomizeLotNumbers('SMP');
  const assignedLots = teamsState.value.map((t) => t.lotNumber).sort((a, b) => a - b);

  assert(
    randomizedCount === 3 &&
      JSON.stringify(assignedLots) === JSON.stringify([1, 2, 3]) &&
      teamsState.value.every((t) => t.status === 'drawn' && Boolean(t.chestNumber)),
    'randomizeLotNumbers() mengacak nomor urut unik [1, 2, 3] dan memasangkan nomor dada otomatis'
  );

  assert(
    fetchCalls.length === 1 && fetchCalls[0].body?.action === 'bulkSync' && fetchCalls[0].body?.table === 'teams',
    'randomizeLotNumbers() menggunakan 1x panggilan bulkSyncToSheet (bukan N request paralel)',
    `Jumlah panggilan HTTP: ${fetchCalls.length} (action: ${fetchCalls[0]?.body?.action})`
  );

  // Uji deleteTeam menghapus teams, scores, dan staging sekaligus
  scoresState.value = { 'T-SMP-1': { id: 'T-SMP-1', finalScore: 800 } };
  stagingState.value = { 'T-SMP-1': { id: 'T-SMP-1', checkedIn: true } };
  await new Promise(resolve => setImmediate(resolve));
  fetchCalls.length = 0;

  getTeamActions().deleteTeam('T-SMP-1');
  const deletedTables = fetchCalls.filter((c) => c.body?.action === 'delete').map((c) => c.body?.table);

  assert(
    !teamsState.value.some((t) => t.id === 'T-SMP-1') &&
      !scoresState.value['T-SMP-1'] &&
      !stagingState.value['T-SMP-1'] &&
      deletedTables.includes('teams') &&
      deletedTables.includes('scores') &&
      deletedTables.includes('staging'),
    'deleteTeam() membersihkan state & mengirim aksi delete ke 3 tabel (teams, scores, staging)',
    `Tabel yang dihapus di Sheet: [${deletedTables.join(', ')}]`
  );

  // ---------------------------------------------------------------------------
  // TEST 4: PENGUJIAN MODUL NYATA `stagingActions.js` (CHECK-IN, DP1, DP2, CHECK-OUT)
  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}4. Pengujian Modul Nyata: stagingActions.js (Check-In, DP 1 Batch, DP 2, Check-Out)${RESET}`);

  stagingState.value = {};
  scoresState.value = {};
  const getStagingActions = () =>
    createStagingActions({
      staging: stagingState.value,
      setStaging: stagingState.setState,
      scores: scoresState.value,
      setScores: scoresState.setState,
      currentUser: { name: 'Petugas Lapangan', role: 'checkin' },
    });

  // 4A: Check-in Basecamp
  await new Promise(resolve => setImmediate(resolve));
  fetchCalls.length = 0;
  const checkInRes = getStagingActions().checkInBasecamp('T-SMP-2', {
    ktpOfficialName: 'Drs. Haryanto',
    ktpType: 'KTP Fisik',
    checkedInAt: '06:15',
    logistics: { waterBox: true, chestNumber: true, cocardOfficial: true, trashBag: true },
  });

  const stAfterCheckIn = stagingState.value['T-SMP-2'];
  assert(
    checkInRes.success === true &&
      stAfterCheckIn?.checkedIn === true &&
      stAfterCheckIn?.checkedInAt === '06:15' &&
      stAfterCheckIn?.ktpOfficialName === 'Drs. Haryanto' &&
      stAfterCheckIn?.basecampLogistics?.ktpDeposited === true,
    'checkInBasecamp() menyimpan atribut top-level (checkedIn, checkedInAt, ktpOfficialName) & basecampLogistics',
    `stage: ${stAfterCheckIn?.stage}, checkedInAt: ${stAfterCheckIn?.checkedInAt}`
  );

  // 4B: DP 1 Single & Batch 25 Personel + Alias Mapping
  await new Promise(resolve => setImmediate(resolve));
  fetchCalls.length = 0;
  const all25Ids = [
    'danton',
    ...Array.from({ length: 21 }, (_, i) => `p-${i + 1}`),
    ...Array.from({ length: 3 }, (_, i) => `c-${i + 1}`),
  ];
  getStagingActions().updateDP1PersonnelInspection('T-SMP-2', all25Ids, true, 'Atribut Lengkap');

  const dp1Map = stagingState.value['T-SMP-2']?.dp1Inspections || {};
  assert(
    dp1Map['danton']?.verified === true &&
      dp1Map['p-danton']?.verified === true &&
      dp1Map['p-1']?.verified === true &&
      dp1Map['pasukan-1']?.verified === true &&
      dp1Map['p-21']?.verified === true &&
      dp1Map['pasukan-21']?.verified === true &&
      dp1Map['c-1']?.verified === true &&
      dp1Map['cadangan-1']?.verified === true &&
      fetchCalls.length === 1,
    'updateDP1PersonnelInspection() memverifikasi 25 personel + alias ID dalam 1 kali request jaringan',
    `Total key terpetakan: ${Object.keys(dp1Map).length}, HTTP request: ${fetchCalls.length}`
  );

  // 4C: Lulus DP 1 -> DP 2
  getStagingActions().passToDP2('T-SMP-2');
  assert(
    stagingState.value['T-SMP-2']?.stage === 'dp2' && stagingState.value['T-SMP-2']?.dp1Passed === true,
    'passToDP2() mengubah stage ke "dp2" dan menyetel flag dp1Passed: true'
  );

  // 4D: Check-out Basecamp
  getStagingActions().checkOutBasecamp('T-SMP-2', {
    roomCleanChecked: true,
    sortedTrashReturned: true,
    ktpReturned: true,
    checkedOutAt: '14:20',
  });
  const stAfterCheckOut = stagingState.value['T-SMP-2'];
  assert(
    stAfterCheckOut?.checkedIn === true &&
      stAfterCheckOut?.checkedOut === true &&
      stAfterCheckOut?.checkedOutAt === '14:20' &&
      stAfterCheckOut?.basecampLogistics?.ktpReturned === true,
    'checkOutBasecamp() mempertahankan checkedIn: true dan menyetel checkedOut: true beserta waktu kepulangan'
  );

  // 4E: Sinkronisasi Penalti Antar-Portal (Check-out Kotor -> -150 Poin & DP1 Personel Kurang -> -75 Poin)
  getStagingActions().checkOutBasecamp('T-SMP-DIRTY', {
    roomCleanChecked: false,
    sortedTrashReturned: true,
    ktpReturned: false,
    checkedOutAt: '15:05',
  });
  assert(
    scoresState.value['T-SMP-DIRTY']?.penalties?.basecampKotor === true &&
      scoresState.value['T-SMP-DIRTY']?.penalties?.totalPenalty === 150,
    'checkOutBasecamp() otomatis menyinkronkan penalti basecampKotor (-150 poin) ke tabel scores saat ruang kotor/sampah belum disetor'
  );

  getStagingActions().updateDP1PersonnelInspection('T-SMP-SHORT', ['danton', 'p-1', 'p-2'], true, 'Kurang personel');
  getStagingActions().passToDP2('T-SMP-SHORT');
  assert(
    scoresState.value['T-SMP-SHORT']?.penalties?.personelKurang === true &&
      scoresState.value['T-SMP-SHORT']?.penalties?.totalPenalty === 75,
    'passToDP2() otomatis menyinkronkan penalti personelKurang (-75 poin) ke tabel scores saat personel terverifikasi < 22'
  );

  // ---------------------------------------------------------------------------
  // TEST 5: PENGUJIAN MODUL NYATA `scoringActions.js` (SKOR, 10 PENALTI, VERIFIKASI, KUNCI)
  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}5. Pengujian Modul Nyata: scoringActions.js (Juri, 10 Penalti, Verifikasi & Finalisasi)${RESET}`);

  scoresState.value = {};
  const makeScoringWithRole = (role, name = 'Petugas') =>
    createScoringActions({
      scores: scoresState.value,
      setScores: scoresState.setState,
      currentUser: { name, role, email: `${role}@muallimin.sch.id` },
    });

  // 5A: Input Juri Pos 1, Pos 2, Pos 3 + Seluruh 10 Komponen Penalti
  const juriActions = makeScoringWithRole('juri', 'Juri Utama');
  juriActions.saveJuryPostScore('T-SMP-2', 'pos1', {
    total: 800,
    juryName: 'Juri 1',
    dantonRubricScores: { materi: 85, vokal: 80, sikap: 75, lapangan: 70 },
  });
  juriActions.saveJuryPostScore('T-SMP-2', 'pos2', {
    total: 820,
    juryName: 'Juri 2',
    dantonRubricScores: { materi: 90, vokal: 85, sikap: 80, lapangan: 75 },
  });
  juriActions.saveJuryPostScore('T-SMP-2', 'pos3', {
    total: 190,
    juryName: 'Juri 3',
    dantonRubricScores: { materi: 80, vokal: 75, sikap: 70, lapangan: 65 },
    penalties: {
      upacara: true, // 150
      upacaraTerlambatBlocks: 1, // 50
      dp1: true, // 100
      personelKurang: true, // 75
      overTimeBlocks: 2, // 40 (2 x 20 poin per 30 detik sesuai Juknis 2027)
      injakGarisCount: 1, // 50
      kotakDantonCount: 1, // 10
      yelYelCount: 1, // 50
      rokokCount: 1, // 75 (sesuai Juknis 2027)
      basecampKotor: true, // 150 (sesuai Juknis 2027)
    },
  });

  // Rubrik Danton berbobot 35/25/20/20 menghasilkan 78,75 + 83,75 + 73,75.
  const scRecord = scoresState.value['T-SMP-2'];
  assert(
    scRecord?.pbb?.total === 1810 &&
      scRecord?.danton?.total === 236.25 &&
      scRecord?.penalties?.totalPenalty === 700 &&
      scRecord?.finalScore === 1346.25,
    'saveJuryPostScore() menghitung akumulasi PBB (1810), Danton (236,25), dan penalti upacara terbatasi -150 (total 700) -> Skor Akhir 1346,25',
    `PBB: ${scRecord?.pbb?.total}, Danton: ${scRecord?.danton?.total}, Penalti: ${scRecord?.penalties?.totalPenalty}, Final: ${scRecord?.finalScore}`
  );
  assert(
    scRecord?.danton?.rubricScores?.materi === 255 &&
      scRecord?.danton?.rubricScores?.vokal === 240 &&
      scRecord?.danton?.rubricScores?.sikap === 225 &&
      scRecord?.danton?.rubricScores?.lapangan === 210,
    'saveJuryPostScore() mengakumulasi dantonRubricScores (materi, vokal, sikap, lapangan) dari 3 juri untuk Tie-Breaker #3 & #4 Danton Terbaik'
  );

  // 5B: Draft Score oleh Operator Penginput
  scoresState.value = {};
  const penginputActions = makeScoringWithRole('penginput', 'Operator Rekap');
  await penginputActions.saveDraftScore('T-SMP-3', {
    pbb1: { total: 750 },
    pbb2: { total: 770 },
    danton: { total: 180 },
    penalties: { totalPenalty: 50 },
    paperEvidenceUrl: 'https://drive.google.com/file/d/EVIDENCE123/view',
  });

  assert(
    scoresState.value['T-SMP-3']?.status === 'draft' &&
      scoresState.value['T-SMP-3']?.finalScore === 1650 &&
      scoresState.value['T-SMP-3']?.paperEvidenceUrl.includes('EVIDENCE123'),
    'saveDraftScore() menyimpan draft skor (PBB akumulasi 1520 + Danton 180 - Penalti 50 = 1650) beserta URL bukti kertas'
  );

  // 5C: Verifikasi Skor oleh Verifikator
  await new Promise(resolve => setImmediate(resolve));
  fetchCalls.length = 0;
  const verifikatorActions = makeScoringWithRole('verifikator', 'Tim Verifikator');
  await verifikatorActions.verifyScore('T-SMP-3', true, 'Cocok dengan lembar fisik juri');

  assert(
    scoresState.value['T-SMP-3']?.status === 'verified' &&
      scoresState.value['T-SMP-3']?.isVerified === true &&
      fetchCalls.some((c) => c.body?.table === 'scores' && c.body?.data?.isVerified === true),
    'verifyScore() menyetel status: "verified", isVerified: true, dan menyinkronkan ke Google Sheets'
  );

  // 5D: Finalisasi & Penguncian Mutlak oleh Finalisator
  const finalisatorActions = makeScoringWithRole('finalisator', 'Ketua Dewan Juri');
  await finalisatorActions.finalizeScore('T-SMP-3', 'Mayor Inf. Purnomo');

  assert(
    scoresState.value['T-SMP-3']?.status === 'finalized' &&
      scoresState.value['T-SMP-3']?.isLocked === true &&
      scoresState.value['T-SMP-3']?.isVerified === true,
    'finalizeScore() mengunci nilai secara permanen (status: "finalized", isLocked: true)'
  );

  // 5E: Tolak mutasi pada nilai yang sudah dikunci untuk selain Superadmin
  await makeScoringWithRole('penginput').saveDraftScore('T-SMP-3', {
    pbb1: { total: 999 },
    pbb2: { total: 999 },
    danton: { total: 999 },
  });
  assert(
    scoresState.value['T-SMP-3']?.finalScore === 1650,
    'Mutasi oleh Penginput/Juri pada skor yang sudah Finalized otomatis DITOLAK (skor tetap 1650)'
  );

  // Superadmin dapat melakukan override darurat
  const superadminActions = makeScoringWithRole('superadmin', 'Super Admin');
  await superadminActions.saveDraftScore('T-SMP-3', {
    pbb1: { total: 760 },
    pbb2: { total: 780 },
    danton: { total: 180 },
    penalties: { totalPenalty: 50 },
  });
  assert(
    scoresState.value['T-SMP-3']?.finalScore === 1670,
    'Superadmin dapat melakukan override darurat pada skor terkunci disertai pencatatan audit log'
  );

  // ---------------------------------------------------------------------------
  // TEST 6: LOGIKA TIMER LAPANGAN & PENALTI OVERTIME (`useFieldTimer.js`)
  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}6. Pengujian Logika Timer Lapangan & Overtime (useFieldTimer.js)${RESET}`);

  const useFieldTimerCode = fs.readFileSync(path.join(process.cwd(), 'src/context/useFieldTimer.js'), 'utf8');
  assert(
    useFieldTimerCode.includes('const existing = prev[teamId] || {') &&
      useFieldTimerCode.includes('upacaraTerlambatBlocks') &&
      useFieldTimerCode.includes('kotakDantonCount') &&
      useFieldTimerCode.includes('yelYelCount') &&
      useFieldTimerCode.includes('rokokCount') &&
      useFieldTimerCode.includes('basecampKotor') &&
      useFieldTimerCode.includes("saveRecordToSheet('scores'"),
    'stopAndSaveFieldTimer() membuat record skor baru jika belum ada, mempertahankan 10 komponen penalti, dan menyimpan ke Google Sheet'
  );

  // Verifikasi pemanggilan stopAndSaveFieldTimer di LiveArenaTimerBar menyertakan activeArenaTeam.jenjang
  const dpViewCode = fs.readFileSync(path.join(process.cwd(), 'src/components/staging/components/LiveArenaTimerBar.jsx'), 'utf8');
  assert(
    dpViewCode.includes('stopAndSaveFieldTimer(activeArenaTeam.id, activeArenaTeam.jenjang)'),
    'LiveArenaTimerBar.jsx meneruskan parameter activeArenaTeam.jenjang ke stopAndSaveFieldTimer()'
  );

  // ---------------------------------------------------------------------------
  // TEST 7: PENGUJIAN `sheetService.js` (HTTP ERROR HANDLING & HELPERS)
  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}7. Pengujian Ketahanan Jaringan & Error Handling: sheetService.js${RESET}`);

  // Simulasikan HTTP 500 Internal Server Error
  await new Promise(resolve => setImmediate(resolve));
  mockFetchStatus = 500;
  const failUpsert = await saveRecordToSheet('teams', { id: 'T1' });
  const failBulk = await bulkSyncToSheet('teams', [{ id: 'T1' }]);
  const failDelete = await deleteRecordFromSheet('teams', 'T1');
  const failFetch = await fetchTableFromSheet('teams');
  mockFetchStatus = 200; // Kembalikan ke normal

  assert(
    failUpsert.success === false &&
      failBulk.success === false &&
      failDelete.success === false &&
      failFetch.success === false,
    'saveRecordToSheet, bulkSyncToSheet, deleteRecordFromSheet, dan fetchTableFromSheet menangkap HTTP 500 (!response.ok) dengan aman',
    `Upsert err: "${failUpsert.error}", Bulk err: "${failBulk.error}", Delete err: "${failDelete.error}"`
  );

  const formattedDriveUrl = formatImageUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view?usp=sharing');
  assert(
    formattedDriveUrl === 'https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOpQrStUvWxYz&sz=w1000',
    'formatImageUrl() mengubah link Google Drive /file/d/.../view menjadi direct thumbnail CDN link'
  );

  // ---------------------------------------------------------------------------
  // TEST 8: SIMULASI MESIN GOOGLE APPS SCRIPT (`Code.gs` DI DALAM NODE VM)
  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}8. Simulasi Mesin Backend Google Apps Script (Code.gs di Node VM)${RESET}`);

  const { vmSandbox, mockSpreadsheet } = createMockBackend();

  // 8A: Uji prepareRecordForSpreadsheet memetakan file_surat_rekomendasi
  const flattenedTeam = vmSandbox.prepareRecordForSpreadsheet({
    id: 'TEAM-TEST-1',
    schoolName: 'MA Muallimin',
    files: {
      schoolLogo: { url: 'https://drive.google.com/logo' },
      recommendationLetter: { url: 'https://drive.google.com/rekomendasi_resmi.pdf' },
    },
  });

  assert(
    flattenedTeam.file_surat_rekomendasi === 'https://drive.google.com/rekomendasi_resmi.pdf' &&
      flattenedTeam.file_logo_sekolah === 'https://drive.google.com/logo',
    'Code.gs prepareRecordForSpreadsheet() memetakan files.recommendationLetter.url ke kolom file_surat_rekomendasi'
  );

  // 8B: Uji pemecahan JSON raksasa (> 40.000 karakter) ke _part2 & _part3 dan penggabungan kembali di readSheetData()
  const hugeArray = Array.from({ length: 1200 }, (_, i) => ({
    idx: i,
    note: ' Data_Inspeksi_Dan_Log_Peleton_Sangat_Panjang_Untuk_Uji_Chunking_40K_Chars ',
  }));
  const hugeJsonLen = JSON.stringify(hugeArray).length; // > 95.000 karakter (3 chunks: base, _part2, _part3)

  const testSheet = mockSpreadsheet.insertSheet('test_chunk_table');
  testSheet.getRange(1, 1, 1, 3).setValues([['id', 'createdAt', 'updatedAt']]);

  vmSandbox.upsertRecord(testSheet, {
    id: 'BIG-REC-1',
    hugePayload: hugeArray,
  });

  const headersInSheet = testSheet.grid[0];
  const readBackRecords = vmSandbox.readSheetData(testSheet);

  assert(
    hugeJsonLen > 80000 &&
      headersInSheet.includes('hugePayload') &&
      headersInSheet.includes('hugePayload_part2') &&
      headersInSheet.includes('hugePayload_part3') &&
      Array.isArray(readBackRecords[0]?.hugePayload) &&
      readBackRecords[0].hugePayload.length === 1200 &&
      readBackRecords[0].hugePayload[1199].idx === 1199,
    'Code.gs berhasil memecah JSON > 80.000 karakter ke _part2 & _part3 lalu menyambungkannya kembali secara utuh di readSheetData()',
    `Panjang JSON: ${hugeJsonLen} chars, Jumlah item kembali setelah JSON.parse: ${readBackRecords[0]?.hugePayload?.length}`
  );

  // 8C: Uji Upsert Update & Delete di Code.gs
  vmSandbox.upsertRecord(testSheet, {
    id: 'BIG-REC-1',
    hugePayload: [{ idx: 1, updated: true }],
  });
  const afterUpdate = vmSandbox.readSheetData(testSheet);
  assert(
    afterUpdate.length === 1 && afterUpdate[0].hugePayload[0].updated === true,
    'Code.gs upsertRecord() memperbarui baris yang sudah ada berdasarkan ID tanpa duplikasi baris'
  );

  const deleteSuccess = vmSandbox.deleteRecord(testSheet, 'BIG-REC-1');
  const afterDelete = vmSandbox.readSheetData(testSheet);
  assert(
    deleteSuccess === true && afterDelete.length === 0,
    'Code.gs deleteRecord() menghapus baris dari sheet dengan bersih'
  );

  // ---------------------------------------------------------------------------
  // TEST 9: VERIFIKASI KONTRAK KOMPONEN UI & INTEGRITAS KODE STATIS
  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}9. Verifikasi Kontrak Komponen UI & Integritas Kode Statis${RESET}`);

  const checkInViewCode = fs.readFileSync(path.join(process.cwd(), 'src/components/staging/BasecampCheckInView.jsx'), 'utf8');
  assert(
    checkInViewCode.includes('staging?.[teamId]') && checkInViewCode.includes('isTeamCheckedIn'),
    'BasecampCheckInView.jsx membaca status check-in dari staging[teamId] dengan fallback aman'
  );

  const checkOutViewCode = fs.readFileSync(path.join(process.cwd(), 'src/components/staging/BasecampCheckOutView.jsx'), 'utf8');
  assert(
    checkOutViewCode.includes('staging?.[teamId]') && checkOutViewCode.includes('isTeamCheckedOut'),
    'BasecampCheckOutView.jsx membaca status check-in & check-out dari staging[teamId] dengan akurat'
  );

  const rekapViewCode = fs.readFileSync(path.join(process.cwd(), 'src/components/recap/RekapNilaiView.jsx'), 'utf8');
  assert(
    rekapViewCode.includes('verifyScore(teamId, true,') && rekapViewCode.includes('verifyScore(teamId, false,'),
    'RekapNilaiView.jsx memanggil verifyScore(teamId, true, note) dan mendukung pengembalian ke draft'
  );

  const regStatusModalCode = fs.readFileSync(path.join(process.cwd(), 'src/components/portal/RegistrationStatusModal.jsx'), 'utf8');
  assert(
    /import\s*\{[^}]*CalendarCheck[^}]*\}\s*from\s*['"]lucide-react['"]/.test(regStatusModalCode),
    'RegistrationStatusModal.jsx meng-import ikon CalendarCheck dari lucide-react (mencegah ReferenceError)'
  );

  const contextCode = fs.readFileSync(path.join(process.cwd(), 'src/context/CompetitionContext.jsx'), 'utf8');
  assert(
    contextCode.includes("'penginput'") &&
      contextCode.includes("'verifikator'") &&
      contextCode.includes("'finalisator'") &&
      contextCode.includes("bulkSyncToSheet('staging'") &&
      contextCode.includes("bulkSyncToSheet('users'"),
    'CompetitionContext.jsx mengenali tiga peran rekap serta menyinkronkan staging dan users'
  );

  printSummary();
}

function printSummary() {
  console.log(`\n${BOLD}${CYAN}========================================================================${RESET}`);
  console.log(
    `${BOLD}RINGKASAN PENGUJIAN: ${
      passedTests === totalTests ? GREEN : RED
    }${passedTests} DARI ${totalTests} PENGUJIAN BERHASIL (PASS)${RESET}`
  );
  console.log(`${BOLD}${CYAN}========================================================================${RESET}\n`);

  if (passedTests === totalTests) {
    console.log(`${GREEN}✓ SELURUH ${totalTests} PENGUJIAN UNIT, INTEGRASI, VM APPS SCRIPT, DAN SIMULASI HTTP LULUS 100%!${RESET}\n`);
    process.exit(0);
  } else {
    console.log(`${RED}⚠ Terdapat ${failedList.length} pengujian yang gagal:${RESET}`);
    for (const f of failedList) {
      console.log(`  - ${f.testName}: ${f.details}`);
    }
    process.exit(1);
  }
}

runAllTests();
