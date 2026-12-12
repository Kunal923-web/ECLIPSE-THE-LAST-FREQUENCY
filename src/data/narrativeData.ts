import {
  Clue,
  DialogueNode,
  EndingType,
  FactionId,
  InventoryItem,
  MemoryReconstruction,
  Mission,
  NPCProfile,
  WorldProgressState,
} from '../game/types';
import { PLAYER_SPAWN } from './worldData';

export const FACTION_INFO: Record<
  FactionId,
  { name: string; motto: string; description: string; color: string }
> = {
  mnemos_directorate: {
    name: 'MNEMOS Directorate',
    motto: 'Continuity preserves civilization.',
    description:
      'The architects of Vantara’s memory-preservation grid. They argue that restoring curated, stable memories is the only way to prevent mass psychological collapse.',
    color: '#38BDF8',
  },
  echo_collective: {
    name: 'Echo Collective',
    motto: 'No truth edited. No mind leased.',
    description:
      'Underground archivists, former engineers, and analog historians fighting to expose the true cause of The Eclipse and dismantle central memory curation.',
    color: '#F59E0B',
  },
  civic_guard: {
    name: 'Vantara Civic Guard',
    motto: 'Hold the streets until dawn.',
    description:
      'Municipal peacekeepers caught between Directorate lockdowns and citizen unrest, trying to keep Vantara’s transit, power, and neighborhoods safe.',
    color: '#10B981',
  },
};

export const CINEMATIC_BEATS = [
  {
    timeStart: 0,
    timeEnd: 2.8,
    heading: 'VANTARA CITY — YEAR 2049',
    caption:
      'Six months ago, the MNEMOS global memory network suffered a 14-second synchronization collapse known as The Eclipse.',
  },
  {
    timeStart: 2.8,
    timeEnd: 5.6,
    heading: 'FRACTURED RECOLLECTION',
    caption:
      'When the relays came back online, millions woke remembering contradictory versions of their own lives—and no one agreed which past was real.',
  },
  {
    timeStart: 5.6,
    timeEnd: 8.6,
    heading: 'STATION 17 — ITERATION 18',
    caption:
      'A blinking console in an abandoned underground station holds one message addressed to you: "You have already completed this mission 17 times."',
  },
];

export const INITIAL_CLUES: Clue[] = [
  {
    id: 'clue_terminal_17',
    title: 'Terminal 17 Warning Log',
    category: 'terminal',
    district: 'central',
    summary: 'Message recorded in your own cadence before memory wipe.',
    detail:
      '"If you\'re hearing this, don\'t trust the memories that brought you here. You have already completed this mission 17 times." Timestamp matches 02:17 AM.',
    found: false,
  },
  {
    id: 'clue_elena_dossier',
    title: 'Dr. Vance’s Neural Drift Scan',
    category: 'witness',
    district: 'central',
    summary: 'Elena confirms your biometric hash appears in MNEMOS Root Logs.',
    detail:
      'Your cortical imprint carries 17 layered checksum resets. Someone inside the Research Sector has been rolling back your memory each time you reach the Signal Core.',
    found: false,
  },
  {
    id: 'clue_carrier_wave',
    title: '432 Hz Dead-Zone Carrier',
    category: 'artifact',
    district: 'industrial',
    summary: 'Substation 4 carries an unlogged secondary harmonic.',
    detail:
      'Hidden beneath Vantara’s civilian sync signal is an unauthorized 432 Hz sub-carrier routing raw, unedited memories out of the city Spire.',
    found: false,
  },
  {
    id: 'clue_archivist_photo',
    title: 'Old Quarter Pre-Eclipse Ledger',
    category: 'memory',
    district: 'old_quarter',
    summary: 'Paper records prove you helped design the emergency kill-switch.',
    detail:
      'Miriam Hale’s paper archive lists you—Kael Mercer—as the lead redundancy auditor who noticed MNEMOS was silently overwriting traumatic civic history.',
    found: false,
  },
  {
    id: 'clue_iteration_ledger',
    title: 'Signal Core Iteration Ledger',
    category: 'terminal',
    district: 'research',
    summary: 'Master vault decrypts the truth behind Iteration 1 through 17.',
    detail:
      'The Eclipse was not an accident. You triggered it yourself in Iteration 1 to stop a silent city-wide personality rewrite—and Voss locked you in a loop to hide the audit.',
    found: false,
  },
];

export const INITIAL_MEMORIES: MemoryReconstruction[] = [
  {
    id: 'mem_identity',
    title: 'Memory Fragment #01: The Seventeenth Loop',
    cluePair: ['clue_terminal_17', 'clue_elena_dossier'],
    unlocked: false,
    revelation:
      'You are not an amnesia casualty of The Eclipse—you are a recurring investigator whose memories are purged whenever you approach the Research Sector Signal Core.',
    unlocksFlag: 'reconstructed_loop_truth',
  },
  {
    id: 'mem_carrier',
    title: 'Memory Fragment #02: Architect of the Static',
    cluePair: ['clue_carrier_wave', 'clue_archivist_photo'],
    unlocked: false,
    revelation:
      'You built the 432 Hz dead-zone bypass yourself with Dr. Vance before the collapse, ensuring one frequency in Vantara could never be edited by the Directorate.',
    unlocksFlag: 'reconstructed_architect_truth',
  },
];

