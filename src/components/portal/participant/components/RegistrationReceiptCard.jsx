import React, { useState } from 'react';
import { Download, ReceiptText, Loader2, ShieldCheck } from 'lucide-react';
import { useCompetition } from '../../../../context/CompetitionContext.jsx';
import { getRegistrationReceipt, formatRupiah } from '../../../../utils/registrationReceipt.js';
import { fetchTableFromSheet, sessionToken } from '../../../../services/sheetService.js';

export default function RegistrationReceiptCard({ currentTeam }) {
  const { currentUser } = useCompetition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Staff preview must not issue a participant's document.
  if (currentUser?.role !== 'peserta') return null;
  const user = currentUser;
  const receipt = getRegistrationReceipt(currentTeam, user);

  const download = async () => {
    if (!receipt.ready || busy) return;
    setBusy(true);
    setError('');
    try {
      const token = sessionToken();
      if (!token) throw new Error('Sesi berakhir. Masuk kembali untuk mencetak kuitansi.');
      // Never issue from browser's local cache. Re-fetch authorized record by
      // the exact team ID, and validate ownership and payment again.
      const result = await fetchTableFromSheet('teams', { id:currentTeam.id }, true);
      if (!result?.success || token !== sessionToken() || !Array.isArray(result.data) || result.data.length !== 1) {
        throw new Error('Pembayaran belum dapat diperiksa ulang. Coba lagi.');
      }
      const fresh = getRegistrationReceipt(result.data[0], user);
      if (!fresh.ready) throw new Error(fresh.reason);
      const { downloadRegistrationReceiptPDF } = await import('../../../../utils/downloadRegistrationReceiptPDF.js');
      if (token !== sessionToken()) throw new Error('Sesi berubah. Masuk kembali untuk mencetak kuitansi.');
      await downloadRegistrationReceiptPDF(fresh);
    } catch (err) {
      setError(err?.message || 'Kuitansi gagal dibuat. Silakan coba lagi.');
    } finally { setBusy(false); }
  };

  return (
    <section aria-label="Kuitansi pendaftaran" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><ReceiptText className="w-5 h-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-slate-950">Kuitansi Pendaftaran</h3>
          {receipt.ready ? <>
            <p className="mt-1 text-sm font-semibold text-emerald-700 flex items-center gap-1"><ShieldCheck className="w-4 h-4 shrink-0" /> {formatRupiah(receipt.amount)} · Terverifikasi</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">Unduh PDF terisi otomatis. Pengesahan stempel dan tanda tangan oleh panitia.</p>
          </> : <p className="mt-1 text-xs leading-relaxed text-slate-500">{receipt.reason}</p>}
        </div>
      </div>
      <button type="button" onClick={download} disabled={!receipt.ready || busy} className="mt-3 w-full rounded-xl bg-slate-950 text-white px-4 py-3 text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-amber-500">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} {busy ? 'Memeriksa pembayaran…' : 'Cetak / Unduh Kuitansi PDF'}
      </button>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </section>
  );
}
