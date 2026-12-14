import type { CrimeType, PoliceArchetype, Vec2 } from './types';

export const LOS_COOLDOWN_SECONDS = 30;
export const MAX_WANTED_STARS = 5;

const STAR_HEAT_THRESHOLDS = [0, 100, 260, 480, 760, 1100] as const;

const CRIME_HEAT: Record<CrimeType, number> = {
  damage_npc: 70,
  kill_npc: 145,
  steal_car: 120,
  damage_police: 160,
  kill_police: 260,
  reckless_hit: 95,
};

export interface PoliceEscalationConfig {
  maxActiveUnits: number;
  spawnIntervalSec: number;
  allowedArchetypes: PoliceArchetype[];
}

export class WantedManager {
  private static instance: WantedManager | null = null;

  public stars = 0;
  public peakStars = 0;
  public heat = 0;
  public inLineOfSight = false;
  public outOfSightTimer = 0;
  public lastKnownPlayerPos: Vec2 = { x: 0, z: 0 };
  public spawnAccumulator = 0;
  public lastDispatchText: string | null = null;
  public dispatchBannerTimer = 0;

  private constructor() {}

  public static getInstance(): WantedManager {
    if (!WantedManager.instance) {
      WantedManager.instance = new WantedManager();
    }
    return WantedManager.instance;
  }

  public reset(): void {
    this.stars = 0;
    this.peakStars = 0;
    this.heat = 0;
    this.inLineOfSight = false;
    this.outOfSightTimer = 0;
    this.lastKnownPlayerPos = { x: 0, z: 0 };
    this.spawnAccumulator = 0;
    this.lastDispatchText = null;
    this.dispatchBannerTimer = 0;
  }

  public reportCrime(crime: CrimeType, playerPos: Vec2): { starIncreased: boolean; newStars: number } {
    const prevStars = this.stars;
    const gain = CRIME_HEAT[crime];
    this.heat = Math.min(1400, this.heat + gain);

    // Certain crimes guarantee at least 1 or 2 stars immediately
    if (crime === 'steal_car' || crime === 'damage_npc' || crime === 'reckless_hit') {
      this.heat = Math.max(this.heat, STAR_HEAT_THRESHOLDS[1]);
    } else if (crime === 'damage_police' || crime === 'kill_police') {
      this.heat = Math.max(this.heat, STAR_HEAT_THRESHOLDS[2]);
    }

    this.stars = this.computeStarsFromHeat(this.heat);
    if (this.stars > this.peakStars) {
      this.peakStars = this.stars;
    }

    this.lastKnownPlayerPos = { x: playerPos.x, z: playerPos.z };
    this.inLineOfSight = true;
    this.outOfSightTimer = 0;

    const starIncreased = this.stars > prevStars;
    if (starIncreased) {
      this.lastDispatchText = this.getDispatchMessage(this.stars, crime);
      this.dispatchBannerTimer = 4.2;
      // Trigger quicker initial response when wanted level escalates
      this.spawnAccumulator = Math.max(this.spawnAccumulator, this.getEscalationConfig().spawnIntervalSec * 0.75);
    }
    return { starIncreased, newStars: this.stars };
  }

  public update(
    dt: number,
    playerPos: Vec2,
    anyPoliceSeesPlayer: boolean,
    activePoliceCount: number,
  ): { shouldSpawnPolice: boolean; spawnArchetype: PoliceArchetype | null; starDropped: boolean } {
    if (this.dispatchBannerTimer > 0) {
      this.dispatchBannerTimer = Math.max(0, this.dispatchBannerTimer - dt);
      if (this.dispatchBannerTimer === 0) {
        this.lastDispatchText = null;
      }
    }

    if (this.stars === 0) {
      this.inLineOfSight = false;
      this.outOfSightTimer = 0;
      this.spawnAccumulator = 0;
      return { shouldSpawnPolice: false, spawnArchetype: null, starDropped: false };
    }

    let starDropped = false;

    if (anyPoliceSeesPlayer) {
      this.inLineOfSight = true;
      this.outOfSightTimer = 0;
      this.lastKnownPlayerPos = { x: playerPos.x, z: playerPos.z };
    } else {
      this.inLineOfSight = false;
      this.outOfSightTimer += dt;
      if (this.outOfSightTimer >= LOS_COOLDOWN_SECONDS) {
        this.stars = Math.max(0, this.stars - 1);
        this.heat = this.stars > 0 ? STAR_HEAT_THRESHOLDS[this.stars] : 0;
        starDropped = true;
        // If stars remain, keep decaying smoothly every 10s while still hidden
        this.outOfSightTimer = this.stars > 0 ? LOS_COOLDOWN_SECONDS - 10 : 0;
        if (this.stars === 0) {
          this.lastDispatchText = 'PURSUIT EVADED — WANTED CLEARED';
          this.dispatchBannerTimer = 3.5;
        }
      }
    }

    const cfg = this.getEscalationConfig();
    let shouldSpawnPolice = false;
    let spawnArchetype: PoliceArchetype | null = null;

    if (this.stars > 0 && activePoliceCount < cfg.maxActiveUnits) {
      this.spawnAccumulator += dt;
      if (this.spawnAccumulator >= cfg.spawnIntervalSec) {
        this.spawnAccumulator = 0;
        shouldSpawnPolice = true;
        const pool = cfg.allowedArchetypes;
        spawnArchetype = pool[activePoliceCount % pool.length];
      }
    }

    return { shouldSpawnPolice, spawnArchetype, starDropped };
  }

