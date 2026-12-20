import type { WeaponId, WeaponSpec } from './types';

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  sidearm: {
    id: 'sidearm',
    keySlot: 1,
    name: '9mm Sidearm',
    role: 'Precise Semi-Auto',
    damage: 34,
    fireRate: 4.5,
    magSize: 12,
    maxReserve: 96,
    reloadTime: 1.15,
    hipSpread: 0.028,
    adsSpread: 0.005,
    range: 75,
    recoilKick: 0.28,
    automatic: false,
  },
  smg: {
    id: 'smg',
    keySlot: 2,
    name: 'Micro SMG',
    role: 'Rapid Close-Range',
    damage: 19,
    fireRate: 11.5,
    magSize: 30,
    maxReserve: 180,
    reloadTime: 1.45,
    hipSpread: 0.052,
    adsSpread: 0.018,
    range: 58,
    recoilKick: 0.19,
    automatic: true,
  },
  carbine: {
    id: 'carbine',
    keySlot: 3,
    name: 'VCPD Carbine',
    role: 'Heavy Tactical Rifle',
    damage: 32,
    fireRate: 7.2,
    magSize: 24,
    maxReserve: 144,
    reloadTime: 1.75,
    hipSpread: 0.036,
    adsSpread: 0.007,
    range: 95,
    recoilKick: 0.34,
    automatic: true,
  },
};

export const WEAPON_ORDER: WeaponId[] = ['sidearm', 'smg', 'carbine'];

// Exact local -Z barrel tip positions matching sculpted 3D weapon geometry in models.ts
export const MUZZLE_LOCAL_OFFSETS: Record<WeaponId, { y: number; z: number }> = {
  sidearm: { y: 0.035, z: -0.275 },
  smg: { y: 0.03, z: -0.49 },
  carbine: { y: 0.035, z: -0.785 },
};

export interface WeaponSlotState {
  ammoInMag: number;
  ammoReserve: number;
}

export const MELEE_PUNCH_RANGE = 2.65;
export const MELEE_PUNCH_MIN_DOT = 0.28;

export interface PunchResult {
  punched: boolean;
  hand: 'left' | 'right';
  comboStep: 0 | 1 | 2;
  damage: number;
  knockback: number;
  duration: number;
}

export class WeaponSystem {
  public activeWeapon: WeaponId = 'sidearm';
  public holstered = false;
  public slots: Record<WeaponId, WeaponSlotState>;
  public fireCooldown = 0;
  public punchCooldown = 0;
  public punchComboTimer = 0;
  public punchComboIndex: 0 | 1 | 2 = 0;
  public isReloading = false;
  public reloadTimer = 0;
  public muzzleFlashTimer = 0;
  public bloomSpread = 0;

  constructor() {
    this.slots = this.createInitialSlots();
  }

  private createInitialSlots(): Record<WeaponId, WeaponSlotState> {
    return {
      sidearm: { ammoInMag: WEAPON_SPECS.sidearm.magSize, ammoReserve: WEAPON_SPECS.sidearm.maxReserve },
      smg: { ammoInMag: WEAPON_SPECS.smg.magSize, ammoReserve: WEAPON_SPECS.smg.maxReserve },
      carbine: { ammoInMag: WEAPON_SPECS.carbine.magSize, ammoReserve: WEAPON_SPECS.carbine.maxReserve },
    };
  }

  public reset(): void {
    this.activeWeapon = 'sidearm';
    this.holstered = false;
    this.slots = this.createInitialSlots();
    this.fireCooldown = 0;
    this.punchCooldown = 0;
    this.punchComboTimer = 0;
    this.punchComboIndex = 0;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.muzzleFlashTimer = 0;
    this.bloomSpread = 0;
  }

  public setHolstered(value: boolean): boolean {
    if (this.holstered === value) return false;
    this.holstered = value;
    if (value) {
      this.isReloading = false;
      this.reloadTimer = 0;
    } else {
      this.fireCooldown = Math.max(this.fireCooldown, 0.14);
    }
    return true;
  }

  public toggleHolster(): boolean {
    return this.setHolstered(!this.holstered);
  }

  public getSpec(): WeaponSpec {
    return WEAPON_SPECS[this.activeWeapon];
  }

  public getSlot(): WeaponSlotState {
    return this.slots[this.activeWeapon];
  }

  public selectWeapon(id: WeaponId): boolean {
    const changed = this.activeWeapon !== id || this.holstered;
    this.activeWeapon = id;
    this.holstered = false;
    if (!changed) return false;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0.14;
    return true;
  }

  public startReload(): boolean {
    if (this.holstered) return false;
    const spec = this.getSpec();
    const slot = this.getSlot();
    if (this.isReloading) return false;
    if (slot.ammoInMag >= spec.magSize || slot.ammoReserve <= 0) return false;
    this.isReloading = true;
    this.reloadTimer = spec.reloadTime;
    return true;
  }

  public refillReserveAmmo(fraction = 0.6): void {
    for (const id of WEAPON_ORDER) {
      const spec = WEAPON_SPECS[id];
      const slot = this.slots[id];
      const add = Math.max(spec.magSize, Math.round(spec.maxReserve * fraction));
      slot.ammoReserve = Math.min(spec.maxReserve, slot.ammoReserve + add);
    }
  }

