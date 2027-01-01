import React, { useState } from 'react';
import { Download, ReceiptText, Loader2, ShieldCheck, Clock } from 'lucide-react';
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
    <section
      aria-label="Kuitansi pendaftaran"
      className={`@container rounded-2xl border p-4 sm:p-5 transition-colors ${
        receipt.ready
          ? 'border-emerald-200 bg-emerald-50/40 shadow-2xs'
          : 'border-slate-200 bg-slate-50/80'
      }`}
    >
      <div className="flex flex-col @[500px]:flex-row @[500px]:items-center justify-between gap-3.5">
        <div className="flex items-start gap-3 min-w-0">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              receipt.ready
                ? 'bg-slate-950 border-slate-800 text-amber-400'
                : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            <ReceiptText className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm font-black tracking-tight text-slate-950">
                Kuitansi Pendaftaran
              </h3>
              {receipt.ready ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 whitespace-nowrap">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  Terverifikasi · {formatRupiah(receipt.amount)}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 whitespace-nowrap">
                  <Clock className="w-3 h-3 shrink-0" />
                  Belum Tersedia
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {receipt.ready
                ? 'Unduh kuitansi resmi pendaftaran bertanda tangan & berstempel panitia dalam format PDF.'
                : receipt.reason}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={download}
          disabled={!receipt.ready || busy}
          className={`w-full @[500px]:w-auto shrink-0 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all focus-visible:ring-2 focus-visible:ring-amber-500 ${
            receipt.ready
              ? 'bg-slate-950 text-white hover:bg-red-700 shadow-xs cursor-pointer active:scale-[0.98]'
              : 'border border-slate-200 bg-white text-slate-400 cursor-not-allowed'
          }`}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Download className={`w-4 h-4 shrink-0 ${receipt.ready ? 'text-amber-400' : 'text-slate-400'}`} />}
          <span>{busy ? 'Memeriksa kuitansi…' : 'Cetak / Unduh Kuitansi PDF'}</span>
        </button>
      </div>
      {error && <p role="alert" className="mt-2.5 text-xs font-semibold text-red-700">{error}</p>}
    </section>
  );
}
