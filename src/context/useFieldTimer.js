import { useState, useRef, useEffect } from 'react';
import { STAGING_CONFIG } from '../config.js';
import { saveRecordToSheet } from '../services/sheetService.js';
import { calculatePenalties } from './scoringActions.js';

export function useFieldTimer({ updateTeamStaging, scores = {}, setScores }) {
  const [fieldTimer, setFieldTimer] = useState({
    isRunning: false,
    elapsedSeconds: 0,
    activeTeamId: null,
  });
  // setInterval hanya memperbarui layar. Waktu tetap akurat saat tab dibatasi browser.
  const clock = useRef({ start: null, accumulated: 0 });
  function elapsedMs() {
    const { start, accumulated } = clock.current;
    return accumulated + (start === null ? 0 : performance.now() - start);
  }

  useEffect(() => {
    if (!fieldTimer.isRunning) return;
    const tick = () => {
      const seconds = Math.floor(elapsedMs() / 1000);
      setFieldTimer(prev => prev.elapsedSeconds === seconds ? prev : { ...prev, elapsedSeconds: seconds });
    };
    const interval = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [fieldTimer.isRunning]);

  function startFieldTimer(teamId) {
    clock.current = { start: performance.now(), accumulated: 0 };
    setFieldTimer({ isRunning: true, elapsedSeconds: 0, activeTeamId: teamId });
    updateTeamStaging(teamId, 'arena');
  }

  function pauseFieldTimer() {
    const accumulated = elapsedMs();
    clock.current = { start: null, accumulated };
    setFieldTimer(prev => ({ ...prev, elapsedSeconds: Math.floor(accumulated / 1000), isRunning: false }));
  }

  function resumeFieldTimer() {
    if (clock.current.start === null) clock.current.start = performance.now();
    setFieldTimer(prev => ({ ...prev, isRunning: true }));
  }

  function resetFieldTimer() {
    clock.current = { start: null, accumulated: 0 };
    setFieldTimer({
      isRunning: false,
      elapsedSeconds: 0,
      activeTeamId: null,
    });
  }

  function stopAndSaveFieldTimer(teamId, jenjang = 'SMP') {
    if (!teamId || (fieldTimer.activeTeamId && fieldTimer.activeTeamId !== teamId)) return;
    const maxSeconds = jenjang === 'SD' ? STAGING_CONFIG.DURATIONS.SD : STAGING_CONFIG.DURATIONS.SMP;
    const elapsed = Math.floor(elapsedMs() / 1000);
    const overtimeSeconds = Math.max(0, elapsed - maxSeconds);
    const overtimeBlocks = Math.ceil(overtimeSeconds / 30);

    updateTeamStaging(teamId, 'finished', {
      durationSeconds: elapsed,
      overtimePenaltyBlocks: overtimeBlocks,
    });

    let updatedScoreRecord = null;
    let lockedSkip = false;

    const buildTimerScore = (prev) => {
      const existing = prev[teamId] || {
        id: teamId,
        teamId,
        status: 'draft',
        juries: {},
        pbb: { total: 0, j1: 0, j2: 0, j3: 0, rubricScores: {} },
        danton: { total: 0, rubricScores: {} },
        penalties: {
          upacara: false,
          upacaraTerlambatBlocks: 0,
          dp1: false,
          personelKurang: false,
          overTimeBlocks: 0,
          injakGarisCount: 0,
          kotakDantonCount: 0,
          penyesuaianCount: 0,
          yelYelCount: 0,
          rokokCount: 0,
          basecampKotor: false,
          totalPenalty: 0,
        },
        finalScore: 0,
        isLocked: false,
      };

      if (existing.isLocked || existing.status === 'finalized') {
        lockedSkip = true;
        return null;
      }

      const pen = calculatePenalties({
        ...(existing.penalties || {}),
        overTimeBlocks: overtimeBlocks,
      });

      const pbbTotal = Number(existing.nilaiMurniPeleton ?? existing.pbb?.total ?? 0);
      const dantonTotal = Number(existing.nilaiMurniDanton ?? existing.danton?.total ?? 0);
      const nilaiAkhirPeleton = Math.max(0, parseFloat((pbbTotal - pen.peletonPenalty).toFixed(2)));
      const nilaiAkhirDanton = Math.max(0, parseFloat((dantonTotal - pen.dantonPenalty).toFixed(2)));
      const finalScore = Math.max(0, parseFloat((nilaiAkhirPeleton + nilaiAkhirDanton).toFixed(2)));

      return {
        ...existing,
        id: teamId,
        teamId,
        penalties: pen,
        peletonPenalty: pen.peletonPenalty,
        dantonPenalty: pen.dantonPenalty,
        nilaiAkhirPeleton,
        nilaiAkhirDanton,
        pbb: existing.pbb ? { ...existing.pbb, nilaiAkhir: nilaiAkhirPeleton } : existing.pbb,
        danton: existing.danton ? { ...existing.danton, nilaiAkhir: nilaiAkhirDanton } : existing.danton,
        fieldTimerData: {
          ...(existing.fieldTimerData || {}),
          durationSeconds: elapsed,
          overtimeSeconds,
          overtimeBlocks,
          recordedAt: new Date().toISOString(),
        },
        finalScore,
      };
    };

    setScores(prev => {
      const nextScore = buildTimerScore(prev || {});
      if (!nextScore) return prev;
      updatedScoreRecord = nextScore;
      return {
        ...prev,
        [teamId]: nextScore,
      };
    });

    if (!updatedScoreRecord && !lockedSkip) {
      updatedScoreRecord = buildTimerScore(scores || {});
    }

    if (updatedScoreRecord) {
      saveRecordToSheet('scores', { id: teamId, ...updatedScoreRecord }, undefined, 'overTimeBlocks').catch(err =>
        console.warn('[CompetitionContext] Sync stopAndSaveFieldTimer score to sheet failed:', err)
      );
    }

    resetFieldTimer();
  }

  return {
    fieldTimer,
    startFieldTimer,
    pauseFieldTimer,
    resumeFieldTimer,
    resetFieldTimer,
    stopAndSaveFieldTimer
  };
}
