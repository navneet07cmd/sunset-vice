import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/GameModals';
import { MobileControls } from './components/MobileControls';
import { TitleScreen } from './components/TitleScreen';
import {
  DEFAULT_PLAYER_NAME,
  formatPlayerDialogue,
  loadSavedPlayerName,
  savePlayerName,
} from './game/playerProfile';
import { SunsetViceWorld } from './game/engine/world';
import type { HudSnapshot, RunSummary, WeaponId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  playerName: DEFAULT_PLAYER_NAME,
  playerMode: 'on_foot',
  health: 100,
  maxHealth: 100,
  armor: 50,
  maxArmor: 50,
  score: 0,
  bestScore: 0,
  takedowns: 0,
  elapsedTime: 0,
  wantedStars: 0,
  peakWantedStars: 0,
  wantedEvading: false,
  wantedCooldownRatio: 0,
  weaponId: 'sidearm',
  weaponName: '9mm Sidearm',
  weaponRole: 'Precise Semi-Auto',
  ammoInMag: 12,
  ammoReserve: 96,
  isReloading: false,
  reloadProgress: 0,
  isAiming: false,
  isHolstered: true,
  hitMarkerTimer: 0,
  crosshairSpread: 0.025,
  interactPrompt: null,
  talkPrompt: null,
  activeDialogue: null,
  vehicleName: null,
  vehicleSpeedKmh: 0,
  vehicleGear: 'N',
  vehicleDrifting: false,
  radioStation: 'SUNSET FM 104.5',
  weatherLabel: 'Sunny Day',
  timeLabel: '12:30 PM',
  rainActive: false,
  muted: false,
  pointerLocked: false,
  dispatchBanner: null,
  playerX: -10,
  playerZ: 32.8,
  playerYaw: 0,
  blips: [],
  playMode: 'story',
  mission: {
    active: true,
    campaignComplete: false,
    chapter: 1,
    totalChapters: 6,
    missionTypeLabel: 'PICKUP',
    title: 'MARINE DRIVE PICKUP',
    objective: 'Enter the gold Datsun 240K GT [F]',
    dialogue: formatPlayerDialogue(
      'Meera: Welcome back to JP Ganga Path, {PLAYER}. Hop in your ride—Vikram Rai’s crew is moving fast.',
      DEFAULT_PLAYER_NAME,
    ),
    distanceMeters: 4,
    progressText: 'STEP 1/2',
    timeRemainingSec: null,
    targetPos: { x: -6.8, z: 29.4 },
    bannerTitle: null,
    bannerSubtitle: null,
  },
  gameOverReason: null,
};

function detectMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0;
  return coarse || hasTouch || window.innerWidth <= 900;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<SunsetViceWorld | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [savedPlayerName, setSavedPlayerName] = useState<string>(() => loadSavedPlayerName());
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(detectMobileViewport);
  const userOverrodeTouchRef = useRef(false);

  // Auto-adapt to phone/tablet orientation or window resize unless user manually toggled touch controls
  useEffect(() => {
    const onResize = () => {
      if (!userOverrodeTouchRef.current) {
        setTouchControlsEnabled(detectMobileViewport());
      }
    };
    const onFirstTouch = () => {
      if (!userOverrodeTouchRef.current) {
        setTouchControlsEnabled(true);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('touchstart', onFirstTouch);
    };
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const autoStart = params.get('autostart') === '1';
    const initialMode = params.get('mode') === 'freeplay' ? 'freeplay' : 'story';

    const world = new SunsetViceWorld(
      mount,
      (snapshot) => setHud(snapshot),
      (summary) => setRunSummary(summary),
      autoStart,
      initialMode,
    );
    worldRef.current = world;

    return () => {
      world.dispose();
      worldRef.current = null;
    };
  }, []);

  const handleStartStory = useCallback((playerName: string) => {
    const saved = savePlayerName(playerName);
    setSavedPlayerName(saved);
    setRunSummary(null);
    worldRef.current?.startGame('story', saved);
  }, []);

  const handleStartFreePlay = useCallback((playerName: string) => {
    const saved = savePlayerName(playerName);
    setSavedPlayerName(saved);
    setRunSummary(null);
    worldRef.current?.startGame('freeplay', saved);
  }, []);

  const handleRestart = useCallback(() => {
    setRunSummary(null);
    worldRef.current?.restartGame();
  }, []);

  const handleResume = useCallback(() => {
    worldRef.current?.resumeGame();
  }, []);

  const handlePause = useCallback(() => {
    worldRef.current?.pauseGame();
  }, []);

  const handleTitle = useCallback(() => {
    setRunSummary(null);
    worldRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    worldRef.current?.toggleMute();
  }, []);

  const handleToggleTouchControls = useCallback(() => {
    userOverrodeTouchRef.current = true;
    setTouchControlsEnabled((prev) => !prev);
  }, []);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    worldRef.current?.selectWeapon(id);
  }, []);

  const handleToggleHolster = useCallback(() => {
    worldRef.current?.toggleHolster();
  }, []);

  const handleCycleWeather = useCallback(() => {
    worldRef.current?.cycleWeather();
  }, []);

  // Mobile Touch Callbacks
  const handleMobileMove = useCallback((x: number, y: number, sprinting: boolean) => {
    worldRef.current?.setMobileMove(x, y, sprinting);
  }, []);

  const handleMobileLook = useCallback((dx: number, dy: number) => {
    worldRef.current?.applyTouchLook(dx, dy);
  }, []);

  const handleMobileFire = useCallback((held: boolean) => {
    worldRef.current?.setMobileFire(held);
  }, []);

  const handleMobileToggleAim = useCallback(() => {
    worldRef.current?.toggleMobileAim();
  }, []);

  const handleMobileJump = useCallback(() => {
    worldRef.current?.triggerMobileJump();
  }, []);

  const handleMobileReload = useCallback(() => {
    worldRef.current?.triggerMobileReload();
  }, []);

  const handleMobileInteract = useCallback(() => {
    worldRef.current?.triggerMobileInteract();
  }, []);

  const handleMobileRadio = useCallback(() => {
    worldRef.current?.triggerMobileRadio();
  }, []);

  const handleTalk = useCallback(() => {
    worldRef.current?.triggerTalk();
  }, []);

  const handleMobileDriving = useCallback(
    (
      control: 'throttle' | 'brake' | 'steerLeft' | 'steerRight' | 'handbrake',
      held: boolean,
    ) => {
      worldRef.current?.setMobileDriving(control, held);
    },
    [],
  );

  return (
    <main className="fixed inset-0 overflow-hidden bg-[#1b1526]">
      {/* Isolated WebGL Canvas Container — React HUD updates never tear down renderer */}
      <div
        ref={canvasMountRef}
        data-testid="game-viewport"
        className="fixed inset-0 w-full h-full"
      />

      {hud.phase === 'title' && (
        <TitleScreen
          bestScore={hud.bestScore}
          initialPlayerName={savedPlayerName}
          touchControlsEnabled={touchControlsEnabled}
          onStartStory={handleStartStory}
          onStartFreePlay={handleStartFreePlay}
        />
      )}

      {touchControlsEnabled && hud.phase === 'playing' && (
        <MobileControls
          hud={hud}
          onMove={handleMobileMove}
          onLook={handleMobileLook}
          onFire={handleMobileFire}
          onToggleAim={handleMobileToggleAim}
          onJump={handleMobileJump}
          onReload={handleMobileReload}
          onInteract={handleMobileInteract}
          onRadio={handleMobileRadio}
          onDriving={handleMobileDriving}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          touchControlsEnabled={touchControlsEnabled}
          onToggleTouchControls={handleToggleTouchControls}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onSelectWeapon={handleSelectWeapon}
          onToggleHolster={handleToggleHolster}
          onCycleWeather={handleCycleWeather}
          onInteract={handleMobileInteract}
          onTalk={handleTalk}
          onCycleRadio={handleMobileRadio}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          playerName={hud.playerName}
          playMode={hud.playMode}
          onResume={handleResume}
          onRestart={handleRestart}
          onTitle={handleTitle}
          onFastTravel={(id) => worldRef.current?.travelToDistrict(id)}
        />
      )}

      {hud.phase === 'gameover' && runSummary && (
        <GameOverModal
          summary={runSummary}
          onRestart={handleRestart}
          onTitle={handleTitle}
        />
      )}
    </main>
  );
}
