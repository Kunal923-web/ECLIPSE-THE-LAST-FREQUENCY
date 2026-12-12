import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DialogueChoice,
  DistrictId,
  EndingType,
  GamePhase,
  HudSnapshot,
  InventoryItem,
  OutfitId,
  PuzzleConfig,
  SaveSlotData,
  SettingsState,
  WorldProgressState,
} from './game/types';
import {
  DEFAULT_SETTINGS,
  DISTRICT_MAP,
  PLAYER_SPAWN,
  PUZZLES,
  WORLD_SECRETS,
} from './data/worldData';
import {
  DIALOGUE_NODES,
  EXTRA_ITEMS,
  createInitialProgress,
} from './data/narrativeData';
import {
  applyFactionDelta,
  deriveMissionsFromProgress,
  evaluateClueConnection,
} from './game/logic/simulation';
import { AdaptiveAudioEngine } from './game/engine/audio';
import { GameEngine } from './game/engine/GameEngine';
import {
  deleteSaveSlot,
  listSaveSlots,
  loadSettings,
  saveGameSlot,
  saveSettings,
} from './game/engine/saveSystem';
import { TitleScreen } from './components/TitleScreen';
import { CinematicOverlay } from './components/CinematicOverlay';
import { GameHUD } from './components/GameHUD';
import { DialogueModal } from './components/DialogueModal';
import { JournalModal } from './components/JournalModal';
import { WorldMapModal } from './components/WorldMapModal';
import { PuzzleModal } from './components/PuzzleModal';
import { PauseSettingsModal } from './components/PauseSettingsModal';
import { EndingModal } from './components/EndingModal';

