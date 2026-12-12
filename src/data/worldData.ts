import { DistrictId, DistrictInfo, PuzzleConfig, SettingsState, WorldSecret } from '../game/types';

export const WORLD_PLAYABLE_RADIUS = 148;
export const WORLD_TERRAIN_RADIUS = 220;

export const PLAYER_SPAWN = {
  x: 0,
  y: 0,
  z: 19.5,
  yaw: 0, // facing -Z toward MNEMOS Relay Spire
};

export const DISTRICTS: DistrictInfo[] = [
  {
    id: 'central',
    name: 'Central District',
    subtitle: 'MNEMOS Spire & Station 17 Plaza',
    description:
      'Glass-and-titanium corporate towers flanking the wide Meridian Boulevard. The MNEMOS Relay Spire dominates the northern skyline above Station 17.',
    center: { x: 0, z: 0 },
    radius: 48,
    color: '#38BDF8',
    ambientTone: 110,
  },
  {
    id: 'old_quarter',
    name: 'Old Quarter',
    subtitle: 'Pre-Sync Stone Lanes & Bell Archive',
    description:
      'Narrow pre-2030 masonry alleys where analog paper records still survive outside the MNEMOS memory grid.',
    center: { x: -72, z: -16 },
    radius: 44,
    color: '#D97706',
    ambientTone: 92,
  },
  {
    id: 'industrial',
    name: 'Industrial Zone',
    subtitle: 'Substation 4 & Freight Conduits',
    description:
      'Heavy power substations, corrugated freight depots, and cooling conduits that feed the city-wide neural synchronization grid.',
    center: { x: -56, z: 62 },
    radius: 44,
    color: '#EA580C',
    ambientTone: 78,
  },
  {
    id: 'residential',
    name: 'Residential District',
    subtitle: 'Kestrel Apartments & Lantern Market',
    description:
      'Tiered modular housing blocks and an open-air night market where citizens quietly trade unverified pre-Eclipse keepsakes.',
    center: { x: 72, z: 10 },
    radius: 44,
    color: '#10B981',
    ambientTone: 124,
  },
  {
    id: 'research',
    name: 'Research Sector',
    subtitle: 'MNEMOS Core Labs & Signal Vault',
    description:
      'Sterile acoustic laboratories and the restricted Signal Core Array guarded by Directorate drones and suppression turrets.',
    center: { x: 10, z: -88 },
    radius: 46,
    color: '#6366F1',
    ambientTone: 138,
    restricted: true,
  },
  {
    id: 'wilderness',
    name: 'Outer Wilderness',
    subtitle: 'Vantara Ridge & Flooded Observatory',
    description:
      'Pine-covered hills, the dark channel of the Vantara River, and a pre-Eclipse radio observatory overlooking the metropolis.',
    center: { x: 78, z: -76 },
    radius: 50,
    color: '#22C55E',
    ambientTone: 86,
  },
  {
    id: 'underground',
    name: 'Underground Network',
    subtitle: 'Station 17 Sunken Transit Trench',
    description:
      'Decommissioned mag-rail trenches and buried MNEMOS fiber vaults beneath southern Central District.',
    center: { x: 0, z: 54 },
    radius: 34,
    color: '#0EA5E9',
    ambientTone: 68,
  },
];

export const DISTRICT_MAP: Record<DistrictId, DistrictInfo> = DISTRICTS.reduce(
  (acc, d) => {
    acc[d.id] = d;
    return acc;
  },
  {} as Record<DistrictId, DistrictInfo>
);

/**
 * Deterministic terrain height function used identically by physics, world building,
 * vegetation placement, and vehicle grounding so nothing floats or sinks.
 */
