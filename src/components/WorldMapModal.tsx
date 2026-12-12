import React, { useState } from 'react';
import { Compass, Minus, Navigation, Plus, X } from 'lucide-react';
import { DistrictId, HudSnapshot, WorldProgressState } from '../game/types';
import { DISTRICTS, WORLD_SECRETS } from '../data/worldData';
import { deriveMissionsFromProgress } from '../game/logic/simulation';

interface WorldMapModalProps {
  hud: HudSnapshot;
  progress: WorldProgressState;
  onSetWaypoint: (wp: { x: number; z: number; label: string } | null) => void;
  onFastTravel: (x: number, z: number, districtName: string) => void;
  onClose: () => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  hud,
  progress,
  onSetWaypoint,
  onFastTravel,
  onClose,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [movedDuringDrag, setMovedDuringDrag] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedDistrict, setSelectedDistrict] = useState<DistrictId>(hud.district);

  const missions = deriveMissionsFromProgress(progress);
  const activeObjectives = missions
    .filter((m) => m.playableInVerticalSlice && m.status !== 'completed')
    .flatMap((m) =>
      m.objectives
        .filter((o) => !o.completed && o.targetPos)
        .map((o) => ({
          id: o.id,
          label: o.label,
          type: m.type,
          x: o.targetPos!.x,
          z: o.targetPos!.z,
        }))
    );

  // Map world coordinates (-150..+150) into SVG viewBox (0..600)
  const worldToSvg = (wx: number, wz: number) => ({
    sx: 300 + wx * 1.9,
    sy: 300 + wz * 1.9,
  });

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (movedDuringDrag) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 600;
    const ny = ((e.clientY - rect.top) / rect.height) * 600;
    // Invert zoom/pan transform centered at 300,300
    const sx = (nx - 300 - pan.x) / zoom + 300;
    const sy = (ny - 300 - pan.y) / zoom + 300;
    const wx = Math.round((sx - 300) / 1.9);
    const wz = Math.round((sy - 300) / 1.9);
    onSetWaypoint({ x: wx, z: wz, label: `Custom Marker (${wx}, ${wz})` });
  };

  const districtObj = DISTRICTS.find((d) => d.id === selectedDistrict) ?? DISTRICTS[0];
  const isDiscovered = progress.discoveredDistricts.includes(districtObj.id);
  const playerSvg = worldToSvg(hud.playerPos.x, hud.playerPos.z);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#07090E]/85"
      role="dialog"
      aria-modal="true"
      aria-label="Vantara City Interactive World Map"
    >
      <div className="w-full max-w-5xl h-[84vh] max-h-[780px] hud-panel flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold uppercase tracking-wider text-[#F8FAFC]">
              Vantara City Cartography
            </h2>
            <p className="text-xs text-[#9AA7B8]">
              Click map to place navigation waypoint · Scroll or use buttons to zoom · Drag to pan
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Zoom Out"
              onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.25).toFixed(2)))}
              className="p-2 bg-[#141A26] border border-white/12 text-[#CBD5E1] hover:text-white cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-mono-num text-xs text-[#9AA7B8] w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom In"
              onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.25).toFixed(2)))}
              className="p-2 bg-[#141A26] border border-white/12 text-[#CBD5E1] hover:text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Close Map"
              onClick={onClose}
              className="p-2 ml-2 text-[#9AA7B8] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Map Canvas + Right Sidebar */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
          <div
            className="lg:col-span-8 bg-[#0A0D14] relative overflow-hidden border-r border-white/10"
            onWheel={(e) => {
              const delta = e.deltaY > 0 ? -0.15 : 0.15;
              setZoom((z) => Math.max(0.8, Math.min(2.4, +(z + delta).toFixed(2))));
            }}
            onMouseDown={(e) => {
              setDragging(true);
              setMovedDuringDrag(false);
              setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
            }}
            onMouseMove={(e) => {
              if (dragging) {
                const nx = e.clientX - dragStart.x;
                const ny = e.clientY - dragStart.y;
                if (Math.hypot(nx - pan.x, ny - pan.y) > 4) {
                  setMovedDuringDrag(true);
                }
                setPan({ x: nx, y: ny });
              }
            }}
            onMouseUp={() => setDragging(false)}
            onMouseLeave={() => setDragging(false)}
          >
            <svg
              viewBox="0 0 600 600"
              className="w-full h-full cursor-crosshair"
              onClick={handleSvgClick}
            >
              <g transform={`translate(${300 + pan.x}, ${300 + pan.y}) scale(${zoom}) translate(-300, -300)`}>
                {/* Subtle coordinate grid */}
                {[100, 200, 300, 400, 500].map((v) => (
                  <g key={v} stroke="rgba(148,163,184,0.08)" strokeWidth="1">
                    <line x1={v} y1={0} x2={v} y2={600} />
                    <line x1={0} y1={v} x2={600} y2={v} />
                  </g>
                ))}

                {/* Vantara River channel */}
                <path
                  d="M 505 8 Q 522 145 504 265 Q 492 340 508 425"
                  fill="none"
                  stroke="#0e4363"
                  strokeWidth="20"
                  strokeLinecap="round"
                  opacity="0.85"
                />

                {/* 7 Region Zones */}
                {DISTRICTS.map((d) => {
                  const pt = worldToSvg(d.center.x, d.center.z);
                  const disc = progress.discoveredDistricts.includes(d.id);
                  const active = selectedDistrict === d.id;
                  const labelOffsetY = -d.radius * 0.92;
                  return (
                    <g
                      key={d.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDistrict(d.id);
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.sx}
                        cy={pt.sy}
                        r={d.radius * 1.45}
                        fill={d.color}
                        fillOpacity={active ? 0.2 : disc ? 0.1 : 0.04}
                        stroke={d.color}
                        strokeOpacity={active ? 0.9 : 0.35}
                        strokeWidth={active ? 2 : 1}
                        strokeDasharray={disc ? undefined : '4 4'}
                      />
                      <text
                        x={pt.sx}
                        y={pt.sy + labelOffsetY}
                        textAnchor="middle"
                        fill={disc ? '#F1F5F9' : '#94A3B8'}
                        stroke="#0A0D14"
                        strokeWidth="3.5"
                        style={{ paintOrder: 'stroke fill' }}
                        fontSize="11"
                        fontFamily="'Chakra Petch', sans-serif"
                        fontWeight="600"
                      >
                        {d.name}
                      </text>
                    </g>
                  );
                })}

                {/* Actual Major Roads */}
                <g stroke="#334155" strokeWidth="6" strokeLinecap="round">
                  <line x1={300} y1={105} x2={300} y2={365} />
                  <line x1={130} y1={300} x2={470} y2={300} />
                  <line x1={201} y1={283} x2={201} y2={446} />
                  <line x1={201} y1={365} x2={300} y2={365} />
                </g>

                {/* Discovered World Secrets */}
                {WORLD_SECRETS.filter((s) => progress.discoveredSecrets.includes(s.id)).map((s) => {
                  const p = worldToSvg(s.x, s.z);
                  return (
                    <circle key={s.id} cx={p.sx} cy={p.sy} r={3} fill="#7DD3FC" opacity={0.85} />
                  );
                })}

                {/* Mission Markers */}
                {activeObjectives.map((obj) => {
                  const p = worldToSvg(obj.x, obj.z);
                  const col = obj.type === 'main' ? '#38BDF8' : '#F59E0B';
                  return (
                    <g key={obj.id}>
                      <polygon
                        points={`${p.sx},${p.sy - 7} ${p.sx + 7},${p.sy} ${p.sx},${p.sy + 7} ${p.sx - 7},${p.sy}`}
                        fill={col}
                        stroke="#070A0F"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}

                {/* Custom Waypoint */}
                {progress.customWaypoint && (() => {
                  const wp = worldToSvg(progress.customWaypoint.x, progress.customWaypoint.z);
                  return (
                    <g>
                      <circle cx={wp.sx} cy={wp.sy} r={8} fill="none" stroke="#F59E0B" strokeWidth="2" />
                      <circle cx={wp.sx} cy={wp.sy} r={3} fill="#F59E0B" />
                    </g>
                  );
                })()}

                {/* Live Player Location */}
                <g transform={`translate(${playerSvg.sx}, ${playerSvg.sy}) rotate(${(-hud.playerYaw * 180) / Math.PI})`}>
                  <polygon points="0,-9 6,7 0,4 -6,7" fill="#FFFFFF" stroke="#070A0F" strokeWidth="1.5" />
                </g>
              </g>
            </svg>
          </div>

          {/* District Info & Navigation Controls */}
          <div className="lg:col-span-4 p-5 flex flex-col justify-between overflow-y-auto bg-[#0E121B]">
            <div className="space-y-4">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#38BDF8] font-display">
                  {isDiscovered ? 'Discovered Region' : 'Unexplored Region'}
                </div>
                <h3 className="font-display text-xl font-semibold text-[#F8FAFC] mt-0.5">
                  {districtObj.name}
                </h3>
                <div className="text-xs text-[#9AA7B8] mt-0.5">{districtObj.subtitle}</div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed mt-3">
                  {districtObj.description}
                </p>
              </div>

              <div className="pt-3 border-t border-white/10 space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    onFastTravel(districtObj.center.x, districtObj.center.z + 10, districtObj.name)
                  }
                  className="w-full py-2.5 px-4 bg-[#38BDF8] text-[#070A0F] font-display font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#7DD3FC] transition-colors cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  Fast-Travel to {districtObj.name}
                </button>

                {progress.customWaypoint && (
                  <button
                    type="button"
                    onClick={() => onSetWaypoint(null)}
                    className="w-full py-2 px-4 bg-[#181F2E] text-[#CBD5E1] border border-white/12 text-xs font-display uppercase tracking-wider hover:text-white cursor-pointer"
                  >
                    Clear Custom Waypoint
                  </button>
                )}
              </div>

              <div className="pt-3 border-t border-white/10">
                <div className="text-xs font-display uppercase tracking-wider text-[#9AA7B8] mb-2">
                  Regions ({progress.discoveredDistricts.length} / {DISTRICTS.length})
                </div>
                <div className="space-y-1">
                  {DISTRICTS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDistrict(d.id)}
                      className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                        selectedDistrict === d.id
                          ? 'bg-[#182234] text-white'
                          : 'text-[#9AA7B8] hover:text-white'
                      }`}
                    >
                      <span>{d.name}</span>
                      <span className="text-[10px] font-mono-num">
                        {progress.discoveredDistricts.includes(d.id) ? 'Mapped' : 'Fog'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 text-[11px] text-[#9AA7B8] flex items-center gap-2">
              <Compass className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
              <span>Blue Diamond: Main · Amber: Side / Waypoint · White: You</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
