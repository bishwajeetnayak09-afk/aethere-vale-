import React, { useMemo, useState } from 'react';
import { Castle, Compass, Crown, Navigation, Shield, Skull, Sparkles, Trees } from 'lucide-react';
import { TIER_COLORS, ZONES } from '../../data/worldData';
import { PlayerState, WorldState, ZoneId } from '../../types/game';
import { findZoneRoute, WORLD_ROAD_EDGES } from '../../utils/rpgLogic';
import { ModalShell } from './ModalShell';

interface WorldMapModalProps {
  player: PlayerState;
  world: WorldState;
  onClose: () => void;
  onSelectTrackZone: (zoneId: ZoneId | null) => void;
}

type MapFilter = 'all' | 'kingdom' | 'forest' | 'fief' | 'palace' | 'dungeon';

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  player,
  world,
  onClose,
  onSelectTrackZone,
}) => {
  const [filter, setFilter] = useState<MapFilter>('all');
  const zoneList = Object.values(ZONES);
  const mapPins = zoneList.filter((z) => z.type !== 'palace');
  const trackedId = world.trackedZoneId || null;

  const activeRoute = useMemo(() => {
    if (!trackedId || trackedId === player.zone) return [];
    return findZoneRoute(player.zone, trackedId);
  }, [player.zone, trackedId]);

  // Deduplicated road segments between non-palace map pins
  const roadSegments = useMemo(() => {
    const seen = new Set<string>();
    const segs: { from: ZoneId; to: ZoneId; x1: number; y1: number; x2: number; y2: number; isRoute: boolean }[] = [];

    const isRouteEdge = (a: ZoneId, b: ZoneId) => {
      for (let i = 0; i < activeRoute.length - 1; i++) {
        if ((activeRoute[i] === a && activeRoute[i + 1] === b) || (activeRoute[i] === b && activeRoute[i + 1] === a)) {
          return true;
        }
      }
      return false;
    };

    (Object.keys(WORLD_ROAD_EDGES) as ZoneId[]).forEach((from) => {
      const fZone = ZONES[from];
      if (!fZone || fZone.type === 'palace') return;
      WORLD_ROAD_EDGES[from].forEach((to) => {
        const tZone = ZONES[to];
        if (!tZone || tZone.type === 'palace') return;
        const key = [from, to].sort().join('::');
        if (seen.has(key)) return;
        seen.add(key);
        segs.push({
          from,
          to,
          x1: fZone.mapPos.x,
          y1: fZone.mapPos.y,
          x2: tZone.mapPos.x,
          y2: tZone.mapPos.y,
          isRoute: isRouteEdge(from, to),
        });
      });
    });
    return segs;
  }, [activeRoute]);

  const filteredList = zoneList.filter((z) => {
    if (filter === 'all') return true;
    if (filter === 'dungeon') return z.type === 'dungeon' || z.type === 'raid';
    if (filter === 'kingdom') return z.type === 'kingdom' || z.type === 'housing' || z.type === 'guild';
    return z.type === filter;
  });

  return (
    <ModalShell
      title="Overland Atlas & Compass of Aethervale"
      subtitle="30 Realms Connected by Road — Teleportation is Disabled. Select any destination to trace its overland route on your HUD Compass."
      onClose={onClose}
      maxWidth="max-w-6xl"
    >
      <div className="space-y-3">
        {/* Active Compass Route Strip */}
        <div className="rounded border border-slate-700 bg-[#0d111a] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          {trackedId && activeRoute.length >= 2 ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <Navigation className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="font-bold text-sky-300">Active Route ({activeRoute.length - 1} legs):</span>
                <span className="text-slate-200">
                  {activeRoute.map((id) => ZONES[id].name).join(' → ')}
                </span>
              </div>
              <button
                onClick={() => onSelectTrackZone(null)}
                className="px-2.5 py-1 rounded border border-slate-600 text-[11px] font-semibold text-slate-300 hover:border-rose-400 hover:text-rose-200 cursor-pointer"
              >
                Clear Compass
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Compass className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Click any landmark pin or <strong>Track Compass</strong> button below to guide your overland journey through Forest Villages and Border Roads.
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-2.5">
          {(
            [
              ['all', 'All Realms (30)'],
              ['kingdom', '7 Kingdoms & Sanctuary'],
              ['forest', '5 Forests & Villages'],
              ['fief', '5 Noble Estates'],
              ['palace', '7 Royal Castles'],
              ['dungeon', 'Dungeons & Raid'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer ${
                filter === key
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0d111a] border border-slate-700 text-slate-300 hover:border-amber-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Interactive Atlas Map Canvas */}
          <div className="lg:col-span-7 relative h-80 md:h-[450px] rounded border border-slate-700 bg-[#0b1320] overflow-hidden">
            <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
              <rect width="100" height="100" fill="#0b1526" />
              {/* Northern Frostwatch Glacier */}
              <polygon points="38,2 64,2 68,16 54,21 37,14" fill="#2e465f" />
              {/* Ironpeak North */}
              <polygon points="34,15 48,12 61,18 56,30 35,28" fill="#334155" />
              {/* Verdant West */}
              <ellipse cx="22" cy="44" rx="19" ry="23" fill="#143624" />
              {/* Solgard Crownlands */}
              <ellipse cx="48" cy="48" rx="18" ry="18" fill="#233022" />
              {/* Aurelia Coast */}
              <ellipse cx="22" cy="76" rx="16" ry="13" fill="#3f331e" />
              {/* Southern Sunspire Sands */}
              <ellipse cx="48" cy="89" rx="22" ry="10" fill="#7c5624" />
              {/* Ashen Volcanic Wastes */}
              <ellipse cx="82" cy="48" rx="16" ry="26" fill="#3b1518" />

              {/* All Overland Road Edges */}
              {roadSegments.map((seg, i) => (
                <line
                  key={i}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke={seg.isRoute ? '#38bdf8' : '#786248'}
                  strokeWidth={seg.isRoute ? '1.35' : '0.75'}
                  strokeDasharray={seg.isRoute ? undefined : '1.8 1.3'}
                  opacity={seg.isRoute ? 0.95 : 0.72}
                />
              ))}
            </svg>

            {mapPins.map((z) => {
              const isHere = player.zone === z.id;
              const isTracked = trackedId === z.id;
              const ts = TIER_COLORS[z.recommendedTier];
              const isFief = z.type === 'fief';
              const isForest = z.type === 'forest';
              return (
                <button
                  key={z.id}
                  onClick={() => {
                    if (!isHere) onSelectTrackZone(isTracked ? null : z.id);
                  }}
                  style={{ left: `${z.mapPos.x}%`, top: `${z.mapPos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group cursor-pointer"
                >
                  <span
                    className={`rounded-full border-2 flex items-center justify-center transition-transform group-hover:scale-125 ${
                      isFief || isForest ? 'w-3 h-3' : 'w-4 h-4'
                    } ${
                      isHere
                        ? 'border-amber-300 bg-amber-400 shadow-[0_0_12px_#fbbf24]'
                        : isTracked
                        ? 'border-sky-300 bg-sky-500 shadow-[0_0_12px_#38bdf8]'
                        : isForest
                        ? 'border-emerald-400 bg-emerald-950'
                        : isFief
                        ? 'border-purple-400 bg-purple-950'
                        : 'border-white/70 bg-slate-900'
                    }`}
                    style={!isHere && !isTracked && !isFief && !isForest ? { borderColor: ts.hex } : undefined}
                  />
                  <span
                    className={`mt-0.5 px-1.5 py-0.5 rounded font-bold whitespace-nowrap bg-[#090d14]/90 border ${
                      isFief || isForest ? 'text-[9px]' : 'text-[10px]'
                    } ${
                      isHere
                        ? 'border-amber-400 text-amber-300'
                        : isTracked
                        ? 'border-sky-400 text-sky-300'
                        : isForest
                        ? 'border-emerald-500/45 text-emerald-200 group-hover:border-emerald-300'
                        : isFief
                        ? 'border-purple-500/45 text-purple-200 group-hover:border-purple-300'
                        : 'border-slate-700 text-slate-200 group-hover:border-amber-400'
                    }`}
                  >
                    {z.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Location List */}
          <div className="lg:col-span-5 space-y-2 max-h-[450px] overflow-y-auto pr-1">
            {filteredList.map((z) => {
              const isHere = player.zone === z.id;
              const isTracked = trackedId === z.id;
              const ts = TIER_COLORS[z.recommendedTier];
              const raidClearedToday = z.id === 'daily_raid' && world.lastDailyRaidDay === world.dayNumber;
              const fiefTier = z.type === 'fief' ? world.fiefDevelopment?.[z.id] || 1 : null;
              const route = isHere ? [] : findZoneRoute(player.zone, z.id);
              const hops = route.length >= 2 ? route.length - 1 : 0;

              return (
                <div
                  key={z.id}
                  className={`rounded border p-3 flex items-center justify-between gap-3 ${
                    isHere
                      ? 'border-amber-400 bg-amber-500/10'
                      : isTracked
                      ? 'border-sky-400 bg-sky-500/10'
                      : 'border-slate-800 bg-[#0d111a]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {z.type === 'raid' ? (
                        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      ) : z.type === 'dungeon' ? (
                        <Skull className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      ) : z.type === 'palace' ? (
                        <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      ) : z.type === 'forest' ? (
                        <Trees className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : z.type === 'fief' ? (
                        <Shield className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                      ) : z.type === 'housing' || z.type === 'guild' ? (
                        <Castle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      )}
                      <span className="text-xs font-bold text-slate-100 truncate">{z.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {z.kingdom} · <span className={ts.text}>{z.recommendedTier} Tier</span>
                      {hops > 0 ? ` · ${hops} ${hops === 1 ? 'zone' : 'zones'} away` : ''}
                      {fiefTier ? ` · Fief Dev ${fiefTier}/3` : ''}
                      {raidClearedToday && ' · Cleared Today'}
                    </div>
                  </div>
                  <button
                    onClick={() => onSelectTrackZone(isTracked ? null : z.id)}
                    disabled={isHere}
                    className={`px-3 py-1.5 rounded text-xs font-bold shrink-0 ${
                      isHere
                        ? 'bg-slate-800 text-slate-400 cursor-default'
                        : isTracked
                        ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                        : 'bg-[#172033] border border-slate-600 hover:border-sky-400 text-sky-300 cursor-pointer'
                    }`}
                  >
                    {isHere ? 'Here' : isTracked ? 'Tracking' : 'Track Route'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
