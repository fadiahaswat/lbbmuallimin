import React, { useState, useEffect, useLayoutEffect } from 'react';
import { SITE, NAVBAR } from './config.js';
import { CompetitionProvider, useCompetition } from './context/CompetitionContext.jsx';
import Navbar from './components/Navbar.jsx';
import MobileMenu from './components/MobileMenu.jsx';
import Hero from './components/Hero.jsx';
import Footer from './components/Footer.jsx';
import FabWhatsApp from './components/FabWhatsApp.jsx';
import StickyCta from './components/StickyCta.jsx';
import PwaInstallPrompt from './components/PwaInstallPrompt.jsx';
import AppDialogHost from './components/common/AppDialogHost.jsx';

// Dedicated Full Pages & Views (Lazy loaded for optimal initial bundle performance)
const LandingDetails = React.lazy(() => import('./components/LandingDetails.jsx'));
const RegistrationWizard = React.lazy(() => import('./components/portal/RegistrationWizard.jsx'));
const RegistrationStatusModal = React.lazy(() => import('./components/portal/RegistrationStatusModal.jsx'));
const ParticipantQRStatusView = React.lazy(() => import('./components/portal/ParticipantQRStatusView.jsx'));
const AuthModal = React.lazy(() => import('./components/auth/AuthModal.jsx'));
// Portals & Backoffice Dashboards (Lazy loaded on demand)
const ParticipantDashboard = React.lazy(() => import('./components/portal/ParticipantDashboard.jsx'));
const StaffHomeView = React.lazy(() => import('./components/admin/StaffHomeView.jsx'));
const AdminDashboard = React.lazy(() => import('./components/admin/AdminDashboard.jsx'));
const JuryScoringApp = React.lazy(() => import('./components/scoring/JuryScoringApp.jsx'));
const AnnouncementPortal = React.lazy(() => import('./components/announcement/AnnouncementPortal.jsx'));
const SuperadminPanel = React.lazy(() => import('./components/superadmin/SuperadminPanel.jsx'));

// Adapted from Simpaskor (Fase 1 - 3): Lapangan & Klasemen
const StagingDashboard = React.lazy(() => import('./components/staging/StagingDashboard.jsx'));
const LiveLeaderboard = React.lazy(() => import('./components/leaderboard/LiveLeaderboard.jsx'));
const FieldTrialView = React.lazy(() => import('./components/trial/FieldTrialView.jsx'));

// Dedicated 1-Feature 1-Menu Views (LBB Mu'allimin 2027)
const TechnicalMeetingView = React.lazy(() => import('./components/tm/TechnicalMeetingView.jsx'));
const BasecampCheckInView = React.lazy(() => import('./components/staging/BasecampCheckInView.jsx'));
const DaerahPersiapanView = React.lazy(() => import('./components/staging/DaerahPersiapanView.jsx'));
// An open tab can outlive its hashed recap bundle after a Pages release.
// Only recover while opening Rekap, never during score entry or on unrelated errors.
const recapRetryKey = 'lbb:rekap:release-retry';
const RekapNilaiView = React.lazy(async () => {
  try {
    const recap = await import('./components/recap/RekapNilaiView.jsx');
    try { sessionStorage.removeItem(recapRetryKey); } catch { /* optional storage */ }
    return recap;
  } catch (error) {
    if (!navigator.onLine || !/failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|unable to preload css/i.test(error?.message)) throw error;
    try {
      if (sessionStorage.getItem(recapRetryKey)) throw error;
      const selector = 'script[type="module"][src]';
      const current = document.querySelector(selector)?.getAttribute('src');
      const probe = new URL('index.html', document.baseURI);
      probe.searchParams.set('releaseCheck', String(Date.now()));
      const response = await fetch(probe, {cache:'no-store', signal:AbortSignal.timeout(5000)});
      if (!response.ok || response.redirected) throw error;
      const html = new DOMParser().parseFromString(await response.text(), 'text/html');
      const next = html.querySelector(selector)?.getAttribute('src');
      if (!current || !next || current === next || !/\/assets\/main-[\w-]+\.js$/.test(next)) throw error;
      sessionStorage.setItem(recapRetryKey, '1');
      window.location.reload();
      return new Promise(() => {});
    } catch { throw error; }
  }
});
const BasecampCheckOutView = React.lazy(() => import('./components/staging/BasecampCheckOutView.jsx'));

