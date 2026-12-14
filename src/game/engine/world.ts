import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CITY_BUILDINGS,
  INTERSECTIONS,
  ROAD_COORDS,
  ROAD_HALF_WIDTH,
  SIDEWALK_LOOPS,
  createTrafficLightController,
  getIntersection,
  getLanePoint,
  getLightColorForAxis,
  groundHeightAt,
  hasLineOfSight,
  resolveCircleBuildings,
  stepTrafficLights,
} from '../cityLayout';
import type {
  GamePhase,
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
  createVehicleBody,
  getVehicleGearLabel,
  stepVehiclePhysics,
  type VehicleBodyState,
  type VehicleSpec,
} from '../vehiclePhysics';
import { WantedManager, isPositionOutOfCameraView } from '../wantedManager';
import { HealthComponent, WEAPON_ORDER, WeaponSystem } from '../weapons';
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

interface VehicleEntity {
  id: string;
  variant: 'sports' | 'muscle' | 'sedan' | 'police';
  spec: VehicleSpec;
  body: VehicleBodyState;
  rig: VehicleRig;
  isPlayerOccupied: boolean;
  isAiTraffic: boolean;
  isPoliceCruiser: boolean;
  // Traffic AI waypoint state
  curIx: number;
  curIz: number;
  nextIx: number;
  nextIz: number;
  dirX: number;
  dirZ: number;
  cruiseSpeed: number;
  braking: boolean;
  sirenPhase: number;
  deployedOfficer: boolean;
}

interface PedestrianEntity {
  id: string;
  rig: HumanoidRig;
  health: HealthComponent;
  state: PedState;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkPhase: number;
  loopIdx: number;
  nodeIdx: number;
  idleTimer: number;
  fleeTimer: number;
  fleeOriginX: number;
  fleeOriginZ: number;
  respawnTimer: number;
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
  private weapons = new WeaponSystem();
  private trafficLights = createTrafficLightController();
  private trafficLightRigs: TrafficLightRig[] = [];
  private oceanMesh!: THREE.Mesh;
  private solidHitMeshes: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private muzzlePointLight: THREE.PointLight;
  private sunLight: THREE.DirectionalLight;

  // Game State Machine
  private phase: GamePhase = 'title';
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
  private footstepTimer = 0;
  private currentVehicle: VehicleEntity | null = null;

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
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onGameOver = onGameOver;
    this.isSoftwareGl = detectSoftwareWebGL();

