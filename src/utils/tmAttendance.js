import { isTestingTeam } from '../context/competitionHelpers.js';

// Group two peletons from the same school without stripping meaningful
// school numbers or Roman numerals (e.g. SD Muhammadiyah Sangonan IV).
export function getTMAttendanceRows(teams = []) {
  const schools = new Map();
  for (const team of teams) {
    if (isTestingTeam(team) || !['registered', 'verified', 'drawn'].includes(team.status)) continue;
    const jenjang = String(team.jenjang || '').trim().toUpperCase();
    const school = String(team.schoolBaseName || team.schoolName || '')
      .trim().replace(/\s+(?:(?:PELETON|PASUKAN|TIM|REGU)\s+)?[ABCD]$/i, '').replace(/\s+/g, ' ');
    if (!school) continue;
    const key = jenjang + '::' + school.toUpperCase();
    const row = schools.get(key);
    if (row) row.peletons += 1;
    else schools.set(key, { school, jenjang, peletons: 1 });
  }
  return [...schools.values()].sort((a, b) => a.jenjang.localeCompare(b.jenjang) || a.school.localeCompare(b.school, 'id'));
}

export async function downloadTMAttendancePDF(rows) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const widths = [9, 71, 17, 15, 34, 24, 34, 24, 20, 20];
  const heads = ['No.', 'Sekolah / Madrasah', 'Jenjang', 'Peleton', 'Nama wakil 1', 'Tanda tangan 1', 'Nama wakil 2', 'Tanda tangan 2', 'Surat tugas*', 'Pakta*'];
  const left = 14;
  const rowHeight = 17;
  const drawHeader = () => {
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16);
    pdf.text('DAFTAR HADIR TECHNICAL MEETING - LBB MU’ALLIMIN 2027', left, 15);
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10);
    pdf.text('Senin, 11 Januari 2027 | Registrasi 12.30 WIB · Pembukaan 13.00 WIB | Aula Kampus Induk Wirobrajan', left, 22);
    pdf.text('Maks. 2 perwakilan per sekolah. *Centang/beri catatan setelah berkas fisik asli diterima untuk setiap peleton.', left, 28);
    let x = left;
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8);
    heads.forEach((head, i) => {
      pdf.setFillColor(237, 241, 246); pdf.rect(x, 33, widths[i], 11, 'FD');
      pdf.text(head, x + widths[i] / 2, 39.5, { align: 'center' });
      x += widths[i];
    });
    pdf.setFont('helvetica', 'normal');
  };
  drawHeader();
  let y = 44;
  rows.forEach((row, i) => {
    if (y + rowHeight > 195) { pdf.addPage(); drawHeader(); y = 44; }
    let x = left;
    const values = [String(i + 1), row.school, row.jenjang, String(row.peletons), '', '', '', '', '', ''];
    values.forEach((value, col) => {
      pdf.rect(x, y, widths[col], rowHeight);
      if (col === 1) {
        const lines = pdf.splitTextToSize(value, widths[col] - 4);
        pdf.text(lines, x + 2, y + 4.5);
      } else if (value) {
        pdf.text(value, x + widths[col] / 2, y + 9, { align: 'center' });
      }
      x += widths[col];
    });
    y += rowHeight;
  });
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setFontSize(9);
    pdf.text('Daftar untuk pencatatan manual oleh panitia. Tidak tersinkron otomatis dengan portal.', left, 202);
    pdf.text(page + '/' + pages, 283, 202, { align: 'right' });
  }
  pdf.save('Daftar-Hadir-TM-LBB-Muallimin-2027.pdf');
}
