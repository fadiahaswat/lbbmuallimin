import { isTestingTeam, getEffectiveTeamFee } from '../context/competitionHelpers.js';

export function rupiahTerbilang(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 999999999999) throw new Error('Nominal tidak valid.');
  const small = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  function words(n) {
    if (n < 12) return small[n];
    if (n < 20) return words(n - 10) + ' belas';
    if (n < 100) return words(Math.floor(n / 10)) + ' puluh' + rest(n % 10);
    if (n < 200) return 'seratus' + rest(n - 100);
    if (n < 1000) return words(Math.floor(n / 100)) + ' ratus' + rest(n % 100);
    if (n < 2000) return 'seribu' + rest(n - 1000);
    for (const [unit, name] of [[1000000000, 'miliar'], [1000000, 'juta'], [1000, 'ribu']]) {
      if (n >= unit) return words(Math.floor(n / unit)) + ' ' + name + rest(n % unit);
    }
  }
  function rest(n) { return n ? ' ' + words(n) : ''; }
  const result = words(value) + ' rupiah';
  return result.charAt(0).toUpperCase() + result.slice(1);
}

export function normalizeReceiptEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  const match = /^([^@]+)@(gmail|googlemail)\.com$/.exec(email);
  return match ? match[1].split('+')[0].replace(/\./g, '') + '@gmail.com' : email;
}

export function getRegistrationReceipt(team, user) {
  if (user?.role !== 'peserta' || !team?.id || team.id !== user.teamId ||
      !team.email || normalizeReceiptEmail(team.email) !== normalizeReceiptEmail(user.email)) {
    return { ready: false, reason: 'Kuitansi hanya dapat diakses oleh akun peleton yang bersangkutan.' };
  }
  const regCode = String(team.regCode || '').trim().toUpperCase();
  if (isTestingTeam(team) || !/^LBB27-(SD|SMP)-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(regCode)) {
    return { ready: false, reason: 'Kuitansi belum tersedia untuk data ini.' };
  }
  // Pendaftaran stage 1 ACC AND payment flag. Do not infer paid from uploaded proof.
  if (!['registered', 'verified', 'drawn'].includes(String(team.status).toLowerCase()) ||
      !['paid', 'verified'].includes(String(team.paymentStatus).toLowerCase())) {
    return { ready: false, reason: 'Kuitansi tersedia setelah pembayaran diverifikasi panitia.' };
  }
  // Exact reconciliation by immutable registration code only; never guess using
  // the editable school name, a default tariff, the current wave or today's date.
  const reconciliation = getEffectiveTeamFee({ ...team, schoolName: '', schoolBaseName: '', platoonName: '', feeAmount: undefined }, 0);
  const reconciled = reconciliation > 0 ? reconciliation : null;
  const raw = String(team.feeAmount ?? '').trim();
  const stored = /^[0-9]+$/.test(raw) ? Number(raw) : /^\d{1,3}(\.\d{3})+$/.test(raw) ? Number(raw.replace(/\./g, '')) : NaN;
  const amount = reconciled ?? stored;
  if (!Number.isSafeInteger(amount) || ![350000,350108,400000,400108].includes(amount)) {
    return { ready: false, reason: 'Nominal pembayaran perlu dikonfirmasi panitia sebelum kuitansi dapat dicetak.' };
  }
  // An older backend assigned the default fee to some new records. Do not
  // confirm a contradictory early-bird amount as though it were cash received.
  const registrationTime = Date.parse(team.registeredAt || team.createdAt || '');
  const earlyBird = Number.isFinite(registrationTime) && registrationTime < Date.parse('2026-11-09T00:00:00+07:00');
  if (reconciled == null && earlyBird && amount >= 400000) {
    return { ready: false, reason: 'Nominal pembayaran perlu direkonsiliasi panitia (gelombang awal).' };
  }
  const schoolName = String(team.schoolName || '').trim().replace(/\s+/g, ' ');
  if (!schoolName || !['SD','SMP'].includes(team.jenjang)) {
    return { ready: false, reason: 'Identitas peleton belum lengkap.' };
  }
  return { ready: true, regCode, schoolName, jenjang: team.jenjang, amount, terbilang: rupiahTerbilang(amount) };
}

export function formatRupiah(value) {
  return 'Rp' + Number(value).toLocaleString('id-ID');
}
