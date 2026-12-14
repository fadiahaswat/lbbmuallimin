import React, { useState } from 'react';
import {
  Trophy,
  Award,
  Crown,
  Calendar,
  Clock,
  Printer,
  FileText,
  ArrowLeft,
  Sparkles,
  Medal,
  Users,
  Search,
  ExternalLink,
  Shield
} from 'lucide-react';
import { useCompetition } from '../../context/CompetitionContext.jsx';
import { PRIZES, VENUE, EVENT } from '../../config.js';
import OfficialScoreRecapModal from '../scoring/OfficialScoreRecapModal.jsx';
import RankMedal from '../common/RankMedal.jsx';
import { GlassButton, GlassCard, GlassTabs } from '@/components/liquid-glass';

export default function AnnouncementPortal() {
  const { teams, scores, settings, setActiveView } = useCompetition();

  const [activeJenjang, setActiveJenjang] = useState('SMP'); // 'SD' | 'SMP'
  const [isRecapModalOpen, setIsRecapModalOpen] = useState(false);

  // Jika pengumuman belum dibuka resmi oleh superadmin
  if (!settings.announcementPublished) {
    return (
      <div className="dark min-h-screen bg-slate-950 py-16 px-4 sm:px-6 lg:px-8 font-sans text-white flex items-center justify-center">
        <GlassCard blur={6} tint={0.55} className="max-w-md w-full text-center p-8 rounded-3xl">
          <div className="overflow-hidden rounded-[inherit] space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center">
              <Shield className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-sm border border-amber-400/20">
                Kerahasiaan Penjurian
              </span>
              <h2 className="text-xl font-black uppercase tracking-tight text-white">
                Hasil Lomba Belum Diumumkan
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Dewan Juri sedang melakukan rekapitulasi dan verifikasi nilai. Pengumuman resmi juara dan perolehan trofi akan dipublikasikan sesuai jadwal acara LBB Mu'allimin 2027.
              </p>
            </div>
            <GlassButton
              type="button"
              material="tinted"
              size="md"
              onClick={() => setActiveView('landing')}
              className="w-full bg-slate-800 text-white font-bold text-xs uppercase tracking-wider"
            >
              Kembali ke Beranda
            </GlassButton>
          </div>
        </GlassCard>
      </div>
    );
  }

  // Comparator Resmi Penentuan Juara Peleton (Aturan Tie-Breaker Juknis LBB 2027 Bab A.5):
  // 1. Nilai Akhir Peleton tertinggi
  // 2. Nilai Murni Peleton tertinggi (sebelum dikurangi penalti)
  // 3. Akumulasi pengurangan poin penalti peleton paling sedikit
  // 4. Perolehan Nilai Murni Komandan tertinggi
  const compareTeamsTieBreaker = (a, b) => {
    if (b.pbbScore !== a.pbbScore) return b.pbbScore - a.pbbScore;
    if (b.nilaiMurniPeleton !== a.nilaiMurniPeleton) return b.nilaiMurniPeleton - a.nilaiMurniPeleton;
    if (a.peletonPenalty !== b.peletonPenalty) return a.peletonPenalty - b.peletonPenalty;
    return b.nilaiMurniDanton - a.nilaiMurniDanton;
  };

  // Calculate ranks per jenjang
  const calculateRanking = jenjang => {
    return teams
      .filter(t => t.jenjang === jenjang && scores[t.id])
      .map(t => {
        const sc = scores[t.id];
        const juries = sc.juries || {};
        const nilaiMurniPeleton = Number(
          sc.nilaiMurniPeleton ??
          ((Number(juries.pos1?.peletonTotal ?? 0) + Number(juries.pos2?.peletonTotal ?? 0) + Number(juries.pos3?.peletonTotal ?? 0)) || Number(sc.pbb?.total ?? 0))
        );
        const nilaiMurniDanton = Number(
          sc.nilaiMurniDanton ??
          ((Number(juries.pos1?.dantonTotal ?? 0) + Number(juries.pos2?.dantonTotal ?? 0) + Number(juries.pos3?.dantonTotal ?? 0)) || Number(sc.danton?.total ?? 0))
        );
        const peletonPenalty = Number(sc.penalties?.peletonPenalty ?? sc.penalties?.totalPenalty ?? 0);
        const dantonPenalty = Number(sc.penalties?.dantonPenalty ?? 0);
        const pbbScore = Number(sc.nilaiAkhirPeleton ?? Math.max(0, nilaiMurniPeleton - peletonPenalty));
        const dantonScore = Number(sc.nilaiAkhirDanton ?? Math.max(0, nilaiMurniDanton - dantonPenalty));
        const finalScore = Number(sc.finalScore ?? (pbbScore + dantonScore));
        const dantonMateri =
          Number(juries.pos1?.dantonRubricScores?.materi ?? 0) +
          Number(juries.pos2?.dantonRubricScores?.materi ?? 0) +
          Number(juries.pos3?.dantonRubricScores?.materi ?? sc.danton?.rubricScores?.materi ?? 0);
        const dantonVokal =
          Number(juries.pos1?.dantonRubricScores?.vokal ?? 0) +
          Number(juries.pos2?.dantonRubricScores?.vokal ?? 0) +
          Number(juries.pos3?.dantonRubricScores?.vokal ?? sc.danton?.rubricScores?.vokal ?? 0);

        return {
          ...t,
          scoreData: sc,
          finalScore,
          dantonScore,
          pbbScore,
          nilaiMurniPeleton,
          nilaiMurniDanton,
          peletonPenalty,
          dantonPenalty,
          dantonMateri,
          dantonVokal,
          penaltyTotal: Number(sc.penalties?.totalPenalty ?? (peletonPenalty + dantonPenalty)),
          isFinalized: Boolean(sc.status === 'finalized' || sc.isLocked),
        };
      })
      .sort(compareTeamsTieBreaker);
  };

  const rankedSD = calculateRanking('SD');
  const rankedSMP = calculateRanking('SMP');
  const currentRanked = activeJenjang === 'SD' ? rankedSD : rankedSMP;

  // Best Danton (Tie-breaker Bab A.6: Nilai Akhir Danton -> Nilai Murni Danton -> Penalti Danton -> Aspek Materi -> Aspek Vokal)
  const bestDanton = [...currentRanked].sort((a, b) => {
    if (b.dantonScore !== a.dantonScore) return b.dantonScore - a.dantonScore;
    if (b.nilaiMurniDanton !== a.nilaiMurniDanton) return b.nilaiMurniDanton - a.nilaiMurniDanton;
    if (a.dantonPenalty !== b.dantonPenalty) return a.dantonPenalty - b.dantonPenalty;
    if (b.dantonMateri !== a.dantonMateri) return b.dantonMateri - a.dantonMateri;
    return b.dantonVokal - a.dantonVokal;
  })[0] || null;

  // Best Pasukan (Juara 1 Peleton Bab A.5)
  const bestPasukan = currentRanked[0] || null;

  // Juara Umum per jenjang berdasarkan Klasemen Medali Sekolah (Sistem Olimpiade — Bab A.7 & A.8)
  const computeGrandChampionForJenjang = list => {
    if (!list.length) return null;
    const getBaseSchool = name => {
      const cleaned = String(name || '').trim().replace(/\s+/g, ' ');
      const m = cleaned.match(/^(.*?)(?:\s+(?:PELETON|TIM|REGU|PASUKAN)?\s*([A-D]|[1-4]))$/i);
      return m && m[1].trim().length >= 4 ? m[1].trim() : cleaned;
    };
    const getSchoolKey = name =>
      getBaseSchool(name)
        .toUpperCase()
        .replace(/\bSDN\b/g, 'SD NEGERI')
        .replace(/\bSMPN\b/g, 'SMP NEGERI')
        .replace(/[^A-Z0-9]+/g, ' ')
        .trim();

    const schoolMap = {};
    list.forEach(t => {
      const baseName = getBaseSchool(t.schoolName);
      const sKey = getSchoolKey(t.schoolName);
      if (!schoolMap[sKey]) {
        schoolMap[sKey] = {
          ...t,
          schoolName: baseName,
          medals: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
          totalMedals: 0,
          totalPoints: 0,
          bestMurniPeleton: 0,
          bestPeletonPenalty: Number.POSITIVE_INFINITY,
          bestMurniDanton: 0,
        };
      }
      const sc = schoolMap[sKey];
      if (
        t.nilaiMurniPeleton > sc.bestMurniPeleton ||
        (t.nilaiMurniPeleton === sc.bestMurniPeleton && t.peletonPenalty < sc.bestPeletonPenalty)
      ) {
        sc.bestMurniPeleton = t.nilaiMurniPeleton;
        sc.bestPeletonPenalty = t.peletonPenalty;
      }
      if (t.nilaiMurniDanton > sc.bestMurniDanton) sc.bestMurniDanton = t.nilaiMurniDanton;
    });

    list.forEach((t, idx) => {
      const rank = idx + 1;
      const sKey = getSchoolKey(t.schoolName);
      const pts = [10, 3, 1][idx] || 0;
      if (pts > 0 && schoolMap[sKey]) {
        schoolMap[sKey].medals[rank] += 1;
        schoolMap[sKey].totalMedals += 1;
        schoolMap[sKey].totalPoints += pts;
      }
    });

    const dantonRankedList = [...list].sort((a, b) => {
      if (b.dantonScore !== a.dantonScore) return b.dantonScore - a.dantonScore;
      if (b.nilaiMurniDanton !== a.nilaiMurniDanton) return b.nilaiMurniDanton - a.nilaiMurniDanton;
      if (a.dantonPenalty !== b.dantonPenalty) return a.dantonPenalty - b.dantonPenalty;
      if (b.dantonMateri !== a.dantonMateri) return b.dantonMateri - a.dantonMateri;
      return b.dantonVokal - a.dantonVokal;
    });

    dantonRankedList.forEach((t, idx) => {
      const rank = idx + 1;
      const sKey = getSchoolKey(t.schoolName);
      const pts = [5, 2, 1][idx] || 0;
      if (pts > 0 && schoolMap[sKey]) {
        schoolMap[sKey].medals[rank] += 1;
        schoolMap[sKey].totalMedals += 1;
        schoolMap[sKey].totalPoints += pts;
      }
    });

    return Object.values(schoolMap).sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.bestMurniPeleton !== a.bestMurniPeleton) return b.bestMurniPeleton - a.bestMurniPeleton;
      if (a.bestPeletonPenalty !== b.bestPeletonPenalty) return a.bestPeletonPenalty - b.bestPeletonPenalty;
      return b.bestMurniDanton - a.bestMurniDanton;
    })[0] || null;
  };

  const grandChampion = computeGrandChampionForJenjang(currentRanked);

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 sm:px-6 lg:px-8 font-sans text-slate-900">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Navigation Bar */}
        <div className="flex items-center justify-between">
          <GlassButton
            type="button"
            material="tinted"
            size="sm"
            onClick={() => setActiveView('landing')}
            icon={<ArrowLeft className="w-4 h-4" />}
            iconPosition="start"
            className="text-xs font-bold text-slate-600 hover:text-slate-900 bg-white px-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300"
          >
            Kembali ke Beranda LBB
          </GlassButton>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-3 py-1 rounded-full">
              Papan Pengumuman Resmi
            </span>
          </div>
        </div>

        {/* Hero Banner Pengumuman */}
        <div className="bg-linear-to-r from-slate-950 via-slate-900 to-red-950 text-white rounded-3xl p-8 sm:p-12 shadow-2xl border border-slate-800 text-center relative overflow-hidden">
          <div className="absolute top-0 right-1/4 w-96 h-96 bg-yellow-500/10 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-red-600/20 rounded-full blur-3xl pointer-events-none"></div>

          <div className="relative z-10 max-w-3xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-black uppercase tracking-widest">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Hasil Resmi LBB Mu'allimin 2027</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white leading-tight">
              PENGUMUMAN JUARA & REKAP NILAI DEWAN JURI
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl mx-auto font-medium">
              Keputusan Dewan Juri LBB Mu'allimin 2027 bersifat mutlak, sah, dan mengikat berdasarkan akumulasi penilaian teknis dan kekompakan di arena.
            </p>

            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <GlassButton
                type="button"
                material="tinted"
                size="lg"
                onClick={() => setIsRecapModalOpen(true)}
                icon={<Printer className="w-4 h-4" />}
                iconPosition="start"
                className="px-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-amber-500/20"
              >
                Cetak / Unduh Berita Acara Rekapitulasi (PDF)
              </GlassButton>
            </div>
          </div>
        </div>

        {/* Juara Umum Spotlight Card */}
        {grandChampion && (
          <div className="bg-linear-to-r from-amber-500 via-yellow-400 to-amber-500 rounded-3xl p-1 shadow-xl">
            <div className="bg-slate-950 text-white rounded-[22px] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
              <div className="flex items-center gap-5 text-left">
                <div className="w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center shrink-0">
                  <RankMedal rank={1} className="w-20 h-20 sm:w-24 sm:h-24 drop-shadow-[0_6px_16px_rgba(245,158,11,0.45)]" title="Juara Umum" />
                </div>
                <div>
                  <span className="text-xs font-black uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    {activeJenjang === 'SMP' ? PRIZES.ROLLING_TROPHY_SMP : PRIZES.ROLLING_TROPHY_SD}
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight mt-1">
                    {grandChampion.schoolName}
                  </h3>
                  <p className="text-sm text-yellow-200/90 font-semibold mt-0.5">
                    Juara Umum Tingkat {grandChampion.jenjang}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Akumulasi Poin Prestasi: <strong className="text-yellow-400 font-mono text-sm">{grandChampion.totalPoints} Poin</strong> • Murni Peleton Terbaik: <strong className="text-white font-mono">{grandChampion.bestMurniPeleton}</strong>
                  </p>
                </div>
              </div>

              <div className="dark shrink-0">
                <GlassCard blur={6} tint={0.55} className="rounded-2xl p-4 text-center">
                  <div className="overflow-hidden rounded-[inherit]">
                    <span className="text-[10px] uppercase font-bold text-yellow-300 block">Piala Bergilir 2027</span>
                    <span className="text-2xl font-black text-white font-mono">{grandChampion.totalPoints}</span>
                    <span className="text-[10px] text-slate-300 block">Poin Prestasi</span>
                  </div>
                </GlassCard>
              </div>
            </div>
          </div>
        )}

        {/* Jenjang Switcher */}
        <div className="flex justify-center">
          <GlassTabs
            aria-label="Pilih Jenjang Pengumuman"
            size="lg"
            value={activeJenjang}
            onValueChange={setActiveJenjang}
            className="bg-white border border-slate-200 shadow-xs max-w-full overflow-x-auto"
            highlightClassName="bg-red-700 shadow-md"
            options={[
              {
                value: 'SMP',
                label: (
                  <span className={`text-xs font-black uppercase tracking-wider ${activeJenjang === 'SMP' ? 'text-white' : 'text-slate-700'}`}>
                    Tingkat SMP / MTs Se-DIY
                  </span>
                ),
                icon: <Award className={`w-4 h-4 ${activeJenjang === 'SMP' ? 'text-white' : 'text-slate-700'}`} />,
              },
              {
                value: 'SD',
                label: (
                  <span className={`text-xs font-black uppercase tracking-wider ${activeJenjang === 'SD' ? 'text-white' : 'text-slate-700'}`}>
                    Tingkat SD / MI Se-DIY
                  </span>
                ),
                icon: <Award className={`w-4 h-4 ${activeJenjang === 'SD' ? 'text-white' : 'text-slate-700'}`} />,
              },
            ]}
          />
        </div>

        {/* Podium Juara 1, 2, 3 */}
        <div className="grid md:grid-cols-3 gap-6 items-end">
          {/* Juara 2 */}
          <div className="order-2 md:order-1 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs text-center space-y-3 relative overflow-hidden">
            <div className="flex justify-center">
              <RankMedal rank={2} className="w-14 h-14 sm:w-16 sm:h-16" title={`Juara 2 Utama ${activeJenjang}`} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full inline-block">
              JUARA 2 UTAMA {activeJenjang}
            </span>
            <h4 className="font-black text-lg text-slate-900 leading-tight">
              {currentRanked[1] ? currentRanked[1].schoolName : 'Menunggu Rekap'}
            </h4>
            <div className="pt-2 border-t border-slate-100">
              <span className="text-2xl font-black font-mono text-slate-800">
                {currentRanked[1]?.pbbScore || '-'}
              </span>
              <span className="text-xs text-slate-400 ml-1">Poin Peleton</span>
            </div>
          </div>

          {/* Juara 1 (Pusat / Lebih Tinggi) */}
          <div className="order-1 md:order-2 bg-linear-to-b from-amber-50 to-yellow-50/50 rounded-3xl p-7 border-2 border-yellow-400 shadow-xl text-center space-y-4 relative overflow-hidden transform md:-translate-y-4">
            <div className="flex justify-center">
              <RankMedal rank={1} className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-[0_6px_14px_rgba(245,158,11,0.35)]" title={`Juara 1 Utama ${activeJenjang}`} />
            </div>
            <span className="text-xs font-black uppercase tracking-widest text-slate-950 bg-yellow-400 px-3 py-1 rounded-full inline-block shadow-xs">
              JUARA 1 UTAMA {activeJenjang}
            </span>
            <h4 className="font-black text-xl text-slate-900 leading-tight">
              {currentRanked[0] ? currentRanked[0].schoolName : 'Menunggu Rekap'}
            </h4>
            <div className="pt-2 border-t border-yellow-200">
              <span className="text-3xl font-black font-mono text-slate-900">
                {currentRanked[0]?.pbbScore || '-'}
              </span>
              <span className="text-xs text-slate-500 ml-1">Nilai Akhir Peleton</span>
            </div>
          </div>

          {/* Juara 3 */}
          <div className="order-3 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs text-center space-y-3 relative overflow-hidden">
            <div className="flex justify-center">
              <RankMedal rank={3} className="w-14 h-14 sm:w-16 sm:h-16" title={`Juara 3 Utama ${activeJenjang}`} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full inline-block">
              JUARA 3 UTAMA {activeJenjang}
            </span>
            <h4 className="font-black text-lg text-slate-900 leading-tight">
              {currentRanked[2] ? currentRanked[2].schoolName : 'Menunggu Rekap'}
            </h4>
            <div className="pt-2 border-t border-slate-100">
              <span className="text-2xl font-black font-mono text-slate-800">
                {currentRanked[2]?.pbbScore || '-'}
              </span>
              <span className="text-xs text-slate-400 ml-1">Poin Peleton</span>
            </div>
          </div>
        </div>

        {/* Kategori Khusus: Danton Terbaik & Pasukan Terbaik */}
        <div className="grid sm:grid-cols-2 gap-4">
          {/* Best Danton */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center shrink-0 shadow-xs">
              <Medal className="w-8 h-8" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-red-700 bg-red-50 px-2 py-0.5 rounded-sm">
                Danton Terbaik {activeJenjang}
              </span>
              <h5 className="font-black text-base text-slate-900 mt-1">
                {bestDanton ? (bestDanton.roster?.danton?.name || bestDanton.dantonName || '-') : '-'}
              </h5>
              <p className="text-xs text-slate-500">
                {bestDanton ? `${bestDanton.schoolName} (${bestDanton.dantonScore} pt)` : '-'}
              </p>
            </div>
          </div>

          {/* Best Pasukan */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 shadow-xs">
              <Users className="w-8 h-8" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-sm">
                Pasukan Terbaik {activeJenjang}
              </span>
              <h5 className="font-black text-base text-slate-900 mt-1">
                {bestPasukan ? bestPasukan.schoolName : '-'}
              </h5>
              <p className="text-xs text-slate-500">
                {bestPasukan ? `${bestPasukan.pbbScore} pt` : '-'}
              </p>
            </div>
          </div>
        </div>

        {/* Tabel Lengkap Rekap Nilai Juri */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h4 className="font-black text-lg text-slate-900 uppercase">
                Peringkat & Nilai Rinci Dewan Juri ({activeJenjang})
              </h4>
              <p className="text-xs text-slate-500">
                Daftar lengkap akumulasi nilai seluruh kontingen peserta yang telah tampil.
              </p>
            </div>
            <GlassButton
              type="button"
              material="tinted"
              size="sm"
              onClick={() => setIsRecapModalOpen(true)}
              icon={<Printer className="w-3.5 h-3.5" />}
              iconPosition="start"
              className="px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
            >
              Cetak Rekap
            </GlassButton>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
                <tr>
                  <th className="p-3">Rank</th>
                  <th className="p-3">Asal Sekolah</th>
                  <th className="p-3">Danton</th>
                  <th className="p-3 text-center">Nilai Danton</th>
                  <th className="p-3 text-center">Nilai Murni PBB</th>
                  <th className="p-3 text-center">Penalti Peleton</th>
                  <th className="p-3 text-right">Nilai Akhir Peleton</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentRanked.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-400">
                      Belum ada data nilai juri untuk jenjang {activeJenjang}.
                    </td>
                  </tr>
                ) : (
                  currentRanked.map((team, idx) => (
                    <tr key={team.id} className="hover:bg-slate-50">
                      <td className="p-3 font-bold font-mono">
                        {idx < 3 ? (
                          <RankMedal rank={idx + 1} className="w-8 h-8" />
                        ) : idx < 6 ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200/90 text-[10.5px] font-sans font-bold whitespace-nowrap">
                            Harapan {idx - 2}
                          </span>
                        ) : (
                          <span className="w-6 h-6 rounded-full inline-flex items-center justify-center text-slate-600">
                            {idx + 1}
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <span className="font-bold text-slate-900 text-sm block">{team.schoolName}</span>
                        <span className="text-[10px] text-slate-500">#{team.lotNumber || '-'}</span>
                      </td>
                      <td className="p-3 font-semibold text-slate-700">{team.roster?.danton?.name || team.dantonName || '-'}</td>
                      <td className="p-3 text-center font-mono font-bold text-slate-800">{team.dantonScore}</td>
                      <td className="p-3 text-center font-mono font-bold text-slate-800">{team.nilaiMurniPeleton}</td>
                      <td className="p-3 text-center font-mono font-bold text-rose-700">-{team.peletonPenalty}</td>
                      <td className="p-3 text-right font-mono font-black text-sm text-slate-900">{team.pbbScore}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {isRecapModalOpen && (
        <OfficialScoreRecapModal
          isOpen={isRecapModalOpen}
          onClose={() => setIsRecapModalOpen(false)}
          defaultJenjang={activeJenjang}
        />
      )}
    </div>
  );
}
