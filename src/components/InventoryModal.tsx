import { useState } from 'react';
import { Cloud, CloudOff, Lock, LogIn, LogOut, Music2, RotateCcw, Save, Shield, Sparkles, Sword, X } from 'lucide-react';
import { getMaxHp, getMaxMana, getMaxStamina, getWeaponDamage } from '../game/engine';
import {
  SPELL_DEFS,
  TALISMAN_DEFS,
  WEAPON_DEFS,
  type GearState,
  type PlayerSaveData,
  type TalismanId,
  type WeaponId,
} from '../game/types';
import type { User } from '../lib/firebase';

interface InventoryModalProps {
  save: PlayerSaveData;
  gear: GearState;
  user: User | null;
  cloudStatus: 'idle' | 'saving' | 'saved' | 'error';
  onEquipWeapon: (id: WeaponId) => void;
  onToggleTalisman: (id: TalismanId) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onManualSave: () => void;
  onResetGame: () => void;
  onClose: () => void;
  showKeyHints: boolean;
  onToggleKeyHints: () => void;
  musicVolume: number;
  onChangeMusicVolume: (v: number) => void;
}

export function InventoryModal({
  save,
  gear,
  user,
  cloudStatus,
  onEquipWeapon,
  onToggleTalisman,
  onSignIn,
  onSignOut,
  onManualSave,
  onResetGame,
  onClose,
  showKeyHints,
  onToggleKeyHints,
  musicVolume,
  onChangeMusicVolume,
}: InventoryModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const spell = SPELL_DEFS[save.attunedSpell];
  const weapon = WEAPON_DEFS[gear.equippedWeapon];
  const atk = Math.round(getWeaponDamage(save.strength) * weapon.dmgMul);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-3 backdrop-blur-sm">
      <div className="gothic-panel flex h-full max-h-[470px] w-full max-w-3xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-[#9a8e78]/30 px-5 py-3">
          <h2 className="font-display text-lg tracking-wide text-[#f3e8d2]">
            Пепельный Странник
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#9a8e78]/35 text-[#dcd2c0] hover:border-amber-400/70"
            aria-label="Закрыть меню"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:grid-cols-[1.2fr_1fr]">
          {/* Left: Gear & Status Summary */}
          <div className="space-y-3">
            <div className="rounded-lg border border-[#9a8e78]/25 bg-[#12141b]/90 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Sword className="h-5 w-5 shrink-0 text-amber-300" />
                  <div>
                    <div className="font-display text-sm text-[#f4ead7]">{weapon.name}</div>
                    <div className="text-[11px] text-[#a99f90] tabular-nums">
                      АТК {atk} · Оглуш. ×{weapon.poiseMul.toFixed(2)} · Масштаб СИЛ
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-amber-200 font-medium whitespace-nowrap">Надето</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(Object.keys(WEAPON_DEFS) as WeaponId[]).map((id) => {
                  const def = WEAPON_DEFS[id];
                  const unlocked = gear.unlockedWeapons.includes(id);
                  const active = gear.equippedWeapon === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onEquipWeapon(id)}
                      className={`flex items-center gap-1 rounded border px-2 py-1 text-[10px] transition-colors whitespace-nowrap ${
                        active
                          ? 'border-amber-400/80 bg-amber-500/20 text-amber-100'
                          : unlocked
                            ? 'border-[#9a8e78]/30 bg-[#191b23] text-[#c7beae] hover:border-amber-300/55'
                            : 'border-[#5c574d]/25 bg-[#14151b] text-[#6d6a64] cursor-not-allowed'
                      }`}
                    >
                      {!unlocked && <Lock className="h-2.5 w-2.5" />}
                      <span>{def.name}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#9a8e78]/20 pt-3">
                <div className="flex items-center gap-2.5">
                  <Shield className="h-5 w-5 shrink-0 text-sky-300" />
                  <div>
                    <div className="font-display text-sm text-[#f4ead7]">Пепельный щит</div>
                    <div className="text-[11px] text-[#a99f90]">
                      Тап: Парирование · Удерж.: Блок (85%)
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-3 border-t border-[#9a8e78]/20 pt-3">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 font-display text-sky-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    Талисманы
                  </span>
                  <span className="text-[#9e9485] tabular-nums">
                    {gear.equippedTalismans.length} / 2
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(TALISMAN_DEFS) as TalismanId[]).map((id) => {
                    const def = TALISMAN_DEFS[id];
                    const unlocked = gear.unlockedTalismans.includes(id);
                    const active = gear.equippedTalismans.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onToggleTalisman(id)}
                        title={unlocked ? def.summary : def.unlockHint}
                        className={`flex items-center gap-1 rounded border px-2 py-1 text-left text-[10px] transition-colors ${
                          active
                            ? 'border-sky-400/75 bg-sky-500/20 text-sky-100'
                            : unlocked
                              ? 'border-[#9a8e78]/30 bg-[#191b23] text-[#c7beae] hover:border-sky-300/55'
                              : 'border-[#5c574d]/25 bg-[#14151b] text-[#6d6a64] cursor-not-allowed'
                        }`}
                      >
                        {!unlocked && <Lock className="h-2.5 w-2.5 shrink-0" />}
                        <span className="truncate">{def.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-[#9a8e78]/20 bg-[#12141b]/80 p-3">
                <div className="text-[#9e9485]">Уровень / Души</div>
                <div className="mt-1 font-display text-sm text-[#f5ebd6] tabular-nums">
                  Ур. {save.level} · {save.souls.toLocaleString('ru-RU')}
                </div>
              </div>
              <div className="rounded-lg border border-[#9a8e78]/20 bg-[#12141b]/80 p-3">
                <div className="text-[#9e9485]">ОЗ / Выносл. / Мана</div>
                <div className="mt-1 font-semibold text-[#e6dfd2] tabular-nums">
                  {getMaxHp(save.vigor)} / {getMaxStamina(save.endurance)} / {getMaxMana(save.mind)}
                </div>
              </div>
              <div className="rounded-lg border border-[#9a8e78]/20 bg-[#12141b]/80 p-3">
                <div className="text-[#9e9485]">Выбранное заклинание</div>
                <div className="mt-1 font-semibold text-sky-200">
                  {spell.name} ({spell.manaCost} ОМ)
                </div>
              </div>
              <div className="rounded-lg border border-[#9a8e78]/20 bg-[#12141b]/80 p-3">
                <div className="text-[#9e9485]">Смерти / Срез</div>
                <div className="mt-1 font-semibold text-[#e6dfd2] tabular-nums">
                  {save.deaths} · {save.shortcutUnlocked ? 'Открыт' : 'Закрыт'}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Cloud Save & Controls */}
          <div className="flex flex-col justify-between gap-3">
            <div className="rounded-lg border border-[#9a8e78]/30 bg-[#12141b]/90 p-3.5">
              <div className="flex items-center gap-2 text-xs font-display text-amber-200">
                {user ? <Cloud className="h-4 w-4" /> : <CloudOff className="h-4 w-4 text-[#8c8478]" />}
                <span>Облачное сохранение (Google)</span>
              </div>
              {user ? (
                <div className="mt-2 space-y-2.5 text-xs">
                  <p className="truncate text-[#d9d0c0]">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-[11px] text-[#a2998a]">
                    {cloudStatus === 'saving'
                      ? 'Синхронизация...'
                      : cloudStatus === 'saved'
                        ? 'Сохранено в облаке'
                        : cloudStatus === 'error'
                          ? 'Ошибка сети (сохранено локально)'
                          : 'Подключено'}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={onManualSave}
                      className="gothic-button-amber flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium whitespace-nowrap"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Сохранить
                    </button>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="gothic-button flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs whitespace-nowrap"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Выйти
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-2 space-y-2.5 text-xs">
                  <p className="text-[#a89e8f]">
                    Игра сохраняется локально. Войдите через Google, чтобы синхронизировать прогресс между устройствами.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="gothic-button-amber flex w-full items-center justify-center gap-2 rounded-md py-2 text-xs font-medium whitespace-nowrap"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Войти через Google
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-[#9a8e78]/25 bg-[#12141b]/85 px-3 py-2.5 text-[11px] text-[#d6ccb8]">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-display text-xs text-amber-200/95">
                  <Music2 className="h-3.5 w-3.5" />
                  Музыка собора
                </span>
                <span className="tabular-nums text-[11px] text-[#a99f90]">
                  {Math.round(musicVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={2}
                value={Math.round(musicVolume * 100)}
                onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
                aria-label="Громкость музыки"
                className="mt-1.5 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#2a2c35] accent-amber-400"
              />
            </div>

            <div className="rounded-lg border border-[#9a8e78]/20 bg-[#12141b]/75 p-3 text-[11px] text-[#aba191]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="font-display text-xs text-[#e3d9c6]">Управление (клавиатура)</div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showKeyHints}
                  onClick={onToggleKeyHints}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                    showKeyHints
                      ? 'border-amber-400/70 bg-amber-950/70 text-amber-200'
                      : 'border-[#9a8e78]/35 bg-[#1b1e28] text-[#9e9587]'
                  }`}
                >
                  <span>Подсказки клавиш:</span>
                  <span className="font-bold">{showKeyHints ? 'Вкл' : 'Выкл'}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                <span>Движение: A / D, ← / →</span>
                <span>Прыжок: W / Space / ↑</span>
                <span>Удар: J / Z</span>
                <span>Тяжёлый: U / X</span>
                <span>Перекат: K / Shift</span>
                <span>Парир./Блок: L / C</span>
                <span>Магия: I / Q</span>
                <span>Эстус: E / R</span>
                <span>Действие: F</span>
                <span>Меню: Esc / Tab</span>
              </div>
            </div>

            <div className="rounded-lg border border-red-900/35 bg-[#150f11]/85 p-3">
              {confirmReset ? (
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-medium text-red-200">
                    Точно сбросить весь прогресс?
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        onResetGame();
                      }}
                      className="flex flex-1 items-center justify-center rounded-md border border-red-500/70 bg-red-950/90 py-1.5 text-xs font-medium text-red-100 hover:bg-red-900/90 whitespace-nowrap"
                    >
                      Да, заново
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="gothic-button flex-1 rounded-md py-1.5 text-xs whitespace-nowrap"
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-md border border-red-900/50 bg-[#1f1315]/85 py-2 text-xs font-medium text-red-200/90 hover:border-red-600/70 hover:text-red-100 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Начать заново
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
