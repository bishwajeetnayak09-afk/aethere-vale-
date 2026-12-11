import React, { useState } from 'react';
import { Award, Compass, Heart, Home, Shield, Sparkles, Sun } from 'lucide-react';
import {
  CARRIAGE_ROUTES,
  FACTION_GUILDS,
  GUILD_RANK_ORDER,
  GUILD_RANK_XP,
  ITEMS,
  MOUNT_DEFS,
  NPCS,
  TIER_COLORS,
  ZONES,
} from '../../data/worldData';
import { FactionGuildId, MountTier, PlayerState, WorldState } from '../../types/game';
import { getCarriageQuote, getHighestGuildRank } from '../../utils/rpgLogic';
import { ModalShell } from './ModalShell';

interface HousingGuildModalProps {
  player: PlayerState;
  world: WorldState;
  initialTab?: 'housing' | 'guild' | 'stables';
  onClose: () => void;
  onUpgradeHouse: () => void;
  onPlaceFurniture: (slotIdx: number, furnitureId: string) => void;
  onRemoveFurniture: (slotIdx: number) => void;
  onJoinGuild: (guildId: FactionGuildId) => void;
  onBuyMount: (tier: Exclude<MountTier, 'none'>) => void;
  onToggleMount: () => void;
  onBoardCarriage: (routeId: string) => void;
  onSleepUntilDawn: () => void;
}

