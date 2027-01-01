import { GlassButton } from '../liquid-glass/glass-button';
import promosi from '../../assets/logo-muallimin-white-small.webp';
import sekolah from '../../assets/sekolah-pemimpin-bangsa.webp';
import { loadGoogleIdentity } from '../../services/googleIdentity.js';
import React, { useState, useEffect } from 'react';
import { ArrowLeft, MessageCircle, AlertCircle, Clock, Loader2, SearchCheck } from 'lucide-react';
import { useCompetition } from '../../context/CompetitionContext.jsx';
import logoImg from '../../assets/logo-tonti.png';
import { GOOGLE_AUTH } from '../../config.js';

export default function AuthModal() {
  const {
    authModal,
    closeAuthModal,
    loginUser,
    goBack,
    activeView,
    setActiveView,
    settings,
  } = useCompetition();

  useEffect(loadGoogleIdentity, []);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [errorType, setErrorType] = useState('');

  const isOpen = activeView === 'auth' || Boolean(authModal?.isOpen);

  const clientId = GOOGLE_AUTH.CLIENT_ID;

  const handleClose = () => {
    if (closeAuthModal) {
      closeAuthModal();
    } else {
      goBack();
    }
  };

  // Google OAuth 2.0 Flow
  const handleGoogleSignIn = () => {
    setLoginError('');
    setErrorType('');

    if (!window.google?.accounts?.oauth2) {
      loadGoogleIdentity();
      setLoginError('Sedang menghubungkan ke server Google, silakan tunggu beberapa detik dan coba lagi.');
      return;
    }

    setIsSigningIn(true);

    try {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile openid',
        error_callback: () => { setIsSigningIn(false); setLoginError('Jendela Google ditutup atau diblokir. Coba lagi.'); },
        callback: async (tokenResponse) => {
          if (tokenResponse.error) {
            setIsSigningIn(false);
            if (tokenResponse.error !== 'popup_closed_by_user') {
              setLoginError(`Google Sign-In gagal: ${tokenResponse.error_description || tokenResponse.error}`);
            }
            return;
          }

          let googleProfile;
          try {
            const userInfoResponse = await fetch(`https://www.googleapis.com/oauth2/v3/userinfo?_t=${Date.now()}`, {
              cache: 'no-store',
              headers: {
                Authorization: `Bearer ${tokenResponse.access_token}`,
              },
            });

            if (!userInfoResponse.ok) {
              throw new Error(`HTTP ${userInfoResponse.status}`);
            }

            googleProfile = await userInfoResponse.json();
          } catch (apiErr) {
            setIsSigningIn(false);
            console.error('[AuthModal] Gagal mengambil profil Google:', apiErr);
            setLoginError('Gagal mengambil data profil dari server Google. Pastikan koneksi internet stabil atau nonaktifkan ad-blocker.');
            return;
          }

          if (!googleProfile?.email) {
            setIsSigningIn(false);
            setLoginError('Tidak dapat membaca alamat email dari akun Google Anda.');
            return;
          }

          try {
            const cleanEmail = googleProfile.email.toLowerCase();
            const resLogin = await loginUser(cleanEmail, googleProfile.name, googleProfile.picture, tokenResponse.access_token);
            setIsSigningIn(false);

            if (!resLogin?.success) {
              setLoginError(resLogin?.message || 'Email Google Anda belum terdaftar atau belum di-ACC oleh Admin.');
              setErrorType(resLogin?.error || 'unknown');
            }
          } catch (loginErr) {
            setIsSigningIn(false);
            console.error('[AuthModal] Gagal memproses login user:', loginErr);
            setLoginError('Terjadi kendala saat memproses verifikasi tim: ' + (loginErr?.message || 'Gagal verifikasi data.'));
          }
        },
      });

      client.requestAccessToken({ prompt: 'select_account' });
    } catch (err) {
      setIsSigningIn(false);
      setLoginError('Gagal membuka popup Google: ' + err.message);
    }
  };

  if (!isOpen) return null;

  const registrationOpen = settings?.registrationOpen !== false;

  return (
    <main className="relative isolate min-h-screen supports-[height:100svh]:min-h-svh flex flex-col bg-[#080809] text-white overflow-x-hidden font-sans">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: 'radial-gradient(ellipse 440px 330px at 50% 38%, #281017 0%, transparent 100%)' }}
      />
      <header className="relative z-10 mx-auto w-full max-w-6xl flex items-center justify-between gap-3 px-5 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <button
          type="button"
          onClick={handleClose}
          className="min-h-11 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white/75 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 rounded-lg py-1 px-1 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Beranda
        </button>
      </header>
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 pt-6 pb-16 sm:pb-24">
        <div className="w-full max-w-[360px] text-center relative isolate">
          <div aria-hidden="true" className="pointer-events-none absolute -z-10 left-1/2 -translate-x-1/2 -top-16 h-[205px] w-[min(126vw,720px)]"
            style={{
              background: 'radial-gradient(ellipse 49% 100% at 50% 98%, transparent 53%, #871d2d70 67%, #e15348a6 74%, #ffcb80cc 78%, #ffcd8230 81%, transparent 91%)',
              filter: 'blur(7px)',
              maskImage: 'linear-gradient(black 30%, transparent 95%)',
              WebkitMaskImage: 'linear-gradient(black 30%, transparent 95%)',
            }}
          />
          <img src={logoImg} alt="Logo LBB Mu’allimin 2027" width="80" height="80" className="mx-auto h-16 sm:h-[76px] w-auto object-contain mb-5" loading="eager" decoding="async" />
          <h1 className="text-[clamp(1.65rem,6.5vw,2.1rem)] leading-[1.12] tracking-tight font-extrabold text-white">Masuk Portal Tim</h1>
          <p className="mt-2 text-sm leading-relaxed text-white/70 max-w-[340px] text-balance mx-auto">
            Pilih akun Google yang digunakan saat mendaftar atau yang diberi akses oleh panitia.
          </p>

          {loginError && (
            <div role="alert" className={`mt-5 rounded-xl border p-3.5 text-sm text-left leading-relaxed flex gap-2.5 ${errorType === 'pending_approval' ? 'border-amber-400/35 bg-amber-950/50 text-amber-100' : 'border-red-500/40 bg-red-950/50 text-rose-100'}`}>
              {errorType === 'pending_approval' ? <Clock className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
              <div>
                <p className="font-bold">{errorType === 'pending_approval' ? 'Menunggu Persetujuan Admin' : 'Tidak Dapat Masuk'}</p>
                <p className="mt-1 text-xs">{loginError}</p>
              </div>
            </div>
          )}

          <div className="mt-6 space-y-2">
            <GlassButton
              type="button"
              size="lg"
              material="tinted"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="w-full min-h-[54px] bg-white/15 text-white font-bold text-sm sm:text-base focus-visible:ring-amber-300 disabled:cursor-wait"
              iconPosition="start"
              icon={isSigningIn ? <Loader2 className="w-5 h-5 animate-spin text-white" /> : (<svg className="w-5 h-5 shrink-0" aria-hidden="true" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>)}
            >
              {isSigningIn ? 'Menghubungkan Google...' : 'Masuk dengan Google'}
            </GlassButton>

            <div className="flex items-center justify-center gap-4">
              <button type="button" onClick={() => { handleClose(); setActiveView('status_check'); }}
                title="Cek Status Pendaftaran" aria-label="Cek Status Pendaftaran"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs text-white/75 hover:text-white focus-visible:outline-amber-300">
                <SearchCheck className="size-4" /> Cek status
              </button>
              <a href="https://wa.me/6281947491505?text=Halo%20Panitia%20LBB%20Mu'allimin%202027,%20saya%20butuh%20bantuan%20login%20portal." target="_blank" rel="noopener noreferrer"
                title="Hubungi Panitia (WA)" aria-label="Hubungi Panitia (WA)"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs text-white/75 hover:text-white focus-visible:outline-amber-300">
                <MessageCircle className="size-4" /> WhatsApp
              </a>
            </div>
            {registrationOpen && (
              <button type="button" onClick={() => { handleClose(); setActiveView('register'); }} className="mx-auto block min-h-11 px-3 rounded-lg text-sm font-semibold text-amber-300 hover:text-amber-100">
                Daftar Peleton Baru
              </button>
            )}
          </div>
        </div>
      </section>
      <footer className="flex shrink-0 items-center justify-center gap-3 opacity-50 pt-1 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
            <img src={promosi} alt="Madrasah Mu'allimin Muhammadiyah Yogyakarta" className="h-[22px] w-auto" />
            <img src={sekolah} alt="Sekolah Pemimpin Bangsa" className="h-8 w-auto brightness-0 invert" />
      </footer>
    </main>
  );
}
