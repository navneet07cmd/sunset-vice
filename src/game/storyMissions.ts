import type { Vec2 } from './types';

export type MissionStepKind =
  | 'enter_vehicle'
  | 'reach_point'
  | 'hijack_vehicle'
  | 'eliminate_targets'
  | 'clear_wanted';

export interface MissionTargetSpawn {
  x: number;
  z: number;
  isBoss?: boolean;
  label: string;
}

export interface MissionVehicleSpawn {
  x: number;
  z: number;
  yaw: number;
  variant: 'sports' | 'muscle' | 'sedan';
  color: number;
  label: string;
}

export interface MissionStepDef {
  kind: MissionStepKind;
  objective: string;
  dialogue: string;
  targetPos?: Vec2;
  radius?: number;
  timeLimitSec?: number; // Timed mission countdown (e.g. Ghat Timed Sprint)
  spawnTargets?: MissionTargetSpawn[];
  spawnVehicle?: MissionVehicleSpawn;
  requireTargetVehicle?: boolean;
  minWantedStars?: number;
}

export interface StoryMissionDef {
  id: string;
  chapter: number;
  missionTypeLabel: string;
  title: string;
  reward: number;
  refillArmor?: boolean;
  steps: MissionStepDef[];
}

export interface MissionHudState {
  active: boolean;
  campaignComplete: boolean;
  chapter: number;
  totalChapters: number;
  missionTypeLabel: string;
  title: string;
  objective: string;
  dialogue: string;
  distanceMeters: number | null;
  progressText: string | null;
  timeRemainingSec: number | null;
  targetPos: Vec2 | null;
  bannerTitle: string | null;
  bannerSubtitle: string | null;
}

export interface MissionEvalInput {
  dt: number;
  playerX: number;
  playerZ: number;
  isDriving: boolean;
  isDrivingMissionVehicle: boolean;
  missionVehiclePos: Vec2 | null;
  wantedStars: number;
  activeMissionTargetsRemaining: number;
}

export interface MissionEvalResult {
  stepChanged: boolean;
  missionCompleted: boolean;
  campaignCompleted: boolean;
  timedOutReset: boolean;
  rewardEarned: number;
  refillArmor: boolean;
  spawnTargets: MissionTargetSpawn[] | null;
  spawnVehicle: MissionVehicleSpawn | null;
  enforceMinWantedStars: number | null;
}

