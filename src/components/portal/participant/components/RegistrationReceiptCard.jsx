import React, { useState } from 'react';
import { Download, ReceiptText, Loader2, ShieldCheck } from 'lucide-react';
import { useCompetition } from '../../../../context/CompetitionContext.jsx';
import { getRegistrationReceipt, formatRupiah } from '../../../../utils/registrationReceipt.js';
import { fetchSignedRegistrationReceipt, sessionToken } from '../../../../services/sheetService.js';

export default function RegistrationReceiptCard({ currentTeam }) {
  const { currentUser } = useCompetition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (currentUser?.role !== 'peserta') return null;
  const receipt = getRegistrationReceipt(currentTeam, currentUser);
  const download = async () => {
    if (!receipt.ready || busy) return;
    setBusy(true); setError('');
    try {
      const token = sessionToken();
      if (!token) throw new Error('Sesi berakhir. Masuk kembali untuk mencetak kuitansi.');
      // Only the authenticated server can issue a signed, stamped PDF.
      // Never accept template, signature, amount, or payer name from the client.
      const result = await fetchSignedRegistrationReceipt(currentTeam.id);
      if (token !== sessionToken()) throw new Error('Sesi berubah. Masuk kembali.');
      const data = result?.data, expected = 'Kuitansi-'+receipt.regCode+'.pdf';
      if (!result?.success || data?.mime !== 'application/pdf' ||
          data?.fileName !== expected || typeof data.base64 !== 'string' ||
          data.base64.length<100 || data.base64.length>2000000) {
        throw new Error(result?.error||'Kuitansi resmi belum tersedia. Hubungi panitia.');
      }
      const bytes = Uint8Array.from(atob(data.base64),c=>c.charCodeAt(0));
      if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw new Error('Dokumen tidak valid.');
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      const link=document.createElement('a');
      link.href=url;link.download='Kuitansi-LBB-2027-'+receipt.regCode+'.pdf';link.rel='noopener';
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    } catch(err) {
      setError(err?.message||'Kuitansi gagal diunduh. Coba lagi.');
    } finally {setBusy(false);}
  };

  return (
    <section aria-label="Kuitansi pendaftaran" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><ReceiptText className="w-5 h-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-slate-950">Kuitansi Pendaftaran</h3>
          {receipt.ready ? <>
            <p className="mt-1 text-sm font-semibold text-emerald-700 flex items-center gap-1"><ShieldCheck className="w-4 h-4 shrink-0" /> {formatRupiah(receipt.amount)} · Terverifikasi</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">Unduh kuitansi resmi pendaftaran dalam format PDF.</p>
          </> : <p className="mt-1 text-xs leading-relaxed text-slate-500">{receipt.reason}</p>}
        </div>
      </div>
      <button type="button" onClick={download} disabled={!receipt.ready || busy} className="mt-3 w-full rounded-xl bg-slate-950 text-white px-4 py-3 text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-amber-500">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} {busy ? 'Memeriksa kuitansi…' : 'Cetak / Unduh Kuitansi PDF'}
      </button>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </section>
  );
}
