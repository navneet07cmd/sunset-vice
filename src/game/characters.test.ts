import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_CHARACTERS,
  CROWD_CHARACTERS,
  DIALOGUE_FULL_HEAR_DIST,
  DIALOGUE_MAX_HEAR_DIST,
  HERO_CHARACTER,
  computeDialogueVolume,
  findNearestTalkableNpc,
  pickBestSystemVoice,
  pickDialogueLine,
  resolveActorActorCollision,
  splitSpeechChunks,
} from './characters.ts';

test('Hero and all 21 diverse crowd characters have unique IDs, names, and dialogue lines', () => {
  assert.equal(HERO_CHARACTER.appearance.topStyle, 'trench_hoodie');
  assert.equal(HERO_CHARACTER.appearance.glasses, true);
  assert.equal(HERO_CHARACTER.appearance.fingerlessGloves, true);
  assert.equal(CROWD_CHARACTERS.length, 21);

  const ids = new Set([HERO_CHARACTER.id, ...CROWD_CHARACTERS.map((c) => c.id)]);
  assert.equal(ids.size, 22);

  for (const ch of [HERO_CHARACTER, ...CROWD_CHARACTERS]) {
    assert.ok(ch.name.length > 0);
    assert.ok(ch.lines.length >= 2, `${ch.id} should have at least 2 talk lines`);
    assert.ok(ch.bumpLines.length >= 1, `${ch.id} should have a bump reaction line`);
    assert.ok(ch.mass > 0.5 && ch.mass < 2.0);
  }
});

test('resolveActorActorCollision separates overlapping characters proportional to mass', () => {
  const noHit = resolveActorActorCollision(0, 0, 0.45, 2.0, 0, 0.45, 1, 1);
  assert.equal(noHit.collided, false);

  const equalMass = resolveActorActorCollision(0, 0, 0.5, 0.6, 0, 0.5, 1, 1);
  assert.equal(equalMass.collided, true);
  assert.ok(Math.abs(equalMass.overlap - 0.4) < 1e-6);
  assert.ok(Math.abs(equalMass.ax - -0.2) < 1e-6);
  assert.ok(Math.abs(equalMass.bx - 0.8) < 1e-6);

  // Heavy NPC barely moves compared to lighter actor
  const heavyVsLight = resolveActorActorCollision(0, 0, 0.5, 0.6, 0, 0.5, 1, 3);
  assert.ok(Math.abs(heavyVsLight.ax) > Math.abs(heavyVsLight.bx - 0.6));
});

test('findNearestTalkableNpc picks closest active calm NPC within talk range', () => {
  const npcs = [
    { id: 'far', x: 10, z: 0, canTalk: true },
    { id: 'fleeing', x: 1, z: 0, canTalk: false },
    { id: 'close', x: 2.5, z: 0.5, canTalk: true },
  ];
  const picked = findNearestTalkableNpc(0, 0, npcs, 4.2);
  assert.equal(picked?.id, 'close');

  const none = findNearestTalkableNpc(20, 20, npcs, 4.2);
  assert.equal(none, null);
});

test('pickDialogueLine cycles cleanly through talk and bump lines', () => {
  const npc = CROWD_CHARACTERS[0];
  const first = pickDialogueLine(npc, 0, 'talk');
  assert.equal(first.hud.speakerName, npc.name);
  assert.equal(first.hud.kind, 'talk');
  assert.equal(first.nextIndex, 1 % npc.lines.length);

  const bump = pickDialogueLine(npc, 0, 'bump');
  assert.equal(bump.hud.kind, 'bump');
  assert.equal(bump.hud.canAdvance, false);
  assert.ok(npc.bumpLines.includes(bump.text));
});

test('All 22 characters have distinct gendered voice profiles', () => {
  const males = ALL_CHARACTERS.filter((c) => c.gender === 'male');
  const females = ALL_CHARACTERS.filter((c) => c.gender === 'female');
  assert.ok(males.length >= 10);
  assert.ok(females.length >= 10);

  const signatures = new Set(
    ALL_CHARACTERS.map((c) => `${c.gender}:${c.voicePitch.toFixed(2)}:${c.voiceRate.toFixed(2)}`),
  );
  assert.equal(signatures.size, ALL_CHARACTERS.length);
});

test('computeDialogueVolume attenuates smoothly with distance and reaches zero at max hear distance', () => {
  assert.equal(computeDialogueVolume(0), 1);
  assert.equal(computeDialogueVolume(DIALOGUE_FULL_HEAR_DIST), 1);
  const midClose = computeDialogueVolume(7);
  const midFar = computeDialogueVolume(15);
  assert.ok(midClose < 1 && midClose > midFar);
  assert.ok(midFar > 0);
  assert.equal(computeDialogueVolume(DIALOGUE_MAX_HEAR_DIST), 0);
  assert.equal(computeDialogueVolume(DIALOGUE_MAX_HEAR_DIST + 10), 0);
});

test('pickBestSystemVoice separates female and male voices accurately', () => {
  const mockVoices = [
    { name: 'Daniel', lang: 'en-GB' },
    { name: 'Rishi', lang: 'en-IN' },
    { name: 'Samantha', lang: 'en-US' },
    { name: 'Veena', lang: 'en-IN' },
  ];
  const female = pickBestSystemVoice(mockVoices, 'female', 0);
  const male = pickBestSystemVoice(mockVoices, 'male', 0);
  assert.equal(female?.name, 'Veena');
  assert.equal(male?.name, 'Rishi');

  const femaleAlt = pickBestSystemVoice(mockVoices, 'female', 1);
  const maleAlt = pickBestSystemVoice(mockVoices, 'male', 1);
  assert.equal(femaleAlt?.name, 'Samantha');
  assert.equal(maleAlt?.name, 'Daniel');
});

test('splitSpeechChunks breaks multi-clause dialogue for live volume updates', () => {
  const chunks = splitSpeechChunks('Watch your step, friend! Engines love this road. Stay safe.');
  assert.deepEqual(chunks, [
    'Watch your step,',
    'friend!',
    'Engines love this road.',
    'Stay safe.',
  ]);
});