export const STORY_MISSIONS: StoryMissionDef[] = [
  {
    id: 'marine_drive_pickup',
    chapter: 1,
    missionTypeLabel: 'PICKUP',
    title: 'MARINE DRIVE PICKUP',
    reward: 1000,
    steps: [
      {
        kind: 'enter_vehicle',
        objective: 'Enter the gold Datsun 240K GT [F]',
        dialogue:
          'Meera: Welcome back to JP Ganga Path, {PLAYER}. Hop in your ride—Vikram Rai’s crew is moving fast.',
        targetPos: { x: -6.8, z: 29.4 },
        radius: 6,
      },
      {
        kind: 'reach_point',
        objective: 'Drive to Bihar Motors',
        dialogue:
          'Meera: Head north up the boulevard to Bihar Motors. My contact left Rai’s route ledger there.',
        targetPos: { x: -24, z: -4 },
        radius: 10,
      },
    ],
  },
  {
    id: 'ghat_timed_sprint',
    chapter: 2,
    missionTypeLabel: 'TIMED RACE',
    title: 'GHAT EXPRESS SPRINT',
    reward: 1800,
    steps: [
      {
        kind: 'reach_point',
        objective: 'Race to Digha Ghat Junction',
        dialogue:
          'Meera: Clock is ticking! Hit all 3 JP Ganga Path checkpoints before Rai’s riverboat leaves!',
        targetPos: { x: -48, z: 72 },
        radius: 11,
        timeLimitSec: 50,
      },
      {
        kind: 'reach_point',
        objective: 'Boost past Ganga Heritage',
        dialogue:
          'Meera: Full throttle east along Ganga Riverfront—stay ahead of the clock!',
        targetPos: { x: 0, z: 72 },
        radius: 11,
      },
      {
        kind: 'reach_point',
        objective: 'Cross Ganga View Finish Line',
        dialogue:
          'Meera: Final stretch—clear the Ganga View Pier finish checkpoint!',
        targetPos: { x: 64, z: 72 },
        radius: 11,
      },
    ],
  },
  {
    id: 'syndicate_courier_hijack',
    chapter: 3,
    missionTypeLabel: 'HIJACK',
    title: 'SYNDICATE COURIER',
    reward: 2200,
    steps: [
      {
        kind: 'hijack_vehicle',
        objective: 'Hijack the Syndicate Sabre Turbo [F]',
        dialogue:
          'Meera: Rai’s courier is parked near Patna Arcade. Pull the driver out and take his Sabre Turbo!',
        targetPos: { x: -48, z: -24 },
        spawnVehicle: {
          x: -48,
          z: -24,
          yaw: Math.PI / 2,
          variant: 'muscle',
          color: 0x181c24,
          label: 'Syndicate Sabre Turbo',
        },
      },
      {
        kind: 'reach_point',
        objective: 'Deliver Sabre Turbo to Digha Ghat Club',
        dialogue:
          'Meera: Nice hijack! Bring that car straight to our safehouse outside Digha Ghat Club.',
        targetPos: { x: -44, z: 24 },
        radius: 11,
        requireTargetVehicle: true,
      },
    ],
  },
  {
    id: 'patna_chai_ambush',
    chapter: 4,
    missionTypeLabel: 'COMBAT',
    title: 'PATNA CHAI AMBUSH',
    reward: 2600,
    refillArmor: true,
    steps: [
      {
        kind: 'reach_point',
        objective: 'Approach Patna Chai Co.',
        dialogue:
          'Meera: Careful, {PLAYER}—Rai’s enforcers traced your signal to Patna Chai Co. Ready your weapon.',
        targetPos: { x: 26, z: 6 },
        radius: 15,
      },
      {
        kind: 'eliminate_targets',
        objective: 'Eliminate Syndicate Enforcers',
        dialogue:
          'Meera: Ambush! Take out all three syndicate guards guarding the plaza.',
        targetPos: { x: 34, z: 6 },
        spawnTargets: [
          { x: 33, z: 12, label: 'Syndicate Enforcer' },
          { x: 36, z: 1, label: 'Syndicate Enforcer' },
          { x: 31, z: -3, label: 'Syndicate Enforcer' },
        ],
      },
    ],
  },
  {
    id: 'lose_patna_heat',
    chapter: 5,
    missionTypeLabel: 'PURSUIT',
    title: 'LOSE THE PATNA HEAT',
    reward: 3200,
    steps: [
      {
        kind: 'clear_wanted',
        objective: 'Evade police & clear Wanted Level',
        dialogue:
          'Meera: Dispatch just flagged your plates! Break line-of-sight behind buildings until the stars clear.',
        minWantedStars: 2,
      },
    ],
  },
  {
    id: 'sunset_over_ganga',
    chapter: 6,
    missionTypeLabel: 'FINALE',
    title: 'SUNSET OVER GANGA',
    reward: 5000,
    refillArmor: true,
    steps: [
      {
        kind: 'reach_point',
        objective: 'Confront Vikram Rai at Hotel Ganga',
        dialogue:
          'Meera: This ends tonight. Vikram Rai and his heavy guard are holed up outside Hotel Ganga.',
        targetPos: { x: -5, z: -24 },
        radius: 16,
      },
      {
        kind: 'eliminate_targets',
        objective: 'Defeat Vikram Rai & Syndicate Crew',
        dialogue:
          'Vikram Rai: You should’ve stayed off JP Ganga Path, {PLAYER}! Boys, finish him!',
        targetPos: { x: -5, z: -34 },
        spawnTargets: [
          { x: -5, z: -34, isBoss: true, label: 'Vikram Rai' },
          { x: -13, z: -32, label: 'Heavy Guard' },
          { x: 3, z: -32, label: 'Heavy Guard' },
          { x: -5, z: -28, label: 'Syndicate Gunman' },
        ],
      },
      {
        kind: 'reach_point',
        objective: 'Return to JP Ganga Plaza',
        dialogue:
          'Meera: Rai is down! Meet me at JP Ganga Plaza—Patna’s riverfront is finally free.',
        targetPos: { x: 0, z: 18 },
        radius: 10,
      },
    ],
  },
];

