import React, { useState } from 'react';
import { Check, Link2, Shield, Sparkles, X } from 'lucide-react';
import {
  FactionId,
  InventoryItem,
  OutfitId,
  WorldProgressState,
} from '../game/types';
import {
  FACTION_INFO,
  INITIAL_CLUES,
  INITIAL_MEMORIES,
  NPCS,
} from '../data/narrativeData';
import { DISTRICT_MAP, OUTFIT_CATALOG, WORLD_SECRETS } from '../data/worldData';
import { deriveMissionsFromProgress } from '../game/logic/simulation';

interface JournalModalProps {
  progress: WorldProgressState;
  onClose: () => void;
  onAttemptClueLink: (clueA: string, clueB: string) => { ok: boolean; message: string };
  onTrackMission: (missionId: string) => void;
  onUseItem: (item: InventoryItem) => void;
  onSelectOutfit: (outfit: OutfitId) => void;
}

type TabId = 'investigation' | 'missions' | 'inventory' | 'world';

export const JournalModal: React.FC<JournalModalProps> = ({
  progress,
  onClose,
  onAttemptClueLink,
  onTrackMission,
  onUseItem,
  onSelectOutfit,
}) => {
  const [tab, setTab] = useState<TabId>('investigation');
  const [selectedClues, setSelectedClues] = useState<string[]>([]);
  const [linkFeedback, setLinkFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [missionFilter, setMissionFilter] = useState<'main' | 'side'>('main');

  const missions = deriveMissionsFromProgress(progress);
  const filteredMissions = missions.filter((m) => m.type === missionFilter);

  const clues = INITIAL_CLUES.map((c) => ({
    ...c,
    found: progress.foundClues.includes(c.id),
  }));
  const memories = INITIAL_MEMORIES.map((m) => ({
    ...m,
    unlocked: progress.unlockedMemories.includes(m.id),
  }));

  const toggleClue = (id: string) => {
    setLinkFeedback(null);
    setSelectedClues((prev) => {
      if (prev.includes(id)) return prev.filter((c) => c !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleLink = () => {
    if (selectedClues.length !== 2) return;
    const res = onAttemptClueLink(selectedClues[0], selectedClues[1]);
    setLinkFeedback(res);
    if (res.ok) setSelectedClues([]);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#07090E]/82"
      role="dialog"
      aria-modal="true"
      aria-label="Investigation Journal and Inventory"
    >
      <div className="w-full max-w-5xl h-[82vh] max-h-[760px] hud-panel flex flex-col overflow-hidden">
        {/* Header & Tabs */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <h2 className="font-display text-lg font-semibold tracking-wider text-[#F8FAFC] uppercase whitespace-nowrap">
              Field Dossier
            </h2>
            <nav className="flex items-center gap-1" role="tablist" aria-label="Dossier Sections">
              {(
                [
                  ['investigation', 'Investigation'],
                  ['missions', 'Missions'],
                  ['inventory', 'Inventory & Outfits'],
                  ['world', 'Factions & World'],
                ] as [TabId, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`px-3.5 py-2 text-xs font-display tracking-wider uppercase transition-colors whitespace-nowrap cursor-pointer ${
                    tab === id
                      ? 'bg-[#38BDF8] text-[#070A0F] font-semibold'
                      : 'text-[#9AA7B8] hover:text-white bg-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>
          <button
            type="button"
            aria-label="Close Journal"
            onClick={onClose}
            className="p-2 text-[#9AA7B8] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'investigation' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm uppercase tracking-wider text-[#9AA7B8]">
                    Collected Evidence ({clues.filter((c) => c.found).length} / {clues.length})
                  </h3>
                  <button
                    type="button"
                    disabled={selectedClues.length !== 2}
                    onClick={handleLink}
                    className={`px-4 py-2 text-xs font-display uppercase tracking-wider flex items-center gap-2 transition-colors ${
                      selectedClues.length === 2
                        ? 'bg-[#38BDF8] text-[#070A0F] font-semibold hover:bg-[#7DD3FC] cursor-pointer'
                        : 'bg-[#19202E] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Cross-Reference Selected ({selectedClues.length}/2)
                  </button>
                </div>

                {linkFeedback && (
                  <div
                    className={`px-4 py-2.5 text-xs border ${
                      linkFeedback.ok
                        ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#A7F3D0]'
                        : 'border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#FDE68A]'
                    }`}
                  >
                    {linkFeedback.message}
                  </div>
                )}

                <div className="space-y-2.5">
                  {clues.map((clue) => {
                    const selected = selectedClues.includes(clue.id);
                    if (!clue.found) {
                      return (
                        <div
                          key={clue.id}
                          className="p-4 border border-white/8 bg-[#0E121A] text-xs text-[#64748B]"
                        >
                          Undiscovered Evidence · Investigate {DISTRICT_MAP[clue.district]?.name}
                        </div>
                      );
                    }
                    return (
                      <button
                        key={clue.id}
                        type="button"
                        onClick={() => toggleClue(clue.id)}
                        className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#38BDF8] bg-[#162234]'
                            : 'border-white/12 bg-[#121722] hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-medium text-sm text-[#F8FAFC]">{clue.title}</span>
                          <span className="text-[11px] text-[#9AA7B8] capitalize">
                            {clue.category} · {DISTRICT_MAP[clue.district]?.name}
                          </span>
                        </div>
                        <p className="text-xs text-[#CBD5E1] leading-relaxed">{clue.detail}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3">
                <h3 className="font-display text-sm uppercase tracking-wider text-[#9AA7B8]">
                  Memory Reconstructions ({memories.filter((m) => m.unlocked).length} / {memories.length})
                </h3>
                <div className="space-y-3">
                  {memories.map((mem) => (
                    <div
                      key={mem.id}
                      className={`p-4 border ${
                        mem.unlocked
                          ? 'border-[#38BDF8]/45 bg-[#121D2E]'
                          : 'border-white/10 bg-[#0E121A]'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-medium text-[#F8FAFC] mb-1.5">
                        <Sparkles className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                        <span>{mem.title}</span>
                      </div>
                      {mem.unlocked ? (
                        <p className="text-xs leading-relaxed text-[#E2E8F0]">{mem.revelation}</p>
                      ) : (
                        <p className="text-xs text-[#64748B]">
                          Link two correlated clues on the left board to reconstruct this memory fragment.
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs text-[#9AA7B8] mb-2">
                    <span>World Secrets Recovered</span>
                    <span className="font-mono-num text-[#38BDF8]">
                      {progress.discoveredSecrets.length} / {WORLD_SECRETS.length}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#1B2230]">
                    <div
                      className="h-full bg-[#38BDF8]"
                      style={{
                        width: `${(progress.discoveredSecrets.length / WORLD_SECRETS.length) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'missions' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMissionFilter('main')}
                    className={`px-3.5 py-1.5 text-xs font-display uppercase tracking-wider cursor-pointer ${
                      missionFilter === 'main'
                        ? 'bg-[#38BDF8] text-[#070A0F] font-semibold'
                        : 'bg-[#141A26] text-[#9AA7B8]'
                    }`}
                  >
                    Main Story (12)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMissionFilter('side')}
                    className={`px-3.5 py-1.5 text-xs font-display uppercase tracking-wider cursor-pointer ${
                      missionFilter === 'side'
                        ? 'bg-[#38BDF8] text-[#070A0F] font-semibold'
                        : 'bg-[#141A26] text-[#9AA7B8]'
                    }`}
                  >
                    Optional Side Missions (15)
                  </button>
                </div>
                <span className="text-xs text-[#9AA7B8]">
                  Chapter 1 Vertical Slice active across all 7 Vantara districts
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredMissions.map((m) => {
                  const isActive = progress.activeMissionId === m.id;
                  return (
                    <div
                      key={m.id}
                      className={`p-4 border ${
                        isActive
                          ? 'border-[#38BDF8] bg-[#131E30]'
                          : m.status === 'completed'
                          ? 'border-[#10B981]/35 bg-[#0F1818]'
                          : 'border-white/10 bg-[#10141E]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-1.5">
                        <div>
                          <h4 className="text-sm font-semibold text-[#F8FAFC]">{m.title}</h4>
                          <div className="text-[11px] text-[#9AA7B8] mt-0.5">
                            Chapter {m.chapter} ·{' '}
                            <span className="capitalize">{m.status}</span>
                            {m.faction ? ` · ${FACTION_INFO[m.faction].name}` : ''}
                          </div>
                        </div>
                        {m.playableInVerticalSlice && m.status !== 'completed' && !isActive && (
                          <button
                            type="button"
                            onClick={() => onTrackMission(m.id)}
                            className="px-3 py-1 text-[11px] font-display uppercase tracking-wider bg-[#1D2739] text-[#38BDF8] hover:bg-[#38BDF8] hover:text-[#070A0F] transition-colors cursor-pointer shrink-0"
                          >
                            Track
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed mb-2.5">{m.summary}</p>
                      <ul className="space-y-1 text-xs">
                        {m.objectives.map((o) => (
                          <li
                            key={o.id}
                            className={`flex items-center gap-2 ${
                              o.completed ? 'text-[#10B981] line-through' : 'text-[#E2E8F0]'
                            }`}
                          >
                            <Check
                              className={`w-3.5 h-3.5 shrink-0 ${
                                o.completed ? 'opacity-100' : 'opacity-25'
                              }`}
                              aria-hidden="true"
                            />
                            <span>{o.label}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-3">
                <h3 className="font-display text-sm uppercase tracking-wider text-[#9AA7B8]">
                  Equipment & Consumables
                </h3>
                <div className="space-y-2.5">
                  {progress.inventory.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 border border-white/10 bg-[#121722] flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-[#F8FAFC]">{item.name}</span>
                          <span className="font-mono-num text-xs text-[#38BDF8]">
                            x{item.quantity}
                          </span>
                        </div>
                        <p className="text-xs text-[#9AA7B8] mt-1">{item.description}</p>
                      </div>
                      {item.usable && item.quantity > 0 && (
                        <button
                          type="button"
                          onClick={() => onUseItem(item)}
                          className="px-4 py-2 text-xs font-display uppercase tracking-wider bg-[#38BDF8] text-[#070A0F] font-semibold hover:bg-[#7DD3FC] transition-colors shrink-0 cursor-pointer"
                        >
                          Use
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3">
                <h3 className="font-display text-sm uppercase tracking-wider text-[#9AA7B8]">
                  Protagonist Field Outfits
                </h3>
                <div className="space-y-2.5">
                  {OUTFIT_CATALOG.map((outfit) => {
                    const equipped = progress.outfit === outfit.id;
                    return (
                      <button
                        key={outfit.id}
                        type="button"
                        onClick={() => onSelectOutfit(outfit.id)}
                        className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                          equipped
                            ? 'border-[#38BDF8] bg-[#142032]'
                            : 'border-white/10 bg-[#111621] hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-semibold text-[#F8FAFC]">
                            {outfit.name}
                          </span>
                          <span className="text-[11px] font-display uppercase tracking-wider text-[#38BDF8]">
                            {equipped ? 'Equipped' : 'Equip'}
                          </span>
                        </div>
                        <p className="text-xs text-[#9AA7B8]">{outfit.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'world' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-sm uppercase tracking-wider text-[#9AA7B8] mb-3">
                  Vantara Faction Standings
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(Object.keys(FACTION_INFO) as FactionId[]).map((fid) => {
                    const info = FACTION_INFO[fid];
                    const score = progress.factionStanding[fid] ?? 0;
                    return (
                      <div key={fid} className="p-4 border border-white/10 bg-[#121722]">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                            <Shield className="w-3.5 h-3.5" style={{ color: info.color }} />
                            {info.name}
                          </span>
                          <span className="font-mono-num text-sm" style={{ color: info.color }}>
                            {score > 0 ? `+${score}` : score}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#9AA7B8] italic mb-2">{info.motto}</div>
                        <p className="text-xs text-[#CBD5E1] leading-relaxed">{info.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm uppercase tracking-wider text-[#9AA7B8] mb-3">
                  Key Characters in Vantara City ({NPCS.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {NPCS.map((npc) => (
                    <div key={npc.id} className="p-3.5 border border-white/10 bg-[#101520]">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-[#F8FAFC]">{npc.name}</span>
                        <span className="text-[11px] text-[#9AA7B8]">
                          {DISTRICT_MAP[npc.district]?.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#38BDF8] mt-0.5">{npc.role}</div>
                      <p className="text-xs text-[#9AA7B8] mt-1.5">{npc.bio}</p>
                    </div>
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
