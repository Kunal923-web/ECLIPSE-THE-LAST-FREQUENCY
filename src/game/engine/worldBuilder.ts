import * as THREE from 'three';
import { AABB, DistrictId } from '../types';
import {
  WORLD_SECRETS,
  WORLD_TERRAIN_RADIUS,
  getDistrictAt,
  groundHeightAt,
} from '../../data/worldData';
import { ProceduralTextureSet } from './textures';
import {
  createHidingAlcoveProp,
  createSecretEchoProp,
  createTerminalProp,
} from './models';

export interface WorldInteractableAnchor {
  id: string;
  type: 'terminal' | 'puzzle' | 'secret' | 'hide' | 'core';
  label: string;
  sublabel: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  dialogueId?: string;
  puzzleId?: string;
  secretId?: string;
  mesh?: THREE.Object3D;
  crystal?: THREE.Mesh;
}

export interface BuiltWorld {
  group: THREE.Group;
  colliders: AABB[];
  interactables: WorldInteractableAnchor[];
  streetLampMat: THREE.MeshStandardMaterial;
  spireBeaconMat: THREE.MeshStandardMaterial;
  waterMesh: THREE.Mesh;
  spireRing: THREE.Object3D;
  environmentMeshes: THREE.Object3D[];
}

interface BuildingSpec {
  id: string;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  district: DistrictId;
  hasRoofTrim?: boolean;
  accentHex?: number;
}

/**
 * Constructs Vantara City across all 7 regions with instanced vegetation & lamps,
 * clean roads offset by +0.02, natural outer hills & Vantara River, and iconic landmarks.
 */
