import { calendarDaysWib } from '../../../data/tmSchedule.mjs';
// The competition requires a commander and 21 core members. Reserve slots (0–3)
// are optional; an unused slot must not reduce required completion.
export function requiredReadiness(hasDanton, coreCount, documentCount) {
  const completed = Number(Boolean(hasDanton)) + Math.min(21, Math.max(0, coreCount)) + Math.min(4, Math.max(0, documentCount));
  return Math.round(completed / 26 * 100);
}

export function nextAgenda(targets, now = Date.now()) {
  return targets.find(target => (target.untilMs ?? target.targetMs) > now) || null;
}

export function countdownParts(target, now = Date.now()) {
  if (!target) return null;
  if (target.dateOnly) return {days:calendarDaysWib(target.targetMs,now),hours:null,minutes:null,seconds:null};
  const seconds = Math.max(0, Math.ceil((target.targetMs - now) / 1000));
  return {
    days: Math.floor(seconds / 86400),
    hours: Math.floor(seconds / 3600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
  };
}
