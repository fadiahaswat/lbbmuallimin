import { loadGoogleIdentity } from '../../services/googleIdentity.js';
import React, { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, AlertCircle, Clock, Loader2, SearchCheck } from 'lucide-react';
import { useCompetition } from '../../context/CompetitionContext.jsx';
import logoImg from '../../assets/logo-tonti.png';
import { SITE, GOOGLE_AUTH } from '../../config.js';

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

  // Preload only on the login screen; CSS frame motion works even when iOS blocks autoplay.
  useEffect(() => {
    if (!isOpen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const motion = new Image();
    motion.src = '/lbb-splash-sprite.webp';
  }, [isOpen]);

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
      {/* An original luminous halo, inspired by the reference, using the LBB crimson/gold palette. */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden -z-10" aria-hidden="true">
        <div className="absolute inset-0" style={{background: 'linear-gradient(180deg, #0c0a0b 0%, #080809 45%, #050506 100%)'}} />
        <div
          className="absolute left-1/2 -translate-x-1/2 top-[max(2rem,6vh)]"
          style={{
            width: 'min(130vw, 1080px)',
            height: 'clamp(250px, 48vh, 480px)',
            background: 'radial-gradient(ellipse 49% 76% at 50% 86%, #080809 0 44%, #32121b 50%, #841e29 57%, #d84c43 62%, #efb361 69%, #fde5bb 73%, rgba(248,204,146,.26) 79%, transparent 88%)',
            filter: 'blur(14px)',
            maskImage: 'linear-gradient(to bottom, #000 0%, #000 56%, transparent 95%)',
            WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 56%, transparent 95%)',
            opacity: 0.94,
          }}
        />
        <div className="absolute inset-x-0 top-0 h-20 bg-linear-to-b from-[#080809] to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-[#080809] via-[#080809]/95 to-transparent" />
      </div>
      <header className="relative z-10 mx-auto w-full max-w-6xl flex items-center justify-between gap-3 px-5 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <button
          type="button"
          onClick={handleClose}
          className="min-h-11 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white/75 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 rounded-lg py-1 px-1 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Beranda
        </button>
        <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-white/55">LBB Mu’allimin {SITE.YEAR}</span>
      </header>
      <section className="relative z-10 flex-1 flex flex-col items-center justify-end px-6 sm:px-8 pt-[clamp(6.5rem,20vh,13rem)] pb-[max(2rem,env(safe-area-inset-bottom))] lg:justify-center lg:pt-24 lg:pb-12">
        <div className="w-full max-w-[400px] text-center">
          <img src={logoImg} alt="Logo LBB Mu’allimin 2027" width="80" height="80" className="mx-auto h-[72px] sm:h-20 w-auto object-contain mb-7" loading="eager" decoding="async" />
          <h1 className="text-[clamp(1.8rem,6.5vw,2.4rem)] leading-[1.12] tracking-tight font-extrabold text-white">Masuk Portal Tim</h1>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-white/70 max-w-[330px] mx-auto">
            Gunakan akun Google yang terdaftar atau diberi akses oleh panitia LBB Mu’allimin.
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

          <div className="mt-7 sm:mt-9 space-y-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="w-full min-h-[54px] px-5 rounded-full border border-white/80 bg-white text-[#080809] font-bold text-sm sm:text-base flex justify-center items-center gap-3 shadow-[0_0_24px_rgba(255,255,255,.16)] hover:bg-amber-50 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 disabled:opacity-65 disabled:cursor-wait transition-all"
            >
              {isSigningIn ? <Loader2 className="w-5 h-5 animate-spin text-slate-700" /> : (<svg className="w-5 h-5 shrink-0" aria-hidden="true" viewBox="0 0 24 24">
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
              {isSigningIn ? 'Menghubungkan Google...' : 'Masuk dengan Google'}
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                setActiveView('status_check');
              }}
              className="mx-auto min-h-11 px-3 inline-flex items-center justify-center gap-2 text-sm text-white/80 font-semibold hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 rounded-lg"
            >
              <SearchCheck className="w-4 h-4" /> Cek Status Pendaftaran <ArrowRight className="w-3.5 h-3.5 opacity-70" />
            </button>
            {registrationOpen && (
              <button type="button" onClick={() => { handleClose(); setActiveView('register'); }} className="mx-auto block min-h-11 px-3 rounded-lg text-sm font-semibold text-amber-300 hover:text-amber-100">
                Daftar Peleton Baru
              </button>
            )}
          </div>
          <div className="mt-5 pt-5 border-t border-white/10 text-xs sm:text-sm text-white/55">
            Butuh bantuan login?{' '}
            <a href="https://wa.me/6281947491505?text=Halo%20Panitia%20LBB%20Mu'allimin%202027,%20saya%20butuh%20bantuan%20login%20portal." target="_blank" rel="noopener noreferrer" className="text-white/90 font-semibold underline underline-offset-4 hover:text-amber-200">Hubungi Panitia (WA)</a>
          </div>
          <p className="mt-7 text-[10px] leading-relaxed text-white/35">© {SITE.YEAR} Madrasah Mu’allimin Muhammadiyah Yogyakarta</p>
        </div>
      </section>
    </main>
  );
}