export const HousingGuildModal: React.FC<HousingGuildModalProps> = ({
  player,
  world,
  initialTab = 'housing',
  onClose,
  onUpgradeHouse,
  onPlaceFurniture,
  onRemoveFurniture,
  onJoinGuild,
  onBuyMount,
  onToggleMount,
  onBoardCarriage,
  onSleepUntilDawn,
}) => {
  const [tab, setTab] = useState<'housing' | 'guild' | 'stables'>(initialTab);
  const houseNames = ['Solgard Cottage', 'Noble Manor', 'Grand Royal Estate'];
  const houseUpgradeCost = world.housingLevel === 1 ? 450 : 1200;
  const ownedFurniture = player.inventory.filter((e) => ITEMS[e.itemId]?.category === 'furniture');
  const spouse = world.marriedNpcId ? NPCS[world.marriedNpcId] : null;
  const highestGuild = getHighestGuildRank(world);

  return (
    <ModalShell
      title="Homestead, Faction Guilds & Stables"
      subtitle={`Gold: ${player.gold} G · Estate Tier ${world.housingLevel}/3 · Highest Guild: ${highestGuild.guildId ? `${highestGuild.rank} (${FACTION_GUILDS[highestGuild.guildId].name})` : 'Unaffiliated'}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setTab('housing')}
              className={`min-h-[40px] flex items-center gap-2 px-3.5 py-2 rounded text-xs font-semibold cursor-pointer ${
                tab === 'housing' ? 'bg-amber-500 text-slate-950' : 'bg-[#0d111a] border border-slate-700 text-slate-300'
              }`}
            >
              <Home className="w-4 h-4" />
              Player Homestead
            </button>
            <button
              onClick={() => setTab('guild')}
              className={`min-h-[40px] flex items-center gap-2 px-3.5 py-2 rounded text-xs font-semibold cursor-pointer ${
                tab === 'guild' ? 'bg-amber-500 text-slate-950' : 'bg-[#0d111a] border border-slate-700 text-slate-300'
              }`}
            >
              <Shield className="w-4 h-4" />
              Faction Guilds
            </button>
            <button
              onClick={() => setTab('stables')}
              className={`min-h-[40px] flex items-center gap-2 px-3.5 py-2 rounded text-xs font-semibold cursor-pointer ${
                tab === 'stables' ? 'bg-amber-500 text-slate-950' : 'bg-[#0d111a] border border-slate-700 text-slate-300'
              }`}
            >
              <Compass className="w-4 h-4" />
              Horses &amp; Carriages
            </button>
          </div>
        </div>

        {tab === 'housing' && (
          <div className="space-y-5">
            <div className="rounded border border-slate-700 bg-[#0d111a] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-amber-300">
                  {houseNames[world.housingLevel - 1] || 'Grand Estate'}
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  Passive Estate Bonus: +{(world.housingLevel - 1) * 45} Max HP · {world.housingSlots.filter((s) => s.furnitureId).length}/6 Furniture Active
                </div>
                {spouse && (
                  <div className="text-xs text-rose-300 mt-1 flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
                    Married to {spouse.name} ({spouse.spouseBuffText})
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    onSleepUntilDawn();
                    onClose();
                  }}
                  className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                >
                  <Sun className="w-3.5 h-3.5" />
                  Sleep Until Dawn (06:00 AM · Free)
                </button>
                {world.housingLevel < 3 ? (
                  <button
                    onClick={onUpgradeHouse}
                    disabled={player.gold < houseUpgradeCost}
                    className={`min-h-[40px] px-4 py-2 rounded text-xs font-bold shrink-0 ${
                      player.gold >= houseUpgradeCost
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Upgrade Estate ({houseUpgradeCost} G)
                  </button>
                ) : (
                  <span className="text-xs font-bold text-emerald-400">Max Estate Tier</span>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-100 mb-2">Interior Furniture Slots</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {world.housingSlots.map((slot) => {
                  const placed = slot.furnitureId ? ITEMS[slot.furnitureId] : null;
                  return (
                    <div key={slot.slotIndex} className="rounded border border-slate-700 bg-[#0d111a] p-3 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="text-[11px] font-mono-num text-slate-400">Slot #{slot.slotIndex + 1}</div>
                        {placed ? (
                          <>
                            <div className={`text-xs font-bold mt-1 ${TIER_COLORS[placed.tier].text}`}>{placed.name}</div>
                            <p className="text-[11px] text-slate-300 mt-1">{placed.description}</p>
                          </>
                        ) : (
                          <div className="text-xs text-slate-500 mt-1">Empty Furniture Plot</div>
                        )}
                      </div>

                      {placed ? (
                        <button
                          onClick={() => onRemoveFurniture(slot.slotIndex)}
                          className="w-full py-1.5 rounded border border-slate-600 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
                        >
                          Store in Bag
                        </button>
                      ) : ownedFurniture.length > 0 ? (
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) onPlaceFurniture(slot.slotIndex, e.target.value);
                          }}
                          className="w-full rounded border border-amber-500/40 bg-[#161e2e] px-2 py-1.5 text-xs text-amber-200 cursor-pointer"
                        >
                          <option value="" disabled>
                            Place Furniture...
                          </option>
                          {ownedFurniture.map((f) => (
                            <option key={f.itemId} value={f.itemId}>
                              {ITEMS[f.itemId].name} (x{f.qty})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="text-[11px] text-slate-500">No furniture in bag</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'guild' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-300">
              You begin unaffiliated. Register with any established Faction Guild below or speak to their Guildmasters inside Capitals &amp; the Grand Guild Hall. Complete Guild Contracts in the Quest Log to climb from Novice to Master!
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(['merchant', 'hunter', 'mercenary'] as FactionGuildId[]).map((gId) => {
                const def = FACTION_GUILDS[gId];
                const prog = world.factionGuilds?.[gId] || { joined: false, xp: 0, rank: 'Novice', completedContracts: 0 };
                const rankIdx = GUILD_RANK_ORDER.indexOf(prog.rank);
                const nextRank = GUILD_RANK_ORDER[rankIdx + 1];
                const nextXp = nextRank ? GUILD_RANK_XP[nextRank] : GUILD_RANK_XP.Master;
                const canAfford = player.gold >= def.joinFee;

                return (
                  <div
                    key={gId}
                    className={`rounded border p-4 flex flex-col justify-between gap-3 ${
                      prog.joined ? 'border-amber-400/60 bg-[#121928]' : 'border-slate-700 bg-[#0d111a]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-amber-300">{def.name}</span>
                        {prog.joined && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-[10px] font-bold text-emerald-300">
                            {prog.rank}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-sky-300">HQ: {ZONES[def.hallZone].name}</div>
                      <p className="text-xs text-slate-300">{def.summary}</p>

                      {prog.joined && (
                        <div className="space-y-1 pt-1">
                          <div className="flex justify-between text-[11px] font-mono-num text-slate-400">
                            <span>Guild Reputation</span>
                            <span>{prog.xp} / {nextXp} XP</span>
                          </div>
                          <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-amber-400"
                              style={{ width: `${Math.min(100, (prog.xp / Math.max(1, nextXp)) * 100)}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="space-y-1 pt-1 border-t border-slate-800">
                        {GUILD_RANK_ORDER.map((r, i) => (
                          <div
                            key={r}
                            className={`text-[10px] flex items-start gap-1.5 ${
                              prog.joined && i <= rankIdx ? 'text-emerald-300' : 'text-slate-500'
                            }`}
                          >
                            <Award className="w-3 h-3 shrink-0 mt-0.5" />
                            <span>
                              <strong>{r}:</strong> {def.perksByRank[r]}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {prog.joined ? (
                      <div className="text-center py-2 rounded border border-emerald-500/35 bg-emerald-950/30 text-xs font-bold text-emerald-300">
                        Active Member · {prog.completedContracts} Contracts
                      </div>
                    ) : (
                      <button
                        onClick={() => onJoinGuild(gId)}
                        disabled={!canAfford}
                        className={`w-full min-h-[42px] py-2 rounded text-xs font-bold ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Register Membership ({def.joinFee} G)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'stables' && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Royal Stables — Riding Horses
                </h3>
                {player.mount !== 'none' && (
                  <button
                    onClick={onToggleMount}
                    className={`px-3 py-1 rounded text-xs font-bold cursor-pointer ${
                      player.mounted ? 'bg-amber-500 text-slate-950' : 'border border-amber-400 text-amber-300'
                    }`}
                  >
                    {player.mounted ? 'Mounted (Click to Dismount)' : 'Mount Active Horse'}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(['draft', 'warhorse', 'royal_steed'] as Exclude<MountTier, 'none'>[]).map((tier) => {
                  const def = MOUNT_DEFS[tier];
                  const owned = player.mount === tier;
                  return (
                    <div key={tier} className={`rounded border p-3.5 bg-[#0d111a] flex flex-col justify-between gap-2.5 ${owned ? 'border-emerald-400' : 'border-slate-700'}`}>
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-amber-300">{def.name}</span>
                          <span className="text-xs font-mono-num text-emerald-400">+{Math.round(def.speedBonus * 100)}% SPD</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{def.description}</p>
                      </div>
                      <button
                        disabled={owned || player.gold < def.cost}
                        onClick={() => onBuyMount(tier)}
                        className={`w-full min-h-[40px] rounded text-xs font-bold ${
                          owned
                            ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 cursor-default'
                            : player.gold >= def.cost
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {owned ? 'Owned & Saddled' : `Purchase Steed (${def.cost} G)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-100 mb-2">Inter-City Carriage Network</h3>
              <p className="text-xs text-slate-400 mb-3">
                Carriages depart directly from your current settlement to allied capitals. Merchant Guild ranks reduce ticket costs by up to 60% and bypass Kingdom War border blockades at Gold+.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {CARRIAGE_ROUTES.map((route) => {
                  const routeKey = `${route.from}->${route.to}`;
                  const here = route.from === player.zone;
                  const quote = getCarriageQuote(route, world);
                  const canTake = here && !quote.disrupted && player.gold >= quote.cost;
                  return (
                    <div
                      key={routeKey}
                      className={`rounded border p-3 flex flex-col justify-between gap-2 ${
                        here ? 'border-amber-500/50 bg-[#121826]' : 'border-slate-800 bg-[#0d111a] opacity-75'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-slate-100">
                            {ZONES[route.from].name} → {ZONES[route.to].name}
                          </span>
                          <span className="font-mono-num text-amber-300">{quote.cost} G</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {route.travelLabel}
                          {quote.discountPct > 0 && ` · Guild -${quote.discountPct}%`}
                        </div>
                        {quote.warNote && (
                          <div className="text-[10px] text-rose-300 mt-1">{quote.warNote}</div>
                        )}
                      </div>
                      <button
                        disabled={!canTake}
                        onClick={() => {
                          onBoardCarriage(routeKey);
                          onClose();
                        }}
                        className={`w-full min-h-[38px] rounded text-xs font-bold ${
                          canTake
                            ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {!here
                          ? `Depart from ${ZONES[route.from].name}`
                          : quote.disrupted
                          ? 'Route Suspended by War'
                          : `Board Carriage (${quote.cost} G)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
