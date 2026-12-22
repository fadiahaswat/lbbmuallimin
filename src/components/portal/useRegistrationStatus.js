import { useEffect, useState } from 'react';
import { fetchRegistrationStatus } from '../../services/sheetService.js';

// The public lookup never trusts cached team records or grants a session.
export function useRegistrationStatus(code) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const valid = /^LBB27-(SD|SMP)-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code);

  useEffect(() => {
    if (!valid) {
      setResult(null);
      return;
    }
    let active = true;
    const finish = (status, team) => {
      if (!active) return;
      active = false;
      clearTimeout(timer);
      setResult({ code, attempt, status, team });
    };
    const timer = setTimeout(() => finish('error'), 20000);
    fetchRegistrationStatus(code).then(res => {
      if (!res?.success) return finish('error');
      if (res.data === null) return finish('missing');
      if (res.data?.regCode !== code || !res.data.schoolName) return finish('error');
      finish('found', res.data);
    }).catch(() => finish('error'));
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [code, attempt, valid]);

  const current = result?.code === code && result.attempt === attempt;
  return {
    status: !valid ? 'invalid' : current ? result.status : 'loading',
    team: valid && current ? result.team : null,
    retry: () => setAttempt(n => n + 1),
  };
}
