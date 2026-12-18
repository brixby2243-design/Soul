import { useRef, useState } from 'react';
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
}: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const spellCost = SPELL_DEFS[attunedSpell].manaCost;
  const canCast = mana >= spellCost;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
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
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-5">
      {/* Left: Gothic Analog Movement Stick */}
      <div className="pointer-events-auto flex items-end gap-3">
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
          onPointerUp={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            resetStick();
          }}
          onPointerCancel={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            resetStick();
          }}
          className="relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full border-2 border-[#a89a82]/45 bg-[#12141a]/62 shadow-[inset_0_0_24px_rgba(0,0,0,0.85)] backdrop-blur-[2px]"
          aria-label="Movement stick"
        >
          {/* Decorative compass notches */}
          <div className="pointer-events-none absolute inset-2 rounded-full border border-[#c8b38a]/25" />
          <div className="pointer-events-none absolute top-1.5 h-2 w-0.5 bg-[#d6c29d]/50" />
          <div className="pointer-events-none absolute bottom-1.5 h-2 w-0.5 bg-[#d6c29d]/50" />
          <div className="pointer-events-none absolute left-1.5 h-0.5 w-2 bg-[#d6c29d]/50" />
          <div className="pointer-events-none absolute right-1.5 h-0.5 w-2 bg-[#d6c29d]/50" />
          <div
            style={{
              transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            }}
            className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full border transition-colors duration-100 ${
              knob.active
                ? 'border-[#f4be66]/85 bg-[#2e313c]/95 shadow-[0_0_16px_rgba(244,190,102,0.35)]'
                : 'border-[#a89a82]/60 bg-[#21232b]/88'
            }`}
          />
        </div>

        {/* Contextual Interact Button on left thumb reach */}
        {interactPrompt && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            className="gothic-button-amber mb-2 flex h-12 items-center gap-2 rounded-lg px-4 text-xs sm:text-sm font-display tracking-wide shadow-lg whitespace-nowrap"
          >
            {interactPrompt.kind.startsWith('BONFIRE') ? (
              <Flame className="h-4 w-4 text-amber-200" />
            ) : (
              <Hand className="h-4 w-4 text-amber-200" />
            )}
            <span>{interactPrompt.label}</span>
          </button>
        )}
      </div>

      {/* Right: Ergonomic Action Arc (Quick Items + Combat Controls) */}
      <div className="pointer-events-auto relative flex items-end gap-2.5 sm:gap-3">
        {/* Item Quick-Slots: Estus & Spell */}
        <div className="mb-1 flex flex-col gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSpell();
            }}
            className={`relative flex h-12 w-12 items-center justify-center rounded-full border transition-transform active:scale-90 ${
              canCast
                ? 'border-sky-400/65 bg-[#122032]/82 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.22)]'
                : 'border-[#7c7468]/35 bg-[#14161c]/70 text-[#7c808e]'
            }`}
            aria-label="Cast Spell"
            title={SPELL_DEFS[attunedSpell].name}
          >
            <Sparkles className="h-5 w-5" />
            <span className="absolute -bottom-1 right-0 text-[9px] font-semibold tracking-tight text-sky-200 bg-[#0d141f] px-1 rounded border border-sky-400/35 tabular-nums">
              {spellCost}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onEstus();
            }}
            className={`relative flex h-12 w-12 items-center justify-center rounded-full border transition-transform active:scale-90 ${
              estusCount > 0
                ? 'border-amber-400/75 bg-[#2a1f10]/85 text-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.28)]'
                : 'border-[#7c7468]/35 bg-[#14161c]/70 text-[#6e717c]'
            }`}
            aria-label="Drink Estus Flask"
          >
            <FlaskConical className="h-5 w-5" />
            <span className="absolute -bottom-1 right-0 text-[10px] font-bold text-amber-100 bg-[#1a1207] px-1 rounded border border-amber-400/45 tabular-nums">
              {estusCount}
            </span>
          </button>
        </div>

        {/* Combat Diamond Cluster */}
        <div className="grid grid-cols-3 grid-rows-2 gap-2 sm:gap-2.5 items-center justify-items-center">
          {/* Top-Left: Heavy Flame Slash */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onHeavy();
            }}
            className="flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center rounded-full border border-orange-400/60 bg-[#2b1a12]/82 text-orange-200 active:scale-90 transition-transform"
            aria-label="Heavy Attack"
          >
            <Swords className="h-5 w-5" />
            <span className="text-[8px] font-semibold tracking-wider uppercase opacity-85">Heavy</span>
          </button>

          {/* Top-Mid: Dodge Roll */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onRoll();
            }}
            className="flex h-13 w-13 sm:h-14 sm:w-14 flex-col items-center justify-center rounded-full border border-[#c2b399]/60 bg-[#191b22]/84 text-[#ece4d5] active:scale-90 transition-transform"
            aria-label="Dodge Roll"
          >
            <Footprints className="h-5 w-5" />
            <span className="text-[8px] font-semibold tracking-wider uppercase opacity-85">Roll</span>
          </button>

          {/* Top-Right: Jump */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJumpDown();
            }}
            onPointerUp={onJumpUp}
            onPointerCancel={onJumpUp}
            onPointerLeave={onJumpUp}
            className="flex h-13 w-13 sm:h-14 sm:w-14 flex-col items-center justify-center rounded-full border border-[#c2b399]/60 bg-[#191b22]/84 text-[#ece4d5] active:scale-90 transition-transform"
            aria-label="Jump"
          >
            <ArrowUp className="h-5 w-5" />
            <span className="text-[8px] font-semibold tracking-wider uppercase opacity-85">Jump</span>
          </button>

          {/* Bottom-Left: Shield (Tap = Parry, Hold = Block) */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onShieldDown();
            }}
            onPointerUp={onShieldUp}
            onPointerCancel={onShieldUp}
            onPointerLeave={onShieldUp}
            className={`col-start-1 col-end-2 flex h-14 w-14 sm:h-15 sm:w-15 flex-col items-center justify-center rounded-full border-2 transition-all active:scale-92 ${
              shieldState === 'PARRY'
                ? 'border-sky-200 bg-sky-500/35 text-white shadow-[0_0_22px_rgba(125,211,252,0.75)]'
                : shieldState === 'BLOCK'
                  ? 'border-slate-200 bg-slate-500/35 text-white'
                  : parryReadyHint
                    ? 'border-amber-300 bg-amber-500/25 text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.65)]'
                    : 'border-[#c2b399]/70 bg-[#181a22]/86 text-[#e5dccb]'
            }`}
            aria-label="Parry or hold to Block"
          >
            <Shield className="h-5 w-5" />
            <span className="text-[8px] font-bold tracking-wider uppercase">
              {shieldState === 'BLOCK' ? 'Block' : 'Parry'}
            </span>
          </button>

          {/* Bottom-Right (spans 2 cols right-aligned): Primary Attack / CRIT Riposte */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAttack();
            }}
            className={`col-start-2 col-end-4 flex h-16 w-28 sm:h-17 sm:w-32 items-center justify-center gap-2 rounded-full border-2 font-display text-sm tracking-wider shadow-lg active:scale-92 transition-all ${
              riposteAvailable
                ? 'border-amber-200 bg-gradient-to-b from-amber-500/85 to-red-800/90 text-white shadow-[0_0_28px_rgba(251,146,60,0.8)]'
                : 'border-[#d6c29d]/80 bg-gradient-to-b from-[#2f313b]/92 to-[#191a21]/95 text-[#f4ecdc]'
            }`}
            aria-label={riposteAvailable ? 'Critical Riposte' : 'Attack'}
          >
            <Sword className="h-6 w-6" />
            <span>{riposteAvailable ? 'CRIT!' : 'Attack'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
