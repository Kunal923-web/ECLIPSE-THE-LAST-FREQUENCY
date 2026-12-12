import React, { useEffect } from 'react';
import { Play, RotateCcw, Sliders } from 'lucide-react';
import { SaveSlotData } from '../game/types';
import { DISTRICT_MAP } from '../data/worldData';

interface TitleScreenProps {
  latestSave: SaveSlotData | null;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  latestSave,
  onNewGame,
  onContinue,
  onOpenSettings,
}) => {
  // Bind Enter and Space in title screen to trigger the primary Start handshake
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        if (
          document.activeElement &&
          ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement.tagName)
        ) {
          return;
        }
        e.preventDefault();
        if (latestSave) {
          onContinue();
        } else {
          onNewGame();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [latestSave, onContinue, onNewGame]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Calm left-third atmospheric contrast scrim over live Vantara City flyover */}
      <div
        className="absolute inset-y-0 left-0 w-full max-w-[560px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(9,11,16,0.92) 0%, rgba(9,11,16,0.74) 58%, rgba(9,11,16,0) 100%)',
        }}
      />

      {/* Top safe margin — quiet location date line */}
      <div className="relative z-10 px-10 pt-9 flex items-center justify-between text-xs tracking-widest text-[#9AA7B8]">
        <span>VANTARA CITY · 2049</span>
        <span>CHAPTER 01 · ITERATION 18</span>
      </div>

      {/* Left-third Title Lockup & Menu Actions (<= 3 actions) */}
      <main className="relative z-10 px-10 max-w-lg pointer-events-auto">
        {/* Bespoke Inline SVG Title Emblem */}
        <div className="mb-8">
          <svg
            viewBox="0 0 420 116"
            className="w-full max-w-[390px] h-auto"
            role="img"
            aria-label="ECLIPSE: The Last Frequency"
          >
            {/* Geometric Eclipse Ring Crest */}
            <circle cx="42" cy="48" r="28" fill="#0B0D12" stroke="#38BDF8" strokeWidth="2.2" />
            <circle cx="50" cy="46" r="22" fill="#090B10" />
            <path
              d="M 14 48 A 28 28 0 0 1 66 34"
              fill="none"
              stroke="#E8EDF5"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <line x1="8" y1="48" x2="78" y2="48" stroke="#38BDF8" strokeOpacity="0.5" strokeWidth="1" />

            {/* Display Wordmark */}
            <text
              x="92"
              y="62"
              fill="#F1F5F9"
              fontFamily="'Chakra Petch', sans-serif"
              fontSize="52"
              fontWeight="700"
              letterSpacing="8"
            >
              ECLIPSE
            </text>
            <line x1="94" y1="76" x2="394" y2="76" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1" />
            <text
              x="94"
              y="98"
              fill="#9AA7B8"
              fontFamily="'Chakra Petch', sans-serif"
              fontSize="15"
              fontWeight="600"
              letterSpacing="5.5"
            >
              THE LAST FREQUENCY
            </text>
          </svg>
        </div>

        <div className="flex flex-col gap-3 max-w-[290px]">
          {latestSave && (
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onContinue();
              }}
              className="group flex items-center justify-between px-5 py-3.5 bg-[#38BDF8] text-[#070A0F] font-display font-semibold text-sm tracking-wider uppercase transition-colors hover:bg-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Continue
              </span>
              <span className="text-[11px] font-mono-num opacity-80">
                {DISTRICT_MAP[latestSave.district]?.name ?? 'Central'}
              </span>
            </button>
          )}

          <button
            type="button"
            data-start={latestSave ? undefined : 'true'}
            onClick={(e) => {
              e.currentTarget.blur();
              onNewGame();
            }}
            className={`group flex items-center justify-between px-5 py-3.5 font-display font-semibold text-sm tracking-wider uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] cursor-pointer ${
              latestSave
                ? 'bg-[#131722] text-[#E8EDF5] border border-[#D2E0F0]/18 hover:border-[#38BDF8]/60 hover:text-white'
                : 'bg-[#38BDF8] text-[#070A0F] hover:bg-[#7DD3FC]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Play className="w-4 h-4" aria-hidden="true" />
              New Game
            </span>
            <span className="text-[11px] font-mono-num opacity-75">Enter</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="flex items-center justify-between px-5 py-3 bg-[#11151E]/90 text-[#CBD5E1] border border-[#D2E0F0]/14 font-display font-medium text-sm tracking-wider uppercase transition-colors hover:border-[#38BDF8]/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Sliders className="w-4 h-4" aria-hidden="true" />
              Settings
            </span>
          </button>
        </div>
      </main>

      {/* Flat, borderless single-line control hint in bottom safe margin */}
      <footer className="relative z-10 px-10 pb-7 text-xs text-[#9AA7B8] hud-stroke">
        WASD Move · Mouse Drag Look · Shift Sprint · Space Jump · C Crouch · E Interact · F Pulse · Tab Journal · M Map · Esc Pause
      </footer>
    </div>
  );
};
