import type { DialogueHudState } from './characters';
import type { MissionHudState } from './storyMissions';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GamePlayMode = 'story' | 'freeplay';

export type PlayerMode = 'on_foot' | 'driving';

export type PedState = 'wander' | 'idle' | 'flee' | 'ragdoll';

export type PoliceArchetype = 'officer' | 'cruiser' | 'swat';

export type PoliceState = 'patrol' | 'pursue' | 'engage' | 'search' | 'ragdoll';

export type TrafficLightPhase = 'ns_green' | 'ns_yellow' | 'ew_green' | 'ew_yellow';

export type WeaponId = 'sidearm' | 'smg' | 'carbine';

export type CrimeType =
  | 'damage_npc'
  | 'kill_npc'
  | 'steal_car'
  | 'damage_police'
  | 'kill_police'
  | 'reckless_hit';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BuildingDef {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  style: 'art_deco' | 'glass_tower' | 'plaza_spire' | 'storefront' | 'hotel';
  primaryColor: number;
  accentColor: number;
  neonSign?: {
    text: string;
    color: string;
    facing: 'north' | 'south' | 'east' | 'west';
  };
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind:
    | 'vehicle'
    | 'police'
    | 'ped'
    | 'hero_car'
    | 'mission_waypoint'
    | 'mission_target'
    | 'train'
    | 'aircraft'
    | 'boat'
    | 'landmark';
  yaw?: number;
  alert?: boolean;
  label?: string;
}

export interface WeaponSpec {
  id: WeaponId;
  keySlot: number;
  name: string;
  role: string;
  damage: number;
  fireRate: number; // shots per second
  magSize: number;
  maxReserve: number;
  reloadTime: number; // seconds
  hipSpread: number; // radians
  adsSpread: number; // radians
  range: number;
  recoilKick: number;
  automatic: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  playerName: string;
  playerMode: PlayerMode;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  score: number;
  bestScore: number;
  takedowns: number;
  elapsedTime: number;
  wantedStars: number;
  peakWantedStars: number;
  wantedEvading: boolean;
  wantedCooldownRatio: number; // 0..1 progress through 30s LOS clear
  weaponId: WeaponId;
  weaponName: string;
  weaponRole: string;
  isHolstered: boolean;
  ammoInMag: number;
  ammoReserve: number;
  isReloading: boolean;
  reloadProgress: number; // 0..1
  isAiming: boolean;
  hitMarkerTimer: number;
  crosshairSpread: number;
  interactPrompt: string | null;
  talkPrompt: string | null;
  activeDialogue: DialogueHudState | null;
  vehicleName: string | null;
  vehicleSpeedKmh: number;
  vehicleGear: string;
  vehicleDrifting: boolean;
  radioStation: string;
  weatherLabel: string;
  timeLabel: string;
  rainActive: boolean;
  muted: boolean;
  pointerLocked: boolean;
  dispatchBanner: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: MinimapBlip[];
  playMode: GamePlayMode;
  mission: MissionHudState | null;
  gameOverReason: 'wasted' | 'busted' | null;
}

export interface RunSummary {
  playerName: string;
  playMode: GamePlayMode;
  score: number;
  bestScore: number;
  peakWantedStars: number;
  takedowns: number;
  survivalSeconds: number;
  reason: 'wasted' | 'busted';
}
