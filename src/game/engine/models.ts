import * as THREE from 'three';
import { EnemyArchetype, OutfitId } from '../types';
import { OUTFIT_CATALOG } from '../../data/worldData';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  head: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  pulseRing: THREE.Mesh;
  coatMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
}

export interface VehicleRig {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  headlights: THREE.Mesh;
  chassisMat: THREE.MeshPhysicalMaterial;
}

export interface EnemyRig {
  root: THREE.Group;
  visual: THREE.Group;
  telegraphRing: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  rotors?: THREE.Object3D[];
  turretHead?: THREE.Object3D;
}

function createContactShadow(shadowMap: THREE.Texture, radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 20);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  return mesh;
}

/**
 * Composite 10-part articulated third-person protagonist with bottom-center pivot (y=0 at feet).
 */
export function createProtagonistRig(
  shadowMap: THREE.Texture,
  outfitId: OutfitId
): CharacterRig {
  const preset = OUTFIT_CATALOG.find((o) => o.id === outfitId) ?? OUTFIT_CATALOG[0];

  const root = new THREE.Group();
  root.add(createContactShadow(shadowMap, 0.72));

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const coatMat = new THREE.MeshStandardMaterial({
    color: preset.coatColor,
    roughness: 0.78,
    metalness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: preset.trimColor,
    emissive: preset.trimColor,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.65,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: preset.pantsColor,
    roughness: 0.85,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x0e1117,
    roughness: 0.45,
    metalness: 0.35,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd6b097,
    roughness: 0.72,
    metalness: 0.02,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.85,
    clearcoat: 1.0,
  });

  // Legs (hinged at hip y = 0.86)
  const makeLeg = (xOff: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, 0.86, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.74, 0.23), pantsMat);
    thigh.position.y = -0.37;
    thigh.castShadow = true;
    hip.add(thigh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.32), bootMat);
    boot.position.set(0, -0.78, -0.03);
    boot.castShadow = true;
    hip.add(boot);
    return hip;
  };
  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso trench coat + collar
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.32), coatMat);
  torso.position.set(0, 1.24, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const coatTail = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.35), coatMat);
  coatTail.position.set(0, 0.84, 0.02);
  coatTail.castShadow = true;
  bodyGroup.add(coatTail);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.3), coatMat);
  collar.position.set(0, 1.62, 0.02);
  bodyGroup.add(collar);

  // Backpack MNEMOS signal transceiver with electric-blue core
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.16), bootMat);
  pack.position.set(0, 1.28, 0.22);
  pack.castShadow = true;
  bodyGroup.add(pack);

  const packCore = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.05), trimMat);
  packCore.position.set(0, 1.28, 0.31);
  bodyGroup.add(packCore);

  // Arms (hinged at shoulder y = 1.52)
  const makeArm = (xOff: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOff, 1.52, 0);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.26), bootMat);
    pad.position.y = 0.02;
    shoulder.add(pad);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.62, 0.18), coatMat);
    sleeve.position.y = -0.32;
    sleeve.castShadow = true;
    shoulder.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.19), trimMat);
    cuff.position.y = -0.58;
    shoulder.add(cuff);
    return shoulder;
  };
  const leftArm = makeArm(-0.36);
  const rightArm = makeArm(0.36);
  bodyGroup.add(leftArm, rightArm);

  // Head + hair + neural halo visor accent
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.31, 0.28), skinMat);
  head.position.set(0, 1.78, 0);
  head.castShadow = true;
  bodyGroup.add(head);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.31), bootMat);
  hair.position.set(0, 1.91, 0.02);
  bodyGroup.add(hair);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.08, 0.08), visorMat);
  visor.position.set(0, 1.79, -0.13);
  bodyGroup.add(visor);

  // Expanding Acoustic Pulse Disruptor shockwave ring (hidden until fired)
  const pulseGeo = new THREE.RingGeometry(0.6, 1.0, 32);
  pulseGeo.rotateX(-Math.PI / 2);
  const pulseMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseRing = new THREE.Mesh(pulseGeo, pulseMat);
  pulseRing.position.y = 0.25;
  pulseRing.visible = false;
  root.add(pulseRing);

  return {
    root,
    bodyGroup,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    pulseRing,
    coatMat,
    trimMat,
    pantsMat,
  };
}