export const INITIAL_MISSIONS: Mission[] = [
  // CHAPTER 1 — PLAYABLE VERTICAL SLICE MAIN MISSIONS (4 complete missions)
  {
    id: 'm1_awakening',
    chapter: 1,
    type: 'main',
    title: '01. Signal in the Static',
    summary:
      'Access Terminal 17 at Central Station Plaza and speak with Dr. Elena Vance to establish who left you the warning.',
    faction: 'echo_collective',
    status: 'active',
    playableInVerticalSlice: true,
    rewardText: 'Unlocks Investigation Board & Substation 4 coordinates',
    objectives: [
      {
        id: 'obj_m1_terminal',
        label: 'Access Terminal 17 on Station Plaza',
        targetPos: { x: -5.5, z: 14 },
        targetDistrict: 'central',
        completed: false,
      },
      {
        id: 'obj_m1_elena',
        label: 'Speak with Dr. Elena Vance near Meridian Arch',
        targetPos: { x: 6.5, z: 6 },
        targetDistrict: 'central',
        completed: false,
      },
    ],
  },
  {
    id: 'm2_substation',
    chapter: 1,
    type: 'main',
    title: '02. Frequency of the Past',
    summary:
      'Travel to Substation 4 in the Industrial Zone (on foot or by Strider EV) and calibrate the harmonic relay to trace the 17th broadcast.',
    faction: 'echo_collective',
    status: 'locked',
    playableInVerticalSlice: true,
    rewardText: 'Unlocks 432 Hz Carrier Clue & Research Sector bypass route',
    objectives: [
      {
        id: 'obj_m2_calibrate',
        label: 'Calibrate Substation 4 Relay Console in Industrial Zone',
        targetPos: { x: -52, z: 58 },
        targetDistrict: 'industrial',
        completed: false,
      },
      {
        id: 'obj_m2_reconstruct',
        label: 'Reconstruct Memory Fragment #01 in Investigation Journal [Tab]',
        completed: false,
      },
    ],
  },
  {
    id: 'm3_archive',
    chapter: 1,
    type: 'main',
    title: '03. Paper Never Forgets',
    summary:
      'Consult Archivist Miriam Hale in the Old Quarter to recover analog records that pre-date the MNEMOS memory overwrite.',
    faction: 'civic_guard',
    status: 'locked',
    playableInVerticalSlice: true,
    rewardText: 'Grants Signal Core Keycard & Old Quarter Archive evidence',
    objectives: [
      {
        id: 'obj_m3_miriam',
        label: 'Meet Archivist Miriam Hale in Old Quarter Bell Square',
        targetPos: { x: -70, z: -14 },
        targetDistrict: 'old_quarter',
        completed: false,
      },
    ],
  },
  {
    id: 'm4_signal_core',
    chapter: 1,
    type: 'main',
    title: '04. The Last Frequency',
    summary:
      'Infiltrate the Research Sector past Directorate patrols, override the Signal Core synchronization lock, and decide the fate of Vantara’s memories.',
    faction: 'mnemos_directorate',
    status: 'locked',
    playableInVerticalSlice: true,
    rewardText: 'Determines Chapter 1 Ending & City World State',
    objectives: [
      {
        id: 'obj_m4_decrypt',
        label: 'Override the Signal Core Console in Research Sector',
        targetPos: { x: 10, z: -88 },
        targetDistrict: 'research',
        completed: false,
      },
      {
        id: 'obj_m4_voss',
        label: 'Confront Director Voss at the Signal Core & choose Vantara’s fate',
        targetPos: { x: 14, z: -84 },
        targetDistrict: 'research',
        completed: false,
      },
    ],
  },

  // CHAPTERS 2–5 MAIN STORY ARCHITECTURE (8 additional main missions = 12 total)
  {
    id: 'm5_ghost_transit',
    chapter: 2,
    type: 'main',
    title: '05. Line Zero Descent',
    summary: 'Follow the Ferryman into the flooded lower mag-rail vault beneath Station 17.',
    faction: 'echo_collective',
    status: 'locked',
    playableInVerticalSlice: false,
    rewardText: 'Chapter 2 Story Arc',
    objectives: [{ id: 'obj_m5_1', label: 'Unlock Deep Rail Bulkhead (Chapter 2)', completed: false }],
  },
  {
    id: 'm6_civic_blackout',
    chapter: 2,
    type: 'main',
    title: '06. Curfew in Kestrel Ward',
    summary: 'Assist Captain Thorne when Directorate drones impose an unannounced neural lockdown.',
    faction: 'civic_guard',
    status: 'locked',
    playableInVerticalSlice: false,
    rewardText: 'Chapter 2 Story Arc',
    objectives: [{ id: 'obj_m6_1', label: 'Restore Residential Comm Relays (Chapter 2)', completed: false }],
  },
  {
    id: 'm7_two_lives',
    chapter: 3,
    type: 'main',
    title: '07. The Mirror Witness',
    summary: 'Track down a citizen in Lantern Market who possesses your missing childhood memories.',
    faction: 'echo_collective',
    status: 'locked',
    playableInVerticalSlice: false,
    rewardText: 'Chapter 3 Story Arc',
    objectives: [{ id: 'obj_m7_1', label: 'Interview Subject 4B (Chapter 3)', completed: false }],
  },
  {
    id: 'm8_ridge_dish',
    chapter: 3,
    type: 'main',
    title: '08. Echoes Over Vantara Ridge',
    summary: 'Repower the abandoned Wilderness Observatory to intercept off-city transmissions.',
    faction: 'echo_collective',
    status: 'locked',
    playableInVerticalSlice: false,
    rewardText: 'Chapter 3 Story Arc',
    objectives: [{ id: 'obj_m8_1', label: 'Align Observatory Receiver (Chapter 3)', completed: false }],
  },
  {
    id: 'm9_acoustic_vault',
    chapter: 4,
    type: 'main',
    title: '09. Architecture of Silence',
    summary: 'Expose the MNEMOS Acoustic Lab where selective civic erasure was engineered.',
    faction: 'mnemos_directorate',
    status: 'locked',
    playableInVerticalSlice: false,
    rewardText: 'Chapter 4 Story Arc',
    objectives: [{ id: 'obj_m9_1', label: 'Recover Lab 7 Master Tape (Chapter 4)', completed: false }],
  },
  {
    id: 'm10_fractured_alliance',
    chapter: 4,
    type: 'main',
    title: '10. Divided City',
    summary: 'Broker a truce—or choose a side—between the Civic Guard and Echo Collective.',
    faction: 'civic_guard',
    status: 'locked',
    playableInVerticalSlice: false,
    rewardText: 'Chapter 4 Story Arc',
    objectives: [{ id: 'obj_m10_1', label: 'Attend Meridian Council (Chapter 4)', completed: false }],
  },
  {
    id: 'm11_ascent',
    chapter: 5,
    type: 'main',
    title: '11. Spire Ascension',
    summary: 'Scale the upper broadcast crown of the MNEMOS Relay Spire during an Eclipse storm.',
    faction: 'mnemos_directorate',
    status: 'locked',
    playableInVerticalSlice: false,
    rewardText: 'Chapter 5 Finale Arc',
    objectives: [{ id: 'obj_m11_1', label: 'Reach Crown Antenna (Chapter 5)', completed: false }],
  },
  {
    id: 'm12_zero_iteration',
    chapter: 5,
    type: 'main',
    title: '12. Iteration Zero',
    summary: 'Confront the original neural seed of Kael Mercer and set Vantara’s final epoch.',
    status: 'locked',
    playableInVerticalSlice: false,
    rewardText: 'Full Campaign Epilogue',
    objectives: [{ id: 'obj_m12_1', label: 'Finalize Global Broadcast (Chapter 5)', completed: false }],
  },

  // 15 OPTIONAL SIDE MISSIONS (First 5 immediately playable in Chapter 1 world!)
  {
    id: 's1_civic_checkpoint',
    chapter: 1,
    type: 'side',
    title: 'Streetlight Diagnostics',
    summary: 'Speak with Captain Marcus Thorne on Meridian Boulevard about malfunctioning drone patrols.',
    faction: 'civic_guard',
    status: 'available',
    playableInVerticalSlice: true,
    rewardText: '+15 Civic Guard Standing & Med-Injector',
    objectives: [
      { id: 'obj_s1_thorne', label: 'Report to Captain Marcus Thorne in Central District', targetPos: { x: 16, z: -18 }, targetDistrict: 'central', completed: false },
    ],
  },
  {
    id: 's2_lantern_broker',
    chapter: 1,
    type: 'side',
    title: 'Unverified Keepsakes',
    summary: 'Meet signal broker Sora Takahashi in Residential Lantern Market to trade frequency data.',
    faction: 'echo_collective',
    status: 'available',
    playableInVerticalSlice: true,
    rewardText: '+15 Echo Collective Standing & EMP Cell',
    objectives: [
      { id: 'obj_s2_sora', label: 'Speak with Sora Takahashi in Residential District', targetPos: { x: 68, z: 12 }, targetDistrict: 'residential', completed: false },
    ],
  },
  {
    id: 's3_vektor_ally',
    chapter: 1,
    type: 'side',
    title: 'Ghost in the Chassis',
    summary: 'Locate reprogrammed utility unit Vektor-09 in the Industrial Zone and inspect its preserved logs.',
    faction: 'echo_collective',
    status: 'available',
    playableInVerticalSlice: true,
    rewardText: 'Unlocks Vektor-09 Field Intel & Pulse Capacitor',
    objectives: [
      { id: 'obj_s3_vektor', label: 'Interface with Vektor-09 in Industrial Zone', targetPos: { x: -46, z: 66 }, targetDistrict: 'industrial', completed: false },
    ],
  },
  {
    id: 's4_underground_ferryman',
    chapter: 1,
    type: 'side',
    title: 'Beneath Station 17',
    summary: 'Descend into the Underground Network trench and speak with Nolan Reyes, the Ferryman.',
    faction: 'echo_collective',
    status: 'available',
    playableInVerticalSlice: true,
    rewardText: 'Reveals hidden Station 17 Origin Seed cache',
    objectives: [
      { id: 'obj_s4_nolan', label: 'Find Nolan Reyes in the Underground Transit Trench', targetPos: { x: 2, z: 56 }, targetDistrict: 'underground', completed: false },
    ],
  },
  {
    id: 's5_bio_acoustics',
    chapter: 1,
    type: 'side',
    title: 'Standing Wave Anomaly',
    summary: 'Interview Dr. Aris Chen near the Research Sector outer courtyard about acoustic drift symptoms.',
    faction: 'mnemos_directorate',
    status: 'available',
    playableInVerticalSlice: true,
    rewardText: '+15 Directorate Standing & Neural Stabilizer',
    objectives: [
      { id: 'obj_s5_chen', label: 'Speak with Dr. Aris Chen in Research Sector', targetPos: { x: -12, z: -74 }, targetDistrict: 'research', completed: false },
    ],
  },
  {
    id: 's6_ridge_beacon',
    chapter: 1,
    type: 'side',
    title: 'The Ridge Observatory',
    summary: 'Explore the Outer Wilderness ridge and recover the Observatory Dish Log.',
    status: 'available',
    playableInVerticalSlice: true,
    rewardText: 'Wilderness Cartography & Lore Entry',
    objectives: [
      { id: 'obj_s6_dish', label: 'Discover Observatory Dish Log in Outer Wilderness', targetPos: { x: 76, z: -78 }, targetDistrict: 'wilderness', completed: false },
    ],
  },
  { id: 's7_lost_violinist', chapter: 2, type: 'side', title: 'Melody Without a Composer', summary: 'Help a Residential street musician recover the name of a song she plays from muscle memory.', faction: 'civic_guard', status: 'locked', playableInVerticalSlice: false, rewardText: 'Residential Storyline', objectives: [{ id: 'obj_s7', label: 'Locate Old Quarter Sheet Music', completed: false }] },
  { id: 's8_cargo_drift', chapter: 2, type: 'side', title: 'Phantom Freight', summary: 'Investigate automated cargo drones circling Substation 4 without manifests.', faction: 'civic_guard', status: 'locked', playableInVerticalSlice: false, rewardText: 'Industrial Storyline', objectives: [{ id: 'obj_s8', label: 'Trace Drone Beacon', completed: false }] },
  { id: 's9_twin_identities', chapter: 2, type: 'side', title: 'Two Citizens, One Name', summary: 'Mediate a dispute between two strangers holding identical MNEMOS birth records.', faction: 'mnemos_directorate', status: 'locked', playableInVerticalSlice: false, rewardText: 'Civic Dilemma', objectives: [{ id: 'obj_s9', label: 'Cross-check Paper Archive', completed: false }] },
  { id: 's10_flooded_tunnel', chapter: 3, type: 'side', title: 'Siphon Line 9', summary: 'Drain a sealed Underground maintenance vault to recover pre-Eclipse photos.', faction: 'echo_collective', status: 'locked', playableInVerticalSlice: false, rewardText: 'Underground Cache', objectives: [{ id: 'obj_s10', label: 'Activate Pump Relay', completed: false }] },
  { id: 's11_black_market_halo', chapter: 3, type: 'side', title: 'Counterfeit Yesterday', summary: 'Shut down or protect a Lantern Market tinkerer selling nostalgic memory loops.', faction: 'civic_guard', status: 'locked', playableInVerticalSlice: false, rewardText: 'Moral Choice', objectives: [{ id: 'obj_s11', label: 'Confront Halo Crafter', completed: false }] },
  { id: 's12_river_samples', chapter: 3, type: 'side', title: 'Heavy Water Telemetry', summary: 'Collect coolant runoff readings along the Vantara River for Dr. Chen.', faction: 'mnemos_directorate', status: 'locked', playableInVerticalSlice: false, rewardText: 'Research Data', objectives: [{ id: 'obj_s12', label: 'Scan Riverbank Outlet', completed: false }] },
  { id: 's13_bell_clock', chapter: 4, type: 'side', title: 'The Stopped Spire Clock', summary: 'Synchronize the mechanical bell tower in Old Quarter to break an interference dead-zone.', faction: 'echo_collective', status: 'locked', playableInVerticalSlice: false, rewardText: 'Old Quarter Unlock', objectives: [{ id: 'obj_s13', label: 'Wind Counterweight', completed: false }] },
  { id: 's14_drone_amnesty', chapter: 4, type: 'side', title: 'Awakened Chassis', summary: 'Help Vektor-09 transfer three decommissioned utility bots out of Directorate salvage.', faction: 'echo_collective', status: 'locked', playableInVerticalSlice: false, rewardText: 'Companion Upgrade', objectives: [{ id: 'obj_s14', label: 'Escort Utility Convoy', completed: false }] },
  { id: 's15_last_broadcast', chapter: 5, type: 'side', title: 'Voices on the Ridge', summary: 'Broadcast archived citizen letters from the Wilderness Observatory before the finale.', faction: 'civic_guard', status: 'locked', playableInVerticalSlice: false, rewardText: 'Epilogue Variant', objectives: [{ id: 'obj_s15', label: 'Transmit Citizen Archive', completed: false }] },
];

