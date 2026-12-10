import React, { useEffect, useRef, useState } from 'react';
import {
  BedDouble,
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
  Sun,
  Utensils,
} from 'lucide-react';
import { FIEF_PROVINCES, ITEMS, NPCS, QUESTS, TIER_COLORS } from '../../data/worldData';
import { getNpcSprite } from '../../engine/pixelSprites';
import { PlayerState, WorldState } from '../../types/game';
import {
  getDerivedStats,
  getItemCount,
  getItemMarketPrice,
  getNpcScheduleStatus,
  getPlayerPowerAndAuthority,
} from '../../utils/rpgLogic';
import { ModalShell } from './ModalShell';

interface NpcDialogueModalProps {
  npcId: string;
  player: PlayerState;
  world: WorldState;
  onClose: () => void;
  onGiveGift: (npcId: string, itemId: string) => void;
  onProposeMarriage: (npcId: string) => void;
  onClaimQuest: (questId: string) => void;
  onOpenMarket: () => void;
  onTalkTopic: (npcId: string, topicKey: string, trustBonus: number) => void;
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

  useEffect(() => {
    const c = portraitRef.current;
    if (!c || !npc) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    const spr = getNpcSprite(npc.id, npc.shirtColor, npc.hairColor, npc.skinColor, npc.race, npc.socialRank, 0, npc.accentColor);
    ctx.drawImage(spr, 4, 4, 72, 72);
  }, [npc]);

  if (!npc) return null;

  const rankLabel = npc.socialRank.charAt(0).toUpperCase() + npc.socialRank.slice(1);
  const raceLabel = npc.race.charAt(0).toUpperCase() + npc.race.slice(1);

  const baseDialogue = !hasAuthority
    ? npc.dialogueLowAuthority || `Stand aside, adventurer. Only Authority Rank ${npc.requiredAuthority} or higher may address ${npc.name}.`
    : isMarried
    ? npc.dialogueMarried
    : trust >= 65
    ? npc.dialogueHighTrust
    : npc.dialogueGreeting;

  const giftableItems = player.inventory.filter((e) => {
    const item = ITEMS[e.itemId];
    return item && item.id !== 'gift_ring_eternity' && (item.category === 'gift' || npc.favoriteGifts.includes(item.id) || npc.likedGifts.includes(item.id));
  });

  const sellableItems = player.inventory.filter((e) => {
    const item = ITEMS[e.itemId];
    return item && item.id !== 'royal_seal' && item.baseValue > 0;
  });

  const discussed = world.discussedTopics || [];
  const trustDiscount = Math.max(0.85, 1 - Math.min(100, trust) * 0.0012);

  const hour = Math.floor(world.worldTimeSeconds / 60) % 24;
  const timeGreeting =
    hour >= 5 && hour < 12
      ? 'Morning deliveries and dawn patrols are already underway'
      : hour >= 12 && hour < 19
      ? 'Afternoon trade is brisk across the avenues'
      : 'Lanterns are lit for the night watch—stay sharp after dark';

  const handleChat = () => {
    const lines = [
      `${timeGreeting} here in ${npc.zone.toUpperCase()}.`,
      npc.transport === 'carriage'
        ? `A noble does not walk dusty stone roads—our gilded coach keeps our house robes spotless and our purse guarded.`
        : npc.transport === 'wagon'
        ? `My cargo axles creak under fresh stock, so check my Trade tab before I roll on!`
        : `Keep raising your Power (${auth.combatPower.toLocaleString()})—every trial brings you closer to Legendary.`,
      isMarried
        ? `Knowing you come home safe makes every day in Aethervale worth living.`
        : npc.favoriteGifts.length > 0
        ? `Bring me ${npc.favoriteGifts.map((id) => ITEMS[id]?.name).join(' or ')} sometime!`
        : `Earn greater Authority across the realms and true legends will heed your call.`,
    ];
    setReplyText(lines[Math.floor(Math.random() * lines.length)]);
  };

  const transportLabel =
    npc.transport === 'carriage' ? ' · Gilded Noble Carriage' : npc.transport === 'wagon' ? ' · Supply Wagon' : '';

  return (
    <ModalShell
      title={`${npc.name} (Lv ${npc.level})`}
      subtitle={`${npc.occupation || npc.title} · ${raceLabel} ${rankLabel}${transportLabel} · ${npc.powerRating.toLocaleString()} PWR${npc.marriageable ? ` · Trust ${trust}/100` : ''}`}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Authority & Power Comparison Bar */}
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
              Your Authority: Rank {auth.authorityRank}/5 ({auth.authorityTitle} · {auth.combatPower.toLocaleString()} PWR)
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono-num text-[11px]">
            <span
              className={`px-2 py-0.5 rounded border ${
                !sched.isAwake
                  ? 'border-indigo-500/40 bg-indigo-950/50 text-indigo-300'
                  : sched.label === 'Night Watch' || sched.label === 'Night Innkeeper'
                  ? 'border-amber-500/40 bg-amber-950/40 text-amber-300'
                  : 'border-emerald-500/35 bg-emerald-950/35 text-emerald-300'
              }`}
            >
              {sched.label}
            </span>
            {typeof npc.wealthGold === 'number' && (
              <span className="text-amber-300 font-bold">
                Purse: {npc.wealthGold.toLocaleString()} G
              </span>
            )}
            <span>
              Required: Auth Rank {npc.requiredAuthority}
            </span>
          </div>
        </div>