export function applyOutfitToRig(rig: CharacterRig, outfitId: OutfitId) {
  const preset = OUTFIT_CATALOG.find((o) => o.id === outfitId) ?? OUTFIT_CATALOG[0];
  rig.coatMat.color.setHex(preset.coatColor);
  rig.trimMat.color.setHex(preset.trimColor);
  rig.trimMat.emissive.setHex(preset.trimColor);
  rig.pantsMat.color.setHex(preset.pantsColor);
}

/**
 * Composite 8-part NPC mesh with distinct silhouette & faction accent.
 */
export function createNPCRig(
  shadowMap: THREE.Texture,
  accentHex: string,
  isAutomaton = false
): { root: THREE.Group; leftLeg: THREE.Object3D; rightLeg: THREE.Object3D; beacon: THREE.Mesh } {
  const root = new THREE.Group();
  root.add(createContactShadow(shadowMap, 0.65));

  const accentColor = new THREE.Color(accentHex);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isAutomaton ? 0x3b4454 : 0x262d3b,
    roughness: isAutomaton ? 0.35 : 0.78,
    metalness: isAutomaton ? 0.78 : 0.15,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x131720,
    roughness: 0.6,
    metalness: 0.3,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.8,
    roughness: 0.25,
    metalness: 0.5,
  });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.8, 0.2), darkMat);
  leftLeg.position.set(-0.15, 0.4, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.8, 0.2), darkMat);
  rightLeg.position.set(0.15, 0.4, 0);
  rightLeg.castShadow = true;

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(isAutomaton ? 0.62 : 0.5, 0.72, 0.32),
    bodyMat
  );
  torso.position.y = 1.18;
  torso.castShadow = true;

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.34), accentMat);
  sash.position.y = 1.38;

  const head = new THREE.Mesh(
    isAutomaton
      ? new THREE.CylinderGeometry(0.16, 0.19, 0.28, 8)
      : new THREE.BoxGeometry(0.26, 0.29, 0.26),
    isAutomaton ? bodyMat : new THREE.MeshStandardMaterial({ color: 0xc9a38b, roughness: 0.75 })
  );
  head.position.y = 1.72;
  head.castShadow = true;

  const eyeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), accentMat);
  eyeStrip.position.set(0, 1.73, -0.14);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), bodyMat);
  leftArm.position.set(-0.34, 1.18, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), bodyMat);
  rightArm.position.set(0.34, 1.18, 0);

  // Subtle floating diamond waypoint cue above NPC
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), accentMat);
  beacon.position.y = 2.38;

  root.add(leftLeg, rightLeg, torso, sash, head, eyeStrip, leftArm, rightArm, beacon);
  return { root, leftLeg, rightLeg, beacon };
}

/**
 * Composite 3 distinct enemy archetype silhouettes:
 * 1) Aegis Recon Drone (Orbiter/Flanker)
 * 2) Directorate Enforcer (Chaser/Interceptor)
 * 3) MNEMOS Relay Turret (Area-Denial Sentinel)
 */
