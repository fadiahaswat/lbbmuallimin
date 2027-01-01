import { readFormEntry } from './formEntry.mjs';
import { availableDrawLots } from '../data/drawPlan.js';
import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import {
  INITIAL_TEAMS,
  INITIAL_SCORES,
  INITIAL_SETTINGS,
  INITIAL_USERS as LOCAL_USERS,
  INITIAL_STAGING
} from '../data/seedData.js';
import {
  hasPendingWrites,
  saveRecordToSheet,
  bulkSyncToSheet,
  fetchAllDataFromSheet,
  endStaffSession,
  APP_SESSION_KEY,
  sessionToken,
  storeAppSession,
  forgetAppSession,
  fetchParticipantTeamScore,
  deleteRecordFromSheet,
  isGoogleSheetConfigured,
  pingSheetDatabase
} from '../services/sheetService.js';

import { EVENT, PAYMENT } from '../config.js';
import { safeCsvCell } from '../utils/safeCsv.js';

function normalizeEventDates(mergedDates = {}) {
  const result = {
    ...BOOT_SETTINGS.eventDates,
    ...(mergedDates || {}),
  };
  if (EVENT.REGISTRATION_OPEN_UNTIL_QUOTA_FULL) {
    result.registrationDeadline = '';
    if (!result.registrationRangeText || /22\s*Nov/i.test(result.registrationRangeText)) {
      result.registrationRangeText = EVENT.REGISTRATION_RANGE;
    }
    if (!result.verificationRangeText || /22\s*Nov/i.test(result.verificationRangeText)) {
      result.verificationRangeText = EVENT.VERIFICATION_RANGE;
    }
  }
  return result;
}

// Modular helpers & actions
import {
  STORAGE_KEYS,
  cleanLegacyStorage,
  safeSetItem as saveLocalItem,
  checkTeamVerificationEligibility,
  resolveUserAvatar,
  normalizeTeamData,
  isLocalhostEnvironment,
  isRegistrationDateReached,
  canFillRegistrationForm,
  getChestNumberByLot,
  isTestingTeam
} from './competitionHelpers.js';
import {
  generate36DummyTeams,
  generateDummyTestingSuite,
  generateDummyStaging,
  generateDummyScores,
  generateDummyTrialPlan
} from '../data/dummyTestingData.js';
import { useFieldTimer } from './useFieldTimer.js';
import { createScoringActions, evaluateParticipantScoreRelease } from './scoringActions.js';
import { createStagingActions } from './stagingActions.js';
import { createTeamActions } from './teamActions.js';

// Re-export helpers for backward compatibility
export { checkTeamVerificationEligibility, resolveUserAvatar, normalizeTeamData };

// Clean legacy storage on module init
cleanLegacyStorage();

// Browser produksi hanya menyimpan sesi tab. Data lomba dibaca kembali dari server.
let formEntry=readFormEntry(typeof window==='undefined'?null:window);
const sandbox = isLocalhostEnvironment();
// Fail closed on first render in production. The fresh server snapshot may explicitly reopen registration.
// Keep the development seed unchanged for local simulations and align the public TM fallback with the confirmed schedule.
const BOOT_SETTINGS = sandbox ? INITIAL_SETTINGS : {
  ...INITIAL_SETTINGS,
  registrationOpen: false,
  eventDates: { ...INITIAL_SETTINGS.eventDates },
};
const INITIAL_USERS = sandbox ? LOCAL_USERS : [];
const privateKeys = [STORAGE_KEYS.TEAMS, STORAGE_KEYS.USERS, STORAGE_KEYS.SCORES, STORAGE_KEYS.STAGING, STORAGE_KEYS.SETTINGS];
if (!sandbox) {
  try {
    for (const key of Object.values(STORAGE_KEYS)) localStorage.removeItem(key);
    sessionStorage.removeItem('lbb_last_google_token');
    localStorage.removeItem('lbb_last_google_token');
  } catch { /* Penyimpanan browser dibatasi. */ }
}
function readItem(key) {
  if (sandbox) return localStorage.getItem(key);
  if (privateKeys.includes(key) || !sessionToken()) return null;
  return sessionStorage.getItem(key);
}
function safeSetItem(key, value) {
  if (sandbox) return saveLocalItem(key, value);
  if (!privateKeys.includes(key)) {
    try { sessionStorage.setItem(key, value); } catch { /* Sesi hanya di memori. */ }
  }
}
function removeItem(key) {
  (sandbox ? localStorage : sessionStorage).removeItem(key);
}

const CompetitionContext =
  globalThis.__LBB_COMPETITION_CONTEXT__ ||
  (globalThis.__LBB_COMPETITION_CONTEXT__ = createContext(null));

