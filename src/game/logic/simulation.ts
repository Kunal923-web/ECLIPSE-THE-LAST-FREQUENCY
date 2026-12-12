import {
  AABB,
  FactionId,
  MemoryReconstruction,
  Mission,
  PuzzleConfig,
  StealthState,
  WorldProgressState,
} from '../types';
import { WORLD_PLAYABLE_RADIUS, groundHeightAt } from '../../data/worldData';
import { INITIAL_MEMORIES, INITIAL_MISSIONS } from '../../data/narrativeData';

/**
 * Resolve circle-vs-AABB collisions on the XZ plane plus outer world perimeter bounds.
 * Supports optional vaulting over low obstacles when jumping.
 */
export function resolveHorizontalCollision(
  x: number,
  z: number,
  y: number,
  radius: number,
  colliders: AABB[]
): { x: number; z: number; collided: boolean; vaulted: boolean } {
  let nx = x;
  let nz = z;
  let collided = false;
  let vaulted = false;

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    // Allow clearing low vaultable barriers if player feet are above obstacle top - 0.35
    if (b.vaultable && y >= b.maxY - 0.35) {
      vaulted = true;
      continue;
    }
    if (y >= b.maxY) continue;

    const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      } else {
        // Inside AABB: push out along smallest penetration axis
        const penLeft = Math.abs(nx - b.minX);
        const penRight = Math.abs(b.maxX - nx);
        const penTop = Math.abs(nz - b.minZ);
        const penBottom = Math.abs(b.maxZ - nz);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) nx = b.minX - radius;
        else if (minPen === penRight) nx = b.maxX + radius;
        else if (minPen === penTop) nz = b.minZ - radius;
        else nz = b.maxZ + radius;
      }
    }
  }

  // Soft natural perimeter bound
  const distFromOrigin = Math.hypot(nx, nz);
  const maxR = WORLD_PLAYABLE_RADIUS - radius;
  if (distFromOrigin > maxR && distFromOrigin > 1e-5) {
    nx = (nx / distFromOrigin) * maxR;
    nz = (nz / distFromOrigin) * maxR;
    collided = true;
  }

  return { x: nx, z: nz, collided, vaulted };
}

/**
 * Pure vehicle kinematics step (acceleration, drag, steering angular velocity, collision bounce).
 */
export function stepVehicleKinematics(
  state: { x: number; z: number; yaw: number; speed: number; hull: number },
  input: { throttle: number; brake: number; steer: number; boost: boolean },
  dt: number,
  colliders: AABB[]
): { x: number; y: number; z: number; yaw: number; speed: number; hull: number; hitImpact: number } {
  const maxForward = input.boost ? 34 : 24;
  const maxReverse = -10;
  const accel = input.boost ? 24 : 16;
  const brakeForce = 28;
  const drag = 3.2;

  let speed = state.speed;
  if (input.throttle > 0) {
    speed += accel * input.throttle * dt;
  } else if (input.throttle < 0) {
    if (speed > 0.5) {
      speed -= brakeForce * dt;
    } else {
      speed += accel * 0.65 * input.throttle * dt;
    }
  } else {
    // Natural rolling resistance
    const sign = Math.sign(speed);
    const decel = Math.min(Math.abs(speed), drag * dt);
    speed -= sign * decel;
  }

  if (input.brake > 0) {
    const sign = Math.sign(speed);
    const decel = Math.min(Math.abs(speed), brakeForce * input.brake * dt);
    speed -= sign * decel;
  }

  speed = Math.max(maxReverse, Math.min(maxForward, speed));

  // Steering scales smoothly with speed and reverses when backing up
  const speedFactor = Math.min(1, Math.abs(speed) / 5);
  const reverseSign = speed >= -0.1 ? 1 : -1;
  const turnRate = 2.15 * speedFactor * reverseSign;
  const yaw = state.yaw - input.steer * turnRate * dt;

  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rawX = state.x + forwardX * speed * dt;
  const rawZ = state.z + forwardZ * speed * dt;

  const resolved = resolveHorizontalCollision(rawX, rawZ, 0, 1.85, colliders);
  let hull = state.hull;
  let hitImpact = 0;

  if (resolved.collided && Math.abs(speed) > 4) {
    hitImpact = Math.abs(speed);
    hull = Math.max(15, hull - Math.round(hitImpact * 0.6));
    speed = -speed * 0.25;
  }

  const y = groundHeightAt(resolved.x, resolved.z);
  return { x: resolved.x, y, z: resolved.z, yaw, speed, hull, hitImpact };
}

/**
 * Compute stealth detection delta based on visibility, crouching, sprinting noise,
 * hiding alcove cover, and distance to active hostile sensors.
 */
