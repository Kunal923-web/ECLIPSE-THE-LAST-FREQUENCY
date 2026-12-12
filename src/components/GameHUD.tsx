import React, { useEffect, useRef } from 'react';
import {
  BookOpen,
  CloudRain,
  Map as MapIcon,
  Pause,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { HudSnapshot, AccessibilitySettings } from '../game/types';
import { DISTRICT_MAP } from '../data/worldData';
import { formatWorldTime } from '../game/logic/simulation';

interface GameHUDProps {
  hud: HudSnapshot;
  accessibility: AccessibilitySettings;
  isMuted: boolean;
  notification: string | null;
  onOpenMap: () => void;
  onOpenJournal: () => void;
  onOpenPause: () => void;
  onToggleMute: () => void;
  onCycleWeather: () => void;
  onInteractClick: () => void;
  onPulseClick: () => void;
  onJumpClick: () => void;
  onMobileMove: (x: number, z: number) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  accessibility,
  isMuted,
  notification,
  onOpenMap,
  onOpenJournal,
  onOpenPause,
  onToggleMute,
  onCycleWeather,
  onInteractClick,
  onPulseClick,
  onJumpClick,
  onMobileMove,
}) => {
  const trailingHpRef = useRef<number>(hud.health);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Smooth trailing damage ghost bar
  useEffect(() => {
    if (hud.health < trailingHpRef.current) {
      const id = window.setTimeout(() => {
        trailingHpRef.current = hud.health;
      }, 360);
      return () => window.clearTimeout(id);
    }
    trailingHpRef.current = hud.health;
  }, [hud.health]);

  // Draw live spatial minimap showing real Vantara City roads, player heading & blips
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 148;
    const half = size / 2;
    const scale = 1.15; // pixels per world meter

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0b0e16';
    ctx.fillRect(0, 0, size, size);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(154, 167, 184, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, 32, 0, Math.PI * 2);
    ctx.arc(half, half, 62, 0, Math.PI * 2);
    ctx.stroke();

    const px = hud.playerPos.x;
    const pz = hud.playerPos.z;

    const toMap = (wx: number, wz: number) => ({
      mx: half + (wx - px) * scale,
      my: half + (wz - pz) * scale,
    });

    // Draw real primary avenues relative to player
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 7;
    // Meridian N-S road (x = 0, z = -103..35)
    const nRoadA = toMap(0, -103);
    const nRoadB = toMap(0, 35);
    ctx.beginPath();
    ctx.moveTo(nRoadA.mx, nRoadA.my);
    ctx.lineTo(nRoadB.mx, nRoadB.my);
    ctx.stroke();

    // East-West Cross Avenue (z = 0, x = -89..89)
    const ewA = toMap(-89, 0);
    const ewB = toMap(89, 0);
    ctx.beginPath();
    ctx.moveTo(ewA.mx, ewA.my);
    ctx.lineTo(ewB.mx, ewB.my);
    ctx.stroke();

    // Industrial road (x = -52, z = -9..77)
    const indA = toMap(-52, -9);
    const indB = toMap(-52, 77);
    ctx.beginPath();
    ctx.moveTo(indA.mx, indA.my);
    ctx.lineTo(indB.mx, indB.my);
    ctx.stroke();

    // Draw entities & markers
    for (const blip of hud.minimapBlips) {
      const { mx, my } = toMap(blip.x, blip.z);
      const dx = mx - half;
      const dy = my - half;
      const dist = Math.hypot(dx, dy);
      const clampedX = dist > half - 8 ? half + (dx / dist) * (half - 8) : mx;
      const clampedY = dist > half - 8 ? half + (dy / dist) * (half - 8) : my;

      if (blip.type === 'objective') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(clampedX, clampedY - 5);
        ctx.lineTo(clampedX + 5, clampedY);
        ctx.lineTo(clampedX, clampedY + 5);
        ctx.lineTo(clampedX - 5, clampedY);
        ctx.closePath();
        ctx.fill();
      } else if (blip.type === 'waypoint') {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(clampedX, clampedY, 4.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (blip.type === 'enemy') {
        ctx.fillStyle = blip.alert ? '#ef4444' : '#f97316';
        ctx.beginPath();
        ctx.arc(clampedX, clampedY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.type === 'npc') {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(clampedX, clampedY, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.type === 'vehicle') {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(clampedX - 3, clampedY - 2, 6, 4);
      }
    }

    // Player heading chevron at center
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-hud.playerYaw);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud.playerPos, hud.playerYaw, hud.minimapBlips]);

  const panelClass = accessibility.highContrastHud ? 'hud-panel-high-contrast' : 'hud-panel';
  const districtInfo = DISTRICT_MAP[hud.district];
  const lowHp = hud.health <= 30;
  const vitalitySockets = 5;
  const hpPerSocket = hud.maxHealth / vitalitySockets;

  const stealthLabel = hud.isHidden
    ? 'Concealed'
    : hud.stealthState === 'detected'
    ? 'Detected'
    : hud.stealthState === 'caution'
    ? 'Caution'
    : hud.isCrouching
    ? 'Stealth'
    : 'Clear';

  const stealthColor =
    hud.stealthState === 'detected'
      ? 'text-[#EF4444]'
      : hud.stealthState === 'caution'
      ? 'text-[#F59E0B]'
      : hud.isHidden
      ? 'text-[#10B981]'
      : 'text-[#9AA7B8]';

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none select-none"
      data-testid="game-hud"
    >
      {/* Low-Vitality Peripheral Vignette */}
      {lowHp && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(239, 68, 68, 0.45)',
          }}
        />
      )}

      {/* TOP-LEFT CLUSTER: District, Time, Weather & Active Objective */}
      <div className="fixed top-5 left-5 max-w-[340px] flex flex-col gap-2">
        <div className={`${panelClass} px-4 py-3`}>
          <div className="flex items-center gap-2 text-[11px] font-mono-num text-[#9AA7B8] mb-1">
            <span className="text-[#38BDF8] font-semibold uppercase tracking-wider">
              {districtInfo?.name ?? 'Vantara City'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatWorldTime(hud.timeOfDay)}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{hud.weather.replace('_', ' ')}</span>
          </div>
          <div className="text-sm font-medium text-[#F1F5F9] leading-snug">
            {hud.activeObjectiveText}
          </div>
          {hud.objectiveDistance !== null && (
            <div className="mt-1 text-xs font-mono-num text-[#38BDF8]">
              Objective bearing {hud.objectiveDistance} m
            </div>
          )}
        </div>
      </div>

      {/* TOP-RIGHT CLUSTER: Utility Icon Buttons + Live Spatial Minimap */}
      <div className="fixed top-5 right-5 flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open World Map"
            title="World Map (M)"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMap();
            }}
            className={`${panelClass} w-10 h-10 flex items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8] hover:border-[#38BDF8]/60 transition-colors cursor-pointer`}
          >
            <MapIcon className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Investigation Journal"
            title="Journal & Inventory (Tab)"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenJournal();
            }}
            className={`${panelClass} w-10 h-10 flex items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8] hover:border-[#38BDF8]/60 transition-colors cursor-pointer`}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Cycle Weather"
            title="Shift Atmosphere"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeather();
            }}
            className={`${panelClass} w-10 h-10 flex items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8] hover:border-[#38BDF8]/60 transition-colors cursor-pointer`}
          >
            <CloudRain className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className={`${panelClass} w-10 h-10 flex items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8] hover:border-[#38BDF8]/60 transition-colors cursor-pointer`}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause Game"
            title="Pause (Esc)"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPause();
            }}
            className={`${panelClass} w-10 h-10 flex items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8] hover:border-[#38BDF8]/60 transition-colors cursor-pointer`}
          >
            <Pause className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Live Spatial Minimap */}
        <div className={`${panelClass} p-1.5 relative`}>
          <canvas
            ref={minimapCanvasRef}
            width={148}
            height={148}
            className="block w-[148px] h-[148px]"
            aria-label="Vantara City Radar Minimap"
          />
          <span className="absolute top-2 left-1/2 -translate-x-1/2 text-[10px] font-mono-num text-[#9AA7B8]">
            N
          </span>
        </div>
      </div>

      {/* BOTTOM-LEFT CLUSTER: Vitality Sockets / Stamina / Pulse OR Vehicle Speedometer */}
      <div className="fixed bottom-5 left-5 flex flex-col gap-2 min-w-[248px]">
        {hud.isDriving && hud.activeVehicle ? (
          <div className={`${panelClass} px-4 py-3`}>
            <div className="flex items-baseline justify-between mb-1.5">
              <span className="text-[11px] font-display uppercase tracking-wider text-[#9AA7B8]">
                {hud.activeVehicle.name}
              </span>
              <span className="font-mono-num text-xs text-[#9AA7B8]">
                Hull {hud.activeVehicle.hull}%
              </span>
            </div>
            <div className="flex items-baseline gap-2 mb-2">
              <span className="font-display font-bold text-3xl leading-none font-mono-num text-[#F8FAFC]">
                {hud.activeVehicle.speedKmh}
              </span>
              <span className="text-xs font-display uppercase tracking-wider text-[#38BDF8]">
                KM/H
              </span>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#9AA7B8]">
                <span>Overdrive Boost</span>
                <span className="font-mono-num">{hud.activeVehicle.boost}%</span>
              </div>
              <div className="h-1.5 w-full bg-[#1E2534] overflow-hidden">
                <div
                  className="h-full bg-[#38BDF8] transition-all duration-100"
                  style={{ width: `${hud.activeVehicle.boost}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className={`${panelClass} px-4 py-3`}>
            {/* Vitality Sockets (3 states: Full, Partial/Damaged, Empty Hollow) + Numeric Readout */}
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5" aria-label={`Vitality ${hud.health} of ${hud.maxHealth}`}>
                {Array.from({ length: vitalitySockets }).map((_, idx) => {
                  const segMin = idx * hpPerSocket;
                  const segMax = (idx + 1) * hpPerSocket;
                  const state =
                    hud.health >= segMax
                      ? 'full'
                      : hud.health > segMin
                      ? 'partial'
                      : 'empty';
                  return (
                    <svg key={idx} viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                      <polygon
                        points="12,2 22,8 22,16 12,22 2,16 2,8"
                        fill={
                          state === 'full'
                            ? '#38BDF8'
                            : state === 'partial'
                            ? '#F59E0B'
                            : 'rgba(15,23,42,0.75)'
                        }
                        stroke={state === 'empty' ? '#475569' : '#0B0D12'}
                        strokeWidth="2"
                      />
                      {state === 'partial' && (
                        <path d="M9 7 L14 12 L10 17" stroke="#0B0D12" strokeWidth="1.6" fill="none" />
                      )}
                    </svg>
                  );
                })}
              </div>
              <span className="font-mono-num text-sm font-semibold text-[#F1F5F9]">
                {hud.health}
              </span>
            </div>

            {/* Health & Trailing Damage Bar */}
            <div className="relative h-1.5 w-full bg-[#1C2230] mb-2.5 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#EF4444]/60 transition-all duration-300"
                style={{ width: `${Math.max(hud.health, trailingHpRef.current)}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-[#38BDF8] transition-all duration-100"
                style={{ width: `${hud.health}%` }}
              />
            </div>

            {/* Stamina & Pulse Energy compact bars */}
            <div className="grid grid-cols-2 gap-3 text-[11px]">
              <div>
                <div className="flex justify-between text-[#9AA7B8] mb-1">
                  <span>Stamina</span>
                  <span className="font-mono-num">{hud.stamina}</span>
                </div>
                <div className="h-1 bg-[#1C2230]">
                  <div
                    className="h-full bg-[#CBD5E1]"
                    style={{ width: `${hud.stamina}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[#9AA7B8] mb-1">
                  <span>Pulse [F]</span>
                  <span className="font-mono-num">{hud.pulseEnergy}</span>
                </div>
                <div className="h-1 bg-[#1C2230]">
                  <div
                    className="h-full bg-[#38BDF8]"
                    style={{ width: `${hud.pulseEnergy}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Stealth & Posture Status Line (clean unboxed text) */}
            <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[11px]">
              <span className={`font-medium uppercase tracking-wider ${stealthColor}`}>
                {stealthLabel}
                {hud.stealthDetection > 5 ? ` · ${hud.stealthDetection}%` : ''}
              </span>
              <span className="text-[#9AA7B8]">
                {hud.isCrouching ? 'Crouched' : 'Standing'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM-CENTER: Context-Sensitive Interaction Prompt & Notifications */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2.5">
        {notification && (
          <div className={`${panelClass} px-4 py-2 text-xs text-[#E8EDF5] font-medium tracking-wide`}>
            {notification}
          </div>
        )}

        {hud.interactPrompt && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onInteractClick();
            }}
            className={`${panelClass} pointer-events-auto px-4 py-2.5 flex items-center gap-3 hover:border-[#38BDF8] transition-colors cursor-pointer`}
          >
            <span className="w-7 h-7 flex items-center justify-center bg-[#38BDF8] text-[#070A0F] font-display font-bold text-xs">
              E
            </span>
            <div className="text-left">
              <div className="text-sm font-medium text-[#F8FAFC] leading-tight">
                {hud.interactPrompt.label}
              </div>
              {hud.interactPrompt.sublabel && (
                <div className="text-[11px] text-[#9AA7B8]">
                  {hud.interactPrompt.sublabel}
                </div>
              )}
            </div>
          </button>
        )}
      </div>

      {/* OPTIONAL MOBILE TOUCH CONTROLS (toggled in Settings, off by default on desktop) */}
      {accessibility.mobileControls && (
        <div className="fixed bottom-24 inset-x-6 flex items-end justify-between pointer-events-auto">
          <div className="grid grid-cols-3 gap-1.5 w-36">
            <div />
            <button
              type="button"
              aria-label="Move Forward"
              onPointerDown={() => onMobileMove(0, -1)}
              onPointerUp={() => onMobileMove(0, 0)}
              onPointerLeave={() => onMobileMove(0, 0)}
              className={`${panelClass} h-11 text-xs font-display text-white`}
            >
              W
            </button>
            <div />
            <button
              type="button"
              aria-label="Move Left"
              onPointerDown={() => onMobileMove(-1, 0)}
              onPointerUp={() => onMobileMove(0, 0)}
              onPointerLeave={() => onMobileMove(0, 0)}
              className={`${panelClass} h-11 text-xs font-display text-white`}
            >
              A
            </button>
            <button
              type="button"
              aria-label="Move Backward"
              onPointerDown={() => onMobileMove(0, 1)}
              onPointerUp={() => onMobileMove(0, 0)}
              onPointerLeave={() => onMobileMove(0, 0)}
              className={`${panelClass} h-11 text-xs font-display text-white`}
            >
              S
            </button>
            <button
              type="button"
              aria-label="Move Right"
              onPointerDown={() => onMobileMove(1, 0)}
              onPointerUp={() => onMobileMove(0, 0)}
              onPointerLeave={() => onMobileMove(0, 0)}
              className={`${panelClass} h-11 text-xs font-display text-white`}
            >
              D
            </button>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onPulseClick}
              className={`${panelClass} px-4 h-11 flex items-center gap-1.5 text-xs font-display text-[#38BDF8]`}
            >
              <Zap className="w-3.5 h-3.5" /> Pulse
            </button>
            <button
              type="button"
              onClick={onJumpClick}
              className={`${panelClass} px-4 h-11 text-xs font-display text-white`}
            >
              Jump
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