// Full SaaS Modules: RAB & Rundown
const RabFinanceView = React.lazy(() => import('./components/finance/RabFinanceView.jsx'));
const RundownView = React.lazy(() => import('./components/docs/RundownView.jsx'));
const mapRetryKey = 'lbb:peta3d:retry';
const Kampus3DPrototype = React.lazy(async () => {
  try {
    const module = await import('./components/map3d/Kampus3DPrototype.jsx');
    try { sessionStorage.removeItem(mapRetryKey); } catch { /* Penyimpanan dibatasi browser. */ }
    return module;
  } catch (error) {
    // Browser dapat menyimpan kegagalan impor sampai dokumen dimuat ulang.
    const failedDownload = /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i;
    if (!failedDownload.test(error.message) || !navigator.onLine) throw error;
    const url = new URL(window.location.href);
    if (url.searchParams.get('view') !== 'peta3d' && url.pathname.replace(/\/+$/, '') !== '/peta-3d') throw error;
    try {
      if (sessionStorage.getItem(mapRetryKey)) throw error;
      sessionStorage.setItem(mapRetryKey, '1');
    } catch {
      // Tanpa penanda lintas pemuatan, serahkan ke ErrorBoundary agar tidak berulang.
      throw error;
    }
    window.location.reload();
    return new Promise(() => {});
  }
});

function ViewLoader() {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
      <div className="w-10 h-10 border-3 border-yellow-400/30 border-t-yellow-400 rounded-full animate-spin mb-4" />
      <p className="text-slate-400 font-mono text-xs tracking-widest uppercase">Memuat Tampilan...</p>
    </div>
  );
}

function RequireLogin() {
  const { setActiveView } = useCompetition();
  useEffect(() => {
    setActiveView('auth');
  }, [setActiveView]);
  return <ViewLoader />;
}

const HERO_THEME_COLOR = '#0d060e';
const SCROLLED_THEME_COLOR = '#ffffff';
const PORTAL_THEME_COLOR = '#0d1421';
const PORTAL_VIEWS = new Set(['peserta_dashboard', 'staff_home', 'admin', 'juri', 'superadmin', 'staging', 'live_leaderboard', 'tm', 'checkin', 'dp', 'rekap_nilai', 'checkout', 'rab']);

