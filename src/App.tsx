import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/GameModals';
import { TitleScreen } from './components/TitleScreen';
import { SunsetViceWorld } from './game/engine/world';
import type { HudSnapshot, RunSummary, WeaponId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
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
  hitMarkerTimer: 0,
  crosshairSpread: 0.025,
  interactPrompt: null,
  vehicleName: null,
  vehicleSpeedKmh: 0,
  vehicleGear: 'N',
  vehicleDrifting: false,
  radioStation: 'SUNSET FM 104.5',
  muted: false,
  pointerLocked: false,
  dispatchBanner: null,
  playerX: -10,
  playerZ: 32.8,
  playerYaw: 0,
  blips: [],
  gameOverReason: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<SunsetViceWorld | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const autoStart = params.get('autostart') === '1';

    const world = new SunsetViceWorld(
      mount,
      (snapshot) => setHud(snapshot),
      (summary) => setRunSummary(summary),
      autoStart,
    );
    worldRef.current = world;

    return () => {
      world.dispose();
      worldRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    setRunSummary(null);
    worldRef.current?.startGame();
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

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    worldRef.current?.selectWeapon(id);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#1b1526]">
      {/* Isolated WebGL Canvas Container — React HUD updates never tear down renderer */}
      <div
        ref={canvasMountRef}
        data-testid="game-viewport"
        className="fixed inset-0 w-full h-full"
      />

      {hud.phase === 'title' && (
        <TitleScreen bestScore={hud.bestScore} onStart={handleStart} />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onSelectWeapon={handleSelectWeapon}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          onResume={handleResume}
          onRestart={handleRestart}
          onTitle={handleTitle}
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
