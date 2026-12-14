import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  X,
  Copy,
  Check,
} from 'lucide-react';
import { registerDialogHost, registerToastHost } from '../../utils/appDialog';
import { GlassButton } from '@/components/liquid-glass';
import { GlassToaster, toast as glassToast } from '@/components/liquid-glass/glass-toast';

const VARIANT_CONFIG = {
  info: {
    defaultTitle: 'Konfirmasi',
    alertTitle: 'Informasi',
    icon: Info,
    iconWrap: 'bg-slate-100 text-slate-700 border-slate-200',
    confirmBtn: 'bg-slate-900 hover:bg-slate-800 text-white',
    toastIconWrap: 'bg-blue-50 text-blue-600 border-blue-100',
  },
  success: {
    defaultTitle: 'Konfirmasi Aksi',
    alertTitle: 'Berhasil',
    icon: CheckCircle2,
    iconWrap: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    confirmBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    toastIconWrap: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  },
  warning: {
    defaultTitle: 'Perhatian',
    alertTitle: 'Perhatian',
    icon: AlertTriangle,
    iconWrap: 'bg-amber-50 text-amber-600 border-amber-200',
    confirmBtn: 'bg-amber-600 hover:bg-amber-700 text-white',
    toastIconWrap: 'bg-amber-50 text-amber-600 border-amber-100',
  },
  danger: {
    defaultTitle: 'Konfirmasi Tindakan',
    alertTitle: 'Peringatan',
    icon: ShieldAlert,
    iconWrap: 'bg-rose-50 text-rose-600 border-rose-200',
    confirmBtn: 'bg-rose-600 hover:bg-rose-700 text-white',
    toastIconWrap: 'bg-rose-50 text-rose-600 border-rose-100',
  },
};

export default function AppDialogHost() {
  const [queue, setQueue] = useState([]);
  const [promptValue, setPromptValue] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const inputRef = useRef(null);

  const active = queue[0] || null;

  useEffect(() => {
    const unregisterDialog = registerDialogHost((item) => {
      setQueue((prev) => [...prev, item]);
    });
    const unregisterToast = registerToastHost((payload) => {
      const msg = payload?.message || '';
      if (!msg) return;
      const opts = { duration: payload?.duration || 3600 };
      const v = payload?.variant || 'success';
      if (v === 'danger' || v === 'error') glassToast.error(msg, opts);
      else if (v === 'warning') glassToast.warning(msg, opts);
      else if (v === 'info') glassToast.info(msg, opts);
      else glassToast.success(msg, opts);
    });

    return () => {
      unregisterDialog();
      unregisterToast();
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    if (active.type === 'prompt') {
      setPromptValue(active.defaultValue || '');
      setCopiedPrompt(false);
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 40);
    }
  }, [active]);

  const closeCurrent = (result) => {
    if (!active) return;
    active.resolve(result);
    setQueue((prev) => prev.slice(1));
  };

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (active.type === 'alert') closeCurrent(undefined);
        else if (active.type === 'confirm') closeCurrent(false);
        else closeCurrent(null);
      } else if (e.key === 'Enter' && active.type !== 'prompt') {
        e.preventDefault();
        if (active.type === 'alert') closeCurrent(undefined);
        else if (active.type === 'confirm') closeCurrent(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active]);

  const handleCopyPromptValue = async () => {
    try {
      await navigator.clipboard.writeText(promptValue);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      if (inputRef.current) {
        inputRef.current.select();
        document.execCommand?.('copy');
        setCopiedPrompt(true);
        setTimeout(() => setCopiedPrompt(false), 1800);
      }
    }
  };

  const cfg = active ? (VARIANT_CONFIG[active.variant] || VARIANT_CONFIG.info) : VARIANT_CONFIG.info;
  const IconComp = cfg.icon;
  const modalTitle =
    active?.title ||
    (active?.type === 'alert' ? cfg.alertTitle : active?.type === 'prompt' ? 'Input Data' : cfg.defaultTitle);

  return (
    <>
      {/* Custom Global Modal Dialog */}
      {active && (
        <div
          className="fixed inset-0 z-120 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px] animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (active.type === 'alert') closeCurrent(undefined);
            else if (active.type === 'confirm') closeCurrent(false);
            else closeCurrent(null);
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200/90 shadow-[0_24px_60px_rgba(15,23,42,0.22)] overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${cfg.iconWrap}`}>
                  <IconComp className="w-5 h-5" />
                </div>
                <div className="min-w-0 pt-0.5">
                  <h3 className="text-sm font-black text-slate-900 leading-snug">
                    {modalTitle}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (active.type === 'alert') closeCurrent(undefined);
                  else if (active.type === 'confirm') closeCurrent(false);
                  else closeCurrent(null);
                }}
                aria-label="Tutup dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 pb-5">
              <div className="text-[13px] text-slate-600 leading-relaxed whitespace-pre-line pl-[52px]">
                {active.message}
              </div>

              {active.type === 'prompt' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    closeCurrent(promptValue);
                  }}
                  className="mt-3.5 pl-[52px]"
                >
                  <div className="flex items-center gap-2">
                    <input
                      ref={inputRef}
                      type="text"
                      value={promptValue}
                      readOnly={active.readOnly}
                      onChange={(e) => setPromptValue(e.target.value)}
                      placeholder={active.placeholder}
                      className="flex-1 px-3 py-2 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-slate-900 outline-hidden transition-all"
                    />
                    {active.readOnly && (
                      <GlassButton
                        size="sm"
                        material="tinted"
                        icon={copiedPrompt ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        iconPosition="start"
                        onClick={handleCopyPromptValue}
                        className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold shrink-0"
                      >
                        {copiedPrompt ? 'Disalin' : 'Salin'}
                      </GlassButton>
                    )}
                  </div>
                </form>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2">
              {active.type !== 'alert' && (
                <GlassButton
                  size="sm"
                  material="tinted"
                  onClick={() => closeCurrent(active.type === 'confirm' ? false : null)}
                  className="rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold"
                >
                  {active.cancelText || 'Batal'}
                </GlassButton>
              )}
              <GlassButton
                size="sm"
                material="tinted"
                onClick={() => {
                  if (active.type === 'alert') closeCurrent(undefined);
                  else if (active.type === 'confirm') closeCurrent(true);
                  else closeCurrent(promptValue);
                }}
                className={`rounded-xl text-xs font-bold shadow-2xs ${cfg.confirmBtn}`}
              >
                {active.confirmText || 'OK'}
              </GlassButton>
            </div>
          </div>
        </div>
      )}

      {/* Global Liquid Glass Toast Region */}
      <GlassToaster
        side="bottom"
        align="end"
        gather={false}
        title="Notifikasi"
        labels={{ less: 'Ringkas', clear: 'Hapus Semua' }}
      />
    </>
  );
}
