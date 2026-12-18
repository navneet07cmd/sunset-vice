export type WeatherKind = 'clear' | 'mist' | 'rain' | 'night';

export interface WeatherKey {
  id: 'dawn' | 'day' | 'dusk' | 'monsoon' | 'night';
  label: string;
  weather: WeatherKind;
  timeLabel: string;
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  zenithColor: number;
  midSkyColor: number;
  horizonColor: number;
  sunWarmColor: number;
  sunLightColor: number;
  sunIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  rainIntensity: number;
  wetness: number;
  lampIntensity: number;
}

export interface SampledWeatherState {
  phaseId: WeatherKey['id'];
  weatherLabel: string;
  weather: WeatherKind;
  timeLabel: string;
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  zenithColor: number;
  midSkyColor: number;
  horizonColor: number;
  sunWarmColor: number;
  sunLightColor: number;
  sunIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  rainIntensity: number;
  wetness: number;
  lampIntensity: number;
}

export const WEATHER_CYCLE_DURATION_SEC = 180; // Full 5-phase day/weather loop every 3 minutes

export const WEATHER_PHASES: WeatherKey[] = [
  {
    id: 'day',
    label: 'Sunny Day',
    weather: 'clear',
    timeLabel: '12:30 PM',
    sunElevationDeg: 52,
    sunAzimuthDeg: 148,
    zenithColor: 0x2462b3,
    midSkyColor: 0x6ea8e0,
    horizonColor: 0xd6e5f2,
    sunWarmColor: 0xfff3d8,
    sunLightColor: 0xfff7ea,
    sunIntensity: 2.65,
    hemiSkyColor: 0xb2daf8,
    hemiGroundColor: 0x736c62,
    hemiIntensity: 1.08,
    fogColor: 0xd2e1ee,
    fogDensity: 0.0012,
    rainIntensity: 0,
    wetness: 0,
    lampIntensity: 0.05,
  },
  {
    id: 'dusk',
    label: 'Golden Dusk',
    weather: 'clear',
    timeLabel: '06:15 PM',
    sunElevationDeg: 16,
    sunAzimuthDeg: 248,
    zenithColor: 0x3b3366,
    midSkyColor: 0xb56b7a,
    horizonColor: 0xf4a874,
    sunWarmColor: 0xffcf87,
    sunLightColor: 0xffbc78,
    sunIntensity: 2.25,
    hemiSkyColor: 0xf0a68e,
    hemiGroundColor: 0x453542,
    hemiIntensity: 0.85,
    fogColor: 0xd99c80,
    fogDensity: 0.0016,
    rainIntensity: 0,
    wetness: 0.1,
    lampIntensity: 0.55,
  },
  {
    id: 'night',
    label: 'Clear Night',
    weather: 'night',
    timeLabel: '10:45 PM',
    sunElevationDeg: 32,
    sunAzimuthDeg: 45,
    zenithColor: 0x090f24,
    midSkyColor: 0x152242,
    horizonColor: 0x28385e,
    sunWarmColor: 0x99b8eb,
    sunLightColor: 0x8eaee0,
    sunIntensity: 0.48,
    hemiSkyColor: 0x2c4068,
    hemiGroundColor: 0x161622,
    hemiIntensity: 0.30,
    fogColor: 0x152038,
    fogDensity: 0.00235,
    rainIntensity: 0,
    wetness: 0.12,
    lampIntensity: 1.0,
  },
  {
    id: 'dawn',
    label: 'Misty Dawn',
    weather: 'mist',
    timeLabel: '06:00 AM',
    sunElevationDeg: 14,
    sunAzimuthDeg: 95,
    zenithColor: 0x4a5e8f,
    midSkyColor: 0xbe9ab2,
    horizonColor: 0xf5d4be,
    sunWarmColor: 0xffe2be,
    sunLightColor: 0xffd5a6,
    sunIntensity: 1.65,
    hemiSkyColor: 0xe6c8cb,
    hemiGroundColor: 0x5c5356,
    hemiIntensity: 0.88,
    fogColor: 0xe4cbc0,
    fogDensity: 0.0031,
    rainIntensity: 0,
    wetness: 0.25,
    lampIntensity: 0.35,
  },
  {
    id: 'monsoon',
    label: 'Monsoon Rain',
    weather: 'rain',
    timeLabel: '03:20 PM',
    sunElevationDeg: 34,
    sunAzimuthDeg: 185,
    zenithColor: 0x2d3748,
    midSkyColor: 0x4e5c70,
    horizonColor: 0x7a8899,
    sunWarmColor: 0x9fb0c4,
    sunLightColor: 0xaab9c9,
    sunIntensity: 0.72,
    hemiSkyColor: 0x6b7f96,
    hemiGroundColor: 0x323942,
    hemiIntensity: 0.62,
    fogColor: 0x5c6b7c,
    fogDensity: 0.0033,
    rainIntensity: 1.0,
    wetness: 0.92,
    lampIntensity: 0.72,
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHex(hexA: number, hexB: number, t: number): number {
  const ar = (hexA >> 16) & 255;
  const ag = (hexA >> 8) & 255;
  const ab = hexA & 255;
  const br = (hexB >> 16) & 255;
  const bg = (hexB >> 8) & 255;
  const bb = hexB & 255;
  const r = Math.round(lerp(ar, br, t));
  const g = Math.round(lerp(ag, bg, t));
  const b = Math.round(lerp(ab, bb, t));
  return (r << 16) | (g << 8) | b;
}

function formatClockFromPhase(phaseProgress: number): string {
  // Map 0..5 across a full 24h cycle starting at 12:30 PM
  const startHours = 12.5;
  const totalHours = (startHours + (phaseProgress / WEATHER_PHASES.length) * 24) % 24;
  const h24 = Math.floor(totalHours);
  const mins = Math.floor((totalHours - h24) * 60);
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mins.toString().padStart(2, '0')} ${period}`;
}

export function sampleWeatherState(cycleSec: number): SampledWeatherState {
  const count = WEATHER_PHASES.length;
  const wrapped = ((cycleSec % WEATHER_CYCLE_DURATION_SEC) + WEATHER_CYCLE_DURATION_SEC) % WEATHER_CYCLE_DURATION_SEC;
  const phaseFloat = (wrapped / WEATHER_CYCLE_DURATION_SEC) * count;
  const idxA = Math.floor(phaseFloat) % count;
  const idxB = (idxA + 1) % count;
  const rawT = phaseFloat - Math.floor(phaseFloat);
  // Hold each weather state clearly for the first 45% of its segment, then smoothly transition
  const t = rawT < 0.45 ? 0 : Math.min(1, (rawT - 0.45) / 0.55);
  const smoothT = t * t * (3 - 2 * t);

  const a = WEATHER_PHASES[idxA];
  const b = WEATHER_PHASES[idxB];
  const dominant = smoothT < 0.5 ? a : b;

  return {
    phaseId: dominant.id,
    weatherLabel: dominant.label,
    weather: dominant.weather,
    timeLabel: formatClockFromPhase(phaseFloat),
    sunElevationDeg: lerp(a.sunElevationDeg, b.sunElevationDeg, smoothT),
    sunAzimuthDeg: lerp(a.sunAzimuthDeg, b.sunAzimuthDeg, smoothT),
    zenithColor: lerpHex(a.zenithColor, b.zenithColor, smoothT),
    midSkyColor: lerpHex(a.midSkyColor, b.midSkyColor, smoothT),
    horizonColor: lerpHex(a.horizonColor, b.horizonColor, smoothT),
    sunWarmColor: lerpHex(a.sunWarmColor, b.sunWarmColor, smoothT),
    sunLightColor: lerpHex(a.sunLightColor, b.sunLightColor, smoothT),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, smoothT),
    hemiSkyColor: lerpHex(a.hemiSkyColor, b.hemiSkyColor, smoothT),
    hemiGroundColor: lerpHex(a.hemiGroundColor, b.hemiGroundColor, smoothT),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, smoothT),
    fogColor: lerpHex(a.fogColor, b.fogColor, smoothT),
    fogDensity: lerp(a.fogDensity, b.fogDensity, smoothT),
    rainIntensity: lerp(a.rainIntensity, b.rainIntensity, smoothT),
    wetness: lerp(a.wetness, b.wetness, smoothT),
    lampIntensity: lerp(a.lampIntensity, b.lampIntensity, smoothT),
  };
}

export function getNextWeatherCycleTime(currentCycleSec: number): number {
  const seg = WEATHER_CYCLE_DURATION_SEC / WEATHER_PHASES.length;
  const wrapped = ((currentCycleSec % WEATHER_CYCLE_DURATION_SEC) + WEATHER_CYCLE_DURATION_SEC) % WEATHER_CYCLE_DURATION_SEC;
  const nextIdx = (Math.floor(wrapped / seg) + 1) % WEATHER_PHASES.length;
  return nextIdx * seg + 1;
}