export function buildVantaraCity(textures: ProceduralTextureSet): BuiltWorld {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const interactables: WorldInteractableAnchor[] = [];
  const environmentMeshes: THREE.Object3D[] = [];

  // 1. Continuous Terrain Mesh extending well beyond playable radius into horizon fog
  const terrainSize = WORLD_TERRAIN_RADIUS * 2;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, 96, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = groundHeightAt(vx, vz);
    posAttr.setY(i, vy);

    const dist = Math.hypot(vx, vz);
    if (dist > 84) {
      // Natural Outer Wilderness dark pine earth & granite ridges
      const greenBlend = Math.min(1, (dist - 84) / 30);
      tmpColor.setRGB(
        0.16 * (1 - greenBlend) + 0.14 * greenBlend,
        0.19 * (1 - greenBlend) + 0.24 * greenBlend,
        0.23 * (1 - greenBlend) + 0.16 * greenBlend
      );
    } else if (Math.abs(vx) < 15 && vz > 43 && vz < 67) {
      // Underground transit trench concrete
      tmpColor.setRGB(0.11, 0.14, 0.19);
    } else {
      // Urban plaza slate
      tmpColor.setRGB(0.22, 0.25, 0.3);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: textures.terrainMap,
    bumpMap: textures.terrainBump,
    bumpScale: 0.12,
    roughness: 0.9,
    metalness: 0.05,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Vantara River Water Surface (East-North-East natural waterway)
  const waterGeo = new THREE.PlaneGeometry(28, 175, 16, 32);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b2a3c,
    roughness: 0.14,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.88,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(103, -0.32, -62);
  group.add(waterMesh);

  // 3. Road Network (offset +0.025 on Y with polygonOffset so zero Z-fighting)
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.06,
    roughness: 0.62,
    metalness: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const addRoad = (x: number, z: number, width: number, length: number, rotY = 0) => {
    const geo = new THREE.PlaneGeometry(width, length);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.position.set(x, 0.028, z);
    mesh.rotation.y = rotY;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // Meridian North-South Boulevard (Central -> Research Sector)
  addRoad(0, -34, 15, 138, 0);
  // Cross-City East-West Avenue (Old Quarter <-> Central <-> Residential)
  addRoad(0, 0, 14, 178, Math.PI / 2);
  // Industrial Freight Road (South-West branch)
  addRoad(-52, 34, 12, 86, 0);
  // Southern Connector (Industrial -> Station 17 Plaza)
  addRoad(-26, 34, 12, 58, Math.PI / 2);
  // Research Perimeter Loop
  addRoad(10, -76, 11, 78, Math.PI / 2);

  // 4. Shared Facade Materials per District
  const facadeMats: Record<DistrictId, THREE.MeshStandardMaterial> = {
    central: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeCentralMap,
      roughness: 0.35,
      metalness: 0.55,
    }),
    old_quarter: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeOldQuarterMap,
      roughness: 0.82,
      metalness: 0.08,
    }),
    industrial: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeIndustrialMap,
      roughness: 0.62,
      metalness: 0.45,
    }),
    residential: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeResidentialMap,
      roughness: 0.72,
      metalness: 0.18,
    }),
    research: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeResearchMap,
      roughness: 0.28,
      metalness: 0.62,
    }),
    wilderness: new THREE.MeshStandardMaterial({
      color: 0x3b444f,
      roughness: 0.85,
      metalness: 0.15,
    }),
    underground: new THREE.MeshStandardMaterial({
      color: 0x1e2532,
      roughness: 0.7,
      metalness: 0.3,
    }),
  };

  const roofTrimMat = new THREE.MeshStandardMaterial({
    color: 0x151a24,
    roughness: 0.5,
    metalness: 0.65,
  });

  // 5. Curated Vantara City Skyline & Distinct District Buildings
  // Kept strictly off main boulevards & spawn plaza (x=-10..10, z=-52..30 is wide open!)
  const buildings: BuildingSpec[] = [
    // Central District Towers flanking Meridian Boulevard
    { id: 'c_tower_w1', x: -24, z: 16, w: 14, h: 30, d: 14, district: 'central', hasRoofTrim: true, accentHex: 0x38bdf8 },
    { id: 'c_tower_e1', x: 24, z: 16, w: 14, h: 26, d: 14, district: 'central', hasRoofTrim: true, accentHex: 0x38bdf8 },
    { id: 'c_tower_w2', x: -24, z: -18, w: 15, h: 42, d: 16, district: 'central', hasRoofTrim: true, accentHex: 0x38bdf8 },
    { id: 'c_tower_e2', x: 26, z: -18, w: 15, h: 36, d: 16, district: 'central', hasRoofTrim: true, accentHex: 0x38bdf8 },
    { id: 'c_tower_w3', x: -26, z: -44, w: 16, h: 34, d: 14, district: 'central', hasRoofTrim: true },
    { id: 'c_tower_e3', x: 26, z: -44, w: 16, h: 46, d: 14, district: 'central', hasRoofTrim: true, accentHex: 0x38bdf8 },
    { id: 'c_station_west', x: -16, z: 32, w: 10, h: 9, d: 10, district: 'central' },
    { id: 'c_station_east', x: 18, z: 32, w: 10, h: 9, d: 10, district: 'central' },

    // Old Quarter (historic warm low-to-mid masonry around Bell Square (-70, -14))
    { id: 'oq_1', x: -56, z: -20, w: 11, h: 12, d: 12, district: 'old_quarter', accentHex: 0xd97706 },
    { id: 'oq_2', x: -84, z: -16, w: 12, h: 15, d: 14, district: 'old_quarter' },
    { id: 'oq_3', x: -72, z: -34, w: 16, h: 13, d: 10, district: 'old_quarter' },
    { id: 'oq_4', x: -88, z: 10, w: 12, h: 11, d: 12, district: 'old_quarter' },
    { id: 'oq_5', x: -56, z: 16, w: 11, h: 10, d: 11, district: 'old_quarter' },
    { id: 'oq_bell_tower', x: -78, z: -28, w: 6, h: 24, d: 6, district: 'old_quarter', hasRoofTrim: true, accentHex: 0xf59e0b },

    // Industrial Zone (warehouses & Substation 4 around (-52, 58))
    { id: 'ind_1', x: -68, z: 54, w: 16, h: 11, d: 18, district: 'industrial', accentHex: 0xea580c },
    { id: 'ind_2', x: -68, z: 78, w: 18, h: 13, d: 14, district: 'industrial' },
    { id: 'ind_3', x: -34, z: 68, w: 14, h: 10, d: 16, district: 'industrial' },
    { id: 'ind_4', x: -34, z: 48, w: 12, h: 14, d: 10, district: 'industrial', hasRoofTrim: true },
    { id: 'ind_substation', x: -56, z: 72, w: 12, h: 8, d: 10, district: 'industrial', accentHex: 0xf59e0b },

    // Residential District (Kestrel terraced blocks & Lantern Market around (70, 12))
    { id: 'res_1', x: 54, z: -18, w: 14, h: 20, d: 14, district: 'residential', accentHex: 0x10b981 },
    { id: 'res_2', x: 84, z: -12, w: 14, h: 24, d: 14, district: 'residential' },
    { id: 'res_3', x: 86, z: 22, w: 15, h: 18, d: 14, district: 'residential' },
    { id: 'res_4', x: 54, z: 26, w: 14, h: 16, d: 12, district: 'residential' },
    { id: 'res_5', x: 70, z: 36, w: 18, h: 14, d: 10, district: 'residential', accentHex: 0x10b981 },

    // Research Sector (MNEMOS Acoustic Labs & Signal Core Pavilion around (10, -88))
    { id: 'rs_lab_w', x: -24, z: -88, w: 18, h: 22, d: 16, district: 'research', hasRoofTrim: true, accentHex: 0x6366f1 },
    { id: 'rs_lab_e', x: 36, z: -88, w: 16, h: 24, d: 16, district: 'research', hasRoofTrim: true, accentHex: 0x6366f1 },
    { id: 'rs_vault_n', x: 10, z: -108, w: 28, h: 18, d: 12, district: 'research', hasRoofTrim: true, accentHex: 0x38bdf8 },

    // Outer Wilderness (Abandoned Radio Observatory on Ridge)
    { id: 'wild_obs', x: 74, z: -86, w: 10, h: 7, d: 10, district: 'wilderness', hasRoofTrim: true },
  ];

  for (const b of buildings) {
    const baseY = groundHeightAt(b.x, b.z);
    const bGroup = new THREE.Group();
    bGroup.position.set(b.x, baseY, b.z);

    // Primary facade volume
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, b.h, b.d),
      facadeMats[b.district]
    );
    body.position.y = b.h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);
    environmentMeshes.push(body);

    // Secondary ground plinth & roof penthouse
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(b.w + 0.6, 1.4, b.d + 0.6),
      roofTrimMat
    );
    plinth.position.y = 0.7;
    bGroup.add(plinth);

    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(b.w + 0.4, 0.5, b.d + 0.4),
      roofTrimMat
    );
    roofCap.position.y = b.h + 0.25;
    bGroup.add(roofCap);

    if (b.hasRoofTrim) {
      const penthouse = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.52, 2.2, b.d * 0.52),
        roofTrimMat
      );
      penthouse.position.y = b.h + 1.5;
      bGroup.add(penthouse);
    }

    if (b.accentHex) {
      const stripMat = new THREE.MeshStandardMaterial({
        color: b.accentHex,
        emissive: b.accentHex,
        emissiveIntensity: 1.15,
        roughness: 0.2,
      });
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 0.55, 0.22, b.d + 0.55),
        stripMat
      );
      strip.position.y = b.h - 0.5;
      bGroup.add(strip);
    }

    group.add(bGroup);

    colliders.push({
      id: b.id,
      minX: b.x - b.w / 2 - 0.3,
      maxX: b.x + b.w / 2 + 0.3,
      minY: baseY,
      maxY: baseY + b.h,
      minZ: b.z - b.d / 2 - 0.3,
      maxZ: b.z + b.d / 2 + 0.3,
      district: b.district,
    });
  }

  // 6. ICONIC LANDMARK: MNEMOS RELAY SPIRE at (0, 0, -48) — framed directly down Central Boulevard!
  const spireGroup = new THREE.Group();
  spireGroup.position.set(0, 0, -48);
  const spireSteel = new THREE.MeshStandardMaterial({
    color: 0x1a2230,
    roughness: 0.28,
    metalness: 0.85,
  });
  const spireBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.9,
    roughness: 0.15,
    metalness: 0.3,
  });

  // Elevated plaza pedestal
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.8, 1.4, 8), spireSteel);
  spireBase.position.y = 0.7;
  spireBase.receiveShadow = true;
  spireGroup.add(spireBase);

  // 4 sweeping structural buttress pylons
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 42, 2.2), spireSteel);
    pylon.position.set(Math.cos(angle) * 3.4, 21, Math.sin(angle) * 3.4);
    pylon.rotation.y = -angle;
    pylon.castShadow = true;
    spireGroup.add(pylon);
    environmentMeshes.push(pylon);
  }

  // Central illuminated frequency shaft
  const coreShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.5, 58, 12), spireBeaconMat);
  coreShaft.position.y = 30;
  spireGroup.add(coreShaft);

  // Rotating acoustic resonance halo rings
  const spireRing = new THREE.Group();
  spireRing.position.y = 36;
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.35, 10, 32), spireSteel);
  outerRing.rotation.x = Math.PI / 2;
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.18, 10, 32), spireBeaconMat);
  innerRing.rotation.x = Math.PI / 2.6;
  spireRing.add(outerRing, innerRing);
  spireGroup.add(spireRing);

  // Needle crown
  const crown = new THREE.Mesh(new THREE.ConeGeometry(1.1, 14, 8), spireSteel);
  crown.position.y = 65;
  spireGroup.add(crown);

  group.add(spireGroup);
  colliders.push({
    id: 'mnemos_spire',
    minX: -6.5,
    maxX: 6.5,
    minY: 0,
    maxY: 60,
    minZ: -54.5,
    maxZ: -41.5,
    district: 'central',
  });

  // 7. Station 17 Underground Entry Archway & Vaultable Plaza Barriers (parkour traversal props!)
  const archMat = new THREE.MeshStandardMaterial({ color: 0x202736, roughness: 0.55, metalness: 0.5 });
  const addVaultBarrier = (id: string, x: number, z: number, w: number, d: number, district: DistrictId) => {
    const y = groundHeightAt(x, z);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.92, d), archMat);
    mesh.position.set(x, y + 0.46, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    colliders.push({
      id,
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y,
      maxY: y + 0.92,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      vaultable: true,
      district,
    });
  };
  addVaultBarrier('vault_plaza_1', -9.5, 9, 3.2, 0.7, 'central');
  addVaultBarrier('vault_plaza_2', 10.5, 13, 3.2, 0.7, 'central');
  addVaultBarrier('vault_res_1', 62, 6, 3.6, 0.7, 'residential');
  addVaultBarrier('vault_research_1', 0, -68, 4.2, 0.8, 'research');

  // Underground Network glowing transit trench portal ribs
  const ribGlowMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });
  for (let rz = 46; rz <= 64; rz += 6) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.35, 8, 20, Math.PI), archMat);
    rib.position.set(0, -1.2, rz);
    group.add(rib);
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.2), ribGlowMat);
    lightBar.position.set(0, 7.6, rz);
    group.add(lightBar);
  }

  // 8. Instanced Streetlamps lining major roads
  const lampPositions: [number, number][] = [];
  for (let z = -66; z <= 30; z += 18) {
    lampPositions.push([-9.2, z], [9.2, z]);
  }
  for (let x = -78; x <= 78; x += 22) {
    if (Math.abs(x) > 14) {
      lampPositions.push([x, -8.5], [x, 8.5]);
    }
  }
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 6.2, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262e3d, roughness: 0.4, metalness: 0.78 });
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);

  const bulbGeo = new THREE.BoxGeometry(0.95, 0.16, 0.32);
  const streetLampMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x7dd3fc,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  const bulbInst = new THREE.InstancedMesh(bulbGeo, streetLampMat, lampPositions.length);

  const dummy = new THREE.Object3D();
  lampPositions.forEach(([lx, lz], idx) => {
    const ly = groundHeightAt(lx, lz);
    dummy.position.set(lx, ly + 3.1, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx, ly + 6.15, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(idx, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  group.add(poleInst, bulbInst);

  // 9. Instanced Pine Groves & Urban Trees (natural outer perimeter + parks with scale & color tint variation)
  const treeCoords: { x: number; z: number; scale: number }[] = [];
  // Dense natural perimeter pine ring (radius 112..165)
  for (let i = 0; i < 150; i++) {
    const angle = (i / 150) * Math.PI * 2 + ((i * 19) % 10) * 0.015;
    const rad = 118 + ((i * 37) % 44);
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;
    // Skip river channel
    if (Math.abs(tx - (102 + Math.sin(tz * 0.035) * 10)) < 14 && tz < 15) continue;
    treeCoords.push({ x: tx, z: tz, scale: 0.85 + ((i * 13) % 35) / 100 });
  }
  // Outer Wilderness clusters & Residential park trees
  for (let i = 0; i < 48; i++) {
    const tx = 48 + ((i * 29) % 52);
    const tz = -110 + ((i * 43) % 66);
    if (Math.hypot(tx - 74, tz + 86) < 12) continue; // Keep Observatory clear
    if (Math.abs(tx - 102) < 12) continue;
    treeCoords.push({ x: tx, z: tz, scale: 0.8 + ((i * 17) % 35) / 100 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.8, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2d23, roughness: 0.9, metalness: 0.02 });
  const canopyGeo = new THREE.ConeGeometry(1.9, 5.2, 7);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x204231, roughness: 0.85, metalness: 0.02 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
  const tint = new THREE.Color();

  treeCoords.forEach((t, idx) => {
    const ty = groundHeightAt(t.x, t.z);
    dummy.position.set(t.x, ty + 1.4 * t.scale, t.z);
    dummy.rotation.set(0, (idx * 1.1) % (Math.PI * 2), 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, ty + 4.4 * t.scale, t.z);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(idx, dummy.matrix);

    tint.setHSL(0.39 + ((idx % 7) - 3) * 0.015, 0.34, 0.19 + (idx % 5) * 0.02);
    canopyInst.setColorAt(idx, tint);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  group.add(trunkInst, canopyInst);

  // 10. Interactive Story Terminals, Puzzles, Stealth Alcoves & 30 World Secrets
  // Terminal 17 right at Central Station Plaza
  const term17 = createTerminalProp(0x38bdf8);
  term17.position.set(-5.5, 0, 14);
  term17.rotation.y = Math.PI * 0.28;
  group.add(term17);
  interactables.push({
    id: 'int_terminal_17',
    type: 'terminal',
    label: 'Access Terminal 17',
    sublabel: 'Station 17 Offline Archive',
    x: -5.5,
    y: 0,
    z: 14,
    radius: 4.2,
    dialogueId: 'terminal_17',
    mesh: term17,
  });

  // Substation 4 Harmonic Relay Console (Puzzle 1)
  const subConsole = createTerminalProp(0xf59e0b);
  subConsole.position.set(-52, groundHeightAt(-52, 58), 58);
  group.add(subConsole);
  interactables.push({
    id: 'int_substation_puzzle',
    type: 'puzzle',
    label: 'Calibrate Substation 4 Relay',
    sublabel: 'Harmonic Frequency Lock',
    x: -52,
    y: groundHeightAt(-52, 58),
    z: 58,
    radius: 3.6,
    puzzleId: 'relay_calibration',
    mesh: subConsole,
  });

  // Signal Core Override Console in Research Sector (Puzzle 2)
  const coreConsole = createTerminalProp(0x818cf8);
  coreConsole.position.set(10, groundHeightAt(10, -88), -88);
  group.add(coreConsole);
  interactables.push({
    id: 'int_signal_core',
    type: 'core',
    label: 'Override MNEMOS Signal Core',
    sublabel: 'Research Sector Primary Array',
    x: 10,
    y: groundHeightAt(10, -88),
    z: -88,
    radius: 3.8,
    puzzleId: 'vault_override',
    mesh: coreConsole,
  });

  // Stealth Hiding Alcoves in Central & Research Sector
  const alcoveSpots: [number, number, number][] = [
    [-11, -30, Math.PI / 2],
    [12, -62, -Math.PI / 2],
    [-8, -82, Math.PI / 2],
    [22, -80, -Math.PI / 2],
  ];
  alcoveSpots.forEach(([ax, az, rotY], idx) => {
    const ay = groundHeightAt(ax, az);
    const alcove = createHidingAlcoveProp();
    alcove.position.set(ax, ay, az);
    alcove.rotation.y = rotY;
    group.add(alcove);
    interactables.push({
      id: `hide_alcove_${idx}`,
      type: 'hide',
      label: 'Enter Acoustic Hiding Alcove',
      sublabel: 'Conceals thermal & audio signature',
      x: ax,
      y: ay,
      z: az,
      radius: 2.6,
      mesh: alcove,
    });
  });

  // All 30 World Secrets placed in actual 3D world coordinates across all 7 districts
  for (const sec of WORLD_SECRETS) {
    const sy = groundHeightAt(sec.x, sec.z);
    const echo = createSecretEchoProp();
    echo.group.position.set(sec.x, sy, sec.z);
    group.add(echo.group);
    interactables.push({
      id: `secret_${sec.id}`,
      type: 'secret',
      label: `Recover Memory Echo`,
      sublabel: sec.title,
      x: sec.x,
      y: sy,
      z: sec.z,
      radius: 2.9,
      secretId: sec.id,
      mesh: echo.group,
      crystal: echo.crystal,
    });
  }

  return {
    group,
    colliders,
    interactables,
    streetLampMat,
    spireBeaconMat,
    waterMesh,
    spireRing,
    environmentMeshes,
  };
}

export { getDistrictAt };