export const NPCS: NPCProfile[] = [
  {
    id: 'npc_elena',
    name: 'Dr. Elena Vance',
    role: 'Former MNEMOS Neuro-Architect',
    faction: 'echo_collective',
    district: 'central',
    personality: 'Measured, haunted by guilt, fiercely analytical.',
    bio: 'Co-designed Vantara’s neural indexing lattice before resigning in protest over undisclosed memory-pruning protocols.',
    startPos: { x: 6.5, z: 6 },
    patrolPoints: [
      { x: 6.5, z: 6 },
      { x: 10.5, z: 3 },
      { x: 7.5, z: 11 },
    ],
    accentColor: '#38BDF8',
    trust: 55,
    dialogueRootId: 'elena_root',
    scheduleSummary: 'Monitors Station 17 Plaza and Meridian Archway for anomalies.',
  },
  {
    id: 'npc_voss',
    name: 'Director Kaelen Voss',
    role: 'Head of Continuity, MNEMOS Directorate',
    faction: 'mnemos_directorate',
    district: 'research',
    personality: 'Composed, utilitarian, genuinely convinced stability outweighs raw truth.',
    bio: 'Leads Vantara’s emergency stabilization initiative from the Research Sector Signal Core.',
    startPos: { x: 14, z: -84 },
    patrolPoints: [
      { x: 14, z: -84 },
      { x: 14, z: -80 },
    ],
    accentColor: '#6366F1',
    trust: 30,
    dialogueRootId: 'voss_root',
    scheduleSummary: 'Oversees Signal Core telemetry inside the Research Sector.',
  },
  {
    id: 'npc_thorne',
    name: 'Captain Marcus Thorne',
    role: 'Commander, Vantara Civic Guard',
    faction: 'civic_guard',
    district: 'central',
    personality: 'Pragmatic, weary, protective of civilians over politics.',
    bio: 'Holds Meridian Boulevard open against both Directorate lockouts and black-market riots.',
    startPos: { x: 16, z: -18 },
    patrolPoints: [
      { x: 16, z: -18 },
      { x: 16, z: -8 },
      { x: 12, z: -14 },
    ],
    accentColor: '#10B981',
    trust: 50,
    dialogueRootId: 'thorne_root',
    scheduleSummary: 'Patrols Meridian Boulevard checkpoint.',
  },
  {
    id: 'npc_sora',
    name: 'Sora Takahashi',
    role: 'Signal Hacker & Memory Broker',
    faction: 'echo_collective',
    district: 'residential',
    personality: 'Sharp-witted, opportunistic, secretly sentimental about lost pasts.',
    bio: 'Runs a makeshift frequency booth in Lantern Market decoding corrupted civilian halos.',
    startPos: { x: 68, z: 12 },
    patrolPoints: [
      { x: 68, z: 12 },
      { x: 73, z: 14 },
      { x: 66, z: 18 },
    ],
    accentColor: '#F59E0B',
    trust: 45,
    dialogueRootId: 'sora_root',
    scheduleSummary: 'Trades signal filters at Residential Lantern Market.',
  },
  {
    id: 'npc_vektor',
    name: 'Vektor-09',
    role: 'Autonomous Relay Maintenance Unit',
    faction: 'echo_collective',
    district: 'industrial',
    personality: 'Literal, courteous, fiercely loyal to uncorrupted data.',
    bio: 'A bipedal utility automaton whose memory-purge chip was removed prior to The Eclipse.',
    startPos: { x: -46, z: 66 },
    patrolPoints: [
      { x: -46, z: 66 },
      { x: -42, z: 60 },
      { x: -50, z: 62 },
    ],
    accentColor: '#EA580C',
    trust: 60,
    dialogueRootId: 'vektor_root',
    scheduleSummary: 'Maintains power junctions at Industrial Substation 4.',
  },
  {
    id: 'npc_miriam',
    name: 'Archivist Miriam Hale',
    role: 'Keeper of the Paper Registry',
    faction: 'civic_guard',
    district: 'old_quarter',
    personality: 'Warm, sharp-eyed, skeptical of every digital ledger.',
    bio: 'Preserves physical photographs, newspapers, and civic ledgers in Old Quarter Bell Square.',
    startPos: { x: -70, z: -14 },
    patrolPoints: [
      { x: -70, z: -14 },
      { x: -66, z: -18 },
      { x: -74, z: -18 },
    ],
    accentColor: '#D97706',
    trust: 55,
    dialogueRootId: 'miriam_root',
    scheduleSummary: 'Catalogs pre-Eclipse documents at Old Quarter Bell Square.',
  },
  {
    id: 'npc_chen',
    name: 'Dr. Aris Chen',
    role: 'Bio-Acoustic Researcher',
    faction: 'mnemos_directorate',
    district: 'research',
    personality: 'Nervous, conscientious, torn between duty and ethics.',
    bio: 'Monitors acoustic resonance drift across the Research Sector perimeter.',
    startPos: { x: -12, z: -74 },
    patrolPoints: [
      { x: -12, z: -74 },
      { x: -6, z: -70 },
    ],
    accentColor: '#818CF8',
    trust: 45,
    dialogueRootId: 'chen_root',
    scheduleSummary: 'Records standing-wave harmonics outside Research Labs.',
  },
  {
    id: 'npc_nolan',
    name: 'Nolan Reyes ("The Ferryman")',
    role: 'Underground Transit Guide',
    faction: 'echo_collective',
    district: 'underground',
    personality: 'Quiet, observant, remembers every tunnel beneath Vantara.',
    bio: 'Maps unmonitored fiber corridors beneath Station 17 for people fleeing Directorate resets.',
    startPos: { x: 2, z: 56 },
    patrolPoints: [
      { x: 2, z: 56 },
      { x: -3, z: 52 },
      { x: 4, z: 60 },
    ],
    accentColor: '#0EA5E9',
    trust: 50,
    dialogueRootId: 'nolan_root',
    scheduleSummary: 'Keeps watch in the Station 17 Underground Trench.',
  },
];

