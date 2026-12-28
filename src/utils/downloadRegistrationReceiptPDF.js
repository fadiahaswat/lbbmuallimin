import { jsPDF } from 'jspdf';
import blankFormUrl from '../assets/receipt-form-muallimin.png';
import { formatRupiah } from './registrationReceipt.js';

async function imageAsDataURL(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Template kuitansi tidak dapat dimuat.');
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function buildRegistrationReceiptPDF(receipt, template, now = new Date()) {
  if (!receipt?.ready) throw new Error('Pembayaran belum dapat dikonfirmasi.');
  const pdf = new jsPDF({orientation:'landscape', unit:'mm', format:[210,140], compress:true});
  pdf.addImage(template, 'PNG', 0, 0, 210, 140, undefined, 'FAST');
  pdf.setTextColor(20,20,20);
  const fit = (value, x, y, maxWidth, size = 11, bold = false) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    while (pdf.getTextWidth(value) > maxWidth && size > 6.5) pdf.setFontSize(size -= 0.25);
    if (pdf.getTextWidth(value) > maxWidth) throw new Error('Identitas terlalu panjang. Hubungi panitia.');
    pdf.text(value, x, y);
  };
  // Template is the reconstructed paper form. Values are text, not HTML.
  fit(receipt.regCode, 86.8, 34.5, 35, 8.5, true);
  fit(receipt.schoolName, 86.8, 46.5, 113, 11, true);
  fit(formatRupiah(receipt.amount), 86.8, 58.5, 113, 13, true);
  fit(receipt.terbilang, 88, 75, 112, 11, true);
  fit("Biaya pendaftaran LBB Mu'allimin 2027", 86.8, 96.6, 113, 11, true);
  fit(`1 peleton - Jenjang ${receipt.jenjang === 'SD' ? 'SD/MI' : 'SMP/MTs'}`, 86.8, 106.6, 113, 10);
  const printed = new Intl.DateTimeFormat('id-ID', {dateStyle:'long',timeZone:'Asia/Jakarta'}).format(now);
  // Printed-on date is not a fabricated transfer date. Leave the signature
  // and signature date fields for the authorized issuer.
  pdf.setTextColor(65,65,65);
  fit('Pembayaran terverifikasi oleh panitia.', 43, 124.5, 92, 8, true);
  fit('Dicetak dari portal peserta: ' + printed, 43, 129, 96, 7.5);
  fit('Pengesahan: stempel & tanda tangan panitia.', 43, 133.5, 96, 7.5);
  pdf.setProperties({title:'Kuitansi pendaftaran LBB Muallimin 2027 - ' + receipt.regCode, creator:'Portal LBB Muallimin 2027'});
  return pdf;
}

export async function downloadRegistrationReceiptPDF(receipt) {
  const template = await imageAsDataURL(blankFormUrl);
  const pdf = buildRegistrationReceiptPDF(receipt, template);
  pdf.save('Kuitansi-LBB-2027-' + receipt.regCode + '.pdf');
}
