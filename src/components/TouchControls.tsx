import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Flame,
  Footprints,
  FlaskConical,
  Hand,
  Shield,
  Sparkles,
  Sword,
  Swords,
} from 'lucide-react';
import type { InteractPrompt, SpellId } from '../game/types';
import { SPELL_DEFS } from '../game/types';
import { loadUiButtonIcons, type UiIconSet } from '../game/uiIcons';

interface TouchControlsProps {
  onMove: (x: number, y: number) => void;
  onJumpDown: () => void;
  onJumpUp: () => void;
  onAttack: () => void;
  onHeavy: () => void;
  onRoll: () => void;
  onShieldDown: () => void;
  onShieldUp: () => void;
  onSpell: () => void;
  onEstus: () => void;
  onInteract: () => void;
  estusCount: number;
  mana: number;
  attunedSpell: SpellId;
  shieldState: 'IDLE' | 'PARRY' | 'BLOCK';
  parryReadyHint: boolean;
  riposteAvailable: boolean;
  interactPrompt: InteractPrompt | null;
  showKeyHints?: boolean;
}

function KeyCap({ label, className = '' }: { label: string; className?: string }) {
  return (
    <span
      className={`hud-keycap pointer-events-none select-none rounded border border-[#c2ac82]/60 bg-[#0c0d13]/92 px-1 py-[1px] font-mono text-[8.5px] font-semibold leading-none tracking-tight text-[#f2e5cb] shadow-[0_2px_6px_rgba(0,0,0,0.85)] ${className}`}
    >
      {label}
    </span>
  );
}