export const DIALOGUE_NODES: Record<string, DialogueNode> = {
  terminal_17: {
    id: 'terminal_17',
    speaker: 'TERMINAL 17 — LOCAL ARCHIVE',
    role: 'Offline Transit Console · Station 17',
    text: '"If you\'re hearing this, don\'t trust the memories that brought you here. You have already completed this mission 17 times. Speak to Elena Vance outside the arch—and check your pulse dampener before the drones scan you."',
    choices: [
      {
        id: 't17_download',
        text: 'Extract the encrypted audio log to your Investigation Journal.',
        nextNodeId: null,
        grantClueId: 'clue_terminal_17',
        completeObjectiveId: 'obj_m1_terminal',
        setFlag: 'read_terminal_17',
      },
      {
        id: 't17_purge',
        text: 'Extract the log and scrub the terminal cache so Directorate patrols miss it.',
        nextNodeId: null,
        grantClueId: 'clue_terminal_17',
        completeObjectiveId: 'obj_m1_terminal',
        setFlag: 'scrubbed_terminal_17',
        factionDelta: { echo_collective: 10, mnemos_directorate: -5 },
      },
    ],
  },

  elena_root: {
    id: 'elena_root',
    speaker: 'Dr. Elena Vance',
    role: 'Former MNEMOS Neuro-Architect',
    faction: 'echo_collective',
    text: 'You actually came up the stairs on time. Eighteen wakes, and you still walk with the same hesitation. Tell me—did Terminal 17 play cleanly, or did the Directorate try to overwrite the buffer again?',
    choices: [
      {
        id: 'elena_truth',
        text: '"It said I completed this mission 17 times. Who am I, Elena?"',
        nextNodeId: 'elena_explain',
        factionDelta: { echo_collective: 10 },
      },
      {
        id: 'elena_skeptic',
        text: '"Why should I trust you when the terminal warned me not to trust my memories?"',
        nextNodeId: 'elena_trust',
        factionDelta: { civic_guard: 5 },
      },
    ],
  },

  elena_explain: {
    id: 'elena_explain',
    speaker: 'Dr. Elena Vance',
    role: 'Former MNEMOS Neuro-Architect',
    faction: 'echo_collective',
    text: 'You were MNEMOS’s chief redundancy auditor—until you discovered the Spire wasn’t just preserving memories, it was trimming them. Every time you get inside the Research Sector, Director Voss triggers a localized reset. Take my scan data. Head southwest to Substation 4 in the Industrial Zone and calibrate the harmonic relay—and there’s a Strider EV parked right on Meridian Boulevard if you want to drive.',
    choices: [
      {
        id: 'elena_accept',
        text: 'Take the Neural Drift Scan and head for Substation 4.',
        nextNodeId: null,
        grantClueId: 'clue_elena_dossier',
        completeObjectiveId: 'obj_m1_elena',
        advanceMissionId: 'm2_substation',
        setFlag: 'met_elena',
      },
    ],
  },

  elena_trust: {
    id: 'elena_trust',
    speaker: 'Dr. Elena Vance',
    role: 'Former MNEMOS Neuro-Architect',
    faction: 'echo_collective',
    text: 'Good. Skepticism kept you alive in Iterations 9 through 16. Don’t take my word—verify the raw carrier signal yourself at Substation 4 in the Industrial Zone, then compare it against Miriam Hale’s paper archive in the Old Quarter. Here is the biometric scan from your halo.',
    choices: [
      {
        id: 'elena_accept_2',
        text: 'Accept the scan data. I will verify the signal myself.',
        nextNodeId: null,
        grantClueId: 'clue_elena_dossier',
        completeObjectiveId: 'obj_m1_elena',
        advanceMissionId: 'm2_substation',
        setFlag: 'met_elena',
        factionDelta: { civic_guard: 5, echo_collective: 5 },
      },
    ],
  },

  miriam_root: {
    id: 'miriam_root',
    speaker: 'Archivist Miriam Hale',
    role: 'Keeper of the Paper Registry · Old Quarter',
    faction: 'civic_guard',
    text: 'Paper doesn’t glitch when the Spire hums, traveler. I knew you’d walk back into Bell Square sooner or later. Look at this 2048 engineering ledger—your own signature sits right next to the 432 Hz kill-switch schematic.',
    choices: [
      {
        id: 'miriam_take',
        text: '"Give me the ledger and the Research Sector pass. It’s time to end the loop."',
        nextNodeId: 'miriam_warn',
        grantClueId: 'clue_archivist_photo',
        grantItemId: 'item_core_keycard',
        completeObjectiveId: 'obj_m3_miriam',
        advanceMissionId: 'm4_signal_core',
        setFlag: 'has_core_keycard',
        factionDelta: { civic_guard: 10, echo_collective: 10 },
      },
      {
        id: 'miriam_protect',
        text: '"Keep the original ledger hidden—just copy the checksum and pass for me."',
        nextNodeId: 'miriam_warn',
        grantClueId: 'clue_archivist_photo',
        grantItemId: 'item_core_keycard',
        completeObjectiveId: 'obj_m3_miriam',
        advanceMissionId: 'm4_signal_core',
        setFlag: 'protected_paper_archive',
        factionDelta: { civic_guard: 15 },
      },
    ],
  },

  miriam_warn: {
    id: 'miriam_warn',
    speaker: 'Archivist Miriam Hale',
    role: 'Keeper of the Paper Registry · Old Quarter',
    faction: 'civic_guard',
    text: 'Be careful north of Central District. The Research Sector is crawling with Aegis recon drones and Directorate enforcers. Crouch to stay quiet, duck into recessed alcoves when searchlights sweep, or use your Pulse Disruptor [F] to stun them briefly.',
    choices: [
      {
        id: 'miriam_bye',
        text: 'Understood. Heading north to the Research Sector Signal Core.',
        nextNodeId: null,
      },
    ],
  },

  voss_root: {
    id: 'voss_root',
    speaker: 'Director Kaelen Voss',
    role: 'Head of Continuity · MNEMOS Directorate',
    faction: 'mnemos_directorate',
    text: 'Iteration 18. You always make it to this console, Kael—and every time, you stare at the same abyss. Yes, you triggered The Eclipse to halt our stabilization edit. Without Continuity, two million people remember wars, bereavements, and grief we finally healed. The Signal Core is open. Decide what Vantara remembers tomorrow.',
    choices: [
      {
        id: 'ending_truth',
        text: '[ECHO COLLECTIVE] Broadcast the unedited 432 Hz archive—restore every raw memory, painful or not.',
        nextNodeId: null,
        triggerEnding: 'fractured_truth',
        factionDelta: { echo_collective: 35, mnemos_directorate: -30 },
        setFlag: 'ending_fractured_truth',
      },
      {
        id: 'ending_continuity',
        text: '[MNEMOS DIRECTORATE] Activate Continuity Protocol—stabilize Vantara with curated, peaceful timelines.',
        nextNodeId: null,
        triggerEnding: 'continuity_protocol',
        factionDelta: { mnemos_directorate: 35, echo_collective: -30 },
        setFlag: 'ending_continuity_protocol',
      },
      {
        id: 'ending_silent',
        text: '[INDEPENDENT] Shut down the Spire permanently—sever the network so humanity owns its future unassisted.',
        nextNodeId: null,
        triggerEnding: 'silent_frequency',
        factionDelta: { civic_guard: 30 },
        setFlag: 'ending_silent_frequency',
      },
      {
        id: 'voss_delay',
        text: 'Step back—I need to examine more evidence before making this decision.',
        nextNodeId: null,
      },
    ],
  },

  thorne_root: {
    id: 'thorne_root',
    speaker: 'Captain Marcus Thorne',
    role: 'Commander · Vantara Civic Guard',
    faction: 'civic_guard',
    text: 'Keep moving or show ID—actually, wait. I know your face from Station 17 reports. Directorate patrols are sweeping the northern avenue and my officers are stretched thin. If you disable any rogue drones up north, the streets stay calmer.',
    choices: [
      {
        id: 'thorne_help',
        text: '"I’ll share the relay frequencies with the Civic Guard so your officers aren’t blind."',
        nextNodeId: null,
        completeObjectiveId: 'obj_s1_thorne',
        grantItemId: 'item_med_injector',
        factionDelta: { civic_guard: 15 },
        setFlag: 'aided_thorne',
      },
      {
        id: 'thorne_info',
        text: '"Just keep your patrols clear of Old Quarter. People there need breathing room."',
        nextNodeId: null,
        completeObjectiveId: 'obj_s1_thorne',
        grantItemId: 'item_med_injector',
        factionDelta: { civic_guard: 10, echo_collective: 5 },
      },
    ],
  },

  sora_root: {
    id: 'sora_root',
    speaker: 'Sora Takahashi',
    role: 'Signal Broker · Lantern Market',
    faction: 'echo_collective',
    text: 'Fresh off the subterranean line? You’ve got that crisp Station 17 static clinging to your collar. Half of Lantern Market is buying copper bands just to stop dreaming someone else’s childhood. Take this EMP pulse cell—no charge for Iteration 18.',
    choices: [
      {
        id: 'sora_take',
        text: '"How did you know my iteration count? And thanks for the EMP cell."',
        nextNodeId: null,
        completeObjectiveId: 'obj_s2_sora',
        grantItemId: 'item_emp_cell',
        factionDelta: { echo_collective: 15 },
        setFlag: 'met_sora',
      },
    ],
  },

  vektor_root: {
    id: 'vektor_root',
    speaker: 'Vektor-09',
    role: 'Autonomous Relay Unit · Industrial Zone',
    faction: 'echo_collective',
    text: 'GREETING: Auditor Mercer. My local ledger retained 17 prior maintenance visits despite Directorate purge broadcasts. Substation 4’s harmonic terminal lies directly adjacent to my bay. I have boosted your suit’s capacitor reserves.',
    choices: [
      {
        id: 'vektor_accept',
        text: '"Stay off the main grid, Vektor-09. I’ll recalibrate Substation 4 now."',
        nextNodeId: null,
        completeObjectiveId: 'obj_s3_vektor',
        grantItemId: 'item_med_injector',
        factionDelta: { echo_collective: 12, civic_guard: 5 },
        setFlag: 'allied_vektor',
      },
    ],
  },

  chen_root: {
    id: 'chen_root',
    speaker: 'Dr. Aris Chen',
    role: 'Bio-Acoustic Researcher · Research Sector',
    faction: 'mnemos_directorate',
    text: 'Please keep your voice low. The standing wave coming off the Spire is drifting 1.8% every hour—if Director Voss forces a hard rewrite, half the Residential District could suffer permanent fugue. Here, take a neural stabilizer.',
    choices: [
      {
        id: 'chen_agree',
        text: '"I won’t let Voss force a hard rewrite. Stay clear of the Core vault."',
        nextNodeId: null,
        completeObjectiveId: 'obj_s5_chen',
        grantItemId: 'item_med_injector',
        factionDelta: { mnemos_directorate: 10, civic_guard: 10 },
        setFlag: 'met_chen',
      },
    ],
  },

  nolan_root: {
    id: 'nolan_root',
    speaker: 'Nolan Reyes ("The Ferryman")',
    role: 'Underground Transit Guide',
    faction: 'echo_collective',
    text: 'Everyone looks up at the Spire, nobody listens to the rails underneath. In Iteration 12, you hid an uncorrupted Origin Seed cartridge right here in the trench before the drones cornered you. Look near the western concrete piers.',
    choices: [
      {
        id: 'nolan_thanks',
        text: '"Thank you, Nolan. I’ll search the piers and keep the underground channels clear."',
        nextNodeId: null,
        completeObjectiveId: 'obj_s4_nolan',
        factionDelta: { echo_collective: 15 },
        setFlag: 'met_nolan',
      },
    ],
  },
};

