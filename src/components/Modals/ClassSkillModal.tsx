import React from 'react';
import { Check, Lock, Shield, Sparkles } from 'lucide-react';
import { CLASSES, ITEMS, QUESTS, TIER_COLORS } from '../../data/worldData';
import { PlayerState, WorldState } from '../../types/game';
import { canAscendClass, CLASS_TIER_ORDER, getItemCount, getPlayerPowerAndAuthority } from '../../utils/rpgLogic';
import { ModalShell } from './ModalShell';

interface ClassSkillModalProps {
  player: PlayerState;
  world: WorldState;
  onClose: () => void;
  onAscendClass: () => void;
  onUpgradeSkill: (nodeId: string) => void;
}

export const ClassSkillModal: React.FC<ClassSkillModalProps> = ({
  player,
  world,
  onClose,
  onAscendClass,
  onUpgradeSkill,
}) => {
  const cls = CLASSES[player.classId];
  const currentTierIdx = CLASS_TIER_ORDER.indexOf(player.classTier);
  const ascension = canAscendClass(player, world);
  const auth = getPlayerPowerAndAuthority(player, world);

  return (
    <ModalShell
      title={`${cls.name} Progression & Skill Tree`}
      subtitle={`Current Rank: ${player.classTier} (${cls.tiers[currentTierIdx].title}) · Available Skill Points: ${player.skillPoints}`}
      onClose={onClose}
    >
      <div className="space-y-6">
        {/* Authority & Power Banner */}
        <div className="rounded border border-sky-500/35 bg-[#0d111a] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <div className="text-xs font-bold text-slate-100">
                Authority Rank {auth.authorityRank}/5 · {auth.authorityTitle}
                {auth.hasRoyalSeal && <span className="ml-2 text-amber-300">(+1 Royal Seal Bonus)</span>}
              </div>
              <div className="text-[11px] text-slate-400">
                Higher Authority unlocks royal audiences, Grandmaster sparring insights, and legendary trade wares.
              </div>
            </div>
          </div>
          <div className="text-left sm:text-right font-mono-num shrink-0">
            <div className="text-sm font-bold text-amber-300">{auth.combatPower.toLocaleString()} PWR</div>
            <div className="text-[10px] text-sky-300">{auth.nextRankHint}</div>
          </div>
        </div>

        {/* Section 1: 5-Tier Class Ascension Ladder */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-100">Class Tier Ascension (Lower → Legendary)</h3>
            <span className="text-xs text-slate-400">Requires Level, Rare Dungeon Materials & Ascension Trial</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            {cls.tiers.map((t, idx) => {
              const unlocked = idx <= currentTierIdx;
              const isNext = idx === currentTierIdx + 1;
              const ts = TIER_COLORS[t.tier];
              const quest = t.questIdRequired ? QUESTS[t.questIdRequired] : null;
              const questDone = t.questIdRequired
                ? !!(world.activeQuests[t.questIdRequired]?.completed || world.activeQuests[t.questIdRequired]?.claimed)
                : true;

              return (
                <div
                  key={t.tier}
                  className={`rounded border p-3 flex flex-col justify-between gap-2 ${
                    unlocked ? `${ts.border} ${ts.bg}` : isNext ? 'border-amber-400/60 bg-[#151d2e]' : 'border-slate-800 bg-[#0d111a] opacity-70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-bold ${ts.text}`}>{t.tier}</span>
                      {unlocked ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-100 mt-1">{t.title}</div>
                    <div className="text-[11px] font-mono-num text-slate-300 mt-1">
                      +{t.statBonus.atk} ATK · +{t.statBonus.maxHp} HP
                    </div>

                    {!unlocked && (
                      <div className="mt-2 pt-2 border-t border-slate-700/60 space-y-1 text-[10px]">
                        <div className={player.level >= t.minLevel ? 'text-emerald-400' : 'text-rose-400'}>
                          Req Lv {t.minLevel} (You: {player.level})
                        </div>
                        {quest && (
                          <div className={questDone ? 'text-emerald-400' : 'text-amber-300'}>
                            Trial: {quest.title} {questDone ? '✓' : ''}
                          </div>
                        )}
                        {t.materialsRequired.map((m) => {
                          const have = getItemCount(player.inventory, m.itemId);
                          return (
                            <div key={m.itemId} className={have >= m.qty ? 'text-emerald-400' : 'text-slate-400'}>
                              {ITEMS[m.itemId]?.name}: {have}/{m.qty}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {isNext && (
                    <button
                      onClick={onAscendClass}
                      disabled={!ascension.canAscend}
                      className={`w-full py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                        ascension.canAscend
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      Ascend Now
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 2: Skill Tree */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-100">Combat Skill Tree</h3>
            <span className="text-xs font-mono-num text-amber-300">Skill Points: {player.skillPoints}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {cls.skillTree.map((node) => {
              const rank = player.skillRanks[node.id] || 0;
              const reqIdx = CLASS_TIER_ORDER.indexOf(node.tierReq);
              const tierUnlocked = currentTierIdx >= reqIdx;
              const canBuy = tierUnlocked && rank < node.maxRank && player.skillPoints >= node.cost;
              const ts = TIER_COLORS[node.tierReq];

              return (
                <div
                  key={node.id}
                  className={`rounded border p-3.5 flex flex-col justify-between gap-2 ${
                    tierUnlocked ? 'border-slate-700 bg-[#0d111a]' : 'border-slate-800 bg-[#0b0f17] opacity-60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-100">{node.name}</span>
                      <span className="text-xs font-mono-num text-amber-400">
                        Rank {rank}/{node.maxRank}
                      </span>
                    </div>
                    <div className={`text-[11px] mt-0.5 ${ts.text}`}>Requires {node.tierReq} Rank</div>
                    <p className="text-xs text-slate-300 mt-1.5">{node.description}</p>
                  </div>

                  <button
                    onClick={() => onUpgradeSkill(node.id)}
                    disabled={!canBuy}
                    className={`w-full py-1.5 rounded text-xs font-bold transition-colors ${
                      rank >= node.maxRank
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 cursor-default'
                        : canBuy
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {rank >= node.maxRank
                      ? 'Mastered'
                      : !tierUnlocked
                      ? `Locked (${node.tierReq})`
                      : `Train (${node.cost} SP)`}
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