export function computeStealthUpdate(params: {
  currentDetection: number;
  isHidden: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  isDriving: boolean;
  nearestEnemyDist: number;
  enemyHasLineOfSight: boolean;
  dt: number;
}): { detection: number; state: StealthState } {
  const {
    currentDetection,
    isHidden,
    isCrouching,
    isSprinting,
    isDriving,
    nearestEnemyDist,
    enemyHasLineOfSight,
    dt,
  } = params;

  let detection = currentDetection;

  if (isHidden) {
    detection = Math.max(0, detection - 42 * dt);
  } else {
    const visualRange = isCrouching ? 14 : isDriving ? 26 : 20;
    const soundRange = isSprinting ? 14 : isDriving ? 18 : isCrouching ? 3.5 : 7.5;

    let gainRate = 0;
    if (enemyHasLineOfSight && nearestEnemyDist < visualRange) {
      const proximity = 1 - nearestEnemyDist / visualRange;
      gainRate += (38 + proximity * 75) * (isCrouching ? 0.65 : 1);
    }
    if (nearestEnemyDist < soundRange) {
      const noiseProximity = 1 - nearestEnemyDist / soundRange;
      gainRate += 32 * noiseProximity;
    }

    if (gainRate > 0) {
      detection = Math.min(100, detection + gainRate * dt);
    } else {
      detection = Math.max(0, detection - 22 * dt);
    }
  }

  let state: StealthState = 'hidden';
  if (detection >= 75) state = 'detected';
  else if (detection >= 25) state = 'caution';

  return { detection, state };
}

/**
 * Evaluate whether two selected clues match a reconstructable memory fragment.
 */
export function evaluateClueConnection(
  clueA: string,
  clueB: string,
  foundClues: string[],
  alreadyUnlocked: string[],
  memories: MemoryReconstruction[] = INITIAL_MEMORIES
): { matched: MemoryReconstruction | null; reason: string } {
  if (clueA === clueB) {
    return { matched: null, reason: 'Select two different clues to cross-reference.' };
  }
  if (!foundClues.includes(clueA) || !foundClues.includes(clueB)) {
    return { matched: null, reason: 'Both clues must be discovered first.' };
  }

  for (const mem of memories) {
    const [p1, p2] = mem.cluePair;
    const isMatch = (clueA === p1 && clueB === p2) || (clueA === p2 && clueB === p1);
    if (isMatch) {
      if (alreadyUnlocked.includes(mem.id)) {
        return { matched: null, reason: 'This memory fragment has already been reconstructed.' };
      }
      return { matched: mem, reason: 'Memory resonance verified.' };
    }
  }

  return {
    matched: null,
    reason: 'No harmonic correlation detected between these two records.',
  };
}

/**
 * Validate whether the Frequency Calibration puzzle bands are within tolerance.
 */
export function evaluateFrequencyPuzzle(
  bands: [number, number, number],
  puzzle: PuzzleConfig
): { solved: boolean; accuracy: number; bandMatches: [boolean, boolean, boolean] } {
  const diffs = [
    Math.abs(bands[0] - puzzle.targetBands[0]),
    Math.abs(bands[1] - puzzle.targetBands[1]),
    Math.abs(bands[2] - puzzle.targetBands[2]),
  ];
  const bandMatches: [boolean, boolean, boolean] = [
    diffs[0] <= puzzle.tolerance,
    diffs[1] <= puzzle.tolerance,
    diffs[2] <= puzzle.tolerance,
  ];
  const avgError = (diffs[0] + diffs[1] + diffs[2]) / 3;
  const accuracy = Math.max(0, Math.min(100, Math.round(100 - avgError * 1.4)));
  const solved = bandMatches[0] && bandMatches[1] && bandMatches[2];
  return { solved, accuracy, bandMatches };
}

/**
 * Derive live Mission list with accurate status & objective completion from WorldProgressState.
 */
export function deriveMissionsFromProgress(progress: WorldProgressState): Mission[] {
  return INITIAL_MISSIONS.map((m) => {
    const objectives = m.objectives.map((o) => ({
      ...o,
      completed: progress.completedObjectives.includes(o.id),
    }));
    const allDone = objectives.length > 0 && objectives.every((o) => o.completed);
    let status = m.status;
    if (progress.completedMissions.includes(m.id) || (m.playableInVerticalSlice && allDone)) {
      status = 'completed';
    } else if (progress.activeMissionId === m.id) {
      status = 'active';
    } else if (m.type === 'side' && m.playableInVerticalSlice) {
      status = 'available';
    }
    return {
      ...m,
      status,
      objectives,
    };
  });
}

/**
 * Apply faction standing delta clamped to [-100, 100].
 */
export function applyFactionDelta(
  standing: Record<FactionId, number>,
  delta?: Partial<Record<FactionId, number>>
): Record<FactionId, number> {
  if (!delta) return standing;
  const next = { ...standing };
  for (const key of Object.keys(delta) as FactionId[]) {
    const val = delta[key] ?? 0;
    next[key] = Math.max(-100, Math.min(100, (next[key] ?? 0) + val));
  }
  return next;
}

/**
 * Format 24-hour float timeOfDay to HH:MM display string.
 */
export function formatWorldTime(timeOfDay: number): string {
  const norm = ((timeOfDay % 24) + 24) % 24;
  const hours = Math.floor(norm);
  const mins = Math.floor((norm - hours) * 60);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}