  public tryPunch(allowWhenArmed = false): PunchResult {
    if ((!this.holstered && !allowWhenArmed) || this.punchCooldown > 0) {
      return {
        punched: false,
        hand: 'right',
        comboStep: this.punchComboIndex,
        damage: 0,
        knockback: 0,
        duration: 0,
      };
    }

    const step = this.punchComboIndex;
    const hand: 'left' | 'right' = step === 1 ? 'right' : step === 0 ? 'left' : 'right';
    const damage = step === 2 ? 40 : step === 1 ? 26 : 22;
    const knockback = step === 2 ? 8.2 : step === 1 ? 5.2 : 4.1;
    const duration = step === 2 ? 0.36 : 0.27;
    this.punchCooldown = step === 2 ? 0.42 : 0.3;
    this.punchComboTimer = 1.05;
    this.punchComboIndex = ((step + 1) % 3) as 0 | 1 | 2;

    return {
      punched: true,
      hand,
      comboStep: step,
      damage,
      knockback,
      duration,
    };
  }

  public tryFire(isAiming: boolean): { fired: boolean; dryFire: boolean; spread: number } {
    if (this.holstered || this.isReloading || this.fireCooldown > 0) {
      return { fired: false, dryFire: false, spread: 0 };
    }
    const spec = this.getSpec();
    const slot = this.getSlot();

    if (slot.ammoInMag <= 0) {
      this.fireCooldown = 0.25;
      if (slot.ammoReserve > 0) {
        this.startReload();
      }
      return { fired: false, dryFire: true, spread: 0 };
    }

    slot.ammoInMag -= 1;
    this.fireCooldown = 1 / spec.fireRate;
    this.muzzleFlashTimer = 0.055;
    const baseSpread = isAiming ? spec.adsSpread : spec.hipSpread;
    const totalSpread = baseSpread + this.bloomSpread;
    this.bloomSpread = Math.min(0.06, this.bloomSpread + spec.recoilKick * 0.045);

    // Auto-start reload when mag hits zero and reserve exists
    if (slot.ammoInMag === 0 && slot.ammoReserve > 0) {
      this.startReload();
    }

    return { fired: true, dryFire: false, spread: totalSpread };
  }

  public update(dt: number): { reloadCompleted: boolean } {
    if (this.fireCooldown > 0) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    }
    if (this.punchCooldown > 0) {
      this.punchCooldown = Math.max(0, this.punchCooldown - dt);
    }
    if (this.punchComboTimer > 0) {
      this.punchComboTimer = Math.max(0, this.punchComboTimer - dt);
      if (this.punchComboTimer === 0) {
        this.punchComboIndex = 0;
      }
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    }
    this.bloomSpread = Math.max(0, this.bloomSpread - dt * 0.14);

    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const spec = this.getSpec();
        const slot = this.getSlot();
        const needed = spec.magSize - slot.ammoInMag;
        const transfer = Math.min(needed, slot.ammoReserve);
        slot.ammoInMag += transfer;
        slot.ammoReserve -= transfer;
        this.isReloading = false;
        this.reloadTimer = 0;
        return { reloadCompleted: true };
      }
    }
    return { reloadCompleted: false };
  }

  public getReloadProgress(): number {
    if (!this.isReloading) return 0;
    const spec = this.getSpec();
    return Math.min(1, Math.max(0, 1 - this.reloadTimer / spec.reloadTime));
  }
}

export class HealthComponent {
  public hp: number;
  public readonly maxHp: number;
  public armor: number;
  public readonly maxArmor: number;
  public isDead = false;
  public ragdollTriggered = false;
  public hitFlashTimer = 0;
  public deathImpulseX = 0;
  public deathImpulseZ = 0;

  constructor(maxHp = 100, maxArmor = 0) {
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.maxArmor = maxArmor;
    this.armor = maxArmor;
  }

  public takeDamage(
    amount: number,
    impulseX = 0,
    impulseZ = 0,
  ): { appliedDamage: number; justDied: boolean } {
    if (this.isDead || amount <= 0) {
      return { appliedDamage: 0, justDied: false };
    }

    let remaining = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, remaining * 0.65);
      this.armor = Math.max(0, this.armor - absorbed);
      remaining -= absorbed;
    }

    const prevHp = this.hp;
    this.hp = Math.max(0, this.hp - remaining);
    this.hitFlashTimer = 0.085;

    let justDied = false;
    if (this.hp <= 0 && !this.isDead) {
      this.isDead = true;
      this.ragdollTriggered = true;
      this.deathImpulseX = impulseX;
      this.deathImpulseZ = impulseZ;
      justDied = true;
    }

    return { appliedDamage: prevHp - this.hp, justDied };
  }

  public update(dt: number): void {
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    }
  }

  public reset(armor = this.maxArmor): void {
    this.hp = this.maxHp;
    this.armor = armor;
    this.isDead = false;
    this.ragdollTriggered = false;
    this.hitFlashTimer = 0;
    this.deathImpulseX = 0;
    this.deathImpulseZ = 0;
  }
}