    try {
      const saved = window.localStorage.getItem(BEST_SCORE_KEY);
      if (saved) this.bestScore = Math.max(0, parseInt(saved, 10) || 0);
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
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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
    this.scene.fog = new THREE.FogExp2(horizonHex, 0.0026);

    // Calibrated real-world atmospheric sky dome (crisp azure zenith, coastal haze, subtle cirrus clouds, sun halo)
    const sunVec = this.addRealisticAtmosphericSky();

    // Studio IBL environment map for authentic metallic car clearcoat & architectural glass reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.15, 520);

    // 4. Natural Real-World Coastal Daylight Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xaad4f5, 0x6b645c, 1.0);
    this.scene.add(hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1dc, 2.55);
    this.sunLight.position.copy(sunVec).multiplyScalar(110);
    this.sunLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 210;
      const d = 62;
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
    const rimLight = new THREE.DirectionalLight(0x9bc4e8, 0.45);
    rimLight.position.set(-55, 38, -45);
    this.scene.add(rimLight);

    // Muzzle flash transient light
    this.muzzlePointLight = new THREE.PointLight(0xffd27d, 0, 12, 2);
    this.scene.add(this.muzzlePointLight);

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
    this.solidHitMeshes = city.solidHitMeshes;

    this.particles = new ParticlePool();
    this.scene.add(this.particles.mesh);

    // 6. Player & Living City Entities (Realistic real-world wardrobe)
    this.playerRig = createHumanoidRig(
      'player',
      {
        jacket: 0x25384a, // Tailored charcoal-slate bomber jacket
        pants: 0x1f242d, // Dark denim
        skin: 0xdca885,
        hair: 0x211914,
        accent: 0xedeae4, // Off-white tee
      },
      this.textures.contactShadowMap,
      !this.isSoftwareGl,
    );
    this.scene.add(this.playerRig.group);

    this.spawnInitialWorldEntities();
    this.resetPlayerAndManagers();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();

    if (autoStart) {
      this.startGame();
    } else {
      this.setPhase('title');
      this.updateTitleCamera(0);
    }

    this.renderer.render(this.scene, this.camera);
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private addRealisticAtmosphericSky(): THREE.Vector3 {
    // Late-afternoon coastal sun (26 deg elevation, warm directional sunlight)
    const phi = THREE.MathUtils.degToRad(90 - 26);
    const theta = THREE.MathUtils.degToRad(138);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta).normalize();

    const skyGeo = new THREE.SphereGeometry(330, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSunDir: { value: sunDir },
        uZenithColor: { value: new THREE.Color(0x2862a8) },
        uMidSkyColor: { value: new THREE.Color(0x6da4d8) },
        uHorizonColor: { value: new THREE.Color(0xd2dfea) },
        uSunWarmColor: { value: new THREE.Color(0xffe7c4) },
      },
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
          col += vec3(1.0, 0.96, 0.88) * smoothstep(0.9985, 0.9996, sunAmt) * 0.85;

          // Subtle realistic high-altitude coastal cirrus & cumulus wisps
          if (dir.y > 0.03) {
            vec2 uv = dir.xz / (dir.y + 0.18) * 1.45;
            float c = fbm(uv + vec2(2.4, -1.1));
            float cloudMask = smoothstep(0.54, 0.78, c) * smoothstep(0.03, 0.18, dir.y) * (1.0 - smoothstep(0.65, 0.95, dir.y));
            vec3 cloudCol = mix(vec3(0.92, 0.94, 0.97), vec3(1.0, 0.95, 0.88), pow(sunAmt, 2.0) * 0.65);
            col = mix(col, cloudCol, cloudMask * 0.52);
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

  private spawnInitialWorldEntities(): void {
    // Clear previous dynamic entities if resetting
    for (const v of this.vehicles) this.scene.remove(v.rig.group);
    for (const p of this.pedestrians) this.scene.remove(p.rig.group);
    for (const cop of this.police) this.scene.remove(cop.rig.group);
    this.vehicles = [];
    this.pedestrians = [];
    this.police = [];

    // 1. Two Hero Parked Vehicles with Realistic Metallic Automotive Clearcoat Finishes
    this.spawnVehicle('sports', 0xb31928, -6.8, 29.4, -Math.PI / 2, false, false); // Metallic Rosso Corsa Vice Turismo GT
    this.spawnVehicle('muscle', 0x254b6e, 16.5, 13.5, Math.PI, false, false); // Metallic Deep Cobalt Sabre Turbo

    // 2. 8 Waypoint-Following AI Traffic Vehicles spread around the 4x4 grid
    const trafficSeeds: [number, number, number, number, 'sedan' | 'muscle' | 'sports'][] = [
      [0, 1, 1, 0, 'sedan'],
      [2, 2, -1, 0, 'sedan'],
      [1, 0, 0, 1, 'muscle'],
      [2, 3, 0, -1, 'sedan'],
      [3, 1, 0, 1, 'sports'],
      [0, 2, 1, 0, 'sedan'],
      [1, 3, 1, 0, 'muscle'],
      [3, 2, -1, 0, 'sedan'],
    ];

    trafficSeeds.forEach(([ix, iz, dx, dz, variant], idx) => {
      const inter = getIntersection(ix, iz);
      if (!inter) return;
      const lanePt = getLanePoint(inter.x + dx * 12, inter.z + dz * 12, dx, dz);
      const yaw = Math.atan2(-dx, -dz);
      const v = this.spawnVehicle(
        variant,
        TRAFFIC_COLORS[idx % TRAFFIC_COLORS.length],
        lanePt.x,
        lanePt.z,
        yaw,
        true,
        false,
      );
      v.curIx = ix;
      v.curIz = iz;
      v.dirX = dx;
      v.dirZ = dz;
      v.nextIx = Math.max(0, Math.min(ROAD_COORDS.length - 1, ix + dx));
      v.nextIz = Math.max(0, Math.min(ROAD_COORDS.length - 1, iz + dz));
      v.cruiseSpeed = variant === 'sports' ? 12.5 : variant === 'muscle' ? 11.2 : 9.8;
    });

    // 3. 18 Living Sidewalk Pedestrians across all 9 block sidewalk loops
    for (let i = 0; i < 18; i++) {
      const loopIdx = i % SIDEWALK_LOOPS.length;
      const loop = SIDEWALK_LOOPS[loopIdx];
      const nodeIdx = i % loop.length;
      const nextNode = loop[(nodeIdx + 1) % loop.length];
      const frac = 0.2 + ((i * 0.37) % 0.6);
      const px = loop[nodeIdx].x + (nextNode.x - loop[nodeIdx].x) * frac;
      const pz = loop[nodeIdx].z + (nextNode.z - loop[nodeIdx].z) * frac;
      const rig = createHumanoidRig(
        'civilian',
        PED_PALETTES[i % PED_PALETTES.length],
        this.textures.contactShadowMap,
        !this.isSoftwareGl,
      );
      rig.group.position.set(px, groundHeightAt(px, pz), pz);
      this.scene.add(rig.group);
      this.pedestrians.push({
        id: `ped_${++this.entityCounter}`,
        rig,
        health: new HealthComponent(55, 0),
        state: 'wander',
        x: px,
        z: pz,
        yaw: Math.atan2(-(nextNode.x - px), -(nextNode.z - pz)),
        speed: 1.85 + (i % 4) * 0.22,
        walkPhase: i * 1.1,
        loopIdx,
        nodeIdx: (nodeIdx + 1) % loop.length,
        idleTimer: 0,
        fleeTimer: 0,
        fleeOriginX: 0,
        fleeOriginZ: 0,
        respawnTimer: 0,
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
    rig.group.position.set(x, 0, z);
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
      curIx: 1,
      curIz: 1,
      nextIx: 2,
      nextIz: 1,
      dirX: 1,
      dirZ: 0,
      cruiseSpeed: 10.5,
      braking: false,
      sirenPhase: Math.random() * Math.PI * 2,
      deployedOfficer: false,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private resetPlayerAndManagers(): void {
    this.wanted.reset();
    this.weapons.reset();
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

    this.playerRig.group.visible = true;
    this.playerRig.ragdollTimer = 0;
    this.playerRig.ragdollPitch = 0;
    this.playerRig.ragdollRoll = 0;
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

  public startGame(): void {
    this.sound.unlock();
    this.clearInputs();
    if (this.phase === 'gameover') {
      this.spawnInitialWorldEntities();
      this.resetPlayerAndManagers();
    } else if (this.phase === 'title') {
      // Snap cleanly into gameplay camera framing right behind player
      this.camYaw = 0;
      this.camPitch = 0.24;
      this.camCurrentPos.set(this.playerX, this.playerY + 3.2, this.playerZ + 6.4);
      this.camCurrentLook.set(this.playerX, this.playerY + 1.7, this.playerZ - 6);
    }
    this.setPhase('playing');
    this.renderer.domElement.focus();
  }

  public restartGame(): void {
    this.sound.unlock();
    this.clearInputs();
    this.spawnInitialWorldEntities();
    this.resetPlayerAndManagers();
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
    for (const id of WEAPON_ORDER) {
      this.playerRig.weaponMeshes[id].visible = id === this.weapons.activeWeapon;
    }
  }

  // ==================== EVENT LISTENERS ====================
  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) &&
      this.phase === 'playing'
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      e.preventDefault();
      this.startGame();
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
    // Ocean wave UV shimmer
    this.textures.waterMap.offset.x = (this.textures.waterMap.offset.x + dt * 0.025) % 1;
    this.textures.waterMap.offset.y = (this.textures.waterMap.offset.y + dt * 0.014) % 1;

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

    // Weapon hotkeys & reload
    if (this.playerMode === 'on_foot') {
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

    // Vehicle Enter / Exit interaction ('F' or mobile tap)
    if (this.keysJustPressed.has('KeyF') || this.mobileInput.interactJustPressed) {
      this.handleVehicleInteract();
    }

    // Core Player Mode update
    if (this.playerMode === 'on_foot') {
      this.updatePlayerOnFoot(dt);
      this.updatePlayerCombat(dt);
    } else {
      this.updatePlayerDriving(dt);
    }

    // Living City + Police Wanted AI
    this.updateTrafficVehicles(dt);
    this.updatePedestrians(dt);
    this.updateWantedAndPolice(dt);
    this.updateCameraRig(dt);
    this.updatePlayerVisual(dt);

    // Keep shadow frustum centered near player on GPU
    if (!this.isSoftwareGl) {
      this.sunLight.position.set(this.playerX + 55, 68, this.playerZ + 42);
      this.sunLight.target.position.set(this.playerX, 0, this.playerZ);
    }

    // Continuous Web Audio loops (engine, tire screech, siren, radio)
    const drvSpeed = this.currentVehicle ? this.currentVehicle.body.forwardSpeed : 0;
    const drvDrift = this.currentVehicle ? this.currentVehicle.body.isDrifting : false;
    this.sound.updateContinuous(
      dt,
      this.playerMode === 'driving',
      drvSpeed,
      drvDrift,
      this.wanted.stars,
      this.phase === 'playing',
    );

    // Throttle React HUD updates to ~12 Hz (never 60 Hz!)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.085) {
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
    const maxSpeed = (this.isAiming ? 3.8 : sprinting ? 10.4 : 6.2) * inputScale;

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

    // Gravity & landing squash
    const floorY = groundHeightAt(this.playerX, this.playerZ);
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

    // Building & parked vehicle collision resolution
    const bCol = resolveCircleBuildings(this.playerX, this.playerZ, 0.52);
    this.playerX = bCol.x;
    this.playerZ = bCol.z;

    for (const v of this.vehicles) {
      const dx = this.playerX - v.body.x;
      const dz = this.playerZ - v.body.z;
      const minD = v.spec.collisionRadius + 0.45;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-5) {
        const d = Math.sqrt(dSq);
        const push = minD - d;
        this.playerX += (dx / d) * push;
        this.playerZ += (dz / d) * push;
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

    updateHumanoidPose(
      this.playerRig,
      dt,
      this.playerSpeed,
      this.playerWalkPhase,
      this.isAiming || this.weapons.muzzleFlashTimer > 0,
      false,
      this.playerHealth.isDead,
      this.playerHealth.hitFlashTimer,
      this.playerHealth.deathImpulseX,
      this.playerHealth.deathImpulseZ,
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
      targetX = vb.x;
      targetY = 1.45;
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
  private findNearestEnterableVehicle(): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestDistSq = 4.9 * 4.9;
    for (const v of this.vehicles) {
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

  private handleVehicleInteract(): void {
    if (this.playerMode === 'on_foot') {
      const target = this.findNearestEnterableVehicle();
      if (!target) return;

      const wasStolenFromTraffic = target.isAiTraffic || target.isPoliceCruiser;
      target.isPlayerOccupied = true;
      target.isAiTraffic = false;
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
      this.playerY = groundHeightAt(this.playerX, this.playerZ);
      this.playerVy = 0;
      this.playerYaw = v.body.yaw;
      this.playerRig.group.visible = true;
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

    // Keep player logical coordinates synced with driver seat
    this.playerX = v.body.x;
    this.playerZ = v.body.z;
    this.playerY = 0.7;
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

    // Vehicle-to-Vehicle collisions
    for (const other of this.vehicles) {
      if (other === v) continue;
      const dx = v.body.x - other.body.x;
      const dz = v.body.z - other.body.z;
      const minD = v.spec.collisionRadius + other.spec.collisionRadius - 0.25;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-5) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        const overlap = minD - d;
        v.body.x += nx * overlap * 0.55;
        v.body.z += nz * overlap * 0.55;
        other.body.x -= nx * overlap * 0.45;
        other.body.z -= nz * overlap * 0.45;
        const relSpeed = Math.hypot(v.body.vx - other.body.vx, v.body.vz - other.body.vz);
        if (relSpeed > 4.0) {
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
          this.sound.playCollision(relSpeed);
          this.particles.spawnBurst((v.body.x + other.body.x) * 0.5, 0.7, (v.body.z + other.body.z) * 0.5, 8, 0xffb703, 5, 0.7, 0.32, 10);
          v.body.vx *= 0.7;
          v.body.vz *= 0.7;
        }
      }
    }

    // High-speed car impact with pedestrians / police triggers ragdoll + wanted star
    const carSpeed = Math.hypot(v.body.vx, v.body.vz);
    if (carSpeed > 7.0) {
      this.alertNearbyPedestrians(v.body.x, v.body.z, 12.5);
      for (const ped of this.pedestrians) {
        if (ped.health.isDead) continue;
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
            this.particles.spawnBurst(ped.x, 1.0, ped.z, 12, 0xff595e, 5.5, 0.75, 0.4, 12);
            this.triggerCrime('reckless_hit');
          }
        }
      }
      for (const cop of this.police) {
        if (cop.health.isDead) continue;
        const dist = Math.hypot(cop.x - v.body.x, cop.z - v.body.z);
        if (dist < 2.25) {
          const ko = cop.health.takeDamage(95, v.body.vx * 0.5, v.body.vz * 0.5);
          this.particles.spawnBurst(cop.x, 1.0, cop.z, 12, 0x3b82f6, 5.5, 0.75, 0.4, 12);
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
    }

    this.syncVehicleMesh(v, dt);
  }

  private syncVehicleMesh(v: VehicleEntity, dt: number): void {
    v.rig.group.position.set(v.body.x, 0, v.body.z);
    v.rig.group.rotation.y = v.body.yaw;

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
    const wantsFire = spec.automatic
      ? this.mouseLeftHeld || keyFire || this.mobileInput.fireHeld
      : this.mouseLeftJustPressed || keyFireJust || this.mobileInput.fireJustPressed;

    if (!wantsFire) return;

    const shot = this.weapons.tryFire(this.isAiming);
    if (!shot.fired) {
      if (shot.dryFire) this.sound.playReload();
      return;
    }

    // Snap character toward aim direction & trigger feedback
    this.playerYaw = this.camYaw;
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

    // Collect live hit proxies (Pedestrians, Police, Vehicles, Buildings)
    const targetMeshes: THREE.Object3D[] = [...this.solidHitMeshes];
    const proxyMap = new Map<THREE.Object3D, { kind: 'ped' | 'police' | 'vehicle'; ref: unknown }>();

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
        continue;
      }

      // Parked hero / abandoned cars coast to a stop
      if (!v.isAiTraffic) {
        if (Math.abs(v.body.forwardSpeed) > 0.1 || Math.abs(v.body.lateralSpeed) > 0.1) {
          stepVehiclePhysics(v.body, v.spec, { throttle: 0, brakeReverse: 0.35, steer: 0, handbrake: false }, dt);
        }
        v.braking = false;
        this.syncVehicleMesh(v, dt);
        continue;
      }

      // Waypoint-Based Traffic AI
      const targetInter = getIntersection(v.nextIx, v.nextIz);
      if (!targetInter) continue;
      const laneTarget = getLanePoint(targetInter.x, targetInter.z, v.dirX, v.dirZ);

      const dx = laneTarget.x - v.body.x;
      const dz = laneTarget.z - v.body.z;
      const distToNode = Math.hypot(dx, dz);

      if (distToNode < 4.5) {
        // Pick next connected road intersection (prefer straight or gentle turn, avoid U-turn)
        v.curIx = v.nextIx;
        v.curIz = v.nextIz;
        const dirs: [number, number][] = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        const valid = dirs.filter(([cx, cz]) => {
          if (cx === -v.dirX && cz === -v.dirZ) return false; // no instant U-turn
          const nx = v.curIx + cx;
          const nz = v.curIz + cz;
          return nx >= 0 && nx < ROAD_COORDS.length && nz >= 0 && nz < ROAD_COORDS.length;
        });
        const straight = valid.find(([cx, cz]) => cx === v.dirX && cz === v.dirZ);
        const pick =
          straight && Math.random() < 0.62
            ? straight
            : valid[Math.floor(Math.random() * valid.length)] || [-v.dirX, -v.dirZ];
        v.dirX = pick[0];
        v.dirZ = pick[1];
        v.nextIx = v.curIx + v.dirX;
        v.nextIz = v.curIz + v.dirZ;
      }

      // 1. Red / Yellow Traffic Light Trigger Check (stop right before crosswalk)
      const axis: 'ns' | 'ew' = Math.abs(v.dirZ) > 0.5 ? 'ns' : 'ew';
      const lightColor = getLightColorForAxis(this.trafficLights.phase, axis);
      let mustStop = false;
      if (lightColor !== 'green' && distToNode > ROAD_HALF_WIDTH + 0.5 && distToNode < ROAD_HALF_WIDTH + 9.5) {
        mustStop = true;
      }

      // 2. Forward Raycast / Proximity Cone Check against other cars & player
      const fwdX = -Math.sin(v.body.yaw);
      const fwdZ = -Math.cos(v.body.yaw);

      if (!mustStop) {
        // Check player in front
        const px = this.playerX - v.body.x;
        const pz = this.playerZ - v.body.z;
        const pAhead = px * fwdX + pz * fwdZ;
        const pSide = Math.abs(px * -fwdZ + pz * fwdX);
        if (pAhead > 1.5 && pAhead < 10.5 && pSide < 2.2) {
          mustStop = true;
        }
      }

      if (!mustStop) {
        for (const other of this.vehicles) {
          if (other === v) continue;
          const ox = other.body.x - v.body.x;
          const oz = other.body.z - v.body.z;
          const ahead = ox * fwdX + oz * fwdZ;
          const side = Math.abs(ox * -fwdZ + oz * fwdX);
          if (ahead > 2.2 && ahead < 11.5 && side < 2.35) {
            mustStop = true;
            break;
          }
        }
      }

      const desiredYaw = Math.atan2(-dx, -dz);
      const yawErr = angleDiff(desiredYaw, v.body.yaw);
      const steer = THREE.MathUtils.clamp(yawErr * 2.4, -1, 1);
      const throttle = mustStop ? 0 : v.body.forwardSpeed < v.cruiseSpeed ? 0.65 : 0;
      const brake = mustStop && v.body.forwardSpeed > 0.35 ? 1.0 : 0;

      stepVehiclePhysics(v.body, v.spec, { throttle, brakeReverse: brake, steer, handbrake: false }, dt);
      v.braking = mustStop;
      this.syncVehicleMesh(v, dt);
    }
  }

  private alertNearbyPedestrians(originX: number, originZ: number, radius: number): void {
    const rSq = radius * radius;
    for (const ped of this.pedestrians) {
      if (ped.health.isDead) continue;
      const dx = ped.x - originX;
      const dz = ped.z - originZ;
      if (dx * dx + dz * dz < rSq) {
        ped.state = 'flee';
        ped.fleeTimer = 8.0;
        ped.fleeOriginX = originX;
        ped.fleeOriginZ = originZ;
      }
    }
  }

  private updatePedestrians(dt: number): void {
    for (const ped of this.pedestrians) {
      ped.health.update(dt);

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
        // Respawn civilian out of sight after 18s so the city stays lively
        if (ped.respawnTimer > 18) {
          const loop = SIDEWALK_LOOPS[ped.loopIdx];
          const pt = loop[0];
          if (Math.hypot(pt.x - this.playerX, pt.z - this.playerZ) > 35) {
            ped.health.reset(0);
            ped.state = 'wander';
            ped.x = pt.x;
            ped.z = pt.z;
            ped.respawnTimer = 0;
            ped.rig.ragdollTimer = 0;
            ped.rig.ragdollPitch = 0;
            ped.rig.ragdollRoll = 0;
          }
        }
        continue;
      }

      if (ped.state === 'flee') {
        ped.fleeTimer -= dt;
        const awayX = ped.x - ped.fleeOriginX;
        const awayZ = ped.z - ped.fleeOriginZ;
        const len = Math.hypot(awayX, awayZ) || 1;
        const runSpd = 6.2;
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
        updateHumanoidPose(ped.rig, dt, runSpd, ped.walkPhase, false, true, false, ped.health.hitFlashTimer);

        if (ped.fleeTimer <= 0) {
          ped.state = 'wander';
        }
        continue;
      }

      if (ped.state === 'idle') {
        ped.idleTimer -= dt;
        // Subtle head look-around idle animation
        ped.rig.headGroup.rotation.y = Math.sin(this.elapsedTime * 1.8 + ped.walkPhase) * 0.35;
        updateHumanoidPose(ped.rig, dt, 0, ped.walkPhase, false, false, false, ped.health.hitFlashTimer);
        if (ped.idleTimer <= 0) {
          ped.rig.headGroup.rotation.y = 0;
          ped.state = 'wander';
        }
        continue;
      }

      // 'wander' along sidewalk NavMesh loop
      const loop = SIDEWALK_LOOPS[ped.loopIdx];
      const goal = loop[ped.nodeIdx];
      const dx = goal.x - ped.x;
      const dz = goal.z - ped.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.1) {
        ped.nodeIdx = (ped.nodeIdx + 1) % loop.length;
        if (Math.random() < 0.28) {
          ped.state = 'idle';
          ped.idleTimer = 1.8 + Math.random() * 2.2;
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
      updateHumanoidPose(ped.rig, dt, ped.speed, ped.walkPhase, false, false, false, ped.health.hitFlashTimer);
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
      score: this.score,
      bestScore: this.bestScore,
      peakWantedStars: this.wanted.peakStars,
      takedowns: this.takedowns,
      survivalSeconds: Math.round(this.elapsedTime),
      reason,
    });
  }

  private emitHudSnapshot(): void {
    const spec = this.weapons.getSpec();
    const slot = this.weapons.getSlot();
    const nearCar = this.playerMode === 'on_foot' ? this.findNearestEnterableVehicle() : null;

    const blips: MinimapBlip[] = [];
    for (const v of this.vehicles) {
      if (v.isPlayerOccupied) continue;
      blips.push({
        x: v.body.x,
        z: v.body.z,
        kind: v.isPoliceCruiser ? 'police' : !v.isAiTraffic ? 'hero_car' : 'vehicle',
        yaw: v.body.yaw,
        alert: v.isPoliceCruiser && this.wanted.stars > 0,
      });
    }
    for (const cop of this.police) {
      if (cop.health.isDead) continue;
      blips.push({ x: cop.x, z: cop.z, kind: 'police', alert: true });
    }

    const speedKmh = this.currentVehicle
      ? Math.round(Math.abs(this.currentVehicle.body.forwardSpeed) * 3.6)
      : 0;

    this.onHudUpdate({
      phase: this.phase,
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
      weaponName: spec.name,
      weaponRole: spec.role,
      ammoInMag: slot.ammoInMag,
      ammoReserve: slot.ammoReserve,
      isReloading: this.weapons.isReloading,
      reloadProgress: this.weapons.getReloadProgress(),
      isAiming: this.isAiming,
      hitMarkerTimer: this.hitMarkerTimer,
      crosshairSpread:
        (this.isAiming ? spec.adsSpread : spec.hipSpread) +
        this.weapons.bloomSpread +
        this.playerSpeed * 0.002,
      interactPrompt: nearCar ? `Enter ${nearCar.spec.name}` : null,
      vehicleName: this.currentVehicle ? this.currentVehicle.spec.name : null,
      vehicleSpeedKmh: speedKmh,
      vehicleGear: this.currentVehicle ? getVehicleGearLabel(this.currentVehicle.body.forwardSpeed) : 'N',
      vehicleDrifting: this.currentVehicle ? this.currentVehicle.body.isDrifting : false,
      radioStation: this.sound.getRadioStationName(),
      muted: this.sound.muted,
      pointerLocked: this.pointerLocked,
      dispatchBanner: this.wanted.lastDispatchText,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      blips,
      gameOverReason: this.gameOverReason,
    });
  }

  public dispose(): void {
    this.disposed = true;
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
