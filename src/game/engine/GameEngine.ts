import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AABB,
  DistrictId,
  EnemyArchetype,
  GamePhase,
  HudSnapshot,
  InteractablePrompt,
  MinimapBlip,
  NPCBehaviorState,
  OutfitId,
  SettingsState,
  StealthState,
  WeatherType,
  WorldProgressState,
} from '../types';
import {
  PLAYER_SPAWN,
  WORLD_SECRETS,
  getDistrictAt,
  groundHeightAt,
} from '../../data/worldData';
import { NPCS } from '../../data/narrativeData';
import {
  computeStealthUpdate,
  deriveMissionsFromProgress,
  resolveHorizontalCollision,
  stepVehicleKinematics,
} from '../logic/simulation';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  applyOutfitToRig,
  CharacterRig,
  createEnemyRig,
  createNPCRig,
  createProtagonistRig,
  createVehicleRig,
  EnemyRig,
  VehicleRig,
} from './models';
import { buildVantaraCity, BuiltWorld } from './worldBuilder';
import { AdaptiveAudioEngine } from './audio';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onTriggerDialogue: (dialogueId: string, npcId?: string) => void;
  onTriggerPuzzle: (puzzleId: string) => void;
  onDiscoverSecret: (secretId: string) => void;
  onDiscoverDistrict: (district: DistrictId) => void;
  onCinematicComplete: () => void;
  onPlayerDefeated: () => void;
  onNotify: (message: string) => void;
  onWebGLUnavailable: () => void;
}

interface ActiveVehicle {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  hull: number;
  maxHull: number;
  boost: number;
  rig: VehicleRig;
  isTraffic?: boolean;
  trafficPath?: { x: number; z: number }[];
  trafficIdx?: number;
}

interface ActiveNPC {
  id: string;
  name: string;
  dialogueRootId: string;
  x: number;
  z: number;
  yaw: number;
  state: NPCBehaviorState;
  patrolPoints: { x: number; z: number }[];
  patrolIdx: number;
  waitTimer: number;
  walkPhase: number;
  rig: { root: THREE.Group; leftLeg: THREE.Object3D; rightLeg: THREE.Object3D; beacon: THREE.Mesh };
}

interface ActiveEnemy {
  id: string;
  archetype: EnemyArchetype;
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  stunTimer: number;
  hitFlashTimer: number;
  telegraphTimer: number;
  attackCooldown: number;
  orbitAngle: number;
  rig: EnemyRig;
}