export function TouchControls({
  onMove,
  onJumpDown,
  onJumpUp,
  onAttack,
  onHeavy,
  onRoll,
  onShieldDown,
  onShieldUp,
  onSpell,
  onEstus,
  onInteract,
  estusCount,
  mana,
  attunedSpell,
  shieldState,
  parryReadyHint,
  riposteAvailable,
  interactPrompt,
  showKeyHints = true,
}: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [icons, setIcons] = useState<UiIconSet | null>(null);

  useEffect(() => {
    let alive = true;
    void loadUiButtonIcons().then((set) => {
      if (alive) setIcons(set);
    });
    return () => {
      alive = false;
    };
  }, []);

  const spellCost = SPELL_DEFS[attunedSpell].manaCost;
  const canCast = mana >= spellCost;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
    setKnob({ x: kx, y: ky, active: true });
    onMove(kx / maxR, ky / maxR);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between pl-[max(var(--ctrl-pad-x),env(safe-area-inset-left))] pr-[max(var(--ctrl-pad-x),env(safe-area-inset-right))] pb-[max(var(--ctrl-pad-b),env(safe-area-inset-bottom))]">
      {/* Left: Illustrated Runic Compass Analog Movement Stick */}
      <div className="pointer-events-auto flex items-end gap-2">
        <div
          ref={padRef}
          onPointerDown={(e) => {
            if (pointerIdRef.current !== null) return;
            pointerIdRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            updateStick(e.clientX, e.clientY);
          }}
          onPointerUp={() => resetStick()}
          onPointerCancel={() => resetStick()}
          className="relative flex h-[var(--ctrl-stick)] w-[var(--ctrl-stick)] items-center justify-center rounded-full touch-none select-none"
          aria-label="Стик движения"
        >
          {icons?.dpad ? (
            <img
              src={icons.dpad}
              alt=""
              draggable={false}
              className="pointer-events-none h-full w-full object-contain opacity-88 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]"
            />
          ) : (
            <div className="h-full w-full rounded-full border-2 border-[#a89a82]/45 bg-[#12141a]/62" />
          )}

          {/* Sliding forged obsidian-iron thumbstone */}
          <div
            style={{
              transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            }}
            className={`pointer-events-none absolute h-[var(--ctrl-knob)] w-[var(--ctrl-knob)] rounded-full border-2 transition-shadow duration-100 ${
              knob.active
                ? 'border-amber-300/90 bg-gradient-to-b from-[#3d3932]/95 to-[#18161a]/95 shadow-[0_0_16px_rgba(251,191,36,0.48)]'
                : 'border-[#c2b399]/65 bg-gradient-to-b from-[#2a2b32]/82 to-[#131419]/88 shadow-[0_4px_10px_rgba(0,0,0,0.75)]'
            }`}
          />

          {showKeyHints && (
            <>
              <KeyCap label="A" className="absolute left-0.5 top-1/2 -translate-y-1/2" />
              <KeyCap label="D" className="absolute right-0.5 top-1/2 -translate-y-1/2" />
              <KeyCap label="S" className="absolute bottom-0.5 left-1/2 -translate-x-1/2" />
            </>
          )}
        </div>

        {/* Contextual Illustrated Interact Medallion */}
        {interactPrompt && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            className="gothic-button-amber mb-1 flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5 text-[length:var(--ctrl-interact-font)] font-display tracking-wide shadow-[0_6px_18px_rgba(0,0,0,0.85)] active:scale-95 transition-transform whitespace-nowrap"
          >
            {icons?.interact ? (
              <img
                src={icons.interact}
                alt=""
                draggable={false}
                className="h-[var(--ctrl-interact-icon)] w-[var(--ctrl-interact-icon)] object-contain drop-shadow"
              />
            ) : interactPrompt.kind.startsWith('BONFIRE') ? (
              <Flame className="ml-1.5 h-3.5 w-3.5 text-amber-200" />
            ) : (
              <Hand className="ml-1.5 h-3.5 w-3.5 text-amber-200" />
            )}
            <span>{interactPrompt.label}</span>
            {showKeyHints && <KeyCap label="F" className="ml-0.5 border-amber-300/75 text-amber-100" />}
          </button>
        )}
      </div>

      {/* Right: Illustrated Forged-Iron Action Medallions */}
      <div className="pointer-events-auto relative flex items-end gap-[var(--ctrl-gap)]">
        {/* Quick-Slots Column: Spell & Estus */}
        <div className="mb-0.5 flex flex-col gap-[var(--ctrl-gap)]">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSpell();
            }}
            className={`relative flex h-[var(--ctrl-quick)] w-[var(--ctrl-quick)] items-center justify-center rounded-full transition-all active:scale-90 touch-none ${
              canCast
                ? 'drop-shadow-[0_0_10px_rgba(56,189,248,0.45)] opacity-95'
                : 'opacity-45 grayscale'
            }`}
            aria-label="Применить заклинание"
            title={SPELL_DEFS[attunedSpell].name}
          >
            {icons?.spell ? (
              <img src={icons.spell} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <Sparkles className="h-5 w-5 text-sky-200" />
            )}
            {showKeyHints && <KeyCap label="Q" className="absolute -right-0.5 -top-0.5" />}
            <span className="absolute -bottom-0.5 right-0 rounded border border-sky-400/50 bg-[#0b1320]/95 px-1 text-[9px] font-bold leading-tight text-sky-200 tabular-nums">
              {spellCost}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onEstus();
            }}
            className={`relative flex h-[var(--ctrl-quick)] w-[var(--ctrl-quick)] items-center justify-center rounded-full transition-all active:scale-90 touch-none ${
              estusCount > 0
                ? 'drop-shadow-[0_0_12px_rgba(245,158,11,0.5)] opacity-95'
                : 'opacity-45 grayscale'
            }`}
            aria-label="Выпить флягу Эстуса"
          >
            {icons?.estus ? (
              <img src={icons.estus} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <FlaskConical className="h-5 w-5 text-amber-300" />
            )}
            {showKeyHints && <KeyCap label="E" className="absolute -right-0.5 -top-0.5" />}
            <span className="absolute -bottom-0.5 right-0 rounded border border-amber-400/60 bg-[#1a1207]/95 px-1 text-[9.5px] font-bold leading-tight text-amber-100 tabular-nums">
              {estusCount}
            </span>
          </button>
        </div>

        {/* Main Combat Medallion Arc */}
        <div className="grid grid-cols-3 grid-rows-2 gap-[var(--ctrl-gap)] items-center justify-items-center">
          {/* Heavy Flame Slash */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onHeavy();
            }}
            className="relative flex h-[var(--ctrl-act)] w-[var(--ctrl-act)] flex-col items-center justify-center rounded-full transition-transform active:scale-90 touch-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.8)]"
            aria-label="Тяжёлая атака"
          >
            {icons?.heavy ? (
              <img src={icons.heavy} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <Swords className="h-5 w-5 text-orange-300" />
            )}
            {showKeyHints && <KeyCap label="U" className="absolute -right-0.5 -top-0.5" />}
            <span className="pointer-events-none absolute -bottom-1 rounded bg-black/80 px-1 text-[length:var(--ctrl-label)] font-bold tracking-wider uppercase text-orange-200 whitespace-nowrap">
              Тяж.
            </span>
          </button>

          {/* Dodge Roll */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onRoll();
            }}
            className="relative flex h-[var(--ctrl-act)] w-[var(--ctrl-act)] flex-col items-center justify-center rounded-full transition-transform active:scale-90 touch-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.8)]"
            aria-label="Перекат"
          >
            {icons?.roll ? (
              <img src={icons.roll} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <Footprints className="h-5 w-5 text-[#ece4d5]" />
            )}
            {showKeyHints && <KeyCap label="Shift" className="absolute -right-1 -top-0.5" />}
            <span className="pointer-events-none absolute -bottom-1 rounded bg-black/80 px-1 text-[length:var(--ctrl-label)] font-bold tracking-wide uppercase text-[#ece4d5] whitespace-nowrap">
              Перекат
            </span>
          </button>

          {/* Jump */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJumpDown();
            }}
            onPointerUp={onJumpUp}
            onPointerCancel={onJumpUp}
            onPointerLeave={onJumpUp}
            className="relative flex h-[var(--ctrl-act)] w-[var(--ctrl-act)] flex-col items-center justify-center rounded-full transition-transform active:scale-90 touch-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.8)]"
            aria-label="Прыжок"
          >
            {icons?.jump ? (
              <img src={icons.jump} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <ArrowUp className="h-5 w-5 text-[#ece4d5]" />
            )}
            {showKeyHints && <KeyCap label="Space" className="absolute -right-1 -top-0.5" />}
            <span className="pointer-events-none absolute -bottom-1 rounded bg-black/80 px-1 text-[length:var(--ctrl-label)] font-bold tracking-wide uppercase text-[#ece4d5] whitespace-nowrap">
              Прыжок
            </span>
          </button>

          {/* Shield (Tap = Parry, Hold = Block) */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onShieldDown();
            }}
            onPointerUp={onShieldUp}
            onPointerCancel={onShieldUp}
            onPointerLeave={onShieldUp}
            className={`relative col-start-1 col-end-2 flex h-[var(--ctrl-shield)] w-[var(--ctrl-shield)] flex-col items-center justify-center rounded-full transition-all active:scale-92 touch-none ${
              shieldState === 'PARRY'
                ? 'drop-shadow-[0_0_18px_rgba(125,211,252,0.95)] brightness-125'
                : shieldState === 'BLOCK'
                  ? 'drop-shadow-[0_0_14px_rgba(226,232,240,0.75)] brightness-110'
                  : parryReadyHint
                    ? 'drop-shadow-[0_0_18px_rgba(251,191,36,0.9)] brightness-115'
                    : 'drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]'
            }`}
            aria-label="Парирование или удержание для блока"
          >
            {icons?.shield ? (
              <img src={icons.shield} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <Shield className="h-6 w-6 text-sky-200" />
            )}
            {showKeyHints && <KeyCap label="C" className="absolute -right-0.5 -top-0.5" />}
            <span className="pointer-events-none absolute -bottom-1 rounded bg-black/85 px-1 text-[length:var(--ctrl-label)] font-bold tracking-wide uppercase text-[#f0e6d2] whitespace-nowrap">
              {shieldState === 'BLOCK' ? 'Блок' : 'Парир.'}
            </span>
          </button>

          {/* Primary Light Attack / Riposte CRIT Medallion */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAttack();
            }}
            className={`relative col-start-2 col-end-4 flex h-[var(--ctrl-atk)] w-[var(--ctrl-atk)] items-center justify-center rounded-full transition-all active:scale-92 touch-none ${
              riposteAvailable
                ? 'drop-shadow-[0_0_24px_rgba(251,146,60,0.98)] brightness-125 scale-105'
                : 'drop-shadow-[0_5px_14px_rgba(0,0,0,0.88)]'
            }`}
            aria-label={riposteAvailable ? 'Критический удар' : 'Атака'}
          >
            {icons?.attack ? (
              <img src={icons.attack} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <Sword className="h-7 w-7 text-[#f4ecdc]" />
            )}
            {showKeyHints && <KeyCap label="J" className="absolute right-0 top-0" />}
            <span
              className={`pointer-events-none absolute -bottom-1 rounded px-1.5 py-0.5 font-display text-[length:var(--ctrl-label)] font-bold tracking-wider uppercase whitespace-nowrap ${
                riposteAvailable
                  ? 'bg-red-900/95 text-amber-200 border border-amber-300/80'
                  : 'bg-black/85 text-[#f4ecdc]'
              }`}
            >
              {riposteAvailable ? 'КРИТ!' : 'Удар'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
