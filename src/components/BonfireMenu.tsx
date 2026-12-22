import { useState } from 'react';
import {
  Flame,
  FlaskConical,
  Lock,
  Map as MapIcon,
  Shield,
  Sparkles,
  Sword,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  getEstusHealAmount,
  getEstusUpgradeCost,
  getLevelUpCost,
  getMaxHp,
  getMaxMana,
  getMaxStamina,
  getWeaponDamage,
} from '../game/engine';
import {
  BONFIRES,
  SPELL_DEFS,
  TALISMAN_DEFS,
  WEAPON_DEFS,
  type BonfireId,
  type GearState,
  type PlayerSaveData,
  type SpellId,
  type TalismanId,
  type WeaponId,
} from '../game/types';

type BonfireTab = 'level' | 'travel' | 'spells' | 'gear' | 'estus';

interface BonfireMenuProps {
  save: PlayerSaveData;
  gear: GearState;
  onLevelUp: (stat: 'vigor' | 'endurance' | 'strength' | 'mind') => void;
  onTravel: (bonfireId: BonfireId) => void;
  onAttune: (spell: SpellId) => void;
  onEquipWeapon: (id: WeaponId) => void;
  onToggleTalisman: (id: TalismanId) => void;
  onReinforceEstus: () => void;
  onLeave: () => void;
}

const BIOME_NODES = [
  { id: 'ashlit', name: 'Пепельный мост', status: 'Unlocked', x: '22%', y: '34%' },
  { id: 'catacombs', name: 'Затопленные катакомбы', status: 'Locked', x: '44%', y: '72%' },
  { id: 'wood', name: 'Забытый лес', status: 'Locked', x: '62%', y: '28%' },
  { id: 'keep', name: 'Внутренняя цитадель', status: 'Locked', x: '84%', y: '56%' },
];

