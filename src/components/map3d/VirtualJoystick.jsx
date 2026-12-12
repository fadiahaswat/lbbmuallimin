import React, { useRef, useState } from 'react';

export default function VirtualJoystick({ onMove, onJump }) {
  const baseRef = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeIdRef = useRef(null);
  const maxRadius = 34;

  const updateFromClient = (clientX, clientY) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    onMove?.({ x: dx / maxRadius, y: dy / maxRadius });
  };

  const handlePointerDown = (e) => {
    e.stopPropagation();
    activeIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e) => {
    if (activeIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = (e) => {
    if (activeIdRef.current !== e.pointerId) return;
    activeIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMove?.({ x: 0, y: 0 });
  };

  return (
    <div className="flex items-end gap-3 select-none touch-none">
      <div
        ref={baseRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-24 h-24 rounded-full bg-slate-950/65 backdrop-blur-md border-2 border-white/20 shadow-xl relative flex items-center justify-center"
      >
        <div
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          className="w-10 h-10 rounded-full bg-amber-400/90 border-2 border-white shadow-lg transition-transform duration-75"
        />
      </div>

      <button
        type="button"
        onClick={onJump}
        className="px-3.5 py-2.5 rounded-xl bg-slate-950/75 hover:bg-slate-900 backdrop-blur-md border border-white/20 text-white text-[11px] font-black uppercase tracking-wider shadow-lg active:scale-95 cursor-pointer"
      >
        Loncat
      </button>
    </div>
  );
}
