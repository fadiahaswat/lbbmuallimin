import React from 'react';
import { ShieldCheck, ExternalLink } from 'lucide-react';

export default function PrivacyReminder() {
  return (
    <aside className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-950 text-amber-400">
            <ShieldCheck className="w-3.5 h-3.5" />
          </span>
          <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
            <strong className="font-bold text-slate-900">Privasi Peserta:</strong>{' '}
            Pastikan izin orang tua atau wali sebelum memasukkan data atau foto peserta di bawah umur. Unggah hanya data yang diperlukan untuk lomba.
          </p>
        </div>

        <a
          href="/informasi-data.html"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-bold text-slate-800 hover:border-red-300 hover:text-red-700 hover:bg-red-50/40 transition-colors focus-visible:outline-2 focus-visible:outline-slate-700 shrink-0"
        >
          <span>Informasi privasi &amp; penggunaan</span>
          <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
      </div>
    </aside>
  );
}
