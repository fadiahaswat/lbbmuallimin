import React from 'react';

export default function PrivacyReminder() {
  return (
    <aside className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">
      Pastikan izin orang tua atau wali sebelum memasukkan data atau foto peserta di bawah umur. Unggah hanya data yang diperlukan untuk lomba.
      {' '}<a href="/informasi-data.html" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-slate-700">
        Informasi privasi &amp; penggunaan (tab baru)
      </a>
    </aside>
  );
}
