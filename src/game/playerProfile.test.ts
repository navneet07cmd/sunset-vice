import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PLAYER_NAME,
  formatPlayerDialogue,
  sanitizePlayerName,
  validatePlayerNameInput,
} from './playerProfile.ts';

test('sanitizePlayerName trims, collapses spaces, strips control chars, and enforces max length', () => {
  assert.equal(sanitizePlayerName('   '), DEFAULT_PLAYER_NAME);
  assert.equal(sanitizePlayerName('  Navneet   Kumar  '), 'Navneet Kumar');
  assert.equal(sanitizePlayerName('Riya\u0007\nSharma'), 'Riya Sharma');
  assert.equal(sanitizePlayerName('A very long player name exceeding limit'), 'A very long player n');
});

test('validatePlayerNameInput rejects blank input and accepts valid names', () => {
  assert.equal(validatePlayerNameInput(''), 'Please enter your name before starting.');
  assert.equal(validatePlayerNameInput('   \n  '), 'Please enter your name before starting.');
  assert.equal(validatePlayerNameInput('Navneet'), null);
});

test('formatPlayerDialogue replaces every {PLAYER} placeholder cleanly', () => {
  assert.equal(
    formatPlayerDialogue('Welcome back, {PLAYER}. Nice ride, {PLAYER}!', 'Navneet'),
    'Welcome back, Navneet. Nice ride, Navneet!',
  );
  assert.equal(
    formatPlayerDialogue('Hey {PLAYER}!', '   '),
    `Hey ${DEFAULT_PLAYER_NAME}!`,
  );
});
