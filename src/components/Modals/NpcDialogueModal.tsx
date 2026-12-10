import React, { useEffect, useRef, useState } from 'react';
import { Gift, Heart, MessageCircle, ScrollText } from 'lucide-react';
import { ITEMS, NPCS, QUESTS, TIER_COLORS } from '../../data/worldData';
import { getNpcSprite } from '../../engine/pixelSprites';
import { PlayerState, WorldState } from '../../types/game';
import { getItemCount } from '../../utils/rpgLogic';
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
}) => {
  const npc = NPCS[npcId];
  const portraitRef = useRef<HTMLCanvasElement | null>(null);
  const [replyText, setReplyText] = useState<string | null>(null);

  const trust = world.npcTrust[npcId] || 0;
  const isMarried = world.marriedNpcId === npcId;
  const hasRing = getItemCount(player.inventory, 'gift_ring_eternity') > 0;
  const npcQuest = npc?.questId ? QUESTS[npc.questId] : null;
  const questState = npcQuest ? world.activeQuests[npcQuest.id] : null;

  useEffect(() => {
    const c = portraitRef.current;
    if (!c || !npc) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    const spr = getNpcSprite(npc.id, npc.shirtColor, npc.hairColor, npc.skinColor, npc.race, 0);
    ctx.drawImage(spr, 6, 6, 68, 68);
  }, [npc]);

  if (!npc) return null;

  const baseDialogue = isMarried
    ? npc.dialogueMarried
    : trust >= 65
    ? npc.dialogueHighTrust
    : npc.dialogueGreeting;

  const giftableItems = player.inventory.filter((e) => {
    const item = ITEMS[e.itemId];
    return item && item.id !== 'gift_ring_eternity' && (item.category === 'gift' || npc.favoriteGifts.includes(item.id) || npc.likedGifts.includes(item.id));
  });

  const handleChat = () => {
    const lines = [
      `The roads between ${npc.zone.toUpperCase()} and Solgard have been busy with caravans today.`,
      `Keep honing your skills—even a Lower adventurer can reach Legendary with enough resolve.`,
      isMarried ? `Knowing you come home safe makes every day in Aethervale worth living.` : `Bring me ${npc.favoriteGifts.map((id) => ITEMS[id]?.name).join(' or ')} sometime!`,
    ];
    setReplyText(lines[Math.floor(Math.random() * lines.length)]);
  };

  return (
    <ModalShell
      title={npc.name}
      subtitle={`${npc.title} · ${npc.race.toUpperCase()} · Trust ${trust}/100`}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Portrait & Dialogue */}
        <div className="flex flex-col sm:flex-row gap-4 rounded border border-slate-700 bg-[#0d111a] p-4">
          <div className="w-20 h-20 rounded border border-amber-500/40 bg-[#182032] flex items-center justify-center shrink-0">
            <canvas ref={portraitRef} width={80} height={80} className="pixelated" />
          </div>
          <div className="flex-1 space-y-2">
            <p className="text-sm text-slate-200 leading-relaxed">“{replyText || baseDialogue}”</p>
            {npc.marriageable && (
              <div className="pt-1">
                <div className="flex justify-between text-[11px] font-mono-num text-rose-300 mb-1">
                  <span className="flex items-center gap-1">
                    <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
                    Trust & Affection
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

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleChat}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded border border-slate-600 bg-[#0d111a] hover:border-amber-400 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Chat
          </button>

          {npc.role === 'merchant' && (
            <button
              onClick={() => {
                onClose();
                onOpenMarket();
              }}
              className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Open Kingdom Market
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
    </ModalShell>
  );
};
