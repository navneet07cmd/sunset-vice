import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { computeJoystickVector } from '../game/mobileInput';
import type { HudSnapshot } from '../game/types';

export interface MobileControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number, sprinting: boolean) => void;
  onLook: (dx: number, dy: number) => void;
  onFire: (held: boolean) => void;
  onToggleAim: () => void;
  onJump: () => void;
  onReload: () => void;
  onInteract: () => void;
  onRadio: () => void;
  onDriving: (
    control: 'throttle' | 'brake' | 'steerLeft' | 'steerRight' | 'handbrake',
    held: boolean,
  ) => void;
}

const JOYSTICK_MAX_RADIUS = 44;

export function MobileControls({
  hud,
  onMove,
  onLook,
  onFire,
  onToggleAim,
  onJump,
  onReload,
  onInteract,
  onRadio,
  onDriving,
}: MobileControlsProps) {
  // Virtual Joystick visual knob state
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0, sprinting: false });

  // Touch camera look state (open screen drag)
  const lookPointerId = useRef<number | null>(null);
  const lookLastPos = useRef({ x: 0, y: 0 });

  // Fire button drag-to-aim support (hold Fire + slide thumb to track targets!)
  const firePointerId = useRef<number | null>(null);
  const fireLastPos = useRef({ x: 0, y: 0 });

  // Active button visual feedback
  const [pressedBtns, setPressedBtns] = useState<Record<string, boolean>>({});

  const setBtnPressed = useCallback((id: string, down: boolean) => {
    setPressedBtns((prev) => (prev[id] === down ? prev : { ...prev, [id]: down }));
  }, []);

  // Reset joystick & held driving/fire controls cleanly when switching mode or unmounting
  useEffect(() => {
    joyPointerId.current = null;
    firePointerId.current = null;
    setKnobOffset({ x: 0, y: 0, sprinting: false });
    setPressedBtns({});
    onMove(0, 0, false);
    onFire(false);
    onDriving('throttle', false);
    onDriving('brake', false);
    onDriving('steerLeft', false);
    onDriving('steerRight', false);
    onDriving('handbrake', false);
  }, [hud.playerMode, onMove, onFire, onDriving]);

  // --- Virtual Analog Joystick Handlers ---
  const updateJoystickFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = joyBaseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = clientX - cx;
      const dy = clientY - cy;

      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, JOYSTICK_MAX_RADIUS);
      const visX = dist > 1e-4 ? (dx / dist) * clampedDist : 0;
      const visY = dist > 1e-4 ? (dy / dist) * clampedDist : 0;

      const vec = computeJoystickVector(dx, dy, JOYSTICK_MAX_RADIUS);
      setKnobOffset({ x: visX, y: visY, sprinting: vec.sprinting });
      onMove(vec.x, vec.y, vec.sprinting);
    },
    [onMove],
  );

  const safeCapture = (el: HTMLElement, pointerId: number) => {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic or already-released pointers
    }
  };

  const handleJoyDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    safeCapture(e.currentTarget, e.pointerId);
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== e.pointerId) return;
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0, sprinting: false });
    onMove(0, 0, false);
  };

  // --- Open-Screen Camera Look Pad Handlers ---
  const handleLookDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Allow dragging anywhere on the open screen to orbit camera without firing weapon
    e.stopPropagation();
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookLastPos.current = { x: e.clientX, y: e.clientY };
    safeCapture(e.currentTarget, e.pointerId);
  };

  const handleLookMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLastPos.current.x;
    const dy = e.clientY - lookLastPos.current.y;
    lookLastPos.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  };

  const handleLookUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  // --- Fire + Drag-to-Aim Button Handlers ---
  const handleFireDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    firePointerId.current = e.pointerId;
    fireLastPos.current = { x: e.clientX, y: e.clientY };
    safeCapture(e.currentTarget, e.pointerId);
    setBtnPressed('fire', true);
    onFire(true);
  };

  const handleFireMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (firePointerId.current !== e.pointerId) return;
    const dx = e.clientX - fireLastPos.current.x;
    const dy = e.clientY - fireLastPos.current.y;
    fireLastPos.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  };

  const handleFireUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (firePointerId.current !== e.pointerId) return;
    firePointerId.current = null;
    setBtnPressed('fire', false);
    onFire(false);
  };

  // --- Holdable Driving Pedal Helper ---
  const bindHoldButton = (
    id: string,
    onChange: (held: boolean) => void,
  ) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      safeCapture(e.currentTarget, e.pointerId);
      setBtnPressed(id, true);
      onChange(true);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      setBtnPressed(id, false);
      onChange(false);
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      setBtnPressed(id, false);
      onChange(false);
    },
  });

  if (hud.phase !== 'playing') return null;

  return (
    <div
      data-testid="mobile-controls"
      className="fixed inset-0 z-10 pointer-events-none select-none"
      style={{ touchAction: 'none' }}
    >
      {/* Full-Screen Touch Look Drag Pad (sits behind HUD buttons & controls so swiping orbits camera) */}
      <div
        data-testid="mobile-look-pad"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="fixed inset-0 pointer-events-auto"
        style={{ touchAction: 'none' }}
      />

      {hud.playerMode === 'on_foot' ? (
        <>
          {/* LEFT THUMB: Virtual Analog Movement & Sprint Joystick */}
          <div
            className="fixed z-20 pointer-events-auto"
            style={{
              left: 'max(18px, env(safe-area-inset-left))',
              bottom: 'max(22px, env(safe-area-inset-bottom))',
              touchAction: 'none',
            }}
          >
            <div
              ref={joyBaseRef}
              data-testid="mobile-joystick"
              role="application"
              aria-label="Movement joystick"
              onPointerDown={handleJoyDown}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyUp}
              onPointerCancel={handleJoyUp}
              className="relative flex items-center justify-center rounded-full"
              style={{
                width: 128,
                height: 128,
                backgroundColor: 'rgba(18, 13, 28, 0.56)',
                border: knobOffset.sprinting
                  ? '2.5px solid #2ee5d5'
                  : '2px solid rgba(255, 210, 142, 0.45)',
                boxShadow: 'inset 0 0 18px rgba(0, 0, 0, 0.45)',
                touchAction: 'none',
              }}
            >
              {/* Directional Reference Chevrons */}
              <span className="absolute top-2 text-[10px] font-black text-[#ffd28e]/65 pointer-events-none">
                ▲
              </span>
              <span className="absolute bottom-2 text-[10px] font-black text-[#ffd28e]/65 pointer-events-none">
                ▼
              </span>
              <span className="absolute left-2.5 text-[10px] font-black text-[#ffd28e]/65 pointer-events-none">
                ◀
              </span>
              <span className="absolute right-2.5 text-[10px] font-black text-[#ffd28e]/65 pointer-events-none">
                ▶
              </span>

              {/* Outer Sprint Indicator Label */}
              {knobOffset.sprinting && (
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] font-extrabold tracking-widest uppercase text-[#2ee5d5] pointer-events-none">
                  SPRINT
                </span>
              )}

              {/* Draggable Analog Thumb Knob */}
              <div
                className="rounded-full pointer-events-none"
                style={{
                  width: 52,
                  height: 52,
                  transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
                  backgroundColor: knobOffset.sprinting
                    ? 'rgba(46, 229, 213, 0.92)'
                    : 'rgba(255, 245, 234, 0.85)',
                  border: '2px solid #161022',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
                }}
              />
            </div>
          </div>

          {/* RIGHT THUMB: Ergonomic Combat & Movement Action Arc */}
          <div
            className="fixed z-20 pointer-events-none"
            style={{
              right: 'max(16px, env(safe-area-inset-right))',
              bottom: 'max(22px, env(safe-area-inset-bottom))',
              width: 176,
              height: 176,
            }}
          >
            {/* Contextual ENTER CAR Button when near a vehicle */}
            {hud.interactPrompt && (
              <button
                type="button"
                aria-label="Enter vehicle"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteract();
                }}
                className="pointer-events-auto absolute -top-16 right-1 flex items-center gap-1.5 px-3.5 py-2 rounded-sm font-display text-lg tracking-wider active:scale-95"
                style={{
                  backgroundColor: '#2ee5d5',
                  color: '#120b1d',
                  border: '2px solid #fff8f0',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
                  touchAction: 'none',
                }}
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                  <path d="M5 11l1.5-4.5A2 2 0 018.4 5h7.2a2 2 0 011.9 1.5L19 11h1a1 1 0 011 1v5a1 1 0 01-1 1h-1a1 1 0 01-1-1v-1H6v1a1 1 0 01-1 1H4a1 1 0 01-1-1v-5a1 1 0 011-1h1zm2.8-4L6.8 10h10.4l-1-3H7.8z" />
                </svg>
                ENTER CAR
              </button>
            )}

            {/* AIM (ADS Toggle) — Top-Left of Action Arc */}
            <button
              type="button"
              aria-label="Toggle aim down sights"
              aria-pressed={hud.isAiming}
              onPointerDown={(e) => {
                e.stopPropagation();
                onToggleAim();
              }}
              className="pointer-events-auto absolute left-2 top-8 w-14 h-14 rounded-full flex flex-col items-center justify-center active:scale-95"
              style={{
                backgroundColor: hud.isAiming
                  ? 'rgba(46, 229, 213, 0.92)'
                  : 'rgba(20, 14, 30, 0.78)',
                color: hud.isAiming ? '#120b1d' : '#fff4e6',
                border: hud.isAiming
                  ? '2px solid #ffffff'
                  : '2px solid rgba(255, 210, 142, 0.55)',
                touchAction: 'none',
              }}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current" strokeWidth="2.2">
                <circle cx="12" cy="12" r="7" />
                <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
              </svg>
              <span className="text-[9px] font-black tracking-wider mt-0.5">AIM</span>
            </button>

            {/* RELOAD — Top-Right of Action Arc (hidden while unarmed) */}
            {!hud.isHolstered && (
              <button
                type="button"
                aria-label="Reload weapon"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onReload();
                }}
                className="pointer-events-auto absolute right-2 top-0 w-13 h-13 rounded-full flex flex-col items-center justify-center active:scale-95"
                style={{
                  backgroundColor: hud.isReloading
                    ? 'rgba(255, 190, 59, 0.9)'
                    : 'rgba(20, 14, 30, 0.78)',
                  color: hud.isReloading ? '#120b1d' : '#ffd28e',
                  border: '2px solid rgba(255, 210, 142, 0.5)',
                  touchAction: 'none',
                }}
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.4">
                  <path d="M21 12a9 9 0 11-2.64-6.36" />
                  <path d="M21 3v6h-6" />
                </svg>
                <span className="text-[8px] font-black tracking-wider mt-0.5">
                  {hud.isReloading ? 'RLD' : 'RELOAD'}
                </span>
              </button>
            )}

            {/* JUMP — Bottom-Left of Action Arc */}
            <button
              type="button"
              aria-label="Jump"
              onPointerDown={(e) => {
                e.stopPropagation();
                onJump();
              }}
              className="pointer-events-auto absolute left-0 bottom-0 w-14 h-14 rounded-full flex flex-col items-center justify-center active:scale-95"
              style={{
                backgroundColor: 'rgba(20, 14, 30, 0.78)',
                color: '#fff4e6',
                border: '2px solid rgba(255, 210, 142, 0.55)',
                touchAction: 'none',
              }}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current" strokeWidth="2.4">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
              <span className="text-[9px] font-black tracking-wider">JUMP</span>
            </button>

            {/* PRIMARY FIRE / PUNCH TRIGGER (Supports Hold + Slide to Aim) — Bottom-Right */}
            <button
              type="button"
              aria-label={hud.isHolstered ? 'Punch attack' : 'Fire weapon'}
              onPointerDown={handleFireDown}
              onPointerMove={handleFireMove}
              onPointerUp={handleFireUp}
              onPointerCancel={handleFireUp}
              className="pointer-events-auto absolute right-0 bottom-0 w-20 h-20 rounded-full flex flex-col items-center justify-center transition-transform"
              style={{
                transform: pressedBtns.fire ? 'scale(0.92)' : 'scale(1)',
                backgroundColor: pressedBtns.fire
                  ? hud.isHolstered
                    ? '#f59e0b'
                    : '#ff4d6d'
                  : hud.isHolstered
                    ? 'rgba(217, 130, 32, 0.92)'
                    : 'rgba(217, 56, 78, 0.9)',
                color: '#fff8f2',
                border: '2.5px solid #ffe0b5',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55)',
                touchAction: 'none',
              }}
            >
              {hud.isHolstered ? (
                <svg viewBox="0 0 24 24" className="w-7 h-7 fill-current" aria-hidden="true">
                  <path d="M7 11V6.5a1.5 1.5 0 013 0V9h1V5.5a1.5 1.5 0 013 0V9h1V6.5a1.5 1.5 0 013 0V11l2.2-.8a1.3 1.3 0 011.6 1.8l-3.3 5.2A4 4 0 0115.1 19H9a4 4 0 01-4-4v-3a1 1 0 012-1z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-7 h-7 fill-current" aria-hidden="true">
                  <path d="M12 2l2.2 5.8L20 10l-5.8 2.2L12 18l-2.2-5.8L4 10l5.8-2.2L12 2z" />
                </svg>
              )}
              <span className="font-display text-sm tracking-widest leading-none mt-0.5">
                {hud.isHolstered ? 'PUNCH' : 'FIRE'}
              </span>
            </button>
          </div>
        </>
      ) : (
        <>
          {/* DRIVING LEFT THUMB: Wide Tactile Left & Right Steering Pedals */}
          <div
            className="fixed z-20 flex items-center gap-2 sm:gap-3 pointer-events-none"
            style={{
              left: 'max(12px, env(safe-area-inset-left))',
              bottom: 'max(20px, env(safe-area-inset-bottom))',
            }}
          >
            <button
              type="button"
              aria-label="Steer left"
              {...bindHoldButton('steerLeft', (down) => onDriving('steerLeft', down))}
              className="pointer-events-auto w-16 h-15 sm:w-18 sm:h-16 rounded-md flex items-center justify-center"
              style={{
                transform: pressedBtns.steerLeft ? 'scale(0.94)' : 'scale(1)',
                backgroundColor: pressedBtns.steerLeft
                  ? 'rgba(46, 229, 213, 0.88)'
                  : 'rgba(20, 14, 30, 0.8)',
                color: pressedBtns.steerLeft ? '#120b1d' : '#fff4e6',
                border: '2px solid rgba(255, 210, 142, 0.6)',
                touchAction: 'none',
              }}
            >
              <svg viewBox="0 0 24 24" className="w-8 h-8 fill-current" aria-hidden="true">
                <path d="M15.4 5.4L8.8 12l6.6 6.6-1.4 1.4L6 12l8-8 1.4 1.4z" />
              </svg>
            </button>

            <button
              type="button"
              aria-label="Steer right"
              {...bindHoldButton('steerRight', (down) => onDriving('steerRight', down))}
              className="pointer-events-auto w-16 h-15 sm:w-18 sm:h-16 rounded-md flex items-center justify-center"
              style={{
                transform: pressedBtns.steerRight ? 'scale(0.94)' : 'scale(1)',
                backgroundColor: pressedBtns.steerRight
                  ? 'rgba(46, 229, 213, 0.88)'
                  : 'rgba(20, 14, 30, 0.8)',
                color: pressedBtns.steerRight ? '#120b1d' : '#fff4e6',
                border: '2px solid rgba(255, 210, 142, 0.6)',
                touchAction: 'none',
              }}
            >
              <svg viewBox="0 0 24 24" className="w-8 h-8 fill-current" aria-hidden="true">
                <path d="M8.6 18.6L15.2 12 8.6 5.4 10 4l8 8-8 8-1.4-1.4z" />
              </svg>
            </button>
          </div>

          {/* DRIVING RIGHT THUMB: Gas, Brake/Reverse, Drift, Exit Car & Radio */}
          <div
            className="fixed z-20 flex flex-col items-end gap-2 sm:gap-2.5 pointer-events-none"
            style={{
              right: 'max(12px, env(safe-area-inset-right))',
              bottom: 'max(20px, env(safe-area-inset-bottom))',
            }}
          >
            {/* Top Row: Radio + Exit Car */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Change radio station"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onRadio();
                }}
                className="pointer-events-auto px-3 py-2 rounded-sm text-xs font-extrabold uppercase tracking-wider active:scale-95"
                style={{
                  backgroundColor: 'rgba(20, 14, 30, 0.84)',
                  color: '#2ee5d5',
                  border: '1.5px solid rgba(46, 229, 213, 0.55)',
                  touchAction: 'none',
                }}
              >
                RADIO
              </button>

              <button
                type="button"
                aria-label="Exit vehicle"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteract();
                }}
                className="pointer-events-auto px-3.5 py-2 rounded-sm text-xs font-extrabold uppercase tracking-wider active:scale-95"
                style={{
                  backgroundColor: '#2ee5d5',
                  color: '#120b1d',
                  border: '1.5px solid #fff8f0',
                  touchAction: 'none',
                }}
              >
                EXIT CAR
              </button>
            </div>

            {/* Bottom Row: DRIFT + BRAKE/REV + GAS Pedal */}
            <div className="flex items-end gap-1.5 sm:gap-2.5">
              <button
                type="button"
                aria-label="Handbrake drift"
                {...bindHoldButton('handbrake', (down) => onDriving('handbrake', down))}
                className="pointer-events-auto w-13 h-13 sm:w-14 sm:h-14 rounded-md flex flex-col items-center justify-center"
                style={{
                  transform: pressedBtns.handbrake ? 'scale(0.94)' : 'scale(1)',
                  backgroundColor: pressedBtns.handbrake
                    ? '#ffbe3b'
                    : 'rgba(20, 14, 30, 0.82)',
                  color: pressedBtns.handbrake ? '#120b1d' : '#ffbe3b',
                  border: '2px solid rgba(255, 190, 59, 0.65)',
                  touchAction: 'none',
                }}
              >
                <span className="font-display text-sm sm:text-base tracking-wider leading-none">
                  DRIFT
                </span>
              </button>

              <button
                type="button"
                aria-label="Brake or reverse"
                {...bindHoldButton('brake', (down) => onDriving('brake', down))}
                className="pointer-events-auto w-14 h-15 sm:w-16 sm:h-16 rounded-md flex flex-col items-center justify-center"
                style={{
                  transform: pressedBtns.brake ? 'scale(0.94)' : 'scale(1)',
                  backgroundColor: pressedBtns.brake
                    ? '#ff4d6d'
                    : 'rgba(185, 36, 62, 0.82)',
                  color: '#fff6f0',
                  border: '2px solid rgba(255, 190, 190, 0.7)',
                  touchAction: 'none',
                }}
              >
                <span className="font-display text-base sm:text-lg tracking-wider leading-none">
                  BRAKE
                </span>
                <span className="text-[9px] font-bold opacity-85">REV</span>
              </button>

              <button
                type="button"
                aria-label="Accelerate"
                {...bindHoldButton('throttle', (down) => onDriving('throttle', down))}
                className="pointer-events-auto w-16 h-20 sm:w-18 sm:h-22 rounded-md flex flex-col items-center justify-center"
                style={{
                  transform: pressedBtns.throttle ? 'scale(0.94)' : 'scale(1)',
                  backgroundColor: pressedBtns.throttle
                    ? '#22c55e'
                    : 'rgba(24, 152, 92, 0.88)',
                  color: '#ffffff',
                  border: '2.5px solid #d1fae5',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
                  touchAction: 'none',
                }}
              >
                <svg viewBox="0 0 24 24" className="w-6 h-6 fill-none stroke-current" strokeWidth="2.6">
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
                <span className="font-display text-xl tracking-widest leading-none mt-0.5">
                  GAS
                </span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
