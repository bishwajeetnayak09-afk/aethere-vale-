import React, { useEffect, useRef, useState } from 'react';
import {
  Coins,
  Crown,
  Gift,
  Heart,
  Lock,
  MessageCircle,
  Moon,
  ScrollText,
  Shield,
  ShoppingBag,
  Sparkles,
  Sun,
  Utensils,
  Wrench,
} from 'lucide-react';
import { FIEF_PROVINCES, ITEMS, NPCS, QUESTS, TIER_COLORS } from '../../data/worldData';
import { getNpcSprite } from '../../engine/pixelSprites';
import { PlayerState, WorldState } from '../../types/game';
import {
  DAILY_GIFT_CAP,
  getDerivedStats,
  getGiftsGivenToday,
  getItemCount,
  getItemMarketPrice,
  getDayPhaseInfo,
  getNpcScheduleStatus,
  getPlayerPowerAndAuthority,
  isOppositeSexRomanceEligible,
} from '../../utils/rpgLogic';
import { ModalShell } from './ModalShell';

interface NpcDialogueModalProps {
  npcId: string;
  player: PlayerState;
  world: WorldState;
  onClose: () => void;
  onGiveGift: (npcId: string, itemId: string) => string;
  onProposeMarriage: (npcId: string) => void;
  onClaimQuest: (questId: string) => void;
  onOpenMarket: () => void;
  onOpenRepairs: () => void;
  onOpenStables: () => void;
  onTalkTopic: (npcId: string, topicKey: string, trustBonus: number, loveBonus?: number) => void;
  onBuyFromNpc: (npcId: string, itemId: string, price: number) => void;
  onSellToNpc: (itemId: string) => void;
  onInnRest: () => void;
  onSleepUntilDawn: (cost: number) => void;
  onDevelopFief: (npcId: string, fiefId: string) => void;
}

