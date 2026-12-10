import React, { useState } from 'react';
import { Castle, Heart, Home, Shield, Sun, Users } from 'lucide-react';
import { ITEMS, NPCS, TIER_COLORS } from '../../data/worldData';
import { GuildBuildingState, PlayerState, WorldState } from '../../types/game';
import { ModalShell } from './ModalShell';

interface HousingGuildModalProps {
  player: PlayerState;
  world: WorldState;
  initialTab?: 'housing' | 'guild';
  onClose: () => void;
  onUpgradeHouse: () => void;
  onPlaceFurniture: (slotIdx: number, furnitureId: string) => void;
  onRemoveFurniture: (slotIdx: number) => void;
  onUpgradeGuildBuilding: (buildingId: GuildBuildingState['id']) => void;
  onRecruitCompanion: (compId: string) => void;
  onDispatchCompanion: (compId: string) => void;
  onClaimCompanion: (compId: string) => void;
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
  onUpgradeGuildBuilding,
  onRecruitCompanion,
  onDispatchCompanion,
  onClaimCompanion,
  onSleepUntilDawn,
}) => {
  const [tab, setTab] = useState<'housing' | 'guild'>(initialTab);
  const houseNames = ['Solgard Cottage', 'Noble Manor', 'Grand Royal Estate'];
  const houseUpgradeCost = world.housingLevel === 1 ? 450 : 1200;
  const ownedFurniture = player.inventory.filter((e) => ITEMS[e.itemId]?.category === 'furniture');
  const spouse = world.marriedNpcId ? NPCS[world.marriedNpcId] : null;
  const now = Date.now();

  return (
    <ModalShell
      title="Player Homestead & Guild Castle"
      subtitle={`Gold: ${player.gold} G · Homestead Tier ${world.housingLevel}/3 · Guild Keep Lv ${world.guildBuildings[0]?.level || 1}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex gap-2">
            <button
              onClick={() => setTab('housing')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded text-xs font-semibold cursor-pointer ${
                tab === 'housing' ? 'bg-amber-500 text-slate-950' : 'bg-[#0d111a] border border-slate-700 text-slate-300'
              }`}
            >
              <Home className="w-4 h-4" />
              Player Homestead
            </button>
            <button
              onClick={() => setTab('guild')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded text-xs font-semibold cursor-pointer ${
                tab === 'guild' ? 'bg-amber-500 text-slate-950' : 'bg-[#0d111a] border border-slate-700 text-slate-300'
              }`}
            >
              <Castle className="w-4 h-4" />
              Guild Castle
            </button>
          </div>
          <span className="text-[11px] text-slate-400">
            Located through Solgard Plaza&apos;s East Doors (overland entry only)
          </span>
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
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                >
                  <Sun className="w-3.5 h-3.5" />
                  Sleep Until Dawn (06:00 AM · Free)
                </button>
                {world.housingLevel < 3 ? (
                  <button
                    onClick={onUpgradeHouse}
                    disabled={player.gold < houseUpgradeCost}
                    className={`px-4 py-2 rounded text-xs font-bold shrink-0 ${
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
              <p className="text-xs text-slate-400 mb-3">
                Buy or craft furniture (Anvil, Alchemy Table, Hearth, Dragon Trophy, Herb Planter) and place them below for permanent passive bonuses.
              </p>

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
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-bold text-slate-100 mb-2">Aethervale Guild Citadel Wings</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {world.guildBuildings.map((b) => {
                  const cost = b.level * 320;
                  const maxed = b.level >= b.maxLevel;
                  return (
                    <div key={b.id} className="rounded border border-slate-700 bg-[#0d111a] p-3.5 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-amber-300">{b.name}</span>
                          <span className="text-xs font-mono-num text-slate-300">
                            Lv {b.level}/{b.maxLevel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{b.description}</p>
                        <div className="text-xs text-emerald-400 mt-1.5 font-medium">{b.bonusText}</div>
                      </div>
                      <button
                        onClick={() => onUpgradeGuildBuilding(b.id)}
                        disabled={maxed || player.gold < cost}
                        className={`w-full py-1.5 rounded text-xs font-bold ${
                          maxed
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 cursor-default'
                            : player.gold >= cost
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {maxed ? 'Max Level' : `Upgrade Wing (${cost} G)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-100 mb-2 flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-300" />
                Guild Companions &amp; Real-Time Expeditions
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {world.guildCompanions.map((comp) => {
                  const missionDone = comp.missionEndsAt > 0 && now >= comp.missionEndsAt;
                  const onMission = comp.missionEndsAt > 0 && now < comp.missionEndsAt;
                  const secsLeft = onMission ? Math.ceil((comp.missionEndsAt - now) / 1000) : 0;

                  return (
                    <div key={comp.id} className="rounded border border-slate-700 bg-[#0d111a] p-3.5 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-100">{comp.name}</span>
                          <Shield className="w-3.5 h-3.5 text-amber-400" />
                        </div>
                        <div className={`text-[11px] mt-0.5 ${TIER_COLORS[comp.tier].text}`}>
                          {comp.tier} · {comp.classId}
                        </div>
                        <div className="text-xs text-slate-400 mt-1 font-mono-num">
                          Expedition Yield: +{comp.missionRewardGold} G
                        </div>
                      </div>

                      {!comp.recruited ? (
                        <button
                          onClick={() => onRecruitCompanion(comp.id)}
                          disabled={player.gold < comp.recruitCost}
                          className={`w-full py-1.5 rounded text-xs font-bold ${
                            player.gold >= comp.recruitCost
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          Recruit ({comp.recruitCost} G)
                        </button>
                      ) : missionDone ? (
                        <button
                          onClick={() => onClaimCompanion(comp.id)}
                          className="w-full py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          Claim {comp.missionRewardGold} G + Ore
                        </button>
                      ) : onMission ? (
                        <div className="w-full py-1.5 rounded bg-slate-800 text-center text-xs font-mono-num text-amber-300">
                          Returning in {secsLeft}s
                        </div>
                      ) : (
                        <button
                          onClick={() => onDispatchCompanion(comp.id)}
                          className="w-full py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          Send on 30s Expedition
                        </button>
                      )}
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