export function groundHeightAt(x: number, z: number): number {
  const distFromCenter = Math.hypot(x, z);
  // Central urban basin and primary road corridors remain flat for crisp road & building placement
  if (distFromCenter < 78) {
    // Subtle sunken transit trench in Underground Access area (x in -14..14, z in 44..66)
    if (Math.abs(x) < 13 && z > 44 && z < 66) {
      const edgeX = Math.max(0, 1 - Math.abs(x) / 13);
      const edgeZ = Math.min((z - 44) / 6, (66 - z) / 6, 1);
      return -1.4 * Math.min(1, edgeX * 1.4) * Math.max(0, edgeZ);
    }
    return 0;
  }

  // Smooth transition into Outer Wilderness hills (NE/NW) and Vantara River channel (East-North-East)
  const blend = Math.min(1, (distFromCenter - 78) / 36);
  const smooth = blend * blend * (3 - 2 * blend);

  // Vantara River shallow depression running near x = 96..118, z < -10
  const riverDist = Math.abs(x - (102 + Math.sin(z * 0.035) * 10));
  if (riverDist < 12 && z < 15) {
    const riverDepth = (1 - riverDist / 12) * -1.1 * smooth;
    return riverDepth;
  }

  const ridge =
    Math.sin(x * 0.032) * Math.cos(z * 0.028) * 3.8 +
    Math.sin((x + z) * 0.018) * 2.4;

  // Perimeter rise beyond playable radius creates natural highland horizon
  const rimLift =
    distFromCenter > WORLD_PLAYABLE_RADIUS - 10
      ? Math.pow((distFromCenter - (WORLD_PLAYABLE_RADIUS - 10)) / 42, 1.55) * 14
      : 0;

  return Math.max(-1.2, ridge * smooth + rimLift);
}

export function getDistrictAt(x: number, z: number): DistrictId {
  // Check Underground sunken access first
  if (Math.abs(x) <= 24 && z >= 38 && z <= 78) {
    return 'underground';
  }
  let closest: DistrictId = 'central';
  let minScore = Infinity;
  for (const d of DISTRICTS) {
    if (d.id === 'underground') continue;
    const dist = Math.hypot(x - d.center.x, z - d.center.z) / d.radius;
    if (dist < minScore) {
      minScore = dist;
      closest = d.id;
    }
  }
  return closest;
}

export const PUZZLES: Record<string, PuzzleConfig> = {
  relay_calibration: {
    id: 'relay_calibration',
    title: 'Substation 4 Harmonic Calibration',
    subtitle: 'MNEMOS Relay Frequency Lock',
    description:
      'Align the carrier frequency, harmonic amplitude, and phase offset to match the pre-Eclipse broadcast signature recorded at Terminal 17.',
    targetBands: [68, 42, 75],
    tolerance: 6,
    rewardFlag: 'relay_calibrated',
    rewardClueId: 'clue_carrier_wave',
    completeObjectiveId: 'obj_m2_calibrate',
  },
  vault_override: {
    id: 'vault_override',
    title: 'Signal Core Synchronization Lock',
    subtitle: 'Research Sector Primary Array',
    description:
      'Isolate Iteration 17’s residual waveform inside the MNEMOS Signal Core to expose the master memory ledger.',
    targetBands: [34, 84, 52],
    tolerance: 5,
    rewardFlag: 'signal_core_unlocked',
    rewardClueId: 'clue_iteration_ledger',
    completeObjectiveId: 'obj_m4_decrypt',
  },
};

