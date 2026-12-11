import {
  CARRIAGE_ROUTES,
  CLASSES,
  ENEMY_TEMPLATES,
  expForLevel,
  FACTION_GUILDS,
  GUILD_RANK_ORDER,
  GUILD_RANK_XP,
  ITEMS,
  MOUNT_DEFS,
  NPCS,
  QUESTS,
  RACES,
  TIER_ORDER,
  TRADE_PRODUCER_MAP,
  ZONES,
} from '../data/worldData';
import {
  CarriageRoute,
  ClassDef,
  CombatClassId,
  EquipmentDurabilityState,
  FactionGuildId,
  GameSaveData,
  Gender,
  GuildRank,
  ItemTier,
  MarketPriceState,
  MountTier,
  NpcDef,
  PlayerState,
  RaceId,
  WorldEventKind,
  WorldEventState,
  WorldState,
  ZoneId,
} from '../types/game';

export const CLASS_TIER_ORDER: ItemTier[] = ['Lower', 'Higher', 'Epic', 'Unique', 'Legendary'];
export const DAILY_GIFT_CAP = 2;

export interface NpcScheduleStatus {
  isAwake: boolean;
  label: string;
  sleepHoursText: string;
  activityText: string;
}

export type DayPhaseName = 'Morning' | 'Noon' | 'Afternoon' | 'Evening' | 'Night';

export interface DayPhaseInfo {
  hourFloat: number;
  phase: DayPhaseName;
  isNight: boolean;
  isLanternsLit: boolean;
  isRestHours: boolean;
  summary: string;
  tintColor: string;
  interiorTintColor: string;
  skyGlowColor: string;
  skyGlowEdgeColor: string;
  lanternIntensity: number;
}

interface LightingKeyframe {
  hour: number;
  r: number;
  g: number;
  b: number;
  a: number;
  lantern: number;
}

const LIGHTING_KEYFRAMES: LightingKeyframe[] = [
  { hour: 0.0, r: 8, g: 13, b: 38, a: 0.27, lantern: 0.36 },
  { hour: 4.0, r: 10, g: 15, b: 42, a: 0.25, lantern: 0.35 },
  { hour: 5.25, r: 34, g: 29, b: 82, a: 0.19, lantern: 0.30 },
  { hour: 6.0, r: 234, g: 120, b: 56, a: 0.11, lantern: 0.20 },
  { hour: 7.5, r: 253, g: 210, b: 124, a: 0.055, lantern: 0.08 },
  { hour: 9.5, r: 255, g: 245, b: 215, a: 0.02, lantern: 0.02 },
  { hour: 11.0, r: 255, g: 252, b: 240, a: 0.015, lantern: 0.0 },
  { hour: 13.0, r: 255, g: 254, b: 245, a: 0.01, lantern: 0.0 },
  { hour: 14.5, r: 253, g: 224, b: 140, a: 0.025, lantern: 0.0 },
  { hour: 16.5, r: 245, g: 168, b: 42, a: 0.075, lantern: 0.06 },
  { hour: 17.5, r: 234, g: 108, b: 34, a: 0.13, lantern: 0.16 },
  { hour: 19.0, r: 185, g: 62, b: 52, a: 0.15, lantern: 0.27 },
  { hour: 20.25, r: 54, g: 38, b: 108, a: 0.21, lantern: 0.33 },
  { hour: 21.25, r: 12, g: 18, b: 50, a: 0.26, lantern: 0.36 },
  { hour: 24.0, r: 8, g: 13, b: 38, a: 0.27, lantern: 0.36 },
];

function sampleLightingAtHour(hourFloat: number): {
  r: number;
  g: number;
  b: number;
  a: number;
  lantern: number;
} {
  const h = ((hourFloat % 24) + 24) % 24;
  for (let i = 0; i < LIGHTING_KEYFRAMES.length - 1; i++) {
    const k0 = LIGHTING_KEYFRAMES[i];
    const k1 = LIGHTING_KEYFRAMES[i + 1];
    if (h >= k0.hour && h <= k1.hour) {
      const span = Math.max(0.001, k1.hour - k0.hour);
      const t = (h - k0.hour) / span;
      return {
        r: Math.round(k0.r + (k1.r - k0.r) * t),
        g: Math.round(k0.g + (k1.g - k0.g) * t),
        b: Math.round(k0.b + (k1.b - k0.b) * t),
        a: Number((k0.a + (k1.a - k0.a) * t).toFixed(3)),
        lantern: Number((k0.lantern + (k1.lantern - k0.lantern) * t).toFixed(3)),
      };
    }
  }
  const last = LIGHTING_KEYFRAMES[0];
  return { r: last.r, g: last.g, b: last.b, a: last.a, lantern: last.lantern };
}

export function getDayPhaseInfo(worldTimeSeconds: number): DayPhaseInfo {
  const normalized = ((worldTimeSeconds % 1440) + 1440) % 1440;
  const hourFloat = normalized / 60;
  const light = sampleLightingAtHour(hourFloat);
  const tintColor = `rgba(${light.r}, ${light.g}, ${light.b}, ${light.a})`;
  const interiorAlpha = Number(Math.min(0.09, light.a * 0.34).toFixed(3));
  const interiorTintColor = `rgba(${light.r}, ${light.g}, ${light.b}, ${interiorAlpha})`;
  const isLanternsLit = hourFloat >= 17.5 || hourFloat < 6.5;
  const isNightWatch = hourFloat >= 19.5 || hourFloat < 5.5;
  const isRestHours = hourFloat >= 22 || hourFloat < 5.5;

  if (hourFloat >= 5.5 && hourFloat < 11) {
    return {
      hourFloat,
      phase: 'Morning',
      isNight: false,
      isLanternsLit,
      isRestHours: false,
      summary: hourFloat < 7.5 ? 'Morning · Sunrise & Opening Markets' : 'Morning · Fresh Sunlight',
      tintColor,
      interiorTintColor,
      skyGlowColor: 'rgba(253, 186, 116, 0.14)',
      skyGlowEdgeColor: 'rgba(253, 186, 116, 0)',
      lanternIntensity: light.lantern,
    };
  }
  if (hourFloat >= 11 && hourFloat < 14.5) {
    return {
      hourFloat,
      phase: 'Noon',
      isNight: false,
      isLanternsLit: false,
      isRestHours: false,
      summary: 'Noon · High Sun & Peak Trade',
      tintColor,
      interiorTintColor,
      skyGlowColor: 'rgba(254, 249, 195, 0.08)',
      skyGlowEdgeColor: 'rgba(254, 249, 195, 0)',
      lanternIntensity: light.lantern,
    };
  }
  if (hourFloat >= 14.5 && hourFloat < 17.5) {
    return {
      hourFloat,
      phase: 'Afternoon',
      isNight: false,
      isLanternsLit: false,
      isRestHours: false,
      summary: 'Afternoon · Warm Sun & Patrols',
      tintColor,
      interiorTintColor,
      skyGlowColor: 'rgba(251, 191, 36, 0.11)',
      skyGlowEdgeColor: 'rgba(251, 191, 36, 0)',
      lanternIntensity: light.lantern,
    };
  }
  if (hourFloat >= 17.5 && hourFloat < 21) {
    return {
      hourFloat,
      phase: 'Evening',
      isNight: isNightWatch,
      isLanternsLit: true,
      isRestHours: false,
      summary: hourFloat < 19.5 ? 'Evening · Sunset & Lit Lanterns' : 'Evening · Twilight Watch',
      tintColor,
      interiorTintColor,
      skyGlowColor: hourFloat < 19.5 ? 'rgba(249, 115, 22, 0.16)' : 'rgba(99, 102, 241, 0.12)',
      skyGlowEdgeColor: 'rgba(249, 115, 22, 0)',
      lanternIntensity: light.lantern,
    };
  }
  return {
    hourFloat,
    phase: 'Night',
    isNight: true,
    isLanternsLit: true,
    isRestHours,
    summary: isRestHours ? 'Night · Citizens Sleeping' : 'Night · Moonlit Lanterns',
    tintColor,
    interiorTintColor,
    skyGlowColor: 'rgba(129, 140, 248, 0.11)',
    skyGlowEdgeColor: 'rgba(129, 140, 248, 0)',
    lanternIntensity: light.lantern,
  };
}

