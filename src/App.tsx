import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Flame,
  FlaskConical,
  LogIn,
  Menu,
  RotateCw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BonfireMenu } from './components/BonfireMenu';
import { InventoryModal } from './components/InventoryModal';
import { TouchControls } from './components/TouchControls';
import { sound } from './game/audio';
import { AshlitGameEngine, getMaxHp, getMaxMana, getMaxStamina } from './game/engine';
import {
  DEFAULT_SAVE_DATA,
  type BonfireId,
  type GameScreen,
  type HudSnapshot,
  type PlayerSaveData,
  type SpellId,
} from './game/types';
import {
  auth,
  loadPlayerSave,
  onAuthStateChanged,
  sanitizeSaveData,
  signInWithGoogle,
  signOutAccount,
  upsertPlayerSave,
  type User,
} from './lib/firebase';

const LOCAL_SAVE_KEY = 'ashlit_bridge_save_v1';
const KEY_HINTS_STORAGE_KEY = 'ashlit_bridge_key_hints_v1';

function readKeyHintsPref(): boolean {
  try {
    const raw = localStorage.getItem(KEY_HINTS_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

function readLocalSave(): PlayerSaveData {
  try {
    const raw = localStorage.getItem(LOCAL_SAVE_KEY);
    if (!raw) return DEFAULT_SAVE_DATA;
    return sanitizeSaveData({ ...DEFAULT_SAVE_DATA, ...JSON.parse(raw) });
  } catch {
    return DEFAULT_SAVE_DATA;
  }
}

function writeLocalSave(save: PlayerSaveData): void {
  try {
    localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(sanitizeSaveData(save)));
  } catch {
    // Ignore storage quota errors
  }
}

const INITIAL_HUD: HudSnapshot = {
  hp: getMaxHp(10),
  maxHp: getMaxHp(10),
  hpGhost: getMaxHp(10),
  stamina: getMaxStamina(10),
  maxStamina: getMaxStamina(10),
  mana: getMaxMana(10),
  maxMana: getMaxMana(10),
  souls: 0,
  estusCount: 3,
  estusMax: 3,
  attunedSpell: 'cinder_bolt',
  wardActive: false,
  burnBuildup: 0,
  isBurned: false,
  staminaExhausted: false,
  shieldState: 'IDLE',
  parryReadyHint: false,
  riposteAvailable: false,
  interactPrompt: null,
  activeBanner: null,
  bossActive: false,
  bossName: 'Арбитр Пепла',
  bossHp: 1150,
  bossMaxHp: 1150,
  bossHpGhost: 1150,
  bossStagger: 0,
  bossMaxStagger: 145,
  bossStaggered: false,
  bossPhase: 1,
  regionName: 'Пепельный готический мост',
  saveData: DEFAULT_SAVE_DATA,
  canFastTravel: false,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<AshlitGameEngine | null>(null);
  const userRef = useRef<User | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [dismissRotate, setDismissRotate] = useState(false);
  const [confirmTitleReset, setConfirmTitleReset] = useState(false);
  const [showKeyHints, setShowKeyHints] = useState<boolean>(() => readKeyHintsPref());

  const handleToggleKeyHints = useCallback(() => {
    setShowKeyHints((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(KEY_HINTS_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const persistSave = useCallback((saveData: PlayerSaveData) => {
    const clean = sanitizeSaveData(saveData);
    writeLocalSave(clean);
    const activeUser = userRef.current;
    if (!activeUser || !activeUser.emailVerified) return;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    setCloudStatus('saving');
    saveTimerRef.current = window.setTimeout(() => {
      void upsertPlayerSave(activeUser, clean)
        .then(() => setCloudStatus('saved'))
        .catch(() => setCloudStatus('error'));
    }, 350);
  }, []);

  // Boot game engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new AshlitGameEngine(canvas, {
      onHudUpdate: (snap) => setHud(snap),
      onScreenChange: (next) => setScreen(next),
      onSaveRequested: (saveData) => persistSave(saveData),
    });

    const local = readLocalSave();
    engine.applySaveData(local, true);
    engine.startLoop();
    engineRef.current = engine;

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      engine.stopLoop();
      engineRef.current = null;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [persistSave]);

  // Listen to Firebase Auth state and hydrate cloud save
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      userRef.current = nextUser;
      setUser(nextUser);
      if (!nextUser) {
        setCloudStatus('idle');
        return;
      }
      try {
        const cloud = await loadPlayerSave(nextUser.uid);
        if (cloud && engineRef.current) {
          writeLocalSave(cloud);
          engineRef.current.applySaveData(cloud, true);
          setCloudStatus('saved');
        } else if (engineRef.current && nextUser.emailVerified) {
          // Seed first cloud save from current local progress
          const current = engineRef.current.getSaveSnapshot();
          await upsertPlayerSave(nextUser, current);
          setCloudStatus('saved');
        }
      } catch {
        setCloudStatus('error');
      }
    });
    return unsub;
  }, []);

  // Desktop keyboard controls
  useEffect(() => {
    const held = new Set<string>();
    const syncMove = () => {
      const eng = engineRef.current;
      if (!eng) return;
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      const down = held.has('KeyS') || held.has('ArrowDown');
      eng.setMoveInput((right ? 1 : 0) - (left ? 1 : 0), down ? 1 : 0);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;
      if (e.repeat) return;

      held.add(e.code);

      if (e.code === 'Escape' || e.code === 'Tab') {
        e.preventDefault();
        if (screen === 'PLAYING') eng.setScreen('INVENTORY');
        else if (screen === 'INVENTORY' || screen === 'BONFIRE') eng.setScreen('PLAYING');
        return;
      }

      if (screen !== 'PLAYING') return;

      if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'KeyD' || e.code === 'ArrowRight' || e.code === 'KeyS' || e.code === 'ArrowDown') {
        syncMove();
      } else if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        eng.pressJump();
      } else if (e.code === 'KeyJ' || e.code === 'KeyZ') {
        eng.pressLightAttack();
      } else if (e.code === 'KeyU' || e.code === 'KeyX') {
        eng.pressHeavyAttack();
      } else if (e.code === 'KeyK' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        eng.pressRoll();
      } else if (e.code === 'KeyL' || e.code === 'KeyC') {
        eng.pressShield();
      } else if (e.code === 'KeyI' || e.code === 'KeyQ') {
        eng.pressSpell();
      } else if (e.code === 'KeyE' || e.code === 'KeyR') {
        eng.pressEstus();
      } else if (e.code === 'KeyF') {
        eng.pressInteract();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;
      held.delete(e.code);
      if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'KeyD' || e.code === 'ArrowRight' || e.code === 'KeyS' || e.code === 'ArrowDown') {
        syncMove();
      } else if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        eng.releaseJump();
      } else if (e.code === 'KeyL' || e.code === 'KeyC') {
        eng.releaseShield();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [screen]);

  const handleSignIn = async () => {
    sound.unlock();
    const signed = await signInWithGoogle();
    if (signed) {
      userRef.current = signed;
      setUser(signed);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    userRef.current = null;
    setUser(null);
    setCloudStatus('idle');
  };

  const handleManualSave = () => {
    if (!engineRef.current) return;
    persistSave(engineRef.current.getSaveSnapshot());
  };

  const handleResetGame = () => {
    sound.unlock();
    try {
      localStorage.removeItem(LOCAL_SAVE_KEY);
    } catch {
      // Ignore storage errors
    }
    setConfirmTitleReset(false);
    if (engineRef.current) {
      engineRef.current.resetGameProgress();
    } else {
      persistSave({ ...DEFAULT_SAVE_DATA, litBonfires: [] });
    }
  };

  const handleToggleMute = () => {
    sound.unlock();
    setMuted(sound.toggleMute());
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const hpGhostPct = Math.max(0, Math.min(100, (hud.hpGhost / Math.max(1, hud.maxHp)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const manaPct = Math.max(0, Math.min(100, (hud.mana / Math.max(1, hud.maxMana)) * 100));

  const bossHpPct = Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100));
  const bossGhostPct = Math.max(
    0,
    Math.min(100, (hud.bossHpGhost / Math.max(1, hud.bossMaxHp)) * 100),
  );
  const bossStaggerPct = Math.max(
    0,
    Math.min(100, (hud.bossStagger / Math.max(1, hud.bossMaxStagger)) * 100),
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b0c10]">
      {/* Main Full-Viewport 2D Game Canvas */}
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Active Gameplay HUD */}
      {screen === 'PLAYING' && (
        <>
          {/* Top-Left: Estus Orb + HP / Stamina / Focus Bars + Souls */}
          <div className="pointer-events-none fixed left-3 top-3 z-20 flex items-start gap-2.5 sm:left-5 sm:top-4">
            {/* Estus Orb Badge */}
            <div className="relative flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#b79d72]/80 bg-gradient-to-b from-[#2f2311] to-[#120e08] shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
              <FlaskConical
                className={`h-6 w-6 sm:h-7 sm:w-7 ${
                  hud.estusCount > 0 ? 'text-amber-300' : 'text-[#5b564e]'
                }`}
              />
              <span className="absolute -bottom-1 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full border border-[#d6b67d]/80 bg-[#181209] px-1 text-[10px] font-bold text-amber-100 tabular-nums">
                {hud.estusCount}
              </span>
            </div>

            <div className="flex flex-col gap-1 pt-0.5">
              {/* HP Bar */}
              <div className="relative h-3.5 w-40 sm:w-52 overflow-hidden rounded-sm border border-[#9e8e72]/65 bg-[#120e0f]/90 shadow">
                <div
                  className="absolute inset-y-0 left-0 bg-amber-300/80 transition-[width] duration-150"
                  style={{ width: `${hpGhostPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#7f1d1d] via-[#b91c1c] to-[#dc4c3e]"
                  style={{ width: `${hpPct}%` }}
                />
              </div>

              {/* Stamina Bar */}
              <div className="relative h-2.5 w-32 sm:w-44 overflow-hidden rounded-sm border border-[#9e8e72]/55 bg-[#0e130f]/90">
                <div
                  className={`absolute inset-y-0 left-0 ${
                    hud.staminaExhausted
                      ? 'bg-[#64748b]'
                      : 'bg-gradient-to-r from-[#1f5e3b] via-[#348a57] to-[#52b878]'
                  }`}
                  style={{ width: `${stamPct}%` }}
                />
              </div>

              {/* Focus / Mana Bar */}
              <div className="relative h-2 w-28 sm:w-36 overflow-hidden rounded-sm border border-[#9e8e72]/50 bg-[#0d111a]/90">
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#1e3a5f] via-[#2b6cb0] to-[#63b3ed]"
                  style={{ width: `${manaPct}%` }}
                />
              </div>

              {/* Souls Counter + Status Effects */}
              <div className="mt-0.5 flex items-center gap-3 text-xs font-semibold text-[#f1e6d2]">
                <span className="flex items-center gap-1.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] tabular-nums">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-gradient-to-br from-purple-200 to-purple-500 shadow-[0_0_8px_rgba(192,132,252,0.85)]" />
                  {hud.souls.toLocaleString('ru-RU')}
                </span>
                {hud.isBurned && (
                  <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-orange-300">
                    <Flame className="h-3 w-3" /> Огонь
                  </span>
                )}
                {hud.wardActive && (
                  <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-sky-200">
                    <Shield className="h-3 w-3" /> Покров
                  </span>
                )}
                {hud.staminaExhausted && (
                  <span className="text-[10px] font-bold tracking-wider uppercase text-slate-300">
                    Истощён
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Top-Center: Boss Health Bar & Crumbling Amber Stagger Meter */}
          {hud.bossActive && (
            <div className="pointer-events-none fixed left-1/2 top-3 z-20 flex w-[46%] max-w-md -translate-x-1/2 flex-col items-center sm:top-4">
              <div className="mb-1 flex items-baseline gap-2">
                <h2 className="font-display text-sm sm:text-base tracking-wide text-[#f6ead3] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                  {hud.bossName}
                </h2>
                {hud.bossPhase === 2 && (
                  <span className="text-[10px] font-semibold tracking-wider uppercase text-amber-300">
                    Фаза II
                  </span>
                )}
              </div>

              {/* Boss HP Bar */}
              <div className="relative h-3.5 w-full overflow-hidden rounded-sm border border-[#b5a07a]/80 bg-[#120d0e]/92 shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
                <div
                  className="absolute inset-y-0 left-0 bg-amber-300/75"
                  style={{ width: `${bossGhostPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#6d1414] via-[#b82520] to-[#f97316]"
                  style={{ width: `${bossHpPct}%` }}
                />
              </div>

              {/* Crumbling Amber Stagger / Poise Meter */}
              <div className="mt-1.5 flex w-[78%] items-center gap-1.5">
                <div className="relative h-2 flex-1 overflow-hidden rounded-sm border border-amber-400/55 bg-[#19130c]/90">
                  <div
                    className={`h-full transition-[width] duration-100 ${
                      hud.bossStaggered
                        ? 'bg-gradient-to-r from-yellow-200 via-amber-300 to-orange-400 animate-ember-glow'
                        : 'bg-gradient-to-r from-amber-700 via-amber-500 to-yellow-300'
                    }`}
                    style={{ width: `${bossStaggerPct}%` }}
                  />
                </div>
                <Shield
                  className={`h-3.5 w-3.5 shrink-0 ${
                    hud.bossStaggered ? 'text-yellow-200' : 'text-amber-400/80'
                  }`}
                />
              </div>
              {hud.bossStaggered && (
                <span className="mt-0.5 font-display text-[11px] tracking-widest uppercase text-yellow-200 drop-shadow">
                  Оглушён · Бей для КРИТА
                </span>
              )}
            </div>
          )}

          {/* Top-Right Compact Utilities */}
          <div className="fixed right-3 top-3 z-20 flex items-center gap-2 sm:right-5 sm:top-4">
            <button
              type="button"
              onClick={handleToggleMute}
              className="gothic-button flex h-10 w-10 items-center justify-center rounded-lg"
              aria-label={muted ? 'Включить звук' : 'Выключить звук'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setScreen('INVENTORY')}
              className="gothic-button relative flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-display"
              aria-label="Открыть инвентарь и сохранения"
            >
              {user && <Cloud className="h-3.5 w-3.5 text-amber-300" />}
              <Menu className="h-4 w-4" />
              {showKeyHints && (
                <span className="pointer-events-none rounded border border-[#c2ac82]/55 bg-[#0c0d13]/90 px-1 py-[1px] font-mono text-[8.5px] font-semibold leading-none text-[#f2e5cb]">
                  Esc
                </span>
              )}
            </button>
          </div>

          {/* Mobile Landscape Touch Controls */}
          <TouchControls
            onMove={(x, y) => engineRef.current?.setMoveInput(x, y)}
            onJumpDown={() => engineRef.current?.pressJump()}
            onJumpUp={() => engineRef.current?.releaseJump()}
            onAttack={() => engineRef.current?.pressLightAttack()}
            onHeavy={() => engineRef.current?.pressHeavyAttack()}
            onRoll={() => engineRef.current?.pressRoll()}
            onShieldDown={() => engineRef.current?.pressShield()}
            onShieldUp={() => engineRef.current?.releaseShield()}
            onSpell={() => engineRef.current?.pressSpell()}
            onEstus={() => engineRef.current?.pressEstus()}
            onInteract={() => engineRef.current?.pressInteract()}
            estusCount={hud.estusCount}
            mana={hud.mana}
            attunedSpell={hud.attunedSpell}
            shieldState={hud.shieldState}
            parryReadyHint={hud.parryReadyHint}
            riposteAvailable={hud.riposteAvailable}
            interactPrompt={hud.interactPrompt}
            showKeyHints={showKeyHints}
          />
        </>
      )}

      {/* Animated Souls Banner (BONFIRE LIT / SHORTCUT OPENED / ARBITER VANQUISHED) */}
      {hud.activeBanner && screen === 'PLAYING' && (
        <div
          key={`${hud.activeBanner.text}-${hud.activeBanner.tone}`}
          className="animate-soul-banner pointer-events-none fixed inset-x-0 top-1/3 z-30 flex items-center justify-center bg-gradient-to-r from-transparent via-black/70 to-transparent py-4"
        >
          <span
            className={`font-display text-2xl sm:text-4xl tracking-[0.22em] uppercase drop-shadow-[0_4px_14px_rgba(0,0,0,0.95)] ${
              hud.activeBanner.tone === 'death'
                ? 'text-red-500'
                : hud.activeBanner.tone === 'victory'
                  ? 'text-amber-200'
                  : 'text-amber-300'
            }`}
          >
            {hud.activeBanner.text}
          </span>
        </div>
      )}

      {/* Title Screen — Full-bleed live animated Ashlit Bridge behind clean title */}
      {screen === 'TITLE' && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-gradient-to-b from-black/45 via-black/25 to-black/72 px-6 text-center">
          <p className="text-xs font-display tracking-[0.28em] uppercase text-amber-300/90">
            Пепельный готический мост
          </p>
          <h1 className="mt-2 font-display text-4xl sm:text-6xl font-semibold tracking-[0.14em] text-[#f5ead4] drop-shadow-[0_6px_28px_rgba(0,0,0,0.95)]">
            ПЕПЕЛЬНЫЙ МОСТ
          </h1>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="gothic-button-amber rounded-md px-8 py-3 font-display text-sm tracking-[0.16em] uppercase shadow-xl whitespace-nowrap"
            >
              {hud.saveData.litBonfires.length > 0 ||
              hud.saveData.souls > 0 ||
              hud.saveData.deaths > 0 ||
              hud.saveData.bossDefeated ||
              hud.saveData.shortcutUnlocked
                ? 'Продолжить'
                : 'Начать путь'}
            </button>
            {(hud.saveData.litBonfires.length > 0 ||
              hud.saveData.souls > 0 ||
              hud.saveData.deaths > 0 ||
              hud.saveData.bossDefeated ||
              hud.saveData.shortcutUnlocked) &&
              (confirmTitleReset ? (
                <div className="flex items-center gap-2 rounded-md border border-red-800/60 bg-[#1a0f12]/90 px-3 py-2">
                  <span className="text-xs text-red-200 whitespace-nowrap">Точно сбросить?</span>
                  <button
                    type="button"
                    onClick={handleResetGame}
                    className="rounded border border-red-500/70 bg-red-950/90 px-3 py-1.5 text-xs font-medium text-red-100 hover:bg-red-900/90 whitespace-nowrap"
                  >
                    Да, заново
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmTitleReset(false)}
                    className="gothic-button rounded px-3 py-1.5 text-xs whitespace-nowrap"
                  >
                    Отмена
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmTitleReset(true)}
                  className="gothic-button rounded-md px-5 py-3 text-xs font-display tracking-wider uppercase whitespace-nowrap"
                >
                  Начать заново
                </button>
              ))}
            {user ? (
              <div className="flex items-center gap-2 rounded-md border border-[#9a8e78]/40 bg-[#14161e]/85 px-4 py-2.5 text-xs text-[#e5dccb]">
                <Cloud className="h-4 w-4 text-amber-300" />
                <span className="max-w-[140px] truncate">{user.displayName || user.email}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="gothic-button flex items-center gap-2 rounded-md px-5 py-3 text-xs font-display tracking-wider uppercase whitespace-nowrap"
              >
                <LogIn className="h-4 w-4" />
                <span>Войти через Google</span>
              </button>
            )}
          </div>
          <p className="mt-6 text-[11px] tracking-wide text-[#c8bfaf]/85">
            Тап щита — парирование · Удержание — блок · Сразите Арбитра Пепла
          </p>
        </div>
      )}

      {/* YOU DIED Screen */}
      {screen === 'DEAD' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/78 px-6 text-center backdrop-blur-[2px]">
          <div className="w-full max-w-2xl border-y border-red-900/50 bg-gradient-to-r from-transparent via-black/90 to-transparent py-8">
            <h2 className="font-display text-5xl sm:text-6xl font-semibold tracking-[0.22em] text-[#b92727] drop-shadow-[0_0_24px_rgba(185,39,39,0.55)]">
              ВЫ ПОГИБЛИ
            </h2>
            {hud.saveData.hasDroppedSouls && (
              <p className="mt-3 text-xs text-[#d6c9b8]">
                {hud.saveData.droppedSoulsAmount.toLocaleString('ru-RU')} душ остались на месте гибели
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => engineRef.current?.respawnAfterDeath()}
            className="gothic-button mt-8 rounded-md px-8 py-3 font-display text-sm tracking-[0.16em] uppercase whitespace-nowrap"
          >
            Восстать у костра
          </button>
        </div>
      )}

      {/* Victory Screen */}
      {screen === 'VICTORY' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/75 px-6 text-center backdrop-blur-sm">
          <div className="gothic-panel flex max-w-md flex-col items-center rounded-xl px-8 py-7">
            <Flame className="h-9 w-9 text-amber-300" />
            <h2 className="mt-3 font-display text-2xl sm:text-3xl tracking-[0.14em] text-amber-200">
              Арбитр повержен
            </h2>
            <p className="mt-2 font-lore text-base text-[#d2c7b4]">
              Мост под затмением стих. Затопленные катакомбы и внутренняя цитадель ждут за завесой пепла.
            </p>
            <div className="mt-4 flex gap-4 text-xs text-[#b5aa98] tabular-nums">
              <span>Уровень {hud.saveData.level}</span>
              <span>·</span>
              <span>Смерти {hud.saveData.deaths}</span>
              <span>·</span>
              <span>Души {hud.saveData.souls.toLocaleString('ru-RU')}</span>
            </div>
            <div className="mt-6 flex w-full gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('PLAYING')}
                className="gothic-button flex-1 rounded-md py-2.5 font-display text-xs tracking-wider uppercase whitespace-nowrap"
              >
                Исследовать
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.triggerNgPlusBossReset()}
                className="gothic-button-amber flex-1 rounded-md py-2.5 font-display text-xs tracking-wider uppercase whitespace-nowrap"
              >
                Сразиться вновь
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bonfire Rest Menu */}
      {screen === 'BONFIRE' && (
        <BonfireMenu
          save={hud.saveData}
          onLevelUp={(stat) => engineRef.current?.levelUpStat(stat)}
          onTravel={(bfId: BonfireId) => engineRef.current?.fastTravelTo(bfId)}
          onAttune={(spell: SpellId) => engineRef.current?.attuneSpell(spell)}
          onReinforceEstus={() => engineRef.current?.reinforceEstus()}
          onLeave={() => engineRef.current?.setScreen('PLAYING')}
        />
      )}

      {/* Inventory & Cloud Save Modal */}
      {screen === 'INVENTORY' && (
        <InventoryModal
          save={hud.saveData}
          user={user}
          cloudStatus={cloudStatus}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onManualSave={handleManualSave}
          onResetGame={handleResetGame}
          onClose={() => engineRef.current?.setScreen('PLAYING')}
          showKeyHints={showKeyHints}
          onToggleKeyHints={handleToggleKeyHints}
        />
      )}

      {/* Landscape Orientation Guard for Portrait Mobile Devices */}
      {!dismissRotate && (
        <div className="portrait-rotate-guard fixed inset-0 z-50 flex-col items-center justify-center bg-[#0b0c10]/96 px-8 text-center">
          <RotateCw className="h-12 w-12 text-amber-300" />
          <h2 className="mt-4 font-display text-xl tracking-wide text-[#f5ebd6]">
            Поверните экран
          </h2>
          <p className="mt-2 max-w-xs text-xs text-[#aba192]">
            «Пепельный мост» создан для альбомной ориентации экрана.
          </p>
          <button
            type="button"
            onClick={() => setDismissRotate(true)}
            className="gothic-button mt-6 rounded-md px-5 py-2 text-xs font-display whitespace-nowrap"
          >
            Продолжить так
          </button>
        </div>
      )}
    </div>
  );
}
