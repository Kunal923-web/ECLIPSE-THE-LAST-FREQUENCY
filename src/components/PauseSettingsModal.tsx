import React, { useState } from 'react';
import { Download, Save, Trash2, X } from 'lucide-react';
import {
  GraphicsQuality,
  KeyBindings,
  SaveSlotData,
  SettingsState,
} from '../game/types';
import { DISTRICT_MAP } from '../data/worldData';

interface PauseSettingsModalProps {
  mode: 'pause' | 'title_settings';
  settings: SettingsState;
  saveSlots: SaveSlotData[];
  onUpdateSettings: (next: SettingsState) => void;
  onManualSave: (slotId: string, label: string) => void;
  onLoadSave: (slot: SaveSlotData) => void;
  onDeleteSave: (slotId: string) => void;
  onResume: () => void;
  onReturnToTitle: () => void;
}

type ModalTab = 'menu' | 'saves' | 'graphics' | 'audio' | 'controls';

export const PauseSettingsModal: React.FC<PauseSettingsModalProps> = ({
  mode,
  settings,
  saveSlots,
  onUpdateSettings,
  onManualSave,
  onLoadSave,
  onDeleteSave,
  onResume,
  onReturnToTitle,
}) => {
  const [tab, setTab] = useState<ModalTab>(mode === 'title_settings' ? 'graphics' : 'menu');
  const [rebindingKey, setRebindingKey] = useState<keyof KeyBindings | null>(null);

  const manualSlotIds = ['slot_1', 'slot_2', 'slot_3'];

  const handleRebind = (keyName: keyof KeyBindings) => {
    setRebindingKey(keyName);
    const handler = (e: KeyboardEvent) => {
      e.preventDefault();
      window.removeEventListener('keydown', handler);
      setRebindingKey(null);
      if (e.code === 'Escape') return;
      onUpdateSettings({
        ...settings,
        keyBindings: {
          ...settings.keyBindings,
          [keyName]: e.code,
        },
      });
    };
    window.addEventListener('keydown', handler);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#07090E]/85"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'pause' ? 'Game Paused' : 'Settings'}
    >
      <div className="w-full max-w-3xl hud-panel flex flex-col max-h-[82vh] overflow-hidden">
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 flex-wrap">
            <h2 className="font-display text-lg font-semibold uppercase tracking-wider text-[#F8FAFC]">
              {mode === 'pause' ? 'Paused' : 'Settings'}
            </h2>
            <div className="flex items-center gap-1" role="tablist">
              {mode === 'pause' && (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'menu'}
                    onClick={() => setTab('menu')}
                    className={`px-3 py-1.5 text-xs font-display uppercase tracking-wider cursor-pointer ${
                      tab === 'menu' ? 'bg-[#38BDF8] text-[#070A0F] font-semibold' : 'text-[#9AA7B8] hover:text-white'
                    }`}
                  >
                    Menu
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'saves'}
                    onClick={() => setTab('saves')}
                    className={`px-3 py-1.5 text-xs font-display uppercase tracking-wider cursor-pointer ${
                      tab === 'saves' ? 'bg-[#38BDF8] text-[#070A0F] font-semibold' : 'text-[#9AA7B8] hover:text-white'
                    }`}
                  >
                    Save / Load
                  </button>
                </>
              )}
              {(
                [
                  ['graphics', 'Graphics'],
                  ['audio', 'Audio'],
                  ['controls', 'Controls & Access'],
                ] as [ModalTab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`px-3 py-1.5 text-xs font-display uppercase tracking-wider cursor-pointer ${
                    tab === id ? 'bg-[#38BDF8] text-[#070A0F] font-semibold' : 'text-[#9AA7B8] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Menu"
            onClick={onResume}
            className="p-2 text-[#9AA7B8] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab content */}
        <div className="p-6 overflow-y-auto space-y-5">
          {tab === 'menu' && mode === 'pause' && (
            <div className="flex flex-col gap-3 max-w-sm mx-auto py-4">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-3 px-5 bg-[#38BDF8] text-[#070A0F] font-display font-semibold text-sm uppercase tracking-wider hover:bg-[#7DD3FC] cursor-pointer"
              >
                Resume Game
              </button>
              <button
                type="button"
                onClick={() => setTab('saves')}
                className="w-full py-3 px-5 bg-[#151B28] text-[#E8EDF5] border border-white/14 font-display text-sm uppercase tracking-wider hover:border-[#38BDF8] cursor-pointer"
              >
                Save / Load Game
              </button>
              <button
                type="button"
                onClick={() => setTab('graphics')}
                className="w-full py-3 px-5 bg-[#151B28] text-[#E8EDF5] border border-white/14 font-display text-sm uppercase tracking-wider hover:border-[#38BDF8] cursor-pointer"
              >
                Graphics, Audio & Controls
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="w-full py-3 px-5 bg-[#121620] text-[#9AA7B8] border border-white/10 font-display text-sm uppercase tracking-wider hover:text-white hover:border-white/30 cursor-pointer"
              >
                Return to Title
              </button>
            </div>
          )}

          {tab === 'saves' && (
            <div className="space-y-4">
              <p className="text-xs text-[#9AA7B8]">
                Saves are stored reliably in your browser’s IndexedDB database and persist across page reloads.
              </p>

              {/* Autosave row */}
              {(() => {
                const auto = saveSlots.find((s) => s.slotId === 'autosave');
                return (
                  <div className="p-4 border border-white/12 bg-[#111724] flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-[#38BDF8]">Autosave Checkpoint</div>
                      {auto ? (
                        <div className="text-xs text-[#9AA7B8] mt-0.5 font-mono-num">
                          {DISTRICT_MAP[auto.district]?.name} · {auto.activeMissionTitle} ·{' '}
                          {new Date(auto.savedAt).toLocaleTimeString()}
                        </div>
                      ) : (
                        <div className="text-xs text-[#64748B] mt-0.5">No autosave yet</div>
                      )}
                    </div>
                    {auto && (
                      <button
                        type="button"
                        onClick={() => onLoadSave(auto)}
                        className="px-4 py-2 text-xs font-display uppercase tracking-wider bg-[#1D283B] text-[#E8EDF5] hover:bg-[#38BDF8] hover:text-[#070A0F] flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Load
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* 3 Manual Save Slots */}
              {manualSlotIds.map((slotId, i) => {
                const existing = saveSlots.find((s) => s.slotId === slotId);
                return (
                  <div
                    key={slotId}
                    className="p-4 border border-white/10 bg-[#101520] flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-sm font-medium text-[#F8FAFC]">
                        Manual Slot 0{i + 1}
                      </div>
                      {existing ? (
                        <div className="text-xs text-[#9AA7B8] mt-0.5 font-mono-num">
                          {DISTRICT_MAP[existing.district]?.name} · {existing.activeMissionTitle} ·{' '}
                          {new Date(existing.savedAt).toLocaleString()}
                        </div>
                      ) : (
                        <div className="text-xs text-[#64748B] mt-0.5">Empty Slot</div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onManualSave(slotId, `Manual Slot 0${i + 1}`)}
                        className="px-3.5 py-2 text-xs font-display uppercase tracking-wider bg-[#38BDF8] text-[#070A0F] font-semibold hover:bg-[#7DD3FC] flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" /> Save
                      </button>
                      {existing && (
                        <>
                          <button
                            type="button"
                            onClick={() => onLoadSave(existing)}
                            className="px-3.5 py-2 text-xs font-display uppercase tracking-wider bg-[#1A2233] text-[#E8EDF5] hover:text-[#38BDF8] cursor-pointer"
                          >
                            Load
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete Manual Slot 0${i + 1}`}
                            onClick={() => onDeleteSave(slotId)}
                            className="p-2 text-[#9AA7B8] hover:text-[#EF4444] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'graphics' && (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-display uppercase tracking-wider text-[#9AA7B8] mb-2">
                  Graphics Quality Preset
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          graphics: {
                            ...settings.graphics,
                            quality: q,
                            shadows: q !== 'low',
                          },
                        })
                      }
                      className={`py-2.5 text-xs font-display uppercase tracking-wider border cursor-pointer ${
                        settings.graphics.quality === q
                          ? 'bg-[#38BDF8] text-[#070A0F] border-[#38BDF8] font-semibold'
                          : 'bg-[#131824] text-[#CBD5E1] border-white/12 hover:border-white/30'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="res-scale" className="text-[#E2E8F0]">
                    Render Resolution Scale
                  </label>
                  <span className="font-mono-num text-[#38BDF8]">
                    {Math.round(settings.graphics.resolutionScale * 100)}%
                  </span>
                </div>
                <input
                  id="res-scale"
                  type="range"
                  min={0.6}
                  max={1.25}
                  step={0.05}
                  value={settings.graphics.resolutionScale}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      graphics: {
                        ...settings.graphics,
                        resolutionScale: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-[#38BDF8]"
                />
              </div>

              <label className="flex items-center justify-between p-3.5 border border-white/10 bg-[#101520] cursor-pointer">
                <span className="text-sm text-[#E2E8F0]">Real-Time Dynamic Shadows</span>
                <input
                  type="checkbox"
                  checked={settings.graphics.shadows}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      graphics: { ...settings.graphics, shadows: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-[#38BDF8]"
                />
              </label>
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-4">
              {(
                [
                  ['music', 'Music Volume'],
                  ['effects', 'Sound Effects'],
                  ['ambient', 'City & Weather Ambience'],
                  ['dialogue', 'Dialogue & Discovery Cues'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <label htmlFor={`audio-${field}`} className="text-[#E2E8F0]">
                      {label}
                    </label>
                    <span className="font-mono-num text-[#38BDF8]">
                      {Math.round(settings.audio[field] * 100)}%
                    </span>
                  </div>
                  <input
                    id={`audio-${field}`}
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.audio[field]}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        audio: { ...settings.audio, [field]: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-[#38BDF8]"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="flex items-center justify-between p-3 border border-white/10 bg-[#101520] cursor-pointer">
                  <span className="text-xs text-[#E2E8F0]">High-Contrast HUD Panels</span>
                  <input
                    type="checkbox"
                    checked={settings.accessibility.highContrastHud}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        accessibility: {
                          ...settings.accessibility,
                          highContrastHud: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 accent-[#38BDF8]"
                  />
                </label>

                <label className="flex items-center justify-between p-3 border border-white/10 bg-[#101520] cursor-pointer">
                  <span className="text-xs text-[#E2E8F0]">Reduced Camera Shake</span>
                  <input
                    type="checkbox"
                    checked={settings.accessibility.reducedMotion}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        accessibility: {
                          ...settings.accessibility,
                          reducedMotion: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 accent-[#38BDF8]"
                  />
                </label>

                <label className="flex items-center justify-between p-3 border border-white/10 bg-[#101520] cursor-pointer">
                  <span className="text-xs text-[#E2E8F0]">On-Screen Touch Controls</span>
                  <input
                    type="checkbox"
                    checked={settings.accessibility.mobileControls}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        accessibility: {
                          ...settings.accessibility,
                          mobileControls: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 accent-[#38BDF8]"
                  />
                </label>

                <label className="flex items-center justify-between p-3 border border-white/10 bg-[#101520] cursor-pointer">
                  <span className="text-xs text-[#E2E8F0]">Invert Camera Y-Axis</span>
                  <input
                    type="checkbox"
                    checked={settings.accessibility.invertY}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        accessibility: {
                          ...settings.accessibility,
                          invertY: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 accent-[#38BDF8]"
                  />
                </label>
              </div>

              <div>
                <div className="text-xs font-display uppercase tracking-wider text-[#9AA7B8] mb-2">
                  Remappable Controls (Click any key to rebind)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(Object.keys(settings.keyBindings) as (keyof KeyBindings)[]).map((action) => (
                    <button
                      key={action}
                      type="button"
                      onClick={() => handleRebind(action)}
                      className="px-3 py-2 bg-[#111622] border border-white/10 hover:border-[#38BDF8] flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="capitalize text-[#CBD5E1]">{action}</span>
                      <span className="font-mono-num text-[#38BDF8]">
                        {rebindingKey === action ? 'Press key...' : settings.keyBindings[action]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