export function getNpcScheduleStatus(npc: NpcDef, worldTimeSeconds: number): NpcScheduleStatus {
  const normalized = ((worldTimeSeconds % 1440) + 1440) % 1440;
  const hour = normalized / 60;
  const { phase } = getDayPhaseInfo(worldTimeSeconds);

  if (npc.socialRank === 'guard' || npc.role === 'guard') {
    const nightShift = hour >= 19.5 || hour < 5.5;
    return {
      isAwake: true,
      label: nightShift ? 'Night Watch' : phase === 'Evening' ? 'Dusk Patrol' : 'On Patrol',
      sleepHoursText: 'Rotating Shifts (24h)',
      activityText: nightShift
        ? 'Carrying lantern on Night Watch'
        : phase === 'Morning'
        ? 'Opening town gates for morning trade'
        : phase === 'Noon'
        ? 'Standing watch under high midday sun'
        : phase === 'Afternoon'
        ? 'Patrolling walls and trade squares'
        : 'Lighting wall sconces for evening watch',
    };
  }

  if (npc.role === 'innkeeper' || npc.role === 'stablemaster') {
    const nightShift = hour >= 22 || hour < 5.5;
    return {
      isAwake: true,
      label: nightShift ? 'Night Duty' : phase === 'Evening' ? 'Evening Rush' : 'Open',
      sleepHoursText: 'Open 24h for Travelers',
      activityText: nightShift
        ? 'Tending lanterns for late travelers'
        : phase === 'Evening'
        ? 'Serving warm ale and rooms for evening guests'
        : npc.occupation || npc.title,
    };
  }

  const isRoyalOrMaster =
    npc.socialRank === 'king' ||
    npc.socialRank === 'queen' ||
    npc.socialRank === 'swordmaster' ||
    npc.socialRank === 'archmage' ||
    npc.role === 'royal' ||
    npc.role === 'master';

  if (isRoyalOrMaster) {
    const sleeping = hour >= 22 || hour < 7;
    return {
      isAwake: !sleeping,
      label: sleeping ? 'Sleeping (Zzz)' : phase === 'Evening' ? 'Evening Salon' : 'In Court',
      sleepHoursText: 'Rests 22:00–07:00',
      activityText: sleeping
        ? 'Resting inside Private Royal Chambers until 07:00'
        : phase === 'Evening'
        ? 'Attending lantern-lit evening court dinner'
        : 'Holding Royal Court & Counsel',
    };
  }

  const sleeping = hour >= 22 || hour < 5.5;
  return {
    isAwake: !sleeping,
    label: sleeping ? 'Sleeping (Zzz)' : phase === 'Evening' ? 'Evening Leisure' : 'Awake',
    sleepHoursText: 'Sleeps 22:00–05:30',
    activityText: sleeping
      ? 'Asleep indoors behind shuttered doors until 05:30'
      : phase === 'Morning'
      ? `Morning rounds · ${npc.occupation || npc.title}`
      : phase === 'Noon'
      ? `Midday business · ${npc.occupation || npc.title}`
      : phase === 'Afternoon'
      ? `Afternoon craft · ${npc.occupation || npc.title}`
      : `Evening stroll under town lanterns`,
  };
}

// === DURABILITY HELPERS ===
export function getMaxDurabilityForTier(tier?: ItemTier): number {
  switch (tier) {
    case 'Higher':
      return 110;
    case 'Epic':
      return 145;
    case 'Unique':
      return 180;
    case 'Legendary':
      return 220;
    case 'Mythic':
      return 260;
    default:
      return 85;
  }
}

export function getDurabilityRatio(current: number, max: number): number {
  if (max <= 0) return 1;
  return Math.max(0, Math.min(1, current / max));
}

export function getDurabilityStatMultiplier(current: number, max: number): number {
  const ratio = getDurabilityRatio(current, max);
  if (ratio >= 0.5) return 1.0;
  if (ratio >= 0.2) return 0.8;
  return 0.5;
}

export function damagePlayerDurability(
  player: PlayerState,
  amount: number
): EquipmentDurabilityState {
  const d = player.durability || {
    weapon: 85,
    weaponMax: 85,
    armor: 85,
    armorMax: 85,
    ring: 85,
    ringMax: 85,
  };
  return {
    weapon: player.equipment.weapon ? Math.max(0, d.weapon - amount) : d.weapon,
    weaponMax: d.weaponMax,
    armor: player.equipment.armor ? Math.max(0, d.armor - amount * 0.9) : d.armor,
    armorMax: d.armorMax,
    ring: player.equipment.ring ? Math.max(0, d.ring - amount * 0.35) : d.ring,
    ringMax: d.ringMax,
  };
}

export function isDwarvenSmithRestricted(player: PlayerState, world: WorldState): boolean {
  if (!world.worldEvent?.active || world.worldEvent.kind !== 'race_war') return false;
  if (world.worldEvent.rivalRace !== 'dwarf') return false;
  if (player.race === 'dwarf') return false;
  const highestGuild = getHighestGuildRank(world);
  const ironRep = world.localReputation?.['ironpeak'] ?? 0;
  return highestGuild.rankIdx < 2 && ironRep < 40;
}

export function getRepairInfo(
  player: PlayerState,
  world: WorldState,
  isDwarvenSmith: boolean
): {
  totalCost: number;
  missingPoints: number;
  hasHighTierRisk: boolean;
  discountPct: number;
  restrictedByWar: boolean;
} {
  const d = player.durability;
  const wDef = player.equipment.weapon ? ITEMS[player.equipment.weapon] : null;
  const aDef = player.equipment.armor ? ITEMS[player.equipment.armor] : null;
  const rDef = player.equipment.ring ? ITEMS[player.equipment.ring] : null;

  const wTargetMax = wDef ? getMaxDurabilityForTier(wDef.tier) : d.weaponMax;
  const aTargetMax = aDef ? getMaxDurabilityForTier(aDef.tier) : d.armorMax;
  const rTargetMax = rDef ? getMaxDurabilityForTier(rDef.tier) : d.ringMax;

  const wCurMax = isDwarvenSmith ? wTargetMax : Math.min(wTargetMax, d.weaponMax);
  const aCurMax = isDwarvenSmith ? aTargetMax : Math.min(aTargetMax, d.armorMax);
  const rCurMax = isDwarvenSmith ? rTargetMax : Math.min(rTargetMax, d.ringMax);

  const missingPoints =
    (wDef ? Math.max(0, Math.ceil(wCurMax - d.weapon)) : 0) +
    (aDef ? Math.max(0, Math.ceil(aCurMax - d.armor)) : 0) +
    (rDef ? Math.max(0, Math.ceil(rCurMax - d.ring)) : 0);

  const hunterRankIdx = GUILD_RANK_ORDER.indexOf(world.factionGuilds?.hunter?.rank || 'Novice');
  const hunterJoined = world.factionGuilds?.hunter?.joined;
  let discountPct = 0;
  if (hunterJoined) {
    if (hunterRankIdx >= 4) discountPct = 25;
    else if (hunterRankIdx >= 3) discountPct = 20;
    else if (hunterRankIdx >= 1) discountPct = 10;
  }
  const baseRate = isDwarvenSmith ? 1.1 : 1.55;
  const rawCost = missingPoints * baseRate * (1 - discountPct / 100);
  const hasHighTierRisk =
    !isDwarvenSmith &&
    [wDef, aDef, rDef].some((it) => it && (it.tier === 'Unique' || it.tier === 'Legendary' || it.tier === 'Mythic'));

  return {
    totalCost: missingPoints > 0 ? Math.max(5, Math.round(rawCost)) : 0,
    missingPoints,
    hasHighTierRisk,
    discountPct,
    restrictedByWar: isDwarvenSmith && isDwarvenSmithRestricted(player, world),
  };
}

