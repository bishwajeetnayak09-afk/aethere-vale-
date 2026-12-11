import React, { useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  Castle,
  CloudSun,
  Compass,
  Crown,
  Flame,
  Hammer,
  Heart,
  Menu,
  Moon,
  Pause,
  ScrollText,
  Shield,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Swords,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { CLASSES, MOUNT_DEFS, TIER_COLORS, ZONES } from '../data/worldData';
import { HudSnapshot } from '../engine/GameCanvas';
import { PlayerState, WorldState } from '../types/game';
import { getDayPhaseInfo, getHighestGuildRank, getItemCount, getPlayerPowerAndAuthority } from '../utils/rpgLogic';

export type ActiveModalType =
  | null
  | 'inventory'
  | 'skills'
  | 'professions'
  | 'repairs'
  | 'housing_guild'
  | 'stables'
  | 'map'
  | 'quests'
  | 'weekly_dungeon'
  | 'pause';

interface GameHUDProps {
  hud: HudSnapshot;
  player: PlayerState;
  world: WorldState;
  marriedNpcName: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onToggleMount: () => void;
  onOpenModal: (m: ActiveModalType) => void;
  onTriggerSkill: (slot: 1 | 2 | 3 | 4) => void;
  onTriggerAttack: () => void;
  onTriggerDodge: () => void;
  onTriggerInteract: () => void;
  onUseQuickPotion: (kind: 'hp' | 'mp') => void;
  onRespawn: () => void;
  onRewardedRevive?: () => void;
  crazyGamesActive?: boolean;
  onClearTrackZone: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  player,
  world,
  marriedNpcName,
  muted,
  onToggleMute,
  onToggleMount,
  onOpenModal,
  onTriggerSkill,
  onTriggerAttack,
  onTriggerDodge,
  onTriggerInteract,
  onUseQuickPotion,
  onRespawn,
  onRewardedRevive,
  crazyGamesActive,
  onClearTrackZone,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const cls = CLASSES[player.classId];
  const zone = ZONES[hud.zone];
  const tierInfo = cls.tiers.find((t) => t.tier === player.classTier) || cls.tiers[0];
  const tierStyle = TIER_COLORS[player.classTier];
  const auth = getPlayerPowerAndAuthority(player, world);
  const highestGuild = getHighestGuildRank(world);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100));
  const expPct = Math.max(0, Math.min(100, (hud.exp / Math.max(1, hud.expToNext)) * 100));

  const dayPhase = getDayPhaseInfo(hud.worldTimeSeconds);
  const hours = Math.floor(hud.worldTimeSeconds / 60) % 24;
  const mins = Math.floor(hud.worldTimeSeconds % 60);
  const timeStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const phaseColorClass =
    dayPhase.phase === 'Morning'
      ? 'text-amber-300'
      : dayPhase.phase === 'Noon'
      ? 'text-yellow-200'
      : dayPhase.phase === 'Afternoon'
      ? 'text-orange-300'
      : dayPhase.phase === 'Evening'
      ? 'text-rose-300'
      : 'text-indigo-300';
  const PhaseIcon =
    dayPhase.phase === 'Morning'
      ? Sunrise
      : dayPhase.phase === 'Noon'
      ? Sun
      : dayPhase.phase === 'Afternoon'
      ? CloudSun
      : dayPhase.phase === 'Evening'
      ? Sunset
      : Moon;

  const hpPotCount =
    getItemCount(player.inventory, 'epic_hp_pot') +
    getItemCount(player.inventory, 'greater_hp_pot') +
    getItemCount(player.inventory, 'minor_hp_pot');
  const mpPotCount = getItemCount(player.inventory, 'mana_tonic');

  const canMountZone =
    zone.type !== 'dungeon' &&
    zone.type !== 'raid' &&
    zone.type !== 'palace' &&
    zone.type !== 'fief' &&
    hud.zone !== 'housing' &&
    hud.zone !== 'guild_castle';

  const openFromDrawer = (m: ActiveModalType) => {
    setMenuOpen(false);
    onOpenModal(m);
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3 md:p-4"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* TOP PERIMETER */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Hero Status */}
        <div className="pointer-events-auto rounded border border-slate-700/80 bg-[#0d111a]/90 px-2.5 sm:px-3 py-1.5 sm:py-2 w-44 sm:w-64 shadow-lg shrink-0">
          <div className="flex items-center justify-between gap-1.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-xs sm:text-sm font-bold text-slate-100 truncate">
                  {player.name} {player.gender === 'female' ? '♀' : '♂'}
                </span>
                <span className="text-[11px] font-mono-num text-amber-300 shrink-0">Lv {hud.level}</span>
              </div>
              <div className={`text-[10px] font-medium ${tierStyle.text} truncate`}>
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
                  <span className="truncate max-w-[64px]">{marriedNpcName.split(' ')[0]}</span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-1.5 space-y-1 font-mono-num text-[10px]">
            <div>
              <div className="flex justify-between text-slate-300">
                <span>HP</span>
                <span>{hud.hp}/{hud.maxHp}</span>
              </div>
              <div className="h-1.5 w-full rounded-sm bg-slate-800 overflow-hidden">
                <div className="h-full bg-rose-500 transition-[width] duration-100" style={{ width: `${hpPct}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-slate-300">
                <span>MP</span>
                <span>{hud.mp}/{hud.maxMp}</span>
              </div>
              <div className="h-1.5 w-full rounded-sm bg-slate-800 overflow-hidden">
                <div className="h-full bg-sky-500 transition-[width] duration-100" style={{ width: `${mpPct}%` }} />
              </div>
            </div>
            <div className="h-1 w-full rounded-sm bg-slate-800 overflow-hidden" title={`EXP ${hud.exp}/${hud.expToNext}`}>
              <div className="h-full bg-amber-400 transition-[width] duration-150" style={{ width: `${expPct}%` }} />
            </div>
          </div>

          {/* Quick Mount + Low Durability Warning Strip */}
          {(hud.mountType !== 'none' || hud.minDurabilityPct < 55) && (
            <div className="mt-1.5 flex items-center justify-between gap-1.5 pt-1 border-t border-slate-800/80">
              {hud.mountType !== 'none' ? (
                <button
                  onClick={onToggleMount}
                  disabled={!canMountZone}
                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${
                    !canMountZone
                      ? 'border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed'
                      : hud.mounted
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200 cursor-pointer'
                      : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-amber-400 cursor-pointer'
                  }`}
                >
                  {hud.mounted ? `Mounted (${MOUNT_DEFS[hud.mountType].name.split(' ')[0]})` : 'Mount Horse'}
                </button>
              ) : (
                <span />
              )}
              {hud.minDurabilityPct < 55 && (
                <button
                  onClick={() => onOpenModal('repairs')}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                    hud.minDurabilityPct < 20
                      ? 'border-rose-500 bg-rose-950/70 text-rose-300'
                      : 'border-amber-500/60 bg-amber-950/60 text-amber-300'
                  }`}
                >
                  <Wrench className="w-2.5 h-2.5" />
                  Gear {hud.minDurabilityPct}%
                </button>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Objective, Active World Event News Banner & Boss Bar */}
        <div className="hidden sm:flex flex-col items-center gap-1.5 max-w-md min-w-0">
          {hud.worldEvent?.active && (
            <button
              onClick={() => onOpenModal('quests')}
              className={`pointer-events-auto flex items-center gap-2 rounded border px-3 py-1 text-[11px] font-bold shadow cursor-pointer ${
                hud.worldEvent.kind === 'abyss_raid'
                  ? 'border-purple-400/70 bg-purple-950/90 text-purple-200'
                  : 'border-rose-500/70 bg-rose-950/90 text-rose-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span className="truncate">{hud.worldEvent.title}</span>
              {hud.worldEvent.raidWavesRemaining > 0 && (
                <span className="font-mono-num text-amber-300 shrink-0">
                  ({hud.worldEvent.raidWavesRemaining} waves)
                </span>
              )}
            </button>
          )}

          <div
            className={`pointer-events-auto flex items-center gap-2 rounded border px-3 py-1 text-[11px] font-medium shadow max-w-full ${
              world.trackedZoneId
                ? 'border-sky-400/50 bg-[#0d111a]/92 text-sky-200'
                : 'border-amber-500/35 bg-[#0d111a]/88 text-amber-200'
            }`}
          >
            <span className="truncate">{hud.objectiveHint}</span>
            {world.trackedZoneId && (
              <button
                onClick={onClearTrackZone}
                title="Clear Compass Target"
                className="text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {hud.bossBar && (
            <div className="flex flex-col items-center w-72 md:w-96 rounded border border-rose-500/50 bg-[#0d111a]/92 px-3 py-1.5 shadow-lg">
              <div className="w-full flex items-center justify-between text-[11px] mb-1">
                <span className="font-bold font-display text-rose-200 truncate">{hud.bossBar.name}</span>
                <span className={`font-mono-num ${TIER_COLORS[hud.bossBar.tier].text} shrink-0`}>{hud.bossBar.tier} Boss</span>
              </div>
              <div className="w-full h-2 rounded-sm bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-amber-500 transition-[width] duration-100"
                  style={{ width: `${(hud.bossBar.hp / Math.max(1, hud.bossBar.maxHp)) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Zone Banner & SINGLE Consolidated Top-Right Menu Button (z-50) */}
        <div className="pointer-events-auto flex items-start gap-2 shrink-0 relative z-50">
          <div className="hidden xs:block sm:block rounded border border-slate-700/80 bg-[#0d111a]/90 px-3 py-1.5 text-right shadow-lg max-w-[205px] sm:max-w-[245px]">
            <div className="text-xs font-bold text-slate-100 truncate">{zone.name}</div>
            <div className="flex items-center justify-end gap-1 text-[10px] font-mono-num truncate">
              <span className="text-slate-400">Day {hud.dayNumber} · {timeStr} ·</span>
              <span className={`inline-flex items-center gap-0.5 font-semibold ${phaseColorClass}`}>
                <PhaseIcon className="w-3 h-3 shrink-0" />
                {dayPhase.phase}
              </span>
            </div>
            <div
              className={`text-[10px] font-semibold truncate ${
                hud.zone === 'housing'
                  ? 'text-emerald-400'
                  : zone.type === 'dungeon' || zone.type === 'raid'
                  ? 'text-rose-400'
                  : dayPhase.isRestHours
                  ? 'text-indigo-300'
                  : dayPhase.phase === 'Evening'
                  ? 'text-orange-300'
                  : 'text-amber-300/90'
              }`}
            >
              {zone.recommendedTier} · {zone.type === 'forest' ? 'Wilds' : zone.type === 'dungeon' || zone.type === 'raid' ? 'No Regen' : dayPhase.isRestHours ? 'Night Watch' : dayPhase.phase === 'Evening' ? 'Dusk Watch' : 'Safe Zone'}
            </div>
          </div>

          <button
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Open Game Menu"
            className={`relative min-h-[44px] min-w-[44px] px-3 flex items-center justify-center gap-1.5 rounded border font-bold text-xs shadow-lg cursor-pointer whitespace-nowrap transition-colors ${
              menuOpen
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-amber-500/60 bg-[#0d111a]/95 text-amber-200 hover:border-amber-400'
            }`}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            <span>Menu</span>
            {(player.skillPoints > 0 || hud.worldEvent?.active) && !menuOpen && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-sm bg-rose-500 text-white text-[10px] font-mono-num leading-none">
                {player.skillPoints > 0 ? player.skillPoints : '!'}
              </span>
            )}
          </button>

          {/* Stylized Top-Right Drawer Grid */}
          {menuOpen && (
            <div className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-12 w-[min(92vw,340px)] max-h-[78dvh] overflow-y-auto rounded-lg border border-amber-500/45 bg-[#0f1522]/98 p-3 shadow-2xl z-50 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-xs">
                <div>
                  <div className="font-bold text-amber-300 font-display">{zone.name}</div>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono-num">
                    <span className="text-slate-400">Day {hud.dayNumber} · {timeStr} ·</span>
                    <span className={`inline-flex items-center gap-1 font-semibold ${phaseColorClass}`}>
                      <PhaseIcon className="w-3 h-3" />
                      {dayPhase.phase}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono-num">
                    {highestGuild.guildId ? `${highestGuild.rank} Guild Officer` : 'Unaffiliated Adventurer'}
                    {marriedNpcName ? ` · ♥ ${marriedNpcName}` : ''}
                  </div>
                </div>
                <button
                  onClick={() => setMenuOpen(false)}
                  className="p-1.5 rounded border border-slate-700 text-slate-300 hover:border-amber-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <DrawerBtn
                  icon={<Backpack className="w-4 h-4 text-amber-300" />}
                  label="Bag & Gear"
                  sub="Key I"
                  onClick={() => openFromDrawer('inventory')}
                />
                <DrawerBtn
                  icon={<Compass className="w-4 h-4 text-sky-400" />}
                  label="Atlas & Map"
                  sub="Key M"
                  onClick={() => openFromDrawer('map')}
                />
                <DrawerBtn
                  icon={<Crown className="w-4 h-4 text-violet-300" />}
                  label="Class & Skills"
                  sub={player.skillPoints > 0 ? `${player.skillPoints} SP Ready` : 'Key K'}
                  highlight={player.skillPoints > 0}
                  onClick={() => openFromDrawer('skills')}
                />
                <DrawerBtn
                  icon={<Hammer className="w-4 h-4 text-orange-300" />}
                  label="Craft & Market"
                  sub="Key C"
                  onClick={() => openFromDrawer('professions')}
                />
                <DrawerBtn
                  icon={<Wrench className="w-4 h-4 text-cyan-300" />}
                  label="Gear Repairs"
                  sub={`Min ${hud.minDurabilityPct}%`}
                  highlight={hud.minDurabilityPct < 50}
                  onClick={() => openFromDrawer('repairs')}
                />
                <DrawerBtn
                  icon={<Shield className="w-4 h-4 text-emerald-400" />}
                  label="Guilds & Home"
                  sub="Key H"
                  onClick={() => openFromDrawer('housing_guild')}
                />
                <DrawerBtn
                  icon={<Sparkles className="w-4 h-4 text-amber-400" />}
                  label="Horses & Coach"
                  sub={player.mount !== 'none' ? MOUNT_DEFS[player.mount].name : 'Stables'}
                  onClick={() => openFromDrawer('stables')}
                />
                <DrawerBtn
                  icon={<ScrollText className="w-4 h-4 text-rose-300" />}
                  label="Quests & Wars"
                  sub={hud.worldEvent?.active ? 'Event Active!' : 'Key Q'}
                  highlight={Boolean(hud.worldEvent?.active)}
                  onClick={() => openFromDrawer('quests')}
                />
                <DrawerBtn
                  icon={<Flame className="w-4 h-4 text-purple-400" />}
                  label="Weekly Dungeon"
                  sub="Preview"
                  onClick={() => openFromDrawer('weekly_dungeon')}
                />
                <DrawerBtn
                  icon={muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
                  label={muted ? 'Sound: Off' : 'Sound: On'}
                  sub="Audio"
                  onClick={onToggleMute}
                />
              </div>

              <button
                onClick={() => openFromDrawer('pause')}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded border border-slate-700 bg-[#151c2c] hover:border-amber-400 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <Pause className="w-4 h-4" />
                Pause, Save &amp; Title Screen (Esc)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Extra-Small Portrait/Landscape Compact Objective & Boss Bar */}
      <div className="flex sm:hidden flex-col items-center gap-1 -mt-1">
        {hud.worldEvent?.active && (
          <button
            onClick={() => onOpenModal('quests')}
            className="pointer-events-auto rounded border border-rose-500/70 bg-rose-950/90 px-2.5 py-0.5 text-[10px] font-bold text-rose-200 max-w-full truncate cursor-pointer"
          >
            {hud.worldEvent.title}
          </button>
        )}
        {hud.bossBar && (
          <div className="w-56 rounded border border-rose-500/50 bg-[#0d111a]/92 px-2.5 py-1 shadow-lg">
            <div className="flex justify-between text-[10px] mb-0.5">
              <span className="font-bold text-rose-200 truncate">{hud.bossBar.name}</span>
              <span className="font-mono-num text-amber-300">{hud.bossBar.hp}</span>
            </div>
            <div className="w-full h-1.5 rounded-sm bg-slate-800 overflow-hidden">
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
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="rounded-lg border border-rose-500/60 bg-[#131926] p-6 max-w-sm w-full text-center space-y-4">
            <h2 className="text-xl font-bold font-display text-rose-400">You Have Fallen</h2>
            <p className="text-xs text-slate-300">
              Your gear and progress remain intact. Return to Solgard Capital to recover and repair your equipment.
            </p>
            <div className="space-y-2">
              <button
                onClick={onRespawn}
                className="w-full min-h-[44px] py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
              >
                Revive in Solgard
              </button>
              {crazyGamesActive && onRewardedRevive && (
                <button
                  onClick={onRewardedRevive}
                  className="w-full min-h-[44px] py-2.5 rounded border border-emerald-400/70 bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-200 font-bold text-xs cursor-pointer"
                >
                  Watch Ad: Second Wind (Full Heal +150 G)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM PERIMETER: Interact Prompt + Action Hotbar */}
      <div className="flex flex-col items-center gap-1.5 max-w-full">
        {hud.interactPrompt && (
          <button
            onClick={onTriggerInteract}
            className="pointer-events-auto min-h-[44px] px-4 py-1.5 rounded border border-amber-400/70 bg-[#0d111a]/95 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 shadow-lg cursor-pointer whitespace-nowrap"
          >
            [E] {hud.interactPrompt.label}
          </button>
        )}

        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 rounded border border-slate-700/85 bg-[#0d111a]/92 px-2 py-1.5 shadow-xl max-w-full overflow-x-auto">
          <button
            onClick={onTriggerAttack}
            className="h-11 px-2.5 rounded border border-slate-600 bg-slate-800/90 hover:border-amber-400 text-left cursor-pointer shrink-0 whitespace-nowrap"
          >
            <div className="text-[9px] font-mono-num text-slate-400 flex items-center gap-1">
              <Swords className="w-2.5 h-2.5" /> SPACE
            </div>
            <div className="text-xs font-bold text-slate-100">Attack</div>
          </button>

          <button
            onClick={onTriggerDodge}
            className={`relative h-11 px-2.5 rounded border text-left cursor-pointer shrink-0 whitespace-nowrap ${
              hud.dodgeCooldown > 0
                ? 'border-slate-700 bg-slate-900/90'
                : 'border-sky-500/50 bg-sky-950/50 hover:border-sky-400'
            }`}
          >
            <div className="text-[9px] font-mono-num text-sky-300">SHIFT</div>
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
                className={`relative h-11 min-w-[66px] sm:min-w-[76px] px-2 rounded border text-left transition-colors cursor-pointer shrink-0 ${
                  locked
                    ? 'border-slate-800 bg-slate-900/60 opacity-50 cursor-not-allowed'
                    : cd > 0
                    ? 'border-slate-700 bg-slate-900/90'
                    : 'border-slate-600 bg-[#172033] hover:border-amber-400'
                }`}
              >
                <div className="flex items-center justify-between text-[9px] font-mono-num">
                  <span className="text-amber-300">{sk.slot}</span>
                  <span className="text-sky-400">{sk.manaCost}MP</span>
                </div>
                <div className="text-[11px] font-bold text-slate-100 truncate max-w-[68px]">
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

          <div className="w-px h-8 bg-slate-700 mx-0.5 shrink-0" />

          <button
            onClick={() => onUseQuickPotion('hp')}
            className="h-11 px-2 rounded border border-rose-500/40 bg-rose-950/50 hover:border-rose-400 text-left cursor-pointer shrink-0 whitespace-nowrap"
          >
            <div className="text-[9px] font-mono-num text-rose-300">HP Pot</div>
            <div className="text-xs font-bold font-mono-num text-slate-100">x{hpPotCount}</div>
          </button>

          <button
            onClick={() => onUseQuickPotion('mp')}
            className="h-11 px-2 rounded border border-sky-500/40 bg-sky-950/50 hover:border-sky-400 text-left cursor-pointer shrink-0 whitespace-nowrap"
          >
            <div className="text-[9px] font-mono-num text-sky-300">MP Pot</div>
            <div className="text-xs font-bold font-mono-num text-slate-100">x{mpPotCount}</div>
          </button>
        </div>
      </div>
    </div>
  );
};

const DrawerBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  sub: string;
  highlight?: boolean;
  onClick: () => void;
}> = ({ icon, label, sub, highlight, onClick }) => (
  <button
    onClick={onClick}
    className={`min-h-[48px] px-2.5 py-2 flex items-center gap-2 rounded border text-left cursor-pointer transition-colors ${
      highlight
        ? 'border-amber-400 bg-amber-500/15 hover:bg-amber-500/25'
        : 'border-slate-800 bg-[#141b2b] hover:border-amber-400/70'
    }`}
  >
    <div className="shrink-0">{icon}</div>
    <div className="min-w-0">
      <div className="text-xs font-bold text-slate-100 truncate">{label}</div>
      <div className="text-[10px] text-slate-400 truncate">{sub}</div>
    </div>
  </button>
);
