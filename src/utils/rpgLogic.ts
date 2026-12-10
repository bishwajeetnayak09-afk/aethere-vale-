import {
  CLASSES,
  ENEMY_TEMPLATES,
  expForLevel,
  INITIAL_COMPANIONS,
  INITIAL_GUILD_BUILDINGS,
  ITEMS,
  NPCS,
  QUESTS,
  RACES,
  TIER_ORDER,
  TRADE_PRODUCER_MAP,
  ZONES,
} from '../data/worldData';
import {
  ClassDef,
  CombatClassId,
  GameSaveData,
  ItemTier,
  MarketPriceState,
  NpcDef,
  PlayerState,
  RaceId,
  WorldState,
  ZoneId,
} from '../types/game';

export interface NpcScheduleStatus {
  isAwake: boolean;
  label: string;
  sleepHoursText: string;
  activityText: string;
}

export function getDayPhaseInfo(worldTimeSeconds: number): {
  hourFloat: number;
  phase: 'Dawn' | 'Day' | 'Evening' | 'Night';
  isNight: boolean;
  isRestHours: boolean;
  summary: string;
} {
  const normalized = ((worldTimeSeconds % 1440) + 1440) % 1440;
  const hourFloat = normalized / 60;
  if (hourFloat >= 5.5 && hourFloat < 8) {
    return {
      hourFloat,
      phase: 'Dawn',
      isNight: false,
      isRestHours: false,
      summary: 'Dawn · Markets Opening',
    };
  }
  if (hourFloat >= 8 && hourFloat < 18.5) {
    return {
      hourFloat,
      phase: 'Day',
      isNight: false,
      isRestHours: false,
      summary: 'Daylight · Towns Active',
    };
  }
  if (hourFloat >= 18.5 && hourFloat < 22) {
    return {
      hourFloat,
      phase: 'Evening',
      isNight: true,
      isRestHours: false,
      summary: 'Evening · Lanterns Lit',
    };
  }
  return {
    hourFloat,
    phase: 'Night',
    isNight: true,
    isRestHours: true,
    summary: 'Night · Citizens Sleeping',
  };
}

export function getNpcScheduleStatus(npc: NpcDef, worldTimeSeconds: number): NpcScheduleStatus {
  const normalized = ((worldTimeSeconds % 1440) + 1440) % 1440;
  const hour = normalized / 60;

  if (npc.socialRank === 'guard') {
    const nightShift = hour >= 20 || hour < 5.5;
    return {
      isAwake: true,
      label: nightShift ? 'Night Watch' : 'On Patrol',
      sleepHoursText: 'Rotating Shifts (24h)',
      activityText: nightShift
        ? 'Carrying lantern on Night Watch'
        : 'Guarding the walls and gates',
    };
  }

  if (npc.role === 'innkeeper') {
    const nightShift = hour >= 22 || hour < 5.5;
    return {
      isAwake: true,
      label: nightShift ? 'Night Innkeeper' : 'Hearth Open',
      sleepHoursText: 'Open 24h for Travelers',
      activityText: nightShift
        ? 'Tending the hearth for late travelers'
        : 'Serving warm roast & rooms',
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
      label: sleeping ? 'Sleeping (Zzz)' : 'In Court',
      sleepHoursText: 'Rests 22:00–07:00',
      activityText: sleeping
        ? 'Resting inside Private Royal Chambers until 07:00'
        : 'Holding Royal Court & Counsel',
    };
  }

  const sleeping = hour >= 22 || hour < 5.5;
  return {
    isAwake: !sleeping,
    label: sleeping ? 'Sleeping (Zzz)' : 'Awake',
    sleepHoursText: 'Sleeps 22:00–05:30',
    activityText: sleeping
      ? npc.transport === 'carriage'
        ? 'Coach parked; retiring in Estate Quarters until 05:30'
        : 'Asleep indoors behind shuttered doors until 05:30'
      : npc.occupation || npc.title,
  };
}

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
}