export function createEnemyRig(
  shadowMap: THREE.Texture,
  archetype: EnemyArchetype
): EnemyRig {
  const root = new THREE.Group();
  root.add(createContactShadow(shadowMap, archetype === 'relay_turret' ? 1.05 : 0.78));

  const visual = new THREE.Group();
  root.add(visual);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: archetype === 'recon_drone' ? 0x1e2636 : archetype === 'directorate_enforcer' ? 0x181c28 : 0x242a38,
    roughness: 0.35,
    metalness: 0.75,
  });
  const accentColor =
    archetype === 'recon_drone' ? 0xf59e0b : archetype === 'directorate_enforcer' ? 0xef4444 : 0xa855f7;
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    metalness: 0.4,
  });

  const rotors: THREE.Object3D[] = [];
  let turretHead: THREE.Object3D | undefined;

  if (archetype === 'recon_drone') {
    const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 1), bodyMat);
    hull.scale.set(1.2, 0.62, 1.4);
    hull.position.y = 2.2;
    hull.castShadow = true;
    visual.add(hull);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), accentMat);
    eye.position.set(0, 2.15, -0.52);
    visual.add(eye);

    const wingGeo = new THREE.BoxGeometry(1.6, 0.08, 0.24);
    const wing = new THREE.Mesh(wingGeo, bodyMat);
    wing.position.y = 2.25;
    visual.add(wing);

    const ringGeo = new THREE.TorusGeometry(0.32, 0.05, 8, 16);
    ringGeo.rotateX(Math.PI / 2);
    for (const sx of [-0.78, 0.78]) {
      const rotor = new THREE.Mesh(ringGeo, accentMat);
      rotor.position.set(sx, 2.34, 0);
      visual.add(rotor);
      rotors.push(rotor);
    }
  } else if (archetype === 'directorate_enforcer') {
    const armorDark = new THREE.MeshStandardMaterial({ color: 0x0e1119, roughness: 0.5, metalness: 0.6 });
    const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.86, 0.24), armorDark);
    lLeg.position.set(-0.18, 0.43, 0);
    const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.86, 0.24), armorDark);
    rLeg.position.set(0.18, 0.43, 0);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.78, 0.4), bodyMat);
    chest.position.y = 1.24;
    chest.castShadow = true;
    const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.43), accentMat);
    chestCore.position.y = 1.32;
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.34), bodyMat);
    helmet.position.y = 1.82;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.12), accentMat);
    visor.position.set(0, 1.82, -0.15);
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8), accentMat);
    baton.position.set(0.45, 1.05, -0.2);
    baton.rotation.x = Math.PI / 3;
    visual.add(lLeg, rLeg, chest, chestCore, helmet, visor, baton);
  } else {
    // Relay Turret (Area-Denial Sentinel)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.85, 0.42, 6), bodyMat);
    base.position.y = 0.21;
    base.castShadow = true;
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.9, 8), bodyMat);
    pedestal.position.y = 0.84;
    visual.add(base, pedestal);

    turretHead = new THREE.Group();
    turretHead.position.y = 1.45;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.46, 0.95), bodyMat);
    housing.castShadow = true;
    const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), accentMat);
    barrelL.rotation.x = Math.PI / 2;
    barrelL.position.set(-0.2, 0, -0.68);
    const barrelR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), accentMat);
    barrelR.rotation.x = Math.PI / 2;
    barrelR.position.set(0.2, 0, -0.68);
    const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.1), accentMat);
    sensor.position.set(0, 0.16, -0.48);
    turretHead.add(housing, barrelL, barrelR, sensor);
    visual.add(turretHead);
  }

  // Visible ground telegraph ring for windup attacks
  const teleGeo = new THREE.RingGeometry(0.9, 1.25, 24);
  teleGeo.rotateX(-Math.PI / 2);
  const teleMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const telegraphRing = new THREE.Mesh(teleGeo, teleMat);
  telegraphRing.position.y = 0.06;
  telegraphRing.visible = false;
  root.add(telegraphRing);

  return { root, visual, telegraphRing, bodyMat, accentMat, rotors, turretHead };
}

/**
 * Composite 9-part sci-fi drivable vehicle (Strider EV / Civic Interceptor / Utility Hauler).
 */