export function BonfireMenu({
  save,
  gear,
  onLevelUp,
  onTravel,
  onAttune,
  onEquipWeapon,
  onToggleTalisman,
  onReinforceEstus,
  onLeave,
}: BonfireMenuProps) {
  const [tab, setTab] = useState<BonfireTab>('level');
  const [selectedBonfire, setSelectedBonfire] = useState<BonfireId>(save.bonfireId);
  const wDef = WEAPON_DEFS[gear.equippedWeapon];

  const levelCost = getLevelUpCost(save.level);
  const estusCost = getEstusUpgradeCost(save.estusLevel);
  const canLevel = save.souls >= levelCost;
  const canUpgradeEstus = save.estusLevel < 5 && save.souls >= estusCost;
  const activeBf = BONFIRES.find((b) => b.id === selectedBonfire) ?? BONFIRES[0];
  const isLitSelected = save.litBonfires.includes(selectedBonfire);
  const isCurrentSelected = save.bonfireId === selectedBonfire;

  const statRows: {
    key: 'vigor' | 'endurance' | 'strength' | 'mind';
    label: string;
    value: number;
    effect: string;
  }[] = [
    {
      key: 'vigor',
      label: 'Живучесть',
      value: save.vigor,
      effect: `Макс. ОЗ ${getMaxHp(save.vigor)} → ${getMaxHp(save.vigor + 1)}`,
    },
    {
      key: 'endurance',
      label: 'Выносливость',
      value: save.endurance,
      effect: `Выносл. ${getMaxStamina(save.endurance)} → ${getMaxStamina(save.endurance + 1)}`,
    },
    {
      key: 'strength',
      label: 'Сила',
      value: save.strength,
      effect: `Атака ${Math.round(getWeaponDamage(save.strength) * wDef.dmgMul)} → ${Math.round(getWeaponDamage(save.strength + 1) * wDef.dmgMul)}`,
    },
    {
      key: 'mind',
      label: 'Разум',
      value: save.mind,
      effect: `Мана ${getMaxMana(save.mind)} → ${getMaxMana(save.mind + 1)}`,
    },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="gothic-panel flex h-full max-h-[490px] w-full max-w-4xl flex-col overflow-hidden rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#9a8e78]/30 px-5 py-3">
          <div className="flex items-center gap-3">
            <Flame className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg tracking-wide text-[#f4e9d3]">
                {BONFIRES.find((b) => b.id === save.bonfireId)?.name ?? 'Костёр'}
              </h2>
              <p className="text-[11px] text-[#b4a997]">
                Души ·{' '}
                <span className="font-semibold text-amber-200 tabular-nums">
                  {save.souls.toLocaleString('ru-RU')}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLeave}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#9a8e78]/35 text-[#dcd2c0] hover:border-amber-400/70"
            aria-label="Уйти от костра"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === 'level' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {statRows.map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between rounded-lg border border-[#9a8e78]/25 bg-[#121319]/85 px-4 py-3"
                >
                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-display text-base text-[#f0e6d2]">{row.label}</span>
                      <span className="text-lg font-semibold text-amber-300 tabular-nums">
                        {row.value}
                      </span>
                    </div>
                    <p className="text-xs text-[#a39a8b] tabular-nums">{row.effect}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!canLevel}
                    onClick={() => onLevelUp(row.key)}
                    className={`rounded-md px-3.5 py-2 text-xs font-semibold tabular-nums whitespace-nowrap ${
                      canLevel
                        ? 'gothic-button-amber'
                        : 'border border-[#5c574d]/40 bg-[#1a1b22] text-[#6d6a64] cursor-not-allowed'
                    }`}
                  >
                    +1 ({levelCost})
                  </button>
                </div>
              ))}
              <div className="sm:col-span-2 mt-1 flex items-center justify-between border-t border-[#9a8e78]/20 pt-3 text-xs text-[#b5aa98]">
                <span>Уровень {save.level}</span>
                <span className="tabular-nums">Стоимость уровня: {levelCost} душ</span>
              </div>
            </div>
          )}

          {tab === 'travel' && (
            <div className="grid h-full grid-cols-1 gap-4 sm:grid-cols-[1.4fr_1fr]">
              {/* Parchment Ashen Realm World Map */}
              <div className="relative min-h-[210px] overflow-hidden rounded-lg border border-[#8e744e]/60 bg-gradient-to-br from-[#c9b48d] via-[#b89f76] to-[#9b8059] p-3 text-[#2a1f12] shadow-inner">
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M 22 34 Q 32 58 44 72 T 62 28 T 84 56"
                    fill="none"
                    stroke="#4b351e"
                    strokeWidth="0.9"
                    strokeDasharray="2 2"
                  />
                </svg>

                <div className="relative z-10 flex items-center justify-between text-[11px] font-display font-bold tracking-wider uppercase text-[#3b2916]">
                  <span>Пепельные земли</span>
                  <span>Биом 1 / 4</span>
                </div>

                {BIOME_NODES.map((node) => (
                  <div
                    key={node.id}
                    style={{ left: node.x, top: node.y }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center text-center"
                  >
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 shadow ${
                        node.status === 'Unlocked'
                          ? 'border-[#3b2109] bg-amber-500 text-white'
                          : 'border-[#4a3a26]/60 bg-[#6e5c44]/70 text-[#2b2013]'
                      }`}
                    >
                      {node.status === 'Unlocked' ? (
                        <Flame className="h-4 w-4" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <span className="mt-1 whitespace-nowrap rounded bg-[#23180c]/75 px-1.5 py-0.5 text-[10px] font-semibold text-[#f5ebd6]">
                      {node.name}
                    </span>
                  </div>
                ))}
              </div>

              {/* Bonfire Fast Travel List */}
              <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#9a8e78]/30 bg-[#12141b]/90 p-3.5">
                <div>
                  <h3 className="font-display text-sm tracking-wide text-amber-200">
                    {activeBf.name}
                  </h3>
                  <p className="text-[11px] text-[#a79d8e]">
                    {activeBf.region} · Угроза: {activeBf.threatLevel}
                  </p>
                  <div className="mt-3 space-y-2">
                    {BONFIRES.map((bf) => {
                      const lit = save.litBonfires.includes(bf.id);
                      const isCur = save.bonfireId === bf.id;
                      const sel = selectedBonfire === bf.id;
                      return (
                        <button
                          key={bf.id}
                          type="button"
                          onClick={() => setSelectedBonfire(bf.id)}
                          className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                            sel
                              ? 'border-amber-400/75 bg-amber-500/15 text-[#f7ecd7]'
                              : 'border-[#6d6558]/35 bg-[#191b23] text-[#c7beae]'
                          }`}
                        >
                          <span className="font-medium">{bf.name}</span>
                          <span className="text-[10px] opacity-80 whitespace-nowrap">
                            {isCur ? 'Текущий' : lit ? 'Зажжён' : 'Не зажжён'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!isLitSelected || isCurrentSelected}
                  onClick={() => onTravel(selectedBonfire)}
                  className={`w-full rounded-md py-2 text-xs font-display tracking-wide ${
                    isLitSelected && !isCurrentSelected
                      ? 'gothic-button-amber'
                      : 'border border-[#5c574d]/40 bg-[#1a1b22] text-[#6d6a64] cursor-not-allowed'
                  }`}
                >
                  {isCurrentSelected
                    ? 'Текущий костёр'
                    : isLitSelected
                      ? 'Переместиться (0 душ)'
                      : 'Костёр не зажжён'}
                </button>
              </div>
            </div>
          )}

          {tab === 'spells' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(Object.keys(SPELL_DEFS) as SpellId[]).map((id) => {
                const sp = SPELL_DEFS[id];
                const equipped = save.attunedSpell === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onAttune(id)}
                    className={`flex flex-col justify-between rounded-lg border p-4 text-left transition-colors ${
                      equipped
                        ? 'border-sky-400/75 bg-sky-500/15'
                        : 'border-[#9a8e78]/25 bg-[#12141b]/85 hover:border-[#d6c29d]/55'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm text-[#f4ead7]">{sp.name}</span>
                        <span className="text-[11px] font-semibold text-sky-300 tabular-nums whitespace-nowrap">
                          {sp.manaCost} ОМ
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#b2a797]">{sp.summary}</p>
                    </div>
                    <span
                      className={`mt-4 text-[11px] font-semibold ${
                        equipped ? 'text-sky-200' : 'text-[#9d9384]'
                      }`}
                    >
                      {equipped ? 'Экипировано' : 'Выбрать'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'gear' && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-display text-xs tracking-wider uppercase text-amber-200">
                    Оружие
                  </h3>
                  <span className="text-[11px] text-[#9e9485] tabular-nums">
                    Найдено: {gear.unlockedWeapons.length} / 3
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {(Object.keys(WEAPON_DEFS) as WeaponId[]).map((id) => {
                    const def = WEAPON_DEFS[id];
                    const unlocked = gear.unlockedWeapons.includes(id);
                    const equipped = gear.equippedWeapon === id;
                    const estAtk = Math.round(getWeaponDamage(save.strength) * def.dmgMul);
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onEquipWeapon(id)}
                        className={`flex flex-col justify-between rounded-lg border p-3 text-left transition-colors ${
                          equipped
                            ? 'border-amber-400/80 bg-amber-500/15'
                            : unlocked
                              ? 'border-[#9a8e78]/30 bg-[#12141b]/85 hover:border-[#d6c29d]/60'
                              : 'border-[#5c574d]/25 bg-[#101116]/75 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-xs text-[#f4ead7]">{def.name}</span>
                            {unlocked ? (
                              <span className="text-[10px] font-semibold text-amber-300 tabular-nums whitespace-nowrap">
                                АТК {estAtk}
                              </span>
                            ) : (
                              <Lock className="h-3.5 w-3.5 shrink-0 text-[#7d766b]" />
                            )}
                          </div>
                          <p className="mt-1.5 text-[11px] leading-snug text-[#aba090]">
                            {unlocked ? def.summary : def.unlockHint}
                          </p>
                        </div>
                        <span
                          className={`mt-2.5 text-[10px] font-semibold ${
                            equipped
                              ? 'text-amber-200'
                              : unlocked
                                ? 'text-[#9d9384]'
                                : 'text-[#6c665d]'
                          }`}
                        >
                          {equipped ? 'Надето' : unlocked ? 'Выбрать' : 'Заперто'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[#9a8e78]/20 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-display text-xs tracking-wider uppercase text-sky-200">
                    Талисманы
                  </h3>
                  <span className="text-[11px] text-[#9e9485] tabular-nums">
                    Слоты: {gear.equippedTalismans.length} / 2
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(Object.keys(TALISMAN_DEFS) as TalismanId[]).map((id) => {
                    const def = TALISMAN_DEFS[id];
                    const unlocked = gear.unlockedTalismans.includes(id);
                    const equipped = gear.equippedTalismans.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onToggleTalisman(id)}
                        className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-left transition-colors ${
                          equipped
                            ? 'border-sky-400/75 bg-sky-500/15'
                            : unlocked
                              ? 'border-[#9a8e78]/30 bg-[#12141b]/85 hover:border-[#d6c29d]/60'
                              : 'border-[#5c574d]/25 bg-[#101116]/75 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-display text-xs text-[#f4ead7]">{def.name}</span>
                            {!unlocked && <Lock className="h-3 w-3 text-[#7d766b]" />}
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[#aba090]">
                            {unlocked ? def.summary : def.unlockHint}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-[10px] font-semibold whitespace-nowrap ${
                            equipped
                              ? 'text-sky-200'
                              : unlocked
                                ? 'text-[#9d9384]'
                                : 'text-[#6c665d]'
                          }`}
                        >
                          {equipped ? 'Активен' : unlocked ? 'Надеть' : 'Заперт'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'estus' && (
            <div className="flex flex-col items-center justify-center gap-4 py-3 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-400/70 bg-amber-500/15 shadow-[0_0_24px_rgba(245,158,11,0.3)]">
                <FlaskConical className="h-8 w-8 text-amber-300" />
              </div>
              <div>
                <h3 className="font-display text-lg text-[#f5ebd6]">
                  Фляга Эстуса +{save.estusLevel}
                </h3>
                <p className="mt-1 text-xs text-[#b2a797] tabular-nums">
                  Заряды: {save.estusMax} / 10 · Лечение:{' '}
                  {getEstusHealAmount(save.estusLevel, getMaxHp(save.vigor))} ОЗ
                </p>
              </div>
              <button
                type="button"
                disabled={!canUpgradeEstus}
                onClick={onReinforceEstus}
                className={`rounded-md px-5 py-2.5 text-xs font-display tracking-wide ${
                  canUpgradeEstus
                    ? 'gothic-button-amber'
                    : 'border border-[#5c574d]/40 bg-[#1a1b22] text-[#6d6a64] cursor-not-allowed'
                }`}
              >
                {save.estusLevel >= 5
                  ? 'Макс. усиление'
                  : `Усилить (${estusCost} душ)`}
              </button>
            </div>
          )}
        </div>

        {/* Bottom Bonfire Navigation Tabs */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 border-t border-[#9a8e78]/30 bg-[#101116] p-2.5">
          {[
            { id: 'level' as const, label: 'Уровень', icon: TrendingUp },
            { id: 'travel' as const, label: 'Карта', icon: MapIcon },
            { id: 'spells' as const, label: 'Магия', icon: Sparkles },
            { id: 'gear' as const, label: 'Снаряжение', icon: Sword },
            { id: 'estus' as const, label: 'Эстус', icon: FlaskConical },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-md py-2 text-[11px] sm:text-xs font-display transition-colors ${
                  active
                    ? 'bg-amber-500/20 border border-amber-400/70 text-amber-100'
                    : 'bg-[#191b22] border border-[#9a8e78]/25 text-[#c7beae] hover:border-[#d6c29d]/50'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onLeave}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-md border border-[#9a8e78]/35 bg-[#191b22] py-2 text-[11px] sm:text-xs font-display text-[#e5dccb] hover:border-amber-400/60"
          >
            <Shield className="h-4 w-4" />
            <span className="whitespace-nowrap">Уйти</span>
          </button>
        </div>
      </div>
    </div>
  );
}
