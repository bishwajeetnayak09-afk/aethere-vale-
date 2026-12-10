import React, { useRef, useState } from 'react';

interface TouchControlsProps {
  onMoveVector: (vx: number, vy: number) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ onMoveVector }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const maxRadius = 38;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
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
    onMoveVector(dx / maxRadius, dy / maxRadius);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onMoveVector(0, 0);
  };

  return (
    <div className="pointer-events-auto fixed bottom-20 left-3 z-30 select-none touch-none">
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          activePointerId.current = e.pointerId;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          e.preventDefault();
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerId.current === e.pointerId) resetStick();
        }}
        onPointerCancel={(e) => {
          if (activePointerId.current === e.pointerId) resetStick();
        }}
        className="relative w-24 h-24 rounded-full border-2 border-amber-400/50 bg-[#0d111a]/75 flex items-center justify-center shadow-lg"
        aria-label="Virtual movement joystick"
      >
        <div
          className="w-11 h-11 rounded-full border-2 border-amber-300 bg-amber-500/40 pointer-events-none"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>
    </div>
  );
};
