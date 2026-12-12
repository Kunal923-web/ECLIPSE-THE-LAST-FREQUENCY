import React, { useEffect, useState } from 'react';
import { FastForward } from 'lucide-react';
import { CINEMATIC_BEATS } from '../data/narrativeData';

interface CinematicOverlayProps {
  onSkip: () => void;
}

export const CinematicOverlay: React.FC<CinematicOverlayProps> = ({ onSkip }) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => {
      setElapsed((performance.now() - start) / 1000);
    }, 100);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter') {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [onSkip]);

  const beat =
    CINEMATIC_BEATS.find((b) => elapsed >= b.timeStart && elapsed < b.timeEnd) ??
    CINEMATIC_BEATS[CINEMATIC_BEATS.length - 1];

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none">
      {/* Upper cinema letterbox bar */}
      <div className="h-[11vh] min-h-[68px] bg-[#06080C] border-b border-white/10 px-8 flex items-center justify-between pointer-events-auto">
        <span className="font-display text-xs tracking-[0.25em] text-[#9AA7B8]">
          PROLOGUE · THE ECLIPSE
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onSkip();
          }}
          className="flex items-center gap-2 px-4 py-2 text-xs font-display tracking-wider uppercase text-[#E8EDF5] bg-[#141925] border border-white/15 hover:border-[#38BDF8] hover:text-white transition-colors cursor-pointer"
        >
          <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
          Skip Intro
        </button>
      </div>

      {/* Lower cinema letterbox bar with timed narrative captions */}
      <div className="min-h-[14vh] bg-[#06080C] border-t border-white/10 px-8 py-5 flex flex-col items-center justify-center text-center">
        <p className="font-display text-xs tracking-[0.22em] text-[#38BDF8] mb-2">
          {beat.heading}
        </p>
        <p className="max-w-2xl text-base leading-relaxed text-[#E8EDF5]">
          {beat.caption}
        </p>
      </div>
    </div>
  );
};