export const WORLD_SECRETS: WorldSecret[] = [
  // Central District (5)
  { id: 'sec_01', title: 'Burned Transit Pass #17', district: 'central', x: -15, z: 19, lore: 'A mag-rail card issued to "K. Mercer" dated three days after the Eclipse—yet the ink is stamped 2046.', discovered: false },
  { id: 'sec_02', title: 'Shattered MNEMOS Halo', district: 'central', x: 18, z: -12, lore: 'Consumer neural halo burnt out mid-sync. Its buffer repeats one phrase: "Who lived my Tuesday?"', discovered: false },
  { id: 'sec_03', title: 'Spire Maintenance Log 04', district: 'central', x: -16, z: -38, lore: 'Engineers reported a 14-second silence across all seven districts before the Spire switched to local backup.', discovered: false },
  { id: 'sec_04', title: 'Meridian Fountain Plaque', district: 'central', x: 14, z: 24, lore: 'Commemorates Vantara’s 2041 Civic Memory Charter. Someone scratched "WE DID NOT CONSENT" into the brass.', discovered: false },
  { id: 'sec_05', title: 'Directorate Courier Drop', district: 'central', x: 28, z: -26, lore: 'Encrypted canister listing 17 previous operatives assigned to "Project Meridian Continuity."', discovered: false },

  // Old Quarter (5)
  { id: 'sec_06', title: 'Handwritten Wedding Ledger', district: 'old_quarter', x: -64, z: -8, lore: 'Paper registry proving two strangers in the Residential District were married for nine years before the Eclipse.', discovered: false },
  { id: 'sec_07', title: 'Bell Tower Acoustic Plate', district: 'old_quarter', x: -82, z: -24, lore: 'Copper resonance plate tuned to 432 Hz—the exact dead-zone frequency MNEMOS filters cannot overwrite.', discovered: false },
  { id: 'sec_08', title: 'Analog Film Strip #09', district: 'old_quarter', x: -56, z: -32, lore: 'Silver-halide negatives showing the Research Sector vault under construction five years earlier than official records.', discovered: false },
  { id: 'sec_09', title: 'Miriam’s Sealed Envelope', district: 'old_quarter', x: -78, z: 8, lore: 'Contains a sketch of your own face drawn two months before you woke up in Station 17.', discovered: false },
  { id: 'sec_10', title: 'Chalk Tally Marks', district: 'old_quarter', x: -90, z: -10, lore: 'Seventeen vertical tally marks etched behind an old stone arch, accompanied by coordinates to Substation 4.', discovered: false },

  // Industrial Zone (4)
  { id: 'sec_11', title: 'Overclocked Capacitor Core', district: 'industrial', x: -48, z: 54, lore: 'Substation 4 drew 400% city load at 02:17 AM on Eclipse night—enough to rewrite every halo in Vantara.', discovered: false },
  { id: 'sec_12', title: 'Freight Manifest 49-B', district: 'industrial', x: -70, z: 72, lore: 'Cargo manifests for unmarked cryo-server racks routed straight from the docks into the Underground Network.', discovered: false },
  { id: 'sec_13', title: 'Vektor-09 Diagnostic Chip', district: 'industrial', x: -40, z: 74, lore: 'Backup firmware showing an engineer deliberately removed Vektor-09’s memory-wipe routine.', discovered: false },
  { id: 'sec_14', title: 'Coolant Valve Graffiti', district: 'industrial', x: -74, z: 46, lore: 'Stenciled Echo Collective symbol reading: "A borrowed memory is a quiet cage."', discovered: false },

  // Residential District (4)
  { id: 'sec_15', title: 'Lantern Market Audio Cassette', district: 'residential', x: 64, z: 16, lore: 'Magnetic tape voice diary from a mother whose child remembers growing up in a coastal town that does not exist.', discovered: false },
  { id: 'sec_16', title: 'Kestrel Apt. 4B Keycard', district: 'residential', x: 84, z: -2, lore: 'Lease receipt in your handwriting—canceled by Directorate order on Iteration 14.', discovered: false },
  { id: 'sec_17', title: 'Black-Market Signal Filter', district: 'residential', x: 58, z: -8, lore: 'Improvised copper-mesh headband sold at the market to block midnight MNEMOS drift pings.', discovered: false },
  { id: 'sec_18', title: 'Civic Ration Notice', district: 'residential', x: 86, z: 26, lore: 'Notice suspending inter-city rail departures until "collective biographical alignment reaches 98%."', discovered: false },

  // Research Sector (4)
  { id: 'sec_19', title: 'Neural Drift Clinical Chart', district: 'research', x: -6, z: -76, lore: 'Shows 63% of Vantara citizens now carry spliced timeline memories from neighboring archive nodes.', discovered: false },
  { id: 'sec_20', title: 'Voss’s Personal Memo', district: 'research', x: 26, z: -82, lore: 'Director Voss wrote: "If the truth breaks social cohesion, Continuity is the only mercy left."', discovered: false },
  { id: 'sec_21', title: 'Iteration 17 Recovery Tape', district: 'research', x: 4, z: -102, lore: 'Last recording of your prior self: "They reset me when I reached the Core. Hide the key in Station 17."', discovered: false },
  { id: 'sec_22', title: 'Acoustic Dampening Spec', district: 'research', x: -18, z: -94, lore: 'Technical blueprint explaining how the Spire projects standing waves across the Vantara basin.', discovered: false },

  // Outer Wilderness (4)
  { id: 'sec_23', title: 'Observatory Dish Log', district: 'wilderness', x: 76, z: -78, lore: 'Recorded an anomalous low-frequency pulse originating beneath Central District 11 seconds before the Eclipse.', discovered: false },
  { id: 'sec_24', title: 'Riverbank Survey Beacon', district: 'wilderness', x: 96, z: -52, lore: 'Water-table sensors reveal a massive hollow cavern extending under the river toward the Research Sector.', discovered: false },
  { id: 'sec_25', title: 'Abandoned Camp Journal', district: 'wilderness', x: 64, z: -96, lore: 'Written by runaway MNEMOS technicians who fled into the ridge pines to escape mandatory halo recalibration.', discovered: false },
  { id: 'sec_26', title: 'Weathered Compass', district: 'wilderness', x: 88, z: -90, lore: 'Its needle trembles whenever the Spire cycles its hourly broadcast sweep.', discovered: false },

  // Underground Network (4)
  { id: 'sec_27', title: 'Station 17 Wall Scratch', district: 'underground', x: -8, z: 52, lore: 'Carved into the concrete platform pillar: "Do not trust the first voice that knows your name."', discovered: false },
  { id: 'sec_28', title: 'Fiber Trunk Junction Box', district: 'underground', x: 9, z: 58, lore: 'Shows a clandestine splice routing raw unedited human memories out of the Spire into an Echo Collective dead-drop.', discovered: false },
  { id: 'sec_29', title: 'Ferryman’s Lantern Token', district: 'underground', x: 0, z: 68, lore: 'Brass subway token granting passage through flooded maintenance corridors.', discovered: false },
  { id: 'sec_30', title: 'Origin Seed Cartridge', district: 'underground', x: -6, z: 62, lore: 'The uncorrupted baseline backup of Vantara’s 2048 civic memory archive—hidden here by Iteration 12.', discovered: false },
];