// === FACTION GUILD HELPERS ===
export function getGuildRankFromXp(xp: number): GuildRank {
  let rank: GuildRank = 'Novice';
  for (const r of GUILD_RANK_ORDER) {
    if (xp >= GUILD_RANK_XP[r]) rank = r;
  }
  return rank;
}

export function getHighestGuildRank(world: WorldState): {
  rank: GuildRank;
  rankIdx: number;
  guildId: FactionGuildId | null;
} {
  let bestIdx = -1;
  let bestGuild: FactionGuildId | null = null;
  let bestRank: GuildRank = 'Novice';
  (['merchant', 'hunter', 'mercenary'] as FactionGuildId[]).forEach((gId) => {
    const prog = world.factionGuilds?.[gId];
    if (!prog?.joined) return;
    const idx = GUILD_RANK_ORDER.indexOf(prog.rank);
    if (idx > bestIdx) {
      bestIdx = idx;
      bestGuild = gId;
      bestRank = prog.rank;
    }
  });
  return { rank: bestRank, rankIdx: bestIdx, guildId: bestGuild };
}

export function addFactionGuildXp(
  world: WorldState,
  guildId: FactionGuildId,
  xpGain: number
): WorldState {
  const prev = world.factionGuilds[guildId];
  if (!prev?.joined) return world;
  const nextXp = prev.xp + xpGain;
  return {
    ...world,
    factionGuilds: {
      ...world.factionGuilds,
      [guildId]: {
        ...prev,
        xp: nextXp,
        rank: getGuildRankFromXp(nextXp),
        completedContracts: prev.completedContracts + 1,
      },
    },
  };
}

// === DERIVED STATS ===
export interface DerivedStats {
  atk: number;
  def: number;
  maxHp: number;
  maxMp: number;
  crit: number;
  speed: number;
  expMult: number;
  tradeMult: number;
  craftBonus: number;
  hpRegenPerSec: number;
  mpRegenPerSec: number;
  lowDurabilityPenalty: boolean;
}

export function getDerivedStats(player: PlayerState, world: WorldState): DerivedStats {
  const cls = CLASSES[player.classId];
  const race = RACES[player.race];
  const tierInfo = cls.tiers.find((t) => t.tier === player.classTier) || cls.tiers[0];

  let atk = cls.baseAtk + (player.level - 1) * 4 + tierInfo.statBonus.atk;
  let def = cls.baseDef + (player.level - 1) * 2 + tierInfo.statBonus.def;
  let maxHp = cls.baseHp + (player.level - 1) * 22 + tierInfo.statBonus.maxHp;
  let maxMp = cls.baseMp + (player.level - 1) * 10 + tierInfo.statBonus.maxMp;
  let crit = 5 + race.statMods.critBonus;
  let speed = cls.baseSpeed * (1 + race.statMods.speedPct);
  let expMult = 1 + race.statMods.expPct;
  let tradeMult = 1 + race.statMods.tradePct + player.professions.merchant.level * 0.02;
  let craftBonus = race.statMods.craftBonus;
  let hpRegenPerSec = 0;
  let mpRegenPerSec = 0;
  let lowDurabilityPenalty = false;

  const d = player.durability || { weapon: 85, weaponMax: 85, armor: 85, armorMax: 85, ring: 85, ringMax: 85 };

  (['weapon', 'armor', 'ring'] as const).forEach((slot) => {
    const id = player.equipment[slot];
    if (id && ITEMS[id]?.stats) {
      const cur = slot === 'weapon' ? d.weapon : slot === 'armor' ? d.armor : d.ring;
      const mx = slot === 'weapon' ? d.weaponMax : slot === 'armor' ? d.armorMax : d.ringMax;
      const mult = getDurabilityStatMultiplier(cur, mx);
      if (mult < 1) lowDurabilityPenalty = true;
      const st = ITEMS[id].stats!;
      atk += (st.atk || 0) * mult;
      def += (st.def || 0) * mult;
      maxHp += (st.maxHp || 0) * mult;
      maxMp += (st.maxMp || 0) * mult;
      crit += (st.crit || 0) * mult;
      speed += (st.speed || 0) * mult;
    }
  });

  // Mounted speed bonus (overland only: towns, estates, forests)
  const zoneType = ZONES[player.zone]?.type;
  const isOverland = zoneType !== 'dungeon' && zoneType !== 'raid' && zoneType !== 'palace';
  if (player.mounted && player.mount !== 'none' && isOverland) {
    const mountBonus = MOUNT_DEFS[player.mount]?.speedBonus || 0;
    speed *= 1 + mountBonus;
  }

  // Skill Tree
  cls.skillTree.forEach((node) => {
    const rank = player.skillRanks[node.id] || 0;
    if (rank <= 0) return;
    if (node.effectKey === 'atk') {
      atk += node.bonusPerRank * rank;
      if (player.classId === 'mage') maxMp += 18 * rank;
      if (player.classId === 'rogue') crit += 3 * rank;
      if (player.classId === 'healer') maxMp += 20 * rank;
    } else if (node.effectKey === 'hp_def') {
      maxHp += node.bonusPerRank * rank;
      def += 3 * rank;
    } else if (node.effectKey === 'mp_hp') {
      maxMp += node.bonusPerRank * rank;
      maxHp += 15 * rank;
    } else if (node.effectKey === 'speed_hp') {
      maxHp += node.bonusPerRank * rank;
      speed += 8 * rank;
    } else if (node.effectKey === 'crit') {
      crit += node.bonusPerRank * rank;
    } else if (node.effectKey === 'skill_spd') {
      speed += 6 * rank;
      atk += 4 * rank;
    } else if (node.effectKey === 'titan') {
      if (player.classId === 'warrior' || player.classId === 'healer') {
        maxHp += node.bonusPerRank * rank;
        atk += 13 * rank;
      } else {
        atk += node.bonusPerRank * rank;
        maxMp += 40 * rank;
      }
    } else if (node.effectKey === 'apex') {
      atk += node.bonusPerRank * rank;
      crit += 7 * rank;
    }
  });

  // Housing furniture bonuses
  world.housingSlots.forEach((slot) => {
    if (!slot.furnitureId) return;
    if (slot.furnitureId === 'furn_hearth') {
      maxHp += 40;
      hpRegenPerSec += 2.5;
    } else if (slot.furnitureId === 'furn_anvil') {
      atk += 10;
      craftBonus += 0.12;
    } else if (slot.furnitureId === 'furn_alembic') {
      maxMp += 40;
      mpRegenPerSec += 2.0;
      craftBonus += 0.15;
    } else if (slot.furnitureId === 'furn_trophy') {
      atk += 15;
      crit += 4;
    }
  });
  maxHp += (world.housingLevel - 1) * 45;

  // Faction Guild Perks
  const fg = world.factionGuilds;
  if (fg?.merchant?.joined) {
    const mIdx = GUILD_RANK_ORDER.indexOf(fg.merchant.rank);
    tradeMult += mIdx === 1 ? 0.04 : mIdx === 2 ? 0.08 : mIdx === 3 ? 0.12 : mIdx >= 4 ? 0.18 : 0;
  }
  if (fg?.hunter?.joined) {
    const hIdx = GUILD_RANK_ORDER.indexOf(fg.hunter.rank);
    if (hIdx >= 2) crit += 12;
    else if (hIdx >= 1) crit += 8;
    if (hIdx >= 4) atk *= 1.15;
  }
  if (fg?.mercenary?.joined) {
    const cIdx = GUILD_RANK_ORDER.indexOf(fg.mercenary.rank);
    atk *= 1 + (cIdx >= 4 ? 0.25 : cIdx >= 3 ? 0.18 : cIdx >= 2 ? 0.12 : 0.05);
    if (cIdx >= 1) {
      craftBonus += 0.1;
      maxHp *= 1.08;
    }
    if (cIdx >= 2) def *= 1.12;
  }

  maxHp = Math.floor(maxHp * (1 + race.statMods.hpPct));
  maxMp = Math.floor(maxMp * (1 + race.statMods.mpPct));
  atk = Math.floor(atk * (1 + race.statMods.atkPct));

  // Married Spouse Blessing (commoner, noble, and royal perks)
  if (world.marriedNpcId) {
    const sp = NPCS[world.marriedNpcId];
    if (world.marriedNpcId === 'lyra') maxMp = Math.floor(maxMp * 1.15);
    else if (world.marriedNpcId === 'torin') {
      atk += 12;
      craftBonus += 0.1;
    } else if (world.marriedNpcId === 'seraphina') tradeMult += 0.15;
    else if (world.marriedNpcId === 'kaelen') {
      maxHp += 120;
      def += 8;
    } else if (world.marriedNpcId === 'vespera') {
      crit += 6;
      expMult += 0.1;
    } else if (sp?.socialRank === 'queen' || sp?.socialRank === 'king') {
      atk = Math.floor(atk * 1.15);
      maxHp = Math.floor(maxHp * 1.15);
      maxMp = Math.floor(maxMp * 1.15);
      tradeMult += 0.1;
    } else if (sp?.socialRank === 'noble') {
      maxHp += 90;
      atk += 10;
      tradeMult += 0.08;
    } else {
      maxHp += 60;
      atk += 8;
    }
  }

  return {
    atk: Math.max(1, Math.round(atk)),
    def: Math.max(0, Math.round(def)),
    maxHp: Math.max(50, Math.round(maxHp)),
    maxMp: Math.max(20, Math.round(maxMp)),
    crit: Math.min(78, Math.round(crit)),
    speed: Math.round(speed),
    expMult,
    tradeMult,
    craftBonus,
    hpRegenPerSec: player.zone === 'housing' ? hpRegenPerSec : 0,
    mpRegenPerSec: player.zone === 'housing' ? mpRegenPerSec : 0,
    lowDurabilityPenalty,
  };
}

