import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Flame,
  FlaskConical,
  LogIn,
  Maximize2,
  Menu,
  Minimize2,
  RotateCw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BonfireMenu } from './components/BonfireMenu';
import { IllustratedBar } from './components/HudFrames';
import { InventoryModal } from './components/InventoryModal';
import { TouchControls } from './components/TouchControls';
import { sound } from './game/audio';
import { AshlitGameEngine, getMaxHp, getMaxMana, getMaxStamina } from './game/engine';
import {
  loadHudArt,
  loadUiButtonIcons,
  type HudArtSet,
  type UiIconSet,
} from './game/uiIcons';
import {
  DEFAULT_GEAR_STATE,
  DEFAULT_SAVE_DATA,
  type BonfireId,
  type GameScreen,
  type HudSnapshot,
  type PlayerSaveData,
  type SpellId,
  type TalismanId,
  type WeaponId,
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
  bossHp: 1250,
  bossMaxHp: 1250,
  bossHpGhost: 1250,
  bossStagger: 0,
  bossMaxStagger: 150,
  bossStaggered: false,
  bossPhase: 1,
  bossTransitioning: false,
  bossDying: false,
  regionName: 'Пепельный готический мост',
  saveData: DEFAULT_SAVE_DATA,
  canFastTravel: false,
  activeZone: 'bridge',
  gear: DEFAULT_GEAR_STATE,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<AshlitGameEngine | null>(null);
  const userRef = useRef<User | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [musicVolume, setMusicVolume] = useState(() => sound.getMusicVolume());
  const [user, setUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [dismissRotate, setDismissRotate] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIosFsTip, setShowIosFsTip] = useState(false);
  const [confirmTitleReset, setConfirmTitleReset] = useState(false);
  const [showKeyHints, setShowKeyHints] = useState<boolean>(() => readKeyHintsPref());
  const [hudArt, setHudArt] = useState<HudArtSet | null>(null);
  const [uiIcons, setUiIcons] = useState<UiIconSet | null>(null);

  useEffect(() => {
    let alive = true;
    void loadHudArt().then((art) => {
      if (alive) setHudArt(art);
    });
    void loadUiButtonIcons().then((set) => {
      if (alive) setUiIcons(set);
    });
    return () => {
      alive = false;
    };
  }, []);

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

    let t1: number | undefined;
    let t2: number | undefined;
    const onResize = () => {
      engine.handleResize();
    };
    const onOrientation = () => {
      engine.handleResize();
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      t1 = window.setTimeout(() => engine.handleResize(), 120);
      t2 = window.setTimeout(() => engine.handleResize(), 380);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onOrientation);
    window.visualViewport?.addEventListener('resize', onResize);

    // Hard block iOS Safari pinch-to-zoom, gesture zoom, and rapid double-tap zoom
    const preventGesture = (e: Event) => {
      e.preventDefault();
    };
    const preventPinch = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    let lastTouchEnd = 0;
    const preventDoubleTapZoom = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, textarea, select')) return;
      const now = Date.now();
      if (now - lastTouchEnd < 320) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    };
    const preventDblClick = (e: MouseEvent) => {
      e.preventDefault();
    };
    document.addEventListener('gesturestart', preventGesture, { passive: false });
    document.addEventListener('gesturechange', preventGesture, { passive: false });
    document.addEventListener('gestureend', preventGesture, { passive: false });
    document.addEventListener('touchmove', preventPinch, { passive: false });
    document.addEventListener('touchend', preventDoubleTapZoom, { passive: false });
    document.addEventListener('dblclick', preventDblClick, { passive: false });

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientation);
      window.visualViewport?.removeEventListener('resize', onResize);
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
      document.removeEventListener('gestureend', preventGesture);
      document.removeEventListener('touchmove', preventPinch);
      document.removeEventListener('touchend', preventDoubleTapZoom);
      document.removeEventListener('dblclick', preventDblClick);
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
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

  const handleMusicVolumeChange = (v: number) => {
    sound.unlock();
    sound.setMusicVolume(v);
    setMusicVolume(v);
  };

  const handleToggleFullscreen = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
        setShowIosFsTip(false);
        return;
      }
      if (root.requestFullscreen) {
        await root.requestFullscreen();
        setShowIosFsTip(false);
        return;
      }
      if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
        setShowIosFsTip(false);
        return;
      }
    } catch {
      // Fallback below (e.g., iPhone Safari restricts Fullscreen API)
    }
    window.scrollTo(0, 1);
    setShowIosFsTip((prev) => !prev);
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
    <div className="fixed inset-0 overflow-hidden bg-[#0b0c10]">
      {/* Main Full-Viewport 2D Game Canvas */}
      <canvas ref={canvasRef} className="block" />

      {/* Active Gameplay HUD */}
      {screen === 'PLAYING' && (
        <>
          {/* Top-Left: Illustrated Estus Medallion + Forged-Iron HP / Stamina / Focus Bars + Souls */}
          <div className="pointer-events-none fixed left-[max(0.5rem,env(safe-area-inset-left))] top-[max(0.5rem,env(safe-area-inset-top))] z-20 flex items-start gap-1.5 sm:left-[max(1rem,env(safe-area-inset-left))] sm:top-[max(0.75rem,env(safe-area-inset-top))] sm:gap-2">
            {/* Estus Flask Medallion */}
            <div className="relative flex h-[var(--hud-estus)] w-[var(--hud-estus)] shrink-0 items-center justify-center">
              {uiIcons?.estus ? (
                <img
                  src={uiIcons.estus}
                  alt=""
                  draggable={false}
                  className={`h-full w-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] ${
                    hud.estusCount > 0 ? '' : 'opacity-60 grayscale'
                  }`}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-[#b79d72]/80 bg-gradient-to-b from-[#2f2311] to-[#120e08] shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
                  <FlaskConical
                    className={`h-5 w-5 ${
                      hud.estusCount > 0 ? 'text-amber-300' : 'text-[#5b564e]'
                    }`}
                  />
                </div>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 flex h-[var(--hud-estus-badge)] min-w-[var(--hud-estus-badge)] items-center justify-center rounded-full border border-[#d6b67d]/85 bg-[#181209]/95 px-0.5 text-[length:var(--hud-estus-font)] font-bold text-amber-100 tabular-nums shadow">
                {hud.estusCount}
              </span>
            </div>

            <div className="flex flex-col gap-[2px] pt-0.5">
              {/* HP Illustrated Bar */}
              <IllustratedBar
                frame={hudArt?.hpFrame}
                pct={hpPct}
                ghostPct={hpGhostPct}
                fillClass="bg-gradient-to-r from-[#7f1d1d] via-[#b91c1c] to-[#dc4c3e]"
                className="w-[var(--hud-hp-w)]"
                fallbackClassName="h-3 border border-[#9e8e72]/65 rounded-sm"
              />

              {/* Stamina Illustrated Bar */}
              <IllustratedBar
                frame={hudArt?.slimFrame}
                pct={stamPct}
                fillClass={
                  hud.staminaExhausted
                    ? 'bg-[#64748b]'
                    : 'bg-gradient-to-r from-[#1f5e3b] via-[#348a57] to-[#52b878]'
                }
                trackBgClass="bg-[#0e130f]/92"
                className="ml-1 w-[var(--hud-stam-w)]"
                fallbackClassName="h-2.5 border border-[#9e8e72]/55 rounded-sm"
              />

              {/* Focus / Mana Illustrated Bar */}
              <IllustratedBar
                frame={hudArt?.slimFrame}
                pct={manaPct}
                fillClass="bg-gradient-to-r from-[#1e3a5f] via-[#2b6cb0] to-[#63b3ed]"
                trackBgClass="bg-[#0d111a]/92"
                className="ml-1 w-[var(--hud-mana-w)]"
                fallbackClassName="h-2 border border-[#9e8e72]/50 rounded-sm"
              />

              {/* Souls Counter + Status Effects */}
              <div className="ml-1 mt-0.5 flex items-center gap-2 text-[length:var(--hud-soul-font)] font-semibold text-[#f1e6d2]">
                <span className="flex items-center gap-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] tabular-nums">
                  {hudArt?.soulIcon ? (
                    <img
                      src={hudArt.soulIcon}
                      alt=""
                      draggable={false}
                      className="h-[var(--hud-soul-icon)] w-[var(--hud-soul-icon)] object-contain drop-shadow-[0_2px_6px_rgba(168,85,247,0.55)]"
                    />
                  ) : (
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-gradient-to-br from-purple-200 to-purple-500 shadow-[0_0_8px_rgba(192,132,252,0.85)]" />
                  )}
                  {hud.souls.toLocaleString('ru-RU')}
                </span>
                {hud.isBurned && (
                  <span className="flex items-center gap-0.5 text-[9px] font-bold tracking-wider uppercase text-orange-300">
                    <Flame className="h-2.5 w-2.5" /> Огонь
                  </span>
                )}
                {hud.wardActive && (
                  <span className="flex items-center gap-0.5 text-[9px] font-bold tracking-wider uppercase text-sky-200">
                    <Shield className="h-2.5 w-2.5" /> Покров
                  </span>
                )}
                {hud.staminaExhausted && (
                  <span className="text-[9px] font-bold tracking-wider uppercase text-slate-300">
                    Истощён
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Top-Center: Ornate Gothic Boss Health Bar & Amber Stagger Meter */}
          {hud.bossActive && (
            <div className="pointer-events-none fixed left-1/2 top-2 z-20 flex w-[var(--hud-boss-w)] -translate-x-1/2 flex-col items-center sm:top-3">
              <div className="mb-0.5 flex items-center gap-2">
                <h2 className="font-display text-[length:var(--hud-boss-title)] tracking-wide text-[#f6ead3] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] whitespace-nowrap">
                  {hud.bossName}
                </h2>
                <div className="flex items-center gap-1" aria-label="Фазы босса">
                  <span
                    className={`inline-block h-2 w-2 rotate-45 border transition-all duration-500 ${
                      hud.bossPhase === 1 && !hud.bossTransitioning && !hud.bossDying
                        ? 'border-amber-300/90 bg-gradient-to-br from-amber-300 to-[#b82520] shadow-[0_0_8px_rgba(249,115,22,0.75)]'
                        : 'border-[#7a6d59]/55 bg-[#1a1513]/85'
                    }`}
                  />
                  <span
                    className={`inline-block h-2 w-2 rotate-45 border transition-all duration-500 ${
                      hud.bossDying
                        ? 'border-[#7a6d59]/55 bg-[#1a1513]/85'
                        : hud.bossPhase === 2
                          ? 'border-yellow-200 bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-500 shadow-[0_0_10px_rgba(251,191,36,0.9)]'
                          : 'border-amber-300/90 bg-gradient-to-br from-amber-300 to-[#b82520] shadow-[0_0_8px_rgba(249,115,22,0.75)]'
                    }`}
                  />
                </div>
                {hud.bossPhase === 2 && (
                  <span className="text-[9px] font-semibold tracking-wider uppercase text-amber-300 whitespace-nowrap">
                    II
                  </span>
                )}
              </div>

              {/* Illustrated Cathedral Boss HP Bar */}
              <IllustratedBar
                frame={hudArt?.bossFrame}
                pct={bossHpPct}
                ghostPct={bossGhostPct}
                fillClass={
                  hud.bossPhase === 2
                    ? 'bg-gradient-to-r from-[#9a2a10] via-[#ea580c] to-[#facc15]'
                    : 'bg-gradient-to-r from-[#6d1414] via-[#b82520] to-[#f97316]'
                }
                ghostClass="bg-amber-300/75"
                className="-my-1.5 w-full"
                fallbackClassName="h-3.5 border border-[#b5a07a]/80 rounded-sm"
              />

              {/* Crumbling Amber Stagger / Poise Meter */}
              <div className="mt-0.5 flex w-[68%] items-center gap-1">
                <div className="relative h-1.5 flex-1 overflow-hidden rounded-sm border border-amber-400/55 bg-[#19130c]/92">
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
                  className={`h-3 w-3 shrink-0 ${
                    hud.bossStaggered ? 'text-yellow-200' : 'text-amber-400/80'
                  }`}
                />
              </div>
              {hud.bossStaggered && (
                <span className="mt-0.5 font-display text-[9px] tracking-widest uppercase text-yellow-200 drop-shadow whitespace-nowrap">
                  Оглушён · КРИТ
                </span>
              )}
            </div>
          )}

          {/* Top-Right Compact Illustrated Medallion Utilities */}
          <div className="fixed right-[max(0.5rem,env(safe-area-inset-right))] top-[max(0.5rem,env(safe-area-inset-top))] z-20 flex items-center gap-1.5 sm:right-[max(1rem,env(safe-area-inset-right))] sm:top-[max(0.75rem,env(safe-area-inset-top))] sm:gap-2">
            <button
              type="button"
              onClick={handleToggleMute}
              className="relative flex h-[var(--hud-util-btn)] w-[var(--hud-util-btn)] items-center justify-center rounded-full transition-transform active:scale-90"
              aria-label={muted ? 'Включить звук' : 'Выключить звук'}
            >
              {hudArt?.soundOn && hudArt?.soundOff ? (
                <img
                  src={muted ? hudArt.soundOff : hudArt.soundOn}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.88)]"
                />
              ) : (
                <span className="gothic-button flex h-full w-full items-center justify-center rounded-full">
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setScreen('INVENTORY')}
              className="relative flex h-[var(--hud-util-btn)] w-[var(--hud-util-btn)] items-center justify-center rounded-full transition-transform active:scale-90"
              aria-label="Открыть инвентарь и сохранения"
            >
              {hudArt?.menuIcon ? (
                <img
                  src={hudArt.menuIcon}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.88)]"
                />
              ) : (
                <span className="gothic-button flex h-full w-full items-center justify-center rounded-full">
                  <Menu className="h-4 w-4" />
                </span>
              )}
              {user && (
                <Cloud className="pointer-events-none absolute -bottom-0.5 -left-0.5 h-3 w-3 text-amber-300 drop-shadow-[0_1px_4px_rgba(0,0,0,1)]" />
              )}
              {showKeyHints && (
                <span className="hud-keycap pointer-events-none absolute -bottom-1 -right-0.5 rounded border border-[#c2ac82]/60 bg-[#0c0d13]/92 px-1 py-[1px] font-mono text-[8px] font-semibold leading-none text-[#f2e5cb]">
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
            {!isStandalone && (
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="gothic-button flex items-center gap-2 rounded-md px-4 py-3 text-xs font-display tracking-wider uppercase whitespace-nowrap"
                aria-label={isFullscreen ? 'Выйти из полного экрана' : 'Полный экран'}
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                <span>{isFullscreen ? 'Выйти' : 'Полный экран'}</span>
              </button>
            )}
          </div>
          {showIosFsTip && (
            <button
              type="button"
              onClick={() => setShowIosFsTip(false)}
              className="mt-3 max-w-md rounded-md border border-amber-400/35 bg-[#14161e]/92 px-3.5 py-2 text-[11px] leading-snug text-[#e6dfd2]"
            >
              Safari на iPhone не открывает полный экран в обычной вкладке: нажмите «Поделиться» → «На экран «Домой»», чтобы запускать игру без рамок.
            </button>
          )}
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
          gear={hud.gear}
          onLevelUp={(stat) => engineRef.current?.levelUpStat(stat)}
          onTravel={(bfId: BonfireId) => engineRef.current?.fastTravelTo(bfId)}
          onAttune={(spell: SpellId) => engineRef.current?.attuneSpell(spell)}
          onEquipWeapon={(id: WeaponId) => engineRef.current?.equipWeapon(id)}
          onToggleTalisman={(id: TalismanId) => engineRef.current?.toggleTalisman(id)}
          onReinforceEstus={() => engineRef.current?.reinforceEstus()}
          onLeave={() => engineRef.current?.setScreen('PLAYING')}
        />
      )}

      {/* Inventory & Cloud Save Modal */}
      {screen === 'INVENTORY' && (
        <InventoryModal
          save={hud.saveData}
          gear={hud.gear}
          user={user}
          cloudStatus={cloudStatus}
          onEquipWeapon={(id: WeaponId) => engineRef.current?.equipWeapon(id)}
          onToggleTalisman={(id: TalismanId) => engineRef.current?.toggleTalisman(id)}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onManualSave={handleManualSave}
          onResetGame={handleResetGame}
          onClose={() => engineRef.current?.setScreen('PLAYING')}
          showKeyHints={showKeyHints}
          onToggleKeyHints={handleToggleKeyHints}
          musicVolume={musicVolume}
          onChangeMusicVolume={handleMusicVolumeChange}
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
