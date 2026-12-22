// Juknis Penilaian A.5–6. Nilai seri setelah kriteria terakhir menunggu pleno juri.
export function comparePeleton(a, b) {
  return (b.nilaiAkhirPeleton ?? b.peletonScore ?? b.pbbScore) - (a.nilaiAkhirPeleton ?? a.peletonScore ?? a.pbbScore)
    || b.nilaiMurniPeleton - a.nilaiMurniPeleton
    || b.nilaiMurniDanton - a.nilaiMurniDanton;
}

export function compareDanton(a, b) {
  return (b.nilaiAkhirDanton ?? b.dantonScore) - (a.nilaiAkhirDanton ?? a.dantonScore)
    || b.nilaiMurniDanton - a.nilaiMurniDanton
    || b.dantonMateri - a.dantonMateri
    || b.dantonVokal - a.dantonVokal;
}

// Juknis Lapangan E.4.f. Pergantian komandan tidak membatalkan nilai peleton.
export function eligibleDanton(entry) {
  const score = entry.scoreData ?? entry;
  return !(score.penalties?.dantonSubstituted ?? score.dantonSubstituted);
}

export function isFinalScore(score) {
  return score?.status === 'finalized' || score?.isLocked === true || score?.isLocked === 'true';
}
