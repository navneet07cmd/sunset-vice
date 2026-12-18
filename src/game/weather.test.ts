import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WEATHER_CYCLE_DURATION_SEC,
  WEATHER_PHASES,
  getNextWeatherCycleTime,
  sampleWeatherState,
} from './weather.ts';

test('Weather cycle covers all 5 phases with smooth lighting, clock, and rain transitions', () => {
  assert.equal(WEATHER_PHASES.length, 5);
  const seen = new Set<string>();
  const seg = WEATHER_CYCLE_DURATION_SEC / WEATHER_PHASES.length;

  for (let i = 0; i < WEATHER_PHASES.length; i++) {
    const state = sampleWeatherState(i * seg + 2);
    seen.add(state.phaseId);
    assert.ok(state.weatherLabel.length > 0);
    assert.match(state.timeLabel, /^\d{1,2}:\d{2}\s(AM|PM)$/);
    assert.ok(state.fogDensity > 0);
    assert.ok(state.sunIntensity > 0);
    if (state.phaseId === 'monsoon') {
      assert.equal(state.weather, 'rain');
      assert.ok(state.rainIntensity > 0.8);
    } else {
      assert.equal(state.rainIntensity, 0);
    }
  }

  assert.equal(seen.size, 5, 'Should visit day, dusk, night, dawn, and monsoon');
});

test('getNextWeatherCycleTime steps cleanly around the full cycle loop', () => {
  let t = 4;
  const visited: string[] = [];
  for (let i = 0; i < WEATHER_PHASES.length; i++) {
    visited.push(sampleWeatherState(t).phaseId);
    t = getNextWeatherCycleTime(t);
  }
  assert.deepEqual(visited, ['day', 'dusk', 'night', 'dawn', 'monsoon']);
  assert.equal(sampleWeatherState(t).phaseId, 'day');
});