export function CompetitionProvider({ children }) {
  // 0. User Auth State
  const [users, setUsers] = useState(() => {
    try {
      const saved = readItem(STORAGE_KEYS.USERS);
      const parsed = saved ? JSON.parse(saved) : INITIAL_USERS;
      if (Array.isArray(parsed)) {
        return parsed.map(u => {
          const matchInit = sandbox && INITIAL_USERS.find(iu => iu.email?.toLowerCase() === u.email?.toLowerCase());
          return matchInit ? { ...u, role: matchInit.role, roleLabel: matchInit.roleLabel } : u;
        });
      }
      return INITIAL_USERS;
    } catch {
      return INITIAL_USERS;
    }
  });

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = readItem(STORAGE_KEYS.CURRENT_USER);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const matchInit = sandbox && INITIAL_USERS.find(iu => iu.email?.toLowerCase() === parsed.email?.toLowerCase());
          if (matchInit) {
            return { ...parsed, role: matchInit.role, roleLabel: matchInit.roleLabel };
          }
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    // Fallback: jika role peserta tersimpan dan ada saved team ID, restore session user otomatis
    try {
      const savedRole = readItem(STORAGE_KEYS.ROLE);
      const savedTeamId = readItem(STORAGE_KEYS.CURRENT_TEAM_ID);
      if (savedRole === 'peserta' && savedTeamId) {
        const rawTeams = readItem(STORAGE_KEYS.TEAMS);
        if (rawTeams) {
          const parsedTeams = JSON.parse(rawTeams);
          const matched = Array.isArray(parsedTeams) ? parsedTeams.find(t => t.id === savedTeamId) : null;
          if (matched) {
            return {
              id: `user-team-${matched.id}`,
              name: matched.officialName || matched.schoolName,
              email: matched.email || '',
              role: 'peserta',
              roleLabel: 'Official Tim',
              teamId: matched.id,
              schoolName: matched.schoolName,
              avatar: matched.files?.schoolLogo?.url || `https://ui-avatars.com/api/?name=${encodeURIComponent(matched.schoolName)}&background=8B0000&color=fff&bold=true`,
            };
          }
        }
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [authModal, setAuthModal] = useState({ isOpen: false, tab: 'login' });
  const [authTab, setAuthTab] = useState('login');

  // 1. Roles: 'publik' | 'peserta' | 'admin' | 'checkin' | 'dp' | 'juri' | 'penginput' | 'verifikator' | 'finalisator' | 'superadmin'
  const [role, setRole] = useState(() => {
    try {
      const savedUser = readItem(STORAGE_KEYS.CURRENT_USER);
      const savedRole = readItem(STORAGE_KEYS.ROLE);
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        const matchInit = sandbox && INITIAL_USERS.find(iu => iu.email?.toLowerCase() === parsed?.email?.toLowerCase());
        if (matchInit) {
          if (matchInit.role === 'superadmin' && savedRole) return savedRole;
          return matchInit.role;
        }
        if (parsed?.role) {
          if (parsed.role === 'superadmin' && savedRole) return savedRole;
          return parsed.role;
        }
      }
      const savedTeamId = readItem(STORAGE_KEYS.CURRENT_TEAM_ID);
      if (savedRole === 'peserta' && savedTeamId) {
        return 'peserta';
      }
    } catch {
      // ignore
    }
    return 'publik';
  });

  // 2. Active View with persistence for logged-in sessions (with safe validation to prevent blank screen)
  const [activeView, setActiveView] = useState(() => {
    const VALID_VIEWS = new Set([
      'landing', 'register', 'status_check', 'auth',
      'peserta_dashboard', 'admin', 'staff_home', 'juri', 'superadmin', 'announcement',
      'staging', 'live_leaderboard', 'field_trial', 'tm', 'checkin', 'dp',
      'rekap_nilai', 'checkout', 'rab', 'rundown'
    ]);
    try {
      const savedUser = readItem(STORAGE_KEYS.CURRENT_USER);
      const savedRole = readItem(STORAGE_KEYS.ROLE);
      const rawSavedView = readItem(STORAGE_KEYS.ACTIVE_VIEW);
      const normalizedView = rawSavedView === 'scoring' ? 'juri' : rawSavedView;
      const savedView = normalizedView && VALID_VIEWS.has(normalizedView) ? normalizedView : null;
      if (savedUser || (savedRole && savedRole !== 'publik')) {
        if (savedView && savedView !== 'auth') {
          return savedView;
        }
        if (savedRole === 'admin') return 'admin';
        if (savedRole === 'superadmin') return 'staff_home';
        if (savedRole === 'peserta') return 'peserta_dashboard';
        if (['verifikator', 'finalisator'].includes(savedRole)) return 'rekap_nilai';
        if (['juri', 'penginput'].includes(savedRole)) return 'juri';
      }
      return savedView || 'landing';
    } catch {
      return 'landing';
    }
  });
  const [previousView, setPreviousView] = useState('landing');

  // 3. Teams data
  const [teams, setTeams] = useState(() => {
    try {
      const saved = readItem(STORAGE_KEYS.TEAMS);
      const list = saved ? JSON.parse(saved) : null;
      if (Array.isArray(list)) {
        // Di localhost: bersihkan cache tim dummy sintetis lama agar langsung digantikan kloningan data asli dari Google Sheet
        if (isLocalhostEnvironment() && list.some(t => t?.id && String(t.id).startsWith('dummy-'))) {
          return INITIAL_TEAMS;
        }
        return list.map(normalizeTeamData);
      }
      return INITIAL_TEAMS;
    } catch {
      return INITIAL_TEAMS;
    }
  });

  // 4. Scores data
  const [scores, setScores] = useState(() => {
    try {
      const saved = readItem(STORAGE_KEYS.SCORES);
      const parsed = saved ? JSON.parse(saved) : null;
      if (parsed && typeof parsed === 'object') {
        if (isLocalhostEnvironment() && Object.keys(parsed).some(k => String(k).startsWith('dummy-'))) {
          return INITIAL_SCORES;
        }
        if (Object.keys(parsed).length > 0) return parsed;
      }
      return INITIAL_SCORES;
    } catch {
      return INITIAL_SCORES;
    }
  });

  // 5. Competition settings
  const [settings, setSettings] = useState(() => {
    try {
      const saved = readItem(STORAGE_KEYS.SETTINGS);
      const parsed = saved ? JSON.parse(saved) : {};
      const base = {
        ...BOOT_SETTINGS,
        ...parsed,
        registrationOpen: sandbox ? (parsed.registrationOpen ?? BOOT_SETTINGS.registrationOpen) : false,
        currentWave: PAYMENT.ACTIVE_WAVE || 2,
        // Pastikan INITIAL_SETTINGS menjadi default dasar dan perubahan jadwal dari Cloud / Superadmin menjadi acuan utama
        eventDates: normalizeEventDates(parsed.eventDates)
      };

      // Pastikan status pengesahan Juknis Penilaian & Kejuaraan valid (hanya tayang jika disahkan oleh Superadmin & ada timestamp)
      base.juknisPenilaianPublished = Boolean(parsed.juknisPenilaianPublished && parsed.juknisPenilaianRatifiedAt);
      base.juknisPenilaianRatifiedAt = parsed.juknisPenilaianRatifiedAt || null;

      // Pastikan status pengesahan Alokasi Basecamp valid (hanya tayang jika disahkan oleh Panitia/Superadmin & ada timestamp)
      base.basecampPublished = Boolean(parsed.basecampPublished && parsed.basecampRatifiedAt);
      base.basecampRatifiedAt = parsed.basecampRatifiedAt || null;
      return base;
    } catch {
      return BOOT_SETTINGS;
    }
  });

  // 6. Current logged-in team (if role === 'peserta')
  const [currentTeamId, setCurrentTeamId] = useState(() => {
    return readItem(STORAGE_KEYS.CURRENT_TEAM_ID) || null;
  });

  // 7. Modals
  const [activeModal, setActiveModal] = useState(null);
  const [modalData, setModalData] = useState(null);

  // 8. Staging & Field Operations (Fase 2)
  const [staging, setStaging] = useState(() => {
    try {
      const saved = readItem(STORAGE_KEYS.STAGING);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          if (isLocalhostEnvironment() && Object.keys(parsed).some(k => String(k).startsWith('dummy-'))) {
            return INITIAL_STAGING;
          }
          if (Object.keys(parsed).length > 0) {
            return parsed;
          }
        }
      }
      return INITIAL_STAGING;
    } catch {
      return INITIAL_STAGING;
    }
  });

  // 9. Stage Routing State
  const [adminActiveTab, setAdminActiveTab] = useState('registration');
  const [stagingActiveMode, setStagingActiveMode] = useState('pipeline');
  const [stagingBasecampAction, setStagingBasecampAction] = useState('checkin');

  function navigateToStage(stageId) {
    if (stageId === 'pendaftaran') {
      setAdminActiveTab('registration');
      setActiveView('admin');
    } else if (stageId === 'tm') {
      setActiveView('tm');
    } else if (stageId === 'uji_coba') {
      setActiveView('field_trial');
    } else if (stageId === 'checkin') {
      setActiveView('checkin');
    } else if (stageId === 'dp') {
      setActiveView('dp');
    } else if (stageId === 'penjurian') {
      setActiveView('juri');
    } else if (stageId === 'rekap_nilai') {
      setActiveView('rekap_nilai');
    } else if (stageId === 'klasemen') {
      setActiveView('live_leaderboard');
    } else if (stageId === 'checkout') {
      setActiveView('checkout');
    } else if (stageId === 'superadmin') {
      setActiveView('superadmin');
    } else {
      setActiveView(stageId);
    }
    try {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
  }

  // Multi-Role Authorization Matrix Helper (Terintegrasi dengan App.jsx, Sidebar & Navbar)
  const canAccessStage = (stageId, targetRole = role) => {
    const userR = currentUser?.role || targetRole || 'publik';
    if (userR === 'superadmin') return true;
    if (userR === 'publik') return ['klasemen', 'uji_coba'].includes(stageId);
    if (userR === 'peserta') return ['tm', 'uji_coba', 'klasemen'].includes(stageId);
    if (userR === 'checkin') return ['uji_coba', 'checkin', 'checkout', 'klasemen'].includes(stageId);
    if (userR === 'dp' || userR === 'staging') return ['dp', 'uji_coba', 'klasemen'].includes(stageId);
    if (userR === 'juri') return ['penjurian', 'rekap_nilai', 'klasemen', 'dp'].includes(stageId);
    if (userR === 'penginput') return ['penjurian', 'rekap_nilai', 'klasemen'].includes(stageId);
    if (userR === 'verifikator') return ['rekap_nilai', 'klasemen'].includes(stageId);
    if (userR === 'finalisator') return ['rekap_nilai', 'klasemen'].includes(stageId);
    if (userR === 'admin') return ['pendaftaran', 'tm', 'uji_coba', 'checkin', 'checkout', 'dp', 'rekap_nilai', 'klasemen'].includes(stageId);
    return false;
  };

  // 10. Registration Timing & Localhost Testing Bypass
  const isLocalhost = useMemo(() => isLocalhostEnvironment(), []);
  const regStartStr = settings?.eventDates?.registrationStart || EVENT.REGISTRATION_START;
  const isRegistrationStarted = useMemo(() => isRegistrationDateReached(regStartStr), [regStartStr]);
  const canAccessRegistration = useMemo(() => canFillRegistrationForm(regStartStr), [regStartStr]);

  // Modular Staging Actions
  const {
    updateTeamStaging,
    bulkUpdateTeamStaging,
    checkInBasecamp,
    checkOutBasecamp,
    updateDP1PersonnelInspection,
    passToDP2
  } = useMemo(() => createStagingActions({ staging, setStaging, scores, setScores, setTeams, currentUser }), [staging, scores, currentUser]);

  // Modular Field Timer
  const {
    fieldTimer,
    startFieldTimer,
    pauseFieldTimer,
    resumeFieldTimer,
    resetFieldTimer,
    stopAndSaveFieldTimer
  } = useFieldTimer({ updateTeamStaging, scores, setScores });

  // Modular Team Actions
  const {
    registerTeam,
    updateTeamFiles,
    updateTeamRoster,
    replaceTeamDanton,
    updateTeamProfile,
    updateTeamVehicleSurvey,
    verifyTeam,
    assignLotNumber,
    updateTeamDraw,
    randomizeLotNumbers,
    deleteTeam
  } = useMemo(
    () => createTeamActions({ teams, setTeams, scores, setScores, setStaging, setCurrentUser, setUsers, settings }),
    [teams, scores, settings]
  );

  // Modular Scoring Actions
  const {
    saveScore,
    saveJuryPostScore,
    saveDraftScore,
    verifyScore,
    finalizeScore,
    unlockScore,
  } = useMemo(() => createScoringActions({ scores, setScores, currentUser }), [scores, currentUser]);

  function getAggregatedScore(teamId) {
    return scores[teamId] || null;
  }

  // Local Storage Synchronizations
  useEffect(() => {
    safeSetItem(STORAGE_KEYS.STAGING, JSON.stringify(staging));
  }, [staging]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.ROLE, role);
  }, [role]);

  useEffect(() => {
    if (activeView && activeView !== 'auth') {
      safeSetItem(STORAGE_KEYS.ACTIVE_VIEW, activeView);
    }
  }, [activeView]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.TEAMS, JSON.stringify(teams));
  }, [teams]);

  useEffect(() => {
    const isStaffOrJury = ['admin', 'juri', 'superadmin', 'penginput', 'verifikator', 'finalisator'].includes(role);
    if (isStaffOrJury || settings.announcementPublished) {
      safeSetItem(STORAGE_KEYS.SCORES, JSON.stringify(scores));
    } else if (role === 'peserta' && currentTeamId && scores[currentTeamId]) {
      const rel = evaluateParticipantScoreRelease(scores[currentTeamId], staging?.[currentTeamId], settings);
      if (rel.isReleased) {
        safeSetItem(STORAGE_KEYS.SCORES, JSON.stringify({ [currentTeamId]: scores[currentTeamId] }));
      } else {
        try {
          removeItem(STORAGE_KEYS.SCORES);
        } catch (e) {}
      }
    } else {
      try {
        removeItem(STORAGE_KEYS.SCORES);
      } catch (e) {}
    }
  }, [scores, role, currentTeamId, staging, settings]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    safeSetItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    if (currentUser) {
      safeSetItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currentUser));
    } else {
      try {
        removeItem(STORAGE_KEYS.CURRENT_USER);
      } catch (e) {}
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentTeamId) {
      safeSetItem(STORAGE_KEYS.CURRENT_TEAM_ID, currentTeamId);
    } else {
      try {
        removeItem(STORAGE_KEYS.CURRENT_TEAM_ID);
      } catch (e) {}
    }
  }, [currentTeamId]);

  // Cross-tab synchronization via storage event listener
  useEffect(() => {
    if (!sandbox || typeof window === 'undefined') return;
    const handleStorageChange = (e) => {
      if (!e.key || !e.newValue) return;
      try {
        if (e.key === STORAGE_KEYS.TEAMS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setTeams(parsed.map(normalizeTeamData));
        } else if (e.key === STORAGE_KEYS.SCORES) {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') setScores(parsed);
        } else if (e.key === STORAGE_KEYS.STAGING) {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') setStaging(parsed);
        } else if (e.key === STORAGE_KEYS.SETTINGS) {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') setSettings(prev => ({ ...prev, ...parsed }));
        } else if (e.key === STORAGE_KEYS.USERS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setUsers(parsed);
        }
      } catch (err) {
        console.warn('[CompetitionContext] Cross-tab storage parse warning:', err);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Ref untuk melacak kloningan awal data asli di Mode Sandbox Localhost & Status Real-Time Sync
  const localhostSyncedModeRef = useRef({ done: false, withScores: false });
  const lastCloudFetchMsRef = useRef(0);
  const [writeError, setWriteError] = useState('');
  const [cloudSyncStatus, setCloudSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'error'
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [participantScoreMeta, setParticipantScoreMeta] = useState(null);

  // Fungsi Terpusat Sinkronisasi Cloud Database (Single Source of Truth)
  const applyCloudSnapshot = React.useCallback((res, allowScoresSync, isSandboxClone = false, participantTeamId = null) => {
    if (!res || !res.success || !res.data) return;
    const { teams: sheetTeams, scores: sheetScores, settings: sheetSettings, staging: sheetStaging, users: sheetUsers } = res.data;
    const remoteSettingsObj = Array.isArray(sheetSettings) && sheetSettings.length > 0 ? sheetSettings[0] : {};

    const syncParticipantRollingScore = () => {
      if (!participantTeamId || !Array.isArray(sheetScores)) return;
      const myScore = sheetScores.find(sc => sc?.teamId === participantTeamId || sc?.id === participantTeamId) || null;
      const myStaging = Array.isArray(sheetStaging)
        ? (sheetStaging.find(st => (st?.teamId || st?.id) === participantTeamId) || null)
        : null;
      const rel = evaluateParticipantScoreRelease(myScore, myStaging, remoteSettingsObj);
      setParticipantScoreMeta(rel);
      if (rel.isReleased && myScore) {
        setScores({ [participantTeamId]: myScore });
      } else {
        setScores({});
      }
    };

    const mergeStagingPreservingLocal = (prevStaging, incomingMap, preferLocalWhenNewer = true) => {
      const merged = { ...incomingMap };
      if (!prevStaging || typeof prevStaging !== 'object') return merged;
      Object.entries(prevStaging).forEach(([teamId, localRec]) => {
        if (!teamId || !localRec || typeof localRec !== 'object') return;
        const remoteRec = merged[teamId];
        if (!remoteRec) {
          // Di localhost sandbox (write ke sheet diblokir) atau jika data lokal punya timestamp, pertahankan
          if (preferLocalWhenNewer) {
            merged[teamId] = localRec;
          }
          return;
        }
        const localTime = localRec.updatedAt ? new Date(localRec.updatedAt).getTime() : 0;
        const remoteTime = remoteRec.updatedAt ? new Date(remoteRec.updatedAt).getTime() : 0;
        const hasLocalBasecamp = Boolean(
          localRec?.basecamp?.roomName || localRec?.roomName || localRec?.basecampRoom || localRec?.room
        );
        const hasRemoteBasecamp = Boolean(
          remoteRec?.basecamp?.roomName || remoteRec?.roomName || remoteRec?.basecampRoom || remoteRec?.room
        );
        if (localTime > remoteTime || (preferLocalWhenNewer && hasLocalBasecamp && !hasRemoteBasecamp)) {
          merged[teamId] = {
            ...remoteRec,
            ...localRec,
            basecamp: localRec.basecamp || remoteRec.basecamp,
          };
        }
      });
      return merged;
    };

    if (isSandboxClone) {
      localhostSyncedModeRef.current = { done: true, withScores: allowScoresSync };
      if (Array.isArray(sheetTeams)) {
        setTeams(prev => {
          const prevMap = new Map();
          if (Array.isArray(prev)) {
            prev.forEach(t => {
              if (t?.id) prevMap.set(t.id, normalizeTeamData(t));
            });
          }
          return sheetTeams.map(rawSheetTeam => {
            const incoming = normalizeTeamData(rawSheetTeam);
            const existing = prevMap.get(incoming.id);
            if (!existing) return incoming;

            const existingTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
            const sheetTime = incoming.updatedAt ? new Date(incoming.updatedAt).getTime() : 0;
            const localIsNewer = existingTime > sheetTime;

            // Pertahankan hasil undian lokal (no. urut, no. dada) & penempatan basecamp lokal saat reload di localhost
            const keepLottery =
              localIsNewer ||
              (Boolean(existing.lotNumber) && !incoming.lotNumber) ||
              (Boolean(existing.chestNumber) && !incoming.chestNumber);
            const keepBasecamp =
              localIsNewer ||
              (Boolean(existing.basecampRoom || existing.basecampNumber) &&
                !incoming.basecampRoom &&
                !incoming.basecampNumber);

            return {
              ...incoming,
              ...(keepLottery
                ? {
                    lotNumber: existing.lotNumber ?? null,
                    chestNumber: existing.chestNumber ?? '',
                    drawTime: existing.drawTime ?? null,
                    status: existing.lotNumber ? 'drawn' : (localIsNewer ? existing.status : incoming.status),
                  }
                : {}),
              ...(keepBasecamp
                ? {
                    basecampRoom: existing.basecampRoom ?? '',
                    basecampNumber: existing.basecampNumber ?? '',
                  }
                : {}),
              updatedAt: localIsNewer ? existing.updatedAt : incoming.updatedAt,
            };
          });
        });
      }
      if (allowScoresSync && Array.isArray(sheetScores)) {
        const nextScores = {};
        sheetScores.forEach(sc => {
          if (sc?.teamId) nextScores[sc.teamId] = sc;
        });
        setScores(prev => {
          if (isSandboxClone && prev && Object.keys(prev).length > 0 && Object.keys(nextScores).length === 0) {
            return prev;
          }
          return isSandboxClone ? { ...(prev || {}), ...nextScores } : nextScores;
        });
      } else if (!allowScoresSync && participantTeamId) {
        syncParticipantRollingScore();
      }
      if (Array.isArray(sheetStaging)) {
        const nextStaging = {};
        sheetStaging.forEach(st => {
          const stId = st?.teamId || st?.id;
          if (stId) nextStaging[stId] = st;
        });
        setStaging(prev => mergeStagingPreservingLocal(prev, nextStaging, true));
      }
      if (Array.isArray(sheetUsers)) {
        setUsers(prev => {
          const byEmail = new Map();
          INITIAL_USERS.forEach(u => {
            if (u.email) byEmail.set(u.email.toLowerCase(), u);
          });
          prev.forEach(u => {
            if (u.email && u.role === 'peserta') byEmail.set(u.email.toLowerCase(), u);
          });
          sheetUsers.forEach(u => {
            if (u && u.email) byEmail.set(String(u.email).toLowerCase(), u);
          });
          return Array.from(byEmail.values());
        });
      }
      if (Array.isArray(sheetSettings) && sheetSettings.length > 0 && sheetSettings[0]) {
        const remoteSettings = sheetSettings[0];
        setSettings(prev => ({
          ...BOOT_SETTINGS,
          ...remoteSettings,
          currentWave: PAYMENT.ACTIVE_WAVE || 2,
          eventDates: normalizeEventDates(remoteSettings.eventDates),
          juknisPenilaianPublished: Boolean(remoteSettings.juknisPenilaianPublished && remoteSettings.juknisPenilaianRatifiedAt),
          juknisPenilaianRatifiedAt: remoteSettings.juknisPenilaianRatifiedAt || null,
          basecampPublished:
            prev?.basecampPublished !== undefined
              ? Boolean(prev.basecampPublished && prev.basecampRatifiedAt)
              : Boolean(remoteSettings.basecampPublished && remoteSettings.basecampRatifiedAt),
          basecampRatifiedAt: prev?.basecampRatifiedAt || remoteSettings.basecampRatifiedAt || null,
        }));
      }
      setLastSyncedAt(new Date().toISOString());
      setCloudSyncStatus('synced');
      return;
    }

    // Di produksi server menjadi sumber data terkonfirmasi. Jangan menggabungkan
    // kembali data privat atau status yang sudah dicabut dari snapshot lama.
    if (Array.isArray(sheetTeams)) setTeams(sheetTeams.map(normalizeTeamData));

    if (allowScoresSync && Array.isArray(sheetScores)) {
      const nextScores = {};
      sheetScores.forEach(sc => {
        if (sc?.teamId) nextScores[sc.teamId] = sc;
      });
      setScores(nextScores);
    } else if (!allowScoresSync && participantTeamId) {
      syncParticipantRollingScore();
    }

    if (Array.isArray(sheetStaging)) {
      const nextStaging = {};
      sheetStaging.forEach(st => {
        const stId = st?.teamId || st?.id;
        if (stId) nextStaging[stId] = st;
      });
      setStaging(nextStaging);
    }

    if (Array.isArray(sheetUsers)) {
      setUsers(prev => {
        const byEmail = new Map();
        INITIAL_USERS.forEach(u => {
          if (u.email) byEmail.set(u.email.toLowerCase(), u);
        });
        prev.forEach(u => {
          if (u.email && u.role === 'peserta') byEmail.set(u.email.toLowerCase(), u);
        });
        sheetUsers.forEach(u => {
          if (u && u.email) byEmail.set(String(u.email).toLowerCase(), u);
        });
        return Array.from(byEmail.values());
      });
    }

    if (Array.isArray(sheetSettings) && sheetSettings.length > 0) {
      const remoteSettings = sheetSettings[0];
      if (remoteSettings) {
        setSettings(prev => ({
          ...BOOT_SETTINGS,
          ...prev,
          ...remoteSettings,
          currentWave: PAYMENT.ACTIVE_WAVE || 2,
          eventDates: normalizeEventDates({
            ...(prev?.eventDates || {}),
            ...(remoteSettings.eventDates || {}),
          }),
          juknisPenilaianPublished: Boolean(remoteSettings.juknisPenilaianPublished && remoteSettings.juknisPenilaianRatifiedAt),
          juknisPenilaianRatifiedAt: remoteSettings.juknisPenilaianRatifiedAt || null,
          basecampPublished: Boolean(remoteSettings.basecampPublished && remoteSettings.basecampRatifiedAt),
          basecampRatifiedAt: remoteSettings.basecampRatifiedAt || null,
        }));
      }
    }

    setLastSyncedAt(new Date().toISOString());
    setCloudSyncStatus('synced');
  }, []);

  const liveView = ['announcement', 'live_leaderboard'].includes(activeView);
  // Initial, Role-Based, Periodic & Visibility/Focus Real-Time Cloud Sync
  useEffect(() => {
    if (!isGoogleSheetConfigured() || (!sandbox && sessionToken() && !currentUser)) return;

    const isStaffOrJury = ['admin', 'juri', 'superadmin', 'penginput', 'verifikator', 'finalisator'].includes(role);
    const allowScoresSync = isStaffOrJury || Boolean(settings.announcementPublished);

    let isMounted = true;
    let reading = false;

    const executeSync = async (isInitial = false) => {
      if (reading || hasPendingWrites()) return;
      // Di localhost (Mode Sandbox): kloning data asli sekali saat mount (atau saat naik akses ke staff/juri),
      // agar simulasi/edit yang sedang dilakukan di localhost tidak tertimpa ulang oleh background polling.
      if (isLocalhostEnvironment() && localhostSyncedModeRef.current.done) {
        if (!allowScoresSync || localhostSyncedModeRef.current.withScores) {
          return;
        }
      }

      const now = Date.now();
      if (!isInitial && now - lastCloudFetchMsRef.current < 5000) {
        return;
      }
      lastCloudFetchMsRef.current = now;

      reading = true;
      if (isMounted) setCloudSyncStatus('syncing');
      try {
        const res = await fetchAllDataFromSheet(allowScoresSync);
        if (!isMounted || hasPendingWrites()) return;
        const participantTeamId = role === 'peserta' ? (currentUser?.teamId || currentTeamId || null) : null;
        if (res && res.success && res.data) {
          if (!sandbox && currentUser && (res.identity?.role !== currentUser.role || res.identity?.email !== currentUser.email?.toLowerCase())) {
            logoutUser();
            return;
          }
          applyCloudSnapshot(res, allowScoresSync, isLocalhostEnvironment(), participantTeamId);
          // Fallback ke endpoint privat getTeamScore jika sheetScores tidak disertakan di getAll
          if (!allowScoresSync && participantTeamId && currentUser?.email && !Array.isArray(res.data.scores)) {
            const teamScoreRes = await fetchParticipantTeamScore(participantTeamId, currentUser.email);
            if (isMounted && teamScoreRes?.success) {
              setParticipantScoreMeta({
                isReleased: Boolean(teamScoreRes.released),
                canShowRank: Boolean(teamScoreRes.canShowRank),
                isFinalized: Boolean(teamScoreRes.isFinalized),
                hasPerformed: Boolean(teamScoreRes.finishedAt || teamScoreRes.isFinalized),
                reason: teamScoreRes.reason || 'not_performed',
                finishedAtIso: teamScoreRes.finishedAt || null,
                releaseAtIso: teamScoreRes.releaseAt || null,
                remainingMs: Number(teamScoreRes.remainingMs || 0),
              });
              if (teamScoreRes.released && teamScoreRes.data) {
                setScores({ [participantTeamId]: teamScoreRes.data });
              } else {
                setScores({});
              }
            }
          }
        } else {
          setCloudSyncStatus('error');
        }
      } catch (err) {
        if (isMounted) setCloudSyncStatus('error');
        console.warn('[CompetitionContext] Cloud sync failed:', err);
      } finally {
        reading = false;
      }
    };

    // 1. Sync segera saat mount atau perubahan role/status publikasi
    executeSync(true);

    // 2. Real-time Periodic Polling (setiap 25 detik saat tab aktif di produksi)
    const pollInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (isLocalhostEnvironment()) return;
      executeSync(false);
    }, role === 'publik' && !liveView ? 120000 : 25000);

    // 3. Sinkronisasi instan saat pengguna berpindah perangkat / kembali ke tab browser (Focus & Visibility)
    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (isLocalhostEnvironment()) return;
      executeSync(false);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleVisibilityOrFocus);
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    }

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleVisibilityOrFocus);
        document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      }
    };
  }, [role, liveView, currentTeamId, currentUser?.teamId, currentUser?.email, settings.announcementPublished, applyCloudSnapshot]);

  function navigateTo(targetView, data = null) {
    setPreviousView(activeView);
    if (data) {
      setModalData(data);
    }
    setActiveView(targetView);
    try {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
  }

  function goBack() {
    const fallback = previousView && previousView !== activeView ? previousView : 'landing';
    setActiveView(fallback);
    try {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
  }

  function openAuthModal(tab = 'login') {
    setAuthTab(tab);
    setAuthModal({ isOpen: true, tab });
    navigateTo('auth');
  }

  function closeAuthModal(targetView = null) {
    setAuthModal({ isOpen: false, tab: 'login' });
    if (targetView) {
      setActiveView(targetView);
    } else if (activeView === 'auth') {
      goBack();
    }
  }

  async function loginUser(email, name = null, googleAvatar = null, token, restoredSnapshot = null) {
    const rawEmail = String(email || '').trim().toLowerCase();
    const normalizeGmail = (e) => {
      const parts = String(e || '').trim().toLowerCase().split('@');
      if (parts.length !== 2) return e;
      if (parts[1] === 'gmail.com' || parts[1] === 'googlemail.com') {
        const username = parts[0].replace(/\./g, '').split('+')[0];
        return `${username}@gmail.com`;
      }
      return `${parts[0]}@${parts[1]}`;
    };

    const cleanEmail = rawEmail;
    const normEmail = normalizeGmail(cleanEmail);
    const snapshot = restoredSnapshot || await fetchAllDataFromSheet(false, token, true);
    if (!snapshot?.success || snapshot.identity?.email !== cleanEmail) {
      return { success: false, message: snapshot?.error || 'Server belum mengonfirmasi identitas Google. Coba lagi.' };
    }
    if (!token) return { success: false, message: 'Sesi Google tidak ditemukan.' };
    let user = snapshot.identity.user;

    if (user) {
      if (googleAvatar) {
        user = {
          ...user,
          avatar: googleAvatar,
          googleAvatar,
          name: name || user.name,
        };
        setUsers(prev => prev.map(u => (u.id === user.id ? user : u)));
      }

      const appTicket = snapshot.identity.appSession || (restoredSnapshot ? token : '');
      if (!storeAppSession(appTicket)) return { success: false, message: 'Penyimpanan sesi aplikasi tidak tersedia. Izinkan penyimpanan situs ini.' };
      sessionStorage.setItem('lbb_staff_session_expires', String(snapshot.identity.sessionExpiresAt));
      formEntry = null;
      setCurrentUser(user);
      setRole(user.role);
      setCurrentTeamId(null);
      safeSetItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
      safeSetItem(STORAGE_KEYS.ROLE, user.role);
      try { removeItem(STORAGE_KEYS.CURRENT_TEAM_ID); } catch(e) {}
      let targetView = 'landing';
      if (user.role === 'admin') targetView = 'admin';
      else if (user.role === 'superadmin') targetView = 'staff_home';
      else if (user.role === 'checkin') targetView = 'checkin';
      else if (['dp', 'staging'].includes(user.role)) targetView = 'dp';
      else if (['juri', 'penginput'].includes(user.role)) targetView = 'juri';
      else if (['verifikator', 'finalisator'].includes(user.role)) targetView = 'rekap_nilai';
      safeSetItem(STORAGE_KEYS.ACTIVE_VIEW, targetView);
      closeAuthModal(targetView);
      return { success: true, user };
    }

    const currentTeamsList = (snapshot.data?.teams || []).map(normalizeTeamData);
    const matchedTeam = currentTeamsList.find(t => t.email && normalizeGmail(t.email) === normEmail && t.status !== 'rejected')
      || currentTeamsList.find(t => t.email && normalizeGmail(t.email) === normEmail);
    const existingUser = users.find(u => u.role === 'peserta' && u.email && normalizeGmail(u.email) === normEmail);

    if (!matchedTeam) {
      return {
        success: false,
        error: 'not_registered',
        message: settings?.registrationOpen === false
          ? `Email "${cleanEmail}" belum terdaftar. Pendaftaran telah ditutup. Gunakan akun Google yang didaftarkan atau hubungi panitia apabila terdapat kendala akses.`
          : `Email "${cleanEmail}" belum terdaftar di pendaftaran lomba. Silakan daftarkan peleton sekolah Anda terlebih dahulu melalui menu Formulir Pendaftaran.`
      };
    }

    const team = matchedTeam;

    if (team) {
      if (team.status === 'pending') {
        return {
          success: false,
          error: 'pending_approval',
          message: `Pendaftaran peleton ${team.schoolName} (${team.regCode}) masih dalam antrean verifikasi pendaftaran awal dan BELUM DI-ACC oleh Admin. Silakan tunggu persetujuan oleh panitia sekretariat.`
        };
      }
      if (team.status === 'rejected') {
        return {
          success: false,
          error: 'rejected',
          message: `Pendaftaran peleton ${team.schoolName} ditolak oleh panitia. Silakan hubungi Sekretariat Panitia.`
        };
      }

      const appTicket = snapshot.identity.appSession || (restoredSnapshot ? token : '');
      if (!storeAppSession(appTicket)) return { success: false, message: 'Penyimpanan sesi aplikasi tidak tersedia. Izinkan penyimpanan situs ini.' };
      sessionStorage.setItem('lbb_staff_session_expires', String(snapshot.identity.sessionExpiresAt));
      applyCloudSnapshot(snapshot, false, sandbox, team.id);
      const schoolLogoUrl = team.files?.schoolLogo?.url && team.files?.schoolLogo?.url !== '#' && !team.files?.schoolLogo?.url.startsWith('#')
        ? team.files.schoolLogo.url
        : null;

      const resolvedAvatar = schoolLogoUrl
        || googleAvatar
        || existingUser?.googleAvatar
        || (existingUser?.avatar && !existingUser.avatar.includes('dicebear') ? existingUser.avatar : null)
        || `https://ui-avatars.com/api/?name=${encodeURIComponent(team.schoolName)}&background=8B0000&color=fff&bold=true`;

      const user = {
        id: existingUser?.id || `user-${Date.now()}`,
        name: team.officialName || team.coachName || name || existingUser?.name || team.schoolName,
        email: cleanEmail,
        role: 'peserta',
        roleLabel: 'Calon Peserta Resmi',
        teamId: team.id,
        schoolName: team.schoolName,
        avatar: resolvedAvatar,
        googleAvatar: googleAvatar || existingUser?.googleAvatar || null,
      };

      if (!existingUser) {
        setUsers(prev => [user, ...prev]);
      } else {
        setUsers(prev => prev.map(u => (u.id === user.id ? user : u)));
      }
      setCurrentUser(user);
      setRole('peserta');
      setCurrentTeamId(team.id);
      safeSetItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
      safeSetItem(STORAGE_KEYS.ROLE, 'peserta');
      safeSetItem(STORAGE_KEYS.CURRENT_TEAM_ID, team.id);
      safeSetItem(STORAGE_KEYS.ACTIVE_VIEW, 'peserta_dashboard');
      if (formEntry) {
        try {localStorage.setItem('lbb_participant_active_tab','documents');} catch {}
        formEntry=null;
      }
      closeAuthModal('peserta_dashboard');
      return { success: true, user };
    }

    return {
      success: false,
      error: 'unknown',
      message: 'Gagal melakukan otentikasi. Silakan periksa kembali email Anda.'
    };
  }

  function registerUser(name, email, password, requestedRole = 'peserta', schoolName = '') {
    if (!sandbox && currentUser?.role !== 'superadmin') return { success: false, message: 'Gunakan pendaftaran Google.' };
    const cleanEmail = email.trim().toLowerCase();
    const existing = users.find(u => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      return { success: false, message: 'Email sudah terdaftar. Silakan gunakan tab Masuk.' };
    }

    // Security Gate: Self-registration HANYA diizinkan untuk peran 'peserta'
    // Peran panitia (admin/juri/superadmin/dll) wajib didaftarkan melalui superadmin panel
    const isSuperadminCreatingStaff = currentUser?.role === 'superadmin' && ['admin', 'checkin', 'dp', 'juri', 'superadmin', 'penginput', 'verifikator', 'finalisator'].includes(requestedRole);
    const assignedRole = isSuperadminCreatingStaff ? requestedRole : 'peserta';

    const newUser = {
      id: `user-${Date.now()}`,
      name,
      email: cleanEmail,
      role: assignedRole,
      roleLabel:
        assignedRole === 'admin'
          ? 'Panitia Sekretariat'
          : assignedRole === 'checkin'
          ? 'Petugas Basecamp (Check-In & Check-Out)'
          : assignedRole === 'dp'
          ? 'Petugas Daerah Persiapan (DP 1-2)'
          : assignedRole === 'juri'
          ? 'Dewan Juri'
          : assignedRole === 'penginput'
          ? 'Operator Input Nilai Kertas'
          : assignedRole === 'verifikator'
          ? 'Verifikator & Checker Nilai'
          : assignedRole === 'finalisator'
          ? 'Finalisator & Pengesah Rekap Nilai'
          : assignedRole === 'superadmin'
          ? 'Ketua Panitia'
          : 'Official Peserta',
      teamId: null,
      schoolName,
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name || cleanEmail)}&background=${assignedRole === 'peserta' ? '8B0000' : '020617'}&color=${assignedRole === 'peserta' ? 'fff' : 'fbbf24'}&bold=true`,
    };

    setUsers(prev => [newUser, ...prev]);
    if (assignedRole !== 'peserta') {
      saveRecordToSheet('users', newUser).catch(err =>
        console.warn('[CompetitionContext] Sync registerUser to sheet failed:', err)
      );
    }

    if (isSuperadminCreatingStaff) {
      return { success: true, user: newUser };
    }

    setCurrentUser(newUser);
    setRole(newUser.role);

    const targetView =
      newUser.role === 'admin'
        ? 'admin'
        : newUser.role === 'juri'
        ? 'juri'
        : newUser.role === 'superadmin'
        ? 'superadmin'
        : 'peserta_dashboard';

    closeAuthModal(targetView);
    return { success: true, user: newUser };
  }

  useEffect(() => {
    if (sandbox) return;
    let active = true;
    const ticket = sessionToken();
    if (formEntry && ticket) formEntry.secret = '';
    if (formEntry && !ticket && !currentUser) {
      if (!formEntry.secret && !formEntry.request) openAuthModal();
      else {
        formEntry.request ||= fetchAllDataFromSheet(false,formEntry.secret,true);
        formEntry.secret = '';
        formEntry.request.then(async snapshot=>{
          if (!active || sessionToken()) return;
          const id=snapshot?.identity;
          if (!snapshot?.success || id?.role !== 'peserta' || !id.email || !id.appSession) return openAuthModal();
          const result=await loginUser(id.email,null,null,id.appSession,snapshot);
          if(active && !result.success) openAuthModal();
        }).catch(()=>{if(active && !sessionToken()) openAuthModal();});
      }
    }
    if (ticket && !currentUser) {
      fetchAllDataFromSheet(false, ticket).then(async snapshot => {
        if (!active || sessionToken() !== ticket) return;
        if (snapshot?.success && snapshot.identity?.email) {
          const result = await loginUser(snapshot.identity.email, null, null, ticket, snapshot);
          if (active && !result.success) logoutUser();
        } else if (snapshot?.code === 'SESSION_EXPIRED') { logoutUser(); if (formEntry) openAuthModal(); }
      });
    }
    const changed = event => {
      if (event.key === APP_SESSION_KEY && event.oldValue !== event.newValue) {
        // Never keep rendering a previous account; refresh and revalidate the new credential.
        for (const key of [STORAGE_KEYS.CURRENT_USER, STORAGE_KEYS.CURRENT_TEAM_ID, STORAGE_KEYS.ROLE, STORAGE_KEYS.ACTIVE_VIEW, 'lbb_staff_session_expires']) sessionStorage.removeItem(key);
        window.location.reload();
      }
    };
    window.addEventListener('storage', changed);
    return () => { active = false; window.removeEventListener('storage', changed); };
  }, []);

  useEffect(() => {
    const expire = () => {
      logoutUser();
      setActiveView('auth');
      setAuthModal({ isOpen: true, tab: 'login' });
    };
    const failed = event => {
      setCloudSyncStatus('error');
      setWriteError(event.detail || 'Periksa koneksi server.');
    };
    window.addEventListener('lbb-session-expired', expire);
    window.addEventListener('lbb-write-failed', failed);
    return () => {
      window.removeEventListener('lbb-session-expired', expire);
      window.removeEventListener('lbb-write-failed', failed);
    };
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const expiresAt = Number(sessionStorage.getItem('lbb_staff_session_expires') || 0);
    if (!expiresAt) return;
    const check = () => {
      if (Date.now() >= expiresAt) window.dispatchEvent(new Event('lbb-session-expired'));
    };
    check();
    const timer = window.setInterval(check, 30000);
    return () => window.clearInterval(timer);
  }, [currentUser?.email, currentUser?.role]);

  function logoutUser() {
    if (!sandbox) {
      setTeams([]);
      setUsers([]);
      setStaging({});
      setScores({});
      setParticipantScoreMeta(null);
      setSettings(BOOT_SETTINGS);
    }
    setCurrentUser(null);
    setCurrentTeamId(null);
    setRole('publik');
    setActiveView('landing');

    try {
      removeItem(STORAGE_KEYS.CURRENT_USER);
      removeItem(STORAGE_KEYS.CURRENT_TEAM_ID);
      removeItem(STORAGE_KEYS.ACTIVE_VIEW);
      safeSetItem(STORAGE_KEYS.ROLE, 'publik');
      localStorage.removeItem('lbb_participant_active_tab');

      // 1. Matikan GIS auto-select agar Google tidak otomatis memilih akun sebelumnya
      if (typeof window !== 'undefined' && window.google?.accounts?.id?.disableAutoSelect) {
        try {
          window.google.accounts.id.disableAutoSelect();
        } catch (e) {}
      }

      // App ticket only; never store a long-lived Google access or refresh token.
      try {
        const ticket = sessionToken();
        forgetAppSession();
        sessionStorage.removeItem('lbb_staff_session_expires');
        sessionStorage.removeItem('lbb_last_google_token');
        if (ticket) endStaffSession(ticket);
      } catch (e) {}

      // 3. Purge cache profil Google dari CacheStorage PWA
      if (typeof window !== 'undefined' && 'caches' in window) {
        window.caches.keys().then(keys => {
          keys.forEach(k => {
            window.caches.open(k).then(cache => {
              cache.keys().then(requests => {
                requests.forEach(req => {
                  if (req.url.includes('googleapis.com') || req.url.includes('userinfo')) {
                    cache.delete(req);
                  }
                });
              });
            });
          });
        }).catch(() => {});
      }
    } catch (e) {
      console.warn('Error clearing session storage:', e);
    }
  }

  async function addStaffUser({ name, email, role, roleLabel }) {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return { success: false, message: 'Email tidak boleh kosong.' };

    const exists = users.find(u => u.email.toLowerCase() === cleanEmail);
    if (exists) {
      return { success: false, message: `Email ${cleanEmail} sudah terdaftar sebagai ${exists.roleLabel || exists.role}.` };
    }

    const defaultRoleLabels = {
      superadmin: 'Ketua Panitia (Superadmin)',
      admin: 'Panitia Sekretariat (Admin)',
      checkin: 'Petugas Basecamp (Check-In & Check-Out)',
      dp: 'Petugas Daerah Persiapan (DP 1-2)',
      staging: 'Petugas Lapangan / Antrean',
      juri: 'Dewan Juri PBB & Formasi Lapangan',
      penginput: 'Operator Input Nilai Kertas',
      verifikator: 'Verifikator & Checker Nilai',
      finalisator: 'Finalisator & Pengesah Rekap Nilai',
    };

    const newStaff = {
      id: `user-staff-${Date.now()}`,
      name: name?.trim() || cleanEmail.split('@')[0].toUpperCase(),
      email: cleanEmail,
      role: role || 'penginput',
      roleLabel: roleLabel?.trim() || defaultRoleLabels[role] || 'Petugas Resmi LBB',
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name || cleanEmail)}&background=0f172a&color=38bdf8&bold=true`,
      googleAvatar: null,
    };

    const result = await saveRecordToSheet('users', newStaff);
    if (!result.success) return {success:false,message:result.error || 'Data petugas belum tersimpan.'};
    setUsers(prev => [newStaff, ...prev]);
    return { success: true, message: `Petugas ${newStaff.name} (${cleanEmail}) berhasil ditambahkan sebagai ${newStaff.roleLabel}.`, user: newStaff };
  }

  async function updateStaffUser(userId, updates) {
    const targetUser = users.find(u => u.id === userId);
    if (!targetUser) return { success: false, message: 'Petugas tidak ditemukan.' };

    if (updates.email) {
      const cleanEmail = updates.email.trim().toLowerCase();
      const duplicate = users.find(u => u.id !== userId && u.email.toLowerCase() === cleanEmail);
      if (duplicate) {
        return { success: false, message: `Email ${cleanEmail} sudah dipakai oleh petugas lain.` };
      }
      updates.email = cleanEmail;
    }

    const updatedUser = { ...targetUser, ...updates };
    const result = await saveRecordToSheet('users', updatedUser);
    if (!result.success) return {success:false,message:result.error || 'Perubahan belum tersimpan.'};
    setUsers(prev => prev.map(u => (u.id === userId ? updatedUser : u)));

    if (currentUser?.id === userId) {
      setCurrentUser(prev => ({ ...prev, ...updates }));
      if (updates.role) setRole(updates.role);
    }

    return { success: true, message: 'Data petugas dan email role berhasil diperbarui.' };
  }

  async function deleteStaffUser(userId) {
    const targetUser = users.find(u => u.id === userId);
    if (!targetUser) return { success: false, message: 'Petugas tidak ditemukan.' };

    if (targetUser.role === 'superadmin' && ['andiaqillah.2018@student.uny.ac.id', 'tontimuallimin2026@gmail.com'].includes(targetUser.email?.toLowerCase())) {
      return { success: false, message: 'Akun Superadmin Utama tidak dapat dihapus demi keamanan sistem.' };
    }

    const result = await deleteRecordFromSheet('users', userId);
    if (!result.success) return {success:false,message:result.error || 'Pencabutan akses belum tersimpan.'};
    setUsers(prev => prev.filter(u => u.id !== userId));

    if (currentUser?.id === userId) {
      logoutUser();
    }

    return { success: true, message: `Akun ${targetUser.email} berhasil dihapus dari daftar otoritas.` };
  }

  const currentTeam = useMemo(() => {
    let found = null;
    if (currentTeamId) {
      found = teams.find(t => t.id === currentTeamId) || null;
    }
    if (!found && currentUser?.teamId) {
      found = teams.find(t => t.id === currentUser.teamId) || null;
    }
    if (!found && currentUser?.regCode) {
      found = teams.find(t => String(t.regCode || '').trim().toUpperCase() === String(currentUser.regCode).trim().toUpperCase()) || null;
    }
    if (!found && currentUser?.email && currentUser.role === 'peserta') {
      const cleanEmail = currentUser.email.toLowerCase().trim();
      const normalizeGmail = (e) => {
        const parts = String(e || '').trim().toLowerCase().split('@');
        if (parts.length !== 2) return e;
        if (parts[1] === 'gmail.com' || parts[1] === 'googlemail.com') {
          const username = parts[0].replace(/\./g, '').split('+')[0];
          return `${username}@gmail.com`;
        }
        return `${parts[0]}@${parts[1]}`;
      };
      const normEmail = normalizeGmail(cleanEmail);
      found = teams.find(t => t.email && (t.email.toLowerCase().trim() === cleanEmail || normalizeGmail(t.email) === normEmail)) || null;
    }
    if (!found && currentUser?.schoolName && currentUser.role === 'peserta') {
      found = teams.find(t => t.schoolName === currentUser.schoolName) || null;
    }
    if (!found) return null;

    // Di localhost sandbox, tampilkan akun TESTING layaknya akun peserta riil
    // pada kondisi saat ini (pra-Technical Meeting, sudah terverifikasi & lunas)
    // tanpa mengubah data produksi maupun aturan keamanan produksi.
    if (sandbox && currentUser?.role === 'peserta' && isTestingTeam(found)) {
      const previewLogoUrl = '/school-logos-original/11cndR8R7Ss0vyVj9O_5qZEKKgKzHi2Xl.webp';
      return {
        ...found,
        schoolName: 'SD Muhammadiyah Sokonandi',
        platoonName: 'Peleton Inti SD Muhammadiyah Sokonandi',
        address: 'Jl. Sultan Agung No. 14, Pakualaman, Kota Yogyakarta',
        status: 'verified',
        paymentStatus: 'verified',
        feeAmount: found.feeAmount && Number(found.feeAmount) >= 350000 ? found.feeAmount : 350000,
        lotNumber: null,
        chestNumber: '',
        basecampRoom: '',
        basecampNumber: '',
        files: {
          ...(found.files || {}),
          schoolLogo: {
            ...(typeof found.files?.schoolLogo === 'object' ? found.files.schoolLogo : {}),
            url: previewLogoUrl,
            name: 'logo-sd-muhammadiyah-sokonandi.webp',
          },
        },
      };
    }

    return found;
  }, [teams, currentTeamId, currentUser]);

  useEffect(() => {
    if (currentTeam && currentTeam.id !== currentTeamId) {
      setCurrentTeamId(currentTeam.id);
    }
  }, [currentTeam, currentTeamId]);

  function switchRole(targetRole) {
    if (targetRole === 'publik') {
      setRole('publik');
      setActiveView('landing');
      return true;
    }

    if (targetRole === 'peserta') {
      setRole('peserta');
      if (currentTeamId || currentUser?.teamId) {
        setActiveView('peserta_dashboard');
        return true;
      }
      const matched = currentUser?.email ? teams.find(t => t.email?.toLowerCase() === currentUser.email?.toLowerCase()) : null;
      if (matched) {
        setCurrentTeamId(matched.id);
        setActiveView('peserta_dashboard');
        return true;
      }
      setActiveView('peserta_dashboard');
      return true;
    }

    if (currentUser && (currentUser.role === targetRole || currentUser.role === 'superadmin')) {
      setRole(targetRole);
      if (targetRole === 'admin') setActiveView('admin');
      else if (targetRole === 'checkin') setActiveView('checkin');
      else if (targetRole === 'dp') setActiveView('dp');
      else if (['penginput', 'juri'].includes(targetRole)) setActiveView('juri');
      else if (['verifikator', 'finalisator'].includes(targetRole)) setActiveView('rekap_nilai');
      else if (targetRole === 'superadmin') setActiveView('staff_home');
      return true;
    }

    return false;
  }

  function requestRoleAccess(targetRole) {
    if (targetRole === 'publik') {
      switchRole('publik');
      return;
    }

    if (targetRole === 'peserta') {
      if (currentTeam || currentTeamId || currentUser?.role === 'peserta') {
        switchRole('peserta');
      } else {
        openAuthModal('login');
      }
      return;
    }

    if (targetRole === 'announcement') {
      setActiveView('announcement');
      return;
    }

    if (currentUser && (currentUser.role === targetRole || currentUser.role === 'superadmin')) {
      switchRole(targetRole);
      return;
    }

    openAuthModal('login');
  }

  function loginAsTeam(identifier) {
    if (!sandbox) return { success: false, message: 'Masuk dengan akun Google peleton.' };
    const rawInput = String(identifier || '').trim();
    if (!rawInput) {
      return { success: false, message: 'Harap masukkan Kode Pendaftaran, Nomor WhatsApp, atau Email.' };
    }

    const cleanId = rawInput.toLowerCase();
    const normalizeEmailComparison = (em) => {
      if (!em) return '';
      const str = String(em).trim().toLowerCase();
      const parts = str.split('@');
      if (parts.length !== 2) return str;
      const [local, domain] = parts;
      if (domain === 'gmail.com' || domain === 'googlemail.com') {
        return `${local.replace(/\./g, '')}@gmail.com`;
      }
      return str;
    };
    const cleanEmailNormalized = normalizeEmailComparison(cleanId);
    const cleanDigits = cleanId.replace(/\D/g, '');
    const cleanDigitsNormalized = cleanDigits.replace(/^(0|62)/, '');

    const found = teams.find(t => {
      if (t.id && t.id.toLowerCase() === cleanId) return true;
      const teamReg = String(t.regCode || '').trim().toLowerCase();
      if (teamReg && teamReg === cleanId) return true;
      const teamEmail = String(t.email || '').trim().toLowerCase();
      if (teamEmail && (teamEmail === cleanId || normalizeEmailComparison(teamEmail) === cleanEmailNormalized)) return true;
      const teamWa = String(t.waNumber || '').replace(/\D/g, '');
      const teamWaNormalized = teamWa.replace(/^(0|62)/, '');
      if (cleanDigitsNormalized && teamWaNormalized && cleanDigitsNormalized === teamWaNormalized) {
        return true;
      }
      if (cleanDigits && teamWa && cleanDigits === teamWa) {
        return true;
      }
      const teamSchool = String(t.schoolName || '').trim().toLowerCase();
      if (isLocalhostEnvironment() && cleanId.length >= 4 && teamSchool === cleanId) {
        return true;
      }
      return false;
    });

    if (found) {
      if (found.status === 'pending') {
        return {
          success: false,
          error: 'pending_approval',
          message: `Pendaftaran peleton ${found.schoolName} (${found.regCode}) masih dalam antrean verifikasi pendaftaran awal dan BELUM DI-ACC oleh Admin. Silakan tunggu persetujuan oleh panitia sekretariat.`
        };
      }
      if (found.status === 'rejected') {
        return {
          success: false,
          error: 'rejected',
          message: `Pendaftaran peleton ${found.schoolName} ditolak oleh panitia. Silakan hubungi Sekretariat Panitia.`
        };
      }

      setCurrentTeamId(found.id);
      setRole('peserta');
      const schoolLogo = found.files?.schoolLogo?.url && found.files?.schoolLogo?.url !== '#' && !found.files?.schoolLogo?.url.startsWith('#')
        ? found.files.schoolLogo.url
        : null;
      const teamUser = {
        id: `user-team-${found.id}`,
        name: found.officialName || found.schoolName,
        email: found.email || '',
        role: 'peserta',
        roleLabel: 'Official Tim',
        teamId: found.id,
        schoolName: found.schoolName,
        avatar: schoolLogo || `https://ui-avatars.com/api/?name=${encodeURIComponent(found.schoolName)}&background=8B0000&color=fff&bold=true`,
      };
      setUsers(prev => {
        const exists = prev.some(u => u.id === teamUser.id || (teamUser.email && u.email?.toLowerCase() === teamUser.email.toLowerCase()));
        return exists
          ? prev.map(u => (u.id === teamUser.id || (teamUser.email && u.email?.toLowerCase() === teamUser.email.toLowerCase()) ? teamUser : u))
          : [teamUser, ...prev];
      });
      setCurrentUser(teamUser);
      safeSetItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(teamUser));
      safeSetItem(STORAGE_KEYS.CURRENT_TEAM_ID, found.id);
      safeSetItem(STORAGE_KEYS.ROLE, 'peserta');
      safeSetItem(STORAGE_KEYS.ACTIVE_VIEW, 'peserta_dashboard');
      setAuthModal({ isOpen: false, tab: 'login' });
      setActiveView('peserta_dashboard');
      return { success: true, team: found, user: teamUser };
    }
    return { success: false, message: 'Kode Pendaftaran, Nomor WhatsApp, atau Email tidak ditemukan.' };
  }

  function logoutTeam() {
    logoutUser();
  }

  async function saveTrialVisit(trialVisit) {
    const result = await saveRecordToSheet('settings', { id: 'competition_settings', trialVisit });
    if (result.localOnly) {
      const {teamId, status} = trialVisit;
      const field = status === 'checked_in' ? 'checkInTime' : 'checkOutTime';
      const time = new Date().toLocaleTimeString('id-ID', {timeZone:'Asia/Jakarta', hour:'2-digit',minute:'2-digit'});
      setSettings(prev => ({...prev, trialAttendance: {...prev.trialAttendance,
        [teamId]: {...prev.trialAttendance?.[teamId], teamId, status, [field]:time}}}));
      return true;
    }
    if (!result.success || result.trialAttendance?.[trialVisit.teamId]?.status !== trialVisit.status) return false;
    setSettings(prev => ({...prev, trialAttendance:result.trialAttendance}));
    return true;
  }

  async function updateSettings(newSettings) {
    const patch = { ...newSettings };
    if (patch.eventDates) patch.eventDates = { ...settings.eventDates, ...patch.eventDates };
    const saved = await saveRecordToSheet('settings', { id: 'competition_settings', ...patch });
    if (!saved.success) return false;
    setSettings(prev => ({ ...prev, ...patch }));
    return true;
  }

  function resetToSeedData() {
    setTeams(INITIAL_TEAMS);
    setScores(INITIAL_SCORES);
    setSettings(BOOT_SETTINGS);
    setStaging(INITIAL_STAGING);
    resetFieldTimer();
    setRole('publik');
    setActiveView('landing');
    setCurrentTeamId(null);
    removeItem(STORAGE_KEYS.TEAMS);
    removeItem(STORAGE_KEYS.SCORES);
    removeItem(STORAGE_KEYS.SETTINGS);
    removeItem(STORAGE_KEYS.STAGING);
    removeItem(STORAGE_KEYS.ROLE);
    removeItem(STORAGE_KEYS.CURRENT_TEAM_ID);
  }

  // Khusus Localhost & Testing Superadmin: Muat 27 Peleton Dummy Lengkap di Seluruh 8 Menu
  function loadDummyTestingTeams() {
    return loadFullLocalhostDummySuite();
  }

  // Khusus Localhost: Muat Seluruh Skenario Dummy Lengkap 8 Menu (Pendaftaran, TM, Uji Coba, Basecamp, DP, Juri, Rekap, Klasemen)
  function loadFullLocalhostDummySuite() {
    if (!isLocalhostEnvironment()) return { success: false, message: 'Fitur testing ini hanya aktif di lingkungan localhost.' };
    const suite = generateDummyTestingSuite();
    const normalized = suite.teams.map(normalizeTeamData);
    setTeams(normalized);
    setStaging(suite.staging);
    setScores(suite.scores);
    setSettings(prev => ({
      ...prev,
      trialPlan: suite.trialPlan,
      trialSchedulePublished: true,
      trialScheduleRatifiedAt: prev?.trialScheduleRatifiedAt || new Date().toISOString(),
      basecampPublished: true,
      basecampRatifiedAt: prev?.basecampRatifiedAt || '2027-01-16T08:00:00.000Z',
      announcementPublished: true,
    }));
    safeSetItem(STORAGE_KEYS.TEAMS, JSON.stringify(normalized));
    safeSetItem(STORAGE_KEYS.STAGING, JSON.stringify(suite.staging));
    safeSetItem(STORAGE_KEYS.SCORES, JSON.stringify(suite.scores));
    return { success: true, count: normalized.length };
  }

  // Khusus Localhost: Kosongkan Seluruh Data untuk Pengujian Alur Baru dari Nol
  function clearAllLocalhostData() {
    if (!isLocalhostEnvironment()) return { success: false, message: 'Fitur testing ini hanya aktif di lingkungan localhost.' };
    setTeams([]);
    setStaging({});
    setScores({});
    setSettings(BOOT_SETTINGS);
    removeItem(STORAGE_KEYS.TEAMS);
    removeItem(STORAGE_KEYS.STAGING);
    removeItem(STORAGE_KEYS.SCORES);
    return { success: true };
  }

  // Khusus Localhost Sandbox: Isi nilai simulasi realistis untuk seluruh peleton SD & SMP aktif (tidak pernah menyentuh Google Sheet)
  function seedLocalhostSampleScores(sourceTeams = teams) {
    if (!isLocalhostEnvironment()) return { success: false, count: 0 };
    const activeTeams = (sourceTeams || []).filter(t => t && t.status !== 'rejected' && !isTestingTeam(t));
    if (activeTeams.length === 0) return { success: false, count: 0 };

    const nowIso = new Date().toISOString();
    const generated = {};

    ['SD', 'SMP'].forEach((jKey) => {
      const isSD = jKey === 'SD';
      const jTeams = activeTeams.filter(t => t.jenjang === jKey);
      if (jTeams.length === 0) return;

      // Urutan Danton dibuat sedikit berbeda dari Peleton agar simulasi Juara Umum terlihat realistis
      const dantonOrder = jTeams.map((_, i) => i);
      if (dantonOrder.length >= 4) {
        [dantonOrder[0], dantonOrder[1]] = [dantonOrder[1], dantonOrder[0]];
        [dantonOrder[2], dantonOrder[3]] = [dantonOrder[3], dantonOrder[2]];
      }
      const dantonRankByIndex = new Map();
      dantonOrder.forEach((origIdx, rankIdx) => {
        dantonRankByIndex.set(origIdx, rankIdx);
      });

      jTeams.forEach((team, idx) => {
        const basePerJury = isSD ? 2920 : 3760;
        const step = isSD ? 42 : 34;
        const j1P = Math.max(1800, basePerJury - idx * step + ((idx % 3) * 4));
        const j2P = Math.max(1800, basePerJury - idx * step - 6 + ((idx % 2) * 5));
        const j3P = Math.max(1800, basePerJury - idx * step - 3 + (((idx + 1) % 3) * 3));
        const nilaiMurniPeleton = j1P + j2P + j3P;

        // Simulasi penalti realistis pada beberapa peleton agar kolom Penalti terlihat jelas
        const peletonPenalty = idx === 3 ? 50 : idx === 5 ? 25 : idx === 7 ? 50 : 0;
        const nilaiAkhirPeleton = Math.max(0, nilaiMurniPeleton - peletonPenalty);

        const dRank = dantonRankByIndex.get(idx) ?? idx;
        const baseDantonJury = 88.8 - dRank * 1.45;
        const j1D = parseFloat(Math.max(52, baseDantonJury + 0.4).toFixed(2));
        const j2D = parseFloat(Math.max(52, baseDantonJury - 0.3).toFixed(2));
        const j3D = parseFloat(Math.max(52, baseDantonJury + 0.1).toFixed(2));
        const nilaiMurniDanton = parseFloat((j1D + j2D + j3D).toFixed(2));
        const dantonPenalty = dRank === 4 ? 10 : 0;
        const nilaiAkhirDanton = Math.max(0, parseFloat((nilaiMurniDanton - dantonPenalty).toFixed(2)));

        const matScore = Math.max(54, 90 - dRank * 2);
        const vokScore = Math.max(54, 88 - dRank * 2);
        const sikScore = Math.max(54, 86 - dRank * 2);
        const lapScore = Math.max(54, 88 - dRank * 2);

        generated[team.id] = {
          teamId: team.id,
          jenjang: team.jenjang,
          schoolName: team.schoolName,
          juries: {
            pos1: {
              peletonTotal: j1P,
              total: j1P,
              dantonTotal: j1D,
              dantonRubricScores: { materi: matScore, vokal: vokScore, sikap: sikScore, lapangan: lapScore },
            },
            pos2: {
              peletonTotal: j2P,
              total: j2P,
              dantonTotal: j2D,
              dantonRubricScores: { materi: matScore, vokal: vokScore, sikap: sikScore, lapangan: lapScore },
            },
            pos3: {
              peletonTotal: j3P,
              total: j3P,
              dantonTotal: j3D,
              dantonRubricScores: { materi: matScore, vokal: vokScore, sikap: sikScore, lapangan: lapScore },
            },
          },
          pbb: { j1: j1P, j2: j2P, j3: j3P, total: nilaiMurniPeleton },
          danton: { total: nilaiMurniDanton, rubricScores: { materi: matScore * 3, vokal: vokScore * 3 } },
          nilaiMurniPeleton,
          peletonPenalty,
          nilaiAkhirPeleton,
          nilaiMurniDanton,
          dantonPenalty,
          nilaiAkhirDanton,
          penalties: {
            peletonPenalty,
            dantonPenalty,
            totalPenalty: peletonPenalty + dantonPenalty,
            injakGaris: peletonPenalty >= 50 ? 1 : 0,
          },
          penaltiesTotal: peletonPenalty,
          finalScore: parseFloat((nilaiAkhirPeleton + nilaiAkhirDanton).toFixed(2)),
          performanceDuration: isSD ? '08:42' : '09:35',
          durationSeconds: isSD ? 522 : 575,
          status: 'finalized',
          isVerified: true,
          isLocked: true,
          scoredAt: nowIso,
          updatedAt: nowIso,
          isLocalhostSample: true,
        };
      });
    });

    try {
      localStorage.removeItem('lbb_localhost_scores_cleared');
    } catch {}
    setScores(generated);
    return { success: true, count: Object.keys(generated).length };
  }

  function clearLocalhostSampleScores() {
    if (!isLocalhostEnvironment()) return { success: false };
    try {
      localStorage.setItem('lbb_localhost_scores_cleared', '1');
      removeItem(STORAGE_KEYS.SCORES);
    } catch {}
    setScores({});
    return { success: true };
  }

  // Auto-isi nilai simulasi di Localhost saat skor masih kosong (aman, lokal saja, tidak pernah sync ke Google Sheet)
  useEffect(() => {
    if (!isLocalhost) return;
    try {
      if (localStorage.getItem('lbb_localhost_scores_cleared') === '1') return;
    } catch {}
    const activeCount = (teams || []).filter(t => t && t.status !== 'rejected' && !isTestingTeam(t)).length;
    if (activeCount > 0 && Object.keys(scores || {}).length === 0) {
      seedLocalhostSampleScores(teams);
    }
  }, [isLocalhost, teams, scores]);

  // Undi otomatis acak sekaligus untuk seluruh peleton SD & SMP yang belum terpasang
  // Aturan:
  // 1. Pertahankan peleton yang sudah dipasang manual di masing-masing jenjang
  // 2. Slot tiap jenjang diisi rapat dari #01 s.d. #N (tanpa slot bolong)
  function randomizeAllLotNumbers() {
    const shuffle = arr => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const isEligibleForLottery = (t) =>
      isLocalhostEnvironment() ? t.status !== 'rejected' : t.status === 'drawn' || (t.status === 'verified' && checkTeamVerificationEligibility(t).isEligible);

    const assignedLotsByTeamId = new Map();
    let sdCount = 0;
    let smpCount = 0;

    for (const jenjangKey of ['SD', 'SMP']) {
      const eligible = teams.filter(t => t.jenjang === jenjangKey && isEligibleForLottery(t));
      const unassigned = eligible.filter(t => !t.lotNumber);
      const availableLots = availableDrawLots(teams, jenjangKey, unassigned.length);
      if (!availableLots) return { error: 'invalid-draw', totalCount: 0 };

      const shuffledLots = shuffle(availableLots);
      unassigned.forEach((team, idx) => {
        assignedLotsByTeamId.set(team.id, shuffledLots[idx]);
      });

      if (jenjangKey === 'SD') sdCount = unassigned.length;
      if (jenjangKey === 'SMP') smpCount = unassigned.length;
    }

    if (assignedLotsByTeamId.size === 0) {
      return { sdCount: 0, smpCount: 0, totalCount: 0 };
    }

    const nowIso = new Date().toISOString();
    const updatedList = [];

    const nextTeams = teams.map(team => {
      if (!assignedLotsByTeamId.has(team.id)) return team;
      const lot = assignedLotsByTeamId.get(team.id);
      const chest = lot ? getChestNumberByLot(team.jenjang, lot) : '';
      const updated = {
        ...team,
        lotNumber: lot || null,
        estimatedTime: '',
        chestNumber: chest || '',
        status: lot ? 'drawn' : team.status,
        drawTime: nowIso,
        updatedAt: nowIso,
      };
      updatedList.push(updated);
      return updated;
    });

    setTeams(nextTeams);
    if (updatedList.length > 0) {
      bulkSyncToSheet('teams', updatedList).catch(err =>
        console.warn('[CompetitionContext] Sync randomizeAllLotNumbers failed:', err)
      );
    }
    return { sdCount, smpCount, totalCount: updatedList.length };
  }

  // Undi acak hanya untuk jenjang tertentu ('SD' atau 'SMP')
  // Aturan:
  // 1. Pertahankan peleton yang sudah dipasang manual (hanya acak yang belum terpasang)
  // 2. Rapat dari #01 s.d. #N (tanpa slot bolong di tengah jika jumlah peserta < 18)
  function randomizeJenjangLotNumbers(targetJenjang) {
    const shuffle = arr => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };
    const isEligibleForLottery = (t) =>
      isLocalhostEnvironment() ? t.status !== 'rejected' : t.status === 'drawn' || (t.status === 'verified' && checkTeamVerificationEligibility(t).isEligible);

    const eligible = teams.filter(t => t.jenjang === targetJenjang && isEligibleForLottery(t));
    const unassigned = eligible.filter(t => !t.lotNumber);
    const availableLots = availableDrawLots(teams, targetJenjang, unassigned.length);
    if (!availableLots || !unassigned.length) return;

    const lots = shuffle(availableLots);
    let lotIdx = 0;
    const nowIso = new Date().toISOString();
    const updatedList = [];

    const nextTeams = teams.map(team => {
      if (team.jenjang !== targetJenjang || !isEligibleForLottery(team) || team.lotNumber) return team;
      const lot = lots[lotIdx++];
      const chest = lot ? getChestNumberByLot(team.jenjang, lot) : '';
      const updated = {
        ...team,
        lotNumber: lot || null,
        estimatedTime: '',
        chestNumber: chest || '',
        status: lot ? 'drawn' : team.status,
        drawTime: nowIso,
        updatedAt: nowIso,
      };
      updatedList.push(updated);
      return updated;
    });

    setTeams(nextTeams);
    if (updatedList.length > 0) {
      bulkSyncToSheet('teams', updatedList).catch(err =>
        console.warn('[CompetitionContext] Sync randomizeJenjangLotNumbers failed:', err)
      );
    }
  }

  // Reset undian hanya untuk jenjang tertentu ('SD' atau 'SMP')
  function clearJenjangLotNumbers(targetJenjang) {
    const nowIso = new Date().toISOString();
    const updatedList = [];

    const nextTeams = teams.map(team => {
      if (team.jenjang !== targetJenjang || (!team.lotNumber && team.status !== 'drawn')) return team;
      const updated = {
        ...team,
        lotNumber: null,
        estimatedTime: '',
        chestNumber: '',
        status: team.status === 'drawn' ? 'verified' : team.status,
        drawTime: null,
        updatedAt: nowIso,
      };
      updatedList.push(updated);
      return updated;
    });

    setTeams(nextTeams);
    if (updatedList.length > 0) {
      bulkSyncToSheet('teams', updatedList).catch(err =>
        console.warn('[CompetitionContext] Sync clearJenjangLotNumbers failed:', err)
      );
    }
  }

  // Khusus Testing TM: Reset semua undian nomor dada ke belum diundi
  function clearAllLotNumbers() {
    const nowIso = new Date().toISOString();
    const updatedList = [];

    const nextTeams = teams.map(team => {
      if (!team.lotNumber && team.status !== 'drawn') return team;
      const updated = {
        ...team,
        lotNumber: null,
        estimatedTime: '',
        chestNumber: '',
        status: team.status === 'drawn' ? 'verified' : team.status,
        drawTime: null,
        updatedAt: nowIso,
      };
      updatedList.push(updated);
      return updated;
    });

    setTeams(nextTeams);
    if (updatedList.length > 0) {
      bulkSyncToSheet('teams', updatedList).catch(err =>
        console.warn('[CompetitionContext] Sync clearAllLotNumbers failed:', err)
      );
    }
  }

  function openModal(modalName, data = null) {
    setModalData(data);
    if (modalName === 'regWizard') {
      navigateTo('register');
    } else if (modalName === 'statusCheck') {
      navigateTo('status_check');
    } else if (modalName === 'auth') {
      openAuthModal(data?.tab || 'login');
    } else {
      setActiveModal(modalName);
    }
  }

  function closeModal() {
    setActiveModal(null);
    setModalData(null);
    goBack();
  }

  function exportTeamsCSV() {
    const headers = [
      'Kode Registrasi',
      'Nama Sekolah',
      'Jenjang',
      'Kategori',
      'Nama Peleton',
      'Status Verifikasi',
      'No Urut Tampil',
      'Nomor Dada',
      'No Sesi UCL',
      'Ruang Basecamp',
      'Nama Danton',
      'Nama Official / Pembina',
      'No WA',
      'Email',
      'Biaya (Rp)',
      'Status Bayar',
      'Tanggal Daftar'
    ];

    const sanitizeCsvCell = safeCsvCell;

    const formatRegDate = (t) => {
      const raw = t.registeredAt || t.createdAt || t.registrationDate || t.timestamp || t.updatedAt;
      if (!raw) return '-';
      const d = new Date(raw);
      return isNaN(d.getTime()) ? String(raw) : d.toLocaleString('id-ID');
    };

    const rows = visibleTeams.map(t => {
      const stg = staging?.[t.id] || {};
      const roomCode =
        stg.roomName ||
        stg.basecampRoom ||
        stg.room ||
        t.basecampNumber ||
        t.basecampRoom ||
        t.roomName ||
        '-';
      const dantonName = t.roster?.danton?.name || t.dantonName || '-';
      const officialName = t.officialName || t.roster?.officials?.[0]?.name || t.coachName || '-';

      return [
        sanitizeCsvCell(t.regCode),
        sanitizeCsvCell(t.schoolName),
        sanitizeCsvCell(t.jenjang),
        sanitizeCsvCell(t.category),
        sanitizeCsvCell(t.platoonName || '-'),
        sanitizeCsvCell(t.status ? t.status.toUpperCase() : ''),
        sanitizeCsvCell(t.lotNumber || t.queueNumber || '-'),
        sanitizeCsvCell(t.chestNumber || '-'),
        sanitizeCsvCell(t.trialNumber || '-'),
        sanitizeCsvCell(roomCode),
        sanitizeCsvCell(dantonName),
        sanitizeCsvCell(officialName),
        sanitizeCsvCell(t.waNumber),
        sanitizeCsvCell(t.email),
        sanitizeCsvCell(t.feeAmount),
        sanitizeCsvCell(t.paymentStatus),
        sanitizeCsvCell(formatRegDate(t)),
      ];
    });

    const csvBody = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Rekap_Pendaftar_LBB_Muallimin_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // Keep raw rows for sync, backup and the owner's test session only.
  const visibleTeams = useMemo(() => isLocalhost ? teams : teams.filter(t => !isTestingTeam(t)), [teams, isLocalhost]);

  const contextValue = useMemo(
    () => ({
      role,
      activeView,
      setActiveView,
      previousView,
      navigateTo,
      goBack,
      teams: activeView === "superadmin" && role === "superadmin" ? teams : visibleTeams,
      scores,
      settings,
      currentTeam,
      currentTeamId,
      activeModal,
      modalData,

      currentUser,
      setCurrentUser,
      setRole,
      setCurrentTeamId,
      setTeams,
      users,
      authModal,
      authTab,
      setAuthTab,
      openAuthModal,
      closeAuthModal,
      loginUser,
      registerUser,
      logoutUser,
      getUserAvatar: (u = currentUser) => resolveUserAvatar(u, teams),

      addStaffUser,
      updateStaffUser,
      deleteStaffUser,

      switchRole,
      loginAsTeam,
      logoutTeam,
      requestRoleAccess,

      registerTeam,
      updateTeamFiles,
      updateTeamRoster,
      replaceTeamDanton,
      updateTeamProfile,
      updateTeamVehicleSurvey,
      verifyTeam,
      assignLotNumber,
      updateTeamDraw,
      randomizeLotNumbers,
      deleteTeam,

      saveScore,
      saveJuryPostScore,
      saveDraftScore,
      verifyScore,
      finalizeScore,
      unlockScore,
      getAggregatedScore,

      staging,
      updateTeamStaging,
      bulkUpdateTeamStaging,
      checkInBasecamp,
      checkOutBasecamp,
      updateDP1PersonnelInspection,
      passToDP2,
      fieldTimer,
      startFieldTimer,
      pauseFieldTimer,
      resumeFieldTimer,
      resetFieldTimer,
      stopAndSaveFieldTimer,

      updateSettings,
      resetToSeedData,
      loadDummyTestingTeams,
      loadFullLocalhostDummySuite,
      clearAllLocalhostData,
      randomizeAllLotNumbers,
      randomizeJenjangLotNumbers,
      clearJenjangLotNumbers,
      clearAllLotNumbers,
      exportTeamsCSV,
      saveTrialVisit,

      isGoogleSheetConfigured: isGoogleSheetConfigured(),
      cloudSyncStatus,
      lastSyncedAt,
      pingSheetDatabase,
      syncAllToGoogleSheet: async () => {
        if (isLocalhostEnvironment()) {
          console.info('[CompetitionContext] Mode Sandbox Localhost: syncAllToGoogleSheet diblokir agar tidak berdampak ke data asli.');
          return {
            success: false,
            localOnly: true,
            message: 'Mode Sandbox Localhost: Pengiriman data ke Google Sheet diblokir agar data asli tetap aman.'
          };
        }
        setCloudSyncStatus('syncing');
        const results = {};
        if (teams.length > 0) {
          results.teams = await bulkSyncToSheet('teams', teams);
        }
        const scoreArray = Object.values(scores).map(s => ({ id: s.teamId, ...s }));
        if (currentUser?.role === 'superadmin' && scoreArray.length > 0) {
          results.scores = await bulkSyncToSheet('scores', scoreArray);
        }
        const stagingArray = Object.values(staging).map(st => ({ id: st.teamId || st.id, ...st }));
        if (stagingArray.length > 0) {
          results.staging = await bulkSyncToSheet('staging', stagingArray);
        }
        const staffUsers = users.filter(u => u && u.role && u.role !== 'peserta');
        if (currentUser?.role === 'superadmin' && staffUsers.length > 0) {
          results.users = await bulkSyncToSheet('users', staffUsers);
        }
        results.settings = await saveRecordToSheet('settings', { id: 'competition_settings', ...settings });
        const ok = Object.values(results).every(result => result?.success);
        if (ok) setLastSyncedAt(new Date().toISOString());
        setCloudSyncStatus(ok ? 'synced' : 'error');
        return results;
      },
      pullFromGoogleSheet: async () => {
        const isStaffOrJury = ['admin', 'juri', 'superadmin', 'penginput', 'verifikator', 'finalisator'].includes(role);
        const allowScoresSync = isStaffOrJury || Boolean(settings.announcementPublished);
        const participantTeamId = role === 'peserta' ? (currentUser?.teamId || currentTeamId || null) : null;
        setCloudSyncStatus('syncing');
        const res = await fetchAllDataFromSheet(allowScoresSync);
        if (res && res.success && res.data) {
          applyCloudSnapshot(res, allowScoresSync, isLocalhostEnvironment(), participantTeamId);
          if (!allowScoresSync && participantTeamId && currentUser?.email && !Array.isArray(res.data.scores)) {
            const teamScoreRes = await fetchParticipantTeamScore(participantTeamId, currentUser.email);
            if (teamScoreRes?.success) {
              setParticipantScoreMeta({
                isReleased: Boolean(teamScoreRes.released),
                canShowRank: Boolean(teamScoreRes.canShowRank),
                isFinalized: Boolean(teamScoreRes.isFinalized),
                hasPerformed: Boolean(teamScoreRes.finishedAt || teamScoreRes.isFinalized),
                reason: teamScoreRes.reason || 'not_performed',
                finishedAtIso: teamScoreRes.finishedAt || null,
                releaseAtIso: teamScoreRes.releaseAt || null,
                remainingMs: Number(teamScoreRes.remainingMs || 0),
              });
              if (teamScoreRes.released && teamScoreRes.data) {
                setScores({ [participantTeamId]: teamScoreRes.data });
              }
            }
          }
          if (isLocalhostEnvironment()) {
            return { ...res, sandboxClone: true };
          }
        } else {
          setCloudSyncStatus('error');
        }
        return res;
      },

      participantScoreMeta,

      openModal,
      closeModal,

      adminActiveTab,
      setAdminActiveTab,
      stagingActiveMode,
      setStagingActiveMode,
      stagingBasecampAction,
      setStagingBasecampAction,
      navigateToStage,
      canAccessStage,

      // Registration Timing & Localhost Bypass Access
      isLocalhost,
      isRegistrationStarted,
      canAccessRegistration,
      seedLocalhostSampleScores,
      clearLocalhostSampleScores,
    }),
    [
      role,
      activeView,
      previousView,
      teams,
      scores,
      settings,
      currentTeam,
      currentTeamId,
      activeModal,
      modalData,
      currentUser,
      users,
      authModal,
      authTab,
      staging,
      fieldTimer,
      adminActiveTab,
      stagingActiveMode,
      stagingBasecampAction,
      isLocalhost,
      isRegistrationStarted,
      canAccessRegistration,
      cloudSyncStatus,
      lastSyncedAt,
      participantScoreMeta,
      applyCloudSnapshot,
    ]
  );

  return (
    <CompetitionContext.Provider value={contextValue}>
      {children}
      {writeError && (
        <div role="alert" className="fixed bottom-3 inset-x-3 mx-auto z-[99999] max-w-xl rounded-xl bg-red-950 text-white p-4 shadow-xl">
          <strong>Perubahan belum terkonfirmasi.</strong> {writeError}
          <p className="text-sm">Periksa kembali data sebelum melanjutkan.</p>
          <button type="button" className="mt-2 underline" onClick={() => setWriteError('')}>Tutup</button>
        </div>
      )}
    </CompetitionContext.Provider>
  );
}

export function useCompetition() {
  const context = useContext(CompetitionContext);
  if (!context) {
    throw new Error('useCompetition must be used within a CompetitionProvider');
  }
  return context;
}
