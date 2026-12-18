import { Cloud, CloudOff, LogIn, LogOut, Save, Shield, Sword, X } from 'lucide-react';
import { getMaxHp, getMaxMana, getMaxStamina, getWeaponDamage } from '../game/engine';
import { SPELL_DEFS, type PlayerSaveData } from '../game/types';
import type { User } from '../lib/firebase';

interface InventoryModalProps {
  save: PlayerSaveData;
  user: User | null;
  cloudStatus: 'idle' | 'saving' | 'saved' | 'error';
  onSignIn: () => void;
  onSignOut: () => void;
  onManualSave: () => void;
  onClose: () => void;
}

export function InventoryModal({
  save,
  user,
  cloudStatus,
  onSignIn,
  onSignOut,
  onManualSave,
  onClose,
}: InventoryModalProps) {
  const spell = SPELL_DEFS[save.attunedSpell];
  const atk = getWeaponDamage(save.strength);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-3 backdrop-blur-sm">
      <div className="gothic-panel flex h-full max-h-[470px] w-full max-w-3xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-[#9a8e78]/30 px-5 py-3">
          <h2 className="font-display text-lg tracking-wide text-[#f3e8d2]">
            The Ashen Wanderer
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#9a8e78]/35 text-[#dcd2c0] hover:border-amber-400/70"
            aria-label="Close Menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:grid-cols-[1.2fr_1fr]">
          {/* Left: Gear & Status Summary */}
          <div className="space-y-3">
            <div className="rounded-lg border border-[#9a8e78]/25 bg-[#12141b]/90 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Sword className="h-5 w-5 text-amber-300" />
                  <div>
                    <div className="font-display text-sm text-[#f4ead7]">Cinder Broadsword</div>
                    <div className="text-[11px] text-[#a99f90]">
                      ATK {atk} · Scaling STR · Unbreakable
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-amber-200 font-medium">Equipped</span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#9a8e78]/20 pt-3">
                <div className="flex items-center gap-2.5">
                  <Shield className="h-5 w-5 text-sky-300" />
                  <div>
                    <div className="font-display text-sm text-[#f4ead7]">Ashen Kite Shield</div>
                    <div className="text-[11px] text-[#a99f90]">
                      Tap: Parry · Hold: Block (85% Absorb)
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-[#9a8e78]/20 bg-[#12141b]/80 p-3">
                <div className="text-[#9e9485]">Level / Souls</div>
                <div className="mt-1 font-display text-sm text-[#f5ebd6] tabular-nums">
                  Lv.{save.level} · {save.souls.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg border border-[#9a8e78]/20 bg-[#12141b]/80 p-3">
                <div className="text-[#9e9485]">HP / Stamina / Focus</div>
                <div className="mt-1 font-semibold text-[#e6dfd2] tabular-nums">
                  {getMaxHp(save.vigor)} / {getMaxStamina(save.endurance)} / {getMaxMana(save.mind)}
                </div>
              </div>
              <div className="rounded-lg border border-[#9a8e78]/20 bg-[#12141b]/80 p-3">
                <div className="text-[#9e9485]">Attuned Spell</div>
                <div className="mt-1 font-semibold text-sky-200">
                  {spell.name} ({spell.manaCost} MP)
                </div>
              </div>
              <div className="rounded-lg border border-[#9a8e78]/20 bg-[#12141b]/80 p-3">
                <div className="text-[#9e9485]">Deaths / Shortcut</div>
                <div className="mt-1 font-semibold text-[#e6dfd2] tabular-nums">
                  {save.deaths} · {save.shortcutUnlocked ? 'Open' : 'Locked'}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Cloud Save & Controls */}
          <div className="flex flex-col justify-between gap-3">
            <div className="rounded-lg border border-[#9a8e78]/30 bg-[#12141b]/90 p-3.5">
              <div className="flex items-center gap-2 text-xs font-display text-amber-200">
                {user ? <Cloud className="h-4 w-4" /> : <CloudOff className="h-4 w-4 text-[#8c8478]" />}
                <span>Cloud Save (Google)</span>
              </div>
              {user ? (
                <div className="mt-2 space-y-2.5 text-xs">
                  <p className="truncate text-[#d9d0c0]">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-[11px] text-[#a2998a]">
                    {cloudStatus === 'saving'
                      ? 'Syncing save...'
                      : cloudStatus === 'saved'
                        ? 'Synced to cloud'
                        : cloudStatus === 'error'
                          ? 'Cloud sync failed (saved locally)'
                          : 'Connected'}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={onManualSave}
                      className="gothic-button-amber flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Now
                    </button>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="gothic-button flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-2 space-y-2.5 text-xs">
                  <p className="text-[#a89e8f]">
                    Playing locally. Sign in with Google to sync your progress across devices.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="gothic-button-amber flex w-full items-center justify-center gap-2 rounded-md py-2 text-xs font-medium"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-[#9a8e78]/20 bg-[#12141b]/75 p-3 text-[11px] text-[#aba191]">
              <div className="mb-1.5 font-display text-xs text-[#e3d9c6]">Keyboard Controls</div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                <span>Move: A / D or ← / →</span>
                <span>Jump: W / Space / ↑</span>
                <span>Attack: J / Z</span>
                <span>Heavy: U / X</span>
                <span>Roll: K / Shift</span>
                <span>Parry/Block: L / C</span>
                <span>Spell: I / Q</span>
                <span>Estus: E / R</span>
                <span>Interact: F</span>
                <span>Menu: Esc / Tab</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
