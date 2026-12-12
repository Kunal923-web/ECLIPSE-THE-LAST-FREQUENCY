import React, { useState } from 'react';
import { CheckCircle2, Radio, X } from 'lucide-react';
import { PuzzleConfig } from '../game/types';
import { evaluateFrequencyPuzzle } from '../game/logic/simulation';

interface PuzzleModalProps {
  puzzle: PuzzleConfig;
  onSolved: (puzzle: PuzzleConfig) => void;
  onClose: () => void;
}

function buildWavePath(amp: number, freq: number, phase: number): string {
  const pts: string[] = [];
  const normAmp = 14 + (amp / 100) * 38;
  const normFreq = 0.015 + (freq / 100) * 0.055;
  const normPhase = (phase / 100) * Math.PI * 2;
  for (let x = 0; x <= 460; x += 6) {
    const y = 70 + Math.sin(x * normFreq + normPhase) * normAmp;
    pts.push(`${x === 0 ? 'M' : 'L'} ${x} ${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

export const PuzzleModal: React.FC<PuzzleModalProps> = ({ puzzle, onSolved, onClose }) => {
  const [bands, setBands] = useState<[number, number, number]>([50, 50, 50]);
  const evaluation = evaluateFrequencyPuzzle(bands, puzzle);

  const updateBand = (index: 0 | 1 | 2, value: number) => {
    setBands((prev) => {
      const next: [number, number, number] = [...prev] as [number, number, number];
      next[index] = value;
      return next;
    });
  };

  const labels = ['Carrier Frequency (Hz)', 'Harmonic Amplitude (dB)', 'Phase Alignment (deg)'];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#07090E]/86"
      role="dialog"
      aria-modal="true"
      aria-label={puzzle.title}
    >
      <div className="w-full max-w-xl hud-panel p-6">
        <div className="flex items-start justify-between pb-4 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-xs font-display uppercase tracking-wider text-[#38BDF8]">
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{puzzle.subtitle}</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-[#F8FAFC] mt-1">
              {puzzle.title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Calibration Console"
            onClick={onClose}
            className="p-2 text-[#9AA7B8] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#CBD5E1] leading-relaxed mt-4 mb-4">{puzzle.description}</p>

        {/* Live Dual-Waveform Oscilloscope */}
        <div className="bg-[#090C12] border border-white/12 p-4 mb-5">
          <div className="flex items-center justify-between text-[11px] font-mono-num text-[#9AA7B8] mb-2">
            <span>Target Signature (Dashed) vs Active Output (Cyan)</span>
            <span className={evaluation.solved ? 'text-[#10B981]' : 'text-[#38BDF8]'}>
              Match {evaluation.accuracy}%
            </span>
          </div>
          <svg viewBox="0 0 460 140" className="w-full h-32">
            <line x1="0" y1="70" x2="460" y2="70" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
            <path
              d={buildWavePath(
                puzzle.targetBands[1],
                puzzle.targetBands[0],
                puzzle.targetBands[2]
              )}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2"
              strokeDasharray="6 5"
              opacity="0.85"
            />
            <path
              d={buildWavePath(bands[1], bands[0], bands[2])}
              fill="none"
              stroke={evaluation.solved ? '#10B981' : '#38BDF8'}
              strokeWidth="2.5"
            />
          </svg>
        </div>

        {/* Harmonic Band Sliders */}
        <div className="space-y-4 mb-6">
          {([0, 1, 2] as const).map((idx) => {
            const locked = evaluation.bandMatches[idx];
            return (
              <div key={idx}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor={`band-${idx}`} className="text-[#E2E8F0] font-medium">
                    {labels[idx]}
                  </label>
                  <span className={`font-mono-num ${locked ? 'text-[#10B981]' : 'text-[#9AA7B8]'}`}>
                    {bands[idx]} {locked ? '· Locked' : ''}
                  </span>
                </div>
                <input
                  id={`band-${idx}`}
                  type="range"
                  min={0}
                  max={100}
                  value={bands[idx]}
                  onChange={(e) => updateBand(idx, Number(e.target.value))}
                  className="w-full accent-[#38BDF8] cursor-pointer"
                />
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-display uppercase tracking-wider text-[#CBD5E1] bg-[#161C28] border border-white/12 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!evaluation.solved}
            onClick={() => onSolved(puzzle)}
            className={`px-5 py-2.5 text-xs font-display uppercase tracking-wider flex items-center gap-2 transition-colors ${
              evaluation.solved
                ? 'bg-[#10B981] text-[#05100B] font-semibold hover:bg-[#34D399] cursor-pointer'
                : 'bg-[#1A2130] text-[#64748B] cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            Lock Harmonic Frequency
          </button>
        </div>
      </div>
    </div>
  );
};
