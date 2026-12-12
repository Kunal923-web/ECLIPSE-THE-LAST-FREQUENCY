export type GamePhase = 'title' | 'cinematic' | 'playing' | 'paused' | 'gameover';

export type DistrictId =
  | 'central'
  | 'old_quarter'
  | 'industrial'
  | 'residential'
  | 'research'
  | 'wilderness'
  | 'underground';

export type FactionId = 'mnemos_directorate' | 'echo_collective' | 'civic_guard';

export type WeatherType = 'clear' | 'overcast' | 'rain' | 'eclipse_storm';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type OutfitId = 'transit_coat' | 'directorate_recon' | 'echo_nomad';

export type StealthState = 'hidden' | 'caution' | 'detected';

export type EndingType = 'fractured_truth' | 'continuity_protocol' | 'silent_frequency';

export type EnemyArchetype = 'recon_drone' | 'directorate_enforcer' | 'relay_turret';

export type NPCBehaviorState = 'patrol' | 'idle' | 'converse' | 'caution' | 'alert' | 'companion';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  vaultable?: boolean;
  district: DistrictId;
}

export interface DistrictInfo {
  id: DistrictId;
  name: string;
  subtitle: string;
  description: string;
  center: { x: number; z: number };
  radius: number;
  color: string;
  ambientTone: number;
  restricted?: boolean;
}

export interface MissionObjective {
  id: string;
  label: string;
  targetPos?: { x: number; z: number };
  targetDistrict?: DistrictId;
  completed: boolean;
}

export interface Mission {
  id: string;
  chapter: number;
  type: 'main' | 'side';
  title: string;
  summary: string;
  faction?: FactionId;
  status: 'locked' | 'available' | 'active' | 'completed';
  objectives: MissionObjective[];
  rewardText: string;
  playableInVerticalSlice: boolean;
}

export interface Clue {
  id: string;
  title: string;
  category: 'memory' | 'terminal' | 'witness' | 'artifact';
  district: DistrictId;
  summary: string;
  detail: string;
  found: boolean;
}

export interface MemoryReconstruction {
  id: string;
  title: string;
  cluePair: [string, string];
  unlocked: boolean;
  revelation: string;
  unlocksFlag: string;
}

export interface DialogueChoice {
  id: string;
  text: string;
  nextNodeId: string | null;
  factionDelta?: Partial<Record<FactionId, number>>;
  grantClueId?: string;
  grantItemId?: string;
  setFlag?: string;
  advanceMissionId?: string;
  completeObjectiveId?: string;
  triggerPuzzleId?: string;
  triggerEnding?: EndingType;
  requiresFlag?: string;
  requiresClueId?: string;
}

export interface DialogueNode {
  id: string;
  speaker: string;
  role: string;
  faction?: FactionId;
  text: string;
  choices: DialogueChoice[];
}

export interface NPCProfile {
  id: string;
  name: string;
  role: string;
  faction: FactionId;
  district: DistrictId;
  personality: string;
  bio: string;
  startPos: { x: number; z: number };
  patrolPoints: { x: number; z: number }[];
  accentColor: string;
  trust: number;
  dialogueRootId: string;
  scheduleSummary: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'key' | 'consumable' | 'device' | 'shard';
  description: string;
  quantity: number;
  usable?: boolean;
}

export interface WorldSecret {
  id: string;
  title: string;
  district: DistrictId;
  x: number;
  z: number;
  lore: string;
  discovered: boolean;
}

export interface PuzzleConfig {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  targetBands: [number, number, number];
  tolerance: number;
  rewardFlag: string;
  rewardClueId?: string;
  completeObjectiveId?: string;
}

export interface KeyBindings {
  forward: string;
  backward: string;
  left: string;
  right: string;
  sprint: string;
  jump: string;
  crouch: string;
  interact: string;
  pulse: string;
  journal: string;
  map: string;
}

export interface AudioSettings {
  masterMuted: boolean;
  music: number;
  effects: number;
  ambient: number;
  dialogue: number;
}

export interface GraphicsSettings {
  quality: GraphicsQuality;
  resolutionScale: number;
  shadows: boolean;
}

export interface AccessibilitySettings {
  highContrastHud: boolean;
  reducedMotion: boolean;
  mobileControls: boolean;
  invertY: boolean;
  mouseSensitivity: number;
}

export interface SettingsState {
  audio: AudioSettings;
  graphics: GraphicsSettings;
  accessibility: AccessibilitySettings;
  keyBindings: KeyBindings;
}

export interface VehicleSnapshot {
  id: string;
  name: string;
  speedKmh: number;
  hull: number;
  maxHull: number;
  boost: number;
}

export interface InteractablePrompt {
  id: string;
  type: 'terminal' | 'npc' | 'vehicle' | 'secret' | 'puzzle' | 'hide' | 'pickup' | 'core';
  label: string;
  sublabel?: string;
  distance: number;
}

export interface MinimapBlip {
  x: number;
  z: number;
  type: 'npc' | 'enemy' | 'vehicle' | 'objective' | 'secret' | 'waypoint' | 'terminal';
  label?: string;
  alert?: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  playerPos: Vec3;
  playerYaw: number;
  district: DistrictId;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  pulseEnergy: number;
  stealthState: StealthState;
  stealthDetection: number;
  isCrouching: boolean;
  isHidden: boolean;
  isDriving: boolean;
  activeVehicle: VehicleSnapshot | null;
  timeOfDay: number; // 0..24
  weather: WeatherType;
  interactPrompt: InteractablePrompt | null;
  activeMissionId: string;
  activeObjectiveText: string;
  objectiveDistance: number | null;
  minimapBlips: MinimapBlip[];
  fps: number;
  playTimeSeconds: number;
  enemiesDisrupted: number;
}

export interface WorldProgressState {
  playerPos: Vec3;
  playerYaw: number;
  health: number;
  stamina: number;
  timeOfDay: number;
  weather: WeatherType;
  outfit: OutfitId;
  discoveredDistricts: DistrictId[];
  completedObjectives: string[];
  activeMissionId: string;
  completedMissions: string[];
  foundClues: string[];
  unlockedMemories: string[];
  discoveredSecrets: string[];
  inventory: InventoryItem[];
  factionStanding: Record<FactionId, number>;
  npcTrust: Record<string, number>;
  worldFlags: string[];
  customWaypoint: { x: number; z: number; label: string } | null;
  playTimeSeconds: number;
  enemiesDisrupted: number;
  endingReached: EndingType | null;
}

export interface SaveSlotData {
  slotId: string;
  label: string;
  savedAt: string;
  district: DistrictId;
  activeMissionTitle: string;
  playTimeSeconds: number;
  progress: WorldProgressState;
}
