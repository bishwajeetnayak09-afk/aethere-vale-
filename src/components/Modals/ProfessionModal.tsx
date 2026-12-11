import React, { useState } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Coins, FlaskConical, Hammer, Scale, Wrench } from 'lucide-react';
import { ITEMS, RECIPES, SHOP_STOCK_BY_ZONE, TIER_COLORS, TRADE_PRODUCER_MAP, ZONES } from '../../data/worldData';
import { EquipSlot, PlayerState, WorldState } from '../../types/game';
import { getDerivedStats, getDurabilityRatio, getItemCount, getItemMarketPrice, getRepairInfo } from '../../utils/rpgLogic';
import { ModalShell } from './ModalShell';

interface ProfessionModalProps {
  player: PlayerState;
  world: WorldState;
  initialTab?: 'blacksmith' | 'alchemist' | 'merchant' | 'repairs';
  onClose: () => void;
  onCraftRecipe: (recipeId: string) => void;
  onBuyItem: (itemId: string) => void;
  onSellItem: (itemId: string) => void;
  onSellAllItem: (itemId: string) => void;
  onRepairEquipment: (isDwarvenSmith: boolean) => void;
}

export const ProfessionModal: React.FC<ProfessionModalProps> = ({
  player,
  world,
  initialTab = 'blacksmith',
  onClose,
  onCraftRecipe,
  onBuyItem,
  onSellItem,
  onSellAllItem,
  onRepairEquipment,
}) => {
  const [tab, setTab] = useState<'blacksmith' | 'alchemist' | 'merchant' | 'repairs'>(initialTab);
  const stats = getDerivedStats(player, world);

  const profRecipes = RECIPES.filter((r) => r.profession === tab);
  const currentProf = tab === 'blacksmith' ? player.professions.blacksmith : player.professions.alchemist;

  const zoneMarketId = world.marketPrices[player.zone] ? player.zone : 'solgard';
  const shopItems = SHOP_STOCK_BY_ZONE[zoneMarketId] || SHOP_STOCK_BY_ZONE.solgard || [];
  const tradeGoods = Object.keys(TRADE_PRODUCER_MAP);

  const isDwarvenForgeZone =
    player.zone === 'ironpeak' || player.zone === 'fief_goldvein' || player.zone === 'guild_castle';
  const repairInfo = getRepairInfo(player, world, isDwarvenForgeZone);
  const dur = player.durability || { weapon: 85, weaponMax: 85, armor: 85, armorMax: 85, ring: 85, ringMax: 85 };

  const sellableMaterials = player.inventory.filter((entry) => {
    const item = ITEMS[entry.itemId];
    return item && item.category === 'material' && entry.qty > 0;
  });

  return (
    <ModalShell
      title="Professions, Repairs & Regional Market"
      subtitle={`Gold: ${player.gold} G · Blacksmith Lv ${player.professions.blacksmith.level} · Alchemist Lv ${player.professions.alchemist.level} · Merchant Lv ${player.professions.merchant.level}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          <TabBtn
            active={tab === 'blacksmith'}
            icon={<Hammer className="w-4 h-4" />}
            label={`Blacksmith (Lv ${player.professions.blacksmith.level})`}
            onClick={() => setTab('blacksmith')}
          />
          <TabBtn
            active={tab === 'repairs'}
            icon={<Wrench className="w-4 h-4" />}
            label="Blacksmith Repairs"
            onClick={() => setTab('repairs')}
          />
          <TabBtn
            active={tab === 'alchemist'}
            icon={<FlaskConical className="w-4 h-4" />}
            label={`Alchemist (Lv ${player.professions.alchemist.level})`}
            onClick={() => setTab('alchemist')}
          />
          <TabBtn
            active={tab === 'merchant'}
            icon={<Scale className="w-4 h-4" />}
            label={`Market & Trade (Lv ${player.professions.merchant.level})`}
            onClick={() => setTab('merchant')}
          />
        </div>

        {(tab === 'blacksmith' || tab === 'alchemist') && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {profRecipes.map((rec) => {
              const out = ITEMS[rec.outputItemId];
              const ts = TIER_COLORS[out.tier];
              const meetsLvl = currentProf.level >= rec.minProfLevel;
              const meetsGold = player.gold >= rec.goldCost;
              const meetsIngs = rec.ingredients.every((ing) => getItemCount(player.inventory, ing.itemId) >= ing.qty);
              const canCraft = meetsLvl && meetsGold && meetsIngs;

              return (
                <div key={rec.id} className={`rounded border p-3.5 bg-[#0d111a] flex flex-col justify-between gap-3 ${ts.border}`}>
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm font-bold ${ts.text}`}>
                        {out.name} {rec.outputQty > 1 ? `x${rec.outputQty}` : ''}
                      </span>
                      <span className="text-[11px] font-mono-num text-slate-400">
                        {out.tier} · Req Lv {rec.minProfLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{out.description}</p>
                    <div className="mt-2.5 space-y-1 text-xs font-mono-num">
                      {rec.ingredients.map((ing) => {
                        const have = getItemCount(player.inventory, ing.itemId);
                        return (
                          <div key={ing.itemId} className="flex justify-between">
                            <span className="text-slate-300">{ITEMS[ing.itemId]?.name}</span>
                            <span className={have >= ing.qty ? 'text-emerald-400' : 'text-rose-400'}>
                              {have}/{ing.qty}
                            </span>
                          </div>
                        );
                      })}
                      <div className="flex justify-between">
                        <span className="text-slate-300">Crafting Fee</span>
                        <span className={meetsGold ? 'text-amber-400' : 'text-rose-400'}>{rec.goldCost} G</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => onCraftRecipe(rec.id)}
                    disabled={!canCraft}
                    className={`w-full min-h-[40px] py-2 rounded text-xs font-bold transition-colors ${
                      canCraft
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {!meetsLvl ? `Requires Profession Lv ${rec.minProfLevel}` : canCraft ? `Craft (+${rec.expGain} Prof EXP)` : 'Missing Materials / Gold'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'repairs' && (
          <div className="space-y-4">
            <div
              className={`rounded border p-4 space-y-2 ${
                isDwarvenForgeZone ? 'border-emerald-500/45 bg-emerald-950/20' : 'border-amber-500/45 bg-[#0d111a]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-amber-300">
                  {isDwarvenForgeZone ? 'Dwarven Master Runeforge (100% Full Restoration)' : 'Town Blacksmith Anvil'}
                </span>
                {repairInfo.discountPct > 0 && (
                  <span className="text-xs font-mono-num text-emerald-400">
                    Hunter Guild Discount: -{repairInfo.discountPct}%
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {isDwarvenForgeZone
                  ? 'Dwarven Runesmiths restore Unique, Legendary, and Mythic gear cleanly back to 100% peak durability with zero degradation.'
                  : 'Standard blacksmiths struggle with Unique, Legendary, and Mythic alloys—emergency repairs restore durability up to 75% max cap. Visit Ironpeak Citadel, Goldvein Manor, or Grand Guild Hall for full Dwarven restoration!'}
              </p>

              {repairInfo.restrictedByWar && (
                <div className="rounded border border-rose-500/60 bg-rose-950/45 p-3 flex items-start gap-2 text-xs text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>
                    Racial Tensions Embargo Active! Dwarven smiths currently refuse non-Dwarven clients unless you hold Silver+ Guild Rank or 40+ Ironpeak Reputation.
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['weapon', 'armor', 'ring'] as EquipSlot[]).map((slot) => {
                const id = player.equipment[slot];
                const item = id ? ITEMS[id] : null;
                const cur = slot === 'weapon' ? dur.weapon : slot === 'armor' ? dur.armor : dur.ring;
                const max = slot === 'weapon' ? dur.weaponMax : slot === 'armor' ? dur.armorMax : dur.ringMax;
                const pct = Math.round(getDurabilityRatio(cur, max) * 100);
                return (
                  <div key={slot} className="rounded border border-slate-700 bg-[#0d111a] p-3.5 space-y-2">
                    <div className="text-[11px] uppercase text-slate-400">{slot}</div>
                    <div className={`text-xs font-bold ${item ? TIER_COLORS[item.tier].text : 'text-slate-500'}`}>
                      {item ? `${item.name} (${item.tier})` : 'Empty'}
                    </div>
                    {item && (
                      <>
                        <div className="flex justify-between text-xs font-mono-num">
                          <span className="text-slate-400">Condition</span>
                          <span className={pct < 20 ? 'text-rose-400 font-bold' : pct < 50 ? 'text-amber-300' : 'text-emerald-300'}>
                            {Math.round(cur)}/{max} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded bg-slate-900 overflow-hidden">
                          <div
                            className={`h-full ${pct < 20 ? 'bg-rose-500' : pct < 50 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {pct < 20 ? 'CRITICAL: -50% gear stats' : pct < 50 ? 'Worn: -20% gear stats' : 'Full Combat Efficiency'}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => onRepairEquipment(isDwarvenForgeZone)}
              disabled={repairInfo.restrictedByWar || repairInfo.missingPoints === 0 || player.gold < repairInfo.totalCost}
              className={`w-full min-h-[46px] rounded font-bold text-sm transition-colors ${
                repairInfo.restrictedByWar || repairInfo.missingPoints === 0 || player.gold < repairInfo.totalCost
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
              }`}
            >
              {repairInfo.restrictedByWar
                ? 'Refused During Racial Conflict'
                : repairInfo.missingPoints === 0
                ? 'All Equipped Gear at Maximum Condition'
                : `Repair All Equipment (${repairInfo.totalCost} G)`}
            </button>
          </div>
        )}

        {tab === 'merchant' && (
          <div className="space-y-5">
            {/* Sell Monster Materials & Salvage */}
            <div className="rounded border border-amber-500/35 bg-[#0d111a] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
                  <Coins className="w-4 h-4" />
                  Sell Monster Materials, Herbs &amp; Ores ({ZONES[zoneMarketId].name})
                </div>
                <span className="text-xs text-emerald-400 font-mono-num">
                  Merchant Bonus: +{Math.round((stats.tradeMult - 1) * 100)}%
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Defeated monsters drop raw pelts, cores, scales, ores, and herbs instead of coins. Trade across cities where demand runs highest!
              </p>

              {sellableMaterials.length === 0 ? (
                <div className="rounded border border-slate-800 bg-[#121826] p-4 text-center text-xs text-slate-400">
                  No monster materials or ores in your satchel yet. Hunt in Forest border wilds or Dungeons to gather sellable drops!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {sellableMaterials.map((entry) => {
                    const item = ITEMS[entry.itemId];
                    if (!item) return null;
                    const ts = TIER_COLORS[item.tier];
                    const unitPrice = getItemMarketPrice(item.id, zoneMarketId, world, true, stats.tradeMult);
                    const totalPrice = unitPrice * entry.qty;
                    const mult = world.marketPrices[zoneMarketId]?.[item.id]?.multiplier || 1;
                    return (
                      <div key={entry.itemId} className={`rounded border p-3 bg-[#121826] flex flex-col justify-between gap-2 ${ts.border}`}>
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-bold ${ts.text}`}>
                              {item.name} (x{entry.qty})
                            </span>
                            <span className={`text-[11px] font-mono-num ${mult >= 1.12 ? 'text-emerald-400' : 'text-amber-300'}`}>
                              {Math.round(mult * 100)}% Demand
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{item.description}</p>
                        </div>
                        <div className="flex gap-2 pt-1.5 border-t border-slate-800">
                          <button
                            onClick={() => onSellItem(item.id)}
                            className="flex-1 min-h-[38px] py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Sell 1 (+{unitPrice} G)
                          </button>
                          {entry.qty > 1 && (
                            <button
                              onClick={() => onSellAllItem(item.id)}
                              className="flex-1 min-h-[38px] py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                            >
                              Sell All (+{totalPrice} G)
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Real-Time Trade Goods */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-slate-100">
                  Regional Caravan Trade Exchange ({ZONES[zoneMarketId].name})
                </h3>
                <span className="text-xs text-amber-300 font-mono-num">
                  Spread Rule: Local Sell &lt; Local Buy
                </span>
              </div>
              <p className="text-xs text-slate-400 mb-3">
                Earn merchant profits by buying low in producer towns and hauling cargo overland by Horse or Carriage to high-demand cities!
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {tradeGoods.map((tId) => {
                  const item = ITEMS[tId];
                  const market = world.marketPrices[zoneMarketId]?.[tId] || { multiplier: 1, trend: 'flat' };
                  const buyPrice = getItemMarketPrice(tId, zoneMarketId, world, false, stats.tradeMult);
                  const sellPrice = getItemMarketPrice(tId, zoneMarketId, world, true, stats.tradeMult);
                  const owned = getItemCount(player.inventory, tId);
                  const producer = ZONES[TRADE_PRODUCER_MAP[tId]].name;

                  return (
                    <div key={tId} className="rounded border border-slate-700 bg-[#0d111a] p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-100">{item.name}</span>
                          <span
                            className={`flex items-center gap-0.5 text-xs font-mono-num ${
                              market.multiplier >= 1.15 ? 'text-emerald-400' : 'text-sky-400'
                            }`}
                          >
                            {market.trend === 'up' ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                            {Math.round(market.multiplier * 100)}%
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Producer: {producer} · Owned: <span className="text-amber-300 font-mono-num">{owned}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                        <button
                          onClick={() => onBuyItem(tId)}
                          disabled={player.gold < buyPrice}
                          className={`flex-1 min-h-[38px] py-1.5 rounded text-xs font-bold ${
                            player.gold >= buyPrice
                              ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          Buy ({buyPrice} G)
                        </button>
                        <button
                          onClick={() => onSellItem(tId)}
                          disabled={owned <= 0}
                          className={`flex-1 min-h-[38px] py-1.5 rounded text-xs font-bold ${
                            owned > 0
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          Sell ({sellPrice} G)
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Local General Shop */}
            <div>
              <h3 className="text-sm font-bold text-slate-100 mb-2">Local Supplies &amp; Gear</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {shopItems
                  .filter((id) => ITEMS[id]?.category !== 'trade_good')
                  .map((id) => {
                    const item = ITEMS[id];
                    if (!item) return null;
                    const ts = TIER_COLORS[item.tier];
                    const buyPrice = getItemMarketPrice(id, zoneMarketId, world, false, stats.tradeMult);
                    return (
                      <div key={id} className={`rounded border p-3 bg-[#0d111a] flex flex-col justify-between gap-2 ${ts.border}`}>
                        <div>
                          <div className={`text-xs font-bold ${ts.text}`}>{item.name}</div>
                          <p className="text-[11px] text-slate-400 mt-1">{item.description}</p>
                        </div>
                        <button
                          onClick={() => onBuyItem(id)}
                          disabled={player.gold < buyPrice}
                          className={`w-full min-h-[38px] py-1.5 rounded text-xs font-bold ${
                            player.gold >= buyPrice
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          Buy ({buyPrice} G)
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

const TabBtn: React.FC<{ active: boolean; icon: React.ReactNode; label: string; onClick: () => void }> = ({
  active,
  icon,
  label,
  onClick,
}) => (
  <button
    onClick={onClick}
    className={`min-h-[40px] flex items-center gap-2 px-3.5 py-2 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
      active ? 'bg-amber-500 text-slate-950' : 'bg-[#0d111a] border border-slate-700 text-slate-300 hover:border-slate-500'
    }`}
  >
    {icon}
    {label}
  </button>
);
