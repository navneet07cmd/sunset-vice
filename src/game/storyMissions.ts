import type { Vec2 } from './types';

export type MissionStepKind =
  | 'enter_vehicle'
  | 'reach_point'
  | 'eliminate_targets'
  | 'clear_wanted';

export interface MissionTargetSpawn {
  x: number;
  z: number;
  isBoss?: boolean;
  label: string;
}

export interface MissionStepDef {
  kind: MissionStepKind;
  objective: string;
  dialogue: string;
  targetPos?: Vec2;
  radius?: number;
  spawnTargets?: MissionTargetSpawn[];
  minWantedStars?: number;
}

export interface StoryMissionDef {
  id: string;
  chapter: number;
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
  title: string;
  objective: string;
  dialogue: string;
  distanceMeters: number | null;
  progressText: string | null;
  targetPos: Vec2 | null;
  bannerTitle: string | null;
  bannerSubtitle: string | null;
}

export interface MissionEvalInput {
  dt: number;
  playerX: number;
  playerZ: number;
  isDriving: boolean;
  wantedStars: number;
  activeMissionTargetsRemaining: number;
}

export interface MissionEvalResult {
  stepChanged: boolean;
  missionCompleted: boolean;
  campaignCompleted: boolean;
  rewardEarned: number;
  refillArmor: boolean;
  spawnTargets: MissionTargetSpawn[] | null;
  enforceMinWantedStars: number | null;
}

export const STORY_MISSIONS: StoryMissionDef[] = [
  {
    id: 'marine_drive_pickup',
    chapter: 1,
    title: 'MARINE DRIVE PICKUP',
    reward: 1000,
    steps: [
      {
        kind: 'enter_vehicle',
        objective: 'Enter the red Vice Turismo GT [F]',
        dialogue:
          'Meera: Welcome back to JP Ganga Path, Kabir. Hop in your ride—Vikram Rai’s crew is moving fast.',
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
    id: 'ghat_express_run',
    chapter: 2,
    title: 'GHAT EXPRESS RUN',
    reward: 1500,
    steps: [
      {
        kind: 'reach_point',
        objective: 'Intercept Digha Ghat Junction',
        dialogue:
          'Meera: Got the ledger! Rai’s convoy is racing along JP Ganga Path—cut them off at Digha Ghat.',
        targetPos: { x: -48, z: 72 },
        radius: 11,
      },
      {
        kind: 'reach_point',
        objective: 'Race past Ganga Heritage Promenade',
        dialogue:
          'Meera: Keep pushing east down JP Ganga Path! Stay on their bumper past Ganga Heritage.',
        targetPos: { x: 0, z: 72 },
        radius: 11,
      },
      {
        kind: 'reach_point',
        objective: 'Seize the Drop at Ganga View Pier',
        dialogue:
          'Meera: Almost there—hit the Ganga View Pier checkpoint before the riverboat departs!',
        targetPos: { x: 64, z: 72 },
        radius: 11,
      },
    ],
  },
  {
    id: 'patna_chai_ambush',
    chapter: 3,
    title: 'PATNA CHAI AMBUSH',
    reward: 2500,
    refillArmor: true,
    steps: [
      {
        kind: 'reach_point',
        objective: 'Approach Patna Chai Co.',
        dialogue:
          'Meera: Careful, Kabir—Rai’s enforcers traced your signal to Patna Chai Co. Ready your weapon.',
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
    chapter: 4,
    title: 'LOSE THE PATNA HEAT',
    reward: 3000,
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
    chapter: 5,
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
          'Vikram Rai: You should’ve stayed off JP Ganga Path, Kabir! Boys, finish him!',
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
  private stepInitialized = false;
  private stepTargetsTotal = 0;

  public reset(): void {
    this.missionIndex = 0;
    this.stepIndex = 0;
    this.campaignComplete = false;
    this.bannerTitle = 'CHAPTER 1 · MARINE DRIVE PICKUP';
    this.bannerSubtitle = 'JP GANGA PATH STORY';
    this.bannerTimer = 3.2;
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
      rewardEarned: 0,
      refillArmor: false,
      spawnTargets: null,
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

    // Trigger one-time step entry hooks (enemy spawns, minimum wanted level)
    if (!this.stepInitialized) {
      this.stepInitialized = true;
      if (step.spawnTargets && step.spawnTargets.length > 0) {
        this.stepTargetsTotal = step.spawnTargets.length;
        result.spawnTargets = step.spawnTargets;
      } else {
        this.stepTargetsTotal = 0;
      }
      if (step.minWantedStars && input.wantedStars < step.minWantedStars) {
        result.enforceMinWantedStars = step.minWantedStars;
        return result; // Wait until next tick so wanted stars apply before checking clear_wanted
      }
    }

    let stepComplete = false;
    switch (step.kind) {
      case 'enter_vehicle':
        stepComplete = input.isDriving;
        break;
      case 'reach_point': {
        if (step.targetPos) {
          const dist = Math.hypot(
            input.playerX - step.targetPos.x,
            input.playerZ - step.targetPos.z,
          );
          stepComplete = dist <= (step.radius ?? 10);
        }
        break;
      }
      case 'eliminate_targets':
        // Ensure targets have spawned before marking eliminated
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
  ): MissionHudState {
    if (this.campaignComplete) {
      return {
        active: false,
        campaignComplete: true,
        chapter: STORY_MISSIONS.length,
        totalChapters: STORY_MISSIONS.length,
        title: 'FREE ROAM · PATNA',
        objective: 'All 5 story missions completed',
        dialogue: 'Meera: JP Ganga Path is yours, Kabir. Enjoy the riverfront!',
        distanceMeters: null,
        progressText: '5/5',
        targetPos: null,
        bannerTitle: this.bannerTitle,
        bannerSubtitle: this.bannerSubtitle,
      };
    }

    const mission = this.getCurrentMission()!;
    const step = this.getCurrentStep()!;
    const targetPos = step.targetPos ?? null;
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
      title: mission.title,
      objective: step.objective,
      dialogue: step.dialogue,
      distanceMeters,
      progressText,
      targetPos,
      bannerTitle: this.bannerTitle,
      bannerSubtitle: this.bannerSubtitle,
    };
  }
}
