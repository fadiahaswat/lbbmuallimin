// Fixed 2027 lineup after registration closed; independent of the historical
// registration quota and how many rosters have already passed verification.
export const LOTTERY_CHEST_MAP = Object.freeze({
  SD: Object.freeze(['111','113','115','117','119','131','133','135','137']),
  SMP: Object.freeze(['222','224','226','228','240','242','244','246','248','260','262','264','266','268','280','282','284','286']),
});

export function getChestNumberByLot(jenjang, lot) {
  const n = Number(lot);
  if (!Number.isInteger(n) || n < 1) return '';
  const key = String(jenjang).toUpperCase().split('/')[0].trim();
  return LOTTERY_CHEST_MAP[key]?.[n - 1] || '';
}

export function ceremonyRange(jenjang) {
  const last = Math.min(10, LOTTERY_CHEST_MAP[jenjang].length);
  return [last - 4, last];
}

export function isCeremonyLot(jenjang, lot) {
  if (!getChestNumberByLot(jenjang, lot)) return false;
  const [first, last] = ceremonyRange(String(jenjang).toUpperCase().split('/')[0].trim());
  return lot >= first && lot <= last;
}

export function resolveTeamLot(team) {
  if (team.lotNumber) return Number(team.lotNumber);
  const bib = String(team.chestNumber || '').trim().replace(new RegExp('^' + (team.jenjang === 'SD' ? 'SD' : 'SMP') + '-', 'i'), '');
  return (LOTTERY_CHEST_MAP[team.jenjang]?.indexOf(bib) ?? -1) + 1;
}

// Reserve manual draws before shuffling. Never truncate or partially draw a
// group when the submitted list exceeds the fixed number of available slots.
export function availableDrawLots(teams, jenjang, needed) {
  const reserved = teams.filter(t => t.jenjang === jenjang && t.lotNumber).map(t => Number(t.lotNumber));
  if (reserved.some(n => !getChestNumberByLot(jenjang, n)) || new Set(reserved).size !== reserved.length) return null;
  const free = LOTTERY_CHEST_MAP[jenjang].map((_, i) => i + 1).filter(n => !reserved.includes(n));
  return free.length < needed ? null : free.slice(0, needed);
}
