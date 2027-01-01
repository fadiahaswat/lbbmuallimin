import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// Display privacy only. Never persist a reveal.
export function useMoneyVisibility() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const hide = () => setVisible(false);
    const onVisibility = () => { if (document.hidden) hide(); };
    const timer = window.setTimeout(hide, 30000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', hide);
    };
  }, [visible]);
  return { visible, toggle: () => setVisible(value => !value) };
}

export function MoneyToggle({ visible, toggle, label, expanded = false }) {
  const Icon = visible ? Eye : EyeOff;
  const action = (visible ? 'Sembunyikan ' : 'Tampilkan ') + label;
  return (
    <button type="button" aria-label={action} aria-pressed={visible} title={action}
      className="inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold hover:bg-current/10 focus-visible:outline-2 focus-visible:outline-offset-2 print:hidden"
      onClick={event => { event.stopPropagation(); toggle(); }}>
      <Icon aria-hidden="true" size={17} />
      {expanded && action}
    </button>
  );
}

export default function PrivateMoney({ children, title, label }) {
  const state = useMoneyVisibility();
  return (
    <span className="inline-flex max-w-full items-center gap-1 align-middle">
      <span className="truncate" title={state.visible ? title : undefined}>
        {state.visible ? children : '••••••'}
      </span>
      <MoneyToggle {...state} label={label} />
    </span>
  );
}