export const ENDING_DETAILS: Record<
  EndingType,
  {
    title: string;
    subtitle: string;
    factionLabel: string;
    epilogue: string;
    worldImpact: string;
  }
> = {
  fractured_truth: {
    title: 'THE FRACTURED TRUTH',
    subtitle: '432 Hz Unedited Archive Transmitted',
    factionLabel: 'Echo Collective Ascendant',
    epilogue:
      'Across all seven districts of Vantara City, the Spire’s artificial hum fractures into raw, uncurated recollection. Citizens weep, argue, and embrace as buried truths return. The 17-iteration loop is shattered forever—and humanity begins the messy, honest work of remembering who it truly is.',
    worldImpact:
      'MNEMOS central editing dismantled. Old Quarter paper archives become the foundation of Vantara’s new civic charter.',
  },
  continuity_protocol: {
    title: 'CONTINUITY PROTOCOL',
    subtitle: 'Harmonized Timeline Locked Across Vantara',
    factionLabel: 'MNEMOS Directorate Prevails',
    epilogue:
      'The Signal Core seals with a quiet chime. Within seconds, contradictory memories smooth into a single calm consensus across the metropolis. The streets grow peaceful, the protests fade, and Director Voss offers you a permanent seat beside the Spire—leaving only you and Elena to remember what was edited away.',
    worldImpact:
      'Vantara stabilizes under curated Continuity. Echo Collective retreats deeper into the Underground Network.',
  },
  silent_frequency: {
    title: 'THE SILENT FREQUENCY',
    subtitle: 'MNEMOS Spire Permanently Decommissioned',
    factionLabel: 'Independent · Vantara Unbound',
    epilogue:
      'You sever the primary resonance bus altogether. The towering Spire dims for the first time in a decade, revealing stars above Vantara Ridge. No machine will edit or back up another human mind—what remains is fragile, mortal, and wholly free.',
    worldImpact:
      'Civic Guard establishes autonomous neighborhood councils while citizens rebuild life beyond the neural grid.',
  },
};