        {/* Portrait & Dialogue */}
        <div className="flex flex-col sm:flex-row gap-4 rounded border border-slate-700 bg-[#0d111a] p-4">
          <div className="w-20 h-20 rounded border border-amber-500/40 bg-[#182032] flex items-center justify-center shrink-0">
            <canvas ref={portraitRef} width={80} height={80} className="pixelated" />
          </div>
          <div className="flex-1 space-y-2">
            <p className="text-sm text-slate-200 leading-relaxed">
              “{!sched.isAwake ? `Zzz... (${npc.name} is fast asleep until morning)` : replyText || baseDialogue}”
            </p>
            {npc.backstory && (
              <div className="rounded border border-slate-800 bg-[#121826] px-3 py-2 text-[11px] text-slate-300 leading-relaxed">
                <span className="font-bold text-amber-300">Life Story: </span>
                {npc.backstory}
              </div>
            )}
            {npc.marriageable && hasAuthority && sched.isAwake && (
              <div className="pt-1">
                <div className="flex justify-between text-[11px] font-mono-num text-rose-300 mb-1">
                  <span className="flex items-center gap-1">
                    <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
                    Trust &amp; Affection
                  </span>
                  <span>{trust} / 100</span>
                </div>
                <div className="h-2 w-full rounded-sm bg-slate-800 overflow-hidden">
                  <div className="h-full bg-rose-500 transition-[width] duration-200" style={{ width: `${Math.min(100, trust)}%` }} />
                </div>
                <div className="text-[11px] text-slate-400 mt-1">Spouse Blessing: {npc.spouseBuffText}</div>
              </div>
            )}
          </div>
        </div>