type OverlayType = 'none' | 'journal' | 'map' | 'pause' | 'title_settings' | 'dialogue' | 'puzzle';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  playerPos: { x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y, z: PLAYER_SPAWN.z },
  playerYaw: PLAYER_SPAWN.yaw,
  district: 'central',
  health: 100,
  maxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  pulseEnergy: 100,
  stealthState: 'hidden',
  stealthDetection: 0,
  isCrouching: false,
  isHidden: false,
  isDriving: false,
  activeVehicle: null,
  timeOfDay: 18.35,
  weather: 'clear',
  interactPrompt: null,
  activeMissionId: 'm1_awakening',
  activeObjectiveText: 'Access Terminal 17 on Station Plaza',
  objectiveDistance: 10,
  minimapBlips: [],
  fps: 60,
  playTimeSeconds: 0,
  enemiesDisrupted: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const audioRef = useRef<AdaptiveAudioEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [overlay, setOverlay] = useState<OverlayType>('none');
  const [activeDialogueId, setActiveDialogueId] = useState<string | null>(null);
  const [activePuzzleId, setActivePuzzleId] = useState<string | null>(null);
  const [endingOutcome, setEndingOutcome] = useState<'victory' | 'defeat' | null>(null);
  const [endingType, setEndingType] = useState<EndingType | null>(null);
  const [webglError, setWebglError] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [progress, setProgress] = useState<WorldProgressState>(() => createInitialProgress());
  const [settings, setSettings] = useState<SettingsState>(() => structuredClone(DEFAULT_SETTINGS));
  const [saveSlots, setSaveSlots] = useState<SaveSlotData[]>([]);
  const [notification, setNotification] = useState<string | null>(null);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;

  const notifyTimeoutRef = useRef<number | null>(null);
  const showNotification = useCallback((msg: string) => {
    setNotification(msg);
    if (notifyTimeoutRef.current) window.clearTimeout(notifyTimeoutRef.current);
    notifyTimeoutRef.current = window.setTimeout(() => setNotification(null), 3800);
  }, []);

  const refreshSaves = useCallback(async () => {
    const slots = await listSaveSlots();
    setSaveSlots(slots);
  }, []);

  const performSave = useCallback(
    async (slotId: string, label: string, overrideProgress?: WorldProgressState) => {
      const liveSnap = engineRef.current?.captureProgressSnapshot() ?? {};
      const merged: WorldProgressState = {
        ...(overrideProgress ?? progressRef.current),
        ...liveSnap,
      };
      const missions = deriveMissionsFromProgress(merged);
      const activeM =
        missions.find((m) => m.id === merged.activeMissionId) ?? missions[0];
      const slot: SaveSlotData = {
        slotId,
        label,
        savedAt: new Date().toISOString(),
        district: hud.district,
        activeMissionTitle: activeM?.title ?? '01. Signal in the Static',
        playTimeSeconds: merged.playTimeSeconds,
        progress: merged,
      };
      const ok = await saveGameSlot(slot);
      if (ok) {
        await refreshSaves();
        if (slotId !== 'autosave') {
          showNotification(`Saved to ${label}`);
        }
      }
    },
    [hud.district, refreshSaves, showNotification]
  );

  const updateProgress = useCallback(
    (updater: (prev: WorldProgressState) => WorldProgressState, autosave = false) => {
      setProgress((prev) => {
        const next = updater(prev);
        progressRef.current = next;
        engineRef.current?.syncProgress(next);
        if (autosave) {
          void performSave('autosave', 'Autosave', next);
        }
        return next;
      });
    },
    [performSave]
  );

  // Load saved settings & IndexedDB save slots on mount
  useEffect(() => {
    void (async () => {
      const loadedSettings = await loadSettings();
      setSettings(loadedSettings);
      engineRef.current?.applySettings(loadedSettings);
      await refreshSaves();
    })();
  }, [refreshSaves]);

  // Ref-backed callbacks so WebGL engine mounts strictly once
  const engineCallbacksRef = useRef({
    onHudUpdate: (snap: HudSnapshot) => setHud(snap),
    onTriggerDialogue: (dialogueId: string) => {
      setActiveDialogueId(dialogueId);
      setOverlay('dialogue');
      setPhase('paused');
      engineRef.current?.setPhase('paused');
    },
    onTriggerPuzzle: (puzzleId: string) => {
      setActivePuzzleId(puzzleId);
      setOverlay('puzzle');
      setPhase('paused');
      engineRef.current?.setPhase('paused');
    },
    onDiscoverSecret: (secretId: string) => {
      const secret = WORLD_SECRETS.find((s) => s.id === secretId);
      updateProgress((prev) => {
        if (prev.discoveredSecrets.includes(secretId)) return prev;
        const completedObjectives = [...prev.completedObjectives];
        if (secretId === 'sec_23' && !completedObjectives.includes('obj_s6_dish')) {
          completedObjectives.push('obj_s6_dish');
        }
        return {
          ...prev,
          discoveredSecrets: [...prev.discoveredSecrets, secretId],
          completedObjectives,
        };
      }, true);
      if (secret) {
        showNotification(`Memory Echo Recovered: ${secret.title}`);
      }
    },
    onDiscoverDistrict: (district: DistrictId) => {
      const name = DISTRICT_MAP[district]?.name ?? district;
      updateProgress((prev) => {
        if (prev.discoveredDistricts.includes(district)) return prev;
        showNotification(`Region Discovered: ${name}`);
        return {
          ...prev,
          discoveredDistricts: [...prev.discoveredDistricts, district],
        };
      }, true);
    },
    onCinematicComplete: () => {
      setPhase('playing');
      engineRef.current?.setPhase('playing');
      showNotification('Objective updated: Access Terminal 17 on Station Plaza');
    },
    onPlayerDefeated: () => {
      const snap = engineRef.current?.captureProgressSnapshot() ?? {};
      const finalState: WorldProgressState = { ...progressRef.current, ...snap };
      setProgress(finalState);
      setEndingOutcome('defeat');
      setEndingType(null);
      setOverlay('none');
      setPhase('gameover');
      engineRef.current?.setPhase('gameover');
    },
    onNotify: (msg: string) => showNotification(msg),
    onWebGLUnavailable: () => setWebglError(true),
  });

  // Mount Three.js WebGL Engine ONCE
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const audio = new AdaptiveAudioEngine(settingsRef.current.audio);
    audioRef.current = audio;

    const engine = new GameEngine(
      container,
      progressRef.current,
      settingsRef.current,
      audio,
      {
        onHudUpdate: (s) => engineCallbacksRef.current.onHudUpdate(s),
        onTriggerDialogue: (id) => engineCallbacksRef.current.onTriggerDialogue(id),
        onTriggerPuzzle: (id) => engineCallbacksRef.current.onTriggerPuzzle(id),
        onDiscoverSecret: (id) => engineCallbacksRef.current.onDiscoverSecret(id),
        onDiscoverDistrict: (d) => engineCallbacksRef.current.onDiscoverDistrict(d),
        onCinematicComplete: () => engineCallbacksRef.current.onCinematicComplete(),
        onPlayerDefeated: () => engineCallbacksRef.current.onPlayerDefeated(),
        onNotify: (m) => engineCallbacksRef.current.onNotify(m),
        onWebGLUnavailable: () => engineCallbacksRef.current.onWebGLUnavailable(),
      }
    );
    engineRef.current = engine;

    // Support ?autostart=1 for instant playable entry
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setPhase('playing');
      engine.setPhase('playing');
    } else {
      setPhase('title');
      engine.setPhase('title');
    }

    return () => {
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, []);

  // Global Keyboard Shortcuts (Escape/P Pause, Tab Journal, M Map)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
      ) {
        return;
      }

      const curPhase = phaseRef.current;
      const curOverlay = overlayRef.current;
      const kb = settingsRef.current.keyBindings;

      if (curPhase === 'title' || curPhase === 'cinematic' || curPhase === 'gameover') {
        if (e.code === 'Escape' && curOverlay === 'title_settings') {
          setOverlay('none');
        }
        return;
      }

      if (e.code === 'Escape' || (e.code === 'KeyP' && curOverlay === 'none')) {
        e.preventDefault();
        if (curOverlay !== 'none') {
          setOverlay('none');
          setActiveDialogueId(null);
          setActivePuzzleId(null);
          setPhase('playing');
          engineRef.current?.setPhase('playing');
        } else {
          setOverlay('pause');
          setPhase('paused');
          engineRef.current?.setPhase('paused');
        }
      } else if (e.code === kb.journal) {
        e.preventDefault();
        if (curOverlay === 'journal') {
          setOverlay('none');
          setPhase('playing');
          engineRef.current?.setPhase('playing');
        } else if (curOverlay === 'none') {
          setOverlay('journal');
          setPhase('paused');
          engineRef.current?.setPhase('paused');
        }
      } else if (e.code === kb.map) {
        e.preventDefault();
        if (curOverlay === 'map') {
          setOverlay('none');
          setPhase('playing');
          engineRef.current?.setPhase('playing');
        } else if (curOverlay === 'none') {
          setOverlay('map');
          setPhase('paused');
          engineRef.current?.setPhase('paused');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // --- GAME FLOW HANDLERS ---

  const handleNewGame = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    const fresh = createInitialProgress();
    setProgress(fresh);
    progressRef.current = fresh;
    engineRef.current?.applyProgressState(fresh);
    setOverlay('none');
    setEndingOutcome(null);
    setEndingType(null);
    setPhase('cinematic');
    engineRef.current?.setPhase('cinematic');
  }, []);

  const handleContinueLatest = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.playUiClick();
    const latest = saveSlots[0];
    if (!latest) {
      handleNewGame();
      return;
    }
    setProgress(latest.progress);
    progressRef.current = latest.progress;
    engineRef.current?.applyProgressState(latest.progress);
    setOverlay('none');
    setEndingOutcome(null);
    setEndingType(null);
    setPhase('playing');
    engineRef.current?.setPhase('playing');
    showNotification(`Loaded ${latest.label}`);
  }, [handleNewGame, saveSlots, showNotification]);

  const handleSkipCinematic = useCallback(() => {
    audioRef.current?.unlock();
    setPhase('playing');
    engineRef.current?.setPhase('playing');
    showNotification('Access Terminal 17 on Station Plaza [E]');
  }, [showNotification]);

  const handleResumeFromOverlay = useCallback(() => {
    if (phase === 'title') {
      setOverlay('none');
      return;
    }
    setOverlay('none');
    setActiveDialogueId(null);
    setActivePuzzleId(null);
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, [phase]);

  const handleSelectDialogueChoice = useCallback(
    (choice: DialogueChoice) => {
      audioRef.current?.playUiClick();

      updateProgress((prev) => {
        const next: WorldProgressState = {
          ...prev,
          foundClues: [...prev.foundClues],
          completedObjectives: [...prev.completedObjectives],
          completedMissions: [...prev.completedMissions],
          worldFlags: [...prev.worldFlags],
          inventory: prev.inventory.map((i) => ({ ...i })),
          factionStanding: applyFactionDelta(prev.factionStanding, choice.factionDelta),
        };

        if (choice.grantClueId && !next.foundClues.includes(choice.grantClueId)) {
          next.foundClues.push(choice.grantClueId);
          audioRef.current?.playDiscoveryChime(false);
        }
        if (choice.completeObjectiveId && !next.completedObjectives.includes(choice.completeObjectiveId)) {
          next.completedObjectives.push(choice.completeObjectiveId);
        }
        if (choice.setFlag && !next.worldFlags.includes(choice.setFlag)) {
          next.worldFlags.push(choice.setFlag);
        }
        if (choice.grantItemId && EXTRA_ITEMS[choice.grantItemId]) {
          const existing = next.inventory.find((i) => i.id === choice.grantItemId);
          if (existing) existing.quantity += 1;
          else next.inventory.push({ ...EXTRA_ITEMS[choice.grantItemId], quantity: 1 });
        }
        if (choice.advanceMissionId) {
          if (!next.completedMissions.includes(next.activeMissionId)) {
            next.completedMissions.push(next.activeMissionId);
          }
          next.activeMissionId = choice.advanceMissionId;
        }
        if (choice.triggerEnding) {
          next.endingReached = choice.triggerEnding;
          if (!next.completedObjectives.includes('obj_m4_voss')) {
            next.completedObjectives.push('obj_m4_voss');
          }
          if (!next.completedMissions.includes('m4_signal_core')) {
            next.completedMissions.push('m4_signal_core');
          }
        }
        return next;
      }, true);

      if (choice.triggerEnding) {
        audioRef.current?.playDiscoveryChime(true);
        const snap = engineRef.current?.captureProgressSnapshot() ?? {};
        setProgress((prev) => ({ ...prev, ...snap, endingReached: choice.triggerEnding! }));
        setActiveDialogueId(null);
        setOverlay('none');
        setEndingOutcome('victory');
        setEndingType(choice.triggerEnding);
        setPhase('gameover');
        engineRef.current?.setPhase('gameover');
        return;
      }

      if (choice.triggerPuzzleId) {
        setActiveDialogueId(null);
        setActivePuzzleId(choice.triggerPuzzleId);
        setOverlay('puzzle');
        return;
      }

      if (choice.nextNodeId && DIALOGUE_NODES[choice.nextNodeId]) {
        setActiveDialogueId(choice.nextNodeId);
      } else {
        setActiveDialogueId(null);
        setOverlay('none');
        setPhase('playing');
        engineRef.current?.setPhase('playing');
        if (choice.grantClueId) {
          showNotification('New Clue logged in Investigation Journal [Tab]');
        }
      }
    },
    [showNotification, updateProgress]
  );

  const handlePuzzleSolved = useCallback(
    (puzzle: PuzzleConfig) => {
      audioRef.current?.playDiscoveryChime(true);
      updateProgress((prev) => {
        const next: WorldProgressState = {
          ...prev,
          foundClues: [...prev.foundClues],
          completedObjectives: [...prev.completedObjectives],
          worldFlags: [...prev.worldFlags],
        };
        if (!next.worldFlags.includes(puzzle.rewardFlag)) {
          next.worldFlags.push(puzzle.rewardFlag);
        }
        if (puzzle.rewardClueId && !next.foundClues.includes(puzzle.rewardClueId)) {
          next.foundClues.push(puzzle.rewardClueId);
        }
        if (puzzle.completeObjectiveId && !next.completedObjectives.includes(puzzle.completeObjectiveId)) {
          next.completedObjectives.push(puzzle.completeObjectiveId);
        }
        return next;
      }, true);

      setActivePuzzleId(null);
      setOverlay('none');
      setPhase('playing');
      engineRef.current?.setPhase('playing');
      showNotification(`Frequency Locked: ${puzzle.title}`);
    },
    [showNotification, updateProgress]
  );

  const handleAttemptClueLink = useCallback(
    (clueA: string, clueB: string) => {
      const res = evaluateClueConnection(
        clueA,
        clueB,
        progressRef.current.foundClues,
        progressRef.current.unlockedMemories
      );
      if (res.matched) {
        audioRef.current?.playDiscoveryChime(true);
        const matched = res.matched;
        updateProgress((prev) => {
          const next: WorldProgressState = {
            ...prev,
            unlockedMemories: [...prev.unlockedMemories, matched.id],
            worldFlags: [...prev.worldFlags, matched.unlocksFlag],
            completedObjectives: [...prev.completedObjectives],
            completedMissions: [...prev.completedMissions],
          };
          if (matched.id === 'mem_identity') {
            if (!next.completedObjectives.includes('obj_m2_reconstruct')) {
              next.completedObjectives.push('obj_m2_reconstruct');
            }
            if (next.activeMissionId === 'm2_substation') {
              next.completedMissions.push('m2_substation');
              next.activeMissionId = 'm3_archive';
            }
          }
          return next;
        }, true);
        return { ok: true, message: `Reconstructed: ${matched.title}` };
      }
      return { ok: false, message: res.reason };
    },
    [updateProgress]
  );

  const handleUseItem = useCallback(
    (item: InventoryItem) => {
      if (item.quantity <= 0) return;
      if (item.id === 'item_med_injector') {
        engineRef.current?.healPlayer(45);
        showNotification('Synaptic Med-Injector applied (+45 Vitality)');
      } else if (item.id === 'item_emp_cell') {
        engineRef.current?.rechargePulse();
        showNotification('Harmonic Capacitor Cell discharged (100% Pulse & Stamina)');
      }
      updateProgress((prev) => ({
        ...prev,
        inventory: prev.inventory.map((i) =>
          i.id === item.id ? { ...i, quantity: Math.max(0, i.quantity - 1) } : i
        ),
      }));
    },
    [showNotification, updateProgress]
  );

  const handleSelectOutfit = useCallback(
    (outfit: OutfitId) => {
      engineRef.current?.setOutfit(outfit);
      updateProgress((prev) => ({ ...prev, outfit }));
      showNotification('Protagonist field outfit updated');
    },
    [showNotification, updateProgress]
  );

  const handleUpdateSettings = useCallback((next: SettingsState) => {
    setSettings(next);
    settingsRef.current = next;
    engineRef.current?.applySettings(next);
    void saveSettings(next);
  }, []);

  const handleLoadSave = useCallback(
    (slot: SaveSlotData) => {
      setProgress(slot.progress);
      progressRef.current = slot.progress;
      engineRef.current?.applyProgressState(slot.progress);
      setOverlay('none');
      setEndingOutcome(null);
      setEndingType(null);
      setPhase('playing');
      engineRef.current?.setPhase('playing');
      showNotification(`Restored ${slot.label}`);
    },
    [showNotification]
  );

  const handleDeleteSave = useCallback(
    async (slotId: string) => {
      await deleteSaveSlot(slotId);
      await refreshSaves();
      showNotification('Save slot removed');
    },
    [refreshSaves, showNotification]
  );

  const handleReturnToTitle = useCallback(() => {
    setOverlay('none');
    setActiveDialogueId(null);
    setActivePuzzleId(null);
    setEndingOutcome(null);
    setEndingType(null);
    setPhase('title');
    engineRef.current?.setPhase('title');
  }, []);

  const handleContinueExploring = useCallback(() => {
    setEndingOutcome(null);
    setPhase('playing');
    engineRef.current?.setPhase('playing');
    showNotification('Free exploration active across all 7 districts of Vantara City');
  }, [showNotification]);

  const handleToggleMute = useCallback(() => {
    const next: SettingsState = {
      ...settingsRef.current,
      audio: {
        ...settingsRef.current.audio,
        masterMuted: !settingsRef.current.audio.masterMuted,
      },
    };
    handleUpdateSettings(next);
  }, [handleUpdateSettings]);

  const activeDialogueNode = activeDialogueId ? DIALOGUE_NODES[activeDialogueId] : null;
  const activePuzzle = activePuzzleId ? PUZZLES[activePuzzleId] : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090B10]">
      {/* Isolated WebGL Canvas Container — never re-mounted on HUD/React state updates */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full"
        data-testid="webgl-viewport"
      />

      {/* Graceful WebGL Fallback */}
      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090B10] p-8">
          <div className="max-w-md hud-panel p-6 text-center">
            <h1 className="font-display text-2xl font-bold text-[#F8FAFC] mb-2">
              WebGL Initialization Unavailable
            </h1>
            <p className="text-sm text-[#9AA7B8]">
              ECLIPSE: The Last Frequency requires a WebGL-capable browser environment to render
              Vantara City. Please enable hardware acceleration or use a supported desktop browser.
            </p>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {phase === 'title' && overlay === 'none' && !webglError && (
        <TitleScreen
          latestSave={saveSlots[0] ?? null}
          onNewGame={handleNewGame}
          onContinue={handleContinueLatest}
          onOpenSettings={() => setOverlay('title_settings')}
        />
      )}

      {/* Opening Cinematic */}
      {phase === 'cinematic' && <CinematicOverlay onSkip={handleSkipCinematic} />}

      {/* Active Playing HUD */}
      {phase === 'playing' && overlay === 'none' && (
        <GameHUD
          hud={hud}
          accessibility={settings.accessibility}
          isMuted={settings.audio.masterMuted}
          notification={notification}
          onOpenMap={() => {
            setOverlay('map');
            setPhase('paused');
            engineRef.current?.setPhase('paused');
          }}
          onOpenJournal={() => {
            setOverlay('journal');
            setPhase('paused');
            engineRef.current?.setPhase('paused');
          }}
          onOpenPause={() => {
            setOverlay('pause');
            setPhase('paused');
            engineRef.current?.setPhase('paused');
          }}
          onToggleMute={handleToggleMute}
          onCycleWeather={() => engineRef.current?.cycleWeatherManual()}
          onInteractClick={() => engineRef.current?.triggerInteractFromUI()}
          onPulseClick={() => engineRef.current?.triggerPulseFromUI()}
          onJumpClick={() => engineRef.current?.triggerJumpFromUI()}
          onMobileMove={(x, z) => engineRef.current?.setMobileMove(x, z)}
        />
      )}

      {/* Dialogue Modal */}
      {overlay === 'dialogue' && activeDialogueNode && (
        <DialogueModal
          node={activeDialogueNode}
          progress={progress}
          onSelectChoice={handleSelectDialogueChoice}
          onClose={handleResumeFromOverlay}
        />
      )}

      {/* Frequency Calibration Puzzle Modal */}
      {overlay === 'puzzle' && activePuzzle && (
        <PuzzleModal
          puzzle={activePuzzle}
          onSolved={handlePuzzleSolved}
          onClose={handleResumeFromOverlay}
        />
      )}

      {/* Investigation Journal, Missions, Inventory, Outfits & World Dossier */}
      {overlay === 'journal' && (
        <JournalModal
          progress={progress}
          onClose={handleResumeFromOverlay}
          onAttemptClueLink={handleAttemptClueLink}
          onTrackMission={(missionId) => {
            updateProgress((prev) => ({ ...prev, activeMissionId: missionId }));
            showNotification('Active mission waypoint updated');
          }}
          onUseItem={handleUseItem}
          onSelectOutfit={handleSelectOutfit}
        />
      )}

      {/* Interactive 7-District World Map */}
      {overlay === 'map' && (
        <WorldMapModal
          hud={hud}
          progress={progress}
          onSetWaypoint={(wp) => {
            updateProgress((prev) => ({ ...prev, customWaypoint: wp }));
            showNotification(wp ? `Waypoint placed: ${wp.label}` : 'Waypoint cleared');
          }}
          onFastTravel={(x, z, districtName) => {
            engineRef.current?.teleportToLocation(x, z);
            handleResumeFromOverlay();
            showNotification(`Transit arrived: ${districtName}`);
          }}
          onClose={handleResumeFromOverlay}
        />
      )}

      {/* Pause & Settings / IndexedDB Save Manager */}
      {(overlay === 'pause' || overlay === 'title_settings') && (
        <PauseSettingsModal
          mode={overlay === 'title_settings' ? 'title_settings' : 'pause'}
          settings={settings}
          saveSlots={saveSlots}
          onUpdateSettings={handleUpdateSettings}
          onManualSave={(slotId, label) => void performSave(slotId, label)}
          onLoadSave={handleLoadSave}
          onDeleteSave={(slotId) => void handleDeleteSave(slotId)}
          onResume={handleResumeFromOverlay}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {/* Victory (3 Endings) or Defeat Outcome Modal */}
      {phase === 'gameover' && endingOutcome && (
        <EndingModal
          outcome={endingOutcome}
          endingType={endingType}
          progress={progress}
          onContinueExploring={handleContinueExploring}
          onRestart={handleNewGame}
          onReturnToTitle={handleReturnToTitle}
        />
      )}
    </div>
  );
}