  public getCooldownRatio(): number {
    if (this.stars === 0 || this.inLineOfSight) return 0;
    return Math.min(1, Math.max(0, this.outOfSightTimer / LOS_COOLDOWN_SECONDS));
  }

  public getEscalationConfig(): PoliceEscalationConfig {
    switch (this.stars) {
      case 1:
        return {
          maxActiveUnits: 2,
          spawnIntervalSec: 6.5,
          allowedArchetypes: ['officer', 'cruiser'],
        };
      case 2:
        return {
          maxActiveUnits: 4,
          spawnIntervalSec: 5.0,
          allowedArchetypes: ['cruiser', 'officer', 'officer'],
        };
      case 3:
        return {
          maxActiveUnits: 6,
          spawnIntervalSec: 3.8,
          allowedArchetypes: ['cruiser', 'swat', 'officer'],
        };
      case 4:
        return {
          maxActiveUnits: 8,
          spawnIntervalSec: 2.8,
          allowedArchetypes: ['swat', 'cruiser', 'swat'],
        };
      case 5:
        return {
          maxActiveUnits: 10,
          spawnIntervalSec: 2.0,
          allowedArchetypes: ['swat', 'cruiser', 'swat', 'officer'],
        };
      default:
        return {
          maxActiveUnits: 0,
          spawnIntervalSec: 99,
          allowedArchetypes: [],
        };
    }
  }

  private computeStarsFromHeat(heat: number): number {
    for (let s = MAX_WANTED_STARS; s >= 1; s--) {
      if (heat >= STAR_HEAT_THRESHOLDS[s]) return s;
    }
    return 0;
  }

  private getDispatchMessage(stars: number, crime: CrimeType): string {
    if (stars >= 5) return 'DISPATCH: 5-STAR CITYWIDE LOCKDOWN — ALL TACTICAL UNITS';
    if (stars === 4) return 'DISPATCH: 4-STAR ALERT — HEAVY SWAT INTERCEPTORS EN ROUTE';
    if (stars === 3) return 'DISPATCH: 3-STAR PURSUIT — SWAT ENFORCERS AUTHORIZED';
    if (stars === 2) return 'DISPATCH: 2-STAR FELONY — PATROL CRUISERS CONVERGING';
    if (crime === 'steal_car') return 'DISPATCH: 10-35 GRAND THEFT AUTO IN PROGRESS';
    return 'DISPATCH: 10-71 SHOTS FIRED — UNIT RESPONDING';
  }
}

/**
 * Checks whether a candidate spawn position lies outside the player's camera view cone
 * and within a reasonable ring distance (so police enter cleanly from off-screen).
 */
export function isPositionOutOfCameraView(
  candidate: Vec2,
  cameraPos: Vec2,
  cameraForward: Vec2,
  minDist = 30,
  maxDist = 80,
  cosHalfFov = 0.35,
): boolean {
  const dx = candidate.x - cameraPos.x;
  const dz = candidate.z - cameraPos.z;
  const distSq = dx * dx + dz * dz;
  if (distSq < minDist * minDist || distSq > maxDist * maxDist) {
    return false;
  }
  const dist = Math.sqrt(distSq);
  const dot = (dx / dist) * cameraForward.x + (dz / dist) * cameraForward.z;
  // dot < cosHalfFov means outside the front camera cone
  return dot < cosHalfFov;
}