export interface PowerAuthorityInfo {
  combatPower: number;
  authorityRank: number; // 1..5
  authorityTitle: string;
  hasRoyalSeal: boolean;
  nextRankHint: string;
}

export function getPlayerPowerAndAuthority(player: PlayerState, world: WorldState): PowerAuthorityInfo {
  const st = getDerivedStats(player, world);
  const tierIdx = Math.max(0, TIER_ORDER.indexOf(player.classTier));
  const highestGuild = getHighestGuildRank(world);
  const skillSum = Object.values(player.skillRanks).reduce((acc, v) => acc + v, 0);
  const questsClaimed = Object.values(world.activeQuests).filter((q) => q.claimed).length;

  const combatPower = Math.round(
    st.atk * 14 +
      st.def * 12 +
      st.maxHp * 0.75 +
      st.maxMp * 0.6 +
      st.crit * 8 +
      player.level * 45 +
      tierIdx * 420 +
      skillSum * 35 +
      questsClaimed * 50 +
      Math.max(0, highestGuild.rankIdx) * 160
  );

  const hasRoyalSeal = getItemCount(player.inventory, 'royal_seal') > 0;

  let baseRank = 1;
  if (player.level >= 21 || tierIdx >= 4 || combatPower >= 5400 || highestGuild.rankIdx >= 4) {
    baseRank = 5;
  } else if (player.level >= 15 || tierIdx >= 3 || combatPower >= 3600 || highestGuild.rankIdx >= 3) {
    baseRank = 4;
  } else if (player.level >= 10 || tierIdx >= 2 || combatPower >= 2400 || highestGuild.rankIdx >= 2) {
    baseRank = 3;
  } else if (player.level >= 5 || tierIdx >= 1 || combatPower >= 1450 || highestGuild.rankIdx >= 1) {
    baseRank = 2;
  }

  const authorityRank = Math.min(5, baseRank + (hasRoyalSeal ? 1 : 0));
  const titles: Record<number, string> = {
    1: 'Unproven Novice',
    2: 'Recognized Armiger',
    3: 'Renowned Champion',
    4: 'Eminent Commander',
    5: 'Sovereign Legend',
  };
  const nextHints: Record<number, string> = {
    1: 'Rank 2 needs Lv 5, Higher Tier, Bronze Guild, or 1,450 Power',
    2: 'Rank 3 needs Lv 10, Epic Tier, Silver Guild, or 2,400 Power',
    3: 'Rank 4 needs Lv 15, Unique Tier, Gold Guild, or 3,600 Power',
    4: 'Rank 5 needs Lv 21, Legendary Tier, Master Guild, or 5,400 Power',
    5: 'Peak Sovereign Authority Unlocked',
  };

  return {
    combatPower,
    authorityRank,
    authorityTitle: titles[authorityRank] || 'Unproven Novice',
    hasRoyalSeal,
    nextRankHint: nextHints[authorityRank] || '',
  };
}

// === SMART CASTLE & ESTATE GUARD LOGIC ===
export interface GuardGateResult {
  allowed: boolean;
  reason: string;
  bribeCost: number;
  persuasionChancePct: number;
  underWarAlert: boolean;
  targetZone: ZoneId;
}

export function evaluateGuardEntry(
  player: PlayerState,
  world: WorldState,
  targetZone: ZoneId
): GuardGateResult {
  const zDef = ZONES[targetZone];
  if (!zDef || (zDef.type !== 'palace' && zDef.type !== 'fief')) {
    return { allowed: true, reason: 'Open territory', bribeCost: 0, persuasionChancePct: 100, underWarAlert: false, targetZone };
  }

  const isPalace = zDef.type === 'palace';
  if (world.clearedGates?.[targetZone]) {
    return { allowed: true, reason: 'Gate seal recognized by watchmen', bribeCost: 0, persuasionChancePct: 100, underWarAlert: false, targetZone };
  }

  // Marriage check
  if (world.marriedNpcId) {
    const sp = NPCS[world.marriedNpcId];
    if (sp) {
      if (isPalace && sp.zone === targetZone) {
        return { allowed: true, reason: `Guards salute: Royal Consort of ${sp.name}`, bribeCost: 0, persuasionChancePct: 100, underWarAlert: false, targetZone };
      }
      if (!isPalace && (sp.houseId === targetZone || sp.governsFief === targetZone || sp.zone === targetZone)) {
        return { allowed: true, reason: `Estate guards recognize spouse of ${sp.name}`, bribeCost: 0, persuasionChancePct: 100, underWarAlert: false, targetZone };
      }
    }
  }

  // Active Quest check requiring entry (must be joined to guild if guild quest, or progressed/completed if NPC quest)
  const activeEntryQuest = Object.entries(world.activeQuests || {}).find(([qId, qs]) => {
    if (qs.claimed) return false;
    const qDef = QUESTS[qId];
    if (qDef?.requiredZoneEntry !== targetZone) return false;
    if (qDef.guildId) {
      const gProg = world.factionGuilds?.[qDef.guildId];
      if (!gProg?.joined) return false;
      if (qDef.minGuildRank) {
        return GUILD_RANK_ORDER.indexOf(gProg.rank) >= GUILD_RANK_ORDER.indexOf(qDef.minGuildRank);
      }
      return true;
    }
    return qs.progress > 0 || qs.completed;
  });
  if (activeEntryQuest) {
    return {
      allowed: true,
      reason: `Royal/Guild Mandate: ${QUESTS[activeEntryQuest[0]].title}`,
      bribeCost: 0,
      persuasionChancePct: 100,
      underWarAlert: false,
      targetZone,
    };
  }

  // High Guild Rank or Local Reputation or Authority Rank
  const highestGuild = getHighestGuildRank(world);
  const auth = getPlayerPowerAndAuthority(player, world);
  const kingdomRepKey = targetZone.replace('palace_', '').replace('fief_montfort', 'solgard').replace('fief_starbough', 'verdant').replace('fief_goldvein', 'ironpeak').replace('fief_devries', 'aurelia').replace('fief_valerius', 'ashen');
  const rep = Math.max(world.localReputation?.[targetZone] ?? 0, world.localReputation?.[kingdomRepKey] ?? 0);

  if (isPalace) {
    if (highestGuild.rankIdx >= 3) {
      return { allowed: true, reason: `${highestGuild.rank} Guild Rank grants Royal Palace access`, bribeCost: 0, persuasionChancePct: 100, underWarAlert: false, targetZone };
    }
    if (rep >= 60 || auth.authorityRank >= 4) {
      return { allowed: true, reason: 'Eminent standing & high local trust recognized', bribeCost: 0, persuasionChancePct: 100, underWarAlert: false, targetZone };
    }
  } else {
    if (highestGuild.rankIdx >= 2) {
      return { allowed: true, reason: `${highestGuild.rank} Guild Rank grants Noble Estate access`, bribeCost: 0, persuasionChancePct: 100, underWarAlert: false, targetZone };
    }
    if (rep >= 35 || auth.authorityRank >= 3) {
      return { allowed: true, reason: 'Trusted champion of the province admitted', bribeCost: 0, persuasionChancePct: 100, underWarAlert: false, targetZone };
    }
  }

  const underWarAlert =
    Boolean(world.worldEvent?.active && (world.worldEvent.kind === 'kingdom_war' || world.worldEvent.kind === 'race_war'));
  const baseCost = isPalace ? 420 : 180;
  const bribeCost = underWarAlert ? Math.round(baseCost * 1.8) : baseCost;
  const basePersuasion = 32 + auth.authorityRank * 10 + Math.max(0, highestGuild.rankIdx) * 8 + Math.floor(rep / 5);
  const persuasionChancePct = Math.max(12, Math.min(90, underWarAlert ? Math.round(basePersuasion * 0.55) : basePersuasion));

  return {
    allowed: false,
    reason: underWarAlert
      ? 'Guards are on Wartime High Alert! Entry restricted without Guild Rank, Royal Writ, Marriage, or heavy persuasion.'
      : isPalace
        ? 'Royal Palace Gate guarded! Requires Gold+ Guild Rank, High Reputation (60), Authority 4+, Active Royal Quest, Marriage, or Guard Check.'
        : 'Noble Estate Gate guarded! Requires Silver+ Guild Rank, Local Reputation (35), Authority 3+, Marriage, or Guard Check.',
    bribeCost,
    persuasionChancePct,
    underWarAlert,
    targetZone,
  };
}

