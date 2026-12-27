import React, { useCallback, useEffect, useRef, useState } from 'react';

const SPRITE = '/lbb-splash-sprite.webp';
const POSTER = '/lbb-splash-poster.webp';

/** Frame animation from the original motion; independent of iOS video autoplay. */
export default function LoginSuccessSplash() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const [spriteReady, setSpriteReady] = useState(false);
  const hideTimer = useRef(null);
  const fadeTimer = useRef(null);
  const reduced = useRef(false);
  const closing = useRef(false);
  const imageRef = useRef(null);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    window.clearTimeout(hideTimer.current);
    setFading(true);
    fadeTimer.current = window.setTimeout(() => setVisible(false), reduced.current ? 0 : 220);
  }, []);

  useEffect(() => {
    const onSuccess = () => {
      window.clearTimeout(hideTimer.current);
      window.clearTimeout(fadeTimer.current);
      if (imageRef.current) { imageRef.current.onload = null; imageRef.current.onerror = null; }
      closing.current = false;
      reduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setFading(false);
      setSpriteReady(false);
      setVisible(true);
      // A failed download cannot block an authenticated portal.
      hideTimer.current = window.setTimeout(close, reduced.current ? 350 : 3200);
      if (reduced.current) return;
      const image = new Image();
      imageRef.current = image;
      image.onload = () => { if (!closing.current) setSpriteReady(true); };
      image.onerror = () => { window.clearTimeout(hideTimer.current); hideTimer.current = window.setTimeout(close, 450); };
      image.src = SPRITE;
    };
    window.addEventListener('lbb-login-success', onSuccess);
    return () => {
      window.removeEventListener('lbb-login-success', onSuccess);
      window.clearTimeout(hideTimer.current);
      window.clearTimeout(fadeTimer.current);
      if (imageRef.current) { imageRef.current.onload = null; imageRef.current.onerror = null; }
    };
  }, [close]);

  if (!visible) return null;
  return (
    <div
      role="status"
      aria-label="Berhasil masuk"
      className={`fixed inset-0 z-[10000] grid place-items-center bg-[#161618] transition-opacity duration-200 motion-reduce:transition-none ${fading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      <style>{`@keyframes lbb-auth-motion-frames { from { background-position: 0% 50%; } to { background-position: 100% 50%; } }`}</style>
      {spriteReady ? (
        <div
          aria-hidden="true"
          className="w-[min(62vw,246px)] aspect-square"
          style={{
            backgroundImage: `url(${SPRITE})`,
            backgroundSize: '3000% 100%',
            backgroundRepeat: 'no-repeat',
            animation: 'lbb-auth-motion-frames 2s steps(29, end) forwards',
            maskImage: 'radial-gradient(ellipse at center, #000 65%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(ellipse at center, #000 65%, transparent 100%)',
          }}
          onAnimationEnd={close}
        />
      ) : (
        <img src={POSTER} alt="" className="w-[min(62vw,246px)] aspect-square object-contain" width="384" height="384" style={{maskImage:'radial-gradient(ellipse at center, #000 65%, transparent 100%)',WebkitMaskImage:'radial-gradient(ellipse at center, #000 65%, transparent 100%)'}} />
      )}
    </div>
  );
}
