import React from 'react';
import { RotateCcw, Compass } from 'lucide-react';
import { EndingType, WorldProgressState } from '../game/types';
import { ENDING_DETAILS } from '../data/narrativeData';
import { WORLD_SECRETS } from '../data/worldData';

interface EndingModalProps {
  outcome: 'victory' | 'defeat';
  endingType: EndingType | null;
  progress: WorldProgressState;
  onContinueExploring: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
}

export const EndingModal: React.FC<EndingModalProps> = ({
  outcome,
  endingType,
  progress,
  onContinueExploring,
  onRestart,
  onReturnToTitle,
}) => {
  const details = endingType ? ENDING_DETAILS[endingType] : null;
  const mins = Math.floor(progress.playTimeSeconds / 60);
  const secs = progress.playTimeSeconds % 60;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#06080D]/90"
      role="dialog"
      aria-modal="true"
      aria-label={outcome === 'victory' ? 'Chapter Complete' : 'Neural Desynchronization'}
    >
      <div className="w-full max-w-2xl hud-panel p-8">
        {outcome === 'victory' && details ? (
          <>
            <div className="text-xs font-display uppercase tracking-[0.22em] text-[#38BDF8] mb-2">
              Chapter 01 Complete · {details.factionLabel}
            </div>
            <h2 className="font-display text-3xl font-bold text-[#F8FAFC] tracking-wide">
              {details.title}
            </h2>
            <div className="text-sm text-[#9AA7B8] mt-1">{details.subtitle}</div>

            <p className="mt-5 text-sm leading-relaxed text-[#E2E8F0]">{details.epilogue}</p>

            <div className="mt-4 p-4 bg-[#111826] border border-white/10 text-xs text-[#CBD5E1]">
              <span className="text-[#38BDF8] font-medium">World Consequence: </span>
              {details.worldImpact}
            </div>

            {/* Mastery Metrics */}
            <div className="grid grid-cols-3 gap-3 mt-6">
              <div className="p-3.5 bg-[#0E131D] border border-white/10">
                <div className="text-[11px] text-[#9AA7B8] uppercase">Elapsed Time</div>
                <div className="font-mono-num text-lg font-semibold text-[#F8FAFC] mt-0.5">
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </div>
              </div>
              <div className="p-3.5 bg-[#0E131D] border border-white/10">
                <div className="text-[11px] text-[#9AA7B8] uppercase">Secrets Found</div>
                <div className="font-mono-num text-lg font-semibold text-[#38BDF8] mt-0.5">
                  {progress.discoveredSecrets.length} / {WORLD_SECRETS.length}
                </div>
              </div>
              <div className="p-3.5 bg-[#0E131D] border border-white/10">
                <div className="text-[11px] text-[#9AA7B8] uppercase">Districts Mapped</div>
                <div className="font-mono-num text-lg font-semibold text-[#10B981] mt-0.5">
                  {progress.discoveredDistricts.length} / 7
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onContinueExploring}
                className="px-5 py-3 bg-[#38BDF8] text-[#070A0F] font-display font-semibold text-xs uppercase tracking-wider flex items-center gap-2 hover:bg-[#7DD3FC] cursor-pointer"
              >
                <Compass className="w-4 h-4" /> Continue Exploring Vantara
              </button>
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="px-5 py-3 bg-[#151C2B] text-[#E8EDF5] border border-white/14 font-display text-xs uppercase tracking-wider flex items-center gap-2 hover:border-[#38BDF8] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> New Iteration
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="px-4 py-3 text-xs font-display uppercase tracking-wider text-[#9AA7B8] hover:text-white cursor-pointer"
              >
                Title Screen
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-xs font-display uppercase tracking-[0.22em] text-[#EF4444] mb-2">
              Iteration 18 Interrupted
            </div>
            <h2 className="font-display text-3xl font-bold text-[#F8FAFC] tracking-wide">
              NEURAL DESYNCHRONIZATION
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#CBD5E1]">
              Directorate suppression units overwhelmed your cortical stabilizer. Your memory buffer
              is rolling back to the last safe synchronization point.
            </p>

            <div className="grid grid-cols-3 gap-3 mt-6">
              <div className="p-3.5 bg-[#0E131D] border border-white/10">
                <div className="text-[11px] text-[#9AA7B8] uppercase">Districts Mapped</div>
                <div className="font-mono-num text-lg font-semibold text-[#F8FAFC] mt-0.5">
                  {progress.discoveredDistricts.length} / 7
                </div>
              </div>
              <div className="p-3.5 bg-[#0E131D] border border-white/10">
                <div className="text-[11px] text-[#9AA7B8] uppercase">Clues Secured</div>
                <div className="font-mono-num text-lg font-semibold text-[#38BDF8] mt-0.5">
                  {progress.foundClues.length} / 5
                </div>
              </div>
              <div className="p-3.5 bg-[#0E131D] border border-white/10">
                <div className="text-[11px] text-[#9AA7B8] uppercase">Units Disrupted</div>
                <div className="font-mono-num text-lg font-semibold text-[#F59E0B] mt-0.5">
                  {progress.enemiesDisrupted}
                </div>
              </div>
            </div>

            <div className="mt-7 flex items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="px-6 py-3 bg-[#38BDF8] text-[#070A0F] font-display font-semibold text-xs uppercase tracking-wider flex items-center gap-2 hover:bg-[#7DD3FC] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Try Again
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="px-4 py-3 text-xs font-display uppercase tracking-wider text-[#9AA7B8] hover:text-white cursor-pointer"
              >
                Title Screen
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
