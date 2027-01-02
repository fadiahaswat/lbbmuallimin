// Tanggal TM Peserta dikonfirmasi, jam pasti belum ditetapkan.
// Batas hari WIB dipakai untuk tampilan agenda saja, bukan jam mulai/selesai TM.
export const TM_PARTICIPANT = Object.freeze({
  date: '11 Januari 2027',
  fullDate: 'Senin, 11 Januari 2027',
  shortDate: '11 Jan 2027',
  dateISO: '2027-01-11',
  timeLabel: 'Registrasi 12.30 WIB · Pembukaan 13.00 WIB',
  dateStartIso: '2027-01-11T00:00:00+07:00',
  dateEndIso: '2027-01-12T00:00:00+07:00',
  digitalDeadlineIso: '2027-01-10T23:59:59+07:00',
  digitalCloseIso: '2027-01-11T00:00:00+07:00',
  trialConfirmationDeadlineIso: '2027-01-12T23:59:59+07:00',
  trialConfirmationCloseIso: '2027-01-13T00:00:00+07:00',
});

// Count calendar days in WIB rather than inventing an event start hour.
export function calendarDaysWib(targetMs, now = Date.now()) {
  const day=86400000, offset=7*3600000;
  return Math.max(0, Math.floor((targetMs+offset)/day)-Math.floor((now+offset)/day));
}

export const isDigitalUploadClosed = (now=Date.now()) => now >= Date.parse(TM_PARTICIPANT.digitalCloseIso);
export const isTrialConfirmationClosed = (now=Date.now()) => now >= Date.parse(TM_PARTICIPANT.trialConfirmationCloseIso);
