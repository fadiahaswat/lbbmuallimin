import React, { useState, useEffect } from 'react';
import { ArrowRight, Download, Calendar, ChevronDown } from 'lucide-react';
import { EVENT, DOWNLOADS } from '../config.js';
import { useCompetition } from '../context/CompetitionContext.jsx';
import logoImg from '../assets/logo-tonti-small.webp';
import logoTonti from '../assets/logo-tonti-muallimin-small.webp';
import logoMuallimin from '../assets/logo-muallimin-white-small.webp';
import titleLogo from '../assets/title-logo.png';
import titleLogoMobile from '../assets/logo-title-tabmobile.png';
import { GlassButton } from '@/components/liquid-glass';

const CADET_FIGURES = [
  {
    src: '/fotoslide/1.webp',
    fallback: '/fotoslide/1.png',
    title: "Paskibra Mu'allimin 1",
    isLandscape: true,
  },
  {
    src: '/fotoslide/2.webp',
    fallback: '/fotoslide/2.png',
    title: "Paskibra Mu'allimin 2",
    isLandscape: false,
  },
  {
    src: '/fotoslide/3.webp',
    fallback: '/fotoslide/3.png',
    title: "Paskibra Mu'allimin 3",
    isLandscape: false,
  },
  {
    src: '/fotoslide/4.webp',
    fallback: '/fotoslide/4.png',
    title: "Paskibra Mu'allimin 4",
    isLandscape: true,
  },
  {
    src: '/fotoslide/5.webp',
    fallback: '/fotoslide/5.png',
    title: "Paskibra Mu'allimin 5",
    isLandscape: false,
  },
];

const INDONESIAN_MONTHS = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];

export function getCompetitionStartMs(dateLabel, timeRange) {
  const dateMatch = String(dateLabel || '').match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  const timeMatch = String(timeRange || '').match(/(\d{1,2})[.:](\d{2})/);
  const day = dateMatch ? Number(dateMatch[1]) : 24;
  const month = dateMatch ? INDONESIAN_MONTHS.indexOf(dateMatch[2].toLowerCase()) : 0;
  const year = dateMatch ? Number(dateMatch[3]) : 2027;
  const hour = timeMatch ? Number(timeMatch[1]) : 6;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;
  if (month < 0 || day < 1 || day > 31 || hour > 23 || minute > 59) return Date.parse('2027-01-24T06:00:00+07:00');
  return Date.UTC(year, month, day, hour - 7, minute);
}