// === WORLD NAVIGATION ===
export const WORLD_ROAD_EDGES: Record<ZoneId, ZoneId[]> = {
  solgard: ['palace_solgard', 'housing', 'guild_castle', 'fief_montfort', 'forest_ironpass', 'forest_solgard', 'forest_ashen_wastes'],
  palace_solgard: ['solgard'],
  housing: ['solgard'],
  guild_castle: ['solgard'],
  fief_montfort: ['solgard', 'forest_whisperwood'],
  forest_whisperwood: ['fief_montfort', 'verdant', 'fief_starbough'],
  verdant: ['forest_whisperwood', 'palace_verdant', 'fief_starbough', 'forest_corsair_cove'],
  palace_verdant: ['verdant'],
  fief_starbough: ['verdant', 'forest_whisperwood'],
  forest_ironpass: ['solgard', 'ironpeak', 'fief_goldvein'],
  ironpeak: ['forest_ironpass', 'palace_ironpeak', 'kingdom_frostwatch', 'fief_goldvein'],
  palace_ironpeak: ['ironpeak'],
  kingdom_frostwatch: ['ironpeak', 'palace_frostwatch'],
  palace_frostwatch: ['kingdom_frostwatch'],
  fief_goldvein: ['ironpeak', 'forest_ironpass', 'forest_ashen_wastes'],
  forest_solgard: ['solgard', 'forest_corsair_cove', 'aurelia', 'dungeon_warren'],
  dungeon_warren: ['forest_solgard'],
  forest_corsair_cove: ['verdant', 'forest_solgard', 'fief_devries', 'dungeon_crypt'],
  dungeon_crypt: ['forest_corsair_cove'],
  fief_devries: ['forest_corsair_cove', 'aurelia'],
  aurelia: ['forest_solgard', 'palace_aurelia', 'fief_devries', 'kingdom_sunspire'],
  palace_aurelia: ['aurelia'],
  kingdom_sunspire: ['aurelia', 'palace_sunspire'],
  palace_sunspire: ['kingdom_sunspire'],
  forest_ashen_wastes: ['solgard', 'fief_goldvein', 'ashen', 'dungeon_spire', 'daily_raid', 'dragons_den'],
  ashen: ['forest_ashen_wastes', 'palace_ashen', 'fief_valerius'],
  palace_ashen: ['ashen'],
  fief_valerius: ['ashen', 'dungeon_spire'],
  dungeon_spire: ['forest_ashen_wastes', 'fief_valerius'],
  dragons_den: ['forest_ashen_wastes'],
  daily_raid: ['forest_ashen_wastes'],
};

