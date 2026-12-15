import test from 'node:test';
import assert from 'node:assert/strict';
import { STORY_MISSIONS, StoryMissionManager } from './storyMissions';

test('StoryMissionManager progresses cleanly through all 5 Patna story missions and awards cash', () => {
  const sm = new StoryMissionManager();
  sm.reset();

  assert.equal(sm.missionIndex, 0);
  assert.equal(sm.campaignComplete, false);
  assert.equal(STORY_MISSIONS.length, 5);

  // Mission 1: Enter vehicle -> Drive to Bihar Motors
  let res = sm.update({
    dt: 0.1,
    playerX: -10,
    playerZ: 32,
    isDriving: false,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.stepChanged, false);

  res = sm.update({
    dt: 0.1,
    playerX: -6.8,
    playerZ: 29.4,
    isDriving: true,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.stepChanged, true);
  assert.equal(sm.stepIndex, 1);

  res = sm.update({
    dt: 0.1,
    playerX: -24,
    playerZ: -4,
    isDriving: true,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.missionCompleted, true);
  assert.equal(res.rewardEarned, 1000);
  assert.equal(sm.missionIndex, 1);
  assert.equal(sm.bannerTitle, 'MISSION PASSED!');

  // Mission 2: 3 Riverfront Checkpoints
  const m2Coords = [
    { x: -48, z: 72 },
    { x: 0, z: 72 },
    { x: 64, z: 72 },
  ];
  for (let i = 0; i < m2Coords.length; i++) {
    res = sm.update({
      dt: 0.1,
      playerX: m2Coords[i].x,
      playerZ: m2Coords[i].z,
      isDriving: true,
      wantedStars: 0,
      activeMissionTargetsRemaining: 0,
    });
    assert.equal(res.stepChanged, true);
  }
  assert.equal(res.missionCompleted, true);
  assert.equal(res.rewardEarned, 1500);
  assert.equal(sm.missionIndex, 2);

  // Mission 3: Reach Patna Chai Co. -> spawn 3 Syndicate Enforcers -> eliminate all 3
  res = sm.update({
    dt: 0.1,
    playerX: 26,
    playerZ: 6,
    isDriving: false,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.stepChanged, true);

  // First tick on eliminate_targets triggers spawnTargets
  res = sm.update({
    dt: 0.1,
    playerX: 26,
    playerZ: 6,
    isDriving: false,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.spawnTargets?.length, 3);
  assert.equal(res.missionCompleted, false);

  // While 1 target alive -> not complete
  res = sm.update({
    dt: 0.1,
    playerX: 28,
    playerZ: 6,
    isDriving: false,
    wantedStars: 0,
    activeMissionTargetsRemaining: 1,
  });
  assert.equal(res.missionCompleted, false);
  assert.equal(sm.getHudState(28, 6, 1).progressText, '2/3');

  // All 3 eliminated -> completes Mission 3 & refills armor
  res = sm.update({
    dt: 0.1,
    playerX: 28,
    playerZ: 6,
    isDriving: false,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.missionCompleted, true);
  assert.equal(res.refillArmor, true);
  assert.equal(sm.missionIndex, 3);

  // Mission 4: Lose the Patna Heat (enforces 2 stars on entry, completes when stars == 0)
  res = sm.update({
    dt: 0.1,
    playerX: 28,
    playerZ: 6,
    isDriving: true,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.enforceMinWantedStars, 2);
  assert.equal(res.missionCompleted, false);

  res = sm.update({
    dt: 0.1,
    playerX: 28,
    playerZ: 6,
    isDriving: true,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.missionCompleted, true);
  assert.equal(sm.missionIndex, 4);

  // Mission 5: Reach Hotel Ganga -> defeat Vikram Rai + 3 guards -> Return to JP Ganga Plaza
  sm.update({ dt: 0.1, playerX: -5, playerZ: -24, isDriving: false, wantedStars: 0, activeMissionTargetsRemaining: 0 });
  const bossSpawn = sm.update({ dt: 0.1, playerX: -5, playerZ: -24, isDriving: false, wantedStars: 0, activeMissionTargetsRemaining: 0 });
  assert.equal(bossSpawn.spawnTargets?.length, 4);
  assert.equal(bossSpawn.spawnTargets?.[0].isBoss, true);

  sm.update({ dt: 0.1, playerX: -5, playerZ: -30, isDriving: false, wantedStars: 0, activeMissionTargetsRemaining: 0 });
  const finale = sm.update({ dt: 0.1, playerX: 0, playerZ: 18, isDriving: false, wantedStars: 0, activeMissionTargetsRemaining: 0 });
  assert.equal(finale.missionCompleted, true);
  assert.equal(finale.campaignCompleted, true);
  assert.equal(finale.rewardEarned, 5000);
  assert.equal(sm.campaignComplete, true);
  assert.equal(sm.bannerTitle, 'STORY COMPLETE!');
});
