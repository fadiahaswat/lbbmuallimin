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

const positiveScore = value => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== ''))
  && Number.isFinite(Number(value)) && Number(value) > 0;

/** A timestamp, workflow status, empty score object or default zero is not a judged score. */
export function hasMeaningfulScore(score, category = 'any') {
  if (!score || typeof score !== 'object') return false;
  const juries = [score.juries?.pos1, score.juries?.pos2, score.juries?.pos3];
  const peleton = [score.nilaiMurniPeleton, score.nilaiAkhirPeleton, score.pbbTotal, score.pbb?.total,
    score.pbb?.j1, score.pbb?.j2, score.pbb?.j3, ...juries.flatMap(j => [j?.peletonTotal, j?.total])].some(positiveScore);
  const danton = [score.nilaiMurniDanton, score.nilaiAkhirDanton, score.dantonTotal, score.danton?.total,
    ...juries.map(j => j?.dantonTotal)].some(positiveScore);
  // Entirely TL PBB can legitimately total zero: distinguish explicit filled rubric entries
  // in all three finalized jury sheets from initialized null/empty/default totals.
  const explicitZeroPeleton = isFinalScore(score) && juries.every(j => {
    const values = Object.values(j?.rubricScores || {});
    return values.length >= 20 && values.every(v => v === 0 || v === '0');
  });
  if (category === 'peleton') return peleton || explicitZeroPeleton;
  if (category === 'danton') return danton;
  return peleton || explicitZeroPeleton || danton;
}

export function isAwardReadyScore(score) {
  return isFinalScore(score) && hasMeaningfulScore(score, 'peleton') &&
    (hasMeaningfulScore(score, 'danton') || !eligibleDanton(score));
}

// A final award document cannot be created from empty, draft or incomplete entries.
export function assertAwardResultsReady(teams, scores) {
  if (!teams.length || teams.some(team => !isAwardReadyScore(scores?.[team.id]))) {
    throw new Error('SK Pemenang belum dapat dibuat. Seluruh peleton harus selesai dinilai dan difinalisasi terlebih dahulu.');
  }
}
