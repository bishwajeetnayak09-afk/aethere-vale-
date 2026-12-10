import React from 'react';
import { Compass, Skull, Sparkles } from 'lucide-react';
import { TIER_COLORS, ZONES } from '../../data/worldData';
import { PlayerState, WorldState, ZoneId } from '../../types/game';
import { ModalShell } from './ModalShell';

interface WorldMapModalProps {
  player: PlayerState;
  world: WorldState;
  onClose: () => void;
  onTravel: (zoneId: ZoneId) => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({ player, world, onClose, onTravel }) => {
  const zoneList = Object.values(ZONES);

  return (
    <ModalShell
      title="Atlas of Aethervale"
      subtitle="Waystones allow instant travel between discovered Kingdoms, Dungeons, and the Daily Raid Sanctum."
      onClose={onClose}
      maxWidth="max-w-5xl"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Map Canvas */}
        <div className="lg:col-span-7 relative h-80 md:h-[420px] rounded border border-slate-700 bg-[#0b1320] overflow-hidden">
          {/* Painted Kingdom Geography Backdrop */}
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
            <rect width="100" height="100" fill="#0b1526" />
            {/* Verdant Continent */}
            <ellipse cx="32" cy="46" rx="24" ry="26" fill="#143624" />
            {/* Solgard & Ironpeak */}
            <ellipse cx="48" cy="40" rx="22" ry="24" fill="#233022" />
            {/* Ironpeak North */}
            <polygon points="34,12 46,6 60,14 55,28 36,28" fill="#334155" />
            {/* Aurelia Coast */}
            <ellipse cx="26" cy="74" rx="18" ry="14" fill="#3f331e" />
            {/* Ashen Volcanic Wastes */}
            <ellipse cx="80" cy="46" rx="18" ry="28" fill="#3b1518" />
            {/* Trade Roads */}
            <line x1="48" y1="52" x2="22" y2="36" stroke="#786248" strokeWidth="0.9" strokeDasharray="2 1.5" />
            <line x1="48" y1="52" x2="46" y2="20" stroke="#786248" strokeWidth="0.9" strokeDasharray="2 1.5" />
            <line x1="48" y1="52" x2="24" y2="74" stroke="#786248" strokeWidth="0.9" strokeDasharray="2 1.5" />
            <line x1="48" y1="52" x2="78" y2="42" stroke="#786248" strokeWidth="0.9" strokeDasharray="2 1.5" />
          </svg>

          {zoneList.map((z) => {
            const isHere = player.zone === z.id;
            const ts = TIER_COLORS[z.recommendedTier];
            return (
              <button
                key={z.id}
                onClick={() => onTravel(z.id)}
                style={{ left: `${z.mapPos.x}%`, top: `${z.mapPos.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group cursor-pointer`}
              >
                <span
                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-transform group-hover:scale-125 ${
                    isHere ? 'border-amber-300 bg-amber-400 shadow-[0_0_12px_#fbbf24]' : 'border-white/70 bg-slate-900'
                  }`}
                  style={!isHere ? { borderColor: ts.hex } : undefined}
                />
                <span
                  className={`mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap bg-[#090d14]/90 border ${
                    isHere ? 'border-amber-400 text-amber-300' : 'border-slate-700 text-slate-200 group-hover:border-amber-400'
                  }`}
                >
                  {z.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Location List */}
        <div className="lg:col-span-5 space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {zoneList.map((z) => {
            const isHere = player.zone === z.id;
            const ts = TIER_COLORS[z.recommendedTier];
            const raidClearedToday = z.id === 'daily_raid' && world.lastDailyRaidDay === world.dayNumber;
            return (
              <div
                key={z.id}
                className={`rounded border p-3 flex items-center justify-between gap-3 ${
                  isHere ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800 bg-[#0d111a]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {z.type === 'raid' ? (
                      <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    ) : z.type === 'dungeon' ? (
                      <Skull className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    )}
                    <span className="text-xs font-bold text-slate-100 truncate">{z.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {z.kingdom} · <span className={ts.text}>{z.recommendedTier} Tier</span>
                    {raidClearedToday && ' · Cleared Today'}
                  </div>
                </div>
                <button
                  onClick={() => onTravel(z.id)}
                  disabled={isHere}
                  className={`px-3 py-1.5 rounded text-xs font-bold shrink-0 ${
                    isHere
                      ? 'bg-slate-800 text-slate-400 cursor-default'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  }`}
                >
                  {isHere ? 'Here' : 'Travel'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </ModalShell>
  );
};
