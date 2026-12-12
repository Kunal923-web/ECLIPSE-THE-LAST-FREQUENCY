import React from 'react';
import { X } from 'lucide-react';
import { DialogueChoice, DialogueNode, WorldProgressState } from '../game/types';
import { FACTION_INFO } from '../data/narrativeData';

interface DialogueModalProps {
  node: DialogueNode;
  progress: WorldProgressState;
  onSelectChoice: (choice: DialogueChoice) => void;
  onClose: () => void;
}

export const DialogueModal: React.FC<DialogueModalProps> = ({
  node,
  progress,
  onSelectChoice,
  onClose,
}) => {
  const faction = node.faction ? FACTION_INFO[node.faction] : null;
  const availableChoices = node.choices.filter((c) => {
    if (c.requiresFlag && !progress.worldFlags.includes(c.requiresFlag)) return false;
    if (c.requiresClueId && !progress.foundClues.includes(c.requiresClueId)) return false;
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center pb-10 px-6 bg-[#07090E]/65"
      role="dialog"
      aria-modal="true"
      aria-label={`Dialogue with ${node.speaker}`}
    >
      <div className="w-full max-w-3xl hud-panel p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F8FAFC] tracking-wide">
              {node.speaker}
            </h2>
            <div className="mt-1 flex items-center gap-2 text-xs text-[#9AA7B8]">
              <span>{node.role}</span>
              {faction && (
                <>
                  <span aria-hidden="true">·</span>
                  <span style={{ color: faction.color }}>{faction.name}</span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Dialogue"
            onClick={onClose}
            className="p-2 text-[#9AA7B8] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="py-5 text-[15px] leading-relaxed text-[#E8EDF5] max-w-[68ch]">
          {node.text}
        </p>

        <div className="flex flex-col gap-2.5">
          {availableChoices.map((choice, idx) => (
            <button
              key={choice.id}
              type="button"
              onClick={() => onSelectChoice(choice)}
              className="w-full text-left px-4 py-3 bg-[#151B28] border border-white/12 hover:border-[#38BDF8] hover:bg-[#1A2334] transition-colors flex items-start gap-3 cursor-pointer"
            >
              <span className="font-mono-num text-xs text-[#38BDF8] mt-0.5 shrink-0">
                0{idx + 1}
              </span>
              <span className="text-sm text-[#F1F5F9] leading-snug">{choice.text}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