function EventDayCountdown({ dateLabel, timeRange }) {
  const target = getCompetitionStartMs(dateLabel, timeRange);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [target]);

  const seconds = Math.max(0, Math.floor((target - now) / 1000));
  const items = [
    { value: Math.floor(seconds / 86400), label: 'Hari' },
    { value: Math.floor(seconds % 86400 / 3600), label: 'Jam' },
    { value: Math.floor(seconds % 3600 / 60), label: 'Menit' },
    { value: seconds % 60, label: 'Detik' }
  ];
  return (
    <div className="w-full max-w-lg pt-4 border-t border-white/10 text-center lg:text-left" aria-label="Hitung mundur menuju hari-H lomba">
      <p className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.18em] text-amber-300 mb-3">{seconds ? 'Menuju Hari-H Lomba' : 'Hari-H Lomba'}</p>
      <div className="grid grid-cols-4 max-w-sm mx-auto lg:ml-0 text-center rounded-2xl bg-slate-950/30 border border-white/10 py-3 divide-x divide-white/10">
        {items.map(({ value, label }) => (
          <div key={label} className="min-w-0 px-1">
            <span className="block tabular-nums font-mono text-2xl sm:text-3xl font-black leading-none text-white">{String(value).padStart(2, '0')}</span>
            <span className="mt-1.5 block text-[10px] sm:text-xs text-slate-300">{label}</span>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-white/55 mt-2">{dateLabel || 'Ahad, 24 Januari 2027'} · Sedayu, Bantul</p>
    </div>
  );
}

export default function Hero() {
  const { openModal, settings, canAccessRegistration } = useCompetition();
  const registrationClosed = settings?.registrationOpen === false;
  const [activeCadetIndex, setActiveCadetIndex] = useState(0);
  const [scheduleIndex, setScheduleIndex] = useState(0);
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return false;
  });

  const availableCadets = isDesktop
    ? CADET_FIGURES.filter(c => !c.isLandscape)
    : CADET_FIGURES;

  const regRangeText = settings?.eventDates?.registrationRangeText || EVENT.REGISTRATION_RANGE;
  const compDateText = settings?.eventDates?.competitionDate || EVENT.COMPETITION_DATE;
  const tmDateText =
    settings?.eventDates?.technicalMeetingFullDate ||
    settings?.eventDates?.technicalMeetingDate ||
    EVENT.TECHNICAL_MEETING_FULL_DATE ||
    EVENT.TECHNICAL_MEETING_DATE;
  const trialDateText =
    settings?.eventDates?.fieldTrialFullDate ||
    settings?.eventDates?.fieldTrialDate ||
    EVENT.FIELD_TRIAL_FULL_DATE ||
    EVENT.FIELD_TRIAL_DATE;

  const schedules = [
    { label: 'Hari-H Lomba', date: compDateText },
    { label: 'Pendaftaran', date: registrationClosed ? 'Ditutup' : regRangeText },
    { label: 'TM Peserta', date: tmDateText },
    { label: 'Uji Coba', date: trialDateText },
  ];

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', handleResize, { passive: true });

    const timer = navigator.connection?.saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? null : setInterval(() => {
      if (document.hidden || window.scrollY > window.innerHeight) return;
      setActiveCadetIndex(prev => (prev + 1) % availableCadets.length);
    }, 6000);

    const scheduleTimer = setInterval(() => {
      setScheduleIndex(prev => (prev + 1) % 4);
    }, 3500);

    return () => {
      window.removeEventListener('resize', handleResize);
      clearInterval(timer);
      clearInterval(scheduleTimer);
    };
  }, [availableCadets.length]);

  const nextPhoto = availableCadets[(activeCadetIndex + 1) % availableCadets.length].src;
  useEffect(() => {
    if (navigator.connection?.saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setTimeout(() => {
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = nextPhoto;
    }, 3000);
    return () => clearTimeout(timer);
  }, [nextPhoto]);

  function scrollToAbout() {
    const el = document.getElementById('about');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }

  const currentCadet = availableCadets[activeCadetIndex % availableCadets.length];
  const isLandscape = currentCadet.isLandscape;
  const currentSchedule = schedules[scheduleIndex];

  return (
    <section
      id="home"
      className="relative w-full min-h-screen supports-[height:100svh]:min-h-svh flex flex-col justify-between bg-[#1a0406] text-white pt-24 sm:pt-28 lg:pt-24 pb-8 lg:pb-0 overflow-hidden font-sans"
    >
      {/* ========================================================
          ATMOSPHERIC CINEMATIC BACKDROP
          ======================================================== */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none" aria-hidden="true">
        {/* Deep Crimson-to-Obsidian Radial Lighting */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 65% at 72% 38%, rgba(139, 0, 0, 0.58) 0%, rgba(74, 6, 10, 0.45) 45%, rgba(2, 6, 23, 0.96) 100%)',
          }}
        />

        {/* Seamless Top Blend into Mobile Status Bar */}
        <div className="absolute inset-x-0 top-0 h-20 sm:h-24 bg-linear-to-b from-[#0d060e] via-[#0d060e]/55 to-transparent" />

        {/* Subtle Architectural Dot Grid */}
        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] bg-size-[28px_28px] opacity-25" />

        {/* Warm Gold Rim Glow Behind Subject */}
        <div className="hidden lg:block absolute top-1/4 right-[12%] w-[460px] h-[460px] bg-amber-500/8 rounded-full blur-[120px]" />

        {/* Ornamental Milad Graphic Motif (Desktop Top Right) */}
        <div className="hidden lg:block absolute -top-20 -right-20 w-[640px] pointer-events-none">
          <img
            src="/logo-milad-red.svg"
            alt=""
            className="w-full h-auto object-contain opacity-[0.08] saturate-[0.3] brightness-110 mix-blend-screen"
            loading="eager"
            decoding="async"
          />
        </div>

        {/* Seamless Transition Floor into Slate-950 */}
        <div className="absolute inset-x-0 bottom-0 h-56 sm:h-72 lg:h-96 bg-linear-to-t from-slate-950 via-slate-950/85 via-40% to-transparent" />
      </div>

      {/* ========================================================
          MAIN CONTENT GRID
          ======================================================== */}
      <div className="container mx-auto px-4 sm:px-6 relative z-10 flex-1 flex items-center">
        <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 items-center lg:items-end w-full max-w-7xl mx-auto">
          {/* LEFT COLUMN: BRANDING, TITLE, CTAS & KEY FACTS (7 Cols) */}
          <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left space-y-5 sm:space-y-6 lg:self-center lg:pb-12">
            {/* 1. Trio Brand Lockup */}
            <div className="flex items-center gap-3.5 sm:gap-5">
              <img
                src={logoImg}
                alt="Logo Resmi LBB Mu'allimin 2027"
                className="h-16 sm:h-20 md:h-24 w-auto object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
                width="120"
                height="120"
                loading="eager"
              />
              <div className="h-10 sm:h-12 w-px bg-linear-to-b from-transparent via-white/25 to-transparent" />
              <img
                src={logoTonti}
                alt="Logo Korps Tonti Mu'allimin"
                className="hidden sm:block h-11 md:h-12 w-auto object-contain opacity-95"
                loading="eager"
              />
              <img
                src={logoMuallimin}
                alt="Logo Madrasah Mu'allimin Muhammadiyah Yogyakarta"
                className="h-9 sm:h-11 md:h-12 w-auto object-contain opacity-90"
                loading="eager"
              />
            </div>

            {/* 2. Interactive Rotating Schedule Pill */}
            <GlassButton
              type="button"
              size="sm"
              material="clear"
              onClick={() => setScheduleIndex(prev => (prev + 1) % schedules.length)}
              className="group max-w-full px-3.5 text-[10.5px] sm:text-xs font-bold tracking-wider uppercase text-slate-200"
              title="Klik untuk melihat jadwal berikutnya"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
              <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0 hidden sm:block" />
              <span className="truncate min-w-0">
                <span className="text-amber-300 mr-1.5">{currentSchedule.label}:</span>
                <span className="text-white">{currentSchedule.date}</span>
              </span>
            </GlassButton>

            {/* 3. Official Title Graphic */}
            <div className="select-none w-full flex justify-center lg:justify-start">
              <h1 className="sr-only">Lomba Baris-Berbaris Mu&apos;allimin 2027</h1>
              <picture>
                <source media="(min-width: 1024px)" srcSet={titleLogo} />
                <img
                  src={titleLogoMobile}
                  alt="LOMBA BARIS BERBARIS MU'ALLIMIN 2027"
                  className="block h-auto w-full max-w-[320px] sm:max-w-[440px] md:max-w-[520px] lg:max-w-[660px] object-contain drop-shadow-[0_10px_28px_rgba(0,0,0,0.6)] mx-auto"
                  fetchPriority="high"
                  loading="eager"
                />
              </picture>
            </div>

            {/* 4. Concise Editorial Subtitle */}
            <p className="text-xs sm:text-sm md:text-base text-slate-300 font-normal leading-relaxed max-w-xl">
              Kompetisi baris-berbaris tingkat{' '}
              <strong className="text-white font-semibold">SD/MI</strong> dan{' '}
              <strong className="text-white font-semibold">SMP/MTs sederajat</strong> se-Daerah Istimewa Yogyakarta oleh Madrasah Mu&apos;allimin Muhammadiyah Yogyakarta.
            </p>

            {/* 5. Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto pt-1">
              <GlassButton
                type="button"
                size="lg"
                material="tinted"
                className="bg-amber-400 text-slate-950 font-black uppercase tracking-wider"
                icon={<ArrowRight />}
                iconPosition="end"
                onClick={() => registrationClosed ? openModal('auth', { tab: 'login' }) : openModal('regWizard')}
              >
                {registrationClosed ? 'Masuk Portal Peserta' : canAccessRegistration ? 'Daftar Sekarang' : 'Daftar (Buka 26 Okt)'}
              </GlassButton>

              <GlassButton asChild size="lg" className="text-white font-bold uppercase tracking-wider" icon={<Download />} iconPosition="end">
                <a
                  href={
                    DOWNLOADS[0]?.url ||
                    'https://drive.google.com/file/d/1owEDyb680TNB3TkFvZGVfjD_OCbagffQ/view?usp=sharing'
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Unduh Juknis
                </a>
              </GlassButton>
            </div>

            <EventDayCountdown dateLabel={compDateText} timeRange={settings?.eventDates?.competitionTimeRange || EVENT.COMPETITION_TIME_RANGE} />
          </div>

          {/* RIGHT COLUMN: DRAMATIC CADET STAGE (5 Cols) */}
          <div className="lg:col-span-5 flex flex-col items-center justify-end relative mt-2 lg:mt-0 h-[380px] sm:h-[480px] lg:h-[620px] xl:h-[680px] w-full select-none lg:self-end">
            {/* Breathing Halo */}
            <span aria-hidden="true" className="hero-foto-cahaya" />

            {/* Mobile/Tablet Ornamental Milad Motif Behind Cadet */}
            <div
              className="block lg:hidden absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] sm:w-[360px] pointer-events-none z-0"
              aria-hidden="true"
            >
              <img
                src="/logo-milad-red.svg"
                alt=""
                className="w-full h-auto object-contain opacity-[0.09] saturate-[0.3] brightness-110 mix-blend-screen"
                loading="eager"
                decoding="async"
              />
            </div>

            {/* Soft Floor Shadow */}
            <div
              className="absolute -bottom-6 left-1/2 -translate-x-1/2 w-4/5 h-24 bg-slate-950/95 blur-2xl rounded-full pointer-events-none z-0"
              aria-hidden="true"
            />

            {/* Stable Cadet Container */}
            <div className="relative w-full h-full flex items-end justify-center overflow-visible pointer-events-none">
              <img
                key={activeCadetIndex}
                src={currentCadet.src}
                onError={e => {
                  if (currentCadet.fallback && !e.currentTarget.src.endsWith(currentCadet.fallback)) {
                    e.currentTarget.src = currentCadet.fallback;
                  }
                }}
                alt={currentCadet.title}
                loading="eager"
                decoding="async"
                className={`hero-foto hero-foto-smooth max-w-none pointer-events-auto relative z-10 ${
                  isLandscape
                    ? 'w-[115%] sm:w-[125%] lg:w-[135%] max-h-[82%] object-contain object-bottom mb-4 sm:mb-6 lg:mb-8'
                    : 'w-auto max-w-[85%] sm:max-w-[80%] h-auto max-h-[96%] object-contain object-bottom'
                }`}
              />

              {/* Seamless Bottom Feathering into Slate-950 */}
              <div
                className="absolute inset-x-0 bottom-0 h-28 sm:h-36 lg:h-44 bg-linear-to-t from-slate-950 via-slate-950/70 to-transparent pointer-events-none z-20"
                aria-hidden="true"
              />
            </div>

            {/* Subtle Slide Indicator Dots */}
            <div className="absolute bottom-4 right-2 sm:right-4 z-30 flex items-center gap-1.5">
              {availableCadets.map((_, idx) => {
                const isCurrent = idx === activeCadetIndex % availableCadets.length;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveCadetIndex(idx)}
                    aria-label={`Tampilkan foto kadet ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      isCurrent ? 'w-5 bg-amber-400' : 'w-1.5 bg-white/25 hover:bg-white/50'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          MINIMAL SCROLL CUE
          ======================================================== */}
      <button
        type="button"
        onClick={scrollToAbout}
        aria-label="Gulir ke bagian Tentang LBB"
        className="relative lg:absolute lg:bottom-5 lg:left-1/2 lg:-translate-x-1/2 z-30 mx-auto mt-2 lg:mt-0 inline-flex flex-col items-center gap-1 text-white/55 hover:text-amber-400 transition-colors cursor-pointer select-none"
      >
        <span className="text-[9px] font-bold uppercase tracking-[0.28em] indent-[0.28em]">
          Scroll
        </span>
        <ChevronDown className="w-4 h-4 text-amber-400/80" />
      </button>
    </section>
  );
}