function MainApp() {
  const { activeView, setActiveView, currentUser, canAccessStage } = useCompetition();
  const effectiveRole = currentUser?.role || 'publik';
  const canView = stage => Boolean(currentUser) && canAccessStage(stage, effectiveRole);
  const isStaffMember = ['superadmin', 'admin', 'checkin', 'dp', 'staging', 'juri', 'penginput', 'verifikator', 'finalisator'].includes(effectiveRole);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showStickyCta, setShowStickyCta] = useState(false);
  const [isPeta3DOpen, setIsPeta3DOpen] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('view') === 'peta3d' || window.location.pathname.replace(/\/+$/, '') === '/peta-3d';
    } catch {
      return false;
    }
  });

  const handleOpenPeta3D = () => {
    setIsPeta3DOpen(true);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'peta3d');
      window.history.pushState({}, '', url.pathname + url.search);
    } catch {}
  };

  useEffect(() => {
    const onPopState = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        setIsPeta3DOpen(
          params.get('view') === 'peta3d' || window.location.pathname.replace(/\/+$/, '') === '/peta-3d'
        );
      } catch {
        setIsPeta3DOpen(false);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [scannedRegCode, setScannedRegCode] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('reg') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    // Set Document Title & Description
    document.title = SITE.TITLE;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', SITE.DESCRIPTION);
    }

    // Check if URL has ?reg=
    const params = new URLSearchParams(window.location.search);
    const regParam = params.get('reg');
    if (regParam) {
      setScannedRegCode(regParam);
    }

    let ticking = false;
    function handleScroll() {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setShowStickyCta(window.scrollY > NAVBAR.STICKY_CTA_THRESHOLD);
          ticking = false;
        });
        ticking = true;
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    setShowStickyCta(window.scrollY > NAVBAR.STICKY_CTA_THRESHOLD);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Sync installed PWA title bar and browser status bar with the visible header.
  useLayoutEffect(() => {
    let lastColor = null;
    let ticking = false;
    let settleTimer = null;
    let scrollFrame = null;

    const writeThemeMeta = (color) => {
      // iOS Safari reliably re-tints the top bar when replacing the <meta> node rather than mutating content in-place
      document.querySelectorAll('meta[name="theme-color"]').forEach((el) => el.remove());
      const metaTheme = document.createElement('meta');
      metaTheme.setAttribute('name', 'theme-color');
      metaTheme.setAttribute('content', color);
      document.head.appendChild(metaTheme);
      // Keep portal overscroll light; only the native title bar should match the header.
      const backgroundColor = color === PORTAL_THEME_COLOR ? SCROLLED_THEME_COLOR : color;
      document.documentElement.style.backgroundColor = backgroundColor;
      document.body.style.backgroundColor = backgroundColor;
    };

    const applyThemeColor = (color, force = false) => {
      if (!force && color === lastColor) return;
      lastColor = color;
      writeThemeMeta(color);
    };

    // Match the login canvas even while the lazy route is still loading.
    if (activeView === 'auth' && !isPeta3DOpen && !scannedRegCode) {
      applyThemeColor('#080809');
      return;
    }

    const isLanding = !isPeta3DOpen && !scannedRegCode && activeView === 'landing';
    if (!isLanding) {
      const root = document.getElementById('root');
      const syncHeaderColor = () => {
        const header = root?.querySelector('header[data-pwa-theme-color]');
        const fallbackColor = !isPeta3DOpen && !scannedRegCode && PORTAL_VIEWS.has(activeView)
          ? PORTAL_THEME_COLOR : SCROLLED_THEME_COLOR;
        applyThemeColor(header?.getAttribute('data-pwa-theme-color') || fallbackColor);
      };
      syncHeaderColor();
      // The actual header may appear after a lazy route is loaded or change with a theme toggle.
      const observer = new MutationObserver(syncHeaderColor);
      if (root) observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-pwa-theme-color'] });
      return () => observer.disconnect();
    }

    const updateThemeForScroll = (force = false) => {
      const isAtHeroTop = window.scrollY <= NAVBAR.SCROLL_SOLID_THRESHOLD;
      const targetColor = isAtHeroTop ? HERO_THEME_COLOR : SCROLLED_THEME_COLOR;
      const changed = targetColor !== lastColor;
      applyThemeColor(targetColor, force);

      // Re-sync after Navbar's 300ms fade-out so iOS Safari doesn't stay locked on the white navbar sample
      if (changed && isAtHeroTop) {
        if (settleTimer) clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
          if (window.scrollY <= NAVBAR.SCROLL_SOLID_THRESHOLD) {
            writeThemeMeta(HERO_THEME_COLOR);
          }
        }, 340);
      }
    };

    const onScroll = () => {
      if (!ticking) {
        scrollFrame = window.requestAnimationFrame(() => {
          updateThemeForScroll(false);
          ticking = false;
        });
        ticking = true;
      }
    };

    const onScrollSettled = () => {
      if (window.scrollY <= NAVBAR.SCROLL_SOLID_THRESHOLD) {
        updateThemeForScroll(true);
      }
    };

    updateThemeForScroll(true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scrollend', onScrollSettled, { passive: true });
    window.addEventListener('touchend', onScrollSettled, { passive: true });
    return () => {
      if (settleTimer) clearTimeout(settleTimer);
      if (scrollFrame !== null) window.cancelAnimationFrame(scrollFrame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('scrollend', onScrollSettled);
      window.removeEventListener('touchend', onScrollSettled);
    };
  }, [activeView, scannedRegCode, isPeta3DOpen]);

  useEffect(() => {
    const robots = document.querySelector('meta[name="robots"]');
    if (robots) {
      robots.setAttribute('content', !isPeta3DOpen && !scannedRegCode && activeView === 'landing' && !currentUser
        ? 'index, follow' : 'noindex, nofollow');
    }
  }, [activeView, currentUser, isPeta3DOpen, scannedRegCode]);

  const handleCloseScannedQR = () => {
    setScannedRegCode('');
    // Remove query parameter without reload
    const url = new URL(window.location.href);
    url.searchParams.delete('reg');
    window.history.replaceState({}, '', url.pathname);
  };

  return (
    <div className={`min-h-screen ${!scannedRegCode && activeView === 'landing' ? 'bg-transparent' : 'bg-white'} text-slate-900 selection:bg-red-200 font-sans`}>
      {/* Render Scanner View if URL has ?reg= */}
      {scannedRegCode && (
        <React.Suspense fallback={<ViewLoader />}>
          <ParticipantQRStatusView
            regCode={scannedRegCode}
            onBack={handleCloseScannedQR}
          />
        </React.Suspense>
      )}

      {/* 0. Standalone Prototype: Peta 3D Kampus Terpadu Mu'allimin (?view=peta3d atau /peta-3d) */}
      {isPeta3DOpen && (
        <React.Suspense fallback={<ViewLoader />}>
          <Kampus3DPrototype
            onBack={() => {
              setIsPeta3DOpen(false);
              try {
                const url = new URL(window.location.href);
                url.searchParams.delete('view');
                if (url.pathname.replace(/\/+$/, '') === '/peta-3d') {
                  url.pathname = '/';
                }
                window.history.replaceState({}, '', url.toString());
              } catch {
                // ignore
              }
              setActiveView('landing');
            }}
          />
        </React.Suspense>
      )}

      {/* 1. Public Landing Page */}
      {!isPeta3DOpen && !scannedRegCode && activeView === 'landing' && (
        <>
          <Navbar onOpenMobileMenu={() => setIsMobileMenuOpen(true)} />
          <MobileMenu isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

          <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-white focus:text-slate-950 focus:p-3 focus:rounded-lg">
            Langsung ke konten utama
          </a>
          <main id="main-content" tabIndex={-1}>
            <Hero />
            <React.Suspense fallback={<div role="status" className="bg-slate-950 py-16 px-4 text-white">
                <div aria-hidden="true" className="max-w-5xl mx-auto motion-safe:animate-pulse">
                  <div className="h-8 max-w-64 bg-white/10 rounded-lg mx-auto mb-8" />
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="h-24 bg-white/10 rounded-xl" />
                    <div className="h-24 bg-white/10 rounded-xl" />
                  </div>
                </div>
                <p className="mt-6 text-center text-sm text-slate-300">Memuat informasi lomba…</p>
              </div>}>
              <LandingDetails onOpenPeta3D={handleOpenPeta3D} />
            </React.Suspense>
          </main>
          <Footer />
          <FabWhatsApp isShiftedUp={showStickyCta} />
          <StickyCta isVisible={showStickyCta} />
        </>
      )}

      {/* 2. Secondary Full Pages & Backoffice (Lazy-Loaded in Suspense) */}
      {!isPeta3DOpen && !scannedRegCode && (
        <React.Suspense fallback={<ViewLoader />}>
          {activeView === 'register' && <RegistrationWizard />}
          {activeView === 'status_check' && <RegistrationStatusModal />}
          {activeView === 'auth' && <AuthModal />}
          {activeView === 'peserta_dashboard' && (effectiveRole === 'peserta' ? <ParticipantDashboard /> : <RequireLogin />)}
          {activeView === 'staff_home' && (isStaffMember ? <StaffHomeView /> : <RequireLogin />)}
          {activeView === 'admin' && (canView('pendaftaran') ? <AdminDashboard /> : <RequireLogin />)}
          {activeView === 'juri' && (canView('penjurian') ? <JuryScoringApp /> : <RequireLogin />)}
          {activeView === 'superadmin' && (canView('superadmin') ? <SuperadminPanel /> : <RequireLogin />)}
          {activeView === 'announcement' && <AnnouncementPortal />}
          {activeView === 'staging' && (isStaffMember && (canView('dp') || canView('checkin')) ? <StagingDashboard /> : <RequireLogin />)}
          {activeView === 'live_leaderboard' && <LiveLeaderboard />}
          {activeView === 'field_trial' && <FieldTrialView />}
          {activeView === 'tm' && (canView('tm') ? <TechnicalMeetingView /> : <RequireLogin />)}
          {activeView === 'checkin' && (canView('checkin') ? <BasecampCheckInView /> : <RequireLogin />)}
          {activeView === 'dp' && (canView('dp') ? <DaerahPersiapanView /> : <RequireLogin />)}
          {activeView === 'rekap_nilai' && (canView('rekap_nilai') ? <RekapNilaiView /> : <RequireLogin />)}
          {activeView === 'checkout' && (canView('checkout') ? <BasecampCheckOutView /> : <RequireLogin />)}
          {activeView === 'rab' && (canView('rab') ? <RabFinanceView /> : <RequireLogin />)}
          {activeView === 'rundown' && <RundownView />}
        </React.Suspense>
      )}

      {/* Progressive Web App (PWA) Install & Update Banner */}
      <PwaInstallPrompt />
    </div>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleCopyError = () => {
    const errorDetails = `[LBB MU'ALLIMIN - LAPORAN ERROR]\nWaktu: ${new Date().toLocaleString('id-ID')}\nURL: ${window.location.href}\nError: ${this.state.error?.toString() || 'Unknown Error'}\nStack: ${this.state.error?.stack || '-'}\nComponent: ${this.state.errorInfo?.componentStack || '-'}`;
    navigator.clipboard.writeText(errorDetails).then(() => {
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2500);
    });
  };

  handleSendWhatsApp = () => {
    const errorMsg = this.state.error?.message || this.state.error?.toString() || 'Unknown Error';
    const componentTrace = (this.state.errorInfo?.componentStack || '').trim().split('\n')[0] || '-';
    const text = `Halo Tim IT LBB Mu'allimin, aplikasi mengalami error:\n\n*Error:* ${errorMsg}\n*Halaman:* ${window.location.href}\n*Komponen:* ${componentTrace}\n*Waktu:* ${new Date().toLocaleString('id-ID')}\n\nMohon bantuannya, terima kasih.`;
    const waUrl = `https://wa.me/6285339213109?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  };

  render() {
    if (this.state.hasError) {
      const errorMsg = this.state.error?.message || this.state.error?.toString() || 'Terjadi kesalahan sistem';

      return (
        <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4 sm:p-6 text-center">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl text-left">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-red-500/20 border border-red-500/30 text-red-400 flex items-center justify-center font-black text-xl shrink-0">
                !
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight">Terjadi Gangguan Sistem</h2>
                <p className="text-xs text-slate-400">Aplikasi mendeteksi error tak terduga.</p>
              </div>
            </div>

            {/* Kotak Detail Error */}
            <div className="bg-slate-950/80 border border-red-900/40 rounded-2xl p-4 text-xs font-mono text-red-300 overflow-x-auto max-h-40 break-all select-all">
              <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Pesan Error:</div>
              <p className="font-semibold text-red-400">{errorMsg}</p>
              {this.state.error?.stack && (
                <p className="text-[11px] text-slate-500 mt-2 font-mono whitespace-pre-wrap line-clamp-3">
                  {this.state.error.stack}
                </p>
              )}
            </div>

            {/* Tombol Aksi */}
            <div className="space-y-2.5 pt-2">
              <div className="flex flex-row items-center gap-2.5">
                {/* Tombol Salin Error */}
                <button
                  type="button"
                  onClick={this.handleCopyError}
                  className="flex-1 py-3 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center text-center cursor-pointer active:scale-95"
                >
                  <span>{this.state.copied ? 'Berhasil Disalin' : 'Salin Pesan Error'}</span>
                </button>

                {/* Tombol Kirim ke WhatsApp IT */}
                <button
                  type="button"
                  onClick={this.handleSendWhatsApp}
                  className="flex-1 py-3 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-950 transition-all flex items-center justify-center text-center cursor-pointer active:scale-95"
                >
                  <span>Lapor WA Tim IT</span>
                </button>
              </div>

              {/* Tombol Muat Ulang */}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full py-3 bg-linear-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer active:scale-95"
              >
                Muat Ulang Halaman
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <CompetitionProvider>
        <MainApp />
        <AppDialogHost />
      </CompetitionProvider>
    </ErrorBoundary>
  );
}
