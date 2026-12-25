import * as THREE from 'three';
import {
  ACTOR_POOL_CULL_DISTANCE_M,
  PED_FLEE_SPEED_MPS,
  computeTrafficTargetSpeed,
  evaluateActorPoolState,
  evaluatePedestrianThreat,
  forwardBoxTraceObstacles,
  isOverlappingRedLightTrigger,
  pickRandomReachableSidewalkPoint,
  sampleClosedSpline,
  stepSmoothSpeed,
  type ObstacleBoxCandidate,
} from '../cityAiSystems';
import {
  AIRPORT_PARKING_BAYS,
  AIRPORT_RUNWAY_MAX_X,
  AIRPORT_RUNWAY_MIN_X,
  AIRPORT_RUNWAY_Z,
  AIRPORT_TAXIWAY_Z,
  AIRPORT_TERMINAL_POS,
  CITY_BUILDINGS,
  DIGHA_AIIMS_ELEVATED_HALF_W,
  DIGHA_AIIMS_ELEVATED_X,
  DIGHA_AIIMS_ELEVATED_Z_MAX,
  DIGHA_AIIMS_ELEVATED_Z_MIN,
  EXPRESSWAY_Z,
  getElevatedRoadY,
  INTERSECTIONS,
  JP_GANGA_ROAD_SPLINES,
  MARKET_CENTER,
  MARKET_PED_LOOPS,
  MARKET_STALLS,
  OCEAN_START_Z,
  RAIL_CROSSING_XS,
  RAILWAY_Z,
  RIVER_END_Z,
  SIDEWALK_LOOPS,
  STATION_X,
  TRAFFIC_LIGHT_TRIGGER_BOXES,
  WORLD_DISTRICTS,
  createTrafficLightController,
  getLightColorForAxis,
  groundHeightAt,
  hasLineOfSight,
  isInsideTunnel,
  resolveCircleBuildings,
  stepTrafficLights,
} from '../cityLayout';
import {
  MARKET_ITEM_EFFECTS,
  TRAIN_HALF_LENGTH,
  TRAIN_HALF_WIDTH,
  computeCrossingGateClosure,
  createAircraftState,
  createRiverBoats,
  createTrainState,
  findNearestInteractiveMarketStall,
  resolveCircleAircraftCollision,
  resolveCircleShipCollision,
  stepAircraftState,
  stepRiverBoats,
  stepTrainState,
  type AircraftState,
  type RiverBoatState,
  type TrainState,
} from '../worldSystems';
import type { WorldLandmarkArtifacts } from './worldAssets';
import type {
  GamePhase,
  GamePlayMode,
  HudSnapshot,
  MinimapBlip,
  PedState,
  PlayerMode,
  PoliceArchetype,
  PoliceState,
  RunSummary,
  WeaponId,
} from '../types';
import {
  VEHICLE_SPECS,
  computeLeftDoorExitPosition,
  computeVehicleHijackExitPosition,
  createVehicleBody,
  getVehicleGearLabel,
  resolveVehicleHullBuildings,
  resolveVehiclePairCollision,
  stepVehiclePhysics,
  type VehicleBodyState,
  type VehicleSpec,
} from '../vehiclePhysics';
import { WantedManager, isPositionOutOfCameraView } from '../wantedManager';
import {
  HealthComponent,
  MELEE_PUNCH_MIN_DOT,
  MELEE_PUNCH_RANGE,
  MUZZLE_LOCAL_OFFSETS,
  WEAPON_ORDER,
  WeaponSystem,
} from '../weapons';
import {
  clearMobileEdgeTriggers,
  createEmptyMobileInput,
  mergeDrivingInputs,
  resetMobileInput,
  type MobileInputState,
} from '../mobileInput';
import { SoundEngine } from './audio';
import { buildCityEnvironment } from './cityBuilder';
import {
  DEFAULT_PLAYER_NAME,
  formatPlayerDialogue,
  loadSavedPlayerName,
  sanitizePlayerName,
  savePlayerName,
} from '../playerProfile';
import {
  CROWD_CHARACTERS,
  DIALOGUE_MAX_HEAR_DIST,
  HERO_CHARACTER,
  MARKET_CHARACTERS,
  computeDialogueVolume,
  findNearestTalkableNpc,
  pickBestSystemVoice,
  pickDialogueLine,
  resolveActorActorCollision,
  splitSpeechChunks,
  type CharacterArchetype,
  type DialogueHudState,
} from '../characters';
import {
  getNextWeatherCycleTime,
  sampleWeatherState,
  type SampledWeatherState,
} from '../weather';
import {
  applyHumanoidStumble,
  createHumanoidRig,
  createVehicleRig,
  updateHumanoidPose,
  type HumanoidPalette,
  type HumanoidRig,
  type TrafficLightRig,
  type VehicleRig,
} from './models';
import { ParticlePool } from './particles';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures';
import {
  StoryMissionManager,
  type MissionTargetSpawn,
  type MissionVehicleSpawn,
} from '../storyMissions';

interface VehicleEntity {
  id: string;
  variant: 'sports' | 'muscle' | 'sedan' | 'police';
  spec: VehicleSpec;
  body: VehicleBodyState;
  rig: VehicleRig;
  isPlayerOccupied: boolean;
  isAiTraffic: boolean;
  isPoliceCruiser: boolean;
  hasDriver: boolean;
  driverKind: 'civilian' | 'officer' | 'syndicate';
  driverPaletteIdx: number;
  isMissionVehicle: boolean;
  knockbackTimer: number;
  // Closed-Loop Road Spline Traffic AI state (BP_TrafficCar + BP_RoadSpline)
  splineIdx: number;
  splineDistance: number;
  currentSpeed: number;
  cruiseSpeed: number;
  braking: boolean;
  pooledCulled: boolean;
  sirenPhase: number;
  deployedOfficer: boolean;
}

interface PedestrianEntity {
  id: string;
  archetype: CharacterArchetype;
  rig: HumanoidRig;
  health: HealthComponent;
  state: PedState;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkPhase: number;
  loopIdx: number;
  customLoop?: { x: number; z: number }[];
  targetX: number;
  targetZ: number;
  idleTimer: number;
  fleeTimer: number;
  fleeOriginX: number;
  fleeOriginZ: number;
  respawnTimer: number;
  pooledCulled: boolean;
  lineIndex: number;
  talkTimer: number;
  talkPhase: number;
  bumpCooldown: number;
}

interface PoliceEntity {
  id: string;
  archetype: PoliceArchetype;
  rig: HumanoidRig;
  health: HealthComponent;
  state: PoliceState;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkPhase: number;
  flankSide: number;
  windupTimer: number;
  fireCooldown: number;
  hasAttackToken: boolean;
  deadCleanupTimer: number;
}

interface MissionEnemyEntity {
  id: string;
  label: string;
  isBoss: boolean;
  rig: HumanoidRig;
  markerMesh: THREE.Mesh;
  health: HealthComponent;
  x: number;
  z: number;
  yaw: number;
  walkPhase: number;
  fireCooldown: number;
  deadCleanupTimer: number;
}

const BEST_SCORE_KEY = 'sunset_vice_best_score';
const MAX_ATTACK_TOKENS = 3;

// Pre-allocated scratch vectors (zero GC in render loop)
const _v3a = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _v3c = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _ndcCenter = new THREE.Vector2(0, 0);

const PED_PALETTES: HumanoidPalette[] = [
  { jacket: 0x3b4d63, pants: 0x262b33, skin: 0xdca987, hair: 0x2b1e17, accent: 0xe6e2da },
  { jacket: 0x7c4a3a, pants: 0x2c3440, skin: 0xc28a65, hair: 0x1a1718, accent: 0xd9cbb8 },
  { jacket: 0xd4cfc7, pants: 0x38414f, skin: 0xe8bc9b, hair: 0x5c3e26, accent: 0x2a2f38 },
  { jacket: 0x3c5947, pants: 0x292d34, skin: 0x9b6647, hair: 0x1a1617, accent: 0xc8c0b4 },
  { jacket: 0x8a3444, pants: 0x22262e, skin: 0xdfb192, hair: 0x452d1d, accent: 0xebe6de },
  { jacket: 0x4b5c70, pants: 0x8c7e6b, skin: 0xd19873, hair: 0x241c16, accent: 0xf0ede8 },
];

const TRAFFIC_COLORS = [
  0xc8cfd6, // Metallic Silver
  0x1f3858, // Midnight Navy
  0x242830, // Obsidian Charcoal
  0xe8ebee, // Pearl White
  0x8b2635, // Burgundy Metallic
  0x3b5249, // British Racing Green
  0x7c5c42, // Metallic Bronze
  0x4f6880, // Steel Blue
];