// Reusable scratch math objects — zero allocations inside render/sim loop
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _v3CamTarget = new THREE.Vector3();
const _v3CamDesired = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _skyDay = new THREE.Color(0x6da1cc);
const _skyDusk = new THREE.Color(0x1f2b42);
const _skyNight = new THREE.Color(0x0b101b);
const _skyCurr = new THREE.Color();
const _sunWarm = new THREE.Color(0xffe1b8);
const _moonCool = new THREE.Color(0x7aa9e6);

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private audio: AdaptiveAudioEngine;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private world!: BuiltWorld;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private isSoftwareGl = false;

  // Lighting & Weather
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;

  // Player & Camera
  private playerRig!: CharacterRig;
  private playerPos = new THREE.Vector3(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
  private playerVel = new THREE.Vector3();
  private playerYaw = PLAYER_SPAWN.yaw;
  private camYaw = 0;
  private camPitch = 0.24;
  private camDistance = 7.4;
  private camCurrentPos = new THREE.Vector3(0, 5, 31);
  private camCurrentLook = new THREE.Vector3(0, 1.5, 16);
  private cameraRaycaster = new THREE.Raycaster();
  private cameraTrauma = 0;

  // Movement & Juice
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private walkDist = 0;
  private stepAccum = 0;
  private squashY = 1;
  private isCrouching = false;
  private isHidden = false;
  private hiddenAlcovePos: { x: number; z: number } | null = null;

  // Combat / Action / Stealth
  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private maxStamina = 100;
  private pulseEnergy = 100;
  private pulseAnimTimer = 0;
  private hitstopTimer = 0;
  private stealthDetection = 0;
  private stealthState: StealthState = 'hidden';
  private enemiesDisrupted = 0;
  private damageInvulnTimer = 0;

  // Entities
  private vehicles: ActiveVehicle[] = [];
  private activeVehicle: ActiveVehicle | null = null;
  private npcs: ActiveNPC[] = [];
  private enemies: ActiveEnemy[] = [];

  // Time, Weather, Phase & Progress
  private phase: GamePhase = 'title';
  private timeOfDay = 18.35;
  private weather: WeatherType = 'clear';
  private weatherTimer = 75;
  private cinematicElapsed = 0;
  private titleOrbitAngle = 0;
  private playTimeSeconds = 0;
  private progress: WorldProgressState;
  private settings: SettingsState;

  // Input State
  private keysHeld = new Set<string>();
  private keysJustPressed = new Set<string>();
  private isDraggingCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mobileInput = { moveX: 0, moveZ: 0 };

  // Loop & Throttling
  private frameId = 0;
  private lastTimeMs = 0;
  private hudEmitAccum = 0;
  private fpsSmoothed = 60;
  private disposed = false;
  private lastDistrict: DistrictId = 'central';
  private nearestPrompt: InteractablePrompt | null = null;
  private nearestTarget:
    | { kind: 'world'; index: number }
    | { kind: 'npc'; npc: ActiveNPC }
    | { kind: 'vehicle'; vehicle: ActiveVehicle }
    | null = null;

  constructor(
    container: HTMLElement,
    initialProgress: WorldProgressState,
    initialSettings: SettingsState,
    audio: AdaptiveAudioEngine,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.progress = structuredClone(initialProgress);
    this.settings = structuredClone(initialSettings);
    this.audio = audio;
    this.callbacks = callbacks;

    if (!this.initRenderer()) {
      this.callbacks.onWebGLUnavailable();
      return;
    }

    this.initScene();
    this.spawnEntities();
    this.applyProgressState(initialProgress);
    this.applySettings(initialSettings);
    this.bindEvents();

    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private initRenderer(): boolean {
    this.isSoftwareGl = detectSoftwareGl();
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: this.isSoftwareGl,
      });
    } catch {
      return false;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, 2) * this.settings.graphics.resolutionScale
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphics.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    return true;
  }

  private initScene() {
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x141d2e, 0.0068);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x141d2e);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, 360);

    // Mandatory studio/outdoor PBR reflection environment map (works identically on GPU & software GL)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Balanced warm/cool lighting rig (1 shadow caster with tight frustum)
    this.hemiLight = new THREE.HemisphereLight(0x7fb4e8, 0x1e2533, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe1b8, 1.55);
    this.sunLight.position.set(45, 72, 35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 190;
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle cool accent rim light at the MNEMOS Spire plaza
    const spireLight = new THREE.PointLight(0x38bdf8, 12, 42, 1.4);
    spireLight.position.set(0, 12, -48);
    this.scene.add(spireLight);

    const plazaLight = new THREE.PointLight(0x7dd3fc, 6, 30, 1.5);
    plazaLight.position.set(-5.5, 5.5, 14);
    this.scene.add(plazaLight);

    // Procedural Textures & Vantara City World
    this.textures = createProceduralTextures(this.renderer);
    this.world = buildVantaraCity(this.textures);
    this.scene.add(this.world.group);

    // Protagonist
    this.playerRig = createProtagonistRig(this.textures.contactShadowMap, this.progress.outfit);
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);

    // Pooled Zero-GC Rain Particle System
    const rainCount = 650;
    this.rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 70;
      this.rainPositions[i * 3 + 1] = Math.random() * 28;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xa5d8ff,
      size: 0.2,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private spawnEntities() {
    // 1. Drivable Player Vehicles (3 distinct locations across Central, Residential, Industrial)
    const drivableSpecs = [
      { id: 'veh_strider', name: 'Vantara Strider EV', x: -6.2, z: -4, yaw: 0, color: 0x263447, accent: 0x38bdf8, util: false },
      { id: 'veh_interceptor', name: 'Civic Interceptor', x: 46, z: 5, yaw: -Math.PI / 2, color: 0x1b2b34, accent: 0x10b981, util: false },
      { id: 'veh_hauler', name: 'Substation Utility EV', x: -46, z: 44, yaw: 0, color: 0x3c2f24, accent: 0xf59e0b, util: true },
    ];
    for (const spec of drivableSpecs) {
      const rig = createVehicleRig(this.textures.contactShadowMap, spec.color, spec.accent, spec.util);
      const y = groundHeightAt(spec.x, spec.z);
      rig.root.position.set(spec.x, y, spec.z);
      rig.root.rotation.y = spec.yaw;
      this.scene.add(rig.root);
      this.vehicles.push({
        id: spec.id,
        name: spec.name,
        x: spec.x,
        y,
        z: spec.z,
        yaw: spec.yaw,
        speed: 0,
        hull: 100,
        maxHull: 100,
        boost: 100,
        rig,
      });
    }

    // 2. Autonomous Civilian Traffic Cruisers driving along East-West Avenue & North-South Boulevard
    const trafficPaths: { path: { x: number; z: number }[]; color: number }[] = [
      {
        color: 0x2f3746,
        path: [
          { x: -80, z: 3.4 },
          { x: 80, z: 3.4 },
          { x: 80, z: -3.4 },
          { x: -80, z: -3.4 },
        ],
      },
      {
        color: 0x333c4b,
        path: [
          { x: 80, z: -3.4 },
          { x: -80, z: -3.4 },
          { x: -80, z: 3.4 },
          { x: 80, z: 3.4 },
        ],
      },
      {
        color: 0x242c3b,
        path: [
          { x: 3.6, z: -24 },
          { x: 3.6, z: -72 },
          { x: -3.6, z: -72 },
          { x: -3.6, z: -10 },
        ],
      },
    ];
    trafficPaths.forEach((tp, idx) => {
      const rig = createVehicleRig(this.textures.contactShadowMap, tp.color, 0x93c5fd, false);
      const start = tp.path[0];
      const y = groundHeightAt(start.x, start.z);
      rig.root.position.set(start.x, y, start.z);
      this.scene.add(rig.root);
      this.vehicles.push({
        id: `traffic_${idx}`,
        name: 'Civilian Transit Cruiser',
        x: start.x,
        y,
        z: start.z,
        yaw: 0,
        speed: 9.5,
        hull: 100,
        maxHull: 100,
        boost: 0,
        rig,
        isTraffic: true,
        trafficPath: tp.path,
        trafficIdx: 1,
      });
    });

    // 3. All 8 Significant NPCs with Patrol Routes & Personalities
    for (const profile of NPCS) {
      const isAuto = profile.id === 'npc_vektor';
      const rig = createNPCRig(this.textures.contactShadowMap, profile.accentColor, isAuto);
      const y = groundHeightAt(profile.startPos.x, profile.startPos.z);
      rig.root.position.set(profile.startPos.x, y, profile.startPos.z);
      this.scene.add(rig.root);
      this.npcs.push({
        id: profile.id,
        name: profile.name,
        dialogueRootId: profile.dialogueRootId,
        x: profile.startPos.x,
        z: profile.startPos.z,
        yaw: 0,
        state: 'patrol',
        patrolPoints: profile.patrolPoints,
        patrolIdx: 0,
        waitTimer: 1.5,
        walkPhase: 0,
        rig,
      });
    }

    // 4. 3 Distinct Enemy Archetypes patrolling Northern Approach & Research Sector
    // Kept clear of Station 17 spawn plaza so opening 15s is completely safe!
    const enemySpecs: { id: string; archetype: EnemyArchetype; x: number; z: number }[] = [
      { id: 'en_drone_1', archetype: 'recon_drone', x: -10, z: -60 },
      { id: 'en_drone_2', archetype: 'recon_drone', x: 18, z: -72 },
      { id: 'en_enforcer_1', archetype: 'directorate_enforcer', x: 4, z: -76 },
      { id: 'en_enforcer_2', archetype: 'directorate_enforcer', x: -12, z: -86 },
      { id: 'en_turret_1', archetype: 'relay_turret', x: 22, z: -88 },
      { id: 'en_drone_ind', archetype: 'recon_drone', x: -58, z: 42 },
    ];
    for (const spec of enemySpecs) {
      const rig = createEnemyRig(this.textures.contactShadowMap, spec.archetype);
      const y = groundHeightAt(spec.x, spec.z);
      rig.root.position.set(spec.x, y, spec.z);
      this.scene.add(rig.root);
      this.enemies.push({
        id: spec.id,
        archetype: spec.archetype,
        homeX: spec.x,
        homeZ: spec.z,
        x: spec.x,
        y,
        z: spec.z,
        yaw: 0,
        hp: 100,
        stunTimer: 0,
        hitFlashTimer: 0,
        telegraphTimer: 0,
        attackCooldown: 1.2,
        orbitAngle: Math.random() * Math.PI * 2,
        rig,
      });
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onPointerDown);
    window.addEventListener('mousemove', this.onPointerMove);
    window.addEventListener('mouseup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    // Ignore typing inside input elements
    if (
      document.activeElement &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
    ) {
      return;
    }
    this.audio.unlock();
    if (!this.keysHeld.has(e.code)) {
      this.keysJustPressed.add(e.code);
    }
    this.keysHeld.add(e.code);

    if (
      this.phase === 'playing' &&
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
    ) {
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
    // Variable jump cut when releasing Jump early while ascending
    if (e.code === this.settings.keyBindings.jump && this.playerVel.y > 2.2) {
      this.playerVel.y *= 0.48;
    }
  };

  private onWindowBlur = () => {
    this.keysHeld.clear();
    this.keysJustPressed.clear();
    this.isDraggingCamera = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.keysJustPressed.clear();
      this.isDraggingCamera = false;
    }
  };

  private onPointerDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (e.button === 0 || e.button === 2) {
      this.isDraggingCamera = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onPointerMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    const sens = 0.0042 * this.settings.accessibility.mouseSensitivity;
    const invY = this.settings.accessibility.invertY ? -1 : 1;

    if (document.pointerLockElement === this.renderer.domElement) {
      this.camYaw -= e.movementX * sens;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + e.movementY * sens * invY,
        -0.18,
        0.92
      );
    } else if (this.isDraggingCamera) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * sens * 1.25;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + dy * sens * 1.15 * invY,
        -0.18,
        0.92
      );
    }
  };

  private onPointerUp = () => {
    this.isDraggingCamera = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.005, 4.5, 13);
  };

  // --- PUBLIC API FOR REACT SHELL ---

  public setPhase(next: GamePhase) {
    this.phase = next;
    document.body.dataset.state = next === 'cinematic' ? 'playing' : next;
    this.keysHeld.clear();
    this.keysJustPressed.clear();
    this.isDraggingCamera = false;

    if (next === 'paused' || next === 'gameover' || next === 'title') {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.audio.setPaused(next === 'paused');
    } else {
      this.audio.setPaused(false);
    }

    if (next === 'cinematic') {
      this.cinematicElapsed = 0;
    }
    if (next === 'playing') {
      // Snap camera behind protagonist cleanly when leaving title/cinematic
      this.camYaw = this.playerYaw;
      this.camPitch = 0.24;
      this.emitHudSnapshot();
    }
  }

  public syncProgress(next: WorldProgressState) {
    this.progress = structuredClone(next);
    applyOutfitToRig(this.playerRig, next.outfit);

    // Hide already-discovered world secret meshes
    for (const anchor of this.world.interactables) {
      if (anchor.type === 'secret' && anchor.secretId && anchor.mesh) {
        anchor.mesh.visible = !next.discoveredSecrets.includes(anchor.secretId);
      }
    }
  }

  public applyProgressState(saved: WorldProgressState) {
    this.progress = structuredClone(saved);
    this.playerPos.set(saved.playerPos.x, saved.playerPos.y, saved.playerPos.z);
    this.playerYaw = saved.playerYaw;
    this.camYaw = saved.playerYaw;
    this.health = saved.health;
    this.stamina = saved.stamina;
    this.timeOfDay = saved.timeOfDay;
    this.weather = saved.weather;
    this.playTimeSeconds = saved.playTimeSeconds;
    this.enemiesDisrupted = saved.enemiesDisrupted;
    this.activeVehicle = null;
    this.isHidden = false;
    this.playerRig.root.visible = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    applyOutfitToRig(this.playerRig, saved.outfit);
    this.syncProgress(saved);
    this.lastDistrict = getDistrictAt(this.playerPos.x, this.playerPos.z);
  }

  public captureProgressSnapshot(): Partial<WorldProgressState> {
    return {
      playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      playerYaw: this.playerYaw,
      health: Math.round(this.health),
      stamina: Math.round(this.stamina),
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      playTimeSeconds: Math.round(this.playTimeSeconds),
      enemiesDisrupted: this.enemiesDisrupted,
    };
  }

  public applySettings(next: SettingsState) {
    this.settings = structuredClone(next);
    this.audio.applySettings(next.audio);
    if (!this.renderer) return;

    const qualityScale =
      next.graphics.quality === 'low'
        ? 0.72
        : next.graphics.quality === 'medium'
        ? 0.85
        : next.graphics.quality === 'ultra'
        ? 1.15
        : 1.0;

    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : Math.min(2, (window.devicePixelRatio || 1) * next.graphics.resolutionScale * qualityScale)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.graphics.shadows;
  }

  public setOutfit(outfit: OutfitId) {
    this.progress.outfit = outfit;
    applyOutfitToRig(this.playerRig, outfit);
  }

  public healPlayer(amount: number) {
    this.health = Math.min(this.maxHealth, this.health + amount);
    this.audio.playDiscoveryChime(false);
    this.emitHudSnapshot();
  }

  public rechargePulse() {
    this.pulseEnergy = 100;
    this.stamina = this.maxStamina;
    this.audio.playDiscoveryChime(false);
    this.emitHudSnapshot();
  }

  public cycleWeatherManual() {
    const order: WeatherType[] = ['clear', 'overcast', 'rain', 'eclipse_storm'];
    const idx = order.indexOf(this.weather);
    this.weather = order[(idx + 1) % order.length];
    this.callbacks.onNotify(`Atmospheric shift: ${this.weather.replace('_', ' ')}`);
    this.emitHudSnapshot();
  }

  public setMobileMove(x: number, z: number) {
    this.mobileInput.moveX = x;
    this.mobileInput.moveZ = z;
  }

  public triggerInteractFromUI() {
    if (this.phase === 'playing') {
      this.handleInteract();
    }
  }

  public triggerPulseFromUI() {
    if (this.phase === 'playing') {
      this.triggerAcousticPulse();
    }
  }

  public triggerJumpFromUI() {
    if (this.phase === 'playing') {
      this.jumpBufferTimer = 0.14;
    }
  }

  public teleportToLocation(x: number, z: number) {
    if (this.activeVehicle) {
      this.exitVehicle();
    }
    const y = groundHeightAt(x, z);
    this.playerPos.set(x, y, z);
    this.playerVel.set(0, 0, 0);
    this.playerRig.root.position.copy(this.playerPos);
    this.emitHudSnapshot();
  }

  // --- SIMULATION & RENDERING LOOP ---

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick() {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = Math.max(0.001, (nowMs - this.lastTimeMs) / 1000);
    this.lastTimeMs = nowMs;
    const dt = Math.min(rawDt, 0.05);
    this.fpsSmoothed = THREE.MathUtils.lerp(this.fpsSmoothed, Math.min(120, 1 / rawDt), 0.1);

    if (this.phase === 'title') {
      this.updateDayNightAndAtmosphere(dt * 0.4);
      this.updateTraffic(dt);
      this.updateWorldAnimations(dt);
      this.updateTitleCamera(dt);
    } else if (this.phase === 'cinematic') {
      this.updateDayNightAndAtmosphere(dt * 0.6);
      this.updateTraffic(dt);
      this.updateWorldAnimations(dt);
      this.updateCinematicCamera(dt);
    } else if (this.phase === 'playing') {
      this.playTimeSeconds += dt;
      this.updateDayNightAndAtmosphere(dt);
      this.updateWorldAnimations(dt);

      // Hitstop freezes combat/actor physics briefly while camera shake & visuals keep ticking
      let simDt = dt;
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        simDt = 0;
      }

      if (simDt > 0) {
        this.updatePlayerOrVehicle(simDt);
        this.updateTraffic(simDt);
        this.updateNPCs(simDt);
        this.updateEnemiesAndStealth(simDt);
        this.updateNearestInteractable();
      }

      this.updatePulseVisual(dt);
      this.updateGameplayCamera(dt);

      const currentDist = getDistrictAt(this.playerPos.x, this.playerPos.z);
      if (currentDist !== this.lastDistrict) {
        this.lastDistrict = currentDist;
        this.callbacks.onDiscoverDistrict(currentDist);
      }

      this.audio.updateAdaptive(
        dt,
        currentDist,
        this.weather,
        this.stealthState,
        this.activeVehicle ? Math.abs(this.activeVehicle.speed) : 0
      );

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.1) {
        this.hudEmitAccum = 0;
        this.emitHudSnapshot();
      }
    }

    this.keysJustPressed.clear();
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateTitleCamera(dt: number) {
    this.titleOrbitAngle += dt * 0.14;
    const radius = 58;
    const cx = Math.sin(this.titleOrbitAngle) * radius;
    const cz = -22 + Math.cos(this.titleOrbitAngle) * radius;
    this.camera.position.set(cx, 24 + Math.sin(this.titleOrbitAngle * 0.7) * 4, cz);
    this.camera.lookAt(0, 14, -46);
  }

  private updateCinematicCamera(dt: number) {
    this.cinematicElapsed += dt;
    const totalDur = 8.6;
    const t = Math.min(1, this.cinematicElapsed / totalDur);
    // Smooth flyover from MNEMOS Spire crown down along Meridian Boulevard to Station 17 Plaza
    const ease = t * t * (3 - 2 * t);
    const camX = THREE.MathUtils.lerp(22, 0, ease);
    const camY = THREE.MathUtils.lerp(42, 4.2, ease);
    const camZ = THREE.MathUtils.lerp(-18, 29.5, ease);
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(0, THREE.MathUtils.lerp(28, 2.2, ease), THREE.MathUtils.lerp(-48, 12, ease));

    if (this.cinematicElapsed >= totalDur) {
      this.callbacks.onCinematicComplete();
    }
  }

  private updateDayNightAndAtmosphere(dt: number) {
    // Smooth 24-hour day/night cycle (~12 real minutes per full day)
    this.timeOfDay = (this.timeOfDay + dt * 0.032) % 24;

    // Periodic organic weather transitions
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 65 + Math.random() * 55;
      const pool: WeatherType[] = ['clear', 'overcast', 'rain', 'clear', 'eclipse_storm'];
      this.weather = pool[Math.floor(Math.random() * pool.length)];
    }

    const sunAngle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle); // -1 night .. +1 noon
    const daylight = THREE.MathUtils.clamp((sunElev + 0.18) / 1.18, 0, 1);

    this.sunLight.position.set(
      Math.cos(sunAngle) * 85,
      Math.max(18, Math.abs(sunElev) * 85),
      35
    );
    this.sunLight.target.position.set(this.playerPos.x * 0.35, 0, this.playerPos.z * 0.35);

    // Warm key vs cool moonlight color temperature
    this.sunLight.color.copy(_moonCool).lerp(_sunWarm, daylight);
    const weatherDim = this.weather === 'eclipse_storm' ? 0.62 : this.weather === 'rain' ? 0.76 : 1;
    this.sunLight.intensity = (0.75 + daylight * 1.35) * weatherDim;
    this.hemiLight.intensity = (0.55 + daylight * 0.45) * weatherDim;

    // Horizon-matched sky & fog color
    if (daylight > 0.45) {
      _skyCurr.copy(_skyDusk).lerp(_skyDay, (daylight - 0.45) / 0.55);
    } else {
      _skyCurr.copy(_skyNight).lerp(_skyDusk, daylight / 0.45);
    }
    if (this.weather === 'eclipse_storm') {
      _skyCurr.lerp(_skyNight, 0.55);
    }
    (this.scene.background as THREE.Color).copy(_skyCurr);
    this.fog.color.copy(_skyCurr);
    this.fog.density =
      this.weather === 'eclipse_storm' ? 0.011 : this.weather === 'rain' ? 0.0086 : 0.0064;

    // Streetlamps & Spire brighten dynamically as dusk falls
    const lampBoost = 0.6 + (1 - daylight) * 1.4;
    this.world.streetLampMat.emissiveIntensity = lampBoost;
    this.world.spireBeaconMat.emissiveIntensity = 1.4 + (1 - daylight) * 1.1;

    // Update rain particles around player
    const rainMat = this.rainPoints.material as THREE.PointsMaterial;
    const rainOpacity = this.weather === 'eclipse_storm' ? 0.65 : this.weather === 'rain' ? 0.42 : 0;
    rainMat.opacity = THREE.MathUtils.lerp(rainMat.opacity, rainOpacity, Math.min(1, dt * 2));
    this.rainPoints.visible = rainMat.opacity > 0.02;
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(this.playerPos.x, 0, this.playerPos.z);
      const speed = this.weather === 'eclipse_storm' ? 32 : 22;
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i + 1] -= speed * dt;
        if (this.rainPositions[i + 1] < 0) {
          this.rainPositions[i + 1] = 26 + Math.random() * 4;
        }
      }
      (this.rainPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private updateWorldAnimations(dt: number) {
    this.world.spireRing.rotation.y += dt * 0.45;
    this.world.spireRing.rotation.z = Math.sin(this.playTimeSeconds * 0.7) * 0.18;

    // Gentle hover on collectible Memory Echo crystals
    for (let i = 0; i < this.world.interactables.length; i++) {
      const item = this.world.interactables[i];
      if (item.crystal && item.mesh?.visible) {
        item.crystal.rotation.y += dt * 1.4;
        item.crystal.position.y = 0.92 + Math.sin(this.playTimeSeconds * 2.4 + i) * 0.14;
      }
    }
  }

  private updatePlayerOrVehicle(dt: number) {
    const kb = this.settings.keyBindings;

    // Keyboard camera yaw assist (ArrowLeft / ArrowRight or Q / R) so keyboard-only players can steer camera
    if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyQ')) {
      this.camYaw += 2.0 * dt;
    }
    if (this.keysHeld.has('ArrowRight')) {
      this.camYaw -= 2.0 * dt;
    }

    // One-shot interact
    if (this.keysJustPressed.has(kb.interact)) {
      this.handleInteract();
    }

    // One-shot Acoustic Pulse Disruptor [F]
    if (this.keysJustPressed.has(kb.pulse) && !this.activeVehicle) {
      this.triggerAcousticPulse();
    }

    // Regenerate pulse energy & minor health out of combat
    this.pulseEnergy = Math.min(100, this.pulseEnergy + 14 * dt);
    if (this.damageInvulnTimer > 0) this.damageInvulnTimer -= dt;
    if (this.stealthState === 'hidden' && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + 2.5 * dt);
    }

    if (this.activeVehicle) {
      this.updateActiveVehicle(dt);
      return;
    }

    // Crouch toggle
    if (this.keysJustPressed.has(kb.crouch)) {
      this.isCrouching = !this.isCrouching;
    }

    // Jump input buffering
    if (this.keysJustPressed.has(kb.jump)) {
      this.jumpBufferTimer = 0.13;
    }
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    // Movement intent relative to camera yaw
    let inputX = this.mobileInput.moveX;
    let inputZ = this.mobileInput.moveZ;
    if (this.keysHeld.has(kb.forward) || this.keysHeld.has('ArrowUp')) inputZ -= 1;
    if (this.keysHeld.has(kb.backward) || this.keysHeld.has('ArrowDown')) inputZ += 1;
    if (this.keysHeld.has(kb.left)) inputX -= 1;
    if (this.keysHeld.has(kb.right)) inputX += 1;

    // Break out of hiding alcove if moving
    if (this.isHidden && (Math.abs(inputX) > 0.1 || Math.abs(inputZ) > 0.1)) {
      this.isHidden = false;
      this.hiddenAlcovePos = null;
    }

    const inputLen = Math.hypot(inputX, inputZ);
    const wantsSprint =
      (this.keysHeld.has(kb.sprint) || this.keysHeld.has('ShiftRight')) &&
      inputLen > 0.1 &&
      !this.isCrouching &&
      this.stamina > 6;

    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 16 * dt);
    }

    const moveSpeed = this.isCrouching ? 3.8 : wantsSprint ? 11.4 : 6.8;

    if (inputLen > 0.05) {
      const nx = inputX / Math.max(1, inputLen);
      const nz = inputZ / Math.max(1, inputLen);

      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const worldDirX = nx * cosY + nz * sinY;
      const worldDirZ = -nx * sinY + nz * cosY;

      const accel = this.isGrounded ? 13 : 5;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, worldDirX * moveSpeed, accel, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, worldDirZ * moveSpeed, accel, dt);

      // Smooth character turning toward movement vector
      const targetYaw = Math.atan2(-worldDirX, -worldDirZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));
    } else {
      const friction = this.isGrounded ? 14 : 3;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, friction, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, friction, dt);
    }

    // Coyote time & jump takeoff
    if (this.isGrounded) {
      this.coyoteTimer = 0.11;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.playerVel.y = 9.2;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.isCrouching = false;
      this.squashY = 1.18;
      this.audio.playJump(false);
    }

    // Gravity
    this.playerVel.y -= 24 * dt;

    // Integrate & resolve horizontal collisions (including vaultable barriers)
    const nextX = this.playerPos.x + this.playerVel.x * dt;
    const nextZ = this.playerPos.z + this.playerVel.z * dt;
    const col = resolveHorizontalCollision(
      nextX,
      nextZ,
      this.playerPos.y,
      0.52,
      this.world.colliders
    );
    this.playerPos.x = col.x;
    this.playerPos.z = col.z;
    this.playerPos.y += this.playerVel.y * dt;

    const floorY = groundHeightAt(this.playerPos.x, this.playerPos.z);
    if (this.playerPos.y <= floorY) {
      if (!this.isGrounded && this.playerVel.y < -4) {
        this.squashY = 0.8;
        this.audio.playJump(true);
      }
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    // Animate third-person articulated limbs synced to distance traveled (never skates)
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.walkDist += horizSpeed * dt;
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 12, dt);

    const crouchScale = this.isCrouching ? 0.76 : 1;
    const invXZ = 1 / Math.sqrt(this.squashY);
    this.playerRig.bodyGroup.scale.set(invXZ, this.squashY * crouchScale, invXZ);

    if (horizSpeed > 0.25 && this.isGrounded) {
      const swing = Math.sin(this.walkDist * 2.15) * Math.min(0.75, horizSpeed * 0.085);
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.72;
      this.playerRig.rightArm.rotation.x = swing * 0.72;
      this.playerRig.bodyGroup.position.y = Math.abs(Math.sin(this.walkDist * 2.15)) * 0.06;

      this.stepAccum += horizSpeed * dt;
      if (this.stepAccum >= (wantsSprint ? 2.6 : 2.1)) {
        this.stepAccum = 0;
        this.audio.playFootstep(wantsSprint);
      }
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 12, dt);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 12, dt);
      this.playerRig.bodyGroup.position.y = THREE.MathUtils.damp(this.playerRig.bodyGroup.position.y, 0, 10, dt);
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
  }

  private updateActiveVehicle(dt: number) {
    const v = this.activeVehicle!;
    const kb = this.settings.keyBindings;

    let throttle = -this.mobileInput.moveZ;
    let steer = this.mobileInput.moveX;
    if (this.keysHeld.has(kb.forward) || this.keysHeld.has('ArrowUp')) throttle = 1;
    if (this.keysHeld.has(kb.backward) || this.keysHeld.has('ArrowDown')) throttle = -1;
    if (this.keysHeld.has(kb.left)) steer = -1;
    if (this.keysHeld.has(kb.right)) steer = 1;

    const brake = this.keysHeld.has(kb.jump) ? 1 : 0;
    const boost = (this.keysHeld.has(kb.sprint) || this.keysHeld.has('ShiftRight')) && v.boost > 5;
    if (boost && throttle > 0) {
      v.boost = Math.max(0, v.boost - 28 * dt);
    } else {
      v.boost = Math.min(100, v.boost + 14 * dt);
    }

    const res = stepVehicleKinematics(
      { x: v.x, z: v.z, yaw: v.yaw, speed: v.speed, hull: v.hull },
      { throttle, brake, steer, boost },
      dt,
      this.world.colliders
    );

    v.x = res.x;
    v.y = res.y;
    v.z = res.z;
    v.yaw = res.yaw;
    v.speed = res.speed;
    v.hull = res.hull;

    if (res.hitImpact > 5) {
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
      this.audio.playDamageHit();
    }

    v.rig.root.position.set(v.x, v.y, v.z);
    v.rig.root.rotation.y = v.yaw;
    for (const wheel of v.rig.wheels) {
      wheel.rotation.x -= v.speed * dt * 2.2;
    }

    this.playerPos.set(v.x, v.y, v.z);
    this.playerYaw = v.yaw;

    // Gently trail chase camera behind vehicle yaw when moving
    if (!this.isDraggingCamera && Math.abs(v.speed) > 1.5) {
      let diff = v.yaw - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * (1 - Math.exp(-3.4 * dt));
    }
  }

  private updateTraffic(dt: number) {
    for (const v of this.vehicles) {
      if (!v.isTraffic || !v.trafficPath || v.trafficIdx === undefined) continue;

      // Yield briefly if player is directly in front of traffic vehicle
      const distPlayer = Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z);
      if (distPlayer < 6.2 && !this.activeVehicle) {
        continue;
      }

      const target = v.trafficPath[v.trafficIdx];
      const dx = target.x - v.x;
      const dz = target.z - v.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2) {
        v.trafficIdx = (v.trafficIdx + 1) % v.trafficPath.length;
        continue;
      }

      const desiredYaw = Math.atan2(-dx, -dz);
      v.yaw = desiredYaw;
      const step = Math.min(dist, v.speed * dt);
      v.x += (dx / dist) * step;
      v.z += (dz / dist) * step;
      v.y = groundHeightAt(v.x, v.z);

      v.rig.root.position.set(v.x, v.y, v.z);
      v.rig.root.rotation.y = v.yaw;
      for (const wheel of v.rig.wheels) {
        wheel.rotation.x -= v.speed * dt * 2;
      }
    }
  }

  private updateNPCs(dt: number) {
    for (const npc of this.npcs) {
      const distPlayer = Math.hypot(npc.x - this.playerPos.x, npc.z - this.playerPos.z);
      // Distance-based simulation optimization
      if (distPlayer > 95) continue;

      if (distPlayer < 4.5) {
        npc.state = 'converse';
        const dx = this.playerPos.x - npc.x;
        const dz = this.playerPos.z - npc.z;
        npc.yaw = Math.atan2(-dx, -dz);
        npc.rig.leftLeg.rotation.x = 0;
        npc.rig.rightLeg.rotation.x = 0;
      } else if (npc.patrolPoints.length > 1) {
        if (npc.waitTimer > 0) {
          npc.state = 'idle';
          npc.waitTimer -= dt;
        } else {
          npc.state = 'patrol';
          const target = npc.patrolPoints[npc.patrolIdx];
          const dx = target.x - npc.x;
          const dz = target.z - npc.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.6) {
            npc.patrolIdx = (npc.patrolIdx + 1) % npc.patrolPoints.length;
            npc.waitTimer = 2.6;
          } else {
            const speed = 1.7;
            npc.x += (dx / dist) * speed * dt;
            npc.z += (dz / dist) * speed * dt;
            npc.yaw = Math.atan2(-dx, -dz);
            npc.walkPhase += speed * dt * 2.5;
            npc.rig.leftLeg.rotation.x = Math.sin(npc.walkPhase) * 0.45;
            npc.rig.rightLeg.rotation.x = -Math.sin(npc.walkPhase) * 0.45;
          }
        }
      }

      const ny = groundHeightAt(npc.x, npc.z);
      npc.rig.root.position.set(npc.x, ny, npc.z);
      npc.rig.root.rotation.y = npc.yaw;
      npc.rig.beacon.rotation.y += dt * 1.8;
      npc.rig.beacon.position.y = 2.38 + Math.sin(this.playTimeSeconds * 3 + npc.x) * 0.08;
    }
  }

  private updateEnemiesAndStealth(dt: number) {
    let nearestDist = Infinity;
    let hasLineOfSight = false;
    let activeAttackers = 0;

    for (const en of this.enemies) {
      const distPlayer = Math.hypot(en.x - this.playerPos.x, en.z - this.playerPos.z);

      // Hit flash visual feedback
      if (en.hitFlashTimer > 0) {
        en.hitFlashTimer = Math.max(0, en.hitFlashTimer - dt);
        en.rig.bodyMat.emissive.setHex(en.hitFlashTimer > 0 ? 0x38bdf8 : 0x000000);
        en.rig.bodyMat.emissiveIntensity = en.hitFlashTimer > 0 ? 1.5 : 0;
      }

      // Stunned by Acoustic Pulse Disruptor
      if (en.stunTimer > 0) {
        en.stunTimer = Math.max(0, en.stunTimer - dt);
        en.rig.visual.rotation.z = Math.sin(this.playTimeSeconds * 25) * 0.14;
        en.rig.telegraphRing.visible = false;
        continue;
      } else {
        en.rig.visual.rotation.z = 0;
      }

      if (distPlayer < nearestDist) {
        nearestDist = distPlayer;
      }
      if (distPlayer < 24 && !this.isHidden) {
        hasLineOfSight = true;
      }

      // 3 DISTINCT ARCHETYPE MOVEMENT & DECISION POLICIES:
      if (en.archetype === 'recon_drone') {
        // Policy 1: Orbiter / Flanker — orbits home or flanks player at mid-range
        en.orbitAngle += dt * (distPlayer < 20 && !this.isHidden ? 1.35 : 0.65);
        const centerX = distPlayer < 22 && !this.isHidden ? this.playerPos.x : en.homeX;
        const centerZ = distPlayer < 22 && !this.isHidden ? this.playerPos.z : en.homeZ;
        const radius = distPlayer < 22 && !this.isHidden ? 7.5 : 9.0;
        const tx = centerX + Math.cos(en.orbitAngle) * radius;
        const tz = centerZ + Math.sin(en.orbitAngle) * radius;
        en.x = THREE.MathUtils.damp(en.x, tx, 2.2, dt);
        en.z = THREE.MathUtils.damp(en.z, tz, 2.2, dt);
        en.yaw = Math.atan2(-(this.playerPos.x - en.x), -(this.playerPos.z - en.z));
        en.rig.rotors?.forEach((r) => {
          r.rotation.y += dt * 14;
        });
      } else if (en.archetype === 'directorate_enforcer') {
        // Policy 2: Chaser / Interceptor — patrols, then charges when alert
        const chasing = this.stealthState === 'detected' && distPlayer < 28 && !this.isHidden;
        const tx = chasing ? this.playerPos.x : en.homeX + Math.sin(this.playTimeSeconds * 0.5) * 6;
        const tz = chasing ? this.playerPos.z : en.homeZ + Math.cos(this.playTimeSeconds * 0.5) * 4;
        const dx = tx - en.x;
        const dz = tz - en.z;
        const d = Math.hypot(dx, dz);
        if (d > (chasing ? 2.1 : 0.6)) {
          const speed = chasing ? 5.2 : 2.1;
          const col = resolveHorizontalCollision(
            en.x + (dx / d) * speed * dt,
            en.z + (dz / d) * speed * dt,
            0,
            0.55,
            this.world.colliders
          );
          en.x = col.x;
          en.z = col.z;
          en.yaw = Math.atan2(-dx, -dz);
        }
      } else {
        // Policy 3: Relay Turret — stationary area-denial scanner sweeping and tracking
        if (en.rig.turretHead) {
          if (distPlayer < 22 && !this.isHidden) {
            const desired = Math.atan2(-(this.playerPos.x - en.x), -(this.playerPos.z - en.z));
            en.rig.turretHead.rotation.y = THREE.MathUtils.damp(
              en.rig.turretHead.rotation.y,
              desired,
              4,
              dt
            );
          } else {
            en.rig.turretHead.rotation.y = Math.sin(this.playTimeSeconds * 0.9) * 1.1;
          }
        }
      }

      en.y = groundHeightAt(en.x, en.z);
      en.rig.root.position.set(en.x, en.y, en.z);
      if (en.archetype !== 'relay_turret') {
        en.rig.root.rotation.y = en.yaw;
      }

      // Attack Telegraph & Token Pool (max 2 concurrent attackers for fair readability)
      if (en.attackCooldown > 0) en.attackCooldown -= dt;
      const inRange =
        en.archetype === 'directorate_enforcer'
          ? distPlayer < 4.5
          : en.archetype === 'recon_drone'
          ? distPlayer < 11
          : distPlayer < 14;

      if (this.stealthState === 'detected' && inRange && !this.isHidden && en.attackCooldown <= 0) {
        if (en.telegraphTimer <= 0 && activeAttackers < 2) {
          en.telegraphTimer = 0.62; // Visible & audible 0.62s windup telegraph
          this.audio.playEnemyTelegraph();
        }
      }

      if (en.telegraphTimer > 0) {
        activeAttackers++;
        en.telegraphTimer -= dt;
        en.rig.telegraphRing.visible = true;
        const progress = 1 - Math.max(0, en.telegraphTimer / 0.62);
        const s = 0.8 + progress * 1.4;
        en.rig.telegraphRing.scale.set(s, s, 1);
        (en.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0.85;

        if (en.telegraphTimer <= 0) {
          en.rig.telegraphRing.visible = false;
          en.attackCooldown = 2.4;
          // Apply non-graphic synaptic pulse hit if player remained in range
          if (distPlayer < (en.archetype === 'directorate_enforcer' ? 5.2 : 13.5) && !this.isHidden) {
            this.applyPlayerDamage(en.archetype === 'relay_turret' ? 16 : 12);
          }
        }
      } else {
        en.rig.telegraphRing.visible = false;
      }
    }

    // Update Stealth Meter via pure simulation logic
    const stealthRes = computeStealthUpdate({
      currentDetection: this.stealthDetection,
      isHidden: this.isHidden,
      isCrouching: this.isCrouching,
      isSprinting: this.keysHeld.has(this.settings.keyBindings.sprint),
      isDriving: !!this.activeVehicle,
      nearestEnemyDist: nearestDist,
      enemyHasLineOfSight: hasLineOfSight,
      dt,
    });
    this.stealthDetection = stealthRes.detection;
    this.stealthState = stealthRes.state;
  }

  private applyPlayerDamage(amount: number) {
    if (this.damageInvulnTimer > 0 || this.phase !== 'playing') return;
    this.damageInvulnTimer = 0.6;
    const mitigated = this.activeVehicle ? Math.round(amount * 0.45) : amount;
    this.health = Math.max(0, this.health - mitigated);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
    this.hitstopTimer = 0.045;
    this.audio.playDamageHit();
    this.emitHudSnapshot();

    if (this.health <= 0) {
      this.callbacks.onPlayerDefeated();
    }
  }

  private triggerAcousticPulse() {
    if (this.pulseEnergy < 35) {
      this.callbacks.onNotify('Acoustic Pulse recharging...');
      return;
    }
    this.pulseEnergy = Math.max(0, this.pulseEnergy - 40);
    this.pulseAnimTimer = 0.42;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
    this.audio.playPulseDisruptor();

    let hitCount = 0;
    for (const en of this.enemies) {
      const dist = Math.hypot(en.x - this.playerPos.x, en.z - this.playerPos.z);
      if (dist <= 13.5) {
        en.stunTimer = 6.5;
        en.telegraphTimer = 0;
        en.hitFlashTimer = 0.14;
        hitCount++;
      }
    }
    if (hitCount > 0) {
      this.hitstopTimer = 0.05;
      this.enemiesDisrupted += hitCount;
      this.stealthDetection = Math.max(0, this.stealthDetection - 35);
      this.callbacks.onNotify(`Disrupted ${hitCount} security unit${hitCount > 1 ? 's' : ''} (6.5s)`);
    }
  }

  private updatePulseVisual(dt: number) {
    if (this.pulseAnimTimer > 0) {
      this.pulseAnimTimer = Math.max(0, this.pulseAnimTimer - dt);
      const t = 1 - this.pulseAnimTimer / 0.42;
      const scale = 1 + t * 12;
      this.playerRig.pulseRing.visible = true;
      this.playerRig.pulseRing.scale.set(scale, scale, 1);
      (this.playerRig.pulseRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    } else {
      this.playerRig.pulseRing.visible = false;
    }
  }

  private updateNearestInteractable() {
    if (this.activeVehicle) {
      this.nearestPrompt = {
        id: this.activeVehicle.id,
        type: 'vehicle',
        label: `Exit ${this.activeVehicle.name}`,
        sublabel: 'Press [E] to step out',
        distance: 0,
      };
      this.nearestTarget = { kind: 'vehicle', vehicle: this.activeVehicle };
      return;
    }

    let bestDist = Infinity;
    let bestPrompt: InteractablePrompt | null = null;
    let bestTarget: GameEngine['nearestTarget'] = null;

    // 1. Check world anchors (terminals, puzzles, secrets, hiding alcoves)
    for (let i = 0; i < this.world.interactables.length; i++) {
      const a = this.world.interactables[i];
      if (a.type === 'secret' && a.secretId && this.progress.discoveredSecrets.includes(a.secretId)) {
        continue;
      }
      const d = Math.hypot(a.x - this.playerPos.x, a.z - this.playerPos.z);
      if (d <= a.radius && d < bestDist) {
        bestDist = d;
        bestPrompt = {
          id: a.id,
          type: a.type,
          label: a.type === 'hide' && this.isHidden ? 'Leave Hiding Alcove' : a.label,
          sublabel: a.sublabel,
          distance: d,
        };
        bestTarget = { kind: 'world', index: i };
      }
    }

    // 2. Check NPCs
    for (const npc of this.npcs) {
      const d = Math.hypot(npc.x - this.playerPos.x, npc.z - this.playerPos.z);
      if (d <= 3.6 && d < bestDist) {
        bestDist = d;
        bestPrompt = {
          id: npc.id,
          type: 'npc',
          label: `Speak with ${npc.name}`,
          sublabel: 'Open Dialogue',
          distance: d,
        };
        bestTarget = { kind: 'npc', npc };
      }
    }

    // 3. Check drivable vehicles
    for (const veh of this.vehicles) {
      if (veh.isTraffic) continue;
      const d = Math.hypot(veh.x - this.playerPos.x, veh.z - this.playerPos.z);
      if (d <= 4.0 && d < bestDist) {
        bestDist = d;
        bestPrompt = {
          id: veh.id,
          type: 'vehicle',
          label: `Drive ${veh.name}`,
          sublabel: 'WASD Steer · Shift Boost · E Exit',
          distance: d,
        };
        bestTarget = { kind: 'vehicle', vehicle: veh };
      }
    }

    this.nearestPrompt = bestPrompt;
    this.nearestTarget = bestTarget;
  }

  private handleInteract() {
    if (this.activeVehicle) {
      this.exitVehicle();
      return;
    }
    if (!this.nearestTarget) return;

    this.audio.playUiClick();

    if (this.nearestTarget.kind === 'vehicle') {
      this.enterVehicle(this.nearestTarget.vehicle);
    } else if (this.nearestTarget.kind === 'npc') {
      this.callbacks.onTriggerDialogue(
        this.nearestTarget.npc.dialogueRootId,
        this.nearestTarget.npc.id
      );
    } else if (this.nearestTarget.kind === 'world') {
      const anchor = this.world.interactables[this.nearestTarget.index];
      if (anchor.type === 'terminal' && anchor.dialogueId) {
        this.callbacks.onTriggerDialogue(anchor.dialogueId);
      } else if ((anchor.type === 'puzzle' || anchor.type === 'core') && anchor.puzzleId) {
        this.callbacks.onTriggerPuzzle(anchor.puzzleId);
      } else if (anchor.type === 'secret' && anchor.secretId) {
        if (anchor.mesh) anchor.mesh.visible = false;
        this.audio.playDiscoveryChime(false);
        this.callbacks.onDiscoverSecret(anchor.secretId);
      } else if (anchor.type === 'hide') {
        this.isHidden = !this.isHidden;
        if (this.isHidden) {
          this.hiddenAlcovePos = { x: anchor.x, z: anchor.z };
          this.playerPos.x = anchor.x;
          this.playerPos.z = anchor.z;
          this.callbacks.onNotify('Concealed inside Acoustic Alcove');
        } else {
          this.hiddenAlcovePos = null;
        }
      }
    }
  }

  private enterVehicle(veh: ActiveVehicle) {
    this.activeVehicle = veh;
    this.isHidden = false;
    this.isCrouching = false;
    this.playerRig.root.visible = false;
    this.camYaw = veh.yaw;
    this.callbacks.onNotify(`Entered ${veh.name}`);
    this.emitHudSnapshot();
  }

  private exitVehicle() {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    v.speed = 0;
    const exitX = v.x + Math.cos(v.yaw) * 2.4;
    const exitZ = v.z - Math.sin(v.yaw) * 2.4;
    const safe = resolveHorizontalCollision(exitX, exitZ, 0, 0.55, this.world.colliders);
    this.playerPos.set(safe.x, groundHeightAt(safe.x, safe.z), safe.z);
    this.playerRig.root.visible = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.activeVehicle = null;
    this.callbacks.onNotify('Exited vehicle');
    this.emitHudSnapshot();
  }

  private updateGameplayCamera(dt: number) {
    const isVeh = !!this.activeVehicle;
    const dist = isVeh ? Math.max(8.5, this.camDistance + 2.2) : this.camDistance;
    const targetHeight = isVeh ? 1.85 : this.isCrouching ? 1.25 : 1.65;

    _v3CamTarget.set(this.playerPos.x, this.playerPos.y + targetHeight, this.playerPos.z);

    const horizDist = Math.cos(this.camPitch) * dist;
    const vertDist = Math.sin(this.camPitch) * dist;
    _v3CamDesired.set(
      _v3CamTarget.x + Math.sin(this.camYaw) * horizDist,
      _v3CamTarget.y + Math.max(0.8, vertDist + 1.1),
      _v3CamTarget.z + Math.cos(this.camYaw) * horizDist
    );

    // Camera wall pull-in via raycast against environment buildings so camera never clips inside walls
    _rayDir.subVectors(_v3CamDesired, _v3CamTarget);
    const fullLen = _rayDir.length();
    if (fullLen > 0.1) {
      _rayDir.divideScalar(fullLen);
      this.cameraRaycaster.set(_v3CamTarget, _rayDir);
      this.cameraRaycaster.far = fullLen;
      const hits = this.cameraRaycaster.intersectObjects(this.world.environmentMeshes, false);
      if (hits.length > 0 && hits[0].distance < fullLen) {
        const pullDist = Math.max(1.8, hits[0].distance - 0.5);
        _v3CamDesired.copy(_v3CamTarget).addScaledVector(_rayDir, pullDist);
      }
    }

    // Clamp camera safely above terrain
    const camFloor = groundHeightAt(_v3CamDesired.x, _v3CamDesired.z) + 0.85;
    if (_v3CamDesired.y < camFloor) _v3CamDesired.y = camFloor;

    const dampK = 1 - Math.exp(-10 * dt);
    this.camCurrentPos.lerp(_v3CamDesired, dampK);
    this.camCurrentLook.lerp(_v3CamTarget, dampK);

    // Dynamic FOV kick at high vehicle speed
    const targetFov = isVeh
      ? 58 + Math.min(14, Math.abs(this.activeVehicle!.speed) * 0.45)
      : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    // Decaying trauma^2 camera shake
    this.camera.position.copy(this.camCurrentPos);
    if (this.cameraTrauma > 0.005 && !this.settings.accessibility.reducedMotion) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.45;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    } else {
      this.cameraTrauma = 0;
    }

    this.camera.lookAt(this.camCurrentLook);
  }

  private emitHudSnapshot() {
    const missions = deriveMissionsFromProgress(this.progress);
    const activeMission =
      missions.find((m) => m.id === this.progress.activeMissionId) ??
      missions.find((m) => m.status === 'active') ??
      missions[0];

    const currentObj = activeMission?.objectives.find((o) => !o.completed);
    let objectiveDistance: number | null = null;

    const blips: MinimapBlip[] = [];
    if (currentObj?.targetPos) {
      objectiveDistance = Math.round(
        Math.hypot(
          currentObj.targetPos.x - this.playerPos.x,
          currentObj.targetPos.z - this.playerPos.z
        )
      );
      blips.push({
        x: currentObj.targetPos.x,
        z: currentObj.targetPos.z,
        type: 'objective',
        label: currentObj.label,
      });
    }
    if (this.progress.customWaypoint) {
      blips.push({
        x: this.progress.customWaypoint.x,
        z: this.progress.customWaypoint.z,
        type: 'waypoint',
        label: this.progress.customWaypoint.label,
      });
    }

    for (const npc of this.npcs) {
      if (Math.hypot(npc.x - this.playerPos.x, npc.z - this.playerPos.z) < 60) {
        blips.push({ x: npc.x, z: npc.z, type: 'npc', label: npc.name });
      }
    }
    for (const en of this.enemies) {
      if (Math.hypot(en.x - this.playerPos.x, en.z - this.playerPos.z) < 60) {
        blips.push({
          x: en.x,
          z: en.z,
          type: 'enemy',
          alert: en.stunTimer <= 0 && this.stealthState !== 'hidden',
        });
      }
    }
    for (const veh of this.vehicles) {
      if (!veh.isTraffic && veh !== this.activeVehicle) {
        if (Math.hypot(veh.x - this.playerPos.x, veh.z - this.playerPos.z) < 70) {
          blips.push({ x: veh.x, z: veh.z, type: 'vehicle', label: veh.name });
        }
      }
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      playerYaw: this.playerYaw,
      district: getDistrictAt(this.playerPos.x, this.playerPos.z),
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      pulseEnergy: Math.round(this.pulseEnergy),
      stealthState: this.stealthState,
      stealthDetection: Math.round(this.stealthDetection),
      isCrouching: this.isCrouching,
      isHidden: this.isHidden,
      isDriving: !!this.activeVehicle,
      activeVehicle: this.activeVehicle
        ? {
            id: this.activeVehicle.id,
            name: this.activeVehicle.name,
            speedKmh: Math.round(Math.abs(this.activeVehicle.speed) * 3.8),
            hull: this.activeVehicle.hull,
            maxHull: this.activeVehicle.maxHull,
            boost: Math.round(this.activeVehicle.boost),
          }
        : null,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      interactPrompt: this.nearestPrompt,
      activeMissionId: activeMission?.id ?? 'm1_awakening',
      activeObjectiveText:
        currentObj?.label ?? 'Explore Vantara City or review your Investigation Journal [Tab]',
      objectiveDistance,
      minimapBlips: blips,
      fps: Math.round(this.fpsSmoothed),
      playTimeSeconds: Math.round(this.playTimeSeconds),
      enemiesDisrupted: this.enemiesDisrupted,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('mousemove', this.onPointerMove);
    window.removeEventListener('mouseup', this.onPointerUp);

    if (this.renderer) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('mousedown', this.onPointerDown);
      dom.removeEventListener('wheel', this.onWheel);
      if (dom.parentElement) dom.parentElement.removeChild(dom);
    }

    this.scene?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    this.envRT?.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
  }
}

// Re-export helpers for external inspection if needed
export { WORLD_SECRETS };