export class StoryMissionManager {
  public missionIndex = 0;
  public stepIndex = 0;
  public campaignComplete = false;
  public bannerTitle: string | null = null;
  public bannerSubtitle: string | null = null;
  public bannerTimer = 0;
  public timerActive = false;
  public timeRemainingSec = 0;
  private stepInitialized = false;
  private stepTargetsTotal = 0;

  public reset(): void {
    this.missionIndex = 0;
    this.stepIndex = 0;
    this.campaignComplete = false;
    this.bannerTitle = 'CHAPTER 1 · MARINE DRIVE PICKUP';
    this.bannerSubtitle = 'JP GANGA PATH STORY';
    this.bannerTimer = 3.2;
    this.timerActive = false;
    this.timeRemainingSec = 0;
    this.stepInitialized = false;
    this.stepTargetsTotal = 0;
  }

  public getCurrentMission(): StoryMissionDef | null {
    if (this.campaignComplete) return null;
    return STORY_MISSIONS[this.missionIndex] ?? null;
  }

  public getCurrentStep(): MissionStepDef | null {
    const mission = this.getCurrentMission();
    if (!mission) return null;
    return mission.steps[this.stepIndex] ?? null;
  }

  public update(input: MissionEvalInput): MissionEvalResult {
    const result: MissionEvalResult = {
      stepChanged: false,
      missionCompleted: false,
      campaignCompleted: false,
      timedOutReset: false,
      rewardEarned: 0,
      refillArmor: false,
      spawnTargets: null,
      spawnVehicle: null,
      enforceMinWantedStars: null,
    };

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - input.dt);
      if (this.bannerTimer <= 0) {
        this.bannerTitle = null;
        this.bannerSubtitle = null;
      }
    }

    if (this.campaignComplete) return result;
    const mission = this.getCurrentMission();
    const step = this.getCurrentStep();
    if (!mission || !step) return result;

    // Trigger one-time step entry hooks (enemy spawns, target vehicles, timed race clock, wanted stars)
    if (!this.stepInitialized) {
      this.stepInitialized = true;
      if (step.timeLimitSec && step.timeLimitSec > 0) {
        this.timerActive = true;
        this.timeRemainingSec = step.timeLimitSec;
      }
      if (step.spawnTargets && step.spawnTargets.length > 0) {
        this.stepTargetsTotal = step.spawnTargets.length;
        result.spawnTargets = step.spawnTargets;
      } else {
        this.stepTargetsTotal = 0;
      }
      if (step.spawnVehicle) {
        result.spawnVehicle = step.spawnVehicle;
      }
      if (step.minWantedStars && input.wantedStars < step.minWantedStars) {
        result.enforceMinWantedStars = step.minWantedStars;
        return result;
      }
    }

    // Handle active timed mission countdown
    if (this.timerActive) {
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - input.dt);
      if (this.timeRemainingSec <= 0) {
        this.stepIndex = 0;
        this.stepInitialized = false;
        this.timerActive = false;
        this.bannerTitle = 'TIME UP — RETRY SPRINT';
        this.bannerSubtitle = 'HIT ALL 3 CHECKPOINTS BEFORE THE CLOCK EXPIRES';
        this.bannerTimer = 3.2;
        result.timedOutReset = true;
        result.stepChanged = true;
        return result;
      }
    }

    let stepComplete = false;
    switch (step.kind) {
      case 'enter_vehicle':
        stepComplete = input.isDriving;
        break;
      case 'hijack_vehicle':
        stepComplete = input.isDrivingMissionVehicle;
        break;
      case 'reach_point': {
        if (step.targetPos && (!step.requireTargetVehicle || input.isDrivingMissionVehicle)) {
          const dist = Math.hypot(
            input.playerX - step.targetPos.x,
            input.playerZ - step.targetPos.z,
          );
          stepComplete = dist <= (step.radius ?? 10);
        }
        break;
      }
      case 'eliminate_targets':
        stepComplete =
          !result.spawnTargets &&
          this.stepTargetsTotal > 0 &&
          input.activeMissionTargetsRemaining === 0;
        break;
      case 'clear_wanted':
        stepComplete = input.wantedStars === 0;
        break;
    }

    if (!stepComplete) return result;

    // Advance step or complete current mission
    result.stepChanged = true;
    this.stepInitialized = false;
    this.stepIndex++;

    if (this.stepIndex >= mission.steps.length) {
      this.timerActive = false;
      this.timeRemainingSec = 0;
      result.missionCompleted = true;
      result.rewardEarned = mission.reward;
      result.refillArmor = Boolean(mission.refillArmor);
      this.missionIndex++;
      this.stepIndex = 0;

      if (this.missionIndex >= STORY_MISSIONS.length) {
        this.campaignComplete = true;
        result.campaignCompleted = true;
        this.bannerTitle = 'STORY COMPLETE!';
        this.bannerSubtitle = `KING OF JP GANGA PATH · +$${mission.reward.toLocaleString()}`;
        this.bannerTimer = 5.5;
      } else {
        const nextM = STORY_MISSIONS[this.missionIndex];
        this.bannerTitle = 'MISSION PASSED!';
        this.bannerSubtitle = `${mission.title} · +$${mission.reward.toLocaleString()} · NEXT: ${nextM.title}`;
        this.bannerTimer = 4.2;
      }
    }

    return result;
  }

  public getHudState(
    playerX: number,
    playerZ: number,
    activeMissionTargetsRemaining: number,
    missionVehiclePos: Vec2 | null = null,
    isDrivingMissionVehicle = false,
  ): MissionHudState {
    if (this.campaignComplete) {
      return {
        active: false,
        campaignComplete: true,
        chapter: STORY_MISSIONS.length,
        totalChapters: STORY_MISSIONS.length,
        missionTypeLabel: 'COMPLETE',
        title: 'FREE ROAM · PATNA',
        objective: 'All 6 story missions completed',
        dialogue: 'Meera: JP Ganga Path is yours, {PLAYER}. Enjoy the riverfront!',
        distanceMeters: null,
        progressText: '6/6',
        timeRemainingSec: null,
        targetPos: null,
        bannerTitle: this.bannerTitle,
        bannerSubtitle: this.bannerSubtitle,
      };
    }

    const mission = this.getCurrentMission()!;
    const step = this.getCurrentStep()!;

    // If step requires hijacking/driving the mission vehicle and player isn't inside yet, point to the vehicle!
    let targetPos: Vec2 | null = step.targetPos ?? null;
    let objectiveText = step.objective;
    if (step.kind === 'hijack_vehicle' && missionVehiclePos) {
      targetPos = missionVehiclePos;
    } else if (step.requireTargetVehicle && !isDrivingMissionVehicle && missionVehiclePos) {
      targetPos = missionVehiclePos;
      objectiveText = 'Get back in the Syndicate Sabre Turbo [F]';
    }

    const distanceMeters = targetPos
      ? Math.round(Math.hypot(playerX - targetPos.x, playerZ - targetPos.z))
      : null;

    let progressText: string | null = null;
    if (step.kind === 'eliminate_targets' && this.stepTargetsTotal > 0) {
      const done = Math.max(0, this.stepTargetsTotal - activeMissionTargetsRemaining);
      progressText = `${done}/${this.stepTargetsTotal}`;
    } else if (mission.steps.length > 1) {
      progressText = `STEP ${this.stepIndex + 1}/${mission.steps.length}`;
    }

    return {
      active: true,
      campaignComplete: false,
      chapter: mission.chapter,
      totalChapters: STORY_MISSIONS.length,
      missionTypeLabel: mission.missionTypeLabel,
      title: mission.title,
      objective: objectiveText,
      dialogue: step.dialogue,
      distanceMeters,
      progressText,
      timeRemainingSec: this.timerActive ? Math.ceil(this.timeRemainingSec) : null,
      targetPos,
      bannerTitle: this.bannerTitle,
      bannerSubtitle: this.bannerSubtitle,
    };
  }
}
