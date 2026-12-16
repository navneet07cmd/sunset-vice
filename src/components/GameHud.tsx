import { useEffect, useState } from 'react';
import type { HudSnapshot, WeaponId } from '../game/types';
import { WEAPON_ORDER, WEAPON_SPECS } from '../game/weapons';
import { Minimap } from './Minimap';

interface GameHudProps {
  hud: HudSnapshot;
  touchControlsEnabled: boolean;
  onToggleTouchControls: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onInteract: () => void;
  onCycleRadio: () => void;
}

export function GameHud({
  hud,
  touchControlsEnabled,
  onToggleTouchControls,
  onToggleMute,
  onPause,
  onSelectWeapon,
  onInteract,
  onCycleRadio,
}: GameHudProps) {
  // Trailing ghost health bar for clear damage impact feedback
  const [ghostHealth, setGhostHealth] = useState(hud.health);

  useEffect(() => {
    if (hud.health >= ghostHealth) {
      setGhostHealth(hud.health);
      return;
    }
    const timer = window.setTimeout(() => {
      setGhostHealth(hud.health);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [hud.health, ghostHealth]);

  const hpPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (ghostHealth / hud.maxHealth) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100));
  const lowHp = hud.health > 0 && hud.health <= 32;

  const reticleGap = Math.round(Math.min(26, Math.max(5, hud.crosshairSpread * 340)));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Peripheral Critical Low-HP Vignette */}
      {lowHp && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 110px rgba(235, 38, 66, 0.58)',
          }}
        />
      )}

      {/* Story Mission Objective & Dialogue Card (Story Mode Only) */}
      {hud.playMode === 'story' && hud.mission && (
        <div
          data-testid="mission-tracker"
          className="fixed flex flex-col gap-1 px-3 py-2"
          style={
            touchControlsEnabled
              ? {
                  top: 'calc(max(12px, env(safe-area-inset-top)) + 196px)',
                  left: 'max(12px, env(safe-area-inset-left))',
                  maxWidth: '188px',
                  backgroundColor: 'rgba(18, 13, 28, 0.84)',
                  borderLeft: '3px solid #ffc83d',
                  borderRadius: 3,
                }
              : {
                  top: '20px',
                  left: '20px',
                  maxWidth: '310px',
                  backgroundColor: 'rgba(18, 13, 28, 0.84)',
                  borderLeft: '3px solid #ffc83d',
                  borderRadius: 3,
                }
          }
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="hud-kicker text-[#ffc83d] whitespace-nowrap">
              {hud.mission.campaignComplete
                ? 'STORY COMPLETE'
                : touchControlsEnabled
                  ? `CH ${hud.mission.chapter}/${hud.mission.totalChapters} · ${hud.mission.missionTypeLabel}`
                  : `MISSION ${hud.mission.chapter}/${hud.mission.totalChapters} · ${hud.mission.missionTypeLabel}`}
            </span>
            {hud.mission.timeRemainingSec !== null ? (
              <span
                data-testid="mission-timer"
                className="text-[11px] font-black tracking-wider tabular-nums px-1.5 py-0.5"
                style={{
                  backgroundColor:
                    hud.mission.timeRemainingSec <= 10
                      ? 'rgba(255, 77, 109, 0.25)'
                      : 'rgba(255, 200, 61, 0.2)',
                  color: hud.mission.timeRemainingSec <= 10 ? '#ff4d6d' : '#ffc83d',
                  borderRadius: 2,
                }}
              >
                {Math.floor(hud.mission.timeRemainingSec / 60)}:
                {(hud.mission.timeRemainingSec % 60).toString().padStart(2, '0')}
              </span>
            ) : (
              hud.mission.progressText && (
                <span className="text-[10px] font-extrabold tracking-wider text-[#2ee5d5] tabular-nums whitespace-nowrap">
                  {hud.mission.progressText}
                </span>
              )
            )}
          </div>
          <div className="font-display text-lg sm:text-xl leading-none tracking-wider text-[#fff8ed]">
            {hud.mission.title}
          </div>
          <div className="flex items-baseline justify-between gap-2 text-xs font-bold text-[#ffe2a8]">
            <span>{hud.mission.objective}</span>
            {hud.mission.distanceMeters !== null && (
              <span className="text-[11px] font-extrabold text-[#2ee5d5] tabular-nums shrink-0">
                {hud.mission.distanceMeters}m
              </span>
            )}
          </div>
          {!touchControlsEnabled && (
            <p className="text-[11px] leading-snug text-[#ddd4e8] mt-0.5">
              {hud.mission.dialogue}
            </p>
          )}
        </div>
      )}

      {/* Top-Center Transient Mission Passed / Story Banner */}
      {hud.playMode === 'story' && hud.mission?.bannerTitle && (
        <div
          data-testid="mission-banner"
          className="fixed left-1/2 -translate-x-1/2 px-4 sm:px-6 py-1.5 sm:py-2 text-center max-w-[92vw]"
          style={{
            top: touchControlsEnabled
              ? hud.dispatchBanner
                ? '356px'
                : '316px'
              : hud.dispatchBanner
                ? '56px'
                : '18px',
            backgroundColor: 'rgba(16, 11, 24, 0.92)',
            borderTop: '2.5px solid #ffc83d',
            borderBottom: '2.5px solid #ff9f43',
            borderRadius: 3,
          }}
        >
          <div className="font-display text-xl sm:text-3xl tracking-widest leading-none text-[#ffc83d]">
            {hud.mission.bannerTitle}
          </div>
          {hud.mission.bannerSubtitle && (
            <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.16em] text-[#fff6ea] mt-1">
              {hud.mission.bannerSubtitle}
            </div>
          )}
        </div>
      )}

      {/* Top-Center Transient Police Dispatch Banner (only when active) */}
      {hud.dispatchBanner && (
        <div
          className="fixed left-1/2 -translate-x-1/2 px-4 sm:px-5 py-1.5 text-center max-w-[90vw]"
          style={{
            top: touchControlsEnabled ? '292px' : '16px',
            backgroundColor: 'rgba(20, 14, 28, 0.88)',
            borderTop: '2px solid #ff4d6d',
            borderBottom: '2px solid #38bdf8',
          }}
        >
          <span className="font-display text-base sm:text-lg tracking-wider text-[#fff4e6]">
            {hud.dispatchBanner}
          </span>
        </div>
      )}

      {/* Exact (0,0) Center Dynamic Crosshair (On Foot) */}
      {hud.playerMode === 'on_foot' && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          {/* Center Dot */}
          <div
            className="w-1 h-1 rounded-full"
            style={{
              backgroundColor: hud.isAiming ? '#2ee5d5' : '#fff8ed',
              boxShadow: '0 0 3px #0c0814',
            }}
          />
          {/* 4 Spread Ticks */}
          <div
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5"
            style={{
              bottom: reticleGap,
              backgroundColor: hud.isAiming ? '#2ee5d5' : '#fff8ed',
              boxShadow: '0 0 2px #0c0814',
            }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5"
            style={{
              top: reticleGap,
              backgroundColor: hud.isAiming ? '#2ee5d5' : '#fff8ed',
              boxShadow: '0 0 2px #0c0814',
            }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5"
            style={{
              right: reticleGap,
              backgroundColor: hud.isAiming ? '#2ee5d5' : '#fff8ed',
              boxShadow: '0 0 2px #0c0814',
            }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5"
            style={{
              left: reticleGap,
              backgroundColor: hud.isAiming ? '#2ee5d5' : '#fff8ed',
              boxShadow: '0 0 2px #0c0814',
            }}
          />

          {/* Hit Marker X */}
          {hud.hitMarkerTimer > 0 && (
            <svg
              viewBox="0 0 24 24"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6"
            >
              <path
                d="M5 5 L9.5 9.5 M19 5 L14.5 9.5 M5 19 L9.5 14.5 M19 19 L14.5 14.5"
                stroke="#ff4d6d"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          )}

          {/* Reload Bar directly beneath reticle */}
          {hud.isReloading && (
            <div className="absolute left-1/2 -translate-x-1/2 top-8 w-16 h-1.5 bg-[#191224] border border-[#ffd8a8]/60">
              <div
                className="h-full bg-[#ffd28e]"
                style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* TOP-RIGHT CLUSTER: Utility Icons + Wanted Stars + Score + Weapon/Ammo */}
      <div
        className="fixed top-3 right-3 sm:top-5 sm:right-5 flex flex-col items-end gap-1.5 sm:gap-2"
        style={{
          top: 'max(12px, env(safe-area-inset-top))',
          right: 'max(12px, env(safe-area-inset-right))',
        }}
      >
        {/* Unified Score + Utility + 5-Star Wanted Backing Plate for crisp readability over sunlit towers */}
        <div
          className="flex flex-col items-end gap-1 sm:gap-1.5 px-2.5 py-2 sm:px-3.5 sm:py-2.5"
          style={{
            backgroundColor: 'rgba(20, 14, 30, 0.84)',
            borderRight: '3px solid #ffd28e',
            borderRadius: 3,
          }}
        >
          {/* Compact Utility Controls + Score Row */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <div className="text-right pr-0.5 sm:pr-1">
              <div className="hud-kicker text-[#ffd28e]">SCORE</div>
              <div
                data-testid="hud-score"
                className="font-display text-2xl sm:text-3xl leading-none hud-num text-[#fff7ed]"
              >
                ${hud.score.toLocaleString()}
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              aria-label={
                touchControlsEnabled
                  ? 'Hide mobile touch controls'
                  : 'Show mobile touch controls'
              }
              aria-pressed={touchControlsEnabled}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTouchControls();
              }}
              className="pointer-events-auto w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer transition-colors"
              style={{
                backgroundColor: touchControlsEnabled
                  ? 'rgba(46, 229, 213, 0.24)'
                  : 'rgba(34, 24, 48, 0.92)',
                border: touchControlsEnabled
                  ? '1.5px solid #2ee5d5'
                  : '1.5px solid rgba(255, 208, 152, 0.45)',
                borderRadius: 3,
              }}
            >
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 fill-none stroke-current"
                style={{ color: touchControlsEnabled ? '#2ee5d5' : '#fff4e6' }}
                strokeWidth="2"
              >
                <rect x="7" y="2.5" width="10" height="19" rx="2" />
                <circle cx="12" cy="18" r="0.8" fill="currentColor" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="pointer-events-auto w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer transition-colors"
              style={{
                backgroundColor: 'rgba(34, 24, 48, 0.92)',
                border: '1.5px solid rgba(255, 208, 152, 0.45)',
                borderRadius: 3,
              }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-[#fff4e6]" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" fill="#fff4e6" />
                {hud.muted ? (
                  <path d="M22 9l-6 6M16 9l6 6" stroke="#ff5e84" strokeWidth="2.4" />
                ) : (
                  <path d="M15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14" stroke="#2ee5d5" />
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game (P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="pointer-events-auto w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer transition-colors"
              style={{
                backgroundColor: 'rgba(34, 24, 48, 0.92)',
                border: '1.5px solid rgba(255, 208, 152, 0.45)',
                borderRadius: 3,
              }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#fff4e6]">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            </button>
          </div>

          {/* 0-5 Star Wanted Level Indicator */}
          <div
            data-testid="wanted-stars"
            data-stars={hud.wantedStars}
            className="flex flex-col items-end gap-1"
          >
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((starIdx) => {
                const active = starIdx <= hud.wantedStars;
                return (
                  <svg
                    key={starIdx}
                    viewBox="0 0 24 24"
                    className="w-5 h-5"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.3l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.9L12 2.4z"
                      fill={
                        active
                          ? hud.wantedEvading
                            ? '#38bdf8'
                            : '#ffbe3b'
                          : 'rgba(255, 255, 255, 0.16)'
                      }
                      stroke="#100a1a"
                      strokeWidth="1.8"
                    />
                  </svg>
                );
              })}
            </div>
            {hud.wantedEvading && (
              <div className="flex items-center gap-2">
                <span className="hud-kicker text-[#38bdf8]">EVADING</span>
                <div className="w-16 h-1.5 bg-[#0f172a]">
                  <div
                    className="h-full bg-[#38bdf8]"
                    style={{ width: `${Math.round(hud.wantedCooldownRatio * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Weapon & Ammo Cluster (On Foot) */}
        {hud.playerMode === 'on_foot' && (
          <div className="flex flex-col items-end gap-1 sm:gap-1.5 mt-0.5 sm:mt-1">
            <div
              className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-right"
              style={{
                backgroundColor: 'rgba(22, 15, 32, 0.82)',
                borderRight: '3px solid #ff5e84',
                borderRadius: 3,
              }}
            >
              <div className="hud-kicker text-[#ffd28e] hidden sm:block">
                {hud.weaponName} · {hud.weaponRole}
              </div>
              <div className="hud-kicker text-[#ffd28e] sm:hidden">
                {hud.weaponName}
              </div>
              <div className="flex items-baseline justify-end gap-1.5 mt-0.5">
                <span
                  data-testid="ammo-mag"
                  className="font-display text-2xl sm:text-3xl leading-none hud-num text-[#fff7ed]"
                >
                  {hud.isReloading ? 'RLD' : hud.ammoInMag}
                </span>
                <span className="font-display text-base sm:text-lg text-[#c7b8d6] hud-num">
                  / {hud.ammoReserve}
                </span>
              </div>
            </div>

            {/* Compact Clickable 1-2-3 Weapon Slot Switcher */}
            <div className="flex items-center gap-1">
              {WEAPON_ORDER.map((id) => {
                const spec = WEAPON_SPECS[id];
                const selected = hud.weaponId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectWeapon(id);
                    }}
                    className="pointer-events-auto px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider cursor-pointer"
                    style={{
                      backgroundColor: selected
                        ? '#ff5e84'
                        : 'rgba(22, 15, 32, 0.78)',
                      color: selected ? '#fffaf5' : '#d5c6e0',
                      border: selected
                        ? '1px solid #ffd8a8'
                        : '1px solid rgba(255, 208, 152, 0.25)',
                      borderRadius: 2,
                    }}
                  >
                    {touchControlsEnabled
                      ? spec.id === 'sidearm'
                        ? '9mm'
                        : spec.id === 'smg'
                          ? 'SMG'
                          : 'Rifle'
                      : `[${spec.keySlot}] ${spec.id === 'sidearm' ? '9mm' : spec.id === 'smg' ? 'SMG' : 'Rifle'}`}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* MINIMAP + HEALTH & ARMOR: Top-Left on Mobile (leaves bottom-left free for joystick/steering), Bottom-Left on Desktop */}
      <div
        className="fixed flex flex-col gap-1.5 sm:gap-2"
        style={
          touchControlsEnabled
            ? {
                top: 'max(12px, env(safe-area-inset-top))',
                left: 'max(12px, env(safe-area-inset-left))',
              }
            : {
                bottom: '20px',
                left: '20px',
              }
        }
      >
        <Minimap
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          playerYaw={hud.playerYaw}
          blips={hud.blips}
          wantedStars={hud.wantedStars}
          size={touchControlsEnabled ? 104 : 152}
        />

        {/* Vitality & Armor Bars with Trailing Damage Ghost Bar */}
        <div
          className="flex flex-col gap-1 sm:gap-1.5 p-1.5 sm:p-2"
          style={{
            width: touchControlsEnabled ? 104 : 152,
            backgroundColor: 'rgba(22, 15, 32, 0.86)',
            border: '1.5px solid rgba(255, 194, 134, 0.35)',
            borderRadius: 3,
          }}
        >
          {/* Health Bar */}
          <div>
            <div className="flex justify-between items-center mb-0.5">
              <span className="hud-kicker text-[#4ade80]">HP</span>
              <span data-testid="hud-health" className="text-[11px] font-bold tabular-nums text-[#fff4e6]">
                {hud.health}
              </span>
            </div>
            <div className="relative h-2.5 w-full bg-[#120c1c] overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#ff5e84] transition-all duration-300"
                style={{ width: `${ghostPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 transition-all duration-75"
                style={{
                  width: `${hpPct}%`,
                  backgroundColor: lowHp ? '#ff3b5c' : '#22c55e',
                }}
              />
            </div>
          </div>

          {/* Armor Bar */}
          <div>
            <div className="flex justify-between items-center mb-0.5">
              <span className="hud-kicker text-[#38bdf8]">ARMOR</span>
              <span className="text-[11px] font-bold tabular-nums text-[#cbd5e1]">
                {hud.armor}
              </span>
            </div>
            <div className="relative h-2 w-full bg-[#120c1c] overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#38bdf8] transition-all duration-100"
                style={{ width: `${armorPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* CONTEXTUAL INTERACTION PROMPT (Desktop bottom-center; mobile uses dedicated right-thumb ENTER CAR button) */}
      {hud.playerMode === 'on_foot' && hud.interactPrompt && !touchControlsEnabled && (
        <button
          type="button"
          data-testid="interact-prompt"
          onClick={(e) => {
            e.currentTarget.blur();
            onInteract();
          }}
          className="pointer-events-auto fixed bottom-8 left-1/2 -translate-x-1/2 px-5 py-2 flex items-center gap-2.5 cursor-pointer"
          style={{
            backgroundColor: 'rgba(22, 15, 32, 0.9)',
            border: '1.5px solid #2ee5d5',
            borderRadius: 3,
          }}
        >
          <span className="px-2 py-0.5 text-xs font-black bg-[#2ee5d5] text-[#140d20] rounded-xs">
            F
          </span>
          <span className="font-display text-xl tracking-wider text-[#fff6eb]">
            {hud.interactPrompt}
          </span>
        </button>
      )}

      {hud.playerMode === 'driving' && (
        <div
          data-testid="driving-hud"
          className={
            touchControlsEnabled
              ? 'fixed right-3 flex items-center gap-2.5 px-3 py-1.5'
              : 'fixed bottom-5 right-5 flex items-end gap-3 px-4 py-2.5'
          }
          style={
            touchControlsEnabled
              ? {
                  top: 'calc(max(12px, env(safe-area-inset-top)) + 90px)',
                  right: 'max(12px, env(safe-area-inset-right))',
                  backgroundColor: 'rgba(22, 15, 32, 0.86)',
                  borderRight: '3px solid #2ee5d5',
                  borderRadius: 3,
                }
              : {
                  backgroundColor: 'rgba(22, 15, 32, 0.88)',
                  borderBottom: '3px solid #2ee5d5',
                  borderRadius: 3,
                }
          }
        >
          {!touchControlsEnabled && (
            <div className="text-left pr-2 border-r border-white/15">
              <div className="hud-kicker text-[#ffd28e]">{hud.vehicleName}</div>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleRadio();
                }}
                className="pointer-events-auto text-xs font-semibold text-[#2ee5d5] mt-0.5 cursor-pointer"
              >
                [Q] {hud.radioStation}
              </button>
              <div className="text-[11px] text-[#cbbdd8] mt-0.5">
                Space Drift · [F] Exit Left
              </div>
            </div>
          )}

          <div className="flex items-baseline gap-2">
            <span
              className={
                touchControlsEnabled
                  ? 'font-display text-3xl leading-none hud-num text-[#fff7ed]'
                  : 'font-display text-4xl leading-none hud-num text-[#fff7ed]'
              }
            >
              {hud.vehicleSpeedKmh}
            </span>
            <div className="flex flex-col items-start">
              <span className="hud-kicker text-[#ffd28e]">KM/H</span>
              <span className="text-[11px] font-extrabold text-[#ff5e84]">
                {hud.vehicleDrifting ? 'DRIFT' : `GEAR ${hud.vehicleGear}`}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
