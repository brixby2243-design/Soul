import type { BarFrameArt } from '../game/uiIcons';

interface IllustratedBarProps {
  frame: BarFrameArt | undefined | null;
  pct: number;
  ghostPct?: number;
  fillClass: string;
  ghostClass?: string;
  trackBgClass?: string;
  className?: string;
  fallbackClassName?: string;
}

export function IllustratedBar({
  frame,
  pct,
  ghostPct,
  fillClass,
  ghostClass = 'bg-amber-300/80',
  trackBgClass = 'bg-[#100d0e]/92',
  className = '',
  fallbackClassName = 'h-3 border border-[#9e8e72]/65 rounded-sm',
}: IllustratedBarProps) {
  const safePct = Math.max(0, Math.min(100, pct));
  const safeGhost = ghostPct !== undefined ? Math.max(0, Math.min(100, ghostPct)) : undefined;

  if (!frame || !frame.url) {
    return (
      <div className={`relative overflow-hidden ${trackBgClass} ${fallbackClassName} ${className}`}>
        {safeGhost !== undefined && (
          <div
            className={`absolute inset-y-0 left-0 ${ghostClass} transition-[width] duration-150`}
            style={{ width: `${safeGhost}%` }}
          />
        )}
        <div
          className={`absolute inset-y-0 left-0 ${fillClass}`}
          style={{ width: `${safePct}%` }}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative select-none ${className}`}
      style={{ aspectRatio: `${frame.aspect}` }}
    >
      {/* Recessed dark track + live fills clipped strictly inside punched frame interior */}
      <div
        className={`absolute overflow-hidden ${trackBgClass}`}
        style={{
          left: `${Math.max(0, frame.leftPct - 0.5)}%`,
          right: `${Math.max(0, frame.rightPct - 0.5)}%`,
          top: `${Math.max(0, frame.topPct - 1.5)}%`,
          bottom: `${Math.max(0, frame.bottomPct - 1.5)}%`,
        }}
      >
        {safeGhost !== undefined && (
          <div
            className={`absolute inset-y-0 left-0 ${ghostClass} transition-[width] duration-150`}
            style={{ width: `${safeGhost}%` }}
          />
        )}
        <div
          className={`absolute inset-y-0 left-0 ${fillClass}`}
          style={{ width: `${safePct}%` }}
        />
        {/* Subtle inner bevel highlight along top of recessed bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[35%] bg-gradient-to-b from-white/18 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[35%] bg-gradient-to-t from-black/42 to-transparent" />
      </div>

      {/* Hand-drawn forged-iron frame overlay */}
      <img
        src={frame.url}
        alt=""
        draggable={false}
        className="pointer-events-none relative z-10 h-full w-full object-fill drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]"
      />
    </div>
  );
}
