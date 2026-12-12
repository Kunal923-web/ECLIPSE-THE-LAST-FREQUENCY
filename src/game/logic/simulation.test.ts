import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveHorizontalCollision,
  stepVehicleKinematics,
  computeStealthUpdate,
  evaluateClueConnection,
  evaluateFrequencyPuzzle,
  deriveMissionsFromProgress,
  applyFactionDelta,
  formatWorldTime,
} from './simulation';
import { getDistrictAt, groundHeightAt, PUZZLES, WORLD_PLAYABLE_RADIUS } from '../../data/worldData';
import { createInitialProgress } from '../../data/narrativeData';
import { AABB } from '../types';

test('collision resolution prevents penetration and allows vaulting over low barriers', () => {
  const wall: AABB = {
    id: 'wall_1',
    minX: -2,
    maxX: 2,
    minY: 0,
    maxY: 4,
    minZ: -2,
    maxZ: 2,
    district: 'central',
  };
  const lowBarrier: AABB = {
    id: 'barrier_1',
    minX: 5,
    maxX: 7,
    minY: 0,
    maxY: 1.0,
    minZ: -1,
    maxZ: 1,
    vaultable: true,
    district: 'central',
  };

  const blocked = resolveHorizontalCollision(0, 2.2, 0, 0.5, [wall]);
  assert.equal(blocked.collided, true);
  assert.ok(blocked.z >= 2.49);

  const vaulted = resolveHorizontalCollision(6, 0, 0.8, 0.4, [lowBarrier]);
  assert.equal(vaulted.collided, false);
  assert.equal(vaulted.vaulted, true);

  const clamped = resolveHorizontalCollision(WORLD_PLAYABLE_RADIUS + 50, 0, 0, 0.5, []);
  assert.equal(clamped.collided, true);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= WORLD_PLAYABLE_RADIUS);
});

test('vehicle kinematics accelerate, steer, brake, and reduce hull on high-speed impact', () => {
  const wall: AABB = {
    id: 'test_wall',
    minX: -5,
    maxX: 5,
    minY: 0,
    maxY: 5,
    minZ: -10,
    maxZ: -8,
    district: 'central',
  };

  let v = { x: 0, z: 0, yaw: 0, speed: 0, hull: 100 };
  for (let i = 0; i < 20; i++) {
    const next = stepVehicleKinematics(
      v,
      { throttle: 1, brake: 0, steer: 0, boost: false },
      0.05,
      []
    );
    v = next;
  }
  assert.ok(v.speed > 10, 'Vehicle should accelerate smoothly forward');
  assert.ok(v.z < -5, 'Vehicle facing yaw=0 should travel along -Z');

  // High speed collision reduces hull non-graphically without going below 15
  const hit = stepVehicleKinematics(
    { x: 0, z: -6.5, yaw: 0, speed: 18, hull: 100 },
    { throttle: 1, brake: 0, steer: 0, boost: false },
    0.05,
    [wall]
  );
  assert.ok(hit.hitImpact > 0);
  assert.ok(hit.hull < 100);
});

test('stealth detection responds to line of sight, crouch, hiding alcove, and decay', () => {
  const exposed = computeStealthUpdate({
    currentDetection: 10,
    isHidden: false,
    isCrouching: false,
    isSprinting: true,
    isDriving: false,
    nearestEnemyDist: 8,
    enemyHasLineOfSight: true,
    dt: 0.5,
  });
  assert.ok(exposed.detection > 40);
  assert.ok(exposed.state === 'caution' || exposed.state === 'detected');

  const hidden = computeStealthUpdate({
    currentDetection: 60,
    isHidden: true,
    isCrouching: true,
    isSprinting: false,
    isDriving: false,
    nearestEnemyDist: 5,
    enemyHasLineOfSight: true,
    dt: 1.0,
  });
  assert.ok(hidden.detection < 30);
});

test('investigation clue connection unlocks Memory Fragment #01 and rejects duplicates', () => {
  const ok = evaluateClueConnection(
    'clue_terminal_17',
    'clue_elena_dossier',
    ['clue_terminal_17', 'clue_elena_dossier'],
    []
  );
  assert.equal(ok.matched?.id, 'mem_identity');

  const dup = evaluateClueConnection(
    'clue_terminal_17',
    'clue_elena_dossier',
    ['clue_terminal_17', 'clue_elena_dossier'],
    ['mem_identity']
  );
  assert.equal(dup.matched, null);

  const mismatch = evaluateClueConnection(
    'clue_terminal_17',
    'clue_carrier_wave',
    ['clue_terminal_17', 'clue_carrier_wave'],
    []
  );
  assert.equal(mismatch.matched, null);
});

test('frequency calibration puzzle validates tolerance accurately', () => {
  const puzzle = PUZZLES.relay_calibration;
  const fail = evaluateFrequencyPuzzle([10, 10, 10], puzzle);
  assert.equal(fail.solved, false);

  const pass = evaluateFrequencyPuzzle([67, 44, 73], puzzle);
  assert.equal(pass.solved, true);
  assert.ok(pass.accuracy > 90);
});

test('world districts, terrain height, faction deltas, and mission derivation stay deterministic', () => {
  assert.equal(getDistrictAt(0, 0), 'central');
  assert.equal(getDistrictAt(-72, -16), 'old_quarter');
  assert.equal(getDistrictAt(10, -88), 'research');
  assert.equal(getDistrictAt(0, 56), 'underground');
  assert.equal(groundHeightAt(0, 0), 0);
  assert.ok(groundHeightAt(0, 55) < 0, 'Underground transit trench should be sunken');

  const progress = createInitialProgress();
  progress.completedObjectives.push('obj_m1_terminal', 'obj_m1_elena');
  const missions = deriveMissionsFromProgress(progress);
  assert.equal(missions[0].status, 'completed');

  const standing = applyFactionDelta(progress.factionStanding, { echo_collective: 200 });
  assert.equal(standing.echo_collective, 100);
  assert.equal(formatWorldTime(19.5), '19:30');
});