function angleDiff(target: number, current: number): number {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function detectSoftwareWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class SunsetViceWorld {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onGameOver: (summary: RunSummary) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private particles: ParticlePool;
  private sound = new SoundEngine();
  private wanted = WantedManager.getInstance();
  private story = new StoryMissionManager();
  private weapons = new WeaponSystem();
  private trafficLights = createTrafficLightController();
  private trafficLightRigs: TrafficLightRig[] = [];
  private oceanMesh!: THREE.Mesh;
  private landmarks!: WorldLandmarkArtifacts;
  private trainState: TrainState = createTrainState(RAILWAY_Z, -165);
  private aircraftStates: AircraftState[] = [
    createAircraftState('patna_jet_1', AIRPORT_RUNWAY_Z, 'parked_deboarding', 1.2, AIRPORT_PARKING_BAYS[0], AIRPORT_TAXIWAY_Z),
    createAircraftState('patna_jet_2', AIRPORT_RUNWAY_Z, 'approach', 0.0, AIRPORT_PARKING_BAYS[1], AIRPORT_TAXIWAY_Z),
    createAircraftState('patna_jet_3', AIRPORT_RUNWAY_Z, 'taxi', 1.5, AIRPORT_PARKING_BAYS[2], AIRPORT_TAXIWAY_Z),
  ];
  private airportPassengers: {
    bayIdx: number;
    slotIdx: number;
    rig: HumanoidRig;
    walkPhase: number;
  }[] = [];
  private riverBoats: RiverBoatState[] = createRiverBoats(OCEAN_START_Z, RIVER_END_Z);
  private worldAnimClock = 0;
  private solidHitMeshes: THREE.Object3D[] = [];
  private hitTargetScratch: THREE.Object3D[] = [];
  private hitProxyMapScratch = new Map<
    THREE.Object3D,
    { kind: 'ped' | 'police' | 'mission_enemy' | 'vehicle'; ref: unknown }
  >();
  private raycaster = new THREE.Raycaster();
  private muzzlePointLight: THREE.PointLight;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private skyUniforms: {
    uSunDir: { value: THREE.Vector3 };
    uZenithColor: { value: THREE.Color };
    uMidSkyColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunWarmColor: { value: THREE.Color };
    uCloudCover: { value: number };
  } | null = null;
  private rainLines: THREE.LineSegments | null = null;
  private rainPositions: Float32Array | null = null;
  private weatherCycleSec = 4; // Start on bright Sunny Day, smoothly cycles through Dusk -> Night -> Dawn -> Monsoon Rain
  private currentWeather: SampledWeatherState = sampleWeatherState(4);
  private weatherFogColor = new THREE.Color(0xd2e1ee);
  private missionBeaconGroup: THREE.Group;
  private missionBeaconDiamond: THREE.Mesh;
  private missionBeaconRing: THREE.Mesh;

  // Game State Machine
  private phase: GamePhase = 'title';
  private playMode: GamePlayMode = 'story';
  private playerMode: PlayerMode = 'on_foot';
  private elapsedTime = 0;
  private score = 0;
  private bestScore = 0;
  private takedowns = 0;
  private gameOverReason: 'wasted' | 'busted' | null = null;
  private deathDelayTimer = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private hitMarkerTimer = 0;

  // Player State
  private playerName = DEFAULT_PLAYER_NAME;
  private playerRig!: HumanoidRig;
  private playerHealth = new HealthComponent(100, 50);
  private playerX = -10;
  private playerY = 0.14;
  private playerZ = 32.8;
  private playerVy = 0;
  private playerYaw = 0; // Facing North toward Sunset Spire Plaza
  private playerWalkPhase = 0;
  private playerSpeed = 0;
  private playerScaleX = 1;
  private playerScaleY = 1;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private vehicleInteractCooldown = 0;
  private speedBoostTimer = 0;
  private footstepTimer = 0;
  private currentVehicle: VehicleEntity | null = null;
  private activeDialogue: DialogueHudState | null = null;
  private activeDialogueTimer = 0;
  private activeTalkPedId: string | null = null;
  private talkLineCooldown = 0;
  private speechSessionId = 0;
  private speechVoices: SpeechSynthesisVoice[] = [];
  private onVoicesChangedBound: (() => void) | null = null;

  // Camera Rig State (Spring-Arm Orbit + ADS + Vehicle Chase)
  private camYaw = 0;
  private camPitch = 0.24;
  private camCurrentPos = new THREE.Vector3(-10, 4.5, 42);
  private camCurrentLook = new THREE.Vector3(-10, 1.8, 28);
  private camFov = 60;
  private isAiming = false;
  private pointerLocked = false;
  private titleTourAngle = 0;

  // Entities
  private vehicles: VehicleEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private police: PoliceEntity[] = [];
  private missionEnemies: MissionEnemyEntity[] = [];
  private entityCounter = 0;

  // Unified Input Hub (held vs edge-triggered justPressed)
  private keysHeld = new Set<string>();
  private keysJustPressed = new Set<string>();
  private mouseLeftHeld = false;
  private mouseLeftJustPressed = false;
  private mouseRightHeld = false;
  private mouseDragLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mobileInput: MobileInputState = createEmptyMobileInput();

  // Loop & Throttling
  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitTimer = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void,
    onGameOver: (summary: RunSummary) => void,
    autoStart = false,
    initialPlayMode: GamePlayMode = 'story',
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onGameOver = onGameOver;
    this.playMode = initialPlayMode;
    this.isSoftwareGl = detectSoftwareWebGL();

    try {
      const saved = window.localStorage.getItem(BEST_SCORE_KEY);
      if (saved) this.bestScore = Math.max(0, parseInt(saved, 10) || 0);
      const savedName = loadSavedPlayerName();
      if (savedName) this.playerName = savedName;
    } catch {
      // Ignore storage errors
    }

    // 1. Renderer setup (Three.js r160+ & software-WebGL safe)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.tabIndex = 0;
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Photographic Coastal Atmospheric Sky & Aerial Perspective Haze
    this.scene = new THREE.Scene();
    const horizonHex = 0xc3d5e6;
    this.scene.background = new THREE.Color(horizonHex);
    this.scene.fog = new THREE.FogExp2(horizonHex, 0.00135);

    // Calibrated real-world atmospheric sky dome (crisp azure zenith, coastal haze, subtle cirrus clouds, sun halo)
    const sunVec = this.addRealisticAtmosphericSky();

    // Outdoor coastal sky + sun + ground bounce IBL for photorealistic car clearcoat & glazing reflections
    this.scene.environment = this.bakeOutdoorSkyEnvironment(sunVec);

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.15, 1500);

    // 4. Natural Real-World Coastal Daylight Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xaad4f5, 0x6b645c, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1dc, 2.55);
    this.sunLight.position.copy(sunVec).multiplyScalar(110);
    this.sunLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 210;
      const d = 52;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle cool sky bounce rim light
    this.rimLight = new THREE.DirectionalLight(0x9bc4e8, 0.45);
    this.rimLight.position.set(-55, 38, -45);
    this.scene.add(this.rimLight);

    // Muzzle flash transient light
    this.muzzlePointLight = new THREE.PointLight(0xffd27d, 0, 12, 2);
    this.scene.add(this.muzzlePointLight);

    // 3D Glowing Golden Story Mission Checkpoint Beacon
    this.missionBeaconGroup = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffc83d,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    this.missionBeaconRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 32), ringMat);
    this.missionBeaconRing.rotation.x = -Math.PI / 2;
    this.missionBeaconRing.position.y = 0.22;

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.55, 28, 20, 1, true), beamMat);
    beam.position.y = 14;

    const diamondMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    this.missionBeaconDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), diamondMat);
    this.missionBeaconDiamond.position.y = 4.6;

    this.missionBeaconGroup.add(this.missionBeaconRing, beam, this.missionBeaconDiamond);
    this.missionBeaconGroup.visible = false;
    this.scene.add(this.missionBeaconGroup);

    // 5. Photorealistic PBR Textures, City Environment & Pooled Particles
    this.textures = createProceduralTexturePack(
      this.renderer.capabilities.getMaxAnisotropy(),
      () => {
        if (!this.disposed) {
          this.renderer.render(this.scene, this.camera);
        }
      },
    );
    const city = buildCityEnvironment(this.textures, !this.isSoftwareGl);
    this.scene.add(city.root);
    this.trafficLightRigs = city.trafficLightRigs;
    this.oceanMesh = city.oceanMesh;
    this.landmarks = city.landmarks;
    this.solidHitMeshes = city.solidHitMeshes;

    this.particles = new ParticlePool();
    this.scene.add(this.particles.mesh);

    // 6. Hero Protagonist Aarav (Open beige trench coat, charcoal hoodie, dark glasses, fingerless gloves, combat boots)
    this.playerRig = createHumanoidRig(
      'player',
      {
        jacket: HERO_CHARACTER.appearance.topColor,
        pants: HERO_CHARACTER.appearance.bottomColor,
        skin: HERO_CHARACTER.appearance.skin,
        hair: HERO_CHARACTER.appearance.hair,
        accent: HERO_CHARACTER.appearance.innerColor,
      },
      this.textures.contactShadowMap,
      !this.isSoftwareGl,
      HERO_CHARACTER.appearance,
    );
    this.scene.add(this.playerRig.group);

    this.spawnInitialWorldEntities();
    this.resetPlayerAndManagers();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();

    if (autoStart) {
      this.startGame(initialPlayMode);
    } else {
      this.setPhase('title');
      this.updateTitleCamera(0);
    }

    this.initRainSystem();
    this.initSpeechVoices();
    this.applyWeatherVisuals(0);

    this.renderer.render(this.scene, this.camera);
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private initSpeechVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      try {
        this.speechVoices = window.speechSynthesis.getVoices() || [];
      } catch {
        this.speechVoices = [];
      }
    };
    loadVoices();
    this.onVoicesChangedBound = loadVoices;
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    } catch {
      // Ignore if unsupported
    }
  }

  private initRainSystem(): void {
    const dropCount = this.isSoftwareGl ? 180 : 650;
    const positions = new Float32Array(dropCount * 6);
    for (let i = 0; i < dropCount; i++) {
      const rx = (Math.random() - 0.5) * 62;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 62;
      const len = 0.7 + Math.random() * 0.55;
      const base = i * 6;
      positions[base] = rx;
      positions[base + 1] = ry;
      positions[base + 2] = rz;
      positions[base + 3] = rx - 0.14;
      positions[base + 4] = ry - len;
      positions[base + 5] = rz + 0.08;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbe2f8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    lines.visible = false;
    this.rainPositions = positions;
    this.rainLines = lines;
    this.scene.add(lines);
  }

  public cycleWeather(): void {
    this.weatherCycleSec = getNextWeatherCycleTime(this.weatherCycleSec);
    this.applyWeatherVisuals(0);
    this.emitHudSnapshot();
  }

  private applyWeatherVisuals(dt: number): void {
    const w = sampleWeatherState(this.weatherCycleSec);
    this.currentWeather = w;

    const phi = THREE.MathUtils.degToRad(90 - w.sunElevationDeg);
    const theta = THREE.MathUtils.degToRad(w.sunAzimuthDeg);
    _v3a.setFromSphericalCoords(1, phi, theta).normalize();

    if (this.skyUniforms) {
      this.skyUniforms.uSunDir.value.copy(_v3a);
      this.skyUniforms.uZenithColor.value.setHex(w.zenithColor);
      this.skyUniforms.uMidSkyColor.value.setHex(w.midSkyColor);
      this.skyUniforms.uHorizonColor.value.setHex(w.horizonColor);
      this.skyUniforms.uSunWarmColor.value.setHex(w.sunWarmColor);
      this.skyUniforms.uCloudCover.value = w.rainIntensity * 0.42 + (w.weather === 'mist' ? 0.18 : 0);
    }

    this.weatherFogColor.setHex(w.fogColor);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.weatherFogColor);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.weatherFogColor);
      this.scene.fog.density = w.fogDensity;
    }

    this.sunLight.color.setHex(w.sunLightColor);
    this.sunLight.intensity = w.sunIntensity;
    if (this.isSoftwareGl) {
      this.sunLight.position.copy(_v3a).multiplyScalar(110);
    }
    this.hemiLight.color.setHex(w.hemiSkyColor);
    this.hemiLight.groundColor.setHex(w.hemiGroundColor);
    this.hemiLight.intensity = w.hemiIntensity;
    this.rimLight.color.setHex(w.hemiSkyColor);
    this.rimLight.intensity = Math.max(0.08, w.sunIntensity * 0.17);

    // Update falling rain streaks following the player camera (completely suppressed inside underground tunnels!)
    const inTunnel =
      isInsideTunnel(this.playerX, this.playerZ, 0.25) ||
      isInsideTunnel(this.camera.position.x, this.camera.position.z, 0.25);
    if (this.rainLines && this.rainPositions) {
      const active = w.rainIntensity > 0.04 && !inTunnel;
      this.rainLines.visible = active;
      const mat = this.rainLines.material as THREE.LineBasicMaterial;
      mat.opacity = active ? w.rainIntensity * 0.62 : 0;
      if (active && dt > 0) {
        const fallSpeed = 28 * dt;
        const windX = -3.8 * dt;
        const windZ = 1.8 * dt;
        const pos = this.rainPositions;
        const dropCount = pos.length / 6;
        for (let i = 0; i < dropCount; i++) {
          const base = i * 6;
          pos[base] += windX;
          pos[base + 1] -= fallSpeed;
          pos[base + 2] += windZ;
          pos[base + 3] += windX;
          pos[base + 4] -= fallSpeed;
          pos[base + 5] += windZ;
          const dropWorldX = this.playerX + pos[base];
          const dropWorldZ = this.playerZ + pos[base + 2];
          const dropInsideTunnel = isInsideTunnel(dropWorldX, dropWorldZ, 0.4);
          if (pos[base + 1] < 0 || dropInsideTunnel) {
            const len = 0.7 + Math.random() * 0.55;
            let rx = (Math.random() - 0.5) * 62;
            let rz = (Math.random() - 0.5) * 62;
            let ry = 22 + Math.random() * 8;
            if (isInsideTunnel(this.playerX + rx, this.playerZ + rz, 0.6)) {
              // Retry once, otherwise park below ground plane until player moves away from portal
              rx = (Math.random() - 0.5) * 62;
              rz = (Math.random() - 0.5) * 62;
              if (isInsideTunnel(this.playerX + rx, this.playerZ + rz, 0.6)) {
                ry = -12;
              }
            }
            pos[base] = rx;
            pos[base + 1] = ry;
            pos[base + 2] = rz;
            pos[base + 3] = rx - 0.14;
            pos[base + 4] = ry - len;
            pos[base + 5] = rz + 0.08;
          }
        }
        const attr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
        attr.needsUpdate = true;
      }
      this.rainLines.position.set(this.playerX, 0, this.playerZ);
    }
  }

  private addRealisticAtmosphericSky(): THREE.Vector3 {
    // Late-afternoon coastal sun (26 deg elevation, warm directional sunlight)
    const phi = THREE.MathUtils.degToRad(90 - 26);
    const theta = THREE.MathUtils.degToRad(138);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta).normalize();

    const skyGeo = new THREE.SphereGeometry(850, 32, 20);
    const uniforms = {
      uSunDir: { value: sunDir.clone() },
      uZenithColor: { value: new THREE.Color(0x2862a8) },
      uMidSkyColor: { value: new THREE.Color(0x6da4d8) },
      uHorizonColor: { value: new THREE.Color(0xd2dfea) },
      uSunWarmColor: { value: new THREE.Color(0xffe7c4) },
      uCloudCover: { value: 0.0 },
    };
    this.skyUniforms = uniforms;
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uMidSkyColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunWarmColor;
        uniform float uCloudCover;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.08;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);

          // Realistic Rayleigh vertical sky gradient
          vec3 col = mix(uHorizonColor, uMidSkyColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uZenithColor, smoothstep(0.22, 0.85, h));

          // Warm Mie scattering glow around sun & horizon
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          col = mix(col, uSunWarmColor, pow(sunAmt, 5.0) * 0.45 * (1.0 - h * 0.5));
          col += vec3(1.0, 0.96, 0.88) * smoothstep(0.9985, 0.9996, sunAmt) * 0.85 * (1.0 - uCloudCover * 1.4);

          // Dynamic coastal clouds thickening smoothly in overcast / monsoon rain
          if (dir.y > 0.03) {
            vec2 uv = dir.xz / (dir.y + 0.18) * 1.45;
            float c = fbm(uv + vec2(2.4, -1.1));
            float thresh = mix(0.54, 0.26, clamp(uCloudCover, 0.0, 1.0));
            float cloudMask = smoothstep(thresh, thresh + 0.24, c) * smoothstep(0.03, 0.18, dir.y) * (1.0 - smoothstep(0.65, 0.95, dir.y));
            vec3 cloudCol = mix(uHorizonColor * 1.08, uSunWarmColor, pow(sunAmt, 2.0) * 0.55);
            col = mix(col, cloudCol, cloudMask * mix(0.52, 0.86, clamp(uCloudCover, 0.0, 1.0)));
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.frustumCulled = false;
    this.scene.add(skyDome);
    return sunDir;
  }

  private bakeOutdoorSkyEnvironment(sunDir: THREE.Vector3): THREE.Texture {
    const envScene = new THREE.Scene();

    // Sky/ground reflection sphere matching coastal azure sky & asphalt bounce
    const envGeo = new THREE.SphereGeometry(40, 24, 16);
    const envMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uSunDir: { value: sunDir.clone().normalize() },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 skyCol;
          if (d.y >= 0.0) {
            vec3 horizon = vec3(0.84, 0.90, 0.96);
            vec3 mid = vec3(0.45, 0.68, 0.90);
            vec3 zenith = vec3(0.16, 0.42, 0.78);
            skyCol = mix(horizon, mid, smoothstep(0.0, 0.30, d.y));
            skyCol = mix(skyCol, zenith, smoothstep(0.25, 0.85, d.y));
            // Bright soft sun specular reflection lobe on clearcoat & glass
            float sunAmt = max(dot(d, uSunDir), 0.0);
            skyCol += vec3(1.4, 1.25, 1.0) * pow(sunAmt, 16.0) * 1.1;
            skyCol += vec3(2.8, 2.6, 2.2) * smoothstep(0.985, 0.998, sunAmt);
          } else {
            // Urban street & concrete ground bounce
            vec3 horizon = vec3(0.58, 0.56, 0.53);
            vec3 nadir = vec3(0.20, 0.21, 0.23);
            skyCol = mix(horizon, nadir, smoothstep(0.0, -0.55, d.y));
          }
          gl_FragColor = vec4(skyCol, 1.0);
        }
      `,
    });
    const envSphere = new THREE.Mesh(envGeo, envMat);
    envScene.add(envSphere);

    // Subtle bright coastal cloud cards overhead for realistic curved automotive reflections
    const cloudCardMat = new THREE.MeshBasicMaterial({ color: 0xf4f8fc, side: THREE.DoubleSide });
    const cloudCardGeo = new THREE.PlaneGeometry(18, 7);
    const cloudPositions: [number, number, number, number][] = [
      [-14, 18, -10, 0.4],
      [16, 20, -14, -0.5],
      [6, 22, 14, 0.9],
    ];
    for (const [cx, cy, cz, ry] of cloudPositions) {
      const card = new THREE.Mesh(cloudCardGeo, cloudCardMat);
      card.position.set(cx, cy, cz);
      card.rotation.set(Math.PI * 0.42, ry, 0);
      envScene.add(card);
    }

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envRT = pmrem.fromScene(envScene, 0.02);
    pmrem.dispose();
    envGeo.dispose();
    envMat.dispose();
    cloudCardGeo.dispose();
    cloudCardMat.dispose();
    return envRT.texture;
  }

  private spawnInitialWorldEntities(): void {
    // Clear previous dynamic entities if resetting
    for (const v of this.vehicles) this.scene.remove(v.rig.group);
    for (const p of this.pedestrians) this.scene.remove(p.rig.group);
    for (const cop of this.police) this.scene.remove(cop.rig.group);
    for (const me of this.missionEnemies) this.scene.remove(me.rig.group);
    for (const ap of this.airportPassengers) this.scene.remove(ap.rig.group);
    this.vehicles = [];
    this.pedestrians = [];
    this.police = [];
    this.missionEnemies = [];
    this.airportPassengers = [];

    // 1. Two Hero Parked Vehicles with Realistic Metallic Automotive Clearcoat Finishes
    this.spawnVehicle('sports', 0xc89b3c, -6.8, 29.4, -Math.PI / 2, false, false); // Metallic Gold Datsun 240K GT
    this.spawnVehicle('muscle', 0x254b6e, 16.5, 13.5, Math.PI, false, false); // Metallic Deep Cobalt Sabre Turbo

    // 2. 18 Closed-Loop Spline AI Traffic Vehicles (including dense Patna Bazaar rush & Expressway tunnel traffic!)
    const splineSeeds: [number, number, 'sedan' | 'muscle' | 'sports'][] = [
      [0, 0.06, 'sedan'],
      [0, 0.28, 'muscle'],
      [0, 0.52, 'sedan'],
      [0, 0.78, 'sports'],
      [1, 0.12, 'sedan'],
      [1, 0.48, 'muscle'],
      [1, 0.82, 'sedan'],
      [2, 0.25, 'sedan'],
      [2, 0.68, 'sports'],
      [3, 0.35, 'muscle'],
      // Patna Bazaar eastbound & westbound z=-24 rush-hour traffic
      [6, 0.06, 'sedan'],
      [6, 0.22, 'sports'],
      [6, 0.42, 'muscle'],
      [7, 0.08, 'sedan'],
      [7, 0.26, 'muscle'],
      [7, 0.52, 'sedan'],
      // Expressway NH-31 West Underground Tunnel shuttle traffic
      [8, 0.16, 'sports'],
      [8, 0.58, 'muscle'],
      // East Sub-River Tunnel <-> South Bank Airport Road Loop traffic (outside Airport boundary)
      [9, 0.22, 'sedan'],
      [9, 0.68, 'sports'],
      // Gandhi Maidan & Jagdeo Path roundabout cruising traffic
      [10, 0.15, 'sedan'],
      [10, 0.65, 'muscle'],
      [11, 0.25, 'sports'],
      [11, 0.75, 'sedan'],
      // Real full-detail vehicles cruising Digha–AIIMS Elevated Road (North/South ramps + viaduct)
      [12, 0.08, 'sports'],
      [12, 0.22, 'sedan'],
      [13, 0.08, 'muscle'],
      [13, 0.22, 'sports'],
    ];

    splineSeeds.forEach(([splineIdx, frac, variant], idx) => {
      const spline = JP_GANGA_ROAD_SPLINES[splineIdx % JP_GANGA_ROAD_SPLINES.length];
      const startDist = spline.totalLength * frac;
      const sample = sampleClosedSpline(spline, startDist);
      const v = this.spawnVehicle(
        variant,
        TRAFFIC_COLORS[idx % TRAFFIC_COLORS.length],
        sample.x,
        sample.z,
        sample.yaw,
        true,
        false,
      );
      v.splineIdx = splineIdx % JP_GANGA_ROAD_SPLINES.length;
      v.splineDistance = startDist;
      if (v.splineIdx === 12 || v.splineIdx === 13) {
        const ey = getElevatedRoadY(sample.x, sample.z);
        if (ey !== null) {
          v.rig.group.position.y = ey;
        }
      }
      v.cruiseSpeed =
        v.splineIdx === 12 || v.splineIdx === 13
          ? 18.0
          : variant === 'sports'
            ? 12.2
            : variant === 'muscle'
              ? 10.8
              : 9.6;
      v.currentSpeed = v.cruiseSpeed * 0.75;
      v.hasDriver = true;
      v.driverKind = 'civilian';
      v.driverPaletteIdx = idx % PED_PALETTES.length;
    });

    // Spawn animated disembarking/boarding airport passengers with rolling luggage for active gates G1..G3
    const paxBagColors = [0x0f172a, 0x1d4ed8, 0xb91c1c, 0x0f766e, 0x92400e, 0x475569];
    const paxJackets = [0x0284c7, 0x1e293b, 0x7c3aed, 0xea580c, 0x059669, 0xdbeafe];
    for (let bayIdx = 0; bayIdx < 3; bayIdx++) {
      const bay = AIRPORT_PARKING_BAYS[bayIdx];
      for (let slotIdx = 0; slotIdx < 6; slotIdx++) {
        const pal = {
          jacket: paxJackets[(bayIdx * 3 + slotIdx) % paxJackets.length],
          pants: slotIdx % 2 === 0 ? 0x1e293b : 0x334155,
          skin: slotIdx % 2 === 0 ? 0xdca785 : 0xc6865c,
          hair: 0x111827,
          accent: 0xfacc15,
        };
        const rig = createHumanoidRig('civilian', pal, this.textures.contactShadowMap, !this.isSoftwareGl);
        const suitcase = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.44, 0.2),
          new THREE.MeshStandardMaterial({ color: paxBagColors[slotIdx % paxBagColors.length], roughness: 0.55 }),
        );
        suitcase.position.set(0.38, 0.24, 0.14);
        rig.group.add(suitcase);
        rig.group.position.set(bay.doorX, 0.22, bay.doorZ);
        rig.group.visible = bayIdx === 0;
        this.scene.add(rig.group);
        this.airportPassengers.push({ bayIdx, slotIdx, rig, walkPhase: slotIdx * 1.1 });
      }
    }

    // 3. All 21 Unique Street Characters wandering sidewalks & JP Ganga Plaza
    // Explicitly place 4 signature characters near the starting plaza so the cast is immediately visible
    const featuredSpots = new Map<string, [number, number]>([
      ['arjun_jersey', [-6.2, 33.4]], // Arjun #30 nearby on south sidewalk
      ['verma_suit', [-14.2, 33.2]], // R.K. Verma (suit & red tie) nearby
      ['meera_summer', [-1.8, 12.8]], // Meera by JP Ganga Plaza fountain
      ['kabir_denim', [-10.8, 14.5]], // Kabir near plaza steps
    ]);
    for (let i = 0; i < CROWD_CHARACTERS.length; i++) {
      const archetype = CROWD_CHARACTERS[i];
      const loopIdx = i % SIDEWALK_LOOPS.length;
      const loop = SIDEWALK_LOOPS[loopIdx];
      let px = 0;
      let pz = 0;
      const featuredPos = featuredSpots.get(archetype.id);
      if (featuredPos) {
        [px, pz] = featuredPos;
      } else {
        const nodeIdx = i % loop.length;
        const nextNode = loop[(nodeIdx + 1) % loop.length];
        const frac = 0.2 + ((i * 0.37) % 0.6);
        px = loop[nodeIdx].x + (nextNode.x - loop[nodeIdx].x) * frac;
        pz = loop[nodeIdx].z + (nextNode.z - loop[nodeIdx].z) * frac;
      }
      const goal = pickRandomReachableSidewalkPoint(px, pz, loop, 18.0);
      const rig = createHumanoidRig(
        'civilian',
        {
          jacket: archetype.appearance.topColor,
          pants: archetype.appearance.bottomColor,
          skin: archetype.appearance.skin,
          hair: archetype.appearance.hair,
          accent: archetype.appearance.accentColor,
        },
        this.textures.contactShadowMap,
        !this.isSoftwareGl,
        archetype.appearance,
      );
      rig.group.position.set(px, groundHeightAt(px, pz), pz);
      this.scene.add(rig.group);
      this.pedestrians.push({
        id: `ped_${++this.entityCounter}`,
        archetype,
        rig,
        health: new HealthComponent(55, 0),
        state: featuredPos ? 'idle' : 'wander',
        x: px,
        z: pz,
        yaw: featuredPos ? Math.atan2(-(-10 - px), -(32.8 - pz)) : Math.atan2(-(goal.x - px), -(goal.z - pz)),
        speed: 1.55 + (i % 5) * 0.16,
        walkPhase: i * 1.1,
        loopIdx,
        targetX: goal.x,
        targetZ: goal.z,
        idleTimer: featuredPos ? 4.0 + (i % 4) * 1.2 : 0,
        fleeTimer: 0,
        fleeOriginX: 0,
        fleeOriginZ: 0,
        respawnTimer: 0,
        pooledCulled: false,
        lineIndex: 0,
        talkTimer: 0,
        talkPhase: i * 0.9,
        bumpCooldown: 0,
      });
    }

    // 4. 12 Unique Patna Bazaar Market Characters (vendors, shoppers & brisk rush-hour commuters!)
    for (let i = 0; i < MARKET_CHARACTERS.length; i++) {
      const archetype = MARKET_CHARACTERS[i];
      const loop = MARKET_PED_LOOPS[i % MARKET_PED_LOOPS.length];
      const nodeIdx = i % loop.length;
      const nextNode = loop[(nodeIdx + 1) % loop.length];
      const frac = 0.12 + ((i * 0.29) % 0.76);
      const px = loop[nodeIdx].x + (nextNode.x - loop[nodeIdx].x) * frac;
      const pz = loop[nodeIdx].z + (nextNode.z - loop[nodeIdx].z) * frac;
      const isRusher = i % 2 === 1;
      const goal = pickRandomReachableSidewalkPoint(px, pz, loop, 24.0);
      const rig = createHumanoidRig(
        'civilian',
        {
          jacket: archetype.appearance.topColor,
          pants: archetype.appearance.bottomColor,
          skin: archetype.appearance.skin,
          hair: archetype.appearance.hair,
          accent: archetype.appearance.accentColor,
        },
        this.textures.contactShadowMap,
        !this.isSoftwareGl,
        archetype.appearance,
      );
      rig.group.position.set(px, groundHeightAt(px, pz), pz);
      this.scene.add(rig.group);
      this.pedestrians.push({
        id: `mkt_ped_${++this.entityCounter}`,
        archetype,
        rig,
        health: new HealthComponent(55, 0),
        state: 'wander',
        x: px,
        z: pz,
        yaw: Math.atan2(-(goal.x - px), -(goal.z - pz)),
        speed: isRusher ? 2.85 + (i % 3) * 0.35 : 1.6 + (i % 3) * 0.22,
        walkPhase: i * 1.4,
        loopIdx: 0,
        customLoop: loop,
        targetX: goal.x,
        targetZ: goal.z,
        idleTimer: 0,
        fleeTimer: 0,
        fleeOriginX: 0,
        fleeOriginZ: 0,
        respawnTimer: 0,
        pooledCulled: false,
        lineIndex: 0,
        talkTimer: 0,
        talkPhase: i * 0.7,
        bumpCooldown: 0,
      });
    }
  }

  private spawnVehicle(
    variant: 'sports' | 'muscle' | 'sedan' | 'police',
    color: number,
    x: number,
    z: number,
    yaw: number,
    isAiTraffic: boolean,
    isPoliceCruiser: boolean,
  ): VehicleEntity {
    const spec = VEHICLE_SPECS[variant];
    const body = createVehicleBody(x, z, yaw);
    const rig = createVehicleRig(variant, color, this.textures.contactShadowMap, !this.isSoftwareGl);
    rig.group.position.set(x, groundHeightAt(x, z), z);
    rig.group.rotation.y = yaw;
    this.scene.add(rig.group);

    const entity: VehicleEntity = {
      id: `veh_${++this.entityCounter}`,
      variant,
      spec,
      body,
      rig,
      isPlayerOccupied: false,
      isAiTraffic,
      isPoliceCruiser,
      hasDriver: isAiTraffic || isPoliceCruiser,
      driverKind: isPoliceCruiser ? 'officer' : 'civilian',
      driverPaletteIdx: this.entityCounter % PED_PALETTES.length,
      isMissionVehicle: false,
      knockbackTimer: 0,
      splineIdx: 0,
      splineDistance: 0,
      currentSpeed: 0,
      cruiseSpeed: 10.5,
      braking: false,
      pooledCulled: false,
      sirenPhase: Math.random() * Math.PI * 2,
      deployedOfficer: false,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private resetPlayerAndManagers(): void {
    this.wanted.reset();
    this.story.reset();
    this.weapons.reset();
    // Start player free-handed; draw 9mm/SMG/Rifle anytime via [1][2][3] or HUD switcher
    this.weapons.setHolstered(true);
    this.playerHealth.reset(50);

    this.playerMode = 'on_foot';
    this.currentVehicle = null;
    this.playerX = -10.0;
    this.playerZ = 32.8;
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.playerVy = 0;
    this.playerYaw = 0; // Facing North toward Sunset Spire & open boulevard
    this.playerSpeed = 0;
    this.playerWalkPhase = 0;
    this.playerScaleX = 1;
    this.playerScaleY = 1;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;

    this.camYaw = 0;
    this.camPitch = 0.24;
    this.camFov = 60;
    this.isAiming = false;
    this.elapsedTime = 0;
    this.score = 0;
    this.takedowns = 0;
    this.gameOverReason = null;
    this.deathDelayTimer = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.hitMarkerTimer = 0;
    this.activeDialogue = null;
    this.activeDialogueTimer = 0;
    this.activeTalkPedId = null;
    this.talkLineCooldown = 0;

    this.playerRig.group.visible = true;
    this.playerRig.ragdollTimer = 0;
    this.playerRig.ragdollPitch = 0;
    this.playerRig.ragdollRoll = 0;
    this.playerRig.stumblePitch = 0;
    this.playerRig.stumbleRoll = 0;
    this.playerRig.stumblePitchVel = 0;
    this.playerRig.stumbleRollVel = 0;
    this.playerRig.clothSwing = 0;
    this.playerRig.bodyPivot.position.y = 0.92;
    this.playerRig.bodyPivot.rotation.set(0, 0, 0);
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerYaw;
    this.syncPlayerWeaponVisual();

    // Snap camera immediately behind player facing Sunset Spire
    this.camCurrentPos.set(this.playerX, this.playerY + 3.2, this.playerZ + 6.4);
    this.camCurrentLook.set(this.playerX, this.playerY + 1.7, this.playerZ - 6);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  public getPlayMode(): GamePlayMode {
    return this.playMode;
  }

  public setPlayerName(rawName: string): void {
    this.playerName = savePlayerName(rawName);
    this.emitHudSnapshot();
  }

  public startGame(mode?: GamePlayMode, customPlayerName?: string): void {
    this.sound.unlock();
    this.clearInputs();
    if (customPlayerName !== undefined) {
      this.playerName = savePlayerName(customPlayerName);
    } else {
      this.playerName = sanitizePlayerName(this.playerName);
    }
    const nextMode = mode ?? this.playMode;
    const modeChanged = nextMode !== this.playMode;
    this.playMode = nextMode;

    if (this.phase === 'gameover' || modeChanged) {
      this.spawnInitialWorldEntities();
      this.resetPlayerAndManagers();
    } else if (this.phase === 'title') {
      // Snap cleanly into gameplay camera framing right behind player
      this.camYaw = 0;
      this.camPitch = 0.24;
      this.camCurrentPos.set(this.playerX, this.playerY + 3.2, this.playerZ + 6.4);
      this.camCurrentLook.set(this.playerX, this.playerY + 1.7, this.playerZ - 6);
    }

    if (this.playMode === 'freeplay') {
      this.missionBeaconGroup.visible = false;
    }

    this.setPhase('playing');
    this.renderer.domElement.focus();
  }

  public restartGame(): void {
    this.sound.unlock();
    this.clearInputs();
    this.spawnInitialWorldEntities();
    this.resetPlayerAndManagers();
    if (this.playMode === 'freeplay') {
      this.missionBeaconGroup.visible = false;
    }
    this.setPhase('playing');
    this.renderer.domElement.focus();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.clearInputs();
    this.exitPointerLockSafe();
    this.sound.silenceLoops();
    this.setPhase('paused');
  }

  public travelToDistrict(id: string): void {
    const dest = WORLD_DISTRICTS.find((d) => d.id === id);
    if (!dest) return;
    if (this.playerMode === 'driving' && this.currentVehicle) {
      this.currentVehicle.body.x = dest.x;
      this.currentVehicle.body.z = dest.z;
      this.currentVehicle.body.yaw = dest.yaw;
      this.currentVehicle.body.forwardSpeed = 0;
    }
    this.playerX = dest.x;
    this.playerZ = dest.z;
    this.playerY = groundHeightAt(dest.x, dest.z);
    this.playerYaw = dest.yaw;
    this.camYaw = dest.yaw;
    this.camPitch = 0.22;
    const bx = Math.sin(dest.yaw);
    const bz = Math.cos(dest.yaw);
    this.camCurrentPos.set(dest.x + bx * 8.5, this.playerY + 4.4, dest.z + bz * 8.5);
    this.camCurrentLook.set(dest.x - bx * 18, this.playerY + 2.2, dest.z - bz * 18);
    if (this.phase === 'paused') {
      this.resumeGame();
    } else {
      this.emitHudSnapshot();
    }
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.sound.unlock();
    this.clearInputs();
    this.setPhase('playing');
    this.renderer.domElement.focus();
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.exitPointerLockSafe();
    this.sound.silenceLoops();
    this.spawnInitialWorldEntities();
    this.resetPlayerAndManagers();
    this.setPhase('title');
  }

  public toggleMute(): void {
    this.sound.setMuted(!this.sound.muted);
    this.emitHudSnapshot();
  }

  public selectWeapon(id: WeaponId): void {
    if (this.phase !== 'playing' || this.playerMode !== 'on_foot') return;
    if (this.weapons.selectWeapon(id)) {
      this.syncPlayerWeaponVisual();
      this.emitHudSnapshot();
    }
  }

  public setHolstered(value: boolean): void {
    if (this.phase !== 'playing' || this.playerMode !== 'on_foot') return;
    if (this.weapons.setHolstered(value)) {
      if (value) this.isAiming = false;
      this.syncPlayerWeaponVisual();
      this.emitHudSnapshot();
    }
  }

  public toggleHolster(): void {
    this.setHolstered(!this.weapons.holstered);
  }

  // ==================== MOBILE TOUCH INPUT API ====================
  public setMobileMove(x: number, y: number, sprinting: boolean): void {
    this.mobileInput.moveX = x;
    this.mobileInput.moveY = y;
    this.mobileInput.sprinting = sprinting;
  }

  public applyTouchLook(dx: number, dy: number): void {
    if (this.phase !== 'playing') return;
    const sens = this.isAiming ? 0.0038 : 0.0058;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.25, 0.92);
  }

  public setMobileFire(held: boolean): void {
    if (held) {
      this.sound.unlock();
      if (!this.mobileInput.fireHeld) {
        this.mobileInput.fireJustPressed = true;
      }
    }
    this.mobileInput.fireHeld = held;
  }

  public toggleMobileAim(): void {
    if (this.phase !== 'playing' || this.playerMode !== 'on_foot') return;
    this.sound.unlock();
    this.mobileInput.aimToggled = !this.mobileInput.aimToggled;
    this.isAiming = this.mobileInput.aimToggled || this.mouseRightHeld || this.keysHeld.has('KeyC');
    this.emitHudSnapshot();
  }

  public triggerMobileJump(): void {
    if (this.phase !== 'playing' || this.playerMode !== 'on_foot') return;
    this.sound.unlock();
    this.mobileInput.jumpJustPressed = true;
  }

  public triggerMobileReload(): void {
    if (this.phase !== 'playing' || this.playerMode !== 'on_foot') return;
    this.sound.unlock();
    this.mobileInput.reloadJustPressed = true;
  }

  public triggerMobileInteract(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.mobileInput.interactJustPressed = true;
  }

  public triggerMobileRadio(): void {
    if (this.phase !== 'playing' || this.playerMode !== 'driving') return;
    this.sound.unlock();
    this.mobileInput.radioJustPressed = true;
  }

  public triggerTalk(): void {
    if (this.phase !== 'playing' || this.playerMode !== 'on_foot') return;
    if (this.talkLineCooldown > 0) return;
    const ped = this.findNearestTalkablePed();
    if (!ped) return;
    this.startDialogueWithPed(ped, 'talk');
    this.talkLineCooldown = 0.35;
  }

  private findNearestTalkablePed(): PedestrianEntity | null {
    const candidates = this.pedestrians
      .filter((p) => !p.pooledCulled && !p.health.isDead && p.state !== 'flee' && p.state !== 'ragdoll')
      .map((p) => ({ ped: p, id: p.id, x: p.x, z: p.z, canTalk: true }));
    const hit = findNearestTalkableNpc(this.playerX, this.playerZ, candidates, 4.4);
    return hit ? hit.ped : null;
  }

  private cancelSpeech(): void {
    this.speechSessionId += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore if unavailable
      }
    }
  }

  private getActiveSpeakerDistance(): number {
    if (!this.activeTalkPedId) return 0;
    const ped = this.pedestrians.find((p) => p.id === this.activeTalkPedId);
    if (!ped) return DIALOGUE_MAX_HEAR_DIST;
    return Math.hypot(ped.x - this.playerX, ped.z - this.playerZ);
  }

  private speakNpcLine(text: string, archetype: CharacterArchetype): void {
    if (this.sound.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const chunks = splitSpeechChunks(text);
    if (chunks.length === 0) return;

    const voices =
      this.speechVoices.length > 0
        ? this.speechVoices
        : (() => {
            try {
              return window.speechSynthesis.getVoices() || [];
            } catch {
              return [];
            }
          })();
    const voice = pickBestSystemVoice(voices, archetype.gender, archetype.voiceSeed);

    this.cancelSpeech();
    const mySession = this.speechSessionId;

    const speakChunkAt = (idx: number) => {
      if (mySession !== this.speechSessionId || idx >= chunks.length || this.sound.muted) return;
      const dist = this.getActiveSpeakerDistance();
      const vol = computeDialogueVolume(dist, DIALOGUE_MAX_HEAR_DIST) * 0.92;
      if (vol <= 0.03) return;
      try {
        const utter = new SpeechSynthesisUtterance(chunks[idx]);
        if (voice) {
          utter.voice = voice;
          if (voice.lang) utter.lang = voice.lang;
        }
        utter.pitch = archetype.voicePitch;
        utter.rate = archetype.voiceRate;
        utter.volume = Math.max(0.03, Math.min(1, vol));
        utter.onend = () => {
          if (mySession === this.speechSessionId && idx + 1 < chunks.length) {
            speakChunkAt(idx + 1);
          }
        };
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore if speech synthesis is blocked in browser/headless contexts
      }
    };

    speakChunkAt(0);
  }

  private startDialogueWithPed(ped: PedestrianEntity, kind: 'talk' | 'bump'): void {
    const picked = pickDialogueLine(ped.archetype, ped.lineIndex, kind, this.playerName);
    this.activeTalkPedId = ped.id;
    const dist = Math.hypot(ped.x - this.playerX, ped.z - this.playerZ);
    const volRatio = computeDialogueVolume(dist, DIALOGUE_MAX_HEAR_DIST);
    if (kind === 'talk') {
      ped.lineIndex = picked.nextIndex;
      ped.state = 'idle';
      ped.idleTimer = 6.5;
      ped.talkTimer = 5.4;
      this.activeDialogueTimer = 6.2;
    } else {
      ped.talkTimer = 2.6;
      this.activeDialogueTimer = 2.8;
    }
    // Face player smoothly when speaking
    ped.yaw = Math.atan2(-(this.playerX - ped.x), -(this.playerZ - ped.z));
    this.activeDialogue = {
      ...picked.hud,
      distanceMeters: Math.round(dist * 10) / 10,
      volumeRatio: volRatio,
    };
    this.speakNpcLine(picked.text, ped.archetype);
    this.emitHudSnapshot();
  }

  public setMobileDriving(
    control: 'throttle' | 'brake' | 'steerLeft' | 'steerRight' | 'handbrake',
    held: boolean,
  ): void {
    if (held) this.sound.unlock();
    if (control === 'throttle') this.mobileInput.throttleHeld = held;
    else if (control === 'brake') this.mobileInput.brakeHeld = held;
    else if (control === 'steerLeft') this.mobileInput.steerLeftHeld = held;
    else if (control === 'steerRight') this.mobileInput.steerRightHeld = held;
    else if (control === 'handbrake') this.mobileInput.handbrakeHeld = held;
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
    document.body.dataset.mode = this.playerMode;
    this.emitHudSnapshot();
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.keysJustPressed.clear();
    this.mouseLeftHeld = false;
    this.mouseLeftJustPressed = false;
    this.mouseRightHeld = false;
    this.mouseDragLook = false;
    resetMobileInput(this.mobileInput);
  }

  private exitPointerLockSafe(): void {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore in headless contexts
      }
    }
  }

  private syncPlayerWeaponVisual(): void {
    const showAny = !this.weapons.holstered;
    for (const id of WEAPON_ORDER) {
      this.playerRig.weaponMeshes[id].visible = showAny && id === this.weapons.activeWeapon;
    }
    const offset = MUZZLE_LOCAL_OFFSETS[this.weapons.activeWeapon];
    this.playerRig.muzzleFlashMesh.position.set(0, offset.y, offset.z);
  }

  // ==================== EVENT LISTENERS ====================
  private onKeyDown = (e: KeyboardEvent): void => {
    const targetTag = (e.target as HTMLElement | null)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') {
      return;
    }

    const code = e.code;
    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) &&
      this.phase === 'playing'
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (this.phase === 'playing') {
        this.pauseGame();
        return;
      } else if (this.phase === 'paused') {
        this.resumeGame();
        return;
      }
    }

    if (!this.keysHeld.has(code)) {
      this.keysJustPressed.add(code);
    }
    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    if (e.code === 'Space' && this.playerMode === 'on_foot' && this.playerVy > 0) {
      // Variable jump height cut when Space is released early
      this.playerVy *= 0.48;
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.sound.unlock();

    if (e.button === 0) {
      this.mouseLeftHeld = true;
      this.mouseLeftJustPressed = true;
      // Request Pointer Lock when clicking canvas (gracefully ignored if blocked)
      if (!document.pointerLockElement && !this.isSoftwareGl) {
        try {
          this.renderer.domElement.requestPointerLock?.();
        } catch {
          // Fallback to drag look
        }
      }
    } else if (e.button === 2) {
      this.mouseRightHeld = true;
      this.mouseDragLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseLeftHeld = false;
    if (e.button === 2) {
      this.mouseRightHeld = false;
      this.mouseDragLook = false;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    const sens = this.isAiming ? 0.0017 : 0.0026;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.camYaw -= e.movementX * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * sens, -0.25, 0.92);
    } else if (this.mouseDragLook || e.buttons === 2) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * sens * 1.4;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * 1.4, -0.25, 0.92);
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (e.target === this.renderer.domElement) {
      e.preventDefault();
    }
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHudSnapshot();
  };

  private onWindowBlur = (): void => {
    this.clearInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  // ==================== MAIN SIMULATION & RENDER LOOP ====================
  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepFrame(dt);
    this.renderer.render(this.scene, this.camera);

    // Clear single-frame edge triggers after consuming them
    this.keysJustPressed.clear();
    this.mouseLeftJustPressed = false;
    clearMobileEdgeTriggers(this.mobileInput);

    this.scheduleNextFrame();
  };

  private stepFrame(dt: number): void {
    this.worldAnimClock += dt;
    this.textures.waterMap.offset.x = (this.textures.waterMap.offset.x + dt * 0.032) % 1;
    this.textures.waterMap.offset.y = (this.textures.waterMap.offset.y + dt * 0.015) % 1;
    this.updateDynamicWorldSystems(dt);

    if (this.phase === 'title') {
      this.updateTrafficLights(dt);
      this.updateTrafficVehicles(dt);
      this.updatePedestrians(dt);
      this.updateTitleCamera(dt);
      return;
    }

    if (this.phase === 'paused') {
      return;
    }

    // Visual-only effects always tick in real dt even during hitstop
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 2.2);
    this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    this.particles.update(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.phase === 'gameover') {
      this.updatePlayerVisual(dt);
      this.updateCameraRig(dt);
      return;
    }

    // Active 'playing' simulation
    this.elapsedTime += dt;

    // Handle defeat final beat before showing Wasted modal
    if (this.playerHealth.isDead) {
      this.deathDelayTimer -= dt;
      this.updatePlayerVisual(dt);
      this.updateCameraRig(dt);
      if (this.deathDelayTimer <= 0) {
        this.finalizeGameOver('wasted');
      }
      return;
    }

    this.playerHealth.update(dt);
    this.updateTrafficLights(dt);

    // Weapon hotkeys, free-hand holster, reload & weather cycle
    if (this.playerMode === 'on_foot') {
      if (this.keysJustPressed.has('Digit0') || this.keysJustPressed.has('KeyH')) {
        this.toggleHolster();
      }
      if (this.keysJustPressed.has('Digit1')) this.selectWeapon('sidearm');
      if (this.keysJustPressed.has('Digit2')) this.selectWeapon('smg');
      if (this.keysJustPressed.has('Digit3')) this.selectWeapon('carbine');
      if (this.keysJustPressed.has('KeyR') || this.mobileInput.reloadJustPressed) {
        if (this.weapons.startReload()) {
          this.sound.playReload();
        }
      }
    } else if (this.keysJustPressed.has('KeyQ') || this.mobileInput.radioJustPressed) {
      this.sound.cycleRadioStation();
      this.emitHudSnapshot();
    }

    if (this.keysJustPressed.has('KeyG')) {
      this.cycleWeather();
    }

    if (this.vehicleInteractCooldown > 0) {
      this.vehicleInteractCooldown = Math.max(0, this.vehicleInteractCooldown - dt);
    }
    if (this.talkLineCooldown > 0) {
      this.talkLineCooldown = Math.max(0, this.talkLineCooldown - dt);
    }
    if (this.activeDialogue && this.activeTalkPedId) {
      const dist = this.getActiveSpeakerDistance();
      const vol = computeDialogueVolume(dist, DIALOGUE_MAX_HEAR_DIST);
      this.activeDialogue.distanceMeters = Math.round(dist * 10) / 10;
      this.activeDialogue.volumeRatio = vol;
      if (dist > DIALOGUE_MAX_HEAR_DIST + 0.5) {
        // Player walked out of earshot — fade/cancel voice and clear card cleanly
        this.cancelSpeech();
        this.activeDialogue = null;
        this.activeTalkPedId = null;
        this.activeDialogueTimer = 0;
      }
    }
    if (this.activeDialogueTimer > 0) {
      this.activeDialogueTimer = Math.max(0, this.activeDialogueTimer - dt);
      if (this.activeDialogueTimer <= 0) {
        this.activeDialogue = null;
        this.activeTalkPedId = null;
      }
    }

    // Talk to nearby character ('T')
    if (this.playerMode === 'on_foot' && this.keysJustPressed.has('KeyT')) {
      this.triggerTalk();
    }

    // Vehicle Enter / Exit interaction ('F' or mobile tap) with 0.2s cooldown gate
    if (
      (this.keysJustPressed.has('KeyF') || this.mobileInput.interactJustPressed) &&
      this.vehicleInteractCooldown <= 0
    ) {
      this.handleVehicleInteract();
    }

    // Core Player Mode update
    if (this.playerMode === 'on_foot') {
      this.updatePlayerOnFoot(dt);
      this.updatePlayerCombat(dt);
    } else {
      this.updatePlayerDriving(dt);
    }

    // Living City + Police Wanted AI + Story Campaign Missions (Story Mode only)
    this.updateTrafficVehicles(dt);
    this.updatePedestrians(dt);
    this.updateWantedAndPolice(dt);
    if (this.playMode === 'story') {
      this.updateStoryMissions(dt);
    } else {
      this.missionBeaconGroup.visible = false;
    }
    this.updateCameraRig(dt);
    this.updatePlayerVisual(dt);

    // Advance dynamic time-of-day & weather cycle smoothly
    this.weatherCycleSec += dt;
    this.applyWeatherVisuals(dt);

    // Keep shadow frustum centered near player on GPU
    if (!this.isSoftwareGl) {
      const phi = THREE.MathUtils.degToRad(90 - this.currentWeather.sunElevationDeg);
      const theta = THREE.MathUtils.degToRad(this.currentWeather.sunAzimuthDeg);
      _v3a.setFromSphericalCoords(1, phi, theta).normalize();
      this.sunLight.position.set(
        this.playerX + _v3a.x * 90,
        Math.max(18, _v3a.y * 90),
        this.playerZ + _v3a.z * 90,
      );
      this.sunLight.target.position.set(this.playerX, 0, this.playerZ);
    }

    // Continuous Web Audio loops (engine, tire screech, siren, radio, monsoon rain)
    const drvSpeed = this.currentVehicle ? this.currentVehicle.body.forwardSpeed : 0;
    const drvDrift = this.currentVehicle ? this.currentVehicle.body.isDrifting : false;
    const inTunnelForAudio = isInsideTunnel(this.playerX, this.playerZ, 0.25);
    this.sound.updateContinuous(
      dt,
      this.playerMode === 'driving',
      drvSpeed,
      drvDrift,
      this.wanted.stars,
      this.phase === 'playing',
      inTunnelForAudio ? 0 : this.currentWeather.rainIntensity,
    );

    // Throttle React HUD updates to ~9 Hz (never 60 Hz!)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.11) {
      this.hudEmitTimer = 0;
      this.emitHudSnapshot();
    }
  }

  // ==================== MODULE 1: PLAYER CONTROLLER & CAMERA ====================
  private updatePlayerOnFoot(dt: number): void {
    // Keyboard camera orbit fallback (Q/E) so aiming/orbit works even without pointer lock
    if (this.keysHeld.has('KeyQ')) this.camYaw += 2.1 * dt;
    if (this.keysHeld.has('KeyE')) this.camYaw -= 2.1 * dt;

    // ADS state via Right-Click, 'C' key fallback, or mobile Aim toggle
    this.isAiming =
      this.mouseRightHeld || this.keysHeld.has('KeyC') || this.mobileInput.aimToggled;

    let moveForward = this.mobileInput.moveY;
    let moveRight = this.mobileInput.moveX;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveForward += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveForward -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveRight += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveRight -= 1;

    const rawLen = Math.hypot(moveForward, moveRight);
    const inputScale = Math.min(1, rawLen);
    const sprinting =
      (this.keysHeld.has('ShiftLeft') ||
        this.keysHeld.has('ShiftRight') ||
        this.mobileInput.sprinting) &&
      !this.isAiming &&
      rawLen > 0.1;
    if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    const boostMult = this.speedBoostTimer > 0 ? 1.32 : 1;
    const maxSpeed = (this.isAiming ? 3.8 : sprinting ? 10.4 : 6.2) * boostMult * inputScale;

    if (rawLen > 0.05) {
      moveForward /= rawLen;
      moveRight /= rawLen;

      // Camera basis in XZ (camYaw = 0 looks along -Z)
      const camFwdX = -Math.sin(this.camYaw);
      const camFwdZ = -Math.cos(this.camYaw);
      const camRightX = Math.cos(this.camYaw);
      const camRightZ = -Math.sin(this.camYaw);

      const moveDirX = camFwdX * moveForward + camRightX * moveRight;
      const moveDirZ = camFwdZ * moveForward + camRightZ * moveRight;

      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, maxSpeed, 12, dt);
      this.playerX += moveDirX * this.playerSpeed * dt;
      this.playerZ += moveDirZ * this.playerSpeed * dt;

      // Smooth character rotation facing movement direction (or camera forward when ADS)
      const desiredYaw = this.isAiming ? this.camYaw : Math.atan2(-moveDirX, -moveDirZ);
      this.playerYaw += angleDiff(desiredYaw, this.playerYaw) * (1 - Math.exp(-13 * dt));

      this.playerWalkPhase += this.playerSpeed * dt * 2.1;
      this.footstepTimer += dt;
      if (this.grounded && this.footstepTimer >= (sprinting ? 0.28 : 0.42)) {
        this.footstepTimer = 0;
      }
    } else {
      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, 0, 14, dt);
      if (this.isAiming) {
        this.playerYaw += angleDiff(this.camYaw, this.playerYaw) * (1 - Math.exp(-16 * dt));
      }
    }

    // Jump with coyote time & input buffer
    if (this.keysJustPressed.has('Space') || this.mobileInput.jumpJustPressed) {
      this.jumpBufferTimer = 0.12;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.grounded) {
      this.coyoteTimer = 0.1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.playerVy = 8.4;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.playerScaleX = 0.86;
      this.playerScaleY = 1.18;
      this.sound.playJump();
      this.particles.spawnBurst(this.playerX, this.playerY + 0.08, this.playerZ, 5, 0xdfd3c3, 2.2, 0.7, 0.28, 4);
    }

    // Gravity & landing squash (with dual-level Digha-AIIMS elevated road / ramp support)
    const elevHitY = getElevatedRoadY(this.playerX, this.playerZ);
    if (elevHitY !== null && this.playerY >= 1.8 && Math.abs(elevHitY - this.playerY) <= 2.4) {
      const innerHalf = DIGHA_AIIMS_ELEVATED_HALF_W - 0.65;
      if (this.playerX < DIGHA_AIIMS_ELEVATED_X - innerHalf) this.playerX = DIGHA_AIIMS_ELEVATED_X - innerHalf;
      if (this.playerX > DIGHA_AIIMS_ELEVATED_X + innerHalf) this.playerX = DIGHA_AIIMS_ELEVATED_X + innerHalf;
    } else if (
      elevHitY !== null &&
      this.playerY < 1.0 &&
      elevHitY > 0.85 &&
      (this.playerZ < DIGHA_AIIMS_ELEVATED_Z_MIN || this.playerZ > DIGHA_AIIMS_ELEVATED_Z_MAX)
    ) {
      const sideSign = this.playerX >= DIGHA_AIIMS_ELEVATED_X ? 1 : -1;
      this.playerX = DIGHA_AIIMS_ELEVATED_X + sideSign * (DIGHA_AIIMS_ELEVATED_HALF_W + 0.55);
    }
    const floorY = groundHeightAt(this.playerX, this.playerZ, this.playerY);
    if (!this.grounded || this.playerY > floorY + 0.01) {
      this.playerVy -= 22.5 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= floorY) {
        this.playerY = floorY;
        if (!this.grounded && this.playerVy < -3) {
          this.playerScaleX = 1.18;
          this.playerScaleY = 0.82;
        }
        this.playerVy = 0;
        this.grounded = true;
      }
    } else {
      this.playerY = THREE.MathUtils.damp(this.playerY, floorY, 18, dt);
    }

    // Damped squash-and-stretch recovery
    this.playerScaleX = THREE.MathUtils.damp(this.playerScaleX, 1, 14, dt);
    this.playerScaleY = THREE.MathUtils.damp(this.playerScaleY, 1, 14, dt);

    // Building/prop & oriented multi-sphere vehicle chassis collision resolution
    const bCol = resolveCircleBuildings(this.playerX, this.playerZ, 0.52);
    this.playerX = bCol.x;
    this.playerZ = bCol.z;

    const jetCol = resolveCircleAircraftCollision(
      this.playerX,
      this.playerZ,
      this.playerY,
      0.52,
      this.getCollidableAircraftList(),
    );
    if (jetCol.hit) {
      this.playerX = jetCol.x;
      this.playerZ = jetCol.z;
    }

    const shipCol = resolveCircleShipCollision(this.playerX, this.playerZ, this.playerY, 0.52, this.riverBoats, true);
    if (shipCol.hit) {
      this.playerX = shipCol.x;
      this.playerZ = shipCol.z;
    }

    for (const v of this.vehicles) {
      const fwdX = -Math.sin(v.body.yaw);
      const fwdZ = -Math.cos(v.body.yaw);
      const minD = v.spec.hullRadius + 0.44;
      const minDSq = minD * minD;
      for (const off of [v.spec.hullOffset, -v.spec.hullOffset]) {
        const sx = v.body.x + fwdX * off;
        const sz = v.body.z + fwdZ * off;
        const dx = this.playerX - sx;
        const dz = this.playerZ - sz;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDSq && dSq > 1e-5) {
          const d = Math.sqrt(dSq);
          const push = minD - d;
          this.playerX += (dx / d) * push;
          this.playerZ += (dz / d) * push;
        }
      }
    }

    // Solid mass-weighted collisions between player & pedestrians (push + stumble + bump reaction!)
    for (const ped of this.pedestrians) {
      if (ped.pooledCulled || ped.health.isDead) continue;
      const col = resolveActorActorCollision(
        this.playerX,
        this.playerZ,
        0.44,
        ped.x,
        ped.z,
        0.44,
        HERO_CHARACTER.mass,
        ped.archetype.mass,
      );
      if (!col.collided) continue;
      this.playerX = col.ax;
      this.playerZ = col.az;
      ped.x = col.bx;
      ped.z = col.bz;

      const resolvedPed = resolveCircleBuildings(ped.x, ped.z, 0.42);
      ped.x = resolvedPed.x;
      ped.z = resolvedPed.z;

      // Apply damped spring stumble lean proportional to bump speed
      if (this.playerSpeed > 1.2 && ped.bumpCooldown <= 0) {
        const pushScale = Math.min(1.5, this.playerSpeed / 3.8);
        const cosP = Math.cos(ped.yaw);
        const sinP = Math.sin(ped.yaw);
        const localX = col.normalX * cosP - col.normalZ * sinP;
        const localZ = col.normalX * sinP + col.normalZ * cosP;
        applyHumanoidStumble(ped.rig, localX * pushScale, localZ * pushScale);
        applyHumanoidStumble(this.playerRig, -col.normalX * 0.35, -col.normalZ * 0.35);
        ped.bumpCooldown = 1.6;
        if (ped.state !== 'flee' && this.activeTalkPedId !== ped.id && this.playerSpeed > 2.2) {
          this.startDialogueWithPed(ped, 'bump');
        }
      }
    }
  }

  private updatePlayerVisual(dt: number): void {
    if (this.playerMode === 'driving') {
      this.playerRig.group.visible = false;
      return;
    }
    this.playerRig.group.visible = true;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerYaw;
    this.playerRig.group.scale.set(this.playerScaleX, this.playerScaleY, this.playerScaleX);

    const flashOn = this.weapons.muzzleFlashTimer > 0;
    this.playerRig.muzzleFlashMesh.visible = flashOn;
    if (flashOn) {
      this.playerRig.muzzleFlashMesh.rotation.z += dt * 35;
      this.playerRig.muzzleFlashMesh.getWorldPosition(_v3a);
      this.muzzlePointLight.position.copy(_v3a);
      this.muzzlePointLight.intensity = 6.5;
    } else {
      this.muzzlePointLight.intensity = 0;
    }

    const playerTalking = Boolean(this.activeDialogue && this.activeDialogue.kind === 'talk' && this.activeTalkPedId);
    const armed = !this.weapons.holstered;
    const showWeapon = armed && (!playerTalking || this.isAiming || this.weapons.muzzleFlashTimer > 0);
    const eq = this.weapons.activeWeapon;
    this.playerRig.weaponMeshes.sidearm.visible = showWeapon && eq === 'sidearm';
    this.playerRig.weaponMeshes.smg.visible = showWeapon && eq === 'smg';
    this.playerRig.weaponMeshes.carbine.visible = showWeapon && eq === 'carbine';
    const offset = MUZZLE_LOCAL_OFFSETS[eq];
    this.playerRig.muzzleFlashMesh.position.set(0, offset.y, offset.z);
    updateHumanoidPose(
      this.playerRig,
      dt,
      this.playerSpeed,
      this.playerWalkPhase,
      armed && (this.isAiming || this.weapons.muzzleFlashTimer > 0),
      false,
      this.playerHealth.isDead,
      this.playerHealth.hitFlashTimer,
      this.playerHealth.deathImpulseX,
      this.playerHealth.deathImpulseZ,
      playerTalking,
      this.elapsedTime,
      HERO_CHARACTER.greetingAnim,
    );
  }

  private updateCameraRig(dt: number): void {
    let targetX: number;
    let targetY: number;
    let targetZ: number;
    let desiredPosX: number;
    let desiredPosY: number;
    let desiredPosZ: number;
    let desiredFov = 60;

    if (this.playerMode === 'driving' && this.currentVehicle) {
      const vb = this.currentVehicle.body;
      // Gently swing chase camera behind vehicle heading while moving forward
      if (Math.abs(vb.forwardSpeed) > 2.2 && !this.mouseDragLook) {
        const desiredCamYaw = vb.forwardSpeed >= 0 ? vb.yaw : vb.yaw + Math.PI;
        this.camYaw += angleDiff(desiredCamYaw, this.camYaw) * (1 - Math.exp(-3.4 * dt));
      }
      const dist = 8.4;
      const height = 3.2;
      const groundY = groundHeightAt(vb.x, vb.z, this.currentVehicle.rig.group.position.y);
      targetX = vb.x;
      targetY = groundY + 1.45;
      targetZ = vb.z;
      desiredPosX = targetX + Math.sin(this.camYaw) * dist;
      desiredPosY = targetY + height;
      desiredPosZ = targetZ + Math.cos(this.camYaw) * dist;
      desiredFov = 62 + Math.min(14, Math.abs(vb.forwardSpeed) * 0.48);
    } else {
      const armDist = this.isAiming ? 2.65 : 5.6;
      const shoulderOffset = this.isAiming ? 0.78 : 0.32;
      const pivotY = this.playerY + (this.isAiming ? 1.62 : 1.72);

      // Right vector of camera
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      targetX = this.playerX + rightX * shoulderOffset;
      targetY = pivotY;
      targetZ = this.playerZ + rightZ * shoulderOffset;

      const cosP = Math.cos(this.camPitch);
      const sinP = Math.sin(this.camPitch);

      desiredPosX = targetX + Math.sin(this.camYaw) * cosP * armDist;
      desiredPosY = Math.max(0.65, targetY + sinP * armDist);
      desiredPosZ = targetZ + Math.cos(this.camYaw) * cosP * armDist;
      desiredFov = this.isAiming ? 42 : 60;
    }

    // Spring-arm wall pull-in check so camera never clips inside buildings
    if (!hasLineOfSight(targetX, targetZ, desiredPosX, desiredPosZ)) {
      let lo = 0.15;
      let hi = 1.0;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) * 0.5;
        const cx = targetX + (desiredPosX - targetX) * mid;
        const cz = targetZ + (desiredPosZ - targetZ) * mid;
        if (hasLineOfSight(targetX, targetZ, cx, cz)) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      const safeT = Math.max(0.25, lo - 0.08);
      desiredPosX = targetX + (desiredPosX - targetX) * safeT;
      desiredPosZ = targetZ + (desiredPosZ - targetZ) * safeT;
    }

    const posLambda = this.isAiming ? 18 : 10;
    this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, desiredPosX, posLambda, dt);
    this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, desiredPosY, posLambda, dt);
    this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, desiredPosZ, posLambda, dt);

    // Look point extends slightly forward along camera heading when aiming for precise center reticle
    const lookAhead = this.playerMode === 'on_foot' && this.isAiming ? 14 : 4;
    const lookX = targetX - Math.sin(this.camYaw) * lookAhead;
    const lookY = targetY - Math.sin(this.camPitch) * lookAhead * (this.isAiming ? 0.95 : 0.25);
    const lookZ = targetZ - Math.cos(this.camYaw) * lookAhead;

    this.camCurrentLook.x = THREE.MathUtils.damp(this.camCurrentLook.x, lookX, 16, dt);
    this.camCurrentLook.y = THREE.MathUtils.damp(this.camCurrentLook.y, lookY, 16, dt);
    this.camCurrentLook.z = THREE.MathUtils.damp(this.camCurrentLook.z, lookZ, 16, dt);

    // Trauma-squared camera shake
    const shake = this.cameraTrauma * this.cameraTrauma * 0.42;
    const shakeX = (Math.random() * 2 - 1) * shake;
    const shakeY = (Math.random() * 2 - 1) * shake;

    this.camera.position.set(
      this.camCurrentPos.x + shakeX,
      this.camCurrentPos.y + shakeY,
      this.camCurrentPos.z,
    );
    this.camera.lookAt(this.camCurrentLook);

    this.camFov = THREE.MathUtils.damp(this.camFov, desiredFov, 11, dt);
    if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateTitleCamera(dt: number): void {
    this.titleTourAngle += dt * 0.16;
    // Sweeping low-altitude boulevard flyover framing Sunset Spire, hero sports car, palms, and live traffic with calm twilight sky on left
    const cx = -24 + Math.sin(this.titleTourAngle) * 7.5;
    const cy = 9.5 + Math.sin(this.titleTourAngle * 0.7) * 1.4;
    const cz = 36 + Math.cos(this.titleTourAngle) * 4.5;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(5, 8.5, -2);
  }

  // ==================== MODULE 2: VEHICLE DRIVING & ENTER/EXIT ====================
  private isSameElevation(yA: number, yB: number): boolean {
    return Math.abs(yA - yB) <= 2.2;
  }

  private clampVehicleElevatedBounds(v: VehicleEntity): void {
    const refCarY = v.rig.group.position.y;
    const carElevY = getElevatedRoadY(v.body.x, v.body.z);
    if (carElevY !== null && Math.abs(carElevY - refCarY) <= 1.8) {
      const innerHalf = DIGHA_AIIMS_ELEVATED_HALF_W - 1.15;
      const minX = DIGHA_AIIMS_ELEVATED_X - innerHalf;
      const maxX = DIGHA_AIIMS_ELEVATED_X + innerHalf;
      if (v.body.x < minX) {
        v.body.x = minX;
        v.body.vx = Math.max(0, v.body.vx);
      } else if (v.body.x > maxX) {
        v.body.x = maxX;
        v.body.vx = Math.min(0, v.body.vx);
      }
    } else if (
      carElevY !== null &&
      refCarY < 1.0 &&
      carElevY > 0.85 &&
      (v.body.z < DIGHA_AIIMS_ELEVATED_Z_MIN || v.body.z > DIGHA_AIIMS_ELEVATED_Z_MAX)
    ) {
      const sideSign = v.body.x >= DIGHA_AIIMS_ELEVATED_X ? 1 : -1;
      v.body.x = DIGHA_AIIMS_ELEVATED_X + sideSign * (DIGHA_AIIMS_ELEVATED_HALF_W + 1.15);
      v.body.vx = 0;
    }
  }

  private findNearestEnterableVehicle(): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestDistSq = 4.9 * 4.9;
    for (const v of this.vehicles) {
      if (v.isPlayerOccupied) continue;
      if (!this.isSameElevation(this.playerY, v.rig.group.position.y)) continue;
      const dx = v.body.x - this.playerX;
      const dz = v.body.z - this.playerZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = v;
      }
    }
    return best;
  }

  private ejectVehicleDriver(target: VehicleEntity): void {
    const exitPos = computeVehicleHijackExitPosition(
      target.body,
      target.spec,
      this.playerX,
      this.playerZ,
    );
    target.hasDriver = false;
    const groundY = groundHeightAt(exitPos.x, exitPos.z, target.rig.group.position.y);
    const awayX = exitPos.x - target.body.x;
    const awayZ = exitPos.z - target.body.z;
    const exitYaw = Math.atan2(-awayX, -awayZ);

    this.particles.spawnBurst(exitPos.x, groundY + 0.6, exitPos.z, 6, 0xdfd3c3, 2.2, 0.7, 0.3, 4);

    if (target.driverKind === 'officer') {
      target.deployedOfficer = true;
      const rig = createHumanoidRig(
        'officer',
        { jacket: 0x1d4ed8, pants: 0x172554, skin: 0xe6b593, hair: 0x261d17, accent: 0xfacc15 },
        this.textures.contactShadowMap,
        !this.isSoftwareGl,
      );
      rig.group.position.set(exitPos.x, groundY, exitPos.z);
      rig.group.rotation.y = Math.atan2(-(this.playerX - exitPos.x), -(this.playerZ - exitPos.z));
      this.scene.add(rig.group);

      this.police.push({
        id: `cop_${++this.entityCounter}`,
        archetype: 'officer',
        rig,
        health: new HealthComponent(65, 0),
        state: 'pursue',
        x: exitPos.x,
        z: exitPos.z,
        yaw: rig.group.rotation.y,
        speed: 5.1,
        walkPhase: 0,
        flankSide: 1,
        windupTimer: 0,
        fireCooldown: 0.75,
        hasAttackToken: false,
        deadCleanupTimer: 0,
      });
      return;
    }

    const archetype = CROWD_CHARACTERS[target.driverPaletteIdx % CROWD_CHARACTERS.length];
    const palette =
      target.driverKind === 'syndicate'
        ? { jacket: 0x18181b, pants: 0x0f172a, skin: 0xdca785, hair: 0x1c1917, accent: 0xef4444 }
        : {
            jacket: archetype.appearance.topColor,
            pants: archetype.appearance.bottomColor,
            skin: archetype.appearance.skin,
            hair: archetype.appearance.hair,
            accent: archetype.appearance.accentColor,
          };
    const rig = createHumanoidRig(
      'civilian',
      palette,
      this.textures.contactShadowMap,
      !this.isSoftwareGl,
      target.driverKind === 'syndicate' ? undefined : archetype.appearance,
    );
    rig.group.position.set(exitPos.x, groundY, exitPos.z);
    rig.group.rotation.y = exitYaw;
    this.scene.add(rig.group);

    const loopIdx = Math.floor(Math.random() * SIDEWALK_LOOPS.length);
    const loop = SIDEWALK_LOOPS[loopIdx];
    const goal = pickRandomReachableSidewalkPoint(exitPos.x, exitPos.z, loop, 18.0);

    this.pedestrians.push({
      id: `ped_hijack_${++this.entityCounter}`,
      archetype,
      rig,
      health: new HealthComponent(55, 0),
      state: 'flee',
      x: exitPos.x,
      z: exitPos.z,
      yaw: exitYaw,
      speed: 1.9,
      walkPhase: 0,
      loopIdx,
      targetX: goal.x,
      targetZ: goal.z,
      idleTimer: 0,
      fleeTimer: 9.5,
      fleeOriginX: target.body.x,
      fleeOriginZ: target.body.z,
      respawnTimer: 0,
      pooledCulled: false,
      lineIndex: 0,
      talkTimer: 0,
      talkPhase: 0,
      bumpCooldown: 0,
    });

    this.alertNearbyPedestrians(target.body.x, target.body.z, 14);
  }

  private handleVehicleInteract(): void {
    if (this.playerMode === 'on_foot') {
      const target = this.findNearestEnterableVehicle();
      if (!target) {
        const stall = findNearestInteractiveMarketStall(MARKET_STALLS, this.playerX, this.playerZ, 5.6);
        if (stall) {
          const eff = MARKET_ITEM_EFFECTS[stall.goods];
          let used = false;
          if (eff.hp > 0 && this.playerHealth.hp < this.playerHealth.maxHp) {
            this.playerHealth.hp = Math.min(this.playerHealth.maxHp, this.playerHealth.hp + eff.hp);
            used = true;
          }
          if (eff.armor > 0 && this.playerHealth.armor < this.playerHealth.maxArmor) {
            this.playerHealth.armor = Math.min(this.playerHealth.maxArmor, this.playerHealth.armor + eff.armor);
            used = true;
          }
          if (eff.ammoRefillFraction > 0) {
            this.weapons.refillReserveAmmo(eff.ammoRefillFraction);
            used = true;
          }
          if (eff.speedBoostSec > 0) {
            this.speedBoostTimer = Math.max(this.speedBoostTimer, eff.speedBoostSec);
            used = true;
          }
          if (eff.score > 0) {
            this.addScore(eff.score);
            used = true;
          }
          if (used) {
            this.particles.spawnBurst(this.playerX, this.playerY + 1.4, this.playerZ, 12, eff.burstColor, 3.8, 0.55, 0.65, -1.2);
            this.sound.playDispatchChirp();
            this.vehicleInteractCooldown = 0.45;
            this.emitHudSnapshot();
          }
        }
        return;
      }

      const wasStolenFromTraffic = target.isAiTraffic || target.isPoliceCruiser;
      if (target.hasDriver) {
        this.ejectVehicleDriver(target);
      }

      target.isPlayerOccupied = true;
      target.isAiTraffic = false;
      target.knockbackTimer = 0;
      this.currentVehicle = target;
      this.playerMode = 'driving';
      this.isAiming = false;
      this.mobileInput.aimToggled = false;
      this.mobileInput.fireHeld = false;
      this.mobileInput.moveX = 0;
      this.mobileInput.moveY = 0;
      this.mobileInput.sprinting = false;
      this.playerRig.group.visible = false;
      this.camYaw = target.body.yaw;
      this.vehicleInteractCooldown = 0.2;
      this.sound.playCarDoor();
      document.body.dataset.mode = 'driving';

      if (wasStolenFromTraffic) {
        this.triggerCrime('steal_car');
        this.addScore(150);
      }
      this.emitHudSnapshot();
    } else if (this.currentVehicle) {
      const v = this.currentVehicle;
      const exitPos = computeLeftDoorExitPosition(v.body, v.spec);
      v.isPlayerOccupied = false;
      v.hasDriver = false;
      // Gently damp vehicle speed when driver hops out
      v.body.vx *= 0.45;
      v.body.vz *= 0.45;

      this.currentVehicle = null;
      this.playerMode = 'on_foot';
      this.mobileInput.throttleHeld = false;
      this.mobileInput.brakeHeld = false;
      this.mobileInput.steerLeftHeld = false;
      this.mobileInput.steerRightHeld = false;
      this.mobileInput.handbrakeHeld = false;
      this.playerX = exitPos.x;
      this.playerZ = exitPos.z;
      this.playerY = groundHeightAt(this.playerX, this.playerZ, v.rig.group.position.y);
      this.playerVy = 0;
      this.playerYaw = v.body.yaw;
      this.playerRig.group.visible = true;
      this.vehicleInteractCooldown = 0.2;
      this.sound.playCarDoor();
      document.body.dataset.mode = 'on_foot';
      this.emitHudSnapshot();
    }
  }

  private updatePlayerDriving(dt: number): void {
    const v = this.currentVehicle;
    if (!v) return;

    const keyThrottle = this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0;
    const keyBrake = this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0;
    let keySteer = 0;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) keySteer += 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) keySteer -= 1;
    const keyHandbrake = this.keysHeld.has('Space');

    const { throttle, brakeReverse, steer, handbrake } = mergeDrivingInputs(
      keyThrottle,
      keyBrake,
      keySteer,
      keyHandbrake,
      this.mobileInput,
    );

    const res = stepVehiclePhysics(v.body, v.spec, { throttle, brakeReverse, steer, handbrake }, dt);
    v.braking = brakeReverse > 0 || handbrake;

    // Keep vehicle inside elevated parapet walls when driving on viaduct/ramps, and outside solid ramp embankments when on ground
    const refCarY = v.rig.group.position.y;
    this.clampVehicleElevatedBounds(v);

    // Solid OBB collisions against aircraft (fuselage + swept wings + Gate 4 parked jet)
    const carJetCol = resolveCircleAircraftCollision(
      v.body.x,
      v.body.z,
      refCarY,
      v.spec.collisionRadius,
      this.getCollidableAircraftList(),
    );
    if (carJetCol.hit) {
      v.body.x = carJetCol.x;
      v.body.z = carJetCol.z;
      const vn = v.body.vx * carJetCol.nx + v.body.vz * carJetCol.nz;
      if (vn < 0) {
        v.body.vx = (v.body.vx - 1.35 * vn * carJetCol.nx) * 0.72;
        v.body.vz = (v.body.vz - 1.35 * vn * carJetCol.nz) * 0.72;
        v.body.forwardSpeed *= 0.52;
        const hitSpd = Math.abs(vn);
        if (hitSpd > 2.8) {
          this.cameraTrauma = Math.min(1, this.cameraTrauma + Math.min(0.45, hitSpd * 0.035));
          this.sound.playCollision(hitSpd);
          this.particles.spawnBurst(v.body.x, refCarY + 1.1, v.body.z, 10, 0xffd166, 5.5, 0.75, 0.36, 11);
        }
      }
    }

    // Solid hull collisions against cruising river ships near water level
    if (refCarY <= 3.8) {
      const carShipCol = resolveCircleShipCollision(
        v.body.x,
        v.body.z,
        refCarY,
        v.spec.collisionRadius,
        this.riverBoats,
        true,
      );
      if (carShipCol.hit) {
        v.body.x = carShipCol.x;
        v.body.z = carShipCol.z;
        const vn = v.body.vx * carShipCol.nx + v.body.vz * carShipCol.nz;
        if (vn < 0) {
          v.body.vx = (v.body.vx - 1.35 * vn * carShipCol.nx) * 0.7;
          v.body.vz = (v.body.vz - 1.35 * vn * carShipCol.nz) * 0.7;
          v.body.forwardSpeed *= 0.5;
          const hitSpd = Math.abs(vn);
          if (hitSpd > 2.4) {
            this.cameraTrauma = Math.min(1, this.cameraTrauma + Math.min(0.4, hitSpd * 0.03));
            this.sound.playCollision(hitSpd);
            this.particles.spawnBurst(v.body.x, refCarY + 0.8, v.body.z, 9, 0xbae6fd, 4.8, 0.8, 0.38, 10);
          }
        }
      }
    }

    // Keep player logical coordinates synced with driver seat
    this.playerX = v.body.x;
    this.playerZ = v.body.z;
    this.playerY = groundHeightAt(v.body.x, v.body.z, refCarY) + 0.7;
    this.playerYaw = v.body.yaw;

    if (res.collided && res.impactSpeed > 4.5) {
      this.cameraTrauma = Math.min(1, this.cameraTrauma + res.impactSpeed * 0.032);
      this.sound.playCollision(res.impactSpeed);
      this.particles.spawnBurst(v.body.x, 0.8, v.body.z, 10, 0xffd166, 6, 0.8, 0.38, 12);
    }

    // Tire drift smoke puffs from rear wheels
    if (v.body.isDrifting && Math.random() < 0.65) {
      const backX = v.body.x + Math.sin(v.body.yaw) * 1.6;
      const backZ = v.body.z + Math.cos(v.body.yaw) * 1.6;
      this.particles.spawnBurst(backX, 0.2, backZ, 2, 0xd8dce4, 1.5, 1.35, 0.55, -1.5, 1.8);
    }

    // Impulse-based 2D Vehicle-to-Vehicle hull collisions (elevation-aware so ground cars never hit elevated road cars)
    for (const other of this.vehicles) {
      if (other === v || other.pooledCulled) continue;
      if (!this.isSameElevation(refCarY, other.rig.group.position.y)) continue;
      const pair = resolveVehiclePairCollision(v.body, v.spec, other.body, other.spec);
      if (!pair.collided) continue;

      if (other.isAiTraffic && pair.impactSpeed > 3.2) {
        other.knockbackTimer = Math.max(other.knockbackTimer, 1.65);
      }

      if (pair.impactSpeed > 3.8) {
        this.cameraTrauma = Math.min(1, this.cameraTrauma + Math.min(0.45, pair.impactSpeed * 0.03));
        this.sound.playCollision(pair.impactSpeed);
        this.particles.spawnBurst(
          pair.contactX,
          refCarY + 0.7,
          pair.contactZ,
          9,
          0xffb703,
          5.2,
          0.75,
          0.34,
          10,
        );
        if (other.isPoliceCruiser && !other.isPlayerOccupied && pair.impactSpeed > 6.5) {
          this.triggerCrime('damage_police');
        }
      }
    }

    // High-speed car impact with pedestrians / police triggers ragdoll + wanted star
    const carSpeed = Math.hypot(v.body.vx, v.body.vz);
    if (carSpeed > 7.0) {
      this.alertNearbyPedestrians(v.body.x, v.body.z, 12.5);
      for (const ped of this.pedestrians) {
        if (ped.health.isDead) continue;
        if (!this.isSameElevation(refCarY, ped.rig.group.position.y)) continue;
        const dist = Math.hypot(ped.x - v.body.x, ped.z - v.body.z);
        if (dist < 2.25) {
          const ko = ped.health.takeDamage(999, v.body.vx * 0.5, v.body.vz * 0.5);
          if (ko.justDied) {
            ped.state = 'ragdoll';
            this.takedowns++;
            this.addScore(100);
            this.hitstopTimer = 0.04;
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
            this.sound.playCollision(carSpeed);
            this.particles.spawnBurst(ped.x, ped.rig.group.position.y + 1.0, ped.z, 12, 0xff595e, 5.5, 0.75, 0.4, 12);
            this.triggerCrime('reckless_hit');
          }
        }
      }
      for (const cop of this.police) {
        if (cop.health.isDead) continue;
        if (!this.isSameElevation(refCarY, cop.rig.group.position.y)) continue;
        const dist = Math.hypot(cop.x - v.body.x, cop.z - v.body.z);
        if (dist < 2.25) {
          const ko = cop.health.takeDamage(95, v.body.vx * 0.5, v.body.vz * 0.5);
          this.particles.spawnBurst(cop.x, cop.rig.group.position.y + 1.0, cop.z, 12, 0x3b82f6, 5.5, 0.75, 0.4, 12);
          if (ko.justDied) {
            cop.state = 'ragdoll';
            cop.hasAttackToken = false;
            this.takedowns++;
            this.addScore(250);
            this.hitstopTimer = 0.05;
            this.triggerCrime('kill_police');
          } else {
            this.triggerCrime('damage_police');
          }
        }
      }
      for (const me of this.missionEnemies) {
        if (me.health.isDead) continue;
        if (!this.isSameElevation(refCarY, me.rig.group.position.y)) continue;
        const dist = Math.hypot(me.x - v.body.x, me.z - v.body.z);
        if (dist < 2.35) {
          const ko = me.health.takeDamage(me.isBoss ? 85 : 120, v.body.vx * 0.5, v.body.vz * 0.5);
          this.particles.spawnBurst(me.x, 1.0, me.z, 14, 0xf59e0b, 5.5, 0.75, 0.4, 12);
          if (ko.justDied) {
            me.markerMesh.visible = false;
            this.takedowns++;
            this.addScore(me.isBoss ? 1000 : 300);
            this.hitstopTimer = 0.05;
            this.sound.playHitMarker(true);
          }
        }
      }
    }

    this.syncVehicleMesh(v, dt);
  }

  private syncVehicleMesh(v: VehicleEntity, dt: number): void {
    const fwdX = -Math.sin(v.body.yaw);
    const fwdZ = -Math.cos(v.body.yaw);
    const halfWB = 1.55;
    const refY = v.rig.group.position.y;
    const frontY = groundHeightAt(v.body.x + fwdX * halfWB, v.body.z + fwdZ * halfWB, refY);
    const rearY = groundHeightAt(v.body.x - fwdX * halfWB, v.body.z - fwdZ * halfWB, refY);
    const centerY = Math.max(groundHeightAt(v.body.x, v.body.z, refY), (frontY + rearY) * 0.5);
    const targetPitch = Math.atan2(frontY - rearY, halfWB * 2);

    v.rig.group.position.set(v.body.x, centerY, v.body.z);
    v.rig.group.rotation.order = 'YXZ';
    v.rig.group.rotation.y = v.body.yaw;
    v.rig.group.rotation.x = THREE.MathUtils.damp(v.rig.group.rotation.x, targetPitch, 14, dt);

    // Subtle body roll into drift/turns
    const targetRoll = THREE.MathUtils.clamp(v.body.lateralSpeed * 0.025, -0.11, 0.11);
    v.rig.bodyGroup.rotation.z = THREE.MathUtils.damp(v.rig.bodyGroup.rotation.z, targetRoll, 10, dt);

    // Front wheel steering & all 4 wheels spinning
    for (const p of v.rig.frontWheelPivots) {
      p.rotation.y = v.body.steerAngle;
    }
    for (const w of v.rig.wheelMeshes) {
      w.rotation.x = -v.body.wheelSpin;
    }

    // Brake light glow
    v.rig.brakeLightMat.emissiveIntensity = v.braking ? 2.8 : 0.75;

    // Flashing red/blue police lightbar
    if (v.rig.sirenRedMat && v.rig.sirenBlueMat) {
      const sirenActive = v.isPoliceCruiser && (this.wanted.stars > 0 || v.isPlayerOccupied);
      if (sirenActive) {
        v.sirenPhase += dt * 14;
        const toggle = Math.sin(v.sirenPhase) > 0;
        v.rig.sirenRedMat.emissiveIntensity = toggle ? 3.6 : 0.25;
        v.rig.sirenBlueMat.emissiveIntensity = toggle ? 0.25 : 3.6;
      } else {
        v.rig.sirenRedMat.emissiveIntensity = 0.2;
        v.rig.sirenBlueMat.emissiveIntensity = 0.2;
      }
    }
  }

  // ==================== MODULE 3: COMBAT & WEAPONS SYSTEM ====================
  private updatePlayerCombat(dt: number): void {
    const upd = this.weapons.update(dt);
    if (upd.reloadCompleted) {
      this.sound.playReload();
      this.emitHudSnapshot();
    }

    const spec = this.weapons.getSpec();
    const keyFire = this.keysHeld.has('KeyJ');
    const keyFireJust = this.keysJustPressed.has('KeyJ');
    const quickPunchJust = this.keysJustPressed.has('KeyV');

    // Quick unarmed melee punch via [V] works even if holding a gun
    if (quickPunchJust) {
      this.performPunchAttack(true);
      return;
    }

    const wantsFire = spec.automatic
      ? this.mouseLeftHeld || keyFire || this.mobileInput.fireHeld
      : this.mouseLeftJustPressed || keyFireJust || this.mobileInput.fireJustPressed;

    if (!wantsFire) return;

    // When Free-Hand / Holstered, attack throws a 3-hit boxing punch combo (jab -> cross -> heavy hook)!
    if (this.weapons.holstered) {
      this.performPunchAttack(false);
      return;
    }

    const shot = this.weapons.tryFire(this.isAiming);
    if (!shot.fired) {
      if (shot.dryFire) this.sound.playReload();
      return;
    }

    // Snap character toward aim direction, apply realistic gun recoil kickback & feedback
    this.playerYaw = this.camYaw;
    this.playerRig.weaponRecoilZ = Math.min(0.11, spec.recoilKick * 0.24);
    this.sound.playGunshot(spec.id);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + spec.recoilKick * 0.28);
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + spec.recoilKick * 0.025, -0.25, 0.92);

    // Frighten nearby pedestrians when gunshots ring out
    this.alertNearbyPedestrians(this.playerX, this.playerZ, 34);

    // Raycast from exact camera center (0, 0) with weapon spread
    _ndcCenter.set(
      (Math.random() * 2 - 1) * shot.spread,
      (Math.random() * 2 - 1) * shot.spread,
    );
    this.raycaster.setFromCamera(_ndcCenter, this.camera);
    this.raycaster.far = spec.range;

    // Collect live hit proxies (Pedestrians, Police, Mission Syndicate Enemies, Vehicles, Buildings)
    const targetMeshes = this.hitTargetScratch;
    targetMeshes.length = 0;
    for (let i = 0; i < this.solidHitMeshes.length; i++) {
      targetMeshes.push(this.solidHitMeshes[i]);
    }
    const proxyMap = this.hitProxyMapScratch;
    proxyMap.clear();

    for (const ped of this.pedestrians) {
      if (ped.health.isDead) continue;
      targetMeshes.push(ped.rig.hitProxy);
      proxyMap.set(ped.rig.hitProxy, { kind: 'ped', ref: ped });
    }
    for (const cop of this.police) {
      if (cop.health.isDead) continue;
      targetMeshes.push(cop.rig.hitProxy);
      proxyMap.set(cop.rig.hitProxy, { kind: 'police', ref: cop });
    }
    for (const me of this.missionEnemies) {
      if (me.health.isDead) continue;
      targetMeshes.push(me.rig.hitProxy);
      proxyMap.set(me.rig.hitProxy, { kind: 'mission_enemy', ref: me });
    }
    for (const veh of this.vehicles) {
      for (const hm of veh.rig.hitMeshes) {
        targetMeshes.push(hm);
        proxyMap.set(hm, { kind: 'vehicle', ref: veh });
      }
    }

    this.playerRig.muzzleFlashMesh.getWorldPosition(_rayOrigin);
    const hits = this.raycaster.intersectObjects(targetMeshes, true);

    if (hits.length > 0) {
      const hit = hits[0];
      this.particles.spawnTracer(
        _rayOrigin.x,
        _rayOrigin.y,
        _rayOrigin.z,
        hit.point.x,
        hit.point.y,
        hit.point.z,
      );

      const mapped = proxyMap.get(hit.object);
      if (mapped?.kind === 'ped') {
        const ped = mapped.ref as PedestrianEntity;
        const impX = this.raycaster.ray.direction.x * 5;
        const impZ = this.raycaster.ray.direction.z * 5;
        const dmg = ped.health.takeDamage(spec.damage, impX, impZ);
        this.hitMarkerTimer = 0.16;
        this.sound.playHitMarker(dmg.justDied);
        this.particles.spawnBurst(hit.point.x, hit.point.y, hit.point.z, dmg.justDied ? 14 : 7, 0xff595e, 4.5, 0.65, 0.35, 10);
        if (dmg.justDied) {
          ped.state = 'ragdoll';
          this.takedowns++;
          this.addScore(100);
          this.hitstopTimer = 0.04;
          this.triggerCrime('kill_npc');
        } else {
          ped.state = 'flee';
          ped.fleeTimer = 9;
          ped.fleeOriginX = this.playerX;
          ped.fleeOriginZ = this.playerZ;
          this.triggerCrime('damage_npc');
        }
      } else if (mapped?.kind === 'police') {
        const cop = mapped.ref as PoliceEntity;
        const impX = this.raycaster.ray.direction.x * 5;
        const impZ = this.raycaster.ray.direction.z * 5;
        const dmg = cop.health.takeDamage(spec.damage, impX, impZ);
        this.hitMarkerTimer = 0.18;
        this.sound.playHitMarker(dmg.justDied);
        this.particles.spawnBurst(hit.point.x, hit.point.y, hit.point.z, dmg.justDied ? 16 : 8, 0x38bdf8, 5.2, 0.72, 0.38, 10);
        if (dmg.justDied) {
          cop.state = 'ragdoll';
          cop.hasAttackToken = false;
          this.takedowns++;
          this.addScore(250);
          this.hitstopTimer = 0.055;
          this.triggerCrime('kill_police');
        } else {
          this.triggerCrime('damage_police');
        }
      } else if (mapped?.kind === 'mission_enemy') {
        const me = mapped.ref as MissionEnemyEntity;
        const impX = this.raycaster.ray.direction.x * 5;
        const impZ = this.raycaster.ray.direction.z * 5;
        const dmg = me.health.takeDamage(spec.damage, impX, impZ);
        this.hitMarkerTimer = 0.18;
        this.sound.playHitMarker(dmg.justDied);
        this.particles.spawnBurst(hit.point.x, hit.point.y, hit.point.z, dmg.justDied ? 18 : 8, 0xfbbf24, 5.4, 0.75, 0.4, 10);
        if (dmg.justDied) {
          me.markerMesh.visible = false;
          this.takedowns++;
          this.addScore(me.isBoss ? 1000 : 300);
          this.hitstopTimer = 0.055;
        }
      } else if (mapped?.kind === 'vehicle') {
        this.hitMarkerTimer = 0.1;
        this.particles.spawnBurst(hit.point.x, hit.point.y, hit.point.z, 9, 0xffd166, 5.5, 0.65, 0.3, 12);
      } else {
        // Concrete/asphalt impact sparks
        this.particles.spawnBurst(hit.point.x, hit.point.y, hit.point.z, 6, 0xffe5b4, 4.0, 0.55, 0.28, 12);
      }
    } else {
      _rayDir.copy(this.raycaster.ray.direction).multiplyScalar(42).add(_rayOrigin);
      this.particles.spawnTracer(_rayOrigin.x, _rayOrigin.y, _rayOrigin.z, _rayDir.x, _rayDir.y, _rayDir.z);
    }

    this.emitHudSnapshot();
  }

  private performPunchAttack(allowWhenArmed: boolean): void {
    const punch = this.weapons.tryPunch(allowWhenArmed);
    if (!punch.punched) return;

    const isHeavy = punch.comboStep === 2;
    this.playerYaw = this.camYaw;
    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);

    // Trigger articulated punch combo pose on hero rig
    this.playerRig.punchTimer = punch.duration;
    this.playerRig.punchDuration = punch.duration;
    this.playerRig.punchHand = punch.hand;
    this.playerRig.punchCombo = punch.comboStep;
    this.sound.playPunchSwing();

    // Crisp forward lunge step (solid-clamped against buildings/trees/river)
    const lunge = resolveCircleBuildings(
      this.playerX + fwdX * (isHeavy ? 0.34 : 0.22),
      this.playerZ + fwdZ * (isHeavy ? 0.34 : 0.22),
      0.52,
    );
    this.playerX = lunge.x;
    this.playerZ = lunge.z;

    // Pick closest living target inside front melee arc
    type MeleeHit =
      | { kind: 'ped'; ref: PedestrianEntity; dist: number; nx: number; nz: number }
      | { kind: 'police'; ref: PoliceEntity; dist: number; nx: number; nz: number }
      | { kind: 'mission_enemy'; ref: MissionEnemyEntity; dist: number; nx: number; nz: number };
    let best: MeleeHit | null = null;

    const consider = (
      kind: 'ped' | 'police' | 'mission_enemy',
      ref: PedestrianEntity | PoliceEntity | MissionEnemyEntity,
      tx: number,
      tz: number,
    ) => {
      const dx = tx - this.playerX;
      const dz = tz - this.playerZ;
      const d = Math.hypot(dx, dz);
      if (d > MELEE_PUNCH_RANGE || d < 0.01) return;
      const nx = dx / d;
      const nz = dz / d;
      const dot = nx * fwdX + nz * fwdZ;
      if (dot < MELEE_PUNCH_MIN_DOT) return;
      if (!best || d < best.dist) {
        best = { kind, ref, dist: d, nx, nz } as MeleeHit;
      }
    };

    for (const ped of this.pedestrians) {
      if (!ped.health.isDead && !ped.pooledCulled) consider('ped', ped, ped.x, ped.z);
    }
    for (const cop of this.police) {
      if (!cop.health.isDead) consider('police', cop, cop.x, cop.z);
    }
    for (const me of this.missionEnemies) {
      if (!me.health.isDead) consider('mission_enemy', me, me.x, me.z);
    }

    if (!best) return;
    const hit = best as MeleeHit;
    const impX = hit.nx * punch.knockback;
    const impZ = hit.nz * punch.knockback;
    const hitX = hit.ref.x;
    const hitZ = hit.ref.z;
    const hitY = groundHeightAt(hitX, hitZ) + 1.32;

    this.sound.playPunchHit(isHeavy);
    this.hitMarkerTimer = isHeavy ? 0.22 : 0.16;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (isHeavy ? 0.26 : 0.12));

    if (hit.kind === 'ped') {
      const ped = hit.ref;
      const dmg = ped.health.takeDamage(punch.damage, impX, impZ);
      const pushed = resolveCircleBuildings(ped.x + hit.nx * (isHeavy ? 0.72 : 0.36), ped.z + hit.nz * (isHeavy ? 0.72 : 0.36), 0.44);
      ped.x = pushed.x;
      ped.z = pushed.z;
      applyHumanoidStumble(ped.rig, 0, -(isHeavy ? 1.85 : 1.15));
      this.particles.spawnBurst(hitX, hitY, hitZ, dmg.justDied ? 12 : 6, isHeavy ? 0xffc83d : 0xffe5b4, 4.2, 0.55, 0.28, 10);
      if (dmg.justDied) {
        ped.state = 'ragdoll';
        this.takedowns++;
        this.addScore(120);
        this.hitstopTimer = 0.045;
        this.alertNearbyPedestrians(hitX, hitZ, 16);
        this.triggerCrime('kill_npc');
      } else {
        ped.state = 'flee';
        ped.fleeTimer = 8;
        ped.fleeOriginX = this.playerX;
        ped.fleeOriginZ = this.playerZ;
        this.triggerCrime('damage_npc');
      }
    } else if (hit.kind === 'police') {
      const cop = hit.ref;
      const dmg = cop.health.takeDamage(punch.damage, impX, impZ);
      const pushed = resolveCircleBuildings(cop.x + hit.nx * (isHeavy ? 0.65 : 0.32), cop.z + hit.nz * (isHeavy ? 0.65 : 0.32), 0.46);
      cop.x = pushed.x;
      cop.z = pushed.z;
      applyHumanoidStumble(cop.rig, 0, -(isHeavy ? 1.75 : 1.1));
      this.particles.spawnBurst(hitX, hitY, hitZ, dmg.justDied ? 14 : 7, 0x38bdf8, 4.6, 0.62, 0.3, 10);
      if (dmg.justDied) {
        cop.state = 'ragdoll';
        cop.hasAttackToken = false;
        this.takedowns++;
        this.addScore(280);
        this.hitstopTimer = 0.055;
        this.triggerCrime('kill_police');
      } else {
        this.triggerCrime('damage_police');
      }
    } else {
      const me = hit.ref;
      const dmg = me.health.takeDamage(punch.damage, impX, impZ);
      const pushed = resolveCircleBuildings(me.x + hit.nx * (isHeavy ? 0.6 : 0.3), me.z + hit.nz * (isHeavy ? 0.6 : 0.3), 0.46);
      me.x = pushed.x;
      me.z = pushed.z;
      applyHumanoidStumble(me.rig, 0, -(isHeavy ? 1.7 : 1.05));
      this.particles.spawnBurst(hitX, hitY, hitZ, dmg.justDied ? 14 : 7, 0xfbbf24, 4.6, 0.62, 0.3, 10);
      if (dmg.justDied) {
        me.markerMesh.visible = false;
        this.takedowns++;
        this.addScore(me.isBoss ? 1000 : 320);
        this.hitstopTimer = 0.055;
      }
    }

    this.emitHudSnapshot();
  }

  // ==================== MODULE 4: WANTED MANAGER & POLICE AI ====================
  private triggerCrime(crime: 'damage_npc' | 'kill_npc' | 'steal_car' | 'damage_police' | 'kill_police' | 'reckless_hit'): void {
    const res = this.wanted.reportCrime(crime, { x: this.playerX, z: this.playerZ });
    if (res.starIncreased) {
      this.sound.playDispatchChirp();
      this.emitHudSnapshot();
    }
  }

  private updateWantedAndPolice(dt: number): void {
    // Check if any living police officer or police cruiser currently has clear LOS to the player
    let anySeesPlayer = false;
    let activeUnits = 0;

    for (const cop of this.police) {
      if (cop.health.isDead) continue;
      activeUnits++;
      const d = Math.hypot(this.playerX - cop.x, this.playerZ - cop.z);
      if (d < 46 && hasLineOfSight(cop.x, cop.z, this.playerX, this.playerZ)) {
        anySeesPlayer = true;
      }
    }
    for (const v of this.vehicles) {
      if (!v.isPoliceCruiser || v.isPlayerOccupied) continue;
      activeUnits++;
      const d = Math.hypot(this.playerX - v.body.x, this.playerZ - v.body.z);
      if (d < 52 && hasLineOfSight(v.body.x, v.body.z, this.playerX, this.playerZ)) {
        anySeesPlayer = true;
      }
    }

    const wantedTick = this.wanted.update(
      dt,
      { x: this.playerX, z: this.playerZ },
      anySeesPlayer,
      activeUnits,
    );

    if (wantedTick.shouldSpawnPolice && wantedTick.spawnArchetype) {
      this.spawnPoliceOutOfView(wantedTick.spawnArchetype);
    }

    // Count active attack tokens for fair crowd combat
    let usedTokens = 0;
    for (const cop of this.police) {
      if (!cop.health.isDead && cop.hasAttackToken) usedTokens++;
    }

    const lkp = this.wanted.lastKnownPlayerPos;

    // Update foot Police Officers & SWAT Enforcers
    for (let i = this.police.length - 1; i >= 0; i--) {
      const cop = this.police[i];
      cop.health.update(dt);

      if (cop.health.isDead) {
        cop.state = 'ragdoll';
        cop.hasAttackToken = false;
        cop.deadCleanupTimer += dt;
        updateHumanoidPose(
          cop.rig,
          dt,
          0,
          0,
          false,
          false,
          true,
          cop.health.hitFlashTimer,
          cop.health.deathImpulseX,
          cop.health.deathImpulseZ,
        );
        if (cop.deadCleanupTimer > 9) {
          this.scene.remove(cop.rig.group);
          this.police.splice(i, 1);
        }
        continue;
      }

      // If wanted level cleared, police stand down and despawn out of range
      if (this.wanted.stars === 0) {
        cop.state = 'patrol';
        cop.hasAttackToken = false;
        if (cop.rig.telegraphLaserMesh) cop.rig.telegraphLaserMesh.visible = false;
        cop.deadCleanupTimer += dt;
        if (cop.deadCleanupTimer > 6) {
          this.scene.remove(cop.rig.group);
          this.police.splice(i, 1);
        }
        continue;
      }

      const dxPlayer = this.playerX - cop.x;
      const dzPlayer = this.playerZ - cop.z;
      const distPlayer = Math.hypot(dxPlayer, dzPlayer);
      const seesPlayer = distPlayer < 46 && hasLineOfSight(cop.x, cop.z, this.playerX, this.playerZ);

      const isSwat = cop.archetype === 'swat';
      const engageRange = isSwat ? 26 : 21;
      const moveSpeed = isSwat ? 5.6 : 4.9;

      if (seesPlayer && distPlayer <= engageRange) {
        cop.state = 'engage';
        // SWAT flanks laterally while engaging; Beat Officer holds firing stance
        const aimYaw = Math.atan2(-dxPlayer, -dzPlayer);
        cop.yaw += angleDiff(aimYaw, cop.yaw) * (1 - Math.exp(-10 * dt));

        let strafeSpeed = 0;
        if (isSwat && distPlayer > 8) {
          const rightX = Math.cos(cop.yaw) * cop.flankSide;
          const rightZ = -Math.sin(cop.yaw) * cop.flankSide;
          cop.x += rightX * 2.5 * dt;
          cop.z += rightZ * 2.5 * dt;
          strafeSpeed = 2.5;
          cop.walkPhase += strafeSpeed * dt * 2.2;
        }

        // Acquire attack token before starting windup telegraph
        if (!cop.hasAttackToken && usedTokens < MAX_ATTACK_TOKENS && cop.fireCooldown <= 0) {
          cop.hasAttackToken = true;
          usedTokens++;
          cop.windupTimer = isSwat ? 0.48 : 0.62; // Visible red laser windup telegraph!
          this.sound.playTelegraphCue();
        }

        if (cop.hasAttackToken) {
          cop.windupTimer -= dt;
          if (cop.rig.telegraphLaserMesh) {
            cop.rig.telegraphLaserMesh.visible = cop.windupTimer > 0;
          }
          if (cop.windupTimer <= 0) {
            this.firePoliceShot(cop);
            cop.hasAttackToken = false;
            usedTokens = Math.max(0, usedTokens - 1);
            cop.fireCooldown = isSwat ? 1.15 : 1.55;
          }
        } else {
          if (cop.rig.telegraphLaserMesh) cop.rig.telegraphLaserMesh.visible = false;
          cop.fireCooldown = Math.max(0, cop.fireCooldown - dt);
        }

        const resolved = resolveCircleBuildings(cop.x, cop.z, 0.5);
        cop.x = resolved.x;
        cop.z = resolved.z;
        cop.rig.group.position.set(cop.x, groundHeightAt(cop.x, cop.z), cop.z);
        cop.rig.group.rotation.y = cop.yaw;
        updateHumanoidPose(cop.rig, dt, strafeSpeed, cop.walkPhase, true, false, false, cop.health.hitFlashTimer);
      } else {
        // Pursue player's last known position along streets/sidewalks
        cop.state = seesPlayer ? 'pursue' : 'search';
        if (cop.hasAttackToken) {
          cop.hasAttackToken = false;
          usedTokens = Math.max(0, usedTokens - 1);
        }
        if (cop.rig.telegraphLaserMesh) cop.rig.telegraphLaserMesh.visible = false;
        cop.fireCooldown = Math.max(0, cop.fireCooldown - dt);

        const targetX = seesPlayer ? this.playerX : lkp.x;
        const targetZ = seesPlayer ? this.playerZ : lkp.z;
        let toX = targetX - cop.x;
        let toZ = targetZ - cop.z;
        const distT = Math.hypot(toX, toZ);

        if (distT > 1.8) {
          toX /= distT;
          toZ /= distT;
          // Simple obstacle slide steering when building blocks direct line
          if (!hasLineOfSight(cop.x, cop.z, cop.x + toX * 3.5, cop.z + toZ * 3.5)) {
            const perpX = -toZ * cop.flankSide;
            const perpZ = toX * cop.flankSide;
            toX = toX * 0.35 + perpX * 0.9;
            toZ = toZ * 0.35 + perpZ * 0.9;
            const norm = Math.hypot(toX, toZ) || 1;
            toX /= norm;
            toZ /= norm;
          }
          cop.x += toX * moveSpeed * dt;
          cop.z += toZ * moveSpeed * dt;
          const desiredYaw = Math.atan2(-toX, -toZ);
          cop.yaw += angleDiff(desiredYaw, cop.yaw) * (1 - Math.exp(-9 * dt));
          cop.walkPhase += moveSpeed * dt * 2.1;
        }

        const resolved = resolveCircleBuildings(cop.x, cop.z, 0.5);
        cop.x = resolved.x;
        cop.z = resolved.z;
        cop.rig.group.position.set(cop.x, groundHeightAt(cop.x, cop.z), cop.z);
        cop.rig.group.rotation.y = cop.yaw;
        updateHumanoidPose(cop.rig, dt, distT > 1.8 ? moveSpeed : 0, cop.walkPhase, seesPlayer, false, false, cop.health.hitFlashTimer);
      }
    }
  }

  private firePoliceShot(cop: PoliceEntity): void {
    const isSwat = cop.archetype === 'swat';
    this.sound.playGunshot(isSwat ? 'carbine' : 'sidearm');
    cop.rig.muzzleFlashMesh.visible = true;
    window.setTimeout(() => {
      cop.rig.muzzleFlashMesh.visible = false;
    }, 65);

    const startY = groundHeightAt(cop.x, cop.z) + 1.4;
    const hitChance = this.playerMode === 'driving' ? 0.32 : isSwat ? 0.62 : 0.48;
    const didHit = Math.random() < hitChance;

    const endX = this.playerX + (didHit ? 0 : (Math.random() * 2 - 1) * 2.2);
    const endY = this.playerY + 1.1 + (didHit ? 0 : (Math.random() * 2 - 1) * 0.6);
    const endZ = this.playerZ + (didHit ? 0 : (Math.random() * 2 - 1) * 2.2);

    this.particles.spawnTracer(cop.x, startY, cop.z, endX, endY, endZ, 0xff5a7a);

    if (didHit && !this.playerHealth.isDead) {
      const dmgAmount = isSwat ? 16 : 11;
      const dmg = this.playerHealth.takeDamage(dmgAmount, this.playerX - cop.x, this.playerZ - cop.z);
      this.sound.playPlayerHurt();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.34);
      this.particles.spawnBurst(this.playerX, this.playerY + 1.2, this.playerZ, 8, 0xff3b5c, 4, 0.6, 0.3, 10);
      if (dmg.justDied) {
        this.onPlayerDefeated();
      }
      this.emitHudSnapshot();
    }
  }

  private spawnPoliceOutOfView(archetype: PoliceArchetype): void {
    const camPos = { x: this.camera.position.x, z: this.camera.position.z };
    const camFwd = { x: -Math.sin(this.camYaw), z: -Math.cos(this.camYaw) };

    // Choose an intersection out of player's camera view (or furthest fallback)
    const candidates = INTERSECTIONS.filter((inter) =>
      isPositionOutOfCameraView({ x: inter.x, z: inter.z }, camPos, camFwd, 28, 90),
    );
    const chosen =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : INTERSECTIONS[Math.floor(Math.random() * INTERSECTIONS.length)];

    if (archetype === 'cruiser') {
      const yaw = Math.atan2(-(this.playerX - chosen.x), -(this.playerZ - chosen.z));
      const cruiser = this.spawnVehicle('police', 0xf2f4f8, chosen.x, chosen.z, yaw, false, true);
      cruiser.cruiseSpeed = 17.5;
      return;
    }

    const isSwat = archetype === 'swat';
    const sx = chosen.x + (Math.random() * 2 - 1) * 4;
    const sz = chosen.z + (Math.random() * 2 - 1) * 4;
    const rig = createHumanoidRig(
      isSwat ? 'swat' : 'officer',
      isSwat
        ? { jacket: 0x1e293b, pants: 0x0f172a, skin: 0xdca785, hair: 0x111827, accent: 0x334155 }
        : { jacket: 0x1d4ed8, pants: 0x172554, skin: 0xe6b593, hair: 0x261d17, accent: 0xfacc15 },
      this.textures.contactShadowMap,
      !this.isSoftwareGl,
    );
    rig.group.position.set(sx, groundHeightAt(sx, sz), sz);
    this.scene.add(rig.group);

    this.police.push({
      id: `cop_${++this.entityCounter}`,
      archetype,
      rig,
      health: new HealthComponent(isSwat ? 115 : 65, isSwat ? 35 : 0),
      state: 'pursue',
      x: sx,
      z: sz,
      yaw: Math.atan2(-(this.playerX - sx), -(this.playerZ - sz)),
      speed: isSwat ? 5.6 : 4.9,
      walkPhase: 0,
      flankSide: Math.random() < 0.5 ? -1 : 1,
      windupTimer: 0,
      fireCooldown: 0.8,
      hasAttackToken: false,
      deadCleanupTimer: 0,
    });
  }

  // ==================== MODULE 5: LIVING CITY (TRAFFIC & PEDESTRIANS) ====================
  private updateTrafficLights(dt: number): void {
    stepTrafficLights(this.trafficLights, dt);
    const nsColor = getLightColorForAxis(this.trafficLights.phase, 'ns');
    const ewColor = getLightColorForAxis(this.trafficLights.phase, 'ew');

    for (const rig of this.trafficLightRigs) {
      rig.nsRed.emissiveIntensity = nsColor === 'red' ? 3.2 : 0.05;
      rig.nsYellow.emissiveIntensity = nsColor === 'yellow' ? 3.2 : 0.05;
      rig.nsGreen.emissiveIntensity = nsColor === 'green' ? 3.2 : 0.05;

      rig.ewRed.emissiveIntensity = ewColor === 'red' ? 3.2 : 0.05;
      rig.ewYellow.emissiveIntensity = ewColor === 'yellow' ? 3.2 : 0.05;
      rig.ewGreen.emissiveIntensity = ewColor === 'green' ? 3.2 : 0.05;
    }
  }

  private updateTrafficVehicles(dt: number): void {
    const lkp = this.wanted.lastKnownPlayerPos;

    for (let idx = this.vehicles.length - 1; idx >= 0; idx--) {
      const v = this.vehicles[idx];
      if (v.isPlayerOccupied) continue;

      // Police Cruiser Interceptor AI
      if (v.isPoliceCruiser) {
        if (this.wanted.stars === 0) {
          // Gently coast and clean up abandoned cruisers when wanted is cleared
          stepVehiclePhysics(v.body, v.spec, { throttle: 0, brakeReverse: 0.4, steer: 0, handbrake: false }, dt);
          this.syncVehicleMesh(v, dt);
          continue;
        }
        const toX = lkp.x - v.body.x;
        const toZ = lkp.z - v.body.z;
        const dist = Math.hypot(toX, toZ);
        const desiredYaw = Math.atan2(-toX, -toZ);
        const diff = angleDiff(desiredYaw, v.body.yaw);
        const steer = THREE.MathUtils.clamp(diff * 1.8, -1, 1);

        const shouldBrake = dist < 13.5;
        stepVehiclePhysics(
          v.body,
          v.spec,
          {
            throttle: shouldBrake ? 0 : 0.78,
            brakeReverse: shouldBrake && v.body.forwardSpeed > 1 ? 0.9 : 0,
            steer,
            handbrake: false,
          },
          dt,
        );
        v.braking = shouldBrake;
        this.syncVehicleMesh(v, dt);

        // Deploy foot officer once cruiser intercepts near player
        if (dist < 17 && !v.deployedOfficer && this.police.length < 8) {
          v.deployedOfficer = true;
          v.hasDriver = false;
          const exitPos = computeLeftDoorExitPosition(v.body, v.spec);
          const rig = createHumanoidRig(
            'officer',
            { jacket: 0x1d4ed8, pants: 0x172554, skin: 0xe6b593, hair: 0x261d17, accent: 0xfacc15 },
            this.textures.contactShadowMap,
            !this.isSoftwareGl,
          );
          rig.group.position.set(exitPos.x, groundHeightAt(exitPos.x, exitPos.z), exitPos.z);
          this.scene.add(rig.group);
          this.police.push({
            id: `cop_${++this.entityCounter}`,
            archetype: 'officer',
            rig,
            health: new HealthComponent(65, 0),
            state: 'pursue',
            x: exitPos.x,
            z: exitPos.z,
            yaw: desiredYaw,
            speed: 5.0,
            walkPhase: 0,
            flankSide: 1,
            windupTimer: 0,
            fireCooldown: 0.7,
            hasAttackToken: false,
            deadCleanupTimer: 0,
          });
        }

        // Resolve police cruiser against other vehicles (elevation-aware)
        this.clampVehicleElevatedBounds(v);
        for (const other of this.vehicles) {
          if (other === v || other.isPlayerOccupied || other.pooledCulled) continue;
          if (!this.isSameElevation(v.rig.group.position.y, other.rig.group.position.y)) continue;
          const pair = resolveVehiclePairCollision(v.body, v.spec, other.body, other.spec);
          if (pair.collided && other.isAiTraffic && pair.impactSpeed > 3.5) {
            other.knockbackTimer = Math.max(other.knockbackTimer, 1.4);
          }
        }
        continue;
      }

      // Parked hero / abandoned cars coast to a stop with hull collision
      if (!v.isAiTraffic) {
        if (Math.abs(v.body.forwardSpeed) > 0.1 || Math.abs(v.body.lateralSpeed) > 0.1) {
          stepVehiclePhysics(v.body, v.spec, { throttle: 0, brakeReverse: 0.35, steer: 0, handbrake: false }, dt);
        } else {
          resolveVehicleHullBuildings(v.body, v.spec);
        }
        v.braking = false;
        this.syncVehicleMesh(v, dt);
        continue;
      }

      // If AI traffic car was knocked off its spline by a crash, simulate free rigid-body skid physics
      if (v.knockbackTimer > 0) {
        v.knockbackTimer = Math.max(0, v.knockbackTimer - dt);
        stepVehiclePhysics(v.body, v.spec, { throttle: 0, brakeReverse: 0.45, steer: 0, handbrake: false }, dt);
        this.clampVehicleElevatedBounds(v);
        v.braking = true;
        this.syncVehicleMesh(v, dt);
        if (v.knockbackTimer <= 0) {
          const spline = JP_GANGA_ROAD_SPLINES[v.splineIdx];
          let bestDist = v.splineDistance;
          let bestSepSq = Infinity;
          const samples = 24;
          for (let s = 0; s < samples; s++) {
            const d = (spline.totalLength * s) / samples;
            const pt = sampleClosedSpline(spline, d);
            const sepSq = (pt.x - v.body.x) ** 2 + (pt.z - v.body.z) ** 2;
            if (sepSq < bestSepSq) {
              bestSepSq = sepSq;
              bestDist = d;
            }
          }
          if (bestSepSq > 196) {
            // Knocked far off-road -> remains wrecked/parked where it landed
            v.isAiTraffic = false;
          } else {
            v.splineDistance = bestDist;
            v.currentSpeed = Math.max(0, v.body.forwardSpeed);
          }
        }
        continue;
      }

      // Closed-Loop Spline Traffic AI (BP_TrafficCar + BP_RoadSpline) with 150m/15,000-unit Distance Pooling
      const poolState = evaluateActorPoolState(
        v.body.x,
        v.body.z,
        this.playerX,
        this.playerZ,
        ACTOR_POOL_CULL_DISTANCE_M,
      );
      v.pooledCulled = !poolState.active;
      v.rig.group.visible = poolState.active;

      const spline = JP_GANGA_ROAD_SPLINES[v.splineIdx];
      const curSample = sampleClosedSpline(spline, v.splineDistance);

      // Skip expensive forward box trace while culled out of range (lightweight VRAM/CPU pooling)
      if (!poolState.active) {
        v.splineDistance = (v.splineDistance + v.cruiseSpeed * 0.5 * dt) % spline.totalLength;
        const farSample = sampleClosedSpline(spline, v.splineDistance);
        v.body.x = farSample.x;
        v.body.z = farSample.z;
        v.body.yaw = farSample.yaw;
        if (v.splineIdx === 12 || v.splineIdx === 13) {
          const ey = getElevatedRoadY(farSample.x, farSample.z);
          v.rig.group.position.y = ey ?? groundHeightAt(farSample.x, farSample.z);
        }
        continue;
      }

      // 1. Red Traffic-Light Trigger Box Overlap Check (skip when flying overhead on elevated road deck)
      const nsLight = getLightColorForAxis(this.trafficLights.phase, 'ns');
      const ewLight = getLightColorForAxis(this.trafficLights.phase, 'ew');
      const isElevatedCar = v.rig.group.position.y > 1.2;
      const inRedLight =
        !isElevatedCar &&
        isOverlappingRedLightTrigger(
          v.body.x,
          v.body.z,
          curSample.dirX,
          curSample.dirZ,
          nsLight,
          ewLight,
          TRAFFIC_LIGHT_TRIGGER_BOXES,
        );

      // 2. Forward Box Trace By Channel (elevation-aware so overhead traffic never stops for ground cars)
      const obstacles: ObstacleBoxCandidate[] = [];
      if (this.isSameElevation(v.rig.group.position.y, this.playerY)) {
        obstacles.push({
          x: this.playerX,
          z: this.playerZ,
          radius: this.playerMode === 'driving' ? 2.1 : 0.75,
        });
      }
      for (const other of this.vehicles) {
        if (other === v || other.pooledCulled) continue;
        if (!this.isSameElevation(v.rig.group.position.y, other.rig.group.position.y)) continue;
        obstacles.push({
          x: other.body.x,
          z: other.body.z,
          radius: other.spec.collisionRadius,
        });
      }
      const bumperX = v.body.x + curSample.dirX * 2.1;
      const bumperZ = v.body.z + curSample.dirZ * 2.1;
      const obstacleDist = forwardBoxTraceObstacles(
        bumperX,
        bumperZ,
        curSample.dirX,
        curSample.dirZ,
        obstacles,
      );

      // 3. Smooth deceleration/acceleration (FInterpTo equivalent) + closed-loop spline advance
      const targetSpeed = computeTrafficTargetSpeed(v.cruiseSpeed, inRedLight, obstacleDist);
      v.currentSpeed = stepSmoothSpeed(v.currentSpeed, targetSpeed, dt);
      v.braking = targetSpeed < v.currentSpeed - 0.5 || inRedLight || obstacleDist !== null;

      v.splineDistance = (v.splineDistance + v.currentSpeed * dt) % spline.totalLength;
      const nextSample = sampleClosedSpline(spline, v.splineDistance);
      const yawDelta = angleDiff(nextSample.yaw, v.body.yaw);

      v.body.x = nextSample.x;
      v.body.z = nextSample.z;
      v.body.yaw += yawDelta * (1 - Math.exp(-12 * dt));
      v.body.vx = nextSample.dirX * v.currentSpeed;
      v.body.vz = nextSample.dirZ * v.currentSpeed;
      v.body.forwardSpeed = v.currentSpeed;
      v.body.lateralSpeed = 0;
      v.body.steerAngle = THREE.MathUtils.clamp(yawDelta * 2.2, -0.45, 0.45);
      v.body.wheelSpin += (v.currentSpeed * dt) / 0.36;

      this.syncVehicleMesh(v, dt);
    }
  }

  private alertNearbyPedestrians(originX: number, originZ: number, radius: number): void {
    for (const ped of this.pedestrians) {
      if (ped.health.isDead || ped.pooledCulled) continue;
      const evalRes = evaluatePedestrianThreat(
        ped.x,
        ped.z,
        originX,
        originZ,
        0,
        true,
        undefined,
        radius,
      );
      if (evalRes.shouldFlee) {
        ped.state = 'flee';
        ped.fleeTimer = 8.0;
        ped.fleeOriginX = originX;
        ped.fleeOriginZ = originZ;
      }
    }
  }

  private updatePedestrians(dt: number): void {
    const playerVehicleSpeed =
      this.playerMode === 'driving' && this.currentVehicle
        ? Math.hypot(this.currentVehicle.body.vx, this.currentVehicle.body.vz)
        : 0;

    for (const ped of this.pedestrians) {
      // Lightweight distance pooling / visibility culling beyond 150m (15,000 UE units)
      const poolState = evaluateActorPoolState(
        ped.x,
        ped.z,
        this.playerX,
        this.playerZ,
        ACTOR_POOL_CULL_DISTANCE_M,
      );
      ped.pooledCulled = !poolState.active;
      ped.rig.group.visible = poolState.active;
      if (!poolState.active) {
        continue;
      }

      ped.health.update(dt);
      if (ped.bumpCooldown > 0) ped.bumpCooldown = Math.max(0, ped.bumpCooldown - dt);
      if (ped.talkTimer > 0) ped.talkTimer = Math.max(0, ped.talkTimer - dt);
      ped.talkPhase += dt;

      if (ped.health.isDead) {
        ped.state = 'ragdoll';
        ped.respawnTimer += dt;
        updateHumanoidPose(
          ped.rig,
          dt,
          0,
          0,
          false,
          false,
          true,
          ped.health.hitFlashTimer,
          ped.health.deathImpulseX,
          ped.health.deathImpulseZ,
        );
        // Recycle pedestrian out of sight after 18s (zero allocation pooling)
        if (ped.respawnTimer > 18) {
          const loop = ped.customLoop ?? SIDEWALK_LOOPS[ped.loopIdx];
          const pt = loop[0];
          if (Math.hypot(pt.x - this.playerX, pt.z - this.playerZ) > 35) {
            ped.health.reset(0);
            ped.state = 'wander';
            ped.x = pt.x;
            ped.z = pt.z;
            const nextGoal = pickRandomReachableSidewalkPoint(pt.x, pt.z, loop, 18.0);
            ped.targetX = nextGoal.x;
            ped.targetZ = nextGoal.z;
            ped.respawnTimer = 0;
            ped.rig.ragdollTimer = 0;
            ped.rig.ragdollPitch = 0;
            ped.rig.ragdollRoll = 0;
          }
        }
        continue;
      }

      // Close active conversation gracefully if player walks far away
      if (this.activeTalkPedId === ped.id) {
        const dPlayer = Math.hypot(ped.x - this.playerX, ped.z - this.playerZ);
        if (dPlayer > 6.8 || this.playerMode !== 'on_foot') {
          this.activeTalkPedId = null;
          this.activeDialogue = null;
          this.activeDialogueTimer = 0;
        }
      }

      // Speeding player vehicle threat detection within 800-unit equivalent radius
      if (ped.state !== 'flee' && playerVehicleSpeed > 0) {
        const threat = evaluatePedestrianThreat(
          ped.x,
          ped.z,
          this.playerX,
          this.playerZ,
          playerVehicleSpeed,
          false,
        );
        if (threat.shouldFlee) {
          ped.state = 'flee';
          ped.fleeTimer = 7.5;
          ped.fleeOriginX = this.playerX;
          ped.fleeOriginZ = this.playerZ;
        }
      }

      if (ped.state === 'flee') {
        ped.fleeTimer -= dt;
        const awayX = ped.x - ped.fleeOriginX;
        const awayZ = ped.z - ped.fleeOriginZ;
        const len = Math.hypot(awayX, awayZ) || 1;
        const runSpd = PED_FLEE_SPEED_MPS;
        ped.x += (awayX / len) * runSpd * dt;
        ped.z += (awayZ / len) * runSpd * dt;
        const resolved = resolveCircleBuildings(ped.x, ped.z, 0.45);
        ped.x = resolved.x;
        ped.z = resolved.z;

        const targetYaw = Math.atan2(-(awayX / len), -(awayZ / len));
        ped.yaw += angleDiff(targetYaw, ped.yaw) * (1 - Math.exp(-10 * dt));
        ped.walkPhase += runSpd * dt * 2.4;

        ped.rig.group.position.set(ped.x, groundHeightAt(ped.x, ped.z), ped.z);
        ped.rig.group.rotation.y = ped.yaw;
        updateHumanoidPose(
          ped.rig,
          dt,
          runSpd,
          ped.walkPhase,
          false,
          true,
          false,
          ped.health.hitFlashTimer,
          0,
          0,
          false,
          ped.talkPhase,
        );

        if (ped.fleeTimer <= 0) {
          ped.state = 'wander';
          const loop = ped.customLoop ?? SIDEWALK_LOOPS[ped.loopIdx];
          const nextGoal = pickRandomReachableSidewalkPoint(ped.x, ped.z, loop, 18.0);
          ped.targetX = nextGoal.x;
          ped.targetZ = nextGoal.z;
        }
        continue;
      }

      if (ped.state === 'idle') {
        ped.idleTimer -= dt;
        if (this.activeTalkPedId === ped.id) {
          const facePlayerYaw = Math.atan2(-(this.playerX - ped.x), -(this.playerZ - ped.z));
          ped.yaw += angleDiff(facePlayerYaw, ped.yaw) * (1 - Math.exp(-7 * dt));
          ped.rig.headGroup.rotation.y = 0;
        } else if (ped.talkTimer > 0) {
          ped.rig.headGroup.rotation.y = Math.sin(ped.talkPhase * 2.5) * 0.14;
        } else {
          ped.rig.headGroup.rotation.y = Math.sin(this.elapsedTime * 1.8 + ped.walkPhase) * 0.35;
        }
        ped.rig.group.position.set(ped.x, groundHeightAt(ped.x, ped.z), ped.z);
        ped.rig.group.rotation.y = ped.yaw;
        updateHumanoidPose(
          ped.rig,
          dt,
          0,
          ped.walkPhase,
          false,
          false,
          false,
          ped.health.hitFlashTimer,
          0,
          0,
          ped.talkTimer > 0,
          ped.talkPhase,
          ped.archetype.greetingAnim,
        );
        if (ped.idleTimer <= 0 && this.activeTalkPedId !== ped.id) {
          ped.rig.headGroup.rotation.y = 0;
          ped.state = 'wander';
        }
        continue;
      }

      // 'wander' toward random reachable sidewalk NavMesh point (GetRandomReachablePointInRadius)
      const dx = ped.targetX - ped.x;
      const dz = ped.targetZ - ped.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.1) {
        const loop = ped.customLoop ?? SIDEWALK_LOOPS[ped.loopIdx];
        const nextGoal = pickRandomReachableSidewalkPoint(ped.x, ped.z, loop, 18.0);
        ped.targetX = nextGoal.x;
        ped.targetZ = nextGoal.z;
        if (Math.random() < 0.34) {
          ped.state = 'idle';
          ped.idleTimer = 1.8 + Math.random() * 2.6;
        }
      } else {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        ped.x += dirX * ped.speed * dt;
        ped.z += dirZ * ped.speed * dt;
        const resolved = resolveCircleBuildings(ped.x, ped.z, 0.42);
        ped.x = resolved.x;
        ped.z = resolved.z;

        const targetYaw = Math.atan2(-dirX, -dirZ);
        ped.yaw += angleDiff(targetYaw, ped.yaw) * (1 - Math.exp(-8 * dt));
        ped.walkPhase += ped.speed * dt * 2.3;
      }

      ped.rig.group.position.set(ped.x, groundHeightAt(ped.x, ped.z), ped.z);
      ped.rig.group.rotation.y = ped.yaw;
      updateHumanoidPose(
        ped.rig,
        dt,
        ped.speed,
        ped.walkPhase,
        false,
        false,
        false,
        ped.health.hitFlashTimer,
        0,
        0,
        ped.talkTimer > 0,
        ped.talkPhase,
        ped.archetype.greetingAnim,
      );
    }

    // Pedestrian-to-Pedestrian mass-weighted separation & spontaneous street chats!
    for (let i = 0; i < this.pedestrians.length; i++) {
      const a = this.pedestrians[i];
      if (a.pooledCulled || a.health.isDead) continue;
      for (let j = i + 1; j < this.pedestrians.length; j++) {
        const b = this.pedestrians[j];
        if (b.pooledCulled || b.health.isDead) continue;
        const col = resolveActorActorCollision(
          a.x,
          a.z,
          0.42,
          b.x,
          b.z,
          0.42,
          a.archetype.mass,
          b.archetype.mass,
        );
        if (!col.collided) continue;
        a.x = col.ax;
        a.z = col.az;
        b.x = col.bx;
        b.z = col.bz;
        a.rig.group.position.set(a.x, groundHeightAt(a.x, a.z), a.z);
        b.rig.group.position.set(b.x, groundHeightAt(b.x, b.z), b.z);
        if (a.state === 'wander' && b.state === 'wander' && a.bumpCooldown <= 0 && b.bumpCooldown <= 0) {
          applyHumanoidStumble(a.rig, -col.normalX * 0.25, -col.normalZ * 0.25);
          applyHumanoidStumble(b.rig, col.normalX * 0.25, col.normalZ * 0.25);
          a.bumpCooldown = 4.0;
          b.bumpCooldown = 4.0;
          // Occasionally pause face-to-face to chat naturally
          if (Math.random() < 0.28) {
            a.state = 'idle';
            b.state = 'idle';
            a.idleTimer = 3.2;
            b.idleTimer = 3.2;
            a.talkTimer = 3.0;
            b.talkTimer = 3.0;
            a.yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
            b.yaw = Math.atan2(-(a.x - b.x), -(a.z - b.z));
          }
        }
      }
    }
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        window.localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // Ignore storage errors
      }
    }
  }

  private onPlayerDefeated(): void {
    this.deathDelayTimer = 0.65;
    this.exitPointerLockSafe();
    this.sound.silenceLoops();
  }

  private finalizeGameOver(reason: 'wasted' | 'busted'): void {
    this.gameOverReason = reason;
    this.setPhase('gameover');
    this.onGameOver({
      playerName: this.playerName,
      playMode: this.playMode,
      score: this.score,
      bestScore: this.bestScore,
      peakWantedStars: this.wanted.peakStars,
      takedowns: this.takedowns,
      survivalSeconds: Math.round(this.elapsedTime),
      reason,
    });
  }

  // ==================== MODULE 6: PATNA STORY CAMPAIGN MISSIONS ====================
  private spawnMissionVehicle(sp: MissionVehicleSpawn): void {
    for (const v of this.vehicles) {
      v.isMissionVehicle = false;
    }
    const veh = this.spawnVehicle(sp.variant, sp.color, sp.x, sp.z, sp.yaw, false, false);
    veh.isMissionVehicle = true;
    veh.hasDriver = true;
    veh.driverKind = 'syndicate';
  }

  private spawnMissionTargets(spawns: MissionTargetSpawn[]): void {
    for (const old of this.missionEnemies) {
      this.scene.remove(old.rig.group);
    }
    this.missionEnemies = [];

    for (const sp of spawns) {
      const isBoss = Boolean(sp.isBoss);
      const rig = createHumanoidRig(
        isBoss ? 'swat' : 'officer',
        isBoss
          ? { jacket: 0x7f1d1d, pants: 0x18181b, skin: 0xcf9572, hair: 0x1c1917, accent: 0xfbbf24 }
          : { jacket: 0x991b1b, pants: 0x1f2937, skin: 0xdca785, hair: 0x1c1917, accent: 0xf59e0b },
        this.textures.contactShadowMap,
        !this.isSoftwareGl,
      );

      // Floating amber/crimson diamond marker above Syndicate target head for clear readability
      const markerMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(isBoss ? 0.36 : 0.26, 0),
        new THREE.MeshBasicMaterial({ color: isBoss ? 0xffbe0b : 0xff4d6d }),
      );
      markerMesh.position.set(0, 2.35, 0);
      rig.group.add(markerMesh);
      rig.group.position.set(sp.x, groundHeightAt(sp.x, sp.z), sp.z);
      this.scene.add(rig.group);

      this.missionEnemies.push({
        id: `m_enemy_${++this.entityCounter}`,
        label: sp.label,
        isBoss,
        rig,
        markerMesh,
        health: new HealthComponent(isBoss ? 180 : 75, isBoss ? 60 : 0),
        x: sp.x,
        z: sp.z,
        yaw: Math.atan2(-(this.playerX - sp.x), -(this.playerZ - sp.z)),
        walkPhase: 0,
        fireCooldown: 1.0 + Math.random() * 0.6,
        deadCleanupTimer: 0,
      });
    }
  }

  private updateStoryMissions(dt: number): void {
    let aliveTargets = 0;

    // Update active Syndicate mission enemies
    for (let i = this.missionEnemies.length - 1; i >= 0; i--) {
      const me = this.missionEnemies[i];
      me.health.update(dt);

      if (me.health.isDead) {
        me.markerMesh.visible = false;
        me.deadCleanupTimer += dt;
        updateHumanoidPose(
          me.rig,
          dt,
          0,
          0,
          false,
          false,
          true,
          me.health.hitFlashTimer,
          me.health.deathImpulseX,
          me.health.deathImpulseZ,
        );
        if (me.deadCleanupTimer > 12) {
          this.scene.remove(me.rig.group);
          this.missionEnemies.splice(i, 1);
        }
        continue;
      }

      aliveTargets++;
      me.markerMesh.rotation.y += dt * 3.4;
      me.markerMesh.position.y = 2.32 + Math.sin(this.elapsedTime * 4.5 + i) * 0.14;

      const dx = this.playerX - me.x;
      const dz = this.playerZ - me.z;
      const dist = Math.hypot(dx, dz);
      const aimYaw = Math.atan2(-dx, -dz);
      me.yaw += angleDiff(aimYaw, me.yaw) * (1 - Math.exp(-8 * dt));

      const sees = dist < 34 && hasLineOfSight(me.x, me.z, this.playerX, this.playerZ);
      let moveSpd = 0;
      if (dist > 14 && dist < 44) {
        const inv = 1 / (dist || 1);
        moveSpd = me.isBoss ? 3.8 : 4.2;
        me.x += dx * inv * moveSpd * dt;
        me.z += dz * inv * moveSpd * dt;
        const resolved = resolveCircleBuildings(me.x, me.z, 0.5);
        me.x = resolved.x;
        me.z = resolved.z;
        me.walkPhase += moveSpd * dt * 2.1;
      }

      me.rig.group.position.set(me.x, groundHeightAt(me.x, me.z), me.z);
      me.rig.group.rotation.y = me.yaw;
      updateHumanoidPose(me.rig, dt, moveSpd, me.walkPhase, sees, false, false, me.health.hitFlashTimer);

      if (sees && dist < 28) {
        me.fireCooldown -= dt;
        if (me.fireCooldown <= 0) {
          me.fireCooldown = me.isBoss ? 1.05 : 1.55;
          this.sound.playGunshot(me.isBoss ? 'carbine' : 'smg');
          const startY = groundHeightAt(me.x, me.z) + 1.4;
          const hitChance = this.playerMode === 'driving' ? 0.26 : me.isBoss ? 0.5 : 0.36;
          const didHit = Math.random() < hitChance;
          const endX = this.playerX + (didHit ? 0 : (Math.random() * 2 - 1) * 2.2);
          const endY = this.playerY + 1.1;
          const endZ = this.playerZ + (didHit ? 0 : (Math.random() * 2 - 1) * 2.2);
          this.particles.spawnTracer(me.x, startY, me.z, endX, endY, endZ, 0xffbe0b);
          if (didHit && !this.playerHealth.isDead) {
            const dmg = this.playerHealth.takeDamage(me.isBoss ? 13 : 9, this.playerX - me.x, this.playerZ - me.z);
            this.sound.playPlayerHurt();
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.24);
            if (dmg.justDied) {
              this.onPlayerDefeated();
            }
          }
        }
      }
    }

    const missionVehicle = this.vehicles.find((v) => v.isMissionVehicle) ?? null;
    const isDrivingMissionVehicle = Boolean(this.currentVehicle?.isMissionVehicle);

    const res = this.story.update({
      dt,
      playerX: this.playerX,
      playerZ: this.playerZ,
      isDriving: this.playerMode === 'driving',
      isDrivingMissionVehicle,
      missionVehiclePos: missionVehicle
        ? { x: missionVehicle.body.x, z: missionVehicle.body.z }
        : null,
      wantedStars: this.wanted.stars,
      activeMissionTargetsRemaining: aliveTargets,
    });

    if (res.spawnTargets) {
      this.spawnMissionTargets(res.spawnTargets);
    }

    if (res.spawnVehicle) {
      this.spawnMissionVehicle(res.spawnVehicle);
    }

    if (res.enforceMinWantedStars && this.wanted.stars < res.enforceMinWantedStars) {
      while (this.wanted.stars < res.enforceMinWantedStars) {
        this.wanted.reportCrime('steal_car', { x: this.playerX, z: this.playerZ });
      }
      this.sound.playDispatchChirp();
    }

    if (res.missionCompleted) {
      if (res.rewardEarned > 0) this.addScore(res.rewardEarned);
      if (res.refillArmor) {
        this.playerHealth.armor = this.playerHealth.maxArmor;
      }
      this.sound.playDispatchChirp();
      this.particles.spawnBurst(this.playerX, this.playerY + 1.5, this.playerZ, 18, 0xffd166, 6.5, 0.95, 0.75, 4);
      this.emitHudSnapshot();
    } else if (res.stepChanged) {
      this.sound.playDispatchChirp();
      this.emitHudSnapshot();
    }

    // Update 3D glowing golden checkpoint beacon
    const step = this.story.getCurrentStep();
    let beaconPos =
      !this.story.campaignComplete && step?.targetPos && step.kind !== 'eliminate_targets'
        ? step.targetPos
        : null;
    if (
      !this.story.campaignComplete &&
      missionVehicle &&
      (step?.kind === 'hijack_vehicle' || (step?.requireTargetVehicle && !isDrivingMissionVehicle))
    ) {
      beaconPos = { x: missionVehicle.body.x, z: missionVehicle.body.z };
    }

    if (beaconPos) {
      const tx = beaconPos.x;
      const tz = beaconPos.z;
      this.missionBeaconGroup.visible = true;
      this.missionBeaconGroup.position.set(tx, groundHeightAt(tx, tz), tz);
      const pulse = 1 + Math.sin(this.elapsedTime * 4.2) * 0.1;
      this.missionBeaconRing.scale.set(pulse, pulse, 1);
      this.missionBeaconDiamond.rotation.y += dt * 2.4;
      this.missionBeaconDiamond.position.y = 4.6 + Math.sin(this.elapsedTime * 3.0) * 0.45;
    } else {
      this.missionBeaconGroup.visible = false;
    }
  }

  private emitHudSnapshot(): void {
    const spec = this.weapons.getSpec();
    const slot = this.weapons.getSlot();
    const nearCar = this.playerMode === 'on_foot' ? this.findNearestEnterableVehicle() : null;

    let aliveMissionTargets = 0;
    for (const me of this.missionEnemies) {
      if (!me.health.isDead) aliveMissionTargets++;
    }
    const missionVehicle = this.vehicles.find((v) => v.isMissionVehicle) ?? null;
    const isDrivingMissionVehicle = Boolean(this.currentVehicle?.isMissionVehicle);
    const rawMissionHud =
      this.playMode === 'story'
        ? this.story.getHudState(
            this.playerX,
            this.playerZ,
            aliveMissionTargets,
            missionVehicle ? { x: missionVehicle.body.x, z: missionVehicle.body.z } : null,
            isDrivingMissionVehicle,
          )
        : null;
    const missionHud = rawMissionHud
      ? {
          ...rawMissionHud,
          dialogue: formatPlayerDialogue(rawMissionHud.dialogue, this.playerName),
        }
      : null;

    const blips: MinimapBlip[] = [];
    for (const v of this.vehicles) {
      if (v.isPlayerOccupied) continue;
      blips.push({
        x: v.body.x,
        z: v.body.z,
        kind: v.isPoliceCruiser
          ? 'police'
          : this.playMode === 'story' && v.isMissionVehicle
            ? 'mission_waypoint'
            : !v.isAiTraffic
              ? 'hero_car'
              : 'vehicle',
        yaw: v.body.yaw,
        alert: v.isPoliceCruiser && this.wanted.stars > 0,
      });
    }
    for (const cop of this.police) {
      if (cop.health.isDead) continue;
      blips.push({ x: cop.x, z: cop.z, kind: 'police', alert: true });
    }
    if (this.playMode === 'story') {
      for (const me of this.missionEnemies) {
        if (me.health.isDead) continue;
        blips.push({ x: me.x, z: me.z, kind: 'mission_target', alert: me.isBoss });
      }
      if (missionHud?.targetPos && aliveMissionTargets === 0) {
        blips.push({
          x: missionHud.targetPos.x,
          z: missionHud.targetPos.z,
          kind: 'mission_waypoint',
        });
      }
    }

    blips.push({ x: this.trainState.x, z: this.trainState.z, kind: 'train' });
    for (const jet of this.aircraftStates) {
      blips.push({ x: jet.x, z: jet.z, kind: 'aircraft', yaw: jet.yaw });
    }
    for (const boat of this.riverBoats) {
      blips.push({ x: boat.x, z: boat.z, kind: 'boat' });
    }
    blips.push({ x: AIRPORT_TERMINAL_POS.x + 25, z: AIRPORT_RUNWAY_Z - 14, kind: 'landmark', label: 'AIR' });
    blips.push({ x: STATION_X, z: RAILWAY_Z - 20, kind: 'landmark', label: 'STN' });
    blips.push({ x: MARKET_CENTER.x, z: MARKET_CENTER.z, kind: 'landmark', label: 'MKT' });
    blips.push({ x: 0, z: EXPRESSWAY_Z - 16, kind: 'landmark', label: 'NH31' });

    const speedKmh = this.currentVehicle
      ? Math.round(Math.abs(this.currentVehicle.body.forwardSpeed) * 3.6)
      : 0;

    const talkTarget = this.playerMode === 'on_foot' ? this.findNearestTalkablePed() : null;
    const talkPrompt = talkTarget ? `Talk to ${talkTarget.archetype.name}` : null;

    this.onHudUpdate({
      phase: this.phase,
      playerName: this.playerName,
      playerMode: this.playerMode,
      health: Math.round(this.playerHealth.hp),
      maxHealth: this.playerHealth.maxHp,
      armor: Math.round(this.playerHealth.armor),
      maxArmor: this.playerHealth.maxArmor,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      takedowns: this.takedowns,
      elapsedTime: Math.round(this.elapsedTime),
      wantedStars: this.wanted.stars,
      peakWantedStars: this.wanted.peakStars,
      wantedEvading: this.wanted.stars > 0 && !this.wanted.inLineOfSight,
      wantedCooldownRatio: this.wanted.getCooldownRatio(),
      weaponId: spec.id,
      weaponName: this.weapons.holstered ? 'Free Hand' : spec.name,
      weaponRole: this.weapons.holstered ? 'Punch · Click / [V]' : spec.role,
      isHolstered: this.weapons.holstered,
      ammoInMag: slot.ammoInMag,
      ammoReserve: slot.ammoReserve,
      isReloading: this.weapons.isReloading,
      reloadProgress: this.weapons.getReloadProgress(),
      isAiming: this.isAiming && !this.weapons.holstered,
      hitMarkerTimer: this.hitMarkerTimer,
      crosshairSpread:
        (this.isAiming ? spec.adsSpread : spec.hipSpread) +
        this.weapons.bloomSpread +
        this.playerSpeed * 0.002,
      interactPrompt: nearCar
        ? `Enter ${nearCar.spec.name}`
        : (() => {
            if (this.playerMode !== 'on_foot') return null;
            const stall = findNearestInteractiveMarketStall(MARKET_STALLS, this.playerX, this.playerZ, 5.6);
            if (!stall) return null;
            const eff = MARKET_ITEM_EFFECTS[stall.goods];
            return `${eff.itemLabel} (${eff.summary})`;
          })(),
      talkPrompt,
      activeDialogue: this.activeDialogue,
      vehicleName: this.currentVehicle ? this.currentVehicle.spec.name : null,
      vehicleSpeedKmh: speedKmh,
      vehicleGear: this.currentVehicle ? getVehicleGearLabel(this.currentVehicle.body.forwardSpeed) : 'N',
      vehicleDrifting: this.currentVehicle ? this.currentVehicle.body.isDrifting : false,
      radioStation: this.sound.getRadioStationName(),
      weatherLabel: this.currentWeather.weatherLabel,
      timeLabel: this.currentWeather.timeLabel,
      rainActive: this.currentWeather.rainIntensity > 0.15,
      muted: this.sound.muted,
      pointerLocked: this.pointerLocked,
      dispatchBanner: this.wanted.lastDispatchText,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      blips,
      playMode: this.playMode,
      mission: missionHud,
      gameOverReason: this.gameOverReason,
    });
  }

  private getCollidableAircraftList(): Array<{
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    stateRef?: AircraftState;
  }> {
    const g4Bay = AIRPORT_PARKING_BAYS[3];
    return [
      ...this.aircraftStates.map((jet) => ({
        id: jet.id,
        x: jet.x,
        y: jet.y,
        z: jet.z,
        yaw: jet.yaw,
        stateRef: jet,
      })),
      ...(g4Bay
        ? [{ id: 'patna_jet_g4', x: g4Bay.x, y: 0.42, z: g4Bay.z, yaw: -Math.PI / 2 }]
        : []),
    ];
  }

  private updateDynamicWorldSystems(dt: number): void {
    stepTrainState(this.trainState, dt, STATION_X, RAIL_CROSSING_XS);
    if (this.landmarks?.trainGroup) {
      this.landmarks.trainGroup.position.set(this.trainState.x, 0, this.trainState.z);
      this.landmarks.trainHeadlight.color.setHex(this.trainState.headlightIntensity > 0.8 ? 0xfefce8 : 0xfde68a);
      const blink = Math.floor(this.worldAnimClock * 5) % 2 === 0;
      for (const gate of this.landmarks.crossingGates) {
        const closure = computeCrossingGateClosure(this.trainState.x, gate.x);
        const targetAngle = (1 - closure) * 1.32;
        gate.armLeft.rotation.z = targetAngle;
        gate.armRight.rotation.z = -targetAngle;
        gate.bulbMat.emissiveIntensity = closure > 0.05 && blink ? 1.8 : 0.08;
      }
    }

    if (this.phase === 'playing') {
      const tx = this.trainState.x;
      const tz = this.trainState.z;
      const pushActor = (ax: number, az: number, radius: number): number | null => {
        if (Math.abs(ax - tx) < TRAIN_HALF_LENGTH + radius && Math.abs(az - tz) < TRAIN_HALF_WIDTH + radius) {
          return az >= tz ? tz + TRAIN_HALF_WIDTH + radius + 0.15 : tz - TRAIN_HALF_WIDTH - radius - 0.15;
        }
        return null;
      };
      if (this.playerMode === 'on_foot') {
        const nz = pushActor(this.playerX, this.playerZ, 0.55);
        if (nz !== null) {
          this.playerZ = nz;
          this.cameraTrauma = Math.max(this.cameraTrauma, 0.35);
        }
      } else if (this.currentVehicle) {
        const nz = pushActor(this.currentVehicle.body.x, this.currentVehicle.body.z, 2.2);
        if (nz !== null) {
          this.currentVehicle.body.z = nz;
          this.currentVehicle.body.forwardSpeed *= 0.35;
          this.cameraTrauma = Math.max(this.cameraTrauma, 0.55);
        }
      }
    }

    for (let i = 0; i < this.aircraftStates.length; i++) {
      const jet = this.aircraftStates[i];
      stepAircraftState(jet, dt, AIRPORT_RUNWAY_Z, AIRPORT_RUNWAY_MIN_X, AIRPORT_RUNWAY_MAX_X, this.worldAnimClock);
      const rig = this.landmarks?.aircraftRigs[i];
      if (rig) {
        rig.group.position.set(jet.x, jet.y, jet.z);
        rig.group.rotation.set(jet.roll, -jet.yaw, jet.pitch, 'YXZ');
        rig.bodyPivot.position.y = jet.suspensionY + Math.sin(this.worldAnimClock * 38 + i) * jet.impactShake * 0.09;
        rig.gearGroup.visible = jet.gearDown;
        rig.strobeMat.color.setHex(jet.strobeOn ? 0xff2d55 : 0x550000);
        for (const rotor of rig.turbineRotors) {
          rotor.rotation.x = jet.turbineSpin;
        }
        rig.wingGroupL.rotation.x = 0.055 + jet.wingFlex;
        rig.wingGroupR.rotation.x = -0.055 - jet.wingFlex;
        rig.doorMesh.position.set(5.5 + jet.doorAnim * 0.92, 2.46, -1.62 - jet.doorAnim * 0.12);
        rig.landingLightMat.color.setHex(jet.gearDown ? 0xfef9c3 : 0x334155);
      }
      if (jet.touchdownJustHappened) {
        this.particles.spawnBurst(jet.x, 0.9, jet.z, 16, 0xe5e7eb, 6.2, 1.1, 0.85, 0.5);
      }
    }

    // Animate real disembarking & boarding passengers walking between plane airstairs and terminal doors
    const cullDistSq = ACTOR_POOL_CULL_DISTANCE_M * ACTOR_POOL_CULL_DISTANCE_M;
    for (const ap of this.airportPassengers) {
      const jet = this.aircraftStates[ap.bayIdx];
      const bay = AIRPORT_PARKING_BAYS[ap.bayIdx];
      if (!jet || !bay || jet.phase !== 'parked_deboarding') {
        ap.rig.group.visible = false;
        continue;
      }
      const prog = jet.deboardProgress;
      const isDeboarding = prog <= 0.55;
      const phaseNorm = isDeboarding ? prog / 0.55 : (prog - 0.55) / 0.45;
      const staggerStart = ap.slotIdx * 0.11;
      const slotSpan = 0.45;
      const localT = (phaseNorm - staggerStart) / slotSpan;
      if (localT < 0 || localT > 1) {
        ap.rig.group.visible = false;
        continue;
      }
      const t = isDeboarding ? localT : 1 - localT;
      const sideOff = ((ap.slotIdx % 2) - 0.5) * 0.9;
      const px = bay.doorX + (bay.terminalDoorX - bay.doorX) * t + sideOff;
      const pz = bay.doorZ + (bay.terminalDoorZ - bay.doorZ) * t;
      const dxp = px - this.playerX;
      const dzp = pz - this.playerZ;
      if (dxp * dxp + dzp * dzp > cullDistSq) {
        ap.rig.group.visible = false;
        continue;
      }
      ap.rig.group.visible = true;
      const moveDX = isDeboarding ? bay.terminalDoorX - bay.doorX : bay.doorX - bay.terminalDoorX;
      const moveDZ = isDeboarding ? bay.terminalDoorZ - bay.doorZ : bay.doorZ - bay.terminalDoorZ;
      const yaw = Math.atan2(-moveDX, -moveDZ);
      ap.walkPhase += dt * 7.2;
      ap.rig.group.position.set(px, 0.22, pz);
      ap.rig.group.rotation.y = yaw;
      updateHumanoidPose(ap.rig, dt, 1.85, ap.walkPhase, false, false, false, 0, 0, 0);
    }

    stepRiverBoats(this.riverBoats, dt, this.worldAnimClock);
    if (this.landmarks?.riverBoatRigs?.length) {
      for (let i = 0; i < this.riverBoats.length; i++) {
        const b = this.riverBoats[i];
        const rig = this.landmarks.riverBoatRigs[i];
        if (!rig) continue;
        rig.group.position.set(b.x, -0.55 + b.bobY, b.z);
        rig.group.rotation.set(b.roll, b.dir === 1 ? 0 : Math.PI, b.pitch);
        rig.radar.rotation.y = b.radarAngle;
        rig.propeller.rotation.x = b.propSpin;
        const speedRatio = b.speed / Math.max(0.1, b.baseSpeed);
        rig.wake.scale.set(
          0.85 + speedRatio * 0.3 + Math.sin(this.worldAnimClock * 3.5 + i) * 0.05,
          1,
          0.92 + Math.cos(this.worldAnimClock * 2.8 + i) * 0.06,
        );
      }
    } else if (this.landmarks?.riverBoatGroups) {
      for (let i = 0; i < this.riverBoats.length; i++) {
        const b = this.riverBoats[i];
        const bg = this.landmarks.riverBoatGroups[i];
        if (!bg) continue;
        bg.position.set(b.x, -0.55 + b.bobY, b.z);
        bg.rotation.set(b.roll, b.dir === 1 ? 0 : Math.PI, b.pitch);
      }
    }

    if (this.landmarks) {
      this.landmarks.radarDish.rotation.y += dt * 1.45;
      this.landmarks.atcBeaconMat.color.setHex(Math.floor(this.worldAnimClock * 2.1) % 2 === 0 ? 0xff3b30 : 0x450a0a);
      const waveIdx = Math.floor(this.worldAnimClock * 8) % Math.max(1, this.landmarks.runwayEdgeMats.length);
      for (let i = 0; i < this.landmarks.runwayEdgeMats.length; i++) {
        const m = this.landmarks.runwayEdgeMats[i];
        if (i > 1 && i < this.landmarks.runwayEdgeMats.length - 2) {
          m.color.setHex(i === waveIdx ? 0xffffff : 0xfde047);
        }
      }
      if (this.landmarks.marketVendorRigs?.length) {
        for (let i = 0; i < this.landmarks.marketVendorRigs.length; i++) {
          const rig = this.landmarks.marketVendorRigs[i];
          rig.group.getWorldPosition(_v3a);
          const dxv = _v3a.x - this.playerX;
          const dzv = _v3a.z - this.playerZ;
          if (dxv * dxv + dzv * dzv > cullDistSq) {
            rig.group.visible = false;
            continue;
          }
          rig.group.visible = true;
          const phase = this.worldAnimClock * 2.1 + i * 1.15;
          rig.bodyPivot.position.y = 0.92 + Math.sin(phase * 1.3) * 0.018;
          rig.bodyPivot.rotation.y = Math.sin(phase * 0.65) * 0.14;
          rig.headGroup.rotation.y = Math.sin(phase * 0.85 + 0.6) * 0.24;
          rig.rightArmPivot.rotation.x = -0.62 + Math.sin(phase * 1.4) * 0.26;
          rig.rightElbowPivot.rotation.x = -0.58 + Math.cos(phase * 1.4) * 0.22;
          rig.leftArmPivot.rotation.x = -0.32 + Math.sin(phase * 1.1 + 1.5) * 0.14;
        }
      } else {
        for (let i = 0; i < this.landmarks.marketVendors.length; i++) {
          this.landmarks.marketVendors[i].rotation.z = Math.sin(this.worldAnimClock * 2.2 + i * 1.3) * 0.05;
        }
      }
      const fPulse = 0.88 + Math.sin(this.worldAnimClock * 5.2) * 0.14;
      this.landmarks.fountainSpray.scale.set(fPulse, 0.92 + Math.cos(this.worldAnimClock * 6.5) * 0.12, fPulse);
      if (this.landmarks.windsockCone) {
        this.landmarks.windsockCone.rotation.y = Math.sin(this.worldAnimClock * 1.1) * 0.25 + 0.18;
        this.landmarks.windsockCone.rotation.z = Math.sin(this.worldAnimClock * 3.8) * 0.08 - 0.1;
      }
      if (this.landmarks.tunnelFanRotors?.length) {
        for (let i = 0; i < this.landmarks.tunnelFanRotors.length; i++) {
          this.landmarks.tunnelFanRotors[i].rotation.x += dt * (4.8 + (i % 3) * 0.9);
        }
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelSpeech();
    if (this.onVoicesChangedBound && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.removeEventListener?.('voiceschanged', this.onVoicesChangedBound);
      } catch {
        // Ignore
      }
    }
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.unbindEvents();
    this.exitPointerLockSafe();
    this.sound.dispose();
    this.particles.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { CITY_BUILDINGS };
