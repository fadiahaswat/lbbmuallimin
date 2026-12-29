import { saveRecordToSheet, bulkSyncToSheet, deleteRecordFromSheet } from '../services/sheetService.js';
import { generatePersonnels } from '../data/seedData.js';
import { checkTeamVerificationEligibility, getChestNumberByLot, getOccupiedSlotCount, canFillRegistrationForm, findTeamByEmail, isLocalhostEnvironment, isTestingTeam } from './competitionHelpers.js';
import { EVENT } from '../config.js';
import { appAlert } from '../utils/appDialog.js';

export function createTeamActions({ teams, setTeams, scores, setScores, setStaging, setCurrentUser, setUsers, settings }) {
  async function registerTeam(newTeamData, registrationToken) {
    if (!canFillRegistrationForm(EVENT.REGISTRATION_START)) {
      throw new Error('Pendaftaran daring baru dibuka resmi pada 26 Oktober 2026 pukul 00.00 WIB.');
    }

    const jenjang = (newTeamData.jenjang || 'SMP').toUpperCase();
    const maxQuota = jenjang === 'SD' ? (settings?.quotaSD || 18) : (settings?.quotaSMP || 18);
    const activeTeamsInJenjang = (teams || []).filter(t => t.jenjang === jenjang && t.status !== 'rejected' && !isTestingTeam(t));
    if (activeTeamsInJenjang.length >= maxQuota) {
      throw new Error(`Pendaftaran ditolak: Kuota peserta untuk jenjang ${jenjang}/Sederajat telah penuh (${maxQuota} peleton).`);
    }

    const cleanEmail = (newTeamData.email || '').trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Email akun peleton wajib dihubungkan melalui Google Sign-In.');
    }

    const duplicateTeam = findTeamByEmail(cleanEmail, teams);
    if (duplicateTeam) {
      throw new Error(
        `Email "${cleanEmail}" sudah digunakan oleh "${duplicateTeam.schoolName || 'peleton lain'}". 1 peleton 1 Gmail, tidak bisa 1 email 2 peleton. Silakan isi email yang lain.`
      );
    }
    
    const random = crypto.getRandomValues(new Uint32Array(2));
    const [timePart, randPart] = Array.from(random, n => n.toString(36).toUpperCase().padStart(4, '0').slice(-4));
    const regCode = `LBB27-${jenjang}-${timePart}-${randPart}`;
    const id = `TEAM-${jenjang}-${Date.now()}-${randPart}`;

    const nowIso = new Date().toISOString();
    const baseRoster = generatePersonnels(newTeamData.schoolName, jenjang, 'Anggota', newTeamData.dantonName);
    if (Array.isArray(baseRoster.officials) && baseRoster.officials.length > 0) {
      baseRoster.officials[0] = {
        ...baseRoster.officials[0],
        name: newTeamData.officialName || baseRoster.officials[0].name || '',
        phone: newTeamData.waNumber || baseRoster.officials[0].phone || '',
      };
    }

    const createdTeam = {
      id,
      regCode,
      schoolName: newTeamData.schoolName,
      schoolBaseName: newTeamData.schoolBaseName || newTeamData.schoolName,
      teamUnit: newTeamData.teamUnit || 'Tim A',
      jenjang: newTeamData.jenjang,
      teamType: newTeamData.teamType || 'Homogen',
      homogenGender: newTeamData.homogenGender || '',
      category: newTeamData.category || newTeamData.teamType || 'Homogen',
      platoonName: newTeamData.schoolName || newTeamData.platoonName || '',
      dantonName: newTeamData.dantonName || '',
      officialName: newTeamData.officialName || '',
      waNumber: newTeamData.waNumber || '',
      email: (newTeamData.email || '').trim().toLowerCase(),
      address: newTeamData.address || newTeamData.schoolAddress || '',
      schoolAddress: newTeamData.schoolAddress || newTeamData.address || '',
      schoolRegion: newTeamData.schoolRegion || newTeamData.city || '',
      city: newTeamData.city || newTeamData.schoolRegion || '',
      status: 'pending',
      lotNumber: null,
      drawTime: null,
      registeredAt: nowIso,
      updatedAt: nowIso,
      wave: newTeamData.wave || 2,
      feeAmount: newTeamData.feeAmount || 400108,
      paymentStatus: 'unverified',
      files: {
        schoolLogo: newTeamData.files?.schoolLogo || null,
        dantonCard: newTeamData.files?.dantonCard || null,
        officialKtp: newTeamData.files?.officialKtp || null,
        paymentProof: newTeamData.files?.paymentProof || null,
        integrityPact: newTeamData.files?.integrityPact || null,
        recommendationLetter: newTeamData.files?.recommendationLetter || null,
      },
      revisionNote: '',
      roster: baseRoster,
    };

    const saved = await saveRecordToSheet('teams', createdTeam, registrationToken);
    if (!saved?.success) {
      throw new Error(saved?.error || 'Pendaftaran belum terkonfirmasi. Periksa koneksi dan coba lagi.');
    }
    setTeams(prev => [createdTeam, ...prev]);

    return createdTeam;
  }

  function updateTeamFiles(teamId, fileKey, fileData) {
    let updatedTeam = null;
    const nowIso = new Date().toISOString();

    setTeams(prev =>
      prev.map(team => {
        if (team.id === teamId) {
          const updatedFiles = {
            ...team.files,
            [fileKey]: fileData,
          };
          const nextStatus = (team.status === 'revision' && fileData && fileData.url) ? 'registered' : team.status;
          updatedTeam = {
            ...team,
            files: updatedFiles,
            status: nextStatus,
            updatedAt: nowIso,
          };
          return updatedTeam;
        }
        return team;
      })
    );

    if (fileKey === 'schoolLogo' && fileData?.url && fileData.url !== '#' && !fileData.url.startsWith('#')) {
      setCurrentUser(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          avatar: fileData.url,
        };
      });
      setUsers(prev =>
        prev.map(u => (u.teamId === teamId ? { ...u, avatar: fileData.url } : u))
      );
    }

    const fallbackTeam = teams.find(t => t.id === teamId);
    const toSave = updatedTeam || (fallbackTeam ? {
      ...fallbackTeam,
      files: { ...fallbackTeam.files, [fileKey]: fileData },
      status: fallbackTeam.status === 'revision' ? 'registered' : fallbackTeam.status,
      updatedAt: nowIso,
    } : null);

    if (toSave) {
      saveRecordToSheet('teams', toSave).catch(err =>
        console.warn('[CompetitionContext] Sync file update failed:', err)
      );
    }
  }

  function updateTeamRoster(teamId, newRoster) {
    let updatedTeam = null;
    const nowIso = new Date().toISOString();

    const applyRosterUpdate = (team) => ({
      ...team,
      roster: newRoster,
      dantonName: newRoster?.danton?.name || team.dantonName,
      updatedAt: nowIso,
    });

    setTeams(prev =>
      prev.map(team => {
        if (team.id === teamId) {
          updatedTeam = applyRosterUpdate(team);
          return updatedTeam;
        }
        return team;
      })
    );

    const fallbackTeam = teams.find(t => t.id === teamId);
    const toSave = updatedTeam || (fallbackTeam ? applyRosterUpdate(fallbackTeam) : null);

    if (toSave) {
      saveRecordToSheet('teams', toSave).catch(err =>
        console.warn('[CompetitionContext] Sync updateTeamRoster failed:', err)
      );
    }
  }

  function replaceTeamDanton(teamId, payload = {}) {
    let updatedTeam = null;
    const nowIso = new Date().toISOString();
    const {
      mode = 'new',
      newDanton = {},
      swapTarget = null,
      dantonCardFile = null,
      reason = '',
    } = payload;

    const pickPersonFields = (person = {}) => ({
      name: (person?.name || '').trim(),
      nisn: (person?.nisn || '').trim(),
      class: person?.class || '',
      birthPlace: (person?.birthPlace || '').trim(),
      birthDate: person?.birthDate || '',
      medicalHistory: (person?.medicalHistory || '').trim(),
      photo: person?.photo || null,
    });

    const applyDantonReplace = (team) => {
      const existingRoster = team.roster || {};
      const currentDanton = pickPersonFields({
        ...existingRoster.danton,
        name: existingRoster.danton?.name || team.dantonName || '',
      });

      const nextPasukan = Array.isArray(existingRoster.pasukan)
        ? existingRoster.pasukan.map(p => ({ ...p }))
        : [];
      const nextCadangan = Array.isArray(existingRoster.cadangan)
        ? existingRoster.cadangan.map(c => ({ ...c }))
        : [];
      const nextOfficials = Array.isArray(existingRoster.officials)
        ? existingRoster.officials.map(o => ({ ...o }))
        : [];

      let nextDanton = currentDanton;
      let swappedWithLabel = '';

      if (mode === 'swap' && swapTarget) {
        if (swapTarget.type === 'pasukan') {
          const pIdx = nextPasukan.findIndex(p => p.id === swapTarget.id);
          if (pIdx !== -1) {
            const targetData = pickPersonFields(nextPasukan[pIdx]);
            nextDanton = {
              ...targetData,
              ...(newDanton?.photo ? { photo: newDanton.photo } : {}),
            };
            nextPasukan[pIdx] = {
              ...nextPasukan[pIdx],
              ...currentDanton,
            };
            swappedWithLabel =
              swapTarget.label ||
              `Saf ${nextPasukan[pIdx].safNumber} Banjar ${nextPasukan[pIdx].banjarNumber}`;
          }
        } else if (swapTarget.type === 'cadangan') {
          const cIdx = Number(swapTarget.index);
          if (Number.isInteger(cIdx) && nextCadangan[cIdx] !== undefined) {
            const targetData = pickPersonFields(nextCadangan[cIdx]);
            nextDanton = {
              ...targetData,
              ...(newDanton?.photo ? { photo: newDanton.photo } : {}),
            };
            nextCadangan[cIdx] = {
              ...nextCadangan[cIdx],
              ...currentDanton,
            };
            swappedWithLabel = swapTarget.label || `Cadangan ${cIdx + 1}`;
          }
        }
      } else {
        nextDanton = pickPersonFields({
          ...newDanton,
          name: (newDanton?.name || '').trim().toUpperCase(),
        });
      }

      const nextFiles = dantonCardFile
        ? { ...(team.files || {}), dantonCard: dantonCardFile }
        : team.files;

      const historyEntry = {
        id: `dch-${Date.now()}`,
        changedAt: nowIso,
        mode,
        previousName: currentDanton.name || '-',
        newName: nextDanton.name || '-',
        swappedWithLabel,
        reason: (reason || '').trim(),
        cardUpdated: Boolean(dantonCardFile),
      };

      const prevHistory = Array.isArray(team.dantonChangeHistory) ? team.dantonChangeHistory : [];

      return {
        ...team,
        dantonName: nextDanton.name || team.dantonName,
        roster: {
          ...existingRoster,
          danton: {
            ...(existingRoster.danton || {}),
            ...nextDanton,
          },
          pasukan: nextPasukan,
          cadangan: nextCadangan,
          officials: nextOfficials,
        },
        files: nextFiles,
        dantonChangeHistory: [historyEntry, ...prevHistory].slice(0, 20),
        updatedAt: nowIso,
      };
    };

    setTeams(prev =>
      prev.map(team => {
        if (team.id === teamId) {
          updatedTeam = applyDantonReplace(team);
          return updatedTeam;
        }
        return team;
      })
    );

    const fallbackTeam = teams.find(t => t.id === teamId);
    const toSave = updatedTeam || (fallbackTeam ? applyDantonReplace(fallbackTeam) : null);

    if (toSave) {
      saveRecordToSheet('teams', toSave).catch(err =>
        console.warn('[CompetitionContext] Sync replaceTeamDanton failed:', err)
      );
    }

    return { success: Boolean(toSave), team: toSave };
  }

  function updateTeamProfile(teamId, profileData) {
    let updatedTeam = null;
    const nowIso = new Date().toISOString();

    const applyProfileUpdate = (team) => {
      const nextCity =
        profileData.city !== undefined
          ? profileData.city
          : profileData.schoolRegion !== undefined
            ? profileData.schoolRegion
            : team.city;
      const nextRegion =
        profileData.schoolRegion !== undefined
          ? profileData.schoolRegion
          : profileData.city !== undefined
            ? profileData.city
            : team.schoolRegion;
      const nextOfficialName =
        profileData.officialName !== undefined ? profileData.officialName : team.officialName;
      const nextWa = profileData.waNumber !== undefined ? profileData.waNumber : team.waNumber;
      const nextSchoolAddress =
        profileData.schoolAddress !== undefined
          ? profileData.schoolAddress
          : profileData.address !== undefined
            ? profileData.address
            : team.schoolAddress || team.address || '';
      const nextFullAddress =
        profileData.address !== undefined
          ? profileData.address
          : nextSchoolAddress
            ? (nextRegion && !nextSchoolAddress.toLowerCase().includes(nextRegion.toLowerCase())
                ? `${nextSchoolAddress}, ${nextRegion}`
                : nextSchoolAddress)
            : team.address || '';

      const nextSchoolName =
        profileData.schoolName !== undefined ? profileData.schoolName : team.schoolName;
      const nextSchoolBaseName =
        profileData.schoolBaseName !== undefined
          ? profileData.schoolBaseName
          : team.schoolBaseName || nextSchoolName;
      const nextTeamUnit =
        profileData.teamUnit !== undefined ? profileData.teamUnit : team.teamUnit || 'Tunggal';
      const nextJenjang =
        profileData.jenjang !== undefined ? profileData.jenjang : team.jenjang || 'SMP';
      const nextTeamType =
        profileData.teamType !== undefined ? profileData.teamType : team.teamType;
      const nextHomogenGender =
        profileData.homogenGender !== undefined ? profileData.homogenGender : team.homogenGender;
      const nextCategory =
        profileData.category !== undefined ? profileData.category : team.category;
      const nextPlatoonName =
        profileData.platoonName !== undefined ? profileData.platoonName : team.platoonName;
      const nextDantonName =
        profileData.dantonName !== undefined ? profileData.dantonName : team.dantonName;

      let nextRoster = team.roster;
      if (team.roster) {
        const updatedOfficials =
          Array.isArray(team.roster.officials) && team.roster.officials.length > 0
            ? team.roster.officials.map((off, idx) =>
                idx === 0
                  ? {
                      ...off,
                      name: nextOfficialName || off.name || '',
                      phone: nextWa || off.phone || '',
                    }
                  : off
              )
            : team.roster.officials;

        const updatedDanton =
          profileData.dantonName !== undefined && team.roster.danton
            ? { ...team.roster.danton, name: nextDantonName || team.roster.danton.name || '' }
            : team.roster.danton;

        nextRoster = {
          ...team.roster,
          ...(updatedOfficials ? { officials: updatedOfficials } : {}),
          ...(updatedDanton ? { danton: updatedDanton } : {}),
        };
      }

      return {
        ...team,
        ...profileData,
        schoolName: nextSchoolName,
        schoolBaseName: nextSchoolBaseName,
        teamUnit: nextTeamUnit,
        jenjang: nextJenjang,
        teamType: nextTeamType,
        homogenGender: nextHomogenGender,
        category: nextCategory,
        city: nextCity,
        schoolRegion: nextRegion,
        province: profileData.province !== undefined ? profileData.province : team.province,
        address: nextFullAddress,
        schoolAddress: nextSchoolAddress,
        waNumber: nextWa,
        officialName: nextOfficialName,
        dantonName: nextDantonName,
        platoonName: nextPlatoonName,
        roster: nextRoster,
        updatedAt: nowIso,
      };
    };

    setTeams(prev =>
      prev.map(team => {
        if (team.id === teamId) {
          updatedTeam = applyProfileUpdate(team);
          return updatedTeam;
        }
        return team;
      })
    );

    const fallbackTeam = teams.find(t => t.id === teamId);
    const toSave = updatedTeam || (fallbackTeam ? applyProfileUpdate(fallbackTeam) : null);

    if (toSave && setCurrentUser) {
      setCurrentUser(prev => {
        if (!prev || prev.teamId !== teamId) return prev;
        return {
          ...prev,
          schoolName: toSave.schoolName || prev.schoolName,
          name: toSave.officialName || toSave.schoolName || prev.name,
        };
      });
    }

    if (toSave) {
      saveRecordToSheet('teams', toSave).catch(err =>
        console.warn('[CompetitionContext] Sync updateTeamProfile failed:', err)
      );
    }
    return { success: true, team: toSave };
  }

  function updateTeamVehicleSurvey(teamId, agendaKey, surveyData) {
    let updatedTeam = null;
    const nowIso = new Date().toISOString();

    const applySurveyUpdate = (team) => {
      const existingSurveys = team.vehicleSurveys || {};
      const updatedSurveys = {
        ...existingSurveys,
        [agendaKey]: {
          ...(existingSurveys[agendaKey] || {}),
          ...surveyData,
          updatedAt: nowIso
        }
      };
      return {
        ...team,
        vehicleSurveys: updatedSurveys,
        updatedAt: nowIso,
      };
    };

    setTeams(prev =>
      prev.map(team => {
        if (team.id === teamId) {
          updatedTeam = applySurveyUpdate(team);
          return updatedTeam;
        }
        return team;
      })
    );

    const fallbackTeam = teams.find(t => t.id === teamId);
    const toSave = updatedTeam || (fallbackTeam ? applySurveyUpdate(fallbackTeam) : null);

    if (toSave) {
      saveRecordToSheet('teams', toSave).catch(err =>
        console.warn('[CompetitionContext] Sync vehicleSurveys failed:', err)
      );
    }
  }

  async function verifyTeam(teamId, newStatus, note = '') {
    if (newStatus === 'verified') {
      const targetTeam = teams.find(t => t.id === teamId);
      if (targetTeam && !isLocalhostEnvironment()) {
        const check = checkTeamVerificationEligibility(targetTeam);
        if (!check.isEligible) {
          console.warn('[CompetitionContext] Peleton belum memenuhi syarat verifikasi:', check.issues);
          return { success: false, issues: check.issues };
        }
      }
    }

    const nowIso = new Date().toISOString();
    const applyVerifyUpdate = (team) => {
      const nextPaymentStatus = (newStatus === 'registered' || newStatus === 'verified' || newStatus === 'drawn') 
        ? 'paid' 
        : (newStatus === 'pending' ? 'unverified' : team.paymentStatus);

      return {
        ...team,
        status: newStatus,
        paymentStatus: nextPaymentStatus,
        revisionNote: note,
        updatedAt: nowIso,
      };
    };

    const team = teams.find(t => t.id === teamId);
    if (!team) return { success: false };
    const updated = applyVerifyUpdate(team);
    const saved = await saveRecordToSheet('teams', updated);
    if (!saved.success) return saved;
    setTeams(prev => prev.map(t => t.id === teamId ? updated : t));
    return { success: true };
  }

  function assignLotNumber(teamId, lotNumber, chestNumber = undefined, estimatedTime = undefined, basecampNumber = undefined) {
    const target = teams.find(t => t.id === teamId);
    const num = (lotNumber !== undefined && lotNumber !== '' && lotNumber !== null) ? parseInt(lotNumber, 10) : null;
    
    if (num && (!target || !getChestNumberByLot(target.jenjang,num) ||
      (chestNumber && String(chestNumber).trim().replace(/^(SD|SMP)-/,'') !== getChestNumberByLot(target.jenjang,num)))) {
      appAlert('Nomor undian atau nomor dada tidak masuk dalam pool resmi.', {title:'Nomor tidak sah',variant:'warning'});
      return {success:false,issues:['Nomor di luar pool resmi']};
    }
    // Validasi ketat: Peleton HANYA bisa diundi jika berkas & biodata (Danton, 21 Pasukan, Surat Rekomendasi) sudah lengkap
    // Khusus localhost: bypass validasi kelengkapan untuk pengujian
    if (num && target && !isLocalhostEnvironment()) {
      const eligibility = checkTeamVerificationEligibility(target);
      if (!eligibility.isEligible) {
        console.warn(`[CompetitionContext] Peleton ${target.schoolName} belum dapat diundi:`, eligibility.issues);
        appAlert(`Peleton belum dapat diundi karena belum lengkap:\n\n• ${eligibility.issues.join('\n• ')}`, { title: 'Belum Dapat Diundi', variant: 'warning' });
        return { success: false, issues: eligibility.issues };
      }
    }

    let updatedTeam = null;
    const nowIso = new Date().toISOString();

    const applyLotUpdate = (team) => {
      const defaultChestFromLot = num ? getChestNumberByLot(team.jenjang, num) : '';
      let chest = team.chestNumber || '';
      if (chestNumber !== undefined) {
        chest = defaultChestFromLot;
      } else if (num) {
        chest = defaultChestFromLot;
      } else {
        chest = '';
      }

      const estTime = (estimatedTime !== undefined) ? (estimatedTime ? String(estimatedTime).trim() : '') : (team.estimatedTime || '');
      const basecamp = (basecampNumber !== undefined) ? (basecampNumber ? String(basecampNumber).trim() : '') : (team.basecampNumber || '');
      const nextStatus = num ? 'drawn' : (team.status === 'drawn' ? 'verified' : team.status);
      return {
        ...team,
        lotNumber: num,
        chestNumber: chest,
        estimatedTime: estTime,
        basecampNumber: basecamp,
        status: nextStatus,
        drawTime: num ? nowIso : null,
        updatedAt: nowIso,
      };
    };

    setTeams(prev =>
      prev.map(team => {
        if (team.id === teamId) {
          updatedTeam = applyLotUpdate(team);
          return updatedTeam;
        }
        return team;
      })
    );

    const fallbackTeam = target || teams.find(t => t.id === teamId);
    const toSave = updatedTeam || (fallbackTeam ? applyLotUpdate(fallbackTeam) : null);

    if (toSave) {
      saveRecordToSheet('teams', toSave).catch(err =>
        console.warn('[CompetitionContext] Sync assignLot failed:', err)
      );
    }
    return { success: true, team: toSave };
  }

  function updateTeamDraw(teamId, lotNumber, chestNumber, estimatedTime, basecampNumber) {
    return assignLotNumber(teamId, lotNumber, chestNumber, estimatedTime, basecampNumber);
  }

  function randomizeLotNumbers(jenjang) {
    const eligibleTeams = teams.filter(t => t.jenjang === jenjang && (t.status === 'verified' || t.status === 'drawn'));
    if (eligibleTeams.length === 0) return 0;
    if (eligibleTeams.length > getOccupiedSlotCount(jenjang)) { appAlert("Jumlah peleton melebihi pool undian resmi; periksa data.",{variant:"warning"}); return 0; }

    const numbers = Array.from({ length: eligibleTeams.length }, (_, i) => i + 1);
    for (let i = numbers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
    }

    const idToNumber = {};
    eligibleTeams.forEach((t, idx) => {
      idToNumber[t.id] = numbers[idx];
    });

    const nowIso = new Date().toISOString();
    const updatedList = eligibleTeams.map(t => {
      const lotNum = idToNumber[t.id];
      const autoChest = getChestNumberByLot(t.jenjang, lotNum);
      return {
        ...t,
        lotNumber: lotNum,
        chestNumber: autoChest || t.chestNumber || '',
        status: 'drawn',
        drawTime: nowIso,
        updatedAt: nowIso,
      };
    });

    const updatedById = new Map(updatedList.map(u => [u.id, u]));

    setTeams(prev =>
      prev.map(t => updatedById.get(t.id) || t)
    );

    if (updatedList.length > 0) {
      bulkSyncToSheet('teams', updatedList).catch(err =>
        console.warn('[CompetitionContext] Sync randomizeLot bulk failed:', err)
      );
    }

    return eligibleTeams.length;
  }

  function deleteTeam(teamId) {
    setTeams(prev => prev.filter(t => t.id !== teamId));
    deleteRecordFromSheet('teams', teamId).catch(err =>
      console.warn('[CompetitionContext] Sync deleteTeam failed:', err)
    );
    if (scores[teamId]) {
      setScores(prev => {
        const next = { ...prev };
        delete next[teamId];
        return next;
      });
      deleteRecordFromSheet('scores', teamId).catch(err =>
        console.warn('[CompetitionContext] Sync deleteScore failed:', err)
      );
    }
    if (setStaging) {
      setStaging(prev => {
        if (!prev || !prev[teamId]) return prev;
        const next = { ...prev };
        delete next[teamId];
        return next;
      });
      deleteRecordFromSheet('staging', teamId).catch(err =>
        console.warn('[CompetitionContext] Sync deleteStaging failed:', err)
      );
    }
  }

  return {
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
  };
}
