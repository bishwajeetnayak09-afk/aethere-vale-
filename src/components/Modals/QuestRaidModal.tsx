import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Flame, Navigation, ScrollText, Shield, Sparkles } from 'lucide-react';
import { FACTION_GUILDS, ITEMS, QUESTS, ZONES } from '../../data/worldData';
import { WorldState } from '../../types/game';
import { ModalShell } from './ModalShell';

interface QuestRaidModalProps {
  world: WorldState;
  onClose: () => void;
  onClaimQuest: (questId: string) => void;
  onTrackRaidRoute: () => void;
  onTrackEventZone: (zoneId: WorldState['trackedZoneId']) => void;
  onOpenWeeklyDungeon: () => void;
}

export const QuestRaidModal: React.FC<QuestRaidModalProps> = ({
  world,
  onClose,
  onClaimQuest,
  onTrackRaidRoute,
  onTrackEventZone,
  onOpenWeeklyDungeon,
}) => {
  const [filter, setFilter] = useState<'all' | 'guild' | 'npc' | 'ascension'>('all');
  const questList = Object.values(QUESTS).filter((q) => {
    if (filter === 'all') return true;
    if (filter === 'guild') {
      return (
        q.category === 'guild_merchant' ||
        q.category === 'guild_hunter' ||
        q.category === 'guild_mercenary' ||
        Boolean(q.guildId)
      );
    }
    if (filter === 'npc') {
      return q.category === 'npc' || q.category === 'bounty' || q.category === 'daily_raid' || q.category === 'world_event';
    }
    return q.category === filter;
  });

  const raidDoneToday = world.lastDailyRaidDay === world.dayNumber;
  const ev = world.worldEvent;

  return (
    <ModalShell
      title="Quests, Guild Contracts & World Events"
      subtitle={`Day ${world.dayNumber} · Dungeons Cleared: ${world.dungeonsCleared} · Enemies Slain: ${world.enemiesSlain}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Active Rare World Event Card */}
        <div
          className={`rounded border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            ev?.active
              ? ev.kind === 'abyss_raid'
                ? 'border-purple-500/60 bg-purple-950/30'
                : 'border-rose-500/60 bg-rose-950/30'
              : 'border-slate-800 bg-[#0d111a]'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <AlertTriangle className={`w-4 h-4 ${ev?.active ? 'text-rose-400' : 'text-slate-500'}`} />
              {ev?.active ? `ACTIVE WORLD EVENT: ${ev.title}` : 'World News: Borders Calm'}
            </div>
            <p className="text-xs text-slate-300">
              {ev?.active
                ? ev.description
                : 'No Kingdom War, Race War, Monster Raid, or Abyssal Rift is active today. Rare events trigger unpredictably across 7-day cycles (~4% chance).'}
            </p>
            {ev?.active && (
              <div className="text-[11px] font-mono-num text-amber-200">
                Epicenter: {ZONES[ev.targetZone]?.name} · Ends Day {ev.endsDay}
                {ev.raidWavesRemaining > 0 ? ` · ${ev.raidWavesRemaining} Raid Wave(s) Left` : ''}
              </div>
            )}
          </div>
          {ev?.active && (
            <button
              onClick={() => onTrackEventZone(ev.targetZone)}
              className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs shrink-0 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              Track Event Zone
            </button>
          )}
        </div>

        {/* Abyssal Sanctum + Weekly Dungeon + Dragon's Den Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded border border-violet-500/50 bg-[#131124] p-3.5 flex flex-col justify-between gap-2.5">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <Flame className="w-4 h-4 text-rose-400" />
                Abyssal Sanctum: Titan Malakor
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                NE Ashwood Rift · {raidDoneToday ? 'Cleared Today (Replayable)' : 'Daily Bounty Ready'} · Clears: {world.dailyRaidClears}
              </p>
              <p className="text-[11px] text-orange-300/90 mt-1">
                Dragon&apos;s Den Secret: {world.discoveredDragonsDen ? 'Discovered in Ashwood NE!' : 'Reach Hunter Guild Silver Rank to track Wyrm clues'}
              </p>
            </div>
            <button
              onClick={onTrackRaidRoute}
              className="w-full min-h-[38px] flex items-center justify-center gap-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              Track Ashwood Rift Route
            </button>
          </div>

          <div className="rounded border border-purple-500/45 bg-[#121626] p-3.5 flex flex-col justify-between gap-2.5">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-purple-300">
                <Sparkles className="w-4 h-4" />
                Weekly Rotating Rift Dungeon
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                High-stakes seasonal gauntlet for Master Guild champions &amp; Mythic relics.
              </p>
            </div>
            <button
              onClick={onOpenWeeklyDungeon}
              className="w-full min-h-[38px] rounded border border-purple-400/60 bg-purple-950/60 hover:bg-purple-900/60 text-purple-200 font-bold text-xs cursor-pointer"
            >
              Inspect Weekly Dungeon Portal
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-2">
          {(
            [
              ['all', 'All Quests'],
              ['guild', 'Faction Guilds'],
              ['npc', 'Kingdom & NPC'],
              ['ascension', 'Class Trials'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`min-h-[36px] px-3 py-1 rounded text-xs font-bold cursor-pointer ${
                filter === k
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0d111a] border border-slate-700 text-slate-300 hover:border-amber-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Quest Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {questList.map((q) => {
            const st = world.activeQuests[q.id] || { progress: 0, completed: false, claimed: false };
            const isAsc = q.category === 'ascension';
            const guildLocked = q.guildId && !world.factionGuilds?.[q.guildId]?.joined;

            return (
              <div
                key={q.id}
                className={`rounded border p-3.5 flex flex-col justify-between gap-2.5 ${
                  st.claimed
                    ? 'border-emerald-500/30 bg-[#0d1414] opacity-75'
                    : q.guildId
                    ? 'border-sky-500/40 bg-[#101828]'
                    : isAsc
                    ? 'border-amber-500/45 bg-[#151824]'
                    : 'border-slate-700 bg-[#0d111a]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                      {q.guildId ? (
                        <Shield className="w-3.5 h-3.5 text-sky-400" />
                      ) : (
                        <ScrollText className={`w-3.5 h-3.5 ${isAsc ? 'text-amber-400' : 'text-sky-400'}`} />
                      )}
                      {q.title}
                    </div>
                    <span className="text-[11px] font-mono-num text-slate-300">
                      {st.progress}/{q.targetQty}
                    </span>
                  </div>
                  <div className="text-[10px] text-amber-300/80 mt-0.5 uppercase tracking-wider">
                    {q.guildId
                      ? FACTION_GUILDS[q.guildId].name
                      : isAsc
                      ? 'Class Ascension Trial'
                      : 'Kingdom & NPC Quest'}
                  </div>
                  <p className="text-xs text-slate-300 mt-1.5">{q.description}</p>
                  <div className="text-[11px] font-mono-num text-emerald-400 mt-2">
                    +{q.rewardGold} G · +{q.rewardExp} EXP
                    {q.rewardGuildXp ? ` · +${q.rewardGuildXp} Guild XP` : ''}
                    {q.rewardItems ? ` · ${q.rewardItems.map((r) => `${r.qty}x ${ITEMS[r.itemId]?.name}`).join(', ')}` : ''}
                  </div>
                </div>

                {guildLocked ? (
                  <div className="text-[11px] text-rose-300 font-semibold">
                    Register at {FACTION_GUILDS[q.guildId!].name} to activate
                  </div>
                ) : st.claimed ? (
                  <div className="flex items-center gap-1 text-xs font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Claimed
                  </div>
                ) : st.completed ? (
                  <button
                    onClick={() => onClaimQuest(q.id)}
                    className="w-full min-h-[38px] py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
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
