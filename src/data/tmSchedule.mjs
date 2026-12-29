// Tanggal TM Peserta dikonfirmasi, jam pasti belum ditetapkan.
// Batas hari WIB dipakai untuk tampilan agenda saja, bukan jam mulai/selesai TM.
export const TM_PARTICIPANT = Object.freeze({
  date: '11 Januari 2027',
  fullDate: 'Senin, 11 Januari 2027',
  shortDate: '11 Jan 2027',
  dateISO: '2027-01-11',
  timeLabel: 'Bakda Zuhur (jam pasti menyusul)',
  dateStartIso: '2027-01-11T00:00:00+07:00',
  dateEndIso: '2027-01-12T00:00:00+07:00',
  digitalDeadlineIso: '2027-01-08T23:59:59+07:00',
});

// Count calendar days in WIB rather than inventing an event start hour.
export function calendarDaysWib(targetMs, now = Date.now()) {
  const day=86400000, offset=7*3600000;
  return Math.max(0, Math.floor((targetMs+offset)/day)-Math.floor((now+offset)/day));
}