export const DEFAULT_SETTINGS: SettingsState = {
  audio: {
    masterMuted: false,
    music: 0.55,
    effects: 0.75,
    ambient: 0.6,
    dialogue: 0.85,
  },
  graphics: {
    quality: 'high',
    resolutionScale: 1,
    shadows: true,
  },
  accessibility: {
    highContrastHud: false,
    reducedMotion: false,
    mobileControls: false,
    invertY: false,
    mouseSensitivity: 1,
  },
  keyBindings: {
    forward: 'KeyW',
    backward: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    sprint: 'ShiftLeft',
    jump: 'Space',
    crouch: 'KeyC',
    interact: 'KeyE',
    pulse: 'KeyF',
    journal: 'Tab',
    map: 'KeyM',
  },
};

export const OUTFIT_CATALOG = [
  {
    id: 'transit_coat' as const,
    name: 'Transit Field Coat',
    description: 'Weatherproof graphite trench with subtle slate lining recovered at Station 17.',
    coatColor: 0x242a36,
    trimColor: 0x38bdf8,
    pantsColor: 0x161a22,
  },
  {
    id: 'directorate_recon' as const,
    name: 'Directorate Recon Shell',
    description: 'High-collar obsidian tactical jacket with brushed titanium shoulder plates.',
    coatColor: 0x151923,
    trimColor: 0x6366f1,
    pantsColor: 0x0f121a,
  },
  {
    id: 'echo_nomad' as const,
    name: 'Echo Collective Weave',
    description: 'Copper-lined signal-dampening parka favored by Old Quarter archivists.',
    coatColor: 0x3a2e26,
    trimColor: 0xf59e0b,
    pantsColor: 0x1e2024,
  },
];