export function getDerivedStats(player: PlayerState, world: WorldState): DerivedStats {
  const cls = CLASSES[player.classId];
  const race = RACES[player.race];
  const tierIdx = TIER_ORDER.indexOf(player.classTier);
  const tierInfo = cls.tiers[Math.max(0, tierIdx)];

  let atk = cls.baseAtk + (player.level - 1) * 4 + tierInfo.statBonus.atk;
  let def = cls.baseDef + (player.level - 1) * 2 + tierInfo.statBonus.def;
  let maxHp = cls.baseHp + (player.level - 1) * 22 + tierInfo.statBonus.maxHp;
  let maxMp = cls.baseMp + (player.level - 1) * 10 + tierInfo.statBonus.maxMp;
  let crit = 5 + race.statMods.critBonus;
  let speed = cls.baseSpeed * (1 + race.statMods.speedPct);
  let expMult = 1 + race.statMods.expPct;
  let tradeMult = 1 + race.statMods.tradePct;
  let craftBonus = race.statMods.craftBonus;
  let hpRegenPerSec = 0; // Only applies inside Homestead Hearth sanctuary
  let mpRegenPerSec = 0;

  // Equipment
  (['weapon', 'armor', 'ring'] as const).forEach((slot) => {
    const id = player.equipment[slot];
    if (id && ITEMS[id]?.stats) {
      const st = ITEMS[id].stats!;
      atk += st.atk || 0;
      def += st.def || 0;
      maxHp += st.maxHp || 0;
      maxMp += st.maxMp || 0;
      crit += st.crit || 0;
      speed += st.speed || 0;
    }
  });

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

  // Guild Castle bonuses
  const keepLvl = world.guildBuildings.find((b) => b.id === 'keep')?.level || 1;
  const barracksLvl = world.guildBuildings.find((b) => b.id === 'barracks')?.level || 1;
  const treasuryLvl = world.guildBuildings.find((b) => b.id === 'treasury')?.level || 1;
  const alchemyLvl = world.guildBuildings.find((b) => b.id === 'alchemy_tower')?.level || 1;

  maxHp = Math.floor(maxHp * (1 + race.statMods.hpPct + (keepLvl - 1) * 0.05));
  maxMp = Math.floor(maxMp * (1 + race.statMods.mpPct));
  atk = Math.floor(atk * (1 + race.statMods.atkPct + (keepLvl - 1) * 0.05));
  expMult += (barracksLvl - 1) * 0.08;
  tradeMult += (treasuryLvl - 1) * 0.1 + player.professions.merchant.level * 0.03;
  mpRegenPerSec += (alchemyLvl - 1) * 0.8;

  // Married Spouse Blessing
  if (world.marriedNpcId) {
    if (world.marriedNpcId === 'lyra') maxMp = Math.floor(maxMp * 1.15);
    if (world.marriedNpcId === 'torin') {
      atk += 12;
      craftBonus += 0.1;
    }
    if (world.marriedNpcId === 'seraphina') tradeMult += 0.15;
    if (world.marriedNpcId === 'kaelen') {
      maxHp += 120;
      def += 8;
    }
    if (world.marriedNpcId === 'vespera') {
      crit += 6;
      expMult += 0.1;
    }
  }

  return {
    atk: Math.max(1, Math.round(atk)),
    def: Math.max(0, Math.round(def)),
    maxHp: Math.max(50, Math.round(maxHp)),
    maxMp: Math.max(20, Math.round(maxMp)),
    crit: Math.min(75, Math.round(crit)),
    speed: Math.round(speed),
    expMult,
    tradeMult,
    craftBonus,
    hpRegenPerSec: player.zone === 'housing' ? hpRegenPerSec : 0,
    mpRegenPerSec: player.zone === 'housing' ? mpRegenPerSec : 0,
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
  const keepLvl = world.guildBuildings.find((b) => b.id === 'keep')?.level || 1;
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
      (keepLvl - 1) * 140
  );

  const hasRoyalSeal = getItemCount(player.inventory, 'royal_seal') > 0;

  let baseRank = 1;
  if (player.level >= 21 || tierIdx >= 4 || combatPower >= 5400) {
    baseRank = 5;
  } else if (player.level >= 15 || tierIdx >= 3 || combatPower >= 3600) {
    baseRank = 4;
  } else if (player.level >= 10 || tierIdx >= 2 || combatPower >= 2400) {
    baseRank = 3;
  } else if (player.level >= 5 || tierIdx >= 1 || combatPower >= 1450 || keepLvl >= 2) {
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
    1: 'Rank 2 needs Lv 5, Higher Tier, or 1,450 Power',
    2: 'Rank 3 needs Lv 10, Epic Tier, or 2,400 Power',
    3: 'Rank 4 needs Lv 15, Unique Tier, or 3,600 Power',
    4: 'Rank 5 needs Lv 21, Legendary Tier, or 5,400 Power',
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
  forest_ashen_wastes: ['solgard', 'fief_goldvein', 'ashen', 'dungeon_spire', 'daily_raid'],
  ashen: ['forest_ashen_wastes', 'palace_ashen', 'fief_valerius'],
  palace_ashen: ['ashen'],
  fief_valerius: ['ashen', 'dungeon_spire'],
  dungeon_spire: ['forest_ashen_wastes', 'fief_valerius'],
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

export function generateInitialMarketPrices(): MarketPriceState {
  const prices: MarketPriceState = {};
  const zoneIds: ZoneId[] = [
    'solgard',
    'verdant',
    'ironpeak',
    'aurelia',
    'ashen',
    'kingdom_frostwatch',
    'kingdom_sunspire',
    'fief_montfort',
    'fief_starbough',
    'fief_goldvein',
    'fief_devries',
    'fief_valerius',
    'forest_solgard',
    'forest_whisperwood',
    'forest_ironpass',
    'forest_corsair_cove',
    'forest_ashen_wastes',
    'guild_castle',
  ];
  const tradeIds = Object.keys(TRADE_PRODUCER_MAP);
  const materialIds = Object.values(ITEMS)
    .filter((i) => i.category === 'material')
    .map((i) => i.id);

  zoneIds.forEach((z) => {
    prices[z] = {};
    tradeIds.forEach((tId) => {
      const isProducer = TRADE_PRODUCER_MAP[tId] === z;
      const mult = isProducer ? 0.72 + Math.random() * 0.12 : 1.15 + Math.random() * 0.4;
      prices[z][tId] = {
        multiplier: Number(mult.toFixed(2)),
        trend: isProducer ? 'down' : 'up',
      };
    });
    const zoneBonus = ZONES[z]?.type === 'kingdom' ? 0.08 : ZONES[z]?.type === 'guild' ? 0.1 : ZONES[z]?.type === 'fief' ? 0.06 : 0;
    materialIds.forEach((mId) => {
      const mult = 0.92 + zoneBonus + Math.random() * 0.24;
      prices[z][mId] = {
        multiplier: Number(mult.toFixed(2)),
        trend: mult >= 1.1 ? 'up' : mult <= 0.96 ? 'down' : 'flat',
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
      const min = isMaterial ? 0.88 : isProducer ? 0.62 : 1.05;
      const max = isMaterial ? 1.38 : isProducer ? 0.92 : 1.72;
      const delta = (Math.random() - 0.48) * (isMaterial ? 0.12 : 0.16);
      const nextVal = Math.max(min, Math.min(max, Number((prev.multiplier + delta).toFixed(2))));
      next[zoneId][itemId] = {
        multiplier: nextVal,
        trend: nextVal > prev.multiplier ? 'up' : nextVal < prev.multiplier ? 'down' : 'flat',
      };
    });
  });
  return next;
}

export function getItemMarketPrice(itemId: string, zone: ZoneId, world: WorldState, isSelling: boolean, tradeMult: number): number {
  const item = ITEMS[itemId];
  if (!item) return 0;
  const marketZone = world.marketPrices[zone] ? zone : 'solgard';
  if (item.category === 'trade_good') {
    const mult = world.marketPrices[marketZone]?.[itemId]?.multiplier ?? 1.0;
    const raw = item.baseValue * mult;
    return isSelling ? Math.round(raw * tradeMult) : Math.round(raw);
  }
  if (item.category === 'material' && isSelling) {
    const zoneBonus = ZONES[zone]?.type === 'kingdom' ? 1.08 : ZONES[zone]?.type === 'guild' ? 1.1 : 1.0;
    const mult = world.marketPrices[marketZone]?.[itemId]?.multiplier ?? zoneBonus;
    return Math.max(1, Math.round(item.baseValue * mult * tradeMult));
  }
  return isSelling ? Math.max(1, Math.round(item.baseValue * 0.55 * (1 + (tradeMult - 1) * 0.3))) : item.baseValue;
}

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

export function createNewGameState(name: string, race: RaceId, classId: CombatClassId): GameSaveData {
  const cls = CLASSES[classId];
  const initialQuests: WorldState['activeQuests'] = {};
  Object.keys(QUESTS).forEach((qId) => {
    initialQuests[qId] = { progress: 0, completed: false, claimed: false };
  });

  const initialTrust: Record<string, number> = {};
  Object.keys(NPCS).forEach((nId) => {
    initialTrust[nId] = 10;
  });

  const startZone = RACES[race].homeland === 'ashen' ? 'solgard' : RACES[race].homeland;

  const player: PlayerState = {
    name: name.trim() || 'Aetherborn',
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
    gold: 180,
    skillPoints: 1,
    skillRanks: {},
    equipment: {
      weapon: 'rusty_blade',
      armor: 'traveler_tunic',
      ring: 'copper_band',
    },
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
      'solgard',
      'verdant',
      'ironpeak',
      'aurelia',
      'ashen',
      'kingdom_frostwatch',
      'kingdom_sunspire',
      'fief_montfort',
      'fief_starbough',
      'fief_goldvein',
      'fief_devries',
      'fief_valerius',
      'forest_solgard',
      'forest_whisperwood',
      'forest_ironpass',
      'forest_corsair_cove',
      'forest_ashen_wastes',
      'housing',
      'guild_castle',
    ],
  };

  const world: WorldState = {
    worldTimeSeconds: 480, // 08:00 AM
    dayNumber: 1,
    lastMarketTick: Date.now(),
    marketPrices: generateInitialMarketPrices(),
    npcTrust: initialTrust,
    marriedNpcId: null,
    lastSpouseGiftDay: 0,
    activeQuests: initialQuests,
    housingLevel: 1,
    housingSlots: Array.from({ length: 6 }, (_, i) => ({ slotIndex: i, furnitureId: i === 0 ? 'furn_hearth' : null })),
    guildLevel: 1,
    guildBuildings: INITIAL_GUILD_BUILDINGS.map((b) => ({ ...b })),
    guildCompanions: INITIAL_COMPANIONS.map((c) => ({ ...c })),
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
    version: 1,
    savedAt: Date.now(),
    player,
    world,
  };
}

export function getNextTier(tier: ItemTier): ItemTier | null {
  const idx = TIER_ORDER.indexOf(tier);
  if (idx === -1 || idx >= TIER_ORDER.length - 1) return null;
  return TIER_ORDER[idx + 1];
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
  const info = cls.tiers.find((t) => t.tier === nextTier)!;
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
  enemyId: string,
): { nextWorld: WorldState; newlyCompletedTitles: string[] } {
  const tmpl = ENEMY_TEMPLATES[enemyId];
  if (!tmpl) return { nextWorld: world, newlyCompletedTitles: [] };

  const newlyCompletedTitles: string[] = [];
  const nextQuests = { ...world.activeQuests };

  Object.values(QUESTS).forEach((q) => {
    if (q.objectiveType !== 'kill') return;
    const state = nextQuests[q.id] || { progress: 0, completed: false, claimed: false };
    if (state.completed || state.claimed) return;

    const matches =
      q.targetId === enemyId ||
      q.targetId === tmpl.family ||
      (q.targetId === 'spire' && tmpl.family === 'drake') ||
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
