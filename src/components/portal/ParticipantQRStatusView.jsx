import React, { useEffect, useState } from 'react';
import { GlassButton } from '@/components/liquid-glass';
import {
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ShieldCheck,
  MessageCircle,
  Download,
  AlertCircle
} from 'lucide-react';
import { useCompetition } from '../../context/CompetitionContext.jsx';
import logoTonti from '../../assets/logo-tonti.png';
import titleLogoImg from '../../assets/title-logo.png';
import { generateParticipantQRCode, downloadDataUrl, OFFICIAL_BASE_URL } from '../../utils/qrGenerator.js';

import { useRegistrationStatus } from './useRegistrationStatus.js';

export default function ParticipantQRStatusView({ regCode, onBack }) {
  const { currentUser, currentTeam, openAuthModal, navigateTo } = useCompetition();
  const { team, status, retry } = useRegistrationStatus(regCode.trim().toUpperCase());
  const [qrDataUrl, setQrDataUrl] = useState(null);

  useEffect(() => {
    if (!team) return;
    let active = true;
    setQrDataUrl(null);
    const url = OFFICIAL_BASE_URL + '/?reg=' + encodeURIComponent(team.regCode);
    generateParticipantQRCode(url, { size: 600 })
      .then(data => { if (active) setQrDataUrl(data); })
      .catch(() => { if (active) setQrDataUrl(''); });
    return () => { active = false; };
  }, [team]);

  if (!team) {
    const loading = status === 'loading';
    const messages = {
      loading: ['Memeriksa kode pendaftaran', 'Mohon tunggu sebentar.'],
      invalid: ['Format kode tidak valid', 'Pindai ulang QR pada bukti pendaftaran.'],
      missing: ['Kode pendaftaran tidak ditemukan', 'Periksa kode pada bukti pendaftaran. Jika baru mendaftar, tunggu sebentar lalu periksa ulang.'],
      error: ['Status belum dapat diperiksa', 'Tidak dapat terhubung ke layanan pendaftaran. Periksa koneksi internet dan coba lagi.'],
    };
    const [title, description] = messages[status];
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 text-center space-y-5">
          <div role="status">
            {loading ? <Clock className="w-7 h-7 text-amber-400 mx-auto animate-spin" /> : <AlertCircle className="w-7 h-7 text-amber-400 mx-auto" />}
            <h2 className="text-xl font-black uppercase mt-3">{title}</h2>
            {status !== 'invalid' && <p className="font-mono text-amber-400 mt-2">{regCode}</p>}
            <p className="text-sm text-slate-300 mt-2">{description}</p>
          </div>
          {!loading && status !== 'invalid' && (
            <GlassButton type="button" material="tinted" onClick={retry} className="w-full bg-amber-400 text-slate-950 font-black">
              Periksa ulang
            </GlassButton>
          )}
          <GlassButton type="button" material="tinted" onClick={onBack} className="w-full bg-slate-800 text-slate-200">
            Kembali ke Beranda
          </GlassButton>
        </div>
      </div>
    );
  }

  const isApproved = ['registered', 'verified', 'drawn', 'approved'].includes(team.status);
  const isPending = team.status === 'pending' || !team.status;
  const isRejected = team.status === 'rejected';
  const handleEnterPortal = () => {
    onBack();
    if (currentUser?.role === 'peserta' && currentTeam?.regCode === team.regCode) {
      navigateTo('peserta_dashboard');
    } else {
      openAuthModal('login');
    }
  };

  const handleDownloadQR = () => {
    if (!qrDataUrl) return;
    downloadDataUrl(qrDataUrl, `QR-${team.regCode}-${team.schoolName.replace(/\s+/g, '_')}.png`);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 selection:bg-red-500 selection:text-white relative">
      {/* Glow Effects */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-red-950/40 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-xl w-full bg-slate-950/90 border border-slate-800 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-2xl relative z-10 space-y-6 text-center animate-in zoom-in-95 duration-200">
        
        {/* Header logos */}
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-2.5 text-left">
            <img src={logoTonti} alt="Logo Tonti" className="h-8 w-auto object-contain" />
            <img src={titleLogoImg} alt="LBB Mu'allimin 2027" className="h-7 w-auto object-contain hidden sm:block" />
          </div>
          <span className="text-[10px] font-mono uppercase bg-slate-800 text-slate-300 px-2.5 py-1 rounded-md border border-slate-700">
            Status Pendaftaran
          </span>
        </div>

        {/* Status Badge & Title */}
        <div className="space-y-2">
          {isApproved && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Pendaftaran Telah Di-ACC Panitia</span>
            </div>
          )}

          {isPending && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Menunggu ACC / Verifikasi Panitia</span>
            </div>
          )}

          {isRejected && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-red-500/10 border border-red-500/20 text-red-400">
              <XCircle className="w-4 h-4 text-red-400" />
              <span>Pendaftaran Ditolak</span>
            </div>
          )}

          <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
            {team.schoolName}
          </h2>
          <p className="text-xs text-slate-400">
            {team.teamType && team.teamType + ' • '}Jenjang {team.jenjang} • Kode: <span className="font-mono font-bold text-amber-400">{team.regCode}</span>
          </p>
        </div>

        {/* QR Code Container */}
        <div className="bg-white p-4 rounded-2xl max-w-[260px] mx-auto shadow-xl border border-slate-700 flex flex-col items-center justify-center">
          {qrDataUrl === null ? (
            <div className="w-48 h-48 flex items-center justify-center text-slate-400 text-xs font-mono">
              Membuat QR...
            </div>
          ) : !qrDataUrl ? <span className="text-slate-800">QR gagal dibuat.</span> : (
            <img
              src={qrDataUrl}
              alt={`QR Code ${team.regCode}`}
              className="w-52 h-52 object-contain"
            />
          )}
          <span className="text-[10px] font-mono text-slate-500 mt-2 font-bold uppercase tracking-wider">
            {team.regCode}
          </span>
        </div>

        {/* Status Content Description */}
        {isApproved ? (
          <div className="p-4 bg-emerald-950/30 border border-emerald-500/30 rounded-2xl text-left space-y-2 text-xs">
            <p className="font-bold text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Status: Verifikasi Administrasi Lolos (ACC)</span>
            </p>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              Buka portal peserta untuk memeriksa kelengkapan berkas dan tahap verifikasi berikutnya.
            </p>
          </div>
        ) : isPending ? (
          <div className="p-4 bg-amber-950/30 border border-amber-500/30 rounded-2xl text-left space-y-2 text-xs">
            <p className="font-bold text-amber-300 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Status: Sedang Ditinjau Sekretariat</span>
            </p>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              Pendaftaran Anda sudah masuk antrean verifikasi panitia. Portal peserta akan aktif secara otomatis setelah berkas pendaftaran dan bukti administrasi disetujui (ACC) oleh admin.
            </p>
            <div className="pt-2 border-t border-amber-500/20 flex items-center justify-between text-[11px]">
              <span className="text-amber-200/80">Butuh konfirmasi cepat?</span>
              <a
                href={`https://wa.me/6281947491505?text=${encodeURIComponent(
                  `Halo Admin LBB Mu'allimin, saya mengecek status pendaftaran kode *${team.regCode}* atas nama *${team.schoolName}*. Mohon bantuan verifikasi. Terima kasih!`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 font-bold hover:underline inline-flex items-center gap-1"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Hubungi WA Panitia</span>
              </a>
            </div>
          </div>
        ) : (
          <div className="p-4 bg-red-950/30 border border-red-500/30 rounded-2xl text-left space-y-2 text-xs">
            <p className="font-bold text-red-300 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-red-400" />
              <span>{isRejected ? 'Pendaftaran ditolak' : 'Pendaftaran memerlukan perbaikan'}</span>
            </p>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              Silakan hubungi Sekretariat Panitia untuk melakukan verifikasi ulang.
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-3 pt-2">
          {isApproved ? (
            <GlassButton
              type="button"
              size="lg"
              material="tinted"
              onClick={handleEnterPortal}
              className="w-full bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider"
              icon={<ArrowRight className="w-4 h-4" />}
            >
              Masuk ke Portal Peserta
            </GlassButton>
          ) : (
            <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-400 flex items-center justify-center gap-2 font-mono">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Portal terkunci hingga di-ACC oleh panitia</span>
            </div>
          )}

          <div className="flex gap-2">
            <GlassButton
              type="button"
              size="md"
              material="tinted"
              onClick={handleDownloadQR}
              disabled={!qrDataUrl}
              className="flex-1 bg-slate-800 text-slate-200 font-bold text-xs uppercase tracking-wider"
              icon={<Download className="w-4 h-4 text-amber-400" />}
              iconPosition="start"
            >
              Unduh QR Code
            </GlassButton>

            <GlassButton
              type="button"
              size="md"
              material="tinted"
              onClick={onBack}
              className="bg-slate-900 text-slate-300 font-bold text-xs uppercase tracking-wider"
            >
              Tutup
            </GlassButton>
          </div>
        </div>

      </div>
    </div>
  );
}