export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({
  npcId,
  player,
  world,
  onClose,
  onGiveGift,
  onProposeMarriage,
  onClaimQuest,
  onOpenMarket,
  onOpenRepairs,
  onOpenStables,
  onTalkTopic,
  onBuyFromNpc,
  onSellToNpc,
  onInnRest,
  onSleepUntilDawn,
  onDevelopFief,
}) => {
  const npc = NPCS[npcId];
  const portraitRef = useRef<HTMLCanvasElement | null>(null);
  const [replyText, setReplyText] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'talk' | 'trade'>('talk');

  const trust = world.npcTrust[npcId] || 0;
  const love = world.npcLove?.[npcId] || 0;
  const giftsGivenToday = getGiftsGivenToday(world, npcId);
  const isMarried = world.marriedNpcId === npcId;
  const hasRing = getItemCount(player.inventory, 'gift_ring_eternity') > 0;
  const npcQuest = npc?.questId ? QUESTS[npc.questId] : null;
  const questState = npcQuest ? world.activeQuests[npcQuest.id] : null;

  const auth = getPlayerPowerAndAuthority(player, world);
  const derived = getDerivedStats(player, world);
  const hasAuthority = !npc || isMarried || auth.authorityRank >= npc.requiredAuthority;
  const sched = npc
    ? getNpcScheduleStatus(npc, world.worldTimeSeconds)
    : { isAwake: true, label: 'Awake', sleepHoursText: '', activityText: '' };

  const isChild =
    npc?.familyRole === 'child' ||
    npc?.familyRole === 'prince' ||
    npc?.familyRole === 'princess' ||
    npc?.familyRole === 'noble_heir';

  useEffect(() => {
    const c = portraitRef.current;
    if (!c || !npc) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    const spr = getNpcSprite(
      npc.id,
      npc.shirtColor,
      npc.hairColor,
      npc.skinColor,
      npc.race,
      npc.socialRank,
      0,
      npc.accentColor,
      npc.gender || 'male',
      isChild
    );
    ctx.drawImage(spr, 4, 4, 72, 72);
  }, [npc, isChild]);

  if (!npc) return null;

  const rankLabel = npc.socialRank.charAt(0).toUpperCase() + npc.socialRank.slice(1);
  const raceLabel = npc.race.charAt(0).toUpperCase() + npc.race.slice(1);
  const genderBadge = npc.gender === 'female' ? '♀ Female' : '♂ Male';
  const romanceEligible = isOppositeSexRomanceEligible(player, npc);
  const queenStoryReady =
    npc.id !== 'queen_isolde' ||
    world.queenStoryUnlocked ||
    Boolean(world.activeQuests['royal_queen_widow_trial']?.claimed);

  const baseDialogue = !hasAuthority
    ? npc.dialogueLowAuthority || `Stand aside, adventurer. Only Authority Rank ${npc.requiredAuthority} or higher may address ${npc.name}.`
    : isMarried
    ? npc.dialogueMarried
    : trust >= 65
    ? npc.dialogueHighTrust
    : npc.dialogueGreeting;

  const giftableItems = player.inventory.filter((e) => {
    const item = ITEMS[e.itemId];
    return item && e.qty > 0 && item.id !== 'gift_ring_eternity' && item.id !== 'royal_seal';
  });

  const sellableItems = player.inventory.filter((e) => {
    const item = ITEMS[e.itemId];
    return item && item.id !== 'royal_seal' && item.baseValue > 0;
  });

  const discussed = world.discussedTopics || [];
  const trustDiscount = Math.max(0.85, 1 - Math.min(100, trust) * 0.0012);

  const dayPhase = getDayPhaseInfo(world.worldTimeSeconds);
  const timeGreeting =
    dayPhase.phase === 'Morning'
      ? 'Morning deliveries and sunrise patrols are already underway'
      : dayPhase.phase === 'Noon'
      ? 'The midday sun stands high above bustling market stalls'
      : dayPhase.phase === 'Afternoon'
      ? 'Afternoon trade is brisk across the avenues'
      : dayPhase.phase === 'Evening'
      ? 'Warm sunset fades as lanterns flicker alight along the walls'
      : 'Lanterns are lit for the night watch—stay sharp after dark';

  const handleChat = () => {
    const lines = [
      `${timeGreeting} here in ${npc.zone.toUpperCase()}.`,
      npc.transport === 'carriage'
        ? 'A noble does not walk dusty stone roads—our gilded coach keeps our house robes spotless and our purse guarded.'
        : npc.transport === 'wagon'
        ? 'My cargo axles creak under fresh stock, so check my Trade tab before I roll on!'
        : `Keep raising your Power (${auth.combatPower.toLocaleString()})—every trial brings you closer to Legendary.`,
      isMarried
        ? 'Knowing you come home safe makes every day in Aethervale worth living.'
        : npc.favoriteGifts.length > 0
        ? `Rumors say I deeply appreciate ${npc.favoriteGifts.map((id) => ITEMS[id]?.name).join(' or ')}.`
        : 'Earn greater Authority across the realms and true legends will heed your call.',
    ];
    setReplyText(lines[Math.floor(Math.random() * lines.length)]);
  };

  const spousePartner = npc.spouseId ? NPCS[npc.spouseId] : null;
  const familyNote =
    npc.familyRole === 'prince'
      ? 'Royal Crown Prince'
      : npc.familyRole === 'princess'
      ? 'Royal Princess'
      : npc.familyRole === 'noble_heir'
      ? 'Hereditary Noble Heir'
      : npc.familyRole === 'child'
      ? 'Village Youth'
      : spousePartner
      ? `Spouse of ${spousePartner.name}`
      : null;

  return (
    <ModalShell
      title={`${npc.name} (Lv ${npc.level})`}
      subtitle={`${genderBadge} · ${npc.occupation || npc.title} · ${raceLabel} ${rankLabel} · ${npc.powerRating.toLocaleString()} PWR`}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Authority & Gender & Schedule Strip */}
        <div
          className={`rounded border px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
            hasAuthority
              ? 'border-sky-500/35 bg-sky-950/25 text-sky-200'
              : 'border-rose-500/50 bg-rose-950/35 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-1.5 font-semibold">
            {hasAuthority ? <Shield className="w-3.5 h-3.5 text-sky-400" /> : <Lock className="w-3.5 h-3.5 text-rose-400" />}
            <span>
              Auth Rank {auth.authorityRank}/5 · {auth.combatPower.toLocaleString()} PWR
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
            <span
              className={`px-2 py-0.5 rounded border font-bold ${
                npc.gender === 'female'
                  ? 'border-rose-400/50 bg-rose-950/50 text-rose-200'
                  : 'border-sky-400/50 bg-sky-950/50 text-sky-200'
              }`}
            >
              {genderBadge}
            </span>
            {familyNote && (
              <span className="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-950/35 text-amber-200">
                {familyNote}
              </span>
            )}
            <span
              className={`px-2 py-0.5 rounded border ${
                !sched.isAwake
                  ? 'border-indigo-500/40 bg-indigo-950/50 text-indigo-300'
                  : 'border-emerald-500/35 bg-emerald-950/35 text-emerald-300'
              }`}
            >
              {sched.label}
            </span>
          </div>
        </div>

        {/* Portrait, Dialogue, Trust & Romance Love Bar */}
        <div className="flex flex-col sm:flex-row gap-4 rounded border border-slate-700 bg-[#0d111a] p-4">
          <div className="w-20 h-20 rounded border border-amber-500/40 bg-[#182032] flex items-center justify-center shrink-0">
            <canvas ref={portraitRef} width={80} height={80} className="pixelated" />
          </div>
          <div className="flex-1 space-y-2.5">
            <p className="text-sm text-slate-200 leading-relaxed">
              “{!sched.isAwake ? `Zzz... (${npc.name} is fast asleep until morning)` : replyText || baseDialogue}”
            </p>
            {npc.backstory && (
              <div className="rounded border border-slate-800 bg-[#121826] px-3 py-2 text-[11px] text-slate-300 leading-relaxed">
                <span className="font-bold text-amber-300">Background: </span>
                {npc.backstory}
              </div>
            )}
            {hasAuthority && sched.isAwake && !isChild && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div>
                  <div className="flex justify-between text-[11px] font-mono-num text-amber-300 mb-1">
                    <span>Familiarity / Trust</span>
                    <span>{trust} / 100</span>
                  </div>
                  <div className="h-2 w-full rounded-sm bg-slate-800 overflow-hidden">
                    <div className="h-full bg-amber-400 transition-[width] duration-200" style={{ width: `${Math.min(100, trust)}%` }} />
                  </div>
                </div>
                {romanceEligible && (
                  <div>
                    <div className="flex justify-between text-[11px] font-mono-num text-rose-300 mb-1">
                      <span className="flex items-center gap-1">
                        <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
                        Love Bar (Need &gt;80%)
                      </span>
                      <span>{love}%</span>
                    </div>
                    <div className="h-2 w-full rounded-sm bg-slate-800 overflow-hidden">
                      <div className="h-full bg-rose-500 transition-[width] duration-200" style={{ width: `${Math.min(100, love)}%` }} />
                    </div>
                  </div>
                )}
              </div>
            )}
            {npc.marriageable && romanceEligible && npc.spouseBuffText && (
              <div className="text-[11px] text-rose-300/90">Marriage Perk: {npc.spouseBuffText}</div>
            )}
          </div>
        </div>

        {/* Sleeping Lockout vs Authority Gate vs Active Actions */}
        {!sched.isAwake ? (
          <div className="rounded border border-indigo-500/45 bg-[#12172a] p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-indigo-300">
              <Moon className="w-4 h-4" />
              Resting Indoors ({sched.sleepHoursText})
            </div>
            <p className="text-xs text-slate-300">
              {npc.name} is asleep behind shuttered doors. Rest at an Innkeeper or your Homestead Bed until dawn (06:00 AM).
            </p>
          </div>
        ) : !hasAuthority ? (
          <div className="rounded border border-rose-500/40 bg-[#131926] p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-rose-300">
              <Lock className="w-4 h-4" />
              Audience Locked — Authority Rank {npc.requiredAuthority} Required
            </div>
            <div className="text-xs text-amber-300 font-mono-num">
              {auth.nextRankHint} · Or carry a Royal Audience Seal (+1 Rank).
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-slate-700 pb-2">
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab('talk')}
                  className={`min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold cursor-pointer ${
                    activeTab === 'talk'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0d111a] text-slate-300 border border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Talk, Gifts &amp; Quests
                </button>
                <button
                  onClick={() => setActiveTab('trade')}
                  className={`min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold cursor-pointer ${
                    activeTab === 'trade'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0d111a] text-slate-300 border border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Trade ({npc.tradeItems?.length || 0})
                </button>
              </div>
              <div className="text-xs font-mono-num text-amber-400">Gold: {player.gold} G</div>
            </div>

            {activeTab === 'talk' ? (
              <div className="space-y-4">
                {npc.dialogueTopics && npc.dialogueTopics.length > 0 && (
                  <div className="rounded border border-slate-700 bg-[#0d111a] p-3.5 space-y-2">
                    <div className="text-xs font-bold text-amber-300">Meaningful Topics</div>
                    <div className="flex flex-wrap gap-2">
                      {npc.dialogueTopics.map((tp) => {
                        const topicKey = `${npcId}:${tp.id}`;
                        const seen = discussed.includes(topicKey);
                        const reqAuth = tp.minAuthority || 1;
                        const lockedTopic = auth.authorityRank < reqAuth;
                        return (
                          <button
                            key={tp.id}
                            disabled={lockedTopic}
                            onClick={() => {
                              setReplyText(tp.response);
                              if (!seen && (tp.trustBonus || tp.loveBonus)) {
                                onTalkTopic(npcId, topicKey, tp.trustBonus || 0, tp.loveBonus || 0);
                              }
                            }}
                            className={`min-h-[38px] px-3 py-1.5 rounded border text-xs font-semibold transition-colors ${
                              lockedTopic
                                ? 'border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed'
                                : seen
                                ? 'border-slate-700 bg-[#151c2c] text-slate-300 hover:border-amber-400 cursor-pointer'
                                : 'border-amber-500/45 bg-amber-950/25 text-amber-200 hover:border-amber-300 cursor-pointer'
                            }`}
                          >
                            {lockedTopic ? `[Auth ${reqAuth}] ` : ''}
                            {tp.label}
                            {!seen && !lockedTopic && tp.loveBonus
                              ? ` (+${tp.loveBonus}% Love)`
                              : !seen && !lockedTopic && tp.trustBonus
                              ? ` (+${tp.trustBonus} Trust)`
                              : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleChat}
                    className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded border border-slate-600 bg-[#0d111a] hover:border-amber-400 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Small Talk
                  </button>

                  {npc.role === 'innkeeper' && (
                    <>
                      <button
                        onClick={() => {
                          onInnRest();
                          setReplyText('Enjoy a warm hearth and hot roast! Full HP & MP restored.');
                        }}
                        className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                      >
                        <Utensils className="w-3.5 h-3.5" />
                        Rest &amp; Feast (15 G)
                      </button>
                      <button
                        onClick={() => {
                          onSleepUntilDawn(15);
                          setReplyText('Fresh linen and quiet dreams—welcome to crisp morning dawn!');
                        }}
                        className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                      >
                        <Sun className="w-3.5 h-3.5" />
                        Sleep Until Dawn (15 G)
                      </button>
                    </>
                  )}

                  {(npc.role === 'blacksmith' || npc.isDwarvenSmith) && (
                    <button
                      onClick={() => {
                        onClose();
                        onOpenRepairs();
                      }}
                      className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      {npc.isDwarvenSmith ? 'Dwarven Runeforge (100% Repair)' : 'Repair Equipment'}
                    </button>
                  )}

                  {npc.role === 'stablemaster' && (
                    <button
                      onClick={() => {
                        onClose();
                        onOpenStables();
                      }}
                      className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Stables: Horses &amp; Carriages
                    </button>
                  )}

                  {npc.role === 'merchant' && (
                    <button
                      onClick={() => {
                        onClose();
                        onOpenMarket();
                      }}
                      className="min-h-[40px] px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Open Regional Market
                    </button>
                  )}

                  {romanceEligible && !isMarried && (
                    <button
                      onClick={() => onProposeMarriage(npcId)}
                      disabled={love <= 80 || !hasRing || !queenStoryReady || !!world.marriedNpcId}
                      className={`min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded text-xs font-bold ${
                        love > 80 && hasRing && queenStoryReady && !world.marriedNpcId
                          ? 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
                          : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" />
                      {world.marriedNpcId
                        ? 'Already Married'
                        : !queenStoryReady
                        ? 'Complete Fallen Crown Quest First'
                        : love <= 80
                        ? `Propose Marriage (Love >80%, Now ${love}%)`
                        : !hasRing
                        ? 'Need Ring of Eternity'
                        : 'Propose Marriage!'}
                    </button>
                  )}
                </div>

                {/* Noble Fief Governance */}
                {npc.governsFief && FIEF_PROVINCES[npc.governsFief] && (() => {
                  const fiefMeta = FIEF_PROVINCES[npc.governsFief];
                  const curTier = world.fiefDevelopment?.[npc.governsFief] || 1;
                  const isMax = curTier >= 3;
                  const upgradeCost = fiefMeta.upgradeCosts[curTier - 1] || 0;
                  const canAffordUpgrade = !isMax && player.gold >= upgradeCost;

                  return (
                    <div className="rounded border border-purple-500/40 bg-[#121628] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-purple-300">
                          <Crown className="w-4 h-4 text-amber-400" />
                          Province Governance: {fiefMeta.tierNames[curTier - 1]}
                        </div>
                        <span className="text-[11px] font-mono-num text-amber-300">Tier {curTier}/3</span>
                      </div>
                      <p className="text-xs text-slate-300">{fiefMeta.tierDescriptions[curTier - 1]}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-emerald-400">Specialty: {fiefMeta.specialty}</span>
                        {isMax ? (
                          <span className="text-xs font-bold text-emerald-400">Golden Age Complete</span>
                        ) : (
                          <button
                            onClick={() => {
                              onDevelopFief(npcId, npc.governsFief!);
                              setReplyText(`${fiefMeta.tierNames[curTier]} rises across our hereditary estate!`);
                            }}
                            disabled={!canAffordUpgrade}
                            className={`px-3.5 py-1.5 rounded text-xs font-bold ${
                              canAffordUpgrade
                                ? 'bg-purple-500 hover:bg-purple-400 text-white cursor-pointer'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            Develop Tier {curTier + 1} ({upgradeCost} G)
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Personal NPC Quest */}
                {npcQuest && questState && (
                  <div className="rounded border border-slate-700 bg-[#0d111a] p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                        <ScrollText className="w-4 h-4" />
                        {npcQuest.title}
                      </div>
                      <span className="text-xs font-mono-num text-slate-300">
                        {questState.progress}/{npcQuest.targetQty}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{npcQuest.description}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-emerald-400">
                        Reward: {npcQuest.rewardGold} G · +{npcQuest.rewardTrustAmount} Trust
                      </span>
                      {questState.claimed ? (
                        <span className="text-xs font-bold text-emerald-400">Completed</span>
                      ) : questState.completed ? (
                        <button
                          onClick={() => onClaimQuest(npcQuest.id)}
                          className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          Claim Reward
                        </button>
                      ) : (
                        <span className="text-[11px] text-amber-300">Active Quest</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Daily-Capped Gifting (Available for all adult NPCs, fuels Trust & Opposite-Sex Love) */}
                {!isChild && (
                  <div className="rounded border border-slate-700 bg-[#0d111a] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                        <Gift className="w-4 h-4 text-rose-400" />
                        Offer Gift
                      </div>
                      <span
                        className={`text-[11px] font-mono-num font-bold ${
                          giftsGivenToday >= DAILY_GIFT_CAP ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        Today: {giftsGivenToday} / {DAILY_GIFT_CAP}
                      </span>
                    </div>
                    {npc.favoriteGifts.length > 0 && (
                      <div className="text-[11px] text-slate-400">
                        Favorites: {npc.favoriteGifts.map((g) => ITEMS[g]?.name).filter(Boolean).join(', ')}
                      </div>
                    )}

                    {giftsGivenToday >= DAILY_GIFT_CAP ? (
                      <div className="text-xs text-amber-300/90">
                        Daily gift limit reached ({DAILY_GIFT_CAP}/{DAILY_GIFT_CAP}). Sleep or return tomorrow!
                      </div>
                    ) : giftableItems.length === 0 ? (
                      <div className="text-xs text-slate-500">
                        Your bag has no giftable items right now.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto pr-1">
                        {giftableItems.map((entry) => {
                          const item = ITEMS[entry.itemId];
                          const isFav = npc.favoriteGifts.includes(item.id);
                          return (
                            <button
                              key={entry.itemId}
                              onClick={() => {
                                const msg = onGiveGift(npcId, entry.itemId);
                                setReplyText(msg);
                              }}
                              className={`px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                                TIER_COLORS[item.tier].border
                              } bg-[#151c2c] hover:border-rose-400 text-slate-200`}
                            >
                              Give {item.name} (x{entry.qty}) {isFav ? '★' : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded border border-slate-700 bg-[#0d111a] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-300">{npc.name}&apos;s Personal Stock</span>
                    <span className="text-[11px] text-slate-400">
                      Trust Discount: {Math.round((1 - trustDiscount) * 100)}% off
                    </span>
                  </div>

                  {!npc.tradeItems || npc.tradeItems.length === 0 ? (
                    <div className="text-xs text-slate-500">No items for sale today, but you can sell bag goods below.</div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {npc.tradeItems.map((offer) => {
                        const item = ITEMS[offer.itemId];
                        if (!item) return null;
                        const minAuth = offer.minAuthority || 1;
                        const lockedOffer = auth.authorityRank < minAuth;
                        const rawBase = getItemMarketPrice(item.id, npc.zone, world, false, derived.tradeMult);
                        const price = Math.max(2, Math.round(rawBase * (offer.priceMult || 1) * trustDiscount));
                        const canAfford = player.gold >= price && !lockedOffer;
                        const owned = getItemCount(player.inventory, item.id);

                        return (
                          <div
                            key={offer.itemId}
                            className={`rounded border p-2.5 flex flex-col justify-between gap-2 ${TIER_COLORS[item.tier].border} bg-[#151c2c]`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <span className={`text-xs font-bold ${TIER_COLORS[item.tier].text}`}>{item.name}</span>
                                <span className="text-[10px] font-mono-num text-slate-400">Own: {owned}</span>
                              </div>
                              <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{item.description}</p>
                            </div>
                            <button
                              disabled={!canAfford}
                              onClick={() => onBuyFromNpc(npcId, item.id, price)}
                              className={`w-full py-1.5 rounded text-xs font-bold transition-colors ${
                                lockedOffer
                                  ? 'bg-slate-800 text-rose-300 cursor-not-allowed'
                                  : canAfford
                                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {lockedOffer ? `Requires Auth ${minAuth}` : `Buy · ${price} G`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded border border-slate-700 bg-[#0d111a] p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    Sell Items to {npc.name}
                  </div>
                  {sellableItems.length === 0 ? (
                    <div className="text-xs text-slate-500">Your satchel has no sellable items.</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                      {sellableItems.map((entry) => {
                        const item = ITEMS[entry.itemId];
                        const sellPrice = getItemMarketPrice(item.id, npc.zone, world, true, derived.tradeMult);
                        return (
                          <button
                            key={entry.itemId}
                            onClick={() => onSellToNpc(entry.itemId)}
                            className={`px-2.5 py-1.5 rounded border text-[11px] font-semibold cursor-pointer ${TIER_COLORS[item.tier].border} bg-[#151c2c] hover:border-amber-400 text-slate-200`}
                          >
                            {item.name} (x{entry.qty}) · +{sellPrice} G
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </ModalShell>
  );
};
