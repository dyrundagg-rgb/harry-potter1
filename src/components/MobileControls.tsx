import React, { useRef, useState } from 'react';
import { ArrowUp, Sparkles } from 'lucide-react';
import type { InputState } from '../game/types';
import { FeatherBoostSvg } from './GothicHudSvg';

interface MobileControlsProps {
  inputRef: React.MutableRefObject<InputState>;
  canGrabEgg: boolean;
  onGrabEgg: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  inputRef,
  canGrabEgg,
  onGrabEgg,
}) => {
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyPointerId = useRef<number | null>(null);
  const altStartY = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const maxRadius = 46;

  const updateJoystick = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    inputRef.current.joyX = dx / maxRadius;
    inputRef.current.joyY = dy / maxRadius;
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    inputRef.current.joyX = 0;
    inputRef.current.joyY = 0;
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-5 pb-6 sm:px-9 sm:pb-8">
      {/* Bottom-Left: Ornate Translucent Gold-Ringed Analog Joystick */}
      <div
        ref={joyBaseRef}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          joyPointerId.current = e.pointerId;
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current === e.pointerId) {
            updateJoystick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) {
            resetJoystick();
          }
        }}
        onPointerCancel={resetJoystick}
        className="pointer-events-auto relative flex h-36 w-36 sm:h-40 sm:w-40 items-center justify-center rounded-full border-2 border-[#bfa065]/75 bg-[#0e1015]/48 shadow-[0_0_26px_rgba(0,0,0,0.65)] touch-none"
        aria-label="Джойстик керування польотом"
      >
        <div className="pointer-events-none absolute inset-2.5 rounded-full border border-[#d4b472]/28" />
        <span className="pointer-events-none absolute top-2 text-[9px] text-[#e6c982]/75">▲</span>
        <span className="pointer-events-none absolute bottom-2 text-[9px] text-[#e6c982]/75">▼</span>
        <span className="pointer-events-none absolute left-2.5 text-[9px] text-[#e6c982]/75">◀</span>
        <span className="pointer-events-none absolute right-2.5 text-[9px] text-[#e6c982]/75">▶</span>
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className="pointer-events-none h-14 w-14 sm:h-15 sm:w-15 rounded-full border border-[#f5e3b3]/85 bg-gradient-to-br from-[#f2e4c2]/85 via-[#a68c58]/72 to-[#4a3b23]/82 shadow-lg"
        />
      </div>

      {/* Bottom-Right: Exact Two Circular Gold-Rimmed Action Controls (Feather Boost + Altitude Up/Slide-Down) */}
      <div className="pointer-events-auto flex items-center gap-4 touch-none">
        {canGrabEgg && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onGrabEgg();
            }}
            className="flex h-17 w-17 sm:h-18 sm:w-18 flex-col items-center justify-center rounded-full border-2 border-[#fde68a] bg-gradient-to-b from-[#f59e0b] to-[#b45309] text-stone-950 font-bold shadow-xl active:scale-95 cursor-pointer"
            aria-label="Схопити яйце"
          >
            <Sparkles className="h-5 w-5" />
            <span className="text-[11px] leading-tight">Яйце</span>
          </button>
        )}

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            inputRef.current.boost = true;
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            inputRef.current.boost = false;
          }}
          onPointerCancel={() => {
            inputRef.current.boost = false;
          }}
          className="flex h-18 w-18 sm:h-20 sm:w-20 items-center justify-center rounded-full border-2 border-[#bfa065]/80 bg-[#0e1015]/52 text-[#f3dca0] shadow-[0_0_24px_rgba(0,0,0,0.65)] active:bg-[#c2a467]/30 cursor-pointer"
          aria-label="Прискорення"
        >
          <FeatherBoostSvg className="h-10 w-10 sm:h-11 sm:w-11" />
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            altStartY.current = e.clientY;
            inputRef.current.up = true;
            inputRef.current.down = false;
          }}
          onPointerMove={(e) => {
            if (altStartY.current === null) return;
            const dy = e.clientY - altStartY.current;
            if (dy > 16) {
              inputRef.current.up = false;
              inputRef.current.down = true;
            } else {
              inputRef.current.up = true;
              inputRef.current.down = false;
            }
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            altStartY.current = null;
            inputRef.current.up = false;
            inputRef.current.down = false;
          }}
          onPointerCancel={() => {
            altStartY.current = null;
            inputRef.current.up = false;
            inputRef.current.down = false;
          }}
          className="flex h-18 w-18 sm:h-20 sm:w-20 items-center justify-center rounded-full border-2 border-[#bfa065]/80 bg-[#0e1015]/52 text-[#f3dca0] shadow-[0_0_24px_rgba(0,0,0,0.65)] active:bg-[#c2a467]/30 cursor-pointer"
          title="Вгору (потягніть вниз для зниження)"
          aria-label="Піднятися вище або потягти вниз для зниження"
        >
          <ArrowUp className="h-8 w-8 sm:h-9 sm:w-9" strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
};