export function findZoneRoute(from: ZoneId, to: ZoneId): ZoneId[] {
  if (from === to) return [from];
  const queue: ZoneId[][] = [[from]];
  const visited = new Set<ZoneId>([from]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const curr = path[path.length - 1];
    const neighbors = WORLD_ROAD_EDGES[curr] || [];
    for (const next of neighbors) {
      if (next === to) return [...path, next];
      if (!visited.has(next)) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }
  return [from];
}

// === CARRIAGE HELPERS ===
export function getCarriageQuote(
  route: CarriageRoute,
  world: WorldState
): { cost: number; disrupted: boolean; warNote: string | null; discountPct: number } {
  const merchantJoined = world.factionGuilds?.merchant?.joined;
  const mRankIdx = merchantJoined ? GUILD_RANK_ORDER.indexOf(world.factionGuilds.merchant.rank) : -1;
  const discountMap = [10, 20, 30, 45, 60];
  const discountPct = mRankIdx >= 0 ? discountMap[Math.min(4, mRankIdx)] : 0;

  let warMult = 1.0;
  let disrupted = false;
  let warNote: string | null = null;
  const ev = world.worldEvent;

  if (ev?.active && ev.kind === 'kingdom_war' && route.borderCrossing) {
    const hitsRoute = ev.affectedKingdoms.includes(route.from) || ev.affectedKingdoms.includes(route.to);
    if (hitsRoute) {
      if (mRankIdx >= 3) {
        warNote = 'Gold+ Merchant Charter grants war-tariff exemption!';
      } else {
        warMult = 1.85;
        warNote = 'Kingdom War Surcharge (+85% border tariff)';
        if (route.from === ev.targetZone || route.to === ev.targetZone) {
          disrupted = true;
          warNote = 'Route Suspended by Active Border War (Gold+ Merchant Guild bypasses)';
        }
      }
    }
  }

  const cost = Math.max(12, Math.round(route.baseCost * warMult * (1 - discountPct / 100)));
  return { cost, disrupted, warNote, discountPct };
}

// === MARKET PRICING (ZERO SAME-MARKET EXPLOIT) ===
export function generateInitialMarketPrices(): MarketPriceState {
  const prices: MarketPriceState = {};
  const zoneIds: ZoneId[] = [
    'solgard', 'verdant', 'ironpeak', 'aurelia', 'ashen', 'kingdom_frostwatch', 'kingdom_sunspire',
    'fief_montfort', 'fief_starbough', 'fief_goldvein', 'fief_devries', 'fief_valerius',
    'forest_solgard', 'forest_whisperwood', 'forest_ironpass', 'forest_corsair_cove', 'forest_ashen_wastes',
    'guild_castle',
  ];
  const tradeIds = Object.keys(TRADE_PRODUCER_MAP);
  const materialIds = Object.values(ITEMS).filter((i) => i.category === 'material').map((i) => i.id);

  zoneIds.forEach((z) => {
    prices[z] = {};
    tradeIds.forEach((tId) => {
      const isProducer = TRADE_PRODUCER_MAP[tId] === z;
      const mult = isProducer ? 0.68 + Math.random() * 0.08 : 1.24 + Math.random() * 0.36;
      prices[z][tId] = {
        multiplier: Number(mult.toFixed(2)),
        trend: isProducer ? 'down' : 'up',
      };
    });
    const zoneBonus = ZONES[z]?.type === 'kingdom' ? 0.08 : ZONES[z]?.type === 'guild' ? 0.1 : ZONES[z]?.type === 'fief' ? 0.05 : 0;
    materialIds.forEach((mId) => {
      const mult = 0.9 + zoneBonus + Math.random() * 0.22;
      prices[z][mId] = {
        multiplier: Number(mult.toFixed(2)),
        trend: mult >= 1.08 ? 'up' : mult <= 0.95 ? 'down' : 'flat',
      };
    });
  });
  return prices;
}

export function tickMarketPrices(current: MarketPriceState): MarketPriceState {
  const next: MarketPriceState = {};
  Object.keys(current).forEach((zoneId) => {
    next[zoneId] = {};
    Object.keys(current[zoneId]).forEach((itemId) => {
      const prev = current[zoneId][itemId];
      const item = ITEMS[itemId];
      const isMaterial = item?.category === 'material';
      const isProducer = TRADE_PRODUCER_MAP[itemId] === zoneId;
      const min = isMaterial ? 0.85 : isProducer ? 0.64 : 1.12;
      const max = isMaterial ? 1.35 : isProducer ? 0.82 : 1.72;
      const delta = (Math.random() - 0.48) * (isMaterial ? 0.1 : 0.14);
      const nextVal = Math.max(min, Math.min(max, Number((prev.multiplier + delta).toFixed(2))));
      next[zoneId][itemId] = {
        multiplier: nextVal,
        trend: nextVal > prev.multiplier ? 'up' : nextVal < prev.multiplier ? 'down' : 'flat',
      };
    });
  });
  return next;
}

export function getItemMarketPrice(
  itemId: string,
  zone: ZoneId,
  world: WorldState,
  isSelling: boolean,
  tradeMult: number
): number {
  const item = ITEMS[itemId];
  if (!item) return 0;
  const marketZone = world.marketPrices[zone] ? zone : 'solgard';

  // World event price modifiers (wars spike weapons, armor, potions, and trade supply prices)
  let warBuyMult = 1.0;
  let warSellMult = 1.0;
  const ev = world.worldEvent;
  if (ev?.active) {
    const isAffected = ev.affectedKingdoms.includes(zone) || ev.targetZone === zone;
    if (ev.kind === 'kingdom_war' && isAffected) {
      if (item.category === 'weapon' || item.category === 'armor' || item.category === 'consumable' || item.category === 'trade_good') {
        warBuyMult = 1.28;
        warSellMult = 1.15;
      }
    } else if (ev.kind === 'race_war' && isAffected) {
      warBuyMult = 1.2;
      warSellMult = 0.95;
    }
  }

  if (item.category === 'trade_good') {
    const mult = world.marketPrices[marketZone]?.[itemId]?.multiplier ?? 1.0;
    const localBuyPrice = Math.max(4, Math.round(item.baseValue * mult * warBuyMult));
    if (!isSelling) {
      return localBuyPrice;
    }
    // Strict bid-ask spread: local sell price is ALWAYS strictly below local buy price (< localBuyPrice)
    // Example: Grain base=40. In Solgard (producer, mult=0.70): buy=28g, sell=min(27, ~22g).
    // In Aurelia (non-producer, mult=1.45): buy=58g, sell=min(57, round(40*1.45*0.80*tradeMult)) = ~48g+!
    const spreadRate = 0.78;
    const rawSell = Math.round(item.baseValue * mult * spreadRate * warSellMult * Math.min(1.22, tradeMult));
    return Math.max(1, Math.min(localBuyPrice - 1, rawSell));
  }

  if (item.category === 'material') {
    const zoneBonus = ZONES[zone]?.type === 'kingdom' ? 1.08 : ZONES[zone]?.type === 'guild' ? 1.1 : 1.0;
    const mult = world.marketPrices[marketZone]?.[itemId]?.multiplier ?? zoneBonus;
    const localBuyPrice = Math.max(3, Math.round(item.baseValue * 1.35 * warBuyMult));
    if (!isSelling) return localBuyPrice;
    const rawSell = Math.round(item.baseValue * mult * Math.min(1.3, tradeMult));
    return Math.max(1, Math.min(localBuyPrice - 1, rawSell));
  }

  const buyPrice = Math.max(2, Math.round(item.baseValue * warBuyMult));
  if (!isSelling) return buyPrice;
  const sellPrice = Math.max(1, Math.round(item.baseValue * 0.52 * (1 + (tradeMult - 1) * 0.25)));
  return Math.min(buyPrice - 1, sellPrice);
}

// === RARE WORLD EVENT SCHEDULER (3%–5% per week + strict cooldown) ===
export function maybeUpdateWorldEvent(world: WorldState): {
  nextWorld: WorldState;
  announcement: string | null;
} {
  let ev = world.worldEvent;
  let cooldownUntil = world.lastEventCooldownUntilDay ?? 1;

  // Expire finished events
  if (ev?.active && world.dayNumber > ev.endsDay) {
    const expiredTitle = ev.title;
    ev = null;
    cooldownUntil = world.dayNumber + 6;
    return {
      nextWorld: {
        ...world,
        worldEvent: null,
        lastEventCooldownUntilDay: cooldownUntil,
        lastEventCheckDay: world.dayNumber,
      },
      announcement: `World News: ${expiredTitle} has subsided across Aethervale.`,
    };
  }

  // Trigger check strictly on 7-day cycles after cooldown (~4% chance)
  if (
    !ev &&
    world.dayNumber >= cooldownUntil &&
    world.dayNumber - (world.lastEventCheckDay ?? 0) >= 7
  ) {
    const roll = Math.random();
    if (roll < 0.04) {
      const eventPool: WorldEventKind[] = ['kingdom_war', 'race_war', 'monster_raid', 'abyss_raid'];
      const weights = [0.3, 0.25, 0.3, 0.15];
      let acc = 0;
      let chosen: WorldEventKind = 'monster_raid';
      const r2 = Math.random();
      for (let i = 0; i < eventPool.length; i++) {
        acc += weights[i];
        if (r2 <= acc) {
          chosen = eventPool[i];
          break;
        }
      }

      let newEv: WorldEventState;
      if (chosen === 'kingdom_war') {
        newEv = {
          active: true,
          kind: 'kingdom_war',
          title: 'Solgard–Ashen Border War',
          description: 'Cross-border carriages disrupted or taxed; war markets surge & Castle Guards enter high alert!',
          targetZone: 'ashen',
          affectedKingdoms: ['solgard', 'ashen', 'fief_valerius'],
          startedDay: world.dayNumber,
          endsDay: world.dayNumber + 3,
          raidWavesRemaining: 0,
        };
      } else if (chosen === 'race_war') {
        newEv = {
          active: true,
          kind: 'race_war',
          title: 'Racial Tensions: Ironpeak Anvil Embargo',
          description: 'Dwarven Blacksmith master-repairs restricted to Dwarves, Gold+ Guild officers, or high Ironpeak reputation.',
          targetZone: 'ironpeak',
          affectedKingdoms: ['ironpeak', 'fief_goldvein', 'solgard'],
          rivalRace: 'dwarf',
          startedDay: world.dayNumber,
          endsDay: world.dayNumber + 3,
          raidWavesRemaining: 0,
        };
      } else if (chosen === 'monster_raid') {
        const targets: ZoneId[] = ['solgard', 'verdant', 'aurelia', 'fief_montfort'];
        const tz = targets[Math.floor(Math.random() * targets.length)];
        newEv = {
          active: true,
          kind: 'monster_raid',
          title: `Monster Raid on ${ZONES[tz].name}!`,
          description: `Monster hordes besiege ${ZONES[tz].name}! Town buildings locked until defenders repel the raid waves.`,
          targetZone: tz,
          affectedKingdoms: [tz],
          startedDay: world.dayNumber,
          endsDay: world.dayNumber + 2,
          raidWavesRemaining: 3,
        };
      } else {
        newEv = {
          active: true,
          kind: 'abyss_raid',
          title: 'ULTRA-RARE: Abyssal Rift Invasion!',
          description: 'Dimensional rifts tear open around Cinderbrook & Solgard! Heavy durability wear (3x) — drops Mythic/Unique relics!',
          targetZone: 'forest_ashen_wastes',
          affectedKingdoms: ['forest_ashen_wastes', 'solgard', 'ashen'],
          startedDay: world.dayNumber,
          endsDay: world.dayNumber + 3,
          raidWavesRemaining: 4,
        };
      }

      return {
        nextWorld: {
          ...world,
          worldEvent: newEv,
          lastEventCheckDay: world.dayNumber,
        },
        announcement: `WORLD ALERT: ${newEv.title} — ${newEv.description}`,
      };
    }

    return {
      nextWorld: {
        ...world,
        lastEventCheckDay: world.dayNumber,
      },
      announcement: null,
    };
  }

  return { nextWorld: world, announcement: null };
}

export function isBuildingLockedByRaid(world: WorldState, zoneId: ZoneId): boolean {
  const ev = world.worldEvent;
  return Boolean(
    ev?.active &&
      ev.kind === 'monster_raid' &&
      ev.targetZone === zoneId &&
      ev.raidWavesRemaining > 0
  );
}

// === GIFTING & HARD-TO-RAISE LOVE BAR ===
export function isOppositeSexRomanceEligible(
  player: PlayerState,
  npc: NpcDef
): boolean {
  if (!npc.marriageable) return false;
  return npc.gender !== player.gender;
}

export function getGiftsGivenToday(world: WorldState, npcId: string): number {
  if (!world.dailyGifts || world.dailyGifts.day !== world.dayNumber) return 0;
  return world.dailyGifts.counts[npcId] || 0;
}

export function applyNpcGift(
  player: PlayerState,
  world: WorldState,
  npcId: string,
  itemId: string
): {
  success: boolean;
  message: string;
  nextPlayer: PlayerState;
  nextWorld: WorldState;
} {
  const npc = NPCS[npcId];
  const item = ITEMS[itemId];
  if (!npc || !item) return { success: false, message: 'Invalid gift.', nextPlayer: player, nextWorld: world };

  const currentCounts = world.dailyGifts?.day === world.dayNumber ? world.dailyGifts.counts : {};
  const givenToday = currentCounts[npcId] || 0;
  if (givenToday >= DAILY_GIFT_CAP) {
    return {
      success: false,
      message: `${npc.name} appreciates your thoughtfulness, but you reached the daily gift limit (${DAILY_GIFT_CAP}/${DAILY_GIFT_CAP}) for today.`,
      nextPlayer: player,
      nextWorld: world,
    };
  }

  let trustDelta = 1;
  let loveDelta = 1;
  let reactionNote = 'politely accepts';

  if (npc.favoriteGifts.includes(itemId)) {
    trustDelta = 7;
    loveDelta = 6;
    reactionNote = 'is deeply touched by';
  } else if (npc.likedGifts.includes(itemId)) {
    trustDelta = 4;
    loveDelta = 3;
    reactionNote = 'warmly smiles at';
  } else if (npc.dislikedGifts?.includes(itemId) || itemId === 'slime_gel') {
    trustDelta = -4;
    loveDelta = -5;
    reactionNote = 'wrinkles their nose in distaste at';
  } else if (item.baseValue >= 150) {
    trustDelta = 3;
    loveDelta = 2;
  }

  const romanceEligible = isOppositeSexRomanceEligible(player, npc);
  const prevTrust = world.npcTrust[npcId] || 0;
  const prevLove = world.npcLove?.[npcId] || 0;
  const nextTrust = Math.max(0, Math.min(100, prevTrust + trustDelta));
  const nextLove = romanceEligible ? Math.max(0, Math.min(100, prevLove + loveDelta)) : prevLove;

  const nextCounts = { ...currentCounts, [npcId]: givenToday + 1 };
  const nextPlayer = {
    ...player,
    inventory: removeItemFromInventory(player.inventory, itemId, 1),
  };
  const nextWorld: WorldState = {
    ...world,
    npcTrust: { ...world.npcTrust, [npcId]: nextTrust },
    npcLove: { ...(world.npcLove || {}), [npcId]: nextLove },
    dailyGifts: { day: world.dayNumber, counts: nextCounts },
  };

  const loveTxt = romanceEligible ? ` | Love ${loveDelta >= 0 ? '+' : ''}${loveDelta}% (${nextLove}%)` : '';
  return {
    success: true,
    message: `${npc.name} ${reactionNote} your ${item.name}! (Trust ${trustDelta >= 0 ? '+' : ''}${trustDelta}${loveTxt})`,
    nextPlayer,
    nextWorld,
  };
}

// === INVENTORY HELPERS ===
export function addItemToInventory(inv: PlayerState['inventory'], itemId: string, qty: number): PlayerState['inventory'] {
  if (qty <= 0) return inv;
  const copy = inv.map((e) => ({ ...e }));
  const existing = copy.find((e) => e.itemId === itemId);
  if (existing) {
    existing.qty += qty;
  } else {
    copy.push({ itemId, qty });
  }
  return copy;
}

export function removeItemFromInventory(inv: PlayerState['inventory'], itemId: string, qty: number): PlayerState['inventory'] {
  const copy = inv.map((e) => ({ ...e }));
  const idx = copy.findIndex((e) => e.itemId === itemId);
  if (idx === -1) return copy;
  copy[idx].qty -= qty;
  if (copy[idx].qty <= 0) {
    copy.splice(idx, 1);
  }
  return copy;
}

export function getItemCount(inv: PlayerState['inventory'], itemId: string): number {
  return inv.find((e) => e.itemId === itemId)?.qty || 0;
}

// === STATE CREATION & BACKWARD-COMPATIBLE MIGRATION ===
export function createNewGameState(
  name: string,
  race: RaceId,
  classId: CombatClassId,
  gender: Gender = 'male'
): GameSaveData {
  const cls = CLASSES[classId];
  const initialQuests: WorldState['activeQuests'] = {};
  Object.keys(QUESTS).forEach((qId) => {
    initialQuests[qId] = { progress: 0, completed: false, claimed: false };
  });

  const initialTrust: Record<string, number> = {};
  const initialLove: Record<string, number> = {};
  Object.keys(NPCS).forEach((nId) => {
    initialTrust[nId] = 10;
    initialLove[nId] = 0;
  });

  const startZone = RACES[race].homeland === 'ashen' ? 'solgard' : RACES[race].homeland;

  const player: PlayerState = {
    name: name.trim() || 'Aetherborn',
    gender,
    race,
    classId,
    classTier: 'Lower',
    level: 1,
    exp: 0,
    expToNext: expForLevel(1),
    hp: cls.baseHp,
    maxHp: cls.baseHp,
    mp: cls.baseMp,
    maxMp: cls.baseMp,
    gold: 200,
    skillPoints: 1,
    skillRanks: {},
    equipment: {
      weapon: 'rusty_blade',
      armor: 'traveler_tunic',
      ring: 'copper_band',
    },
    durability: {
      weapon: 85,
      weaponMax: 85,
      armor: 85,
      armorMax: 85,
      ring: 85,
      ringMax: 85,
    },
    mount: 'none',
    mounted: false,
    inventory: [
      { itemId: 'minor_hp_pot', qty: 4 },
      { itemId: 'mana_tonic', qty: 2 },
      { itemId: 'sunleaf', qty: 2 },
      { itemId: 'copper_ore', qty: 2 },
    ],
    professions: {
      blacksmith: { level: 1, exp: 0 },
      alchemist: { level: 1, exp: 0 },
      merchant: { level: 1, exp: 0, totalProfit: 0 },
    },
    zone: startZone,
    x: 44 * 32,
    y: 31 * 32,
    discoveredWaystones: [
      'solgard', 'verdant', 'ironpeak', 'aurelia', 'ashen', 'kingdom_frostwatch', 'kingdom_sunspire',
      'fief_montfort', 'fief_starbough', 'fief_goldvein', 'fief_devries', 'fief_valerius',
      'forest_solgard', 'forest_whisperwood', 'forest_ironpass', 'forest_corsair_cove', 'forest_ashen_wastes',
      'housing', 'guild_castle',
    ],
  };

  const world: WorldState = {
    worldTimeSeconds: 480,
    dayNumber: 1,
    lastMarketTick: Date.now(),
    marketPrices: generateInitialMarketPrices(),
    npcTrust: initialTrust,
    npcLove: initialLove,
    dailyGifts: { day: 1, counts: {} },
    localReputation: { solgard: 10, verdant: 10, ironpeak: 10, aurelia: 10, ashen: 5 },
    clearedGates: {},
    marriedNpcId: null,
    lastSpouseGiftDay: 0,
    activeQuests: initialQuests,
    housingLevel: 1,
    housingSlots: Array.from({ length: 6 }, (_, i) => ({ slotIndex: i, furnitureId: i === 0 ? 'furn_hearth' : null })),
    factionGuilds: {
      merchant: { joined: false, xp: 0, rank: 'Novice', completedContracts: 0 },
      hunter: { joined: false, xp: 0, rank: 'Novice', completedContracts: 0 },
      mercenary: { joined: false, xp: 0, rank: 'Novice', completedContracts: 0 },
    },
    worldEvent: null,
    lastEventCheckDay: 1,
    lastEventCooldownUntilDay: 3,
    discoveredDragonsDen: false,
    queenStoryUnlocked: false,
    lastDailyRaidDay: 0,
    dailyRaidClears: 0,
    enemiesSlain: 0,
    dungeonsCleared: 0,
    openedChests: [],
    discussedTopics: [],
    trackedZoneId: null,
    fiefDevelopment: {
      fief_montfort: 1,
      fief_starbough: 1,
      fief_goldvein: 1,
      fief_devries: 1,
      fief_valerius: 1,
    },
  };

  const derived = getDerivedStats(player, world);
  player.maxHp = derived.maxHp;
  player.hp = derived.maxHp;
  player.maxMp = derived.maxMp;
  player.mp = derived.maxMp;

  return {
    version: 3,
    savedAt: Date.now(),
    player,
    world,
  };
}

export function normalizeLoadedSaveData(raw: any): GameSaveData | null {
  if (!raw?.player || !raw?.world) return null;
  const fresh = createNewGameState(
    raw.player.name || 'Aetherborn',
    raw.player.race || 'human',
    raw.player.classId || 'warrior',
    raw.player.gender || 'male'
  );

  const player: PlayerState = {
    ...fresh.player,
    ...raw.player,
    gender: raw.player.gender || 'male',
    durability: raw.player.durability || fresh.player.durability,
    mount: raw.player.mount || 'none',
    mounted: Boolean(raw.player.mounted),
  };

  const world: WorldState = {
    ...fresh.world,
    ...raw.world,
    npcTrust: { ...fresh.world.npcTrust, ...(raw.world.npcTrust || {}) },
    npcLove: { ...fresh.world.npcLove, ...(raw.world.npcLove || {}) },
    dailyGifts: raw.world.dailyGifts || fresh.world.dailyGifts,
    localReputation: { ...fresh.world.localReputation, ...(raw.world.localReputation || {}) },
    clearedGates: raw.world.clearedGates || {},
    activeQuests: { ...fresh.world.activeQuests, ...(raw.world.activeQuests || {}) },
    factionGuilds: raw.world.factionGuilds || fresh.world.factionGuilds,
    worldEvent: raw.world.worldEvent ?? null,
    lastEventCheckDay: raw.world.lastEventCheckDay ?? raw.world.dayNumber ?? 1,
    lastEventCooldownUntilDay: raw.world.lastEventCooldownUntilDay ?? 3,
    discoveredDragonsDen: Boolean(raw.world.discoveredDragonsDen),
    queenStoryUnlocked: Boolean(raw.world.queenStoryUnlocked),
  };

  return {
    version: 3,
    savedAt: raw.savedAt || Date.now(),
    player,
    world,
  };
}

export function getNextTier(tier: ItemTier): ItemTier | null {
  const idx = CLASS_TIER_ORDER.indexOf(tier);
  if (idx === -1 || idx >= CLASS_TIER_ORDER.length - 1) return null;
  return CLASS_TIER_ORDER[idx + 1];
}

export function canAscendClass(player: PlayerState, world: WorldState): {
  canAscend: boolean;
  nextTierInfo: ClassDef['tiers'][number] | null;
  missingLevel: boolean;
  missingQuest: boolean;
  missingMaterials: { itemId: string; have: number; need: number }[];
} {
  const cls = CLASSES[player.classId];
  const nextTier = getNextTier(player.classTier);
  if (!nextTier) {
    return { canAscend: false, nextTierInfo: null, missingLevel: false, missingQuest: false, missingMaterials: [] };
  }
  const info = cls.tiers.find((t) => t.tier === nextTier) || null;
  if (!info) {
    return { canAscend: false, nextTierInfo: null, missingLevel: false, missingQuest: false, missingMaterials: [] };
  }
  const missingLevel = player.level < info.minLevel;
  const qState = world.activeQuests[info.questIdRequired];
  const missingQuest = !qState || (!qState.completed && !qState.claimed);
  const missingMaterials = info.materialsRequired
    .map((m) => ({ itemId: m.itemId, have: getItemCount(player.inventory, m.itemId), need: m.qty }))
    .filter((m) => m.have < m.need);

  return {
    canAscend: !missingLevel && !missingQuest && missingMaterials.length === 0,
    nextTierInfo: info,
    missingLevel,
    missingQuest,
    missingMaterials,
  };
}

export function updateQuestProgressOnKill(
  world: WorldState,
  enemyId: string
): { nextWorld: WorldState; newlyCompletedTitles: string[] } {
  const tmpl = ENEMY_TEMPLATES[enemyId];
  if (!tmpl) return { nextWorld: world, newlyCompletedTitles: [] };

  const newlyCompletedTitles: string[] = [];
  const nextQuests = { ...world.activeQuests };

  Object.values(QUESTS).forEach((q) => {
    if (q.objectiveType !== 'kill') return;
    if (q.guildId && !world.factionGuilds?.[q.guildId]?.joined) return;
    const state = nextQuests[q.id] || { progress: 0, completed: false, claimed: false };
    if (state.completed || state.claimed) return;

    const matches =
      q.targetId === enemyId ||
      q.targetId === tmpl.family ||
      (q.targetId === 'abyss_raid' && (tmpl.family === 'abyss_raid' || world.worldEvent?.kind === 'monster_raid' || world.worldEvent?.kind === 'abyss_raid')) ||
      (q.targetId === 'spire' && tmpl.family === 'drake') ||
      (q.targetId === 'drake' && tmpl.family === 'dragons_den') ||
      (q.targetId === 'any_early' && (tmpl.family === 'any_early' || tmpl.family === 'goblin'));

    if (matches) {
      const nextProg = Math.min(q.targetQty, state.progress + 1);
      const isNowDone = nextProg >= q.targetQty;
      nextQuests[q.id] = {
        ...state,
        progress: nextProg,
        completed: isNowDone,
      };
      if (isNowDone) {
        newlyCompletedTitles.push(q.title);
      }
    }
  });

  return {
    nextWorld: { ...world, activeQuests: nextQuests },
    newlyCompletedTitles,
  };
}

export function getZoneDisplayLabel(zoneId: ZoneId): string {
  const z = ZONES[zoneId];
  return `${z.name} · ${z.kingdom}`;
}