export function createVehicleRig(
  shadowMap: THREE.Texture,
  bodyColorHex: number,
  accentHex: number,
  isUtility = false
): VehicleRig {
  const root = new THREE.Group();
  root.add(createContactShadow(shadowMap, 2.55));

  const chassisMat = new THREE.MeshPhysicalMaterial({
    color: bodyColorHex,
    roughness: 0.28,
    metalness: 0.72,
    clearcoat: 0.9,
    clearcoatRoughness: 0.15,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x11151f,
    roughness: 0.75,
    metalness: 0.25,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.08,
    metalness: 0.85,
    clearcoat: 1.0,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: accentHex,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff4545,
    emissive: 0xef4444,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // Lower skirt chassis
  const lower = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.56, isUtility ? 4.8 : 4.45),
    chassisMat
  );
  lower.position.y = 0.62;
  lower.castShadow = true;
  lower.receiveShadow = true;
  root.add(lower);

  // Front hood bevel wedge
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 1.45), chassisMat);
  hood.position.set(0, 0.96, -1.25);
  hood.rotation.x = 0.08;
  root.add(hood);

  // Cabin greenhouse canopy
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.82, isUtility ? 0.72 : 0.58, isUtility ? 2.6 : 2.05),
    glassMat
  );
  cabin.position.set(0, isUtility ? 1.24 : 1.16, isUtility ? 0.45 : 0.15);
  cabin.castShadow = true;
  root.add(cabin);

  // Roof cap
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 0.1, isUtility ? 2.4 : 1.75),
    chassisMat
  );
  roof.position.set(0, isUtility ? 1.62 : 1.48, isUtility ? 0.45 : 0.2);
  root.add(roof);

  // Front & rear bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.26, 0.24), trimMat);
  frontBumper.position.set(0, 0.42, isUtility ? -2.42 : -2.25);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.26, 0.24), trimMat);
  rearBumper.position.set(0, 0.42, isUtility ? 2.42 : 2.25);
  root.add(frontBumper, rearBumper);

  // Headlight bar & Taillight bar
  const headlights = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.11, 0.08), headlightMat);
  headlights.position.set(0, 0.72, isUtility ? -2.41 : -2.24);
  const taillights = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.11, 0.08), taillightMat);
  taillights.position.set(0, 0.74, isUtility ? 2.41 : 2.24);
  root.add(headlights, taillights);

  // 4 rotating wheels with metallic rims
  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.22,
    metalness: 0.88,
  });

  const wheels: THREE.Mesh[] = [];
  const wheelCoords: [number, number][] = [
    [-1.08, -1.42],
    [1.08, -1.42],
    [-1.08, 1.42],
    [1.08, 1.42],
  ];
  for (const [wx, wz] of wheelCoords) {
    const tire = new THREE.Mesh(wheelGeo, trimMat);
    tire.position.set(wx, 0.4, wz);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);
    root.add(tire);
    wheels.push(tire);
  }

  return { root, wheels, headlights, chassisMat };
}

/**
 * Interactive Terminal / Relay Console Kiosk (6 parts, bottom-center pivot).
 */
export function createTerminalProp(accentHex = 0x38bdf8): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.45, metalness: 0.7 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x09131f,
    emissive: accentHex,
    emissiveIntensity: 1.15,
    roughness: 0.15,
    metalness: 0.2,
  });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.1), baseMat);
  pad.position.y = 0.06;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.48), baseMat);
  plinth.position.y = 0.74;
  plinth.castShadow = true;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.65, 0.56), baseMat);
  hood.position.set(0, 1.65, -0.04);
  hood.rotation.x = -0.22;
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.48, 0.06), screenMat);
  screen.position.set(0, 1.65, 0.24);
  screen.rotation.x = -0.22;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.15, 8), baseMat);
  mast.position.set(0.38, 2.2, -0.15);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), screenMat);
  tip.position.set(0.38, 2.8, -0.15);

  g.add(pad, plinth, hood, screen, mast, tip);
  return g;
}

/**
 * Collectible Memory Echo Cache (4-part hovering crystal cradle).
 */
export function createSecretEchoProp(): { group: THREE.Group; crystal: THREE.Mesh } {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x202736, roughness: 0.4, metalness: 0.75 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.35,
    roughness: 0.12,
    metalness: 0.4,
  });

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.14, 10), baseMat);
  ring.position.y = 0.07;
  const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 8, 16), baseMat);
  cradle.rotation.x = Math.PI / 2;
  cradle.position.y = 0.55;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
  crystal.position.y = 0.92;

  group.add(ring, cradle, crystal);
  return { group, crystal };
}

/**
 * Recessed Stealth Hiding Alcove / Acoustic Dampening Booth.
 */
export function createHidingAlcoveProp(): THREE.Group {
  const g = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x161b26, roughness: 0.6, metalness: 0.5 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.6, 0.18), shellMat);
  back.position.set(0, 1.3, -0.75);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 1.5), shellMat);
  left.position.set(-0.98, 1.3, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 1.5), shellMat);
  right.position.set(0.98, 1.3, 0);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.18, 1.56), shellMat);
  roof.position.set(0, 2.62, 0);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.07, 0.08), trimMat);
  strip.position.set(0, 2.48, 0.72);

  g.add(back, left, right, roof, strip);
  return g;
}
