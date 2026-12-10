import React, { useState } from 'react';
import { ITEMS, TIER_COLORS, ZONES } from '../../data/worldData';
import { EquipSlot, ItemCategory, PlayerState, WorldState } from '../../types/game';
import { getDerivedStats, getItemMarketPrice } from '../../utils/rpgLogic';
import { ModalShell } from './ModalShell';

interface InventoryModalProps {
  player: PlayerState;
  world: WorldState;
  onClose: () => void;
  onEquip: (itemId: string) => void;
  onUnequip: (slot: EquipSlot) => void;
  onUseConsumable: (itemId: string) => void;
  onSellItem: (itemId: string) => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  player,
  world,
  onClose,
  onEquip,
  onUnequip,
  onUseConsumable,
  onSellItem,
}) => {
  const [filter, setFilter] = useState<'all' | ItemCategory>('all');
  const stats = getDerivedStats(player, world);
  const zoneDef = ZONES[player.zone];
  const canSellHere =
    zoneDef.type === 'kingdom' ||
    zoneDef.type === 'fief' ||
    zoneDef.type === 'palace' ||
    zoneDef.type === 'housing' ||
    zoneDef.type === 'guild';

  const filtered = player.inventory.filter((entry) => {
    const def = ITEMS[entry.itemId];
    if (!def) return false;
    if (filter === 'all') return true;
    return def.category === filter;
  });

  return (
    <ModalShell
      title="Hero Equipment & Satchel"
      subtitle={`Gold: ${player.gold} G · Location: ${zoneDef.name}${!canSellHere ? ' (Visit a Village/Capital Market or Merchant to sell)' : ''}`}
      onClose={onClose}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Equipped Gear & Stats */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded border border-slate-800 bg-[#0d111a] p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-400">Equipped Gear</div>
            {(['weapon', 'armor', 'ring'] as EquipSlot[]).map((slot) => {
              const id = player.equipment[slot];
              const item = id ? ITEMS[id] : null;
              const tierStyle = item ? TIER_COLORS[item.tier] : null;
              return (
                <div
                  key={slot}
                  className={`rounded border p-2.5 flex items-center justify-between gap-2 ${
                    tierStyle ? `${tierStyle.border} ${tierStyle.bg}` : 'border-slate-800 bg-[#131926]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 capitalize">{slot}</div>
                    <div className={`text-xs font-bold truncate ${tierStyle ? tierStyle.text : 'text-slate-500'}`}>
                      {item ? `${item.tier} · ${item.name}` : 'Empty Slot'}
                    </div>
                  </div>
                  {item && (
                    <button
                      onClick={() => onUnequip(slot)}
                      className="px-2 py-1 rounded border border-slate-600 text-[11px] text-slate-200 hover:bg-slate-800 cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded border border-slate-800 bg-[#0d111a] p-4 space-y-2 text-xs font-mono-num">
            <div className="text-xs font-sans font-semibold text-slate-400 mb-2">Total Combat Attributes</div>
            <StatRow label="Attack Power" value={String(stats.atk)} color="text-rose-400" />
            <StatRow label="Defense" value={String(stats.def)} color="text-sky-400" />
            <StatRow label="Max HP" value={String(stats.maxHp)} color="text-emerald-400" />
            <StatRow label="Max MP" value={String(stats.maxMp)} color="text-cyan-400" />
            <StatRow label="Crit Chance" value={`${stats.crit}%`} color="text-amber-300" />
            <StatRow label="Move Speed" value={String(stats.speed)} color="text-slate-200" />
            <StatRow label="Trade Bonus" value={`+${Math.round((stats.tradeMult - 1) * 100)}%`} color="text-amber-400" />
            <StatRow label="EXP Bonus" value={`+${Math.round((stats.expMult - 1) * 100)}%`} color="text-violet-300" />
          </div>
        </div>

        {/* Right: Bag Items */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          {!canSellHere && (
            <div className="rounded border border-amber-500/35 bg-amber-950/20 px-3 py-2 text-xs text-amber-200">
              You are outside a Capital or Town Ledger. Walk to any Border Village Market Stall, Capital Market, Merchant NPC, or Guild Desk to sell monster materials.
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 bg-[#0d111a] p-1.5 rounded border border-slate-800">
            {(
              [
                ['all', 'All'],
                ['weapon', 'Weapons'],
                ['armor', 'Armor'],
                ['ring', 'Rings'],
                ['consumable', 'Potions'],
                ['material', 'Materials'],
                ['trade_good', 'Trade'],
                ['furniture', 'Home'],
                ['gift', 'Gifts'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                  filter === k ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded border border-slate-800 bg-[#0d111a] p-8 text-center text-xs text-slate-400">
              No items in this category yet. Explore forest routes, harvest nodes, or clear dungeons!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filtered.map((entry) => {
                const item = ITEMS[entry.itemId];
                if (!item) return null;
                const ts = TIER_COLORS[item.tier];
                const sellPrice = getItemMarketPrice(item.id, player.zone, world, true, stats.tradeMult);

                return (
                  <div
                    key={entry.itemId}
                    className={`rounded border p-3 flex flex-col justify-between gap-2 ${ts.border} bg-[#0d111a]`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold ${ts.text} truncate`}>
                          {item.name}
                        </span>
                        <span className="text-xs font-mono-num text-slate-300 shrink-0">x{entry.qty}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {item.tier} · {item.category.replace('_', ' ')}
                      </div>
                      <p className="text-xs text-slate-300 mt-1.5 leading-snug">{item.description}</p>
                      {item.stats && (
                        <div className="text-[11px] font-mono-num text-emerald-300 mt-1">
                          {[
                            item.stats.atk ? `+${item.stats.atk} ATK` : '',
                            item.stats.def ? `+${item.stats.def} DEF` : '',
                            item.stats.maxHp ? `+${item.stats.maxHp} HP` : '',
                            item.stats.maxMp ? `+${item.stats.maxMp} MP` : '',
                            item.stats.crit ? `+${item.stats.crit}% Crit` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <span className="text-[11px] font-mono-num text-amber-400">Market Val: {sellPrice} G</span>
                      <div className="flex items-center gap-1.5">
                        {item.slot && (
                          <button
                            onClick={() => onEquip(item.id)}
                            className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                          >
                            Equip
                          </button>
                        )}
                        {item.category === 'consumable' && (
                          <button
                            onClick={() => onUseConsumable(item.id)}
                            className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                          >
                            Use
                          </button>
                        )}
                        <button
                          onClick={() => onSellItem(item.id)}
                          disabled={!canSellHere}
                          title={!canSellHere ? 'Sell inside Capitals, Villages, Estates, or Guild Desk' : undefined}
                          className={`px-2.5 py-1 rounded border text-[11px] ${
                            canSellHere
                              ? 'border-slate-600 text-slate-200 hover:bg-slate-800 cursor-pointer'
                              : 'border-slate-800 text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          Sell 1
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

const StatRow: React.FC<{ label: string; value: string; color: string }> = ({ label, value, color }) => (
  <div className="flex justify-between">
    <span className="text-slate-400">{label}</span>
    <span className={`font-bold ${color}`}>{value}</span>
  </div>
);
