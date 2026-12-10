import React from 'react';
import {
  Backpack,
  Castle,
  Compass,
  Crown,
  Hammer,
  Heart,
  Pause,
  ScrollText,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CLASSES, TIER_COLORS, ZONES } from '../data/worldData';
import { HudSnapshot } from '../engine/GameCanvas';
import { PlayerState, WorldState } from '../types/game';
import { getDayPhaseInfo, getItemCount, getPlayerPowerAndAuthority } from '../utils/rpgLogic';

export type ActiveModalType =
  | null
  | 'inventory'
  | 'skills'
  | 'professions'
  | 'housing_guild'
  | 'map'
  | 'quests'
  | 'pause';

interface GameHUDProps {
  hud: HudSnapshot;
  player: PlayerState;
  world: WorldState;
  marriedNpcName: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenModal: (m: ActiveModalType) => void;
  onTriggerSkill: (slot: 1 | 2 | 3 | 4) => void;
  onTriggerAttack: () => void;
  onTriggerDodge: () => void;
  onTriggerInteract: () => void;
  onUseQuickPotion: (kind: 'hp' | 'mp') => void;
  onRespawn: () => void;
  onClearTrackZone: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  player,
  world,
  marriedNpcName,
  muted,
  onToggleMute,
  onOpenModal,
  onTriggerSkill,
  onTriggerAttack,
  onTriggerDodge,
  onTriggerInteract,
  onUseQuickPotion,
  onRespawn,
  onClearTrackZone,
}) => {
  const cls = CLASSES[player.classId];
  const zone = ZONES[hud.zone];
  const tierInfo = cls.tiers.find((t) => t.tier === player.classTier) || cls.tiers[0];
  const tierStyle = TIER_COLORS[player.classTier];
  const auth = getPlayerPowerAndAuthority(player, world);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100));
  const expPct = Math.max(0, Math.min(100, (hud.exp / Math.max(1, hud.expToNext)) * 100));

  const dayPhase = getDayPhaseInfo(hud.worldTimeSeconds);
  const hours = Math.floor(hud.worldTimeSeconds / 60);
  const mins = Math.floor(hud.worldTimeSeconds % 60);
  const timeStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  const hpPotCount =
    getItemCount(player.inventory, 'epic_hp_pot') +
    getItemCount(player.inventory, 'greater_hp_pot') +
    getItemCount(player.inventory, 'minor_hp_pot');
  const mpPotCount = getItemCount(player.inventory, 'mana_tonic');

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 md:p-4">
      {/* TOP PERIMETER */}
      <div className="flex items-start justify-between gap-2 md:gap-4">
        {/* Top-Left: Hero Status */}
        <div className="pointer-events-auto rounded border border-slate-700/80 bg-[#0d111a]/90 px-3 py-2 w-44 sm:w-64 md:w-72 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-bold text-slate-100 truncate">{player.name}</span>
                <span className="text-[11px] sm:text-xs font-mono-num text-amber-300">Lv {hud.level}</span>
              </div>
              <div className={`text-[10px] sm:text-[11px] font-medium ${tierStyle.text} truncate`}>
                {player.classTier} · {tierInfo.title}
              </div>
              <div className="text-[10px] font-mono-num text-sky-300 truncate">
                PWR {auth.combatPower.toLocaleString()} · Auth {auth.authorityRank}/5
              </div>
            </div>
            <div className="text-right font-mono-num shrink-0">
              <div className="text-xs font-bold text-amber-400">{hud.gold} G</div>
              {marriedNpcName && (
                <div className="text-[10px] text-rose-300 flex items-center justify-end gap-0.5">
                  <Heart className="w-2.5 h-2.5 fill-rose-400 text-rose-400" />
                  <span className="truncate max-w-[70px]">{marriedNpcName.split(' ')[0]}</span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-2 space-y-1 font-mono-num text-[10px]">
            <div>
              <div className="flex justify-between text-slate-300 mb-0.5">
                <span>HP</span>
                <span>{hud.hp} / {hud.maxHp}</span>
              </div>
              <div className="h-2 w-full rounded-sm bg-slate-800 overflow-hidden">
                <div className="h-full bg-rose-500 transition-[width] duration-100" style={{ width: `${hpPct}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-slate-300 mb-0.5">
                <span>MP</span>
                <span>{hud.mp} / {hud.maxMp}</span>
              </div>
              <div className="h-2 w-full rounded-sm bg-slate-800 overflow-hidden">
                <div className="h-full bg-sky-500 transition-[width] duration-100" style={{ width: `${mpPct}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-slate-400 mb-0.5">
                <span>EXP</span>
                <span>{hud.exp} / {hud.expToNext}</span>
              </div>
              <div className="h-1.5 w-full rounded-sm bg-slate-800 overflow-hidden">
                <div className="h-full bg-amber-400 transition-[width] duration-150" style={{ width: `${expPct}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Center Objective & Boss Bar */}
        <div className="hidden md:flex flex-col items-center gap-2">
          <div
            className={`pointer-events-auto flex items-center gap-2 rounded border px-3.5 py-1.5 text-xs font-medium shadow ${
              world.trackedZoneId
                ? 'border-sky-400/50 bg-[#0d111a]/92 text-sky-200'
                : 'border-amber-500/35 bg-[#0d111a]/88 text-amber-200'
            }`}
          >
            <span>{hud.objectiveHint}</span>
            {world.trackedZoneId && (
              <button
                onClick={onClearTrackZone}
                title="Clear Compass Target"
                className="text-slate-400 hover:text-rose-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {hud.bossBar && (
            <div className="flex flex-col items-center w-96 rounded border border-rose-500/50 bg-[#0d111a]/92 px-4 py-2 shadow-lg">
              <div className="w-full flex items-center justify-between text-xs mb-1">
                <span className="font-bold font-display text-rose-200">{hud.bossBar.name}</span>
                <span className={`font-mono-num ${TIER_COLORS[hud.bossBar.tier].text}`}>{hud.bossBar.tier} Boss</span>
              </div>
              <div className="w-full h-2.5 rounded-sm bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-amber-500 transition-[width] duration-100"
                  style={{ width: `${(hud.bossBar.hp / Math.max(1, hud.bossBar.maxHp)) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Zone, Time & Menu Toolbar */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="rounded border border-slate-700/80 bg-[#0d111a]/90 px-3.5 py-2 text-right shadow-lg">
            <div className="text-xs font-bold text-slate-100">{zone.name}</div>
            <div className="text-[11px] text-slate-400 font-mono-num">
              Day {hud.dayNumber} · {timeStr} · {dayPhase.phase} · {zone.recommendedTier}
            </div>
            <div
              className={`text-[10px] font-semibold mt-0.5 ${
                hud.zone === 'housing'
                  ? 'text-emerald-400'
                  : zone.type === 'forest'
                  ? 'text-emerald-300'
                  : zone.type === 'dungeon' || zone.type === 'raid'
                  ? 'text-rose-400'
                  : dayPhase.isRestHours
                  ? 'text-indigo-300'
                  : 'text-amber-300/90'
              }`}
            >
              {hud.zone === 'housing'
                ? 'Hearth Sanctuary (Restoring HP/MP)'
                : zone.type === 'forest'
                ? 'Safe Border Village NW · Forest Wilds'
                : zone.type === 'dungeon' || zone.type === 'raid'
                ? 'No Auto-Regen · Use Potions/Skills'
                : dayPhase.isRestHours
                ? 'Night Watch Active · Citizens Sleeping'
                : 'Safe Settlement · Rest at Tavern/Home'}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-1.5">
            <HudBtn icon={<Backpack className="w-4 h-4" />} label="Bag (I)" onClick={() => onOpenModal('inventory')} />
            <HudBtn
              icon={<Crown className="w-4 h-4" />}
              label={`Class (K)${player.skillPoints > 0 ? ` · ${player.skillPoints}` : ''}`}
              accent={player.skillPoints > 0}
              onClick={() => onOpenModal('skills')}
            />
            <HudBtn icon={<Hammer className="w-4 h-4" />} label="Craft (C)" onClick={() => onOpenModal('professions')} />
            <HudBtn icon={<Castle className="w-4 h-4" />} label="Home/Guild (H)" onClick={() => onOpenModal('housing_guild')} />
            <HudBtn icon={<Compass className="w-4 h-4" />} label="Atlas (M)" onClick={() => onOpenModal('map')} />
            <HudBtn icon={<ScrollText className="w-4 h-4" />} label="Quests (Q)" onClick={() => onOpenModal('quests')} />
            <button
              onClick={onToggleMute}
              title="Toggle Sound"
              className="h-9 w-9 flex items-center justify-center rounded border border-slate-700 bg-[#0d111a]/90 text-slate-300 hover:border-amber-400 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => onOpenModal('pause')}
              title="Pause (Esc)"
              className="h-9 w-9 flex items-center justify-center rounded border border-slate-700 bg-[#0d111a]/90 text-slate-300 hover:border-amber-400 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Compact Objective & Boss Bar */}
      <div className="flex md:hidden flex-col items-center gap-1.5 -mt-1">
        <div className="rounded border border-amber-500/35 bg-[#0d111a]/88 px-3 py-1 text-[11px] font-medium text-amber-200 text-center max-w-full truncate shadow">
          {hud.objectiveHint}
        </div>
        {hud.bossBar && (
          <div className="w-64 rounded border border-rose-500/50 bg-[#0d111a]/92 px-3 py-1.5 shadow-lg">
            <div className="flex justify-between text-[11px] mb-1">
              <span className="font-bold text-rose-200 truncate">{hud.bossBar.name}</span>
              <span className="font-mono-num text-amber-300">{hud.bossBar.hp}</span>
            </div>
            <div className="w-full h-2 rounded-sm bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-600 to-amber-500"
                style={{ width: `${(hud.bossBar.hp / Math.max(1, hud.bossBar.maxHp)) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* CENTER DEATH OVERLAY */}
      {hud.playerDead && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="rounded-lg border border-rose-500/60 bg-[#131926] p-6 max-w-sm w-full text-center space-y-4">
            <h2 className="text-xl font-bold font-display text-rose-400">You Have Fallen</h2>
            <p className="text-xs text-slate-300">
              Your gear and progress remain intact. Return to Solgard Capital to recover your strength.
            </p>
            <button
              onClick={onRespawn}
              className="w-full py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Revive in Solgard
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM PERIMETER: Interact Prompt + Action Hotbar */}
      <div className="flex flex-col items-center gap-2 max-w-full">
        {hud.interactPrompt && (
          <button
            onClick={onTriggerInteract}
            className="pointer-events-auto min-h-[40px] px-4 py-1.5 rounded border border-amber-400/70 bg-[#0d111a]/95 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 shadow-lg cursor-pointer"
          >
            [E] {hud.interactPrompt.label}
          </button>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 rounded border border-slate-700/85 bg-[#0d111a]/92 px-2.5 sm:px-3 py-2 shadow-xl max-w-full overflow-x-auto">
          <button
            onClick={onTriggerAttack}
            className="h-11 px-2.5 sm:px-3 rounded border border-slate-600 bg-slate-800/90 hover:border-amber-400 text-left cursor-pointer shrink-0"
          >
            <div className="text-[10px] font-mono-num text-slate-400">SPACE</div>
            <div className="text-xs font-bold text-slate-100">Attack</div>
          </button>

          <button
            onClick={onTriggerDodge}
            className={`relative h-11 px-2.5 sm:px-3 rounded border text-left cursor-pointer shrink-0 ${
              hud.dodgeCooldown > 0
                ? 'border-slate-700 bg-slate-900/90'
                : 'border-sky-500/50 bg-sky-950/50 hover:border-sky-400'
            }`}
          >
            <div className="text-[10px] font-mono-num text-sky-300">SHIFT</div>
            <div className="text-xs font-bold text-slate-100">Dodge</div>
            {hud.dodgeCooldown > 0 && (
              <div className="absolute inset-0 bg-black/70 rounded flex items-center justify-center font-mono-num text-xs font-bold text-sky-300">
                {hud.dodgeCooldown.toFixed(1)}s
              </div>
            )}
          </button>

          {cls.activeSkills.map((sk, idx) => {
            const cd = hud.cooldowns[idx];
            const tierIdx = ['Lower', 'Higher', 'Epic', 'Unique', 'Legendary'].indexOf(player.classTier);
            const reqIdx = ['Lower', 'Higher', 'Epic', 'Unique', 'Legendary'].indexOf(sk.unlockTier);
            const locked = tierIdx < reqIdx;
            return (
              <button
                key={sk.id}
                onClick={() => onTriggerSkill(sk.slot)}
                disabled={locked}
                title={`${sk.name}: ${sk.description} (${sk.manaCost} MP)`}
                className={`relative h-11 min-w-[78px] px-2.5 rounded border text-left transition-colors cursor-pointer ${
                  locked
                    ? 'border-slate-800 bg-slate-900/60 opacity-50 cursor-not-allowed'
                    : cd > 0
                    ? 'border-slate-700 bg-slate-900/90'
                    : 'border-slate-600 bg-[#172033] hover:border-amber-400'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono-num">
                  <span className="text-amber-300">{sk.slot}</span>
                  <span className="text-sky-400">{sk.manaCost}MP</span>
                </div>
                <div className="text-[11px] font-bold text-slate-100 truncate max-w-[76px]">
                  {locked ? sk.unlockTier : sk.name.split(' ')[0]}
                </div>
                {cd > 0 && !locked && (
                  <div className="absolute inset-0 bg-black/70 rounded flex items-center justify-center font-mono-num text-xs font-bold text-amber-300">
                    {cd.toFixed(1)}s
                  </div>
                )}
              </button>
            );
          })}

          <div className="w-px h-8 bg-slate-700 mx-0.5" />

          <button
            onClick={() => onUseQuickPotion('hp')}
            className="h-11 px-2.5 rounded border border-rose-500/40 bg-rose-950/50 hover:border-rose-400 text-left cursor-pointer"
          >
            <div className="text-[10px] font-mono-num text-rose-300">HP Pot</div>
            <div className="text-xs font-bold font-mono-num text-slate-100">x{hpPotCount}</div>
          </button>

          <button
            onClick={() => onUseQuickPotion('mp')}
            className="h-11 px-2.5 rounded border border-sky-500/40 bg-sky-950/50 hover:border-sky-400 text-left cursor-pointer"
          >
            <div className="text-[10px] font-mono-num text-sky-300">MP Pot</div>
            <div className="text-xs font-bold font-mono-num text-slate-100">x{mpPotCount}</div>
          </button>
        </div>
      </div>
    </div>
  );
};

const HudBtn: React.FC<{ icon: React.ReactNode; label: string; accent?: boolean; onClick: () => void }> = ({
  icon,
  label,
  accent,
  onClick,
}) => (
  <button
    onClick={onClick}
    className={`h-9 px-2.5 flex items-center gap-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      accent
        ? 'border-amber-400 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
        : 'border-slate-700 bg-[#0d111a]/90 text-slate-200 hover:border-amber-400'
    }`}
  >
    {icon}
    <span className="hidden sm:inline">{label}</span>
    {accent && <Sparkles className="w-3 h-3 text-amber-300 sm:hidden" />}
  </button>
);