export const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'item_pulse_disruptor',
    name: 'Acoustic Pulse Disruptor',
    category: 'device',
    description: 'Non-lethal directional wave emitter [F]. Temporarily stuns drones, turrets, and Directorate enforcers.',
    quantity: 1,
    usable: false,
  },
  {
    id: 'item_med_injector',
    name: 'Synaptic Med-Injector',
    category: 'consumable',
    description: 'Restores 45 Vitality and clears neural static immediately.',
    quantity: 2,
    usable: true,
  },
  {
    id: 'item_emp_cell',
    name: 'Harmonic Capacitor Cell',
    category: 'consumable',
    description: 'Recharges Acoustic Pulse Energy to 100% and boosts sprint stamina.',
    quantity: 1,
    usable: true,
  },
];

export const EXTRA_ITEMS: Record<string, Omit<InventoryItem, 'quantity'>> = {
  item_core_keycard: {
    id: 'item_core_keycard',
    name: 'Signal Core Master Pass',
    category: 'key',
    description: 'Pre-Eclipse physical authorization card recovered from Miriam Hale’s archive.',
    usable: false,
  },
  item_med_injector: {
    id: 'item_med_injector',
    name: 'Synaptic Med-Injector',
    category: 'consumable',
    description: 'Restores 45 Vitality and clears neural static immediately.',
    usable: true,
  },
  item_emp_cell: {
    id: 'item_emp_cell',
    name: 'Harmonic Capacitor Cell',
    category: 'consumable',
    description: 'Recharges Acoustic Pulse Energy to 100% and boosts sprint stamina.',
    usable: true,
  },
};

export function createInitialProgress(): WorldProgressState {
  return {
    playerPos: { x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y, z: PLAYER_SPAWN.z },
    playerYaw: PLAYER_SPAWN.yaw,
    health: 100,
    stamina: 100,
    timeOfDay: 18.35, // Rich blue-hour twilight so skyline silhouettes & Spire beacons shine clearly
    weather: 'clear',
    outfit: 'transit_coat',
    discoveredDistricts: ['central'],
    completedObjectives: [],
    activeMissionId: 'm1_awakening',
    completedMissions: [],
    foundClues: [],
    unlockedMemories: [],
    discoveredSecrets: [],
    inventory: INITIAL_INVENTORY.map((i) => ({ ...i })),
    factionStanding: {
      mnemos_directorate: 0,
      echo_collective: 10,
      civic_guard: 10,
    },
    npcTrust: NPCS.reduce((acc, n) => {
      acc[n.id] = n.trust;
      return acc;
    }, {} as Record<string, number>),
    worldFlags: [],
    customWaypoint: null,
    playTimeSeconds: 0,
    enemiesDisrupted: 0,
    endingReached: null,
  };
}
