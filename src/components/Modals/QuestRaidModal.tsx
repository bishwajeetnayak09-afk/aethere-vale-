import React from 'react';
import { CheckCircle2, Flame, Navigation, ScrollText } from 'lucide-react';
import { ITEMS, QUESTS } from '../../data/worldData';
import { WorldState } from '../../types/game';
import { ModalShell } from './ModalShell';

interface QuestRaidModalProps {
  world: WorldState;
  onClose: () => void;
  onClaimQuest: (questId: string) => void;
  onTrackRaidRoute: () => void;
}

export const QuestRaidModal: React.FC<QuestRaidModalProps> = ({
  world,
  onClose,
  onClaimQuest,
  onTrackRaidRoute,
}) => {
  const questList = Object.values(QUESTS);
  const raidDoneToday = world.lastDailyRaidDay === world.dayNumber;

  return (
    <ModalShell
      title="Quests, Ascension Trials & Daily Raid"
      subtitle={`Day ${world.dayNumber} · Dungeons Cleared: ${world.dungeonsCleared} · Enemies Slain: ${world.enemiesSlain}`}
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Daily Raid Banner */}
        <div className="rounded border border-violet-500/50 bg-gradient-to-r from-[#1a1333] to-[#111622] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold font-display text-amber-300">
              <Flame className="w-4 h-4 text-rose-400" />
              Daily World Raid: Abyssal Titan Malakor
            </div>
            <p className="text-xs text-slate-300">
              Travel overland into the Ashwood Borderlands NE Rift to confront Malakor for Abyssal Cores, Astral Crystals, and Sovereign Legendary gear.
            </p>
            <div className="text-[11px] font-mono-num text-violet-300">
              Total Raid Victories: {world.dailyRaidClears} · Status today: {raidDoneToday ? 'Cleared Today (Replayable for loot)' : 'Daily Bounty Ready'}
            </div>
          </div>
          <button
            onClick={onTrackRaidRoute}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs shrink-0 cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5" />
            Track Raid Route
          </button>
        </div>

        {/* Quest List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {questList.map((q) => {
            const st = world.activeQuests[q.id] || { progress: 0, completed: false, claimed: false };
            const isAsc = q.category === 'ascension';
            return (
              <div
                key={q.id}
                className={`rounded border p-3.5 flex flex-col justify-between gap-2.5 ${
                  st.claimed
                    ? 'border-emerald-500/30 bg-[#0d1414] opacity-75'
                    : isAsc
                    ? 'border-amber-500/45 bg-[#151824]'
                    : 'border-slate-700 bg-[#0d111a]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                      <ScrollText className={`w-3.5 h-3.5 ${isAsc ? 'text-amber-400' : 'text-sky-400'}`} />
                      {q.title}
                    </div>
                    <span className="text-[11px] font-mono-num text-slate-300">
                      {st.progress}/{q.targetQty}
                    </span>
                  </div>
                  <div className="text-[10px] text-amber-300/80 mt-0.5 uppercase tracking-wider">
                    {isAsc ? 'Class Ascension Trial' : 'Kingdom Favor'}
                  </div>
                  <p className="text-xs text-slate-300 mt-1.5">{q.description}</p>
                  <div className="text-[11px] font-mono-num text-emerald-400 mt-2">
                    +{q.rewardGold} G · +{q.rewardExp} EXP
                    {q.rewardItems ? ` · ${q.rewardItems.map((r) => `${r.qty}x ${ITEMS[r.itemId]?.name}`).join(', ')}` : ''}
                  </div>
                </div>

                {st.claimed ? (
                  <div className="flex items-center gap-1 text-xs font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Claimed
                  </div>
                ) : st.completed ? (
                  <button
                    onClick={() => onClaimQuest(q.id)}
                    className="w-full py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Claim Quest Reward
                  </button>
                ) : (
                  <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.min(100, (st.progress / Math.max(1, q.targetQty)) * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </ModalShell>
  );
};