        {/* Sleeping Lockout vs Authority Gate vs Active Actions */}
        {!sched.isAwake ? (
          <div className="rounded border border-indigo-500/45 bg-[#12172a] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-indigo-300">
              <Moon className="w-4 h-4" />
              Resting Indoors ({sched.sleepHoursText})
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Like real citizens of Aethervale, {npc.name} retires at night to rest and regain strength. Only Tavern Innkeepers and Lantern Guards remain on duty after dark.
            </p>
            <div className="text-xs text-amber-300 font-medium">
              Tip: Visit an Innkeeper in any capital or return to your Homestead Bed to Sleep Until Dawn (06:00 AM).
            </div>
          </div>
        ) : !hasAuthority ? (
          <div className="rounded border border-rose-500/40 bg-[#131926] p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-rose-300">
              <Lock className="w-4 h-4" />
              Audience &amp; Trade Locked — Higher Authority Required
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {npc.name} (Lv {npc.level} · {npc.powerRating.toLocaleString()} PWR) only grants audiences, training secrets, and high-tier trade to champions of <strong>Authority Rank {npc.requiredAuthority}+</strong>.
            </p>
            <div className="text-xs text-amber-300 font-mono-num">
              Next Step: {auth.nextRankHint} · Or carry a Royal Audience Seal in your satchel (+1 Rank).
            </div>
          </div>
        ) : (
          <>
            {/* Tabs: Talk & Quests vs Trade & Barter */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-700 pb-2">
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab('talk')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold cursor-pointer ${
                    activeTab === 'talk'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0d111a] text-slate-300 border border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Talk &amp; Quests
                </button>
                <button
                  onClick={() => setActiveTab('trade')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold cursor-pointer ${
                    activeTab === 'trade'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0d111a] text-slate-300 border border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Trade &amp; Barter ({npc.tradeItems?.length || 0})
                </button>
              </div>
              <div className="text-xs font-mono-num text-amber-400">
                Your Gold: {player.gold} G
              </div>
            </div>

            {activeTab === 'talk' ? (
              <div className="space-y-4">
                {/* Clickable Dialogue Topics */}
                {npc.dialogueTopics && npc.dialogueTopics.length > 0 && (
                  <div className="rounded border border-slate-700 bg-[#0d111a] p-3.5 space-y-2">
                    <div className="text-xs font-bold text-amber-300">Conversation Topics</div>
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
                              if (!seen && tp.trustBonus) {
                                onTalkTopic(npcId, topicKey, tp.trustBonus);
                              }
                            }}
                            className={`px-3 py-1.5 rounded border text-xs font-semibold transition-colors ${
                              lockedTopic
                                ? 'border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed'
                                : seen
                                ? 'border-slate-700 bg-[#151c2c] text-slate-300 hover:border-amber-400 cursor-pointer'
                                : 'border-amber-500/45 bg-amber-950/25 text-amber-200 hover:border-amber-300 cursor-pointer'
                            }`}
                          >
                            {lockedTopic ? `🔒 [Auth ${reqAuth}] ` : ''}
                            {tp.label}
                            {!seen && !lockedTopic && tp.trustBonus ? ` (+${tp.trustBonus} Trust)` : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quick Actions */}
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleChat}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded border border-slate-600 bg-[#0d111a] hover:border-amber-400 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Small Talk
                  </button>

                  {npc.role === 'innkeeper' && (
                    <>
                      <button
                        onClick={() => {
                          onInnRest();
                          setReplyText('Enjoy a warm hearth and hot roast! You look fully rested and ready for the wilds.');
                        }}
                        className="flex items-center gap-1.5 px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                      >
                        <Utensils className="w-3.5 h-3.5" />
                        Rest &amp; Feast (15 G · Full HP/MP)
                      </button>
                      <button
                        onClick={() => {
                          onSleepUntilDawn(15);
                          setReplyText('Fresh linen and quiet dreams—welcome to a crisp dawn morning!');
                        }}
                        className="flex items-center gap-1.5 px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                      >
                        <Sun className="w-3.5 h-3.5" />
                        Sleep Until Dawn (06:00 AM · 15 G)
                      </button>
                    </>
                  )}

                  {npc.role === 'merchant' && (
                    <button
                      onClick={() => {
                        onClose();
                        onOpenMarket();
                      }}
                      className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Open Regional Caravan Market
                    </button>
                  )}

                  {npc.marriageable && !isMarried && (
                    <button
                      onClick={() => onProposeMarriage(npcId)}
                      disabled={trust < 80 || !hasRing || !!world.marriedNpcId}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded text-xs font-bold ${
                        trust >= 80 && hasRing && !world.marriedNpcId
                          ? 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
                          : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" />
                      {world.marriedNpcId
                        ? 'Already Married'
                        : trust < 80
                        ? `Propose (Need 80 Trust)`
                        : !hasRing
                        ? 'Need Ring of Eternity (Blacksmith)'
                        : 'Propose Marriage!'}
                    </button>
                  )}
                </div>

                {/* Noble Hereditary Fief Development Charter */}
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
                        <span className="text-[11px] font-mono-num text-amber-300">
                          Development Tier {curTier}/3
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{fiefMeta.tierDescriptions[curTier - 1]}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-emerald-400">
                          Province Specialty: {fiefMeta.specialty}
                        </span>
                        {isMax ? (
                          <span className="text-xs font-bold text-emerald-400">Golden Age Charter Complete</span>
                        ) : (
                          <button
                            onClick={() => {
                              onDevelopFief(npcId, npc.governsFief!);
                              setReplyText(
                                `With your investment, ${fiefMeta.tierNames[curTier]} rises across our hereditary lands! Our house remembers loyal patrons.`
                              );
                            }}
                            disabled={!canAffordUpgrade}
                            className={`px-3.5 py-1.5 rounded text-xs font-bold ${
                              canAffordUpgrade
                                ? 'bg-purple-500 hover:bg-purple-400 text-white cursor-pointer'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            Invest &amp; Develop Tier {curTier + 1} ({upgradeCost} G)
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Personal Trust Quest */}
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

                {/* Gift Giving */}
                {npc.marriageable && (
                  <div className="rounded border border-slate-700 bg-[#0d111a] p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                      <Gift className="w-4 h-4 text-rose-400" />
                      Offer a Gift to Build Trust
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Favorites: {npc.favoriteGifts.map((g) => ITEMS[g]?.name).join(', ')}
                    </div>

                    {giftableItems.length === 0 ? (
                      <div className="text-xs text-slate-500">
                        No preferred gifts in your satchel. Brew Moonlit Bouquets, buy Reserve Wine, or gather ores/herbs!
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {giftableItems.map((entry) => {
                          const item = ITEMS[entry.itemId];
                          const isFav = npc.favoriteGifts.includes(item.id);
                          return (
                            <button
                              key={entry.itemId}
                              onClick={() => {
                                onGiveGift(npcId, entry.itemId);
                                setReplyText(
                                  isFav
                                    ? `Oh! ${item.name} is my absolute favorite! Thank you so much!`
                                    : `Thank you for the ${item.name}, I truly appreciate it.`
                                );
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
              /* TRADE & BARTER TAB */
              <div className="space-y-4">
                {/* NPC Stock */}
                <div className="rounded border border-slate-700 bg-[#0d111a] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-300">
                      {npc.name}&apos;s Personal Stock
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Trust Discount: {Math.round((1 - trustDiscount) * 100)}% off
                    </span>
                  </div>

                  {!npc.tradeItems || npc.tradeItems.length === 0 ? (
                    <div className="text-xs text-slate-500">This citizen has no wares to sell today, but will buy goods from your satchel below.</div>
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
                              {lockedOffer ? `🔒 Requires Auth ${minAuth}` : `Buy · ${price} G`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Sell from Player Satchel */}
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
