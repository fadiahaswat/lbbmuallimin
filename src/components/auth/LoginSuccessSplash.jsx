import React, { useCallback, useEffect, useRef, useState } from 'react';

/** The visual only appears on a fresh, server-verified login. No asset loads on the public home page. */
export default function LoginSuccessSplash() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const hideTimer = useRef(null);
  const fadeTimer = useRef(null);
  const reduce = useRef(false);
  const closing = useRef(false);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    window.clearTimeout(hideTimer.current);
    setFading(true);
    fadeTimer.current = window.setTimeout(() => setVisible(false), reduce.current ? 0 : 220);
  }, []);

  useEffect(() => {
    const onSuccess = () => {
      window.clearTimeout(hideTimer.current);
      window.clearTimeout(fadeTimer.current);
      closing.current = false;
      reduce.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setReducedMotion(reduce.current);
      setFading(false);
      setVisible(true);
      // A slow or blocked video never holds the portal longer than 2.6 seconds.
      hideTimer.current = window.setTimeout(close, reduce.current ? 350 : 2600);
    };
    window.addEventListener('lbb-login-success', onSuccess);
    return () => {
      window.removeEventListener('lbb-login-success', onSuccess);
      window.clearTimeout(hideTimer.current);
      window.clearTimeout(fadeTimer.current);
    };
  }, [close]);

  if (!visible) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[10000] grid place-items-center bg-[#181719] text-white transition-opacity duration-200 motion-reduce:transition-none ${fading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      <div className="w-full px-6 text-center">
        {reducedMotion ? (
          <img src="/lbb-splash-poster.webp" alt="" className="mx-auto w-[min(54vw,224px)] aspect-square object-contain" width="384" height="384" />
        ) : (
          <video
            src="/lbb-splash-motion.mp4"
            poster="/lbb-splash-poster.webp"
            className="mx-auto w-[min(54vw,224px)] aspect-square object-contain"
            width="384"
            height="384"
            autoPlay
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            aria-hidden="true"
            onEnded={close}
          />
        )}
        <p className="mt-2 text-sm font-semibold text-white">Berhasil masuk</p>
        <p className="mt-1 text-xs text-white/55">Membuka portal LBB Mu’allimin…</p>
      </div>
    </div>
  );
}
