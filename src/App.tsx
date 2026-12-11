import { useEffect, useRef, useState } from 'react';
import { Flame, Lock, Pause, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoldenEggSvg, HeraldicShieldSvg } from './components/GothicHudSvg';
import { MobileControls } from './components/MobileControls';
import { TriwizardEngine } from './game/TriwizardEngine';
import type { HudSnapshot, InputState } from './game/types';

function formatTimerClock(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatTimerDetailed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'playing',
  health: 100,
  maxHealth: 100,
  stamina: 100,
  speed: 0,
  altitude: 10,
  eggStatus: 'unfound',
  eggDistance: 150,
  finishDistance: 12,
  dragonDistance: 95,
  dragonDanger: 0,
  dragonEnraged: false,
  dragonChargingFire: false,
  canGrabEgg: false,
  elapsedTime: 0,
  score: 0,
  dodges: 0,
  damageFlash: 0,
  celebrationFade: 0,
  attemptsLeft: 3,
  maxAttempts: 3,
  bannerMessage: null,
  defeatReason: '',
  rankLabel: '',
  bestTime: null,
  bestScore: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<TriwizardEngine | null>(null);
  const inputProxyRef = useRef<InputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
    boost: false,
    interact: false,
    joyX: 0,
    joyY: 0,
  });

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new TriwizardEngine(
      container,
      (snapshot) => setHud(snapshot),
      (lost) => setContextLost(lost),
    );
    engine.input = inputProxyRef.current;
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const setKey = (code: string, pressed: boolean) => {
      const inp = inputProxyRef.current;
      if (code === 'KeyW' || code === 'ArrowUp') inp.forward = pressed;
      if (code === 'KeyS' || code === 'ArrowDown') inp.backward = pressed;
      if (code === 'KeyA' || code === 'ArrowLeft') inp.left = pressed;
      if (code === 'KeyD' || code === 'ArrowRight') inp.right = pressed;
      if (code === 'Space') inp.up = pressed;
      if (code === 'ControlLeft' || code === 'ControlRight' || code === 'KeyC') inp.down = pressed;
      if (code === 'ShiftLeft' || code === 'ShiftRight') inp.boost = pressed;
      if (pressed && (code === 'KeyE' || code === 'Enter')) {
        engineRef.current?.triggerInteract();
      }
      if (pressed && (code === 'Escape' || code === 'KeyP')) {
        engineRef.current?.togglePause();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      engineRef.current?.unlockAudio();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      setKey(e.code, true);
    };
    const onKeyUp = (e: KeyboardEvent) => setKey(e.code, false);

    const onBlur = () => {
      const inp = inputProxyRef.current;
      inp.forward = false;
      inp.backward = false;
      inp.left = false;
      inp.right = false;
      inp.up = false;
      inp.down = false;
      inp.boost = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const startTrial = () => {
    engineRef.current?.startGame();
  };

  const togglePause = () => {
    engineRef.current?.togglePause();
  };

  const grabEgg = () => {
    engineRef.current?.triggerInteract();
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0b0d13] text-stone-100"
      onPointerDown={() => engineRef.current?.unlockAudio()}
    >
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Red Damage Vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0 z-10 border-[10px] border-red-600/75 bg-red-800/20"
          style={{ opacity: Math.min(1, hud.damageFlash) }}
        />
      )}

      {/* WebGL Context Lost Notice */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0b0d13]/95 p-6 text-center">
          <div className="max-w-md border border-[#c2a467]/40 bg-[#141720] p-6 rounded-xl">
            <h2 className="font-display text-2xl font-bold text-[#f2d27a]">Відновлення 3D-рендеру</h2>
            <p className="mt-2 text-sm text-stone-300">
              Графічний контекст браузера тимчасово призупинено. Перезавантажте сторінку, якщо зображення не відновиться.
            </p>
          </div>
        </div>
      )}

      {/* Celebration Fade-To-Black Curtain */}
      {(hud.phase === 'celebrating' || hud.phase === 'victory') && hud.celebrationFade > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-25 bg-[#050608]"
          style={{ opacity: Math.min(1, hud.celebrationFade) }}
        />
      )}

      {/* ACTIVE GAMEPLAY & CELEBRATION ORNATE GOTHIC HUD */}
      {(hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'celebrating') && (
        <>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 sm:p-5">
            {/* TOP-LEFT: Exact Reference Heraldic Lion Shield + Crimson Tapered Bar */}
            <div className="pointer-events-auto flex items-start">
              <HeraldicShieldSvg className="relative z-10 -mr-3.5 h-15 w-13 sm:h-17 sm:w-14 drop-shadow-xl shrink-0" />
              <div className="pt-2.5">
                <div
                  className="relative h-5.5 sm:h-6 w-44 sm:w-64 border-2 border-[#bfa065] bg-[#161211]/92 p-0.5 shadow-xl"
                  style={{
                    clipPath: 'polygon(0% 0%, 95% 0%, 100% 50%, 95% 100%, 0% 100%)',
                  }}
                >
                  <div
                    className="h-full origin-left bg-gradient-to-b from-[#dc2626] via-[#991b1b] to-[#450a0a] transition-transform duration-150"
                    style={{ transform: `scaleX(${Math.max(0, hud.health / hud.maxHealth)})` }}
                  />
                  {/* Thin unobtrusive golden boost hairline tucked neatly along bottom trim */}
                  <div
                    className="pointer-events-none absolute bottom-0 left-0 right-2 h-[2px] origin-left bg-[#f3d689]/80"
                    style={{ transform: `scaleX(${Math.max(0, hud.stamina / 100)})` }}
                  />
                </div>
              </div>
            </div>

            {/* TOP-CENTER: Exact Reference Hexagonal Antique Gold Clock Plaque */}
            <div className="pointer-events-auto flex flex-col items-center">
              <div
                className={`flex items-center justify-center border-2 bg-[#16181d]/86 px-6 sm:px-8 py-1.5 shadow-xl transition-colors ${
                  hud.dragonChargingFire ? 'border-amber-400' : 'border-[#b79452]'
                }`}
                style={{
                  clipPath: 'polygon(10% 0%, 90% 0%, 100% 50%, 90% 100%, 10% 100%, 0% 50%)',
                }}
              >
                <span className="font-display font-mono-tabular text-lg sm:text-2xl font-bold tracking-wider text-[#f3dca0]">
                  {formatTimerClock(hud.elapsedTime)}
                </span>
              </div>
            </div>

            {/* TOP-RIGHT: Single Circular Pause Button + Ornate "0 / 1 Драконяче яйце" Plaque */}
            <div className="pointer-events-auto flex flex-col items-end gap-2.5">
              <button
                type="button"
                onClick={togglePause}
                className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#c9a863] bg-[#16181e]/78 text-[#f3d689] shadow-xl hover:bg-[#2a2822] transition-colors cursor-pointer"
                title="Пауза"
                aria-label="Пауза"
              >
                <Pause className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-3 rounded-sm border border-[#9d814b]/80 bg-[#14171d]/82 px-3.5 py-2 shadow-xl">
                <GoldenEggSvg obtained={hud.eggStatus === 'stolen'} className="h-10 w-8 shrink-0" />
                <div className="text-right">
                  <div className="font-display font-mono-tabular text-lg sm:text-xl font-bold leading-none text-[#f3dca0]">
                    {hud.eggStatus === 'stolen' ? '1 / 1' : '0 / 1'}
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-stone-200 whitespace-nowrap">
                    Драконяче яйце
                  </div>
                </div>
              </div>
            </div>
          </header>

          {/* Event Banner & Interactive Egg Grab Button */}
          <div className="pointer-events-none absolute inset-x-0 top-24 sm:top-20 z-20 flex flex-col items-center gap-3 px-4">
            {hud.bannerMessage && (
              <div className="rounded-lg border border-[#c2a467]/60 bg-[#151412]/88 px-5 py-2 text-center text-sm font-medium text-[#f5dda0] shadow-xl max-w-xl">
                {hud.bannerMessage}
              </div>
            )}

            {hud.canGrabEgg && (
              <button
                type="button"
                onClick={grabEgg}
                className="pointer-events-auto flex items-center gap-2.5 rounded-xl border-2 border-[#fef08a] bg-gradient-to-b from-[#f59e0b] to-[#b45309] px-5 py-3 text-sm font-bold text-stone-950 shadow-2xl hover:brightness-110 transition cursor-pointer"
              >
                <Sparkles className="h-4.5 w-4.5" />
                <span>Натисніть [E] або тут — Схопити золоте яйце</span>
              </button>
            )}
          </div>

          {/* Reference Circular Controls */}
          {hud.phase === 'playing' && (
            <MobileControls
              inputRef={inputProxyRef}
              canGrabEgg={hud.canGrabEgg}
              onGrabEgg={grabEgg}
            />
          )}
        </>
      )}

      {/* PAUSE / VICTORY / DEFEAT / LOCKED OVERLAYS */}
      <AnimatePresence>
        {hud.phase === 'paused' && (
          <motion.div
            key="paused"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#090b10]/80 p-4"
          >
            <div className="w-full max-w-md rounded-2xl border-2 border-[#b79452]/65 bg-[#12141c] p-6 sm:p-8 text-center shadow-2xl">
              <h2 className="font-display text-3xl font-bold text-[#f3d689]">Пауза</h2>
              <div className="mt-4 border-y border-[#b79452]/25 py-3 text-base text-stone-200">
                <span className="text-stone-400">Час: </span>
                <span className="font-mono-tabular font-bold text-[#f3dca0]">
                  {formatTimerDetailed(hud.elapsedTime)}
                </span>
              </div>
              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#f59e0b] to-[#b45309] px-5 py-3 text-sm font-bold text-stone-950 hover:brightness-110 transition cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Продовжити</span>
                </button>
                <button
                  type="button"
                  onClick={startTrial}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#b79452]/40 bg-white/5 px-5 py-3 text-sm font-semibold text-stone-200 hover:border-[#f3d689] transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Спробувати знову</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {hud.phase === 'victory' && (
          <motion.div
            key="victory"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#090b10]/85 p-4"
          >
            <div className="w-full max-w-md rounded-2xl border-2 border-[#d4af37]/75 bg-[#13151d] p-7 sm:p-9 text-center shadow-2xl">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#f3d689]/60 bg-amber-500/20 text-[#f3d689]">
                <Trophy className="h-8 w-8" />
              </div>
              <h2 className="font-display mt-4 text-3xl sm:text-4xl font-bold text-[#f3d689]">
                ВИПРОБУВАННЯ ПРОЙДЕНО!
              </h2>
              <p className="mt-2 text-sm text-stone-300">
                Золоте яйце дракона здобуто, а трибуни вітають переможця!
              </p>

              <div className="mt-6 border-y border-[#b79452]/25 py-5">
                <div className="text-xs text-stone-400">Час</div>
                <div className="font-mono-tabular mt-1 text-3xl font-bold text-stone-100">
                  {formatTimerDetailed(hud.elapsedTime)}
                </div>
              </div>

              <button
                type="button"
                onClick={startTrial}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#f59e0b] to-[#b45309] px-6 py-3.5 text-sm sm:text-base font-bold text-stone-950 hover:brightness-110 transition cursor-pointer"
              >
                <RotateCcw className="h-4.5 w-4.5" />
                <span>Спробувати знову</span>
              </button>
            </div>
          </motion.div>
        )}

        {hud.phase === 'defeat' && (
          <motion.div
            key="defeat"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#090b10]/88 p-4"
          >
            <div className="w-full max-w-md rounded-2xl border-2 border-red-500/50 bg-[#151115] p-7 text-center shadow-2xl">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-red-500/45 bg-red-500/20 text-red-400">
                <Flame className="h-7 w-7" />
              </div>
              <h2 className="font-display mt-4 text-3xl font-bold text-red-300">
                СПРОБУ НЕ ЗАРАХОВАНО
              </h2>
              <p className="mt-2 text-sm text-stone-300">{hud.defeatReason || 'Мітлу знищено полум’ям дракона.'}</p>

              <div className="mt-5 border-y border-white/10 py-4">
                <div className="text-xs text-stone-400">Час</div>
                <div className="font-mono-tabular mt-1 text-2xl font-bold text-stone-100">
                  {formatTimerDetailed(hud.elapsedTime)}
                </div>
                <div className="mt-2 text-xs text-amber-300/90">
                  Залишилося спроб: {hud.attemptsLeft} з {hud.maxAttempts}
                </div>
              </div>

              <button
                type="button"
                onClick={startTrial}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#f59e0b] to-[#b45309] px-6 py-3.5 text-sm sm:text-base font-bold text-stone-950 hover:brightness-110 transition cursor-pointer"
              >
                <RotateCcw className="h-4.5 w-4.5" />
                <span>Спробувати знову</span>
              </button>
            </div>
          </motion.div>
        )}

        {hud.phase === 'locked' && (
          <motion.div
            key="locked"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#090b10]/92 p-4"
          >
            <div className="w-full max-w-md rounded-2xl border-2 border-red-500/60 bg-[#141015] p-8 text-center shadow-2xl">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-red-500/50 bg-red-500/20 text-red-400">
                <Lock className="h-8 w-8" />
              </div>
              <h2 className="font-display mt-5 text-2xl sm:text-3xl font-bold text-red-300">
                Завдання заблоковано
              </h2>
              <p className="mt-3 text-base font-medium text-stone-200">
                На жаль, ви вже використали всі три спроби.
              </p>

              {hud.elapsedTime > 0 && (
                <div className="mt-5 border-t border-white/10 pt-4">
                  <div className="text-xs text-stone-400">Час</div>
                  <div className="font-mono-tabular mt-1 text-2xl font-bold text-stone-100">
                    {formatTimerDetailed(hud.elapsedTime)}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
